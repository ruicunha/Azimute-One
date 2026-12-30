import http from 'node:http';

const UPSTREAM_HOST = 'tiles.openwaters.io';
const ALLOWED_PATH_PREFIXES = ['/seamap/', '/seascape/'];
const MAX_RESPONSE_BYTES = 20 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 15_000;

export function buildUserAgent({
  version = process.env.AZIMUTE_ONE_VERSION ?? '0.1.0',
  contact = process.env.AZIMUTE_ONE_CONTACT ?? 'https://github.com/ruicunha/Azimute-One',
} = {}) {
  if (!/^[0-9A-Za-z.+_-]+$/.test(version)) throw new Error('AZIMUTE_ONE_VERSION contains unsupported characters.');
  if (!/^https?:\/\//.test(contact)) throw new Error('AZIMUTE_ONE_CONTACT must be an HTTP(S) URL.');
  return `Azimute-One/${version} (+${contact})`;
}

export function validateUpstreamUrl(value) {
  let target;
  try {
    target = new URL(value);
  } catch {
    throw new Error('The target URL must be an absolute URL.');
  }

  if (target.protocol !== 'https:' || target.hostname !== UPSTREAM_HOST || target.port || target.username || target.password) {
    throw new Error('Only HTTPS requests to tiles.openwaters.io are allowed.');
  }
  if (!ALLOWED_PATH_PREFIXES.some((prefix) => target.pathname.startsWith(prefix))) {
    throw new Error('Only Seamap and Seascape resources are allowed.');
  }
  if (target.hash) throw new Error('URL fragments are not valid upstream resources.');
  return target;
}

export function createGatewayServer({
  fetchImpl = fetch,
  userAgent = buildUserAgent(),
  allowedOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173'],
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  return http.createServer(async (request, response) => {
    const origin = request.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      response.setHeader('Access-Control-Allow-Origin', origin);
      response.setHeader('Vary', 'Origin');
      response.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    } else if (origin) {
      response.writeHead(403).end('Origin not allowed');
      return;
    }

    if (request.method === 'OPTIONS') {
      response.writeHead(204).end();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD, OPTIONS' }).end('Method not allowed');
      return;
    }

    let target;
    try {
      const incoming = new URL(request.url ?? '/', 'http://127.0.0.1');
      if (incoming.pathname !== '/proxy') throw new Error('Unknown gateway endpoint.');
      const rawTarget = incoming.searchParams.get('url');
      if (!rawTarget) throw new Error('Missing url query parameter.');
      target = validateUpstreamUrl(rawTarget);
    } catch (error) {
      response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error.message);
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const upstream = await fetchImpl(target, {
        method: request.method,
        headers: { 'User-Agent': userAgent, Accept: request.headers.accept ?? '*/*' },
        redirect: 'manual',
        signal: controller.signal,
      });

      // Do not follow redirects: every upstream request must pass the same host/path allowlist.
      if (upstream.status >= 300 && upstream.status < 400) {
        response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Upstream redirects are not followed.');
        return;
      }

      const headers = {};
      for (const name of ['content-type', 'cache-control', 'etag', 'last-modified', 'expires']) {
        const value = upstream.headers.get(name);
        if (value) headers[name] = value;
      }
      headers['X-Content-Type-Options'] = 'nosniff';

      if (!upstream.ok) {
        response.writeHead(upstream.status, headers).end(request.method === 'HEAD' ? undefined : await upstream.text());
        return;
      }

      if (request.method === 'HEAD') {
        response.writeHead(upstream.status, headers).end();
        return;
      }

      const body = Buffer.from(await upstream.arrayBuffer());
      if (body.byteLength > MAX_RESPONSE_BYTES) {
        response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Upstream response exceeds the gateway size limit.');
        return;
      }
      response.writeHead(upstream.status, headers).end(body);
    } catch (error) {
      const status = error.name === 'AbortError' ? 504 : 502;
      response.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(
        status === 504 ? 'OpenWaters request timed out.' : 'OpenWaters upstream request failed.',
      );
    } finally {
      clearTimeout(timeout);
    }
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const host = process.env.AZIMUTE_ONE_GATEWAY_HOST ?? '127.0.0.1';
  const port = Number(process.env.AZIMUTE_ONE_GATEWAY_PORT ?? 8787);
  const server = createGatewayServer();
  server.listen(port, host, () => {
    process.stdout.write(`Azimute One OpenWaters gateway listening on http://${host}:${port}\n`);
  });
  const shutdown = () => server.close(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
