import type { VictoryData } from '../../scenes/VictoryScene';
import { rescueArt } from './RescueArt';
import { rescueStyle } from './RescueRoster';
import { loadMaterial, type Guest } from './PathSurface';

export function sharedArt(data: VictoryData): string {
    if (data.returnScene === 'MiningBoard') return '10e-tezba';
    if (data.mountainRoom) return '10d-kamenohrad';
    if (data.arenaWave !== undefined) return data.arenaCity === 'silverpond' ? '10h-vodni-arena' : '11-spolu';
    if (data.returnScene === 'ForestRiddleScene' || data.returnData?.roomId === 'forest_riddle') return '10f-most';
    if (data.returnScene === 'CrashSiteScene' || data.foes?.some(f => f.id === 'slime_tutorial')) return '10g-lod';
    if (data.returnScene === 'UnderwaterRoomScene' || data.foes?.some(f => f.id.startsWith('silverpond_'))) return '10c-pod-hladinou';
    if (data.returnScene.includes('Mountain')) return '10d-kamenohrad';
    if (data.returnScene.startsWith('Forest') || data.foes?.some(f => f.id === 'forest_wolf')) return '10b-les';
    return '11-spolu';
}

const originals: Record<string, string> = {
    '11-spolu': 'slime_green', '10b-les': 'forest_wolf', '10c-pod-hladinou': 'silverpond_bubble_crab',
    '10d-kamenohrad': 'fireGuard', '10f-most': 'giant_mushroom', '10g-lod': 'slime_tutorial',
    '10h-vodni-arena': 'silverpond_mill_turtle',
};
export function approvedPlate(data: VictoryData, art: string) {
    if (data.mountainRoom) return data.mountainRoom === 'M04';
    return data.foes?.length === 1 && data.foes[0].id === originals[art];
}

// One decoded pose pair per distinct creature. Do not retain an entire
// chapter of decoded images on tablets. A failed download can be retried.
const cache = new Map<number, Promise<Guest>>();
function portrait(id: number): Promise<Guest> {
    const hit = cache.get(id);
    if (hit) return hit;
    const job = Promise.all([0, 1].map(frame => {
        const root = './art/rescue/' + id + '-';
        return loadMaterial({
            albedo: rescueArt[root + 'a' + frame + '.webp'],
            normals: rescueArt[root + 'n' + frame + '.webp'],
        });
    })).then(images => ({ ...rescueStyle(id), images }));
    cache.set(id, job);
    job.catch(() => { if (cache.get(id) === job) cache.delete(id); });
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
    return job;
}

export function rescuedGuests(ids: readonly number[]) {
    return Promise.all(ids.map(portrait));
}
