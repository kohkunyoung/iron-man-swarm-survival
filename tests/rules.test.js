'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','progression','audio','tactics','arsenal','abilities','campaign']) {
  require('../js/'+file+'.js');
}
const {Data:D,Progression:P,Tactics:T,Campaign:C,Arsenal:G,Abilities:A}=IronGame;
const fresh=(selectedSuit='kizaru',selectedStage=0)=>C.start(P.load({selectedSuit,selectedStage}));
const get=(s,id,age=0)=>T.pickup(s,{id,age,x:123,y:222});
function target(s,x=210,y=200) {
  const t=C.spawn(s,'heavy',x,y);
  t.hp=100000;
  return t;
}
function boss(s,id='kor_aegis') {
  s.waveSeed=id;
  const b=C.spawnBoss(s);
  b.age=1.2;
  C.locate(b);
  return b;
}
function bullet(s,dx,dy=0,vx=0,vy=0) {
  s.bullets.push({x:s.player.x+dx,y:s.player.y+dy,vx,vy,r:4});
}

test('저장 키 하위 호환 보존, 아이언맨 제거 이관, 스테이지 선택 저장 및 순수 실력 초기 조건',()=>{
  assert.equal(D.CONFIG.saveKey,'ironman_swarm_save_v1');
  assert.deepEqual(Object.keys(D.SUITS),['kizaru','gojo']);
  assert.ok(!('SHOP_UPGRADES' in D) && !('S' in D.ITEMS));
  const save=P.load({credits:950,bestKills:123,bestTime:221.2,highScore:500,selectedSuit:'interceptor',
    selectedStage:4,difficulty:'overload',muted:true,cutIns:false,music:39,opacity:55,sfx:44,reducedEffects:true,
    upgrades:{magnet:4,damage:5,cooldown:2,startCredit:5,moveSpeed:3,maxHp:2},
    records:{gojo:{total:1200,wins:3,other:true}}});
  assert.equal(save.selectedSuit,'kizaru');
  assert.equal(save.selectedStage,4);
  assert.deepEqual(save.unlockedSuits,['kizaru','gojo']);
  assert.equal(save.bestScore,500);
  assert.equal(save.credits,950);
  assert.equal(save.upgrades.damage,5);
  assert.ok(save.muted && save.reducedEffects && !save.cutIns && save.records.gojo.other);
  const s=C.start(P.load(JSON.parse(JSON.stringify(save))));
  assert.deepEqual([s.lives,s.power,s.bombs,s.chapter,C.stepOf(s)],[3,1,2,4,0]);
  assert.equal(s.map.code,'RUS');
  assert.equal(s.scale,1);
  assert.equal(P.load({selectedStage:99}).selectedStage,0);
});

test('작은 판정점과 한 발당 한 번의 그레이즈, 10회 연사 가속',()=>{
  const s=fresh();
  s.player.safe=0;
  bullet(s,10);
  C.advance(s,.1);
  assert.deepEqual([s.grazes,s.lives,s.chain,s.special,s.score],[1,3,1,10,100]);
  for(let k=0;k<9;k++) bullet(s,19);
  C.advance(s,.05);
  assert.ok(s.boost>3.9 && s.special===0);
  bullet(s,9);
  C.advance(s,.05);
  assert.equal(s.lives,2);
  assert.equal(s.grazes,10);
  const direct=fresh();
  direct.player.safe=0;
  bullet(direct,0,-26,0,310);
  C.advance(direct,.12);
  assert.equal(direct.grazes,0);
  assert.equal(direct.lives,2);
});

test('피격 시 주변 소거, 1단계 하락, 재진입 무적, 예비기 0 다음 피격에 종료',()=>{
  const s=fresh();
  s.power=4;
  bullet(s,2); bullet(s,15); bullet(s,0,-300);
  s.player.safe=0;
  C.advance(s,.01);
  assert.deepEqual([s.lives,s.power,s.bullets.length],[2,3,1]);
  assert.ok(s.player.entry && s.player.safe>2);
  T.damagePlayer(s);
  assert.equal(s.lives,2);
  for(const lives of [1,0]){
    s.player.safe=0; T.damagePlayer(s);
    assert.equal(s.lives,lives); assert.equal(s.mode,'playing');
  }
  s.player.safe=0; T.damagePlayer(s);
  assert.equal(s.power,1); assert.equal(s.mode,'result');
});

