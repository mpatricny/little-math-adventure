import { DEV_TOOLS_ENABLED, IS_PILOT } from './config/buildVariant';
import { SceneAssetPlugin } from './systems/SceneAssetPlugin';
import { SceneAudioPlugin } from './audio/SceneAudioPlugin';
import { destroyGameAudio } from './audio/AudioDirector';
import Phaser from 'phaser';
import './ui/mathboard/theme.css';
import { setupMobile, setupMobilePause } from './utils/mobileSetup';
import { setupGameViewport } from './utils/gameViewport';
import { setupRendererRecovery } from './utils/rendererRecovery';
import { ALL_BANDS, ALL_SUB_ATOM_NUMBERS, BandId, SaveSlotData, SubAtomId } from './types';
import { mountRemoteControllerApp } from './remote/controllerApp';
import { isControllerMode, isTvMode } from './remote/remoteMode';
import { startGameplaySync } from './telemetry/GameplaySync';
import { SaveSystem } from './systems/SaveSystem';
import { startFamilySaves } from './systems/FamilySaves';
import { bootImportReady, gameFont, retryBootImport } from './loading/gameBoot';
import { startLocalPlayTime } from './systems/LocalPlayTimeRuntime';
import { analytics, startAnalytics } from './telemetry/AnalyticsClient';
import { observeProgress } from './telemetry/SceneTelemetry';

if (isControllerMode()) {
    mountRemoteControllerApp();
} else {
    void startGame();
}

