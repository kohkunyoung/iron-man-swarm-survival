'use strict';
/* Only player-triggered techniques consume SP. Timers run on the simulation clock. */
window.IronGame.Abilities = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G}) {
  function ready(s,index) {
    const skill=D.SKILLS[index];
    return !!skill && s.mode==='playing' && ['wave','warning','boss'].includes(s.phase) &&
      !s.wreck && !s.boss?.dead && s.sp>=skill.cost && !s.ultimateTime &&
      !s.skills.some(c=>c.id===skill.id);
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
  function barrage(s) {
    const t=3-s.ultimateTime;
    // 50 salvos of five. Use the elapsed time rather than a frame counter.
    while (s.ultimateShots<250 && t>=1.04+s.ultimateShots/5*.031) {
      const wave=s.ultimateShots/5;
      const {lights}=lightPose(s,1.04+wave*.031);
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
    const {id,cost,color}=D.SKILLS[index];
    s.sp-=cost;
    s.uses++;
    T.notice(s,s.suit.skills[index],color);
    if (id==='ultimate') return ultimate(s);
    const support=id==='support';
    const skill={id,remaining:support?8:1.86,delay:0,step:0};
    s.skills.push(skill);
    if (support) A.playEvolution();
    else if (s.suit.id==='gojo') purple(s,1680);
    else A.playKizaruWarp();
    return true;
  }

  function formation(s) {
    const p=s.player, light=s.suit.id==='kizaru';
    const points=[];
    for (let i=0;i<2;i++) {
      const a=i*Math.PI+s.time*2.7;
      const x=p.x+(light ? (i ? 64 : -64) : Math.cos(a)*85);
      const y=p.y+(light ? 14 : Math.sin(a)*85);
      points.push({x,y,i});
    }
    return points;
  }
  function wingmen(s,skill) {
    const gojo=s.suit.id==='gojo';
    skill.delay+=gojo ? .62 : .23;
    for (const c of formation(s,skill)) {
      const aim=G.near(s,c);
      if (gojo) {
        const color=c.i ? '#ff7e39' : '#59afff';
        const center=aim || c;
        G.beam(s,c,center,color,5,37);
        G.area(s,center,90,137,.33);
        T.effect(s,'burst',center.x,center.y,color,95,.42);
        if (c.i) A.playGojoRed(); else A.playGojoBlue();
      } else {
        G.beam(s,c,aim || {x:c.x,y:0},s.suit.color,6,52);
      }
    }
  }
  function overcharge(s,c) {
    const W=D.WIDTH, p=s.player;
    c.delay+=.25;
    const side=c.step%2 ? 1 : -1;
    const aim=G.near(s,{x:p.x,y:156}) || {x:p.x,y:p.y-192};
    T.effect(s,'slash',aim.x,aim.y,'#ffdc39',138,.3,{side});
    G.area(s,aim,137,136);
    // 양쪽 벽과 표적을 잇는 광로의 모든 구간에 관통 판정을 둔다.
    const left={x:side===1?0:W,y:p.y*.74};
    const right={x:W-left.x,y:aim.y*.54};
    const path=[p,left,aim,right,{x:p.x,y:0}];
    for (let i=1;i<path.length;i++) G.beam(s,path[i-1],path[i],'#ffdc39',9,46,.21);
    A.playKizaruLaser();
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
      c.remaining-=dt; c.delay-=dt;
      if (c.id==='support' && s.suit.id==='gojo') T.clear(s,s.player,85);
      if (c.delay<=0 && (c.id==='support' || s.suit.id==='kizaru')) {
        if (c.id==='support') wingmen(s,c);
        else overcharge(s,c);
        c.step++;
      }
      return c.remaining>0;
    });
  }
  return {ready,use,update,formation,lightPose};
})(window.IronGame);
