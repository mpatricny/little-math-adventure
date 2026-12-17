import Phaser from 'phaser';
import profiles from '../data/arena-atmospheres.json';
import { SceneBuilder } from '../systems/SceneBuilder';
import { LivingBackdrop } from './LivingBackdrop';
import { arenaImpactPose, type ArenaImpact } from './ArenaAtmosphereModel';

type Motion = { id: string; degrees: number; period: number; phase: number; rotationSeconds?: number; parent?: string };
type ArenaProfile = { level: number; layout: string; texture: string; floor?: boolean; impactTarget: 'lamps' | 'floor'; layers: Motion[] };
type Layer = { image: Phaser.GameObjects.Image; spec: Motion; baseRotation: number; x: number; y: number; parent?: Layer };
const PROFILES = profiles as Record<string, ArenaProfile>;

/** Fixed stone architecture, editor-owned moving layers, and the shared atmospheric renderer. */
export class ArenaAtmosphere {
    static create(scene: Phaser.Scene, key: string | null): ArenaAtmosphere | null {
        return key && PROFILES[key] ? new ArenaAtmosphere(scene, PROFILES[key]) : null;
    }

    readonly builder: SceneBuilder;
    readonly backdrop?: LivingBackdrop;
    readonly motions: Layer[] = [];
    readonly background: Phaser.GameObjects.Image;
    private elapsed = 0;
    private intensity = 1;
    private mathActive = false;
    private paused = false;
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    private hover = { x: 640, y: 500, strength: 0 };
    private hoverBlocked?: (x: number, y: number) => boolean;
    private impact?: ArenaImpact;
    private impactAge = 0;
    private readonly seenImpacts = new Set<string>();
    private readonly point = new Phaser.Math.Vector2();
    private feedback?: Phaser.GameObjects.Image;
    private fallbackTexture?: Phaser.Textures.CanvasTexture;
    private fallbackKey?: string;
    private maskedColor?: string;
    private feedbackMask?: HTMLImageElement | HTMLCanvasElement;
    private lostFocus = false;

    private constructor(private scene: Phaser.Scene, readonly profile: ArenaProfile) {
        this.builder = new SceneBuilder(scene);
        this.builder.buildScene(profile.layout);
        this.background = this.builder.get<Phaser.GameObjects.Image>('atmosphereBackground')!;
        const bg = this.background;
        const particles = this.builder.get<Phaser.GameObjects.Container>('atmosphereParticlesHost')!;
        this.backdrop = LivingBackdrop.create(scene, profile.texture, {
            background: bg,
            art: { x: bg.x, y: bg.y, width: bg.displayWidth, height: bg.displayHeight, depth: bg.depth },
            particleDepth: particles.depth,
        }) ?? undefined;
        for (const spec of profile.layers) {
            const image = this.builder.get<Phaser.GameObjects.Image>(spec.id)!;
            const def = this.builder.getElementDef(spec.id)!;
            if (def.origin) image.setOrigin(...def.origin);
            image.setScale(Math.min((def.width ?? image.width) / image.width, (def.height ?? image.height) / image.height));
            image.setName(`arenaAtmosphere:${spec.id}`);
            this.motions.push({ image, spec, baseRotation: image.rotation, x: image.x, y: image.y });
        }
        for (const layer of this.motions) if (layer.spec.parent) {
            layer.parent = this.motions.find(parent => parent.spec.id === layer.spec.parent);
        }
        this.feedback = this.builder.get<Phaser.GameObjects.Image>(profile.floor ? 'atmosphereFloor' : 'atmosphereLampImpact') ?? undefined;
        if (this.feedback && profile.floor) this.feedbackMask = this.feedback.texture.getSourceImage() as HTMLImageElement;
        scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
        window.addEventListener('blur', this.onBlur);
        window.addEventListener('focus', this.onFocus);
        this.renderFeedback();
    }

