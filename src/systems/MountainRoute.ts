import type { PlayerState } from '../types';

/** Persistent party keys predate automatic resume. The order also fixes the
 * owners of turns, equipment, puzzle attempts and the two offline queues. */
export function mountainScope(ids: string[]): string {
    return 'party.' + ids.map(id => id.length + '-' + id).join('.');
}

type Route = NonNullable<NonNullable<PlayerState['kamenohradVyprava']>['routes']>[string];

export function mountainCheckpoint(route?: Route) {
    if (!route || !Number.isSafeInteger(route.updated) || route.updated <= 0) return null;
    try {
        const run = JSON.parse(route.checkpoint);
        if (typeof run?.route !== 'string' || !run.data || typeof run.data !== 'object' || Array.isArray(run.data)) return null;
        // The chapter checks the precise room and fragment before loading a page.
        if (!/^(Odpluti|Cesta|Vystup|Most-v3|Scenar)\.html([?#]|$)/.test(run.route)) return null;
        return { ...run, savedAt: route.updated };
    } catch { return null; }
}

/** Resolve only this party. An explicit trip back to the ship leaves the
 * checkpoint available for the next departure but stops automatic entry. */
export function mountainParty(first: PlayerState, second?: PlayerState) {
    const a = first.gameplayProfileId, b = second?.gameplayProfileId;
    if (!a || (second && (!b || b === a))) return null;
    let owner = first;
    let route = first.kamenohradVyprava?.routes?.[mountainScope(b ? [a, b] : [a])];
    if (!route && second && b) {
        owner = second;
        route = second.kamenohradVyprava?.routes?.[mountainScope([b, a])];
    }
    if (owner.storyProgress?.hasCompletedIntro === false || owner.underwaterProgress?.active ||
        !owner.underwaterProgress?.depthCrystalInstalled || !route || !mountainCheckpoint(route)) return null;
    return { reverse: owner !== first, resume: !route.atShip };
}
