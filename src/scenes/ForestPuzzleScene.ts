import { ForestAltar } from '../ui/ForestAltar';
import { SceneBuilder } from '../systems/SceneBuilder';
import { forestOffering, restoreForestOffering } from '../systems/puzzles/ForestOffering';
import { sfx, voice } from '../audio/AudioDirector';
import { acquirePuzzle, recordPuzzleAnswer } from '../systems/puzzles/PuzzleService';
import { showScenePuzzle, hidePuzzle } from '../telemetry/PuzzleTracking';
import { sequencePuzzle, balancePuzzle, truthPuzzle } from '../systems/puzzles/PuzzleCatalog';
import type { PuzzleFamily, PuzzleInstance, PuzzleProfile, SumPuzzle } from '../types/puzzles';
import Phaser from 'phaser';
import { JourneySystem } from '../systems/JourneySystem';
import { GameStateManager } from '../systems/GameStateManager';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { preloadForestRooms, resolveForestRoomSceneKey } from '../systems/ForestRoomRouting';

/**
 * Scene initialization data
 */
interface SceneData {
    puzzleId: string;
    objectId?: string;
    returnScene?: string;
    returnData?: {
        roomId?: string;
        solvedObjectId?: string;
    };
}

/**
 * Puzzle template interfaces
 */
interface NumberBridgeTemplate {
    sequence: (number | null)[];
    pattern: string;
    answers: number[];
    options: number[];
}

interface BalanceScaleTemplate {
    left: string;
    right: string;
    answer: number;
    options: number[];
}

interface PathChoiceTemplate {
    paths: { equation: string; correct: boolean }[];
}

interface PuzzleConfig {
    id: string;
    name: string;
    nameCs: string;
    type: string;
    difficulty: string;
    timeLimit: number;
    failDamage?: number;
    successBonus?: {
        gold?: number;
        bossAtkReduction?: number;
        healPercent?: number;
        potionRefill?: boolean;
    };
    failPenalty?: { extraBattle?: string };
    optional?: boolean;
}

/**
 * ForestPuzzleScene - Math puzzle mini-games during forest journey
 * 
 * Puzzle types:
 * - Number Bridge: Complete the sequence
 * - Balance Scale: Balance the equation
 * - Path Choice: Choose correct equation
 * - Crystal Offering: Three gems in the forest altar
 */
export class ForestPuzzleScene extends Phaser.Scene {
    private journeySystem = JourneySystem.getInstance();
    private gameState = GameStateManager.getInstance();
    private puzzleId: string = '';
    private _objectId: string = '';  // Stored for potential future use
    private returnScene: string = 'ForestMapScene';
    private returnData: SceneData['returnData'] = {};
    private puzzleConfig: PuzzleConfig | null = null;
    private currentTemplate: unknown = null;
    private puzzleInstance!: PuzzleInstance;
    private ending = false;

    // UI elements
    private timerText!: Phaser.GameObjects.Text;
    private timerEvent!: Phaser.Time.TimerEvent;
    private timeRemaining: number = 60;

    // Puzzle state
    private selectedAnswers: number[] = [];
    private requiredAnswers: number[] = [];
    private answerSlots: Phaser.GameObjects.Container[] = [];
    private optionButtons: Phaser.GameObjects.Container[] = [];

    private altar?: ForestAltar;
    private sceneBuilder?: SceneBuilder;

    constructor() {
        super({ key: 'ForestPuzzleScene' });
    }

    init(data: SceneData) {
        this.puzzleId = data.puzzleId;
        this._objectId = data.objectId || '';
        this.returnScene = data.returnScene || 'ForestMapScene';
        this.returnData = data.returnData || {};
        this.ending = false;
        this.answerSlots = []; this.optionButtons = []; this.altar = undefined; this.sceneBuilder = undefined;
        this.selectedAnswers = [];
        this.requiredAnswers = [];
    }

