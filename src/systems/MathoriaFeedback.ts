import type { VictoryData } from '../scenes/VictoryScene';
import type { PracticeVictoryResult } from './PersonalBattleBonuses';
import { catacombProgress, nextCatacombStage } from './CatacombProgress';
import { CATACOMB_FOX_ENEMY, CATACOMB_FOX_PET } from './CatacombPetProgress';
import { guildBoardExam, guildCatacombEntrance, type GuildOffer } from './GuildOffers';
import type { LearningProfileSnapshot } from './LearningProfileView';
import type { MasterySystem } from './MasterySystem';
import { getCatacombReadiness, getOpenPracticeTargets } from './PracticeProgress';

export type MathoriaProgressKind = 'practice' | 'faster' | 'near' | 'exam' | 'rescue' | 'fox' | 'rune';
export interface MathoriaProgressAdvice { kind: MathoriaProgressKind; targetId?: string }

/** Already credited amounts, never a new economy calculation. */
export function victoryReceipt(data: VictoryData, owner: number, shared = !!data.coopMode && !data.personalLoot) {
    const loot = data.personalLoot?.[owner] ?? data;
    const coinA = data.goldRewardA ?? data.goldReward, coinB = data.goldRewardB ?? data.goldReward;
    const practice = data.coopMode ? [data.practiceRewardA, data.practiceRewardB] : [data.practiceReward];
    const mana = (loot.arenaMana ?? 0) + (shared ? practice : [practice[owner]])
        .reduce((sum, reward) => sum + (reward?.mana ?? 0), 0);
    return { loot, shared, coins: shared ? coinA + coinB : owner ? coinB : coinA, mana,
        crystals: loot.crystalDrops ?? [], overflow: !!loot.crystalOverflow };
}

export function rewardVoice(receipt: ReturnType<typeof victoryReceipt>): string | undefined {
    const kinds = [receipt.coins > 0 && 'coins', receipt.mana > 0 && 'mana', receipt.crystals.length > 0 && 'crystals'].filter(Boolean);
    return kinds.length ? `vo.mathoria.reward.${kinds.join('-')}` : undefined;
}

export function rewardSummary(data: VictoryData, owner: number, shared?: boolean): string {
    const receipt = victoryReceipt(data, owner, shared);
    const prefix = receipt.shared ? '①②  ' : data.coopMode ? owner ? '②  ' : '①  ' : '';
    return prefix + ['+' + receipt.coins + ' ' + (receipt.coins === 1 ? 'měďák' : receipt.coins >= 2 && receipt.coins <= 4 ? 'měďáky' : 'měďáků'), ...(receipt.mana ? ['⚡ +' + receipt.mana] : []),
        ...receipt.crystals.map(c => '💎 ' + c.value), ...(receipt.overflow ? ['💎 ↓'] : [])].join('   ');
}

/** Both voice and row preview use the catalog's resolved solo/co-op roster. */
export function arenaAnnouncement(wave: number, enemies: readonly { id: string }[], completed = false): string[] {
    if (completed || !enemies.length) return [];
    const ids = enemies.map(e => e.id);
    let foe: string;
    if (ids.length === 1) foe = ({ slime_green: 'slime', purple_demon: 'demon',
        pink_beast: 'beast', leafy: 'leaf' } as Record<string, string>)[ids[0]] ?? 'one';
    else if (ids.length === 2 && ids.every(id => id === 'slime_green')) foe = 'slimes';
    else if (ids.length === 2 && ids.every(id => id === 'purple_demon')) foe = 'demons';
    else if (ids.length === 2 && ids.includes('slime_green') && ids.includes('purple_demon')) foe = 'mixed';
    else foe = ids.length === 2 ? 'two' : 'three';
    return [`vo.mathoria.round.${wave + 1}`, `vo.mathoria.foe.${foe}`];
}

/** Uses the actual guild door's resolver and the same exam eligibility rules. */
export function mathoriaProgressAdvice(profile: LearningProfileSnapshot,
    reward: PracticeVictoryResult | undefined, exams: ReturnType<MasterySystem['getAvailableExams']>, coop: boolean,
    entrance: GuildOffer | null = guildCatacombEntrance([profile]) ?? null): MathoriaProgressAdvice | undefined {
    if (entrance?.slotIndex === profile.slotIndex) {
        const rescued = profile.player.unlockedPets?.includes(CATACOMB_FOX_ENEMY) || profile.player.ownedPets?.includes(CATACOMB_FOX_PET);
        const rune = entrance.key.endsWith(':grandmaster') || entrance.key.endsWith(':legend');
        return { kind: rune ? 'rune' : rescued ? 'fox' : 'rescue', targetId: entrance.target };
    }
    const exam = guildBoardExam(exams, coop);
    if (exam) return { kind: 'exam', targetId: exam.targetId };
    const faster = reward?.improved === true;
    if (faster) {
        const target = reward.targetId;
        const next = target && nextCatacombStage(catacombProgress(profile.stats.masteryData, profile.player, target));
        const accessible = !!target && getOpenPracticeTargets(profile.stats.masteryData).includes(target);
        const prerequisites = next && target && (next.stage === 'fluency_challenge' || next.stage === 'mastery_challenge'
            ? getCatacombReadiness(profile.stats.masteryData, target, next.stage).prerequisiteMet : next.lock === 'practice');
        return { kind: accessible && prerequisites && next && !next.ready && !next.completed
            && next.readinessPercent >= 80 ? 'near' : 'faster', targetId: target };
    }
    if (reward && (reward.independentAnswers ?? 0) > 0) return { kind: 'practice', targetId: reward.targetId };
    return undefined;
}
