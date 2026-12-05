import { MERMAID_RIG, MermaidMotion, MermaidRig } from '../../../src/ui/MermaidRigModel';
import { paintMermaid } from '../../../src/ui/MermaidRigPainter';

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!;
const ctx = canvas.getContext('2d')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const query = new URLSearchParams(location.search);
const sheet = query.get('sheet');
const STEP = 1 / 60;
/** Screen pixels per rig unit that make her about as tall as the heroes in the underwater rooms. */
const GAME_SCALE = 0.44;
/** `?light=1` paints without the soft shading, as a slow device would. */
const LIGHT = query.has('light');

function size(width: number, height: number): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * ratio; canvas.height = height * ratio;
    canvas.style.aspectRatio = `${width} / ${height}`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

/** She is painted on a sheet of her own, as a game would do it, and the sheet is laid on the picture. */
const sprite = document.createElement('canvas'), spritePen = sprite.getContext('2d')!;

function draw(rig: MermaidRig, x: number, y: number, scale: number, flip = false): void {
    const [left, top, right, bottom] = MERMAID_RIG.bounds;
    const pixels = scale * Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.ceil((right - left) * pixels), height = Math.ceil((bottom - top) * pixels);
    if (sprite.width !== width || sprite.height !== height) { sprite.width = width; sprite.height = height; }
    spritePen.setTransform(1, 0, 0, 1, 0, 0);
    spritePen.clearRect(0, 0, width, height);
    spritePen.setTransform(pixels, 0, 0, pixels, -left * pixels, -top * pixels);
    paintMermaid(spritePen, rig.frame, { zoom: scale, light: LIGHT });
    ctx.save();
    ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    ctx.drawImage(sprite, left * scale, top * scale, (right - left) * scale, (bottom - top) * scale);
    ctx.restore();
}

function label(text: string, x: number, y: number): void {
    ctx.font = '13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(text, x, y);
}

/** Runs a fresh rig through `seconds` of the given motion and returns it, ready to draw. */
function after(seconds: number, motion: MermaidMotion | ((time: number) => MermaidMotion), prepare?: (rig: MermaidRig, time: number) => void): MermaidRig {
    const rig = new MermaidRig();
    for (let time = 0; time < seconds; time += STEP) {
        prepare?.(rig, time);
        rig.update(STEP, typeof motion === 'function' ? motion(time) : motion);
    }
    return rig;
}

function poseSheet(): void {
    document.querySelector('main')!.classList.add('sheet');
    document.querySelector('header')!.hidden = true;
    const columns = 6, cellW = 240, cellH = 260, scale = 0.7;
    size(columns * cellW, 4 * cellH);
    ctx.fillStyle = '#5c6e82'; ctx.fillRect(0, 0, columns * cellW, 4 * cellH);
    const still = { vx: 0, vy: 0 }, guard = { vx: 0, vy: 0, defend: true };
    const attackAt = 1.5;
    const strike = (seconds: number) => after(attackAt + seconds, still, (rig, time) => { if (Math.abs(time - attackAt) < STEP / 2) rig.attack(); });
    const struck = (seconds: number) => after(1.4 + seconds, guard, (rig, time) => { if (Math.abs(time - 1.4) < STEP / 2) rig.hit(); });
    const rows: Array<Array<[string, MermaidRig]>> = [
        [0.4, 1.2, 2.0, 2.8, 3.6, 4.4].map(time => [`klid ${time.toFixed(1)} s`, after(time, still)]),
        [
            ['plave 1', after(2.0, { vx: 210, vy: 0 })], ['plave 2', after(2.15, { vx: 210, vy: 0 })],
            ['plave 3', after(2.3, { vx: 210, vy: 0 })], ['plave vzhůru', after(2.0, { vx: 120, vy: -170 })],
            ['plave dolů', after(2.0, { vx: 120, vy: 170 })], ['plave vlevo', after(2.0, { vx: -210, vy: 0 })],
        ],
        [0.12, 0.19, 0.25, 0.31, 0.56, 0.72].map(seconds => [`útok ${seconds.toFixed(2)} s`, strike(seconds)]),
        [
            ['kryt 0,06 s', after(1.46, time => time < 1.4 ? still : guard)], ['kryt drží', after(1.4, guard)],
            ['zásah 0,02 s', struck(0.02)], ['zásah 0,10 s', struck(0.1)], ['zásah 0,25 s', struck(0.25)],
            ['mrknutí', (() => { const rig = after(1.0, still); rig.frame.pose.blink = 1; return rig; })()],
        ],
    ];
    rows.forEach((row, r) => row.forEach(([name, rig], c) => {
        draw(rig, c * cellW + cellW / 2, r * cellH + cellH * 0.66, scale);
        label(name, c * cellW + cellW / 2, r * cellH + 18);
    }));
}

