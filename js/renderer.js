/* 화면 비율에 맞춘 정수 픽셀 버퍼. 국가별 실존 전투기·무인기 도트와 기습 무기 예고선을 렌더링한다. */
'use strict';
window.IronGame.Renderer = (function ({Data:D, Stages, USScenes:US, Tactics:T, Arsenal:G, Abilities:Skills}) {
  const tau=Math.PI*2;
  const round=Math.round, sin=Math.sin, cos=Math.cos;
  let g;
  const sprites={fighters:{},heavies:{}};
  // 국가별 실존 전투기(쌍발 스텔스·카나드 델타·자폭 드론) 및 스텔스 전익 무인기(UCAV) 도트 설계도
  const grids={
    stealth:[
      '....23...','...2342..','....234..','..3.2452.','.34.23452','343223455',
      '333323456','234433466','123443344','.12233442','..1123432','....12332','......232','.......21'],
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

  const unitWidth={stryker:38,bradley:42,burke:26,raptor:51,hornet:50,valkyrie:56,cargo:83};
  function drawUnit(e,art) {
    const w=unitWidth[e.model]*(e.kind==='heavy'?1.56:1), h=w*art.height/art.width;
    g.save();
    g.translate(round(e.x),round(e.y));
    g.rotate(e.bank||0);
    if (e.model==='burke') {
      for (const side of [-1,1]) line(0,h*.4,side*w*.95,-h*.55,2,'#96eaffaa');
    } else if (!e.ground && e.kind!=='supply') {
      for (const side of [-1,1]) rect(side*w*.1-2,-h*.39-5,4,12,'#ffb247');
    }
    g.drawImage(art,round(-w/2),round(-h/2),round(w),round(h));
    g.restore();
    if (e.kind==='supply') text(e.cargo,e.x,e.y+21,16,'#ffe764');
    else if (e.fire<.28 && e.fire>0) star(e.x,e.y+h*.39,7,'#ff395f');
  }
  function enemy(e,s) {
    const {x,y}=e, art=s.map.art;
    if (e.dead || y < -48) return;
    const model=e.model && Stages.hull('usa_'+e.model);
    if (model) drawUnit(e,model);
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
      const sprite=e.kind==='supply' ? sprites.supply : (e.kind==='heavy' ? sprites.heavies[art] : sprites.fighters[art]) || sprites.fighters.kor;
      g.save(); g.translate(round(x),round(y));
      if (e.bank) g.rotate(e.bank);
      for (const side of [-1,1]) {
        const dx=size*.2*side;
        rect(dx-2,-size*.46,5,11,'#ff5138');
        rect(dx-1,-size*.53,2,10+sin(s.time*33)*3,'#ffe96b');
      }
      g.drawImage(sprite,round(-size/2),round(-size*.35),size,round(size*.7));
      g.restore();
      if (e.kind==='supply' && e.cargo) text(e.cargo,x,y-4,15,'#ffed86');
    }
    if (e.flash>0) star(x,y,11,'#ff8454');
    if (e.stun>0) ring(x,y,e.r+4,'#8bf6ff');
  }
  function drawHazards(s) {
    if (!s.hazards || !s.hazards.length) return;
    for (const h of s.hazards) {
      if (!h.fired) {
        const pulse=Math.floor(s.time*16)%2;
        const ratio=1-h.warn/h.maxWarn;
        g.save();
        g.setLineDash([10,7]);
        line(h.x0,h.y0,h.x1,h.y1,pulse?3:2,pulse?'#fff7a8':h.color);
        g.setLineDash([]);
        g.restore();
        if (h.reticle) {
          ring(h.x1,h.y1,38-ratio*20,h.color,2.5);
          ring(h.x1,h.y1,14,'#fff4b8',1.5);
          text(h.tag,h.x1,h.y1-28,11,h.color);
        } else {
          const mx=(h.x0+h.x1)/2, my=T.clamp((h.y0+h.y1)*.38,44,D.HEIGHT-120);
          star(h.x0,Math.max(14,h.y0),8,h.color);
          if (h.tag) text('⚠ '+h.tag,mx,my,11,pulse?'#fff6b0':h.color);
        }
      } else {
        if (h.kind==='intercept') continue;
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
  const silhouettes={};
  function shadow(id,ship,x,y,w,h,alpha) {
    if (!silhouettes[id]) {
      const tile=document.createElement('canvas');
      tile.width=ship.width; tile.height=ship.height;
      const ctx=tile.getContext('2d');
      ctx.drawImage(ship,0,0);
      ctx.globalCompositeOperation='source-in';
      ctx.fillStyle='#050322'; ctx.fillRect(0,0,tile.width,tile.height);
      silhouettes[id]=tile;
    }
    g.save(); g.globalAlpha=alpha;
    g.drawImage(silhouettes[id],round(x-w/2),round(y-h/2),round(w),round(h));
    g.restore();
  }
  function drawUSABoss(b,ship,time) {
    const {x,y,width:w,height:h}=b;
    if (b.dashing) {
      const d=b.dashing, u=1-d.life/.57;
      const a=Math.atan2(d.y1-d.y0,d.x1-d.x0)-Math.PI/2;
      g.save();
      g.translate(d.x0+(d.x1-d.x0)*u,d.y0+(d.y1-d.y0)*u);
      g.rotate(a);
      for (let i=4;i>=0;i--) {
        g.globalAlpha=i ? .18/i : 1;
        g.drawImage(ship,-w*.33,-h*.33-i*22,w*.66,h*.66);
      }
      g.restore();
      return;
    }
    const wing=b.def.pattern==='pincer';
    const distance=wing?44+Math.max(0,.94-b.timer)*65:18;
    shadow(b.def.id,ship,x+7,y+distance,w,h,wing?.76:.5);
    if (b.def.pattern==='intercept' && !b.parts[2].dead) {
      for (const o of b.parts[2].ports) {
        const trail=34+sin(time*34)*8;
        rect(o.x-5,o.y-trail,11,trail,'#47affca3');
        rect(o.x-2,o.y-trail*.82,5,trail*.82,'#d3ffff');
      }
    }
    g.drawImage(ship,round(x-w/2),round(y-h/2),round(w),round(h));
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
        disc(o.x,o.y,5,'#200b30'); disc(o.x,o.y,3,color); rect(o.x-1,o.y-2,2,3,'white');
      }
      if (t.flash>0 || b.timer<.2 && !core) star(o.x,o.y,10,color);
    }
  }
  function boss(b,time) {
    if (!b || b.dead) return;
    const x=round(b.x), y=round(b.y);
    const ship=Stages.hull(b.def.id);
    if (ship && b.width) { drawUSABoss(b,ship,time); return; }
    const w=b.exposed ? 252 : 296, h=b.exposed ? 178 : 210;
    if (ship) {
      if (b.shed>0) {
        g.save(); g.globalAlpha=b.shed/.62;
        for (const sign of [-1,1]) {
          const start=sign<0 ? 0 : ship.width*.68;
          g.drawImage(ship,start,0,ship.width*.32,ship.height,
            x+sign*(108+(.62-b.shed)*198)-47,y-95-(.62-b.shed)*53,94,194);
        }
        g.restore();
      }
      g.drawImage(ship,x-w/2,y-h/2,w,h);
    } else rect(x-w/2,y-65,w,130,'#636593');
    for (const t of b.parts) for (const o of t.ports) {
      const px=round(o.x),py=round(o.y);
      if (t.dead) {
        disc(px,py,15,'#15101b'); ring(px,py,13,'#5c3542',2.5);
        rect(px-7,py+1,10,4,'#ff5924');
        disc(px+5*sin(time*9),py-15-((time*32)%40),7,'#333a4eb8');
        continue;
      }
      const core=t.part==='core', engine=t.part==='engine';
      const color=core ? b.exposed ? '#ff336e' : '#ff4d42' : engine ? '#42e0ff' : '#ffba3b';
      if (engine) {
        const tail=11+round(7*(1+sin(time*37)));
        rect(px-4,py-tail-8,8,tail,'#1088db');
        rect(px-2,py-tail-5,4,tail,'#9efbff');
      }
      if (!core && !engine) {
        rect(px-11,py-9,22,18,'#263042');
        rect(px-9,py-7,18,14,'#8c9db5');
        for (const dx of [-5,5]) {
          rect(px+dx-3,py+5,6,17,'#1a2130');
          rect(px+dx-2,py+6,4,15,'#cad6e8');
        }
      }
      const r=core ? (b.exposed?22:15) : engine?9:11;
      ring(px,py,r+2,'#111728',3);
      ring(px,py,r,color,2);
      disc(px,py,r*.48,color);
      disc(px-1,py-1,r*.24,'#fffce0');
      if (core && b.exposed) {
        for (const sx of [-1,1]) for (const sy of [-1,1]) {
          line(px+sx*26,py+sy*16,px+sx*26,py+sy*26,2,'#ff4a78');
          line(px+sx*16,py+sy*26,px+sx*26,py+sy*26,2,'#ff4a78');
        }
      }
      if (b.timer<.28 && !engine) star(px,py,r+3,color);
      if (t.flash>0 || core && b.exposed && Math.sin(time*13)>.7) star(px,py,r+5,'#ffd863');
    }
  }

  function pilot(s,x,y,size,attack,roll=0) {
    const image=Stages.hull(s.suit.id+'Flight');
    g.save(); g.translate(round(x),round(y));
    if (roll>0) { g.rotate(roll/.21*tau); g.scale(.8,1); }
    if (image) g.drawImage(image,attack?264:0,0,264,264,-size/2,-size/2,size,size);
    else disc(0,0,size*.35,s.suit.color);
    g.restore();
  }
  function player(s) {
    const p=s.player, color=s.suit.color;
    const trail=round(11+6*sin(s.time*42)+p.roll*180);
    for (const dir of [-1,1]) {
      rect(p.x+dir*5-3,p.y+17,6,trail+8,color);
      rect(p.x+dir*5-1,p.y+17,2,trail+4,'#fff');
    }
    for (const c of G.options(s)) {
      rect(c.x-5,c.y-6,11,15,'#0a0d28');
      rect(c.x-3,c.y-7,7,13,'#707096');
      rect(c.x-2,c.y-5,5,9,color);
      rect(c.x,c.y-6,2,6,'#fff');
      rect(c.x-1,c.y+7,3,trail*.55,color);
    }
    if (p.safe && Math.floor(s.time*11)%2) g.globalAlpha=.62;
    const attack=s.bombTime>0 || s.skills.length>0 || s.boss || s.enemies.some(e=>e.y>0 && e.y<p.y);
    pilot(s,p.x,p.y,66,attack && !p.entry && !p.roll,p.roll);
    g.globalAlpha=1;
    if (p.safe>0) ring(p.x,p.y,30+sin(s.time*13)*2,'#88edffcd',1.5);
  }
  function projectile(b) {
    const {x,y,color:c,r}=b;
    if (b.kind==='star') { star(x,y,7,c); return; }
    if (b.kind==='blue' || b.kind==='red' || b.kind==='purple' || b.kind==='gravity') {
      const big=r>15;
      disc(x,y,r*1.17,c+'5a'); ring(x,y,r,c,big?4:2);
      disc(x,y,r*.72,big?'#240741':c);
      disc(x-r*.18,y-r*.14,r*.34,'#fff');
      if (big) for (let i=0;i<12;i++) {
        const a=b.age*4+i*tau/12;
        star(x+cos(a)*r*.86,y+sin(a)*r*.86,4,i%2?'#88eaff':'#ff4aa1');
      }
      return;
    }
    const k=b.kind==='ray' ? .056 : .017;
    const dx=b.vx*k,dy=b.vy*k;
    line(x,y,x-dx,y-dy,r*1.85,c+'65');
    line(x,y,x-dx,y-dy,r,c);
    line(x,y,x-dx*.75,y-dy*.75,2,'#fff');
    if (b.kind==='ray') {
      const w=1+Math.abs(sin(b.age*20))*2;
      for (const dir of [-1,1]) {
        line(x,y,x-dx*.32+dir*w,y-dy*.32,1,'#fff4ab');
        line(x-dx*.32+dir*w,y-dy*.32,x-dx,y-dy,1,'#ffb313');
      }
      star(x,y,round(r*1.42),c);
      rect(x-1,y-6,2,10,'#fff');
    }
    if (b.kind==='missile') rect(x-2,y-5,5,9,'#f1edda');
  }
  function capsule(item) {
    const {x,y}=item;
    if (item.life<1.5 && Math.floor(item.age*12)%2) return;
    if (item.id==='gold') {
      const bright=T.bright(item), w=round(4+Math.abs(cos(item.age*tau/1.16))*9);
      rect(x-w-2,y-8,w*2+4,16,'#260f1a');
      rect(x-w,y-6,w*2,12,bright?'#ffdf42':'#bd620f');
      rect(x-w+2,y-5,w*2-4,6,bright?'#fffed8':'#ffbf1b');
      rect(x-w+3,y+3,w*2-6,2,'#ff9823');
      if (bright) star(x+w-3,y-6,6,'#fff281');
      return;
    }
    const color=D.ITEMS[item.id].color, w=item.id==='1UP'?21:14;
    for (const [r,c] of [[3,'#0c0823'],[1,color],[0,'#241534']]) {
      rect(x-w-r,y-9-r,2*(w+r),18+2*r,c); rect(x-w-r+4,y-13-r,2*(w+r-4),26+2*r,c);
    }
    rect(x-w+4,y-11,w,2,'#fffbc5');
    rect(x-w+4,y+9,w*2-8,2,item.id==='U'?'#ffcb16':color);
    text(item.id,x,y+1,w===21 ? 15 : 20,color);
  }
  function effect(f) {
    const {x,y,size:r,color:c}=f, t=1-f.life/f.duration;
    if (f.kind==='label') { text(f.text,x,y-29*t,13,c); return; }
    if (f.kind==='beam') {
      line(x,y,f.end.x,f.end.y,r*1.9,c+'66');
      line(x,y,f.end.x,f.end.y,r,c);
      line(x,y,f.end.x,f.end.y,Math.max(1,r*.44),'#fff');
      star(f.end.x,f.end.y,9,c);
    } else if (f.kind==='wave') {
      ring(x,y,r*t,c,1+4*(1-t));
      ring(x,y,r*t*.91,'#ffffff75',1);
    } else if (f.kind==='slash') {
      g.save(); g.translate(x,y); g.rotate(-f.side*.8);
      for (let i=0;i<30;i++) {
        const a=(i-15)*.068;
        const xx=sin(a)*r, yy=(1-cos(a))*r-18+r*t*.42;
        rect(xx,yy,9,(15-Math.abs(i-15))*1.5,c);
        rect(xx,yy+1,8,15-Math.abs(i-15),'#fff');
      }
      g.restore();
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
  function specials(s) {
    for (const skill of s.skills) {
      if (skill.id==='F') {
        const {x,y}=skill;
        disc(x,y,94,'#190434bb');
        for (let i=0;i<6;i++) {
          const r=151-(i*25+s.time*123)%145;
          ring(x,y,r,i%2?'#82dfff':'#ae49ff',2);
          star(x+sin(r*.057)*r,y+cos(r*.057)*r,6,'#64ffff');
        }
        disc(x,y,28,'#09021a'); ring(x,y,27,'#fffffa',4);
      } else if (skill.id==='W') {
        if (s.suit.id==='gojo') ring(s.player.x,s.player.y,85,'#77ccff');
        for (const o of Skills.formation(s,skill)) {
          if (s.suit.id==='gojo') disc(o.x,o.y,11,o.i?'#ff2857':'#39aaff');
          else pilot(s,o.x,o.y,52,true);
        }
      }
    }
  }
  function overlay(s) {
    const W=D.WIDTH, H=D.HEIGHT, cx=W/2;
    if (s.phase==='clear') {
      const r=s.summary;
      panel(217,249,'#ffc635');
      text(s.map.code+'  /  STAGE CLEAR',cx,255,30,'#ffe95c');
      for (const [i,line] of ['KILL RATE       '+r.rate+'%', 'BEST GOLD CHAIN  ×'+r.chain,
        'NO-MISS BONUS   +'+r.bonus].entries()) text(line,cx,302+31*i,17,'#fff');
      text('STAGE BONUS  +'+r.score+' PTS',cx,417,21,'#6dfcff');
    } else if (s.phase==='warning') {
      const hue=Math.floor(s.time*6)%2?'#ff365a':'#ff9c40';
      const incoming=D.BOSSES[s.waveSeed];
      panel(246,114,hue);
      text('WARNING',cx,280,36,hue);
      text(incoming ? incoming.name : '// FLAGSHIP APPROACHING',cx,317,17,'#fff1c1');
      if (incoming?.arms) text(incoming.arms,cx,341,13,'#9eeaff');
    } else if (s.sector && s.mission>0) {
      US.title(g,s);
    } else if (s.mission>0) {
      const y=248;
      panel(y,108,'#64deff');
      text('['+s.map.code+'] '+s.map.country+' — MISSION START!',cx,y+30,21,'#ffe662');
      const place=s.map.zone+'  ·  '+s.map.units;
      text(place,cx,y+62,14,'#f9ffff');
      text('THREAT: '+s.map.hazardName,cx,y+86,12,'#ff9b85');
    } else if (s.boss) {
      const mode=s.boss.phase ? ['','HIGH-SPEED PASS','DRONE ESCORT','CROSS STRIKE'][s.boss.phase] : s.boss.exposed?'OVERHEAT':'';
      text('['+s.map.code+'] '+s.boss.def.name+(mode?'  /  '+mode:''),cx,15,14,s.boss.exposed?'#ff9473':'#fffecd');
    }
    if (s.cutin>0) {
      const art=Stages.hull(s.suit.id+'Portrait'), left=Math.max(0,cx-210);
      panel(54,98,s.suit.color);
      if (art) g.drawImage(art,0,36,art.width,166,left,57,156,92);
      text(s.suit.bomb,left+288,107,17,s.suit.color);
    } else if (s.notice && s.phase!=='clear') text(s.notice.text,cx,H-21,15,s.notice.color);
  }
  function drawEnemyDangerForeground(s) {
    for (const b of s.bullets) {
      const {x,y}=b, c=b.kind==='aim'?'#ff224b':b.kind==='cross'?'#ff3ab8':'#ff8e30';
      rect(x-5,y-5,11,11,'#26091c');
      rect(x-6,y-3,13,7,'#26091c'); rect(x-3,y-6,7,13,'#26091c');
      rect(x-4,y-4,9,9,c); rect(x-5,y-2,11,5,c); rect(x-2,y-5,5,11,c);
      rect(x-2,y-2,5,5,'#fffee7');
    }
    const p=s.player;
    if (p.precision) ring(p.x,p.y,24,'#9afffca8',1);
    disc(p.x,p.y,D.CORE+2,'#070021');
    disc(p.x,p.y,D.CORE,'#5cfff6'); disc(p.x,p.y,3,'#fff');
  }
  function renderGame(s) {
    const W=D.WIDTH, H=D.HEIGHT;
    if (s.phase==='flyby') { window.IronGame.Entrance.draw(g,s); return; }
    if (s.wreck) { g.save(); US.shake(g,s); }
    Stages.draw(g,s);
    if (s.phase==='depart') { US.depart(g,s,pilot); return; }
    if (s.bombTime>0 && s.suit.id==='gojo') {
      const cx=W/2, cy=H*.33, reach=Math.ceil(Math.hypot(W,H)*.76);
      rect(0,0,W,H,'#050013dd');
      for (let i=0;i<96;i++) {
        const r=(s.time*316+i*77)%reach;
        line(cx+r*sin(i),cy+r*cos(i),cx+r*1.12*sin(i),cy+r*1.12*cos(i),1,'#9dd4ff95');
      }
    }
    for (const e of s.enemies) if (e.ground) enemy(e,s);
    for (const e of s.enemies) if (!e.ground) enemy(e,s);
    boss(s.boss,s.time);
    drawHazards(s);
    g.globalAlpha=s.opacity;
    specials(s);
    for (const b of s.shots) projectile(b);
    for (const f of s.effects) {
      if (f.kind==='label' || s.reduced && ['spark','wave'].includes(f.kind)) continue;
      g.globalAlpha=s.opacity*Math.min(1,2*f.life/f.duration)*(s.reduced ? .55 : 1);
      effect(f);
    }
    g.globalAlpha=1;
    if (s.wreck) US.explode(g,s);
    for (const item of s.items) capsule(item);
    player(s);
    for (const f of s.effects) if (f.kind==='label') effect(f);
    overlay(s);
    drawEnemyDangerForeground(s);
    if (s.wreck) g.restore();
    if (s.sector && s.encounter>0 && s.phase==='wave' && s.clock<.4) US.fade(g,1-s.clock/.4);
  }
  return {init,resize,renderGame};
})(window.IronGame);
