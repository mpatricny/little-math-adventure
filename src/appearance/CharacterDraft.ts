import type { CharacterType } from '../types';
import { defaultLook, sanitizeLook, type HeroLook } from './appearance.js';

/** The name and outfit belong to the same draft until the band is confirmed. */
export interface CharacterDraft {
    characterName: string;
    selectedCharacter: CharacterType;
    heroLook?: HeroLook;
}

export function previewPlayer(draft: CharacterDraft) {
    const characterType = draft.selectedCharacter;
    const look = draft.heroLook?.characterType === characterType
        ? sanitizeLook(draft.heroLook) : defaultLook(characterType);
    return { name: draft.characterName, characterType, look };
}

/** A child window may only change appearance. Never take name, slot, band or save state from it. */
export function applyOutfit(draft: CharacterDraft, value: unknown): CharacterDraft | undefined {
    if (!Array.isArray(value) || value.length !== 1) return;
    const choice = value[0];
    const type = choice?.characterType;
    if ((type !== 'girl_knight' && type !== 'boy_knight') || choice.look?.characterType !== type) return;
    const look = sanitizeLook(choice.look);
    if (['hair', 'color', 'height'].some(k => choice.look[k] !== look[k as keyof HeroLook])) return;
    return { ...draft, selectedCharacter: type, heroLook: look };
}
