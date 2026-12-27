import type postgres from 'postgres';
import { puzzleActivities, summarizePuzzles, type PuzzleEvent } from './puzzles.js';

/** Call only with profiles selected by the enclosing report's ownership query.
 * The session heartbeat can belong to the other player in a co-op session. */
export async function profilePuzzles(
  tx: postgres.TransactionSql, scopes: string[], since: Date, until: number,
) {
  const events = await tx<PuzzleEvent[]>`
    WITH recent AS (
      SELECT DISTINCT browser_account_id, play_session_id FROM analytics_events
      WHERE browser_account_id IN ${tx(scopes)} AND play_session_id IS NOT NULL AND occurred_at>=${since}
    )
    SELECT e.browser_account_id,e.play_session_id,e.profile_id,e.run_id,e.kind,e.occurred_at,e.seq,e.clock_quality,e.payload
    FROM analytics_events e JOIN recent USING (browser_account_id,play_session_id)
    WHERE e.kind IN ('puzzle_started','puzzle_submitted','puzzle_completed','puzzle_closed','scene_left','play_ended','activity_window')
      AND EXISTS (SELECT 1 FROM analytics_events p WHERE p.browser_account_id=e.browser_account_id
        AND p.play_session_id=e.play_session_id AND p.kind IN ('puzzle_started','puzzle_submitted','puzzle_completed'))
      AND NOT EXISTS (SELECT 1 FROM analytics_issues i WHERE i.kind='event_collision' AND i.status='open'
        AND i.scope_id=e.browser_account_id AND i.event_key=e.event_id::text)
    ORDER BY e.occurred_at,e.run_id,e.seq`;
  const records = puzzleActivities(events, since.getTime(), until);
  return (browserId: string, profileId: string) =>
    summarizePuzzles(records.filter(r => r.scope === browserId && r.owner === profileId));
}
