// Tests for the code paths that can lose or duplicate progress: saves, migrations, Workshop builds and refunds.
// Run from the repo root with: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./harness.js');

const KEY = 'spire-save-v1';
const plain = o => JSON.parse(JSON.stringify(o)); // vm objects -> plain objects, so deepEqual compares values only

test('fresh() is a complete save that migrate() leaves unchanged', () => {
  const { G } = load();
  const s = G.fresh();
  assert.equal(s.v, 1);
  assert.equal(s.wsp.p.length, 5);
  assert.ok(s.wsp.p.every(p => typeof p.n === 'string' && p.ws && typeof p.ws === 'object'));
  const before = plain(s);
  G.migrate(s);
  assert.deepEqual(plain(s), before);
});

test('a minimal old save loads with every field filled in', () => {
  const { G } = load({ [KEY]: JSON.stringify({ v: 1, coins: 123, ws: { damage: 3 } }) });
  const s = G.save;
  assert.equal(s.coins, 123);
  assert.equal(s.ws.damage, 3);
  for (const k of Object.keys(G.fresh())) assert.ok(k in s, `missing ${k}`);
  assert.equal(s.wsp.p.length, 5);
  assert.equal(s.ultV, 9); // Ultimate conversions ran at load
});

test('Ultimate conversions run on an imported old save (issue #2)', () => {
  const { G } = load();
  const old = G.fresh();
  old.ultV = 7; old.ults = { chain: { dmg: 5 } };
  G.replaceSave(G.fromSaved(plain(old)));
  assert.equal(G.save.ultV, 9);
  assert.equal(G.save.ults.chain.dmg, 10); // 1.70 doubled every owned level
});

test('importing mid-run drops the run (issue #1)', () => {
  const { G } = load();
  G.newRun(1);
  for (let i = 0; i < 120; i++) G.update(G.CFG.step);
  assert.ok(G.run);
  const other = G.fresh(); other.coins = 42;
  G.replaceSave(G.fromSaved(plain(other)));
  assert.equal(G.run, null);
  assert.equal(G.enemies.length, 0);
  assert.equal(G.save.coins, 42);
});

test('switching Workshop builds costs nothing and restores each build', () => {
  const { G } = load();
  const s = G.save;
  s.coins = 1e12;
  s.ws = { damage: 20, health: 15, range: 10 };
  const total = () => G.save.coins + G.wsValue(G.save.ws);
  const t0 = total();
  G.usePreset(1); // empty build: everything refunded
  assert.deepEqual(plain(G.save.ws), {});
  assert.ok(Math.abs(total() - t0) <= t0 * 1e-9);
  G.save.ws = { aspd: 5 }; G.save.coins -= G.wsValue({ aspd: 5 });
  G.usePreset(0);
  assert.deepEqual(plain(G.save.ws), { damage: 20, health: 15, range: 10 });
  assert.ok(Math.abs(total() - t0) <= t0 * 1e-9);
  G.usePreset(1);
  assert.deepEqual(plain(G.save.ws), { aspd: 5 });
});

test('respec refunds exactly what the section is worth', () => {
  const { G } = load();
  const g = G.ST[0].g, inG = G.ST.filter(s => s.g === g);
  G.save.ws = Object.fromEntries(inG.map(s => [s.k, 4]));
  G.save.coins = 0;
  const { v } = G.respecValue('ws:' + g);
  assert.ok(v > 0);
  G.respec('ws:' + g);
  assert.equal(G.save.coins, v);
  assert.ok(inG.every(s => !G.save.ws[s.k]));
});

test('a recycled enemy starts with no Protector link (issues #3, #27)', () => {
  const { G } = load();
  G.newRun(1);
  const a = G.spawn('basic'), p = G.spawn('basic');
  a.guard = p; a.guardGen = p.gen; a.guardStep = 1e9; a.hitAt = 1e9; a.hfAt = 1e9; a.dead = true;
  G.newRun(1); // a is still in enemies, so this returns it to the pool
  let b; for (let i = 0; i < 50 && b !== a; i++) b = G.spawn('basic');
  assert.equal(b, a, 'the pooled object was reused');
  assert.equal(a.guard, null); assert.ok(a.guardStep < 0); assert.ok(a.hitAt < 0); assert.ok(a.hfAt < 0);
});

