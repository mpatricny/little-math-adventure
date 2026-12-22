import type Phaser from 'phaser';
import type { MasteryData } from '../../types';
import type { VictoryData } from '../../scenes/VictoryScene';
import { activityResult, activitySnapshot } from '../../systems/ActivityProgress';
import { CoopSessionManager } from '../../systems/CoopSessionManager';
import { GameStateManager } from '../../systems/GameStateManager';
import { readLearningProfiles } from '../../systems/LearningProfileView';
import { practiceSpeedSnapshot, type PracticeVictoryResult } from '../../systems/PersonalBattleBonuses';
import { holdPracticeSelection, reconcilePracticeSelection } from '../../systems/PracticeProgress';
import { rememberCatacombEntries } from '../../systems/CatacombProgress';
import { SaveSystem } from '../../systems/SaveSystem';
import { PathFlow } from './PathFlow';

function tracks() {
    const coop = CoopSessionManager.getInstance();
    return (coop.isCoopActive() ? [coop.getPlayerAMasteryData(), coop.getPlayerBMasteryData()]
        : [GameStateManager.getInstance().getMasteryData()]).filter((d): d is MasteryData => !!d);
}

/** Snapshot a non-combat activity. Its native score and rewards are already
 * settled at finish time. This view cannot grant battle mana or equipment. */
export function beginActivity(scene: Phaser.Scene, tasks: 'selected' | 'arithmetic' | 'fixed' = 'selected') {
    const coop = CoopSessionManager.getInstance();
    const together = coop.isCoopActive();
    const mining = scene.scene.key === 'MiningBoard';
    const releases = tracks().map(data => {
        const fox = coop.getFoxProgressForMastery(data);
        rememberCatacombEntries(data, fox);
        return holdPracticeSelection(data, reconcilePracticeSelection(data, fox));
    });
    function release() {
        releases.splice(0).forEach(f => f());
        scene.events.off('shutdown', release);
    }
    scene.events.once('shutdown', release);
    const before = readLearningProfiles().map(p => {
        const state = activitySnapshot(p, together);
        // A guild exam or bell puzzle is prescribed. It cannot provide a
        // practice report for an unrelated module selected before entering.
        if (tasks === 'fixed' || (tasks === 'arithmetic' && state.selection.mode === 'practice'
            && state.selection.targetId === 'comparison_symbols')) {
            state.selection = { mode: 'progress' };
        }
        const start = state.selection.mode === 'practice'
            ? practiceSpeedSnapshot(p.stats.masteryData, p.player, state.selection.targetId) : undefined;
        return { state, start, attempts: p.stats.masteryData.globalSolveSequence };
    });
    let finished = false;
    return (finish: () => void, milestoneOnly = false) => {
        if (finished) return;
        finished = true;
        release();
        for (const data of tracks()) {
            const fox = coop.getFoxProgressForMastery(data);
            rememberCatacombEntries(data, fox);
            reconcilePracticeSelection(data, fox);
        }
        if (together) coop.persistMasteryProgress();
        else GameStateManager.getInstance().save();
        const profiles = readLearningProfiles();
        const players = profiles.map(p => SaveSystem.getProfileIdentity(p.player, p.slotIndex));
        if (profiles.length !== before.length || !players.length || profiles.some((p, i) => p.slotIndex !== before[i].state.slot)) {
            finish(); return;
        }
        const learningResults = profiles.map((p, i) => activityResult(before[i].state, activitySnapshot(p, together)));
        if (!learningResults.some((result, i) => result.promoted || result.guildOpened || result.opened.length
            || (!milestoneOnly && profiles[i].stats.masteryData.globalSolveSequence > before[i].attempts))) {
            finish(); return;
        }
        const rewards = profiles.map((p,i): PracticeVictoryResult | undefined => {
            const { state, start } = before[i];
            if (state.selection.mode !== 'practice' || !start) return;
            const targetId = state.selection.targetId;
            return { mana: 0, targetId, improvement: null, accuracy: 0, measuredAnswers: 0,
                journey: { targetId, before: start, after: practiceSpeedSnapshot(p.stats.masteryData, p.player, targetId) } };
        });
        const data: VictoryData = {
            returnScene: scene.scene.key, returnData: {}, goldReward: 0, crystalDrops: [], crystalLabels: [],
            battleBackground: mining ? 'path-mine-gallery' : undefined,
            isFirstDefeat: false, isPerfectDefeat: false, wasPerfectBefore: false,
            crystalOverflow: false, players: [players[0], players[1]], ownerSlots: [profiles[0].slotIndex, profiles[1]?.slotIndex],
            coopMode: together, learningResults, practiceReward: rewards[0], practiceRewardA: rewards[0], practiceRewardB: rewards[1],
        };
        new PathFlow(scene, data, { heading: '', place: '' }, { shared: mining && !milestoneOnly, finish });
    };
}
