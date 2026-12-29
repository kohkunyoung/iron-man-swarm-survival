'use strict';
/* 공통 판정. 상태를 인수로 받아 브라우저와 규칙 테스트에서 같은 코드를 실행한다. */
window.IronGame.Tactics = (function ({Data:D, Audio:A}) {
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
  function move(s, dx, dy) {
    const p = s.player;
    if (s.mode !== 'playing' || s.phase==='flyby' || s.phase==='depart' || s.wreck?.age<.10) return;
    if (dx || dy) {
      const length = Math.hypot(dx, dy);
      p.dx = dx/length; p.dy = dy/length;
    }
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
    if (!center && s.hazards) s.hazards = [];
    s.bullets = center ? s.bullets.filter(b => distance(b, center)>range) : [];
    return before - s.bullets.length;
  }
  function drop(s, id, x, y) {
    const n = s.dropIndex++;
    const medal = id === 'gold';
    const item = {id, x:clamp(x,17,D.WIDTH-17), y:clamp(y,20,D.HEIGHT-20), age:0, life:medal ? 6.8 : 10.5,
      vx:(n%2 ? -1 : 1) * (medal ? 22 : 39+n%4*6), vy:medal ? 108 : 86+n%3*12};
    s.items.push(item);
    return item;
  }
  function points(s, amount) {
    s.score += amount;
    while (s.score >= D.EXTENDS[s.extendIndex]) {
      s.extendIndex++;
      drop(s, '1UP', D.WIDTH/2, 54);
      notice(s, 'EXTEND  ·  1UP INBOUND');
    }
  }
  function bright(item) { return Math.cos(item.age * Math.PI * 2 / 1.16) > .38; }

  function pickup(s, item) {
    const id = item.id, def = D.ITEMS[id];
    if (id === 'gold') {
      const shine = bright(item);
      s.medal = shine ? Math.min(5,s.medal+1) : 0;
      const rank = Math.max(0,s.medal-1);
      const value = D.MEDALS[rank];
      s.stage.chain = Math.max(s.stage.chain, s.medal);
      s.bestChain = Math.max(s.bestChain, s.medal);
      s.chain = shine ? s.chain + 1 : 0;
      s.gold++;
      points(s, value);
      label(s, (rank===4 ? 'CHAIN MAX! ' : '')+'+'+value, item.x,item.y);
      A.playCredit();
      return true;
    }
    if (!def) return false;
    let message = def.name;
    if (id === 'P') {
      if (s.power === 4) {
        points(s,5000);
        message = 'MAX BONUS +5,000';
      } else {
        s.power++;
        message = s.power === 4 ? 'MAX POWER!' : 'POWER UP  ×'+s.power;
      }
    } else if (id === 'B') {
      s.bombs = Math.min(5,s.bombs+1);
      message = 'SMART BOMB  ×'+s.bombs;
    } else if (id === '1UP') {
      s.lives++;
      message = '1UP  +1';
    } else if (def.sub) {
      s.rank = s.sub === id ? 2 : 1;
      s.sub = id;
      s.subTimer = 0;
      message = s.rank === 2 ? def.sub+'  MAX' : def.name;
    } else if (def.active) {
      const i = s.slots.indexOf(null);
      if (i < 0) return false;
      s.slots[i] = id;
      message = '['+(i ? 'R' : 'E')+'] '+(s.suit[id] || def.name);
    }
    notice(s, message, def.color);
    effect(s, 'wave', item.x,item.y,def.color,54);
    if (def.sub && s.rank===2 || id==='1UP') A.playEvolution();
    else A.playPickup();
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
      if (item.id !== 'gold' && (item.y>H-17 || item.y<18)) {
        item.vy *= -1;
        item.y = clamp(item.y,18,H-17);
      }
      if (item.life <= 0 || item.y>H+10) {
        if (item.id === 'gold') s.chain = s.medal = 0;
      } else if (distance(s.player,item)>23 || !pickup(s,item)) s.items.push(item);
    }
  }

  function graze(s, bullet) {
    if (bullet.grazed) return;
    bullet.grazed = true;
    s.grazes++; s.chain++;
    points(s,100);
    s.special += 10;
    if (s.special >= 100) {
      s.special = 0; s.boost = 4;
      notice(s,'GRAZE RUSH  ·  RAPID FIRE','#71faff');
    }
    label(s,'GRAZE',s.player.x,s.player.y-22,'#71faff');
    effect(s,'spark',bullet.x,bullet.y,'#aaffff',19,.21);
    A.graze();
  }

  function damagePlayer(s) {
    const p = s.player;
    if (s.mode !== 'playing' || p.safe>0 || s.phase==='clear' || s.phase==='flyby' || s.phase==='depart' || s.wreck?.age<.10) return;
    A.playPlayerHit();
    effect(s,'burst',p.x,p.y,'#ff6b28',68,.47);
    clear(s,p,186);
    s.power = Math.max(1, s.power-1);
    s.chain = s.medal = 0;
    s.stage.misses++; s.misses++;
    if (!s.lives) { s.mode='result'; s.victory=false; return; }
    s.lives--; p.x=D.WIDTH/2; p.y=D.HEIGHT-52; p.safe=2.45; p.entry=.48;
    p.roll=0;
    notice(s,'RESTART  ·  LIVES ×'+s.lives,'#ff998b');
  }
  function live(s) {
    if (!s.boss || s.boss.dead || s.boss.dashing || s.boss.age < 1) return s.enemies.filter(e => !e.dead && e.y>0);
    return s.enemies.concat(s.boss.parts).filter(e => !e.dead && e.y>0);
  }

  function hit(s, t, damage) {
    if (!t || t.dead || (t.part && (!s.boss || s.boss.dead))) return;
    t.hp -= damage;
    t.flash = .055;
    if (t.part === 'core' && !s.boss.exposed && t.hp <= t.max*.43) {
      s.boss.exposed = true;
      s.boss.shed = .62;
      s.boss.timer = .42;
      t.hp = Math.max(t.hp,t.max*.36);
      effect(s,'burst',t.x,t.y,'#ffcf56',92,.6);
      notice(s,'ARMOR BREAK  ·  CORE EXPOSED');
      A.playLayerBreak();
    }
    if (t.hp > 0) return;
    t.dead = true;
    const {x,y} = t;
    const cinematic=s.sector && t.part==='core';
    if (!cinematic) effect(s,'burst',x,y,'#ff8738',t.part ? 48 : t.r*1.8,.41);
    if (t.part) {
      const boss = s.boss;
      if (!cinematic) A.playLayerBreak();
      if (t.part === 'core') {
        boss.dead = true;
        s.kills++; s.stage.kills++;
        s.defeated.push(boss.def.id);
        points(s, 8500+s.chapter*2000);
        clear(s);
        if (cinematic) {
          s.wreck={boss,age:0,rate:0};
          s.notice=null;
          A.defeat(boss.def.id,0);
          return;
        }
        A.playChainExplosion();
        for (let i=-2;i<=2;i++) effect(s,'burst',x+i*49,y-32+Math.cos(i*3)*24,'#ff9936',65,.55+.1*i);
      } else {
        s.parts++;
        points(s, 2500);
        t.ports.forEach(port => drop(s,'gold',port.x,port.y));
        drop(s, ['U','W','F'][t.index], x, y+22);
        const core = boss.parts[3];
        // 파괴한 장비는 본체에도 손상을 남긴다. 코어에 직접 명중해야 격침된다.
        hit(s, core, Math.min(core.max*.12, Math.max(0,core.hp-1)));
        if (boss.parts.slice(0,3).every(p=>p.dead)) {
          points(s, 7500);
          if (boss.def.extend) drop(s,'1UP',boss.x,boss.y);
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
    } else {
      if (t.ground || t.kind==='heavy') drop(s,'gold',x,y);
      if (t.cargo) drop(s,t.cargo,x,y+25);
    }
  }
  return {clamp, distance, move, effect, label, notice, clear, drop, points, bright, pickup,
    drift, graze, damagePlayer, live, hit};
})(window.IronGame);
