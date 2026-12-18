import type Phaser from 'phaser';
import type { SceneBuilder } from '../../systems/SceneBuilder';
import type { RitualLayout } from './RitualRoom';
import { LAKE_SITES } from '../../systems/SilverpondRituals';

/** Scene Editor positions use the game viewport. Authored strokes, paths and sprite anchors
 * are local to the two illustrations, whose original coordinates are 960 and 1672 wide. */
export function workshopLayout(builder: SceneBuilder, lake = false) {
    const read = (id: string, scale = 1) => {
        const obj = builder.get<Phaser.GameObjects.Container>(id)!;
        const def = builder.getElementDef(id)!;
        return {
            x: obj.x * scale,
            y: obj.y * scale,
            width: def.width! * scale,
            height: def.height! * scale,
            depth: obj.depth,
            data: def.data ?? {},
        };
    };
    const host = read('atelier');
    const page = (id: string) => read(id, 960 / 1280);
    const area = (id: string) => {
        const { x, y, width, height } = page(id);
        return [x, y, width, height];
    };
    const actions = Object.fromEntries(
        ['potion', 'learn', 'guide', 'travel'].map((id) => [id, area('room-' + id)]),
    );
    const buttons = Object.fromEntries(
        ['close', 'returnDemo', 'play', 'previous', 'following', 'atlas', 'submit', 'buy', 'next', 'exitMap'].map(
            (id) => {
                const { x, y, width, height, data } = page('ink-' + id);
                return [id, [data.kind, x, y, data.size, width, height]];
            },
        ),
    );
    const gate = page(lake ? 'lake-portal' : 'portalGate');
    const left = page('leftPage'),
        right = page('rightPage');
    const ritual = Object.fromEntries(
        ['graph', 'legend', 'help', 'back', 'check', 'active', 'first', 'second', 'title', 'pad'].map((id) => [
            id,
            read('ritual-' + id, 1672 / 1280),
        ]),
    ) as unknown as RitualLayout;
    const markers = new Map<string, ReturnType<typeof page>>();
    if (lake) {
        const residents = new Map<string, ReturnType<typeof read>>();
        const terrain = new Map<string, ReturnType<typeof read>>();
        for (const { biome } of LAKE_SITES) {
            terrain.set(biome, read('lake-terrain-' + biome, 1672 / 1280));
            markers.set(biome, page('lake-marker-' + biome));
            residents.set(biome, read('lake-home-' + biome, 1672 / 1280));
        }
        ritual.lake = { terrain, residents, pearl: read('lake-ritual-pearl', 1672 / 1280) };
        ritual.active = read('lake-ritual-active', 1672 / 1280);
    }
    return {
        host,
        ritual,
        chart: area('lake-chart'),
        chartSwitch: area('lake-chart-switch'),
        surfacePier: area('lake-surface-pier'),
        depthPier: area('lake-depth-pier'),
        markers,
        spread: area('spread'),
        room: { ...host.data, actions },
        map: host.data.map,
        left: left.x,
        right: right.x,
        graph: left.data,
        numbers: right.data,
        buttons,
        portal: { x: gate.x, y: gate.y, hitWidth: gate.width, hitHeight: gate.height, scale: gate.data.scale },
        back: area('room-leave'),
        replay: area('guideReplayHost'),
        replayArt: read('guideReplayHost').data as { idle: string; lit: string },
        forge: area('room-forge'),
        switch: area('room-switch'),
        price: area(lake ? 'lake-price' : 'portal-price'),
        counter: area('portal-counter'),
    };
}
export type WorkshopLayout = ReturnType<typeof workshopLayout>;
