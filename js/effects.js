/* 전투 시간에 맞춰 소멸하는 기술 연출. 충돌과 적 경고는 이 레이어에 의존하지 않는다. */
window.IronGame.Effects = (function () {
  'use strict';
  var tau = 2 * Math.PI;
  var spans = { ray: 0.22, shatter: 0.66, slash: 0.33, well: 0.68, wing: 0.68, ultimate: 0.94,
    graze: 0.33, shield: 0.55, rift: 1.8 };
  function emit(s, style, x, y, r, tint, ex, ey, length) {
    if (s.flourishes.length >= 54) s.flourishes.shift();
    s.flourishes.push({ style: style, x: x, y: y, r: r, tint: tint, ex: ex, ey: ey,
      age: 0, span: length || spans[style] || 0.42 });
  }
  function update(s, dt) {
    var items = s.flourishes;
    for (var i = items.length - 1; i >= 0; i--) {
      var e = items[i];
      e.age += dt;
      if (e.age >= e.span) items.splice(i, 1);
    }
  }
  function ring(g, r, tone, width, a, arc) {
    g.beginPath(); g.arc(0, 0, r, a || 0, (a || 0) + (arc || tau));
    g.strokeStyle = tone; g.lineWidth = width; g.stroke();
  }
  function spike(g, inner, outer, width, tint) {
    g.beginPath(); g.moveTo(inner, 0);
    g.lineTo(inner * 0.7 + outer * 0.3, -width);
    g.lineTo(outer, 0);
    g.lineTo(inner * 0.7 + outer * 0.3, width);
    g.closePath(); g.fillStyle = tint; g.fill();
  }
  function rays(g, count, r, width, tint, f) {
    for (var j = 0; j < count; j++) {
      g.rotate(tau / count);
      spike(g, r * f, r * (1 + 0.3 * Math.cos(j * 83)), width, j % 3 ? tint : '#fff');
    }
  }
  function draw(g, s, ox, oy) {
    var quiet = s.reducedEffects;
    for (var i = 0; i < s.flourishes.length; i++) {
      var e = s.flourishes[i], k = e.tint, t = e.age / e.span;
      var r = e.r, u = (1 - Math.pow(1 - t, 3)), o = r * (0.12 + 0.88 * u);
      g.save();
      g.translate(e.x - ox, e.y - oy);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = s.opacity * (1 - t * t) * (quiet ? 0.42 : 0.8);
      if (e.style === 'ray') {
        g.rotate(Math.atan2(e.ey - e.y, e.ex - e.x));
        var d = Math.hypot(e.ex - e.x, e.ey - e.y);
        var b = r * (1 - t) * 1.45;
        var plasma = g.createLinearGradient(0, -b, 0, b);
        plasma.addColorStop(0, k + '00'); plasma.addColorStop(0.44, k + 'aa');
        plasma.addColorStop(0.5, '#ffffff'); plasma.addColorStop(0.56, k + 'aa'); plasma.addColorStop(1, k + '00');
        g.fillStyle = plasma; g.fillRect(0, -b, d, b * 2);
        g.fillStyle = k; g.fillRect(0, -b * 0.74, d, 0.85);
        g.translate(d, 0); rays(g, 6, 16 + b, 3, k, 0);
      } else if (e.style === 'wing') {
        g.rotate(-Math.PI / 2);
        spike(g, -11, 15, 8, k); spike(g, -5, -34, 3, '#49cfff');
        spike(g, -10, 10, 4, '#fff');
      } else if (e.style === 'meteor') {
        g.globalAlpha = 0.84;
        g.translate(-90 * (1 - t), -480 * (1 - t)); g.rotate(1.39);
        spike(g, -116, 12, 10, '#ff7927'); spike(g, -75, 6, 6, '#ffedbd');
        ring(g, 8, '#fff', 2);
      } else if (e.style === 'well' || e.style === 'rift') {
        g.rotate(t * 3);
        g.globalCompositeOperation = 'source-over';
        var horizon = g.createRadialGradient(0, 0, 0, 0, 0, r);
        horizon.addColorStop(0, '#000007'); horizon.addColorStop(0.21, '#111631');
        horizon.addColorStop(0.24, k); horizon.addColorStop(0.37, k + '45'); horizon.addColorStop(1, k + '00');
        g.fillStyle = horizon; g.fillRect(-r, -r, 2 * r, 2 * r);
        g.globalCompositeOperation = 'lighter';
        for (var j = 0; j < 8; j++) {
          ring(g, r * (0.22 + 0.7 * ((1 + j / 8 - t) % 1)), k, 2.5 - 0.18 * j, j * 1.95 + 3 * t, 1.53);
        }
        g.scale(1, 0.21); ring(g, 0.72 * r, '#bdfaff', 4);
      } else if (e.style === 'slash') {
        for (j = 0; j < 3; j++) {
          g.rotate(1.86); ring(g, o, j === 1 ? '#fff' : k, 8 * (1 - t), t * 4, 1.8);
        }
      } else if (e.style === 'shield' || e.style === 'graze') {
        g.rotate(t * 1.8);
        for (j = 0; j < 6; j++) {
          ring(g, o, k, 3.4, j * tau / 6, 0.8);
          ring(g, o * 0.92, '#fff', 1.1, j * tau / 6, 0.32);
        }
      } else {
        var big = e.style === 'shatter' || e.style === 'ultimate';
        g.rotate(e.y + t * 0.3);
        ring(g, o, k, 3.7 * (1 - t));
        ring(g, o * 0.85, '#fff', 1.25 * (1 - t));
        rays(g, big && !quiet ? 35 : 10, o, big ? 2.8 : 1.45, k, 0.42 + t * 0.3);
        if (big) {
          spike(g, -o * 1.6, o * 1.6, 6 * (1 - t), '#fff');
          rays(g, 8, o * 0.75, 7 * (1 - t), k, 0);
        }
        if (e.style === 'shatter' && !quiet) {
          g.globalCompositeOperation = 'source-over';
          for (j = 0; j < 14; j++) {
            g.rotate(2.4);
            var gap = o * (0.31 + (j % 6) / 10);
            spike(g, gap, gap + 21, 4, '#402432');
            spike(g, gap, gap + 14, 2, '#ff9948');
          }
        }
      }
      g.restore();
    }
  }

  function elite(g, enemy, x, y, ox, time) {
    var warp = enemy.elite === 'warp', split = enemy.elite === 'split';
    var color = warp ? '#d792ff' : split ? '#ffb458' : '#7fffee';
    g.save(); g.translate(x, y);
    if (enemy.warpTarget !== null) {
      g.save(); g.translate(enemy.warpTarget - ox - x, 0);
      ring(g, 21, color, 2); g.restore();
    }
    var r = enemy.radius + 7;
    for (var j = 0; j < 3; j++) ring(g, r, color, enemy.guard ? 3 : 1.4, time * 3 + j * tau / 3, 1.5);
    g.fillStyle = color; g.textAlign = 'center'; g.font = 'bold 10px system-ui';
    g.fillText(warp ? '점멸' : split ? '분열' : enemy.guard ? '실드 ' + enemy.guard : '노출', 0, -r - 3);
    g.restore();
  }
  return { emit: emit, update: update, draw: draw, elite: elite, ring: ring, rays: rays };
})();
