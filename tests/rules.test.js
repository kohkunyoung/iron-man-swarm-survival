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
  assert.deepEqual([s.lives,s.power,s.sp,s.chapter,s.threat],[3,1,0,4,3]);
  assert.equal(s.map.code,'RUS');
  assert.equal(s.map.stars,4);
  assert.equal(P.load({selectedStage:99}).selectedStage,0);
});

test('작은 판정점과 한 발당 한 번의 그레이즈, 점수와 SP 분리',()=>{
  const s=fresh();
  s.player.safe=0;
  bullet(s,10);
  C.advance(s,.1);
  assert.deepEqual([s.grazes,s.lives,s.sp,s.score],[1,3,0,100]);
  for(let k=0;k<9;k++) bullet(s,19);
  C.advance(s,.05);
  assert.ok(s.score===1000 && s.sp===0);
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

test('정밀 이동은 범위를 지키며 정지 중 시간이 흐르지 않는다',()=>{
  const s=fresh(), start=s.player.x;
  C.advance(s,.2,{x:1,y:0,precision:true});
  assert.ok(Math.abs(s.player.x-start-24.6)<.001);
  T.move(s,1000,-1000);
  assert.deepEqual([s.player.x,s.player.y],[D.WIDTH-12,24]);
  s.mode='paused';
  const time=s.time;
  C.advance(s,5);
  assert.equal(s.time,time);
  s.sp=60; assert.ok(!A.use(s,2));
});

test('두 파일럿 모두 5단계 뒤 유도 레이저, 이후 P는 5,000점',()=>{
  for (const suit of Object.keys(D.SUITS)) {
    const s=fresh(suit), laser=suit==='kizaru';
    let width=0,damage=0;
    for (let level=1;level<=5;level++){
      s.shots=[];s.fire=0;
      G.update(s,.01);
      assert.equal(s.power,level);
      const [b]=s.shots;
      assert.equal(s.shots.length,laser?level:1);
      assert.ok(s.shots.every(o=>o.vx===0 && o.vy<0));
      assert.equal((b.x+s.shots.at(-1).x)/2,s.player.x);
      if (laser) {
        if (level>=4) {
          const lift=s.shots.map(o=>s.player.y-o.originY);
          assert.deepEqual(lift,level===4?[13,25,25,13]:[13,25,37,25,13]);
          assert.deepEqual(s.shots.filter(o=>o.shoulder).map(o=>o.shoulder),[-1,1]);
        }
        assert.ok(s.shots.every((o,i)=>o.r===4 && o.x===b.x+12*i && o.pierce));
      } else assert.ok(b.r>width);
      assert.ok(b.amount*s.shots.length>damage);
      width=b.r;damage=b.amount*s.shots.length;
      get(s,'P');
    }
    assert.equal(s.power,D.SEEKER);
    if (laser) assert.equal(s.shots.length,0);
    assert.equal(s.score,0);
    get(s,'P');
    assert.equal(s.score,5000);
    for (const x of [12,D.WIDTH-12]) {
      s.player.x=x;s.shots=[];s.fire=0;G.update(s,.01);
      if (laser) assert.ok(s.ray && !s.shots.length);
      else assert.ok(s.shots.length===5 && s.shots.every(o=>o.x>0 && o.x<D.WIDTH));
    }
  }
});

test('두 드롭만 생성, 벽 반사, SP 누적, 구버전 아이템 거부',()=>{
  const s=fresh();
  assert.deepEqual(Object.keys(D.ITEMS),['P','SP']);
  for(const id of ['M','L','E','U','W','F','B','1UP','gold','constructor']){
    assert.equal(T.drop(s,id,32,32),null);assert.ok(!get(s,id));
  }
  assert.equal(s.items.length,0);
  const item=T.drop(s,'SP',D.WIDTH,88);
  T.drift(s,.2);
  assert.ok(item.vx<0);
  for(let i=0;i<13;i++) T.drop(s,'SP',s.player.x,s.player.y);
  T.drift(s,.01);assert.equal(s.sp,130);
  assert.equal(s.items.length,1);
  T.points(s,2e6);assert.equal(s.items.length,1);
});

test('키자루 Q/W/Ult와 고죠 Q/W/E/R 비용, 중복 차단, 각 파일럿 고유 효과',()=>{
  assert.deepEqual(D.SKILLS.map(k=>k.cost),[10,20,40]);
  for (const id of Object.keys(D.SUITS)) {
    const s=fresh(id);
    for (const i of [0,1,2,3]) assert.ok(!A.use(s,i));
    for (let j=0;j<11;j++) get(s,'SP');
    assert.ok(A.use(s,0) && !A.use(s,0) && s.sp===100);
    assert.ok(A.use(s,1) && !A.use(s,1) && s.sp===80);
    target(s,210,250);
    A.update(s,.45);
    if (id==='gojo') {
      assert.ok(s.shots.some(b=>b.kind==='repel') && s.skills[1].pulses===2);
      assert.ok(A.use(s,2) && !A.use(s,2) && s.sp===50 && !s.ultimateTime);
    } else {
      assert.ok(s.effects.some(f=>f.kind==='beam') && s.effects.some(f=>f.kind==='cut'));
    }
    bullet(s,150);bullet(s,1);
    const ult=D.actions(s.suit).length-1;
    assert.ok(A.use(s,ult) && !A.use(s,ult) && s.sp===(id==='gojo'?10:40));
    assert.ok(!s.bullets.length && s.player.safe>=3);
    assert.equal(s.uses,ult+1);
    for(let i=0;i<500;i++) A.update(s,1/120);
    assert.equal(s.ultimateTime,0);
    assert.equal(s.ultimateShots,id==='gojo'?6:250);
  }
});

test('7개국 고유 실전 기습 무기(현무-V·자주포·레일건·DF-17·지르콘·타우러스·아이언빔) 예고 및 탄막 발동',()=>{
  for (let idx=0; idx<D.CHAPTERS.length; idx++) {
    const s=fresh('kizaru',idx);
    s.enemies=[]; s.bullets=[];
    C.launchHazard(s,0);
    assert.ok(s.hazards.length>=1 && s.hazards.every(h=>!h.fired));
    C.advance(s,.95);
    if (s.sector) {
      const h=s.hazards[0];
      assert.equal(h.source.model,'howitzer');
      C.advance(s,.98);
      assert.ok(h.launched && h.fired);
    } else assert.ok(s.bullets.length>=3,'기습 무기 탄막 누락: '+s.map.code);
    C.launchHazard(s,1);
    assert.ok(s.hazards.every(h=>h.color===D.THREAT));
    s.sp=40;assert.ok(A.use(s,2));
    assert.equal(s.hazards.length,0);
  }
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
  const heavy=C.spawn(s,'heavy',121,80,{cargo:'SP'});
  T.hit(s,heavy,99999);
  assert.ok(s.items.some(i=>i.id==='SP'));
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
  assert.deepEqual(s.items.map(i=>i.id),['SP','SP','SP']);
  fireAt(core.x,core.max*.3);
  assert.ok(b.exposed && b.shed>0);
  fireAt(core.x,core.max);
  assert.ok(b.dead && !s.bullets.length);
});

test('7개국 단독 임무, 16기함과 별 난이도, 최종 정산 후 다른 국가로 넘어가지 않는다',()=>{
  const save=P.load({records:{kizaru:{loop:8}}});
  assert.equal(D.CHAPTERS.length,7);
  assert.equal(new Set(D.CHAPTERS.flatMap(c=>c.bosses)).size,16);
  assert.deepEqual(D.CHAPTERS.map(c=>c.stars),[4,5,4,5,4,4.5,3.5]);
  for (const [chapter,map] of D.CHAPTERS.entries()) {
    const s=fresh('kizaru',chapter);
    assert.equal(s.threat,map.stars-1);
    for (const [index,id] of map.bosses.entries()) {
      assert.equal(s.waveSeed,id);
      const b=C.spawnBoss(s);
      assert.equal(b.def.id,id);
      T.hit(s,b.parts[3],999999);T.hit(s,b.parts[3],999999);
      C.advance(s,s.sector ? 3.75 : 1.22);
      assert.equal(s.phase,index===map.bosses.length-1?'clear':'wave');
      assert.equal(s.chapter,chapter);
      P.bank(s,save);
    }
    assert.equal(s.summary.bonus,10000);
    assert.equal(s.summary.rate,Math.round(100*s.stage.kills/s.stage.spawned));
    assert.equal(s.summary.score,s.summary.rate*100+10000);
    C.advance(s,10);
    assert.deepEqual([s.mode,s.victory,s.chapter,s.settlements],['result',true,chapter,1]);
    assert.deepEqual(s.defeated,map.bosses);
    P.bank(s,save);
    assert.equal(save.records.kizaru.wins,chapter+1);
    assert.equal(save.records.kizaru.loop,8);
  }
});

test('황금빛 발사점이 하단에서 한 바퀴 돌고 전방으로 50회 5발씩 발사한다',()=>{
  for (const cutIns of [true,false]) for (const dt of [1/120,1/60,.037]) {
    const s=fresh(); s.cutIns=cutIns;
    s.sp=40; s.player.x=31; s.player.y=128;
    target(s,99,175); target(s,240,688);
    assert.ok(A.use(s,2));
    assert.equal(s.sp,0);
    A.update(s,.5);
    const middle=A.lightPose(s);
    assert.ok(Math.abs(middle.turn-Math.PI)<.001 && middle.scale>1 && middle.y>D.HEIGHT*.75);
    A.update(s,.5);
    const at=A.lightPose(s);
    assert.ok(at.turn===2*Math.PI && at.scale===4.4 && at.y>D.HEIGHT*.75);
    assert.equal(s.ultimateShots,0);
    assert.ok(at.lights[0].x<at.x && at.lights[1].x>at.x);
    while (s.ultimateTime>.38) A.update(s,dt);
    assert.equal(s.shots.length,250);
    assert.ok(s.shots.every(b=>b.vy<0 && b.kind==='star'));
    for (const [j,b] of s.shots.entries()) {
      const pose=(cutIns?A.cinema:A.lightPose)(s,1.04+.031*Math.floor(j/5));
      if (cutIns) {
        assert.equal(pose.sheet,'sunburst');
        assert.deepEqual([pose.sx,pose.sy],[768,0]);
        assert.ok(Math.abs((b.x-pose.x)/pose.k-(j%2?487:262))<1e-6);
      }
      assert.equal(b.x,pose.lights[j%2].x);
      assert.equal(b.y,pose.lights[j%2].y);
    }
    assert.deepEqual([.1,.3,.5,.7,.9,1.2].map(t=>A.cinema(s,t).i),[0,1,2,3,4,5]);
    bullet(s,5); A.update(s,.4);
    assert.equal(s.bullets.length,0);
    assert.equal(A.lightPose(s).scale,1);
    assert.equal(A.lightPose(s).x,s.player.x);
  }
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

test('미국 보스 내구도, 전장 4개와 보급·공격 모델',()=>{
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
        if (i===3 && e.model==='cargo') assert.equal(e.cargo,'SP');
      }
    }
    assert.equal(s.hazardCount,1);
    const b=C.spawnBoss(s);
    assert.equal(b.parts[3].hp,[8000,11000,12000,20500][i]*s.difficulty.hp);
    if (b.def.pattern==='carrier') {
      b.age=1.15; C.locate(b);
      assert.equal(b.height/b.width,1008/1561);
      const [left,right,catapult,core]=b.parts;
      assert.equal(left.x+right.x,2*b.x);
      assert.ok(left.x<catapult.ports[0].x && catapult.ports[1].x<right.x);
      assert.ok(core.x===b.x && core.y>left.y && b.y>b.height/2);
    }
  }
  assert.deepEqual([...models].sort(),['bradley','burke','cargo','hornet','howitzer','raptor','stryker','valkyrie']);
});

test('주포 예고 후 발사, 포드 사출대 및 B-21 교차탄의 개별 봉인',()=>{
  const s=usaEncounter(0);
  const b=boss(s,s.waveSeed);
  b.deck=['cannon']; s.player.x=60;
  C.salvo(s,b);
  assert.equal(s.hazards[0].kind,'cannon');
  C.advance(s,.08);
  const turning=C.tankGun(b);
  assert.ok(b.barrel>b.aim && s.hazards[0].x0===turning.x && s.hazards[0].y0===turning.y);
  C.advance(s,.83);
  assert.equal(s.hazards[0].fired,false);
  const muzzle=C.tankGun(b);
  assert.ok(b.barrel<0 && Math.hypot(muzzle.x-s.hazards[0].x0,muzzle.y-s.hazards[0].y0)<1e-6);
  C.advance(s,.07);
  assert.equal(s.bullets.length,1);
  assert.ok(C.tankGun(b).recoil>0 && s.hazards[0].y0<muzzle.y);
  const shot=s.bullets[0];
  assert.ok(Math.abs(Math.atan2(shot.vx,shot.vy)-b.barrel)<1e-6);
  C.advance(s,.17);
  assert.ok(s.hazards[0].fired && s.bullets.filter(t=>Math.hypot(t.vx,t.vy)>500).length===6);
  const sea=usaEncounter(1);
  const carrier=boss(sea,sea.waveSeed);
  carrier.deck=['reactor','broadside'];
  T.hit(sea,carrier.parts[0],1e6);
  C.salvo(sea,carrier);
  assert.ok(!sea.enemies.some(e=>e.launched));
  C.salvo(sea,carrier);
  assert.ok(sea.enemies.some(e=>e.model==='hornet' && e.side===1 && e.launched));
  const air=usaEncounter(2);
  const wing=boss(air,air.waveSeed);
  wing.deck=['pincer'];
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
      s.sp=50;
      assert.ok(!A.use(s,2) && !A.use(s,0));
      const item=T.drop(s,'SP',60,40), p={...s.player};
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

test('F-47은 상단에서 사격하고 편대를 호출한다',()=>{
  const s=usaEncounter(3),b=boss(s,s.waveSeed);
  s.player.safe=80;
  s.fire=20;b.deck=['split','escort','pulse','barrage','meteor','escort'];
  let drones=false, barrage=false;
  for(let i=0;i<120;i++){
    if(i===64) T.hit(s,b.parts[3],b.parts[3].max*.7);
    const {x,y}=b;
    C.advance(s,.1);
    drones ||= s.enemies.some(e=>e.launched && e.model==='valkyrie');
    barrage ||= b.phase===3 && s.bullets.length>=9;
    assert.ok(Math.abs(b.x-x)<10 && Math.abs(b.y-y)<3 && b.y<D.HEIGHT*.4);
    assert.ok(s.hazards.every(h=>h.signature && ['split','pulse','meteor'].includes(h.kind)));
  }
  assert.ok(drones && barrage && b.phase===3);
});

test('미국 보스 진입 3종 무적, 이동, 점수, 일시 정지와 전투 인계',()=>{
  for (const i of [0,1,2]) {
    const s=usaEncounter(i);
    s.player.safe=30;
    if (i===1) { C.advance(s,11.9-s.clock);finishMid(s); }
    C.advance(s,s.waveLength-s.clock+.04);
    if (!i) finishMid(s);
    assert.equal(s.phase,'approach');
    s.sp=70; T.damagePlayer(s);assert.ok(!A.use(s,0));
    assert.equal(s.lives,3);
    const time=s.clock,score=s.score;
    s.mode='paused';C.advance(s,3);assert.equal(s.clock,time);
    s.mode='playing';
    if (i===2) {
      const {x,y,r}=D.cover(s.arrival);
      assert.equal(r*2,D.PILOT_SIZE*1.5);
      T.move(s,x-s.player.x,y-s.player.y);
    }
    C.advance(s,s.sector.intro-s.clock-.04);
    assert.equal(s.score,score+(i===2?1000:0));
    assert.ok(!s.shots.length && !s.boss && !s.bullets.length);
    C.advance(s,.08);
    assert.ok(s.boss && s.boss.age>1 && !s.bullets.length && A.ready(s,2));
    assert.ok(s.boss.y>100 && s.player.safe>0);
  }
  const s=usaEncounter(2);
  s.player.safe=30;
  C.advance(s,12); const score=s.score;
  const {x,y,r}=D.cover(s.arrival);
  // Same column, but a protruding hit core is outside the disc.
  T.move(s,x-s.player.x,y+r-D.CORE+1-s.player.y);
  C.advance(s,2.2);
  assert.ok(!s.arrival.sheltered && s.score===score && s.lives===3);
});
test('US sector titles, hitstop, slow motion, recovery and departure use separate clocks',()=>{
  const us=fresh('kizaru',1);
  assert.deepEqual(us.map.sectors.map(r=>r.title),['ARMY','NAVY','AIR FORCE','FINAL']);
  const b=boss(us,us.waveSeed), c=b.parts[3];
  T.hit(us,c,c.max);T.hit(us,c,c.max);
  const item=T.drop(us,'SP',30,50), time=us.time;
  C.advance(us,.1);
  assert.equal(us.time,time);assert.equal(item.age,0);
  assert.equal(us.wreck.rate,0);
  C.advance(us,1);
  assert.equal(us.wreck.rate,.25);
  assert.ok(Math.abs(item.age-.25)<.00001);
  assert.ok(!A.ready(us,2));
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
    assert.equal(s.salvageBoss,b);
    assert.ok(!s.boss && !T.live(s).some(o=>o.part));
    C.advance(s,.92);assert.equal(s.phase,'wave');assert.equal(s.encounter,1);
    assert.equal(s.salvageBoss,null);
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
  const us=D.CHAPTERS[1];
  const music=us.sectors.map(m=>synth.sector(ctx,m.title));
  const starts=us.sectors.slice(0,3).map((m,i)=>synth.approach(ctx,us.bosses[i],m.intro));
  assert.equal(new Set(music.map(m=>m.duration)).size,4);
  assert.deepEqual(starts.map(m=>m.duration),[3.2,4,5.5]);
  assert.equal(title.duration,16);
  const rms=(v)=>Math.sqrt(v.reduce((a,b)=>a+b*b,0)/v.length);
  for (const clip of buffers.concat(title,music,starts)) {
    const L=clip.getChannelData(0),R=clip.getChannelData(1);
    assert.ok(rms(L)>.02 && rms(R)>.02);
    assert.notDeepEqual(L,R);
    if (buffers.includes(clip)) assert.equal(clip.duration,2.24);
  }
  assert.equal(new Set(buffers.map(b=>rms(b.getChannelData(0)))).size,4);
});

test('Q 검지 광선이 전방에서 폭발하고 W 검은 오른쪽부터 일반 적을 일격으로 벤다',()=>{
  const s=fresh(); s.sp=30;
  assert.equal(D.SKILLS.map(skill=>skill.key).join(''),'QWE');
  const x=s.player.x+13;
  const center=target(s,x,200),near=target(s,x-124,201),other=target(s,300,570);
  assert.ok(A.use(s,0)); A.update(s,.26);
  assert.equal(center.hp,100000);
  A.update(s,.02);
  assert.equal(center.hp,100000-335);
  A.update(s,.08);
  assert.equal(near.hp,100000-850);assert.equal(other.hp,100000);
  const right=target(s,386,537),left=target(s,34,535);
  assert.ok(A.use(s,1)); A.update(s,.37);
  assert.ok(right.dead && !left.dead);
  A.update(s,.31);
  assert.ok(left.dead && center.dead && other.dead);
  const b=fresh();b.sp=20;
  const core=boss(b).parts[3];
  A.use(b,1);A.update(b,.68);
  assert.ok(!core.dead && core.hp<core.max);
  const hp=core.hp; A.update(b,.27);assert.equal(core.hp,hp);
});

test('포드 원자로 레이저 예고·정지·횡단 판정과 궁극기 소거',()=>{
  const s=usaEncounter(1), b=boss(s,s.waveSeed);
  b.deck=['reactor'];
  C.salvo(s,b);
  const h=s.hazards.find(o=>o.kind==='carrier');
  s.player.safe=0; s.player.x=h.start; s.player.y=D.HEIGHT-26;
  C.advance(s,1);
  assert.ok(!h.fired && h.end>h.start && s.lives===3);
  s.mode='paused';const warn=h.warn;C.advance(s,1);assert.equal(h.warn,warn);
  s.mode='playing';C.advance(s,.08);
  assert.ok(h.fired && s.lives===2);
  const start=h.x1;C.advance(s,.47);assert.ok(h.x1>start+60);
  s.sp=40;A.use(s,2);assert.equal(s.hazards.length,0);
  const dodge=usaEncounter(1), ford=boss(dodge,dodge.waveSeed);
  // Keep the first Hornet from adding an aimed shot to the beam-only dodge.
  T.hit(dodge,ford.parts[0],1e6);
  ford.deck=['reactor'];
  C.salvo(dodge,ford); dodge.player.x=D.WIDTH-15;dodge.player.safe=0;
  C.advance(dodge,2.03);
  assert.equal(dodge.lives,3);assert.equal(dodge.hazards.length,0);
});

test('게임오버 재개는 같은 보스와 SP·진행도를 보존하고 잔기와 무적을 회복한다',()=>{
  const s=usaEncounter(1), b=boss(s,s.waveSeed);
  const save=P.load({selectedStage:1});
  T.hit(s,b.parts[3],100);
  s.sp=33;s.power=5;
  assert.ok(!C.continueRun(s));
  for(let i=0;i<2;i++) {
    s.lives=0;s.player.safe=0;
    C.salvo(s,b);
    T.damagePlayer(s);P.bank(s,save);
    assert.ok(C.continueRun(s) && !C.continueRun(s));
    assert.equal(s.boss,b);
    assert.deepEqual([s.sp,s.power,s.encounter,s.lives,s.continues],[33,4-i,1,3,i+1]);
    assert.equal(b.parts[3].hp,b.parts[3].max-100);
    assert.ok(s.player.safe===3 && !s.hazards.length && !s.bullets.length);
    assert.equal(save.records.kizaru.total,s.kills);
  }
  s.victory=true; s.mode='result';assert.equal(C.continueRun(s),false);
});

test('B-21 원형 엄폐는 코어 바깥 테두리까지 포함하며 한 번만 점수를 준다',()=>{
  for (const offset of [0,1]) {
    const s=usaEncounter(2);
    s.player.safe=60;
    C.advance(s,12.1);
    const {x,y,r}=D.cover(s.arrival);
    const d=r-D.CORE+offset, score=s.score;
    T.move(s,x+.6*d-s.player.x,y+.8*d-s.player.y);
    C.advance(s,2.4);
    assert.equal(s.arrival.sheltered,!offset);
    assert.equal(s.score,score+(offset?0:1000));
    assert.equal(s.lives,3);
  }
});

test('피격은 적과 실제 명중한 포트에서 점멸하고 광탄은 작은 반구만 남긴다',()=>{
  for (const reduced of [false,true]) {
    const s=fresh();s.reduced=reduced;
    const e=target(s), adjacent=target(s,e.x+56,e.y);
    G.shot(s,'star',e.x,e.y+34,0,-1100,'#ffd13b',15,5);
    G.fly(s,.016);
    assert.equal(e.flash,D.HIT_TIME);
    assert.equal(e.hp,99985);assert.equal(adjacent.hp,100000);
    assert.ok(s.effects.some(f=>f.kind==='dome' && f.size<=24 && f.x===e.x));
    C.advance(s,.32);
    assert.equal(e.flash,0);assert.ok(!s.effects.some(f=>f.kind==='dome'));
    const us=fresh('kizaru',1), engine=boss(us,'usa_raider').parts[2];
    const port=engine.ports[1];
    G.shot(us,'ray',port.x,port.y+25,0,-1120,'#fff',20,4);
    G.fly(us,.016);
    assert.equal(engine.flash,D.HIT_TIME);
    assert.equal(engine.hitPort,port);
  }
});

test('보스 명판의 4가지 퇴장 시각과 효과음은 일시정지 후에도 한 번만 발동한다',()=>{
  const old=IronGame.Audio.breach,calls=[];
  IronGame.Audio.breach=kind=>calls.push(kind);
  try {
    const s=fresh('kizaru',1);
    for(const i of [0,1,2,3]) {
      s.player.safe=300;
      if (i===1) { C.advance(s,11.9-s.clock);finishMid(s); }
      C.advance(s,s.waveLength-s.clock+.05);
      if (!i) finishMid(s);
      C.advance(s,D.plateStart(s)-s.clock);
      assert.equal(calls.length,i);
      s.mode='paused';C.advance(s,.6);s.mode='playing';
      assert.equal(calls.length,i);
      C.advance(s,D.BREAK_TIME+.16);
      assert.equal(calls[i],i);
      const c=s.boss.parts[3];T.hit(s,c,1e8);T.hit(s,c,1e8);
      C.advance(s,3.75);
    }
    assert.deepEqual(calls,[0,1,2,3]);
  } finally { IronGame.Audio.breach=old; }
});

test('외해 진입, 버지니아급 잠수함 중간 보스 격침, 함재기 3개 편대, 포드 순으로 교전한다',()=>{
  const s=usaEncounter(1);
  s.fire=60;s.player.safe=60;
  C.advance(s,11.6-s.clock);
  assert.ok(!s.boss && s.enemies.every(e=>e.model!=='deck'));
  C.advance(s,1.5);
  const sub=s.boss;
  assert.ok(sub.mid && sub.def.id==='usa_sub' && sub.parts[3].max>6000);
  const count=s.stage.spawned;
  sub.deck=['tubes'];C.salvo(s,sub);
  assert.equal(s.hazards.filter(h=>h.kind==='torpedo').length,2);
  C.advance(s,4);
  assert.equal(s.stage.spawned,count);
  finishMid(s);
  assert.ok(s.midDefeated && !s.boss && s.items.some(i=>i.id==='SP'));
  assert.equal(s.phase,'wave');assert.equal(s.defeated.length,1);
  const waves=new Set();
  for(let i=0;i<40;i++) {
    C.advance(s,.25);
    for(const e of s.enemies) if(e.model==='deck') waves.add(e.formation);
  }
  assert.equal(waves.size,3); assert.equal(s.stage.spawned-count,15);
  C.advance(s,.4);
  assert.equal(s.phase,'approach'); assert.equal(s.waveSeed,'usa_ford');
  assert.equal(s.enemies.length,0);
});

test('필살기는 예고가 끝날 때 판정하며 비행 중인 광선과 폭격도 Ult로 취소할 수 있다',()=>{
  for (const [i,round,kind,count] of [[0,1,'fault',3],[2,1,'bomb',6],[3,0,'split',5],[3,4,'meteor',3]]) {
    for (const dodge of [false,true]) {
      const s=usaEncounter(i), b=boss(s,s.waveSeed);
      b.round=round;s.player.safe=0;s.fire=3;
      b.deck=[kind==='bomb'?'ghost':kind];
      C.salvo(s,b);
      if(kind==='bomb') C.advance(s,.51);
      assert.equal(s.hazards.length,count);
      const h=s.hazards.find(o=>o.line ? o.x1===D.WIDTH/2 : true);
      assert.equal(h.kind,kind);
      s.player.x=dodge?12:h.x1;
      s.player.y=dodge?D.HEIGHT-15:h.line?h.y1-30:h.y1;
      if (dodge && kind==='split') s.player.x=D.WIDTH*.35;
      C.advance(s,h.warn-.04); assert.equal(s.lives,3);
      s.mode='paused';const warn=h.warn;C.advance(s,.2);assert.equal(h.warn,warn);
      s.mode='playing';C.advance(s,.08);assert.equal(s.lives,dodge?3:2,kind);
      s.sp=40;assert.ok(A.use(s,2));assert.ok(!s.hazards.length && !s.bullets.length);
    }
  }
});
test('F-47은 세 필살기를 무작위로 섞고 전기장 고리에는 회피할 틈이 있다',()=>{
  const s=usaEncounter(3),b=boss(s,s.waveSeed);
  s.fire=30;s.player.safe=30;
  const seen=new Set();
  for(let j=0;j<140;j++) {
    C.advance(s,.1);
    for(const h of s.hazards) seen.add(h.kind);
  }
  assert.deepEqual([...seen].sort(),['meteor','pulse','split']);
  b.deck=['pulse'];
  T.clear(s);s.enemies=[];b.round=2;C.salvo(s,b);
  const gap=s.hazards[0].gap;
  C.advance(s,.8);
  assert.ok(s.bullets.length>60 && s.bullets.every(o=>Math.abs(Math.atan2(o.vy,o.vx)-gap)>.19));
});

function finishMid(s) {
  assert.equal(s.boss?.def.id,s.sector.midboss);
  const c=s.boss.parts[3];
  T.hit(s,c,1e8);T.hit(s,c,1e8);
  C.advance(s,1.53);
}

test('키자루 P6는 끊김 없는 한 줄로 표적을 재탐색하고 피격 시 사라진다',()=>{
  const s=fresh();s.power=6;
  const a=target(s,62,310),b=target(s,D.WIDTH-37,132);
  G.update(s,.01);
  assert.equal(s.shots.length,0);
  assert.equal(s.ray.lock,a);
  assert.equal(s.ray.width,19);
  assert.equal(a.hp,1e5-345);
  assert.equal(b.hp,1e5);
  a.dead=true;
  G.update(s,.01);
  assert.equal(s.ray.lock,b);assert.equal(b.hp,1e5);
  assert.equal(s.ray.points.at(-2).x,b.x);
  G.update(s,.12);
  assert.equal(b.hp,1e5-345);
  s.player.safe=0;T.damagePlayer(s);
  assert.equal(s.power,5);assert.equal(s.ray,null);
});

test('고죠 P5 뒤 유도탄이 좌우 적을 추적하고 표적 소실 후 재조준하며 피격으로 해제된다',()=>{
    const s=fresh('gojo');
    s.power=5;get(s,'P');
    const left=target(s,44,210), right=target(s,D.WIDTH-44,230);
    G.update(s,.016);
    assert.equal(s.shots.length,5);
    const [a,,,,b]=s.shots;
    assert.ok(s.shots.every(o=>o.kind==='seeker' && o.pierce && o.trail.length===1));
    assert.equal(a.lock,left);assert.equal(b.lock,right);
    assert.ok(a.vx<0 && b.vx>0);
    left.dead=true;
    const next=target(s,65,150);
    G.fly(s,1/120);
    assert.equal(a.lock,next);
    for (let j=0;j<90;j++) G.fly(s,1/120);
    assert.ok(next.hp<1e5 && right.hp<1e5);
    s.player.safe=0;T.damagePlayer(s);assert.equal(s.power,5);
});

test('무하한은 근거리 적탄에만 최대 25% 감속을 적용하고 원래 속도를 보존한다',()=>{
  for(const id of ['gojo','kizaru']) {
    const s=fresh(id), y=s.player.y;
    bullet(s,0,0,0,120);bullet(s,D.INFINITY_RADIUS/2,0,0,120);bullet(s,D.INFINITY_RADIUS,0,0,120);
    C.advance(s,1/120);
    assert.deepEqual(s.bullets.map(b=>b.y-y),id==='gojo'?[.75,.875,1]:[1,1,1]);
    s.player.x=15;
    const prev=s.bullets[0].y;
    C.advance(s,1/120);
    assert.equal(s.bullets[0].y,prev+1);
    assert.ok(s.bullets.every(b=>b.vy===120));
  }
});

test('아파치는 육군에서 한 번만 등장하고 격추 뒤 보급·추락을 거쳐 에이브람스로 인계한다',()=>{
  for (const cut of [true,false]) {
    const s=usaEncounter(0,cut);
    s.player.safe=60;s.fire=45;
    C.advance(s,13.3);
    assert.equal(s.boss?.def.id,'usa_apache');
    assert.ok(s.boss.mid && s.waveSeed==='usa_abrams');
    const c=s.boss.parts[3],points=s.score;
    s.items=[];T.hit(s,c,c.max);T.hit(s,c,c.max);
    assert.equal(s.score,points+4500);
    assert.deepEqual(s.items.map(o=>o.id),['P','SP']);
    C.advance(s,.5);
    assert.ok(s.midDefeated && s.phase==='down' && s.falling.mid && !s.boss && !s.defeated.length);
    C.advance(s,1.05);
    assert.equal(s.phase,cut?'approach':'warning');
    C.advance(s,cut?3.2:2.2);
    assert.ok(!s.falling && s.boss.def.id==='usa_abrams' && s.encounter===0);
  }
});

test('미국 보스 6기 모두 공격 순서를 섞고 한 묶음과 다음 묶음 사이에도 같은 공격을 피한다',()=>{
  const original=Math.random;
  try {
    for (const id of ['usa_apache','usa_sub',...D.CHAPTERS[1].bosses]) {
      const size=id==='usa_f47'?5:3;
      const orders=[0,.99].map(random=>{
        Math.random=()=>random;
        const s=usaEncounter(0),b=C.spawnBoss(s,id);
        b.age=1.2;C.locate(b);
        const moves=[];
        for(let i=0;i<size*3;i++) {
          C.salvo(s,b);
          assert.notEqual(moves.at(-1),b.attack);
          moves.push(b.attack);
          if (moves.length%size===0) assert.equal(new Set(moves.slice(-size)).size,size);
        }
        return moves;
      });
      assert.notDeepEqual(orders[0],orders[1]);
    }
  } finally { Math.random=original; }
});

test('B-21은 이탈 후 폭격하고 깜빡이며 재진입할 때까지 무적이다. 선행 Ult도 폭격을 취소한다',()=>{
  for (const cancel of [false,true]) {
    const s=usaEncounter(2),b=boss(s,s.waveSeed),c=b.parts[3];
    b.deck=['ghost'];s.fire=10;s.player.safe=10;
    C.salvo(s,b);C.advance(s,.42);
    assert.ok(b.cloak && !s.hazards.length && !T.live(s).includes(c));
    if(cancel) {s.sp=40;assert.ok(A.use(s,2));}
    C.advance(s,.21);
    assert.equal(s.hazards.length,cancel?0:6);
    C.advance(s,2.36);
    T.hit(s,c,500); assert.equal(c.hp,c.max);
    assert.ok(b.cloak.age>2.84 && !T.live(s).includes(c));
    C.advance(s,.72);
    assert.ok(!b.cloak && T.live(s).includes(c));
    T.hit(s,c,500);assert.equal(c.hp,c.max-500);
  }
});

test('미국의 20가지 공격이 발사 또는 충전 시 사운드를 호출하고 스텔스 복귀음은 한 번만 난다',()=>{
  const audio=IronGame.Audio, {signature,lightSound}=audio, heard=[];
  const cases={
    usa_sub:[['tubes','torpedo'],['silos','cruise'],['salvo','depth']],
    usa_apache:[['rockets','rocket'],['chain'],['scissors','rocket']],
    usa_abrams:[['cannon'],['shrapnel'],['fault']],
    usa_ford:[['reactor','sweep'],['broadside'],['catapult']],
    usa_raider:[['pincer'],['curtain'],['ghost','bomb']],
    usa_f47:[['pulse'],['meteor'],['split'],['escort'],['barrage']]
  };
  try {
    audio.signature=audio.lightSound=key=>heard.push(key);
    for (const [id,patterns] of Object.entries(cases)) for (const [attack,cue=attack] of patterns) {
      const s=usaEncounter(0),b=C.spawnBoss(s,id);
      s.fire=10;s.player.safe=10;
      b.age=1.2;C.locate(b);
      b.deck=[attack];heard.length=0;
      C.salvo(s,b);
      C.advance(s,attack==='ghost'?3.75:1.18);
      assert.ok(heard.includes(cue),id+' '+attack);
      if (attack==='ghost') {
        assert.equal(heard[0],'vanish');
        assert.equal(heard.filter(key=>key==='glitch').length,1);
      }
    }
  } finally {Object.assign(audio,{signature,lightSound});}
});

test('단일 표적에 대한 유도 일제 사격은 두 파일럿 모두 P5 폭발 포함 피해보다 강하다',()=>{
  for (const id of Object.keys(D.SUITS)) {
    function volley(power) {
      const s=fresh(id), t=target(s,s.player.x,225);
      s.power=power;
      G.update(s,1/120);
      for(let i=0;i<90;i++) G.fly(s,1/120);
      return 1e5-t.hp;
    }
    const normal=volley(5), final=volley(D.SEEKER);
    assert.ok(normal>0 && final>normal*1.1, id+' '+normal+' → '+final);
  }
});

test('미군 지원 화기는 파괴하면 발사 전 취소되며 발사 후에는 탄이 독립 비행한다',()=>{
  for (let i=0;i<4;i++) {
    const s=usaEncounter(i);s.fire=90;s.player.safe=10;
    C.launchHazard(s,0);
    const [first]=s.hazards;
    assert.equal(first.source.model,['howitzer','burke','raptor','valkyrie'][i]);
    assert.equal(first.kind,['shell','cruise','intercept','intercept'][i]);
    C.advance(s,.85);
    T.hit(s,first.source,1e8);
    C.advance(s,.1);
    assert.equal(s.hazards.length,0);
    C.launchHazard(s,1);
    const [second]=s.hazards;
    C.advance(s,1.3);
    assert.ok(second.launched && !second.fired && second.y!==second.y0);
    T.hit(s,second.source,1e8);
    C.advance(s,.86);
    assert.ok(second.fired && second.y===second.y1);
  }
});

test('고죠 Q 관통과 넉백, W 흡인 12회, E 직선 피해와 범위 밖 안전',()=>{
  const s=fresh('gojo');s.sp=60;s.fire=60;
  const p=s.player, focus=target(s,p.x,p.y-130);
  const wing=C.spawn(s,'fighter',p.x+17,p.y-100);
  A.use(s,0);A.update(s,.17);
  for (let i=0;i<12;i++) G.fly(s,.01);
  assert.ok(wing.dead && s.effects.some(e=>e.kind==='recoil' && e.push.y<0));
  assert.equal(focus.hp,1e5-940);
  assert.ok(focus.push.y<0);
  const y=focus.y; C.advance(s,.08);assert.ok(focus.y<y);
  A.use(s,1);
  const vortex=s.skills.find(c=>c.id==='vortex');
  const a=target(s,vortex.x+126,vortex.y);
  A.update(s,.15);
  assert.ok(a.hp===1e5 && T.distance(a,vortex)<90);
  for(let i=0;i<265;i++) A.update(s,.01);
  assert.ok(T.distance(a,vortex)<1 && a.hp===1e5-135*12);
  const off=target(s,15,vortex.y);
  A.use(s,2);A.update(s,.34);
  assert.equal(off.hp,1e5);
  assert.equal(a.hp,1e5-135*12-2560);
  assert.ok(!s.sp && !s.ultimateTime);
});

test('무량공처는 전장 양쪽에 6회 피해, 4초 무적과 감속, 도약과 복귀를 보장한다',()=>{
  const s=fresh('gojo');s.sp=40;s.fire=100;
  const targets=[target(s,10,42),target(s,D.WIDTH-10,s.player.y)];
  A.use(s,3);bullet(s,130,0,0,-100);
  const y=s.player.y;
  C.advance(s,.5);
  assert.ok(Math.abs(s.bullets[0].y-(y-11.5))<.01);
  assert.equal(A.domainPose(s).frame,1);
  A.update(s,1);
  assert.equal(A.domainPose(s).frame,2);
  T.damagePlayer(s);assert.equal(s.lives,3);
  for(let i=0;i<300;i++) A.update(s,.01);
  for(const a of targets) assert.equal(a.hp,1e5-4020);
  assert.ok(!s.ultimateTime && s.ultimateShots===6);
});

test('별점만 바꾼 동일 전장에서 실제 발사 속도와 보스 주기를 비교한다',()=>{
  const map=D.CHAPTERS[0], original=map.stars;
  try {
    for (const [stars,aim,fan,core,interval] of [
      [1,256,3,206,1.530],[3.5,293.5,3,241,1.415],
      [4,301,5,248,1.392],[4.5,308.5,5,255,1.369],[5,316,5,262,1.346]
    ]) {
      map.stars=stars;
      const s=fresh();
      s.plan=[];s.fire=10;
      C.spawn(s,'fighter',120,85,{formation:{},offset:0,type:0,side:1,delay:0,fire:0});
      C.spawn(s,'heavy',300,120,{side:1,fire:0});
      C.advance(s,1/120);
      const speed=b=>Math.hypot(b.vx,b.vy);
      assert.equal(s.bullets.length,fan+1);
      assert.ok(Math.abs(speed(s.bullets[0])-aim)<1e-6);
      s.bullets=[];
      const b=boss(s);
      const before=b.timer;
      C.salvo(s,b);
      assert.ok(Math.abs(speed(s.bullets.at(-1))-core)<1e-6);
      assert.ok(Math.abs(b.timer-before-interval)<1e-6);
      assert.equal(b.parts[3].max,6200*s.difficulty.hp);
    }
  } finally { map.stars=original; }
});
