import { followTownFox } from '../appearance/TownFox';
import { wearLook } from '../appearance/PlayerArt';
import { lakeGuide } from '../audio/LakeGuide';
import { chapterSpeech } from '../audio/ChapterSpeech';
import { LAKE_HEART, LAKE_SITES, lakeAwake, lakeKnown, lakeSealReady, hasLakePearl } from '../systems/SilverpondRituals';
import { sfx } from '../audio/AudioDirector';
import { acquirePuzzle, puzzleProfile, puzzleProgress, recordPuzzleAnswer } from '../systems/puzzles/PuzzleService';
import { hidePuzzle, showPuzzle } from '../telemetry/PuzzleTracking';
import { observePuzzleViewState, stopObservingPuzzleViewState } from '../ui/PuzzleViewState';
import { isCurrentLightChallenge, traceUnderwaterLight, underwaterLightChallenge } from '../systems/UnderwaterLightPuzzle';
import { underwaterWordCipher } from '../systems/UnderwaterWordCipher';
import { cipherWord } from '../systems/puzzles/WordPuzzles';
import type { PuzzleFamily, PuzzleInstance, PuzzleProfile } from '../types/puzzles';
import Phaser from 'phaser';
import { createZyxDialogPortrait } from '../ui/ZyxDialogPortrait';
import type { EnemyDefinition, MathStats, PlayerState } from '../types';
import type { UnderwaterRoom } from '../types/underwater';
import { GameStateManager } from '../systems/GameStateManager';
import { SaveSystem } from '../systems/SaveSystem';
import { visiblePlayerIdentity, type VisiblePlayerIdentity } from '../systems/PlayerIdentity';
import { underwaterHotspotState, type UnderwaterHotspotState, type UnderwaterHotspotTarget } from '../systems/UnderwaterHotspotState';
import { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { MasterySystem } from '../systems/MasterySystem';
import { beginActivity } from '../ui/paths/ActivityWindow';
import { underwaterBellChallenge } from '../systems/UnderwaterBellProblems';
import { underwaterCurrentChallenge } from '../systems/UnderwaterCurrentProblems';
import { underwaterPumpChallenge } from '../systems/UnderwaterPumpProblems';
import { underwaterReverseChallenge } from '../systems/UnderwaterReverseProblems';
import { underwaterRoutingChallenge } from '../systems/UnderwaterRoutingProblems';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { ManaSystem } from '../systems/ManaSystem';
import { createEncounterCatalog } from '../systems/EncounterCatalog';
import {
    canEnterUnderwater, canRestoreUnderwaterMechanism, canUseUnderwaterExit, claimUnderwaterChest, getUnderwaterProgress,
    recordUnderwaterPuzzleAttempt, UNDERWATER_ROOMS, UNDERWATER_START, visitUnderwaterRoom,
    canOpenUnderwaterChest, restoreUnderwaterMechanism, recordUnderwaterMechanismAttempt,
    completeUnderwaterMechanismStage, getUnderwaterSeals,
    claimUnderwaterDepthCrystal, setUnderwaterRestPoint, getUnderwaterRestPoint,
} from '../systems/UnderwaterProgressSystem';
import { UnderwaterUI, waterHost } from '../ui/UnderwaterUI';
import { WalkingSceneHud } from '../ui/WalkingSceneHud';
import { waterArtwork } from '../ui/UnderwaterTheme';
import type { WaterBox } from '../ui/UnderwaterTheme';
import { UNDERWATER_WAYMARK_TEXTURES, UNDERWATER_PEARL_TEXTURES } from '../ui/UnderwaterWaymarks';
import { UnderwaterHotspot, waterRipple, dissolveUnderwaterKelpLayers } from '../ui/UnderwaterWorldFX';
import { UnderwaterLivingBackdrop } from '../ui/UnderwaterLivingBackdrop';
import { UnderwaterBellPuzzle } from '../ui/UnderwaterBellPuzzle';
import { UnderwaterBellMotion } from '../ui/UnderwaterBellMotion';
import { UnderwaterWordChest } from '../ui/UnderwaterWordChest';
import { UnderwaterChestReward, type UnderwaterChestLoot } from '../ui/UnderwaterChestReward';
import { UnderwaterCurrentPuzzle } from '../ui/UnderwaterCurrentPuzzle';
import { UnderwaterPumpPuzzle } from '../ui/UnderwaterPumpPuzzle';
import { UnderwaterReversePuzzle } from '../ui/UnderwaterReversePuzzle';
import { UnderwaterRoutingPuzzle } from '../ui/UnderwaterRoutingPuzzle';
import { UnderwaterLightPuzzle } from '../ui/UnderwaterLightPuzzle';
import { waterPearl } from '../ui/UnderwaterPearls';
import { getPlayerSpriteConfig } from '../utils/characterUtils';
import { RuneFishSprite } from '../ui/RuneFishSprite';
import { MermaidSprite, hasMermaidForm } from '../ui/MermaidSprite';
import { needsDepthCrystalShipReturn } from '../systems/DepthCrystalProgressSystem';
import { createEnemyRankBadge } from '../ui/EnemyRankBadge';

type EntryData = { preview?: boolean; fromSurface?: boolean; roomId?: string; entryId?: string; battleLost?: boolean; resumeX?: number; arriving?: boolean; guardianFreed?: boolean; awakened?: boolean; firstDive?: boolean; heardBoots?: boolean };

/** First playable slice. The graph and stable progress IDs can grow without replacing saves. */
export class UnderwaterRoomScene extends Phaser.Scene {
    private activePuzzle?: PuzzleInstance;
    private activePuzzleKey = '';
    private puzzleOwner: 'A' | 'B' = 'A';
    private builder!: SceneBuilder;
    private ui!: UnderwaterUI;
    private hud!: WalkingSceneHud;
    private room!: UnderwaterRoom;
    private roomId = UNDERWATER_START;
    private entryId = 'surface';
    private entry: EntryData = {};
    private blocked = false;
    private loadFailed = false;
    private transitioning = false;
    private party: Phaser.GameObjects.Container[] = [];
    private path: Array<{ x: number; y: number }> = [];
    bellPuzzle?: UnderwaterBellPuzzle;
    private finishBell?: ReturnType<typeof beginActivity>;
    private reviewingBell = false;
    wordChest?: UnderwaterWordChest;
    currentPuzzle?: UnderwaterCurrentPuzzle;
    pumpPuzzle?: UnderwaterPumpPuzzle;
    reversePuzzle?: UnderwaterReversePuzzle;
    routingPuzzle?: UnderwaterRoutingPuzzle;
    lightPuzzle?: UnderwaterLightPuzzle;
    livingBackdrop?: UnderwaterLivingBackdrop;
    private hotspots: UnderwaterHotspot[] = [];
    private bellHotspot?: UnderwaterHotspot;
    private guardianHotspot?: UnderwaterHotspot;
    private bellLights: Phaser.GameObjects.Image[] = [];
    private bellMotion?: UnderwaterBellMotion;
    private exits: Array<{ id: string; hotspot: UnderwaterHotspot; blockers: Phaser.GameObjects.Image[] }> = [];
    private mechanismHotspot?: UnderwaterHotspot;
    private refreshChest?: () => void;
    private revealing = false;
    private pendingSeal?: 'shell' | 'current';
    private seals = new Map<string, Phaser.GameObjects.Container>();

    constructor() { super({ key: 'UnderwaterRoomScene' }); }

    init(data: EntryData = {}): void {
        this.entry = data;
        this.activePuzzle = undefined;
        this.activePuzzleKey = '';
        this.finishBell = undefined;
        this.reviewingBell = false;
        this.party = [];
        this.path = [];
        this.bellPuzzle = undefined;
        this.wordChest = undefined;
        this.currentPuzzle = undefined;
        this.pumpPuzzle = undefined;
        this.reversePuzzle = undefined;
        this.routingPuzzle = undefined;
        this.lightPuzzle = undefined;
        this.livingBackdrop = undefined;
        this.hotspots = [];
        this.bellHotspot = undefined;
        this.guardianHotspot = undefined;
        this.bellLights = [];
        this.bellMotion = undefined;
        this.exits = [];
        this.mechanismHotspot = undefined;
        this.refreshChest = undefined;
        this.revealing = false; this.pendingSeal = undefined; this.seals = new Map();
        this.transitioning = false;
        this.loadFailed = false;
        this.input.enabled = true;
        const state = GameStateManager.getInstance();
        const coop = CoopSessionManager.getInstance();
        coop.activatePlayerA();
        if (data.preview && !state.isPreviewActive()) {
            if (coop.isCoopActive()) coop.endSession();
            state.beginUnderwaterPreview();
            MasterySystem.destroyInstance();
        }
        this.blocked = !state.isPreviewActive() && !canEnterUnderwater(state.getPlayer());
        const progress = getUnderwaterProgress(state.getPlayer());
        this.roomId = data.fromSurface ? UNDERWATER_START : data.roomId ?? progress.roomId;
        if (!UNDERWATER_ROOMS[this.roomId]) this.roomId = UNDERWATER_START;
        this.entryId = data.fromSurface ? 'surface' : data.entryId ?? progress.entryId;
        if (data.battleLost) {
            const rest = getUnderwaterRestPoint(state.getPlayer());
            this.roomId = rest.roomId; this.entryId = rest.entryId;
        }
        this.room = UNDERWATER_ROOMS[this.roomId];
        if (data.fromSurface || data.battleLost) this.eachPlayer(player => { delete getUnderwaterProgress(player).position; });
    }

    preload(): void {
        if (this.blocked) return;
        // SceneAssetPlugin queues the scene dependencies before this hook. Its
        // UI artwork is available in create(), not while the loader is running.
        const errorListener = () => { this.loadFailed = true; };
        this.load.on('loaderror', errorListener);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.load.off('loaderror', errorListener);
        });
    }

    create(): void {
        if (this.blocked) {
            this.scene.start('SilverpondTownMockScene');
            return;
        }
        this.ui?.close();
        this.ui = new UnderwaterUI(this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.savePuzzle();
            if (this.activePuzzle) {
                hidePuzzle(this.activePuzzle);
                stopObservingPuzzleViewState(this.activePuzzle.state);
            }
        });
        if (this.loadFailed) {
            this.ui.dialog('SPOJENÍ', '📶 ↻', 'ZKUSIT ZNOVU', () => this.scene.restart(this.entry), () => this.scene.start('MenuScene'), 'ZPĚT DO MENU');
            return;
        }
        const progress = this.progress();
        if (!progress.introSeen) {
            this.showSurfaceIntro();
            return;
        }
        this.builder = new SceneBuilder(this);
        this.builder.buildScene(this.room.layout);
        this.eachPlayer(player => visitUnderwaterRoom(player, this.roomId, this.entryId));
        this.path = [0, 1, 2, 3].map(index => {
            const point = this.builder.getZone(`path${index}`);
            if (!point) {
                throw new Error(`Missing underwater path point ${index}`);
            }
            return point;
        }).sort((a, b) => a.x - b.x);
        if (this.entry.battleLost) {
            this.rest();
        }
        this.createParty();
        if (this.entry.firstDive) {
            const count = this.party.filter(member => member.list.some(child => child instanceof RuneFishSprite)).length;
            const both = this.party.length === 2;
            const boots = this.entry.heardBoots && this.party[0]?.list.some(child => child instanceof MermaidSprite);
            // The first half-second includes the room's noninteractive fade-in.
            if (boots) chapterSpeech(this, 's01.tail', {
                delay: 500, valid: () => !this.transitioning && !this.ui.modal && !this.hud?.isBookOpen() && !this.hud?.isMenuOpen(),
            });
            this.time.delayedCall(boots ? 1900 : 500, () => lakeGuide(this,
                count === this.party.length ? (both ? 'duo' : 'solo') : 'tails', 'seals'));
        }
        this.createWaterEffects();
        const title = this.ui.text('titleHost', this.room.name, 24);
        this.tweens.add({
            targets: title, alpha: 0, delay: 2400, duration: 600
        });
        this.room.exits.forEach(exit => {
            const host = waterHost(this.builder, exit.host);
            const hotspot = this.createHotspot({
                kind: 'exit', id: exit.id
            }, exit.host, exit.host.replace('Host', 'MarkerHost'), exit.target === 'surface' ? 'stairs' : 'arch', state => {
                if (state.action === 'hint') {
                    if (exit.requiresSeals) {
                        this.bellHotspot?.pulse();
                        for (const seal of this.seals.values())
                            waterRipple(this, seal.x, seal.y, seal.depth);
                    }
                    else if (exit.requiresBell) {
                        this.bellHotspot?.pulse();
                    }
                    else if (exit.requiresShortcut || exit.requiresMechanism) {
                        this.mechanismHotspot?.pulse();
                    }
                    else
                        this.guardianHotspot?.pulse();
                    return;
                }
                hotspot.pulse();
                this.swimTo(host.x, () => {
                    if (this.hotspotState({
                        kind: 'exit', id: exit.id
                    }).action === 'enter') {
                        this.enterOpening(host, exit.target, exit.entry, exit.descent);
                    }
                });
            });
            const blockers: Phaser.GameObjects.Image[] = [];
            if (exit.requiresBell || exit.requiresShortcut || exit.requiresMechanism || exit.requiresEncounter || exit.requiresSeals) {
                // Each approved layer follows the original doorway, independently
                // of its touch target. SceneBuilder owns its texture, pose and depth.
                const id = exit.host.replace('Host', 'KelpHost');
                const layer = this.builder.get<Phaser.GameObjects.Image>(id);
                if (!layer) throw new Error(`Missing underwater gate artwork: ${this.roomId}:${id}`);
                const box = waterHost(this.builder, id);
                layer.setScale(Math.min(box.width / layer.width, box.height / layer.height));
                layer.setData('waterArtwork', true).setData('waterGateDetail', true);
                blockers.push(layer);
            }
            this.exits.push({ id: exit.id, hotspot, blockers });
        });
        this.refreshExits();
        // A rescued seahorse can ride a restored current back to its source.
        this.room.arrivals?.forEach(arrival => {
            this.createHotspot({
                kind: 'arrival', id: arrival.id
            }, arrival.host, arrival.host, 'arrival', (state) => {
                const way = UNDERWATER_ROOMS[arrival.from]?.exits.find(e=>e.passage===arrival.passage);
                if (state.action !== 'enter' || !way) return;
                const host = waterHost(this.builder, arrival.host);
                this.swimTo(host.x,()=>{
                    if(this.hotspotState({kind:'arrival',id:arrival.id}).action==='enter')
                        this.enterOpening(host, arrival.from, way.id);
                });
            });
        });
        if (this.room.encounter) {
            this.createGuardian();
        }
        if (this.room.mechanism) {
            this.createMechanism();
        }
        if (this.room.chest) {
            this.createChest();
        }
        if (this.room.puzzle) {
            this.createBellHub();
        }
        if (this.room.rest) {
            this.createRestPoint();
        }
        if (this.room.finale) {
            this.createFinale();
        }
        this.refreshHotspots();
        this.hud = new WalkingSceneHud(this, {
            onMenu: () => this.leaveToMenu()
        });
        this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.busy() || pointer.y < 220 || this.input.hitTestPointer(pointer).length > 0) {
                return;
            }
            this.swimTo(pointer.x);
        });
        // The shared pause menu owns Escape and fullscreen, as in other walking scenes.
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.input.removeAllListeners('pointerdown');
        });
        this.cameras.main.fadeIn(350, 4, 43, 55);
        this.revealing = true;
        this.time.delayedCall(550, () => {
            this.revealing = false;
            this.presentUnlocks();
        });
        // A book/pause overlay may have been open during arrival; reveal as soon as it closes.
        this.time.addEvent({
            delay: 500, loop: true, callback: () => {
                if (!this.busy()) {
                    this.refreshHotspots();
                    this.presentUnlocks();
                }
            }
        });
        if (this.entry.battleLost) {
            this.ui.notice('♥ Zdraví doplněno');
        }
    }

    private worldPlayer(): PlayerState {
        const coop = CoopSessionManager.getInstance();
        return coop.isCoopActive() && coop.getActivePlayer() === 'B'
            ? SaveSystem.load(coop.getPlayerASlotIndex())?.player ?? this.player() : this.player();
    }
    private hotspotState(target: UnderwaterHotspotTarget) {
        return underwaterHotspotState(this.worldPlayer(), this.roomId, target);
    }
    private createHotspot(
        target: UnderwaterHotspotTarget,
        hostId: string,
        markerId: string | undefined,
        kind: 'arch' | 'stairs' | 'arrival' | 'bell' | 'spring' | 'chest',
        onClick: (state: UnderwaterHotspotState) => void,
        body = waterHost(this.builder, hostId),
    ) {
        const hotspot = new UnderwaterHotspot(this, body, {
            id: hostId.replace('Host', 'Interact'),
            kind,
            markerHost: markerId ? waterHost(this.builder, markerId) : undefined,
            bodyHitHost: this.builder.getElementDef(hostId.replace('Host', 'HitHost'))
                ? waterHost(this.builder, hostId.replace('Host', 'HitHost')) : body,
            pearlHosts: markerId ? ((this.builder.getElementDef(markerId)?.data?.pearlHosts ?? []) as string[])
                .map(id => waterHost(this.builder, id)) : [],
            pearlTextures: UNDERWATER_PEARL_TEXTURES,
            textures: UNDERWATER_WAYMARK_TEXTURES,
            getState: () => this.hotspotState(target),
            isBlocked: () => this.busy(),
            onClick,
        });
        this.hotspots.push(hotspot);
        return hotspot;
    }
    private refreshHotspots() {
        this.hotspots.forEach(hotspot => hotspot.refresh());
        this.room.arrivals?.forEach(arrival => this.livingBackdrop?.setArrivalFlow(arrival.id,
            Boolean(this.hotspotState({ kind: 'arrival', id: arrival.id }).flow)));
    }

    private player(): PlayerState { return GameStateManager.getInstance().getPlayer(); }
    private progress() { CoopSessionManager.getInstance().activatePlayerA(); return getUnderwaterProgress(this.player()); }
    private busy(): boolean {
        return this.transitioning || this.revealing || this.reviewingBell || Boolean(this.ui.modal)
            || Boolean(this.hud?.isBookOpen()) || Boolean(this.hud?.isMenuOpen());
    }

    private eachPlayer(action: (player: PlayerState) => void): void {
        const state = GameStateManager.getInstance();
        const coop = CoopSessionManager.getInstance();
        if (coop.isCoopActive()) coop.forBothPlayers(() => action(state.getPlayer()));
        else { action(state.getPlayer()); state.save(); }
        coop.activatePlayerA();
    }

    private showSurfaceIntro(): void {
        this.builder = new SceneBuilder(this);
        this.builder.buildScene('SilverpondTownMockScene');
        const dive = () => {
            if (this.transitioning) return;
            this.ui.close();
            this.transitioning = true;
            const party: PlayerState[] = [];
            this.eachPlayer(player => {
                getUnderwaterProgress(player).introSeen = true;
                party.push({ ...player });
            });
            const target = waterHost(this.builder, 'underwaterEntryHost');
            const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
            // Keep each fox on its owner's outside flank on both sides of the waterline.
            party.forEach((player,index) => {
                const config = getPlayerSpriteConfig(player.characterType);
                const side = index ? -1 : 1;
                const x = target.x + (party.length > 1 ? side * 59 : 0);
                const y = target.y - 36;
                const hero = this.add.sprite(x,y,config.idleTexture).setOrigin(.5,1)
                    .setScale(.56).setDepth(target.depth-index).setName('pierDiver'+index);
                if (this.anims.exists(config.idleAnim)) hero.play(config.idleAnim);
                wearLook(hero,player);
                followTownFox(hero,player,party.length > 1 ? side : -1);
                if (still) return;
                const delay = 350+index*125;
                this.tweens.add({targets:hero, y:y-36, duration:260,delay,ease:'Sine.easeOut'});
                this.tweens.add({targets:hero, y:target.y+86, duration:420,delay:delay+260,ease:'Quad.easeIn'});
                this.tweens.add({targets:hero, alpha:0, duration:155,delay:delay+546});
                this.time.delayedCall(delay+545,()=>{
                    waterRipple(this,x,target.y+33,target.depth+1,0x9bfff2,1.52);
                    for(let n=0;n<11;n++){
                        const angle = Math.PI*(.18 + .064*n), r = 40+30*(n%3);
                        const drop = this.add.circle(x,target.y+35,2+n%3,0xccffff,.91).setDepth(target.depth+2);
                        this.tweens.add({targets:drop,x:x+Math.cos(angle)*r,y:target.y+35-Math.sin(angle)*r,
                            duration:325,alpha:0,scale:.4,ease:'Quad.easeOut',onComplete:()=>drop.destroy()});
                    }
                });
            });
            this.time.delayedCall(still?0:1060,()=>this.cameras.main.fadeOut(320,4,43,55));
            this.time.delayedCall(still?340:1400, () => this.scene.restart({
                roomId: UNDERWATER_START, entryId: 'surface', firstDive: true, heardBoots: this.entry.heardBoots,
            }));
        };
        this.ui.open('POD HLADINU');
        const hands = new SceneBuilder(this);
        hands.buildScene('UnderwaterHandsOn');
        const zyx = createZyxDialogPortrait(this, waterHost(this.ui.builder, 'modalPortraitHost'));
        this.ui.modal!.add([zyx, waterArtwork(this, 'silverpond-water-breathing-scale', waterHost(hands, 'introScaleHost'))]);
        this.ui.confirmExplanation(dive);
    }

    private swimLane(target: number, index: number, count: number) {
        const spacing = 145;
        const leader = Phaser.Math.Clamp(target,this.path[0].x + (count-1)*spacing,this.path[3].x);
        return leader - index*spacing;
    }

    private createParty(): void {
        const host = waterHost(this.builder, 'partyHost');
        const entry = this.builder.getZone(this.entryId) ?? this.builder.getZone(this.roomId === UNDERWATER_START ? 'surface' : 'bell')
            ?? this.builder.getZone('shallows') ?? this.builder.getZone(this.room.exits[0].id)!;
        const players: PlayerState[] = [];
        this.eachPlayer(player => players.push({ ...player }));
        players.forEach((player, index) => {
            const config = getPlayerSpriteConfig(player.characterType);
            const saved = this.progress().position;
            const leaderX = !this.entry.battleLost && !this.entry.fromSurface
                ? this.entry.resumeX ?? (saved?.roomId === this.roomId ? saved.x : entry.x) : entry.x;
            const x = this.swimLane(leaderX, index, players.length);
            const root = this.add.container(x, this.pathY(x)).setDepth(host.depth).setName(`underwaterPlayer${index}`);
            const aura = this.add.ellipse(0, -host.height * 0.43, host.width, host.height, 0x8fe9e7, 0.12)
                .setStrokeStyle(2, 0xb7ffed, 0.55);
            const sheet = this.textures.get(config.idleTexture).get();
            const scale = Math.min(host.width * 0.86 / sheet.realWidth, host.height * 0.86 / sheet.realHeight);
            // Use the original knight's dimensions for the swimming body.
            const sprite = hasMermaidForm(player.characterType)
                ? this.add.existing(new MermaidSprite(this, aura.x, aura.y, {
                    height: MermaidSprite.heightBeside(this, config.idleTexture, scale) * 2.35, config, seed: 7 + index, player,
                })).setScale(.5)
                : this.add.sprite(0, 0, config.idleTexture).setOrigin(0.5, 1).setScale(scale);
            sprite.setData('waterArtwork', true);
            if (this.anims.exists(config.idleAnim)) sprite.play(config.idleAnim);
            wearLook(sprite, player);
            root.add([aura, sprite]);
            RuneFishSprite.companion(this, player, root, host.width, host.height, aura.y, index, players.length > 1);
            this.tweens.add({ targets: [aura, sprite], y: '-=5', duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            this.party.push(root);
        });
        const arrival = this.room.exits.find(exit => exit.id === this.entryId && exit.passage)
            ?? this.room.arrivals?.find(arrival => arrival.id === this.entryId);
        if (this.entry.firstDive && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // The very same party can be steered as soon as it lands in the shallows.
            this.transitioning = true;
            this.party.forEach((actor,index) => {
                const {x,y}=actor;
                actor.setPosition(x+32, y-300).setAlpha(.2);
                this.tweens.add({targets:actor,x,y,alpha:1,duration:970,delay:index*110,ease:'Cubic.easeOut',
                    onComplete:()=>{if(index===this.party.length-1) this.transitioning=false;}});
                waterRipple(this,x+26,y-294,actor.depth-1,0xaffff6,1.94);
            });
        } else if (this.entry.arriving && arrival) {
            const doorway = waterHost(this.builder, arrival.host);
            this.transitioning = true;
            this.party.forEach((actor, index) => {
                const destination = { x: actor.x, y: actor.y };
                actor.setPosition(doorway.x - index * 20, doorway.y + doorway.height * 0.4).setScale(0.6).setAlpha(0);
                this.tweens.add({ targets: actor, ...destination, scale: 1, alpha: 1, duration: 600, ease: 'Sine.easeOut',
                    onComplete: () => { if (index === 0) this.transitioning = false; } });
            });
        }
    }

    private pathY(x: number): number {
        for (let index = 1; index < this.path.length; index++) {
            const left = this.path[index - 1], right = this.path[index];
            if (x <= right.x) return Phaser.Math.Linear(left.y, right.y, Phaser.Math.Clamp((x - left.x) / (right.x - left.x), 0, 1));
        }
        return this.path[this.path.length - 1].y;
    }

    private swimTo(targetX: number, then?: () => void): void {
        this.party.forEach((actor, index) => {
            this.tweens.killTweensOf(actor);
            const x = this.swimLane(targetX,index,this.party.length);
            const sprite = actor.list[1] as Phaser.GameObjects.Sprite;
            sprite.setFlipX(x < actor.x);
            this.tweens.add({ targets: actor, x, duration: Math.max(220, Math.abs(x - actor.x) * 2.5), ease: 'Sine.easeInOut',
                onUpdate: () => actor.y = this.pathY(actor.x),
                onComplete: () => {
                    if (index !== 0) return;
                    this.eachPlayer(player => { getUnderwaterProgress(player).position = { roomId: this.roomId, x: actor.x }; });
                    if (!this.busy()) then?.();
                },
            });
        });
    }

    private createWaterEffects(): void {
        const host = waterHost(this.builder, 'waterEffectsHost');
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        // Rooms whose painting has a living-backdrop profile animate the artwork itself.
        this.livingBackdrop = UnderwaterLivingBackdrop.create(this, this.builder, this.room.background, host) ?? undefined;
        if (this.livingBackdrop) return;
        // Small pooled vector bubbles; no full-screen distortion over text or UI.
        for (let index = 0; index < 12; index++) {
            const x = host.x - host.width / 2 + (index * 109) % host.width;
            const bubble = this.add.circle(x, host.y + host.height / 2, 2 + index % 4, 0xe4fff6, 0.13)
                .setStrokeStyle(1, 0xc9ffff, 0.28).setDepth(host.depth);
            this.tweens.add({ targets: bubble, y: host.y - host.height / 2 - 10, x: x + 24,
                duration: 9000 + index * 310, delay: index * 530, repeat: -1 });
        }
    }

    private createGuardian(): void {
        const encounter = this.room.encounter!;
        if (this.progress().defeatedEncounters.includes(encounter.id))
            return;
        const catalog = createEncounterCatalog(this.cache.json.get('encounters'), {
            core: this.cache.json.get('enemies') as EnemyDefinition[]
        });
        const enemies = catalog.resolveJourneyEncounter(encounter.id, 'solo').enemies;
        const host = waterHost(this.builder, encounter.host);
        const startBattle = () => {
            if (this.busy())
                return;
            this.swimTo(host.x - 150, () => {
                if (this.hotspotState({
                    kind: 'guardian'
                }).action !== 'battle')
                    return;
                this.transitioning = true;
                this.eachPlayer(player => {
                    getUnderwaterProgress(player).position = {
                        roomId: this.roomId, x: host.x
                    };
                });
                this.scene.start('BattleScene', {
                    encounterId: encounter.id, mode: 'journey',
                    returnScene: 'UnderwaterRoomScene', returnData: {
                        roomId: this.roomId, entryId: this.entryId, resumeX: host.x,
                        guardianFreed: Boolean(this.room.finale)
                    },
                    backgroundKey: this.room.background
                });
            });
        };
        const bodies = enemies.map((_, index) => waterHost(this.builder, index === 0 ? encounter.host : 'guardianEscortHost'));
        const left = Math.min(...bodies.map(h => h.x - h.width / 2)), right = Math.max(...bodies.map(h => h.x + h.width / 2));
        const top = Math.min(...bodies.map(h => h.y - h.height / 2)), bottom = Math.max(...bodies.map(h => h.y + h.height / 2));
        this.guardianHotspot = this.createHotspot({
            kind: 'guardian'
        }, encounter.host, 'guardianMarkerHost', 'bell', startBattle, {
            ...host, x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top,
            depth: Math.min(...bodies.map(body => body.depth))
        });
        enemies.forEach((enemy, index) => {
            const actorHost = index === 0 ? host : waterHost(this.builder, 'guardianEscortHost');
            const fish = this.add.sprite(actorHost.x, actorHost.y, enemy.spriteKey).setDepth(actorHost.depth);
            fish.setScale(Math.min(actorHost.width / fish.width, actorHost.height / fish.height));
            fish.setData('waterArtwork', true);
            const anim = `${enemy.animPrefix}-idle`;
            if (this.anims.exists(anim))
                fish.play(anim);
            if (enemy.rank === 'elite')
                createEnemyRankBadge(this, enemy, waterHost(this.builder, index === 0 ? 'guardianRankHost' : 'guardianEscortRankHost'));
        });
    }

    private refreshExits(): void {
        const worldPlayer = this.worldPlayer();
        this.exits.forEach(exit => {
            const state = underwaterHotspotState(worldPlayer, this.roomId, {
                kind: 'exit', id: exit.id
            });
            exit.hotspot.refresh();
            exit.blockers.forEach(layer => layer.setVisible(state.state !== 'available'));
        });
    }

    private presentUnlocks(): void {
        if (this.busy()) return;
        const progress = this.progress();
        const hubSeals = this.room.puzzle ? getUnderwaterSeals(this.player()).filter(kind => !progress.litHubSeals?.includes(kind)) : [];
        const openings = this.exits.filter(exit => exit.blockers.length > 0 && canUseUnderwaterExit(this.player(), this.roomId, exit.id)
            && !progress.revealedPassages?.includes(`${this.roomId}:${exit.id}`));
        const pending = this.pendingSeal; this.pendingSeal = undefined;
        if (!pending && !hubSeals.length && !openings.length) return;
        this.revealing = true;
        const jobs: Array<(done: () => void) => void> = [];
        if (pending) jobs.push(done => this.illuminateSeal('sealHost', pending, done));
        hubSeals.forEach(kind => jobs.push(done => this.illuminateSeal(`${kind}SealHost`, kind, () => {
            this.eachPlayer(player => {
                const lit = getUnderwaterProgress(player).litHubSeals ??= [];
                if (!lit.includes(kind)) lit.push(kind);
            });
            if (this.player().underwaterProgress?.litHubSeals?.length === 2) {
                chapterSpeech(this, 'p11', { valid: () => !this.transitioning && !this.ui.modal && !this.activePuzzle });
            }
            done();
        })));
        openings.forEach(exit => jobs.push(done => {
            const open = () => {
                exit.hotspot.pulse();
                dissolveUnderwaterKelpLayers(this, exit.blockers, () => {
                    this.eachPlayer(player => {
                        const shown = getUnderwaterProgress(player).revealedPassages ??= [];
                        const id = `${this.roomId}:${exit.id}`;
                        if (!shown.includes(id)) shown.push(id);
                    });
                    this.refreshExits();exit.hotspot.pulse(); done();
                });
            };
            if (this.room.exits.find(e => e.id === exit.id)?.requiresSeals) {
                // Connect the two lit seals to their destination without a text instruction.
                for (const source of this.seals.values()) for (let i = 0; i < 3; i++) {
                    const pearl = waterPearl(this, source.x, source.y, 19).setDepth(source.depth + 2);
                    const path = new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(source.x, source.y),
                        new Phaser.Math.Vector2((source.x + exit.blockers[0].x) / 2, source.y - 100),
                        new Phaser.Math.Vector2(exit.blockers[0].x, exit.blockers[0].y));
                    this.tweens.addCounter({ from: 0, to: 1, duration: 800, delay: i * 120,
                        onUpdate: tween => { const p = path.getPoint(tween.getValue() ?? 0); pearl.setPosition(p.x, p.y); },
                        onComplete: () => pearl.destroy() });
                }
                this.time.delayedCall(900, open);
            } else open();
        }));
        const next = () => {
            const job = jobs.shift();
            if (job) job(next);
            else { this.revealing = false; this.refreshExits(); }
        };
        next();
    }

    private illuminateSeal(id: string, kind: 'shell' | 'current', done: () => void): void {
        const target = this.seals.get(id)!;
        const layout = new SceneBuilder(this); layout.buildScene('UnderwaterRevelation');
        const focus = waterHost(layout, 'revealSealHost'), shadeHost = waterHost(layout, 'revealShadeHost');
        const shade = this.add.rectangle(shadeHost.x, shadeHost.y, shadeHost.width, shadeHost.height, 0x021728, 1)
            .setAlpha(0).setDepth(shadeHost.depth).setName('sealRevealShade');
        const seal = this.buildSeal(focus, kind, false).setName('sealReveal');
        this.tweens.add({ targets: shade, alpha: 0.62, duration: 400 });
        this.tweens.add({ targets: seal, alpha: 1, duration: 1200, onComplete: () => {
            waterRipple(this, focus.x, focus.y, focus.depth - 1, 0xbaffdf, 1.4);
        } });
        this.tweens.add({ targets: seal, x: target.x, y: target.y, scale: target.width / focus.width,
            delay: 2000, duration: 850, ease: 'Sine.easeInOut', onComplete: () => {
                target.setAlpha(1); waterRipple(this, target.x, target.y, target.depth + 1, 0xbaffdf, 0.6);
                seal.destroy(); shade.destroy();
                layout.get('revealSealHost')?.destroy(); layout.get('revealShadeHost')?.destroy();
                this.time.delayedCall(450, done);
            } });
        this.tweens.add({ targets: shade, alpha: 0, delay: 2000, duration: 800 });
    }

    private createMechanism(): void {
        const mechanism = this.room.mechanism!;
        const host = waterHost(this.builder, mechanism.host);
        const restored = () => this.progress().restoredMechanisms?.includes(mechanism.id) ?? false;
        const rotary = mechanism.kind === 'pump' || mechanism.kind === 'routing';
        const texture = mechanism.id === 'garden-current' ? 'underwater-waymark-garden-shell-v1'
            : rotary ? 'underwater-pump-impeller' : 'underwater-pearl-shell';
        const image = waterArtwork(this, texture, host)
            .setDepth(host.depth);
        if (!rotary && mechanism.id !== 'garden-current') {
            waterPearl(this, host.x, host.y - 4, host.height * 0.44).setDepth(host.depth + 1);
        }
        const lit = () => mechanism.seal && lakeSealReady(this.player(), mechanism.seal);
        const seal = mechanism.seal ? this.createSeal('sealHost', mechanism.seal, Boolean(lit())) : undefined;
        const toWorkshop = () => {
            if (!mechanism.seal || !restored() || lit()) return;
            const animal = LAKE_SITES.find(site=>site.unlock === mechanism.seal);
            if (animal && lakeKnown(this.player(), animal)) this.surfaceArrow(false);
        };
        toWorkshop();
        const flowHost = waterHost(this.builder, 'restoredFlowHost');
        const flow = this.add.container(flowHost.x, flowHost.y).setDepth(flowHost.depth).setVisible(restored());
        for (let i = 0; i < 10; i++) {
            const spark = this.add.circle(-flowHost.width / 2, (i % 5 - 2) * flowHost.height / 7, 2 + i % 2, 0xbaffde, 0.45);
            flow.add(spark);
            this.tweens.add({
                targets: spark, x: flowHost.width / 2, duration: 3000, delay: i * 300, repeat: -1
            });
        }
        const spin = rotary
            ? this.tweens.add({
                targets: image, angle: 360, duration: 6500, repeat: -1, paused: !restored()
            }) : undefined;
        const showRestoration = (first: boolean, celebrate = true) => {
            flow.setVisible(true);
            spin?.resume();
            if (first && mechanism.seal && lit()) this.pendingSeal = mechanism.seal;
            else seal?.setAlpha(lit() ? 1 : .3);
            toWorkshop();
            this.refreshExits();
            this.refreshChest?.();
            this.refreshHotspots();
            if (celebrate) this.rest();
            this.hud.refresh();
            if (celebrate) waterRipple(this, host.x, host.y, host.depth);
        };
        const finish = () => {
            sfx(this, 'water.pump');
            const first = !restored();
            const worldPlayer = this.player();
            this.eachPlayer(player => {
                if (restoreUnderwaterMechanism(player, this.roomId, worldPlayer)) {
                    ManaSystem.add(player, mechanism.mana);
                }
            });
            showRestoration(first);
        };
        const coop = CoopSessionManager.getInstance();
        const lightKey = `${this.roomId}:${mechanism.id}`;
        const hasPendingLight = (player: PlayerState | undefined) => {
            const saved = player?.puzzleProgress?.active[lightKey];
            const turns = saved?.state?.turns;
            return saved?.family === 'light' && isCurrentLightChallenge(saved.payload)
                && Array.isArray(turns) && turns.length === saved.payload.mirrors?.length
                && (saved.state.lightReceipt || !player?.underwaterProgress?.restoredMechanisms?.includes(mechanism.id))
                && traceUnderwaterLight(turns, saved.payload).solved;
        };
        const pendingLightOwner = (): 'A' | 'B' | undefined => {
            if (hasPendingLight(this.worldPlayer())) return 'A';
            const guest = coop.isCoopActive() ? SaveSystem.load(coop.getPlayerBSlotIndex())?.player : undefined;
            if (hasPendingLight(guest)) return 'B';
            return undefined;
        };
        const openLight = (owner?: 'A' | 'B') => {
            if (owner === 'B') coop.activatePlayerB();
            else coop.activatePlayerA();
            const resume = owner !== undefined;
            const instance = this.drawPuzzle('light', mechanism.id, underwaterLightChallenge, true, isCurrentLightChallenge, !resume);
            this.lightPuzzle = new UnderwaterLightPuzzle(this, this.ui, {
                state: observePuzzleViewState(instance.state),
                onSolved: assisted => {
                    if (this.puzzleOwner === 'B') coop.activatePlayerB();
                    else coop.activatePlayerA();
                    const firstSolve = !instance.completed;
                    const needsBlessing = !this.player().underwaterProgress?.restoredMechanisms?.includes(mechanism.id);
                    const reward = needsBlessing || instance.state.lightReceipt === 'blessing' ? 'blessing' : 'light';
                    if (!this.commitLightReward(instance, assisted, reward)) return undefined;
                    if (firstSolve || needsBlessing) sfx(this, 'puzzle.solved');
                    showRestoration(false, firstSolve || needsBlessing);
                    return reward;
                },
                onClose: () => {
                    delete instance.state.lightReceipt;
                    this.closePuzzle();
                },
            }, instance.payload);
        };
        if (mechanism.kind === 'light') {
            const owner = pendingLightOwner();
            if (owner && this.hotspotState({ kind: 'mechanism' }).action === 'puzzle') {
                // Resume an unacknowledged receipt or a legacy board saved after
                // its last rotation, before the old extra submit action.
                this.events.once(Phaser.Scenes.Events.CREATE, () => openLight(owner));
            }
        }
        this.mechanismHotspot = this.createHotspot({
            kind: 'mechanism'
        }, mechanism.host, 'mechanismMarkerHost', 'spring', state => {
            if (state.action === 'hint') {
                this.guardianHotspot?.pulse();
                return;
            }
            this.swimTo(host.x - 130, () => {
                if (this.hotspotState({
                    kind: 'mechanism'
                }).action !== 'puzzle') {
                    return;
                }
                if (mechanism.kind === 'light') {
                    openLight(pendingLightOwner());
                    return;
                }
                if (mechanism.kind === 'reverse') {
                    const openStage = (stage: number) => {
                        const instance = this.drawPuzzle('reverse', `${mechanism.id}:${stage}`, p => underwaterReverseChallenge(p, stage));
                        this.reversePuzzle = new UnderwaterReversePuzzle(this, this.ui, instance.payload, {
                            state: observePuzzleViewState(instance.state),
                            onAnswer: (correct, assisted) => {
                                this.answerPuzzle(correct, assisted);
                                this.eachPlayer(player => {
                                    recordUnderwaterMechanismAttempt(player, this.roomId, assisted);
                                    if (correct) {
                                        completeUnderwaterMechanismStage(player, this.roomId, stage);
                                    }
                                });
                                if (correct && stage === mechanism.stages! - 1) {
                                    finish();
                                }
                            },
                            onNext: () => {
                                this.closePuzzle();
                                if (stage < mechanism.stages! - 1) {
                                    openStage(stage + 1);
                                }
                            }, onClose: () => this.closePuzzle(),
                        });
                    };
                    openStage(restored() ? 0 : Math.min(mechanism.stages! - 1, this.progress().mechanismStages?.[mechanism.id] ?? 0));
                    return;
                }
                if (mechanism.kind === 'routing') {
                    const instance = this.drawPuzzle('routing', mechanism.id, underwaterRoutingChallenge);
                    this.routingPuzzle = new UnderwaterRoutingPuzzle(this, this.ui, instance.payload, {
                        state: observePuzzleViewState(instance.state),
                        onAnswer: (correct, assisted) => {
                            this.answerPuzzle(correct, assisted);
                            this.eachPlayer(player => recordUnderwaterMechanismAttempt(player, this.roomId, assisted));
                            if (correct) {
                                finish();
                            }
                        }, onClose: () => this.closePuzzle(),
                    });
                    return;
                }
                if (mechanism.kind === 'pump') {
                    const instance = this.drawPuzzle('pump', mechanism.id, underwaterPumpChallenge);
                    this.pumpPuzzle = new UnderwaterPumpPuzzle(this, this.ui, instance.payload, {
                        state: observePuzzleViewState(instance.state),
                        onAnswer: (correct, assisted) => {
                            this.answerPuzzle(correct, assisted);
                            this.eachPlayer(player => recordUnderwaterMechanismAttempt(player, this.roomId, assisted));
                            if (correct) {
                                finish();
                            }
                        }, onClose: () => this.closePuzzle(),
                    });
                    return;
                }
                const instance = this.drawPuzzle('current', mechanism.id, underwaterCurrentChallenge);
                this.currentPuzzle = new UnderwaterCurrentPuzzle(this, this.ui, instance.payload, {
                    state: observePuzzleViewState(instance.state),
                    onAnswer: (correct, assisted) => {
                        this.answerPuzzle(correct, assisted);
                        // Joint application is world evidence, not an independently recalled math fact.
                        this.eachPlayer(player => recordUnderwaterMechanismAttempt(player, this.roomId, assisted));
                        if (correct) {
                            finish();
                        }
                    },
                    onClose: () => this.closePuzzle(),
                });
            });
        });
    }

    private createChest(): void {
        const chest = this.room.chest!;
        let pendingLoot: UnderwaterChestLoot | undefined;
        const showLoot = () => {
            if (!pendingLoot) {
                return;
            }
            new UnderwaterChestReward(this, pendingLoot);
            pendingLoot = undefined;
        };
        const host = waterHost(this.builder, chest.host);
        const image = waterArtwork(this, 'chest-forest-spin', host).setDepth(host.depth);
        if (lakeSealReady(this.player(),'shell') && !this.progress().openedChests.includes(chest.id)) {
            // The nautilus locates a treasure. Its encounter and word lock stay intact.
            const echo = () => {
                if (this.busy() || this.progress().openedChests.includes(chest.id)) return;
                waterRipple(this,host.x,host.y,host.depth-1,0xe6baff,1.3).setName('nautilusEcho');
            };
            this.time.addEvent({delay:2450,loop:true,callback:echo});
        }
        const refresh = () => {
            const opened = this.progress().openedChests.includes(chest.id);
            image.setAlpha(opened ? 0.48 : canOpenUnderwaterChest(this.player(), this.roomId) ? 1 : 0.65);
            glow.refresh();
        };
        const claim = () => {
            const worldPlayer = this.player();
            const recipients: string[] = [];
            const identities: VisiblePlayerIdentity[] = [];
            const coop = CoopSessionManager.getInstance();
            this.eachPlayer(player => {
                const reward = claimUnderwaterChest(player, this.roomId, worldPlayer);
                if (!reward) {
                    return;
                }
                ProgressionSystem.awardBattleCoin(player, reward.coins);
                ManaSystem.add(player, reward.mana);
                recipients.push(coop.getActivePlayer());
                identities.push(visiblePlayerIdentity(SaveSystem.getProfileIdentity(player, GameStateManager.getInstance().getActiveSlotIndex())));
            });
            // Values come from the same catalog entry that was just paid and saved.
            if (recipients.length) {
                pendingLoot = {
                    coins: chest.coins, mana: chest.mana,
                    players: coop.isCoopActive() ? recipients : undefined,
                    recipients: coop.isCoopActive() ? identities : undefined,
                };
            }
            refresh();
            this.hud.refresh();
            waterRipple(this, host.x, host.y, host.depth);
            if (!this.ui.modal) {
                showLoot();
            }
        };
        const glow = this.createHotspot({
            kind: 'chest'
        }, chest.host, undefined, 'chest', state => {
            if (state.action === 'hint') {
                if (chest.requiresEncounter) {
                    this.guardianHotspot?.pulse();
                }
                else
                    this.mechanismHotspot?.pulse();
                return;
            }
            this.swimTo(host.x - 80, () => {
                if (!['puzzle', 'claim'].includes(this.hotspotState({
                    kind: 'chest'
                }).action)) {
                    return;
                }
                if (chest.lock === 'none') {
                    claim();
                    return;
                }
                const instance = this.drawPuzzle('word_cipher', chest.id, profile => {
                    const word = cipherWord();
                    return {
                        word, clues: underwaterWordCipher(word, profile, chest.postal)
                    };
                });
                this.wordChest = new UnderwaterWordChest(this, this.ui, {
                    state: observePuzzleViewState(instance.state), word: instance.payload.word, band: instance.profile.band, clues: instance.payload.clues, postal: chest.postal,
                    onAnswer: (correct, assisted) => this.answerPuzzle(correct, assisted),
                    onClose: () => {
                        this.closePuzzle();
                        showLoot();
                    },
                    onSolved: claim,
                });
            });
        });
        this.refreshChest = refresh;
        refresh();
    }

    private createBellHub(): void {
        const art = this.builder.get<Phaser.GameObjects.Image>('bellArtHost');
        if (!art) throw new Error('Missing original underwater bell foreground');
        const box = waterHost(this.builder, 'bellArtHost');
        art.setScale(Math.min(box.width / art.width, box.height / art.height));
        art.setData('waterArtwork', true);
        this.bellMotion = new UnderwaterBellMotion(this, art);
        const seals = getUnderwaterSeals(this.player());
        this.createSeal('shellSealHost', 'shell', seals.includes('shell') && Boolean(this.progress().litHubSeals?.includes('shell')));
        this.createSeal('currentSealHost', 'current', seals.includes('current') && Boolean(this.progress().litHubSeals?.includes('current')));
        this.bellHotspot = this.createHotspot({
            kind: 'bell'
        }, 'bellHost', 'bellMarkerHost', 'bell', () => {
            this.swimTo(waterHost(this.builder, 'bellHost').x - 150, () => {
                if (['puzzle', 'resonate'].includes(this.hotspotState({
                    kind: 'bell'
                }).action))
                    this.openPuzzle();
            });
        });
        const lights = waterHost(this.builder, 'bellProgressHost');
        const notes = this.progress().bellNotes;
        for (let i = 0; i < this.room.puzzle!.requiredNotes; i++) {
            this.bellLights.push(waterPearl(this, lights.x + (i - 1) * lights.width / 3, lights.y, lights.height)
                .setAlpha(i < notes ? 1 : 0.22).setDepth(lights.depth));
        }
    }

    private createRestPoint(): void {
        const rest = this.room.rest!;
        const spring = waterHost(this.builder, rest.host);
        this.createHotspot({
            kind: 'rest'
        }, rest.host, 'restMarkerHost', 'spring', state => {
            if (state.action === 'hint') {
                this.guardianHotspot?.pulse();
                return;
            }
            this.swimTo(spring.x, () => {
                if (this.hotspotState({
                    kind: 'rest'
                }).action !== 'rest')
                    return;
                this.eachPlayer(player => setUnderwaterRestPoint(player, this.roomId, rest.entry));
                this.rest();
                this.hud.refresh();
                waterRipple(this, spring.x, spring.y, spring.depth);
                this.showHealing();
            });
        });
    }

    private openPuzzle(): void {
        const notes = this.progress().bellNotes;
        const total = this.room.puzzle!.requiredNotes;
        if (notes >= total) {
            this.bellHotspot?.pulse();
            this.bellMotion?.ring();
            sfx(this,'water.bell');
            chapterSpeech(this, 's03', { delay: 1350, valid: () => !this.busy() && !this.activePuzzle });
            const bell = waterHost(this.builder, 'bellHost');
            waterRipple(this, bell.x, bell.y, bell.depth);
            return;
        }
        const coop = CoopSessionManager.getInstance();
        // One result for the whole melody, and only for a real co-op
        // promotion. Bell attempts use their own puzzle history.
        if (coop.isCoopActive()) this.finishBell ??= beginActivity(this, 'fixed');
        if (coop.isCoopActive() && notes % 2 === 1) coop.activatePlayerB();
        else coop.activatePlayerA();
        const mastery = MasterySystem.getInstance();
        mastery.setActiveData(coop.isCoopActive()
            ? coop.getActivePlayer() === 'A' ? coop.getPlayerAMasteryData() : coop.getPlayerBMasteryData()
            : null);
        const instance = this.drawPuzzle('bell', `bell:${notes}`, p => underwaterBellChallenge(p, 0, notes), false);
        const challenge = instance.payload;
        this.bellPuzzle = new UnderwaterBellPuzzle(this, this.ui, {
            challenge, notes, total, state: observePuzzleViewState(instance.state),
            solver: coop.isCoopActive() ? { texture: getPlayerSpriteConfig(this.player().characterType).idleTexture,
                id: coop.getActivePlayer(), heroLook: this.player().heroLook, identity: visiblePlayerIdentity(SaveSystem.getProfileIdentity(this.player(),
                    GameStateManager.getInstance().getActiveSlotIndex())) } : undefined,
            onAnswer: (correct, evidence) => {
                this.answerPuzzle(correct, evidence.assisted);
                this.eachPlayer(player => recordUnderwaterPuzzleAttempt(player, correct, evidence.assisted));
                if (correct) {
                    this.bellLights[notes]?.setAlpha(1);
                    this.bellMotion?.ring();
                    sfx(this, 'water.bell');
                }
                this.refreshExits();this.refreshHotspots();
                if (coop.isCoopActive()) coop.applyAndPersistMasteryProgress();
                this.hud.refresh();
            },
            onNext: () => this.leaveBell(notes + 1 >= total, true),
            onClose: () => this.leaveBell(true, false),
        });
    }

    private leaveBell(last: boolean, resume: boolean): void {
        const finish = last ? this.finishBell : undefined;
        if (finish) {
            this.finishBell = undefined;
            this.reviewingBell = true;
        }
        this.closePuzzle();
        const proceed = () => {
            this.reviewingBell = false;
            if (finish) this.presentUnlocks();
            if (resume) this.openPuzzle();
        };
        if (finish) finish(proceed, true);
        else proceed();
    }

    private closePuzzle(): void {
        hidePuzzle(this.activePuzzle);
        this.ui.close();
        this.savePuzzle();
        if (this.activePuzzle) stopObservingPuzzleViewState(this.activePuzzle.state);
        this.activePuzzle = undefined;
        this.bellPuzzle = undefined;
        this.currentPuzzle = undefined;
        this.pumpPuzzle = undefined;
        this.reversePuzzle = undefined;
        this.routingPuzzle = undefined;
        this.lightPuzzle = undefined;
        this.wordChest = undefined;
        CoopSessionManager.getInstance().activatePlayerA();
        MasterySystem.getInstance().setActiveData(null);
        this.hud?.refresh();this.refreshHotspots();
        this.presentUnlocks();
    }

    private drawPuzzle<T>(family: PuzzleFamily, key: string, generate: (profile: PuzzleProfile) => T, shared = true,
        acceptPayload?: (payload: T) => boolean, replayCompleted = true): PuzzleInstance<T> {
        this.puzzleOwner = CoopSessionManager.getInstance().getActivePlayer();
        this.activePuzzleKey = `${this.roomId}:${key}`;
        const instance = acquirePuzzle(puzzleProgress(this.player()).active, this.activePuzzleKey, family, generate, puzzleProfile(family, shared), replayCompleted, acceptPayload);
        this.activePuzzle = instance;
        if (!instance.completed) showPuzzle(instance, family, this.player().gameplayProfileId);
        observePuzzleViewState(instance.state, () => this.savePuzzle());
        this.savePuzzle();
        return instance;
    }

    private savePuzzle(): void {
        if (!this.activePuzzle) return;
        const coop = CoopSessionManager.getInstance();
        if (this.puzzleOwner === 'B') coop.activatePlayerB(); else coop.activatePlayerA();
        puzzleProgress(this.player()).active[this.activePuzzleKey] = this.activePuzzle;
        GameStateManager.getInstance().save();
    }

    private answerPuzzle(correct: boolean, assisted: boolean): void {
        if (!this.activePuzzle) return;
        this.savePuzzle();
        recordPuzzleAnswer(this.activePuzzle, correct, assisted, this.player());
        this.savePuzzle();
    }

    private commitLightReward(instance: PuzzleInstance, assisted: boolean, receipt: 'blessing' | 'light'): boolean {
        const state = GameStateManager.getInstance();
        const player = state.getPlayer();
        const ownerSlot = state.getActiveSlotIndex();
        const worldPlayer = this.worldPlayer();
        const preview = state.isPreviewActive();
        const { id, mana } = this.room.mechanism!;
        const coop = CoopSessionManager.getInstance();
        if (!canRestoreUnderwaterMechanism(worldPlayer, this.roomId)) return false;
        if (!preview) {
            const savedOwner = ownerSlot === null ? null : SaveSystem.readSnapshot(ownerSlot);
            if (!savedOwner || savedOwner.player.gameplayProfileId !== player.gameplayProfileId) return false;
            const expectedSlot = this.puzzleOwner === 'A' ? coop.getPlayerASlotIndex() : coop.getPlayerBSlotIndex();
            if (coop.isCoopActive() && ownerSlot !== expectedSlot) return false;
        }

        const granted = (candidate?: PlayerState) => Boolean(candidate?.underwaterProgress?.restoredMechanisms?.includes(id));
        const grant = (candidate: PlayerState) => {
            recordUnderwaterMechanismAttempt(candidate, this.roomId, assisted);
            if (restoreUnderwaterMechanism(candidate, this.roomId, worldPlayer)) ManaSystem.add(candidate, mana);
        };
        const write = (slot: number, draft: PlayerState, mathStats: MathStats) => {
            SaveSystem.save(slot, draft, mathStats);
            const stored = SaveSystem.readSnapshot(slot)?.player;
            return stored?.gameplayProfileId === draft.gameplayProfileId && granted(stored) ? stored : undefined;
        };

        if (coop.isCoopActive() && !preview) {
            const otherSlot = this.puzzleOwner === 'A' ? coop.getPlayerBSlotIndex() : coop.getPlayerASlotIndex();
            const other = SaveSystem.readSnapshot(otherSlot);
            if (!other) return false;
            // Write the other blessing before the owner's receipt. A failed
            // second write can be retried without paying the other player twice.
            if (!granted(other.player)) {
                grant(other.player);
                if (!write(otherSlot, other.player, other.mathStats)) return false;
            }
        }

        const draft = structuredClone(player);
        const completed = structuredClone(instance);
        // Defer completion telemetry until the local write is confirmed.
        completed.analyticsId = undefined;
        recordPuzzleAnswer(completed, true, assisted, draft);
        completed.analyticsId = instance.analyticsId;
        completed.state.lightReceipt = receipt;
        puzzleProgress(draft).active[this.activePuzzleKey] = completed;
        grant(draft);
        if (!preview && ownerSlot !== null) {
            const saved = write(ownerSlot, draft, state.getMathStats())?.puzzleProgress?.active[this.activePuzzleKey];
            if (!saved?.completed || saved.startedAt !== completed.startedAt
                || saved.state.lightReceipt !== receipt || saved.firstCorrect !== completed.firstCorrect) return false;
        }
        Object.assign(player, draft);
        recordPuzzleAnswer(instance, true, assisted, null);
        instance.state.lightReceipt = receipt;
        puzzleProgress(player).active[this.activePuzzleKey] = instance;
        return true;
    }

    private rest(): void {
        this.eachPlayer(player => { player.hp = player.maxHp; player.status = 'healthy'; });
    }

    private showHealing(): void {
        // Vector hearts stay legible in Canvas, WebGL and Android without emoji-font fallback.
        this.party.forEach(actor => {
            const heart = this.add.graphics().setPosition(actor.x, actor.y - 115).setDepth(actor.depth + 1).setName('underwaterHealing');
            heart.fillStyle(0x96ffd0, 1).lineStyle(2, 0x184d43, 1);
            heart.fillCircle(-9, -5, 11).fillCircle(9, -5, 11);
            heart.fillTriangle(-20, 0, 20, 0, 0, 24);
            this.tweens.add({ targets: heart, y: heart.y - 65, alpha: 0, delay: 350, duration: 1300, onComplete: () => heart.destroy() });
        });
    }

    private createSeal(hostId: string, kind: 'shell' | 'current', collected: boolean): Phaser.GameObjects.Container {
        const host = waterHost(this.builder, hostId);
        const root = this.buildSeal(host, kind, collected).setName(hostId);
        this.seals.set(hostId, root); return root;
    }

    private buildSeal(host: WaterBox, kind: 'shell' | 'current', collected: boolean): Phaser.GameObjects.Container {
        const root = this.add.container(host.x, host.y).setDepth(host.depth ?? 100).setSize(host.width, host.height).setAlpha(collected ? 1 : 0.3);
        root.add(this.add.circle(0, 0, host.width / 2, 0x0e303d, 0.9).setStrokeStyle(2, 0xb9b689));
        root.add(waterArtwork(this, kind === 'shell' ? 'underwater-pearl-shell' : 'underwater-pump-impeller',
            { ...host, x: 0, y: kind === 'shell' ? 5 : 0, width: host.width * 0.84, height: host.height * 0.84 }));
        root.add(waterPearl(this, 0, kind === 'shell' ? -2 : 0, host.width * 0.28));
        return root;
    }

    private enterOpening(host: WaterBox, target: string, entry: string, descent = false): void {
        this.transitioning = true;
        this.party.forEach((actor, index) => {
            this.tweens.killTweensOf(actor);
            this.tweens.add({ targets: actor, x: host.x - index * 20,
                y: target === 'surface' ? host.y : host.y + host.height * 0.4,
                scale: 0.6, alpha: 0, duration: 550, ease: 'Sine.easeIn' });
        });
        this.cameras.main.fadeOut(600, 4, 43, 55);
        this.time.delayedCall(620, () => descent
            ? this.scene.start('UnderwaterDescentScene', { ascent: false }) : this.takeExit(target, entry));
    }

    private surfaceArrow(ascent: boolean, gift?: Phaser.GameObjects.Image) {
        if (this.children.getByName('surfaceReturn')) return;
        const box = waterHost(this.builder, 'surfaceReturnHost');
        const [idle, hover] = UNDERWATER_WAYMARK_TEXTURES.arrow;
        const arrow = waterArtwork(this, idle, box);
        const root = this.add.container(box.x,box.y).setDepth(box.depth).setSize(box.width,box.height)
            .setName('surfaceReturn').setInteractive({useHandCursor:true});
        root.add(arrow.setPosition(0,0));
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
            this.tweens.add({targets:arrow, y:-6, duration:830, yoyo:true, repeat:-1,ease:'Sine.easeInOut'});
        const leave = () => {
            // The guardian's gift is already saved. An early tap during the
            // arrival fade must work, even if the last ripple is still playing.
            if (this.transitioning || this.ui.modal || this.hud?.isBookOpen() || this.hud?.isMenuOpen()) return;
            root.disableInteractive();
            gift?.disableInteractive();
            sfx(this,'water.splash');
            if (ascent) {
                this.transitioning=true;
                this.scene.start('UnderwaterDescentScene',{ascent:true});
            } else {
                // A seal sends even a disposable player to Pythia. Leaving the
                // shallows through the old menu exit still ends the preview.
                this.transitioning = true;
                this.eachPlayer(player => { getUnderwaterProgress(player).active = false; });
                this.scene.start('SilverpondTownMockScene', {});
            }
        };
        // The pearl and the sign above it are one destination. The pearl's
        // own hit area stays off until it reaches the sign.
        for (const target of [root, gift]) {
            target?.on('pointerover', () => arrow.setTexture(hover));
            target?.on('pointerout', () => arrow.setTexture(idle));
            target?.on('pointerdown', leave);
        }
    }

    private heartPearl(id: 'heartGiftHost' | 'heartPearlHost') {
        const pearl = this.builder.get<Phaser.GameObjects.Image>(id)!;
        const { width, height } = waterHost(this.builder,id);
        return pearl.setScale(Math.min(width / pearl.width, height / pearl.height))
            .setVisible(true).setData('waterArtwork', true);
    }

    private guardianGift(fresh: boolean) {
        const to = waterHost(this.builder,'heartGiftHost');
        const pearl = this.heartPearl('heartGiftHost').setName('guardianPearl');
        this.surfaceArrow(true, pearl);
        if (fresh) this.time.delayedCall(430,()=>lakeGuide(this,'calm','held','up'));
        if (!fresh || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            pearl.setInteractive({ useHandCursor: true });
            return;
        }
        const origin = waterHost(this.builder,this.room.finale!.guardianArrivalHost);
        const path = new Phaser.Curves.QuadraticBezier(
            new Phaser.Math.Vector2(origin.x-30,origin.y+26),
            new Phaser.Math.Vector2((origin.x+to.x)/2,origin.y-125),
            new Phaser.Math.Vector2(to.x,to.y));
        pearl.setPosition(origin.x-30,origin.y+26).setAlpha(0);
        this.tweens.add({targets:pearl,alpha:1,duration:350,delay:260});
        this.tweens.addCounter({from:0,to:1,delay:430,duration:1740,ease:'Sine.easeInOut',
            onUpdate: tween=>{const p=path.getPoint(tween.getValue()??0);pearl.setPosition(p.x,p.y);},
            onComplete:()=>{
                pearl.setInteractive({ useHandCursor: true });
                waterRipple(this,to.x,to.y,to.depth-1,0xffecb2,.8);
            }});
    }

    private createFinale(): void {
        const finale = this.room.finale!;
        const won = this.progress().defeatedEncounters.includes(this.room.encounter!.id);
        const crystalHost = waterHost(this.builder, finale.crystalHost);
        const crystal = waterArtwork(this, 'underwater-depth-crystal', crystalHost);
        if (won) {
            const host = waterHost(this.builder, finale.guardianHost);
            // A rescued companion occupies a separate, higher water layer, never the
            // player's saved battle-return position or the path to the crystal.
            const animated = this.anims.exists('depth-guardian-friendly-idle');
            const guardian = this.add.sprite(host.x, host.y, animated
                ? 'silverpond-depth-guardian-friendly-idle-sheet' : 'underwater-guardian-calm')
                .setDepth(host.depth).setName('friendlyDepthGuardian').setData('waterArtwork', true);
            guardian.setScale(Math.min(host.width / guardian.width, host.height / guardian.height));
            if (animated) {
                guardian.play('depth-guardian-friendly-idle');
            }
            // Phaser flips the currently sampled frame, not the full spritesheet.
            // A small dead zone keeps him from twitching when the hero swims beneath him.
            let side: boolean | undefined;
            let answered = false;
            let heardQuestion = false;
            const canTalk = () => !this.busy() && !this.activePuzzle && crystal.visible && !this.player().underwaterProgress?.depthCrystalClaimed;
            const faceHero = () => {
                const dx = (this.party[0]?.x ?? crystalHost.x) - guardian.x;
                if (Math.abs(dx) > 32) {
                    const right = dx > 0;
                    guardian.setFlipX(right);
                    const turned = side !== undefined && side !== right;
                    side = right;
                    if (!turned || answered || this.tweens.isTweening(guardian) || !canTalk()) return;
                    if (heardQuestion) {
                        answered = true;
                        chapterSpeech(this, 's04.dragon', { delay: 280, valid: canTalk });
                    } else {
                        chapterSpeech(this, 's04', { valid: canTalk, complete: () => { heardQuestion = true; } });
                    }
                }
            };
            faceHero();
            this.events.on(Phaser.Scenes.Events.UPDATE, faceHero);
            this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.UPDATE, faceHero));
            // Only a fresh victory plays the departure. Reloads/return visits show
            // the friendly idle at its resting host without moving anyone's save.
            if (this.entry.guardianFreed && !this.entry.battleLost) {
                const arrival = waterHost(this.builder, finale.guardianArrivalHost);
                guardian.setPosition(arrival.x, arrival.y);
                this.tweens.add({
                    targets: guardian, x: host.x, y: host.y,
                    delay: 400, duration: 2200, ease: 'Sine.easeInOut'
                });
            }
        }
        const alive = lakeAwake(this.player(), LAKE_HEART.id);
        if (won && hasLakePearl(this.player())) this.guardianGift(Boolean(this.entry.guardianFreed && !this.entry.battleLost));
        if (won && this.progress().depthCrystalClaimed) this.surfaceArrow(true);
        if (alive || this.progress().depthCrystalClaimed) {
            const heart = waterHost(this.builder,'heartPearlHost');
            const pearl = this.heartPearl('heartPearlHost').setName('lakeHeart');
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                this.tweens.add({targets:pearl,scale:pearl.scaleX*1.1, duration:350,ease:'Sine.easeInOut',
                    yoyo:true,repeat:-1,repeatDelay:710});
                this.time.addEvent({loop:true,delay:1410,callback:()=>waterRipple(this,heart.x,heart.y,heart.depth-1,0x78ffee,.98)});
            }
            if (this.entry.awakened) {
                this.time.delayedCall(580,()=>lakeGuide(this,'free'));
                waterRipple(this,heart.x,heart.y,heart.depth-1,0xe9ffff,1.9);
            }
        }
        crystal.setName('zyxDepthCrystal').setVisible(!this.progress().depthCrystalClaimed);
        if (won && !alive) crystal.setAlpha(.64);
        const glow = this.createHotspot({
            kind: 'crystal'
        }, finale.crystalHost, 'depthCrystalMarkerHost', 'spring', () => {
            this.swimTo(crystalHost.x - 120, () => {
                if (this.hotspotState({
                    kind: 'crystal'
                }).action !== 'claim') {
                    return;
                }
                this.eachPlayer(player => claimUnderwaterDepthCrystal(player));
                sfx(this, 'reward.crystal');
                lakeGuide(this,'ship');
                crystal.setVisible(false);
                glow.refresh();
                this.showReturnToShip();
            });
        });
    }

    private showReturnToShip(): void {
        const { builder } = this.ui;
        this.ui.open('KRYSTAL ZACHRÁNĚN');
        const zyx = createZyxDialogPortrait(this, waterHost(builder, 'modalPortraitHost'));
        this.ui.modal!.add([
            zyx.setData('waterArtwork', true),
            waterArtwork(this, 'underwater-depth-crystal', waterHost(builder, 'modalDepthCrystalHost')),
            waterArtwork(this, 'enamel-continue-normal', waterHost(builder, 'modalToShipHost')),
            waterArtwork(this, 'zyx-rocket-interlude-bg', waterHost(builder, 'modalShipHost')),
        ]);
        this.ui.button(builder, 'modalNextHost', 'K LODI', () => {
            this.ui.close();
            this.takeExit('surface', 'surface');
        }, true, 20, 'continue');
        this.ui.button(builder, 'modalCloseHost', 'ZŮSTAT', () => {
            this.ui.close();
            this.surfaceArrow(true);
        }, true, 20, 'close');
    }

    private takeExit(target: string, entryId: string): void {
        this.transitioning = true;
        if (target === 'surface') {
            this.eachPlayer(player => getUnderwaterProgress(player).active = false);
            const state = GameStateManager.getInstance();
            this.scene.start(needsDepthCrystalShipReturn(state.getPlayer()) ? 'ZyxRocketInterludeScene'
                : state.isPreviewActive() ? 'MenuScene' : 'SilverpondTownMockScene');
        } else {
            this.eachPlayer(player => visitUnderwaterRoom(player, target, entryId));
            this.scene.restart({ roomId: target, entryId, arriving: true });
        }
    }

    private leaveToMenu(): void {
        this.closePuzzle();
        this.eachPlayer(() => undefined);
        this.scene.start('MenuScene');
    }
}
