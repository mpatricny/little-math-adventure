import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker, { handleRequest } from './worker.mjs';

function fakeAssets() {
  const paths = [];
  return {
    paths,
    fetch: async request => {
      const pathname = new URL(request.url).pathname;
      paths.push(pathname);
      if (pathname === '/index.html') {
        return new Response('<!doctype html>', {
          headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=3600' },
        });
      }
      if (pathname === '/landing.html') {
        return new Response('<!doctype html><title>Číslokraj</title>', {
          headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=3600' },
        });
      }
      if(pathname==='/admin.html')return new Response('<!doctype html><title>Statistiky</title>',{headers:{'Content-Type':'text/html'}});
      if (pathname === '/assets/game.js') return new Response('game');
      if (pathname === '/offline-sw.js') return new Response('worker', { headers: { 'Content-Type': 'text/javascript' } });
      if (pathname === '/offline-manifest.json') return Response.json({ revision: 'built' });
      if (pathname === '/release-source.json') return Response.json({ commit: 'source' });
      return new Response('missing', { status: 404 });
    },
  };
}

describe('Cloudflare pilot routing', () => {
  it('exposes the actual hosting version on public release metadata and the game', async () => {
    const env = { ASSETS: fakeAssets(), APP_RELEASE: 'pilot-0.1.22',
      CF_VERSION_METADATA: { id: '11111111-2222-4333-8444-555555555555', tag: 'pilot-0.1.22' } };
    for (const path of ['/hra/', '/release-source.json', '/offline-manifest.json', '/offline-sw.js']) {
      const response = await handleRequest(new Request('https://cislokraj.cz' + path), env);
      assert.equal(response.headers.get('x-cislokraj-worker-version'), env.CF_VERSION_METADATA.id);
      assert.equal(response.headers.get('x-cislokraj-worker-tag'), env.APP_RELEASE);
    }
  });
  it('never caches or forwards an email return token as a referrer',async()=>{
    const env={ASSETS:fakeAssets(),APP_RELEASE:'test',API_ORIGIN:'https://api.cislokraj.cz'};
    const response=await handleRequest(new Request('https://cislokraj.cz/?auth=reset&token=test-only-token'),env);
    assert.equal(response.headers.get('referrer-policy'),'no-referrer');
    assert.equal(response.headers.get('cache-control'),'private, no-store');
    const redirect=await handleRequest(new Request('https://cislokraj.cz/api/auth/reset-password/test-only-token'),env,
      async()=>Response.redirect('https://cislokraj.cz/?auth=reset&token=test-only-token',302));
    assert.equal(redirect.headers.get('referrer-policy'),'no-referrer');
    assert.equal(redirect.headers.get('cache-control'),'no-store');
  });
  it('serves only recognized admin documents with no-store; missing JS stays 404',async()=>{
    const env={ASSETS:fakeAssets(),APP_RELEASE:'test'};
    for(const path of ['/admin/','/admin/players/profile-id','/admin/sessions/scope:session','/admin/traffic']){
      const r=await handleRequest(new Request('https://cislokraj.cz'+path),env);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);assert.match(await r.text(),/Statistiky/);}
    assert.equal((await handleRequest(new Request('https://cislokraj.cz/admin/missing.js'),env)).status,404);
    assert.equal((await handleRequest(new Request('https://cislokraj.cz/admin'),env)).status,308);
  });
  it('accepts the production execution context when forwarding an API request', async context => {
    const requests = [];
    context.mock.method(globalThis, 'fetch', async request => {
      requests.push(request.url);
      return new Response(JSON.stringify({ release: 'pilot-0.1.0' }), {
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const response = await worker.fetch(new Request('https://cislokraj.cz/v1/version'), {
      ASSETS: fakeAssets(), APP_RELEASE: 'pilot-0.1.2', API_ORIGIN: 'https://api.cislokraj.cz',
    }, { waitUntil() {}, passThroughOnException() {} });

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { release: 'pilot-0.1.0' });
    assert.deepEqual(requests, ['https://api.cislokraj.cz/v1/version']);
  });

  it('keeps OAuth cookies on one canonical hostname', async () => {
    const response = await handleRequest(new Request('https://www.cislokraj.cz/hra/?from=www'), {
      ASSETS: fakeAssets(),
      APP_RELEASE: 'pilot-0.1.0',
      API_ORIGIN: 'https://api.cislokraj.cz',
    });

    assert.equal(response.status, 308);
    assert.equal(response.headers.get('location'), 'https://cislokraj.cz/hra/?from=www');
  });

  it('serves the lightweight landing document at the root', async () => {
    const assets = fakeAssets();
    const response = await handleRequest(new Request('https://cislokraj.cz/'), {
      ASSETS: assets,
      APP_RELEASE: 'pilot-0.1.0',
    });
    assert.equal(response.status, 200);
    assert.deepEqual(assets.paths, ['/landing.html']);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    assert.equal(response.headers.get('x-cislokraj-release'), 'pilot-0.1.0');
  });

  it('serves the pilot document at /hra/ without long browser caching', async () => {
    const assets = fakeAssets();
    const response = await handleRequest(new Request('https://cislokraj.cz/hra/'), {
      ASSETS: assets,
      APP_RELEASE: 'pilot-0.1.0',
    });
    assert.equal(response.status, 200);
    assert.deepEqual(assets.paths, ['/index.html']);
    assert.equal(response.headers.get('cache-control'), 'no-cache');
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('x-cislokraj-release'), 'pilot-0.1.0');
  });

  it('maps nested game assets and falls back to the game document', async () => {
    const assets = fakeAssets();
    assert.equal((await handleRequest(
      new Request('https://cislokraj.cz/hra/assets/game.js'),
      { ASSETS: assets, APP_RELEASE: 'pilot-0.1.0' },
    )).status, 200);
    assert.equal((await handleRequest(
      new Request('https://cislokraj.cz/hra/save-slots'),
      { ASSETS: assets, APP_RELEASE: 'pilot-0.1.0' },
    )).status, 200);
    assert.deepEqual(assets.paths, ['/assets/game.js', '/save-slots', '/index.html']);
  });

  it('serves the stable service worker URL and release manifest without stale caching', async () => {
    const assets = fakeAssets();
    for (const resource of ['/offline-sw.js', '/offline-manifest.json', '/release-source.json']) {
      const response = await handleRequest(new Request('https://cislokraj.cz' + resource), {
        ASSETS: assets, APP_RELEASE: 'test',
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.equal(response.headers.get('x-cislokraj-release'), 'test');
    }
    assert.deepEqual(assets.paths, ['/offline-sw.js', '/offline-manifest.json', '/release-source.json']);
  });

  it('proxies auth and versioned API requests without caching them', async () => {
    const assets = fakeAssets();
    const upstreamRequests = [];
    const fetcher = async request => {
      upstreamRequests.push(request);
      return new Response(JSON.stringify({ authenticated: false }), {
        status: 401,
        headers: {
          'Content-Type': 'application/json',
          'Set-Cookie': 'better-auth.session_token=test; HttpOnly; Secure',
        },
      });
    };
    const env = {
      ASSETS: assets,
      APP_RELEASE: 'pilot-0.1.0',
      API_ORIGIN: 'https://api.cislokraj.cz',
    };

    const response = await handleRequest(
      new Request('https://cislokraj.cz/v1/me?source=landing'),
      env,
      fetcher,
    );

    assert.equal(response.status, 401);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.match(response.headers.get('set-cookie'), /better-auth\.session_token/);
    assert.equal(upstreamRequests.length, 1);
    assert.equal(upstreamRequests[0].url, 'https://api.cislokraj.cz/v1/me?source=landing');
    assert.equal(upstreamRequests[0].headers.get('x-forwarded-host'), 'cislokraj.cz');
    assert.deepEqual(assets.paths, []);
  });
});

describe('Mountain chapter nested rooms', () => {
  it('retains the chapter pathname when Static Assets offers a canonical redirect', async () => {
    const calls = [];
    const env = { APP_RELEASE:'test', ASSETS:{ fetch: async request => {
      const url = new URL(request.url); calls.push(url.pathname);
      if (url.pathname === '/kamenohrad/Vystup.html') return Response.redirect(url.origin+'/kamenohrad/Vystup',308);
      if (url.pathname === '/kamenohrad/Vystup') return new Response('ascent');
      if (url.pathname === '/kamenohrad/revize/boj/index.html') return new Response(null,{status:301,headers:{Location:'/kamenohrad/revize/boj/'}});
      if (url.pathname === '/kamenohrad/revize/boj/') return new Response('board');
      return new Response('missing',{status:404});
    }} };
    for (const [file,body] of [['Vystup.html?cesta&dva','ascent'],['revize/boj/index.html','board']]) {
      const response = await handleRequest(new Request('https://cislokraj.cz/hra/kamenohrad/'+file),env);
      assert.equal(response.status,200);
      assert.equal(await response.text(),body);
      assert.equal(response.headers.get('x-cislokraj-release'),'test');
    }
    const missing = await handleRequest(new Request('https://cislokraj.cz/hra/kamenohrad/gone.webp'),env);
    assert.equal(missing.status,404);
    assert(!calls.includes('/index.html'));
  });
});
