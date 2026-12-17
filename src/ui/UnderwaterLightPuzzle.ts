import Phaser from 'phaser';
import { chapterSpeech } from '../audio/ChapterSpeech';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { traceUnderwaterLight, underwaterLightHint, type LightChallenge } from '../systems/UnderwaterLightPuzzle';
import { bindPuzzleViewState } from './PuzzleViewState';
import { UnderwaterUI } from './UnderwaterUI';
import { UnderwaterPuzzleSurface } from './UnderwaterPuzzleSurface';
import { waterArtwork, type UnderwaterButton } from './UnderwaterTheme';
import { waterPearl } from './UnderwaterPearls';

function drawWave(scene: Phaser.Scene, size: number): Phaser.GameObjects.Graphics {
    const crest = new Phaser.Curves.Path(-0.57 * size, 0.26 * size)
        .cubicBezierTo(0.35 * size, -0.25 * size, -0.06 * size, 0.25 * size, -0.25 * size, -0.56 * size)
        .quadraticBezierTo(0.10 * size, -0.12 * size, 0.10 * size, -0.30 * size)
        .quadraticBezierTo(0.57 * size, 0.26 * size, 0.09 * size, 0.12 * size)
        .closePath();
    const outline = crest.getPoints(8);
    return scene.add.graphics().fillStyle(0x348eae, 0.95).fillPoints(outline, true)
        .lineStyle(2, 0xb9f9ee, 0.95).strokePoints(outline, true)
        .fillStyle(0xb9f9ee, 0.85).fillCircle(0.45 * size, -0.05 * size, 0.065 * size);
}

/** Reuse the existing feedback region for a pearl-powered shield and one stopped wave. */
function showLightResult(surface: UnderwaterPuzzleSurface, target: Phaser.GameObjects.Image, blessing: boolean, reducedMotion: boolean): void {
    const { scene, modal } = surface;
    const host = surface.host('lightFeedbackHost');
    const size = Math.min(host.height, host.width / 5);
    const root = scene.add.container(host.x, host.y).setDepth(host.depth).setName('lightResult');
    modal.add(root);
    const check = waterArtwork(scene, 'enamel-check-active', {
        x: blessing ? 1.35 * size : 0, y: 0, width: 0.82 * size, height: 0.82 * size,
    }).setName('lightResultCheck');
    if (!blessing) { root.add(check); return; }

    const shield = waterArtwork(scene, 'combat-status-shield-v3', {
        x: 0.23 * size, y: 0, width: size, height: size,
    }).setName('lightBlessingShield');
    const pearl = waterPearl(scene, shield.x, 0, 0.38 * size).setName('lightBlessingPearl');
    const wave = drawWave(scene, size).setPosition(-0.99 * size, 0).setName('lightBlessingWave');
    root.add([wave, shield, pearl, check]);
    if (reducedMotion) return;

    pearl.setAlpha(0.25);
    check.setAlpha(0);
    wave.setAlpha(0);
    const path = new Phaser.Curves.Path(target.x, target.y).lineTo(host.x + shield.x, host.y);
    surface.flow(path, 320, 0xbaffdf);
    surface.later(320, () => {
        pearl.setAlpha(1);
        const incoming = drawWave(scene, size).setPosition(-1.85 * size, 0).setName('lightBlessingWaveMotion');
        root.addAt(incoming, 0);
        surface.tween({ targets: incoming, x: -0.66 * size, duration: 270, ease: 'Sine.easeIn',
            onComplete: () => {
                wave.setAlpha(1);
                check.setAlpha(1);
                surface.tween({ targets: incoming, scale: 0.45, alpha: 0, duration: 210, onComplete: () => incoming.destroy() });
            },
        });
    });
}

export class UnderwaterLightPuzzle {
    readonly turns: number[];
    readonly builder: SceneBuilder;
    private mirrors: Phaser.GameObjects.Container[] = [];
    private mirrorFaces: Phaser.GameObjects.Graphics[] = [];
    private lamps: Phaser.GameObjects.Image[] = [];
    private assisted = false;
    private solved = false;

