import { gameplayId, type CapturedGameplay, type GameplayAttempt } from './gameplayData';
import { idbResult as result, writeTransaction } from './IndexedDb';

export type PendingProfile = Omit<CapturedGameplay, 'attempts'> & {
    owner: string | null; revision: number; acknowledgedRevision: number;
};
type StoredAttempt = GameplayAttempt & { id: string; profileId: string; sent: number };
export interface GameplayStore {
    deviceId(): Promise<string>;
    browserToken(): Promise<string>;
    capture(data: CapturedGameplay): Promise<void>;
    profiles(): Promise<PendingProfile[]>;
    bind(profileId: string, accountId: string): Promise<boolean>;
    pending(profileId: string): Promise<GameplayAttempt[]>;
    acknowledge(profileId: string, revision: number, keys: string[]): Promise<void>;
    enqueueAttempt?(profile: CapturedGameplay, attempt: GameplayAttempt): Promise<void>;
    clearPending?(): Promise<void>;
    quarantine?(profileId:string,keys:string[],reason:string):Promise<void>;
    close(): void;
}

async function addMissing(events: IDBObjectStore, profileId: string, attempts: GameplayAttempt[]) {
    if (!attempts.length) return;
    const prefix = profileId + '|';
    // On startup/import read just this profile's keys in one request. Ordinary
    // saves only need a point lookup for a newly observed answer.
    const existing = attempts.length > 32
        ? new Set(await result(events.getAllKeys(IDBKeyRange.bound(prefix, prefix + '\uffff'))))
        : undefined;
    for (const attempt of attempts) {
        const id = prefix + attempt.eventKey;
        if (existing ? existing.has(id) : await result(events.getKey(id)) !== undefined) continue;
        events.put({ ...attempt, id, profileId, sent: 0 });
        existing?.add(id);
    }
}

/** Atomic transactions keep two tabs, uploads and new answers from overwriting one another. */
export async function openGameplayStore(): Promise<GameplayStore> {
    const request = indexedDB.open('cislokraj-gameplay-v1', 1);
    request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('profiles', { keyPath: 'id' });
        const events = db.createObjectStore('events', { keyPath: 'id' });
        events.createIndex('pending', ['profileId', 'sent']);
        db.createObjectStore('meta');
    };
    const db = await result(request);
    db.onversionchange = () => db.close();
    const identity = (key: string, create: () => string) => writeTransaction(db, 'meta', async tx => {
        const meta = tx.objectStore('meta');
        const prior = await result(meta.get(key)) as string | undefined;
        if (prior !== undefined) return prior;
        const value = create();
        meta.put(value, key);
        return value;
    });
    return {
        enqueueAttempt: (snapshot, attempt) => writeTransaction(db, ['profiles', 'events'], async tx => {
            const profiles = tx.objectStore('profiles');
            if (await result(profiles.getKey(snapshot.id)) === undefined) {
                const { attempts: _attempts, ...profile } = snapshot;
                profiles.put({ ...profile, owner: null, revision: 1, acknowledgedRevision: 0 });
            }
            await addMissing(tx.objectStore('events'), snapshot.id, [attempt]);
        }),
        clearPending: () => writeTransaction(db, ['profiles', 'events'], async tx => {
            tx.objectStore('profiles').clear();
            tx.objectStore('events').clear();
        }),
        quarantine: (profileId, keys, reason) => writeTransaction(db, 'events', async tx => {
            const events = tx.objectStore('events');
            for (const key of keys) {
                const old = await result(events.get(`${profileId}|${key}`)) as StoredAttempt | undefined;
                if (old?.sent === 0) events.put({ ...old, sent: 2, quarantinedAt: Date.now(), quarantineReason: reason });
            }
        }),
        browserToken: () => identity('browserToken', () =>
            Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('')),
        deviceId: () => identity('deviceId', gameplayId),
        capture: data => writeTransaction(db, ['profiles', 'events'], async tx => {
            const profiles = tx.objectStore('profiles');
            const prior = await result(profiles.get(data.id)) as PendingProfile | undefined;
            const { attempts, ...snapshot } = data;
            profiles.put({ ...snapshot, owner: prior?.owner ?? null,
                revision: (prior?.revision ?? 0) + 1, acknowledgedRevision: prior?.acknowledgedRevision ?? 0 });
            await addMissing(tx.objectStore('events'), data.id, attempts);
        }),
        async profiles() {
            return result(db.transaction('profiles').objectStore('profiles').getAll());
        },
        bind: (id, owner) => writeTransaction(db, 'profiles', async tx => {
            const profiles = tx.objectStore('profiles');
            const profile = await result(profiles.get(id)) as PendingProfile | undefined;
            if (!profile) return false;
            if (profile.owner === null) profiles.put({ ...profile, owner });
            return profile.owner === null || profile.owner === owner;
        }),
        async pending(profileId) {
            const events = await result(db.transaction('events').objectStore('events').index('pending')
                .getAll(IDBKeyRange.only([profileId, 0]), 100)) as StoredAttempt[];
            return events.map(({ id: _id, profileId: _profileId, sent: _sent, ...attempt }) => attempt);
        },
        acknowledge: (id, revision, keys) => writeTransaction(db, ['profiles', 'events'], async tx => {
            const profiles = tx.objectStore('profiles'); const events = tx.objectStore('events');
            const profile = await result(profiles.get(id)) as PendingProfile | undefined;
            if (!profile) return;
            if (revision > profile.acknowledgedRevision) profiles.put({ ...profile, acknowledgedRevision: revision });
            await Promise.all(keys.map(async key => {
                const event = await result(events.get(`${id}|${key}`)) as StoredAttempt | undefined;
                // After a verified receipt only the key is needed for backfill deduplication.
                if (event?.sent === 0) events.put({ id: event.id, profileId: id, eventKey: key, sent: 1 });
            }));
        }),
        close() { db.close(); },
    };
}
