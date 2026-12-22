import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { collectSceneAssets, sceneAssetsPlugin } from '../scene-assets.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const manifest = collectSceneAssets(root);

test('only the camp needs the fire sheet and only the town needs its return pin', () => {
    const catalog = JSON.parse(readFileSync(new URL('../../public/assets/data/textures.json', import.meta.url), 'utf8'));
    const camp = Object.keys({ ...catalog.images, ...catalog.spritesheets }).filter(key => key.startsWith('camp-'));
    assert.ok(camp.includes('camp-light-left') && camp.includes('camp-light-right'));
    assert.equal(catalog.spritesheets['camp-hearth'].frameCount, 80);
    for (const key of camp) {
        const scenes = Object.keys(manifest).filter(scene => manifest[scene].includes(key));
        assert.deepEqual(scenes, [key === 'camp-pin' ? 'TownScene' : 'ForestCampScene'], key);
    }
});

test('a cold forest entry loads its layered controls without importing actors from later rooms', () => {
    const images = JSON.parse(readFileSync(new URL('../../public/assets/data/textures.json', import.meta.url), 'utf8')).images;
    const layers = group => Object.keys(images).filter(id => id.startsWith(`forest-${group}-`));
    const signs = layers('trail'), stones = layers('altar');
    assert.ok(signs.includes('forest-trail-plaque-surface') && stones.includes('forest-altar-gem-surface'));
    for (const scene of ['ForestRoomScene', 'ForestCampScene', 'ForestRiddleScene', 'GuardianLairScene', 'GuardianLairMockScene']) {
        for (const key of signs) assert.ok(manifest[scene].includes(key), `${scene}: ${key}`);
    }
    for (const scene of ['GuardianLairScene', 'GuardianLairMockScene', 'ForestPuzzleScene']) {
        for (const key of stones) assert.ok(manifest[scene].includes(key), `${scene}: ${key}`);
    }
    for (const scene of ['ForestRoomScene', 'ForestCampScene', 'ForestRiddleScene', 'ForestPuzzleScene', 'BattleScene']) {
        assert.ok(!manifest[scene].includes('spritesheet--38--sheet'), scene);
    }
    for (const key of [...signs, ...stones]) assert.ok(!manifest.BattleScene.includes(key), key);
});

test('underwater cold entry includes every idle/active waymark and the real crossed kelp', () => {
    for (const icon of ['hand', 'replay', 'sword', 'heart']) {
        for (const state of ['normal', 'active']) {
            assert.ok(manifest.UnderwaterRoomScene.includes(`underwater-waymark-${icon}-${state}-v2`));
        }
    }
    for (const layer of ['arrow-normal', 'arrow-active', 'pearl-normal', 'pearl-active']) {
        assert.ok(manifest.UnderwaterRoomScene.includes(`underwater-waymark-${layer}-v2`));
    }
    const gates = JSON.parse(readFileSync(new URL('../../public/assets/ui/underwater-gates-v4/manifest.json', import.meta.url), 'utf8'));
    for (const gate of gates.gates) assert.ok(manifest.UnderwaterRoomScene.includes(gate.texture), gate.id);
    for (const key of ['underwater-bell-open-patch-v4', 'underwater-bell-foreground-v4'])
        assert.ok(manifest.UnderwaterRoomScene.includes(key), key);
    assert.ok(!manifest.UnderwaterRoomScene.includes('underwater-waymark-kelp-fill-v2'));
    assert.ok(!manifest.UnderwaterRoomScene.includes('underwater-waymark-kelp-cross-v2'));
    assert.ok(manifest.UnderwaterRoomScene.includes('underwater-waymark-garden-shell-v1'));
    assert.ok(!manifest.GuildScene.some(key => key.startsWith('underwater-waymark-')));
});

test('battle and guild ship every reusable combat status and exam state', () => {
    for (const scene of ['BattleScene', 'GuildScene']) {
        for (const suffix of ['hero','hero-active','sword','sword-active','shield','paw','threat',
            'slot-empty','slot-current','slot-ok','slot-quick','slot-miss','seal','link','parchment-patch',
            'exam-empty','exam-current','exam-ok','exam-miss','exam-parchment-patch','numbers']) {
            assert.ok(manifest[scene].includes(`combat-status-${suffix}-v3`), `${scene}: ${suffix}`);
        }
    }
});

