import { describe, expect, it, vi } from 'vitest';
import { MathoriaNarration } from '../MathoriaNarration';
import type { AudioDirector } from '../AudioDirector';

const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };
function fixture() {
    const audio = { settings: { voice: 1 }, voiceMuteRevision: 0, voiceRevision: 0, cancel: vi.fn(), speak: vi.fn(async (_id: string) => {}) };
    return { audio, narration: new MathoriaNarration(audio as unknown as AudioDirector) };
}
describe('Mathoria narration lifecycle', () => {
    it('waits for the complete celebration and every spoken clip in order', async () => {
        const { audio, narration } = fixture(), celebration = deferred(), round = deferred();
        audio.speak.mockImplementationOnce(() => round.promise);
        const cues: string[] = [];
        const finished = narration.play(['round', 'foe'], () => celebration.promise, id => cues.push(id));
        expect(audio.speak).not.toHaveBeenCalled();
        celebration.resolve(); await Promise.resolve();
        expect(audio.speak.mock.calls.map(c => c[0])).toEqual(['round']);
        round.resolve(); await finished;
        expect(cues).toEqual(['round', 'foe']);
    });
    it.each(['pause', 'leave', 'owner change'])('cancels pending speech on %s', async () => {
        const { audio, narration } = fixture(), download = deferred();
        audio.speak.mockImplementationOnce(() => download.promise);
        const finished = narration.play(['old reward', 'old progress']);
        narration.cancel(); download.resolve(); await finished;
        expect(audio.speak).toHaveBeenCalledTimes(1);
    });
    it('only speaks the newest selection after delayed loading', async () => {
        const { audio, narration } = fixture(), wait = deferred();
        const old = narration.play(['old'], () => wait.promise);
        await narration.play(['new']); wait.resolve(); await old;
        expect(audio.speak.mock.calls.map(c => c[0])).toEqual(['new']);
    });
    it('keeps the pictured reward cue with muted voice and does not resume the queue', async () => {
        const { audio, narration } = fixture(); audio.settings.voice = 0;
        const cue = vi.fn(); await narration.play(['reward', 'progress'], undefined, cue);
        expect(cue).toHaveBeenCalledExactlyOnceWith('reward'); expect(audio.speak).not.toHaveBeenCalled();
    });
    it('never interrupts a new speaker with the previous reward tail', async () => {
        const { audio, narration } = fixture(), clip = deferred();
        audio.speak.mockImplementationOnce(() => { audio.voiceRevision++; return clip.promise; });
        const playing = narration.play(['win', 'crystals']);
        audio.voiceRevision++;
        clip.resolve();
        await playing;
        expect(audio.speak.mock.calls.map(c => c[0])).toEqual(['win']);
    });
    it('missing audio may settle without blocking the next clip or navigation', async () => {
        const { audio, narration } = fixture();
        await narration.play(['missing', 'progress']); expect(audio.speak).toHaveBeenCalledTimes(2);
    });
    it('does not revive a queued announcement when voice is muted then enabled during the jingle', async () => {
        const { audio, narration } = fixture(), celebration = deferred();
        const cue = vi.fn();
        const finished = narration.play(['reward', 'progress'], () => celebration.promise, cue);
        audio.settings.voice = 0;
        audio.voiceMuteRevision++;
        audio.settings.voice = 1;
        celebration.resolve();
        await finished;
        expect(cue).toHaveBeenCalledExactlyOnceWith('reward');
        expect(audio.speak).not.toHaveBeenCalled();
    });
});
