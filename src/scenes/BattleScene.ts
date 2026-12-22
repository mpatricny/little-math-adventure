import { outfitPortrait, wearLook } from '../appearance/PlayerArt';
import { mathoriaProgressAdvice } from '../systems/MathoriaFeedback';
import { phaseHealth } from '../systems/BossPhaseHealing';
import { readLearningProfiles } from '../systems/LearningProfileView';
import { guildCatacombEntrance } from '../systems/GuildOffers';
import { sfx, voice, gameAudio } from '../audio/AudioDirector';
import { createEnemyRankBadge } from '../ui/EnemyRankBadge';
import { waterHost } from '../ui/SceneLayoutHost';
import { recordDefeatedEnemy } from '../systems/EnemyUnlockSystem';
import { CATACOMB_FOX_PET, getPetAttackPower, hasActiveFox } from '../systems/CatacombPetProgress';
import { BattleFoxAbilitySession } from '../systems/BattleFoxAbilitySession';
import { FOX_ABILITY_IDS, getFoxJourney } from '../systems/FoxAbilitySystem';
import type { FoxAbilityId, FoxAbilityState, FoxOwnerId } from '../types/foxAbilities';
import type { BattleFoxCombatCheckpoint } from '../types/foxBattleSession';
import type { FoxAbilityPanelState } from '../ui/BattleFoxAbilityPanel';
import Phaser from 'phaser';
import { ArenaAtmosphere } from '../ui/ArenaAtmosphere';
import { DEV_TOOLS_ENABLED } from '../config/buildVariant';
import { finishEncounter } from '../telemetry/SceneTelemetry';
import { BattleState, BattlePhase, BattleEnemy, EnemyDefinition, ItemDefinition, PetDefinition, MathProblem, Crystal, PlayerState, PreparationKind } from '../types';
import { MathEngine } from '../systems/MathEngine';
import { MathBoard, MathBoardRemoteSnapshot } from '../ui/MathBoard';
import { MasterySystem } from '../systems/MasterySystem';
import { GameStateManager } from '../systems/GameStateManager';
import { SaveSystem } from '../systems/SaveSystem';
import { identityColorCss, playerPortrait, visiblePlayerIdentity } from '../systems/PlayerIdentity';
import { ProgressionSystem, createInitialTownProgress } from '../systems/ProgressionSystem';
import { CrystalSystem } from '../systems/CrystalSystem';
import { givePiece, personalDrop } from '../systems/forge/GeodeSystem';
import { awardArenaRewardMana } from '../systems/ArenaRewardSystem';
import { SceneDebugger } from '../systems/SceneDebugger';
import { SceneBuilder } from '../systems/SceneBuilder';
import { getPlayerSpriteConfig, PlayerSpriteConfig } from '../utils/characterUtils';
import { PauseMenu, PauseMenuLayout } from '../ui/PauseMenu';
import { TrialFeedbackVisualizer } from '../ui/TrialFeedbackVisualizer';
import { formatMathProblem } from '../utils/formatMathProblem';
import { SpeedChargeBar } from '../ui/SpeedChargeBar';
import { BattleActorStatusHud } from '../ui/BattleActorStatusHud';
import { BattleFoxEffects } from '../ui/BattleFoxEffects';
import { BattleActionDock, BattleHudPoint } from '../ui/BattleActionDock';
import { BattleDockControl, dockImage, type DockHost } from '../ui/BattleDockArt';
import { BattlePreparationHud } from '../ui/BattlePreparationHud';
import { TurnManager, BattleSceneCallbacks } from '../battle/TurnManager';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { MasteryData } from '../types';
import { RemoteInputService } from '../remote/RemoteInputService';
import { RemoteAction, RemoteCommand } from '../remote/types';
import { createEncounterCatalog, EncounterCatalog } from '../systems/EncounterCatalog';
import type {
    ArenaCompletionReward,
    ArenaEncounter,
    BossPhaseDefinition,
    ResolvedArenaWave,
    ResolvedJourneyEncounter,
} from '../types/encounters';
import {
    getArenaEncounterResult,
    setArenaEncounterResult,
} from '../systems/ArenaProgressSystem';
import {
    findNextArenaWaveForChoice,
    getArenaChoiceKind,
    type ArenaChoiceKind,
} from '../systems/ArenaChoiceSystem';
import { PREPARATION_CONFIG, PreparationSystem } from '../systems/PreparationSystem';
import { resolveEnemyBattlePresentation } from '../systems/EnemyPresentationSystem';
import {
    damageBonusWouldHelp,
    resolveDamageAfterDefense,
} from '../systems/CombatDamageSystem';
import { applyAttackPowerDistribution as applyConfiguredAttackPower } from '../systems/CombatAttackSystem';
import { JourneySystem } from '../systems/JourneySystem';
import { completeForestGuardianJourneyProgress } from '../systems/ForestCrystalProgression';
import { completeUnderwaterEncounter, hasUnderwaterBlessing } from '../systems/UnderwaterProgressSystem';
import { resolveTidalWave } from '../systems/UnderwaterTidalWave';
import { UnderwaterBossHud } from '../ui/UnderwaterBossHud';
import { RuneFishSprite } from '../ui/RuneFishSprite';
import { MermaidSprite, hasMermaidForm } from '../ui/MermaidSprite';
import { battleBodyBounds } from '../ui/BattleActorGeometry';
import { StorySystem } from '../systems/StorySystem';
import { applyProblemComplexityDamage } from '../systems/ProblemComplexity';
import { markComparisonStageIntroSeen } from '../systems/ComparisonLearningSystem';
import { calculateShieldAnswerBlock } from '../systems/ShieldBlockSystem';
import { createMathBoardView } from '../ui/mathboard/MathBoardView';
import type { MathBoardCheckpoint } from '../ui/mathboard/checkpoint';
import type { PersonalBattleBonusCheckpoint } from '../systems/PersonalBattleBonuses';
import type { VictoryData, VictoryLoot } from './VictoryScene';
import { PersonalBattleBonuses, type PracticeImprovementReward, type PracticeVictoryResult } from '../systems/PersonalBattleBonuses';
import { PracticeSystem, type PracticePlayer } from '../systems/PracticeSystem';
import { PracticeChoiceOverlay, type PracticeChoicePlayer } from '../ui/PracticeChoiceOverlay';
import { rememberCatacombEntries } from '../systems/CatacombProgress';
import { holdPracticeSelection, reconcilePracticeSelection, type PracticeSelection } from '../systems/PracticeProgress';
import { activityResult, activitySnapshot, type ActivitySnapshot } from '../systems/ActivityProgress';
import { ManaSystem } from '../systems/ManaSystem';

export class BattleScene extends Phaser.Scene implements BattleSceneCallbacks {
    private foxEffects!: BattleFoxEffects;
    private foxSession: BattleFoxAbilitySession | null = null;
    private foxRestored: BattleFoxCombatCheckpoint | null = null;
    private foxTurnToken = 0;
    private foxBusy = false;
    private foxTargetOwner: FoxOwnerId | null = null;
    private foxEnemyHitCommitted = false;
    private foxActionHitCommitted = false;
    private foxRestoring = false;
    private foxInterruptedMathRecorded = false;
    private foxBossTransition: { healAmount: number; healPercent: number; applied: boolean } | null = null;
    private actorsHiddenByBoard = false;
    private foxTargetOverlay: Phaser.GameObjects.Container | null = null;
    private foxTargetLayout!: { cancel: DockHost; hint: DockHost; retry: DockHost };
    private foxSaveRetry: Phaser.GameObjects.Container | null = null;
    // Embedded boards without TwoPathsLayout keep the pre-battle choice and
    // the original receipt until their separate chapter is updated.
    private practiceChoice: PracticeChoiceOverlay | null = null;
    private usesPathResults = false;
    private learningBefore: ActivitySnapshot[] = [];
    private releaseSelections: Array<() => void> = [];
    private awaitingPracticeChoice = false;
    private personalBonuses: { A: PersonalBattleBonuses | null; B: PersonalBattleBonuses | null } = { A: null, B: null };
    private personalBonusBattleId = '';
    private resultHandled = false;
    // Turn management
    private turnManager!: TurnManager;

    // Character containers (sprite + HP bar)
    private heroContainer!: Phaser.GameObjects.Container;
    private enemyContainers: Phaser.GameObjects.Container[] = [];
    private hero!: Phaser.GameObjects.Sprite;
    private enemies: Phaser.GameObjects.Sprite[] = [];
    private heroHpBar!: BattleActorStatusHud;
    private enemyHpBars: BattleActorStatusHud[] = [];

    // UI Components
    private mathBoard!: MathBoard;
    private attackButton!: Phaser.GameObjects.Container;
    private potionButton!: Phaser.GameObjects.Container;
    private blockUI!: Phaser.GameObjects.Container;
    private blockDamageText!: Phaser.GameObjects.Text;
    private blockResultText: Phaser.GameObjects.Text | null = null;
    private blockTimerText!: Phaser.GameObjects.Text;
    private blockAttemptsText!: Phaser.GameObjects.Text;
    private targetIndicator!: Phaser.GameObjects.Image;
    private battleActionDock!: BattleActionDock;

    // Wrong answer feedback
    private feedbackOverlay!: Phaser.GameObjects.Container;
    private feedbackVisualizer: TrialFeedbackVisualizer | null = null;

    // Systems
    private mathEngine!: MathEngine;
    private gameState!: GameStateManager;
    private sceneBuilder!: SceneBuilder;

    // State
    private battleState!: BattleState;
    private enemyDefs: EnemyDefinition[] = [];
    private enemyAnimPrefixes: string[] = [];

    // Block state
    private isBlockPhase: boolean = false;
    private blockCorrectCount: number = 0;
    private blockTimerEvent: Phaser.Time.TimerEvent | null = null;
    private pendingDamage: number = 0;
    private currentBlockPower: number = 1;
    private mathBoardContext: 'attack' | 'block' | 'pet' | null = null;

    // Multi-enemy attack tracking
    private currentAttackingEnemyIndex: number = 0;

    // Animation definitions with movement data
    private animationDefs: Record<string, any> = {};

    // Player character sprite configuration
    private playerSpriteConfig!: PlayerSpriteConfig;

    // Universal debugger
    private debugger!: SceneDebugger;

    // Pause menu
    private pauseMenu!: PauseMenu;
    private remoteInput = RemoteInputService.getInstance();
    private unsubscribeRemoteCommand: (() => void) | null = null;
    private remoteFeedbackDismiss: (() => void) | null = null;

    // Cached spawn points for battle positioning
    private cachedSpawnPoints: {
        player: { x: number; y: number };
        pet: { x: number; y: number };
        enemies: { x: number; y: number }[];
    } | null = null;

    // Y-based depth sorting for 2.5D visual layering
    private static readonly ATTACK_DEPTH = 45;
    private entityRestingDepths: Map<Phaser.GameObjects.Container, number> = new Map();

    // Pet companion
    private petContainer: Phaser.GameObjects.Container | null = null;
    private petSprite: Phaser.GameObjects.Sprite | null = null;
    private equippedPetDef: PetDefinition | null = null;

    // Pet turn system
    private petTargetIndex: number = 0;
    private petMathProblem: MathProblem | null = null;
    private petAttackDamage = 0;
    private petTargetIndicator: Phaser.GameObjects.Image | null = null;
    private petTargetIndicatorTween: Phaser.Tweens.Tween | null = null;

    // Active character highlighting
    private activeHighlight: Phaser.GameObjects.Graphics | null = null;
    private activeHighlightTween: Phaser.Tweens.Tween | null = null;

    // Co-op: Player B state
    private currentEnemyAttackTarget: 'A' | 'B' = 'A';  // Which player the enemy is attacking
    private isCoopMode: boolean = false;
    private coopSession: CoopSessionManager | null = null;
    private coopMasteryA: MasteryData | null = null;
    private coopMasteryB: MasteryData | null = null;
    private heroBContainer: Phaser.GameObjects.Container | null = null;
    private heroB: Phaser.GameObjects.Sprite | null = null;
    private heroBHpBar: BattleActorStatusHud | null = null;
    private heroBSpriteConfig: PlayerSpriteConfig | null = null;
    private coopTurnLabel: Phaser.GameObjects.Text | null = null;
    private petBContainer: Phaser.GameObjects.Container | null = null;
    private petBSprite: Phaser.GameObjects.Sprite | null = null;
    private equippedPetBDef: PetDefinition | null = null;
    private speedChargeBarB: SpeedChargeBar | null = null;
    private preparationIndicatorA: BattlePreparationHud | null = null;
    private preparationIndicatorB: BattlePreparationHud | null = null;
    private playerBFallen: boolean = false;

    constructor() {
        super({ key: 'BattleScene' });
    }

    // Arena mode data
    private fromArena: boolean = false;
    private arenaLevel: number = 1;
    private arenaWave: number = 0;
    private waveWrongAnswerCount: number = 0;
    private encounterCatalog: EncounterCatalog | null = null;
    private arenaDefinition: ArenaEncounter | null = null;
    private resolvedEncounter: ResolvedArenaWave | null = null;
    private resolvedJourneyEncounter: ResolvedJourneyEncounter | null = null;
    private encounterId: string | null = null;
    private arenaChoiceId: string | null = null;
    private arenaChoiceKind: ArenaChoiceKind | null = null;
    private arenaExitScene: string = 'TownScene';
    private arenaStory: 'silverpond-lake-fairy' | null = null;

    // Speed charge bar (accumulates charges from fast answers, +1 damage per 4 charges)
    private speedChargeBar!: SpeedChargeBar;

    // Enemy attack tween tracking for mid-attack pause
    private enemyAttackTweens: Phaser.Tweens.Tween[] = [];
    private blockPhaseResumeCallback?: () => void;
    private enemyAttackStartPosition: { x: number; y: number } = { x: 0, y: 0 };

    // Journey mode data
    private journeyMode: boolean = false;
    private returnScene: string = 'TownScene';
    private returnData: Record<string, unknown> = {};
    private backgroundKey: string | null = null;
    arenaAtmosphere?: ArenaAtmosphere;
    private arenaImpactSequence = 0;
    private pendingArenaImpact?: { id: string; x: number; y: number; damage: number; blocked: number };
    private mockMode: boolean = false;
    private storyVictory: 'forest-crystal' | null = null;
    private ritualBossAttackReduction: number = 0;
    private mockProblemCursor: number = 0;

    // Boss battle data
    private isBoss: boolean = false;
    private bossPhases: BossPhaseDefinition[] = [];
    private currentBossPhase: number = 0;

    // Boss phase animation overrides (applied per-phase)
    private bossPhaseAnimOverrides: {
        idleAnim?: string;
        attackAnim?: string;
        tint?: number;
        deathSequence?: string[];
    } = {};

    // Boss ability tracking
    private currentPhaseAbility: string | null = null;
    private lastAnswerCorrect: boolean = true;
    private lastStandTriggered: boolean = false;
    private forestGuardian = false;
    private depthBossHud?: UnderwaterBossHud;
    private tidalAttacks = { A: 0, B: 0 };
    private tidalBlessing = { A: false, B: false };
    private depthPlayerMaxHp = 0;

    init(data: { 
        enemyId?: string; 
        enemyDefs?: EnemyDefinition[]; 
        fromArena?: boolean; 
        arenaLevel?: number; 
        wave?: number;
        encounterId?: string;
        arenaChoiceId?: string | null;
        arenaExitScene?: string;
        arenaStory?: 'silverpond-lake-fairy';
        mode?: string;
        returnScene?: string;
        returnData?: Record<string, unknown>;
        backgroundKey?: string;
        enemy?: string;
        mockMode?: boolean;
        storyVictory?: 'forest-crystal';
        ritualBossAttackReduction?: number;
        comparisonTest?: boolean;
    }): void {
        // Get global game state
        this.gameState = GameStateManager.getInstance();
        const player = this.gameState.getPlayer();
        this.foxSession = null; this.foxRestored = null; this.foxTurnToken = 0;
        this.foxBusy = false; this.foxTargetOwner = null; this.foxEnemyHitCommitted = false;
        this.foxActionHitCommitted = false; this.foxRestoring = false; this.foxTargetOverlay = null; this.foxSaveRetry = null;
        this.foxInterruptedMathRecorded = false; this.foxBossTransition = null; this.actorsHiddenByBoard = false;
        this.mockMode = data.mockMode === true;
        this.storyVictory = data.storyVictory ?? null;
        this.ritualBossAttackReduction = Math.max(0, data.ritualBossAttackReduction ?? 0);
        this.mockProblemCursor = 0;

        // Detect co-op mode
        this.coopSession = CoopSessionManager.getInstance();
        this.isCoopMode = !this.mockMode && this.coopSession.isCoopActive();
        this.playerBFallen = false;
        this.input.enabled = true;
        this.resultHandled = false;
        this.personalBonusBattleId = Phaser.Utils.String.UUID();
        this.personalBonuses = { A: null, B: null };
        this.practiceChoice = null;
        this.usesPathResults = false;
        this.learningBefore = [];
        this.awaitingPracticeChoice = !this.mockMode;

        // Store journey mode data
        this.journeyMode = data.mode === 'journey';
        this.returnScene = data.returnScene || 'TownScene';
        this.returnData = data.returnData || {};
        this.backgroundKey = data.backgroundKey || null;
        this.arenaAtmosphere = undefined;
        this.arenaImpactSequence = 0;
        this.pendingArenaImpact = undefined;

        // Store arena data if coming from arena
        this.fromArena = data.fromArena === true;
        this.arenaLevel = data.arenaLevel ?? 1;
        this.arenaWave = data.wave ?? 0;
        this.waveWrongAnswerCount = 0;
        this.encounterCatalog = null;
        this.arenaDefinition = null;
        this.resolvedEncounter = null;
        this.resolvedJourneyEncounter = null;
        this.encounterId = data.encounterId ?? null;
        this.arenaChoiceId = data.arenaChoiceId ?? null;
        this.arenaChoiceKind = getArenaChoiceKind(this.arenaChoiceId);
        this.arenaExitScene = data.arenaExitScene ?? 'TownScene';
        this.arenaStory = data.arenaStory ?? null;

        // Reset boss state (in case previous battle was a boss)
        this.isBoss = false;
        this.forestGuardian = false;
        this.bossPhases = [];
        this.currentBossPhase = 0;
        this.bossPhaseAnimOverrides = {};
        this.currentPhaseAbility = null;
        this.lastAnswerCorrect = true;
        this.lastStandTriggered = false;

        this.depthBossHud = undefined;
        this.tidalAttacks = { A: 0, B: 0 };
        this.tidalBlessing = { A: false, B: false };

        const enemies = this.cache.json.get('enemies') as EnemyDefinition[];
        this.encounterCatalog = createEncounterCatalog(this.cache.json.get('encounters'), {
            core: enemies,
        });

        // Every arena battle resolves from encounters.json. Legacy callers may
        // still provide arenaLevel + wave, but never their own enemy roster.
        if (this.fromArena) {
            const wave = this.encounterId
                ? this.encounterCatalog.getWaveById(this.encounterId)
                : this.encounterCatalog.getWave(this.arenaLevel, this.arenaWave);
            const arena = this.encounterId
                ? this.encounterCatalog.getArenaLevels()
                    .map(level => this.encounterCatalog!.getArena(level))
                    .find(candidate => candidate.waves.some(candidateWave => candidateWave.id === wave.id))
                : this.encounterCatalog.getArena(this.arenaLevel);
            if (!arena) {
                throw new Error(`Encounter ${wave.id} is not part of an arena`);
            }

            this.encounterId = wave.id;
            this.arenaDefinition = arena;
            this.arenaLevel = arena.level;
            this.arenaWave = wave.index;
            this.resolvedEncounter = this.encounterCatalog.resolveArenaWave({
                arenaLevel: arena.level,
                waveIndex: wave.index,
                mode: this.isCoopMode ? 'coop' : 'solo',
            });
            this.enemyDefs = this.resolvedEncounter.enemies;
        } else if (this.encounterId) {
            this.resolvedJourneyEncounter = this.encounterCatalog.resolveJourneyEncounter(
                this.encounterId,
                this.isCoopMode ? 'coop' : 'solo',
            );
            this.enemyDefs = this.resolvedJourneyEncounter.enemies;
            const boss = this.resolvedJourneyEncounter.boss;
            if (boss) {
                this.isBoss = true;
                // Room and map share a phase script. A literal actor id here would also
                // make the asset collector preload its sprites in every unrelated battle.
                this.forestGuardian = this.encounterCatalog.getJourneyEncounterById(this.encounterId).bossId === 'verdant-guardian-v1';
                this.bossPhases = [...boss.phases];
                const firstPhase = this.bossPhases[0];
                this.currentPhaseAbility = firstPhase.ability || null;
                this.applyBossPhaseOverrides(firstPhase);
                console.log(
                    `[BattleScene] Encounter boss ${this.encounterId}: ${this.bossPhases.length} phases, starting ${firstPhase.nameCs}`,
                );
            }
        // Non-arena battles may still supply pre-resolved or single-enemy data.
        } else if (data.enemyDefs && data.enemyDefs.length > 0) {
            this.enemyDefs = data.enemyDefs;
        } else {
            const enemyId = data.enemyId || data.enemy || 'slime_green';
            const enemy = enemies?.find(e => e.id === enemyId);
            this.enemyDefs = [enemy || enemies?.[0]];
        }

        // Co-op: scale enemies for 2-player difficulty
        if (!this.resolvedEncounter && !this.resolvedJourneyEncounter && this.isCoopMode && this.coopSession) {
            this.enemyDefs = this.coopSession.getCoopEnemyDefs(this.enemyDefs, this.isBoss);
        }

        // Use animPrefix if available (new format), fallback to parsing spriteKey (legacy)
        this.enemyAnimPrefixes = this.enemyDefs.map(def => {
            if (def.animPrefix) {
                return def.animPrefix;
            }
            // Legacy fallback: derive from spriteKey
            const spriteKey = def.spriteKey;
            return spriteKey.includes('-') ? spriteKey.split('-')[0] : spriteKey;
        });

        // Create battle enemies from definitions
        const battleEnemies: BattleEnemy[] = this.enemyDefs.map((def, index) => ({
            id: `${def.id}_${index}`,
            name: def.name,
            spriteKey: def.spriteKey,
            hp: def.hp,
            maxHp: def.hp,
            attack: Math.max(0, def.attack - (index === 0 ? this.ritualBossAttackReduction : 0)),
            defense: def.defense,
        }));

        // Initialize battle state
        this.battleState = {
            phase: 'start',
            playerHp: this.mockMode ? player.maxHp : player.hp,
            enemies: battleEnemies,
            selectedEnemyIndex: 0,
            currentProblems: [],
            currentProblemIndex: 0,
            damageDealt: 0,
            turnCount: 0,
        };
    }

    create(): void {
        // Clear arrays from previous battle
        this.enemyContainers = [];
        this.enemies = [];
        this.enemyHpBars = [];

        // Get animation definitions (including movement data) from registry
        this.animationDefs = this.registry.get('animationDefs') || {};

        // Initialize SceneBuilder
        this.sceneBuilder = new SceneBuilder(this);

        // Register handlers before building
        this.sceneBuilder.registerHandler('onAttack', () => this.onAttackClicked());

        this.sceneBuilder.buildScene();

        this.arenaAtmosphere = ArenaAtmosphere.create(this,
            this.backgroundKey ?? (this.fromArena ? `arena-${this.arenaLevel}-bg` : null)) ?? undefined;
        // Add custom background for journey mode (covers the default battle background)
        if (this.arenaAtmosphere) {
            // Its background and all moving layers are owned by the editor layout.
            this.arenaAtmosphere.setHoverBlocker((x,y) => {
                if (this.actorsHiddenByBoard || this.foxBusy || ['victory','defeat'].includes(this.battleState.phase)) return true;
                return [this.heroContainer,this.heroBContainer,this.petContainer,this.petBContainer,...this.enemyContainers]
                    .some(actor => actor?.visible && actor.alpha > .01 && actor.getBounds().contains(x,y));
            });
        } else if (this.backgroundKey && this.textures.exists(this.backgroundKey)) {
            const bg = this.add.image(640, 360, this.backgroundKey);
            bg.setDepth(-5); // Above default background (-10) but behind characters
            bg.setDisplaySize(1280, 720);
            console.log(`[BattleScene] Using custom background: ${this.backgroundKey}`);
        } else if (this.backgroundKey) {
            console.warn(`[BattleScene] Background texture not found: ${this.backgroundKey}`);
        } else if (this.fromArena) {
            const arenaTextureKey = `arena-${this.arenaLevel}-bg`;
            if (this.textures.exists(arenaTextureKey)) {
                const bg = this.add.image(640, 360, arenaTextureKey);
                bg.setDepth(-5);
                bg.setDisplaySize(1280, 720);
            }
        }
        if (this.mockMode) {
            this.cameras.main.fadeIn(260, 0, 0, 0);
        }

        const player = this.gameState.getPlayer();

        // Get spawn points from scene-layouts.json (preferred) or fallback to zones
        const enemyCount = this.battleState.enemies.length;
        const spawnPoints = this.sceneBuilder.getSpawnPoints(undefined, enemyCount, this.isCoopMode);
        const referenceSpawnPoints = this.sceneBuilder.getSpawnPoints(undefined, 3, true);

        // Hero position from spawn points or fallback
        let heroX: number, heroY: number;
        if (spawnPoints) {
            heroX = spawnPoints.player.x;
            heroY = spawnPoints.player.y;
        } else {
            const playerSpawn = this.sceneBuilder.getZone('playerSpawn');
            heroX = playerSpawn ? playerSpawn.x : 300;
            heroY = playerSpawn ? playerSpawn.y : 480;
        }

        // Get player sprite configuration based on selected character
        this.playerSpriteConfig = getPlayerSpriteConfig(player.characterType);

        // Get hero scale from character definition
        const charactersData = this.cache.json.get('characters') as Array<{ id: string; scale?: number }>;
        const characterDef = charactersData?.find(c => c.id === player.characterType);
        const HERO_BASE_SCALE = 1.0;
        const heroScale = (characterDef?.scale ?? 1.0) * HERO_BASE_SCALE;

        // Create the hero independently from the UI-layer status plate. The
        // plate follows this container during attacks and knockback.
        this.heroContainer = this.add.container(heroX, heroY);
        this.hero = this.createHeroSprite(player, this.playerSpriteConfig, heroScale, 7);
        wearLook(this.hero, player);
        this.heroContainer.add(this.hero);
        const referencePlayer = referenceSpawnPoints?.player ?? { x: 239, y: 445 };
        this.heroHpBar = this.createActorStatusHud(
            'battlePlayerStatusHostA',
            this.heroContainer,
            this.hero,
            referencePlayer,
            this.battleState.playerHp,
            player.maxHp,
            0x50d95b,
            'player',
            true,
            0xffb52c,
            200,
        );
        this.speedChargeBar = this.heroHpBar.speedChargeBar!;
        this.speedChargeBar.setVisible(false);

        // Pet position from spawn points or default relative to hero
        let petX: number, petY: number;
        if (spawnPoints) {
            petX = spawnPoints.pet.x;
            petY = spawnPoints.pet.y;
        } else {
            petX = heroX - 80;
            petY = heroY + 20;
        }

        // Create pet companion if player has one equipped
        this.createPetCompanion(player, petX, petY);

        // Initialize cached spawn points
        this.cachedSpawnPoints = {
            player: { x: heroX, y: heroY },
            pet: { x: petX, y: petY },
            enemies: []
        };

        // Co-op: Create Player B's hero and pet
        this.heroBContainer = null;
        this.heroB = null;
        this.heroBHpBar = null;
        this.heroBSpriteConfig = null;
        this.petBContainer = null;
        this.petBSprite = null;
        this.equippedPetBDef = null;
        this.speedChargeBarB = null;
        this.preparationIndicatorA = null;
        this.preparationIndicatorB = null;

        if (this.isCoopMode && this.coopSession) {
            this.createPlayerBHero(spawnPoints, referenceSpawnPoints);
            this.coopMasteryA = this.coopSession.getPlayerAMasteryData();
            this.coopMasteryB = this.coopSession.getPlayerBMasteryData();
        }

        this.createPreparationIndicators();

        // Create enemy containers using configured spawn points
        this.battleState.enemies.forEach((enemy, index) => {
            // Use spawn points if available, otherwise calculate positions
            let x: number, y: number;
            if (spawnPoints && spawnPoints.enemies[index]) {
                x = spawnPoints.enemies[index].x;
                y = spawnPoints.enemies[index].y;
            } else {
                // Fallback: center enemies around a base position
                const enemySpawn = this.sceneBuilder.getZone('enemySpawn');
                const baseEnemyX = enemySpawn ? enemySpawn.x : 900;
                const baseEnemyY = enemySpawn ? enemySpawn.y : 480;
                const enemySpacing = 140;
                const startX = baseEnemyX - ((enemyCount - 1) * enemySpacing) / 2;
                x = startX + index * enemySpacing;
                y = baseEnemyY;
            }

            // Return to the adjusted spawn after each enemy attack.
            this.cachedSpawnPoints!.enemies.push({ x, y });

            const def = this.enemyDefs[index];
            let animPrefix = this.enemyAnimPrefixes[index];

            // Ensure animations exist for this enemy (creates fallbacks for static sprites)
            // This may also substitute the texture/animPrefix if the original is missing
            animPrefix = this.ensureEnemyAnimations(def.spriteKey, animPrefix);
            this.enemyAnimPrefixes[index] = animPrefix; // Update stored prefix

            const presentation = resolveEnemyBattlePresentation(def, { x, y });

            // Use the texture that actually exists (might be fallback)
            const actualSpriteKey = this.textures.exists(def.spriteKey) ? def.spriteKey : 'slime-sheet';

            const container = this.add.container(presentation.x, presentation.y);
            const idleAnimKey = (this.isBoss && index === 0) ? this.getBossAnimKey(0, 'idle') : `${animPrefix}-idle`;
            const sprite = this.add.sprite(0, 0, actualSpriteKey).setScale(presentation.scale).play(idleAnimKey);
            sprite.setData('frameTopInset', def.frameTopInset ?? 0);
            container.add(sprite);
            container.setData('origFrameW', sprite.width);

            const referenceEnemy = referenceSpawnPoints?.enemies[index] ?? { x, y };
            const hpBar = this.createActorStatusHud(
                `battleEnemyStatusHost${index + 1}`,
                container,
                sprite,
                referenceEnemy,
                enemy.hp,
                enemy.maxHp,
                0xf05b64,
                'enemy',
                false,
                undefined,
                200,
            );
            const rankHostId = `battleEnemyRankHost${index + 1}`;
            if (def.rank === 'elite') {
                const rankHost = waterHost(this.sceneBuilder, rankHostId);
                const statusHost = this.sceneBuilder.getElementDef(`battleEnemyStatusHost${index + 1}`)!;
                createEnemyRankBadge(this, def, rankHost, { anchor: hpBar.root, reference: statusHost });
            }
            this.sceneBuilder.get(rankHostId)?.destroy();

            // Make enemy clickable to select as target (for both player and pet turns)
            sprite.setInteractive({ useHandCursor: true });
            sprite.on('pointerdown', () => {
                if (this.foxTargetOwner) {
                    this.confirmFoxTarget(index);
                } else if (!this.foxBusy && ['player_turn', 'player_b_turn'].includes(this.battleState.phase)) {
                    this.selectTarget(index);
                } else if (!this.foxBusy && ['pet_turn', 'pet_b_turn'].includes(this.battleState.phase)) {
                    this.selectPetTarget(index);
                }
            });

            this.enemyContainers.push(container);
            this.enemies.push(sprite);
            this.enemyHpBars.push(hpBar);
        });

        // Scene-editor hosts represent every supported layout. Remove the
        // variants that are inactive in this concrete battle so they never
        // leak through as empty decorative frames.
        if (!this.isCoopMode) {
            this.sceneBuilder.get('battlePlayerStatusHostB')?.destroy();
            this.sceneBuilder.get('battlePlayerNameHostB')?.destroy();
            this.sceneBuilder.get('battlePlayerNumberHostB')?.destroy();
        }
        for (let index = enemyCount; index < 4; index++) {
            this.sceneBuilder.get(`battleEnemyStatusHost${index + 1}`)?.destroy();
            this.sceneBuilder.get(`battleEnemyRankHost${index + 1}`)?.destroy();
        }

        // Assign Y-based depths for correct 2.5D layering
        this.assignYBasedDepths();

        // The approved sword marker remains bound to the selected status plate.
        const markerHost = this.sceneBuilder.get<Phaser.GameObjects.Image>('battleTargetSwordHost');
        this.targetIndicator = markerHost ?? this.add.image(0, 0, 'prep-sword-normal-v2');
        this.targetIndicator
            .setDisplaySize(markerHost?.displayWidth || 58, markerHost?.displayHeight || 58)
            .setAngle(markerHost?.angle ?? 135)
            .setDepth(markerHost?.depth ?? 83);
        this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.followTargetIndicator, this);

