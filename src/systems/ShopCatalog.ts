import type { ItemDefinition, PlayerState } from '../types';

export type ShopCity = NonNullable<ItemDefinition['shopCity']>;

/** Recheck on select and at checkout, including a token offer with a different price. */
export function isShopUpgrade(
    items: readonly ItemDefinition[],
    player: Pick<PlayerState, 'equippedWeapon' | 'equippedShield'>,
    item: ItemDefinition,
): boolean {
    if (item.type !== 'weapon' && item.type !== 'shield') return false;
    const equipped = item.type === 'weapon' ? player.equippedWeapon : player.equippedShield;
    if (equipped === item.id) return false;
    const current = items.find(candidate => candidate.id === equipped);
    if (!current) return true;
    const rank = (entry: ItemDefinition) => entry.type === 'weapon'
        ? entry.attackBonus ?? entry.damageMultiplier ?? 0 : entry.blockPower ?? entry.blockAttempts ?? 0;
    return rank(item) > rank(current) ||
        (rank(item) === rank(current) && (item.tier ?? 0) > (current.tier ?? 0));
}

/** The three editor-owned shelf hosts display the local equipment progression. */
export function getShopEquipment(
    items: readonly ItemDefinition[],
    city: ShopCity,
    type: 'weapon' | 'shield',
): ItemDefinition[] {
    return items.filter(item => item.type === type && (item.shopCity ?? 'mathoria') === city)
        .sort((a, b) => (a.tier ?? 0) - (b.tier ?? 0))
        .slice(0, 3);
}