async function startGame(): Promise<void> {
    const playtest = import.meta.env.DEV && DEV_TOOLS_ENABLED &&
        !!(await import('./dev/SilverpondStart')).selectLakeSave();
    let atFamilyMenu = () => false;
    void gameFont();
    // Share the network wait without exposing any slots until family sync
    // has settled. A module error must not interrupt a transfer in progress.
    const [stopFamilySaves, scenes] = await Promise.all([
        IS_PILOT ? startFamilySaves(() => atFamilyMenu()) : () => {},
        IS_PILOT ? import('./config/pilotScenes').catch((error: unknown) => ({ error }))
            : import('./config/developmentScenes'),
    ]);
    if ('error' in scenes) {
        stopFamilySaves();
        if (retryBootImport(scenes.error)) return;
        throw scenes.error;
    }
    if (IS_PILOT) bootImportReady();
    const stopAnalytics = playtest ? () => {} : startAnalytics('game');
    const reportError=()=>analytics()?.emit('client_error',{code:'runtime_error',scene:analytics()?.contextSnapshot()?.scene??'BootScene',fingerprint:'window',count:1});
    window.addEventListener('error',reportError);window.addEventListener('unhandledrejection',reportError);
    const { GAME_SCENES } = scenes;
    setupMobile();

    const SAVE_DATA_PREFIX = 'littleMathAdventure_slot_';
    const T4_REPAIR_MARKER = 'littleMathAdventure_repair_t4_band_e_v1';

    function repairBrokenT4BandPlacement(): void {
        if (typeof localStorage === 'undefined') {
            return;
        }

        if (localStorage.getItem(T4_REPAIR_MARKER) === 'done') {
            return;
        }

        const targetBand: BandId = 'E';
        const targetIndex = ALL_BANDS.indexOf(targetBand);
        let repaired = false;

        for (let slotIndex = 0; slotIndex < 8; slotIndex++) {
            const key = `${SAVE_DATA_PREFIX}${slotIndex}`;
            const raw = localStorage.getItem(key);
            if (!raw) {
                continue;
            }

            try {
                const save = JSON.parse(raw) as SaveSlotData;
                const masteryData = save.mathStats?.masteryData;
                if (save.player?.name !== 'T4' || !masteryData?.bands || !masteryData?.subAtoms) {
                    continue;
                }

                if (masteryData.selectedStartBand === targetBand && masteryData.bands[targetBand]?.state !== 'locked') {
                    repaired = true;
                    continue;
                }

                // This historical repair covers the original placement through E only.
                for (let bandIndex = 0; bandIndex <= targetIndex; bandIndex++) {
                    const band = ALL_BANDS[bandIndex];
                    const isBeforeTarget = bandIndex < targetIndex;
                    const isTarget = band === targetBand;

                    masteryData.bands[band].state = isBeforeTarget ? 'secure' : (isTarget ? 'training' : 'locked');
                    masteryData.bands[band].gateExamBestMedal = isBeforeTarget ? 'bronze' : null;
                    masteryData.bands[band].bandMasteryChallengeResult = null;

                    for (const num of ALL_SUB_ATOM_NUMBERS) {
                        const subAtomId = `${band}${num}` as SubAtomId;
                        const subAtom = masteryData.subAtoms[subAtomId];

                        if (isBeforeTarget) {
                            subAtom.state = 'secure';
                            subAtom.successfulSolves = Math.max(subAtom.successfulSolves ?? 0, 20);
                            subAtom.examBestMedal = subAtom.examBestMedal ?? 'bronze';
                        } else if (isTarget && num === 1) {
                            subAtom.state = 'training';
                            subAtom.successfulSolves = 0;
                            subAtom.examBestMedal = null;
                        } else {
                            subAtom.state = 'locked';
                            subAtom.successfulSolves = 0;
                            subAtom.examBestMedal = null;
                        }

                        subAtom.fluencyChallengeResult = null;
                        subAtom.masteryChallengeResult = null;
                        subAtom.fightsSinceSeen = 0;
                    }
                }

                masteryData.selectedStartBand = targetBand;
                masteryData.currentPool = [];
                masteryData.currentPoolIndex = 0;
                masteryData.lastPoolProblems = [];
                masteryData.coopAutoPromotionBases ??= {};
                save.player.level = 1;
                save.timestamp = Date.now();
                localStorage.setItem(key, JSON.stringify(save));
                repaired = true;
            } catch (error) {
                console.warn('[main] Failed to repair T4 save band placement', error);
            }
        }

        if (repaired) {
            localStorage.setItem(T4_REPAIR_MARKER, 'done');
        }
    }

    if (DEV_TOOLS_ENABLED && !playtest) repairBrokenT4BandPlacement();

    let stopDevSaveSync = () => {};
    if (import.meta.env.DEV && DEV_TOOLS_ENABLED && !playtest) {
        const { startDevSaveSync } = await import('./systems/DevSaveSync');
        stopDevSaveSync = await startDevSaveSync();
    }

    const readSaves=() =>
        Array.from({ length: 8 }, (_, slot) => ({ slot, save: SaveSystem.load(slot) }))
            .filter((entry): entry is { slot: number; save: SaveSlotData } => entry.save !== null);
    let stopGameplaySync=()=>{};
    const updateSync=()=>{stopGameplaySync();stopGameplaySync=analytics()?.isEnabled()?startGameplaySync(readSaves,observeProgress):()=>{};};
    updateSync();window.addEventListener('cislokraj-analytics-config-changed',updateSync);

    const forceCanvasRenderer = new URLSearchParams(window.location.search).get('renderer') === 'canvas';
    const config: Phaser.Types.Core.GameConfig = {
        plugins: { scene: [{ key: 'sceneAssets', plugin: SceneAssetPlugin, mapping: 'sceneAssets' }, { key: 'sceneAudio', plugin: SceneAudioPlugin, mapping: 'sceneAudio' }] },
        type: isTvMode() || forceCanvasRenderer ? Phaser.CANVAS : Phaser.AUTO,
        width: 1280,
        height: 720,
        parent: 'game-container',
        backgroundColor: '#2d2d2d',
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        input: {
            activePointers: 2,
        },
        render: {
            antialias: true,
            roundPixels: false,
            transparent: false,
            powerPreference: 'high-performance',
        },
        dom: {
            createContainer: true
        },
        scene: GAME_SCENES,
    };

    const game = new Phaser.Game(config);
    atFamilyMenu = () => ['MenuScene','MenuNewScene'].some(key => game.scene.isActive(key));
    const stopLocalPlayTime = startLocalPlayTime(game);
    setupGameViewport(game);
    setupMobilePause(game);
    setupRendererRecovery(game);
    game.events.once(Phaser.Core.Events.DESTROY, destroyGameAudio);
    game.events.once(Phaser.Core.Events.DESTROY,()=>{stopFamilySaves();stopLocalPlayTime();stopDevSaveSync();stopGameplaySync();stopAnalytics();
        window.removeEventListener('cislokraj-analytics-config-changed',updateSync);
        window.removeEventListener('error',reportError);window.removeEventListener('unhandledrejection',reportError);});
    if (DEV_TOOLS_ENABLED) (globalThis as any).__LITTLE_MATH_GAME__ = game;
    if (import.meta.env.DEV && DEV_TOOLS_ENABLED) {
        const { startDeviceDiagnostics } = await import('./utils/deviceDiagnostics');
        const install = () => game.events.once(Phaser.Core.Events.DESTROY, startDeviceDiagnostics(game));
        if (game.isRunning) install();
        else game.events.once(Phaser.Core.Events.READY, install);
    }
}
