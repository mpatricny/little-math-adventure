import Phaser from 'phaser';
import { MathoriaNarration } from '../../audio/MathoriaNarration';
import { SceneBuilder } from '../../systems/SceneBuilder';
import { waterHost, type WaterHost } from '../SceneLayoutHost';
import { practiceLabel, practiceCheck, type PracticeChoiceRegion } from '../PracticeChoiceControl';
import { fitVictoryName } from '../VictoryFrame';
import { outfitPortrait } from '../../appearance/PlayerArt';
import { playerPortrait, type PlayerIdentity } from '../../systems/PlayerIdentity';
import { materials } from './materials';
import './painting.js';

type Material = Record<string, HTMLImageElement>;
type Draw = (time: number, mode?: string) => void;
export type Guest = { images: Material[]; rest?: number; motion?: string };
declare global {
    var createPathPainting: (surface: HTMLCanvasElement, art: string, get: (name: string) => Promise<Material>,
        guests?: Guest[], progress?: number) => Promise<Draw>;
}
const cache = new Map<string, Promise<Material>>();
export function loadMaterial(urls: Record<string, string>): Promise<Material> {
    return Promise.all(Object.entries(urls).map(async ([name, url]) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        return [name, image] as const;
    })).then(entries => Object.fromEntries(entries));
}
function material(id: string) {
    if (!cache.has(id)) {
        const request = loadMaterial(materials[id]);
        cache.set(id, request);
        request.catch(() => cache.delete(id));
        if (cache.size > 6) cache.delete(cache.keys().next().value!);
    }
    return cache.get(id)!;
}

export type Box = PracticeChoiceRegion;
export class PathSurface {
    readonly root: Phaser.GameObjects.Container;
    private readonly layout: SceneBuilder;
    private readonly hosts = new Map<string, WaterHost>();
    private readonly texture: Phaser.Textures.CanvasTexture;
    private readonly key = 'paths-' + Phaser.Utils.String.UUID();
    private draw?: Draw;
    private elapsed = 0;
    private frame = -1;
    private epoch = 0;
    private readonly narration = new MathoriaNarration();
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    private background: Phaser.GameObjects.Image;

