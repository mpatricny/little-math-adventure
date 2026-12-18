import { describe, expect, it } from 'vitest';
import scenes from '../../../../public/assets/data/scenes.json';
import sites from '../../../../public/assets/data/puzzles/silverpond-sites.json';
import atlas from '../../../data/pythia-art.json';
import motion from '../lake-motion.json';

const elements = scenes.scenes.PythiaAtelier.elements;
function host(id: string) {
    const matches = elements.filter((el) => el.id === id);
    expect(matches, id).toHaveLength(1);
    const { x, y, width, height, depth } = matches[0];
    if (!width || !height) throw new Error(`Missing editor bounds for ${id}`);
    const rect = {
        id,
        depth,
        left: x - width / 2,
        top: y - height / 2,
        right: x + width / 2,
        bottom: y + height / 2,
    };
    expect(Math.min(rect.left, rect.top, 1280 - rect.right, 720 - rect.bottom), id).toBeGreaterThanOrEqual(0);
    return rect;
}

describe('Silverpond editor layout', () => {
    it.each(['surface', 'deep'])('separates the %s map targets, including the closed homes', (layer) => {
        const labels = [
            'lake-chart-switch',
            'lake-portal',
            'ink-exitMap',
            layer === 'surface' ? 'lake-surface-pier' : 'lake-depth-pier',
            ...sites.sites
                .filter((s) => (s.unlock === 'surface') === (layer === 'surface'))
                .map((s) => 'lake-marker-' + s.biome),
        ];
        const targets = labels.map(host);
        for (const [i, a] of targets.entries()) {
            expect(Math.min(a.right - a.left, a.bottom - a.top) * 0.8, a.id).toBeGreaterThanOrEqual(44);
            for (const b of targets.slice(i + 1)) {
                const gap = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
                expect(gap, a.id + ' / ' + b.id).toBeGreaterThanOrEqual(0);
            }
        }
    });
    it.each(sites.sites)('keeps the subject independent of the scenery at $name', (site) => {
        const actor = host('lake-home-' + site.biome);
        const terrain = 'lake-terrain-' + site.biome;
        expect(host(terrain).depth).toBeLessThan(actor.depth);
        const plane = elements.find((e) => e.id === terrain)!;
        expect(plane).toHaveProperty('data.sky', expect.stringContaining('M'));
        for (const role of ['pool', 'facade', 'rim'])
            expect(plane).toHaveProperty('data.' + role, expect.stringContaining('M'));
        expect(atlas).toHaveProperty('lake-' + site.biome);
        expect(atlas).toHaveProperty('lake-page-' + site.biome);
        expect(atlas).toHaveProperty('idle-' + site.petId);
        expect(motion).toHaveProperty(site.petId + '.anchor');
    });
});
