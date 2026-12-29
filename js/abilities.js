'use strict';
/* 액티브 캡슐과 봄은 서로 다른 자원을 쓴다. 모든 예약 동작은 게임 시간으로 처리한다. */
window.IronGame.Abilities = (function ({Data:D, Audio:A, Tactics:T, Arsenal:G}) {
  const W=D.WIDTH, H=D.HEIGHT;
  const available = s => s.mode==='playing' && s.phase!=='clear';
  function dash(s) {
    const p=s.player;
    if (!available(s) || p.cool>0) return false;
    p.cool=1.7*(1-.08*s.talents[1]);
    p.safe=Math.max(p.safe,.32);
    p.roll=.21;
    p.rollX=p.dx; p.rollY=p.dy;
    T.effect(s,'wave',p.x,p.y,s.suit.color,49,.28);
    A.playDash();
    return true;
  }
  function bomb(s) {
    if (!available(s) || s.bombs<=0 || s.bombTime>0) return false;
    s.bombs--;
    s.bombsUsed++;
    s.bombTime=s.suit.id==='gojo' ? 4 : 3;
    s.player.safe=Math.max(s.player.safe,s.bombTime+.35);
    s.ultimateShots=0; s.bombTick=0;
    s.cutin=s.cutIns ? .7 : 0;
    T.clear(s);
    T.effect(s,'wave',s.player.x,s.player.y,s.suit.color,830,.62);
    G.area(s,s.player,900,s.scale*275);
    T.notice(s,s.suit.bomb,s.suit.color);
    A.power();
    A[{interceptor:'playOverdrive', kizaru:'playKizaruWarp', gojo:'playDomainExpansion'}[s.suit.id]]();
    return true;
  }

  function purple(s, power, duration) {
    G.shot(s,'purple',s.player.x,s.player.y-28,0,-345/duration,'#bb58ff',power,58,{pierce:true});
    A.playHollowPurple();
  }
  function use(s,index) {
    const id=s.slots[index];
    if (!available(s) || !id) return false;
    const length=1+.1*s.mods.active+.10*s.talents[2];
    const force=s.scale*(1+.1*s.mods.active);
    const p=s.player;
    const timer={U:1.86,W:8,F:3.2}[id]*length;
    const skill={id,remaining:timer,life:timer,delay:0,step:0,force,x:p.x,y:Math.max(84,p.y-194)};
    s.slots[index]=null;
    s.uses++;
    T.notice(s,s.suit[id] || '특이점 · 극저온 빙결',D.ITEMS[id].color);
    if (id==='U' && s.suit.id==='gojo') {
      purple(s,force*1680,length);
    } else {
      s.skills.push(skill);
      if (id==='F') A.playGojoBlue();
      else if (id==='W') A.playEvolution();
      else if (s.suit.id==='kizaru') A.playKizaruWarp();
      else A.playUnibeam();
    }
    return true;
  }

  function formation(s,skill) {
    const p=s.player, gojo=s.suit.id==='gojo', light=s.suit.id==='kizaru';
    const count=light || gojo ? 2 : 5;
    const points=[];
    for (let i=0;i<count;i++) {
      const a=i*Math.PI*2/count+s.time*2.7;
      const x=p.x+(light ? (i ? 64 : -64) : Math.cos(a)*(gojo?85:62));
      const y=p.y+(light ? 14 : Math.sin(a)*(gojo?85:38));
      points.push({x,y,i});
    }
    return points;
  }
  function wingmen(s,skill) {
    const gojo=s.suit.id==='gojo', light=s.suit.id==='kizaru';
    skill.delay+=gojo ? .62 : .23;
    for (const c of formation(s,skill)) {
      const aim=G.near(s,c);
      if (gojo) {
        const color=c.i ? '#ff3366' : '#59afff';
        const center=aim || c;
        G.beam(s,c,center,color,5,skill.force*37);
        G.area(s,center,90,skill.force*137,.33);
        T.effect(s,'burst',center.x,center.y,color,95,.42);
        if (c.i) A.playGojoRed(); else A.playGojoBlue();
      } else if (light) {
        G.beam(s,c,aim || {x:c.x,y:0},s.suit.color,6,skill.force*52);
      } else {
        G.shot(s,'bolt',c.x,c.y,0,-590,s.suit.color,skill.force*21,4,{home:13});
      }
    }
  }
  function overcharge(s,c) {
    const p=s.player;
    if (s.suit.id==='interceptor') {
      c.delay+=.094;
      G.beam(s,p,{x:p.x,y:-14},'#5dffff',48,c.force*92,.13);
      return;
    }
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
    s.cutin=Math.max(0,s.cutin-dt);
    if (s.bombTime>0) {
      s.bombTime=Math.max(0,s.bombTime-dt);
      s.bombTick-=dt;
      if (s.suit.id==='kizaru') {
        // 50회 × 5발. 렌더링 속도가 바뀌어도 발사 수를 고정한다.
        while (s.bombTick<=0 && s.ultimateShots<250) {
          s.bombTick+=.058;
          for (let i=-2;i<=2;i++) {
            const a=i*.25+.42*Math.sin(s.ultimateShots*.115);
            G.shot(s,'star',s.player.x,s.player.y-8,Math.sin(a)*714,-Math.cos(a)*714,
              '#ffcf28',s.scale*15,5,{home:Math.abs(i)===1 ? 7 : 0});
            s.ultimateShots++;
          }
        }
        if (s.bombTime===0) T.clear(s);
      } else if (s.bombTick<=0) {
        if (s.suit.id==='interceptor') {
          s.bombTick+=.23;
          for (let i=0;i<8;i++) {
            const x=26+i*52;
            G.shot(s,'missile',x,H+5,0,-680,'#ff8c34',s.scale*39,5,{home:6,burst:42});
            T.effect(s,'burst',x,70+(i*97+s.ultimateShots*17)%(H-190),'#ff922a',46,.35);
          }
          s.ultimateShots+=8;
          A.playMissile();
        } else {
          s.bombTick+=.4;
          G.area(s,s.player,900,s.scale*154,.48);
          T.effect(s,'wave',s.player.x,s.player.y,'#9973ff',560,.62);
        }
      }
      if (!s.bombTime && s.suit.id==='gojo') purple(s,s.scale*755,1);
    }
    s.skills=s.skills.filter(c=>{
      c.remaining-=dt; c.delay-=dt;
      if (c.id==='F') G.pull(s,c,176,5,dt);
      if (c.id==='W' && s.suit.id==='gojo') T.clear(s,s.player,85);
      if (c.delay<=0) {
        if (c.id==='W') wingmen(s,c);
        else if (c.id==='U') overcharge(s,c);
        else {
          G.area(s,c,176,c.force*57,.45);
          T.effect(s,'wave',c.x,c.y,'#9764fa',150,.33);
          c.delay+=.27;
        }
        c.step++;
      }
      if (c.id==='F' && c.remaining<=0) {
        G.area(s,c,203,c.force*540,2.2);
        T.clear(s,c,203);
        T.effect(s,'burst',c.x,c.y,'#85edff',198,.66);
        A.playEmp(true);
      }
      return c.remaining>0;
    });
  }
  return {dash,bomb,use,update,formation};
})(window.IronGame);