        this.updateTargetIndicator();

        // Create pet target indicator (green-tinted sword for pet's target)
        this.petTargetIndicator = this.add.image(0, 0, 'prep-sword-active-v2')
            .setDisplaySize(52, 52)
            .setAngle(135)
            .setTint(0x8cff79)
            .setDepth(83)
            .setVisible(false);

        // Set player level in registry for MathEngine's adaptive difficulty
        this.registry.set('playerLevel', player.level);

        // Initialize systems
        this.mathEngine = new MathEngine(this.registry);

        // One shared board owns each complete attack batch; pets can still use showSingle.
        const mathBoardOwners = this.isCoopMode ? [this.battleIdentity('A'), this.battleIdentity('B')] : undefined;
        const mathPortraits = this.isCoopMode ? [this.battlePortrait('A'), this.battlePortrait('B')] : undefined;
        this.mathBoard = new MathBoard(this, this.onMathComplete.bind(this),
            (scene, onDemo) => {
                const view = createMathBoardView(scene, onDemo, () => ({
                practice: (this.isCoopMode
                    ? this.coopSession?.getActivePlayer() === 'B'
                        ? this.coopSession.getPlayerBMasteryData() : this.coopSession?.getPlayerAMasteryData()
                    : this.gameState.getMasteryData())?.practice?.mode === 'practice',
                // Actual saved portraits, including two children with the same character.
                owners: mathBoardOwners, portraits: mathPortraits,
                activePlayer: this.isCoopMode && this.coopSession?.getActivePlayer() === 'B' ? 2 : 1,
                }));
                const offset = this.sceneBuilder.getElementDef('battleMathBoardOffsetHost')!;
                view.setDisplayOffset(offset.x, offset.y);
                return view;
            });
        this.mathBoard.setNumberIntroductionProvider(problem => this.mockMode ? undefined :
            this.getCoopSafeMasterySystem().getNumberIntroduction(problem, () => {
                if (this.isCoopMode) this.coopSession?.persistActiveMasteryProgress();
                else this.gameState.save();
            }));
        this.sceneBuilder.get('battleMathBoardOffsetHost')?.destroy();
        this.mathBoard.setCheckpointChangedCallback(() => this.checkpointFoxCombat());
        const pauseBoard = () => { this.mathBoard.suspend('scene-pause'); this.checkpointFoxCombat(); };
        const resumeBoard = () => this.mathBoard.resume('scene-pause');
        this.events.on(Phaser.Scenes.Events.PAUSE, pauseBoard);
        this.events.on(Phaser.Scenes.Events.RESUME, resumeBoard);
        this.events.once('shutdown', () => { this.events.off(Phaser.Scenes.Events.PAUSE, pauseBoard); this.events.off(Phaser.Scenes.Events.RESUME, resumeBoard); });
        this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncBattleActorsForBoard, this);
        this.events.once('shutdown', () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncBattleActorsForBoard, this));
        this.mathBoard.setActiveProblemChangedCallback((snapshot) => {
            if(snapshot)this.hideCoopTurnLabel();
            // A previous block's floating result must not cover a new question.
            if (this.blockResultText) {
                this.tweens.killTweensOf(this.blockResultText);
                this.blockResultText.destroy();
                this.blockResultText = null;
            }
            this.publishRemoteMathState(snapshot);
        });
        this.unsubscribeRemoteCommand = this.remoteInput.onCommand((command) => {
            this.handleRemoteCommand(command);
        });

        this.mathBoard.setPersonalBonusCallback(answer => {
            const owner = this.isCoopMode ? this.coopSession!.getActivePlayer() : 'A';
            return this.personalBonuses[owner]?.answer(answer) ?? { damage: 0, baselineMs: null, quick: false };
        });

        // Wrong answer feedback overlay
        this.createFeedbackOverlay();
        this.mathBoard.setOnWrongAnswer((problem: MathProblem, onDismiss: () => void) => {
            this.showWrongAnswerFeedback(problem, onDismiss);
        });
        this.events.on('shutdown', () => {
            this.practiceChoice?.destroy();
            this.practiceChoice = null;
            this.releaseSelections.splice(0).forEach(release => release());
            this.awaitingPracticeChoice = false;
            this.closeFeedbackOverlay();
            this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.followTargetIndicator, this);
            this.unsubscribeRemoteCommand?.();
            this.unsubscribeRemoteCommand = null;
            // Clear mastery data override so MasterySystem reverts to GameStateManager default
            MasterySystem.getInstance().setActiveData(null);
        });

        if (this.forestGuardian) {
            gameAudio().preload(['vo.verdant.wake', 'vo.verdant.fury', 'vo.verdant.stand',
                'vo.verdant.strike', 'vo.verdant.saved']);
        }
        this.foxEffects = new BattleFoxEffects(this);
        this.openFoxBattleSession();
        this.createBattleActionDock();
        this.createBlockUI();

        if (this.resolvedJourneyEncounter?.boss?.tidalWave) {
            this.depthBossHud = new UnderwaterBossHud(this);
            this.depthPlayerMaxHp = player.maxHp;
            if (!this.foxRestored) this.tidalBlessing.A = hasUnderwaterBlessing(player);
            if (this.isCoopMode && this.coopSession) {
                this.coopSession.activatePlayerB();
                if (!this.foxRestored) this.tidalBlessing.B = hasUnderwaterBlessing(this.gameState.getPlayer());
                this.coopSession.activatePlayerA();
            }
            this.refreshDepthBossHud();
            this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.syncDepthBossHud, this);
            this.events.once('shutdown', () => this.events.off(Phaser.Scenes.Events.POST_UPDATE, this.syncDepthBossHud, this));
        }

        // Initialize TurnManager
        this.turnManager = new TurnManager(this.battleState, this);

        // Setup universal debugger
        this.setupDebugger();

        this.usesPathResults = !!this.cache.json.get('scenes')?.scenes?.TwoPathsLayout;
        if (this.foxRestored && this.foxRestored.battle.phase !== 'start') this.resumeFoxBattle();
        else if (this.usesPathResults) this.beginConfirmedBattle();
        else this.openPracticeChoice();
        // A backgrounded tab retains the unfinished question's active time.
        const saveInterrupted = () => this.checkpointFoxCombat();
        const saveHidden = () => { if (document.hidden) saveInterrupted(); };
        window.addEventListener('pagehide', saveInterrupted);
        document.addEventListener('visibilitychange', saveHidden);
        const timer = this.time.addEvent({ delay: 5000, loop: true, callback: () => {
            if (this.mathBoard.exportCheckpoint() && !this.mathBoard.isSuspended()) this.checkpointFoxCombat();
        } });
        this.events.once('shutdown', () => {
            timer.destroy(); window.removeEventListener('pagehide', saveInterrupted);
            document.removeEventListener('visibilitychange', saveHidden);
            this.foxTargetOverlay?.destroy(true);
            this.foxSession?.close();
        });
    }

    private openPracticeChoice(): void {
        if (this.mockMode) { this.beginConfirmedBattle(); return; }
        const owners: PracticePlayer[] = this.isCoopMode ? ['A', 'B'] : ['active'];
        const players: PracticeChoicePlayer[] = owners.flatMap(owner => {
            const overview = PracticeSystem.getOverview(owner);
            if (!overview) return [];
            const id = owner === 'B' ? 'B' : 'A';
            return [{ owner, overview, identity: this.battleIdentity(id), portrait: this.battlePortrait(id) }];
        });
        // Young starting profiles meet the two paths at their existing milestone.
        if (!players.some(p => p.overview.introductionSeen || p.overview.introductionAvailable)) {
            this.beginConfirmedBattle(); return;
        }
        this.practiceChoice = new PracticeChoiceOverlay(this, {
            players,
            location: 'battle',
            onConfirm: choices => {
                // Inspect both actual owners before persisting either preference.
                if (choices.some(choice => {
                    const overview = PracticeSystem.getOverview(choice.owner);
                    return !overview || (choice.mode === 'practice'
                        && !overview.targets.some(target => target.targetId === choice.targetId));
                })) return false;
                for (const choice of choices) {
                    if (!PracticeSystem.setMode(choice.mode, undefined, choice.owner, 'battle')) return false;
                }
                this.beginConfirmedBattle();
                this.practiceChoice = null;
                return true;
            },
        });
    }

    private keepPracticeTarget(data: MasteryData, saved?: PracticeSelection): void {
        const fox = CoopSessionManager.getInstance().getFoxProgressForMastery(data);
        rememberCatacombEntries(data, fox);
        const selection = saved ?? reconcilePracticeSelection(data, fox);
        this.releaseSelections.push(holdPracticeSelection(data, selection));
    }

    private finishLearningActivity(): void {
        this.releaseSelections.splice(0).forEach(release => release());
        const tracks = this.isCoopMode ? [this.coopSession!.getPlayerAMasteryData(), this.coopSession!.getPlayerBMasteryData()]
            : [this.gameState.getMasteryData()];
        for (const data of tracks) {
            if (!data) continue;
            const fox = CoopSessionManager.getInstance().getFoxProgressForMastery(data);
            rememberCatacombEntries(data, fox);
            reconcilePracticeSelection(data, fox);
        }
    }

    private beginConfirmedBattle(): void {
        if (!this.mockMode) {
            const a = this.isCoopMode ? this.coopSession!.getPlayerAMasteryData()! : this.gameState.getMasteryData();
            this.keepPracticeTarget(a);
            this.personalBonuses.A = new PersonalBattleBonuses(a, CoopSessionManager.getInstance().getFoxProgressForMastery(a));
            if (this.isCoopMode) {
                const b = this.coopSession!.getPlayerBMasteryData()!;
                this.keepPracticeTarget(b);
                this.personalBonuses.B = new PersonalBattleBonuses(b, this.coopSession!.getFoxProgressForMastery(b));
            }
            if (this.usesPathResults) this.learningBefore = readLearningProfiles().map(p => activitySnapshot(p, this.isCoopMode));
        }
        this.awaitingPracticeChoice = false;
        if (this.forestGuardian && !this.foxRestored) voice(this, 'vo.verdant.wake');
        // Delay prevents the confirmation tap from also selecting a battle action.
        this.time.delayedCall(250, () => this.setPhase('player_turn'));
    }

    /**
     * Ensure enemy animations exist, creating fallback single-frame animations for static sprites
     * Also handles missing textures by substituting with slime
     */
    private ensureEnemyAnimations(spriteKey: string, animPrefix: string): string {
        // If texture doesn't exist, use slime as fallback
        if (!this.textures.exists(spriteKey)) {
            console.warn(`[BattleScene] Texture not found: ${spriteKey}, using slime-sheet fallback`);
            spriteKey = 'slime-sheet';
            animPrefix = 'slime';
        }

        const animations = [`${animPrefix}-idle`, `${animPrefix}-hurt`, `${animPrefix}-death`, `${animPrefix}-attack`];

        for (const animKey of animations) {
            if (!this.anims.exists(animKey)) {
                // Create a fallback single-frame animation using the static sprite
                this.anims.create({
                    key: animKey,
                    frames: [{ key: spriteKey, frame: 0 }],
                    frameRate: 1,
                    repeat: 0
                });
                console.log(`[BattleScene] Created fallback animation: ${animKey}`);
            }
        }

        return animPrefix; // Return potentially modified animPrefix
    }

    /** Battles reached from the underwater rooms are fought swimming; everywhere else the knight walks. */
    private createHeroSprite(player: PlayerState, config: PlayerSpriteConfig,
        scale: number, seed: number): Phaser.GameObjects.Sprite {
        if (this.returnScene === 'UnderwaterRoomScene' && hasMermaidForm(player.characterType)) {
            // Sized by the walking knight who would stand here.
            const height = MermaidSprite.heightBeside(this, config.idleTexture, scale);
            return this.add.existing(new MermaidSprite(this, 0, 0, { height, config, seed, player }));
        }
        return this.add.sprite(0, 0, config.idleTexture).setScale(scale).play(config.idleAnim);
    }

    private createActorStatusHud(
        hostId: string,
        anchor: Phaser.GameObjects.Container,
        sprite: Phaser.GameObjects.Sprite,
        referencePoint: { x: number; y: number },
        hp: number,
        maxHp: number,
        color: number,
        kind: 'player' | 'enemy',
        showSpeed: boolean,
        speedTint: number | undefined,
        referenceDisplayHeight: number,
    ): BattleActorStatusHud {
        const authoredHost = this.sceneBuilder.get<Phaser.GameObjects.GameObject & {
            x: number;
            y: number;
            depth: number;
            displayWidth?: number;
            displayHeight?: number;
        }>(hostId);
        const defaultOffsetY = kind === 'enemy'
            ? -121
            : hostId.endsWith('B') ? -169 : -133;
        const x = authoredHost?.x ?? referencePoint.x;
        const y = authoredHost?.y ?? referencePoint.y + defaultOffsetY;
        const depth = authoredHost?.depth ?? 80;
        const hostDef = this.sceneBuilder.getElementDef(hostId);
        const frameWidth = hostDef?.width || (kind === 'player' ? 150 : 118);
        const frameHeight = hostDef?.height || (kind === 'player' ? 34 : 28);
        authoredHost?.destroy();

        const ownerId = hostId.endsWith('B') ? 'B' : 'A';
        const identity = kind === 'player' ? {
            owner: this.battleIdentity(ownerId),
            label: this.consumeHudPoint(`battlePlayerNameHost${ownerId}`, this.sceneBuilder.getElementDef(`battlePlayerNameHost${ownerId}`)! as BattleHudPoint) as DockHost,
            number: this.consumeHudPoint(`battlePlayerNumberHost${ownerId}`, this.sceneBuilder.getElementDef(`battlePlayerNumberHost${ownerId}`)! as BattleHudPoint) as DockHost,
        } : undefined;
        return new BattleActorStatusHud(this, {
            anchor,
            sprite,
            x,
            y,
            depth,
            offsetX: x - referencePoint.x,
            offsetY: y - referencePoint.y,
            referenceDisplayHeight,
            kind,
            hp,
            maxHp,
            color,
            showSpeed,
            speedTint,
            frameWidth,
            frameHeight,
            trackWidth: kind === 'player' ? 115 : 86,
            trackHeight: kind === 'player' ? 9 : 7,
            name: hostId,
            identity,
            anchorToBody: true,
        });
    }

    private updateHpBar(hpBar: BattleActorStatusHud, hp: number, maxHp: number): void {
        hpBar.setHp(hp, maxHp);
    }

    private consumeHudPoint(id: string, fallback: BattleHudPoint): BattleHudPoint {
        const authored = this.sceneBuilder.get<Phaser.GameObjects.GameObject & {
            x: number;
            y: number;
            depth: number;
            displayWidth?: number;
            displayHeight?: number;
            angle?: number;
            scaleX?: number;
        }>(id);
        const point: BattleHudPoint = {
            x: authored?.x ?? fallback.x,
            y: authored?.y ?? fallback.y,
            depth: authored?.depth ?? fallback.depth,
            width: authored?.displayWidth || fallback.width,
            height: authored?.displayHeight || fallback.height,
            rotation: authored?.angle ?? fallback.rotation,
        };
        authored?.destroy();
        return point;
    }

    private createBattleActionDock(): void {
        const host = (id: string): DockHost => {
            const def = this.sceneBuilder.getElementDef(id);
            if (!def?.width || !def?.height) throw new Error(`Missing battle dock host: ${id}`);
            const point = this.consumeHudPoint(id, def as BattleHudPoint);
            return { ...def, ...point, width: point.width ?? def.width, height: point.height ?? def.height,
                regions: def.data?.regions, wide: def.data?.wide } as DockHost;
        };
        this.battleActionDock = new BattleActionDock(this, {
            footer: host('battleActionFooterHost'), attack: host('battleAttackActionHost'),
            attackIcon: host('battleAttackIconHost'), potion: host('battlePotionActionHost'), potionIcon: host('battlePotionIconHost'),
            potionBadge: host('battlePotionBadgeHost'), power: host('battleActionPowerHost'), owner: host('battleActionOwnerHost'),
            portraitFrame: host('battleActionPortraitFrameHost'), portrait: host('battleActionPortraitHost'),
            name: host('battleActionNameHost'), ownerMark: host('battleActionOwnerMarkHost'), divider: host('battleActionDividerHost'),
            oneFoxOffset: host('battleActionOneFoxOffsetHost'),
            fox: {
                frame: host('battleFoxFrameHost'), singleFrame: host('battleFoxSingleFrameHost'),
                tabs: [host('battleFoxOwnerHostA'), host('battleFoxOwnerHostB')], singleTab: host('battleFoxSingleOwnerHost'),
                divider: host('battleFoxDividerHost'),
                abilities: { shield: host('battleFoxShieldHost'), heal: host('battleFoxHealHost'), strike: host('battleFoxStrikeHost') },
            },
        }, { onAttack: () => this.onAttackClicked(), onPotion: () => this.usePotion(),
            useFoxAbility: (owner, ability) => this.useFoxAbility(owner, ability) });
        this.foxTargetLayout = { cancel: host('battleFoxTargetCancelHost'), hint: host('battleFoxTargetHintHost'), retry: host('battleFoxRetryHost') };
        this.attackButton = this.battleActionDock.attackRoot;
        this.potionButton = this.battleActionDock.potionRoot;
        this.renderBattleActionDock();
    }

    private renderBattleActionDock(): void {
        if (!this.battleActionDock || !this.battleState) return;
        this.syncFoxShields();
        const phase = this.battleState.phase;
        const visible = !this.awaitingPracticeChoice && phase !== 'start'
            && phase !== 'victory' && phase !== 'defeat';
        const isPlayerTurn = phase === 'player_turn' || phase === 'player_b_turn';
        const isPetTurn = phase === 'pet_turn' || phase === 'pet_b_turn';
        const isPetAction = phase.startsWith('pet_');
        // Phase callbacks have already activated the owner, including enemy-block
        // context. Reading that context does not switch or mutate either save.
        const activeB = this.isCoopMode && this.coopSession?.getActivePlayer() === 'B';
        const petDef = activeB ? this.equippedPetBDef : this.equippedPetDef;
        const petSprite = activeB ? this.petBSprite : this.petSprite;
        const player = this.gameState.getPlayer();
        const petPortrait = petDef ? `${petDef.spriteKey}-portrait` : null;
        const hasPetPortrait = Boolean(petPortrait && this.textures.exists(petPortrait));
        const identity = this.activeBattleIdentity();
        const actorActing = phase.startsWith('player_') || phase.startsWith('pet_');
        this.heroHpBar?.setSelected(visible && !activeB && actorActing, identity.color);
        this.heroBHpBar?.setSelected(visible && Boolean(activeB) && actorActing, identity.color);

        this.battleActionDock.render({
            visible,
            attackEnabled: (isPlayerTurn || isPetTurn) && !this.pauseMenu?.isPaused() && !this.foxBusy && !this.foxTargetOwner,
            actorKind: isPetAction ? 'pet' : 'hero',
            owner: activeB ? 'B' : 'A',
            identity,
            ownerTexture: outfitPortrait(this, playerPortrait(identity.characterType), player.heroLook),
            attackPower: player.attack,
            fox: this.foxPanelState(visible),
            potionEnabled: isPlayerTurn && !this.mockMode && player.potions > 0 && !this.pauseMenu?.isPaused()
                && !this.foxBusy && !this.foxTargetOwner && (activeB ? this.battleState.playerBHp ?? 0 : this.battleState.playerHp) < player.maxHp,
            potionCount: this.mockMode ? 0 : player.potions,
            petTexture: hasPetPortrait && petPortrait ? outfitPortrait(this, petPortrait, player.heroLook) : (petDef?.spriteKey ?? petSprite?.texture.key ?? null),
            petFrame: hasPetPortrait ? undefined : petSprite?.frame?.name ?? 0,
            petId: petDef?.id,
            petDamage: petDef?.damageMultiplier ?? 0,
        });
    }

    private battlePlayerSlot(owner: FoxOwnerId): number | null {
        return this.isCoopMode ? owner === 'B' ? this.coopSession!.getPlayerBSlotIndex() : this.coopSession!.getPlayerASlotIndex()
            : owner === 'A' ? this.gameState.getActiveSlotIndex() : null;
    }

    private battlePortrait(owner: FoxOwnerId): string {
        const player = this.foxPlayer(owner) ?? this.gameState.getPlayer();
        return outfitPortrait(this, playerPortrait(player.characterType), player.heroLook);
    }

    private battleIdentity(owner: FoxOwnerId) {
        const player = this.foxPlayer(owner) ?? this.gameState.getPlayer();
        return visiblePlayerIdentity(SaveSystem.getProfileIdentity(player, this.battlePlayerSlot(owner)));
    }

    private activeBattleIdentity() {
        return this.battleIdentity(this.isCoopMode ? this.coopSession!.getActivePlayer() : 'A');
    }

    private foxPlayer(owner: FoxOwnerId): PlayerState | null {
        const slot = this.battlePlayerSlot(owner);
        if (slot === null) return null;
        return this.gameState.getActiveSlotIndex() === slot ? this.gameState.getPlayer() : SaveSystem.readSnapshot(slot)?.player ?? null;
    }

    private syncFoxShields(): void {
        const ledger = this.foxSession?.snapshot().ledger;
        if (!this.foxEffects || !ledger) return;
        this.foxEffects.syncShield('A', this.hero, ledger.owners.A?.shieldRemaining ?? 0);
        if (this.heroB) this.foxEffects.syncShield('B', this.heroB, ledger.owners.B?.shieldRemaining ?? 0);
    }

    private captureFoxCombat(): BattleFoxCombatCheckpoint {
        const owners: BattleFoxCombatCheckpoint['owners'] = {};
        for (const id of (this.isCoopMode ? ['A', 'B'] : ['A']) as FoxOwnerId[]) {
            const p = this.foxPlayer(id);
            if (p) owners[id] = { maxHp: p.maxHp, foxEquipped: p.activePet === CATACOMB_FOX_PET,
                shieldEquipped: Boolean(p.equippedShield), preparation: PreparationSystem.getState(p) };
        }
        return {
            battle: structuredClone(this.battleState),
            enemyKeys: this.battleState.enemies.map(e => `${this.currentBossPhase}:${e.id}`),
            owners, activeOwner: this.isCoopMode ? this.coopSession!.getActivePlayer() : 'A',
            turnToken: String(this.foxTurnToken), paused: this.pauseMenu?.isPaused() ?? false,
            defenseActive: this.isBlockPhase || ['enemy_turn', 'enemy_attack', 'player_defend'].includes(this.battleState.phase),
            busy: this.foxBusy || this.foxTargetOwner !== null || this.awaitingPracticeChoice || this.foxBossTransition !== null
                || !['player_turn', 'player_b_turn', 'pet_turn', 'pet_b_turn', 'player_math', 'player_b_math', 'pet_math', 'pet_b_math'].includes(this.battleState.phase),
            resumeData: {
                currentBossPhase: this.currentBossPhase, currentEnemyAttackTarget: this.currentEnemyAttackTarget,
                currentAttackingEnemyIndex: this.currentAttackingEnemyIndex, enemyHitCommitted: this.foxEnemyHitCommitted,
                actionHitCommitted: this.foxActionHitCommitted, isBlockPhase: this.isBlockPhase,
                bossTransition: this.foxBossTransition, interruptedMathRecorded: this.foxInterruptedMathRecorded,
                waveWrongAnswerCount: this.waveWrongAnswerCount, lastStandTriggered: this.lastStandTriggered,
                lastAnswerCorrect: this.lastAnswerCorrect, petTargetIndex: this.petTargetIndex,
                playerBFallen: this.playerBFallen, mathBoardContext: this.mathBoardContext,
                pendingDamage: this.pendingDamage, currentBlockPower: this.currentBlockPower,
                blockCorrectCount: this.blockCorrectCount,
                mathBoard: this.mathBoard?.exportCheckpoint() ?? null, petMathProblem: this.petMathProblem, petAttackDamage: this.petAttackDamage,
                personalBonuses: { A: this.personalBonuses.A?.exportCheckpoint(), B: this.personalBonuses.B?.exportCheckpoint() },
                learningBefore: this.learningBefore,
                coopWrongCounts: this.coopSession ? [this.coopSession.playerAWrongCount, this.coopSession.playerBWrongCount] : [0, 0],
                selectedAbilityOwner: this.battleActionDock?.abilityOwner,
                tidalAttacks: this.tidalAttacks, tidalBlessing: this.tidalBlessing, personalBonusBattleId: this.personalBonusBattleId,
            },
        };
    }

    private openFoxBattleSession(): void {
        if (this.mockMode) return;
        const hostSlot = this.isCoopMode ? this.coopSession!.getPlayerASlotIndex() : this.gameState.getActiveSlotIndex();
        const host = this.foxPlayer('A');
        if (hostSlot === null || !host?.gameplayProfileId) return;
        const owners = ((this.isCoopMode ? ['A', 'B'] : ['A']) as FoxOwnerId[]).flatMap(id => {
            const player = this.foxPlayer(id);
            return player?.gameplayProfileId ? [{ id, profileId: player.gameplayProfileId, player }] : [];
        });
        if (!owners.some(owner => owner.player.activePet === CATACOMB_FOX_PET)) return;
        const encounterKey = JSON.stringify([this.encounterId ?? this.battleState.enemies.map(e => e.id),
            this.fromArena ? 'arena' : this.returnScene, this.fromArena ? null : this.returnData]);
        const previous = SaveSystem.load(hostSlot)?.player.foxAbilityBattle;
        if (previous?.ledger.status === 'active' && (previous.encounterKey !== encounterKey
            || JSON.stringify(Object.entries(previous.ledger.owners).map(([id, owner]) => [id, owner?.profileId]).sort())
                !== JSON.stringify(owners.map(owner => [owner.id, owner.profileId]).sort()))) {
            const closed = structuredClone(previous); closed.ledger.status = 'closed'; closed.revision++;
            if (!SaveSystem.writeFoxAbilityCheckpoint(hostSlot, host.gameplayProfileId!, closed,
                { battleId: previous.battleId, revision: previous.revision }, this.gameState.getActiveSlotIndex() === hostSlot
                    ? { player: this.gameState.getPlayer(), mathStats: this.gameState.getMathStats(), timestamp: Date.now() } : undefined)) {
                console.warn('[Fox abilities] Previous expedition could not be closed'); return;
            }
        }
        const opened = BattleFoxAbilitySession.open({ encounterKey, owners,
            capture: () => this.captureFoxCombat(),
            store: {
                read: () => SaveSystem.load(hostSlot)?.player.foxAbilityBattle ?? null,
                write: (next, expected) => SaveSystem.writeFoxAbilityCheckpoint(hostSlot, host.gameplayProfileId!, next, expected,
                    this.gameState.getActiveSlotIndex() === hostSlot
                        ? { player: this.gameState.getPlayer(), mathStats: this.gameState.getMathStats(), timestamp: Date.now() } : undefined),
            },
        });
        if (!opened.ok) { console.warn('[Fox abilities] Checkpoint unavailable:', opened.reason); return; }
        this.foxSession = opened.session;
        if (opened.resumed) {
            this.foxRestoring = true;
            this.foxRestored = opened.combat;
            this.applyFoxCombat(opened.combat);
            const data = opened.combat.resumeData;
            this.foxTurnToken = Number(opened.combat.turnToken) || 0;
            this.currentBossPhase = Number(data.currentBossPhase ?? 0);
            this.waveWrongAnswerCount = Number(data.waveWrongAnswerCount ?? 0);
            this.lastStandTriggered = Boolean(data.lastStandTriggered);
            this.lastAnswerCorrect = data.lastAnswerCorrect !== false;
            this.petTargetIndex = Number(data.petTargetIndex ?? 0);
            this.playerBFallen = Boolean(data.playerBFallen);
            this.currentAttackingEnemyIndex = Number(data.currentAttackingEnemyIndex ?? 0);
            this.currentEnemyAttackTarget = data.currentEnemyAttackTarget === 'B' ? 'B' : 'A';
            this.foxEnemyHitCommitted = Boolean(data.enemyHitCommitted);
            this.foxActionHitCommitted = Boolean(data.actionHitCommitted);
            this.foxBossTransition = (data.bossTransition as BattleScene['foxBossTransition']) ?? null;
            this.foxInterruptedMathRecorded = Boolean(data.interruptedMathRecorded);
            this.pendingDamage = Number(data.pendingDamage ?? 0);
            this.currentBlockPower = Number(data.currentBlockPower ?? 1);
            this.blockCorrectCount = Number(data.blockCorrectCount ?? 0);
            this.isBlockPhase = Boolean(data.isBlockPhase);
            this.mathBoardContext = ['attack', 'block', 'pet'].includes(String(data.mathBoardContext)) ? data.mathBoardContext as 'attack'|'block'|'pet' : null;
            this.petMathProblem = data.petMathProblem as MathProblem | null;
            this.petAttackDamage = Number(data.petAttackDamage ?? 0);
            if (data.tidalAttacks) this.tidalAttacks = data.tidalAttacks as Record<FoxOwnerId, number>;
            if (data.tidalBlessing) this.tidalBlessing = data.tidalBlessing as Record<FoxOwnerId, boolean>;
            if (this.coopSession && Array.isArray(data.coopWrongCounts)) {
                this.coopSession.playerAWrongCount = Number(data.coopWrongCounts[0]);
                this.coopSession.playerBWrongCount = Number(data.coopWrongCounts[1]);
            }
            this.personalBonusBattleId = String(data.personalBonusBattleId ?? this.personalBonusBattleId);
            if (this.isBoss && this.bossPhases[this.currentBossPhase]) {
                this.currentPhaseAbility = this.bossPhases[this.currentBossPhase].ability ?? null;
                this.applyBossPhaseOverrides(this.bossPhases[this.currentBossPhase]);
                this.enemies[0].play(this.getBossAnimKey(0, 'idle'));
            }
        }
    }

    private applyFoxCombat(combat: BattleFoxCombatCheckpoint): void {
        Object.assign(this.battleState, structuredClone(combat.battle));
        this.updateHpBar(this.heroHpBar, this.battleState.playerHp, combat.owners.A?.maxHp ?? this.foxPlayer('A')!.maxHp);
        if (this.heroBHpBar && combat.owners.B) this.updateHpBar(this.heroBHpBar, this.battleState.playerBHp ?? 0, combat.owners.B.maxHp);
        this.battleState.enemies.forEach((enemy, index) => this.enemyHpBars[index]?.setHp(enemy.hp, enemy.maxHp));
        for (const id of ['A', 'B'] as const) {
            const actor = combat.owners[id], p = this.foxPlayer(id);
            if (!actor || !p || JSON.stringify(PreparationSystem.getState(p)) === JSON.stringify(actor.preparation)) continue;
            p.preparation = structuredClone(actor.preparation);
            const slot = this.isCoopMode ? id === 'B' ? this.coopSession!.getPlayerBSlotIndex() : this.coopSession!.getPlayerASlotIndex() : this.gameState.getActiveSlotIndex();
            if (slot === this.gameState.getActiveSlotIndex()) this.gameState.save();
            else if (slot !== null) { const saved = SaveSystem.load(slot); if (saved) SaveSystem.save(slot, p, saved.mathStats); }
        }
        this.refreshActivePreparationIndicator();
    }

    private syncBattleActorsForBoard(): void {
        const foxOverlay = Boolean(this.foxBusy || this.foxTargetOwner);
        const hidden = Boolean(this.mathBoardContext && this.mathBoard?.getContainer().visible
            && this.mathBoard.getContainer().alpha > .01 && !foxOverlay);
        this.arenaAtmosphere?.setMathActive(hidden || foxOverlay);
        // The board's entrance may finish after the picker opened. Keep late
        // turn labels and ordinary target markers out of the ability overlay.
        this.coopTurnLabel?.setVisible(!foxOverlay);
        if (hidden || foxOverlay) { this.targetIndicator?.setVisible(false); this.hidePetTargetIndicator(); }
        if (hidden === this.actorsHiddenByBoard) return;
        this.actorsHiddenByBoard = hidden;
        [this.heroContainer, this.heroBContainer, this.petContainer, this.petBContainer, ...this.enemyContainers]
            .forEach(actor => actor?.setVisible(!hidden));
        this.heroHpBar?.setVisible(!hidden); this.heroBHpBar?.setVisible(!hidden);
        this.enemyHpBars.forEach((hud, index) => hud.setVisible(!hidden && this.battleState.enemies[index].hp > 0));
    }

    private checkpointFoxCombat(): void {
        if (!this.foxSession || this.foxRestoring || this.foxSession.snapshot().ledger.status !== 'active') return;
        if (!this.foxSession.checkpointCombat()) console.warn('[Fox abilities] Combat checkpoint could not be saved');
    }

    /** Restore the committed result, never replay a consumed ability or an applied hit. */
    private resumeFoxBattle(): void {
        const saved = this.foxRestored!;
        const data = saved.resumeData;
        this.awaitingPracticeChoice = false;
        this.learningBefore = Array.isArray(data.learningBefore) ? data.learningBefore as ActivitySnapshot[] : [];
        if (this.isCoopMode) {
            if (saved.activeOwner === 'B') this.coopSession!.activatePlayerB();
            else this.coopSession!.activatePlayerA();
        }
        for (const owner of (this.isCoopMode ? ['A', 'B'] : ['A']) as FoxOwnerId[]) {
            const mastery = this.isCoopMode ? owner === 'A' ? this.coopSession!.getPlayerAMasteryData() : this.coopSession!.getPlayerBMasteryData()
                : this.gameState.getMasteryData();
            if (!mastery) continue;
            this.personalBonuses[owner] = new PersonalBattleBonuses(mastery, CoopSessionManager.getInstance().getFoxProgressForMastery(mastery), 'resume');
            const bonus = (data.personalBonuses as Partial<Record<FoxOwnerId, PersonalBattleBonusCheckpoint>> | undefined)?.[owner];
            if (bonus) this.personalBonuses[owner]!.restoreCheckpoint(bonus);
            this.keepPracticeTarget(mastery, this.learningBefore[owner === 'A' ? 0 : 1]?.selection);
        }
        this.battleState.enemies.forEach((enemy, i) => {
            if (enemy.hp <= 0) { this.enemyContainers[i].setAlpha(0); this.enemyHpBars[i].setVisible(false); }
        });
        if (this.battleState.playerHp <= 0) this.heroContainer.setAlpha(.4);
        if ((this.battleState.playerBHp ?? 1) <= 0) this.heroBContainer?.setAlpha(.4);
        this.registry.set('playerLevel', this.gameState.getPlayer().level);
        this.mathEngine.reloadStats();
        this.foxRestoring = false;
        if (this.foxBossTransition) {
            this.enemyContainers[0].setAlpha(1); this.enemyHpBars[0].setVisible(true);
            if (this.foxBossTransition.applied) { this.foxBossTransition = null; this.setPhase('enemy_turn'); }
            else this.showBossPhaseOverlay(this.bossPhases[this.currentBossPhase], this.foxBossTransition.healAmount, this.foxBossTransition.healPercent);
            this.foxRestored = null;
            return;
        }
        if (!this.battleState.enemies.some(enemy => enemy.hp > 0)) {
            this.finishFoxBattleIfWon(); this.foxRestored = null; return;
        }
        const board = data.mathBoard as MathBoardCheckpoint | null;
        const phase = saved.battle.phase;
        if (board && !board.completionDelivered && this.mathBoardContext) {
            const options = this.getComparisonBoardOptions(this.getCoopSafeMasterySystem());
            if (this.mathBoardContext === 'pet') {
                this.petMathProblem = board.problems[0];
                this.mathBoard.showSingle(this.petMathProblem, this.onPetMathComplete.bind(this), options);
            }
            if (this.isBlockPhase) this.blockPhaseResumeCallback = () => {
                this.deliverArenaDefenseImpact(); this.returnEnemyToPosition(this.currentAttackingEnemyIndex);
            };
            this.mathBoard.restoreCheckpoint(board, options);
        } else if (phase === 'enemy_turn' || phase === 'enemy_attack' || phase === 'player_defend') {
            if (this.foxEnemyHitCommitted) this.returnEnemyToPosition(this.currentAttackingEnemyIndex);
            else this.playEnemyAttack();
        } else if (this.foxActionHitCommitted && (phase.endsWith('_attack') || phase === 'pet_math' || phase === 'pet_b_math')) {
            this.setPhase(phase.startsWith('pet_b') ? this.turnManager.nextPhaseAfterPetBAction()
                : phase.startsWith('pet_') ? this.turnManager.nextPhaseAfterPetAction()
                : phase.startsWith('player_b') ? this.turnManager.nextPhaseAfterPlayerB() : this.turnManager.nextPhaseAfterPlayerAttack());
        } else {
            // Idle turns and pre-hit animations are safe to enter again.
            this.turnManager.setPhase(phase);
        }
        this.foxRestored = null;
        this.battleActionDock.abilityPanel.restoreSelection(data.selectedAbilityOwner === 'B' ? 'B' : 'A', String(this.foxTurnToken));
        this.renderBattleActionDock();
        this.checkpointFoxCombat();
    }

    private useFoxAbility(owner: FoxOwnerId, ability: FoxAbilityId, targetIndex?: number): void {
        if (!this.foxSession || this.foxBusy || this.foxTargetOwner || this.pauseMenu?.isPaused()) return;
        if (this.foxSession.readOwner(owner)[ability].disabledReason !== null) {
            this.mathBoard.getContainer().setAlpha(1); this.mathBoard.resume('fox-ability');
            this.renderBattleActionDock(); return;
        }
        this.mathBoard.suspend('fox-ability');
        if (ability === 'strike' && targetIndex === undefined) {
            this.foxTargetOwner = owner;
            this.openFoxTargetPicker(owner);
            this.renderBattleActionDock();
            return;
        }
        const key = targetIndex === undefined ? undefined : `${this.currentBossPhase}:${this.battleState.enemies[targetIndex]?.id}`;
        const result = this.foxSession.useAbility(owner, ability, key);
        if (!result.ok) {
            this.mathBoard.getContainer().setAlpha(1); this.mathBoard.resume('fox-ability');
            this.renderBattleActionDock(); return;
        }
        this.applyFoxCombat(result.combat);
        this.foxBusy = true;
        this.mathBoard.getContainer().setAlpha(0);
        this.renderBattleActionDock();
        const target = targetIndex === undefined ? owner === 'B' ? this.heroB! : this.hero : this.enemies[targetIndex];
        const source = owner === 'B' ? this.petBSprite! : this.petSprite!;
        const impactId = `fox:${++this.arenaImpactSequence}`;
        this.foxEffects.play(ability, owner, source, target, result.effect.amount, () => {
            const finish = () => {
                this.foxBusy = false;
                if (!this.finishFoxBattleIfWon()) {
                    this.getCurrentEnemyIndex();
                    if (this.battleState.enemies[this.petTargetIndex]?.hp <= 0) this.petTargetIndex = this.findNextAliveEnemy(-1);
                    this.mathBoard.getContainer().setAlpha(1);
                    this.mathBoard.resume('fox-ability');
                    if (this.battleState.phase === 'player_turn' || this.battleState.phase === 'player_b_turn') this.updateTargetIndicator();
                    if (this.battleState.phase === 'pet_turn' || this.battleState.phase === 'pet_b_turn') this.updatePetTargetIndicator();
                    this.checkpointFoxCombat(); this.renderBattleActionDock();
                }
            };
            if (targetIndex !== undefined && this.battleState.enemies[targetIndex].hp <= 0) {
                this.enemyHpBars[targetIndex].setVisible(false);
                this.playEnemyDeathAndFade(targetIndex, this.enemies[targetIndex], this.enemyAnimPrefixes[targetIndex], finish);
            } else finish();
        }, () => {
            if (ability === 'strike' && targetIndex !== undefined) {
                const at = this.enemyContainers[targetIndex];
                this.arenaAtmosphere?.playImpact({id:impactId,x:at.x,y:at.y+55,damage:result.effect.amount,blocked:0});
            }
        });
    }

    private openFoxTargetPicker(owner: FoxOwnerId): void {
        this.mathBoard.getContainer().setAlpha(0);
        const root = this.add.container(0, 0).setDepth(this.foxTargetLayout.cancel.depth).setName('foxTargetPicker');
        this.foxTargetOverlay = root;
        // One stable input veil prevents a target tap from also starting a normal attack.
        const veil = this.add.rectangle(640, 360, 1280, 720, 0x031522, .3).setInteractive();
        root.add(veil);
        const hint = this.foxTargetLayout.hint;
        root.add([dockImage(this, 'battle-dock-round-v3', hint), dockImage(this, 'battle-dock-strike-active-v3', { ...hint, width: hint.width * .7, height: hint.height * .7 })]);
        this.targetIndicator.setVisible(false); this.hidePetTargetIndicator();
        this.coopTurnLabel?.setVisible(false);
        this.enemyHpBars.forEach(hud => hud.setSelected(false));
        const cancel = new BattleDockControl(this, this.foxTargetLayout.cancel, 'foxCancelTarget', 'battle-dock-round-v3',
            'battle-dock-gem-v3', 'battle-dock-gem-v3', () => this.cancelFoxTarget());
        cancel.normalIcon.setVisible(false); cancel.activeIcon.setVisible(false);
        cancel.surface.add(this.add.graphics().lineStyle(5, 0xffe8a5).lineBetween(-13, -13, 13, 13).lineBetween(-13, 13, 13, -13));
        cancel.setEnabled(true); root.add(cancel.root);
        const color = this.battleIdentity(owner).color;
        this.battleState.enemies.forEach((enemy, index) => {
            if (enemy.hp <= 0) return;
            const hud = this.enemyHpBars[index];
            const target = this.add.container(hud.root.x, hud.root.y + 56).setSize(80, 80).setName(`foxTarget${index}`)
                .setInteractive({ useHandCursor: true });
            const frame = dockImage(this, 'battle-dock-round-v3', { x: 0, y: 0, width: 80, height: 80 });
            const symbol = dockImage(this, 'battle-dock-strike-active-v3', { x: 0, y: 0, width: 56, height: 56 });
            const outline = this.add.graphics().lineStyle(3, color, 1).strokeCircle(0, 0, 39)
                .fillStyle(color).fillTriangle(-8, 43, 8, 43, 0, 53);
            target.add([frame, symbol, outline]); root.add(target);
            target.on('pointerdown', () => target.setData('pressed', true));
            target.on('pointerout', () => target.setData('pressed', false));
            target.on('pointerup', () => { if (target.getData('pressed')) this.confirmFoxTarget(index); });
        });
    }

    private confirmFoxTarget(index: number): void {
        const owner = this.foxTargetOwner;
        if (!owner || this.pauseMenu?.isPaused() || this.battleState.enemies[index]?.hp <= 0) return;
        this.foxTargetOwner = null; this.foxTargetOverlay?.destroy(true); this.foxTargetOverlay = null;
        this.useFoxAbility(owner, 'strike', index);
    }

    private cancelFoxTarget(): void {
        this.foxTargetOwner = null; this.foxTargetOverlay?.destroy(true); this.foxTargetOverlay = null;
        this.mathBoard.getContainer().setAlpha(1); this.mathBoard.resume('fox-ability');
        if (this.battleState.phase === 'player_turn' || this.battleState.phase === 'player_b_turn') this.updateTargetIndicator();
        if (this.battleState.phase === 'pet_turn' || this.battleState.phase === 'pet_b_turn') this.updatePetTargetIndicator();
        this.renderBattleActionDock(); this.checkpointFoxCombat();
    }

    private finishFoxBattleIfWon(): boolean {
        if (this.battleState.enemies.some(enemy => enemy.hp > 0)) return false;
        // Accepted answers still count when an instant strike finishes the battle;
        // the unfinished question is never turned into a correct answer.
        const board = this.mathBoard.exportCheckpoint() ?? this.foxRestored?.resumeData.mathBoard as MathBoardCheckpoint | null;
        if (board && !board.completionDelivered) this.recordInterruptedFoxAnswers(board);
        this.mathBoardContext = null; this.mathBoard.hide(); this.mathBoard.resume('fox-ability');
        this.hidePetTargetIndicator(); this.targetIndicator.setVisible(false);
        if (this.isBoss && this.currentBossPhase < this.bossPhases.length - 1) this.triggerBossPhaseTransition();
        else this.setPhase('victory');
        return true;
    }

    private recordInterruptedFoxAnswers(board: MathBoardCheckpoint): void {
        if (this.mockMode || !board.results.length || this.foxInterruptedMathRecorded) return;
        this.foxInterruptedMathRecorded = true;
        const mastery = this.getCoopSafeMasterySystem();
        board.results.forEach((correct, index) => {
            const problem = board.problems[index];
            const context = problem.source === 'pet' ? 'battle_pet' : problem.source === 'sword' ? 'battle_sword' : 'battle';
            if (this.isCoopMode) this.mathEngine.reloadStats();
            this.mathEngine.recordResultForProblem(problem.id, correct);
            if (problem.masteryKey) mastery.recordSolve(problem.masteryKey, correct, board.timings[index], context, board.assisted[index]);
            if (problem.comparisonMeta) mastery.recordComparisonSolve(problem, correct, board.timings[index], board.assisted[index]);
            if (!correct && this.fromArena) {
                this.waveWrongAnswerCount++;
                if (this.isCoopMode && this.coopSession) {
                    if (this.coopSession.getActivePlayer() === 'B') this.coopSession.playerBWrongCount++;
                    else this.coopSession.playerAWrongCount++;
                }
            }
        });
        if (this.isCoopMode) this.coopSession?.persistActiveMasteryProgress();
        else this.gameState.save();
        this.checkpointFoxCombat();
    }

    private foxPanelState(visible: boolean): FoxAbilityPanelState {
        const owners: FoxAbilityPanelState['owners'] = [];
        for (const id of (this.isCoopMode ? ['A', 'B'] : ['A']) as FoxOwnerId[]) {
            const p = this.foxPlayer(id);
            if (!p || p.activePet !== CATACOMB_FOX_PET) continue;
            const power = getFoxJourney(p).powers;
            const abilities = this.foxSession?.readOwner(id) ?? Object.fromEntries(FOX_ABILITY_IDS.map(ability => [ability,
                { unlocked: power[ability] > 0, power: power[ability], used: false,
                    disabledReason: power[ability] > 0 ? 'busy' : 'locked' }])) as Record<FoxAbilityId, FoxAbilityState>;
            owners.push({ id, identity: this.battleIdentity(id),
                foxPortrait: outfitPortrait(this, (id === 'B' ? this.equippedPetBDef : this.equippedPetDef)?.spriteKey === 'companion-fox-01-idle-sheet'
                    ? 'battle-dock-fox-01-head-v3' : 'companion-fox-01-idle-sheet-portrait', p.heroLook), abilities });
        }
        return { owners, turnOwner: this.isCoopMode ? this.coopSession!.getActivePlayer() : 'A', turnToken: String(this.foxTurnToken),
            visible, selectionEnabled: visible && !this.pauseMenu?.isPaused() && !this.foxBusy && !this.foxTargetOwner };
    }

    private createPetCompanion(player: PlayerState, petX: number, petY: number): void {
        // Reset pet references
        this.petContainer = null;
        this.petSprite = null;
        this.equippedPetDef = null;

        if (this.mockMode) return;
        if (!player.activePet) return;

        // Get pet definition
        const petsData = this.cache.json.get('pets') as PetDefinition[];
        const petDef = petsData.find(p => p.id === player.activePet);
        if (!petDef) return;

        this.equippedPetDef = { ...petDef, damageMultiplier: getPetAttackPower(petDef, player) };

        // Create pet container at the specified position
        this.petContainer = this.add.container(petX, petY);

        if (this.returnScene === 'UnderwaterRoomScene' && hasActiveFox(player)) {
            this.petSprite = this.add.existing(new RuneFishSprite(this, player, 104, 0));
            this.petContainer.add(this.petSprite.play(`${petDef.animPrefix}-idle`));
            return;
        }

        // Get pet scale from definition
        const PET_BASE_SCALE = 0.5;
        const petScale = (petDef.scale ?? 1.0) * PET_BASE_SCALE;

        // Create pet sprite - flipped horizontally (facing right like hero)
        // Use spriteKey (spritesheet) with frame 0, then play idle animation
        this.petSprite = this.add.sprite(0, 0, petDef.spriteKey, 0)
            .setScale(petScale)
            .setFlipX(true);  // Flip to face right (same direction as hero)

        // Play idle animation if it exists
        const idleAnim = `${petDef.animPrefix}-idle`;
        if (this.anims.exists(idleAnim)) {
            this.petSprite.play(idleAnim);
        }

        wearLook(this.petSprite, player);
        this.petContainer.add(this.petSprite);
    }

    /**
     * Co-op: Create Player B's hero and pet.
     * Swaps to Player B's context, reads their data, creates sprites, swaps back.
     */
    private createPlayerBHero(spawnPoints: any, referenceSpawnPoints: any): void {
        if (!this.coopSession) return;

        // Swap to Player B to read their data
        this.coopSession.activatePlayerB();
        const playerB = this.gameState.getPlayer();

        // Player B spawn position
        const heroBX = spawnPoints?.playerB?.x ?? 230;
        const heroBY = spawnPoints?.playerB?.y ?? 520;

        // Get Player B's sprite config
        this.heroBSpriteConfig = getPlayerSpriteConfig(playerB.characterType);
        const charactersData = this.cache.json.get('characters') as Array<{ id: string; scale?: number }>;
        const charDefB = charactersData?.find(c => c.id === playerB.characterType);
        const heroScale = (charDefB?.scale ?? 1.0) * 1.0;

        // Store Player B's battle HP
        this.battleState.playerBHp = playerB.hp;
        this.battleState.playerBMaxHp = playerB.maxHp;
        this.coopSession.playerBBattleHp = playerB.hp;
        this.coopSession.playerBMaxHp = playerB.maxHp;

        // Create Player B hero container
        this.heroBContainer = this.add.container(heroBX, heroBY);
        this.heroB = this.createHeroSprite(playerB, this.heroBSpriteConfig, heroScale, 8);
        wearLook(this.heroB, playerB);
        this.heroBContainer.add(this.heroB);
        const referencePlayerB = referenceSpawnPoints?.playerB ?? { x: 340, y: 539 };
        this.heroBHpBar = this.createActorStatusHud(
            'battlePlayerStatusHostB',
            this.heroBContainer,
            this.heroB,
            referencePlayerB,
            playerB.hp,
            playerB.maxHp,
            0x57cfea,
            'player',
            true,
            0x72ddff,
            270,
        );
        this.speedChargeBarB = this.heroBHpBar.speedChargeBar;
        this.speedChargeBarB?.setVisible(false);

        // Create Player B's pet — use spawn points if available, else offset from hero
        const petBX = spawnPoints?.petB?.x ?? (heroBX - 60);
        const petBY = spawnPoints?.petB?.y ?? (heroBY + 40);
        this.createPlayerBPet(playerB, petBX, petBY);

        // Swap back to Player A
        this.coopSession.activatePlayerA();
        const playerA = this.gameState.getPlayer();

        // Also store Player A's battle HP in coop session
        this.coopSession.playerABattleHp = this.battleState.playerHp;
        this.coopSession.playerAMaxHp = playerA.maxHp;
    }

    private createPreparationIndicators(): void {
        const host = this.consumeHudPoint('battlePreparationHost', {
            x: 96,
            y: 640,
            depth: 80,
            width: 112,
            height: 116,
        });
        this.preparationIndicatorA = new BattlePreparationHud(this, {
            ...host,
            name: 'battlePreparationStatusA',
        });
        this.renderPreparationIndicator(this.preparationIndicatorA, this.gameState.getPlayer());

        if (!this.isCoopMode || !this.coopSession) return;

        this.preparationIndicatorB = new BattlePreparationHud(this, {
            ...host,
            name: 'battlePreparationStatusB',
        });

        this.coopSession.activatePlayerB();
        this.renderPreparationIndicator(this.preparationIndicatorB, this.gameState.getPlayer());
        this.coopSession.activatePlayerA();
        this.syncPreparationIndicatorVisibility();
    }

    private renderPreparationIndicator(
        indicator: BattlePreparationHud | null,
        player: PlayerState,
    ): void {
        if (!indicator) return;
        const state = PreparationSystem.getState(player);
        indicator.setState(state.kind, state.charges, false);
    }

    private refreshActivePreparationIndicator(): void {
        const activeIndicator = this.isCoopMode && this.coopSession?.getActivePlayer() === 'B'
            ? this.preparationIndicatorB
            : this.preparationIndicatorA;
        this.renderPreparationIndicator(activeIndicator, this.gameState.getPlayer());
        this.syncPreparationIndicatorVisibility();
    }

    private syncPreparationIndicatorVisibility(): void {
        const activeB = this.isCoopMode && this.coopSession?.getActivePlayer() === 'B';
        this.preparationIndicatorA?.setVisible(!activeB);
        this.preparationIndicatorB?.setVisible(Boolean(activeB));
    }

    private showPreparationEffect(kind: PreparationKind, bonus: number): void {
        const isSword = kind === 'sword';
        const effectText = this.add.text(
            640,
            135,
            isSword ? `OSTRÝ MEČ  +${bonus}` : `NABITÝ ŠTÍT  +${bonus}`,
            {
                fontSize: '27px',
                fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
                color: isSword ? '#ffd37a' : '#71e5ff',
                fontStyle: 'bold',
                stroke: '#1a1008',
                strokeThickness: 5,
            },
        ).setOrigin(0.5).setDepth(210).setAlpha(0).setScale(0.72);

        this.tweens.add({
            targets: effectText,
            alpha: 1,
            scale: 1,
            y: 115,
            duration: 240,
            ease: 'Back.easeOut',
            onComplete: () => {
                this.tweens.add({
                    targets: effectText,
                    alpha: 0,
                    y: 85,
                    duration: 650,
                    delay: 420,
                    onComplete: () => effectText.destroy(),
                });
            },
        });
    }

    /**
     * Co-op: Create Player B's pet companion.
     */
    private createPlayerBPet(playerB: PlayerState, petX: number, petY: number): void {
        this.petBContainer = null;
        this.petBSprite = null;
        this.equippedPetBDef = null;

        if (!playerB.activePet) return;

        const petsData = this.cache.json.get('pets') as PetDefinition[];
        const petDef = petsData.find(p => p.id === playerB.activePet);
        if (!petDef) return;

        this.equippedPetBDef = { ...petDef, damageMultiplier: getPetAttackPower(petDef, playerB) };

        this.petBContainer = this.add.container(petX, petY);
        if (this.returnScene === 'UnderwaterRoomScene' && hasActiveFox(playerB)) {
            this.petBSprite = this.add.existing(new RuneFishSprite(this, playerB, 104, 1));
            this.petBContainer.add(this.petBSprite.play(`${petDef.animPrefix}-idle`));
            return;
        }
        const PET_BASE_SCALE = 0.5;
        const petScale = (petDef.scale ?? 1.0) * PET_BASE_SCALE;

        this.petBSprite = this.add.sprite(0, 0, petDef.spriteKey, 0)
            .setScale(petScale)
            .setFlipX(true);

        const idleAnim = `${petDef.animPrefix}-idle`;
        if (this.anims.exists(idleAnim)) {
            this.petBSprite.play(idleAnim);
        }

        wearLook(this.petBSprite, playerB);
        this.petBContainer.add(this.petBSprite);
    }

    /**
     * Return pet to its starting position after attack
     */
    private returnPetToPosition(startX: number, startY: number, onComplete: () => void): void {
        const activePet = this.getActivePet();
        const container = activePet.container;
        if (!container) {
            onComplete();
            return;
        }

        this.tweens.add({
            targets: container,
            x: startX,
            y: startY,
            duration: 300,
            ease: 'Quad.easeIn',
            onComplete: () => {
                container.setDepth(this.getRestingDepth(container));
                onComplete();
            }
        });
    }

    /**
     * Compute resting depth from Y position.
     * Higher Y = higher depth = visually in front (2.5D perspective).
     * Maps Y range [400..700] to depth range [1..30], below UI at 50+.
     */
    private computeRestingDepth(y: number): number {
        return Phaser.Math.Clamp(Math.floor((y - 400) / 10) + 1, 1, 40);
    }

    /**
     * Compute and assign resting depths for all battle entities based on Y position.
     * Called once after all entities (heroes, pets, enemies) are created.
     */
    private assignYBasedDepths(): void {
        this.entityRestingDepths.clear();

        const entities: Phaser.GameObjects.Container[] = [this.heroContainer];
        if (this.petContainer) entities.push(this.petContainer);
        if (this.heroBContainer) entities.push(this.heroBContainer);
        if (this.petBContainer) entities.push(this.petBContainer);
        this.enemyContainers.forEach(c => entities.push(c));

        for (const container of entities) {
            const depth = this.computeRestingDepth(container.y);
            this.entityRestingDepths.set(container, depth);
            container.setDepth(depth);
        }
    }

    /**
     * Get stored resting depth for an entity container.
     * Falls back to computing from current Y if not found.
     */
    private getRestingDepth(container: Phaser.GameObjects.Container): number {
        return this.entityRestingDepths.get(container) ?? this.computeRestingDepth(container.y);
    }

    /** Get the active pet's definition, container, and sprite based on whose turn it is */
    private getActivePet(): { def: PetDefinition | null; container: Phaser.GameObjects.Container | null; sprite: Phaser.GameObjects.Sprite | null } {
        const isPetB = this.battleState.phase === 'pet_b_turn' || this.battleState.phase === 'pet_b_math' || this.battleState.phase === 'pet_b_attack';
        if (isPetB) {
            return { def: this.equippedPetBDef, container: this.petBContainer, sprite: this.petBSprite };
        }
        return { def: this.equippedPetDef, container: this.petContainer, sprite: this.petSprite };
    }

    /**
     * Show pet's dedicated math problem
     */
    private showPetMathProblem(): void {
        const activePet = this.getActivePet();
        if (!activePet.def) {
            this.transitionAfterPetAction();
            return;
        }

        // Show active highlight on pet
        if (activePet.container) {
            this.showActiveHighlight(activePet.container.x, activePet.container.y + 30);
        }

        // Generate pet's single problem from mastery pool
        this.petMathProblem = this.generatePetProblemFromPool(activePet.def);

        if (!this.petMathProblem) {
            this.transitionAfterPetAction();
            return;
        }

        // Show in MathBoard with pet styling
        this.mathBoardContext = 'pet';
        this.mathBoard.showSingle(this.petMathProblem, this.onPetMathComplete.bind(this),
            this.getComparisonBoardOptions(this.getCoopSafeMasterySystem()));
    }

    /**
     * Handle pet math problem completion
     */
    private onPetMathComplete(isCorrect: boolean, responseTimeMs: number, assisted = false, damage = this.petMathProblem?.damageMultiplier ?? 1): void {
        this.petAttackDamage = damage;
        this.mathBoardContext = null;
        this.mathBoard.hide();
        this.hideActiveHighlight();

        if (this.petMathProblem && !this.mockMode) {
            this.mathEngine.recordResultForProblem(this.petMathProblem.id, isCorrect);

            // Record to mastery system if this was a mastery problem
            if (this.petMathProblem.masteryKey) {
                this.getCoopSafeMasterySystem().recordSolve(
                    this.petMathProblem.masteryKey,
                    isCorrect,
                    responseTimeMs,
                    'battle_pet',
                    assisted,
                );
            }
            if (this.petMathProblem.comparisonMeta) {
                this.getCoopSafeMasterySystem().recordComparisonSolve(this.petMathProblem, isCorrect, responseTimeMs, assisted);
                if (!this.isCoopMode) this.gameState.save();
            }
            if (this.isCoopMode) this.coopSession?.persistActiveMasteryProgress();
        }

        // Track wrong answers for arena perfect wave calculation
        if (this.fromArena && !isCorrect) {
            this.waveWrongAnswerCount++;
            if (this.isCoopMode && this.coopSession) {
                if (this.coopSession.getActivePlayer() === 'A') {
                    this.coopSession.playerAWrongCount++;
                } else {
                    this.coopSession.playerBWrongCount++;
                }
            }
        }

        const isPetB = this.battleState.phase === 'pet_b_math';
        if (isCorrect) {
            this.setPhase(isPetB ? 'pet_b_attack' : 'pet_attack');
        } else {
            // Pet misses turn
            this.foxActionHitCommitted = true; this.checkpointFoxCombat();
            this.showPetMissMessage();
            if (isPetB) {
                this.time.delayedCall(500, () => this.setPhase(this.turnManager.nextPhaseAfterPetBAction()));
            } else {
                this.time.delayedCall(500, () => this.transitionAfterPetAction());
            }
        }
    }

    /**
     * Show "miss" message for pet
     */
    private showPetMissMessage(): void {
        const activePet = this.getActivePet();
        if (!activePet.container) return;

        const missText = this.add.text(activePet.container.x, activePet.container.y - 50, 'VEDLE!', {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaaaa',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
        }).setOrigin(0.5);

        this.tweens.add({
            targets: missText,
            y: missText.y - 30,
            alpha: 0,
            duration: 600,
            onComplete: () => missText.destroy(),
        });
    }

    /**
     * Execute pet's attack
     */
    private executePetAttack(): void {
        const activePet = this.getActivePet();
        if (!activePet.def || !this.petMathProblem) {
            this.transitionAfterPetAction();
            return;
        }

        // The problem already carries this owner's complete pet attack, including training.
        const damage = this.petAttackDamage;
        const targetIdx = this.petTargetIndex;

        // Check for spell attack effect (like Bodlina's lightning)
        if (activePet.def.attackEffect) {
            this.playPetSpellAttack(targetIdx, damage, () => {
                this.transitionAfterPetAction();
            });
        } else {
            this.playPetMeleeAttack(targetIdx, damage, () => {
                this.transitionAfterPetAction();
            });
        }
    }

    /**
     * Play pet melee attack (same as original playPetAttack but with damage)
     */
    private playPetMeleeAttack(targetIdx: number, damage: number, onComplete: () => void): void {
        const activePet = this.getActivePet();
        if (!activePet.sprite || !activePet.def || !activePet.container) {
            onComplete();
            return;
        }

        const enemyContainer = this.enemyContainers[targetIdx];
        if (!enemyContainer) {
            onComplete();
            return;
        }

        const animPrefix = activePet.def.animPrefix;
        const startX = activePet.container.x;
        const startY = activePet.container.y;

        // Target position - offset slightly to the left of enemy
        const targetX = enemyContainer.x - 40;
        const targetY = enemyContainer.y;

        // Get movement data from pet's attack animation definition
        const attackAnimDef = this.animationDefs[`${animPrefix}-attack`];
        const movement = attackAnimDef?.movement;
        const moveDuration = movement?.duration || 300;

        // Pet appears on top during attack
        activePet.container.setDepth(BattleScene.ATTACK_DEPTH);

        // Play attack animation immediately during approach
        const attackAnim = `${animPrefix}-attack`;
        const hasAttack = this.anims.exists(attackAnim);
        let animationDone = !hasAttack || !movement?.waitForComplete;
        let arrived = false;
        let returning = false;
        const returnWhenReady = () => {
            if (!arrived || !animationDone || returning) return;
            returning = true;
            this.time.delayedCall(100, () => {
                activePet.sprite!.play(`${animPrefix}-idle`);
                this.returnPetToPosition(startX, startY, onComplete);
            });
        };
        if (!animationDone) activePet.sprite.once(`animationcomplete-${attackAnim}`, () => {
            animationDone = true;
            returnWhenReady();
        });
        if (hasAttack) {
            activePet.sprite.play(attackAnim);
        }

        // Move to enemy position
        this.tweens.add({
            targets: activePet.container,
            x: targetX,
            y: targetY,
            duration: moveDuration,
            ease: movement?.ease || 'Quad.easeOut',
            onComplete: () => {
                // Apply damage
                this.applyPetDamageToEnemy(targetIdx, damage);
                arrived = true;
                returnWhenReady();
            }
        });
    }

    /**
     * Play pet spell attack (lightning for Bodlina)
     */
    private playPetSpellAttack(targetIdx: number, damage: number, onComplete: () => void): void {
        const activePet = this.getActivePet();
        if (!activePet.sprite || !activePet.def || !activePet.container) {
            onComplete();
            return;
        }

        const enemyContainer = this.enemyContainers[targetIdx];
        if (!enemyContainer) {
            onComplete();
            return;
        }

        const animPrefix = activePet.def.animPrefix;
        const attackEffect = activePet.def.attackEffect;

        // Play attack animation in place (pet doesn't move for spells)
        const attackAnim = `${animPrefix}-attack`;
        if (this.anims.exists(attackAnim)) {
            activePet.sprite.play(attackAnim);
        }

        // Play effect based on type
        if (attackEffect?.type === 'lightning') {
            const tintColor = attackEffect.tint ? parseInt(attackEffect.tint, 16) : 0x44ff44;
            this.playLightningEffect(
                activePet.container.x,
                activePet.container.y - 30,
                enemyContainer.x,
                enemyContainer.y,
                tintColor,
                () => {
                    // Apply damage after effect
                    this.applyPetDamageToEnemy(targetIdx, damage);

                    // Return to idle
                    this.time.delayedCall(200, () => {
                        activePet.sprite!.play(`${animPrefix}-idle`);
                        onComplete();
                    });
                }
            );
        } else {
            // Fallback to melee if effect type not recognized
            this.playPetMeleeAttack(targetIdx, damage, onComplete);
        }
    }

    /**
     * Play lightning effect from start to end position
     */
    private playLightningEffect(
        startX: number,
        startY: number,
        endX: number,
        endY: number,
        tintColor: number,
        onComplete: () => void
    ): void {
        const graphics = this.add.graphics();
        graphics.setDepth(50);

        // Generate jagged lightning path with 12 segments
        const segments = 12;
        const points: { x: number; y: number }[] = [{ x: startX, y: startY }];

        for (let i = 1; i < segments; i++) {
            const t = i / segments;
            const baseX = startX + (endX - startX) * t;
            const baseY = startY + (endY - startY) * t;

            // Add random offset (±35 perpendicular, ±25 parallel)
            const perpOffset = (Math.random() - 0.5) * 70;
            const paraOffset = (Math.random() - 0.5) * 50;

            // Calculate perpendicular direction
            const dx = endX - startX;
            const dy = endY - startY;
            const len = Math.sqrt(dx * dx + dy * dy);
            const perpX = -dy / len;
            const perpY = dx / len;

            points.push({
                x: baseX + perpX * perpOffset + (dx / len) * paraOffset,
                y: baseY + perpY * perpOffset + (dy / len) * paraOffset,
            });
        }
        points.push({ x: endX, y: endY });

        // Draw 4 layers: outer glow (20px), middle (12px), main (6px), core (2px)
        const layers = [
            { width: 20, alpha: 0.2 },
            { width: 12, alpha: 0.4 },
            { width: 6, alpha: 0.8 },
            { width: 2, alpha: 1.0 },
        ];

        layers.forEach(layer => {
            graphics.lineStyle(layer.width, tintColor, layer.alpha);
            graphics.beginPath();
            graphics.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i++) {
                graphics.lineTo(points[i].x, points[i].y);
            }
            graphics.strokePath();
        });

        // Camera shake
        this.cameras.main.shake(100, 0.005);

        // Fade out and destroy
        this.tweens.add({
            targets: graphics,
            alpha: 0,
            duration: 300,
            onComplete: () => {
                graphics.destroy();
                onComplete();
            },
        });
    }

    /**
     * Apply damage from pet to enemy
     */
    private applyPetDamageToEnemy(targetIdx: number, rawDamage: number): void {
        const enemy = this.battleState.enemies[targetIdx];
        const enemyContainer = this.enemyContainers[targetIdx];
        const enemySprite = this.enemies[targetIdx];
        const animPrefix = this.enemyAnimPrefixes[targetIdx];
        const damage = resolveDamageAfterDefense(rawDamage, enemy.defense).damage;

        enemy.hp = Math.max(0, enemy.hp - damage);
        if (damage > 0) sfx(this, 'combat.hit');
        this.arenaAtmosphere?.playImpact({id:`pet:${++this.arenaImpactSequence}`,x:enemyContainer.x,y:enemyContainer.y+55,damage,blocked:0});

        // Check for Last Stand ability (boss survives with 1 HP once)
        if (this.isBoss && enemy.hp <= 0 &&
            this.currentPhaseAbility === 'last_stand' && !this.lastStandTriggered) {
            enemy.hp = 1;
            this.lastStandTriggered = true;
            this.announceLastStand();
        }

        this.foxActionHitCommitted = true; this.checkpointFoxCombat();
        this.updateHpBar(this.enemyHpBars[targetIdx], enemy.hp, enemy.maxHp);

        // Show damage number
        const dmgText = this.add.text(enemyContainer.x, enemyContainer.y - 50, `-${damage}`, {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: '#44ff44', // Green for pet damage
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
        }).setOrigin(0.5);

        this.tweens.add({
            targets: dmgText,
            y: dmgText.y - 30,
            alpha: 0,
            duration: 600,
            onComplete: () => dmgText.destroy(),
        });

        // Enemy hit effect
        if (enemy.hp > 0) {
            const hurtKey = (this.isBoss && targetIdx === 0) ? this.getBossAnimKey(0, 'hurt') : `${animPrefix}-hurt`;
            enemySprite.play(hurtKey);
            enemySprite.setTint(0xff0000);
            this.time.delayedCall(100, () => {
                if (this.isBoss && targetIdx === 0 && this.bossPhaseAnimOverrides.tint) {
                    enemySprite.setTint(this.bossPhaseAnimOverrides.tint);
                } else {
                    enemySprite.clearTint();
                }
            });
            enemySprite.once('animationcomplete', () => {
                if (enemy.hp > 0) {
                    const idleKey = (this.isBoss && targetIdx === 0) ? this.getBossAnimKey(0, 'idle') : `${animPrefix}-idle`;
                    enemySprite.play(idleKey);
                }
            });
        }
    }

    /**
     * Transition to enemy turn after pet attack
     */
    private transitionAfterPetAction(): void {
        const targetIdx = this.petTargetIndex;
        const enemy = this.battleState.enemies[targetIdx];
        const enemySprite = this.enemies[targetIdx];
        const animPrefix = this.enemyAnimPrefixes[targetIdx];

        // Determine next phase based on whether this is Pet A or Pet B
        const isPetB = this.battleState.phase === 'pet_b_attack' || this.battleState.phase === 'pet_b_math';
        const nextPhase = isPetB
            ? this.turnManager.nextPhaseAfterPetBAction()
            : this.turnManager.nextPhaseAfterPetAction();

        // Check if target enemy died from pet attack
        if (enemy.hp <= 0) {
            const allDead = this.battleState.enemies.every(e => e.hp <= 0);

            const afterDeath = () => {
                if (allDead) {
                    this.targetIndicator.setVisible(false);
                    if (this.isBoss && this.currentBossPhase < this.bossPhases.length - 1) {
                        this.triggerBossPhaseTransition();
                    } else {
                        this.setPhase('victory');
                    }
                } else {
                    // Enemies remain — use correct pet phase routing (not always enemy_turn)
                    this.getCurrentEnemyIndex();
                    this.updateTargetIndicator();
                    this.setPhase(nextPhase);
                }
            };

            if (this.isBoss && targetIdx === 0 && this.bossPhaseAnimOverrides.deathSequence?.length) {
                this.playBossDeathSequence(targetIdx, enemySprite, afterDeath);
            } else {
                const deathKey = (this.isBoss && targetIdx === 0) ? this.getBossAnimKey(0, 'death') : `${animPrefix}-death`;
                enemySprite.play(deathKey);
                enemySprite.once('animationcomplete', () => {
                    this.time.delayedCall(1000, () => {
                        this.tweens.add({
                            targets: this.enemyContainers[targetIdx],
                            alpha: 0,
                            duration: 500,
                            onComplete: afterDeath,
                        });
                    });
                });
            }
        } else {
            this.setPhase(nextPhase);
        }
    }

    /**
     * Show active character highlight (pulsing ellipse on ground)
     */
    private showActiveHighlight(x: number, y: number): void {
        this.hideActiveHighlight();

        this.activeHighlight = this.add.graphics();
        this.activeHighlight.setDepth(-2); // Behind characters

        const fillColor = this.activeBattleIdentity().color;

        // Draw ellipse
        this.activeHighlight.fillStyle(fillColor, 0.3);
        this.activeHighlight.fillEllipse(x, y, 80, 30);

        // Pulsing animation
        this.activeHighlightTween = this.tweens.add({
            targets: this.activeHighlight,
            alpha: { from: 0.6, to: 0.2 },
            duration: 600,
            yoyo: true,
            repeat: -1,
        });
    }

    /**
     * Hide active character highlight
     */
    private hideActiveHighlight(): void {
        if (this.activeHighlightTween) {
            this.activeHighlightTween.stop();
            this.activeHighlightTween = null;
        }
        if (this.activeHighlight) {
            this.activeHighlight.destroy();
            this.activeHighlight = null;
        }
    }

    /**
     * Play hero defense animation when player successfully blocks damage
     */
    private playHeroDefense(): void {
        const isTargetB = this.isCoopMode && this.currentEnemyAttackTarget === 'B';
        const targetHero = (isTargetB && this.heroB) ? this.heroB : this.hero;
        const targetConfig = (isTargetB && this.heroBSpriteConfig) ? this.heroBSpriteConfig : this.playerSpriteConfig;

        targetHero.play(targetConfig.defendAnim);

        // Blue tint for defense effect
        targetHero.setTint(0x4488ff);
        this.time.delayedCall(200, () => targetHero.clearTint());

        // Return to idle when animation completes
        targetHero.once('animationcomplete', () => {
            targetHero.play(targetConfig.idleAnim);
        });
    }

    private quitBattleToMenu(): void {
        // Close while both save slots and their identities are still available.
        if (this.foxSession && !this.foxSession.close()) {
            this.showFoxSaveRetry(() => this.foxSession!.close(), () => this.quitBattleToMenu());
            return;
        }
        this.mathBoard.hide();
        if (this.isCoopMode) this.coopSession?.endSession();
        const player = this.gameState.getPlayer();
        if (player.arena.isActive) { player.arena.isActive = false; player.hp = player.arena.playerHpAtStart; }
        this.gameState.save(); this.scene.start('MenuScene');
    }

    private setupDebugger(): void {
        this.debugger = new SceneDebugger(this, 'BattleScene');

        // Create pause menu (ESC key to toggle)
        this.pauseMenu = new PauseMenu(this, () => this.renderBattleActionDock(), {
            variant: 'medieval',
            showTvPairing: true,
            showFullscreen: true,
            layout: this.consumePauseMenuLayout(),
            onPauseChange: paused => {
                this.arenaAtmosphere?.setPaused(paused);
                if (paused) this.mathBoard.suspend('pause'); else this.mathBoard.resume('pause');
                this.checkpointFoxCombat(); this.renderBattleActionDock();
            },
            onQuitToMenu: () => this.quitBattleToMenu(),
        });

        // Visible pause button (for mobile + desktop convenience)
        const builtPause = this.sceneBuilder.get('pauseButton');
        let pauseBtn: Phaser.GameObjects.Image;
        if (builtPause instanceof Phaser.GameObjects.Image) {
            pauseBtn = builtPause;
        } else {
            const x = (builtPause as any)?.x ?? 1225;
            const y = (builtPause as any)?.y ?? 54;
            const depth = (builtPause as any)?.depth ?? 95;
            builtPause?.destroy();
            pauseBtn = this.add.image(x, y, 'battle-hud-pause-v1')
                .setDisplaySize(96, 99)
                .setDepth(depth);
        }
        const hoverHost = this.consumeHudPoint('battlePauseHoverHost', {
            x: pauseBtn.x,
            y: pauseBtn.y,
            depth: pauseBtn.depth - 1,
            width: 82,
            height: 82,
        });
        const hoverRadius = Math.min(hoverHost.width ?? 82, hoverHost.height ?? 82) / 2;
        const hoverRing = this.add.circle(hoverHost.x, hoverHost.y, hoverRadius, 0xffd271, 0)
            .setStrokeStyle(3, 0xffedaa, 1)
            .setAlpha(0)
            .setDepth(hoverHost.depth)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScrollFactor(0);
        pauseBtn.setInteractive({ useHandCursor: true }).setScrollFactor(0);
        pauseBtn.on('pointerover', () => hoverRing.setAlpha(0.5));
        pauseBtn.on('pointerout', () => {
            hoverRing.setAlpha(0);
            pauseBtn.setAlpha(1);
        });
        pauseBtn.on('pointerdown', () => pauseBtn.setAlpha(0.76));
        pauseBtn.on('pointerup', () => {
            pauseBtn.setAlpha(1);
            this.pauseMenu.toggle();
            this.renderBattleActionDock();
        });

        // Register containers (sprite + HP bar move together)
        this.debugger.register('hero', this.heroContainer);
        this.enemyContainers.forEach((container, index) => {
            this.debugger.register(`enemy${index}`, container);
        });
        this.debugger.register('attackButton', this.attackButton);
        this.debugger.register('mathBoard', this.mathBoard.getContainer());

        // Set battle-specific callbacks (W for win, H for heal)
        this.debugger.setBattleCallbacks(
            () => this.debugInstantWin(),
            () => this.debugFullHeal()
        );

        // Additional battle debug keys (not handled by SceneDebugger)
        if (DEV_TOOLS_ENABLED) {
            this.input.keyboard?.on('keydown-K', () => this.debugKillEnemy());
        }
    }

    private consumePauseMenuLayout(): PauseMenuLayout {
        const consume = (
            id: string,
            fallback: { x: number; y: number; depth: number; width: number; height: number },
        ) => {
            const host = this.consumeHudPoint(id, fallback);
            return {
                x: host.x,
                y: host.y,
                depth: host.depth,
                width: host.width ?? fallback.width,
                height: host.height ?? fallback.height,
            };
        };

        return {
            overlay: consume('battlePauseOverlayHost', {
                x: 640, y: 360, depth: 9998, width: 1280, height: 720,
            }),
            panel: consume('battlePausePanelHost', {
                x: 640, y: 360, depth: 9999, width: 430, height: 460,
            }),
            title: consume('battlePauseTitleHost', {
                x: 640, y: 180, depth: 10000, width: 320, height: 50,
            }),
            resumeButton: consume('battlePauseResumeHost', {
                x: 640, y: 260, depth: 10000, width: 300, height: 52,
            }),
            fullscreenButton: consume('battlePauseFullscreenHost', {
                x: 640, y: 330, depth: 10000, width: 300, height: 52,
            }),
            tvButton: consume('battlePauseTvHost', {
                x: 640, y: 400, depth: 10000, width: 300, height: 52,
            }),
            quitButton: consume('battlePauseQuitHost', {
                x: 640, y: 470, depth: 10000, width: 300, height: 52,
            }),
        };
    }

    private debugInstantWin(): void {
        console.log('[DEBUG] Instant win triggered');
        this.battleState.enemies.forEach(e => e.hp = 0);
        this.setPhase('victory');
    }

    private debugKillEnemy(): void {
        console.log('[DEBUG] Kill current enemy');
        const idx = this.battleState.selectedEnemyIndex;
        const enemy = this.battleState.enemies[idx];
        enemy.hp = 0;
        this.updateHpBar(this.enemyHpBars[idx], 0, enemy.maxHp);

        const animPrefix = this.enemyAnimPrefixes[idx];
        if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.deathSequence?.length) {
            this.playBossDeathSequence(idx, this.enemies[idx], () => {
                this.checkVictoryOrContinue();
            });
        } else {
            const deathKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'death') : `${animPrefix}-death`;
            this.enemies[idx].play(deathKey);
            this.enemies[idx].once('animationcomplete', () => {
                this.time.delayedCall(1000, () => {
                    this.tweens.add({
                        targets: this.enemyContainers[idx],
                        alpha: 0,
                        duration: 500,
                        onComplete: () => {
                            this.checkVictoryOrContinue();
                        }
                    });
                });
            });
        }
    }

    private debugFullHeal(): void {
        console.log('[DEBUG] Full heal');
        const player = this.gameState.getPlayer();
        this.battleState.playerHp = player.maxHp;
        this.updateHpBar(this.heroHpBar, player.maxHp, player.maxHp);
    }

    private selectTarget(index: number): void {
        // Only allow selecting alive enemies during a player's turn
        if (this.battleState.phase !== 'player_turn' && this.battleState.phase !== 'player_b_turn') return;
        if (this.battleState.enemies[index].hp <= 0) return;

        this.battleState.selectedEnemyIndex = index;
        this.updateTargetIndicator();
        this.publishRemoteBattleTurnState('Tvůj tah', 'Vyber cíl a spusť útok.');
    }

    private updateTargetIndicator(): void {
        const idx = this.battleState.selectedEnemyIndex;
        this.enemyHpBars.forEach((bar, index) => bar.setSelected(index === idx));

        // Hide indicator if target is dead
        if (this.battleState.enemies[idx].hp <= 0) {
            this.targetIndicator.setVisible(false);
        } else {
            this.targetIndicator.setVisible(true);
            this.followTargetIndicator();
        }
    }

    private followTargetIndicator(): void {
        if (!this.targetIndicator?.visible || !this.battleState) return;
        const idx = this.battleState.selectedEnemyIndex;
        const status = this.enemyHpBars[idx];
        if (!status || this.battleState.enemies[idx]?.hp <= 0) return;
        const bob = Math.sin(this.time.now / 150) * 4;
        this.targetIndicator.setPosition(
            status.root.x,
            status.getTopY() - this.targetIndicator.displayHeight / 2 - 3 + bob,
        );
    }

    private createBlockUI(): void {
        const host = this.consumeHudPoint('battleBlockBannerHost', {
            x: 640,
            y: 82,
            depth: 90,
            width: 380,
            height: 72,
        });
        this.blockUI = this.add.container(host.x, host.y);
        this.blockUI.setVisible(false);
        this.blockUI.setDepth(host.depth);

        const bg = this.add.graphics();
        bg.fillStyle(0x17110d, 0.96);
        bg.fillRoundedRect(-190, -36, 380, 72, 18);
        bg.lineStyle(4, 0x80542d, 1);
        bg.strokeRoundedRect(-190, -36, 380, 72, 18);
        bg.lineStyle(1, 0xd49b54, 0.85);
        bg.strokeRoundedRect(-182, -28, 364, 56, 13);
        const shield = this.add.image(-155, 0, 'prep-shield-active-v2')
            .setDisplaySize(54, 54);
        this.blockUI.add([bg, shield]);

        this.blockDamageText = this.add.text(-108, -13, '⚔ 5', {
            fontSize: '17px',
            fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
            color: '#ff9a86',
            fontStyle: 'bold',
            stroke: '#221108',
            strokeThickness: 3,
        }).setOrigin(0, 0.5);
        this.blockUI.add(this.blockDamageText);

        this.blockTimerText = this.add.text(-108, 14, 'ČAS: 10S', {
            fontSize: '13px',
            fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
            color: '#f6d8a1',
        }).setOrigin(0, 0.5);
        this.blockUI.add(this.blockTimerText);

        this.blockAttemptsText = this.add.text(18, 14, '🛡 0', {
            fontSize: '13px',
            fontFamily: 'Palatino Linotype, Book Antiqua, Georgia, serif',
            color: '#9cf4ff',
            fontStyle: 'bold',
        }).setOrigin(0, 0.5);
        this.blockUI.add(this.blockAttemptsText);
    }

    private onPetAttackClicked(): void {
        if (this.pauseMenu?.isPaused()) return;
        if (this.battleState.phase === 'pet_turn') {
            this.hidePetTargetIndicator();
            this.setPhase('pet_math');
        } else if (this.battleState.phase === 'pet_b_turn') {
            this.hidePetTargetIndicator();
            this.setPhase('pet_b_math');
        }
    }

    private selectPetTarget(index: number): void {
        if (this.battleState.phase !== 'pet_turn' && this.battleState.phase !== 'pet_b_turn') return;
        if (this.battleState.enemies[index].hp <= 0) return;

        this.petTargetIndex = index;
        this.updatePetTargetIndicator();
        this.publishRemoteBattleTurnState('Tah mazlíčka', 'Vyber cíl a spusť útok mazlíčka.');
    }

    private updatePetTargetIndicator(): void {
        const idx = this.petTargetIndex;
        const container = this.enemyContainers[idx];
        const status = this.enemyHpBars[idx];

        if (!container || !status || this.battleState.enemies[idx].hp <= 0) {
            this.hidePetTargetIndicator();
            return;
        }

        const baseY = status.getTopY() - (this.petTargetIndicator?.displayHeight ?? 52) / 2 - 3;
        this.petTargetIndicator?.setPosition(status.root.x, baseY);
        this.petTargetIndicator?.setVisible(true);

        // Restart bobbing tween with absolute position
        if (this.petTargetIndicatorTween) {
            this.petTargetIndicatorTween.stop();
        }
        this.petTargetIndicatorTween = this.tweens.add({
            targets: this.petTargetIndicator,
            y: { from: baseY, to: baseY - 8 },
            duration: 400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.inOut'
        });
    }

    private hidePetTargetIndicator(): void {
        this.petTargetIndicator?.setVisible(false);
        if (this.petTargetIndicatorTween) {
            this.petTargetIndicatorTween.stop();
            this.petTargetIndicatorTween = null;
        }
    }

    private usePotion(): void {
        if (this.pauseMenu?.isPaused() || this.foxBusy || this.foxTargetOwner) return;
        const isPlayerA = this.battleState.phase === 'player_turn';
        const isPlayerB = this.battleState.phase === 'player_b_turn';
        if (!isPlayerA && !isPlayerB) return;

        const player = this.gameState.getPlayer();
        if (player.potions <= 0 || (isPlayerB ? this.battleState.playerBHp ?? 0 : this.battleState.playerHp) >= player.maxHp) return;

        // Use potion - heal to full
        player.potions = 0;

        if (isPlayerB && this.heroBContainer && this.heroBHpBar) {
            // Heal Player B
            this.battleState.playerBHp = this.battleState.playerBMaxHp ?? player.maxHp;
            this.updateHpBar(this.heroBHpBar, this.battleState.playerBHp, this.battleState.playerBMaxHp ?? player.maxHp);
        } else {
            // Heal Player A
            this.battleState.playerHp = player.maxHp;
            this.updateHpBar(this.heroHpBar, this.battleState.playerHp, player.maxHp);
        }

        sfx(this, 'item.potion');
        // Save state (potion used)
        this.gameState.save();
        this.checkpointFoxCombat();
        this.renderBattleActionDock();
        this.publishRemoteBattleTurnState('Tvůj tah', 'Lektvar použit.');

        // Visual feedback
        const targetContainer = isPlayerB ? this.heroBContainer! : this.heroContainer;
        const healText = this.add.text(targetContainer.x, targetContainer.y - 80, 'VYLÉČEN!', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#44ff44',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);

        this.tweens.add({
            targets: healText,
            y: healText.y - 40,
            alpha: 0,
            duration: 1200,
            onComplete: () => healText.destroy()
        });

        // Green flash on hero
        const healedHero = isPlayerB && this.heroB ? this.heroB : this.hero;
        healedHero.setTint(0x44ff44);
        this.time.delayedCall(200, () => {
            healedHero.clearTint();
        });
    }

    /**
     * Transition to a new battle phase. Delegates to TurnManager.
     */
    private setPhase(phase: BattlePhase): void {
        if (['player_turn', 'player_b_turn', 'pet_turn', 'pet_b_turn'].includes(phase)) this.foxTurnToken++;
        if (phase.endsWith('_attack')) this.foxActionHitCommitted = false;
        if (phase.endsWith('_math')) this.foxInterruptedMathRecorded = false;
        this.turnManager.setPhase(phase);
        this.syncPreparationIndicatorVisibility();
        this.renderBattleActionDock();
        this.checkpointFoxCombat();
    }

    // --- BattleSceneCallbacks implementation ---
    // These are called by TurnManager when entering each phase.

    onEnterPlayerTurn(): void {
        if (!this.forestGuardian) voice(this, 'vo.battle.sword', true);
        // Swap to Player A's context
        if (this.isCoopMode && this.coopSession) {
            this.coopSession.activatePlayerA();
            // Safety: if Player A is fallen, skip directly to Player B
            if (this.battleState.playerHp <= 0) {
                this.setPhase('player_b_turn');
                return;
            }
        }
        this.showActiveHighlight(this.heroContainer.x, this.heroContainer.y + 30);

        // Retarget indicator to next alive enemy (fixes stuck indicator on dead enemy)
        this.getCurrentEnemyIndex();
        this.updateTargetIndicator();
        this.publishRemoteBattleTurnState('Tvůj tah', 'Vyber cíl a spusť útok.');
    }

    onEnterPlayerMath(): void {
        if (!this.forestGuardian) gameAudio().stopVoice();
        // Ensure MathEngine uses the correct player's level and stats
        this.registry.set('playerLevel', this.gameState.getPlayer().level);
        if (!this.mockMode) {
            this.mathEngine.reloadStats();
            this.mathEngine.initializeLevelPool();
        }
        if (this.isCoopMode) {
            const p = this.gameState.getPlayer();
            console.log(`[MATH-DEBUG] Player A math: name=${p.name}, level=${p.level}, registryLevel=${this.registry.get('playerLevel')}`);
            this.showCoopTurnLabel();
        }
        this.showAttackProblems();
    }

    onEnterPlayerAttack(): void {
        this.hideCoopTurnLabel();
        this.publishRemoteWaitingState('Útok', 'Sleduj TV obrazovku.');
        this.playHeroAttack();
    }

    onEnterPlayerMiss(): void {
        this.hideCoopTurnLabel();
        this.publishRemoteWaitingState('Vedle', 'Sleduj TV obrazovku.');
        this.playHeroMiss();
    }

    onEnterPetTurn(): void {
        const petId = this.equippedPetDef?.id ?? '';
        sfx(this, petId.includes('slime') ? 'creature.slime' : petId.includes('catacomb') ? 'creature.fox' : 'creature.forest');
        // Swap to Player A for A's pet
        if (this.isCoopMode && this.coopSession) {
            this.coopSession.activatePlayerA();
        }

        // Safety: skip if pet doesn't exist
        if (!this.equippedPetDef || !this.petContainer) {
            this.setPhase(this.turnManager.nextPhaseAfterPetAction());
            return;
        }

        this.targetIndicator.setVisible(false);
        this.showActiveHighlight(this.petContainer.x, this.petContainer.y + 30);
        this.petTargetIndex = this.battleState.enemies.findIndex(e => e.hp > 0);
        this.updatePetTargetIndicator();
        this.publishRemoteBattleTurnState('Tah mazlíčka', 'Vyber cíl a spusť útok mazlíčka.');
    }

    onEnterPetMath(): void {
        // Co-op: ensure MathEngine has correct player context for pet math
        if (this.isCoopMode) {
            this.registry.set('playerLevel', this.gameState.getPlayer().level);
            this.mathEngine.reloadStats();
        }
        this.showPetMathProblem();
    }

    onEnterPetAttack(): void {
        sfx(this, 'combat.spell');
        this.publishRemoteWaitingState('Mazlíček útočí', 'Sleduj TV obrazovku.');
        this.executePetAttack();
    }

    // --- Co-op Player B callbacks ---

    onEnterPlayerBTurn(): void {
        // Swap to Player B's context
        if (this.coopSession) this.coopSession.activatePlayerB();

        // Highlight Player B's hero
        if (this.heroBContainer) {
            this.showActiveHighlight(this.heroBContainer.x, this.heroBContainer.y + 30);
        }

        // Retarget indicator to next alive enemy (fixes stuck indicator on dead enemy)
        this.getCurrentEnemyIndex();
        this.updateTargetIndicator();
        this.publishRemoteBattleTurnState('Tvůj tah', 'Vyber cíl a spusť útok.');
    }

    onEnterPlayerBMath(): void {
        // Ensure MathEngine uses Player B's level and stats (context already swapped to B)
        this.registry.set('playerLevel', this.gameState.getPlayer().level);
        this.mathEngine.reloadStats();
        this.mathEngine.initializeLevelPool();
        this.showCoopTurnLabel();
        this.showAttackProblems();
    }

    onEnterPlayerBAttack(): void {
        this.hideCoopTurnLabel();
        this.publishRemoteWaitingState('Útok', 'Sleduj TV obrazovku.');
        this.playHeroBAttack();
    }

    onEnterPlayerBMiss(): void {
        this.hideCoopTurnLabel();
        this.publishRemoteWaitingState('Vedle', 'Sleduj TV obrazovku.');
        this.playHeroBMiss();
    }

    onEnterPetBTurn(): void {
        // Swap to Player B's context for pet
        if (this.coopSession) this.coopSession.activatePlayerB();

        // Safety: skip if pet B doesn't exist
        if (!this.equippedPetBDef || !this.petBContainer) {
            this.setPhase(this.turnManager.nextPhaseAfterPetBAction());
            return;
        }

        this.targetIndicator.setVisible(false);
        this.showActiveHighlight(this.petBContainer.x, this.petBContainer.y + 30);
        this.petTargetIndex = this.battleState.enemies.findIndex(e => e.hp > 0);
        this.updatePetTargetIndicator();
        this.publishRemoteBattleTurnState('Tah mazlíčka', 'Vyber cíl a spusť útok.');
    }

    onEnterPetBMath(): void {
        // Co-op: ensure MathEngine has correct player context for Player B's pet
        if (this.isCoopMode) {
            this.registry.set('playerLevel', this.gameState.getPlayer().level);
            this.mathEngine.reloadStats();
        }
        this.showPetMathProblem();
    }

    onEnterPetBAttack(): void {
        sfx(this, 'combat.spell');
        this.publishRemoteWaitingState('Mazlíček útočí', 'Sleduj TV obrazovku.');
        this.executePetAttack();
    }

    onEnterEnemyTurn(): void {
        this.foxEnemyHitCommitted = false;
        this.hideActiveHighlight();
        this.publishRemoteWaitingState('Útok nepřítele', 'Sleduj TV obrazovku.');

        // Co-op: determine which player all enemies attack this round
        if (this.isCoopMode && this.coopSession) {
            this.currentEnemyAttackTarget = this.foxSession
                ? (this.battleState.playerHp <= 0 ? 'B' : (this.battleState.playerBHp ?? 0) <= 0 ? 'A' : this.battleState.turnCount % 2 === 0 ? 'A' : 'B')
                : this.coopSession.getNextEnemyTarget();
            // Swap to target player's context (for shield lookup during block)
            if (this.currentEnemyAttackTarget === 'B') {
                this.coopSession.activatePlayerB();
            } else {
                this.coopSession.activatePlayerA();
            }
        } else {
            this.currentEnemyAttackTarget = 'A';
        }

        this.currentAttackingEnemyIndex = this.findNextAliveEnemy(-1);
        if (this.currentAttackingEnemyIndex >= 0) {
            this.time.delayedCall(500, () => this.playEnemyAttack());
        } else {
            this.setPhase('player_turn');
        }
    }

    onEnterVictory(): void {
        gameAudio().stopVoice();
        // The 2.48 s victory tail continues across the existing 2 s scene transition.
        sfx(gameAudio(), 'reward.victory');
        if (this.mockMode) this.time.delayedCall(600, () => voice(this, 'vo.common.complete', true));
        this.hideActiveHighlight();
        this.publishRemoteWaitingState('Vítězství', 'Sleduj TV obrazovku.', false);
        this.onVictory();
        this.foxSession?.close();
    }

    onEnterDefeat(): void {
        gameAudio().stopVoice();
        sfx(this, 'combat.retreat');
        this.hideActiveHighlight();
        this.publishRemoteWaitingState('Porážka', 'Sleduj TV obrazovku.', false);
        this.onDefeat();
        this.foxSession?.close();
    }

    // --- BattleSceneCallbacks state queries ---

    hasPet(): boolean {
        return !!(this.equippedPetDef && this.petContainer);
    }

    hasPetB(): boolean {
        return !!(this.equippedPetBDef && this.petBContainer);
    }

    hasAliveEnemies(): boolean {
        return this.battleState.enemies.some(e => e.hp > 0);
    }

    isPlayerDefeated(): boolean {
        return this.battleState.playerHp <= 0;
    }

    isPlayerBDefeated(): boolean {
        return this.playerBFallen || (this.battleState.playerBHp ?? 0) <= 0;
    }

    isCoopModeActive(): boolean {
        return this.isCoopMode;
    }

    private isRemoteSessionActive(): boolean {
        return this.remoteInput.getRoom() !== null;
    }

    private handleRemoteCommand(command: RemoteCommand): void {
        if (!this.isRemoteSessionActive()) return;

        switch (command.type) {
            case 'attack':
                this.onAttackClicked();
                break;
            case 'answerChoice':
                this.mathBoard.submitChoice(command.index);
                break;
            case 'selectEnemy':
                if (this.battleState.phase === 'pet_turn' || this.battleState.phase === 'pet_b_turn') {
                    this.selectPetTarget(command.index);
                } else {
                    this.selectTarget(command.index);
                }
                break;
            case 'usePotion':
                this.usePotion();
                break;
            case 'continue':
                this.remoteFeedbackDismiss?.();
                break;
            case 'back':
                this.scene.start('TvPairingScene');
                break;
            case 'startTrainingBattle':
                break;
        }
    }

    private publishRemoteBattleTurnState(title: string, subtitle?: string): void {
        if (!this.isRemoteSessionActive()) return;

        const activePetTurn = this.battleState.phase === 'pet_turn' || this.battleState.phase === 'pet_b_turn';
        const selectedIndex = activePetTurn ? this.petTargetIndex : this.battleState.selectedEnemyIndex;
        const enemies = this.battleState.enemies.map((enemy, index) => ({
            index,
            name: enemy.name,
            hp: enemy.hp,
            maxHp: enemy.maxHp,
            selected: index === selectedIndex,
        }));

        const actions: RemoteAction[] = [
            {
                id: 'attack',
                label: activePetTurn ? 'Mazlíček útočí' : 'ÚTOK',
                command: { type: 'attack' },
            },
        ];

        if (!activePetTurn && this.gameState.getPlayer().potions > 0) {
            actions.push({
                id: 'usePotion',
                label: 'Použít lektvar',
                command: { type: 'usePotion' },
            });
        }

        this.remoteInput.publishState({
            screen: 'battleTurn',
            owner: this.activeBattleIdentity(),
            title,
            subtitle,
            enemies,
            actions,
        });
    }

    private publishRemoteMathState(snapshot: MathBoardRemoteSnapshot | null): void {
        if (!this.isRemoteSessionActive()) return;

        if (!snapshot) {
            this.publishRemoteWaitingState('Sleduj TV', 'Čekám na další herní krok.');
            return;
        }

        this.remoteInput.publishState({
            screen: 'math',
            owner: this.activeBattleIdentity(),
            title: this.mathBoardContext === 'block' ? 'Blokuj útok' : 'Vyber odpověď',
            problem: snapshot.problem,
            choices: snapshot.choices,
            comparison: snapshot.comparison,
        });
    }

    private publishRemoteFeedbackState(title: string, subtitle?: string, actionLabel = 'Pokračovat'): void {
        if (!this.isRemoteSessionActive()) return;
        this.remoteInput.publishState({
            screen: 'feedback',
            owner: this.activeBattleIdentity(),
            title,
            subtitle,
            actions: [
                {
                    id: 'continue',
                    label: actionLabel,
                    command: { type: 'continue' },
                },
            ],
        });
    }

    private publishRemoteWaitingState(title: string, subtitle?: string, showOwner = true): void {
        if (!this.isRemoteSessionActive()) return;
        this.remoteInput.publishState({
            screen: 'waiting',
            owner: showOwner ? this.activeBattleIdentity() : undefined,
            title,
            subtitle,
        });
    }

    /**
     * Show a floating label above the math board indicating whose turn it is.
     * Positioned at (640, 120) — above the math board container at (640, 200).
     */
    private showCoopTurnLabel(): void {
        this.hideCoopTurnLabel();
        const { name, color } = this.activeBattleIdentity();
        this.coopTurnLabel = this.add.text(640, 80, `⚔ ${name}`, {
            resolution: 2, fontSize: '24px', fontFamily: 'Arial, sans-serif',
            color: identityColorCss(color), fontStyle: 'bold',
            stroke: '#000000', strokeThickness: 4,
            shadow: { offsetX: 1, offsetY: 1, color: '#000000', blur: 3, fill: true },
        }).setOrigin(0.5).setDepth(1000);
    }

    private hideCoopTurnLabel(): void {
        if (this.coopTurnLabel) {
            this.coopTurnLabel.destroy();
            this.coopTurnLabel = null;
        }
    }

    /**
     * Get MasterySystem with the correct player's mastery data active.
     * In co-op, each player has their own independent MasteryData loaded at battle start.
     * This sets which player's data the singleton reads from.
     */
    private getCoopSafeMasterySystem(): MasterySystem {
        const ms = MasterySystem.getInstance();
        if (this.isCoopMode && this.coopSession) {
            const isB = this.coopSession.getActivePlayer() === 'B';
            ms.setActiveData(isB ? this.coopMasteryB : this.coopMasteryA);
        }
        return ms;
    }

    private generateFallbackAttackProblems(playerLevel: number, count: number, equippedSword: ItemDefinition | null): MathProblem[] {
        const problems: MathProblem[] = [];

        while (problems.length < count) {
            const batch = this.mathEngine.generateAttackProblems(playerLevel, null, null)
                .filter(problem => problem.source !== 'sword' && problem.source !== 'pet');

            if (batch.length === 0) {
                break;
            }

            problems.push(...batch);
        }

        const normalized = problems.slice(0, count);
        if (equippedSword && equippedSword.mathProblemType) {
            normalized.push(this.generateSwordProblem(equippedSword));
        }

        return normalized;
    }

    /** Advance and persist each co-op player's real mastery track. */
    private applyCoopSessionPromotions(): Array<{ type: string; targetId: string }> {
        if (!this.isCoopMode || !this.coopSession) return [];
        return this.coopSession.applyAndPersistMasteryProgress().map(promotion => ({
            type: promotion.type,
            targetId: String(promotion.targetId),
        }));
    }

    private recordCoopFightEnd(): void {
        if (!this.isCoopMode || !this.coopSession) {
            this.getCoopSafeMasterySystem().recordFightEnd();
            return;
        }

        const masterySystem = MasterySystem.getInstance();

        this.coopSession.activatePlayerA();
        masterySystem.setActiveData(this.coopMasteryA);
        masterySystem.recordFightEnd();

        this.coopSession.activatePlayerB();
        masterySystem.setActiveData(this.coopMasteryB);
        masterySystem.recordFightEnd();

        masterySystem.setActiveData(null);
        this.coopSession.activatePlayerA();
    }

    private onAttackClicked(): void {
        if (this.awaitingPracticeChoice || this.pauseMenu?.isPaused() || this.foxBusy || this.foxTargetOwner) return;
        if (this.battleState.phase === 'player_turn') {
            gameAudio().cancel(this);
            this.setPhase('player_math');
        } else if (this.battleState.phase === 'player_b_turn') {
            gameAudio().cancel(this);
            this.setPhase('player_b_math');
        } else {
            // Local, keyboard/template and remote inputs share this dispatcher.
            // Phase guards prevent a second click from creating another batch.
            this.onPetAttackClicked();
        }
    }

    private showAttackProblems(): void {
        if (this.mockMode) {
            const problems = this.createMockProblems(2);
            this.battleState.currentProblems = problems;
            this.mathBoardContext = 'attack';
            this.mathBoard.show(problems);
            return;
        }

        const player = this.gameState.getPlayer();

        // Get equipped sword definition
        let equippedSword: ItemDefinition | null = null;
        if (player.equippedWeapon) {
            const itemsData = this.cache.json.get('items') as ItemDefinition[];
            equippedSword = itemsData.find(i => i.id === player.equippedWeapon && i.type === 'weapon') || null;
        }

        // Get mastery system with co-op safety (ensures correct player context)
        const masterySystem = this.getCoopSafeMasterySystem();

        const practiceProblems = masterySystem.drawPracticeBattleProblems(masterySystem.getProblemsPerTurn(),
            key => this.mathEngine.generateProblemFromKey(key, 'practice'));
        if (practiceProblems?.length) {
            if (equippedSword?.mathProblemType) practiceProblems.push(this.generateSwordProblem(equippedSword));
            this.applyAttackPowerDistribution(practiceProblems);
            this.battleState.currentProblems = practiceProblems;
            this.mathBoardContext = 'attack';
            if (practiceProblems.some(problem => problem.comparisonMeta)) {
                this.showComparisonLessonThenProblems(practiceProblems, masterySystem);
            } else {
                this.mathBoard.show(practiceProblems);
            }
            return;
        }

        const comparisonProblems = masterySystem.generateComparisonBattleProblems(masterySystem.getProblemsPerTurn());
        if (comparisonProblems) {
            const problems = comparisonProblems;
            if (equippedSword?.mathProblemType) problems.push(this.generateSwordProblem(equippedSword));
            this.applyAttackPowerDistribution(problems);
            this.battleState.currentProblems = problems;
            this.mathBoardContext = 'attack';
            this.showComparisonLessonThenProblems(problems, masterySystem);
            return;
        }

        // Check if we're in a boss fight with phase-specific math
        if (this.isBoss && this.bossPhases[this.currentBossPhase]) {
            const phase = this.bossPhases[this.currentBossPhase];
            const phaseUsesComparison = phase.mathType === 'comparison';
            if (phase.mathType && (!phaseUsesComparison || masterySystem.isComparisonChapterComplete())) {
                const problemCount = masterySystem.getProblemsPerTurn();
                const problems: MathProblem[] = [];
                for (let i = 0; i < problemCount; i++) {
                    problems.push(this.mathEngine.generateBossPhaseProblem(
                        phase.mathType,
                        phase.mathDifficulty || 5
                    ));
                }

                // Add sword bonus problem if equipped (drawn from mastery master pool)
                if (equippedSword && equippedSword.mathProblemType) {
                    problems.push(this.generateSwordProblem(equippedSword));
                }

                this.applyAttackPowerDistribution(problems);
                this.battleState.currentProblems = problems;
                this.mathBoardContext = 'attack';
                this.mathBoard.show(problems);
                return;
            }
        }

        // Generate problems from mastery pool
        const count = masterySystem.getProblemsPerTurn();
        const problemKeys = masterySystem.drawFromPool(count);

        // Co-op debug: verify correct player context for problem generation
        if (this.isCoopMode) {
            const activePlayer = this.coopSession?.getActivePlayer() || '?';
            const frontier = masterySystem.getFrontierSubAtom();
            console.log(`[COOP-MATH] Player ${activePlayer} (${player.name}, lvl=${player.level}): frontier=${frontier}, count=${count}, keys=${problemKeys.slice(0, 3).join(', ')}`);
        }

        const problems: MathProblem[] = [];
        for (const key of problemKeys) {
            const problem = this.mathEngine.generateProblemFromKey(key);
            if (problem) {
                problems.push(problem);
            }
        }

        // Fallback: if mastery system returned no problems, use legacy generation
        if (problems.length === 0) {
            const legacyProblems = this.generateFallbackAttackProblems(player.level, count, equippedSword);
            problems.push(...legacyProblems);
        } else {
            // Add sword bonus problem if equipped (drawn from mastery master pool)
            if (equippedSword && equippedSword.mathProblemType) {
                problems.push(this.generateSwordProblem(equippedSword));
            }
        }

        this.applyAttackPowerDistribution(problems);
        this.battleState.currentProblems = problems;
        this.mathBoardContext = 'attack';
        this.mathBoard.show(problems);
    }

    private showComparisonLessonThenProblems(problems: MathProblem[], masterySystem: MasterySystem): void {
        this.mathBoard.show(problems, { presentation: 'sequential', ...this.getComparisonBoardOptions(masterySystem) });
    }

    private getComparisonBoardOptions(masterySystem: MasterySystem) {
        const chapter = masterySystem.getComparisonChapterState();
        const stage = masterySystem.getCurrentComparisonStage();
        const owner = this.coopSession?.getActivePlayer();
        return {
            introduction: masterySystem.needsComparisonStageIntro() ? stage ?? undefined : undefined,
            support: chapter.stages.find(progress => progress.stage === 'number_symbol'),
            onIntroComplete: () => {
                if (this.isCoopMode && owner !== this.coopSession?.getActivePlayer()) return;
                markComparisonStageIntroSeen(chapter);
                if (this.isCoopMode) this.coopSession?.persistActiveMasteryProgress();
                else this.gameState.save();
            },
        };
    }

    private createMockProblems(count: number): MathProblem[] {
        const bank: Array<Pick<MathProblem, 'operand1' | 'operand2' | 'operator' | 'answer' | 'choices'>> = [
            { operand1: 8, operand2: 7, operator: '+', answer: 15, choices: [14, 15, 16] },
            { operand1: 13, operand2: 5, operator: '-', answer: 8, choices: [7, 8, 9] },
            { operand1: 4, operand2: 3, operator: '*', answer: 12, choices: [10, 11, 12] },
            { operand1: 9, operand2: 6, operator: '+', answer: 15, choices: [13, 14, 15] },
            { operand1: 17, operand2: 8, operator: '-', answer: 9, choices: [8, 9, 10] },
            { operand1: 5, operand2: 3, operator: '*', answer: 15, choices: [12, 15, 18] },
        ];

        const startIndex = this.mockProblemCursor;
        this.mockProblemCursor += count;
        return Array.from({ length: count }, (_, offset) => {
            const bankIndex = (startIndex + offset) % bank.length;
            const source = bank[bankIndex];
            return {
                id: `guardian_mock_${startIndex + offset}`,
                ...source,
                showVisualHint: false,
                hintType: 'none' as const,
                source: 'player' as const,
            };
        });
    }

    private onMathComplete(mathBoardDamage: number, results: boolean[], timings: number[], assisted: boolean[] = []): void {
        const context = this.mathBoardContext;
        this.mathBoardContext = null;

        // LAYER 1: No context = stale callback from an already-ended phase. Ignore.
        if (context === null) {
            console.warn('[BattleScene] Stale onMathComplete callback ignored');
            return;
        }

        // ---- BLOCK PHASE ----
        if (context === 'block') {
            // LAYER 2: Timer may have already ended the block phase
            if (!this.isBlockPhase) {
                console.warn('[BattleScene] Block callback arrived after timer expiry, ignoring');
                return;
            }

            // Count correct answers for blocking + mastery recording + quick-block bonus
            let correctCount = 0;
            const masterySystem = this.getCoopSafeMasterySystem();

            results.forEach((isCorrect, index) => {
                const problem = this.battleState.currentProblems[index];
                if (problem && !this.mockMode) {
                    this.mathEngine.recordResultForProblem(problem.id, isCorrect);
                    // Mastery recording: feeds into [retry]/[slow] pools
                    if (problem.masteryKey) {
                        const rt = timings[index] || 0;
                        masterySystem.recordSolve(problem.masteryKey, isCorrect, rt, 'battle_block', assisted[index] === true);
                    }
                    if (problem.comparisonMeta) {
                        masterySystem.recordComparisonSolve(problem, isCorrect, timings[index] || 0, assisted[index] === true);
                        if (!this.isCoopMode) this.gameState.save();
                    }
                }
                if (isCorrect) {
                    const masteryRT = masterySystem.getMasteryRTThreshold(problem?.masteryKey);
                    correctCount = calculateShieldAnswerBlock(
                        this.currentBlockPower,
                        this.pendingDamage,
                        true,
                        Boolean(timings[index] && timings[index] < masteryRT),
                        assisted[index] === true,
                    );
                }
            });

            // A shield charge is smart protection: consume it only if it
            // actually prevents damage that the player's answers did not.
            if (this.isCoopMode && !this.mockMode) this.coopSession?.persistActiveMasteryProgress();
            const unblockedDamage = Math.max(0, this.pendingDamage - correctCount);
            if (!this.mockMode && !this.foxSession && unblockedDamage > 0) {
                const preparedBlock = PreparationSystem.consume(this.gameState.getPlayer(), 'shield');
                if (preparedBlock.applied) {
                    correctCount += Math.min(preparedBlock.bonus, unblockedDamage);
                    this.gameState.save();
                    this.refreshActivePreparationIndicator();
                    this.showPreparationEffect('shield', preparedBlock.bonus);
                    sfx(this, 'prep.consume');
                }
            }

            this.blockCorrectCount = correctCount;
            // Update UI with final count
            const currentBlock = Math.min(this.blockCorrectCount, this.pendingDamage);
            this.blockAttemptsText.setText(`🛡 ${currentBlock}`);

            // End block phase
            this.endBlockPhase();
            return;
        }

        // ---- ATTACK PHASE ---- (context === 'attack')
        this.mathBoard.hide();

        // Record mastery data and track arena wrong answers
        const masterySystem = this.getCoopSafeMasterySystem();

        let recordedComparisonAttempt = false;
        results.forEach((isCorrect, index) => {
            const problem = this.battleState.currentProblems[index];
            if (problem) {
                // Record results for stats (legacy) — reload stats first in co-op
                // to prevent cross-contamination between players
                if (!this.mockMode) {
                    if (this.isCoopMode) this.mathEngine.reloadStats();
                    this.mathEngine.recordResultForProblem(problem.id, isCorrect);
                }

                // Record to mastery system (for mastery problems only)
                if (!this.mockMode && problem.masteryKey) {
                    const responseTimeMs = timings[index] || 0;
                    const ctx = problem.source === 'sword' ? 'battle_sword' : 'battle';
                    masterySystem.recordSolve(problem.masteryKey, isCorrect, responseTimeMs, ctx, assisted[index] === true);
                }
                if (problem.comparisonMeta) {
                    recordedComparisonAttempt = true;
                    masterySystem.recordComparisonSolve(
                        problem,
                        isCorrect,
                        timings[index] || 0,
                        assisted[index] === true,
                    );
                }

                if (!isCorrect && this.fromArena) {
                    // Track wrong answers for arena perfect wave calculation
                    this.waveWrongAnswerCount++;
                    // Co-op: also track per-player
                    if (this.isCoopMode && this.coopSession) {
                        if (this.coopSession.getActivePlayer() === 'A') {
                            this.coopSession.playerAWrongCount++;
                        } else {
                            this.coopSession.playerBWrongCount++;
                        }
                    }
                }
            }
        });
        if (recordedComparisonAttempt && !this.isCoopMode) this.gameState.save();

        // Use MathBoard's damage total (includes task power + personal quick bonuses).
        if (this.isCoopMode && !this.mockMode) this.coopSession?.persistActiveMasteryProgress();
        let totalDamage = mathBoardDamage;
        if (totalDamage > 0) {
            const player = this.gameState.getPlayer();
            const preparation = PreparationSystem.getState(player);
            const target = this.battleState.enemies[this.getCurrentEnemyIndex()];
            const swordBonus = PREPARATION_CONFIG.effects.sword.damagePerCharge;
            const preparationWouldHelp = !this.mockMode
                && preparation.kind === 'sword'
                && preparation.charges > 0
                && damageBonusWouldHelp(
                    totalDamage,
                    swordBonus,
                    target.defense,
                );

            if (preparationWouldHelp) {
                const preparedHit = PreparationSystem.consume(player, 'sword');
                totalDamage += preparedHit.bonus;
                this.gameState.save();
                this.refreshActivePreparationIndicator();
                this.showPreparationEffect('sword', preparedHit.bonus);
                sfx(this, 'prep.consume');
            }
        }
        this.battleState.damageDealt = totalDamage;

        // Track if last answer was correct for Vengeful Strike ability
        // Consider it "wrong" if any answer in the batch was wrong, or if total damage is 0
        const anyWrong = results.some(r => !r);
        this.lastAnswerCorrect = !anyWrong && totalDamage > 0;

        // Route to correct attack/miss phase based on who was solving
        const isPlayerB = this.battleState.phase === 'player_b_math';
        if (totalDamage > 0) {
            this.setPhase(isPlayerB ? 'player_b_attack' : 'player_attack');
        } else {
            this.setPhase(isPlayerB ? 'player_b_miss' : 'player_miss');
        }
    }

    /** Compress the active hero's power identically in solo and co-op. */
    private applyAttackPowerDistribution(problems: MathProblem[]): void {
        applyConfiguredAttackPower(
            problems,
            this.gameState.getPlayer().attack,
        );
        problems.forEach(applyProblemComplexityDamage);
    }

    /** Generate a sword problem from mastery master pool, with fallbacks */
    private generateSwordProblem(sword: ItemDefinition): MathProblem {
        const masterySystem = this.getCoopSafeMasterySystem();

        const practice = masterySystem.drawPracticeBattleProblems(1, key => this.mathEngine.generateProblemFromKey(key, 'practice'))?.[0];
        if (practice) {
            practice.damageMultiplier = sword.damageMultiplier || 1;
            practice.source = 'sword';
            return practice;
        }

        // 1. Try master pool (Mastery sub-atoms)
        const masterKeys = masterySystem.drawFromMasterPool(1);
        if (masterKeys.length > 0) {
            const problem = this.mathEngine.generateProblemFromKey(masterKeys[0]);
            if (problem) {
                problem.damageMultiplier = sword.damageMultiplier || 1;
                problem.source = 'sword';
                return problem;
            }
        }

        // 2. Fallback: standard mastery pool (consumes 1 from main pool)
        const poolKeys = masterySystem.drawFromPool(1);
        if (poolKeys.length > 0) {
            const problem = this.mathEngine.generateProblemFromKey(poolKeys[0]);
            if (problem) {
                problem.damageMultiplier = sword.damageMultiplier || 1;
                problem.source = 'sword';
                return problem;
            }
        }

        // 3. Last resort: legacy generation (should rarely happen)
        const problem = this.mathEngine.generateBossPhaseProblem(
            sword.mathProblemType!, sword.mathProblemMax || 5
        );
        problem.damageMultiplier = sword.damageMultiplier || 1;
        problem.source = 'sword';
        return problem;
    }

    /** Generate block problems from mastery review pool (Fluent sub-atoms), with fallbacks */
    private generateBlockProblemsFromPool(count: number): MathProblem[] {
        if (this.mockMode) return this.createMockProblems(count);

        const masterySystem = this.getCoopSafeMasterySystem();
        const problems: MathProblem[] = [];

        const known = masterySystem.drawKnownAdvancedBlockKeys(count);
        if (known !== null) {
            return known.map(key => this.mathEngine.generateProblemFromKey(key, 'practice'))
                .filter((problem): problem is MathProblem => problem !== null);
        }

        const comparison = masterySystem.drawPracticeBattleProblems(count, key => this.mathEngine.generateProblemFromKey(key, 'practice'))
            ?? masterySystem.generateComparisonBattleProblems(count);
        if (comparison) return comparison;

        // 1. Try review pool (Fluent sub-atoms)
        const reviewKeys = masterySystem.drawFromReviewPool(count);
        for (const key of reviewKeys) {
            const problem = this.mathEngine.generateProblemFromKey(key);
            if (problem) problems.push(problem);
        }

        // 2. Fallback for remaining: standard mastery pool
        if (problems.length < count) {
            const remaining = count - problems.length;
            const poolKeys = masterySystem.drawFromPool(remaining);
            for (const key of poolKeys) {
                const problem = this.mathEngine.generateProblemFromKey(key);
                if (problem) problems.push(problem);
            }
        }

        return problems;
    }

    /** Generate pet problem from mastery review pool (Fluent sub-atoms), with fallbacks */
    private generatePetProblemFromPool(pet: PetDefinition): MathProblem | null {
        const masterySystem = this.getCoopSafeMasterySystem();

        const comparison = (masterySystem.drawPracticeBattleProblems(1, key => this.mathEngine.generateProblemFromKey(key, 'practice'))
            ?? masterySystem.generateComparisonBattleProblems(1))?.[0];
        if (comparison) {
            comparison.source = 'pet';
            comparison.damageMultiplier = pet.damageMultiplier || 1;
            return applyProblemComplexityDamage(comparison);
        }

        // 1. Try review pool (Fluent sub-atoms) — same as shield block
        const reviewKeys = masterySystem.drawFromReviewPool(1);
        if (reviewKeys.length > 0) {
            const problem = this.mathEngine.generateProblemFromKey(reviewKeys[0]);
            if (problem) {
                problem.damageMultiplier = pet.damageMultiplier || 1;
                problem.source = 'pet';
                return applyProblemComplexityDamage(problem);
            }
        }

        // 2. Fallback: standard mastery pool
        const poolKeys = masterySystem.drawFromPool(1);
        if (poolKeys.length > 0) {
            const problem = this.mathEngine.generateProblemFromKey(poolKeys[0]);
            if (problem) {
                problem.damageMultiplier = pet.damageMultiplier || 1;
                problem.source = 'pet';
                return applyProblemComplexityDamage(problem);
            }
        }

        // 3. Last resort: legacy pet problem generation
        return applyProblemComplexityDamage(this.mathEngine.generatePetTurnProblem(pet));
    }

    private getEquippedShield(): ItemDefinition | null {
        const player = this.gameState.getPlayer();
        if (!player.equippedShield) return null;

        const items = this.cache.json.get('items') as ItemDefinition[];
        return items.find(item => item.id === player.equippedShield) || null;
    }

    private startBlockPhase(damage: number): void {
        if (damage <= 0) {
            if (!this.applyDamageToPlayer(0)) return;
            if (this.blockPhaseResumeCallback) {
                this.blockPhaseResumeCallback();
                this.blockPhaseResumeCallback = undefined;
            }
            return;
        }
        const shield = this.getEquippedShield();
        if (!shield) {
            // No shield - apply damage directly and resume enemy attack sequence
            if (!this.applyDamageToPlayer(damage)) return;
            if (this.blockPhaseResumeCallback) {
                this.blockPhaseResumeCallback();
                this.blockPhaseResumeCallback = undefined;
            }
            return;
        }

        this.isBlockPhase = true;
        this.pendingDamage = damage;
        this.blockCorrectCount = 0;
        this.currentBlockPower = shield.blockPower ?? shield.blockAttempts ?? 1;

        // The common board carries the shield and incoming attack in its footer.
        // Keep the former top banner hidden so it cannot cover the lesson header.
        this.blockUI.setVisible(false);
        this.blockDamageText.setText(`⚔ ${damage}`);
        this.blockTimerText.setVisible(false); // Timer removed; block ends on completion
        this.blockAttemptsText.setText(`🛡 0`);

        // Generate block problems from mastery review pool (Fluent sub-atoms)
        const problems = this.generateBlockProblemsFromPool(1);
        if (problems.length === 0) {
            // Fresh/imported saves may not have a populated mastery pool yet.
            // A shield turn must still contain exactly one answerable problem.
            problems.push(this.mathEngine.generateBlockProblem(shield));
        }
        this.battleState.currentProblems = problems;

        // DEBUG: Log block phase setup
        console.log('[BattleScene] Block phase started:', {
            shieldId: shield?.id,
            blockPower: this.currentBlockPower,
            mathProblemTypes: shield?.mathProblemTypes,
            problems: problems.map(p => ({ answer: p.answer, choices: p.choices }))
        });

        this.mathBoardContext = 'block';
        this.mathBoard.show(problems, {
            ...this.getComparisonBoardOptions(this.getCoopSafeMasterySystem()),
            defense: { power: this.currentBlockPower, incomingDamage: damage },
        });
        this.checkpointFoxCombat();
        this.renderBattleActionDock();
    }

    private endBlockPhase(): void {
        // Guard against being called twice (timer + answer callback race)
        if (!this.isBlockPhase) return;

        this.isBlockPhase = false;
        this.mathBoardContext = null;
        this.blockUI.setVisible(false);
        this.mathBoard.hide(); // Always hide math board when block phase ends

        // Stop timer
        if (this.blockTimerEvent) {
            this.blockTimerEvent.destroy();
            this.blockTimerEvent = null;
        }

        // One answer supplies the shield's configured block power; incoming damage remains the cap.
        const damageBlocked = Math.min(this.blockCorrectCount, this.pendingDamage);
        const finalDamage = this.pendingDamage - damageBlocked;

        // Play defense animation if player blocked at least 1 damage
        if (damageBlocked > 0) {
            this.playHeroDefense();
            sfx(this, 'combat.block');
        }

        // Show block result only if player actually blocked something
        if (damageBlocked > 0) {
            const blockMessage = finalDamage === 0
                ? 'ZABLOKOVÁNO!'
                : `-${damageBlocked}`;

            const blockText = this.add.text(640, 180, blockMessage.toUpperCase(), {
                resolution: 2,
                fontSize: '28px',
                fontFamily: 'Arial, sans-serif',
                color: '#4488ff',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 4,
            }).setOrigin(0.5).setDepth(200);
            this.blockResultText = blockText;

            this.tweens.add({
                targets: blockText,
                alpha: 0,
                y: 100,
                duration: 1500,
                onComplete: () => {
                    if (this.blockResultText === blockText) this.blockResultText = null;
                    blockText.destroy();
                },
            });
        }

        // Apply remaining damage
        if (!this.applyDamageToPlayer(finalDamage, damageBlocked)) return;

        // Resume the attack sequence (continue movement, play attack anim, return enemy)
        if (this.blockPhaseResumeCallback) {
            this.blockPhaseResumeCallback();
            this.blockPhaseResumeCallback = undefined;
        }
    }

    private applyDamageToPlayer(damage: number, shieldBlocked = 0): boolean {
        const isTargetB = this.isCoopMode && this.currentEnemyAttackTarget === 'B';
        let blocked = shieldBlocked;
        this.foxEnemyHitCommitted = true;
        if (this.foxSession) {
            const result = this.foxSession.applyIncomingDamage(isTargetB ? 'B' : 'A', Math.max(0, damage));
            if (!result.ok) {
                this.foxEnemyHitCommitted = false;
                this.showFoxSaveRetry(() => this.applyDamageToPlayer(damage, shieldBlocked), () => {
                    const resume = this.blockPhaseResumeCallback; this.blockPhaseResumeCallback = undefined; resume?.();
                });
                return false;
            }
            this.applyFoxCombat(result.combat);
            damage = result.damage;
            blocked += result.preparedBlock + result.foxBlocked;
            if (result.preparedBlock > 0) { this.showPreparationEffect('shield', result.preparedBlock); sfx(this, 'prep.consume'); }
            if (result.foxBlocked > 0) {
                this.syncFoxShields();
                this.foxEffects.block(isTargetB ? 'B' : 'A', isTargetB ? this.heroB! : this.hero);
                sfx(this, 'combat.block');
            }
        } else if (isTargetB) {
            this.battleState.playerBHp = Math.max(0, (this.battleState.playerBHp ?? 0) - damage);
            this.updateHpBar(this.heroBHpBar!, this.battleState.playerBHp, this.battleState.playerBMaxHp ?? this.gameState.getPlayer().maxHp);
        } else {
            this.battleState.playerHp = Math.max(0, this.battleState.playerHp - damage);
            this.updateHpBar(this.heroHpBar, this.battleState.playerHp, this.gameState.getPlayer().maxHp);
        }
        if (this.arenaAtmosphere) {
            const at = isTargetB ? this.heroBContainer! : this.heroContainer;
            // Logical resolution happens before the enemy finishes approaching. Deliver once at contact.
            this.pendingArenaImpact = {id:`enemy:${++this.arenaImpactSequence}`,x:at.x,y:at.y+55,damage,blocked};
        }
        if (damage <= 0) return true;
        sfx(this, 'combat.hit');
        const hero = isTargetB ? this.heroB! : this.hero;
        hero.setTint(0xff0000); this.time.delayedCall(100, () => hero.clearTint());
        if (hero instanceof MermaidSprite) hero.flinch();
        return true;
    }

    private deliverArenaDefenseImpact(): void {
        const impact = this.pendingArenaImpact; this.pendingArenaImpact = undefined;
        if (impact) this.arenaAtmosphere?.playImpact(impact);
    }

    private showFoxSaveRetry(retry: () => boolean, done: () => void): void {
        if (this.foxSaveRetry) return;
        this.foxBusy = true; this.mathBoard.suspend('save-retry'); this.renderBattleActionDock();
        const host = this.foxTargetLayout.retry;
        const root = this.add.container(0, 0).setDepth(host.depth).setName('foxSaveRetry');
        this.foxSaveRetry = root;
        root.add(this.add.rectangle(640, 360, 1280, 720, 0x031522, .6).setInteractive());
        const button = new BattleDockControl(this, host, 'foxRetrySave', 'battle-dock-round-v3', 'battle-dock-gem-v3', 'battle-dock-gem-v3', () => {
            if (!retry()) { button.setEnabled(true); return; }
            root.destroy(true); this.foxSaveRetry = null; this.foxBusy = false;
            this.mathBoard.resume('save-retry'); this.renderBattleActionDock();
            done();
        });
        button.normalIcon.setVisible(false); button.activeIcon.setVisible(false);
        button.surface.add(this.add.graphics().lineStyle(6, 0xffe5a2).beginPath().arc(0, 0, 24, .3, Math.PI * 1.9).strokePath()
            .fillStyle(0xffe5a2).fillTriangle(22, -17, 35, -6, 15, -3));
        button.setEnabled(true); root.add(button.root);
    }

    // Helper to get current target enemy index (first alive enemy)
    private getCurrentEnemyIndex(): number {
        const idx = this.battleState.selectedEnemyIndex;
        // If current target is dead, find next alive enemy
        if (this.battleState.enemies[idx].hp <= 0) {
            const aliveIdx = this.battleState.enemies.findIndex(e => e.hp > 0);
            if (aliveIdx >= 0) {
                this.battleState.selectedEnemyIndex = aliveIdx;
                return aliveIdx;
            }
        }
        return idx;
    }

    // Find next alive enemy after the given index (-1 to start from beginning)
    private findNextAliveEnemy(afterIndex: number): number {
        for (let i = afterIndex + 1; i < this.battleState.enemies.length; i++) {
            if (this.battleState.enemies[i].hp > 0) {
                return i;
            }
        }
        return -1; // No more alive enemies
    }

    // Check if all enemies are dead or continue battle
    private checkVictoryOrContinue(): void {
        const allDead = this.battleState.enemies.every(e => e.hp <= 0);
        if (allDead) {
            this.targetIndicator.setVisible(false);

            // Check if this is a boss with more phases
            if (this.isBoss && this.currentBossPhase < this.bossPhases.length - 1) {
                this.triggerBossPhaseTransition();
            } else {
                this.setPhase('victory');
            }
        } else {
            // Select next alive enemy and update indicator
            this.getCurrentEnemyIndex();
            this.updateTargetIndicator();
            this.setPhase(this.turnManager.nextPhaseWhenEnemiesRemain());
        }
    }

    /**
     * Get the correct animation key for a boss enemy, respecting phase overrides
     */
    private getBossAnimKey(idx: number, slot: 'idle' | 'attack' | 'hurt' | 'death'): string {
        const prefix = this.enemyAnimPrefixes[idx];
        if (this.isBoss && idx === 0) {
            const o = this.bossPhaseAnimOverrides;
            if (slot === 'idle' && o.idleAnim) return o.idleAnim;
            if (slot === 'attack' && o.attackAnim) return o.attackAnim;
        }
        if (slot === 'attack') return `${prefix}-attack`;
        return `${prefix}-${slot}`;
    }

    /**
     * Get the animation definition key for enemy attack movement data
     */
    private getBossAttackAnimDefKey(idx: number): string {
        if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.attackAnim) {
            return this.bossPhaseAnimOverrides.attackAnim;
        }
        return `${this.enemyAnimPrefixes[idx]}-attack-anim`;
    }

    /**
     * Apply animation overrides from a boss phase config
     */
    private applyBossPhaseOverrides(phase: typeof this.bossPhases[0]): void {
        this.bossPhaseAnimOverrides = {
            idleAnim: phase.idleAnim,
            attackAnim: phase.attackAnim,
            tint: phase.tint ? parseInt(phase.tint, 16) : undefined,
            deathSequence: phase.deathSequence,
        };
    }

    /**
     * Play a chained sequence of animations for boss death
     */
    private playBossDeathSequence(
        idx: number,
        sprite: Phaser.GameObjects.Sprite,
        onComplete: () => void
    ): void {
        const sequence = [...this.bossPhaseAnimOverrides.deathSequence!];
        const playNext = () => {
            if (sequence.length === 0) {
                this.tweens.add({
                    targets: this.enemyContainers[idx],
                    alpha: 0,
                    duration: 500,
                    onComplete: () => onComplete(),
                });
                return;
            }
            const animKey = sequence.shift()!;
            if (this.anims.exists(animKey)) {
                sprite.play(animKey);
                sprite.once('animationcomplete', playNext);
            } else {
                console.warn(`[BattleScene] Boss death sequence anim missing: ${animKey}`);
                playNext();
            }
        };
        playNext();
    }

    /**
     * Trigger boss phase transition
     */
    private triggerBossPhaseTransition(): void {
        sfx(this, 'combat.phase');
        // Get the current (just defeated) phase's healPercent before advancing
        const currentPhase = this.bossPhases[this.currentBossPhase];
        const healPercent = currentPhase?.healPercent ?? 0;
        const healAmount = Math.floor(this.firstHeroMaxHp() * healPercent / 100);

        // A reload during this visual transition must enter this phase exactly once.
        this.foxBossTransition = { healAmount, healPercent, applied: false };
        // Advance to next phase
        this.currentBossPhase++;
        this.tidalAttacks = { A: 0, B: 0 };
        const nextPhase = this.bossPhases[this.currentBossPhase];

        // Setup ability tracking for the new phase
        this.currentPhaseAbility = nextPhase.ability || null;
        this.lastStandTriggered = false; // Reset for new phase
        this.checkpointFoxCombat();
        this.renderBattleActionDock();

        console.log(`[BattleScene] Boss phase transition! Phase ${this.currentBossPhase + 1}: ${nextPhase.nameCs}, ability: ${this.currentPhaseAbility}, heal: ${healAmount} (${healPercent}%), transitionAnim: ${nextPhase.transitionAnim || 'none'}`);

        // Make boss visible again before transition animation
        this.enemyContainers[0].setAlpha(1);
        this.enemies[0].setAlpha(1);

        const key = nextPhase.transitionAnim;
        if (key && this.anims.exists(key)) {
            // Name the change as the roots and flames appear, before the new idle pose.
            if (this.forestGuardian) this.announceGuardianPhase(nextPhase.ability);
            const duration = this.anims.get(key).duration;
            this.enemies[0].once(`animationcomplete-${key}`, () =>
                this.showBossPhaseOverlay(nextPhase, healAmount, healPercent, duration));
            this.enemies[0].play(key);
        } else {
            this.showBossPhaseOverlay(nextPhase, healAmount, healPercent);
        }
    }

    private announceGuardianPhase(ability?: string | null): void {
        if (ability === 'vengeful_strike') voice(this, 'vo.verdant.fury');
        if (ability === 'last_stand') voice(this, 'vo.verdant.stand');
    }

    private applyLandBossPhase(nextPhase: typeof this.bossPhases[0], healPercent: number): void {
        this.healBossPhase(healPercent);

        // Reset boss HP and attack for new phase
        const boss = this.battleState.enemies[0];
        boss.hp = nextPhase.hp;
        boss.maxHp = nextPhase.hp;
        boss.attack = Math.max(0, nextPhase.attack - this.ritualBossAttackReduction);
        boss.defense = nextPhase.defense;
        boss.name = `${this.enemyDefs[0].name.split(' - ')[0]} - ${nextPhase.nameCs}`;

        // Update HP bar
        this.updateHpBar(this.enemyHpBars[0], boss.hp, boss.maxHp);

        // Make sure boss is visible
        this.enemyContainers[0].setAlpha(1);
        this.enemies[0].setAlpha(1);

        // Apply new phase animation overrides
        this.applyBossPhaseOverrides(nextPhase);

        // Apply persistent tint if set, or clear
        if (this.bossPhaseAnimOverrides.tint) {
            this.enemies[0].setTint(this.bossPhaseAnimOverrides.tint);
        } else {
            this.enemies[0].clearTint();
        }

        // Play new idle animation
        const idleAnim = this.getBossAnimKey(0, 'idle');
        if (this.anims.exists(idleAnim)) {
            this.enemies[0].play(idleAnim);
        }

        // Compensate scale for frame size differences between spritesheets
        // Keep visual size consistent across phase transitions
        const origFrameW = this.enemyContainers[0]?.getData('origFrameW') as number | undefined;
        const currentFrameW = this.enemies[0].width;
        if (origFrameW && currentFrameW && origFrameW !== currentFrameW && this.enemyDefs[0]?.scale) {
            const compensatedScale = this.enemyDefs[0].scale * (origFrameW / currentFrameW);
            this.enemies[0].setScale(compensatedScale);
        }

        if (this.foxBossTransition) this.foxBossTransition.applied = true;
        this.checkpointFoxCombat();
    }

    private finishLandBossTransition(): void {
        this.targetIndicator.setVisible(true);
        this.updateTargetIndicator();
        this.foxBossTransition = null;
        this.setPhase('enemy_turn');
    }

    /**
     * Show the phase transition overlay UI and apply phase changes
     */
    private showBossPhaseOverlay(
        nextPhase: typeof this.bossPhases[0],
        healAmount: number,
        healPercent: number,
        transitionMs?: number,
    ): void {
        if (this.depthBossHud) {
            this.depthBossHud.transition(nextPhase, healPercent, () => {
                this.healBossPhase(healPercent);
                const boss = this.battleState.enemies[0];
                boss.hp = boss.maxHp = nextPhase.hp;
                boss.attack = nextPhase.attack; boss.defense = nextPhase.defense;
                boss.name = `${this.enemyDefs[0].name} - ${nextPhase.nameCs}`;
                this.updateHpBar(this.enemyHpBars[0], boss.hp, boss.maxHp);
                this.applyBossPhaseOverrides(nextPhase);
                this.enemies[0].play(this.getBossAnimKey(0, 'idle'));
                if (this.foxBossTransition) this.foxBossTransition.applied = true;
                this.checkpointFoxCombat();
                this.refreshDepthBossHud();
                this.targetIndicator.setVisible(true); this.updateTargetIndicator();
                this.foxBossTransition = null;
                this.setPhase('enemy_turn');
            });
            return;
        }
        if (this.forestGuardian) {
            // A checkpoint can resume here without replaying the animation.
            if (transitionMs === undefined) this.announceGuardianPhase(nextPhase.ability);
            this.applyLandBossPhase(nextPhase, healPercent);
            // Leave room for the longest line (3.26 s) including the transformation.
            // Sound settings, decoding and network latency never gate the enemy turn.
            const pause = Math.max(650, 3450 - (transitionMs ?? 0));
            this.time.delayedCall(pause, () => this.finishLandBossTransition());
            return;
        }
        // Show phase transition overlay
        const overlay = this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.7).setDepth(100);

        // Phase transition text
        const phaseText = this.add.text(640, 280, `⚔️ ${nextPhase.nameCs} ⚔️`, {
            fontSize: '48px',
            fontFamily: 'Arial, sans-serif',
            color: '#ff6644',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5).setDepth(101).setAlpha(0);

        // Heal player text (percentage-based)
        let healText: Phaser.GameObjects.Text | null = null;
        if (healAmount > 0) {
            const label = this.coopSession ? `💚 +${healPercent}%` : `💚 +${healAmount} HP (${healPercent}%)`;
            healText = this.add.text(640, 350, label, {
                fontSize: '32px',
                fontFamily: 'Arial, sans-serif',
                color: '#44ff44',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 4
            }).setOrigin(0.5).setDepth(101).setAlpha(0);
        }

        // Ability preview text
        let abilityText: Phaser.GameObjects.Text | null = null;
        if (nextPhase.ability) {
            const abilityNames: Record<string, string> = {
                'vengeful_strike': '💢 Watch out for Vengeful Strike!',
                'last_stand': '🛡️ Beware of Last Stand!'
            };
            const abilityHint = abilityNames[nextPhase.ability] || '';
            if (abilityHint) {
                abilityText = this.add.text(640, 420, abilityHint, {
                    fontSize: '24px',
                    fontFamily: 'Arial, sans-serif',
                    color: '#ffaa44',
                    fontStyle: 'italic',
                    stroke: '#000000',
                    strokeThickness: 3
                }).setOrigin(0.5).setDepth(101).setAlpha(0);
            }
        }

        // Animate phase text in
        this.tweens.add({
            targets: phaseText,
            alpha: 1,
            scale: { from: 0.5, to: 1 },
            duration: 500,
            ease: 'Back.out'
        });

        if (healText) {
            this.tweens.add({
                targets: healText,
                alpha: 1,
                duration: 500,
                delay: 300
            });
        }

        if (abilityText) {
            this.tweens.add({
                targets: abilityText,
                alpha: 1,
                duration: 500,
                delay: 500
            });
        }

        // After delay, apply phase changes and continue battle
        this.time.delayedCall(2500, () => {
            this.applyLandBossPhase(nextPhase, healPercent);
            // Fade out overlay
            this.tweens.add({
                targets: [overlay, phaseText, healText, abilityText].filter(Boolean),
                alpha: 0,
                duration: 500,
                onComplete: () => {
                    overlay.destroy();
                    phaseText.destroy();
                    healText?.destroy();
                    abilityText?.destroy();

                    this.finishLandBossTransition();
                }
            });
        });
    }

    private firstHeroMaxHp(): number {
        return this.coopSession?.playerAMaxHp ||
            (this.depthBossHud && this.depthPlayerMaxHp) || this.gameState.getPlayer().maxHp;
    }

    private healBossPhase(percent: number): void {
        // A saved transition may resume while B is active. The stored amount
        // is for presentation only, never a shared heal or a shared HP cap.
        const state = this.battleState;
        const maxA = this.firstHeroMaxHp();
        state.playerHp = phaseHealth(state.playerHp, maxA, percent);
        this.updateHpBar(this.heroHpBar, state.playerHp, maxA);
        if (state.playerBHp != null && state.playerBMaxHp != null) {
            state.playerBHp = phaseHealth(state.playerBHp, state.playerBMaxHp, percent);
            if (this.heroBHpBar) this.updateHpBar(this.heroBHpBar, state.playerBHp, state.playerBMaxHp);
        }
    }

    private playHeroAttack(): void {
        sfx(this, 'combat.swing');
        const idx = this.getCurrentEnemyIndex();
        const enemyContainer = this.enemyContainers[idx];
        const enemySprite = this.enemies[idx];
        const enemyHpBar = this.enemyHpBars[idx];
        const animPrefix = this.enemyAnimPrefixes[idx];

        const startX = this.heroContainer.x;
        const startY = this.heroContainer.y;
        // Move to enemy's actual position (offset slightly to the left)
        // A swimmer stops where her blade reaches the enemy rather than on top of it.
        const reach = this.hero instanceof MermaidSprite ? this.hero.strikeOffset : { x: 50, y: 0 };
        const targetX = enemyContainer.x - reach.x;
        const targetY = enemyContainer.y - reach.y;

        // Hero appears on top during attack
        this.heroContainer.setDepth(BattleScene.ATTACK_DEPTH);

        // Start animation immediately
        this.hero.play(this.playerSpriteConfig.attackAnim);

        // Get movement data from animation definition
        const attackAnim = this.animationDefs[this.playerSpriteConfig.attackAnim];
        const movement = attackAnim?.movement;
        const jumpDuration = movement?.duration || 400;
        const jumpOffsetY = movement?.offsetY || 0;
        const jumpEase = movement?.ease || 'Power1';
        const returnEase = movement?.returnEase || 'Power2';

        // A split jump can finish its Y tween a frame after X. Contact requires both axes.
        let remainingApproachAxes = 2;
        const onApproachComplete = () => { if (--remainingApproachAxes === 0) onContact(); };

        // X movement (horizontal dash to enemy)
        this.tweens.add({
            targets: this.heroContainer,
            x: targetX,
            duration: jumpDuration,
            ease: jumpEase,
            onComplete: onApproachComplete,
        });

        // Y movement with jump arc (if movement type is 'jump')
        if (movement?.type === 'jump' && jumpOffsetY !== 0) {
            // Jump up during first half, land at target during second half
            this.tweens.add({
                targets: this.heroContainer,
                y: startY + jumpOffsetY,  // Jump up (negative offset = up)
                duration: jumpDuration / 2,
                ease: jumpEase,
                onComplete: () => {
                    this.tweens.add({
                        targets: this.heroContainer,
                        y: targetY,
                        duration: jumpDuration / 2,
                        ease: returnEase,
                        onComplete: onApproachComplete,
                    });
                }
            });
        } else {
            // No jump - just move directly to target Y
            this.tweens.add({
                targets: this.heroContainer,
                y: targetY,
                duration: jumpDuration,
                ease: jumpEase,
                onComplete: onApproachComplete,
            });
        }

        // After reaching enemy position, apply damage
        const onContact = () => {
            // Apply damage (damageDealt from math problems)
            const enemy = this.battleState.enemies[idx];
            const damage = resolveDamageAfterDefense(
                this.battleState.damageDealt,
                enemy.defense,
            ).damage;
            enemy.hp = Math.max(0, enemy.hp - damage);
            if (damage > 0) sfx(this, 'combat.hit');
            this.arenaAtmosphere?.playImpact({id:`player:${++this.arenaImpactSequence}`,x:enemyContainer.x,y:enemyContainer.y+55,damage,blocked:0});

            // Check for Last Stand ability (boss survives with 1 HP once)
            if (this.isBoss && enemy.hp <= 0 &&
                this.currentPhaseAbility === 'last_stand' && !this.lastStandTriggered) {
                enemy.hp = 1;
                this.lastStandTriggered = true;
                this.announceLastStand();
            }

            this.foxActionHitCommitted = true; this.checkpointFoxCombat();
            this.updateHpBar(enemyHpBar, enemy.hp, enemy.maxHp);

            // Show damage number (use container position for world coords)
            const dmgText = this.add.text(enemyContainer.x, enemyContainer.y - 50, `-${damage}`, {
                fontSize: '28px',
                fontFamily: 'Arial, sans-serif',
                color: '#ff4444',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 3,
            }).setOrigin(0.5);

            this.tweens.add({
                targets: dmgText,
                y: dmgText.y - 40,
                alpha: 0,
                duration: 800,
                onComplete: () => dmgText.destroy(),
            });

            // Enemy hit effect
            const hurtAnimKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'hurt') : `${animPrefix}-hurt`;
            enemySprite.play(hurtAnimKey);
            enemySprite.setTint(0xff0000);
            this.time.delayedCall(100, () => {
                if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.tint) {
                    enemySprite.setTint(this.bossPhaseAnimOverrides.tint);
                } else {
                    enemySprite.clearTint();
                }
            });
            enemySprite.once('animationcomplete', () => {
                if (enemy.hp > 0) {
                    const idleAnimKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'idle') : `${animPrefix}-idle`;
                    enemySprite.play(idleAnimKey);
                }
            });

            // Wait for animation to finish
            const returnAfterAttack = () => {
                this.hero.play(this.playerSpriteConfig.idleAnim);

                // Return: jump arc back to start
                if (movement?.type === 'jump' && jumpOffsetY !== 0) {
                    // Jump up then land at start
                    this.tweens.add({
                        targets: this.heroContainer,
                        y: targetY + jumpOffsetY,
                        duration: 200,
                        ease: jumpEase,
                        onComplete: () => {
                            this.tweens.add({
                                targets: this.heroContainer,
                                y: startY,
                                duration: 200,
                                ease: returnEase,
                            });
                        }
                    });
                    this.tweens.add({
                        targets: this.heroContainer,
                        x: startX,
                        duration: 400,
                        ease: returnEase,
                        onComplete: () => this.finishHeroReturn(idx, enemy, enemySprite, animPrefix)
                    });
                } else {
                    // Slide back (move container)
                    this.tweens.add({
                        targets: this.heroContainer,
                        x: startX,
                        y: startY,
                        duration: 400,
                        ease: returnEase,
                        onComplete: () => this.finishHeroReturn(idx, enemy, enemySprite, animPrefix)
                    });
                }
            };
            // Slow or resumed movement may land after the sprite animation has already ended.
            if (this.hero.anims.isPlaying && this.hero.anims.currentAnim?.key === this.playerSpriteConfig.attackAnim) {
                this.hero.once(`animationcomplete-${this.playerSpriteConfig.attackAnim}`, returnAfterAttack);
            } else returnAfterAttack();
        };
    }

    private finishHeroReturn(idx: number, enemy: BattleEnemy, enemySprite: Phaser.GameObjects.Sprite, animPrefix: string): void {
        // Reset depth to Y-based resting depth
        this.heroContainer.setDepth(this.getRestingDepth(this.heroContainer));

        // Check if ANY enemy is alive (not just the target) and pet is equipped
        const anyEnemyAlive = this.battleState.enemies.some(e => e.hp > 0);
        const nextPhase = this.turnManager.nextPhaseAfterPlayerAttack();

        if (anyEnemyAlive && this.equippedPetDef && this.petContainer) {
            // If the targeted enemy died, play its death animation before next phase
            if (enemy.hp <= 0) {
                this.playEnemyDeathAndFade(idx, enemySprite, animPrefix, () => {
                    this.setPhase(nextPhase);
                });
            } else {
                this.setPhase(nextPhase);
            }
        } else {
            this.continueAfterAttack(idx, enemy, enemySprite, animPrefix);
        }
    }

    private playEnemyDeathAndFade(idx: number, enemySprite: Phaser.GameObjects.Sprite, animPrefix: string, onComplete: () => void): void {
        sfx(this, 'combat.release');
        if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.deathSequence?.length) {
            this.playBossDeathSequence(idx, enemySprite, onComplete);
        } else {
            const deathKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'death') : `${animPrefix}-death`;
            enemySprite.play(deathKey);
            enemySprite.once('animationcomplete', () => {
                this.tweens.add({
                    targets: this.enemyContainers[idx],
                    alpha: 0,
                    duration: 500,
                    onComplete: () => onComplete(),
                });
            });
        }
    }

    private continueAfterAttack(idx: number, enemy: BattleEnemy, enemySprite: Phaser.GameObjects.Sprite, animPrefix: string): void {
        if (enemy.hp <= 0) {
            const allDead = this.battleState.enemies.every(e => e.hp <= 0);

            const afterDeath = () => {
                if (allDead) {
                    this.targetIndicator.setVisible(false);
                    if (this.isBoss && this.currentBossPhase < this.bossPhases.length - 1) {
                        this.triggerBossPhaseTransition();
                    } else {
                        this.setPhase('victory');
                    }
                } else {
                    // Enemies remain — use correct phase routing (not always enemy_turn)
                    this.getCurrentEnemyIndex();
                    this.updateTargetIndicator();
                    this.setPhase(this.turnManager.nextPhaseAfterPlayerAttack());
                }
            };

            if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.deathSequence?.length) {
                this.playBossDeathSequence(idx, enemySprite, afterDeath);
            } else {
                const deathKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'death') : `${animPrefix}-death`;
                enemySprite.play(deathKey);
                enemySprite.once('animationcomplete', () => {
                    this.time.delayedCall(1000, () => {
                        this.tweens.add({
                            targets: this.enemyContainers[idx],
                            alpha: 0,
                            duration: 500,
                            onComplete: afterDeath,
                        });
                    });
                });
            }
        } else {
            // No pet equipped, go to next phase after player attack
            this.setPhase(this.turnManager.nextPhaseAfterPlayerAttack());
        }
    }

    private playHeroMiss(): void {
        // Show "MISS" text
        const missText = this.add.text(this.heroContainer.x, this.heroContainer.y - 50, 'VEDLE!', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaaaaa',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
        }).setOrigin(0.5);

        this.tweens.add({
            targets: missText,
            y: missText.y - 40,
            alpha: 0,
            duration: 800,
            onComplete: () => {
                missText.destroy();
                this.setPhase(this.turnManager.nextPhaseAfterPlayerAttack());
            }
        });
    }

    // --- Player B attack/miss (reuses Player A's animation logic) ---

    private playHeroBAttack(): void {
        sfx(this, 'combat.swing');
        if (!this.heroBContainer || !this.heroB || !this.heroBSpriteConfig) {
            this.setPhase(this.turnManager.nextPhaseAfterPlayerB());
            return;
        }

        const idx = this.getCurrentEnemyIndex();
        const enemyContainer = this.enemyContainers[idx];
        const enemySprite = this.enemies[idx];
        const animPrefix = this.enemyAnimPrefixes[idx];
        const enemy = this.battleState.enemies[idx];

        const startX = this.heroBContainer.x;
        const startY = this.heroBContainer.y;
        const reach = this.heroB instanceof MermaidSprite ? this.heroB.strikeOffset : { x: 50, y: 0 };
        const targetX = enemyContainer.x - reach.x;
        const targetY = enemyContainer.y - reach.y;

        this.heroBContainer.setDepth(BattleScene.ATTACK_DEPTH);

        // Use same animation pipeline as Player A
        this.heroB.play(this.heroBSpriteConfig.attackAnim);

        const attackAnim = this.animationDefs[this.heroBSpriteConfig.attackAnim];
        const movement = attackAnim?.movement;
        const jumpDuration = movement?.duration || 400;
        const jumpOffsetY = movement?.offsetY || 0;
        const jumpEase = movement?.ease || 'Power1';
        const returnEase = movement?.returnEase || 'Power2';

        // A split jump can finish its Y tween a frame after X. Contact requires both axes.
        let remainingApproachAxes = 2;
        const onApproachComplete = () => { if (--remainingApproachAxes === 0) onContact(); };

        // X movement (same as Player A)
        this.tweens.add({
            targets: this.heroBContainer,
            x: targetX,
            duration: jumpDuration,
            ease: jumpEase,
            onComplete: onApproachComplete,
        });

        // Y movement with jump arc (same as Player A)
        if (movement?.type === 'jump' && jumpOffsetY !== 0) {
            this.tweens.add({
                targets: this.heroBContainer,
                y: startY + jumpOffsetY,
                duration: jumpDuration / 2,
                ease: jumpEase,
                onComplete: () => {
                    this.tweens.add({
                        targets: this.heroBContainer,
                        y: targetY,
                        duration: jumpDuration / 2,
                        ease: returnEase,
                        onComplete: onApproachComplete,
                    });
                }
            });
        } else {
            this.tweens.add({
                targets: this.heroBContainer,
                y: targetY,
                duration: jumpDuration,
                ease: jumpEase,
                onComplete: onApproachComplete,
            });
        }

        // After reaching enemy, apply damage (same timing as Player A)
        const onContact = () => {
            const damage = resolveDamageAfterDefense(
                this.battleState.damageDealt,
                enemy.defense,
            ).damage;
            enemy.hp = Math.max(0, enemy.hp - damage);
            if (damage > 0) sfx(this, 'combat.hit');
            this.arenaAtmosphere?.playImpact({id:`player:${++this.arenaImpactSequence}`,x:enemyContainer.x,y:enemyContainer.y+55,damage,blocked:0});
            this.foxActionHitCommitted = true; this.checkpointFoxCombat();
            this.updateHpBar(this.enemyHpBars[idx], Math.max(0, enemy.hp), enemy.maxHp);

            // Show damage number
            const dmgText = this.add.text(enemyContainer.x, enemyContainer.y - 50, `-${damage}`, {
                fontSize: '28px', fontFamily: 'Arial, sans-serif',
                color: '#ff4444', fontStyle: 'bold',
                stroke: '#000000', strokeThickness: 3,
            }).setOrigin(0.5);
            this.tweens.add({
                targets: dmgText,
                y: dmgText.y - 40, alpha: 0, duration: 800,
                onComplete: () => dmgText.destroy(),
            });

            // Enemy hit effect (same as Player A)
            const hurtAnimKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'hurt') : `${animPrefix}-hurt`;
            enemySprite.play(hurtAnimKey);
            enemySprite.setTint(0xff0000);
            this.time.delayedCall(100, () => {
                if (this.isBoss && idx === 0 && this.bossPhaseAnimOverrides.tint) {
                    enemySprite.setTint(this.bossPhaseAnimOverrides.tint);
                } else {
                    enemySprite.clearTint();
                }
            });
            enemySprite.once('animationcomplete', () => {
                if (enemy.hp > 0) {
                    const idleAnimKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'idle') : `${animPrefix}-idle`;
                    enemySprite.play(idleAnimKey);
                }
            });

            // Wait for attack animation to finish, then return (same as Player A)
            const returnAfterAttack = () => {
                this.heroB!.play(this.heroBSpriteConfig!.idleAnim);

                // Return: jump arc back to start (same as Player A)
                if (movement?.type === 'jump' && jumpOffsetY !== 0) {
                    this.tweens.add({
                        targets: this.heroBContainer,
                        y: targetY + jumpOffsetY,
                        duration: 200,
                        ease: jumpEase,
                        onComplete: () => {
                            this.tweens.add({
                                targets: this.heroBContainer,
                                y: startY,
                                duration: 200,
                                ease: returnEase,
                            });
                        }
                    });
                    this.tweens.add({
                        targets: this.heroBContainer,
                        x: startX,
                        duration: 400,
                        ease: returnEase,
                        onComplete: () => this.finishHeroBReturn(idx, enemy, enemySprite, animPrefix)
                    });
                } else {
                    this.tweens.add({
                        targets: this.heroBContainer,
                        x: startX, y: startY,
                        duration: 400,
                        ease: returnEase,
                        onComplete: () => this.finishHeroBReturn(idx, enemy, enemySprite, animPrefix),
                    });
                }
            };
            // Slow or resumed movement may land after the sprite animation has already ended.
            if (this.heroB!.anims.isPlaying && this.heroB!.anims.currentAnim?.key === this.heroBSpriteConfig!.attackAnim) {
                this.heroB!.once(`animationcomplete-${this.heroBSpriteConfig!.attackAnim}`, returnAfterAttack);
            } else returnAfterAttack();
        };
    }

    private finishHeroBReturn(idx: number, enemy: BattleEnemy, enemySprite: Phaser.GameObjects.Sprite, animPrefix: string): void {
        if (this.heroBContainer) this.heroBContainer.setDepth(this.getRestingDepth(this.heroBContainer));

        const anyEnemyAlive = this.battleState.enemies.some(e => e.hp > 0);
        const nextPhase = this.turnManager.nextPhaseAfterPlayerB();

        if (enemy.hp <= 0) {
            // Enemy died — play death, then check victory or continue
            if (anyEnemyAlive) {
                this.playEnemyDeathAndFade(idx, enemySprite, animPrefix, () => {
                    this.setPhase(nextPhase);
                });
            } else {
                this.playEnemyDeathAndFade(idx, enemySprite, animPrefix, () => {
                    this.checkVictoryOrContinue();
                });
            }
        } else {
            this.setPhase(nextPhase);
        }
    }

    private playHeroBMiss(): void {
        if (!this.heroBContainer) {
            this.setPhase(this.turnManager.nextPhaseAfterPlayerB());
            return;
        }

        const missText = this.add.text(this.heroBContainer.x, this.heroBContainer.y - 50, 'VEDLE!', {
            fontSize: '28px', fontFamily: 'Arial, sans-serif',
            color: '#aaaaaa', fontStyle: 'bold',
            stroke: '#000000', strokeThickness: 3,
        }).setOrigin(0.5);

        this.tweens.add({
            targets: missText,
            y: missText.y - 40, alpha: 0, duration: 800,
            onComplete: () => {
                missText.destroy();
                this.setPhase(this.turnManager.nextPhaseAfterPlayerB());
            }
        });
    }

    private syncDepthBossHud(): void {
        this.depthBossHud?.setVisible(!this.mathBoard.getContainer().visible);
    }

    private refreshDepthBossHud(): void {
        const config = this.resolvedJourneyEncounter?.boss?.tidalWave;
        const targets: ('A' | 'B')[] = this.isCoopMode ? ['A', 'B'] : ['A'];
        const nextWave = config && this.currentPhaseAbility === 'tidal_wave'
            ? targets.filter(target => resolveTidalWave(config, this.tidalAttacks[target] + 1, false).wave) : [];
        const warning = nextWave.length ? `Příště silná vlna${this.isCoopMode ? `: ${nextWave.join(' + ')}` : ''}` : '';
        this.depthBossHud?.update(this.currentBossPhase, this.bossPhases.length, warning);
    }

    private playEnemyAttack(): void {
        this.pendingArenaImpact = undefined;
        this.foxEnemyHitCommitted = false; this.checkpointFoxCombat();
        sfx(this, 'combat.swing');
        const idx = this.currentAttackingEnemyIndex;
        const enemyContainer = this.enemyContainers[idx];
        const enemySprite = this.enemies[idx];
        const animPrefix = this.enemyAnimPrefixes[idx];
        const enemyDef = this.battleState.enemies[idx];

        // Co-op: determine attack target (alternating per round, decided at enemy_turn start)
        const targetContainer = (this.isCoopMode && this.currentEnemyAttackTarget === 'B' && this.heroBContainer)
            ? this.heroBContainer
            : this.heroContainer;

        const startX = enemyContainer.x;
        const startY = enemyContainer.y;
        // An attacker meets a swimmer at her shield rather than covering her: the two bodies just overlap.
        const targetHero = targetContainer === this.heroBContainer ? this.heroB : this.hero;
        const targetX = targetContainer.x + (targetHero instanceof MermaidSprite
            ? targetHero.guardOffset + battleBodyBounds(enemySprite).width / 2 - 12 : 50);
        const targetY = targetContainer.y;

        // Store start position for return after attack
        this.enemyAttackStartPosition = { x: startX, y: startY };

        // Get enemy attack animation movement data
        const attackDefKey = (this.isBoss && idx === 0) ? this.getBossAttackAnimDefKey(0) : `${animPrefix}-attack-anim`;
        const attackAnim = this.animationDefs[attackDefKey];
        const movement = attackAnim?.movement;
        const moveDuration = movement?.duration || 400;
        const moveEase = movement?.ease || 'Power1';

        // Enemy appears on top during attack
        enemyContainer.setDepth(BattleScene.ATTACK_DEPTH);

        // Play attack animation immediately during approach
        const attackAnimName = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'attack') : `${animPrefix}-attack`;
        if (this.anims.exists(attackAnimName)) {
            enemySprite.play(attackAnimName);
        }

        // Clear previous tweens array
        this.enemyAttackTweens = [];

        // Use the actual resumed tweens as the contact clock, including pause and slow frames.
        let remainingApproachAxes = 2;
        const onApproachComplete = () => { if (--remainingApproachAxes === 0) onContact(); };

        // Horizontal movement to hero
        const xTween = this.tweens.add({
            targets: enemyContainer,
            x: targetX,
            duration: moveDuration,
            ease: moveEase,
            onComplete: onApproachComplete,
        });
        this.enemyAttackTweens.push(xTween);

        // Vertical movement based on movement type
        if (movement?.type === 'jump') {
            // Jump arc - simplified for pausable tween
            const jumpOffsetY = movement.offsetY || -40;
            const yTween = this.tweens.add({
                targets: enemyContainer,
                y: [startY + jumpOffsetY, targetY],
                duration: moveDuration,
                ease: 'Sine.easeInOut',
                onComplete: onApproachComplete,
            });
            this.enemyAttackTweens.push(yTween);
        } else if (movement?.type === 'bounce') {
            // Bouncy hop - simplified
            const bounceOffsetY = movement.offsetY || -30;
            const yTween = this.tweens.add({
                targets: enemyContainer,
                y: [startY + bounceOffsetY, targetY],
                duration: moveDuration,
                ease: 'Bounce.easeOut',
                onComplete: onApproachComplete,
            });
            this.enemyAttackTweens.push(yTween);
        } else {
            // Default/dash: direct movement
            const yTween = this.tweens.add({
                targets: enemyContainer,
                y: targetY,
                duration: moveDuration,
                ease: moveEase,
                onComplete: onApproachComplete,
            });
            this.enemyAttackTweens.push(yTween);
        }

        const onContact = () => {
            this.deliverArenaDefenseImpact();
            const returnAfterAttack = () => {
                const returnIdleKey = (this.isBoss && idx === 0) ? this.getBossAnimKey(0, 'idle') : `${animPrefix}-idle`;
                enemySprite.play(returnIdleKey);
                this.returnEnemyToPosition(idx);
            };
            // Video-sourced attacks can outlast the approach. Opt in per animation.
            if (attackAnim?.holdUntilComplete && enemySprite.anims.isPlaying
                && enemySprite.anims.currentAnim?.key === attackAnimName) {
                enemySprite.once(`animationcomplete-${attackAnimName}`, returnAfterAttack);
            } else this.time.delayedCall(100, returnAfterAttack);
        };

        // Mid-attack: pause and show block phase (100ms into movement)
        this.time.delayedCall(100, () => {
            // Pause all attack tweens
            this.enemyAttackTweens.forEach(t => t.pause());

            // Pause enemy sprite animation
            enemySprite.anims.pause();

            // Pause target hero sprite animation
            const targetHero = (this.isCoopMode && this.currentEnemyAttackTarget === 'B' && this.heroB)
                ? this.heroB : this.hero;
            targetHero.anims.pause();

            // Swap to target player's context for shield/block
            if (this.isCoopMode && this.coopSession) {
                if (this.currentEnemyAttackTarget === 'B') {
                    this.coopSession.activatePlayerB();
                } else {
                    this.coopSession.activatePlayerA();
                }
            }

            // Store resume callback for after block phase
            this.blockPhaseResumeCallback = () => {
                // Resume tweens
                this.enemyAttackTweens.forEach(t => t.resume());

                // Resume animations
                enemySprite.anims.resume();
                targetHero.anims.resume();
            };

            // Calculate enemy damage with phase abilities
            let damage = enemyDef.attack;
            const ability = this.currentPhaseAbility;
            if ((ability === 'vengeful_strike' || ability === 'last_stand') && !this.lastAnswerCorrect) {
                damage += 1;
                if (this.forestGuardian) {
                    // A bonus strike must never cut off a phase announcement or the shield rescue.
                    if (!gameAudio().voiceBusy) voice(this, 'vo.verdant.strike');
                } else {
                    this.showAbilityText(ability === 'vengeful_strike'
                        ? '💢 Vengeful Strike! +1 damage' : '🛡️ Last Stand! +1 damage');
                }
            }

            // Start block phase
            const tidal = this.resolvedJourneyEncounter?.boss?.tidalWave;
            if (this.currentPhaseAbility === 'tidal_wave' && tidal) {
                const target = this.isCoopMode ? this.currentEnemyAttackTarget : 'A';
                const wave = resolveTidalWave(tidal, ++this.tidalAttacks[target], this.tidalBlessing[target]);
                damage += wave.bonusDamage;
                if (wave.blessingUsed) this.tidalBlessing[target] = false;
                this.refreshDepthBossHud();
            }
            this.startBlockPhase(damage);
        });
    }

    /**
     * Show ability text announcement
     */
    private announceLastStand(): void {
        if (this.forestGuardian) voice(this, 'vo.verdant.saved');
        else this.showAbilityText('🛡️ Last Stand! Survived with 1 HP!');
    }

    private showAbilityText(text: string): void {
        const abilityText = this.add.text(640, 200, text, {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#ff6644',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5).setDepth(100);

        // Animate in
        abilityText.setAlpha(0);
        abilityText.setScale(0.5);
        this.tweens.add({
            targets: abilityText,
            alpha: 1,
            scale: 1,
            duration: 300,
            ease: 'Back.out',
            onComplete: () => {
                // Hold then fade out
                this.time.delayedCall(1000, () => {
                    this.tweens.add({
                        targets: abilityText,
                        alpha: 0,
                        y: abilityText.y - 30,
                        duration: 400,
                        onComplete: () => abilityText.destroy()
                    });
                });
            }
        });
    }

    /**
     * Return enemy to their starting position after attack
     */
    private returnEnemyToPosition(idx: number): void {
        const enemyContainer = this.enemyContainers[idx];

        // Use cached spawn points for accurate return position
        const enemyPos = this.cachedSpawnPoints?.enemies[idx];
        const startX = enemyPos?.x ?? this.enemyAttackStartPosition.x;
        const startY = enemyPos?.y ?? this.enemyAttackStartPosition.y;

        this.tweens.add({
            targets: enemyContainer,
            x: startX,
            y: startY,
            duration: 300,
            ease: 'Power1',
            onComplete: () => {
                enemyContainer.setDepth(this.getRestingDepth(enemyContainer));

                // Check if targeted player was defeated
                const isTargetB = this.isCoopMode && this.currentEnemyAttackTarget === 'B';
                const targetDefeated = isTargetB
                    ? (this.battleState.playerBHp ?? 0) <= 0
                    : this.battleState.playerHp <= 0;

                if (targetDefeated) {
                    if (this.isCoopMode) {
                        // Mark fallen player, dim their sprite
                        if (isTargetB) {
                            this.playerBFallen = true;
                            this.heroBContainer?.setAlpha(0.4);
                        } else {
                            // Player A fell — mark as fallen (skip A's turns going forward)
                            // For now, still check if BOTH are defeated
                        }

                        // Check if BOTH players are defeated
                        const aDefeated = this.battleState.playerHp <= 0;
                        const bDefeated = (this.battleState.playerBHp ?? 0) <= 0;
                        if (aDefeated && bDefeated) {
                            this.setPhase('defeat');
                            return;
                        }
                        // One still alive — continue
                    } else {
                        // Solo: defeat
                        this.setPhase('defeat');
                        return;
                    }
                }

                // Check if there are more enemies to attack
                const nextEnemyIdx = this.findNextAliveEnemy(idx);
                if (nextEnemyIdx >= 0) {
                    this.currentAttackingEnemyIndex = nextEnemyIdx;
                    this.foxEnemyHitCommitted = false; this.checkpointFoxCombat();
                    this.time.delayedCall(300, () => this.playEnemyAttack());
                } else {
                    // All enemies have attacked — next round
                    this.battleState.turnCount++;
                    this.setPhase(this.turnManager.nextPhaseAfterEnemies());
                }
            }
        });
    }

    private getEncounterIdForWave(waveIndex: number): string {
        const encounterId = this.arenaDefinition?.waves[waveIndex]?.id;
        if (!encounterId) {
            throw new Error(`Arena ${this.arenaLevel} has no wave at index ${waveIndex}`);
        }
        return encounterId;
    }

    private isArenaCompletionWave(): boolean {
        if (!this.arenaDefinition || !this.encounterId) {
            throw new Error('Arena completion requested without a resolved encounter');
        }
        return this.arenaDefinition.metadata.completionEncounterId === this.encounterId;
    }

    private grantsLakeScale(firstCompletion: boolean): boolean {
        return firstCompletion && this.arenaStory === 'silverpond-lake-fairy'
            && this.arenaDefinition?.cityId === 'silverpond' && this.arenaDefinition.cityArenaLevel === 3;
    }

    private getNextArenaLevel(): number | undefined {
        const nextArenaId = this.arenaDefinition?.metadata.nextArenaId;
        if (!nextArenaId || !this.encounterCatalog) return undefined;
        return this.encounterCatalog.getArenaById(nextArenaId).level;
    }

    private getNextCityArenaLevel(): number | undefined {
        const nextArenaId = this.arenaDefinition?.metadata.nextArenaId;
        if (!nextArenaId || !this.encounterCatalog) return undefined;
        return this.encounterCatalog.getArenaById(nextArenaId).cityArenaLevel;
    }

    private getArenaCompletionReward(): ArenaCompletionReward {
        if (!this.arenaDefinition) {
            throw new Error('Arena completion bonus requested without an encounter definition');
        }
        return this.arenaDefinition.metadata.completionBonus;
    }

    private getWaveCompletionReward() {
        const wave = this.arenaDefinition?.waves[this.arenaWave];
        if (!wave) throw new Error(`Arena ${this.arenaLevel} has no wave at index ${this.arenaWave}`);
        return wave.completionBonus;
    }

    private countArenaRewardCrystals(reward: ArenaCompletionReward): number {
        return reward.crystals.reduce((total, crystal) => total + crystal.count, 0);
    }

    private explorationShard(): Crystal {
        const c = CrystalSystem.generateCrystal('shard', 1);
        if (this.returnScene !== 'UnderwaterRoomScene') c.mathoria = true;
        return c;
    }

    private awardArenaReward(
        player: PlayerState,
        reward: ArenaCompletionReward,
        crystalDrops: Crystal[],
        crystalLabels: string[],
        label: string,
    ): boolean {
        if (reward.coins > 0) {
            ProgressionSystem.awardBattleCoin(player, reward.coins);
        }
        awardArenaRewardMana(player, reward);

        let overflow = false;
        for (const definition of reward.crystals) {
            for (let count = 0; count < definition.count; count += 1) {
                const mastery = this.isCoopMode
                    ? (this.coopSession!.getActivePlayer()==='A' ? this.coopMasteryA : this.coopMasteryB)
                    : this.gameState.getMasteryData();
                const value = definition.geode
                    ? personalDrop(definition.geode, mastery ?? this.gameState.getMasteryData(), player)
                    : Phaser.Math.Between(definition.valueMin, definition.valueMax);
                if (this.arenaDefinition?.cityId === 'mathoria' && definition.tier === 'shard') {
                    crystalDrops.push(givePiece(player,value));
                    crystalLabels.push(label);
                    continue;
                }
                const crystal = CrystalSystem.generateCrystal(definition.tier, value);
                if (definition.tier === 'special_porcupine') crystal.mathoria = true;
                if (CrystalSystem.addToInventory(player, crystal)) {
                    crystalDrops.push(crystal);
                    crystalLabels.push(
                        definition.tier === 'special_porcupine'
                            ? 'Speciální krystal'
                            : label,
                    );
                } else {
                    CrystalSystem.addToGroundDrops(player, [crystal]);
                    overflow = true;
                }
            }
        }
        return overflow;
    }

    private getArenaProgressPlayers(): PlayerState[] {
        const players = [this.gameState.getPlayer()];
        if (this.isCoopMode && this.coopSession) {
            this.coopSession.activatePlayerB();
            players.push(this.gameState.getPlayer());
            this.coopSession.activatePlayerA();
        }
        return players;
    }

    private getNextArenaWaveForCurrentChoice(players: readonly PlayerState[]): number | null {
        if (!this.encounterCatalog) {
            throw new Error('Arena routing requested without an encounter catalog');
        }
        return findNextArenaWaveForChoice(
            this.encounterCatalog,
            players,
            this.arenaLevel,
            this.arenaWave,
            this.arenaChoiceKind,
        );
    }

    private finishArenaRunWithoutCompletion(): void {
        if (this.isCoopMode && this.coopSession) {
            this.coopSession.forBothPlayers(() => {
                const player = this.gameState.getPlayer();
                player.arena.isActive = false;
                player.arena.currentBattle = 0;
            });
            this.coopSession.activatePlayerA();
            return;
        }

        const player = this.gameState.getPlayer();
        player.arena.isActive = false;
        player.arena.currentBattle = 0;
        this.gameState.save();
    }

    /** Roll rewards from policy metadata so a virtual co-op enemy never changes combat geometry. */
    private rollBattleCoinReward(): number {
        if (this.resolvedEncounter) {
            const coreEnemies = this.cache.json.get('enemies') as EnemyDefinition[];
            const coreById = new Map(coreEnemies.map(enemy => [enemy.id, enemy]));
            return this.resolvedEncounter.rewardMetadata.sources.reduce((total, source) => {
                const enemy = coreById.get(source.enemyId);
                if (!enemy) {
                    throw new Error(`Reward source references missing enemy ${source.enemyId}`);
                }
                return total + Phaser.Math.Between(enemy.goldReward[0], enemy.goldReward[1]);
            }, 0);
        }

        return this.enemyDefs.reduce((total, def) => (
            total + Phaser.Math.Between(def.goldReward[0], def.goldReward[1])
        ), 0);
    }

    private finishMockBattle(result: 'victory' | 'defeat'): void {
        this.mathBoard?.hide();
        this.attackButton?.setVisible(false);
        this.potionButton?.setVisible(false);

        const victory = result === 'victory';
        const resultText = this.add.text(640, 300, victory ? 'VÍTĚZSTVÍ!' : 'PORÁŽKA...', {
            fontSize: '64px',
            fontFamily: 'Arial, sans-serif',
            color: victory ? '#ffd700' : '#ff4444',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6,
        }).setOrigin(0.5).setDepth(300).setAlpha(0).setScale(0.5);

        this.tweens.add({
            targets: resultText,
            alpha: 1,
            scale: 1,
            duration: 500,
            ease: 'Back.out',
        });

        this.time.delayedCall(1900, () => {
            if (victory && this.storyVictory === 'forest-crystal') {
                this.scene.start('ForestCrystalRewardScene', { testMode: true });
                return;
            }

            this.scene.start(this.returnScene, {
                ...this.returnData,
                mockBattleResult: result,
            });
        });
    }

    /** Room rewards are per expedition. A defeat must still replay the entire encounter. */
    private forestEncounter() {
        const { roomId, defeatedObjectId } = this.returnData;
        if (!this.journeyMode || this.mockMode || this.returnScene !== 'ForestRoomScene'
            || typeof roomId !== 'string' || typeof defeatedObjectId !== 'string') return;
        return { roomId, defeatedObjectId };
    }

    private claimRoomDrop(kind: 'coins' | 'first' | 'perfect' | 'practice'): boolean {
        const room = this.forestEncounter();
        if (!room) return true;
        return JourneySystem.getInstance().claimForestReward(room.roomId, room.defeatedObjectId, kind);
    }

    private awardBattleCoins(player: PlayerState, amount: number): void {
        const room = this.forestEncounter();
        if (room && !this.storyVictory && (!this.isCoopMode || this.coopSession!.getActivePlayer() === 'A')) {
            // Persist the cleared path with the loot, even if the player exits during the victory fanfare.
            JourneySystem.getInstance().setObjectState(room.roomId, room.defeatedObjectId, { interacted: true, defeated: true });
        }
        if (this.claimRoomDrop('coins')) ProgressionSystem.awardBattleCoin(player, amount);
    }

    private completeForestGuardianJourney(): void {
        if (
            this.mockMode
            || !this.journeyMode
            || this.storyVictory !== 'forest-crystal'
        ) {
            return;
        }

        completeForestGuardianJourneyProgress(
            JourneySystem.getInstance(),
            this.returnData
        );
        StorySystem.getInstance().completeForestMilestone('guardian');
    }

    /** Show the credited loot once. Dál then opens the film, including in practice and co-op. */
    private finishForestCrystalVictory(rewards: Omit<VictoryData, 'returnScene' | 'returnData'>): boolean {
        if (this.storyVictory !== 'forest-crystal') return false;
        this.scene.start('VictoryScene', {
            ...rewards,
            returnScene: 'ForestCrystalRewardScene',
            returnData: { testMode: false },
        });
        return true;
    }

    private onVictory(): void {
        if (this.resultHandled) return;
        this.resultHandled = true;
        if(!this.mockMode)finishEncounter(this,'victory');
        if (this.mockMode) {
            this.finishMockBattle('victory');
            return;
        }

        if (this.isCoopMode && this.coopSession) {
            this.onCoopVictory();
            return;
        }

        // Record fight end for mastery system (updates fightsSinceSeen counters)
        this.getCoopSafeMasterySystem().recordFightEnd();

        // Victory fanfare
        const victoryText = this.add.text(640, 300, 'VÍTĚZSTVÍ!', {
            fontSize: '64px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffd700',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6,
        }).setOrigin(0.5).setAlpha(0).setScale(0.5);

        this.tweens.add({
            targets: victoryText,
            alpha: 1,
            scale: 1,
            duration: 500,
            ease: 'Back.out'
        });

        // Calculate rewards
        const player = this.gameState.getPlayer();
        // Capture this before recording any result/unlock from the completed wave.
        // Completion-only drops are awarded once per profile, while wave
        // completion/perfect improvements remain independently awardable.
        const isFirstArenaCompletion = this.fromArena
            && this.isArenaCompletionWave()
            && !player.arena.completedArenaLevels?.includes(this.arenaLevel);

        // Calculate total coins from all defeated enemies
        const totalCoins = this.rollBattleCoinReward();

        // Update player state - award coins
        const coinsBefore = ProgressionSystem.getTotalCoinValue(player.coins);
        this.awardBattleCoins(player, totalCoins);
        const practiceReward = this.claimPracticeReward();
        const manaBeforeArena = ManaSystem.getMana(player);
        player.hp = this.battleState.playerHp; // Persist HP loss

        // === CRYSTAL DROPS (arena + non-arena) ===
        const crystalDrops: Crystal[] = [];
        const crystalLabels: string[] = [];
        let crystalOverflow = false;

        if (this.fromArena) {
            // Determine if this was a perfect wave (no wrong answers)
            const isPerfect = this.waveWrongAnswerCount === 0;
            const encounterId = this.encounterId ?? this.getEncounterIdForWave(this.arenaWave);

            // Get previous best result for this wave (if any)
            const prevResult = getArenaEncounterResult(
                player,
                this.arenaLevel,
                this.arenaWave,
                encounterId,
            );
            const wasCompletedBefore = prevResult?.completed || false;
            const wasPerfectBefore = prevResult?.perfectWave || false;
            const waveCompletionBonus = this.getWaveCompletionReward();

            // Calculate crystal reward based on IMPROVEMENT only:
            // amounts and tiers come from encounters.json.
            let crystalsToAward = 0;
            if (!wasCompletedBefore) {
                crystalsToAward += this.countArenaRewardCrystals(
                    waveCompletionBonus.firstCompletion,
                );

                // Track town progression - only on first-time wave completions
                if (!player.townProgress) player.townProgress = createInitialTownProgress();
                player.townProgress.totalWavesCompleted += 1;
            }
            if (isPerfect && !wasPerfectBefore) {
                crystalsToAward += this.countArenaRewardCrystals(
                    waveCompletionBonus.firstPerfect,
                );
            }

            // Update wave result - store BEST result (perfectWave = true if ever achieved)
            const newPerfectStatus = isPerfect || wasPerfectBefore;
            const totalCrystalsEarned = (prevResult?.crystalsEarned || 0) + crystalsToAward;

            const savedResult = setArenaEncounterResult(
                player,
                this.arenaLevel,
                this.arenaWave,
                encounterId,
                {
                completed: true,
                perfectWave: newPerfectStatus,
                crystalsEarned: totalCrystalsEarned
                },
            );

            // Debug: Log what we're saving
            console.log('[BattleScene] Wave result:', {
                wave: this.arenaWave,
                isPerfect,
                wasCompletedBefore,
                wasPerfectBefore,
                crystalsToAward,
                totalCrystalsEarned,
                encounterId,
                savedResult,
                waveResults: JSON.stringify(player.arena.waveResults),
                encounterResults: JSON.stringify(player.arena.encounterResults),
            });

            if (!wasCompletedBefore) {
                crystalOverflow = this.awardArenaReward(
                    player,
                    waveCompletionBonus.firstCompletion,
                    crystalDrops,
                    crystalLabels,
                    'První dokončené kolo',
                ) || crystalOverflow;
            }
            if (isPerfect && !wasPerfectBefore) {
                crystalOverflow = this.awardArenaReward(
                    player,
                    waveCompletionBonus.firstPerfect,
                    crystalDrops,
                    crystalLabels,
                    'Za bezchybný souboj!',
                ) || crystalOverflow;
            }

            // Extra reward for the completion encounter of this arena level.
            if (this.isArenaCompletionWave() && isFirstArenaCompletion) {
                crystalOverflow = this.awardArenaReward(
                    player,
                    this.getArenaCompletionReward(),
                    crystalDrops,
                    crystalLabels,
                    'Za dokončení arény',
                ) || crystalOverflow;
            }

        }

        // === FIRST DEFEAT & PERFECT TRACKING ===
        const primaryEnemy = this.enemyDefs[0];
        const isFirstDefeat = !player.unlockedPets.includes(primaryEnemy.id)
            && (!this.forestEncounter() || !player.unlockedPets.includes(primaryEnemy.id + '_defeated'));
        const isPerfectDefeat = this.waveWrongAnswerCount === 0;
        player.perfectDefeats ??= [];
        const wasPerfectBefore = player.perfectDefeats.includes(primaryEnemy.id);

        // Check for pet unlocks from defeated enemies
        const petsData = this.cache.json.get('pets') as PetDefinition[];
        const newPetUnlocks: string[] = [];
        let unlockedPetData: { name: string; spriteKey: string; animPrefix: string } | null = null;

        this.enemyDefs.forEach(def => {
            const pet = recordDefeatedEnemy(player, def, petsData);
            if (pet) {
                newPetUnlocks.push(pet.name);
                if (!unlockedPetData) {
                    unlockedPetData = {
                        name: pet.name,
                        spriteKey: pet.spriteKey,
                        animPrefix: pet.animPrefix
                    };
                }
            }
        });

        // === NON-ARENA CRYSTAL REWARDS ===
        if (!this.fromArena) {
            // Base crystal for first defeat
            if (isFirstDefeat && this.claimRoomDrop('first')) {
                const baseCrystal = this.explorationShard();
                const added = CrystalSystem.addToInventory(player, baseCrystal);
                if (added) { crystalDrops.push(baseCrystal); crystalLabels.push('Za první porážku'); }
                else { CrystalSystem.addToGroundDrops(player, [baseCrystal]); crystalOverflow = true; }
            }
            // Bonus crystal for first perfect (including on repeat if perfect wasn't achieved before)
            if (isPerfectDefeat && !wasPerfectBefore && this.claimRoomDrop('perfect')) {
                const bonusCrystal = this.explorationShard();
                const added = CrystalSystem.addToInventory(player, bonusCrystal);
                if (added) { crystalDrops.push(bonusCrystal); crystalLabels.push('Za bezchybný souboj!'); }
                else { CrystalSystem.addToGroundDrops(player, [bonusCrystal]); crystalOverflow = true; }
                player.perfectDefeats.push(primaryEnemy.id);
            }
        }

        // Commit exploration completion with rewards, not after the victory screen.
        if (this.returnScene === 'UnderwaterRoomScene' && this.encounterId) {
            completeUnderwaterEncounter(player, this.encounterId);
        }
        if (this.fromArena && this.isArenaCompletionWave()) {
            player.arena.completedArenaLevels ??= [];
            if (!player.arena.completedArenaLevels.includes(this.arenaLevel)) player.arena.completedArenaLevels.push(this.arenaLevel);
            const unlock = `arena_level_${this.arenaLevel}`;
            if (!player.unlockedPets.includes(unlock)) player.unlockedPets.push(unlock);
            if (this.grantsLakeScale(isFirstArenaCompletion)) StorySystem.getInstance().completeLakeFairyQuest();
        }
        this.completeForestGuardianJourney();
        this.finishLearningActivity();
        this.gameState.save();
        const ownerSlot = this.gameState.getActiveSlotIndex();

        const rewards = {
            goldReward: ProgressionSystem.getTotalCoinValue(player.coins) - coinsBefore,
            arenaMana: ManaSystem.getMana(player) - manaBeforeArena,
            practiceReward: this.practiceVictoryResult('A', practiceReward),
            ...this.victoryEncounter(), playerACharacterType: player.characterType,
            players: [SaveSystem.getProfileIdentity(player, ownerSlot)] as const,
            ownerSlots: [ownerSlot] as const,
            completedWaves: this.completedVictoryWaves(player), firstArenaCompletion: isFirstArenaCompletion,
            isFirstDefeat, isPerfectDefeat, wasPerfectBefore, unlockedPet: unlockedPetData,
            enemySpriteKey: primaryEnemy.spriteKey, enemyAnimPrefix: primaryEnemy.animPrefix,
            crystalDrops, crystalLabels, crystalOverflow,
        };
        this.time.delayedCall(2000, () => {
            console.log('[BattleScene] Victory transition:', {
                fromArena: this.fromArena,
                journeyMode: this.journeyMode,
                returnScene: this.returnScene,
                arenaLevel: this.arenaLevel,
                arenaWave: this.arenaWave
            });
            if (this.finishForestCrystalVictory(rewards)) return;

            if (this.fromArena) {
                // Completion is identified by encounter metadata, not a hardcoded array index.
                if (this.isArenaCompletionWave()) {
                    const grantsLakeFairyReward = this.grantsLakeScale(isFirstArenaCompletion);
                    // Arena completed! Go to VictoryScene, then show the story
                    // reward before returning to the Silverpond hub.
                    this.scene.start('VictoryScene', {
                        returnScene: grantsLakeFairyReward
                            ? 'SilverpondFairyRewardScene'
                            : this.arenaExitScene,
                        returnData: grantsLakeFairyReward
                            ? { returnScene: this.arenaExitScene }
                            : {},
                        ...rewards,
                        arenaCompleted: true,
                        arenaLevel: this.arenaLevel,
                        cityArenaLevel: this.arenaDefinition?.cityArenaLevel,
                        nextArenaLevel: this.getNextArenaLevel(),
                        nextCityArenaLevel: this.getNextCityArenaLevel(),
                    });
                } else {
                    const nextWave = this.getNextArenaWaveForCurrentChoice([player]);

                    if (nextWave !== null) {
                        // Continue only within the goal the player explicitly selected.
                        this.scene.start('VictoryScene', {
                            returnScene: this.returnScene,
                            returnData: {
                                arenaLevel: this.arenaLevel,
                                wave: nextWave,
                                encounterId: this.getEncounterIdForWave(nextWave),
                                arenaChoiceId: this.arenaChoiceId,
                                fromBattle: true
                            },
                            ...rewards,
                        });
                    } else {
                        // The selected progression/practice goal is done; do not force other waves.
                        this.finishArenaRunWithoutCompletion();
                        this.scene.start('VictoryScene', {
                            returnScene: this.arenaExitScene,
                            returnData: {},
                            ...rewards,
                        });
                    }
                }
            } else {
                // Route ALL non-arena victories through VictoryScene
                this.scene.start('VictoryScene', {
                    returnScene: this.returnScene,
                    returnData: { battleWon: true, ...this.returnData },
                    ...rewards,
                    enemyName: primaryEnemy.name,
                });
            }
        });
    }

    /**
     * Co-op victory: calculate and apply rewards for both players.
     * Each player gets full coins, crystals based on their own improvement history.
     */
    private onCoopVictory(): void {
        const coop = this.coopSession!;
        const primaryEnemy = this.enemyDefs[0];
        const petsData = this.cache.json.get('pets') as PetDefinition[];

        // Calculate coins once (same for both players)
        const totalCoins = this.rollBattleCoinReward();

        // Perfect wave requires BOTH players zero mistakes
        const isPerfect = this.waveWrongAnswerCount === 0;

        // Victory fanfare
        const victoryText = this.add.text(640, 300, 'VÍTĚZSTVÍ!', {
            fontSize: '64px', fontFamily: 'Arial, sans-serif',
            color: '#ffd700', fontStyle: 'bold',
            stroke: '#000000', strokeThickness: 6,
        }).setOrigin(0.5).setAlpha(0).setScale(0.5);
        this.tweens.add({ targets: victoryText, alpha: 1, scale: 1, duration: 500, ease: 'Back.out' });

        // Helper: apply rewards for a single player (called in their context)
        const applyPlayerRewards = (): VictoryLoot & { goldReward: number; practiceReward?: PracticeImprovementReward } => {
            const player = this.gameState.getPlayer();
            const crystalDrops: Crystal[] = [];
            const crystalLabels: string[] = [];
            let crystalOverflow = false;
            let unlockedPetData: any = null;
            // This helper runs once in each co-op profile context. Capture the
            // first-completion state before setArenaEncounterResult or arena
            // unlock bookkeeping mutates that profile.
            const isFirstArenaCompletion = this.fromArena
                && this.isArenaCompletionWave()
                && !player.arena.completedArenaLevels?.includes(this.arenaLevel);

            // Award coins
            const coinsBefore = ProgressionSystem.getTotalCoinValue(player.coins);
            this.awardBattleCoins(player, totalCoins);
            const practiceReward = this.claimPracticeReward();
            const manaBeforeArena = ManaSystem.getMana(player);

            // Persist HP (use co-op tracked HP)
            if (coop.getActivePlayer() === 'A') {
                player.hp = Math.max(0, this.battleState.playerHp);
            } else {
                player.hp = Math.max(0, this.battleState.playerBHp ?? player.hp);
            }

            // Arena crystals
            if (this.fromArena) {
                const encounterId = this.encounterId ?? this.getEncounterIdForWave(this.arenaWave);
                const prevResult = getArenaEncounterResult(
                    player,
                    this.arenaLevel,
                    this.arenaWave,
                    encounterId,
                );
                const wasCompletedBefore = prevResult?.completed || false;
                const wasPerfectBefore = prevResult?.perfectWave || false;
                const waveCompletionBonus = this.getWaveCompletionReward();

                let crystalsToAward = 0;
                if (!wasCompletedBefore) {
                    crystalsToAward += this.countArenaRewardCrystals(
                        waveCompletionBonus.firstCompletion,
                    );
                    if (!player.townProgress) player.townProgress = createInitialTownProgress();
                    player.townProgress.totalWavesCompleted += 1;
                }
                if (isPerfect && !wasPerfectBefore) {
                    crystalsToAward += this.countArenaRewardCrystals(
                        waveCompletionBonus.firstPerfect,
                    );
                }

                setArenaEncounterResult(
                    player,
                    this.arenaLevel,
                    this.arenaWave,
                    encounterId,
                    {
                        completed: true,
                        perfectWave: isPerfect || wasPerfectBefore,
                        crystalsEarned: (prevResult?.crystalsEarned || 0) + crystalsToAward,
                    },
                );

                if (!wasCompletedBefore) {
                    crystalOverflow = this.awardArenaReward(
                        player,
                        waveCompletionBonus.firstCompletion,
                        crystalDrops,
                        crystalLabels,
                        'První dokončené kolo',
                    ) || crystalOverflow;
                }
                if (isPerfect && !wasPerfectBefore) {
                    crystalOverflow = this.awardArenaReward(
                        player,
                        waveCompletionBonus.firstPerfect,
                        crystalDrops,
                        crystalLabels,
                        'Za bezchybný souboj!',
                    ) || crystalOverflow;
                }
            }

            const firstRescue = !player.unlockedPets.includes(primaryEnemy.id) &&
                !player.unlockedPets.includes(primaryEnemy.id + '_defeated');
            // Both players discover the rescued species.
            this.enemyDefs.forEach(def => {
                const pet = recordDefeatedEnemy(player, def, petsData);
                if (pet && !unlockedPetData) {
                    unlockedPetData = { name: pet.name, spriteKey: pet.spriteKey, animPrefix: pet.animPrefix };
                }
            });

            // Non-arena crystal rewards (first defeat + perfect)
            if (!this.fromArena) {
                player.perfectDefeats ??= [];
                const wasPerfectBefore = player.perfectDefeats.includes(primaryEnemy.id);

                if (firstRescue && this.claimRoomDrop('first')) {
                    const c = this.explorationShard();
                    if (CrystalSystem.addToInventory(player, c)) { crystalDrops.push(c); crystalLabels.push('Za první porážku'); }
                    else { CrystalSystem.addToGroundDrops(player, [c]); crystalOverflow = true; }
                }
                if (isPerfect && !wasPerfectBefore && this.claimRoomDrop('perfect')) {
                    const c = this.explorationShard();
                    if (CrystalSystem.addToInventory(player, c)) { crystalDrops.push(c); crystalLabels.push('Za bezchybný souboj!'); }
                    else { CrystalSystem.addToGroundDrops(player, [c]); crystalOverflow = true; }
                    player.perfectDefeats.push(primaryEnemy.id);
                }
            }

            // Arena wave-5 completion rewards
            if (this.fromArena && this.isArenaCompletionWave()) {
                if (!player.arena.completedArenaLevels) player.arena.completedArenaLevels = [];

                if (isFirstArenaCompletion) {
                    crystalOverflow = this.awardArenaReward(
                        player,
                        this.getArenaCompletionReward(),
                        crystalDrops,
                        crystalLabels,
                        'Za dokončení arény',
                    ) || crystalOverflow;

                    player.arena.completedArenaLevels.push(this.arenaLevel);
                    // The callback runs in the recipient's own active slot. Keep
                    // the scale even if the pair stops at the victory screen.
                    if (this.grantsLakeScale(isFirstArenaCompletion)) StorySystem.getInstance().completeLakeFairyQuest();
                    const arenaUnlockKey = `arena_level_${this.arenaLevel}`;
                    if (!player.unlockedPets.includes(arenaUnlockKey)) {
                        player.unlockedPets.push(arenaUnlockKey);
                    }
                }
            }

            if (this.returnScene === 'UnderwaterRoomScene' && this.encounterId) {
                completeUnderwaterEncounter(player, this.encounterId);
            }
            // Record fight end for mastery
            this.getCoopSafeMasterySystem().recordFightEnd();
            this.gameState.save();

            return { crystalDrops, crystalLabels, crystalOverflow, unlockedPet: unlockedPetData, practiceReward,
                completedWaves: this.completedVictoryWaves(player), firstArenaCompletion: isFirstArenaCompletion,
                goldReward: ProgressionSystem.getTotalCoinValue(player.coins) - coinsBefore,
                arenaMana: ManaSystem.getMana(player) - manaBeforeArena };
        };

        // Persist both profiles before the visual victory tail or closing the battle.
        coop.activatePlayerA();
        const rewardsA = applyPlayerRewards();

        coop.activatePlayerB();
        const rewardsB = applyPlayerRewards();

        // Advance and save both players' learning tracks.
        this.applyCoopSessionPromotions();
        this.finishLearningActivity();
        coop.persistMasteryProgress();

        // Switch back to A for VictoryScene display.
        coop.activatePlayerA();

        // The camp purse is settled on A after both personal battle receipts.
        // Report the credited amount on A's result as well as in the actual wallet.
        const beforePurse = ProgressionSystem.getTotalCoinValue(this.gameState.getPlayer().coins);
        this.completeForestGuardianJourney();
        rewardsA.goldReward += ProgressionSystem.getTotalCoinValue(this.gameState.getPlayer().coins) - beforePurse;
        // Freeze both credited receipts before the fanfare leaves this scene active.
        const victoryData = this.coopVictoryReceipt(rewardsA, rewardsB, primaryEnemy, isPerfect);
        this.time.delayedCall(2000, () => {
            if (!this.finishForestCrystalVictory(victoryData)) this.scene.start('VictoryScene', victoryData);
        });
    }

    private coopVictoryReceipt(rewardsA: VictoryLoot & { goldReward: number; practiceReward?: PracticeImprovementReward },
        rewardsB: typeof rewardsA, primaryEnemy: EnemyDefinition, isPerfect: boolean): VictoryData {
        const coop = this.coopSession!;
        const arenaCompleted = this.fromArena && this.isArenaCompletionWave();
        const showFairy = arenaCompleted && this.grantsLakeScale(
            Boolean(rewardsA.firstArenaCompletion || rewardsB.firstArenaCompletion));
        const playerA = this.gameState.getPlayer();
        coop.activatePlayerB();
        const playerB = this.gameState.getPlayer();
        coop.activatePlayerA();
        const playerAName = playerA.name, playerBName = playerB.name;
        const nextArenaWave = this.fromArena && !arenaCompleted
            ? this.getNextArenaWaveForCurrentChoice(this.getArenaProgressPlayers())
            : null;
        if (this.fromArena && !arenaCompleted && nextArenaWave === null) {
            this.finishArenaRunWithoutCompletion();
        }

        const returnToTown = arenaCompleted || (this.fromArena && nextArenaWave === null);
        const victoryData: VictoryData = {
            practiceRewardA: this.practiceVictoryResult('A', rewardsA.practiceReward),
            practiceRewardB: this.practiceVictoryResult('B', rewardsB.practiceReward),
            ...this.victoryEncounter(), personalLoot: [rewardsA, rewardsB],
            players: [SaveSystem.getProfileIdentity(playerA, coop.getPlayerASlotIndex()),
                SaveSystem.getProfileIdentity(playerB, coop.getPlayerBSlotIndex())],
            ownerSlots: [coop.getPlayerASlotIndex(), coop.getPlayerBSlotIndex()],
            playerACharacterType: playerA.characterType,
            playerBCharacterType: playerB.characterType,
            returnScene: showFairy ? 'SilverpondFairyRewardScene' : returnToTown ? this.arenaExitScene : this.returnScene,
            returnData: showFairy ? { returnScene: this.arenaExitScene } : returnToTown ? {} : (this.fromArena ? {
                arenaLevel: this.arenaLevel,
                wave: nextArenaWave,
                encounterId: this.getEncounterIdForWave(nextArenaWave!),
                arenaChoiceId: this.arenaChoiceId,
                fromBattle: true,
            } : { battleWon: true, ...this.returnData }),
            goldReward: rewardsA.goldReward + rewardsB.goldReward,
            isFirstDefeat: false,
            isPerfectDefeat: isPerfect,
            wasPerfectBefore: false,
            unlockedPet: rewardsA.unlockedPet || rewardsB.unlockedPet,
            enemySpriteKey: primaryEnemy.spriteKey,
            enemyAnimPrefix: primaryEnemy.animPrefix,
            crystalDrops: [...rewardsA.crystalDrops, ...rewardsB.crystalDrops],
            crystalLabels: [...rewardsA.crystalLabels, ...rewardsB.crystalLabels],
            crystalOverflow: rewardsA.crystalOverflow || rewardsB.crystalOverflow,
            // Co-op specific
            coopMode: true,
            playerAName,
            playerBName,
            goldRewardA: rewardsA.goldReward,
            goldRewardB: rewardsB.goldReward,
        };

        // Handle arena completion / next wave routing
        if (arenaCompleted) {
            victoryData.arenaCompleted = true;
            victoryData.arenaLevel = this.arenaLevel;
            victoryData.cityArenaLevel = this.arenaDefinition?.cityArenaLevel;
            victoryData.nextArenaLevel = this.getNextArenaLevel();
            victoryData.nextCityArenaLevel = this.getNextCityArenaLevel();
        }

        return victoryData;
    }

    private usesMathoriaFeedback(): boolean {
        return this.fromArena ? this.arenaDefinition?.cityId === 'mathoria' : this.returnScene === 'CrashSiteScene';
    }

    private victoryEncounter() {
        const mathoriaFeedback = this.usesMathoriaFeedback();
        const profiles = this.usesPathResults || mathoriaFeedback ? readLearningProfiles() : [];
        const results = profiles.flatMap(profile => {
            const before = this.learningBefore.find(p => p.slot === profile.slotIndex);
            return before ? [activityResult(before, activitySnapshot(profile, this.isCoopMode))] : [];
        });
        // The hall has one real door, including its cross-player lesson priority.
        const entrance = guildCatacombEntrance(profiles) ?? null;
        const mathoriaProgress = mathoriaFeedback ? profiles.map((profile, index) => mathoriaProgressAdvice(profile,
            this.personalBonuses[index ? 'B' : 'A']?.summary(true),
            MasterySystem.getInstance().getAvailableExamsForData(profile.stats.masteryData), this.isCoopMode, entrance)) : undefined;
        return {
            mathoriaFeedback, mathoriaProgress,
            learningResults: this.usesPathResults && results.length === profiles.length ? results : undefined,
            foes: this.enemyDefs.map(({ id, name, nameCs, spriteKey }) => ({ id, name: nameCs ?? name, spriteKey })),
            arenaWave: this.fromArena ? this.arenaWave : undefined,
            arenaCity: this.fromArena ? this.arenaDefinition?.cityId : undefined,
            battleBackground: this.backgroundKey ?? (this.fromArena ? `arena-${this.arenaLevel}-bg` : 'bg-battle'),
        };
    }

    private completedVictoryWaves(player: PlayerState): boolean[] | undefined {
        return this.arenaDefinition?.waves.map((wave, index) =>
            Boolean(getArenaEncounterResult(player, this.arenaLevel, index, wave.id)?.completed));
    }

    private practiceVictoryResult(owner: 'A' | 'B', reward?: PracticeImprovementReward): PracticeVictoryResult | undefined {
        if (!reward?.targetId) return reward;
        const mastery = this.isCoopMode ? (owner === 'B' ? this.coopMasteryB : this.coopMasteryA) : this.gameState.getMasteryData();
        return mastery ? this.personalBonuses[owner]?.victoryResult(reward, mastery,
            CoopSessionManager.getInstance().getFoxProgressForMastery(mastery)) : reward;
    }

    private claimPracticeReward(): PracticeImprovementReward | undefined {
        const owner = this.isCoopMode ? this.coopSession!.getActivePlayer() : 'A';
        const player = this.gameState.getPlayer();
        let withheld = false;
        const result = this.personalBonuses[owner]?.claim(player, this.personalBonusBattleId, true, amount => {
            if (this.claimRoomDrop('practice')) ManaSystem.add(player, amount);
            else withheld = true;
        });
        return result && withheld ? { ...result, mana: 0 } : result;
    }

    private onDefeat(): void {
        if (this.resultHandled) return;
        this.resultHandled = true;
        if(!this.mockMode)finishEncounter(this,'defeat');
        if (this.mockMode) {
            this.finishMockBattle('defeat');
            return;
        }

        // Record fight end for mastery system
        this.recordCoopFightEnd();

        // Advance co-op session mastery before defeat handling
        this.applyCoopSessionPromotions();

        const forest = this.forestEncounter();
        if (forest && !this.isRemoteSessionActive() && JourneySystem.getInstance().retryFromCamp(forest.roomId)) {
            this.input.enabled = false;
            this.scene.start('ForestCampScene', { roomId: 'forest_camp', afterDefeat: true });
            return;
        }

        // Defeat text
        const defeatText = this.add.text(640, 300, 'PORÁŽKA...', {
            fontSize: '64px',
            fontFamily: 'Arial, sans-serif',
            color: '#ff4444',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6,
        }).setOrigin(0.5).setAlpha(0).setScale(0.5);

        this.tweens.add({
            targets: defeatText,
            alpha: 1,
            scale: 1,
            duration: 500,
            ease: 'Back.out'
        });

        // Penalty — apply to both players in co-op
        if (this.isCoopMode && this.coopSession) {
            this.coopSession.forBothPlayers(() => {
                const p = this.gameState.getPlayer();
                p.hp = 1;
                p.status = 'přizabitý';
            });
        } else {
            const player = this.gameState.getPlayer();
            player.hp = 1;
            player.status = 'přizabitý';
            this.gameState.save();
        }

        let leavingDefeat = false;
        const leaveDefeat = () => {
            if (leavingDefeat) return;
            leavingDefeat = true;
            this.remoteFeedbackDismiss = null;

            if (this.isRemoteSessionActive()) {
                this.scene.start('TvPairingScene');
                return;
            }

            if (this.returnScene === 'UnderwaterRoomScene') {
                this.scene.start(this.returnScene, { ...this.returnData, battleLost: true });
                return;
            }
            // For journey mode, return to map. Arena variants return to their
            // own town instead of always falling back to Mathoria.
            this.scene.start(
                this.journeyMode
                    ? 'ForestMapScene'
                    : this.fromArena
                        ? this.arenaExitScene
                        : 'TownScene',
            );
        };

        if (this.isRemoteSessionActive()) {
            this.remoteFeedbackDismiss = leaveDefeat;
            this.publishRemoteFeedbackState(
                'Porážka',
                'Hrdina se zotaví a může boj zkusit znovu.',
                'Zpět do TV menu',
            );
        }

        this.time.delayedCall(3000, leaveDefeat);
    }

    // === Wrong Answer Feedback ===

    private createFeedbackOverlay(): void {
        this.feedbackOverlay = this.add.container(640, 360);
        this.feedbackOverlay.setDepth(250);
        this.feedbackOverlay.setVisible(false);

        // Dark semi-transparent backdrop
        const backdrop = this.add.rectangle(0, 0, 1280, 720, 0x000000, 0.7);
        this.feedbackOverlay.add(backdrop);

        // Parchment-style panel
        const panelW = 620;
        const panelH = 480;
        const panel = this.add.rectangle(0, 0, panelW, panelH, 0x3b2a1a, 0.95);
        panel.setStrokeStyle(4, 0x8b6914);
        this.feedbackOverlay.add(panel);

        // Inner border for depth
        const innerBorder = this.add.rectangle(0, 0, panelW - 16, panelH - 16);
        innerBorder.setStrokeStyle(2, 0x5c4a2a);
        innerBorder.setFillStyle(0x2a1e0f, 0.5);
        this.feedbackOverlay.add(innerBorder);

        // Corner ornaments
        const cornerSize = 12;
        const corners = [
            { x: -panelW / 2 + 12, y: -panelH / 2 + 12 },
            { x: panelW / 2 - 12, y: -panelH / 2 + 12 },
            { x: -panelW / 2 + 12, y: panelH / 2 - 12 },
            { x: panelW / 2 - 12, y: panelH / 2 - 12 },
        ];
        for (const c of corners) {
            const diamond = this.add.rectangle(c.x, c.y, cornerSize, cornerSize, 0xc9a84c);
            diamond.setAngle(45);
            this.feedbackOverlay.add(diamond);
        }
    }

    private showWrongAnswerFeedback(problem: MathProblem, onDismiss: () => void): void {
        voice(this, 'vo.common.retry', true);
        // Clear previous feedback content (keep static panel elements: backdrop, panel, inner border, 4 corner diamonds)
        const staticCount = 7;
        while (this.feedbackOverlay.length > staticCount) {
            this.feedbackOverlay.removeAt(staticCount, true);
        }
        if (this.feedbackVisualizer) {
            this.feedbackVisualizer.destroy();
            this.feedbackVisualizer = null;
        }

        this.feedbackOverlay.setVisible(true);

        // Build equation string showing the correct answer
        const equationStr = formatMathProblem(problem, 'answer');
        this.publishRemoteFeedbackState('Špatná odpověď', equationStr);

        const correctLabel = this.add.text(0, -160, equationStr, {
            fontSize: '38px',
            fontFamily: 'Georgia, "Times New Roman", serif',
            color: '#e8d44d',
            fontStyle: 'bold',
            stroke: '#1a0e00',
            strokeThickness: 5,
        }).setOrigin(0.5);
        this.feedbackOverlay.add(correctLabel);

        // Decorative line under equation
        const lineW = Math.min(correctLabel.width + 40, 400);
        const decoLine = this.add.rectangle(0, -132, lineW, 2, 0x8b6914, 0.6);
        this.feedbackOverlay.add(decoLine);

        const visualContainer = this.add.container(0, 40);
        this.feedbackOverlay.add(visualContainer);

        // Show skip button immediately — changes to ROZUMÍM after animation
        const btnBg = this.add.rectangle(0, 220, 210, 48, 0x5a3a1a)
            .setStrokeStyle(2, 0xc9a84c);
        this.feedbackOverlay.add(btnBg);

        const btnText = this.add.text(0, 220, 'PŘESKOČIT', {
            fontSize: '20px',
            fontFamily: 'Georgia, "Times New Roman", serif',
            color: '#e8d44d',
            fontStyle: 'bold',
            stroke: '#1a0e00',
            strokeThickness: 2,
        }).setOrigin(0.5);
        this.feedbackOverlay.add(btnText);

        btnBg.setAlpha(0);
        btnText.setAlpha(0);
        this.tweens.add({
            targets: [btnBg, btnText],
            alpha: 1,
            duration: 300,
            ease: 'Power2',
        });

        let animationDone = false;
        let dismissed = false;
        const dismiss = () => {
            if (dismissed) return;
            dismissed = true;
            animationDone = true;
            this.remoteFeedbackDismiss = null;
            this.closeFeedbackOverlay();
            onDismiss();
        };
        this.remoteFeedbackDismiss = dismiss;

        btnBg.setInteractive({ useHandCursor: true })
            .on('pointerover', () => {
                btnBg.setFillStyle(0x6b4a2a);
                btnText.setColor('#ffe066');
            })
            .on('pointerout', () => {
                btnBg.setFillStyle(0x5a3a1a);
                btnText.setColor('#e8d44d');
            })
            .on('pointerdown', () => {
                dismiss();
            });

        const showTime = Date.now();
        this.feedbackVisualizer = new TrialFeedbackVisualizer(this, visualContainer, () => {
            if (animationDone) return;
            animationDone = true;
            const elapsed = Date.now() - showTime;
            const remaining = Math.max(0, 3000 - elapsed);
            this.time.delayedCall(remaining, () => {
                if (btnText.active) btnText.setText('ROZUMÍM');
            });
        });
        this.feedbackVisualizer.show(problem);
    }

    private closeFeedbackOverlay(): void {
        gameAudio().cancel(this);
        this.remoteFeedbackDismiss = null;
        this.feedbackOverlay.setVisible(false);
        if (this.feedbackVisualizer) {
            this.feedbackVisualizer.destroy();
            this.feedbackVisualizer = null;
        }
    }
}
