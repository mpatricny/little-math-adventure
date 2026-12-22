import { townBuildings, townForScene } from './town-scenes';

/** Forecasts, not progression gates. Only registered scenes are considered. */
const opening = ['MenuNewScene', 'CharacterSelectNewScene', 'BandSelectScene', 'ComicScene', 'CrashSiteScene', 'TownScene', 'ArenaScene', 'BattleScene', 'VictoryScene'];
const town = ['ArenaScene', 'BattleScene', 'VictoryScene', 'ShopScene', 'GuildScene', 'ManaCollectionScene', 'CatacombTrialScene', 'CrystalForgeScene', 'PythiaWorkshopScene', 'TavernScene'];
const forest = ['ForestAdventureStartScene', 'ForestRoomScene', 'BattleScene', 'ForestRiddleScene', 'LetterLockPuzzleScene', 'SpinLockPuzzleScene', 'ForestCampScene', 'GuardianLairScene', 'ForestCrystalRewardScene'];
const lake = ['SilverpondTownMockScene', ...townBuildings.SilverpondTownMockScene, 'BattleScene', 'UnderwaterDescentScene', 'UnderwaterRoomScene'];

export function upcomingScenes(current: string, available: Iterable<string>, homeTown = 'TownScene'): string[] {
    const allowed = new Set(available);
    const localTown = townForScene(current, homeTown);
    const local = [localTown, ...townBuildings[localTown]];
    const nearest = /Menu|SaveSlot|CharacterSelect|BandSelect|CoopSetup|TvPairing/.test(current)
        ? homeTown === 'SilverpondTownMockScene' ? [...local, ...opening] : [...opening.slice(0, 5), ...local, ...opening.slice(5)]
        : current === 'ComicScene' ? ['CrashSiteScene', 'BattleScene', 'TownScene']
        : current === 'CrashSiteScene' ? ['BattleScene', 'VictoryScene', 'TownScene']
        : /Silverpond|Underwater/.test(current) ? lake
        // A reloaded camp may never have drawn Mathoria. Its door skips the
        // forest entrance and leads straight to town, including the interiors.
        : current === 'ForestCampScene' ? ['TownScene', 'ForestRoomScene', ...townBuildings.TownScene, ...forest]
        : /Forest|Guardian|LetterLock|SpinLock/.test(current) ? forest
        : current === 'ArenaScene' ? ['BattleScene', 'VictoryScene', 'TownScene', ...town]
        : /Battle|Victory/.test(current) ? ['VictoryScene', ...local]
        : current === 'TownScene' ? [...local, ...town] : town;
    return [...new Set([...nearest, ...town, ...forest, 'ZyxRocketInterludeScene', 'ZyxCrystalMachineScene', ...lake])]
        .filter(key => key !== current && allowed.has(key));
}

export function orderedDownloads(current: string, scenes: string[], sceneFiles: Record<string, string[]>, all: string[]): string[] {
    return [...new Set([...(sceneFiles[current] ?? []), ...scenes.flatMap(key => sceneFiles[key] ?? []), ...all])];
}

export const SPECULATIVE_TEXTURE_BYTES = 64 * 1024 * 1024;

/** No speculative image decoding while a child is solving a timed/measured task. */
export function canPrepareTextures(scene: string): boolean {
    return !/Battle|Trial|FoxLesson|Puzzle|Riddle|ManaCollection/.test(scene);
}
