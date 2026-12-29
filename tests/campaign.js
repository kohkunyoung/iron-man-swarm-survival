// browser_smoke.py --campaign. 출격과 이동은 실제 입력으로 하고 그림만 간헐적으로 갱신한다.
id => {
  const {Game,Data:D,Renderer,Tactics:T}=IronGame;
  const click=sel=>document.querySelector(sel).click();
  document.querySelectorAll('#suit-index button')[Object.keys(D.SUITS).indexOf(id)].click();
  click('#stage-index button[data-stage="0"]');
  click('#btn-start-game');
  const s=Game.getState(), p=s.player;
  const check=(ok,msg)=>{
    if (!ok) throw Error(id+' '+s.time.toFixed(2)+'s '+s.phase+' '+msg);
  };
  check(s.suit.id===id && s.bombs===2 && s.power===1 && s.lives===3 && s.map.code==='KOR','초기 자원');
  const render=Renderer.renderGame;
  let frames=0;
  Renderer.renderGame=state=>{ if (++frames%600===0) render(state); };
  const held=new Set();
  function key(code,down) {
    if (held.has(code)===down) return;
    document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
    if (down) held.add(code); else held.delete(code);
  }
  function tap(code) { key(code,true);key(code,false); }
  const visited=new Set(), warnings=new Set(), summaries=new Set(), ground=new Set();
  const ammo=new Set();
  function clearLoop() {
    for(let i=0;i<60*900 && s.mode==='playing';i++){
      visited.add(s.map.code);
      if (s.phase==='warning' || s.phase==='flyby') warnings.add(s.waveSeed);
      if (s.phase==='clear') {
        summaries.add(s.chapter);
        check(s.summary.rate<=100 && s.summary.score>0,'정산');
      }
      for (const e of s.enemies) if (e.ground) ground.add(e.kind);
      for (const o of s.items) ammo.add(o.id);
      const loot=s.items.find(o=>o.y>260 && (o.id==='1UP' || o.id==='B' || o.id==='P' && s.power<4 ||
        (!s.sub || s.rank<2 && o.id===s.sub) && D.ITEMS[o.id]?.sub ||
        D.ITEMS[o.id]?.active && s.slots.includes(null)));
      const x=loot?.x??(s.boss?s.boss.x:D.WIDTH/2+116*Math.sin(s.time*1.3)), y=loot?.y??(D.HEIGHT-160);
      if (!p.safe && s.bullets.some(t=>T.distance(t,p)<28)) tap(p.cool?'KeyQ':'KeyX');
      if (s.boss?.age>1.1) {
        if (s.slots[0]) tap('KeyE');
        if (s.slots[1]) tap('KeyR');
      }
      key('ArrowLeft',p.x>x+4); key('ArrowRight',p.x<x-4);
      key('ArrowUp',p.y>y+5); key('ArrowDown',p.y<y-5);
      tick();
      check(p.x>=12 && p.x<=D.WIDTH-12 && p.y>=24 && p.y<=D.HEIGHT-23 && Number.isFinite(s.score),'좌표·점수');
    }
  }
  clearLoop();
  check(s.mode==='result' && s.victory && s.cleared===1 && s.defeated.at(-1)==='isr_ironbeam','1CC 실패');
  check(visited.size===7 && summaries.size===7 && warnings.size===16 && new Set(s.defeated).size===16,'7개국·16기함 누락');
  check(s.hazardCount>=28,'국가별 기습 무기 누락 '+s.hazardCount);
  check(['turret','train','gunboat','heavy'].every(k=>ground.has(k)) && s.formations && s.parts && s.uses && s.bombsUsed && s.gold,'공격 및 보급 누락');
  check(Object.keys(D.ITEMS).every(k=>ammo.has(k)),'캡슐 누락 '+Array.from(ammo));
  const first=readSave();
  check(first.records[id].total===s.kills && first.records[id].wins===1,'첫 정산');
  check(first.bestScore===s.score && document.querySelector('#result-title').textContent.includes('1CC'),'기록');
  const stats=[id,Math.round(s.time)+'s',s.kills+' kills',s.parts+' parts',s.hazardCount+' hazards',s.misses+' misses'];
  const speed=s.speed;
  click('#btn-loop');
  check(s.loop===2 && !s.chapter && s.speed>speed && s.mode==='playing','고속 2주차 진입');
  for (const code of held) key(code,false);
  if (id==='gojo') {
    clearLoop();
    check(s.victory && s.cleared===2 && s.defeated.length===32,'2-ALL 실패');
    check(document.querySelector('#result-title').textContent==='2-ALL','2-ALL 결과');
    check(readSave().records[id].loop===2 && readSave().records[id].wins===1,'루프 기록');
    stats.push('2-ALL '+Math.round(s.time)+'s');
    click('#btn-loop');
    check(s.loop===3 && s.mode==='playing','3주차 재출격');
    for (const code of held) key(code,false);
  }
  tick(150);
  check(s.enemies.length>0 && s.scroll>0,'루프 편대');
  for (let i=0;i<16 && s.mode==='playing';i++) {
    p.safe=0;
    s.bullets.push({x:p.x,y:p.y,vx:0,vy:0,r:4});
    tick();
  }
  const end=readSave();
  check(s.mode==='result' && !s.victory && end.records[id].total===s.kills,'루프 종료');
  check(end.records[id].wins===1,'정산 중복');
  return stats.join(' ')+' 1CC / LOOP OK';
}
