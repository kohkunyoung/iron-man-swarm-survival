/* 7개국 실존 지형과 16종 현존·차세대 기함 원화. 화면 폭이 넓어도 좌우 빈틈 없이 타일을 확장한다. */
window.IronGame.Stages = (function () {
  'use strict';

  var paths = {
    title: 'art/title.png', yasakani:'art/yasakani.webp', usa_ocean:'art/usa_ocean.webp',
    kor: 'art/kor.webp', usa: 'art/usa.webp', jpn: 'art/jpn.webp',
    chn: 'art/chn.webp', rus: 'art/rus.webp', eur: 'art/eur.webp', isr: 'art/isr.webp',
    kor_aegis: 'art/kor_aegis.webp', kor_arsenal: 'art/kor_arsenal.webp',
    usa_abrams: 'art/usa_abrams.webp', usa_f47: 'art/usa_f47.webp',
    usa_harbor: 'art/usa_harbor.webp', usa_air: 'art/usa_air.webp', usa_sky: 'art/usa_sky.webp',
    usa_stryker: 'art/usa_stryker.webp', usa_bradley: 'art/usa_bradley.webp',
    usa_burke: 'art/usa_burke.webp', usa_hornet: 'art/usa_hornet.webp',
    usa_raptor: 'art/usa_raptor.webp', usa_valkyrie: 'art/usa_valkyrie.webp',
    usa_cargo: 'art/usa_cargo.webp', kizaruReaction: 'art/kizaru-reaction.webp',
    usa_raider: 'art/usa_raider.webp', usa_ford: 'art/usa_ford.webp',
    jpn_izumo: 'art/jpn_izumo.webp', jpn_asev: 'art/jpn_asev.webp',
    chn_sichuan: 'art/chn_sichuan.webp', chn_fujian: 'art/chn_fujian.webp',
    rus_nakhimov: 'art/rus_nakhimov.webp', rus_belgorod: 'art/rus_belgorod.webp',
    eur_pang: 'art/eur_pang.webp', eur_fcas: 'art/eur_fcas.webp',
    isr_saar: 'art/isr_saar.webp', isr_ironbeam: 'art/isr_ironbeam.webp',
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
    return sprite && sprite.complete && sprite.naturalWidth ? sprite : null;
  }

  function onArtReady(id, useImage) {
    var image = images[id];
    if (!image) return;
    if (hull(id)) useImage(image);
    else image.addEventListener('load', function () { useImage(image); }, { once: true });
  }

  function tileMap(g,image,w,h,scroll) {
    const colW=w<=560 ? w : Math.round(Math.min(540,Math.max(420,h*.62)));
    const colH=Math.round(colW*image.height/image.width);
    const offset=Math.floor(scroll%colH);
    const centerX=Math.round((w-colW)/2);
    const firstK=-Math.ceil(centerX/colW), lastK=Math.ceil((w-centerX)/colW)-1;
    for (let k=firstK;k<=lastK;k++) {
      const x=centerX+k*colW, flip=Math.abs(k)%2===1;
      g.save();
      g.translate(x+(flip?colW:0),0);
      if (flip) g.scale(-1,1);
      for (let y=offset-colH;y<h;y+=colH) g.drawImage(image,0,y,colW,colH);
      g.restore();
    }
  }
  // Cache a feathered end tile per viewport. Only water blends into water.
  // The harbor walls end cleanly at the two striped breakwaters.
  let outlet;
  function harborExit(harbor,w,h,offset) {
    if (outlet && outlet.width===w && outlet.height===h+145 && outlet.offset===offset) return outlet;
    const tile=document.createElement('canvas');
    tile.width=w;tile.height=h+145;tile.offset=offset;
    const c=tile.getContext('2d');
    c.imageSmoothingEnabled=false;
    tileMap(c,harbor,w,h+145,offset);
    c.globalCompositeOperation='destination-out';
    const fade=c.createLinearGradient(0,0,0,144);
    fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
    c.fillStyle=fade;
    c.fillRect(w*.22,0,w*.56,145);
    outlet=tile;
    return tile;
  }

  // The mouth of the channel passes down the screen. Hold open water through
  // the approach, battle, sinking and departure, including skipped cinematics.
  function navalRoute(g,state,harbor,w,h) {
    const t=state.phase==='wave' ? Math.min(1,Math.max(0,(state.clock-state.waveLength+4.6)/4)) : 1;
    const ocean=surface('usa_ocean');
    if (!t || !ocean) { tileMap(g,harbor,w,h,state.scroll);return; }
    tileMap(g,ocean,w,h,state.scroll);
    if (t>=1) return;
    const y=(h+230)*t-145;
    const offset=Math.round(state.scroll-4*state.map.speed*t+145);
    g.drawImage(harborExit(harbor,w,h,offset),0,Math.round(y));
    // Taper both breakwaters at the exit, with navigation lights and spray.
    for (const side of [0,1]) {
      g.save();g.translate(side*w,y);if (side) g.scale(-1,1);
      const pier=w*.22;
      for (const [dy,height,color] of [[-9,22,'#072747'],[-9,14,'#8caabc'],[-9,3,'#efffff'],[2,4,'#465575']]) {
        g.fillStyle=color;g.fillRect(0,dy,pier,height);
      }
      for (let x=2;x<pier-5;x+=13) {
        g.fillStyle='#222842';g.fillRect(x,-3,11,5);
        g.fillStyle='#ffb532';g.fillRect(x,-3,5,5);
      }
      g.fillStyle='#0c1935';g.fillRect(pier-18,-41,11,36);
      for (let i=0;i<3;i++) {
        g.fillStyle=i===1?'#ff5432':'#fffddd';g.fillRect(pier-16,-32+i*9,7,7);
      }
      g.fillStyle=side?'#ff2744':'#35ff96';g.fillRect(pier-20,-46,15,8);
      g.fillStyle='#fff';g.fillRect(pier-16,-45,7,4);
      for (let i=1;i<=32;i++) {
        const x=(i*17)%pier;
        g.fillStyle=i%3?'#73d4ff':'#ffffff';
        g.fillRect(x,-16-i%7+Math.sin(state.time*7+i)*4,3+i%6,2);
      }
      g.restore();
    }
  }

  function draw(g,state) {
    const D=window.IronGame.Data;
    const w=g.canvas?.width || D.WIDTH, h=g.canvas?.height || D.HEIGHT;
    const key=state.sector?.art || state.map.art;
    const sky=key==='usa_sky' && hull(key);
    const image=sky ? null : surface(key);
    g.fillStyle='#080e24';
    g.fillRect(0,0,w,h);
    if (sky) {
      // 성층권 지평선은 하나만 남기고 구름 위를 천천히 이동한다.
      const scale=Math.max(w/sky.width, (h+92)/sky.height);
      const dw=Math.ceil(sky.width*scale), dh=Math.ceil(sky.height*scale);
      g.drawImage(sky,Math.floor((w-dw)/2),Math.floor((h-dh)*.58+24*Math.sin(state.scroll*.002)),dw,dh);
    } else if (image) {
      if (key==='usa_harbor') navalRoute(g,state,image,w,h);
      else tileMap(g,image,w,h,state.scroll);
    }
    const combat=state.boss || state.phase==='approach';
    g.fillStyle=key==='usa_harbor' ? (combat?'#00234929':'#0039630a') : (combat?'#03051a72':'#04051c3c');
    g.fillRect(0,0,w,h);
    if (state.reduced || key==='usa_harbor') return;
    const stars=Math.max(36,Math.round(36*w/420));
    for (let i=0;i<stars;i++) {
      const x=(i*121)%w, y=(i*89+state.scroll*(1.36+i%3))%(h+12);
      g.fillStyle=['#83cffc58','#ffc55372','#cfffff38'][i%3];
      g.fillRect(x,Math.floor(y)-9,1,i%4===0 ? 8:2);
    }
  }
  return {draw, hull, onArtReady, paths};
})();
