import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fetchJson } from '../fetchJson';

describe('JSON requests over an interrupted HTTP connection', () => {
    let server: Server, origin: string;
    const requests = new Map<string, number>();
    beforeAll(async () => {
        server = createServer((request, response) => {
            const path = request.url!;
            requests.set(path, (requests.get(path) ?? 0) + 1);
            if (path === '/no-headers') return;
            const status = Number(path.slice(1));
            response.writeHead([401, 403, 409].includes(status) ? status : 200,
                { 'Content-Type': 'application/json' });
            response.flushHeaders();
            if (path === '/complete') {
                response.write('{"revision":');
                const timer = setTimeout(() => response.end('7}'), 20);
                response.on('close', () => clearTimeout(timer));
            } else if (path === '/malformed') response.end('{');
            // All other endpoints deliberately leave the body unfinished.
        });
        await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
        origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    afterAll(async () => {
        server.closeAllConnections();
        await new Promise<void>(resolve => server.close(() => resolve()));
    });

    it('returns a complete, incrementally delivered JSON response', async () => {
        expect(await fetchJson(origin + '/complete', {}, 1000))
            .toEqual({ ok: true, status: 200, data: { revision: 7 } });
    });

    for (const path of ['/no-headers', '/stalled-body']) {
        it(`bounds the entire request when ${path} never finishes`, async () => {
            const start = performance.now();
            await expect(fetchJson(origin + path, {}, 150)).rejects.toMatchObject({ name: 'AbortError' });
            expect(performance.now() - start).toBeLessThan(1500);
            expect(requests.get(path)).toBe(1);
            // A stalled connection does not prevent the next request succeeding.
            expect((await fetchJson(origin + '/complete', {}, 1000)).ok).toBe(true);
        });
    }

    for (const status of [401, 403, 409]) {
        it(`returns ${status} without waiting for its unfinished error body`, async () => {
            expect(await fetchJson(origin + '/' + status, {}, 1000))
                .toEqual({ ok: false, status });
        });
    }

    it('rejects malformed JSON rather than reporting a successful transfer', async () => {
        await expect(fetchJson(origin + '/malformed')).rejects.toBeInstanceOf(SyntaxError);
    });

    it('never retries a PUT whose successful response body was lost', async () => {
        await expect(fetchJson(origin + '/put-body-lost', { method: 'PUT', body: '{}' }, 150))
            .rejects.toMatchObject({ name: 'AbortError' });
        await new Promise(resolve => setTimeout(resolve, 200));
        expect(requests.get('/put-body-lost')).toBe(1);
    });

    it('honors caller cancellation while receiving the body', async () => {
        const controller = new AbortController();
        const pending = fetchJson(origin + '/cancel-body', { signal: controller.signal }, 2000);
        const rejected = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
        await new Promise(resolve => setTimeout(resolve, 50));
        controller.abort();
        await rejected;
        expect(requests.get('/cancel-body')).toBe(1);
    });
});
