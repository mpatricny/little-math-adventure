// Usage: node scripts/audio/build-camp-loop.mjs [path to ffmpeg]
// A single seamless bed keeps mobile devices down to one ambience decoder.
// The approved source recordings are already seamless individually.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const ffmpeg = process.argv[2] ?? 'ffmpeg';
const format = ['-ar', '44100', '-ac', '2', '-f', 'f32le'];
const read = id => {
    const pcm = execFileSync(ffmpeg, ['-v', 'error', '-i', root + 'docs/design-drafts/forest-camp-v2/zvuk/' + id + '.mp3',
        ...format, '-'], { maxBuffer: 8 << 20 });
    return new Float32Array(pcm.buffer, pcm.byteOffset, pcm.byteLength / 4);
};
const fire = read('ohen'), woods = read('les'), pot = read('bublani');
const rate = 44100 * 2, mix = new Float32Array(rate * 14), fade = rate / 2;
const sample = i => .85 * fire[i % fire.length] + .8 * woods[i % woods.length]
    + .83 * pot[i % pot.length] * Math.min(1, Math.max(0, i / rate - .7));
for (let i = 0; i < mix.length; i++) {
    const a = Math.max(0, i - mix.length + fade);
    const angle = Math.PI * .5 * a / fade;
    mix[i] = Math.cos(angle) * sample(i + fade) + Math.sin(angle) * sample(a);
}
execFileSync(ffmpeg, ['-v', 'error', '-y', ...format, '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '192k',
    '-map_metadata', '-1', root + 'public/assets/audio/ambience/amb.camp.mp3'], { input: Buffer.from(mix.buffer) });
