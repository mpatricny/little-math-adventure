import type { PetDefinition, PlayerState } from '../types';
import enemies from '../../public/assets/data/enemies.json';
import encounters from '../../public/assets/data/encounters.json';

type PetProgress = Pick<PlayerState, 'ownedPets' | 'unlockedPets' | 'perfectDefeats'> & {
    arena?: Pick<PlayerState['arena'], 'completedArenaLevels'>;
};

// A completed arena proves all of its waves were played on older saves that lack
// individual defeats. The portrait loader, the bench and the book use this same rule.
const mathoriaRosters = new Map(
    Object.values(encounters.scenes.ArenaScene.arenas)
        .filter((arena) => arena.cityId === 'mathoria')
        .map((arena) => [
            arena.level,
            new Set(arena.waves.flatMap((w) => w.enemies.map((enemy) => enemy.enemyId))),
        ]),
);

/** Battle saves keep stable enemy IDs, so newly added pets also unlock in older saves. */
export function isPetUnlocked(pet: PetDefinition, player: PetProgress): boolean {
    if (player.ownedPets.includes(pet.id)) return true;
    const levels = player.arena?.completedArenaLevels ?? [];
    const won = (level: number) => levels.includes(level) || player.unlockedPets.includes(`arena_level_${level}`);
    if (pet.unlockedByEnemy) {
        const rescued = (id: string) =>
            player.unlockedPets.includes(id) ||
            player.unlockedPets.includes(id + '_defeated') ||
            !!player.perfectDefeats?.includes(id);
        if (levels.some((n) => mathoriaRosters.get(n)?.has(pet.unlockedByEnemy!))) return true;
        if (pet.unlockedByEnemy === 'slime_green' && rescued('slime_tutorial')) return true;
        if (
            pet.unlockedByEnemy === 'catacomb_creature_A' &&
            ['B', 'C', 'D', 'E'].some(
                (letter) =>
                    rescued('catacomb_creature_' + letter) || player.ownedPets.includes('pet_catacomb_' + letter),
            )
        )
            return true;
        // Earlier saves can contain only a stronger form's ID. A recorded
        // defeat still frees its species when that pet joins the catalog later.
        return enemies.some(
            (enemy) => (enemy.baseEnemyId ?? enemy.id) === pet.unlockedByEnemy && rescued(enemy.id),
        );
    }
    if (pet.unlockedByArenaLevel !== undefined) return won(pet.unlockedByArenaLevel);
    return pet.unlockedByArenaLevels?.every(won) ?? false;
}
