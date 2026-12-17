import { EventEmitter } from 'node:events';
import type Phaser from 'phaser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerState } from '../../types';
import { CATACOMB_FOX_PET } from '../../systems/CatacombPetProgress';
import manifest from '../../../public/assets/data/audio.json';
import { canHear, chapterClips, chapterSpeech, comparisonCue, type ChapterCue } from '../ChapterSpeech';

const mocks = vi.hoisted(() => ({ game: vi.fn(), audio: vi.fn() }));
vi.mock('../../systems/GameStateManager', () => ({ GameStateManager: { getInstance: mocks.game } }));
vi.mock('../AudioDirector', () => ({ gameAudio: mocks.audio }));

function fixture() {
    const player = { characterType: 'girl_knight', activePet: CATACOMB_FOX_PET, ownedPets: [CATACOMB_FOX_PET] } as PlayerState;
    const game = { getPlayer: vi.fn(() => player), getActiveSlotIndex: () => 0, save: vi.fn() };
    const events = new EventEmitter();
    const scene = {
        sys: { isActive: () => true }, events,
        time: { delayedCall(ms: number, run: () => void) {
            const timer = setTimeout(run, ms);
            return { remove: () => clearTimeout(timer) };
        } },
    } as unknown as Phaser.Scene;
    const played: string[] = [];
    const audio = {
        settings: { voice: 1 }, voiceRevision: 0, voiceMuteRevision: 0, voiceBusy: false,
        preload: vi.fn(), afterEffects: vi.fn(async () => {}),
        stopVoice: vi.fn(() => { audio.voiceRevision++; audio.voiceBusy = false; }),
        async speak(id: string, _owner: object, _key: unknown, start: () => void, valid: () => boolean) {
            const token = ++audio.voiceRevision;
            audio.voiceBusy = true;
            await new Promise(resolve => setTimeout(resolve, 30));
            if (token !== audio.voiceRevision || !valid()) return;
            played.push(id);
            start();
            await new Promise(resolve => setTimeout(resolve, 100));
            if (token === audio.voiceRevision) audio.voiceBusy = false;
        },
    };
    mocks.game.mockReturnValue(game);
    mocks.audio.mockReturnValue(audio);
    return { player, scene, audio, events, played, game };
}

describe('Optional Czech chapter dialogue', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('resolves all 55 production clips, including both heroes and three lake fairy pages', () => {
        const cues: ChapterCue[] = ['h01', 'h02', 'h03', 'h04', 'h05', 'h06', 's01', 's01.tail', 's02', 's03',
            's04', 's04.dragon', 'p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09', 'p10',
            'p11', 'p12', 'p13', 'u01', 'u02', 'u03', 'u04', 'u05', 'u06', 'u07'];
        const ids = new Set(cues.flatMap(cue => [...chapterClips(cue, 'girl_knight'), ...chapterClips(cue, 'boy_knight')]));
        for (const id of ['thanks', 'scale', 'dive']) ids.add('vo.lake.' + id);
        expect(ids.size).toBe(55);
        for (const id of ids) {
            const asset = manifest.assets[id as keyof typeof manifest.assets];
            expect(asset, id).toMatchObject({ kind: 'voice', url: '/assets/audio/voice/cs/' + id + '.wav' });
            expect(asset.duration).toBeGreaterThan(0.3);
        }
    });

    it('waits for the first take to finish and leaves half a second before the sleepy answer', async () => {
        const { player, scene, game, played, events } = fixture();
        const complete = vi.fn();
        chapterSpeech(scene, 'h02', { complete });
        await vi.advanceTimersByTimeAsync(29);
        expect(game.save).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(600);
        expect(played).toEqual(['vo.h02.girl']);
        await vi.runAllTimersAsync();
        expect(played).toEqual(['vo.h02.girl', 'vo.h02.fox']);
        expect(complete).toHaveBeenCalledOnce();
        expect(game.save).toHaveBeenCalledOnce();
        expect(events.listenerCount('update')).toBe(0);
        const saved = structuredClone(player);
        expect(canHear(saved, 'h03')).toBe(false);
        vi.advanceTimersByTime(90000);
        expect(canHear(saved, 'h02')).toBe(false);
        expect(canHear(saved, 'h03')).toBe(true);
    });

    it.each(['shutdown', 'pause', 'sleep', 'changed owner', 'mute', 'starts walking', 'other speech'])(
        'drops stale responses on %s without cutting off another speaker', async event => {
            const { scene, events, player, game, played, audio } = fixture();
            const complete = vi.fn();
            let onBank = true;
            chapterSpeech(scene, 'h06', { valid: () => onBank, complete });
            await vi.advanceTimersByTimeAsync(160);
            if (event === 'changed owner') game.getPlayer.mockReturnValue({ ...player });
            else if (event === 'starts walking') onBank = false;
            else if (event === 'mute') audio.voiceMuteRevision++;
            else if (event === 'other speech') { audio.voiceRevision++; audio.voiceBusy = true; }
            else events.emit(event);
            events.emit('update');
            await vi.runAllTimersAsync();
            expect(played).toEqual(['vo.h06.girl']);
            expect(complete).not.toHaveBeenCalled();
            expect(audio.stopVoice).not.toHaveBeenCalled();
        });

    it('does not count an unavailable, muted, superseded or interrupted take', async () => {
        const { scene, events, player, played, audio } = fixture();
        audio.settings.voice = 0;
        chapterSpeech(scene, 'h03');
        audio.settings.voice = 1;
        audio.voiceBusy = true;
        chapterSpeech(scene, 'h02');
        await vi.runAllTimersAsync();
        audio.voiceBusy = false;
        chapterSpeech(scene, 'h04');
        await vi.advanceTimersByTimeAsync(10);
        events.emit('shutdown');
        await vi.runAllTimersAsync();
        expect(played).toEqual([]);
        expect(player.chapterVoices).toBeUndefined();
        expect(audio.stopVoice).toHaveBeenCalledOnce();
    });

    it('keeps the boot callback with the girl and chooses the breathing exchange for the boy', () => {
        const { player } = fixture();
        expect(canHear(player, 's02')).toBe(false);
        player.chapterVoices = { heard: ['s01'], lastExchange: Date.now() };
        expect(canHear(player, 's01.tail')).toBe(true);
        delete player.chapterVoices;
        player.characterType = 'boy_knight';
        expect(canHear(player, 's01.tail')).toBe(false);
        expect(canHear(player, 's02')).toBe(true);
        expect(chapterClips('s02', player.characterType)).toEqual(['vo.s02.in.fox', 'vo.s02.boy', 'vo.s02.out.fox']);
        player.activePet = null;
        expect(canHear(player, 's02')).toBe(false);
        expect(canHear(player, 'h05')).toBe(false);
        expect(canHear(player, 's03')).toBe(true);
    });

    it('keeps the second orientation silent and only explains the illustrated stages', () => {
        const cues = (['size_crocodile', 'count_crocodile', 'number_crocodile', 'number_symbol', 'expression_guided'] as const)
            .flatMap(stage => [0, 1, 2].map(index => comparisonCue(stage, index)));
        expect(cues).toEqual(['u01', undefined, 'u02', 'u03', undefined, 'u04', 'u05', undefined, undefined,
            'u06', undefined, 'u07', undefined, undefined, undefined]);
    });
});
