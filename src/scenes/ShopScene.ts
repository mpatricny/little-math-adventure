import { VisualGuide, hasSeenGuide, GuidePage } from '../ui/VisualGuide';
import { sfx, voice } from '../audio/AudioDirector';
import Phaser from 'phaser';
import {
    ItemDefinition,
    ItemType,
    MathProblem,
    MathStats,
    PlayerState,
    PreparationKind,
} from '../types';
import { GameStateManager } from '../systems/GameStateManager';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { ManaSystem } from '../systems/ManaSystem';
import { SceneDebugger } from '../systems/SceneDebugger';
import { SceneBuilder } from '../systems/SceneBuilder';
import { LocalizationService } from '../systems/LocalizationService';
import { CoopSwitchUI } from '../ui/CoopSwitchUI';
import { MedievalActionButton } from '../ui/MedievalActionButton';
import { PreparationChargeIndicator } from '../ui/PreparationChargeIndicator';
import {
    PreparationTrainingAttempt,
    PreparationTrainingOverlay,
    PreparationTrainingResult,
} from '../ui/PreparationTrainingOverlay';
import { MathEngine } from '../systems/MathEngine';
import { MasterySystem } from '../systems/MasterySystem';
import { isAdvancedNode } from '../systems/AdvancedCurriculum';
import { PREPARATION_CONFIG, PreparationSystem } from '../systems/PreparationSystem';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { getShopEquipment, type ShopCity } from '../systems/ShopCatalog';
import { COPPER_COIN_FRAME, COPPER_COIN_TEXTURE } from '../ui/CoinArt';

// Coin type definitions
interface CoinType {
    key: 'copper' | 'silver' | 'gold' | 'pouch';
    value: number;
    frame: number;  // Frame in coins.png spritesheet: 0=gold, 1=copper, 2=silver; -1=standalone image
    name: string;
}

// Frame mapping from coins.png spritesheet: 0=gold, 1=copper, 2=silver; -1=standalone coin-pouch
const COIN_TYPES: CoinType[] = [
    { key: 'copper', value: 1, frame: COPPER_COIN_FRAME, name: 'Měďák' },
    { key: 'silver', value: 5, frame: 2, name: 'Stříbrňák' },
    { key: 'gold', value: 10, frame: 0, name: 'Zlaťák' },
    { key: 'pouch', value: 100, frame: -1, name: 'Váček' },
];

// Draggable coin sprite
interface DraggableCoin extends Phaser.GameObjects.Image {
    coinType: CoinType;
    originX: number;
    originY: number;
    inPaymentArea: boolean;
}

export interface ShopSceneOptions {
    key?: string;
    backSceneKey?: string;
    layoutSceneKey?: string;
    backgroundTexture?: string;
    persistChanges?: boolean;
    cityId?: ShopCity;
    showGuides?: boolean;
}

export class ShopScene extends Phaser.Scene {
    private readonly backSceneKey: string;
    private readonly layoutSceneKey: string;
    private readonly backgroundTexture?: string;
    private readonly persistChanges: boolean;
    private readonly cityId: ShopCity;
    private readonly showGuides: boolean;
    private gameState!: GameStateManager;
    private allItems!: ItemDefinition[];
    private localization = LocalizationService.getInstance();
    private selectedItem: ItemDefinition | null = null;

    // UI Elements
    private itemSlots: Phaser.GameObjects.Image[] = [];
    private purchasePanel!: Phaser.GameObjects.Container;
    private tableContainer!: Phaser.GameObjects.Container;
    private paymentTray!: Phaser.GameObjects.Container;
    private paymentArea!: Phaser.GameObjects.Rectangle;
    private tableArea!: Phaser.GameObjects.Rectangle;

    // Coin management
    private playerCoins: DraggableCoin[] = [];
    private paymentCoins: DraggableCoin[] = [];
    private draggedCoin: DraggableCoin | null = null;

    // Item slot tracking (icon per container, for removal after purchase)
    private itemIcons: Map<string, Phaser.GameObjects.Image> = new Map();

    // Tooltip & hint state
    private tooltipContainer: Phaser.GameObjects.Container | null = null;
    private paymentHintRect: Phaser.GameObjects.Graphics | null = null;
    private paymentHintTween: Phaser.Tweens.Tween | null = null;
    private itemContainers: Map<string, Phaser.GameObjects.Image> = new Map();
    private shieldWiggleEvents: Phaser.Time.TimerEvent[] = [];

    // Optional battle preparation
    private prepButtons = {} as Record<PreparationKind, MedievalActionButton>;
    private prepStatus = {} as Record<PreparationKind, PreparationChargeIndicator>;
    private preparationOverlay!: PreparationTrainingOverlay;
    private prepMathEngine!: MathEngine;

    // Universal debugger
    private debugger!: SceneDebugger;

    // Scene Builder
    protected sceneBuilder!: SceneBuilder;

    constructor(options: ShopSceneOptions = {}) {
        const sceneKey = options.key ?? 'ShopScene';
        super({ key: sceneKey });
        this.backSceneKey = options.backSceneKey ?? 'TownScene';
        this.layoutSceneKey = options.layoutSceneKey ?? sceneKey;
        this.backgroundTexture = options.backgroundTexture;
        this.persistChanges = options.persistChanges ?? true;
        this.cityId = options.cityId ?? 'mathoria';
        this.showGuides = options.showGuides ?? true;
    }

