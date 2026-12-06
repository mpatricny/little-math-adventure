import { describe, expect, it } from 'vitest';
import type { VictoryData } from '../../scenes/VictoryScene';
import type { MathStats, PlayerState, ProblemForm } from '../../types';
import { arenaAnnouncement, mathoriaProgressAdvice, practiceGoalVoice, rewardSummary, rewardVoice, victoryReceipt } from '../MathoriaFeedback';
import { accuracyRequirement, speedRequirement } from '../CatacombRequirements';
import { guildCatacombEntrance } from '../GuildOffers';
import { MasteryMigration } from '../MasteryMigration';
import { ProblemDatabase } from '../ProblemDatabase';
import { createEncounterCatalog } from '../EncounterCatalog';
import encounters from '../../../public/assets/data/encounters.json';
import enemies from '../../../public/assets/data/enemies.json';
import type { EnemyDefinition } from '../../types';
import type { LearningProfileSnapshot } from '../LearningProfileView';

const crystal = { id: 'reward', tier: 'shard', value: 1, locked: false, createdAt: 0 } as const;
const receiptData = (): VictoryData => ({ returnScene: 'ArenaScene', returnData: {}, goldReward: 2, arenaMana: 3,
    crystalDrops: [crystal, { ...crystal, id: 'second' }], crystalLabels: [], crystalOverflow: false,
    isFirstDefeat: true, isPerfectDefeat: true, wasPerfectBefore: false });
