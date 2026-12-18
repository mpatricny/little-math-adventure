import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from './AudioSettings';

type Channel = keyof AudioSettings;
type Track = { channel: Channel; buffer: AudioBuffer; gain: GainNode; source?: AudioBufferSourceNode };

/** The three stems share one time line. The picture is the clock, including after buffering or a pause. */
export class FilmSoundtrack {
    private readonly abort = new AbortController();
    private readonly tracks: Track[] = [];
    private startedAt?: number;

    constructor(private context: AudioContext, private settings: AudioSettings) {}

    async load(urls: Record<Channel, string>): Promise<void> {
        const { signal } = this.abort;
        const timeout = setTimeout(() => this.abort.abort(), 3000);
        try {
            await Promise.all((['voice', 'music', 'effects'] as const).map(async channel => {
                if (!this.settings[channel]) return;
                try {
                    const response = await fetch(urls[channel], { signal });
                    if (!response.ok) return;
                    const buffer = await this.context.decodeAudioData(await response.arrayBuffer());
                    if (signal.aborted) return;
                    const gain = this.context.createGain();
                    gain.connect(this.context.destination);
                    this.tracks.push({ channel, buffer, gain });
                } catch { /* Missing audio must not block the film or silence the other tracks. */ }
            }));
        } finally { clearTimeout(timeout); }
    }

    sync(video: HTMLVideoElement): void {
        if (video.paused || video.seeking || video.ended || video.readyState < video.HAVE_FUTURE_DATA
            || this.context.state !== 'running') {
            this.pause();
            return;
        }
        const now = this.context.currentTime;
        const offset = video.currentTime;
        if (this.startedAt !== undefined && Math.abs(now - this.startedAt - offset) > 0.15) this.pause();
        for (const track of this.tracks) {
            // Preserve the approved mix at the game's default slider positions, with 1 dB headroom.
            track.gain.gain.value = 0.89 * this.settings[track.channel] / DEFAULT_AUDIO_SETTINGS[track.channel];
            if (this.startedAt !== undefined || offset >= track.buffer.duration) continue;
            const source = this.context.createBufferSource();
            source.buffer = track.buffer;
            source.connect(track.gain);
            source.start(now, offset);
            track.source = source;
        }
        this.startedAt ??= now - offset;
    }

    pause(): void {
        if (this.startedAt === undefined) return;
        for (const track of this.tracks) {
            track.source?.stop();
            track.source?.disconnect();
            track.source = undefined;
        }
        this.startedAt = undefined;
    }

    destroy(): void {
        this.abort.abort();
        this.pause();
        for (const track of this.tracks) track.gain.disconnect();
        this.tracks.length = 0;
    }
}
