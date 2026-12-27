import type Phaser from 'phaser';
import type { PlayerState } from '../types';
import type { SceneBuilder } from '../systems/SceneBuilder';
import { CoopSessionManager } from '../systems/CoopSessionManager';
import { ManaSystem } from '../systems/ManaSystem';
import { ProgressionSystem } from '../systems/ProgressionSystem';
import { SaveSystem } from '../systems/SaveSystem';
import { identityColorCss } from '../systems/PlayerIdentity';
import { roundPortrait } from './PlayerPortrait';

type Pair = [PlayerState, PlayerState];

/** Reading the balances must never save a slot or change the current player. */
export function resourcePlayers(current: PlayerState): Pair | null {
    const coop = CoopSessionManager.getInstance();
    const other = coop.readPartnerSnapshot();
    if (!other) return null;
    return coop.getActivePlayer() === 'A' ? [current, other] : [other, current];
}

/** The V2 artwork has two fixed portrait sockets. Only the gold rim moves. */
export class CoopResourceHud {
    readonly root: Phaser.GameObjects.Container;
    private readonly rows: {
        rim: Phaser.GameObjects.Image;
        mana: Phaser.GameObjects.Text;
        coins: Phaser.GameObjects.Text;
    }[];

    constructor(scene: Phaser.Scene, builder: SceneBuilder, players: Pair, active: number) {
        const host = builder.get<Phaser.GameObjects.Container>('coopResourceHost')!;
        const layout = builder.getElementDef('coopResourceHost')!;
        const root = this.root = scene.add.container(host.x, host.y)
            .setDepth(host.depth).setName('coopResources');
        const panel = scene.add.image(0, 0, 'coop-resources');
        const scale = Math.min(layout.width! / panel.width, layout.height! / panel.height);
        root.add(panel.setScale(scale));
        const coop = CoopSessionManager.getInstance();
        const slots = [coop.getPlayerASlotIndex(), coop.getPlayerBSlotIndex()];
        const identities = players.map((player, index) => SaveSystem.getProfileIdentity(player, slots[index]));
        const [a, b] = identities;
        const twins = a.characterType === b.characterType && a.heroLook?.hair === b.heroLook?.hair
            && a.heroLook?.color === b.heroLook?.color;
        this.rows = identities.map((owner, index) => {
            const x = -124.5 * scale, y = (index ? 23 : -24) * scale;
            const face = roundPortrait(scene, owner, 44, '-resources-' + index)
                .setScale(scale / 2).setPosition(x, y);
            const rim = scene.add.image(x, y, 'coop-bronze').setScale(scale);
            root.add([face, rim]);
            // Matching outfits still have the same colour/number as their town badges.
            if (twins) root.add(scene.add.text(x + 16 * scale, y + 7 * scale, String(owner.number), {
                resolution: 2, fontFamily: 'Arial', fontStyle: 'bold', fontSize: '14px',
                stroke: '#160c08', strokeThickness: 3, color: identityColorCss(owner.color),
            }).setOrigin(.5));
            const value = (name: string, offset: number) => scene.add.text(offset * scale, y, '', {
                resolution: 2, fontFamily: 'Georgia, serif', fontStyle: 'bold', fontSize: '22px',
                stroke: '#241007', strokeThickness: 3, color: '#fff1be',
            }).setOrigin(.5).setName(name + index);
            const mana = value('mana', -6), coins = value('coins', 108);
            root.add([mana, coins]);
            return { rim, mana, coins };
        });
        this.setPlayers(players);
        this.setActivePlayer(active);
    }

    setActivePlayer(index: number): void {
        this.rows.forEach(({ rim }, i) => rim.setTexture(i === index ? 'coop-gold' : 'coop-bronze'));
        this.root.setData('activePlayer', index);
    }

    setPlayers(players: Pair): void {
        const number = (label: Phaser.GameObjects.Text, value: number) => {
            label.setFontSize(22).setText(String(Math.max(0, Math.round(value))));
            // Each number has 58 pixels of clear wood between the icon and the next inset.
            if (label.width > 58) label.setFontSize(Math.floor(22 * 58 / label.width));
        };
        this.rows.forEach(({ mana, coins }, i) => {
            number(mana, ManaSystem.getMana(players[i]));
            number(coins, ProgressionSystem.getTotalCoinValue(players[i].coins));
        });
    }

    destroy(): void { this.root.destroy(true); }
}
