'use strict';
/* 선택한 국가 한 곳에 출격 → 편대 및 국가별 실전 기습 무기 → 경보 → 중간보스/최종보스. */
window.IronGame.Campaign = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G, Abilities:Skills}) {
  const stepTime=1/120;
  const plan=[
    [0,'formation'], [1.5,'supply','P'], [2.1,'ground'], [3.4,'formation'],
    [5.1,'heavy','SP'], [6.4,'formation'], [6.9,'hazard',0], [7.8,'ground'], [9.6,'formation'],
    [10.5,'supply','SP'], [12,'heavy','SP'], [12.7,'ground'], [13.6,'formation'],
    [13.9,'hazard',1], [15.7,'formation']
  ];

  // 미국 전장은 지형별로 편대와 보급 간격을 따로 잡는다.
  const sectors=[
    [[0,'column'],[1.2,'supply','P'],[2.6,'column'],[4.4,'heavy'],[5.8,'column'],[6.9,'hazard',0],[8,'supply','SP'],[9,'column']],
    [[0,'sweep'],[1.2,'supply','P'],[2.6,'ships'],[4.2,'sweep'],[5,'heavy'],[6.9,'hazard',1],[7.6,'ships'],[8.7,'sweep'],
      [11.8,'sub'],[14.1,'airWing',-1],[15.8,'airWing',1],[17.5,'airWing',0]],
    [[0,'sweep'],[1.3,'supply','P'],[2.6,'drones'],[4.2,'heavy'],[5.4,'sweep'],[6.9,'hazard',0],[7.6,'drones'],[9,'sweep']],
    [[0,'drones'],[1,'supply','SP'],[2.5,'sweep'],[3.4,'heavy'],[4.1,'hazard',1],[5.2,'drones']]
  ];
  function deployUSA(s,{kind,role}) {
    const W=D.WIDTH, mid=W/2, sector=s.encounter;
    const gap=Math.min(74,W*.126);
    if (kind==='hazard') { launchHazard(s,role); return; }
    if (kind==='supply' || kind==='heavy') {
      const cargo=role || 'SP';
      const model=kind==='supply'?'cargo':['bradley','burke','valkyrie','valkyrie'][sector];
      spawn(s,kind,mid,-36,{model,cargo,side:sector%2?-1:1,ground:kind==='heavy' && sector<2});
      return;
    }
    if (kind==='sub') {
      // One damage pool along the long hull, an aft hatch and a bow tube.
      spawn(s,'heavy',mid*.69,-98,{model:'sub',ground:true,r:25,fire:2.05,
        cargo:'SP',hp:1950*s.difficulty.hp,ports:[{},{},{}]});
      return;
    }
    if (kind==='airWing') {
      const formation={count:5,kills:0,prize:'SP'};
      for (let i=-2;i<=2;i++) {
        const lane=mid+i*W*.178;
        spawn(s,'fighter',lane,-42-37*Math.abs(i),{model:'deck',formation,
          lane,side:role,offset:i,fire:1.02+.19*Math.abs(i),hp:48*s.difficulty.hp});
      }
      A.playEnemyLockOn();
      return;
    }
    const group=s.groups++, side=group%2?1:-1;
    const ground=kind==='column'||kind==='ships';
    const count=ground ? 3 : 5;
    const formation={count,kills:0,prize:group%2?'SP':'P'};
    for (let n=0;n<count;n++) {
      const offset=n-(count-1)/2;
      const model=kind==='column'?(offset?'stryker':'bradley'):kind==='ships'?'burke':
        kind==='drones'?'valkyrie':sector===1?'hornet':'raptor';
      const x=mid+offset*gap*(ground?1.35:1)+ (sector===0?gap*.38:0);
      spawn(s,ground?(sector?'gunboat':'turret'):'fighter',x,-38-Math.abs(offset)*46,
        {formation,model,offset,side,fire:1.14+Math.abs(offset)*.32});
    }
  }
  function unitUSA(s,e,dt) {
    if (e.model==='sub') {
      e.x=D.WIDTH*(.345+.11*Math.sin(e.age*1.22));
      if (e.age>2.4 && e.age<5.5) e.y-=dt*s.map.speed*.84;
      e.ports.forEach((o,i)=>{o.x=e.x;o.y=e.y+(i-1)*46;});
    } else if (e.model==='deck') {
      const u=e.age;
      e.y+=dt*246;
      e.x=e.lane+(e.side||e.offset*.42)*D.WIDTH*.092*Math.sin(2.1*u);
      e.bank=-(e.side||e.offset*.42)*.32*Math.cos(2.1*u);
    } else if (e.ground) {
      if (e.model==='stryker') e.y+=dt*38;
      if (e.model==='bradley' && e.age>1.14 && e.age<2.55) e.y-=s.map.speed*dt;
    } else if (e.kind==='supply') {
      e.y+=dt*122;
      e.x+=dt*e.side*82*Math.cos(e.age*1.6);
    } else if (e.launched) {
      e.y+=dt*178;
      e.x-=e.side*dt*96*Math.sin(e.age*2.3);
      e.bank=e.side*.48*Math.sin(e.age*2.3);
    } else {
      e.y+=dt*(e.kind==='heavy'?92:176);
      e.x+=dt*e.side*86*Math.cos(e.age*1.93);
      e.bank=-e.side*.25*Math.cos(e.age*1.93);
    }
    e.fire-=dt;
    if (e.fire>0 || e.y<0 || e.y>s.player.y-65 || e.kind==='supply') return;
    e.fire=e.formation || e.launched ? 10 : 1.46;
    const v=252+s.threat*12;
    switch (e.model) {
      case 'sub':
        fan(s,e.ports[2],5,v*.62,.25,aim(s,e.ports[2]));
        for (const dx of [-18,18]) fire(s,{x:e.x+dx,y:e.y+21},Math.PI/2,v*.91);
        break;
      case 'deck':
        fire(s,e,e.offset%2?Math.PI/2:aim(s,e),v*.88);
        break;
      case 'stryker':
        for (const dx of [-6,6]) fire(s,{x:e.x+dx,y:e.y+13},Math.PI/2,v+52);
        break;
      case 'raptor': fire(s,e,Math.PI/2,v+145); break;
      case 'hornet':
        for (let i=0;i<3;i++) fire(s,e,aim(s,e),v+55*i,'cross');
        break;
      case 'burke': fan(s,e,3,v*.72,.28,aim(s,e)); break;
      case 'bradley': fan(s,e,3,v,.24,aim(s,e)); break;
      default: fan(s,e,3,v*.88,.26,Math.PI/2,'cross');
    }
  }

  function wave(s) {
    s.phase='wave'; s.clock=0; s.next=0;
    s.boss=null; s.salvageBoss=null; s.hazards=[];
    s.waveSeed=s.map.bosses[s.encounter];
    s.index=D.BOSSES[s.waveSeed].index;
    s.sector=s.map.sectors?.[s.encounter];
    s.waveLength=s.sector?.duration || 19;
    if (s.sector?.art==='usa_harbor') s.harborStart=s.scroll;
    if (s.sector) {
      s.mission=1.65;
      s.enemies=[];
    }
    const schedule=s.sector ? sectors[s.encounter] : plan;
    s.plan=schedule.map(([at,kind,role],i)=>{
      const shift=!s.sector && kind!=='hazard' && i>1 && i<13 ? .75*Math.sin(i*2.4)*Math.sin(s.index*2) : 0;
      return {at:at+shift,kind,role,i};
    }).sort((a,b)=>a.at-b.at);
    s.groups=0;
    A.setSector(s.sector?.title || null,'normal');
  }
  function stage(s,chapterIndex) {
    s.chapter=chapterIndex;
    s.map=D.CHAPTERS[chapterIndex];
    s.threat=s.map.stars-1;
    s.encounter=0;
    s.stage={spawned:0,kills:0,misses:0};
    s.scroll=0; s.mission=1.85; s.summary=null;
    s.shots=[]; s.items=[]; s.enemies=[]; s.bullets=[]; s.hazards=[];
    s.effects=[]; s.notice=null;
    s.speed=s.difficulty.speed;
    if (s.map.sectors) s.speed*=1.13;
    wave(s);
  }
  function start(save) {
    const id=save.selectedSuit;
    const chapter=Number.isInteger(save.selectedStage) && D.CHAPTERS[save.selectedStage] ? save.selectedStage : D.DEFAULT_STAGE;
    const s={
      mode:'playing',suit:D.SUITS[id],difficulty:D.DIFFICULTIES[save.difficulty],
      cutIns:save.cutIns,reduced:save.reducedEffects,opacity:save.opacity/100,
      player:{x:D.WIDTH/2,y:D.HEIGHT-118,safe:1.5,entry:0,precision:false},
      time:0,lag:0,victory:false,power:1,lives:3,sp:0,
      score:0,counted:0,kills:0,misses:0,parts:0,grazes:0,hazardCount:0,
      dropIndex:0,formations:0,ultimateTime:0,ultimateTick:0,cutin:0,ultimateShots:0,
      uses:0,skills:[],hazards:[],
      fire:0,volley:0,defeated:[],settlements:0,continues:0
    };
    stage(s,chapter);
    return s;
  }
  // A development continue resumes the same simulation and recorded kill count.
  function continueRun(s) {
    if (s.mode!=='result' || s.victory) return false;
    T.clear(s);
    s.lives=3; s.continues++; s.lag=0;
    Object.assign(s.player,{x:D.WIDTH/2,y:D.HEIGHT-52,safe:3,entry:.48});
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
    s.enemies.push(e);
    s.stage.spawned++;
    return e;
  }
  function launchHazard(s,volley) {
    const W=D.WIDTH, H=D.HEIGHT, p=s.player, kind=s.map.hazard;
    const add=(x0,y0,x1,y1,tag,extra)=>s.hazards.push({
      kind,tag,color:D.THREAT,x0,y0,x1,y1,warn:.85,maxWarn:.85,life:.36,fired:false,volley,...extra
    });
    s.hazardCount++;
    A.playEnemyLockOn();
    T.notice(s,'⚠ '+s.map.hazardName,'#ff7c66');
    if (kind==='hyunmoo') {
      for (const sign of [-1,1]) {
        const x=T.clamp(p.x+sign*(volley?58:72),32,W-32);
        add(x,0,x,H,'HYUNMOO-V / HyCORE');
      }
    } else if (kind==='arrw') {
      const left=volley%2===0;
      add(left?18:W-18,70,left?W-18:18,H-170,'AGM-183 ARRW');
    } else if (kind==='railgun') {
      const sx=Math.round(W*(volley?.74:.26));
      const tx=T.clamp(p.x+(volley?-34:34),32,W-32);
      add(sx,0,tx,H,'ATLA RAILGUN');
    } else if (kind==='df17') {
      for (const [rx,ry] of [[.28,215],[.72,262]]) {
        const tx=Math.round(W*rx);
        add(tx,0,tx,ry,'DF-17 IMPACT',{reticle:true});
      }
    } else if (kind==='zircon') {
      add(16,132,W-16,426,'3M22 ZIRCON');
      add(W-16,174,16,468,'3M22 ZIRCON');
    } else if (kind==='taurus') {
      const y=volley?228:168, dir=volley?-1:1;
      add(dir>0?14:W-14,y,dir>0?W-14:14,y,'TAURUS / SCALP');
    } else {
      add(28,26,Math.round(W*.68),H-82,'IRON BEAM 450');
      add(W-28,26,Math.round(W*.32),H-82,'IRON BEAM 450');
    }
  }
  function updateHazards(s,dt) {
    const step=s.threat;
    s.hazards=s.hazards.filter(h=>{
      if (h.mount?.dead) return false;
      if (h.signature) {
        if (!s.boss || s.boss.dead) return false;
        if (!h.fired) {
          h.warn-=dt;
          if (h.warn>0) return true;
          h.fired=true;
          A.signature(h.kind);
          if (h.kind==='pulse') {
            // Leave a different gap in each pulse. These are ordinary grazeable bullets.
            for (let j=0;j<72;j++) {
              const a=j*Math.PI/36;
              if (Math.abs(a-h.gap)>.19) fire(s,{x:h.x0,y:h.y0},a,171,'cross');
            }
          }
        }
        h.life-=dt;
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
        const v=255+step*14;
        if (h.kind in mounts) strikeUSA(s,h,angle);
        else if (h.kind==='hyunmoo') {
          for (let k=0;k<4;k++) fire(s,{x:h.x0,y:12+k*22},Math.PI/2,v+95,'aim');
          T.effect(s,'burst',h.x0,26,'#ff6652',36,.28);
        } else if (h.kind==='arrw' || h.kind==='taurus') {
          for (let k=1;k<=5;k++) {
            const u=k/6, ox=h.x0+(h.x1-h.x0)*u, oy=h.y0+(h.y1-h.y0)*u;
            fire(s,{x:ox,y:oy},Math.PI/2+(h.kind==='arrw'?(h.x1>h.x0?.22:-.22):0),v+28,'cross');
            T.effect(s,'spark',ox,oy,h.color,18,.22);
          }
        } else if (h.kind==='railgun') {
          for (let k=0;k<5;k++) fire(s,{x:h.x0,y:8+k*14},angle,v+148,'aim');
          T.effect(s,'burst',h.x0,18,'#6df7ff',38,.26);
        } else if (h.kind==='df17') {
          fan(s,{x:h.x1,y:h.y1},8,v*.9,Math.PI*2/8,.2,'cross');
          T.effect(s,'burst',h.x1,h.y1,'#ff6248',56,.38);
        } else if (h.kind==='zircon') {
          for (let k=0;k<3;k++) fire(s,{x:h.x0,y:h.y0},angle+(k-1)*.09,v+84,'cross');
          T.effect(s,'burst',h.x0,h.y0,'#ff8346',34,.26);
        } else {
          for (let k=0;k<4;k++) fire(s,{x:h.x0,y:h.y0},angle,v+110,'aim');
          if (h.x0<D.WIDTH/2) fan(s,{x:D.WIDTH/2,y:28},5,v*.88,.24,Math.PI/2,'fan');
        }
      } else h.life-=dt;
      return h.life>0;
    });
  }
  function deploy(s,{kind,role,i}) {
    if (kind==='hazard') { launchHazard(s,role); return; }
    if (s.sector) { deployUSA(s,{kind,role}); return; }
    const W=D.WIDTH, step=s.threat;
    const corridor=Math.min(W-92,680);
    const flank=Math.round((W-corridor)/2);
    const step0=Math.min(82,Math.round(51*Math.max(1,Math.min(1.6,W/420))));
    const step3=Math.min(58,Math.round(35*Math.max(1,Math.min(1.6,W/420))));
    const seed=s.index+i;
    if (kind==='formation') {
      const group=s.groups++, type=(group+s.index)%(step===0 ? 3 : 5);
      const side=(s.index+group)%2 ? -1 : 1;
      const formation={count:5,kills:0,prize:group%2?'SP':'P'};
      for (let n=0;n<5;n++) {
        const offset=n-2;
        const x=type===0 ? W/2+offset*step0 : type>2 ? W/2+offset*step3 : side>0 ? flank : W-flank;
        const y=-30-(type===0 ? Math.abs(offset)*39 : n*41);
        spawn(s,'fighter',x,y,{formation,type,side,offset,delay:type===0 ? 0 : n*.225});
      }
    } else if (kind==='ground') {
      const unit=s.map.ground;
      const turretEdge=Math.round((W-Math.min(W-126,560))/2);
      const railX=Math.round(W-Math.max(32,W*.09));
      const x=unit==='train' ? (s.map.art==='rus' ? railX : W/2) : seed%2 ? turretEdge : W-turretEdge;
      spawn(s,unit,x,-47);
    } else {
      spawn(s,kind,W/2,kind==='supply'?-35:-37,{cargo:role,side:seed%2?1:-1});
    }
  }
  function fire(s,origin,angle,speed,kind='aim') {
    const v=speed*s.speed;
    s.bullets.push({x:origin.x,y:origin.y,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,
      kind,r:kind==='aim'?4.5:4,grazed:false});
  }
  function fan(s,origin,count,speed,spread,angle,kind='fan') {
    for (let i=0;i<count;i++) fire(s,origin,angle+(i-(count-1)/2)*spread,speed,kind);
  }
  function aim(s,o) { return Math.atan2(s.player.y-o.y,s.player.x-o.x); }
  function enemies(s,dt,groundStep) {
    const step=s.threat;
    for (const e of s.enemies) {
      e.flash=Math.max(0,e.flash-dt);
      if (e.dead) continue;
      if (e.ground) e.y+=groundStep;
      if (e.stun>0) { e.stun-=dt; continue; }
      e.age+=dt;
      if (e.model) { unitUSA(s,e,dt); continue; }
      if (e.formation) {
        const t=Math.max(0,e.age-e.delay);
        e.y+=182*dt;
        if (e.type===0) e.x+=e.side*dt*72*Math.cos(e.age*1.43);
        if (e.type===1) e.x+=e.side*dt*134*Math.sin(t*1.0);
        if (e.type===2) e.x+=e.side*dt*(74+100*Math.cos(t*2.1));
        if (e.type===3) e.x+=e.side*dt*172*Math.cos(t*1.9+e.offset*.38);
        if (e.type===4) e.x-=e.offset*dt*75*Math.sin(t*2.1);
        e.bank=e.side*Math.cos(t*1.55)*.24;
      } else if (!e.ground) {
        e.y+=dt*(e.kind==='heavy' && e.age>1.8 && e.age<5 ? 22 : 121);
        e.x+=dt*e.side*129*Math.cos(e.age*1.02);
      }
      e.fire-=dt;
      if (e.fire>0 || e.y<0 || e.y>s.player.y-65 || e.kind==='supply') continue;
      if (e.formation) {
        if (e.offset===0 || (step>=2 && Math.abs(e.offset)===2)) fire(s,e,aim(s,e),256+step*15);
        e.fire=10;
      } else if (e.ground) {
        fire(s,e,aim(s,e),292+step*14);
        e.fire=1.84;
      } else {
        fan(s,e,3+2*Math.floor(step/3),201+step*9,.21,aim(s,e));
        e.fire=1.49;
      }
    }
    s.enemies=s.enemies.filter(e=>!e.dead && e.y<D.HEIGHT+55);
  }

  function spawnBoss(s) {
    const W=D.WIDTH, def=D.BOSSES[s.waveSeed];
    s.clock=0; s.phase='boss'; s.hazards=[];
    const boss=s.boss={def,x:W/2,y:-130,age:0,exposed:false,shed:0,timer:s.sector?1.35:2,round:0,travel:0};
    boss.parts=['left','right','engine','core'].map((part,index)=>{
      const max=def.hp*s.difficulty.hp*[.14,.14,.11,1][index];
      return {part,index,hp:max,max,r:[27,27,20,29][index],x:W/2,y:-130,flash:0,
        ports:index===2 ? [{},{}] : [{}]};
    });
    s.stage.spawned++;
    return boss;
  }
  // [기체 폭, 높이/폭, 바깥 부위 X·Y, 안쪽 부위 X·Y, 코어 Y]. 좌표는 그림 중심 기준 폭 비율.
  const mounts={
    cannon:    [164,1.547,.39,.12,.19,-.32,-.03],
    // Bow-on Ford: side turrets, launch strips and central emitter.
    carrier:   [508,1008/1561,.362,-.013,.183,-.045,.092],
    pincer:    [492,.268,.38,-.044,.18,-.021,.065],
    sentinel: [570,.50,.33,.005,.10,-.16,.027]
  };
  function geometry(pattern) {
    const [maxW,aspect]=mounts[pattern];
    const width=Math.min(maxW,D.WIDTH*.92), height=width*aspect;
    const top=Math.max(pattern==='cannon'?163:119,height/2+36);
    return {width,height,top};
  }
  function locateUSA(b) {
    const W=D.WIDTH, H=D.HEIGHT, pattern=b.def.pattern;
    const [,,outer,oy,inner,iy,cy]=mounts[pattern];
    const {width:w,height,top}=geometry(pattern);
    b.width=w; b.height=height;
    const t=b.age, tank=pattern==='cannon', jet=pattern==='sentinel';
    const span=Math.min((W-w)*.48, tank ? 68 : 196);
    if (!b.hold) {
      const sway=span*Math.sin(b.travel);
      b.x=W/2+sway;
      b.y=top+Math.sin((t-(b.heldTime||0))*1.6)*8;
      if (jet) {
        b.y+=(H*.416-b.y)*Math.max(0,1-t/1.18)**2;
      } else b.y-=Math.max(0,1-t/1.15)*Math.max(328,b.height+44);
    }
    const dx=[-outer,outer,-inner,0], dy=[oy,oy,iy,cy];
    b.parts.forEach((p,i)=>{
      p.x=b.x+w*dx[i]; p.y=b.y+w*dy[i];
      p.r=tank?[15,15,12,23][i]:[24,24,19,31][i];
      p.ports.forEach((o,j)=>{ o.x=j?b.x-w*dx[i]:p.x; o.y=p.y; });
    });
  }
  function sortie(s,port,side,model) {
    if (port.dead) return;
    spawn(s,'fighter',port.x,port.y+15,{model,launched:true,side,fire:model==='hornet'?.54:.78,hp:78*s.difficulty.hp});
  }
  function signal(s,kind,from,x1,y1,warn,tag,extra) {
    s.hazards.push({kind,x0:from.x,y0:from.y,x1,y1,warn,maxWarn:warn,life:.28,fired:false,
      color:D.THREAT,tag,...extra});
  }
  function strikeUSA(s,h,angle) {
    const b=s.boss, origin={x:h.x0,y:h.y0};
    if (!b || b.dead || h.mount?.dead) return;
    if (h.kind==='cannon') {
      for (let i=0;i<6;i++) fire(s,{x:origin.x-i*11*Math.cos(angle),y:origin.y-i*11*Math.sin(angle)},angle,568,'aim');
      T.effect(s,'burst',origin.x,origin.y,'#ffac3c',45,.25);
      A.playExplosion(true);
    } else if (h.kind==='pincer') {
      for (let i=0;i<9;i++) fire(s,origin,angle,157+i*29,'cross');
    }
  }
  // Signature attacks use the same simulation clock, cancellation and hit checks
  // as Ford's reactor. Snapshot the targets once, before the warning appears.
  function signature(s,b,kind,tag) {
    const W=D.WIDTH,H=D.HEIGHT,p=s.player,core=b.parts[3];
    function add(from,x,y,warn,life,radius,extra) {
      signal(s,kind,from,x,y,warn,tag,{signature:true,mount:core,
        duration:life,life,radius,...extra});
    }
    if (kind==='fault') {
      for (const side of [-1,0,1]) {
        const x=W*(.5+side*.34);
        add({x:b.x+side*44,y:b.y+(side?40:112)},x,H,1.13,.65,16,{line:true});
      }
    } else if (kind==='bomb') {
      // Two staggered rows of impact circles, with clear lanes between craters.
      const r=Math.min(48,W*.102);
      for (let i=0;i<6;i++) {
        const row=i>2?1:0;
        add(core,W*(.12+(i%3)*.315+row*.13),H*(.56+.25*row),
          1.07+i*.135,.46,r);
      }
    } else if (kind==='split') {
      for (let i=-2;i<=2;i++) add(core,W*(.5+i*.29),H,1.16,.62,9,{line:true});
    } else if (kind==='pulse') {
      for (let i=0;i<3;i++) add(core,core.x,core.y,.78+i*.44,.25,0,
        {gap:Math.PI/2+(i-1)*.155});
    } else {
      const r=Math.min(62,W*.13);
      for (const i of [0,1,-1]) {
        const x=i?T.clamp(p.x,W*.32,W*.68)+i*W*.29:p.x;
        add(core,x,i?T.clamp(p.y-i*H*.16,95,H-26):p.y,1.08+(i===0?0:i===1?.33:.66),.46,r);
      }
    }
    A.playEnemyLockOn();
    b.timer=kind==='split' || kind==='pulse'?2.08:2.36;
  }
  function salvoUSA(s,b) {
    const [left,right,engine,core]=b.parts, n=b.round++, hard=b.exposed;
    const v=254+s.threat*12, H=D.HEIGHT, W=D.WIDTH;
    const sign=n%2?1:-1;
    if (b.def.pattern==='cannon' && n%3===1) return signature(s,b,'fault','FAULT LINE');
    if (b.def.pattern==='pincer' && n%3===1) return signature(s,b,'bomb','DEEP STRIKE');
    if (b.def.pattern==='sentinel' && n%2===0) {
      const [kind,tag]=[['split','SPLIT SKY'],['pulse','EVENT HORIZON'],['meteor','NIGHTFALL']][(n/2)%3];
      return signature(s,b,kind,tag);
    }
    if (b.def.pattern==='cannon') {
      const muzzle={x:b.x,y:b.y+b.height*.49};
      const target=T.clamp(s.player.x,10,W-10);
      const dx=(target-b.x)/Math.max(88,s.player.y-muzzle.y);
      signal(s,'cannon',muzzle,b.x+dx*(H-muzzle.y),H,.95,'LOCK');
      for (const p of [left,right]) if (!p.dead) fan(s,p,hard?3:2,v,.22,aim(s,p));
      if (!engine.dead) fire(s,core,Math.PI/2,v+52);
      b.timer=hard?1.52:1.95;
    } else if (b.def.pattern==='carrier') {
      if (!hard || n%2) sortie(s,sign<0?left:right,sign,'hornet');
      else { sortie(s,left,-1,'hornet'); sortie(s,right,1,'hornet'); }
      if (n%(hard?2:3)===0) {
        // A locked, telegraphed sector leaves at least one wide escape lane.
        const center=T.clamp(s.player.x,W*.27,W*.73);
        const reach=W*(hard?.29:.225), duration=.92;
        const start=center+sign*reach, end=center-sign*reach;
        signal(s,'carrier',core,start,H,1.06,'REACTOR LASER',
          {start,end,duration,life:duration,radius:hard?15:12,mount:core});
        A.lightSound('reactor');
        b.timer=2.27;
      } else {
        if (!engine.dead) for (const o of engine.ports) fire(s,o,aim(s,o),v+34);
        fan(s,core,hard?7:5,v*.84,.23,Math.PI/2+sign*.18,'cross');
        b.timer=hard?1.06:1.42;
      }
    } else if (b.def.pattern==='pincer') {
      for (const p of [left,right]) if (!p.dead) {
        signal(s,'pincer',p,b.x-(p.x-b.x)*.68,H,.79,'',{mount:p});
      }
      if (!engine.dead) for (const o of engine.ports) fire(s,o,aim(s,o),v+32);
      fan(s,core,hard?5:3,v,.21,aim(s,core));
      b.timer=hard?1.37:1.82;
    } else {
      const phase=hard?3:(core.hp<core.max*.73 || n>=2)?2:1;
      b.phase=phase;
      if (phase>=2 && (n%4===3 || phase===2)) {
        sortie(s,left,-1,'valkyrie'); sortie(s,right,1,'valkyrie');
      }
      if (phase===3) for (const wing of [left,right]) {
        if (!wing.dead) fire(s,wing,aim(s,wing),v+52);
      }
      if (!engine.dead) for (const port of engine.ports) fan(s,port,3,v,.18,aim(s,port),'cross');
      fan(s,core,phase===3?9:5,v*.88,.19,aim(s,core));
      b.timer=phase===3?2.66:phase===1?2.08:1.34;
    }
    if (s.hazards.length) A.playEnemyLockOn();
  }
  function locate(b) {
    if (mounts[b.def.pattern]) { locateUSA(b); return; }
    const W=D.WIDTH;
    const sway=Math.min(180,Math.max(61,(W-298)*.5));
    b.x=W/2+Math.sin((b.age-1.2)*(.67+.022*b.def.index))*sway;
    b.y=126-Math.max(0,1-b.age/1.15)*268+14*Math.sin(b.age*1.72);
    const x=[-104,104,-54,0], y=[35,35,-24,51];
    b.parts.forEach((p,i)=>{
      p.x=b.x+x[i]; p.y=b.y+y[i];
      p.ports[0].x=p.x; p.ports[0].y=p.y;
      if (i===2) { p.ports[1].x=b.x+54; p.ports[1].y=p.y; }
    });
  }
  function salvo(s,b) {
    if (mounts[b.def.pattern]) { salvoUSA(s,b); return; }
    const [left,right,engine,core]=b.parts, step=s.threat;
    const v=206+step*14, hard=b.exposed, n=b.round++, lane=n%2===0;
    const width=hard ? 7 : 5;
    if (!left.dead) fan(s,left,hard?3:1,v+66,.155,aim(s,left),'aim');
    if (!right.dead) fan(s,right,hard?3:1,v+55,.16,aim(s,right),'aim');
    if (!engine.dead && lane) {
      for (const port of engine.ports) {
        const sign=port.x<b.x ? 1 : -1;
        fan(s,port,3,v*.87,.205,Math.PI/2-sign*.48,'cross');
      }
    }
    switch (b.def.pattern) {
      case 'fan':
        fan(s,core,width,v,.22,aim(s,core)); break;
      case 'salvo':
        fan(s,core,hard ? 5 : 3,v+101,.109,aim(s,core),'aim'); break;
      case 'spiral':
        fan(s,core,hard?16:12,v*.9,Math.PI*2/(hard?16:12),n*.27,'cross'); break;
      case 'collapse':
        fan(s,core,9,v,.2,Math.PI/2+.52*Math.cos(n*.8));
        fan(s,core,5,v+92,.116,aim(s,core),'aim'); break;
      default:
        for (const side of [-1,1]) {
          const pivot=b.def.pattern==='scissor' ? Math.sin(n*.74)*.54 : .46;
          fan(s,{x:core.x+side*27,y:core.y},hard?5:3,v,.18,Math.PI/2+side*pivot,'cross');
        }
    }
    if (hard) fan(s,core,5,v*.8,.32,Math.PI/2+Math.sin(n*.8)*.6);
    b.timer+=(hard ? 1.06 : 1.53)-step*.046;
  }
  function bossMotion(s,dt) {
    const b=s.boss;
    b.age+=dt; b.timer-=dt; b.shed=Math.max(0,b.shed-dt);
    for (const p of b.parts) p.flash=Math.max(0,p.flash-dt);
    if (mounts[b.def.pattern]) {
      b.hold=s.hazards.some(h=>h.signature || h.kind in mounts);
      if (b.hold) b.heldTime=(b.heldTime||0)+dt;
      const damaged=b.def.pattern==='cannon' && (b.parts[0].dead || b.parts[1].dead);
      if (!b.hold) b.travel+=dt*(damaged?.36:1.02);
    }
    locate(b);
    if (b.timer<=0 && !b.hold) salvo(s,b);
  }
  function incoming(s,dt) {
    const W=D.WIDTH, H=D.HEIGHT;
    const p=s.player, old=s.bullets;
    for (const b of old) {
      const from={x:b.x,y:b.y};
      b.x+=b.vx*dt; b.y+=b.vy*dt;
      if (p.safe>0) continue;
      const d=G.separation(from,b,p)-b.r;
      if (d<=D.CORE) { T.damagePlayer(s); break; }
      if (d<D.GRAZE && T.distance(b,p)>=T.distance(from,p)) T.graze(s,b);
    }
    s.bullets=s.bullets.filter(b=>b.x>-15 && b.x<W+15 && b.y>-15 && b.y<H+15);
    if (p.safe<=0 && s.mode==='playing') {
      for (const h of s.hazards) {
        if (!h.fired || (!h.signature && h.kind!=='carrier') || !h.radius) continue;
        const target={x:h.x1,y:h.y1};
        const distance=h.line || h.kind==='carrier'
          ? G.separation({x:h.x0,y:h.y0},target,p) : T.distance(target,p);
        if (distance<=h.radius+D.CORE) {
          T.damagePlayer(s);
          return;
        }
      }
      for (const e of s.enemies) {
        if (!e.dead && !e.ground && T.distance(e,p)<e.r*.77+D.CORE) { T.damagePlayer(s); break; }
      }
      if (s.boss && !s.boss.dead && s.boss.parts.some(t=>!t.dead && t.ports.some(o=>T.distance(o,p)<t.r+D.CORE))) T.damagePlayer(s);
    }
  }
  function settle(s) {
    const stage=s.stage;
    const rate=Math.round(100*stage.kills/Math.max(1,stage.spawned));
    const bonus=stage.misses===0 ? 10000 : 0;
    const score=rate*100+bonus;
    T.points(s,score);
    s.summary={rate,bonus,score};
    s.settlements++;
    s.phase='clear'; s.clock=0; s.victory=true;
    s.boss=null; s.enemies=[]; s.shots=[]; s.hazards=[];
    s.player.safe=4; s.mission=0;
    s.skills=[]; s.cutin=0;
    A.setBgmIntensity('normal');
    A.playEvolution();
  }
  function flow(s,dt) {
    s.clock+=dt;
    if (s.phase==='wave') {
      while (s.next<s.plan.length && s.clock>=s.plan[s.next].at) {
        deploy(s,s.plan[s.next++]);
      }
      if (s.clock>=s.waveLength && s.sector && s.cutIns) {
        if (s.ultimateTime>0) return;
        s.phase=s.sector.intro?'approach':'flyby'; s.clock=0;
        T.clear(s); s.enemies=[]; s.shots=[]; s.effects=[]; s.notice=null;
        s.player.entry=0;
        A.setBgmIntensity('intense');
        if (s.phase==='flyby') A.flyby(0);
        else {
          s.player.safe=s.sector.intro+.85;
          // A short diagonal dodge remains reachable at precision speed.
          const {x,y}=s.player;
          s.arrival={u:(x+(x<D.WIDTH/2?84:-84))/D.WIDTH,
            v:(y+(y<D.HEIGHT/2?72:-72))/D.HEIGHT,sheltered:null};
          A.approach(s.waveSeed,0);
        }
      } else if (s.clock>=s.waveLength) {
        s.phase='warning'; s.clock=0; s.hazards=[];
        if (s.sector) { T.clear(s); s.enemies=[]; s.player.safe=Math.max(s.player.safe,3.4); }
        A.setBgmIntensity('intense'); A.playWarning();
      }
    } else if (s.phase==='warning' && s.clock>=2.2) spawnBoss(s);
    else if (s.phase==='boss' && s.boss.dead) {
      // Non-US stages keep their original timing. Hold only the artwork
      // and last pose, outside the list of live targets.
      if (!s.sector) s.salvageBoss=s.boss;
      s.phase='salvage'; s.clock=0; s.boss=null;
      if (s.sector) { s.enemies=[]; T.clear(s); }
    } else if (s.phase==='salvage' && s.clock>=1.08 && s.ultimateTime<=0) {
      s.salvageBoss=null;
      if (s.encounter===s.map.bosses.length-1) settle(s);
      else if (s.sector) {
        s.phase='depart'; s.clock=0;
        s.shots=[]; s.effects=[]; s.notice=null;
        A.playDeparture();
      } else {
        s.encounter++;
        wave(s);
      }
    } else if (s.phase==='clear' && s.clock>=3.85) {
      s.mode='result';
    }
  }
  function update(s,dt,input) {
    if (s.phase==='flyby' || s.phase==='approach' || s.phase==='warning') {
      const trigger=D.plateStart(s)+.06;
      if (s.clock<trigger && s.clock+dt>=trigger) A.breach(D.branch(s.waveSeed));
    }
    // Only the US death sequence has a second clock. The salvage window,
    // drops and skills continue to consume the same amount of game time.
    if (s.wreck) {
      const w=s.wreck;
      w.age+=dt;
      if (w.age<=.10) return;
      const u=T.clamp((w.age-1.6)/.64,0,1);
      w.rate=.25+.75*u*u*(3-2*u);
      dt*=w.rate;
      if (u===1) s.wreck=null;
    }
    const p=s.player;
    if (s.phase==='depart') {
      s.clock+=dt;
      s.scroll+=s.map.speed*dt*(1+s.clock*3);
      if (s.clock>=1.18) {
        s.encounter++;
        wave(s);
      }
      return;
    }
    s.time+=dt;
    if (s.phase==='flyby') {
      s.clock+=dt;
      if (s.clock<D.FLYBY_DURATION) { A.flyby(s.clock); return; }
      A.stopFlyby();
      p.x=D.WIDTH/2; p.y=D.HEIGHT*.845; p.safe=Math.max(p.safe,1.35);
      spawnBoss(s);
      locate(s.boss);
      return;
    }
    for (const k of ['safe','entry']) p[k]=Math.max(0,p[k]-dt);
    s.mission=Math.max(0,s.mission-dt);
    for (const fx of s.effects) fx.life-=dt;
    s.effects=s.effects.filter(f=>f.life>0);
    if (s.notice && (s.notice.life-=dt)<0) s.notice=null;
    p.precision=!!input.precision;
    const mag=Math.hypot(input.x,input.y);
    if (mag>0) {
      const speed=(input.precision ? 123 : 323)*dt/mag;
      T.move(s,input.x*speed,input.y*speed);
    }
    if (p.entry>0) T.move(s,0,-125*dt);
    if (s.phase==='approach') {
      s.clock+=dt;
      s.scroll+=s.map.speed*dt*.45;
      const a=s.arrival;
      if (s.waveSeed==='usa_raider' && s.clock>=2 && a.sheltered===null) {
        const cover=D.cover(a);
        a.sheltered=T.distance(p,cover)+D.CORE<=cover.r+1e-7;
        if (a.sheltered) T.points(s,1000);
      }
      if (s.clock>=s.sector.intro) {
        const b=spawnBoss(s);
        b.age=1.15;
        locateUSA(b);
        s.arrival=null;
      }
      return;
    }
    flow(s,dt);
    if (s.phase==='approach' || s.phase==='flyby' || s.phase==='depart' || s.mode!=='playing') return;
    const frozen=s.suit.id==='gojo' && s.ultimateTime>0;
    const step=frozen ? 0 : dt;
    const groundStep=s.map.speed*step*(s.phase==='clear'?2:1);
    s.scroll+=groundStep;
    if (s.phase!=='clear') {
      enemies(s,step,groundStep);
      updateHazards(s,step);
      if (s.boss) bossMotion(s,frozen ? dt*.1 : dt);
      Skills.update(s,dt);
      if (s.wreck) G.fly(s,dt); else G.update(s,dt);
      incoming(s,step);
    }
    if (s.mode==='playing') T.drift(s,dt);
  }
  function advance(s,elapsed,input={x:0,y:0}) {
    if (s.mode!=='playing') return;
    s.lag+=elapsed;
    while (s.lag+1e-10>=stepTime && s.mode==='playing') {
      s.lag-=stepTime;
      update(s,stepTime,input);
    }
  }
  return {geometry,start,continueRun,advance,spawnBoss,locate,spawn,fire,salvo,launchHazard};
})(window.IronGame);
