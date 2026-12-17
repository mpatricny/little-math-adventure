import {describe,it,expect,vi} from 'vitest';
import { ProgressionSystem } from '../ProgressionSystem';
import { awardCatacombFoxUpgrade, awardCatacombFoxVictory, getPetAttackPower, migrateCatacombPets, getCatacombFoxBonus, CATACOMB_FOX_PET, CATACOMB_FOX_ENEMY } from '../CatacombPetProgress';
import type { PlayerState } from '../../types';
import pets from '../../../public/assets/data/pets.json';
import enemies from '../../../public/assets/data/enemies.json';
import { CATACOMB_BANDS } from '../../data/catacombTrials';

vi.mock('phaser', () => ({ default: {} }));

describe('migration from amulets to ritual discoveries', () => {
    it.each([false, true])('preserves discoveries and equips only a rescued fox (rescued=%s)', rescued => {
        const player = ProgressionSystem.createInitialPlayer('girl_knight');
        player.ownedPets = ['pet_slime', 'pet_porcupine', ...(rescued ? ['pet_catacomb_C'] : [])];
        player.activePet = 'pet_slime';
        player.pet = { id: 'pet_slime', name: 'Slizáček' };
        ProgressionSystem.migratePlayerState(player);
        expect(player.unlockedPets).toEqual(expect.arrayContaining(['slime_green', 'arena_level_1']));
        expect(player.ownedPets).toEqual(rescued ? [CATACOMB_FOX_PET] : []);
        expect(player.activePet).toBe(rescued ? CATACOMB_FOX_PET : null);
        expect(player.pet?.id ?? null).toBe(player.activePet);
        const restored = structuredClone(player);
        ProgressionSystem.migratePlayerState(player);
        expect(player).toEqual(restored);
    });
});

describe('canonical fox and forest wolf',()=>{
 it('migrates duplicate unlocked, owned and active companions idempotently',()=>{
  const p={unlockedPets:['forest_wolf','catacomb_creature_B','catacomb_creature_E'],ownedPets:['pet_catacomb_B','pet_catacomb_E','pet_slime'],activePet:'pet_catacomb_E',pet:{id:'pet_catacomb_B',name:'Vlk'},catacombPetUpgrades:{B:2,E:4}} as unknown as PlayerState;
  migrateCatacombPets(p);
  expect(p.unlockedPets).toEqual(['forest_wolf','catacomb_creature_A']);
  expect(p.ownedPets).toEqual(['pet_catacomb_A','pet_slime']);
  expect(p.activePet).toBe('pet_catacomb_A');expect(p.pet).toEqual({id:'pet_catacomb_A',name:'Runová liška'});
  expect(getCatacombFoxBonus(p)).toBe(4);
  const saved=JSON.stringify(p);migrateCatacombPets(p);expect(JSON.stringify(p)).toBe(saved);
 });
 it('has exactly one wolf, released by a forest wolf defeat, and one fox shared by all bands',()=>{
  const wolves=pets.filter(p=>p.animPrefix==='wolf');expect(wolves).toHaveLength(1);
  expect(wolves[0]).toMatchObject({id:'pet_wolf',unlockedByEnemy:'forest_wolf'});
  expect(enemies.filter(e=>e.animPrefix==='wolf').map(e=>e.id)).toEqual(['forest_wolf']);
  for(const config of Object.values(CATACOMB_BANDS)){
   expect(enemies.find(e=>e.id===config.enemyId)?.animPrefix).toBe('rune-fox');
   expect(config.petId).toBe(CATACOMB_FOX_PET);
   expect(pets.find(p=>p.id===config.petId)?.unlockedByEnemy).toBe(CATACOMB_FOX_ENEMY);
  }
 });
});

