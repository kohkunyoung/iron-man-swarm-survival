/* 진화 보너스, 흡수한 기체, 장비 조합 모두 같은 충돌·피해·통계 함수를 거친다. */
window.IronGame.Arsenal = (function (game) {
  'use strict';
  var paths = {
    repulsor: [
      ['초고출력 유니빔', 'UNI', '조준선 전체를 폭 52의 빔으로 관통', 'beam', 2.1],
      ['나노 미사일 폭격', 'VLK', '유도 탄두 7기가 표적 주변을 폭격', 'salvo', 2.4],
      ['자율 전투 드론 군단', 'DRONE', '위성 드론 4기가 교차 사격', 'drones', 1.2]
    ],
    pika_laser: [
      ['초고속 굴절 레이저', 'RAY', '광선이 양쪽 벽에서 꺾여 표적에 집중', 'prism', 1.75],
      ['황금 광탄 탄막', 'YSK', '부채꼴 광탄 15발이 적을 추적', 'sun', 1.65],
      ['천총운검 연속 참격', 'SWD', '표적을 세 방향으로 연속 절단', 'blade', 1.5]
    ],
    limitless: [
      ['창 · 청색 특이점', 'BLUE', '대형 중력장이 반경 175의 적을 흡입', 'well', 1.8],
      ['혁 · 연쇄 폭발', 'RED', '표적과 좌우에 세 번의 척력 폭발', 'detonate', 1.9],
      ['허식 자 · 삼중 관통', 'PRP', '대형 관통 구체 3발과 탄막 소거', 'void', 1.7]
    ],
    missile: [
      ['융단 폭격', 'VLK', '종방향으로 이어지는 다섯 번의 폭발', 'carpet', 3.2],
      ['극저온 탄두', 'BLUE', '폭발 범위 내 적을 정지시키고 둔화', 'ice', 2.7],
      ['산개 탄두', 'MSL', '표적에서 12방향으로 파편 방출', 'shards', 2.1]
    ],
    barrier: [
      ['반사 프리즘', 'FUSE', '탄막을 지우며 반격탄 5발 발사', 'mirror', 2.5],
      ['수리 위성', 'RCY', '방어막이 생명력 4 회복', 'repair', 6],
      ['분쇄 궤도', 'HYP', '근접한 적에게 광역 피해와 넉백', 'smash', 1.3]
    ],
    laser: [
      ['광자 격자', 'GRID', '표적을 지나는 가로세로 광선', 'grid', 2.4],
      ['쌍극 대포', 'LZR', '양옆에서 평행 관통 광선 발사', 'twin', 1.85],
      ['낙뢰 도약', 'ORB', '전장에 있는 적 최대 6기에 방전', 'chain', 2.7]
    ],
    emp: [
      ['감응 폭풍', 'EMP', '주변 적을 마비시키고 탄막 제거', 'storm', 3.8],
      ['에너지 환류', 'ARC', '표적을 감전시키며 궁극기 게이지 +4', 'charge', 4.2],
      ['자력 압축', 'HOLE', '표적 위치로 주변 적을 끌어모아 압축', 'pull', 2.5]
    ],
    kizaru_repulsor: [
      ['빛의 비', 'YSK', '표적 위에서 광탄 9발이 낙하', 'rain', 2],
      ['광속 궤적', 'PIKA', '좌우로 퍼진 두 줄기 빛이 표적을 관통', 'cross', 1.8],
      ['태양 고리', 'FLASH', '전방에 광륜을 터트려 탄막 제거', 'halo', 2.8]
    ],
    gojo_repulsor: [
      ['주력 집속', 'CHARGE', '고밀도 주력탄 1발이 적 12기 관통', 'slug', 1.65],
      ['주력 파동', 'DUAL', '직선상의 적을 밀쳐내고 둔화', 'push', 2.2],
      ['청색 잔광', 'BLUE', '표적 양쪽에 작은 중력장 형성', 'lenses', 2.4]
    ],
    gojo_laser: [
      ['소멸의 궤적', 'PRP', '수직으로 공간을 절단하고 주변 탄막 소거', 'slice', 2.35],
      ['허식 파편', 'SMALL', '보랏빛 파편 7발이 부채꼴로 관통', 'splay', 1.7],
      ['극소 무하한', 'INF', '짧은 무적과 근거리 공간 폭발', 'bubble', 4.2]
    ]
  };
  // 첫 번째 무기는 캐릭터의 전용 무기로 치환한다.
  var combos = [
    ['main', 'missile', '포화 사격', 'salvo'], ['main', 'barrier', '반사 위성', 'mirror'],
    ['main', 'laser', '궤도 십자포', 'grid'], ['main', 'emp', '플라스마 쇄도', 'chain'],
    ['missile', 'barrier', '파편 폭풍', 'shards'], ['missile', 'laser', '집중 포화', 'carpet'],
    ['missile', 'emp', '정지 신관', 'ice'], ['barrier', 'laser', '공명 광선', 'prism'],
    ['barrier', 'emp', '에너지 순환', 'charge'], ['laser', 'emp', '붕괴 역장', 'pull']
  ];
  var absorbed = ['twin', 'slug', 'smash', 'carpet', 'salvo', 'drones', 'rain', 'chain', 'grid',
    'ice', 'detonate', 'beam', 'cross', 'shards', 'blade', 'bubble', 'well'];
  var perks = {
    interceptor: [['위성 엄호', 'drones'], ['대시 유도탄', 'salvo'], ['각성 궤도포', 'beam']],
    kizaru: [['광탄 지원', 'rain'], ['대시 광검', 'blade'], ['각성 프리즘', 'prism']],
    gojo: [['주력 압축', 'pull'], ['대시 반전술식', 'repair'], ['각성 소멸파', 'void']]
  };
  function variants(suit, id) { return paths[suit + '_' + id] || paths[id]; }

  function refresh(s, notify) {
    var ready = s.weapons.filter(function (w) { return w.level >= 2; }).map(function (w) { return w.id; });
    combos.forEach(function (pair, i) {
      if (s.links.some(function (item) { return item.index === i; })) return;
      if (ready.indexOf(pair[0] === 'main' ? s.suit.weapon : pair[0]) < 0 || ready.indexOf(pair[1]) < 0) return;
      s.links.push({ index: i, name: pair[2], type: pair[3], timer: 0.35 + i * 0.22 });
      notify('합체 기술  ·  ' + pair[2]);
    });
  }
  function absorb(s, boss) {
    s.cores.push({ name: boss.def.core, type: absorbed[boss.def.coreIndex], timer: 0.3, color: boss.def.layerColors[0] });
    if (s.cores.length > 2) s.cores.shift();
  }

  function fire(s, fx, type, key, color, strength, target) {
    var p = s.player, x = p.x, y = p.y - 12;
    var tx = target.x, ty = target.y, a = Math.atan2(ty - y, tx - x);
    var top = -24, w = s.field.width / 2, bottom = s.field.height;
    var i, side;
    function mark(style, cx, cy, radius, tint) {
      game.Effects.emit(s, style, cx, cy, radius, tint || color);
    }
    function blast(cx, cy, r, dmg, push, tone) {
      mark(push < 0 ? 'well' : 'nova', cx, cy, r, tone);
      fx.area(cx, cy, r, dmg * strength, push, key);
    }
    function ray(x1, y1, x2, y2, radius, dmg) {
      fx.line(x1, y1, x2, y2, radius, dmg * strength, color, key);
      game.Effects.emit(s, 'ray', x1, y1, radius, color, x2, y2);
    }
    function shot(cx, cy, ang, dmg, size, pierce, splash, homing, kind) {
      var bullet = fx.shot(kind || (s.suit.id === 'kizaru' ? 'yasakani' : 'repulsor'), key,
        cx, cy, ang, 640, dmg * strength, pierce, splash, homing, size, 42);
      if (bullet) bullet.energy = type === 'void' || type === 'splay' ? '#bc75ff' :
        type === 'salvo' ? '#ff9e50' : color;
    }
    function freeze(cx, cy, r) {
      s.enemiesPool.forEach(function (e) {
        if (!e.active || Math.hypot(e.x - cx, e.y - cy) > r) return;
        e.stun = 0.55; e.slowTimer = 1.8;
      });
    }
    switch (type) {
      case 'beam':
        ray(x, y, x + Math.cos(a) * 1100, y + Math.sin(a) * 1100, 26, 720); break;
      case 'salvo':
        for (i = -3; i <= 3; i++) shot(x + i * 6, y, a + i * 0.24, 122, 6, 1, 52, 7, 'missile');
        break;
      case 'drones':
        for (i = 0; i < 4; i++) {
          var dx = x + Math.cos(s.time * 2 + i * Math.PI / 2) * 64;
          var dy = y + Math.sin(s.time * 2 + i * Math.PI / 2) * 48;
          mark('wing', dx, dy, 14);
          shot(dx, dy, Math.atan2(ty - dy, tx - dx), 113, 6, 2, 0, 2);
        }
        break;
      case 'prism':
        for (side = -1; side <= 1; side += 2) {
          ray(x, y, side * w, (ty + y) / 2, 7, 125);
          ray(side * w, (ty + y) / 2, tx, ty, 12, 284);
        }
        break;
      case 'sun':
        for (i = -7; i <= 7; i++) shot(x, y, a + i * 0.14, 52, 5, 2, 0, 6, 'yasakani');
        break;
      case 'blade':
        for (i = -1; i <= 1; i++) ray(tx - 110, ty - 85 * i, tx + 110, ty + 85 * i, 13, 179);
        mark('slash', tx, ty, 126); break;
      case 'well': blast(tx, ty, 175, 585, -520, '#45adff'); break;
      case 'detonate':
        for (i = -1; i <= 1; i++) blast(tx + i * 59, ty + i * 20, 75, 216, 130, '#ff4274');
        break;
      case 'void':
        for (i = -1; i <= 1; i++) {
          shot(x + i * 38, y, a, 202, 19, 10, 0, 0);
          mark('well', x + i * 38, y, 58, '#c17aff');
        }
        fx.clear(x, y, 100); break;
      case 'carpet':
        for (i = -2; i <= 2; i++) blast(tx, ty + i * 68, 57, 184, 50, '#ff9954');
        break;
      case 'ice': freeze(tx, ty, 142); blast(tx, ty, 142, 330, 0, '#77efff'); break;
      case 'shards':
        for (i = 0; i < 12; i++) shot(tx, ty, Math.PI * i / 6, 34, 4, 3, 0, 0);
        mark('nova', tx, ty, 70); break;
      case 'mirror':
        fx.clear(x, y, 98); mark('shield', x, y, 98);
        for (i = -2; i <= 2; i++) shot(x, y, a + i * 0.12, 88, 6, 2, 0, 2);
        break;
      case 'repair': fx.heal(4); mark('shield', x, y, 84, '#51ffb5'); break;
      case 'smash': blast(x, y, 164, 530, 380); break;
      case 'grid': ray(-w, ty, w, ty, 9, 200); ray(tx, bottom, tx, top, 9, 210); break;
      case 'twin':
        for (side = -1; side <= 1; side += 2) ray(tx + 16 * side, y, tx + 16 * side, top, 14, 186);
        break;
      case 'chain':
        var last = p, seen = [];
        for (i = 0; i < 6 && target; i++) {
          ray(last.x, last.y, target.x, target.y, 8, 174);
          last = target; seen.push(last); target = fx.target(x, y, seen);
        }
        break;
      case 'storm': freeze(x, y, 196); fx.clear(x, y, 196); blast(x, y, 196, 465, 135); break;
      case 'charge': fx.charge(4); ray(x, y, tx, ty, 16, 370); break;
      case 'pull': blast(tx, ty, 138, 380, -380); break;
      case 'rain':
        for (i = -4; i <= 4; i++) shot(tx + 24 * i, ty - 120, Math.PI / 2 + i * 0.17, 44, 5, 2, 0, 1, 'yasakani');
        break;
      case 'cross':
        for (side = -1; side <= 1; side += 2) ray(tx - side * 124, ty + 150, tx + side * 124, ty - 150, 11, 170);
        break;
      case 'halo': fx.clear(tx, ty, 148); blast(tx, ty, 148, 315, 80); break;
      case 'slug': shot(x, y, a, 360, 18, 12, 0, 0); break;
      case 'push': ray(x, y, tx, ty, 28, 215); freeze(tx, ty, 95); blast(tx, ty, 95, 128, 370); break;
      case 'lenses': blast(tx - 42, ty, 91, 182, -280); blast(tx + 42, ty, 91, 182, -280); break;
      case 'slice': ray(tx, bottom, tx, top, 21, 380); fx.clear(tx, ty, 135); break;
      case 'splay':
        for (i = -3; i <= 3; i++) shot(x, y, a + i * 0.07, 86, 9, 6, 0, 0);
        break;
      case 'bubble':
        p.invincibleTimer = Math.max(p.invincibleTimer, 0.48);
        mark('shield', x, y, 140); blast(x, y, 140, 565, 210); break;
    }
  }

  function tick(s, dt, fx) {
    var p = s.player, target;
    function cast(type, key, color, strength) {
      if (target === undefined || (target && !target.active)) target = fx.target(p.x, p.y);
      if (!target && type !== 'repair') return false;
      fire(s, fx, type, key, color, strength, target || p);
      return true;
    }
    s.weapons.forEach(function (w, i) {
      if (!w.path) return;
      var sync = i === 0 && s.overdrive > 0;
      w.pathTime -= dt * (sync ? 3 : 1);
      if (w.pathTime <= 0 && cast(w.path[3], w.id, s.kit.color, sync ? 1.3 : 1)) w.pathTime = w.path[4];
    });
    s.cores.forEach(function (c) {
      c.timer -= dt;
      if (c.timer <= 0 && cast(c.type, 'absorbed', c.color, 0.78)) c.timer = 4.4;
    });
    s.links.forEach(function (c) {
      c.timer -= dt;
      if (c.timer <= 0 && cast(c.type, 'link', '#74ffd0', 0.56)) c.timer = 5.4 + c.index * 0.12;
    });
    var tree = perks[s.suit.id];
    for (var n = 0; n < tree.length; n++) {
      if (s.talents[n] < 2 || (n === 1 && !s.dashPerk) || (n === 2 && !s.awake)) continue;
      s.perkTimers[n] -= dt;
      if (s.perkTimers[n] <= 0 && cast(tree[n][1], 'talent', s.kit.color, 0.72)) s.perkTimers[n] = [3.6, 0, 1.4][n];
    }
    s.dashPerk = false;
  }
  return { paths: paths, variants: variants, combos: combos, perks: perks, refresh: refresh,
    absorb: absorb, tick: tick };
})(window.IronGame);
