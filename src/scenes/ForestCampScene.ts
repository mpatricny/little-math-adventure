import Phaser from 'phaser';
import { gameAudio, sfx, voice } from '../audio/AudioDirector';
import { sceneCue } from '../audio/SceneAudioPlugin';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { CAMP_ROOM } from '../systems/ForestCamp';
import { preloadForestRooms, resolveForestRoomSceneKey } from '../systems/ForestRoomRouting';
import { GameStateManager } from '../systems/GameStateManager';
import { JourneySystem } from '../systems/JourneySystem';
import { SceneBuilder } from '../systems/SceneBuilder';
import type { SceneAssetPlugin } from '../systems/SceneAssetPlugin';
import { ForestCampLight } from '../ui/ForestCampLight';
import { campPause } from '../ui/ForestCampPause';
import { campShadow, ForestCampParty } from '../ui/ForestCampParty';
import { forestLight } from '../ui/ForestLight';
import { ForestTrail, type TrailSign } from '../ui/ForestTrail';
import { WalkingSceneHud } from '../ui/WalkingSceneHud';

type Container = Phaser.GameObjects.Container;
type Image = Phaser.GameObjects.Image;
type Action = 'fire' | 'tent' | 'chest' | 'town' | 'retry';
type Entry = { fromDirection?: 'left' | 'right'; fromSave?: boolean; fromTown?: boolean; afterDefeat?: boolean };
interface CampRoom {
    objects: { id: string; type: string; host: string; reward?: { gold: number }; healPercent?: number }[];
    exits: { targetRoom: string; direction: 'left' | 'right' }[];
}

/** Walkable campsite. Arrival, lighting, resting and returning to town are separate transactions. */
export class ForestCampScene extends Phaser.Scene {
    declare sceneAssets: SceneAssetPlugin;
    private readonly journey = JourneySystem.getInstance();
    private readonly gameState = GameStateManager.getInstance();
    private builder!: SceneBuilder;
    private room!: CampRoom;
    private light!: ForestCampLight;
    private party!: ForestCampParty;
    private hud!: WalkingSceneHud;
    private chest!: Image;
    private town!: Image;
    private shine!: Image;
    private townGlow!: Image;
    private readonly targets = new Map<Action, Container>();
    private signs: TrailSign[] = [];
    private hover?: Action;
    private pressed?: { id: Action; pointer: number };
    private pending?: Action;
    private retryAction?: () => void;
    private leaving = false;
    private canHeal = false;
    private healing = false;
    private opened = false;
    private clock = 0;
    private voicePending?: { id: string; mute: number };
    private chestWidth = 0;
    private chestGround = 0;
    private townScale = 1;
    private feedback?: Phaser.GameObjects.Container;
    fireLit = false;

    constructor() { super({ key: 'ForestCampScene' }); }

    preload(): void { preloadForestRooms(this); }

