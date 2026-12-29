'use strict';
/* Only player-triggered techniques consume SP. Timers run on the simulation clock. */
window.IronGame.Abilities = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G}) {
  function ready(s,index) {
    const skill=D.SKILLS[index];
    return !!skill && s.mode==='playing' && ['wave','warning','boss'].includes(s.phase) &&
      !s.wreck && !s.boss?.dead && s.sp>=skill.cost && !s.ultimateTime &&
      !s.skills.some(c=>c.id===skill.id);
  }
  function call(s,key) {
    s.callout={key,time:s.time};
    A.speak(key);
  }
  function ultimate(s) {
    const span=Math.max(900,Math.hypot(D.WIDTH,D.HEIGHT));
    s.ultimateTime=s.suit.id==='gojo' ? 4 : 3;
    s.player.safe=Math.max(s.player.safe,s.ultimateTime+.35);
    s.ultimateShots=0; s.ultimateTick=0;
    s.cutin=s.cutIns && s.suit.id==='gojo' ? .7 : 0;
    T.clear(s);
    T.effect(s,'wave',s.player.x,s.player.y,s.suit.color,span*.92,.62);
    G.area(s,s.player,span,275);
    if (s.suit.id==='kizaru') call(s,'yasakani');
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
  const crossed=[640,578,600,676,839,632,1026,625];
  const frames=[
    [0,78,0,468,575], [.2,618,0,520,578],
    [.39,16,578,478,676,246,639,453,648],
    [.67,...crossed], [.85,...crossed], [1.04,1200,82,546,805,1378,119,1569,119]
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
    const lights=lx?[{x:x+(lx-sx)*k,y:y+(ly-sy)*k},{x:x+(rx-sx)*k,y:y+(ry-sy)*k}]:[];
    return {i,t,at,sx,sy,sw,sh,x,y,k,lights,recovery,sheet:i===5?'techniques':'yasakani'};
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
        A.playKizaruWarp();
      } else if (wave%4===0) A.playKizaruLaser();
      for (let i=0;i<5;i++) {
        const p=lights[s.ultimateShots%2];
        const target=targets.length && i%2 ? targets[(wave+(i-1)/2)%targets.length] : null;
        const tx=target ? target.x : D.WIDTH*(.5+(i-2)*.21+.14*Math.sin(wave*.51+i));
        const ty=target ? target.y : 0;
        const speed=(1050+((i+wave)%5)*65)/Math.hypot(tx-p.x,ty-p.y);
        G.shot(s,'star',p.x,p.y,(tx-p.x)*speed,(ty-p.y)*speed,'#ffd13b',15,5);
        s.ultimateShots++;
      }
    }
    if (!s.ultimateTime) T.clear(s);
  }

  function purple(s, power) {
    G.shot(s,'purple',s.player.x,s.player.y-28,0,-345,'#bb58ff',power,58,{pierce:true});
    A.playHollowPurple();
  }
  function use(s,index) {
    if (!ready(s,index)) return false;
    const {id,cost,color,label}=D.SKILLS[index];
    s.sp-=cost;
    s.uses++;
    T.notice(s,label,color);
    if (id==='ultimate') return ultimate(s);
    const support=id==='support';
    if (s.suit.id==='kizaru') {
      const duration=support?1.03:1.08;
      const c={id,duration,remaining:duration,elapsed:0};
      if (support) { c.hit=new Set(); c.angle=0; c.origin=fingertip(s,c); }
      s.skills.push(c);
      call(s,support?'blade':'finger');
      A.lightSound(support?'draw':'charge');
    } else {
      s.skills.push({id,remaining:support?8:1.86,delay:0});
      if (support) A.playEvolution();
      else purple(s,1680);
    }
    return true;
  }
  function formation(s) {
    return [0,1].map(i=>{
      const a=i*Math.PI+s.time*2.7;
      return {x:s.player.x+Math.cos(a)*85,y:s.player.y+Math.sin(a)*85,i};
    });
  }
  function wingmen(s,skill) {
    skill.delay+=.62;
    for (const c of formation(s)) {
      const color=c.i ? '#ff7e39' : '#59afff';
      const center=G.near(s,c) || c;
      G.beam(s,c,center,color,5,37);
      G.area(s,center,90,137,.33);
      T.effect(s,'burst',center.x,center.y,color,95,.42);
      if (c.i) A.playGojoRed(); else A.playGojoBlue();
    }
  }

  // The glowing fingertip and the actual ray share their anchor. Lock on release.
  function fingertip(s,c) {
    return c.origin || {x:Math.min(s.player.x+13,D.WIDTH-3),y:Math.max(4,s.player.y-29)};
  }
  function laser(s,c) {
    if (!c.origin && c.elapsed>=.27) {
      c.origin=fingertip(s,c);
      const {x,y}=c.origin;
      const front=T.live(s).flatMap(e=>e.ports || [e]).filter(p=>p.y<y-8 && Math.abs(x-p.x)<(y-p.y)*.62);
      const aim=front.sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x) || b.y-a.y)[0];
      c.impact=aim ? {x:aim.x,y:aim.y} : {x,y:Math.max(0,y-355)};
      c.radius=Math.min(202,D.WIDTH*.39);
      G.beam(s,c.origin,c.impact,'#ffce32',12,335,.19);
      A.lightSound('fire');
    }
    if (c.elapsed>=.34 && !c.blast) {
      c.blast=true;
      G.area(s,c.impact,c.radius,850,.2);
      A.playExplosion(true);
    }
  }
  // Sweep from the right horizon to the left. Each enemy or part can be cut once.
  function sword(s,c) {
    if (c.elapsed<.18 || c.angle>=Math.PI) return;
    if (!c.angle) A.lightSound('cut');
    const prev=c.angle;
    c.angle=Math.PI*ramp((c.elapsed-.18)/.46);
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
      T.hit(s,t,t.part ? (t.part==='core'?1750:520) : t.hp);
      T.effect(s,'cut',port.x,port.y,'#ffe76e',42,.29);
    }
  }
  function update(s,dt) {
    const span=Math.max(900,Math.hypot(D.WIDTH,D.HEIGHT));
    s.cutin=Math.max(0,s.cutin-dt);
    if (s.ultimateTime>0) {
      s.ultimateTime=Math.max(0,s.ultimateTime-dt);
      s.ultimateTick-=dt;
      if (s.suit.id==='kizaru') {
        barrage(s);
      } else if (s.ultimateTick<=0) {
        s.ultimateTick+=.4;
        G.area(s,s.player,span,154,.48);
        T.effect(s,'wave',s.player.x,s.player.y,'#9973ff',span*.62,.62);
      }
      if (!s.ultimateTime && s.suit.id==='gojo') purple(s,755);
    }
    s.skills=s.skills.filter(c=>{
      c.remaining-=dt;
      if (s.suit.id==='kizaru') {
        c.elapsed=c.duration-c.remaining;
        if (c.id==='strike') laser(s,c); else sword(s,c);
      } else if (c.id==='support') {
        T.clear(s,s.player,85);
        c.delay-=dt;
        if (c.delay<=0) wingmen(s,c);
      }
      return c.remaining>0;
    });
  }
  return {ready,use,update,formation,lightPose,fingertip,cinema};
})(window.IronGame);
