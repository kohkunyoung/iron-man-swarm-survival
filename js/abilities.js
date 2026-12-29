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
    s.cutin=s.cutIns ? .7 : 0;
    T.clear(s);
    T.effect(s,'wave',s.player.x,s.player.y,s.suit.color,span*.92,.62);
    G.area(s,s.player,span,s.scale*275);
    A.power();
    A[s.suit.id==='gojo' ? 'playDomainExpansion' : 'playKizaruWarp']();
    return true;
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
    const skill={id,remaining:support?8:1.86,delay:0,step:0,force:s.scale};
    s.skills.push(skill);
    if (support) A.playEvolution();
    else if (s.suit.id==='gojo') purple(s,s.scale*1680);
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
        G.beam(s,c,center,color,5,skill.force*37);
        G.area(s,center,90,skill.force*137,.33);
        T.effect(s,'burst',center.x,center.y,color,95,.42);
        if (c.i) A.playGojoRed(); else A.playGojoBlue();
      } else {
        G.beam(s,c,aim || {x:c.x,y:0},s.suit.color,6,skill.force*52);
      }
    }
  }
  function overcharge(s,c) {
    const W=D.WIDTH, p=s.player;
    c.delay+=.25;
    const side=c.step%2 ? 1 : -1;
    const aim=G.near(s,{x:p.x,y:156}) || {x:p.x,y:p.y-192};
    T.effect(s,'slash',aim.x,aim.y,'#ffdc39',138,.3,{side});
    G.area(s,aim,137,c.force*136);
    // 양쪽 벽과 표적을 잇는 광로의 모든 구간에 관통 판정을 둔다.
    const left={x:side===1?0:W,y:p.y*.74};
    const right={x:W-left.x,y:aim.y*.54};
    const path=[p,left,aim,right,{x:p.x,y:0}];
    for (let i=1;i<path.length;i++) G.beam(s,path[i-1],path[i],'#ffdc39',9,c.force*46,.21);
    A.playKizaruLaser();
  }
  function update(s,dt) {
    const span=Math.max(900,Math.hypot(D.WIDTH,D.HEIGHT));
    s.cutin=Math.max(0,s.cutin-dt);
    if (s.ultimateTime>0) {
      s.ultimateTime=Math.max(0,s.ultimateTime-dt);
      s.ultimateTick-=dt;
      if (s.suit.id==='kizaru') {
        // 50회 × 5발. 렌더링 속도가 바뀌어도 발사 수를 고정한다.
        while (s.ultimateTick<=0 && s.ultimateShots<250) {
          s.ultimateTick+=.058;
          for (let i=-2;i<=2;i++) {
            const a=i*.25+.42*Math.sin(s.ultimateShots*.115);
            G.shot(s,'star',s.player.x,s.player.y-8,Math.sin(a)*714,-Math.cos(a)*714,
              '#ffcf28',s.scale*15,5,{home:Math.abs(i)===1 ? 7 : 0});
            s.ultimateShots++;
          }
        }
        if (s.ultimateTime===0) T.clear(s);
      } else if (s.ultimateTick<=0) {
        s.ultimateTick+=.4;
        G.area(s,s.player,span,s.scale*154,.48);
        T.effect(s,'wave',s.player.x,s.player.y,'#9973ff',span*.62,.62);
      }
      if (!s.ultimateTime && s.suit.id==='gojo') purple(s,s.scale*755);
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
  return {ready,use,update,formation};
})(window.IronGame);