test('정밀 이동과 배럴 롤은 범위를 지키며 정지 중 시간이 흐르지 않는다',()=>{
  const s=fresh(), start=s.player.x;
  C.advance(s,.2,{x:1,y:0,precision:true});
  assert.ok(Math.abs(s.player.x-start-24.6)<.001);
  assert.ok(A.dash(s)); assert.ok(!A.dash(s));
  C.advance(s,.1);
  assert.ok(s.player.x>start+70 && s.player.safe>0);
  T.move(s,1000,-1000);
  assert.deepEqual([s.player.x,s.player.y],[D.WIDTH-12,24]);
  s.mode='paused';
  const time=s.time;
  C.advance(s,5);
  assert.equal(s.time,time);
  assert.ok(!A.bomb(s));
});

test('P는 주포·호위기 탄 수와 위력을 올리며 최대에서 5000점',()=>{
  const s=fresh();
  let count=0,damage=0;
  for (const power of [1,2,3,4]) {
    s.shots=[]; s.fire=0; s.volley=2;
    G.update(s,.001);
    assert.equal(s.power,power);
    const total=s.shots.reduce((n,b)=>n+b.amount,0);
    assert.ok(s.shots.length>count && total>damage);
    count=s.shots.length; damage=total;
    get(s,'P');
  }
  assert.deepEqual([s.power,s.score],[4,5000]);
});

test('원거리 서브 캡슐(M/L/E) 벽 반사·진화·교체 및 회전 배리어(S) 비활성화',()=>{
  const s=fresh();
  assert.equal(get(s,'S'),false);
  const cap=T.drop(s,'M',400,700);
  cap.vx=100; cap.vy=180;
  T.drift(s,.22);
  assert.ok(cap.vx<0 && cap.vy<0);
  for (const id of 'MLE') {
    get(s,id);
    assert.equal(s.rank,1); assert.equal(s.sub,id);
    get(s,'P'); get(s,id);
    assert.equal(s.rank,2);
  }
});

test('발키리 다연장 유도와 융단 폭격, 광자 격자와 연쇄',()=>{
  const s=fresh();
  const e=target(s,210,s.player.y-190);
  get(s,'M');get(s,'M');G.update(s,.01);
  assert.equal(s.shots.filter(b=>b.kind==='missile' && b.home).length,8);
  assert.ok(e.hp<100000);
  const health=e.hp;
  get(s,'L');get(s,'L');G.update(s,.01);
  assert.ok(s.effects.filter(f=>f.kind==='beam').length>=8);
  assert.ok(e.hp<health);
});

test('EMP 방전 충격파 마비와 진화 감응 폭풍 탄막 소거·중력 압축탄',()=>{
  const s=fresh();
  const e=target(s,s.player.x+54,s.player.y-92);
  get(s,'E');get(s,'E');bullet(s,104);bullet(s,0,-310);G.update(s,.01);
  assert.ok(e.stun>1 && s.shots.some(b=>b.kind==='gravity'));
  assert.equal(s.bullets.length,1);
});

test('전술 슬롯 2칸을 독립적으로 사용한다. 가득 차면 캡슐 유지',()=>{
  const s=fresh();
  get(s,'U');get(s,'W');T.drop(s,'F',s.player.x,s.player.y);
  T.drift(s,.01);
  assert.deepEqual(s.slots,['U','W']);
  assert.equal(s.items.length,1);
  assert.ok(A.use(s,1)); assert.ok(!A.use(s,1));
  T.drift(s,.01); assert.deepEqual(s.slots,['U','F']);
  assert.ok(A.use(s,1));
  const e=target(s,332,s.player.y-210);
  A.update(s,.1);
  assert.ok(e.x<332 && e.stun>0);
  for(let i=0;i<33;i++) A.update(s,.1);
  assert.ok(e.stun>2 && s.skills.every(f=>f.id!=='F'));
});

