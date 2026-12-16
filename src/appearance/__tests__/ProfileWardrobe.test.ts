import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerState, SaveSlotData } from '../../types';
import type { CharacterDraft } from '../CharacterDraft';
import { editAppearance } from '../ProfileWardrobe';

const host = vi.hoisted(() => ({
    stored: null as SaveSlotData | null,
    live: null as PlayerState | null,
    writable: true,
    coop: false,
    writes: 0,
    active: 2,
}));
vi.mock('../../systems/CoopSessionManager', () => ({ CoopSessionManager: {
    getInstance: () => ({ isCoopActive: () => host.coop }),
} }));
vi.mock('../../systems/GameStateManager', () => ({ GameStateManager: {
    getInstance: () => ({ getActiveSlotIndex: () => host.active, getPlayer: () => host.live }),
} }));
vi.mock('../../systems/SaveSystem', () => ({ SaveSystem: {
    readSnapshot: (slot: number) => slot === 2 ? structuredClone(host.stored) : null,
    save: (slot: number, player: PlayerState, mathStats: SaveSlotData['mathStats']) => {
        expect(slot).toBe(2);
        if (!host.writable) return;
        host.writes++;
        host.stored = { player, mathStats, timestamp: 2 };
    },
} }));

const answer: CharacterDraft = {
    characterName: 'Ignored', selectedCharacter: 'boy_knight',
    heroLook: { characterType: 'boy_knight', color: 2, hair: 1, height: 2 },
};
function open() { return editAppearance(2, structuredClone(host.stored!.player))!; }
describe('Saved player wardrobe', () => {
    beforeEach(() => {
        host.active = 2; host.writable = true; host.coop = false; host.writes = 0;
        host.stored = {
            player: { name: 'A', characterType: 'girl_knight', gameplayProfileId: 'original', coins: { gold: 80, silver: 2, copper: 0, pouch: 1 } },
            mathStats: { totalAttempts: 1050, correctAnswers: 1000 }, timestamp: 1,
        } as unknown as SaveSlotData;
        host.live = structuredClone(host.stored.player);
    });

    it('can open an old profile without changing it and merges only the outfit into the latest data', () => {
        const edit = open();
        expect(edit.draft.heroLook).toBeUndefined();
        expect(host.writes).toBe(0);
        host.stored!.mathStats.totalAttempts++;
        host.stored!.player.coins.gold++;
        host.live!.coins.gold = 84;
        expect(edit.commit(answer)).toBe(true);
        expect(host.stored!.mathStats.totalAttempts).toBe(1051);
        expect(host.stored!.player).toMatchObject({ name: 'A', coins: { gold: 81 }, heroLook: answer.heroLook });
        expect(host.live).toMatchObject({ name: 'A', coins: { gold: 84 }, heroLook: answer.heroLook });
        expect(edit.commit(answer)).toBe(false);
        expect(host.writes).toBe(1);
    });
    it('does not switch, hydrate, or change the current player when editing the other child', () => {
        host.active = 1;
        expect(open().commit(answer)).toBe(true);
        expect(host.live!.heroLook).toBeUndefined();
        expect(host.active).toBe(1);
        expect(host.stored!.player.characterType).toBe('boy_knight');
    });
    it('aborts on deletion, slot reuse, concurrent changes, session start or rejected write', () => {
        const edit = open();
        const original = structuredClone(host.stored!);
        host.stored = null;
        expect(edit.commit(answer)).toBe(false);
        host.stored = structuredClone(original);
        host.stored.player.gameplayProfileId = 'different';
        expect(edit.commit(answer)).toBe(false);
        host.stored = structuredClone(original);
        host.stored.player.heroLook = { ...answer.heroLook!, characterType: 'girl_knight' };
        expect(edit.commit(answer)).toBe(false);
        host.stored = structuredClone(original); host.coop = true;
        expect(edit.commit(answer)).toBe(false);
        host.coop = false; host.writable = false;
        expect(edit.commit(answer)).toBe(false);
        expect(host.writes).toBe(0);
        expect(host.live).toEqual(original.player);
    });
});