function profile(count = 0, state = 'mastery', time = 1800): LearningProfileSnapshot {
    const data = MasteryMigration.migrateFromLevel(1, { problemStats: {} } as MathStats);
    data.subAtoms.A1.state = state as any; data.problemRecords = {};
    const keys = (['result_unknown', 'missing_part'] as ProblemForm[]).flatMap(form => ProblemDatabase.getInstance().getProblemsForForm('A1', form).slice(0, 8));
    for (let i = 0; i < count; i++) {
        const p = keys[i % keys.length];
        const r = data.problemRecords[p.key] ??= { problemKey: p.key, subAtomId: 'A1', form: p.form, attempts: [] };
        r.attempts.push({ correct: true, responseTimeMs: time, timestamp: Date.UTC(2026, 10, 19 + Math.floor(i / 20), 12, i % 20), context: 'battle', sequenceIndex: i + 1 });
    }
    return { slotIndex: 0, player: { unlockedPets: [], ownedPets: [] } as unknown as PlayerState,
        stats: { masteryData: data } as LearningProfileSnapshot['stats'] };
}
const measured = { mana: 1, improved: true, independentAnswers: 6, targetId: 'A1' as const, measuredAnswers: 6, accuracy: 1, improvement: .2 };
describe('Mathoria result truthfulness', () => {
    it('announces the actual production roster for every wave and mode', () => {
        const catalog = createEncounterCatalog(encounters, { core: enemies as EnemyDefinition[] });
        for (const mode of ['solo', 'coop'] as const) for (let wave = 0; wave < 5; wave++) {
            const roster = catalog.resolveArenaWave({ arenaLevel: 1, waveIndex: wave, mode }).enemies;
            const ids = arenaAnnouncement(wave, roster);
            expect(ids[0]).toBe('vo.mathoria.round.' + (wave + 1));
            expect(ids[1]).toBe('vo.mathoria.foe.' + (roster.length >= 3 ? 'three' : roster.length === 1 ? roster[0].id === 'slime_green' ? 'slime' : 'demon'
                : roster.every(e => e.id === 'slime_green') ? 'slimes' : roster.every(e => e.id === 'purple_demon') ? 'demons' : 'mixed'));
        }
        expect(arenaAnnouncement(4, [{ id: 'pink_beast' }], true)).toEqual([]);
        expect(arenaAnnouncement(0, [{ id: 'pink_beast' }])[1]).toBe('vo.mathoria.foe.beast');
        expect(arenaAnnouncement(0, [{ id: 'leafy' }])[1]).toBe('vo.mathoria.foe.leaf');
        expect(arenaAnnouncement(0, [{ id: 'unknown' }, { id: 'unknown' }])[1]).toBe('vo.mathoria.foe.two');
    });
    it('uses exact credited coins, both mana sources, and separate crystal values', () => {
        const data = receiptData(); data.practiceReward = measured;
        expect(victoryReceipt(data, 0)).toMatchObject({ coins: 2, mana: 4, crystals: [{ value: 1 }, { value: 1 }] });
        expect(rewardVoice(victoryReceipt(data, 0))).toBe('vo.mathoria.reward.coins-mana-crystals');
        expect(rewardSummary(data, 0)).toBe('+2 měďáky   ⚡ +4   💎 1   💎 1');
    });
    it('never calls overflow an accepted crystal and supports repeat-only coins', () => {
        const data = receiptData(); data.crystalDrops = []; data.arenaMana = 0; data.crystalOverflow = true;
        expect(rewardVoice(victoryReceipt(data, 0))).toBe('vo.mathoria.reward.coins');
        expect(rewardSummary(data, 0)).toContain('💎 ↓');
        for (const [amount, unit] of [[1, 'měďák'], [3, 'měďáky'], [10, 'měďáků']] as const) {
            data.goldReward = amount; expect(rewardSummary(data, 0)).toContain('+' + amount + ' ' + unit);
        }
    });
    it('separates current A/B receipts and presents legacy shared amounts once', () => {
        const data: VictoryData = { ...receiptData(), coopMode: true, goldRewardA: 2, goldRewardB: 10, ownerSlots: [6, 2] };
        data.practiceRewardA = measured; data.practiceRewardB = { ...measured, mana: 0 };
        data.personalLoot = [{ ...data }, { crystalDrops: [], crystalLabels: [], crystalOverflow: true, arenaMana: 1 }];
        expect(victoryReceipt(data, 0)).toMatchObject({ coins: 2, mana: 4, shared: false, ownerSlot: 6 });
        expect(victoryReceipt(data, 1)).toMatchObject({ coins: 10, mana: 1, crystals: [], overflow: true, ownerSlot: 2 });
        delete data.personalLoot;
        expect(victoryReceipt(data, 0)).toMatchObject({ coins: 12, mana: 4, shared: true });
        delete data.goldRewardA;
        delete data.goldRewardB;
        expect(victoryReceipt(data, 0)).toMatchObject({ coins: data.goldReward, shared: true });
        expect(victoryReceipt(data, 0).ownerSlot).toBeUndefined();
    });
    it('speaks only the measured missing skill or an actually available trial', () => {
        const fast = speedRequirement(3100, 5000);
        const slow = speedRequirement(6300, 5000);
        const accurate = accuracyRequirement(17, 20, .85);
        const inaccurate = accuracyRequirement(12, 20, .85);
        const goal = { completed: false, prerequisiteMet: true, ready: false, speed: slow, accuracy: accurate };
        expect(practiceGoalVoice(goal)).toBe('vo.practice.goal.speed');
        expect(practiceGoalVoice({ ...goal, speed: fast, accuracy: inaccurate })).toBe('vo.practice.goal.accuracy');
        expect(practiceGoalVoice({ ...goal, accuracy: inaccurate })).toBe('vo.practice.goal.both');
        expect(practiceGoalVoice({ ...goal, speed: fast, ready: true })).toBe('vo.practice.goal.ready');
        expect(practiceGoalVoice({ ...goal, prerequisiteMet: false })).toBeUndefined();
        expect(practiceGoalVoice({ ...goal, completed: true })).toBeUndefined();
        expect(practiceGoalVoice({ ...goal, speed: speedRequirement(null, 5000) })).toBeUndefined();
    });
    it('uses actual door readiness, rescue ownership, lesson and rune prerequisites', () => {
        const a = profile(40, 'secure');
        a.stats.masteryData.subAtoms.A1.successfulSolves = 40;
        expect(mathoriaProgressAdvice(a, measured, [], false)?.kind).toBe('rescue');
        a.player.unlockedPets = ['catacomb_creature_A'];
        expect(mathoriaProgressAdvice(a, measured, [], false)?.kind).toBe('fox');
        const rune = profile(40);
        expect(mathoriaProgressAdvice(rune, measured, [], false)?.kind).toBe('rune');
        rune.player.unlockedPets = ['catacomb_creature_A']; rune.player.catacombFoxBonus = 1;
        expect(mathoriaProgressAdvice(rune, measured, [], false)?.kind).toBe('fox');
    });
    it('keeps advice focused on practice when speed is already met but another requirement remains', () => {
        const a = profile(34);
        for (const record of Object.values(a.stats.masteryData.problemRecords)) {
            for (const attempt of record.attempts) if (attempt.sequenceIndex > 29) attempt.correct = false;
        }
        const before = JSON.stringify(a);
        expect(mathoriaProgressAdvice(a, measured, [], false)?.kind).toBe('practice');
        expect(JSON.stringify(a)).toBe(before);
        a.stats.masteryData.selectedStartBand = 'B';
        expect(mathoriaProgressAdvice(a, measured, [], false)?.kind).toBe('practice');
        a.stats.masteryData.selectedStartBand = 'A';
        a.stats.masteryData.subAtoms.A1.state = 'training';
        expect(mathoriaProgressAdvice(a, measured, [], false)?.kind).toBe('practice');
        expect(mathoriaProgressAdvice(a, { ...measured, improved: false }, [], false)?.kind).toBe('practice');
        expect(mathoriaProgressAdvice(a, { ...measured, improved: undefined, independentAnswers: 0 }, [], false)).toBeUndefined();
        expect(mathoriaProgressAdvice(a, undefined, [], false)).toBeUndefined();
    });
    it('advertises the one actual co-op door only to its owner, including cross-player lesson priority', () => {
        const a = profile(40), b = profile(); b.slotIndex = 1;
        b.player.unlockedPets = ['catacomb_creature_A']; b.player.catacombFoxBonus = 1;
        const entrance = guildCatacombEntrance([a, b]) ?? null;
        expect(entrance).toMatchObject({ slotIndex: 1, key: 'lesson:shield' });
        expect(mathoriaProgressAdvice(a, measured, [], true, entrance)?.kind).toBe('faster');
        expect(mathoriaProgressAdvice(b, measured, [], true, entrance)?.kind).toBe('fox');
        b.player.catacombFoxBonus = 0; b.stats.masteryData = structuredClone(a.stats.masteryData);
        const trials = guildCatacombEntrance([a, b]) ?? null;
        expect(trials).toMatchObject({ slotIndex: 0, key: 'trial:A1:grandmaster' });
        expect(mathoriaProgressAdvice(a, measured, [], true, trials)?.kind).toBe('rune');
        expect(mathoriaProgressAdvice(b, { ...measured, improved: false }, [], true, trials)?.kind).toBe('practice');
    });
    it('offers guild exams only in the mode where the board really advertises them', () => {
        const a = profile(), exams = [{ type: 'sub_atom' as const, targetId: 'A1' as const, label: 'Zkouška' }];
        expect(mathoriaProgressAdvice(a, undefined, exams, false)?.kind).toBe('exam');
        expect(mathoriaProgressAdvice(a, undefined, exams, true)).toBeUndefined();
    });
});
