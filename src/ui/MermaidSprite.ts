import Phaser from 'phaser';
import type { CharacterType } from '../types';
import type { PlayerSpriteConfig } from '../utils/characterUtils';
import { captureBattleBody } from './BattleActorGeometry';
import { MERMAID_RIG, MermaidRig } from './MermaidRigModel';
import { swimmingLook, type Swimmer } from './SwimmingLook';
import { paintMermaid } from './MermaidRigPainter';

export interface MermaidSpriteOptions {
    /** Height in game pixels of her figure as she floats, from the top of her head to the tip of her fin. */
    height: number;
    player?: Swimmer;
    /** The sprite animations she stands in for: `play()` with one of these keys starts the matching motion. */
    config: Pick<PlayerSpriteConfig, 'idleAnim' | 'attackAnim' | 'defendAnim'>;
    /** Two swimmers given different seeds do not blink together. */
    seed?: number;
}

type Box = { left: number; top: number; right: number; bottom: number };
type Action = { key: string; startAt: number; started: boolean; endAt: number };

/** Her figure at rest, in rig units, should a browser refuse to let the page read its own drawing. */
const MEASURED_REST: Box = { left: -100, top: -172, right: 86.5, bottom: 73.5 };
/** Part of the stroke at which the blade meets its target, and at which the scene may send her home. */
const STRIKE_LANDS = 0.3, STRIKE_OVER = 0.7;
const GUARD_SECONDS = 0.6;
/** The fastest travel her hair and tail were tuned for, in rig units a second. */
const TOP_SPEED = MERMAID_RIG.swimSpeed * 3.5;
/** Further than this in one frame (game pixels) is a scene placing her, not her swimming. */
const PLACED = 130;

let rest: Box | undefined;
let blade: { x: number; y: number } | undefined;
let serial = 0;

/** The box round her silhouette in the model-sheet pose, measured once from the drawing itself. */
function restBox(): Box {
    if (rest) return rest;
    const [left, top, right, bottom] = MERMAID_RIG.bounds, width = right - left, height = bottom - top;
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    let box = { left: width, top: height, right: 0, bottom: 0 };
    if (pen) {
        pen.translate(-left, -top);
        paintMermaid(pen, new MermaidRig().rest(), { zoom: 1, light: true });
        const pixels = pen.getImageData(0, 0, width, height).data;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
            if (pixels[(y * width + x) * 4 + 3] < 32) continue;
            box.left = Math.min(box.left, x); box.right = Math.max(box.right, x + 1);
            box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y + 1);
        }
    }
    const found = box.right - box.left > 20 && box.bottom - box.top > 20
        // Some browsers hand back noise instead of the drawing; that reads as a figure filling everything.
        && (box.right - box.left) * (box.bottom - box.top) < width * height * 0.9;
    rest = found
        ? { left: box.left + left, top: box.top + top, right: box.right + left, bottom: box.bottom + top }
        : MEASURED_REST;
    return rest;
}

/** Where the blade ends its stroke, in rig units from her hips while she faces right. */
function strikePoint(): { x: number; y: number } {
    if (blade) return blade;
    const rig = new MermaidRig();
    rig.attack();
    // The stroke is fully out a little after a third of the way through.
    for (let frame = Math.round(0.36 * MERMAID_RIG.attackSeconds * 60); frame > 0; frame--) rig.update(1 / 60, { vx: 0, vy: 0, face: 1 });
    const { trail, trailCount } = rig.frame, at = (trailCount - 1) * 4;
    // Three quarters along the blade, so it passes through its target rather than touching it.
    const along = MERMAID_RIG.trailTo * 0.75;
    blade = trailCount > 0
        ? { x: trail[at] + Math.cos(trail[at + 2]) * along, y: trail[at + 1] + Math.sin(trail[at + 2]) * along }
        : { x: 100, y: 0 };
    return blade;
}

/** Both playable knights keep their equipment and adopt a swimming body. */
export function hasMermaidForm(characterType: CharacterType | undefined): boolean {
    return !characterType || characterType === 'girl_knight' || characterType === 'boy_knight';
}

/**
 * The swimming knight as a game object. She is drawn by code every frame (`MermaidRig` moves her,
 * `paintMermaid` draws her) into a texture of her own, yet to a scene she is an ordinary sprite: it can
 * put her in a container, move, tint, fade and scale her, and drive her with the animation keys of the
 * sprite she replaces. `play(attackAnim)` strikes and reports `animationcomplete` like a sprite sheet
 * would; `play(defendAnim)` raises the shield; anything else lets her float. She swims by herself
 * whenever the scene moves her.
 *
 * Her position is the middle of her figure at rest.
 */
