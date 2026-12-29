'use strict';
/* 아군 사격. 포구에서 그려지는 궤적과 충돌 검사는 같은 선분을 쓴다. */
window.IronGame.Arsenal = (function ({Data:D, Audio:A, Tactics:T}) {
  function ports(t) { return t.ports || [t]; }
  function near(s, point, range = 1200) {
    let best = null;
    for (const t of T.live(s)) {
      for (const p of ports(t)) {
        const d = T.distance(point,p);
        if (d<range) { range=d; best={x:p.x,y:p.y,target:t}; }
      }
    }
    return best;
  }
  function separation(a,b,p) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const u=T.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1),0,1);
    return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy);
  }
  function area(s, point, radius, amount, stun=0) {
    for (const t of T.live(s)) {
      if (ports(t).some(p=>T.distance(p,point)<=radius+t.r)) {
        if (!t.part) t.stun = Math.max(t.stun,stun);
        T.hit(s,t,amount);
      }
    }
  }
  function beam(s, a, b, color, width, damage, life=.16) {
    T.effect(s,'beam',a.x,a.y,color,width,life,{end:{x:b.x,y:b.y}});
    for (const t of T.live(s)) {
      if (ports(t).some(p=>separation(a,b,p)<=t.r+width/2)) {
        T.hit(s,t,damage);
      }
    }
  }
  function shot(s, kind, x, y, vx, vy, color, amount, r, extra) {
    s.shots.push({kind,x,y,vx,vy,color,amount,r,age:0,hit:new Set(),...extra});
  }
  // One centered projectile. The renderer and swept collision share its radius.
  function main(s) {
    const {player:p,suit,power}=s;
    const laser=suit.id==='kizaru';
    const red=!laser && ++s.volley%3===0;
    const amount=suit.damage*s.scale*[1.3,2.45,3.85,5.4][power-1];
    const radius=[4,7,10,14][power-1]+(laser?0:3);
    shot(s,laser?'ray':red?'red':'blue',p.x,p.y-18,0,laser?-1120:-770,
      laser?suit.color:red?'#ff7e39':'#4197ff',amount,radius,
      {pierce:laser,burst:laser?0:red?44:30});
    A[red ? 'playGojoRed' : suit.sound]();
  }
  function pull(s,c,r,strength,dt) {
    for (const e of s.enemies) {
      if (e.ground || e.dead || T.distance(e,c)>r) continue;
      e.x+=(c.x-e.x)*strength*dt;
      e.y+=(c.y-e.y)*strength*dt;
    }
  }
  function fly(s,dt) {
    const W=D.WIDTH, H=D.HEIGHT;
    const targets=T.live(s);
    s.shots=s.shots.filter(b=>{
      b.age+=dt;
      const last={x:b.x,y:b.y};
      if (b.home) {
        const n=near(s,b);
        if (n) {
          const angle=Math.atan2(n.y-b.y,n.x-b.x), rate=Math.min(1,b.home*dt);
          b.vx+=(Math.cos(angle)*640-b.vx)*rate;
          b.vy+=(Math.sin(angle)*640-b.vy)*rate;
        }
      }
      b.x+=b.vx*dt; b.y+=b.vy*dt;
      if (b.kind==='purple') T.clear(s,b,b.r+6);
      for (const t of targets) {
        if (t.dead || b.hit.has(t) || !ports(t).some(p=>separation(last,b,p)<=t.r+b.r)) continue;
        b.hit.add(t);
        T.hit(s,t,b.amount);
        if (b.burst) {
          if (b.kind==='blue') pull(s,b,88,14,dt);
          area(s,b,b.burst,b.amount*.2);
          T.effect(s,'burst',b.x,b.y,b.color,b.burst*.76,.23);
        } else if (!s.reduced || b.kind==='purple') T.effect(s,'spark',b.x,b.y,b.color,12,.13);
        if (!b.pierce) return false;
      }
      return b.x>-55 && b.x<W+55 && b.y>-64 && b.y<H+60 && b.age<3.6;
    });
  }
  function update(s,dt) {
    s.fire-=dt;
    if (s.fire<=0) {
      s.fire+=s.suit.interval;
      main(s);
    }
    fly(s,dt);
  }
  return {near,area,beam,shot,pull,update,fly,separation};
})(window.IronGame);
