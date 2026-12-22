import Phaser from 'phaser';
import { gameAudio, sfx, voice } from './AudioDirector';

export function sceneMusic(key: string, boss = false): string | null {
    if (key === 'AudioSettingsScene') return null;
    if (key === 'BattleScene') return boss ? 'm06_guardian' : 'm05_battle';
    if (key.startsWith('Underwater')) return 'm09_underwater';
    if (/Pythia|WitchHut|CrystalForge|ZyxCrystalMachine|ManaCollection|Catacomb|GuildExam/.test(key)) return 'm03_crystal_workshop';
    if (/FairyReward|ForestCrystalReward|ZyxRocket|CrashSite/.test(key)) return 'm10_zyx_hope';
    if (key.startsWith('Silverpond')) return 'm08_silverpond';
    if (/Camp|Tavern/.test(key)) return 'm07_rest';
    if (/Forest|LetterLock|SpinLock|GuardianLair/.test(key)) return 'm04_forest';
    if (/Town|Shop|GuildScene|ArenaScene|VictoryScene/.test(key)) return 'm02_mathoria';
    if (/Menu|SaveSlot|CharacterSelect|BandSelect|CoopSetup|TvPairing/.test(key)) return 'm01_starfall';
    return null;
}

const greetings: Record<string, string> = {
    ForestAdventureStartScene: 'vo.forest.enter', LetterLockPuzzleScene: 'vo.lock.intro', SpinLockPuzzleScene: 'vo.lock.intro',
    WitchHutScene: 'vo.pythia.welcome',
    ZyxCrystalMachineScene: 'vo.machine.numbers',
};

// A lesson or a ritual lives inside a scene. Retain its cue when the
// settings overlay releases the scene and clear it on scene shutdown.
const cue = 'music:scene-cue';
export const circleMusic = 'm15_in_the_circle';
// A movie supplies its own music and ambience. null silences both even on
// resume, while undefined restores the scene's usual music and ambience.
export function sceneCue(scene: Phaser.Scene, id?: string | null): void {
    scene.events.emit(cue, id);
}

export class SceneAudioPlugin extends Phaser.Plugins.ScenePlugin {
    private lastStep = 0;
    private cueId?: string | null;
    private changeCue(id?: string | null): void {
        if (this.cueId === id) return;
        this.cueId = id;
        this.score();
    }
    boot(): void {
        this.systems!.events.on(Phaser.Scenes.Events.CREATE, this.created, this);
        this.systems!.events.on(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
        this.systems!.events.on(Phaser.Scenes.Events.PAUSE, this.paused, this);
        this.systems!.events.on(Phaser.Scenes.Events.RESUME, this.score, this);
    }
    private created(): void {
        const scene = this.scene!; const key = scene.sys.settings.key;
        if (key === 'AudioSettingsScene') return;
        const audio = gameAudio();
        scene.events.on(cue, this.changeCue, this);
        this.score();
        audio.preload(['ui.confirm', 'math.correct', 'math.retry', 'combat.hit', 'combat.swing', 'combat.block']);
        // The camp has its own footsteps and object sounds. A click on cold wood
        // or a failed checkpoint must not get a second confirmation sound.
        if (key !== 'ForestCampScene') {
            scene.input.on('gameobjectdown', this.clicked, this);
            scene.events.on('update', this.footsteps, this);
        }
        if (greetings[key]) scene.time.delayedCall(600, () => voice(scene, greetings[key], true));
    }
    private score(): void {
        const scene = this.scene!, key = scene.sys.settings.key;
        if (key === 'AudioSettingsScene') return;
        const audio = gameAudio();
        if (this.cueId === null) {
            audio.setMusic(null);
            audio.setAmbience(null);
            return;
        }
        if (key === 'ForestCampScene') {
            const lit = (scene as Phaser.Scene & { fireLit: boolean }).fireLit;
            audio.setMusic(lit ? sceneMusic(key) : null);
            audio.setAmbience(lit ? 'amb.camp' : 'amb.camp.night');
            return;
        }
        const track = this.cueId ?? sceneMusic(key, Boolean((scene as unknown as { isBoss?: boolean }).isBoss));
        audio.setMusic(track);
        const ambient = key.startsWith('Underwater') || (key === 'BattleScene' && (scene as unknown as { returnScene?: string }).returnScene === 'UnderwaterRoomScene')
            ? 'amb.underwater' : /Silverpond/.test(key) ? 'amb.lake' : /Camp|Tavern/.test(key) ? 'amb.fire'
                : /Forest|CrashSite|Guardian/.test(key) ? 'amb.forest' : /Pythia|Witch|Forge|Machine/.test(key) ? 'amb.workshop' : null;
        audio.setAmbience(ambient);
    }
    private footsteps(time: number): void {
        const scene = this.scene!;
        if (time - this.lastStep < 460 || scene.time.paused || scene.sys.settings.key.includes('Underwater')) return;
        const moving = (objects: Phaser.GameObjects.GameObject[], depth = 0): boolean => objects.some(obj => {
            if (obj instanceof Phaser.GameObjects.Sprite && obj.visible && obj.anims.isPlaying && /walk/.test(obj.anims.currentAnim?.key ?? '')) return true;
            return depth < 2 && obj instanceof Phaser.GameObjects.Container && obj.visible && moving(obj.list, depth + 1);
        });
        if (moving(scene.children.list)) {
            this.lastStep = time;
            sfx(scene, /Forest|Crash|Guardian/.test(scene.sys.settings.key) ? 'step.grass' : 'step.stone');
        }
    }
    private clicked(): void { sfx(this.scene!, 'ui.confirm'); }
    private paused(): void { gameAudio().cancel(this.scene!); }
    private shutdown(): void {
        this.scene?.events.off(cue, this.changeCue, this);
        this.cueId = undefined;
        this.scene?.input?.off('gameobjectdown', this.clicked, this);
        this.scene?.events.off('update', this.footsteps, this);
        if (this.scene) gameAudio().cancel(this.scene);
    }
    destroy(): void {
        this.shutdown();
        this.systems?.events.off(Phaser.Scenes.Events.CREATE, this.created, this);
        this.systems?.events.off(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
        this.systems?.events.off(Phaser.Scenes.Events.PAUSE, this.paused, this);
        this.systems?.events.off(Phaser.Scenes.Events.RESUME, this.score, this);
        super.destroy();
    }
}
