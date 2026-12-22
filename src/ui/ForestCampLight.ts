import Phaser from 'phaser';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { forestLight } from './ForestLight';
import { cacheCampHalo, cacheCampLight } from './ForestCampCache';

type Image = Phaser.GameObjects.Image;
const { sin, cos, PI, floor } = Math;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
const bump = (x: number) => smooth(x / .12) * (1 - smooth((x - .7) / .3));
const noise = (i: number) => { const n = Math.sin(i * 127.1) * 43758.5453; return n - floor(n); };

const clusters = [[190, 338], [215, 608], [1063, 366], [1070, 447], [1016, 657], [1173, 222], [911, 338]];

/** The two light-only layers are samples of the same depth/normal field with a moving emitter.
 * Only the flame, reflected highlights and swinging pot need a local animated texture. */
export class ForestCampLight {
    private cold?: Image;
    private left: Image;
    private right: Image;
    private readonly seam: Image;
    private readonly hearth: Image;
    private readonly hand: Image;
    private readonly ring: Phaser.GameObjects.Arc;
    private readonly wood: Image;
    private readonly ember: Image;
    private readonly glows: Image[];
    private readonly motes: Image[];
    private readonly sparks: Image[];
    private readonly steam: Image[];
    private readonly fire: Phaser.GameObjects.Container;
    private readonly tap: Phaser.GameObjects.Container;
    private age = 0;
    private ignited: number;
    private slow = 0;
    private economical: boolean;
    private lastFrame = -1;
    private lastUpdate = -1;
    private lastTent = 0;
    readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    constructor(scene: Phaser.Scene, private builder: SceneBuilder, lit: boolean) {
        this.ignited = lit ? -10 : Infinity;
        const canvas = scene.game.renderer.type === Phaser.CANVAS;
        // A software WebGL context can cost more than Canvas. Use the live game
        // loop rather than querying the graphics driver or switching other scenes.
        this.economical = canvas || navigator.hardwareConcurrency <= 4 || scene.game.loop.actualFps < 34;
        const pass = (id: string) => builder.get<Image>(id)!.setVisible(true).setBlendMode(Phaser.BlendModes.ADD);
        this.left = pass('campLightLeft');
        this.right = pass('campLightRight');
        this.seam = pass('campSeam');
        this.hearth = builder.get<Image>('campHearth')!.setVisible(true);
        this.tap = builder.get<Phaser.GameObjects.Container>('campHand')!;
        this.fire = builder.get<Phaser.GameObjects.Container>('campFireTarget')!;
        this.hand = scene.add.image(0, 0, 'camp-hand').setDepth(this.tap.depth).setRotation(.025);
        const box = builder.getElementDef('campHand')!;
        this.hand.setScale(Math.min(box.width! / this.hand.width, box.height! / this.hand.height));
        this.ring = scene.add.circle(this.tap.x, this.tap.y, 24).setStrokeStyle(2.7, 0xffeba2).setDepth(this.tap.depth - 1);
        this.wood = forestLight(scene, this.fire.x, this.fire.y - 2, 178, '#ffa835')
            .setDisplaySize(178, 86).setDepth(this.fire.depth - 1);
        this.ember = forestLight(scene, this.fire.x, this.fire.y - 26, 310, '#ff7518')
            .setDisplaySize(310, 235).setDepth(this.hearth.depth - 1);
        const mushrooms = builder.get<Image>('campMushrooms')!;
        this.glows = clusters.map(([x, y]) =>
            forestLight(scene, x, y, 184, '#0de8df').setDisplaySize(184, 128)
                .setDepth(mushrooms.depth + .1));
        const pool = (count: number, color: string) => Array.from({ length: this.reduced ? 0 : count }, () =>
            forestLight(scene, 0, 0, 11, color).setDepth(this.hearth.depth + 1).setAlpha(0));
        this.motes = pool(this.economical ? 12 : 32, '#4dfbde');
        this.sparks = pool(this.economical ? 13 : 28, '#ffb52e');
        this.steam = Array.from({ length: this.reduced ? 0 : this.economical ? 9 : 20 }, () =>
            scene.add.image(0, 0, 'camp-halo').setDepth(this.hearth.depth + 1)
                .setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe8c1).setAlpha(0));
        if (canvas) {
            this.glows.forEach(cacheCampHalo);
            cacheCampHalo(this.ember);
            for (const effect of [...this.motes, ...this.sparks, ...this.steam]) effect.setBlendMode(Phaser.BlendModes.NORMAL);
        }
        if (this.economical) this.cacheLighting();
        this.update(0, '', false, false, false);
    }

    private cacheLighting(): void {
        const { cold, low, high } = cacheCampLight(this.left.scene, this.builder,
            this.left.setAlpha(1), this.right.setAlpha(1));
        this.cold = cold;
        this.left = low;
        this.right = high;
        for (const glow of this.glows) glow.setDepth(high.depth + .1);
        this.economical = true;
    }

    ignite(): void {
        this.ignited = this.age;
        this.lastUpdate = -1;
    }

    get litAge(): number { return this.age - this.ignited; }

    update(delta: number, hover: string, pressed: boolean, healingAvailable: boolean, failed: boolean): void {
        this.age += delta / 1000;
        // Adapt effects, never touch input geometry, walk time, HP or audio.
        if (!this.economical && delta > 0) {
            this.slow = Math.max(0, this.slow + (delta > 80 ? 4 : delta > 32 ? 1 : -.75));
            if (this.slow >= 12) this.cacheLighting();
        }
        const lit = this.litAge >= 0;
        const t = this.reduced ? 0 : this.age;
        const age = this.litAge;
        const power = !lit ? 0 : this.reduced ? 1 : (smooth((age - .02) / .51) + .17 * bump((age - .15) / .86))
            * (1 + .068 * sin(t * 5.2) + .052 * sin(t * 7.7 + 1.4) + .034 * cos(t * 12.23)
                + .013 * sin(t * 21.7) + .035 * cos(t * 2.7 + .3));
        const lerp = clamp((power - .79) / .42);
        const gain = clamp(power / .79);
        if (this.cold) this.cold.visible = gain < 1;
        this.left.alpha = this.cold ? gain : gain * (1 - lerp);
        this.right.alpha = lerp;
        this.ember.alpha = power * .065;
        this.ember.x = this.fire.x + 6 * sin(t * 3.23) + 4 * cos(t * 5.82);
        this.ember.y = this.fire.y - 26 + 5 * sin(t * 5.2);
        this.hearth.alpha = gain;
        const frame = floor(t * 25) % 80;
        if (lit && frame !== this.lastFrame) {
            this.hearth.setFrame(frame);
            this.lastFrame = frame;
        }
        const pulse = this.reduced ? .16 : age > 3.97 && this.age > 1.3 && healingAvailable
            ? .07 + .30 * (.5 + .5 * sin(t * 1.84)) ** 5 : 0;
        const target = !lit ? 0 : hover === 'tent' ? (pressed ? .69 : 1) : pulse;
        this.lastTent += (target - this.lastTent) * (this.reduced ? 1 : Math.min(1, delta / 75));
        this.seam.alpha = this.lastTent < .005 ? 0 : this.lastTent;
        const focus = hover === 'fire';
        this.wood.alpha = lit ? 0 : focus ? .77 : this.reduced ? .43 : .42 + .17 * sin(t * 2.86);
        const cycle = this.age % 5.8, r = this.reduced ? 0 : cycle * 1.3 % 1;
        const hint = lit || failed || focus ? 0 : this.reduced ? 1 : bump((cycle - 1.42) / 2.52);
        const shift = this.reduced ? 0 : 8 * (1 - sin(PI * r));
        this.hand.setPosition(this.tap.x + this.hand.displayWidth * .423 + shift,
            this.tap.y - this.hand.displayWidth * .327 - shift).setAlpha(hint);
        this.ring.setAlpha(!lit && focus && !pressed ? .47 : hint * .87 * (1 - r))
            .setScale(focus ? 1 : (13 + 17 * r) / 24);
        if (this.age - this.lastUpdate < (this.economical ? .048 : .022)) return;
        this.lastUpdate = this.age;
        for (let i = 0; i < this.glows.length; i++) this.glows[i].alpha = .102 + .066 * sin(t * 1.3 + i * 2.3);
        if (!this.reduced) this.particles(t, clamp(power), smooth(age / 1.3));
    }

    private particles(t: number, power: number, heat: number): void {
        for (let i = 0; i < this.motes.length; i++) {
            const m = this.motes[i];
            if (this.economical && i >= 12) { m.alpha = 0; continue; }
            const f = (t * (.07 + noise(i + 47) * .11) + noise(i + 61)) % 1;
            const [x, y] = clusters[i % clusters.length];
            m.setPosition(x + (noise(i + 32) - .5) * 128 + sin(i + f * 8) * 13, y + 24 - f * 95);
            m.alpha = sin(PI * f) * (.35 + .29 * cos(t * 1.74 + i));
        }
        for (let i = 0; i < this.sparks.length; i++) {
            const s = this.sparks[i];
            if (!power) {
                if (i > 2) { s.alpha = 0; continue; }
                const f = (t * .48 + i * .34) % 1;
                s.setPosition(this.fire.x - 23 + i * 23, this.fire.y - 8 - f * 25).setAlpha(.82 * sin(PI * f));
                continue;
            }
            if (this.economical && i >= 13) { s.alpha = 0; continue; }
            const f = (t * (.34 + noise(i + 4) * .44) + noise(i + 1) * 1.41) % 1;
            const x = this.fire.x + (noise(i + 66) - .5) * (49 + f * 97) + sin(i + f * 9.1) * f * 11;
            const y = this.fire.y - 16 - 164 * f * (.62 + noise(i + 69) * .8);
            s.setPosition(x, y).setScale((12 - 6 * f) / s.width);
            s.alpha = y < this.fire.y - 40 && y > this.fire.y - 107 && Math.abs(x - this.fire.x) < 26
                ? 0 : power * sin(PI * f) * (.53 + .47 * sin(f * 2.7 + i * .883) ** 2);
        }
        for (let i = 0; i < this.steam.length; i++) {
            const steam = this.steam[i];
            if (!heat || (this.economical && i >= 9)) { steam.alpha = 0; continue; }
            const f = (t * (.42 + .02 * (i % 3)) + i * .149) % 1;
            steam.setPosition(this.fire.x + (i % 3 - 1) * 4 + sin(f * 7.9 + t * 1.45 + i % 3) * (1 + f * 8),
                this.fire.y - 77 - f * (69 + (i % 3) * 7)).setScale((4 + f * 22) / steam.width);
            steam.alpha = heat * sin(PI * f) * (.086 - f * .035);
        }
    }
}