test('키자루·고죠 캐릭터별 U 오버차지, 벽면 굴절, 탄막 소거와 W 편대',()=>{
  for (const id of Object.keys(D.SUITS)) {
    const s=fresh(id);
    const t=target(s);
    get(s,'U');get(s,'W');
    bullet(s,0,-50);
    A.use(s,0);A.use(s,1);A.update(s,.01);G.update(s,.01);
    const wing=s.skills.find(k=>k.id==='W');
    assert.equal(A.formation(s,wing).length,2);
    if (id==='kizaru') {
      assert.ok(s.effects.some(e=>e.kind==='slash'));
      assert.ok(s.effects.some(e=>e.end?.x===0) && s.effects.some(e=>e.end?.x===D.WIDTH));
    }
    if (id==='gojo') {
      assert.ok(s.shots.some(b=>b.kind==='purple'));
      assert.equal(s.bullets.length,0);
      assert.ok(s.effects.filter(e=>e.kind==='burst').length>=2);
    }
    assert.ok(t.hp<100000);
    assert.deepEqual(s.slots,[null,null]);
  }
});

test('B 5개 상한, 전 화면 소거·무적, 팔척경공옥 250발과 무량공처',()=>{
  for (const id of Object.keys(D.SUITS)) {
    const s=fresh(id);
    for (let i=0;i<5;i++) get(s,'B');
    bullet(s,0,-550); bullet(s,15);
    assert.equal(s.bombs,5);
    assert.ok(A.bomb(s)); assert.ok(!A.bomb(s));
    assert.ok(s.player.safe>3 && !s.bullets.length && s.bombs===4);
    C.advance(s,1);
    if (id==='gojo') assert.ok(s.scroll===0 && s.enemies.every(t=>t.age===0));
    C.advance(s,3.12);
    assert.ok(!s.bombTime);
    if (id==='kizaru') assert.equal(s.ultimateShots,250);
    if (id==='gojo') assert.ok(s.shots.some(b=>b.kind==='purple'));
  }
});

test('7개국 고유 실전 기습 무기(현무-V·ARRW·레일건·DF-17·지르콘·타우러스·아이언빔) 예고 및 탄막 발동',()=>{
  for (let idx=0; idx<D.CHAPTERS.length; idx++) {
    const s=fresh('kizaru',idx);
    s.enemies=[]; s.bullets=[];
    C.launchHazard(s,0);
    assert.ok(s.hazards.length>=1 && s.hazards.every(h=>!h.fired));
    C.advance(s,.95);
    assert.ok(s.bullets.length>=3,'기습 무기 탄막 누락: '+s.map.code);
    C.launchHazard(s,1);
    assert.ok(A.bomb(s));
    assert.equal(s.hazards.length,0);
  }
});

test('골드바 5단 점수 보상과 놓침·어두운 획득 시 초기화',()=>{
  const s=fresh();
  for (const value of [200,500,1000,2000,5000]) {
    const old=s.score;
    get(s,'gold');
    assert.equal(s.score-old,value);
  }
  assert.equal(s.stage.chain,5);assert.equal(s.bestChain,5);
  get(s,'gold',.58); assert.equal(s.medal,0);
  get(s,'gold'); T.drop(s,'gold',12,600).life=.001;
  T.drift(s,.01); assert.equal(s.medal,0);
  T.points(s,200000);
  assert.equal(s.items[0].id,'1UP');
  get(s,'1UP');assert.equal(s.lives,4);
});

