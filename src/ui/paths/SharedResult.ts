import type { VictoryData } from '../../scenes/VictoryScene';
import type { VictoryDestination } from '../../loading/victory-destination';
import { actorPortraitKey } from '../../loading/actor-portraits';
import { victoryReceipt } from '../../systems/MathoriaFeedback';
import { rewardPiece } from '../forge/RewardPiece';
import { COPPER_COIN_TEXTURE, COPPER_COIN_FRAME } from '../CoinArt';
import { PathSurface, type Box } from './PathSurface';
import { approvedPlate, rescuedGuests, sharedArt } from './Guests';
import { rescueRoster } from './RescueRoster';

export function receiptPages(data: VictoryData): number {
    return Math.max(1, ...(data.players ?? []).map((_, i) => {
        const { crystals, overflow } = victoryReceipt(data, i, false);
        return Math.ceil((crystals.length + Number(overflow)) / 3);
    }));
}

function recipient(panel: PathSurface, data: VictoryData, i: number, page: number) {
    const h = panel.host(data.coopMode ? i ? 'OwnerB' : 'OwnerA' : 'Solo');
    const { crystals, overflow, identity } = victoryReceipt(data, i, false);
    const pieces = [...crystals, ...(overflow ? [null] : [])].slice(page * 3, page * 3 + 3);
    const width = Math.min(196, h.width - 61 * pieces.length);
    panel.owner({ ...h, width, x: h.x - 30.5 * pieces.length }, identity!);
    pieces.forEach((crystal, j) => {
        const box = { x: h.x + width / 2 + (j - (pieces.length - 1) / 2) * 61, y: h.y, width: 58, height: 58 };
        if (!crystal) {
            panel.picture({ ...box, y: box.y - 11, height: 37 }, 'gemstone-icons', 1);
            panel.text({ ...box, y: box.y + 21, height: 23 }, 'Na zemi', 15, '#ffe4a3', true);
        } else if (crystal.mathoria || crystal.tier === 'special_porcupine') {
            rewardPiece(panel.scene, panel.root, box, crystal);
        } else {
            panel.picture(box, 'gemstone-icons', crystal.tier === 'prism' ? 5 : crystal.tier === 'fragment' ? 3 : 1);
            panel.text(box, String(crystal.value), 25).setStroke('#301442', 4);
        }
    });
}

export function personalRewards(panel: PathSurface, data: VictoryData, owner: number) {
    const h = panel.host('Loot');
    const { coins, mana, loot } = victoryReceipt(data, owner, false);
    const parts: Array<[string, number, number?]> = [];
    if (coins) parts.push([COPPER_COIN_TEXTURE, coins, COPPER_COIN_FRAME]);
    if (mana) parts.push(['mana-icon', mana]);
    const pet = loot.unlockedPet;
    if (pet) parts.push([actorPortraitKey(panel.scene, pet.spriteKey), 0]);
    const step = h.width / Math.max(2, parts.length);
    parts.forEach(([icon, n, frame], j) => {
        const x = h.x + h.width / 2 - step * (parts.length - j - .5);
        panel.picture({ x: x - (n ? step * .26 : 0), y: h.y, width: step * (n ? .42 : .8), height: h.height }, icon, frame);
        if (n) panel.text({ x: x + step * .23, y: h.y, width: step * .51, height: 54 }, '+' + n, 28);
    });
}

function wave(panel: PathSurface, data: VictoryData) {
    const marks = data.completedWaves ?? data.personalLoot?.[0]?.completedWaves;
    const wave = data.arenaWave!;
    const title = panel.host('Wave'), h = panel.host('Waves');
    panel.text(title, 'Vlna ' + (wave + 1) + ' / ' + (marks?.length || 5), 38, '#ffefc9', true);
    for (let i = 0; i < (marks?.length || 5); i++) {
        const x = h.x + (i - 2) * h.width / 5;
        const done = marks?.[i] || wave === i;
        panel.root.add(panel.scene.add.circle(x, h.y, h.height * .435, done ? 0x087d82 : 0x102841)
            .setStrokeStyle(i === wave ? 4 : 2, done ? 0xffe397 : 0xa59574));
        panel.text({ ...h, x, width: 55 }, done ? '✓' : String(i + 1), 32, done ? '#ffffff' : '#93a5b8');
    }
}

function mural(panel: PathSurface, data: VictoryData, destination: VictoryDestination) {
    const source = [destination.texture, data.battleBackground].find(key => key && panel.scene.textures.exists(key));
    if (!source) return;
    const h = panel.host('Mural');
    const frame = panel.scene.textures.getFrame(source);
    if (!frame) return;
    const key = 'path-destination-' + source;
    if (!panel.scene.textures.exists(key)) {
        const texture = panel.scene.textures.createCanvas(key, h.width * 2, h.height * 2)!;
        const ctx = texture.context;
        const k = Math.min(h.width * 2 / frame.cutWidth, h.height * 2 / frame.cutHeight);
        const w = frame.cutWidth * k, height = frame.cutHeight * k;
        ctx.save();
        ctx.translate(h.width, h.height);
        ctx.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight,
            -w / 2, -height / 2, w, height);
        ctx.scale(w / 2, height / 2);
        ctx.globalCompositeOperation = 'destination-in';
        const grad = ctx.createRadialGradient(0, 0, .38, 0, 0, 1);
        grad.addColorStop(0, 'black'); grad.addColorStop(.57, '#000b'); grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();
        texture.refresh();
    }
    const pic = panel.picture(h, key);
    pic?.once('destroy', () => { if (panel.scene.textures.exists(key)) panel.scene.textures.remove(key); });
}

export async function sharedResult(panel: PathSurface, data: VictoryData, destination: VictoryDestination, page: number) {
    const art = sharedArt(data);
    panel.text(panel.host('Title'), art === '10e-tezba' ? 'Cesta volná' : 'Vítězství', 38, '#ffe49e', true);
    recipient(panel, data, 0, page);
    if (data.coopMode) {
        const h = panel.host('Divider');
        panel.root.add(panel.scene.add.rectangle(h.x, h.y, h.width, h.height, 0xf3cb82, .7));
        recipient(panel, data, 1, page);
    }
    if (data.arenaWave !== undefined) wave(panel, data);
    else mural(panel, data, destination);
    const roster = rescueRoster(data);
    const guests = await rescuedGuests(roster).catch(err => {
        console.warn('Rescue art unavailable', roster, err);
        return [];
    });
    if (!panel.root.active) return false;
    panel.root.setData('rescued', guests.length ? roster : []);
    const original = !guests.length && approvedPlate(data, art);
    if (!guests.length && !original && art !== '10e-tezba') {
        const h = panel.host(art === '10g-lod' ? 'ShipAnimal' : 'Animal');
        const foes = data.foes ?? [];
        foes.forEach((foe, i) => {
            const w = h.width / foes.length;
            const box: Box = { ...h, width: w, x: h.x + (i - (foes.length - 1) / 2) * w };
            const key = foe.id.startsWith('slime_') ? 'green-slime-happy' : actorPortraitKey(panel.scene, foe.spriteKey);
            const pet = data.unlockedPet;
            const friend = pet?.spriteKey && pet.spriteKey === foe.spriteKey ? actorPortraitKey(panel.scene, pet.spriteKey) : key;
            panel.picture(box, friend) ?? panel.picture(box, foe.spriteKey);
        });
    }
    return panel.paint(art, guests, original);
}
