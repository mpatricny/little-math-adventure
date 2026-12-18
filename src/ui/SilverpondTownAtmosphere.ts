import Phaser from 'phaser';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { LivingBackdrop } from './LivingBackdrop';
import { waterHost } from './SceneLayoutHost';

/** Local town layers around the shared atmospheric renderer; all placement is editor-owned. */
export class SilverpondTownAtmosphere {
    readonly backdrop?: LivingBackdrop;
    readonly wheel: Phaser.GameObjects.Image;
    private readonly projection: Phaser.GameObjects.Container;
    private readonly clip: Phaser.GameObjects.Graphics;
    private elapsed = 0;
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    constructor(private scene: Phaser.Scene, builder: SceneBuilder, private readonly turning: boolean) {
        const art = waterHost(builder, 'background');
        const particles = waterHost(builder, 'townAtmosphereHost');
        const smoke = waterHost(builder, 'forgeSmokeHost');
        const unit = art.width / 1280;
        this.backdrop = LivingBackdrop.create(scene, 'silverpond-town-hub-mock-bg', {
            background: builder.get<Phaser.GameObjects.Image>('background')!, art, particleDepth: particles.depth,
            emitterOffsets: { 0: { x: (smoke.x - art.x + art.width / 2) / unit - 873,
                y: (smoke.y - art.y + art.height / 2) / unit - 205 } },
        }) ?? undefined;

        const host = waterHost(builder, 'waterWheelHost');
        const definition = builder.getElementDef('waterWheelHost')!;
        const wheelSource = builder.get<Phaser.GameObjects.Image>('waterWheelHost')!;
        // Rotate a circular face inside its perspective plane, rather than rotating an ellipse.
        this.wheel = scene.add.image(0, 0, wheelSource.texture.key).setTint(turning ? 0xfff3d9 : 0xb7ae9a);
        this.projection = scene.add.container(host.x, host.y, [this.wheel]).setDepth(host.depth)
            .setScale(host.width / this.wheel.width, host.height / this.wheel.height);
        wheelSource.setVisible(false);
        this.clip = scene.make.graphics({ x: 0, y: 0 }, false);
        const points = definition.data?.clip as Array<[number, number]>;
        this.clip.fillStyle(0xffffff).beginPath();
        points.forEach(([x, y], i) => {
            const px = host.x + x * host.width, py = host.y + y * host.height;
            if (i) this.clip.lineTo(px, py); else this.clip.moveTo(px, py);
        });
        this.clip.closePath().fillPath();
        this.projection.setMask(this.clip.createGeometryMask());
        this.wheel.setName('silverpondWaterWheel');
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    }

    private update(_time: number, delta: number): void {
        if (!this.turning || this.reduced || document.hidden) return;
        this.elapsed += Math.min(Math.max(delta, 0), 250) / 1000;
        this.wheel.rotation = 2 * Math.PI * ((this.elapsed / 22) % 1);
    }

    private destroy(): void {
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
        this.projection.clearMask(true);
        this.projection.destroy();
        this.clip.destroy();
    }
}
