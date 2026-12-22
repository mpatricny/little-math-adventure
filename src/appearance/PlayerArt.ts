import type Phaser from 'phaser';
import type { PlayerState } from '../types';
import { HEIGHTS, recolor, sanitizeLook, type HeroLook } from './appearance.js';

type Wearer = Pick<PlayerState, 'characterType' | 'heroLook'>;
type Actor = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
interface ColoredCell {
    frame: Phaser.Textures.Frame;
    users: number;
    bytes: number;
}

// A scene may have two knights of the same type with different outfits.
// Phaser will restore the shared source frame at each animation step. Paint
// only the visible cell and leave all AnimationFrame objects untouched.
const knight = /^(boy-|girl-)?knight-(attack|idle|walk|def)-sheet$/;
const fox = /^(?:companion-fox-\d+-(idle|attack|walk)-sheet|camp-fox)$/;
const face = /^(?:town-hud-(?:hero|heroine)-portrait|catacomb-header-(?:hero|heroine))$/;
const foxHead = /^(?:battle-dock-fox-01-head-v3|companion-fox-\d+-idle-sheet-portrait|catacomb-progress-fox-\d+|catacomb-painted-head-\d+)$/;
const painted = new WeakSet<Actor>();
const scenes = new WeakMap<Phaser.Scene, WardrobeFrames>();
const FRAME_BUDGET = 32 * 1024 * 1024;
let cacheId = 0;

class WardrobeFrames {
    private readonly cells = new Map<string, ColoredCell>();
    private readonly prefix = 'wardrobe-' + (++cacheId) + '-';
    private bytes = 0;

    constructor(private scene: Phaser.Scene) {
        const clear = () => {
            scene.events.off('shutdown', clear);
            scene.events.off('destroy', clear);
            scenes.delete(scene);
            for (const cell of this.cells.values()) scene.textures.remove(cell.frame.texture.key);
            this.cells.clear();
        };
        scene.events.once('shutdown', clear);
        scene.events.once('destroy', clear);
    }

    acquire(source: Phaser.Textures.Frame, look: HeroLook, permanent = false): ColoredCell | undefined {
        const key = source.texture.key;
        const isFox = fox.test(key) || foxHead.test(key);
        const portrait = face.test(key);
        if (!isFox && !portrait && !knight.test(key)) return;
        const { cutWidth: width, cutHeight: height, cutX, cutY } = source;
        if ((!isFox && !portrait && width !== height) || !width || width > 512 || height > 512) return;
        const id = [key, permanent ? 'portrait' : source.name, isFox ? 0 : look.hair, look.color].join('/');
        const cached = this.cells.get(id);
        if (cached) {
            this.cells.delete(id);
            this.cells.set(id, cached);
            if (!permanent) cached.users++;
            return cached;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(source.source.image as CanvasImageSource, cutX, cutY, width, height, 0, 0, width, height);
        const data = ctx.getImageData(0, 0, width, height);
        const index = Math.floor(cutY / height) * Math.floor(source.source.width / width) + Math.floor(cutX / width);
        const material = portrait ? (key.includes('heroine') ? 'catacomb-header-heroine' : 'catacomb-header-hero') : key;
        recolor(data.data, width, index, look, null, null, 1, isFox ? 'fox' : material);
        ctx.putImageData(data, 0, 0);

        // A regular texture avoids the second full CPU copy held by CanvasTexture.
        const tex = this.scene.textures.create(this.prefix + id, canvas);
        const frame = tex?.add(permanent ? '__BASE' : source.name, 0, 0, 0, width, height);
        if (!frame) {
            if (tex) this.scene.textures.remove(tex.key);
            return;
        }
        const cell = { frame, users: permanent ? Infinity : 1, bytes: data.data.byteLength };
        this.cells.set(id, cell);
        this.bytes += cell.bytes;
        if (this.bytes > FRAME_BUDGET) {
            for (const [k, old] of this.cells) {
                if (old.users > 0) continue;
                this.cells.delete(k);
                this.scene.textures.remove(old.frame.texture.key);
                this.bytes -= old.bytes;
                if (this.bytes <= FRAME_BUDGET) break;
            }
        }
        return cell;
    }
}

/** Called after setting actor size. Legacy profiles and other companions keep their original art. */
export function wearLook(actor: Actor, profile: Wearer | undefined, fitted = false): void {
    if (!profile?.heroLook || painted.has(actor)) return;
    const source = actor.texture.key;
    if (!knight.test(source) && !fox.test(source)) return;
    const look = sanitizeLook({ ...profile.heroLook, characterType: profile.characterType });
    painted.add(actor);
    if (knight.test(source) && !fitted) {
        const factor = HEIGHTS[look.height];
        // Keep the contact point of the feet, including on a sloped path.
        const feet = actor.originY === 1 ? 1 : .86;
        actor.setOrigin(actor.originX, feet - (feet - actor.originY) / factor);
        actor.setScale(actor.scaleX * factor, actor.scaleY * factor);
    }
    const scene = actor.scene;
    let cache = scenes.get(scene);
    if (!cache) { cache = new WardrobeFrames(scene); scenes.set(scene, cache); }
    let current: ColoredCell | undefined;
    function paint(): void {
        if (current && actor.frame === current.frame) return;
        if (current) current.users--;
        current = cache?.acquire(actor.frame, look);
        if (current) actor.setFrame(current.frame, false, false);
    }
    actor.on('animationstart', paint);
    actor.on('animationupdate', paint);
    actor.on('animationrestart', paint);
    actor.once('destroy', () => { if (current) current.users--; });
    paint();
}

/** Portraits are shared by all HUD views of one profile for this scene. */
export function outfitPortrait(scene: Phaser.Scene, key: string, look?: HeroLook): string {
    if (!look || !scene.textures.exists(key) || !(face.test(key) || fox.test(key) || foxHead.test(key))) return key;
    const frame = scene.textures.getFrame(key, fox.test(key) ? 0 : undefined);
    if (!frame) return key;
    let cache = scenes.get(scene);
    if (!cache) { cache = new WardrobeFrames(scene); scenes.set(scene, cache); }
    return cache.acquire(frame, sanitizeLook(look), true)?.frame.texture.key ?? key;
}

export const isHeroPortrait = (key: string) => face.test(key)
    || /^wardrobe-\d+-town-hud-(?:hero|heroine)-portrait\//.test(key);
