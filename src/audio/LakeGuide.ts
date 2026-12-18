import type Phaser from 'phaser';
import { gameAudio } from './AudioDirector';

type Cue =
    | 'lake'
    | 'wheel'
    | 'five'
    | 'solo'
    | 'duo'
    | 'tails'
    | 'seals'
    | 'sea'
    | 'shell'
    | 'one'
    | 'gate'
    | 'calm'
    | 'held'
    | 'up'
    | 'back'
    | 'forge'
    | 'cut'
    | 'portal'
    | 'web1'
    | 'web2'
    | 'seed'
    | 'reverse'
    | 'pulse'
    | 'free'
    | 'ship';

const active = new WeakMap<Phaser.Scene, () => void>();

/** Speech never controls movement or grants progress. Leaving, muting or
 * interrupting a line also cancels the rest of that exchange. */
export function lakeGuide(scene: Phaser.Scene, ...lines: Cue[]) {
    active.get(scene)?.();
    const audio = gameAudio();
    if (!audio.settings.voice) return;
    const owner = {};
    const mute = audio.voiceMuteRevision;
    const events = ['pause', 'sleep', 'shutdown'];
    const valid = () =>
        active.get(scene) === stop && scene.scene.isActive() && mute === audio.voiceMuteRevision;
    function detach() {
        document.removeEventListener('pointerdown', begin, true);
        document.removeEventListener('keydown', begin, true);
    }
    function stop() {
        if (active.get(scene) !== stop) return;
        active.delete(scene);
        for (const event of events) scene.events.off(event, stop);
        detach();
        audio.cancel(owner);
    }
    async function play() {
        for (const id of lines) {
            if (!valid()) return;
            let heard = false;
            const speaking = audio.speak(
                'vo.silverpond.heart.' + id,
                owner,
                undefined,
                () => {
                    heard = true;
                },
                valid,
            );
            const revision = audio.voiceRevision;
            await speaking;
            if (!heard || revision !== audio.voiceRevision) return;
        }
    }
    function begin() {
        detach();
        void play()
            .catch((error) => console.warn('[Silverpond] Voice unavailable', error))
            .finally(stop);
    }
    active.set(scene, stop);
    for (const event of events) scene.events.once(event, stop);
    // Direct entry and reloading a saved scene may happen before the browser
    // permits playback. AudioDirector receives the same gesture before us.
    if (audio.snapshot().unlocked) begin();
    else {
        document.addEventListener('pointerdown', begin, true);
        document.addEventListener('keydown', begin, true);
    }
}
