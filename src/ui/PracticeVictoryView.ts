import { rewardPiece } from './forge/RewardPiece';
import type { Crystal } from '../types';
import { outfitPortrait } from '../appearance/PlayerArt';
import Phaser from 'phaser';
import type { VictoryData } from '../scenes/VictoryScene';
import { CATACOMB_STAGE_LABELS } from '../systems/CatacombProgress';
import { catacombTimeForProblem } from '../systems/CatacombTiming';
import { rewardSummary, victoryReceipt } from '../systems/MathoriaFeedback';
import type { PracticeVictoryResult } from '../systems/PersonalBattleBonuses';
import { identityColorCss, playerIdentity, playerPortrait, type PlayerIdentity } from '../systems/PlayerIdentity';
import { SaveSystem } from '../systems/SaveSystem';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { actorPortraitKey } from '../loading/actor-portraits';
import { COPPER_COIN_FRAME, COPPER_COIN_TEXTURE } from './CoinArt';
import { drawComparisonSymbol } from './ComparisonProblemView';
import { getExamPresentation } from './ExamPresentation';
import { highlightRewardIcons } from './MathoriaResultCues';
import { practiceCheck, PracticeChoiceControl, type PracticeChoiceRegion as Box } from './PracticeChoiceControl';
import { practiceAccuracyGoal, formatPracticeAccuracyGap, formatPracticeTime, practiceTimeLabels } from './PracticeReadinessDisplay';
import { victoryArrow, victoryHost } from './VictoryFrame';

type Group = Phaser.GameObjects.Container;
type Journey = NonNullable<PracticeVictoryResult['journey']>;
type LootIcon = { crystal?: Crystal; key: string; frame?: number; value?: string; caption: string; credited?: boolean; name?: string };

type TrainingVictory = PracticeVictoryResult & { journey: Journey };
export function isPracticeVictory(reward?: PracticeVictoryResult): reward is TrainingVictory {
    return !!reward?.journey;
}

const cream = '#fff0bd';
const beforeInk = '#bed1dc';
const afterInk = '#71fff2';
const goodInk = '#b4f1cc';
const pendingInk = '#ffd27b';

function identityRing(scene: Phaser.Scene, color: number): string {
    const key = 'practice-victory-owner-ring-' + color.toString(16);
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 184, 184)!;
    const context = texture.context;
    context.beginPath();
    context.arc(92, 92, 85, 0, Math.PI * 2);
    context.lineWidth = 9;
    context.strokeStyle = identityColorCss(color);
    context.stroke();
    texture.refresh();
    return key;
}

export class PracticeVictoryView {
    private readonly content: Group;
    private readonly receipt: ReturnType<typeof victoryReceipt>;
    private readonly module: ReturnType<typeof getExamPresentation>;
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    constructor(private scene: Phaser.Scene, private builder: SceneBuilder, private data: VictoryData,
        private ownerIndex: number, private reward: TrainingVictory, private selectOwner: (index: number) => void) {
        this.receipt = victoryReceipt(data, ownerIndex);
        this.module = getExamPresentation(reward.journey.targetId);
        const body = this.host('Body');
        this.content = scene.add.container(body.x, body.y).setName('practiceVictoryResult').setDepth(body.depth);
        this.drawResult();
    }

    destroy(): void { this.content.destroy(); }

    remoteSummary(): string {
        const { before, after } = this.personalTimes();
        const pace = before === null ? formatPracticeTime(after) : formatPracticeTime(before) + ' → ' + formatPracticeTime(after);
        return rewardSummary(this.data, this.ownerIndex) + '   ⏱ ' + pace;
    }

    highlightRewards(): void { highlightRewardIcons(this.scene, this.content); }

    private host(id: string) {
        return victoryHost(this.builder, 'practiceVictory' + id);
    }

    private art(parent: Group, key: string, b: Box & { depth?: number }, frame?: number) {
        const image = this.scene.add.image(b.x, b.y, key, frame).setDepth(b.depth ?? 0);
        image.setScale(Math.min(b.width / image.width, b.height / image.height)).setData('waterArtwork', true);
        parent.add(image);
        return image;
    }

