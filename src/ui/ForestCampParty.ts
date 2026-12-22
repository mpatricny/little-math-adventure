import Phaser from 'phaser';
import { wearLook } from '../appearance/PlayerArt';
import { sfx } from '../audio/AudioDirector';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { GameStateManager } from '../systems/GameStateManager';
import type { PlayerState } from '../types';
import { getPlayerSpriteConfig } from '../utils/characterUtils';

type Actor = Phaser.GameObjects.Sprite;
type Point = { x: number; y: number };
type Knight = { actor: Actor; config: ReturnType<typeof getPlayerSpriteConfig>; blink: number };

/** A single small light mask per actor, refreshed when the source frame changes.
 * Reuse the wardrobe's actual frame, including character colors, in either renderer. */
class CampActorLight {
    private frame?: Phaser.Textures.Frame;
    private readonly mask: Phaser.Textures.CanvasTexture;
    private readonly rim: Phaser.GameObjects.Image;
    private readonly contact: Phaser.GameObjects.Image;
    private readonly cast: Phaser.GameObjects.Image;
    private lighting = -1;

    constructor(private actor: Actor, private fire: Point) {
        const { scene, depth, displayWidth, originY } = actor;
        const key = 'camp-light-mask-' + actor.name;
        this.mask = scene.textures.createCanvas(key, 128, 128)!;
        this.rim = scene.add.image(actor.x, actor.y, key).setOrigin(.5, originY)
            .setScale(displayWidth / 128).setDepth(depth + .1);
        this.rim.once('destroy', () => scene.textures.remove(key));
        this.contact = campShadow(scene, depth - .2, displayWidth, displayWidth * .17);
        this.cast = campShadow(scene, depth - .3, displayWidth * 1.07, displayWidth * .25);
    }

    update(firelight: number): void {
        const a = this.actor;
        const toward = this.fire.x - a.x;
        const side = toward > 0 ? 1 : -1;
        const light = side * (1 + Math.round(firelight * (1 - Math.abs(toward) / 700) * 7));
        this.contact.setPosition(a.x, a.y + 1);
        this.cast.setPosition(a.x - 39 * side, a.y + 14).setRotation(-side * .27).setAlpha(.53 * firelight);
        this.rim.setPosition(a.x, a.y);
        if (this.frame === a.frame && light === this.lighting && this.rim.flipX === a.flipX) return;
        this.frame = a.frame;
        this.lighting = light;
        this.rim.setFlipX(a.flipX);
        const ctx = this.mask.context;
        const { source, cutX, cutY, cutWidth, cutHeight } = a.frame;
        ctx.clearRect(0, 0, 128, 128);
        ctx.drawImage(source.image as CanvasImageSource, cutX, cutY, cutWidth, cutHeight, 0, 0, 128, 128);
        ctx.save();
        ctx.globalCompositeOperation = 'source-in';
        const right = toward > 0 !== a.flipX;
        const color = ctx.createLinearGradient(right ? 0 : 128, 0, right ? 128 : 0, 15);
        color.addColorStop(0, `rgba(8,19,45,${.49 - firelight * .27})`);
        color.addColorStop(.52, `rgba(24,22,47,${.33 - firelight * .28})`);
        color.addColorStop(1, firelight > .06 ? `rgba(255,146,52,${.5 * (Math.abs(light) - 1) / 7})` : 'rgba(30,93,136,.20)');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 128, 128);
        ctx.restore();
        this.mask.refresh();
    }
}

export function campShadow(scene: Phaser.Scene, depth: number, width: number, height: number) {
    const key = 'camp-contact-shadow';
    if (!scene.textures.exists(key)) {
        const tex = scene.textures.createCanvas(key, 96, 48)!;
        const context = tex.context;
        context.save();
        context.scale(1, .5);
        const g = context.createRadialGradient(48, 48, 0, 48, 48, 48);
        g.addColorStop(0, '#0f0713ef');
        g.addColorStop(.45, '#100911ac');
        g.addColorStop(1, '#0d0a1200');
        context.fillStyle = g;
        context.fillRect(0, 0, 96, 96);
        context.restore();
        tex.refresh();
    }
    return scene.add.image(0, 0, key).setDepth(depth).setDisplaySize(width, height);
}

export class ForestCampParty {
    readonly heroes: Knight[] = [];
    readonly fox: Actor;
    private readonly lights: CampActorLight[];
    private step = 0;
    private time = 0;
    private sleeping = false;
    walking = false;

