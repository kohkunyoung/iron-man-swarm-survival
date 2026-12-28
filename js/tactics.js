/* 시간과 방향을 사용하는 판정. 입력 직전의 위치와 실제 투사체 속도로만 회피를 인정한다. */
window.IronGame.Tactics = (function (data) {
  'use strict';

  // 모든 부위의 요구 피해량 합은 보스 HP를 넘는다. 초반 조준 순서에 따라 남는 패턴이 달라진다.
  var parts = [
    { name: '좌측 포', effect: '미사일 폭격 차단', portion: 0.29, x: -1, y: 0 },
    { name: '우측 포', effect: '레이저·부채꼴 포 차단', portion: 0.30, x: 1, y: 0 },
    { name: '추진기', effect: '이동·돌진 속도 −35%', portion: 0.23, x: 0, y: -1 },
    { name: '보호막', effect: '받는 피해 +15%', portion: 0.26, x: 0, y: 1 },
    { name: '코어', effect: '치명타 피해 2배', portion: 0.27, x: 0, y: 0 }
  ];

  function clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  function field(viewport) {
    var cfg = data.FLIGHT;
    var height = clamp(Math.round(cfg.width * viewport.height / viewport.width), 610, 980);
    return { width: cfg.width, height: height, edge: cfg.width / 2 - cfg.margin,
      top: cfg.top, bottom: height - cfg.bottom };
  }

  function contain(p, bounds) {
    p.x = clamp(p.x, -bounds.edge, bounds.edge);
    p.y = clamp(p.y, bounds.top, bounds.bottom);
  }

  // 한 편대가 같은 속도로 진입해야 선두와 양 날개의 대열이 유지된다.
  function position(chapter, turn, index, count) {
    var slot = index - (count - 1) / 2;
    var side = turn % 2 ? -1 : 1;
    var spread = Math.min(58, 286 / Math.max(1, count - 1));
    var bias = Math.sin(turn * 2.1) * 20;
    if (chapter === 0) {
      return { x: slot * spread + bias, y: -26 - Math.abs(slot) * 38, sway: 14, phase: turn };
    }
    if (chapter === 1) {
      var column = index % 2 ? 1 : -1;
      return { x: column * (turn % 3 === 0 ? 52 : 110) + bias,
        y: -26 - Math.floor(index / 2) * 59, sway: 8, phase: turn };
    }
    if (chapter === 2) return { x: side * slot * spread, y: -34 - (index % 2) * 72, sway: 20, phase: turn };
    if (chapter === 3) return { x: side * slot * spread * 0.66, y: -33 - index * 42, sway: 62, phase: turn };
    if (chapter === 4) return { x: slot * spread, y: -32 - (turn + index * 2) % 5 * 36, sway: 18, phase: turn };
    if (chapter === 6) return { x: side * Math.sin(index * 2.1) * 108, y: -40 - index * 40, sway: 48, phase: index };
    return { x: slot * spread * 0.76, y: -25 - index * 28,
      sway: side * 49, phase: index * 0.58 + turn };
  }

  // 사격 자세의 손 위치를 기울어진 기체 좌표에서 전장 좌표로 옮긴다.
  function muzzle(p, id, side) {
    var arm = data.SUITS[id].arm;
    var lift = arm.aim - side * p.lean * 0.25;
    var x = side * (11 + Math.sin(lift) * arm.length) * (1 - Math.abs(p.lean) * 0.15);
    var y = Math.cos(lift) * arm.length - 9;
    var cos = Math.cos(p.lean), sin = Math.sin(p.lean);
    return { x: p.x + x * cos - y * sin, y: p.y + y * cos + x * sin };
  }

  function partPosition(b, index) {
    var part = parts[index], scale = b.radius * 0.82;
    return { x: b.x + part.x * (b.span || scale), y: b.y + part.y * scale };
  }

  function nextPart(boss, start) {
    for (var i = 0; i < parts.length; i++) {
      var index = (start + i) % parts.length;
      if (boss.parts[index] > 0) return index;
    }
    return -1;
  }

  function inPath(x, y, dx, dy, r) {
    var lengthSq = dx * dx + dy * dy;
    var t = lengthSq ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSq)) : 0;
    x += dx * t; y += dy * t;
    return x * x + y * y <= r * r;
  }

  function danger(s) {
    var p = s.player;
    if (p.invincibleTimer > 0 || s.perfectTime > 0 || s.domainTimer > 0) return false;
    var t = data.PERFECT.window, r = data.PLAYER_BASE.hitRadius;
    var i, dx, dy, a, b;
    for (i = 0; i < s.projectilesPool.length; i++) {
      var shot = s.projectilesPool[i];
      if (!shot.active || !shot.isEnemy) continue;
      dx = shot.x - p.x; dy = shot.y - p.y;
      var step = Math.min(shot.life, t * (dx * dx + dy * dy <= p.infinityRadius * p.infinityRadius ? p.infinitySlow : 1));
      if (dx * shot.vx + dy * shot.vy < 0 && inPath(dx, dy, shot.vx * step, shot.vy * step, r + shot.radius)) return true;
    }
    for (i = 0; i < s.zones.length; i++) {
      var z = s.zones[i];
      if (z.active && z.remaining <= t && inPath(z.x - p.x, z.y - p.y, 0, 0, z.radius + r)) return true;
    }
    for (i = 0; s.rails && i < s.rails.length; i++) {
      var rail = s.rails[i];
      if (rail.remaining > 0 && rail.remaining <= t &&
          Math.abs(rail.x - p.x) <= rail.width * 0.5 + r) return true;
    }
    for (i = 0; i < s.bosses.length; i++) {
      b = s.bosses[i];
      if (!b.active) continue;
      dx = b.x - p.x; dy = b.y - p.y;
      var reach = r + b.radius;
      if (b.stateName === 'chase') reach += b.speed * t;
      if (b.stateName === 'spiral') reach += b.speed * (b.def.spiralMove || 0.48) * t;
      if (dx * dx + dy * dy <= reach * reach) return true;
      if (b.stateName === 'dashing' || b.stateName === 'dash_telegraph') {
        var travel = b.def.dashSpeed * (b.stateName === 'dashing' ? Math.min(t, b.actionTimer) : Math.max(0, t - b.actionTimer));
        if (!b.parts[2]) travel *= 0.65;
        if (inPath(dx, dy, Math.cos(b.telegraphAngle) * travel, Math.sin(b.telegraphAngle) * travel, r + b.radius)) return true;
      }
      if ((b.laserActive && b.laserHitCooldown <= t) || (b.stateName === 'laser_telegraph' && b.actionTimer <= t)) {
        for (var j = 0; j < b.laserAngles.length; j++) {
          a = b.laserAngles[j];
          if (inPath(dx, dy, Math.cos(a) * b.laserLength, Math.sin(a) * b.laserLength, r + b.laserWidth * 0.5)) return true;
        }
      }
    }
    for (i = 0; i < s.enemiesPool.length; i++) {
      var enemy = s.enemiesPool[i];
      if (!enemy.active || enemy.stun > 0) continue;
      dx = enemy.x - p.x; dy = enemy.y - p.y;
      var speed = enemy.speed, windowSec = t;
      a = enemy.angle;
      if (enemy.chargeActive > 0 || enemy.chargeWarn > 0) {
        a = enemy.chargeAngle;
        windowSec = enemy.chargeActive > 0 ? Math.min(enemy.chargeActive, t) : Math.max(0, t - enemy.chargeWarn);
        speed = data.ENEMIES.rusher.chargeSpeed * s.diff.enemySpeedMult;
      } else if (enemy.aiming || enemy.type === 'sniper' || enemy.type === 'turret') continue;
      if (dx * dx + dy * dy <= p.infinityRadius * p.infinityRadius) speed *= p.infinitySlow;
      if (enemy.slowTimer > 0) speed *= p.hasHulkbuster ? p.hulkbusterSlow : 0.62;
      if (inPath(dx, dy, Math.cos(a) * speed * windowSec, Math.sin(a) * speed * windowSec, r + enemy.radius)) return true;
    }
    return false;
  }
  return { field: field, contain: contain, position: position, muzzle: muzzle, clamp: clamp,
    parts: parts, partPosition: partPosition, nextPart: nextPart, danger: danger };
})(window.IronGame.Data);
