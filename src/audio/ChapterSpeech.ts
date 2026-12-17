import type Phaser from 'phaser';
import type { CharacterType, ComparisonStageId, PlayerState } from '../types';
import { hasActiveFox } from '../systems/CatacombPetProgress';
import { GameStateManager } from '../systems/GameStateManager';
import { gameAudio } from './AudioDirector';

// Each line is a separate local take. The two callbacks (tail, dragon) are
// triggered by the world, never by the preceding line's timer.
const exchanges = {
    h01: ['hero', 'fox'], h02: ['hero', 'fox'], h03: ['hero', 'fox'],
    h04: ['fox', 'hero'], h05: ['hero', 'fox'], h06: ['hero', 'fox'],
    s01: ['fox', 'girl'], 's01.tail': ['girl'],
    s02: ['in.fox', 'boy', 'out.fox'], s03: ['hero'], s04: ['hero'], 's04.dragon': [''],
};
type Prompt = 'p01' | 'p02' | 'p03' | 'p04' | 'p05' | 'p06' | 'p07' | 'p08' | 'p09' | 'p10' | 'p11' | 'p12' | 'p13';
type Demo = 'u01' | 'u02' | 'u03' | 'u04' | 'u05' | 'u06' | 'u07';
export type ChapterCue = keyof typeof exchanges | Prompt | Demo;
const exchangesGap = 90_000;

/** The demo has three examples. The reversed orientation is silent. */
export function comparisonCue(stage: ComparisonStageId, index: number): Demo | undefined {
    if (index !== 0 && index !== 2) return;
    switch (stage) {
        case 'size_crocodile': return index ? 'u02' : 'u01';
        case 'count_crocodile': return index ? 'u04' : 'u03';
        case 'number_crocodile': return index ? undefined : 'u05';
        case 'number_symbol': return index ? 'u07' : 'u06';
        default: return;
    }
}

export function chapterClips(cue: ChapterCue, character: CharacterType): string[] {
    const hero = character === 'boy_knight' ? 'boy' : 'girl';
    const parts = cue in exchanges ? exchanges[cue as keyof typeof exchanges]
        : ['p09', 'p10', 'p11'].includes(cue) ? ['hero'] : [''];
    return parts.map(part => ['vo', cue, part === 'hero' ? hero : part].filter(Boolean).join('.'));
}

export function canHear(player: PlayerState, cue: ChapterCue, now = Date.now()): boolean {
    if (player.chapterVoices?.heard.includes(cue)) return false;
    if ((cue === 's01' || cue === 's01.tail') && player.characterType !== 'girl_knight') return false;
    if (cue === 's02' && player.characterType !== 'boy_knight') return false;
    if (cue === 's01.tail' || cue === 's04.dragon') return true;
    if ((cue.startsWith('h') && cue !== 'h01') || cue === 's01' || cue === 's02') {
        if (!hasActiveFox(player)) return false;
    }
    const last = player.chapterVoices?.lastExchange;
    return !(cue in exchanges && last && now >= last && now - last < exchangesGap);
}

type Options = {
    delay?: number;
    valid?: () => boolean;
    afterEffects?: readonly string[];
    complete?: () => void;
};
const running = new WeakMap<Phaser.Scene, () => void>();
export function stopChapterSpeech(scene: Phaser.Scene): void { running.get(scene)?.(); }

/** Optional speech never owns a gameplay callback. Invalidate the entire
 * exchange on interruption, including during decode or a dramatic pause. */
export function chapterSpeech(scene: Phaser.Scene, cue: ChapterCue, options: Options = {}): (() => void) | undefined {
    const audio = gameAudio();
    if (!audio.settings.voice) return;
    const game = GameStateManager.getInstance();
    const player = game.getPlayer();
    if (!canHear(player, cue)) return;
    stopChapterSpeech(scene);
    const clips = chapterClips(cue, player.characterType);
    const owner = {};
    const mute = audio.voiceMuteRevision;
    let timer: Phaser.Time.TimerEvent | undefined;
    let revision: number | undefined;
    let cancelled = false;
    const valid = () => !cancelled && scene.sys.isActive() && game.getPlayer() === player
        && mute === audio.voiceMuteRevision && (revision === undefined || revision === audio.voiceRevision)
        && (options.valid?.() ?? true);
    const check = () => { if (!valid()) cancel(); };
    function cancel() {
        if (cancelled) return;
        cancelled = true;
        timer?.remove(false);
        running.delete(scene);
        scene.events.off('update', check);
        for (const event of ['pause', 'sleep', 'shutdown']) scene.events.off(event, cancel);
        if (revision === audio.voiceRevision && audio.voiceBusy) audio.stopVoice();
    }
    const play = async (index: number) => {
        if (index === 0 && options.afterEffects) await audio.afterEffects(options.afterEffects);
        if (!valid() || audio.voiceBusy) return cancel();
        let started = false;
        const finished = audio.speak(clips[index], owner, undefined, () => {
            started = true;
            if (index !== 0) return;
            const log = player.chapterVoices ??= { heard: [] };
            log.heard.push(cue);
            if (cue in exchanges && !cue.includes('.')) log.lastExchange = Date.now();
            if (game.getActiveSlotIndex() !== null) game.save();
        }, valid);
        revision = audio.voiceRevision;
        await finished;
        if (!started || !valid()) return cancel();
        if (index + 1 < clips.length) {
            timer = scene.time.delayedCall(cue === 'h02' ? 500 : 340, () => void play(index + 1));
        } else {
            cancel();
            options.complete?.();
        }
    };
    running.set(scene, cancel);
    scene.events.on('update', check);
    for (const event of ['pause', 'sleep', 'shutdown']) scene.events.once(event, cancel);
    audio.preload(clips);
    timer = scene.time.delayedCall(options.delay ?? 0, () => void play(0));
    return cancel;
}
