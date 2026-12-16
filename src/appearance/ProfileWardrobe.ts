import type { PlayerState } from '../types';
import { GameStateManager } from '../systems/GameStateManager';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { SaveSystem } from '../systems/SaveSystem';
import { type CharacterDraft } from './CharacterDraft';
import { sanitizeLook } from './appearance.js';

type Owner = Pick<PlayerState, 'gameplayProfileId' | 'name' | 'characterType' | 'heroLook'>;

function appearanceMatches(a: Owner, b: Pick<Owner, 'characterType' | 'heroLook'>): boolean {
    return a.characterType === b.characterType && a.heroLook?.characterType === b.heroLook?.characterType &&
        a.heroLook?.color === b.heroLook?.color && a.heroLook?.hair === b.heroLook?.hair &&
        a.heroLook?.height === b.heroLook?.height;
}

/** Never load the selected profile into the currently playing child's slot.
 *  Re-read the latest progress on confirmation. Abort if another tab changed
 *  the outfit, deleted the player, or reused this slot for another player. */
export function editAppearance(slot: number, selected: Owner) {
    const saved = SaveSystem.readSnapshot(slot);
    if (!saved || saved.player.gameplayProfileId !== selected.gameplayProfileId ||
        saved.player.name !== selected.name || !appearanceMatches(saved.player, selected)) return;
    const owner = saved.player;
    const draft: CharacterDraft = {
        characterName: owner.name, selectedCharacter: owner.characterType, heroLook: owner.heroLook,
    };

    return { draft, commit(result: CharacterDraft): boolean {
        if (!result.heroLook || result.heroLook.characterType !== result.selectedCharacter ||
            CoopSessionManager.getInstance().isCoopActive()) return false;
        const latest = SaveSystem.readSnapshot(slot);
        if (!latest || owner.gameplayProfileId !== latest.player.gameplayProfileId ||
            !owner.gameplayProfileId && latest.timestamp !== saved.timestamp ||
            owner.name !== latest.player.name || !appearanceMatches(owner, latest.player)) return false;
        const game = GameStateManager.getInstance();
        const active = game.getActiveSlotIndex() === slot ? game.getPlayer() : undefined;
        if (active && (owner.gameplayProfileId !== active.gameplayProfileId || !appearanceMatches(owner, active))) return false;
        const change = { characterType: result.selectedCharacter, heroLook: sanitizeLook(result.heroLook) };
        if (appearanceMatches(latest.player, change)) return true;
        Object.assign(latest.player, change);
        SaveSystem.save(slot, latest.player, latest.mathStats);
        const written = SaveSystem.readSnapshot(slot)?.player;
        if (!written || written.gameplayProfileId !== latest.player.gameplayProfileId || !appearanceMatches(written, change)) return false;
        if (active) Object.assign(active, change);
        return true;
    } };
}
