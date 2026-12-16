import Phaser from 'phaser';
import { COPPER_COIN_FRAME, COPPER_COIN_TEXTURE } from '../ui/CoinArt';
import { GameStateManager } from '../systems/GameStateManager';
import { JourneySystem, JourneyConfig } from '../systems/JourneySystem';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { LocalizationService } from '../systems/LocalizationService';
import { SceneBuilder } from '../systems/SceneBuilder';
import { resolveForestRoomSceneKey } from '../systems/ForestRoomRouting';

/**
 * ForestAdventureStartScene - Entry point to Verdant Forest journey
 *
 * Uses SceneBuilder to render scene editor layout:
 * - Scroll title with forest name
 * - Black frame with requirements + stats
 * - Arrow to start journey
 * - Diamond banner with ready/warning message
 * - Back button to town
 */

const LOW_LEVEL_THRESHOLD = 5;

// Template text area IDs
const SCROLL_TITLE_TEXT_ID = '1769081033683-hsgpfw758';

export class ForestAdventureStartScene extends Phaser.Scene {
    private gameState = GameStateManager.getInstance();
    private journeySystem = JourneySystem.getInstance();
    private localization = LocalizationService.getInstance();
    private sceneBuilder!: SceneBuilder;
    private journeyConfig: JourneyConfig | null = null;
    private debugMode = false;

    constructor() {
        super({ key: 'ForestAdventureStartScene' });
    }

    private t(key: string, ...params: any[]): string {
        return this.localization.t(key, ...params);
    }

    init(data: { debugMode?: boolean }) {
        this.debugMode = data.debugMode ?? false;
        const coop = CoopSessionManager.getInstance();
        if (coop.isCoopActive()) coop.activatePlayerA();
    }

    preload(): void {
        if (!this.cache.json.has('forestJourney')) {
            this.load.json('forestJourney', 'assets/data/forest-journey.json');
        }
        if (!this.cache.json.has('forestRooms')) {
            this.load.json('forestRooms', 'assets/data/forest-rooms.json');
        }
    }

    create(): void {
        // Get journey config
        const data = this.cache.json.get('forestJourney');
        this.journeyConfig = data?.journey ?? null;

        if (!this.journeyConfig) {
            console.error('Failed to load forest journey config');
            this.scene.start('TownScene');
            return;
        }

        // Returning from town is a continuation, not a new paid expedition.
        if (this.resumeTownVisit()) return;

        // Build all scene editor elements (background, frame, scroll, arrow, banner, back button)
        this.sceneBuilder = new SceneBuilder(this);
        this.sceneBuilder.buildScene();

        // Set scroll title text
        this.setupScrollTitle();

        // A new journey needs the same route as the village, plus supplies.
        const check = this.journeySystem.canStartJourney(this.journeyConfig);
        const canStart = check.canStart || this.debugMode;

        // Render requirements + stats inside the black frame
        this.createFrameContent(canStart);

        // Setup diamond banner message (warning or ready)
        if (canStart) {
            this.createLevelWarningOrReady();
        } else {
            this.createBlockedMessage(this.t(check.reason === 'rituals' ? 'forest_gate.req_rituals' : 'forest_gate.missing_supplies'));
        }

        // Setup arrow click (start journey)
        if (canStart) {
            this.sceneBuilder.bindClick('Arrow-forest', () => this.startJourney());
        } else {
            // Dim the arrow when requirements not met
            const arrow = this.sceneBuilder.get('Arrow-forest');
            if (arrow) (arrow as Phaser.GameObjects.Container).setAlpha(0.3);
        }

        // Setup back button click
        this.sceneBuilder.bindClick('Back button', () => this.scene.start('TownScene'));

        // Debug indicator
        if (this.debugMode) {
            this.add.text(640, 680, this.t('forest_gate.debug_mode'), {
                resolution: 2, fontSize: '20px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffff00',
                fontStyle: 'italic'
            }).setOrigin(0.5);
        }
    }

    private setupScrollTitle(): void {
        const scrollContainer = this.sceneBuilder.get<Phaser.GameObjects.Container>('Scroll title (Copy)');
        if (!scrollContainer) return;

        const textObjects = scrollContainer.getData('textObjects') as Map<string, { text: Phaser.GameObjects.Text }> | undefined;
        if (textObjects) {
            const titleText = textObjects.get(SCROLL_TITLE_TEXT_ID);
            if (titleText) {
                titleText.text.setText(this.t('forest_gate.forest_name'));
            }
        }
    }

