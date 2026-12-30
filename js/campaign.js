'use strict';
/* Single flight. Branch numbers index background and music transitions. */
window.IronGame.Campaign = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G, Abilities:Skills, Passage:Flight, Crisis}) {
  const stepTime=1/120;
  const Ops=window.IronGame.Operations;
  const heavy=window.IronGame.Onslaught.create({spawn,fire,fan,aim,signal,tankGun,chainGun,auxiliary,furyLaunch,deckRun,chinPass,flankPass,payload,burst,fordShot,sortie});
  const wings=window.IronGame.Formations.create({spawn,fire,aim,fan});
  const O=window.IronGame.Orbital;
  const orbital=O.create({spawn,fire,fan,aim});
  const field=Ops.create({spawn,fire,fan,aim,payload,nextAttack,submerge});
  // 미국 전장은 지형별로 편대와 보급 간격을 따로 잡는다.
  const sectors=[
    [[0,'column'],[1.2,'supply','P'],[2.6,'column'],[4.4,'heavy'],[5.8,'strafe'],[6.9,'hazard'],[8.5,'column'],
      [10.2,'strafe'],[11.6,'heavy'],[13.1,'column'],[14.6,'hazard'],[16.5,'strafe'],[18.8,'column'],
      [22.4,'column'],[23.8,'supply','P'],[25.2,'heavy'],[26.5,'strafe'],[27.9,'hazard'],[29.4,'column'],
      [31.1,'strafe'],[32.6,'column'],[34.3,'heavy'],[35.8,'hazard'],[37.4,'strafe'],[39.5,'column'],[40.8,'strafe']],
    [[0,'screen'],[1.2,'supply','P'],[2.6,'ships'],[4.2,'subs'],[5,'heavy'],[6.9,'hazard'],[8.3,'screen'],
      [10.5,'sweep'],[12.2,'subs'],[14.3,'hazard'],[15.5,'heavy'],[17.6,'ships'],
      [21.4,'subs'],[22.5,'supply','P'],[23.7,'ships'],[25.3,'screen'],[27,'heavy'],[28.5,'hazard'],
      [30.1,'subs'],[31.3,'airWing'],[33.2,'ships'],[34.7,'hazard'],[36.5,'subs'],[38,'heavy'],[39.8,'ships']],
    [[0,'sweep'],[1.3,'supply','P'],[2.6,'drones'],[4.2,'heavy'],[5.4,'sweep'],[6.9,'hazard'],[7.6,'drones'],
      [9,'sweep'],[10.8,'heavy'],[12,'drones'],[13.3,'hazard'],[15.2,'sweep'],[16.9,'drones'],
      [20.4,'sweep','nighthawk'],[22,'supply','P'],[23.2,'drones'],[24.9,'hazard'],[26.1,'heavy'],[27.4,'sweep'],
      [29,'drones'],[30.9,'sweep','nighthawk'],[32.6,'hazard'],[34.2,'heavy'],[35.7,'drones'],[37.1,'sweep']],
    [[0,'drones'],[1,'supply','P'],[2.5,'sweep'],[3.4,'heavy'],[4.1,'hazard'],[5.2,'drones'],[6.7,'sweep'],
      [8.6,'drones'],[10.3,'heavy'],[11.7,'hazard'],[13.1,'sweep'],[15.2,'drones'],
      [18.9,'drones'],[20.4,'supply','P'],[21.8,'heavy'],[23.1,'sweep'],[24.6,'hazard'],[26,'drones'],
      [27.7,'sweep'],[29.2,'heavy'],[30.4,'drones'],[31.9,'hazard'],[33.5,'sweep'],[34.9,'drones']]
  ];
  // Roll once per event / formation, never per frame. Attack lanes are fixed
  // after the aircraft show up; a new wave cannot retarget a plane in flight.
  function vary(center,range) { return center+(Math.random()*2-1)*range; }
  function flankSign() { return Math.random()<.5?-1:1; }
  // Keep a single ordinary formation per half, plus the scripted F-117
  // escorts and carrier wings. Pick once so pause and frame rate don't
  // influence which flights split up.
  function disperse(s) {
    const flights=s.plan.filter(p=>['strafe','sweep','drones'].includes(p.kind) && !p.role);
    for (const after of [false,true]) {
      const half=flights.filter(p=>(p.at>=s.sector.midAt)===after);
      if (half.length<2) continue;
      const retained=s.review?Math.floor(half.length/2):1+Math.floor(Math.random()*(half.length-1));
      half.forEach((p,i)=>{p.dispersed=i!==retained;});
    }
  }
  // Fraction of the flight spent reaching each lateral waypoint. Mirror
  // the path at entry; neither the pilot nor the RNG steers it afterwards.
  const tracks={
    cross: [[0,.07],[.65,.91],[1,.81]],
    hook:  [[0,.19],[.48,.78],[.86,.14],[1,.09]],
    weave: [[0,.31],[.29,.68],[.62,.2],[1,.77]],
    feint: [[0,.41],[.25,.17],[.44,.17],[.91,.89],[1,.86]],
    drift: [[0,.09],[.32,.48],[.73,.54],[1,.28]],
    cut:   [[0,.26],[.39,.34],[.64,.83],[1,.69]]
  };
  const routes=Object.keys(tracks);
  function pathX(path,u) {
    const points=tracks[path.route];
    let i=1;
    while (i<points.length-1 && u>points[i][0]) i++;
    const [a,x]=points[i-1], [b,y]=points[i];
    const k=T.clamp((u-a)/(b-a),0,1);
    const lane=x+(y-x)*k*k*(3-2*k);
    return .5+path.side*((lane-.5)*path.span+path.offset);
  }
  function airModel(kind,sector,offset,lead) {
    if (kind==='strafe') return 'a10';
    if (kind==='drones') return 'valkyrie';
    const wingman=(Math.abs(offset)%2===0)===(lead>0);
    return sector===1?(wingman?'hornet':'f35c'):(wingman?'raptor':'f16');
  }
  function independent(s,event,formation) {
    // The shared counter is for supply drops only. Delay each entry above
    // the top edge, with a full firing window before the next boss cut.
    const pool=routes.slice(), count=formation.count;
    const lead=s.review?1:flankSign(),side=s.review?1:flankSign();
    const end=Math.min(event.at<s.sector.midAt?s.sector.midAt:s.waveLength,
      s.sector.raids?.find(r=>r.at>event.at)?.at??Infinity);
    const gap=T.clamp((end-event.at-1.36)/(count-1),0,.38);
    let delay=0;
    for (let i=0;i<count;i++) {
      const offset=i-(count-1)/2;
      const model=airModel(event.kind,s.encounter,offset,lead);
      const index=s.review?(event.i+s.encounter+i)%pool.length:Math.floor(Math.random()*pool.length);
      const path={route:pool.splice(index,1)[0],side:i%2?-side:side,
        span:s.review?1:vary(.93,.07),offset:s.review?0:vary(0,.028)};
      const speed=(model==='a10'?148:176)*(s.review ? .94+.04*(i%4) : vary(1,.13));
      const fire=delay+(s.review ? .97+.07*(i%3) : vary(1.05,.16));
      spawn(s,'fighter',D.WIDTH*pathX(path,0),-38-delay*speed,
        {formation,model,offset,path,delay,speed,fire,bank:0});
      delay+=gap*(s.review ? .91 : vary(.84,.15));
    }
  }
  function flyPath(e,dt) {
    // Integrate only the lateral delta so stun and displacement remain intact.
    const rate=e.speed/(D.HEIGHT+38),u=(e.age-e.delay)*rate;
    const dx=(pathX(e.path,u)-pathX(e.path,u-dt*rate))*D.WIDTH;
    e.x=T.clamp(e.x+dx,23,D.WIDTH-23);
    e.y+=dt*e.speed;
    const bank=T.clamp(-Math.atan2(dx,dt*e.speed),-.93,.93);
    e.bank+=(bank-e.bank)*Math.min(1,dt*11);
  }
  function airWing(s) {
    const W=D.WIDTH,side=flankSign();
    // A single reinforcement flight rolls one of three approaches.
    const route=s.review?0:Math.floor(Math.random()*3);
    const formation={count:5,kills:0,prize:'SP',route};
    const speed=vary(244,17),gap=W*vary(.157,.011);
    const lead=flankSign(),fireAt=vary(.99,.1);
    for (let offset=-2;offset<=2;offset++) {
      // Staggered echelon, outer pair banking in, or a V opening outward.
      const delay=route===0?2+offset*side:route===1?2-Math.abs(offset):Math.abs(offset);
      const sweep=route===0?side:offset*(route===1?-.5:.5);
      const lane=W/2+offset*gap;
      const model=(Math.abs(offset)%2===0)===(lead>0)?'f35c':'deck';
      spawn(s,'fighter',lane,-40-delay*33,{model,formation,wing:true,offset,
        sweep,speed,fire:fireAt+delay*.15,hp:48*s.difficulty.hp,side,
        role:offset===-2?'fast':offset===2?'diver':null});
    }
    A.playEnemyLockOn();
  }
  function flotilla(s,kind) {
    // Leave room for the piers. Outside the breakwater the screen can
    // spread out and the submerged pair can converge on the center lane.
    const W=D.WIDTH, open=s.clock>=10, side=flankSign();
    const subs=kind==='subs', convoy=kind==='ships';
    const models=subs?['attackSub','attackSub']:convoy?['frigate','burke','frigate']:['burke','frigate'];
    const formation={count:models.length,kills:0,prize:s.groups++%2?'SP':'P'};
    const center=W*vary(.5,open?.045:.018);
    const gap=W*(open?(subs?.35:convoy?.27:.19):subs?.17:convoy?.145:.12);
    models.forEach((model,i)=>{
      const flank=side*Math.sign(i-(models.length-1)/2);
      const lag=convoy?(flank?64:0):i*52;
      const drift=subs?-flank*(open?29:11):model==='frigate'?flank*(open?17:6):0;
      spawn(s,'gunboat',center+flank*gap,-42-lag,{
        formation,model,drift,side:flank,fire:1.18+lag/108+vary(0,.09)
      });
    });
  }
  function deployUSA(s,event) {
    const {kind,role}=event;
    const W=D.WIDTH, mid=W/2, sector=s.encounter;
    const gap=Math.min(74,W*vary(.127,.012));
    if (kind==='hazard') { launchHazard(s,role); return; }
    if (kind==='ships' || kind==='screen' || kind==='subs') return flotilla(s,kind);
    if (sector===1 && kind==='supply') {
      spawn(s,'gunboat',mid,-42,{model:'tender',cargo:role,fire:Infinity});
      return;
    }
    if (kind==='supply' || kind==='heavy') {
      const cargo=role || 'SP';
      const model=kind==='supply'?'cargo':['bradley','burke','valkyrie','valkyrie'][sector];
      spawn(s,kind,vary(mid,gap*.52),-36,{model,cargo,side:flankSign(),ground:kind==='heavy' && sector<2});
      return;
    }
    if (kind==='airWing') return airWing(s);
    const group=s.groups++;
    const ground=kind==='column';
    const count=ground || kind==='strafe' || sector===1 ? 3 : 5;
    const formation={count,kills:0,prize:group%2?'SP':'P'};
    if (event.dispersed) return independent(s,event,formation);
    const side=flankSign(),lead=flankSign();
    const stride=vary(42,7),stagger=Math.random()<.45;
    const center=vary(mid,gap*.49), tempo=vary(1,.12);
    for (let n=0;n<count;n++) {
      const offset=n-(count-1)/2;
      let model;
      if (kind==='column') model=!offset?'bradley':offset===lead?'m113':'stryker';
      else model=airModel(kind,sector,offset,lead);
      // Two strike aircraft fly inside the five-ship formation. Keep its
      // normal escort, spawn count and supply award on both sides of the duel.
      if (role==='nighthawk' && Math.abs(offset)===1) {
        spawn(s,'fighter',center+offset*gap*1.24,-55-(offset===lead?0:42),{
          formation,model:'f117',offset,side,tempo,r:17,hp:68*s.difficulty.hp,
          fire:offset===lead?1.10:1.54});
        continue;
      }
      const x=center+offset*gap*(count===3?1.35:1);
      const lag=stagger?(count-1)/2+offset*side:Math.abs(offset);
      spawn(s,ground?'turret':'fighter',x,-38-lag*stride,
        {formation,model,offset,side,tempo,fire:1.14*tempo+lag*.25});
    }
  }
  // Keep the path tangent independent from the firing pose. Lead into the
  // shot, hold the captured bearing through the flash, then resume banking.
  function lineUp(s,e) {
    if (e.ground || e.kind==='supply' || e.model==='f117') return;
    const bank=e.bank||0, since=e.age-(e.muzzle?.at??-1);
    const locked=since<.38;
    const t=T.clamp(locked?(.38-since)/.28:1-e.fire/.39,0,1);
    const lock=T.sight(s),dy=lock.y-e.y;
    const target=locked?e.muzzle.heading:Math.atan2(e.x-lock.x,T.lost(s)?dy:Math.max(1,dy));
    const delta=target-bank;
    e.heading=bank+Math.atan2(Math.sin(delta),Math.cos(delta))*t*t*(3-2*t);
  }
  function pairedShot(s,e,v) {
    const a=aim(s,unitMuzzle(e));
    fire(s,e,a,v);
    fire(s,e,a+((e.serial%2)?-.16:.16),v);
  }
  function unitUSA(s,e,dt) {
    if (e.battery) {
      if (e.age<.65) e.y+=dt*220;
      else if (e.age>1.34) e.y+=dt*(e.ground?120:288);
      return;
    }
    if (e.path) flyPath(e,dt);
    else if (e.model==='f117') {
      // Shallow inward bank, level bomb run, then peel away to the flanks.
      const turn=T.clamp((e.age-2.17)/.96,0,1);
      const vx=e.offset*(turn*116-30*Math.max(0,1-e.age));
      const speed=142*e.tempo+turn*101;
      e.x=T.clamp(e.x+dt*vx,28,D.WIDTH-28);
      e.y+=dt*speed;
      e.bank=-Math.atan2(vx,speed);
    } else if (e.wing) {
      // Integrate forward so pull, knockback and stun keep their displacement.
      const turn=e.formation.route===0?2.35:1.48;
      const vx=e.sweep*Math.min(52,D.WIDTH*.11)*turn*Math.cos(e.age*turn);
      e.x=T.clamp(e.x+dt*vx,20,D.WIDTH-20);
      e.y+=dt*e.speed;
      e.bank=-Math.atan2(vx,e.speed);
    } else if (e.ground) {
      if (e.drift) {
        const vx=e.drift*Math.cos(e.age*.86);
        const extra=e.model==='frigate'?42:17;
        e.x=T.clamp(e.x+vx*dt,21,D.WIDTH-21);
        e.y+=extra*dt;
        e.bank=-Math.atan2(vx,s.map.speed+extra);
      }
      if (e.model==='stryker') e.y+=dt*38;
      if (e.model==='m113') e.y+=dt*21;
      if (e.model==='bradley' && e.age>1.14 && e.age<2.55) e.y-=s.map.speed*dt;
    } else if (e.kind==='supply') {
      e.y+=dt*122;
      e.x+=dt*e.side*82*Math.cos(e.age*1.6);
    } else if (e.launched) {
      const vx=-e.side*e.sweep*Math.sin(e.age*e.turn);
      e.y+=dt*e.speed;
      e.x+=dt*vx;
      e.bank=-Math.atan2(vx,e.speed);
    } else {
      const tempo=e.tempo || 1;
      const speed=e.kind==='heavy'?92:e.model==='a10'?148:176;
      const vx=e.side*86*Math.cos(e.age*1.93*tempo);
      e.y+=dt*speed*tempo;
      e.x=T.clamp(e.x+dt*vx,19,D.WIDTH-19);
      e.bank=-.58*Math.atan2(vx,speed);
    }
    e.fire-=dt;
    lineUp(s,e);
    if (e.model==='blue_angel' && !s.reduced) smokeTrail(e);
    if (e.fire>0 || e.y<0 || (!s.review && !T.lost(s) && e.y>T.sight(s).y-65) || e.kind==='supply') return;
    e.fire=e.formation || e.launched ? 10 : 1.46*s.tempo.pause;
    const v=252+s.threat*12;
    const lock=aim(s,unitMuzzle(e));
    switch (e.model) {
      case 'blue_angel':
        fire(s,e,lock,v+58,'cross');
        break;
      case 'deck':
        fire(s,e,lock,v*.88);
        break;
      case 'f35c': {
        const a=lock;
        fire(s,e,a,v);
        if (!e.wing) fire(s,e,a,v+74);
        break;
      }
      case 'm113': {
        const gun=unitMuzzle(e);
        T.effect(s,'muzzle',gun.x,gun.y,'#ffcc46',15,.12,{angle:aim(s,e)});
        for (const speed of [v*.84,v*1.07]) fire(s,gun,aim(s,e),speed);
        break;
      }
      case 'a10': {
        for (let i=0;i<3;i++) fire(s,e,lock,v+46*i,'cross');
        break;
      }
      case 'f117': {
        const bomb=payload(s,'glide',e,.54,e.offset*10,8);
        bomb.radius=35;bomb.arc=0;bomb.flight=.87;
        A.playEnemyLockOn();
        break;
      }
      case 'f16': pairedShot(s,e,v); break;
      case 'stryker':
        for (const side of [-1,1]) {
          const gun=unitMuzzle(e,side);
          fire(s,gun,Math.PI/2,v+52);
          T.effect(s,'muzzle',gun.x,gun.y,'#ffd55d',14,.12,{angle:Math.PI/2});
        }
        break;
      case 'raptor': fire(s,e,lock,v+145); break;
      case 'hornet':
        for (let i=0;i<3;i++) fire(s,e,lock,v+55*i,'cross');
        break;
      case 'attackSub': {
        // Bracket the last sighting. Both boats have to survive the warning
        // to launch, and each torpedo is independent once clear of the bow.
        const torpedo=payload(s,'torpedo',e,.59,e.side*17,unitMuzzle(e).y-e.y);
        torpedo.radius=26;
        break;
      }
      case 'frigate': {
        const bow=unitMuzzle(e);
        T.effect(s,'muzzle',bow.x,bow.y,'#ffcc46',17,.14,{angle:aim(s,bow)});
        for (const speed of [v*.82,v]) fire(s,bow,aim(s,bow),speed);
        break;
      }
      case 'burke': {
        const bow=unitMuzzle(e);
        T.effect(s,'muzzle',bow.x,bow.y,'#ffcc46',21,.14,{angle:aim(s,bow)});
        fan(s,bow,3,v*.72,.28,aim(s,bow));
        break;
      }
      case 'bradley': fan(s,e,3,v,.24,aim(s,e)); break;
      default: fan(s,e,3,v*.88,.26,lock,'cross');
    }
  }

  const circuits=[
    ['Kyushu Range','Sasebo Roads','Kuril Approach'],
    ['Aso Caldera','Omura Bay','North Pacific'],
    ['Kyushu Airfield','Nagasaki Bay','Coastal Airspace']
  ];
  function usRoute(sortie,index,sector,rain=false,aloft=false) {
    const route=sortie%3;
    const chart=index===3?(aloft?(route===0?'usa_sky':'usa_dawn'):'usa_cape'):
      route?'usa_zone'+(route-1)+index:sector.art;
    const location=index===3?(aloft?'Atlantic Sunrise':'Cape Canaveral'):circuits[route][index];
    const weather=index===3?(aloft?'Dawn':rain?'Rain':'Night'):
      rain?'Rain':index===2?'Dusk':index===1?(sortie%4===2?'Rain':'Dusk'):
      ['Day','Rain','Snow','Haze'][sortie%4];
    const night=Number(index===3 && !aloft);
    const forecast=night && rain?'Rain at night':weather;
    return {chart,location,weather,forecast,night,aloft};
  }
  // Daylight is tied to actual route progress. Freezing the game or taking
  // a long time over a duel cannot accidentally turn the lights back on.
  function sunlight(s,at) {
    if (s.encounter!==2) return;
    const v=T.clamp((at-7.4)/12.2,0,1);
    s.night=v*v*(3-2*v);
    // Clouds clear after the reconnaissance pass. All three paths converge
    // over the same estuary before the stealth bomber cuts the lights.
    const east=T.clamp((at-20.48)/4.36,0,1);
    s.estuary=east*east*(3-2*east);
    s.location=s.estuary===1?'Jacksonville':at>=19?'Eastern Seaboard':
      at>=14?'Yukon':at>=8?'Alaska':circuits[s.sortie%3][2];
    if (s.night===1) {
      s.weather=s.rain?'Rain':'Night';
      s.forecast=s.rain?'Rain at night':'Night';
    }
  }
  function cross(s) {
    const i=Math.min(s.encounter+1,3);
    const next=usRoute(s.sortie,i,s.map.sectors[i],s.rain,s.encounter===3);
    return Flight.begin(s,next);
  }
  function finishCrossing(s) {
    const f=s.passage;
    s.passage=null;
    if (f.id==='reentry') {
      Object.assign(s,f.next);
      s.space=null;s.phase='wave';s.clock=s.sector.midAt;
      if(!s.review) s.boundary=5;
      s.waveSeed=s.sector.boss;s.scroll=0;s.fire=.1;s.player.safe=1.1;
      s.effects=[];s.notice=null;
    } else if (s.encounter===3) {
      startSpace(s,f);
    } else {
      split(s);
      s.encounter++;
      s.scroll=f.endScroll;
      wave(s);
    }
    s.player.safe=Math.max(s.player.safe,.85);
  }
  // Keep the Cape flight plan parked at Fury's last wave. Orbital traffic
  // has a separate clock and never consumes an event on the return leg.
  function startSpace(s,f,duel=false) {
    const next=f?.next || usRoute(s.sortie,3,s.sector,s.rain,true);
    s.space=O.begin(s,next,f,duel);
    s.chart='usa_terminator';s.location='Low Earth Orbit';s.weather=s.forecast='Space';s.night=0;
    s.phase='wave';s.clock=0;s.midDefeated=true;s.resumeWave=null;s.fire=.1;
    s.waveSeed=s.sector.orbital;s.scroll=0;s.mission=0;
    s.player.entry=0;s.player.safe=1.35;
    A.setBgmIntensity('normal');
    if (duel) meetOrbiter(s);
  }
  function meetOrbiter(s) {
    T.clear(s);s.enemies=[];s.shots=[];s.notice=s.ray=null;s.effects=[];
    s.clock=0;
    A.setBgmIntensity('intense',true);
    if (s.cutIns) {
      s.phase='approach';
      s.arrival={duration:D.BOSSES[s.waveSeed].intro};
      s.player.safe=s.arrival.duration+.85;
      A.approach(s.waveSeed,0,s.pace);
    } else {
      s.player.safe=1.35;
      const b=spawnBoss(s);
      locate(b);
      A.playWarning();
    }
  }
  function reenter(s) {
    Flight.begin(s,s.space.next,Flight.reentry);
    A.setBgmIntensity('normal');
  }
  // Side objectives share the wave clock and use the original touch input.
  // Choose a route once. No random calls in the simulation tick or renderer.
  const slaloms=[[.27,.58,.37],[.73,.41,.69],[.5,.24,.65],[.32,.71,.5],[.56,.76,.39],[.71,.34,.57]];
  function makeCourse(s) {
    if (s.map.code!=='USA' || s.encounter>1) return null;
    const sea=s.encounter===1;
    const pattern=s.review?s.sortie%6:Math.floor(Math.random()*6);
    const spread=(s.sortie+pattern)%3;
    const first=sea?6.4+spread*.32:s.sector.midAt+2.63+spread*.71;
    const lanes=sea?[.25+.13*spread,.75-.13*(spread===2?0:1)]:slaloms[pattern];
    if (sea && pattern%2) lanes.reverse();
    const nodes=lanes.map((u,i)=>({
      u,at:first+i*(sea?2.82:1.76+.075*spread),y:-68,age:-1,lock:0,
      r:sea?Math.min(54,D.WIDTH*.132):Math.min(62,D.WIDTH*.144),index:i
    }));
    return {sea,nodes,first,active:false,count:0,lastY:s.player.y};
  }
  function courseStep(s,dt) {
    const c=s.course;
    if (!c || s.phase!=='wave' || s.clock<c.first) return;
    const p=s.player,W=D.WIDTH,H=D.HEIGHT,valid=!T.returning(s) && !T.lost(s) && !p.entry;
    if (!c.active) {
      c.active=true;c.lastY=p.y;
      A.signature(c.sea?'sonarStart':'course');
    }
    const speed=c.sea?H*.165:s.map.speed;
    for (const gate of c.nodes) {
      const t=s.clock-gate.at;
      if (t<0) continue;
      const y=t*speed-52;
      gate.x=gate.u*W;gate.y=y;gate.age=t;
      if (gate.result) continue;
      const offset=Math.abs(p.x-gate.x);
      if (c.sea) {
        // Two acoustic contacts. Stay on the illuminated bearing through
        // part of the return ping, wherever you are on the vertical axis.
        if (t>=1.61 && !gate.ping) {gate.ping=true;A.signature('ping');}
        if (t<2.11) continue;
        if (t<3.66) {
          gate.lock=T.clamp(gate.lock+dt*(valid && offset<=gate.r?1:-1.12)/.38,0,1);
          if (gate.lock<1) continue;
        }
        gate.result=gate.lock===1?'found':'missed';
      } else {
        // Only the first crossing of the marker counts, even on a long
        // touch jump. Its width is the opening between the two lamps.
        if (y<p.y) continue;
        const rise=y-p.y,span=c.lastY-p.y+speed*dt;
        const x=p.x+((c.lastX??p.x)-p.x)*T.clamp(rise/Math.max(.01,span),0,1);
        gate.result=valid && Math.abs(x-gate.x)<=gate.r?'found':'missed';
      }
      gate.atResult=s.clock;
      if (gate.result!=='found') continue;
      c.count++;
      const point=c.sea?gate:p;
      T.effect(s,'spark',point.x,point.y,'#9fffe9',38,.24);
      A.signature(c.sea?'echoFound':'gate');
      if (c.count===c.nodes.length) {
        c.complete=s.clock;
        if (!s.review) {
          c.reward=Math.min(D.SP_CAP-s.sp,c.sea?12:10);
          s.sp+=c.reward;
        }
      }
    }
    c.lastX=p.x;c.lastY=p.y;
    if (s.clock>c.nodes.at(-1).at+Math.max(5,(H+105)/speed)) s.course=null;
  }

  function wave(s) {
    s.space=null;
    s.vapor=[];s.surfaceMarks=[];s.player.motion=s.player.lastSeen=s.lightLock=null;
    s.phase='wave'; s.clock=0; s.next=0;s.stasis=0;s.strike=null;
    s.boss=null; s.hazards=[]; s.arrival=null;
    s.waveSeed=s.map.bosses[s.encounter];
    s.index=D.BOSSES[s.waveSeed].index;
    s.sector=s.map.sectors[s.encounter];
    if (s.map.code==='USA') {
      Object.assign(s,usRoute(s.sortie,s.encounter,s.sector,s.rain));
      s.tempo=D.US_TEMPO[s.encounter];
      if(!s.review) s.boundary=1+s.encounter;
    }
    window.IronGame.Stages?.prepare(s.map,s.sector,s.suit.id,s.chart);
    s.midDefeated=false;s.raidIndex=0;s.resumeWave=null;s.ray=null;s.estuary=0;
    s.waveLength=s.sector.duration;s.issued=new Set();
    // Roll one possible extra of each kind before any kills. Threat stars
    // adjust that chance without changing which mobs fly or how they aim.
    const chance=s.map.code==='USA'?Math.min(1,s.difficulty.supply+.18):s.difficulty.supply+(5-s.map.stars)*.045;
    s.reserve={};
    if (!s.review) for (const id of ['P','SP']) {
      const roll=Math.random();
      if (roll<chance) s.reserve[id]=Number(roll>=chance*.5);
    }
    if (s.sector.art==='usa_harbor') s.harborStart=s.scroll;
    s.mission=s.map.code==='USA'?0:1.65;s.enemies=[];s.groups=0;s.routeOrder=null;s.supportIndex=0;s.groundIndex=0;
    const schedule=(s.map.code==='USA'?sectors:Ops.schedules)[s.encounter];
    s.plan=schedule.map(([at,kind,role],i)=>{
      const fixed=s.review || at===0 || kind==='hazard' || kind==='supply';
      return {at:fixed?at:at+vary(0,.16),kind,role,i};
    }).sort((a,b)=>a.at-b.at);
    if (s.map.code==='USA') disperse(s);
    s.course=makeCourse(s);
    A.setSector(s.sector.title,'normal');
  }
  function stage(s,chapterIndex) {
    s.chapter=chapterIndex;
    s.map=D.CHAPTERS[chapterIndex];
    s.threat=s.map.stars-1;
    s.encounter=0; s.falling=null;
    s.stage={spawned:0,kills:0,misses:0};
    s.scroll=0; s.mission=1.85; s.summary=null;
    s.shots=[]; s.items=[]; s.enemies=[]; s.bullets=[]; s.hazards=[];
    s.effects=[]; s.notice=null;
    s.speed=s.difficulty.speed*(.78+.07*s.map.stars);
    if (s.review) jump(s,s.reviewStart);
    else wave(s);
  }
  function airframe(save,review=false,pace=D.REVIEW_DEFAULT) {
    const id=save.selectedSuit;
    const chapter=Number.isInteger(save.selectedStage) && D.CHAPTERS[save.selectedStage] ? save.selectedStage : D.DEFAULT_STAGE;
    const s={
      sortie:Math.abs(Math.trunc(save.sortie||0))%12,rain:save.rain===true,
      mode:'playing',suit:D.SUITS[id],difficulty:D.DIFFICULTIES[save.difficulty],
      review,pace:review?(D.REVIEW_SPEEDS.includes(pace)?pace:D.REVIEW_DEFAULT):(D.SPEEDS.includes(save.pace)?save.pace:1),cutIns:review || save.cutIns,reduced:save.reducedEffects,opacity:save.opacity/100,
      player:{x:D.WIDTH/2,y:D.HEIGHT-118,safe:1.5,entry:0,precision:false},
      time:0,lag:0,victory:false,power:1,lives:3,sp:0,passage:null,traces:[],
      critSeed:review?0:Math.floor(Math.random()*4294967296),criticals:0,
      elapsed:0,counted:0,kills:0,misses:0,parts:0,grazes:0,hazardCount:0,
      dropIndex:0,formations:0,ultimateTime:0,ultimateTick:0,ultimateShots:0,
      uses:0,skills:[],hazards:[],
      fire:0,volley:0,defeated:[],settlements:0,continues:0
    };
    s.chapter=chapter;
    return s;
  }
  function start(save,{review=false,encounter=0,part=0,pace=D.REVIEW_DEFAULT,stageOnly=false,resume=0}={}) {
    const s=airframe(save,review,pace),chapter=s.chapter;
    if (!review && D.CHAPTERS[chapter].code==='USA') {
      s.splits=[];
      s.bestChain=0;
      s.midKills=0;
    }
    if (review) {
      s.reviewed=[];s.stageOnly=stageOnly;
      const route=reviewRoute(D.CHAPTERS[chapter]);
      const offset=route.findIndex(stop=>stop.branch===encounter && stop.part===part);
      s.reviewStart=offset<0?Math.max(0,route.findIndex(stop=>stop.branch===encounter)):offset;
    }
    if (D.CHAPTERS[chapter].code==='USA') s.story=Crisis.begin();
    stage(s,chapter);
    if (s.story && !review && resume) {
      const P=window.IronGame.Progression;
      const point=P.history(save).points[resume];
      if (point) {
        P.restore(s,point);
        wave(s);
        if(resume===4) {
          // Post-reentry. Skip the pad, Starship and orbital schedule.
          Object.assign(s,usRoute(s.sortie,3,s.sector,s.rain,true));
          s.midDefeated=true;s.clock=s.sector.midAt;s.mission=0;
          s.next=s.plan.filter(q=>q.at<=s.clock).length;
          s.groups=s.plan.slice(0,s.next).filter(e=>e.kind==='formation').length;
          s.groundIndex=s.plan.slice(0,s.next).filter(e=>e.kind==='ground').length;
          s.supportIndex=s.plan.slice(0,s.next).filter(e=>e.kind==='heavy').length;
          s.boundary=5;
          window.IronGame.Stages?.prepare(s.map,s.sector,s.suit.id,s.chart);
        }
        s.player.safe=2;
      }
    }
    return s;
  }

  // A single ordered route drives the two menus, the HUD and seeking.
  // Part IDs 0..3 remain stable for callers that start a particular stage.
  const reviewRoutes=new WeakMap();
  function reviewRoute(map) {
    if (!reviewRoutes.has(map)) reviewRoutes.set(map,map.sectors.flatMap((v,branch)=>{
      const a=[{part:0,at:0},{part:1,at:v.midAt,id:v.midboss},{part:2,at:v.midAt},
        {part:3,at:v.duration,id:v.boss}];
      v.raids?.forEach((r,i)=>a.push({part:4+i,...r}));
      if (map.code==='USA') {
        const beforeWave=branch===3;
        // Stable tie breaks. The Starship comes between Fury and the return.
        a.push({part:7,at:beforeWave?v.midAt:v.duration,flight:Flight.plans[branch]});
        if (beforeWave) {
          a.push({part:8,at:v.midAt},{part:9,at:v.midAt,id:v.orbital},
            {part:10,at:v.midAt,flight:Flight.reentry});
          a.find(p=>p.part===2).after=true;
        }
      }
      if (v.encore) a.push({part:6,at:v.duration,id:v.encore});
      return a.sort((x,y)=>x.at-y.at || Number(!!x.after)-Number(!!y.after)).map(t=>({branch,...t}));
    }));
    return reviewRoutes.get(map);
  }
  function stops(s) {
    return reviewRoute(s.map).length;
  }
  function section(s) {
    const route=reviewRoute(s.map);
    if (s.passage) return route.findIndex(t=>t.flight?.id===s.passage.id);
    if (s.space) return route.findIndex(t=>t.part===(s.phase==='wave'?8:9));
    if (s.phase==='wave') {
      // Once an intercept ends, Next should advance instead of looping back.
      const last=s.sector.raids?.[s.raidIndex-1];
      const id=last && (!s.midDefeated || last.at>s.sector.midAt)?last.id:null;
      return route.findIndex(t=>t.branch===s.encounter && (id?t.id===id:t.part===(s.midDefeated?2:0)));
    }
    const id=s.boss?.def.id || s.falling?.def.id || s.waveSeed;
    return route.findIndex(t=>t.id===id);
  }
  function jump(s,index) {
    if (!s.review || s.mode!=='playing' || !Number.isInteger(index) || index<0 || index>=stops(s)) return false;
    const {branch:encounter,part,at}=reviewRoute(s.map)[index];
    // Manual Prev/Next may cross a stage boundary even in a single-stage
    // review. Scope the debrief and Watch again to the newly entered stage.
    if (s.stageOnly && encounter!==s.encounter) {
      s.reviewStart=reviewRoute(s.map).findIndex(t=>t.branch===encounter);
      s.reviewed=[];
    }
    s.encounter=encounter;
    if (s.story) s.story=Crisis.begin();
    s.wreck=s.falling=s.notice=s.passage=null;
    // A manual seek can interrupt the brief completion overlay as well.
    s.scroll=0;s.lag=0;s.victory=false;s.summary=null;s.settlements=0;
    s.effects=[];s.items=[];s.shots=[];s.bullets=[];
    s.player.x=D.WIDTH/2;s.player.y=D.HEIGHT-118;s.player.safe=1;s.player.entry=0;
    wave(s);
    if (s.map.code==='USA') {
      sunlight(s,at);
      if (encounter===3 && (at>s.sector.midAt || part===2))
        Object.assign(s,usRoute(s.sortie,3,s.sector,s.rain,true));
    }
    if (part===6) {
      s.midDefeated=true;
      reveal(s);
      return true;
    }
    if (part===0) return true;
    s.midDefeated=part===2 || at>s.sector.midAt;
    s.raidIndex=s.sector.raids?.filter(r=>r.at<at).length || 0;
    s.mission=0;
    s.clock=at;
    // Seeking into the second half must not replay the harbor pings.
    if (s.course?.sea || part===3) s.course=null;
    s.next=s.plan.findIndex(event=>event.at>s.clock);
    if (s.next<0) s.next=s.plan.length;
    s.groups=s.plan.slice(0,s.next).filter(e=>e.kind==='formation').length;
    s.groundIndex=s.plan.slice(0,s.next).filter(e=>e.kind==='ground').length;
    s.supportIndex=s.plan.slice(0,s.next).filter(e=>e.kind==='heavy').length;
    s.scroll=s.clock*s.map.speed;
    if (part===10) {
      startSpace(s,null);
      s.space.time=s.space.duration+36;s.space.age=s.space.duration;
      reenter(s);
    } else if (part===8 || part===9) startSpace(s,null,part===9);
    else if (part===7) {
      s.midDefeated=true;
      cross(s);
    } else if (part!==2) flow(s,0);
    return true;
  }

  // A development continue resumes the same simulation and recorded kill count.
  function continueRun(s) {
    if (s.mode!=='result' || s.victory || s.review || s.defeat==='nuclear') return false;
    T.clear(s);
    s.hitStop=null;
    T.revive(s);
    A.lightSound('return');
    s.lives=3; s.continues++; s.lag=0;
    s.mode='playing';
    T.notice(s,'CONTINUE  ×'+s.continues,'#70fff1');
    return true;
  }
  function spawn(s,kind,x,y,extra) {
    const ground=['turret','train','gunboat'].includes(kind);
    const r={fighter:14,heavy:32,supply:22,turret:17,train:23,gunboat:22}[kind];
    const base={fighter:23,heavy:370,supply:82,turret:95,train:134,gunboat:120}[kind];
    const e={kind,x,y,r,hp:base*s.difficulty.hp,ground,age:0,flash:0,stun:0,
      fire:kind==='fighter' ? 1.28 : 1.58, serial:s.stage.spawned,...extra};
    // Catapults remain tied to their individual mounts. Mix two visible
    // unmanned roles into sorties, retaining the conventional cover flight.
    if (!e.deckRun && !e.role && s.boss?.def.kind==='carrier' && (e.emals || e.sortie || e.launched) && kind==='fighter') {
      const carrier=s.boss;
      const n=carrier.launchIndex=(carrier.launchIndex||0)+1;
      e.role=['fast','diver',null,null][(n-1)%4];
    }
    if (e.role) {
      e.bank=0;e.startX=x;
      e.side??=e.lane>x?1:-1;
      e.lane??=T.clamp(e.startX+e.side*D.WIDTH*.185,27,D.WIDTH-27);
      e.fire=e.role==='fast'?.46:Infinity;
      e.hp=(e.role==='fast'?61:94)*s.difficulty.hp;
      e.speed=e.role==='fast'?402:152;
    }
    // Stable per craft. Terrain favours matching camouflage while adjacent
    // squads still differ. Never repaint an aircraft already on screen.
    if (s.map.code==='USA' && e.model) {
      const n=e.serial+(s.sortie||0)+s.encounter;
      e.livery=e.model==='bradley' && s.weather==='Snow' || n%5<2;
    }
    e.initialHP=e.hp;
    if (s.power>=D.ARMOR_POWER) T.reinforce(s,e);
    s.enemies.push(e);
    s.stage.spawned++;
    return e;
  }
  // A battery can be destroyed before launch. Once fired, the projectile
  // follows its own clock and fixed target, independent of the source.
  function payload(s,kind,source,delay,dx=0,dy=0) {
    if (source.part) delay*=D.BOSS_WARNING;
    const shell=kind==='shell', sub=kind==='torpedo';
    const hellfire=kind==='hellfire', radius=shell?63:sub?33:hellfire?42:47;
    // Two rails bracket the player's last known position. The markers never
    // chase the pilot after the lock; the projectiles arc in from opposite sides.
    const side=hellfire?(source.index===0?-1:1):0;
    const targetX=T.clamp(T.sight(s).x+dx*2+side*24,radius,D.WIDTH-radius);
    if (hellfire || (sub && source.part && s.boss.def.id==='usa_sub')) {
      const rack=auxiliary(s.boss,source,Math.sign(dx));
      dx=rack.x-source.x;dy=rack.y-source.y;
    } else if (sub) {
      dx=source.part?Math.sign(dx)*Math.min(12,s.boss.width*.07):unitMuzzle(source).x-source.x;
    } else dx=0;
    const h={kind,source,ordnance:true,color:D.THREAT,dx,dy,
      x0:source.x+dx,y0:source.y+dy,
      x1:targetX,bend:side*Math.min(58,D.WIDTH*.12,side<0?targetX-12:D.WIDTH-12-targetX),
      y1:T.clamp(T.sight(s).y,64,D.HEIGHT-25),warn:delay,maxWarn:delay,
      radius,arc:shell?230:kind==='cruise'?125:sub?0:60,flight:shell?.84:sub?1.26:.98,travel:0,life:.29,fired:false};
    if (source.part) h.flight*=.88/(s.boss?.tempo?.shot||1);
    s.hazards.push(h);
    return h;
  }
  function raidImpact(s,h) {
    T.effect(s,'raidImpact',h.x1,h.y1,'#ffbd75',h.radius,1.03,{active:h.life});
  }
  function updatePayload(s,h,dt,released) {
    if (h.fired) {h.life-=dt;return h.life>0;}
    if (!h.launched) {
      if (h.source.dead) return false;
      const source=h.bore?tankGun(s.boss):h.rail==null?h.source:h.source.ports[h.rail];
      h.x0=source.x+h.dx;h.y0=source.y+h.dy;
      h.warn-=dt;
      if (h.warn>0 || (h.bearing!=null && (s.boss.kick || Math.abs(s.boss.barrel-h.bearing)>.002))) return true;
      h.launched=true;
      if (h.cold) T.effect(s,'sequence',h.x0,h.y0,'',92,.55,{row:1});
      if (h.bore) {
        s.boss.kick=.32;
        T.effect(s,'sequence',h.x0,h.y0,'',117,.33,{row:0,angle:-(h.bearing??s.boss.barrel)});
      }
      if (s.map.code==='USA' && h.kind!=='glide') {
        T.effect(s,'muzzle',h.x0,h.y0,'#ffa415',h.bore?39:22,.17,
          {angle:Math.atan2(h.y1-h.y0-4*h.arc,h.x1-h.x0+4*h.bend)});
      }
      h.x=h.x0;h.y=h.y0;
      if (!h.bore && !h.bayBomb && h.kind!=='glide') T.effect(s,'burst',h.x,h.y,h.kind==='torpedo'?'#98edff':'#ffca66',36,.27);
      A.signature(h.bayBomb?'release':h.kind,h.bore);
    }
    h.travel=Math.min(1,h.travel+dt/h.flight);
    const u=h.travel;
    h.lastX=h.x;h.lastY=h.y;
    h.x=D.payloadX(h,u);
    h.y=h.y0+(h.y1-h.y0)*u-4*h.arc*u*(1-u);
    if (h.shower && u>=.42) {
      h.shower=false;
      const a=aim(s,h);
      fan(s,h,h.night.move==='rage'?9:7,194,.197,a,'cross');
      T.effect(s,'sequence',h.x,h.y,'',72,.31,{row:3});
      A.signature('separate');
    }
    if (h.mines && u>=h.mines[0]) {
      h.mines.shift();
      const m=fire(s,h,Math.PI/2,10,'mine');
      m.fuse=.84+.07*h.mines.length;m.count=8;m.depth=true;
      T.effect(s,'wave',m.x,m.y,'#97edff',26,.28);
      A.signature('ping');
    }
    if (u>=1) {
      if (h.cluster) {
        // The parent splits in the air. Neither the partition line nor
        // the separation flash has a damage radius.
        for (const {x,y,side} of h.cluster) {
          released.push({kind:'intercept',ordnance:true,source:h.source,color:D.THREAT,
            launched:true,bayBomb:true,child:true,travel:0,flight:.78,radius:33,life:.25,
            x:h.x,y:h.y,x0:h.x,y0:h.y,lastX:h.x,lastY:h.y,
            x1:x,y1:y,bend:side*25,arc:0,warn:0,maxWarn:0});
        }
        T.effect(s,'spark',h.x,h.y,'#ffc978',37,.21);
        A.signature('separate');
        return false;
      }
      h.fired=true;
      if (!h.airburst && (h.kind==='shell' || h.bore || h.kind==='hellfire')) crater(s,h);
      if (h.kind==='torpedo') T.effect(s,'sequence',h.x,h.y,'',h.radius*3.4,.63,{row:1});
      if (h.bayBomb) raidImpact(s,h);
      else T.effect(s,'burst',h.x,h.y,'#ffae48',h.radius*1.32,.41);
      A.signature(h.kind==='torpedo'?'depth':'bomb');
      if (h.airburst) {
        // Pellets radiate downrange from the actual burst, not the tank.
        for (let i=-5;i<=5;i++) {
          if (i===h.notch) continue;
          fire(s,h,Math.PI/2-h.bearing+i*.154,190+5*Math.abs(i),'cross');
        }
        T.effect(s,'wave',h.x,h.y,'#ffdc9b',76,.28);
        A.signature('flechette');
      }
      if (h.fragments) {
        for (let i=0;i<h.fragments;i++) fire(s,h,2*Math.PI*i/h.fragments+.15,141,'cross');
        if (!h.bayBomb) T.effect(s,'wave',h.x,h.y,D.THREAT,h.radius*1.45,.28);
      }
    }
    return true;
  }
  function airSupport(s) {
    const sector=s.encounter;
    const model=['howitzer','burke','raptor','valkyrie'][sector];
    const kind=['shell','cruise','intercept','intercept'][sector];
    const x=D.WIDTH*(sector%2?.76:.24);
    const source=spawn(s,'heavy',x,-49,{model,battery:true,ground:sector<2,
      fire:99,r:25,hp:1100*s.difficulty.hp,cargo:'SP'});
    payload(s,kind,source,1.08,0,[86,14,22,22][sector]);
    if (sector>=2) payload(s,kind,source,1.25,sector===2?26:-26,5);
    A.playEnemyLockOn();
  }
  function launchHazard(s) {
    s.hazardCount++;
    if (s.map.code==='USA') airSupport(s);
    else field.support(s);
  }
  function submerge(s,b) {
    const small=!b.def, profile=D.DIVES[b.def?.hull || b.hull];
    const {route,radius:r,delay}=profile;
    const side=T.sight(s).x>D.WIDTH/2?-1:1;
    // One fixed target per dive. A contour at the final position appears
    // before the boat is underwater and never follows a dodging pilot.
    const x=T.clamp(T.sight(s).x+({flank:.62,hook:-.37,arc:.27,rise:0,track:0})[route]*side*r,r,D.WIDTH-r);
    const y=T.clamp(T.sight(s).y,Math.min(120,D.HEIGHT*.24),D.HEIGHT-r*.61);
    const c=b.cloak={...profile,type:'deep',x,y,ox:b.x,oy:b.y,age:0,side,small};
    s.hazards.push({kind:'breach',signature:true,sonar:c,source:b,x0:b.x,y0:b.y,x1:x,y1:y,
      radius:r,warn:delay,maxWarn:delay,duration:.34,life:.34,color:D.THREAT,fired:false});
    if (!small) b.timer=delay+1.88;
    A.signature('submerge');
  }
  function breakSurface(s,c) {
    const {x,y,burst,count:n,side,small,radius:r}=c;
    const turn=Math.PI*2,heading=aim(s,c),v=(small?133:172)+s.threat*9;
    A.signature('breach');
    T.effect(s,'surfacing',x,y,'#c8fdff',r*3.72,.73);
    if (s.map.code==='USA' && !small) T.effect(s,'sequence',x,y,'',r*2.56,.77,{row:1});
    T.effect(s,'wave',x,y,'#e9fcff',r*1.9,.52);
    for (let j=0;j<n;j++) {
      const angle=turn*j/n, i=j-(n-1)/2;
      switch(burst) {
        case 'pursuit': {
          const m=fire(s,c,heading+side*i*.64,v*1.11,'rocket');
          m.steer=.66;break;
        }
        case 'ring': fire(s,c,angle,v*(j%2?1.12:.78),'cross');break;
        case 'mines': {
          const m=fire(s,c,angle+.42*side,v*.53,'mine');
          m.count=9;m.fuse=.71+.19*j;break;
        }
        case 'twin':
          for (const dir of [-1,1]) fire(s,c,heading+dir*(.51+.09*i),v*(1+.065*i),'cross');
          break;
        case 'columns':
          for (const dir of [-1,1]) fire(s,{x:x+i*18,y},dir*Math.PI/2,v*(1-.05*Math.abs(i)));
          break;
        case 'cross':
          for (let k=0;k<4;k++) fire(s,c,Math.PI*(.25+k*.5)+side*i*.089,v,'cross');
          break;
        case 'spiral':
          fire(s,c,heading+side*angle*1.82,v*(.58+j/n));
          break;
        case 'fork': fire(s,c,heading+i*.24,v*1.19,'cross');break;
      }
    }
  }
  // Keep shell scars in terrain coordinates, never as lingering hit checks.
  function crater(s,h) {
    if (s.map.code!=='USA' || s.encounter!==0) return;
    if (s.surfaceMarks.length>=12) s.surfaceMarks.shift();
    s.surfaceMarks.push({x:h.x1,y:h.y1-s.scroll,r:h.radius*.88,at:s.time});
  }
  // Sample the sweep at fixed intervals. Each old plume remains behind
  // at the point the moving beam actually passed, even after cancellation.
  function steam(s,dt) {
    s.vapor=s.vapor.filter(v=>s.time-v.at<.67);
    for(const h of s.hazards) {
      if (!h.fired || !['carrier','ion'].includes(h.kind)) continue;
      h.mist=(h.mist||0)-dt;
      if(h.mist>0)continue;
      h.mist+=s.reduced?.16:.084;
      const n=s.reduced?4:7;
      for(let i=0;i<n;i++) {
        const u=.21+.77*(i+.12+((s.time*19)%1)*.8)/n;
        const x=h.x0+(h.x1-h.x0)*u,y=h.y0+(h.y1-h.y0)*u;
        if(y>s.boss.y+s.boss.height*.48) s.vapor.push({x,y,at:s.time,scroll:s.scroll});
      }
    }
  }
  function updateHazards(s,dt) {
    // Detached submunitions enter the simulation on the following tick.
    // Do not overwrite them with the array produced by filter().
    const released=[];
    s.hazards=s.hazards.filter(h=>{
      if (h.orbital) return O.track(s,h,dt);
      if (h.ordnance) return updatePayload(s,h,dt,released);
      if (h.impact) return (h.life-=dt)>0;
      if (h.sonar) {
        if (h.source.dead || h.sonar.cancelled) return false;
        if (!h.fired) {
          // Patrol boats can be stunned. Drive their fuse from the same
          // dive clock as the hull so a paused shadow cannot hit on land.
          h.warn=h.sonar.small?h.maxWarn-h.sonar.age:h.warn-dt;
          if (h.warn>0) return true;
          h.fired=true;breakSurface(s,h.sonar);
        }
        h.life-=dt;
        return h.life>0;
      }
      if (h.reflector?.dead) return false;
      if (h.mount?.dead && !(s.map.code==='USA' && h.launched && !h.line)) return false;
      // Physical beams follow the live aperture for their whole sweep.
      // Ballistic payloads, in contrast, detach at release.
      if (h.mount && s.boss?.def.country==='USA' &&
          (h.line || ['longbow','pincer','carrier'].includes(h.kind)) &&
          !(h.kind==='ion' && s.boss.def.id==='usa_ford' && h.mount.index<2)) {
        const port=h.reflector?unitMuzzle(h.reflector):h.origin || h.mount;
        h.x0=port.x;h.y0=port.y;
      }
      if (h.signature) {
        if (!s.boss || s.boss.dead) return false;
        if (h.pending && h.showAt && h.warn<=h.showAt) h.pending=false;
        if (h.full && !h.fired) heavy.track(s,s.boss,h);
        if (h.kind==='bomb' && !h.launched && h.warn<=h.flight+dt) {
          h.launched=true;A.signature('release');
        }
        if (h.kind==='meteor' && !h.launched) {
          // Keep tracking the bore until the projectile is released.
          h.x0=h.mount.x;h.y0=h.mount.y;
          if (h.warn<=h.flight+dt) {
            h.launched=true;
            const a=Math.atan2(h.y1-h.y0,h.x1-h.x0+4*h.bend);
            T.effect(s,'muzzle',h.x0,h.y0,'#fb9bf9',41,.2,{angle:a});
            A.signature('induction');
          }
        }
        if (!h.fired) {
          h.warn-=dt;
          if (h.warn>0) return true;
          if (h.kind==='ion' && h.mount.index<2 && s.boss.def.id==='usa_ford') {
            if (h.pending || h.sighting) return true;
            h.mount.recoil=1;
          }
          h.fired=true;
          if (h.kind==='shell' || h.kind==='shock') crater(s,h);
          if (s.map.code==='USA' && (h.kind==='bomb' || h.kind==='carpet')) raidImpact(s,h);
          if(h.full) heavy.impact(s,h);
          else A.signature(h.kind);
          if ((h.kind==='bomb' || h.kind==='meteor') && h.fragments) {
            for (let i=0;i<h.fragments;i++)
              fire(s,{x:h.x1,y:h.y1},2*Math.PI*i/h.fragments+.15,148,'cross');
          }
          if (h.kind==='pulse') {
            // Leave a different gap in each pulse. These are ordinary grazeable bullets.
            for (let j=0;j<72;j++) {
              const a=j*Math.PI/36;
              if (Math.abs(a-h.gap)>.19) fire(s,{x:h.x0,y:h.y0},a,184+h.index*4,'cross');
            }
          }
        }
        h.life-=dt;
        if (h.sweep) {
          const t=T.clamp(1-h.life/h.duration,0,1);
          h.x1=h.base+h.sweep*t*t*(3-2*t);
        }
        return h.life>0;
      }
      if (h.kind==='cannon' && h.fired) {
        h.life-=dt;
        // Subsequent rounds leave the same physical muzzle, one at a time.
        if (h.rounds<6 && .32-h.life>=h.rounds*.032) {
          fire(s,tankGun(s.boss),h.heading,568,'aim');
          h.rounds++;
        }
        return h.life>0;
      }
      if (h.kind==='carrier') {
        if (s.boss?.dead || !s.boss) return false;
        if (!h.fired) {
          h.warn-=dt;
          if (h.warn>0) return true;
          h.fired=true;
          A.lightSound('sweep');
        }
        h.life-=dt;
        const u=T.clamp(1-h.life/h.duration,0,1);
        h.x1=h.start+(h.end-h.start)*u*u*(3-2*u);
        return h.life>0;
      }
      if (!h.fired) {
        h.warn-=dt;
        if (h.warn>0) return true;
        h.fired=true;
        const angle=Math.atan2(h.y1-h.y0,h.x1-h.x0);
        strikeUSA(s,h,angle);
      } else h.life-=dt;
      return h.life>0;
    });
    if (released.length) s.hazards.push(...released);
  }
  function deploy(s,event) {
    const {kind,role,i}=event;
    if (kind==='hazard') { launchHazard(s,role); return; }
    if (s.map.code==='USA') return deployUSA(s,event);
    const W=D.WIDTH, step=s.threat;
    const profile=window.IronGame.Formations.profiles[s.map.code];
    const models=s.midDefeated?s.sector.after:s.sector.before;
    const active=key=>D.medium(D.HULLS[key])!=='air';
    const seed=s.index+s.groundIndex;
    const fighters=models.filter(k=>!active(k));
    const surface=models.filter(active);
    if (kind==='formation') {
      wings.deploy(s,fighters,flankSign());
    } else if (kind==='ground') {
      s.groundIndex++;
      const hull=surface[seed%surface.length];
      const sea=D.medium(D.HULLS[hull])==='sea';
      const lane=Math.min(W*({twin:.162,volley:.245,burst:.095,chase:.306,stagger:.23})[profile.ground],124);
      const size=1+Number(step>=3);
      for(let n=0;n<size;n++) spawn(s,sea?'gunboat':'turret',W/2+((seed+n)%2?lane:-lane),-46-n*33,
          {hull:surface[(seed+n)%surface.length]||hull,escort:true,fire:vary(1.58,.13)+.15*n});
    } else if (kind==='supply') {
      spawn(s,kind,W/2,-35,{hull:s.map.code==='CHN'?'cnCargo':null,cargo:role,side:flankSign(),fire:99});
    } else {
      const available=surface.length?surface:models;
      const hull=available[s.supportIndex++%available.length];
      spawn(s,kind,W/2,-37,{hull,cargo:role,escort:true,side:flankSign(),ground:active(hull),fire:vary(1.58,.13)});
    }
  }
  // The warning, round and brief flash all follow the same hardpoint.
  function unitMuzzle(e,side=0) {
    if (e.orbital) return O.port(e,side);
    const {x,y,model}=e;
    if (model==='m113') return {x,y:y+7};
    if (model==='stryker') return {x:x+(e.livery?0:6*side),y:y+13};
    if (model==='bradley' && e.livery) return {x,y:y+(e.kind==='heavy'?19:12)};
    if (model==='frigate' && e.livery) return {x,y:y+16};
    if (model==='attackSub') return {x:x+Math.sign(e.side)*5.6,y:y+31};
    if (model==='f117') return {x,y:y+8};
    const d=e.deckRun?5:model==='a10'?21:model==='frigate'?24:model==='burke'?(e.kind==='heavy'?39:25):
      e.escort47?16:e.ground?10:e.kind==='heavy'?25:16;
    const a=e.heading??e.bank??0;
    // Blue Angels fire from the inboard wing rail.
    const rail=model==='blue_angel'?-e.side*12.3:0, fore=rail?6:d;
    return {x:x+rail*Math.cos(a)-fore*Math.sin(a),y:y+rail*Math.sin(a)+fore*Math.cos(a)};
  }
  function fire(s,origin,angle,speed,kind='aim') {
    if (s.map.code==='USA') {
      if (origin.serial!=null) {
        // The bore turns with the sprite. Keep speed, spread and target choice.
        origin.muzzle={at:origin.age,angle,heading:origin.heading??origin.bank??0};
        origin=unitMuzzle(origin);
      } else if (s.boss && !s.boss.dead) {
        // A volley averages the launch vectors for its one recoil animation.
        const b=s.boss;
        for (const part of b.parts) {
          const i=part===origin?0:part.ports.indexOf(origin);
          if (i<0) continue;
          if (part.dead) return;
          const o=part.ports[i];
          if (o.shot?.at!==b.elapsed) o.shot={at:b.elapsed,x:0,y:0};
          o.shot.x+=Math.cos(angle);o.shot.y+=Math.sin(angle);
          if (b.def.id==='usa_abrams' && part.index<2) origin=flankMuzzle(b,part);
          break;
        }
      }
    }
    const combat=s.boss && !s.boss.dead;
    const tempo=combat?s.boss.tempo:s.tempo;
    // Only new rounds accelerate. Already airborne rounds and fuses
    // retain their announced timing across an armor break.
    const hot=combat && tempo && (s.boss.exposed || s.boss.rage);
    const v=speed*s.speed*(combat?D.BOSS_SHOT:1)*(tempo?.shot || 1)*(hot?1.055:1);
    s.bullets.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,
      kind,r:kind==='mine'?8:kind==='aim'?4.5:4,grazed:false});
    return s.bullets[s.bullets.length-1];
  }
  function fan(s,origin,count,speed,spread,angle,kind='fan') {
    for (let i=0;i<count;i++) fire(s,origin,angle+(i-(count-1)/2)*spread,speed,kind);
  }
  function aim(s,o) { return Math.atan2(T.sight(s).y-o.y,T.sight(s).x-o.x); }
  function navalFlight(s,e,dt) {
    const fast=e.role==='fast';
    const windup=e.wing && !e.emals && !e.sortie?1.41:.54;
    const u=T.clamp(e.age/windup,0,1);
    if (fast || !e.lock) {
      const vx=6*u*(1-u)*(e.lane-e.startX)/windup;
      e.x=T.clamp(e.x+vx*dt,18,D.WIDTH-18);
      e.y+=dt*e.speed*(.59+.51*u);
      e.bank=-Math.atan2(vx,e.speed);
      if (fast) {
        e.fire-=dt;
        if (s.map.code==='USA') lineUp(s,e);
        if (e.fire<=0 && e.y>10) {
          if (s.map.code==='USA') pairedShot(s,e,321);
          else fan(s,e,2,321,.14,aim(s,e));
          e.fire=Infinity;
          A.signature('intercept');
        }
      } else if (u===1 && e.y>26) {
        const {x,y}=T.sight(s);
        const span=Math.hypot(e.x-x,e.y-y);
        e.lock={x,y,r:42,u:0,travel:T.clamp(span/698,.41,.98),wait:.34};
        A.playEnemyLockOn();
      }
      return;
    }
    const a=e.lock;
    const dx=a.x-e.x,dy=a.y-e.y;
    // The lane is fixed at lock-on. Stun interrupts this timer and knockback
    // redirects the remaining approach, never moving the marked target.
    if (a.wait>0) {
      const angle=Math.atan2(-dx,dy);
      e.bank+=Math.atan2(Math.sin(angle-e.bank),Math.cos(angle-e.bank))*Math.min(1,dt*16);
      a.wait-=dt;return;
    }
    const prev=a.u;
    a.u=Math.min(1,a.u+dt/a.travel);
    const factor=(a.u*a.u-prev*prev)/(1-prev*prev);
    e.x+=dx*factor;e.y+=dy*factor;
    e.bank=Math.atan2(-dx,dy);
    if (a.u<1) return;
    e.dead=true;
    // Destruction by the pilot exits through T.hit before this point.
    T.effect(s,'detonation',a.x,a.y,'#ff763a',126,.58,{heavy:true,sea:true,seed:e.serial});
    A.playExplosion(true,true);
    s.hazards.push({kind:'drone',signature:true,impact:true,fired:true,x1:a.x,y1:a.y,
      x0:a.x,y0:a.y,radius:a.r,warn:0,maxWarn:0,life:.21,duration:.21,color:D.THREAT});
  }
  function smokeTrail(e) {
    const wake=e.wake??=[];
    if (!wake.length || e.age-wake.at(-1).t>=.032) {
      wake.push({x:e.x+21*Math.sin(e.heading),y:e.y-21*Math.cos(e.heading),t:e.age});
      if (wake.length>11) wake.shift();
    }
  }
  function wingPass(s,e,dt) {
    const W=D.WIDTH,H=D.HEIGHT,t=e.age,side=e.side;
    const ease=u=>{u=T.clamp(u,0,1);return u*u*(3-2*u);};
    const x=e.x,y=e.y;
    if (e.prism) {
      const a=e.prism,u=ease(t/.87),out=Math.max(0,t-2.16);
      e.x=a.x+(W*(.5+side*.31)-a.x)*u+side*W*.38*out*out;
      e.y=a.y+(H*.48-a.y)*u+H*.56*out*out;
      // The reflector tips toward the center while it is linked.
      e.bank=side*(.47*Math.sin(Math.PI*u)+.16*u-.69*ease(out/.51));
      if (out>.84) e.dead=true;
      return;
    }
    if (e.orbit) {
      const a=e.orbit,u=ease(t/.58), angle=Math.PI*T.clamp((t-.58)/1.79,0,1);
      const depart=Math.max(0,t-2.37);
      // Offset altitudes keep the remotes from colliding on the crossing.
      e.x=a.x+(W*(.5+side*.37*Math.cos(angle))-a.x)*u;
      e.y=a.y+(H*(.387+(.086+side*.099)*Math.sin(angle))-a.y)*u+327*depart*depart;
    } else if (e.deckRun) {
      const u=ease(t/1.27);
      e.x=e.startX-side*W*.53*u;
      e.y=e.startY+t*202+65*t*t;
    } else {
      const f=e.diamond,clock=t-.84-.082*f.depth;
      const span=(f.u?.357:.29)*ease(clock/1.25);
      e.x=W*(.5+f.u*.116+side*span);
      e.y=-46-f.depth*64+246*t+98*Math.max(0,clock)**2;
    }
    const vx=e.x-x,vy=e.y-y;
    const bank=-Math.atan2(vx,Math.max(vy,dt*93));
    e.bank+=T.clamp(bank-e.bank,-dt*4.7,dt*4.7);
    e.fire-=dt;
    if (e.deckRun) e.heading=e.bank;
    else lineUp(s,e);
    if (e.diamond && !s.reduced) smokeTrail(e);
    if (e.fire>0) return;
    if (e.deckRun) {
      const m=fire(s,e,Math.PI/2+e.heading,81,'mine');
      m.depth=true;m.fuse=.74;m.count=11;
      A.signature('depth');e.fire=99;
    } else {
      const o=unitMuzzle(e);
      fan(s,e,e.diamond?3:2,e.diamond?239:212,e.diamond?.16:.187,aim(s,o),'cross');
      A.signature('intercept');
      e.fire=e.orbit && t<1.81?.61:99;
    }
  }
  function enemies(s,dt,groundStep) {
    const step=s.threat;
    for (const e of s.enemies) {
      e.flash=Math.max(0,e.flash-dt);
      if (e.dead) continue;
      if (e.push) {
        e.x=T.clamp(e.x+e.push.x*dt,12,D.WIDTH-12);
        e.y=Math.max(2,e.y+e.push.y*dt);
        const k=Math.exp(-dt*7);
        e.push.x*=k;e.push.y*=k;
        if (Math.abs(e.push.y)<10) e.push=null;
      }
      if (e.ground && !e.battery && !e.cloak) e.y+=groundStep;
      if (e.stun>0) { e.stun-=dt; continue; }
      e.age+=dt;
      if (e.orbital) {orbital.unit(s,e);continue;}
      if (D.DIVES[e.hull] && !e.battery) {
        if (!e.dived && e.y>92) {
          e.dived=true;submerge(s,e);
        }
        if (e.cloak) {
          e.cloak.age+=dt;
          e.bank=0;
          Ops.specialPose(e);
          if (e.cloak.age>=e.cloak.delay+1.14) e.cloak=null;
          continue;
        }
      }
      if (e.interceptor) {heavy.intercept(s,e,dt);continue;}
      if (e.rail) { catapult(s,e,dt);continue; }
      if (e.role) { navalFlight(s,e,dt);continue; }
      if (e.deckRun || e.prism || e.orbit || e.diamond) {wingPass(s,e,dt);continue;}
      if (e.emals) {
        // Leave the bow straight, then bank to the lane marked on deck.
        const u=T.clamp(e.age/.72,0,1);
        e.x=e.startX+(e.lane-e.startX)*u*u*(3-2*u);
        e.y+=dt*e.speed;
        e.bank=(e.startX-e.lane)*u*(1-u)*.014;
        if (e.age>=e.fire && (s.review || T.lost(s) || e.y<T.sight(s).y-70)) {
          fire(s,e,e.cross?aim(s,e):Math.PI/2,317,'aim');
          e.fire=Infinity;
        }
        continue;
      }
      if (e.model || e.battery) { unitUSA(s,e,dt); continue; }
      if (e.patrol) {
        e.x=T.clamp(e.x+dt*e.side*95*Math.cos(e.age*1.44),20,D.WIDTH-20);
        e.bank=-e.side*.29*Math.cos(e.age*1.44);
        if ((e.fire-=dt)<=0) {
          fan(s,e,3,177+step*8,.19,aim(s,e));
          e.fire=1.87;
        }
        continue;
      }
      if (e.relay) {flyRelay(s,e,dt);continue;}
      if (e.sortie) {
        e.x+=dt*e.side*126*Math.cos(e.age*1.85);e.y+=dt*215;
        e.bank=-e.side*.42*Math.cos(e.age*1.85);
        e.fire-=dt;
        if (s.map.code==='USA') lineUp(s,e);
        if (e.fire<=0) {fire(s,e,aim(s,s.map.code==='USA'?unitMuzzle(e):e),242+step*8);e.fire=99;}
        continue;
      }
      if (e.formation) {
        if (e.formation.route) wings.move(e,dt);
        else e.y+=182*dt;
      } else if (!e.ground) {
        e.y+=dt*(e.kind==='heavy' && e.age>1.8 && e.age<5 ? 22 : 121);
        e.x+=dt*e.side*129*Math.cos(e.age*1.02);
      }
      e.fire-=dt;
      if (e.fire>0 || e.y<0 || (!s.review && !T.lost(s) && e.y>T.sight(s).y-65) || e.kind==='supply') continue;
      if (e.formation) {
        if (e.formation.route) wings.attack(s,e);
        else fire(s,e,aim(s,e),256+step*15);
        e.fire=10;
      } else if (e.escort) wings.support(s,e);
      else if (e.ground) {
        fire(s,e,aim(s,e),292+step*14);
        e.fire=1.84;
      } else {
        fan(s,e,3+2*Math.floor(step/3),201+step*9,.21,aim(s,e));
        e.fire=1.49;
      }
    }
    s.enemies=s.enemies.filter(e=>!e.dead && e.y<D.HEIGHT+55);
  }

  // Jump within the ordered review deck. Start from a clean launch state,
  // preserving pilot placement, route and timing of the requested phase.
  function seekAttack(s,index) {
    const old=s.boss;
    if (!s.review || s.mode!=='paused' || !old || old.dead || !Number.isInteger(index) ||
        index<0 || index>=old.program.length) return false;
    if (old.rear || old.turnCut) {
      s.player.y=D.HEIGHT-118;s.player.motion=null;
    }
    s.vapor=[];s.surfaceMarks=[];
    s.strike=null;s.enemies=[];s.shots=[];s.bullets=[];s.effects=[];s.notice=null;
    if (s.story) s.story=Crisis.begin();
    const b=spawnBoss(s,old.def.id,index);
    b.age=1.15;
    locate(b);
    return true;
  }
  function spawnBoss(s,id=s.waveSeed,from=null) {
    const W=D.WIDTH, def=D.BOSSES[id], mid=def.mid;
    if (mid && !def.raid && s.sector.raids) s.raidIndex=s.sector.raids.filter(r=>r.at< s.sector.midAt).length;
    if (s.map.code==='USA' && (id==='usa_nighthawk' || id==='usa_raider')) sunlight(s,40);
    s.clock=0; s.phase='boss'; s.hazards=[];
    const boss=s.boss={def,mid,deck:[],barrel:0,x:W/2,y:-130,age:0,exposed:false,shed:0,timer:1.35,round:0,travel:0,review:s.review,queue:[],elapsed:0};
    if (def.country==='USA') boss.tempo=D.US_TEMPO[id==='usa_af1'?4:def.branch];
    if (s.review) {
      boss.program=program(def);boss.exposeAt=def.id==='usa_sub'?2:Math.ceil(patterns(def).length/2);
      boss.round=from??0;
      boss.deck=boss.program.slice(boss.round);
      boss.exposed=boss.round>=boss.exposeAt;
      boss.timer=.42;
      if (from===null) s.reviewed.push({id,moves:[]});
    }
    if (!s.review && s.map.code==='USA' && id==='usa_sub') boss.launch=s.difficulty.launch;
    const parts=['left','right','engine','core'];
    if (def.pattern==='emals') parts.push('portGun','starboardGun');
    // Keep equipment durability proportional to the hull. Review retains its original timing and stats.
    const hullHP=def.country==='USA' && !s.review
      ? Math.round(def.hp*D.DIFFICULTIES.standard.hp)*s.difficulty.usaBossScale
      : def.hp*s.difficulty.hp;
    boss.parts=parts.map((part,index)=>{
      const max=hullHP*[.14,.14,.11,1,.065,.065][index];
      return {part,index,hp:max,max,r:[27,27,20,29,14,14][index],x:W/2,y:-130,flash:0,
        ports:weaponPorts(id,index)};
    });
    s.stage.spawned++;
    return boss;
  }
  // The Raider's paired bays feed a shared hull. Never shoot from the glass.
  function weaponPorts(id,index) {
    if (id==='usa_x37b') return [{}];
    return index===2 || (id==='usa_raider' && index===3) ? [{},{}] : [{}];
  }
  // [기체 폭, 높이/폭, 바깥 부위 X·Y, 안쪽 부위 X·Y, 코어 Y]. 좌표는 그림 중심 기준 폭 비율.
  const mounts={
    recon:     [215,1.5,.065,.314,.216,-.205,.405],
    blackout:  [285,1,.173,.009,.071,.186,.25],
    virginia:  [147,2.1,.135,-.37,.08,-.83,.17],
    longbow:   [176,1.5,.373,.31,.188,-.064,.335],
    cannon:    [164,1.547,.39,.12,.19,-.32,-.03],
    // Bow-on Ford: side turrets, launch strips and central emitter.
    carrier:   [508,1008/1561,.362,-.007,.183,-.042,.082],
    pincer:    [492,.268,.302,-.025,.184,.012,.048],
    executive:[488,1,.354,.14,.216,.246,.075],
    sentinel: [570,.50,.31,-.071,.168,-.011,.222]
  };
  // The two towers are scenery, never hazards. Compute the first pass of a
  // blade over each crossbar once, using the flight and rotor clocks together.
  function longbowPose(t,w,h,y) {
    const ease=u=>{u=T.clamp(u,0,1);return u*u*(3-2*u);};
    const approach=ease((t-.88)/1.56),bank=1-ease((t-1.65)/1.35);
    const drift=(1-approach)*bank;
    return {approach,bank,scale:1+.30*bank,angle:-.18*drift+.09*approach*bank,
      x:D.WIDTH*(.5+.18*drift),y:y-(y+h*.74)*(1-approach)+bank*54};
  }
  // Right and left fittings in blade contact order. The same chart is
  // used for a live approach and for a jump straight to the midboss.
  const airfieldProps={
    usa:['lights','dish'],
    usa_zone00:['relay','radome'],
    usa_zone10:['weather','lookout']
  };
  function runwayTowers(start,chart) {
    const {width:w,height:h,entryY:y}=geometry('longbow');
    const pair=airfieldProps[chart] || airfieldProps.usa;
    return [1,-1].map((side,i)=>{
      const kind=pair[i];
      const x=D.WIDTH/2+side*w*.78, head=y+(side===1?-14:68);
      for (let t=1.15;t<2.85;t+=.003) {
        const p=longbowPose(t,w,h,y),arm=h*.151*p.scale,dx=x-p.x-arm*Math.sin(p.angle),dy=head-p.y+arm*Math.cos(p.angle);
        const a=Math.atan2(dy,dx)-13*(start+t)-p.angle+.025;
        if (Math.hypot(dx,dy)<w*.91*p.scale && Math.abs(Math.sin(a*2))<.14)
          return {kind,side,x,head,at:t};
      }
      return {kind,side,x,head,at:2.85};
    });
  }
  function geometry(pattern) {
    const [maxW,aspect]=mounts[pattern];
    const width=pattern==='executive'?Math.min(maxW,D.WIDTH*.98,D.HEIGHT*.55):Math.min(maxW,D.WIDTH*.92);
    const height=width*aspect;
    // Keep the US arrival artwork and the first combat frame on the same axis.
    const lift=pattern==='carrier' || pattern==='sentinel'?16:0;
    const top=Math.max(pattern==='cannon'?163:119,height/2+36)-lift;
    const entryY=pattern==='sentinel'?D.HEIGHT*.416-lift:top+Math.sin(1.15*1.6)*8;
    return {width,height,top,entryY};
  }
  function locateUSA(b) {
    const W=D.WIDTH, pattern=b.def.pattern;
    const [,,outer,oy,inner,iy,cy]=mounts[pattern];
    const {width:w,height,top,entryY}=geometry(pattern);
    b.width=w; b.height=height;
    const t=b.age, tank=pattern==='cannon', jet=pattern==='sentinel';
    const span=Math.min((W-w)*.48, tank ? 68 : b.mid?115:196);
    if (!b.hold || b.offset || b.def.raid) {
      const sway=span*Math.sin(b.travel);
      b.x=W/2+sway;
      b.y=top+Math.sin((t-(b.heldTime||0))*1.6)*8;
      if (pattern==='virginia') {
        b.y+=Math.max(0,1-t/1.4)**2*48;
      } else if (jet) {
        b.y+=(entryY-b.y)*Math.max(0,1-t/1.18)**2;
      } else b.y-=Math.max(0,1-t/1.15)*Math.max(328,b.height+44);
    }
    Ops.specialPose(b);
    if (b.offset) {
      // Only use the fresh position above, never last tick’s displacement.
      const {at,duration,shift,depth,dir}=b.offset;
      const u=T.clamp((b.elapsed-at)/duration,0,1),v=Math.sin(Math.PI*u)**2;
      b.x=T.clamp(b.x+dir*shift*v*Math.sin(u*2*Math.PI),w*.54,W-w*.54);
      b.y+=depth*v;
      if (u===1) b.offset=null;
    }
    heavy.interceptPose(b,span);
    const dx=[-outer,outer,-inner,pattern==='pincer'?-.142:0], dy=[oy,oy,iy,cy];
    b.parts.forEach((p,i)=>{
      p.x=b.x+w*dx[i]; p.y=b.y+w*dy[i];
      p.r=tank?[15,15,12,23][i]:b.mid?[15,15,12,21][i]:[24,24,19,31][i];
      if (i===3 && jet) p.r=w*.026;
      if (pattern==='pincer') p.r=w*(i===3?.03:.021);
      p.ports.forEach((o,j)=>{
        const u=(j?-1:1)*w*dx[i],v=w*dy[i],a=b.bank||0;
        o.x=b.x+u*Math.cos(a)-v*Math.sin(a);o.y=b.y+v*Math.cos(a)+u*Math.sin(a);
        if (!j) {p.x=o.x;p.y=o.y;}
      });
    });
  }
  // Pivot and ruby aperture in the 384-square painted mount. Angles clockwise
  // from screen down are shared by the sprite, telegraph and collision segment.
  function fordMuzzle(p) {
    const turn=p.turn||0, length=21-(p.recoil||0)*4;
    return {x:p.x+Math.sin(turn)*length,y:p.y+Math.cos(turn)*length,turn,length};
  }
  function trainFord(s,b,dt) {
    for (const p of b.parts.slice(0,2)) {
      if (p.dead) continue;
      const beams=s.hazards.filter(h=>h.kind==='ion' && h.mount===p);
      const lock=beams[0];
      p.recoil=Math.max(0,(p.recoil||0)-dt*6);
      const tx=lock?lock.x1:T.sight(s).x,ty=lock?lock.y1:T.sight(s).y;
      const track=p.track;
      if (track && b.elapsed>track.end+.1) p.track=null;
      const u=track?T.clamp((b.elapsed-track.start)/(track.end-track.start),0,1):0;
      const target=p.track && !lock ? track.center+track.side*(.53-.98*u):
        Math.atan2(tx-p.x,Math.max(45,ty-p.y));
      const turn=p.turn||0;
      if (lock || !p.recoil || p.track) p.turn=turn+T.clamp(target-turn,-4.8*dt,4.8*dt);
      const muzzle=fordMuzzle(p);
      for (const h of beams) {
        h.pending=h!==lock;
        // While tracking, draw the warning down the moving bore, not across it.
        h.sighting=!h.fired && Math.abs(target-p.turn)>.001;
        h.x0=muzzle.x;h.y0=muzzle.y;
      }
    }
  }
  function fordShot(s,p,v,kind='aim') {
    // Fire along the gimbal as rendered. Never snap to a fresh player
    // position between the last frame of the tell and the muzzle flash.
    p.turn??=Math.atan2(T.sight(s).x-p.x,Math.max(45,T.sight(s).y-p.y));
    const a=Math.PI/2-p.turn;
    p.recoil=1;
    const muzzle=fordMuzzle(p);
    fire(s,muzzle,a,v,kind);
    T.effect(s,'muzzle',muzzle.x,muzzle.y,'#ffc965',22,.095,{angle:a});
  }
  // A dedicated escort clock, independent of the command boss's attack bag.
  function blueAngels(s,b,call=false) {
    if (b.exitAt || b.dead) return;
    if (b.elapsed<(b.nextGuard??.48) && (!call || b.elapsed-(b.lastGuard??-10)<2.6)) return;
    const pass=b.passes=(b.passes||0)+1;
    b.lastGuard=b.elapsed;
    b.nextGuard=b.elapsed+(b.exposed?3.65:4.7);
    const cross=pass%2===0;
    for (const side of [-1,1]) {
      const lead=side===(pass%3?1:-1);
      spawn(s,'fighter',D.WIDTH*(.5+side*.396),lead?-36:-101,{
        model:'blue_angel',launched:true,side,speed:cross?236:211,
        sweep:D.WIDTH*(cross?.503:.25),turn:cross?1.52:1.86,
        fire:lead?1.39:1.89,hp:78*s.difficulty.hp
      });
    }
  }
  function sortie(s,port,side,model) {
    if (port.dead) return;
    const navy=model==='hornet';
    if (navy && Math.random()<.58) model='f35c';
    const plane=spawn(s,'fighter',port.x,port.y+15,{model,launched:true,side,
      speed:vary(184,22),sweep:vary(112,48),turn:vary(2.21,.52),
      fire:vary(navy?.61:.78,.12),hp:78*s.difficulty.hp});
    if (model==='valkyrie' && s.boss?.def.id==='usa_f47') plane.escort47=true;
    if (navy && s.boss?.def.id==='usa_ford') {
      plane.rail={t:0,u:0,port};
      plane.y=port.y;
    }
  }
  function catapult(s,e,dt) {
    const b=s.boss, rail=e.rail;
    if (!b || b.dead || b.parts[2].dead) { e.dead=true;return; }
    rail.t+=dt;
    const u=rail.u=T.clamp((rail.t-.18)/.42,0,1);
    if (u>0 && !rail.ignited) {
      rail.ignited=true;
      A.lightSound('deck');
    }
    // Follow the moving deck until clear of the bow, then bank into the attack.
    e.x=rail.port.x+e.side*b.width*.074*u*u;
    e.y=rail.port.y+b.width*.14*u*u;
    if (u<1) return;
    T.effect(s,'spark',e.x,e.y,'#bffaff',30,.17);
    T.effect(s,'sequence',e.x,e.y,'',72,.49,{row:2});
    e.startX=e.x;e.startY=e.y;
    e.rail=null;
    e.age=0;
  }
  function signal(s,kind,from,x1,y1,warn,extra) {
    warn*=D.BOSS_WARNING;
    s.hazards.push({kind,x0:from.x,y0:from.y,x1,y1,warn,maxWarn:warn,life:.28,fired:false,
      color:D.THREAT,...extra});
  }
  function strikeUSA(s,h,angle) {
    const b=s.boss, origin={x:h.x0,y:h.y0};
    if (!b || b.dead || h.mount?.dead) return;
    if (h.kind==='cannon') {
      h.rounds=1;h.heading=angle;h.life=.32;b.kick=.32;
      fire(s,origin,angle,568,'aim');
      A.signature('cannon',true);
    } else if (h.kind==='longbow') {
      const pod=h.mount, spread=pod.index?1:-1;
      const release=i=>{
        fire(s,pod,Math.atan2(h.y1-pod.y,h.x1-pod.x)+i*spread*.105,308,'rocket');
        A.signature('rocket');
      };
      release(0);
      burst(b,pod,2,.124,j=>release(j?1:-1),.124);
    } else if (h.kind==='pincer') {
      T.effect(s,'muzzle',origin.x,origin.y,'#ffac36',23,.16,{angle});
      A.signature('pincer');
      // Three triplets, not nine speeds stacked in the same muzzle.
      // Aimed at the original crossing even as the wing banks away.
      const salvo=j=>{
        const p=h.mount, a=Math.atan2(h.y1-p.y,h.x1-p.x);
        fan(s,p,3,297+j*11,.108,a,'cross');
      };
      salvo(0);burst(b,h.mount,2,.092,j=>salvo(j+1),.092);
    }
  }
  // Dedicated inboard missile rails and twin forward tubes share these
  // anchors with their payloads, even during a moving lock.
  function auxiliary(b,p,side) {
    if (b.def.id==='usa_apache') return {x:p.x+(p.index?-1:1)*b.width*.092,y:p.y};
    return {x:p.x+side*Math.min(12,b.width*.07),y:p.y+b.height*.31};
  }
  // Abrams flank guns. The drawing's spindle is at y=153, bore at y=384.
  function flankMuzzle(b,p) {
    const age=b.elapsed-(p.ports[0].shot?.at??-1);
    const recoil=age<.139?Math.sin(Math.PI*Math.sqrt(age/.139))*3.5:0;
    const turn=p.turn||0, length=25-recoil;
    return {turn,length,x:p.x+length*Math.sin(turn),y:p.y+length*Math.cos(turn)};
  }
  function trainFlanks(s,b,dt) {
    for (const p of b.parts.slice(0,2)) {
      if (p.dead) continue;
      const sweep=p.sweep;
      if (sweep && b.elapsed>sweep.start+sweep.span+.14) p.sweep=null;
      const target=p.sweep?sweep.side*(.54-.95*T.clamp((b.elapsed-sweep.start)/sweep.span,0,1)):
        T.clamp(Math.atan2(T.sight(s).x-p.x,Math.max(T.sight(s).y-p.y,80)),-.4,.4);
      const angle=p.turn||0;
      p.turn=angle+T.clamp(target-angle,-3.7*dt,3.7*dt);
    }
  }
  // 254 × 393 source pixels. Pivot, rotated muzzle and muzzle flash use
  // a single transform for both the gun sprite and the simulated shot.
  function tankGun(b,angle=b.barrel) {
    const k=b.width/254, x=b.x-k, y=b.y+10.5*k;
    const recoil=b.kick?14*Math.sin(Math.PI*Math.sqrt(1-b.kick/.32)):0;
    const length=(179-recoil)*k;
    return {x:x+Math.sin(angle)*length,y:y+Math.cos(angle)*length,
      pivotX:x,pivotY:y,k,angle,recoil};
  }

  // Signature attacks use the same simulation clock, cancellation and hit checks
  // as Ford's reactor. Snapshot the targets once, before the warning appears.
  function signature(s,b,kind) {
    const W=D.WIDTH,H=D.HEIGHT,p=T.sight(s),core=b.parts[3];
    function add(from,x,y,warn,life,radius,extra) {
      signal(s,kind,from,x,y,warn,{signature:true,mount:core,
        duration:life,life,radius,...extra});
    }
    if (kind==='bomb') {
      // A shuffle bag avoids repeated target layouts between flyovers.
      const r=Math.min(48,W*.102);
      if (!b.bombBag?.length) {
        b.bombBag=Array.from(D.BOMB_PLANS.keys());
        for(let i=b.bombBag.length-1;i>0;i--) {
          const j=Math.floor(Math.random()*(i+1));
          [b.bombBag[i],b.bombBag[j]]=[b.bombBag[j],b.bombBag[i]];
        }
        if (b.bombBag[0]===b.bombPlan) b.bombBag.push(b.bombBag.shift());
      }
      b.bombPlan=b.bombBag.shift();
      // Align the falling bodies with the same crosswind. Only every
      // third impact carries fragment sleeves with radial warning ticks.
      D.BOMB_PLANS[b.bombPlan].forEach(([u,v],i)=>{
        add(core,W*u,H*v,1.07+i*.23,.43,r,{flight:.75,drift:(b.bombPlan%2?1:-1)*W*.105,fragments:i===2||i===5?(b.exposed?10:8):0});
      });
    } else if (kind==='split') {
      for (let i=-2;i<=2;i++) {
        // Sweep the entire comb as a unit. Its five apertures never
        // cross, so the opening seen at lock remains traversable.
        const base=W*(.5+i*.29);
        add(core,base,H,1.16,.74,9,{line:true,base,sweep:(b.round%2?1:-1)*W*(b.exposed?.153:.105)});
      }
    } else if (kind==='pulse') {
      const turn=b.round%2?1:-1;
      for (let i=0;i<(b.exposed?4:3);i++) add(core,core.x,core.y,.78+i*.475,.25,0,
        {gap:Math.PI/2+turn*([-.251,0,.251,0][i]),pending:i>0,showAt:.34,index:i});
    } else {
      const r=Math.min(62,W*.13);
      for (const i of [0,1,-1]) {
        const x=i?T.clamp(p.x,W*.32,W*.68)+i*W*.29:p.x;
        add(core,x,i?T.clamp(p.y-i*H*.16,95,H-26):p.y,1.08+(i===0?0:i===1?.39:.78),.4,r,
          {fragments:i?(b.exposed?12:10):0,flight:.69,bend:i*62});
      }
    }
    A.playEnemyLockOn();
    if (kind==='split' || kind==='meteor') {
      // Echo the moving comb or impact triangle with a late check from
      // the inner pair. The extra pass never fires from a broken station.
      const inner=b.parts[2];
      if (!inner.dead) for (let j=0;j<2;j++) {
        const port=inner.ports[j];
        const delay=(kind==='split'?1.29:.74)+j*.28;
        b.queue.push({part:inner,port,delay,emit:()=>{
          fan(s,port,b.exposed?5:3,218,.152,aim(s,port),'cross');
          A.signature('induction');
        }});
      }
    }
    b.timer=kind==='split' || kind==='pulse'?2.08:2.36;
  }
  // Draw once from a shuffled bag per boss. No repeats across bag boundaries.
  const repertoires={
    virginia:['tubes','silos','breach'],
    longbow:['rockets','chain','hellfire'],
    cannon:['cannon','triple','shrapnel','flanks','salvoArc','canister'],
    emals:['relay','scissors','scramble','lattice','stagger','gunline'],
    carrier:['reactor','catapult','broadside','deckVLS','ciws','overwatch'],
    pincer:['ghost','pincer','curtain','pods','carpetRun','scatter'],
    executive:['honorGuard','redline','salute','skyNet','engineWash','starfall'],
    sentinel:['split','pulse','meteor','escort','barrage','twist']
  };
  const specials={
    usa_apache:'hammerhead',usa_abrams:'flechette',usa_sub:'mineRun',
    usa_ford:'deckTrap',usa_raptor_mid:'echoPass',usa_raider:'forkBomb',
    usa_fury:'orbit',usa_f47:'relayBeam',usa_af1:'diamondBreak'
  };
  function patterns(def) {
    const moves=def.joint?def.moves.slice():def.raid?[]:def.world?Ops.deck(def):repertoires[def.pattern].slice();
    if (specials[def.id]) moves.push(specials[def.id]);
    if (D.FLIGHT_PLANS[def.id]) moves.push(...Object.keys(D.FLIGHT_PLANS[def.id]));
    return moves;
  }
  const directives=['wingLock','thunderRun','lastDirective'];
  function program(def) {
    const moves=patterns(def).concat('rage');
    if (def.id==='usa_af1') moves.push(...directives);
    if (def.id==='usa_sub') moves.push('launch');
    return moves;
  }
  function shuffle(b) {
    if (!b.deck.length) {
      b.deck=patterns(b.def);
      for (let i=b.deck.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [b.deck[i],b.deck[j]]=[b.deck[j],b.deck[i]];
      }
      if (b.deck[0]===b.attack) [b.deck[0],b.deck[1]]=[b.deck[1],b.deck[0]];
    }
  }
  function nextAttack(b) {
    shuffle(b);
    b.attack=b.deck.shift();
    return b.attack;
  }
  // The chin cannon is the last 72 pixels below the swivel on the
  // 512 × 768 Apache. The muzzle, moving sight and rounds use this pose.
  function chainGun(b) {
    const pivot=b.y+b.height*.399, turn=b.chinTurn||0;
    const kick=Math.max(0,1-(b.elapsed-(b.chinShot??-1))/.085);
    const length=b.height*.085-3*kick;
    return {x:b.x+length*Math.sin(turn),y:pivot+length*Math.cos(turn),pivot,turn,kick,length};
  }
  function trainChin(b,dt) {
    const sweep=b.chin;
    if (sweep && (!b.queue.length || b.elapsed>sweep.end+.07)) b.chin=null;
    const aim=b.chin?T.clamp((b.elapsed-sweep.start)/(sweep.end-sweep.start),0,1):0;
    const progress=b.chin?.reverse?1-Math.abs(2*aim-1):aim;
    const target=b.chin?sweep.bearing+sweep.sign*(progress-.5)*sweep.arc:0;
    const position=b.chinTurn||0;
    b.chinTurn=position+T.clamp(target-position,-3.6*dt,3.6*dt);
  }
  function apache(s,b,move) {
    const [left,right]=b.parts,chin=chainGun(b);
    const pods=[left,right].filter(p=>!p.dead);
    if (move==='hellfire' && pods.length) {
      // Only live launch rails participate. Losing one during lock also
      // cancels its shot, while missiles already in flight continue.
      pods.forEach((pod,i)=>payload(s,'hellfire',pod,.82+i*.42));
      b.timer=2.79;
    } else if (move==='rockets' && pods.length) {
      // First rack pins the snapshot. The opposite rack brackets the
      // likely escape lane. Each 3-rocket ripple uses its own live rail.
      if (b.round%2===0) pods.reverse();
      pods.forEach((pod,i)=>{
        const x=T.clamp(T.sight(s).x+(i?Math.sign(pod.x-b.x)*78:0),23,D.WIDTH-23);
        signal(s,'longbow',pod,x,T.sight(s).y,.76+.39*i,{mount:pod});
      });
      A.playEnemyLockOn();
      b.timer=2.27;
    } else {
      const sign=b.round%2?1:-1, count=b.exposed?8:6, arc=b.exposed?.67:.49;
      const lead=.39,step=.093;
      const bearing=T.clamp(Math.atan2(T.sight(s).x-b.x,Math.max(55,T.sight(s).y-chin.pivot)),-.83,.83);
      chinPass(s,b,lead,step*(count-1),bearing,sign,arc,count,328);
      A.signature('feed');
      b.timer=b.exposed?1.85:2.04;
    }
  }
  function submarine(s,b,move) {
    const [port,starboard,stern,core]=b.parts;
    const silos=[port,starboard].filter(p=>!p.dead);
    const bow=core;
    if (move==='launch') {
      // The review deck jumps straight to the last ten seconds of live play.
      b.launch=10;
      A.strike('warn',s.pace);
      return;
    }
    // Always leave the last four seconds targetable.
    if (move==='breach' && !(b.launch<7)) { submerge(s,b);return; }
    if (move==='silos' && silos.length) {
      for (const [i,p] of silos.entries()) {
        const side=p===port?-1:1;
        const h=payload(s,'cruise',p,.78+.46*i,side*18);
        // The missile clears the casing outboard, then hooks across the wake.
        h.bend=side*Math.min(89,side<0?p.x-16:D.WIDTH-16-p.x);
        h.arc=64;h.y1=T.clamp(h.y1+(i?48:-27),128,D.HEIGHT-42);
        h.fragments=b.exposed && i===silos.length-1?8:0;
      }
      if (!stern.dead) for (const [j,port] of stern.ports.entries())
        b.queue.push({part:stern,port,delay:.78+j*.37,emit:()=>{
          fan(s,port,3,183,.174,aim(s,port)+(j?-.18:.18),'cross');A.signature('torpedo');
        }});
      A.playEnemyLockOn();
      b.timer=2.33;
    } else if (move==='tubes') {
      // One tube fixes the last sonar return. The other covers the more
      // open flank. No homing after the white wake has committed.
      const open=T.sight(s).x>D.WIDTH*.5?-1:1;
      for (const [j,side] of [-open,open].entries()) {
        const h=payload(s,'torpedo',core,.65+j*.43,side*27);
        h.x1=T.clamp(T.sight(s).x+open*j*85,37,D.WIDTH-37);
        h.y1=T.clamp(T.sight(s).y+(j?-29:0),110,D.HEIGHT-37);
        h.bend=side*Math.min(64,side<0?h.x1-14:D.WIDTH-14-h.x1);
        h.flight=j?.96:1.07;h.radius=j?39:35;
      }
      A.signature('ping');
      b.timer=2.36;
    } else {
      fan(s,bow,b.exposed?9:7,212,.19,aim(s,bow),'cross');
      if (!stern.dead) for (const p of stern.ports) fire(s,p,aim(s,p),292);
      T.effect(s,'wave',bow.x,bow.y,'#6ff2ff',154,.56);
      A.signature('depth');
      b.timer=1.52;
    }
  }
  // Deferred shots take the muzzle's current coordinates, not the point
  // where the boss was when the card was drawn. A broken mount stops firing.
  function burst(b,part,n,step,emit,offset=0) {
    for(let j=0;j<n;j++) b.queue.push({delay:offset+j*step,part,emit:()=>emit(j,part)});
  }
  function chinPass(s,b,lead,span,bearing,sign,arc,n,speed,reverse=false) {
    b.chin={start:b.elapsed+lead,end:b.elapsed+lead+span,arc,sign,bearing,reverse};
    burst(b,b.parts[3],n,span/(n-1),j=>{
      if (reverse && j===Math.floor(n/2)) return;
      const gun=chainGun(b);
      fire(s,gun,Math.PI/2-gun.turn,speed,'cross');
      b.chinShot=b.elapsed;
      A.signature('chain',false,true);
    },lead);
  }
  function flankPass(s,b,lead,stagger,count,step,speed) {
    const guns=b.parts.slice(0,2).filter(p=>!p.dead);
    if (stagger && b.round%2) guns.reverse();
    guns.forEach((p,i)=>{
      const start=lead+i*stagger;
      p.sweep={start:b.elapsed+start,span:step*(count-1),side:p.index?-1:1};
      burst(b,p,count,step,j=>{
        fire(s,p,Math.PI/2-p.turn,speed,'cross');
        if (!j && (stagger || !i || guns[0].dead)) A.signature('chain');
      },start);
    });
  }
  function deckRun(s,b,side,delay) {
    const part=b.parts[2];
    if (part.dead) return;
    const port=part.ports[side>0?1:0];
    b.queue.push({part,port,delay,emit:()=>{
      const jet=spawn(s,'fighter',port.x,port.y,{model:'f35c',side,deckRun:true,bank:0,
        rail:{t:0,u:0,port},fire:.54,launched:true,hp:119*s.difficulty.hp});
      jet.startX=jet.x;jet.startY=jet.y;
      A.signature('catapult');
    }});
  }
  // One hardware-specific maneuver per US encounter. Every launch that
  // has not happened yet belongs to a breakable station or the main bore.
  function specialty(s,b,move,sign) {
    const W=D.WIDTH,H=D.HEIGHT, [left,right,inner,core]=b.parts;
    const sides=[left,right].filter(p=>!p.dead), hard=b.exposed;
    const lock=T.sight(s), x=T.clamp(lock.x,W*.24,W*.76), y=T.clamp(lock.y,H*.61,H*.91);
    const down=Math.PI/2;
    switch (move) {
      case 'hammerhead': {
        // Standoff pair, then a short chin-gun pass across their seam.
        for (const pod of sides) {
          const side=pod===left?-1:1, delay=side===sign?.81:1.31;
          const h=payload(s,'hellfire',pod,delay);
          h.x1=T.clamp(x+side*W*.234,43,W-43);h.y1=y;
          h.bend=-side*72;h.arc=12;h.flight=.94;
        }
        const bearing=T.clamp(Math.atan2(x-b.x,Math.max(90,y-chainGun(b).pivot)),-.67,.67);
        chinPass(s,b,.73,.61,bearing,sign,.66,hard?7:5,254);
        b.timer=2.83;A.signature('feed');break;
      }
      case 'flechette': {
        // Two forward airbursts. Each is aligned and fired independently.
        const {pivotX:ox,pivotY:oy}=tankGun(b);
        for (let j=0;j<2;j++) {
          const side=(j?1:-1)*sign;
          const h=payload(s,'shell',core,1.08+j*1.21);
          const depth=T.clamp(y-168,oy+200,Math.max(oy+201,H*.63));
          const bearing=Math.atan2(x+side*W*.135-ox,depth-oy);
          h.bearing=T.clamp(bearing,-.61,.61);
          h.x1=ox+Math.tan(h.bearing)*(depth-oy);h.y1=depth;
          h.bore=true;h.airburst=true;h.arc=0;h.flight=.31;
          h.notch=side*2;h.radius=25;h.life=.17;
        }
        if (hard) flankPass(s,b,1.33,.41,4,.152,215);
        b.timer=3.48;A.playEnemyLockOn();break;
      }
      case 'mineRun': {
        // Separate charges peel out of the wakes on the way to the two
        // flanks. The torpedoes leave a short passable corridor between them.
        for (const side of [-sign,sign]) {
          const h=payload(s,'torpedo',core,side===sign?1.24:.73,side);
          h.x1=W*(.5+side*.34);h.y1=H*.84;
          h.flight=1.31;h.bend=side*48;h.mines=hard?[.22,.51,.78]:[.28,.67];
        }
        if (!inner.dead) burst(b,inner,2,.4,j=>{
          const o=inner.ports[j];
          fan(s,o,3,204,.17,aim(s,o));
          A.signature('torpedo');
        },.72);
        b.timer=3.62;A.signature('ping');break;
      }
      case 'deckTrap': {
        // The jets start on real launch strips. Each pulls off the deck,
        // drops a live depth charge from its belly and banks out to sea.
        for (const [j,side] of [sign,-sign].entries()) deckRun(s,b,side,.17+j*.36);
        for (const gun of sides) burst(b,gun,4,.29,j=>{
          fordShot(s,gun,227+j*9,'cross');
          if (gun===sides[0] || sides[0].dead) A.signature('chain',false,true);
        },.69);
        burst(b,core,inner.dead?3:1,.52,()=>{
          fan(s,core,5,208,.197,aim(s,core));A.signature('barrage');
        },1.61);
        b.timer=3.87;A.signature('feed');break;
      }
      case 'forkBomb': {
        // Two separate bomb bays release one casing each. Split in
        // mid-air, then four children land on offset ground tracks.
        for (let j=0;j<2;j++) {
          const side=j?sign:-sign;
          const h=payload(s,'intercept',core,.85+j*.74);
          h.rail=side>0?1:0;h.x0=core.ports[h.rail].x;
          h.bayBomb=true;h.arc=0;h.flight=.56;
          h.x1=W*(.5+.221*side);h.y1=H*(.46+j*.095);h.radius=0;
          h.cluster=[-1,1].map(d=>({side:d,x:h.x1+W*.129*d,y:H*(.78+.096*d*side)}));
        }
        for (const p of sides) burst(b,p,3,.58,j=>{
          fan(s,p,j===1?5:3,219,.141,aim(s,p)+(1-j)*sign*.29,'cross');
          A.signature('intercept');
        },.42);
        b.timer=3.71;A.playEnemyLockOn();break;
      }
      case 'orbit': {
        // The wingmen take the two halves of a banked oval and separate
        // before the next pass. Both are vulnerable from rail release.
        for (const p of sides) b.queue.push({part:p,delay:.23,emit:()=>{
          const side=p===left?-1:1;
          spawn(s,'fighter',p.x,p.y,{hull:'p0',side,sortie:true,bank:0,
            orbit:{x:p.x,y:p.y},fire:.88,hp:162*s.difficulty.hp});
          T.effect(s,'muzzle',p.x,p.y,'#93ecff',25,.17,{angle:down});
          A.signature('drone');
        }});
        burst(b,core,3,.61,j=>{
          fan(s,core,sides.length?3:9,230,.15,aim(s,core)+sign*(1-j)*.32);
          A.signature('pulse');
        },.58);
        b.timer=3.63;break;
      }
      case 'relayBeam': {
        // The axial beam is split at the airborne mirrors. The pilot can
        // shoot either reflector to open its lane, even during discharge.
        for (const p of sides) {
          const side=p===left?-1:1;
          const e=spawn(s,'fighter',p.x,p.y,{model:'valkyrie',escort47:true,
            prism:{x:p.x,y:p.y},launched:true,side,bank:0,fire:99,hp:236*s.difficulty.hp});
          const base=W*(.5+side*.31),sweep=-side*W*.214;
          signal(s,'split',p,base,H,1.62,{signature:true,mount:p,reflector:e,beamGun:core,
            line:true,life:.89,duration:.89,radius:10,base,sweep});
          A.signature('drone');
        }
        burst(b,core,hard?4:3,.463,j=>{
          const gap=6+sign*(j-1)*2;
          for(let i=0;i<13;i++) {
            if (Math.abs(i-gap)<=(sides.length?1:0)) continue;
            const dx=(i+.5)*W/13-core.x, dy=H*.82-core.y;
            fire(s,core,Math.atan2(dy,dx),193*Math.hypot(dx,dy)/Math.max(90,dy),'cross');
          }
          A.signature('induction');
        },.39);
        b.timer=3.65;A.playEnemyLockOn();break;
      }
      case 'diamondBreak': {
        // A flypast assembles above the command aircraft, banks out in
        // pairs and fires as it breaks. The live engines close the flanks.
        b.nextGuard=b.elapsed+4.68;b.lastGuard=b.elapsed;
        for (let j=0;j<4;j++) {
          const side=j===1?-1:j===2?1:j?sign:-sign;
          const u=[0,-1,1,0][j], depth=[0,1,1,2][j];
          spawn(s,'fighter',W*(.5+u*.116),-46-depth*64,{
            model:'blue_angel',launched:true,bank:0,side,diamond:{u,depth},
            fire:1.18+.27*depth,hp:102*s.difficulty.hp});
        }
        for (const p of sides) {
          const side=p===left?-1:1,base=W*(.5+side*.436),sweep=-side*W*.246;
          signal(s,'split',p,base,H,1.94,{signature:true,mount:p,line:true,
            life:1.01,duration:1.01,radius:12,base,sweep});
        }
        burst(b,core,3,.51,j=>{
          fan(s,core,hard?7:5,221,.152,aim(s,core)+(1-j)*.48*sign,'cross');
          A.signature('barrage');
        },.31);
        b.timer=4.21;A.signature('diamond');break;
      }
    }
  }
  function extraAttack(s,b,move,v,sign) {
    const [left,right,engine,core]=b.parts, hard=b.exposed;
    const sides=[left,right].filter(p=>!p.dead);
    const barrels=sides.length?sides:[core];
    const down=Math.PI/2;
    const flare=(p,size=23)=>T.effect(s,'burst',p.x,p.y,'#ffed92',size,.19);
    switch(move) {
      case 'flanks': {
        if (!sides.length) {
          const bore=tankGun(b);
          fan(s,bore,5,v*.89,.16,down-b.barrel);
          b.kick=.32;A.signature('shrapnel',true);
        } else {
          flankPass(s,b,.32,0,hard?8:6,.143,v*.95);
        }
        b.timer=1.91;break;
      }
      case 'salvoArc': {
        // Use the tank's movable bore even for the lofted shells.
        const n=hard?4:3, {pivotX:x,pivotY:y}=tankGun(b);
        const middle=T.clamp(T.sight(s).x,D.WIDTH*.385,D.WIDTH*.615);
        for(let j=0;j<n;j++) {
          const offset=(j-(n-1)/2)*sign;
          const h=payload(s,'shell',core,.68+.50*j);
          h.x1=middle+offset*Math.min(89,D.WIDTH*.2);
          h.y1=T.clamp(T.sight(s).y+offset*32,y+210,D.HEIGHT-48);
          h.bore=true;h.radius=46;
          h.bearing=Math.atan2(h.x1-x,h.y1-y);
          if (!j) b.aim=h.bearing;
          // Altitude is toward the viewer, never back along the tube.
          // A top-down line with a rising and falling scale reads as a loft.
          h.loft=true;h.arc=0;h.flight=.84;
        }
        A.playEnemyLockOn();b.timer=3.27;break;
      }
      case 'canister':
        b.canister=Array.from({length:hard?3:2},(_,j)=>-sign*(j-.5)*.39);
        burst(b,core,b.canister.length,.39,j=>{
          const p=tankGun(b);
          const m=fire(s,p,down-p.angle,204,'mine');
          b.canister.shift();
          m.fuse=.48+j*.14;m.count=hard?16:12;
          b.kick=.3;flare(p,41);A.signature('cannon',true);
        },.20);
        b.timer=2.52;break;
      case 'deckVLS': {
        const launchers=engine.dead?[core]:[engine];
        for(let j=0;j<4;j++) {
          const port=launchers[j%launchers.length],side=j%2?-1:1;
          const h=payload(s,'cruise',port,.58+j*.19,sign*(j-1.5)*34);
          if(port===engine) h.rail=j%2;
          h.bend=side*89;h.arc=155;h.radius=36;
        }
        b.timer=2.64;A.playEnemyLockOn();break;
      }
      case 'ciws': {
        const count=hard?12:9, step=.101;
        barrels.forEach((p,i)=>{
          const lead=.38+.18*i, side=p===left?1:-1;
          if (p!==core) {
            const center=Math.atan2(T.sight(s).x-p.x,Math.max(120,T.sight(s).y-p.y));
            p.track={center,side,start:b.elapsed+lead,end:b.elapsed+lead+(count-1)*step};
          }
          burst(b,p,count,step,j=>{
            if (p===core) fire(s,p,down+sign*(j/(count-1)-.5)*1.13,v*.95,'cross');
            else fordShot(s,p,v*.95,'cross');
            if (!i || barrels[0].dead) A.signature('chain',false,true);
          },lead);
        });
        b.timer=2.61;A.signature('feed');break;
      }
      case 'overwatch':
        if(!engine.dead) burst(b,engine,4,.32,j=>{
          const i=j%2;
          sortie(s,engine.ports[i],i?1:-1,'hornet');flare(engine.ports[i]);
        });
        burst(b,core,3,.44,j=>fan(s,core,hard?5:3,v*.71,.24,down+sign*(j-1)*.46,'cross'));
        b.timer=2.82;A.signature('catapult');break;
      case 'pods':
        for(const p of barrels) burst(b,p,hard?5:4,.22,j=>{
          const dir=p===right?1:-1;
          const m=fire(s,p,aim(s,p)+dir*(.53-.24*j),v*.81,'rocket');
          m.steer=.43;flare(p);
          if (j%2) A.signature('rocket');
        },.18);
        burst(b,core,3,.38,j=>{
          const o=core.ports[j%2];
          fan(s,o,3,v*.8,.17,aim(s,o));
        },.32);
        b.timer=2.22;A.signature('rocket');break;
      case 'carpetRun':
        for (let j=-2;j<=2;j++) {
          const h=payload(s,'intercept',core,1.02+j*.205,0);
          h.rail=(Math.abs(j)+(sign<0?1:0))%2;
          h.x0=core.ports[h.rail].x;
          h.bayBomb=true;
          if (!j) h.fragments=hard?12:9;
          h.x1=D.WIDTH*(.5+sign*j*.192);
          h.y1=T.clamp(T.sight(s).y+j*24,110,D.HEIGHT-20);
          h.radius=Math.min(38,D.WIDTH*.085);h.arc=0;
        }
        // Stagger the outboard cover across the bomb train. Each pod
        // has its own release, so destroying it leaves a usable opening.
        for (const [i,p] of sides.entries()) burst(b,p,2,.48,j=>{
          const a=aim(s,p)+(j?0:(i?1:-1)*.145);
          fan(s,p,3,v*.75,.14,a);
        },.42+i*.28);
        b.timer=2.86;A.playEnemyLockOn();break;
      case 'scatter':
        for(const p of barrels) burst(b,p,2,.37,j=>{
          const a=down+(p===left?-1:1)*(j?.16:-.37);
          const m=fire(s,p,a,167,'mine');
          m.fuse=.67+.44*j;m.count=hard?15:12;m.canister=true;flare(p);
        });
        burst(b,core,3,.32,j=>{
          const o=core.ports[j%2];
          fan(s,o,3,v*.82,.19,aim(s,o));
        },.37);
        b.timer=2.52;A.signature('bomb');break;
      case 'twist':
        burst(b,core,hard?15:12,.105,j=>{
          for(const d of [-1,1]) {
            const wing=d<0?left:right, p=wing.dead?core:wing;
            fire(s,p,down+d*.83*Math.sin(.47*j),v*(.68+j*.013),'cross');
            if(j%3===0) flare(p,18);
          }
          if(j%5===4) fire(s,core,aim(s,core),v*1.14);
        });
        b.timer=2.58;A.signature('pulse');break;
      default: return false;
    }
    return true;
  }
  // Hull wear already accounts for critical hits and broken engines.
  // Insert one move at a time, keeping the ordinary shuffle bag intact.
  function commandOrder(b) {
    const unlocked=b.wear||0, seen=b.directivesSeen||0;
    if (unlocked>seen) {
      b.directivesSeen=seen+1;
      b.nextDirective=b.round+3;
      return directives[seen];
    }
    if (unlocked && b.round>=b.nextDirective) {
      b.nextDirective=b.round+(unlocked===3?3:4);
      b.rotation=((b.rotation??-1)+1)%unlocked;
      return directives[b.rotation];
    }
  }
  // Fury launches physical, shootable wingmen. Once detached a wingman
  // banks out, paints its own firing lane, rakes it and exits in a dive.
  // The carrier's destroyed rail never spawns another drone.
  function furyLaunch(s,rail,row,relay=false) {
    if (rail.dead) return;
    const side=rail.index?1:-1, flank=side;
    const lane=D.WIDTH*(.5+flank*(row%2?.229:relay?.396:.355));
    const y=D.HEIGHT*(.34+.103*(row%2));
    spawn(s,'fighter',rail.x,rail.y,{hull:'p0',side,sortie:true,bank:0,
      relay:{x0:rail.x,y0:rail.y,lane,y,flank,hot:relay || row===0},fire:row%2?.99:.78,
      hp:(relay?204:138)*s.difficulty.hp});
    T.effect(s,'muzzle',rail.x,rail.y,'#ffc34c',25,.16,{angle:Math.atan2(y-rail.y,lane-rail.x)});
    A.signature('drone');
  }
  function flyRelay(s,e,dt) {
    const a=e.relay, u=T.clamp(e.age/.74,0,1), t=u*u*(3-2*u);
    const age=e.age-.74;
    if (age<0) {
      e.x=a.x0+(a.lane-a.x0)*t;
      e.y=a.y0+(a.y-a.y0)*t+Math.sin(u*Math.PI)**2*28;
      e.bank=-a.flank*.93*Math.sin(Math.PI*u);
    } else {
      // Launch velocity falls to zero. Start the departing bank at zero
      // too, so neither slope nor position jumps on the handover.
      const clock=Math.max(0,age-.47);
      e.x+=dt*(-a.flank)*186*Math.sin(Math.min(clock*3,Math.PI/2));
      e.y+=dt*(Math.min(age,.25)*65+Math.min(clock/.69,1)*310);
      e.bank=a.flank*Math.min(clock*1.5,.59);
    }
    e.fire-=dt;
    lineUp(s,e);
    if (e.fire<=0) {
      const heading=aim(s,unitMuzzle(e));
      if (s.review || T.lost(s) || e.y<T.sight(s).y-52) {
        if (a.hot) fan(s,e,3,225,.166,heading,'cross');
        else fire(s,e,heading,284);
        A.signature('intercept');
      }
      e.fire=99;
    }
  }
  function fury(s,b) {
    const [left,right,mid,core]=b.parts, ports=[left,right].filter(p=>!p.dead);
    const move=nextAttack(b), sign=b.round++%2?1:-1, hard=b.exposed;
    const down=Math.PI/2;
    if (move==='orbit') return specialty(s,b,move,sign);
    if (move==='escort') {
      for (const p of ports) burst(b,p,2,.51,j=>furyLaunch(s,p,j),.14);
      burst(b,core,2,.67,j=>{
        fan(s,core,ports.length?3:7,227,.172,aim(s,core)+(j-1)*sign*.23);
        A.signature('barrage');
      },.32);
      b.timer=3.14;
    } else if (move==='helix') {
      // Inner rails braid a pair of ribbons. The nose re-acquires
      // separately, making holding one edge less effective.
      const source=mid.dead?core:mid;
      burst(b,source,hard?12:10,.128,j=>{
        for(const dir of [-1,1]) {
          const p=source.ports[source===mid&&dir>0?1:0];
          const a=down+dir*.72*Math.sin(j*.61)*sign;
          fire(s,p,a,201+j*2,'cross');
        }
        if (!(j%4)) A.signature('pulse');
      },.17);
      burst(b,core,2,.99,()=>fire(s,core,aim(s,core),271),.42);
      b.timer=3.04;
    } else {
      b.turn={time:0,dir:sign,cross:true};
      for (const [i,p] of ports.entries()) burst(b,p,4,.264,j=>{
        const side=p.index?1:-1;
        const a=Math.atan2(D.HEIGHT*.85-p.y,D.WIDTH*(.5-side*(.38-.142*j))-p.x);
        fan(s,p,2,226+j*13,.159,a,'cross');
        if (!i || ports[0].dead) A.signature('intercept');
      },.32+.13*i);
      burst(b,core,2,.97,()=>fire(s,core,aim(s,core),260),.29);
      b.timer=2.87;
    }
  }
  function commandSalvo(s,b,move,sign) {
    if (directives.includes(move)) {
      if (s.review) {
        b.wear=directives.indexOf(move)+1;
        b.peelAt=s.time;
        b.exposed=b.wear>1;
      }
      return heavy.directive(s,b,move,sign);
    }
    const [left,right,inner,core]=b.parts, W=D.WIDTH, H=D.HEIGHT;
    const guns=[left,right].filter(p=>!p.dead);
    const ports=guns.length?guns:[core];
    const delay=(part,time,emit)=>b.queue.push({part,delay:time,emit});
    const hot=b.exposed, speed=hot?238:202;
    const down=Math.PI/2;
    b.timer=hot?2.48:2.87;
    if (move==='honorGuard') {
      // Fighters dive in from the edge of the formation, not the fuselage.
      blueAngels(s,b,true);
      fan(s,core,5,speed,.16,aim(s,core));
      // A pair of escort lanes crosses the turbine fire. Alternate
      // engines and re-lock the nose only after the saluting pair passes.
      if (!inner.dead) burst(b,inner,3,.29,j=>{
        const o=inner.ports[j%2];
        fan(s,o,5,speed+15,.139,aim(s,o)+(j-1)*sign*.21,'cross');
        A.signature('induction');
      },.34);
      burst(b,core,2,.48,()=>fan(s,core,5,speed*.93,.175,aim(s,core)),1.13);
      A.signature('escort');
    } else if (move==='redline') {
      for (const p of ports) for (const j of [0,1]) {
        const flank=p===core?sign:p===left?-1:1;
        const base=W*(.5+flank*(j?.31:-.29));
        signal(s,'split',p,base,H,1.35+j*1.29,
          {signature:true,mount:p,line:true,life:.49,duration:.49,radius:11,pending:!!j,
            base,sweep:flank*W*(j?-.133:.157),showAt:.67});
      }
      A.playEnemyLockOn();
      b.timer=3.15;
    } else if (move==='salute') {
      // Three groups of seven, with a fresh lock between salvos.
      for (let j=0;j<3;j++) {
        const p=ports[j%ports.length];
        delay(p,.18+j*.48,()=>{
          const bearing=aim(s,p);
          // A distinct charge, a ripple of seven, then a clean pause.
          fan(s,p,7,speed+16*j,.126,bearing,'cross');
          T.effect(s,'spark',p.x,p.y,'#ffd881',30,.16);
          A.signature('barrage');
        });
      }
    } else if (move==='skyNet') {
      for (let j=0;j<4;j++) {
        const p=ports[j%ports.length];
        const h=payload(s,'intercept',p,.84+.43*j);
        h.x1=W*(.5+sign*[-.32,.32,-.105,.105][j]);
        h.y1=T.clamp(T.sight(s).y+(j<2?-45:44),H*.55,H-44);
        h.bend=(j%2?1:-1)*sign*65;
        if (j===3 || (hot && !j)) h.fragments=10;
      }
      burst(b,core,3,.51,()=>fan(s,core,3,speed,.206,aim(s,core)),.32);
      A.playEnemyLockOn();
      b.timer=3.6;
    } else if (move==='engineWash') {
      const motor=inner.dead?core:inner;
      for (let j=0;j<9;j++) delay(motor,.09+j*.157,()=>{
        motor.ports.forEach((p,i)=>{
          const a=down+(i?1:-1)*sign*(j-4)*.162;
          fan(s,p,hot?3:2,speed,.49,a,'cross');
        });
        if (!(j%3)) A.signature('pulse');
      });
    } else {
      // The starboard/port nacelles illuminate in the direction in
      // which the gap will travel. Space the curtain in screen coordinates.
      const rowY=H*.86;
      for (let j=0;j<4;j++) delay(core,.16+j*.42,()=>{
        const gap=7+sign*[3,1,-1,-3][j], dy=rowY-core.y;
        for(let i=-1;i<=15;i++) {
          if (Math.abs(i-gap)<=1) continue;
          const dx=(i+.5)*W/15-core.x;
          const a=Math.atan2(dy,dx);
          fire(s,core,a,185*Math.hypot(dx,dy)/dy,'cross');
        }
        A.signature('curtain');
      });
      b.timer=2.91;
    }
  }
  function salvoUSA(s,b) {
    const [left,right,engine,core]=b.parts, n=b.round++, hard=b.exposed;
    const v=254+s.threat*12, H=D.HEIGHT, W=D.WIDTH;
    const sign=n%2?1:-1, move=nextAttack(b);
    if (move===specials[b.def.id]) return specialty(s,b,move,sign);
    if (b.def.pattern==='executive') return commandSalvo(s,b,move,sign);
    if (extraAttack(s,b,move,v,sign)) return;
    if (b.def.pattern==='virginia') submarine(s,b,move);
    else if (b.mid) apache(s,b,move);
    else if (b.def.pattern==='cannon') {
      if (move==='triple') {
        // A single moving bore, three separately fused rounds. Snapshot the
        // center lane; the player can move between the marked impact circles.
        const {pivotX:x,pivotY:y}=tankGun(b);
        const center=T.clamp(T.sight(s).x,W*.35,W*.65);
        const depth=T.clamp(T.sight(s).y,Math.min(y+205,H-55),H-44);
        for (const side of [-sign,0,sign]) {
          const h=payload(s,'triple',core,.92+(1+side*sign)*.51);
          h.x1=T.clamp(center+side*W*.255,44,W-44);
          h.y1=depth-Math.abs(side)*21;
          h.radius=41;h.arc=0;h.bore=true;h.direct=true;
          h.bearing=Math.atan2(h.x1-x,h.y1-y);
          h.flight=(Math.hypot(h.x1-x,h.y1-y)-179*b.width/254)/652;
        }
        b.aim=s.hazards.find(h=>h.direct).bearing;
        b.timer=3.08;A.playEnemyLockOn();return;
      }
      if (move==='cannon') {
        const {pivotX:x,pivotY:y}=tankGun(b);
        b.aim=T.clamp(Math.atan2(T.sight(s).x-x,Math.max(110,T.sight(s).y-y)),-.84,.84);
        signal(s,'cannon',tankGun(b),x+Math.tan(b.aim)*(H-y),H,.95);
        b.timer=hard?1.52:1.95;
      } else {
        const muzzle=tankGun(b);
        fan(s,muzzle,hard?9:7,v*.85,.18,Math.PI/2-b.barrel);
        b.kick=.27;
        A.signature('shrapnel',true);
        b.timer=hard?1.04:1.42;
      }
    } else if (b.def.pattern==='carrier') {
      if (!engine.dead) {
        const both=move==='catapult' || hard && n%2===0;
        for (const [i,side] of [-1,1].entries()) {
          if (both || side===sign) sortie(s,engine.ports[i],side,'hornet');
        }
      }
      if (move==='reactor') {
        const center=T.clamp(T.sight(s).x,W*.27,W*.73);
        const reach=W*(hard?.29:.225), duration=.92;
        const start=center+sign*reach, end=center-sign*reach;
        signal(s,'carrier',core,start,H,1.06,
          {start,end,duration,life:duration,radius:hard?15:12,mount:core});
        A.lightSound('reactor');
        b.timer=2.27;
      } else {
        for (const turret of [left,right]) if (!turret.dead) {
          fordShot(s,turret,v+34);
        }
        if (move==='broadside') fan(s,core,hard?9:7,v*.84,.23,Math.PI/2+sign*.18,'cross');
        else fan(s,core,3,v,.19,aim(s,core));
        A.signature(move);
        b.timer=hard?1.06:1.42;
      }
    } else if (b.def.pattern==='pincer') {
      if (move==='ghost') {
        // Drop a pair of decoys from the visible bays before climbing.
        // Their timed airbursts keep the first seconds of the pass live.
        for (const [i,o] of core.ports.entries()) {
          const a=Math.atan2(H*.63-o.y,W*(i?.69:.31)-o.x);
          const m=fire(s,o,a,176,'mine');
          m.fuse=.94+.21*i;m.count=hard?13:10;m.canister=true;
          T.effect(s,'muzzle',o.x,o.y,'#ffad62',29,.14,{angle:a});
        }
        b.cloak={age:0};
        A.signature('vanish');
        b.timer=4.24;
        return;
      }
      if (move==='pincer') {
        for (const p of [left,right]) if (!p.dead) {
          signal(s,'pincer',p,b.x-(p.x-b.x)*.68,H,.79,{mount:p});
        }
      } else {
        // Each half of the wing owns a bank of lanes. The opening
        // moves across the screen on the second and third passes.
        for (const [i,p] of [left,right].entries()) if (!p.dead) {
          burst(b,p,3,.39,j=>{
            const skip=5+sign*(j-1)*2;
            for (let k=i*6;k<(i+1)*6;k++) {
              if (k===skip || k===skip+1) continue;
              const dx=(k+.5)*W/12-p.x,dy=H*.865-p.y;
              fire(s,p,Math.atan2(dy,dx),218*Math.hypot(dx,dy)/dy,'cross');
            }
            if (!i || left.dead) A.signature('curtain');
          },.21);
        }
      }
      if (!engine.dead) for (const o of engine.ports) fire(s,o,aim(s,o),v+32);
      const bay=core.ports[n%2];
      fan(s,bay,hard?5:3,v,.21,aim(s,bay));
      // Force a second dodge after the crossing, even with both wings lost.
      burst(b,core,2,.36,j=>{
        const o=core.ports[(j+n+1)%2];
        fan(s,o,3,v*.91,.168,aim(s,o));
        A.signature('feed');
      },move==='pincer'?.88:1.09);
      A.signature('curtain');
      b.timer=hard?2.15:2.45;
    } else {
      if (move==='split') return signature(s,b,move);
      if (move==='pulse') return signature(s,b,move);
      if (move==='meteor') return signature(s,b,move);
      b.phase=hard?3:move==='escort'?2:1;
      if (move==='escort') {
        sortie(s,left,-1,'valkyrie'); sortie(s,right,1,'valkyrie');
      }
      if (move==='escort') {
        // Let the two wingmen pass the nose before the axial gun opens.
        burst(b,core,hard?3:2,.41,j=>{
          fan(s,core,5,v*.87,.208,aim(s,core)+(j-1)*sign*.18);
          A.signature('induction');
        },.37);
        if (!engine.dead) burst(b,engine,2,.49,j=>{
          for (const o of engine.ports) fire(s,o,aim(s,o),v+18);
        },.53);
        b.timer=2.54;
      } else {
        // The flanks rake inward while the nose walks up the center.
        // Keep the center gun after wing damage without rebuilding a wing.
        for(const p of [left,right]) if(!p.dead) burst(b,p,5,.18,j=>{
          const side=p===left?-1:1;
          const a=Math.atan2(H*.85-p.y,W*(.5+side*(.426-.16*j))-p.x);
          fan(s,p,2,v*.76,.108,a,'cross');
        },.24);
        burst(b,core,hard?4:3,.385,j=>{
          fan(s,core,hard?7:5,v*.78,.178,aim(s,core)+sign*(j-1)*.115);
          A.signature('induction');
        },.33);
        b.timer=2.65;
      }
      A.signature(move);
    }
    if (s.hazards.length) A.playEnemyLockOn();
  }

  // Fujian is seen from overhead. The three tracks end at the painted arrows.
  function locateDeck(b) {
    const w=b.width=Math.min(282,D.WIDTH*.60);
    const h=b.height=w*1.5;
    b.x=D.WIDTH/2+Math.sin(b.age*.7)*Math.min(95,(D.WIDTH-w)*.46);
    b.y=h*.38+8*Math.sin(b.age*1.6)-Math.max(0,1-b.age/1.15)**2*h;
    const tracks=[-.13,.13,0,0,-.405,.405];
    for (const p of b.parts) {
      p.x=b.x+w*tracks[p.index];
      p.y=b.y+h*(p.index>3 ? .045 : p.index===3 ? .405 : .298);
      p.r=p.index===3?18:w*.057;
      p.ports.length=1;
      Object.assign(p.ports[0],{x:p.x,y:p.y});
    }
  }
  function deckSalvo(s,b) {
    const move=nextAttack(b),flip=Math.random()<.5,hard=b.exposed;
    const order=flip?[1,2,0]:[0,2,1];
    b.round++;
    b.launches=[];
    // Each pass leaves at least one outer corridor open.
    const queue=(rail,after,lane,cross=false)=>{
      if (!b.parts[rail].dead) b.launches.push({rail,after:after*D.BOSS_WARNING,lane,cross});
    };
    if (move==='lattice') {
      for(const rail of [0,1,2]) queue(rail,.85,[.17,.83,.5][rail]);
      queue(2,1.56,flip?.64:.36,true);
    } else if(move==='stagger') {
      for(let j=0;j<5;j++) {
        const rail=j%2?order[0]:order[2];
        queue(rail,.6+j*.36,.5+(flip?1:-1)*(j-2)*.175,j%2===1);
      }
    } else if(move==='gunline') {
      queue(2,1.56,.5);
      for(const p of b.parts.slice(4)) if (!p.dead) burst(b,p,6,.18,j=>{
        const o={x:p.x,y:p.y+16},dir=p.index===4?1:-1;
        fan(s,o,2,244,.15,Math.PI/2+dir*(j-3)*.19,'cross');
        T.effect(s,'burst',o.x,o.y,'#fff2af',22,.17);
      });
      A.signature('broadside');
    } else if (move==='relay') {
      order.forEach((rail,i)=>queue(rail,.74+i*.51,[.25,.75,.5][rail]));
    } else if (move==='scissors') {
      queue(0,.78,.74,true);queue(1,1.12,.26,true);queue(2,1.84,.5);
    } else {
      const outside=order[0];
      for (const delay of [.8,1.57]) {
        queue(outside,delay,flip?.82:.18);
        queue(2,delay+.22,flip?.57:.43);
      }
      queue(order[2],2.12,flip?.19:.81,true);
    }
    if (b.launches.length) A.playEnemyLockOn();
    if ((hard && move!=='gunline') || !b.launches.length) {
      // Twin sponsons are independent from the catapult circuits.
      const side=flip?1:-1;
      const guns=b.parts.slice(4).filter(p=>!p.dead);
      for (const p of guns) {
        const gun={x:p.x,y:p.y+16};
        fan(s,gun,Math.sign(p.x-b.x)===side?4:2,228,.2,aim(s,gun),'cross');
      }
      if (guns.length) A.signature('broadside');
    }
    b.timer=b.launches.length?(hard?2.58:3.05):1.34;
  }
  function launchDeck(s,b,dt) {
    if (!b.launches) return;
    b.launches=b.launches.filter(q=>{
      const port=b.parts[q.rail];
      if (port.dead) return false;
      q.after-=dt;
      if (q.after>0) return true;
      const lane=T.clamp(b.x+(q.lane-.5)*Math.min(D.WIDTH,590),26,D.WIDTH-26);
      spawn(s,'fighter',port.x,port.y,{emals:true,hull:'cnDeck',startX:port.x,lane,cross:q.cross,
        speed:b.exposed?269:229,fire:q.cross?.46:.58,hp:90*s.difficulty.hp});
      T.effect(s,'spark',port.x,port.y,'#ffde68',23,.2);
      A.signature('emals');
      return false;
    });
  }
  function locate(b) {
    if (b.def.orbital) return O.locate(b);
    if (b.def.pattern==='emals') return locateDeck(b);
    if (b.def.world) return Ops.locate(b);
    locateUSA(b);
  }
  function rearAmbush(s,b) {
    // No stray shots or stale locks across the change of view. The pose
    // runs on the fixed combat clock, so pause and review seek are exact.
    T.clear(s);s.ray=s.notice=null;s.shots=[];s.effects=[];
    b.cloak=b.ambush=null;b.breakAway=false;
    b.turnCut={age:0,x:s.player.x/D.WIDTH,y:s.player.y/D.HEIGHT};
    b.attack='rage';b.round++;
    s.player.motion=null;
    A.signature('vanish');
    if (s.review) s.reviewed.at(-1).moves.push('rage');
  }
  function turnStep(s,b,dt) {
    const a=b.turnCut,prev=a.age,p=s.player;
    a.age+=dt;s.time+=dt;s.scroll+=dt*s.map.speed*.47;
    if(p.shield>0) p.shield=Math.max(0,p.shield-dt);
    p.safe=Math.max(0,p.safe-dt);
    if (prev<.54 && a.age>=.54) A.signature('six');
    if (prev<.86 && a.age>=.86) A.signature('overtake');
    const u=T.clamp((a.age-1.08)/.94,0,1);
    const dst=Math.min(.18,a.y*.63);
    p.y=Math.max(36,D.HEIGHT*(a.y+(dst-a.y)*u*u*(3-2*u)));
    if (a.age<D.REAR_CUT) return;
    // From this point all world coordinates are relative to the pilot's
    // forward direction. The HUD and the terrain remain in screen space.
    b.turnCut=null;b.rear=true;b.age=1.15;
    p.y=D.HEIGHT-p.y;p.entry=0;p.safe=Math.max(p.safe,.66);
    for (const item of s.items) {item.y=D.HEIGHT-item.y;item.vy*=-1;}
    locate(b);
    heavy.salvo(s,b);
    b.ragedExposed=true;b.sinceRage=0;b.nextRage=Infinity;
    b.deck=b.deck.filter(move=>move!=='rage');
  }
  function salvo(s,b) {
    if (b.deck[0]==='rage') {
      b.deck.shift();
      if (b.def.id==='usa_raptor_mid' && (b.exposed || s.review) && !b.rear) {
        rearAmbush(s,b);return;
      }
      b.attack='rage';b.round++;
      if (b.def.orbital) orbital.salvo(s,b,'rage',b.round%2?1:-1);
      else if (b.def.raid && !b.def.joint) heavy.raid(s,b,'rage',b.round%2?1:-1);
      else heavy.salvo(s,b);
      if (b.def.id==='usa_ford') trainFord(s,b,0);
      b.nextRage=b.elapsed+(b.exposed?8:12)+(b.mid?1.4:0);
      b.sinceRage=0;
      b.ragedExposed=b.exposed;
      if (s.review) s.reviewed[s.reviewed.length-1].moves.push(b.attack);
      return;
    }
    b.sinceRage=(b.sinceRage||0)+1;
    shuffle(b);
    if (D.FLIGHT_PLANS[b.def.id]?.[b.deck[0]]) {
      const move=nextAttack(b),sign=b.round++%2?1:-1;
      if (b.def.orbital) orbital.salvo(s,b,move,sign);
      else if (b.def.raid && !b.def.joint) heavy.raid(s,b,move,sign);
      else heavy.maneuver(s,b,move,sign);
    } else if (b.def.pattern==='emals') deckSalvo(s,b);
    else if (b.def.id==='usa_fury') fury(s,b);
    else if (b.def.world) field.salvo(s,b);
    else salvoUSA(s,b);
    // Leave the complete cloak and attack animation intact. Shorter gaps
    // cannot discard a pending salvo even at the highest playback speed.
    if (!b.cloak && !b.run && !b.def.orbital) {
      // Continuous beams / cloak / scripted finale have their own clock.
      b.timer*=.88;
      if (b.tempo && !directives.includes(b.attack)) b.timer*=b.tempo.pause*(b.exposed?.93:1);
    }
    if (s.review) s.reviewed[s.reviewed.length-1].moves.push(b.attack);
  }
  // Review mode demonstrates the complete attack deck without altering HP
  // in the live game. Give the last missile/cloak time to finish before exit.
  function review(s,b) {
    if (b.round>=b.exposeAt) b.exposed=true;
    if (b.deck.length || b.launch!=null) return;
    if (b.timer>0 || b.cloak || b.launches?.length || b.queue.length || s.hazards.length ||
        s.enemies.some(e=>e.role && !e.dead)) return;
    b.exitAt??=b.elapsed+1.06;
    if (b.elapsed>=b.exitAt) T.hit(s,b.parts[3],b.parts[3].max);
  }
  // The launch is a fictional US-only fail state. In review it is a
  // seekable finale with exactly the same timeline and no loss of progress.
  function startStrike(s,b) {
    T.clear(s);
    b.cloak=null;
    // Keep the impact in the playfield even if the pilot hugs an edge.
    const px=s.player.x/D.WIDTH,py=s.player.y/D.HEIGHT;
    s.strike={age:0,x:b.x/D.WIDTH,y:b.y/D.HEIGHT,
      impactX:.5+(px-.5)*.52,impactY:T.clamp(py-.21,.30,.68)};
    s.player.safe=s.player.shield=s.player.entry=0;
    s.skills=[]; s.mirror=s.lightLock=s.player.lastSeen=null; s.ultimateTime=0; s.hitStop=null;
    s.player.descent=0;
    s.ray=null;s.shots=[];s.effects=[];s.notice=null;
    s.enemies=[];s.items=[];
    A.strike('launch',s.pace);
  }
  function strike(s,dt) {
    const k=s.strike, old=k.age;
    k.age+=dt;
    const step=D.seaTime(k.age)-D.seaTime(old);
    s.time+=step;s.scroll+=step*s.map.speed*.18;
    for (const [t,sound] of [[.56,'dive'],[1.43,'fall'],[D.VIRGINIA.impact,'blast'],[3.32,'surf'],[5.36,'echo']]) {
      if (old<t && k.age>=t) A.strike(sound,s.pace);
    }
    if (k.age<D.VIRGINIA.end) return;
    if (!s.review) {
      s.victory=false;s.defeat='nuclear';s.mode='result';
      return;
    }
    s.strike=null;
    // A submerged boat has left the arena. Do not play a second wreck over
    // the blast or send a preview user back to the start of the operation.
    s.boss=null; s.midDefeated=true;s.phase='wave';s.clock=s.sector.midAt;
    s.player.safe=2;s.player.entry=.45;
    A.setBgmIntensity('normal');
  }
  function bossMotion(s,dt) {
    const b=s.boss;
    if (b.dead) return;
    b.age+=dt;b.elapsed+=dt; b.timer-=dt; b.shed=Math.max(0,b.shed-dt);
    b.shock=Math.max(0,(b.shock||0)-dt);
    if (b.rage && b.elapsed>=b.rage.end) b.rage=null;
    if (b.tempo && b.exposed) b.overheatAt??=b.elapsed;
    if (b.launch!=null && !s.hitStop?.terminal && (!s.ultimateTime || s.lightLock)) {
      const before=b.launch;
      // Snap away accumulated frame error so the HUD and alarm switch at exactly 10 s.
      const remaining=Math.max(0,b.launch-dt);
      const quarter=Math.round(remaining*4)/4;
      b.launch=Math.abs(remaining-quarter)<1e-8?quarter:remaining;
      if (b.launch<1e-8) {startStrike(s,b);return;}
      // Cross thresholds on the same simulation clock as launch. Never queue future beeps.
      if (b.launch<=10) {
        const rate=b.launch<=2?4:b.launch<=5?2:1;
        if (Math.ceil(before*rate)!==Math.ceil(b.launch*rate))
          A.strike(rate===1?'warn':rate===2?'alarm':'critical',s.pace);
      }
    }
    for (const p of b.parts) p.flash=Math.max(0,p.flash-dt);
    if (b.def.world) field.update(s,b,dt);
    else if (b.def.country!=='USA') field.flush(s,b,dt);
    if (b.cloak?.type==='deep') {
      const c=b.cloak;
      if ((c.age+=dt)>=c.delay+1.14) b.cloak=null;
    }
    if (b.def.orbital) b.travel+=dt;
    if (mounts[b.def.pattern]) {
      if (b.cloak && !b.cloak.type) {
        const was=b.cloak.age;
        b.cloak.age+=dt;
        if (!b.cloak.cancelled && was<.5 && b.cloak.age>=.5) {
          signature(s,b,'bomb');
          b.timer=3.74;
        }
        if (was<2.84 && b.cloak.age>=2.84) A.signature('glitch');
        if (b.cloak.age>=3.65) b.cloak=null;
      }
      b.hold=!!b.cloak && !b.cloak.type || s.hazards.some(h=>h.signature && !h.sonar || h.kind in mounts || h.bore || (h.kind==='hellfire' && !h.launched));
      // A pop-up follows its own bounded path. The Hellfire rails keep
      // tracking during the climb instead of freezing an offset hull.
      if (b.offset) b.hold=false;
      if (b.hold) b.heldTime=(b.heldTime||0)+dt;
      if (b.def.pattern==='cannon') {
        if (!b.queue.length) b.canister=null;
        b.kick=Math.max(0,(b.kick||0)-dt);
        const next=s.hazards.find(h=>h.bore && h.bearing!=null && !h.launched);
        if (next && b.kick<.205) b.aim=next.bearing;
        const desired=b.canister?.length?b.canister[0]:b.hold?(b.aim||0):0;
        b.barrel+=T.clamp(desired-b.barrel,-dt*2.7,dt*2.7);
        if (b.hold) {
          const muzzle=tankGun(b);
          for (const h of s.hazards) {
            if (h.kind==='cannon') {h.x0=muzzle.x;h.y0=muzzle.y;}
            if (h.bore && !h.launched) {h.x0=muzzle.x;h.y0=muzzle.y;}
          }
        }
      }
      const damaged=b.def.pattern==='cannon' && (b.parts[0].dead || b.parts[1].dead);
      if (!b.hold) b.travel+=dt*(damaged?.36:1.02);
    }
    locate(b);
    // Refresh the live locks after motion. No changes to trajectories past release.
    if (b.def.country==='USA') for (const h of s.hazards) {
      if (h.ordnance && h.source.part && !h.bore && !h.launched) {
        const o=h.rail==null?h.source:h.source.ports[h.rail];
        h.x0=o.x+h.dx;h.y0=o.y+h.dy;
      }
    }
    if (b.run) heavy.interceptClock(s,b,dt);
    if (b.def.id==='usa_abrams') trainFlanks(s,b,dt);
    if (b.def.id==='usa_apache') trainChin(b,dt);
    if (b.def.id==='usa_ford') trainFord(s,b,dt);
    if (b.def.country==='USA') field.flush(s,b,dt);
    if (b.def.id==='usa_af1' && b.deck[0]!=='diamondBreak') blueAngels(s,b);
    if (b.def.pattern==='emals') launchDeck(s,b,dt);
    if (!b.breakAway && b.timer<=0 && !b.hold && !b.ambush && !b.cloak && !b.run && !b.queue.length && !b.launches?.length && (!s.review || b.deck.length)) {
      const phaseChange=b.exposed && !b.ragedExposed;
      const due=phaseChange || b.elapsed>=(b.nextRage??(b.mid?9:12));
      const order=!s.review && b.def.id==='usa_af1' && commandOrder(b);
      if (order) b.deck.unshift(order);
      else if (!s.review && due && !(b.launch<7) &&
          ((b.tempo && phaseChange && b.attack!=='rage') || b.sinceRage>=(phaseChange?2:b.exposed?3:4)))
        b.deck.unshift('rage');
      salvo(s,b);
    }
    if (s.review) review(s,b);
  }
  function incoming(s,dt) {
    const W=D.WIDTH, H=D.HEIGHT;
    const p=s.player, old=s.bullets;
    for (const b of old.slice()) {
      const from={x:b.x,y:b.y};
      // Recompute the local time scale, never compound it into the velocity.
      const u=s.suit.id==='gojo' ? T.clamp(1-T.distance(p,b)/D.INFINITY_RADIUS,0,1) : 0;
      b.slow=u*u*(3-2*u);
      const step=dt*(1-D.INFINITY_SLOW*b.slow);
      if (b.steer || b.fuse) field.guide(s,b,step);
      b.x+=b.vx*step; b.y+=b.vy*step;
      if (s.review || s.mirror || b.spent || p.safe>0 || T.returning(s)) continue;
      const d=G.separation(from,b,p)-b.r;
      if (d<=D.CORE) { T.damagePlayer(s); break; }
      if (d<D.GRAZE && T.distance(b,p)>=T.distance(from,p)) T.graze(s,b);
    }
    s.bullets=s.bullets.filter(b=>!b.spent && b.x>-15 && b.x<W+15 && b.y>-15 && b.y<H+15);
    if (!s.review && !s.mirror && !T.returning(s) && p.safe<=0 && s.mode==='playing') {
      for (const h of s.hazards) {
        if (D.flightContact(h) && h.launched && !h.fired &&
            G.separation({x:h.lastX,y:h.lastY},h,p)<D.CORE+6) {
          T.damagePlayer(s);break;
        }
        if (!h.fired || (!h.signature && !h.ordnance && h.kind!=='carrier') || !h.radius) continue;
        const target={x:h.x1,y:h.y1};
        const distance=h.line || h.kind==='carrier'
          ? G.separation({x:h.x0,y:h.y0},target,p) : T.distance(target,p);
        if (distance<=h.radius+D.CORE) {
          T.damagePlayer(s);
          return;
        }
      }
      for (const e of s.enemies) {
        if (!e.dead && !e.rail && !e.cloak && !e.ground && T.distance(e,p)<e.r*.77+D.CORE) { T.damagePlayer(s); break; }
      }
      if (s.boss && !s.boss.dead && !s.boss.cloak && s.boss.parts.some(t=>!t.dead && t.ports.some(o=>T.distance(o,p)<t.r+D.CORE))) T.damagePlayer(s);
    }
  }
  // A false debrief is presentation only. The save, timer and equipment
  // belong to this same sortie and only the command aircraft can settle it.
  function reveal(s) {
    s.waveSeed=s.sector.encore;
    const def=D.BOSSES[s.waveSeed];
    s.index=def.index;
    s.phase='approach';s.clock=s.mission=0;
    T.clear(s);s.shots=[];s.enemies=[];s.effects=[];s.skills=[];
    s.notice=s.ray=s.mirror=null;
    s.player.motion=null;s.player.entry=0;
    s.arrival={duration:s.cutIns?def.intro:D.COMMAND_ENTRY.short,elapsed:s.elapsed,x:s.player.x/D.WIDTH,y:s.player.y/D.HEIGHT};
    s.player.safe=Math.max(s.player.safe,s.arrival.duration+1.25);
    A.setBgmIntensity('intercept');
    if (s.cutIns) A.playEvolution();
    else A.signature('command');
  }
  function commandEntry(s,dt) {
    const a=s.arrival, t=D.commandTime(s);
    const cue=at=>t-dt<at && t>=at;
    if (s.cutIns) {
      if (cue(1.13)) A.signature('glitch');
      if (cue(1.58)) A.signature('radio');
      if (cue(2.86)) A.signature('overtake');
      if (cue(3.37)) A.signature('jumbo');
      if (cue(D.COMMAND_ENTRY.identify)) A.signature('command');
      if (cue(5.86)) A.signature('latch');
    }
    const u=T.clamp((t-(s.cutIns?1.26:0))/(s.cutIns?2.2:1.5),0,1);
    const f=u*u*(3-2*u);
    s.player.x=D.WIDTH*(a.x+(.5-a.x)*f);
    s.player.y=D.HEIGHT*(a.y+(.84-a.y)*f);
    if (cue(s.cutIns?3.46:.12)) A.setBgmIntensity('anthem');
  }
  // Finish the outgoing leg at the map swap. Include the final reveal
  // and destruction in FINAL, but never the results screen.
  function split(s) {
    if (!s.splits) return;
    const prev=s.splits.at(-1);
    const end=Math.floor(s.elapsed*100+1e-6);
    s.splits.push({end,recorded:false,cs:end-(prev?.end||0),hits:s.misses-(prev?.misses||0),misses:s.misses});
    s.chain=null;
  }
  function settle(s) {
    split(s);
    const stage=s.stage;
    const rate=Math.round(100*stage.kills/Math.max(1,stage.spawned));
    s.summary={rate,misses:stage.misses,elapsed:s.elapsed};
    s.settlements++;
    s.phase='clear'; s.clock=0; s.victory=true;
    s.boss=null; s.enemies=[]; s.shots=[]; s.ray=null; s.hazards=[];
    s.player.safe=4; s.mission=0;
    s.skills=[];
    if (s.waveSeed!=='usa_af1') {
      A.setBgmIntensity('normal');
      A.playEvolution();
    }
  }
  function flow(s,dt) {
    // Keep the destruction cue and handoff on the same unscaled clock.
    if (s.phase!=='down' || s.falling?.def.country!=='USA') s.clock+=dt;
    if (s.phase==='wave') {
      if (s.space) {
        if (orbital.waves(s,dt) && !s.ultimateTime && !T.charging(s) && !T.returning(s) && !s.mirror)
          meetOrbiter(s);
        return;
      }
      if (s.map.code==='USA' && !s.encounter && s.clock-dt<3.62 && s.clock>=3.62) A.signature('distant');
      // Pause the wave schedule for each duel and resume at its exact break.
      // A direct campaign seek may already be beyond the Raptor.
      const raid=s.sector.raids?.[s.raidIndex];
      const next=raid && (s.midDefeated || raid.at<s.sector.midAt)?raid:
        !s.midDefeated && s.sector.midboss?{id:s.sector.midboss,at:s.sector.midAt}:null;
      if (next) s.clock=Math.min(s.clock,next.at);
      if (s.map.code==='USA') sunlight(s,s.clock);
      while (s.next<s.plan.length && s.clock>=s.plan[s.next].at) {
        deploy(s,s.plan[s.next++]);
      }
      if (next && s.clock>=next.at) {
        if (s.ultimateTime>0 || T.charging(s) || T.returning(s)) return;
        s.resumeWave=next.at;
        if (next===raid) s.raidIndex++;
        T.clear(s);s.enemies=[];s.shots=[];s.notice=null;
        A.setBgmIntensity('intense',true);
        if (s.cutIns) {
          s.phase='approach';s.clock=0;s.waveSeed=next.id;
          s.arrival={duration:D.BOSSES[next.id].intro};
          if (s.waveSeed==='usa_apache') s.arrival.towers=runwayTowers(s.time,s.chart);
          s.player.safe=Math.max(s.player.shield||0,s.arrival.duration+.85);
          s.player.entry=0;s.ray=null;s.effects=[];
          A.approach(s.waveSeed,0,s.pace);
          return;
        }
        s.player.safe=Math.max(s.player.safe,1.35);
        const b=spawnBoss(s,next.id);
        if (!s.review) b.timer=1.85;
        if (b.def.pattern==='longbow') A.rotor(true);
        else A.playWarning();
        return;
      }
      if (s.clock>=s.waveLength && s.sector && s.cutIns) {
        if (s.ultimateTime>0 || T.charging(s) || T.returning(s)) return;
        s.phase=s.sector.intro?'approach':'flyby'; s.clock=0;
        T.clear(s); s.enemies=[]; s.shots=[]; s.effects=[]; s.notice=s.ray=null;
        s.player.entry=0;
        A.setBgmIntensity('intense');
        if (s.phase==='flyby') A.flyby(0,s.pace);
        else {
          s.player.safe=Math.max(s.player.shield||0,s.sector.intro+.85);
          // A short diagonal dodge remains reachable at precision speed.
          const {x,y}=s.player;
          const run=s.waveSeed==='usa_raider'?Math.floor(Math.random()*D.BOMB_PLANS.length):0;
          const [dx,dy]=[[84,72],[55,117],[138,31],[31,128],[117,57],[101,93]][run];
          s.arrival={duration:s.sector.intro,run,u:(x+(x<D.WIDTH/2?dx:-dx))/D.WIDTH,
            v:(y+(y<D.HEIGHT/2?dy:-dy))/D.HEIGHT,sheltered:null};
          A.approach(s.waveSeed,0,s.pace);
        }
      } else if (s.clock>=s.waveLength && !T.returning(s)) {
        s.phase='warning'; s.clock=0; s.hazards=[];
        if (s.sector) { T.clear(s); s.enemies=[]; s.player.safe=Math.max(s.player.safe,3.4); }
        A.setBgmIntensity('intense'); A.playWarning();
      }
    } else if (s.phase==='warning' && s.clock>=2.2) spawnBoss(s);
    else if (s.phase==='boss' && s.boss.dead && s.boss.mid) {
      s.phase='down'; s.clock=0; s.shots=[]; s.notice=null;
      s.falling=s.boss; s.boss=null;s.ray=null;
      if (s.falling.def.id==='usa_apache') s.falling.rotorEpoch=s.time;
    } else if (s.phase==='down' && s.clock>=1.48 && !s.ultimateTime &&
               (!s.space && s.falling.def.id!=='usa_fury' || !T.returning(s) && !s.mirror) &&
               (!s.falling.rear || s.falling.returnAge>=.68)) {
      if (s.falling.rear) {
        for (const item of s.items) {item.y=D.HEIGHT-item.y;item.vy*=-1;}
        s.player.y=D.HEIGHT-118;s.player.motion=null;s.player.safe=Math.max(s.player.safe,.5);
        s.shots=[];s.effects=[];s.ray=null;
      }
      if (s.falling.def.orbital) {
        reenter(s);
        return;
      }
      const spaceport=s.falling.def.id==='usa_fury';
      s.falling=null;
      if (spaceport) {
        cross(s);
        return;
      }
      s.phase='wave';s.clock=s.resumeWave??s.sector.midAt??s.waveLength;s.resumeWave=null;
      if (s.clock<s.waveLength) A.setBgmIntensity('normal');
    } else if (s.phase==='boss' && s.boss.dead) {
      s.phase='salvage';s.clock=0;s.boss=null;
      s.enemies=[];T.clear(s);
    } else if (s.phase==='salvage' && s.clock>=1.08 && s.ultimateTime<=0 && !s.wreck && !T.returning(s) && !s.mirror) {
      if (s.sector.encore && s.waveSeed===s.sector.boss) reveal(s);
      else if ((s.review && s.stageOnly) || s.encounter===s.map.bosses.length-1) settle(s);
      else if (s.map.code==='USA') cross(s);
      else {
        s.phase='depart';s.clock=0;
        s.shots=[];s.effects=[];s.notice=s.ray=null;
        A.playDeparture();
      }
    } else if (s.phase==='clear' && s.clock>=3.85) {
      s.mode='result';
    }
  }
  function update(s,dt,input) {
    if (s.strike) {strike(s,dt);return;}
    const returning=T.returning(s);
    const absent=returning && s.map.code==='USA' && s.suit.id==='kizaru';
    // Only the returning pilot is out of combat. Keep timers, enemy
    // guidance, muzzle poses and every released projectile in motion.
    if (returning || s.hitStop?.terminal) {
      if (returning && !absent) {
        for (const fx of s.effects) fx.life-=dt;
        s.effects=s.effects.filter(f=>f.life>0);
        for (const unit of s.enemies) unit.flash=Math.max(0,unit.flash-dt);
        if (s.boss) for (const part of s.boss.parts) part.flash=Math.max(0,part.flash-dt);
        if (!s.hitStop?.terminal) s.elapsed+=dt;
      }
      if (s.hitStop) {
        if ((s.hitStop.life-=dt)<=1e-9) {
          const terminal=s.hitStop.terminal;
          s.hitStop=null;
          if (terminal) {s.mode='result';return;}
          T.revive(s);
          A.lightSound('return');
        }
      } else if ((s.player.descent-=dt)<=1e-9) {
        const p=s.player;
        p.descent=0;p.shield=p.safe=D.SHIELD_TIME;
        p.lastSeen=null;
        T.effect(s,'wave',p.x,p.y,'#70ffeb',102,.38);
        A.lightSound('guard');
      }
      if (!absent) return;
    }
    if (!s.review && !s.hitStop?.terminal && s.phase!=='clear') s.elapsed+=dt;
    if (s.passage) {
      const end=Flight.advance(s,dt,input);
      // Collect remaining cargo before boarding, without freezing it in space.
      if (s.items.length && !s.review) T.drift(s,dt);
      if (end) finishCrossing(s);
      return;
    }
    const duel=s.boss;
    if (duel?.breakAway && !absent && !s.ultimateTime && !s.skills.length) rearAmbush(s,duel);
    if (duel?.turnCut) {turnStep(s,duel,dt);return;}
    if (!absent && s.hitStop && (s.hitStop.life-=dt)<=0) s.hitStop=null;
    if (s.phase==='flyby' || s.phase==='approach' || s.phase==='warning') {
      const trigger=D.plateStart(s)+.06;
      if (s.waveSeed==='usa_f47') {
        const onset=s.phase==='flyby'?5:.035;
        if (s.clock<onset && s.clock+dt>=onset) A.identify(s.pace);
      }
      if (s.clock<trigger && s.clock+dt>=trigger) A.breach(D.branch(s.waveSeed),s.pace);
    }
    if (s.phase==='down' && s.falling?.def.country==='USA') {
      s.clock+=dt;
      const fall=s.falling;
      if (fall.rear && !s.ultimateTime && s.clock>=.80) {
        fall.returnY??=s.player.y/D.HEIGHT;
        fall.returnAge=Math.min(.68,(fall.returnAge||0)+dt);
        const v=fall.returnAge/.68,y=fall.returnY*D.HEIGHT;
        s.player.y=y+(118-y)*v*v*(3-2*v);
      }
      const u=T.clamp((s.clock-.94)/.54,0,1);
      const rate=s.clock<.075?0:.28+.72*u*u*(3-2*u);
      dt*=rate;
    }
    // Each death sequence has a real-time clock. The salvage window,
    // drops and skills continue to consume the same amount of game time.
    if (s.wreck) {
      const w=s.wreck;
      w.age+=dt;
      const finale=w.boss.def.id==='usa_af1'?D.COMMAND_FINISH:null;
      if (w.age<=(finale?.hold??.10)) return;
      const recover=finale?.recover??1.6,end=finale?.end??2.24,slow=finale?.slow??.25;
      const u=T.clamp((w.age-recover)/(end-recover),0,1);
      w.rate=slow+(1-slow)*u*u*(3-2*u);
      dt*=w.rate;
      if (u===1) s.wreck=null;
    }
    const p=s.player;
    if (s.phase==='depart') {
      s.clock+=dt;
      s.scroll+=s.map.speed*dt*(1+s.clock*3);
      if (s.clock>=1.18) {
        split(s);
        s.encounter++;
        wave(s);
      }
      return;
    }
    s.time+=dt;
    if (s.space) s.space.time+=dt;
    if (s.phase==='flyby') {
      s.clock+=dt;
      if (s.clock<D.FLYBY_DURATION) { A.flyby(s.clock,s.pace); return; }
      A.stopFlyby();
      p.x=D.WIDTH/2; p.y=D.HEIGHT*.845; p.safe=Math.max(p.safe,1.35);
      spawnBoss(s);
      locate(s.boss);
      return;
    }
    if (!absent) for (const k of ['safe','entry','shield']) p[k]=p[k]>dt+1e-9?p[k]-dt:0;
    s.mission=Math.max(0,s.mission-dt);
    for (const fx of s.effects) fx.life-=dt;
    s.effects=s.effects.filter(f=>f.life>0);
    if (s.notice && (s.notice.life-=dt)<0) s.notice=null;
    p.precision=!!input.precision;
    const mag=Math.hypot(input.x,input.y);
    if (!absent && mag>0) {
      const speed=(input.precision ? 123 : 323)*dt/mag;
      T.move(s,input.x*speed,input.y*speed);
    }
    if (p.entry>0) T.move(s,0,-125*dt);
    if (s.phase==='approach') {
      s.clock+=dt;
      s.scroll+=s.map.speed*dt*.45;
      const a=s.arrival;
      if (s.waveSeed==='usa_af1') commandEntry(s,dt);
      if (a.towers) for (const tower of a.towers)
        if (s.clock-dt<tower.at && s.clock>=tower.at) A.lightSound('mast',tower.kind,s.pace);
      if (s.waveSeed==='usa_raider' && s.clock>=2 && a.sheltered===null) {
        const cover=D.cover(a);
        a.sheltered=T.distance(p,cover)+D.CORE<=cover.r+1e-7;
      }
      if (s.waveSeed==='usa_raider' && s.clock>=3.44 && s.clock-dt<3.44) A.signature('glitch');
      if (s.clock>=a.duration) {
        const b=spawnBoss(s);
        b.age=1.15;
        if (a.towers) b.ruins={towers:a.towers,scroll:s.scroll,duration:a.duration};
        if (b.mid) {
          if (!s.review) b.timer=1.85;
          if (!b.def.orbital) s.waveSeed=s.map.bosses[s.encounter];
        }
        locate(b);
        s.arrival=null;
      }
      return;
    }
    const frozen=s.stasis>0;
    if (frozen) {
      s.stasis=s.stasis<=dt+1e-9?0:s.stasis-dt;
      // Decay hit flashes even while motion, contact and enemy clocks are stopped.
      for (const unit of s.enemies) unit.flash=Math.max(0,unit.flash-dt);
      if (s.boss) for (const part of s.boss.parts) part.flash=Math.max(0,part.flash-dt);
    }
    if (!frozen || s.phase!=='wave') flow(s,dt);
    if (!frozen && s.course) courseStep(s,dt);
    if (s.phase==='reentry' || s.phase==='approach' || s.phase==='flyby' || s.phase==='depart' || s.passage || s.mode!=='playing') return;
    const domain=s.suit.id==='gojo' && s.ultimateTime>0;
    const step=frozen?0:domain?dt*.23:dt;
    const groundStep=s.map.speed*step*(s.phase==='clear'?2:1);
    s.scroll+=groundStep;
    if (s.surfaceMarks.length) s.surfaceMarks=s.surfaceMarks.filter(m=>m.y+s.scroll<D.HEIGHT+m.r*2);
    if (s.phase!=='clear') {
      if (!frozen) {
        enemies(s,step,groundStep);
        if (!s.space) updateHazards(s,step);
        if (s.map.code==='USA' && s.encounter===1 && (s.vapor.length || s.hazards.length)) steam(s,step);
        if (s.boss) bossMotion(s,step);
        // Track both live lenses after their motion, ahead of collision.
        if (s.space) updateHazards(s,step);
        if (s.strike || s.boss?.turnCut) return;
      }
      if (!s.review) {
        Skills.update(s,dt);
        if (absent || s.wreck || s.phase==='down' || (s.phase==='salvage' && s.waveSeed==='usa_af1')) G.fly(s,dt); else G.update(s,dt);
      }
      if (!frozen && !s.stasis) {
        if (s.story) Crisis.screen(s);
        incoming(s,step);
      }
    }
    if (!s.review && !s.hitStop?.terminal && s.mode==='playing') T.drift(s,dt);
  }
  function advance(s,elapsed,input={x:0,y:0}) {
    if (s.mode!=='playing') return;
    s.lag+=elapsed*s.pace;
    while (s.lag+1e-10>=stepTime && s.mode==='playing') {
      s.lag-=stepTime;
      update(s,stepTime,input);
      if (s.story) Crisis.tick(s,stepTime);
    }
  }
  return {airframe,incoming,geometry,chainGun,unitMuzzle,fordMuzzle,flankMuzzle,auxiliary,longbowPose,usRoute,patterns,program,tankGun,reviewRoute,stops,section,jump,seekAttack,start,continueRun,advance,spawnBoss,locate,weaponPorts,spawn,fire,salvo,launchHazard};
})(window.IronGame);