    private label(parent: Group, name: string, value: string, b: Box & { depth?: number }, size: number, color = cream, word = false) {
        const label = this.scene.add.text(b.x, b.y, value, {
            fontFamily: 'Gelasio, Georgia, serif', fontStyle: 'bold', fontSize: size, resolution: 2, color,
            shadow: { offsetY: 2, color: '#092036', blur: 2, fill: true },
        }).setOrigin(.5).setDepth(b.depth ?? 0).setName(name).setData('waterTextBox', b).setData('practiceWord', word);
        while ((label.width > b.width || label.height > b.height) && size > 15) label.setFontSize(--size);
        parent.add(label);
        return label;
    }

    private clock(parent: Group, b: Box & { depth?: number }): void {
        const r = Math.min(b.width, b.height) * .38;
        parent.add(this.scene.add.graphics().setDepth(b.depth ?? 0).setPosition(b.x, b.y).lineStyle(Math.max(2, r * .17), 0xf5ce79)
            .strokeCircle(0, r * .1, r).lineBetween(0, -r, 0, -r * 1.28).lineBetween(-r * .34, -r * 1.28, r * .34, -r * 1.28)
            .lineBetween(0, -r * .52, 0, r * .1).lineBetween(0, r * .1, r * .46, r * .34));
    }

    private target(parent: Group, b: Box): void {
        const radius = Math.min(b.width, b.height) * .42;
        const disk = this.scene.add.graphics().setPosition(b.x - radius * .12, b.y + radius * .1);
        disk.fillStyle(0x482126).fillCircle(0, 2, radius + 1)
            .fillStyle(0xde493b).fillCircle(0, 0, radius)
            .fillStyle(0xffedcc).fillCircle(0, 0, radius * .76)
            .fillStyle(0xd84035).fillCircle(0, 0, radius * .6)
            .fillStyle(0xffedcc).fillCircle(0, 0, radius * .39)
            .fillStyle(0xf05439).fillCircle(0, 0, radius * .24)
            .lineStyle(Math.max(2, radius * .19), 0x642725).lineBetween(0, 0, radius * 1.03, -radius * .94)
            .lineStyle(Math.max(1.5, radius * .11), 0xf86541).lineBetween(0, -1, radius * 1.05, -radius);
        disk.fillStyle(0xd94331).fillTriangle(radius * 1.26, -radius * 1.13,
            radius * .68, -radius * .91, radius * 1.02, -radius * .58);
        parent.add(disk);
    }

    private ownerIdentity(index: number): PlayerIdentity {
        const resolved = this.data.players?.[index];
        if (resolved) return resolved;
        const slot = this.data.ownerSlots?.[index];
        const player = slot == null ? null : SaveSystem.readSnapshot(slot)?.player;
        if (player) return SaveSystem.getProfileIdentity(player, slot ?? null);
        return playerIdentity({
            name: (index ? this.data.playerBName : this.data.playerAName) ?? '',
            characterType: (index ? this.data.playerBCharacterType : this.data.playerACharacterType) ?? 'girl_knight',
        }, index);
    }

    private makePortrait(index: number): void {
        const host = this.host(index ? 'PortraitB' : 'PortraitA');
        const { name, characterType, color, heroLook } = this.ownerIdentity(index);
        const selected = this.ownerIndex === index;
        const control = new PracticeChoiceControl(this.scene, host, 'practiceVictoryOwner' + index, identityRing(this.scene, color),
            '', null, () => this.selectOwner(index), false, 1);
        control.root.setData({ ownerColor: color, ownerName: name });
        this.art(control.surface, outfitPortrait(this.scene, playerPortrait(characterType), heroLook), host.regions.picture);
        const caption = this.label(control.surface, 'practiceOwnerName' + index, name, host.regions.name, 22, identityColorCss(color), true);
        if (caption.width > host.regions.name.width) {
            const characters = Array.from(name);
            do {
                characters.pop();
                caption.setText(characters.join('') + '…');
            } while (characters.length && caption.width > host.regions.name.width);
        }
        if (selected && this.data.coopMode) {
            const mark = host.regions.check;
            control.surface.add(practiceCheck(this.scene, mark.x, mark.y, mark.width, 0xe9f9ff).setName('selectedOwner'));
        }
        control.setEnabled(!!this.data.coopMode);
        control.root.setData('selected', selected);
        this.content.add(control.root);
    }