    constructor(private scene: Phaser.Scene, builder: SceneBuilder, entry: 'spawn' | 'return' | 'fromGrove',
        private reduced: boolean) {
        const first = GameStateManager.getInstance().getPlayer();
        const second = CoopSessionManager.getInstance().readPartnerSnapshot();
        const pairSpawn = { spawn: 'pairSpawn', return: 'pairReturn', fromGrove: 'pairFromGrove' };
        const partnerSpawn = { spawn: 'partnerSpawn', return: 'partnerReturn', fromGrove: 'partnerFromGrove' };
        const knight = (hostId: string, zone: string, player: PlayerState) => {
            const point = builder.getZone(zone)!;
            const host = builder.get<Phaser.GameObjects.Container>(hostId)!;
            const size = builder.getElementDef(hostId)!;
            const config = getPlayerSpriteConfig(player.characterType);
            const boy = player.characterType === 'boy_knight';
            const actor = scene.add.sprite(point.x, point.y, config.idleTexture, 0)
                .setOrigin(.5, boy ? .84 : .867).setName(hostId + 'Sprite').setDepth(host.depth).setFlipX(entry === 'fromGrove');
            actor.setScale(Math.min(size.width! / actor.width, size.height! / actor.height));
            wearLook(actor, player);
            if (!reduced) actor.play(config.idleAnim);
            this.heroes.push({ actor, config, blink: boy ? 6 : 4 });
        };
        knight('campHero', second ? pairSpawn[entry] : entry, first);
        if (second) knight('campPartner', partnerSpawn[entry], second);
        const fox = builder.get<Phaser.GameObjects.Container>('campFox')!;
        const box = builder.getElementDef('campFox')!;
        this.fox = scene.add.sprite(fox.x, fox.y, 'camp-fox', 0).setName('campFoxSprite').setDepth(fox.depth).setOrigin(.5, .89);
        this.fox.setScale(Math.min(box.width! / this.fox.width, box.height! / this.fox.height));
        wearLook(this.fox, first);
        if (!reduced) {
            this.fox.anims.create({ key: 'camp-fox-idle',
                frames: scene.anims.generateFrameNumbers('camp-fox', { start: 0, end: 9 }), frameRate: 6, repeat: -1 });
            this.fox.play('camp-fox-idle');
        }
        const fire = builder.get<Phaser.GameObjects.Container>('campFireTarget')!;
        this.lights = [...this.heroes.map(h => h.actor), this.fox].map(actor => new CampActorLight(actor, fire));
    }

    update(delta: number, firelight: number): void {
        this.time += delta;
        this.fox.setFlipX(this.heroes[0].actor.x > this.fox.x + 85);
        if (this.walking && this.time >= this.step) {
            sfx(this.scene, 'camp.step');
            this.step = this.time + 250;
        }
        for (const light of this.lights) light.update(firelight);
    }

    setPaused(paused: boolean): void {
        // The scene clock and tweens stop in the menu, but sprite animations
        // have a separate clock. Preserve any blink held while resting.
        this.fox.anims.timeScale = paused ? 0 : 1;
        for (const { actor } of this.heroes) actor.anims.timeScale = paused ? 0 : 1;
    }

    sleep(): void {
        if (this.reduced) return;
        this.sleeping = true;
        for (const { actor, blink } of this.heroes) {
            actor.anims.pause(actor.anims.currentAnim?.frames.find(frame => Number(frame.textureFrame) === blink));
        }
        this.scene.time.delayedCall(1160, () => {
            if (this.sleeping) this.heroes.forEach(h => h.actor.anims.resume());
            this.sleeping = false;
        });
    }

    walk(target: Point, done: () => void, lookAt = this.fox.x): void {
        // The rightmost knight follows the destination. Keep A on the left,
        // in HUD order, so the two healing trails never cross.
        const leader = this.heroes[this.heroes.length - 1].actor;
        const other = this.heroes.length === 2 ? this.heroes[0].actor : undefined;
        const start = { x: leader.x, y: leader.y };
        const distance = Math.hypot(start.x - target.x, start.y - target.y);
        const right = target.x > start.x;
        const cross = (start.x < 598 && target.x > 803) || (start.x > 803 && target.x < 598);
        const rearStart = other && { x: other.x, y: other.y };
        const rearEnd = target.x - Phaser.Math.Linear(129, 105, Phaser.Math.SmoothStep(target.x, 553, 880));
        // Keep both sets of feet on the path below the stone ring. The rear knight follows
        // the same bend at their own x so their feet don't cross the stone ring on turns.
        const position = (progress: number) => {
            const x = Phaser.Math.Linear(start.x, target.x, progress);
            const bend = (px: number) => cross ? Math.min(
                Phaser.Math.SmoothStep(px, 422, 567), 1 - Phaser.Math.SmoothStep(px, 810, 915),
                Phaser.Math.SmoothStep(progress, 0, .22), 1 - Phaser.Math.SmoothStep(progress, .78, 1),
            ) : 0;
            const y = Phaser.Math.Linear(start.y, target.y, progress);
            leader.setPosition(x, Phaser.Math.Linear(y, 655, bend(x)));
            if (other && rearStart) {
                const px = Phaser.Math.Linear(rearStart.x, rearEnd, progress);
                const py = Phaser.Math.Linear(rearStart.y, target.y - 7, progress);
                other.setPosition(px, Phaser.Math.Linear(py, 648, bend(px)));
            }
        };
        const finish = () => {
            position(1);
            this.walking = false;
            for (const { actor, config } of this.heroes) {
                actor.setFlipX(actor.x > lookAt);
                if (!this.reduced) actor.play(config.idleAnim, true);
            }
            done();
        };
        this.sleeping = false;
        if (this.reduced || distance < 8) { finish(); return; }
        this.walking = true;
        this.step = 0;
        for (const { actor, config } of this.heroes) {
            actor.anims.resume();
            actor.setFlipX(!right).play(config.walkAnim);
        }
        this.scene.tweens.addCounter({
            from: 0, to: 1, duration: Phaser.Math.Clamp(distance / .397, 220, 1700),
            ease: (u: number) => u * .61 + .39 * u * u * (3 - 2 * u),
            onUpdate: tween => position(tween.getValue() ?? 1), onComplete: finish,
        });
    }
}
