/* 화면 비율에 맞춘 정수 픽셀 버퍼. 국가별 실존 전투기·무인기 도트와 기습 무기 예고선을 렌더링한다. */
'use strict';
window.IronGame.Renderer = (function ({Data:D, Stages, Entrance, USScenes:US, WorldArt, Light, Tactics:T, Abilities:Skills}) {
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
    g.font='900 '+size+'px "Courier New", monospace';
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

  const unitWidth={f35c:53,f16:48,a10:67,m113:37,deck:59,stryker:38,bradley:42,burke:26,raptor:51,hornet:50,valkyrie:56,cargo:83};
  // Separate once into small textures. Hit masks are cached per texture too.
  const atlasRects={f35c:[45,29,538,568],a10:[632,27,615,570],
    m113:[143,655,340,560],f16:[668,642,543,591]};
  const unitTiles={};
  function unitArt(model) {
    if (!atlasRects[model]) return Stages.hull('usa_'+model);
    if (unitTiles[model]) return unitTiles[model];
    const atlas=Stages.hull('usa_units');
    if (!atlas) return null;
    const rect=atlasRects[model],tile=document.createElement('canvas');
    tile.width=unitWidth[model]*2;
    tile.height=round(tile.width*rect[3]/rect[2]);
    const ctx=tile.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(atlas,...rect,0,0,tile.width,tile.height);
    return unitTiles[model]=tile;
  }
  // Cache alpha silhouettes, never read back pixels or filter the full screen.
  const masks=new WeakMap();
  function unitSprite(e,art,x,y,w,h) {
    g.drawImage(art,x,y,w,h);
    if (!e.flash) return;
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
    g.globalAlpha=.78*e.flash/D.HIT_TIME;
    g.drawImage(mask,x,y,w,h);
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
  function drawUnit(e,art) {
    const w=unitWidth[e.model]*(e.kind==='heavy'?1.56:1), h=w*art.height/art.width;
    g.save();
    g.translate(round(e.x),round(e.y));
    g.rotate(e.bank||0);
    if (e.model==='deck') {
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
    } else if (e.model==='burke') {
      for (const side of [-1,1]) line(0,h*.4,side*w*.95,-h*.55,2,'#96eaffaa');
    } else if (!e.ground && e.kind!=='supply') {
      for (const side of [-1,1]) rect(side*w*.1-2,-h*.39-5,4,12,'#ffb247');
    }
    unitSprite(e,art,round(-w/2),round(-h/2),round(w),round(h));
    g.restore();
    if (e.kind==='supply') text(e.cargo,e.x,e.y+21,16,'#ffe764');
    else if (e.fire<.28 && e.fire>0) star(e.x,e.y+h*.39,7,'#ff395f');
  }
  function enemy(e,s) {
    const {x,y}=e, art=s.map.art;
    if (e.dead || y < -48) return;
    if (e.model==='howitzer') {
      const art=Stages.hull('battery');
      if (art) {
        g.drawImage(art,0,0,512,1024,x-33,y-43,68,136);
        if (e.flash) impact(e,e);
      }
      return;
    }
    const model=e.model && unitArt(e.model);
    const hull=e.hull && Stages.hull(e.hull);
    if (hull) WorldArt.unit(g,e,hull,s,unitSprite);
    else if (model) drawUnit(e,model);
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
      if (e.bank) g.rotate(e.bank);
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
    if (e.stun>0) ring(x,y,e.r+4,'#8bf6ff');
  }
  function drawHazards(s) {
    if (!s.hazards || !s.hazards.length) return;
    for (const h of s.hazards) {
      if (h.ordnance) { US.payload(g,h,s.reduced); continue; }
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
    g.save(); g.globalAlpha=alpha;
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
  function drawUSABoss(b,ship,time,reduced) {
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
    } else if (!submarine) shadow(ship,x+7,y+distance,w,h,wing?.76:carrier?.31:.5);
    if (carrier) {
      for (let i=0;i<84;i++) {
        const t=(time*.76+i*.618)%1;
        const u=(i%2?1:-1)*t;
        rect(x+u*w*.38,y+h*(.48-.24*t)+6*sin(i+time*5),3+(i%8),2,i%3?'#93eaffaa':'#ffffff');
      }
    }
    if (b.def.pattern==='sentinel' && !b.parts[2].dead) {
      for (const o of b.parts[2].ports) {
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
    else g.drawImage(ship,round(x-w/2),round(y-h/2),round(w),round(h));
    for (const t of b.parts) for (const o of t.ports) {
      if (t.dead) {
        disc(o.x,o.y,10,'#150f22');
        rect(o.x-5,o.y,10,3,'#ff662a');
        disc(o.x+sin(time*12)*4,o.y-8-time*35%28,6,'#241f3ccc');
        continue;
      }
      const core=t.index===3, color=core ? (b.exposed?'#ff346c':'#ffcd65') : t.index===2?'#94eaff':'#ffb246';
      if (core) {
        const r=16+sin(time*6)*2;
        for (const i of [-1,1]) for (const j of [-1,1]) {
          rect(o.x+i*r-1,o.y+j*r,3,-j*7,color);
          rect(o.x+i*r,o.y+j*r-1,-i*7,3,color);
        }
      } else {
        if (carrier && t.index<2) deckGun(o.x,o.y);
        disc(o.x,o.y,5,'#200b30'); disc(o.x,o.y,3,color); rect(o.x-1,o.y-2,2,3,'white');
      }
      if (b.timer<.2 && !core && b.def.pattern!=='cannon') star(o.x,o.y,10,color);
      impact(t,o);
    }
  }
  function boss(b,time,reduced) {
    if (!b || b.dead) return;
    const image=Stages.hull(b.def.id);
    if (!image) {
      // An asset that has not decoded yet still has visible, hittable mounts.
      ellipseHull(b);
      return;
    }
    if (b.def.pattern==='emals') fujian(b,image,time,reduced);
    else if (b.def.world) WorldArt.hull(g,b,image,time,reduced,shadow);
    else drawUSABoss(b,image,time,reduced);
    const hot=Math.max(...b.parts.map(t=>t.flash));
    if (hot && !b.cloak) {
      // A short pale flash, confined to the hull, not the entire playfield.
      g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
      g.globalCompositeOperation='lighter';
      g.globalAlpha=(reduced?.13:.34)*Math.pow(hot/D.HIT_TIME,2);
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
  function pilot(s,x,y,size,attack) {
    const image=Stages.hull(s.suit.id+'Flight');
    g.save(); g.translate(round(x),round(y));
    if (image) g.drawImage(image,attack?264:0,0,264,264,-size/2,-size/2,size,size);
    else disc(0,0,size*.35,s.suit.color);
    g.restore();
  }
  function player(s) {
    const p=s.player, color=s.suit.color;
    const trail=round(11+6*sin(s.time*42));
    for (const dir of [-1,1]) {
      rect(p.x+dir*5-3,p.y+17,6,trail+8,color);
      rect(p.x+dir*5-1,p.y+17,2,trail+4,'#fff');
    }
    if (p.safe && Math.floor(s.time*11)%2) g.globalAlpha=.62;
    const attack=s.ultimateTime>0 || s.skills.length>0 || s.boss || s.enemies.some(e=>e.y>0 && e.y<p.y);
    if (!Light.pose(g,s)) pilot(s,p.x,p.y,D.PILOT_SIZE,attack && !p.entry);
    g.globalAlpha=1;
    if (p.safe>0) ring(p.x,p.y,30+sin(s.time*13)*2,'#88edffcd',1.5);
  }
  function projectile(b) {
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
    const {x,y}=item;
    if (item.life<1.5 && Math.floor(item.age*12)%2) return;
    const color=D.ITEMS[item.id].color, w=item.id==='SP'?17:14;
    for (const [r,c] of [[3,'#0c0823'],[1,color],[0,'#241534']]) {
      rect(x-w-r,y-9-r,2*(w+r),18+2*r,c); rect(x-w-r+4,y-13-r,2*(w+r-4),26+2*r,c);
    }
    rect(x-w+4,y-11,w,2,'#fffbc5');
    rect(x-w+4,y+9,w*2-8,2,color);
    text(item.id,x,y+1,w===17 ? 15 : 20,color);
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
    const {x,y,size:r,color:c}=f, t=1-f.life/f.duration;
    if (f.kind==='detonation') {WorldArt.detonation(g,f,t,s.reduced);return;}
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
    if (f.kind==='damage') {
      const sign=x>D.WIDTH*.5?-1:1;
      const ax=T.clamp(x+sign*48,58,D.WIDTH-58), ay=Math.max(24,y-30-t*48);
      const big=f.amount>=500;
      g.save();
      g.translate(ax,ay);
      const z=s.reduced?1:1+.21*Math.exp(-10*t);
      g.scale(z,z);
      text('−'+round(f.amount).toLocaleString('en-US'),0,0,big?24:20,big?'#ffca58':'#fff7db');
      if (f.hits>=2) text(f.hits+' HITS',0,18,12,'#ffce78');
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
      for (let j=0;j<11;j++) {
        const a=j*2.39;
        const dx=x+sin(a)*r*t*.88, dy=y+cos(a)*r*t*.88-t*10;
        const u=Math.max(1,round(r*(1-t)*(.21+.12*(j%3))));
        rect(dx-u,dy-u,u*2,u*2,c);
        rect(dx-u*.6,dy-u*.6,u*1.2,u*1.2,t<.5?'#fff3a6':'#ffe1bf');
      }
      if (t<.52) star(x,y,r*(.95-t),'#fff9ca');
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
    if (s.suit.id==='kizaru') {
      for (const skill of s.skills) Light.skill(g,s,skill);
      if (s.ultimateTime>0 && !(s.cutIns && Light.cinematic(g,s))) lightWheel(s);
    } else {
      for (const c of s.skills) Light.sorcery(g,s,c);
      if (s.ultimateTime>0) Light.domain(g,s);
    }
  }
  function missionClear(s,x,y) {
    const t=s.clock, {rate,score,bonus}=s.summary;
    const sat=v=>Math.min(1,Math.max(0,v)), enter=s.reduced?1:sat(t/.31);
    const u=s.reduced?1:sat((t-.37)/.83);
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
    text(s.map.code+'   /   '+s.suit.call,0,-79,15,ice);
    g.font='italic 1000 41px "DejaVu Sans",sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.lineWidth=6;g.strokeStyle='#020917';
    g.strokeText('MISSION CLEAR',0,-39,351);
    const shine=g.createLinearGradient(0,-60,0,-21);
    for (const [v,c] of [[0,'white'],[.47,'#ffeb9b'],[.5,'#f28e28'],[1,'#fff491']]) shine.addColorStop(v,c);
    g.fillStyle=shine;g.fillText('MISSION CLEAR',0,-40,351);
    for(const [i,[label,value]] of [['KILL RATE',rate+'%'],['NO-MISS BONUS','+'+bonus]].entries()) {
      const yy=i*27+1;
      text(label,-149,yy,16,'#c8ddf0','left');
      text(value,149,yy,17,'white','right');
    }
    line(-149,52,149,52,1,'#6082a2');
    text('BONUS',-149,80,18,ice,'left');
    text('+'+round(score*(1-(1-u)**3))+' PTS',149,80,24,gold,'right');
    if (!s.reduced && t<1.34) star(-174+348*sat((t-.32)/.95),-52,12*sin(Math.PI*sat((t-.32)/.95)),'white');
    g.restore();
  }
  function overlay(s) {
    const W=D.WIDTH, H=D.HEIGHT, cx=W/2;
    if (s.phase==='clear') {
      if (s.review) {
        panel(H*.43,86,'#63deff');
        text('REVIEW COMPLETE',cx,H*.43+29,25,'#9bfbff');
        text(s.map.country.toUpperCase()+'  /  '+s.reviewed.length+' ENCOUNTERS',cx,H*.43+57,13,'#fff');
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
      text('MIDBOSS  //  '+s.sector.title,cx,y-13,13,'#ffca72');
      text(s.boss.def.name,cx,y+10,21,'#fffbdf');
      g.restore();
    } else if (s.boss?.cloak) {
      const u=s.boss.cloak.age;
      text(u<2.84?'SIGNAL LOST':'RADAR CONTACT',cx,43,15,'#85faff');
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
  function drawEnemyDangerForeground(s) {
    if (s.suit.id==='gojo' && !s.ultimateTime) infinityField(s);
    for (const b of s.bullets) {
      const {x,y}=b, c=D.THREAT;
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
      rect(x-5,y-5,11,11,'#26091c');
      rect(x-6,y-3,13,7,'#26091c'); rect(x-3,y-6,7,13,'#26091c');
      rect(x-4,y-4,9,9,c); rect(x-5,y-2,11,5,c); rect(x-2,y-5,5,11,c);
      rect(x-2,y-2,5,5,'#ffffff');
    }
    const p=s.player;
    if (p.precision) ring(p.x,p.y,24,'#9afffca8',1);
  }
  function bossAttacks(s) {
    US.signatures(g,s);
    for (const h of s.hazards) if (h.kind==='carrier') Light.reactor(g,s,h);
  }
  function renderGame(s) {
    const W=D.WIDTH, H=D.HEIGHT;
    if (s.phase==='flyby') { Entrance.draw(g,s); return; }
    if (s.phase==='approach') {
      const def=D.BOSSES[s.waveSeed];
      if (def.world || ['virginia','emals'].includes(def.pattern)) WorldArt.approach(g,s,shadow);
      else US.approach(g,s,shadow);
      player(s); drawEnemyDangerForeground(s);
      return;
    }
    if (s.wreck) { g.save(); US.shake(g,s); }
    Stages.draw(g,s);
    if (s.phase==='depart') { US.depart(g,s,pilot); return; }
    if (s.ultimateTime>0 && s.suit.id==='gojo') Light.voidSky(g,s);
    for (const e of s.enemies) if (e.ground) enemy(e,s);
    for (const e of s.enemies) if (!e.ground && !e.emals) enemy(e,s);
    if (s.falling) {
      const b=s.falling, hull=Stages.hull(b.def.id);
      if (b.def.world) US.remains(g,b,s.clock/1.48,s.reduced);
      else if (hull) (b.def.pattern==='virginia'?US.submarine:US.apache)(g,b,hull,s.time,s.reduced,s.clock);
    }
    boss(s.boss,s.time,s.reduced);
    for (const e of s.enemies) if (e.emals) enemy(e,s);
    drawHazards(s);
    const film=s.ultimateTime>0 && s.cutIns && (s.suit.id==='gojo'
      ?Stages.hull('infinity'):Stages.hull('yasakani') && Stages.hull('sunburst'));
    const charging=film && s.ultimateTime>1.96;
    if (film) bossAttacks(s);
    if (charging) for (const item of s.items) capsule(item);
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
    if (!charging) for (const item of s.items) capsule(item);
    if (s.phase==='clear' && s.clock>=2.5) US.depart(g,s,pilot,s.clock-2.5);
    else if (!film) player(s);
    if (!film) bossAttacks(s);
    for (const f of s.effects) {
      if (f.kind==='label') effect(f,s);
      else if (f.kind==='damage') {
        g.globalAlpha=Math.min(1,f.life*5);
        effect(f,s);
        g.globalAlpha=1;
      }
    }
    overlay(s);
    drawEnemyDangerForeground(s);
    if (s.wreck) g.restore();
    if (s.sector && s.encounter>0 && s.phase==='wave' && s.clock<.4) US.fade(g,1-s.clock/.4);
  }
  return {init,resize,renderGame};
})(window.IronGame);
