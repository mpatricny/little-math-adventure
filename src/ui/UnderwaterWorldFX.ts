import Phaser from 'phaser';
import type { UnderwaterHotspotState, UnderwaterWaymarkIcon } from '../systems/UnderwaterHotspotState';
import type { WaterHost } from './UnderwaterUI';
const SOFT_LIGHT = 'underwater-soft-light';
function lightTexture(scene: Phaser.Scene): void {
    if (scene.textures.exists(SOFT_LIGHT)) {
        return;
    }
    const texture = scene.textures.createCanvas(SOFT_LIGHT, 128, 128)!;
    const context = texture.context;
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(218,255,230,0.85)');
    gradient.addColorStop(0.3, 'rgba(118,235,218,0.44)');
    gradient.addColorStop(1, 'rgba(79,201,210,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    texture.refresh();
}
/** Independent body/marker targets share one action and never fill the space between them. */
export class UnderwaterHotspot {
    readonly root: Phaser.GameObjects.Container;
    readonly markerTarget?: Phaser.GameObjects.Container;
    private light: Phaser.GameObjects.Container;
    private hoverLight: Phaser.GameObjects.Container;
    private marker: Phaser.GameObjects.Container;
    private activeArts: Phaser.GameObjects.Image[] = [];
    private pearlLayers: Phaser.GameObjects.Container[] = [];
    private pressedTarget?: Phaser.GameObjects.Container;
    private boost = {
        value: 0
    };
    private enabled = false;
    private clock: Phaser.Tweens.Tween;
    private pulseTimer?: Phaser.Time.TimerEvent;
    private pressedPointer: number | null = null;
    private current?: UnderwaterHotspotState;
    private signature = '';
    private legacyEnabled = true;
    private markerHost?: WaterHost;
    private hintHost: WaterHost;
    constructor(private scene: Phaser.Scene, host: WaterHost, private options: {
        id: string;
        kind: 'arch' | 'stairs' | 'arrival' | 'bell' | 'spring' | 'chest';
        markerHost?: WaterHost;
        bodyHitHost?: WaterHost;
        pearlHosts?: WaterHost[];
        pearlTextures?: readonly [string, string];
        enabled?: boolean;
        textures?: Record<UnderwaterWaymarkIcon, readonly [
            string,
            string
        ]>;
        getState?: () => UnderwaterHotspotState;
        isBlocked?: () => boolean;
        onClick: (state: UnderwaterHotspotState) => void;
    }) {
        lightTexture(scene);
        this.markerHost = options.markerHost;
        this.hintHost = host;
        this.legacyEnabled = options.enabled ?? true;
        const body = options.bodyHitHost ?? host;
        this.root = this.createTarget(body, options.id);
        if (options.markerHost) {
            this.markerTarget = this.createTarget(options.markerHost, options.id + 'Marker');
        }
        this.marker = scene.add.container(0, 0);
        (this.markerTarget ?? this.root).add(this.marker);
        const isDoor = options.kind === 'arch' || options.kind === 'stairs', arrival = options.kind === 'arrival';
        const lightDepth = isDoor || arrival ? host.depth : host.depth - .1;
        this.light = scene.add.container(host.x, host.y).setDepth(lightDepth);
        this.hoverLight = scene.add.container(host.x, host.y).setDepth(lightDepth).setAlpha(0);
        this.root.setData('waterExit', isDoor).setData('waterGlow', this.light).setData('waterHoverGlow', this.hoverLight);
        for (let i = 0; i < (isDoor ? 5 : 3); i++) {
            this.light.add(scene.add.image(0, isDoor ? host.height * (.3 - i * .13) : 0, SOFT_LIGHT)
                .setDisplaySize(host.width * (isDoor ? 1.2 - i * .11 : 1.12), host.height * (isDoor ? .65 : 1)).setAlpha(isDoor ? .78 : .34));
        }
        if (isDoor) {
            for (let i = 0; i < 3; i++) {
                this.hoverLight.add(scene.add.image(0, host.height * (.28 - i * .2), SOFT_LIGHT)
                    .setDisplaySize(host.width * .9, host.height * .75).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.72));
            }
            this.hoverLight.add(scene.add.image(0, host.height * .47, SOFT_LIGHT).setDisplaySize(host.width * 2.25, host.height * .35)
                .setBlendMode(Phaser.BlendModes.ADD).setAlpha(.9));
        }
        if (isDoor || options.kind === 'spring') {
            this.light.add(scene.add.image(0, host.height * .47, SOFT_LIGHT)
                .setDisplaySize(host.width * 2.1, host.height * .3).setAlpha(isDoor ? .95 : .72));
        }
        for (let i = 0; i < 9; i++) {
            const x = (((i * 37) % 83) / 83 - .5) * host.width * .64;
            const mote = scene.add.image(x, host.height * (arrival ? -.35 : .36), SOFT_LIGHT).setDisplaySize(7, 11).setAlpha(.6);
            this.light.add(mote);
            scene.tweens.add({
                targets: mote, y: host.height * (arrival ? .55 : -.4), x: x + (arrival && host.x > 640 ? -8 : 8),
                alpha: 0, duration: 2400 + i * 120, delay: i * 300, repeat: -1
            });
        }
        const phase = {
            value: 0
        };
        const paint = () => {
            if (options.isBlocked?.() && this.pressedPointer !== null) {
                this.resetPress();
            }
            this.light.setAlpha(this.enabled ? (isDoor ? .92 + Math.sin(phase.value) * .07 : .7 + Math.sin(phase.value) * .18 + this.boost.value)
                : (arrival && this.current?.flow ? .35 : .035));
            this.hoverLight.setAlpha(this.enabled ? this.boost.value : 0);
        };
        this.clock = scene.tweens.add({
            targets: phase, value: Math.PI * 2, duration: 3400, repeat: -1, onUpdate: paint
        });
        this.bindTarget(this.root);
        if (this.markerTarget) this.bindTarget(this.markerTarget);
        this.root.once('destroy', () => {
            this.clock.stop();
            this.pulseTimer?.remove(false);
            scene.tweens.killTweensOf(this.boost);
            if (this.marker.scene) this.marker.list.forEach(child => scene.tweens.killTweensOf(child));
            if (this.markerTarget?.scene) this.markerTarget.destroy(true);
            this.clearPearls();
            for (const layer of [this.light, this.hoverLight]) {
                if (layer.scene) {
                    layer.list.forEach(child => scene.tweens.killTweensOf(child));
                    layer.destroy(true);
                }
            }
        });
        this.refresh();
        paint();
    }
    refresh(): void {
        const state: UnderwaterHotspotState = this.options.getState?.() ?? {
            purpose: 'exit',
            state: this.legacyEnabled ? 'available' : 'blocked',
            icon: null,
            action: this.legacyEnabled ? 'enter' : 'none',
        };
        const signature = JSON.stringify(state);
        if (signature === this.signature) {
            return;
        }
        this.signature = signature;
        this.current = state;
        this.resetPress();
        this.pulseTimer?.remove(false);
        this.marker.list.forEach(child => this.scene.tweens.killTweensOf(child));
        this.marker.removeAll(true);
        this.activeArts = [];
        this.clearPearls();
        this.enabled = ['enter', 'puzzle', 'battle', 'rest', 'claim', 'resonate'].includes(state.action);
        const interactive = state.action !== 'none';
        this.configureTarget(this.root, state, interactive);
        if (this.markerTarget) this.configureTarget(this.markerTarget, state, interactive && !!state.icon);
        this.marker.setVisible(!!state.icon);
        if (state.icon && this.markerHost) {
            const [normal, active] = this.options.textures![state.icon];
            const image = (key: string) => {
                const art = this.scene.add.image(0, 0, key);
                return art.setScale(Math.min(this.markerHost!.width / art.width, this.markerHost!.height / art.height));
            };
            this.marker.add(image(normal));
            const activeArt = image(active).setAlpha(0);
            this.marker.add(activeArt);
            this.activeArts.push(activeArt);
            if (state.icon === 'arrow' && this.options.pearlTextures) {
                for (const host of this.options.pearlHosts ?? []) {
                    const layer = this.scene.add.container(host.x, host.y).setDepth(host.depth);
                    for (const [index, key] of this.options.pearlTextures.entries()) {
                        const pearl = this.scene.add.image(0, 0, key);
                        pearl.setScale(Math.min(host.width / pearl.width, host.height / pearl.height));
                        if (index === 1) {
                            pearl.setAlpha(0);
                            this.activeArts.push(pearl);
                        }
                        layer.add(pearl);
                    }
                    this.pearlLayers.push(layer);
                }
            }
        }
    }

    private createTarget(host: WaterHost, name: string): Phaser.GameObjects.Container {
        const width = Math.max(55, host.width), height = Math.max(55, host.height);
        const root = this.scene.add.container(host.x, host.y).setDepth(host.depth).setName(name).setSize(width, height);
        // A noninteractive zone gives the empty body target measurable bounds.
        root.add(this.scene.add.zone(0, 0, width, height));
        return root;
    }

    private configureTarget(target: Phaser.GameObjects.Container, state: UnderwaterHotspotState, interactive: boolean): void {
        if (interactive) target.setInteractive({ useHandCursor: true });
        else target.disableInteractive();
        target.setData('waterHotspot', interactive).setData('waterPurpose', state.purpose)
            .setData('waterState', state.state).setData('waterAction', state.action).setData('waterMarker', state.icon);
    }

    private bindTarget(target: Phaser.GameObjects.Container): void {
        target.on('pointerover', () => { if (this.canPress()) this.emphasize(.65); });
        const out = (pointer: Phaser.Input.Pointer) => {
            if (this.pressedPointer === pointer.id && this.pressedTarget === target) this.resetPress();
            else if (this.pressedPointer === null) this.emphasize(0);
        };
        target.on('pointerout', out);
        target.on('pointerupoutside', out);
        target.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.options.isBlocked?.()) return;
            this.refresh();
            if (!this.canPress() || this.pressedPointer !== null) return;
            this.pressedPointer = pointer.id;
            this.pressedTarget = target;
            this.marker.setY(2);
            this.emphasize(.9);
        });
        target.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            const pressed = this.pressedPointer === pointer.id && this.pressedTarget === target;
            const signature = this.signature;
            this.refresh();
            if (!pressed) return;
            this.resetPress();
            if (signature !== this.signature || !this.canPress()) return;
            this.emphasize(pointer.wasTouch ? 0 : .65);
            this.options.onClick(this.current!);
        });
    }

    private clearPearls(): void {
        for (const layer of this.pearlLayers) {
            if (!layer.scene) continue;
            layer.list.forEach(child => this.scene.tweens.killTweensOf(child));
            layer.destroy(true);
        }
        this.pearlLayers = [];
    }

    setEnabled(enabled: boolean): void {
        this.legacyEnabled = enabled;
        this.refresh();
    }
    private canPress() {
        return !!this.current && this.current.action !== 'none' && !this.options.isBlocked?.();
    }
    private resetPress() {
        this.pressedPointer = null;
        this.pressedTarget = undefined;
        this.marker.setY(0);
        this.emphasize(0);
    }
    setHovered(active: boolean): void {
        this.refresh();
        if (!active) {
            this.resetPress();
        }
        else if (this.canPress()) {
            this.emphasize(.65);
        }
    }
    pulse(): void {
        this.refresh();
        if (!this.enabled) {
            waterRipple(this.scene, this.hintHost.x, this.hintHost.y, this.hintHost.depth + 1, 0xb8ffdf, .32)
                .setName('underwaterBlockedHint').setData('target', this.root.name);
        }
        this.pulseTimer?.remove(false);
        this.emphasize(1.2);
        this.pulseTimer = this.scene.time.delayedCall(600, () => {
            if (this.root.active) {
                this.emphasize(0);
            }
        });
    }
    private emphasize(value: number): void {
        this.scene.tweens.killTweensOf(this.boost);
        this.scene.tweens.add({
            targets: this.boost, value, duration: 180
        });
        for (const art of this.activeArts) {
            if (!art.scene) continue;
            this.scene.tweens.killTweensOf(art);
            this.scene.tweens.add({ targets: art, alpha: Math.min(1, value), duration: 120 });
        }
    }
}
export function waterRipple(scene: Phaser.Scene, x: number, y: number, depth: number, color = 0xb8ffdf, size = 1): Phaser.GameObjects.Image {
    lightTexture(scene);
    const glow = scene.add.image(x, y, SOFT_LIGHT).setDepth(depth).setTint(color).setAlpha(0.85).setScale(size);
    scene.tweens.add({
        targets: glow, scale: 3 * size, alpha: 0, duration: 950, onComplete: () => glow.destroy()
    });
    for (let i = 0; i < 3; i++) {
        const ring = scene.add.circle(x, y, 18 * size, 0, 0).setStrokeStyle(2 * Math.min(1, size * 2), color, 0.55).setDepth(depth);
        scene.tweens.add({
            targets: ring, scale: 7 + i * 2, alpha: 0, delay: i * 180,
            duration: 1200, ease: 'Sine.easeOut', onComplete: () => ring.destroy()
        });
    }
    return glow;
}
/** Dissolve the actual artwork; keep tailored apertures fixed behind their foreground. */
export function dissolveUnderwaterKelp(scene: Phaser.Scene, kelp: Phaser.GameObjects.Image, done: () => void): void {
    const { width, height } = kelp;
    const strips = 12;
    const fixedAperture = Boolean(kelp.getData('waterGateDetail'));
    kelp.setVisible(false);
    for (let i = 0; i < strips; i++) {
        const fragment = scene.add.image(kelp.x, kelp.y, kelp.texture.key)
            .setScale(kelp.scaleX).setDepth(kelp.depth).setCrop(0, i * height / strips, width, height / strips);
        scene.tweens.add({
            // Moving these crops would also move the holes cut for the bell,
            // pipe and flowers, painting leaves over the original foreground.
            targets: fragment, x: fragment.x + (fixedAperture ? 0 : i % 2 ? 38 : -38),
            y: fragment.y - (fixedAperture ? 0 : 75),
            alpha: 0, delay: i * 105, duration: 1450, ease: 'Sine.easeIn', onComplete: () => fragment.destroy()
        });
        const x = kelp.x + Math.sin(i * 2.3) * kelp.displayWidth * 0.3;
        const y = kelp.y - kelp.displayHeight / 2 + i * kelp.displayHeight / strips;
        scene.time.delayedCall(i * 105, () => waterRipple(scene, x, y, kelp.depth + 1, 0xadffd1, 0.23));
    }
    scene.time.delayedCall(2800, done);
}

/** Every authored blocker layer finishes before the passage receipt is delivered. */
export function dissolveUnderwaterKelpLayers(
    scene: Phaser.Scene,
    layers: Phaser.GameObjects.Image[],
    done: () => void,
): void {
    const pending = new Set(layers);
    if (!pending.size) { done(); return; }
    let delivered = false;
    for (const layer of layers) {
        dissolveUnderwaterKelp(scene, layer, () => {
            pending.delete(layer);
            if (!pending.size && !delivered) { delivered = true; done(); }
        });
    }
}
