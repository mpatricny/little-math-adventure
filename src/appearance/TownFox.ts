import type Phaser from 'phaser';
import type { PlayerState } from '../types';
import { CATACOMB_FOX_PET } from '../systems/CatacombPetProgress';
import { wearLook } from './PlayerArt';
import posesUrl from './art/town-fox.webp?url';

const sheet = 'companion-fox-01-walk-sheet';
const run = 'town-fox-run';
const rest = 'town-fox-rest';
const tile = 128;
let loading: Promise<HTMLImageElement> | undefined;

type Owner = Pick<PlayerState, 'ownedPets' | 'activePet' | 'heroLook' | 'characterType'>;

export function hasWalkingFox(profile?: Owner): boolean {
    return profile?.activePet === CATACOMB_FOX_PET && profile.ownedPets?.includes(CATACOMB_FOX_PET) === true;
}

// The eight running and ten idle poses were registered together on the pier.
// Keep the original contact lines for both loops, including the airborne poses.
const contact = { idle: 300 / 320, running: 263.362 / 320 };
function loadPoses() {
    if (!loading) {
        const image = new Image();
        image.src = posesUrl;
        loading = image.decode().then(() => image).catch(error => {
            loading = undefined;
            throw error;
        });
    }
    return loading;
}

type Walker = Phaser.GameObjects.Sprite;

/** Keep a fixed flank for each pair. The companion's ground follows its own
 * paws on the steps toward the arena, including when a walk is interrupted. */
export function followTownFox(hero: Walker, profile: Owner, side: -1 | 1,
    ground: (x: number) => number = () => 0): void {
    if (!hasWalkingFox(profile)) return;
    const scene = hero.scene;
    // A cached image may finish decoding during the next visit to this scene.
    const add = (image: HTMLImageElement) => {
        if (!hero.active || hero.scene !== scene || !scene.sys.isActive()) return;
        if (!scene.textures.exists(sheet)) {
            scene.textures.addSpriteSheet(sheet, image, { frameWidth: tile, frameHeight: tile });
        }
        if (!scene.anims.exists(run)) {
            scene.anims.create({ key: run, frames: scene.anims.generateFrameNumbers(sheet, { start: 0, end: 7 }), frameRate: 14, repeat: -1 });
            scene.anims.create({ key: rest, frames: scene.anims.generateFrameNumbers(sheet, { start: 8, end: 17 }), frameRate: 6, repeat: -1 });
        }
        const span = hero.displayWidth;
        const gap = span * .54;
        const width = span * .48;
        const target = () => hero.x + side * gap;
        const fox = scene.add.sprite(target(), hero.y, sheet, 8)
            .setOrigin(.5, contact.idle).setScale(width / tile).setDepth(hero.depth + .15)
            .setName('townFox').setFlipX(!hero.flipX);
        const shade = scene.add.ellipse(fox.x, fox.y, width * .74, width * .135, 0x392012, .26)
            .setDepth(fox.depth - .01);
        fox.play(rest);
        wearLook(fox, profile);
        let moving = false;
        const follow = (_time: number, dt: number) => {
            if (!hero.active || !fox.active) return;
            const x = target();
            // The outside runner starts a fraction later. Bound any lag so
            // changing direction never takes a fox through its owner's boots.
            const error = x - fox.x;
            const lag = Math.min(Math.abs(error) * Math.exp(-dt / 42), gap * .095);
            const next = lag < .4 ? x : x - Math.sign(error) * lag;
            const walking = Math.abs(next - fox.x) > .25;
            if (walking) fox.setFlipX(next > fox.x);
            if (moving !== walking) {
                moving = walking;
                fox.setOrigin(.5, moving ? contact.running : contact.idle);
                fox.play(moving ? run : rest);
            }
            const feet = hero.y + (.86 - hero.originY) * hero.displayHeight;
            const y = feet + width * .085 + ground(next) - ground(hero.x);
            fox.setPosition(next, y).setAlpha(hero.alpha).setVisible(hero.visible);
            shade.setPosition(next, y).setAlpha(hero.alpha * .26).setVisible(hero.visible);
        };
        follow(0, 0);
        scene.events.on('postupdate', follow);
        hero.once('destroy', () => {
            scene.events.off('postupdate', follow);
            fox.destroy();
            shade.destroy();
        });
    };
    void loadPoses().then(add).catch(error => console.warn('Town fox unavailable', error));
}
