import test from 'node:test';
import assert from 'node:assert/strict';
import { createGatewayServer, buildUserAgent, validateUpstreamUrl } from '../scripts/openwaters-gateway.mjs';

test('builds a descriptive User-Agent with version and contact', () => {
  assert.equal(
    buildUserAgent({ version: '26.12.7', contact: 'https://github.com/ruicunha/Azimute-One' }),
    'Azimute-One/26.12.7 (+https://github.com/ruicunha/Azimute-One)',
  );
});

test('rejects invalid User-Agent configuration', () => {
  assert.throws(() => buildUserAgent({ version: 'bad version', contact: 'https://example.com' }));
  assert.throws(() => buildUserAgent({ version: '1.0.0', contact: 'mailto:test@example.com' }));
});

test('allows only HTTPS Seamap and Seascape resources on the OpenWaters tile host', () => {
  assert.equal(validateUpstreamUrl('https://tiles.openwaters.io/seamap/style.json').hostname, 'tiles.openwaters.io');
  assert.equal(validateUpstreamUrl('https://tiles.openwaters.io/seascape/tiles/0/0/0.png').pathname, '/seascape/tiles/0/0/0.png');
  for (const url of [
    'http://tiles.openwaters.io/seamap/style.json',
    'https://example.com/seamap/style.json',
    'https://tiles.openwaters.io/other/resource',
    'https://user:pass@tiles.openwaters.io/seamap/style.json',
    'https://tiles.openwaters.io:444/seamap/style.json',
  ]) assert.throws(() => validateUpstreamUrl(url));
});

test('forwards requests with the required User-Agent and preserves cache metadata', async (t) => {
  let captured;
  const server = createGatewayServer({
    userAgent: 'Azimute-One/test (+https://example.com)',
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return new Response('tile-data', {
        status: 200,
        headers: { 'content-type': 'application/x-protobuf', 'cache-control': 'public, max-age=60', etag: '"abc"' },
      });
    },
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const address = server.address();
  const target = encodeURIComponent('https://tiles.openwaters.io/seamap/style.json');
  const response = await fetch(`http://127.0.0.1:${address.port}/proxy?url=${target}`);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'tile-data');
  assert.equal(captured.init.headers['User-Agent'], 'Azimute-One/test (+https://example.com)');
  assert.equal(response.headers.get('cache-control'), 'public, max-age=60');
  assert.equal(response.headers.get('etag'), '"abc"');
});

test('rejects disallowed browser origins and non-GET methods', async (t) => {
  const server = createGatewayServer({ fetchImpl: async () => new Response('unexpected') });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const deniedOrigin = await fetch(`${base}/proxy?url=${encodeURIComponent('https://tiles.openwaters.io/seamap/style.json')}`, {
    headers: { Origin: 'https://evil.example' },
  });
  assert.equal(deniedOrigin.status, 403);
  const deniedMethod = await fetch(`${base}/proxy`, { method: 'POST' });
  assert.equal(deniedMethod.status, 405);
});
