// browser_smoke.py --campaign. 출격과 이동은 실제 입력으로 하고 그림만 간헐적으로 갱신한다.
async id => {
  const {Game,Data:D,Renderer,Tactics:T}=IronGame;
  const click=sel=>document.querySelector(sel).click();
  document.querySelectorAll('#suit-index button')[Object.keys(D.SUITS).indexOf(id)].click();
  let s,p;
  const check=(ok,msg)=>{
    if (!ok) throw Error(id+' '+s.time.toFixed(2)+'s '+s.phase+' '+msg);
  };
  const render=Renderer.renderGame;
  let frames=0;
  Renderer.renderGame=state=>{ if (++frames%2400===0) render(state); };
  const held=new Set();
  function key(code,down) {
    if (held.has(code)===down) return;
    document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
    if (down) held.add(code); else held.delete(code);
  }
  function tap(index) { const code='Key'+D.actions(s.suit)[index].key; key(code,true);key(code,false); }
  // A telegraphed explosion stays dangerous even after its projectile vanishes.
  // Evaluate the marked circle or beam at the time we'd reach this position.
  function zoneRisk(h,t,px,py) {
    if (!h.radius) return 0;
    const impact=h.fired?0:Math.max(0,h.warn)+(h.ordnance?h.flight*(1-h.travel):0);
    const elapsed=t-impact;
    if (elapsed<-.15 || elapsed>h.life) return 0;
    let distance;
    if (h.line || h.kind==='carrier') {
      let x=h.x1;
      if (h.kind==='carrier' || h.sweep) {
        const u=T.clamp(1-(h.life-elapsed)/h.duration,0,1);
        const shift=u*u*(3-2*u);
        x=h.sweep?h.base+h.sweep*shift:h.start+(h.end-h.start)*shift;
      }
      distance=IronGame.Arsenal.separation({x:h.x0,y:h.y0},{x,y:h.y1},{x:px,y:py});
    } else distance=Math.hypot(h.x1-px,h.y1-py);
    const clearance=distance-h.radius-D.CORE;
    return clearance<5 && elapsed>=0 ? 20000-100*clearance : Math.max(0,22-clearance)*25;
  }
  // Pick a keyboard direction by projecting nearby threats over the next 0.24 s.
  // Use only observations available on the current frame. Never modify the ship.
  function steer(x,y) {
    const threats=[];
    for(const b of s.bullets) {
      if (Math.abs(b.x-p.x)>114+.25*Math.abs(b.vx) || Math.abs(b.y-p.y)>114+.25*Math.abs(b.vy)) continue;
      threats.push([b.x,b.y,b.vx,b.vy,D.CORE+b.r+4]);
    }
    const zones=s.hazards.filter(h=>h.radius);
    // A missile crossing the ship can hit before the marked blast.
    for(const h of s.hazards) if(D.flightContact(h) && h.launched && !h.fired) {
      threats.push([h.x,h.y,(h.x-h.lastX)*120,(h.y-h.lastY)*120,D.CORE+12]);
    }
    for (const e of s.enemies) {
      if (e.dead || e.ground || e.cloak) continue;
      if (e.lock) {
        const a=e.lock, dt=Math.max(0,a.wait)+a.travel*(1-a.u);
        zones.push({warn:dt,radius:a.r,x1:a.x,y1:a.y,life:.21});
        if (dt<.42) threats.push([e.x,e.y,(a.x-e.x)/dt,(a.y-e.y)/dt,e.r*.77+D.CORE+8]);
      } else if (T.distance(e,p)<221) {
        threats.push([e.x,e.y,0,e.speed || (e.kind==='fighter'?178:85),e.r*.77+D.CORE+9]);
      }
    }
    if (s.boss && !s.boss.cloak) for(const part of s.boss.parts) {
      for(const port of part.ports) if (!part.dead && T.distance(p,port)<156)
        threats.push([port.x,port.y,0,0,part.r+D.CORE+16]);
    }
    let best=Infinity, move, risk=0;
    for (let dx=-1;dx<=1;dx++) for (let dy=-1;dy<=1;dy++) {
      const speed=323/(Math.hypot(dx,dy)||1);
      let danger=0;
      for(let j=1;j<=8;j++) {
        const t=j*.03;
        if(p.safe>t) continue;
        const px=T.clamp(p.x+t*speed*dx,12,D.WIDTH-12),py=T.clamp(p.y+t*speed*dy,24,D.HEIGHT-23);
        for (const h of zones) danger+=zoneRisk(h,t,px,py)/(j*j);
        for (const [bx,by,vx,vy,r] of threats) {
          const a=bx+t*vx-px,b=by+t*vy-py;
          const u=(a*a+b*b)/(r*r);
          if(u<4) danger+=(u<1?20000:4)*(4-u)/(j*j);
        }
      }
      const cost=danger+Math.hypot(p.x+dx*speed/60-x,p.y+dy*speed/60-y);
      if (cost<best) { best=cost;move=[dx,dy];risk=danger; }
    }
    if(risk>500) tap(D.actions(s.suit).length-1);
    key('ArrowLeft',move[0]<0);key('ArrowRight',move[0]>0);
    const vertical=D.reversed(s)?-move[1]:move[1];
    key('ArrowUp',vertical<0);key('ArrowDown',vertical>0);
  }
  const flights=new Set();
  function fly(f) {
    const {Passage:F}=IronGame,w=D.WIDTH,h=D.HEIGHT;
    let x=w*.5,y=h*.73;
    if (f.id==='reentry') {
      x=w*(f.bands.find(b=>!b.resolved)?.gap??.5);y=p.y;
    }
    if (f.id==='inlet') x=w*(f.gates.find(n=>!n.resolved)?.u??.5);
    if (f.id==='pursuit') x=F.wake(f,p.y).x;
    if (f.id==='lights') {
      const lamp=f.spots.find(n=>!n.resolved);
      x=lamp?w*(lamp.u>.5?.127:.873):w*.5;
      y=h*.64;
    }
    if (f.id==='orbit') {
      if (f.age<3) ({x,y}=F.ship(s).port);
      else if (f.age>12.65 && f.age<17.37) x=F.satellite(f).x;
      else {
        const n=f.rocks.find(n=>!n.resolved);
        if(n) x=w*(n.u>.5?.21:.79);
      }
    }
    key('ArrowLeft',p.x-x>3);key('ArrowRight',x-p.x>3);
    key('ArrowUp',p.y-y>3);key('ArrowDown',y-p.y>3);
    flights.add(f.id);
  }
  const visited=new Set(), warnings=new Set(), summaries=new Set(), ground=new Set();
  let rear=false;
  const ammo=new Set(), mids=new Set();
  // Seed the test replay only. Actual sorties shuffle independently.
  const random=Math.random;
  let seed=id==='gojo'?73:29;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let continues=0,criticals=0,kills=0,parts=0,hazards=0,misses=0,totalTime=0,uses=0,formations=0;
  try {
    for (const [chapter,map] of D.CHAPTERS.entries()) {
      if (map.code!=='USA') continue;
      click('#btn-pilot-confirm');
      click('#btn-start-game');
      while (Game.getState().mode==='loading' && document.querySelector('#btn-load-retry').hidden)
        await new Promise(resolve=>requestAnimationFrame(resolve));
      s=Game.getState(); p=s.player;
      check(Array.from(document.querySelectorAll('.action:not([hidden]) b'),el=>el.textContent).join('/')===(id==='gojo'?'Q/W/E/R':id==='kizaru'?'Q/W/E/Ult':'Q/W/Ult'),'공통 기술명');
      check(s.suit.id===id && !s.sp && s.power===1 && s.lives===3 && s.map===map,'초기 자원');
      for(let i=0;i<60*1800 && s.mode==='playing';i++){
        check(s.chapter===chapter && s.map===map,'국가 자동 전환');
        visited.add(s.map.code);
        if (s.boss?.mid) mids.add(s.boss.def.id);
        if (['warning','approach','flyby'].includes(s.phase)) warnings.add(s.waveSeed);
        if (s.phase==='clear') {
          summaries.add(s.chapter);
          check(s.midKills===13 && s.defeated.length===5 && s.splits.length===4,'캠페인 보스 및 구간 집계');
          check(s.splits.reduce((a,b)=>a+b.hits,0)===s.misses,'전장별 피격 합계');
          check(s.summary.rate<=100 && s.summary.elapsed===s.elapsed && s.elapsed>=166,'정산');
        }
        for (const e of s.enemies) if (e.ground) ground.add(e.kind);
        for (const o of s.items) ammo.add(o.id);
        // Prioritize nearby capsules. Don't chase a bouncing item up into a boss.
        const loot=s.items.filter(o=>o.y>D.HEIGHT*.43 && (o.id==='SP' || s.power<s.suit.maxPower))
          .sort((a,b)=>T.distance(a,p)-T.distance(b,p))[0];
        const mark=s.enemies.find(e=>e.cargo==='P' && e.y>0 && e.y<p.y) ||
          s.enemies.find(e=>e.cargo && e.y>0 && e.y<p.y);
        const link=s.story?.link;
        const track=link && !link.done && s.boss && link.age>1;
        const x=track?link.x:loot?.x??s.boss?.x??mark?.x??(D.WIDTH/2+115*Math.sin(s.time*1.3));
        const y=track?link.y:loot?.y??(D.HEIGHT-165);
        if (D.reversed(s)) {
          check((s.boss||s.falling).def.id==='usa_raptor_mid','Unexpected reverse');
          rear=true;
        }
        if(s.boss?.age>1.1 && !s.boss.cloak && !(link && !link.done)) {
          if(id==='gojo' && s.stasis>2.25 && Math.abs(s.boss.x-s.player.x)<48 && s.sp>=30) tap(2);
          if(s.sp>=40 && !s.ultimateTime) tap(D.actions(s.suit).length-1);
          else if(s.sp>=20 && !s.skills.length) tap(1);
          else if(s.sp>=10 && !s.skills.some(c=>c.id==='strike')) tap(0);
        }
        if (s.passage) {
          check(!s.boss && !s.shots.length && !s.skills.length && !s.bullets.length && !s.mission && !s.settlements,'비행 중 교전 또는 정산');
          fly(s.passage);
        } else steer(x,y);
        tick();
        if (s.mode==='result' && !s.victory) {
          // Continue is a real result-screen control. It must keep the
          // current operation and damage, and grant 80 SP on each revive.
          check(s.continues<12 && !document.querySelector('#btn-continue').hidden,'재개 불가 '+map.code);
          const {waveSeed,boss,power,sp,kills,elapsed,continues}=s;
          const core=boss?.parts[3].hp;
          for (const code of held) key(code,false);
          click('#btn-continue');
          check(Game.getState()===s && s.mode==='playing' && s.lives===3 && s.continues===continues+1 &&
            s.waveSeed===waveSeed && s.boss===boss && boss?.parts[3].hp===core &&
            s.sp===Math.min(D.SP_CAP,sp+D.REVIVE_SP) && s.power===power && s.kills===kills && s.elapsed===elapsed,'이어하기');
        }
        check(p.x>=12 && p.x<=D.WIDTH-12 && p.y>=24 && p.y<=D.HEIGHT-23 && Number.isFinite(s.elapsed) && !('score' in s),'좌표·비행시간');
      }
      for (const code of held) key(code,false);
      check(s.mode==='result' && s.victory && s.settlements===1 && s.defeated.join()===map.bosses.concat('usa_af1').join(),
        map.code+' 단독 임무 실패, 파괴 '+s.defeated+' 잔기 '+s.lives);
      check(flights.size===5 && s.traces.map(t=>t.id).join()==='inlet,pursuit,lights,orbit,reentry' &&
          s.traces.every(t=>t.score>0 && t.score<=t.goal),'미니게임 '+JSON.stringify(s.traces));
      check(document.querySelector('#result-title').textContent==='MISSION CLEAR','임무 종료');
      check(s.story.attempted.join('/')==='ito/lin/tower' && s.story.secured.length>=1,'구조 교신 누락');
      check(s.story.log.length<140 && s.story.log.some(([name])=>name==='YUN · TAPE'),'교신 기록 오류');
      check(document.querySelector('.outcome b')?.textContent.includes(IronGame.Crisis.ending(s.story)[0]),'증언별 결말');
      kills+=s.kills; parts+=s.parts; misses+=s.misses; hazards+=s.hazardCount;
      continues+=s.continues; criticals+=s.criticals;
      totalTime+=s.elapsed; uses+=s.uses; formations+=s.formations;
      const save=readSave();
      const book=IronGame.Progression.history(save);
      check(book.points.length===5 && book.points.every(Boolean) && book.complete && book.active===0,'작전 진행 저장');
      check(book.points[4].secured.join()===s.story.secured.join() && book.points[4].traces.length===5,'대서양 자동 저장');
      check(save.records[id].total===kills && save.records[id].wins===1 && IronGame.Progression.best(save)===s.elapsed,'저장');
      click('#btn-result-lobby');
      // Return control between simulated missions so the browser can finish
      // image requests and discard resources from the previous operation.
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  } finally {
    Renderer.renderGame=render;
    Math.random=random;
  }
  check(rear,'Missing rear ambush');
  check(mids.size===13 && mids.has('trident') && mids.has('usa_apache') && mids.has('usa_sub'),'중간보스 누락');
  check(visited.size===1 && summaries.size===1 && warnings.size===18 && warnings.has('usa_af1') &&
    D.CHAPTERS[1].sectors.flatMap(D.encounters).every(id=>warnings.has(id)),'캠페인 소개 누락');
  check(hazards===16,'기습 무기 누락 '+hazards);
  check(['turret','gunboat','heavy'].every(k=>ground.has(k)) && formations && parts && uses,'공격 및 보급 누락');
  check(criticals>100,'크리티컬 미발동');
  check(ammo.size===2 && Object.keys(D.ITEMS).every(k=>ammo.has(k)),'캡슐 누락 '+Array.from(ammo));
  return [id,Math.round(totalTime)+'s',kills+' kills',parts+' parts',hazards+' hazards',misses+' misses',continues+' continues',criticals+' crits',s.traces.map(t=>t.score+'/'+t.goal).join(' ')+' objectives',s.story.secured.join('/')+' witnesses','WWIII OK'].join(' ');
}
