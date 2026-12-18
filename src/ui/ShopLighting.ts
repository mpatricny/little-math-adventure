import type Phaser from 'phaser';
import type { SceneBuilder } from '../systems/SceneBuilder';
import atlas from '../data/shop-relief.json';

const props: [string, keyof typeof atlas][] = [
    ['shopShelf', 'shelf'], ['shop-label', 'sign'], ['shop-label_1', 'sign'],
    ['shopLegendFrame', 'legend'], ['shopDish', 'tray'], ['buyButtonHost', 'buy'],
    ['swordPrepHost', 'prep'], ['shieldPrepHost', 'prep'],
];

/** Combine only fixed surfaces. Numerals, icons and interactive objects stay independent. */
export function lightShop(scene: Phaser.Scene, builder: SceneBuilder, silver: boolean) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const field = builder.getElementDef('shopLight')!;
    const backgroundKey = silver ? 'shop-art-silverpond-relief' : 'shop-art-mathoria-relief';
    const layerKey = 'shop-art-props-relief';
    if (!scene.textures.exists(backgroundKey) || !scene.textures.exists(layerKey)) return;
    const background = scene.textures.get(backgroundKey).getSourceImage() as HTMLImageElement;
    const layers = scene.textures.get(layerKey).getSourceImage() as HTMLImageElement;
    const width = background.width, height = background.height;
    const scale = width / field.width!;
    const left = field.x - field.width! / 2, top = field.y - field.height! / 2;
    const sheet = document.createElement('canvas');
    sheet.width = width;
    sheet.height = height;
    const ctx = sheet.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(background, 0, 0);
    ctx.scale(scale, scale);
    for (const [id, key] of props) {
        const h = builder.getElementDef(id)!;
        const [x, y, w, hgt] = atlas[key];
        const fit = Math.min(h.width! / w, h.height! / hgt);
        ctx.drawImage(layers, x, y, w, hgt,
            h.x - left - w * fit / 2, h.y - top - hgt * fit / 2, w * fit, hgt * fit);
    }
    const relief = ctx.getImageData(0, 0, width, height).data;
    sheet.width = sheet.height = 1;

    // Calculate only a small patch around the lamp. The same code works on Canvas and WebGL.
    const radius = Math.ceil(Number(field.data!.radius) * scale), size = 2 * radius;
    const name = scene.scene.key + '-shop-light';
    const texture = scene.textures.createCanvas(name, size, size);
    if (!texture) return;
    const patch = texture.context.createImageData(size, size);
    const lamp = scene.add.image(field.x, field.y, name).setName('shopReflection')
        .setScale(1 / scale).setDepth(field.depth!).setBlendMode('ADD').setAlpha(0);
    const rgb = silver ? [161, 230, 255] : [255, 215, 136];
    let x = 0, y = 0, hot = -Infinity, drawn = -Infinity, dirty = false;
    const move = (p: Phaser.Input.Pointer) => {
        x = Math.round((p.x - left) * scale);
        y = Math.round((p.y - top) * scale);
        dirty = true;
        hot = scene.time.now;
    };
    const update = () => {
        const now = scene.time.now;
        const strength = Math.max(0, Math.min(1, (hot + 900 - now) / 550));
        if (!strength && !lamp.alpha) return;
        lamp.setAlpha(strength);
        if (!strength || !dirty || now - drawn < 33) return;
        drawn = now;
        dirty = false;
        const pixels = patch.data;
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
            const dx = radius - i, dy = j - radius;
            const u = x - dx, v = y + dy, k = (j * size + i) * 4;
            const falloff = 1 - (dx * dx + dy * dy) / (radius * radius);
            if (falloff <= 0 || u < 0 || u >= width || v < 0 || v >= height) {
                pixels[k + 3] = 0;
                continue;
            }
            const n = (v * width + u) * 4;
            const nx = relief[n] / 127.5 - 1, ny = relief[n + 1] / 127.5 - 1;
            const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
            const depth = relief[n + 2] / 255, dz = 13 + 44 * (1 - depth);
            const diffuse = Math.max(0, (dx * nx + dy * ny + dz * nz) / Math.sqrt(dx * dx + dy * dy + dz * dz));
            const intensity = (.12 + .5 * diffuse + .5 * diffuse ** 12) * falloff ** 2 * (.36 + .64 * depth);
            pixels[k] = rgb[0];
            pixels[k + 1] = rgb[1];
            pixels[k + 2] = rgb[2];
            pixels[k + 3] = 62 * intensity;
        }
        texture.context.putImageData(patch, 0, 0);
        texture.refresh();
        lamp.setPosition(left + x / scale, top + y / scale);
    };
    scene.input.on('pointerdown', move).on('pointermove', move);
    scene.events.on('update', update);
    scene.events.once('shutdown', () => {
        scene.input.off('pointerdown', move).off('pointermove', move);
        scene.events.off('update', update);
        lamp.destroy();
        scene.textures.remove(name);
    });
}
