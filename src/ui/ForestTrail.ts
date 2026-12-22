import Phaser from 'phaser';
import { SceneBuilder } from '../systems/SceneBuilder';
import { ForestRelief } from './ForestRelief';
import { forestLight } from './ForestLight';

type Options = {
    locked?: boolean;
    /** Use the original painted inlay on scenes with their own moving light passes. */
    painted?: boolean;
    onFollow: () => void;
    onBlocked?: () => void;
};

/** One layout per visit. All signs share the same wood, light path and gilded inlay. */
export class ForestTrail {
    private readonly layout: SceneBuilder;

    constructor(private readonly scene: Phaser.Scene, private readonly room: string) {
        this.layout = new SceneBuilder(scene);
        this.layout.buildScene('ForestTrailOverlay');
    }

    sign(direction: string, options: Options): TrailSign {
        const id = this.room + '-' + direction;
        const host = this.layout.get<Phaser.GameObjects.Container>(id)!;
        const box = this.layout.getElementDef(id)!;
        host.setVisible(false);
        const root = this.scene.add.container(host.x, host.y).setDepth(host.depth).setName('trail-' + id)
            .setSize(box.width!, box.height!).setInteractive({ useHandCursor: true });
        return new TrailSign(root, direction === 'left', options);
    }
}

export class TrailSign {
    private readonly surface: Phaser.GameObjects.Container;
    private readonly woodLight?: ForestRelief;
    private readonly inlayLight?: ForestRelief;
    private readonly chainLight?: ForestRelief;
    private readonly bloom: Phaser.GameObjects.Image;
    private readonly shadow: Phaser.GameObjects.Image;
    private readonly chain: Phaser.GameObjects.Image;
    private readonly arrow: Phaser.GameObjects.Image;
    private readonly active: Phaser.GameObjects.Image;
    private readonly lamps: Phaser.GameObjects.Image[];
    private readonly motes: Phaser.GameObjects.Image[];
    private readonly sweep: Phaser.GameObjects.Image[];
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    private readonly direction: number;
    private readonly path: Phaser.Curves.Spline;
    private readonly point = new Phaser.Math.Vector2();
    private time = 0;
    private hovering = false;
    private pointer?: number;
    private locked: boolean;
    private shake = 0;

