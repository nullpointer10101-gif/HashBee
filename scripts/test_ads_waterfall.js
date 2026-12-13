// Automated verification test for actual miniapp/src/services/monetag.ts logic
const assert = require('assert');
const esbuild = require('esbuild');
const path = require('path');

// Mock browser globals before loading bundled monetag.ts
const storage = {};
global.localStorage = {
  getItem: (k) => (k in storage ? storage[k] : null),
  setItem: (k, v) => { storage[k] = String(v); },
  removeItem: (k) => { delete storage[k]; },
};
global.document = {
  hidden: false,
  head: { appendChild: () => {} },
  getElementById: () => ({ id: 'exists' }),
  createElement: () => ({}),
};
global.window = {
  location: { pathname: '/vault', hash: '', search: '' },
  Telegram: { WebApp: { initData: 'test', initDataUnsafe: { user: { id: 123456 } } } },
};

const out = esbuild.buildSync({
  entryPoints: [path.resolve('d:/antigravity/HashBee/miniapp/src/services/monetag.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  write: false,
});

const mod = { exports: {} };
const fn = new Function('exports', 'require', 'module', out.outputFiles[0].text);
fn(mod.exports, require, mod);
const monetag = mod.exports;

(async () => {
  console.log('🧪 Running monetag.ts MiniAds + AdExium Backup Test Suite...');

  // Setup mock AdExium emitter
  function makeMockAdexium(behavior) {
    const handlers = {};
    return {
      adFormat: 'interstitial',
      user: { wid: '8e21d2a6-6c80-4b16-baf9-990e07ff2f00', language: 'en' },
      afV2: { clearShowState: () => {} },
      on: (ev, cb) => { (handlers[ev] = handlers[ev] || []).push(cb); },
      off: (ev, cb) => { handlers[ev] = (handlers[ev] || []).filter((f) => f !== cb); },
      requestAd: async () => {
        if (behavior === 'success_fast_complete') {
          const fakeAd = [{ id: 1 }];
          (handlers.adReceived || []).forEach((f) => f(fakeAd));
          return fakeAd;
        }
        (handlers.noAdFound || []).forEach((f) => f());
        return [];
      },
      displayAd: () => {
        setTimeout(() => (handlers.adDisplayed || []).forEach((f) => f()), 20);
        setTimeout(() => (handlers.adPlaybackCompleted || []).forEach((f) => f()), 80);
      },
    };
  }

  // Test 1: MiniAds primary completes with r.done === true
  monetag.clearAdCooldown();
  global.window.MiniAds = {
    init: ({ blockId }) => {
      assert.strictEqual(blockId, 'mb-a80a4f6c6f');
      return { show: async () => ({ done: true }) };
    },
  };
  let r1 = await monetag.showRewardedAdWithWaterfall('miniads');
  assert.strictEqual(r1.success, true);
  assert.strictEqual(r1.provider, 'MiniAds');
  assert.ok(r1.duration >= 10, 'Duration normalized >= 10s for backend verification');
  console.log('  ✅ Test 1 passed: MiniAds primary r.done === true -> credited');

  // Test 2: 7s Cooldown blocks immediate second click
  let r2 = await monetag.showRewardedAdWithWaterfall('miniads');
  assert.strictEqual(r2.success, false);
  assert.strictEqual(r2.provider, 'cooldown');
  console.log('  ✅ Test 2 passed: 7s anti-spam cooldown enforced');

  // Test 3: MiniAds closed early -> no reward and NO AdExium fallback
  monetag.clearAdCooldown();
  let adexiumCalled = false;
  global.window.adexiumWidget = {
    requestAd: async () => { adexiumCalled = true; return []; },
  };
  // Override show via miniAdsController directly (tests same controller path)
  global.window.miniAdsController.show = async () => { throw { state: 'closed' }; };
  let r3 = await monetag.showRewardedAdWithWaterfall('miniads');
  assert.strictEqual(r3.success, false);
  assert.strictEqual(r3.state, 'closed');
  assert.strictEqual(adexiumCalled, false);
  console.log('  ✅ Test 3 passed: Early user close stops cleanly without AdExium fallback or unearned reward');

  // Test 4: MiniAds no_fill -> automatic AdExium backup succeeds (even with <9.5s adPlaybackCompleted)
  monetag.clearAdCooldown();
  global.window.miniAdsController.show = async () => { throw { state: 'no_fill' }; };
  global.window.adexiumWidget = makeMockAdexium('success_fast_complete');
  let r4 = await monetag.showRewardedAdWithWaterfall('miniads');
  assert.strictEqual(r4.success, true);
  assert.strictEqual(r4.provider, 'AdExium');
  assert.ok(r4.duration >= 10);
  console.log('  ✅ Test 4 passed: MiniAds no_fill -> AdExium backup triggered and completed');

  // Test 5: MiniAds error + AdExium no_fill -> clean failure & reset mutex/cooldown
  monetag.clearAdCooldown();
  global.window.miniAdsController.show = async () => { throw { state: 'error', description: 'network error' }; };
  global.window.adexiumWidget = makeMockAdexium('no_fill');
  let r5 = await monetag.showRewardedAdWithWaterfall('miniads');
  assert.strictEqual(r5.success, false);
  assert.strictEqual(r5.state, 'no_fill');
  assert.strictEqual(monetag.isAnyAdActive(), false);
  console.log('  ✅ Test 5 passed: Both no_fill -> resets active mutex & cooldown so user can retry');

  // Test 6: Ambient periodic/adexium-only trigger never invokes MiniAds (no-loop rule)
  monetag.clearAdCooldown();
  let miniCalledInLoop = false;
  global.window.miniAdsController.show = async () => { miniCalledInLoop = true; return { done: true }; };
  global.window.adexiumWidget = makeMockAdexium('success_fast_complete');
  let r6 = await monetag.showRewardedAdWithWaterfall('adexium');
  assert.strictEqual(miniCalledInLoop, false);
  assert.strictEqual(r6.success, true);
  assert.strictEqual(r6.provider, 'AdExium');
  console.log('  ✅ Test 6 passed: AdExium-only trigger never calls MiniAds in any loop');

  console.log('\n🎉 ALL 6 AD WATERFALL TESTS PASSED!');
})();