export class MermaidSprite extends Phaser.GameObjects.Sprite {
    /** Her height as a share of the knight she stands in for: she is drawn a touch smaller. */
    static readonly KNIGHT_SHARE = 0.95;

    /**
     * How tall she is where a scene would draw the knight from `texture` at `scale`. The knight is
     * measured as the figure in the first frame of her sheet, without the empty margin round it.
     */
    static heightBeside(scene: Phaser.Scene, texture: string, scale: number): number {
        const knight = new Phaser.GameObjects.Sprite(scene, 0, 0, texture);
        const body = captureBattleBody(knight);
        knight.destroy();
        return (body.bottom - body.top) * scale * MermaidSprite.KNIGHT_SHARE;
    }

    readonly rig: MermaidRig;
    private readonly sheet: Phaser.Textures.CanvasTexture;
    private readonly keys: MermaidSpriteOptions['config'];
    /** Texture pixels per rig unit. */
    private readonly pixels: number;
    private readonly light: boolean;
    private readonly look?: ReturnType<typeof swimmingLook>;
    private readonly world = new Phaser.GameObjects.Components.TransformMatrix();
    private readonly last = { x: 0, y: 0, known: false };
    private readonly velocity = { x: 0, y: 0 };
    private clock = 0;
    /** 1 right, -1 left, 0 wherever she is swimming. */
    private face = 1;
    private guarding = false;
    private action?: Action;

    constructor(scene: Phaser.Scene, x: number, y: number, options: MermaidSpriteOptions) {
        const box = restBox(), pixels = options.height / (box.bottom - box.top);
        const [left, top, right, bottom] = MERMAID_RIG.bounds;
        const key = `mermaid-knight-${++serial}`;
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil((right - left) * pixels); canvas.height = Math.ceil((bottom - top) * pixels);
        // The engine asks for a software context for its canvas textures, and handing one of those to
        // the graphics card every frame costs ten times as much. A context that already exists stays
        // an ordinary, accelerated one.
        canvas.getContext('2d');
        scene.textures.addCanvas(key, canvas);
        super(scene, x, y, key);

        this.sheet = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
        this.keys = options.config;
        if (options.player) this.look = swimmingLook(options.player);
        this.pixels = pixels;
        this.light = scene.game.renderer.type !== Phaser.WEBGL;
        this.rig = new MermaidRig(options.seed);
        const centreX = (box.left + box.right) / 2, centreY = (box.top + box.bottom) / 2;
        this.setOrigin((centreX - left) / (right - left), (centreY - top) / (bottom - top));
        // Health plates and effects find a creature's body by measuring its first frame. Hers is known.
        this.setData('battleBody', {
            left: (box.left - centreX) * pixels, right: (box.right - centreX) * pixels,
            top: (box.top - centreY) * pixels, bottom: (box.bottom - centreY) * pixels,
            mirrorX: 0, mirrorY: 0,
        });
        // She never plays an animation of the animation manager, so its housekeeping must not reach
        // for frames she does not have.
        scene.anims.off(Phaser.Animations.Events.REMOVE_ANIMATION, this.anims.globalRemove, this.anims);
        this.mark(options.config.idleAnim, true);
        this.paint();
    }

    /** Starts the motion that stands for a sprite animation. Unknown keys (idle, walk) let her float. */
    play(key: string | Phaser.Animations.Animation | Phaser.Types.Animations.PlayAnimationConfig, ignoreIfPlaying = false): this {
        const asked = typeof key === 'string' ? key : key.key;
        const name = typeof asked === 'string' ? asked : asked.key;
        if (ignoreIfPlaying && this.anims.isPlaying && this.anims.currentAnim?.key === name) return this;
        this.guarding = false;
        this.action = undefined;
        if (name === this.keys.attackAnim) {
            // A scene carries its hero to the enemy while the attack plays. Hold the stroke back so
            // the blade comes down as she arrives.
            const moves = this.scene.registry.get('animationDefs') as Record<string, { movement?: { duration?: number } }> | undefined;
            const travel = (moves?.[name]?.movement?.duration ?? 0) / 1000;
            const startAt = this.clock + Math.max(0, travel - STRIKE_LANDS * MERMAID_RIG.attackSeconds);
            this.action = { key: name, startAt, started: false, endAt: startAt + STRIKE_OVER * MERMAID_RIG.attackSeconds };
        } else if (name === this.keys.defendAnim) {
            this.guarding = true;
            this.action = { key: name, startAt: this.clock, started: true, endAt: this.clock + GUARD_SECONDS };
        }
        this.mark(name, true);
        return this;
    }

