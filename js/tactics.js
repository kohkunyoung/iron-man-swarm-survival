'use strict';
/* 공통 판정. 상태를 인수로 받아 브라우저와 규칙 테스트에서 같은 코드를 실행한다. */
window.IronGame.Tactics = (function ({Data:D, Audio:A}) {
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
  function move(s, dx, dy) {
    const p = s.player;
    if (s.mode !== 'playing' || s.phase==='flyby' || s.phase==='depart' || s.wreck?.age<.10) return;
    p.x = clamp(p.x + dx, 12, D.WIDTH-12);
    p.y = clamp(p.y + dy, 24, D.HEIGHT-23);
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
      if (s.boss?.queue) s.boss.queue=[];
    }
    s.bullets = center ? s.bullets.filter(b => distance(b, center)>range) : [];
    return before - s.bullets.length;
  }
  function drop(s, id, x, y) {
    if (s.review || !Object.hasOwn(D.ITEMS,id)) return null;
    const n = s.dropIndex++;
    const item = {id, x:clamp(x,18,D.WIDTH-18), y:clamp(y,20,D.HEIGHT-20), age:0, life:10.5,
      vx:(n%2 ? -1 : 1)*(39+n%4*6), vy:86+n%3*12};
    s.items.push(item);
    return item;
  }
  function points(s, amount) { if (!s.review) s.score += amount; }
  // Preserve the remaining health fraction when a wave meets P6 for the
  // first time. Recollecting a lost upgrade never repairs a damaged unit.
  const reinforced={fighter:610,heavy:1350,turret:805,train:950,gunboat:930};
  function reinforce(s,e) {
    const hull=reinforced[e.kind];
    if (!hull || e.dead || e.armored || !e.initialHP) return;
    const factor=Math.max(1,hull*s.difficulty.hp/e.initialHP);
    e.hp*=factor;
    e.armored=true;
  }
  function pickup(s, item) {
    const {id,x,y}=item;
    if (s.review || !Object.hasOwn(D.ITEMS,id)) return false;
    const def=D.ITEMS[id];
    let message;
    if (id==='SP') {
      s.sp+=def.amount;
      message='+'+def.amount+' SP';
    } else if (s.power>=s.suit.maxPower) {
      points(s,5000);
      message='MAX BONUS +5,000';
    } else {
      s.power++;
      message=s.power===D.SEEKER ? 'HOMING LASER!' : 'POWER UP  ×'+s.power;
      if (s.power===D.SEEKER) {
        for (const e of s.enemies) reinforce(s,e);
        if (s.suit.id==='kizaru') s.shots=s.shots.filter(b=>b.kind!=='ray');
        A.playEvolution();
      }
    }
    label(s,message,x,y-18,def.color);
    effect(s,'wave',x,y,def.color,54);
    A.playPickup();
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
      if (item.life>0 && (distance(s.player,item)>23 || !pickup(s,item))) s.items.push(item);
    }
  }

  function graze(s, bullet) {
    if (s.review || bullet.grazed) return;
    bullet.grazed = true;
    s.grazes++;
    points(s,100);
    label(s,'GRAZE',s.player.x,s.player.y-22,'#71faff');
    effect(s,'spark',bullet.x,bullet.y,'#aaffff',19,.21);
    A.graze();
  }

  function damagePlayer(s) {
    const p = s.player;
    if (s.review || s.mode !== 'playing' || p.safe>0 || s.phase==='clear' || s.phase==='approach' || s.phase==='flyby' || s.phase==='depart' || s.wreck?.age<.10) return;
    A.playPlayerHit();
    effect(s,'burst',p.x,p.y,'#ff6b28',68,.47);
    clear(s,p,186);
    s.ray=null;
    s.power = Math.max(1, s.power-1);
    s.stage.misses++; s.misses++;
    if (!s.lives) { s.mode='result'; s.victory=false; return; }
    s.lives--; p.x=D.WIDTH/2; p.y=D.HEIGHT-52; p.safe=2.45; p.entry=.48;
    notice(s,'RESTART  ·  LIVES ×'+s.lives,'#ff998b');
  }
  function live(s) {
    if (!s.boss || s.boss.dead || s.boss.cloak || s.boss.age < 1) return s.enemies.filter(e => !e.dead && e.y>0);
    return s.enemies.concat(s.boss.parts).filter(e => !e.dead && e.y>0);
  }

  // Attribute damage after the armor gate and clamp overkill. A single
  // floating number groups simultaneous rays and area hits on each boss.
  function impact(s,t,damage,where) {
    const boss=s.boss;
    if (s.review || damage<=0) return;
    const {x,y}=where;
    const fresh=boss.hit;
    if (!fresh || fresh.life<=.38) {
      effect(s,'damage',x,y,'#ffdc87',18,.68,{amount:damage,hits:1});
      boss.hit=s.effects[s.effects.length-1];
      A.impact(t.index!==3);
    } else {
      fresh.amount+=damage;
      fresh.hits++;
      fresh.x+=(x-fresh.x)*.25;
      fresh.y+=(y-fresh.y)*.25;
    }
    if (!boss.contact || boss.contact.life<.12 || distance(boss.contact,where)>22) {
      effect(s,'contact',x,y,'#fff7cb',t.index===3?20:15,.18,{seed:s.time});
      boss.contact=s.effects[s.effects.length-1];
    }
    boss.impactX=x-boss.x;boss.impactY=y-boss.y;
  }
  function detonate(s,t) {
    const heavy=t.kind==='heavy' || t.kind==='train' || !!t.part;
    const sea=t.hull?D.medium(D.HULLS[t.hull])==='sea':
      t.part?s.boss.def.medium==='sea':t.kind==='gunboat' || t.model==='burke';
    const r=t.part?27:t.r;
    effect(s,'detonation',t.x,t.y,'#ff9036',Math.max(54,r*(heavy?4.25:4.9)),
      s.reduced?.29:heavy?.84:.57,{heavy,sea,ground:t.ground,seed:t.x*3+t.y});
  }
  function hit(s, t, damage, port, point) {
    if (damage<=0 || !t || t.dead || (t.part && (!s.boss || s.boss.dead || s.boss.cloak))) return;
    const before=t.hp;
    t.hp -= damage;
    t.flash = D.HIT_TIME;
    if (t.part) t.hitPort=port;
    if (t.part === 'core' && !s.boss.exposed && t.hp <= t.max*.43) {
      s.boss.exposed = true;
      s.boss.shed = .62;
      s.boss.timer = .42;
      t.hp = Math.max(t.hp,t.max*.36);
      effect(s,'burst',t.x,t.y,'#ffcf56',92,.6);
      notice(s,'ARMOR BREAK  ·  CORE EXPOSED');
      A.playLayerBreak();
    }
    if (t.part) impact(s,t,before-Math.max(0,t.hp),point || port || t);
    if (t.hp > 0) return;
    t.dead = true;
    const {x,y} = t;
    const cinematic=s.sector && t.part==='core';
    if (!cinematic) detonate(s,t);
    if (t.part) {
      const boss = s.boss;
      if (!cinematic) A.playLayerBreak();
      if (t.part === 'core') {
        boss.dead = true; s.ray=null;
        s.kills++; s.stage.kills++;
        if (boss.mid) {
          clear(s);
          s.midDefeated=true;
          s.player.safe=Math.max(s.player.safe,1.6);
          points(s,4500);
          drop(s,'P',x-25,y);drop(s,'SP',x+25,y);
          if (boss.def.pattern==='longbow') A.rotor(false);
          else if (boss.def.medium==='sea') A.signature('depth');
          A.playChainExplosion();
          return;
        }
        s.defeated.push(boss.def.id);
        points(s, 8500+s.encounter*2000+Math.floor(s.threat*500));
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
        points(s, 2500);
        drop(s,'SP',x,y+22);
        const core = boss.parts[3];
        // 파괴한 장비는 본체에도 손상을 남긴다. 코어에 직접 명중해야 격침된다.
        hit(s, core, Math.min(core.max*(t.index>3 ? .04 : .12), Math.max(0,core.hp-1)));
        if (boss.parts.every(p=>p.part==='core' || p.dead)) {
          points(s, 7500);
          notice(s,'ALL PARTS  +7,500');
        }
      }
      return;
    }
    s.kills++; s.stage.kills++;
    A.playExplosion(t.kind==='heavy');
    points(s,t.formation ? 120 : t.ground ? 350 : 850);
    if (t.formation) {
      if (++t.formation.kills === t.formation.count) {
        s.formations++;
        points(s, 1500);
        label(s,'FORMATION BONUS',x,y);
        drop(s, t.formation.prize, x, y);
      }
    } else if (t.cargo || t.ground) drop(s,t.cargo || 'SP',x,y+25);
  }
  return {clamp, distance, move, effect, label, notice, clear, drop, points, pickup,
    drift, graze, damagePlayer, live, hit, reinforce};
})(window.IronGame);
