import { describe, expect, it } from 'vitest';
import { applyOutfit, previewPlayer, type CharacterDraft } from '../CharacterDraft';
import { COLORS, HAIR, HEIGHTS, defaultLook, sanitizeLook, type HeroLook } from '../appearance.js';
import { playerIdentity, visiblePlayerIdentity } from '../../systems/PlayerIdentity';

const draft: CharacterDraft = { characterName: 'Matěj', selectedCharacter: 'girl_knight' };
const boy: HeroLook = { characterType: 'boy_knight', hair: 4, color: 3, height: 2 };

describe('Character creation', () => {
    it('can select every combination and return from difficulty without changing it', () => {
        for (const characterType of ['girl_knight', 'boy_knight'] as const) {
            for (const hair of HAIR.keys()) for (const color of COLORS.keys()) for (const height of HEIGHTS.keys()) {
                const look = { characterType, hair, color, height };
                const result = applyOutfit(draft, [{ characterType, look }])!;
                expect(result.selectedCharacter).toBe(characterType);
                expect(previewPlayer(result)).toEqual({ name: 'Matěj', characterType, look });
            }
        }
        expect(draft.heroLook).toBeUndefined();
    });

    it('uses the parent name and accepts only known style properties', () => {
        const supplied = { characterType: boy.characterType, name: 'B', slot: 2, band: 'D',
            look: { ...boy, hp: 1000, name: 'A', slot: 7 } };
        const confirmed = applyOutfit(draft, [supplied]);
        supplied.look.hair = 0;
        expect(confirmed).toEqual({ characterName: 'Matěj', selectedCharacter: 'boy_knight', heroLook: boy });
    });

    it('rejects duplicate players, missing fields, invalid palettes and mismatched types', () => {
        const valid = { characterType: boy.characterType, look: boy };
        for (const data of [null, {}, [], [null], [valid, valid], [{ ...valid, characterType: 'girl_knight' }],
            [{ ...valid, look: undefined }], ...[{ hair: -1 }, { color: null }, { color: '1' },
                { color: COLORS.length }, { height: 1.1 }, { height: undefined }, { hair: NaN }].map(part =>
                [{ ...valid, look: { ...boy, ...part } }])]) {
            expect(applyOutfit(draft, data)).toBeUndefined();
        }
    });

    it('keeps old saves unchanged and only projects player identity onto a controller', () => {
        const identity = { name: 'Matěj', characterType: boy.characterType, profileAppearanceIndex: 4 };
        const old = playerIdentity(identity);
        const custom = playerIdentity({ ...identity, heroLook: boy, gameplayProfileId: 'private' });
        expect(old).not.toHaveProperty('heroLook');
        expect(custom.heroLook).toEqual(boy);
        expect(visiblePlayerIdentity(custom)).toEqual(visiblePlayerIdentity(old));
        expect(visiblePlayerIdentity(custom)).not.toHaveProperty('profileId');
        expect(visiblePlayerIdentity(custom)).not.toHaveProperty('heroLook');
        expect(sanitizeLook({ hair: Infinity, color: null }, 0, 'boy_knight')).toEqual(defaultLook('boy_knight'));
    });
});
