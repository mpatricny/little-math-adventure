import { readFile } from 'node:fs/promises';

// The trusted menu and standalone family pack share a small allow-list.
// Never pass a media URL from an opaque battle frame to a loader.
const manifest = JSON.parse(await readFile(new URL('../../public/assets/data/audio.json', import.meta.url), 'utf8'));
export const boardVoices = Object.fromEntries(Object.entries(manifest.assets)
    .filter(([id]) => /^vo\.(?:paths\.|mathoria\.reward\.|h01\.)/.test(id))
    .map(([id, asset]) => {
        if (asset.kind !== 'voice' || asset.url !== '/assets/audio/voice/cs/' + id + '.wav'
            || !/^[a-z0-9.-]+$/.test(id)) throw Error('Neplatná replika ' + id);
        return [id, { url: asset.url, gain: asset.gain, kind: asset.kind }];
    }));
