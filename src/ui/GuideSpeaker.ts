import Phaser from 'phaser';
import type { SceneBuilder } from '../systems/SceneBuilder';

/** Scene-owned hit area. Only the two aligned gold icons move on hover and press. */
export function guideSpeaker(scene: Phaser.Scene, builder: SceneBuilder, play: () => void) {
    const root = builder.get<Phaser.GameObjects.Container>('guideReplayHost')!;
    const { width, height } = builder.getElementDef('guideReplayHost')!;
    root.setName('guideReplay').setSize(width!, height!).setInteractive({ useHandCursor: true });
    const surface = scene.add.container(0, 0);
    const idle = scene.add.image(0, 0, 'guide-speaker-idle');
    const lit = scene.add.image(0, 0, 'guide-speaker-lit').setAlpha(0);
    const scale = Math.min(root.width / idle.width, root.height / idle.height);
    surface.add([idle.setScale(scale), lit.setScale(scale)]);
    root.add(surface);
    let pressed: number | undefined;
    const pose = (y: number, alpha: number) => {
        scene.tweens.killTweensOf([surface, lit]);
        scene.tweens.add({ targets: surface, y, duration: 85 });
        scene.tweens.add({ targets: lit, alpha, duration: 85 });
    };
    const reset = () => { pressed = undefined; pose(0, 0); };
    root.on('pointerover', () => pose(-3, 1));
    root.on('pointerout', reset);
    root.on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        event.stopPropagation();
        pressed = pointer.id;
        pose(2, 1);
    });
    root.on('pointerup', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
        if (pressed !== pointer.id) return;
        event.stopPropagation();
        reset();
        play();
    });
    return root;
}
