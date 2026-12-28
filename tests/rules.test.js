// node --test tests/rules.test.js
// 브라우저에 노출된 순수 규칙과 스킬의 실제 호출 순서를 검사한다.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
for (const name of ['data', 'progression', 'icons', 'cards', 'tactics', 'abilities']) {
  require('../js/' + name + '.js');
}
const game = window.IronGame;
const { Data: data, Progression: progress, Tactics: tactics } = game;
game.Audio = new Proxy({}, { get: () => () => {} });
const ids = Object.keys(data.SUITS);
const number = value => Number.isFinite(+value) && value >= 0 ? +value : 0;

function setup(id) {
  const boss = { x: 110, y: 85, active: true };
  const calls = { shots: [], waves: [], areas: [], lines: [], purple: [] };
  const s = {
    suit: data.SUITS[id], kit: progress.kits[id], mode: 'playing', warp: 0, cutIn: 0,
    charge: 100, overdrive: 0, awakeCharge: 100, awake: 0, awakeDuration: 12,
    drones: Array.from({ length: data.OVERDRIVE.count }, () => ({})),
    player: { x: 0, y: 0, dashCooldown: 4, facingAngle: 0, invincibleTimer: 0 },
    vfx: { screenFlash: {} }, camera: { x: 0, y: 0 }, weapons: [{ timer: 1 }],
    runStats: { dodges: 0 }, domainTimer: 0, perfectTime: 0
  };
  const noop = () => {};
  const ability = game.createAbilities(s, {
    nearest: () => boss, boss: () => boss, shot(...args) {
      const shot = { args };
      calls.shots.push(shot);
      return shot;
    },
    wave: (...args) => calls.waves.push(args),
    area: (...args) => calls.areas.push(args),
    line: (...args) => calls.lines.push(args),
    purple: (...args) => calls.purple.push(args),
    charge: n => { s.charge += n; }, addAwake: n => { s.awakeCharge += n; },
    recompute: noop, hud: noop, message: noop, shake: noop, beam: noop, clear: noop
  });
  return { s, ability, calls, boss };
}

test('5명 모두 고유 특화 3종, 전용·보조 장비와 유효한 진화 경로 보유', () => {
  assert.equal(ids.length, 5);
  const branches = new Set();
  for (const id of ids) {
    const kit = progress.kits[id];
    assert.doesNotMatch(game.Cards.guide(id), /NaN|undefined|null/);
    assert.equal(kit.branches.length, 3);
    for (const branch of kit.branches) branches.add(branch[0]);
    const gear = [data.SUITS[id].weapon, ...Object.keys(progress.forms[id])];
    const symbols = new Set();
    for (const w of gear) {
      const def = data.WEAPONS[w];
      const evolved = data.EVOLUTIONS[def.evolveId];
      assert.equal(evolved.baseWeapon, w);
      assert.equal(evolved.requiredModule, def.evolveModule);
      assert.ok(data.MODULES[def.evolveModule]);
      for (let lv = 1; lv <= 5; lv++) {
        const card = game.Cards.weapon(id, def, lv - 1, lv, def.levels[lv - 1].desc, true);
        const html = game.Cards.html(card, 0);
        assert.doesNotMatch(html, /NaN|undefined|null/);
        assert.ok(card.stats, id + ' ' + w + ' Lv.' + lv);
        assert.ok(card.evo.name);
        assert.notEqual(game.icon(card.shortCode), game.icon('UNKNOWN'));
        if (lv === 5) symbols.add(game.icon(card.shortCode));
      }
    }
    assert.equal(symbols.size, gear.length);
    for (const module of Object.values(data.MODULES)) {
      module.levels.forEach((lv, i) => {
        const card = game.Cards.moduleCard(id, module, i, i + 1, lv.desc, w => gear.includes(w));
        assert.doesNotMatch(game.Cards.html(card, 1), /NaN|undefined|null/);
        assert.ok(card.stats);
      });
    }
  }
  assert.equal(branches.size, 15);
});

test('팔척경공옥은 20~120fps에서 5초간 250발, 보스 고정 100발, 마지막 폭발 1회', () => {
  for (const fps of [20, 30, 60, 120]) {
    const { s, ability, calls, boss } = setup('kizaru');
    ability.launch();
    assert.equal(s.ultTitle, '팔척경공옥');
    for (let i = 0; i < 5 * fps; i++) ability.update(1 / fps);
    assert.equal(s.overdrive, 0);
    assert.equal(calls.shots.length, 250);
    assert.equal(calls.shots.filter(b => b.lock === boss).length, 100);
    ability.update(1 / fps);
    assert.equal(calls.areas.length, 1);
  }
});