    create(): void {
        this.gameState = GameStateManager.getInstance();
        this.captureTransientState();
        this.allItems = this.cache.json.get('items') as ItemDefinition[];

        // Reset arrays (important for scene re-entry)
        this.itemSlots = [];
        this.itemIcons = new Map();
        this.playerCoins = [];
        this.paymentCoins = [];
        this.draggedCoin = null;
        this.selectedItem = null;
        this.tooltipContainer = null;
        this.paymentHintRect = null;
        this.paymentHintTween = null;
        this.itemContainers = new Map();
        this.shieldWiggleEvents = [];
        this.prepButtons = {} as Record<PreparationKind, MedievalActionButton>;
        this.prepStatus = {} as Record<PreparationKind, PreparationChargeIndicator>;

        // Ensure coins are normalized with current algorithm (handles pre-pouch saves)
        ProgressionSystem.normalizeCoins(this.gameState.getPlayer());

        // Initialize SceneBuilder
        this.sceneBuilder = new SceneBuilder(this);

        // Register handlers before building
        this.sceneBuilder.registerHandler('onBuy', () => this.attemptPurchase());
        this.sceneBuilder.registerHandler('onBack', () => this.scene.start(this.backSceneKey));

        this.sceneBuilder.buildScene(this.layoutSceneKey);
        this.applyBackgroundTexture();

        // Co-op: add player switch UI
        new CoopSwitchUI(this, 300, 640);

        // Wire up "money mana" resource display
        this.setupResourceDisplay();

        // Get purchase panel from SceneBuilder and set up references
        this.setupPurchasePanel();

        // Add the adaptive sword/shield preparation flow to the production shop.
        this.setupPreparationFlow();
        this.createMedievalBuyButton();

        // Get table elements
        const tablePouch = this.sceneBuilder.get('tablePouch') as Phaser.GameObjects.Image;
        const tableTop = this.sceneBuilder.get('tableTop') as Phaser.GameObjects.Image;
        const coinTray = this.sceneBuilder.get('coinTray') as Phaser.GameObjects.Image;

        // Setup areas based on positions
        this.setupAreas(tablePouch, tableTop, coinTray);

        // Fixed item display - labels and containers
        this.setupItemDisplay();

        // Keep the permanent coin values visible even when repeat walkthroughs are disabled.
        this.createCoinLegend();

        // Setup drag handling
        this.setupDragHandling();

        // Setup debugger
        this.setupDebugger();
        if (this.showGuides) this.time.delayedCall(450, () => this.showShopGuides());
    }

    private showShopGuides(purchasedKind?: PreparationKind): void {
        if (!this.showGuides) return;
        const player = this.gameState.getPlayer();
        const pages: GuidePage[] = [];
        if (!purchasedKind && !hasSeenGuide(player, 'shop.intro.v1')) {
            pages.push({ id: 'shop.intro.v1', title: 'MEČE A ŠTÍTY', voiceId: 'vo.guide.shop.intro',
                before: [{ texture: 'shop-coins-sheet', frame: 0 }],
                after: [{ texture: 'shop-swords-sheet', frame: 1 }, { texture: 'shop-shields-sheet', frame: 0 }],
                target: this.sceneBuilder.get('item-container'),
            });
        }
        for (const kind of (purchasedKind ? [purchasedKind] : ['sword', 'shield']) as PreparationKind[]) {
            if (!PreparationSystem.hasRequiredEquipment(player, kind) || hasSeenGuide(player, `shop.${kind}.v1`)) continue;
            pages.push({ id: `shop.${kind}.v1`, title: kind === 'sword' ? 'NABROUSIT MEČ' : 'NABÍT ŠTÍT',
                voiceId: `vo.guide.shop.${kind}`, preparation: kind,
                before: [{ texture: `prep-${kind}-normal-v2` }],
                after: [{ texture: `prep-${kind}-active-v2` }],
                target: this.prepButtons[kind].root,
            });
        }
        if (pages.length) new VisualGuide(this, this.sceneBuilder, pages, this.persistChanges);
    }

