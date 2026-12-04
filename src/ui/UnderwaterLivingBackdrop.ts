import Phaser from 'phaser';
import profiles from '../data/underwater-backdrops.json';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { waterHost, type WaterHost } from './SceneLayoutHost';
import {
    BACKDROP_CYCLE, BUBBLE_TEXTURE, MOTE_TEXTURE, NOISE_MAP, RAY_MAP, SWAY_MAP, TAU,
    bubblePose, buildNoiseMap, buildRayMap, buildSwayMap, causticTimes, createBubbles, createMotes, motePose,
    paintBubble, paintMote, rayEnvelope, seededRandom,
    type BackdropProfile, type BackdropFlow, type BubbleSpec, type MoteSpec, type ParticlePose,
} from './UnderwaterBackdropModel';
import { LIVING_BACKDROP_FRAGMENT } from './UnderwaterBackdropShader';

const PROFILES = profiles as unknown as Record<string, BackdropProfile>;
const NOISE_KEY = 'underwater-backdrop-noise', RAY_KEY = 'underwater-backdrop-rays', MOTE_KEY = 'underwater-backdrop-mote';
const BUBBLE_KEY = 'underwater-backdrop-bubble', SMALL_BUBBLE_KEY = 'underwater-backdrop-bubble-small';
const DEFAULT_REGIONS = 'underwater-backdrop-unmasked';
/** Bubbles below this radius use the texture with the thicker rim. */
const SMALL_BUBBLE = 2.6;
/** Seconds of sustained low frame rate before the shader gives way to the painted still. */
const SLOW_SECONDS = 3, SLOW_FPS = 28, WARM_UP_SECONDS = 2, PAUSE_GAP_SECONDS = 5;

function canvasTexture(scene: Phaser.Scene, key: string, width: number, height: number, paint: () => Uint8ClampedArray): void {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, width, height)!;
    const image = texture.context.createImageData(width, height);
    image.data.set(paint());
    texture.context.putImageData(image, 0, 0);
    texture.refresh();
}

/**
 * Brings a painted underwater background to life without shipping any animation frames.
 *
 * WebGL: a shader repaints the artwork (swaying plants, light rays, drifting light, caustics).
 * Every renderer: bubbles rise from the vents placed in the scene layout. Canvas (TV mode) keeps
 * the painted still and a thinner bubble set, and so does any device that cannot hold the frame rate.
 */
export class UnderwaterLivingBackdrop {
    private static shaderTooSlow = false;
    private static compositionSerial = 0;

