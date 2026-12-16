import type { SaveSlotData } from '../types';
import { gameAudio } from '../audio/AudioDirector';
import { SaveSystem } from './SaveSystem';
import { GameStateManager } from './GameStateManager';
import { CoopSessionManager } from './CoopSessionManager';
import { MasterySystem } from './MasterySystem';

let mounted = false;

/** Only the two selected slots are exposed to the child, in playing order.
 * The chapter's separate engine cannot change the active slot or talk to
 * the family's API. All writes still use SaveSystem and its normal observers.
 */
export function embark(scene: Phaser.Scene): boolean {
    const game = GameStateManager.getInstance(), coop = CoopSessionManager.getInstance();
    const first = coop.isCoopActive() ? coop.getPlayerASlotIndex() : game.getActiveSlotIndex();
    if (game.isPreviewActive() || first == null || mounted) return false;
    const slots = coop.isCoopActive() ? [first, coop.getPlayerBSlotIndex()] : [first];
    const ids = slots.map(slot => SaveSystem.readSnapshot(slot)?.player.gameplayProfileId);
    if (!ids.every(Boolean) || new Set(ids).size !== slots.length) return false;

    const frame = document.createElement('iframe');
    const audio = gameAudio();
    let closed = false;
    function read(i: number): SaveSlotData {
        if (closed || game.isPreviewActive() || !Number.isInteger(i) || i < 0 || i >= slots.length)
            throw Error('Neplatné místo ve výpravě.');
        const save = SaveSystem.readSnapshot(slots[i]);
        if (!save || save.player.gameplayProfileId !== ids[i]) throw Error('Rodinný profil se změnil.');
        return save;
    }
    function write(i: number, version: number, next: SaveSlotData): number | false {
        const previous = read(i);
        if (previous.timestamp !== version) return false;
        if (!SaveSystem.isValidSaveData(next) || next.player.gameplayProfileId !== ids[i] ||
            previous.mathStats.totalAttempts > next.mathStats.totalAttempts ||
            previous.mathStats.correctAnswers > next.mathStats.correctAnswers) throw Error('Starší postup.');
        SaveSystem.save(slots[i], next.player, next.mathStats);
        const stored = read(i);
        if (stored.mathStats.totalAttempts !== next.mathStats.totalAttempts ||
            JSON.stringify(stored.player.kamenohradVyprava) !== JSON.stringify(next.player.kamenohradVyprava))
            throw Error('Uložení se nezdařilo.');
        return stored.timestamp;
    }
    // A cached GameStateManager must never write the pre-departure state on
    // top of a newer board, even when the chapter closes in the middle of a fight.
    function close() {
        if (closed) return;
        closed = true;
        mounted = false;
        frame.remove();
        document.removeEventListener('fullscreenchange', position);
        document.removeEventListener('webkitfullscreenchange', position);
        audio.setPaused(frame, false);
        scene.game.canvas.inert = false;
        scene.game.canvas.focus({ preventScroll: true });
        MasterySystem.destroyInstance();
        const ok = slots.length === 2 ? coop.startSession(slots[0], slots[1]) : game.loadSlot(slots[0]);
        scene.scene.resume();
        if (ok) scene.scene.restart({ crystal: 'depth' });
        else scene.scene.start('MenuScene');
    }
    function position() {
        const fullscreen = document.fullscreenElement;
        if (!fullscreen || fullscreen.contains(frame)) return;
        // Never re-parent a live frame (browsers reload it). The existing
        // fullscreen container is also its permanent host after exit.
        if (!frame.isConnected) fullscreen.appendChild(frame);
    }
    const settings = { ...audio.settings };
    const portal = Object.freeze({ read, write, close, count: slots.length, settings });
    Object.defineProperty(frame, 'mountain', { value: portal });
    frame.title = 'Kamenohrad';
    frame.id = 'kamenohrad';
    frame.allow = 'autoplay; fullscreen';
    frame.allowFullscreen = true;
    Object.assign(frame.style, { position:'fixed', inset:'0', width:'100%', height:'100%', border:'0',
        zIndex:'2147483600', background:'#070e15', display:'block' });
    mounted = true;
    scene.game.canvas.inert = true;
    scene.scene.pause();
    audio.setPaused(frame, true);
    // Never leave children stuck on a missing page after an offline launch.
    frame.addEventListener('load', () => {
        if (!frame.contentDocument?.documentElement.hasAttribute('data-public')) close();
    });
    frame.addEventListener('error', close);
    frame.src = new URL('kamenohrad/Vyprava.html', document.baseURI).href;
    position();
    if (!frame.isConnected) document.body.appendChild(frame);
    document.addEventListener('fullscreenchange', position);
    document.addEventListener('webkitfullscreenchange', position);
    frame.focus();
    return true;
}