    private drawResult(): void {
        const { journey } = this.reward;
        this.content.setData({ owner: this.ownerIndex, targetId: journey.targetId });
        this.makePortrait(0);
        if (this.data.coopMode) this.makePortrait(1);
        const divider = this.host('Divider');
        this.content.add(this.scene.add.rectangle(divider.x, divider.y, divider.width, divider.height, 0xe8b350, .9).setDepth(divider.depth));
        if (this.receipt.coins > 0) {
            const h = this.host('Coins');
            const coins = this.scene.add.container(h.x, h.y).setDepth(h.depth);
            this.content.add(coins);
            this.art(coins, COPPER_COIN_TEXTURE, h.regions.icon, COPPER_COIN_FRAME).setData('rewardKind', 'coins');
            this.label(coins, 'victoryCoin' + this.ownerIndex, '+' + this.receipt.coins, h.regions.value, 50);
        }
        const loot = this.scene.add.container().setName('practiceVictoryLoot').setDepth(this.host('Loot1').depth);
        this.content.add(loot);
        this.showLoot(loot, 0);
        this.showSpeed();
        this.content.add(this.showJourney(journey).root);
        this.content.sort('depth');
    }

    private showLoot(row: Group, page: number): void {
        row.removeAll(true);
        row.setData('page', page);
        const loot = this.receipt.loot;
        const captions: Record<string, string> = {
            'První dokončené kolo': 'První kolo', 'Za bezchybný souboj!': 'Bez chyby', 'Za první porážku': 'První výhra',
            'Za dokončení arény': 'Za arénu', 'Speciální krystal': 'Vzácný',
        };
        const items: LootIcon[] = [];
        if (this.reward.mana > 0) {
            const owner = this.data.coopMode ? this.ownerIndex ? 'B' : 'A' : 'Solo';
            items.push({ key: 'mana-icon', value: '+' + this.reward.mana, caption: 'Za tempo',
                name: 'victoryMana' + owner + 'ValueHost', credited: true });
        }
        if (loot.arenaMana) items.push({ key: 'mana-icon', value: '+' + loot.arenaMana, caption: 'Za arénu', credited: true });
        items.push(...(loot.crystalDrops ?? []).map((c, i) => ({
            crystal: c, key: 'gemstone-icons', frame: c.tier === 'fragment' ? 3 : c.tier === 'prism' ? 5 : 1,
            value: String(c.value), caption: captions[loot.crystalLabels?.[i]] ?? 'Krystal', credited: true,
        })));
        if (loot.unlockedPet) items.push({ key: actorPortraitKey(this.scene, loot.unlockedPet.spriteKey), caption: 'Zachráněno' });
        if (loot.crystalOverflow) items.push({ key: 'gemstone-icons', frame: 1, value: '↓', caption: 'Na zemi' });
        if (this.data.arenaCompleted && this.data.nextCityArenaLevel !== undefined) {
            items.push({ key: 'catacomb-progress-journey-lock-open', value: String(this.data.nextCityArenaLevel), caption: 'Nová aréna' });
        }
        const perPage = 2;
        items.slice(page * perPage, (page + 1) * perPage).forEach((item, i) => {
            const h = this.host('Loot' + (i + 1)), r = h.regions;
            const group = this.scene.add.container(h.x, h.y).setDepth(h.depth);
            row.add(group);
            if (item.crystal?.mathoria) {
                rewardPiece(this.scene, group, { ...r.icon, x: 0 }, item.crystal);
            } else {
                this.art(group, item.key, item.value ? r.icon : { ...r.icon, x: 0 }, item.frame)
                    .setData('rewardKind', item.credited ? item.key : undefined);
                if (item.value) this.label(group, item.name ?? 'practiceLootValue' + i, item.value, r.value, 26);
            }
            this.label(group, 'practiceLootCaption' + i, item.caption, r.caption, 17, '#e8d6ac', true);
        });
        if (items.length > perPage) {
            const h = this.host('MoreLoot');
            const more = new PracticeChoiceControl(this.scene, h, 'practiceVictoryMoreLoot', 'enamel-control-socket', '', null,
                () => this.showLoot(row, (page + 1) % Math.ceil(items.length / perPage)));
            this.art(more.surface, 'enamel-continue-normal', h.regions.icon);
            row.add(more.root);
        }
        row.sort('depth');
    }