test('편대 전멸과 중형기 보급, 지상 전력은 배경과 등속',()=>{
  const s=fresh();
  C.advance(s,.1);
  const formation=s.enemies.slice();
  for (const e of formation) T.hit(s,e,99999);
  assert.equal(s.formations,1);
  assert.equal(s.items[0].id,'P');
  const ground=C.spawn(s,'train',60,0);
  const start=s.scroll;
  C.advance(s,.5);
  assert.ok(Math.abs(ground.y-(s.scroll-start))<1e-6);
  const heavy=C.spawn(s,'heavy',121,80,{cargo:'L'});
  T.hit(s,heavy,99999);
  assert.ok(s.items.some(i=>i.id==='gold') && s.items.some(i=>i.id==='L'));
});

test('X 위치 사격으로 기함 좌우 무장·추진기를 개별 봉인하고 코어를 노출시킨다',()=>{
  const s=fresh(), b=boss(s,'jpn_asev');
  const [left,right,engine,core]=b.parts;
  const fireAt=(x,dmg)=>G.beam(s,{x,y:600},{x,y:0},'#fff',3,dmg);
  fireAt(left.x,left.max);
  assert.ok(left.dead && !right.dead && !engine.dead && !core.dead);
  C.salvo(s,b);
  assert.ok(!s.bullets.some(t=>t.x===left.x) && s.bullets.some(t=>t.x===right.x));
  fireAt(right.x,right.max);
  fireAt(engine.ports[1].x,engine.max);
  assert.ok(engine.dead && right.dead && !core.dead);
  assert.deepEqual(s.items.filter(i=>i.id!=='gold').map(i=>i.id),['U','W','F','1UP']);
  fireAt(core.x,core.max*.3);
  assert.ok(b.exposed && b.shed>0);
  fireAt(core.x,core.max);
  assert.ok(b.dead && !s.bullets.length);
});

test('선택 국가부터 7개국 16종 기함 순회 정산, 1CC 이후 루프 증가와 중복 정산 방지',()=>{
  const s=fresh('kizaru',3), save=P.load({selectedStage:3});
  assert.equal(D.CHAPTERS.length,7);
  assert.equal(new Set(D.CHAPTERS.flatMap(c=>c.bosses)).size,16);
  assert.equal(D.BOSSES.kor_aegis.hp,6200);
  assert.equal(D.BOSSES.isr_ironbeam.hp,216000);
  // 시작 국가가 CHN(3)일 때 마지막 7번째 전장은 JPN(2)이다.
  s.chapter=2; s.map=D.CHAPTERS[2]; s.encounter=1;
  const b=boss(s,'jpn_asev');
  T.hit(s,b.parts[3],999999);T.hit(s,b.parts[3],999999);
  C.advance(s,1.3);
  assert.equal(s.phase,'clear');
  assert.equal(s.summary.bonus,10000);
  assert.equal(s.summary.rate,100);
  C.advance(s,4);
  P.bank(s,save);
  const v=s.speed;
  assert.ok(s.victory && s.cleared===1 && C.nextLoop(s));
  assert.ok(s.loop===2 && s.chapter===3 && s.speed>v);
  P.bank(s,save);
  assert.equal(save.records.kizaru.wins,1);
});

function usaEncounter(index,cutIns=true) {
  const s=fresh('kizaru',1);
  s.cutIns=cutIns;
  for (let i=0;i<index;i++) {
    const b=C.spawnBoss(s);
    T.hit(s,b.parts[3],1e9); T.hit(s,b.parts[3],1e9);
    C.advance(s,3.75);
  }
  return s;
}

test('미국 첫 출격과 순회 중 내구도, 전장 4개와 보급·공격 모델',()=>{
  const models=new Set();
  const route=D.CHAPTERS[1].bosses;
  assert.deepEqual(route,['usa_abrams','usa_ford','usa_raider','usa_f47']);
  for (let i=0;i<4;i++) {
    const s=usaEncounter(i);
    assert.equal(s.waveSeed,route[i]);
    assert.equal(s.sector.art,['usa','usa_harbor','usa_air','usa_sky'][i]);
    assert.ok(s.speed>fresh().speed);
    s.player.safe=25;
    for (let j=0;j<75;j++) {
      C.advance(s,.1);
      for(const e of s.enemies) {
        models.add(e.model);
        if (i===3 && e.model==='cargo') assert.equal(e.cargo,'B');
      }
    }
    assert.equal(s.hazardCount,1);
    const b=C.spawnBoss(s);
    assert.ok(Number.isFinite(b.parts[3].hp) && b.def.hp===s.sector.floor);
    s.startStage=0; s.scale=D.STAGE_SCALES[1];
    assert.equal(C.spawnBoss(s).def.hp,D.BOSSES[route[i]].hp);
  }
  assert.deepEqual([...models].sort(),['bradley','burke','cargo','hornet','raptor','stryker','valkyrie']);
});

