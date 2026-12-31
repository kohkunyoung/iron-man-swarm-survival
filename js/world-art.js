'use strict';
// World missions share flight geometry with the weapons simulation. No gameplay
// randomness is consumed by a drawing, even when the review is paused or sped up.
window.IronGame.WorldArt=(function({Data:D, Arsenal, Stages, Combat, Entrance, USScenes:US}) {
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
    if (key==='link_j20') return {dx:.081,dy:-.445,tx:.48,ty:-.21};
    if (key==='usa_raptor') return {dx:.058,dy:-.366,tx:.48,ty:-.194};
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
    const hot=sin(time*40)*.07, count=pos.dx?2:1, raptor=key==='usa_raptor';
    for (let i=0;i<count;i++) {
      const x=(i?1:-1)*w*pos.dx,y=h*pos.dy;
      const d=(large?28:13)*(1+hot);
      line(g,x,y,x,y-d*1.78,large?12:5,raptor?'#ed763355':'#398cff8d');
      line(g,x,y,x,y-d*1.58,large?7:3,raptor?'#ffca88':'#79ddff');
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
    g.save();g.translate(e.x,e.y);g.rotate(e.heading??e.bank??0);
    if(medium==='sea') wake(g,w,h,s.time,false,s.reduced);
    else if(kind==='jet' || kind==='drone') turbines(g,w,h,s.time,false,kind==='jet',e.hull);
    else if (medium==='land') ellipse(g,4,6,w*.55,h*.46,'#0c061a7a');
    sprite(e,image,-w/2,-h/2,w,h);
    if (kind==='rotor') blades(g,w,h,s.time,false);
    if (s.map.code!=='USA' && e.fire<.32 && e.fire>0 && !e.stun) sparkle(g,0,h*.35,7,'#ff4f31');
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
  function dive(g,b,image,reduced) {
    const c=b.cloak,{age:t,delay:r}=c;
    const w=c.small?Math.min(41,79*image.width/image.height):b.width;
    const h=c.small?79:b.height;
    const depth=ease(t/.41)*(1-ease((t-r+.17)/.43)), lift=ease((t-r+.11)/.36);
    const surface=1-depth;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    g.globalAlpha*=.13+.87*surface;
    g.drawImage(image,-w/2,-h/2,w,h);
    if (depth>.04) {
      g.globalAlpha=.51*depth;
      for (let k=0;k<6;k++) {
        const u=(t*1.4+k/6)%1;
        ellipse(g,sin(k*8)*w*.21,(u-.5)*h,1.7+k%3,2+k%3,'#c2faff');
      }
      ellipse(g,0,0,.35*w,.39*h,'#163f74a8');
    }
    g.globalAlpha=1;
    if (!reduced) {
      Stages.strip(g,0,t/.64,0,-h*.08,w*1.8,h*.57);
      Stages.strip(g,0,(t-r+.41)/.77,0,h*.05,w*2.18,h*.83);
      if (lift>0 && t<r+.79) {
        for (const side of [-1,1]) {
          const u=(t-r+.11)/.91;
          g.globalAlpha=Math.max(0,1-u);
          for (let j=0;j<17;j++) {
            const dy=h*(dot(j+14)-.48);
            ellipse(g,side*w*(.26+(dot(j)+.17)*u),dy-h*.34*sin(PI*u)*dot(j+77),1+j%2,4+j%5,'#ecffff');
          }
        }
      }
    }
    g.restore();
  }
  const ghosts=new WeakMap();
  function ghost(image,color) {
    if (ghosts.has(image)) return ghosts.get(image);
    const canvas=document.createElement('canvas');
    canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0);ctx.globalCompositeOperation='source-in';
    ctx.fillStyle=color;ctx.fillRect(0,0,image.width,image.height);
    ghosts.set(image,canvas);
    return canvas;
  }
  // Narrow silver highlights follow the original wing panels, not a tinted duplicate.
  function raptorVeil(g,b,image,t,alpha,reduced) {
    const w=b.width,h=b.height,k=1-alpha;
    g.save();
    g.translate(b.x,b.y);g.rotate(b.bank||0);
    const opacity=g.globalAlpha;
    g.globalAlpha=opacity*(alpha+k*(reduced?.37:.17));
    g.drawImage(image,-w/2,-h/2,w,h);
    if (!reduced && k>.01) {
      const silver=ghost(image,'#fff8e9'), sweep=(t*1.17)%1;
      for (let i=0;i<22;i++) {
        const v=i/22, bend=sin(13*v-8*t)*k;
        const shine=Math.max(0,1-Math.abs(sweep-v)*8);
        g.globalAlpha=opacity*k*(.13+shine*.41);
        g.drawImage(shine>.4?silver:image,0,v*image.height,image.width,image.height/22,
          -w/2+bend*3,(v-.5)*h,w,h/22+.4);
      }
      // Two short wisps of condensation peel off the tips.
      for(const d of [-1,1]) {
        const x=w*d*.47,y=-h*.19;
        g.globalAlpha=opacity*k*.42;
        g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+d*13,y-24,x+d*(11+5*sin(t*9)),y-64);
        g.strokeStyle='#fff6dc';g.lineWidth=1.4;g.stroke();
      }
    }
    g.restore();
  }
  function interference(g,b,image,t,alpha,reduced) {
    const {x,y,width:w,height:h,def}=b;
    if (def.id==='usa_raptor_mid') return raptorVeil(g,b,image,t,alpha,reduced);
    const {cut,n,color}=D.STEALTH[def.hull] || D.STEALTH.p1;
    const tint=ghost(image,color), k=1-alpha;
    const noise=Math.floor(t*n),v=dot(noise+14);
    g.save();g.translate(x,y);g.rotate(b.bank||0);
    // Consistent low-contrast hull plus raised rim even between static bursts.
    const a=g.globalAlpha;
    g.globalAlpha=a*k*(reduced?.22:.13+.05*v);
    g.drawImage(tint,-w*.51,-h*.51,w*1.02,h*1.02);
    g.globalAlpha=a*(alpha+k*(reduced?.32:.18));
    g.drawImage(image,-w/2,-h/2,w,h);
    if (!reduced && k>.02) {
      const slice=(sx,sy,sw,sh,dx,dy,light)=>g.drawImage(light?tint:image,
        sx*image.width,sy*image.height,sw*image.width,sh*image.height,
        (sx-.5)*w+dx,(sy-.5)*h+dy,sw*w,sh*h);
      const p=t*1.57%1;
      if (cut==='iris') {
        g.globalAlpha=a*k*(1-p);
        ellipse(g,0,0,w*p*.76,h*p*.71,color,1.5);
      }
      // Horizontal GCAP breakup, vertical interlace, interrupted chevrons,
      // swept scan bands, exhaust echoes or a radial wake.
      for(let i=0;i<n;i++) {
        const q=dot(noise+i*33),u=i/n;
        const band=cut==='scan'?Math.abs(p-u)<.083:cut==='iris'?Math.abs(p-Math.abs(.5-u)*2)<.08:q>.68;
        if (!band && q<.84) continue;
        const d=(q-.73)*k*(band?83:18);
        g.globalAlpha=a*k*(band?.21+.38*dot(i+noise):.17);
        if (cut==='split') slice(u,0,1/n,1,0,d*(u<.5?1:-1),q>.89);
        else if(cut==='shard') {
          slice(0,u,.5,1/n,-d,d*.32,i%3);
          slice(.5,u,.5,1/n,d,-d*.32,i%2);
        } else if (cut==='wake') slice(u,0,1/n,1,0,-Math.abs(d)*1.9,q>.8);
        else slice(0,u,1,1/n,d,cut==='film'?d*.43:0,i%3);
        if (q>.935 || cut==='scan' && band) {
          const px=(dot(i+noise+147)-.5)*w*.94;
          line(g,px,h*(u-.5),px+Math.min(71,w*.21),h*(u-.5),q>.97?3:1,color);
        }
      }
    }
    g.restore();
  }
  function raptor(g,b,image,reduced) {
    const a=b.ambush,t=a.age;
    const w=b.width,h=b.height;
    const alpha=1-ease(t/.23)+ease((t-.71)/.27);
    g.save();
    interference(g,b,image,t,alpha,reduced);
    if (!reduced) {
      for (const [x,y,start] of [[a.ox,a.oy,0],[b.x,b.y,.54]]) {
        const f=sat((t-start)/.54);
        g.globalAlpha=.42*sin(f*PI);
        ellipse(g,x,y,w*(.18+.42*f),h*(.08+.11*f),'#fff3d5',2*(1-f)+.5);
      }
      for(let j=0;j<13;j++) {
        const u=(t*1.37+j/13)%1;
        const x=a.ox+(b.x-a.ox)*u,y=b.y+(dot(j+12)-.5)*h;
        g.globalAlpha=sin(u*PI)*.58;
        line(g,x,y,x-(10+dot(j)*26)*a.side,y,1.5,'#fff5df');
      }
    }
    g.restore();
  }
  // Sea-skim pass. Spray is left on the surface as the aircraft climbs out
  // of ground effect. The two streams share the bank and nozzle spacing.
  function dragonWake(g,b,t,power,reduced){
    if(power<=.001)return;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank);
    const w=b.width,h=b.height;
    for(const d of [-1,1]){
      const x=d*w*.081,y=-h*.445;
      if(!b.parts[2]?.dead){
        const r=w*.043,l=r*(3.6+power*3+.23*sin(t*48+d));
        const glow=g.createLinearGradient(0,y,0,y-l);
        glow.addColorStop(0,'#fffde3');glow.addColorStop(.23,'#ffbd68');
        glow.addColorStop(.52,'#ff602f9c');glow.addColorStop(1,'#ff894300');
        g.fillStyle=glow;g.globalAlpha=power;
        g.beginPath();g.moveTo(x-r,y);g.quadraticCurveTo(x-r*.8,y-l*.7,x,y-l);
        g.quadraticCurveTo(x+r*.8,y-l*.7,x+r,y);g.fill();
        ellipse(g,x,y,r*.84,r*.42,'#fffcc7');
      }
      if(reduced)continue;
      for(let i=0;i<32;i++){
        const u=(i*.03125+t*1.2)%1;
        const ox=d*w*(.32+.39*u+.068*dot(i)),oy=-h*(.06+.82*u);
        g.globalAlpha=power*(1-u)*.57;
        ellipse(g,ox,oy,1+u*w*.054,1+u*8,'#ddfaff');
        line(g,ox,oy,ox+d*5*u,oy-16*u,1,'#f7ffff');
      }
    }
    g.restore();
  }
  function dragonEntry(g,s,b,image,shadow,u){
    const f=ease(u/.83),bend=sin(PI*f),dir=s.arrival.run%2?1:-1;
    const scale=.31+.69*f+.38*bend*bend;
    const pose={...b,x:b.x+dir*D.WIDTH*(.68*(1-f)-.22*bend),
      y:b.y-(b.y+b.height*.32)*(1-f)+D.HEIGHT*.24*bend,
      bank:dir*(.69*(1-f)-.55*bend),width:b.width*scale,height:b.height*scale};
    dragonWake(g,pose,s.clock,bend,s.reduced);
    hull(g,pose,image,s.time,s.reduced,shadow,true);
  }
  // Radar returns never cast a shadow or carry an active weapon. Only the
  // real exhaust cuts the water. The first ping removes the weaker echo.
  function dragonScope(g,s,b,image){
    const a=b.dragon;
    if(!a)return;
    const t=a.age,fade=ease((a.end-t)/.91),split=ease(t/.48);
    dragonWake(g,b,t,(a.move==='bank'||a.move==='rage'?1:.58)*split*fade,s.reduced);
    if(!a.ghost)return;
    const resolve=a.found??a.cutoff;
    const ping=b.echoes===1 && a.found==null;
    const alpha=1-ease((t-resolve)/.48);
    if(alpha<=0)return;
    const tint=ghost(image,'#b5eefc');
    for(const lane of [-1,0,1]){
      if(lane===a.slot)continue;
      const x=b.x+D.WIDTH*.302*split*(lane-a.slot);
      const y=b.y+(lane===0?19:-3)*split;
      const strength=split*alpha*(ping && lane===0?.13:1);
      g.save();g.translate(x,y);g.rotate(b.bank+split*(lane-a.slot)*.31);
      const w=b.width,h=b.height;
      g.globalAlpha=strength*.3;
      g.drawImage(tint,-w/2,-h/2,w,h);
      g.globalAlpha=strength*.52;
      g.drawImage(image,-w/2,-h/2,w,h);
      if(!s.reduced){
        g.globalAlpha=strength*.81;
        const scan=(t*1.56+.18*lane+1)%1;
        for(let i=0;i<34;i++){
          const u=i/34,delta=u-scan;
          if(Math.abs(delta)>.07 && i%3!==0)continue;
          g.drawImage(tint,0,u*image.height,image.width,image.height*.016,
            -w/2+sin(t*37+i)*3,(u-.5)*h,w,h*.016);
        }
      }
      g.restore();
    }
  }
  function dragonReadout(g,s,b){
    const a=b.dragon;
    if(!a?.ghost || b.dead)return;
    const t=a.age,remaining=a.cutoff-t,found=a.found!=null;
    if(t>(a.found??a.cutoff)+.85)return;
    const storm=a.move==='rage';
    const color=found?'#71fff0':remaining<=0?'#ff826d':'#ffdc88';
    if(!found && remaining>0){
      const gap=D.WIDTH*.302*ease(t/.48);
      g.save();
      for(const lane of [-1,0,1]){
        if(lane===0 && b.echoes===1)continue;
        const x=b.x+gap*(lane-a.slot),y=b.y+(lane===0?19:-3)*ease(t/.48);
        g.strokeStyle=color;g.lineWidth=1.6;
        for(const d of [-1,1])for(const p of [-1,1]){
          const dx=x+d*b.width*.32,dy=y+p*b.height*.36;
          g.beginPath();g.moveTo(dx-10*d,dy);g.lineTo(dx,dy);g.lineTo(dx,dy-p*9);g.stroke();
        }
      }
      g.restore();
    }
    const message=found?'JAMMER DOWN'+(a.refund?'   +'+a.refund+' SP':''):remaining<=0?'INBOUND':
      (storm?'DRAGON STORM':'GHOST FLIGHT')+(s.review?' / ECM':'   /   SCAN '+(b.echoes||0)+'/2');
    const w=Math.min(D.WIDTH-36,228),x=D.WIDTH/2;
    g.save();g.translate(x,s.player.y<80?D.HEIGHT-48:24);
    g.fillStyle=storm && !found?'#560b1df2':'#031225ed';g.beginPath();
    g.moveTo(-w/2,-12);g.lineTo(w/2,-12);g.lineTo(w/2-10,12);g.lineTo(10-w/2,12);g.fill();
    const n=(w/2-10)*sat(remaining/a.cutoff);
    line(g,-n,12,n,12,2.2,color);
    g.fillStyle=color;g.font='bold 13px monospace';g.textAlign='center';g.textBaseline='middle';
    g.fillText(message,0,0,w-20);g.restore();
  }
  function dragonBay(g,b,p){
    const t=b.elapsed,open=sat(1-(p.releaseAt-t-.26)/.47)*sat((p.releaseAt-t+.26)/.24);
    if(!open)return;
    const d=p.index===3?0:p.index?1:-1,w=b.width*(d?.019:.025)*open;
    const h=b.height*(d?.085:.125);
    g.save();g.translate(p.x,p.y);g.rotate(b.bank+d*.09);
    const metal=g.createLinearGradient(-w,0,w,0);
    for(const [u,c] of [[0,'#bed4e2'],[.15,'#5c6877'],[.24,'#0a111a'],[.76,'#17212e'],[.94,'#9099a9'],[1,'#eef7fc']])metal.addColorStop(u,c);
    g.fillStyle=metal;g.fillRect(-w,-h,w*2,h);
    for(let j=1;j<5;j++)line(g,-w*.69,-j*h/5,w*.69,-j*h/5,.86,'#72829a');
    if(t<p.releaseAt){
      line(g,0,-h*.9,0,-1,w*.61,'#e0e3db');
      line(g,0,-h*.98,0,-h*.74,w*.55,'#d0824c');
    }
    g.restore();
  }
  function dragonFall(g,b,image,t,reduced){
    const dir=Math.sign(b.bank)||1;
    const impact=.91,k=ease(t/impact);
    const x=b.x+(D.WIDTH*.51-b.x)*k+dir*D.WIDTH*.16*sin(k*PI);
    const y=b.y+(D.HEIGHT*.48-b.y)*k;
    const scale=1-.68*k,w=b.width*scale,h=b.height*scale;
    if(t<impact){
      g.save();g.translate(x,y);g.rotate(b.bank+dir*1.51*k);
      g.drawImage(image,-w/2,-h/2,w,h);
      for(const d of [-1,1])fire(g,d*w*.09,-h*.35,w*.46,(t*1.7+(d+1)*.15)%1);
      g.restore();
    }
    if(t>=impact-.14){
      const a=sat((t-impact+.14)/.70);
      const cx=D.WIDTH*.51,cy=D.HEIGHT*.48;
      g.save();g.globalAlpha=1-ease((a-.49)/.51);
      for(let i=0;i<3;i++)ellipse(g,cx,cy,16+a*(96+i*32),7+a*(35+i*12),'#e8ffffae',2);
      if(!reduced)for(let i=0;i<61;i++){
        const v=dot(i),u=sin(a*PI);
        const px=cx+(v-.5)*267*a,py=cy-(1-Math.abs(v-.5))*u*dot(i+79)*154;
        line(g,px,py,px+(v-.5)*14,py-14*u,1+4*dot(i+5),'#e2faffcd');
      }
      Stages.strip(g,1,a,cx,cy-30,230,199,0,'heavyFX');
      fire(g,cx,cy,158,a);
      g.restore();
    }
  }
  // Expose the ribbed launch cells and underwing stores already painted
  // into these hulls. The highlight follows the actual rotating emitter.
  function station(g,b,p,x,y,time,reduced) {
    if(b.def.id==='link_j20'){
      if(p.releaseAt!=null)dragonBay(g,b,p);
      return;
    }
    const sea=b.def.medium==='sea', engine=p.index===2;
    const hot=b.rage?sat((b.elapsed-b.rage.at)*4)*sat((b.rage.end-b.elapsed)*2):0;
    const t=engine?0:sat((.46-b.timer)/.46);
    const glow=Math.max(hot*(engine?.95:.42),t);
    if(p.index<2 && !b.def.fusion){
      // The destroyer's hatch, a flush stealth bay or an exposed rail.
      g.save();g.translate(x,y);g.rotate(b.bank||0);
      if(sea){
        g.fillStyle='#182737';g.fillRect(-5,-10,10,18);
        for(let j=0;j<3;j++)for(const d of [-1,1]){
          g.fillStyle='#86929b';g.fillRect(d*2.3-1.8,-9+j*5,3.6,4.1);
        }
      }else if(b.def.id==='link_su57'){
        const span=1.4+glow*2.3;
        const side=p.index?1:-1;
        g.rotate(.1*side);
        line(g,0,-14,0,3,span*2,'#121d30');
        for(const d of [-1,1]){
          line(g,d*span,-14,d*span,3,1.4,d===side?'#7d8fa9':'#cddae5');
          line(g,d*span,-10,d*span,-7,1.5,'#354562');
        }
        if(glow>0)line(g,0,-6,0,2,1.55,'#ffc989');

      }else{
        line(g,0,-14,0,2,5,'#26313b');
        line(g,0,-14,0,2,3,'#bcc7d0');
        line(g,0,0,0,2,3,'#e69c48');
        for(const d of [-1,1])line(g,0,-10,d*3,-14,1.5,'#a8b8c4');
      }
      g.restore();
    }
    if (!glow) return;
    g.save();g.translate(x,y);g.rotate(b.bank||0);
    g.globalAlpha*=glow*(reduced?.52:.8);
    const width=sea?9:6;
    const gradient=g.createRadialGradient(0,0,0,0,0,width*2.2);
    gradient.addColorStop(0,'#ffffca');gradient.addColorStop(.21,'#ff9239');gradient.addColorStop(1,'#f7432200');
    ellipse(g,0,0,width*2.2,width*2.2,gradient);
    if (sea && !engine && p.index<2) {
      for (let k=-1;k<=1;k++)
        line(g,-3,k*4,3,k*4,1.65,'#ffedb2');
    } else if (engine) {
      const length=10+(reduced?0:6*Math.sin(14*time));
      line(g,0,1,0,-length,2.1,'#fff6d6');
    } else sparkle(g,0,0,width*(1+t),'#ffc665');
    g.restore();
  }
  function hull(g,b,image,time,reduced,shadow,intro=false,open=0,blink=0,base=image) {
    const {x,y,width:w,height:h,def}=b;
    const air=def.medium==='air', sea=def.medium==='sea';
    const motor=def.kind==='jet'||def.kind==='bomber'||def.kind==='drone';
    if(b.cloak) {
      const u=b.cloak.age;
      const strength=1-ease(u/.45)+ease((u-2.46)/.59);
      interference(g,b,image,u,strength,reduced);
      return;
    }
    g.save();g.translate(x,y);g.rotate(b.bank||0);
    if(def.fusion)g.globalAlpha*=window.IronGame.Trident.cloak(b);
    shadow(image,air?12:6,air?37:9,w,h,sea?.38:.52);
    if (sea) wake(g,w,h,time,true,reduced);
    else if (!air) tracks(g,w,h,time,reduced);
    else if (motor && !def.fusion && !open && !b.parts[2]?.dead) turbines(g,w,h,time,true,def.kind!=='drone',def.hull);
    g.drawImage(image,-w/2,-h/2,w,h);
    Stages.hitTint(g,base,blink,-w/2,-h/2,w,h);
    if (def.kind==='rotor') blades(g,w,h,time,true);
    if (def.joint && !intro && b.rage) {
      const t=sat((b.elapsed-b.rage.at)*3)*sat((b.rage.end-b.elapsed)*2);
      g.save();g.globalAlpha*=t*(reduced?.14:.32);
      g.globalCompositeOperation='screen';g.drawImage(image,-w/2,-h/2,w,h);g.restore();
    }
    if (!reduced && b.shed>0 && def.id!=='link_j20') {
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
      if (p.dead) {
        if (def.country==='USA') US.brokenMount(g,b,p,o,time,reduced);
        else scorch(g,x,y,Math.min(15,p.r),time,reduced);
        continue;
      }
      if (def.country==='USA' || def.fusion) continue;
      if (def.joint) {station(g,b,p,x,y,time,reduced);continue;}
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
  // Hull-local waterline. Use the same travelling swell for the dry deck
  // mask and for the broken white crest at the point of displacement.
  function waterline(g,w,y,time) {
    g.beginPath();
    for(let i=-16;i<=16;i++){
      const x=i*w/30;
      g.lineTo(x,y+3*sin(.1*x+time*7)+1.7*cos(x*.29-time*5));
    }
  }
  function wash(g,w,h,y,t,amount,reduced) {
    if(!amount)return;
    g.save();
    g.globalAlpha*=amount;
    waterline(g,w,y,t);
    g.strokeStyle='#6ecde37a';g.lineWidth=8;g.stroke();
    g.strokeStyle='#e1ffffca';g.lineWidth=1.7;g.stroke();
    for(let i=0;i<(reduced?12:54);i++){
      const v=(t*1.7+dot(i+9))%1,side=i%2?1:-1;
      const x=side*w*(dot(i)*.42+v*(.12+.46*dot(i+3)));
      const height=sin(v*PI)*(7+h*.119*dot(i+23));
      const dy=y-height+v*15;
      g.globalAlpha=amount*(1-v);
      ellipse(g,x,dy,1+dot(i)*1.4,1+height*.086,i%4?'#efffff':'#83e0ff');
    }
    g.restore();
  }
  function virginia(g,s,b,ship,shadow,u) {
    const {width:w,height:h}=b;
    const depth=1-ease((u-.04)/.79),dry=ease((u-.32)/.47);
    const reveal=ease(u/.31),foam=Stages.hull('foam');
    const x=b.x-24*depth,y=b.y-92*depth;
    const wakeStrength=ease((u-.18)/.35)*(1-ease((u-.59)/.39));
    g.save();g.translate(x,y);g.rotate(-.135*depth);
    g.scale(1-.2*depth,1-.15*depth);
    shadow(ship,0,0,w,h,.69*reveal*(1-dry));
    g.save();
    g.globalAlpha=.16*reveal*(1-dry);
    g.drawImage(ship,-w/2,-h/2,w,h);
    g.restore();
    // Three reflected pressure ripples follow the approaching bow.
    for(const at of [.03,.21,.39]){
      const v=(u-at)/.42;
      if(v<0 || v>1)continue;
      g.save();g.globalAlpha=(s.reduced?.22:.45)*sin(v*PI)*(1-v);
      ellipse(g,0,h*(.19-.24*v),w*(.11+v*.92),h*(.17+.45*v),'#acefff',2.2);
      g.restore();
    }
    if(foam && wakeStrength){
      const span=w*(.93+1.47*ease((u-.21)/.64));
      g.save();g.globalAlpha=(s.reduced?.32:.58)*wakeStrength;
      g.drawImage(foam,-span/2,-h*.87,span,h*1.46);g.restore();
    }
    const lineY=h*(.55-1.11*dry);
    if(dry>0){
      g.save();
      if(dry<1){
        waterline(g,w,lineY,s.time);
        g.lineTo(w*.55,h);g.lineTo(-w*.55,h);g.closePath();g.clip();
      }
      // Render the actual combat pose under the reveal, including tube fittings.
      US.submarine(g,{...b,x:0,y:0},ship,s.time,s.reduced);
      US.installed(g,b.def.id,0,0,w);
      g.restore();
    }
    wash(g,w*.63,h,lineY,s.time,dry<1?sin(PI*dry):0,s.reduced);
    for(const sign of [-1,1]){
      const p=(u-.36)/.53;
      if(p<=0 || p>=1)continue;
      g.save();g.globalAlpha=(s.reduced?.28:.72)*sin(p*PI);
      Stages.strip(g,1,p,sign*w*(.21+p*.34),lineY*.56,w*1.13,h*.65,sign*.26,'heavyFX');
      g.restore();
    }
    g.restore();
  }

  // A destroyer's forward magazine flashes first. Its bow floods while
  // the aft deck rises and lists, then the last crest closes over the stern.
  function sink(g,s,b,ship,age,shadow) {
    if(!ship)return;
    const {width:w,height:h}=b,{burst,end}=b.def.sinking;
    const list=ease((age-.22)/1.63),flood=ease((age-.66)/1.38);
    const drift=1-Math.exp(-2.6*age);
    const side=b.bank<0?-1:1, fade=1-ease((age-end+.55)/.55);
    const x=b.x+side*(list*21+drift*5),y=b.y+drift*21+flood*28;
    const lineY=h*(.56-flood*1.14);
    g.save();g.translate(x,y);g.rotate((b.bank||0)+side*list*.27);
    g.save();g.globalAlpha=1-ease(age/.85);
    wake(g,w,h,s.time,true,s.reduced);g.restore();
    g.scale(1-.43*list,1-.09*list);
    shadow(ship,6,9,w,h,(.38+.19*list)*(1-ease((age-1.35)/.78)));
    if(flood<1){
      g.save();
      if(flood>0){
        waterline(g,w,lineY,s.time);
        g.lineTo(w,-h);g.lineTo(-w,-h);g.closePath();g.clip();
      }
      g.drawImage(ship,-w/2,-h/2,w,h);
      for(const p of b.parts)if(p.dead){
        const [px,py]=b.def.ports[p.index];
        for(let j=0;j<p.ports.length;j++)
          scorch(g,(j?-px:px)*w,py*h,Math.min(15,p.r),s.time,s.reduced);
      }
      for(const [start,dx,dy,size] of [[0,0,.371,.92],[.22,-.116,.15,.73],[.48,.116,.15,.95],[.67,-.25,-.174,.73],[burst,0,-.056,1.92],[1.21,.25,-.174,.88]]){
        const t=(age-start)/(start===burst?.94:.71);
        if(t<0 || t>=1)continue;
        const r=w*size;
        if(!s.reduced){
          const glow=g.createRadialGradient(dx*w,dy*h,0,dx*w,dy*h,r*.89);
          glow.addColorStop(0,'#fffbd6');glow.addColorStop(.34,'#ff7226a8');glow.addColorStop(1,'#ff460000');
          g.save();g.globalCompositeOperation='screen';g.globalAlpha=(1-t)**2;
          g.fillStyle=glow;g.fillRect(-w,dy*h-r,2*w,2*r);g.restore();
        }
        fire(g,dx*w,h*dy-t*22,r,t);
      }
      g.restore();
    }
    const crest=flood<1?sin(PI*flood):0;
    wash(g,w,h,lineY,s.time,crest,s.reduced);
    g.restore();
    const peak=age-burst;
    if(peak>0 && peak<1.24){
      const p=peak/1.24,v=1-(1-p)**3;
      g.save();g.globalAlpha=(1-p)**2*(s.reduced?.32:.9);
      ellipse(g,x,y,w*(.3+1.58*v),h*(.13+.51*v),'#b8f8ff',4-3*v);
      g.restore();
    }
    for(const sign of [-1,1]){
      const p=(age-.84-(sign+1)*.06)/1.3;
      if(p<=0 || p>=1)continue;
      g.save();g.globalAlpha=(s.reduced?.45:.88)*sin(PI*p);
      Stages.strip(g,1,p,x+sign*w*(.34+p*.55),y+lineY*.49,w*1.47,h*.83,sign*.25,'heavyFX');
      g.restore();
    }
    // Converging curtains of white water collapse into turbulent patches.
    if(age>burst && age<end){
      const foam=Stages.hull('foam'),collapse=ease((age-1.09)/.94);
      g.save();g.translate(x,y);
      if(foam){
        const span=w*(1.62-.96*collapse);
        g.globalAlpha=(s.reduced?.19:.36)*ease(peak/.47)*fade;
        g.rotate(.21*side);
        g.drawImage(foam,-span/2,-h*.64,span,h*(1.08-.31*collapse));
      }
      for(let i=0;i<(s.reduced?14:62);i++){
        const t=sat((peak-dot(i)*.77)/1.01);
        if(t<=0 || t>=1)continue;
        const dx=(i%2?1:-1)*w*(.04+dot(i+42)*.73)*Math.sqrt(t);
        const dy=h*(dot(i+23)-.52)*.7+41*t;
        g.globalAlpha=fade*sin(PI*t);
        const r=1+dot(i+3)*4;
        if(i%6===0 && !s.reduced){
          g.save();g.translate(dx,dy-44*sin(PI*t));g.rotate(i+6*t);
          g.fillStyle='#122335';g.fillRect(-r,-2,r*2,5);
          g.fillStyle='#deae73';g.fillRect(-r,-2,r*2,1);g.restore();
        }else{
          ellipse(g,dx,dy,r*(1+2*t),r*(.66+t),'#c2edff97',1.25);
          ellipse(g,dx,dy-2,r*.64,r*.4,'#e7ffff');
        }
      }
      g.restore();
    }
  }
  function surface(g,s,b,ship,shadow,u) {
    const {x,y,width:w,height:h}=b;
    const rise=ease((u-.27)/.48), depth=1-rise, center=y+depth*39;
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
    if (rise) {
      g.save();g.globalAlpha=rise;
      g.drawImage(ship,x-w/2,center-h/2,w,h);
      wakeAround(g,x,center,w,h,s);g.restore();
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
    const def=D.BOSSES[s.waveSeed], ship=Stages.hull(def.id);
    const b={def,age:1.15,travel:0,parts:[]};
    Combat.locate(b);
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
      if(def.id==='link_j20')dragonEntry(g,s,b,ship,shadow,u);
      else if (def.pattern==='virginia') virginia(g,s,b,ship,shadow,u);
      else if (def.kind==='sub') surface(g,s,b,ship,shadow,u);
      else {
        const dir=def.index%2?-1:1;
        const rotor=def.kind==='rotor', armor=def.kind==='tank' || def.kind==='gun';
        const glider=def.kind==='bomber'||def.kind==='transport';
        const move=ease(u/(rotor?.61:air?.73:.83)),rest=1-move;
        const tilt=s.reduced?0:air?dir*rest*(rotor?-.23:glider?.09:.49):sea?dir*.08*sin(move*PI):0;
        const factor=air?(rotor?.56+.44*move:.27+.73*move):1;
        const cx=x+dir*rest*(air?D.WIDTH*(glider?.13:.41):w*(sea?.34:.12));
        const cy=y-rest*(h*.61+y)+sin(move*PI)*(rotor?h*.78:air?h*.47:armor?13:0);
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
        const pose={...b,x:cx,y:cy,width:w*factor,height:h*factor,bank:tilt};
        const cloak=D.isStealth(def.hull) && u<.7;
        if (cloak) interference(g,pose,ship,s.clock,ease((u-.36)/.34),s.reduced);
        else {
          hull(g,pose,ship,s.time,s.reduced,shadow,true);
          if (def.country==='USA') US.installed(g,def.id,cx,cy,pose.width,tilt,pose.height);
        }
        if (!s.reduced) {
          g.save();
          const burst=sat((u-.32)/.55);
          g.globalAlpha=sin(PI*burst);
          if(sea) {
            for (const sign of [-1,1]) {
              Stages.strip(g,1,burst,cx+sign*w*.37,cy+h*.13,w*.98,h*.76,sign*.3,'heavyFX');
            }
          } else if (rotor) {
            for(let i=0;i<5;i++) {
              const q=(s.clock*.87+i/5)%1;
              ellipse(g,cx,cy+92,(.43+q)*w,(q+.22)*56,'#eeeecea4',2);
            }
          } else if(!air) {
            for(let i=0;i<38;i++) {
              const p=(s.clock*.93+dot(i))%1;
              const dx=(i%2?1:-1)*w*(.29+.38*p);
              const dy=h*(dot(i+8)-.58)+13-p*49;
              ellipse(g,cx+dx,cy+dy,2+20*p,4+15*p,'#d0a56f67');
            }
            if(armor) for (const k of [-1,1]) Stages.strip(g,2,burst,cx+k*w*.46,cy+h*.17,w*.86,h*.6);
          } else {
            for (const k of [-1,1]) {
              const reach=w*.37*factor;
              g.beginPath();g.moveTo(cx+k*reach,cy);
              g.quadraticCurveTo(cx+k*w*.48,cy-h*.77,cx+k*w*.21+dir*42,-24);
              g.strokeStyle='#dcf2ff75';g.lineWidth=3;g.stroke();
            }
            if (!cloak) ellipse(g,cx,cy,w*(.66+burst),h*(.14+burst*.51),'#d2f6ff86',3);
          }
          g.restore();
        }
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
  // A handoff ends with a breakaway. The hull keeps its last bank and
  // damaged stations, then leaves the relief corridor under its own power.
  function withdraw(g,b,ship,age,reduced) {
    if (!ship) return;
    if(b.def.id==='link_j20')return dragonFall(g,b,ship,age,reduced);
    const t=sat(age/1.48),u=t*t,dir=b.x>D.WIDTH/2?1:-1,sea=b.def.medium==='sea';
    const w=b.width,h=b.height,x=b.x+dir*u*(sea?52:D.WIDTH),y=b.y+u*D.HEIGHT;
    g.save();g.translate(x,y);g.rotate((b.bank||0)-dir*ease(t)*(sea?.17:.68));
    if (sea) wake(g,w,h,b.elapsed+age,true,reduced);
    else if (!b.parts[2].dead) turbines(g,w,h,b.elapsed+age,true,true,b.def.hull);
    g.drawImage(ship,-w/2,-h/2,w,h);
    for(const p of b.parts.slice(0,3)) if(p.dead) for(const [j,o] of p.ports.entries()){
      const [a,c]=b.def.ports[p.index];
      scorch(g,(j?-a:a)*w,c*h,Math.min(15,p.r),b.elapsed+age,reduced);
    }
    g.restore();
  }
  return {dragonScope,dragonReadout,sink,withdraw,weather,wake,unit,hull,interference,approach,detonation,dive,raptor};
})(window.IronGame);
