import type { ActivityResult } from '../../systems/ActivityProgress';
import { CATACOMB_STAGE_LABELS, type CatacombStageProgress } from '../../systems/CatacombProgress';
import { accuracyPercent, clockSeconds, previousTrial } from './PathSpeech';
import type { PracticeRequirement } from '../../systems/CatacombRequirements';
import type { PracticeVictoryResult } from '../../systems/PersonalBattleBonuses';
import { getExamPresentation } from '../ExamPresentation';
import { example } from './PathChoice';
import { type Box, PathSurface } from './PathSurface';

export function metric(surface: PathSurface, box: Box, goal: PracticeRequirement, previous?: PracticeRequirement,
    exampleProblem?: ReturnType<typeof getExamPresentation>['clockExample']) {
    const speed = goal.id === 'speed';
    const format = (v: number | null) => {
        if (v === null) return '–';
        if (!speed) return accuracyPercent(v) + ' %';
        const seconds = clockSeconds(v, exampleProblem);
        return seconds == null ? '–' : seconds.toLocaleString('cs-CZ') + ' s';
    };
    const { x, y, width: w, height: h } = box;
    const complete = goal.met;
    const has = previous?.value != null;
    const label = { x, y: y - h * .22, width: w * .44, height: h * .53 };
    if (has) {
        surface.text({ ...label, x: x - w * .264 }, format(previous.value), 25, '#c2d4eb');
        surface.text({ ...label, width: w * .12 }, '→', 32, '#ffdc73');
    }
    const name = speed ? 'pathSpeed' : 'pathAccuracy';
    surface.text({ ...label, x: has ? x + w * .264 : x }, format(goal.value), 31, complete ? '#91ffcf' : '#ffe59c')
        .setName(name + 'Value');
    const cx = x - w * .48, cy = y + h * .21, span = w * .56;
    const bar = surface.scene.add.graphics().setName(name + 'Track').setData({ ...goal });
    bar.fillStyle(0x132d4c).fillRoundedRect(cx, cy, span, 14, 7);
    if (goal.progress > 0) {
        const length = span * Math.min(1, goal.progress);
        bar.fillStyle(complete ? 0x49d5aa : 0xf6b33d).fillRoundedRect(cx, cy, length, 14, Math.min(7, length * .5));
        bar.fillStyle(0xffffff, .52).fillRoundedRect(cx + 2, cy + 2, Math.max(0, length - 4), 4, 2);
    }
    bar.lineStyle(1.6, 0xd7b276).strokeRoundedRect(cx, cy, span, 14, 7);
    if (has && previous.progress !== goal.progress) {
        const px = cx + previous.progress * span;
        bar.lineStyle(2, 0xffffff).lineBetween(px, cy - 3, px, cy + 17);
    }
    bar.lineStyle(2, complete ? 0x81ffc2 : 0xf6c776).strokeCircle(x + .445 * w, cy + 7, 12);
    surface.root.add(bar);
    surface.text({ x: x + .24 * w, y: cy + 7, width: w * .26, height: 29 }, format(goal.target), 20)
        .setName(name + 'Goal');
    if (complete) surface.text({ x: x + .445 * w, y: cy + 6, width: 23, height: 26 }, '✓', 21, '#aeffdb');
}

export function practiceMetrics(panel: PathSurface, current: CatacombStageProgress, previous?: CatacombStageProgress) {
    const exampleProblem = getExamPresentation(current.readiness.targetId).clockExample;
    panel.text(panel.host('Stage'), CATACOMB_STAGE_LABELS[current.stage], 23, '#ffde8d', true);
    metric(panel, panel.host('Clock'), current.readiness.speed, previous?.readiness.speed, exampleProblem);
    metric(panel, panel.host('Target'), current.readiness.accuracy, previous?.readiness.accuracy);
}

export function personalCard(panel: PathSurface, kind: 'practice' | 'progress' | 'level', result: ActivityResult,
    reward?: PracticeVictoryResult) {
    const { before, after, opened, guildOpened } = result;
    const fox = opened.length > 0;
    const journey = reward?.journey;
    const top = panel.host('Example');
    const title = (s: string) => panel.text(panel.host('Title'), s, 37, '#ffe49e', true);
    if (kind === 'level') {
        title('Nová úroveň');
        panel.text(panel.host('Rank'), before.level + ' → ' + after.level, 68, '#ffdc76');
        const changes = [result.hp && '♥ +' + result.hp, result.attack && '⚔ +' + result.attack].filter(Boolean);
        const gains = panel.host('Gains');
        if (changes.length) {
            changes.forEach((value,i) => {
                const hp = !!result.hp && i === 0;
                const x = gains.x + (i - (changes.length - 1) / 2) * gains.width / 2;
                const symbol = panel.text({ ...gains, x: x - 41, width: 60 }, hp ? '♥' : '⚔', hp ? 51 : 45, hp ? '#f74938' : '#cce7ff');
                symbol.setStroke(hp ? '#ffe19f' : '#845129', 2);
                panel.text({ ...gains, x: x + 24, width: 84 }, String(value).slice(2), 34);
            });
        }
        panel.text(panel.host('Next'), example(after.progress?.targetId), 44);
        return '05-uroven';
    }
    const target = kind === 'practice' ? journey?.targetId : after.progress?.targetId ?? before.progress?.targetId;
    if (target) panel.text(top, example(target), target === 'comparison_symbols' ? 50 : 36);
    if (fox && after.trials.length > 1) {
        const h = panel.host('Badge');
        panel.root.add(panel.scene.add.circle(h.x, h.y, 26, 0x102741).setStrokeStyle(3, 0xffc15c));
        panel.text(h, String(after.trials.length), 32);
    }
    if (kind === 'practice' && journey) {
        title('Trénink');
        practiceMetrics(panel, journey.after.milestone, previousTrial(journey));
        return fox ? '01-liska' : '02-trenink';
    }
    const prev = before.progress, now = after.progress;
    const start = prev && now && prev.targetId === now.targetId ? prev.percentage : undefined;
    const value = guildOpened ? 100 : now?.percentage;
    const change = value === undefined ? '✓' : (start !== undefined && start !== value ? start + ' % → ' : '') + value + ' %';
    if (fox) {
        title(guildOpened ? 'Dvě zkoušky' : 'Liščí zkouška');
        panel.text(panel.host('BothGuild'), change, 30, guildOpened ? '#8fffd0' : '#a9efff');
        panel.text(panel.host('BothFox'), 'Pro lišku  ✓', 29, '#8fffd0', true);
        return guildOpened ? '08-oboje' : '08-jen-liska';
    }
    const ready = !!after.guild;
    title(ready ? 'Zkouška v cechu' : 'Cesta do cechu');
    if (target) panel.text(panel.host('Skill'), getExamPresentation(target).title, 24, '#ffe39e', true);
    panel.text(panel.host('Percent'), change, 43, ready ? '#8fffd0' : '#a9efff');
    return ready ? '07-cech-otevreny' : '06-cesta-k-cechu';
}