test('주포 예고 후 발사, 포드 사출대 및 B-21 교차탄의 개별 봉인',()=>{
  const s=usaEncounter(0);
  const b=boss(s,s.waveSeed);
  C.salvo(s,b);
  assert.equal(s.hazards[0].kind,'cannon');
  C.advance(s,.91);
  assert.equal(s.hazards[0].fired,false);
  C.advance(s,.07);
  assert.ok(s.hazards[0].fired && s.bullets.filter(t=>Math.hypot(t.vx,t.vy)>500).length===6);
  const sea=usaEncounter(1);
  const carrier=boss(sea,sea.waveSeed);
  T.hit(sea,carrier.parts[0],1e6);
  C.salvo(sea,carrier);
  assert.ok(!sea.enemies.some(e=>e.launched));
  C.salvo(sea,carrier);
  assert.ok(sea.enemies.some(e=>e.model==='hornet' && e.side===1 && e.launched));
  const air=usaEncounter(2);
  const wing=boss(air,air.waveSeed);
  C.salvo(air,wing);
  assert.equal(air.hazards.length,2);
  T.hit(air,wing.parts[1],1e6);
  C.advance(air,.81);
  assert.equal(air.hazards.length,1);
  assert.equal(air.bullets.filter(t=>t.kind==='cross').length,9);
});

test('F-47 그림자 연출에서 전투·입력·보급 시간 정지 및 전투 인계, 컷인 끄기',()=>{
  for (const cutIns of [true,false]) {
    const s=usaEncounter(3,cutIns);
    s.player.safe=30;
    C.advance(s,9.2);
    if (cutIns) {
      assert.equal(s.phase,'flyby');
      assert.ok(!s.boss && !s.hazards.length && !s.shots.length && !s.bullets.length && !s.enemies.length);
      s.slots[0]='U';
      assert.ok(!A.bomb(s) && !A.dash(s) && !A.use(s,0));
      const item=T.drop(s,'B',60,40), p={...s.player};
      T.move(s,32,11);
      const t=s.clock;
      s.mode='paused'; C.advance(s,2); assert.equal(s.clock,t);
      s.mode='playing'; C.advance(s,6.8,{x:1,y:0});
      assert.deepEqual(s.player,p);
      assert.equal(item.age,0);
      assert.equal(s.phase,'flyby');
      C.advance(s,.24);
    } else {
      assert.equal(s.phase,'warning');
      C.advance(s,2.1);
    }
    assert.equal(s.phase,'boss');
    assert.equal(s.boss.def.id,'usa_f47');
    assert.ok(s.boss.width>=D.WIDTH*.9);
  }
});

test('F-47 직선 돌진과 호위기 출격, 시차 교차 예고, 폭탄 소거 및 미국 정산',()=>{
  const s=usaEncounter(3);
  const b=boss(s,s.waveSeed), core=b.parts[3];
  s.player.safe=5;
  C.salvo(s,b);
  assert.equal(b.phase,1);
  C.advance(s,.9);
  assert.ok(b.dashing && !T.live(s).includes(core));
  C.advance(s,.61);
  assert.ok(!b.dashing && T.live(s).includes(core));
  T.hit(s,core,core.max*.3);
  C.salvo(s,b);
  assert.equal(b.phase,2);
  assert.equal(s.enemies.filter(e=>e.launched && e.model==='valkyrie').length,2);
  T.hit(s,core,core.max*.39);
  C.salvo(s,b);
  assert.equal(b.phase,3);
  const [first,second]=s.hazards;
  assert.ok(first.x0===second.x1 && second.warn-first.warn>.57);
  assert.ok(A.bomb(s));
  assert.ok(!s.bullets.length && !s.hazards.length);
  T.hit(s,core,1e9); C.advance(s,4.65);
  assert.equal(s.phase,'clear');
  assert.deepEqual(s.defeated,D.CHAPTERS[1].bosses);
  C.advance(s,4);
  assert.equal(s.map.code,'JPN');
  assert.equal(s.sector,undefined);
  assert.equal(s.speed,1);
});

