// Headless Spire for tests: loads the real game scripts into a Node vm with a do-nothing DOM and an in-memory
// localStorage, then returns the game's globals. Each load() is a fresh game, so tests don't share state.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.resolve(__dirname, '..');

// any DOM access returns this stub: every property, call and construction gives back a stub again
function stub() {
  const f = function () { return P };
  const P = new Proxy(f, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'length') return 0;
      if (k === 'then') return undefined;
      if (k === 'children' || k === 'childNodes') return [];
      if (k === 'style' || k === 'dataset' || k === 'classList') return P;
      if (k === 'width' || k === 'height' || k === 'clientWidth' || k === 'clientHeight' || k === 'scrollTop') return 800;
      if (k === 'textContent' || k === 'innerHTML' || k === 'value') return '';
      return P;
    },
    set() { return true }, apply() { return P }, construct() { return P },
  });
  return P;
}

// store: initial localStorage contents (e.g. a saved game under 'spire-save-v1')
function load(store = {}) {
  const noop = () => {};
  const ctx = {
    console, Math, JSON, Date, Object, Array, Set, Map, Number, String, Boolean, Symbol, Proxy, Error, Infinity, NaN,
    isFinite, parseInt, parseFloat, Float32Array, Float64Array, Int32Array, Uint8Array, Uint16Array, Int16Array, Uint32Array, Promise,
    escape, unescape, encodeURIComponent, decodeURIComponent, btoa, atob,
    document: new Proxy({}, { get(t, k) {
      if (k === 'hidden') return false;
      if (k === 'getElementById' || k === 'querySelector' || k === 'createElement') return () => stub();
      if (k === 'querySelectorAll') return () => [];
      if (k === 'addEventListener') return noop;
      return stub();
    } }),
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v) }, removeItem: k => { delete store[k] } },
    sessionStorage: { getItem: () => null, setItem: noop },
    performance: { now: () => Number(process.hrtime.bigint() / 1000n) / 1000 },
    requestAnimationFrame: () => 0, setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
    addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }),
    getComputedStyle: () => new Proxy({}, { get: () => () => '#888' }), navigator: { userAgent: 'node' },
    location: { href: '', search: '', reload: noop }, fetch: () => new Promise(noop), Worker: function () { return {} },
    URL: { createObjectURL: () => '' }, Blob: function () {}, Image: function () { return stub() }, devicePixelRatio: 1,
    innerWidth: 800, innerHeight: 600, history: { replaceState: noop }, screen: { width: 800, height: 600 },
    MutationObserver: function () { return { observe: noop, disconnect: noop } },
    ResizeObserver: function () { return { observe: noop, disconnect: noop } },
  };
  ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
  const files = ['config', 'util', 'save', 'sim', 'render', 'ui', 'loadout', 'ults'];
  let src = files.map(f => fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8')).join('\n;\n');
  // top-level const/let bindings aren't properties of the global object, so expose the ones tests need
  src += `\n;globalThis.G={get run(){return run},set run(v){run=v},get save(){return save},set save(v){save=v},get tabStale(){return tabStale},
    enemies,CFG,ST,SK,ET,UK,TAB_KEY,TAB_ID,fresh,freshStats,migrate,fromSaved,migrateUlts,persist,replaceSave,newRun,gameOver,update,spawn,
    upCost,fmt,wsValue,usePreset,respec,respecValue,runDetailHtml,histRow,esc,LK,MOD,WS_GONE,LAB_GONE,offline,offlineRate,
    offlineShardRate,offlineChipRate,speeds,runShards,hitTower,recalc,CK};`;
  vm.runInContext(src, ctx, { filename: 'spire.js' });
  return { G: ctx.G, store };
}

module.exports = { load };
