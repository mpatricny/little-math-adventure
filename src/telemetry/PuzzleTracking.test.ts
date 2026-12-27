import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ForgeProgress } from '../systems/forge/GeodeSystem';
import * as telemetry from './AnalyticsClient';
import { forgeTracking, showPuzzle, submitPuzzle, hidePuzzle } from './PuzzleTracking';

async function setup() {
    const client = new telemetry.AnalyticsClient('game', 'test');
    await client.begin({
        profileId: 'playerA', role: 'A', slot: 0, name: 'A', scene: 'PythiaWorkshopScene',
        participants: [{ profileId: 'playerA', role: 'A' }, { profileId: 'playerB', role: 'B' }],
    });
    vi.spyOn(telemetry, 'analytics').mockReturnValue(client);
    const events = vi.spyOn(client, 'emit').mockImplementation(() => {});
    return { client, calls: events.mock.calls };
}
afterEach(() => vi.restoreAllMocks());

describe('visible puzzle events', () => {
    it('keeps the active save stable across turns, rejects unrelated owners and stale callbacks', async () => {
        const { client, calls } = await setup();
        const a = {}, b = {};
        showPuzzle(a, 'ritual_web', 'playerA');
        showPuzzle(a, 'ritual_web', 'playerA');
        showPuzzle({}, 'ritual_web', 'unrelated');
        showPuzzle(b, 'ritual_web', 'playerB');
        hidePuzzle(a);
        submitPuzzle(a, true, false, true);
        submitPuzzle(b, true, false, true);
        submitPuzzle(b, true, false, true);
        hidePuzzle(b);
        expect(calls.map(([kind, , owner]) => [kind, owner])).toEqual([
            ['puzzle_started', 'playerA'], ['puzzle_closed', 'playerA'],
            ['puzzle_started', 'playerB'], ['puzzle_submitted', 'playerB'], ['puzzle_completed', 'playerB'],
        ]);
        expect(client.contextSnapshot()?.profileId).toBe('playerA');
    });

    it('counts a geode once through dragging, correction, a demonstration and a saved restart', async () => {
        const { calls } = await setup();
        const controller = new AbortController();
        const bench = forgeTracking(controller.signal, 'playerB');
        const board = { id: 'geode' } as NonNullable<ForgeProgress['work']>;
        bench.observe(undefined, false);
        bench.observe(board, false);
        bench.observe(board, false);
        bench.submitted(false);
        bench.observe(board, true);
        bench.submitted(true);
        bench.observe(board, false);
        controller.abort();
        bench.observe(board, false);
        const next = new AbortController();
        const reopened = forgeTracking(next.signal, 'playerB');
        reopened.observe(structuredClone(board), false);
        reopened.submitted(true);
        next.abort();
        expect(calls.map(([kind]) => kind)).toEqual([
            'puzzle_started', 'puzzle_submitted', 'puzzle_closed', 'puzzle_started', 'puzzle_closed',
            'puzzle_started', 'puzzle_submitted', 'puzzle_completed',
        ]);
        expect(board.analyticsId).toBeTruthy();
        expect(calls.every(([, payload, owner]) => payload.instanceId === board.analyticsId &&
            payload.family === 'geode' && owner === 'playerB')).toBe(true);
        expect(calls[1][1]).toMatchObject({ first: true, correct: false, assisted: false });
        expect(calls[6][1]).toMatchObject({ first: false, correct: true, assisted: true });
    });
});