describe('persistent fox training', () => {
    const fox = pets.find(pet => pet.id === CATACOMB_FOX_PET)!;

    it('starts at one attack and adds one point only for later wins', () => {
        expect(fox.damageMultiplier).toBe(1);
        let player: Pick<PlayerState, 'catacombFoxBonus' | 'unlockedPets'> = { unlockedPets: [] };
        for (let win = 1; win <= 12; win++) {
            expect(awardCatacombFoxVictory(player)).toEqual({ petUnlocked: win === 1 });
            expect(getCatacombFoxBonus(player)).toBe(win - 1);
            expect(player.unlockedPets).toEqual([CATACOMB_FOX_ENEMY]);
            expect(getPetAttackPower(fox, player)).toBe(win);
            player = JSON.parse(JSON.stringify(player));
        }
    });

    it.each([0, 3])('loads a rescued fox with its saved +%i training on top of the new base', bonus => {
        const player = ProgressionSystem.createInitialPlayer('girl_knight');
        awardCatacombFoxVictory(player);
        player.catacombFoxBonus = bonus;
        const restored = JSON.parse(JSON.stringify(player)) as PlayerState;
        ProgressionSystem.migratePlayerState(restored);
        expect(restored.activePet).toBe(CATACOMB_FOX_PET);
        expect(restored.catacombFoxBonus).toBe(bonus);
        expect(getPetAttackPower(fox, restored)).toBe(1 + bonus);
    });

    it('does not retroactively remove an existing saved bonus', () => {
        const player = { unlockedPets: [CATACOMB_FOX_ENEMY], catacombFoxBonus: 7 };
        expect(awardCatacombFoxVictory(player)).toEqual({ petUnlocked: false });
        expect(player.catacombFoxBonus).toBe(8);
    });

    it('trains a legacy bound fox whose save omitted the rescue flag', () => {
        const player = { ownedPets: [CATACOMB_FOX_PET], unlockedPets: [], catacombFoxBonus: 2 };
        expect(awardCatacombFoxVictory(player)).toEqual({ petUnlocked: false });
        expect(player).toMatchObject({ unlockedPets: [CATACOMB_FOX_ENEMY], catacombFoxBonus: 3 });
    });

    it('keeps the earned effective bonus from legacy saves and continues above the old cap', () => {
        const player = { catacombPetUpgrades: { A: 2, B: 4, E: 3 } } as unknown as PlayerState;
        migrateCatacombPets(player);
        expect(player.catacombFoxBonus).toBe(4);
        awardCatacombFoxUpgrade(player);
        const reloaded = JSON.parse(JSON.stringify(player)) as PlayerState;
        migrateCatacombPets(reloaded);
        expect(getCatacombFoxBonus(reloaded)).toBe(5);
        expect(getPetAttackPower(fox, reloaded)).toBe(fox.damageMultiplier! + 5);
        expect(awardCatacombFoxUpgrade(reloaded)).toBe(6);
    });

    it('uses the canonical saved total without reapplying or capping the legacy bonus', () => {
        expect(getCatacombFoxBonus({ catacombFoxBonus: 7, catacombPetUpgrades: { E: 4 } })).toBe(7);
        expect(getCatacombFoxBonus({ catacombFoxBonus: 0, catacombPetUpgrades: { E: 4 } })).toBe(0);
    });

    it('keeps co-op owners and catalog data independent, and does not strengthen other pets', () => {
        const playerA = { catacombFoxBonus: 2 };
        const playerB = { catacombFoxBonus: 7 };
        const catalogBefore = JSON.stringify(pets);
        awardCatacombFoxUpgrade(playerA);
        expect(getPetAttackPower(fox, playerA)).toBe(fox.damageMultiplier! + 3);
        expect(getPetAttackPower(fox, playerB)).toBe(fox.damageMultiplier! + 7);
        for (const pet of pets.filter(pet => pet.id !== CATACOMB_FOX_PET)) {
            expect(getPetAttackPower(pet, playerA)).toBe(pet.damageMultiplier);
        }
        expect(JSON.stringify(pets)).toBe(catalogBefore);
    });
});
