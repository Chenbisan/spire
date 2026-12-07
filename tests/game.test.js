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

const close = (a, b, msg) => assert.ok(Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-6), `${msg}: ${a} vs ${b}`);

test('1.79 refunds pay coins, alloy and shards once at load (issue #34)', () => {
  const old = { v: 1, ultV: 9, coins: 1000, alloy: 5, shards: 7, ws: { cashBonus: 3, damage: 2 }, mods: { vault: 3 }, modEq: { a: 'vault' },
    lab: { offSpd: 2, auto: 1 }, set: { tab: 'Upgrades', ab: { attack: true } } };
  const { G, store } = load({ [KEY]: JSON.stringify(old) });
  const s = G.save, d = 1 - G.LK.disc.val(0), [c0, g] = G.WS_GONE.cashBonus;
  const coins = (c0 + c0 * g + c0 * g * g) * d;
  const alloy = G.MOD.buy + G.MOD.cost(1) + G.MOD.cost(2);
  const [s0, sg] = G.LAB_GONE.offSpd, shards = s0 + s0 * sg + G.LAB_GONE.auto[0];
  close(s.coins, 1000 + coins, 'coins'); close(s.alloy, 5 + alloy, 'alloy'); close(s.shards, 7 + shards, 'shards');
  assert.ok(!('cashBonus' in s.ws) && s.ws.damage === 2 && !s.mods.vault && s.modEq.a === null && !('offSpd' in s.lab) && !('auto' in s.lab));
  assert.equal(s.set.tab, 'Workshop'); assert.ok(!('ab' in s.set));
  // the refund toasts ran at load and cleared their notes, so the saved copy loads again without paying twice
  G.persist();
  const { G: G2 } = load({ [KEY]: store[KEY] });
  close(G2.save.coins, s.coins, 'coins after reload'); close(G2.save.alloy, s.alloy, 'alloy after reload'); close(G2.save.shards, s.shards, 'shards after reload');
});

test('Ultimate migrations refund removed tracks once (issue #35)', () => {
  // ultV 1: a track that no longer exists is refunded at 10×1.6^level chips
  const { G, store } = load({ [KEY]: JSON.stringify({ v: 1, ultV: 1, chips: 0, ults: { chain: { gone: 3 } } }) });
  assert.equal(G.save.chips, 10 + 16 + 26);
  assert.ok(!('gone' in G.save.ults.chain)); assert.equal(G.save.ultV, 9);
  const { G: G2 } = load({ [KEY]: store[KEY] });
  assert.equal(G2.save.chips, 52, 'no second refund');
  // ultV 6: Shockwave Stun (removed in 1.39) is refunded at its old price
  const { G: G3 } = load({ [KEY]: JSON.stringify({ v: 1, ultV: 6, chips: 0, ults: { shock: { stun: 3 } } }) });
  let want = 0; for (let i = 0; i < 3; i++) want += Math.ceil(200 * (1 + Math.floor(i * 100 / 12) / 5) ** 1.5 * Math.sqrt(100 / 12) * G3.UK.shock.cost);
  assert.equal(G3.save.chips, want); assert.ok(!('stun' in G3.save.ults.shock)); assert.equal(G3.save.ultV, 9);
});

test('offline earnings pay each currency for the time away, and nothing for short breaks (issue #36)', () => {
  const { G } = load();
  const s = G.save;
  Object.assign(s, { bestCph: 3600, bestSph: 360, bestChph: 36, coins: 0, shards: 0, chips: 0 });
  const mult = Math.max(...G.speeds()) * G.CFG.offlineEff;
  close(G.offlineRate(), 3600 * mult, 'coin rate'); close(G.offlineShardRate(), 360 * mult, 'shard rate'); close(G.offlineChipRate(), 36 * mult, 'chip rate');
  s.lastSeen = Date.now() - 2 * 3600e3; // two hours away
  G.offline();
  close(s.coins, 2 * 3600 * mult, 'coins'); close(s.shards, 2 * 360 * mult, 'shards'); close(s.chips, 2 * 36 * mult, 'chips');
  close(s.stats.offCoins, s.coins, 'offCoins'); close(s.stats.offShards, s.shards, 'offShards'); close(s.stats.offChips, s.chips, 'offChips');
  const c = s.coins;
  s.lastSeen = Date.now() - (G.CFG.offlineMinAway - 5) * 1e3; // under the minimum
  G.offline();
  assert.equal(s.coins, c);
});

test('ending a run pays its rewards into the save, stats, records and history (issue #37)', () => {
  const { G } = load();
  const s = G.save; s.tierMax = 2;
  s.ws = { damage: 20, health: 20, regen: 20, aspd: 20 }; // enough to survive tier 2 for the whole 150 s (a fresh spire dies before a kill)
  const c0 = s.coins, sh0 = s.shards, st0 = { coins: s.stats.coins, shards: s.stats.shards }, h0 = s.hist.length;
  G.newRun(2);
  for (let i = 0; i < 60 * 150 && !G.run.over; i++) G.update(G.CFG.step);
  const R = G.run;
  if (!R.over) G.gameOver(true);
  assert.ok(R.kills > 0 && R.coins > 0 && R.shards > 0, 'the run earned something');
  close(R.shards, G.runShards(R), 'shards formula');
  close(s.shards - sh0, R.shards, 'shards to the save'); close(s.stats.shards - st0.shards, R.shards, 'shards to stats');
  close(s.coins - c0, R.coins + (R.msCoins || 0), 'coins to the save'); close(s.stats.coins - st0.coins, R.coins + (R.msCoins || 0), 'coins to stats');
  assert.equal(s.best[2], R.wave); assert.equal(s.stats.tiers[2].runs, 1); close(s.stats.tiers[2].coins, R.coins, 'tier coins');
  assert.equal(s.hist.length, h0 + 1);
  const h = s.hist[0]; assert.equal(h.t, 2); assert.equal(h.w, R.wave); assert.equal(h.c, R.coins); assert.equal(h.s, R.shards); assert.equal(h.k, R.kills);
  if (R.time >= G.CFG.offlineMinRun) close(s.bestCph, R.cph, 'best coins/hour');
});

