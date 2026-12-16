import type Phaser from 'phaser';
import type { SceneBuilder } from '../../systems/SceneBuilder';
import type { RitualLayout } from './RitualRoom';

/** Scene Editor positions use the game viewport. Authored strokes, paths and sprite anchors
 * are local to the two illustrations, whose original coordinates are 960 and 1672 wide. */
export function workshopLayout(builder: SceneBuilder) {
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
    const gate = page('portalGate');
    const left = page('leftPage'),
        right = page('rightPage');
    const ritual = Object.fromEntries(
        ['graph', 'legend', 'help', 'back', 'check', 'active', 'first', 'second', 'title', 'pad'].map((id) => [
            id,
            read('ritual-' + id, 1672 / 1280),
        ]),
    ) as unknown as RitualLayout;
    return {
        host,
        ritual,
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
        forge: area('room-forge'),
        switch: area('room-switch'),
        price: area('portal-price'),
        counter: area('portal-counter'),
    };
}
export type WorkshopLayout = ReturnType<typeof workshopLayout>;
