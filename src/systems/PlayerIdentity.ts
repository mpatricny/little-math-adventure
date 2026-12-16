import type { CharacterType, PlayerState } from '../types';

export const PLAYER_IDENTITY_COLORS = [
    0x39eee5, 0xe879ff, 0x9de875, 0xffaa64, 0x81a8ff, 0xff8397, 0xdfdd75, 0xc3b7aa,
] as const;

export interface PlayerIdentity {
    readonly profileId: string | undefined;
    /** Local artwork only. Omitted from the projection sent to controllers. */
    readonly heroLook?: PlayerState['heroLook'];
    readonly name: string;
    readonly characterType: CharacterType;
    readonly number: number;
    readonly color: number;
}

export type VisiblePlayerIdentity = Omit<PlayerIdentity, 'profileId' | 'heroLook'>;

/** Use this projection for presentation and controller messages. */
export function visiblePlayerIdentity({ name, characterType, number, color }: PlayerIdentity): VisiblePlayerIdentity {
    return { name, characterType, number, color };
}

export function playerPortrait(characterType: CharacterType): string {
    return characterType.startsWith('boy') ? 'town-hud-hero-portrait' : 'town-hud-heroine-portrait';
}

export function identityColorCss(color: number): string {
    return '#' + color.toString(16).padStart(6, '0');
}

export function isProfileAppearanceIndex(index: number | undefined): index is number {
    return index !== undefined && Number.isInteger(index) && index >= 0 && index < PLAYER_IDENTITY_COLORS.length;
}

export function availableProfileAppearance(preferred: number, used: ReadonlySet<number>): number {
    if (isProfileAppearanceIndex(preferred) && !used.has(preferred)) return preferred;
    return PLAYER_IDENTITY_COLORS.findIndex((_, index) => !used.has(index));
}

/** Hold free preferred positions before allocating the entries that collide. */
export function assignProfileAppearances(preferred: readonly number[], occupied: ReadonlySet<number>): number[] {
    const used = new Set(occupied);
    const reserved = preferred.map(index => {
        if (!isProfileAppearanceIndex(index) || used.has(index)) return undefined;
        used.add(index);
        return index;
    });
    return reserved.map(index => {
        if (index !== undefined) return index;
        const free = availableProfileAppearance(-1, used);
        used.add(free);
        return free;
    });
}

export function playerIdentity(player: Pick<PlayerState, 'gameplayProfileId' | 'profileAppearanceIndex' | 'name' | 'characterType' | 'heroLook'>,
    fallbackIndex = 0): PlayerIdentity {
    const index = isProfileAppearanceIndex(player.profileAppearanceIndex) ? player.profileAppearanceIndex
        : isProfileAppearanceIndex(fallbackIndex) ? fallbackIndex : 0;
    return {
        profileId: player.gameplayProfileId,
        ...(player.heroLook ? { heroLook: player.heroLook } : {}),
        name: player.name || 'Hrdina',
        characterType: player.characterType ?? 'girl_knight',
        number: index + 1,
        color: PLAYER_IDENTITY_COLORS[index],
    };
}