    /** Null when this background has no profile or the player asked for reduced motion. */
    static create(scene: Phaser.Scene, builder: SceneBuilder, backgroundKey: string, effects: WaterHost): UnderwaterLivingBackdrop | null {
        const profile = PROFILES[backgroundKey];
        if (!profile || !builder.get('background') || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
        return new UnderwaterLivingBackdrop(scene, builder, backgroundKey, profile, effects);
    }

    shader?: Phaser.GameObjects.Shader;
    readonly bubbles: Array<{ spec: BubbleSpec; image: Phaser.GameObjects.Image }> = [];
    readonly motes: Array<{ spec: MoteSpec; image: Phaser.GameObjects.Image }> = [];
    private readonly background: Phaser.GameObjects.Image;
    private readonly pose: ParticlePose = { x: 0, y: 0, radius: 0, alpha: 0 };
    /** Artwork pixels to scene pixels. */
    private readonly unit: number;
    private frames = 0;
    private windowStart = 0;
    private warmUntil = 0;
    private slowSeconds = 0;
    private elapsed = 0;
    private compositeKey?: string;
    private originalTexture: string;
    private layers: Array<{ image: Phaser.GameObjects.Image; visible: boolean }> = [];
    private flows: Array<{ spec: BackdropFlow; host: WaterHost; active: boolean }> = [];

    private constructor(private scene: Phaser.Scene, builder: SceneBuilder, backgroundKey: string,
        private profile: BackdropProfile, effects: WaterHost) {
        this.background = builder.get<Phaser.GameObjects.Image>('background')!;
        this.originalTexture = this.background.texture.key;
        const art = waterHost(builder, 'background');
        this.unit = art.width / profile.art.width;
        this.composeBase(builder, art);
        this.flows = (profile.flows ?? []).map(spec => ({ spec, host: waterHost(builder, spec.host), active: !spec.arrival }));
        const webgl = scene.game.renderer.type === Phaser.WEBGL;
        this.createParticles(builder, art, effects, webgl);
        if (webgl && !UnderwaterLivingBackdrop.shaderTooSlow) {
            try {
                this.createShader(backgroundKey, art, builder);
            } catch (error) {
                // An unsupported GPU keeps the painted still; the room stays fully playable.
                console.warn('[UnderwaterLivingBackdrop] Shader unavailable, using the still background.', error);
                this.dropShader();
            }
        }
        this.windowStart = this.seconds();
        this.warmUntil = this.windowStart + WARM_UP_SECONDS;
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
        this.update();
    }

    /** A single upload at room creation; Canvas and WebGL see the same erased-bell clean plate. */
    private composeBase(builder: SceneBuilder, art: WaterHost): void {
        if (!this.profile.baseLayers?.length) return;
        this.layers = this.profile.baseLayers.map(id => {
            const image = builder.get<Phaser.GameObjects.Image>(id);
            if (!image) throw new Error(`Missing underwater background layer: ${id}`);
            return { image, visible: image.visible };
        });
        this.compositeKey = `underwater-backdrop-composite-${++UnderwaterLivingBackdrop.compositionSerial}`;
        const texture = this.scene.textures.createCanvas(this.compositeKey, this.profile.art.width, this.profile.art.height)!;
        const context = texture.context;
        const left = art.x - art.width / 2, top = art.y - art.height / 2;
        for (const layer of [this.background, ...this.layers.filter(layer => layer.visible).map(layer => layer.image)]
            .sort((a, b) => a.depth - b.depth)) {
            const frame = layer.frame;
            context.save();
            context.translate((layer.x - left) / this.unit, (layer.y - top) / this.unit);
            context.rotate(layer.rotation);
            context.scale(layer.scaleX / this.unit, layer.scaleY / this.unit);
            context.globalAlpha = layer.alpha;
            context.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
                -layer.displayOriginX, -layer.displayOriginY, frame.cutWidth, frame.cutHeight);
            context.restore();
        }
        texture.refresh();
        this.layers.forEach(layer => layer.image.setVisible(false));
        this.background.setTexture(this.compositeKey);
    }

    /** Existing room progression owns whether a return current is active. */
    setArrivalFlow(id: string, active: boolean): void {
        this.flows.forEach(flow => { if (flow.spec.arrival === id) flow.active = active; });
    }

    private destroy(): void {
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
        this.shader?.destroy();
        this.shader = undefined;
        for (const { image } of [...this.bubbles, ...this.motes]) if (image.scene) image.destroy();
        if (this.background.scene) this.background.setTexture(this.originalTexture).setVisible(true);
        this.layers.forEach(layer => { if (layer.image.scene) layer.image.setVisible(layer.visible); });
        if (this.compositeKey) this.scene.textures.remove(this.compositeKey);
    }

