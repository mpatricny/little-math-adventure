import Phaser from 'phaser';
import { gameAudio } from '../audio/AudioDirector';
import { AUDIO_SETTINGS_KEY, readAudioSettings } from '../audio/AudioSettings';
import type { SceneBuilder } from '../systems/SceneBuilder';
import type { PauseMenu } from './PauseMenu';

type Container = Phaser.GameObjects.Container;
type Door = { x: number; y: number; width?: number; height?: number };

function muted() {
    const { music, voice, effects } = gameAudio().settings;
    return !music && !voice && !effects;
}

/** Preserve the user's channel mix, including individually silenced channels, across reloads. */
function toggleSound() {
    const audio = gameAudio();
    const key = AUDIO_SETTINGS_KEY + '_audible';
    const silent = muted();
    if (!silent) {
        try { localStorage.setItem(key, JSON.stringify(audio.settings)); } catch { /* storage is optional */ }
    }
    const restore = silent && readAudioSettings({ getItem: () => localStorage.getItem(key) });
    for (const channel of ['music', 'voice', 'effects'] as const) {
        audio.setVolume(channel, restore ? restore[channel] : 0);
    }
}

function drawButton(g: Phaser.GameObjects.Graphics, play: boolean) {
    g.clear().fillStyle(0x172a32).fillCircle(0, 0, 55);
    g.lineStyle(5, 0xd99839).strokeCircle(0, 0, 55);
    g.lineStyle(2, 0xffdea3).strokeCircle(0, 0, 48);
    g.fillStyle(0xffecb4);
    if (play) {
        g.fillTriangle(-12, -22, 22, 0, -12, 22);
        return;
    }
    g.fillRect(-27, -9, 12, 18);
    g.beginPath().moveTo(-17, -9).lineTo(-2, -24).lineTo(-2, 24).lineTo(-17, 9).closePath().fillPath();
    if (muted()) {
        g.fillStyle(0x8f292b).fillCircle(19, 3, 18).lineStyle(2, 0xffe6ab).strokeCircle(19, 3, 18);
        g.lineStyle(4, 0xfff0c1).lineBetween(12, 10, 26, -4).lineBetween(12, -4, 26, 10);
    } else {
        for (const r of [14, 26]) g.lineStyle(5, 0xffecb4).beginPath().arc(-2, 0, r, -.84, .84).strokePath();
    }
}

/** Build only on first pause. The upper-left door still opens the full game menu. */
export function campPause(scene: Phaser.Scene, builder: SceneBuilder, menu: PauseMenu, door: Door) {
    const panel = builder.get<Container>('campPauseShade')!;
    if (panel.length) {
        drawButton(panel.getData('sound'), false);
        return panel;
    }
    const shade = builder.getElementDef('campPauseShade')!;
    panel.add(scene.add.rectangle(0, 0, shade.width, shade.height, 0x060e18, .66).setInteractive());
    const full = scene.add.zone(door.x - panel.x, door.y - panel.y, door.width!, door.height!);
    panel.add(full.setInteractive({ useHandCursor: true }));
    full.on('pointerup', () => menu.show());
    for (const id of ['campPauseBack', 'campPauseSound']) {
        const play = id === 'campPauseBack';
        const host = builder.get<Container>(id)!;
        const { width, height } = builder.getElementDef(id)!;
        const icon = scene.add.graphics();
        if (!play) panel.setData('sound', icon);
        drawButton(icon, play);
        const scale = Math.min(width!, height!) / 114;
        host.setPosition(host.x - panel.x, host.y - panel.y).setSize(width!, height!);
        host.add(icon.setScale(scale)).setInteractive({ useHandCursor: true });
        panel.add(host);
        let pressed: number | undefined;
        const clear = () => { pressed = undefined; icon.setScale(scale); };
        host.on('pointerover', () => icon.setScale(scale * 1.05));
        host.on('pointerout', clear);
        host.on('pointerdown', (p: Phaser.Input.Pointer) => {
            pressed = p.id;
            icon.setScale(scale * .94);
        });
        host.on('pointerup', (p: Phaser.Input.Pointer) => {
            if (pressed !== p.id) return;
            clear();
            if (play) menu.hide();
            else { toggleSound(); drawButton(icon, false); }
        });
    }
    panel.sort('depth');
    return panel;
}
