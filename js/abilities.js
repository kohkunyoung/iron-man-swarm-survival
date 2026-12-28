/* 스킬은 게임 루프의 dt로만 진행된다. 일시정지·레벨업 중에는 예약된 막타도 대기한다. */
window.IronGame.createAbilities = function (s, fx) {
  'use strict';
  var data = window.IronGame.Data;
  var audio = window.IronGame.Audio;
  var config = data.OVERDRIVE;
  var p = s.player;
  var tau = Math.PI * 2;

  function direction(from, to) {
    return Math.atan2(to.y - from.y, to.x - from.x);
  }

  function avail() {
    return s.mode === 'playing' && !s.victoryPending && s.cutIn <= 0 && s.warp <= 0;
  }

  function activateAwakening() {
    if (!avail() || s.awakeUsed || s.awakeCharge < data.AWAKENING.max) return;
    s.awakeUsed = true;
    s.awake = s.awakeDuration;
    s.awakeCharge = 0;
    if (s.suit.id === 'centurion') p.dashCooldown = 0;
    if (s.suit.id === 'interceptor') {
      s.weapons.forEach(function (w) { w.timer = 0; });
      fx.area(p.x, p.y, 150, 120, 70, 'awakening');
    }
    fx.recompute(false);
    fx.wave(p.x, p.y, 215, s.kit.color, 5, 0.42, true);
    fx.message('각성  ·  ' + s.kit.awakening);
    audio.playEvolution();
    fx.hud();
  }

  function counter() {
    var cfg = data.PERFECT;
    s.runStats.dodges++;
    s.perfectTime = cfg.slowSec;
    p.dashCooldown *= 1 - cfg.refund;
    fx.charge(cfg.charge);
    fx.addAwake(data.AWAKENING.dodge);
    var target = fx.nearest(p.x, p.y, 550);
    var a = target ? direction(p, target) : p.facingAngle;
    var i;
    switch (s.suit.id) {
      case 'interceptor':
        for (i = 0; i < 6; i++) fx.shot('repulsor', 'counter', p.x, p.y, a + (i - 2.5) * 0.24, 720, 65, 3, 0, 8, 7, 35);
        break;
      case 'kizaru':
        for (i = 0; i < 10; i++) fx.shot('yasakani', 'counter', p.x, p.y, a + tau * i / 10, 530, 65, 1, 46, 8, 6, 65);
        break;
      case 'gojo':
        fx.area(p.x, p.y, 194, 245, 350, 'counter');
        fx.clear(p.x, p.y, 194);
        fx.wave(p.x, p.y, 194, '#ff397e', 6, 0.33, true);
        break;
      case 'patriot':
        for (i = -1; i <= 1; i++) strike(p.x + Math.cos(a + i * 0.72) * 100, p.y + Math.sin(a + i * 0.72) * 100, 108, 145, 'counter');
        break;
      case 'centurion':
        for (i = -1; i <= 1; i += 2) {
          var dx = Math.cos(a + i * 0.68) * 185, dy = Math.sin(a + i * 0.68) * 185;
          fx.line(p.x - dx, p.y - dy, p.x + dx, p.y + dy, 44, 175, '#b7fbff', 'counter');
        }
        break;
    }
    fx.wave(p.x, p.y, 136, s.kit.color, 3.5, 0.32, false);
    fx.message('완벽 회피  ·  ' + s.kit.counter);
    audio.playBeaconComplete();
  }

  function strike(x, y, radius, damage, key) {
    fx.beam([{ x: x - 24, y: y - 250 }, { x: x, y: y }], '#ffa346', 5, true, x, y, 'photon');
    fx.wave(x, y, radius, '#ffc75c', 3, 0.26, true);
    fx.area(x, y, radius, damage, 85, key);
  }

  function launch() {
    if (!avail() || s.overdrive > 0 || s.charge < config.maxCharge) return;
    var id = s.suit.id;
    var cfg = config[id] || config;
    s.charge = 0;
    s.ultDuration = s.overdrive = cfg.duration;
    s.ultTimer = s.bombTimer = s.ultimateShots = 0;
    s.finisher = false;
    s.lastStrike = null;
    s.cutIn = s.showCutIns ? 0.3 : 0;
    s.ultTitle = cfg.name;
    if (id === 'gojo') {
      s.domainTimer = cfg.duration;
      audio.playDomainExpansion();
    } else if (id === 'kizaru') {
      p.invincibleTimer = Math.max(p.invincibleTimer, 0.45);
      audio.playKizaruWarp();
    } else {
      if (id === 'interceptor') {
        s.drones.forEach(function (d, i) {
          d.active = true;
          d.x = p.x; d.y = p.y;
          d.angle = p.facingAngle;
          d.offset = tau * i / config.count;
          d.bolt = i * config.bolt.cooldown / config.count;
          d.missile = i * config.missile.cooldown / config.count;
        });
      }
      audio.playOverdrive();
    }
    s.vfx.screenFlash.color = s.kit.color;
    s.vfx.screenFlash.alpha = 0.32;
    fx.wave(p.x, p.y, 245, s.kit.color, 5, 0.4, true);
    fx.shake(0.22, 5);
    fx.hud();
  }

  function drones(dt) {
    var age = config.duration - s.overdrive;
    var orbit = config.orbit * Math.min(1, age / config.deploySec, s.overdrive / config.deploySec);
    for (var i = 0; i < s.drones.length; i++) {
      var d = s.drones[i];
      d.active = s.overdrive > 0;
      if (!d.active) continue;
      var angle = d.offset + config.rotation * age;
      d.x = p.x + Math.cos(angle) * orbit;
      d.y = p.y + Math.sin(angle) * orbit;
      d.bolt -= dt;
      d.missile -= dt;
      if (d.bolt > 0 && d.missile > 0) continue;
      var target = fx.nearest(d.x, d.y, config.range);
      if (!target) continue;
      d.angle = direction(d, target);
      if (d.bolt <= 0) {
        var b = config.bolt;
        fx.shot('repulsor', 'ultimate', d.x, d.y, d.angle, b.speed, b.damage, b.pierce, 0, 0, b.size, b.knockback);
        d.bolt = b.cooldown;
        audio.playRepulsor();
      }
      if (d.missile <= 0) {
        var m = config.missile;
        fx.shot('missile', 'ultimate', d.x, d.y, d.angle, m.speed, m.damage, 1, m.splashRadius, m.turnRate, m.size, m.knockback);
        d.missile = m.cooldown;
        audio.playMissile();
      }
    }
  }

  function photons() {
    var cfg = config.kizaru;
    // 한 묶음 다섯 발 중 두 발은 보스에 고정한다. 남은 탄은 방사 후 가까운 적을 찾는다.
    if (s.ultTimer <= 0 && s.ultimateShots < Math.round(cfg.duration / cfg.interval) * cfg.volley) {
      s.ultTimer += cfg.interval;
      var boss = fx.boss(p.x, p.y);
      var phase = s.ultimateShots * 0.51;
      for (var i = 0; i < cfg.volley; i++) {
        var a = phase + tau * i / cfg.volley;
        var lock = i < 2 ? boss : null;
        var bullet = fx.shot('yasakani', 'ultimate', p.x + Math.cos(a) * 27, p.y + Math.sin(a) * 27,
          lock ? direction(p, lock) + (i ? 0.14 : -0.14) : a, cfg.speed, cfg.damage, 1, cfg.radius, 12, 5, 24);
        if (bullet) {
          bullet.lock = lock;
          bullet.life = 1.1;
        }
        s.ultimateShots++;
      }
      if (s.ultimateShots % 15 === 0) audio.playKizaruLaser();
    }
    if (!s.overdrive) {
      fx.area(p.x, p.y, 400, cfg.finale, 215, 'ultimate');
      fx.wave(p.x, p.y, 400, '#ffe658', 8, 0.48, true);
      fx.clear(p.x, p.y, 400);
      fx.shake(0.32, 8);
      audio.playExplosion(true);
    }
  }

  function assault() {
    var target = fx.nearest(p.x, p.y, 570);
    if (!target) return;
    var a = direction(p, target);
    if (s.ultTimer <= 0) {
      s.ultTimer = Math.max(0, s.ultTimer) + config.patriot.gunInterval;
      fx.shot('repulsor', 'ultimate', p.x, p.y, a + (Math.random() - 0.5) * 0.10, 840, 45, 4, 0, 0, 5, 30);
      p.fireFlashTimer = 0.08;
      audio.playRepulsor();
    }
    if (s.bombTimer <= 0) {
      s.bombTimer = config.patriot.bombInterval;
      strike(target.x, target.y, 116, 142, 'ultimate');
      for (var j = -1; j <= 1; j++) fx.shot('valkyrie', 'ultimate', p.x, p.y, a + j * 0.66, 530, 65, 1, 65, 10, 7, 65);
      audio.playMissile();
    }
  }

  function blitz() {
    if (s.ultTimer > 0) return;
    // 군중 속에서도 보스와 교전을 유지하고, 먼 표적을 연달아 쫓아 화면 밖으로 나가지 않는다.
    var target = fx.boss(p.x, p.y, 445) || fx.nearest(p.x, p.y, 245, [s.lastStrike]) || fx.nearest(p.x, p.y, 245);
    if (!target) return;
    s.lastStrike = target;
    s.ultTimer = config.centurion.strikeInterval;
    var a = direction(p, target);
    var x = target.x + Math.cos(a) * 35;
    var y = target.y + Math.sin(a) * 35;
    fx.line(p.x, p.y, x, y, 46, 250, '#bbfbff', 'ultimate');
    fx.wave(x, y, 85, '#6be4ff', 4, 0.20, false);
    p.invincibleTimer = Math.max(0.42, p.invincibleTimer);
    p.facingAngle = a;
    p.lean = Math.cos(a) * 0.5;
    p.x = x; p.y = y;
    s.camera.x = x + Math.max(-70, Math.min(70, s.camera.x - x));
    s.camera.y = y + Math.max(-90, Math.min(90, s.camera.y - y));
    audio.playDash();
  }

  function update(dt) {
    if (s.awake > 0) {
      s.awake = Math.max(0, s.awake - dt);
      if (!s.awake) fx.recompute(false);
    }
    if (s.overdrive <= 0) return;
    s.overdrive = s.overdrive <= dt + 1e-8 ? 0 : s.overdrive - dt;
    s.ultTimer -= dt;
    s.bombTimer -= dt;
    switch (s.suit.id) {
      case 'gojo':
        s.domainTimer = s.overdrive;
        if (!s.finisher && s.overdrive <= 0.32) {
          s.finisher = true;
          fx.purple(fx.boss(p.x, p.y) || fx.nearest(p.x, p.y, 740), 'domain', 2.1, 260);
          fx.shake(0.28, 6);
        }
        break;
      case 'kizaru': photons(); break;
      case 'patriot': assault(); break;
      case 'centurion': blitz(); break;
      default: drones(dt);
    }
  }
  return { launch: launch, awaken: activateAwakening, update: update, counter: counter, available: avail };
};