test("run history tags a run that beat the tier's best wave, and only that run (issue #38)", () => {
  const { G } = load();
  const s = G.save; s.tierMax = 2; s.ws = { damage: 20, health: 20, regen: 20, aspd: 20 };
  const play = () => { G.newRun(2); for (let i = 0; i < 60 * 40; i++) G.update(G.CFG.step); G.gameOver(true); return G.run };
  const first = play();
  assert.ok(first.wave > 1); assert.equal(s.hist[0].best, true, 'first run on the tier is a new best');
  s.best[2] = first.wave + 100; // pretend an earlier run went further
  play();
  assert.equal(s.hist[0].best, false, 'a shorter run is not tagged');
});

test('converting an old Frost radius keeps the radius and pays no chips (issue #39)', () => {
  // a pre-1.70 save: radius 14 of the old 14-level track, doubled to 28 by the 1.70 step, then converted by the 1.76 step
  const { G } = load({ [KEY]: JSON.stringify({ v: 1, ultV: 7, chips: 1000, ults: { frost: { radius: 14 } } }) });
  assert.equal(G.save.chips, 1000);
  assert.equal(G.save.refund, undefined);
  const t = G.UK.frost.t.find(x => x.k === 'radius');
  assert.equal(t.base + t.step * G.save.ults.frost.radius, t.old.end, 'the full old radius (600 m) is kept');
  assert.equal(G.save.ultV, 9);
});

test('an Ultimate respec gives back only the chips paid for it (issue #41)', () => {
  // converted levels from an old save cost nothing to refund
  const { G } = load({ [KEY]: JSON.stringify({ v: 1, ultV: 7, chips: 1000, ults: { frost: { slow: 13, rate: 14, brittle: 18 } } }) });
  assert.equal(G.respecValue('ult:frost').v, 0);
  // levels bought now are tracked and refunded exactly once
  G.save.ultPaid.frost = 5000;
  assert.equal(G.respecValue('ult:frost').v, 5000);
  G.respec('ult:frost');
  assert.equal(G.save.chips, 6000); assert.deepEqual(plain(G.save.ults.frost), {}); assert.equal(G.save.ultPaid.frost, 0);
  assert.equal(G.respecValue('ult:frost').v, 0);
});

test('Plating divides every hit on the spire, after Defense (issue #40)', () => {
  const { G } = load();
  G.save.ws = { plating: 10, health: 40 };
  G.newRun(1);
  const R = G.run, p = G.ST.find(s => s.k === 'plating').wm ** 10;
  assert.ok(p > 1 && Math.abs(R.s.plating - p) < 1e-9);
  R.s.defense = 0.5; const hp0 = R.hp; R.bar = 0;
  G.hitTower(100, null, 'melee', 'basic');
  assert.ok(Math.abs((hp0 - R.hp) - 100 * 0.5 / p) < 1e-9);
});

test('enemy attack grows ×tierAtk per tier up to the pivot, then the gentler tierAtkLate, apart from health (issues #40, #44)', () => {
  const { G } = load();
  const C = G.CFG, step = t => C.tier(t + 1).dmg / C.tier(t).dmg, near = (a, b) => Math.abs(a / b - 1) < 1e-9;
  assert.equal(C.tier(1).dmg, 1);
  for (let t = 1; t <= C.atkPivot; t++) assert.ok(near(step(t), C.tierAtk), `tier ${t}→${t + 1}`);
  for (let t = C.atkPivot + 1; t < 30; t++) assert.ok(near(step(t), C.tierAtkLate), `tier ${t}→${t + 1}`);
  assert.ok(C.tierAtkLate < C.tierAtk);
  // tougher tiers must not also hit harder: changing the health step leaves attack alone
  const before = C.tier(12).dmg; C.tierHp *= 2;
  assert.equal(C.tier(12).dmg, before);
});

test('Bastion blocks a share of each hit and slows attack speed (issue #40)', () => {
  const { G } = load();
  G.save.ws = { health: 40 };
  G.newRun(1);
  const aspd0 = G.run.s.aspd;
  G.save.cards.bastion = 5; G.save.cardEq = ['bastion']; G.recalc();
  const R = G.run, [g, s] = G.CK.bastion.v[4];
  assert.ok(Math.abs(R.fx.guard - (1 - g)) < 1e-12);
  assert.ok(Math.abs(R.s.aspd - aspd0 * (1 - s)) < 1e-9);
  const hp0 = R.hp; R.bar = 0;
  G.hitTower(100, null, 'melee', 'basic');
  assert.ok(Math.abs((hp0 - R.hp) - 100 * (1 - R.s.defense) * (1 - g)) < 1e-9);
});
