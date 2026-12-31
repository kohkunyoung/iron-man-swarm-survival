'use strict';
// The airframe retains the three interceptors' release rhythms. Only the
// assembled machine can route power from a wing bearing to the central lens.
window.IronGame.TridentCombat=(function({Data:D,Tactics:T,Audio:A}){
  const {sin,cos,PI}=Math, sat=x=>T.clamp(x,0,1);
  const ramp=(t,a,b)=>{const x=sat((t-a)/(b-a));return x*x*(3-2*x);};
  const times={split:1.24,close:2.42,lock:2.65,fire:3.92,vent:4.98,end:6.63};
  const identity={pincers:0,vector:0,refract:1,ladder:1,eddy:2,salute:2};
  const wingCount=b=>Number(!b.parts[0].dead)+Number(!b.parts[1].dead);
  const age=b=>b.elapsed-b.link.at;
  // A fresh bag alternates avionics before offering each pilot's second move.
  function arrange(b){
    const first=[],rest=[];
    for(const key of b.deck){
      if(first.some(k=>identity[k]===identity[key]))rest.push(key);
      else first.push(key);
    }
    if(identity[first[0]]===identity[b.attack])first.push(first.shift());
    if(identity[rest[0]]===identity[first[2]])rest.push(rest.shift());
    b.deck=first.concat(rest);
  }
  function pose(b){
    const a=b.link;
    if(!a)return;
    const t=age(b),d=a.side;
    if(a.id===3){
      const u=ramp(t,0,.88)*(1-ramp(t,times.vent,times.end));
      b.x+=(D.WIDTH/2-b.x)*u;
      b.y+=(b.height*.5+32-b.y)*u;
      b.bank*=1-u;
      return;
    }
    const u=ramp(t,0,.72)*(1-ramp(t,a.span-.82,a.span));
    if(a.id===0){
      // Thrust vectoring lifts the nose, then carries it across the old lock.
      const flip=a.move==='vector'?1-2*ramp(t,.68,1.83):1;
      b.bank+=d*.36*u*flip;
      b.x+=d*u*flip*D.WIDTH*.077;
      b.y+=u*(28-59*sin(PI*sat(t/1.73)));
    }else if(a.id===1){
      b.x+=d*sin(t*2.52)*u*D.WIDTH*.079;
      b.bank+=d*u*cos(t*2.52)*.17;
    }else{
      b.x+=d*u*(1-2*ramp(t,.58,1.5))*D.WIDTH*.12;
      b.bank-=d*u*.28*cos(t*2.2);
      b.y+=u*33;
    }
  }
  function launch(s,b,move,fire,payload){
    const id=move==='rage'?3:identity[move],hard=b.exposed;
    const span=id===3?times.end:[2.74,3.16,2.86][id]-(hard?.19:0);
    const a=b.link={at:b.elapsed,id,move,span,side:b.round%2?1:-1};
    b.timer=span;
    for(const p of b.parts){p.fix=null;p.doorUntil=0;p.aimEnd=0;p.traverse=0;}
    const core=b.parts[3], wings=b.parts.slice(0,2).filter(p=>!p.dead);
    const rails=wings.length?wings:[core],dir=p=>p===core?a.side:p.index?1:-1;
    const mark=()=>{const {x,y}=T.sight(s);return {x,y};};
    const order=(part,delay,emit)=>b.queue.push({part,delay,emit});
    const W=D.WIDTH,H=D.HEIGHT;
    if(id===3){
      b.rage={role:'trident',at:b.elapsed,end:b.elapsed+times.vent};
      b.ragedExposed=hard;b.sinceRage=0;b.nextRage=b.elapsed+11;
      A.overdrive(b.def,'charge');
      // The three tines close from outside in. There is always an open
      // lane outside either wing. The finisher samples a *new* fix only
      // after the tines go dark, then never tracks the dodging pilot.
      function beam(part,stage,x,y,warn,duration,radius){
        s.hazards.push({kind:'ion',signature:true,line:true,prism:stage,mount:part,
          x0:part.x,y0:part.y,x1:x,y1:y,warn,maxWarn:warn,life:duration,duration,
          radius,fired:false,color:D.THREAT});
      }
      for(const p of [...wings,core]){
        const d=p===core?0:dir(p);
        beam(p,'fork',W*(.5+d*.39),H+12,times.split,times.close-times.split,d?11:15);
      }
      order(core,times.lock,()=>{
        const m=mark(),y=H*.49;
        // Continue the core's optical axis through the focus to the far edge.
        const slope=T.clamp((m.x-core.x)/Math.max(m.y-core.y,H*.27),-.55,.55);
        const x=core.x+slope*(y-core.y),warn=times.fire-times.lock,life=times.vent-times.fire;
        a.focus={x,y};
        for(const p of [...wings,core])if(!p.dead)beam(p,'feed',x,y,warn,life,7);
        beam(core,'lance',core.x+slope*(H+12-core.y),H+12,warn,life,beamRadius(b));
        sync(s,b);
        A.signature('tridentFocus');
      });
      order(core,times.vent,()=>{
        b.ventUntil=a.at+times.end;
        A.signature('tridentVent');
        T.effect(s,'wave',core.x,core.y,'#85fff3',85,.41);
      });
      return;
    }
    b.sinceRage=(b.sinceRage||0)+1;
    // Each reservation belongs to a real station. Keep the bearing locked
    // but compute the origin again after this frame's roll and translation.
    function shoot(p,angle,speed,kind,steer=0){
      if(p.dead || T.distance(p,s.player)<94)return;
      const shot=fire(s,p,angle,speed,kind);
      shot.steer=steer;
      p.released=b.elapsed;p.angle=angle;
      T.effect(s,'muzzle',p.x,p.y,'#ffd18a',kind==='rocket'?23:14,.095,{angle});
      A.signature(kind==='rocket'?'intercept':'chain',false,true);
    }
    const bearing=(p,m)=>Math.atan2(m.y-p.y,m.x-p.x);
    const first=mark();
    if(id===0){
      A.signature('tridentPitch');
      const cross=move==='pincers';
      // Su-57: paired launches. Opposite banks turn the second volley
      // into a crossing pass, without steering after the initial curve.
      for(const p of rails){
        const d=dir(p);
        p.fix=first;
        for(let n=0;n<(hard?4:3);n++)order(p,.52+n*.36,()=>{
          const offset=cross?d*(.45-n*.29):d*.18+a.side*(n*.24-.23);
          shoot(p,bearing(p,first)+offset,215+16*n,'rocket',cross?.34:.54);
        });
      }
      if(!cross || hard){
        order(core,.96,()=>{core.fix=mark();});
        for(let j=0;j<5;j++)order(core,1.33+.083*j,()=>{
          shoot(core,bearing(core,core.fix)+a.side*(j-2)*.14,293,'cross');
        });
      }
    }else if(id===1){
      A.signature('dragonSplit');
      // J-20: alternate internal bays and commit each missile separately.
      // One family crosses the old fix, the other ladders up the flight path.
      const coil=move==='refract';
      const cycle=(j)=>{
        const p=rails[j%rails.length],d=dir(p),m=mark();
        const q=payload(s,'intercept',p,.69);
        q.arc=0;q.radius=hard?36:31;q.flight=coil?1.12:.88;
        q.x1=T.clamp(coil?first.x-d*38:m.x,36,W-36);
        q.y1=T.clamp(coil?first.y+(j-1)*37:m.y+(j%2?35:-35),85,H-36);
        q.wire=coil?d*W*.166:0;q.bend=coil?0:d*W*.163;
        p.doorUntil=b.elapsed+q.warn+.18;
        A.signature('dragonBay');
      };
      cycle(0);
      for(let j=1;j<(hard?4:3);j++)order(rails[j%rails.length],j*.39,()=>cycle(j));
    }else{
      A.signature('glitch');
      const sweep=move==='eddy';
      const strafe=(p,delay,d)=>{
        const n=hard?9:7;
        order(p,delay,()=>{
          p.fix=mark();p.aimEnd=b.elapsed+.48+.078*(n-1);
          p.traverse=sweep?.22*d:0;
          A.playEnemyLockOn();
        });
        for(let j=0;j<n;j++)order(p,delay+.48+j*.078,()=>{
          const spread=p.traverse*(2*j/(n-1)-1);
          shoot(p,bearing(p,p.fix)+spread,369,'aim');
        });
      };
      // F-22: break silhouette, then show the actual firing solution.
      strafe(rails[0],.29,1);
      strafe(rails[1]||core,sweep?.63:1.04,-1);
    }
  }
  function beamRadius(b){return 27+12*wingCount(b);}
  function sync(s,b){
    const a=b.link;
    if(!a)return;
    const t=age(b);
    for(const h of s.hazards){
      if(!h.prism)continue;
      const p=h.mount;
      h.x0=p.x;h.y0=p.y;
      if(h.prism==='lance'){
        h.x0=a.focus.x;h.y0=a.focus.y;h.radius=beamRadius(b);
      }else if(h.prism==='fork' && p.index<2){
        h.x1=D.WIDTH*(.5+(p.index?1:-1)*(.39-.22*ramp(t,times.split,times.close)));
      }
    }
    if(t>=a.span)b.link=null;
  }
  function track(s,h,dt){
    if(!s.boss?.link || s.boss.dead || h.mount.dead)return false;
    if(!h.fired){
      h.warn-=dt;
      if(h.warn>1e-8)return true;
      h.launched=h.fired=true;
      if(h.prism==='lance'){
        A.signature('tridentLance');s.boss.shock=.23;
        T.effect(s,'wave',h.x0,h.y0,'#ff5073',110,.33);
      }else if(h.prism==='fork' && h.mount.index===3)A.overdrive(s.boss.def,'line');
    }
    h.life-=dt;
    return h.life>0;
  }
  return {pose,arrange,launch,sync,track,age,times,identity,beamRadius};
})(window.IronGame);
