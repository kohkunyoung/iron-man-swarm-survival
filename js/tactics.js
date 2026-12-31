'use strict';
/* 공통 판정. 상태를 인수로 받아 브라우저와 규칙 테스트에서 같은 코드를 실행한다. */
window.IronGame.Tactics = (function ({Data:D, Audio:A, Score}) {
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
  function charging(s) { return s.skills.some(c=>c.id==='mirror' || c.id==='lance' && !c.released); }
  function returning(s) { return !!s.hitStop?.fall || s.player.descent>0; }
  // A hidden pilot leaves a last visual fix, never a live homing target.
  // Skill anchors use battlefield coordinates, including a reversed duel.
  function lost(s) {
    return s.map.code==='USA' && s.suit.id==='kizaru' && (s.player.lastSeen || s.lightLock || s.mirror?.origin);
  }
  function sight(s) { return lost(s) || s.player; }
  function lightCancel(s,radius=Infinity) {
    s.bullets=s.bullets.filter(o=>!cuttable(o) || distance(o,s.player)>radius);
  }
  function cuttable(o) { return o.kind!=='rocket' && o.kind!=='mine' && !o.spent; }
  // Look back far enough to distinguish a quick flick from 120 Hz touch jitter.
  function turnTrail(s,p,dx,dy) {
    const length=Math.hypot(dx,dy);
    if (!length || s.reduced || s.map.code!=='USA' || s.suit.id!=='kizaru' ||
        p.entry || s.ultimateTime || !['wave','boss'].includes(s.phase)) return;
    const prev=p.motion;
    const ux=dx/length,uy=dy/length;
    const recent=prev && s.time-prev.at<.105;
    const dot=recent?ux*prev.x+uy*prev.y:1;
    const fast=recent && prev.run>=12 && (dot<-.25 || dot<.35 && length>=6);
    if ((fast || length>41) && s.time>=(p.nextTrail||0)) {
      p.nextTrail=s.time+.18;
      const reach=fast?Math.min(prev.run,53):Math.min(64,length);
      effect(s,'scatter',p.x,p.y,'#ffcf53',reach,.265,
        {dx:fast?-prev.x:ux,dy:fast?-prev.y:uy});
    }
    p.motion={x:ux,y:uy,run:Math.min(65,length+(dot>.68 && recent?prev.run:0)),at:s.time};
  }
  function move(s, dx, dy) {
    const p = s.player;
    if (s.mode !== 'playing' || s.strike || s.boss?.turnCut || s.falling?.rear || returning(s) || charging(s) || s.hitStop?.terminal || s.phase==='flyby' || s.wreck?.age<.10) return;
    const pursuit=s.boss?.pursuit?.phase;
    if(pursuit && pursuit!=='evade' && pursuit!=='chase')return;
    const x=clamp(p.x+dx,12,D.WIDTH-12);
    const y=clamp(p.y+(D.reversed(s)?-dy:dy),24,pursuit==='evade'?D.HEIGHT*.58:D.HEIGHT-23);
    turnTrail(s,p,x-p.x,y-p.y);
    p.x=x;p.y=y;
  }

  function effect(s, kind, x, y, color, size = 24, duration = .32, props) {
    if (s.effects.length >= 160) s.effects.shift();
    s.effects.push({kind, x, y, color, size, duration, life:duration, ...props});
  }
  function label(s, text, x, y, color = '#ffe568') {
    effect(s, 'label', clamp(x, 72, D.WIDTH-72), Math.max(36, y), color, 12, .83, {text});
  }
  function notice(s, text, color = '#ffe568') {
    s.notice = {text, color, life:1.18};
  }
  function clear(s, center, range) {
    const before = s.bullets.length;
    if (!center && s.hazards) {
      s.hazards = [];
      if (s.boss?.cloak) s.boss.cloak.cancelled=true;
      if (s.boss?.ambush) s.boss.ambush.cancelled=true;
      if (s.boss?.queue) {s.boss.queue=[];s.boss.response=null;}
      if (s.boss?.def.railgun) s.boss.railCycle=null;
      if (s.boss?.tempo) {
        s.boss.chin=null;
        for (const part of s.boss.parts) {part.sweep=null;part.track=null;}
      }
      if (s.boss?.rage) {s.boss.rage=null;s.boss.launches=[];}
    }
    s.bullets = center ? s.bullets.filter(b => distance(b, center)>range) : [];
    return before - s.bullets.length;
  }
  function drop(s, id, x, y) {
    if (!Object.hasOwn(D.ITEMS,id)) return null;
    const n = s.dropIndex++;
    const item = {id, x:clamp(x,18,D.WIDTH-18), y:clamp(y,20,D.HEIGHT-20), age:0, life:10.5,
      vx:(n%2 ? -1 : 1)*(39+n%4*6), vy:86+n%3*12};
    s.items.push(item);
    return item;
  }

  function reward(s,id,x,y) {
    if(!id || s.phase!=='wave' || s.nextDrop[id]>s.clock)return;
    // Power advances no more than once per wave. The marked transport
    // always gets a shot at supplying a player who didn't clear a formation.
    if(id==='P' && s.issuedPower)id='SP';
    if(s.nextDrop[id]>s.clock)return;
    if(id==='P')s.issuedPower=true;
    s.nextDrop[id]=s.clock+(id==='P'?1:6.5)+2*s.rank;
    drop(s,id,x,y);
  }
  // Only incoming craft get this wave's plating. P always benefits the
  // pilot, even when collected mid-volley against a damaged formation.
  const armor={fighter:940,heavy:3010,turret:1380,train:2210,gunboat:1840};
  function reinforce(s,e) {
    const max=e.orbital?window.IronGame.Orbital.fleet[e.orbital].armor:armor[e.kind];
    if(!max || e.dead || e.armored || !(e.initialHP>0))return;
    const u=s.loop>1?1:clamp((s.round-1)/9,0,1);
    const curve=u*u*(3-2*u);
    e.hp=Math.max(e.hp,max*s.difficulty.hp*curve);
    e.armored=true;
  }
  function pickup(s, item) {
    const {id,x,y}=item;
    if (!Object.hasOwn(D.ITEMS,id)) return false;
    Score.add(s,id==='P' && s.power===s.suit.maxPower?2500:id==='SP' && s.sp===D.SP_CAP?1000:200);
    const def=D.ITEMS[id];
    let message;
    const previous=s.sp;
    if (id==='SP') {
      s.sp=Math.min(D.SP_CAP,s.sp+def.amount);
      message='';
    } else if (s.power>=s.suit.maxPower) {
      message='';
    } else {
      s.power++;
      message=s.power===s.suit.maxPower ? (s.suit.id==='kizaru'?'HOMING LASER!':'HOMING!') : 'POWER UP  ×'+s.power;
      if (s.power===s.suit.maxPower) {
        if (s.suit.id==='kizaru') s.shots=s.shots.filter(b=>b.kind!=='ray');
        A.playEvolution();
      }
    }
    if (message) label(s,message,x,y-18,def.color);
    effect(s,'wave',x,y,def.color,54);
    const cost=D.actions(s.suit).at(-1).cost;
    A.playPickup(s.suit.id==='kizaru' && s.map.code==='USA' && previous<cost && s.sp>=cost);
    return true;
  }
  function drift(s, dt) {
    const W = D.WIDTH, H = D.HEIGHT;
    const old = s.items;
    s.items = [];
    for (const item of old) {
      item.life -= dt; item.age += dt;
      item.x += item.vx*dt; item.y += item.vy*dt;
      if (item.x < 16 || item.x > W-16) {
        item.vx *= -1;
        item.x = clamp(item.x,16,W-16);
      }
      if (item.y>H-17 || item.y<18) {
        item.vy *= -1;
        item.y = clamp(item.y,18,H-17);
      }
      if (item.life>0 && (returning(s) || s.mirror || distance(s.player,item)>23 || !pickup(s,item))) s.items.push(item);
    }
  }

  function graze(s, bullet) {
    if (bullet.grazed) return;
    bullet.grazed = true;
    s.grazes++;
    Score.graze(s);

    if (s.suit.id==='kizaru' && s.map.code==='USA') {
      const count=s.chain && s.time<s.chain.until?s.chain.count+1:1;
      s.chain={count,until:s.time+1.15};
      s.bestChain=Math.max(s.bestChain,count);
      if (!s.reduced) {
        const angle=Math.atan2(bullet.y-s.player.y,bullet.x-s.player.x);
        effect(s,'skim',s.player.x,s.player.y,'#80faff',23,.23,{angle});
      }
      A.graze(count);
      return;
    }
    label(s,'GRAZE',s.player.x,s.player.y-22,'#71faff');
    effect(s,'spark',bullet.x,bullet.y,'#aaffff',19,.21);
    A.graze();
  }

  function revive(s) {
    const p=s.player;
    s.sp=Math.min(D.SP_CAP,s.sp+D.REVIVE_SP);
    Object.assign(p,{x:D.WIDTH/2,y:D.HEIGHT-118,entry:0,safe:D.SHIELD_TIME,descent:D.RETURN_TIME,shield:0});
  }
  function damagePlayer(s) {
    if(s.review)return;
    const p = s.player;
    if (s.strike || !['wave','boss'].includes(s.phase) || s.boss?.dead || s.boss?.turnCut || s.mirror || returning(s) || s.stasis>0 || s.hitStop?.terminal || s.mode !== 'playing' || p.safe>0) return;
    s.lives=Math.max(0,s.lives-1);
    Score.reset(s);
    s.skills=s.skills.filter(c=>!s.suit.tech && (c.id!=='lance' || c.released));
    A.playPlayerHit();
    A.fall(s.suit.id,!s.lives,s.pace);
    const fall=s.suit.id==='kizaru';
    if (fall) {
      s.skills=[];
      if (s.map.code==='USA') p.lastSeen={x:p.x,y:p.y};
    }
    s.hitStop={fall,x:p.x,y:p.y,life:.84,terminal:!s.lives,side:p.x>D.WIDTH/2?-1:1};
    effect(s,'burst',p.x,p.y,'#ff6b28',68,.47);
    clear(s,p,186);
    s.ray=null;
    s.power = Math.max(1, s.power-1);
    s.reflected=false;
    s.stage.misses++; s.misses++;
    if(s.waveDrill)s.waveHits.push(s.elapsed);
    if (s.chain) s.chain=null;
    if (!s.lives) { s.victory=false; return; }
    if (fall) {
      p.safe=D.SHIELD_TIME;
      s.notice=null;
    } else {
      s.sp=Math.min(D.SP_CAP,s.sp+D.REVIVE_SP);
      Object.assign(p,{x:D.WIDTH/2,y:D.HEIGHT-52,safe:2.45,entry:.48});
      notice(s,'RE-ENTRY  ·  80 SP','#6affea');
    }
  }
  function live(s) {
    const b=s.boss;
    const active=b && (!b.pursuit || b.pursuit.range) && !b.dead && !b.cloak && !b.turnCut && b.age>=1;
    const targets=active?s.enemies.concat(b.parts):s.enemies;
    return targets.filter(e => !e.dead && !e.breakOff && !e.rail && !e.cloak && e.y>0 && window.IronGame.Radar.canHit(s,e) &&
      (!e.lateral || (e.x>=8 && e.x<=D.WIDTH-8)));
  }

  // Attribute damage after the armor gate and clamp overkill. A single
  // floating number groups simultaneous rays and area hits on each boss.
  function impact(s,t,damage,where,critical) {
    const boss=t.part==='ace'?t:s.boss;
    if (damage<=0) return;
    const {x,y}=where;
    const fresh=boss.hit;
    if (!fresh || fresh.life<=.38 || !s.effects.includes(fresh)) {
      // A new volley takes over the previous readout. Keep the side stable
      // through a spread, including the centerline where beams cross.
      const side=x<D.WIDTH*.34 ? 1 : x>D.WIDTH*.66 ? -1 : fresh?.side || (x>D.WIDTH*.5?-1:1);
      if (fresh) fresh.life=0;
      effect(s,'damage',x,y,'#ffdc87',18,.68,{amount:damage,hits:1,critical,side});
      boss.hit=s.effects[s.effects.length-1];
      A.impact(boss.def,t.index!==3);
    } else {
      fresh.amount+=damage;
      fresh.hits++;
      fresh.critical ||= critical;
      // A group stays anchored to the first hit. Sparks still track every port.
    }
    if (!boss.contact || boss.contact.life<.12 || distance(boss.contact,where)>22) {
      effect(s,'contact',x,y,'#fff7cb',t.index===3?20:15,.18,{seed:s.time});
      boss.contact=s.effects[s.effects.length-1];
    }
    boss.impactX=x-boss.x;boss.impactY=y-boss.y;
  }
  function detonate(s,t) {
    if (t.orbital || t.part && s.boss.def.orbital) {
      effect(s,'fragments',t.x,t.y,'#b7efff',(t.r||22)*3.4,.68);
      return;
    }
    const heavy=t.kind==='heavy' || t.kind==='train' || !!t.part;
    const sea=t.hull?D.medium(D.HULLS[t.hull])==='sea':
      t.part?s.boss.def.medium==='sea':t.kind==='gunboat' || t.model==='burke';
    const r=t.part?27:t.r;
    effect(s,'detonation',t.x,t.y,'#ff9036',Math.max(54,r*(heavy?4.25:4.9)),
      s.reduced?.29:heavy?.84:.57,{heavy,sea,ground:t.ground,seed:t.x*3+t.y});
  }
  // Isolate combat rolls from route/formation randomness. Scripted collapse,
  // equipment break damage and executions call hit() directly and never roll.
  function strike(s,t,damage,port,point) {
    if(t && !window.IronGame.Radar.canHit(s,t))return;
    if(t?.part && s.boss?.pursuit && !s.boss.pursuit.range)return;
    if (damage<=0 || !t || t.civilian || t.dead || t.cloak || (t.part && (s.boss?.dead || s.boss?.turnCut || s.boss?.cloak))) return;
    s.critSeed=(Math.imul(s.critSeed,1664525)+1013904223)>>>0;
    const focus=s.suit.id==='shanks' && s.skills.some(c=>c.id==='haki' && c.elapsed>=.24);
    const critical=s.critSeed<(focus?.36:D.CRIT_CHANCE)*4294967296;
    if(t.part==='core' && s.boss?.def.railgun){
      const b=s.boss;
      if(b.ventUntil>b.elapsed)damage*=1.4;
      else if(b.deployment)damage*=.28;
      else if(b.siegeMode)damage*=point?.wing ? 1.35 : .38;
    }
    const before=t.hp;
    hit(s,t,critical?damage*D.CRIT_MULTIPLIER:damage,port,point,critical);
    // Direct hits only. Budget by damage so a 250-shot burst cannot farm drops.
    const b=s.boss;
    if (!t.part || !b || b.trio || b.dead || s.map.code!=='USA' || t.hp>=before) return;
    b.supplyDamage=(b.supplyDamage||0)+(before-Math.max(0,t.hp))/b.parts[3].max;
    const roll=s.loot;
    b.nextSupply??=.15+roll()*.07;
    if (b.supplyDamage<b.nextSupply) return;
    const at=point||port||t;
    const power=s.power<Math.min(s.suit.maxPower,2+s.round) && !b.powerIssued;
    drop(s,power?'P':'SP',at.x,at.y);
    if(power)b.powerIssued=true;
    b.supplyCount=(b.supplyCount||0)+1;
    const threshold=(b.mid?[.55]:[.42,.73])[b.supplyCount-1];
    b.nextSupply=threshold===undefined?Infinity:threshold+roll()*.09;
  }
  // Keep the local impact sparks independent of the slower hull pulse.
  // A beam can hit every few frames. Let the skin return to its normal
  // colour before another pulse, even when damage alternates between ports.
  function hitAlpha(s,target) {
    if (target.hitAt==null || target.dead || target.cloak) return 0;
    const age=s.elapsed-target.hitAt;
    if (age<0 || age>=.17) return 0;
    const fade=clamp((age-.046)/.124,0,1);
    const peak=target.parts ? .43 : .68;
    return peak*(s.reduced ? .32 : 1)*(1-fade*fade*(3-2*fade));
  }
  function hit(s,t,damage,port,point,critical=false) {
    if(t && !s.review && !window.IronGame.Radar.canHit(s,t))return;
    if(t?.part && s.boss?.pursuit && !s.boss.pursuit.range)return;
    if (damage<=0 || !t || t.civilian || t.dead || t.cloak || (t.part && (!s.boss || s.boss.dead || s.boss.turnCut || s.boss.cloak))) return;
    const before=t.hp;
    t.hp -= damage;
    if (t.part === 'core' && !s.boss.exposed && t.hp <= t.max*.43) {
      s.boss.exposed = true;
      s.boss.shed = .62;
      // Do not overlap a second salvo with live beams or a scheduled
      // flight. Keep a short exit after a partly completed US rage cast.
      s.boss.timer = s.boss.tempo && s.boss.rage ? Math.max(.42,s.boss.timer) : .42;
      if (s.boss.tempo) {
        s.boss.overheatAt=s.boss.elapsed;
        if (s.boss.attack==='rage') s.boss.ragedExposed=true;
      }
      t.hp = Math.max(t.hp,t.max*.36);
      effect(s,'burst',t.x,t.y,'#ffcf56',92,.6);
      if(s.boss.def.railgun)window.IronGame.K3.deploy(s,s.boss);
      else notice(s,'ARMOR BREAK  ·  CORE EXPOSED');
      A.playLayerBreak();
    }
    if (t.part==='core' && s.boss.def.id==='usa_raptor_mid' && s.boss.exposed &&
        !s.boss.rear) {
      // Reserve the final duel even when armor breaks during a multi-hit Ult.
      s.boss.breakAway=true;
      t.hp=Math.max(t.hp,Math.min(before,t.max*.30));
    }
    const actual=before-Math.max(0,t.hp), where=point || port || t;
    if (actual>0) {
      t.flash=D.HIT_TIME;
      if (t.part) t.hitPort=port;
      const hull=t.part && t.part!=='ace'?s.boss:t;
      if (hull.hitAt==null || s.elapsed-hull.hitAt>=.34) hull.hitAt=s.elapsed;
    }
    if (t.part==='core' && actual>0 && s.boss.def.country==='USA') {
      const b=s.boss;
      const stage=Number(t.hp<=t.max*.72)+Number(t.hp<=t.max*.43)+Number(t.hp<=t.max*.2);
      if (stage>(b.wear||0)) {
        b.wear=stage;b.peelAt=s.time;
        if (b.def.id==='usa_af1') b.startle=b.elapsed;
        if (t.hp>0) effect(s,'burst',where.x,where.y,'#ffad59',46,.28);
      }
      if (t.hp<=0) {
        const lateral=where.x-b.x, approach=where.vx??(where.x-s.player.x);
        b.roll=Math.sign(Math.abs(lateral)>6?lateral:approach) || (b.bank<0?-1:1);
      }
    }
    if (t.part==='ace')s.boss.hp=Math.max(0,s.boss.hp-actual);
    if (t.part) impact(s,t,actual,where,critical);
    if (critical && actual>0) {
      s.criticals++;
      if (!s.lastCrit || s.time-s.lastCrit>.09) {
        s.lastCrit=s.time;
        effect(s,'critical',where.x,where.y,'#ffee75',t.part?50:36,.19);
        A.critical();
        if (!t.part && (!s.mobBadge || s.time-s.mobBadge>.36)) {
          s.mobBadge=s.time;
          effect(s,'damage',where.x,where.y,'#ffdc87',15,.36,{amount:actual,hits:1,critical,small:true});
        }
      }
    }
    if (t.hp > 0) return;
    t.dead = true;
    if (t.part==='ace')return window.IronGame.Interceptors.disable(s,t);
    Score.kill(s,t);
    const {x,y} = t;
    const cinematic=s.sector && t.part==='core';
    if (t.part && (s.boss.def.country==='USA' || s.boss.def.railgun)) t.brokenAt=s.time;
    if (t.part && t.index!==3) {
      // A broken gun cancels reservations and sustained beams, never a round already in flight.
      s.hazards=s.hazards.filter(h=>(h.mount!==t && h.source!==t) || (h.launched && !h.line));
      if(s.boss.response?.part===t)s.boss.response=null;
      s.boss.queue=s.boss.queue.filter(q=>q.part!==t);
    }
    if (t.part && s.boss.def.id==='usa_ford' && t.index<2) {
      effect(s,'spark',x,y,'#ffedac',51,.31);
      A.lightSound('rupture');
    } else if (!cinematic) detonate(s,t);
    if (t.part) {
      const boss = s.boss;
      if (!cinematic) A.playLayerBreak();
      if (t.part === 'core') {
        boss.dead = true; s.ray=null;
        s.kills++; s.stage.kills++;
        if (boss.mid) {
          if (boss.def.raid) boss.lastRage=boss.rage;
          clear(s);
          if (boss.def.orbital) {
            for (const satellite of s.enemies) if (!satellite.dead) detonate(s,satellite);
            s.enemies=[];
          }
          if (boss.def.id==='usa_fury') {
            for (const drone of s.enemies) if (drone.relay || drone.orbit) effect(s,'burst',drone.x,drone.y,'#ffb948',30,.32);
            s.enemies=s.enemies.filter(e=>!e.relay && !e.orbit);
          }
          if (boss.def.raid) {
            for (const e of s.enemies) if (e.interceptor) {
              e.interceptor.rounds=[];
              e.breakOff={x:e.x,y:e.y,a:e.heading,span:(e.side<0?e.x:D.WIDTH-e.x)+64};
            }
          }
          else s.midDefeated=true;
          if (s.midKills!==undefined) s.midKills++;
          s.player.safe=Math.max(s.player.safe,1.6);
          drop(s,'SP',x,y);
          if (boss.def.pattern==='longbow') A.rotor(false);
          if(boss.def.id==='link_j20') A.signature('dragonFall');
          else if (boss.def.joint && !boss.def.sinking) A.signature('echoFound');
          else A.defeat(boss.def.id,0,s.pace);
          return;
        }
        s.defeated.push(boss.def.id);
        if (boss.def.id==='usa_af1') boss.lastRage=boss.rage;
        clear(s);
        if (cinematic) {
          s.wreck={boss,age:0,rate:0};
          s.notice=null;
          A.defeat(boss.def.id,0,s.pace);
          return;
        }
        A.playChainExplosion();
        for (let i=-2;i<=2;i++) effect(s,'burst',x+i*49,y-32+Math.cos(i*3)*24,'#ff9936',65,.55+.1*i);
      } else {
        s.parts++;
        if (!boss.mid && boss.parts.filter(p=>p.dead).length===2) drop(s,'SP',x,y+22);
        const core = boss.parts[3];
        // 파괴한 장비는 본체에도 손상을 남긴다. 코어에 직접 명중해야 격침된다.
        hit(s, core, Math.min(core.max*(t.index>3 ? .04 : .12), Math.max(0,core.hp-1)));
        if (boss.parts.every(p=>p.part==='core' || p.dead)) {
          notice(s,boss.def.id==='usa_af1'?'ENGINES DAMAGED':boss.def.id==='usa_ford'?'DECK DISABLED':'SYSTEMS DAMAGED');
        }
      }
      return;
    }
    if (t.prism) {
      s.hazards=s.hazards.filter(h=>h.reflector!==t);
      A.signature('separate');
    }
    s.kills++;s.stage.kills++;
    A.playExplosion(t.kind==='heavy' || t.kind==='train',t.kind==='gunboat' || t.model==='burke' || D.medium(D.HULLS[t.hull])==='sea');

    if (t.orbital) {
      s.hazards=s.hazards.filter(h=>h.a!==t && h.b!==t);
      if (t.prize && (t.prize!=='P' || s.power<s.suit.maxPower)) drop(s,t.prize,x,y);
    } else if (t.formation) {
      if (++t.formation.kills === t.formation.count) {
        s.formations++;Score.add(s,1250);
        reward(s,t.formation.prize,x,y);
      }
    } else if (t.cargo || t.ground) reward(s,t.cargo || 'SP',x,y+25);
  }
  return {charging,returning,lost,sight,cuttable,lightCancel,revive,clamp, distance, move, effect, label, notice, clear, drop, pickup,
    drift, graze, damagePlayer, live, hitAlpha, hit, strike, reinforce};
})(window.IronGame);
