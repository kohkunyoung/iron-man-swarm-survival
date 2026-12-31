'use strict';
// K3 Shadow is an arcade concept. A single pose drives the turret art, the
// collision segment and the trajectory. Angles are measured from screen down.
window.IronGame.K3=(function({Data:D,Tactics:T,Audio:A}){
  const clamp=T.clamp, sat=u=>clamp(u,0,1), ease=u=>sat(u)**2*(3-2*sat(u));
  const scale=.342, length=716*scale, turnCue=.58, cooling=1.65;
  const deployTime=1.86, wingReach=151;
  // Deployment is permanent. The two slide rails carry separate accelerators,
  // not replacements for the destructible missile boxes on the front deck.
  function deploy(s,b){
    if(b.wings)return;
    b.deployment={start:b.elapsed};
    b.wings=[-1,1].map(side=>({side,a:0,kick:-1}));
    b.railCycle=b.rage=null;b.ventUntil=0;b.timer=deployTime;
    b.sinceRage=0;b.ragedExposed=true;b.nextRage=b.elapsed+14;
    if(!s.review)b.deck=b.def.siegeMoves.slice();
    // Cancel only reservations. A released shell and its fuse keep their clock.
    s.hazards=s.hazards.filter(h=>!(h.railShot || h.k3Pod) || h.launched);
    A.signature('siegeUnlock');
  }
  function unfold(b,dt){
    const t=b.elapsed-b.deployment.start;
    for(const [at,sound] of [[.29,'siegeSlide'],[.91,'siegeSlide'],[1.53,'siegeLatch']]){
      if(t>=at && t-dt<at){
        A.signature(sound);
        if(at===1.53)b.shock=.17;
      }
    }
    b.timer=Math.max(.01,deployTime-t);
    b.barrel+=clamp(-b.barrel,-dt*2,dt*2);
    if(t>=deployTime){b.deployment=null;b.siegeMode=true;b.timer=0;}
  }
  function slideProgress(b){
    return b.deployment?ease((b.elapsed-b.deployment.start-.16)/.97):1;
  }
  function wingMount(b,w){
    const t=b.deployment?b.elapsed-b.deployment.start:deployTime;
    const slide=slideProgress(b),extend=ease((t-.81)/.78);
    const kick=1-sat((b.elapsed-w.kick)/.26);
    return {x:b.x+w.side*(62+79*slide),y:b.y-68+34*extend,
      a:w.a,slide,reach:wingReach-84*(1-extend)-14*kick*kick};
  }
  function gun(b,wing){
    return wing==null?mount(b):wingMount(b,b.wings[wing]);
  }
  // Each beat takes a fresh snapshot. All bearings stay fixed until the next
  // beat, even when the target changes direction or disappears.
  function volley(s,b,c){
    const mark=T.sight(s),i=c.index,sign=c.side;
    const delay=(i===0?1.26:.91)-c.tier*.065+(b.parts[2].dead?.32:0);
    const shots=c.shots=[];
    const add=(wing,x,y,offset=0,split=false)=>{
      const m=gun(b,wing),aux=wing!=null;
      const target=clamp(x,12,D.WIDTH-12);
      const a=clamp(Math.atan2(target-m.x,Math.max(y-m.y,m.reach+38)),aux?-.76:-.82,aux?.76:.82);
      const end=split?Math.min(D.HEIGHT-145,m.y+Math.cos(a)*(m.reach+124)):D.HEIGHT+22;
      const warn=delay+offset;
      const h={kind:'railShot',railShot:true,signature:true,source:b.parts[3],
        wing,a,split,maxWarn:warn,warn,freeze:.49,life:.26,duration:.26,radius:0,
        x0:m.x+Math.sin(a)*m.reach,y0:m.y+Math.cos(a)*m.reach,
        x1:m.x+(end-m.y)*Math.tan(a),y1:end};
      shots.push(h);s.hazards.push(h);
    };
    const x=mark.x,y=Math.max(mark.y,470);
    if(c.move==='crossfire'){
      // Cross the side rails above the target. The second X reverses its lead.
      if(i!==1){
        const cross=i?clamp(x,D.WIDTH*.33,D.WIDTH*.67):x;
        for(let j=0;j<2;j++)add(j,cross,i?Math.max(391,y-136):y,j===i/2?0:.18);
      }else add(null,x,y);
    }else if(c.move==='shatter'){
      // The darts split around an empty centreline. Force a move out of it
      // with a delayed centre shot on the opposite flank.
      const j=i?Number(sign>0):Number(sign<0);
      add(j,x,y,0,true);
      add(null,x,y,.38);
    }else{
      const spacing=[109,66,43][i];
      const focus=clamp(x,spacing+10,D.WIDTH-spacing-10);
      add(0,focus-spacing,y);
      add(1,focus+spacing,y);
      add(null,i===2?x:focus,y,i===2?.18:.34);
    }
    c.h=shots.find(h=>h.wing==null)||shots[0];
    A.signature(i?'railFeed':'railBrace');
  }
  function trainBattery(s,b,c,dt){
    const main=c.shots.some(h=>h.wing==null);
    if(!main)b.barrel+=clamp(-b.barrel,-dt*2,dt*2);
    for(const h of c.shots){
      const w=h.wing==null?null:b.wings[h.wing];
      const a=w?w.a:b.barrel;
      const next=a+clamp(h.a-a,-dt*4.6,dt*4.6);
      if(w)w.a=next;else b.barrel=next;
    }
    if(!c.shots.every(h=>h.done && h.life<.1))return;
    if(++c.index<c.beats){volley(s,b,c);return;}
    b.railCycle=null;
    b.timer=c.move==='siege'?cooling:.51;
    if(c.move==='siege'){b.ventUntil=b.elapsed+cooling;A.signature('railVent');}
  }
  function mount(b){
    const kick=1-sat((b.elapsed-(b.discharge??-1))/.27);
    return {x:b.x,y:b.y-116*scale,a:b.barrel,reach:length-(b.heavyKick?25:15)*kick*kick};
  }
  function muzzle(b,wing){
    const m=gun(b,wing);
    return {x:m.x+m.reach*Math.sin(m.a),y:m.y+m.reach*Math.cos(m.a)};
  }
  function railContact(b,a,z,r){
    let nearest=contact(mount(b),a,z,r,12,68);
    if(b.wings)for(const w of b.wings){
      const m=wingMount(b,w);
      for(const box of [[26,-42,35],[9,35,m.reach]]){
        const hit=contact(m,a,z,r,...box);
        if(hit && (!nearest || hit.u<nearest.u)){hit.wing=true;nearest=hit;}
      }
    }
    return nearest;
  }
  function contact(m,a,z,r,width,start,end=m.reach){
    const sin=Math.sin(m.a),cos=Math.cos(m.a);
    const dx=z.x-a.x,dy=z.y-a.y,x=a.x-m.x,y=a.y-m.y;
    let lo=0,hi=1;
    for(const [p,d,min,max] of [[x*cos-y*sin,dx*cos-dy*sin,-width-r,width+r],
        [x*sin+y*cos,dx*sin+dy*cos,start-r,end+r]]){
      if(Math.abs(d)<1e-8){if(p<min||p>max)return;continue;}
      const t=(min-p)/d,v=(max-p)/d;
      lo=Math.max(lo,Math.min(t,v));hi=Math.min(hi,Math.max(t,v));
      if(lo>hi+1e-9)return; // A segment ending exactly at the muzzle can round past 1.
    }
    lo=sat(lo);
    return {x:a.x+lo*dx,y:a.y+lo*dy,u:lo,rail:true};
  }
  function locate(b){
    b.width=640*scale;b.height=930*scale;
    b.x=D.WIDTH/2+Math.sin(b.travel)*Math.min(66,D.WIDTH*.14)*
      (1-(b.wings ? .56*slideProgress(b):0));
    b.y=187+Math.sin(b.travel*2)*10;
    // Chassis hardpoints are independent of turret yaw.
    const ports=[[-201,165,17],[205,165,17],[0,-351,20],[0,-116,29]];
    b.parts.forEach((p,i)=>{
      const [dx,dy,r]=ports[i];
      const x=b.x+dx*scale,y=b.y+dy*scale;
      Object.assign(p,{x,y,r});Object.assign(p.ports[0],{x,y});
      if(i===2){p.ports[0].x=x-20;Object.assign(p.ports[1],{x:x+20,y});}
    });
  }
  function salvo(s,b,move,payload){
    const rage=move==='rage',sign=b.round%2?1:-1;
    const pods=b.parts.slice(0,2).filter(p=>!p.dead);
    const mark=T.sight(s);
    const rocket=(p,delay,dx,dy)=>{
      const h=payload(s,'intercept',p,delay);
      h.x1=clamp(mark.x+dx,38,D.WIDTH-38);h.y1=clamp(mark.y+dy,130,D.HEIGHT-40);
      h.bend=p.index?48:-48;h.arc=0;h.radius=32;h.flight=.87;
      h.k3Pod=true;
    };
    b.sinceRage=(b.sinceRage||0)+1;
    if(b.siegeMode && b.def.siegeMoves.includes(move)){
      const c=b.railCycle={move,index:0,side:mark.x>D.WIDTH/2?1:-1,
        beats:move==='shatter'?2:3,tier:s.level==='apocalypse'?2:s.level==='overload'?1:0};
      volley(s,b,c);
      return;
    }
    if(rage){
      b.rage={at:b.elapsed,end:b.elapsed+3.82,role:'overload'};
      b.sinceRage=0;b.nextRage=b.elapsed+12;b.ragedExposed=b.exposed;
    }
    if(rage || move==='crossLock'||move==='outrider'){
      pods.forEach((p,i)=>{
        const side=p.index?1:-1;
        rocket(p,.82+i*.19,side*(rage?96:76),-21);
        if(move==='outrider')rocket(p,1.53+i*.19,-side*29,24);
      });
      if(pods.length)A.playEnemyLockOn();
      if(move==='outrider' && pods.length){b.timer=2.83;return;}
    }
    if(move==='thunderclap'){
      const cycle=b.railCycle={move,index:0,side:mark.x>D.WIDTH/2?-1:1,
        tier:s.level==='apocalypse'?2:s.level==='overload'?1:0};
      charge(s,b,cycle);
      return;
    }
    const offsets=rage?[0,-sign*88,sign*58]:
      move==='bracketFire'?[-sign*65,0,sign*65]:move==='doubleTap'?[0,0]:[0];
    const cycle=b.railCycle={offsets,index:0,x:mark.x,y:mark.y,move};
    charge(s,b,cycle);
  }
  function charge(s,b,cycle){
    const {index,move,offsets}=cycle;
    if(move==='thunderclap'){
      const delay=(index?1.18:1.65)-cycle.tier*.105+(b.parts[2].dead?.32:0);
      const h=cycle.h={kind:'railShot',railShot:true,signature:true,source:b.parts[3],
        thunder:true,final:!!index,maxWarn:delay,warn:delay,radius:0,
        freeze:(index?.57:.67)-cycle.tier*.045,age:0,after:1.18-cycle.tier*.055,
        life:.26,duration:.26};
      aimBurst(s,b,h,cycle);
      s.hazards.push(h);
      A.signature(index?'railFeed':'railBrace');
      return;
    }
    const p=move==='doubleTap'?T.sight(s):cycle;
    const m=mount(b),split=move==='splitDart';
    const dx=clamp(p.x+offsets[index],14,D.WIDTH-14)-m.x;
    // Tracking ends before the warning settles. Power loss buys extra time.
    const a=clamp(Math.atan2(dx,Math.max(p.y-m.y,length+25)),-.82,.82);
    const delay=(index?.77:move==='crossLock'?1.36:1.12)+(b.parts[2].dead?.32:0);
    const range=split?length+104:(D.HEIGHT+22-m.y)/Math.cos(a);
    const h={kind:'railShot',railShot:true,signature:true,source:b.parts[3],a,split,
      maxWarn:delay,warn:delay,life:.26,duration:.26,radius:0,
      x0:m.x+Math.sin(a)*length,y0:m.y+Math.cos(a)*length,
      x1:m.x+Math.sin(a)*range,y1:m.y+Math.cos(a)*range};
    cycle.h=h;s.hazards.push(h);
    A.signature('railCharge');
  }
  // A ring is a discrete set of bearings, not a damaging disk. The two
  // outermost rounds bound the opening drawn by the sight and the buried fuse.
  function aimBurst(s,b,h,cycle){
    const p=T.sight(s),m=mount(b),W=D.WIDTH,H=D.HEIGHT;
    const x=clamp(p.x,44,W-44),y=clamp(p.y-158,m.y+length+35,H-189);
    h.a=clamp(Math.atan2(x-m.x,y-m.y),-.82,.82);
    h.x0=m.x+length*Math.sin(h.a);h.y0=m.y+length*Math.cos(h.a);
    h.x1=m.x+(y-m.y)*Math.tan(h.a);h.y1=y;
    const side=x<W*.28?1:x>W*.72?-1:cycle.side*(h.final?-1:1);
    h.gap=Math.PI/2-side*.65;
    h.half=.55-cycle.tier*.067;
    h.count=22+cycle.tier*3;
    h.velocity=222+cycle.tier*15;
  }
  function scatter(s,h,fire,echo){
    const gap=echo?h.echoGap:h.gap;
    const y=h.y1+s.scroll-h.impactScroll;
    for(let i=0;i<=h.count;i++){
      const a=gap+h.half+(Math.PI*2-2*h.half)*i/h.count;
      // Preserve one expanding front even for close misses.
      fire(s,{x:h.x1,y},a,h.velocity,'cross');
    }
    A.signature(echo?'railEcho':'railImpact');
    T.effect(s,'burst',h.x1,y,'#ffaf55',echo?42:54,.31);
  }
  function move(b,s,dt){
    b.sceneTime=s.time;b.trackScroll=s.scroll;
    if(b.deployment)return unfold(b,dt);
    const cycle=b.railCycle;
    if(cycle?.shots)return trainBattery(s,b,cycle,dt);
    if(b.wings)for(const w of b.wings)w.a+=clamp(-w.a,-dt*1.43,dt*1.43);
    if(!cycle){
      if(b.ventUntil>b.elapsed){
        b.timer=b.ventUntil-b.elapsed;
        b.barrel+=clamp(-b.barrel,-dt*.61,dt*.61);
        return;
      }
      b.travel+=dt*(b.parts[2].dead?.42:.86);
      b.barrel+=clamp(-b.barrel,-dt*1.75,dt*1.75);
      return;
    }
    const h=cycle.h;
    if(h.thunder && !h.locked)aimBurst(s,b,h,cycle);
    b.barrel+=clamp(h.a-b.barrel,-dt*3.9,dt*3.9);
    if(!h.done)return;
    const ready=h.thunder ? h.age>(h.final?h.after+.14:.25) : b.elapsed-b.discharge>.31;
    if(ready){
      if(++cycle.index<(h.thunder?2:cycle.offsets.length))charge(s,b,cycle);
      else {
        b.railCycle=null;
        if(h.thunder){
          b.timer=cooling;b.ventUntil=b.elapsed+b.timer;
          A.signature('railVent');
        }else b.timer=b.exposed?.41:.65;
      }
    }
  }
  function track(s,h,dt,fire,crater){
    const b=s.boss;
    if(!b||b.dead)return false;
    h.liveStep=!h.done;
    if(h.done && h.thunder){
      h.age+=dt;
      if(h.final && h.age-dt<turnCue && h.age>=turnCue)A.signature('railFuse');
      if(h.final && !h.echo && h.age>=h.after){
        h.echo=true;
        scatter(s,h,fire,true);
        b.shock=.17;
      }
    }
    if(h.done)return (h.life-=dt)>0;
    if(!h.launched){
      h.warn-=dt;
      if(!h.locked && h.warn<=(h.freeze??.42)) {h.locked=true;A.signature('railLock');}
      if(h.warn>0 || Math.abs(gun(b,h.wing).a-h.a)>.001)return true;
      const o=muzzle(b,h.wing);
      h.x=h.x0=o.x;h.y=h.y0=o.y;
      h.launched=true;
      if(h.wing!=null){
        b.wings[h.wing].kick=b.elapsed;
        b.shock=Math.max(b.shock,.13);
      }else{
        b.discharge=b.elapsed;b.shock=.31;b.heavyKick=!!h.thunder;
      }
      h.speed=1510+190*s.rank;h.radius=h.thunder?12:9;
      A.signature(h.wing!=null?'siegeShot':h.thunder?'railBreak':'railShot');
    }
    h.lastX=h.x;h.lastY=h.y;
    const step=Math.min(h.speed*dt,Math.hypot(h.x1-h.x,h.y1-h.y));
    h.x+=step*Math.sin(h.a);h.y+=step*Math.cos(h.a);
    if(h.y>=h.y1-.01 || h.x< -14 || h.x>D.WIDTH+14){
      h.done=true;h.x1=h.x;h.y1=h.y;
      if(h.thunder){
        h.impactScroll=s.scroll;
        h.life=h.duration=h.final?h.after+.59:.64;
        h.echoGap=Math.PI/2+Math.sign(Math.cos(h.gap))*.86;
        scatter(s,h,fire,false);
        crater(s,{x1:h.x,y1:h.y,radius:h.final?53:42});
        b.shock=.23;
      }else if(h.split){
        T.effect(s,'burst',h.x,h.y,'#c4faff',57,.34);
        for(const i of [-3,-2,-1,1,2,3])fire(s,h,Math.PI/2-h.a+i*.185,211,'cross');
        A.signature('separate');
      }else{
        crater(s,{x1:clamp(h.x,4,D.WIDTH-4),y1:Math.min(h.y,D.HEIGHT-4),radius:32});
      }
    }
    return true;
  }
  function stroke(g,x,y,xx,yy,width,color){
    g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  function glow(g,x,y,r,color,intensity){
    if(intensity<=0)return;
    const f=g.createRadialGradient(x,y,0,x,y,r);
    f.addColorStop(0,'#ffffff');f.addColorStop(.23,color);f.addColorStop(1,color+'00');
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=sat(intensity);
    g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function arc(g,x,y,xx,yy,t,power){
    g.beginPath();g.moveTo(x,y);
    for(let i=1;i<14;i++){
      const u=i/14,k=Math.sin(u*Math.PI);
      g.lineTo(x+(xx-x)*u+power*k*Math.sin(78*t+i*17),y+(yy-y)*u+power*k*Math.cos(43*t+i*3));
    }
    g.lineTo(xx,yy);
    g.strokeStyle='#26cbff9a';g.lineWidth=3.4;g.stroke();
    g.strokeStyle='#d8ffff';g.lineWidth=1.1;g.stroke();
  }
  // Short spokes map the live fragment bearings. The open sector stays
  // clear of red, even when bloom and particles are switched off.
  function burstSight(g,s,h){
    const echo=h.done, t=echo?h.age:0;
    if(echo && (!h.final || h.echo))return;
    const gap=echo?h.echoGap:h.gap;
    const u=echo?sat(t/h.after):sat(1-h.warn/h.maxWarn);
    const ready=echo || h.locked, r=echo?54:62;
    g.save();g.translate(h.x1,h.y1+(echo?s.scroll-h.impactScroll:0));g.rotate(gap);
    g.globalAlpha=echo?.34+.66*ease((t-.25)/(turnCue-.25)):ready?1:.61;
    const open=h.half,turn=2*Math.PI;
    g.beginPath();g.arc(0,0,r,open,turn-open);
    g.strokeStyle='#240b23c9';g.lineWidth=4;g.stroke();
    g.strokeStyle=echo?'#ff793c':'#ff3655';g.lineWidth=2;g.stroke();
    for(let i=0;i<=h.count;i++){
      const a=open+(turn-open*2)*i/h.count,x=Math.cos(a),y=Math.sin(a);
      const out=r+6+u*12;
      stroke(g,r*x,r*y,out*x,out*y,2.8,'#220a22ce');
      stroke(g,r*x,r*y,out*x,out*y,1.5,ready?'#ff96a1':'#ff4962');
    }
    g.beginPath();g.moveTo(0,0);g.arc(0,0,r+32,-open,open);g.closePath();
    const glass=g.createLinearGradient(0,0,r+32,0);
    glass.addColorStop(0,'#55ffed00');glass.addColorStop(.65,'#55ffdf41');glass.addColorStop(1,'#55ffed00');
    g.fillStyle=glass;g.fill();
    for(const sign of [-1,1]){
      const a=sign*open,x=Math.cos(a),y=Math.sin(a);
      stroke(g,x*23,y*23,x*r,y*r,2,'#ff5770');
      if(echo && t<turnCue)continue;
      const dx=r+(s.reduced?10:(s.time*57)%24);
      stroke(g,dx-9,sign*8,dx,0,6,'#081826');
      stroke(g,dx-9,sign*8,dx,0,2.5,'#82fff0');
    }
    if(echo){
      // The second fuse travels with the crater. A double chevron marks
      // the moment the first ring has spread far enough to turn back.
      if(t>=turnCue)for(const sign of [-1,1]){
        stroke(g,r-20,sign*8,r-10,0,6,'#081826');
        stroke(g,r-20,sign*8,r-10,0,2.5,'#82fff0');
      }
    }
    const fuse=14+25*(1-u);
    g.beginPath();g.arc(0,0,fuse,open,turn-open);
    g.strokeStyle='#ffe7cb';g.lineWidth=1.8;g.stroke();
    if(!echo)for(const k of [-1,1])stroke(g,k*5,0,k*12,0,2,'#fff0ce');
    g.restore();
  }
  function dust(g,x,y,t,s,large){
    if(t<0 || t>.66)return;
    const age=t/.66,wet=s.weather==='Rain',snow=s.weather==='Snow';
    const shade=wet?'#9baebc':snow?'#e5f6ff':'#e4b179';
    const front=(large?121:66)*(1-(1-age)**3);
    g.save();g.translate(x,y);
    if(!s.reduced){
      for(let i=0;i<21;i++){
        const a=i*2.4,f=.73+.26*Math.sin(i*639);
        const px=Math.cos(a)*front*f,py=Math.sin(a)*front*f*.74-13*age;
        const r=5+(wet?13:24)*age;
        const air=g.createRadialGradient(px,py,0,px,py,r);
        air.addColorStop(0,shade);air.addColorStop(1,shade+'00');
        g.globalAlpha=.48*(1-age);
        g.fillStyle=air;g.fillRect(px-r,py-r,2*r,2*r);
        const dx=px*1.32,dy=py*1.12-20*Math.sin(age*Math.PI);
        g.globalAlpha=(1-age)**2;
        stroke(g,dx,dy,dx-px*.16,dy-py*.16,2.4,wet?'#c0dce6':'#492e2d');
        stroke(g,dx,dy,dx-px*.07,dy-py*.07,1.6,wet?'#d9f4ff':'#ffcb87');
      }
    }
    g.globalAlpha=(1-age)**2*.82;
    g.strokeStyle=shade;g.lineWidth=1+2*(1-age);
    g.beginPath();g.ellipse(0,0,front,front*.74,0,0,Math.PI*2);g.stroke();
    g.restore();
  }
  // Paint ground light and debris below the player and the red cores.
  function ground(g,s){
    const b=s.boss;
    if(b.deployment && !s.reduced){
      const t=b.elapsed-b.deployment.start;
      for(const d of [-1,1]){
        if(t>.35 && t<1.19)dust(g,b.x+d*107,b.y-24,(t-.35)*.67,s,false);
        if(t>1.53)dust(g,b.x+d*140,b.y+15,t-1.53,s,false);
      }
    }
    for(const h of s.hazards){
      if(!h.thunder || !h.launched)continue;
      const t=b.elapsed-b.discharge;
      if(b.railCycle?.h===h && t<.44){
        for(const sign of [-1,1]){
          const d=sign*89*ease(t/.36);
          dust(g,h.x0+d*Math.cos(h.a),h.y0-d*Math.sin(h.a),t,s,false);
        }
      }
      if(!h.done)continue;
      const y=h.y1+s.scroll-h.impactScroll,u=h.echo?h.age-h.after:h.age;
      dust(g,h.x1,y,u,s,true);
      g.save();g.translate(h.x1,y);
      glow(g,0,0,118,'#ff8d34',.51*(1-sat(u/.41))**2);
      window.IronGame.USScenes.blast(g,u*1.42,h.echo?45:56,false,s.reduced);
      g.restore();
    }
  }
  function capacitors(g,s,b,h,charging){
    const vent=sat(((b.ventUntil||0)-b.elapsed)/cooling);
    const t=b.elapsed;
    // Back deck louvres and cheek-mounted charge indicators are in
    // separate frames: the rear bank must not rotate with the turret.
    for(const side of [-1,1]){
      if(!b.parts[2].dead){
        g.save();g.translate(b.x+side*20,b.y-130);
        const heat=vent || (h?.final?.74:.25)+charging*.32;
        for(let i=0;i<6;i++){
          const y=i*4;
          stroke(g,-13,y,13,y,2.6,'#19161b');
          glow(g,0,y,21,'#ff650e',.17*heat);
          stroke(g,-12,y,12,y,1.4,heat>.65?'#ffbe67':'#bf6540');
        }
        if(vent && !s.reduced){
          for(let i=0;i<11;i++){
            const u=(t*1.55+i/11)%1,x=side*u*(28+10*Math.sin(i*4)),y=-u*72;
            const r=5+u*18;
            const fog=g.createRadialGradient(x,y,0,x,y,r);
            fog.addColorStop(0,'#dff6ff77');fog.addColorStop(1,'#94d7f500');
            g.fillStyle=fog;g.globalAlpha=(1-u)*vent;
            g.fillRect(x-r,y-r,2*r,2*r);
          }
        }
        g.restore();
      }
      const m=mount(b);
      g.save();g.translate(m.x,m.y);g.rotate(-m.a);g.translate(0,m.reach-length);
      for(let j=0;j<8;j++){
        const y=78+j*20;
        const level=vent || sat(charging*10-j);
        if(!level)continue;
        const x=side*11;
        stroke(g,x,y,x,y+13,3.4,'#101820');
        stroke(g,x,y,x,y+13,1.7,vent?'#ff8941':'#99f9ff');
        glow(g,x,y+6,15,vent?'#ff7421':'#009aff',level*.47);
      }
      if(h?.locked && h.wing==null && !h.launched && !s.reduced){
        arc(g,side*10,length-39,-side*10,length-8,t+side,8);
      }
      g.restore();
    }
  }
  function readout(g,s,text){
    const b=s.boss,h=b.railCycle?.h,vent=b.ventUntil-b.elapsed;
    const c=b.railCycle,deploy=b.deployment;
    if(!h?.thunder && !(vent>0) && !c?.shots && !deploy)return;
    const echo=h?.done && h.final;
    const label=deploy?'PHASE II   /   DEPLOYING':c?.shots?
      D.attackName(b.def,c.move).toUpperCase()+'    '+(c.index+1)+' / '+c.beats:vent>0?'VENTING   /   CORE ×1.4':echo?
      (h.age>=turnCue && !h.echo?'ECHO   /   SWITCH SIDE':'THUNDERCLAP   /   ECHO'):
      'THUNDERCLAP   /   0'+(h.final?2:1);
    const tone=deploy || c?.shots?'#ffcb72':vent>0?'#92ffe3':echo?'#ffb969':'#ffb7a1';
    const fill=deploy?sat((b.elapsed-deploy.start)/deployTime):vent>0?vent/cooling:echo?sat(h.age/h.after):1-sat(h.warn/h.maxWarn);
    g.save();g.translate(D.WIDTH/2,s.player.y<74?D.HEIGHT-32:27);
    g.fillStyle='#0b101cf0';g.beginPath();g.moveTo(-113,-14);g.lineTo(123,-14);
    g.lineTo(113,14);g.lineTo(-123,14);g.closePath();g.fill();
    stroke(g,-113,14,-113+226*fill,14,2.3,tone);
    for(const d of [-1,1])for(let j=0;j<3;j++){
      const x=d*(124+5*j);
      stroke(g,x-4,10,x+4,-10,2,tone);
    }
    text(label,0,0,14,tone,'center',221);
    if(deploy || c?.shots && c.index===0){
      g.fillStyle='#10131be6';g.fillRect(-84,17,168,19);
      text(deploy?'FRONT ARMOR ONLINE':'SIDE GUNS   ×1.35',0,27,12,'#ffe1a6','center',158);
    }
    g.restore();
  }
  function trail(g,s,h){
    if(h.thunder){
      burstSight(g,s,h);
      if(h.done && h.age>=.23)return;
    }
    const d=Math.hypot(h.x1-h.x0,h.y1-h.y0),t=s.time;
    const turning=!h.launched && s.boss;
    const aux=h.wing!=null;
    const origin=turning?muzzle(s.boss,h.wing):{x:h.x0,y:h.y0};
    g.save();g.translate(origin.x,origin.y);g.rotate(turning?-gun(s.boss,h.wing).a:-h.a);
    if(!h.launched){
      const u=sat(1-h.warn/h.maxWarn);
      g.globalAlpha*=h.locked?.92:.43+.42*u;
      stroke(g,0,0,0,d,h.thunder?24:18,'#ff123e33');
      g.setLineDash(h.locked?[]:[9,7]);g.lineDashOffset=-t*42;
      for(const sign of [-1,1]){
        const x=sign*((h.thunder?12:9)+16*(1-ease(u*1.6)));
        stroke(g,x,0,x,d,1.3,'#ff3754');
      }
      stroke(g,0,0,0,d,2,h.locked?'#ffced2':'#ff6078');
      g.setLineDash([]);
      for(let y=45+(s.reduced?0:t*140%85);y<d;y+=85)
        for(const sign of [-1,1])stroke(g,0,y,sign*6,y-8,2,'#ffedef');
      if(h.split){
        g.beginPath();g.arc(0,d,21,0,Math.PI*2);g.strokeStyle='#ff4767';g.lineWidth=2;g.stroke();
        for(const i of [-3,-2,-1,1,2,3])stroke(g,0,d,Math.sin(.185*i)*64,d+Math.cos(.185*i)*64,1.7,'#ff6a83');
      }
    }else{
      const dist=Math.hypot(h.x-h.x0,h.y-h.y0);
      const fade=h.done?h.thunder?sat(1-h.age/.23):h.life/h.duration:1;
      g.globalAlpha*=fade;
      stroke(g,0,0,0,dist,15,aux?'#ff872e52':'#26bbff35');
      stroke(g,0,0,0,dist,3.1,aux?'#ffe199':'#78ecffcd');
      if(!s.reduced && !aux)arc(g,0,0,0,dist,t,8);
      if(!h.done){
        stroke(g,0,Math.max(0,dist-58),0,dist,8,'#faffff');
        glow(g,0,dist,29,'#ff4775',.76);
        window.IronGame.Ordnance.marker(g,0,dist,h.radius);
      }
    }
    g.restore();
  }
  function outriggers(g,b,fall,flash){
    if(!b.wings)return;
    const art=window.IronGame.Stages.hull('k3Wing');
    if(!art)return;
    const img=flash?window.IronGame.Stages.warmMask(art):art;
    for(const [index,w] of b.wings.entries()){
      const m=wingMount(b,w),side=w.side;
      if(!m.slide)continue;
      const loose=ease((fall-.19-index*.09)/.58);
      g.save();
      g.translate(m.x,m.y);
      if(!flash && !loose){
        // Both rams stay behind the hull. The yoke swings on the outer pin.
        for(const dy of [-23,17]){
          const end=b.x+side*91-m.x;
          stroke(g,end,dy,0,dy,15,'#110f0d');
          stroke(g,end,dy,0,dy,11,'#47444a');
          stroke(g,end,dy-2,0,dy-2,4,'#948474');
          stroke(g,end,dy-3,0,dy-3,1,'#ded8c3');
          stroke(g,-side*27,dy,-side*18,dy,13,'#232428');
        }
      }
      g.translate(loose*side*68,loose*111-49*Math.sin(loose*Math.PI));
      g.rotate(-m.a-side*loose*1.37);
      const kick=sat(1-(b.elapsed-w.kick)/.24);
      // The long accelerator slides out of the housing, with its breech
      // masked underneath the bearing. Art pivot (160,151), tip (160,640).
      const visible=Math.min(366,(m.reach-27)*3.24);
      g.drawImage(img,0,640-visible,320,visible,-49.5,m.reach-visible/3.24,99,visible/3.24);
      g.drawImage(img,0,0,320,289,-49.5,-46.7-3*kick,99,89.4);
      if(!flash && !fall){
        const h=b.railCycle?.shots?.find(h=>h.wing===index);
        const power=h&&!h.launched?sat(1-h.warn/h.maxWarn):0;
        for(const d of [-1,1]){
          glow(g,d*18,-1,14,'#ff700d',m.slide*(.23+.6*power));
          if(power)stroke(g,d*4,36,d*4,36+power*(m.reach-36),1.6,'#ffc47d');
        }
        if(power)glow(g,0,m.reach,14+19*power,'#ff650b',power*power);
        if(kick){
          glow(g,0,m.reach,55,'#ffa12c',kick);
          stroke(g,0,m.reach,0,m.reach+38*kick,5*kick,'#fff6bf');
        }
      }
      g.restore();
    }
  }
  // Coordinates in the original two-part painting. Keep the fender
  // equipment on the hull and rotate the second sprite about the bearing.
  function paint(g,img,b,fall,flash){
    const m=mount(b),u=ease((fall-.39)/.61);
    const dx=m.x-b.x,dy=m.y-b.y;
    g.save();
    if(flash)g.globalAlpha*=flash;
    // When fully extended the barrels traverse above the fenders. During
    // deployment the retracted housings emerge from behind the tracks.
    const raised=b.wings && slideProgress(b)===1;
    if(!raised)outriggers(g,b,fall,flash);
    g.save();g.translate(b.x,b.y);
    g.drawImage(img,110,10,670,990,-334*scale,-519*scale,670*scale,990*scale);
    g.restore();
    if(raised)outriggers(g,b,fall,flash);
    g.translate(b.x,b.y);
    g.translate(dx+u*91,dy-92*Math.sin(u*Math.PI)+u*86);
    g.rotate(-m.a+u*2.15);
    g.translate(0,m.reach-length);
    g.drawImage(img,904,8,540,1000,-271*scale,-272*scale,540*scale,1000*scale);
    g.restore();
  }
  function draw(g,s,b,fall=0){
    const img=window.IronGame.Stages.hull('kor_k3');
    if(!img)return;
    const us=window.IronGame.USScenes,m=mount(b);
    const t=b.elapsed,h=b.railCycle?.h;
    const charging=h&&h.wing==null&&!h.launched?sat(1-h.warn/h.maxWarn):0;
    const pulse=sat(1-(t-(b.discharge??-1))/.21);
    const hot=b.rage || b.exposed;
    g.save();
    g.globalAlpha*=1-ease((fall-.67)/.32);
    // Ground contact and a short track of dust under each caterpillar.
    for(const side of [-1,1]){
      const x=b.x+side*74;
      g.fillStyle='#09091145';g.fillRect(x-20,b.y-186,40,305);
      if(!s.reduced)for(let i=0;i<12;i++){
        const u=(i/12+(s.scroll||0)/160)%1;
        g.fillStyle='#0a111942';g.fillRect(x-19,b.y-105-u*120,38,5);
      }
    }
    g.save();g.translate(3,6);g.globalAlpha*=.82;g.globalCompositeOperation='multiply';paint(g,img,b,fall,0);g.restore();
    paint(g,img,b,fall,0);
    const blink=!fall && T.hitAlpha(s,b);
    if(blink)paint(g,window.IronGame.Stages.warmMask(img),b,0,blink);
    if(b.parts)for(const part of b.parts.slice(0,3)){
      if(part.dead)us.brokenMount(g,b,part,part,s.time,s.reduced);
      else if(part.index<2){
        const launch=s.hazards?.find(h=>h.k3Pod && h.source===part && !h.launched);
        if(launch)glow(g,part.x,part.y,24,'#ff5524',sat(1-launch.warn/.63));
      }
    }
    if(!fall){
      if(h?.thunder || b.ventUntil>t || b.wings)capacitors(g,s,b,h,charging);
      const glowColor=hot || b.ventUntil>t?'#ff7135':'#46caff';
      for(const side of [-1,1]){
        glow(g,b.x+side*38,b.y+98,16,'#14eeff',.48);
        if(hot&&!b.wings&&!b.parts[2].dead && !h?.thunder && !(b.ventUntil>t))for(let j=0;j<6;j++){
          const y=b.y-133+4*j;
          stroke(g,b.x+side*6,y,b.x+side*32,y,1.3,'#ff873cba');
          glow(g,b.x+side*20,y,17,glowColor,.13);
        }
      }
      g.save();g.translate(m.x,m.y);g.rotate(-m.a);g.translate(0,m.reach-length);
      for(const sign of [-1,1]){
        glow(g,sign*29,28,19,glowColor,.25+.61*charging);
        if(charging>0){
          const front=76+(length-76)*Math.min(1,charging*1.38);
          stroke(g,sign*8,76,sign*8,front,2,glowColor);
          glow(g,sign*8,front,22,glowColor,.85);
          if(!s.reduced)arc(g,sign*9,78,sign*9,front,t+sign,5);
        }
      }
      glow(g,0,length,23+charging*15,glowColor,charging**2);
      if(pulse>0){
        glow(g,0,length,79,'#3bd5ff',pulse);
        for(const dir of [-1,1]){
          stroke(g,0,length,dir*77*pulse,length-12,4*pulse,'#c2faff');
          if(!s.reduced)arc(g,0,length,dir*87*(1-pulse),length-16,t,9);
        }
        g.strokeStyle='#adf9ff';g.lineWidth=2*pulse;g.beginPath();
        g.ellipse(0,length,74*(1-pulse),19*(1-pulse),0,0,Math.PI*2);g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  function approach(g,s){
    const u=s.clock/s.arrival.duration, k=ease(u/.73);
    const b={x:D.WIDTH/2,y:187-447*(1-k)+6*Math.sin(25*u)*(1-u),
      elapsed:s.clock,barrel:.48*Math.sin(7*u)*(1-ease((u-.64)/.32))};
    g.save();
    if(!s.reduced)g.translate(0,Math.sin(58*s.clock)*2*(1-k));
    window.IronGame.Stages.draw(g,s);
    draw(g,s,b);
    if(!s.reduced)for(const d of [-1,1])for(let i=0;i<17;i++){
      const phase=(i*.347+s.clock*.81)%1;
      const x=b.x+d*(96+51*phase),y=b.y+103-246*phase+Math.sin(i*32)*29;
      g.globalAlpha=.18*(1-phase)*(1-ease((u-.65)/.35));
      g.fillStyle=s.weather==='Snow'?'#c1d2db':s.weather==='Rain'?'#8a9cb0':'#b29a7a';
      g.beginPath();g.ellipse(x,y,7+24*phase,7+18*phase,i,0,Math.PI*2);g.fill();
    }
    g.restore();
    window.IronGame.Entrance.nameplate(g,s,D.WIDTH,D.HEIGHT*.61,ease((u-.12)/.14));
  }
  return {deploy,salvo,locate,railContact,move,track,muzzle,draw,trail,approach,ground,readout};
})(window.IronGame);
