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
  'js/data.js', 'js/missions.js', 'js/atlas.js', 'js/progression.js', 'js/samples.js', 'js/anthem.js', 'js/synthesis.js', 'js/audio.js', 'js/tactics.js',
  'js/arsenal.js', 'js/roster.js', 'js/abilities.js', 'js/operations.js', 'js/onslaught.js', 'js/formations.js', 'js/passage.js', 'js/orbital.js', 'js/crisis.js', 'js/campaign.js', 'js/stages.js', 'js/entrance.js', 'js/us-scenes.js', 'js/light.js', 'js/world-art.js', 'js/roster-art.js', 'js/horizon.js', 'js/orbital-art.js', 'js/trident.js', 'js/renderer.js', 'js/selection.js', 'js/globe.js', 'js/portable.js', 'js/earth-story.js', 'js/earth-reel.js', 'js/earth-sound.js', 'js/earth-flight.js', 'js/earth-art.js', 'js/earth-scenes.js', 'js/earth.js', 'js/game.js'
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
// 4. Headless Boot, Data Schema Check & Multi-Suit / Stage-Select Combat Smoke Test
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
        elements['country-modal'].hidden = elements['review-modal'].hidden = true;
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
      assert(suit.shot && suit.maxPower===(suit.id==='kizaru'?10:6) && D.ARMOR_POWER===6 && D.PWR.length===9 && D.GUIDED===12 && suit.skills.length===D.actions(suit).length && IG.Audio[suit.sound], 'Invalid weapon set ' + suit.id);
    }
    assert(D.SKILLS.map(k=>k.label).join('/')==='Q/W/E/Ult', 'Expected Q/W/E/Ult actions');
    assert(Object.keys(D.ITEMS).join(',')==='P,SP', 'Only P and SP may drop');
    assert(D.SKILLS.map(x=>x.id).join(',')==='strike,support,mirror,ultimate', 'Expected four light techniques');
    for (const id of ['P','SP']) {
      const item = D.ITEMS[id];
      assert(item && item.color && item.name, 'Missing capsule ' + id);
    }
    assert(D.actions(D.SUITS.gojo).map(k=>k.key+k.cost).join('/')==='Q10/W20/E30/R40', 'Expected four Gojo techniques');
    const route = D.CHAPTERS.flatMap(ch=>ch.bosses);
    const all = D.CHAPTERS.flatMap(ch=>ch.sectors.flatMap(sec=>D.encounters(sec)));
    const assets=IG.Stages.paths;
    const codes='KOR USA JPN CHN RUS EUR ISR IND GBR TUR AUS SWE BRA FRA DEU ITA ESP NLD NOR FIN POL UKR CZE SRB CHE AUT ROU SVK BEL DNK GRC PAK TWN IRN SGP IDN ARE PRK ZAF EGY CAN ARG CHL';
    assert(D.CHAPTERS.map(ch=>ch.code).join(' ')===codes,'Mission order changed, check saved indices');
    assert(D.CHAPTERS.every(ch=>IG.Globe.sites[ch.code]?.length===2),'Incomplete mission location data');
    assert(D.CHAPTERS.length===43 && all.length===354 && new Set(all).size===354 && Object.keys(D.BOSSES).length===354,'Incomplete campaign');
    assert(new Set(all.map(id=>D.BOSSES[id].hull)).size===all.length,'Each encounter requires dedicated hull art');
    assert(D.BOSS_SCALE>=10 && D.SPEEDS.includes(2) && D.REVIEW_SPEEDS.includes(4),'Missing pace or durability settings');
    const art=['usa_rage','usa_wear','tricks','rush','orbit',...Object.values(D.SUITS).filter(s=>s.tech).flatMap(s=>[s.id+'Action',s.id+'Reaction']),'runway','flags','blast','foam',...Object.keys(D.SUITS).flatMap(id=>[id+'Flight',id+'Portrait'])];
    const charts=new Set();
    for (const ch of D.CHAPTERS) {
      assert(Number.isInteger(ch.stars*2) && ch.stars>=1 && ch.stars<=5, 'Invalid star rating '+ch.code);
      assert(ch.country && ch.region && ch.units && ch.bosses.length===4, 'Incomplete chapter metadata '+ch.code);
      assert(ch.sectors.map(v=>v.title).join('/')==='ARMY/NAVY/AIR FORCE/FINAL','Sector order '+ch.code);
      if (ch.code!=='USA') art.push('chart_'+ch.art);
      for (const [i,sec] of ch.sectors.entries()) {
        assert(sec.name && sec.boss===ch.bosses[i] && sec.midAt<sec.duration && sec.midIntro>2,'Sector '+ch.code+' '+i);
        assert(sec.escorts.length>=3 && sec.escorts.every(h=>IG.Atlas[h]),'Invalid escort '+ch.code+' '+i);
        assert([sec.before,sec.after].every(arr=>arr.some(k=>D.medium(D.HULLS[k])==='air')),'Missing flight formation '+sec.art);
        assert(!charts.has(sec.art) && (assets[sec.art] || sec.art===ch.art+'_'+i),'Missing or repeated stage '+sec.art);
        charts.add(sec.art);
        assert(sec.orbital===(ch.code==='USA' && i===3?'usa_x37b':undefined),'Unexpected orbital encounter');
        assert(sec.encore===(ch.code==='USA' && i===3?'usa_af1':undefined),'Unexpected encore');
        for (const id of D.encounters(sec)) {
          const b=D.BOSSES[id];
          assert(b?.name && b.hp>=58000 && (b.country===ch.code || ch.code==='USA' && b.joint) && b.branch===i && b.mid===(id===sec.midboss || !!b.raid),'Invalid boss '+id);
          assert(b.arms && D.HULLS[b.hull] && (IG.Atlas[b.hull] || assets[b.hull]),'Missing hull or profile '+id);
          const moves=IG.Campaign.patterns(b);
          const labels=IG.Campaign.program(b).map(key=>D.attackName(b,key));
          assert(labels.every(Boolean) && new Set(labels).size===labels.length,'Missing or repeated review label '+id);
          assert(moves.length===(b.mid?3:6)+3*Number(b.country==='USA' || !!b.fusion) && moves.every(key=>key && D.attackName(b,key)) && new Set(moves).size===moves.length,'Incomplete attack deck '+id);
        }
      }
    }
    for(const [key,entry] of Object.entries(IG.Atlas)) {
      assert(assets['sheet_'+entry.sheet] && entry.rect.length===4 && entry.rect[2]>0 && entry.rect[3]>0,'Invalid atlas entry '+key);
      assert(entry.mask.length===32 && entry.mask.some(Boolean),'Invalid hit mask '+key);
    }
    const mid = D.CHAPTERS.find(c=>c.code==='USA').sectors[0].midboss;
    assert(mid==='usa_apache' && D.BOSSES[mid]?.pattern==='longbow' && !route.includes(mid), 'Missing separate Army midboss');
    const sub=D.CHAPTERS.find(c=>c.code==='USA').sectors[1].midboss;
    assert(sub==='usa_sub' && D.BOSSES[sub]?.pattern==='virginia' && !route.includes(sub), 'Missing separate Navy midboss');
    art.push('whiteout','pilots','heavyFX','sheet_aces','sorcery');
    art.push('usa_orbitals','usa_x37b','usa_terminator','usa_course','usa_motion','usa_blackbird','usa_nighthawk','usa_hatch','usa_liveries','battery','infinity','flare','sunburst',mid,'techniques','usa_sub','usa_deck','usa_bomb','usa_impact');
    assert(['ARMY','NAVY','AIR FORCE','FINAL','crisis','abyss','title','anthem'].every(key=>IG.Music?.[key]?.length>700000),'Missing long-form music');
    assert(IG.Samples.foley?.length>10000 && Object.keys(IG.Foley).length===18,'Missing impact samples');
    assert(!IG.Audio.speak && !IG.EarthSound.say && !IG.EarthSound.preview &&
      !['finger','blade','yasakani','red','violet','azure','domain','fallCry'].some(k=>IG.Samples[k]),'Unexpected voice clip');
    assert(Object.keys(IG.Reel.files).sort().join(',')==='dawn,effects,lock,pulse,room' &&
      Object.values(IG.EarthStory.lines).every(line=>/[가-힣]/.test(line)),'Expected Korean captions with music and effects only');
    art.push('wreck','badges','flights','elements','combat','usa_reserve','outlet','gojoReaction','kizaruReaction','yasakani','usa_ocean','usa_harbor','usa_air','usa_sky','usa_stryker','usa_bradley',
      'usa_hornet','usa_burke','usa_raptor','usa_valkyrie','usa_cargo');
    assert(assets.usa_units && fs.existsSync(path.join(ROOT,assets.usa_units)), 'Missing US unit atlas');
    assert(IG.Samples.flyby?.length>10000, 'Missing local flyby sound');
    assert(art.concat('title','usa').every(id=>assets[id]),'Missing required WebP entry');
    assert(new Set(Object.values(assets)).size===Object.keys(assets).length,'Expected unique WebP assets');
    for (const key of Object.keys(assets)) {
      const src = assets[key];
      assert(src && src.startsWith('art/') && fs.existsSync(path.join(ROOT,src)), 'Missing local art ' + key);
    }
    // Verify locked selections and the live US sortie, including scripted clicks.
    try {
      nowMs += 16;
      if (rafCb) rafCb(nowMs);
      const suitKeys = Object.keys(D.PILOTS);
      assert(suitKeys.join(',')==='kizaru,gojo,shanks,shinchan,doraemon,akainu,aokiji','Pilot card order');
      assert(elements['suit-index'].children.length===suitKeys.length,'Missing pilot card');
      for (const [i, sid] of suitKeys.entries()) {
        if (sid==='kizaru') continue;
        const card=elements['suit-index'].children[i];
        assert(assets[sid+'Portrait'] && card.innerHTML.includes('SOON'),'Missing locked portrait '+sid);
        card.click();
        elements['btn-start-game'].click();
        elements['btn-review-all'].click();
        assert(IG.Game.getState().mode==='lobby','Locked selection started '+sid);
        elements['btn-pilot-confirm'].click();
        assert(elements['mission-step'].hidden && elements['btn-pilot-confirm'].disabled,'Locked pilot '+sid);
      }
      elements['suit-index'].children[0].click();
      elements['btn-pilot-confirm'].click();
      assert(!elements['stage-index'] && elements['btn-missions'] && !elements['mission-step'].hidden,'Continuous flight briefing');
      assert(D.CHAPTERS[1].sectors.flatMap(D.encounters).length===18,'Incomplete international route');
      elements['btn-start-game'].click();
      const ready=async()=>{
        assert(IG.Game.getState().mode==='loading' && !elements.loading.hidden,'Expected loading gate');
        for(let i=0;i<12 && IG.Game.getState().mode==='loading';i++) await new Promise(resolve=>setImmediate(resolve));
      };
      await ready();
      const state=IG.Game.getState();
      assert(state.mode==='playing' && state.suit.id==='kizaru' && state.map.code==='USA','US launch');
      for (let f=0;f<15;f++) {nowMs+=33;rafCb(nowMs);}
      assert(state.time>0 && state.shots.length && state.lives===3 && state.sp===0 && state.power===1 && state.shots.every(b=>b.vx===0),'Combat smoke');
      elements['btn-pause'].click();
      elements['btn-pause-lobby'].click();
      elements['btn-pilot-confirm'].click();
      elements['btn-review-all'].click();
      await ready();
      const demo=IG.Game.getState();
      assert(demo.pace===2 && elements['btn-review-prev'].disabled,'Review must start at 2x on the first checkpoint');
      elements['btn-review-next'].click();
      elements['btn-review-prev'].click();
      assert(IG.Campaign.section(demo)===0,'Cannot rewind review checkpoint');
      const route=IG.Campaign.reviewRoute(demo.map);
      assert(route.length===32 && route.filter(t=>t.flight).length===5,'Missing playable crossings');
      for (const stop of route.filter(t=>t.flight)) {
        const pos=route.indexOf(stop);
        IG.Campaign.jump(demo,pos);
        IG.Campaign.advance(demo,.46);
        IG.Renderer.renderGame(demo);
        assert(IG.Campaign.section(demo)===pos && demo.passage?.id===stop.flight.id,'Wrong flight '+stop.flight.name);
        IG.Campaign.advance(demo,stop.flight.seconds/2);
        assert(demo.phase==='wave' && !demo.mission && !demo.settlements,'Broken route '+stop.flight.name);
      }
      assert(demo.aloft && !demo.space && route[IG.Campaign.section(demo)].part===2,'Reentry must reach the Atlantic');
      IG.Campaign.jump(demo,route.findIndex(t=>t.flight?.id==='orbit'));
      IG.Campaign.advance(demo,IG.Passage.plans[3].seconds/2+.02);
      assert(demo.space && !demo.aloft && route[IG.Campaign.section(demo)].part===8,'Starship must enter the orbital wave');
      IG.Campaign.advance(demo,1.18);
      assert(demo.hazards.some(h=>h.orbital && h.fired),'Missing relay crosslink');
      IG.Renderer.renderGame(demo);
      IG.Campaign.jump(demo,route.findIndex(t=>t.id==='usa_x37b'));
      IG.Campaign.advance(demo,2.5);
      assert(demo.boss?.def.orbital && demo.bullets.length,'Missing X-37B attack');
      IG.Renderer.renderGame(demo);
      IG.Campaign.jump(demo,route.findIndex(t=>t.id==='usa_sub'));
      IG.Campaign.advance(demo,2.36);
      assert(demo.review && demo.boss?.def.id==='usa_sub' && !demo.shots.length && demo.hazards.length>0,'Virginia review must show torpedoes');
      demo.mode='paused';
      assert(IG.Campaign.seekAttack(demo,1),'Cannot seek review attack');
      demo.mode='playing';
      IG.Campaign.advance(demo,.9);
      assert(demo.boss?.attack==='silos' && demo.hazards.some(h=>h.launched && h.kind==='cruise'),'Review jumped to wrong attack');
      // The Navy review now includes the live ten-second alert at 2x speed.
      for (let i=0;i<180 && demo.boss?.attack!=='launch';i++) IG.Campaign.advance(demo,.1);
      assert(demo.reviewed.at(-1).moves.includes('mineRun'),'Missing Virginia drifting charges');
      assert(demo.boss?.attack==='launch' && demo.boss.launch>0 && demo.boss.launch<=10 && !demo.strike,'Missing Virginia countdown');
      IG.Campaign.advance(demo,5.2);
      assert(demo.strike?.age>0 && demo.strike.age<D.VIRGINIA.end,'Missing Virginia strike');
      IG.Campaign.advance(demo,320);
      assert(demo.reviewed.at(-1).moves.includes('diamondBreak'),'Missing command flypast');
      assert(demo.reviewed.at(-1).id==='usa_af1' && demo.victory && demo.settlements===1,'Missing hidden finale');
      assert(demo.mode==='result' && !('score' in demo) && demo.lives===3,'Review did not end safely');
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
}
verifyRuntime().catch(err=>{console.error(err);process.exit(1);});