    /** The two rows use the same counters as the map and the workshop.
     * Each editor host occupies its own band inside the frame's safe inset. */
    private createFrameContent(allMet: boolean): void {
        const player = this.gameState.getPlayer();
        const route = this.journeySystem.getForestRoute();
        const balance = ProgressionSystem.getTotalCoinValue(player.coins);
        const price = this.journeyConfig!.requirements.supplyCost;
        const host = (id: string) => this.sceneBuilder.get<Phaser.GameObjects.Container>(id)!;
        const centered = (id: string, value: string, size: number, color: string) => {
            const row = host(id);
            this.add.text(row.x, row.y, value, {
                resolution: 2, fontSize: size + 'px', fontFamily: 'Georgia, serif', color, fontStyle: 'bold',
            }).setOrigin(0.5).setDepth(row.depth);
        };

        centered('forestTripTitle', this.t('forest_gate.requirements_title'), 31, '#a8e6cf');
        const requirements = [
            {
                id: 'forestTripRoute',
                label: this.t(route.legacy ? 'forest_gate.req_legacy' : 'forest_gate.req_rituals'),
                met: route.open || this.debugMode,
                current: route.legacy ? '🌲' : route.count + ' / ' + route.total,
            },
            {
                id: 'forestTripSupplies',
                label: this.t('forest_gate.req_supply_cost'),
                met: balance >= price || this.debugMode,
                current: balance + ' / ' + price,
            },
        ];

        for (const {id, label, met, current} of requirements) {
            const row = host(id);
            const width = this.sceneBuilder.getElementDef(id)!.width!;
            const left = row.x - width / 2;
            const color = met ? '#a8f4ad' : '#ff9e92';
            const style = { resolution: 2, fontSize: '26px', fontFamily: 'Arial, sans-serif', color, fontStyle: 'bold' };
            this.add.text(left, row.y, met ? '✓' : '✕', style).setOrigin(0, 0.5).setDepth(row.depth);
            if (id === 'forestTripSupplies') {
                const coin = this.add.image(left + 62, row.y, COPPER_COIN_TEXTURE, COPPER_COIN_FRAME).setDepth(row.depth);
                coin.setScale(Math.min(45 / coin.width, 45 / coin.height));
            } else {
                this.add.text(left + 62, row.y, '🕸', { ...style, fontSize: '36px' }).setOrigin(0.5).setDepth(row.depth);
            }
            this.add.text(left + 99, row.y, label, style).setOrigin(0, 0.5).setDepth(row.depth);
            this.add.text(left + width, row.y, current, style).setOrigin(1, 0.5).setDepth(row.depth);
        }

        centered('forestTripStats', this.t('forest_gate.stats_line', player.hp, player.maxHp, player.attack), 24, '#ffffff');
        if (!allMet) centered('forestTripHint', this.t('forest_gate.blocked_come_back'), 20, '#edddb8');
    }

    /**
     * Show warning or ready message on the diamond banner.
     */
    private createLevelWarningOrReady(): void {
        const player = this.gameState.getPlayer();
        const banner = this.sceneBuilder.get<Phaser.GameObjects.Image>('crystal-banner');
        const bannerX = banner?.x ?? 1024;
        const bannerY = banner?.y ?? 252;

        if (player.level < LOW_LEVEL_THRESHOLD) {
            this.add.text(bannerX, bannerY, this.t('forest_gate.warning_low_level', player.level), {
                resolution: 2, fontSize: '20px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffcc44',
                fontStyle: 'bold',
                stroke: '#000000',
                strokeThickness: 3,
                wordWrap: { width: 200 },
                align: 'center'
            }).setOrigin(0.5).setDepth(10);
        } else {
            this.add.text(bannerX, bannerY, this.t('forest_gate.ready_message'), {
                resolution: 2, fontSize: '20px',
                fontFamily: 'Arial, sans-serif',
                color: '#88ff88',
                fontStyle: 'bold',
                wordWrap: { width: 200 },
                align: 'center'
            }).setOrigin(0.5).setDepth(10);
        }
    }

    private createBlockedMessage(reason: string): void {
        const banner = this.sceneBuilder.get<Phaser.GameObjects.Image>('crystal-banner');
        const bannerX = banner?.x ?? 1024;
        const bannerY = banner?.y ?? 252;

        this.add.text(bannerX, bannerY, this.t('forest_gate.blocked_reason', reason), {
            resolution: 2, fontSize: '20px',
            fontFamily: 'Arial, sans-serif',
            color: '#ff8888',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
            wordWrap: { width: 200 },
            align: 'center'
        }).setOrigin(0.5).setDepth(10);
    }

    private startJourney(): void {
        if (!this.journeyConfig) return;
        if (this.resumeTownVisit()) return;

        if (!this.debugMode && !this.journeySystem.canStartJourney(this.journeyConfig).canStart) return;
        const roomsData = this.cache.json.get('forestRooms');

        if (roomsData && roomsData.startRoom) {
            const success = this.journeySystem.startRoomJourney(
                this.journeyConfig.id,
                roomsData.startRoom,
                this.debugMode
            );

            if (success) {
                if (!this.debugMode) {
                    this.deductSupplyCost();
                }
                this.scene.start(
                    resolveForestRoomSceneKey(roomsData, roomsData.startRoom),
                    { roomId: roomsData.startRoom },
                );
            } else {
                console.error('Failed to start room journey');
            }
        } else {
            const success = this.journeySystem.startJourney(this.journeyConfig, this.debugMode);

            if (success) {
                this.scene.start('ForestMapScene');
            } else {
                console.error('Failed to start journey');
            }
        }
    }

    private resumeTownVisit(): boolean {
        if (!this.journeyConfig) return false;
        const roomId = this.journeySystem.getTownReturnWaypoint(this.journeyConfig.id);
        const roomsData = this.cache.json.get('forestRooms');
        if (!roomId || !roomsData?.rooms?.[roomId]?.isWaypoint) return false;
        if (!this.journeySystem.resumeRoomJourneyFromTown(this.journeyConfig.id)) return false;
        this.scene.start(resolveForestRoomSceneKey(roomsData, roomId), { roomId });
        return true;
    }

    private deductSupplyCost(): void {
        const cost = this.journeyConfig!.requirements.supplyCost;
        const coop = CoopSessionManager.getInstance();

        if (coop.isCoopActive()) {
            // Co-op: deduct from both players
            coop.forBothPlayers(() => {
                const p = this.gameState.getPlayer();
                ProgressionSystem.spendCoins(p, cost);
            });
            coop.activatePlayerA();
        } else {
            const player = this.gameState.getPlayer();
            ProgressionSystem.spendCoins(player, cost);
            this.gameState.save();
        }
    }
}
