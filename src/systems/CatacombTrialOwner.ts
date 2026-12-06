import { CoopSessionManager } from './CoopSessionManager';
import { GameStateManager } from './GameStateManager';
import { MasterySystem } from './MasterySystem';
import { SaveSystem } from './SaveSystem';
import type { PlayerState } from '../types';

function restore<T extends object>(target: T, previous: T): void {
    for (const key of Object.keys(target) as (keyof T)[]) {
        if (!(key in previous)) Reflect.deleteProperty(target, key);
    }
    Object.assign(target, previous);
}

/** Only explicit entry activates a participant; browsing a panel never calls this adapter. */
export class CatacombTrialOwner {
    private state = GameStateManager.getInstance();
    private coop = CoopSessionManager.getInstance();
    private previous = this.coop.getActivePlayer();
    private activePlayer?: PlayerState;
    readonly slot: number;
    readonly participant: 'A' | 'B' | null;
    constructor(slot = GameStateManager.getInstance().getActiveSlotIndex() ?? -1) {
        this.slot = slot;
        this.participant = this.coop.isCoopActive()
            ? slot === this.coop.getPlayerASlotIndex() ? 'A' : slot === this.coop.getPlayerBSlotIndex() ? 'B' : null
            : null;
    }
    activate(): boolean {
        if (this.coop.isCoopActive()) {
            if (!this.participant) return false;
            if (this.participant === 'A') this.coop.activatePlayerA(); else this.coop.activatePlayerB();
        }
        if ((this.state.getActiveSlotIndex() ?? -1) !== this.slot) return false;
        this.activePlayer = this.state.getPlayer();
        MasterySystem.getInstance().setActiveData(this.coop.isCoopActive() ? this.data : null);
        return true;
    }
    isCurrent(): boolean {
        return (this.state.getActiveSlotIndex() ?? -1) === this.slot && this.activePlayer === this.state.getPlayer();
    }
    get player() { return this.state.getPlayer(); }
    get data() { return this.coop.isCoopActive()
        ? this.participant === 'A' ? this.coop.getPlayerAMasteryData()! : this.coop.getPlayerBMasteryData()!
        : this.state.getMasteryData()!; }
    save(): boolean {
        if (!this.isCurrent()) return false;
        if (this.coop.isCoopActive()) this.coop.persistActiveMasteryProgress(); else this.state.save();
        return true;
    }
    /** A result is visible only once its learning and reward belong to the same stored owner. */
    commitReward<T>(apply: () => T): T | null {
        if (!this.isCurrent() || this.slot < 0) return null;
        const { player, data } = this;
        const previousPlayer = structuredClone(player), previousData = structuredClone(data);
        let committed = false;
        try {
            const reward = apply();
            this.save();
            const saved = SaveSystem.readSnapshot(this.slot);
            committed = !!saved && JSON.stringify(saved.player) === JSON.stringify(player)
                && JSON.stringify(saved.mathStats.masteryData) === JSON.stringify(data);
            return committed ? reward : null;
        } catch (error) {
            console.warn('[CatacombTrial] Reward did not commit', error);
            return null;
        } finally {
            if (!committed) {
                restore(player, previousPlayer);
                restore(data, previousData);
                // Co-op persists a separate copy on the active game state.
                if (this.isCurrent()) this.coop.refreshActiveMasteryProgress();
            }
        }
    }
    release(): void {
        this.save();
        MasterySystem.getInstance().setActiveData(null);
        if (this.coop.isCoopActive()) {
            if (this.previous === 'A') this.coop.activatePlayerA(); else this.coop.activatePlayerB();
        }
    }
}