test('catacomb entry and trial preload their shared frames and illustrated locks', () => {
    for (const key of ['mathboard-plaque-v4', 'mathboard-answer-v4', 'catacomb-painted-door-closed', 'catacomb-crafted-paw-active', 'catacomb-crafted-module']) {
        assert.ok(manifest.CatacombTrialScene.includes(key), key);
    }
    for (const key of ['catacomb-painted-door-open', 'catacomb-painted-door-closed', 'catacomb-progress-journey-lock-closed']) {
        assert.ok(manifest.GuildScene.includes(key), key);
    }
    for (const key of ['mathboard-plaque-v4', 'mathboard-answer-v4', 'catacomb-rune-chamber', 'battle-dock-shield-normal-v3']) {
        assert.ok(manifest.FoxLessonScene.includes(key), key);
    }
});

test('source changes invalidate the next page load even when HMR is disabled', () => {
    const watcher = new EventEmitter(), httpServer = new EventEmitter();
    const module = { id: '\0virtual:scene-assets' }, invalidated = [];
    sceneAssetsPlugin(root).configureServer({ watcher, httpServer, config: { server: { hmr: false } },
        moduleGraph: { getModuleById: id => id === module.id ? module : undefined,
            invalidateModule: value => invalidated.push(value) } });
    watcher.emit('change', '/src/ui/CatacombTrialUI.ts');
    watcher.emit('add', '/src/data/fox-speed-levels.json');
    watcher.emit('unlink', '/src/ui/RemovedPanel.ts');
    watcher.emit('change', '/unrelated.png');
    assert.deepEqual(invalidated, [module, module, module]);
    httpServer.emit('close');
    watcher.emit('change', '/src/ui/CatacombTrialUI.ts');
    assert.equal(invalidated.length, 3);
});

test('menu loads its artwork without combat and later-region assets', () => {
    assert.ok(manifest.MenuScene.includes('bg-menu-mathoria'));
    assert.ok(manifest.MenuScene.includes('menu-icon-coop'));
    assert.ok(manifest.MenuScene.includes('menu-button-frame'));
    assert.ok(manifest.MenuScene.includes('prep-frame-rail-v2'), 'sound button');
    assert.ok(manifest.MenuScene.length <= 8);
    assert.ok(!manifest.MenuScene.some(key => /underwater|slime|arena-\d-bg|silverpond/.test(key)));
});

test('opening a profile needs portraits, with the full trial room available separately', () => {
    const sheets = JSON.parse(readFileSync(new URL('../../public/assets/data/textures.json', import.meta.url), 'utf8')).spritesheets;
    for (const scene of ['MenuScene', 'MenuNewScene', 'SaveSlotScene', 'CoopSetupScene']) {
        assert.deepEqual(manifest[scene].filter(key => key in sheets || key.startsWith('catacomb-painted-')), [], scene);
        if (scene === 'MenuScene') continue;
        for (const key of ['learning-panel-v1', 'town-hud-hero-portrait', 'town-hud-heroine-portrait', 'guild-map-normal-v2']) {
            assert.ok(manifest[scene].includes(key), `${scene}: ${key}`);
        }
    }
    for (const scene of ['CatacombOverviewScene', 'GuildScene', 'SilverpondGuildMockScene']) {
        assert.ok(manifest[scene].includes('catacomb-painted-room'), scene);
        assert.ok(manifest[scene].includes('companion-fox-01-idle-sheet'), scene);
        assert.ok(!manifest[scene].includes('rune-fox-sheet'), scene);
    }
});

test('destination scenes include helper UI, character animations and editor layouts', () => {
    assert.ok(manifest.TownScene.includes('bg-town'));
    assert.ok(manifest.TownScene.includes('boy-knight-walk-sheet'));
    assert.ok(manifest.BattleScene.includes('battle-hud-status-frame-v2'));
    assert.ok(manifest.GuildScene.includes('knight-idle-sheet'));
    assert.ok(manifest.UnderwaterRoomScene.includes('underwater-shallows-bg'));
    assert.ok(manifest.UnderwaterRoomScene.includes('underwater-bell-instrument'));
});

test('each scene queues every texture once', () => {
    for (const keys of Object.values(manifest)) assert.equal(new Set(keys).size, keys.length);
});

