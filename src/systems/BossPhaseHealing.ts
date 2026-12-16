/** Phase recovery is personal, even when the other player ended the phase. */
export function phaseHealth(hp: number, maximum: number, percent: number): number {
    if (hp <= 0 || hp >= maximum || percent <= 0) return hp;
    return Math.min(maximum, hp + Math.floor(maximum * percent / 100));
}
