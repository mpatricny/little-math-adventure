import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { createImageNineSlice } from '../../ui/MedievalPanel';

describe('shared image nine-slice texture', () => {
    it('uses the complete base after repeated dialogs and keeps implicit frame consumers intact', () => {
        const frames = new Map<string, any>([['__BASE', { cutX: 0, cutY: 0, cutWidth: 512, cutHeight: 204, sourceIndex: 0 }]]);
        const texture = { firstFrame: '__BASE', get: (name?: string) => frames.get(name ?? texture.firstFrame),
            has: (name: string) => frames.has(name), add: vi.fn((name, sourceIndex, cutX, cutY, cutWidth, cutHeight) => {
                if (texture.firstFrame === '__BASE') texture.firstFrame = name;
                frames.set(name, { cutX, cutY, cutWidth, cutHeight, sourceIndex });
            }) };
        const roots: any[] = [];
        const scene = { textures: { get: () => texture }, add: {
            container: (x: number, y: number) => { const root = { x, y, pieces: [] as any[], add(o: any) { this.pieces.push(o); }, setSize: vi.fn() }; roots.push(root); return root; },
            image: (x: number, y: number, key: string, frame: string) => ({ x, y, key, frame, setOrigin() { return this; }, setDisplaySize() { return this; } }),
        } };
        for (let i = 0; i < 3; i++) createImageNineSlice(scene as any, 640, 360, 400, 420, 'shared', { left: 41, right: 57, top: 45, bottom: 50 });
        expect(texture.firstFrame).toBe('__BASE');
        expect(texture.get()).toMatchObject({ cutWidth: 512, cutHeight: 204 });
        expect(texture.add).toHaveBeenCalledTimes(9);
        expect(roots.map(r => r.pieces.length)).toEqual([9, 9, 9]);
        expect([...frames.values()].slice(1).reduce((area, f) => area + f.cutWidth * f.cutHeight, 0)).toBe(512 * 204);
    });
});
