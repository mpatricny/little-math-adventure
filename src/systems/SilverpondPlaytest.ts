import type { PlayerState } from '../types';
import { awardCatacombFoxVictory } from './CatacombPetProgress';
import { LAKE_SURFACE, lakeHistory } from './SilverpondRituals';

/** For the menu's disposable diver and opt-in local developer saves only.
 * A normal game must earn these flags, the fox, gear and each individual ritual. */
export function prepareSilverpondPlaytest(player: PlayerState, scale: boolean, swimming: boolean) {
    player.storyProgress = {
        hasCompletedIntro: true,
        hasSeenArenaExplanation: true,
        hasSeenPetUnlockHint: true,
        hasSeenShopHint: true,
        hasSeenForgeIntro: true,
        hasSeenPythiaIntro: true,
        hasSeenPostArena1: true,
        hasSeenPostArena2: true,
        hasDefeatedVerdantGuardian: true,
        hasClaimedForestCrystal: true,
        hasInstalledForestCrystal: true,
        hasUnlockedSilverpond: true,
        hasSeenSilverpondQuest: true,
        hasSeenLakeFairyReward: scale,
        hasWaterBreathingScale: scale,
        hasFreedLakeFairy: scale,
    };
    player.seenGuides = ['pythia.intro.v1', 'arena.free.v1'];
    player.hp = player.maxHp = 40;
    player.attack = 18;
    player.mana = 40;
    player.equippedWeapon = 'sword_silverpond_pearl';
    player.equippedShield = 'shield_silverpond_pearl';
    awardCatacombFoxVictory(player);
    player.arena.completedArenaLevels = scale ? [1, 2, 3, 4, 5, 6] : [1, 2, 3];
    player.arena.arenaLevel = scale ? 6 : 4;
    if (swimming)
        lakeHistory(player).completed = LAKE_SURFACE.map((site) => ({
            siteId: site.id,
            roundId: 'lake-start-' + site.id,
        }));
}
