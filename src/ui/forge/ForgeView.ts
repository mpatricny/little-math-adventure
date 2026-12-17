import Phaser from 'phaser';
import { SceneBuilder } from '../../systems/SceneBuilder';
import { GameStateManager } from '../../systems/GameStateManager';
import { CoopSessionManager } from '../../systems/CoopSessionManager';
import { canHear, chapterSpeech } from '../../audio/ChapterSpeech';
import { CATACOMB_FOX_PET } from '../../systems/CatacombPetProgress';
import { forgeSession } from '../../systems/forge/ForgeSession';
import manifest from '../../data/forge-art.json';
import common from '../../data/pythia-art.json';
import motion from '../pythia/windows.json';
import { loadFonts } from '../pythia/art';
import { attachBench } from './bench.js';
import '../pythia/atelier.css';

export async function showForge(scene: Phaser.Scene, signal: AbortSignal, petId?: string) {
    const builder = new SceneBuilder(scene);
    builder.buildScene('GeodeWorkshop');
    const read = (id: string, scale = 960 / 1280) => {
        const obj = builder.get<Phaser.GameObjects.Container>(id)!;
        const def = builder.getElementDef(id)!;
        return {
            x: obj.x * scale,
            y: obj.y * scale,
            w: def.width! * scale,
            h: def.height! * scale,
            depth: obj.depth,
        };
    };
    const host = read('forgeHost', 1);
    const game = GameStateManager.getInstance(),
        coop = CoopSessionManager.getInstance();
    const current = game.getPlayer(),
        slot = game.getActiveSlotIndex();
    const active = () =>
        !signal.aborted && game.getPlayer() === current && game.getActiveSlotIndex() === slot;
    const mastery =
        (coop.isCoopActive() &&
            (coop.getActivePlayer() === 'A' ? coop.getPlayerAMasteryData() : coop.getPlayerBMasteryData())) ||
        game.getMasteryData();
    const save = () => {
        if (active()) game.save();
    };
    const lake = scene.scene.key === 'SilverpondCrystalForgeMockScene';
    const model = forgeSession(current, mastery, save);
    const pictures: Record<string, HTMLImageElement> = {};
    const load = async (name: string, url: string) => {
        const im = new Image();
        im.src = url;
        await im.decode();
        pictures[name] = im;
    };
    const shared = ['mana', 'play-light', 'loop-light', 'purse'];
    for (const p of model.animals) {
        Object.assign(p, { m: motion[p.id as keyof typeof motion] });
        if (p.known) shared.push('idle-' + p.id);
    }
    await Promise.all([
        loadFonts(),
        ...Object.entries(manifest).map(([k, path]) => load(k, '/assets/ui/forge/' + path)),
        ...shared.map((k) => load(k, '/assets/ui/pythia/' + common[k as keyof typeof common])),
    ]);
    if (!active()) return;
    save();
    const root = document.createElement('section');
    root.className = 'pythia-atelier geode-forge';
    root.setAttribute('aria-label', 'Brusírna');
    root.style.width = host.w + 'px';
    root.style.height = host.h + 'px';
    const art = document.createElement('canvas'),
        controls = document.createElement('div');
    art.width = scene.game.renderer.type === Phaser.WEBGL ? 1920 : 1280;
    art.height = (art.width * 9) / 16;
    controls.className = 'pythia-targets';
    root.append(art, controls);
    scene.add.dom(host.x, host.y, root).setName('geodeForge').setDepth(host.depth);
    const leave = (name: string, data: object = {}) => {
        if (!active() || root.inert) return;
        root.inert = true;
        scene.scene.start(name, data);
    };
    const draw = attachBench({
        root,
        art,
        controls,
        pictures,
        scene: { get: read },
        model,
        signal,
        speak(event, shown, id) {
            if (lake) return;
            const valid = () => active() && !root.inert && shown();
            if (event === 'demo') chapterSpeech(scene, 'p02', { delay: 860, valid });
            else if (event === 'split') chapterSpeech(scene, 'p05', { delay: 750, valid });
            else if (id === CATACOMB_FOX_PET && canHear(current, 'h03')) {
                chapterSpeech(scene, 'h03', { delay: 1790, valid });
            } else chapterSpeech(scene, 'p03', { delay: 1750, valid });
        },
        blind: scene.registry.get('hidePythiaWords') === true,
        actions: {
            petId,
            town: () => leave('TownScene'),
            book: (id) => leave('PythiaWorkshopScene', { ritualPetId: id }),
            swap: !coop.isCoopActive()
                ? undefined
                : () => {
                      if (!active() || root.inert) return;
                      root.inert = true;
                      if (coop.getActivePlayer() === 'A') coop.activatePlayerB();
                      else coop.activatePlayerA();
                      scene.scene.restart({});
                  },
        },
    });
    let last = 0;
    const tick = () => {
        const t = performance.now() / 1000;
        if (!active() || root.inert || t - last < 1 / 45) return;
        last = t;
        draw(t);
    };
    signal.addEventListener(
        'abort',
        () => {
            scene.events.off(Phaser.Scenes.Events.POST_UPDATE, tick);
            root.remove();
        },
        { once: true },
    );
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, tick);
    tick();
}
