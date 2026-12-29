'use strict';
/* 아군 사격. 포구에서 그려지는 궤적과 충돌 검사는 같은 선분을 쓴다. */
window.IronGame.Arsenal = (function ({Data:D, Audio:A, Tactics:T}) {
  function ports(t) { return t.ports || [t]; }
  function near(s, point, range = 1200, omit) {
    let best = null;
    for (const t of T.live(s)) {
      if (omit && omit.has(t)) continue;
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
    const hits = [];
    for (const t of T.live(s)) {
      if (ports(t).some(p=>separation(a,b,p)<=t.r+width/2)) {
        T.hit(s,t,damage);
        hits.push(t);
      }
    }
    return hits;
  }
  function shot(s, kind, x, y, vx, vy, color, amount, r, extra) {
    s.shots.push({kind,x,y,vx,vy,color,amount,r,age:0,hit:new Set(),...extra});
  }
  function options(s) {
    const p=s.player;
    return [-1,1].map(side=>({x:p.x+side*(23+s.power*4),y:p.y+10,side}));
  }
  function main(s) {
    const p=s.player, suit=s.suit, power=s.power;
    const k=suit.id==='kizaru', g=suit.id==='gojo';
    const amount=suit.damage*s.scale*(1+(power-1)*.13);
    s.volley++;
    const red=g && s.volley%3===0;
    const color=g ? red ? '#ff3d71' : '#4197ff' : suit.color;
    const kind=g ? red ? 'red' : 'blue' : 'ray';
    const fire=(x,y,vx,ratio,size)=>shot(s,kind,x,y,vx,k ? -1120 : -770,color,
      amount*ratio,size,{pierce:k, burst:g ? red ? 44 : 30 : 0});
    const lines = [[0],[-6,6],[-12,0,12],[-17,-6,6,17]][power-1];
    for (const offset of lines) fire(p.x+offset,p.y-18,offset*1.45,power===1 ? 1 : .67,g ? 7 : 4);
    for (const o of options(s)) {
      if (power===1 && s.volley%3) continue;
      fire(o.x,o.y,-o.side*13,.33+power*.04,3);
      if (power>=3) fire(o.x,o.y,o.side*95,.29,3);
      if (power===4) fire(o.x,o.y,o.side*178,.24,3);
    }
    A[red ? 'playGojoRed' : suit.sound]();
  }
  function secondary(s,dt) {
    if (!s.sub) return;
    const p=s.player, id=s.sub, color=D.ITEMS[id].color;
    const evolved=s.rank===2;
    const power=s.scale;
    s.subTimer -= dt;
    if (s.subTimer>0) return;
    s.subTimer += {M:.69,L:.74,E:1.58}[id];
    if (id==='M') {
      for (const dir of [-1,1]) for (let i=0;i<(evolved?4:1);i++) {
        shot(s,'missile',p.x+dir*17,p.y-i*9,dir*(140+i*96),-405,color,power*45,5,{home:8,burst:34});
      }
      if (evolved) for (let i=-2;i<=2;i++) {
        const c={x:p.x+i*46,y:p.y-190+Math.abs(i)*46};
        area(s,c,35,75*power); T.effect(s,'burst',c.x,c.y,color,40);
      }
      A.playMissile();
    } else if (id==='L') {
      const struck=new Set();
      for (const offset of evolved ? [-48,0,48] : [0]) {
        const x=p.x+offset;
        for (const t of beam(s,{x,y:p.y},{x,y:0},color,7,91*power)) struck.add(t);
      }
      let origin = [...struck][0] || p;
      for (let i=0;i<(evolved ? 4 : 2);i++) {
        const next=near(s,origin,285,struck);
        if (!next) break;
        beam(s,origin,next,color,3,42*power);
        struck.add(next.target);
        origin=next;
      }
      if (evolved) {
        const focus=near(s,{x:p.x,y:150}) || {x:p.x,y:160};
        beam(s,{x:focus.x,y:0},focus,'#fff794',17,128*power,.25);
        for (let i=1;i<5;i++) beam(s,{x:p.x-48,y:p.y-i*112},{x:p.x+48,y:p.y-i*112},color,3,38*power);
      }
      A.playLaser(evolved);
    } else if (id==='E') {
      const r=evolved ? 262 : 164;
      area(s,p,r,power*(evolved?184:125),evolved?1.12:.42);
      T.effect(s,'wave',p.x,p.y,color,r,.53);
      for (const t of T.live(s)) if (T.distance(t,p)<r+t.r) beam(s,p,t,color,3,32*power);
      if (evolved) {
        T.clear(s,p,152);
        shot(s,'gravity',p.x,p.y,0,-246,'#9a83ff',power*165,28,{pierce:true});
      }
      A.playEmp(evolved);
    }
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
      if (b.kind==='gravity') pull(s,b,135,6,dt);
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
      s.fire+=s.suit.interval*(s.boost>0 ? .59 : 1);
      main(s);
    }
    secondary(s,dt);
    fly(s,dt);
  }
  return {near,area,beam,shot,pull,options,update,fly,separation};
})(window.IronGame);