function detailSheet(): void {
    document.querySelector('main')!.classList.add('sheet');
    document.querySelector('header')!.hidden = true;
    size(1440, 900);
    ctx.fillStyle = '#5c6e82'; ctx.fillRect(0, 0, 1440, 900);
    draw(after(0.9, { vx: 0, vy: 0 }), 330, 600, 2.9);
    draw(after(2.0, { vx: 210, vy: 0 }), 900, 360, 1.5);
    draw(after(1.5 + 0.3, { vx: 0, vy: 0 }, (rig, time) => { if (Math.abs(time - 1.5) < STEP / 2) rig.attack(); }), 1120, 720, 1.5);
    // Game size, as she would stand in an underwater room.
    draw(after(0.9, { vx: 0, vy: 0 }), 700, 790, GAME_SCALE);
    label('velikost ve hře', 700, 860);
}

/**
 * The model-sheet pose in the framing of the reference picture, so the two can be laid over each
 * other. The reference shows her facing left; `?mirror=1` turns both the way the rig is authored.
 */
function referenceSheet(): void {
    document.querySelector('main')!.classList.add('sheet');
    document.querySelector('header')!.hidden = true;
    size(465, 560);
    const mirrored = query.has('mirror'), hips = mirrored ? 245 : 220;
    ctx.fillStyle = '#5f757f'; ctx.fillRect(0, 0, 465, 560);
    // The reference stands her on a ground shadow.
    ctx.fillStyle = 'rgba(47,68,80,0.7)';
    ctx.beginPath(); ctx.ellipse(hips + (mirrored ? 14 : -14), 523.5, 127, 1.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(mirrored ? 392 : 64, 522.4, 9, 2.2);
    const rig = new MermaidRig();
    rig.rest();
    draw(rig, hips, 368, 2.2, !mirrored);
}

function live(): void {
    size(1280, 720);
    const backdrop = new Image();
    backdrop.src = '/assets/images/underwater/lake-heart-fissure.webp';
    const rig = new MermaidRig();
    const actor = { x: 420, y: 470, vx: 0, vy: 0, targetX: 420, targetY: 470 };
    const state = { defend: false, demo: true, slow: false, scale: GAME_SCALE, paint: 0, frames: 0 };
    const press = (id: string, on: boolean) => document.querySelector(`#${id}`)!.setAttribute('aria-pressed', String(on));
    const manual = () => { state.demo = false; press('demo', false); };

    type Step = ['swim', number, number] | ['wait', number] | ['attack'] | ['defend', boolean] | ['hit'];
    const script: Step[] = [
        ['wait', 1.6], ['swim', 900, 280], ['wait', 0.5], ['attack'], ['wait', 1.3], ['attack'], ['wait', 1.4],
        ['swim', 380, 500], ['wait', 0.7], ['defend', true], ['wait', 0.5], ['hit'], ['wait', 0.6], ['hit'], ['wait', 0.7],
        ['defend', false], ['wait', 0.9], ['swim', 640, 170], ['wait', 1.2], ['swim', 1000, 520], ['wait', 0.4], ['attack'], ['wait', 1.4],
        ['swim', 420, 470],
    ];
    let cursor = 0, waiting = 0;
    const arrived = () => Math.hypot(actor.targetX - actor.x, actor.targetY - actor.y) < 8;
    const direct = (dt: number) => {
        if (!state.demo) return;
        const step = script[cursor];
        if (step[0] === 'wait') { waiting += dt; if (waiting < step[1]) return; }
        else if (step[0] === 'swim') {
            if (waiting === 0) { actor.targetX = step[1]; actor.targetY = step[2]; waiting = dt; return; }
            if (!arrived()) return;
        } else if (step[0] === 'attack') rig.attack();
        else if (step[0] === 'defend') { state.defend = step[1]; press('defend', step[1]); }
        else rig.hit();
        cursor = (cursor + 1) % script.length; waiting = 0;
    };

    document.querySelector('#attack')!.addEventListener('click', () => { manual(); rig.attack(); });
    document.querySelector('#hit')!.addEventListener('click', () => { manual(); rig.hit(); });
    document.querySelector('#defend')!.addEventListener('click', () => { manual(); state.defend = !state.defend; press('defend', state.defend); });
    document.querySelector('#demo')!.addEventListener('click', () => { state.demo = !state.demo; press('demo', state.demo); });
    document.querySelector('#slow')!.addEventListener('click', () => { state.slow = !state.slow; press('slow', state.slow); });
    document.querySelector('#size')!.addEventListener('click', () => { state.scale = state.scale === GAME_SCALE ? 0.9 : GAME_SCALE; press('size', state.scale !== GAME_SCALE); });
    canvas.addEventListener('pointerdown', event => {
        const box = canvas.getBoundingClientRect();
        manual();
        actor.targetX = (event.clientX - box.left) / box.width * 1280;
        actor.targetY = (event.clientY - box.top) / box.height * 720;
    });
    window.addEventListener('keydown', event => {
        if (event.repeat) return;
        if (event.key === 'a') { manual(); rig.attack(); }
        if (event.key === 'h') { manual(); rig.hit(); }
        if (event.key === 'd') { manual(); state.defend = true; press('defend', true); }
    });
    window.addEventListener('keyup', event => { if (event.key === 'd') { state.defend = false; press('defend', false); } });

    let previous = performance.now();
    const tick = (now: number) => {
        const dt = Math.min(0.05, (now - previous) / 1000) * (state.slow ? 0.25 : 1);
        previous = now;
        direct(dt);
        // Arrive: full speed far away, slowing over the last stretch; the velocity itself is smoothed.
        const dx = actor.targetX - actor.x, dy = actor.targetY - actor.y, distance = Math.hypot(dx, dy);
        const speed = distance < 4 ? 0 : Math.min(230, distance * 2.4);
        const k = 1 - Math.exp(-dt / 0.22);
        actor.vx += ((distance ? dx / distance : 0) * speed - actor.vx) * k;
        actor.vy += ((distance ? dy / distance : 0) * speed - actor.vy) * k;
        actor.x += actor.vx * dt; actor.y += actor.vy * dt;
        rig.update(dt, { vx: actor.vx / state.scale, vy: actor.vy / state.scale, defend: state.defend });

        if (backdrop.complete && backdrop.naturalWidth) ctx.drawImage(backdrop, 0, 0, 1280, 720);
        else { ctx.fillStyle = '#0e3a4c'; ctx.fillRect(0, 0, 1280, 720); }
        const started = performance.now();
        draw(rig, actor.x, actor.y, state.scale);
        state.paint += performance.now() - started; state.frames++;

        // Magnifier: the same frame, large enough to judge the line work.
        ctx.save();
        ctx.fillStyle = 'rgba(4,22,30,0.72)'; ctx.strokeStyle = 'rgba(190,220,220,0.5)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(16, 386, 318, 318, 10); ctx.fill(); ctx.stroke(); ctx.clip();
        draw(rig, 175, 590, 1.25);
        ctx.restore();

        if (state.frames === 60) {
            status.textContent = `kreslení ${(state.paint / state.frames).toFixed(2)} ms na snímek · ${state.scale === GAME_SCALE ? 'velikost ve hře' : 'zvětšená'}`;
            state.paint = 0; state.frames = 0;
        }
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    Object.assign(window, { __mermaid: { rig, actor, state, bounds: MERMAID_RIG.bounds } });
}

/**
 * The same rig inside the game engine: one canvas texture, repainted and handed to the renderer every
 * frame. This is how a scene would host her; nothing here is specific to the preview.
 */
async function inPhaser(): Promise<void> {
    const Phaser = (await import('phaser')).default;
    document.querySelector('header')!.hidden = true;
    canvas.hidden = true;
    const [left, top, right, bottom] = MERMAID_RIG.bounds;
    // `crisp` texture pixels per screen pixel: 2 stays sharp when the game canvas is scaled up.
    const scale = GAME_SCALE, crisp = Number(query.get('crisp')) || 2, pixels = scale * crisp;
    const patrol = [[900, 280], [380, 500], [640, 170], [1000, 520], [420, 470]];
    class Room extends Phaser.Scene {
        rig = new MermaidRig();
        texture!: Phaser.Textures.CanvasTexture;
        hero!: Phaser.GameObjects.Image;
        velocity = new Phaser.Math.Vector2();
        target = new Phaser.Math.Vector2(420, 470);
        stop = 0; guided = false; rest = 1.5; paint = 0; upload = 0; frames = 0;
        preload(): void { this.load.image('room', '/assets/images/underwater/lake-heart-fissure.webp'); }
        create(): void {
            this.add.image(640, 360, 'room').setDisplaySize(1280, 720);
            const width = Math.ceil((right - left) * pixels), height = Math.ceil((bottom - top) * pixels);
            if (query.has('soft')) this.texture = this.textures.createCanvas('mermaid', width, height)!;
            else {
                // The engine's own canvas textures ask for a software context (willReadFrequently), and
                // handing that to WebGL every frame cost 3.2 ms here against 0.2 ms for a canvas whose
                // context already exists as an ordinary, accelerated one. `?soft=1` shows the difference.
                const own = document.createElement('canvas');
                own.width = width; own.height = height; own.getContext('2d');
                this.texture = this.textures.addCanvas('mermaid', own)!;
            }
            // The origin sits on her hips, wherever the padding of the texture puts them.
            this.hero = this.add.image(420, 470, 'mermaid').setOrigin(-left / (right - left), -top / (bottom - top)).setScale(1 / crisp);
            this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => { this.guided = true; this.target.set(pointer.x, pointer.y); });
            this.input.keyboard?.on('keydown-A', () => this.rig.attack());
            this.input.keyboard?.on('keydown-H', () => this.rig.hit());
        }
        update(_time: number, delta: number): void {
            const dt = Math.min(0.05, delta / 1000), hero = this.hero;
            const distance = Phaser.Math.Distance.Between(hero.x, hero.y, this.target.x, this.target.y);
            if (!this.guided && distance < 8 && (this.rest -= dt) < 0) {
                this.rig.attack(); this.rest = 1.6;
                this.stop = (this.stop + 1) % patrol.length; this.time.delayedCall(1100, () => this.target.set(patrol[this.stop][0], patrol[this.stop][1]));
            }
            const speed = distance < 4 ? 0 : Math.min(230, distance * 2.4), k = 1 - Math.exp(-dt / 0.22);
            this.velocity.x += ((distance ? (this.target.x - hero.x) / distance : 0) * speed - this.velocity.x) * k;
            this.velocity.y += ((distance ? (this.target.y - hero.y) / distance : 0) * speed - this.velocity.y) * k;
            hero.x += this.velocity.x * dt; hero.y += this.velocity.y * dt;
            const defend = this.input.keyboard?.checkDown(this.input.keyboard.addKey('D')) ?? false;
            this.rig.update(dt, { vx: this.velocity.x / scale, vy: this.velocity.y / scale, defend });

            const started = performance.now(), pen = this.texture.context;
            pen.setTransform(1, 0, 0, 1, 0, 0);
            pen.clearRect(0, 0, this.texture.width, this.texture.height);
            pen.setTransform(pixels, 0, 0, pixels, -left * pixels, -top * pixels);
            paintMermaid(pen, this.rig.frame, { zoom: scale, light: LIGHT });
            // Canvas drawing is only recorded here and carried out later; `?flush=1` makes it happen now,
            // so the time shown is the real cost of the drawing rather than of writing it down.
            if (query.has('flush')) pen.getImageData(0, 0, 1, 1);
            const painted = performance.now();
            this.texture.refresh();
            this.paint += painted - started; this.upload += performance.now() - painted;
            if (++this.frames === 60) {
                const renderer = this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
                status.textContent = `${renderer}${LIGHT ? ' · bez měkkého stínování' : ''} · ${this.game.loop.actualFps.toFixed(0)} fps · kreslení ${(this.paint / 60).toFixed(2)} ms + nahrání textury ${(this.upload / 60).toFixed(2)} ms · ${this.texture.width}×${this.texture.height}`;
                Object.assign(window, { __mermaidPhaser: { renderer, fps: this.game.loop.actualFps, paint: this.paint / 60, upload: this.upload / 60, size: [this.texture.width, this.texture.height] } });
                this.paint = 0; this.upload = 0; this.frames = 0;
            }
        }
    }
    const main = document.querySelector('main')!;
    main.style.aspectRatio = '16 / 9';
    new Phaser.Game({
        type: query.get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO, parent: main, width: 1280, height: 720,
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, audio: { noAudio: true }, scene: Room,
    });
}

const ready = () => { Object.assign(window, { __mermaidReady: true }); };
if (query.has('phaser')) void inPhaser().then(ready);
else {
    if (sheet === '1') poseSheet();
    else if (sheet === '2') detailSheet();
    else if (sheet === '3') referenceSheet();
    else live();
    ready();
}
