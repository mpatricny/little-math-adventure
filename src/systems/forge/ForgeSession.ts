import type { Crystal, MasteryData, PlayerState } from '../../types';
import { createRecordId } from '../../utils/recordId';
import pets from '../../../public/assets/data/pets.json';
import homes from '../../../public/assets/data/puzzles/ritual-sites.json';
import { LAKE_SITES, lakeAwake, lakeKnown, lakeSite, lakeHistory, type WorkshopRegion } from '../SilverpondRituals';
import tuning from '../../data/geodes.json';
import { isPetUnlocked } from '../PetCatalog';
import { ManaSystem } from '../ManaSystem';
import {
    finishedGem,
    inventory,
    loose,
    lakeLoose,
    prepareLakeForge,
    piece,
    prepareForge,
    ritualCrystal,
    type ForgeProgress,
} from './GeodeSystem';
import { draw, empty, fits, move, poolFor, sum } from './geodes.js';

export function forgeSession(player: PlayerState, mastery: MasteryData, save: () => void, region: WorkshopRegion = 'mathoria') {
    const lake = region === 'silverpond';
    const { course, prices } = lake ? prepareLakeForge(player, mastery) : prepareForge(player, mastery);
    const progress = lake ? lakeHistory(player).forge : player.geodeForge!;
    const list = inventory(player);
    const animals = (lake ? LAKE_SITES : homes.sites).map((site, index) => {
        const pet = pets.find((p) => p.id === site.petId)!;
        const gem = ritualCrystal(player, pet.id);
        return {
            id: pet.id,
            name: pet.name,
            site,
            index,
            lake,
            known: lake ? lakeKnown(player, lakeSite(site.id)!) : isPetUnlocked(pet as import('../../types').PetDefinition, player),
            mineral: lake ? (site.prop === 7 ? 3 : 2) : pet.id === 'pet_catacomb_A' ? 3 : 0,
            cost: gem?.value ?? prices[pet.id],
            extra: pet.requiredSpecialCrystal,
        };
    });
    type Animal = (typeof animals)[number];
    const ready = (p: Animal) => !!ritualCrystal(player, p.id);
    const awake = (p: Animal) =>
        lake ? lakeAwake(player, p.site.id) : player.mathoriaRituals?.completed.some((c) => c.siteId === p.site.id) ?? false;
    const seal = (p: Animal) => list.find((c) => c.tier === p.extra && !c.locked);
    const free = list.filter(lake ? lakeLoose : loose);
    const values = () => free.map((c) => c.value);
    const ids = () => free.map((c) => c.id);
    const state = {
        picked: animals.find((p) => p.known && !ready(p))?.id ?? animals[0].id,
        book: { bag: values() },
        work: progress.work,
    };
    const canMake = (p: Animal) =>
        p.known && !ready(p) && (!lake || (!awake(p) && !(p.site.prop === 7 && player.underwaterProgress?.depthCrystalClaimed))) && (!p.extra || !!seal(p)) && sum(state.book.bag) >= p.cost;
    const work = state.work;
    if (work) {
        const p = animals.find((a) => a.id === work.id);
        const used = work.ids.filter((i) => i !== null);
        const current =
            p &&
            canMake(p) &&
            p.cost === work.q.cost &&
            poolFor(course, p.cost).find(
                (q) =>
                    q.preset.join(',') === work.q.preset.join(',') &&
                    q.slots.join(',') === work.q.slots.join(','),
            );
        if (
            !current ||
            work.ids.length !== current.slots.length ||
            used.length !== new Set(used).size ||
            !work.pieces.every((id, i) => free[i]?.id === id) ||
            used.some((i) => !free[i])
        ) {
            delete progress.work;
            state.work = undefined;
        } else {
            work.q = current;
            if (work.pieces.length !== free.length) work.undo = [];
            work.pieces = ids();
            state.picked = work.id;
        }
    }
    function commit() {
        state.book.bag = values();
        if (state.work) {
            state.work.pieces = ids();
            progress.work = state.work;
        } else delete progress.work;
        save();
    }
    function start(p: Animal, another = false) {
        if (!canMake(p)) return false;
        state.picked = p.id;
        if (!another && state.work?.id === p.id) return true;
        const q = draw(course, p.cost, progress.decks);
        state.work = { id: p.id, q, ids: empty(q), undo: [], pieces: ids(), analyticsId: createRecordId() };
        commit();
        return true;
    }
    // A socket reserves a piece without touching the actual inventory.
    function remember(w: NonNullable<ForgeProgress['work']>) {
        if (w.undo.length >= 32) w.undo.shift();
        w.undo.push({ ids: [...w.ids], bag: values() });
    }
    function remove(item: Crystal) {
        const pos = list.indexOf(item);
        if (pos !== -1) list.splice(pos, 1);
    }
    function add(value: number) {
        const c = piece(value);
        if (lake) delete c.mathoria;
        free.push(c);
        list.push(c);
    }
    function undo() {
        const w = state.work,
            last = w?.undo.pop();
        if (!w || !last || sum(last.bag) !== sum(values())) return false;
        w.ids = last.ids;
        while (free.length > last.bag.length) remove(free.pop()!);
        last.bag.forEach((v, i) => {
            if (free[i]) free[i].value = v;
            else add(v);
        });
        commit();
        return true;
    }
    function place(id: number, slot: number | null) {
        const w = state.work;
        if (
            !w ||
            !Number.isInteger(id) ||
            !free[id] ||
            (slot != null && (!Number.isInteger(slot) || slot < 0 || slot >= w.ids.length))
        )
            return false;
        const next = move(w.ids, id, slot);
        if (w.ids.every((x, i) => x === next[i])) return false;
        remember(w);
        w.ids = next;
        commit();
        return true;
    }
    function reshape(inputs: number[], outputs: number[]) {
        const w = state.work;
        if (
            !w ||
            inputs.length + outputs.length !== 3 ||
            !inputs.length ||
            !outputs.length ||
            new Set(inputs).size !== inputs.length ||
            inputs.some((i) => !Number.isSafeInteger(i) || !free[i] || w.ids.includes(i)) ||
            outputs.some((n) => !Number.isSafeInteger(n) || n <= 0)
        )
            return false;
        const before = inputs.map((i) => free[i].value);
        const pair = before.length === 2 ? before : outputs;
        if (sum(before) !== sum(outputs) || !course.joins(pair[0], pair[1])) return false;
        remember(w);
        free[inputs[0]].value = outputs[0];
        if (inputs.length === 1) add(outputs[1]);
        else {
            const gone = inputs[1];
            remove(free.splice(gone, 1)[0]);
            w.ids = w.ids.map((id) => (id !== null && id > gone ? id - 1 : id));
        }
        commit();
        return true;
    }
    function settle(p: Animal) {
        const w = state.work;
        if (
            !w ||
            w.id !== p.id ||
            !canMake(p) ||
            w.q.cost !== p.cost ||
            !fits(w.q, values(), w.ids) ||
            !w.pieces.every((id, i) => free[i]?.id === id && list.includes(free[i]))
        )
            return false;
        for (const i of [...w.ids].sort((a, b) => b! - a!)) remove(free.splice(i!, 1)[0]);
        if (p.extra) remove(seal(p)!);
        list.push(finishedGem(p.id, p.cost));
        ManaSystem.add(player, tuning.siteMana);
        state.work = undefined;
        commit();
        return 'cut';
    }
    return {
        region,
        state,
        animals,
        course,
        ready,
        awake,
        canMake,
        start,
        undo,
        place,
        reshape,
        settle,
        payout: () => tuning.siteMana,
    };
}
export type ForgeSession = ReturnType<typeof forgeSession>;
