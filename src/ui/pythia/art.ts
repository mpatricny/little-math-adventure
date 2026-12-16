/// <reference lib="dom.iterable" />
import forge from '../../data/forge-art.json';
import manifest from '../../data/pythia-art.json';
import type { Artwork } from './scenery';
import type { RitualSite } from '../../systems/puzzles/RitualNetwork';

const directory = '/assets/ui/pythia/';
const names = manifest as Record<string, string>;
let fonts: Promise<void> | undefined;
export function loadFonts() {
    return (fonts ??= (async () => {
        for (const family of ['bree-serif', 'nunito']) {
            const files = ['latin', 'latin-ext'].map((subset) => {
                const name = family + '-' + subset + '.woff2';
                return new FontFace(family, 'url(' + directory + names[name] + ')', {
                    weight: family === 'nunito' ? '800' : '400',
                    unicodeRange: subset === 'latin-ext' ? 'U+0100-024F,U+1E00-1EFF' : 'U+0000-00FF,U+2000-206F',
                });
            });
            for (const face of await Promise.all(files.map((f) => f.load()))) document.fonts.add(face);
        }
    })().catch((error) => {
        fonts = undefined;
        throw error;
    }));
}

/** Release decoded sheets with the Phaser scene. A visit to the shop shouldn't fetch either habitat. */
export class AtelierArt {
    constructor(private accelerated: boolean) {}
    readonly images: Artwork = {};
    private jobs = new Map<string, Promise<void>>();
    private async read(key: string) {
        const image = new Image();
        const surface = (forge as Record<string, string>)[key];
        if (!names[key] && !surface) throw new Error('Missing workshop surface ' + key);
        image.src = surface ? '/assets/ui/forge/' + surface : directory + names[key];
        await image.decode();
        this.images[key] = image;
    }
    private load(keys: string[]) {
        return Promise.all(
            keys.map((key) => {
                if (!this.jobs.has(key))
                    this.jobs.set(
                        key,
                        this.read(key).catch((error) => {
                            this.jobs.delete(key);
                            throw error;
                        }),
                    );
                return this.jobs.get(key);
            }),
        );
    }
    async prepare(known: RitualSite[], coop: boolean, complete: boolean) {
        await Promise.all([
            loadFonts(),
            this.load([
                ...Object.keys(names).filter((k) => /^a[0-4]$|-(ink|light)$/.test(k)),
                ...(this.accelerated ? ['adepth', 'anormal'] : []),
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
                'map',
                'habitats',
                'spring-0',
                'den-0',
                ...known.map((site) => 'idle-' + site.petId),
                ...(coop ? ['hero', 'heroine'] : []),
                ...(complete ? ['heart', 'guardian'] : []),
            ]),
        ]);
        const art = this.images;
        art.biomes = art.habitats;
        art.springs = art['spring-0'];
        art.sunset = art['den-0'];
        for (const site of known) art[site.petId] = art['idle-' + site.petId];
    }
    /** Hold at most one full-page portrait, one pair of foreground groups
     * and one habitat. The map uses the small idle sheets in every state. */
    private detail = '';
    private activeBank = '';
    private activePet = '';
    private release(keys: string[]) {
        for (const key of keys) {
            delete this.images[key];
            this.jobs.delete(key);
        }
    }
    async portrait(key: string) {
        if (this.detail === key) return;
        const old = this.detail;
        this.detail = key;
        if (old) {
            this.images[old] = this.images['idle-' + old];
            this.jobs.delete(old);
        }
        try {
            await this.load([key]);
        } catch (error) {
            if (this.detail === key) this.detail = '';
            throw error;
        }
        if (this.detail !== key) this.images[key] = this.images['idle-' + key];
    }
    async habitat(site: RitualSite, last: boolean) {
        const bank = ['runes', 'storm', 'thorns'].includes(site.biome) ? 'den-' : 'spring-';
        const pet = site.petId;
        const layers = ['1', '2', '3', '4', ...(this.accelerated ? ['depth', 'normal'] : [])];
        if (this.activeBank && this.activeBank !== bank) this.release(layers.map((k) => this.activeBank + k));
        if (this.activePet && this.activePet !== pet)
            this.release(['relief-' + this.activePet, this.activePet + '-0', this.activePet + '-1']);
        this.activeBank = bank;
        this.activePet = pet;
        await this.load([
            ...layers.map((k) => bank + k),
            'atlas',
            'hero',
            'heroine',
            'pad-stone',
            'pad-readout',
            'pad-erase',
            'idle-' + pet,
            'relief-' + pet,
            pet + '-0',
            pet + '-1',
            ...(last ? ['heart', 'guardian'] : []),
        ]);
    }
}