    preload(): void {
        if (this.returnScene === 'ForestRoomScene') preloadForestRooms(this);
        if (!this.cache.json.has('forestPuzzles')) {
            this.load.json('forestPuzzles', 'assets/data/forest-puzzles.json');
        }
    }

    create(): void {
        // Load puzzle config
        const puzzlesData = this.cache.json.get('forestPuzzles');
        this.puzzleConfig = puzzlesData?.puzzles?.[this.puzzleId] ?? null;

        if (!this.puzzleConfig) {
            console.error('Puzzle not found:', this.puzzleId);
            this.returnToMap(false);
            return;
        }

        const generators: Record<string, { family: PuzzleFamily; draw: (p: PuzzleProfile) => unknown }> = {
            sequence: { family: 'sequence', draw: sequencePuzzle }, equation: { family: 'balance', draw: balancePuzzle },
            multiple_choice: { family: 'true_equation', draw: truthPuzzle },
        };
        const key = `${this.returnData?.roomId ?? 'map'}:${this._objectId || this.puzzleId}`;
        const store = this.journeySystem.getPuzzleStore();
        if (this.puzzleConfig.type === 'sum_to_target') {
            const offering = restoreForestOffering(acquirePuzzle(store, key, 'sum_selection', forestOffering));
            this.puzzleInstance = offering;
            showScenePuzzle(this, offering);
            this.currentTemplate = offering.payload;
            this.renderOffering(offering);
            this.startTimer();
            return;
        }
        const generator = generators[this.puzzleConfig.type];
        if (!generator) throw new Error(`Unknown puzzle type: ${this.puzzleConfig.type}`);
        this.puzzleInstance = acquirePuzzle(store, key, generator.family, generator.draw);
        showScenePuzzle(this, this.puzzleInstance);
        this.currentTemplate = this.puzzleInstance.payload;

        // Background
        if (this.textures.exists('bg-forest')) {
            this.add.image(640, 360, 'bg-forest');
        } else {
            this.add.rectangle(640, 360, 1280, 720, 0x2a4a3a);
        }

        // Render puzzle based on type
        switch (this.puzzleConfig.type) {
            case 'sequence':
                this.renderNumberBridge();
                break;
            case 'equation':
                this.renderBalanceScale();
                break;
            case 'multiple_choice':
                this.renderPathChoice();
                break;
            default:
                this.renderGenericPuzzle();
        }

        if (this.puzzleConfig.type === 'sequence' || this.puzzleConfig.type === 'equation') {
            for (const value of (this.puzzleInstance.state.answers as number[] ?? [])) {
                const button = this.optionButtons.find(option => option.getData('value') === value && !option.getData('used'));
                if (button) this.selectOption(button, value);
            }
        }
        this.startTimer();

        // Title
        this.add.text(640, 40, this.puzzleConfig.nameCs || this.puzzleConfig.name, {
            fontSize: '32px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 4
        }).setOrigin(0.5);
    }

