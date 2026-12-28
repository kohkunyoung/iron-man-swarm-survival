// browser_smoke.py --campaign에서 사용한다. 실제 전투 루프에 일정한 이동 입력을 주고
// 동일한 난수열로 보스, 상자, 각성, 무한 모드를 재현한다. 렌더링만 일부 프레임에서 생략한다.
([id, branch]) => {
  const { Data, Game, Renderer, Tactics } = IronGame;
  const state = Game.getState(), p = state.player;
  let seed = 31 + 17 * branch;
  Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const click = selector => document.querySelector(selector).click();
  const check = (ok, msg) => {
    if (!ok) throw Error(id + '/' + branch + ' ' + state.time.toFixed(2) + 's ' + msg);
  };
  const render = Renderer.renderGame;
  let frames = 0;
  Renderer.renderGame = (s, dt) => {
    if (frames++ % 1200 === 0) render(s, dt);
  };
  tick();
  document.querySelectorAll('#suit-index button')[Object.keys(Data.SUITS).indexOf(id)].click();
  click('#btn-start-game');
  if (state.mode === 'lobby') click('#btn-start-game');
  check(state.suit.id === id, '선택한 슈트와 다름');
  const old = readSave().records[id];
  const priority = [state.suit.weapon, Data.WEAPONS[state.suit.weapon].evolveModule, 'booster_core',
    'titanium_armor', 'missile', 'emp', 'barrier', 'arc_amplifier', 'jarvis_overclock',
    'laser', 'repulsor', 'energy_recycler', 'nano_repair'];
  const chapters = [0];
  let sawRail = false, sawScroll = false, usedUltimate = false;
  function choose() {
    check(!/undefined|NaN/.test(document.querySelector('#levelup-cards').textContent), '강화 문구 오류');
    const index = state.branchPending || state.currentCards[0].category === 'path' ? branch : priority
      .map(key => state.currentCards.findIndex(c => c.id === key)).find(i => i >= 0) ?? 0;
    click('[data-card-index="' + index + '"]');
  }
  function step() {
    if (state.mode === 'levelup') return choose();
    if (state.mode === 'roulette') {
      click('#btn-roulette-skip');
      click('#btn-roulette-close');
      return;
    }
    check(state.mode === 'playing', '전투가 진행되지 않음');
    const angle = Math.atan2(state.field.height * 0.72 - p.y, 120 * Math.sin(state.time * 1.05) - p.x);
    Object.assign(state.joystick, { active: true, dx: Math.cos(angle), dy: Math.sin(angle) });
    if (!p.dashCooldown && Tactics.danger(state)) click('#btn-dash');
    if (state.charge >= 100 && !state.overdrive) {
      const next = Data.EVENTS.find(e => e.time > state.time && e.type === 'boss');
      if (!next || next.time - state.time > 13 || state.focusBoss) click('#btn-overdrive');
    }
    if (state.awakeCharge >= 100 && state.focusBoss) click('#btn-awaken');
    tick(1, 1000 / 30);
    check(Number.isFinite(p.x + p.y + p.hp), '좌표 또는 HP 오류');
    check(Math.abs(p.x) <= state.field.edge && p.y >= state.field.top && p.y <= state.field.bottom,
      '플레이어가 전장을 벗어남');
    if (state.scroll > state.field.height) sawScroll = true;
    if (state.rails.length && state.chapter === 1) sawRail = true;
    if (state.overdrive > 0) usedUltimate = true;
    if (state.chapter !== chapters.at(-1)) chapters.push(state.chapter);
  }
  for (let i = 0; i < 31000 && state.mode !== 'result'; i++) step();
  check(state.mode === 'result' && state.victoryAchieved, '최종 보스 미격파');
  check(sawScroll && sawRail && usedUltimate, '스크롤·레일·궁극기 미확인');
  check(chapters.join() === '0,1,2,3,4,5,6', '전장 전환 오류 ' + chapters);
  check(state.branch === state.kit.branches[branch][0], '전용 특화 누락');
  check(new Set(state.runStats.bossTimes.map(b => b.id)).size === 17 && state.runStats.bossTimes.length === 18, '보스 누락');
  check(state.cores.length === 2 && state.links.length > 0 && state.runStats.peak > 0, '흡수·시너지·화력 누락');
  check(state.weapons[0].path === IronGame.Arsenal.variants(id, state.suit.weapon)[branch], '최종 진화 누락');
  check(state.weapons[0].evolved, '전용 무기 미진화');
  check(state.awakeUsed && state.runStats.parts > 0, '각성 또는 부위 파괴 누락');
  check(state.runStats.twins === 2, '트윈 보스 카운트 오류');
  const clearTime = Math.floor(state.time);
  const first = readSave();
  check(first.records[id].total === old.total + state.runStats.kills, '처치 정산 오류');
  click('#btn-endless');
  check(state.endless && state.chapter !== 6, '무한 모드 전장 미전환');
  const next = state.nextEndlessBossTime;
  for (let i = 0; state.time < next + 1 && i < 3500 && state.mode !== 'result'; i++) step();
  check(state.time >= next && state.nextEndlessBossTime === next + 60, '무한 모드 보스 누락');
  // 정산 확인용으로 무한 모드에서만 치명적인 착탄을 재현한다.
  for (let i = 0; i < 40 && state.mode !== 'result'; i++) {
    if (state.mode !== 'playing') { step(); continue; }
    p.invincibleTimer = 0;
    Object.assign(state.zones[0], { active: true, remaining: 0, damage: 5000, x: p.x, y: p.y, radius: 1000 });
    tick();
  }
  check(state.mode === 'result', '무한 모드 정산 누락');
  const last = readSave();
  const run = state.runStats;
  check(last.records[id].total === old.total + run.kills, '무한 모드 처치 중복');
  check(last.records[id].wins === old.wins + 1, '무한 모드 승리 중복');
  check(new Set(last.achievements).size === last.achievements.length, '업적 중복');
  check(!/NaN|undefined/.test(document.querySelector('#result-modal').innerHTML), '결과 문구 오류');
  return [id, state.branch, clearTime + 's', run.kills + ' kills', run.parts + ' parts', 'OK'].join(' ');
}
