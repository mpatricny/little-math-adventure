import Phaser from 'phaser';
import { sfx } from '../audio/AudioDirector';
import type { SceneBuilder } from '../systems/SceneBuilder';
import type { PuzzleInstance, SumPuzzle } from '../types/puzzles';
import { forestLight } from './ForestLight';
import { ForestRelief } from './ForestRelief';

type Host = { x: number; y: number; width: number; height: number; depth: number };
type Container = Phaser.GameObjects.Container;
type Crystal = {
    root: Container; surface: Container; lift: Container; lit: Phaser.GameObjects.Image;
    number: Phaser.GameObjects.Text; relief: ForestRelief; selected: boolean;
    value: number; home: Host; glow: Phaser.GameObjects.Image; slot: number;
};

/** One view for the shrine and the original forest-map offering. State stores physical indices in tap order. */
export class ForestAltar {
    readonly crystals: Crystal[];
    readonly button: Container;
    private readonly choice: number[];
    private readonly slots: { root: Container; bezel: Phaser.GameObjects.Image; host: Host }[];
    private readonly target: Phaser.GameObjects.Text;
    private readonly check: Phaser.GameObjects.Image;
    private readonly relation: Phaser.GameObjects.Graphics;
    private readonly question: Phaser.GameObjects.Text;
    private readonly sum: Phaser.GameObjects.Text;
    private readonly parts: (Container | Phaser.GameObjects.Image | Phaser.GameObjects.Text | Phaser.GameObjects.Graphics)[] = [];
    private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    private enabled = false;
    private answered = false;
    private solved = false;
    private seconds = 0;
    private demo?: Phaser.GameObjects.Image;
    private demoStart?: Phaser.Time.TimerEvent;

