import type { VictoryData } from '../../scenes/VictoryScene';
import type { ActivityResult } from '../../systems/ActivityProgress';
import type { CatacombStageProgress, FoxSpeedStage } from '../../systems/CatacombProgress';
import type { CatacombEntryReadiness } from '../../systems/CatacombRequirements';
import { catacombTimeForProblem } from '../../systems/CatacombTiming';
import type { PracticeVictoryResult } from '../../systems/PersonalBattleBonuses';
import type { CatacombRewardView } from '../CatacombTrialUI';
import { getExamPresentation } from '../ExamPresentation';

export type PathVoice = Extract<keyof typeof import('../../../public/assets/data/audio.json')['assets'], `vo.paths.${string}`>;
type Journey = PracticeVictoryResult['journey'];

export function clockSeconds(value: number | null, example?: ReturnType<typeof getExamPresentation>['clockExample']) {
    const ms = example ? catacombTimeForProblem(value, example) : value;
    return ms == null ? null : Math.ceil(ms / 100) / 10;
}
export const accuracyPercent = (value: number) => Math.floor(100 * value + 1e-8);

/** Never compare two different trial difficulties, even in a restored result. */
export function previousTrial(journey: NonNullable<Journey>): CatacombStageProgress | undefined {
    const before = journey.before?.milestone, after = journey.after.milestone;
    return before?.stage === after.stage && before.readiness.targetId === after.readiness.targetId ? before : undefined;
}

export function hallCue(goal: CatacombEntryReadiness | undefined, together: boolean, finished = false): PathVoice {
    if (finished) return 'vo.paths.hall.rest';
    if (!goal?.prerequisiteMet) return together || (goal && goal.prerequisite.id !== 'exam')
        ? 'vo.paths.hall.continue' : 'vo.paths.hall.first';
    if (goal.ready) return 'vo.paths.hall.enter';
    if (goal.speed.value == null || goal.accuracy.value == null) return 'vo.paths.practice.first';
    if (goal.speed.met) return 'vo.paths.practice.aim';
    if (goal.accuracy.met) return 'vo.paths.practice.speed';
    return 'vo.paths.practice.both';
}

/** The "almost there" wording has no effect on admission. Use the same
 * sample and required count as the door, including short history windows. */
function closeToDoor({ speed, accuracy }: CatacombEntryReadiness) {
    const { count } = accuracy;
    return speed.value != null && speed.value <= speed.target * 1.1
        && (accuracy.met || !!count && count.required - count.actual <= 1);
}

export function practiceCue(journey: Journey, together: boolean): PathVoice {
    if (!journey) return 'vo.paths.route.steady';
    const current = journey.after.milestone.readiness;
    if (current.completed) return 'vo.paths.route.steady';
    const prev = previousTrial(journey)?.readiness;
    const { speed, accuracy } = current;
    if (!prev || current.ready || !current.prerequisiteMet || speed.value == null || accuracy.value == null) {
        return hallCue(current, together);
    }
    if (!prev.speed.met && speed.met) return 'vo.paths.practice.fast';
    if (!prev.accuracy.met && accuracy.met) return 'vo.paths.practice.precise';

    // Praise only a change the child can see on this card.
    const example = getExamPresentation(current.targetId).clockExample;
    const oldSeconds = clockSeconds(prev.speed.value, example), seconds = clockSeconds(speed.value, example);
    const faster = seconds != null && oldSeconds != null && seconds < oldSeconds;
    const cleaner = prev.accuracy.value != null && accuracyPercent(accuracy.value) > accuracyPercent(prev.accuracy.value);
    const near = closeToDoor(current);
    if (faster && cleaner) return near ? 'vo.paths.practice.near' : 'vo.paths.practice.improved';
    if (faster && !speed.met) {
        if (!accuracy.met) return 'vo.paths.practice.faster';
        return near ? 'vo.paths.practice.nearly-fast' : 'vo.paths.practice.faster-again';
    }
    if (cleaner && !accuracy.met) {
        if (!speed.met) return 'vo.paths.practice.cleaner';
        return near ? 'vo.paths.practice.nearly-precise' : 'vo.paths.practice.cleaner-again';
    }
    return hallCue(current, together);
}

export function resultCues(kind: 'practice' | 'progress' | 'level', result: ActivityResult,
    journey: Journey, together: boolean): PathVoice[] {
    const { before, after, hp, attack, opened, guildOpened } = result;
    if (kind === 'level') {
        const line = hp && attack ? 'vo.paths.level.both' : hp ? 'vo.paths.level.health'
            : attack ? 'vo.paths.level.attack' : 'vo.paths.level.up';
        return after.progress && after.progress.targetId !== before.progress?.targetId
            ? [line, 'vo.paths.level.next'] : [line];
    }
    const guild = !together && guildOpened;
    const now = after.progress, old = before.progress;
    const near = !together && now && now.percentage >= 80 && now.percentage < 100;
    if (opened.length) {
        if (guild) return ['vo.paths.route.both'];
        if (opened.length > 1) return ['vo.paths.fox.several'];
        if (kind === 'progress' && near) return ['vo.paths.route.fox-near'];
        return [kind === 'practice' && !together ? 'vo.paths.fox.door' : 'vo.paths.fox.open'];
    }
    if (kind === 'practice') {
        const cue = practiceCue(journey, together);
        return guild ? [cue, 'vo.paths.route.guild'] : [cue];
    }
    if (guild) return ['vo.paths.route.guild'];
    if (after.guild) return []; // The same available exam is still on the card.
    if (old && now && old.targetId === now.targetId && now.percentage > old.percentage) {
        if (together) return ['vo.paths.route.coop'];
        return [near ? 'vo.paths.route.near' : 'vo.paths.route.closer'];
    }
    return ['vo.paths.route.steady'];
}

export function victoryCue(art: string, data: Pick<VictoryData, 'arenaCompleted' | 'arenaWave' | 'foes'>): PathVoice {
    if (data.arenaCompleted) return 'vo.paths.win.final';
    switch (art) {
        case '10b-les': return 'vo.paths.win.forest';
        case '10c-pod-hladinou': return 'vo.paths.win.water';
        case '10d-kamenohrad': return 'vo.paths.win.mountain';
        case '10e-tezba': return 'vo.paths.win.mine';
        case '10f-most': return data.foes?.some(f => f.id === 'giant_mushroom')
            ? 'vo.paths.win.bridge' : 'vo.paths.win.forest';
        case '10g-lod': return data.foes?.some(f => f.id === 'slime_tutorial')
            ? 'vo.paths.win.ship' : 'vo.paths.route.steady';
        case '10h-vodni-arena': return 'vo.paths.win.water-arena';
        default: return data.arenaWave !== undefined ? 'vo.paths.win.arena' : 'vo.paths.route.steady';
    }
}

export function trialCue(passed: boolean, reward: CatacombRewardView | null, stage?: FoxSpeedStage): PathVoice | undefined {
    if (!passed) return 'vo.paths.trial.lost';
    if (!reward) return 'vo.paths.trial.unsaved';
    if (reward.kind === 'rescue') return; // The hero and the fox have their own first meeting.
    if (stage === 'legend') return 'vo.paths.trial.legend';
    if (reward.after <= reward.before) return 'vo.paths.trial.saved';
    return reward.kind === 'ability' ? 'vo.paths.trial.point' : 'vo.paths.trial.attack';
}
