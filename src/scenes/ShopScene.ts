import { VisualGuide, selectGuidePages, GuidePage } from '../ui/VisualGuide';
import { guideSpeaker } from '../ui/GuideSpeaker';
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
import { shopPlayerSwitch } from '../ui/ShopPlayerSwitch';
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
import { getShopEquipment, isShopUpgrade, type ShopCity } from '../systems/ShopCatalog';
import { COPPER_COIN_FRAME, COPPER_COIN_TEXTURE } from '../ui/CoinArt';
import { lightShop } from '../ui/ShopLighting';
import { ShopCoinTable } from '../ui/ShopCoinTable';

export interface ShopSceneOptions {
    key?: string;
    backSceneKey?: string;
    layoutSceneKey?: string;
    backgroundTexture?: string;
    persistChanges?: boolean;
    cityId?: ShopCity;
    showGuides?: boolean;
}

type ShopOffer = ItemDefinition & { courier?: true };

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
    private selectedItem: ShopOffer | null = null;

    // UI Elements
    private purchasePanel!: Phaser.GameObjects.Container;
    private coinTable!: ShopCoinTable;
    protected get playerCoins() { return this.coinTable.wallet; }
    protected get paymentCoins() { return this.coinTable.tray; }
    protected get paymentArea() { return this.coinTable.paymentArea; }

    // Item slot tracking (icon per container, for removal after purchase)
    private itemIcons: Map<string, Phaser.GameObjects.Image> = new Map();

    // Tooltip & hint state
    private headings = new Map<ItemType, Phaser.GameObjects.Text>();
    private shelfPrices = new Map<string, Phaser.GameObjects.Text>();
    private totalText!: Phaser.GameObjects.Text;
    private feedback?: Phaser.Tweens.Tween;
    private get enamel() { return this.cityId !== 'kamenohrad'; }
    private itemContainers: Map<string, Phaser.GameObjects.Image> = new Map();
    private shieldWiggleEvents: Phaser.Time.TimerEvent[] = [];

    // Optional battle preparation
    private prepButtons = {} as Record<PreparationKind, MedievalActionButton>;
    private prepStatus = {} as Record<PreparationKind, PreparationChargeIndicator>;
    private preparationOverlay!: PreparationTrainingOverlay;
    private replayGuide?: Phaser.GameObjects.Container;
    private guiding = false;
    private prepMathEngine!: MathEngine;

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
        this.itemIcons = new Map();
        this.selectedItem = null;
        this.headings.clear();
        this.shelfPrices.clear();
        this.feedback = undefined;
        this.guiding = false;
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
        this.totalText = this.sceneBuilder.get<Phaser.GameObjects.Text>('labelTotal')!;
        if (this.enamel) this.setupShopArt();

        shopPlayerSwitch(this, this.sceneBuilder, this.enamel);

        // Wire up "money mana" resource display
        this.setupResourceDisplay();

        // Get purchase panel from SceneBuilder and set up references
        this.setupPurchasePanel();

        // Add the adaptive sword/shield preparation flow to the production shop.
        this.setupPreparationFlow();
        this.createMedievalBuyButton();

        const overlay = this.sceneBuilder.get<Phaser.GameObjects.Container>('prepOverlayHost');
        this.coinTable = new ShopCoinTable(this, this.sceneBuilder, this.gameState.getPlayer().coins,
            () => !this.selectedItem?.courier && !this.guiding && !overlay?.visible,
            () => { this.clearFeedback(); this.updatePaymentTotal(); });
        this.updatePaymentTotal();

        // Fixed item display - labels and containers
        this.setupItemDisplay();

        // Keep the permanent coin values visible even when repeat walkthroughs are disabled.
        this.createCoinLegend();
        if (this.enamel) lightShop(this, this.sceneBuilder, this.cityId === 'silverpond');

        // Setup debugger
        new SceneDebugger(this, this.layoutSceneKey);
        if (this.enamel) {
            this.replayGuide = guideSpeaker(this, this.sceneBuilder, () => this.showShopGuides(undefined, true));
            if (this.showGuides) this.time.delayedCall(450, () => this.showShopGuides());
        } else {
            // The armorer herself is the replay target in the embedded workshop.
            const clerk = this.sceneBuilder.get<Phaser.GameObjects.Image>('deskClerk');
            clerk?.setInteractive({ useHandCursor: true }).on('pointerup', (p: Phaser.Input.Pointer) => {
                if (!p.wasCanceled && p.getDistance() < 14) this.showShopGuides(undefined, true);
            });
        }
    }

    private showShopGuides(purchasedKind?: PreparationKind, manual = false): void {
        const speaker = this.replayGuide;
        if ((!this.showGuides && !manual) || this.guiding || this.coinTable.busy) return;
        if (this.sceneBuilder.get<Phaser.GameObjects.Container>('prepOverlayHost')?.visible) return;
        const player = this.gameState.getPlayer();
        const pages: GuidePage[] = [];
        if (!purchasedKind) {
            pages.push({ id: 'shop.intro.v1', title: 'MEČE A ŠTÍTY', voiceId: 'vo.guide.shop.intro',
                before: [{ texture: 'shop-coins-sheet', frame: 0 }],
                after: [{ texture: 'shop-swords-sheet', frame: 1 }, { texture: 'shop-shields-sheet', frame: 0 }],
                target: this.sceneBuilder.get('item-container'),
            });
        }
        for (const kind of (purchasedKind ? [purchasedKind] : ['sword', 'shield']) as PreparationKind[]) {
            if (!PreparationSystem.hasRequiredEquipment(player, kind)) continue;
            pages.push({ id: `shop.${kind}.v1`, title: kind === 'sword' ? 'NABROUSIT MEČ' : 'NABÍT ŠTÍT',
                voiceId: `vo.guide.shop.${kind}`, preparation: kind,
                before: [{ texture: `prep-${kind}-normal-v2` }],
                after: [{ texture: `prep-${kind}-active-v2` }],
                target: this.prepButtons[kind].root,
            });
        }
        const selection = selectGuidePages(player, pages, manual);
        if (!selection.pages.length) return;
        this.coinTable.stopDemo();
        this.guiding = true;
        speaker?.setVisible(false);
        // The embedded room provides effects only. Its illustrated guide also works muted.
        if (this.cityId === 'kamenohrad') for (const page of selection.pages) page.voiceId = undefined;
        new VisualGuide(this, this.sceneBuilder, selection.pages, selection.replay ? 'replay' : this.persistChanges, () => {
            this.guiding = false;
            if (speaker?.active) speaker.setVisible(true);
        });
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

    private caption(x: number, y: number, label: string, size: number, depth: number) {
        return this.add.text(x, y, label, {
            resolution: 2, fontFamily: 'Georgia, serif', fontSize: size + 'px', fontStyle: 'bold',
            color: '#ffefce', stroke: '#38200f', strokeThickness: 3,
            shadow: { offsetX: 1, offsetY: 2, color: '#281402', blur: 3, fill: true },
        }).setOrigin(.5).setDepth(depth);
    }

    private setupShopArt(): void {
        const imageAt = (id: string, texture: string) => {
            const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(id)!;
            const box = this.sceneBuilder.getElementDef(id)!;
            const image = this.add.image(host.x, host.y, texture).setDepth(host.depth);
            image.setScale(Math.min(box.width! / image.width, box.height! / image.height));
        };
        imageAt('shopShelf', 'shop-art-shelf');
        imageAt('shop-label', 'shop-art-sign');
        imageAt('shop-label_1', 'shop-art-sign');
        imageAt('shopDish', 'shop-art-tray');
        imageAt('shopLegendFrame', 'shop-art-legend');
        const label = (id: string, text: string, size: number) => {
            const old = this.sceneBuilder.get<Phaser.GameObjects.Text>(id)!;
            old.setVisible(false);
            return this.caption(old.x, old.y, text, size, old.depth);
        };
        label('labelPlayerCoins', 'TVOJE PENÍZE', 34);
        label('labelPayment', 'PLATBA', 23);
        this.totalText = label('labelTotal', '0', 25);
        this.copperAt('shopTotalCoin');
    }

    private copperAt(id: string) {
        const h = this.sceneBuilder.getElementDef(id)!;
        const coin = this.add.image(h.x, h.y, COPPER_COIN_TEXTURE, COPPER_COIN_FRAME);
        return coin.setScale(Math.min(h.width! / coin.width, h.height! / coin.height)).setDepth(h.depth!);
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
        const box = this.sceneBuilder.getElementDef(config.hostId)!;
        const sword = config.kind === 'sword';
        const button = new MedievalActionButton(this, {
            name: `${config.kind}PrepButton`,
            x: host?.x ?? (config.kind === 'sword' ? 158 : 425),
            y: host?.y ?? 315,
            depth: host?.depth ?? 20,
            width: this.enamel ? box.width! : 250,
            height: this.enamel ? box.height : undefined,
            frameTexture: this.enamel ? 'shop-art-prep' : undefined,
            fitArtwork: this.enamel,
            disabledAlpha: this.enamel ? .76 : undefined,
            label: config.label,
            labelFontSize: config.labelFontSize,
            labelLineSpacing: config.labelLineSpacing,
            accent: config.accent,
            normalIcon: { texture: this.enamel ? (sword ? 'shop-art-sword-idle' : 'shop-art-shield-idle') : config.normalIcon },
            activeIcon: { texture: this.enamel ? (sword ? 'shop-art-sword-lit' : 'shop-art-shield-lit') : config.activeIcon },
            iconSize: this.enamel ? 56 : 84,
            iconOffsetX: this.enamel ? 0 : config.iconOffsetX,
            iconCenterRatio: this.enamel ? .205 : undefined,
            labelCenterRatio: this.enamel ? .59 : undefined,
            onClick: () => {
                this.coinTable.stopDemo();
                this.preparationOverlay.open(config.kind);
            },
        });
        if (this.enamel) button.label.setColor('#ffefd1').setStroke('#16262c', 3).setShadow(0, 2, '#0f1b24', 3);
        return button;
    }

    private createPrepStatus(kind: PreparationKind, hostId: string): PreparationChargeIndicator {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(hostId)
            ?? this.add.container(kind === 'sword' ? 158 : 425, 392).setDepth(22);
        const indicator = new PreparationChargeIndicator(this, {
            parent: host,
            kind,
            iconSize: this.enamel ? 30 : 40,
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
                button.setLabel('Připraveno', 26).setPresentationState('selected');
                status.setCount(state.charges).setVisible(true);
            } else if (!hasEquipment) {
                button
                    .setLabel(kind === 'sword' ? 'Kup meč' : 'Kup štít', 26)
                    .setPresentationState('disabled');
                status.setVisible(false);
            } else {
                button
                    .setLabel(kind === 'sword' ? 'Nabrousit' : 'Nabít štít', 26)
                    .setPresentationState('enabled');
                status.setVisible(false);
            }
        });
    }

    private createMedievalBuyButton(): void {
        const host = this.sceneBuilder.getElementDef('buyButtonHost')!;
        new MedievalActionButton(this, {
            name: 'medievalBuyButton',
            x: host.x, y: host.y, depth: host.depth!, width: host.width!, height: host.height!,
            label: 'KOUPIT', labelFontSize: 44, accent: 0xf5bd45,
            layout: this.enamel ? 'icon' : 'text',
            frameTexture: this.enamel ? 'shop-art-buy' : undefined,
            fitArtwork: true,
            normalIcon: { texture: 'shop-art-purse-idle' },
            activeIcon: { texture: 'shop-art-purse-lit' },
            iconSize: 70, iconCenterRatio: .253,
            labelCenterRatio: .584, labelMaxWidth: host.width! * .45,
            onClick: () => this.attemptPurchase(),
        });
    }

    private createCoinLegend(): void {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>('coinLegendHost');
        if (!host) return;

        const centerX = host.x;
        const startY = host.y;
        const rowHeight = 54;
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
                fontSize: '41px',
                fontFamily: 'Arial, sans-serif',
                color: this.enamel ? '#ffefca' : coin.color,
                stroke: '#241807', strokeThickness: 2,
                fontStyle: 'bold',
                resolution: 2,
            }).setOrigin(0, 0.5).setDepth(host.depth);
        });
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
        const p = this.sceneBuilder.getElementDef('purchasePanel')!;
        const icon = this.sceneBuilder.getElementDef('shopChosenIcon')!;
        const price = this.sceneBuilder.getElementDef('purchasePrice')!;
        const panel = this.purchasePanel = this.add.container(p.x, p.y).setDepth(p.depth!).setVisible(false);
        if (this.enamel) {
            const cushion = this.add.image(0, 0, 'shop-art-cushion');
            panel.add(cushion.setScale(Math.min(p.width! / cushion.width, p.height! / cushion.height)));
            const coin = this.copperAt('shopChosenCoin');
            panel.add(coin.setPosition(coin.x - p.x, coin.y - p.y));
        }
        const name = this.caption(0, 0, '', 21, p.depth!).setVisible(!this.enamel);
        const amount = this.caption(price.x - p.x, price.y - p.y, '', 25, p.depth!);
        const item = this.add.image(icon.x - p.x, icon.y - p.y, 'shop-swords-sheet', 0);
        panel.add([name, amount, item]);
        panel.setData({ nameText: name, priceText: amount, itemIcon: item });
    }

    private setupItemDisplay(): void {
        this.localization.init(this);
        for (const [type, id, key] of [
            ['weapon', 'shop-label', 'items.categories.CAT_001'],
            ['shield', 'shop-label_1', 'items.categories.CAT_002'],
        ] as const) {
            const host = this.sceneBuilder.get<Phaser.GameObjects.Container>(id)!;
            const label = this.localization.t(key);
            this.headings.set(type, this.caption(host.x, host.y, label, 33, host.depth + 1).setData('title', label));
        }

        const swords = getShopEquipment(this.allItems, this.cityId, 'weapon');
        const shields = getShopEquipment(this.allItems, this.cityId, 'shield');
        const displayItems: { containerId: string; item: ItemDefinition | undefined }[] = [
            { containerId: 'item-container', item: swords[0] },
            { containerId: 'item-container-1', item: swords[1] },
            { containerId: 'item-container-4', item: swords[2] },
            { containerId: 'item-container-2', item: shields[0] },
            { containerId: 'item-container-3', item: shields[1] },
            { containerId: 'item-container-5', item: shields[2] },
        ];

        for (const entry of displayItems) {
            const container = this.sceneBuilder.get(entry.containerId) as Phaser.GameObjects.Image;
            if (!container || !entry.item) continue;

            const item = entry.item;

            const blocked = this.isItemObsolete(item);
            const slot = this.sceneBuilder.getElementDef(entry.containerId)!;
            if (this.enamel) {
                // Transparent native hit target. The shelf art is a single unbroken carving.
                container.setTexture('__DEFAULT').setDisplaySize(slot.width!, slot.height!);
                const tag = this.sceneBuilder.getElementDef('shopShelfPrice')!;
                const price = this.caption(slot.x + tag.x, slot.y + tag.y, String(item.price), 22, tag.depth!);
                this.shelfPrices.set(item.id, price);
            }
            if (blocked && !this.enamel) continue;
            const icon = this.add.image(container.x, container.y - 7, item.spriteKey ?? '__DEFAULT', item.iconFrame);
            icon.setScale(Math.min(76 / icon.frame.realWidth, 78 / icon.frame.realHeight)).setDepth(container.depth + 1);
            if (blocked) {
                this.markOwned(item, icon);
                continue;
            }
            this.itemIcons.set(item.id, icon);

            // Make container interactive
            container.setInteractive({ useHandCursor: true });
            container.on('pointerdown', () => this.onItemClicked(item));
            container.on('pointerover', () => this.createTooltip(item));
            container.on('pointerout', () => this.destroyTooltip());
            this.itemContainers.set(item.id, container);
        }

        // Wiggle hint on wooden shield if it's visible
        if (this.showGuides) this.scheduleShieldWiggle();
    }

    private markOwned(item: ItemDefinition, icon: Phaser.GameObjects.Image): void {
        const owned = this.isItemOwned(item);
        icon.setAlpha(owned ? .84 : .36);
        const tag = this.shelfPrices.get(item.id)!;
        tag.setText(owned ? '✓' : '').setColor('#acfdb2');
        tag.setData('keptIcon', icon);
    }

    private scheduleShieldWiggle(): void {
        const shieldContainer = this.itemContainers.get('shield_wooden');
        const shieldIcon = this.itemIcons.get('shield_wooden');
        if (!shieldContainer) return;

        if (!shieldIcon || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const targets = [shieldIcon];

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

    private updatePaymentTotal(): void {
        const total = this.getPaymentTotal();
        this.totalText.setText(String(total));
    }

    private getPaymentTotal(): number {
        return this.coinTable.total;
    }

    private onItemClicked(item: ItemDefinition): void {
        if (this.isItemObsolete(item)) return;

        this.clearFeedback();
        this.selectedItem = this.offerForItem(item);
        if (this.selectedItem.courier && this.paymentCoins.length) this.returnAllCoins();
        this.cancelShieldWiggle();
        this.updatePurchasePanel();
        this.purchasePanel.setVisible(true);

        this.destroyTooltip();
        this.coinTable.demonstrate();
    }

    /** A local story reward may replace a price. Input and checkout stay in this scene. */
    protected offerForItem(item: ItemDefinition): ShopOffer {
        return item;
    }

    protected onPurchaseCompleted(_item: ShopOffer): void {}

    private updatePurchasePanel(): void {
        if (!this.selectedItem) return;

        const nameText = this.purchasePanel.getData('nameText') as Phaser.GameObjects.Text;
        const priceText = this.purchasePanel.getData('priceText') as Phaser.GameObjects.Text;
        const itemIcon = this.purchasePanel.getData('itemIcon') as Phaser.GameObjects.Image;

        nameText.setText(this.selectedItem.name);
        for (const [id, price] of this.shelfPrices) {
            if (this.itemIcons.has(id)) price.setColor(id === this.selectedItem.id ? '#aefaae' : '#ffefce');
        }
        priceText.setText(this.selectedItem.courier ? 'ZA ŽETON' : String(this.selectedItem.price));

        if (this.selectedItem.spriteKey) {
            itemIcon.setTexture(this.selectedItem.spriteKey, this.selectedItem.iconFrame);
            const box = this.sceneBuilder.getElementDef('shopChosenIcon')!;
            itemIcon.setScale(Math.min(box.width! / itemIcon.frame.realWidth, box.height! / itemIcon.frame.realHeight));
            itemIcon.setVisible(true);
        }
    }

    protected isItemOwned(item: ItemDefinition): boolean {
        const player = this.gameState.getPlayer();
        switch (item.type) {
            case 'weapon': return player.equippedWeapon === item.id;
            case 'shield': return player.equippedShield === item.id;
            default: return false;
        }
    }

    /** A retired slot remains visible, but cannot be selected or paid for. */
    private isItemObsolete(item: ItemDefinition): boolean {
        return !isShopUpgrade(this.allItems, this.gameState.getPlayer(), item);
    }

    protected attemptPurchase(): void {
        if (this.coinTable.busy || this.guiding) return;
        sfx(this, 'ui.confirm');
        if (!this.selectedItem || this.isItemObsolete(this.selectedItem)) { sfx(this, 'ui.unavailable'); return; }

        const paymentTotal = this.getPaymentTotal();
        const price = this.selectedItem.price;
        if (this.selectedItem.courier) {
            const original = this.allItems.find(item => item.id === this.selectedItem!.id);
            if (!original || !this.offerForItem(original).courier) return;
        }

        const player = this.gameState.getPlayer();
        if (paymentTotal === price && (this.selectedItem.courier
            ? price === 0
            : price > 0 && ProgressionSystem.spendCoins(player, price))) {
            this.completePurchase();
        } else {
            // Wrong payment - just show message and return coins
            sfx(this, 'math.retry');
            this.showReceipt(false);
            this.returnAllCoins();
        }
    }

    private completePurchase(): void {
        sfx(this, 'reward.coins');
        if (!this.selectedItem) return;
        // Equip item
        const purchasedItem = this.selectedItem;
        this.equipItem(purchasedItem);

        // Save
        this.saveState();

        // Retire the entire lower tier range, including the former equipped slot.
        const sameTypeItems = this.allItems.filter(i => i.type === purchasedItem.type);
        for (const item of sameTypeItems) {
            if (this.isItemObsolete(item)) {
                this.itemContainers.get(item.id)?.disableInteractive();
                this.itemContainers.delete(item.id);
                const icon = this.itemIcons.get(item.id) ?? this.shelfPrices.get(item.id)?.getData('keptIcon');
                if (icon) {
                    this.tweens.killTweensOf(icon);
                    icon.setAngle(0);
                    if (this.enamel) this.markOwned(item, icon);
                    else icon.destroy();
                    this.itemIcons.delete(item.id);
                }
            }
        }

        // Show success
        this.showReceipt(true);
        this.destroyTooltip();

        // Reset
        this.selectedItem = null;
        this.purchasePanel.setVisible(false);
        this.coinTable.reset(this.gameState.getPlayer().coins);
        this.updatePaymentTotal();
        this.updateResourceDisplay();
        this.refreshPreparationUi();
        this.onPurchaseCompleted(purchasedItem);
        if (this.showGuides && (purchasedItem.type === 'weapon' || purchasedItem.type === 'shield')) {
            this.time.delayedCall(350, () => this.showShopGuides(purchasedItem.type === 'weapon' ? 'sword' : 'shield'));
        }
    }

    private returnAllCoins(): void {
        this.coinTable.refund();
        this.coinTable.demonstrate();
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

    // The title of the shelf can show item detail without obscuring its neighbours.
    private createTooltip(item: ItemDefinition): void {
        this.destroyTooltip();
        const header = this.headings.get(item.type)!;
        const power = item.type === 'weapon' ? item.damageMultiplier ?? item.attackBonus : item.blockPower ?? item.blockAttempts;
        header.setFontSize(22).setText(item.name + ' +' + (power ?? 1));
        header.setScale(Math.min(1, 176 / header.width));
    }

    private destroyTooltip(): void {
        this.headings.forEach(header => header.setFontSize(33).setText(header.getData('title')).setScale(1));
    }

    private clearFeedback(): void {
        this.feedback?.stop();
        this.feedback = undefined;
        this.sceneBuilder.get<Phaser.GameObjects.Container>('shopFeedback')!.setAlpha(1).removeAll(true);
    }

    /** Show the two amounts before refunding, or the item actually equipped. */
    private showReceipt(bought: boolean): void {
        this.clearFeedback();
        const item = this.selectedItem!;
        const reply = this.sceneBuilder.get<Phaser.GameObjects.Container>('shopFeedback')!;
        const box = this.sceneBuilder.getElementDef('shopFeedback')!;
        const plate = this.add.image(0, 0, this.enamel ? 'shop-art-sign' : 'km-plate');
        reply.add(plate.setScale(Math.min(box.width! / plate.width, box.height! / plate.height)));
        const mark = this.add.graphics();
        if (bought) {
            const art = this.add.image(-box.width! * .2, 0, item.spriteKey ?? '__DEFAULT', item.iconFrame);
            reply.add(art.setScale(Math.min(36 / art.width, 36 / art.height)));
            mark.setPosition(box.width! * .14, 0);
            mark.lineStyle(6, 0x9ff9ab).beginPath().moveTo(-14, 0).lineTo(-4, 10).lineTo(14, -11).strokePath();
        } else {
            const paid = this.getPaymentTotal(), dir = paid < item.price ? 1 : -1;
            const number = (x: number, value: number, color: string) => {
                const label = this.caption(x, 0, String(value), 24, reply.depth).setColor(color);
                return label.setScale(Math.min(1, box.width! * .27 / label.width));
            };
            reply.add([number(-box.width! * .22, paid, '#ffb9a1'), number(box.width! * .22, item.price, '#ffe599')]);
            mark.lineStyle(5, 0xffce81).beginPath().moveTo(9 * dir, -10).lineTo(-9 * dir, 0).lineTo(9 * dir, 10).strokePath();
        }
        reply.add(mark);
        this.feedback = this.tweens.add({
            targets: reply, alpha: 0, delay: 2100, duration: 380,
            onComplete: () => { reply.removeAll(true); this.feedback = undefined; },
        });
    }
}