    private captureTransientState(): void {
        if (this.persistChanges) return;

        const player = this.gameState.getPlayer();
        const playerSnapshot = this.cloneState(player);
        const mathStatsSnapshot = this.cloneState(this.gameState.getMathStats());

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            Object.assign(player, this.cloneState(playerSnapshot));
            this.gameState.setMathStats(this.cloneState(mathStatsSnapshot));
            MasterySystem.destroyInstance();
        });
    }

    private cloneState<T extends PlayerState | MathStats>(state: T): T {
        return JSON.parse(JSON.stringify(state)) as T;
    }

    private applyBackgroundTexture(): void {
        if (!this.backgroundTexture) return;

        const background = this.sceneBuilder.get<Phaser.GameObjects.Image>('new-shop-bg');
        background?.setTexture(this.backgroundTexture);
    }

    private saveState(): void {
        if (this.persistChanges) {
            this.gameState.save();
        }
    }

    private setupPreparationFlow(): void {
        const player = this.gameState.getPlayer();
        this.registry.set('playerLevel', player.level);
        this.prepMathEngine = new MathEngine(this.registry);

        this.prepButtons.sword = this.createPrepButton({
            kind: 'sword',
            hostId: 'swordPrepHost',
            label: 'NABROUSIT\nMEČ',
            labelFontSize: 15,
            labelLineSpacing: -4,
            accent: 0xffb12b,
            normalIcon: 'prep-sword-normal-v2',
            activeIcon: 'prep-sword-active-v2',
        });
        this.prepButtons.shield = this.createPrepButton({
            kind: 'shield',
            hostId: 'shieldPrepHost',
            label: 'NABÍT ŠTÍT',
            labelFontSize: 16,
            accent: 0x4bdcff,
            normalIcon: 'prep-shield-normal-v2',
            activeIcon: 'prep-shield-active-v2',
            iconOffsetX: 4,
        });

        this.prepStatus.sword = this.createPrepStatus('sword', 'swordPrepStatusHost');
        this.prepStatus.shield = this.createPrepStatus('shield', 'shieldPrepStatusHost');

        const root = this.sceneBuilder.get<Phaser.GameObjects.Container>('prepOverlayHost')
            ?? this.add.container(640, 360).setDepth(300);
        this.preparationOverlay = new PreparationTrainingOverlay(this, {
            root,
            problemProvider: () => this.createPreparationProblems(),
            nextAdaptiveProblem: () => {
                const mastery = this.getPreparationMasterySystem();
                if (!isAdvancedNode(mastery.getFrontierSubAtom())) return undefined;
                const [key] = mastery.drawPreparationProblems(1);
                return this.prepMathEngine.generateProblemFromKey(key) ?? undefined;
            },
            numberIntroduction: problem => this.getPreparationMasterySystem().getNumberIntroduction(problem, () => {
                const coop = CoopSessionManager.getInstance();
                if (coop.isCoopActive()) coop.persistActiveMasteryProgress();
                else this.saveState();
            }),
            layout: {
                title: this.getOverlayPoint(root, 'prepOverlayTitleHost', 640, 100),
                charges: this.getOverlayPoint(root, 'prepOverlayChargesHost', 640, 205),
                mathBoard: this.getOverlayPoint(root, 'prepOverlayMathBoardHost', 640, 390),
                result: this.getOverlayPoint(root, 'prepOverlayResultHost', 640, 350),
                resultTitle: this.getOverlayPoint(root, 'prepOverlayResultTitleHost', 640, 240),
                resultCharges: this.getOverlayPoint(root, 'prepOverlayResultChargesHost', 640, 350),
                resultDetail: this.getOverlayPoint(root, 'prepOverlayResultDetailHost', 640, 450),
                attempts: this.getOverlayPoint(root, 'prepOverlayAttemptsHost', 640, 535),
                message: this.getOverlayPoint(root, 'prepOverlayMessageHost', 640, 580),
                cancelButton: this.getOverlayPoint(root, 'prepOverlayCancelHost', 145, 655),
                doneButton: this.getOverlayPoint(root, 'prepOverlayDoneHost', 640, 655),
            },
            onAttempt: (attempt) => this.recordPreparationAttempt(attempt),
            onComplete: (result) => this.applyPreparedState(result),
        });

        this.events.once('shutdown', () => MasterySystem.getInstance().setActiveData(null));

        this.refreshPreparationUi();
    }

    private createPrepButton(config: {
        kind: PreparationKind;
        hostId: string;
        label: string;
        labelFontSize: number;
        labelLineSpacing?: number;
        accent: number;
        normalIcon: string;
        activeIcon: string;
        iconOffsetX?: number;
    }): MedievalActionButton {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(config.hostId);
        return new MedievalActionButton(this, {
            name: `${config.kind}PrepButton`,
            x: host?.x ?? (config.kind === 'sword' ? 158 : 425),
            y: host?.y ?? 315,
            depth: host?.depth ?? 20,
            width: 250,
            label: config.label,
            labelFontSize: config.labelFontSize,
            labelLineSpacing: config.labelLineSpacing,
            accent: config.accent,
            normalIcon: { texture: config.normalIcon },
            activeIcon: { texture: config.activeIcon },
            iconSize: 84,
            iconOffsetX: config.iconOffsetX,
            onClick: () => this.preparationOverlay.open(config.kind),
        });
    }

    private createPrepStatus(kind: PreparationKind, hostId: string): PreparationChargeIndicator {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(hostId)
            ?? this.add.container(kind === 'sword' ? 158 : 425, 392).setDepth(22);
        const indicator = new PreparationChargeIndicator(this, {
            parent: host,
            kind,
            iconSize: 40,
            spacing: 42,
            showEmptySlots: false,
            name: `${kind}PrepShopStatus`,
        });
        return indicator.setVisible(false);
    }

    private getOverlayPoint(
        root: Phaser.GameObjects.Container,
        hostId: string,
        fallbackX: number,
        fallbackY: number,
    ): { x: number; y: number } {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(hostId);
        return {
            x: (host?.x ?? fallbackX) - root.x,
            y: (host?.y ?? fallbackY) - root.y,
        };
    }

    private createPreparationProblems(): MathProblem[] {
        const mastery = this.getPreparationMasterySystem();
        const keys = mastery.drawPreparationProblems(PREPARATION_CONFIG.maxProblems);
        const used = new Set(keys);

        if (keys.length < PREPARATION_CONFIG.maxProblems) {
            const fallbackKeys = mastery.drawFromPool(PREPARATION_CONFIG.maxProblems - keys.length);
            for (const key of fallbackKeys) {
                if (!used.has(key)) {
                    used.add(key);
                    keys.push(key);
                }
            }
        }

        const problems = keys
            .map((key) => this.prepMathEngine.generateProblemFromKey(key))
            .filter((problem): problem is MathProblem => Boolean(problem));

        while (problems.length < PREPARATION_CONFIG.maxProblems) {
            problems.push(this.prepMathEngine.generateProblem());
        }
        return problems;
    }

    private getPreparationMasterySystem(): MasterySystem {
        const mastery = MasterySystem.getInstance();
        const coop = CoopSessionManager.getInstance();
        if (!coop.isCoopActive()) {
            mastery.setActiveData(null);
            return mastery;
        }

        mastery.setActiveData(
            coop.getActivePlayer() === 'A'
                ? coop.getPlayerAMasteryData()
                : coop.getPlayerBMasteryData(),
        );
        return mastery;
    }

    private recordPreparationAttempt(attempt: PreparationTrainingAttempt): void {
        const coop = CoopSessionManager.getInstance();
        if (coop.isCoopActive()) this.prepMathEngine.reloadStats();
        this.prepMathEngine.recordResultForProblem(attempt.problem.id, attempt.correct);

        if (attempt.problem.masteryKey) {
            this.getPreparationMasterySystem().recordSolve(
                attempt.problem.masteryKey,
                attempt.correct,
                attempt.responseTimeMs,
                attempt.kind === 'sword' ? 'shop_prep_sword' : 'shop_prep_shield',
                attempt.assisted,
            );
            if (coop.isCoopActive()) coop.persistActiveMasteryProgress();
            else this.saveState();
        }
    }

    private applyPreparedState(result: PreparationTrainingResult): void {
        if (result.charges > 0) {
            sfx(this, 'prep.charge');
            if (this.showGuides) voice(this, `vo.shop.${result.kind}`);
        }
        if (result.charges > 0) {
            PreparationSystem.prepare(this.gameState.getPlayer(), result.kind, result.charges);
            this.saveState();
        }
        this.refreshPreparationUi();
        this.events.emit('preparation-completed', result);
    }

    private refreshPreparationUi(): void {
        const player = this.gameState.getPlayer();
        const state = PreparationSystem.getState(player);

        (['sword', 'shield'] as PreparationKind[]).forEach((kind) => {
            const hasEquipment = PreparationSystem.hasRequiredEquipment(player, kind);
            const selected = state.kind === kind && state.charges > 0;
            const button = this.prepButtons[kind];
            const status = this.prepStatus[kind];

            if (selected) {
                button.setLabel('PŘIPRAVENO', 14).setPresentationState('selected');
                status.setCount(state.charges).setVisible(true);
            } else if (!hasEquipment) {
                button
                    .setLabel(kind === 'sword' ? 'NEJDŘÍV\nKUP MEČ' : 'NEJDŘÍV\nKUP ŠTÍT', 13)
                    .setPresentationState('disabled');
                status.setVisible(false);
            } else {
                button
                    .setLabel(kind === 'sword' ? 'NABROUSIT\nMEČ' : 'NABÍT ŠTÍT', kind === 'sword' ? 15 : 16)
                    .setPresentationState('enabled');
                status.setVisible(false);
            }
        });
    }

    private createMedievalBuyButton(): void {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>('buyButtonHost');
        new MedievalActionButton(this, {
            name: 'medievalBuyButton',
            x: host?.x ?? 640,
            y: host?.y ?? 665,
            depth: host?.depth ?? 20,
            width: 170,
            label: 'KOUPIT',
            labelFontSize: 24,
            accent: 0xf5bd45,
            layout: 'text',
            onClick: () => this.attemptPurchase(),
        });
    }

    private setupAreas(tablePouch: Phaser.GameObjects.Image, tableTop: Phaser.GameObjects.Image, coinTray: Phaser.GameObjects.Image): void {
        // Player-money table area — marker-3 is shared with the coin spawn area,
        // so the Scene Editor controls both the initial layout and valid drops.
        const tableDropZone = this.sceneBuilder.getMarker('marker-3');
        if (tableDropZone) {
            const centerX = tableDropZone.x + tableDropZone.width / 2;
            const centerY = tableDropZone.y + tableDropZone.height / 2;
            this.tableArea = this.add.rectangle(
                centerX,
                centerY,
                tableDropZone.width,
                tableDropZone.height,
                0x000000,
                0
            );
            this.tableContainer = this.add.container(centerX, centerY);
        } else if (tablePouch && tableTop) {
            const minX = Math.min(tablePouch.x, tableTop.x) - 150;
            const maxX = Math.max(tablePouch.x, tableTop.x) + 150;
            const avgY = (tablePouch.y + tableTop.y) / 2;
            this.tableArea = this.add.rectangle((minX + maxX) / 2, avgY, maxX - minX, 240, 0x000000, 0);

            // Store table container reference for coin spawning relative position
            this.tableContainer = this.add.container(tablePouch.x, tablePouch.y);
        } else {
            // Fallback if elements missing
            this.tableArea = this.add.rectangle(600, 600, 600, 200, 0x000000, 0);
            this.tableContainer = this.add.container(600, 600);
        }

        // Payment area — use marker-2 from scene editor if available
        const dropZone = this.sceneBuilder.getMarker('marker-2');
        if (dropZone) {
            const centerX = dropZone.x + dropZone.width / 2;
            const centerY = dropZone.y + dropZone.height / 2;
            this.paymentTray = this.add.container(centerX, centerY);
            this.paymentArea = this.add.rectangle(centerX, centerY, dropZone.width, dropZone.height, 0x000000, 0);
        } else if (coinTray) {
            // Fallback to coinTray-based positioning
            this.paymentTray = this.add.container(coinTray.x, coinTray.y);
            const trayWidth = coinTray.displayWidth * 0.92;
            const trayHeight = coinTray.displayHeight * 0.53;
            this.paymentArea = this.add.rectangle(coinTray.x, coinTray.y, trayWidth, trayHeight, 0x000000, 0);
        } else {
            this.paymentTray = this.add.container(300, 600);
            this.paymentArea = this.add.rectangle(300, 600, 200, 150, 0x000000, 0);
        }

        // Link total text to payment tray
        const totalText = this.sceneBuilder.get('labelTotal') as Phaser.GameObjects.Text;
        if (totalText) {
            this.paymentTray.setData('totalText', totalText);
        }

        // Spawn coins
        this.spawnPlayerCoins();
    }

    private createCoinLegend(): void {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>('coinLegendHost');
        if (!host) return;

        const centerX = host.x;
        const startY = host.y;
        const rowHeight = 54;
        const bounds = this.sceneBuilder.getElementDef('coinLegendHost');
        const width = bounds?.width ?? 224;
        const height = bounds?.height ?? 236;
        const frame = this.add.graphics().setDepth(host.depth - 1);
        frame.fillStyle(this.cityId === 'silverpond' ? 0x102c43 : 0x201b24, 0.96);
        frame.lineStyle(2, this.cityId === 'silverpond' ? 0xb9e4e6 : 0xa98a62, 1);
        frame.fillRoundedRect(centerX - width / 2, startY - height / 2, width, height, 12);
        frame.strokeRoundedRect(centerX - width / 2, startY - height / 2, width, height, 12);
        const coins: { frame: number; texture?: string; text: string; color: string }[] = [
            { frame: COPPER_COIN_FRAME, text: '= 1', color: '#cd7f32' },
            { frame: 2, text: '= 5', color: '#c0c0c0' },    // silver
            { frame: 0, text: '= 10', color: '#ffd700' },    // gold
            { frame: -1, texture: 'coin-pouch', text: '= 100', color: '#e8c693' },  // pouch
        ];

        coins.forEach((coin, i) => {
            const y = startY + (i - 1.5) * rowHeight;
            const image = this.add.image(centerX - 72, y,
                coin.texture ?? 'shop-coins-sheet', coin.frame === -1 ? 0 : coin.frame);
            image.setScale(Math.min(52 / image.width, 52 / image.height)).setDepth(host.depth);
            this.add.text(centerX - 30, y, coin.text, {
                fontSize: '44px',
                fontFamily: 'Arial, sans-serif',
                color: coin.color,
                fontStyle: 'bold',
                resolution: 2,
            }).setOrigin(0, 0.5).setDepth(host.depth);
        });
    }

    private setupDebugger(): void {
        this.debugger = new SceneDebugger(this, this.layoutSceneKey);
    }

    private setupResourceDisplay(): void {
        const player = this.gameState.getPlayer();
        const manaCount = ManaSystem.getMana(player);
        const coinsCount = ProgressionSystem.getTotalCoinValue(player.coins);

        const manaElement = this.sceneBuilder.get<Phaser.GameObjects.Container>('money mana');
        if (manaElement) {
            const textObjects = manaElement.getData('textObjects') as Map<string, { text: Phaser.GameObjects.Text }> | undefined;
            if (textObjects) {
                const manaTextEntry = textObjects.get('1770241846853-jfbnou0oe');
                if (manaTextEntry) {
                    manaTextEntry.text.setText(`${manaCount}`);
                }
                const coinsTextEntry = textObjects.get('1770241864666-yyygo6t26');
                if (coinsTextEntry) {
                    coinsTextEntry.text.setText(`${coinsCount}`);
                }
            }
        }
    }

    private updateResourceDisplay(): void {
        const player = this.gameState.getPlayer();
        const manaElement = this.sceneBuilder.get<Phaser.GameObjects.Container>('money mana');
        if (manaElement) {
            const textObjects = manaElement.getData('textObjects') as Map<string, { text: Phaser.GameObjects.Text }> | undefined;
            if (textObjects) {
                const manaTextEntry = textObjects.get('1770241846853-jfbnou0oe');
                manaTextEntry?.text.setText(`${ManaSystem.getMana(player)}`);
                const coinsTextEntry = textObjects.get('1770241864666-yyygo6t26');
                coinsTextEntry?.text.setText(`${ProgressionSystem.getTotalCoinValue(player.coins)}`);
            }
        }
    }

    private setupPurchasePanel(): void {
        // Get purchase panel position and depth from layout override
        const panelLayout = this.sceneBuilder.getLayoutOverride('purchasePanel');

        const panelX = panelLayout?.x ?? 900;
        const panelY = panelLayout?.y ?? 120;
        const panelDepth = panelLayout?.depth ?? 25;

        // Create the container at the JSON-defined position
        // (We create our own because we need to add dynamic children)
        this.purchasePanel = this.add.container(panelX, panelY);
        this.purchasePanel.setDepth(panelDepth);
        this.purchasePanel.setVisible(false);

        // Background
        const bg = this.add.rectangle(0, 0, 280, 80, 0x2a2a1a, 0.95)
            .setStrokeStyle(3, 0x8a7a6a);
        this.purchasePanel.add(bg);

        // Item name - relative position within the container
        const nameText = this.add.text(-100, -20, '', {
            resolution: 2,
            fontSize: '18px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffd700',
            fontStyle: 'bold',
        }).setOrigin(0, 0.5);
        this.purchasePanel.add(nameText);
        this.purchasePanel.setData('nameText', nameText);

        // Price - relative position within the container
        const priceText = this.add.text(-100, 10, '', {
            resolution: 2,
            fontSize: '16px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffaa00',
        }).setOrigin(0, 0.5);
        this.purchasePanel.add(priceText);
        this.purchasePanel.setData('priceText', priceText);

        // Item icon - relative position within the container
        const itemIcon = this.add.image(100, 0, 'shop-swords-sheet', 0)
            .setDisplaySize(50, 60);
        this.purchasePanel.add(itemIcon);
        this.purchasePanel.setData('itemIcon', itemIcon);
    }

    private setupItemDisplay(): void {
        this.localization.init(this);

        // Wire localized text onto label background images
        const labelSwords = this.sceneBuilder.get('shop-label') as Phaser.GameObjects.Image;
        const labelShields = this.sceneBuilder.get('shop-label_1') as Phaser.GameObjects.Image;

        if (labelSwords) {
            this.add.text(labelSwords.x, labelSwords.y, this.localization.t('items.categories.CAT_001'), {
                fontSize: '20px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffffff',
                fontStyle: 'bold',
            }).setOrigin(0.5).setDepth((labelSwords.depth ?? 0) + 1);
        }
        if (labelShields) {
            this.add.text(labelShields.x, labelShields.y, this.localization.t('items.categories.CAT_002'), {
                fontSize: '20px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffffff',
                fontStyle: 'bold',
            }).setOrigin(0.5).setDepth((labelShields.depth ?? 0) + 1);
        }

        const swords = getShopEquipment(this.allItems, this.cityId, 'weapon');
        const shields = getShopEquipment(this.allItems, this.cityId, 'shield');
        const displayItems: { containerId: string; item: ItemDefinition | undefined; type: ItemType }[] = [
            { containerId: 'item-container', item: swords[0], type: 'weapon' },
            { containerId: 'item-container-1', item: swords[1], type: 'weapon' },
            { containerId: 'item-container-4', item: swords[2], type: 'weapon' },
            { containerId: 'item-container-2', item: shields[0], type: 'shield' },
            { containerId: 'item-container-3', item: shields[1], type: 'shield' },
            { containerId: 'item-container-5', item: shields[2], type: 'shield' },
        ];

        for (const entry of displayItems) {
            const container = this.sceneBuilder.get(entry.containerId) as Phaser.GameObjects.Image;
            if (!container || !entry.item) continue;

            const item = entry.item;

            // Skip items the player already owns or has surpassed
            if (this.isItemObsolete(item)) continue;

            // Create item icon centered on the container image
            if (item.spriteKey) {
                const iconW = this.cityId === 'silverpond' ? 74 : entry.type === 'weapon' ? 45 : 55;
                const iconH = this.cityId === 'silverpond' ? 80 : entry.type === 'weapon' ? 60 : 55;
                const icon = this.add.image(container.x, container.y, item.spriteKey, item.iconFrame);
                const frame = icon.frame;
                icon.setScale(Math.min(iconW / frame.realWidth, iconH / frame.realHeight));
                icon.setDepth((container.depth ?? 0) + 1);
                this.itemIcons.set(item.id, icon);
            }

            // Make container interactive
            container.setInteractive({ useHandCursor: true });
            container.on('pointerdown', () => this.onItemClicked(item));
            container.on('pointerover', () => this.createTooltip(item, container.x, container.y));
            container.on('pointerout', () => this.destroyTooltip());
            this.itemContainers.set(item.id, container);

            this.itemSlots.push(container);
        }

        // Wiggle hint on wooden shield if it's visible
        if (this.showGuides) this.scheduleShieldWiggle();
    }

    private scheduleShieldWiggle(): void {
        const shieldContainer = this.itemContainers.get('shield_wooden');
        const shieldIcon = this.itemIcons.get('shield_wooden');
        if (!shieldContainer) return;

        const targets = shieldIcon ? [shieldContainer, shieldIcon] : [shieldContainer];

        // Wiggle at 1s, then 3s (1+2), then 6s (1+2+3)
        const delays = [1000, 3000, 6000];
        for (const delay of delays) {
            const event = this.time.delayedCall(delay, () => {
                this.tweens.add({
                    targets,
                    angle: { from: -6, to: 6 },
                    duration: 80,
                    yoyo: true,
                    repeat: 2,
                    onComplete: () => {
                        for (const t of targets) t.setAngle(0);
                    },
                });
            });
            this.shieldWiggleEvents.push(event);
        }
    }

    private cancelShieldWiggle(): void {
        for (const event of this.shieldWiggleEvents) {
            event.destroy();
        }
        this.shieldWiggleEvents = [];
    }

    private spawnPlayerCoins(): void {
        // Clear existing coins
        this.playerCoins.forEach(coin => coin.destroy());
        this.playerCoins = [];

        const player = this.gameState.getPlayer();

        // Use marker-3 as the coin spawn area, fallback to table position
        const coinSpawnMarker = this.sceneBuilder.getMarker('marker-3');
        const spawnX = coinSpawnMarker ? coinSpawnMarker.x : (this.tableContainer ? this.tableContainer.x - 100 : 838);
        const spawnY = coinSpawnMarker ? coinSpawnMarker.y : (this.tableContainer ? this.tableContainer.y - 50 : 582);
        const spawnWidth = coinSpawnMarker ? coinSpawnMarker.width : 210;

        // Calculate grid columns based on spawn area width
        const coinSpacing = 40;
        const maxCols = Math.max(1, Math.floor(spawnWidth / coinSpacing));

        // Spawn coins for each type within the spawn area
        let coinIndex = 0;
        COIN_TYPES.forEach(coinType => {
            const count = player.coins[coinType.key];
            for (let i = 0; i < count; i++) {
                // Arrange coins in a grid pattern within spawn area
                const col = coinIndex % maxCols;
                const row = Math.floor(coinIndex / maxCols);
                const x = spawnX + col * coinSpacing + Phaser.Math.Between(-3, 3);
                const y = spawnY + row * coinSpacing + Phaser.Math.Between(-3, 3);

                const coin = this.createDraggableCoin(x, y, coinType);
                this.playerCoins.push(coin);
                coinIndex++;
            }
        });
    }

    private createDraggableCoin(x: number, y: number, coinType: CoinType): DraggableCoin {
        // Pouch uses standalone image; other coins use spritesheet
        const coin = (coinType.frame === -1
            ? this.add.image(x, y, 'coin-pouch')
            : this.add.image(x, y, 'shop-coins-sheet', coinType.frame)
        ) as DraggableCoin;
        const size = coinType.frame === -1 ? 50 : 40;
        coin.setDisplaySize(size, size);
        coin.setInteractive({ useHandCursor: true });
        this.input.setDraggable(coin);  // Call separately for reliable drag behavior
        coin.coinType = coinType;
        coin.originX = x;
        coin.originY = y;
        coin.inPaymentArea = false;
        coin.setDepth(100);
        return coin;
    }

    private setupDragHandling(): void {
        this.input.on('dragstart', (pointer: Phaser.Input.Pointer, gameObject: DraggableCoin) => {
            this.draggedCoin = gameObject;
            gameObject.setDepth(200);
            gameObject.setDisplaySize(48, 48);  // Use setDisplaySize instead of setScale
        });

        this.input.on('drag', (pointer: Phaser.Input.Pointer, gameObject: DraggableCoin, dragX: number, dragY: number) => {
            gameObject.x = dragX;
            gameObject.y = dragY;
        });

        this.input.on('dragend', (pointer: Phaser.Input.Pointer, gameObject: DraggableCoin) => {
            gameObject.setDisplaySize(40, 40);  // Use setDisplaySize instead of setScale
            gameObject.setDepth(100);

            // Check if dropped in payment area or table area
            const inPayment = this.paymentArea.getBounds().contains(gameObject.x, gameObject.y);
            const inTable = this.tableArea.getBounds().contains(gameObject.x, gameObject.y);

            if (inPayment && !gameObject.inPaymentArea) {
                // Move to payment area
                gameObject.inPaymentArea = true;
                this.paymentCoins.push(gameObject);
                const idx = this.playerCoins.indexOf(gameObject);
                if (idx > -1) this.playerCoins.splice(idx, 1);
            } else if (!inPayment && gameObject.inPaymentArea) {
                // Return from payment to table
                gameObject.inPaymentArea = false;
                this.playerCoins.push(gameObject);
                const idx = this.paymentCoins.indexOf(gameObject);
                if (idx > -1) this.paymentCoins.splice(idx, 1);

                // If dropped on table, keep position; otherwise snap back
                if (inTable) {
                    gameObject.originX = gameObject.x;
                    gameObject.originY = gameObject.y;
                } else {
                    gameObject.x = gameObject.originX;
                    gameObject.y = gameObject.originY;
                }
            } else if (!inPayment && !gameObject.inPaymentArea) {
                // Coin is on table - check if dropped on table or outside
                if (inTable) {
                    // Keep position and update origin
                    gameObject.originX = gameObject.x;
                    gameObject.originY = gameObject.y;
                } else {
                    // Snap back to origin if dropped outside
                    gameObject.x = gameObject.originX;
                    gameObject.y = gameObject.originY;
                }
            }

            this.updatePaymentTotal();
            this.draggedCoin = null;
        });
    }

    private updatePaymentTotal(): void {
        let total = 0;
        this.paymentCoins.forEach(coin => {
            total += coin.coinType.value;
        });

        const totalText = this.paymentTray.getData('totalText') as Phaser.GameObjects.Text;
        if (totalText) {
            totalText.setText(`CELKEM: ${total} měďáků`);
        }

        // Show/hide payment hint based on whether total meets price
        if (this.selectedItem && total >= this.selectedItem.price) {
            this.hidePaymentTrayHint();
        } else if (this.showGuides && this.selectedItem && !this.paymentHintRect) {
            this.showPaymentTrayHint();
        }
    }

    private getPaymentTotal(): number {
        let total = 0;
        this.paymentCoins.forEach(coin => {
            total += coin.coinType.value;
        });
        return total;
    }

    private onItemClicked(item: ItemDefinition): void {
        // Check if already owned
        if (this.isItemOwned(item)) {
            this.showMessage('JIŽ VLASTNÍŠ!', '#aaaaaa');
            return;
        }

        this.selectedItem = item;
        this.cancelShieldWiggle();
        this.updatePurchasePanel();
        this.purchasePanel.setVisible(true);

        // Visual hints
        this.destroyTooltip();
        if (this.showGuides) {
            this.playCoinHintAnimation();
            this.showPaymentTrayHint();
        }
    }

    private updatePurchasePanel(): void {
        if (!this.selectedItem) return;

        const nameText = this.purchasePanel.getData('nameText') as Phaser.GameObjects.Text;
        const priceText = this.purchasePanel.getData('priceText') as Phaser.GameObjects.Text;
        const itemIcon = this.purchasePanel.getData('itemIcon') as Phaser.GameObjects.Image;

        nameText.setText(this.selectedItem.name.toUpperCase());
        priceText.setText(`CENA: ${this.selectedItem.price} měďáků`);

        if (this.selectedItem.spriteKey) {
            itemIcon.setTexture(this.selectedItem.spriteKey, this.selectedItem.iconFrame);
            itemIcon.setScale(Math.min(50 / itemIcon.frame.realWidth, 60 / itemIcon.frame.realHeight));
            itemIcon.setVisible(true);
        }
    }

    private isItemOwned(item: ItemDefinition): boolean {
        const player = this.gameState.getPlayer();
        switch (item.type) {
            case 'weapon': return player.equippedWeapon === item.id;
            case 'shield': return player.equippedShield === item.id;
            default: return false;
        }
    }

    /**
     * Check if item is obsolete (player owns an equal or better item of the same type).
     * Weaker items disappear once the player buys a stronger one.
     */
    private isItemObsolete(item: ItemDefinition): boolean {
        const player = this.gameState.getPlayer();
        const equippedId = item.type === 'weapon' ? player.equippedWeapon
                         : item.type === 'shield' ? player.equippedShield
                         : null;
        if (!equippedId) return false;
        if (equippedId === item.id) return true;  // Owned
        const equippedItem = this.allItems.find(i => i.id === equippedId);
        if (!equippedItem) return false;
        const itemPower = item.type === 'weapon' ? (item.attackBonus ?? 0) : (item.blockPower ?? item.blockAttempts ?? 0);
        const equippedPower = equippedItem.type === 'weapon'
            ? (equippedItem.attackBonus ?? 0)
            : (equippedItem.blockPower ?? equippedItem.blockAttempts ?? 0);
        return equippedPower > itemPower
            || (equippedPower === itemPower && (equippedItem.tier ?? 0) >= (item.tier ?? 0));
    }

    protected attemptPurchase(): void {
        sfx(this, 'ui.confirm');
        if (!this.selectedItem) { sfx(this, 'ui.unavailable'); return; }

        const paymentTotal = this.getPaymentTotal();
        const price = this.selectedItem.price;

        if (paymentTotal === price) {
            // Correct payment!
            this.completePurchase();
        } else {
            // Wrong payment - just show message and return coins
            sfx(this, 'math.retry');
            this.showMessage('ŠPATNÁ ČÁSTKA!', '#ff6666');
            this.returnAllCoins();
        }
    }

    private completePurchase(): void {
        sfx(this, 'reward.coins');
        if (!this.selectedItem) return;
        this.hidePaymentTrayHint();

        const player = this.gameState.getPlayer();

        // Remove spent coins from player's inventory
        this.paymentCoins.forEach(coin => {
            player.coins[coin.coinType.key]--;
            coin.destroy();
        });
        this.paymentCoins = [];

        // Normalize coins after spending
        ProgressionSystem.normalizeCoins(player);

        // Equip item
        const purchasedItem = this.selectedItem;
        this.equipItem(purchasedItem);

        // Save
        this.saveState();

        // Remove icons for the purchased item and any now-obsolete items of the same type
        const sameTypeItems = this.allItems.filter(i => i.type === purchasedItem.type);
        for (const item of sameTypeItems) {
            if (this.isItemObsolete(item)) {
                const icon = this.itemIcons.get(item.id);
                if (icon) {
                    icon.destroy();
                    this.itemIcons.delete(item.id);
                }
            }
        }

        // Show success
        this.showMessage('KOUPENO!', '#aaffaa');

        // Reset
        this.selectedItem = null;
        this.purchasePanel.setVisible(false);
        this.spawnPlayerCoins();
        this.updatePaymentTotal();
        this.updateResourceDisplay();
        this.refreshPreparationUi();
        if (this.showGuides && (purchasedItem.type === 'weapon' || purchasedItem.type === 'shield')) {
            this.time.delayedCall(350, () => this.showShopGuides(purchasedItem.type === 'weapon' ? 'sword' : 'shield'));
        }
    }

    private returnAllCoins(): void {
        this.paymentCoins.forEach(coin => {
            coin.inPaymentArea = false;
            this.tweens.add({
                targets: coin,
                x: coin.originX,
                y: coin.originY,
                duration: 300,
                ease: 'Back.out',
            });
            this.playerCoins.push(coin);
        });
        this.paymentCoins = [];
        this.updatePaymentTotal();
    }

    private equipItem(item: ItemDefinition): void {
        sfx(this, 'item.equip');
        const player = this.gameState.getPlayer();

        switch (item.type) {
            case 'weapon':
                // A sword contributes its own bonus problem in battle. It must
                // never change earned hero power or unlock more base attacks.
                player.equippedWeapon = item.id;
                break;

            case 'shield':
                player.equippedShield = item.id;
                break;
        }
    }

    // ── Tooltip ──────────────────────────────────────────────

    private createTooltip(item: ItemDefinition, anchorX: number, anchorY: number): void {
        this.destroyTooltip();

        const padding = 12;
        const lineHeight = 22;

        interface TooltipLine {
            text: string;
            color: string;
            bold?: boolean;
            icon?: { texture: string; frame: number; size: number };
        }

        const lines: TooltipLine[] = [];

        // Line 1: Item name
        lines.push({ text: item.name, color: '#ffd700', bold: true });

        // Line 2: Price with copper coin icon
        lines.push({
            text: `  ${item.price} měďáků`,
            color: '#ffaa00',
            icon: { texture: COPPER_COIN_TEXTURE, frame: COPPER_COIN_FRAME, size: 18 },
        });

        // Line 3+: Stats based on item type
        if (item.type === 'weapon') {
            lines.push({ text: `⚔ +${item.damageMultiplier ?? 1}`, color: '#66ff66' });
        } else if (item.type === 'shield') {
            lines.push({ text: `🛡 ${item.blockPower ?? item.blockAttempts ?? 1}`, color: '#aaddff' });
        }

        const contentHeight = lines.length * lineHeight;
        const bgWidth = 160;
        const bgHeight = contentHeight + padding * 2;
        const halfW = bgWidth / 2;
        const halfH = bgHeight / 2;

        // Position below item, clamped to screen edges
        let tx = anchorX;
        let ty = anchorY + 75;
        if (tx - halfW < 10) tx = 10 + halfW;
        if (tx + halfW > 1270) tx = 1270 - halfW;
        if (ty + halfH > 710) ty = 710 - halfH;

        this.tooltipContainer = this.add.container(tx, ty);
        this.tooltipContainer.setDepth(50);
        this.tooltipContainer.setAlpha(0);

        // Background
        const bg = this.add.graphics();
        bg.fillStyle(0x1a1a0e, 0.92);
        bg.lineStyle(2, 0xffd700, 0.8);
        bg.fillRoundedRect(-halfW, -halfH, bgWidth, bgHeight, 8);
        bg.strokeRoundedRect(-halfW, -halfH, bgWidth, bgHeight, 8);
        this.tooltipContainer.add(bg);

        // Text lines
        lines.forEach((line, i) => {
            const y = -halfH + padding + i * lineHeight + lineHeight / 2;

            if (line.icon) {
                const icon = this.add.image(-halfW + padding, y, line.icon.texture, line.icon.frame);
                icon.setDisplaySize(line.icon.size, line.icon.size);
                icon.setOrigin(0, 0.5);
                this.tooltipContainer!.add(icon);
            }

            const textX = line.icon ? -halfW + padding + 20 : -halfW + padding;
            const text = this.add.text(textX, y, line.text, {
                resolution: 2,
                fontSize: line.bold ? '16px' : '14px',
                fontFamily: 'Arial, sans-serif',
                color: line.color,
                fontStyle: line.bold ? 'bold' : 'normal',
            }).setOrigin(0, 0.5);
            this.tooltipContainer!.add(text);
        });

        // Fade in
        this.tweens.add({
            targets: this.tooltipContainer,
            alpha: 1,
            duration: 150,
        });
    }

    private destroyTooltip(): void {
        if (this.tooltipContainer) {
            this.tweens.killTweensOf(this.tooltipContainer);
            this.tooltipContainer.destroy();
            this.tooltipContainer = null;
        }
    }

    // ── Coin Hint Animation ─────────────────────────────────

    private playCoinHintAnimation(): void {
        // Start from the first copper coin on the table (or first available coin)
        const sourceCoin = this.playerCoins.find(c => c.coinType.key === 'copper') ?? this.playerCoins[0];
        if (!sourceCoin) return;

        const fromX = sourceCoin.x;
        const fromY = sourceCoin.y;
        const bounds = this.paymentArea.getBounds();
        const toX = bounds.centerX;
        const toY = bounds.centerY;
        const dy = toY - fromY;

        const coin = this.add.image(fromX, fromY, COPPER_COIN_TEXTURE, COPPER_COIN_FRAME);
        coin.setDisplaySize(30, 30);
        coin.setDepth(150);
        coin.setAlpha(0);

        // Brief delay so the player sees the purchase panel first, then the hint
        this.tweens.add({
            targets: coin,
            alpha: 0.85,
            duration: 200,
            delay: 2000,
            onComplete: () => {
                this.tweens.add({
                    targets: coin,
                    x: toX,
                    duration: 600,
                    ease: 'Sine.easeInOut',
                    onUpdate: (tween: Phaser.Tweens.Tween) => {
                        const progress = tween.progress;
                        const linearY = fromY + dy * progress;
                        const arcOffset = -80 * Math.sin(Math.PI * progress);
                        coin.y = linearY + arcOffset;
                    },
                    onComplete: () => {
                        this.tweens.add({
                            targets: coin,
                            alpha: 0,
                            scaleX: 0.5,
                            scaleY: 0.5,
                            duration: 300,
                            onComplete: () => coin.destroy(),
                        });
                    },
                });
            },
        });
    }

    // ── Payment Tray Hint ───────────────────────────────────

    private showPaymentTrayHint(): void {
        this.hidePaymentTrayHint();

        const bounds = this.paymentArea.getBounds();
        const inset = 10;
        const x = bounds.x + inset;
        const y = bounds.y + inset;
        const w = bounds.width - inset * 2;
        const h = bounds.height - inset * 2;

        this.paymentHintRect = this.add.graphics();
        this.paymentHintRect.setDepth(6);

        // Gold rounded rectangle outline
        this.paymentHintRect.lineStyle(3, 0xffd700, 1);
        this.paymentHintRect.strokeRoundedRect(x, y, w, h, 10);

        // Small gold corner accents
        const cornerR = 4;
        this.paymentHintRect.fillStyle(0xffd700, 1);
        this.paymentHintRect.fillCircle(x + 8, y + 8, cornerR);
        this.paymentHintRect.fillCircle(x + w - 8, y + 8, cornerR);
        this.paymentHintRect.fillCircle(x + 8, y + h - 8, cornerR);
        this.paymentHintRect.fillCircle(x + w - 8, y + h - 8, cornerR);

        this.paymentHintRect.setAlpha(0.3);

        // Pulsing alpha
        this.paymentHintTween = this.tweens.add({
            targets: this.paymentHintRect,
            alpha: 0.9,
            duration: 800,
            yoyo: true,
            repeat: -1,
        });
    }

    private hidePaymentTrayHint(): void {
        if (this.paymentHintTween) {
            this.paymentHintTween.destroy();
            this.paymentHintTween = null;
        }
        if (this.paymentHintRect) {
            this.paymentHintRect.destroy();
            this.paymentHintRect = null;
        }
    }

    private showMessage(text: string, color: string): void {
        const msg = this.add.text(640, 300, text, {
            fontSize: '32px',
            fontFamily: 'Arial, sans-serif',
            color: color,
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 4,
        }).setOrigin(0.5).setDepth(400);

        this.tweens.add({
            targets: msg,
            alpha: 0,
            y: msg.y - 50,
            duration: 1500,
            onComplete: () => msg.destroy(),
        });
    }
}
