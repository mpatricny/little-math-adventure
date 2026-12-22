import { gameAudio, type AudioDirector } from './AudioDirector';

/** A card/selection owns one cancellable sequence, including pending downloads. */
export class MathoriaNarration {
    private generation = 0;
    private readonly owner = {};
    constructor(private readonly audio: AudioDirector = gameAudio()) {}

    cancel(): void {
        this.generation++;
        this.audio.cancel(this.owner);
    }

    async play(ids: readonly string[], before?: () => Promise<void>, onCue?: (id: string) => void,
        onStarted?: () => void): Promise<void> {
        this.cancel();
        const generation = this.generation;
        const voiceWasOn = this.audio.settings.voice > 0;
        const muteRevision = this.audio.voiceMuteRevision;
        if (before) await before();
        for (const id of ids) {
            if (generation !== this.generation) return;
            onCue?.(id);
            if (!voiceWasOn || !this.audio.settings.voice || muteRevision !== this.audio.voiceMuteRevision) return;
            const playback = this.audio.speak(id, this.owner, undefined, onStarted);
            const revision = this.audio.voiceRevision;
            await playback;
            // Another speaker replaced this clip. Do not steal the channel
            // back for the previous card's next sentence.
            if (revision !== this.audio.voiceRevision) return;
        }
    }
}
