/* Earth flight model. One 120 Hz clock. Civilians, dock hardware, warheads
   and the tow ring never enter either the ordnance or target collections. */
'use strict';
window.IronGame.EarthFlight=(function({Data:D,Campaign:C,Arsenal:G,Tactics:T,Abilities:B,Audio:A,EarthSound:S,EarthStory:{refit},Reel}){
  const {sin,cos,PI,exp,hypot}=Math,{clamp,distance}=T;
  const sat=n=>clamp(n,0,1), ease=x=>sat(x)**2*(3-2*sat(x));

  const calls=['F-22   /   Raptor','J-20   /   Mighty Dragon','Su-57   /   Felon','UNISON','UNISON'];

  const fittings={
    rig:['Tow assist','Faster hauls and a longer line.'],
    flux:['Induction coils','First graze in each chain restores 3 SP.'],
    guard:['Rescue beacon','One shield charge per sortie.'],
    focus:['Cutting lens','15% more damage during an opening.'],
    cells:['Reserve cells','Start each combat with at least 45 SP.'],
    wake:['Wake drive','Draw in pickups from twice as far.']
  };
  const briefs={
    tram:'The ring catches on contact. Climb slowly with the car until it locks into the blue cradle.',
    rings:'Fly through all four gold marks. Your cutter fires automatically. Q fires a beam. W clears nearby rounds.',
    locks:'Fly through the sights, then draw them to the marked stretch of open water.',
    leaders:'Hold their attention. Watch for a diving pass, an arcing fan and a turn back over the beacon.',
    deckwing:'Watch the deck. Recalled drones can launch again in a tighter formation.',
    raptor:'Fly between the trails. Shield hits charge SP. Strike on OPEN for more damage.',
    mechanic:'Tow the occupied lift to the rescue launch. The flight deck stays off your target list.',
    rail:'The lift is clear. Cut both catapult drives. The red targeting lamps fire in sequence.',
    lane:'Tag the fan and dive. Keep it below Flight 708. Weapons hold fire over the passenger route.',
    dragon:'Look for the hole in the rotating fan. Strike when the canards fold back.',
    relay:'Take both repeaters offline. The second salvo closes the gap between the first six rounds.',
    polarLocks:'Cross both sights before the wings collide. Move to the marked stretch of empty ice.',
    felon:'The jet doubles back. A line of rising crystals marks where the next burst will hit.',
    hangar:'Cut the two ice projectors. Follow a trail only after its crystals fall.',
    converge:'Evade all three wings until the national controllers release their keys.',
    unison:'Wake, fan, ice, then all three. Hold the center of the gap during LINK to recover SP.',
    tanker:'Clear the debris. Stay close while towing. Pull away quickly to release and fire again.',
    guard:'Shoot the capture boats. If a clamp stops the pump, fly through the blue joint or destroy its tug.',
    pursuit:'Force the restraint arms open. When the ship can pass, watch for stranded passengers.',
    brace:'Hook the cabin before the clamp gives way. Tow it up the rescue lane. Weapons track loose debris only.',
    cargo:'Lower Dawn One onto the central cradle. Keep the ring attached until the clamps close.',
    connect:'Connect each of the three pump circuits. All three must start together.'
  };
  const prizes={rings:1,leaders:2,deckwing:1,rail:1,relay:1,hangar:1,converge:1,guard:1};
  function radio(s,who,id,duration=2.42) {
    if(s.outcome)return;
    const voice=who+'.'+(typeof id==='number'?'radio'+id:id);
    const length=Reel.marks[voice][1],pace=s.id==='brace'?1:s.pace;
    const m={who,words:Reel.captions[voice],voice,pace,start:s.time,duration:Math.max(duration,length+.23)*pace};
    // Fast flights can trigger two calls in the space of a word. Keep both in
    // the recorder but finish the audible line before the next transmission.
    if(s.radio && (s.inbox.length || s.time<s.radio.start+s.radio.duration-.12*pace))s.inbox.push(m);
    else {s.radio=m;s.message(m);}
  }
  function create(save,n,carry={},message=()=>{}) {
    const s=C.airframe(save),id=n.id,mods=new Set(carry.mods||[]);
    Object.assign(s,{
      earth:true,reflected:false,recharge:0,
      onReflect:()=>{
        s.recharge=Math.max(0,s.recharge-1.5);
        S.cue('catchLight');
      },node:n,map:D.CHAPTERS.find(m=>m.code==='USA'),phase:n.ace?'boss':'wave',
      stage:{spawned:0,kills:0,misses:0},encounter:0,issued:new Set(),reserve:{},
      clock:0,scroll:0,midDefeated:false,stasis:0,bestChain:0,
      shots:[],bullets:[],effects:[],enemies:[],items:[],boss:null,notice:null,
      pace:save.pace||1,power:clamp(carry.power||1,1,s.suit.maxPower),
      sp:clamp(Math.max(carry.sp||0,mods.has('cells')?45:0,n.ch>=2?20:0),0,D.SP_CAP),
      lives:3,mods,reserveShield:mods.has('guard'),message,radio:null,inbox:[],objective:n.goal,
      protected:[],marks:[],fields:[],bent:[],debris:[],timeLeft:n.deadline||0,
      strength:1,caught:false,fired:0,turn:0,count:0,next:.7,group:0,joined:0,grace:0,required:0,
      seed:(carry.seed||31459)+n.index*97,
      paceScale:s.difficulty.speed,scatter:.43,delay:0,finish:0,outcome:'',reason:'',
      grid:n.quiet,area:n.area,id,grade:0
    });
    s.critSeed=(Math.imul(s.seed,31337)^0x738b2819)>>>0;
    s.dropSeed=(Math.imul(s.seed,33637)^0x87451613)>>>0;
    Object.assign(s.player,{x:210,y:604,shield:0,safe:n.ace?2:1.45});
    if(n.ace) setupBoss(s,n.ace);
    if(n.tow) {
      const [x,y,dx,dy,name]={
        tram:[142,464,210,192,'Last car'],mechanic:[236,358,99,184,'Lift 4'],
        tanker:[117,508,289,180,'Tanker'],brace:[181,467,210,172,'Cabin 4'],
        cargo:[211,240,210,467,'Dawn One']
      }[id];
      const c=s.cargo={name,x,y,vx:0,vy:0,tilt:0,hook:0,stale:0,reel:0,docked:0};
      s.dock={x:dx,y:dy};s.protected.push(c);
      if(id==='mechanic'||id==='tanker') {
        const count=id==='mechanic'?2:3;
        for(let j=0;j<count;j++){
          const e=spawn(s,id==='mechanic'?0:j,[62,358,271][j],79+j*14,'picket',j);
          e.timer=.46+j*.23;
        }
      }
      if(id==='tanker') {
        s.protected.push({name:'Starship',x:171,y:130});
        for(let i=0;i<4;i++)spawn(s,8,59+i*98,326+sin(i*2)*32,'wreck',i);
      }
      if(id==='brace') {
        s.player.x=266;s.player.y=583;
        // Three twelve-seat handoffs. The target moves only with a hooked
        // cabin nearby, so a dropped line never outruns the player.
        Object.assign(s,{unfold:0,strength:.97,lift:0,evacuated:0,
          tenders:[],objective:'Touch Cabin 4. Protect the last clamp.'});
        Object.assign(s.dock,{x:155,y:362});
        s.anchor={x:155,y:417};
        s.protected.push({name:'Unison',x:210,y:174,r:66});
      }
      if(id==='mechanic')s.protected.push({name:'Rescue launch',x:99,y:165});
    }
    const points={
      rings:[[84,502,'Seattle'],[327,464,'Portland'],[92,240,'Shanghai'],[320,210,'Moscow']],
      locks:[[80,401,'US'],[210,218,'CN'],[337,393,'RU']],
      polarLocks:[[98,296,'RU'],[320,305,'US']],
      connect:[[87,398,'01'],[210,216,'02'],[333,398,'03']]
    }[id];
    if(points)s.marks=points.map(([x,y,name],i)=>({x,y,name,i}));
    if(id==='lane') {
      s.marks=[{x:117,y:320,name:'Tag wing',i:0}];
      s.protected.push({name:'Flight 708',x:-86,y:255});
      s.fan={x:190,y:216};s.airTime=0;s.danger=0;
    }
    if(id==='rail'||id==='deckwing')s.deck={x:210,y:175};
    if(id==='guard'||id==='pursuit')s.protected.push({name:'Starship',x:64,y:356});
    if(id==='guard'){
      s.protected.push({name:'Tanker',x:107,y:367});
      s.feed={x:84,y:349,stalled:false,lost:0,freed:0};
    }
    // The same hull dimensions as the rendered vertical silhouettes.
    if(id==='guard'||id==='pursuit')Object.assign(s.protected[0],id==='guard'?
      {x:56,y:361,r:27,half:93}:{r:20,half:62});
    if(id==='tanker')Object.assign(s.protected[1],{x:194,y:150,r:23,half:79});
    if(n.pad) {
      // The empty installation is scenery. Only its two actuators are
      // valid targets, and a disabled station cannot finish a pending salvo.
      const model={rail:6,relay:7,hangar:8}[id],y=model===6?175:200;
      const hp=Math.round([10800,15100,17700][model-6]*s.difficulty.usaBossScale);
      const dy=model===6?14:22;
      const p=s.pad={x:210,y,dy,model,arms:[],until:1.38,wave:0,remaining:2};
      for(const side of [-1,1]){
        const arm=spawn(s,model,210+side*35,y+dy,'pad');
        Object.assign(arm,{side,r:26,hp,maximum:hp,charge:0,nozzle:15,role:'actuator'});
        p.arms.push(arm);
      }
    }
    if(n.wave) {s.required=[0,17,23,21][n.wave];s.remaining=s.required;}
    for(const unit of s.protected) {
      unit.civilian=true;
      unit.r=unit.r||({'Flight 708':47,'Starship':33,'Cabin 4':63,'Lift 4':39,'Rescue launch':29,'Tanker':41}[unit.name]||53);
    }
    return s;
  }
  function rand(s) {
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;return s.seed/4294967296;
  }
  function recoup(s,more=0) {
    s.sp=Math.min(D.SP_CAP,s.sp+more);
    s.power=Math.min(s.suit.maxPower,s.power+(prizes[s.id]||0));
  }
  function freezeFire(s) {
    s.reflected=false;s.ray=s.lightLock=s.mirror=null;s.shots.length=0;s.skills.length=0;s.ultimateTime=0;
    A.guidedBeam();
  }
  function finish(s,reason='',span=1.16) {
    if(s.finish || s.outcome || s.hitStop?.terminal)return;
    s.reason=reason;
    if(!reason)recoup(s,s.node.quiet?0:12);
    // Let a transmission finish over the withdrawal, even at double speed.
    const tail=s.radio?Math.max(0,s.radio.start+s.radio.duration-s.time):0;
    const wait=s.inbox.reduce((total,m)=>total+m.duration,tail);
    if(!reason)span=Math.max(span,wait+.05);
    s.finish=span;s.resolve=span;s.phase='clear';
    s.player.safe=span+2;
    T.clear(s);freezeFire(s);s.fields=[];s.items=[];
    for(const e of s.enemies){e.breakOff=true;e.exit=s.time;e.departX=e.x;}
    if(s.boss) {
      s.boss.cast=null;
      s.boss.opening=0;
      s.boss.shielded=0;
    }
    S.cue(reason?'fail':s.node.tow?'dock':'acquire');
  }
  function move(s,dx,dy) {
    if(s.finish || s.outcome)return;
    const last={x:s.player.x,y:s.player.y};
    T.move(s,dx,dy);
    // Keep the touch core out of the HUD and away from the left thumb.
    s.player.y=clamp(s.player.y,96,632);
    for(const mark of s.marks)if(!mark.at && !T.returning(s) && G.separation(last,s.player,mark)<42 && s.time>0)onMark(s,mark);
  }
  function canFire(s) {
    return !s.finish && !s.grid && !s.outcome && s.id!=='lane' &&
      (!s.node.tow || s.id==='brace' || !s.caught) &&
      (s.id!=='brace' || s.enemies.some(e=>!e.dead && e.y>5 && e.y<s.player.y-34 && e.path==='wreck'));
  }
  function canCast(s,i) {
    if(s.recharge>0 && D.actions(s.suit)[i]?.id==='ultimate')return false;
    // A tug in the passenger lane can still cut incoming fire, but never
    // spends a capacitor on a shot with nothing legal to lock on to.
    if(s.id==='lane')return !s.outcome && !s.finish && s.count>0 &&
      s.suit.id==='kizaru' && i===1 && B.ready(s,i);
    return canFire(s)&&B.ready(s,i);
  }
  function use(s,i) {
    if(!canCast(s,i))return false;
    B.use(s,i);
    // The flight clock, including local speed changes, owns recovery.
    // Three seconds of light, then four to fly or parry before another cast.
    if(D.actions(s.suit)[i].id==='ultimate')s.recharge=s.ultimateTime+4;
    return true;
  }
  function shot(s,origin,dir,v,r=4.2) {
    const speed=v*s.paceScale;
    s.bullets.push({kind:'shot',x:origin.x,y:origin.y,r,vx:cos(dir)*speed,vy:sin(dir)*speed,
      muzzle:origin.role,cast:s.boss?.cast?.method});
    s.fired++;origin.kick=.14;
  }
  function volley(s,p,count,speed,step=.21,aim=null) {
    const target=T.sight(s),a=aim??Math.atan2(target.y-p.y,target.x-p.x);
    for(let i=0;i<count;i++)shot(s,p,a+step*(i-(count-1)/2),speed);
    S.cue('fire',s.node.ch*.42);
  }
  function spawn(s,model,x,y,path,slot=0,large=false) {
    const heft=path==='wreck'?.82:large?2.7:1;
    const hp=(280+148*s.node.ch+Math.max(0,s.power-4)*74)*heft*s.difficulty.hp;
    const e={kind:large?'heavy':'fighter',model,x,y,path,slot,a:x,b:y,bank:0,kick:0,
      age:0,delay:rand(s)*.54,timer:.96+rand(s)*.61,offset:rand(s)*6.28,
      r:path==='wreck'?20:large?29:15,large,w:large?75:43,hp,stun:0,flash:0,dead:false};
    if((s.id==='tanker' || s.id==='guard' || s.id==='pursuit') && path!=='wreck') {
      // Marshal skiffs are local to the orbital blockade. All dimensions
      // are measured at the red winch on the actual drawing.
      const i=e.model; e.orbit=true;
      e.w=[40,46,29,69,81,68][i];e.r=[17,19,14,29,31,28][i];
      e.nozzle=e.w*[.51,.427,.68,.348,.368,.227][i];
    }
    s.enemies.push(e);s.stage.spawned++;return e;
  }
  function group(s,faction,path,num=3) {
    const reverse=rand(s)<.5,phase=rand(s)*2*PI,pitch=.9+.19*rand(s);
    const pivot=rand(s)*54-27;
    for(let i=0;i<num;i++) {
      const col=reverse?num-i-1:i,x=(col+.5)*420/num;
      const tow=path==='capture' && s.id==='guard' && i===1;
      const heavy=tow || i===1 && s.node.ch>=4 && s.group%3===2;
      const e=spawn(s,faction+(heavy?3:0),x,-25-33*i,path,col,heavy);
      e.center=x;e.sweep=reverse?-1:1;
      e.wing={phase,pitch,pivot,total:num,rank:i};
      if(s.node.ch>=4 && s.power>=5 && path!=='flock') {
        // A staggered launch starts under cover. The track is visible
        // under the shield, and a launch gets at least one clean sight line.
        e.rack=.37+rand(s)*.52;
        e.timer=.28+rand(s)*.38;
        e.hp*=1.63;
      }
      if(path==='deck') {
        e.y=184;e.x=210+(i-1)*7;e.rail=true;e.age=-i*.19;
        // No fire until the catapult has handed off to the aircraft.
        e.rack=0;
      }
      if(path==='capture'){
        e.y=e.b=-34-51*i;
        // The winch leads a second, covering element on either flank.
        e.x=e.a=tow?309:col===0?164:368;
        if(tow){
          e.reel={faction,reach:0,attached:false,sent:false,returnAt:0};
          e.drift=(s.group%2?1:-1)*34;
          e.hp*=1.19;e.maximum=e.hp;
        }
      }
      if(path==='flock'||e.rack)e.rail=true;
    }
    s.group++;
  }
  function cleanup(s) {
    for(const e of s.enemies) {
      if(!e.dead||e.counted)continue;
      e.counted=true;
      if(e.reel?.sent)interrupt(s,e,true);
      if(e.path==='leader') {s.count++;s.next=s.time+1.21;S.cue('acquire');}
      if(e.path==='pad'){
        e.offline=s.time;
        const p=s.pad;
        p.remaining--;
        if(p.remaining){
          const other=p.arms.find(arm=>!arm.dead);
          if(other)other.transfer=s.time;
          S.cue('switch');
          T.drop(s,'SP',e.x,e.y);
        }
        p.until=Math.max(p.until,.79);
        continue;
      }
      if(e.path==='wreck')continue;
      const k=s.stage.kills;
      if(e.large || (k+s.node.index)%Math.round(4*s.paceScale)===0)
        T.drop(s,(k+s.node.ch)%3===1 && s.power<s.suit.maxPower?'P':'SP',e.x,e.y);
    }
    s.enemies=s.enemies.filter(e=>!e.dead && !e.gone);
  }
  function muzzle(e) {
    const tip=e.nozzle||e.w*.43;
    return e.muzzle={x:e.x-sin(e.bank)*tip,y:e.y+cos(e.bank)*tip};
  }
  // Three capture tools aim for the same pressure port, never the
  // passenger vessel. Counterplay is available even with no SP or power.
  function interrupt(s,e,reward=false) {
    const q=e.reel;
    if(!q || !q.sent || q.returnAt || !q.reach)return;
    q.returnAt=e.age;
    q.attached=false;
    if(!reward)return;
    s.feed.freed++;s.sp=Math.min(D.SP_CAP,s.sp+7);
    S.cue('unlock');
    T.effect(s,'wave',q.x,q.y,'#86facc',46,.37);
    T.effect(s,'shear',q.x,q.y,'#fff0bc',31,.26,{angle:-.4});
  }
  function feedLine(s,e) {
    const q=e.reel,u=e.age;
    if(!q || !e.muzzle || e.breakOff || e.gone || e.dead)return;
    const a=e.muzzle,z=s.feed,i=q.faction;
    if(!q.sent && u>=1.95 && s.remaining>1.8){
      q.sent=true;S.cue('cast',i);
    }
    if(!q.sent)return;
    const v=q.reach=ease((u-1.95)/.68)*(q.returnAt?1-ease((u-q.returnAt)/.43):1);
    const bend=4*v*(1-v)*[0,-48,24][i];
    q.x=a.x+v*(z.x-a.x)+bend;q.y=a.y+v*(z.y-a.y);
    q.angle=Math.atan2(a.x-z.x,a.y<z.y?z.y-a.y:1);
    // Give every faction's mechanism the full visible contact window.
    if(q.returnAt || v<1)return;
    const x=q.jointX=a.x+(z.x-a.x)*.44,y=q.jointY=a.y+(z.y-a.y)*.44;
    if(!q.attached) {q.attached=true;S.cue('lock',i);}
    if(!T.returning(s) && !s.hitStop && hypot(x-s.player.x,y-s.player.y)<38)interrupt(s,e,true);
    else if(u>=4.52)interrupt(s,e);
  }
  // The three flight leads preview what the player will have to read on
  // the national wings: a fast pass, an arc, then a reversal of course.
  function lead(s,e,u){
    const n=e.slot,side=sin(e.offset)<0?-1:1;
    const level=ease((u-.45)/.88);
    const k=Math.max(0,u-1.14);
    const at=193+(n===0?12:0);
    const sweep=n===0?sin(k*2.1)*45:n===1?sin(k*1.63)*88:
      73*(ease(k/.8)-2*ease((k-.81)/.74)+ease((k-2.1)/.94));
    e.x=210+side*level*sweep;
    e.y=-77+(at+77)*ease(u/1.25)+level*
      (n===0?78*sin(k*1.8)**6:n===1?37*(1-cos(k*1.67)):31*sin(2*k));
    // First leader sheds two thin contrails but remains fully targetable.
    if(n===2 && k>1.6 && !e.turned){
      e.turned=true;e.kick=.17;
      const p=T.sight(s);
      iceField(s,muzzle(e),clamp(p.x+side*58,26,394),657,1.51,10,side*28).vent=true;
    }
  }
  function flanking(e,u){
    const {phase,pivot,pitch,total,rank}=e.wing;
    const t=u*pitch,sgn=e.sweep,unit=(e.slot-(total-1)/2)*2/(total-1);
    const bank=sin(phase+t*1.82);
    const clock=u+.19*rank;
    if(e.path==='deck'){
      // Stagger launch by rack, then dim and unmask together. A returning
      // wing turns toward the empty catapult before shrinking onto it.
      const spread=ease(t/.88)*(1-.52*ease((t-1.4)/.78));
      const arc=ease((clock-2.18)/1.09);
      const entry=210+(e.center-210)*spread;
      e.x=entry+arc*(33*bank+sgn*pivot+unit*43*sin(1.34*t));
      e.y=184+122*ease(t/.88)-86*ease((t-.94)/1.11)+Math.max(0,t-2.25)*95+arc*unit*35;
      e.rail=u<.38;
    }else{
      const k=ease((clock-1.06)/.83),arc=ease((clock-2.1)/.77);
      const spread=1-.48*k+.42*arc;
      e.x=210+unit*156*spread+sgn*(bank*25+pivot)*ease(t/.79);
      e.y=e.b+u*107+79*ease(1.14*t)+39*arc*sin(phase+t*1.61+unit*sgn);
    }
    const joint=e.path==='deck';
    const on=joint?1.27:1.06,off=joint?2.44:1.96;
    e.fade=ease((clock-on)/.21)*(1-ease((clock-off)/.31));
    e.cloak=e.fade>.61;
    if(clock>off+.24&&!e.burst){e.burst=true;e.timer=.32+.086*Math.abs(unit);}
  }
  function traffic(s,dt) {
    for(const e of s.enemies) {
      const oldX=e.x;
      e.flash=Math.max(0,e.flash-dt);e.kick=Math.max(0,e.kick-dt);
      if(e.stun>0){e.stun-=dt;continue;}
      const u=e.age+=dt;
      if(e.breakOff || s.finish) {
        if(e.y< -79)e.gone=true;
        const q=s.time-e.exit;
        if(e.path==='flock') {
          // Peel away from the protected route even on a rewind.
          const dir=e.slot<2?-1:1;
          e.bank-=dir*dt*1.3;
          const speed=147+328*q;
          e.x-=sin(e.bank)*dt*speed;e.y+=cos(e.bank)*dt*speed;
        } else if(e.path==='wreck'){e.x+=(e.x>210?1:-1)*dt*(36+114*q);e.bank+=dt*1.5;}
        else {e.y-=dt*(120+350*q);e.x=e.departX+(e.departX-210)*q*.58;}
        continue;
      }
      switch(e.path) {
        case 'pad':
          // Armed by battery(), on the same rail as the moving muzzle.
          continue;
        case 'leader':
          lead(s,e,u);break;
        case 'pass':
        case 'deck': {
          if(u<0)continue;
          flanking(e,u);
          if(e.path==='deck' && u>4.65 && (s.remaining>2 || e.back)){
            // Enter the approach only once. A late order does not interrupt it.
            e.back??={x:e.x,y:e.y};
            const t=ease((u-4.65)/1.41),turn=sin(PI*t)*e.sweep;
            e.x=e.back.x+t*(210-e.back.x)+42*turn;
            e.y=e.back.y+t*(174-e.back.y)+22*sin(t*PI);
            e.rail=true;e.stow=t;
            e.bank+=((PI*e.sweep)*ease(t/.42)-e.bank)*(1-exp(-dt*8));
            if(t===1)e.gone=true;
            continue;
          }
          break;
        }
        case 'fan': {
          const w=e.wing,spread=(e.slot-(w.total-1)/2)*1.96/(w.total-1);
          const clock=u*w.pitch,angle=spread+sin(clock*1.81+w.phase)*.46*e.sweep;
          const radius=172+23*sin(clock*1.47+w.phase);
          const span=210+w.pivot*.6;
          e.x=e.center+(span+sin(angle)*radius-e.center)*ease(clock/.9);
          e.y=e.b+u*101+87*ease(u/.82)+radius*(cos(angle)-.76)*.84;
          break;
        }
        case 'flock': {
          // Pursuers have their own tracking signal. No ordnance can be
          // steered toward the passenger jet while these decoys are active.
          const angle=(e.slot-2)*.49+.27*sin(s.time*2);
          const enter=ease((e.age-e.slot*.047)/.78);
          e.x=e.a+(s.fan.x+156*sin(angle)-e.a)*enter;
          e.y=e.b+(s.fan.y+68-99*cos(angle)-e.b)*enter;
          e.bank+=(clamp(-(e.x-oldX)/dt*.002,-.5,.5)-e.bank)*(1-exp(-dt*5));
          const gun=muzzle(e);
          if(s.count && s.fan.y>350 && e.slot%2) {
            e.timer-=dt;
            if(e.timer<=0){
              e.timer=2.1/s.paceScale;e.kick=.13;
              volley(s,gun,2,109,.52,PI*.5+e.bank-.3*sin(angle));
            }
          }
          continue;
        }
        case 'capture': {
          if(e.reel){
            const q=e.reel,back=q.returnAt?Math.max(0,u-q.returnAt-.45):0;
            const approach=ease(u/1.91);
            e.x=e.a+(223+e.drift-e.a)*approach+13*sin(1.8*u)+back*93;
            e.y=e.b+(236-e.b)*approach+9*sin(2*u)-125*back**2;
            if(back>1.57)e.gone=true;
          } else if(s.id==='pursuit'){
            // These are escorts crossing under the wing, not another
            // J-20 fan. Leave the combined attack's corridor clear.
            e.x=351-176*ease((u-.57)/3.45)+39*sin(u*1.25+e.slot);
            e.y=e.b+136*u+35*sin(2.1*u);
          } else {
            const center=e.a===164?179:327,model=e.model%3;
            const stage=ease(u/1.4);
            const travel=[62*sin(u*1.85),78*sin(u*1.66+e.slot*.46),57*cos(u*2.03)][model];
            e.x=e.a+stage*(center+travel-e.a);
            e.y=e.b+u*(model===2?143:113)+22*sin(u*1.85+e.slot);
            if(s.id==='guard')e.x=Math.max(e.x,170+18*sin(u));
          }
          break;
        }
        case 'wreck':
          e.bank+=dt*(e.slot%2?.73:-.67);
          if(s.id==='brace') {
            e.y+=dt*e.speed;e.bank+=e.spin*dt;
            e.x=e.a+37*sin(e.age*1.4+e.slot);
            // Coast around the occupied bulkhead and the projected
            // rescue corridor. Only free debris can touch the pilot.
            for(const ship of s.protected) {
              const y=Math.abs(ship.y-e.y);
              if(y>126||ship.depart>=.1)continue;
              const span=(ship.r||66)+e.r+4,side=e.a<210?-1:1;
              const gap=(e.x-ship.x)*side;
              if(gap<span && gap>=-span)e.x+=ease((126-y)/65)*(span-gap)*side;
            }
            if(e.y>705)e.gone=true;
          } else if(s.cargo) {
            const d=distance(s.cargo,e);
            if(d<61) {
              // The unmanned wreck drifts aside when pushed by a load.
              const side=e.x<s.cargo.x?-1:1;
              e.vx=side*(61-d)*6;e.vy=-24;
            }
            e.vx=(e.vx||0)*exp(-1.7*dt);e.vy=(e.vy||0)*exp(-1.9*dt);
            e.x+=e.vx*dt;e.y+=e.vy*dt;
          }
          continue;
        case 'reverse': {
          // The three tracks double back at different heights. They never
          // collapse into the same point when the whole wing changes sides.
          const w=e.wing,q=e.slot/(w.total-1),phase=w.phase;
          const curve=.5-.5*cos(u*w.pitch*1.47+q*.53);
          const cross=(2*curve-1);
          e.x=210+(e.center-210)*(-cross)+21*sin(phase+u*1.7+q);
          e.y=e.b+u*103+80*sin(u*1.42)+26*q*sin(u*1.9+phase);
          if(!e.turned && u>(1.96+q*.78)/w.pitch){
            const d=(w.rank%2?1:-1)*e.sweep;
            const px=clamp(e.x+d*66,32,388);
            iceField(s,muzzle(e),px,e.y+213,1.17,11,d*28).vent=true;
            e.kick=.15;e.turned=true;
          }
          break;
        }
        case 'picket':
          e.x=e.a+sat(u)*sin(u*1.7+e.offset)*38;e.y=e.b+u*72;break;
        default:
          e.x=e.a+sin(u*1.2+e.offset)*56;e.y=e.b+u*113;
      }
      e.x=clamp(e.x,21,399);
      e.bank+=(clamp(-(e.x-oldX)/dt*.002,-.62,.62)-e.bank)*(1-exp(-dt*6));
      if(e.y>777 || u>12 && e.path!=='leader')e.gone=true;
      const gun=muzzle(e);
      if(e.reel){
        // Turn the nose before the clamp leaves it. The red winch and
        // animated tether share this rotated attachment every frame.
        const dir=Math.atan2(e.x-s.feed.x,s.feed.y-e.y);
        e.bank+=(dir-e.bank)*(1-exp(-dt*21))*ease((u-.67)/.52);
        muzzle(e);feedLine(s,e);
        if(u>1.23){e.rail=false;continue;}
      }
      if(e.rack>0 && e.y>0){
        e.rack-=dt;e.rail=e.rack>0;
        if(e.rail && !e.cloak && !e.released && e.y>68 && e.rack<.18) {
          e.released=true;e.kick=.17;
          volley(s,gun,e.large?4:2,141,.26);
        }
      }
      if(e.y<66 || e.y>570 || e.cloak || e.rail || e.gone || (e.path==='deck'||e.path==='pass')&&!e.burst)continue;
      e.timer-=dt;
      if(e.timer>0 || distance(e,T.sight(s))<93)continue;
      const count=e.path==='leader'?3+s.count:e.large?4:e.model%3===1?3:1;
      e.kick=.14; e.timer=(e.large?1.22:1.95+rand(s)*.97)/s.paceScale;
      volley(s,gun,count,(s.id==='rings'?100:126)+s.node.ch*4,.23);
    }
  }
  function onMark(s,m) {
    m.at=s.time;s.count++;T.effect(s,'wave',m.x,m.y,'#86ffe7',81,.71);
    if(s.id==='rings') {
      S.cue('street',m.i);
      radio(s,'rig',m.i,1.58);
      s.sp=Math.min(150,s.sp+9);
    } else if(s.id==='connect') S.cue('pin',m.i);
    else {S.cue('acquire');s.bent.push(m.name);}
  }
  function approach(s) {
    const jet=s.protected[0],a=s.airTime;
    jet.x=-86+98.06*a;jet.y=251-sin(a*.55)*18;
    jet.bank=Math.atan2(-9.9*cos(a*.55),98.06);
  }
  function markFlight(s,dt) {
    const {id,player:p,marks}=s;
    for(const m of marks) {
      if(m.at || distance(m,p)>42 || T.returning(s))continue;
      onMark(s,m);
    }
    if(id==='rings' || id==='connect') {
      if(s.count===marks.length)return finish(s,'',1.56);
      if(id==='rings'&&s.time>s.next) {
        group(s,[1,2,0,0][s.group%4],'picket',3);
        for(const e of s.enemies.filter(e=>e.path==='picket' && !e.age)){e.b+=162;e.timer=.66;}s.next=s.time+4.6/s.paceScale;
      }
    } else if(id==='lane') {
      const chase=s.fan;
      if(!s.group)group(s,1,'flock',5);
      if(!s.count)return;
      if(!s.called){s.called=true;radio(s,'air',0);}
      s.objective='Pull the drones below the white lane.';
      chase.x+=(clamp(p.x,132,288)-chase.x)*(1-exp(-dt*2));
      chase.y+=(Math.max(s.airTime?365:0,p.y-54)-chase.y)*(1-exp(-dt*1.55));
      if(chase.y>390 || s.airTime) {
        // 708 cannot wait or divert. Its progress never depends on the
        // stick after crossing the threshold. Rewind *before* a breach.
        s.airTime+=dt;
        if(!s.clearance && s.airTime>=1.3){s.clearance=true;radio(s,'air',1);}
        if(!s.pass && s.airTime>2.91){s.pass=true;S.cue('sail');}
        approach(s);
        const slip=p.y<431 && !T.returning(s);
        s.danger=clamp(s.danger+dt*(slip?1:-2.25),0,1.1);
        s.objective=s.danger>.17?'Dive now. Keep the fan clear.':'Hold below the lane until 708 passes.';
        if(s.danger>=1.1)return finish(s,'Lane closing. Rewind to the beacon.',.77);
        if(s.airTime>=6.17)finish(s);
      }
    } else {
      if(s.count===marks.length) {
        s.objective=id==='polarLocks'?'Hold the locks over open ice.':'Hold all three locks over open sea.';
        s.gather={x:210,y:514};
        s.joined=clamp(s.joined+dt*(distance(s.gather,p)<69?1:-.54),0,1.37);
        if(s.joined>=1.37)finish(s,'',1.32);
      }
      if(s.time>s.next && s.count<marks.length) {
        const wing=id==='polarLocks'?s.group%2*2:s.group%3;
        group(s,wing,['pass','fan','reverse'][wing],2);
        s.next=s.time+3.85/s.paceScale;
      }
    }
  }
  // The same rig used in the mine. The three escort stations advance on
  // completed tow distance, not on the cutscene clock. No instant jumps.
  const guides=[[155,362],[264,332],[146,287],[210,248]];
  function braceCenter(t,tension){
    return {x:210+10*sin(t*1.6)*tension,y:171+26*tension};
  }
  function rescue(s,dt) {
    const {time:t,cargo:c,dock:d}=s;
    s.timeLeft=Math.max(0,s.node.deadline-t);
    s.strength=Math.max(0,s.strength-.97*dt*(s.caught?.19:1)/s.node.deadline);
    Object.assign(s.protected[1],braceCenter(t,1-s.strength));
    if(!s.strength || !s.timeLeft){
      finish(s,'The tow joint slipped. Rewind to the catch.',.66);
      return;
    }
    if(t>=s.next && s.enemies.length<6 && s.evacuated<36) {
      const left=s.group%2===0;
      const e=spawn(s,8,left?56+rand(s)*55:303+rand(s)*56,-43,'wreck',s.group++%3);
      e.spin=(rand(s)-.5)*.67;e.size=34+rand(s)*16;
      e.speed=62+rand(s)*22;
      s.next=t+(1.79-.021*s.lift)/s.paceScale;
    }
    if(!s.hail)return;
    if(t>s.hail+2.55 && !s.back){s.back=true;radio(s,'anna','brace',3.45);}
    if(t>s.hail+6.38 && !s.aisle){s.aisle=true;radio(s,'lin','crew',3.69);}
    const held=s.caught && distance(c,s.anchor)<48 && distance(s.player,d)<60;
    if(held)s.lift=Math.min(17.701,s.lift+dt);
    s.unfold=ease((t-s.hail)/11.7);
    if(s.unfold>.26 && !s.reverse){s.reverse=true;S.cue('pass');}
    if(s.unfold>.78 && !s.formation){s.formation=true;S.cue('fan');}
    const leg=Math.min(2,Math.floor(s.lift/5.9)),u=ease((s.lift-leg*5.9)/3.82);
    const a=guides[leg],z=guides[leg+1];
    d.x=a[0]+(z[0]-a[0])*u;d.y=a[1]+(z[1]-a[1])*u;
    s.anchor.x=d.x;s.anchor.y=d.y+55;
    s.courseTarget=z;
    const transferred=Math.min(3,Math.floor(s.lift/5.9));
    if(transferred*12>s.evacuated) {
      s.evacuated=transferred*12;
      S.cue('pin',transferred);T.effect(s,'wave',c.x,c.y,'#95ffdf',84,.55);
    }
    positionBoats(s);
  }
  function positionBoats(s) {
    const c=s.cargo;
    for(let i=0;i<3;i++){
      const time=s.lift-5.9*i;
      if(time<.9)continue;
      if(time>=8.1){
        if(s.tenders[i])s.tenders[i].depart=1;
        continue;
      }
      const dir=i===1?-1:1;
      let ship=s.tenders[i];
      if(!ship){
        ship=s.tenders[i]={name:'Lifeboat '+(i+1),r:18,civilian:true};
        s.protected.push(ship);S.cue('sail');
      }
      const q=ease((time-.9)/3.2),away=ease((time-5.9)/2.2);
      ship.x=c.x+dir*(89+197*(1-q)+169*away);
      ship.y=c.y+136*(1-q)-262*away;
      ship.angle=dir*(-1.58+away*1.53+.58*(1-q));
      ship.approach=q;ship.passengers=sat((time-4.1)/1.8);ship.depart=away;
    }
  }
  function tow(s,dt) {
    const {id,player:p,cargo:c,dock:d}=s,fast=s.mods.has('rig');
    if(id==='brace') {
      rescue(s,dt);
      if(s.finish)return;
    } else if(id==='tanker'||id==='mechanic') {
      if(s.time>s.next) {
        group(s,id==='tanker'?s.group%3:0,id==='tanker'?'capture':'picket',2);
        s.next=s.time+(id==='tanker'?4.5:4.95)/s.paceScale;
      }
    }
    const gap=distance(c,p),reach=(fast?218:174)+(id==='tram'?32:0);
    if(s.caught && (gap>reach || T.returning(s)) && !s.grid) {
      c.stale+=dt;
      if(c.stale>.17 || T.returning(s)) {
        s.caught=false;c.reel=.38;c.stale=0;c.vx*=.33;c.vy*=.22;
        S.cue('switch');
      }
    } else c.stale=0;
    c.reel=Math.max(0,c.reel-dt);
    if(!s.caught && !c.reel && gap<54 && !T.returning(s)) {
      s.caught=true;c.hook=s.time;
      freezeFire(s);S.cue('dock');T.effect(s,'wave',c.x,c.y,'#a4ffe1',52,.49);
      if(id==='mechanic' && !s.hail){s.hail=true;radio(s,'tech',0);}
      if(id==='brace' && !s.hail){s.hail=s.time;radio(s,'pilot','stay',2.45);}
    }
    if(s.caught) {
      // Critically damped, bounded acceleration. A finger can stop instantly,
      // the tanker cannot. Dock magnets take the final few meters.
      const pull=fast?5.5:4.15;
      const near=id==='brace'?distance(p,d)<45:distance(p,d)<71 || distance(c,d)<49;
      const lead=id==='brace'?55:id==='cargo'?-22:26;
      const dx=(near?d.x:p.x)-c.x;
      const dy=(near?d.y+(id==='brace'?lead:0):p.y+lead)-c.y;
      c.vx+=(dx*pull**2-2*pull*c.vx)*dt;
      c.vy+=(dy*pull**2-2*pull*c.vy)*dt;
      const limit=(fast?327:228)*(id==='tanker'?.82:1);
      const r=Math.max(1,hypot(c.vx,c.vy)/limit);c.vx/=r;c.vy/=r;
      if(id==='brace'){
        c.docked=distance(c,s.anchor)<48 && distance(p,d)<60?Math.min(.78,c.docked+dt):0;
        const moving=(s.lift%5.9)<4.1;
        s.objective=!c.docked?'Guide the pilot into the moving ring.':
          moving?'Follow the ring. Keep the line slack.':'Stay close. Lifeboat docking.';
        if(s.evacuated===36)return finish(s,'',2.33);
      } else if(distance(d,c)<38) {
        c.docked+=dt;s.objective='Hold the line while the clamps close.';
        if(c.docked>=.79)return finish(s,'',1.92);
      } else {
        c.docked=0;
        s.objective=id==='cargo'?'Lower the module onto the lit cradle.':
          id==='tanker'?'Fly to the dock. Pull away to fire.':'Tow to the lit dock. Keep the line slack.';
      }
    } else {
      c.docked=0;s.objective=id==='brace'?'Touch Cabin 4. Protect the last clamp.':s.node.goal;
      c.vy+=dt*((id==='tanker'?30:id==='brace'?10:0)-c.vy)*1.65;
      c.vx+=(id==='brace'?sin(s.time*.84)*19-c.vx:-c.vx)*dt;
    }
    c.x=clamp(c.x+c.vx*dt,48,372);c.y=clamp(c.y+c.vy*dt,123,568);
    c.tilt+=(clamp(-c.vx*.0016,-.24,.24)+(s.caught?.02:.11)*sin(s.time*2.4)-c.tilt)*dt*3;
  }
  function battery(s,dt) {
    const p=s.pad;
    const k=p.model-6,at=T.sight(s);
    p.until-=dt;
    const arms=p.arms.filter(e=>!e.dead);
    const active=arms[p.wave%arms.length];
    const follow=k===0?p.wave%3:k===1?p.wave%2:0;
    for(const e of arms){
      // A shared powered carriage closes over the damaged half. At least
      // one legal target crosses the centre even with a P1 straight shot.
      const transfer=e.transfer?ease((s.time-e.transfer-.08)/.66):0;
      e.x=p.x+e.side*(35-28*transfer);
      e.y=p.y+p.dy+4*sin(p.wave+e.side)*transfer;
      const d=Math.atan2(e.x-at.x,Math.max(95,at.y-e.y));
      if(k!==0 || (!follow && p.until>.42) || e.aim===undefined || (transfer && transfer<1))e.aim=d;
      e.bank+=(clamp(e.aim,-.64,.64)-e.bank)*(1-exp(-dt*8));
      e.charge=active===e?sat(1-p.until/(follow?.37:.62)):0;
      muzzle(e);
    }
    if(p.until>0)return;
    const e=active,gun=e.muzzle;
    gun.role=e.role;
    const dir=PI*.5+e.bank;
    e.kick=.219;
    if(k===0){
      // Three short catapult pulses, one lamp at a time.
      volley(s,gun,3,192,.145,dir+.17*(follow-1));
    } else if(k===1) {
      volley(s,gun,follow?5:6,follow?177:149,.244,dir);
    } else {
      const side=e.side*(p.wave%3===2?-1:1);
      const aim=clamp(at.x+side*19,42,378);
      iceField(s,gun,aim,664,1.22,13,side*(21+19*rand(s))).vent=true;
    }
    p.wave++;
    p.until=(k===0?(follow===2?1.58:.41):k===1?(follow?1.81:.62):1.73)/s.paceScale;
    if(p.remaining===1)p.until*=.92;
  }
  function arena(s,dt) {
    if(s.id==='leaders') {
      if(s.count>=3)return finish(s);
      if(!s.enemies.length && s.time>s.next) {
        const e=spawn(s,3+s.count,210,-80,'leader',s.count,true);
        e.hp=e.maximum=(3570+1380*s.count)*s.difficulty.usaBossScale;e.timer=.59;
        radio(s,'tower',s.count,1.94);
      }
    } else if(s.pad) {
      if(!s.pad.remaining)return finish(s,'',1.81);
      battery(s,dt);
      if(s.time>s.next){
        const i=['rail','relay','hangar'].indexOf(s.id);
        group(s,i,['pass','fan','reverse'][i],2);s.next=s.time+4.16;
      }
    } else {
      if(s.feed){
        const f=s.feed;
        f.stalled=s.enemies.some(e=>!e.dead && e.reel?.attached);
        if(f.stalled)f.lost+=dt;
      }
      s.remaining=Math.max(0,s.required-s.time+(s.feed?.lost||0));
      if(!s.remaining)return finish(s,'',1.66);
      if(s.time>s.next && s.remaining>3.2 && (!s.feed || s.time<s.required-2.6)) {
        const i=s.node.wave,k=s.group,f=i===1?0:k%3;
        const path=i===1?'deck':i===3?'capture':['pass','fan','reverse'][f];
        group(s,f,path,i===2 && k>1?4:3);
        if(i===1 && k===0)radio(s,'tower',3);
        if(i===2 && k<3)radio(s,'union',k);
        if(i===3 && k===1)radio(s,'union',3);
        if(i===3 && k===3)radio(s,'rig',10);
        s.next=s.time+(i===1?4.4:i===2?3.44:3.27)/s.paceScale;
      }
    }
  }
  // Body hits are conducted to the currently deployed weapons bank. The
  // white socket is a structural attachment, never an attackable fifth part.
  const mounts=[
    [[-.221,.059],[.221,.059],[0,-.168]],
    [[-.247,-.029],[.247,-.029],[0,-.201]],
    [[-.211,-.034],[.211,-.034],[0,-.204]],
    [[-.177,.041],[.177,.041],[0,-.174]]
  ];
  function setupBoss(s,ace) {
    const joint=ace>=4,i=Math.min(3,ace-1);
    const width=[198,238,243,382.2][i],height=width/[.74,560/617,549/579,1.4][i];
    const start=[31200,44000,53800,119000,145000][ace-1];
    const maximum=Math.round(start*s.difficulty.usaBossScale);
    const def={id:'earth_'+ace,hull:['usa_raptor','link_j20','felon','trident'][i],
      kind:'jet',name:calls[ace-1],joint:true,medium:'air'};
    const b=s.boss={def,x:210,y:-177,age:0,width,height,bank:0,joint,top:height*.5+50,dead:false,parts:[],queue:[],
      course:[],cycle:0,step:0,charge:0,reveal:0,heat:0,spent:0,opening:0,maximum,ace,i};
    b.top+=45;
    if(joint)b.y=b.top;
    for(let j=0;j<4;j++) {
      const max=j===3?maximum:Math.ceil(maximum*(joint?.193:.185));
      b.parts.push({index:j,part:j===3?'core':'mount',hp:max,max,flash:0,dead:false,stun:0,
        x:210,y:-177,r:j===3?28:19,ports:[{x:210,y:-177}]});
    }
    b.stops=joint?[.78,.54,.28,.095,0]:[.55,.12,0];
    s.earthHit=(part,damage,before,contact=part)=>{
      part.hp=before;
      const core=b.parts[3];
      if(b.dead || b.exit || core.hp<=0)return 0;
      if(b.opening)damage*=s.mods.has('focus')?1.75:1.52;
      if(part.index!==3) {
        const hit=Math.min(before,damage);
        part.hp-=hit;
        if(!part.hp) {
          part.dead=true;part.brokenAt=s.time;s.parts++;
          const {x,y}=part;
          s.debris.push({x,y,time:s.time,turn:Math.sign(x-210)||1,i:part.index});
          T.effect(s,'detonation',x,y,'#ff972b',72,.61,{heavy:true,seed:part.index*42});
          A.playLayerBreak();
          T.drop(s,'SP',x,y);
        }
        damage*=1.21;
      }
      // Each bank has to deploy before its shield can separate. Redirect
      // sustained fire into a capacitor so a perfect early hit is still useful.
      const old=core.hp,limit=b.stops[Math.min(b.spent,b.stops.length-1)];
      const dealt=Math.min(damage,Math.max(0,old-core.max*limit));
      core.hp=old-dealt;
      b.lastStrike={x:contact.x-b.x,y:contact.y-b.y,active:dealt>0};
      if(limit && dealt<damage) {
        b.heat+=(damage-dealt)/core.max;
        const units=Math.floor(b.heat/.088);
        if(units) {
          b.heat-=.088*units;
          if(s.sp<D.SP_CAP)b.charged=.38;
          s.sp=Math.min(D.SP_CAP,s.sp+3*units);
        }
        b.shielded=.33;
      } else if(dealt>0) {
        b.shielded=0;
      }
      if(core.hp<.01) {
        core.hp=0;b.dead=true;
        for(const m of b.parts)m.dead=true;
      }
      return dealt;
    };
    locate(b);
  }
  // An opening is the counterattack clock. The next bank may already
  // be sealed before the clock expires, even after the hit flash fades.
  function sealed(b) {
    const cap=b.stops[Math.min(b.spent,b.stops.length-1)];
    return !b.dead && cap>0 && b.parts[3].hp<=b.parts[3].max*cap+.00001;
  }
  function locate(b) {
    const sn=sin(b.bank),cs=cos(b.bank);
    for(const p of b.parts) {
      const [a,h]=p.index===3?[0,0]:mounts[b.i][p.index];
      p.x=b.x+cs*b.width*a-sn*b.height*h;p.y=b.y+sn*b.width*a+cs*b.height*h;
      Object.assign(p.ports[0],{x:p.x,y:p.y});
    }
  }
  function fieldPoint(f,u) {
    const arc=4*u*(1-u);
    return {x:f.a.x+u*(f.z.x-f.a.x)+arc*(f.bend||0),y:f.a.y+u*(f.z.y-f.a.y)};
  }
  function trace(s,f) {
    // Render the prediction and sweep the core against one shared curve.
    f.path=Array.from({length:13},(_,i)=>fieldPoint(f,i/12));
    s.fields.push(f);return f;
  }
  function iceField(s,origin,x,y,delay=.95,r=16,bend=0) {
    S.cue('frost');
    return trace(s,{type:'ice',a:{x:origin.x,y:origin.y},z:{x,y},age:0,bend,
      delay:delay/s.paceScale,duration:.33,r});
  }
  function progressFields(s,dt) {
    for(const f of s.fields) {
      f.age+=dt;
      if(f.age<f.delay)continue;
      if(!f.burst){
        f.burst=true;
        if(f.type==='ice') {
          S.cue('shatter');
          for(let i=0;i<=12;i+=3) {
            const p=f.path[i];
            T.effect(s,'wave',p.x,p.y,'#d5f7ff',29,.36);
          }
        } else if(f.side===1)S.cue('rush');
      }
      if(f.age<f.delay+f.duration){
        for(let i=1;i<f.path.length;i++) {
          if(G.separation(f.path[i-1],f.path[i],s.player)>=D.CORE+f.r)continue;
          T.damagePlayer(s);break;
        }
      }
    }
    s.fields=s.fields.filter(f=>f.age<f.delay+f.duration+.42);
  }
  function attack(s) {
    const b=s.boss,k=b.cycle,p=T.sight(s);
    const method=b.joint?Math.min(k,3):b.ace-1;
    const alt=(k%2)===1,beat=clamp(p.x+64*(rand(s)-.5),88,332);
    b.cycle++;
    b.course.push(method);
    const side=beat<=210?1:-1;
    // A returning chase can be flown from the edge of the horizontal
    // guide. Its left and right routes must be safe on repeat passes too.
    const gap=method===3?210+(alt?1:-1)*(s.id==='pursuit'?48:40):beat;
    if(method===3){
      // The three controllers withdraw the old target list. Residual
      // rounds break up before the telegraphed tow corridor comes online.
      for(const p of s.bullets)if(!s.reduced)T.effect(s,'spark',p.x,p.y,'#99eaff',12,.19);
      T.clear(s);s.fields=[];
      S.cue('switch');
      // Recall pickets before the three attack lanes are coupled.
      for(const e of s.enemies){e.breakOff=true;e.exit=s.time;e.departX=e.x;e.rail=true;}
    }
    const a=b.cast={method,alt,aim:beat,side,gap,time:0,seq:0,pass:0,emit:0,turn:0,swung:false,
      recovery:0,locked:false,reverseLink:method===3 && k>3 && !(k%2),
      x:b.x,y:b.y,rate:1+(s.paceScale-1)*.61+(k>3?.055:0),drones:[],trail:[],wake:[]};
    if(!k || b.joint && k<4)radio(s,'rig',method+4,2.3);
    if(method===0 || method===3) {
      // First a foaming line from either wing, then the same path flares
      // as the engines surge. The aircraft stays centered in the two wakes.
      const stride=method===3?72:(alt?54:67);
      const bend=method===3?0:side*(alt?34:-19);
      for(const d of [-1,1]) {
        const f=trace(s,{type:'wake',side:d,a:{x:b.x+d*stride,y:b.y+19},
          z:{x:gap+d*stride,y:717},bend,age:0,
          delay:1.57/a.rate,duration:.44/a.rate,r:alt?13:16});
        a.wake.push(f);
      }
      S.cue('sail');
    } else S.cue(method===1?'fan':'frost');
  }
  function fireGun(s,b,j,count,v,spread,dir) {
    const part=b.parts[j];
    if(!part || part.dead)return;
    volley(s,part,count,v,spread,dir);
  }
  function fanGap(a,n) {
    if(a.method===3)return a.gap;
    return 210+sin(n*(a.alt?-.71:.76)+a.side*.96)*(a.alt?117:88);
  }
  function satellites(s,b,a,u,mix,dt){
    // Autonomous pickets deploy from dedicated slots inward of the
    // jettisonable guns. Rotation naturally pushes the opening side to side.
    // On a return sweep the nozzles precede the drone wall. The
    // corridor doesn't move once the paired wakes have committed to it.
    const t=u-(mix?(a.reverseLink?1.79:1.44):0),count=mix?4:5;
    const gap=mix?a.gap:210;
    const ready=mix?1.15:1.21,spacing=a.alt || a.reverseLink?.72:.82;
    if(t<=0)return;
    const fold=ease((t-(ready+spacing*(count-1)))/.81);
    if(fold===1){a.drones=[];return;}
    const bnk=sin(b.bank),level=cos(b.bank);
    for(let i=0;i<8;i++){
      const j=i%4,d=i<4?-1:1;
      const v=ease((t-.076*j)/.72)*(1-fold);
      if(!v)continue;
      const slot=b.width*d*.115,site=b.height*.053;
      const x0=b.x+level*slot-bnk*site,y0=b.y+level*site+bnk*slot;
      const q=(j+.3)*.336,dir=d*q+(mix?0:a.side*.276*sin(t*1.41));
      const span=mix?136:174;
      const x=clamp(gap+(mix?d*47:0)+sin(dir)*span,18,402);
      const y=(mix?328:325)+92*cos(dir)-12*j+(mix?8:17)*sin(1.68*t+d);
      const drone=a.drones[i]||{role:'fan',kick:0};
      drone.u=v;drone.slotX=x0;drone.slotY=y0;
      drone.x=x0+v*(x-x0);drone.y=y0+v*(y-y0);
      drone.kick=Math.max(0,drone.kick-dt);
      drone.active=drone.active??(j<3 || !b.parts[i<4?0:1].dead);
      drone.delay=ready+a.emit*spacing-t;
      const gapX=fanGap(a,a.emit),tx=(i+.5)*52.5;
      // Each picket has one gun and one predicted strike point.
      drone.target=tx;
      drone.charge=a.emit<count && drone.active && Math.abs(tx-gapX)>(mix?57:53)?
        sat(1-drone.delay/.51):0;
      drone.angle=-Math.atan2(tx-drone.x,582-drone.y);
      drone.tip={role:'fan',x:drone.x-sin(drone.angle)*14.7,y:drone.y+cos(drone.angle)*14.7};
      a.drones[i]=drone;
    }
    if(a.emit>=count || t<ready+a.emit*spacing || fold===1)return;
    a.hole=fanGap(a,a.emit);
    for(const drone of a.drones){
      if(!drone?.charge)continue;
      const x=drone.target,p=drone.tip;
      const d=hypot(x-p.x,582-p.y),sec=1.22/a.rate;
      shot(s,p,Math.atan2(582-p.y,x-p.x),d/(sec*s.paceScale));
      drone.kick=.19;
    }
    S.cue('fan');a.emit++;
  }
  // The centre hardpoint launches tethered auxiliary guns. Every sight,
  // pivot and projectile is derived from this single position. Losing
  // the pack cuts power immediately; rounds already away keep moving.
  function outriggers(s,b,a,u,dt) {
    const p=b.parts[2],m=a.method;
    if(m===3)return; // The shared pass must leave one continuous corridor.
    const open=m===0?.29:m===1?.63:.44;
    const fire=m===0?2.23:m===1?2.78:1.91;
    const stow=fire+.49;
    if(u<open || u>stow+.84)return;
    if(!a.pods && p.dead)return;
    if(!a.pods) {
      a.pods=[-1,1].map(d=>({d,role:'pod',x:p.x,y:p.y,arm:0,kick:0,tip:null}));
      S.cue('launchPod',m);
    }
    for(const o of a.pods){
      const d=o.d,side=d*a.side;
      o.kick=Math.max(0,o.kick-dt);
      if(p.dead) {
        if(!o.cut){
          o.fall=o.arm;
          o.cut=true;o.at=u;o.charge=0;
          T.effect(s,'shear',o.x,o.y,'#ffe4ac',32,.26,{angle:d*.6});
        }
        o.x+=d*dt*79;o.y+=dt*(u-o.at)*276;
        o.angle+=d*dt*6;o.arm=o.fall*(1-ease((u-o.at)/.56));
        continue;
      }
      o.arm=ease((u-open)/.63)*(1-ease((u-stow)/.79));
      const q=4*o.arm*(1-o.arm);
      const wide=m===0?146-16*sin(2.94*u):m===1?161:115+side*42*sin(u*2);
      const y=m===0?289-26*cos(3.2*u):m===1?306+side*22:253+side*33*cos(u*1.9);
      const x=210+d*wide;
      o.x=p.x+(x-p.x)*o.arm+q*d*13;
      o.y=p.y+(y-p.y)*o.arm-q*(u>stow?17:59);
      const due=fire+(side>0?.19:0);
      const lock=o.charge=sat(1-(due-u)/.81);
      if(!o.aim && lock>0){
        const at=T.sight(s);
        const gap=fanGap(a,2);
        // Raptor fences the two shoulders of the escape lane. The
        // Dragon's extra fire reinforces the fan's wall, not its hole.
        const target=m===0?a.gap+d*72:m===1?gap+d*108:at.x+d*57;
        o.aim={x:clamp(target,33,387),y:m===2?Math.max(443,at.y):582};
      }
      const target=o.aim||{x:210+d*125,y:582};
      o.angle=Math.atan2(o.x-target.x,target.y-o.y);
      const reach=(m===1?13:18)*o.arm;
      o.tip={x:o.x-sin(o.angle)*reach,y:o.y+cos(o.angle)*reach,role:o.role};
      if(u>=due && !o.fired) {
        o.fired=true;o.kick=.19;
        const angle=PI*.5+o.angle;
        shot(s,o.tip,angle,m===0?219:193,5);
        if(m!==1 && !b.joint)shot(s,o.tip,angle-d*.154,163,4);
        S.cue('relay',m);
      }
      if(o.fired)o.charge=0;
    }
  }
  // Engines are also used as condensation nozzles: the ejection point
  // lives on the lip of the lit bell, including when banking.
  const exhaust=[.058,.074,.092,.066];
  function nozzle(b,d) {
    const x=d*b.width*exhaust[b.i],y=-b.height*.402;
    return {x:b.x+x*cos(b.bank)-y*sin(b.bank),y:b.y+x*sin(b.bank)+y*cos(b.bank)};
  }
  function frostRun(s,b,a,u,mix) {
    const n=a.seq;
    const first=a.reverseLink?1.52:mix?2.08:.67;
    if(n>=(mix?2:3) || u<first+n*(mix?1.03:1.33))return;
    const p=T.sight(s),z=mix?(a.reverseLink?-1:1)*(n?-1:1):a.side*(n%2?1:-1);
    const part=b.parts[z>0?1:0];
    const x=mix?a.gap+z*111:clamp(p.x+z*28,56,364);
    // Engine condensate hardens ahead of the delayed secondary blast.
    // A lost pylon removes the follow-up rounds, not the engine trail.
    const origin=nozzle(b,z);
    a.vent={z,at:u};
    const bend=mix?z*21:z*(a.alt?79:54);
    const top=706;
    const pos=clamp((p.y-origin.y)/(top-origin.y),.36,1);
    const end=mix?x:clamp(origin.x+(x-origin.x-bend*4*pos*(1-pos))/pos,-102,522);
    const f=iceField(s,origin,end,top,mix?1.44:1.26,(part.dead?10:14)+(a.alt?2:0),bend);
    f.vent=true;
    if(!mix)fireGun(s,b,part.index,3,161,.33);
    a.seq++;
  }
  // Follow the break as soon as the fan opens. The red wakes are
  // actually live, so this is checked only after collision resolution.
  // Board the slipstream for one capacitor pulse per linked sweep.
  function recoverCharge(s,dt){
    const b=s.boss,a=b?.cast;
    if(!a || a.method!==3 || a.time<1.95 || a.time>5.84 || a.locked)return;
    const p=s.player;
    if(s.hitStop||s.mirror||s.ultimateTime||T.returning(s)){a.recovery=0;return;}
    const inLane=p.y>=446 && Math.abs(p.x-a.gap)<17;
    a.recovery=sat(a.recovery+dt*(inLane?1:-1.8)/1.34);
    if(a.recovery<1)return;
    a.locked=true;
    if(s.power<6)T.pickup(s,{id:'P',x:p.x,y:p.y});
    s.sp=Math.min(D.SP_CAP,s.sp+15);
    a.award=s.time;b.returned=(b.returned||0)+1;
    T.effect(s,'wave',p.x,p.y,'#8bffe1',54,.46);
    S.cue('linkFeed');
  }
  function updateAttack(s,b,dt) {
    const a=b.cast,u=a.time+=dt*a.rate,m=a.method,mix=m===3;
    const hidden=m===0||mix;
    for(const part of b.parts) {
      const j=part.index;
      const z=a.side*(a.seq%2?1:-1);
      const burst=m===2 && a.seq<3 && j===(z>0?1:0)?.67+a.seq*1.33-u:Infinity;
      const next=Math.min(a.swung||m!==0||j>1?Infinity:1.96-u,
        m===0 && a.pass<(a.alt?4:3) && a.pass%2===j?2.55+.38*a.pass-u:Infinity,
        j===2&&!mix?[.29,.63,.44][m]-u:Infinity,burst);
      part.charge=next>=0?sat(1-next/.46):0;
    }
    b.cloak=hidden && u>.59 && u<1.95?{turn:true}:null;
    b.alpha=hidden?1-.89*ease((u-.21)/.56)*(1-ease((u-1.54)/.6)):1;
    if(hidden) {
      const dive=ease((u-1.27)/.59)*(1-ease((u-1.86)/.88));
      const wake=a.wake[0],stride=a.x-wake.a.x;
      const y=(mix?103:142)*dive;
      const q=y/(wake.z.y-wake.a.y),center=fieldPoint(wake,q);
      b.x=center.x+stride;b.y=a.y+y;
      b.bank=-Math.atan2(wake.z.x-wake.a.x+4*wake.bend*(1-2*q),wake.z.y-wake.a.y)*dive;
      locate(b);
      if(u>=1.96 && !a.swung) {
        if(!mix)for(let i=0;i<2;i++)fireGun(s,b,i,3,187,.19,PI*.5+(i?-.49:.49));
        a.swung=true;S.cue('pass');
      }
      if(!mix && u>2.55 && a.pass<(a.alt?4:3) && u>=2.55+.38*a.pass) {
        fireGun(s,b,a.pass%2,a.alt?3:5,192,.26);a.pass++;
      }
    } else if(m===1) {
      b.x=a.x+(sin(u*1.95)*a.side*61)*ease(u/.87);
      b.y=a.y+sin(u*2.52)*14;b.bank=a.side*sin(u*2.1)*.168;
    }
    if(m===2) {
      const side=a.side*(a.alt?-1:1);
      const x0=210-side*85,x1=210+side*80;
      const sweep=ease((u-.81)/.8)-ease((u-2.37)/.78);
      b.x=a.x+(x0-a.x)*ease(u/.8)+(x1-x0)*sweep;
      b.y=a.y+sin(PI*sweep)*100;
      b.bank=-side*(sin(sweep*PI)*.63)*(u<2.35?1:-1);
      if(!a.trail.length || u-a.trail.at(-1).u>.047)a.trail.push({x:b.x,y:b.y,r:b.bank,u});
      a.trail=a.trail.filter(p=>u-p.u<.6);
    }
    locate(b);
    outriggers(s,b,a,u,dt);
    if(m===1 || mix)satellites(s,b,a,u,mix,dt);
    if(m===2 || mix)frostRun(s,b,a,u,mix);
    const duration=[4.04,5.39,5.03,6.16][m];
    if(u>=duration) {
      b.cast=null;b.cloak=null;b.alpha=1;b.spent++;
      for(const p of b.parts)p.charge=0;
      b.shielded=0;
      b.opening=2.04-(s.paceScale-1)*.66;
      if(b.joint && b.spent>=4)b.opening+=.56;
      b.openSpan=b.opening;
      T.effect(s,'wave',b.x,b.y,'#ffe2a5',95,.52);
      S.cue('acquire');
    }
  }
  function boss(s,dt) {
    const b=s.boss;
    b.age+=dt;
    if(b.dead) {
      if(!b.exit) {
        b.exit=s.time;A.signature('echoFound');S.cue('tear');
        b.outbound={
          direction:b.ace===3?-1:b.x>260?1:b.x<160?-1:b.bank>.1?1:-1,
          yaw:b.bank,x:b.x,y:b.y,scale:1,trail:[]
        };
        const keep=b.ace===5;
        for(const p of b.parts.slice(0,3))if(!p.brokenAt)
          s.debris.push({x:p.x,y:p.y,time:s.time,turn:p.x<b.x?-1:1,i:p.index});
        s.objective=keep?'Restraint released. Departure clear.':'Weapons offline. Tow socket intact.';
        radio(s,keep?'watch':'rig',keep?9:8,1.8);
        finish(s,'',keep?2.76:b.joint?2.94:b.ace===3?4.08:3.32);
      }
      return;
    }
    for(const p of b.parts) {
      p.flash=Math.max(0,p.flash-dt);p.kick=Math.max(0,(p.kick||0)-dt);
    }
    for(const k of ['shielded','charged'])b[k]=Math.max(0,(b[k]||0)-dt);
    if(b.age<1.64) {
      b.x=210;
      b.y=b.joint?b.top:-191+(b.top+191)*ease(b.age/1.61);
      locate(b);
      return;
    }
    if(b.cast)updateAttack(s,b,dt);
    else if(b.opening) {
      b.opening=Math.max(0,b.opening-dt);
      b.x+=(210-b.x)*(1-exp(-dt*2.68));b.y+=(b.top-b.y)*(1-exp(-dt*3));
      b.bank*=exp(-dt*4);
      locate(b);
    } else attack(s);
    if(s.id==='pursuit'){
      const ship=s.protected[0];
      const track=ease(s.time/1.6);
      ship.x=64+track*(-7+13*sin(s.time));
      ship.y=356+track*(79+27*sin(s.time*.61));
      if(s.time>s.next && b.cycle<4) {
        const f=s.group++%3;
        spawn(s,3+f,395,-53,'capture',f,true);s.next=s.time+8.7;
      }
    }
  }
  // Momentum continues along the nose through the climbing turn. Keep the
  // last few actual positions so mist breaks off over the water or ice.
  function egress(s,dt){
    const b=s.boss,m=b.outbound,t=s.time-b.exit;
    const i=b.i,escorting=i===2;
    const turn=ease((t-.53)/(escorting?1.48:1.14));
    const align=m.direction*(PI-[.24,.61,.21,.38][i]);
    const speed=17+125*turn+(escorting?243:436)*ease((t-1.54)/1.08);
    // Su-57 turns towards the boat's last known route over the channel.
    const lead=escorting?ease((t-1.33)/.69):0;
    const slot=escorting?-PI-.12:align;
    m.yaw=(1-turn)*b.bank+turn*(align+(slot-align)*lead);
    m.x-=sin(m.yaw)*speed*dt;
    m.y+=cos(m.yaw)*speed*dt;
    m.scale=1-[.21,.62,.58,.51][i]*ease((t-1.04)/1.38);
    if(!s.reduced && i<3 && (!m.trail.length || t-m.trail.at(-1).time>.037)){
      m.trail.push({x:m.x,y:m.y,yaw:m.yaw,width:b.width*m.scale,height:b.height*m.scale,time:t});
      m.trail=m.trail.filter(p=>t-p.time<1.21);
    }
    if(!m.audio && t>.96) {
      m.audio=true;
      S.cue(['rush','pass','frost','pass'][i]);
    }
    if(!m.climb && t>1.91) {
      m.climb=true;
      S.cue(i===2?'pass':'sail');
    }
  }
  function advance(s,dt) {
    if(s.outcome)return;
    s.time+=dt;s.clock=s.elapsed=s.time;
    if(s.recharge)s.recharge=s.recharge<=dt+1e-9?0:s.recharge-dt;
    s.scroll+=dt*(s.grid?4:s.node.tow?16:44);
    if(s.radio && s.time>=s.radio.start+s.radio.duration){
      s.radio=s.inbox.shift()||null;
      if(s.radio){
        s.radio.start=s.time;
        s.message(s.radio);
      }
    }
    if(s.finish) {
      if(s.boss)for(const p of s.boss.parts)p.flash=Math.max(0,p.flash-dt);
      if(s.id==='lane' && s.airTime){s.airTime+=dt;approach(s);}
      if(s.boss?.outbound && s.boss.ace!==5 && !s.reason)egress(s,dt);
      if(s.id==='pursuit' && !s.reason){
        const ship=s.protected[0],u=ease((1-s.finish/s.resolve-.1)/.87);
        ship.origin??={x:ship.x,y:ship.y};
        ship.x=ship.origin.x+(66-ship.origin.x)*u;
        ship.y=ship.origin.y+(382-ship.origin.y)*u;
      }
      if(s.id==='brace' && !s.reason) {
        s.unfold=1;
        Object.assign(s.protected[1],braceCenter(s.time,1-s.strength));
        s.lift+=dt;positionBoats(s);
        const q=ease((s.resolve-s.finish-.49)/1.74);
        s.holdPoint??={x:s.player.x,y:s.player.y};
        s.player.x=s.holdPoint.x+(299-s.holdPoint.x)*q;
        s.player.y=s.holdPoint.y+(265-s.holdPoint.y)*q-35*Math.sin(Math.PI*q);
        if(q>.16 && !s.reeling){s.reeling=true;S.cue('switch');}
      }
      // Keep the pilot attached through the handoff. A sortie clock
      // has no relation to the legacy chapter-exit clock.
      if(!s.reason && !s.node.tow && !s.grid){
        const left=s.resolve-s.finish;
        const rise=ease(left/Math.max(.01,s.resolve));
        const p=s.player;
        s.holdPoint??={x:p.x,y:p.y};
        const x=s.id==='pursuit'?266:210;
        const y=s.id==='pursuit'?583:s.player.y;
        p.x=s.holdPoint.x+(x-s.holdPoint.x)*rise;
        if(s.id==='pursuit')p.y=s.holdPoint.y+(y-s.holdPoint.y)*rise;
      }
      s.finish=Math.max(0,s.finish-dt);
      if(!s.finish)s.outcome=s.reason?'failed':'won';
      traffic(s,dt);
    } else {
      const p=s.player;
      if(s.hitStop) {
        s.hitStop.life-=dt;
        if(s.hitStop.life<=0) {
          const {fall,terminal}=s.hitStop;s.hitStop=null;
          if(terminal) {
            finish(s,'Signal lost. Rewind this sortie.',.75);return;
          }
          if(fall)T.revive(s);
        }
      }
      if(p.descent>0){
        p.descent=Math.max(0,p.descent-dt);
        if(!p.descent){p.lastSeen=null;p.shield=p.safe=D.SHIELD_TIME;}
      } else {
        for(const k of ['safe','shield','entry'])p[k]=Math.max(0,p[k]-dt);
      }
      if(s.node.tow)tow(s,dt);
      else if(s.marks.length)markFlight(s,dt);
      else if(s.boss)boss(s,dt);
      else arena(s,dt);
      if(s.stasis>0)s.stasis=Math.max(0,s.stasis-dt);
      if(!s.finish && !s.stasis){
        traffic(s,dt);progressFields(s,dt);
        const before=s.grazes,fresh=!s.chain || s.chain.until<=s.time;
        C.incoming(s,dt);
        if(s.boss?.joint)recoverCharge(s,dt);
        if(fresh && s.grazes>before && s.mods.has('flux'))
          s.sp=Math.min(D.SP_CAP,s.sp+3);
      }
      if(!s.finish) {
        const active=!T.returning(s)&&!s.hitStop?.terminal;
        if(active && (s.ultimateTime || s.skills.length))B.update(s,dt);
        if(active && canFire(s)) {
          const civil=s.id==='mechanic'||s.id==='tanker'||s.id==='guard';
          if(s.id==='brace') {
            // Salvage mode follows a piece of unmanned wreckage to its first
            // contact. The beam never searches through the occupied cabin.
            s.fire-=dt;
            const fire=s.fire<=0;
            if(fire)s.fire+=s.suit.interval;
            if(!s.ultimateTime && !T.charging(s) && !s.skills.some(q=>q.id==='strike' && q.elapsed<.52))G.guided(s,fire);
            else s.ray=null;
            G.fly(s,dt);
          } else if(civil && !T.live(s).some(e=>Math.abs(e.x-p.x)<e.r+43||s.power===s.suit.maxPower)) {
            s.ray=null;G.fly(s,dt);
          } else G.update(s,dt);
        } else {
          s.ray=null;
          if(s.shots.length && active)G.fly(s,dt);
        }
        if(s.boss?.dead)boss(s,0);
        for(const item of s.items){
          const d=distance(p,item);
          if(d>0 && d<(s.mods.has('wake')?116:58)) {
            item.x+=(p.x-item.x)*dt*6;item.y+=(p.y-item.y)*dt*6;
          }
        }
        T.drift(s,dt);cleanup(s);
      }
    }
    for(const e of s.effects)e.life-=dt;
    s.effects=s.effects.filter(f=>f.life>0);s.debris=s.debris.filter(d=>s.time-d.time<1.65);
    A.guidedBeam(s.ray?s.power:0,!!s.ray?.port);
  }
  function pace(s,next){
    const before=s.pace;
    s.pace=next;
    if(before===next || s.id==='brace')return;
    for(const line of [s.radio,...s.inbox]){
      if(!line)continue;
      const ratio=next/line.pace;
      line.start=s.time-(s.time-line.start)*ratio;
      line.duration*=ratio;line.pace=next;
    }
    if(s.finish>0 && s.radio && !s.reason){
      const remaining=s.inbox.reduce((v,line)=>v+line.duration,s.radio.start+s.radio.duration-s.time);
      const extra=Math.max(0,remaining-s.finish);
      s.finish+=extra;s.resolve+=extra;
    }
  }
  return {create,advance,move,use,pace,canCast,canFire,braceCenter,fieldPoint,sealed,briefs,fittings,refit,exhaust,nozzle};
})(window.IronGame);
