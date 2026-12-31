'use strict';
/* Single flight. Branch numbers index background and music transitions. */
window.IronGame.Combat = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G, Abilities:Skills, Director:R, Score}) {
  const stepTime=1/120;
  const Hunt=window.IronGame.Pursuit;
  const K3=window.IronGame.K3;
  const Ops=window.IronGame.Operations;
  const heavy=window.IronGame.Onslaught.create({spawn,fire,fan,aim,signal,tankGun,chainGun,auxiliary,furyLaunch,deckRun,chinPass,flankPass,payload,burst,fordShot,fordMissiles,sortie});
  const wings=window.IronGame.Formations.create({spawn,fire,aim,fan});
  const O=window.IronGame.Orbital;
  const orbital=O.create({spawn,fire,fan,aim});
  const field=Ops.create({spawn,fire,fan,aim,payload,nextAttack,submerge});
  // Roll once per event / formation, never per frame. Attack lanes are fixed
  // after the aircraft show up; a new wave cannot retarget a plane in flight.
  function vary(s,center,range) { return center+(s.rand()*2-1)*range; }
  function flankSign(s) { return s.rand()<.5?-1:1; }
  // Fraction of the flight spent reaching each lateral waypoint. Mirror
  // the path at entry; neither the pilot nor the RNG steers it afterwards.
  const tracks={
    bankBack: [[0,.78],[.19,.50],[.39,.67],[.76,.11],[1,.19]],
    slalom: [[0,.16],[.25,.53],[.48,.33],[.78,.81],[1,.62]],
    ambush: [[0,-.065],[.32,.43],[.53,.45],[.85,.76],[1,.74]],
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
    const lead=flankSign(s),side=flankSign(s);
    const end=s.waveLength;
    const gap=T.clamp((end-event.at-1.36)/(count-1),0,.41);
    let delay=0;
    for (let i=0;i<count;i++) {
      const offset=i-(count-1)/2;
      const model=airModel(event.kind,s.encounter,offset,lead);
      const index=!i && s.rand()<.38 ? pool.indexOf('ambush'):Math.floor(s.rand()*pool.length);
      const path={route:pool.splice(index,1)[0],side:i%2?-side:side,
        span:vary(s,.93,.07),offset:vary(s,0,.028)};
      const speed=(model==='a10'?148:176)*vary(s,1,.17);
      // Enter from a side at altitude. Suppress the muzzle until clear.
      const lateral=path.route==='ambush';
      if(lateral){path.span=1;path.offset=0;}
      const fire=delay+(vary(s,1.05,.16));
      spawn(s,'fighter',D.WIDTH*pathX(path,0),(lateral?46:-38)-delay*speed,
        {formation,model,offset,path,delay,speed,lateral,fire,bank:0});
      delay+=gap*(vary(s,.84,.15));
    }
  }
  function flyPath(e,dt) {
    // Integrate only the lateral delta so stun and displacement remain intact.
    const rate=e.speed/(D.HEIGHT+38),u=(e.age-e.delay)*rate;
    const dx=(pathX(e.path,u)-pathX(e.path,u-dt*rate))*D.WIDTH;
    e.x+=dx;
    if(!e.lateral || u>.22)e.x=T.clamp(e.x,18,D.WIDTH-18);
    e.y+=dt*e.speed;
    const bank=T.clamp(-Math.atan2(dx,dt*e.speed),-.93,.93);
    e.bank+=(bank-e.bank)*Math.min(1,dt*11);
  }
  function airWing(s) {
    const W=D.WIDTH,side=flankSign(s);
    // A single reinforcement flight rolls one of three approaches.
    const route=Math.floor(s.rand()*3);
    const formation={count:5,kills:0,prize:'SP',route};
    const speed=vary(s,244,17),gap=W*vary(s,.157,.011);
    const lead=flankSign(s),fireAt=vary(s,.99,.13);
    for (let offset=-2;offset<=2;offset++) {
      // Staggered echelon, outer pair banking in, or a V opening outward.
      const delay=route===0?2+offset*side:route===1?2-Math.abs(offset):Math.abs(offset);
      const sweep=route===0?side:offset*(route===1?-.5:.5);
      const lane=W/2+offset*gap;
      const model=(Math.abs(offset)%2===0)===(lead>0)?'f35c':'deck';
      spawn(s,'fighter',lane,-40-delay*33,{model,formation,wing:true,offset,
        sweep,speed,fire:fireAt+delay*.15,hp:48*s.difficulty.hp,side,
        role:offset===-2*lead?'fast':offset===2*lead?'diver':null});
    }
    A.playEnemyLockOn();
  }
  function flotilla(s,kind) {
    // Leave room for the piers. Outside the breakwater the screen can
    // spread out and the submerged pair can converge on the center lane.
    const W=D.WIDTH, open=s.clock>=10, side=flankSign(s);
    const subs=kind==='subs', convoy=kind==='ships';
    const models=subs?['attackSub','attackSub']:convoy?['frigate','burke','frigate']:['burke','frigate'];
    const formation={count:models.length,kills:0,prize:s.groups++%2?'SP':'P'};
    const center=W*vary(s,.5,open?.045:.018);
    const gap=W*(open?(subs?.35:convoy?.27:.19):subs?.17:convoy?.145:.12)*vary(s,1,.12);
    const speed=vary(s,1,.36),frequency=vary(s,.93,.25),line=s.rand()<.45;
    models.forEach((model,i)=>{
      const flank=side*Math.sign(i-(models.length-1)/2);
      const lag=convoy && !line?(flank?64:0):i*vary(s,50,17);
      const drift=subs?-flank*(open?29:11):model==='frigate'?flank*(open?17:6):0;
      spawn(s,'gunboat',center+flank*gap,-42-lag,{
        formation,model,drift:drift*speed,frequency,side:flank,fire:1.18+lag/108+vary(s,0,.17)
      });
    });
  }
  function deployUSA(s,event) {
    const {kind,role}=event;
    const W=D.WIDTH, mid=W/2, sector=s.encounter;
    const gap=Math.min(74,W*vary(s,.127,.012));
    if (kind==='hazard') { launchHazard(s,role); return; }
    if (kind==='ships' || kind==='screen' || kind==='subs') return flotilla(s,kind);
    if (sector===1 && kind==='supply') {
      spawn(s,'gunboat',mid,-42,{model:'tender',cargo:role,fire:Infinity});
      return;
    }
    if (kind==='supply' || kind==='heavy') {
      const cargo=role || 'SP';
      const model=kind==='supply'?'cargo':['bradley','burke','valkyrie','valkyrie'][sector];
      spawn(s,kind,vary(s,mid,gap*.52),-36,{model,cargo,side:flankSign(s),ground:kind==='heavy' && sector<2});
      return;
    }
    if (flights.deploy(s,event))return;
    if (kind==='airWing') return airWing(s);
    const group=s.groups++;
    const ground=kind==='column';
    const count=ground || kind==='strafe' || sector===1 ? 3 : 5;
    const formation={count,kills:0,prize:group%2?'SP':'P'};
    if (event.dispersed) return independent(s,event,formation);
    const side=flankSign(s),lead=flankSign(s);
    const stride=vary(s,42,7),stagger=s.rand()<.45;
    const center=vary(s,mid,gap*.78), tempo=vary(s,1,.13);
    const drift=vary(s,17,9),stop=vary(s,1.52,.39);
    for (let n=0;n<count;n++) {
      const offset=n-(count-1)/2;
      let model;
      if (kind==='column') model=!offset?'bradley':offset===lead?'m113':'stryker';
      else model=airModel(kind,sector,offset,lead);
      // Two strike aircraft fly inside the five-ship formation. Keep its
      // normal escort, spawn count and supply award on both sides of the duel.
      if (role==='nighthawk' && Math.abs(offset)===1) {
        spawn(s,'fighter',center+offset*gap*1.24,-55-(offset===lead?0:42),{
          formation,model:'f117',offset,side,tempo,peel:vary(s,2.14,.32),r:17,hp:68*s.difficulty.hp,
          fire:offset===lead?1.10:1.54});
        continue;
      }
      const x=center+offset*gap*(count===3?1.35:1);
      const lag=stagger?(count-1)/2+offset*side:Math.abs(offset);
      spawn(s,ground?'turret':'fighter',x,-38-lag*stride,
        {formation,model,offset,side,tempo,stop,drift:ground?offset*drift:0,frequency:tempo,
          fire:1.14*tempo+lag*.25+vary(s,0,.115)});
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
    const bearing=e.burst?.angle??e.snipe;
    const delta=(bearing!=null?bearing-Math.PI/2:target)-bank;
    e.heading=bank+Math.atan2(Math.sin(delta),Math.cos(delta))*t*t*(3-2*t);
  }
  function pairedShot(s,e,v) {
    const a=aim(s,unitMuzzle(e));
    fire(s,e,a,v);
    fire(s,e,a+((e.serial%2)?-.16:.16),v);
  }
  // One locked bearing per burst. Follow-up rounds leave the live muzzle,
  // never an empty spot where a moving (or destroyed) aircraft used to be.
  function ripple(s,e,angle,speed,steps,gap,kind) {
    e.burst={angle,speed,steps,gap,kind,index:0};
    nextRound(s,e);
  }
  function nextRound(s,e) {
    const b=e.burst;
    fire(s,e,b.angle+b.steps[b.index++],b.speed,b.kind);
    if(b.index<b.steps.length)e.fire=b.gap;
    else {e.burst=null;e.fire=Infinity;}
  }
  const strafe=[-.065,-.022,.022,.065],double=[0,0];
  function unitUSA(s,e,dt) {
    if (e.battery) {
      if (e.age<.65) e.y+=dt*220;
      else if (e.age>1.34) e.y+=dt*(e.ground?120:288);
      return;
    }
    if (e.path) flyPath(e,dt);
    else if (e.model==='f117') {
      // Shallow inward bank, level bomb run, then peel away to the flanks.
      const turn=T.clamp((e.age-(e.peel??2.17))/.96,0,1);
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
        const vx=e.drift*Math.cos(e.age*(e.frequency??.86));
        const extra=e.kind==='gunboat'?(e.model==='frigate'?42:17):0;
        e.x=T.clamp(e.x+vx*dt,21,D.WIDTH-21);
        e.y+=extra*dt;
        e.bank=-Math.atan2(vx,s.map.speed+extra);
      }
      if (e.model==='stryker') e.y+=dt*38;
      if (e.model==='m113') e.y+=dt*21;
      if (e.model==='bradley' && e.age>(e.stop??1.14) && e.age<(e.stop??1.14)+1.41) e.y-=s.map.speed*dt;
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
    // A side entry must be visible for the entire wind-up. Keep the
    // warning on screen even for the slowest approach on a tall phone.
    if(e.lateral && (e.x<8 || e.x>D.WIDTH-8))e.fire=Math.max(.43,e.fire-dt);
    else e.fire-=dt;
    lineUp(s,e);
    if(e.model==='raptor' && !e.interceptor && e.fire<.42 && e.y>0 && e.snipe==null)
      e.snipe=aim(s,unitMuzzle(e));
    if (e.fire>0 || e.y<0 || e.kind==='supply') return;
    if(e.x<8 || e.x>D.WIDTH-8){e.burst=null;e.fire=Infinity;return;}
    if ((!T.lost(s) && e.y>T.sight(s).y-65) || T.distance(e,s.player)<96) {
      // A missed pass must not fire late as the player pulls away.
      e.burst=null;e.fire=Infinity;
      return;
    }
    if(e.burst)return nextRound(s,e);
    e.fire=e.formation || e.launched ? Infinity : 1.46*s.tempo.pause;
    const v=252+s.threat*12;
    const lock=aim(s,unitMuzzle(e));
    switch (e.model) {
      case 'deck':
        // A single fast tracer from the escort between the two special roles.
        fire(s,e,lock,v+26,'cross');
        break;
      case 'f35c':
        // A turn-limited missile stops tracking before reaching the player.
        fire(s,e,lock+Math.sign(e.side||1)*.19,v*.81,'rocket').steer=.43;
        break;
      case 'm113':
        ripple(s,e,lock,v*.92,double,.24,'aim');
        break;
      case 'a10':
        ripple(s,e,lock,v+44,strafe,.084,'cross');
        break;
      case 'f117': {
        const bomb=payload(s,'glide',e,.54,e.offset*10,8);
        bomb.radius=35;bomb.arc=0;bomb.flight=.87;
        A.playEnemyLockOn();
        break;
      }
      case 'f16':
        fire(s,e,lock,v*.84,'rocket').steer=.32;break;
      case 'stryker':
        for (const side of [-1,1]) {
          const gun=unitMuzzle(e,side);
          fire(s,gun,Math.PI/2+side*.043,v+52);
          T.effect(s,'muzzle',gun.x,gun.y,'#ffd55d',14,.12,{angle:Math.PI/2});
        }
        break;
      case 'raptor': fire(s,e,e.snipe??lock,v+145);break;
      case 'hornet':
        ripple(s,e,lock,v+45,strafe,.079,'cross');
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
        // Two shells bracket the captured bearing at different speeds.
        fire(s,bow,aim(s,bow)-.105,v*.77);
        fire(s,bow,aim(s,bow)+.105,v*1.09);
        break;
      }
      case 'burke': {
        const bow=unitMuzzle(e);
        const salvo=payload(s,'cruise',e,.52,0,bow.y-e.y);
        salvo.bow=true;
        salvo.radius=35;salvo.bend=(e.side||1)*45;
        break;
      }
      case 'bradley':
        ripple(s,e,lock,v*.92,[-.028,0,.028],.14,'aim');break;
      case 'valkyrie':
        // A single fuse per squad, never a minefield under the player.
        if(!e.launched && (!e.formation || e.offset===0) && T.distance(e,s.player)>223){
          const pod=fire(s,e,lock,123,'mine');
          pod.count=5;pod.fuse=.88;
        }else fire(s,e,lock,v*.83,'cross');
        break;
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

  const flights=window.IronGame.Flights.create({spawn,aim,fire,fan});
  function start(save,{practice=null,waveDrill=null,review=null,checkpoint=null,seed=waveDrill?.seed??Math.floor(Math.random()*4294967296)}={}) {
    // A review stop is a wave (even) or its boss entrance (odd).
    // Use the same route, spawners and enemy physics as a ranked flight.
    if(review && (!Number.isInteger(review.stop) || review.stop<0 || review.stop>=2*R.rounds.length))
      throw new RangeError('Invalid review stop');
    const training=!review && Number.isInteger(practice) && !!R.rounds[practice];
    // A wave drill shares the flight director but never the ranked save.
    if(waveDrill && (!training || !Number.isInteger(seed) || seed<0 || seed>4294967295 || !Number.isInteger(waveDrill.power) || waveDrill.power<1 ||
        waveDrill.power>D.SUITS[D.DEFAULT_SUIT].maxPower || ![20,D.SP_CAP].includes(waveDrill.sp)))
      throw new RangeError('Invalid wave drill');
    const s={
      mode:'playing',practice:training||!!review,waveDrill,review,level:save.difficulty,difficulty:D.DIFFICULTIES[save.difficulty],
      suit:D.SUITS[D.DEFAULT_SUIT],map:D.FLEETS.find(m=>m.code==='USA'),
      seed,rand:R.random(seed),loot:R.random(seed^91281),critSeed:seed,criticals:0,
      sortie:Math.abs(save.sortie|0)%12,rain:false,pace:1,cutIns:save.cutIns,
      reduced:save.reducedEffects,opacity:save.opacity/100,loop:1,
      player:{x:D.WIDTH/2,y:D.HEIGHT-118,safe:1.5,entry:0,precision:false},
      time:0,elapsed:0,lag:0,cooldown:0,power:training?Math.min(10,3+practice):1,lives:3,sp:training?150:20,
      stage:{spawned:0,kills:0,misses:0},kills:0,misses:0,parts:0,grazes:0,hazardCount:0,
      dropIndex:0,formations:0,ultimateTime:0,ultimateTick:0,ultimateShots:0,
      uses:0,skills:[],hazards:[],fire:0,volley:0,defeated:[],traces:[],scroll:0,shots:[],
      items:[],enemies:[],bullets:[],effects:[],notice:null,surfaceMarks:[],vapor:[],
      groundIndex:0,supportIndex:0,groups:0
    };
    Score.init(s);
    if(review){
      s.cutIns=true;
      s.pace=D.REVIEW_SPEEDS.includes(review.pace)?review.pace:D.REVIEW_DEFAULT;
      begin(s,Math.floor(review.stop/2));
      if(review.stop%2)approach(s);
      return s;
    }
    const dest=!training && window.IronGame.Progression.destination(checkpoint);
    if(dest){
      Object.assign(s,{continued:true,lastCheckpoint:checkpoint,power:checkpoint.power,sp:checkpoint.sp,
        sortie:dest.sortie,loop:dest.loop});
      begin(s,dest.index);
      sunlight(s,s.airAge);
      // The fleet has already left the harbor by the second sea encounter.
      if(s.encounter===1 && R.rounds[s.round-1]?.zone===1)s.harborStart=s.scroll-16*s.map.speed;
      return s;
    }
    if(waveDrill) {
      s.waveHits=[];
      s.power=waveDrill.power;s.sp=waveDrill.sp;
      s.sortie=seed%12;
    }
    begin(s,training?practice:0);
    if(training && !waveDrill)approach(s);
    return s;
  }
  function begin(s,index) {
    const prior=s.backdrop;
    const prev={map:s.map,sector:s.sector,encounter:s.encounter,scroll:s.scroll,space:s.space,
      chart:s.chart,night:s.night,weather:s.weather,harborStart:s.harborStart,estuary:s.estuary,
      time:s.time,sortie:s.sortie,aloft:s.aloft,clock:s.clock,phase:'wave',vapor:[],surfaceMarks:[]};
    const r=R.configure(s,index);
    s.phase='wave';s.clock=s.next=0;s.retreat=false;s.stasis=0;
    s.boss=s.falling=s.arrival=s.ray=null;
    s.nextDrop={P:0,SP:0};s.issuedPower=false;s.hazards=[];s.midDefeated=false;
    s.backdrop=r.sky||r.zone;
    if(prior==='orbit' && s.backdrop==='orbit'){
      const {time,origin}=s.space;
      s.space=O.begin(s,null,{orbit:origin},false);
      s.space.time=time;
    }
    if(prior!==s.backdrop){
      s.rain=s.rand()<.28 && !r.sky;
      Object.assign(s,usRoute(s.sortie,s.encounter,s.sector,s.rain,r.sky==='sky'));
      s.estuary=0;s.harborStart=s.scroll;s.surfaceMarks=[];s.vapor=[];
      const bossOnly=s.review ? s.review.stop===index*2+1 : s.practice && !s.waveDrill;
      s.space=r.sky==='orbit'?O.begin(s,null,null,bossOnly):null;
      if(prev.space)prev.space.exit=prev.space.time;
      if(prior!==undefined)s.blend={old:prev,age:0,duration:3.25};
      window.IronGame.Stages?.prepare(s.map,s.sector,s.suit.id,s.chart);
    }
    if(s.practice){
      sunlight(s,s.airAge);
      if(s.waveSeed==='usa_sub' || (s.waveDrill && s.encounter===1 && R.rounds[index-1]?.zone===1))
        s.harborStart=s.scroll-16*s.map.speed;
      if(s.waveDrill && s.space && R.rounds[index-1]?.sky==='orbit')s.space.time=R.rounds[index-1].span;
    }
    A.setSector(s.sector.title,'normal');
    A.setBgmIntensity('normal');
  }
  function approach(s,wing=null) {
    const id=s.waveSeed,def=D.BOSSES[id];
    s.retreat=false;T.clear(s);s.enemies=[];s.shots=[];s.notice=s.ray=null;
    s.effects=[];s.clock=0;s.phase=id==='usa_f47'?'flyby':'approach';
    const {x,y}=s.player,run=Math.floor(s.rand()*D.BOMB_PLANS.length);
    const [dx,dy]=[[84,72],[55,117],[138,31],[31,128],[117,57],[101,93]][run%6];
    s.entryRate=def.fusion?1.5:id==='usa_f47'?1.55:1;
    s.arrival={duration:def.intro||3,run,
      u:(x+(x<D.WIDTH/2?dx:-dx))/D.WIDTH,
      v:(y+(y<D.HEIGHT/2?dy:-dy))/D.HEIGHT,sheltered:null};
    if(id==='usa_apache')s.arrival.towers=runwayTowers(s.time,s.chart);
    A.setBgmIntensity(id==='usa_af1'?'anthem':'intense',def.mid);
    if(def.fusion){
      if(!wing)return window.IronGame.Interceptors.start(s);
      // Resume the assembly from the three real poses, not the off-screen fly-in.
      s.arrival.donors=wing.parts.map(window.IronGame.Interceptors.pose);
      s.boss=null;
      if(!s.cutIns || s.loop>1)s.entryRate=3;
      A.approach(id,0,s.entryRate*s.pace);
      return;
    }
    // Keep the full telegraph on the Raider's optional shelter challenge.
    if((!s.cutIns || s.loop>1) && id!=='usa_raider') {
      // Compress continuous entries without skipping their opening pose.
      if(id==='usa_sub' || id==='usa_blackbird' || id==='link_j20')s.entryRate=1.85;
      else {
        s.entryRate=1.4;
        // Join the F-47 at its braking pass, never the Raider's bomb run.
        s.clock=s.phase==='flyby'?3.68:Math.max(0,s.arrival.duration-1.35);
      }
    }
    if(s.phase==='flyby')A.flyby(s.clock,s.entryRate*s.pace);
    else if(id==='usa_af1')A.signature('command');
    else A.approach(id,s.clock,s.entryRate*s.pace);
  }
  function bossRhythm(s,b) {
    // Quicker follow-ups only after the previous weapon cycle is finished.
    // The warm-up, target locks, projectiles and decay of live hazards are immutable.
    if(b.rage||b.run||b.cloak||b.turnCut)return;
    if(!['usa_abrams','usa_f47','usa_fury','trident'].includes(b.def.id))return;
    b.timer*=Math.max(.85,1.09-.19*s.rank);
    if((s.loop===1 && (s.rank<.44 || !b.exposed)) || s.enemies.some(e=>e.flight?.escort && !e.dead))return;
    if(b.round%3===1 && !s.hazards.some(h=>h.signature || h.line || h.ordnance))
      flights.counter(s,b);
  }
  function timedFall(b){return b.def.country==='USA' || b.def.sinking;}
  function flow(s,dt) {
    if(s.phase!=='down' || !timedFall(s.falling))s.clock+=dt;
    if(s.phase==='wave') {
      const fraction=Math.min(1,s.clock/s.waveLength);
      sunlight(s,s.airAge+fraction*5.7);
      if(s.space)orbital.waves(s,dt);
      while(s.next<s.plan.length && s.clock>=s.plan[s.next].at)deployUSA(s,s.plan[s.next++]);
      if(s.clock>=s.waveLength && !s.ultimateTime && !s.skills.length && !T.returning(s)) {
        if(!s.retreat){
          s.retreat=true;s.exitAt=s.clock+.76;
          T.clear(s);
          for(const e of s.enemies)e.exit=e.x>D.WIDTH/2?1:-1;
        }
        if(s.clock>=s.exitAt || !s.enemies.length){
          if(s.waveDrill){
            s.victory=true;s.mode='result';s.ray=null;
            return;
          }
          approach(s);
        }
      }
    } else if(s.boss?.trio && !s.boss.left){
      if(s.boss.elapsed-s.boss.linkAt>=.94 && !s.ultimateTime && !s.skills.length && !T.returning(s))
        approach(s,s.boss);
    } else if(s.phase==='boss' && s.boss.dead) {
      const b=s.boss;
      s.phase=b.mid?'down':'salvage';s.clock=0;
      s.falling=b.mid?b:null;
      if(b.def.id==='usa_apache')b.rotorEpoch=s.time;
      s.shots=[];s.boss=s.ray=s.notice=null;
      for(const e of s.enemies)if(!e.dead && !e.breakOff)T.effect(s,'burst',e.x,e.y,'#ffc04e',30,.35);
      s.enemies=s.enemies.filter(e=>e.breakOff);T.clear(s);
    } else if(s.phase==='down' && s.falling.def.id==='link_j20' && s.clock>=.91 && s.clock-dt<.91){
      A.signature('dragonSplash');
    } else if((s.phase==='down' && s.clock>=(s.falling.def.sinking?.end??1.48) && (!s.falling.rear || s.falling.returnAge>=.68)
        || s.phase==='salvage' && !s.wreck && s.clock>=1.08)
        && !s.ultimateTime && !T.returning(s) && !s.mirror) {
      if(s.falling?.rear) {
        for(const item of s.items){item.y=D.HEIGHT-item.y;item.vy*=-1;}
        s.player.y=D.HEIGHT-118;s.player.motion=null;
        s.shots=[];s.effects=[];s.ray=null;
      }
      if(s.practice && (!s.review || s.review.single || s.round===R.rounds.length-1)){s.victory=true;s.mode='result';return;}
      let index=s.round+1;
      if(index===R.rounds.length) {
        s.loop++;index=0;s.sortie=(s.sortie+1)%12;
        Score.add(s,100000);
        s.payout={title:'LOOP '+s.loop,value:100000*s.mult,life:3};
        s.defeated=[];
      }
      begin(s,index);
    }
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
    T.reinforce(s,e);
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
      if(h.bow){
        const port=unitMuzzle(source);
        h.x0=port.x;h.y0=port.y;
      }else{h.x0=source.x+h.dx;h.y0=source.y+h.dy;}
      h.warn-=dt;
      if (h.warn>0 || (h.bearing!=null && (s.boss.kick || Math.abs(s.boss.barrel-h.bearing)>.002))) return true;
      h.launched=true;
      if (h.cold) T.effect(s,'sequence',h.x0,h.y0,'',92,.55,{row:1});
      if (h.bore) {
        s.boss.kick=.32;
        T.effect(s,'sequence',h.x0,h.y0,'',117,.33,{row:0,angle:-(h.bearing??s.boss.barrel)});
      }
      if (s.map.code==='USA' && !h.bayBomb && h.kind!=='glide') {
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
    const x=D.WIDTH*vary(s,s.rand()<.5?.25:.75,.084);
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
          if(s.boss?.def.id==='usa_sub')m.skin='torpedo';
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
  // Sea impacts, not the whole flight path, throw up a plume.
  function seaSpray(s) {
    s.vapor=s.vapor.filter(v=>s.time-v.at<.67);
    for(const h of s.hazards) {
      if(!h.fired || h.splashed || !(h.ordnance || h.kind==='wake'))continue;
      h.splashed=true;
      for(const i of (s.reduced?[0]:[-1,0,1]))
        s.vapor.push({x:h.x1+i*16,y:h.y1+Math.abs(i)*6,at:s.time,scroll:s.scroll});
    }
  }
  function updateHazards(s,dt) {
    // Detached submunitions enter the simulation on the following tick.
    // Do not overwrite them with the array produced by filter().
    const released=[];
    s.hazards=s.hazards.filter(h=>{
      if (h.railShot) return K3.track(s,h,dt,fire,crater);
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
      if (h.mount && s.boss?.def.country==='USA' && (h.line || h.kind==='longbow')) {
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
      if(h.kind==='cannon' && h.fired)return (h.life-=dt)>0;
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
  // The warning, round and brief flash all follow the same hardpoint.
  function unitMuzzle(e,side=0) {
    if (e.flight) return flights.port(e);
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
    const rail=model==='raptor'?-3:model==='f16' && e.guard?3:0, fore=d;
    return {x:x+rail*Math.cos(a)-fore*Math.sin(a),y:y+rail*Math.sin(a)+fore*Math.cos(a)};
  }
  function fire(s,origin,angle,speed,kind='aim') {
    // Keep the launcher's silhouette when the rack is destroyed or guidance ends.
    const skin=kind==='rocket' && (origin.serial!=null
      ?origin.ground?'cruise':'intercept'
      :s.boss?.def.id==='usa_apache'?'hydra':'intercept');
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
    const velocity=speed*s.speed*(combat?D.BOSS_SHOT:1)*(tempo?.shot||1)*(hot?1.055:1);
    // Even a close pass leaves a readable window after the muzzle flash.
    const v=Math.min(velocity,405+56*s.rank,Math.max(105,T.distance(origin,s.player)*3.8));
    s.bullets.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,
      kind,r:kind==='mine'?8:kind==='aim'?4.5:4,grazed:false});
    const shot=s.bullets[s.bullets.length-1];
    if(skin)shot.skin=skin;
    return shot;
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
          if (s.map.code==='USA' && e.model==='f35c')fire(s,e,aim(s,e),249,'rocket').steer=.31;
          else if (s.map.code==='USA') pairedShot(s,e,321);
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
    if(s.map.code==='USA'){
      // The strike fighter releases at the end of the cue, then pulls clear.
      const h=payload(s,'glide',e,.01,0,8);
      Object.assign(h,{x1:a.x,y1:a.y,arc:0,flight:a.travel,radius:a.r});
      e.role=null;e.lock=null;e.wing=false;e.launched=true;e.fire=Infinity;
      e.speed=260;e.turn=1.6;e.sweep=108;e.age=0;
      return;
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
    }
    const vx=e.x-x,vy=e.y-y;
    const bank=-Math.atan2(vx,Math.max(vy,dt*93));
    e.bank+=T.clamp(bank-e.bank,-dt*4.7,dt*4.7);
    e.fire-=dt;
    lineUp(s,e);
    if (e.fire>0) return;
    if (e.deckRun) {
      if(T.distance(e,s.player)>110){
        fire(s,e,aim(s,e),215,'rocket').steer=.32;
        A.signature('intercept');
      }
      e.fire=Infinity;
    } else {
      const o=unitMuzzle(e);
      fan(s,e,2,212,.187,aim(s,o),'cross');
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
      if(e.exit){
        if(e.ground)e.y+=dt*480;
        else {e.x+=dt*e.exit*645;e.bank=-e.exit*.93;}
        continue;
      }
      if (e.flight) {flights.step(s,e,dt);continue;}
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
      if(e.guard){guardPass(s,e,dt);continue;}
      if (e.interceptor) {heavy.intercept(s,e,dt);continue;}
      if (e.rail) { catapult(s,e,dt);continue; }
      if (e.role) { navalFlight(s,e,dt);continue; }
      if (e.deckRun || e.prism || e.orbit) {wingPass(s,e,dt);continue;}
      if (e.emals) {
        // Leave the bow straight, then bank to the lane marked on deck.
        const u=T.clamp(e.age/.72,0,1);
        e.x=e.startX+(e.lane-e.startX)*u*u*(3-2*u);
        e.y+=dt*e.speed;
        e.bank=(e.startX-e.lane)*u*(1-u)*.014;
        if (e.age>=e.fire && (T.lost(s) || e.y<T.sight(s).y-70)) {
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
      if (e.fire>0 || e.y<0 || (!T.lost(s) && e.y>T.sight(s).y-65) || e.kind==='supply') continue;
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

  function spawnBoss(s,id=s.waveSeed) {
    const W=D.WIDTH, def=D.BOSSES[id], mid=def.mid;
    if (s.map.code==='USA' && (id==='usa_nighthawk' || id==='usa_raider')) sunlight(s,40);
    s.clock=0; s.phase='boss'; s.hazards=[];
    const boss=s.boss={def,mid,deck:[],barrel:0,x:W/2,y:-130,age:0,exposed:false,shed:0,timer:1.35,round:0,travel:0,queue:[],elapsed:0};
    if (def.country==='USA') boss.tempo=D.US_TEMPO[id==='usa_af1'?4:def.branch];
    Object.assign(boss,{rand:s.rand,supportKills:0,skims:0});
    if(id==='usa_sub' && !s.review)boss.launch=D.VIRGINIA.limit;
    if(s.review){
      const deck=patterns(def);
      boss.program=deck.concat('rage',id==='usa_af1'?directives:id==='usa_sub'?['launch']:[]);
      boss.deck=boss.program.slice();
      boss.exposeAt=def.railgun?def.moves.length:Math.ceil(deck.length/2);
    }
    if(s.screen) {
      flights.deploy(s,{kind:s.screen,escort:true});
      boss.timer=2.16;
      A.playEnemyLockOn();
    }
    if(!s.arrival?.donors)s.entryMiss=s.misses;
    s.player.safe=Math.max(s.player.safe,.88);
    const parts=['left','right','engine','core'];
    if (def.pattern==='emals') parts.push('portGun','starboardGun');
    const hullHP=s.hullHP;
    boss.parts=parts.map((part,index)=>{
      const max=hullHP*[.14,.14,.11,1,.065,.065][index];
      return {part,index,hp:max,max,r:[27,27,20,29,14,14][index],x:W/2,y:-130,flash:0,
        ports:weaponPorts(id,index)};
    });
    s.stage.spawned++;
    if (!s.practice || s.review) window.IronGame.Stages?.primePassage(s);
    return boss;
  }
  // The Raider's paired bays feed a shared hull. Never shoot from the glass.
  function weaponPorts(id,index) {
    if (id==='usa_x37b'||id==='iss') return [{}];
    return index===2 || (id==='usa_raider' && index===3) ? [{},{}] : [{}];
  }
  // [기체 폭, 높이/폭, 바깥 부위 X·Y, 안쪽 부위 X·Y, 코어 Y]. 좌표는 그림 중심 기준 폭 비율.
  const mounts={
    recon:     [215,1.5,.065,.314,.216,-.205,.405],
    blackout:  [285,1,.173,.009,.071,.186,.25],
    virginia:  [147,2.1,.135,-.37,.08,-.83,.17],
    longbow:   [176,1.5,.373,.31,.188,-.064,.335],
    cannon:    [164,1.547,.19,-.16,.19,-.32,-.03],
    // Bow-on Ford: side turrets, launch strips and deck center.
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
    const {width,height,top,entryY}=geometry(pattern);
    let w=width;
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
    if(b.pursuit){Hunt.pose(b);w=b.width;}
    else heavy.interceptPose(b,span);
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
      p.recoil=Math.max(0,(p.recoil||0)-dt*6);
      const {x:tx,y:ty}=T.sight(s);
      const track=p.track;
      if (track && b.elapsed>track.end+.1) p.track=null;
      const u=track?T.clamp((b.elapsed-track.start)/(track.end-track.start),0,1):0;
      const target=p.track ? track.center+track.side*(.53-.98*u):
        Math.atan2(tx-p.x,Math.max(45,ty-p.y));
      const turn=p.turn||0;
      if (!p.recoil || p.track) p.turn=turn+T.clamp(target-turn,-4.8*dt,4.8*dt);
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
  // Side launchers share the damage state of the adjacent Phalanx mount.
  // A lost deck can still call aircraft already airborne, never launch from a wreck.
  function fordMissiles(s,b,count,sign,wide=false) {
    const cells=b.parts.slice(0,2).filter(p=>!p.dead);
    if(!cells.length)return;
    if(sign<0)cells.reverse();
    for(let j=0;j<count;j++){
      const p=cells[j%cells.length], side=p.index?1:-1;
      const h=payload(s,'intercept',p,.72+j*(wide?.32:.24));
      h.dx=side*19;h.dy=-15;h.x0=p.x+h.dx;h.y0=p.y+h.dy;
      const k=j-(count-1)/2;
      h.x1=T.clamp(h.x1+sign*k*(wide?83:57),35,D.WIDTH-35);
      h.y1=T.clamp(h.y1+(j%2?26:-31),110,D.HEIGHT-35);
      h.bend=side*Math.min(wide?88:39,Math.max(0,side<0?h.x0-9:D.WIDTH-h.x0-9));h.arc=wide?82:18;
      h.flight=wide?1.05:.77;h.radius=wide?42:32;
    }
    A.playEnemyLockOn();
  }
  function reserveFlight(s,b,sign){
    for(const side of [-sign,sign])spawn(s,'fighter',D.WIDTH*(.5+side*.32),-42,{
      model:'hornet',side,launched:true,speed:199,sweep:73,turn:1.7,fire:1.04,hp:140*s.difficulty.hp});
    b.timer=2.2;
  }
  function sortie(s,port,side,model) {
    if (port.dead) return;
    const navy=model==='hornet';
    if (navy && s.rand()<.58) model='f35c';
    const plane=spawn(s,'fighter',port.x,port.y+15,{model,launched:true,side,
      speed:vary(s,184,22),sweep:vary(s,112,48),turn:vary(s,2.21,.52),
      fire:vary(s,navy?.61:.78,.12),hp:78*s.difficulty.hp});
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
      h.life=.32;b.kick=.32;
      fire(s,origin,angle,568,'rocket').skin='dart';
      A.signature('cannon',true);
    } else if (h.kind==='longbow') {
      const pod=h.mount, spread=pod.index?1:-1;
      const release=i=>{
        fire(s,pod,Math.atan2(h.y1-pod.y,h.x1-pod.x)+i*spread*.105,308,'rocket');
        A.signature('rocket');
      };
      release(0);
      burst(b,pod,2,.124,j=>release(j?1:-1),.124);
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
    const turn=p.turn||0, length=(p.index?20:16)-recoil;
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
  // as the other salvos. Snapshot the targets once, before the warning appears.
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
          const j=Math.floor(s.rand()*(i+1));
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
    longbow:['rockets','chain','hellfire','m230'],
    cannon:['cannon','triple','shrapnel','flanks','salvoArc','canister'],
    emals:['relay','scissors','scramble','lattice','stagger','gunline'],
    carrier:['ramSalvo','catapult','broadside','seaSparrow','ciws','overwatch'],
    pincer:['ghost','pincer','curtain','pods','carpetRun','scatter'],
    executive:['honorGuard','redline','salute','skyNet','engineWash','starfall'],
    sentinel:['split','pulse','meteor','escort','barrage','twist']
  };
  const specials={
    usa_apache:'hammerhead',usa_abrams:'flechette',usa_sub:'crossWake',
    usa_ford:'deckTrap',usa_raptor_mid:'echoPass',usa_raider:'forkBomb',
    usa_fury:'orbit',usa_f47:'relayBeam',usa_af1:'diamondBreak'
  };
  function patterns(def) {
    const moves=def.railgun || def.joint?def.moves.slice():def.raid?[]:def.world?Ops.deck(def):repertoires[def.pattern].slice();
    if (def.railgun) moves.push(...def.siegeMoves);
    if (specials[def.id]) moves.push(specials[def.id]);
    if (D.FLIGHT_PLANS[def.id]) moves.push(...Object.keys(D.FLIGHT_PLANS[def.id]));
    return moves;
  }
  const directives=['wingLock','thunderRun','lastDirective'];
  function shuffle(b) {
    if (!b.deck.length) {
      b.deck=b.def.railgun ? (b.siegeMode?[...b.def.siegeMoves,'thunderclap']:b.def.moves.slice()) : patterns(b.def);
      for (let i=b.deck.length-1;i>0;i--) {
        const j=Math.floor(b.rand()*(i+1));
        [b.deck[i],b.deck[j]]=[b.deck[j],b.deck[i]];
      }
      // Give the opening helicopter time to demonstrate the gun before its armor breaks.
      if (b.def.id==='usa_apache' && !b.attack) {
        const i=b.deck.indexOf('m230');
        if (i>1) {
          const slot=i%2;
          [b.deck[slot],b.deck[i]]=[b.deck[i],b.deck[slot]];
        }
      }
      if (b.def.id==='link_j20' && !b.attack) {
        const i=b.deck.indexOf('veil');
        [b.deck[0],b.deck[i]]=[b.deck[i],b.deck[0]];
      }
      if (b.def.railgun && !b.siegeMode && !b.attack) {
        const i=b.deck.indexOf('railShot');
        [b.deck[0],b.deck[i]]=[b.deck[i],b.deck[0]];
        // Teach the straight rail first, then the two-stage ground burst.
        const j=b.deck.indexOf('thunderclap');
        [b.deck[1],b.deck[j]]=[b.deck[j],b.deck[1]];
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
  // The sight cue is a point in the scrolling playfield. The turret compensates
  // for the helicopter's lateral drift, but cannot follow a dodge after lock.
  function spotChin(s,b,pass) {
    const mark=T.sight(s);
    pass.x=mark.x;
    pass.y=Math.max(mark.y,chainGun(b).pivot+58);
    A.signature('feed');
  }
  function trainChin(s,b,dt) {
    const sweep=b.chin;
    if (sweep && (sweep.bursts ? b.elapsed>sweep.end+.18 : !b.queue.length || b.elapsed>sweep.end+.07)) b.chin=null;
    if (b.chin?.bursts) {
      if (sweep.next && b.elapsed>=sweep.next.acquire) {
        Object.assign(sweep,sweep.next,{next:null});
        spotChin(s,b,sweep);
      }
      const gun=chainGun(b), t=b.elapsed-sweep.start;
      const angle=Math.atan2(sweep.x-b.x,Math.max(40,sweep.y-gun.pivot));
      const vibration=t<0?0:.009*Math.sin(43*t)+.005*Math.sin(81*t);
      const target=T.clamp(angle+vibration,-1.12,1.12);
      b.chinTurn=gun.turn+T.clamp(target-gun.turn,-4.9*dt,4.9*dt);
      return;
    }
    const aim=b.chin?T.clamp((b.elapsed-sweep.start)/(sweep.end-sweep.start),0,1):0;
    const progress=b.chin?.reverse?1-Math.abs(2*aim-1):aim;
    const target=b.chin?sweep.bearing+sweep.sign*(progress-.5)*sweep.arc:0;
    const position=b.chinTurn||0;
    b.chinTurn=position+T.clamp(target-position,-3.6*dt,3.6*dt);
  }
  function apache(s,b,move) {
    const [left,right]=b.parts,chin=chainGun(b);
    const pods=[left,right].filter(p=>!p.dead);
    if (move==='m230') {
      // Roughly ten rounds per second. The second group gets a fresh sighting.
      const step=.096, first=b.exposed?12:9, second=b.exposed?13:11;
      const lead=.55, stop=lead+(first-1)*step, resume=stop+.58;
      const end=resume+(second-1)*step;
      b.chin={bursts:true,start:b.elapsed+lead,stop:b.elapsed+stop,end:b.elapsed+end,
        next:{acquire:b.elapsed+stop+.08,start:b.elapsed+resume,stop:b.elapsed+end}};
      spotChin(s,b,b.chin);
      for (const [delay,count] of [[lead,first],[resume,second]]) {
        burst(b,b.parts[3],count,step,j=>{
          const gun=chainGun(b);
          const shot=fire(s,gun,Math.PI/2-gun.turn,364,'m230');
          shot.tracer=j%3===0;
          b.chinShot=b.elapsed;
          A.signature('m230',false,true);
          if(j===count-1) {
            A.signature('gunTail');
            b.timer=Math.max(b.timer,.54);
          }
        },delay);
      }
      b.timer=end+.62;
    } else if (move==='hellfire' && pods.length) {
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
    const [port,starboard,,core]=b.parts;
    const silos=[port,starboard].filter(p=>!p.dead);
    const bow=core;
    // The timed finisher is never shuffled into the ordinary attack deck.
    if(move==='launch'){
      b.launch=10;
      A.strike('warn',s.pace);
      return;
    }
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
      if(b.exposed)payload(s,'torpedo',core,1.46,22);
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
      const shot=payload(s,'torpedo',bow,.62,1);
      shot.flight=.89;shot.radius=41;
      A.signature('ping');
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
      case 'crossWake': {
        // A quick center shot follows the crossing outer wakes.
        for(const [i,side] of [-sign,sign,0].entries()){
          const h=payload(s,'torpedo',core,.64+i*.39,side||sign);
          h.x1=T.clamp(h.x1-side*95,38,W-38);h.bend=side*98;
          h.flight=side?1.3:.94;h.radius=hard?41:36;
        }
        b.timer=3.62;A.signature('ping');break;
      }
      case 'deckTrap': {
        // The jets start on real launch strips. Each pulls off the deck,
        // fires a short-range missile and banks out to sea.
        for (const [j,side] of [sign,-sign].entries()) deckRun(s,b,side,.17+j*.36);
        for (const gun of sides) burst(b,gun,4,.29,j=>{
          fordShot(s,gun,227+j*9,'cross');
          if (gun===sides[0] || sides[0].dead) A.signature('chain',false,true);
        },.69);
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
    }
  }
  function extraAttack(s,b,move,v,sign) {
    const [left,right,engine,core]=b.parts, hard=b.exposed;
    const sides=[left,right].filter(p=>!p.dead);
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
        // One cartridge, a forward spread of pellets and a single recoil.
        b.canister=[T.clamp(Math.atan2(T.sight(s).x-b.x,Math.max(110,T.sight(s).y-b.y)),-.58,.58)];
        burst(b,core,1,0,()=>{
          const p=tankGun(b);
          fan(s,p,hard?13:11,273,.069,down-p.angle,'cross');
          b.kick=.32;flare(p,41);A.signature('shrapnel',true);
        },.59);
        b.timer=2.05;break;
      case 'seaSparrow': {
        fordMissiles(s,b,4,sign,true);
        b.timer=2.64;A.playEnemyLockOn();break;
      }
      case 'ciws': {
        const count=hard?12:9, step=.101;
        sides.forEach((p,i)=>{
          const lead=.38+.18*i, side=p===left?1:-1;
          if (p!==core) {
            const center=Math.atan2(T.sight(s).x-p.x,Math.max(120,T.sight(s).y-p.y));
            p.track={center,side,start:b.elapsed+lead,end:b.elapsed+lead+(count-1)*step};
          }
          burst(b,p,count,step,j=>{
            fordShot(s,p,v*.95,'cross');
            if (!i || sides[0].dead) A.signature('chain',false,true);
          },lead);
        });
        b.timer=2.61;A.signature('feed');break;
      }
      case 'overwatch':
        if(!engine.dead) burst(b,engine,4,.32,j=>{
          const i=j%2;
          sortie(s,engine.ports[i],i?1:-1,'hornet');flare(engine.ports[i]);
        });
        if(engine.dead)fordMissiles(s,b,3,sign);
        b.timer=2.82;A.signature('catapult');break;
      case 'pods':
      case 'scatter':
        bomberPass(s,b,move,sign);
        break;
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
        b.timer=2.86;A.playEnemyLockOn();break;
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
    // A side entry must be visible for the entire wind-up. Keep the
    // warning on screen even for the slowest approach on a tall phone.
    if(e.lateral && (e.x<8 || e.x>D.WIDTH-8))e.fire=Math.max(.43,e.fire-dt);
    else e.fire-=dt;
    lineUp(s,e);
    if (e.fire<=0) {
      const heading=aim(s,unitMuzzle(e));
      if (T.lost(s) || e.y<T.sight(s).y-52) {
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
  function bomberPass(s,b,move,sign){
    const W=D.WIDTH,H=D.HEIGHT,mark=T.sight(s);
    const sweep=move==='curtain', cross=move==='pincer', glide=move==='pods';
    const pairs=sweep?3:2;
    for(let j=0;j<pairs;j++)for(const i of [0,1]){
      const side=i?1:-1;
      const h=payload(s,'intercept',b.parts[3],.72+j*(sweep?.45:.77)+(side===sign?.11:0));
      const rack=h.source.ports[i];
      h.rail=i;h.x0=rack.x;h.y0=rack.y;h.bayBomb=true;h.arc=0;
      const spread=sweep?.255:cross?.34-j*.26:glide?.08+j*.18:.22-j*.14;
      const cx=sweep?W*(.5+sign*(j-1)*.137):mark.x;
      h.x1=T.clamp(cx+W*spread*side*(cross?-1:1),37,W-37);
      h.y1=T.clamp(sweep?H*(.54+j*.17):mark.y+(j?25:-48)+side*25,H*.42,H-38);
      h.bend=side*(glide?99:cross?-35:14);h.flight=glide?1.18:.83;
      h.radius=sweep?39:47;
      if(move==='scatter' && (i===j || b.exposed))h.fragments=9;
    }
    b.timer=2.89;A.playEnemyLockOn();
  }
  // The VC-25A is a command transport. All lethal fire belongs to live
  // escorts. Profiles are [pairs, entry spacing, lateral travel, missile mix].
  const patrols={
    honorGuard:[1,0,.18,0], redline:[2,.77,.62,1], salute:[2,.44,.32,0],
    skyNet:[2,.62,.15,2], engineWash:[2,.52,.72,0], starfall:[2,.79,.4,2],
    diamondBreak:[3,.37,.46,1], countermeasures:[2,.91,.21,1], motorcade:[3,.63,.66,1],
    wingLock:[3,.75,.24,2], thunderRun:[3,.68,.73,0], lastDirective:[4,.65,.53,1],
    rage:[3,.65,.49,1]
  };
  function commandSalvo(s,b,move,sign){
    const [pairs,gap,travel,mix]=patrols[move];
    const directive=directives.includes(move);
    b.timer=(directive?3.75:2.56)+(pairs-1)*gap;
    if(directive || move==='rage'){
      b.rage={role:'eagle',command:directive?move:null,at:b.elapsed,end:b.elapsed+b.timer};
      A.overdrive(b.def,'charge');
    }
    for(let row=0;row<pairs;row++)for(const side of [-sign,sign]){
      const missile=mix===2 || mix===1 && (row%2===0)===(side===sign);
      const span=.39-row*.065;
      const x=D.WIDTH*(.5+side*span);
      const delay=gap*row+(side===sign?.22:0);
      const guard={x,delay,missile,travel:Math.min(travel,span+.39),run:missile?3.9:3.35};
      spawn(s,'fighter',x,-36,{guard,model:missile?'raptor':'f16',launched:true,
        side,bank:0,fire:delay+(missile?1.24:1.06),hp:(b.exposed?510:365)*s.difficulty.hp});
    }
    A.signature(directive?move:move==='diamondBreak'?'diamond':'escort');
  }
  function guardPass(s,e,dt){
    const g=e.guard,u=T.clamp((e.age-g.delay)/g.run,0,1);
    const dx=-e.side*D.WIDTH*g.travel;
    e.x=g.x+dx*u*u*(3-2*u);
    e.y=-36+(D.HEIGHT+115)*(.78*u+.22*u*u);
    e.bank=-Math.atan2(dx*6*u*(1-u),(D.HEIGHT+115)*(.78+.44*u));
    e.fire-=dt;
    if(e.fire<=.42 && e.snipe==null && e.y>0){
      e.snipe=aim(s,e);A.playEnemyLockOn();
    }
    lineUp(s,e);
    if(e.fire>0)return;
    if(T.distance(e,s.player)<110 || T.sight(s).y<e.y+66){
      e.fire=Infinity;e.burst=null;
    }else if(e.burst)nextRound(s,e);
    else if(g.missile){
      fire(s,e,e.snipe,224,'rocket').steer=.42;
      e.fire=Infinity;A.signature('intercept');
    }else{
      ripple(s,e,e.snipe,324,strafe,.079,'cross');A.signature('chain',false,true);
    }
    if(!e.burst)e.snipe=null;
  }
  function salvoUSA(s,b) {
    const [left,right,engine,core]=b.parts, n=b.round++, hard=b.exposed;
    const v=254+s.threat*12, H=D.HEIGHT, W=D.WIDTH;
    const sign=n%2?1:-1, move=nextAttack(b);
    if (move===specials[b.def.id]) return specialty(s,b,move,sign);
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
      if (move==='ramSalvo') {
        fordMissiles(s,b,hard?5:3,sign);
        b.timer=2.57;
      } else {
        for(const p of [left,right])if(!p.dead)
          burst(b,p,move==='broadside'?8:4,.093,j=>{
            fordShot(s,p,v+34,'cross');
            if(j%3===0)A.signature('chain',false,true);
          },.43+.21*p.index);
        b.timer=hard?1.78:2.08;
      }
    } else if (b.def.pattern==='pincer') {
      if (move==='ghost') {
        b.cloak={age:0};
        A.signature('vanish');
        b.timer=4.24;
        return;
      }
      bomberPass(s,b,move,sign);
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
    const move=nextAttack(b),flip=s.rand()<.5,hard=b.exposed;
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
    if (b.def.railgun) return K3.locate(b);
    if (b.def.orbital) return O.locate(b);
    if (b.def.pattern==='emals') return locateDeck(b);
    if (b.def.world) return Ops.locate(b);
    locateUSA(b);
  }
  function rearAmbush(s,b) {
    // No stray shots or stale locks across the change of view. The pose
    // runs on the fixed combat clock and survives a pause at any point.
    T.clear(s);s.ray=s.notice=null;s.shots=[];s.effects=[];
    b.cloak=b.ambush=null;b.breakAway=false;
    b.turnCut={age:0,x:s.player.x/D.WIDTH,y:s.player.y/D.HEIGHT};
    b.attack='rage';b.round++;
    s.player.motion=null;
    A.signature('vanish');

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
    if(b.def.id==='link_j20'){
      const move=nextAttack(b);
      b.round++;
      if(move==='rage'){
        b.ragedExposed=b.exposed;b.sinceRage=0;b.nextRage=b.elapsed+13;
      }else b.sinceRage=(b.sinceRage||0)+1;
      window.IronGame.Dragon.launch(s,b,move,payload);
      return;
    }
    if(b.def.railgun) {
      const move=nextAttack(b);
      b.round++;
      K3.salvo(s,b,move,payload);
      return;
    }
    if(b.def.id==='usa_ford' && b.parts[0].dead && b.parts[1].dead){
      const move=nextAttack(b),sign=b.round++%2?1:-1;
      if(move==='rage'){b.ragedExposed=b.exposed;b.nextRage=b.elapsed+10;b.sinceRage=0;}
      if(b.parts[2].dead)reserveFlight(s,b,sign);
      else{
        for(const side of [-1,1])deckRun(s,b,side,side===sign?.18:.57);
        b.timer=move==='rage'?1.8:2.41;
      }
      return;
    }
    if (b.deck[0]==='rage') {
      b.deck.shift();
      if (b.def.id==='usa_raptor_mid' && (b.exposed) && !b.rear) {
        rearAmbush(s,b);return;
      }
      b.attack='rage';b.round++;
      if(b.def.id==='usa_af1')commandSalvo(s,b,'rage',b.round%2?1:-1);
      else if (b.def.orbital) orbital.salvo(s,b,'rage',b.round%2?1:-1);
      else if (b.def.raid && !b.def.joint) heavy.raid(s,b,'rage',b.round%2?1:-1);
      else heavy.salvo(s,b);
      if (b.def.id==='usa_ford') trainFord(s,b,0);
      b.nextRage=b.elapsed+(b.exposed?8:12)+(b.mid?1.4:0);
      b.sinceRage=0;
      b.ragedExposed=b.exposed;

      return;
    }
    b.sinceRage=(b.sinceRage||0)+1;
    shuffle(b);
    if(b.def.id==='usa_af1')commandSalvo(s,b,nextAttack(b),b.round++%2?1:-1);
    else if (D.FLIGHT_PLANS[b.def.id]?.[b.deck[0]]) {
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

  }
  function reviewStop(s) {
    return 2*s.round+Number(s.phase!=='wave');
  }
  function seekAttack(s,index) {
    const old=s.boss;
    if(!s.review || s.mode!=='paused' || !old || old.dead || !Number.isInteger(index) ||
        index<0 || index>=old.program.length)return false;
    if(old.rear || old.turnCut)s.player.y=D.HEIGHT-118;
    s.strike=null;s.player.motion=null;
    s.enemies=[];s.bullets=[];s.effects=[];s.surfaceMarks=[];s.vapor=[];s.notice=null;
    if(old.trio){
      s.retreat=false;
      window.IronGame.Interceptors.start(s,index);
      return true;
    }
    const b=spawnBoss(s);
    if(b.def.id==='usa_blackbird')Hunt.start(s,b,true);
    b.deck=b.program.slice(index);b.round=index;
    b.age=1.15;b.timer=.42;
    locate(b);
    return true;
  }
  // Run each authored move once. Don't cut a dive, salvo or the Raptor's
  // reverse pass short. The final scripted hit uses the normal wreck path.
  function reviewBoss(s,b) {
    if(b.dragon || b.launch!=null || b.railCycle || b.timer>0 || b.hold || b.ambush || b.cloak || b.run || b.queue.length || b.launches?.length)return;
    if(b.def.railgun && b.round>=b.exposeAt && !b.siegeMode){
      b.exposed=true;
      K3.deploy(s,b);
      return;
    }
    if(b.round>=b.exposeAt)b.exposed=true;
    if(b.deck.length){
      salvo(s,b);
      return;
    }
    if(b.rage || s.hazards.length)return;
    b.exitAt??=b.elapsed+1.05;
    if(b.elapsed>=b.exitAt)T.hit(s,b.parts[3],b.parts[3].max);
  }
  // The launch is a fictional US-only fail state. In review it is a
  // seekable finale with exactly the same timeline and no loss of progress.
  function startStrike(s,b) {
    T.clear(s);
    b.cloak=b.rage=null;b.shock=0;s.vapor=[];s.payout=null;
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

    // Finish the demonstration without awarding a kill or producing a second wreck.
    s.strike=s.boss=null;
    s.cleared++; // In review this counts completed demonstrations only.
    s.player.safe=2;s.player.entry=.45;
    A.setBgmIntensity('normal');
    s.phase='salvage';s.clock=1.08;
    flow(s,0);
  }
  function bossMotion(s,dt) {
    const b=s.boss;
    if (b.dead) return;
    if (b.trio)return window.IronGame.Interceptors.update(s,b,dt,fire);
    b.age+=dt;b.elapsed+=dt; b.timer-=dt; b.shed=Math.max(0,b.shed-dt);
    b.shock=Math.max(0,(b.shock||0)-dt);
    if (b.rage && b.elapsed>=b.rage.end) b.rage=null;
    if (b.tempo && b.exposed) b.overheatAt??=b.elapsed;
    if (b.launch!=null && !s.hitStop?.terminal && !s.ultimateTime) {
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
    if (b.def.railgun) K3.move(b,s,dt);
    if (b.dragon) window.IronGame.Dragon.tick(b,dt);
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
    if(b.pursuit){
      Hunt.chase(s,b,dt);
      if(!b.pursuit.range && !s.enemies.length)s.ray=null;
      if(b.pursuit.phase==='escape')return;
    }
    // Refresh the live locks after motion. No changes to trajectories past release.
    if (b.def.country==='USA' || b.def.joint || b.def.railgun) for (const h of s.hazards) {
      if (h.ordnance && h.source.part && !h.bore && !h.launched) {
        const o=h.rail==null?h.source:h.source.ports[h.rail];
        h.x0=o.x+h.dx;h.y0=o.y+h.dy;
      }
    }
    flights.tick(s,b,dt);
    if (b.run) heavy.interceptClock(s,b,dt);
    if (b.def.id==='usa_abrams') trainFlanks(s,b,dt);
    if (b.def.id==='usa_apache') trainChin(s,b,dt);
    if (b.def.id==='usa_ford') trainFord(s,b,dt);
    if (b.def.country==='USA') field.flush(s,b,dt);
    if (b.def.pattern==='emals') launchDeck(s,b,dt);
    if(s.review)return reviewBoss(s,b);
    if (!b.breakAway && !b.dragon && !b.railCycle && b.timer<=0 && !b.hold && !b.ambush && !b.cloak && !b.run && !b.queue.length && !b.launches?.length) {
      const phaseChange=b.exposed && !b.ragedExposed;
      const due=phaseChange || b.elapsed>=(b.nextRage??(b.mid?9:12));
      const order=b.def.id==='usa_af1' && commandOrder(b);
      if (b.def.id==='link_j20' && phaseChange)b.deck.unshift('rage');
      else if (order) b.deck.unshift(order);
      else if (due && !(b.launch<7) &&
          (((b.tempo || b.def.railgun) && phaseChange && b.attack!=='rage') || b.sinceRage>=(phaseChange?2:b.exposed?3:4)))
        b.deck.unshift('rage');
      salvo(s,b);
      bossRhythm(s,b);
    }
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
        if (h.railShot && h.launched && h.liveStep &&
            G.separation({x:h.lastX,y:h.lastY},h,p)<=D.CORE+h.radius) {
          T.damagePlayer(s);break;
        }
        if (D.flightContact(h) && h.launched && !h.fired &&
            G.separation({x:h.lastX,y:h.lastY},h,p)<D.CORE+D.CONTACT_RADIUS) {
          T.damagePlayer(s);break;
        }
        if (!h.fired || (!h.signature && !h.ordnance ) || !h.radius) continue;
        const target={x:h.x1,y:h.y1};
        const distance=h.line
          ? G.separation({x:h.x0,y:h.y0},target,p) : T.distance(target,p);
        if (distance<=h.radius+D.CORE) {
          T.damagePlayer(s);
          return;
        }
      }
      for (const e of s.enemies) {
        if (!e.dead && !e.exit && !e.rail && !e.cloak && !e.ground && T.distance(e,p)<e.r*.77+D.CORE) { T.damagePlayer(s); break; }
      }
      const boss=s.boss;
      if (boss && !boss.dead && !boss.cloak && boss.parts.some(t=>!t.dead && (boss.trio
          ? boss.age>=1 && G.hullContact(t,p,p,D.CORE)
          : t.ports.some(o=>T.distance(o,p)<t.r+D.CORE)))) T.damagePlayer(s);
    }
  }
  function update(s,dt,input) {
    if (s.strike) {strike(s,dt);return;}
    // Resolve the last fall against a frozen battlefield. A projectile
    // already in flight cannot grant a posthumous extend or record.
    if(s.hitStop?.terminal) {
      for(const f of s.effects)f.life-=dt;
      s.effects=s.effects.filter(f=>f.life>0);
      if((s.hitStop.life-=dt)<=1e-9){s.hitStop=null;s.mode='result';}
      return;
    }
    s.elapsed+=dt;
    s.cooldown=Math.max(0,s.cooldown-dt);
    Score.tick(s,dt);
    if(s.blend && (s.blend.age+=dt)>=s.blend.duration)s.blend=null;
    if(s.phase==='approach'||s.phase==='flyby')dt*=s.entryRate;
    const returning=T.returning(s);
    const absent=returning && s.map.code==='USA' && s.suit.id==='kizaru';
    // Only the returning pilot is out of combat. Keep timers, enemy
    // guidance, muzzle poses and every released projectile in motion.
    if (returning) {
      if (!absent) {
        for (const fx of s.effects) fx.life-=dt;
        s.effects=s.effects.filter(f=>f.life>0);
        for (const unit of s.enemies) unit.flash=Math.max(0,unit.flash-dt);
        if (s.boss) for (const part of s.boss.parts) part.flash=Math.max(0,part.flash-dt);
      }
      if (s.hitStop) {
        if ((s.hitStop.life-=dt)<=1e-9) {
          s.hitStop=null;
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
    const duel=s.boss;
    if (duel?.breakAway && !absent && !s.ultimateTime && !s.skills.length) rearAmbush(s,duel);
    if (duel?.turnCut) {turnStep(s,duel,dt);return;}
    if (!absent && s.hitStop && (s.hitStop.life-=dt)<=0) s.hitStop=null;
    if (s.phase==='flyby' || s.phase==='approach') {
      const trigger=D.plateStart(s)+.06;
      if (s.waveSeed==='usa_f47') {
        const onset=s.phase==='flyby'?5:.035;
        if (s.clock<onset && s.clock+dt>=onset) A.identify(s.entryRate*s.pace);
      }
      if (s.clock<trigger && s.clock+dt>=trigger) A.breach(D.branch(s.waveSeed),s.entryRate*s.pace);
    }
    if (s.phase==='down' && timedFall(s.falling)) {
      s.clock+=dt;
      const fall=s.falling;
      if (fall.rear && !s.ultimateTime && s.clock>=.80) {
        fall.returnY??=s.player.y/D.HEIGHT;
        fall.returnAge=Math.min(.68,(fall.returnAge||0)+dt);
        const v=fall.returnAge/.68,y=fall.returnY*D.HEIGHT;
        s.player.y=y+(118-y)*v*v*(3-2*v);
      }
      const sink=fall.def.sinking;
      // A second slowdown on magazine rupture, with the water still moving.
      const u=T.clamp((s.clock-.94)/.54,0,1);
      const rate=s.clock<.075?0:sink?
        .74-.56*Math.exp(-(((s.clock-sink.burst)/.35)**2))+.26*u:
        .28+.72*u*u*(3-2*u);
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
    s.time+=dt;
    if (s.space) s.space.time+=dt;
    if (s.phase==='flyby') {
      s.scroll+=s.map.speed*dt*.45;
      s.clock+=dt;
      if (s.clock<D.FLYBY_DURATION) { A.flyby(s.clock,s.entryRate*s.pace); return; }
      A.stopFlyby();
      p.x=D.WIDTH/2; p.y=D.HEIGHT*.845; p.safe=Math.max(p.safe,1.35);
      spawnBoss(s);
      locate(s.boss);
      return;
    }
    if (!absent) for (const k of ['safe','entry','shield']) p[k]=p[k]>dt+1e-9?p[k]-dt:0;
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
      if(s.waveSeed==='usa_blackbird'){
        // Keep horizontal steering available as the camera eases ahead of the pursuer.
        const u=T.clamp(s.clock/(a.duration*.7),0,1);
        p.y=Math.min(p.y,D.HEIGHT*(1-.55*u*u*(3-2*u)));
      }
      if (a.towers) for (const tower of a.towers)
        if (s.clock-dt<tower.at && s.clock>=tower.at) A.lightSound('mast',tower.kind,s.pace);
      if (s.waveSeed==='usa_raider' && s.clock>=2 && a.sheltered===null) {
        const cover=D.cover(a);
        a.sheltered=T.distance(p,cover)+D.CORE<=cover.r+1e-7;
        if(a.sheltered)Score.add(s,3000,true);
      }
      if (s.waveSeed==='usa_raider' && s.clock>=3.44 && s.clock-dt<3.44) A.signature('glitch');
      if (s.clock>=a.duration) {
        const b=spawnBoss(s);
        b.age=1.15;
        if(s.waveSeed==='usa_blackbird')Hunt.start(s,b);
        if (a.towers) b.ruins={towers:a.towers,scroll:s.scroll,duration:a.duration};
        if(!s.screen)b.timer=1.04;
        locate(b);
        // No free lock before the first split, and no lost taps after contact.
        if (b.def.id==='link_j20') salvo(s,b);
        s.arrival=null;
      }
      return;
    }
    if(duel?.pursuit && duel.pursuit.phase!=='chase'){
      s.clock+=dt;s.scroll+=s.map.speed*dt;
      Hunt.scramble(s,duel,dt);
      locate(duel);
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
    if (s.phase==='approach' || s.phase==='flyby' || s.mode!=='playing')return;
    const domain=s.suit.id==='gojo' && s.ultimateTime>0;
    const step=frozen?0:domain?dt*.23:dt;
    const groundStep=s.map.speed*step;
    s.scroll+=groundStep;
    if (s.surfaceMarks.length) s.surfaceMarks=s.surfaceMarks.filter(m=>m.y+s.scroll<D.HEIGHT+m.r*2);
    {
      if (!frozen) {
        enemies(s,step,groundStep);
        if (!s.space) updateHazards(s,step);
        if (s.map.code==='USA' && s.encounter===1 && (s.vapor.length || s.hazards.length)) seaSpray(s);
        if (s.boss) bossMotion(s,step);
        // Track both live lenses after their motion, ahead of collision.
        if (s.space) updateHazards(s,step);
        if(s.strike || s.boss?.turnCut || s.boss?.pursuit?.phase==='escape')return;
      }
      if(!s.review){
        Skills.update(s,dt);
        if (absent || (s.boss?.pursuit && !s.boss.pursuit.range && !s.enemies.length) || (s.boss?.trio && s.boss.age<1) || s.wreck || s.phase==='down' || s.phase==='salvage' || s.retreat) G.fly(s,dt); else G.update(s,dt);
      }
      if (!frozen && !s.stasis) {
        incoming(s,step);
      }
    }
    if (!s.hitStop?.terminal && s.mode==='playing') T.drift(s,dt);
  }
  function advance(s,elapsed,input={x:0,y:0}) {
    if (s.mode!=='playing') return;
    s.lag+=elapsed*s.pace;
    while (s.lag+1e-10>=stepTime && s.mode==='playing') {
      s.lag-=stepTime;
      update(s,stepTime,input);
    }
  }
  return {reviewStop,seekAttack,incoming,geometry,chainGun,unitMuzzle,fordMuzzle,flankMuzzle,auxiliary,longbowPose,usRoute,patterns,tankGun,start,advance,spawnBoss,locate,weaponPorts,spawn,fire,salvo,launchHazard};
})(window.IronGame);