    /**
     * How far short of an enemy she stops for the blade to come down on it: in the pixels of whatever
     * holds her, for a foe to her right. She keeps most of her height, so the blade crosses the middle
     * of its target halfway down and her head stays clear of the enemy's health plate.
     */
    get strikeOffset(): { x: number; y: number } {
        const box = restBox(), point = strikePoint(), scale = this.pixels * this.scaleX;
        return { x: (point.x - (box.left + box.right) / 2) * scale, y: (point.y - (box.top + box.bottom) / 2) * scale * 0.35 };
    }

    /**
     * How far in front of her middle her shield reaches, in the pixels of whatever holds her. An attacker
     * that stops with its own body at this line lands its blow on the shield instead of covering her.
     */
    get guardOffset(): number {
        const box = restBox();
        return (box.right - box.left) / 2 * this.pixels * this.scaleX;
    }

    /** A blow got through: the shield flashes and she rocks back. */
    flinch(): this {
        this.rig.hit();
        return this;
    }

    /**
     * She turns through a thin profile rather than popping to her mirror image, so the engine's own
     * flip stays off (which also keeps effects that measure her body simple).
     */
    setFlipX(value: boolean): this {
        this.face = value ? -1 : 1;
        return this;
    }

    /** From now on she turns to wherever the scene carries her, instead of holding the way she faces. */
    followTravel(): this {
        this.face = 0;
        return this;
    }

    preUpdate(_time: number, delta: number): void {
        const seconds = delta / 1000, step = Math.min(0.05, seconds);
        this.clock += step;

        // She may live in a container that a scene moves and scales: follow where she really is.
        const world = this.getWorldTransformMatrix(this.world), last = this.last;
        const unit = Math.max(1e-3, this.pixels * world.scaleX);
        let vx = 0, vy = 0;
        if (last.known && seconds > 0) {
            const dx = world.tx - last.x, dy = world.ty - last.y;
            if (Math.hypot(dx, dy) < PLACED) { vx = dx / seconds / unit; vy = dy / seconds / unit; }
        }
        last.x = world.tx; last.y = world.ty; last.known = true;
        const speed = Math.hypot(vx, vy);
        if (speed > TOP_SPEED) { vx *= TOP_SPEED / speed; vy *= TOP_SPEED / speed; }
        const settle = 1 - Math.exp(-step / 0.06);
        this.velocity.x += (vx - this.velocity.x) * settle;
        this.velocity.y += (vy - this.velocity.y) * settle;

        const action = this.action;
        if (action && !action.started && this.clock >= action.startAt) action.started = this.rig.attack();
        this.rig.update(step, { vx: this.velocity.x, vy: this.velocity.y, defend: this.guarding, face: this.face || undefined });
        if (this.shown()) this.paint();
        if (action && this.clock >= action.endAt) this.finish(action);
    }

    destroy(fromScene?: boolean): void {
        const textures = this.scene?.textures, key = this.sheet.key;
        super.destroy(fromScene);
        if (textures?.exists(key)) textures.remove(key);
    }

    private finish(action: Action): void {
        this.action = undefined;
        this.guarding = false;
        const animation = this.anims.currentAnim;
        this.anims.isPlaying = false;
        this.emit(Phaser.Animations.Events.ANIMATION_COMPLETE, animation, this.frame, this, this.frame.name);
        this.emit(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + action.key, animation, this.frame, this, this.frame.name);
    }

    /** Scenes ask a sprite which animation it is in; answer with the key she was last given. */
    private mark(key: string, playing: boolean): void {
        this.anims.currentAnim = { key } as Phaser.Animations.Animation;
        this.anims.isPlaying = playing;
    }

    private shown(): boolean {
        if (!this.visible || this.alpha <= 0) return false;
        for (let parent = this.parentContainer; parent; parent = parent.parentContainer) {
            if (!parent.visible || parent.alpha <= 0) return false;
        }
        return true;
    }

    private paint(): void {
        const sheet = this.sheet, pen = sheet.context, pixels = this.pixels;
        const [left, top] = MERMAID_RIG.bounds;
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.clearRect(0, 0, sheet.width, sheet.height);
        pen.setTransform(pixels, 0, 0, pixels, -left * pixels, -top * pixels);
        paintMermaid(pen, this.rig.frame, { zoom: pixels, light: this.light, look: this.look?.knight,
            shortHairPhase: this.look?.shortHair ? this.clock * 3 : undefined });
        sheet.refresh();
    }
}
