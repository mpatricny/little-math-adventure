import type { CharacterDraft } from '../appearance/CharacterDraft';
import { mountWardrobe } from '../appearance/Wardrobe';
import Phaser from 'phaser';
import { SceneBuilder } from '../systems/SceneBuilder';
import { CharacterType, BandId } from '../types';

interface CharacterSelectData extends Partial<CharacterDraft> {
    slotIndex?: number;
    /** Name, then appearance. Neither step creates a save before the band is confirmed. */
    selectedBand?: BandId;
}

/**
 * New Character Select Scene - Uses UI templates from scene editor
 * Displays character options in themed frames with animated previews
 */
export class CharacterSelectNewScene extends Phaser.Scene {
    private sceneBuilder!: SceneBuilder;
    private selectedCharacter: CharacterType = 'girl_knight';
    private targetSlotIndex: number = 0;
    private characterName: string = 'Hrdina';
    private selectedBand?: BandId;
    private heroLook?: CharacterDraft['heroLook'];
    private closeWardrobe?: () => void;
    private leaving = false;

    private nameInputElement: Phaser.GameObjects.DOMElement | null = null;

    constructor() {
        super({ key: 'CharacterSelectNewScene' });
    }

    init(data: CharacterSelectData): void {
        this.targetSlotIndex = data.slotIndex ?? 0;
        this.characterName = data.characterName ?? 'Hrdina';
        this.selectedCharacter = data.selectedCharacter ?? 'girl_knight';
        // Preserve band selection when returning from BandSelectScene
        this.selectedBand = data.selectedBand;
        this.heroLook = data.heroLook;
        this.leaving = false;
    }

    create(): void {
        this.sceneBuilder = new SceneBuilder(this);

        // Register handlers before building
        this.sceneBuilder.registerHandler('onConfirm', () => this.confirmSelection());
        this.sceneBuilder.registerHandler('onBack', () => this.scene.start('MenuNewScene'));

        // Build the scene from JSON
        this.sceneBuilder.buildScene('CharacterSelectNewScene');

        this.showParty();
        this.createNameInput();
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
        // Coming back from the third step resumes the outfit, not the name.
        if (this.heroLook) this.confirmSelection();
    }

    private showParty(): void {
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        for (const [id, motion] of [
            ['nameGirl', 'knight-idle'], ['nameBoy', 'boy-knight-idle'], ['nameFox', 'companion-fox-01-idle'],
        ]) {
            const actor = this.sceneBuilder.get<Phaser.GameObjects.Sprite>(id);
            if (!still && this.anims.exists(motion)) actor?.play(motion);
            const shadow = this.sceneBuilder.get<Phaser.GameObjects.Container>(id + 'Shadow');
            const area = this.sceneBuilder.getElementDef(id + 'Shadow');
            if (!shadow || !area?.width || !area.height) continue;
            const ground = this.add.graphics().setPosition(shadow.x, shadow.y).setDepth(shadow.depth);
            for (let i = 0; i < 10; i++) {
                const scale = 1 - i * .06;
                ground.fillStyle(0x190f1b, .069).fillEllipse(0, 0, area.width * scale, area.height * scale);
            }
        }
    }

    private createNameInput(): void {
        const host = this.sceneBuilder.get<Phaser.GameObjects.Container>('characterNameInputHost');
        const layout = this.sceneBuilder.getElementDef('characterNameInputHost');
        const input = document.createElement('input');
        input.id = 'characterNameInput';
        input.type = 'text';
        input.maxLength = 12;
        input.placeholder = 'Hrdina';
        input.value = this.characterName;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.enterKeyHint = 'done';
        input.setAttribute('aria-label', 'Jméno');
        input.style.cssText = `
            box-sizing: border-box;
            width: ${layout?.width ?? 295}px;
            height: ${layout?.height ?? 90}px;
            font: 28px Arial, sans-serif;
            text-align: center;
            padding: 0 8px;
            border: none;
            background: transparent;
            color: #ffffff;
            outline: none;
            caret-color: #ffd700;
        `;
        this.nameInputElement = this.add.dom(host?.x ?? 640, host?.y ?? 530, input)
            .setDepth(host?.depth ?? 100);

        const measure = document.createElement('canvas').getContext('2d');
        const fit = () => {
            if (!measure) return;
            let size = 30;
            while (size > 16) {
                measure.font = size + 'px Arial, sans-serif';
                if (measure.measureText(input.value).width <= (layout?.width ?? 295) - 20) break;
                size--;
            }
            input.style.fontSize = size + 'px';
        };
        fit();
        input.addEventListener('input', () => { this.characterName = input.value; fit(); });
        // Replacing the default name needs one tap, not a long-press selection.
        input.addEventListener('focus', () => {
            if (input.value === 'Hrdina') input.select();
        });
        input.addEventListener('keydown', (event) => {
            event.stopPropagation();
            if (event.key === 'Enter' && !event.isComposing) {
                event.preventDefault();
                // Dismiss the keyboard without submitting a partially typed name.
                input.blur();
            }
        });
    }

    private confirmSelection(): void {
        if (this.leaving || this.closeWardrobe) return;
        const draft: CharacterDraft = {
            characterName: this.characterName.trim() || 'Hrdina',
            selectedCharacter: this.selectedCharacter,
            heroLook: this.heroLook,
        };
        const input = this.nameInputElement?.node;
        // Retain the filled name while the portraits and first pose decode.
        if (input instanceof HTMLInputElement) { input.blur(); input.inert = true; }
        this.closeWardrobe = mountWardrobe(this, this.sceneBuilder, draft, (result, returned) => {
            this.closeWardrobe = undefined;
            if (result) this.chooseBand(result);
            else {
                if (returned) {
                    this.heroLook = returned.heroLook;
                    this.selectedCharacter = returned.selectedCharacter;
                }
                if (input instanceof HTMLInputElement) input.inert = false;
            }
        });
    }

    private chooseBand(characterDraft: CharacterDraft): void {
        this.leaving = true;
        this.scene.start('BandSelectScene', {
            slotIndex: this.targetSlotIndex,
            selectedBand: this.selectedBand,
            characterDraft,
        });
    }

    shutdown(): void {
        this.closeWardrobe?.();
        this.closeWardrobe = undefined;
        if (this.nameInputElement) {
            // Phaser may already have destroyed the display list on shutdown.
            if (this.nameInputElement.node instanceof HTMLInputElement) this.nameInputElement.node.blur();
            this.nameInputElement.destroy();
            this.nameInputElement = null;
        }
    }
}