    private exampleTime(ms: number | null): number | null {
        return this.module.clockExample ? catacombTimeForProblem(ms, this.module.clockExample) : ms;
    }

    private personalTimes() {
        const { before, after } = this.reward.journey;
        return { before: this.exampleTime(before?.clock === 'normalized' ? before.medianMs : null),
            after: this.exampleTime(after.medianMs) };
    }

    private showSpeed(): void {
        const { before, after } = this.personalTimes();
        const comparable = before !== null && after !== null;
        const max = Math.max(before ?? 0, after ?? 0, 1);
        const tenths = comparable ? Math.round(after / 100) - Math.round(before / 100) : 0;
        this.clock(this.content, this.host('Clock'));
        this.label(this.content, 'practiceSpeedTitle', tenths < 0 ? 'Rychleji' : 'Rychlost', this.host('SpeedTitle'), 24, cream, true);
        if (comparable) {
            victoryArrow(this.scene, this.content, this.host('SpeedArrow'));
            const sign = tenths < 0 ? '−' : tenths > 0 ? '+' : '';
            this.label(this.content, 'practiceTimeChange', sign + formatPracticeTime(Math.abs(tenths) * 100), this.host('TimeChange'),
                26, tenths < 0 ? goodInk : beforeInk);
        }
        for (const [id, value] of [['Before', before], ['After', after]] as const) {
            if (id === 'Before' && !comparable) continue;
            const h = this.host(id), row = this.scene.add.container(h.x, h.y).setDepth(h.depth);
            const color = id === 'Before' ? beforeInk : afterInk;
            this.content.add(row);
            this.label(row, 'practice' + id + 'Label', id === 'Before' ? 'Dřív' : 'Teď', h.regions.label, 16, color, true);
            this.label(row, 'practice' + id + 'Time', formatPracticeTime(value), h.regions.time, 24, color);
            if (comparable) this.bar(row, h.regions.track, (value ?? 0) / max, id === 'Before' ? 0x9db7c7 : 0x0ae7d5,
                id === 'After' ? before / max : undefined);
        }
    }

    private bar(parent: Group, b: Box, to: number, color: number, from = to): void {
        const track = this.scene.add.graphics().setPosition(b.x - b.width / 2, b.y - b.height / 2);
        const draw = (fraction: number) => {
            const width = (b.width - 6) * fraction;
            track.clear().fillStyle(0x071b2c).fillRoundedRect(0, 0, b.width, b.height, b.height / 2)
                .lineStyle(1.6, 0xb4c3ce).strokeRoundedRect(0, 0, b.width, b.height, b.height / 2);
            if (width > 1) {
                track.fillStyle(color).fillRoundedRect(3, 3, width, b.height - 6, Math.min(width, b.height - 6) / 2);
                track.fillStyle(0xffffff, .19).fillRoundedRect(4, 4, Math.max(0, width - 2), (b.height - 6) / 3, 2);
            }
        };
        parent.add(track);
        draw(this.reduced ? to : from);
        if (!this.reduced && from !== to) {
            const tween = this.scene.tweens.addCounter({ from, to, duration: 620, ease: 'Sine.easeInOut',
                onUpdate: t => draw(t.getValue() ?? to) });
            track.once('destroy', () => tween.remove());
        }
    }

    private check(parent: Group, name: string, b: Box): void {
        const radius = Math.min(b.width, b.height) * .46;
        parent.add([this.scene.add.circle(b.x, b.y, radius, 0x079820).setStrokeStyle(2, 0x9af786).setName(name),
            practiceCheck(this.scene, b.x, b.y, radius * 1.45, 0xf5fff2)]);
    }

