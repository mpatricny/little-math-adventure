import type { VictoryData } from '../../scenes/VictoryScene';
import catalog from './rescues.json';

type Roster = Pick<VictoryData, 'foes' | 'mountainRoom' | 'returnScene'>;
const groups = new Map(Object.entries(catalog.groups));
const styles: Record<number, { motion: string; rest: number }> = catalog.styles;

export function rescueStyle(id: number) {
    return styles[id];
}

/** Preserve duplicates (also in co-op). In Kamenohrad the foes lend combat
 * statistics only. Mixed groups there have their own approved order. */
export function rescueRoster({ foes, mountainRoom, returnScene }: Roster): number[] {
    if (returnScene === 'MiningBoard') return [];
    if (mountainRoom) {
        const residents = groups.get(mountainRoom);
        if (!residents) return [];
        if (residents.length === 1) return Array(foes?.length || 1).fill(residents[0]);
        return [...residents];
    }
    return (foes ?? []).flatMap(foe => groups.get(foe.id) ?? []);
}
