'use strict';
/* 출격(선택 국가부터 7개국 순회) → 편대 및 국가별 실전 기습 무기 → 경보 → 중간보스/최종보스. */
window.IronGame.Campaign = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G, Abilities:Skills}) {
  const stepTime=1/120;
  const plan=[
    [0,'formation'], [1.5,'supply','P'], [2.1,'ground'], [3.4,'formation'],
    [5.1,'heavy','sub'], [6.4,'formation'], [6.9,'hazard',0], [7.8,'ground'], [9.6,'formation'],
    [10.5,'supply','reserve'], [12,'heavy','special'], [12.7,'ground'], [13.6,'formation'],
    [13.9,'hazard',1], [15.7,'formation']
  ];

  function stepOf(s) {
    return ((s.chapter-(s.startStage||0))%D.CHAPTERS.length+D.CHAPTERS.length)%D.CHAPTERS.length;
  }
  function wave(s) {
    s.phase='wave'; s.clock=0; s.next=0;
    s.boss=null; s.hazards=[];
    s.waveSeed=s.map.bosses[s.encounter];
    s.index=D.BOSSES[s.waveSeed].index;
    s.plan=plan.map(([at,kind,role],i)=>{
      const shift=kind!=='hazard' && i>1 && i<13 ? .75*Math.sin(i*2.4)*Math.sin(s.index*2) : 0;
      return {at:at+shift,kind,role,i};
    }).sort((a,b)=>a.at-b.at);
    s.groups=0;
    A.setBgmIntensity('normal');
  }
  function stage(s,chapterIndex) {
    s.chapter=(chapterIndex+D.CHAPTERS.length)%D.CHAPTERS.length;
    s.map=D.CHAPTERS[s.chapter];
    s.encounter=0;
    s.scale=D.STAGE_SCALES[stepOf(s)];
    s.stage={spawned:0,kills:0,misses:0,chain:0};
    s.scroll=0; s.mission=1.85; s.summary=null;
    s.shots=[]; s.items=[]; s.enemies=[]; s.bullets=[]; s.hazards=[];
    s.effects=[]; s.notice=null;
    s.speed=s.difficulty.speed*(1+Math.min(1.45,(s.loop-1)*.28));
    wave(s);
  }
  function start(save) {
    const id=save.selectedSuit;
    const startStage=Number.isInteger(save.selectedStage) ? save.selectedStage : 0;
    const s={
      mode:'playing',suit:D.SUITS[id],difficulty:D.DIFFICULTIES[save.difficulty],
      startStage,cutIns:save.cutIns,reduced:save.reducedEffects,opacity:save.opacity/100,
      player:{x:D.WIDTH/2,y:D.HEIGHT-118,dx:0,dy:-1,safe:1.5,entry:0,roll:0,cool:0,precision:false},
      time:0,lag:0,loop:1,cleared:0,victory:false,power:1,lives:3,bombs:2,
      score:0,counted:0,kills:0,misses:0,parts:0,grazes:0,hazardCount:0,
      medal:0,chain:0,gold:0,bestChain:0,boost:0,special:0,extendIndex:0,dropIndex:0,formations:0,
      bombsUsed:0,bombTime:0,cutin:0,ultimateShots:0,uses:0,slots:[null,null],skills:[],hazards:[],
      sub:null,rank:0,subTimer:0,fire:0,volley:0,defeated:[],settlements:0
    };
    stage(s,startStage);
    return s;
  }
  function nextLoop(s) {
    if (s.mode!=='result' || !s.victory) return false;
    s.mode='playing'; s.victory=false;
    s.loop++; s.player.safe=2;
    stage(s,s.startStage||0);
    return true;
  }
  function spawn(s,kind,x,y,extra) {
    const ground=['turret','train','gunboat'].includes(kind);
    const r={fighter:14,heavy:32,supply:22,turret:17,train:23,gunboat:22}[kind];
    const base={fighter:23,heavy:370,supply:82,turret:95,train:134,gunboat:120}[kind];
    const e={kind,x,y,r,hp:base*s.scale*s.difficulty.hp,ground,age:0,flash:0,stun:0,
      fire:kind==='fighter' ? 1.28 : 1.58, serial:s.stage.spawned,...extra};
    s.enemies.push(e);
    s.stage.spawned++;
    return e;
  }
  function launchHazard(s,volley) {
    const W=D.WIDTH, H=D.HEIGHT, p=s.player, kind=s.map.hazard;
    const add=(x0,y0,x1,y1,tag,color='#ff4760',extra)=>s.hazards.push({
      kind,tag,color,x0,y0,x1,y1,warn:.85,maxWarn:.85,life:.36,fired:false,volley,...extra
    });
    s.hazardCount++;
    A.playEnemyLockOn();
    T.notice(s,'⚠ '+s.map.hazardName,'#ff7c66');
    if (kind==='hyunmoo') {
      for (const sign of [-1,1]) {
        const x=T.clamp(p.x+sign*(volley?58:72),32,W-32);
        add(x,0,x,H,'HYUNMOO-V / HyCORE','#ff4d5e');
      }
    } else if (kind==='arrw') {
      const left=volley%2===0;
      add(left?18:W-18,70,left?W-18:18,H-170,'AGM-183 ARRW','#ff8538');
    } else if (kind==='railgun') {
      const sx=Math.round(W*(volley?.74:.26));
      const tx=T.clamp(p.x+(volley?-34:34),32,W-32);
      add(sx,0,tx,H,'ATLA RAILGUN','#4beeff');
    } else if (kind==='df17') {
      for (const [rx,ry] of [[.28,215],[.72,262]]) {
        const tx=Math.round(W*rx);
        add(tx,0,tx,ry,'DF-17 IMPACT','#ff5268',{reticle:true});
      }
    } else if (kind==='zircon') {
      add(16,132,W-16,426,'3M22 ZIRCON','#ff6e42');
      add(W-16,174,16,468,'3M22 ZIRCON','#ff6e42');
    } else if (kind==='taurus') {
      const y=volley?228:168, dir=volley?-1:1;
      add(dir>0?14:W-14,y,dir>0?W-14:14,y,'TAURUS / SCALP','#70d6ff');
    } else {
      add(28,26,Math.round(W*.68),H-82,'IRON BEAM 450','#ffbe42');
      add(W-28,26,Math.round(W*.32),H-82,'IRON BEAM 450','#ffbe42');
    }
  }
  function updateHazards(s,dt) {
    const step=stepOf(s);
    s.hazards=s.hazards.filter(h=>{
      if (!h.fired) {
        h.warn-=dt;
        if (h.warn>0) return true;
        h.fired=true;
        const angle=Math.atan2(h.y1-h.y0,h.x1-h.x0);
        const v=255+step*14;
        if (h.kind==='hyunmoo') {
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
    const W=D.WIDTH, step=stepOf(s);
    const corridor=Math.min(W-92,680);
    const flank=Math.round((W-corridor)/2);
    const step0=Math.min(82,Math.round(51*Math.max(1,Math.min(1.6,W/420))));
    const step3=Math.min(58,Math.round(35*Math.max(1,Math.min(1.6,W/420))));
    const seed=s.index+i+s.loop-1;
    if (kind==='formation') {
      const group=s.groups++, type=(group+s.index)%(step===0 ? 3 : 5);
      const side=(s.index+group)%2 ? -1 : 1;
      const formation={count:5,kills:0,prize:group%2?'gold':'P'};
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
    } else if (kind==='supply') {
      const cargo=role==='P' ? 'P' : (s.encounter===0?'B':['U','W','F'][seed%3]);
      spawn(s,kind,W/2,-35,{cargo,side:seed%2?1:-1});
    } else {
      const sub='MLE'[s.index%3];
      const cargo=role==='sub' || s.index%2===0 ? sub : 'UWF'[s.index%3];
      spawn(s,kind,W/2,-37,{cargo,side:seed%2?1:-1});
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
    const step=stepOf(s);
    for (const e of s.enemies) {
      e.flash=Math.max(0,e.flash-dt);
      if (e.ground) e.y+=groundStep;
      if (e.stun>0) { e.stun-=dt; continue; }
      e.age+=dt;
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
    const W=D.WIDTH, step=stepOf(s);
    s.clock=0; s.phase='boss'; s.hazards=[];
    const rawDef=D.BOSSES[s.waveSeed];
    const baseHp=(s.startStage||0)>0 ? D.STEP_HP[step][s.encounter||0] : rawDef.hp;
    const extend=rawDef.extend || ((s.startStage||0)>0 && s.encounter===1 && (step===2 || step===5));
    const def={...rawDef,hp:baseHp,extend};
    const boss=s.boss={def,x:W/2,y:-130,age:0,exposed:false,shed:0,timer:2,round:0};
    boss.parts=['left','right','engine','core'].map((part,index)=>{
      const max=baseHp*s.difficulty.hp*[.14,.14,.11,1][index];
      return {part,index,hp:max,max,r:[27,27,20,29][index],x:W/2,y:-130,flash:0,
        ports:index===2 ? [{},{}] : [{}]};
    });
    s.stage.spawned++;
    return boss;
  }
  function locate(b) {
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
    const [left,right,engine,core]=b.parts, step=stepOf(s);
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
    locate(b);
    if (b.timer<=0) salvo(s,b);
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
    const score=rate*100+stage.chain*1000+bonus;
    T.points(s,score);
    s.summary={rate,chain:stage.chain,bonus,score};
    s.settlements++;
    s.phase='clear'; s.clock=0;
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
      if (s.clock>=19) {
        s.phase='warning'; s.clock=0; s.hazards=[];
        A.setBgmIntensity('intense'); A.playWarning();
      }
    } else if (s.phase==='warning' && s.clock>=2.2) spawnBoss(s);
    else if (s.phase==='boss' && s.boss.dead) {
      s.phase='salvage'; s.clock=0; s.boss=null;
    } else if (s.phase==='salvage' && s.clock>=1.08 && s.bombTime<=0) {
      if (++s.encounter===s.map.bosses.length) settle(s);
      else wave(s);
    } else if (s.phase==='clear' && s.clock>=3.85) {
      if (stepOf(s)>=D.CHAPTERS.length-1) {
        s.cleared=s.loop; s.victory=true; s.mode='result';
      } else stage(s,(s.chapter+1)%D.CHAPTERS.length);
    }
  }
  function update(s,dt,input) {
    s.time+=dt;
    const p=s.player;
    for (const k of ['cool','safe','entry']) p[k]=Math.max(0,p[k]-dt);
    for (const k of ['mission','boost']) s[k]=Math.max(0,s[k]-dt);
    for (const fx of s.effects) fx.life-=dt;
    s.effects=s.effects.filter(f=>f.life>0);
    if (s.notice && (s.notice.life-=dt)<0) s.notice=null;
    p.precision=!!input.precision;
    const mag=Math.hypot(input.x,input.y);
    if (p.roll>0) {
      T.move(s,p.rollX*dt*518,p.rollY*dt*518);
      p.roll=Math.max(0,p.roll-dt);
    } else if (mag>0) {
      const speed=(input.precision ? 123 : 323)*dt/mag;
      T.move(s,input.x*speed,input.y*speed);
    }
    if (p.entry>0) T.move(s,0,-125*dt);
    flow(s,dt);
    if (s.mode!=='playing') return;
    const frozen=s.suit.id==='gojo' && s.bombTime>0;
    const step=frozen ? 0 : dt;
    const groundStep=s.map.speed*step*(s.phase==='clear'?2:1);
    s.scroll+=groundStep;
    if (s.phase!=='clear') {
      enemies(s,step,groundStep);
      updateHazards(s,step);
      if (s.boss) bossMotion(s,frozen ? dt*.1 : dt);
      Skills.update(s,dt);
      G.update(s,dt);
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
  return {start,advance,nextLoop,spawnBoss,locate,spawn,fire,salvo,launchHazard,stepOf};
})(window.IronGame);
