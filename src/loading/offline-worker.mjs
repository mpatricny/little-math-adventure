/** Serialized into the build: no imports, secrets, profile data, or dependence on live catalogs. */
export function installOfflineWorker(scope, manifest, legacyManifest) {
    const gamePath = new URL(scope.registration.scope).pathname;
    const prefix = 'cislokraj-game-' + encodeURIComponent(gamePath) + '-';
    const cacheName = prefix + manifest.revision;
    const routingName = 'cislokraj-game-routing-' + encodeURIComponent(gamePath);
    const origin = scope.location.origin;
    const entries = new Map(manifest.resources.map(entry => [entry.url, entry]));
    const inFlight = new Map();
    const retryAfter = new Map();
    const clientPins = new Map();
    let order = [...entries.keys()], running, storageError = false, lastStatus = 0;
    const cached = new Set();
    let previous;
    const previousCaches = () => previous ??= scope.caches.keys().then(names => names.filter(name => name.startsWith(prefix) && name !== cacheName));
    const address = url => new URL(url, origin).href;
    const record = address('/.cislokraj-offline/release');
    const pinKey = id => address('/.cislokraj-offline/clients/' + encodeURIComponent(id));
    const activeKey = address('/.cislokraj-offline/active');
    const match = (name, url) => scope.caches.match(url, { cacheName: name });
    const releaseRecord = revision => match(prefix + revision, record).then(response => response?.json());
    const storedPin = id => match(routingName, pinKey(id)).then(response => response?.text());
    const knownManifest = async revision => (await releaseRecord(revision))?.manifest
        ?? (revision === legacyManifest?.revision ? legacyManifest : undefined);
    let activeRelease;
    const getActiveRelease = () => activeRelease ??= releaseRecord(manifest.revision);
    const gameClient = client => client.url && new URL(client.url).origin === origin
        && new URL(client.url).pathname === gamePath;
    const clientRevision = async clientId => {
        if (!clientId) return manifest.revision;
        const found = clientPins.get(clientId);
        if (found) return found;
        const pin = await storedPin(clientId);
        const release = pin ? undefined : await getActiveRelease();
        // A navigation already in flight under the previous worker can finish after activation.
        const revision = pin ?? (release?.updating ? release.predecessor : release?.manifest.revision) ?? 'unavailable';
        clientPins.set(clientId, revision);
        return revision;
    };
    const pinClient = async (id, revision) => {
        if (!id) return;
        await (await scope.caches.open(routingName)).put(pinKey(id), new Response(revision));
        clientPins.set(id, revision);
    };
    const gameResourcePath = path => path.startsWith('/assets/') || path === '/sdk/mesa-sdk.js'
        || path === '/manifest.json' || path === '/index.html';
    const canonical = url => {
        const parsed = new URL(url, origin);
        if (parsed.origin !== origin) return null;
        const path = parsed.pathname.replace(/^\/hra\/assets\//, '/assets/');
        return entries.has(path) ? path : null;
    };
    const hash = async bytes => Array.from(new Uint8Array(await scope.crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');

    async function inventory() {
        const cache = await scope.caches.open(cacheName);
        cached.clear();
        for (const request of await cache.keys()) {
            const url = canonical(request.url);
            if (url) cached.add(url);
        }
    }
    function status() {
        return { type: 'ASSET_STATUS', revision: manifest.revision, cached: [...cached],
            completedBytes: [...cached].reduce((sum, url) => sum + entries.get(url).bytes, 0),
            totalBytes: manifest.resources.reduce((sum, entry) => sum + entry.bytes, 0),
            totalFiles: entries.size, ready: cached.size === entries.size && !storageError,
            storageError };
    }
    async function broadcast(force = false) {
        if (!force && Date.now() - lastStatus < 250) return;
        lastStatus = Date.now();
        const value = status();
        for (const client of await scope.clients.matchAll({ type: 'window', includeUncontrolled: true })) client.postMessage(value);
    }

    async function cachedVersionOf(url, sha256) {
        for (const name of await previousCaches()) {
            const response = await match(name, address(url));
            if (response?.headers.get('X-Cislokraj-Asset-Hash') === sha256) return response;
        }
    }

    async function download(url, expected, urgent) {
        for (const mode of ['force-cache', 'reload']) {
            const controller = new AbortController();
            // Large spritesheets need more than 20s on a weak connection.
            // Keep a bounded deadline, allowing about 128 KiB/s per transfer.
            const timeoutMs = Math.min(120_000, 20_000 + Math.ceil(expected.bytes / (128 * 1024)) * 1000);
            const timeout = setTimeout(() => controller.abort(), timeoutMs);
            try {
                // Cloudflare redirects a public /index.html to the marketing root; /hra/ serves the game.
                const response = await scope.fetch(address(url === '/index.html' ? gamePath : url), { cache: mode, credentials: 'omit', priority: urgent ? 'high' : 'low', redirect: 'error', signal: controller.signal });
                if (response.status !== 200) {
                    if (mode === 'force-cache') continue; // A cached partial audio response or old error is not a complete file.
                    throw new Error('Asset download failed');
                }
                const bytes = await response.arrayBuffer();
                // Reject stale public JSON, truncated files and HTML fallback responses.
                if (bytes.byteLength !== expected.bytes || await hash(bytes) !== expected.sha256) {
                    if (mode === 'force-cache') continue;
                    throw new Error('Asset version mismatch');
                }
                const headers = new Headers(response.headers);
                headers.delete('content-encoding');
                headers.set('content-length', String(bytes.byteLength));
                headers.set('X-Cislokraj-Asset-Hash', expected.sha256);
                return new Response(bytes, { status: 200, headers });
            } catch (error) {
                // A failed fetch, abort or interrupted body must reach the
                // same uncached retry as an invalid/partial cached response.
                if (mode === 'reload') throw error;
            } finally { clearTimeout(timeout); }
        }
        throw new Error('Asset unavailable');
    }

    async function resource(url, urgent = false) {
        const cache = await scope.caches.open(cacheName);
        const hit = await cache.match(address(url));
        if (hit) { cached.add(url); return hit; }
        cached.delete(url);
        if (inFlight.has(url)) return (await inFlight.get(url)).clone();
        const pending = (async () => {
            const expected = entries.get(url);
            // Update in the background without downloading unchanged media again.
            const old = await cachedVersionOf(url, expected.sha256);
            if (old) {
                try { await cache.put(address(url), old.clone()); cached.add(url); }
                catch { storageError = true; }
                return old;
            }
            const stored = await download(url, expected, urgent);
            try {
                await cache.put(address(url), stored.clone());
                cached.add(url);
            } catch {
                storageError = true; // Never delete player IndexedDB/localStorage to make space.
            }
            void broadcast().catch(() => {});
            return stored;
        })();
        inFlight.set(url, pending);
        try { return (await pending).clone(); }
        finally { inFlight.delete(url); }
    }

    async function archivedManifest(revision) {
        const archived = await knownManifest(revision);
        if (archived) return archived;
        // Releases before this routing protocol didn't store their manifest.
        // Their cached, hash-verified HTML still identifies the matching entry.
        const html = await match(prefix + revision, address('/index.html'));
        const entry = (await html?.text())?.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
        return { version: 1, revision, entry };
    }

    async function archivedStatus(revision) {
        const archived = await archivedManifest(revision);
        const expected = archived.resources ?? [];
        const name = prefix + revision;
        const cache = (await scope.caches.keys()).includes(name) ? await scope.caches.open(name) : undefined;
        const cached = (await cache?.keys() ?? []).map(request => new URL(request.url).pathname).filter(gameResourcePath);
        const urls = new Set(cached);
        return {
            type: 'ASSET_STATUS', revision, cached, completedBytes: expected.reduce((sum, entry) => sum + (urls.has(entry.url) ? entry.bytes : 0), 0),
            totalBytes: expected.reduce((sum, entry) => sum + entry.bytes, 0), totalFiles: expected.length,
            ready: expected.length > 0 && expected.every(entry => urls.has(entry.url)), storageError: false,
        };
    }

    async function archivedResource(revision, path, request) {
        const name = prefix + revision;
        const hit = await match(name, address(path));
        if (hit) return hit;
        const archived = await knownManifest(revision);
        const expected = archived?.resources.find(entry => entry.url === path);
        if (archived && !expected) return scope.fetch(request);
        // Shared public filenames may already contain the new release. Don't
        // fill a hole in the previous release with bytes we can't verify.
        if (!expected) return Response.error();
        const recovered = entries.get(path)?.sha256 === expected.sha256
            ? await resource(path, true)
            : await cachedVersionOf(path, expected.sha256) ?? await download(path, expected, true);
        try { await (await scope.caches.open(name)).put(address(path), recovered.clone()); }
        catch { /* The verified response is still usable even without space for another cache copy. */ }
        return recovered;
    }

    async function rangeResponse(response, range) {
        if (!range) return response;
        const body = await response.arrayBuffer(), size = body.byteLength;
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        let start = 0, end = size - 1;
        if (match && (match[1] || match[2])) {
            if (!match[1]) start = Math.max(0, size - Number(match[2]));
            else { start = Number(match[1]); if (match[2]) end = Math.min(end, Number(match[2])); }
        } else start = size;
        if (start >= size || end < start) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        const headers = new Headers(response.headers);
        headers.delete('content-encoding');
        headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
        headers.set('Content-Length', String(end - start + 1));
        headers.set('Accept-Ranges', 'bytes');
        return new Response(body.slice(start, end + 1), { status: 206, headers });
    }

    function drain() {
        if (running) return running;
        running = (async () => {
            await inventory();
            async function lane() {
                while (!storageError) {
                    const next = order.find(url => !cached.has(url) && !inFlight.has(url) && (retryAfter.get(url) ?? 0) <= Date.now());
                    if (!next) return;
                    // Reserve before resource() awaits CacheStorage, so the other lane cannot select it.
                    retryAfter.set(next, Date.now() + 30_000);
                    try { await resource(next); retryAfter.delete(next); }
                    catch { retryAfter.set(next, Date.now() + 30_000); }
                }
            }
            await Promise.all([lane(), lane()]);
            await broadcast(true);
        })().finally(() => { running = undefined; });
        return running;
    }

    scope.addEventListener('install', event => {
        // First install is small. An update must be COMPLETE before it may replace an offline-ready version.
        let ownsCache = false;
        event.waitUntil((async () => {
            ownsCache = !(await scope.caches.keys()).includes(cacheName);
            const older = await previousCaches();
            const active = await match(routingName, activeKey);
            // Legacy activation removed all older caches. Any later legacy
            // waiting cache was created after the active one.
            const predecessor = active ? await active.text() : older[0]?.slice(prefix.length);
            const updating = Boolean(scope.registration.active || predecessor);
            const pending = [...new Set([...manifest.shell, ...(updating ? entries.keys() : [])])];
            let failed = false, failure;
            const lane = async () => {
                while (pending.length && !failed) {
                    try { await resource(pending.shift(), true); }
                    catch (error) { failed = true; failure = error; }
                }
            };
            await Promise.all([lane(), lane()]);
            if (failed) throw failure;
            if (storageError) throw new Error('Offline shell could not be stored');
            await (await scope.caches.open(cacheName)).put(record, Response.json({ manifest, predecessor, updating }));
            // Replacing the controller changes routing, not the document.
            // The old release stays available to each existing game tab.
            if (updating) await scope.skipWaiting();
        })().catch(async error => {
            // A rollback may be installing into a cache still used by older tabs.
            if (ownsCache) await scope.caches.delete(cacheName);
            throw error;
        }));
    });
    scope.addEventListener('activate', event => event.waitUntil((async () => {
        const release = await getActiveRelease();
        const routing = await scope.caches.open(routingName);
        // Include hidden/paused tabs. Unknown existing clients came from the
        // predecessor, including the unmodified old game.
        const keep = new Set([manifest.revision, release?.predecessor]);
        const controlled = new Set((await scope.clients.matchAll({ type: 'window' })).map(client => client.id));
        const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const client of windows.filter(gameClient)) {
            if (!controlled.has(client.id) && !await storedPin(client.id)) continue;
            const revision = await clientRevision(client.id);
            keep.add(revision);
            await pinClient(client.id, revision);
        }
        await routing.put(activeKey, new Response(manifest.revision));
        // Also keep the predecessor for navigations that were in flight while
        // the controller switched but whose clients weren't enumerable yet.
        const removed = new Set();
        for (const name of await scope.caches.keys()) {
            const revision = name.slice(prefix.length);
            if (name.startsWith(prefix) && !keep.has(revision) && await scope.caches.delete(name)) removed.add(revision);
        }
        for (const request of await routing.keys()) {
            if (request.url !== activeKey && removed.has(await (await routing.match(request))?.text())) await routing.delete(request);
        }
        // A first visit may have already loaded a different release before
        // registration. Let the next navigation opt into interception.
    })()));
    scope.addEventListener('fetch', event => {
        const request = event.request;
        if (request.method !== 'GET') return;
        const url = new URL(request.url);
        if (url.origin !== origin) return;
        if (request.mode === 'navigate' && url.pathname === gamePath) {
            event.respondWith((async () => {
                const html = await resource('/index.html', true);
                await pinClient(event.resultingClientId, manifest.revision);
                return html;
            })());
            return;
        }
        const path = url.pathname.replace(/^\/hra\/assets\//, '/assets/');
        if (path === '/offline-manifest.json') {
            event.respondWith(clientRevision(event.clientId).then(async revision =>
                Response.json(revision === manifest.revision ? manifest : await archivedManifest(revision))));
            return;
        }
        if (!entries.has(path) && !(event.clientId && gameResourcePath(path))) return;
        // Auth, API, saves and editor endpoints bypass this asset routing.
        event.respondWith(clientRevision(event.clientId).then(async revision => {
            if (revision === manifest.revision && !entries.has(path)) return scope.fetch(request);
            const response = revision === manifest.revision
                ? await resource(path, true) : await archivedResource(revision, path, request);
            return response.ok ? rangeResponse(response, request.headers.get('range')) : response;
        }));
    });
    scope.addEventListener('message', event => {
        if (!event.source || !gameClient(event.source)) return;
        const data = event.data;
        if (!data) return;
        if (data.type === 'ASSET_PRIORITIZE') {
            if (data.revision !== manifest.revision) return;
            const priority = Array.isArray(data.urls) ? data.urls.map(canonical).filter(Boolean) : [];
            order = [...new Set([...priority, ...order])];
            if (data.online) retryAfter.clear();
            event.waitUntil(drain());
        } else if (data.type === 'ASSET_STATUS') {
            event.waitUntil((async () => {
                const revision = await clientRevision(event.source.id);
                if (data.revision !== revision) return;
                if (event.source.id && !await storedPin(event.source.id)) {
                    // First-visit clients can download without being controlled.
                    try { await pinClient(event.source.id, revision); } catch { /* Offline status remains available. */ }
                }
                await inventory();
                const current = status();
                const value = revision === manifest.revision ? current : {
                    ...await archivedStatus(revision),
                    availableRevision: current.ready ? manifest.revision : undefined,
                };
                event.ports?.[0]?.postMessage(value);
            })());
        }
    });
}
