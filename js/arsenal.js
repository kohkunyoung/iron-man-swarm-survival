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
      const port=ports(t).find(p=>separation(a,b,p)<=t.r+width/2);
      if (port) T.hit(s,t,damage,port);
    }
  }
  function shot(s, kind, x, y, vx, vy, color, amount, r, extra) {
    s.shots.push({kind,x,y,vx,vy,color,amount,r,age:0,hit:new Set(),...extra});
  }
  function main(s) {
    const {player:p,suit,power}=s;
    if (suit.id==='kizaru') {
      // Keep every muzzle on the field, including at the edges on touch screens.
      const span=12*(power-1), x=T.clamp(p.x,span/2+4,D.WIDTH-span/2-4);
      const damage=suit.damage*[1.3,2.45,3.85,5.4,6.5][power-1]/power;
      for (let i=0;i<power;i++) {
        const dx=i*12-span/2;
        // Stagger the muzzle line into a chevron, retaining parallel trajectories.
        const lift=power<4 ? 18 : 13+span/2-Math.abs(dx);
        const shoulder=power>=4 && Math.abs(dx)===span/2;
        shot(s,'ray',x+dx,p.y-lift,0,-1120,suit.color,damage,4,
          {pierce:true,originY:p.y-lift,shoulder:shoulder?Math.sign(dx):0});
      }
      A.playKizaruLaser();
      return;
    }
    const red=++s.volley%3===0;
    const amount=suit.damage*[1.3,2.45,3.85,5.4][power-1];
    shot(s,red?'red':'blue',p.x,p.y-18,0,-770,red?'#ff7e39':'#4197ff',amount,
      [7,10,13,17][power-1],{burst:red?44:30});
    A[red?'playGojoRed':suit.sound]();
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
      b.x+=b.vx*dt; b.y+=b.vy*dt;
      if (b.kind==='purple') T.clear(s,b,b.r+6);
      for (const t of targets) {
        if (t.dead || b.hit.has(t)) continue;
        const port=ports(t).find(p=>separation(last,b,p)<=t.r+b.r);
        if (!port) continue;
        b.hit.add(t);
        T.hit(s,t,b.amount,port);
        if (b.kind==='star') {
          T.effect(s,'dome',b.x,b.y,'#ffac22',s.reduced?16:23,s.reduced?.16:.26);
        } else if (b.burst) {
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
