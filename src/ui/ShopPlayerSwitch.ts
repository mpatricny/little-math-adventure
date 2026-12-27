import type Phaser from 'phaser';
import { roundPortrait } from './PlayerPortrait';
import type { PlayerIdentity } from '../systems/PlayerIdentity';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSwitchUI } from './CoopSwitchUI';
import { MedievalActionButton } from './MedievalActionButton';

export function shopPlayerSwitch(scene: Phaser.Scene, builder: SceneBuilder, usePortrait: boolean) {
    const host = builder.get<Phaser.GameObjects.Container>('shopPlayerSwitch')!;
    const box = builder.getElementDef('shopPlayerSwitch')!;
    const make = (owner: PlayerIdentity, change: () => void) => {
        const layout = box.data as Record<string, number>;
        const button = new MedievalActionButton(scene, {
            name: 'shopChangePlayer', x: 0, y: 0, depth: host.depth,
            width: box.width!, height: box.height!, fitArtwork: true, frameTexture: 'shop-art-switch-frame',
            normalIcon: { texture: 'shop-art-switch-idle' }, activeIcon: { texture: 'shop-art-switch-lit' },
            iconCenterRatio: .5, iconOffsetX: layout.arrowX, iconSize: layout.arrowSize,
            label: owner.name, labelFontSize: 28, labelMaxWidth: layout.nameWidth,
            labelCenterRatio: .5, labelOffsetX: layout.nameX, accent: 0xe2b56c, onClick: change,
        });
        button.addUnderFrame(roundPortrait(scene, owner, layout.portraitSize, '-shop-owner')
            .setX(layout.portraitX).setName('shopOwnerPortrait'));
        button.label.setColor('#ffefd1').setStroke('#16262c', 3).setShadow(0, 2, '#0f1b24', 3);
        const chars = Array.from(owner.name);
        button.setLabel(owner.name);
        while (button.label.scaleX < .7 && chars.length > 1) {
            chars.pop();
            button.setLabel(chars.join('') + '…');
        }
        return button.root;
    };
    // The armory applies its existing purple enamel and sun/moon seal to the native control.
    new CoopSwitchUI(scene, host.x, host.y, usePortrait ? make : undefined).getContainer().setDepth(host.depth);
}
