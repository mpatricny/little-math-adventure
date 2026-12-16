import { describe, expect, it, vi } from 'vitest';
import items from '../../../public/assets/data/items.json';
import encounters from '../../../public/assets/data/encounters.json';
import pets from '../../../public/assets/data/pets.json';
import enemies from '../../../public/assets/data/enemies.json';
import textures from '../../../public/assets/data/textures.json';
import type { EnemyDefinition, ItemDefinition, PetDefinition, PlayerState } from '../../types';
import { getShopEquipment } from '../ShopCatalog';
import { isPetUnlocked } from '../PetCatalog';
import { CrystalSystem } from '../CrystalSystem';
import { finishedGem, piece, prepareForge, loose } from '../forge/GeodeSystem';
import { webReviewMastery } from '../puzzles/NumberWebProgression';

vi.mock('phaser', () => ({ default: { Utils: { String: { UUID: () => crypto.randomUUID() } } } }));

describe('Silverpond progression content', () => {
    const catalog = items as ItemDefinition[];
    const companions = pets as PetDefinition[];
    const player = (extra: object = {}) => ({ ownedPets: [], unlockedPets: [], defeatedBosses: [],
        arena: { completedArenaLevels: [] }, ...extra } as unknown as PlayerState);

    it('keeps Mathoria shelves and supplies three progressively stronger items of each kind in Silverpond', () => {
        for (const type of ['weapon', 'shield'] as const) {
            const original = getShopEquipment(catalog, 'mathoria', type);
            const local = getShopEquipment(catalog, 'silverpond', type);
            expect(original.map(item => item.tier)).toEqual([1, 2, 3]);
            expect(local).toHaveLength(3);
            let previousPower = type === 'weapon' ? original[2].damageMultiplier! : original[2].blockPower!;
            for (const item of local) {
                const power = type === 'weapon' ? item.damageMultiplier! : item.blockPower!;
                expect(power).toBeGreaterThan(previousPower);
                expect((textures.images as Record<string, string>)[item.spriteKey!]).toBeTruthy();
                previousPower = power;
            }
        }
    });

    it('offers each defeated Silverpond creature from existing stable defeat markers for tier 2 or 3 crystals', () => {
        for (const enemy of (enemies as EnemyDefinition[]).filter(enemy => enemy.id.startsWith('silverpond_'))) {
            const species = enemy.baseEnemyId ?? enemy.id;
            const matches = companions.filter(pet => pet.unlockedByEnemy === species);
            expect(matches, enemy.id).toHaveLength(1);
            const pet = matches[0];
            expect(['fragment', 'prism']).toContain(pet.requiredAmulet.tier);
            expect(pet.requiredAmulet.value).toBeGreaterThan(0);
            expect(isPetUnlocked(pet, player())).toBe(false);
            expect(isPetUnlocked(pet, player({ unlockedPets: [enemy.id] }))).toBe(true);
            expect(pet.spriteKey).toBe(enemy.spriteKey);
        }
    });

    it('opens all forge operations at the Silverpond checkpoint, including older saves', () => {
        const before = player(), after = player({ storyProgress: { hasUnlockedSilverpond: true } });
        expect(CrystalSystem.hasPrismOperationsUnlocked(before)).toBe(false);
        const snapshot = structuredClone(after);
        expect(CrystalSystem.hasFragmentOperationsUnlocked(after)).toBe(true);
        expect(CrystalSystem.hasRefineUnlocked(after)).toBe(true);
        expect(CrystalSystem.hasPrismOperationsUnlocked(after)).toBe(true);
        expect(after).toEqual(snapshot);
        expect(CrystalSystem.hasPrismOperationsUnlocked(player({ defeatedBosses: ['crystal_serpent'] }))).toBe(true);
    });

    it('does not reassign existing Silverpond shards to a legacy Mathoria reward', () => {
        const water = CrystalSystem.generateCrystal('shard', 3);
        const p = player({ arena: { completedArenaLevels: [1] }, storyProgress: { hasUnlockedSilverpond: true },
            crystals: { maxCapacity: 60, crystals: [water] } });
        const level = webReviewMastery('A1');
        prepareForge(p, level);
        const first = structuredClone(p);
        expect(CrystalSystem.silverpondCrystals(p)).toEqual([water]);
        const firstArena = Object.values(encounters.scenes.ArenaScene.arenas).find(a => a.level === 1)!;
        const rewards = [...firstArena.waves.map(w => w.completionBonus.firstCompletion),
            firstArena.metadata.completionBonus];
        const count = rewards.reduce((n, r) =>
            n + r.crystals.filter(c => 'geode' in c).reduce((total, c) => total + c.count, 0), 0);
        expect(p.crystals!.crystals.filter(loose)).toHaveLength(count);
        prepareForge(p, level);
        expect(p).toEqual(first);
    });

    it('counts only the local inventory while splitting at Silverpond and protects the ritual pieces', () => {
        const saved = [piece(4), finishedGem('pet_catacomb_A', 5),
            CrystalSystem.generateCrystal('special_porcupine', 1)];
        const original = structuredClone(saved);
        const water = Array.from({ length: 58 }, () => CrystalSystem.generateCrystal('shard', 4));
        const fragment = CrystalSystem.generateCrystal('fragment', 9);
        const p = player({ crystals: { maxCapacity: 60, crystals: [...saved, ...water, fragment] } });
        expect(CrystalSystem.getInventoryStatus(p)).toEqual({ current: 59, max: 60, isFull: false });
        expect(CrystalSystem.executeMerge(p, saved[0].id, water[0].id, 8)).toBeNull();
        expect(CrystalSystem.executeMerge(p, water[0].id, water[0].id, 8)).toBeNull();
        expect(CrystalSystem.executeSplit(p, saved[1].id, 2, 3)).toBeNull();
        expect(CrystalSystem.executeSplitFragment(p, fragment.id, 3, 3, 3)).toBeNull();
        expect(CrystalSystem.executeSplit(p, water[0].id, 1, 3)).toHaveLength(2);
        expect(CrystalSystem.getInventoryStatus(p)).toEqual({ current: 60, max: 60, isFull: true });
        expect(CrystalSystem.executeRefine(p, fragment.id, 2, 7)).toBeNull();
        expect(CrystalSystem.addToInventory(p, piece(2))).toBe(true);
        expect(CrystalSystem.addToInventory(p, CrystalSystem.generateCrystal('shard', 1))).toBe(false);
        expect(p.crystals!.crystals.slice(0, saved.length)).toEqual(original);
    });
});
