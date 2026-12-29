'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','progression','audio','tactics','arsenal','abilities','campaign']) {
  require('../js/'+file+'.js');
}
const {Data:D,Progression:P,Tactics:T,Campaign:C,Arsenal:G,Abilities:A}=IronGame;
const fresh=(selectedSuit='interceptor',upgrades={})=>C.start(P.load({selectedSuit,upgrades}));
const get=(s,id,age=0)=>T.pickup(s,{id,age,x:123,y:222});
function target(s,x=210,y=200) {
  const t=C.spawn(s,'heavy',x,y);
  t.hp=100000;
  return t;
}
function boss(s,id='talon') {
  s.waveSeed=id;
  const b=C.spawnBoss(s);
  b.age=1.2;
  C.locate(b);
  return b;
}
function bullet(s,dx,dy=0,vx=0,vy=0) {
  s.bullets.push({x:s.player.x+dx,y:s.player.y+dy,vx,vy,r:4});
}

test('저장 키와 이전 구매, 설정, 해금 목록 및 캐릭터 기록을 이어받는다',()=>{
  assert.equal(D.CONFIG.saveKey,'ironman_swarm_save_v1');
  const save=P.load({credits:950,bestKills:123,bestTime:221.2,highScore:500,selectedSuit:'gone',
    difficulty:'overload',muted:true,cutIns:false,music:39,opacity:55,sfx:44,reducedEffects:true,
    upgrades:{magnet:4,damage:5,cooldown:2,startCredit:5,moveSpeed:3,maxHp:2},
    records:{gojo:{total:1200,points:[2,0,1],wins:3,other:true}}});
  assert.equal(save.selectedSuit,'interceptor');
  assert.deepEqual(save.unlockedSuits,Object.keys(D.SUITS));
  assert.equal(save.bestScore,500);
  assert.ok(save.muted && save.reducedEffects && !save.cutIns && save.records.gojo.other);
  assert.deepEqual([save.bestKills,save.bestTime,save.music,save.opacity,save.sfx],[123,221.2,39,55,44]);
  assert.equal(P.remaining(save.records.gojo),0);
  assert.equal(P.purchase(save,'power'),false);
  assert.equal(P.purchase(save,'bombs'),false);
  save.credits+=10;
  assert.equal(P.purchase(save,'bombs'),true);
  const s=C.start(P.load(JSON.parse(JSON.stringify(save))));
  assert.deepEqual([s.lives,s.power,s.bombs,s.mods.sub,s.auto,s.mods.active],[3,4,5,4,3,2]);
  assert.equal(s.difficulty,D.DIFFICULTIES.overload);
  assert.equal(save.credits,0);
  assert.equal(P.load({records:[],credits:-1}).credits,0);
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
  assert.deepEqual([s.player.x,s.player.y],[408,24]);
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

test('캡슐은 벽에서 튕기고, 같은 서브 캡슐은 진화, 교체 시 초기화',()=>{
  const s=fresh();
  const cap=T.drop(s,'M',400,700);
  cap.vx=100; cap.vy=180;
  T.drift(s,.22);
  assert.ok(cap.vx<0 && cap.vy<0);
  for (const id of 'MLSE') {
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

test('회전 절단, 강화 실드 반사, EMP 마비·소거·압축탄',()=>{
  const s=fresh();
  const e=target(s,s.player.x+54,s.player.y);
  get(s,'S');G.update(s,.01);
  assert.ok(e.hp<100000);
  e.y-=92;
  get(s,'S');bullet(s,54);G.update(s,.01);
  assert.ok(!s.bullets.length && s.shots.some(b=>b.home && b.vy<0));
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

test('캐릭터별 U 관통 빔, 벽면 굴절, 탄막 소거와 W 편대',()=>{
  for (const id of Object.keys(D.SUITS)) {
    const s=fresh(id);
    const t=target(s);
    get(s,'U');get(s,'W');
    bullet(s,0,-50);
    A.use(s,0);A.use(s,1);A.update(s,.01);G.update(s,.01);
    const wing=s.skills.find(k=>k.id==='W');
    assert.equal(A.formation(s,wing).length,id==='interceptor'?5:2);
    if (id==='interceptor') assert.ok(s.effects.some(e=>e.kind==='beam' && e.size===48));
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

test('B 5개 상한, 전 화면 소거·무적, 하우스 파티, 250발, 무량공처',()=>{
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
    if (id==='interceptor') assert.ok(s.ultimateShots>=100);
    if (id==='gojo') assert.ok(s.shots.some(b=>b.kind==='purple'));
  }
});

test('오토 봄은 재고와 출격별 방어 횟수를 각각 소모한다',()=>{
  const s=fresh('gojo',{auto:1});
  s.player.safe=0;
  T.damagePlayer(s);
  assert.deepEqual([s.auto,s.bombs,s.lives],[0,1,3]);
  C.advance(s,4.5);
  T.damagePlayer(s);
  assert.equal(s.lives,2);
});

test('골드바 5단 보상과 놓침·어두운 획득 시 초기화',()=>{
  const s=fresh();
  for (const [i,value] of [200,500,1000,2000,5000].entries()) {
    const old=s.score, credits=s.credits;
    get(s,'gold');
    assert.equal(s.score-old,value);
    assert.equal(s.credits-credits,2**i);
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

test('X 위치 사격으로 포·추진기를 개별 봉인하고 코어를 노출시킨다',()=>{
  const s=fresh(), b=boss(s,'dread');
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

test('7개 전장과 17종, 자동 정산, 1CC 이후 루프 증가와 중복 정산 방지',()=>{
  const s=fresh(), save=P.load({});
  assert.equal(D.CHAPTERS.length,7);
  assert.equal(new Set(D.CHAPTERS.flatMap(c=>c.bosses)).size,17);
  assert.equal(D.BOSSES.talon.hp,5800);
  assert.equal(D.BOSSES.nexus.hp,216000);
  s.chapter=6;s.map=D.CHAPTERS[6];s.encounter=2;
  const b=boss(s,'nexus');
  T.hit(s,b.parts[3],999999);T.hit(s,b.parts[3],999999);
  C.advance(s,1.3);
  assert.equal(s.phase,'clear');
  assert.equal(s.summary.bonus,10000);
  assert.equal(s.summary.rate,100);
  C.advance(s,4);
  P.bank(s,save);
  const prev=save.credits, v=s.speed;
  assert.ok(s.victory && s.cleared===1 && C.nextLoop(s));
  assert.ok(s.loop===2 && s.chapter===0 && s.speed>v);
  P.bank(s,save);
  assert.equal(save.credits,prev);
  assert.equal(save.records.interceptor.wins,1);
});
