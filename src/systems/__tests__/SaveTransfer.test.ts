import { beforeEach, describe, expect, it } from 'vitest';
import type { MathStats, PlayerState } from '../../types';
import { SaveSystem } from '../SaveSystem';

function installLocalStorage(): Map<string, string> {
    const data = new Map<string, string>();
    const storage = {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => { data.set(key, value); },
        removeItem: (key: string) => { data.delete(key); },
        clear: () => { data.clear(); },
        key: (index: number) => Array.from(data.keys())[index] ?? null,
        get length() { return data.size; },
    } satisfies Storage;
    Object.defineProperty(globalThis, 'localStorage', {
        value: storage,
        configurable: true,
    });
    return data;
}

function saveSlot(slotIndex: number, name: string): void {
    const player = {
        name,
        characterType: 'girl_knight',
        level: 3,
        hp: 18,
        maxHp: 20,
        attack: 5,
        defense: 2,
    } as PlayerState;
    const mathStats = {
        totalAttempts: 42,
        correctAnswers: 36,
        recentResults: [true, false],
        currentDifficulty: 1,
        highestDifficulty: 2,
        problemStats: {},
        currentPool: [],
        poolCycle: 0,
        dailyAttempts: 4,
        lastAttemptDate: '2026-09-03',
    } satisfies MathStats;
    SaveSystem.save(slotIndex, player, mathStats);
}

