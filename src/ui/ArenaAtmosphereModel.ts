/** Decorative, confirmed combat outcome. Damage is supplied by the existing combat systems. */
export type ArenaImpact = { id: string; x: number; y: number; damage: number; blocked: number };
export type ArenaImpactPose = { power: number; color: [number, number, number] };

/** One envelope for a partial block: white attack edge, then orange damage tail. */
export function arenaImpactPose(event: ArenaImpact, age: number): ArenaImpactPose {
    if (age < 0 || age > .48 || (event.damage <= 0 && event.blocked <= 0)) return { power: 0, color: [1,.42,.035] };
    const rise = Math.min(1, age / .06);
    const fall = Math.max(0, 1 - (age-.06)/.42);
    const power = age < .06 ? rise*rise*(3-2*rise) : fall*fall;
    const white = event.blocked > 0 ? (event.damage > 0 ? 1-Math.min(1,Math.max(0,(age-.09)/.18)) : 1) : 0;
    return { power, color: [1, .42+.58*white, .035+.965*white] };
}
