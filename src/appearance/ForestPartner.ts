import type Phaser from 'phaser';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { SaveSystem } from '../systems/SaveSystem';
import { getPlayerSpriteConfig } from '../utils/characterUtils';
import { wearLook } from './PlayerArt';

/** A second full-size forest knight needs a separate piece of ground. */
export function forestPartner(
    scene: Phaser.Scene, leader: Phaser.GameObjects.Sprite,
    pathY?: (x: number) => number, maxX?: () => number,
) {
    const coop = CoopSessionManager.getInstance();
    if (!coop.isCoopActive()) return;
    // Loading a walking pose must never swap the active profile.
    const profile = SaveSystem.readSnapshot(coop.getPlayerBSlotIndex())?.player;
    if (!profile) return;
    const config = getPlayerSpriteConfig(profile.characterType);
    const gap = 113, margin = 57;
    const place = (x: number, side: number) => {
        const right = Math.min(scene.scale.width - margin, maxX?.() ?? Infinity);
        const fits = (u: number) => u >= margin && u <= right;
        if (fits(x + side * gap)) return x + side * gap;
        if (fits(x - side * gap)) return x - side * gap;
        return x - margin > right - x ? margin : right;
    };
    const x = place(leader.x, leader.flipX ? 1 : -1);
    const actor = scene.add.sprite(x, pathY?.(x) ?? leader.y - 7, config.idleTexture)
        .setScale(.94).setDepth(leader.depth - 1).setFlipX(leader.flipX).play(config.idleAnim);
    wearLook(actor, profile);
    let walk: Phaser.Tweens.Tween | undefined;
    function stop() {
        walk?.stop();
        walk = undefined;
        actor.play(config.idleAnim, true);
    }
    function follow(targetX: number, targetY: number, duration: number) {
        walk?.stop();
        // Keep the order when turning around. At the edge the companion
        // changes lanes, never stepping off the ledge or onto an open span.
        const x = place(targetX, actor.x < leader.x ? -1 : 1);
        const y = pathY?.(x) ?? targetY - 7;
        if (Math.hypot(x - actor.x, y - actor.y) < 1) { stop(); return; }
        const startY = actor.y, delay = Math.min(115, duration * .2);
        actor.setFlipX(x < actor.x);
        walk = scene.tweens.add({
            targets: actor, x, delay, duration: Math.max(1, duration - delay), ease: 'Linear',
            onStart: () => actor.play(config.walkAnim, true),
            onUpdate: tween => {
                const spacing = Math.abs(actor.x - leader.x);
                const floor = pathY?.(actor.x) ?? startY + (y - startY) * tween.progress;
                actor.y = floor - Math.max(0, 1 - spacing / gap) * 32;
            },
            onComplete: () => {
                actor.y = y;
                actor.play(config.idleAnim, true);
                walk = undefined;
            },
        });
    }
    return { actor, follow, stop };
}
