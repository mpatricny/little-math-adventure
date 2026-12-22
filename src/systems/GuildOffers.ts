import type { PracticeTargetId } from '../types';
import type { MasterySystem } from './MasterySystem';
import type { LearningProfileSnapshot } from './LearningProfileView';
import { trainingHistory } from './TrainingTiming';
import { catacombProgress } from './CatacombProgress';
import { getFoxLessonProgress } from './FoxLessons';
import { visibleCatacombTargets } from './PracticeProgress';

type Exam = ReturnType<MasterySystem['getAvailableExams']>[number];
export type GuildOffer = { slotIndex: number; key: string; target?: PracticeTargetId };

export function guildBoardExam(exams: readonly Exam[], coop: boolean): Exam | undefined {
    if (coop) return;
    return exams.find(exam => exam.type !== 'fluency_challenge' && exam.type !== 'mastery_challenge');
}

/** The door opens one specific player's lesson or module. Only that offer is advertised outside. */
export function guildCatacombEntrance(profiles: readonly LearningProfileSnapshot[]): GuildOffer | undefined {
    for (const { slotIndex, stats, player } of profiles) {
        const lesson = getFoxLessonProgress(player, stats.masteryData);
        if (lesson.ready) return { slotIndex, key: `lesson:${lesson.next}` };
    }
    for (const { slotIndex, stats, player } of profiles) {
        const history = trainingHistory(stats.masteryData);
        for (const target of visibleCatacombTargets(stats.masteryData, player)) {
            const stage = catacombProgress(stats.masteryData, player, target, history).find(progress => progress.ready);
            if (stage) return { slotIndex, target, key: `trial:${target}:${stage.stage}` };
        }
    }
    return undefined;
}