    private createParticles(builder: SceneBuilder, art: WaterHost, effects: WaterHost, webgl: boolean): void {
        const { scene, profile } = this;
        canvasTexture(scene, BUBBLE_KEY, BUBBLE_TEXTURE.size, BUBBLE_TEXTURE.size, () => paintBubble(4.5));
        canvasTexture(scene, SMALL_BUBBLE_KEY, BUBBLE_TEXTURE.size, BUBBLE_TEXTURE.size, () => paintBubble(1.8));
        const random = seededRandom(7);
        // Vents are layout hosts, so their position, reach and depth are tuned in the scene editor.
        const vents = profile.bubbles.vents.map(vent => builder.getElementDef(vent.host) ? waterHost(builder, vent.host) : undefined);
        // Canvas draws every bubble separately; a lighter set keeps TV mode smooth.
        for (const spec of createBubbles(profile.bubbles, vents, effects, random, webgl ? 1 : 0.4)) {
            const image = scene.add.image(spec.x, spec.y, spec.radius < SMALL_BUBBLE ? SMALL_BUBBLE_KEY : BUBBLE_KEY)
                .setDepth(spec.depth).setName('underwaterBackdropBubble');
            this.bubbles.push({ spec, image });
        }
        if (!webgl) return;
        canvasTexture(scene, MOTE_KEY, MOTE_TEXTURE.size, MOTE_TEXTURE.size, paintMote);
        const left = art.x - art.width / 2, top = art.y - art.height / 2;
        const light = (x: number, y: number) => rayEnvelope(profile, (x - left) / this.unit, (y - top) / this.unit);
        for (const spec of createMotes(profile.bubbles.motes, effects, light, random)) {
            const image = scene.add.image(spec.x, spec.y, MOTE_KEY).setDepth(effects.depth)
                .setBlendMode(Phaser.BlendModes.ADD).setName('underwaterBackdropMote');
            this.motes.push({ spec, image });
        }
    }

