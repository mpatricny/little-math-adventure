import { describe, expect, it, vi } from 'vitest';
import type { CoinCurrency, ItemDefinition, PlayerState } from '../../types';
import catalog from '../../../public/assets/data/items.json';
import { coinKeys, coinValues, ShopPayment } from '../ShopPayment';
import { getShopEquipment, isShopUpgrade } from '../ShopCatalog';
import { ProgressionSystem } from '../ProgressionSystem';

vi.mock('phaser', () => ({ default: {} }));

const items = catalog as ItemDefinition[];
const purse: CoinCurrency = { copper: 5, silver: 1, gold: 17, pouch: 4 };

describe('ShopPayment', () => {
    it('never mixes denominations, even with more coins than could fit in the old grid', () => {
        const original = Object.freeze({ ...purse });
        const pending = new ShopPayment(original);
        let paid = 0;
        for (const key of coinKeys) {
            expect(pending.moveOne(key, true)).toBe(false);
            for (let n = 1; n <= original[key]; n++) {
                expect(pending.moveOne(key, false)).toBe(true);
                expect(pending.count(key, false)).toBe(original[key] - n);
                expect(pending.count(key, true)).toBe(n);
                paid += coinValues[key];
                expect(pending.total).toBe(paid);
            }
            expect(pending.moveOne(key, false)).toBe(false);
        }
        expect(pending.total).toBe(ProgressionSystem.getTotalCoinValue(original));
        for (const key of coinKeys) {
            expect(pending.moveOne(key, true)).toBe(true);
            expect(pending.count(key, false)).toBe(1);
        }
        pending.refund();
        pending.refund();
        expect(pending.total).toBe(0);
        for (const key of coinKeys) expect(pending.count(key, false)).toBe(original[key]);
        expect(original).toEqual(purse);
    });

    it('can make exact payment for all amounts in a normalised purse', () => {
        for (const amount of [0, 1, 3, 5, 8, 9, 10, 25, 99, 109, 199, 1000]) {
            const player = { coins: { copper: amount, silver: 0, gold: 0, pouch: 0 } } as PlayerState;
            ProgressionSystem.normalizeCoins(player);
            for (let price = 0; price <= amount; price++) {
                const payment = new ShopPayment(player.coins);
                for (const key of [...coinKeys].reverse()) {
                    while (payment.total + coinValues[key] <= price && payment.moveOne(key, false)) { /* one tap */ }
                }
                expect(payment.total).toBe(price);
            }
        }
    });
});

describe('Equipment eligibility on selection and checkout', () => {
    for (const type of ['weapon', 'shield'] as const) {
        it('keeps equipped and earlier ' + type + ' slots unavailable across towns', () => {
            const stock = ['mathoria', 'silverpond'] as const;
            const offers = stock.flatMap(city => getShopEquipment(items, city, type));
            expect(offers).toHaveLength(6);
            const player = { equippedWeapon: null, equippedShield: null } as PlayerState;
            for (const [i, offer] of offers.entries()) {
                expect(isShopUpgrade(items, player, offer)).toBe(true);
                player[type === 'weapon' ? 'equippedWeapon' : 'equippedShield'] = offer.id;
                for (const earlier of offers.slice(0, i + 1)) {
                    expect(isShopUpgrade(items, player, { ...earlier, price: 0 })).toBe(false);
                }
            }
        });
    }
});