test('progress checks do not pull the forest boss or catacomb fox into walking HUDs', () => {
    assert.ok(!manifest.TownScene.includes('spritesheet-zyx-sheet'));
    assert.ok(manifest.TownScene.includes('spritesheet-zyx-transparent2-sheet'));
    for (const scene of ['TownScene', 'SilverpondTownMockScene', 'SilverpondPythiaWorkshopMockScene', 'SilverpondCrystalForgeMockScene']) {
        assert.ok(!manifest[scene].includes('rune-fox-sheet'), scene);
        for (const key of ['spritesheet--38--sheet', 'spritesheet--39--sheet', 'spritesheet--40--sheet']) {
            assert.ok(!manifest[scene].includes(key), `${scene}: ${key}`);
        }
    }
    assert.ok(!manifest.CatacombTrialScene.includes('rune-fox-sheet'));
    assert.ok(manifest.GuardianLairScene.includes('spritesheet--38--sheet'));
});

test('naming an enemy in wording or rules does not make every battle preload it', () => {
    // Who fights is resolved from the encounter when a scene starts. Arena announcements and the like
    // choose their words by enemy id; that must not carry an enemy's sheets into every arena, battle
    // and victory. The shared slime atlas is the renderer's own stand-in for missing art and stays.
    const data = name => JSON.parse(readFileSync(new URL(`../../public/assets/data/${name}`, import.meta.url), 'utf8'));
    const motions = [];
    const collect = value => {
        if (!value || typeof value !== 'object') return;
        for (const [name, child] of Object.entries(value)) {
            if (child?.texture) motions.push([name, child.texture]); else collect(child);
        }
    };
    collect(data('animations.json'));
    const enemies = data('enemies.json');
    assert.ok(enemies.some(enemy => enemy.id === 'purple_demon'));
    for (const enemy of enemies) {
        const sheets = new Set([enemy.spriteKey, ...motions
            .filter(([name]) => enemy.animPrefix && name.startsWith(`${enemy.animPrefix}-`)).map(([, texture]) => texture)]);
        sheets.delete('slime-sheet');
        for (const scene of ['ArenaScene', 'BattleScene', 'VictoryScene']) {
            for (const sheet of sheets) assert.ok(!manifest[scene].includes(sheet), `${scene} always loads ${sheet} of ${enemy.id}`);
        }
    }
});

test('the first Silverpond transition prepares town art without decoding every underwater creature', () => {
    assert.ok(manifest.SilverpondTownMockScene.includes('silverpond-town-hub-mock-bg'));
    assert.ok(manifest.ZyxRocketInterludeScene.includes('forest-crystal-story'));
    for (const scene of ['SilverpondTownMockScene', 'ZyxRocketInterludeScene']) {
        assert.ok(!manifest[scene].some(key => /silverpond-(bubble-crab|bubble-fish|mill-turtle|ruin-axolotl|pearl-jellyfish|depth-guardian).*-sheet/.test(key)));
    }
});

test('pet availability checks do not preload underwater combat sheets in either workshop', () => {
    const readData = filename => JSON.parse(readFileSync(new URL(`../../public/assets/data/${filename}`, import.meta.url), 'utf8'));
    const prefixes = new Set(readData('enemies.json').filter(enemy => enemy.id.startsWith('silverpond_')).map(enemy => enemy.animPrefix));
    const sheets = new Set(Object.entries(readData('animations.json').enemies)
        .filter(([prefix]) => prefixes.has(prefix))
        .flatMap(([, motions]) => Object.values(motions).map(motion => motion.texture)));
    assert.ok(sheets.size > 0);
    for (const scene of ['PythiaWorkshopScene', 'SilverpondPythiaWorkshopMockScene',
        'CrystalForgeScene', 'SilverpondCrystalForgeMockScene']) {
        assert.deepEqual(manifest[scene].filter(key => sheets.has(key)), [], scene);
    }
});

