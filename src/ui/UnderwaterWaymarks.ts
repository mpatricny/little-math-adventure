import type { UnderwaterWaymarkIcon } from '../systems/UnderwaterHotspotState';
// Literal keys keep cold entry and offline packaging complete.
export const UNDERWATER_WAYMARK_TEXTURES: Record<UnderwaterWaymarkIcon, readonly [string, string]> = {
    arrow: ['underwater-waymark-arrow-normal-v2', 'underwater-waymark-arrow-active-v2'],
    hand: ['underwater-waymark-hand-normal-v2', 'underwater-waymark-hand-active-v2'],
    replay: ['underwater-waymark-replay-normal-v2', 'underwater-waymark-replay-active-v2'],
    sword: ['underwater-waymark-sword-normal-v2', 'underwater-waymark-sword-active-v2'],
    heart: ['underwater-waymark-heart-normal-v2', 'underwater-waymark-heart-active-v2'],
};


export const UNDERWATER_PEARL_TEXTURES = ['underwater-waymark-pearl-normal-v2', 'underwater-waymark-pearl-active-v2'] as const;
