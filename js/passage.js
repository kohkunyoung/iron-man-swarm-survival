'use strict';
// The US flight is one timeline. These five playable crossings share the
// 120 Hz combat tick. All targets and the renderer sample the same geometry.
window.IronGame.Passage=(function({Data:D,Tactics:T,Audio:A}) {
  const plans=[
    {id:'inlet',name:'Breakwater',seconds:8.4,goal:3,bonus:10,art:'usa_shores'},
    {id:'pursuit',name:'Vapor trail',seconds:8.8,goal:3,bonus:10,art:'usa_signal'},
    {id:'lights',name:'Searchlights',seconds:8.4,goal:3,bonus:12,art:'usa_cape'},
    {id:'orbit',name:'Starship',seconds:20.8,goal:4,bonus:18,art:'usa_starship'}
  ];
  const reentry={id:'reentry',name:'Reentry',seconds:10.4,goal:4,bonus:16,art:'usa_x37b'};
  const sat=x=>Math.max(0,Math.min(1,x));
  const ease=x=>sat(x)*sat(x)*(3-2*sat(x));
  const mix=(a,b,t)=>a+(b-a)*t;
  // Approximate local story time follows forward progress, not real-world
  // elapsed time. Crossing midnight happens during the launch-site defense.
  const timeline=[14*60+20,17*60+45,18*60+50,23*60+48];
  function localTime(s) {
    const i=s.encounter,f=s.passage;
    const at=s.phase==='wave'?s.clock:s.resumeWave??s.sector.duration;
    const u=sat(at/s.sector.duration);
    let value;
    if (i===3) {
      if (f && !s.space) value=mix(1445,1740,ease((f.age-3.65)/15.92));
      else if (s.space) {
        const q=s.space;
        const here=1740+40*sat(q.age/q.duration)+19*sat((q.time-q.duration)/44);
        value=s.phase==='reentry'?mix(here,1804,ease(f.age/f.seconds)):here;
      }
      else if (s.aloft) value=1804+27*sat((at-s.sector.midAt)/(s.sector.duration-s.sector.midAt));
      else value=mix(timeline[3],1445,sat(at/s.sector.midAt));
    } else {
      const q=f ? .75+.25*ease(f.age/f.seconds) : .75*u;
      value=mix(timeline[i],timeline[i+1],q);
    }
    const v=Math.floor(value+1e-6)%1440;
    return String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
  }
  function message(s) {
    const t=s.clock;
    if (s.space && t>=3.4) return t<8?'Break the relay links':t<16?'Evade the orbital tugs':'Intercept the CubeSats';
    if (t<3.4) return s.location;
    if (s.encounter===0) return s.midDefeated?'Reach the coast':'Trace the signal';
    if (s.encounter===1) return s.midDefeated?'Follow the fleet':'Cross the harbor';
    if (s.encounter===2) return s.raidIndex>1?'Find the launch site':
      s.estuary===1?'Jacksonville  ·  Signal lost':s.raidIndex?'Turn east toward Florida':
      s.midDefeated?'Track the relay':'Close on the Raptor';
    return s.aloft?'Intercept over the Atlantic':'Reach Starship';
  }
  const lanes=[
    [.26,.72,.47],[.59,.78,.28],[.77,.32,.63],[.43,.21,.67],[.69,.25,.54],[.3,.67,.21]
  ];
  // All route choices are made just once. A retry in the demo reproduces
  // its last trajectory, and rendering, pausing and resizing never draw RNG.
  function begin(s,next,plan=plans[s.encounter]) {
    const i=s.encounter,p=s.player,fall=s.falling;
    const variant=s.review?(s.sortie+i)%lanes.length:Math.floor(Math.random()*lanes.length);
    const path=lanes[variant];
    const f=s.passage={...plan,variant,path,age:0,next,count:0,events:[],lastX:p.x/D.WIDTH,
      lastY:p.y/D.HEIGHT,fromScroll:s.scroll,boost:0,shake:0};
    f.endScroll=0;
    s.phase='passage';s.clock=0;s.mission=0;
    s.shots=[];s.enemies=[];s.bullets=[];s.hazards=[];s.effects=[];s.skills=[];
    s.boss=s.course=s.falling=s.notice=s.ray=s.arrival=s.hitStop=s.lightLock=null;
    p.motion=p.lastSeen=s.mirror=null;
    s.ultimateTime=0;s.stasis=0;
    s.surfaceMarks=[];s.vapor=[];p.safe=Math.max(p.safe,.8);p.entry=0;
    if (plan===reentry) {
      s.phase='reentry';
      f.entry=p.y/D.HEIGHT;f.bank=0;
      f.wreck=fall && {x:fall.x/D.WIDTH,y:fall.y/D.HEIGHT,width:fall.width,bank:fall.bank,roll:fall.roll};
      f.bands=debrisField(variant);
    } else if (i===0) {
      f.gates=path.map((u,k)=>({u,at:1.48+1.72*k}));
    } else if (i===1) f.charge=0;
    else if (i===2) {
      f.spots=path.map((u,k)=>({at:1.35+k*1.83,side:(variant+k)%2?1:-1,u,lit:0}));
    } else {
      f.orbit=s.sortie%3===1?'usa_zone03':'usa_orbit';
      f.rocks=path.map((u,k)=>({at:8.38+k*1.56,u,dir:(variant+k)%2?1:-1}));
      f.lock=0;f.roll=0;
    }
    A.guidedBeam?.();
    if (plan===reentry) A.signature('reentry');
    else {
      A.setSector(s.map.sectors[Math.min(i+1,3)].title,'normal');
      A.signature(['breaker','tailwind','runway','liftReady'][i]);
    }
    window.IronGame.Stages?.primePassage(s);
    return f;
  }
  function gate(f,n) {
    const t=f.age-n.at;
    const span=Math.min(70,D.WIDTH*.148);
    return {x:n.u*D.WIDTH,y:(t/2.13-.07)*D.HEIGHT,r:span};
  }
  // Catch the two streams *behind* the aircraft. Their turns are a
  // delayed copy of its flight path, with no snap on a change of heading.
  function wake(f,y) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age;
    const cy=h*(.235+.91*(1-ease(t/1.66))-.48*ease((t-6.95)/1.42));
    const size=Math.min(140,w*.3)*(1.26-.39*ease(t/2.43)-.26*ease((t-6.87)/1.43));
    const line=[.5,...f.path,.5];
    function horizontal(lag) {
      const q=4*sat((t-lag*1.14-.77)/6.38), i=Math.min(3,Math.floor(q));
      return w*mix(line[i],line[i+1],ease(q-i));
    }
    const jet=horizontal(0),bank=.84*(jet-horizontal(.135))/w;
    const rear=cy+Math.cos(bank)*size*.302;
    // The first samples stay attached to the banked nozzles. Use this
    // same tapered corridor for the scoring test and the guide chevrons.
    const u=ease((y-rear)/(h*.17));
    const x=mix(jet-Math.sin(bank)*size*.302,horizontal((y-cy)/h),u);
    return {x,y:cy,jet,bank,size,rear,r:mix(size*.076,Math.min(63,w*.14),u)};
  }
  // Source, swept footprint and collision disc stay in one coordinate frame.
  function spot(f,n) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age-n.at,k=sat(t/2.32);
    const scan=(n.u+n.side*.31*Math.cos(Math.PI*k));
    return {ox:w*(n.side===1?.895:.105),oy:h*(.08+.36*t),t,
      x:w*(.1+.8*sat(scan)),y:h*(.04+.91*k),r:Math.min(85,w*(.14+.056*Math.sin(k*Math.PI)))};
  }
  function rock(f,n) {
    const dt=f.age-n.at;
    return {x:D.WIDTH*(n.u+n.dir*dt*.119),y:D.HEIGHT*(.605+dt*.54),
      angle:n.dir*(.53+dt*1.96),r:Math.min(D.WIDTH*.087,41)};
  }
  function ship(s) {
    const f=s.passage,t=f.age,w=D.WIDTH,h=D.HEIGHT;
    const zoom=ease((t-4.8)/2.74),burn=ease((t-4.04)/2.38),exit=ease((t-17.38)/2.86);
    const span=Math.min(w*1.82,h),size=span*(.295-.132*zoom-.055*exit);
    // Leave the launch tower vertically, then bank once it is behind us.
    const bank=ease((t-5.35)/1.02);
    const depart=f.exit?.dir??1;
    const x=mix(w/2,f.exit?(f.exit.x+exit*.36*depart)*w:s.player.x,bank);
    const y=h*(.287-.121*burn+.439*zoom-.91*exit);
    const angle=f.roll*.16*bank*(1-exit)+.55*exit*depart;
    const port={x:x+size*(.041*Math.cos(angle)-.015*Math.sin(angle)),
      y:y+size*(.041*Math.sin(angle)+.015*Math.cos(angle))};
    return {x,y,size,angle,port,zoom,burn,exit};
  }
  function satellite(f) {
    const w=D.WIDTH,h=D.HEIGHT,t=f.age;
    const left=f.variant%2?1:-1;
    return {x:w*(.5+left*(.245*Math.cos((t-13)*1.14))),y:h*(.214-.52*(1-ease((t-11.9)/1.81))-.6*ease((t-16.68)/1.7)),
      r:Math.min(w*.126,62),tilt:left*.065*Math.sin(t*1.45)};
  }
  // Sweep a rotating shard against the narrow hull. The tank below
  // the ship belongs to the player only until the separation clamps open.
  // Coordinates are in the ship's frame, with +Y towards the engines.
  function contact(f,z,d) {
    const w=D.WIDTH,h=D.HEIGHT;
    const dx=d.x-z.x,dy=d.y-z.y;
    const c=Math.cos(z.angle),sn=Math.sin(z.angle);
    const mx=(f.lastShip?.x??z.x/w)*w-z.x, my=(f.lastShip?.y??z.y/h)*h-z.y;
    const vx=mx*c+my*sn,vy=-mx*sn+my*c;
    // Three disks approximate the tumbling spar. Clip the swept segment
    // at the nose and tail, then find its closest approach to the axis.
    const r=d.r*.41+z.size*.054;
    const nose=-z.size*.422-r*.6, tail=z.size*(f.staging ? .403 : 1.75)+r*.6;
    const yaw=d.angle-z.angle;
    for (const offset of [-.67,0,.67]) {
      const x=dx*c+dy*sn-Math.sin(yaw)*d.r*offset;
      const y=-dx*sn+dy*c+Math.cos(yaw)*d.r*offset;
      let start=0,end=1;
      if (Math.abs(vy)>.0001) {
        const a=(y-nose)/vy,b=(y-tail)/vy;
        start=Math.max(0,Math.min(a,b));end=Math.min(1,Math.max(a,b));
      } else if (y<nose || y>tail) continue;
      if (start>end) continue;
      const u=Math.abs(vx)>.0001?T.clamp(x/vx,start,end):start;
      if (Math.abs(x-u*vx)<r) return true;
    }
    return false;
  }
  function result(f,ok,x,y) {
    if (ok) {
      f.count++;f.boost=1;
      A.signature('confirm');
    } else {
      f.shake=1;
      A.signature(f.id==='inlet'?'mine':f.id==='orbit'?'grazeHull':'staticDrop');
    }
    f.events.push({x:x/D.WIDTH,y:y/D.HEIGHT,t:f.age,ok});
  }
  function pay(s,f) {
    if (f.done!=null) return;
    f.done=f.age;
    if (!s.review) {
      const points=Math.round(f.bonus*f.count/f.goal);
      f.reward=Math.min(Math.max(D.SP_CAP-s.sp,0),points);
      s.sp+=f.reward;
      if (f.count===f.goal) A.signature('echoFound');
      s.traces.push({id:f.id,score:f.count,goal:f.goal,reward:f.reward});
    }
  }
  function cue(f,prev,t,name) {
    if (prev<t && f.age>=t) A.signature(name);
  }
  function starship(s,f,dt,prev) {
    const p=s.player,t=f.age,w=D.WIDTH,h=D.HEIGHT;
    let vessel=ship(s);
    if (t<3.18) {
      if(t>1.34 && t<2.8 && Math.hypot(p.x-vessel.port.x,p.y-vessel.port.y)<42 && !f.boarded) {
        f.boarded=t;A.signature('dock');
      }
      // The autopilot completes the last step if the player misses the port.
      if (f.boarded || t>2.66) {
        f.join??={x:p.x/w,y:p.y/h,at:t};
        const v=ease((t-f.join.at)/.49);
        p.x=mix(f.join.x*w,vessel.port.x,v);
        p.y=mix(f.join.y*h,vessel.port.y,v);
      }
    } else if (t<4.8) {
      p.x=w*.5;p.y=vessel.y;
    } else if (t<17.38) {
      p.y=vessel.y;p.x=T.clamp(p.x,Math.min(45,w*.1),w-Math.min(45,w*.1));
      const vx=(p.x/w-f.lastX)/dt;
      f.roll=mix(f.roll,Math.max(-1,Math.min(1,vx*1.5)),1-Math.exp(-10*dt));
    } else {
      // Ejection and atmospheric descent start at the moving hatch.
      f.exit??={x:p.x/w,portX:vessel.port.x/w,portY:vessel.port.y/h,dir:p.x<w*.5?-1:1};
      if (t<18.48) {
        const u=sat((t-17.38)/1.1), drift=Math.sin(Math.PI*u);
        p.x=(mix(f.exit.portX,.5,ease(u))-drift*f.exit.dir*.092)*w;
        p.y=(mix(f.exit.portY,.77,ease(u))-.042*drift)*h;
      }
    }
    vessel=ship(s);
    if (t>4.35 && t<11.1 && Math.floor(t/.28)!==Math.floor(prev/.28)) A.signature('thrust');
    if (t>=9.55 && !f.staging) f.staging={x:vessel.x/w,y:vessel.y/h,angle:vessel.angle};
    for (const at of [1.5,2.35,3.2]) cue(f,prev,at,'countdown');
    cue(f,prev,2.8,'clamp');cue(f,prev,3.85,'ignition');cue(f,prev,9.55,'stageSep');
    cue(f,prev,12.45,'acquire');cue(f,prev,17.38,'hatchOpen');cue(f,prev,18.95,'orbitReady');
    for(const n of f.rocks) {
      if(n.resolved) continue;
      const gap=t-n.at, debris=rock(f,n);
      if (gap<-.67) continue;
      const hit=contact(f,vessel,debris);
      const tail=vessel.y+vessel.size*(f.staging ? .48 : 1.81);
      if(hit || debris.y>tail+debris.r*1.14) {
        n.resolved=t;n.hit=hit;
        result(f,!hit,hit?debris.x:vessel.x,hit?debris.y:vessel.y);
      }
    }
    f.lastShip={x:vessel.x/w,y:vessel.y/h};
    if(t>=13.2 && t<16.96 && !f.linked) {
      const sat=satellite(f);
      f.lock=T.clamp(f.lock+dt*(Math.abs(vessel.x-sat.x)<sat.r?1:-.38),0,1);
      if(f.lock>=1) {
        f.linked=t;result(f,true,sat.x,sat.y);
      }
    }
    if(t>=16.96 && f.done==null) {
      if (!f.linked) A.signature('staticDrop');
      pay(s,f);
    }
  }
  // The centres fan out a little as density rises. At the crossing
  // altitude each fragment is on its original track, even after resize.
  function debrisField(variant) {
    const gaps=[[1,4,2,5],[3,1,4,2],[5,2,4,1],[1,3,5,2],[4,2,5,3],[2,5,1,4]];
    return gaps[variant].map((slot,k)=>{
      const gap=(slot+.5)/7,at=2.32+k*1.88,pieces=[];
      for (let i=0;i<7;i++) {
        if (i===slot || !k && i===slot+1) continue;
        const seed=variant*17+k*7+i;
        pieces.push({at:at+.125*Math.sin(seed*1.73),u:(i+.5)/7,
          curve:(i-slot)*.014+.049*Math.cos(seed*2),spin:(seed%2?1:-1)*(1.62+seed%5*.36),
          tile:seed%6,seed});
      }
      return {gap,at,pieces};
    });
  }
  function fragment(n,t) {
    const dt=t-n.at;
    const y=.69+dt*(.718+dt*.095);
    return {x:D.WIDTH*(n.u+n.curve*dt),y:D.HEIGHT*y,
      r:Math.min(D.WIDTH*.066,35)*(1+.12*dt),angle:n.seed+n.spin*dt};
  }
  function dive(s,f,dt,prev) {
    const p=s.player,w=D.WIDTH,h=D.HEIGHT,t=f.age;
    p.y=h*mix(f.entry,.69,ease(t/1.16));
    const dx=p.x-f.lastX*w;
    f.bank=mix(f.bank,T.clamp(dx/(dt*w),-1,1),1-Math.exp(-dt*11));
    for (const band of f.bands) {
      cue(f,prev,band.at-.86,'heatRush');
      if (band.resolved) continue;
      for (const n of band.pieces) {
        if (n.hit || t<n.at-.34 || prev>n.at+.32) continue;
        // Test relative movement, including a drag across the whole screen.
        const a=fragment(n,prev),b=fragment(n,t);
        const x=f.lastX*w-a.x,y=f.lastY*h-a.y;
        const vx=p.x-b.x-x,vy=p.y-b.y-y;
        const u=sat(-(x*vx+y*vy)/(vx*vx+vy*vy||1));
        if (Math.hypot(x+u*vx,y+u*vy)>b.r+D.CORE) continue;
        n.hit=t;
        if (!band.hit) result(f,false,b.x,b.y);
        band.hit=true;
      }
      if(t>=band.at+.37) {
        band.resolved=true;
        if(!band.hit) result(f,true,p.x,p.y);
      }
    }
    cue(f,prev,5.36,'cloudBreak');cue(f,prev,8.66,'cloudBreak');
    if(t>=8.87) pay(s,f);
  }
  // In review, demonstrate each objective until the first manual input.
  function guide(s,f,dt) {
    const p=s.player,w=D.WIDTH,h=D.HEIGHT,t=f.age;
    let x=w*.5,y=h*.75;
    if (f.id==='reentry') x=w*(f.bands.find(b=>!b.resolved)?.gap??.5);
    if (f.id==='inlet') x=w*(f.gates.find(n=>!n.resolved)?.u??.5);
    if (f.id==='pursuit') x=wake(f,y).x;
    if (f.id==='lights') {
      const n=f.spots.find(n=>!n.resolved);
      if (n) {const d=spot(f,n);x=w*(n.u<.5?.83:.17);y=h*.64;
        if(d.t<-.36) x=w/2;}
    }
    if (f.id==='orbit') {
      if (t<2.7) {const a=ship(s).port;x=a.x;y=a.y;}
      else if (t>12.65) x=satellite(f).x;
      else {
        const n=f.rocks.find(n=>!n.resolved);
        x=w*(n&&n.u<.5?.79:n?.u>=.5?.21:.5);
      }
    }
    const speed=dt*Math.max(w*.85,320);
    p.x+=T.clamp(x-p.x,-speed,speed);p.y+=T.clamp(y-p.y,-speed,speed);
  }
  function advance(s,dt,input) {
    const f=s.passage,p=s.player,w=D.WIDTH,h=D.HEIGHT,prev=f.age;
    const t=f.age=s.clock=Math.min(prev+dt,f.seconds);
    s.time+=dt;
    p.shield=Math.max(0,(p.shield||0)-dt);p.safe=Math.max(0,p.safe-dt);
    // Recover outstanding boss drops in a visible arc before changing
    // altitude. They still have to touch the pilot to apply.
    for (const item of s.items) {
      const gain=ease(t/1.16)*dt*14;
      item.x+=gain*(p.x-item.x);item.y+=gain*(p.y-item.y);
    }
    p.precision=!!input.precision;
    const mag=Math.hypot(input.x,input.y);
    if (mag>0) {
      const step=(input.precision?123:323)*dt/mag;
      T.move(s,input.x*step,input.y*step);
    }
    if (s.review && !f.manual) guide(s,f,dt);
    f.boost=Math.max(0,f.boost-3.5*dt);
    f.shake=Math.max(0,f.shake-3.2*dt);
    if(f.id==='inlet') {
      for (const n of f.gates) {
        const d=gate(f,n);
        // Sweep the whole input segment so a drag cannot skip a mine boom.
        if (d.y<p.y || n.resolved) continue;
        const dy=d.y-p.y, span=dy+f.lastY*h-(d.y-dt*h/2.13);
        const x=mix(p.x,f.lastX*w,sat(dy/Math.max(.001,span)));
        n.resolved=t; n.ok=Math.abs(x-d.x)<=d.r;
        result(f,n.ok,x,d.y);
      }
      if (t>7.24) pay(s,f);
    } else if (f.id==='pursuit') {
      const a=wake(f,p.y);
      const found=p.y>a.rear && Math.abs(p.x-a.x)<=a.r;
      f.onLine=t>=1.94 && t<7.29 && found;
      if(f.onLine) {
        f.charge=Math.min(3,f.charge+dt);
        if (f.charge>=f.count+1) result(f,true,p.x,p.y);
      }
      if (t>=7.29) pay(s,f);
    } else if(f.id==='lights') {
      for(const n of f.spots) {
        cue(f,prev,n.at,'lamp');
        const d=spot(f,n);
        if(n.resolved || d.t<0) continue;
        if(Math.hypot(p.x-d.x,p.y-d.y)<d.r) n.lit+=dt;
        if(n.lit>.084 || d.t>=2.32) {
          n.resolved=t;n.ok=n.lit<=.084;result(f,n.ok,p.x,p.y);
        }
      }
      if(t>=7.35) pay(s,f);
    } else if (f.id==='reentry') dive(s,f,dt,prev);
    else starship(s,f,dt,prev);
    f.lastX=p.x/w;f.lastY=p.y/h;
    return t>=f.seconds;
  }
  return {plans,reentry,fragment,begin,advance,gate,wake,spot,satellite,rock,ship,localTime,message};
})(window.IronGame);