test('무량공처는 6초간 유지되고 해제 직전에 대형 허식 자를 한 번 시전', () => {
  const { s, ability, calls } = setup('gojo');
  ability.launch();
  assert.equal(s.domainTimer, 6);
  assert.match(s.ultTitle, /무량공처/);
  for (let i = 0; i < 359; i++) ability.update(1 / 60);
  assert.ok(s.domainTimer > 0);
  assert.equal(calls.purple.length, 1);
  assert.equal(calls.purple[0][1], 'domain');
  ability.update(1 / 60);
  assert.equal(s.domainTimer, 0);
  assert.equal(calls.purple.length, 1);
});

test('슈트 편대 8기, 전면전의 기관포·미사일·폭격, 센츄리온 연속 참격', () => {
  for (const id of ['interceptor', 'patriot', 'centurion']) {
    const { s, ability, calls } = setup(id);
    ability.launch();
    if (id === 'interceptor') assert.equal(s.drones.filter(d => d.active).length, 8);
    for (let i = 0; i < 360; i++) ability.update(1 / 60);
    if (id === 'centurion') assert.ok(calls.lines.length >= 18);
    else {
      assert.ok(calls.shots.some(x => x.args[0] === 'repulsor'));
      assert.ok(calls.shots.some(x => x.args[0] === (id === 'patriot' ? 'valkyrie' : 'missile')));
      if (id === 'patriot') assert.ok(calls.areas.length > 6);
      assert.equal(s.drones.filter(d => d.active).length, 0);
    }
  }
});

test('전환·일시정지 중 발동 금지, 각성은 판당 한 번, 완벽 회피 보상', () => {
  for (const id of ids) {
    const { s, ability } = setup(id);
    s.warp = 1;
    ability.launch();
    assert.equal(s.charge, 100);
    s.warp = 0;
    s.mode = 'paused';
    ability.awaken();
    assert.equal(s.awake, 0);
    s.mode = 'playing';
    ability.awaken();
    assert.equal(s.awake, 12);
    for (let i = 0; i < 361; i++) ability.update(1 / 30);
    s.awakeCharge = 100;
    ability.awaken();
    assert.equal(s.awake, 0);
    s.player.dashCooldown = 2;
    s.charge = 5;
    ability.counter();
    assert.equal(s.perfectTime, 0.7);
    assert.equal(s.player.dashCooldown, 1);
    assert.equal(s.charge, 15);
    assert.equal(s.runStats.dodges, 1);
  }
});

test('완벽 회피는 접근하는 적 탄, 발동 직전 장판과 조준선에서만 인정', () => {
  const { s } = setup('gojo');
  const shot = { active: true, x: -50, y: 0, vx: 250, vy: 0, life: 3, radius: 6, isEnemy: true };
  Object.assign(s, { enemiesPool: [], bosses: [], zones: [], projectilesPool: [shot] });
  assert.equal(tactics.danger(s), true);
  shot.vx = -250;
  assert.equal(tactics.danger(s), false);
  shot.vx = 250;
  s.player.infinityRadius = 74;
  s.player.infinitySlow = 0.1;
  assert.equal(tactics.danger(s), false);
  s.zones.push({ active: true, remaining: 0.14, x: 4, y: 0, radius: 90 });
  assert.equal(tactics.danger(s), true);
  s.zones[0].remaining = 1;
  assert.equal(tactics.danger(s), false);
  s.bosses.push({ active: true, x: -240, y: 0, stateName: 'laser_telegraph', actionTimer: 0.1,
    laserAngles: [0], laserWidth: 28, laserLength: 680 });
  assert.equal(tactics.danger(s), true);
  s.domainTimer = 0.5;
  assert.equal(tactics.danger(s), false);
});

test('구버전 저장 복원, 숙련 상한, 승리→무한 모드 보상 중복 방지', () => {
  const save = { credits: 27, records: { gojo: { total: 401, points: [999, 3, 3] } } };
  progress.load(save, number);
  assert.deepEqual(save.records.gojo.points, [2, 0, 0]);
  assert.equal(progress.remaining(save.records.gojo), 0);
  assert.equal(save.credits, 27);
  assert.equal(save.cutIns, true);
  const { s } = setup('kizaru');
  s.time = 313;
  s.victoryAchieved = true;
  Object.assign(s.runStats, { bankedKills: 0, kills: 921, maxCombo: 80, parts: 2 });
  const first = progress.bank(s, save);
  assert.ok(first.length);
  const amount = save.credits;
  s.endless = true;
  s.runStats.kills += 101;
  s.time += 60;
  assert.deepEqual(progress.bank(s, save), []);
  assert.equal(save.credits, amount);
  assert.equal(save.records.kizaru.total, 1022);
  assert.equal(save.records.kizaru.wins, 1);
  assert.equal(save.records.kizaru.time, 373);
  assert.equal(progress.mastery(save.records.kizaru), 3);
  assert.equal(progress.grade(s), 'SSS');
});
