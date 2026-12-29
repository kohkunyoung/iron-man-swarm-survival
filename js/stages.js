/* 일곱 전장의 바닥과 보스 기체. 로컬 이미지의 디코딩이 끝나기 전에도 게임은 진행된다. */
window.IronGame.Stages = (function () {
  'use strict';

  var paths = {
    title: 'art/title.png',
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

  function draw(g,state) {
    const {WIDTH:w, HEIGHT:h}=window.IronGame.Data;
    const image=surface(state.map.art);
    g.fillStyle='#080e24';
    g.fillRect(0,0,w,h);
    if (image) {
      const height=Math.round(w*image.height/image.width);
      const offset=Math.floor(state.scroll%height);
      for (let y=offset-height;y<h;y+=height) g.drawImage(image,0,y,w,height);
    }
    g.fillStyle=state.boss?'#03051a88':'#04051c52';
    g.fillRect(0,0,w,h);
    if (state.reduced) return;
    for (let i=0;i<41;i++) {
      const x=(i*121)%w, y=(i*89+state.scroll*(1.36+i%3))%(h+12);
      g.fillStyle=['#83cffc70','#ffc55396','#cfffff46'][i%3];
      g.fillRect(x,Math.floor(y)-9,1,i%4===0 ? 9:2);
    }
  }
  return {draw, hull, onArtReady, paths};
})();
