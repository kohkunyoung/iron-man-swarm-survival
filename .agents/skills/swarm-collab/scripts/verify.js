#!/usr/bin/env node
/**
 * IRON MAN: SWARM SURVIVAL — Antigravity <-> Codex(GPT) Shared Contract Verifier
 * Zero external dependencies. Run via: node .agents/skills/swarm-collab/scripts/verify.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../../../..');
const SCRIPTS = [
  'js/data.js', 'js/progression.js', 'js/icons.js', 'js/arsenal.js', 'js/cards.js', 'js/tactics.js',
  'js/samples.js', 'js/audio.js', 'js/abilities.js', 'js/stages.js', 'js/effects.js', 'js/renderer.js', 'js/game.js'
];
const failures = [];

function assert(cond, msg) {
  if (!cond) failures.push(msg);
}

// 1. JS Syntax Check
const sources = {};
for (const rel of SCRIPTS) {
  const full = path.join(ROOT, rel);
  assert(fs.existsSync(full), 'Missing required script: ' + rel);
  if (fs.existsSync(full)) {
    const code = fs.readFileSync(full, 'utf8');
    sources[rel] = code;
    try {
      new vm.Script(code, { filename: rel });
    } catch (err) {
      failures.push('Syntax error in ' + rel + ': ' + err.message);
    }
  }
}

// 2. index.html Zero-Build / Load Order / Duplicate ID Check
const htmlPath = path.join(ROOT, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');

assert(!/type\s*=\s*["']module["']/i.test(html), 'index.html must not use type="module" (breaks file:// execution)');
assert(!/<(?:script|link|img|audio)\b[^>]*(?:src|href)\s*=\s*["']https?:\/\//i.test(html), 'index.html must not depend on external http(s) assets/CDNs');

let lastPos = -1;
for (const rel of SCRIPTS) {
  const pos = html.indexOf('src="' + rel + '"');
  assert(pos > lastPos, 'Script load order broken in index.html for ' + rel);
  lastPos = pos;
}

const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const dupIds = [...new Set(htmlIds.filter((id, idx) => htmlIds.indexOf(id) !== idx))];
assert(dupIds.length === 0, 'Duplicate DOM IDs in index.html: ' + dupIds.join(', '));

// 3. DOM ID 1:1 Contract with cacheDomElements() in js/game.js
const gameCode = sources['js/game.js'] || '';
const cacheStart = gameCode.indexOf('function cacheDomElements');
const cacheEnd = gameCode.indexOf('for (var k in ids)', cacheStart);
assert(cacheStart >= 0 && cacheEnd > cacheStart, 'Could not locate cacheDomElements() ids map in js/game.js');

let mappedIds = [];
if (cacheStart >= 0 && cacheEnd > cacheStart) {
  const block = gameCode.slice(cacheStart, cacheEnd);
  mappedIds = [...block.matchAll(/:\s*['"]([^'"]+)['"]/g)].map(m => m[1]);
  const htmlIdSet = new Set(htmlIds);
  const missingDomIds = mappedIds.filter(id => !htmlIdSet.has(id));
  assert(missingDomIds.length === 0, 'DOM IDs used in cacheDomElements() but missing from index.html: ' + missingDomIds.join(', '));
}

// 4. Headless Boot, Data Schema Check & Multi-Suit Combat Smoke Test
if (failures.length === 0) {
  function makeClassList(initial) {
    const set = new Set(initial || []);
    return {
      add: (...c) => c.forEach(x => set.add(x)),
      remove: (...c) => c.forEach(x => set.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (set.has(c)) { set.delete(c); return false; }
          set.add(c); return true;
        }
        if (force) set.add(c); else set.delete(c);
        return !!force;
      },
      contains: c => set.has(c)
    };
  }

  function makeMockCtx() {
    const store = { canvas: null };
    const grad = { addColorStop() {} };
    return new Proxy(store, {
      get(t, p) {
        if (p in t) return t[p];
        if (p === 'measureText') return () => ({ width: 12 });
        if (p === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
        return () => grad;
      },
      set(t, p, v) { t[p] = v; return true; }
    });
  }

  function makeElement(id) {
    const listeners = {};
    const children = [];
    const attrs = {};
    const childStub = {
      width: 180,
      height: 180,
      textContent: '',
      style: { setProperty() {} },
      getContext: () => makeMockCtx()
    };
    const el = {
      id: id || '',
      width: 390,
      height: 844,
      innerHTML: '',
      textContent: '',
      disabled: false,
      dataset: {},
      children,
      style: { setProperty() {} },
      classList: makeClassList(),
      firstChild: childStub,
      firstElementChild: childStub,
      lastElementChild: childStub,
      parentElement: {
        style: { setProperty() {} },
        classList: makeClassList(),
        setAttribute() {},
        getAttribute: () => null,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 })
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
      getContext: () => makeMockCtx(),
      addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener() {},
      click: () => (listeners.click || []).forEach(fn => fn({ currentTarget: el, target: el, preventDefault() {}, stopPropagation() {}, detail: 1 })),
      appendChild: c => { children.push(c); return c; },
      contains: () => true,
      setAttribute: (k, v) => { attrs[k] = String(v); },
      getAttribute: k => (k in attrs ? attrs[k] : null),
      closest: () => null,
      setPointerCapture() {},
      releasePointerCapture() {},
      querySelector: () => makeElement(''),
      querySelectorAll: () => children
    };
    return el;
  }

  const elements = {};
  for (const id of htmlIds) elements[id] = makeElement(id);

  const storage = {};
  let rafCb = null;
  let nowMs = 1000;

  const sandbox = {
    console, Math, Number, String, Boolean, Object, Array, JSON, Infinity, NaN, isNaN, parseFloat, parseInt,
    Float64Array, Float32Array, Uint8ClampedArray, Uint16Array, Int32Array, Set, Map, Date, Error, RegExp, Proxy,
    performance: { now: () => nowMs },
    localStorage: {
      getItem: k => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: k => { delete storage[k]; }
    },
    document: {
      readyState: 'complete',
      hidden: false,
      documentElement: makeElement('html'),
      body: makeElement('body'),
      getElementById: id => elements[id] || null,
      elementFromPoint: () => makeElement(''),
      querySelector: () => makeElement(''),
      querySelectorAll: () => [],
      createElement: () => makeElement(''),
      createElementNS: () => makeElement(''),
      addEventListener() {}
    }
  };
  sandbox.window = sandbox;
  sandbox.innerWidth = 390;
  sandbox.innerHeight = 844;
  sandbox.devicePixelRatio = 2;
  sandbox.addEventListener = () => {};
  sandbox.requestAnimationFrame = cb => { rafCb = cb; return 1; };
  sandbox.setInterval = () => 0;
  sandbox.clearInterval = () => {};
  sandbox.setTimeout = () => 0;
  sandbox.clearTimeout = () => {};
  sandbox.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
  sandbox.getComputedStyle = () => ({ getPropertyValue: () => '0px' });
  sandbox.Path2D = function Path2D() { return new Proxy({}, { get: () => () => {} }); };

  vm.createContext(sandbox);
  try {
    for (const rel of SCRIPTS) {
      // The game reads storage once at boot. Unlock the roster before loading game.js.
      if (rel === 'js/game.js') {
        const data = sandbox.IronGame.Data;
        storage[data.CONFIG.saveKey] = JSON.stringify({ unlockedSuits: Object.keys(data.SUITS) });
        elements['shop-modal'].classList.add('hidden');
      }
      vm.runInContext(sources[rel], sandbox, { filename: rel });
    }
  } catch (err) {
    failures.push('Runtime initialization error: ' + err.stack);
  }

  const IG = sandbox.IronGame || {};
  assert(IG.Data && IG.Audio && IG.Renderer && IG.Game, 'window.IronGame.{Data,Audio,Renderer,Game} must all be defined');

  if (IG.Data && IG.Game && failures.length === 0) {
    const D = IG.Data;
    assert(D.CONFIG && D.CONFIG.saveKey === 'ironman_swarm_save_v1', 'Data.CONFIG.saveKey must remain ironman_swarm_save_v1');

    for (const [sid, s] of Object.entries(D.SUITS || {})) {
      assert(!!D.WEAPONS[s.weapon], 'SUITS.' + sid + '.weapon references unknown weapon: ' + s.weapon);
    }
    for (const [wid, w] of Object.entries(D.WEAPONS || {})) {
      assert(!!D.EVOLUTIONS[w.evolveId], 'WEAPONS.' + wid + '.evolveId references unknown evolution: ' + w.evolveId);
      assert(!!D.MODULES[w.evolveModule], 'WEAPONS.' + wid + '.evolveModule references unknown module: ' + w.evolveModule);
    }
    for (const [bid, b] of Object.entries(D.BOSSES || {})) {
      if ((b.layers || 1) > 1) {
        assert(Array.isArray(b.layerNames) && b.layerNames.length >= b.layers, 'BOSSES.' + bid + ' missing layerNames for ' + b.layers + ' layers');
        assert(Array.isArray(b.patternsByLayer) && b.patternsByLayer.length >= b.layers, 'BOSSES.' + bid + ' missing patternsByLayer for ' + b.layers + ' layers');
      }
    }
    for (const wv of (D.WAVES || [])) {
      for (const ek of Object.keys(wv.weights || {})) {
        assert(!!D.ENEMIES[ek], 'WAVES weight references unknown enemy: ' + ek);
      }
    }
    for (const ev of (D.EVENTS || [])) {
      if (ev.type === 'boss') assert(!!D.BOSSES[ev.bossId], 'EVENTS.' + ev.id + ' references unknown boss: ' + ev.bossId);
      if (ev.type === 'rush') assert(!!D.ENEMIES[ev.ringEnemy], 'EVENTS.' + ev.id + ' references unknown enemy: ' + ev.ringEnemy);
    }

    // Smoke-run lobby + 15 frames of combat per suit
    try {
      nowMs += 16;
      if (rafCb) rafCb(nowMs);
      const suitKeys = Object.keys(D.SUITS);
      for (const [i, sid] of suitKeys.entries()) {
        elements['suit-index'].children[i].click();
        elements['btn-start-game'].click();
        const state = IG.Game.getState();
        assert(state.mode === 'playing' && state.suit.id === sid, 'Could not launch suit: ' + sid);
        for (let f = 0; f < 15; f++) {
          nowMs += 33;
          rafCb(nowMs);
        }
        assert(state.time > 0 && state.weapons[0].id === D.SUITS[sid].weapon, 'Combat smoke failed for ' + sid);
        elements['btn-pause'].click();
        elements['btn-pause-lobby'].click();
      }
    } catch (err) {
      failures.push('Headless gameplay smoke test error: ' + err.stack);
    }
  }
}

if (failures.length > 0) {
  console.error('COLLAB_VERIFY_FAILED (' + failures.length + ' issue(s)):');
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}

console.log('COLLAB_VERIFY_OK', JSON.stringify({
  scripts: SCRIPTS.length,
  htmlDomIds: htmlIds.length,
  boundDomIds: mappedIds.length
}));
process.exit(0);
