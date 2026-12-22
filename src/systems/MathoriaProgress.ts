import catalog from '../../public/assets/data/puzzles/ritual-sites.json';
import type { PlayerState } from '../types';
import type { BookPhase, BookStage, NumberWebRound } from './puzzles/NumberWebSession';

export const POTION_COPPER = 5;

export interface MathoriaProgress {
    version: 1;
    /** Append in activation order. A site, not a puzzle seed, is the unit of world progress. */
    completed: { siteId: string; roundId: string }[];
    /** Only for a pre-ritual save which has actually been to the forest. */
    legacyForest?: true;
    lessons: number;
    school?: Partial<Record<BookStage, BookPhase | 'passed'>>;
    recentWebs: string[];
    lesson?: NumberWebRound;
    ritual?: NumberWebRound;
    /** Independent solo / party drafts per site, without the large curriculum lookup arrays. */
    paused?: Record<string, NumberWebRound>;
}

export function newMathoriaProgress(): MathoriaProgress {
    return { version: 1, completed: [], lessons: 0, recentWebs: [] };
}

// Owner IDs cannot contain '/'. Reversing the UI's profile order does not
// change the group, or the turn order saved inside the draft.
export function ritualDraftKey(siteId: string, ownerIds: string[]): string {
    return [siteId, ...ownerIds.slice().sort()].join('/');
}

const siteIds = catalog.sites.map((s) => s.id);
export function allRitualsComplete(progress: MathoriaProgress): boolean {
    return siteIds.length > 0 && siteIds.every((id) => progress.completed.some((c) => c.siteId === id));
}

export function canVisitForest(player: PlayerState): boolean {
    const progress = player.mathoriaRituals;
    return !!progress && (progress.legacyForest === true || allRitualsComplete(progress));
}

/** The village and the expedition screen use the same intact map. Two partial
 * maps never combine into a permanent unlock for either hero. */
export function forestRoute(player: PlayerState, partner?: PlayerState) {
    const heroes = partner ? [player, partner] : [player];
    const complete = heroes.some((p) => p.mathoriaRituals && allRitualsComplete(p.mathoriaRituals));
    const legacy = !complete && heroes.some((p) => p.mathoriaRituals?.legacyForest);
    const count = Math.max(
        ...heroes.map(
            (p) => siteIds.filter((id) => p.mathoriaRituals?.completed.some((c) => c.siteId === id)).length,
        ),
    );
    return { open: complete || legacy, count, total: siteIds.length, legacy };
}

/** The old unvisited arrow appeared on winning arena 2. That alone is not evidence of travel. */
function alreadyVisitedForest(player: PlayerState): boolean {
    const story = player.storyProgress;
    return !!(
        player.townProgress?.visitedBuildings?.includes('forest-exit') ||
        player.suspendedForestJourney?.journeyId === 'verdant_forest' ||
        Object.values(player.forestCamps ?? {}).some(run => run.journeyId === 'verdant_forest') ||
        story?.hasDefeatedVerdantGuardian ||
        story?.hasClaimedForestCrystal ||
        story?.hasInstalledForestCrystal ||
        story?.hasUnlockedSilverpond ||
        player.defeatedBosses?.includes('verdant_guardian') ||
        player.unlockedPets?.some((id) => /^(forest_wolf|verdant_guardian)(_defeated)?$/.test(id))
    );
}

export function migrateMathoriaProgress(player: PlayerState): void {
    const previous = player.mathoriaRituals;
    const progress = previous?.version === 1 ? previous : newMathoriaProgress();
    if (!previous && alreadyVisitedForest(player)) progress.legacyForest = true;
    const seen = new Set<string>();
    progress.completed = (Array.isArray(progress.completed) ? progress.completed : []).filter((c) => {
        if (!c || !siteIds.includes(c.siteId) || seen.has(c.siteId) || typeof c.roundId !== 'string' || !c.roundId)
            return false;
        seen.add(c.siteId);
        return true;
    });
    if (!Number.isSafeInteger(progress.lessons) || progress.lessons < 0) progress.lessons = 0;
    if (!Array.isArray(progress.recentWebs)) progress.recentWebs = [];
    if (progress.paused) {
        const paused: Record<string, NumberWebRound> = {};
        for (const [key, draft] of Object.entries(progress.paused)) {
            if (!draft?.owners || draft.rewarded || !siteIds.includes(draft.siteId) || seen.has(draft.siteId)) continue;
            const group = ritualDraftKey(draft.siteId, Object.keys(draft.owners));
            // Before the three-round format, paused drafts were keyed by site alone.
            if (key === draft.siteId || key === group) paused[group] = draft;
        }
        progress.paused = paused;
    }
    player.mathoriaRituals = progress;
    syncForestExit(player);
}

/** Keep stale badges from holding back the next building reveal. No story rewards here. */
export function syncForestExit(player: PlayerState): void {
    const town = player.townProgress;
    if (!town || canVisitForest(player)) return;
    for (const key of ['unlockedBuildings', 'revealedBuildings', 'visitedBuildings'] as const) {
        if (town[key]?.includes('forest-exit')) town[key] = town[key].filter((id) => id !== 'forest-exit');
    }
}