    constructor(private readonly scene: Phaser.Scene, private readonly layout: SceneBuilder,
        private readonly puzzle: PuzzleInstance<SumPuzzle>, field: 'selection' | 'items',
        private readonly submit: (correct: boolean) => void) {
        this.choice = (puzzle.state[field] ??= []) as number[];
        this.place('ritualShelfHost', 'forest-altar-shelf');
        this.place('ritualLeftBankHost', 'forest-altar-shelf');
        this.place('ritualRightBankHost', 'forest-altar-shelf');
        const slab = this.place('ritualStoneHost', 'forest-altar-stone');
        // Bake one light for the large stone. Only the six small gems need dynamic lighting.
        new ForestRelief(slab, 'forest-altar-stone-surface', 940).light(0, -.16, .055, .39, true);
        const goal = this.host('ritualTargetHost');
        this.place('ritualTargetHost', 'forest-altar-goal');
        this.target = this.label(goal, String(puzzle.payload.target), 66, '#fff3bb');
        this.parts.push(this.target);
        for (let i = 0; i < 2; i++) {
            const box = this.host('ritualPlus' + i + 'Host');
            this.parts.push(this.label(box, '+', 48));
        }
        const sign = this.host('ritualRelationHost');
        this.relation = scene.add.graphics().setPosition(sign.x, sign.y).setDepth(sign.depth);
        this.question = this.label(sign, '?', 57, '#ffecb3');
        this.sum = this.label(this.host('ritualResultHost'), '', 54, '#ffb28d').setVisible(false);
        this.parts.push(this.relation, this.question, this.sum);

        this.slots = Array.from({ length: 3 }, (_, i) => {
            const host = this.host('ritualSlot' + i + 'Host');
            const well = this.art('forest-altar-well', 89, 106);
            const bezel = this.art('forest-altar-bezel', 95, 112);
            const root = this.control(host, 'altar-slot-' + i);
            root.add([well, bezel]);
            this.bind(root, () => {
                const id = this.choice[i];
                if (id !== undefined) this.toggle(id);
            }, lift => {
                const crystal = this.crystals?.[this.choice[i]];
                if (crystal) crystal.lift.y = lift;
            });
            return { root, bezel, host };
        });
        this.crystals = puzzle.payload.values.map((value, i) => this.crystal(value, i));
        this.button = this.control(this.host('ritualButtonHost'), 'guardianRitualButton');
        const face = scene.add.container(0, 0);
        const idle = this.art('forest-altar-check-off', 94, 94);
        this.check = this.art('forest-altar-check', 94, 94);
        face.add([idle, this.check]);
        this.button.add(face);
        this.bind(this.button, () => this.confirm(), lift => { face.y = lift; });
        this.draw(false);

        // A neutral, unnumbered rehearsal never picks a solution or writes to the attempt.
        if (!this.choice.length && !this.reduced) this.demoStart = scene.time.delayedCall(2800, () => this.demonstrate());
        if (!this.reduced) scene.events.on(Phaser.Scenes.Events.UPDATE, this.animate, this);
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.stop, this);
    }

    private host(id: string): Host {
        const node = this.layout.get<Container>(id);
        const def = this.layout.getElementDef(id);
        if (!node || !def?.width || !def.height) throw new Error('Missing altar layout ' + id);
        return { x: node.x, y: node.y, depth: node.depth, width: def.width, height: def.height };
    }

    private art(key: string, w: number, h: number): Phaser.GameObjects.Image {
        const image = this.scene.add.image(0, 0, key);
        return image.setScale(Math.min(w / image.width, h / image.height));
    }

    private place(id: string, key: string): Phaser.GameObjects.Image {
        const box = this.host(id);
        const img = this.art(key, box.width, box.height).setPosition(box.x, box.y).setDepth(box.depth).setName(id + '-art');
        this.parts.push(img);
        return img;
    }

    private label(box: Host, text: string, size: number, color = '#fffde9'): Phaser.GameObjects.Text {
        return this.scene.add.text(box.x, box.y, text, {
            resolution: 2, fontFamily: 'Arial, sans-serif', fontSize: size + 'px', fontStyle: 'bold',
            color, stroke: '#11231e', strokeThickness: size >= 50 ? 6 : 4,
        }).setOrigin(.5).setDepth(box.depth);
    }

    private control(box: Host, name: string): Container {
        const root = this.scene.add.container(box.x, box.y).setDepth(box.depth)
            .setSize(box.width, box.height).setName(name).setInteractive({ useHandCursor: true });
        this.parts.push(root);
        return root;
    }

    private bind(root: Container, tap: () => void, lift: (dy: number) => void): void {
        let held: number | undefined;
        const reset = () => { held = undefined; lift(0); };
        root.on('pointerover', () => lift(-3));
        root.on('pointerdown', (p: Phaser.Input.Pointer) => {
            if (held !== undefined) return;
            this.cancelDemo();
            held = p.id;
            lift(2);
        });
        root.on('pointerup', (p: Phaser.Input.Pointer) => {
            if (held !== p.id) return;
            reset();
            if (!this.solved) tap();
        });
        root.on('pointerout', reset);
        root.on('reset-press', reset);
        this.scene.events.on(Phaser.Scenes.Events.PAUSE, reset);
        this.scene.input.on('gameout', reset);
        root.once('destroy', () => {
            this.scene.events.off(Phaser.Scenes.Events.PAUSE, reset);
            this.scene.input.off('gameout', reset);
        });
    }

    private crystal(value: number, id: number): Crystal {
        const home = this.host('ritualCrystal' + id + 'Host');
        const root = this.control(home, 'altar-gem-' + id).setData('value', value);
        const well = this.art('forest-altar-well', home.width - 18, home.height - 18);
        const glow = forestLight(this.scene, 0, 18, 245, '#00e5c4').setAlpha(.28);
        const gem = this.art('forest-altar-gem', home.width - 18, home.height - 18);
        const lit = this.art('forest-altar-gem-lit', home.width - 18, home.height - 18).setAlpha(.045);
        const relief = new ForestRelief(gem, 'forest-altar-gem-surface', 166, true);
        relief.light(0, -.24, -.24, .45, true);
        const number = this.label(home, String(value), value > 9 ? 60 : 71).setPosition(0, 13);
        const lift = this.scene.add.container(0, 0, [gem, lit, number]);
        const surface = this.scene.add.container(0, 0, [glow, lift]);
        root.add([well, surface]);
        const item: Crystal = { root, home, surface, lift, lit, number, value, glow, relief, slot: -1, selected: false };
        this.bind(root, () => this.toggle(id), dy => {
            item.lift.y = dy;
            item.lit.alpha = dy ? .38 : .045;
        });
        return item;
    }

    private toggle(id: number): void {
        if (this.solved) return;
        const found = this.choice.indexOf(id);
        if (found >= 0) this.choice.splice(found, 1);
        else if (this.choice.length < 3) this.choice.push(id);
        else {
            // All sockets are full. Indicate the three removable gems together.
            this.slots.forEach(s => this.pulse(s.host, '#ffd85a'));
            return;
        }
        this.answered = false;
        this.sum.setVisible(false);
        this.draw(!this.reduced);
        sfx(this.scene, 'puzzle.stone_move');
    }

    private draw(move: boolean): void {
        this.slots.forEach(({ root, bezel }, slot) => {
            const occupied = this.choice[slot] !== undefined;
            bezel.setVisible(occupied);
            root.emit('reset-press');
            if (occupied && !this.solved) root.setInteractive({ useHandCursor: true });
            else root.disableInteractive();
        });
        this.crystals.forEach((c, i) => {
            const slot = this.choice.indexOf(i);
            c.selected = slot >= 0;
            c.root.setData('selected', c.selected);
            if (move && slot === c.slot) return;
            c.slot = slot;
            c.root.emit('reset-press');
            const dest = c.selected ? this.slots[slot].host : c.home;
            const x = dest.x - c.home.x, y = dest.y - c.home.y, scale = c.selected ? .497 : 1;
            this.scene.tweens.killTweensOf(c.surface);
            if (move) this.scene.tweens.add({ targets: c.surface, x, y, scale, duration: 235, ease: 'Sine.easeInOut' });
            else c.surface.setPosition(x, y).setScale(scale);
            c.number.setFontSize(c.selected ? (c.value > 9 ? 77 : 87) : (c.value > 9 ? 60 : 71));
        });
        this.enabled = this.choice.length === 3 && !this.answered && !this.solved;
        this.button.emit('reset-press');
        if (this.enabled) this.button.setInteractive({ useHandCursor: true });
        else this.button.disableInteractive();
        this.check.setVisible(this.enabled || this.solved);
        this.target.setColor(this.solved ? '#b7ff99' : '#fff3bb');
        this.drawRelation();
    }

    private drawRelation(wrongTotal?: number): void {
        // Never show a false equality or reveal correctness before the explicit check.
        const pending = this.choice.length === 3 && !this.solved && wrongTotal === undefined;
        this.question.setVisible(pending);
        const g = this.relation.clear();
        if (pending) return;
        const box = this.host('ritualRelationHost');
        const half = box.width * .46;
        if (wrongTotal !== undefined) {
            const dir = wrongTotal > this.puzzle.payload.target ? 1 : -1;
            g.lineStyle(10, 0xffaa78);
            g.beginPath().moveTo(-dir * half * .7, -box.height * .39)
                .lineTo(dir * half * .72, 0).lineTo(-dir * half * .7, box.height * .39).strokePath();
        } else {
            g.fillStyle(this.solved ? 0xb7ff99 : 0xffefb5);
            for (const y of [-18, 6]) g.fillRoundedRect(-half, y, 2 * half, 12, 2);
        }
    }

    private confirm(): void {
        if (!this.enabled || this.solved || this.choice.length !== 3) return;
        this.cancelDemo();
        const total = this.choice.reduce((n, i) => n + this.crystals[i].value, 0);
        this.solved = total === this.puzzle.payload.target;
        this.answered = true;
        this.draw(false);
        if (this.solved) {
            this.crystals.forEach(c => c.root.disableInteractive());
            this.slots.forEach(slot => this.pulse(slot.host, '#43ffc9'));
            this.pulse(this.host('ritualTargetHost'), '#99ff6b');
        } else {
            this.drawRelation(total);
            this.sum.setText(String(total)).setVisible(true);
            this.target.setColor('#ffc896');
            this.pulse(this.host('ritualTargetHost'), '#ff8644');
        }
        this.submit(this.solved);
    }

    private pulse(box: Host, color: string): void {
        const light = forestLight(this.scene, box.x, box.y, box.width * 1.77, color).setDepth(box.depth + 1).setAlpha(.72);
        this.scene.tweens.add({ targets: light, alpha: 0, duration: 660, onComplete: () => light.destroy() });
    }

    private demonstrate(): void {
        if (this.solved || this.choice.length) return;
        const source = this.crystals[0].home, slot = this.slots[0].host;
        const demo = this.demo = this.art('forest-altar-gem-lit', 90, 106)
            .setPosition(source.x, source.y).setDepth(source.depth + 2).setAlpha(.54);
        this.scene.tweens.add({
            targets: demo, x: slot.x, y: slot.y, duration: 735, hold: 300, yoyo: true, ease: 'Cubic.easeInOut',
            onComplete: () => this.cancelDemo(),
        });
    }

    private cancelDemo(): void {
        this.demoStart?.remove();
        this.demoStart = undefined;
        if (!this.demo) return;
        this.scene.tweens.killTweensOf(this.demo);
        this.demo.destroy();
        this.demo = undefined;
    }

    private animate(_time: number, delta: number): void {
        this.seconds += Math.min(60, delta) / 1000;
        const t = this.seconds;
        this.crystals.forEach((gem, i) => {
            const u = t * 1.9 + .84 * i;
            gem.glow.alpha = .19 + .094 * Math.sin(u);
            gem.relief.light(t, .42 * Math.sin(u), -.25 + .22 * Math.cos(u), .53, true);
        });
    }

    private stop(): void {
        this.cancelDemo();
        this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.animate, this);
    }

    expire(): void {
        this.stop();
        for (const root of [this.button, ...this.crystals.map(c => c.root), ...this.slots.map(s => s.root)]) {
            root.emit('reset-press');
            root.disableInteractive();
        }
        this.check.setVisible(false);
        this.scene.tweens.add({ targets: this.parts, alpha: 0, duration: 540 });
    }

    /** Release the three selected crystals into the original shrine seal. */
    release(x: number, y: number): void {
        this.stop();
        this.crystals.forEach(c => {
            if (!c.selected) return;
            const echo = this.art('forest-altar-gem-lit', 78, 88)
                .setPosition(c.root.x + c.surface.x, c.root.y + c.surface.y).setDepth(this.button.depth + 1);
            c.surface.setVisible(false);
            this.scene.tweens.add({ targets: echo, x, y, alpha: 0, duration: this.reduced ? 1 : 610,
                delay: c.slot * 57, ease: 'Cubic.easeInOut', onComplete: () => echo.destroy() });
        });
        this.scene.tweens.add({ targets: this.parts, alpha: 0, duration: 320 });
    }
}
