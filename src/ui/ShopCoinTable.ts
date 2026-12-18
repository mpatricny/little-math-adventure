import Phaser from 'phaser';
import type { CoinCurrency } from '../types';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { ShopPayment, coinKeys, coinValues, type CoinKey } from '../systems/ShopPayment';
import { COPPER_COIN_FRAME } from './CoinArt';

const frame = { copper: COPPER_COIN_FRAME, silver: 2, gold: 0, pouch: 0 };
type Pile = Phaser.GameObjects.Container & {
    coinType: { key: CoinKey; value: number };
    inPaymentArea: boolean;
    art: Phaser.GameObjects.Image;
    label: Phaser.GameObjects.Text;
    badge: Phaser.GameObjects.Image;
    quantity: number;
};

/** Two fixed rows. Every denomination keeps its own seat even when temporarily empty. */
export class ShopCoinTable {
    private payment: ShopPayment;
    private readonly piles: Pile[] = [];
    private gesture?: { pointer: number; source: Pile; ghost?: Phaser.GameObjects.Image };
    private demo?: Phaser.Tweens.Tween;
    private demonstrated = false;
    private readonly flights = new Set<Phaser.GameObjects.Image>();
    readonly paymentArea: Phaser.GameObjects.Rectangle;
    private readonly walletArea: Phaser.GameObjects.Rectangle;

