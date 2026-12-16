import type Phaser from 'phaser';
import type { Crystal } from '../../types';
import { practiceArt, type PracticeChoiceRegion } from '../PracticeChoiceControl';

// The number belongs to the piece. It never means a stack count.
export function rewardPiece(
    scene: Phaser.Scene,
    group: Phaser.GameObjects.Container,
    box: PracticeChoiceRegion,
    crystal: Pick<Crystal, 'value' | 'tier'>,
): void {
    const seal = crystal.tier === 'special_porcupine';
    const key = seal ? 'forge-briar-seal' : 'forge-numbered-shard';
    const art = practiceArt(scene, key, box).setData('rewardKind', key);
    group.add(art);
    if (seal) return;
    const size = Math.min(art.displayWidth, art.displayHeight);
    const label = scene.add
        .text(box.x, box.y, String(crystal.value), {
            resolution: 2,
            fontFamily: 'Arial',
            fontStyle: 'bold',
            fontSize: Math.floor(size * (crystal.value >= 10 ? 0.42 : 0.53)) + 'px',
            color: '#38264b',
            stroke: '#fff9ef',
            strokeThickness: Math.max(2, size * 0.046),
        })
        .setOrigin(0.5)
        .setName('geodeRewardValue')
        .setData('practiceWord', false)
        .setDepth(art.depth + 1);
    group.add(label);
}
