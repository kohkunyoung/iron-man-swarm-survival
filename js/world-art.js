'use strict';
// World missions share flight geometry with the weapons simulation. No gameplay
// randomness is consumed by a drawing, even when the review is paused or sped up.
window.IronGame.WorldArt=(function({Data:D, Arsenal, Stages, Campaign, Entrance, USScenes:US}) {
  const {sin,cos,PI}=Math, turn=2*PI;
  const dot=i=>Math.abs(sin(i*137.13+8.32)*11431.61)%1;
  const sat=t=>Math.min(1,Math.max(0,t));
  const ease=t=>sat(t)**2*(3-2*sat(t));
  const line=(g,x,y,x2,y2,w,color)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);
    g.strokeStyle=color;g.lineWidth=w;g.stroke();
  };
  function ellipse(g,x,y,w,h,c,stroke=0) {
    g.beginPath();g.ellipse(x,y,Math.max(.25,w),Math.max(.25,h),0,0,turn);
    if (stroke) {g.strokeStyle=c;g.lineWidth=stroke;g.stroke();}
    else {g.fillStyle=c;g.fill();}
  }
  function sparkle(g,x,y,r,tint) {
    line(g,x-r,y,x+r,y,3,tint);line(g,x,y-r*.84,x,y+r*.84,2,tint);
    g.fillStyle='white';g.fillRect(x-2,y-2,4,4);
  }
  // The foreground layer scrolls independently from distant skies and test sites.
  function weather(g,s,w,h) {
    const n=s.encounter, seed=s.index*47;
    const cold=['FIN','SWE','CAN','NOR','RUS','PRK','CHE'].includes(s.map.code);
    const sand=['EGY','ARE','ISR','IRN'].includes(s.map.code);
    const air=n>1;
    const count=air?35:cold||sand?34:21;
    const drift=s.scroll,time=s.time;
    for(let i=0;i<count;i++){
      const k=i+seed, lane=dot(k), t=dot(k+12);
      const x=w*lane+14*sin(t*43+drift*.003),y=(h*t+drift*(air?2.54+lane:1.08+t*.2))%(h+54)-19;
      if(n===1) {
        if(lane<.19 || lane>.81) continue;
        g.fillStyle=sin(5*time+k)>.54?'#d0fbffd7':'#94ceff59';
        g.fillRect(x,y,3+t*10,1.5);
        g.fillRect(x+6,y+4,4,1);
      } else if (!air || cold) {
        g.fillStyle=cold?'#dfffff99':sand?'#ffd18b8e':'#ffbf6749';
        g.fillRect(x,y,1+t*2,1+t*3);
      } else {
        line(g,x,y,x+.5,y+6+t*22,1+t,n===3?'#fff5a74f':'#e9fbff61');
      }
    }
  }
  // Attach engine trails to the aft edge and vortices to the painted tips.
  // Plumes are behind the sprite, so their first pixels overlap the metal.
  const trails=new Map();
  function trailOrigins(key,twin) {
    if (trails.has(key)) return trails.get(key);
    const mask=Arsenal.hullMask(key);
    const edge=i=>mask.findIndex(bits=>(bits & (1<<i)) && (bits & (1<<(31-i))));
    const center=edge(15), pair=edge(13);
    const nozzles=twin && pair>=0 && (center<0 || pair<=center+2);
    const row=nozzles?pair:Math.max(0,center);
    let tip=0;
    while (tip<15 && edge(tip)<0) tip++;
    const pos={dx:nozzles?2.5/32:0,dy:(row-15)/32,tx:(15.5-tip)/32,ty:(edge(tip)-15.5)/32};
    trails.set(key,pos);
    return pos;
  }
  function turbines(g,w,h,time,large,twin,key) {
    const pos=trailOrigins(key,twin);
    const hot=sin(time*40)*.07, count=pos.dx?2:1;
    for (let i=0;i<count;i++) {
      const x=(i?1:-1)*w*pos.dx,y=h*pos.dy;
      const d=(large?28:13)*(1+hot);
      line(g,x,y,x,y-d*1.78,large?12:5,'#398cff8d');
      line(g,x,y,x,y-d*1.58,large?7:3,'#79ddff');
      line(g,x,y,x,y-d*1.16,large?4:2,'#fff8da');
    }
    for(const side of [-1,1]) {
      line(g,w*side*pos.tx,h*pos.ty,w*side*(pos.tx+.045),h*(pos.ty-.74),large?1.6:1,'#e6f9ff66');
    }
  }
  function blades(g,w,h,time,big) {
    g.save(); g.translate(0,h*.128);g.scale(1,.81);
    const r=Math.min(w*.86,h*.55);
    ellipse(g,0,0,r,r,'#92c8fa18');
    g.rotate(time*22);
    for(let i=0;i<4;i++) {
      g.rotate(PI/2);
      g.fillStyle='#1c1c30be';g.fillRect(0,-2,r,big?6:2.8);
      g.fillStyle='#ebf4ff91';g.fillRect(r*.18,-2,r*.82,1);
      g.beginPath();g.arc(0,0,r,-.47,0);g.lineWidth=big?3:1.6;g.strokeStyle='#fff7c59f';g.stroke();
    }
    ellipse(g,0,0,r*.084,r*.084,'#1d2338');
    ellipse(g,0,-1,r*.045,r*.045,'#bcc8d5');
    g.restore();
  }
  function wake(g,w,h,t,large,reduced) {
    const count=large?(reduced?7:25):7;
    if(large && !reduced) {
      const foam=Stages.hull('foam');
      if (foam) {
        g.save();g.globalAlpha*=.51;
        const span=Math.min(h*1.4,w*2.4)*(1+.018*sin(9*t));
        g.drawImage(foam,-span/2,-h*.91,span,h*1.52);
        g.restore();
      }
    }
    for(const d of [-1,1]) {
      g.beginPath();g.moveTo(0,h*.46);g.quadraticCurveTo(d*w*.57,h*.39,d*w*.74,-h*.61);
      g.lineWidth=large?6:2.4;g.strokeStyle='#b6f5ff64';g.stroke();
      for(let i=0;i<count;i++) {
        const k=(i/count+t*.64)%1, a=dot(i*d);
        const x=w*d*(.093+.59*Math.sqrt(k)+a*.091),y=h*(.48-k);
        const r=(1-k*.87)*(large?1+2*a:1+a);
        ellipse(g,x,y,r,r*1.5,i%2?'#eefdffbf':'#64e3ffc9');
      }
    }
  }
  function tracks(g,w,h,t,reduced) {
    for(const sign of [-1,1]) {
      const x=w*.37*sign;
      g.fillStyle='#180f2454';g.fillRect(x-w*.085,-h,w*.17,h);
      for(let j=0;j<12;j++) {
        const dy=-h*(.32+(j/12+t*.9)%1*.68);
        g.fillStyle='#2e203654';g.fillRect(x-w*.082,dy,w*.164,4);
        if (!reduced) ellipse(g,x+sin(j*9)*w*.096,dy,w*(.044+.061*dot(j)),9+10*dot(j+1),'#e8c28942');
      }
    }
  }
  function unit(g,e,image,s,sprite) {
    const kind=D.HULLS[e.hull], medium=D.medium(kind), big=e.kind==='heavy';
    const side=big?106:e.kind==='gunboat'?78:e.ground?61:49;
    const scale=side/Math.max(image.width,image.height);
    const w=image.width*scale,h=image.height*scale;
    g.save();g.translate(e.x,e.y);g.rotate(e.bank||0);
    if(medium==='sea') wake(g,w,h,s.time,false,s.reduced);
    else if(kind==='jet' || kind==='drone') turbines(g,w,h,s.time,false,kind==='jet',e.hull);
    else if (medium==='land') ellipse(g,4,6,w*.55,h*.46,'#0c061a7a');
    sprite(e,image,-w/2,-h/2,w,h);
    if (kind==='rotor') blades(g,w,h,s.time,false);
    if (e.fire<.32 && e.fire>0 && !e.stun) sparkle(g,0,h*.35,7,'#ff4f31');
    g.restore();
  }
  function scorch(g,x,y,r,time,reduced) {
    ellipse(g,x,y,r,r*.88,'#070611bf');
    for(let j=0;j<4;j++) {
      const u=(time*.84+j*.25)%1;
      if (!reduced) ellipse(g,x+sin(j*3+time*5)*r*.4,y-u*45,r*(.3+.5*u),r*.58,'#23203992');
      g.fillStyle=j%2?'#ff7c29':'#ffc55e';
      g.fillRect(x+(j*.37-.59)*r,y+sin(12*time+j)*2,2,3);
    }
  }
  // Attach only small mechanical details. The original paint, proportions and
  // wing shape remain legible on narrow screens.
  function hull(g,b,image,time,reduced,shadow,intro=false) {
    const {x,y,width:w,height:h,def}=b;
    const air=def.medium==='air', sea=def.medium==='sea';
    const motor=def.kind==='jet'||def.kind==='bomber'||def.kind==='drone';
    if(b.cloak) {
      const u=b.cloak.age;
      if (u>.45 && u<2.46) return;
      g.save();g.globalAlpha=u<.45?1-ease(u/.45):ease((u-2.46)/.59);
      for (let i=0;i<12;i++) {
        const dx=reduced?0:(1-g.globalAlpha)*sin(i*7+u*90)*17;
        g.drawImage(image,0,i*image.height/12,image.width,image.height/12,
          x-w/2+dx,y-h/2+i*h/12,w,h/12+.5);
      }
      g.restore();return;
    }
    g.save();g.translate(x,y);g.rotate(b.bank||0);
    shadow(image,air?12:6,air?37:9,w,h,sea?.38:.52);
    if (sea) wake(g,w,h,time,true,reduced);
    else if (!air) tracks(g,w,h,time,reduced);
    else if (motor && !b.parts[2]?.dead) turbines(g,w,h,time,true,def.kind!=='drone',def.hull);
    g.drawImage(image,-w/2,-h/2,w,h);
    if (def.kind==='rotor') blades(g,w,h,time,true);
    if (!reduced && b.shed>0) {
      const u=1-b.shed/.62;
      g.globalAlpha=1-u;
      for (const side of [-1,1]) {
        g.save();g.translate(side*w*(.31+.64*u),u*u*115-u*95);g.rotate(side*u*1.9);
        g.drawImage(image,side<0?0:image.width*.76,image.height*.3,image.width*.24,image.height*.42,
          -w*.12,-h*.21,w*.24,h*.42);
        g.restore();
      }
    }
    g.restore();
    if (intro) return;
    for (const p of b.parts) for (const o of p.ports) {
      const {x,y}=o,core=p.index===3;
      if(p.dead) {scorch(g,x,y,Math.min(15,p.r),time,reduced);continue;}
      if(core) {
        const r=13+2*sin(5*time),c=b.exposed?'#ff7646':'#ffdc69';
        for (const d of [-1,1]) for(const z of [-1,1]) {
          line(g,x+d*r,y+z*r,x+d*r,y+z*(r-5),2,c);
          line(g,x+d*r,y+z*r,x+d*(r-5),y+z*r,2,c);
        }
      } else {
        const pod=p.index<2, r=Math.min(pod?7:4.8,w*.066);
        if(pod && (sea || !air) && def.kind!=='sub') {
          ellipse(g,x,y,r*1.5,r*1.6,'#111628');
          ellipse(g,x,y-1,r*1.1,r,'#697488');
          for (let j=-1;j<=1;j+=2) line(g,x+j*3,y,x+j*3,y+10,2.6,'#c7ced2');
        }
        ellipse(g,x,y,r,r,'#0e0a1a');
        ellipse(g,x,y,r*.67,r*.67,pod?'#ff9d37':'#5de2ff');
        ellipse(g,x-1,y-1,1.8,1.8,'#fff');
      }
      if (b.timer<.27 && p.index!==2) sparkle(g,x,y,9+sin(time*24)*3,'#ffc631');
    }
  }
  // The first pair of pings reveals a submerged silhouette. The bow breaks
  // through, shedding sheets of water before the portrait hands off to combat.
  function surface(g,s,b,ship,shadow,u) {
    const {x,y,width:w,height:h}=b;
    const rise=ease((u-.27)/.48), depth=1-rise, center=y+depth*39;
    const sonar=(!s.reduced && b.def.pattern==='virginia');
    shadow(ship,x,center,w*(.82+.18*rise),h,.62*ease(u/.35));
    const foam=Stages.hull('foam');
    if (foam && !s.reduced) {
      g.save();g.translate(x,center);
      const p=sat((u-.22)/.72);
      const span=w*(1.4+2.14*ease(p));
      const height=h*(.32+1.23*ease(p*1.89));
      g.globalAlpha=.9*sin(p*PI)**1.2;
      g.drawImage(foam,-span/2,-height/2,span,height);
      g.restore();
    }
    if(sonar) {
      g.save();g.translate(x,center);
      g.globalAlpha=sat(1-depth*.12)*(1-ease((u-.54)/.32));
      for(let i=0;i<3;i++) {
        const t=sat((u-.18*i)*1.94);
        if (!t || t===1) continue;
        g.save();g.globalAlpha*=1-t;
        ellipse(g,0,0,286*t,235*t,'#8cfff0',3);
        ellipse(g,0,0,286*t+7,235*t+5,'#a4ffff',1);
        g.restore();
      }
      g.rotate(u*PI*5);
      const light=g.createLinearGradient(0,0,207,0);
      light.addColorStop(0,'#93fffbb0');light.addColorStop(1,'#37f3d500');
      g.fillStyle=light;g.beginPath();g.moveTo(0,0);g.arc(0,0,212,-.27,0);g.fill();
      line(g,0,0,214,0,1.5,'#b6fffa');g.restore();
    }
    if (rise) {
      if (b.def.pattern==='virginia') {
        US.submarine(g,{...b,y:center,age:1.15*rise},ship,s.time,s.reduced);
      } else {
        g.save();g.globalAlpha=rise;
        g.drawImage(ship,x-w/2,center-h/2,w,h);
        wakeAround(g,x,center,w,h,s);g.restore();
      }
    }
    if (u<.18 || u>=.96) return;
    g.save();
    for(let i=0;i<(s.reduced?20:136);i++) {
      const side=i%2?1:-1;
      const v=(u-.18-dot(i)*.37)/.41;
      if(v<0 || v>1) continue;
      const path=sin(PI*v);
      const z=dot(i+17)-.5;
      const px=x+side*(w*(.205+.18*rise)*Math.sqrt(1-4*z*z)+v*(35+dot(i+24)*95));
      const py=center+z*h-path*(35+73*dot(i+75));
      const r=.5+path*(.5+2.25*dot(i+12));
      g.globalAlpha=path;
      if(i%3===0) line(g,px,py,px-side*v*8,py+13,r*.7,'#b4f7ffcc');
      ellipse(g,px,py,r,r*1.36,i%3?'#e5fdff':'#6ad9ff',v<.25?1:0);
    }
    g.restore();
  }
  function wakeAround(g,x,y,w,h,s) {
    g.save();g.translate(x,y);wake(g,w,h,s.time,true,s.reduced);g.restore();
  }
  function approach(g,s,shadow) {
    const def=D.BOSSES[s.waveSeed], ship=Stages.hull(def.hull);
    const b={def,age:1.15,travel:0,parts:[]};
    Campaign.locate(b);
    const u=sat(s.clock/s.arrival.duration);
    const {x,y,width:w,height:h}=b;
    const air=def.medium==='air', sea=def.medium==='sea';
    const impulse=s.reduced?0:air?0:sea?4*Math.exp(-15*Math.abs(u-.55)):3*sin(PI*u);
    g.save();
    if(impulse) {
      const dx=impulse*cos(s.time*39),dy=impulse*sin(s.time*63);
      g.translate(dx-4,dy-4);g.scale(1+8/D.WIDTH,1+8/D.HEIGHT);
    }
    Stages.draw(g,s);
    if(ship) {
      if (def.kind==='sub' || def.pattern==='virginia') surface(g,s,b,ship,shadow,u);
      else {
        const dir=def.index%2?-1:1;
        const move=ease(u/(air?.73:.83)), rest=1-move;
        const tilt=air?(s.reduced?0:.36*dir*rest):0;
        const factor=air?.27+.73*move:1;
        const cx=x+dir*rest*(air?D.WIDTH*.41:w*.12);
        const cy=y-rest*(h*.61+y)+sin(move*PI)*(air?h*.47:0);
        if(air && !s.reduced && u<.42) {
          const t=ease(u/.42);
          shadow(ship,x+dir*(1-t)*57,D.HEIGHT*(1.4-2*t),w*1.4,h*1.4,.54*(1-t));
        }
        if (sea && !s.reduced) {
          g.save();g.translate(cx,cy);
          for(let i=0;i<38;i++) {
            const v=(s.clock+dot(i))%1,dx=(i%2?1:-1)*v;
            ellipse(g,w*.49*dx,h*(.45-.17*v),2+v*6,5,'#e4faffae');
          }
          g.restore();
        }
        hull(g,{...b,x:cx,y:cy,width:w*factor,height:h*factor,bank:tilt},ship,s.time,s.reduced,shadow,true);
      }
    }
    g.restore();
    const plateY=Math.min(D.HEIGHT*.665,Math.max(D.HEIGHT*.548,y+h*.5+71));
    Entrance.nameplate(g,s,D.WIDTH,plateY,ease((u-.14)/.131));
  }

  function fire(g,x,y,w,t) {
    if(t<0 || t>=1) return;
    const strip=Stages.hull('blast');
    if (strip) {
      const index=Math.floor(t*16);
      const tw=strip.width/4,th=strip.height/4;
      g.drawImage(strip,index%4*tw+2,Math.floor(index/4)*th+2,tw-4,th-4,x-w/2,y-w/2,w,w);
    } else g.drawImage(US.fireball(Math.floor(t*20)),x-w/2,y-w/2,w,w);
  }
  function detonation(g,f,t,reduced) {
    const {x,y,size:w,sea,heavy,ground,seed}=f;
    if (reduced) {fire(g,x,y,w*.8,t);return;}
    const spread=1-(1-t)**3;
    g.save();g.translate(x,y);
    if (ground || sea) {
      const r=w*(.18+.59*spread);
      ellipse(g,0,0,r,r*.46,sea?'#77efff64':'#3016255a');
      ellipse(g,0,0,r,r*.46,sea?'#cbf7ff':'#ffbb7366',3*(1-t));
    }
    for(let i=0;i<(heavy?22:11);i++) {
      const a=2.4*i+seed,v=(.29+dot(i+seed)*.49)*spread;
      const dx=cos(a)*w*v,dy=sin(a)*w*v+(.73*t*t-.46*t)*w;
      if(sea && i%2) {
        ellipse(g,dx,dy-w*.18*sin(PI*t),2,5,i%3?'#85e2ff':'white');
      } else {
        line(g,dx*.72,dy*.72,dx,dy,1+i%2,i%3?'#ffcd68':'#ff7446');
        g.save();g.translate(dx,dy);g.rotate(i+t*16);
        g.fillStyle=t<.4?'#fffaca':'#22172b';g.fillRect(-2,-2,2+i%4,4);
        g.fillStyle='#fff4bb';g.fillRect(-2,-2,1,4);g.restore();
      }
    }
    if(t<.32) ellipse(g,0,0,w*.54*spread,w*.54*spread,'#ffe0ab',1+2*(1-t));
    fire(g,0,-w*.11*t,w,t*(heavy?1.31:1));
    if(heavy) {
      fire(g,-w*.19,-w*.17,w*.64,(t-.15)*1.28);
      fire(g,w*.23,w*.08,w*.6,(t-.32)*1.48);
    }
    g.restore();
  }
  return {weather,unit,hull,approach,detonation};
})(window.IronGame);
