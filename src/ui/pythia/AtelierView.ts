import Phaser from 'phaser';
import { circleMusic, sceneCue } from '../../audio/SceneAudioPlugin';
import type { SceneBuilder } from '../../systems/SceneBuilder';
import { WorkshopVisit } from './WorkshopVisit';
import { AtelierArt } from './art';
import { workshopLayout } from './WorkshopLayout';
import { openAtelier, type WorkshopActions } from './atelier.js';
import { playRitual } from './RitualRoom';
import { Stage, W, H } from './scenery';
import { RITUAL_SITES } from '../../systems/puzzles/RitualNetwork';
import { LAKE_SITES } from '../../systems/SilverpondRituals';
import './atelier.css';

function canvas(parent: HTMLElement, width: number, height: number) {
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    layer.setAttribute('aria-hidden', 'true');
    parent.append(layer);
    return layer;
}
function buttons(parent: HTMLElement) {
    const layer = document.createElement('div');
    layer.className = 'pythia-targets';
    parent.append(layer);
    return layer;
}

/** One Phaser-managed DOM element, scaled and centred by the same camera as the game.
 * The scene update loop owns both canvases, including pause, shutdown and co-op handoff. */
export async function showAtelier(
    scene: Phaser.Scene,
    builder: SceneBuilder,
    lifetime: AbortController,
    commands: WorkshopActions,
    intro?: (done: () => void) => void,
) {
    const visit = new WorkshopVisit(scene);
    const { signal } = lifetime,
        layout = workshopLayout(builder, visit.lake),
        { host } = layout;
    const accelerated = scene.game.renderer.type === Phaser.WEBGL;
    const art = new AtelierArt(accelerated, scene.game);
    const network = visit.network;
    const known = (visit.lake ? LAKE_SITES : RITUAL_SITES).filter((site) => network.discoveredSiteIds.includes(site.id));
    await art.prepare(known, visit.readers.length === 2, network.forestCrystalLocated, visit.lake);
    if (signal.aborted) return;
    if (visit.lake) {
        // Use the very same two emblems seen by the bell in the playable room.
        art.images['seal-shell'] = scene.textures.get('underwater-pearl-shell').getSourceImage() as HTMLImageElement;
        art.images['seal-current'] = scene.textures.get('underwater-pump-impeller').getSourceImage() as HTMLImageElement;
    } else {
        art.images['guide-speaker-idle'] = scene.textures.get(layout.replayArt.idle).getSourceImage() as HTMLImageElement;
        art.images['guide-speaker-lit'] = scene.textures.get(layout.replayArt.lit).getSourceImage() as HTMLImageElement;
    }

    const root = document.createElement('section');
    root.className = 'pythia-atelier';
    root.setAttribute('aria-label', 'Pythiina dílna');
    root.style.width = host.width + 'px';
    root.style.height = host.height + 'px';
    // Keep numerals and controls at device resolution. On touch screens the
    // separate, full-screen lighting passes only need the displayed CSS width.
    const display = Math.ceil(scene.game.canvas.getBoundingClientRect().width);
    const lightWidth = matchMedia('(pointer: coarse)').matches ? Math.max(960, display) : Infinity;
    const backdropWidth = Math.min(1280, lightWidth);
    const backdrop = canvas(root, backdropWidth, Math.round(backdropWidth * 9 / 16));
    const pixels = Math.ceil(display * window.devicePixelRatio);
    const width = Math.max(960, Math.min(accelerated ? 1920 : 1280, pixels));
    const sheet = canvas(root, width, Math.round((width * 9) / 16));
    const targets = buttons(root);
    const stage = document.createElement('div');
    stage.className = 'pythia-stage';
    stage.style.transform = 'scale(' + Math.min(host.width / W, host.height / H) + ')';
    stage.hidden = true;
    root.append(stage);
    const ritualWidth = Math.min(width, W),
        ritualHeight = Math.round((H * ritualWidth) / W);
    const landscapeWidth = Math.min(ritualWidth, lightWidth);
    const landscape = canvas(stage, landscapeWidth, Math.round(H * landscapeWidth / W));
    const front = canvas(stage, ritualWidth, ritualHeight);
    const touch = buttons(stage);
    const ctx = front.getContext('2d')!;
    ctx.scale(ritualWidth / W, ritualHeight / H);
    const container = scene.add.dom(host.x, host.y, root).setName('pythiaAtelier').setDepth(host.depth);
    let room: ReturnType<typeof playRitual> | undefined;
    let world: Stage | undefined;
    const hide = scene.registry.get('hidePythiaWords') === true;
    let last = 0;
    const draw = openAtelier({ root, sheet, backdrop, targets, accelerated, hide, signal }, visit, art, layout, {
        ...commands,
        repeatWelcome() { if (commands.replayRitual) showWelcome(commands.replayRitual); },
        webMusic(active) { sceneCue(scene, active ? circleMusic : undefined); },
        ritual(site, round, close) {
            // Lake layers render into the same foreground compositor as the web.
            // Avoid compiling the forest shader or reserving a second GPU context here.
            world ??= new Stage(landscape, stage, accelerated && !visit.lake, art.images, ctx);
            room = playRitual(stage, touch, world, ctx, art.images, visit, round, site, layout.ritual, hide, (toHeart) => {
                room?.destroy();
                room = undefined;
                stage.hidden = true;
                sheet.hidden = targets.hidden = false;
                close(toHeart);
                last = 0;
            });
            sceneCue(scene, circleMusic);
            root.dataset.page = 'ritual';
            stage.hidden = false;
            sheet.hidden = targets.hidden = true;
            room.render(performance.now() / 1000);
        },
    });
    const tick = () => {
        const now = performance.now() / 1000;
        if (document.hidden || root.inert || now - last < 1 / (accelerated ? 40 : 30)) return;
        last = now;
        if (room) room.render(now);
        else draw(now);
    };
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
    signal.addEventListener(
        'abort',
        () => {
            scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
            room?.destroy();
            if (accelerated) {
                for (const layer of [backdrop, landscape]) {
                    if (layer === landscape && (!world || visit.lake)) continue;
                    layer.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
                }
            }
            root.remove();
        },
        { once: true },
    );
    if (intro) showWelcome(intro);

    function showWelcome(present: (done: () => void) => void) {
        if (root.inert || signal.aborted) return;
        root.inert = true;
        container.setVisible(false);
        // DOM is above Phaser. Use the same room planes beneath its first-visit picture guide.
        const key = 'pythia-welcome';
        const still = document.createElement('canvas');
        still.width = 1920;
        still.height = 1080;
        const paper = still.getContext('2d')!;
        for (let i = 0; i < 5; i++) paper.drawImage(art.images['a' + i], 0, 0);
        paper.drawImage(sheet, 0, 0, still.width, still.height);
        scene.textures.addCanvas(key, still);
        const painting = scene.add
            .image(host.x, host.y, key)
            .setScale(Math.min(host.width / still.width, host.height / still.height))
            .setDepth(host.depth);
        const clear = () => {
            painting.destroy();
            if (scene.textures.exists(key)) scene.textures.remove(key);
        };
        signal.addEventListener('abort', clear, { once: true });
        present(() => {
            if (signal.aborted) return;
            signal.removeEventListener('abort', clear);
            clear();
            root.inert = false;
            container.setVisible(true);
        });
    }
}
