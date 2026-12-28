/* 새 전장의 정적 지형은 첫 방문에 한 번만 그린다. 실제 이동 효과와 위험 판정은 game.js가 담당한다. */
window.IronGame.Stages = (function () {
  'use strict';
  var tiles = {};
  var tau = 2 * Math.PI;
  function noise(n) {
    var v = Math.sin(n * 67.241 + 31.213) * 15239.312;
    return v - Math.floor(v);
  }
  function tile(name, size, draw) {
    if (!tiles[name]) {
      var c = document.createElement('canvas');
      c.width = c.height = size;
      draw(c.getContext('2d'), size);
      tiles[name] = c;
    }
    return tiles[name];
  }
  function repeat(g, image, w, h, dx, dy) {
    var x = Math.round(dx), y = Math.round(dy);
    for (var i = -(x % image.width + image.width) % image.width; i < w; i += image.width) {
      for (var j = -(y % image.height + image.height) % image.height; j < h; j += image.height) g.drawImage(image, i, j);
    }
  }
  function box(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }
  function circle(g, x, y, r, color) {
    g.beginPath(); g.arc(x, y, r, 0, tau);
    g.fillStyle = color; g.fill();
  }
  function line(g, d, color, width) {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke(new Path2D(d));
  }
  function glow(g, x, y, r, color) {
    var gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color.slice(0, 7) + '00');
    box(g, gradient, x - r, y - r, r * 2, r * 2);
  }
  function shade(g, y, h, colors) {
    var v = g.createLinearGradient(0, y, 0, y + h);
    colors.forEach(function (c, i) { v.addColorStop(i / (colors.length - 1), c); });
    return v;
  }

  function foundry(g, size) {
    box(g, '#141722', 0, 0, size, size);
    var x, y, i, j;
    for (y = 0; y < size; y += 64) {
      for (x = 0; x < size; x += 64) {
        box(g, '#242936', x + 1, y, 62, 63);
        box(g, '#191d28', x + 2, y + 1, 61, 61);
        for (j = 0; j < 4; j++) circle(g, x + 5 + j % 2 * 54, y + 5 + (j >> 1) * 54, 1.5, '#35363c');
        if ((x + y) % 192 === 0) {
          for (j = 0; j < 8; j++) box(g, '#0e111b', x + 15, y + 15 + 5 * j, 34, 3);
        }
      }
    }
    // 각 열의 배관과 고온 냉각수를 서로 다른 높이로 배치한다.
    for (x = 0; x < size; x += 256) {
      box(g, '#090f19', x + 26, 0, 50, size);
      for (i = 0; i < 3; i++) {
        var px = x + 28 + i * 16;
        var metal = g.createLinearGradient(px, 0, px + 14, 0);
        metal.addColorStop(0, '#1a1f26'); metal.addColorStop(0.26, '#4f5864'); metal.addColorStop(1, '#0c121b');
        box(g, metal, px, 0, 14, size);
        for (y = 0; y < size; y += 82) box(g, '#0c131f', px - 1, y + 36, 16, 7);
      }
      box(g, '#a0521a', x + 49, 0, 4, size);
    }
    for (y = 0; y < size; y += 256) {
      // 반경과 경계는 onBelt의 월드 좌표와 일치한다.
      box(g, '#080b12', 0, y + 76, size, 80);
      box(g, '#694129', 0, y + 82, size, 68);
      for (x = 0; x < size; x += 16) {
        box(g, '#322829', x + 1, y + 84, 15, 64);
        box(g, '#211f27', x + 3, y + 85, 13, 62);
        box(g, '#ca842d', x + 1, y + 79, 8, 2);
        box(g, '#ca842d', x + 1, y + 152, 8, 2);
      }
      for (x = 0; x < size; x += 256) {
        g.save();
        g.translate(x + 147 + (y ? 48 : 0), y + 206);
        circle(g, 0, 0, 54, '#0b101c');
        circle(g, 0, 0, 49, '#3a3941');
        circle(g, 0, 0, 45, '#10131f');
        for (i = 0; i < 20; i++) {
          g.rotate(tau / 20);
          box(g, i % 5 ? '#596171' : '#cf7b28', -3, -47, 7, 14);
        }
        circle(g, 0, 0, 33, '#090f19');
        circle(g, 0, 0, 29, '#cb581b');
        circle(g, 0, 0, 26, '#622619');
        for (j = 0; j < 6; j++) {
          g.rotate(tau / 6);
          line(g, 'M0 -12Q-14 -19 -10 -27', '#ffad3d', 4);
        }
        circle(g, 0, 0, 10, '#ffb64f');
        glow(g, 0, 0, 82, '#ff851d69');
        g.restore();
      }
    }
    box(g, '#09091c43', 0, 0, size, size);
  }

  function factory(g, w, h, ox, oy, t) {
    repeat(g, tile('foundry', 512, foundry), w, h, ox, oy);
    g.fillStyle = '#ffb63f60';
    var arrows = new Path2D();
    for (var y = Math.floor((oy - 140) / 256) * 256 + 116 - oy; y < h + 32; y += 256) {
      for (var x = (45 * t - ox) % 80 - 80; x < w; x += 80) {
        arrows.moveTo(x, y - 12); arrows.lineTo(x + 9, y - 12); arrows.lineTo(x + 22, y);
        arrows.lineTo(x + 9, y + 12); arrows.lineTo(x, y + 12); arrows.lineTo(x + 13, y);
        arrows.closePath();
      }
    }
    g.fill(arrows);
    for (var i = 0; i < 12; i++) {
      var age = (t * 0.43 + noise(i)) % 1;
      var sx = (i * 136 - ox % 768 + 768) % 768;
      var sy = (i * 97 - oy % 1024 + 1024) % 1024 - age * 90;
      g.globalAlpha = (1 - age) * 0.14;
      g.drawImage(tile('steam', 96, function (c) { glow(c, 48, 48, 48, '#bddefc'); }), sx - 40, sy, 80 + 44 * age, 70);
    }
    g.globalAlpha = 1;
  }

  function clouds(g, size) {
    for (var i = 0; i < 85; i++) {
      var x = size * noise(i + 19), y = size * noise(i + 121);
      for (var j = 0; j < 15; j++) {
        var u = x + 150 * (noise(i * 19 + j) - 0.5);
        var v = y + 74 * (noise(j * 23 + i) - 0.5);
        var r = 20 + 46 * noise(i * 31 + j);
        for (var dx = -size; dx <= size; dx += size) {
          for (var dy = -size; dy <= size; dy += size) {
            if (u + dx < -r || v + dy < -r || u + dx > size + r || v + dy > size + r) continue;
            var c = g.createRadialGradient(u + dx, v + dy - r * 0.16, r * 0.12, u + dx, v + dy, r);
            c.addColorStop(0, '#bcecff51'); c.addColorStop(0.62, '#83bbd934'); c.addColorStop(1, '#92acc500');
            circle(g, u + dx, v + dy, r, c);
          }
        }
      }
    }
  }

  function fleet(g, size) {
    for (var i = 0; i < 4; i++) {
      g.save();
      g.translate(i % 2 === 0 ? 150 : size - 148, i < 2 ? 142 : size - 194);
      g.rotate(i % 2 === 0 ? -0.17 : 0.18);
      var scale = [0.84, 0.57, 0.48, 1][i];
      g.scale(scale, scale);
      var hull = new Path2D('M-25 -127H25L41 -96L34 -24L54 27L43 98L20 128H-30L-56 65L-35 -25Z');
      g.save();
      g.translate(18, 32); g.fillStyle = '#0713215e'; g.fill(hull); g.restore();
      g.fillStyle = '#233c54'; g.fill(hull);
      g.strokeStyle = '#9bcdde'; g.lineWidth = 2; g.stroke(hull);
      for (var side = -1; side <= 1; side += 2) {
        for (var j = 0; j < 2; j++) {
          var x = side * 71, y = j === 0 ? -62 : 51;
          box(g, '#1d3c58', x - 15 - 23 * side, y - 15, 30, 30);
          circle(g, x, y, 31, '#6f9aad');
          circle(g, x, y, 27, '#0c1f36');
          g.save(); g.translate(x, y);
          for (var n = 0; n < 12; n++) { g.rotate(tau / 12); box(g, '#396482', -2, 6, 6, 18); }
          circle(g, 0, 0, 8, '#4cc6de'); glow(g, 0, 0, 35, '#31ecff80'); g.restore();
        }
      }
      box(g, '#0f2940', -20, -105, 40, 210);
      box(g, '#a4dcec', -19, -97, 2, 195);
      box(g, '#a4dcec', 17, -97, 2, 195);
      for (j = -5; j <= 5; j++) box(g, '#fcda8d', -1, j * 17, 2, 9);
      for (j = 0; j < 4; j++) box(g, '#b9d8e6', -13, -100 + 4 * j, 26, 2);
      box(g, '#466782', 22, 5, 17, 46);
      box(g, '#79abc9', 27, 10, 14, 25);
      box(g, '#58eaff', 28, 10, 12, 3);
      g.restore();
    }
  }
  function sky(g, w, h, ox, oy, t) {
    box(g, shade(g, 0, h, ['#0c294d', '#37799f', '#0d2f50']), 0, 0, w, h);
    var cloud = tile('cloud', 704, clouds);
    g.globalAlpha = 0.55;
    repeat(g, cloud, w, h, ox * 0.25 + t * 5, oy * 0.25 - t * 9);
    g.globalAlpha = 0.8;
    repeat(g, tile('fleet', 640, fleet), w, h, ox * 0.69 + 42, oy * 0.69 + t * 19);
    g.globalAlpha = 0.4;
    repeat(g, cloud, w, h, 142 + ox * 1.08 - t * 12, 350 + oy * 1.08 - t * 28);
    g.globalAlpha = 1;
    box(g, '#050f27a1', 0, 0, w, h);
  }

  function ruins(g, size) {
    box(g, '#141420', 0, 0, size, size);
    for (var x = 0; x < size; x += 160) {
      for (var y = 0; y < size; y += 160) {
        var n = x * 7 + y;
        box(g, '#625153', x + 146, y + 2, 1.5, 155);
        box(g, '#413138', x, y + 148, 155, 1.5);
        g.save();
        g.translate(x + 72, y + 72);
        g.rotate((noise(n + 3) - 0.5) * 0.32);
        var w = 62 + Math.round(noise(n + 1) * 48);
        var h = 60 + Math.round(noise(n + 2) * 56);
        box(g, '#0d0e18', -w / 2, -h / 2, w, h);
        for (var j = 0; j < 3; j++) {
          box(g, '#41353b', -w / 2 + j * 4, -h / 2 + j * 4, w - j * 8, h - j * 8);
          box(g, '#24232d', -w / 2 + j * 4 + 2, -h / 2 + j * 4 + 2, w - j * 8 - 4, h - j * 8 - 4);
        }
        for (j = 0; j < h - 12; j += 8) box(g, j % 24 ? '#6c4742' : '#ff9337', w / 2, j - h / 2 + 4, 2, 4);
        var hole = new Path2D('M1 -12L9 -21L9 -12L35 -2L11 0L17 13L9 11L-3 29L-6 14L-29 18L-20 7L-39 -7L-21 -7L-14 -25Z');
        g.fillStyle = '#0d0b15'; g.fill(hole);
        glow(g, -2, 3, 45, '#ea542761');
        for (j = 0; j < 8; j++) box(g, '#e97334', noise(n + j) * 24 - 12, noise(n - j) * 16 - 8, 2, 2);
        g.restore();
      }
    }
    for (var i = 0; i < 1400; i++) {
      var c = ['#746269','#4a474b','#100e15','#dc6738'][i % 4];
      box(g, c, noise(i + 8120) * size, noise(i) * size, i % 3 + 0.3, i % 2 + 0.4);
    }
    var rifts = ['M120 0L132 81L195 153L164 208L189 254L134 309L117 390L53 469L111 545L120 640',
      'M0 294L58 269L134 309L198 290L321 358L361 361L448 282L532 316L640 294',
      'M455 0L514 107L489 175L448 282L469 365L446 442L497 511L455 640'];
    rifts.forEach(function (path) {
      line(g, path, '#da3c1224', 44);
      line(g, path, '#421317', 18);
      line(g, path, '#b43215', 10);
      line(g, path, '#ed6421', 4);
      line(g, path, '#ffc272', 1.3);
    });
    box(g, '#140f23a1', 0, 0, size, size);
  }

  function stars(g, size) {
    box(g, '#070c22', 0, 0, size, size);
    glow(g, 275, 180, 180, '#211c4e');
    glow(g, 140, 380, 125, '#152244');
    for (var i = 0; i < 410; i++) {
      var x = noise(i) * size, y = noise(i + 999) * size;
      if (i % 43 === 0) {
        glow(g, x, y, 9, '#6685ef88');
        box(g, '#7d93ed77', x - 5, y, 10, 0.65);
        box(g, '#7d93ed77', x, y - 5, 0.65, 10);
      }
      circle(g, x, y, noise(i + 77) + 0.23, i % 5 ? '#8eb3ff75' : '#d9f4ff');
    }
  }
  function earth(g, size) {
    var r = size / 2 - 34, t = size / 2;
    g.translate(t, t);
    var air = g.createRadialGradient(0, 0, r - 16, 0, 0, t);
    air.addColorStop(0, '#287dff'); air.addColorStop(0.40, '#57dfff');
    air.addColorStop(0.64, '#2576ff52'); air.addColorStop(1, '#2c50ff00');
    circle(g, 0, 0, t, air);
    circle(g, 0, 0, r, '#16488b');
    g.clip();
    // 해안과 구름은 원형 마스크 안에 여러 크기의 군집으로 구워 둔다.
    for (var i = 0; i < 18; i++) {
      var x = (noise(i + 3) - 0.5) * 2 * r, y = (noise(i + 6) - 0.5) * 2 * r;
      for (var j = 0; j < 260; j++) {
        var a = j * (tau / 260);
        var radius = 89 + 25 * Math.cos(9 * a) + 30 * Math.sin(3 * a) - noise(j + 10) * 110;
        var u = x + Math.cos(a) * radius, v = y + Math.sin(a) * radius;
        circle(g, u, v, 13 * noise(j * 3 + i), '#327783c7');
        if (j % 2) circle(g, u + 4, v - 5, 8 * noise(j + i), '#54927c99');
        if (j % 4 === 0) {
          circle(g, u, v, 1.2, '#fff6b9');
          glow(g, u, v, 6, '#ffdf7366');
        }
      }
    }
    for (i = 0; i < 48; i++) {
      x = noise(i + 101) * 2 * r - r;
      y = noise(i + 98) * 2 * r - r;
      for (j = 0; j < 65; j++) {
        var q = j / 9;
        var xp = x + Math.cos(q) * j * 1.9 + 25 * noise(i + j);
        var yp = y + Math.sin(q) * j * 0.84 + 10 * noise(i - j);
        g.beginPath();
        g.ellipse(xp, yp, 9 + noise(j + i) * 19, 3 + noise(j * i) * 9, Math.cos(q), 0, tau);
        g.fillStyle = '#d3ecff37'; g.fill();
      }
    }
    var shadeSide = g.createRadialGradient(-246, -292, 0, -131, -259, r * 1.8);
    shadeSide.addColorStop(0, '#6eaeff44'); shadeSide.addColorStop(0.52, '#09143174');
    shadeSide.addColorStop(0.7, '#03071ad9'); shadeSide.addColorStop(1, '#02051df8');
    box(g, shadeSide, -t, -t, size, size);
    var edge = g.createRadialGradient(0, 0, r - 100, 0, 0, r);
    edge.addColorStop(0, '#137bff00'); edge.addColorStop(0.86, '#35bcff66'); edge.addColorStop(1, '#a1ffff');
    circle(g, 0, 0, r, edge);
  }
  function orbit(g, w, h, ox, oy, t) {
    repeat(g, tile('stars', 512, stars), w, h, ox * 0.18, oy * 0.18);
    var diameter = Math.max(w * 1.57, h * 0.87);
    g.save();
    g.translate(w * 0.78 - Math.sin(ox / 550) * w * 0.1, h * 0.76 - Math.sin(oy / 550) * h * 0.08);
    g.rotate(Math.sin(t * 0.06) * 0.12);
    g.globalAlpha = 0.64;
    g.drawImage(tile('planet', 840, earth), -diameter / 2, -diameter / 2, diameter, diameter);
    g.strokeStyle = '#95ccff52';
    for (var i = 0; i < 2; i++) {
      g.rotate(0.42);
      g.beginPath(); g.ellipse(0, 0, diameter * 0.73, diameter * (0.12 + i * 0.09), 0, 0, tau); g.stroke();
      var a = t * (i ? 0.23 : -0.21);
      var x = Math.cos(a) * diameter * 0.73, y = Math.sin(a) * diameter * (0.12 + i * 0.09);
      box(g, '#417ab8', x - 24, y - 4, 48, 8);
      box(g, '#dddffb', x - 4, y - 7, 8, 14);
    }
    g.restore();
    box(g, '#03092054', 0, 0, w, h);
  }
  function draw(g, w, h, ox, oy, state, quiet) {
    var t = quiet ? 0 : state.time;
    g.save();
    if (state.chapter === 1) factory(g, w, h, ox, oy, t);
    if (state.chapter === 2) sky(g, w, h, ox, oy, t);
    if (state.chapter === 3) {
      repeat(g, tile('ruins', 640, ruins), w, h, ox, oy);
      for (var i = 0; i < 52; i++) {
        var dx = (noise(i) * w + Math.sin(t + i) * 15 - ox * 0.3) % w;
        var dy = (noise(i + 98) * h - t * (30 + i % 4 * 12) - oy * 0.6) % h;
        box(g, i % 3 ? '#ff8a3866' : '#ffc37b94', (dx + w) % w, (dy + h) % h, 1.3, 3);
      }
    }
    if (state.chapter === 4) orbit(g, w, h, ox, oy, t);
    if (state.endless) {
      box(g, '#4f0e782c', 0, 0, w, h);
      g.translate(w / 2, h / 2);
      g.rotate(t * 0.15);
      for (var n = 0; n < 5; n++) {
        g.rotate(tau / 5);
        line(g, 'M20 -188L-15 -232L23 -245L9 -275L52 -410', '#bc80ff58', 2);
      }
    }
    g.restore();
  }
  return { draw: draw };
})();
