import Phaser from 'phaser';
import type { SceneBuilder } from '../systems/SceneBuilder';

type Image = Phaser.GameObjects.Image;
const layers = ['campDistance', 'campTrees', 'campGround', 'campFerns', 'campMushrooms', 'campRunes',
    'campTent', 'campMat', 'campStones', 'campTripod', 'campPot'];
const keys = ['forest-camp-base', 'forest-camp-low', 'forest-camp-high'];
const signatures = new WeakMap<Phaser.Textures.TextureManager, string>();

/** Reuse a single native-size halo for every mushroom. Resampling the same
 * gradient for each additive draw is expensive on a CPU-only canvas. */
export function cacheCampHalo(halo: Image): void {
    const { textures } = halo.scene;
    const width = Math.round(halo.displayWidth), height = Math.round(halo.displayHeight);
    const key = `forest-camp-${halo.texture.key}-${width}x${height}`;
    if (!textures.exists(key)) {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(halo.texture.getSourceImage() as CanvasImageSource, 0, 0, width, height);
        textures.create(key, canvas)!.add('__BASE', 0, 0, 0, width, height);
    }
    halo.setTexture(key).setScale(1);
}

function draw(ctx: CanvasRenderingContext2D, image: Image) {
    const { frame, x, y, rotation, alpha, displayOriginX, displayOriginY } = image;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(image.scaleX * (image.flipX ? -1 : 1), image.scaleY * (image.flipY ? -1 : 1));
    ctx.globalAlpha = alpha;
    ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
        -displayOriginX, -displayOriginY, frame.width, frame.height);
    ctx.restore();
}

/** Cache the editor's static stack on slower renderers. Source-over between
 * the two lit samples replaces two full-screen 'lighter' passes on every frame.
 * The cauldron, actors, fire, mist, hints, mushrooms' halos and UI stay live. */
export function cacheCampLight(scene: Phaser.Scene, builder: SceneBuilder, left: Image, right: Image) {
    const { textures } = scene;
    const base = layers.map(id => builder.get<Image>(id)!).sort((a, b) => a.depth - b.depth);
    const { width, height } = scene.scale.gameSize;
    const signature = JSON.stringify([width, height, ...[...base, left, right].map(o => [
        o.texture.key, o.frame.name, o.visible, o.depth, o.x, o.y, o.scaleX, o.scaleY, o.rotation, o.alpha,
        o.flipX, o.flipY, o.originX, o.originY,
    ])]);
    if (signature !== signatures.get(textures)) {
        for (const key of keys) if (textures.exists(key)) textures.remove(key);
        signatures.set(textures, signature);
    }
    const plate = (index: number, light?: Image) => {
        const key = keys[index];
        if (!textures.exists(key)) {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d', { alpha: false })!;
            if (light) {
                ctx.drawImage(textures.get(keys[0]).getSourceImage() as HTMLCanvasElement, 0, 0);
                ctx.globalCompositeOperation = 'lighter';
                draw(ctx, light);
            } else {
                for (const image of base) if (image.visible) draw(ctx, image);
            }
            // Read-only canvas. No CanvasTexture pixel buffer or GPU readback.
            textures.create(key, canvas)!.add('__BASE', 0, 0, 0, width, height);
        }
        return scene.add.image(0, 0, key).setOrigin(0).setDepth(light?.depth ?? base[0].depth);
    };
    const cold = plate(0);
    for (const image of base) image.setVisible(false);
    const low = plate(1, left);
    const high = plate(2, right);
    left.setVisible(false);
    right.setVisible(false);
    return { cold, low, high };
}
