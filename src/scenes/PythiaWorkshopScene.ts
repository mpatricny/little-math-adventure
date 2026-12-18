import { canClaimDepthCrystal, canEnterUnderwater } from '../systems/UnderwaterProgressSystem';
import { residents, ritualAccess, RITUAL_MANA } from '../systems/puzzles/Pythia';
import { VisualGuide, hasSeenGuide } from '../ui/VisualGuide';
import Phaser from 'phaser';
import { GameStateManager } from '../systems/GameStateManager';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { ManaSystem } from '../systems/ManaSystem';
import { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { POTION_COPPER } from '../systems/MathoriaProgress';
import { CoopSwitchUI } from '../ui/CoopSwitchUI';

export interface PythiaWorkshopSceneOptions {
    key?: string;
    backSceneKey?: string;
    layoutSceneKey?: string;
    backgroundTexture?: string;
    persistChanges?: boolean;
    showGuides?: boolean;
}

/** Both towns share the atelier, lessons and portal controls. */
export class PythiaWorkshopScene extends Phaser.Scene {
    private gameState!: GameStateManager;
    private sceneBuilder!: SceneBuilder;
    private readonly backSceneKey: string;
    private readonly layoutSceneKey: string;
    private readonly backgroundTexture?: string;
    private readonly persistChanges: boolean;
    private readonly showGuides: boolean;

    private readonly POTION_COST = POTION_COPPER;

    constructor(options: PythiaWorkshopSceneOptions = {}) {
        const sceneKey = options.key ?? 'PythiaWorkshopScene';
        super({ key: sceneKey });
        this.backSceneKey = options.backSceneKey ?? 'TownScene';
        this.layoutSceneKey = options.layoutSceneKey ?? sceneKey;
        this.backgroundTexture = options.backgroundTexture;
        this.persistChanges = options.persistChanges ?? true;
        this.showGuides = options.showGuides ?? true;
    }

    create(): void {
        this.gameState = GameStateManager.getInstance();
        this.captureTransientState();
        this.sceneBuilder = new SceneBuilder(this);
        if (this.scene.key === 'PythiaWorkshopScene' || this.scene.key === 'SilverpondPythiaWorkshopMockScene') {
            void this.openWorkshop();
            return;
        }
        this.sceneBuilder.registerHandler('onBack', () => this.scene.start(this.backSceneKey));
        this.sceneBuilder.buildScene(this.layoutSceneKey);
        this.applyBackgroundTexture();
        const titleHost = this.sceneBuilder.get<Phaser.GameObjects.Container>('pythiaTitleHost');
        if (titleHost) this.add.text(titleHost.x, titleHost.y, 'PYTHIINA DÍLNA', {
            resolution: 2, fontFamily: 'Georgia', fontSize: '27px', color: '#f7dda5',
            stroke: '#241209', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(titleHost.depth);


        // Co-op: add player switch UI
        new CoopSwitchUI(this, 300, 640);

        this.createResourceDisplay();
        this.createPotionPanel();
    }

    private needsWelcome(): boolean {
        const player = this.gameState.getPlayer();
        return this.showGuides && !hasSeenGuide(player, 'pythia.intro.v1')
            && residents.some(site => ritualAccess(player, site).ready);
    }

    private welcome(done?: () => void, replay = false): void {
        new VisualGuide(this, this.sceneBuilder, [{
            id: 'pythia.intro.v1', title: 'RITUÁL',
            before: [{ texture: 'forge-ritual-gem' }, { texture: 'mana-icon', value: RITUAL_MANA }],
            after: [{ texture: 'slime-sheet', frame: 0, badge: '✓' }],
        }], replay ? 'replay' : this.persistChanges, done);
    }

    private async openWorkshop(): Promise<void> {
        const lifetime = new AbortController();
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => lifetime.abort());
        try {
            this.sceneBuilder.buildScene('PythiaAtelier');
            const host = this.sceneBuilder.get<Phaser.GameObjects.Container>('atelier')!;
            const background = this.add.image(host.x, host.y, 'PythiaWorkshopBG').setDepth(host.depth);
            background.setScale(Math.min(host.width / background.width, host.height / background.height));
            const { showAtelier } = await import('../ui/pythia/AtelierView');
            if (lifetime.signal.aborted) return;
            await showAtelier(this, this.sceneBuilder, lifetime, {
                town: () => this.scene.start(this.backSceneKey),
                heart: () => {
                    CoopSessionManager.getInstance().activatePlayerA();
                    const player = this.gameState.getPlayer();
                    if (canEnterUnderwater(player) && canClaimDepthCrystal(player)) {
                        this.scene.start('UnderwaterRoomScene', { roomId:'sp_lake_heart', entryId:'gate',
                            arriving:true, awakened:true });
                    } else this.scene.start(this.backSceneKey);
                },
                dive: () => {
                    CoopSessionManager.getInstance().activatePlayerA();
                    if (canEnterUnderwater(this.gameState.getPlayer()))
                        this.scene.start('UnderwaterRoomScene', { fromSurface:true });
                    else this.scene.start(this.backSceneKey);
                },
                ritualPetId: (this.sys.settings.data as { ritualPetId?: string })?.ritualPetId,
                replayRitual: this.showGuides ? done => this.welcome(done, true) : undefined,
                forge: ritualPetId => this.scene.start(this.scene.key === 'SilverpondPythiaWorkshopMockScene'
                    ? 'SilverpondCrystalForgeMockScene' : 'CrystalForgeScene', { ritualPetId }),
                switchPlayer: () => {
                    const coop = CoopSessionManager.getInstance();
                    if (!coop.isCoopActive()) return;
                    if (coop.getActivePlayer() === 'A') coop.activatePlayerB();
                    else coop.activatePlayerA();
                    this.scene.restart({});
                },
            }, this.needsWelcome() ? done => this.welcome(done) : undefined);
            if (!lifetime.signal.aborted) background.destroy();
        } catch (error) {
            if (lifetime.signal.aborted) return;
            console.error('[Pythia] Could not open workshop', error);
            this.scene.start(this.backSceneKey);
        }
    }

    private captureTransientState(): void {
        if (this.persistChanges) return;

        const player = this.gameState.getPlayer();
        const playerSnapshot = this.cloneState(player);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            Object.assign(player, this.cloneState(playerSnapshot));
        });
    }

    private cloneState<T>(state: T): T {
        return JSON.parse(JSON.stringify(state)) as T;
    }

    private applyBackgroundTexture(): void {
        if (!this.backgroundTexture) return;

        const background = this.sceneBuilder.get<Phaser.GameObjects.Image>('PythiaWorkshopBG');
        background?.setTexture(this.backgroundTexture);
    }

    private saveState(): void {
        if (this.persistChanges) {
            this.gameState.save();
        }
    }

    // ========== RESOURCE DISPLAY ==========

    private createResourceDisplay(): void {
        const player = this.gameState.getPlayer();
        const manaCount = ManaSystem.getMana(player);
        const coinsCount = ProgressionSystem.getTotalCoinValue(player.coins);

        const host = this.sceneBuilder.get('money mana');
        const entries = host?.getData('textObjects') as Map<string, {text: Phaser.GameObjects.Text}> | undefined;
        entries?.get('1770241846853-jfbnou0oe')?.text.setText(String(manaCount));
        entries?.get('1770241864666-yyygo6t26')?.text.setText(String(coinsCount));
    }

    private createPotionPanel(): void {
        const player = this.gameState.getPlayer();

        // Get button from scene builder
        const greenButton = this.sceneBuilder.get('Green_button') as Phaser.GameObjects.Container | undefined;

        const btnX = greenButton?.x ?? 248;
        const btnY = greenButton?.y ?? 244;

        // Check if player already has potion
        const hasPotion = player.potions > 0;
        const canAfford = ProgressionSystem.getTotalCoinValue(player.coins) >= this.POTION_COST;

        if (hasPotion) {
            // Hide button and show green checkmark instead
            greenButton?.setVisible(false);
            this.add.text(btnX, btnY, '✓', {
                resolution: 2, fontSize: '48px',
                color: '#44ff44',
                fontStyle: 'bold'
            }).setOrigin(0.5).setDepth(greenButton?.depth ?? 20);
        } else if (greenButton) {
            // Set button text via textObjects (text area ID from Green_button template)
            const textObjects = greenButton.getData('textObjects') as Map<string, { text: Phaser.GameObjects.Text }> | undefined;
            const btnTextInfo = textObjects?.get('1768922299962-lij5d6x4j');
            btnTextInfo?.text.setText(`KOUPIT (${this.POTION_COST})`);

            if (canAfford) {
                this.sceneBuilder.bindClick('Green_button', () => this.buyPotion());
            } else {
                // Grey out button if can't afford
                const layerObjects = greenButton.getData('layerObjects') as Map<string, Phaser.GameObjects.Image> | undefined;
                layerObjects?.forEach(layer => layer.setTint(0x888888));
                btnTextInfo?.text.setColor('#888888');
            }
        }
    }

    private buyPotion(): void {
        const player = this.gameState.getPlayer();
        if (player.potions < 1 && ProgressionSystem.buyPotion(player, this.POTION_COST)) {
            this.saveState();
            this.scene.restart({});
        }
    }

}
