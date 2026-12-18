import type { CoinCurrency } from '../types';
import { ProgressionSystem } from './ProgressionSystem';

export const coinValues = { copper: 1, silver: 5, gold: 10, pouch: 100 } as const;

export const coinKeys = ['copper', 'silver', 'gold', 'pouch'] as const;
export type CoinKey = typeof coinKeys[number];

/** Pending money exists only for this visit. A purchase is the only write to a player's purse. */
export class ShopPayment {
    private readonly tray: CoinCurrency = { copper: 0, silver: 0, gold: 0, pouch: 0 };

    constructor(private readonly purse: Readonly<CoinCurrency>) {}

    count(key: CoinKey, inTray: boolean): number {
        return inTray ? this.tray[key] : this.purse[key] - this.tray[key];
    }

    moveOne(key: CoinKey, fromTray: boolean): boolean {
        if (this.count(key, fromTray) <= 0) return false;
        this.tray[key] += fromTray ? -1 : 1;
        return true;
    }

    refund(): void {
        for (const key of coinKeys) this.tray[key] = 0;
    }

    get total(): number {
        return ProgressionSystem.getTotalCoinValue(this.tray);
    }
}
