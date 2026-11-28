import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.mjs';
import { commercialEntriesEnabled, isCommercialPage } from '../src/config/commercialAvailability.ts';

test('paused storefront, publisher and pricing URLs leave the purchase flow at the edge', async () => {
  assert.equal(commercialEntriesEnabled, false);
  for (const url of ['https://pcln.top/pricing?offer=123', 'https://pcln.top/plans/',
    'https://pcln.top/market', 'https://pcln.top/STORE/themes/x', 'https://pcln.top/publisher/plugins/new',
    'https://creator.consol.pcln.top/', 'https://dev.consol.pcln.top/']) {
    const response = await worker.fetch(new Request(url), {});
    assert.equal(response.status, 302, url);
    assert.equal(response.headers.get('location'), 'https://pcln.top/download');
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  for (const path of ['/download', '/device', '/account', '/developer', '/checkout/result',
    '/legal/refunds', '/manage/store/finance', '/webhooks/wp_wh/live']) assert.equal(isCommercialPage(path), false, path);
});
