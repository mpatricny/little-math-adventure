import Phaser from 'phaser';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { GameStateManager } from '../systems/GameStateManager';
import { SaveSystem } from '../systems/SaveSystem';
import { identityColorCss, type PlayerIdentity } from '../systems/PlayerIdentity';

type SwitchControl = (identity: PlayerIdentity, change: () => void) => Phaser.GameObjects.Container;

export function switchBuildingPlayer(scene: Phaser.Scene): void {
    const coop = CoopSessionManager.getInstance();
    if (!coop.isCoopActive()) return;
    if (coop.getActivePlayer() === 'A') coop.activatePlayerB();
    else coop.activatePlayerA();
    scene.scene.restart({ playerSwitch: true });
}

// Phaser can reuse settings.data on the next visit. Only the immediate
// restart belongs to this visit, even when the new owner has unseen guides.
export function consumePlayerSwitch(scene: Phaser.Scene): boolean {
    const data = scene.sys.settings.data as { playerSwitch?: boolean } | undefined;
    if (!data?.playerSwitch) return false;
    delete data.playerSwitch;
    return true;
}

/**
 * Reusable co-op player switch UI component.
 * Shows a player name label + "Switch" button next to the Back button.
 * Used in all building scenes (Shop, Guild, Workshop, Forge).
 *
 * Only visible when co-op mode is active.
 */
export class CoopSwitchUI {
    private container: Phaser.GameObjects.Container;

    constructor(scene: Phaser.Scene, x: number, y: number, control?: SwitchControl) {
        const coop = CoopSessionManager.getInstance();

        if (!coop.isCoopActive()) {
            // Not in co-op — create invisible placeholder
            this.container = scene.add.container(x, y).setVisible(false);
            return;
        }

        const state = GameStateManager.getInstance();
        const identity = SaveSystem.getProfileIdentity(state.getPlayer(), state.getActiveSlotIndex());
        const change = () => switchBuildingPlayer(scene);
        this.container = scene.add.container(x, y).setName('coopSwitch')
            .setData({ ownerNumber: identity.number, ownerColor: identity.color })
            .setDepth(200);
        if (control) {
            this.container.add(control(identity, change));
            return;
        }

        // Background panel
        const bg = scene.add.rectangle(0, 0, 260, 45, 0x16213e, 0.9)
            .setStrokeStyle(2, identity.color);

        // Player name
        const name = scene.add.text(-50, 0, `${identity.number} · ${identity.name}`, {
            resolution: 2, fontSize: '18px', fontFamily: 'Arial, sans-serif',
            color: identityColorCss(identity.color), fontStyle: 'bold',
        }).setOrigin(0.5);
        const chars = Array.from(name.text);
        while (name.width > 145) {
            chars.pop();
            name.setText(chars.join('') + '…');
        }

        // Switch button
        const switchBg = scene.add.rectangle(80, 0, 90, 35, 0x886600, 0.9)
            .setStrokeStyle(1, 0xffcc00)
            .setInteractive({ useHandCursor: true });

        const switchText = scene.add.text(80, 0, 'Vyměnit', {
            fontSize: '14px', fontFamily: 'Arial, sans-serif',
            color: '#ffffff', fontStyle: 'bold',
        }).setOrigin(0.5);

        switchBg.on('pointerdown', change);

        switchBg.on('pointerover', () => switchBg.setFillStyle(0xaa8800));
        switchBg.on('pointerout', () => switchBg.setFillStyle(0x886600));

        this.container.add([bg, name, switchBg, switchText]);
    }

    getContainer(): Phaser.GameObjects.Container {
        return this.container;
    }
}
