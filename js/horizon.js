'use strict';
// Playable geography between combat beats. The player, HUD, sky and ocean
// share the combat buffer. No full-screen curtain or intermediate menu.
window.IronGame.Horizon=(function({Data:D,Stages,Passage:F}) {
  const {PI,sin,cos,abs,min,max}=Math, TAU=PI*2;
  const sat=v=>max(0,min(v,1)), fade=v=>sat(v)*sat(v)*(3-2*sat(v));
  const bell=(t,a,b,c,d)=>fade((t-a)/(b-a))*fade((d-t)/(d-c));
  const mix=(a,b,t)=>a+(b-a)*t;
  const mint='#80ffe3',gold='#ffdb7c';
  // A single scratch plate is reused at native canvas resolution.
  let buffer;
  function plate(w,h) {
    if (!buffer) buffer=document.createElement('canvas');
    if (buffer.width!==w || buffer.height!==h) {buffer.width=w;buffer.height=h;}
    const c=buffer.getContext('2d');
    c.clearRect(0,0,w,h);c.imageSmoothingEnabled=true;
    return c;
  }
  function light(g,x,y,r,color,strength=1,ratio=1) {
    if (!(strength>0 && r>0)) return;
    g.save();g.translate(x,y);g.scale(1,ratio);g.globalAlpha*=sat(strength);
    const grad=g.createRadialGradient(0,0,0,0,0,r);
    grad.addColorStop(0,'#ffffea');grad.addColorStop(.15,color);
    grad.addColorStop(.46,color+'5c');grad.addColorStop(1,color+'00');
    g.globalCompositeOperation='lighter';g.fillStyle=grad;g.fillRect(-r,-r,r*2,r*2);g.restore();
  }
  function rim(g,x,y,r,color,width=1.5,ratio=1) {
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();
    g.ellipse(x,y,r,r*ratio,0,0,TAU);g.stroke();
  }
  function line(g,x,y,xx,yy,color,width=1.5) {
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.strokeStyle=color;g.lineWidth=width;g.stroke();
  }
  function word(g,text,x,y,px,color,span) {
    g.font='400 '+px+'px "Russo One", "Arial Black", sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    g.strokeStyle='#080d1d';g.lineWidth=3;
    g.strokeText(text,x,y,span);g.fillStyle=color;g.fillText(text,x,y,span);
  }
  function signal(g,k,x,y,size,angle=0) {
    const sheet=Stages.hull('usa_signal');
    if (!sheet) return;
    g.save();g.translate(x,y);g.rotate(angle);
    g.drawImage(sheet,k%2*384,(k>>1)*384,384,384,-size/2,-size/2,size,size);
    g.restore();
  }
  function clouds(g,s,y,wide,opacity,wind=0) {
    const art=Stages.hull('usa_clouds');
    if (!art || opacity<=0) return;
    const w=D.WIDTH,t=s.passage.age;
    g.save();g.globalAlpha*=sat(opacity);
    for (const d of [-1,1]) {
      const width=w*(wide+d*.1);
      const x=w*(.5+d*(.52+wind+.035*cos(t*.97+d)));
      const cy=y+w*(.109*d+.025*sin(t+d));
      g.save();g.translate(x,cy);g.scale(d,1);
      g.drawImage(art,-width/2,-width*.163,width,width/3);g.restore();
    }
    g.restore();
  }
  function photo(g,key,alpha,offset=0,focus=.5,zoom=1) {
    const art=Stages.hull(key);
    if (!art || alpha<=0) return;
    const w=D.WIDTH,h=D.HEIGHT,scale=max(w/art.width,h/art.height)*zoom;
    const dw=art.width*scale,dh=art.height*scale;
    g.save();g.globalAlpha*=sat(alpha);
    g.drawImage(art,(w-dw)/2,(h-dh)*focus+offset,dw,dh);
    g.restore();
  }
  // Both charts scroll in the same direction. The destination is evaluated
  // at the same origin that campaign.wave() adopts on the following tick.
  function terrain(g,s,f,alpha,scroll) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age,a=sat(alpha);
    if (a<1) Stages.draw(g,{...s,scroll:f.fromScroll+s.map.speed*t});
    if (a===0) return;
    const index=min(3,s.encounter+1),sector=s.map.sectors[index];
    const dest={...s,...f.next,phase:'wave',sector,encounter:index,
      scroll,harborStart:f.endScroll,clock:0,passage:null};
    if (a===1) return Stages.draw(g,dest);
    const c=plate(w,h);
    Stages.draw(c,dest);
    g.save();g.globalAlpha=a;g.drawImage(buffer,0,0);g.restore();
  }
  function strait(g,s,f) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age;
    const shores=Stages.hull('usa_shores');
    // The scrolling shoreline conceals both joins, with the road at the
    // bottom and real harbor water extending past the northern breakwater.
    // Match the first boom's speed until all visible lanes are water.
    // Ease down to the harbor scroll before the side quays enter view.
    const u=sat(t-2.35);
    const y=h*(-1.56+.64*(min(t,2.35)+u)-.24*u*u+.16*max(0,t-3.35));
    // The two rows furthest north drift over open water. Only then do
    // the ends of the piers and harbor cranes scroll into the picture.
    const approach=1.12*min(0,t-6.32);
    terrain(g,s,f,fade((t-1.81)/.84),(t-f.seconds+approach)*s.map.speed);
    if (shores && y<h) {
      const c=plate(w,h),span=h*1.56;
      const col=shores.width/3;
      c.drawImage(shores,(s.sortie%3)*col+4,0,col-8,shores.height,0,y,w,span+1);
      c.globalCompositeOperation='source-atop';
      const dusk=c.createLinearGradient(0,y,0,y+span);
      dusk.addColorStop(0,'#1c235361');dusk.addColorStop(.54,'#370e2335');
      dusk.addColorStop(1,'#0e132658');
      c.fillStyle=dusk;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='destination-in';
      const soft=c.createLinearGradient(0,y,0,y+span);
      soft.addColorStop(0,'#0000');soft.addColorStop(.18,'#000');
      soft.addColorStop(.79,'#000');soft.addColorStop(1,'#0000');
      c.fillStyle=soft;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='source-over';g.drawImage(buffer,0,0);
      if (!s.reduced) {
        // Whitecaps, only over the water side of the illustrated pier.
        for (let i=0;i<24;i++) {
          const x=((i*117.7+t*15)%w),yy=y+span*(.10+.29*((i*9.38)%1));
          if(yy<0 || yy>h) continue;
          const p=.5+.5*sin(t*3+i*8.1);
          line(g,x,yy,x+16*p,yy-p,'#f3fdff60',1.2);
        }
      }
    }
    clouds(g,s,y+1.36*h,.98,bell(t,0,.43,1.62,2.03)*.63,-.08);
    clouds(g,s,y+.12*h,.93,bell(t,2.17,2.65,6.49,7.92)*.51,-.05);
  }
  function chevrons(g,x,y,r,alpha=1,color=mint) {
    g.save();g.globalAlpha*=sat(alpha);
    g.lineCap='round';g.lineJoin='round';
    for (const d of [-1,1]) {
      const edge=x+d*r;
      g.beginPath();g.moveTo(edge,y-7);g.lineTo(edge-d*7,y);g.lineTo(edge,y+7);
      g.strokeStyle='#041831';g.lineWidth=5;g.stroke();
      g.strokeStyle=color;g.lineWidth=2.4;g.stroke();
    }
    g.restore();
  }
  function boom(g,s,f,n) {
    const w=D.WIDTH,t=f.age,{x,y,r}=F.gate(f,n);
    if(y<-73 || y>D.HEIGHT+54) return;
    const pulse=.74+.23*sin(t*5);
    g.save();
    if (n.resolved) g.globalAlpha*=1-.64*fade((t-n.resolved)/.5);
    // The buoy faces sit outside the live opening, never in the lane.
    for (const side of [-1,1]) {
      const edge=x+r*side,bx=edge+side*12;
      const step=max(27,w*.082),amp=2.25*sin(t*3+side);
      const v=(w/2+side*(w/2-bx))/step;
      g.beginPath();g.moveTo(bx,y+2);
      for(let i=1;i<=Math.ceil(v);i++) g.lineTo(bx+side*i*step,y+3.5*sin(t*4+i+side));
      g.strokeStyle='#07182f';g.lineWidth=4;g.stroke();
      g.strokeStyle='#ce6345';g.lineWidth=1.3;g.stroke();
      for(let i=1;i<=Math.ceil(v);i++) {
        const xx=bx+side*i*step,yy=y+3.5*sin(t*4+i+side);
        rim(g,xx,yy+6,15,'#bbffff75',1,.42);
        signal(g,1,xx,yy,41,.15*sin(i+t*4));
        light(g,xx,yy-10,12,'#ff2933',.52+.29*sin(i+t*8));
      }
      rim(g,bx,y+12,19,'#d7fffdc5',2,.4);
      signal(g,3,bx,y+amp-4,46,.07*sin(t*4+side));
      light(g,bx,y+amp-21,18,mint,pulse);
      line(g,edge,y-22,edge,y+14,mint+'cb',2.5);
    }
    if (!n.resolved) {
      const wash=g.createLinearGradient(0,y-52,0,y+21);
      wash.addColorStop(0,'#19fff000');wash.addColorStop(.78,'#16febb68');
      wash.addColorStop(1,'#42ffab00');
      g.fillStyle=wash;g.fillRect(x-r,y-52,r*2,73);
      chevrons(g,x,y,r-10,pulse);
      for (let j=0;j<2;j++) {
        const dy=y+3-j*9-(t*15%8);
        line(g,x-11,dy,x,dy-6,'#ecfffe',2);line(g,x+11,dy,x,dy-6,'#ecfffe',2);
      }
    }
    g.restore();
  }
  function air(g,s,f) {
    const t=f.age,h=D.HEIGHT,w=D.WIDTH;
    terrain(g,s,f,fade((t-.85)/3.45),(t-f.seconds)*s.map.speed);
    const lift=bell(t,0,1.63,2.89,6.18);
    if (lift>0) {
      g.save();g.globalAlpha=.29*lift;
      const vapor=g.createLinearGradient(0,h,0,h*.08);
      vapor.addColorStop(0,'#ffe2a0');vapor.addColorStop(1,'#785373');
      g.fillStyle=vapor;g.fillRect(0,0,w,h);g.restore();
      for(let j=0;j<3;j++) clouds(g,s,h*(t*.46-j*.43-.34),1.45-j*.12,lift*(.66+j*.07),-.14);
    }
  }
  function trail(g,s,f) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age,jet=F.wake(f,0);
    const alive=bell(t,0,.61,7.43,8.57);
    if (!alive) return;
    const {size,rear,bank}=jet;
    const inside=f.onLine || f.charge>=3;
    g.save();g.globalAlpha=alive;
    // Widen from the two exhausts to the scoring width. The line sampled
    // at the pilot, not the aircraft's current X, is the center of the wake.
    const streaks=[];
    for(let y=rear;y<h+20;y+=9) {
      const {x,r}=F.wake(f,y);
      streaks.push({y,x,r});
    }
    if (streaks.length) {
      g.beginPath();
      for(const v of streaks) g.lineTo(v.x-v.r,v.y);
      for(let i=streaks.length-1;i>=0;i--) {const v=streaks[i];g.lineTo(v.x+v.r,v.y);}
      g.closePath();g.fillStyle=inside?'#32ffcc37':'#fff2b023';g.fill();
      for(const d of [-1,1]) {
        g.beginPath();
        for(const v of streaks) g.lineTo(v.x+d*v.r,v.y);
        g.lineWidth=12;g.strokeStyle=inside?'#80ffe333':'#ffd58133';g.stroke();
        g.lineWidth=2;g.strokeStyle=inside?'#aaffefbb':'#ffe0a7ac';g.stroke();
        if (!s.reduced) {
          for(let j=0;j<20;j++) {
            const v=streaks[Math.floor((j/20+t*1.08)%1*streaks.length)];
            const x=v.x+d*v.r+sin(j*31.11)*3;
            line(g,x,v.y,x,v.y+min(22,v.r*.48),'#f6fffad4',1.5);
          }
        }
      }
    }
    if (t>=1.87 && t<=7.37 && s.player.y>rear) {
      const p=F.wake(f,s.player.y);
      chevrons(g,p.x,s.player.y,p.r,1,inside?mint:gold);
    }
    g.save();g.translate(jet.jet,jet.y);g.rotate(bank);
    for(const d of [-1,1]) {
      const x=d*size*.076;
      light(g,x,size*.31,size*.115,'#ff7a32',1,2.1);
      light(g,x,size*.37,size*.051,'#fff2a7',1,4);
    }
    signal(g,2,0,0,size);
    for(const d of [-1,1]) light(g,d*size*.076,size*.296,9,'#ffa724');
    g.restore();g.restore();
  }
  function landfall(g,s,f) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age;
    terrain(g,s,f,fade((t-.23)/2.02),h*.36*(t-f.seconds));
    clouds(g,s,h*(t*.75-.36),1.6,bell(t,0,.83,1.93,2.39)*.78,-.16);
    if (!s.reduced) clouds(g,s,h*(t*.49-.6),1.13,bell(t,.3,1.17,2.76,3.75)*.48,-.02);
    for (const n of f.spots) {
      const {ox,oy,x,y,t:age,r}=F.spot(f,n);
      if (age<-.29 || age>2.65) continue;
      const alarm=n.resolved && !n.ok, lit=alarm?'#ff5938':'#ffe693';
      const dist=Math.hypot(x-ox,y-oy),a=Math.atan2(y-oy,x-ox);
      g.save();g.globalAlpha*=bell(age,-.29,.06,2.32,2.65);
      // Beam haze is harmless. Only the pool on the runway detects you.
      g.save();g.translate(ox,oy);g.rotate(a);
      const shaft=g.createLinearGradient(0,0,dist,0);
      shaft.addColorStop(0,lit+'be');shaft.addColorStop(.17,lit+'4c');
      shaft.addColorStop(.84,lit+'23');shaft.addColorStop(1,lit+'06');
      g.beginPath();g.moveTo(0,-6);g.lineTo(dist,-r*.97);g.lineTo(dist,r*.97);g.lineTo(0,6);g.closePath();
      g.fillStyle=shaft;g.fill();g.restore();
      const foot=g.createRadialGradient(x,y,2,x,y,r);
      foot.addColorStop(0,lit+'a7');foot.addColorStop(.79,lit+'6d');foot.addColorStop(1,lit+'42');
      g.fillStyle=foot;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
      rim(g,x,y,r,lit+'e8',2.1);
      const tower=Stages.hull('usa_towers');
      if (tower) g.drawImage(tower,tower.width*.502,0,tower.width*.246,tower.height,ox-18,oy-11,36,57);
      light(g,ox,oy,29,lit,.86);
      light(g,ox,oy,33,lit,.9,.13);
      g.restore();
    }
  }
  function vehicle(g,k,x,y,w,h,a=0) {
    const sheet=Stages.hull('usa_starship');
    if (!sheet) return;
    g.save();g.translate(x,y);g.rotate(a);
    g.drawImage(sheet,k*288,0,288,768,-w/2,-h/2,w,h);g.restore();
  }
  function support(g,x,y,len,u) {
    g.save();g.translate(x,y);g.rotate(-u*1.29);
    line(g,0,0,len,0,'#0a0c17',9);
    for (const d of [-1,1]) line(g,0,3*d,len,3*d,d>0?'#664538':'#ffdb82',1.8);
    const step=len/6;
    for(let i=0;i<6;i++) {
      const a=i%2?3:-3;
      line(g,i*step,a,(i+1)*step,-a,'#b2855d',1.2);
    }
    light(g,len,0,5,'#ff7836');
    g.restore();
  }
  function launchpad(g,s,f,ship) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age;
    const drift=fade((t-4.28)/2.65);
    const rise=h*drift*1.19;
    const entry=fade((t-.04)/1.16),lift=1-fade((t-4.61)/1.98);
    const flame=fade((t-3.81)/.66);
    if (entry<1) Stages.draw(g,{...s,scroll:f.fromScroll+t*s.map.speed});
    if (t>=4.28) photo(g,f.orbit,1,-h*.24*(1-drift),.55,1.68-.62*fade((t-5.12)/8.05));
    if (t>=4.28 && t<=9.2) {
      const grad=g.createLinearGradient(0,0,0,h);
      grad.addColorStop(0,'#070f2d');grad.addColorStop(.8,'#2e3672');grad.addColorStop(1,'#fb8a72');
      g.save();g.globalAlpha=1-fade((t-6.26)/2.94);
      g.fillStyle=grad;g.fillRect(0,0,w,h);g.restore();
    }
    if (entry>0 && lift>0) {
      // Pad and tower belong to the same moving plane. Pin the hardstand
      // to the booster foot, including on short landscape viewports.
      const span=min(w*1.82,h);
      const pad=h*.287+span*.295*1.79;
      const deck=h*.82;
      g.save();g.globalAlpha=entry;
      g.translate(0,rise);
      const bg=Stages.hull('usa_launch');
      if (bg) {
        const hh=max(h*1.04,w*bg.height/bg.width,pad/.83,(h-pad)/.17);
        const ww=hh*bg.width/bg.height;
        if (rise) {
          g.save();
          const c=plate(w,h);
          c.drawImage(bg,(w-ww)/2,pad-hh*.832,ww,hh);
          const seam=c.createLinearGradient(0,0,0,h*.23);
          seam.addColorStop(0,'#090a1400');seam.addColorStop(1,'#090a14');
          c.globalCompositeOperation='destination-in';c.fillStyle=seam;c.fillRect(0,0,w,h);
          c.globalCompositeOperation='source-over';
          g.globalAlpha*=lift;g.drawImage(buffer,0,0);g.restore();
        } else g.drawImage(bg,(w-ww)/2,pad-hh*.832,ww,hh);
      }
      const tx=w*.5-min(w*.18,h*.112), th=min(deck,span*.84),cy=pad-th*.467;
      vehicle(g,2,tx,cy,th*.319,th);
      for(const y of [.23,.443]) support(g,tx+th*.04,h*y,w*.5-tx-th*.04-ship.size*.054,fade((t-3.06)/.89));
      light(g,tx-2,cy-th*.45,9,'#ff3025',.61+.38*sin(t*4));
      // The two feed lines vent near their couplings while the pressure
      // rises. Exhaust takes over at ground level once the arms swing away.
      if (t>1.12 && t<4.18 && !s.reduced) {
        const vapor=Stages.hull('usa_clouds');
        const a=bell(t,1.12,1.85,3.16,4.18);
        if (vapor) for (let j=0;j<10;j++) {
          const d=j%2?1:-1,k=(t*.79+j*.637)%1;
          const x=w*.5+d*ship.size*(.05+.245*k);
          const y=pad-ship.size*(j%2?1.59:.94)+ship.size*k*(.25+.07*cos(7*j));
          const size=ship.size*(.09+.55*k);
          g.save();g.globalAlpha*=a*.38*sin(k*PI);
          g.drawImage(vapor,x-size*.5,y-size*.16,size,size*.32);g.restore();
        }
      }
      if (flame>0) {
        light(g,w/2,pad,h*.24,'#ff7421',flame,.65);
        light(g,w/2,pad,h*.36,'#ff9419',flame,.12);
        if (!s.reduced) for(let j=0;j<24;j++) {
          const k=(t*1.25+j*.223)%1;
          const x=w/2+(j%2?1:-1)*w*(.049+.51*k);
          const y=pad+h*(.036*sin(j)+.09*k);
          line(g,x,y,x+(x-w/2)*.102,y+1,'#ffc05a99',1.4);
        }
      }
      g.restore();
      clouds(g,s,h*(t*.96-.01),1.63,bell(t,0,.42,.88,1.4)*.84,-.26);
    }
    if (t>4.76 && t<9.35) {
      // Cloud layers at two depths peel away as the horizon appears.
      const fog=bell(t,4.76,5.63,7.38,9.35);
      for(let j=0;j<3;j++) clouds(g,s,((t-4.76)*.66-j*.49)*h,1.6-j*.14,fog*.74,-.1);
    }
    if (t>=6.15 && !s.reduced) {
      g.save();g.globalAlpha=bell(t,6.15,7.32,10.89,13);
      for(let i=0;i<41;i++) {
        const x=(.5+sin(i*4.527)*.47)*w,k=(i*79.11+t*(.43+i%4*.17))%1;
        line(g,x,k*h,x+(x-w/2)*.026,k*h+h*(.029+.018*cos(i*3.4)),'#c1ddff62',.75);
      }
      g.restore();
    }
  }
  function plume(g,x,y,t,r,amount,hot=false) {
    if(amount<=0) return;
    const u=r*(.88+.083*sin(t*93)+.038*sin(t*52)),length=u*(hot?5.46:6.42);
    g.save();g.translate(x,y);g.globalAlpha*=sat(amount);
    g.globalCompositeOperation='lighter';
    light(g,0,u,r*3,hot?'#198dff':'#ff692a',.77,1.74);
    const grad=g.createLinearGradient(0,0,0,length);
    grad.addColorStop(0,'#fffdca');grad.addColorStop(.18,hot?'#c4faff':'#fff283');
    grad.addColorStop(.52,hot?'#1e78ffac':'#ff4e0ba4');
    grad.addColorStop(1,hot?'#70b6ff00':'#fc5b0100');
    for (const side of [-1,0,1]) {
      const offset=side*u*.6;
      g.beginPath();g.moveTo(offset-u*.39,-.31*u);g.lineTo(offset+u*.39,-.31*u);
      g.bezierCurveTo(offset+u*.44,u*2,offset+u*.97,u*3,offset*1.49,length+u*sin(t*60+side));
      g.bezierCurveTo(offset-u*.46,u*3,offset-u*.4,u*.62,offset-u*.39,0);
      g.fillStyle=grad;g.fill();
      light(g,offset,0,u*.41,'#fff5b1',1,3.2);
    }
    g.restore();
  }
  function stack(g,s,f,z) {
    const t=f.age,h=D.HEIGHT,w=D.WIDTH,{x,y,size,angle}=z;
    const entry=fade((t-.48)/.76);
    if (entry<=0 || t>20.19) return;
    const separation=fade((t-9.55)/2.27);
    const hot=fade((t-9.38)/.35);
    const burn=fade((t-3.9)/.49);
    g.save();g.globalAlpha*=entry;
    if (t<11.83) {
      // Decouple the spent stage in world space so steering the ship can
      // never drag the booster back across the satellite link.
      const b=f.staging||{x:x/w,y:y/h,angle};
      const sx=b.x*w-Math.sin(b.angle)*size*1.1-(b.x>.5?1:-1)*w*.32*separation;
      const sy=b.y*h+Math.cos(b.angle)*size*1.1+separation*h*.72;
      g.save();g.translate(sx,sy);g.rotate(b.angle+(b.x>.5?-1:1)*separation*1.43);
      plume(g,0,size*.681,t,size*.073,burn*(1-fade((t-9.32)/.46)));
      vehicle(g,1,0,0,size*.361,size*1.476);
      light(g,0,-size*.655,size*.24,'#ffba54',hot*(1-separation),.34);
      g.restore();
    }
    g.save();g.translate(x,y);g.rotate(angle);
    plume(g,0,size*.45,t,size*.056,hot*(1-.59*bell(t,12,13.6,16.86,17.71)),true);
    vehicle(g,0,0,0,size*.375,size);
    if (t<4.33 || t>=17.28 && t<17.99) {
      light(g,size*.043,size*.015,8,'#ffbf49',.94);
      // Service cabin and beacon stay on the brushed-steel side panel.
      g.fillStyle='#1c232f';g.fillRect(size*.018,-size*.011,size*.037,size*.052);
      g.fillStyle=f.join?'#ffe74b':'#97fce7';g.fillRect(size*.023,-size*.005,size*.025,size*.04);
    }
    if (hot>0) light(g,0,size*.448,12,'#77e6ff');
    g.restore();
    if(t>=1.50 && t<4.05) {
      const k=(t-1.50)/.85, num=3-Math.floor(k);
      const xx=w/2+min(w*.285,h*.145),yy=y+size*.039;
      const u=k%1;
      g.save();g.globalAlpha*=bell(k,0,.14,2.8,3);
      const cyan='#8eefff';
      light(g,xx,yy,34,'#4dc6ff',.35,.95);
      rim(g,xx,yy,23,'#204570be',4);
      g.beginPath();g.arc(xx,yy,23,-PI*.5,TAU*(1-u)-PI*.5);
      g.strokeStyle=num===1?gold:cyan;g.lineWidth=3;g.stroke();
      word(g,String(num),xx,yy+1,23,'#fbfdff',36);
      g.restore();
    }
    if(t>=1.09 && !f.join && t<=2.7) {
      const u=t*2%1;
      chevrons(g,z.port.x,z.port.y,35+u*6);
      rim(g,z.port.x,z.port.y,14+28*u,'#9fffee9c',2);
      if(!s.reduced) {
        const p=s.player;
        for(let j=0;j<7;j++) {
          const k=(j/7+t*.62)%1;
          light(g,mix(p.x,z.port.x,k),mix(p.y,z.port.y,k),5,'#ffc141',.76);
        }
      }
    }
    if(t>=17.29 && t<18.04) {
      const open=bell(t,17.29,17.44,17.59,18.04);
      light(g,z.port.x,z.port.y,38,'#ffb44c',open,.84);
      light(g,z.port.x,z.port.y,61,'#fff591',open,.062);
    }
    if(f.join && t<3.88) light(g,z.port.x,z.port.y,47,'#ffc638',bell(t,f.join.at,f.join.at+.35,3.13,3.81),.53);
    if(t>=3.98 && t<6.13) {
      const u=fade((t-3.98)/2.15);
      clouds(g,s,y+size*1.87+u*h*.065,.62+u*1.48,bell(t,3.98,4.38,5.63,6.13)*.97,-.43+u*.26);
    }
    if (t>=9.49 && t<10.18) {
      const p=bell(t,9.49,9.63,9.74,10.18);
      light(g,x,y+size*.466,84,'#ffcf63',p,.27);
      light(g,x,y+size*.466,37,'#81dfff',p);
    }
    g.restore();
  }
  function wreckage(g,s,f,z) {
    const w=D.WIDTH,h=D.HEIGHT;
    for(const n of f.rocks) {
      const {x,y,r,angle}=F.rock(n.hit?{age:n.resolved}:f,n);
      if (f.age<n.at-1.88 || f.age>n.at+1.14) continue;
      if(y<0) {
        // Flash at the actual entry column. No damage off the glass.
        const xx=w*(n.u-n.dir*.119*.605/.54);
        g.save();g.globalAlpha=fade((f.age-n.at+1.88)/.48);
        for(let i=0;i<2;i++) {
          const yy=14+i*7+4*sin(f.age*12);
          line(g,xx-8,yy,xx,yy+6,'#ff8647',2.7);line(g,xx+8,yy,xx,yy+6,'#ff8647',2.7);
        }
        g.restore();
      }
      if (n.hit) {
        const u=(f.age-n.resolved)/.54;
        if (u>=1) continue;
        light(g,x,y,66-39*u,'#ff9134',(1-u)**2,1.32);
        if (s.reduced) continue;
        const sheet=Stages.hull('usa_starship');
        if (!sheet) continue;
        // Break the actual strip of hull at contact. Detached strips keep
        // the incoming momentum, and rotate independently around the hit.
        for(let j=0;j<6;j++) {
          const k=Math.sin(37*j+angle);
          g.save();g.globalAlpha=(1-u)**1.4;
          g.translate(x+k*u*82,y+(j-2.5)*r*.32+u*(33+55*Math.cos(j*12.8))+u*u*34);
          g.rotate(angle+u*(k*7-1));
          g.drawImage(sheet,864,j*128,288,128,-r*.59,-r*.2,r*1.18,r*.4);g.restore();
        }
        continue;
      }
      g.save();g.translate(x,y);g.rotate(angle);
      light(g,-1,-r*.86,r*.99,'#ff671b',.68,1.87);
      vehicle(g,3,0,0,r*1.18,r*2.4,0);
      if (!s.reduced) for(let i=0;i<7;i++) {
        const k=(i*.91+f.age*2.32)%1;
        const dx=sin(i*83.75)*r*.49,dy=-r*(.28+k*2.26);
        line(g,dx,dy,dx-1,dy-r*.36,'#f9b15497',1.28);
      }
      g.restore();
    }
  }
  function link(g,s,f,z) {
    if (f.age<12 || f.age>18.38) return;
    const {x,y,r,tilt}=F.satellite(f);
    const size=min(D.WIDTH*.51,233),tip={x:x-size*.12*sin(tilt),y:y+size*.12*cos(tilt)};
    const end=z.y-z.size*.438, start=tip.y;
    const locked=abs(x-z.x)<r;
    const tone=f.linked || locked?mint:gold;
    g.save();g.globalAlpha=bell(f.age,12,12.89,16.96,17.87);
    const close=f.linked?fade((f.age-f.linked)/.46):0;
    g.save();g.globalAlpha*=1-close;
    const cone=g.createLinearGradient(0,start,0,end);
    cone.addColorStop(0,tone+'bc');cone.addColorStop(.48,tone+'3a');cone.addColorStop(1,tone+'1f');
    g.beginPath();g.moveTo(tip.x,start);g.lineTo(x-r,end);g.lineTo(x+r,end);g.closePath();g.fillStyle=cone;g.fill();
    if(f.age>13) {
      line(g,x-r,end,x+r,end,tone+'b3',1.2);
      chevrons(g,x,end,r,.88,tone);
      if(locked) {
        line(g,tip.x,start,z.x,end,tone+'87',1.3);
        for(let i=0;i<6;i++) {
          const k=(f.age*1.67+i/6)%1;
          light(g,mix(tip.x,z.x,k),mix(start,end,k),7,mint,.96);
        }
      }
      const dx=z.x-r/2;
      line(g,dx,z.y+z.size*.775,dx+r,z.y+z.size*.775,'#101533',6);
      if(f.lock>0) line(g,dx,z.y+z.size*.775,dx+r*f.lock,z.y+z.size*.775,tone,3.2);
    }
    g.restore();
    signal(g,0,x,y,size,tilt);light(g,tip.x,start,28,tone,f.linked?1:.76+.18*sin(f.age*8));
    if (f.linked && close<1) {
      g.save();g.globalAlpha*=1-close;
      rim(g,tip.x,start,23+close*81,tone,2,.84);g.restore();
    }
    g.restore();
  }
  function ascent(g,s,f,z) {
    launchpad(g,s,f,z);
    link(g,s,f,z);
    stack(g,s,f,z);
    wreckage(g,s,f,z);
  }
  function flier(g,s,f,pilot) {
    const p=s.player,t=f.age, riding=f.id==='orbit';
    if (riding && t>=3.18 && t<17.38) return;
    const entry=riding && f.join ? 1-fade((t-f.join.at)/.49):1;
    const exit=riding?fade((t-17.38)/.82):0;
    const a=riding && t>17.38?exit:entry;
    if (a<=0) return;
    const close=riding?bell(t,17.4,18.34,18.69,19.74):0;
    const size=D.PILOT_SIZE*(1+.39*close)*a;
    const heat=riding && t>=17.38;
    const lift=riding?burning(f):1;
    g.save();g.globalAlpha=a;
    if (!s.reduced && lift>0) {
      const dir=heat && t<19.42?-1:1;
      for (const d of [-1,1]) {
        const x=p.x+d*size*.096;
        const tail=g.createLinearGradient(0,p.y,0,p.y+dir*size*1.62);
        tail.addColorStop(0,'#ffffed');tail.addColorStop(.3,heat?'#ff801cbd':'#ffca388e');tail.addColorStop(1,'#ffb32b00');
        line(g,x,p.y,x+d*size*.06,p.y+dir*size*1.62,tail,2.44);
        light(g,x,p.y+dir*size*.32,heat?32:17,'#ffb72c',lift*.66,2.32);
      }
    }
    if (heat) {
      light(g,p.x,p.y+size*.23,86,'#ff840c',close,.97);
      if (t>18.91 && t<19.61) {
        g.save();const u=(t-18.91)/.7;
        g.globalAlpha*=1-u;rim(g,p.x,p.y,32+212*u,'#fff3de',3,.56);g.restore();
      }
    }
    pilot(s,p.x,p.y,size,false,g,close*.07);
    g.restore();
  }
  function burning(f) {
    if(f.age<3.18) return 1;
    return bell(f.age,17.38,18.18,19.01,19.43)+fade((f.age-19.43)/.61);
  }
  function sparks(g,f,reduced) {
    const w=D.WIDTH,h=D.HEIGHT;
    for(const v of f.events) {
      const u=(f.age-v.t)/.66;
      if(u>=1) continue;
      const x=v.x*w,y=v.y*h,c=v.ok?mint:'#ff7845';
      g.save();g.globalAlpha=1-fade(u);
      light(g,x,y,60+u*20,c,.68,.74);
      if (!reduced) {
        rim(g,x,y,15+u*68,c,2.6-u*2,.85);
        for (let j=0;j<16;j++) {
          const a=2.397*j,d=(1-(1-u)**3)*(43+29*cos(j*7.73));
          const yy=y+u*u*26;
          line(g,x+cos(a)*d,yy+sin(a)*d,x+cos(a)*d*.7,yy+sin(a)*d*.7,c,1.8);
        }
      }
      g.restore();
    }
  }
  function brief(f) {
    const t=f.age;
    if (f.done!=null) {
      if(f.id==='orbit' && t>18.62) return ['LOW EARTH ORBIT','Incoming contacts'];
      const msg=f.reward?'  ·  +'+f.reward+' SP':'';
      const next={reentry:'ATLANTIC SUNRISE',inlet:'HARBOR AHEAD',pursuit:'RAPTOR IN SIGHT',lights:'RUNWAY AHEAD',orbit:f.linked?'SAM  28000':'RELAY MISSED'};
      return [next[f.id],f.count+' / '+f.goal+msg];
    }
    if (f.id==='reentry') return ['REENTRY','Dodge the burning debris'];
    if (f.id==='inlet') return ['BREAKWATER','Fly between the green buoys'];
    if (f.id==='pursuit') return ['INTERCEPT','Stay in the trail for 3s'];
    if (f.id==='lights') return ['CAPE CANAVERAL','Dodge the searchlights'];
    if (t<3.75) return ['STARSHIP',f.join?(t-f.join.at<.49?'Boarding':'Hatch sealed'):'Move to the hatch'];
    if (t<6.16) return ['LIFTOFF',t<4.47?'Engines starting':'Steer left and right'];
    if (t<12.6) return [t>9.33 && t<10.81?'STAGE SEPARATION':'ASCENT','Dodge the debris'];
    return ['ORBITAL RELAY',f.linked?'Signal captured':'Stay under the dish for 1s'];
  }
  function guide(g,s,f) {
    const t=f.age,w=D.WIDTH,h=D.HEIGHT,cx=w*.5;
    const [tag,text]=brief(f);
    const orbit=f.id==='orbit',ship=orbit && t>2 && t<18.48;
    // Lock the caption to one edge while crossing it, avoiding a label
    // that chases a thumb or hides the rocket nose.
    const below=ship?t<6:s.player.y<h*.25;
    const y=below?h-65:52,a=bell(t,.05,.48,f.seconds-.46,f.seconds);
    // In combat the lower panel carries the live instruction, so no
    // opaque strip sits over the next lamp, opening or falling fragment.
    const call=f.done!=null || f.age<1.26 && !orbit || orbit && t>=3.4 && t<=4.98;
    if (!a || !s.review && !call) return;
    const visibility=s.review?1:f.done!=null?fade((t-f.done)*6):
      orbit?bell(t,3.4,3.74,4.61,4.98):1-fade((t-.82)/.44);
    const tone=f.shake>.19?'#ff9867':f.boost>.19 || f.done!=null?mint:gold;
    const r=min(w*.453,162);
    g.save();g.globalAlpha=a*visibility;
    const bar=g.createLinearGradient(cx-r,0,cx+r,0);
    bar.addColorStop(0,'#05133100');bar.addColorStop(.17,'#060f24da');
    bar.addColorStop(.83,'#060f24da');bar.addColorStop(1,'#05133100');
    g.fillStyle=bar;g.fillRect(cx-r,y-30,2*r,60);
    line(g,cx-r*.68,y-30,cx+r*.68,y-30,tone+'aa',1);
    word(g,tag,cx,y-15,13,tone,r*1.53);
    word(g,text,cx,y+5,17,'#fff9e8',r*1.79);
    const n=f.goal,span=124;
    for(let j=0;j<n;j++) {
      const x=cx-span*.5+j*span/n,l=span/n-4;
      const u=sat((f.charge??f.count)-j);
      line(g,x,y+24,x+l,y+24,'#7a879f9f',3);
      if (u>0) line(g,x,y+24,x+l*u,y+24,mint,3);
    }
    g.restore();
  }
  function draw(g,s,pilot,capsule) {
    const f=s.passage,t=f.age,star=f.id==='orbit';
    g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.imageSmoothingEnabled=true;
    const impulse=s.reduced?0:f.shake*3.6+(star?bell(t,3.94,4.66,5.28,6.47)*2.7:0);
    if (impulse>0) {
      // Overscan avoids exposed edges during a hard burn.
      g.translate(impulse*(sin(t*71)-1),impulse*(cos(t*97)-1));
      g.scale(1+2*impulse/D.WIDTH,1+2*impulse/D.HEIGHT);
    }
    if (f.id==='inlet') {
      strait(g,s,f);for (const n of f.gates) boom(g,s,f,n);
    } else if (f.id==='pursuit') {
      air(g,s,f);trail(g,s,f);
    } else if (f.id==='lights') landfall(g,s,f);
    else ascent(g,s,f,F.ship(s));
    for(const item of s.items) capsule(item);
    flier(g,s,f,pilot);
    sparks(g,f,s.reduced);
    g.restore();
    guide(g,s,f);
  }
  // Sample real pieces of the broken orbiter. The six polygons follow the
  // wing roots, black nose, two instruments and engine on its 760px sheet.
  const shards=[
    [92,175,92,[[44,168],[115,146],[126,158],[113,181],[120,196],[111,219],[48,183]]],
    [265,173,95,[[239,144],[314,163],[312,187],[254,216],[242,197],[248,184],[234,166]]],
    [180,320,85,[[143,304],[154,281],[179,290],[195,280],[214,303],[201,358],[158,358]]],
    [179,111,70,[[148,96],[171,80],[204,90],[208,124],[196,146],[159,141],[151,121]]],
    [184,224,77,[[153,194],[174,201],[206,188],[211,242],[182,258],[152,239]]],
    [179,43,77,[[157,6],[203,5],[196,37],[214,58],[203,77],[149,71],[164,37]]]
  ];
  function panel(g,tile,x,y,angle,size,hot) {
    const art=Stages.hull('usa_x37b');
    if (!art) return;
    const [cx,cy,d,poly]=shards[tile];
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size/d,size/d);g.translate(-cx,-cy);
    g.beginPath();
    for(const [u,v] of poly) g.lineTo(u,v);
    g.closePath();g.clip();
    const k=art.width/360;
    g.drawImage(art,(cx-d/2)*k,(cy-d/2)*k,d*k,d*k,cx-d/2,cy-d/2,d,d);
    g.fillStyle='rgba(57,12,6,'+(.21+hot*.24)+')';g.fill();
    g.lineWidth=6;g.strokeStyle='#711902';g.stroke();
    g.lineWidth=3;g.strokeStyle=hot>.35?'#ffce62':'#f97937';g.stroke();
    g.restore();
  }
  // Both sides of the camera handoff use the same positions and spin.
  function breakup(g,s,b,age) {
    const t=age-1.01;
    if (!b || t<0 || t>1.72) return;
    const w=b.width,roll=s.reduced?0:.66*(b.roll||1);
    const x=b.x+roll*w*.19,y=b.y+62;
    g.save();g.globalAlpha*=bell(t,0,.22,.91,1.72);
    for(let i=0;i<12;i++) {
      const a=i*2.4+b.bank+roll,drift=w*(.22+.31*(i%4))*(1-Math.exp(-t*2.1));
      const xx=x+cos(a)*drift,yy=y+sin(a)*drift*.71+t*t*D.HEIGHT*.29;
      const r=(12+i%5*4)*(1-.42*sat(t));
      if (!s.reduced) light(g,xx,yy-r,r*1.5,'#ff6518',.72,1+t);
      panel(g,i%6,xx,yy,a+t*(s.reduced?.3:3.42),r,.51);
    }
    g.restore();
  }
  function plasma(g,f,n,reduced) {
    const t=f.age,dt=t-n.at;
    if(dt< -1.28 || dt>.88) return;
    const {x,y,r,angle}=F.fragment(n,t);
    if (y< -r*1.6 || y>D.HEIGHT+r*7) return;
    const hit=n.hit?sat((t-n.hit)/.18):0;
    if (hit===1) return;
    const a=F.fragment(n,t-.19),lean=(a.x-x)/(y-a.y);
    const theta=reduced?n.seed:n.seed+t*17,heat=reduced?.62:.83+.12*sin(theta);
    const len=r*(reduced?2.15:4.3+.43*cos(theta)+.37*sin(theta*1.48));
    g.save();g.globalAlpha*=1-hit;
    g.save();g.translate(x,y);g.transform(1,0,-lean,1,0,0);
    light(g,0,-r*.45,r*1.92,'#ff510c',heat,1.45);
    // Layer the existing fire/smoke plate along the wake.
    // Only the incandescent plume is sampled, leaving its nozzle behind.
    const art=Stages.hull('wreck'),seed=n.seed;
    const drift=reduced?0:.21*r*sin(t*5+seed);
    if (art) {
      const length=len*(1+.21*cos(seed*11)),smoke=seed%3!==0;
      const wobble=reduced?0:sin(theta*.64);
      for (let j=0;j<2;j++) {
        g.save();g.translate(j?r*.16:0,r*.39);
        g.transform(j?-1:1,0,(drift/r+.12*wobble)*(j?-.55:1),1,0,0);
        const scale=j?.66+.16*sin(seed):1;
        g.globalAlpha*=j?.83:.96;
        const ww=(j?1.83:2.72)*r,hh=length*scale;
        if (smoke && !j) g.drawImage(art,523,500,205,179,-ww/2,-hh,ww,hh);
        else g.drawImage(art,24,582,200,101,-ww/1.68,-hh,ww*1.17,hh);
        g.restore();
      }
    }
    const glow=g.createLinearGradient(0,r,0,-len);
    glow.addColorStop(0,'#fffbad');glow.addColorStop(.27,'#ff8d1e9c');glow.addColorStop(1,'#ff450000');
    g.fillStyle=glow;g.beginPath();g.moveTo(-r,0);
    g.bezierCurveTo(-r,-r*1.4,drift,-r*2,drift*2,-len);
    g.quadraticCurveTo(r*1.1,-r*1.7,r,0);g.fill();
    if (!reduced) for (let i=0;i<11;i++) {
      const k=(t*1.9+i*.618+n.seed)%1,dx=sin(i*17+n.seed)*r*(1.1+k*.67);
      line(g,dx,-k*len,dx*.98,-k*len-r*.43,i%3?'#ffd06dbd':'#ff7720ce',1.52-k);
    }
    g.restore();
    panel(g,n.tile,x,y,reduced?n.seed+dt*.32:angle,r*2.05,heat);
    const fire=g.createLinearGradient(0,y,0,y+r);
    fire.addColorStop(0,'#ff591100');fire.addColorStop(.79,'#ff8511d3');fire.addColorStop(1,'#fffcba');
    g.beginPath();g.arc(x,y,r*.94,.21,PI-.21);g.strokeStyle=fire;g.lineWidth=1.7;g.stroke();
    if (hit) light(g,x,y,r*3,'#ffba57',hit*2);
    g.restore();
  }
  function descent(g,s,pilot,capsule) {
    const f=s.passage,p=s.player,t=f.age,d=f.seconds,w=D.WIDTH,h=D.HEIGHT;
    const burn=bell(t,0,1.46,6.8,9.94),a=fade((t-5.16)/.94);
    g.save();g.globalAlpha=1;g.globalCompositeOperation='source-over';
    if(a<1) window.IronGame.OrbitalArt.sky(g,s);
    if(a>0) {
      const c=plate(w,h);
      Stages.draw(c,{...s,...f.next,phase:'wave',space:null,passage:null,clock:s.sector.midAt,scroll:(t-d)*s.map.speed});
      g.save();g.globalAlpha=a;g.drawImage(buffer,0,0);g.restore();
    }
    const haze=bell(t,.6,4.88,5.84,7.5);
    if(haze>0) {
      const horizon=g.createLinearGradient(0,0,0,h);
      horizon.addColorStop(0,'#071739');horizon.addColorStop(.53,'#4c88c0');
      horizon.addColorStop(.76,'#ffb685');horizon.addColorStop(1,'#fcda96');
      g.save();g.globalAlpha=.96*haze;g.fillStyle=horizon;g.fillRect(0,0,w,h);g.restore();
    }
    // Near cloud banks rise faster. Dense edges cover the sky join, but
    // always pass behind dangerous metal and the steering reference.
    const depth=s.reduced?.48:1;
    for(const [at,rate,span,alpha] of [[4.61,.48,1.86,.84],[5.46,.89,2.03,.96],[5.96,.78,1.94,.91],[6.88,.61,1.59,.72],[8.62,1.14,1.67,.76],[9.2,1.2,1.49,.52]]) {
      const v=.61+(at-t)*rate;
      if (v>1.6 || v<-.6) continue;
      clouds(g,s,v*h,span,alpha*depth,-.16+.075*sin(at*12));
    }
    if (f.wreck) breakup(g,s,{...f.wreck,x:f.wreck.x*w,y:f.wreck.y*h},1.48+t);
    if(!s.reduced && burn>0) {
      for(let i=0;i<49;i++) {
        const x=w*((i*.61803)%1),v=h*(1-(i*.317+t*(.45+i%7*.084))%1);
        line(g,x,v,x,v+burn*(12+i%6*9),t<5?'#ffd3a54d':'#e0faff65',1.18*burn);
      }
    }
    for(const item of s.items) capsule(item);
    for(const b of f.bands) for(const n of b.pieces) plasma(g,f,n,s.reduced);
    const tilt=f.bank*(s.reduced?.085:.26),size=D.PILOT_SIZE*(1-.12*burn);
    if(burn>0) {
      g.save();g.translate(p.x,p.y);g.rotate(-tilt);
      light(g,0,-11,39,'#ffe058',burn*.76,1.82);
      if (!s.reduced) for(const side of [-1,1]) {
        const grad=g.createLinearGradient(0,12,0,-94);
        grad.addColorStop(0,'#fffbde');grad.addColorStop(.32,'#ffe563ad');grad.addColorStop(1,'#ffbd2400');
        g.globalAlpha=burn;g.beginPath();g.moveTo(0,23);
        g.quadraticCurveTo(side*29,10,side*8,-91);g.strokeStyle=grad;g.lineWidth=2.7;g.stroke();
      }
      g.restore();
    }
    // The sealed camera follows on a tether, outside the collision model.
    const recorder=s.story && Stages.hull('link_lens');
    if (recorder) {
      const x=p.x-tilt*76+4*sin(t*3),y=p.y-size*.78;
      g.save();
      line(g,p.x,p.y-5,x,y,'#ffe1a5',1.75);
      light(g,x,y,17,'#1cecca',.42,1.12);
      g.translate(x,y);g.rotate(-tilt*.55);
      const w=22*recorder.width/recorder.height;
      g.drawImage(recorder,-w/2,-11,w,22);
      g.restore();
    }
    pilot(s,p.x,p.y,size,false,g,-tilt);
    if (!s.reduced) for(const at of [5.62,8.94]) {
      const v=.65+(at-t)*1.34;
      if(v>-.55 && v<1.55) clouds(g,s,h*v,1.74,at<8?.21:.59,-.19);
    }
    sparks(g,f,s.reduced);
    g.restore();guide(g,s,f);
  }
  return {draw,brief,descent,breakup,photo,light};
})(window.IronGame);
