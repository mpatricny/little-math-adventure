import type { PlayerState, StoryProgress } from '../types';

import { lakeSurfaceReady } from './SilverpondRituals';

export type SilverpondQuestStage = 'fairy' | 'rituals' | 'dive' | 'crystal';

/** Capability/progress wins over old introductory dialogue flags. */
export function getSilverpondQuestStage(player: Pick<PlayerState, 'storyProgress' | 'underwaterProgress' | 'silverpondRituals'>): SilverpondQuestStage {
    if (player.underwaterProgress?.depthCrystalClaimed) return 'crystal';
    if (player.storyProgress?.hasWaterBreathingScale) {
        return player.silverpondRituals && !lakeSurfaceReady(player) ? 'rituals' : 'dive';
    }
    return 'fairy';
}

export function silverpondQuestSeenFlag(stage: SilverpondQuestStage): keyof Pick<StoryProgress,
    'hasSeenSilverpondQuest' | 'hasSeenSilverpondRitualHint' | 'hasSeenSilverpondDiveHint' | 'hasSeenSilverpondCrystalHint'> {
    return stage === 'crystal' ? 'hasSeenSilverpondCrystalHint'
        : stage === 'rituals' ? 'hasSeenSilverpondRitualHint'
        : stage === 'dive' ? 'hasSeenSilverpondDiveHint' : 'hasSeenSilverpondQuest';
}

export function hasUnseenSilverpondQuest(player: Pick<PlayerState, 'storyProgress' | 'underwaterProgress' | 'silverpondRituals'>): boolean {
    return player.storyProgress?.[silverpondQuestSeenFlag(getSilverpondQuestStage(player))] !== true;
}
