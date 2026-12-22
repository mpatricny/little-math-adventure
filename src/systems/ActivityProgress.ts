import type { LearningProfileSnapshot } from './LearningProfileView';
import type { MasteryTargetId, PracticeTargetId } from '../types';
import { getLearningLevel } from './LearningProgress';
import { catacombProgress, type CatacombStage } from './CatacombProgress';
import { getPracticeSelection, preferredPracticeTarget, visibleCatacombTargets, type PracticeSelection } from './PracticeProgress';
import { MasterySystem } from './MasterySystem';
import { guildBoardExam } from './GuildOffers';
import { trainingHistory } from './TrainingTiming';

export type OpenTrial = { targetId: PracticeTargetId; stage: CatacombStage };
export interface ActivitySnapshot {
    slot: number;
    level: number;
    hp: number;
    attack: number;
    trials: OpenTrial[];
    selection: PracticeSelection;
    practice?: PracticeTargetId;
    introduced: boolean;
    guild?: string;
    progress?: { targetId: MasteryTargetId; percentage: number };
}

export function activitySnapshot({ slotIndex, stats, player }: LearningProfileSnapshot, coop: boolean): ActivitySnapshot {
    const data = stats.masteryData;
    const route = MasterySystem.getInstance().inspectRoute(data);
    const exam = guildBoardExam(route.exams, coop);
    const history = trainingHistory(data);
    const trials = visibleCatacombTargets(data, player).flatMap(targetId =>
        catacombProgress(data, player, targetId, history).filter(t => t.ready && !t.completed)
            .map(t => ({ targetId, stage: t.stage })));
    const progress = exam ? { targetId: exam.targetId, percentage: 100 } : route.progress;
    return {
        slot: slotIndex, level: getLearningLevel(data), hp: player.maxHp, attack: player.attack, trials,
        selection: getPracticeSelection(data, player), practice: preferredPracticeTarget(data, player),
        introduced: !!data.practice?.introductionSeen,
        guild: exam && exam.type + ':' + exam.targetId,
        progress: progress ? { targetId: progress.targetId, percentage: progress.percentage } : undefined,
    };
}

/** A stage can replace another without changing the number of open trials.
 * A completed stage absent from the final list is never announced again. */
export function activityResult(before: ActivitySnapshot, after: ActivitySnapshot) {
    if (before.slot !== after.slot) throw new Error('Different learning profiles');
    const opened = after.trials.filter(t => !before.trials.some(old => old.targetId === t.targetId && old.stage === t.stage));
    const promoted = after.level > before.level;
    const selection = before.selection;
    const practiced = selection.mode === 'practice' && opened.some(t => t.targetId === selection.targetId);
    return {
        before, after, opened, promoted,
        guildOpened: !!after.guild && before.guild !== after.guild,
        choose: !!after.practice && (!after.introduced || promoted || practiced || !before.practice),
        hp: Math.max(0, after.hp - before.hp), attack: Math.max(0, after.attack - before.attack),
    };
}
export type ActivityResult = ReturnType<typeof activityResult>;