    setMathActive(active: boolean): void { this.mathActive = active; }
    setHoverBlocker(blocked: (x: number, y: number) => boolean): void { this.hoverBlocked = blocked; }
    setPaused(paused: boolean): void {
        this.paused = paused;
        this.backdrop?.setPlayback(paused, this.mathActive ? .35 : 1, this.intensity);
        if (paused) { this.hover.strength = 0; this.renderFeedback(); }
    }

    /** Called at physical impact, after combat has confirmed the outcome. Never queues work across scenes. */
    playImpact(event: ArenaImpact): void {
        if (this.paused || this.reduced || this.seenImpacts.has(event.id)
            || (event.damage <= 0 && event.blocked <= 0)) return;
        this.seenImpacts.add(event.id);
        if (this.seenImpacts.size > 64) this.seenImpacts.delete(this.seenImpacts.values().next().value!);
        this.background.getWorldTransformMatrix().applyInverse(event.x,event.y,this.point);
        this.impact = { ...event, x:this.point.x+this.background.displayOriginX, y:this.point.y+this.background.displayOriginY }; this.impactAge = 0;
    }

    private readonly onBlur = (): void => { this.lostFocus = true; this.hover.strength = 0; this.renderFeedback(); };
    private readonly onFocus = (): void => { this.lostFocus = false; };

    private update(_time: number, delta: number): void {
        if (this.paused || document.hidden || this.reduced) return;
        const dt = Math.min(Math.max(delta, 0), 250) / 1000;
        this.intensity += ((this.mathActive ? .3 : 1) - this.intensity) * (1 - Math.exp(-dt * 5));
        const speed = this.mathActive ? .35 : 1;
        this.elapsed += dt * speed;
        this.backdrop?.setPlayback(false, speed, this.intensity);
        for (const layer of this.motions) {
            const { image, spec, baseRotation, parent } = layer;
            const phase = 2 * Math.PI * ((this.elapsed / spec.period) % 1);
            image.rotation = baseRotation + (spec.rotationSeconds
                ? 2 * Math.PI * ((this.elapsed / spec.rotationSeconds) % 1)
                : Phaser.Math.DegToRad(spec.degrees) * Math.sin(phase + spec.phase));
            if (parent) {
                const angle = parent.image.rotation-parent.baseRotation;
                const x = layer.x-parent.x, y = layer.y-parent.y;
                image.setPosition(parent.image.x+x*Math.cos(angle)-y*Math.sin(angle),parent.image.y+x*Math.sin(angle)+y*Math.cos(angle));
                image.rotation += angle;
            }
        }
        if (this.impact) { this.impactAge += dt; if (this.impactAge > .48) this.impact = undefined; }
        this.updateHover(dt);
        this.renderFeedback();
    }

    private updateHover(dt: number): void {
        if (!this.profile.floor) return;
        const pointer = this.scene.input.activePointer;
        const world = this.scene.cameras.main.getWorldPoint(pointer.x,pointer.y,this.point);
        const allowed = this.scene.input.isOver && !this.lostFocus && !this.mathActive
            && (!pointer.wasTouch || pointer.isDown) && !this.hoverBlocked?.(world.x,world.y)
            && this.scene.input.hitTestPointer(pointer).length === 0;
        if (allowed) {
            this.background.getWorldTransformMatrix().applyInverse(world.x,world.y,this.point);
            this.hover.x = this.point.x+this.background.displayOriginX;
            this.hover.y = this.point.y+this.background.displayOriginY;
        }
        this.hover.strength += ((allowed ? .38 : 0)-this.hover.strength)*(1-Math.exp(-dt*(allowed?24:12)));
    }

