/* 일곱 전장의 바닥과 보스 기체. 로컬 이미지의 디코딩이 끝나기 전에도 게임은 진행된다. */
window.IronGame.Stages = (function () {
  'use strict';

  var paths = {
    city: 'art/city.webp', factory: 'art/factory.webp', void: 'art/void.webp',
    sea: 'art/sea.webp', sky: 'art/sky.webp', ruins: 'art/ruins.webp',
    rift: 'art/rift.webp', talon: 'art/talon.webp', crusher: 'art/crusher.webp',
    reef: 'art/reef.webp', dread: 'art/dread.webp', volt: 'art/volt.webp',
    citadel: 'art/citadel.webp', stalker: 'art/stalker.webp', furnace: 'art/furnace.webp',
    lance: 'art/lance.webp', reaper: 'art/reaper.webp', eclipse: 'art/eclipse.webp',
    nexus: 'art/nexus.webp',
    rush_carrier: 'art/assault.webp', inquisitor: 'art/twins.webp',
    vanguard: 'art/wing.webp', commander: 'art/tank.webp', sentinel: 'art/eye.webp',
    interceptorPortrait: 'art/interceptor-portrait.webp', interceptorFlight: 'art/interceptor-flight.webp',
    kizaruPortrait: 'art/kizaru-portrait.webp', kizaruFlight: 'art/kizaru-flight.webp',
    gojoPortrait: 'art/gojo-portrait.webp', gojoFlight: 'art/gojo-flight.webp'
  };
  var images = {};
  var surfaces = {};
  Object.keys(paths).forEach(function (key) {
    var image = document.createElement('img');
    image.src = paths[key];
    images[key] = image;
  });

  // 연속으로 그릴 타일의 양 끝을 미리 포갠다. 프레임마다 전장을 재합성하지 않는다.
  function surface(key) {
    if (surfaces[key]) return surfaces[key];
    var image = hull(key);
    if (!image) return null;
    var tile = document.createElement('canvas');
    tile.width = image.naturalWidth;
    var blend = Math.floor(image.naturalHeight * 0.13);
    tile.height = image.naturalHeight - blend;
    var g = tile.getContext('2d');
    g.drawImage(image, 0, 0);
    var fade = g.createLinearGradient(0, 0, 0, blend);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(1, '#000');
    g.save();
    g.beginPath();
    g.rect(0, 0, tile.width, blend);
    g.clip();
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade;
    g.fillRect(0, 0, tile.width, blend);
    g.restore();
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(image, 0, -tile.height);
    surfaces[key] = tile;
    return tile;
  }

  function draw(g, w, h, ox, oy, state, quiet) {
    var key = window.IronGame.Data.CHAPTERS[state.chapter].art;
    var image = surface(key);
    g.fillStyle = '#071324';
    g.fillRect(0, 0, w, h);
    var cameraX = ox + w / 2;
    if (image) {
      var width = w + 24;
      var height = width * image.height / image.width;
      var start = (state.scroll - 12 - oy) % height;
      if (start > 0) start -= height;
      for (var top = start; top < h; top += height) {
        g.drawImage(image, -12 - cameraX, top, width, height + 0.5);
      }
      g.fillStyle = state.chapter === 1 ? '#0209144f' : '#01081730';
      g.fillRect(0, 0, w, h);
    }
    if (quiet) return;
    // 가까운 창문 반사광·불티·별은 지면보다 빠르게 이동한다.
    g.save();
    var tint = window.IronGame.Data.CHAPTERS[state.chapter].color;
    var phase = state.scroll / 208 + state.chapter;
    var light = g.createLinearGradient(0, 0, w, h);
    light.addColorStop(0, tint + '33');
    light.addColorStop(0.5 + Math.sin(phase) * 0.3, '#07142800');
    light.addColorStop(1, '#020817a8');
    g.fillStyle = light; g.fillRect(0, 0, w, h);
    g.fillStyle = tint;
    if (state.chapter === 3 || state.chapter === 2) {
      for (var c = 0; c < 5; c++) {
        var cloud = (c * 283 + state.scroll * 1.5) % (h + 360) - 180;
        var mist = g.createRadialGradient(c % 2 * w, cloud, 0, c % 2 * w, cloud, 172);
        mist.addColorStop(0, '#f4fdff35'); mist.addColorStop(1, '#d5e4ff00');
        g.fillStyle = mist; g.fillRect(0, cloud - 180, w, 360);
      }
      g.fillStyle = tint;
    }
    for (var i = 0; i < 49; i++) {
      var depth = (i % 7) / 7;
      var x = (i * 151.7) % w;
      var y = (i * 95.3 + state.scroll * (1.5 + depth * 2)) % (h + 12);
      g.globalAlpha = (0.08 + depth * 0.45) * (Math.abs(x - w * 0.5) < 116 ? 0.48 : 1);
      if (state.chapter === 4 || state.chapter === 1) {
        x += 12 * Math.sin(y * 0.023);
        y = h - y;
      }
      if (state.chapter === 6) x += Math.sin(y / 42 + phase) * 20;
      g.fillRect(x - cameraX, y - oy, 0.6 + depth, state.chapter === 0 ? 7 + depth * 17 : 2 + depth * 3);
    }
    g.restore();
  }

  function hull(id) {
    var sprite = images[id];
    // naturalWidth is available as soon as the header is parsed, before drawImage has pixels.
    return sprite && sprite.complete && sprite.naturalWidth ? sprite : null;
  }

  function onArtReady(id, useImage) {
    var image = images[id];
    if (!image) return;
    if (hull(id)) useImage(image);
    else image.addEventListener('load', function () { useImage(image); }, { once: true });
  }

  function drawRails(g, rails, ox, h) {
    if (!rails.length) return;
    g.save();
    for (var i = 0; i < rails.length; i++) {
      var lane = rails[i];
      var x = lane.x - ox, left = x - lane.width / 2;
      var firing = lane.remaining <= 0;
      var progress = 1 - Math.max(0, lane.remaining) / window.IronGame.Data.FLIGHT.railWarning;
      g.fillStyle = firing ? '#ff4161be' : '#ff284044';
      g.fillRect(left, 0, lane.width, h);
      g.fillStyle = firing ? '#fff7c9' : '#ff6373';
      g.fillRect(left, 0, 1.8, h);
      g.fillRect(left + lane.width - 1.8, 0, 1.8, h);
      if (firing) {
        g.globalAlpha = Math.max(0, 1 + lane.remaining / 0.24);
        g.fillRect(x - 11, 0, 22, h);
        g.globalAlpha = 1;
      } else {
        g.strokeStyle = progress > 0.75 ? '#ffefad' : '#ff6b74';
        g.lineWidth = 2.2;
        g.beginPath();
        for (var y = progress * 86; y < h; y += 43) {
          g.moveTo(x - 7, y); g.lineTo(x, y + 7); g.lineTo(x + 7, y);
        }
        g.stroke();
        g.fillStyle = '#ff757889';
        g.fillRect(x - 20 * progress, 0, 40 * progress, h);
      }
    }
    g.restore();
  }

  return { draw: draw, hull: hull, onArtReady: onArtReady, drawRails: drawRails };
})();
