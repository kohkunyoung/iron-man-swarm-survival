/* 화면 비율에 맞춘 정수 픽셀 버퍼. 국가별 실존 전투기·무인기 도트와 기습 무기 예고선을 렌더링한다. */
'use strict';
window.IronGame.Renderer = (function ({Data:D, Stages, Entrance, USScenes:US, WorldArt, Light, RosterArt, Tactics:T, Abilities:Skills}) {
  const Orbit=window.IronGame.OrbitalArt;
  const tau=Math.PI*2;
  const round=Math.round, sin=Math.sin, cos=Math.cos;
  let g;
  const sprites={fighters:{},heavies:{}};
  // 국가별 실존 전투기(쌍발 스텔스·카나드 델타·자폭 드론) 및 스텔스 전익 무인기(UCAV) 도트 설계도
  const grids={
    stealth:[
      '....23...','...2342..','....234..','..3.2452.','.34.23452','343223455',
      '333323456','234433466','123443344','.12233442','..1123432','....12332','......232','.......21'],
    flanker:[
      '.....23.4..','....233.41.','...24423432','..234432432','.....312432','.....214434',
      '12323323443','45232223443','34324333443','..234433446','....2334456','.....344456',
      '....2334336','...2223..34','.........24','.........13','..........2'],
    canard:[
      '.....2...','....232..','...3343..','34..2452.','443223452','334323455',
      '233333456','.23443466','..2344344','..1233432','...123432','....12332','......232','.......21'],
    harop:[
      '....22...','....232..','33..243..','44322452.','334433452','223433455',
      '.12333456','..1234466','..2344344','...123442','....12432','.....2332','......242','.......21'],
    supply:[
      '..11....33...','..34...344...','.3453..344441','.346433257773','.334434233333',
      '.324435222342','1133234223353','3422344257777','4344234224444','3343233233333',
      '2543424234333','2353233223333','2323433335777','.133242323333','..13123343322','.....11222333'],
    ucav:[
      '..........23..','........22342.','......22334432','....2233443344','..233443323454',
      '23344332233455','34433223344556','23322112344566','.111...1234554','........123443','.........12343','..........1232','...........122','............11']
  };
  const nationSchemes={
    kor:['stealth',['#263040','#4e5d73','#7d8fa8','#c9d8ea','#38d4ff','#fff59e']],
    usa:['stealth',['#2a3242','#5a677d','#92a1b8','#dce7f5','#63e6ff','#fff7ad']],
    jpn:['stealth',['#172c52','#24538f','#3b7bc4','#a9d6ff','#5df2ff','#fff59e']],
    chn:['canard',['#232a38','#444f63','#6e7c94','#bac7db','#ff5252','#ffe98a']],
    rus:['stealth',['#1e2e42','#446587','#87aecf','#e3f1fc','#ff5945','#fff39c']],
    eur:['canard',['#252e3d','#4c5a70','#7c8da6','#cdd9eb','#52e3ff','#fff5a6']],
    isr:['harop',['#383126','#6b5e49','#a39171','#e3d5b8','#ff9e3d','#fff7b2']]
  };
  function bake(kind,palette) {
    const rows=grids[kind], mid=rows[0].length-1;
    const tile=document.createElement('canvas');
    tile.width=mid*2+3; tile.height=rows.length+2;
    const c=tile.getContext('2d');
    for (const edge of [true,false]) rows.forEach((row,y)=>{
      for (let i=0;i<row.length;i++) {
        if (row[i]==='.') continue;
        c.fillStyle=edge?'#07021b':palette[Number(row[i])-1];
        for (const x of [i,mid*2-i]) c.fillRect(x+!edge,y+!edge,edge?3:1,edge?3:1);
      }
    });
    return tile;
  }
  function resize(canvas,state) {
    const rect=canvas.getBoundingClientRect?.();
    const cw=rect?.width || 0, ch=rect?.height || 0;
    const oldW=D.WIDTH, oldH=D.HEIGHT;
    if (cw>0 && ch>0) {
      const aspect=cw/ch;
      if (aspect>=D.BASE_WIDTH/D.BASE_HEIGHT) {
        D.HEIGHT=D.BASE_HEIGHT;
        D.WIDTH=Math.min(1680,Math.max(D.BASE_WIDTH,round(D.BASE_HEIGHT*aspect)));
      } else {
        D.WIDTH=D.BASE_WIDTH;
        D.HEIGHT=Math.min(940,Math.max(D.BASE_HEIGHT,round(D.BASE_WIDTH/aspect)));
      }
    } else {
      D.WIDTH=D.BASE_WIDTH;
      D.HEIGHT=D.BASE_HEIGHT;
    }
    if (canvas.width!==D.WIDTH || canvas.height!==D.HEIGHT) {
      canvas.width=D.WIDTH;
      canvas.height=D.HEIGHT;
      if (g) g.imageSmoothingEnabled=false;
    }
    if (state?.player && (oldW!==D.WIDTH || oldH!==D.HEIGHT)) {
      state.player.x=T.clamp(state.player.x*D.WIDTH/oldW,12,D.WIDTH-12);
      state.player.y=T.clamp(state.player.y*D.HEIGHT/oldH,24,D.HEIGHT-23);
      if (state.mirror) {
        state.mirror.origin={x:state.player.x,y:state.player.y};
      }
      for(const c of state.skills||[]) if (c.id==='lance' && !c.released) {
        c.x=state.player.x;c.y=state.player.y-20;c.width=Math.min(D.WIDTH*.29,132);
      }
    }
  }
  function init(canvas) {
    canvas.width=D.WIDTH; canvas.height=D.HEIGHT;
    g=canvas.getContext('2d',{alpha:false});
    g.imageSmoothingEnabled=false;
    sprites.j15=bake('flanker',['#253249','#516079','#849bbb','#dce3ec','#ee5145','#ffd878']);
    sprites.supply=bake('supply',['#391438','#761733','#e21d34','#ff7652','#ffb53f','#fff7e7','#ffde38']);
    for (const [art,[grid,pal]] of Object.entries(nationSchemes)) {
      sprites.fighters[art]=bake(grid,pal);
      sprites.heavies[art]=bake('ucav',pal);
    }
  }
  function rect(x,y,w,h,color) {
    g.fillStyle=color;
    g.fillRect(round(x),round(y),round(w),round(h));
  }
  function line(x,y,xx,yy,width,color) {
    g.beginPath(); g.moveTo(round(x),round(y)); g.lineTo(round(xx),round(yy));
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  }
  function disc(x,y,r,color) {
    g.beginPath(); g.arc(round(x),round(y),Math.max(.1,r),0,tau); g.fillStyle=color; g.fill();
  }
  function ring(x,y,r,color,width=2) {
    g.beginPath(); g.arc(round(x),round(y),Math.max(.1,r),0,tau);
    g.lineWidth=width; g.strokeStyle=color; g.stroke();
  }
  function star(x,y,r,color) {
    rect(x-1,y-r,3,r*2+1,color); rect(x-r,y-1,r*2+1,3,color);
    rect(x-2,y-2,5,5,'#fffed6');
  }
  function text(value,x,y,size,color,align='center') {
    g.font='400 '+size+'px "Russo One", "Arial Black", sans-serif';
    g.textAlign=align; g.textBaseline='middle';
    g.lineWidth=3.5; g.strokeStyle='#06021a';
    const limit=Math.max(1,D.WIDTH-16);
    g.strokeText(value,round(x),round(y),limit); g.fillStyle=color; g.fillText(value,round(x),round(y),limit);
  }
  function panel(y,height,c) {
    const W=D.WIDTH;
    rect(0,y,W,height,'#07051bee');
    for (const yy of [y,y+height-3]) {
      rect(0,yy,W,3,c);
      for (let x=0;x<W;x+=19) rect(x,yy,6,3,'#191435');
    }
  }

  // Only borrow the paintings from the naval atlas. US patrols use their
  // own formation, fire clock and target rules, independent of boss dives.
  const seaArt={attackSub:'link_sub',frigate:'link_corvette',tender:'link_lander'};
  const seaReserve={attackSub:'n3',frigate:'n5',tender:'n12'};
  const unitWidth={blue_angel:62,attackSub:26,frigate:21,tender:26,f117:64,f35c:53,f16:48,a10:67,m113:37,deck:59,stryker:38,bradley:42,burke:26,raptor:51,hornet:50,valkyrie:56,cargo:83};
  // Separate once into small textures. Hit masks are cached per texture too.
  const atlasRects={f35c:[45,29,538,568],a10:[632,27,615,570],
    m113:[143,655,340,560],f16:[668,642,543,591]};
  // A preview is a different source from the final texture. Key the cache
  // by source so a slow connection never locks a model at preview resolution.
  const unitTiles=new WeakMap(), escortTiles=new WeakMap();
  // Native coordinates within the alternate 576-square squadron atlas.
  // Fit the body to the existing hit and hardpoint geometry, never to
  // the whitespace of a tile. A second paint scheme shares no mask cache.
  const squadron={
    f35c:[28,13,149,166],a10:[204,12,167,168],f16:[404,7,143,174],
    m113:[55,202,94,159],bradley:[233,199,109,161],stryker:[423,198,103,161],
    valkyrie:[23,397,158,163],hornet:[203,388,170,179],frigate:[445,384,61,184]
  };
  function unitArt(model,livery=false) {
    const alternate=livery && squadron[model] && Stages.hull('usa_liveries');
    const region=alternate?squadron[model]:atlasRects[model];
    const src=alternate || Stages.hull(region?'usa_units':seaArt[model] || 'usa_'+model) || (seaReserve[model] && Stages.hull(seaReserve[model]));
    if (!src) return null;
    if (!unitTiles.has(src)) unitTiles.set(src,{});
    const cache=unitTiles.get(src);
    if (cache[model]) return cache[model];
    const rect=region || [0,0,src.width,src.height];
    const tile=document.createElement('canvas');
    tile.width=unitWidth[model]*2;
    tile.height=round(tile.width*rect[3]/rect[2]);
    const ctx=tile.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(src,...rect,0,0,tile.width,tile.height);
    return cache[model]=tile;
  }
  // Cache alpha silhouettes, never read back pixels or filter the full screen.
  const masks=new WeakMap();
  function unitSprite(e,art,x,y,w,h,stealthRim=false) {
    if (stealthRim && g.globalAlpha<.99) {
      g.save();
      const veil=1-g.globalAlpha;
      g.globalAlpha=veil*1.35;
      g.drawImage(silhouette(art),x-2,y-1,w+4,h+4);
      g.globalAlpha=veil*.77;
      g.drawImage(warmMask(art),x-1,y-1,w+2,h+1);
      g.restore();
    }
    g.drawImage(art,x,y,w,h);
    if (!e.flash) return;
    g.save();
    g.globalAlpha=(e.model ? .44 : .78)*e.flash/D.HIT_TIME;
    g.drawImage(warmMask(art),x,y,w,h);
    g.restore();
  }
  function warmMask(art) {
    let mask=masks.get(art);
    if (!mask) {
      mask=document.createElement('canvas');
      mask.width=art.width; mask.height=art.height;
      const c=mask.getContext('2d');
      c.drawImage(art,0,0);
      c.globalCompositeOperation='source-in';
      c.fillStyle='#fff5cd'; c.fillRect(0,0,mask.width,mask.height);
      masks.set(art,mask);
    }
    return mask;
  }
  function impact(t,o) {
    if (!t.flash || (t.hitPort && t.hitPort!==o)) return;
    const u=1-t.flash/D.HIT_TIME, r=Math.min(t.r,24);
    g.save();
    g.globalAlpha=1-u*u;
    const {x,y}=o;
    const radius=r*(.55+.85*u);
    disc(x,y,radius,'#ff9d355c');
    ring(x,y,radius,'#fff1b0',2);
    for (let j=0;j<7;j++) {
      const a=j*tau/7+.3, d=radius+(1-u)*(j%2?13:7);
      line(x+radius*.76*cos(a),y+radius*.76*sin(a),x+d*cos(a),y+d*sin(a),2,'#ffb246');
    }
    star(x,y,Math.max(2,r*(1-u)),'#fffef0');
    g.restore();
  }
  function drawEscort47(e,art,sprite,reduced) {
    // Cache a 2x reduction so the swept wings stay crisp during banking.
    if (!escortTiles.has(art)) {
      const tile=document.createElement('canvas');
      tile.width=128; tile.height=86;
      const c=tile.getContext('2d');
      c.imageSmoothingQuality='high';
      c.drawImage(art,0,0,tile.width,tile.height);
      escortTiles.set(art,tile);
    }
    const boost=reduced?0:Math.max(0,1-e.age/.45);
    const plume=14+boost*22+(reduced?0:sin(e.age*32)*1.5);
    g.save();
    g.translate(round(e.x),round(e.y));
    g.rotate(e.heading??e.bank??0);
    for (const side of [-1,1]) {
      const x=side*5;
      line(30*side,-5,32*side,-18-boost*14,1,'#dedcff85');
      g.beginPath();
      g.moveTo(x-3,-12);g.lineTo(x,-12-plume);g.lineTo(x+3,-12);
      g.fillStyle='#9251ffe0';g.fill();
      line(x,-13,x,-13-plume*.55,2,'#eeeaff');
    }
    sprite(e,escortTiles.get(art),-32,-21.5,64,43);
    if (e.fire>0 && e.fire<.28) star(0,16,4+(.28-e.fire)*13,'#ffc339');
    g.restore();
  }
  function drawUnit(e,art,sprite) {
    const w=unitWidth[e.model]*(e.kind==='heavy'?1.56:1), h=w*art.height/art.width;
    if (e.wake) {
      g.save();
      for (let i=1;i<e.wake.length;i++) {
        const a=e.wake[i-1],b=e.wake[i],k=i/e.wake.length;
        g.globalAlpha=k*.55;
        line(a.x,a.y,b.x,b.y,8-5*k,'#ebf6ff');
      }
      g.restore();
    }
    g.save();
    g.translate(round(e.x),round(e.y));
    g.rotate(e.heading??e.bank??0);
    g.imageSmoothingEnabled=true;
    if (e.model==='blue_angel') {
      for (const d of [-1,1]) {
        line(4*d,-17,4*d,-29,3.5,'#ff971d');
        line(4*d,-17,4*d,-25,1.8,'#fff6bb');
      }
    } else if (e.model==='valkyrie') {
      const y=-h*.33, burn=9+sin(e.age*35)*2;
      line(0,y,0,y-burn,5,'#ff731eab');
      line(0,y,0,y-burn*.74,2,'#fff0a7');
    } else if (e.model==='f117') {
      for (const side of [-1,1]) {
        line(7*side,-18,10*side,-36,3,'#92cfff42');
        line(29*side,-14,32*side,-40,1,'#e3eeff56');
      }
    } else if (e.model==='deck') {
      for (const dir of [-1,1]) {
        line(dir*18,-9,dir*23,-67,1.5,'#d1fbff8a');
        line(dir*6,-18,dir*6,-40,6,'#ff6d22a0');
        line(dir*6,-18,dir*6,-35,3,'#fffaca');
      }
    } else if (e.model==='f35c' || e.model==='f16') {
      const y=-h*.39,flare=12+sin(e.age*38)*3;
      for (const dir of [-1,1]) line(dir*w*.42,-2,dir*w*.54,y-22,1,'#eefbff70');
      line(0,y,0,y-flare,7,'#4294ffd0');
      line(0,y,0,y-flare*.8,3,'#e0fcff');
    } else if (e.model==='a10') {
      for (const dir of [-1,1]) line(dir*8,-13,dir*10,-47,4,'#bfcbdb66');
    } else if (e.model==='burke' || seaArt[e.model]) {
      const sub=e.model==='attackSub';
      const rise=sub?T.clamp((e.age-.42)/.62,0,1):1;
      g.globalAlpha*=.48+.52*rise;
      WorldArt.wake(g,w,h,e.age,false,false);
      if (sub && rise>0 && rise<1) {
        g.save();
        g.scale(1,1.85);
        g.globalAlpha*=1-rise;
        ring(0,0,9+rise*21,'#cefcff',2);
        g.restore();
      }
    } else if (!e.ground && e.kind!=='supply') {
      for (const side of [-1,1]) {
        const x=side*w*.1, y=-h*.26;
        line(x,y,x,y-11,4,'#ff8120bd');
        line(x,y,x,y-7,2,'#fff3be');
      }
    }
    sprite(e,art,round(-w/2),round(-h/2),round(w),round(h));
    g.restore();
    if (e.kind==='supply' || e.model==='tender') text(e.cargo,e.x,e.y+9,16,'#ffe764');
  }
  function stealth(t,reduced,hull,escort=false) {
    const u=.5+.5*cos(t*tau/(D.STEALTH[hull]?.period || 2.48));
    const floor=escort?(reduced?.79:.56):(reduced?.59:.25);
    return floor+(1-floor)*T.clamp((u-.07)/.81,0,1);
  }
  function roleFx(e,s) {
    if (e.role==='fast') {
      g.save();g.translate(e.x,e.y);g.rotate(e.heading??e.bank??0);
      for(const dir of [-1,1]) {
        line(dir*6,-13,dir*6,-63,4,'#21d7ffb3');
        line(dir*6,-13,dir*8,-87,1.4,'#e9ffffbb');
      }
      g.restore();
    }
    if (e.role==='diver') {
      g.save();
      if (e.lock) {
        const {x,y,r}=e.lock;
        if (!s.reduced) {
          g.setLineDash([6,6]);g.lineDashOffset=-e.age*109;
          line(e.x,e.y,x,y,1.6,'#ff6285');
          g.setLineDash([]);
        }
        ring(x,y,r,'#2b0029d0',4);
        ring(x,y,r,D.THREAT,2);
        ring(x,y,r*(1-e.lock.u),'white',1.5);
      }
      g.translate(e.x,e.y);g.rotate(e.heading??e.bank??0);
      line(0,-13,0,-49,6,'#ff003c');
      line(0,-13,0,-43,2,'white');
      for (const k of [-1,1]) {
        line(18*k,2,24*k,-3,4,D.THREAT);
        line(18*k,2,24*k,-3,1,'white');
      }
      ring(0,0,22+2*sin(s.time*29),D.THREAT,1.5);
      g.restore();
    }
  }
  function onDeck(e,s) {
    const {u,t,port}=e.rail;
    const hot=Math.min(1,t/.18), span=20+u*u*27, side=e.side;
    const sheet=e.role && Stages.hull('flights'), art=unitArt(e.model);
    g.save();
    // The ship's twin gold tracks, a moving shadow and two steam trails.
    g.lineCap='round';
    line(port.x,port.y,e.x,e.y,10,'#fff7ae63');
    disc(e.x,e.y+4+u*8,span*.36,'#00112a9e');
    for (const d of [-1,1]) {
      const x=e.x+d*span*.12,y=e.y-span*.31;
      const len=(6+u*31)*hot;
      line(x,y,x-side*u*12,y-len,6,'#148aff9c');
      line(x,y,x-side*u*12,y-len*.78,2,'#ecffff');
      if (!s.reduced) for(let i=0;i<13;i++) {
        const q=(t*2+i*.417)%1;
        g.globalAlpha=hot*(1-q)*.57;
        disc(port.x+(e.x-port.x)*(1-q)+d*(5+q*(6+i)),e.y-q*(13+46*u),2+q*6,'#e0faff');
      }
      g.globalAlpha=1;
    }
    g.translate(e.x,e.y);g.rotate(-side*.13*u);
    if (sheet) {
      const cell=sheet.width/3;
      g.drawImage(sheet,1,e.role==='fast'?1:cell+1,cell-2,cell-2,-span/2,-span/2,span,span);
    } else if (art) {
      const h=span*art.height/art.width;
      unitSprite(e,art,-span/2,-h/2,span,h);
    } else star(0,0,span*.38,'#f1faff');
    g.restore();
  }
  function enemy(e,s) {
    if (e.orbital) return Orbit.satellite(g,s,e);
    drawEnemyHull(e,s);
    if (s.map.code!=='USA' || e.dead || e.y<0 || e.rail || e.cloak?.type==='deep') return;
    const {unitMuzzle}=window.IronGame.Campaign;
    if (e.muzzle && e.age-e.muzzle.at<.13) {
      const {x,y}=unitMuzzle(e);
      US.muzzle(g,x,y,e.muzzle.angle,16,1-(e.age-e.muzzle.at)/.13,s.reduced);
    } else if (!e.escort47 && !e.stun && e.kind!=='supply' && e.fire<.28 && e.fire>0 &&
               (s.review || T.lost(s) || e.y<=s.player.y-65)) {
      for (const d of e.model==='stryker'?[-1,1]:[0]) {
        const {x,y}=unitMuzzle(e,d);
        star(x,y,4+(.28-e.fire)*12,'#ff395f');
      }
    }
  }
  function drawEnemyHull(e,s) {
    if (e.dead || e.y < -48) return;
    if (e.rail) return onDeck(e,s);
    if (e.cloak?.type==='deep') {
      const ship=Stages.hull(e.hull);
      if (ship) WorldArt.dive(g,e,ship,s.reduced);
      return;
    }
    const ghost=e.model==='f117' || e.model==='f35c' || e.model==='raptor' || e.model==='valkyrie' || D.isStealth(e.hull);
    if (e.role && Stages.hull('flights')) {
      const sheet=Stages.hull('flights'), sz=sheet.width/3, fast=e.role==='fast';
      const frame=Math.min(2,Math.floor((fast?e.age:e.lock?.u||0)*(fast?6.7:4.85)));
      g.save();g.translate(e.x,e.y);g.rotate(e.heading??e.bank);
      const size=fast?49:46;
      g.drawImage(sheet,sz*frame+1,fast?1:sz+1,sz-2,sz-2,-size/2,-size/2,size,size);
      g.restore();
      roleFx(e,s);impact(e,e);return;
    }
    if (ghost) {
      const hull=e.hull||({raptor:'usa_raptor',f35c:'j3',valkyrie:'usa_valkyrie'})[e.model];
      g.save();
      // The pair fades on approach and becomes fully visible to release.
      g.globalAlpha*=e.model==='f117'
        ? stealth(e.age+.76,s.reduced,null,true)
        : stealth(e.age+(e.serial||0)*.17,s.reduced,hull,s.map.code==='USA');
    }
    drawEnemy(e,s,ghost && s.map.code==='USA'?outlined:unitSprite);
    if (ghost) g.restore();
    if (e.role) roleFx(e,s);
  }
  function outlined(e,art,x,y,w,h) { unitSprite(e,art,x,y,w,h,true); }
  function drawEnemy(e,s,sprite) {
    const {x,y}=e, art=s.map.art;
    if (e.model==='howitzer') {
      const art=Stages.hull('battery');
      if (art) {
        g.drawImage(art,0,0,512,1024,x-33,y-43,68,136);
        if (e.flash) impact(e,e);
      }
      return;
    }
    const escort=e.escort47 && Stages.hull('usa_f47_escort');
    if (escort) return drawEscort47(e,escort,sprite,s.reduced);
    const model=e.model && unitArt(e.model,e.livery);
    const hull=e.hull && Stages.hull(e.hull);
    if (hull) WorldArt.unit(g,e,hull,s,sprite);
    else if (model) drawUnit(e,model,sprite);
    else if (e.ground) {
      const train=e.kind==='train', boat=e.kind==='gunboat';
      if (train || boat) {
        const size=train ? 44 : 36;
        for (let i=0;i<4;i++) rect(x-size/2+i*4,y-30-i*5,size-i*8,62+10*i,['#091022','#46566e','#8ea1ba','#5c6e87'][i]);
        for (let i=-1;i<=1;i+=2) {
          rect(x-14,y+i*24-5,28,10,'#273244');
          rect(x-11,y+i*24-3,22,4,boat?'#6fe3ff':'#d8e6f5');
        }
      }
      disc(x,y,19,'#0c1226'); ring(x,y,15,art==='isr'?'#d8be8a':'#8fa4bf',3);
      const a=Math.atan2(s.player.y-y,s.player.x-x);
      line(x,y,x+25*cos(a),y+25*sin(a),8,'#1d2436');
      line(x,y,x+24*cos(a),y+24*sin(a),4,'#dce6f2');
      disc(x,y,11,'#5c6c84'); ring(x,y,9,'#c8d6e8'); disc(x,y,5,'#ff4545');
      if (e.fire<.37) star(x,y,7,'#ff394d');
    } else {
      const size={fighter:40,supply:60,heavy:86}[e.kind];
      const sprite=e.emals?sprites.j15:e.kind==='supply' ? sprites.supply : (e.kind==='heavy' ? sprites.heavies[art] : sprites.fighters[art]) || sprites.fighters.kor;
      g.save(); g.translate(round(x),round(y));
      if (e.bank) g.rotate(e.heading??e.bank);
      for (const side of [-1,1]) {
        const dx=size*.2*side;
        rect(dx-2,-size*.46,5,11,'#ff5138');
        rect(dx-1,-size*.53,2,10+sin(s.time*33)*3,'#ffe96b');
      }
      unitSprite(e,sprite,round(-size/2),round(-size*.35),size,round(size*.7));
      g.restore();
      if (e.kind==='supply' && e.cargo) text(e.cargo,x,y-4,15,'#ffed86');
    }
    impact(e,e);
    if (hull && e.kind==='supply') text(e.cargo,x,y-7,15,'#ffeb6c');
    if (e.stun>0) ring(x,y,e.r+4,'#8bf6ff');
  }
  function drawHazards(s) {
    if (!s.hazards || !s.hazards.length) return;
    for (const h of s.hazards) {
      if (h.ordnance) { US.payload(g,h,s.reduced,s.map.code==='USA',shadow); continue; }
      if (h.kind==='carrier' || h.signature) continue;
      if (!h.fired) {
        const pulse=Math.floor(s.time*16)%2;
        const ratio=1-h.warn/h.maxWarn;
        g.save();
        g.setLineDash([10,7]);
        line(h.x0,h.y0,h.x1,h.y1,pulse?3:2,pulse?'#ffbed8':h.color);
        g.setLineDash([]);
        g.restore();
        if (h.reticle) {
          ring(h.x1,h.y1,38-ratio*20,h.color,2.5);
          ring(h.x1,h.y1,14,'#fff4b8',1.5);
          text(h.tag,h.x1,h.y1-28,11,h.color);
        } else {
          const mx=(h.x0+h.x1)/2, my=T.clamp((h.y0+h.y1)*.38,44,D.HEIGHT-120);
          star(h.x0,Math.max(14,h.y0),8,h.color);
          if (h.tag) text('⚠ '+h.tag,mx,my,11,pulse?'#ffbed8':h.color);
        }
      } else if (!['cannon','longbow','pincer'].includes(h.kind)) {
        // Projectiles already have visible trails. Only beams fill the warning line.
        const alpha=Math.max(0,h.life/.36);
        g.save();
        g.globalAlpha=alpha;
        line(h.x0,h.y0,h.x1,h.y1,11,h.color);
        line(h.x0,h.y0,h.x1,h.y1,4,'#ffffff');
        if (h.reticle) ring(h.x1,h.y1,46*(1.1-alpha),h.color,3);
        g.restore();
      }
    }
  }
  const silhouettes=new WeakMap();
  function silhouette(ship) {
    if (!silhouettes.has(ship)) {
      const tile=document.createElement('canvas');
      tile.width=ship.width; tile.height=ship.height;
      const ctx=tile.getContext('2d');
      ctx.drawImage(ship,0,0);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='#050322'; ctx.fillRect(0,0,tile.width,tile.height);
      silhouettes.set(ship,tile);
    }
    return silhouettes.get(ship);
  }
  function shadow(ship,x,y,w,h,alpha) {
    g.save(); g.globalAlpha*=alpha;
    g.drawImage(silhouette(ship),round(x-w/2),round(y-h/2),round(w),round(h));
    g.restore();
  }
  function deckGun(x,y) {
    disc(x,y,16,'#142033');ring(x,y,13,'#ffd868',2);
    rect(x-9,y-9,18,17,'#72879a');
    for (const a of [-4,4]) {
      rect(x+a-3,y+5,6,14,'#081628');
      rect(x+a-2,y+4,4,15,'#d2e3f2');
    }
  }
  function fordBattery(b,p,time,reduced) {
    const art=Stages.hull('fordGun'), side=p.index?1:-1;
    const m=window.IronGame.Campaign.fordMuzzle(p);
    if (p.dead) US.brokenMount(g,b,p,p,time,reduced);
    g.save();g.translate(p.x,p.y);
    // Only filter this reduced mount, not the underlying pixel-art hull.
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    if (!p.dead) {
      g.fillStyle='#071020ba';g.beginPath();g.ellipse(1,5,24,16,0,0,tau);g.fill();
      g.rotate(-m.turn);
      if (art) {
        // The gimbal pivot is at 49%, 34%. Lens center is 52% farther down.
        g.drawImage(art,-30,m.length-40,61,47);
      }
      if (p.recoil>0) {
        g.globalAlpha=p.recoil;
        star(0,m.length,10,'#ffdc84');
      }
    } else {
      const t=time-p.brokenAt;
      if (t<1.1) {
        if(art && !reduced && t<.67) {
          // Eject the armored shoulders in opposite directions.
          for (const d of [-1,1]) {
            g.save();g.globalAlpha=1-t/.67;
            g.translate(d*(12+76*t),251*t*t-116*t);g.rotate(d*t*7);
            g.drawImage(art,d===1?267:24,70,92,149,-7,-10,14,20);
            g.restore();
          }
        }
        US.blast(g,t,39,false,reduced);
        g.translate(side*13,7);US.blast(g,t-.17,31,false,reduced);
        g.translate(-side*22,-17);US.blast(g,t-.32,22,false,reduced);
      }
    }
    g.restore();
  }
  function drawUSABoss(b,ship,time,reduced,open) {
    if (b.cloak) { US.stealth(g,b,ship,reduced);return; }
    const {x,y,width:w,height:h}=b;
    const wing=b.def.pattern==='pincer';
    const distance=wing?44+Math.max(0,.94-b.timer)*65:18;
    const carrier=b.def.pattern==='carrier';
    const submarine=b.def.pattern==='virginia';
    if (b.def.pattern==='cannon') {
      // Reuse the same silhouette, pivot and clipping as the rotating gun.
      g.save();g.translate(7,distance);g.globalAlpha=.5;
      US.tank(g,b,silhouette(ship),true);g.restore();
    } else if (!submarine) shadow(ship,x+7,y+distance,w,h,wing?.39-.17*open:carrier?.31:.5);
    if (b.def.id==='usa_apache') US.rotorShade(g,x+7,y+distance,w,time,.22,0);
    if (carrier) {
      for (let i=0;i<84;i++) {
        const t=(time*.76+i*.618)%1;
        const u=(i%2?1:-1)*t;
        rect(x+u*w*.38,y+h*(.48-.24*t)+6*sin(i+time*5),3+(i%8),2,i%3?'#93eaffaa':'#ffffff');
      }
    }
    if (b.def.pattern==='sentinel' && !open && !b.parts[2].dead) {
      // Engine wash starts at the aft nacelles. The mid-wing apertures are weapon bays.
      for (const d of [-1,1]) {
        const o={x:x+d*w*.122,y:y-h*.293};
        const trail=34+sin(time*34)*8;
        rect(o.x-5,o.y-trail,11,trail,'#47affca3');
        rect(o.x-2,o.y-trail*.82,5,trail*.82,'#d3ffff');
      }
    }
    if (submarine) {
      US.submarine(g,b,ship,time,reduced);
      if (b.age<1) return;
    } else if (b.mid) US.apache(g,b,ship,time,reduced);
    else if (b.def.pattern==='cannon') US.tank(g,b,ship);
    else {
      if (b.def.id==='usa_af1') {
        g.save();g.imageSmoothingEnabled=true;
        g.drawImage(ship,x-w/2,y-h/2,w,h);
        for (const d of [-1,1]) {
          const pulse=reduced?.6:Math.max(0,sin(time*8))**6;
          if (pulse>.1) star(x+d*w*.486,y-h*.15,3+pulse*8,'#ff3657');
        }
        g.restore();
      } else g.drawImage(ship,round(x-w/2),round(y-h/2),round(w),round(h));
    }
    for (const t of b.parts) for (const o of t.ports) {
      if (carrier && t.index<2) {
        fordBattery(b,t,time,reduced);
        continue;
      }
      if (t.dead) {
        US.brokenMount(g,b,t,o,time,reduced);
        continue;
      }
    }
  }
  function boss(b,time,reduced,s) {
    if (!b || b.dead) return;
    if (b.def.orbital) return Orbit.boss(g,s,b);
    const image=Stages.hull(b.def.id);
    if (!image) {
      // An asset that has not decoded yet still has visible, hittable mounts.
      ellipseHull(b);
      return;
    }
    if (b.cloak?.type==='deep') return WorldArt.dive(g,b,image,reduced);
    if (b.ambush && !b.ambush.cancelled && b.ambush.age<1.25) {
      const a=b.ambush,u=T.clamp((a.age-.34)/.9,0,1);
      if (u>0) {
        ring(a.x,a.y,15+(1-u)*31,D.THREAT,2.4);
        for (const dir of [-1,1]) {
          line(a.x+dir*13,a.y,a.x+dir*25,a.y,2,'#fff');
          line(a.x,a.y+dir*13,a.x,a.y+dir*25,2,'#fff');
        }
      }
    }
    if (b.cloak?.type==='raptor') return WorldArt.raptor(g,b,image,reduced);
    const open=US.deployment(b,reduced);
    const veil=!b.cloak && !b.ambush && !(b.rear && b.rage) && open<1 && (b.def.pattern==='veil' || D.isStealth(b.def.hull));
    const shade=veil?open+(1-open)*stealth(b.elapsed,reduced,b.def.hull):1;
    const skin=US.ragePlating(b,image,open);
    if (veil) { g.save();g.globalAlpha=shade; }
    // A transitioning skin is reused between hulls. Cache shadows against
    // the immutable original, which has the exact same silhouette.
    if (open && open<1) silhouettes.set(skin,silhouette(image));
    if (open) US.rageWake(g,b,reduced,open,s);
    if (b.def.raid && !b.def.joint) US.interceptHull(g,s,b,skin,shadow,open);
    else if (b.def.pattern==='emals') fujian(b,image,time,reduced);
    else if (b.def.world) WorldArt.hull(g,b,skin,time,reduced,shadow,false,open);
    else drawUSABoss(b,skin,time,reduced,open);
    if (b.def.fusion) window.IronGame.Trident.detail(g,b,time,reduced);
    if (open) US.rageDetail(g,b,reduced,open,s);
    // Hot exhaust remains visible through partial stealth. Full cloak
    // suppresses every vent, even when the armour has been breached.
    if (veil) g.globalAlpha=.48+.52*shade;
    US.battleWear(g,b,time,reduced);
    if (b.def.country==='USA' && !b.cloak) US.armament(g,s,b);
    if (b.def.id==='usa_af1') US.hatch(g,b.x,b.y,b.width,1,b.elapsed,reduced,b);
    if (veil) {
      g.restore();
      if (!reduced && shade<.88) {
        g.save();g.globalAlpha=(1-shade)*.67;
        WorldArt.interference(g,b,image,b.elapsed,.02,false);
        g.restore();
      }
    }
    const hot=Math.max(...b.parts.map(t=>t.flash));
    if (hot && !b.cloak) {
      // A short pale flash, confined to the hull, not the entire playfield.
      g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
      g.globalCompositeOperation='lighter';
      const flash=b.def.country==='USA'?shade*(reduced?.075:.18):(reduced?.13:.34);
      g.globalAlpha=flash*Math.pow(hot/D.HIT_TIME,2);
      g.drawImage(image,-b.width/2,-b.height/2,b.width,b.height);
      g.restore();
    }
  }
  function ellipseHull(b) {
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    g.fillStyle='#293951';g.strokeStyle='#d1e2ec';g.lineWidth=2;
    g.beginPath();g.ellipse(0,0,b.width*.45,b.height*.44,0,0,tau);g.fill();g.stroke();
    g.restore();
    for(const t of b.parts) if(!t.dead) for(const o of t.ports) ring(o.x,o.y,t.r*.66,'#ffce65');
  }
  function fujian(b,ship,time,reduced) {
    const {x,y,width:w,height:h}=b;
    for (const side of [-1,1]) for (let i=0;i<38;i++) {
      const t=(time*.42+i/38)%1;
      const px=x+side*w*(.17+.45*t),py=y+h*(.39-t);
      line(px,py,px+side*6,py-14,2+2*sin(i*5),'#a1faff85');
    }
    shadow(ship,x+6,y+8,w,h,.34);
    g.drawImage(ship,x-w/2,y-h/2,w,h);
    for (const p of b.parts) {
      if (p.index>3) {
        if (p.dead) {
          disc(p.x,p.y,13,'#121323');
          rect(p.x-6,p.y-1,12,3,'#ff601d');
          disc(p.x+3*sin(time*5),p.y-7-(time*37)%31,7,'#2d2844b3');
          continue;
        }
        deckGun(p.x,p.y);
        if (b.timer<.28 && (b.exposed || b.parts.slice(0,3).every(t=>t.dead))) star(p.x,p.y+16,9,'#ffb33a');
      } else if (p.index===3) {
        const tint=b.exposed?'#ff5168':'#ffe284';
        ring(p.x,p.y,11,tint,2);star(p.x,p.y,6,tint);
      } else {
        const ty=y-h*.44;
        const tx=x+(p.x-x)*.88;
        if (p.dead) {
          line(tx,ty,p.x,p.y,7,'#101421');
          for(let j=0;j<5;j++){
            const k=j/5;disc(p.x+(tx-p.x)*k,p.y+(ty-p.y)*k,7,'#171423');
            rect(p.x+(tx-p.x)*k-3,p.y+(ty-p.y)*k,7,2,'#ed6024');
          }
          continue;
        }
        const q=b.launches?.filter(l=>l.rail===p.index).sort((a,c)=>a.after-c.after)[0];
        if (q && q.after<.72) {
          const u=1-q.after/.72;
          line(tx,ty,p.x,p.y,8,'#ff951dc4');line(tx,ty,p.x,p.y,3,'#fff4a7');
          for(let j=0;j<7;j++){
            const v=(j/7+u)%1;
            const ax=p.x+(tx-p.x)*v, ay=p.y+(ty-p.y)*v;
            for(const d of [-1,1]) line(ax,ay,ax+d*6,ay-5,2,'#fff8cc');
          }
          const z=1-u*u;
          g.drawImage(Stages.hull('w2')||sprites.j15,p.x+(tx-p.x)*z-15,p.y+(ty-p.y)*z-15,30,30);
          if (!reduced) star(p.x,p.y,6+7*u,'#fff5a9');
        }
        ring(p.x,p.y,9,'#19182e',4);ring(p.x,p.y,9,'#ffdc66',2);
      }
      impact(p,p.ports[0]);
    }
  }
  function pilot(s,x,y,size,attack,ctx=g,angle=0,flipX=false) {
    const image=Stages.hull(s.suit.id+'Flight');
    ctx.save();ctx.translate(round(x),round(y));
    if (angle) ctx.rotate(angle);
    if (flipX) ctx.scale(-1,1);
    let frame=s.suit.tech?Math.floor(s.time*10)%4:attack?1:0;
    if (s.suit.id==='kizaru' && image?.width===1584 && !s.reduced) {
      const m=s.player.motion;
      if (!attack) frame=[0,2,3,2][Math.floor(s.time*6)%4];
      if (!angle && !s.ray && m && Math.abs(m.x)>.58 && s.time-m.at<.105)
        frame=(m.x<0)!==flipX?4:5;
    }
    if (image) ctx.drawImage(image,frame*264,0,264,264,-size/2,-size/2,size,size);
    else {ctx.fillStyle=s.suit.color;ctx.beginPath();ctx.arc(0,0,size*.35,0,tau);ctx.fill();}
    ctx.restore();
  }
  // Bank out of the original attack lane, vanish completely, then break the
  // sound barrier at the bottom edge. The new nose position leads into combat.
  function rearCut(s) {
    const b=s.boss,{age:t,x,y}=b.turnCut,W=D.WIDTH,H=D.HEIGHT;
    const ship=Stages.hull(b.def.id), p=s.player;
    const ease=v=>{v=T.clamp(v,0,1);return v*v*(3-2*v);};
    const dive=ease((t-.76)/1.48), leap=ease((t-1.08)/.94);
    const origin=x*W, cross=origin+(.5*W-origin)*ease((t-1.08)/1.16);
    const cy=H+.50*b.height-(.50*b.height+H*.247)*dive;
    if(ship && t<.36) {
      g.save();g.globalAlpha=1-ease(t/.36);
      WorldArt.interference(g,b,ship,t,1-ease(t/.29),s.reduced);
      g.restore();
    }
    if (t>.37 && t<1.43) {
      g.save();g.globalAlpha=ease((t-.37)/.16)*(1-ease((t-1.14)/.29));
      const radar=g.createLinearGradient(0,H-153,0,H);
      radar.addColorStop(0,'#f20d3900');radar.addColorStop(1,'#d905418c');
      rect(0,H-153,W,153,radar);
      for (const side of [-1,1]) for(let j=0;j<3;j++) {
        const dx=side*(22+j*9),v=H-23-j*10-(s.reduced?0:14*sin(t*15));
        line(origin+dx,v,origin,v-14,3,j===0?'#fff':'#ff5574');
      }
      text('CHECK SIX',W/2,H-85,20,'#fff2b5');
      g.restore();
    }
    if(ship && t>.76) {
      g.save();g.translate(cross,cy);g.scale(1,-1);
      const w=b.width,h=b.height;
      g.globalAlpha=ease((t-.76)/.28);
      if (!s.reduced) for(let i=0;i<28;i++){
        const u=(t*1.94+i*.613)%1,dx=(i%2?-1:1)*(49+(i*43)%109);
        line(dx,h*(.54-u),dx*.77,h*(.4-u),1+i%2,'#fff6dfb0');
      }
      for (const d of [-1,1]) {
        const xx=d*w*.058;
        line(xx,-.36*h,xx,-.71*h,13,'#ff501c88');
        line(xx,-.36*h,xx,-.6*h,5,'#ffe597');
      }
      g.drawImage(ship,-w/2,-h/2,w,h);
      g.save();g.rotate(-b.bank);g.translate(-b.x,-b.y);
      US.armament(g,s,b);g.restore();
      if (!s.reduced) {
        const u=ease((t-1.02)/.82);
        g.scale(1,.35);
        g.globalAlpha*=1-u;
        ring(0,h*.76,17+u*W*.71,'#fff3d8',7);
        ring(0,h*.76,13+u*W*.65,'#fff',2);
      }
      g.restore();
    }
    const face=s.cutIns && s.suit.id==='kizaru' && Stages.hull('kizaruReaction');
    if (face && t>.79 && t<1.6) {
      const u=ease((t-.79)/.13)*(1-ease((t-1.41)/.19));
      const sw=face.width/3,i=t<.92?0:t<1.08?1:2;
      const w=Math.min(368,W*.87),h=w*.305;
      g.save();g.translate(W-w*u,H*.23-h*.55);
      g.beginPath();g.moveTo(w*.09,0);g.lineTo(w,-14);g.lineTo(w,h-8);g.lineTo(0,h+6);g.closePath();
      g.clip();g.imageSmoothingEnabled=true;
      g.drawImage(face,sw*i+3,face.height*.20,sw-6,sw*.38,0,-17,w,w*.38);
      line(0,2,w,-12,6,'#ffc844');line(0,h+3,w,h-10,5,'#fff2ab');
      g.restore();
    }
    const turn=at=>Math.PI*(s.reduced?Number(at>=1.55):ease((at-1.34)/.42));
    if (leap && !s.reduced) {
      g.save();g.globalCompositeOperation='lighter';
      for(let i=1;i<=7;i++) {
        const u=ease((t-1.08-i*.033)/.94);
        const yy=Math.max(36,H*(y+(Math.min(.18,y*.63)-y)*u));
        g.globalAlpha=(1-i/8)*.47*(1-leap);
        pilot(s,p.x,yy,65,false,g,turn(t-i*.033));
        line(p.x-4,p.y,p.x-4,yy,4,'#ffb32c');
        line(p.x+4,p.y,p.x+4,yy,4,'#ffb32c');
      }
      g.restore();
    }
    pilot(s,p.x,p.y,D.PILOT_SIZE,t>=1.54,g,turn(t));
    if (t>1.06 && t<1.46) {
      const yy=p.y-36;
      star(p.x+20,yy,10,'#ffde55');text('!',p.x+19,yy-8,23,'#fff7cf');
    }
    if (!s.reduced && t>1.4 && t<1.69) star(p.x,p.y,47*sin((t-1.4)*Math.PI/.29),'#fff7c1');
  }

  function scatter(s,f,t) {
    const art=Stages.hull('kizaruFlight'),r=f.size;
    if (!art || s.reduced) return;
    g.save();g.globalCompositeOperation='lighter';
    for(let j=0;j<3;j++) {
      const d=(j+1)*r*.31, x=f.x+d*f.dx, y=f.y+d*f.dy;
      g.globalAlpha=(1-t)**2*(.59-j*.12);
      pilot(s,x,y,64-j*2,true,g,0,D.reversed(s));
    }
    for(let i=0;i<37;i++) {
      const v=(i*.618)%1,a=i*2.4;
      const px=f.x+v*f.dx*r+cos(a)*(12+t*20);
      const py=f.y+v*f.dy*r+sin(a)*(20+t*22);
      g.globalAlpha=(1-t)*(.37+v*.58);
      line(px,py,px-f.dx*(3+11*v),py-f.dy*(3+11*v),1+i%3,i%2?'#ffaf16':'#ffe278');
      if(i%8===0) star(px,py,5*(1-t),'#fffcc2');
    }
    g.restore();
  }

  function pilotHit(s) {
    const fx=s.hitStop;
    if (!fx) return;
    const {x,y,side,terminal}=fx, t=1-fx.life/.84, fade=1-t, w=D.WIDTH,h=D.HEIGHT;
    const frames=Stages.hull(s.suit.tech?s.suit.id+'Action':'pilots'), amber=s.suit.id==='kizaru';
    g.save();
    const rim=g.createRadialGradient(w*.5,h*.48,w*.22,w*.5,h*.48,Math.hypot(w,h)*.51);
    rim.addColorStop(0,'#f61f5100');rim.addColorStop(.63,'#f61f5135');rim.addColorStop(1,'#ff0644ef');
    g.globalAlpha=(s.reduced?.33:.87)*fade;
    rect(0,0,w,h,rim);
    g.save();
    const shift=s.reduced?0:side*t*(terminal?51:30);
    const size=s.reduced?79:84+35*Math.sin(t*Math.PI);
    const x0=T.clamp(x+shift,size*.26,w-size*.26);
    const y0=fx.fall?y+(h+72-y)*t*t-(s.reduced?0:26*sin(Math.PI*t)):
      T.clamp(y+(s.reduced?0:79*t*t-17*sin(t*4)),30,h-23);
    if (fx.fall && !s.reduced) {
      for(let j=0;j<12;j++) {
        const xx=x0+sin(j*31)*29,yy=y0-18-(t*222+17*j)%93;
        line(xx,yy,xx+side*4,yy+28*t,2,'#ffcd6590');
      }
    }
    g.translate(x0,y0);
    if (fx.fall && !s.reduced) g.rotate(side*t*t*3.1);
    g.globalAlpha=Math.min(1,fade*3.6);
    if (frames) {
      const d=frames.width/4,row=amber?1:2;
      // Hold the first stagger, roll, and dissolve across the two particle cels.
      const u=Math.min(3,t*(fx.fall?2.68:3.86)),frame=Math.floor(u);
      for (let i=frame;i<=Math.min(3,frame+1);i++) {
        const blend=Math.max(0,(u-frame-.6)/.4);
        const opacity=i===frame?1-blend:blend;
        if (!opacity) continue;
        g.globalAlpha=Math.min(1,fade*3.6)*opacity;
        g.drawImage(frames,i*d+2,row*d+2,d-4,d-4,-size/2,-size/2,size,size);
      }
    } else pilot(s,0,0,D.PILOT_SIZE,false);
    g.restore();
    if (!s.reduced) {
      g.globalAlpha=fade*.51;
      Stages.strip(g,2,Math.min(t*2.3,1),x,y,105);
      for (let i=0;i<12;i++) {
        const a=tau*i/12+.16, d=26+(1-fade**3)*(30+(i*19)%51);
        g.save();g.translate(x+cos(a)*d,y+sin(a)*d+46*t*t);
        g.rotate(a+side*t*(i%3+1)*2.8);
        g.beginPath();g.moveTo(-4,-3);g.lineTo(-1,8);g.lineTo(6,-6);g.closePath();
        g.fillStyle=i%2?(amber?'#ffaf15':'#7e67ff'):'#d2faff';g.fill();
        g.strokeStyle='#fff';g.lineWidth=1.4;g.stroke();g.restore();
      }
    }
    g.globalAlpha=fade;
    ring(x,y,24+57*t,'#ff2755',1+fade*3);
    if (terminal) {g.globalAlpha=.66*t*t;rect(0,0,w,h,'#0b061b');}
    g.restore();
  }
  function descend(s,p) {
    const t=1-p.descent/D.RETURN_TIME,u=1-(1-t)**2;
    const y=D.reversed(s)?D.HEIGHT+56+(p.y-D.HEIGHT-56)*u:-56+(p.y+56)*u;
    if (D.reversed(s)) {
      g.save();g.translate(0,D.HEIGHT);g.scale(1,-1);
      for (const d of [-1,1]) line(p.x+d*6,D.HEIGHT-y,p.x+d*6,D.HEIGHT-y-143*(1-t),3,'#ffea78');
      pilot(s,p.x,D.HEIGHT-y,D.PILOT_SIZE,false,g,Math.PI);g.restore();return;
    }
    g.save();
    for (const d of [-1,1]) {
      line(p.x+d*6,y-24,p.x+d*6,y-240*(1-t),7,'#ffcf3760');
      line(p.x+d*6,y-24,p.x+d*6,y-215*(1-t),2,'#fffac7');
    }
    if (!s.reduced) for(let i=3;i>=1;i--) {
      g.globalAlpha=.12*(1-t);
      pilot(s,p.x,y-(1-t)*48*i,64-i*5,false);
    }
    g.globalAlpha=1;
    ring(p.x,p.y,21+32*(1-t),'#b6ffffb5',2);
    pilot(s,p.x,y,D.PILOT_SIZE,false);
    g.restore();
  }
  // Tint the currently visible pose (including Q and W) in a small transparent
  // buffer, so the blink never brightens the map or hides incoming bullets.
  let shimmer;
  function revival(s,p,draw) {
    const age=D.SHIELD_TIME-p.shield;
    const phase=age*2+Math.max(0,age-2)*.8;
    const light=s.reduced?.38:.5+.5*cos(tau*phase);
    if (!shimmer) {
      const tile=document.createElement('canvas');
      tile.width=tile.height=192;
      shimmer=tile.getContext('2d');
    }
    const x=round(p.x)-96, y=round(p.y)-96, ctx=shimmer;
    ctx.clearRect(0,0,192,192);
    ctx.save();ctx.translate(-x,-y);ctx.imageSmoothingEnabled=false;
    draw(ctx);
    ctx.restore();
    ctx.save();ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle='#fff7c7';ctx.globalAlpha=light*.86;
    ctx.fillRect(0,0,192,192);ctx.restore();
    g.save();
    g.globalAlpha=s.reduced?1:.52+.48*light;
    g.drawImage(ctx.canvas,x,y);
    if (!s.reduced) for(let j=0;j<3;j++){
      const t=(age*1.8+j/3)%1,a=2.4*j+age;
      const px=p.x+sin(a)*18,py=p.y+23-t*45;
      g.globalAlpha=sin(t*Math.PI)**2;
      const r=7*g.globalAlpha;
      line(px-r,py,px+r,py,1.5,'#ffe56d');
      line(px,py-r*1.45,px,py+r*1.45,2,'#fffbe0');
    }
    g.restore();
  }
  // A short, diffuse wake stays distinct from the solid beams in front.
  function lightWake(s,p) {
    if (s.reduced) return;
    g.save();
    g.translate(p.x,p.y+24);
    g.globalCompositeOperation='lighter';
    const halo=g.createRadialGradient(0,0,0,0,0,13);
    halo.addColorStop(0,'#fff4a5ac');halo.addColorStop(1,'#ffaf1200');
    g.fillStyle=halo;g.fillRect(-13,-13,26,26);
    for (let i=0;i<9;i++) {
      const u=(s.time*3.8+i*.618)%1;
      g.globalAlpha=.85*(1-u);
      disc(sin(i*4.1+u)*(4+u*7),u*17,1.8-u,'#ffe278');
    }
    g.restore();
  }
  function player(s) {
    if (s.hitStop?.fall || s.mirror || s.hitStop?.terminal || (s.mode==='result' && !s.victory)) return;
    const p=s.player, color=s.suit.color;
    if (p.descent>0) return descend(s,p);
    if(s.falling?.rear && !s.ultimateTime) {
      const u=T.clamp((s.falling.returnAge||0)/.68,0,1);
      g.save();g.translate(0,D.HEIGHT);g.scale(1,-1);
      const turn=s.reduced?Number(u<.5):.5+.5*cos(Math.PI*u);
      pilot(s,p.x,D.HEIGHT-p.y,D.PILOT_SIZE,u<.5,g,Math.PI*turn);
      if (u>0 && u<1 && !s.reduced) {
        g.globalAlpha=sin(u*Math.PI);star(p.x,D.HEIGHT-p.y,32,'#ffc842');
        line(p.x,D.HEIGHT-p.y,p.x,D.HEIGHT-p.y-77,4,'#ffffbc');
      }
      g.restore();return;
    }
    const trail=round(11+6*sin(s.time*42));
    if (s.suit.tech) RosterArt.trail(g,s);
    else if (s.suit.id==='kizaru' && s.map.code==='USA') lightWake(s,p);
    else for (const dir of [-1,1]) {
      rect(p.x+dir*5-3,p.y+17,6,trail+8,color);
      rect(p.x+dir*5-1,p.y+17,2,trail+4,'#fff');
    }
    if (p.entry>0 && !s.reduced) {
      const t=p.entry/.48;
      g.save();g.globalAlpha=t;
      for (const d of [-1,1]) {
        line(p.x+d*14,p.y+19,p.x+d*18,p.y+114*t,7,color);
        line(p.x+d*14,p.y+14,p.x+d*18,p.y+108*t,3,'white');
      }
      ring(p.x,p.y,31+23*t,'#fff',2);
      g.restore();
    }
    if (!p.shield && !s.finish && p.safe && Math.floor(s.time*11)%2) g.globalAlpha=.62;
    const shooting=s.suit.id==='kizaru' && s.map.code==='USA' && (s.ray || s.shots.some(b=>b.kind==='ray'));
    const attack=shooting || s.ultimateTime>0 || s.skills.length>0 || s.boss || s.enemies.some(e=>e.y>0 && e.y<p.y);
    const draw=ctx=>{
      if (s.suit.tech?RosterArt.pose(ctx,s):Light.pose(ctx,s)) return;
      // The world already flips Y. Flip the pilot's X locally for a true half-turn.
      pilot(s,p.x,p.y,D.PILOT_SIZE,shooting || (attack && !p.entry),ctx,0,D.reversed(s));
    };
    if (p.shield>0) revival(s,p,draw);
    else draw(g);
    g.globalAlpha=1;
    if (!p.shield && !s.finish && p.safe>0) ring(p.x,p.y,30+sin(s.time*13)*2,'#88edffcd',1.5);
  }
  function projectile(b) {
    if (b.art) return RosterArt.shot(g,b);
    const {x,y,color:c,r}=b;
    if (b.kind==='repel') return Light.redOrb(g,b);
    if (b.kind==='seeker') {
      const path=b.trail;
      g.save();
      g.lineCap='round';g.lineJoin='round';
      for (const [width,col,skip] of [[10,c+'42',0],[4,c,2],[1.8,'#fffcef',4]]) {
        g.beginPath();g.moveTo(x,y);
        for (let i=path.length-1;i>=skip;i--) g.lineTo(path[i].x,path[i].y);
        g.lineWidth=width;g.strokeStyle=col;g.stroke();
      }
      star(x,y,5,c);g.restore();
      return;
    }
    if (b.kind==='star') {
      const t=Math.min(.042,b.age), dx=b.vx*t, dy=b.vy*t;
      line(x,y,x-dx,y-dy,6,'#ff830975');
      line(x,y,x-dx*.77,y-dy*.77,3,c);
      line(x,y,x-dx*.45,y-dy*.45,2,'#fffbd7');
      star(x,y,6,c);
      return;
    }
    if (b.kind==='blue' || b.kind==='red') {
      disc(x,y,r*1.17,c+'5a');ring(x,y,r,c,2);
      disc(x,y,r*.72,c);disc(x-r*.18,y-r*.14,r*.34,'#fff');
      return;
    }
    const tail=Math.min(b.originY??Infinity,y-b.vy*.056);
    if (b.tip && b.age<.056) {
      line(b.tip.x,b.tip.y,x,b.originY,3,'#ffca36');
      line(b.tip.x,b.tip.y,x,b.originY,1.5,'#fffddd');
      if (b.flashTip) star(b.tip.x,b.tip.y,5,c);
    }
    if (b.shoulder && b.age<.062) {
      const strength=1-b.age/.062;
      const sx=x-b.shoulder*8;
      line(sx,b.originY,x,b.originY-3,3,'#fff594');
      star(sx,b.originY,4+7*strength,c);
    }
    line(x,y,x,tail,r*2,c+'60');
    line(x,y,x,tail,r*1.42,c);
    line(x,y,x,tail,r*.52,'#fffde2');
    star(x,y,r*1.24,c);
    rect(x-1,y-6,2,10,'#fff');
  }
  function capsule(item) {
    if (item.life<1.5 && Math.floor(item.age*12)%2) return;
    const sp=item.id==='SP',color=D.ITEMS[item.id].color;
    const sheet=Stages.hull('loadout'),a=item.age*2.5;
    g.save();g.translate(item.x,item.y);
    const size=46+2*cos(2*a);
    if (sheet) g.drawImage(sheet,sp?256:0,0,256,256,-size/2,-size/2,size,size);
    else {disc(0,0,16,'#091428');ring(0,0,15,color,3);}
    g.font='1000 '+(sp?13:17)+'px Arial,sans-serif';
    g.textAlign='center';g.textBaseline='middle';
    g.fillStyle=sheet?'#071428':'#fff';
    g.fillText(item.id,0,1);
    g.translate(15*cos(a),15*sin(a));
    line(-3,0,3,0,1,'#fffaed');line(0,-4,0,4,1,'#fff');
    g.restore();
  }
  function dome(x,y,r,t) {
    const radius=r*(1-.8*(1-t)**4);
    const fire=g.createRadialGradient(x,y,0,x,y,radius);
    fire.addColorStop(0,'#fffde3');
    fire.addColorStop(.55,'#ffed7299');
    fire.addColorStop(.87,'#ff861cd9');
    fire.addColorStop(1,'#ffe973');
    g.beginPath();g.arc(x,y,radius,Math.PI,tau);g.closePath();
    g.fillStyle=fire;g.fill();
    g.strokeStyle='#fff7ab';g.lineWidth=1.6;g.stroke();
    g.beginPath();g.ellipse(x,y,radius*(1+.38*t),radius*.17,0,0,tau);
    g.strokeStyle='#fffde7';g.stroke();
    for(let j=0;j<5;j++) {
      const a=(j+.5)*Math.PI/5, d=radius*(1.1+t*.55);
      line(x+cos(a)*d,y-sin(a)*d,x+cos(a)*(d+3),y-sin(a)*(d+3),1.6,'#ffd450');
    }
  }
  function effect(f,s) {
    if (f.kind==='fragments') return Orbit.fragments(g,f.x,f.y,f.size,1-f.life/f.duration,s.reduced);
    if (f.kind==='sequence') return US.sequence(g,f.row,1-f.life/f.duration,f.x,f.y,f.size,f.angle,s.reduced?.42:1);
    if (f.kind==='raidImpact') return US.raidImpact(g,f,s.reduced);
    if (f.kind==='muzzle') return US.muzzle(g,f.x,f.y,f.angle,f.size,f.life/f.duration,s.reduced);
    if (f.kind==='trick') return RosterArt.effect(g,f);
    const {x,y,size:r,color:c}=f, t=1-f.life/f.duration;
    if (f.kind==='shear') {
      // The former red core splits into two small cooling gold sparks.
      g.save();g.translate(x,y);g.rotate(f.angle);
      const d=(s.reduced?6:16)*t*(2-t);
      g.globalAlpha*=1-t*t;
      for (const k of [-1,1]) {
        line(-5,k*d,6,k*d,3,'#ff9f17');
        line(-3,k*d,4,k*d,1.6,'#fffad7');
      }
      if (!s.reduced) star(0,0,10*(1-t),'#fff8b2');
      g.restore();return;
    }
    if (f.kind==='skim') {
      // Peel away from the near side. Keep the core and the bullet clear.
      g.save();g.translate(x,y);g.rotate(f.angle);
      const radius=r+17*t;
      g.beginPath();g.arc(0,0,radius,-.58+t*.4,.58-t*.4);
      g.strokeStyle=c;g.lineWidth=2.5*(1-t);g.stroke();
      for (const side of [-1,1]) {
        line(radius-1,side*(5+10*t),radius-6,side*(11+19*t),1.5,'#fcffff');
        line(radius+2,side*(5+8*t),radius+5,side*(9+12*t),1,c);
      }
      g.restore();return;
    }
    if (f.kind==='scatter') return scatter(s,f,t);
    if (f.kind==='fusion' || f.kind==='redburst') {
      const blue=f.kind==='fusion';
      Light.energy(g,blue?2:0,.36+.64*t,x,y,r*(.84+t),blue?t*.35:0);
      ring(x,y,r*.78*t,blue?'#e6cdff':'#ff695a',1+3*(1-t));
      return;
    }
    if (f.kind==='detonation') {WorldArt.detonation(g,f,t,s.reduced);return;}
    if (f.kind==='contact' && s.map.code==='USA') {
      // Contact is a brief metal spark at the real hit, independent of
      // the slower smoulder over persistent airframe damage.
      g.save();g.translate(x,y);
      const intensity=g.globalAlpha;
      if (!s.reduced) {
        Stages.strip(g,2,Math.min(.48,t*.55),0,0,r*2.2,r*1.85,f.seed*6,'wreck');
        for (let j=0;j<9;j++) {
          const a=j*2.4+f.seed*8, len=r*(1+.52*sin(j*39+f.seed));
          const u=1-(1-t)**2, dx=len*cos(a),dy=len*sin(a);
          const tip=.24+u, base=tip-.25*(1-t);
          g.globalAlpha=intensity*(1-t);
          line(dx*base,dy*base,dx*tip,dy*tip,1.35,j%3?'#ffae46':'#fff0b0');
        }
      }
      g.globalAlpha=intensity*(1-t)**2;
      g.globalCompositeOperation='lighter';
      const glow=g.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,'#ffefaa');glow.addColorStop(.36,'#ff81278f');glow.addColorStop(1,'#f74c0400');
      disc(0,0,r,glow);
      if (t<.44) {
        g.scale(1,.22);
        disc(0,0,r*(1-t),glow);
      }
      g.restore();return;
    }
    if (f.kind==='contact') {
      const d=r*(.48+.82*t);
      g.save();g.translate(x,y);g.rotate(f.seed);
      if (!s.reduced) {
        for(let i=0;i<9;i++) {
          g.rotate(tau/9);
          line(0,6*t,0,d*(i%2?.78:1.41),i%2?2:3,i%2?'#fc8c2e':'#ffe087');
        }
        ring(0,0,d,'#fff6d6',2*(1-t)+1);
      }
      star(0,0,17*(1-t),'#fff7c9');
      disc(0,0,2+5*(1-t),'#fff');
      g.restore();return;
    }
    if (f.kind==='surfacing') {
      if (!s.reduced) Stages.strip(g,0,.33+.67*t,x,y-r*.19,r,r*.94);
      return;
    }
    if (f.kind==='critical') {
      if (!s.reduced) Stages.strip(g,2,t,x,y,r);
      else star(x,y,10*(1-t),'#ff9c39');
      return;
    }
    if (f.kind==='damage') {
      const sign=f.side || (x>D.WIDTH*.5?-1:1);
      const big=f.amount>=500, crit=f.critical;
      const sheet=Stages.hull('badges'), col=crit?1:0, row=big && !crit?1:0;
      const w=f.small?85:crit?133:big?118:102,h=w*.59;
      const pad=w*.57, ax=T.clamp(x+sign*56,pad,D.WIDTH-pad);
      const ay=T.clamp(y-34-(s.reduced?0:35*t*t),43,D.HEIGHT-40);
      const size=f.small?15:crit?24:big?22:19;
      g.save();g.translate(ax,ay);
      const z=s.reduced?1:1+.11*Math.exp(-12*t)*sin(t*24);
      g.scale(z,z);g.rotate(-.067);
      if (sheet) {
        const sw=sheet.width/2,sh=sheet.height/2;
        g.drawImage(sheet,col*sw,row*sh,sw,sh,-w*.5,-h*.5,w,h);
      }
      const main=round(f.amount).toLocaleString('en-US');
      const tint=g.createLinearGradient(0,-size*.43,0,size*.43);
      tint.addColorStop(0,'#fff');tint.addColorStop(.45,crit?'#fffcb4':'#fff');
      tint.addColorStop(1,crit?'#ffb20b':big?'#ffda61':'#8bf7ff');
      text(main,0,2,size,tint);
      if (crit) text('CRITICAL',0,-h*.29,f.small?11:15,'#ffed52');
      if (f.hits>=2) text(f.hits+' HITS',0,h*.31,12,'#fff2b3');
      g.restore();return;
    }
    if (f.kind==='recoil') {
      const d=(1-Math.exp(-7*t*f.duration))/7;
      g.save();
      g.translate(x+f.push.x*d,y+f.push.y*d);
      g.rotate((f.push.x<0?-1:1)*t*(f.body.ground?.28:1.9));
      g.scale(1-.45*t,1-.45*t);
      enemy(f.body,s);
      g.drawImage(US.fireball(Math.floor(t*20)),-r,-r*.57,2*r,2*r);
      g.restore();
      return;
    }
    if (f.kind==='dome') { dome(x,y,r,t); return; }
    if (f.kind==='label') { text(f.text,x,y-29*t,13,c); return; }
    if (f.kind==='beam') {
      line(x,y,f.end.x,f.end.y,r*1.9,c+'66');
      line(x,y,f.end.x,f.end.y,r,c);
      line(x,y,f.end.x,f.end.y,Math.max(1,r*.44),'#fff');
      star(f.end.x,f.end.y,9,c);
    } else if (f.kind==='wave') {
      ring(x,y,r*t,c,1+4*(1-t));
      ring(x,y,r*t*.91,'#ffffff75',1);
    } else if (f.kind==='cut') {
      const d=r*t;
      line(x-d,y+d*.52,x+d,y-d*.52,9*(1-t)+1,'#ff9225');
      line(x-d,y+d*.52,x+d,y-d*.52,4*(1-t)+1,'#fffce1');
      star(x,y,r*(1-t)*.7,c);
    } else if (f.kind==='burst' && r>=60) {
      g.drawImage(US.fireball(Math.floor(t*20)),x-r,y-r,2*r,2*r);
      ring(x,y,r*(.15+t),c,2);
      if (t<.4) star(x,y,r*(.8-t), '#ffeda3');
    } else if (f.kind==='burst') {
      // Hot core, short streaks and a painted expansion replace the blocky
      // flash. Preserve the warning circles drawn in front of the discharge.
      if (!s.reduced) {
        Stages.strip(g,2,t,x,y,r*2.5);
        for (let j=0;j<6;j++) {
          const a=j*2.39, z=r*(.4+.84*t)*(j%2?.72:1);
          const dx=sin(a)*z,dy=cos(a)*z;
          line(x+dx*t,y+dy*t,x+dx,y+dy,1.5,c);
        }
      }
      star(x,y,r*.62*(1-t),c);
      if (t<.41) disc(x,y,r*.2*(1-t/.41),'#fff9da');
    } else {
      for (let i=0;i<7;i++) rect(x+sin(i*2.7)*r*t,y+cos(i*2.7)*r*t,3,3,i%2?c:'#fff');
    }
  }
  // Foreshortened amber orbits. Reconstruct the trails from the clock so that
  // pausing, display frequency and reduced effects never change the volley.
  function lightWheel(s) {
    const {t,x,y,turn,scale,lights,recover,cross}=Skills.lightPose(s);
    const charge=Math.max(0,1-Math.abs(t-1.04)/.23);
    const r=scale*21, fade=Math.min(1,t*8)*(1-recover);
    const alpha=s.opacity*fade;
    g.save();
    g.globalAlpha=alpha;
    if (!s.reduced) {
      const halo=g.createRadialGradient(x,y,1,x,y,r*1.64);
      halo.addColorStop(0,'#ffff9b96');
      halo.addColorStop(.42,'#ffbc353e');
      halo.addColorStop(1,'#ff740000');
      rect(x-2*r,y-2*r,4*r,4*r,halo);
      for (let i=0;i<42;i++) {
        const a=i*2.4+turn*.25, u=(i*.618+t*.89)%1;
        const dist=r*(.48+u+recover);
        const dx=cos(a)*dist, dy=sin(a)*dist;
        g.globalAlpha=alpha*(1-u);
        line(x+dx,y+dy,x+dx*1.15,y+dy*1.15,1+i%3,i%2?'#ffad17':'#fffdac');
      }
      for (let j=0;j<2;j++) {
        g.save();
        g.globalAlpha=.77*alpha;
        g.translate(x,y);
        g.rotate((j?1:-1)*(.46+turn));
        g.scale(1,.36+.24*charge);
        for (let k=0;k<3;k++) {
          const a=t*(j?4:-4)+k*tau/3;
          g.beginPath();g.arc(0,0,r*1.23,a,a+1.62);
          g.strokeStyle='#ff9e16';g.lineWidth=6;g.stroke();
          g.strokeStyle='#fffbd0';g.lineWidth=2;g.stroke();
        }
        g.restore();
      }
      if (cross>.01) {
        g.globalAlpha=alpha*cross;
        for (const side of [-1,1]) {
          const dx=r*.86*side;
          line(x-dx,y+r*.56,x+dx,y-r*1.26,10,'#ff9418');
          line(x-dx,y+r*.56,x+dx,y-r*1.26,4,'#fffaca');
        }
        star(x,y-r*.35,r*.68,'#ffffff');
      }
      if (t<1.13) for (let n=13;n>0;n--) {
        const trail=Skills.lightPose(s,Math.max(0,t-n*.013));
        g.globalAlpha=alpha*(1-n/14)*.64;
        for (const o of trail.lights) disc(o.x,o.y,o.size*3,'#ffc32b');
      }
    }
    g.globalAlpha=alpha;
    const pulse=t>=1.04 && t<2.62 ? .5+.5*sin(t*50) : charge;
    for (const o of lights) {
      const size=o.size*(3+pulse);
      disc(o.x,o.y,1.48*size,'#ff81198a');
      ring(o.x,o.y,size,'#ffda55',3);
      star(o.x,o.y,size*1.6,'#ffdd37');
      disc(o.x,o.y,size*.56,'#fffde7');
      if (pulse>0) line(o.x,o.y,o.x,o.y-size*(2+3*pulse),2,'#fffcc7');
    }
    if (charge>0 && !s.reduced) {
      g.globalAlpha=alpha*charge;
      line(x-176,y-31,x+176,y-31,3,'#fff9c3');
      star(x,y-31,54*charge,'#ffffff');
    }
    g.restore();
  }
  function specials(s) {
    if (s.suit.tech) return RosterArt.specials(g,s);
    if (s.suit.id==='kizaru') {
      for (const skill of s.skills) Light.skill(g,s,skill);
      if (s.ultimateTime>0 && !(s.cutIns && Light.cinematic(g,s))) lightWheel(s);
    } else {
      for (const c of s.skills) Light.sorcery(g,s,c);
      if (s.ultimateTime>0) Light.domain(g,s);
    }
  }
  // The false plate deliberately shares the real debrief typography. Do not
  // call settle(), expose the hidden HUD name, or consume any random draws.
  // The opening pass is a ground shadow, deliberately below every live
  // object. Its short transponder readout returns in the intercepted call.
  function escortShadow(s) {
    const t=s.clock-3.38;
    if (s.phase!=='wave' || s.map.code!=='USA' || s.encounter || t<0 || t>3.68) return;
    const W=D.WIDTH,H=D.HEIGHT,ship=Stages.hull('usa_af1'),wing=Stages.hull('usa_raptor');
    if (!ship) return;
    const u=t/3.68, w=W*.93, x=W*(.33+.34*u),y=(H+2*w)*u-w;
    g.save();g.translate(x,y);g.rotate(-Math.atan2(W*.34,H+2*w));
    g.imageSmoothingEnabled=true;
    const a=s.weather==='Night'?.64:.44;
    for(const d of [-1,1]) if (wing) shadow(wing,d*w*.44,w*.37,w*.154,w*.21,a);
    shadow(ship,0,0,w,w,a);
    g.restore();
    if (t>.85 && t<2.93) {
      const pulse=Math.min(1,(t-.85)*5,(2.93-t)*3);
      g.save();g.globalAlpha=pulse*.84;
      rect(7,31,100,22,'#041525cc');rect(7,31,2,22,'#95e4dd');
      text('SAM   28000',57,42,13,'#cefff6');
      g.restore();
    }
  }
  // Use the sky's violet and dusk lighting only below the orbital routes.
  // The layers separate across the wings; their soft sides never form a seam.
  let mist;
  function entryWake(s,u,span,y) {
    if (u<=0 || u>=1) return;
    const W=D.WIDTH,sky=s.aloft || s.chart==='usa_sky',night=s.weather==='Night' || s.night===1,storm=s.weather==='Rain';
    const cloud=sky && Stages.hull('usa_clouds');
    const a=Math.sin(Math.PI*u);
    g.save();g.imageSmoothingEnabled=true;
    if (cloud) {
      const tint=night?'#4e36a2':storm?'#634db0':s.weather==='Snow'?'#aea3ef':'#cc6cdd';
      if (mist?.tint!==tint) {
        const tile=document.createElement('canvas');
        tile.width=cloud.width;tile.height=cloud.height;
        const c=tile.getContext('2d');
        c.drawImage(cloud,0,0);c.globalCompositeOperation='source-atop';
        const light=c.createLinearGradient(0,0,0,tile.height);
        light.addColorStop(0,'#fac8ffc4');light.addColorStop(.51,tint+'aa');light.addColorStop(1,'#272483d6');
        c.fillStyle=light;c.fillRect(0,0,tile.width,tile.height);
        c.globalCompositeOperation='destination-in';
        const fade=c.createLinearGradient(0,0,tile.width,0);
        for (const stop of [0,.29,.73,1]) fade.addColorStop(stop,stop===0 || stop===1?'transparent':'black');
        c.fillStyle=fade;c.fillRect(0,0,tile.width,tile.height);
        mist={tint,tile};
      }
      for (let i=0;i<(s.reduced?2:5);i++) {
        const d=i%2?1:-1,v=T.clamp((u-.22-i*.044)*1.81,0,1);
        const drift=v*v*(3-2*v),w=span*(.89+.16*cos(i*4.3));
        g.save();g.translate(W*.5+span*d*(.14+.64*drift+.044*sin(i*7)),y+span*(.45-.089*i-.27*u));
        g.rotate(d*(.03+.19*v)+.08*sin(i*5));
        g.globalAlpha=a*(1-drift*.7)*(night?.57:.83);
        g.drawImage(mist.tile,-w/2,-w*.25,w,w*.5);
        g.restore();
      }
    }
    if (!s.reduced) {
      g.globalCompositeOperation='screen';
      g.globalAlpha=a*.67;
      for (let i=0;i<(sky?16:42);i++) {
        const d=i%2?1:-1,v=(i*.618+u*2.4)%1;
        const x=W/2+d*span*(.18+.29*(i%7)/7+v*v*.17),z=y+span*(.32-v);
        g.globalAlpha=a*Math.sin(v*Math.PI)*(sky?.31:.73);
        line(x,z,x+d*span*.026*v,z-span*(.012+.068*v),1.3,sky?'#ffdcff':s.chart==='usa_zone03'?'#8dffe4':'#ffdc9d');
      }
    }
    g.restore();
  }
  function commandEntry(s) {
    const W=D.WIDTH,H=D.HEIGHT,cx=W/2,t=D.commandTime(s),short=!s.cutIns;
    const timing=D.COMMAND_ENTRY;
    const sat=x=>T.clamp(x,0,1), smooth=x=>sat(x)**2*(3-2*sat(x));
    const ship=Stages.hull('usa_af1'),wing=Stages.hull('usa_blue_angel');
    const {width:w,top}=window.IronGame.Campaign.geometry('executive');
    const u=smooth(short?t/timing.short:(t-3.04)/3.97), exit=smooth((s.clock-s.arrival.duration+.81)/.81);
    const open=short?1:smooth((t-1.1)/.49);
    g.save();
    Stages.draw(g,s);
    g.imageSmoothingEnabled=true;
    if (open) {
      g.globalAlpha=open*(1-exit)*(.48-.31*u);
      rect(0,0,W,H,'#020b22');
      g.globalAlpha=1;
    }
    if (!short && t<1.55) {
      player(s);
      const {stage}=s;
      const summary={elapsed:s.arrival.elapsed,misses:stage.misses,rate:round(100*stage.kills/Math.max(1,stage.spawned))};
      missionClear({...s,clock:t,summary},cx,H*.44);
      if (t>1.11) {
        const tear=sat((t-1.11)/.44);
        if (!s.reduced) for(let i=0;i<22;i++){
          const y=round(H*.44-149+i*12),dx=round(tear*sin(18*i+74*t)*91);
          g.drawImage(g.canvas,0,y,W,13,dx,y,W,13);
          rect(0,y,W,i%3?1:3,i%2?'#50dfff91':'#ff254c7d');
        }
        g.globalAlpha=tear;
        rect(0,0,W,H,'#03091b');g.globalAlpha=1;
      }
      g.restore();return;
    }
    if (!short && t<2.06) {
      g.globalAlpha=1-smooth((t-1.55)/.51);
      rect(0,0,W,H,'#03091b');g.globalAlpha=1;
    }
    // A carrier-sized shadow crosses the pilot before the nose breaks cover.
    if (ship && !short && t>1.6 && t<4.6) {
      const flight=smooth((t-1.6)/3);
      g.globalAlpha=.76*sin(flight*Math.PI);
      const span=w*(s.reduced?1.16:1.82);
      g.drawImage(silhouette(ship),cx-span/2,(H+span)*flight-span,span,span);
      g.globalAlpha=1;
    }
    if (ship && u>0) {
      const span=w*(1+(s.reduced?0:.36*sin(u*Math.PI)));
      const y=-w*.53+(top+8*sin(1.15*1.6)+w*.53)*u;
      shadow(ship,cx+7,y+18,span,span,.5);
      g.drawImage(ship,cx-span/2,y-span/2,span,span);
      US.installed(g,'usa_af1',cx,y,span);
      const emerge=smooth(short?(t-.92)/.71:(t-5.86)/.86);
      US.hatch(g,cx,y,span,emerge,short?0:t-timing.flight,s.reduced);
      for(const d of [-1,1]) {
        const x=cx+d*span*.486;
        const pulse=s.reduced?.65:Math.max(0,sin(t*8))**5;
        if(pulse>0) star(x,y-span*.15,3+pulse*9,'#ff2c48');
      }
      if (!short) entryWake(s,u,span,y);
    }
    if (wing && !short && t>2.51 && t<5.21) {
      const v=sat((t-2.51)/2.7);
      for (const d of [-1,1]) {
        const bank=smooth((v-.41)/.57);
        const x=cx+d*W*(.225+.4*bank),y=H*(-.1+.91*v);
        const width=(58+37*v)*(s.reduced?.87:1);
        g.save();g.translate(x,y);g.rotate(-d*.81*bank);
        g.globalAlpha=smooth((t-2.51)/.52)*(1-smooth((t-4.8)/.41));
        for(const k of [-1,1]){
          line(k*width*.36,-10,k*width*.47,-167,1.5,'#9fe4ffa1');
          line(k*6,-21,k*6,-91,5,'#4794ff73');
          line(k*6,-21,k*6,-65,2,'#d0f6ff');
        }
        g.drawImage(wing,-width/2,-width/2,width,width);
        g.restore();
      }
    }
    player(s);
    if (!short && t<4.64) {
      const portrait=Stages.hull('usa_transmission');
      const y=round(H*.524),len=Math.min(W-18,488),left=round(cx-len/2);
      const size=portrait?round(len*.375):0,h=Math.max(size+16,144);
      const x=left+size+5+(len-size)/2,width=len-size-30;
      const fade=smooth((t-1.55)/.19)*(1-smooth((t-4.12)/.52));
      g.save();g.globalAlpha=fade;
      if (!s.reduced) g.translate(0,round((1-fade)*14));
      const plate=g.createLinearGradient(left,0,left+len,0);
      plate.addColorStop(0,'#253756');plate.addColorStop(.53,'#071a31');plate.addColorStop(1,'#040b1a');
      rect(left-2,y-h/2-3,len+4,h+6,'#020a1a');
      rect(left,y-h/2,len,h,plate);
      rect(left,y-h/2,len,2,'#9ec3eb');rect(left,y+h/2-2,len,2,'#427794');
      if (portrait) {
        const px=left+8,py=y-size/2;
        g.imageSmoothingQuality='high';
        g.drawImage(portrait,px,py,size,size);
        for (const dx of [0,size-2]) for (const dy of [0,size-2]) {
          rect(px+dx-(dx?9:0),py+dy,11,2,'#c6f7ff');
          rect(px+dx,py+dy-(dy?9:0),2,11,'#c6f7ff');
        }
        if (!s.reduced) {
          const scan=py+((t-1.55)*94)%(size-3);
          rect(px,scan,size,3,'#60dbff24');
          rect(px,scan+2,size,1,'#d9ffff45');
        }
      }
      const bar=y-h/2+20;
      rect(x-width/2,bar-10,width,20,'#751e32');
      disc(x-width/2+10,bar,3,'#ff9c8c');
      text('PRIORITY  //  28000',x,bar,Math.min(14,width*.068),'#fff0e9');
      if(t>1.73) text('ARCHIVE  /  REPLAY',x,bar+25,Math.min(16,width*.066),'#badeff');
      for(const [i,line] of ['MAKE AMERICA','GREAT AGAIN!'].entries()){
        const z=smooth((t-1.91-.42*i)/.18);
        if (!z) continue;
        g.globalAlpha=fade*z;
        text(line,x,y+4+i*30+(s.reduced?0:(1-z)*6),Math.min(30,width*.12),i?'#ffd276':'#ffffff');
      }
      g.globalAlpha=fade;
      const base=y+h/2-15;
      for(let i=-31;i<=31;i++){
        const a=s.reduced?3:1+Math.abs(sin(i*24)*cos(.36*i+13*t))*6,xx=x+i*width/64;
        line(xx,base-a,xx,base+a,1,'#76dfff');
      }
      g.restore();
    }
    if (short || t>=timing.identify) {
      const y=Math.max(H*.61,top+w*.5+59);
      const stage=short?t:t-timing.identify;
      g.save();
      if(!s.reduced && stage<.29) {
        g.globalAlpha=(1-stage/.29)**2*.68;
        rect(0,0,W,H,'#d3f3ff');g.globalAlpha=1;
      }
      Entrance.nameplate(g,s,W,y,smooth(stage/.23));
      if(short) {
        g.globalAlpha=1-exit;
        text('ARCHIVE  /  REPLAY',cx,y+64,15,'#c8eeff');
      }
      g.restore();
    }
    g.restore();
  }
  function missionClear(s,x,y) {
    const t=s.clock, {rate,elapsed,misses}=s.summary;
    const sat=v=>Math.min(1,Math.max(0,v)), enter=s.reduced?1:sat(t/.31);
    const gold='#ffda6c',ice='#97f6ff';
    g.save();
    g.globalAlpha=enter*sat((2.83-t)/.31);
    g.translate(x,y+22*(1-enter)**3);
    // Gold wing insignia and a machined plate with a short highlight sweep.
    const p=g.createLinearGradient(0,-106,0,116);
    p.addColorStop(0,'#203956f7');p.addColorStop(.38,'#071224fa');p.addColorStop(1,'#0d2035ef');
    g.beginPath();g.moveTo(-193,-92);g.lineTo(-174,-111);g.lineTo(174,-111);
    g.lineTo(193,-92);g.lineTo(193,90);g.lineTo(170,113);g.lineTo(-170,113);g.lineTo(-193,90);g.closePath();
    g.fillStyle=p;g.fill();g.lineWidth=3;g.strokeStyle='#060e1f';g.stroke();
    g.lineWidth=1;g.strokeStyle='#88acbb';g.stroke();
    for (const d of [-1,1]) {
      line(d*43,-111,d*174,-111,4,gold);
      line(d*170,112,d*84,112,3,ice);
      for(let i=0;i<3;i++){
        const len=35+(85-i*21)*enter;
        line(d*25,-127+i*8,d*len,-127+i*8,5,gold);
      }
      for(let i=0;i<4;i++)line(d*(163-i*11),-84,d*(156-i*11),-72,4,'#4f7189');
    }
    g.beginPath();
    for(let i=0;i<10;i++){
      const a=tau*i/10,r=i%2?11:25;
      g.lineTo(sin(a)*r,-122-cos(a)*r);
    }
    g.closePath();g.fillStyle=gold;g.fill();g.strokeStyle='#fff4c5';g.lineWidth=1;g.stroke();
    text((s.story?'LANTERN':s.map.code)+'   /   '+s.suit.call,0,-79,15,ice);
    g.font='400 44px "Russo One",sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle='#020917';
    g.strokeText('MISSION CLEAR',0,-39,351);
    const shine=g.createLinearGradient(0,-60,0,-21);
    for (const [v,c] of [[0,'white'],[.47,'#ffeb9b'],[.5,'#f28e28'],[1,'#fff491']]) shine.addColorStop(v,c);
    g.fillStyle=shine;g.fillText('MISSION CLEAR',0,-40,351);
    for(const [i,[label,value]] of [['INTERCEPTS',rate+'%'],['HITS TAKEN',misses || 'NO HIT']].entries()) {
      const yy=i*27+1;
      text(label,-149,yy,16,'#c8ddf0','left');
      text(value,149,yy,17,'white','right');
    }
    line(-149,52,149,52,1,'#6082a2');
    text(s.personalBest?'NEW BEST':'CLEAR TIME',-149,80,18,ice,'left');
    text(D.clock(elapsed,true),149,80,26,gold,'right');
    if (!s.reduced && t<1.34) star(-174+348*sat((t-.32)/.95),-52,12*sin(Math.PI*sat((t-.32)/.95)),'white');
    g.restore();
  }
  function overlay(s) {
    const W=D.WIDTH, H=D.HEIGHT, cx=W/2;
    if (s.phase==='clear') {
      if (s.review) {
        panel(H*.43,86,'#63deff');
        text('REVIEW COMPLETE',cx,H*.43+29,25,'#9bfbff');
        text((s.story?'WWIII':s.map.country.toUpperCase())+'  /  '+s.reviewed.length+' ENCOUNTERS',cx,H*.43+57,13,'#fff');
      } else missionClear(s,cx,H*.44);
    } else if (s.phase==='warning') {
      const hue=Math.floor(s.time*6)%2?'#ff365a':'#ff9c40';
      const incoming=D.BOSSES[s.waveSeed];
      const y=H*.44;
      text('WARNING',cx,y-75,36,hue);
      Entrance.nameplate(g,s,W,y,Math.min(1,s.clock*5));
      text(incoming.arms,cx,y+65,14,'#9eeaff');
    } else if (s.mission>0) {
      US.title(g,s);
    } else if (s.boss?.mid && !s.cutIns && s.boss.age<1.57) {
      const a=s.boss.age;
      g.save();g.globalAlpha=Math.min(1,a*6,(1.57-a)*5);
      const y=H*.55;
      panel(y-35,71,'#efa745');
      text(s.map.code==='USA'?Entrance.contact(s.boss.def.id):'MIDBOSS  //  '+s.sector.title,cx,y-13,13,'#ffca72');
      text(s.boss.def.name,cx,y+10,21,'#fffbdf');
      g.restore();
    } else if (s.boss?.cloak && !s.boss.cloak.type) {
      const u=s.boss.cloak.age;
      text(u<(s.boss.def.world?2.46:2.84)?'SIGNAL LOST':'RADAR CONTACT',cx,43,15,'#85faff');
    }
    if (s.course?.active && s.phase==='wave' && !s.ultimateTime) {
      const c=s.course, end=c.nodes.at(-1).atResult;
      const alpha=Math.min(1,(s.clock-c.first)*4,end==null?1:Math.max(0,1-(s.clock-end-.62)*3));
      if (alpha>0) {
        const goal=c.sea?'FOLLOW THE PING':'FLY THROUGH THE GATES';
        const won=c.complete && c.reward?('  /  '+c.reward+' SP'):'';
        const prompt=(c.complete?(c.sea?'SIGNAL FOUND':'CLEAN RUN')+won:goal+'  '+c.count+'/'+c.nodes.length);
        const y=s.player.y<75?H-32:30;
        g.save();g.globalAlpha=alpha;
        const strip=g.createLinearGradient(cx-152,0,cx+152,0);
        for(const [k,tint] of [[0,'#00142300'],[.16,'#001423e3'],[.84,'#001423e3'],[1,'#00142300']]) strip.addColorStop(k,tint);
        rect(cx-152,y-16,304,32,strip);
        for(let i=0;i<c.nodes.length;i++) {
          const x=cx+(i-(c.nodes.length-1)*.5)*31;
          rect(x-13,y+11,26,3,c.nodes[i].result==='found'?'#62ffbf':c.nodes[i].result?'#788998':'#3b7b92');
        }
        text(prompt,cx,y-3,14,'#a7ffde');g.restore();
      }
    }
    if (s.boss?.run && !s.boss.dead) {
      const r=s.boss.run,won=r.success!=null;
      const released=!r.recon && !s.hazards.some(h=>h.night===r && !h.launched);
      const focus=r.recon?r.frames[r.photos]-r.age<.45:r.lock>0;
      const color=won?'#81ffdd':focus || !r.recon?'#ffe8a2':'#bcefff';
      // Keep the text off the pilot even during close passes above the wing.
      const height=s.player.y<100?H-29:s.boss.rage && r.age<1.17?60:23;
      const label=won?(r.recon?'EVADED':'BAYS DISRUPTED')+(r.reward?'  /  '+r.reward+' SP':''):
        r.recon?(r.photos===r.frames.length?'ESCORT FIRE':'DODGE THE SCAN  '+(r.photos+1)+'/'+r.frames.length):
          released?'BOMBS AWAY':'TRACK THE SHADOW';
      g.save();g.globalAlpha=Math.min(1,r.age*6,(r.end-r.age)*5);
      g.translate(cx,height);g.fillStyle='#051327db';g.fillRect(-119,-14,238,28);
      g.fillStyle=color;
      for (const side of [-1,1]) {
        g.fillRect(118*side,-14,2,28);
        g.fillRect(118*side,-14,-side*12,2);
        g.fillRect(118*side,12,-side*12,2);
      }
      text(label,0,0,15,color);
      g.restore();
    }
    if(s.boss?.rage && !s.boss.dead) {
      const a=s.boss.elapsed-s.boss.rage.at;
      const t=Math.min(1,a*7,(1.17-a)*4);
      if (t>0) {
        const y=s.boss.run && s.player.y<100?H-64:s.boss.launch!=null?62:23;
        g.save();g.globalAlpha=t;
        const stripe=g.createLinearGradient(0,0,W,0);
        for(const [i,c] of [[0,'#71002900'],[.31,'#890329d4'],[.5,'#38051df7'],[.69,'#890329d4'],[1,'#71002900']])stripe.addColorStop(i,c);
        rect(0,y-16,W,32,stripe);
        const b=s.boss, order=b.rage.command;
        const move=b.def.id==='usa_raptor_mid' && !b.rear?'Phantom cross':D.attackName(b.def,order||'rage');
        text((order?'ORDER  /  ':'RAGE  /  ')+move.toUpperCase(),cx,y,19,'#ffdf9e');
        g.restore();
      }
    }
    if (s.boss?.launch!=null && !s.boss.dead) {
      const n=Math.ceil(s.boss.launch), urgent=n<=10;
      g.save();
      g.translate(cx,24);
      const tone=urgent?'#ff3962':'#ffd769';
      g.fillStyle='#060d20df';g.strokeStyle=tone;g.lineWidth=2;
      g.beginPath();g.moveTo(-119,-16);g.lineTo(119,-16);g.lineTo(105,15);g.lineTo(-105,15);
      g.closePath();g.fill();g.stroke();
      for (const k of [-1,1]) for(let i=0;i<3;i++) {
        const x=k*(122+9*i);
        line(x,10,x+10*k,-11,5,tone);
      }
      text('NUCLEAR LAUNCH',-38,0,13,'#ffedd7');
      if (urgent) {
        for (let j=0;j<10;j++) rect(-100+20*j,18,18,4,j<n?tone:'#201a28');
      }
      text(D.clock(n),66,0,22,urgent?'#ff715f':tone);
      if (urgent && !s.reduced) {
        g.globalAlpha=.12+.29*(s.boss.launch%1)**3;
        g.strokeStyle='#ff2546';g.lineWidth=12;g.strokeRect(-cx,-24,W,H);
      }
      g.restore();
    }
    if (s.notice && s.phase!=='clear' && !(s.ultimateTime && s.cutIns)) text(s.notice.text,cx,H-21,15,s.notice.color);
  }
  // A short lens flare faces the strongest slowdown. Never cover a projectile's core.
  function infinityField(s) {
    const {x,y}=s.player, r=D.INFINITY_RADIUS;
    let nearest;
    for (const b of s.bullets) if (b.slow && (!nearest || b.slow>nearest.slow)) nearest=b;
    if (!nearest) return;
    g.save();
    g.translate(x,y);
    const strength=Math.sqrt(nearest.slow);
    g.globalAlpha*=Math.min(1,strength*4);
    ring(0,0,r,'#7ddcff94',1.4);
    if (!s.reduced) {
      const lens=g.createRadialGradient(0,0,r*.42,0,0,r);
      lens.addColorStop(0,'#008aff00');lens.addColorStop(.78,'#38b5ff1f');lens.addColorStop(1,'#83f7ff45');
      g.fillStyle=lens;g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fill();
      g.rotate(Math.atan2(nearest.y-y,nearest.x-x));
      for (let i=0;i<3;i++) {
        const u=(s.time*1.38+i/3)%1;
        const angle=.24+strength*.29+u*.25;
        g.beginPath();g.arc(0,0,r*(1-.44*u),-angle,angle);
        g.lineWidth=1+strength*1.8;g.strokeStyle='rgba(184,252,255,'+(1-u)+')';g.stroke();
      }
    }
    g.restore();
  }
  // Cache one opaque keyline and a narrow luminous rim at native canvas
  // resolution. A ring stays visible on bright snow AND over a dark cloud.
  // Keep the white center and the threat red independent of player opacity.
  let threatLens=null;
  function threatSprite() {
    if (threatLens) return threatLens;
    const tile=document.createElement('canvas');
    tile.width=tile.height=24;
    const pen=tile.getContext('2d');
    const aura=pen.createRadialGradient(12,12,5,12,12,12);
    aura.addColorStop(0,'#ff004dc9');aura.addColorStop(.52,'#ff064446');aura.addColorStop(1,'#ff004400');
    pen.fillStyle=aura;pen.fillRect(0,0,24,24);
    for (const [r,ink] of [[8,'#160721'],[6.5,'#ff92ab'],[5.7,D.THREAT],[3.2,'#ffffff']]) {
      pen.beginPath();pen.arc(12,12,r,0,tau);pen.fillStyle=ink;pen.fill();
    }
    const glass=pen.createRadialGradient(12,12,0,12,12,5.8);
    glass.addColorStop(0,'#fff');glass.addColorStop(.47,'#fff');
    glass.addColorStop(.58,'#ff91a4');glass.addColorStop(.68,D.THREAT);glass.addColorStop(1,D.THREAT);
    pen.fillStyle=glass;pen.beginPath();pen.arc(12,12,5.8,0,tau);pen.fill();
    pen.fillStyle='#ffeaf1';pen.fillRect(8,8,2,1);
    return threatLens=tile;
  }
  function liveMissile(b,reduced) {
    // Point the nose along velocity, including the turn while tracking.
    const a=Math.atan2(b.vy,b.vx);
    g.save();g.translate(b.x,b.y);g.rotate(a);
    if (!reduced) {
      line(-11,0,-35,0,6,'#f74d667d');
      line(-13,0,-27,0,2.5,'#ffe4aa');
    }
    g.beginPath();g.moveTo(12,0);g.lineTo(2,5);g.lineTo(-7,5);
    g.lineTo(-14,9);g.lineTo(-11,0);g.lineTo(-14,-9);
    g.lineTo(-7,-5);g.lineTo(2,-5);g.closePath();
    g.strokeStyle='#160d24';g.lineWidth=3.5;g.lineJoin='round';g.stroke();
    g.fillStyle='#e9114c';g.fill();
    for(const d of [-1,1]) line(-11,6*d,-6,3*d,1.8,'#ffb7aa');
    line(-6,-3,3,-3,1.2,'#ffb1b1');
    line(-4,0,7,0,3,'#fffdf1');disc(0,0,3.1,'#fff');
    g.restore();
  }
  function liveMine(b,reduced) {
    const {x,y,count=8,fuse=0}=b;
    const t=T.clamp(1-fuse/.8,0,1);
    g.save();
    if (b.depth && !reduced) {
      const k=1-fuse%.52/.52;
      ring(x,y,13+k*31,'#afffff98',1.7);
    }
    if (b.echo) {
      // Two false radar returns fade as the real aircraft reacquires.
      const r=18+13*(1-fuse%.38/.38);
      for (const d of [-1,1]) {
        g.beginPath();g.arc(x,y,r,d*Math.PI/2-.62,d*Math.PI/2+.62);
        g.lineWidth=2;g.strokeStyle='#ffd9adac';g.stroke();
      }
    }
    if (b.canister) {
      // A live fragmentation canister falls nose-first. Its fuse is
      // the brightening nose and the spokes point down each fragment track.
      g.save();g.translate(x,y);g.rotate(Math.atan2(-b.vx,b.vy));
      const casing=Stages.hull('usa_bomb');
      if (casing) g.drawImage(casing,-7,-21,14,36);
      g.restore();
    } else {
      disc(x,y,11.5,'#170e27');
      ring(x,y,9.7,'#f52c55',2.4);
    }
    // Spokes are the actual headings of the fragments, right down
    // to the half-step offset of an even-sized fan.
    for (let k=0;k<count;k++) {
      const a=Math.PI/2+(k-(count-1)/2)*tau/count;
      const dx=cos(a),dy=sin(a),r=13+6*t*t;
      line(x+dx*10,y+dy*10,x+dx*r,y+dy*r,3.4,'#330f27');
      line(x+dx*9,y+dy*9,x+dx*r,y+dy*r,1.7,t>.77?'#fff9de':'#ff476c');
    }
    if (b.canister) {
      US.flightBadge(g,x,y,true,6);
      if (t>.7) star(x,y,3+t*6,'#fff3b5');
      g.restore();return;
    }
    if(t>0) {
      g.beginPath();g.arc(x,y,8.5,-tau/4,tau*(t-.25));
      g.lineWidth=2.4;g.strokeStyle='#fffdec';g.stroke();
    }
    disc(x,y,6.4,D.THREAT);disc(x,y,3+1.5*t,'#fff');
    g.restore();
  }
  function drawEnemyDangerForeground(s) {
    if (s.suit.id==='gojo' && !s.ultimateTime) infinityField(s);
    if (s.map.code==='USA') {
      // At point-blank range the scan rails pass underneath the wings.
      // Continue their edges over the hull around the pilot, behind live fire.
      const b=s.boss,r=b?.run;
      if (r?.recon && !b.dead && r.photos<r.frames.length && !T.lost(s) &&
          s.player.y<b.y+b.height*.55) {
        const y=s.player.y, mid=r.target.x;
        const hold=r.frames[r.photos]-r.age<=.45;
        const width=hold?r.radius:r.target.width||r.radius;
        const color=hold?'#ffcc6f':'#85f4ff';
        for (const side of [-1,1]) {
          const x=mid+side*width;
          line(x,y-27,x,y+27,4,'#061225');
          line(x,y-26,x,y+26,1.7,color);
          for (const d of [-1,1]) line(x,y+d*26,x-side*10,y+d*26,2,color);
        }
      }
      // Large cast frames cannot hide the dangerous in-flight contact.
      for(const h of s.hazards) {
        if (D.flightContact(h) && h.launched && !h.fired) US.flightBadge(g,h.x,h.y,true);
      }
    }
    if (s.space) Orbit.links(g,s);
    const bright=s.map.code==='USA' && s.bullets.length?threatSprite():null;
    for (const b of s.bullets) {
      const {x,y}=b, c=D.THREAT;
      if (bright && b.kind==='rocket') { liveMissile(b,s.reduced); continue; }
      if (bright && b.kind==='mine') { liveMine(b,s.reduced); continue; }
      if (b.kind==='mine') {
        ring(x,y,10,c,2);
        for (let k=0;k<6;k++) {
          const a=k*tau/6+s.time*3;
          line(x+7*cos(a),y+7*sin(a),x+13*cos(a),y+13*sin(a),2,c);
        }
        if (b.depth && !s.reduced) {
          const u=1-b.fuse%.52/.52;
          ring(x,y,12+u*36,'#affeef88',2);
        }
        if(b.fuse<.46) ring(x,y,12+5*sin(b.fuse*27),'#fff2f8',1);
      }
      if (b.kind==='rocket') {
        line(x,y,x-b.vx*.085,y-b.vy*.085,6,'#ff3062ba');
        line(x,y,x-b.vx*.066,y-b.vy*.066,2,'#ffdba1');
      }
      if (b.slow) {
        if (!s.reduced) {
          const t=.068*Math.sqrt(b.slow);
          line(x,y,x-b.vx*t,y-b.vy*t,4,'#47bcffa9');
          line(x,y,x-b.vx*t,y-b.vy*t,1,'#c9fffe');
        }
        ring(x,y,8+2*b.slow,'#a8faffda',1+b.slow);
      }
      if (bright) {
        if ((b.vx || b.vy) && !s.reduced) {
          const length=Math.min(.052,22/Math.hypot(b.vx,b.vy));
          line(x,y,x-b.vx*length,y-b.vy*length,4,'#ff154970');
          line(x,y,x-b.vx*length*.74,y-b.vy*length*.74,1.6,'#ff9bafbd');
        }
        g.drawImage(bright,round(x)-12,round(y)-12);
        continue;
      }
      rect(x-5,y-5,11,11,'#26091c');
      rect(x-6,y-3,13,7,'#26091c'); rect(x-3,y-6,7,13,'#26091c');
      rect(x-4,y-4,9,9,c); rect(x-5,y-2,11,5,c); rect(x-2,y-5,5,11,c);
      rect(x-2,y-2,5,5,'#ffffff');
    }
    const p=s.player;
    if (p.precision) ring(p.x,p.y,24,'#9afffca8',1);
  }
  function bossAttacks(s) {
    US.signatures(g,s,shadow);
    for (const h of s.hazards) if (h.kind==='carrier') Light.reactor(g,s,h);
  }
  function renderGame(s) {
    const W=D.WIDTH, H=D.HEIGHT;
    if (s.phase==='reentry') return window.IronGame.Horizon.descent(g,s,pilot,capsule);
    if (s.passage) return window.IronGame.Horizon.draw(g,s,pilot,capsule);
    if (s.phase==='flyby') { Entrance.draw(g,s); return; }
    if (s.phase==='approach') {
      if (s.waveSeed==='trident') return window.IronGame.Trident.draw(g,s,player,shadow);
      if (s.waveSeed==='usa_af1') return commandEntry(s);
      const def=D.BOSSES[s.waveSeed];
      if (def.orbital) Orbit.approach(g,s);
      else if (def.world || ['virginia','emals'].includes(def.pattern)) WorldArt.approach(g,s,shadow);
      else US.approach(g,s,shadow);
      player(s); drawEnemyDangerForeground(s);
      return;
    }
    if (s.wreck) { g.save(); US.shake(g,s); }
    const shake=s.boss?.shock && !s.reduced && !s.strike;
    if (shake) {
      const k=s.boss.shock*14;
      g.save();g.translate(k*Math.sin(s.time*82),k*Math.cos(s.time*67));
    }
    if (s.strike) { g.save();US.strikeCamera(g,s); }
    if (s.space) Orbit.sky(g,s);
    else Stages.draw(g,s);
    if (s.boss?.run || s.falling?.run) US.interceptSky(g,s);
    if (s.course?.active) US.course(g,s);
    escortShadow(s);
    if (s.boss?.ruins) US.runwayDamage(g,s,s.boss.ruins);
    if (s.surfaceMarks?.length) US.terrainScars(g,s);
    if (s.vapor?.length) US.seaWake(g,s);
    if (s.boss?.turnCut) {rearCut(s);return;}
    if (s.strike) {
      US.whiteout(g,s,player);g.restore();
      const t=s.strike.age;
      g.save();
      if (t<1.43) {
        g.globalAlpha=Math.min(1,t*9,(1.43-t)*4);
        const y=H*(s.player.y>H*.62?.35:.76);
        rect(0,y-20,W,40,'#100f18cf');
        for (const side of [-1,1]) {
          rect(0,y+side*20,W,2,'#ff6534');
          for (let j=0;j<4;j++) {
            const x=W/2+side*(142+j*11);
            line(x,y-13,x-8*side,y+13,5,'#ff9a2e');
          }
        }
        text('MISSILE LAUNCHED',W/2,y,23,'#fff4d8');
      } else if (t>D.VIRGINIA.caption && s.mode!=='result') {
        g.globalAlpha=Math.min(1,(t-D.VIRGINIA.caption)*3,(D.VIRGINIA.end-t)*5);
        text(s.review?'REVIEW  /  FLEET':'FLEET LOST',W/2,H*.52,36,'#fff2c7');
      }
      g.restore();
      return;
    }
    if (s.phase==='depart') { US.depart(g,s,pilot); return; }
    if (s.story) window.IronGame.Crisis.draw(g,s,Stages);
    const reversed=D.reversed(s);
    if (reversed) {g.save();g.translate(0,H);g.scale(1,-1);}
    const domain=s.ultimateTime>0 && s.suit.id==='gojo';
    if (domain) { Light.voidSky(g,s);g.save();Light.domainCamera(g,s); }
    for (const e of s.enemies) if (e.ground) enemy(e,s);
    for (const e of s.enemies) if (!e.ground && !e.emals && !e.role && !e.launched && !e.fromBay) enemy(e,s);
    // Damage is applied after the phase step. Keep the hull visible
    // until the real-time wreck clock takes over on the next step.
    const fallen=s.falling || (s.boss?.dead && s.boss.mid?s.boss:null);
    if (fallen) {
      const b=fallen,hull=Stages.hull(b.def.id),age=s.falling?s.clock:0;
      if (b.def.orbital) Orbit.fall(g,s,b,age);
      else if (b.def.joint) WorldArt.withdraw(g,b,hull,age,s.reduced);
      else if (b.def.world || b.def.raid) US.remains(g,b,age/1.48,s.reduced);
      else if (hull) (b.def.pattern==='virginia'?US.submarine:US.apache)(g,b,hull,s.time,s.reduced,age);
      if (!b.def.orbital && !b.def.joint) US.pressure(g,b,age,s.reduced);
    }
    boss(s.boss,s.time,s.reduced,s);
    // Flight-deck launches must pass over the hull, including the dive telegraph.
    for (const e of s.enemies) if (e.fromBay || e.emals || e.role || (e.launched && !e.ground)) enemy(e,s);
    if (domain) g.restore();
    if (s.stasis>0) Light.stun(g,s);
    US.lightSpill(g,s);
    drawHazards(s);
    flightLayer(s,reversed,domain);
    if (shake) g.restore();
    if (s.wreck) g.restore();
    if (s.map.code!=='USA' && s.sector && s.encounter>0 && s.phase==='wave' && s.clock<.4) US.fade(g,1-s.clock/.4);
  }
  // Use the actual pilot rig, projectiles, skill cuts and danger layer in both campaigns.
  function flightLayer(s,reversed=false,domain=false) {
    const W=D.WIDTH,H=D.HEIGHT;
    const film=s.ultimateTime>0 && (s.suit.tech ? Stages.hull(s.suit.id+'Action') : s.cutIns && (s.suit.id==='gojo'
      ?Stages.hull('infinity'):Stages.hull('yasakani') && Stages.hull('sunburst')));
    const charging=film && s.ultimateTime>1.96;
    if (film) bossAttacks(s);
    const drawItems=()=>{
      for (const item of s.items) {
        if (!reversed) capsule(item);
        else {
          g.save();g.translate(0,item.y*2);g.scale(1,-1);capsule(item);g.restore();
        }
      }
    };
    if (charging) drawItems();
    g.globalAlpha=s.opacity;
    if (s.ray) Light.guided(g,s);
    for (const b of s.shots) if (b.kind!=='star') projectile(b);
    specials(s);
    for (const b of s.shots) if (b.kind==='star') projectile(b);
    for (const f of s.effects) {
      if (f.kind==='label' || f.kind==='damage' || s.reduced && ['spark','wave'].includes(f.kind)) continue;
      g.globalAlpha=s.opacity*Math.min(1,2*f.life/f.duration)*(s.reduced ? .55 : 1);
      effect(f,s);
    }
    g.globalAlpha=1;
    if (s.wreck) US.explode(g,s);
    if (!charging) drawItems();
    if (!s.earth && s.phase==='clear' && s.clock>=2.5) US.depart(g,s,pilot,s.clock-2.5);
    else if (!film) player(s);
    if (!film) bossAttacks(s);
    if (reversed) g.restore();
    for (const f of s.effects) {
      if (f.kind!=='label' && f.kind!=='damage') continue;
      const readout=reversed?{...f,y:H-f.y}:f;
      if (f.kind==='label') effect(readout,s);
      else if (f.kind==='damage' && f.life>0) {
        g.globalAlpha=Math.min(1,f.life*5);
        effect(readout,s);
        g.globalAlpha=1;
      }
    }
    if (domain) Light.voidFront(g,s);
    if (s.stasis>0) text('STUN  '+s.stasis.toFixed(1)+' s',W/2,54,19,'#bef9ff');
    if (s.hitStop && reversed) pilotHit({...s,hitStop:{...s.hitStop,y:H-s.hitStop.y}});
    else pilotHit(s);
    if (!s.earth) overlay(s);
    if (!s.earth && s.boss?.def.fusion && !s.boss.dead) window.IronGame.Trident.hp(g,s.boss);
    if (reversed) {g.save();g.translate(0,H);g.scale(1,-1);}
    drawEnemyDangerForeground(s);
    if (reversed) g.restore();
  }
  function storyLayer(context,s,solo=false) {
    const previous=g;
    g=context;g.save();
    try { if(solo) player(s); else flightLayer(s); }
    finally {g.restore();g=previous;}
  }
  function readySignal(s,left) {
    const x=D.WIDTH/2, py=D.reversed(s)?D.HEIGHT-s.player.y:s.player.y;
    const y=py>D.HEIGHT*.5?D.HEIGHT*.32:D.HEIGHT*.68;
    g.save();
    rect(0,y-31,D.WIDTH,62,'#04101ee6');
    const step=Math.ceil(left*2);
    text('READY   '+step,x,y,26,'#fffbe2');
    for (const side of [-1,1]) for (let j=0;j<3;j++) {
      const at=x+side*(88+j*14);
      line(at,y-10,at+side*5,y+10,6,j<step?'#ffca54':'#32485a');
    }
    g.restore();
  }
  return {init,resize,renderGame,readySignal,storyLayer};
})(window.IronGame);