    constructor(readonly scene: Phaser.Scene) {
        this.layout = new SceneBuilder(scene);
        this.layout.buildScene('TwoPathsLayout');
        const defs = scene.cache.json.get('scenes').scenes.TwoPathsLayout.elements;
        for (const { id } of defs) {
            this.hosts.set(id, waterHost(this.layout, id));
            this.layout.get(id)?.destroy();
        }
        const panel = this.host('Panel');
        this.root = scene.add.container(0, 0).setName('twoPaths').setDepth(panel.depth);
        const shade = scene.add.rectangle(panel.x, panel.y, panel.width, panel.height, 0x061831).setInteractive();
        shade.on('pointerdown', (_p: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => event.stopPropagation());
        this.texture = scene.textures.createCanvas(this.key, 1360, 765)!;
        this.background = scene.add.image(panel.x, panel.y, this.key).setScale(Math.min(panel.width / 1360, panel.height / 765));
        this.root.add([shade, this.background]);
        scene.events.on('pause', this.silence, this).on('sleep', this.silence, this);
        this.root.once('destroy', () => {
            this.silence();
            scene.events.off('pause', this.silence, this).off('sleep', this.silence, this);
            this.epoch++;
            scene.events.off('update', this.update, this);
            if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
        });
        scene.events.on('update', this.update, this);
    }

    host(id: string): WaterHost { return this.hosts.get('path' + id)!; }

    async paint(art: string, guests: Guest[] = [], original = false, progress?: number): Promise<boolean> {
        const current = ++this.epoch;
        this.draw = undefined;
        this.background.setVisible(false);
        this.root.setData({ art, ready: false });
        try {
            const draw = await globalThis.createPathPainting(this.texture.canvas, art,
                key => material(original && key === art ? key + '-original' : key), guests, progress);
            if (this.epoch !== current) return false;
            this.elapsed = this.reduced ? 1.65 : 0;
            this.frame = -1;
            this.draw = draw;
            this.update(0, 0);
            this.background.setVisible(true);
            this.root.setData('ready', true);
            return true;
        } catch (error) {
            if (this.epoch === current) console.warn('Victory painting unavailable', art, error);
            return false;
        }
    }

    private update(_now: number, delta: number): void {
        if (!this.draw || !this.root.visible || document.hidden) return;
        if (!this.reduced) this.elapsed += Math.min(80, delta) / 1000;
        const frame = Math.floor(this.elapsed * 24);
        if (this.frame === frame) return;
        this.frame = frame;
        this.draw(this.elapsed);
        this.texture.refresh();
    }

    /** Speech is owned by this card, including a late painting or fanfare.
     * Its completion never gates the player's next tap. */
    announce(lines: readonly string[], paint: Promise<boolean>, afterJingle?: () => Promise<void>): void {
        if (!lines.length) return;
        void this.narration.play(lines, async () => { await Promise.all([paint, afterJingle?.()]); });
    }
    silence(): void { this.narration.cancel(); }

    clear(): void {
        this.silence();
        this.epoch++;
        this.draw = undefined;
        this.root.removeBetween(2, this.root.length, true);
    }
    destroy(): void { this.root.destroy(); }

    text(box: Box, value: string, size: number, color = '#fff0c5', word = false) {
        const t = practiceLabel(this.scene, value, box, size).setColor(color).setData('practiceWord', word);
        while ((t.width > box.width || t.height > box.height) && size > 15) t.setFontSize(--size);
        this.root.add(t);
        return t;
    }

    picture(box: Box, key: string, frame?: number) {
        if (!this.scene.textures.exists(key)) return;
        const image = this.scene.add.image(box.x, box.y, key, frame);
        image.setScale(Math.min(box.width / image.width, box.height / image.height));
        this.root.add(image);
        return image;
    }

    owner(box: Box, identity: Omit<PlayerIdentity, 'profileId'>, showName = true) {
        const r = Math.min(36, box.height * .44);
        const x = showName ? box.x - box.width / 2 + r + 4 : box.x;
        const y = box.y;
        this.root.add(this.scene.add.circle(x, y, r, 0x14384d).setStrokeStyle(3, identity.color));
        const texture = outfitPortrait(this.scene, playerPortrait(identity.characterType), identity.heroLook);
        this.picture({ x, y, width: 2 * r, height: 2 * r }, texture);
        const badge = { x: x + .76 * r, y: y + .69 * r, width: 25, height: 25 };
        this.root.add(this.scene.add.circle(badge.x, badge.y, 14, 0x0e2842).setStrokeStyle(2, identity.color));
        this.text(badge, String(identity.number), 19);
        if (showName) {
            const name = { ...box, x: box.x + r + 9, width: box.width - 2 * r - 24 };
            const text = this.text(name, '', 29, '#ffefce', true);
            fitVictoryName(text, name, identity.name, 18);
        }
    }

    button(id: string, label: string, tap: () => void, card = false) {
        const h = this.host(id);
        const action = this.scene.add.container(h.x, h.y).setSize(h.width, h.height).setName('path' + id);
        const surface = this.scene.add.container();
        const y = card ? h.height * .408 : 0;
        const target = { x: 0, y, width: h.width * .86, height: Math.min(h.height * .84, 55) };
        const word = practiceLabel(this.scene, label, target, card ? 34 : 29);
        const glow = this.scene.add.rectangle(0, y, target.width, target.height, 0xffdc77, .09).setVisible(false);
        surface.add([glow, word]);
        action.add(surface);
        let pressed = false;
        const reset = () => { pressed = false; surface.setScale(1); glow.setVisible(false); };
        action.setInteractive({ useHandCursor: true })
            .on('pointerover', () => glow.setVisible(true))
            .on('pointerout', reset)
            .on('pointerdown', () => { pressed = true; surface.setScale(.98); })
            .on('pointerup', () => { const accept = pressed; reset(); if (accept) tap(); });
        this.root.add(action);
        return { action, word, confirm: () => {
            reset();
            action.disableInteractive();
            surface.add(practiceCheck(this.scene, -h.width * .36, y, 35));
        } };
    }
}
