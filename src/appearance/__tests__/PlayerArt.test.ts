import type Phaser from 'phaser';
import { EventEmitter } from 'eventemitter3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wearLook, outfitPortrait } from '../PlayerArt';
import { defaultLook, type HeroLook } from '../appearance.js';
import { hasWalkingFox } from '../TownFox';
import { CATACOMB_FOX_PET as fox } from '../../systems/CatacombPetProgress';

// Use the browser tests for actual painted pixels. This fixture exercises
// frame ownership, baseline and eviction without allocating 32 MiB of canvases.
vi.mock('../appearance.js', async importOriginal => ({
    ...await importOriginal<typeof import('../appearance.js')>(), recolor: vi.fn(),
}));

const boy = 'boy-knight-idle-sheet';
const one = { characterType: 'boy_knight' as const, heroLook: { ...defaultLook('boy_knight'), color: 3, height: 2 } };
const two = { characterType: 'boy_knight' as const, heroLook: { ...defaultLook('boy_knight'), color: 5, height: 0 } };

function scene() {
    const live = new Set<string>();
    const frame = (key = boy, name = 0, width = 200) => ({
        texture: { key }, name, cutWidth: width, cutHeight: width, cutX: name * width, cutY: 0,
        source: { image: {}, width: 60 * width },
    });
    const events = new EventEmitter();
    const textures = {
        create(key: string) {
            expect(live.has(key)).toBe(false);
            live.add(key);
            return { key, add: (name: number) => frame(key, name) };
        },
        remove(key: string) { expect(live.delete(key)).toBe(true); },
        exists: () => true, getFrame: (key: string) => frame(key),
    };
    const game = { events, textures } as unknown as Phaser.Scene;
    function sprite(original = frame()) {
        const actor = Object.assign(new EventEmitter(), {
            frame: original, texture: original.texture, scene: game,
            originX: .5, originY: .5, scaleX: .6, scaleY: .6,
            setFrame(cell: typeof original) { actor.frame = cell; actor.texture = cell.texture; },
            setOrigin(x: number, y: number) { actor.originX = x; actor.originY = y; },
            setScale(x: number, y: number) { actor.scaleX = x; actor.scaleY = y; },
        });
        return actor as unknown as Phaser.GameObjects.Sprite;
    }
    return { events, frame, live, game, sprite };
}

describe('Per-scene costume frames', () => {
    beforeEach(() => {
        vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({
            drawImage() {}, putImageData() {},
            getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: { byteLength: w * h * 4 } }),
        }) }) });
    });
    afterEach(() => vi.unstubAllGlobals());

    it('does not modify the source frame, change the feet, or apply height twice', () => {
        const { frame, sprite, events, live } = scene();
        const original = frame();
        const a = sprite(original), b = sprite(original);
        const feet = (p: Phaser.GameObjects.Sprite) => (.86 - p.originY) * p.scaleY;
        const before = feet(a);
        wearLook(a, one); wearLook(b, two);
        expect(a.scaleY).toBeGreaterThan(b.scaleY);
        expect(feet(a)).toBeCloseTo(before);
        expect(feet(b)).toBeCloseTo(before);
        expect(a.frame).not.toBe(b.frame);
        const scale = a.scaleY;
        wearLook(a, one);
        expect(a.scaleY).toBe(scale);
        expect(original.texture.key).toBe(boy);
        expect(live.size).toBe(2);
        events.emit('shutdown');
        expect(live.size).toBe(0);
        events.emit('destroy');
    });

    it('shares identical poses but retains all poses still in use during eviction', () => {
        const { frame, sprite, live, events, game } = scene();
        const a = sprite(frame(boy, 0, 512)), b = sprite(frame(boy, 0, 512));
        wearLook(a, one); wearLook(b, one);
        expect(a.frame).toBe(b.frame);
        const original = a.texture.key;
        const portrait = outfitPortrait(game, 'town-hud-hero-portrait', one.heroLook);
        for (let i = 1; i < 45; i++) {
            a.setFrame(frame(boy, i, 512) as unknown as Phaser.Textures.Frame);
            a.emit('animationupdate');
            expect(a.frame.name).toBe(i);
            expect(live.size).toBeLessThanOrEqual(32);
            expect(live.has(b.texture.key)).toBe(true);
        }
        b.emit('destroy');
        a.setFrame(frame(boy, 45, 512) as unknown as Phaser.Textures.Frame);
        a.emit('animationupdate');
        expect(live.has(original)).toBe(false);
        expect(live.has(portrait)).toBe(true);
        events.emit('shutdown');
        expect(live.size).toBe(0);
    });

    it('keeps old saves and unrelated pet frames unchanged', () => {
        const { frame, sprite, game, live } = scene();
        const old = sprite(), frog = sprite(frame('forest-frog-idle-sheet'));
        wearLook(old, { characterType: 'boy_knight' });
        wearLook(frog, two);
        expect(old.scaleY).toBe(.6);
        expect(outfitPortrait(game, 'coin', two.heroLook)).toBe('coin');
        expect(live.size).toBe(0);
    });

    it('matches fox markings to cloth despite different hair, without resizing the fox', () => {
        const { frame, sprite } = scene();
        const a = sprite(frame('companion-fox-01-walk-sheet'));
        const b = sprite(frame('companion-fox-01-walk-sheet'));
        const change: HeroLook = { ...one.heroLook, hair: 5, height: 0 };
        wearLook(a, one); wearLook(b, { ...two, heroLook: change });
        expect(a.frame).toBe(b.frame);
        expect(a.scaleX).toBe(.6);
        expect(b.scaleY).toBe(.6);
    });

    it('does not lend an owned fox to a partner who has not bound it or uses another pet', () => {
        const owner = { ...one, ownedPets: [fox], activePet: fox };
        expect(hasWalkingFox(owner)).toBe(true);
        expect(hasWalkingFox({ ...owner, ownedPets: [] })).toBe(false);
        expect(hasWalkingFox({ ...owner, activePet: 'pet_frog' })).toBe(false);
        expect(hasWalkingFox(undefined)).toBe(false);
    });
});