    /**
     * Number Bridge - Complete the sequence by filling gaps
     */
    private renderNumberBridge(): void {
        this.time.delayedCall(300, () => voice(this, 'vo.bridge.intro', true));
        const template = this.currentTemplate as NumberBridgeTemplate;
        this.requiredAnswers = [...template.answers];

        // Stone stepping positions
        const startX = 250;
        const stoneY = 500;
        const stoneSpacing = 130;
        const stoneWidth = 100;
        const stoneHeight = 80;

        // Track which slots need answers
        let answerSlotIndex = 0;

        // Render sequence stones
        template.sequence.forEach((value, index) => {
            const x = startX + index * stoneSpacing;
            
            // Stone base
            this.add.rectangle(x, stoneY, stoneWidth, stoneHeight, 0x8B7355)
                .setStrokeStyle(4, 0x5D4E37);
            
            // Add rounded look
            this.add.ellipse(x, stoneY - 30, stoneWidth - 10, 20, 0x9D8B7A);

            if (value === null) {
                // Empty slot - needs answer
                const slotContainer = this.add.container(x, stoneY);
                
                const slotBg = this.add.rectangle(0, 0, 60, 60, 0x444444, 0.8)
                    .setStrokeStyle(3, 0x88ccff);
                
                const questionMark = this.add.text(0, 0, '?', {
                    fontSize: '36px',
                    fontFamily: 'Arial, sans-serif',
                    color: '#88ccff',
                    fontStyle: 'bold'
                }).setOrigin(0.5);

                slotContainer.add([slotBg, questionMark]);
                slotContainer.setData('slotIndex', answerSlotIndex);
                slotContainer.setData('filled', false);
                this.answerSlots.push(slotContainer);
                answerSlotIndex++;
            } else {
                // Show number
                this.add.text(x, stoneY, value.toString(), {
                    fontSize: '32px',
                    fontFamily: 'Arial, sans-serif',
                    color: '#ffffff',
                    fontStyle: 'bold',
                    stroke: '#333333',
                    strokeThickness: 3
                }).setOrigin(0.5);
            }
        });

        // Render floating answer options
        const optionsY = 200;
        const optionSpacing = 120;
        const optionsStartX = 640 - ((template.options.length - 1) * optionSpacing) / 2;

        template.options.forEach((option, index) => {
            const x = optionsStartX + index * optionSpacing;
            this.createOptionButton(x, optionsY, option);
        });

        // Instructions
        this.add.text(640, 650, `Doplň řadu: každý krok ${template.pattern}.`, {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaddaa',
            fontStyle: 'italic'
        }).setOrigin(0.5);
    }

