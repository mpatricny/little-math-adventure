import Phaser from 'phaser';
import type { PlayerState } from '../types';
import { hasActiveFox as hasWalkingFox } from '../systems/CatacombPetProgress';
import { RuneFishRig } from './RuneFishRig';
import { swimmingLook } from './SwimmingLook';

let serial = 0;
const SIZE = 242,
    SPAN = 188;

interface Follow {
    dx: number;
    dy: number;
    facing: number;
    springX: number;
    springY: number;
}

/** One live canvas per equipped fox. It is still the exact same pet in the player
 * inventory, so the battle, levelling and equipment code never see a second pet. */
export class RuneFishSprite extends Phaser.GameObjects.Sprite {
    private readonly sheet: Phaser.Textures.CanvasTexture;
    private readonly rig: RuneFishRig;
    private readonly matrix = new Phaser.GameObjects.Components.TransformMatrix();
    private last?: { x: number; y: number };
    private vx = 0;
    private vy = 0;
    private clock = 0;
    private follow?: Follow;
    private completion?: { key: string; at: number };

    static companion(
        scene: Phaser.Scene,
        owner: PlayerState,
        host: Phaser.GameObjects.Container,
        width: number,
        height: number,
        centreY: number,
        index: number,
        pair: boolean,
    ) {
        if (!hasWalkingFox(owner)) return;
        const fish = new RuneFishSprite(scene, owner, width * 0.51, index);
        const dx = (pair ? (index ? -1 : 1) : -1) * width * 0.43;
        const dy = centreY + height * 0.34;
        fish.follow = { dx, dy, facing: 1, springX: 0, springY: 0 };
        fish.setPosition(dx, dy);
        scene.add.existing(fish);
        host.add(fish);
        return fish;
    }

    constructor(scene: Phaser.Scene, owner: PlayerState, width: number, index: number) {
        const key = 'lake-fox-' + ++serial;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = SIZE;
        canvas.getContext('2d');
        scene.textures.addCanvas(key, canvas);
        super(scene, 0, 0, key);
        this.sheet = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
        const { tone } = swimmingLook(owner);
        this.rig = new RuneFishRig(tone, 5 + index);
        this.setName('runeFish' + index).setScale(width / SPAN);
        this.setData('waterArtwork', true);
        this.setData('runeColor', tone.hex);
        this.setData('battleBody', { left: -94, top: -49, right: 88, bottom: 47, mirrorX: 0, mirrorY: 0 });
        scene.anims.off(Phaser.Animations.Events.REMOVE_ANIMATION, this.anims.globalRemove, this.anims);
        this.paint();
    }

    play(key: Parameters<Phaser.GameObjects.Sprite['play']>[0], ignoreIfPlaying = false): this {
        const requested = typeof key === 'string' ? key : key.key;
        const name = typeof requested === 'string' ? requested : requested.key;
        if (ignoreIfPlaying && this.anims.isPlaying && this.anims.currentAnim?.key === name) return this;
        this.anims.currentAnim = { key: name } as Phaser.Animations.Animation;
        this.anims.isPlaying = true;
        this.completion = undefined;
        if (name.endsWith('-attack') || name.endsWith('-hurt')) {
            if (name.endsWith('-attack')) this.rig.strike();
            else this.rig.hit();
            this.completion = { key: name, at: this.clock + (name.endsWith('-attack') ? 0.55 : 0.32) };
        }
        return this;
    }

    preUpdate(_now: number, delta: number) {
        const dt = Math.min(delta * 0.001, 0.05);
        if (!dt) return;
        this.clock += dt;
        // Follow the parent's actual displacement, including scripted current and passage travel.
        // Leave the physics and hit radius of each swimmer alone.
        const m = this.parentContainer?.getWorldTransformMatrix(this.matrix);
        if (m) {
            const { tx: x, ty: y } = m;
            const prev = this.last;
            const snap = !prev || Math.hypot(x - prev.x, y - prev.y) > 150;
            const smooth = 1 - Math.exp(-dt * 12);
            this.vx += ((snap ? 0 : ((x - prev.x) * 1000) / delta) - this.vx) * smooth;
            this.vy += ((snap ? 0 : ((y - prev.y) * 1000) / delta) - this.vy) * smooth;
            if (prev) {
                prev.x = x;
                prev.y = y;
            } else this.last = { x, y };
            const f = this.follow;
            if (f) {
                if (Math.abs(this.vx) > 26) f.facing = Math.sign(this.vx);
                const gx = Phaser.Math.Clamp(f.dx - this.vx * 0.052, 46 - x, 1234 - x);
                const gy = f.dy + Math.sin(this.clock * 2.9 + f.dx) * 4 - this.vy * 0.04;
                // Critically damped pursuit with a limited trail. No independent scene tweens to leak.
                const pull = 15;
                f.springX += ((gx - this.x) * pull * pull - 2 * pull * f.springX) * dt;
                f.springY += ((gy - this.y) * pull * pull - 2 * pull * f.springY) * dt;
                this.x += f.springX * dt;
                this.y += f.springY * dt;
            }
        }
        this.rig.advance(dt, this.vx, this.vy, this.follow?.facing ?? 1);
        if (this.visible && this.alpha > 0 && this.parentContainer?.visible !== false) this.paint();
        if (this.completion && this.clock >= this.completion.at) {
            const { key } = this.completion;
            this.completion = undefined;
            const anim = this.anims.currentAnim;
            this.anims.isPlaying = false;
            this.emit(Phaser.Animations.Events.ANIMATION_COMPLETE, anim, this.frame, this, this.frame.name);
            this.emit(
                Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + key,
                anim,
                this.frame,
                this,
                this.frame.name,
            );
        }
    }

    private paint() {
        const c = this.sheet.context;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, SIZE, SIZE);
        c.translate(SIZE / 2, SIZE / 2);
        this.rig.draw(c);
        this.sheet.refresh();
    }

    destroy(fromScene?: boolean) {
        const textures = this.scene?.textures,
            key = this.sheet.key;
        super.destroy(fromScene);
        if (textures?.exists(key)) textures.remove(key);
    }
}