describe('Save transfer', () => {
    beforeEach(() => {
        installLocalStorage();
    });

    it('exports every occupied slot and the active slot in one versioned bundle', () => {
        saveSlot(2, 'Kitten');
        saveSlot(5, 'Mina');
        SaveSystem.setActiveSlot(2);

        const bundle = JSON.parse(SaveSystem.exportBundle()!);

        expect(bundle).toMatchObject({
            format: 'little-math-adventure-save-bundle',
            version: 1,
            activeSlot: 2,
        });
        expect(bundle.saves.map((entry: { sourceSlot: number }) => entry.sourceSlot)).toEqual([2, 5]);
        expect(bundle.saves.map((entry: { save: { player: { name: string } } }) => entry.save.player.name))
            .toEqual(['Kitten', 'Mina']);
    });

    it('keeps each knight’s outfit through a transfer, including a companion with an old save', () => {
        saveSlot(0, 'Matěj');
        saveSlot(1, 'Lili');
        const hero = SaveSystem.load(0)!;
        hero.player.characterType = 'boy_knight';
        hero.player.heroLook = { characterType: 'boy_knight', hair: 4, color: 3, height: 2 };
        SaveSystem.save(0, hero.player, hero.mathStats);
        const bundle = SaveSystem.exportBundle()!;
        installLocalStorage();
        expect(SaveSystem.importBundle(bundle).ok).toBe(true);
        expect(SaveSystem.load(0)?.player.heroLook).toEqual(hero.player.heroLook);
        expect(SaveSystem.load(1)?.player.heroLook).toBeUndefined();
    });

    it('keeps tutorial completion independent for each imported hero', () => {
        saveSlot(0, 'Ada');
        saveSlot(1, 'Filip');
        const ada = SaveSystem.load(0)!;
        ada.player.seenGuides = ['forge.merge.v1', 'shop.sword.v1'];
        SaveSystem.save(0, ada.player, ada.mathStats);
        const bundle = SaveSystem.exportBundle()!;
        installLocalStorage();
        expect(SaveSystem.importBundle(bundle).ok).toBe(true);
        expect(SaveSystem.load(0)?.player.seenGuides).toEqual(['forge.merge.v1', 'shop.sword.v1']);
        expect(SaveSystem.load(1)?.player.seenGuides).toBeUndefined();
    });

    it('imports into free slots without overwriting an existing local save', () => {
        saveSlot(2, 'Kitten');
        saveSlot(5, 'Mina');
        SaveSystem.setActiveSlot(5);
        const bundle = SaveSystem.exportBundle()!;

        installLocalStorage();
        saveSlot(2, 'Local hero');

        const result = SaveSystem.importBundle(bundle);

        expect(result).toEqual({ ok: true, importedSlots: [0, 5], activeSlot: 5 });
        expect(SaveSystem.load(0)?.player.name).toBe('Kitten');
        expect(SaveSystem.load(2)?.player.name).toBe('Local hero');
        expect(SaveSystem.load(5)?.player.name).toBe('Mina');
        expect(SaveSystem.getActiveSlot()).toBe(5);
    });

    it('keeps the identity of each same-avatar hero across active-slot changes, reordering and reload', () => {
        saveSlot(0, 'Ada');
        saveSlot(1, 'Mina');
        const identify = (slot: number) => SaveSystem.getProfileIdentity(SaveSystem.load(slot)!.player, slot);
        const ada = identify(0);
        const mina = identify(1);
        expect(ada).toMatchObject({ name: 'Ada', characterType: 'girl_knight', color: 0x39eee5, number: 1 });
        expect(mina).toMatchObject({ name: 'Mina', characterType: 'girl_knight', color: 0xe879ff, number: 2 });
        expect(ada.profileId).not.toBe(mina.profileId);
        SaveSystem.setActiveSlot(1);
        expect([1, 0].map(identify)).toEqual([mina, ada]);
        SaveSystem.setActiveSlot(0);
        expect([0, 1].map(identify)).toEqual([ada, mina]);
    });

    it('keeps available imported colors and assigns a free color only where an incoming identity collides', () => {
        saveSlot(0, 'Incoming A');
        saveSlot(1, 'Incoming B');
        const bundle = SaveSystem.exportBundle()!;
        installLocalStorage();
        saveSlot(0, 'Established A');
        const existing = SaveSystem.load(0)!.player;
        expect(SaveSystem.importBundle(bundle)).toMatchObject({ ok: true, importedSlots: [1, 2] });
        expect([0, 1, 2].map(slot => SaveSystem.load(slot)!.player.profileAppearanceIndex)).toEqual([0, 2, 1]);
        expect(SaveSystem.load(0)!.player).toEqual(existing);
    });

    it('resolves a legacy appearance without changing storage until the profile saves', () => {
        saveSlot(0, 'Ada');
        const saved = SaveSystem.readSnapshot(0)!;
        delete saved.player.profileAppearanceIndex;
        localStorage.setItem('littleMathAdventure_slot_0', JSON.stringify(saved));
        expect(SaveSystem.getProfileIdentity(saved.player, 0).color).toBe(0x39eee5);
        expect(SaveSystem.readSnapshot(0)).toEqual(saved);
        SaveSystem.save(0, saved.player, saved.mathStats);
        expect(SaveSystem.readSnapshot(0)?.player.profileAppearanceIndex).toBe(0);
    });

    it('preserves the assigned local color when a family snapshot replaces that profile’s progress', () => {
        saveSlot(0, 'Established');
        saveSlot(1, 'Asa');
        const incoming = SaveSystem.load(1)!;
        SaveSystem.deleteSlot(1);
        incoming.player.profileAppearanceIndex = 0;
        const restored = SaveSystem.restoreFamilySnapshot(1, incoming);
        expect(restored.player.profileAppearanceIndex).toBe(1);
        expect(incoming.player.profileAppearanceIndex).toBe(0);
        const next = { ...incoming, player: { ...incoming.player, level: 4, profileAppearanceIndex: 2 } };
        SaveSystem.restoreFamilySnapshot(1, next);
        expect(SaveSystem.readSnapshot(1)?.player).toMatchObject({ name: 'Asa', level: 4, profileAppearanceIndex: 1 });
    });

    it('rejects the complete import when there are not enough empty slots', () => {
        saveSlot(0, 'Kitten');
        saveSlot(1, 'Mina');
        const bundle = SaveSystem.exportBundle()!;

        installLocalStorage();
        for (let slotIndex = 0; slotIndex < 7; slotIndex++) {
            saveSlot(slotIndex, `Local ${slotIndex}`);
        }

        const result = SaveSystem.importBundle(bundle);

        expect(result).toMatchObject({ ok: false });
        expect(SaveSystem.getUsedSlotCount()).toBe(7);
        expect(SaveSystem.load(7)).toBeNull();
    });

    it('exports and imports unfinished puzzle instances and adaptive family results', () => {
        saveSlot(0, 'Puzzle learner');
        const saved = SaveSystem.load(0)!;
        saved.player.puzzleProgress = { version: 1, active: { pump: { version: 1, family: 'pump',
            payload: { readings: [1, 2, 3, 4] }, profile: { band: 'A', max: 5, subtraction: false, crossing: false, tier: 1 },
            startedAt: 123, firstCorrect: false, assisted: true, completed: false, state: { selected: [2, 1, 0], hintLevel: 1 } } },
            results: { pump: { tier: 2, attempts: [{ firstCorrect: false, assisted: true, elapsedMs: 100 }] } } };
        SaveSystem.save(0, saved.player, saved.mathStats);
        const bundle = SaveSystem.exportBundle()!;
        installLocalStorage();
        expect(SaveSystem.importBundle(bundle).ok).toBe(true);
        expect(SaveSystem.load(0)?.player.puzzleProgress).toEqual(saved.player.puzzleProgress);
    });

    it('rejects malformed files without changing local saves', () => {
        saveSlot(3, 'Local hero');

        expect(SaveSystem.importBundle('{not json')).toMatchObject({ ok: false });
        expect(SaveSystem.importBundle(JSON.stringify({ version: 1 }))).toMatchObject({ ok: false });
        expect(SaveSystem.getUsedSlotCount()).toBe(1);
        expect(SaveSystem.load(3)?.player.name).toBe('Local hero');
    });

    it('transfers a paused forest run with its owner, without copying it to another hero', () => {
        saveSlot(0, 'Camp visitor');
        saveSlot(1, 'Other hero');
        const saved = SaveSystem.load(0)!;
        saved.player.suspendedForestJourney = {
            journeyId: 'verdant_forest', currentStage: 0, currentEncounter: 0,
            currentRoom: 'forest_camp', unlockedWaypoints: ['forest_camp'],
            lastSavePoint: { stage: 0, encounter: 0, hp: 7, hpB: 11, room: 'forest_camp' },
            completed: false, failed: false, startedAt: 1234,
            totalXp: 12, totalGold: 40, totalDiamonds: 1,
            roomStates: {
                forest_edge: { wolf_1: { interacted: true, defeated: true } },
                forest_riddle: { bridge: { interacted: true, completed: true } },
                forest_camp: { chest_simple: { interacted: true, looted: true } },
            },
        };
        SaveSystem.save(0, saved.player, saved.mathStats);
        const bundle = SaveSystem.exportBundle()!;
        installLocalStorage();
        saveSlot(0, 'Existing local hero');
        const imported = SaveSystem.importBundle(bundle);
        expect(imported.ok).toBe(true);
        const ownerSlot = SaveSystem.getSlotsMeta().find(slot => slot.characterName === 'Camp visitor')!.slotIndex;
        const otherSlot = SaveSystem.getSlotsMeta().find(slot => slot.characterName === 'Other hero')!.slotIndex;
        expect(ownerSlot).toBeGreaterThan(0);
        expect(SaveSystem.load(ownerSlot)?.player.suspendedForestJourney).toEqual(saved.player.suspendedForestJourney);
        expect(SaveSystem.load(otherSlot)?.player.suspendedForestJourney).toBeUndefined();
        expect(SaveSystem.load(0)?.player.suspendedForestJourney).toBeUndefined();
    });
});
