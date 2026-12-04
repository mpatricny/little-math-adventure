import Phaser from 'phaser';
import profiles from '../data/living-backdrops.json';
import {
    BACKDROP_CYCLE, NOISE_MAP, SKY_MAP, SWAY_MAP, TAU,
    buildNoiseMap, buildSkyMap, buildSwayMap, createParticles, glowPulse, particleLook, restingPose, seededRandom,
    type BackdropBox, type BackdropParticle, type BackdropProfile, type ParticlePose,
} from './LivingBackdropModel';
import { backdropBlocks, backdropFragment, backdropUniforms, type BackdropBlock } from './LivingBackdropShader';

const PROFILES = profiles as unknown as Record<string, BackdropProfile>;
const NOISE_KEY = 'living-backdrop-noise';
/** Seconds of sustained low frame rate before the shader gives way to the painted still. */
const SLOW_SECONDS = 3, SLOW_FPS = 28, WARM_UP_SECONDS = 2, PAUSE_GAP_SECONDS = 5;
/** Unrelated periods: no two effects ever fall back into step. */
const PERIODS = { swayFast: 3.1, dappleA: 7.9, dappleB: 4.3 } as const;

/** Where a scene draws the artwork. */
export interface BackdropStage {
    /** The painted still the shader replaces. */
    background: Phaser.GameObjects.Image;
    /** Where the artwork is drawn, in scene pixels; the shader takes its depth. */
    art: BackdropBox;
    /** Depth of the particles; by default one step in front of the artwork. */
    particleDepth?: number;
    /** Translate a painted emitter with its editor host, in artwork coordinates. */
    emitterOffsets?: Record<number, { x: number; y: number }>;
}

function canvasTexture(scene: Phaser.Scene, key: string, width: number, height: number, paint: () => Uint8ClampedArray): void {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, width, height)!;
    const image = texture.context.createImageData(width, height);
    image.data.set(paint());
    texture.context.putImageData(image, 0, 0);
    texture.refresh();
}

/**
 * Brings a painted background to life without shipping any animation frames.
 *
 * WebGL: a shader repaints the artwork (swaying trees and smoke, drifting light, wind in grass).
 * Every renderer: particles rise, fall and drift where the profile places them. Canvas (TV mode)
 * keeps the painted still and a thinner particle set, and so does any device that cannot hold the
 * frame rate. Which painting gets which effects is data: `src/data/living-backdrops.json`.
 */
export class LivingBackdrop {
    /** Shader variants this device proved too slow for; they stay off for the session. */
    private static readonly tooSlow = new Set<string>();

