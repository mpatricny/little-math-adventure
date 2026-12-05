import type { MasteryData } from '../types';
import { CoopSessionManager } from './CoopSessionManager';
import { GameStateManager } from './GameStateManager';
import { readLearningProfiles } from './LearningProfileView';
import { MasterySystem } from './MasterySystem';
import { PracticeSystem } from './PracticeSystem';

import { guildBoardExam, guildCatacombEntrance, type GuildOffer } from './GuildOffers';
export { guildBoardExam, guildCatacombEntrance } from './GuildOffers';

function currentGuildOffers(): GuildOffer[] {
    const offers: GuildOffer[] = [];
    const coop = CoopSessionManager.getInstance();
    const exam = guildBoardExam(MasterySystem.getInstance().getAvailableExams(), coop.isCoopActive());
    if (exam) offers.push({ slotIndex: GameStateManager.getInstance().getActiveSlotIndex() ?? -1, key: `exam:${exam.targetId}:${exam.type}` });
    const entrance = guildCatacombEntrance(readLearningProfiles());
    if (entrance) offers.push(entrance);
    return offers;
}

function offerOwner(slotIndex: number): MasteryData | null {
    const coop = CoopSessionManager.getInstance();
    if (!coop.isCoopActive()) return GameStateManager.getInstance().getMasteryData();
    if (slotIndex === coop.getPlayerASlotIndex()) return coop.getPlayerAMasteryData();
    if (slotIndex === coop.getPlayerBSlotIndex()) return coop.getPlayerBMasteryData();
    return null;
}

function unseenGuildOffers() {
    return currentGuildOffers().flatMap(({ slotIndex, key }) => {
        const owner = offerOwner(slotIndex);
        return owner && !owner.seenGuildOffers?.includes(key) ? [{ owner, key }] : [];
    });
}

export function hasGuildNews(): boolean {
    return !!PracticeSystem.getOverview()?.introductionAvailable || unseenGuildOffers().length > 0;
}

/** Visiting the hall acknowledges what it actually shows. The exams stay available inside. */
export function acknowledgeGuildOffers(): void {
    const offers = unseenGuildOffers();
    if (!offers.length) return;
    for (const { owner, key } of offers) (owner.seenGuildOffers ??= []).push(key);
    const coop = CoopSessionManager.getInstance();
    if (coop.isCoopActive()) coop.persistMasteryProgress();
    else GameStateManager.getInstance().save();
}