test('run history from a save is escaped (issue #6)', () => {
  const { G } = load();
  const bad = '<img src=x onerror=alert(1)>';
  const h = { at: 1, t: bad, w: bad, c: 0, cph: 0, s: 0, k: 0, time: 0,
    d: { st: {}, killer: { t: bad, how: bad, n: 2, hit: 1, raw: 1 }, taken: { [bad]: 5 }, field: { [bad]: bad }, eq: [[bad, 1]] } };
  for (const html of [G.histRow(h, 0, 1, 0), G.runDetailHtml(h, 0, 1)]) assert.ok(!html.includes('<img'), html);
});

test('a tab that lost the save stops writing it (issue #8)', () => {
  const { G, store } = load();
  G.save.coins = 1; G.persist();
  assert.equal(JSON.parse(store[KEY]).coins, 1);
  store[G.TAB_KEY] = 'another-tab'; // a newer tab claimed the save
  G.save.coins = 2; G.persist();
  assert.equal(JSON.parse(store[KEY]).coins, 1);
  assert.equal(G.tabStale, true);
});

test('fmt rounds into the next suffix instead of showing 1000K', () => {
  const { G } = load();
  const cases = { 5: '5', 9.96: '10', 999: '999', 1000: '1.00K', 1234: '1.23K', 9996: '10.0K', 99960: '100K',
    999600: '1.00M', 1e6: '1.00M', 12345678: '12.3M', 999.6e9: '1.00T' };
  for (const [n, want] of Object.entries(cases)) assert.equal(G.fmt(+n), want, `fmt(${n})`);
});

test('save numbers are cleaned before use, so imported text cannot reach the page (issue #22)', () => {
  const bad = '<img src=x onerror=alert(1)>';
  const { G } = load({ [KEY]: JSON.stringify({ v: 1, coins: bad, tierMax: bad, best: { 1: bad, '<x>': 5 }, ms: { 1: bad }, cleared: { 1: {} },
    ws: { damage: bad }, ults: { chain: { dmg: bad } }, cards: { wind: 99 }, stats: { coins: bad, tiers: { 1: { runs: bad } } },
    wsp: { on: bad, p: [{ n: bad, ws: { damage: bad } }] }, set: { prio: ['closest', bad, 'basic'], speed: bad } }) });
  const s = G.save;
  assert.equal(s.coins, 0); assert.equal(s.tierMax, 1); assert.deepEqual(plain(s.best), { 1: 0 }); assert.equal(s.ms[1], 0);
  assert.equal(s.ws.damage, 0); assert.equal(s.ults.chain.dmg, 0); assert.equal(s.stats.coins, 0); assert.equal(s.stats.tiers[1].runs, 0);
  assert.equal(s.cards.wind, 5); assert.equal(s.wsp.on, 0); assert.equal(s.wsp.p[0].ws.damage, 0); assert.ok(!s.set.prio.includes(bad)); assert.equal(s.set.speed, 1);
  assert.ok(!JSON.stringify(plain(s)).replace(/"n":"<img[^"]*"/, '').includes('<img')); // only the (escaped-on-render) build name keeps text
});

test('losing the tab in the middle of gameOver stops the run without crashing (issue #23)', () => {
  const { G, store } = load();
  G.newRun(1);
  for (let i = 0; i < 60; i++) G.update(G.CFG.step);
  store[G.TAB_KEY] = 'another-tab';
  G.save.set.auto = true;
  assert.doesNotThrow(() => G.gameOver(false));
  assert.equal(G.tabStale, true);
  assert.ok(G.run.over);
  const r = G.run; G.newRun(1); assert.equal(G.run, r, 'a stale tab cannot start a new run');
});
