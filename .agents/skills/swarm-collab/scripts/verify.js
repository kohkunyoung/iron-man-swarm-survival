#!/usr/bin/env node
/**
 * ROSTER RIFT — Antigravity <-> Codex(GPT) Shared Contract Verifier
 * Zero external dependencies. Run via: node .agents/skills/swarm-collab/scripts/verify.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {createHash} = require('node:crypto');

const ROOT = path.resolve(__dirname, '../../../..');
const SCRIPTS = [
  'js/data.js', 'js/fleet.js', 'js/atlas.js', 'js/progression.js', 'js/samples.js', 'js/anthem.js',
  'js/synthesis.js', 'js/audio.js', 'js/director.js', 'js/radar.js', 'js/tactics.js', 'js/arsenal.js', 'js/roster.js',
  'js/abilities.js', 'js/operations.js', 'js/onslaught.js', 'js/formations.js', 'js/orbital.js', 'js/flights.js', 'js/interceptors.js', 'js/trident-combat.js',
  'js/k3.js', 'js/pursuit.js', 'js/dragon.js', 'js/combat.js', 'js/stages.js', 'js/ordnance.js', 'js/entrance.js', 'js/us-scenes.js', 'js/light.js', 'js/world-art.js',
  'js/roster-art.js', 'js/horizon.js', 'js/orbital-art.js', 'js/trident.js', 'js/renderer.js', 'js/portable.js',
  'js/game.js',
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

// Combat warnings are drawn directly to canvas, outside the DOM. Check
// runtime sources too, including fallback strings on rarely used paths.
assert(/<html\s+lang="en-US"/.test(html),'The game locale must be en-US');
for(const [name,body] of Object.entries({...sources,'index.html':html,
    'style.css':fs.readFileSync(path.join(ROOT,'style.css'),'utf8')})) {
  const code=body.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'');
  const match=/\p{Script=Hangul}+/u.exec(code);
  assert(!match,'Untranslated game text in '+name+': '+match?.[0]);
}

const version=html.match(/<meta name="roster-version" content="(\d+\.\d+\.\d+)"/)?.[1];
assert(version && sources['js/data.js'].includes("version: '"+version+"'"),'Release marker does not match Data.META.version');
for (const css of ['style.css','fonts/arcade.css']) {
  assert(html.includes('href="'+css+'?v='+version+'"') && fs.existsSync(path.join(ROOT,css)),'Unversioned stylesheet '+css);
}
const tags = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1].split('?')[0]);
assert(tags.join() === SCRIPTS.join(), 'Unexpected scripts or load order');
assert(!/url\(\s*['"]?https?:/.test(fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8')), 'Remote CSS asset');
let lastPos = -1;
for (const rel of SCRIPTS) {
  const pos = html.indexOf('src="' + rel + '?v='+version+'"');
  assert(pos > lastPos, 'Script load order broken in index.html for ' + rel);
  lastPos = pos;
}

// An old digest would leave all previously downloaded clients on the last release.
const release=JSON.parse(fs.readFileSync(path.join(ROOT,'release.json'),'utf8'));
const baseline=JSON.parse(html.match(/<script type="application\/json" data-rr-base>(.*?)<\/script>/)[1]);
const shipped=['index.html','style.css','fonts/arcade.css',...SCRIPTS,
  ...[...sources['js/stages.js'].matchAll(/'(art\/[^']+?\.webp)'/g)].map(m=>m[1])];
assert(release.version===version && Object.keys(release.files).length===shipped.length,
  'Stale portable manifest. Run python3 tools/release.py');
for (const name of shipped) {
  const hash=createHash('sha256').update(fs.readFileSync(path.join(ROOT,name))).digest('hex');
  assert(hash===release.files[name] && (name==='index.html' || baseline[name]===hash),
    'Portable file mismatch '+name+'. Run python3 tools/release.py');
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
  assert(mappedIds.length === new Set(mappedIds).size, 'Duplicate DOM mapping');
  for (const id of htmlIds) assert(mappedIds.includes(id), 'Unbound DOM ID ' + id);
  const missingDomIds = mappedIds.filter(id => !htmlIdSet.has(id));
  assert(missingDomIds.length === 0, 'DOM IDs used in cacheDomElements() but missing from index.html: ' + missingDomIds.join(', '));
}

async function verifyRuntime() {
// 4. Headless Boot, Data Schema Check & Endless / Drill Combat Smoke Test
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
        if (force) set.add(c); else set.delete(x => set.delete(x));
        if (!force) set.delete(c);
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
      style: { setProperty() {}, getPropertyValue(){return "";} }, parentElement:{},append(){},replaceChildren(){},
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
      style: { setProperty() {}, getPropertyValue(){return "";} }, parentElement:{},append(){},replaceChildren(){},
      classList: makeClassList(),
      firstChild: childStub,
      firstElementChild: childStub,
      lastElementChild: childStub,
      parentElement: {
        style: { setProperty() {}, getPropertyValue(){return "";} }, parentElement:{},append(){},replaceChildren(){},
        classList: makeClassList(),
        setAttribute() {},
        getAttribute: () => null,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 })
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }),
      getContext: () => makeMockCtx(),
      addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
      removeEventListener() {}, focus() {},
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
    AbortController, console, Math, Number, String, Boolean, Object, Array, JSON, Infinity, NaN, isNaN, parseFloat, parseInt,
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
      createElement: tag => tag==='img'
        ? Object.assign(makeElement(''),{complete:true,naturalWidth:390,naturalHeight:844,decode:async()=>{}})
        : makeElement(''),
      createElementNS: () => makeElement(''),
      addEventListener() {}
    }
  };
  sandbox.window = sandbox;
  sandbox.innerWidth = 390;
  sandbox.innerHeight = 844;
  sandbox.devicePixelRatio = 2;
  sandbox.addEventListener = () => {};
  sandbox.requestAnimationFrame = cb => { if (cb.name==='mainLoop') rafCb=cb; else setImmediate(()=>cb(nowMs)); return 1; };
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
      if (rel === 'js/game.js') {
        const data = sandbox.IronGame.Data;
        storage[data.CONFIG.saveKey] = JSON.stringify({ unlockedSuits: Object.keys(data.SUITS) });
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
    assert(!('SHOP_UPGRADES' in D), 'SHOP_UPGRADES must be removed in pure-skill mode');
    assert(Object.keys(D.SUITS).join(',')==='kizaru,gojo,shanks,shinchan,doraemon', 'Missing pilots or unstable order');
    for (const suit of Object.values(D.SUITS)) {
      assert(suit.shot && suit.maxPower===(suit.id==='kizaru'?10:6) && D.PWR.every((p,i,a)=>!i || p>a[i-1]) && D.PWR.length===9 && D.GUIDED===12 && suit.skills.length===D.actions(suit).length && IG.Audio[suit.sound], 'Invalid weapon set ' + suit.id);
    }
    assert(D.SKILLS.map(k=>k.label).join('/')==='Q/W/E/Ult', 'Expected Q/W/E/Ult actions');
    assert(Object.keys(D.ITEMS).join(',')==='P,SP', 'Only P and SP may drop');
    assert(D.SKILLS.map(x=>x.id).join(',')==='strike,support,mirror,ultimate', 'Expected four light techniques');
    for (const id of ['P','SP']) {
      const item = D.ITEMS[id];
      assert(item && item.color && item.name, 'Missing capsule ' + id);
    }
    assert(D.actions(D.SUITS.gojo).map(k=>k.key+k.cost).join('/')==='Q10/W20/E30/R40', 'Expected four Gojo techniques');

    const assets=IG.Stages.paths;
    const roster=Object.values(D.BOSSES);
    const route=IG.Director.rounds;
    assert(route.length>=16 && new Set(route.map(r=>r.id)).size===route.length,'Missing or duplicated bosses');
    assert(roster.length>=352 && D.FLEETS.length===43, 'Reserve profiles changed');
    assert(new Set(roster.map(b=>b.hull)).size===roster.length,'Dedicated hulls required');
    for(const b of roster){
      assert(b.name && b.arms && D.HULLS[b.hull] && (IG.Atlas[b.hull]||assets[b.hull]),'Missing hull or profile '+b.id);
      const moves=IG.Combat.patterns(b);
      assert(moves.length>=(b.mid?3:6) && moves.every(key=>key && D.attackName(b,key)) && new Set(moves).size===moves.length,'Attack deck '+b.id);
    }
    for(const [key,entry] of Object.entries(IG.Atlas)){
      assert(assets['sheet_'+entry.sheet] && entry.rect.length===4 && entry.rect[2]>0 && entry.rect[3]>0,'Invalid atlas entry '+key);
      assert(entry.mask.length===32 && entry.mask.some(Boolean),'Invalid hit mask '+key);
    }
    assert(!IG.Earth && !IG.Campaign && !IG.Crisis && !IG.Passage && !IG.Globe,'Retired scenes loaded');
    assert(IG.Game.safeLobby(),'No safe lobby for updates');
    for(const [i,r] of route.entries()){
      assert(D.BOSSES[r.id]?.branch===r.zone && r.span>=6 && r.hp>0,'Invalid schedule '+r.id);
      const s=IG.Combat.start(IG.Progression.load({}),{practice:i,seed:4});
      assert(s.practice && s.waveSeed===r.id,'Drill mismatch '+r.id);
      if(r.id==='trident'){
        assert(s.boss?.trio && s.boss.parts.length===3,'Missing interceptor phase');
        IG.Combat.advance(s,1.7);
        assert(!IG.Tactics.live(s).length,"Stealth targets exposed before scan");
        for(let i=1;i<=3;i++){
          assert(IG.Radar.scan(s) && IG.Tactics.live(s).length===i,"Radar echo "+i);
          IG.Combat.advance(s,.44);
        }
        for(const jet of s.boss.parts)IG.Tactics.hit(s,jet,jet.max);
        IG.Combat.advance(s,1.05);
        assert(s.phase==='approach' && s.arrival?.donors.length===3 && !s.cleared,'Cannot assemble Trident');
      }
      IG.Combat.advance(s,(s.arrival.duration+(s.phase==='flyby'?D.FLYBY_DURATION:0))/s.entryRate+.1);
      assert(s.boss?.def.id===r.id && s.boss.parts.every(p=>p.ports.every(o=>Number.isFinite(o.x+o.y))),'Cannot engage '+r.id);
    }
    await elements.launch.onclick();
    const s=IG.Game.getState();
    assert(s.phase==='wave' && s.mode==='playing' && s.lives===3,'Cannot start ranked play');
    // A randomized first squad can be destroyed before frame 105.
    let sawContact=false;
    for(let i=0;i<105;i++){
      rafCb(nowMs+=1000/60);
      if(s.enemies.length && s.shots.length)sawContact=true;
    }
    assert(sawContact && (s.enemies.length || s.kills) && elements.score.textContent===String(s.score).padStart(8,'0'),'First wave or score unavailable');
    elements.pause.onclick();
    assert(s.mode==='paused','Pause failed');
    elements.resume.onclick();
    assert(s.mode==='playing','Resume failed');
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
}
verifyRuntime().catch(err=>{console.error(err);process.exit(1);});
