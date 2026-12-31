'use strict';
/* Only player-triggered techniques consume SP. Timers run on the simulation clock. */
window.IronGame.Abilities = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G, Roster}) {
  const ULT_COOLDOWN=11;
  function ready(s,index) {
    if((s.boss?.pursuit && !s.boss.pursuit.range) || s.review || s.strike || (s.boss?.trio && s.boss.age<1))return false;
    const skill=D.actions(s.suit)[index];
    if (!skill || s.boss?.turnCut || s.boss?.breakAway || T.returning(s) || T.charging(s) || s.hitStop?.terminal ||
        s.mode!=='playing' || !['wave','boss'].includes(s.phase) ||
        s.retreat || (s.phase==='wave' && s.clock>=s.waveLength) || s.wreck || s.boss?.dead || s.sp<skill.cost || s.ultimateTime) return false;
    if (skill.id==='ultimate' && s.cooldown>0)return false;
    if (skill.id==='mirror') return !s.skills.length && mirrorTargets(s).length>0;
    if (skill.id==='lance' && s.player.entry>0) return false;
    return !s.skills.some(c=>c.id===skill.id);
  }
  // Convert the shot time spent in a US light technique into its own hits.
  // Q only interrupts the continuous beam. W leaves auto-fire running.
  function lightBudget(s,seconds) {
    const multiplier=s.power===s.suit.maxPower?D.GUIDED:D.PWR[s.power-1];
    return s.suit.damage*multiplier*seconds/s.suit.interval;
  }
  function ultimate(s) {
    const span=Math.max(900,Math.hypot(D.WIDTH,D.HEIGHT));
    s.cooldown=ULT_COOLDOWN;
    s.ultimateTime=s.suit.id==='gojo' ? 4 : 3;
    s.player.safe=Math.max(s.player.safe,s.ultimateTime+.35);
    s.ultimateShots=0; s.ultimateTick=0;
    s.ray=null;
    if (s.suit.id==='kizaru' && s.map.code==='USA') {
      s.lightLock={x:s.player.x,y:s.player.y};
      T.lightCancel(s);
    } else T.clear(s);
    T.effect(s,'wave',s.player.x,s.player.y,s.suit.color,span*.92,.62);
    if (s.suit.id==='kizaru') {
      s.shots=s.shots.filter(shot=>shot.kind!=='ray');
      G.area(s,s.player,span,1800);
      // Account for the two aimed rounds and the spread of each five-shot salvo.
      s.starDamage=s.map.code==='USA'?49+Math.round(lightBudget(s,3)/203):100;
    }
    else {
      s.ultimateTick=1.82;
      // A domain covers the battlefield, including submerged and cloaked targets.
      // Pull them back into view so the 3 s of immobility is a real opening.
      for (const unit of s.enemies) { unit.cloak=null;unit.lock=null; }
      if (s.boss) {
        s.boss.cloak=s.boss.ambush=null;
        s.boss.launches=[];
      }
    }
    A.power();
    A[s.suit.id==='gojo' ? 'playDomainExpansion' : 'playKizaruWarp']();
    return true;
  }

  // One clock drives the two rotating lights and their actual muzzle positions.
  // The pilot can still move, even when the light is fixed to the lower field.
  const ramp=t=>{ const u=T.clamp(t,0,1); return u*u*(3-2*u); };
  function lightPose(s,t=3-s.ultimateTime) {
    const turn=2*Math.PI*ramp((t-.04)/.92);
    const recover=ramp((t-2.62)/.38);
    const approach=ramp(t/.96)*(1-recover);
    const dock=ramp(t/.2)*(1-recover);
    const cross=Math.sin(turn/2)**12;
    const x=s.player.x+(D.WIDTH*.5-s.player.x)*dock;
    const y=s.player.y+(D.HEIGHT*(.88-.085*approach)-s.player.y)*dock;
    const scale=1+3.4*approach;
    const radius=scale*15;
    const lights=[-1,1].map(side=>{
      const z=Math.sin(turn)*side;
      const perspective=1/(1-z*.32);
      return {
        x:x+side*Math.cos(turn)*radius*perspective*(1-.6*cross),
        y:y+radius*(z*.72*perspective-.47),
        size:scale*perspective
      };
    });
    return {t,x,y,turn,scale,lights,recover,cross};
  }
  // Each rectangle contains only the floating pilot, including his trailing coat.
  // Use the same finger anchors and recoil transform for graphics and projectiles.
  const crossed=[627,588,627,666,838,648,1019,647];
  const frames=[
    [0,0,0,627,590], [.2,627,0,627,590],
    [.39,0,590,627,664,453,640,453,640],
    [.67,...crossed], [.85,...crossed], [1.04,768,0,768,1024,1060,10,1240,10]
  ];
  function cinema(s,t=3-s.ultimateTime) {
    let i=0;
    while (i<5 && t>=frames[i+1][0]) i++;
    const [at,sx,sy,sw,sh,lx,ly,rx,ry]=frames[i];
    const recovery=ramp((t-2.62)/.38);
    const dock=ramp(t/.36)*(1-recovery);
    const pulse=i===5?Math.exp(-((t-at)%.155)*20):0;
    const peak=Math.min(D.WIDTH*.83,D.HEIGHT*.46,395);
    const growth=s.reduced?1:ramp(t/.97);
    const height=(D.PILOT_SIZE+(peak-D.PILOT_SIZE)*growth)*(1-recovery)+recovery*D.PILOT_SIZE;
    const k=height/sh*(s.reduced?1:1-.024*pulse);
    const hover=s.reduced?0:Math.sin(6*t)*7;
    const x=s.player.x+(D.WIDTH/2-s.player.x)*dock-sw*k/2;
    const base=s.player.y+D.PILOT_SIZE/2;
    const y=base+(D.HEIGHT*.953+hover-base)*dock-sh*k;
    const flipped=D.reversed(s);
    const lights=lx?[{x:x+(lx-sx)*k,y:y+(ly-sy)*k},{x:x+(rx-sx)*k,y:y+(ry-sy)*k}]:[];
    if (flipped) for (const light of lights) light.x=2*x+sw*k-light.x;
    return {i,t,at,sx,sy,sw,sh,x,y,k,lights,recovery,flipped,sheet:i===5?'sunburst':'yasakani'};
  }
  function barrage(s) {
    const t=3-s.ultimateTime;
    // 50 salvos of five. Use the elapsed time rather than a frame counter.
    while (s.ultimateShots<250 && t>=1.04+s.ultimateShots/5*.031) {
      const wave=s.ultimateShots/5;
      const {lights}=(s.cutIns?cinema:lightPose)(s,1.04+wave*.031);
      const targets=T.live(s).flatMap(e=>e.ports || [e]).filter(p=>p.y<lights[0].y-32);
      if (wave===0 || wave===49) {
        T.effect(s,'wave',D.WIDTH/2,lights[0].y,'#fff5a4',210,.35);
        A.lightSound('salvo');
      } else if (wave%5===0) A.lightSound('salvo');
      for (let i=0;i<5;i++) {
        const p=lights[s.ultimateShots%2];
        const target=targets.length && i%2 ? targets[(wave+(i-1)/2)%targets.length] : null;
        const tx=target ? target.x : D.WIDTH*(.5+(i-2)*.21+.14*Math.sin(wave*.51+i));
        const ty=target ? target.y : 0;
        const speed=(1050+((i+wave)%5)*65)/Math.hypot(tx-p.x,ty-p.y);
        G.shot(s,'star',p.x,p.y,(tx-p.x)*speed,(ty-p.y)*speed,'#ffd13b',s.starDamage,5);
        s.ultimateShots++;
      }
    }
    if (!s.ultimateTime) {
      if (s.lightLock) {
        s.lightLock=null;
        T.lightCancel(s,85);
      } else T.clear(s);
    }
  }

  // Domain timing is shared by the hand sign, damage pulses and the screen-space iris.
  function domainPose(s) {
    const t=4-s.ultimateTime, out=ramp((t-3.66)/.34);
    const zoom=ramp(t/.65)*(1-out);
    const height=D.PILOT_SIZE+zoom*(Math.min(D.WIDTH*1.46,D.HEIGHT*.88)-D.PILOT_SIZE);
    const x=s.player.x+(D.WIDTH*(.5+.156*ramp((t-1.31)/.64))-s.player.x)*zoom;
    const y=s.player.y+(D.HEIGHT*(.41+.13*ramp((t-1.38)/.58))-s.player.y)*zoom;
    return {t,frame:t<.45?0:t<1.21?1:2,x,y,height:height*(1-.58*ramp((t-1.38)/.58)*(1-out)),out};
  }
  function technique(s,c) {
    if (c.id==='repel') {
      if (!c.released && c.elapsed>=.16) {
        c.released=true;
        G.shot(s,'repel',s.player.x,s.player.y-30,0,-720,'#ff153e',1190,32,{pierce:true});
        A.playGojoRed();
      }
    } else if (c.id==='vortex') {
      // Start pulling during the charge so lighter units move before the first hit.
      const dt=c.elapsed-c.previous;
      // Pull the units themselves. Heavy machinery moves less and bosses keep their mounts.
      for (const e of s.enemies) {
        if (e.dead || e.cloak || e.y<0 || T.distance(e,c)>c.radius) continue;
        const u=1-Math.exp(-dt*(e.ground?3:6));
        e.x+=(c.x-e.x)*u;
        e.y+=(c.y-e.y)*u;
        e.stun=Math.max(e.stun,.075);
      }
      while (c.pulses<12 && c.elapsed>=.23+c.pulses*.2) {
        G.area(s,c,c.radius,175);
        if (c.pulses%4===0) A.playGojoBlue();
        c.pulses++;
      }
    } else if (!c.released && c.elapsed+1e-9>=D.PURPLE_CHARGE) {
      c.released=true;
      // Commit the channel and let the pilot move again on the release frame.
      G.purple(s,c);
      T.effect(s,'wave',c.x,c.y,'#cb99ff',94,.34);
      A.playHollowPurple();A.signature('purple');
    }
  }
  function domain(s,dt) {
    s.ultimateTick-=dt;
    while (s.ultimateTick<=0 && s.ultimateShots<6) {
      const first=s.ultimateShots===0;
      for (const unit of T.live(s)) T.strike(s,unit,first?3200:960);
      s.ultimateShots++;
      s.ultimateTick+=.365;
      T.effect(s,'wave',D.WIDTH*.5,D.HEIGHT*.41,'#a1e9ff',D.HEIGHT*.68,.6);
      if (first) { A.signature('domain');T.clear(s); }
    }
    if (!s.ultimateTime) {
      T.clear(s);
      s.stasis=D.VOID_STUN;
      T.effect(s,'wave',D.WIDTH/2,D.HEIGHT*.4,'#e3feff',D.HEIGHT,.54);
    }
  }
  function use(s,index) {
    if (!ready(s,index)) return false;
    const {id,cost,color,label}=D.actions(s.suit)[index];
    s.sp-=cost;
    s.uses++;
    T.notice(s,label,color);
    if (s.suit.tech) return Roster.cast(s,index);
    if (id==='ultimate') return ultimate(s);
    if (id==='mirror') return mirrorCast(s);
    const support=id==='support';
    if (s.suit.id==='kizaru') {
      const duration=support?1.03:1.08;
      const c={id,duration,remaining:duration,elapsed:0};
      if (id==='strike' && s.reflected) {
        c.reflected=true;s.reflected=false;
      }
      if (support) { c.hit=new Set(); c.angle=0; c.origin=fingertip(s,c); }
      s.skills.push(c);
      A.lightSound(support?'draw':'charge');
    } else {
      const duration=id==='repel'?.68:id==='vortex'?2.72:D.PURPLE_CHARGE+.61;
      if (id==='lance') A.signature('domain');
      const y=T.clamp(s.player.y-236,65,D.HEIGHT*.58);
      s.skills.push({id,remaining:duration,duration,elapsed:0,previous:0,pulses:0,
        x:s.player.x,y:id==='vortex'?y:s.player.y-20,
        radius:Math.min(D.WIDTH*.47,206),width:Math.min(D.WIDTH*.29,132)});
    }
    return true;
  }

  // The glowing fingertip and the actual ray share their anchor. Lock on release.
  function fingertip(s,c) {
    const side=D.reversed(s)?-1:1;
    if (c.id==='strike') {
      const k=fingerScale(s,c), t=c.elapsed;
      const frame=t<.104?0:t<.27?1:t<.53?2:3;
      const [dx,dy]=[[119,-119],[78,-164],[79,-161],[94,-129]][frame];
      return {x:T.clamp(s.player.x+side*dx*k,5,D.WIDTH-5),y:Math.max(5,s.player.y+dy*k),frame,k,dx,dy};
    }
    return c.origin || {x:T.clamp(s.player.x+side*13,3,D.WIDTH-3),y:Math.max(4,s.player.y-29)};
  }
  function fingerScale(s,c) {
    return (D.PILOT_SIZE+10+(s.reduced?0:30*ramp(c.elapsed/.23)*(1-ramp((c.elapsed-.52)/.29))))/362;
  }
  function laser(s,c) {
    if (!c.origin && c.elapsed>=.27) {
      c.origin=fingertip(s,c);
      const {x,y}=c.origin;
      const front=T.live(s).flatMap(e=>e.ports || [e]).filter(p=>p.y<y-8 && Math.abs(x-p.x)<(y-p.y)*.62);
      const aim=front.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x) || b.y-a.y)[0];
      c.impact=aim ? {x:aim.x,y:aim.y} : {x,y:Math.max(0,y-355)};
      c.radius=Math.min(202,D.WIDTH*.39);
      // Only the selected point inherits the five suppressed ticks, once per cast.
      const bonus=s.map.code==='USA' && s.power===s.suit.maxPower ? 5*s.suit.damage*D.GUIDED : 0;
      c.contact=G.beam(s,c.origin,c.impact,'#ffce32',12,c.reflected?660:440,0,bonus);
      A.lightSound('fire');
    }
    if (c.elapsed>=.34 && !c.blast) {
      c.blast=true;
      if (G.area(s,c.impact,c.radius,c.reflected?1650:1100,.2) || c.contact) A.lightSound('scorch');
      else A.playExplosion(false);
    }
  }
  const bladeAngle=t=>Math.PI*ramp((t-.18)/.46);
  // The edge and its last 120 ms of light share one angular span with
  // Light.sword. Only red pellets are cut. Armed mines, missiles, beams
  // and their fuses remain live. A cut never awards graze or an item.
  function cutFire(s,c,previous) {
    if (!s.bullets.length) return;
    const {x,y}=c.origin;
    const low=Math.min(previous,c.angle-c.trail);
    let cuts=0;
    s.bullets=s.bullets.filter(b=>{
      if (!T.cuttable(b) || b.y>y+b.r ||
          b.x<0 || b.x>D.WIDTH || b.y<0) return true;
      const dx=b.x-x, dy=Math.max(0,y-b.y);
      const a=Math.atan2(dy,dx), slack=Math.atan2(b.r+3,Math.hypot(dx,dy));
      if (a+slack<low || a-slack>c.angle) return true;
      if (cuts++<(s.reduced?3:12)) T.effect(s,'shear',b.x,b.y,'#fff287',14,.21,{angle:-a});
      return false;
    });
    // The blade has to meet a live round. A single sweep cannot re-arm
    // itself if Q consumes its first catch before the trailing edge fades.
    if(cuts && !c.caughtLight) {
      c.caughtLight=true;
      if(!s.reflected) {
        s.reflected=true;
        T.effect(s,'wave',x,y,'#91fff8',41,.33);
        T.notice(s,'Q  OVERCHARGED','#76fffc');
      }
    }
    if (cuts && (!c.lastCut || c.elapsed-c.lastCut>.086)) {
      c.lastCut=c.elapsed;
      A.lightSound('parry');
    }
  }
  // Sweep from the right horizon to the left. Each enemy or part can be cut once.
  function sword(s,c) {
    const us=s.map.code==='USA';
    if (us) c.origin=fingertip(s,{});
    if (c.elapsed<.18) return;
    if (!c.angle) A.lightSound('cut');
    const prev=c.angle;
    c.angle=bladeAngle(c.elapsed);
    if (us) {
      c.trail=c.angle-bladeAngle(c.elapsed-.12);
      if (prev<Math.PI || c.trail>0) cutFire(s,c,prev);
    }
    if (prev>=Math.PI) return;
    const {x,y}=c.origin;
    for (const t of T.live(s)) {
      if (c.hit.has(t)) continue;
      const port=(t.ports || [t]).find(p=>{
        if (p.x<0 || p.x>D.WIDTH || p.y<0 || p.y>D.HEIGHT) return false;
        const a=Math.atan2(Math.max(0,y-p.y),p.x-x);
        return a>=prev && a<=c.angle;
      });
      if (!port) continue;
      c.hit.add(t);
      A.lightSound('cleave');
      if (t.part) {
        const usa=s.map.code==='USA';
        T.strike(s,t,t.part==='core'||t.part==='ace'?(usa?3900:2300):(usa?2020:680),port);
      }
      else T.hit(s,t,t.hp);
      T.effect(s,'cut',port.x,port.y,'#ffe76e',42,.29);
    }
  }
  // A hull and its mounts are one opponent. Other weapons still target mounts.
  function mirrorTargets(s) {
    return T.live(s).filter(o=>(!o.part || o.part==='core' || o.part==='ace') &&
      o.x>=0 && o.x<=D.WIDTH && o.y<=D.HEIGHT);
  }
  const wind=.1, flight=.96, home=.3;
  function mirrorCast(s) {
    const origin={x:s.player.x,y:s.player.y}, duration=wind+flight+home;
    // Fit a full pass over a large formation into the same invulnerability window.
    const initial=new Set(mirrorTargets(s));
    const limit=Math.max(D.MIRROR_HITS,initial.size);
    const damage=s.map.code==='USA'?1650+Math.ceil(lightBudget(s,duration)/limit):D.MIRROR_DAMAGE;
    const c=s.mirror={id:'mirror',origin,duration,damage,remaining:duration,elapsed:0,hits:0,limit,initial,
      visited:new Set(),wind,home,trail:[{...origin,at:wind}],...origin};
    s.ray=null;
    s.skills.push(c);
    A.lightSound('mirror',origin.x/D.WIDTH);
    return true;
  }
  function rebound(o,index,at) {
    // Cross the hull from alternating flanks. Bias away from the nearest edge.
    const [dx,dy]=[[.91,-.66],[-1,.33],[.68,.95],[-.58,-.95],[1,.12]][index%5];
    const reach=Math.min(D.WIDTH*.39,o.part?166:120);
    const x=T.clamp(o.x,reach+26,D.WIDTH-reach-26);
    const y=T.clamp(o.y,reach+26,D.HEIGHT-reach-26);
    return {x:x+dx*reach,y:y+dy*reach,at,turn:true};
  }
  function reflect(s,c) {
    const step=flight/c.limit;
    while (!c.back) {
      const live=c.hits<c.limit?mirrorTargets(s):[];
      if (!live.length) {
        const last=c.trail.at(-1);
        c.back=last.hit && last.at>c.previous ? last : {x:c.x,y:c.y,at:c.elapsed};
        c.via=c.target=null;
        A.lightSound('recall',c.back.x/D.WIDTH);
        break;
      }
      const at=wind+step*(c.hits+1);
      if (!live.includes(c.target)) {
        // Keep moving from the current position if a target cloaks mid-dash.
        if (c.target) c.trail.push({x:c.x,y:c.y,at:Math.max(wind,c.previous)});
        const from=c.trail.at(-1);
        const choices=live.length>1?live.filter(o=>o!==c.last):live;
        if (choices.every(o=>c.visited.has(o))) c.visited.clear();
        const fresh=choices.filter(o=>!c.visited.has(o));
        const pending=fresh.filter(o=>c.initial.has(o));
        c.target=(pending.length?pending:fresh).reduce((a,b)=>T.distance(from,b)<T.distance(from,a)?b:a);
        c.via=c.target===c.last ? rebound(c.target,c.hits-1,from.at+(at-from.at)*.48) : null;
        // Lock the reflection plane before the first outbound frame. The
        // target can keep moving without swivelling the fading glass.
        if (from.hit && !c.via) {
          const incoming=Math.atan2(from.vy,from.vx);
          const outgoing=Math.atan2(c.target.y-from.y,c.target.x-from.x);
          from.normal=(incoming+outgoing+Math.PI)/2;
        }
      }
      if (c.via && c.elapsed>=c.via.at) {
        A.lightSound('facet',c.via.x/D.WIDTH);
        c.trail.push(c.via);
        c.via=null;
      }
      const from=c.trail.at(-1), target=c.target;
      if (c.elapsed+1e-9<at) {
        const to=c.via || target;
        const u=ramp((c.elapsed-from.at)/((c.via?.at??at)-from.at));
        c.x=from.x+(to.x-from.x)*u;
        c.y=from.y+(to.y-from.y)*u;
        return;
      }
      const hit={x:target.x,y:target.y,at,hit:true,vx:target.x-from.x,vy:target.y-from.y};
      c.trail.push(hit);
      c.initial.delete(target);
      c.visited.add(target);
      c.hits++;
      c.last=target;c.target=null;
      T.strike(s,target,c.damage,target.ports?.[0],hit);
      // Refract from the contact into the closest surviving fitting. The
      // mirror would otherwise forfeit the part breaks earned by auto-fire.
      if (s.map.code==='USA' && target.part && !s.boss.trio && !s.boss.dead) {
        let pick=null,best=Infinity;
        for (const part of s.boss.parts) if (!part.dead && part!==target) {
          for (const port of part.ports) {
            const dist=T.distance(hit,port);
            if (dist<best) { pick={part,port};best=dist; }
          }
        }
        if (pick) {
          const {part,port}=pick;
          T.effect(s,'beam',hit.x,hit.y,'#ffcf51',4,.105,{end:{x:port.x,y:port.y}});
          T.strike(s,part,Math.round(c.damage*.52),port);
        }
      }
      // Keep a contact on the path even if its victim dies immediately.
      hit.finisher=c.hits===c.limit || !mirrorTargets(s).length;
      A.lightSound(hit.finisher?'mirrorBreak':'reflect',hit.x/D.WIDTH);
    }
    const t=ramp((c.elapsed-c.back.at)/home);
    c.x=c.back.x+(c.origin.x-c.back.x)*t;
    c.y=c.back.y+(c.origin.y-c.back.y)*t;
    if (t>=1 || c.remaining<1e-9) {
      c.x=c.origin.x;c.y=c.origin.y;
      c.remaining=0;s.mirror=null;
      T.effect(s,'wave',c.origin.x,c.origin.y,'#ffea72',42,.19);
      A.lightSound('reform',c.origin.x/D.WIDTH);
    }
  }
  function update(s,dt) {
    if (s.ultimateTime>0) {
      s.ultimateTime=s.ultimateTime<=dt+1e-9?0:s.ultimateTime-dt;
      if (s.suit.tech) Roster.finale(s);
      else if (s.suit.id==='kizaru') barrage(s);
      else domain(s,dt);
    }
    s.skills=s.skills.filter(c=>{
      c.previous=c.elapsed;
      c.remaining-=dt;
      c.elapsed=c.duration-c.remaining;
      if (s.suit.tech) Roster.skill(s,c);
      else if (s.suit.id==='gojo') technique(s,c);
      else if (c.id==='mirror') reflect(s,c);
      else if (c.id==='strike') laser(s,c);
      else sword(s,c);
      return c.remaining>0;
    });
  }
  return {ULT_COOLDOWN,ready,use,update,domainPose,lightPose,fingertip,fingerScale,cinema};
})(window.IronGame);
