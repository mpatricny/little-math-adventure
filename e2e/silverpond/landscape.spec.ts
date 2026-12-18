import { test, expect } from 'playwright/test';
import sites from '../../public/assets/data/puzzles/silverpond-sites.json';
import scenes from '../../public/assets/data/scenes.json';
import art from '../../src/data/pythia-art.json';

// Exercise the actual canvas compositor at both backing sizes. No screenshot,
// game state, or time interpolation is supplied to the renderer.
test('eight independent habitats have continuous shores and stable reduced motion', async ({
    page,
}, info) => {
    await page.goto('/assets/data/puzzles/silverpond-sites.json');
    for (const { biome } of sites.sites) {
        const host = scenes.scenes.PythiaAtelier.elements.find((e) => e.id === 'lake-terrain-' + biome)!;
        const file = (art as Record<string, string>)['lake-' + biome];
        const stats = await page.evaluate(
            async ({ host, file, biome, width }) => {
                const { landscape } = await import('/src/ui/pythia/lake/landscape.js');
                const image = new Image();
                image.src = '/assets/ui/pythia/' + file;
                await image.decode();
                const sheet = document.createElement('canvas');
                const height = Math.round((width * 941) / 1672);
                sheet.width = width;
                sheet.height = height;
                const c = sheet.getContext('2d', { willReadFrequently: true })!;
                c.scale(width / 1672, height / 941);
                const scale = 1672 / 1280;
                const render = landscape(
                    c,
                    image,
                    {
                        ...host,
                        x: host.x * scale,
                        y: host.y * scale,
                        width: host.width * scale,
                        height: host.height * scale,
                    },
                    biome,
                );
                const read = (time: number) => {
                    c.clearRect(0, 0, 1672, 941);
                    render(time, 0.5);
                    return c.getImageData(0, 0, width, height).data;
                };
                const first = read(1),
                    next = read(1.76),
                    again = read(1);
                let stationary = 0,
                    motion = 0,
                    holes = 0,
                    lowest = 255;
                for (let y = 2; y < height - 2; y++)
                    for (let x = 2; x < width - 2; x++) {
                        const j = (y * width + x) * 4;
                        if (first[j + 3] < 225) holes++;
                        lowest = Math.min(lowest, first[j + 3]);
                        if (
                            first[j] !== again[j] ||
                            first[j + 1] !== again[j + 1] ||
                            first[j + 2] !== again[j + 2]
                        )
                            stationary++;
                        if (Math.abs(first[j + 1] - next[j + 1]) > 3) motion++;
                    }
                return { holes, lowest, stationary, motion };
            },
            { host, file, biome, width: info.project.use.hasTouch ? 1024 : 1280 },
        );
        expect(stats.holes, biome + ' ' + JSON.stringify(stats)).toBe(0);
        expect(stats.stationary, biome).toBe(0);
        expect(stats.motion, biome).toBeGreaterThan(100);
    }
});