    private example(parent: Group, targetId: Journey['targetId'], r: Record<string, Box>): void {
        if (targetId === 'comparison_symbols') {
            [0, 1, 2].forEach((sign, i) => parent.add(drawComparisonSymbol(this.scene, sign, r.example.width / 3, 0xffe8aa)
                .setPosition(r.example.x + (i - 1) * r.example.width / 3, r.example.y)));
            return;
        }
        const definition = this.module.clockExample;
        const picture = definition?.form === 'result_unknown' && !definition.operator2;
        if (picture) {
            this.art(parent, 'catacomb-painted-operation-apple', r.exampleLeft);
            this.art(parent, 'catacomb-painted-operation-apple', r.exampleRight);
            this.label(parent, 'practiceModuleOperation', definition.operator === '-' ? '−' : '+', r.exampleOperator, 31);
        }
        this.label(parent, 'practiceModuleExample', this.module.compact.split(/\s{2,}/)[0], picture ? r.exampleText : r.example,
            picture ? 23 : 30);
    }

    private showJourney(journey: Journey): PracticeChoiceControl {
        const milestone = journey.after.milestone;
        const title = milestone ? CATACOMB_STAGE_LABELS[milestone.stage] : 'Zkouška';
        this.label(this.content, 'practiceJourneyTitle', journey.after.door === 'complete' ? title + ' ✓' : title,
            this.host('JourneyTitle'), 25, cream, true);
        const h = this.host('Journey'), r = h.regions;
        const card = new PracticeChoiceControl(this.scene, h, 'practiceVictoryJourney', 'practice-victory-rail', '', null, () => {
            const { ownerSlot, identity } = this.receipt;
            if (ownerSlot === undefined || ownerSlot === null || ownerSlot < 0) return;
            if (identity?.profileId && SaveSystem.readSnapshot(ownerSlot)?.player.gameplayProfileId !== identity.profileId) return;
            this.scene.scene.launch('CatacombOverviewScene', { targetId: journey.targetId, ownerSlot });
            this.scene.scene.sleep();
        });
        const { surface } = card;
        const readiness = milestone?.readiness;
        this.example(surface, journey.targetId, r);
        for (const divider of [r.divider, r.foxDivider]) {
            surface.add(this.scene.add.rectangle(divider.x, divider.y, divider.width, divider.height, 0xc89e57, .9));
        }
        // The two tracks compare the current value with a fixed goal. Reserve the arrow for changes over time.
        const speed = this.exampleTime(readiness?.speed.value ?? journey.after.milestoneMs);
        const speedTarget = this.exampleTime(readiness?.speed.target ?? journey.after.targetMs) ?? journey.after.targetMs;
        const pace = practiceTimeLabels(speed, speedTarget);
        const accuracy = readiness?.accuracy;
        this.clock(surface, r.clock);
        this.bar(surface, r.speedTrack, readiness?.speed.progress ?? 0, 0x0ae7d5);
        this.label(surface, 'practiceJourneyTime', pace.current + '   cíl ' + pace.target, r.speedLabel, 19, readiness?.speed.met ? goodInk : cream);
        if (readiness?.speed.met) this.check(surface, 'practiceSpeedMet', r.speedCheck);
        this.target(surface, r.target);
        this.bar(surface, r.accuracyTrack, accuracy?.progress ?? 0, accuracy?.met ? 0x0ae7d5 : 0xffbd30);
        const level = accuracy ? practiceAccuracyGoal(accuracy.value, accuracy.target) : '—';
        this.label(surface, 'practiceJourneyAccuracy', level, r.accuracyLabel, 19, accuracy?.met ? goodInk : pendingInk);
        if (accuracy?.met) this.check(surface, 'practiceAccuracyMet', r.accuracyCheck);
        if (accuracy?.value != null && !accuracy.met && journey.after.door !== 'complete') {
            const gap = formatPracticeAccuracyGap(accuracy.value, accuracy.target);
            this.label(surface, 'practiceAccuracyGap', 'Chybí ' + gap, r.accuracyGap, 16, pendingInk, true);
        }
        this.art(surface, 'practice-victory-fox', r.fox);
        this.label(surface, 'practiceJourneyExam', 'Zkouška', r.exam, 19, cream, true);
        victoryArrow(this.scene, surface, r.arrow);
        card.setEnabled(this.receipt.ownerSlot != null && this.receipt.ownerSlot >= 0);
        card.root.setData({ door: journey.after.door, targetId: journey.targetId });
        return card;
    }
}