    constructor(scene: Phaser.Scene, ui: UnderwaterUI, callbacks: {
        state?: Record<string, unknown>;
        onSolved: (assisted: boolean) => 'blessing' | 'light' | undefined;
        onClose: () => void;
    }, readonly challenge: LightChallenge) {
        this.turns = [...challenge.initial];
        bindPuzzleViewState(this, callbacks.state, ['turns', 'assisted']);
        const surface = new UnderwaterPuzzleSurface(scene, ui, 'UnderwaterLight');
        this.builder = surface.builder;
        const { modal } = surface;
        const opened = scene.time.now;
        let touched = false;
        surface.label('lightTitleHost', 'Cesta světla', 22);
        const beamHost = surface.host('lightBoardHost');
        const beam = scene.add.graphics().setDepth(beamHost.depth);
        modal.add(beam);
        const hostIds = ['lightMirror0Host', 'lightMirror1Host', 'lightMirror2Host', 'lightMirror3Host'];
        const point = (p: { x: number; y: number }) => ({
            x: beamHost.x - beamHost.width / 2 + p.x / challenge.width * beamHost.width,
            y: beamHost.y - beamHost.height / 2 + p.y / challenge.height * beamHost.height,
        });
        const place = (id: string, p: { x: number; y: number }) => {
            const position = point(p);
            this.builder.get<Phaser.GameObjects.Container>(id)!.setPosition(position.x, position.y);
            return surface.host(id);
        };
        const draw = () => {
            const trace = traceUnderwaterLight(this.turns, challenge);
            beam.clear();
            for (const [width, alpha] of [[18, 0.09], [9, 0.2], [3, 0.92]]) {
                beam.lineStyle(width, 0xc6fff4, alpha).beginPath();
                trace.points.forEach((p, index) => {
                    const xy = point(p);
                    if (index) beam.lineTo(xy.x, xy.y);
                    else beam.moveTo(xy.x, xy.y);
                });
                beam.strokePath();
            }
            this.lamps.forEach((lamp, i) => lamp.setAlpha(trace.lit.includes(i) ? 1 : 0.28));
            this.mirrorFaces.forEach((face, i) => {
                const endpoints = [[-14, 14, 14, -14], [-14, -14, 14, 14], [0, -19, 0, 19], [-19, 0, 19, 0]][this.turns[i]];
                face.clear().lineStyle(10, 0x947e58, 1).lineBetween(...endpoints as [number, number, number, number]);
                face.lineStyle(5, 0xdffff6, 1).lineBetween(...endpoints as [number, number, number, number]);
            });
            if (trace.solved) complete();
        };
        hostIds.forEach((id, index) => {
            const host = place(id, challenge.mirrors[index]);
            const root = scene.add.container(host.x, host.y).setDepth(host.depth).setName(id);
            root.add(waterArtwork(scene, 'underwater-pearl-shell', { ...host, x: 0, y: 6, width: 50, height: 50 }));
            root.add(waterArtwork(scene, 'enamel-control-socket', { x: 0, y: 0, width: 48, height: 48 }));
            const face = scene.add.graphics(); root.add(face); this.mirrorFaces.push(face);
            root.setSize(host.width, host.height).setInteractive({ useHandCursor: true });
            let pressed: number | undefined;
            root.on('pointerdown', (pointer: Phaser.Input.Pointer) => { pressed = pointer.id; });
            root.on('pointerup', (pointer: Phaser.Input.Pointer) => {
                if (this.solved || pointer.id !== pressed) return;
                touched = true;
                pressed = undefined;
                const allowed = challenge.allowedTurns ?? [0, 1, 2, 3];
                this.turns[index] = allowed[(allowed.indexOf(this.turns[index]) + 1) % allowed.length];
                draw();
            });
            root.on('pointerover', () => face.setAlpha(0.75));
            root.on('pointerout', () => { pressed = undefined; face.setAlpha(1); });
            root.on('pointerupoutside', () => { pressed = undefined; });
            modal.add(root); this.mirrors.push(root);
        });
        challenge.lamps.forEach((p, i) => {
            const host = place(`lightLamp${i}Host`, p);
            const pearl = waterPearl(scene, host.x, host.y, host.width).setDepth(host.depth).setName(`lightLamp${i}`);
            modal.add(pearl); this.lamps.push(pearl);
        });
        const shell = (id: string, p: { x: number; y: number }, alpha: number) => {
            const host = place(id, p);
            modal.add(waterArtwork(scene, 'underwater-pearl-shell', host));
            const pearl = waterPearl(scene, host.x, host.y - 5, host.width * 0.4).setDepth(host.depth + 1).setName(id).setAlpha(alpha);
            modal.add(pearl);
            return pearl;
        };
        shell('lightSourceHost', challenge.source, 1);
        const target = shell('lightTargetHost', challenge.target, 0.4);
        const close = ui.button(this.builder, 'iconCloseHost', '', callbacks.onClose, true, 20, 'close');
        const hint = ui.hint(this.builder, 'lightHintHost', () => {
            const help = underwaterLightHint(this.turns, challenge);
            if (!help) return;
            this.assisted = true;
            // Highlight the next mirror and leave its orientation to the learner.
            surface.tween({ targets: this.mirrorFaces[help.index], alpha: 0.25, duration: 380, yoyo: true, repeat: 3 });
        }, () => !this.solved && Boolean(underwaterLightHint(this.turns, challenge)));
        let retry: UnderwaterButton | undefined;
        let saveError: Phaser.GameObjects.Image | undefined;
        const trySave = () => {
            const reward = callbacks.onSolved(this.assisted);
            if (!reward) {
                if (!retry) {
                    const host = surface.host('lightFeedbackHost');
                    saveError = waterArtwork(scene, 'enamel-close-normal', { ...host, width: host.height })
                        .setName('lightSaveError');
                    modal.add(saveError);
                    retry = ui.button(this.builder, 'lightRunHost', '↻', trySave, true, 28);
                    retry.root.setName('lightSaveRetry');
                    modal.sort('depth');
                }
                return;
            }
            retry?.setState('disabled');
            retry?.root.setVisible(false);
            saveError?.destroy();
            close.setState('disabled');
            close.root.setVisible(false);
            target.setAlpha(1);
            const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (!reducedMotion) surface.tween({ targets: target, scale: target.scale * 1.4, duration: 220, yoyo: true, ease: 'Sine.easeInOut' });
            showLightResult(surface, target, reward === 'blessing', reducedMotion);
            if (touched && scene.time.now - opened > 4500) {
                chapterSpeech(scene, 'p10', { afterEffects: ['puzzle.solved'], valid: () => ui.modal === modal });
            }
            // Use the existing footer and enamel arrow for the sole next action.
            const next = ui.button(this.builder, 'lightRunHost', 'HOTOVO', () => {
                next.setState('disabled');
                callbacks.onClose();
            }, true, 19, 'continue');
            modal.sort('depth');
        };
        const complete = () => {
            if (this.solved) return;
            this.solved = true;
            this.mirrors.forEach(mirror => mirror.disableInteractive());
            scene.tweens.killTweensOf(this.mirrorFaces);
            this.mirrorFaces.forEach(face => face.setAlpha(1));
            hint.setState('disabled');
            hint.root.setVisible(false);
            trySave();
        };
        draw();
        if (!this.solved && !this.assisted && this.turns.every((t, i) => t === challenge.initial[i])) {
            chapterSpeech(scene, 'p09', {
                delay: 380, valid: () => ui.modal === modal && !touched && !this.assisted && !this.solved,
            });
        }
        modal.sort('depth');
    }
}
