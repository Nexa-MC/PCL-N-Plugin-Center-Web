import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../worker/index.mjs';

const assets = { fetch: () => assert.fail('Online API must never fall back to SPA assets') };

test('online API goes to nexa-online with the account token and without internal gateway headers', async () => {
  const response = await worker.fetch(new Request('https://pcln.top/api/v1/online/friends', { headers: { authorization: 'Bearer account', 'x-nexa-gateway-token': 'forged', 'x-nexa-client-certificate': 'forged' } }), {
    ASSETS: assets, API: { fetch: () => assert.fail('Online API must not reach nexa-api') },
    ONLINE: { fetch: async forwarded => {
      assert.equal(new URL(forwarded.url).pathname, '/api/v1/online/friends');
      assert.equal(forwarded.headers.get('authorization'), 'Bearer account');
      for (const name of ['x-nexa-gateway-token', 'x-nexa-client-certificate']) assert.equal(forwarded.headers.get(name), null);
      return Response.json({ data: [] });
    } }
  });
  assert.equal(response.status, 200);
});

test('online API answers 503 until the binding exists, and the binding is configured', async () => {
  const response = await worker.fetch(new Request('https://pcln.top/api/v1/online/me'), { ASSETS: assets, API: { fetch: () => assert.fail('no fallback to nexa-api') } });
  assert.equal(response.status, 503);
  const config = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(config, /"binding": "ONLINE", "service": "nexa-online"/);
});
