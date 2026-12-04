import type Phaser from 'phaser';

/** A rigid original bell, pivoted at its lower chain attachment. */
export class UnderwaterBellMotion {
    private idle?: Phaser.Tweens.Tween;
    private ringing?: Phaser.Tweens.TweenChain;

    constructor(private scene: Phaser.Scene, readonly art: Phaser.GameObjects.Image) {
        this.startIdle();
        scene.events.once('shutdown', () => {
            this.idle?.stop();
            this.ringing?.stop();
        });
    }

    private startIdle(): void {
        this.art.setAngle(0);
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        this.idle = this.scene.tweens.addCounter({
            from: 0, to: Math.PI * 2, duration: 6000, repeat: -1,
            onUpdate: tween => this.art.setAngle(Math.sin(tween.getValue() ?? 0) * 0.6),
        });
    }

    ring(): void {
        this.idle?.stop();
        this.ringing?.stop();
        this.ringing = this.scene.tweens.chain({
            targets: this.art,
            tweens: [
                { angle: 5, duration: 160, ease: 'Sine.easeOut' },
                { angle: -3, duration: 280, ease: 'Sine.easeInOut' },
                { angle: 1, duration: 240, ease: 'Sine.easeInOut' },
                { angle: 0, duration: 220, ease: 'Sine.easeInOut' },
            ],
            onComplete: () => { this.ringing = undefined; this.startIdle(); },
        });
    }
}