test('guild portraits and fox previews avoid importing the alternate hero combat animation bundle', () => {
    for (const scene of ['GuildScene', 'SilverpondGuildMockScene']) {
        // Quest diagrams use portraits; the new practical fox preview additionally
        // needs idle, but never the boy's attack/walk/defend animation bundle.
        assert.deepEqual(manifest[scene].filter(key => /^boy-knight-(?:attack|walk|defend)-sheet$/.test(key)), [], scene);
        assert.ok(manifest[scene].includes('town-hud-hero-portrait'), scene);
        assert.ok(manifest[scene].includes('town-hud-heroine-portrait'), scene);
    }
});

test('forecast also finds scene-specific spoken guides without putting audio in texture queues', () => {
    const resources = collectSceneAssets(root, undefined, ['vo.arena.free']);
    assert.ok(resources.ArenaScene.includes('vo.arena.free'));
    assert.ok(!resources.MenuScene.includes('vo.arena.free'));
    assert.ok(!manifest.ArenaScene.includes('vo.arena.free'));
});

test('navigation targets do not load town buildings inside the shop or battle', () => {
    for (const scene of ['SilverpondShopMockScene', 'BattleScene']) {
        for (const key of ['bg-town', 'building-shop', 'building-guild', 'building-witch-hut',
            'silverpond-town-hub-mock-bg']) {
            assert.ok(!manifest[scene].includes(key), `${scene}: unrelated ${key}`);
        }
    }
    // The regional shop deliberately uses the shared ShopScene layout.
    assert.ok(manifest.SilverpondShopMockScene.includes('silverpond-shop-interior-mock-bg'));
    assert.ok(manifest.SilverpondShopMockScene.includes('shop-coins-sheet'));
    assert.ok(!manifest.BattleScene.includes('spritesheet-zyx-transparent2-sheet'));
    assert.ok(manifest.GuildScene.includes('spritesheet-zyx-transparent2-sheet'));
});

test('every guide entry point preloads the shared confirmation and picture frame', () => {
    for (const scene of ['ShopScene', 'ArenaScene', 'PythiaWorkshopScene', 'CrashSiteScene']) {
        for (const key of ['guide-speaker-idle', 'guide-speaker-lit']) assert.ok(manifest[scene].includes(key), scene + ':' + key);
    }
    for (const scene of ['ShopScene', 'ArenaScene', 'PythiaWorkshopScene', 'CrystalForgeScene',
        'CrashSiteScene', 'ComicScene', 'GuildScene', 'ZyxRocketInterludeScene']) {
        assert.ok(manifest[scene].includes('guide-confirm-frame-v1'), scene);
    }
    assert.ok(manifest.CrashSiteScene.includes('991bb46f-0417-4c22-8e3e-04cea0a3079a'));
    for (const scene of ['SilverpondGuildMockScene', 'SilverpondFairyRewardScene', 'UnderwaterRoomScene']) {
        assert.ok(manifest[scene].includes('silverpond-fairy-action-normal'), scene);
    }
});

test('cold victory and its pilot forecast include the same copper sprite frame as the shop', () => {
    assert.ok(manifest.VictoryScene.includes('shop-coins-sheet'));
    const audio = JSON.parse(readFileSync(new URL('../../public/assets/data/audio.json', import.meta.url), 'utf8'));
    const spoken = collectSceneAssets(root, undefined, Object.keys(audio.assets));
    for (const id of Object.keys(audio.assets).filter(id => id.startsWith('vo.mathoria.round.') || id.startsWith('vo.mathoria.foe.'))) {
        assert.ok(spoken.ArenaScene.includes(id), `ArenaScene: ${id}`);
    }
    // Victory owns the receipt. Only the guardian speaks over the film's fallback stills.
    for (const id of ['vo.verdant.thanks', 'vo.verdant.return']) {
        assert.ok(spoken.ForestCrystalRewardScene.includes(id), `ForestCrystalRewardScene: ${id}`);
    }
    assert.ok(!spoken.ForestCrystalRewardScene.some(id => id.startsWith('vo.mathoria.reward.')));
    for (const id of Object.keys(audio.assets).filter(id => id.startsWith('vo.mathoria.reward.') || id.startsWith('vo.mathoria.progress.'))) {
        assert.ok(spoken.VictoryScene.includes(id), `VictoryScene: ${id}`);
    }
    for (const kind of ['speed', 'accuracy', 'both', 'ready']) {
        assert.ok(spoken.VictoryScene.includes('vo.practice.goal.' + kind), `VictoryScene practice goal: ${kind}`);
    }
});