    constructor(
        private readonly scene: Phaser.Scene,
        private readonly builder: SceneBuilder,
        purse: CoinCurrency,
        private readonly canMove: () => boolean,
        private readonly changed: () => void,
    ) {
        this.payment = new ShopPayment(purse);
        const area = (id: string) => {
            const box = builder.getMarker(id)!;
            return scene.add.rectangle(box.x + box.width / 2, box.y + box.height / 2, box.width, box.height, 0, 0);
        };
        this.paymentArea = area('marker-2');
        this.walletArea = area('marker-3');
        for (const inTray of [false, true]) {
            const id = inTray ? 'shopTrayCoins' : 'shopWalletCoins';
            const host = builder.get<Phaser.GameObjects.Container>(id)!;
            const { width, height } = builder.getElementDef(id)!;
            const pitch = width! / coinKeys.length;
            coinKeys.forEach((key, index) => {
                const x = host.x + (index - (coinKeys.length - 1) / 2) * pitch;
                this.piles.push(this.pile(key, inTray, x, host.y, Math.min(pitch, height!), host.depth));
            });
        }
        this.refresh();
        scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cancelMotion());
    }

    get total() { return this.payment.total; }
    get wallet() { return this.piles.filter(p => !p.inPaymentArea && p.quantity > 0); }
    get tray() { return this.piles.filter(p => p.inPaymentArea && p.quantity > 0); }
    get busy() { return !!this.gesture; }

    private pile(key: CoinKey, inTray: boolean, x: number, y: number, side: number, depth: number): Pile {
        const art = this.scene.add.image(0, 0, key === 'pouch' ? 'coin-pouch' : 'shop-coins-sheet', frame[key]);
        // The coin sheet has a transparent rim. The pouch is tightly cropped.
        const size = side * (key === 'pouch' ? .86 : 1.07);
        art.setScale(Math.min(size / art.width, size / art.height));
        const shadow = this.scene.add.ellipse(1, side * .31, side * .65, side * .16, 0x210e07, .42);
        const badge = this.scene.add.image(0, 0, 'shop-art-badge');
        const label = this.scene.add.text(0, 0, '', {
            resolution: 2, fontFamily: 'Arial, sans-serif', fontStyle: 'bold',
            fontSize: Math.round(side * .24) + 'px', color: '#fff8e9',
        }).setOrigin(.5);
        const root = Object.assign(this.scene.add.container(x, y, [shadow, art, badge, label]), {
            coinType: { key, value: coinValues[key] }, inPaymentArea: inTray, art, badge, label, quantity: 0,
        });
        root.setName((inTray ? 'tray-' : 'wallet-') + key).setDepth(depth).setSize(side, side);
        root.setInteractive({ useHandCursor: true });
        this.scene.input.setDraggable(root);
        // Phaser starts the drag on pointer-down. Handle a tap and a drag exactly once, on release.
        root.on('dragstart', (pointer: Phaser.Input.Pointer) => {
            if (this.gesture || !this.canMove() || !root.quantity) return;
            this.stopDemo();
            this.gesture = { pointer: pointer.id, source: root };
        });
        root.on('drag', (pointer: Phaser.Input.Pointer) => {
            const drag = this.gesture;
            if (!drag || drag.pointer !== pointer.id || drag.source !== root) return;
            if (!drag.ghost && pointer.getDistance() < 14) return;
            drag.ghost ??= this.copy(root);
            drag.ghost.setPosition(pointer.x, pointer.y);
        });
        root.on('dragend', (pointer: Phaser.Input.Pointer) => {
            const drag = this.gesture;
            if (!drag || drag.pointer !== pointer.id || drag.source !== root) return;
            this.gesture = undefined;
            const target = inTray ? this.walletArea : this.paymentArea;
            const tap = !drag.ghost && pointer.getDistance() < 14;
            const drop = target.getBounds().contains(pointer.x, pointer.y);
            if (!pointer.wasCanceled && (tap || drop) && this.canMove() && this.payment.moveOne(key, inTray)) {
                this.demonstrated = true;
                this.fly(root, drag.ghost);
                this.refresh();
                this.changed();
            } else drag.ghost?.destroy();
        });
        return root;
    }

    private copy(source: Pile) {
        return this.scene.add.image(source.x, source.y, source.art.texture.key, source.art.frame.name)
            .setScale(source.art.scaleX).setDepth(this.builder.get<Phaser.GameObjects.Container>('shopCoinMotion')!.depth);
    }

    private fly(source: Pile, ghost?: Phaser.GameObjects.Image) {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            ghost?.destroy();
            return;
        }
        const destination = this.piles.find(p => p.coinType.key === source.coinType.key && p !== source)!;
        const image = ghost ?? this.copy(source);
        this.flights.add(image);
        this.scene.tweens.add({
            targets: image, x: destination.x, y: destination.y, scale: destination.art.scaleX,
            duration: ghost ? 105 : 205, ease: 'Sine.easeOut',
            onComplete: () => { this.flights.delete(image); image.destroy(); },
        });
    }

    /** A ghost shows the gesture. It is never a playable coin or a payment. */
    demonstrate(): void {
        this.stopDemo();
        const source = this.wallet[0];
        if (!source || this.demonstrated || this.total || this.busy || !this.canMove()) return;
        const host = this.builder.get<Phaser.GameObjects.Container>('shopCoinDemo')!;
        const dx = source.x - host.x, dy = source.y - host.y;
        const path = this.scene.add.graphics();
        const ghost = this.copy(source).setAlpha(.86);
        const yAt = (t: number) => dy * (1 - t) - Math.sin(Math.PI * t) * 32;
        path.lineStyle(3, 0xffe79a, .86).strokeCircle(0, 0, source.width * .4);
        for (let i = 1; i < 10; i++) {
            const t = i / 10;
            path.fillStyle(0x291e14, .8).fillCircle(dx * (1 - t), yAt(t), 5);
            path.fillStyle(0xffedb5).fillCircle(dx * (1 - t), yAt(t), 3);
        }
        host.add([path, ghost]);
        const draw = (t: number) => {
            ghost.setPosition(dx * (1 - t), yAt(t));
            host.setAlpha(Math.min(1, t * 16, (1 - t) * 8));
        };
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        draw(still ? .6 : 0);
        this.demo = this.scene.tweens.addCounter({
            from: 0, to: 1, duration: 1850,
            onUpdate: tween => { if (!still) draw(tween.getValue() ?? 0); },
            onComplete: () => { host.removeAll(true); this.demo = undefined; },
        });
    }

    stopDemo(): void {
        this.demo?.stop();
        this.demo = undefined;
        const host = this.builder.get<Phaser.GameObjects.Container>('shopCoinDemo');
        if (host?.active) host.removeAll(true);
    }

    private cancelMotion(): void {
        this.stopDemo();
        this.gesture?.ghost?.destroy();
        this.gesture = undefined;
        for (const image of this.flights) {
            this.scene.tweens.killTweensOf(image);
            image.destroy();
        }
        this.flights.clear();
    }

    private refresh(): void {
        for (const pile of this.piles) {
            const count = this.payment.count(pile.coinType.key, pile.inPaymentArea);
            pile.setVisible(count > 0);
            pile.input!.enabled = count > 0;
            if (count === pile.quantity) continue;
            pile.quantity = count;
            if (!count) continue;
            const { badge, label, width } = pile;
            label.setText(String(count));
            const size = width * .38;
            const x = (width - size) / 2 - 1, y = (width - size) / 2 - 1;
            label.setPosition(x, y).setScale(Math.min(1, size * .74 / label.width));
            badge.setPosition(x, y).setScale(Math.min(size / badge.width, size / badge.height));
        }
    }

    refund(): void {
        this.cancelMotion();
        for (const pile of this.tray) this.fly(pile);
        this.payment.refund();
        this.refresh();
    }

    reset(purse: CoinCurrency): void {
        this.cancelMotion();
        this.payment = new ShopPayment(purse);
        this.refresh();
    }
}