    private renderFeedback(): void {
        const idle = this.profile.floor ? (.62+(this.reduced ? 0 : .08*Math.sin(this.elapsed*2*Math.PI/6.7)))*(.65+.35*this.intensity) : 0;
        const pose = this.impact ? arenaImpactPose(this.impact,this.impactAge) : {power:0,color:[1,.42,.035]};
        const lampPower = this.profile.impactTarget === 'lamps' ? pose.power * .9 : 0;
        const shader = this.backdrop?.shader;
        if (shader) {
            const u=shader.uniforms;
            u.uArenaFloor.value.x=idle;
            Object.assign(u.uArenaPointer.value,{x:this.hover.x,y:this.hover.y,z:95,w:this.hover.strength*this.intensity});
            Object.assign(u.uArenaImpact.value,{x:this.impact?.x??640,y:this.impact?.y??500,z:240,w:pose.power});
            Object.assign(u.uArenaImpactColor.value,{x:pose.color[0],y:pose.color[1],z:pose.color[2]});
            u.uArenaLampImpact.value=lampPower;
            this.feedback?.setVisible(false);
            return;
        }
        if (!this.feedback) return;
        if (!this.profile.floor && lampPower <= 0) { this.feedback.setVisible(false); return; }
        // Canvas has no tint shader. Paint into one scene-owned texture using the same authored alpha.
        if (!this.fallbackTexture) {
            if (!this.feedbackMask) {
                // The authored red channel contains only orange fixtures, excluding coloured glass and stone.
                const mask=document.createElement('canvas');mask.width=1280;mask.height=720;
                const ctx=mask.getContext('2d')!;
                ctx.drawImage(this.feedback.texture.getSourceImage() as HTMLImageElement,0,0);
                const pixels=ctx.getImageData(0,0,1280,720);
                for(let i=0;i<pixels.data.length;i+=4) {
                    pixels.data[i+3]=pixels.data[i];pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;
                }
                ctx.putImageData(pixels,0,0);this.feedbackMask=mask;
            }
            this.fallbackKey=`arena-feedback-fallback-${this.scene.sys.settings.key}`;
            this.fallbackTexture=this.scene.textures.createCanvas(this.fallbackKey,1280,720)!;
            this.feedback.setTexture(this.fallbackKey);
        }
        const blend=this.profile.floor ? Math.min(1,pose.power*1.6) : 1, cyan=[.12,.91,1];
        const color=cyan.map((c,i)=>Math.round(255*(c*(1-blend)+pose.color[i]*blend))).join(',');
        const opacity = this.profile.floor ? Math.max(idle, pose.power) : lampPower;
        const gradientActive = this.hover.strength > .001;
        // A uniform pulse only changes opacity. Reuse the tinted mask
        // instead of repainting and uploading 1280 × 720 pixels each tick.
        // Hover uses source-over blending, so it still needs the actual alpha.
        this.feedback.setAlpha(gradientActive ? 1 : opacity).setVisible(true);
        if (!gradientActive && this.maskedColor === color) return;
        this.maskedColor = gradientActive ? undefined : color;
        const context=this.fallbackTexture.context;
        context.clearRect(0,0,1280,720);
        context.fillStyle=`rgba(${color},${gradientActive ? opacity : 1})`; context.fillRect(0,0,1280,720);
        if (gradientActive) {
            const gradient=context.createRadialGradient(this.hover.x,this.hover.y,0,this.hover.x,this.hover.y,150);
            gradient.addColorStop(0,`rgba(31,232,255,${this.hover.strength})`);gradient.addColorStop(1,'rgba(31,232,255,0)');
            context.fillStyle=gradient;context.fillRect(this.hover.x-150,this.hover.y-150,300,300);
        }
        context.globalCompositeOperation='destination-in';context.drawImage(this.feedbackMask!,0,0);
        context.globalCompositeOperation='source-over';this.fallbackTexture.refresh();
    }

    private destroy(): void {
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
        window.removeEventListener('blur',this.onBlur);window.removeEventListener('focus',this.onFocus);
        this.impact=undefined;this.seenImpacts.clear();
        if(this.fallbackKey) { this.feedback?.destroy(); this.scene.textures.remove(this.fallbackKey); }
    }
}