    /**
     * Balance Scale - Find the missing value to balance
     */
    private renderBalanceScale(): void {
        this.time.delayedCall(300, () => voice(this, 'vo.forest.balance', true));
        const template = this.currentTemplate as BalanceScaleTemplate;
        this.requiredAnswers = [template.answer];

        // Scale visual
        const scaleX = 640;
        const scaleY = 400;

        // Scale post
        this.add.rectangle(scaleX, scaleY + 100, 20, 200, 0x8B4513);
        
        // Scale beam
        this.add.rectangle(scaleX, scaleY - 50, 400, 15, 0x8B4513);

        // Left pan
        this.add.ellipse(scaleX - 150, scaleY, 120, 40, 0xA0522D);
        this.add.text(scaleX - 150, scaleY - 30, template.left.replace('?', '___'), {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Right pan
        this.add.ellipse(scaleX + 150, scaleY, 120, 40, 0xA0522D);
        this.add.text(scaleX + 150, scaleY - 30, template.right, {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Answer slot
        const slotContainer = this.add.container(scaleX - 150, scaleY + 50);
        const slotBg = this.add.rectangle(0, 0, 70, 60, 0x444444, 0.8)
            .setStrokeStyle(3, 0x88ccff);
        const questionMark = this.add.text(0, 0, '?', {
            fontSize: '36px',
            fontFamily: 'Arial, sans-serif',
            color: '#88ccff'
        }).setOrigin(0.5);
        slotContainer.add([slotBg, questionMark]);
        slotContainer.setData('slotIndex', 0);
        slotContainer.setData('filled', false);
        this.answerSlots.push(slotContainer);

        // Options
        const optionsY = 600;
        const optionSpacing = 100;
        const optionsStartX = 640 - ((template.options.length - 1) * optionSpacing) / 2;

        template.options.forEach((option, index) => {
            const x = optionsStartX + index * optionSpacing;
            this.createOptionButton(x, optionsY, option);
        });

        // Instructions
        this.add.text(640, 150, 'Vyrovnej váhy! Jaké číslo chybí?', {
            fontSize: '26px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaddaa'
        }).setOrigin(0.5);
    }

    /**
     * Path Choice - Select the correct equation
     */
    private renderPathChoice(): void {
        this.time.delayedCall(300, () => voice(this, 'vo.forest.path', true));
        const template = this.currentTemplate as PathChoiceTemplate;
        
        // Find correct answer index
        const correctIndex = template.paths.findIndex(p => p.correct);
        this.requiredAnswers = [correctIndex];

        // Render paths
        const pathY = 400;
        const pathSpacing = 300;
        const pathsStartX = 640 - ((template.paths.length - 1) * pathSpacing) / 2;

        template.paths.forEach((path, index) => {
            const x = pathsStartX + index * pathSpacing;
            
            // Path visual (tree/sign)
            this.add.rectangle(x, pathY, 200, 100, 0x4a6a4a)
                .setStrokeStyle(3, 0x2a4a2a);
            
            // Equation text
            const btn = this.add.container(x, pathY);
            const bg = this.add.rectangle(0, 0, 180, 80, 0x335533)
                .setStrokeStyle(2, 0x557755);
            const text = this.add.text(0, 0, path.equation, {
                fontSize: '24px',
                fontFamily: 'Arial, sans-serif',
                color: '#ffffff',
                fontStyle: 'bold'
            }).setOrigin(0.5);

            btn.add([bg, text]);
            btn.setSize(180, 80);
            btn.setInteractive({ useHandCursor: true });
            btn.setData('value', index);

            btn.on('pointerover', () => bg.setFillStyle(0x447744));
            btn.on('pointerout', () => bg.setFillStyle(0x335533));
            btn.on('pointerdown', () => this.selectPathOption(index, path.correct));

            this.optionButtons.push(btn);
        });

        // Instructions
        this.add.text(640, 200, 'Vyber cestu se SPRÁVNOU rovnicí!', {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#aaddaa',
            fontStyle: 'bold'
        }).setOrigin(0.5);
    }

    /** The legacy map keeps its countdown but shares the same tactile altar and correction flow. */
    private renderOffering(puzzle: PuzzleInstance<SumPuzzle>): void {
        const layout = this.sceneBuilder = new SceneBuilder(this);
        layout.buildScene('GuardianLairScene');
        voice(this, 'vo.forest.offering', true);
        this.altar = new ForestAltar(this, layout, puzzle, 'items', correct => {
            if (this.ending) return;
            if (!correct) {
                recordPuzzleAnswer(puzzle, false);
                sfx(this, 'math.retry');
                return;
            }
            this.puzzleSuccess();
        });
        this.optionButtons = this.altar.crystals.map(c => c.root);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.altar = undefined; });
    }

    /**
     * Generic puzzle fallback
     */
    private renderGenericPuzzle(): void {
        this.add.text(640, 360, 'Puzzle type not implemented yet', {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff'
        }).setOrigin(0.5);

        // Skip button
        const skipBtn = this.add.text(640, 500, '[Skip]', {
            fontSize: '20px',
            color: '#aaaaaa'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        skipBtn.on('pointerdown', () => this.returnToMap(true));
    }

    /**
     * Create a clickable answer option button
     */
    private createOptionButton(x: number, y: number, value: number): void {
        const btn = this.add.container(x, y);

        // Glowing stone effect
        const glow = this.add.circle(0, 0, 45, 0x88ccff, 0.3);
        const stone = this.add.circle(0, 0, 40, 0x6a8a6a)
            .setStrokeStyle(3, 0x8aaa8a);
        const text = this.add.text(0, 0, value.toString(), {
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        btn.add([glow, stone, text]);
        btn.setSize(90, 90);
        btn.setInteractive({ useHandCursor: true });
        btn.setData('value', value);
        btn.setData('used', false);

        // Hover effects
        btn.on('pointerover', () => {
            if (!btn.getData('used')) {
                stone.setFillStyle(0x8aaa8a);
                glow.setAlpha(0.6);
            }
        });

        btn.on('pointerout', () => {
            if (!btn.getData('used')) {
                stone.setFillStyle(0x6a8a6a);
                glow.setAlpha(0.3);
            }
        });

        btn.on('pointerdown', () => {
            if (!btn.getData('used')) {
                this.selectOption(btn, value);
            }
        });

        this.optionButtons.push(btn);
    }

    /**
     * Handle option selection for sequence/equation puzzles
     */
    private selectOption(btn: Phaser.GameObjects.Container, value: number): void {
        // Find first empty slot
        const emptySlot = this.answerSlots.find(slot => !slot.getData('filled'));
        if (!emptySlot) return;

        // Mark button as used
        btn.setData('used', true);
        btn.setAlpha(0.5);

        // Fill the slot
        emptySlot.setData('filled', true);
        emptySlot.setData('value', value);
        
        // Update slot visual
        emptySlot.removeAll(true);
        const newText = this.add.text(0, 0, value.toString(), {
            fontSize: '32px',
            fontFamily: 'Arial, sans-serif',
            color: '#44ff44',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        emptySlot.add(newText);

        // Add to selected answers
        this.selectedAnswers.push(value);
        this.puzzleInstance.state.answers = [...this.selectedAnswers];

        // Check if all slots filled
        if (this.selectedAnswers.length >= this.requiredAnswers.length) {
            this.checkAnswer();
        }
    }

    /**
     * Handle path selection
     */
    private selectPathOption(_index: number, isCorrect: boolean): void {
        // Disable all buttons
        this.optionButtons.forEach(btn => btn.disableInteractive());

        if (isCorrect) {
            this.puzzleSuccess();
        } else {
            this.puzzleFail();
        }
    }

    /**
     * Check if answer is correct
     */
    private checkAnswer(): void {
        // Compare selected answers with required
        const isCorrect = this.requiredAnswers.every((answer, index) => 
            this.selectedAnswers[index] === answer
        );

        if (isCorrect) {
            this.puzzleSuccess();
        } else {
            this.puzzleFail();
        }
    }

    /**
     * Handle puzzle success
     */
    private puzzleSuccess(): void {
        if (this.ending) return; this.ending = true;
        recordPuzzleAnswer(this.puzzleInstance, true);
        sfx(this, 'puzzle.solved');
        this.timerEvent?.remove();

        if (this.altar && this.sceneBuilder) {
            const seal = this.sceneBuilder.get<Phaser.GameObjects.Container>('altarSealHost')!;
            this.applyBonusRewards();
            this.time.delayedCall(800, () => this.altar?.release(seal.x, seal.y));
            this.time.delayedCall(1700, () => this.returnToRoom(true));
            return;
        }

        // Success animation
        const successText = this.add.text(640, 360, '✓ SPRÁVNĚ!', {
            fontSize: '64px',
            fontFamily: 'Arial, sans-serif',
            color: '#44ff44',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5).setAlpha(0);

        this.tweens.add({
            targets: successText,
            alpha: 1,
            scale: { from: 0.5, to: 1 },
            duration: 500,
            ease: 'Back.easeOut',
            onComplete: () => {
                this.applyBonusRewards();
                this.time.delayedCall(1500, () => {
                    this.returnToRoom(true);
                });
            }
        });
    }

    private applyBonusRewards(): void {
        const bonus = this.puzzleConfig?.successBonus;
        if (bonus) {
            // Gold reward
            if (bonus.gold) {
                this.journeySystem.addRewards(0, bonus.gold);
            }

            // Heal percentage reward
            if (bonus.healPercent) {
                this.journeySystem.applyHeal(bonus.healPercent);
                if (!this.altar) this.showBonusText(`+${bonus.healPercent}% HP`, '#44ff44', 640, 420);
            }

            // Potion refill reward (player can have max 1 potion)
            if (bonus.potionRefill) {
                const coop = CoopSessionManager.getInstance();
                if (coop.isCoopActive()) {
                    coop.forBothPlayers(() => {
                        const p = this.gameState.getPlayer();
                        if (p.potions === 0) p.potions = 1;
                    });
                    coop.activatePlayerA();
                } else {
                    const player = this.gameState.getPlayer();
                    if (player.potions === 0) {
                        player.potions = 1;
                        this.gameState.save();
                    }
                }
                if (!this.altar) this.showBonusText('+1 🧪 Lektvar', '#88aaff', 640, 460);
            }
        }
    }

    /**
     * Show bonus text animation
     */
    private showBonusText(text: string, color: string, x: number, y: number): void {
        const bonusText = this.add.text(x, y, text, {
            fontSize: '24px',
            fontFamily: 'Arial, sans-serif',
            color: color,
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3
        }).setOrigin(0.5);

        this.tweens.add({
            targets: bonusText,
            y: y - 30,
            alpha: 0,
            duration: 1500,
            delay: 500
        });
    }

    /**
     * Handle puzzle failure
     */
    private puzzleFail(): void {
        if (this.ending) return; this.ending = true;
        recordPuzzleAnswer(this.puzzleInstance, false);
        hidePuzzle(this.puzzleInstance);
        sfx(this, 'math.retry');
        this.puzzleInstance.state = {};
        this.timerEvent?.remove();

        if (this.altar) {
            this.altar.expire();
            this.time.delayedCall(750, () => this.returnToRoom(false));
            return;
        }

        // Fail animation
        const failText = this.add.text(640, 360, '✗ ŠPATNĚ!', {
            fontSize: '64px',
            fontFamily: 'Arial, sans-serif',
            color: '#ff4444',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 6
        }).setOrigin(0.5).setAlpha(0);

        this.tweens.add({
            targets: failText,
            alpha: 1,
            scale: { from: 0.5, to: 1 },
            duration: 500,
            ease: 'Back.easeOut',
            onComplete: () => {
                // Apply damage
                if (this.puzzleConfig?.failDamage) {
                    this.journeySystem.applyDamage(this.puzzleConfig.failDamage);
                }

                this.time.delayedCall(1000, () => {
                    this.returnToRoom(false); // Don't mark as solved, but return
                });
            }
        });
    }

    private startTimer(): void {
        this.timeRemaining = this.puzzleInstance.state.timeRemaining as number ?? this.puzzleConfig!.timeLimit;
        this.events.once('shutdown', () => {
            if (!this.ending) this.puzzleInstance.state.timeRemaining = this.timeRemaining;
        });
        const host = this.sceneBuilder?.get<Phaser.GameObjects.Container>('ritualTimerHost');
        this.timerText = this.add.text(host?.x ?? 1200, host?.y ?? 50, `⏱️ ${this.timeRemaining}s`, {
            resolution: 2,
            fontSize: '28px',
            fontFamily: 'Arial, sans-serif',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(1, 0.5).setDepth(host?.depth ?? 0);

        this.timerEvent = this.time.addEvent({
            delay: 1000,
            callback: () => {
                this.timeRemaining--;
                this.timerText.setText(`⏱️ ${this.timeRemaining}s`);

                if (this.timeRemaining <= 10) {
                    this.timerText.setColor('#ff6666');
                }

                if (this.timeRemaining <= 0) {
                    this.puzzleFail();
                }
            },
            repeat: this.timeRemaining - 1
        });
    }

    /**
     * Return to the appropriate scene (ForestRoomScene for room-based, ForestMapScene for stage-based)
     */
    private returnToRoom(solved: boolean): void {
        // For room-based journeys, return to ForestRoomScene with puzzle result
        if (this.returnScene === 'ForestRoomScene') {
            const roomId = this.returnData?.roomId;
            const forestRooms = this.cache.json.get('forestRooms');
            const sceneKey = roomId
                ? resolveForestRoomSceneKey(forestRooms, roomId)
                : 'ForestRoomScene';
            this.scene.start(sceneKey, {
                roomId,
                puzzleSolved: solved,
                solvedObjectId: solved ? this.returnData?.solvedObjectId : undefined
            });
        } else {
            // Legacy: stage-based journey flow
            if (solved) {
                this.journeySystem.advanceEncounter();
            }
            this.scene.start('ForestMapScene');
        }
    }

    /**
     * Return to forest map (legacy compatibility)
     */
    private returnToMap(advance: boolean): void {
        this.returnToRoom(advance);
    }
}
