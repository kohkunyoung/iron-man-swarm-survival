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
      if (h.kind==='carrier') {
        const u=T.clamp(1-(h.life-elapsed)/h.duration,0,1);
        x=h.start+(h.end-h.start)*u*u*(3-2*u);
      }
      distance=IronGame.Arsenal.separation({x:h.x0,y:h.y0},{x,y:h.y1},{x:px,y:py});
    } else distance=Math.hypot(h.x1-px,h.y1-py);
    const clearance=distance-h.radius-D.CORE;
    return clearance<5 && elapsed>=0 ? 20000-100*clearance : Math.max(0,22-clearance)*25;
  }
  // Pick a keyboard direction by projecting nearby threats over the next 0.24 s.
  // Use only observations available on the current frame. Never modify the ship.
  function steer(x,y) {
    const threats=s.bullets.map(b=>[b.x,b.y,b.vx,b.vy,D.CORE+b.r+4]);
    // A missile crossing the ship can hit before the marked blast.
    for(const h of s.hazards) if(h.ordnance && h.launched && !h.fired && h.kind!=='shell') {
      threats.push([h.x,h.y,(h.x-h.lastX)*120,(h.y-h.lastY)*120,D.CORE+12]);
    }
    for(const e of s.enemies) if(!e.dead && !e.ground && T.distance(e,p)<175) {
      threats.push([e.x,e.y,0,e.kind==='fighter'?178:85,e.r*.77+D.CORE+9]);
    }
    let best=Infinity, move, risk=0;
    for (let dx=-1;dx<=1;dx++) for (let dy=-1;dy<=1;dy++) {
      const speed=323/(Math.hypot(dx,dy)||1);
      let danger=0;
      for(let j=1;j<=8;j++) {
        const t=j*.03;
        if(p.safe>t) continue;
        const px=T.clamp(p.x+t*speed*dx,12,D.WIDTH-12),py=T.clamp(p.y+t*speed*dy,24,D.HEIGHT-23);
        for (const h of s.hazards) danger+=zoneRisk(h,t,px,py)/(j*j);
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
    key('ArrowUp',move[1]<0);key('ArrowDown',move[1]>0);
  }
  const visited=new Set(), warnings=new Set(), summaries=new Set(), ground=new Set();
  const ammo=new Set(), mids=new Set();
  // Seed the test replay only. Actual sorties shuffle independently.
  const random=Math.random;
  let seed=id==='gojo'?73:29;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let kills=0,parts=0,hazards=0,misses=0,totalTime=0,uses=0,formations=0,score=0;
  try {
    for (const [chapter,map] of D.CHAPTERS.entries()) {
      click('#stage-index button[data-stage="'+chapter+'"]');
      click('#btn-start-game');
      s=Game.getState(); p=s.player;
      check(Array.from(document.querySelectorAll('.action:not([hidden]) b'),el=>el.textContent).join('/')===(id==='gojo'?'Q/W/E/R':'Q/W/Ult'),'공통 기술명');
      check(s.suit.id===id && !s.sp && s.power===1 && s.lives===3 && s.map===map,'초기 자원');
      for(let i=0;i<60*1800 && s.mode==='playing';i++){
        check(s.chapter===chapter && s.map===map,'국가 자동 전환');
        visited.add(s.map.code);
        if (s.boss?.mid) mids.add(s.boss.def.id);
        if (['warning','approach','flyby'].includes(s.phase)) warnings.add(s.waveSeed);
        if (s.phase==='clear') {
          summaries.add(s.chapter);
          check(s.summary.rate<=100 && s.summary.score>0,'정산');
        }
        for (const e of s.enemies) if (e.ground) ground.add(e.kind);
        for (const o of s.items) ammo.add(o.id);
        // Prioritize nearby capsules. Don't chase a bouncing item up into a boss.
        const loot=s.items.filter(o=>o.y>D.HEIGHT*.43 && (o.id==='SP' || s.power<s.suit.maxPower))
          .sort((a,b)=>T.distance(a,p)-T.distance(b,p))[0];
        const mark=s.enemies.find(e=>e.cargo && e.y>0 && e.y<p.y);
        const x=loot?.x??s.boss?.x??mark?.x??(D.WIDTH/2+115*Math.sin(s.time*1.3));
        const y=loot?.y??(D.HEIGHT-165);
        if(s.boss?.age>1.1) {
          if(s.sp>=40 && !s.ultimateTime) tap(D.actions(s.suit).length-1);
          else if(s.sp>=20 && !s.skills.length) tap(1);
          else if(s.sp>=10 && !s.skills.some(c=>c.id==='strike')) tap(0);
        }
        steer(x,y);
        tick();
        check(p.x>=12 && p.x<=D.WIDTH-12 && p.y>=24 && p.y<=D.HEIGHT-23 && Number.isFinite(s.score),'좌표·점수');
      }
      for (const code of held) key(code,false);
      check(s.mode==='result' && s.victory && s.settlements===1 && s.defeated.join()===map.bosses.join(),
        map.code+' 단독 임무 실패, 파괴 '+s.defeated+' 잔기 '+s.lives);
      check(document.querySelector('#result-title').textContent===map.code+' MISSION CLEAR','임무 종료');
      kills+=s.kills; parts+=s.parts; misses+=s.misses; hazards+=s.hazardCount;
      totalTime+=s.time; uses+=s.uses; formations+=s.formations; score=Math.max(score,s.score);
      const save=readSave();
      check(save.records[id].total===kills && save.records[id].wins===chapter+1 && save.bestScore===score,'저장');
      click('#btn-result-lobby');
      // Return control between simulated missions so the browser can finish
      // image requests and discard resources from the previous operation.
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  } finally {
    Renderer.renderGame=render;
    Math.random=random;
  }
  check(mids.size===172 && mids.has('usa_apache') && mids.has('usa_sub'),'중간보스 누락');
  check(visited.size===43 && summaries.size===43 && warnings.size===344 &&
    Object.keys(D.BOSSES).every(id=>warnings.has(id)),'43개 작전의 보스·중간보스 소개 누락');
  check(hazards===42*8+7,'국가별 기습 무기 누락 '+hazards);
  check(['turret','gunboat','heavy'].every(k=>ground.has(k)) && formations && parts && uses,'공격 및 보급 누락');
  check(ammo.size===2 && Object.keys(D.ITEMS).every(k=>ammo.has(k)),'캡슐 누락 '+Array.from(ammo));
  return [id,Math.round(totalTime)+'s',kills+' kills',parts+' parts',hazards+' hazards',misses+' misses','43 MISSIONS OK'].join(' ');
}
