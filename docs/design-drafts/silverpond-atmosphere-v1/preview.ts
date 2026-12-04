import Phaser from 'phaser';
import assets from '../../../public/assets/data/assets.json';
import layouts from '../../../public/assets/data/scenes.json';
import textures from '../../../public/assets/data/textures.json';
import { SceneBuilder } from '../../../src/systems/SceneBuilder';
import { SilverpondTownAtmosphere } from '../../../src/ui/SilverpondTownAtmosphere';

const ids = new Set(['background', 'townAtmosphereHost', 'forgeSmokeHost', 'townSurfaceMaskHost', 'waterWheelHost']);
const layout = layouts.scenes.SilverpondTownMockScene;
const elements = layout.elements.filter(element => ids.has(element.id));
let mode = 'motion', paused = false, particles = true;
class Preview extends Phaser.Scene {
    builder!: SceneBuilder;
    atmosphere!: SilverpondTownAtmosphere;
    ready = false;
    constructor() { super('SilverpondAtmospherePreview'); }
    preload(): void {
        for (const element of elements) {
            const def = element.asset.split('.').reduce((value: any, part) => value[part], assets);
            if (def.texture) this.load.image(def.texture, `/assets/${textures.images[def.texture as keyof typeof textures.images]}`);
        }
    }
    create(): void {
        this.cache.json.add('assets', assets);
        this.cache.json.add('scenes', { scenes: { SilverpondAtmospherePreview: { viewport: layout.viewport, elements } } });
        this.builder = new SceneBuilder(this);
        this.builder.buildScene('SilverpondAtmospherePreview');
        this.atmosphere = new SilverpondTownAtmosphere(this, this.builder);
        this.ready = true;
        applyMode();
    }
}
const scene = new Preview();
const game = new Phaser.Game({ type: new URLSearchParams(location.search).get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'stage', width: 1280, height: 720, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false, powerPreference: 'high-performance' }, audio: { noAudio: true }, scene });
function applyMode(): void {
    if (!scene.ready) return;
    const moving = mode === 'motion', fx = scene.atmosphere.backdrop;
    document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    document.querySelector<HTMLImageElement>('#original')!.hidden = mode !== 'original';
    fx?.shader?.setVisible(moving);
    scene.builder.get<Phaser.GameObjects.Image>('background')!.setVisible(!moving || !fx?.shader);
    scene.atmosphere.wheel.setVisible(moving);
    fx?.particles.forEach(p => p.image.setVisible(moving && particles));
    if (moving && !paused) scene.scene.resume(); else scene.scene.pause();
}
document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.mode!; applyMode();
}));
document.querySelector('#pause')!.addEventListener('click', event => {
    paused = !paused;
    (event.currentTarget as HTMLButtonElement).textContent = paused ? 'Pokračovat' : 'Pozastavit';
    applyMode();
});
document.querySelector('#particles')!.addEventListener('change', event => {
    particles = (event.target as HTMLInputElement).checked; applyMode();
});
document.querySelector('#full')!.addEventListener('click', () => {
    if (document.fullscreenElement) void document.exitFullscreen(); else void document.querySelector('main')!.requestFullscreen();
});
const timer = setInterval(() => {
    if (!scene.ready) return;
    document.querySelector('#status')!.textContent = `${scene.atmosphere.backdrop?.shader ? 'WebGL' : 'Canvas / úsporný'} · ${Math.round(game.loop.actualFps)} fps`;
}, 500);
window.addEventListener('pagehide', () => { clearInterval(timer); game.destroy(true); }, { once: true });
(window as any).__SILVERPOND_PREVIEW__ = { game, scene };
