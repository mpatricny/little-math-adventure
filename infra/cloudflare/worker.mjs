function remapRequest(request, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = '';
  return new Request(url, {
    method: request.method,
    headers: request.headers,
  });
}

function withDocumentHeaders(response, env) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-cache');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Cislokraj-Release', env.APP_RELEASE);
  if (env.CF_VERSION_METADATA?.id) {
    headers.set('X-Cislokraj-Worker-Version', env.CF_VERSION_METADATA.id);
    headers.set('X-Cislokraj-Worker-Tag', env.CF_VERSION_METADATA.tag ?? '');
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

async function gameDocument(request, env) {
  return withDocumentHeaders(
    await env.ASSETS.fetch(remapRequest(request, '/index.html')),
    env,
  );
}

async function landingDocument(request, env) {
  const response = withDocumentHeaders(
    await env.ASSETS.fetch(remapRequest(request, '/landing.html')),
    env,
  );
  if (new URL(request.url).searchParams.has('auth') || new URL(request.url).searchParams.has('token')) {
    response.headers.set('Referrer-Policy', 'no-referrer');
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
}

async function proxyApi(request, env, fetcher) {
  const incomingUrl = new URL(request.url);
  const apiUrl = new URL(incomingUrl.pathname + incomingUrl.search, env.API_ORIGIN);
  const headers = new Headers(request.headers);
  headers.set('X-Forwarded-Host', incomingUrl.host);
  headers.set('X-Forwarded-Proto', incomingUrl.protocol.slice(0, -1));

  const response = await fetcher(new Request(apiUrl, {
    method: request.method,
    headers,
    body: request.body,
    redirect: 'manual',
  }));
  const responseHeaders = new Headers(response.headers);
  responseHeaders.set('Cache-Control', 'no-store');
  if (incomingUrl.pathname.startsWith('/api/auth/')) responseHeaders.set('Referrer-Policy', 'no-referrer');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

export async function handleRequest(request, env, fetcher = fetch) {
  const url = new URL(request.url);

  if (url.hostname === 'www.cislokraj.cz') {
    url.hostname = 'cislokraj.cz';
    return Response.redirect(url, 308);
  }
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/v1/')) {
    return proxyApi(request, env, fetcher);
  }
  if (url.pathname === '/admin') return Response.redirect(new URL('/admin/', url), 308);
  if (url.pathname === '/admin.html' || /^\/admin\/(?:traffic|players(?:\/[^/]+)?|sessions(?:\/[^/]+)?|visits(?:\/[^/]+)?|accounts(?:\/[^/]+)?|data-quality)?\/?$/.test(url.pathname)) {
    const response=withDocumentHeaders(await env.ASSETS.fetch(remapRequest(request,'/admin.html')),env);
    response.headers.set('Cache-Control','private, no-store');return response;
  }
  if (url.pathname.startsWith('/admin/')) return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
  if (url.pathname === '/') {
    return landingDocument(request, env);
  }
  if (url.pathname === '/hra') {
    return Response.redirect(new URL('/hra/', url), 308);
  }
  if (url.pathname === '/hra/') {
    return gameDocument(request, env);
  }
  if (url.pathname === '/offline-sw.js' || url.pathname === '/offline-manifest.json' || url.pathname === '/release-source.json') {
    const response = withDocumentHeaders(await env.ASSETS.fetch(request), env);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  // The trip uses relative nested frames, and verifies a room's filename
  // and fragment before accepting progress. Keep the .html URL visible,
  // even when Static Assets canonicalises it to an extensionless path.
  if (url.pathname.startsWith('/hra/kamenohrad/')) {
    const path = url.pathname.slice('/hra'.length);
    let response = await env.ASSETS.fetch(remapRequest(request, path));
    if (path.endsWith('.html')) {
      if ([301, 302, 307, 308].includes(response.status) && response.headers.get('Location')) {
        const to = new URL(response.headers.get('Location'), request.url);
        if (to.origin === url.origin && to.pathname.startsWith('/kamenohrad/'))
          response = await env.ASSETS.fetch(remapRequest(request, to.pathname));
      }
      return withDocumentHeaders(response, env);
    }
    return response;
  }
  if (url.pathname.startsWith('/hra/')) {
    const assetPath = url.pathname.slice('/hra'.length);
    const response = await env.ASSETS.fetch(remapRequest(request, assetPath));
    return response.status === 404 ? gameDocument(request, env) : response;
  }

  return env.ASSETS.fetch(request);
}

export default {
  // Workers pass an ExecutionContext as the third argument. Keep that separate
  // from the injectable fetch function used by handleRequest's unit tests.
  fetch(request, env) {
    return handleRequest(request, env);
  },
};
