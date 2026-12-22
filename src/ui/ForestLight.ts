import Phaser from 'phaser';

/** Feathered point lights for both renderers. Only the light uses additive blending. */
export function forestLight(scene: Phaser.Scene, x: number, y: number, size: number, color = '#ffb121'): Phaser.GameObjects.Image {
    const key = 'woodland-glow-' + color;
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, 96, 96)!;
        const ctx = texture.getContext();
        const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
        gradient.addColorStop(0, '#fffce9');
        gradient.addColorStop(0.1, color + 'e0');
        gradient.addColorStop(0.32, color + '66');
        gradient.addColorStop(0.64, color + '23');
        gradient.addColorStop(1, color + '00');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 96, 96);
        texture.refresh();
    }
    return scene.add.image(x, y, key).setScale(size / 96).setBlendMode(Phaser.BlendModes.ADD);
}

/** A temporary light marks the object holding a route closed, without starting a fight. */
export function markTrailObstacle(scene: Phaser.Scene, object: Phaser.GameObjects.Container): void {
    const bounds = object.getBounds();
    const x = bounds.centerX, y = bounds.centerY;
    const ring = scene.add.circle(x, y, Math.max(50, Math.min(115, bounds.height * 0.4)), 0xffc644, 0.1)
        .setDepth(object.depth + 1).setStrokeStyle(4, 0xffdf8d);
    scene.tweens.add({
        targets: ring, alpha: 0, scale: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1.24,
        duration: 650, repeat: 1, ease: 'Sine.easeOut', onComplete: () => ring.destroy(),
    });
}
