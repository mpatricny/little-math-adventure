import Phaser from 'phaser';
import assets from '../../../public/assets/data/assets.json';
import layouts from '../../../public/assets/data/scenes.json';
import textures from '../../../public/assets/data/textures.json';
import { SceneBuilder } from '../../../src/systems/SceneBuilder';
import { waterHost } from '../../../src/ui/SceneLayoutHost';
import { UnderwaterLivingBackdrop } from '../../../src/ui/UnderwaterLivingBackdrop';
import { UnderwaterBellMotion } from '../../../src/ui/UnderwaterBellMotion';

// Review scene using exactly the game's assets, editor layout and renderer; no save system or API.
const lake = new URLSearchParams(location.search).get('room') === 'lake';
const backgroundKey = lake ? 'underwater-lake-heart-bg' : 'underwater-bell-bg';
const layout = lake ? layouts.scenes.UnderwaterLakeHeart : layouts.scenes.UnderwaterBellHub;
const ids = new Set(['background', 'waterEffectsHost', 'bellCleanPlateHost', 'bellArtHost', 'bellAtmosphereMaskHost', 'bellRayCleanPlateHost']);
const elements = layout.elements.filter(element => ids.has(element.id) || /^(?:bubbleVent|bell(?:Bubble|.*Flow))/.test(element.id));
let mode: 'motion' | 'clean' | 'original' = 'motion';
let paused = false;
let particles = true;

class BellBackdropPreview extends Phaser.Scene {
    builder!: SceneBuilder;
    backdrop?: UnderwaterLivingBackdrop;
    bell?: UnderwaterBellMotion;
    ready = false;

    constructor() { super('BellBackdropPreview'); }
    preload(): void {
        const keys = new Set<string>();
        elements.forEach(element => {
            const def = element.asset.split('.').reduce((value: any, part) => value[part], assets);
            if (def.texture) keys.add(def.texture);
        });
        keys.forEach(key => this.load.image(key, `/assets/${textures.images[key as keyof typeof textures.images]}`));
    }
    create(): void {
        this.cache.json.add('assets', assets);
        this.cache.json.add('scenes', { scenes: { BellBackdropPreview: { viewport: layout.viewport, elements } } });
        this.builder = new SceneBuilder(this);
        this.builder.buildScene('BellBackdropPreview');
        this.backdrop = UnderwaterLivingBackdrop.create(this, this.builder, backgroundKey, waterHost(this.builder, 'waterEffectsHost')) ?? undefined;
        this.backdrop?.setArrivalFlow('shrine_return', true);
        this.backdrop?.setArrivalFlow('chamber_return', true);
        const bell = this.builder.get<Phaser.GameObjects.Image>('bellArtHost');
        if (bell) this.bell = new UnderwaterBellMotion(this, bell);
        this.ready = true;
        applyMode();
    }
}

const scene = new BellBackdropPreview();
const game = new Phaser.Game({
    type: new URLSearchParams(location.search).get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'stage', width: 1280, height: 720,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' },
    audio: { noAudio: true }, scene,
});

function applyMode(): void {
    if (!scene.ready) return;
    const moving = mode === 'motion', fx = scene.backdrop;
    document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    (document.querySelector('#original') as HTMLImageElement).hidden = mode !== 'original';
    if (fx?.shader) fx.shader.setVisible(moving);
    scene.builder.get<Phaser.GameObjects.Image>('background')!.setVisible(!moving || !fx?.shader);
    for (const { image } of [...(fx?.bubbles ?? []), ...(fx?.motes ?? [])]) image.setVisible(moving && particles);
    if (moving && !paused) scene.scene.resume(); else scene.scene.pause();
    (document.querySelector('#pause') as HTMLButtonElement).disabled = !moving;
    (document.querySelector('#ring') as HTMLButtonElement).disabled = !moving || paused;
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.mode as typeof mode;
    applyMode();
}));
document.querySelector('#pause')!.addEventListener('click', event => {
    paused = !paused;
    const button = event.currentTarget as HTMLButtonElement;
    button.textContent = paused ? 'Pokračovat' : 'Pozastavit';
    button.setAttribute('aria-pressed', String(paused));
    applyMode();
});
document.querySelector('#particles')!.addEventListener('change', event => {
    particles = (event.target as HTMLInputElement).checked;
    applyMode();
});
document.querySelector('#ring')!.addEventListener('click', () => scene.bell?.ring());
const compare = document.querySelector<HTMLAnchorElement>('#compare')!;
compare.href = lake ? './' : './?room=lake';
compare.textContent = lake ? 'Zvonice' : 'U draka';
if (lake) {
    document.querySelector('header strong')!.textContent = 'Srdce jezera';
    document.querySelector<HTMLButtonElement>('#ring')!.hidden = true;
    document.querySelector<HTMLImageElement>('#original')!.src = `/assets/${textures.images[backgroundKey]}`;
}
document.querySelector('#full')!.addEventListener('click', () => {
    const stage = document.querySelector('main')!;
    if (document.fullscreenElement) void document.exitFullscreen(); else void stage.requestFullscreen();
});
const status = window.setInterval(() => {
    if (!scene.ready) return;
    const renderer = scene.backdrop?.shader ? 'WebGL' : game.renderer.type === Phaser.CANVAS ? 'Canvas' : 'Úsporný režim';
    document.querySelector('#status')!.textContent = `${renderer} · ${Math.round(game.loop.actualFps)} fps · ${scene.backdrop?.bubbles.length ?? 0} bublin`;
}, 500);
window.addEventListener('pagehide', () => { window.clearInterval(status); game.destroy(true); }, { once: true });
(window as any).__BELL_PREVIEW__ = { game, scene, get mode() { return mode; }, applyMode };