    /** Null when this artwork has no profile or the player asked for reduced motion. */
    static create(scene: Phaser.Scene, textureKey: string, stage: BackdropStage): LivingBackdrop | null {
        const profile = PROFILES[textureKey];
        if (!profile || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
        return new LivingBackdrop(scene, textureKey, profile, stage);
    }

    shader?: Phaser.GameObjects.Shader;
    readonly particles: Array<{ particle: BackdropParticle; image: Phaser.GameObjects.Image; scale: number }> = [];
    private readonly background: Phaser.GameObjects.Image;
    private readonly pose: ParticlePose = restingPose();
    private readonly blocks: BackdropBlock[];
    private readonly variant: string;
    /** Clouds set off from where they were painted, so their travel counts from the moment the scene opened. */
    private elapsed = 0;
    private frames = 0;
    private windowStart = 0;
    private warmUntil = 0;
    private slowSeconds = 0;
    private paused = false;
    private speed = 1;
    private intensity = 1;

    private constructor(private scene: Phaser.Scene, textureKey: string, private profile: BackdropProfile, stage: BackdropStage) {
        this.background = stage.background;
        const webgl = scene.game.renderer.type === Phaser.WEBGL;
        // ?backdropDebug tints every mask over the picture: the quickest way to find a misplaced plant.
        this.blocks = backdropBlocks(profile, new URLSearchParams(window.location.search).has('backdropDebug'));
        this.variant = this.blocks.join('+');
        this.createParticles(stage, webgl);
        if (webgl && this.blocks.length && !LivingBackdrop.tooSlow.has(this.variant)) {
            try {
                this.createShader(textureKey, stage.art);
            } catch (error) {
                // An unsupported GPU keeps the painted still; the scene stays fully playable.
                console.warn('[LivingBackdrop] Shader unavailable, using the still background.', error);
                this.dropShader();
            }
        }
        this.windowStart = this.seconds();
        this.warmUntil = this.windowStart + WARM_UP_SECONDS;
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this));
        this.update();
    }

    /** How many particles of one kind are on stage. */
    count(kind: BackdropParticle['kind']): number {
        return this.particles.filter(entry => entry.particle.kind === kind).length;
    }

    /** Scene-owned pause and focus; defaults preserve the original donor scenes. */
    setPlayback(paused: boolean, speed = 1, intensity = 1): void {
        if (this.paused !== paused) {
            this.windowStart = this.seconds(); this.warmUntil = this.windowStart + WARM_UP_SECONDS;
            this.frames = 0; this.slowSeconds = 0;
        }
        this.paused = paused; this.speed = speed; this.intensity = intensity;
    }

    private createParticles(stage: BackdropStage, webgl: boolean): void {
        const { scene, profile } = this, art = stage.art;
        const unit = art.width / profile.art.width, depth = stage.particleDepth ?? art.depth + 1;
        const particleProfile = stage.emitterOffsets ? { ...profile, particles: profile.particles.map((emitter, index) => {
            const offset = stage.emitterOffsets![index];
            if (!offset || emitter.kind !== 'smoke' || !emitter.path) return emitter;
            return { ...emitter, path: emitter.path.map(([x, y]) => [x + offset.x, y + offset.y] as [number, number]) };
        }) } : profile;
        const particles = createParticles(particleProfile, {
            frame: { left: art.x - art.width / 2, top: art.y - art.height / 2, unit },
            // Canvas draws every sprite separately and blends additively at a crawl: a lighter set keeps TV mode smooth.
            share: webgl ? 1 : 0.4, additive: webgl,
        }, seededRandom(7));
        for (const particle of particles) {
            const look = particleLook(particle.look), key = `living-backdrop-${particle.look}`;
            canvasTexture(scene, key, look.size, look.size, look.paint);
            const image = scene.add.image(0, 0, key).setDepth(depth).setName(`livingBackdrop:${particle.kind}`);
            if (look.additive) image.setBlendMode(Phaser.BlendModes.ADD);
            this.particles.push({ particle, image, scale: unit / look.radius });
        }
    }

    private createShader(textureKey: string, art: BackdropBox): void {
        const { scene, profile, blocks } = this;
        const gl = (scene.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
        // A bend of a fraction of a pixel at x = 1280 needs real 32-bit floats.
        const precision = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
        if (!precision || precision.precision < 23) return;

        const channels: Array<string | undefined> = [textureKey];
        if (blocks.includes('sway')) {
            channels[1] = `${textureKey}-sway-map`;
            canvasTexture(scene, channels[1], SWAY_MAP.width, SWAY_MAP.height, () => buildSwayMap(profile, seededRandom(11)));
        }
        if (blocks.includes('dapple')) {
            channels[2] = NOISE_KEY;
            canvasTexture(scene, NOISE_KEY, NOISE_MAP.width, NOISE_MAP.height, () => buildNoiseMap(seededRandom(23)));
        }
        if (blocks.includes('sky')) {
            channels[3] = `${textureKey}-sky-map`;
            canvasTexture(scene, channels[3], SKY_MAP.width, SKY_MAP.height * 2, () => buildSkyMap(profile, this.thumbnail(textureKey)));
        }

        const base = new Phaser.Display.BaseShader(`living-backdrop:${this.variant}`, backdropFragment(blocks), undefined, backdropUniforms(profile, blocks));
        const shader = scene.add.shader(base, art.x, art.y, art.width, art.height).setDepth(art.depth).setName('livingBackdrop');
        // Bind the existing GPU textures directly. Shader.setSampler2D would re-upload them with
        // REPEAT wrapping, which WebGL 1 rejects for the non-power-of-two artwork other objects share.
        channels.forEach((key, index) => {
            if (key) shader.uniforms[`iChannel${index}`].value = scene.textures.getFrame(key).glTexture;
        });
        if (profile.water) shader.uniforms.uSurfaceMask.value = scene.textures.getFrame(profile.water.mask).glTexture;
        if (profile.arena) shader.uniforms.uArenaMask.value = scene.textures.getFrame(profile.arena.mask).glTexture;
        this.shader = shader;
        this.background.setVisible(false);
    }

    /** The artwork shrunk to the size of the sky map, for reading its colours. */
    private thumbnail(textureKey: string): Uint8ClampedArray {
        const canvas = document.createElement('canvas');
        canvas.width = SKY_MAP.width; canvas.height = SKY_MAP.height;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(this.scene.textures.get(textureKey).getSourceImage() as CanvasImageSource, 0, 0, canvas.width, canvas.height);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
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
        if (!document.hidden && !this.paused) this.elapsed += Math.min(Math.max(delta, 0), 250) * this.speed / 1000;
        const seconds = this.elapsed, pose = this.pose;
        for (const { particle, image, scale } of this.particles) {
            particle.pose(seconds, pose);
            const size = pose.radius * scale;
            image.setPosition(pose.x, pose.y).setScale(size * pose.flip, size).setRotation(pose.angle).setAlpha(pose.alpha * this.intensity);
        }
        if (!this.shader) return;
        this.animateShader(seconds);
        if (!this.paused) this.watchFrameRate(this.seconds());
    }

    private animateShader(seconds: number): void {
        const uniforms = this.shader!.uniforms, { gust, sky } = this.profile, glows = this.profile.glows ?? [];
        // Wrapped in JavaScript: the GPU only ever sees small numbers, however long the scene stays open.
        const turns = (period: number) => (seconds / period) % 1;
        const main = TAU * turns(BACKDROP_CYCLE);
        const phase = uniforms.uPhase.value;
        phase.x = main; phase.y = TAU * turns(PERIODS.swayFast); phase.z = TAU * turns(PERIODS.dappleA); phase.w = TAU * turns(PERIODS.dappleB);
        if (uniforms.uArenaPhase) {
            const phase = uniforms.uArenaPhase.value;
            phase.x = TAU * turns(11.7); phase.y = TAU * turns(7.3); phase.z = TAU * turns(5.6); phase.w = TAU * turns(8.2);
            uniforms.uArenaControl.value.z = this.intensity;
        }
        // Wrapped at the artwork's width: a cloud that leaves one side comes back on the other.
        if (uniforms.uSky && sky) uniforms.uSky.value.x = (sky.speed * seconds) % this.profile.art.width;
        if (uniforms.uWaterPhase) {
            const water = uniforms.uWaterPhase.value;
            water.x = turns(5.3); water.y = turns(3.7); water.z = turns(1.45); water.w = turns(0.83);
        }
        if (uniforms.uGustPhase && gust) {
            const wind = uniforms.uGustPhase.value;
            wind.x = turns(gust.seconds[0]); wind.y = turns(gust.seconds[1]); wind.z = turns(gust.seconds[2]); wind.w = turns(gust.seconds[3]);
        }
        if (!uniforms.uGlowGain) return;
        const gain = uniforms.uGlowGain.value;
        for (let index = 0; index < 2 && index < glows.length; index++) {
            const glow = glows[index], tint = uniforms[`uGlow${index}Color`].value, { level, swing } = glowPulse(glow, main);
            tint.x = glow.color[0] * level; tint.y = glow.color[1] * level; tint.z = glow.color[2] * level; tint.w = glow.core;
            gain[index === 0 ? 'x' : 'y'] = (glow.breathe ?? 0) * swing;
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
        LivingBackdrop.tooSlow.add(this.variant);
        this.dropShader();
    }
}
