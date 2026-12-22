import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { boardVoices } from '../vyprava/board-voices.mjs';

const read = file => readFileSync(new URL('../../' + file, import.meta.url));
const json = file => JSON.parse(read(file));
const digest = data => createHash('sha256').update(data).digest('hex');
const phase = rows => rows.filter(row => row.phase === 'paths');
const script = phase(json('docs/audio/elevenlabs-batch.json').items);
const recorded = phase(json('docs/audio/elevenlabs-generated.json').assets);
const report = json('docs/audio/paths-voice-checks.json').assets;
const audio = json('public/assets/data/audio.json').assets;
const ids = rows => rows.map(row => row.id).sort();
const pathKeys = obj => Object.keys(obj).filter(id => id.startsWith('vo.paths.')).sort();

test('The expedition and main game use the same Czech takes and no private source files', () => {
    assert.ok(script.length >= 51);
    assert.deepEqual(ids(script), ids(recorded));
    assert.deepEqual(ids(script), ids(report));
    assert.deepEqual(ids(script), pathKeys(audio));
    assert.deepEqual(ids(script), pathKeys(boardVoices));
    for (const [key, value] of Object.entries(boardVoices)) {
        assert.match(key, /^vo\.(?:paths|mathoria\.reward|h01)\.[a-z0-9.-]+$/);
        assert.deepEqual(value, { url: '/assets/audio/voice/cs/' + key + '.wav', gain: audio[key].gain, kind: 'voice' });
        assert.ok(read('public' + value.url).length > 44);
    }
    for (const { id, text, trigger, voice_id } of script) {
        const take = recorded.find(clip => clip.id === id);
        assert.equal(audio[id].voice, 'Zyx');
        assert.equal(audio[id].text, text);
        assert.ok(trigger.length > 0);
        assert.doesNotMatch(text, /(?:^|[^\p{L}])(?:Ema|Emo|Bára|Báro|sčítání|odčítání|zkusíme to znovu)(?!\p{L})/iu);
        assert.equal(take.request.text, text);
        assert.equal(take.request.language_code, 'cs');
        assert.equal(take.voice_id, voice_id);
        assert.equal(take.integrated, true);
        assert.equal(take.file, 'public/assets/audio/incoming/elevenlabs/voice/' + id + '.mp3');
        const mp3 = read(take.file);
        assert.equal(mp3.length, take.bytes);
        assert.equal(digest(mp3), take.sha256, id);
    }
});

test('All path lines are distinct, playable mono PCM with the reported level, duration and headroom', () => {
    const seen = new Set();
    for (const { id, duration, peak, rms, gain } of report) {
        const wav = read('public' + audio[id].url);
        const sha = digest(wav);
        assert.ok(!seen.has(sha), id);
        seen.add(sha);
        assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
        assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
        assert.equal(wav.toString('ascii', 36, 40), 'data');
        assert.equal(wav.readUInt32LE(4), wav.length - 8);
        assert.equal(wav.readUInt32LE(40), wav.length - 44);
        assert.equal(wav.readUInt16LE(20), 1);
        assert.equal(wav.readUInt16LE(22), 1);
        assert.equal(wav.readUInt32LE(24), 44100);
        assert.equal(wav.readUInt16LE(34), 16);
        const n = (wav.length - 44) / 2;
        assert.equal(n / 44100, duration);
        assert.equal(audio[id].duration, duration);
        assert.ok(duration > .3 && duration < 6, id);
        let max = 0, squares = 0;
        for (let offset = 44; offset < wav.length; offset += 2) {
            const value = wav.readInt16LE(offset) / 32767;
            max = Math.max(max, Math.abs(value));
            squares += value * value;
        }
        assert.ok(max <= .7001 && max > .1, id);
        assert.ok(Math.abs(max - peak * gain) < .0001, id);
        const level = Math.sqrt(squares / n);
        assert.ok(level > .025 && level <= .079, id);
        assert.ok(Math.abs(level - rms * gain) < .0001, id);
    }
});
test('The local listening list matches every in-game sentence and trigger', () => {
    const page = read('docs/audio/dve-cesty.html').toString('utf8');
    const data = page.match(/<script type="application\/json" id="takes">([\s\S]*?)<\/script>/);
    assert.deepEqual(JSON.parse(data[1]), script.map(({ id, text, trigger }) =>
        [id.slice('vo.paths.'.length), text, trigger, audio[id].duration]));
});
