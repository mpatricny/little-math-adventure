import type Phaser from 'phaser';
import { outfitPortrait } from '../appearance/PlayerArt';
import { identityColorCss, playerPortrait, type PlayerIdentity } from '../systems/PlayerIdentity';

/** Clip just the painted portrait. A nested Phaser mask would not follow the button on Canvas. */
export function roundPortrait(scene: Phaser.Scene, owner: PlayerIdentity, size: number, suffix: string) {
    const source = outfitPortrait(scene, playerPortrait(owner.characterType), owner.heroLook);
    const frame = scene.textures.getFrame(source)!;
    const key = scene.scene.key + suffix;
    const side = size * 2;
    const texture = scene.textures.createCanvas(key, side, side)!;
    const ctx = texture.context;
    ctx.beginPath();
    ctx.arc(size, size, size, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = identityColorCss(owner.color);
    ctx.fillRect(0, 0, side, side);
    ctx.fillStyle = 'rgba(9, 29, 34, 0.78)';
    ctx.fillRect(0, 0, side, side);
    // Both town portraits occupy the middle 204 pixels of a padded 256px square.
    const scale = Math.min(side / frame.cutWidth, side / frame.cutHeight) * 1.25;
    const width = frame.cutWidth * scale, height = frame.cutHeight * scale;
    ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY,
        frame.cutWidth, frame.cutHeight, (side - width) / 2, (side - height) / 2, width, height);
    texture.refresh();
    scene.events.once('shutdown', () => scene.textures.remove(key));
    return scene.add.image(0, 0, key).setScale(.5);
}
