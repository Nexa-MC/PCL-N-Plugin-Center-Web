import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';

test('the storefront and publisher remain available while paid routes are retired', async () => {
  const assets = { ASSETS: { fetch: async () => new Response('assets') } };
  for (const path of ['/store/themes', '/publisher/themes/new', '/account', '/device']) {
    assert.equal((await worker.fetch(new Request('https://pcln.top' + path), assets)).status, 200, path);
  }
  for (const path of ['/plans', '/PRICING/', '/checkout/result', '/welcome']) {
    const response = await worker.fetch(new Request('https://pcln.top' + path), {});
    assert.equal(response.status, 302, path);
    assert.equal(response.headers.get('location'), 'https://pcln.top/store');
  }
  for (const path of ['/billing/waffo/status', '/billing/waffo/checkout', '/wallet', '/publisher/withdrawals',
    '/publisher/products/demo/discount', '/store/wallet']) {
    assert.equal((await worker.fetch(new Request('https://pcln.top/api/v1' + path), {})).status, 410, path);
  }
});

test('public gateway forwards free creation and rejects positive prices', async () => {
  const API = { fetch: async request => Response.json(await request.json()) };
  for (const path of ['/publisher/items', '/publisher/items/sample/products']) {
    for (const price of [0, 1]) {
      const request = new Request('https://pcln.top/api/v1' + path, {
        method: 'POST', body: JSON.stringify({ tokenPrice: price })
      });
      const response = await worker.fetch(request, { API });
      assert.equal(response.status, price === 0 ? 200 : 422);
      if (!price) assert.equal((await response.json()).tokenPrice, 0);
    }
  }
  const APIForFreeClaim = { fetch: async () => new Response(null, { status: 201 }) };
  assert.equal((await worker.fetch(new Request('https://pcln.top/api/v1/store/products/sample/purchase',
    { method: 'POST' }), { API: APIForFreeClaim })).status, 201);
});