    create(entry: Entry = {}): void {
        const room = this.cache.json.get('forestRooms')?.rooms?.[CAMP_ROOM] as CampRoom | undefined;
        if (!room || !this.journey.arriveAtCamp()) {
            this.scene.start('TownScene');
            return;
        }
        this.room = room;
        this.input.enabled = true;
        this.leaving = false;
        this.pending = this.hover = this.pressed = this.retryAction = this.feedback = undefined;
        this.clock = 0;
        this.voicePending = undefined;
        this.healing = false;
        this.fireLit = this.journey.isWaypointUnlocked(CAMP_ROOM);
        if (!this.fireLit) gameAudio().preload(['camp.ignite', this.arrivalVoice(), 'amb.camp']);
        this.opened = this.journey.isObjectLooted(CAMP_ROOM, 'chest_simple');
        this.canHeal = this.health().some(p => p.hp < p.maxHp);
        this.builder = new SceneBuilder(this);
        this.builder.buildScene('ForestCampScene');
        this.light = new ForestCampLight(this, this.builder, this.fireLit);
        this.party = new ForestCampParty(this, this.builder, entry.fromDirection === 'right' ? 'fromGrove'
            : entry.fromTown || entry.afterDefeat || entry.fromSave ? 'return' : 'spawn', this.light.reduced);
        this.party.update(0, this.fireLit ? 1 : 0);
        this.hud = new WalkingSceneHud(this, {
            deferBook: true,
            onPauseChange: paused => this.party.setPaused(paused),
            pauseShortcuts: (menu, door) => {
                this.clearPointer();
                return campPause(this, this.builder, menu, door);
            },
        });
        this.createObjects();
        this.createTargets();
        this.refreshControls();
        if (entry.afterDefeat && this.fireLit) sfx(this, 'camp.return');
        this.input.on('pointerdown', this.walkGround, this);
        this.input.on('gameout', this.clearPointer, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.input.off('pointerdown', this.walkGround, this);
            this.input.off('gameout', this.clearPointer, this);
            this.targets.clear();
            this.signs = [];
            this.retryAction = undefined;
        });
    }

    private health() {
        const a = this.gameState.getPlayer();
        const b = CoopSessionManager.getInstance().readPartnerSnapshot();
        return (b ? [a, b] : [a]).map(({ hp, maxHp }) => ({ hp, maxHp }));
    }

    private arrivalVoice() {
        return this.gameState.getPlayer().characterType === 'boy_knight' ? 'vo.camp.boy' : 'vo.camp.girl';
    }

    private createObjects(): void {
        this.chest = this.builder.get<Image>('campChest')!.setOrigin(.5, 1);
        this.chestWidth = this.chest.displayWidth;
        this.chestGround = this.chest.y;
        const { x, y, depth } = this.chest;
        campShadow(this, depth - .1, 268, 62).setPosition(x + 24, y - 14).setRotation(.04);
        campShadow(this, depth - .1, 185, 39).setPosition(x, y - 12);
        this.shine = forestLight(this, x - 29, y - 64, 34, '#ffefac').setDepth(depth + .1).setAlpha(0);
        this.town = this.builder.get<Image>('campTownButton')!;
        this.townScale = this.town.scaleX;
        this.townGlow = forestLight(this, this.town.x, this.town.y, 160, '#ffc642')
            .setDepth(this.town.depth - 1).setAlpha(0);
        if (this.fireLit) this.setChest();
    }

    private setChest(): void {
        this.chest.setTexture(this.opened ? 'camp-open' : 'camp-chest');
        this.chest.setScale(this.chestWidth / this.chest.width * (this.opened ? 184 / 174 : 1));
    }

    private createTargets(): void {
        const target = (id: Action, host: string) => {
            const box = this.builder.getElementDef(host)!;
            const root = this.builder.get<Container>(host)!.setSize(box.width!, box.height!);
            root.on('pointerover', () => { if (!this.busy()) this.hover = id; });
            root.on('pointerout', () => {
                if (this.hover === id) this.hover = undefined;
                if (this.pressed?.id === id) this.pressed = undefined;
            });
            root.on('pointerdown', (p: Phaser.Input.Pointer) => {
                if (!this.busy() && !this.pressed) {
                    this.hover = id;
                    this.pressed = { id, pointer: p.id };
                }
            });
            root.on('pointerup', (p: Phaser.Input.Pointer) => {
                if (this.pressed?.pointer !== p.id || this.pressed.id !== id) return;
                this.clearPointer();
                if (!p.wasTouch) this.hover = id;
                if (!this.busy()) this.activate(id);
            });
            this.targets.set(id, root);
        };
        for (const obj of this.room.objects) {
            if (obj.type === 'campfire') target('fire', obj.host);
            if (obj.type === 'rest') target('tent', obj.host);
            if (obj.type === 'chest') target('chest', obj.host);
        }
        target('town', 'campTownButtonHost');
        target('retry', 'campRetry');

        const retry = this.targets.get('retry')!;
        const icon = this.add.graphics();
        icon.fillStyle(0x201e26, .96).fillCircle(0, 0, 49).lineStyle(3, 0xeecc86).strokeCircle(0, 0, 49);
        icon.lineStyle(6, 0xffebae).beginPath().arc(0, 0, 24, -.58, 4.23).strokePath()
            .beginPath().moveTo(-14, -7).lineTo(-14, -22).lineTo(-30, -21).strokePath();
        icon.fillStyle(0xb0322e).fillCircle(33, 25, 16).lineStyle(3, 0xffebae).strokeCircle(33, 25, 16);
        icon.lineStyle(4, 0xffebae).lineBetween(26, 18, 40, 32).lineBetween(40, 18, 26, 32);
        retry.add(icon);
        const trail = new ForestTrail(this, CAMP_ROOM);
        this.signs = this.room.exits.map(exit => trail.sign(exit.direction, { painted: true, onFollow: () => {
            if (!this.fireLit || this.busy() || this.retryAction) return;
            const rooms = this.cache.json.get('forestRooms');
            this.leave(resolveForestRoomSceneKey(rooms, exit.targetRoom), {
                roomId: exit.targetRoom, fromDirection: exit.direction === 'left' ? 'right' : 'left',
            });
        } }));
    }

    private clearPointer(): void {
        this.pressed = undefined;
        this.hover = undefined;
    }

    private busy(): boolean {
        return this.leaving || this.party.walking || this.hud.isBookOpen() || this.hud.isMenuOpen();
    }

    private refreshControls(): void {
        this.clearPointer();
        for (const [id, root] of this.targets) {
            const active = this.retryAction ? id === 'retry' : id === 'fire' ? !this.fireLit
                : id !== 'retry' && this.fireLit && (id !== 'chest' || !this.opened);
            if (active) root.setVisible(true).setInteractive({ useHandCursor: true });
            else root.setVisible(false).disableInteractive();
        }
        this.town.setVisible(this.fireLit);
        this.hud.setControlsEnabled(this.fireLit);
        for (const sign of this.signs) sign.setVisible(this.fireLit);
    }

    private activate(id: Action): void {
        if (id === 'retry') {
            const retry = this.retryAction;
            this.retryAction = undefined;
            retry?.();
            return;
        }
        if (id === 'fire') {
            if (!this.journey.lightCampfire()) { this.retry(() => this.activate('fire')); return; }
            this.fireLit = true;
            this.light.ignite();
            this.setChest();
            this.refreshControls();
            sfx(this, 'camp.ignite');
            sceneCue(this, 'm07_rest');
            const audio = gameAudio();
            if (audio.settings.voice) this.voicePending = { id: this.arrivalVoice(), mute: audio.voiceMuteRevision };
            return;
        }
        if (!this.fireLit) return;
        if (id === 'town') {
            if (!this.journey.pauseRoomJourneyAtWaypoint(CAMP_ROOM)) { this.retry(() => this.activate('town')); return; }
            this.leave('TownScene');
            return;
        }
        if ((id === 'chest' && this.opened) || (id === 'tent' && this.healing)) return;
        const spot = id === 'tent' ? this.party.heroes.length > 1 ? 'campPairBed' : 'campBed' : 'campLootSpot';
        const { x, y } = this.builder.get<Container>(spot)!;
        this.pending = id;
        this.party.walk({ x, y: y + (id === 'chest' && this.party.heroes.length > 1 ? 15 : 0) }, () => {
            this.pending = undefined;
            if (id === 'tent') this.heal();
            else this.loot();
        }, id === 'chest' ? this.chest.x : undefined);
    }

    private retry(action: () => void): void {
        this.retryAction = action;
        this.refreshControls();
    }

    private leave(scene: string, data?: object): void {
        this.leaving = true;
        this.input.enabled = false;
        this.voicePending = undefined;
        gameAudio().cancel(this);
        if (scene === 'TownScene') {
            // Town also requires its interiors. Keep the live camp behind this
            // final load instead of clearing the canvas between the two rooms.
            this.sceneAssets.openWhenReady(scene, () => this.scene.start(scene, data), 260);
            return;
        }
        this.scene.start(scene, data);
    }

    private walkGround(p: Phaser.Input.Pointer, hits: Phaser.GameObjects.GameObject[]): void {
        if (!this.fireLit || this.busy() || this.retryAction || hits.length) return;
        const x = p.worldX, y = p.worldY;
        if (y < 568 || y > 656 || x < (this.party.heroes.length > 1 ? 331 : 205)
            || x > 1115 || (x >= 422 && x <= 839)) return;
        this.party.walk({ x, y }, () => {});
    }

    private heal(): void {
        const before = this.health();
        if (before.every(p => p.hp >= p.maxHp)) {
            const spot = this.builder.get<Container>(before.length > 1 ? 'campFullPair' : 'campFull')!;
            const ok = this.add.container(spot.x, spot.y).setDepth(spot.depth).setName('campHealthy');
            const heart = this.add.image(0, 0, 'camp-heart');
            const check = this.add.image(31, 8, 'camp-check');
            ok.add([heart.setScale(49 / heart.width), check.setScale(33 / check.width)]);
            this.transient(ok, 1350);
            this.refreshControls();
            return;
        }
        const bed = this.room.objects.find(obj => obj.id === 'tent_rest')!;
        if (!this.journey.restAtCamp(bed.healPercent!)) { this.retry(() => this.heal()); return; }
        const after = this.health();
        this.healing = true;
        this.time.delayedCall(this.light.reduced ? 1000 : 1900, () => { this.healing = false; });
        this.canHeal = after.some(p => p.hp < p.maxHp);
        this.party.sleep();
        sfx(this, 'camp.rest');
        this.refreshControls();
        after.forEach(({ hp, maxHp }, i) => {
            if (hp <= before[i].hp) return;
            const target = this.hud.healthTarget(i);
            const { x, y } = this.party.heroes[i].actor;
            const reduced = this.light.reduced;
            const count = reduced ? 1 : 4;
            const hearts = Array.from({ length: count }, (_, n) => {
                const heart = this.add.image(0, 0, 'camp-heart');
                const width = 57 - n * 4;
                const glow = forestLight(this, 0, 0, width * 2.7, '#ffb032').setAlpha(.82);
                const trail = this.add.container(x, y - 180, [glow, heart.setScale(width / heart.width)])
                    .setDepth(target.depth + 1).setName('campHeart').setAlpha(0);
                if (!reduced) {
                    const edge = width * .39;
                    const glint = forestLight(this, edge, edge, 42, '#ffeb89');
                    trail.add([glint, this.add.star(edge, edge, 4, 1.5, 6, 0xfff1a4)]);
                }
                return trail;
            });
            this.sceneHeal(i, before[i].hp / maxHp, hp / maxHp, reduced);
            const bar = reduced ? undefined : forestLight(this, target.x, target.y - 22, 184, '#a7ff29')
                .setDisplaySize(184, 48).setDepth(target.depth + .5).setAlpha(0);
            this.tweens.addCounter({
                from: 0, to: 1.9, duration: reduced ? 1000 : 1900,
                onUpdate: tween => {
                    const age = tween.getValue() ?? 1.9;
                    if (bar) bar.alpha = .56 * Phaser.Math.SmoothStep(age, .62, .78)
                        * (1 - Phaser.Math.SmoothStep(age, 1.48, 1.86));
                    for (let n = 0; n < count; n++) {
                        const u = reduced ? .28 : Phaser.Math.Clamp((age - .19 * n) / 1.31, 0, 1);
                        const arc = (i ? 35 : -22) * Math.sin(Math.PI * u);
                        hearts[n].setPosition(Phaser.Math.Linear(x, target.x, u) + arc,
                            Phaser.Math.Linear(y - 180, target.y, u)).setScale(1 - u * .48)
                            .setAlpha(reduced ? 1 : Math.min(1, u * 9, (1 - u) * 5));
                    }
                },
                onComplete: () => {
                    bar?.destroy();
                    hearts.forEach(h => h.destroy());
                },
            });
        });
    }

    private sceneHeal(index: number, from: number, to: number, reduced: boolean): void {
        if (reduced) { this.hud.setHealth(index, to); return; }
        this.tweens.addCounter({
            from, to, delay: 480, duration: 1100, ease: 'Sine.inOut',
            onUpdate: tween => this.hud.setHealth(index, tween.getValue() ?? to),
        });
    }

    private loot(): void {
        const chest = this.room.objects.find(obj => obj.id === 'chest_simple')!;
        const amount = chest.reward!.gold;
        if (!this.journey.openCampChest(chest.id, amount)) { this.retry(() => this.loot()); return; }
        this.opened = true;
        this.setChest();
        this.refreshControls();
        sfx(this, 'camp.chest');
        const host = this.builder.get<Container>('campPurse')!;
        const box = this.builder.getElementDef('campPurse')!;
        const bag = this.add.image(0, 0, 'camp-purse');
        bag.setScale(Math.min(box.width! / bag.width, box.height! / bag.height));
        const count = this.add.text(0, 62, '+' + amount, {
            resolution: 2, fontFamily: 'Georgia, serif', fontStyle: 'bold', fontSize: '31px',
            color: '#fff1ab', stroke: '#21100a', strokeThickness: 4,
        }).setOrigin(.5);
        const reward = this.add.container(host.x, host.y, [
            forestLight(this, 0, 0, 187, '#ffbe31').setAlpha(.66), bag, count,
        ]).setName('campPouch').setDepth(host.depth);
        if (!this.light.reduced) {
            reward.setAlpha(0);
            reward.y += 46;
            this.tweens.add({ targets: reward, alpha: 1, duration: 210, ease: 'Sine.inOut' });
            this.tweens.add({ targets: reward, y: host.y - 7, duration: 700, ease: 'Sine.out' });
            this.tweens.add({ targets: bag, angle: { from: -5, to: 5 }, duration: 410,
                ease: 'Sine.inOut', yoyo: true, repeat: 1 });
            for (let i = 0; i < 8; i++) {
                const sparkle = forestLight(this, Math.sin(i * 7.6) * 54, 37, 22, '#ffda65').setAlpha(0);
                reward.add(sparkle);
                this.tweens.add({ targets: sparkle, duration: 580, delay: 90 * i, y: -47,
                    alpha: { from: 0, to: 1, ease: 'Sine.inOut', yoyo: true, duration: 290 } });
            }
        }
        this.transient(reward, 1950);
    }

    private transient(effect: Container, duration: number): void {
        this.feedback?.destroy();
        this.feedback = effect;
        this.tweens.add({ targets: effect, alpha: { from: 1, to: 0 }, delay: duration - 300, duration: 300, onComplete: () => {
            if (this.feedback === effect) this.feedback = undefined;
            effect.destroy();
        } });
    }

    update(_time: number, delta: number): void {
        if (!this.hud || this.hud.isMenuOpen() || this.hud.isBookOpen()) return;
        // Phaser's smoothed delta can report 17 ms for a 200 ms software frame.
        // Keep the fire, paths and voice on one clock, excluding long background gaps.
        const elapsed = Math.min(250, this.game.loop.rawDelta || delta);
        this.clock += elapsed / 1000;
        const focus = this.pending ?? this.hover ?? '';
        this.light.update(elapsed, focus, !!this.pressed, this.canHeal && !this.party.walking, !!this.retryAction);
        const age = this.light.litAge;
        if (this.voicePending && age >= .87) {
            const { id, mute } = this.voicePending;
            this.voicePending = undefined;
            if (mute === gameAudio().voiceMuteRevision) voice(this, id);
        }
        const fade = !this.fireLit ? 0 : this.light.reduced ? 1 : Phaser.Math.SmoothStep(age, .31, .77);
        this.party.update(elapsed, this.light.reduced ? Number(this.fireLit) : Phaser.Math.SmoothStep(age, .02, .53));
        const townFocus = focus === 'town';
        this.town.setAlpha(fade).setScale(this.townScale * (townFocus ? this.pressed ? .94 : 1.06 : 1));
        this.townGlow.alpha = townFocus ? fade * .52 : 0;
        for (const sign of this.signs) sign.root.alpha = fade;
        const active = !this.opened && focus === 'chest';
        this.chest.y = this.chestGround + (active ? this.pressed ? 1 : -3 : 0);
        const shine = this.light.reduced ? .18 : (.5 + .5 * Math.cos(this.clock * 2.4)) ** 8;
        this.shine.setScale((active ? 48 : 22 + 15 * shine) / this.shine.width)
            .setAlpha(this.opened ? 0 : fade * (active ? 1 : shine));
    }
}