    constructor(readonly root: Phaser.GameObjects.Container, back: boolean, options: Options) {
        const scene = root.scene;
        const dir = this.direction = back ? -1 : 1;
        const scale = 124 / 300;
        this.surface = scene.add.container(0, 0);
        const part = (key: string, x: number, y: number, width: number) => {
            const image = scene.add.image(x * dir, y, key).setFlipX(back);
            return image.setScale(width / image.width);
        };
        this.shadow = part('forest-trail-shadow', 0, 6, 380 * scale).setAlpha(.82);
        this.bloom = part('forest-trail-bloom', 0, 0, 380 * scale);
        const wood = part('forest-trail-plaque', 0, 0, 124);
        this.arrow = part(back ? 'forest-trail-ivory' : 'forest-trail-gold', 8, 1, 68);
        this.active = part('forest-trail-gold', 8, 1, 68).setBlendMode(Phaser.BlendModes.ADD);
        this.chain = part('forest-trail-chain', 0, 14, 110);
        if (!options.painted) {
            this.woodLight = new ForestRelief(wood, 'forest-trail-plaque-surface', 196);
            this.inlayLight = new ForestRelief(this.arrow, 'forest-trail-ivory-surface', 108, true);
            this.chainLight = new ForestRelief(this.chain, 'forest-trail-chain-surface', 150, true);
        }
        this.lamps = [forestLight(scene, -39 * dir, 12, 47), forestLight(scene, -26 * dir, 21, 33)];
        this.motes = Array.from({ length: 5 }, (_, i) => forestLight(scene, 0, 0, i % 2 ? 15 : 21));
        this.sweep = [40, 24, 16, 11, 8, 6].map(size => forestLight(scene, 0, 0, size));
        if (options.painted && scene.game.renderer.type === Phaser.CANVAS) {
            for (const effect of [...this.sweep, ...this.motes]) effect.setBlendMode(Phaser.BlendModes.NORMAL);
        }
        // Normalized to the actual wood cutout. The bright head traces the top bevel into the tip.
        this.path = new Phaser.Curves.Spline([
            -56, 1, -52, -15, -29, -23, -10, -21, 12, -30, 15, -41, 28, -30, 44, -15, 59, 2,
        ]);
        root.add([this.shadow, this.surface]);
        this.surface.add([this.bloom, wood, this.arrow, this.active, ...this.lamps, ...this.sweep, ...this.motes, this.chain]);
        this.locked = !!options.locked;
        this.setLocked(this.locked);
        root.on('pointerover', () => { this.hovering = true; });
        root.on('pointerout', this.reset, this);
        root.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.pointer === undefined) this.pointer = pointer.id;
        });
        root.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            if (this.pointer !== pointer.id) return;
            this.reset();
            if (this.locked) {
                this.shake = this.reduced ? 0 : .38;
                options.onBlocked?.();
            } else options.onFollow();
        });
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.animate, this);
        scene.events.on(Phaser.Scenes.Events.PAUSE, this.reset, this);
        scene.input.on('gameout', this.reset, this);
        root.once('destroy', () => {
            scene.events.off(Phaser.Scenes.Events.UPDATE, this.animate, this);
            scene.events.off(Phaser.Scenes.Events.PAUSE, this.reset, this);
            scene.input.off('gameout', this.reset, this);
        });
    }

    private reset(): void {
        this.pointer = undefined;
        this.hovering = false;
        this.surface.y = 0;
    }

    setVisible(show: boolean): void {
        this.reset();
        this.root.setVisible(show);
        if (show) this.root.setInteractive({ useHandCursor: true });
        else this.root.disableInteractive();
    }

    setLocked(locked: boolean): void {
        this.reset();
        this.locked = locked;
        this.root.setData('locked', locked);
        this.chain.setVisible(locked);
        this.arrow.setAlpha(locked ? .68 : 1);
        for (const effect of [this.active, ...this.lamps, ...this.motes, ...this.sweep]) effect.setVisible(!locked);
        this.animate(0, 0);
    }

    private animate(_now: number, delta: number): void {
        if (!this.root.visible) return;
        const dt = Math.min(delta, 60) / 1000;
        if (!this.reduced) this.time += dt;
        const t = this.time + (this.direction < 0 ? 1.2 : 0);
        const wave = .5 + .5 * Math.sin(t * 3);
        this.surface.y = this.pointer !== undefined ? 2 : this.hovering ? -3 : 0;
        this.shadow.y = 6 - this.surface.y * .45;
        this.bloom.alpha = this.locked ? .06 : this.hovering ? 1 : .63 + .27 * wave;
        const lightX = .48 * Math.sin(t * 2.14 - 1.57);
        this.woodLight?.light(this.time, lightX, -.22 + .12 * wave, this.locked ? .15 : this.hovering ? 1.65 : 1.22);
        this.inlayLight?.light(this.time, lightX * 1.4, -.06, this.locked ? .19 : this.hovering ? 1.55 : 1);
        if (this.locked) {
            this.chainLight?.light(this.time, lightX, -.09, .32 + this.shake * 2);
            this.shake = Math.max(0, this.shake - dt);
            this.chain.angle = 12 * this.shake * Math.sin(this.shake * 48);
            return;
        }
        this.active.alpha = this.hovering ? .24 : .02 + .06 * wave;
        this.lamps[0].alpha = .24 + .48 * wave;
        this.lamps[1].alpha = .52 - .25 * wave;
        for (let i = 0; i < this.sweep.length; i++) {
            const u = (t % 2.85) / 1.72 - i * .025;
            const light = this.sweep[i];
            light.alpha = u < 0 || u > 1 || this.reduced ? 0 : Math.min(1, u * 7, (1 - u) * 14) * (1 - .18 * i);
            if (!light.alpha) continue;
            const p = this.path.getPoint(u, this.point);
            light.setPosition(p.x * this.direction, p.y);
        }
        this.motes.forEach((light, i) => {
            const a = i * 2.38 + t * (.45 + .08 * i);
            light.setPosition(this.direction * (64 + i * 2) * Math.sin(a), (35 + i * 3) * Math.cos(a) + 5 * Math.sin(t * 2 + i));
            light.alpha = .12 + .72 * Math.pow(.5 + .5 * Math.cos(i * 3 + t * 3.8), 2);
        });
    }
}