    private createShader(backgroundKey: string, art: WaterHost, builder: SceneBuilder): void {
        const { scene, profile } = this;
        const gl = (scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
        // The caustic pattern computes near 250.0; 16-bit floats would turn it into static.
        const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        if (!precision || precision.precision < 23) return;

        const swayKey = `${backgroundKey}-sway-map`;
        canvasTexture(scene, swayKey, SWAY_MAP.width, SWAY_MAP.height, () => buildSwayMap(profile, seededRandom(11)));
        canvasTexture(scene, NOISE_KEY, NOISE_MAP.width, NOISE_MAP.height, () => buildNoiseMap(seededRandom(23)));
        canvasTexture(scene, RAY_KEY, RAY_MAP.width, RAY_MAP.height, () => buildRayMap(seededRandom(37)));
        canvasTexture(scene, DEFAULT_REGIONS, 1, 1, () => new Uint8ClampedArray([255, 255, 0, 255]));

        const { light, gap, floor, sway, glows } = profile;
        const sun = profile.sunShafts;
        const sunPlate = sun ? builder.get<Phaser.GameObjects.Image>(sun.cleanPlateHost) : undefined;
        if (sun && !sunPlate) throw new Error(`Missing underwater ray plate: ${sun.cleanPlateHost}`);
        const sunBox = sun ? waterHost(builder, sun.cleanPlateHost) : art;
        const sunBeams = Array.from({ length: 6 }, (_, index) => sun?.beams[index] ?? [0, 0, 1, 0]).flat();
        const vec4 = (x = 0, y = 0, z = 0, w = 0) => ({ type: '4f', value: { x, y, z, w } });
        const glowShape = (index: number) => {
            const glow = glows[index];
            return glow ? vec4(glow.x, glow.y, glow.radiusX, glow.radiusY) : vec4(0, 0, 1, 1);
        };
        const base = new Phaser.Display.BaseShader('underwater-living-backdrop', LIVING_BACKDROP_FRAGMENT, undefined, {
            uArt: { type: '2f', value: { x: profile.art.width, y: profile.art.height } },
            uSwayMap: vec4(SWAY_MAP.maxAmplitude, SWAY_MAP.phaseMin, SWAY_MAP.phaseRange, sway.limit),
            uStrength: vec4(sway.gain, light.strength, profile.dapple.strength, floor.strength),
            uLight: vec4(light.origin[0], light.origin[1], light.spread, light.depthFade),
            uLightColor: { type: '3f', value: { x: light.color[0], y: light.color[1], z: light.color[2] } },
            uGap: vec4(gap.top[0], gap.bottom[0], gap.bottom[1], gap.strength),
            uGapWidth: { type: '2f', value: { x: gap.width[0], y: gap.width[1] } },
            uFloor: vec4(floor.horizon, floor.start, floor.full, floor.centerX),
            uFloorShape: { type: '3f', value: { x: floor.depth, y: floor.cell, z: floor.stretch } },
            uGlow0: glowShape(0), uGlow0Color: vec4(),
            uGlow1: glowShape(1), uGlow1Color: vec4(),
            uPhase: vec4(), uPhase2: vec4(),
            uRegions: { type: 'sampler2D', value: null },
            uSunPlate: { type: 'sampler2D', value: null },
            uSunPlateBox: vec4((sunBox.x - sunBox.width / 2 - art.x + art.width / 2) / this.unit,
                (sunBox.y - sunBox.height / 2 - art.y + art.height / 2) / this.unit,
                sunBox.width / this.unit, sunBox.height / this.unit),
            uSunStyle: vec4(sun?.strength ?? 0, sun?.drift ?? 0),
            uSunPhase: vec4(),
            uSunBeams: { type: '4fv', value: sunBeams },
            uAtmosphere: vec4(light.angle ?? 0, profile.regionTexture ? 1 : 0, profile.surface?.strength ?? 0, profile.surface?.depth ?? 1),
            uFloorEnd: { type: '2f', value: { x: floor.end?.[0] ?? profile.art.height + 1, y: floor.end?.[1] ?? profile.art.height + 2 } },
            uFlow0Shape: vec4(), uFlow0: vec4(), uFlow0Motion: vec4(),
            uFlow1Shape: vec4(), uFlow1: vec4(), uFlow1Motion: vec4(),
            uFlow2Shape: vec4(), uFlow2: vec4(), uFlow2Motion: vec4(),
            uDappleOutside: { type: '1f', value: profile.dapple.outsideMask ?? 0 },
            uCaustic: { type: '1fv', value: [0, 0, 0, 0, 0] },
        });
        const shader = scene.add.shader(base, art.x, art.y, art.width, art.height)
            .setDepth(art.depth).setName('underwaterLivingBackdrop');
        // Bind the existing GPU textures directly. Shader.setSampler2D would re-upload them with
        // REPEAT wrapping, which WebGL 1 rejects for the non-power-of-two artwork other objects share.
        [this.compositeKey ?? backgroundKey, swayKey, NOISE_KEY, RAY_KEY].forEach((key, index) => {
            shader.uniforms[`iChannel${index}`].value = scene.textures.getFrame(key).glTexture;
        });
        shader.uniforms.uRegions.value = scene.textures.getFrame(profile.regionTexture ?? DEFAULT_REGIONS).glTexture;
        shader.uniforms.uSunPlate.value = (sunPlate?.frame ?? scene.textures.getFrame(DEFAULT_REGIONS)).glTexture;
        for (let index = 0; index < this.flows.length && index < 3; index++) {
            const { host, spec } = this.flows[index];
            const shape = shader.uniforms[`uFlow${index}Shape`].value;
            shape.x = (host.x - host.width / 2 - art.x + art.width / 2) / this.unit;
            shape.y = (host.y - host.height / 2 - art.y + art.height / 2) / this.unit;
            shape.z = host.width / this.unit; shape.w = host.height / this.unit;
            const flow = shader.uniforms[`uFlow${index}`].value;
            flow.x = spec.direction[0]; flow.y = spec.direction[1]; flow.z = spec.wavelength;
            const motion = shader.uniforms[`uFlow${index}Motion`].value;
            motion.x = spec.refraction ?? 0.65; motion.y = spec.contrast ?? 0.09;
        }
        this.shader = shader;
        this.background.setVisible(false);
    }

    private dropShader(): void {
        this.shader?.destroy();
        this.shader = undefined;
        this.background.setVisible(true);
    }

    /** The game loop's clock: unlike the scene clock it is already current while the scene is being created. */
    private seconds(): number {
        return this.scene.game.loop.time / 1000;
    }

    private update(_time = 0, delta = 0): void {
        // UPDATE is suspended with the scene. Hidden tabs and resumed overlays cannot jump the animation.
        if (!document.hidden) this.elapsed += Math.min(Math.max(delta, 0), 250) / 1000;
        const seconds = this.elapsed, pose = this.pose;
        for (const { spec, image } of this.bubbles) {
            bubblePose(spec, seconds * (this.profile.bubbles.timeScale ?? 1), pose);
            image.setPosition(pose.x, pose.y).setScale(pose.radius * this.unit / BUBBLE_TEXTURE.radius).setAlpha(pose.alpha * (this.profile.bubbles.alpha ?? 0.85));
        }
        for (const { spec, image } of this.motes) {
            motePose(spec, seconds, pose);
            image.setPosition(pose.x, pose.y).setScale(pose.radius * this.unit * (this.profile.bubbles.moteScale ?? 1) / MOTE_TEXTURE.sigma)
                .setAlpha(Math.min(1, pose.alpha * (this.profile.bubbles.moteAlpha ?? 1)));
        }
        if (!this.shader) return;
        this.animateShader(seconds * (this.profile.timeScale ?? 1));
        this.watchFrameRate(this.seconds());
    }

    private animateShader(seconds: number): void {
        const uniforms = this.shader!.uniforms;
        // Wrapped in JavaScript: the GPU only ever sees small angles, however long the room stays open.
        const turn = (period: number) => TAU * ((seconds / period) % 1);
        const main = turn(BACKDROP_CYCLE);
        // Unrelated periods: the sway, the rays and the light patches never fall back into step.
        const phase = uniforms.uPhase.value, phase2 = uniforms.uPhase2.value;
        phase.x = main; phase.y = turn(3.1); phase.z = turn(6.7); phase.w = turn(3.7);
        phase2.x = turn(7.9); phase2.y = turn(4.3); phase2.z = (seconds / BACKDROP_CYCLE) % 1;
        const sunPhase = uniforms.uSunPhase.value;
        sunPhase.x = turn(8.7); sunPhase.y = turn(13.1); sunPhase.z = turn(10.3); sunPhase.w = turn(6.1);
        causticTimes(turn(6.4), uniforms.uCaustic.value);
        this.flows.forEach((flow, index) => {
            if (index >= 3) return;
            uniforms[`uFlow${index}`].value.w = flow.active ? flow.spec.strength : (flow.spec.idleStrength ?? 0);
            uniforms[`uFlow${index}Motion`].value.z = (seconds / (flow.spec.period ?? 4.1)) % 1;
        });
        const glows = this.profile.glows;
        for (let index = 0; index < 2 && index < glows.length; index++) {
            const glow = glows[index], tint = uniforms[`uGlow${index}Color`].value;
            const level = glow.strength * (0.5 + 0.32 * Math.sin(glow.pulse[0] * main + glow.pulse[1])
                + 0.18 * Math.sin(glow.pulse[2] * main + glow.pulse[3]));
            tint.x = glow.color[0] * level; tint.y = glow.color[1] * level; tint.z = glow.color[2] * level; tint.w = glow.core;
        }
    }

    /**
     * A full-screen shader is the first thing to give up when a device struggles. Frames are counted
     * here because the game loop's own figure is smoothed and would react several seconds late.
     */
    private watchFrameRate(seconds: number): void {
        this.frames++;
        const elapsed = seconds - this.windowStart;
        if (elapsed < 1) return;
        const fps = this.frames / elapsed;
        this.frames = 0;
        this.windowStart = seconds;
        // One long window means the scene was paused or the tab hidden; it says nothing about the GPU.
        const judged = elapsed < PAUSE_GAP_SECONDS && !document.hidden && seconds > this.warmUntil;
        this.slowSeconds = judged && fps < SLOW_FPS ? this.slowSeconds + 1 : 0;
        if (this.slowSeconds < SLOW_SECONDS) return;
        UnderwaterLivingBackdrop.shaderTooSlow = true;
        this.dropShader();
    }
}
