import type { ClientEvent } from '../../server/src/contracts/analytics';
import { idbResult, writeTransaction } from './IndexedDb';

const encoder = new TextEncoder();
const eventSize = (event: ClientEvent) => encoder.encode(JSON.stringify(event)).length;

export async function openAnalyticsStore() {
    const request = indexedDB.open('cislokraj-analytics-v1', 1);
    request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('events', { keyPath: 'id' });
        db.createObjectStore('meta');
    };
    const db = await idbResult(request);
    db.onversionchange = () => db.close();
    return {
        put: (event: ClientEvent, dedupeKey?: string) => writeTransaction(db, ['events', 'meta'], async tx => {
            const store = tx.objectStore('events'), meta = tx.objectStore('meta');
            if (dedupeKey && await idbResult(meta.get('once:' + dedupeKey))) return;
            const bytes = eventSize(event);
            const queuedBytes = Number(await idbResult(meta.get('queuedBytes')) ?? 0);
            if (await idbResult(store.count()) >= 20_000 || queuedBytes + bytes > 20 * 1024 * 1024)
                throw new Error('analytics_queue_full');
            store.put(event);
            meta.put(queuedBytes + bytes, 'queuedBytes');
            if (dedupeKey) meta.put(true, 'once:' + dedupeKey);
        }),
        async pending() {
            return await idbResult(db.transaction('events').objectStore('events').getAll(undefined, 100)) as ClientEvent[];
        },
        ack: (ids: string[]) => writeTransaction(db, ['events', 'meta'], async tx => {
            const events = tx.objectStore('events'), meta = tx.objectStore('meta');
            let bytes = Number(await idbResult(meta.get('queuedBytes')) ?? 0);
            for (const id of new Set(ids)) {
                const old = await idbResult(events.get(id));
                if (old) bytes -= eventSize(old);
                events.delete(id);
            }
            meta.put(Math.max(0, bytes), 'queuedBytes');
        }),
        quarantine: (event: ClientEvent, reason: string) => writeTransaction(db, ['events', 'meta'], async tx => {
            const events = tx.objectStore('events'), meta = tx.objectStore('meta');
            const old = await idbResult(events.get(event.id));
            if (!old) return;
            const history = await idbResult(meta.get('quarantine')) ?? [];
            meta.put([...history, { event: old, reason, at: Date.now() }].slice(-100), 'quarantine');
            const bytes = Number(await idbResult(meta.get('queuedBytes')) ?? 0) - eventSize(old);
            meta.put(Math.max(0, bytes), 'queuedBytes');
            events.delete(event.id);
        }),
        clear: () => writeTransaction(db, ['events', 'meta'], async tx => {
            tx.objectStore('events').clear();
            tx.objectStore('meta').clear();
        }),
        updateMeta<T>(key: string, update: (old: T | undefined) => T) {
            return writeTransaction(db, 'meta', async tx => {
                const store = tx.objectStore('meta');
                const value = update(await idbResult(store.get(key)));
                store.put(value, key);
                return value;
            });
        },
        async pendingLinks(profileId: string) {
            const links = await idbResult(db.transaction('meta').objectStore('meta').get(`links:${profileId}`));
            return (links ?? []) as Array<{ presentationId: string; legacyEventKey: string }>;
        },
        async addLink(profileId: string, link: { presentationId: string; legacyEventKey: string }) {
            return this.updateMeta<Array<typeof link>>(`links:${profileId}`, old =>
                [...(old ?? []).filter(x => x.presentationId !== link.presentationId), link]);
        },
        async ackLinks(profileId: string, ids: string[]) {
            return this.updateMeta<Array<{ presentationId: string; legacyEventKey: string }>>(`links:${profileId}`,
                old => (old ?? []).filter(x => !ids.includes(x.presentationId)));
        },
        close() { db.close(); },
    };
}
export type AnalyticsStore = Awaited<ReturnType<typeof openAnalyticsStore>>;
