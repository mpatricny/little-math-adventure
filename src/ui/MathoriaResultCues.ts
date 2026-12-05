import Phaser from 'phaser';
import type { MathoriaProgressAdvice } from '../systems/MathoriaFeedback';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { practiceArt, practiceLabel } from './PracticeChoiceControl';
import { victoryHost } from './VictoryFrame';

/** Light copies preserve the rendered icon's geometry, including its sprite frame. */
export function highlightRewardIcons(scene: Phaser.Scene, root: Phaser.GameObjects.Container): void {
    for (const child of [...root.list]) {
        if (child instanceof Phaser.GameObjects.Container) highlightRewardIcons(scene, child);
        if (!(child instanceof Phaser.GameObjects.Image) || !child.getData('rewardKind')) continue;
        const glow = scene.add.image(child.x, child.y, child.texture.key, child.frame.name)
            .setOrigin(child.originX, child.originY).setScale(child.scaleX, child.scaleY)
            .setDepth(child.depth + .01).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.42).setName('mathoriaRewardLight');
        root.add(glow); root.sort('depth');
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const tween = scene.tweens.add({ targets: glow, alpha: 0, duration: 900, delay: 450, onComplete: () => glow.destroy() });
            glow.once('destroy', () => tween.remove());
        }
    }
}

export function createMathoriaProgressCue(scene: Phaser.Scene, builder: SceneBuilder, advice?: MathoriaProgressAdvice) {
    if (!advice) return;
    const host = victoryHost(builder, 'mathoriaProgressHost');
    const root = scene.add.container(host.x, host.y).setDepth(host.depth).setName('mathoriaProgressCue').setData('kind', advice.kind);
    const icon = host.regions.icon;
    const kind = advice.kind;
    const label = { practice: 'Trénink', faster: 'Rychleji', near: 'Blízko', exam: 'Zkouška', rescue: 'Zachraň', fox: 'Vylepši', rune: 'Runy' }[kind];
    if (kind === 'practice') {
        root.add(practiceLabel(scene, '1 + 1', icon, 20).setColor('#ffdc89').setData('practiceWord', false));
    } else if (kind === 'faster') {
        const r = Math.min(icon.width, icon.height) * .33;
        root.add(scene.add.graphics().setPosition(icon.x, icon.y).lineStyle(3, 0xffdc89)
            .strokeCircle(0, 0, r).lineBetween(0, -r * .65, 0, 0).lineBetween(0, 0, r * .5, r * .25));
    } else {
        const key = kind === 'exam' ? 'guild-map-normal-v2' : kind === 'near' ? 'practice-victory-lock-closed-active'
            : kind === 'rune' ? 'fox-journey-rune-link' : 'practice-victory-fox';
        root.add(practiceArt(scene, key, icon));
        if (kind === 'fox') {
            const arrow = scene.add.graphics().setPosition(icon.x + icon.width * .37, icon.y - icon.height * .16);
            arrow.lineStyle(3, 0xb8f8cc).lineBetween(0, 8, 0, -7).lineBetween(-6, -1, 0, -7).lineBetween(0, -7, 6, -1);
            root.add(arrow);
        }
    }
    root.add(practiceLabel(scene, label, host.regions.label, 20));
    return root;
}
