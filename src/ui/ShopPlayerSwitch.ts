import type Phaser from 'phaser';
import { outfitPortrait } from '../appearance/PlayerArt';
import { identityColorCss, playerPortrait, type PlayerIdentity } from '../systems/PlayerIdentity';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSwitchUI } from './CoopSwitchUI';
import { MedievalActionButton } from './MedievalActionButton';

/** Clip just the painted portrait. A nested Phaser mask would not follow the button on Canvas. */
function portrait(scene: Phaser.Scene, owner: PlayerIdentity, x: number, size: number) {
    const source = outfitPortrait(scene, playerPortrait(owner.characterType), owner.heroLook);
    const frame = scene.textures.getFrame(source)!;
    const key = scene.scene.key + '-shop-owner';
    const side = size * 2;
    const texture = scene.textures.createCanvas(key, side, side)!;
    const ctx = texture.context;
    ctx.beginPath();
    ctx.arc(size, size, size, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = identityColorCss(owner.color);
    ctx.fillRect(0, 0, side, side);
    ctx.fillStyle = 'rgba(9, 29, 34, 0.78)';
    ctx.fillRect(0, 0, side, side);
    // Both town portraits occupy the middle 204 pixels of a padded 256px square.
    const scale = Math.min(side / frame.cutWidth, side / frame.cutHeight) * 1.25;
    const width = frame.cutWidth * scale, height = frame.cutHeight * scale;
    ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY,
        frame.cutWidth, frame.cutHeight, (side - width) / 2, (side - height) / 2, width, height);
    texture.refresh();
    scene.events.once('shutdown', () => scene.textures.remove(key));
    return scene.add.image(x, 0, key).setName('shopOwnerPortrait').setScale(.5);
}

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
        button.addUnderFrame(portrait(scene, owner, layout.portraitX, layout.portraitSize));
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