test('US sector titles, hitstop, slow motion, recovery and departure use separate clocks',()=>{
  const us=fresh('kizaru',1);
  assert.deepEqual(us.map.sectors.map(r=>r.title),['ARMY','NAVY','AIR FORCE','FINAL']);
  const b=boss(us,us.waveSeed), c=b.parts[3];
  T.hit(us,c,c.max);T.hit(us,c,c.max);
  const item=T.drop(us,'U',30,50), time=us.time;
  C.advance(us,.1);
  assert.equal(us.time,time);assert.equal(item.age,0);
  assert.equal(us.wreck.rate,0);
  C.advance(us,1);
  assert.equal(us.wreck.rate,.25);
  assert.ok(Math.abs(item.age-.25)<.00001);
  assert.ok(!A.bomb(us) && !A.dash(us));
  us.mode='paused';const paused=us.wreck.age;
  C.advance(us,1);assert.equal(us.wreck.age,paused);
  us.mode='playing';C.advance(us,.9);
  assert.ok(us.wreck.rate>.25 && us.wreck.rate<1);
  C.advance(us,.65);
  assert.equal(us.phase,'depart');assert.equal(us.wreck,null);
  const age=item.age, x=us.player.x;
  T.move(us,20,10);C.advance(us,.85,{x:1,y:0});
  assert.equal(item.age,age);assert.equal(us.player.x,x);
  assert.equal(us.sector.title,'ARMY');
  C.advance(us,.28);
  assert.equal(us.sector.title,'NAVY');assert.equal(us.phase,'wave');
  assert.ok(us.clock<.1 && us.mission>1.5);
  assert.deepEqual(us.defeated,['usa_abrams']);
});

test('Non-US boss kills retain the original salvage window and next wave',()=>{
  for (const chapter of [0,2,3,4,5,6]) {
    const s=fresh('kizaru',chapter);
    const b=boss(s,s.waveSeed);
    T.hit(s,b.parts[3],1e8); T.hit(s,b.parts[3],1e8);
    C.advance(s,.2);assert.equal(s.phase,'salvage');assert.ok(!s.wreck);
    C.advance(s,.92);assert.equal(s.phase,'wave');assert.equal(s.encounter,1);
    assert.equal(s.waveLength,19);assert.equal(s.speed,1);
  }
});

test('US English runtime strings and four distinct stereo defeat buffers',()=>{
  assert.doesNotMatch(JSON.stringify(D),/[가-힣ㄱ-ㅎㅏ-ㅣ]/);
  require('../js/synthesis.js');
  const ctx={createBuffer(ch,n,sr) {
    const channels=Array.from({length:ch},()=>new Float32Array(n));
    return {duration:n/sr,getChannelData:i=>channels[i]};
  }};
  const synth=IronGame.Synthesis;
  const buffers=D.CHAPTERS[1].bosses.map(id=>synth.defeat(ctx,id));
  const title=synth.title(ctx);
  assert.equal(title.duration,16);
  const rms=(v)=>Math.sqrt(v.reduce((a,b)=>a+b*b,0)/v.length);
  for (const clip of buffers.concat(title)) {
    const L=clip.getChannelData(0),R=clip.getChannelData(1);
    assert.ok(rms(L)>.02 && rms(R)>.02);
    assert.notDeepEqual(L,R);
    if (clip!==title) assert.equal(clip.duration,2.24);
  }
  assert.equal(new Set(buffers.map(b=>rms(b.getChannelData(0)))).size,4);
});
