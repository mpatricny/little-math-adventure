import { describe, expect, it } from 'vitest';
import scenes from '../../../public/assets/data/scenes.json';
import { fitWardrobe, type WardrobeHost } from '../WardrobeLayout';

const layout = Object.fromEntries(scenes.scenes.WardrobeLayout.ui.map(p => [p.id, p]));
const isControl = (key: string) => /^(hair|color|height|characterType)\d+$/.test(key) || key === 'book' || key === 'go';

function separated(a: WardrobeHost, b: WardrobeHost) {
    return Math.abs(a.x - b.x) * 2 >= a.width + b.width || Math.abs(a.y - b.y) * 2 >= a.height + b.height;
}

describe('wardrobe with the editor layout', () => {
    it('keeps the approved composition on desktop and tablet', () => {
        for (const width of [1280, 1152, 1024, 900]) expect(fitWardrobe(layout, width / 1280)).toBe(layout);
    });
    it('only uses a name field and decorative sprites on the first step', () => {
        const { elements, ui } = scenes.scenes.CharacterSelectNewScene;
        expect([...elements, ...ui].map(e => e.id)).not.toContain('CharacterNew');
        const name = ui.find(t => t.id === 'characterNameInputHost')!;
        expect(name.height! * 359 / 720).toBeGreaterThanOrEqual(44);
        expect(elements.filter(e => ['nameGirl', 'nameBoy', 'nameFox'].includes(e.id)))
            .toHaveLength(3);
        expect(elements.find(e => e.id === 'nameBoard')!.x).toBe(name.x);
    });
    it('gives every choice its own 44 pixel target even at short landscape heights', () => {
        const source = JSON.stringify(layout);
        for (const h of [300, 315, 320, 340, 359, 368, 390, 412, 430, 456, 476, 500, 575, 720, 1080]) {
            const scale = h / 720, fitted = fitWardrobe(layout, scale);
            const buttons = Object.entries(fitted).filter(([id]) => isControl(id));
            expect(buttons).toHaveLength(19);
            for (const [i, [id, b]] of buttons.entries()) {
                const why = h + ' · ' + id;
                expect(b.depth, why).toBe(layout[id].depth);
                expect(Math.min(b.height, b.width) * scale, why).toBeGreaterThanOrEqual(44);
                expect(b.x - b.width / 2, why).toBeGreaterThanOrEqual(0);
                expect(b.x + b.width / 2, why).toBeLessThanOrEqual(1280);
                expect(b.y - b.height / 2, why).toBeGreaterThanOrEqual(0);
                expect(b.y + b.height / 2, why).toBeLessThanOrEqual(720);
                for (const [otherId, other] of buttons.slice(i + 1)) expect(separated(b, other), why + ' ' + otherId).toBe(true);
            }
            expect(fitted.actor.y + 3).toBeLessThan(fitted.hair0.y - fitted.hair0.height / 2);
            expect(fitted.name.y + fitted.name.height / 2).toBeLessThan(fitted.actor.y - fitted.actor.height);
        }
        expect(JSON.stringify(layout)).toBe(source);
    });
});
