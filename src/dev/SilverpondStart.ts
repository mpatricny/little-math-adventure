import { prepareSilverpondPlaytest } from '../systems/SilverpondPlaytest';
import { SaveSystem } from '../systems/SaveSystem';
import { GameStateManager } from '../systems/GameStateManager';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { setArenaEncounterResult } from '../systems/ArenaProgressSystem';
import { createEncounterCatalog } from '../systems/EncounterCatalog';
import type { EnemyDefinition } from '../types';
import encounters from '../../public/assets/data/encounters.json';
import enemies from '../../public/assets/data/enemies.json';
import { getPlayerResumeScene } from '../systems/SilverpondProgressSystem';
import { LAKE_GUARDIAN, LAKE_SITES, lakeHistory } from '../systems/SilverpondRituals';
import {
    UNDERWATER_ROOMS,
    visitUnderwaterRoom,
    getUnderwaterProgress,
} from '../systems/UnderwaterProgressSystem';

/** Development entry points into real scenes. A checkpoint seeds empty local slots
 * once. From that point onwards loading, progression and battles use the ordinary saves. */
const starts = ['arena', 'turtle', 'town', 'swim', 'seals', 'guardian', 'pearl'] as const;
let start: (typeof starts)[number] | undefined;
let duo = false;

export function selectLakeSave() {
    const params = new URLSearchParams(location.search);
    start = starts.find((id) => id === params.get('silverpond'));
    if (!start) return false;
    duo = params.get('coop') === '1';
    const take = params.get('take') ?? '';
    SaveSystem.usePlaytestStorage(
        'silverpond-' + start + (duo ? '-coop' : '-solo') + (/^\d{1,5}$/.test(take) ? '-' + take : ''),
    );
    return true;
}

function prepare(index: number, phase: (typeof starts)[number]) {
    const game = GameStateManager.getInstance();
    const knight = index ? 'boy_knight' : 'girl_knight';
    game.reset(knight, index ? 'Matěj' : 'Anička', index, {
        characterType: knight,
        hair: index,
        color: index ? 3 : 0,
        height: 1,
    });
    const p = game.getPlayer();
    const level = starts.indexOf(phase);
    const scale = level >= starts.indexOf('town');
    prepareSilverpondPlaytest(p, scale, level >= starts.indexOf('swim'));
    p.coins.copper = 25;
    // Leave the bottle available for purchase on visits to the workshops.
    p.potions = ['arena', 'swim', 'guardian'].includes(phase) ? 1 : 0;
    // The local checkpoint represents a first rescue, including the result
    // used by the arena to offer the next wave. Both players get their own record.
    if (phase === 'turtle') {
        const catalog = createEncounterCatalog(encounters, { core: enemies as EnemyDefinition[] });
        const first = catalog.getArenaByCityLevel('silverpond', 1);
        const wave = first.waves[0];
        setArenaEncounterResult(p, first.level, wave.index, wave.id, {
            completed: true,
            perfectWave: false,
            crystalsEarned: wave.completionBonus.firstCompletion.crystals.reduce((n, c) => n + c.count, 0),
        });
        for (const { enemyId } of wave.enemies)
            if (!p.unlockedPets.includes(enemyId)) p.unlockedPets.push(enemyId);
    }
    if (level >= starts.indexOf('swim')) {
        const u = getUnderwaterProgress(p);
        const deep = level >= starts.indexOf('seals');
        const near = level >= starts.indexOf('guardian');
        if (near)
            for (const site of LAKE_SITES.filter(
                (site) => site.unlock === 'current' || site.unlock === 'shell',
            ))
                lakeHistory(p).completed.push({ siteId: site.id, roundId: 'lake-start-' + site.id });
        u.introSeen = true;
        if (deep) {
            u.bellNotes = UNDERWATER_ROOMS.sp_bell_hub.puzzle!.requiredNotes;
            for (const [id, r] of Object.entries(UNDERWATER_ROOMS)) {
                if (r.finale || (!near && id === 'sp_depth_gate')) continue;
                u.visitedRooms.push(id);
                if (r.encounter) u.defeatedEncounters.push(r.encounter.id);
                if (r.mechanism) (u.restoredMechanisms ??= []).push(r.mechanism.id);
            }
        }
        if (near) visitUnderwaterRoom(p, 'sp_lake_heart', 'gate');
        if (phase === 'pearl') u.defeatedEncounters.push(LAKE_GUARDIAN);
        if (phase === 'swim') visitUnderwaterRoom(p, 'sp_shallows', 'surface');
    }
    game.save();
}

export function enterLakeSave() {
    if (!start) return;
    const fresh = !SaveSystem.readSnapshot(0);
    for (let i = 0; i < (duo ? 2 : 1); i++) if (!SaveSystem.readSnapshot(i)) prepare(i, start);
    const game = GameStateManager.getInstance();
    if (duo) CoopSessionManager.getInstance().startSession(0, 1);
    else game.loadSlot(0);
    const awake = getPlayerResumeScene(game.getPlayer());
    return {
        scene: awake,
        data:
            fresh && awake === 'UnderwaterRoomScene'
                ? { guardianFreed: start === 'pearl', firstDive: start === 'swim' }
                : {},
    };
}
