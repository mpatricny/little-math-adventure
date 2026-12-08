import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import productionTemplates from '../../../public/assets/data/ui-element-templates.json';
import { UiTemplateLoader } from '../UiTemplateLoader';

describe('UI template download recovery', () => {
  let server: Server, origin: string;
  const counts = new Map<string, number>();
  let reloadFails = false;
  beforeAll(async () => {
    server = createServer((request, response) => {
      const path = request.url!;
      const count = (counts.get(path) ?? 0) + 1;
      counts.set(path, count);
      if (path === '/temporary' && count === 1) {
        response.writeHead(503); response.end(); return;
      }
      response.writeHead(200, { 'Content-Type': 'application/json' });
      if (path === '/stalled' || (path === '/body-recovery' && count === 1)) {
        response.write('{"templates":'); return;
      }
      if (path === '/reload' && reloadFails) { response.end('{'); return; }
      if (path === '/empty') { response.end('{}'); return; }
      if (path === '/duplicate') {
        response.end(JSON.stringify({ templates: [productionTemplates.templates[0], productionTemplates.templates[0]] }));
        return;
      }
      if (path === '/broken-layer') {
        response.end(JSON.stringify({ templates: [{ ...productionTemplates.templates[0], layers: [null] }] }));
        return;
      }
      response.end(JSON.stringify(productionTemplates));
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  });

  it('coalesces overlapping starts and validates the real production catalog', async () => {
    const loader = new UiTemplateLoader(origin + '/complete', 1000, 5);
    await Promise.all([loader.load(), loader.load(), loader.load()]);
    expect(counts.get('/complete')).toBe(1);
    expect(loader.isLoaded()).toBe(true);
    for (const template of productionTemplates.templates) expect(loader.get(template.id)).toEqual(template);
    await loader.load();
    expect(counts.get('/complete')).toBe(1);
  });

  for (const path of ['/temporary', '/body-recovery']) {
    it(`recovers automatically from ${path} without accepting partial templates`, async () => {
      const loader = new UiTemplateLoader(origin + path, 150, 5);
      await loader.load();
      expect(counts.get(path)).toBe(2);
      expect(loader.isLoaded()).toBe(true);
    });
  }

  for (const path of ['/stalled', '/empty', '/duplicate', '/broken-layer']) {
    it(`rejects ${path} after bounded retries and permits another attempt`, async () => {
      const loader = new UiTemplateLoader(origin + path, 150, 5);
      await expect(loader.load()).rejects.toBeInstanceOf(Error);
      expect(loader.isLoaded()).toBe(false);
      expect(counts.get(path)).toBe(2);
      await expect(loader.load()).rejects.toBeInstanceOf(Error);
      expect(counts.get(path)).toBe(4);
    });
  }

  it('keeps the complete previous catalog when a reload fails, then replaces it on recovery', async () => {
    const loader = new UiTemplateLoader(origin + '/reload', 1000, 5);
    await loader.load();
    const id = productionTemplates.templates[0].id;
    const previous = loader.get(id);
    reloadFails = true;
    await expect(loader.reload()).rejects.toBeInstanceOf(SyntaxError);
    expect(loader.isLoaded()).toBe(true);
    expect(loader.get(id)).toBe(previous);
    reloadFails = false;
    await loader.reload();
    expect(loader.get(id)).toEqual(previous);
    expect(loader.get(id)).not.toBe(previous);
  });
});
