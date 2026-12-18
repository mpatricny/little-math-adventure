import type { PlayerState } from '../types';
import { COLORS, HAIR, defaultLook } from '../appearance/appearance.js';
import { MERMAID_GIRL } from './MermaidRigPainter';

export type Swimmer = Pick<PlayerState, 'characterType' | 'heroLook'>;
const blend = (from: string, to: string, n: number) =>
    '#' +
    [1, 3, 5]
        .map((i) =>
            Math.round(parseInt(from.slice(i, i + 2), 16) * (1 - n) + parseInt(to.slice(i, i + 2), 16) * n)
                .toString(16)
                .padStart(2, '0'),
        )
        .join('');

export function swimmingLook(player: Swimmer) {
    const look = player.heroLook ?? defaultLook(player.characterType);
    const hair = HAIR[look.hair] ?? HAIR[0];
    const tone = COLORS[look.color] ?? COLORS[0];
    const ice = blend(tone.hex, '#ffffff', 0.55);
    return {
        tone,
        ice,
        shortHair: player.characterType === 'boy_knight',
        knight: {
            ...MERMAID_GIRL,
            hair: hair.hex,
            hairLight: blend(hair.hex, '#ffffdb', 0.32),
            hairShade: blend(hair.hex, hair.dark, 0.45),
            hairDeep: hair.dark,
            hairLine: blend(hair.hex, hair.dark, 0.66),
            inkHair: blend(hair.dark, '#140b22', 0.35),
            tail: blend(tone.hex, tone.dark, 0.28),
            tailShade: tone.dark,
            tailLight: ice,
            scale: tone.dark,
            fin: ice,
            finShade: tone.hex,
            finLight: blend(ice, '#ffffff', 0.5),
            inkFin: tone.dark,
            gem: tone.hex,
            clipLight: ice,
        },
    };
}
