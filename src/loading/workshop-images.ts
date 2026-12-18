import Phaser from 'phaser';
import atelier from '../data/pythia-art.json';
import forge from '../data/forge-art.json';
import { LAKE_SITES, lakeKnown } from '../systems/SilverpondRituals';
import type { PlayerState } from '../types';

type Resident = { petId: string; biome: string };
const drawings: Record<string, string> = atelier;
const materials: Record<string, string> = forge;

export function atelierKeys(
    known: Resident[],
    coop: boolean,
    complete: boolean,
    lake: boolean,
    accelerated: boolean,
) {
    return [
        ...Object.keys(atelier).filter((k) => /^a[0-4]$|-(ink|light)$/.test(k)),
        ...(accelerated ? ['adepth', 'anormal'] : []),
        'book',
        'bottle',
        'purse',
        'grove',
        'herbs',
        'stars',
        'mana',
        'path',
        'gate',
        'coin',
        'gem0',
        'gem3',
        'mill',
        ...(lake
            ? [
                  'gem2',
                  'lake-map',
                  'lake-banks',
                  'lake-scale',
                  'lake-pearl',
                  'lake-deep',
                  'lake-bed',
                  ...known.map((site) => 'lake-page-' + site.biome),
              ]
            : ['map', 'habitats', 'spring-0', 'den-0']),
        ...known.map((site) => 'idle-' + site.petId),
        ...(coop ? ['hero', 'heroine'] : []),
        ...(complete ? ['heart', 'guardian'] : []),
    ];
}

export function forgeKeys(pets: string[], lake: boolean) {
    return [
        // The three-gem "other geode" control uses gem2 in both regions.
        ...Object.keys(forge),
        'mana',
        'play-light',
        'loop-light',
        'purse',
        ...(lake ? ['lake-pearl'] : []),
        ...pets.map((id) => 'idle-' + id),
    ];
}

// The workshop canvases need decoded browser images. A Phaser texture would
// also upload every full-size painting to the GPU, even on a short town visit.
const banks = new WeakMap<Phaser.Game, Map<string, HTMLImageElement>>();

function url(key: string) {
    if (materials[key]) return '/assets/ui/forge/' + materials[key];
    if (drawings[key]) return '/assets/ui/pythia/' + drawings[key];
    throw new Error('Missing workshop surface ' + key);
}

export async function workshopImage(game: Phaser.Game, key: string) {
    const cached = banks.get(game)?.get(key);
    if (cached) return cached;
    // Large ritual rooms and portraits live only for their own scene.
    const image = new Image();
    image.src = url(key);
    await image.decode();
    return image;
}

export function lakeWorkshopKeys(scene: Phaser.Scene, profiles: () => PlayerState[]) {
    const key = scene.sys.settings.key;
    const town = key === 'SilverpondTownMockScene';
    const book = key === 'SilverpondPythiaWorkshopMockScene';
    const bench = key === 'SilverpondCrystalForgeMockScene';
    if (!town && !book && !bench) {
        if (/^Underwater|^(Town|Menu|SaveSlot)Scene$/.test(key)) banks.delete(scene.game);
        return [];
    }
    const players = profiles();
    const known = LAKE_SITES.filter((site) => players.some((player) => lakeKnown(player, site)));
    return [
        ...new Set([
            ...(town || book
                ? atelierKeys(
                      known,
                      players.length > 1,
                      false,
                      true,
                      scene.game.renderer.type === Phaser.WEBGL,
                  )
                : []),
            ...(town || bench
                ? forgeKeys(
                      known.map((site) => site.petId),
                      true,
                  )
                : []),
        ]),
    ];
}

export function missingWorkshopImages(game: Phaser.Game, keys: string[]) {
    const bank = banks.get(game);
    return keys.filter((key) => !bank?.has(key));
}

export function queueWorkshopImages(scene: Phaser.Scene, keys: string[]) {
    if (!keys.length) return;
    const bank = banks.get(scene.game) ?? new Map<string, HTMLImageElement>();
    banks.set(scene.game, bank);
    for (const key of missingWorkshopImages(scene.game, keys)) {
        const file = new Phaser.Loader.FileTypes.ImageFile(scene.load, {
            key: 'workshop:' + key,
            url: url(key),
        });
        file.addToCache = () => {
            bank.set(key, file.data);
        };
        scene.load.addFile(file);
    }
}
