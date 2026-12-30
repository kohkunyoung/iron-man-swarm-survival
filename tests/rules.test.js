'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','missions','atlas','progression','audio','tactics','arsenal','roster','abilities','operations','onslaught','formations','passage','orbital','crisis','campaign','entrance']) {
  require('../js/'+file+'.js');
}
const {Data:D,Progression:P,Tactics:T,Campaign:C,Arsenal:G,Abilities:A}=IronGame;
// Freeze random criticals only for exact damage comparisons.
function baseDamage(t) {
  const chance=D.CRIT_CHANCE;
  t.after(()=>{ D.CRIT_CHANCE=chance; });
  D.CRIT_CHANCE=0;
}
const fresh=(selectedSuit='kizaru',selectedStage=0)=>C.start(P.load({selectedSuit,selectedStage}));
const encounters=D.encounters;
const finishFlight=s=>{
  if (s.passage) C.advance(s,(s.passage.seconds-s.passage.age+.015)/s.pace);
};
const stop=(s,branch,part=0)=>C.reviewRoute(s.map).findIndex(t=>t.branch===branch && t.part===part);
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

test('아카이누와 아오키지는 선택창에만 보이며 저장값으로 해제할 수 없다',()=>{
  assert.deepEqual(Object.keys(D.PILOTS),[...Object.keys(D.SUITS),'akainu','aokiji']);
  for (const [id,trait] of [['akainu','Magma'],['aokiji','Ice']]) {
    assert.equal(D.PILOTS[id].trait,trait);
    assert.equal(D.PILOTS[id].origin,'One Piece');
    const save=P.load({selectedSuit:id,unlockedSuits:[id],credits:123});
    assert.equal(save.credits,123);
    assert.equal(save.selectedSuit,'kizaru');
    assert.ok(!save.unlockedSuits.includes(id));
  }
});

test('저장 키 하위 호환 보존, 아이언맨 제거 이관, 스테이지 선택 저장 및 순수 실력 초기 조건',()=>{
  assert.equal(D.CONFIG.saveKey,'ironman_swarm_save_v1');
  assert.deepEqual(Object.keys(D.SUITS),['kizaru','gojo','shanks','shinchan','doraemon']);
  assert.ok(!('SHOP_UPGRADES' in D) && !('S' in D.ITEMS));
  const save=P.load({credits:950,bestKills:123,bestTime:221.2,highScore:500,selectedSuit:'interceptor',
    selectedStage:4,difficulty:'overload',muted:true,cutIns:false,music:39,opacity:55,sfx:44,reducedEffects:true,
    upgrades:{magnet:4,damage:5,cooldown:2,startCredit:5,moveSpeed:3,maxHp:2},
    records:{gojo:{total:1200,wins:3,other:true}}});
  assert.equal(save.selectedSuit,'kizaru');
  assert.equal(save.selectedStage,4);
  assert.deepEqual(save.unlockedSuits,['kizaru','gojo','shanks','shinchan','doraemon']);
  assert.equal(save.highScore,500);assert.deepEqual(save.clearTimes,{});
  assert.equal(save.credits,950);
  assert.equal(save.upgrades.damage,5);
  assert.ok(save.muted && save.reducedEffects && !save.cutIns && save.records.gojo.other);
  const s=C.start(P.load(JSON.parse(JSON.stringify(save))));
  assert.deepEqual([s.lives,s.power,s.sp,s.chapter,s.threat],[3,1,0,4,3]);
  assert.equal(s.map.code,'RUS');
  assert.equal(s.map.stars,4);
  assert.equal(P.load({selectedStage:99}).selectedStage,0);
});

test('작은 판정점과 한 발당 한 번의 그레이즈, 점수 없이 SP와 분리',()=>{
  const s=fresh();
  s.player.safe=0;
  bullet(s,10);
  C.advance(s,.1);
  assert.deepEqual([s.grazes,s.lives,s.sp],[1,3,0]);
  for(let k=0;k<9;k++) bullet(s,19);
  C.advance(s,.05);
  assert.ok(s.grazes===10 && s.sp===0 && !('score' in s));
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
  assert.ok(s.hitStop.fall && !s.player.entry && s.player.safe===3);
  s.plan=[];s.fire=90;s.bullets=[];
  T.damagePlayer(s);
  assert.equal(s.lives,2);
  for(const lives of [1,0]){
    C.advance(s,1.45);s.player.safe=0; T.damagePlayer(s);
    assert.equal(s.lives,lives); assert.equal(s.mode,'playing');
  }
  C.advance(s,1.45);s.player.safe=0; T.damagePlayer(s);
  assert.equal(s.sp,150);
  assert.ok(s.hitStop.terminal && s.mode==='playing');
  C.advance(s,.81); assert.equal(s.mode,'playing');
  C.advance(s,.04);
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

test('모든 파일럿은 5단계 뒤 유도 사격, 키자루는 이후에도 P 강화',()=>{
  for (const suit of Object.keys(D.SUITS)) {
    const s=fresh(suit), laser=suit==='kizaru', crayon=suit==='shinchan';
    let width=0,damage=0;
    for (let level=1;level<s.suit.maxPower;level++){
      s.shots=[];s.fire=0;
      G.update(s,.01);
      assert.equal(s.power,level);
      const [b]=s.shots;
      assert.equal(s.shots.length,laser||crayon?Math.min(level,5):1);
      assert.ok(s.shots.every(o=>o.vx===0 && o.vy<0));
      assert.equal((b.x+s.shots.at(-1).x)/2,s.player.x);
      if (laser) {
        if (level>=4) {
          const lift=s.shots.map(o=>s.player.y-o.originY);
          assert.deepEqual(lift,level===4?[13,25,25,13]:[13,25,37,25,13]);
          assert.deepEqual(s.shots.filter(o=>o.shoulder).map(o=>o.shoulder),[-1,1]);
        }
        assert.ok(s.shots.every((o,i)=>o.r===4+Math.max(0,level-5)*.33 && o.x===b.x+12*i && o.pierce));
      } else if (!crayon) assert.ok(b.r>width);
      assert.ok(b.amount*s.shots.length>damage);
      width=b.r;damage=b.amount*s.shots.length;
      get(s,'P');
    }
    assert.equal(s.power,s.suit.maxPower);
    if (laser) assert.equal(s.shots.length,0);
    assert.ok(!('score' in s));
    get(s,'P');
    assert.equal(s.power,laser?10:6);assert.equal(s.sp,0);
    for (const x of [12,D.WIDTH-12]) {
      s.player.x=x;s.shots=[];s.fire=0;G.update(s,.01);
      if (laser) assert.ok(s.ray && !s.shots.length);
      else assert.ok(s.shots.length===({shanks:2,doraemon:3}[suit]||5) && s.shots.every(o=>o.x>0 && o.x<D.WIDTH && !o.pierce));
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
  assert.equal(T.points,undefined);assert.equal(s.items.length,1);
});

test('키자루 Q는 착탄점을 고정하고 0.34초에 전 방향으로 한 번만 폭발한다',t=>{
  baseDamage(t);
  const s=usaEncounter(0);
  s.sp=10;
  const direct=target(s,210,250), rear=target(s,275,315), outside=target(s,380,425);
  assert.ok(A.use(s,0));
  const q=s.skills[0];
  A.update(s,.28);
  assert.deepEqual(q.impact,{x:210,y:250});
  assert.ok(!q.blast && direct.hp===99560 && rear.hp===100000);
  s.player.x+=75;
  A.update(s,.061);
  assert.ok(q.blast && s.sp===0);
  assert.equal(q.radius,Math.min(202,D.WIDTH*.39));
  assert.deepEqual(q.impact,{x:210,y:250});
  assert.deepEqual([direct.hp,rear.hp,outside.hp],[98460,98900,100000]);
  A.update(s,.75);
  assert.equal(s.skills.length,0);
  assert.equal(rear.hp,98900);
});

test('파일럿 다섯 명의 기술 비용, 중복 차단과 전용 공격',()=>{
  assert.deepEqual(D.SKILLS.map(k=>k.cost),[10,20,30,40]);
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
      assert.ok(!A.use(s,3)); A.update(s,2.01);
    } else if (id==='kizaru') {
      const q=s.skills.find(c=>c.id==='strike');
      assert.ok(q.origin.frame===2 && q.blast && q.impact.y<q.origin.y);
      A.update(s,.21);
      assert.ok(s.effects.some(f=>f.kind==='cut'));
      A.update(s,.45);target(s);
      assert.ok(A.use(s,2) && !A.use(s,3));A.update(s,1.4);
    } else {
      assert.deepEqual(s.skills.map(c=>c.id),s.suit.tech.slice(0,2));
      assert.ok(s.skills[0].pulses>0);
    }
    bullet(s,150);bullet(s,1);
    const ult=D.actions(s.suit).length-1;
    assert.ok(A.use(s,ult) && !A.use(s,ult) && s.sp===(ult===3?10:40));
    assert.ok(!s.bullets.length && s.player.safe>=3);
    assert.equal(s.uses,ult+1);
    for(let i=0;i<500;i++) A.update(s,1/120);
    assert.equal(s.ultimateTime,0);
    assert.equal(s.ultimateShots,({kizaru:250,gojo:6,shanks:4,shinchan:16,doraemon:15})[id]);
  }
});

test('지원 화기는 실물에서 출발하고 미국은 키자루 궁극기 중에도 비행을 계속한다',()=>{
  for (let idx=0;idx<D.CHAPTERS.length;idx++) {
    const s=fresh('kizaru',idx);
    s.fire=s.player.safe=99; s.plan=[];
    C.launchHazard(s);
    const [h]=s.hazards;
    assert.ok(h && s.hazards.every(q=>!q.fired && q.ordnance && q.source===h.source));
    assert.ok(s.enemies.includes(h.source));
    if (s.map.code==='USA') assert.equal(h.source.model,'howitzer');
    else {
      assert.equal(h.source.hull,s.map.gunHull);
      assert.equal(h.label,s.map.gunName);
    }
    C.advance(s,.95);
    assert.ok(!h.launched && h.y0>0 && h.x0===h.source.x);
    C.advance(s,1.64);
    assert.ok(h.launched && h.fired);
    C.launchHazard(s);
    assert.ok(s.hazards.every(q=>q.color===D.THREAT));
    const count=s.hazards.length;
    s.sp=40;assert.ok(A.use(s,3));
    assert.equal(s.hazards.length,idx===1?count:0);
  }
});

test('편대 전멸과 중형기 보급, 지상 전력은 배경과 등속',()=>{
  const s=fresh();
  s.fire=99;
  C.advance(s,2.25);
  const formation=s.enemies.filter(e=>e.formation);
  assert.equal(formation.length,5);
  for (const e of formation) T.hit(s,e,99999);
  assert.equal(s.formations,1);
  assert.equal(s.items[0].id,'P');
  const ground=C.spawn(s,'train',60,0);
  const start=s.scroll;
  C.advance(s,.5);
  assert.ok(Math.abs(ground.y-(s.scroll-start))<1e-6);
  const heavy=C.spawn(s,'heavy',121,80,{cargo:'SP'});
  T.hit(s,heavy,99999);
  assert.ok(!s.items.some(i=>i.id==='SP'));
  C.advance(s,3);
  for (let j=0;j<14;j++) T.hit(s,C.spawn(s,'heavy',121,80,{cargo:'SP'}),99999);
  assert.equal(s.items.filter(i=>i.id==='SP').length,1);
});

test('X 위치 사격으로 기함 좌우 무장·추진기를 개별 봉인하고 코어를 노출시킨다',()=>{
  const s=fresh(), b=boss(s,'jpn_asev');
  const [left,right,engine,core]=b.parts;
  const fireAt=(x,dmg)=>G.beam(s,{x,y:600},{x,y:0},'#fff',3,dmg);
  fireAt(left.x,left.max);
  assert.ok(left.dead && !right.dead && !engine.dead && !core.dead);
  b.deck=['rake'];
  C.salvo(s,b);
  assert.ok(!s.bullets.some(t=>t.x===left.x) && s.bullets.some(t=>t.x===right.x));
  fireAt(right.x,right.max);
  fireAt(engine.ports[1].x,engine.max);
  assert.ok(engine.dead && right.dead && !core.dead);
  assert.deepEqual(s.items.map(i=>i.id),b.mid?[]:['SP']);
  fireAt(core.x,core.max*.3);
  assert.ok(b.exposed && b.shed>0);
  fireAt(core.x,core.max);
  assert.ok(b.dead && !s.bullets.length);
});

test('43개 단독 임무, 172개 전장과 별 난이도, 최종 정산 후 다른 국가로 넘어가지 않는다',()=>{
  const save=P.load({records:{kizaru:{loop:8}}});
  assert.equal(D.CHAPTERS.length,43);
  assert.equal(new Set(D.CHAPTERS.flatMap(c=>c.bosses)).size,172);
  assert.deepEqual(D.CHAPTERS.slice(0,7).map(c=>c.stars),[4,5,4,5,4,4.5,3.5]);
  for (const [chapter,map] of D.CHAPTERS.entries()) {
    const s=fresh('kizaru',chapter);
    assert.equal(s.threat,map.stars-1);
    assert.deepEqual(map.sectors.map(t=>t.title),['ARMY','NAVY','AIR FORCE','FINAL']);
    for (const [index,id] of map.bosses.entries()) {
      assert.equal(s.waveSeed,id);
      const b=C.spawnBoss(s);
      assert.equal(b.def.id,id);
      T.hit(s,b.parts[3],999999);T.hit(s,b.parts[3],999999);
      C.advance(s,3.75);finishFlight(s);
      if (s.sector.encore && id===s.sector.boss) {
        assert.ok(s.phase==='approach' && !s.victory && !s.summary && !s.settlements);
        C.advance(s,s.arrival.duration-s.clock+.1);
        assert.equal(s.boss.def.id,s.sector.encore);
        const c=s.boss.parts[3]; T.hit(s,c,c.max);T.hit(s,c,c.max);
        C.advance(s,D.COMMAND_FINISH.end+.5);
      }
      assert.equal(s.phase,index===map.bosses.length-1?'clear':'wave');
      assert.equal(s.chapter,chapter);
      P.bank(s,save);
    }
    if (map.code==='USA') {
      assert.equal(s.splits.length,4);
      assert.equal(s.splits.reduce((v,l)=>v+l.cs,0),Math.floor(s.elapsed*100+1e-6));
      assert.ok(s.splits.every(l=>l.cs>0 && !l.hits && l.recorded && l.delta===null));
    }
    assert.equal(s.summary.misses,0);
    assert.equal(s.summary.rate,Math.round(100*s.stage.kills/s.stage.spawned));
    assert.equal(s.summary.elapsed,s.elapsed);assert.ok(s.elapsed>0);
    C.advance(s,10);
    assert.deepEqual([s.mode,s.victory,s.chapter,s.settlements],['result',true,chapter,1]);
    assert.deepEqual(s.defeated,map.bosses.concat(map.sectors.flatMap(v=>v.encore?[v.encore]:[])));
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
    assert.ok(A.use(s,3));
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
    assert.ok(s.shots.every(b=>b.vy<0 && b.kind==='star' && b.amount===100));
    for (const [j,b] of s.shots.entries()) {
      const pose=(cutIns?A.cinema:A.lightPose)(s,1.04+.031*Math.floor(j/5));
      if (cutIns) {
        assert.equal(pose.sheet,'sunburst');
        assert.deepEqual([pose.sx,pose.sy],[768,0]);
        assert.ok(Math.abs((b.x-pose.x)/pose.k-(j%2?472:292))<1e-6);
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
    C.advance(s,3.75);finishFlight(s);
  }
  return s;
}

test('미국 보스 12기와 장비는 일반 출격에서만 Standard 대비 1배, 1.5배, 2배다',()=>{
  const ids=D.CHAPTERS[1].sectors.flatMap(encounters).filter(id=>!D.BOSSES[id].joint);
  assert.equal(ids.length,12);
  for (const [difficulty,scale,mob] of [['standard',1,1.15],['overload',1.5,1.5],['apocalypse',2,2]]) {
    const save=P.load({selectedSuit:'kizaru',selectedStage:1,difficulty});
    const s=C.start(save),review=C.start(save,{review:true});
    assert.equal(C.spawn(s,'supply',110,20).hp,82*mob);
    let previous=0;
    const rank=['usa_apache','usa_sub','usa_fury','usa_abrams','usa_blackbird','usa_raptor_mid','usa_nighthawk','usa_ford','usa_raider','usa_x37b','usa_f47','usa_af1'];
    assert.deepEqual(new Set(ids),new Set(rank));
    assert.deepEqual(rank.map(id=>D.BOSSES[id].hp/10),[5800,8000,9400,11000,11800,12500,13700,14500,17000,18700,20500,24500]);
    for (const id of rank) {
      const b=C.spawnBoss(s,id), hp=Math.round(b.def.hp*1.15)*scale;
      for (const [i,part] of b.parts.entries()) {
        assert.equal(part.max,hp*[.14,.14,.11,1][i],id+' '+difficulty);
        assert.equal(part.hp,part.max);
      }
      assert.ok(b.parts[3].max>previous,id+' must outlast previous hull');
      previous=b.parts[3].max;
      assert.equal(C.spawnBoss(review,id).parts[3].max,b.def.hp*mob);
    }
    const other=C.start(P.load({selectedStage:2,difficulty}));
    const b=C.spawnBoss(other);
    assert.notEqual(b.def.country,'USA');
    assert.equal(b.parts[3].max,b.def.hp*mob);
  }
});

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
    for (let j=0;j<73;j++) {
      C.advance(s,.1);
      for(const e of s.enemies) {
        models.add(e.model);
        if (i===1) assert.ok(!['raptor','f16'].includes(e.model));
        if (e.model==='f117') assert.equal(i,2);
        if (e.model==='cargo') assert.equal(e.cargo,'P');
      }
    }
    assert.equal(s.hazardCount,1);
    const b=C.spawnBoss(s);
    assert.equal(b.parts[3].hp,[126500,166750,195500,235750][i]);
    if (b.def.pattern==='carrier') {
      b.age=1.15; C.locate(b);
      assert.equal(b.height/b.width,1008/1561);
      const [left,right,catapult,core]=b.parts;
      assert.equal(left.x+right.x,2*b.x);
      assert.ok(left.x<catapult.ports[0].x && catapult.ports[1].x<right.x);
      assert.ok(core.x===b.x && core.y>left.y && b.y>b.height/2);
    }
  }
  assert.deepEqual([...models].sort(),['a10','attackSub','bradley','burke','cargo','f16','frigate','howitzer','m113','raptor','stryker','tender','valkyrie']);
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
  assert.ok(s.hazards[0].maxWarn<.75);
  C.advance(s,s.hazards[0].warn-.04);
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
  assert.ok(sea.enemies.some(e=>['hornet','f35c'].includes(e.model) && e.x===carrier.parts[2].ports[0].x && e.launched));
  T.hit(sea,carrier.parts[2],1e6);
  sea.enemies=[];
  C.salvo(sea,carrier);
  assert.ok(!sea.enemies.some(e=>e.launched));
  assert.ok(!sea.bullets.some(b=>b.x===carrier.parts[0].x));
  const fordPort=C.fordMuzzle(carrier.parts[1]);
  assert.ok(sea.bullets.some(b=>b.x===fordPort.x && b.y===fordPort.y));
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

test('포드와 F-47의 도입과 교전 좌표가 이어지고 상단에 선체와 발사구가 들어온다',t=>{
  const {WIDTH,HEIGHT}=D;
  t.after(()=>Object.assign(D,{WIDTH,HEIGHT}));
  for (const [w,h] of [[420,740],[420,940],[960,740]]) {
    D.WIDTH=w; D.HEIGHT=h;
    for (const [id,age] of [['usa_ford',1.15],['usa_f47',0]]) {
      const b=C.spawnBoss(fresh('kizaru',1),id);
      const {entryY,top,height}=C.geometry(b.def.pattern);
      assert.ok(Math.abs(top-height/2-20)<.001);
      b.age=age; C.locate(b);
      assert.ok(Math.abs(b.y-entryY)<.001);
      if (!age) assert.equal(entryY,h*.416-16);
      for (const time of [1.2,Math.PI*1.5/1.6,5]) {
        b.age=time; C.locate(b);
        assert.ok(b.y-b.height/2>=11.99);
        for (const p of b.parts) for (const o of p.ports)
          assert.ok(o.y>=b.y-b.height/2 && o.y<=b.y+b.height/2);
      }
    }
  }
});

test('F-47 그림자 연출에서 전투·입력·보급 시간 정지 및 전투 인계, 컷인 끄기',()=>{
  for (const cutIns of [true,false]) {
    const s=usaEncounter(3,cutIns);
    s.player.safe=30;
    enterMain(s,.19);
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

test('F-47 전용 호위기는 살아 있는 양 날개에서 기존 발키리 판정으로 출격한다',()=>{
  const s=usaEncounter(3), b=boss(s,'usa_f47');
  b.deck=['escort','escort'];
  C.salvo(s,b);
  const pair=s.enemies.filter(e=>e.escort47);
  assert.deepEqual(pair.map(e=>e.side),[-1,1]);
  assert.ok(pair.every(e=>e.model==='valkyrie' && e.launched && e.r===14 && e.hp===78*s.difficulty.hp));
  b.parts[0].dead=true;
  s.enemies=[];
  C.salvo(s,b);
  assert.deepEqual(s.enemies.filter(e=>e.escort47).map(e=>e.side),[1]);
});

test('F-47은 상단에서 사격하고 편대를 호출한다',()=>{
  const s=usaEncounter(3),b=boss(s,s.waveSeed);
  s.player.safe=80;
  // Isolate this regular deck from the separate armor-break rage sequence.
  b.nextRage=90;b.ragedExposed=true;
  s.fire=20;b.deck=['split','escort','pulse','barrage','meteor','escort'];
  let drones=false, barrage=false;
  for(let i=0;i<120;i++){
    if(i===64) T.hit(s,b.parts[3],b.parts[3].max*.7);
    const {x,y}=b;
    C.advance(s,.1);
    drones ||= s.enemies.some(e=>e.launched && e.model==='valkyrie');
    barrage ||= b.phase===3 && s.bullets.length>=9;
    assert.ok(Math.abs(b.x-x)<10 && Math.abs(b.y-y)<3 && b.y<D.HEIGHT*.4);
    assert.ok(s.hazards.every(h=>h.signature && (h.full || ['split','pulse','meteor'].includes(h.kind))));
  }
  assert.ok(drones && barrage && b.phase===3);
});

test('미국 보스 진입 3종 무적, 이동, 시계, 일시 정지와 전투 인계',()=>{
  for (const i of [0,1,2]) {
    const s=usaEncounter(i);
    s.player.safe=30;
    enterMain(s);
    assert.equal(s.phase,'approach');
    s.sp=70; T.damagePlayer(s);assert.ok(!A.use(s,0));
    assert.equal(s.lives,3);
    const time=s.clock,elapsed=s.elapsed;
    s.mode='paused';C.advance(s,3);assert.equal(s.clock,time);
    s.mode='playing';
    if (i===2) {
      const {x,y,r}=D.cover(s.arrival);
      assert.equal(r*2,D.PILOT_SIZE*1.5);
      T.move(s,x-s.player.x,y-s.player.y);
    }
    C.advance(s,s.sector.intro-s.clock-.04);
    assert.ok(s.elapsed>elapsed && !('score' in s));
    assert.ok(!s.shots.length && !s.boss && !s.bullets.length);
    C.advance(s,.08);
    assert.ok(s.boss && s.boss.age>1 && !s.bullets.length && A.ready(s,2));
    assert.ok(s.boss.y>100 && s.player.safe>0);
  }
  const s=usaEncounter(2);
  s.player.safe=30;
  enterMain(s);
  const {x,y,r}=D.cover(s.arrival);
  // Same column, but a protruding hit core is outside the disc.
  T.move(s,x-s.player.x,y+r-D.CORE+1-s.player.y);
  C.advance(s,2.2);
  assert.ok(!s.arrival.sheltered && !('score' in s) && s.lives===3);
});
test('보스 감속 후 이동과 전리품 회수는 끊기지 않고 해안 돌파로 연결된다',()=>{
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
  assert.equal(us.phase,'passage');assert.equal(us.passage.id,'inlet');assert.equal(us.wreck,null);
  const age=item.age, x=us.player.x;
  T.move(us,20,10);C.advance(us,.85,{x:1,y:0});
  assert.ok(item.age>age && us.player.x>x);
  assert.equal(us.sector.route,'Outpost');
  finishFlight(us);
  assert.equal(us.sector.route,'Pacific');assert.equal(us.phase,'wave');
  assert.ok(us.clock<.1 && !us.mission && !us.settlements);
  assert.deepEqual(us.defeated,['usa_abrams']);
});

test('모든 지역에서 보스 파괴 후 감속·이륙·환경 교체가 이어진다',()=>{
  for (const [chapter,map] of D.CHAPTERS.entries()) {
    const s=fresh('kizaru',chapter);
    const b=boss(s,s.waveSeed);
    T.hit(s,b.parts[3],1e8); T.hit(s,b.parts[3],1e8);
    C.advance(s,.2);
    assert.equal(s.phase,'salvage');assert.equal(s.wreck.boss,b);
    assert.equal(s.wreck.rate,.25);
    assert.ok(!s.boss && !T.live(s).some(o=>o.part));
    C.advance(s,2.44);assert.equal(s.phase,map.code==='USA'?'passage':'depart');assert.ok(!s.wreck);
    assert.equal(s.sector,map.sectors[0]);
    C.advance(s,1.18);finishFlight(s);assert.equal(s.phase,'wave');assert.equal(s.encounter,1);
    assert.equal(s.sector,map.sectors[1]);
    assert.notEqual(s.sector.art,map.sectors[0].art);
    assert.equal(s.waveLength,map.sectors[1].duration);assert.equal(s.mission>0,map.code!=='USA');
  }
});

test('US equipment identifiers and four distinct stereo defeat buffers',()=>{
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
  for (const clip of buffers.concat(title,music,starts,synth.brakeRotor(ctx),synth.abrams(ctx))) {
    const L=clip.getChannelData(0),R=clip.getChannelData(1);
    assert.ok(rms(L)>.02 && rms(R)>.02);
    assert.notDeepEqual(L,R);
    if (buffers.includes(clip)) assert.equal(clip.duration,2.24);
  }
  assert.equal(new Set(buffers.map(b=>rms(b.getChannelData(0)))).size,4);
});

test('Q 검지 광선이 전방에서 폭발하고 W 검은 오른쪽부터 일반 적을 일격으로 벤다',ctx=>{
  baseDamage(ctx);
  const s=fresh(); s.sp=30;
  assert.equal(D.SKILLS.map(skill=>skill.key).join(''),'QWER');
  const x=s.player.x+13;
  const center=target(s,x,200),near=target(s,x-124,201),other=target(s,300,570);
  assert.ok(A.use(s,0)); A.update(s,.26);
  assert.equal(center.hp,100000);
  A.update(s,.02);
  assert.equal(center.hp,100000-440);
  A.update(s,.08);
  assert.equal(near.hp,100000-1100);assert.equal(other.hp,100000);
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

test('포드 원자로 레이저는 추락 중에도 횡단하며 궁극기 시전으로 중단되지 않는다',()=>{
  const s=usaEncounter(1), b=boss(s,s.waveSeed);
  b.deck=['reactor'];
  C.salvo(s,b);
  const h=s.hazards.find(o=>o.kind==='carrier');
  s.player.safe=0; s.player.x=h.start; s.player.y=D.HEIGHT-26;
  assert.ok(h.warn<.8); C.advance(s,h.warn-.04);
  assert.ok(!h.fired && h.end>h.start && s.lives===3);
  s.mode='paused';const warn=h.warn;C.advance(s,1);assert.equal(h.warn,warn);
  s.mode='playing';C.advance(s,.08);
  assert.ok(h.fired && s.lives===2);
  const start=h.x1;C.advance(s,.44);assert.ok(h.x1>start+60);
  assert.ok(s.hitStop && s.hazards.includes(h));
  C.advance(s,1.02);s.hazards=[];b.deck=['reactor'];C.salvo(s,b);
  const next=s.hazards[0];
  s.sp=40;assert.ok(A.use(s,3));assert.ok(s.hazards.includes(next));
  const dodge=usaEncounter(1), ford=boss(dodge,dodge.waveSeed);
  // Keep the first Hornet from adding an aimed shot to the beam-only dodge.
  T.hit(dodge,ford.parts[2],1e6);
  ford.deck=['reactor'];
  C.salvo(dodge,ford); dodge.player.x=D.WIDTH-15;dodge.player.safe=0;
  C.advance(dodge,dodge.hazards[0].warn+dodge.hazards[0].duration+.04);
  assert.equal(dodge.lives,3);assert.equal(dodge.hazards.length,0);
});

test('게임오버 재개는 같은 보스 진행도를 보존하고 80 SP와 잔기, 무적을 받는다',()=>{
  const s=usaEncounter(1), b=boss(s,s.waveSeed);
  const save=P.load({selectedStage:1});
  T.hit(s,b.parts[3],100);
  s.sp=33;s.power=5;
  assert.ok(!C.continueRun(s));
  for(let i=0;i<2;i++) {
    if(i) C.advance(s,.59);
    s.lives=0;s.player.safe=0;
    s.fire=100;C.salvo(s,b);
    T.damagePlayer(s);C.advance(s,.86);P.bank(s,save);
    assert.ok(C.continueRun(s) && !C.continueRun(s));
    assert.equal(s.boss,b);
    assert.deepEqual([s.sp,s.power,s.encounter,s.lives,s.continues],[Math.min(150,33+80*(i+1)),4-i,1,3,i+1]);
    assert.equal(b.parts[3].hp,b.parts[3].max-100);
    assert.ok(s.player.safe===3 && !s.hazards.length && !s.bullets.length);
    assert.equal(save.records.kizaru.total,s.kills);
  }
  s.victory=true; s.mode='result';assert.equal(C.continueRun(s),false);
});

test('B-21 원형 엄폐는 코어 바깥 테두리까지 포함하며 점수·획득 문구를 만들지 않는다',()=>{
  for (const offset of [0,1]) {
    const s=usaEncounter(2);
    s.player.safe=60;
    enterMain(s);
    const {x,y,r}=D.cover(s.arrival);
    const d=r-D.CORE+offset;
    T.move(s,x+.6*d-s.player.x,y+.8*d-s.player.y);
    C.advance(s,2.4);
    assert.equal(s.arrival.sheltered,!offset);
    assert.ok(!('score' in s) && !s.effects.some(f=>f.kind==='label'));
    assert.equal(s.lives,3);
  }
});

test('피격은 적과 실제 명중한 포트에서 점멸하고 광탄의 확대된 반구가 근처 적도 타격한다',ctx=>{
  baseDamage(ctx);
  for (const reduced of [false,true]) {
    const s=fresh();s.reduced=reduced;
    const e=target(s), adjacent=target(s,e.x+56,e.y);
    G.shot(s,'star',e.x,e.y+34,0,-1100,'#ffd13b',15,5);
    G.fly(s,.016);
    assert.equal(e.flash,D.HIT_TIME);
    assert.equal(e.hp,99985);assert.equal(adjacent.hp,100000-15*.55);
    assert.ok(s.effects.some(f=>f.kind==='dome' && f.size===54 && f.x===e.x));
    s.fire=1;C.advance(s,.32);
    assert.equal(e.flash,0);assert.ok(!s.effects.some(f=>f.kind==='dome'));
    const us=fresh('kizaru',1), engine=boss(us,'usa_raider').parts[2];
    const port=engine.ports[1];
    G.shot(us,'ray',port.x,port.y+25,0,-1120,'#fff',20,4);
    G.fly(us,.016);
    assert.equal(engine.flash,D.HIT_TIME);
    assert.equal(engine.hitPort,port);
  }
});

test('중간보스와 보스 16기의 명판 퇴장과 효과음은 일시정지 후에도 한 번만 발동한다',()=>{
  const old=IronGame.Audio.breach,calls=[];
  IronGame.Audio.breach=kind=>calls.push(kind);
  try {
    const s=fresh('kizaru',1);
    const stops=C.reviewRoute(D.CHAPTERS[1]).filter(t=>t.id && t.part!==6);
    for(const [i,{branch,at,id}] of stops.entries()) {
      s.player.safe=300;
      if (id==='usa_x37b') C.advance(s,s.space.duration-s.space.age+.05);
      else C.advance(s,at-s.clock+.05);
      C.advance(s,D.plateStart(s)-s.clock);
      assert.equal(calls.length,i);
      s.mode='paused';C.advance(s,.6);s.mode='playing';
      assert.equal(calls.length,i);
      C.advance(s,D.BREAK_TIME+.16);
      assert.equal(calls[i],branch);
      if (D.BOSSES[id].mid) {finishMid(s,id);continue;}
      const c=s.boss.parts[3];T.hit(s,c,1e8);T.hit(s,c,1e8);
      C.advance(s,3.75);finishFlight(s);
    }
    assert.deepEqual(calls,stops.map(t=>t.branch));
  } finally { IronGame.Audio.breach=old; }
});

test('미국 38회 항공 출격 중 28회는 시차를 두고 분산하고 해군 외 전장마다 여섯 경로를 시연한다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,pace:1});
  let total=0,split=0;
  for(let stage=0;stage<4;stage++) {
    const routes=new Set(), waves=new Map();
    for(const part of [0,2]){
      C.jump(s,stop(s,stage,part));
      const plan=s.plan.filter(p=>['sweep','strafe','drones','airWing'].includes(p.kind)
        && (p.at<s.sector.midAt)===(part===0));
      total+=plan.length;
      split+=plan.filter(p=>p.dispersed).length;
      assert.equal(plan.filter(p=>!p.dispersed && p.kind!=='airWing' && !p.role).length,stage===1 && part===2?0:1);
      assert.ok(plan.every(p=>!p.dispersed || (!p.role && p.kind!=='airWing')));
      while(s.phase==='wave' || s.phase==='approach' && D.BOSSES[s.waveSeed].raid ||
            s.boss?.def.raid || s.falling?.def.raid){
        C.advance(s,.05);
        for(const e of s.enemies) if(e.path) {
          assert.ok(Number.isFinite(e.bank) && Math.abs(e.bank)<=.93 && e.x>=22 && e.x<=D.WIDTH-22);
          assert.ok(e.kind==='fighter' && !e.ground && !e.wing);
          routes.add(e.path.route);
          if(!waves.has(e.formation)) waves.set(e.formation,new Set());
          waves.get(e.formation).add(e);
        }
      }
    }
    assert.equal(routes.size,stage===1?0:6);
    assert.equal(waves.size,[5,0,11,12][stage]);
    for(const [group,units] of waves) {
      assert.equal(units.size,group.count);
      assert.equal(new Set([...units].map(e=>e.path.route)).size,group.count);
      assert.equal(new Set([...units].map(e=>e.delay)).size,group.count);
      assert.ok([...units].every(e=>e.fire>2),'all ships should fire before the boss cut');
    }
  }
  assert.deepEqual([total,split],[38,28]);
  assert.ok(!fresh().plan.some(p=>p.dispersed));
});

test('분산 비행은 도중에 경로를 바꾸지 않고 기절과 일시정지 후 이어지며 전멸 보급은 한 번만 지급한다',()=>{
  const s=usaEncounter(2);s.fire=s.player.safe=60;
  C.advance(s,1.95-s.clock);
  const flight=s.enemies.filter(e=>e.path);
  assert.equal(flight.length,5);
  const e=flight[0], {x,y,age,path}=e;
  e.stun=.15;s.mode='paused';
  C.advance(s,1);
  s.mode='playing';C.advance(s,.11);
  assert.deepEqual([e.x,e.y,e.age],[x,y,age]);
  C.advance(s,.4);
  assert.ok(e.y>y && e.path===path);
  s.items=[];
  for (const t of flight.slice(1)) T.hit(s,t,1e5);
  assert.equal(s.items.length,0);
  T.hit(s,e,1e5);
  assert.deepEqual(s.items.map(t=>t.id),['P']);
});

test('일반 편대와 함재기는 출격마다 경로와 점사 시각을 바꾸고 보급 시각은 유지한다',()=>{
  const original=Math.random;
  try {
    const runs=[.04,.96].map(n=>{
      Math.random=()=>n;
      const s=fresh(); s.fire=s.player.safe=10;
      C.advance(s,2.35);
      const sea=usaEncounter(1);
      sea.fire=sea.player.safe=60;
      enterMid(sea);
      finishMid(sea);passRaid(sea,1);sea.player.safe=60;
      C.advance(sea,sea.plan.find(p=>p.kind==='airWing').at+.5-sea.clock);
      const wing=sea.enemies.filter(e=>e.wing);
      assert.equal(wing.length,5);
      return {
        supply:s.plan.filter(p=>p.kind==='supply').map(p=>p.at),
        timing:s.plan.filter(p=>p.kind==='formation').map(p=>p.at),
        formation:s.enemies.map(e=>[e.x,e.y,e.fire]),
        route:wing[0].formation.route,
        paths:wing.map(e=>[e.x,e.y,e.bank,e.fire])
      };
    });
    assert.deepEqual(runs[0].supply,runs[1].supply);
    for (const key of ['timing','formation','route','paths']) assert.notDeepEqual(runs[0][key],runs[1][key]);
  } finally { Math.random=original; }
});

test('미국 군항과 외해의 수상함·잠수함은 41척, 함재기는 두 차례에 걸쳐 8기만 출격한다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,pace:1});
  const models={};
  for(const part of [stop(s,1),stop(s,1,2)]) {
    C.jump(s,part);
    const ships=new Set(),planes=new Set(),flights=new Set(),weapons=new Set();
    while(s.phase==='wave' || s.phase==='approach' && D.BOSSES[s.waveSeed].joint ||
        s.boss?.def.joint || s.falling?.def.joint) {
      C.advance(s,.05);
      for (const e of s.enemies) {
        if (ships.has(e) || planes.has(e)) continue;
        if (e.ground) {
          ships.add(e);
          models[e.model]=(models[e.model]||0)+1;
          if(e.model==='tender') assert.equal(e.cargo,'P');
        } else {
          assert.ok(['f35c','hornet','deck'].includes(e.model));
          planes.add(e); flights.add(e.formation);
        }
      }
      for (const h of s.hazards) if(h.kind==='torpedo' && h.launched) {
        assert.equal(h.source.model,'attackSub');
        weapons.add(h);
      }
    }
    assert.equal(ships.size,part===stop(s,1)?19:22);
    assert.equal(weapons.size,part===stop(s,1)?4:6);
    assert.equal(flights.size,1);
    assert.equal(planes.size,part===stop(s,1)?3:5);
  }
  assert.deepEqual(models,{burke:16,frigate:13,attackSub:10,tender:2});
});

test('잠수함은 시차를 두고 양쪽을 조준하고 발사 전 격침한 쪽의 어뢰만 사라진다',()=>{
  const s=usaEncounter(1);
  s.fire=s.player.safe=30;
  const target=s.player.x;
  for(let i=0;i<140 && !s.hazards.some(h=>h.kind==='torpedo');i++) C.advance(s,.05);
  const first=s.hazards.find(h=>h.kind==='torpedo');
  assert.ok(first && !first.launched);
  const secondBoat=s.enemies.find(e=>e.model==='attackSub' && e!==first.source);
  assert.ok(secondBoat && secondBoat.side===-first.source.side);
  T.hit(s,first.source,1e7);
  C.advance(s,.85);
  assert.ok(!s.hazards.includes(first));
  const second=s.hazards.find(h=>h.source===secondBoat);
  assert.ok(second && !second.launched && (first.x1-target)*(second.x1-target)<0);
  s.player.x=80;
  C.advance(s,.55);
  assert.ok(second.launched && second.x1===target+34*secondBoat.side);
  T.hit(s,secondBoat,1e7);C.advance(s,.1);
  assert.ok(s.hazards.includes(second));
});

test('외해 진입, 버지니아급 잠수함 중간 보스 격침, 함재기 지원 한 차례, 포드 순으로 교전한다',()=>{
  const s=usaEncounter(1);
  s.fire=60;s.player.safe=60;
  passRaid(s,0);
  C.advance(s,s.sector.midAt-.2-s.clock);
  assert.ok(!s.boss && s.enemies.every(e=>e.model!=='deck'));
  C.advance(s,1.5);
  assert.equal(s.phase,'approach');
  assert.equal(s.waveSeed,'usa_sub');
  assert.ok(s.arrival.duration>=3.5 && !s.boss);
  C.advance(s,s.arrival.duration-s.clock+.08);
  const sub=s.boss;
  assert.ok(sub.mid && sub.def.id==='usa_sub' && sub.parts[3].max>6000);
  const count=s.stage.spawned;
  // The faster third draw can be a dive. Keep this surface-kill case
  // deterministic; the separate dive test checks underwater immunity.
  s.player.safe=60;sub.deck=['tubes','silos','tubes'];C.salvo(s,sub);
  assert.equal(s.hazards.filter(h=>h.kind==='torpedo').length,2);
  C.advance(s,4);
  assert.equal(s.stage.spawned,count);
  assert.equal(sub.attack,'tubes');
  assert.ok(!sub.cloak);
  finishMid(s);
  assert.ok(s.midDefeated && !s.boss && s.items.some(i=>i.id==='SP'));
  assert.equal(s.phase,'wave');assert.equal(s.defeated.length,1);
  s.fire=s.player.safe=50;
  passRaid(s,1);
  const waves=new Set(),airframes=new Set();
  for(let n=0;n<100 && s.clock<s.waveLength-.43;n++) {
    C.advance(s,.25);
    for (const e of s.enemies) if(e.wing) {
      waves.add(e.formation); airframes.add(e.model);
      assert.ok(Number.isFinite(e.bank) && e.x>0 && e.x<D.WIDTH);
    }
  }
  assert.ok([...waves].every(w=>[0,1,2].includes(w.route)));
  assert.deepEqual([...airframes].sort(),['deck','f35c']);
  assert.equal(waves.size,1); assert.equal(s.stage.spawned-count,28);
  C.advance(s,.5);
  assert.equal(s.phase,'approach'); assert.equal(s.waveSeed,'usa_ford');
  assert.equal(s.enemies.length,0);
});

test('필살기는 예고가 끝날 때 판정하며 키자루 궁극기 중에도 유지된다',()=>{
  for (const [i,round,kind,count] of [[2,1,'bomb',6],[3,0,'split',5],[3,4,'meteor',3]]) {
    for (const dodge of [false,true]) {
      const s=usaEncounter(i), b=boss(s,s.waveSeed);
      // A direct spawn skips the ordinary approach which clears the
      // introductory fighter wave. Isolate the warning we are measuring.
      s.enemies=[];s.bullets=[];
      b.round=round;s.player.safe=0;s.fire=3;
      b.deck=[kind==='bomb'?'ghost':kind];
      C.salvo(s,b);
      if(kind==='bomb') {
        C.advance(s,.51);
        // The decoys are individually tested. Here isolate impact timing.
        s.bullets=[];
      }
      assert.equal(s.hazards.length,count);
      const h=s.hazards.find(o=>o.line ? o.x1===D.WIDTH/2 : true);
      assert.equal(h.kind,kind);
      s.player.x=dodge?12:h.x1;
      s.player.y=dodge?D.HEIGHT-15:h.line?h.y1-30:h.y1;
      if (dodge && kind==='split') s.player.x=D.WIDTH*.35;
      C.advance(s,h.warn-.04); assert.equal(s.lives,3);
      s.mode='paused';const warn=h.warn;C.advance(s,.2);assert.equal(h.warn,warn);
      s.mode='playing';C.advance(s,.08);assert.equal(s.lives,dodge?3:2,kind);
      if(!dodge) C.advance(s,1.45);
      const pending=s.hazards.filter(h=>!h.mount?.dead);
      s.sp=40;assert.ok(A.use(s,3));
      assert.ok(pending.every(h=>s.hazards.includes(h) || h.mount?.dead || h.reflector?.dead));
      assert.ok(!s.bullets.some(T.cuttable));
    }
  }
});
test('F-47은 세 필살기를 무작위로 섞고 전기장 고리에는 회피할 틈이 있다',()=>{
  const s=usaEncounter(3),b=boss(s,s.waveSeed);
  // The two flight patterns and enraged interrupt can delay the final
  // draw from the shuffled deck beyond the old 20.9 second window.
  s.fire=s.player.safe=48;
  const seen=new Set();
  for(let j=0;j<440 && seen.size<3;j++) {
    C.advance(s,.1);
    for(const h of s.hazards) if (!h.full) seen.add(h.kind);
  }
  assert.deepEqual([...seen].sort(),['meteor','pulse','split']);
  b.deck=['pulse'];
  T.clear(s);s.enemies=[];b.round=2;C.salvo(s,b);
  const gap=s.hazards[0].gap;
  C.advance(s,.8);
  assert.ok(s.bullets.length>60 && s.bullets.every(o=>Math.abs(Math.atan2(o.vy,o.vx)-gap)>.19));
});

function passRaid(s,n) {
  const next=s.sector.raids?.[n];
  if (!next) return;
  s.player.safe=60;
  C.advance(s,next.at-s.clock+.04);
  if (s.cutIns) {
    assert.equal(s.waveSeed,next.id);
    C.advance(s,D.BOSSES[next.id].intro-s.clock+.04);
  }
  finishMid(s,next.id);
  s.player.safe=30;
  assert.ok(s.phase==='wave' && Math.abs(s.clock-next.at)<.13 && s.raidIndex===n+1);
}
function enterMid(s) {
  while(s.sector.raids?.[s.raidIndex]?.at<s.sector.midAt) passRaid(s,s.raidIndex);
  C.advance(s,s.sector.midAt-s.clock+.04);
  if (s.cutIns) {
    assert.equal(s.phase,'approach');
    assert.equal(s.waveSeed,s.sector.midboss);
    C.advance(s,s.sector.midIntro-s.clock+.04);
  }
  assert.equal(s.boss?.def.id,s.sector.midboss);
}
function enterMain(s,advance=.04) {
  enterMid(s);
  finishMid(s);s.player.safe=30;
  if (s.space) clearOrbit(s);
  while(s.sector.raids?.[s.raidIndex]) passRaid(s,s.raidIndex);
  s.player.safe=30;
  C.advance(s,s.waveLength-s.clock+advance);
  assert.equal(s.waveSeed,s.sector.boss);
}
function finishMid(s,id=s.sector.midboss) {
  assert.equal(s.boss?.def.id,id);
  const c=s.boss.parts[3];
  T.hit(s,c,1e8);
  if (s.boss.breakAway) C.advance(s,D.REAR_CUT+.04);
  T.hit(s,c,1e8);
  C.advance(s,1.53);
  if (id==='usa_x37b') assert.equal(s.phase,'reentry');
  finishFlight(s);
}
function clearOrbit(s) {
  assert.ok(s.space && !s.aloft);
  s.player.safe=60;
  C.advance(s,s.space.duration-s.space.age+(s.cutIns?D.BOSSES.usa_x37b.intro:0)+.05);
  finishMid(s,'usa_x37b');
  assert.ok(!s.space && s.aloft && s.waveSeed==='usa_f47');
}

test('키자루 P10은 끊김 없는 한 줄로 표적을 재탐색하고 피격 시 사라진다',ctx=>{
  baseDamage(ctx);
  const s=fresh();s.power=10;
  const a=target(s,62,310),b=target(s,D.WIDTH-37,132);
  G.update(s,.01);
  assert.equal(s.shots.length,0);
  assert.equal(s.ray.lock,a);
  assert.equal(s.ray.width,23);
  assert.equal(a.hp,1e5-900);
  assert.equal(b.hp,1e5);
  a.dead=true;
  G.update(s,.01);
  assert.equal(s.ray.lock,b);assert.equal(b.hp,1e5);
  assert.ok(Math.abs(T.distance(s.ray.points.at(-1),b)-b.r-11.5)<.001);
  G.update(s,.12);
  assert.equal(b.hp,1e5-900);
  s.player.safe=0;T.damagePlayer(s);
  assert.equal(s.power,9);assert.equal(s.ray,null);
});

test('고죠 P5 뒤 유도탄이 좌우 적을 추적하고 표적 소실 후 재조준하며 피격으로 해제된다',()=>{
    const s=fresh('gojo');
    s.power=5;get(s,'P');
    const left=target(s,44,210), right=target(s,D.WIDTH-44,230);
    G.update(s,.016);
    assert.equal(s.shots.length,5);
    const [a,,,,b]=s.shots;
    assert.ok(s.shots.every(o=>o.kind==='seeker' && !o.pierce && o.trail.length===1));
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

test('무하한은 근거리 적탄에만 최대 40% 감속을 적용하고 원래 속도를 보존한다',()=>{
  for(const id of ['gojo','kizaru']) {
    const s=fresh(id), y=s.player.y;
    bullet(s,0,0,0,120);bullet(s,D.INFINITY_RADIUS/2,0,0,120);bullet(s,D.INFINITY_RADIUS,0,0,120);
    C.advance(s,1/120);
    assert.deepEqual(s.bullets.map(b=>+((b.y-y).toFixed(4))),id==='gojo'?[.6,.8,1]:[1,1,1]);
    s.player.x=15;
    const prev=s.bullets[0].y;
    C.advance(s,1/120);
    assert.equal(s.bullets[0].y,prev+1);
    assert.ok(s.bullets.every(b=>b.vy===120));
  }
});

test('아파치 소개와 격추 뒤 보급·추락·후속 편대전을 거쳐 에이브람스로 인계한다',()=>{
  for (const cut of [true,false]) {
    const s=usaEncounter(0,cut);
    s.player.safe=60;s.fire=45;
    C.advance(s,s.sector.midAt+.48);
    if (cut) {
      assert.equal(s.phase,'approach');assert.equal(s.waveSeed,'usa_apache');
      assert.ok(!s.boss && !s.hazards.length && !s.shots.length && !s.enemies.length);
      s.sp=40; T.damagePlayer(s);
      assert.equal(s.lives,3);assert.ok(!A.use(s,0));
      C.advance(s,s.sector.intro);
    }
    C.advance(s,.82);
    assert.equal(s.boss?.def.id,'usa_apache');
    assert.ok(s.boss.mid && s.waveSeed==='usa_abrams');
    const c=s.boss.parts[3];
    s.items=[];T.hit(s,c,c.max);T.hit(s,c,c.max);
    assert.ok(!('score' in s));
    assert.deepEqual(s.items.map(o=>o.id),['SP']);
    C.advance(s,.5);
    assert.ok(s.midDefeated && s.phase==='down' && s.falling.mid && !s.boss && !s.defeated.length);
    C.advance(s,1.05);
    assert.equal(s.phase,'wave');
    assert.ok(!s.falling && s.clock>s.sector.midAt && s.waveLength-s.clock>10);
    s.fire=s.player.safe=45;
    const checkpoint=s.stage.spawned;
    C.advance(s,4.1);
    assert.ok(!s.boss && s.enemies.length>0 && s.stage.spawned>checkpoint);
    C.advance(s,s.waveLength-s.clock+.05);
    assert.equal(s.phase,cut?'approach':'warning');
    C.advance(s,cut?3.2:2.2);
    assert.ok(!s.falling && s.boss.def.id==='usa_abrams' && s.encounter===0);
  }
});

test('헬파이어는 양쪽에서 시차 발사하고 발사 전 파괴된 장착대의 탄만 취소한다',()=>{
  const s=usaEncounter(0),b=boss(s,'usa_apache');
  s.fire=s.player.safe=10;
  b.deck=['hellfire'];C.salvo(s,b);
  const [left,right]=s.hazards;
  assert.ok(left.kind==='hellfire' && right.kind==='hellfire' && left.bend<0 && right.bend>0);
  assert.ok(left.source===b.parts[0] && right.source===b.parts[1]);
  assert.ok(left.x1<s.player.x && right.x1>s.player.x);
  const lock=left.x1;
  T.move(s,110,0);C.advance(s,.73);
  assert.ok(left.launched && !right.launched && left.x1===lock);
  assert.ok(left.x<left.x0+(left.x1-left.x0)*left.travel);
  T.hit(s,b.parts[0],1e7);T.hit(s,b.parts[1],1e7);C.advance(s,.45);
  assert.equal(s.hazards.length,1);assert.equal(s.hazards[0],left);
  C.advance(s,.5);
  assert.ok(left.fired && left.x===lock && left.y===left.y1);
});

test('보스 17기 모두 공격 순서를 섞고 한 묶음과 다음 묶음 사이에도 같은 공격을 피한다',()=>{
  const original=Math.random;
  try {
    for (const id of D.CHAPTERS[1].sectors.flatMap(encounters)) {
      const size=D.BOSSES[id].fusion?6:D.BOSSES[id].joint?3:D.BOSSES[id].mid?6:9;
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

test('B-21은 이탈 후 폭격하고 깜빡이며 재진입할 때까지 무적이다. 선행 Ult 도중에도 폭격을 지속한다',()=>{
  for (const cast of [false,true]) {
    const s=usaEncounter(2),b=boss(s,s.waveSeed),c=b.parts[3];
    b.deck=['ghost'];s.fire=10;s.player.safe=10;
    C.salvo(s,b);C.advance(s,.42);
    assert.ok(b.cloak && !s.hazards.length && !T.live(s).includes(c));
    if(cast) {s.sp=40;assert.ok(A.use(s,3));}
    C.advance(s,.21);
    assert.equal(s.hazards.length,6);
    C.advance(s,2.36);
    T.hit(s,c,500); assert.equal(c.hp,c.max);
    assert.ok(b.cloak.age>2.84 && !T.live(s).includes(c));
    C.advance(s,.72);
    assert.ok(!b.cloak && T.live(s).includes(c));
    T.hit(s,c,500);assert.equal(c.hp,c.max-500);
  }
});

test('미국 전용 30가지 공격이 발사 또는 충전 시 사운드를 호출하고 스텔스 복귀음은 한 번만 난다',()=>{
  const audio=IronGame.Audio, {signature,lightSound}=audio, heard=[];
  const cases={
    usa_sub:[['tubes','torpedo'],['silos','cruise'],['breach','submerge']],
    usa_apache:[['rockets','rocket'],['chain'],['hellfire']],
    usa_abrams:[['cannon'],['shrapnel'],['triple'],['salvoArc','shell'],['canister','cannon'],['flanks','chain']],
    usa_ford:[['reactor','sweep'],['broadside'],['catapult'],['deckVLS','cruise'],['ciws','chain'],['overwatch','catapult']],
    usa_raider:[['pincer'],['curtain'],['ghost','bomb'],['scatter','bomb'],['pods','rocket'],['carpetRun','release']],
    usa_f47:[['pulse'],['meteor'],['split'],['escort'],['barrage'],['twist','pulse']]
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

test('단일 표적에 대한 유도 일제 사격은 모든 파일럿에서 P5 폭발 포함 피해보다 강하다',ctx=>{
  baseDamage(ctx);
  for (const id of Object.keys(D.SUITS)) {
    function volley(power) {
      const s=fresh(id), t=target(s,s.player.x,225);
      s.power=power;
      G.update(s,1/120);
      for(let i=0;i<90;i++) G.fly(s,1/120);
      return 1e5-t.hp;
    }
    const normal=volley(5), final=volley(D.SUITS[id].maxPower);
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

test('고죠 Q 관통과 넉백, W 흡인 12회, E 직선 피해와 범위 밖 안전',ctx=>{
  baseDamage(ctx);
  const s=fresh('gojo');s.sp=60;s.fire=60;
  const p=s.player, focus=target(s,p.x,p.y-130);
  const wing=C.spawn(s,'fighter',p.x+17,p.y-100);
  A.use(s,0);A.update(s,.17);
  for (let i=0;i<12;i++) G.fly(s,.01);
  assert.ok(wing.dead && s.effects.some(e=>e.kind==='recoil' && e.push.y<0));
  assert.equal(focus.hp,1e5-1190);
  assert.ok(focus.push.y<0);
  const y=focus.y; C.advance(s,.08);assert.ok(focus.y<y);
  A.use(s,1);
  const vortex=s.skills.find(c=>c.id==='vortex');
  const a=target(s,vortex.x+126,vortex.y);
  A.update(s,.15);
  assert.ok(a.hp===1e5 && T.distance(a,vortex)<90);
  for(let i=0;i<265;i++) A.update(s,.01);
  assert.ok(T.distance(a,vortex)<1 && a.hp===1e5-175*12);
  const off=target(s,15,vortex.y);
  A.use(s,2);A.update(s,1.99);
  assert.equal(a.hp,1e5-175*12); A.update(s,.01);
  assert.equal(off.hp,1e5);
  assert.equal(a.hp,1e5-175*12-22000);
  assert.ok(!s.sp && !s.ultimateTime);
});

test('무량공처는 전장 양쪽에 6회 피해, 4초 무적과 감속, 도약과 복귀를 보장한다',ctx=>{
  baseDamage(ctx);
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
  for(const a of targets) assert.equal(a.hp,1e5-8000);
  assert.ok(!s.ultimateTime && s.ultimateShots===6);
});

test('별점만 바꾼 동일 전장에서 실제 발사 속도와 보스 주기를 비교한다',()=>{
  const map=D.CHAPTERS[0], original=map.stars;
  try {
    let prior;
    for (const stars of [1,2,2.5,3,3.5,4,4.5,5]) {
      map.stars=stars;
      const s=fresh();
      s.plan=[];s.fire=10;
      C.spawn(s,'fighter',120,85,{formation:{},offset:0,type:0,side:1,delay:0,fire:0});
      C.spawn(s,'heavy',300,120,{side:1,fire:0});
      C.advance(s,1/120);
      const speed=b=>Math.hypot(b.vx,b.vy);
      const aim=speed(s.bullets[0]);
      const count=s.bullets.length;
      assert.equal(count,4+(stars>=4?2:0));
      s.bullets=[];
      const b=boss(s);
      b.deck=['rake'];
      C.salvo(s,b);
      const main=speed(s.bullets[0]),interval=b.timer;
      if (prior) {
        assert.ok(aim>prior.aim && main>prior.main && interval<prior.interval,stars+'★');
        assert.ok(count>=prior.count);
      }
      assert.equal(b.parts[3].max,D.BOSSES.kor_aegis.hp*s.difficulty.hp);
      prior={aim,count,main,interval};
    }
  } finally { map.stars=original; }
});

test('최대 강화 후방 표적을 먼저 생성해도 첫 접촉에서 광선과 각 유도탄이 멈춘다',()=>{
  for (const id of ['kizaru','gojo']) {
    const s=fresh(id);
    s.power=s.suit.maxPower;
    const rear=target(s,210,150),front=target(s,210,389);
    G.update(s,1/120);
    if (id==='kizaru') {
      const end=s.ray.points.at(-1);
      assert.equal(s.ray.port,end);
      assert.equal(end.y,front.y+front.r+11.5);
      assert.ok(s.ray.points.every(o=>o.y>=end.y));
    } else {
      for (let i=0;i<85;i++) G.fly(s,1/120);
      assert.equal(s.shots.length,0);
    }
    assert.ok(front.hp<100000);
    assert.equal(rear.hp,100000);
  }
});

test('미국 키자루 P10 일반기는 일반 난이도에서 비치명 3회 맞아야 격추된다',ctx=>{
  baseDamage(ctx);
  for(const [power,hits] of [[10,3]]) {
    const s=fresh('kizaru',1);
    s.power=power;
    const t=C.spawn(s,'fighter',s.player.x,240);
    for(let i=1;i<=hits;i++) {
      s.fire=0;G.update(s,.01);
      assert.equal(!!t.dead,i===hits);
    }
  }
  const s=fresh('kizaru',1);
  s.power=5;
  const t=C.spawn(s,'turret',120,200);
  T.hit(s,t,t.hp*.25);
  get(s,'P');
  const hp=t.hp;
  assert.ok(Math.abs(hp-2130*s.difficulty.hp*.75)<1e-6);
  s.power=5;get(s,'P');
  assert.equal(t.hp,hp);
  assert.equal(C.spawn(s,'supply',12,34).hp,82*s.difficulty.hp);
  for (const [pilot,stage] of [['gojo',1],['kizaru',0]]) {
    const other=fresh(pilot,stage);other.power=6;
    assert.ok(Math.abs(C.spawn(other,'fighter',21,100).hp-610*other.difficulty.hp)<1e-6);
  }
});

test('버지니아 착탄 뒤 물살과 전장 시계는 0.16배로 감속하고 부드럽게 복귀한다',()=>{
  const at=t=>D.seaTime(t+D.VIRGINIA.impact);
  assert.equal(at(0),0);
  for (let i=1;i<=600;i++) {
    const rate=(at(i/100)-at((i-1)/100))*100;
    assert.ok(rate>=.1599 && rate<=1.0001);
    if (i>10 && i<=260) assert.ok(Math.abs(rate-.16)<1e-9);
    if (i>400) assert.ok(Math.abs(rate-1)<1e-9);
  }
  const s=usaEncounter(1),b=boss(s,'usa_sub');
  b.launch=.01;C.advance(s,2.52);
  const {time,scroll}=s;
  C.advance(s,2);
  assert.ok(Math.abs(s.time-time-.32)<1e-7);
  assert.ok(Math.abs(s.scroll-scroll-.32*.18*s.map.speed)<1e-7);
  assert.equal(s.lives,3);
});

test('버지니아 탄두는 화면 안으로 재진입하고 보호막·추락·부활 없이 핵 결말로만 이어진다',()=>{
  for(const [x,y] of [[12,24],[D.WIDTH-12,D.HEIGHT-24],[210,514]]) {
    const s=usaEncounter(1),b=boss(s,'usa_sub');
    Object.assign(s.player,{x,y,shield:2,safe:2});b.launch=.01;
    C.advance(s,.05);
    const k=s.strike;
    assert.ok(k.impactX>=.24 && k.impactX<=.76 && k.impactY>=.30 && k.impactY<=.68);
    assert.ok(!s.player.safe && !s.player.shield && !s.hitStop);
    C.advance(s,3.72);
    assert.ok(!s.hitStop && !s.player.descent && s.lives===3);
    assert.deepEqual([s.player.x,s.player.y],[x,y]);
    C.advance(s,4.43);
    assert.ok(s.defeat==='nuclear' && !C.continueRun(s));
  }
});

test('P6 강화 시 병종별 내구도와 남은 비율을 보존하고 재획득으로 적을 수리하지 않는다',()=>{
  const s=fresh();
  s.power=5;
  const plane=C.spawn(s,'fighter',66,210);
  T.hit(s,plane,plane.hp/2);
  get(s,'P');
  const wing=C.spawn(s,'fighter',155,250);
  assert.equal(plane.hp,wing.hp/2);
  const vehicle=C.spawn(s,'turret',202,130),ship=C.spawn(s,'gunboat',276,250),heavy=C.spawn(s,'heavy',320,232);
  assert.ok(wing.hp>2*345 && vehicle.hp>wing.hp && ship.hp>vehicle.hp && heavy.hp>ship.hp);
  const hp=wing.hp;
  T.hit(s,wing,110); s.power=5; get(s,'P');
  assert.equal(wing.hp,hp-110);
  assert.equal(C.spawn(s,'supply',205,215).hp,82*s.difficulty.hp);
});

test('보스 354종의 포트 밖 본체도 명중하며 그림의 투명 모서리에는 피격되지 않는다',()=>{
  for (const id of Object.keys(D.BOSSES)) {
    const s=fresh(), b=boss(s,id), core=b.parts[3];
    const w=b.width||296,h=b.height||210;
    const tap=(x,y)=>{
      G.shot(s,'ray',x,y,0,-1,'#fff',30,1);
      G.fly(s,1/120);s.shots=[];
    };
    tap(b.x-w/2,b.y+h/2);
    assert.ok(b.parts.every(p=>p.hp===p.max),'outside '+id);
    // No live mount may stand in for the body after it has been destroyed.
    for (const part of b.parts.slice(0,3)) part.dead=true;
    let found=false;
    for (const fx of [0,.13,-.13,.21,-.21]) for (const fy of [-.05,-.15,-.24,.22]) {
      const x=b.x+w*fx, y=b.y+h*fy;
      if (T.distance({x,y},core)<=core.r+2) continue;
      tap(x,y);
      if (core.hp<core.max) found=true;
    }
    assert.ok(found,'hull '+id);
  }
});

test('푸젠은 사출로 세 개를 개별 파괴할 수 있고 출격 직전 차단과 함포 전환을 지원한다',()=>{
  const s=fresh('kizaru',3), b=boss(s,'chn_fujian');
  b.deck=['relay','scissors','scramble'];
  s.player.safe=s.fire=40;
  C.salvo(s,b);
  assert.equal(b.launches.length,3);
  assert.deepEqual(new Set(b.launches.map(q=>q.rail)),new Set([0,1,2]));
  const first=b.launches[0].rail;
  T.hit(s,b.parts[first],1e6);
  C.advance(s,.85);
  assert.equal(s.enemies.length,0);
  C.advance(s,1.1);
  assert.equal(s.enemies.filter(e=>e.emals).length,2);
  C.salvo(s,b);
  assert.ok(b.launches.every(q=>q.rail!==first));
  for (const p of b.parts.slice(0,3)) T.hit(s,p,1e6);
  s.bullets=[];
  C.salvo(s,b);
  assert.equal(b.launches.length,0);
  assert.equal(s.bullets.length,6);
  assert.ok(!s.hazards.some(h=>h.kind==='carrier'));
  const [left,right]=b.parts.slice(4);
  assert.equal(s.parts,3);
  s.bullets=[];
  T.hit(s,left,left.max);C.salvo(s,b);
  assert.ok(s.bullets.length && s.bullets.every(o=>o.x===right.x));
  s.bullets=[];
  T.hit(s,right,right.max);C.salvo(s,b);
  assert.equal(s.notice.text,'WEAPONS DISABLED');
  assert.ok(!s.bullets.length && !s.enemies.some(e=>e.dead));
});

test('고죠 W는 창, E는 허식 무라사키이며 흡인과 관통 채널이 각각 연결된다',()=>{
  const s=fresh('gojo');
  assert.deepEqual(s.suit.skills,['Reversal Red','Lapse Blue','Hollow Purple','Unlimited Void']);
  assert.equal(D.actions(s.suit)[1].id,'vortex');
  assert.equal(D.actions(s.suit)[2].id,'lance');
});

test('작전 43개에 전장 172개, 중간보스 180기, 보스 173기의 독립 그림과 무장이 있다',()=>{
  const all=Object.values(D.BOSSES),art=new Set(),frames=new Set();
  assert.equal(all.length,354);
  const base={usa_apache:5800,usa_abrams:8000,usa_sub:7100,usa_ford:11000,usa_raider:12000,
    usa_f47:20500,kor_aegis:6200,jpn_izumo:6200,jpn_asev:13800,chn_sichuan:6200,
    chn_fujian:15700,rus_nakhimov:6200,isr_saar:6200};
  for (const [id,oldHP] of Object.entries(base)) assert.ok(D.BOSSES[id].hp>=10*oldHP,id);
  for (const m of D.CHAPTERS) for (const [i,v] of m.sectors.entries()) {
    art.add(v.art);
    assert.equal(v.boss,m.bosses[i]);
    assert.ok(v.midAt>0 && v.duration>v.midAt+6);
    for (const units of [v.before,v.after]) {
      assert.ok(units.some(h=>D.medium(D.HULLS[h])==='air'));
      assert.ok(units.every(h=>D.HULLS[h] && IronGame.Atlas[h]));
    }
    for (const id of encounters(v)) {
      const d=D.BOSSES[id];
      if (d.joint) assert.equal(m.code,"USA"); else assert.equal(d.country,m.code);
      assert.equal(d.mid,id===v.midboss || !!d.raid);
      assert.equal(d.branch,i);
      assert.ok(d.hp>=58000 && d.name && d.arms);
      const deck=C.patterns(d);
      assert.ok(deck.length===(d.mid?3:6)+3*Number(d.country==='USA' || !!d.fusion) && new Set(deck).size===deck.length && deck.every(k=>D.attackName(d,k)));
      const crop=IronGame.Atlas[d.hull];
      frames.add(crop?crop.sheet+':'+crop.rect.join():d.hull);
    }
  }
  assert.equal(art.size,172);assert.equal(frames.size,354);
  assert.match(D.BOSSES[D.CHAPTERS[3].sectors[2].boss].name,/J-20/);
});

test('연속 타격은 실제 피해량과 부위의 명중 위치를 묶어 표시하고 폭발은 공중·수면을 구분한다',()=>{
  const s=fresh('gojo',1);
  const b=boss(s,'usa_abrams'), core=b.parts[3];
  s.fire=s.player.safe=100;
  T.hit(s,core,300);
  T.hit(s,core,510);
  assert.equal(b.hit.amount,810);
  assert.equal(b.hit.hits,2);
  assert.equal(s.effects.filter(f=>f.kind==='damage').length,1);
  assert.equal(b.contact.kind,'contact');
  assert.equal(b.contact.x,core.x);assert.equal(b.contact.y,core.y);
  C.advance(s,.34);
  const previous=core.hp;
  T.hit(s,core,1e8);
  assert.equal(b.hit.hits,1);
  assert.equal(b.hit.amount,previous-core.hp);
  assert.equal(s.effects.filter(f=>f.kind==='damage' && f.life>0).length,1);
  assert.ok(b.exposed && core.hp>0);
  C.advance(s,.82);
  assert.ok(s.effects.every(f=>f.kind!=='damage' && f.kind!=='contact'));
  for(const [kind,hull,sea] of [['fighter','j3',false],['turret','a5',false],['gunboat','f1',true]]) {
    const e=C.spawn(s,kind,120,100,{hull});
    T.hit(s,e,1e5);
    const burst=s.effects.filter(f=>f.kind==='detonation').at(-1);
    assert.equal(burst.sea,sea);assert.ok(burst.duration>.5 && burst.size>45);
  }
});

test('일반 배속만 저장하며 120Hz 스텝, 저속조작, 일시정지, 재개에 같은 시간축을 쓴다',()=>{
  for (const pace of [NaN,Infinity,-1,0,'2',4,6]) assert.equal(P.load({pace}).pace,1);
  const pos=[];
  for (const pace of D.SPEEDS) {
    const s=C.start(P.load({pace}));
    assert.equal(s.pace,pace);
    C.advance(s,.4/pace,{x:1,y:0,precision:true});
    pos.push([s.time,s.clock,s.player.x,s.volley,s.scroll]);
    s.mode='paused';C.advance(s,.4);
    assert.deepEqual([s.time,s.clock,s.player.x,s.volley,s.scroll],pos.at(-1));
    s.mode='playing';C.advance(s,.2);
    assert.ok(Math.abs(s.time-.4-.2*pace)<1e-6);
  }
  for(const p of pos) assert.deepEqual(p,pos[0]);
});

test('Dev mode는 각 지점으로 즉시 이동하고 아군 무기와 피해·기록만 차단한다',()=>{
  const save=P.load({selectedStage:1,selectedSuit:'gojo',pace:1.5,bestScore:125,cutIns:false});
  const original=JSON.stringify(save);
  const s=C.start(save,{review:true,encounter:1,part:1,pace:1});
  assert.equal(s.waveSeed,'usa_sub');assert.equal(C.section(s),stop(s,1,1));
  assert.equal(s.phase,'approach');assert.equal(s.cutIns,true);
  assert.equal(C.stops(s),32);
  for (const [i,t] of C.reviewRoute(s.map).entries()) {
    assert.ok(C.jump(s,i));
    assert.equal(C.section(s),i);assert.equal(s.encounter,t.branch);
    assert.equal(s.enemies.length+s.hazards.length+s.bullets.length,0);
    if (t.id) assert.equal(s.waveSeed,t.id);
    else if (t.flight) assert.equal(s.passage.id,t.flight.id);
    else assert.equal(s.phase,'wave');
  }
  assert.ok(C.jump(s,31) && s.waveSeed==='usa_af1' && C.section(s)===31);
  for (const n of [-1,.5,32,Infinity]) assert.equal(C.jump(s,n),false);
  assert.ok(!C.jump(fresh(),4));
  C.jump(s,stop(s,1,1));
  const x=s.player.x;
  C.advance(s,.18,{x:1,y:0});
  assert.ok(s.player.x>x);
  C.advance(s,5.2);
  assert.ok(s.hazards.some(h=>h.launched && h.kind==='torpedo'));
  s.sp=100;
  assert.ok(D.actions(s.suit).every((_,i)=>!A.use(s,i)));
  s.player.safe=0;bullet(s,0);T.damagePlayer(s);
  C.advance(s,.1);
  assert.equal(s.lives,3);
  assert.equal(s.sp,100);
  C.jump(s,stop(s,3,3));C.advance(s,115);
  assert.equal(s.mode,'result');assert.ok(!C.continueRun(s));
  P.bank(s,save);
  assert.equal(JSON.stringify(save),original);
  assert.equal(C.start(save).pace,1.5);
});

test('미국 전장 단독 시연은 선택한 전장에서 끝나고 FINAL은 마지막 교전까지 표시한다',()=>{
  const save=P.load({selectedStage:1,selectedSuit:'kizaru',pace:1.5});
  for (const [i,sector] of D.CHAPTERS[1].sectors.entries()) {
    const s=C.start(save,{review:true,stageOnly:true,encounter:i,pace:99});
    assert.equal(s.pace,2);
    assert.equal(C.section(s),stop(s,i));
    assert.equal(s.phase,'wave');
    C.advance(s,150);
    assert.equal(s.mode,'result');
    assert.equal(s.encounter,i);
    assert.equal(s.settlements,1);
    assert.deepEqual(s.reviewed.map(r=>r.id),encounters(sector));
    for (const row of s.reviewed) assert.deepEqual(row.moves,C.program(D.BOSSES[row.id]));
  }
  const single=C.start(save,{review:true,stageOnly:true,encounter:1});
  C.advance(single,16);
  assert.equal(single.reviewed.length,1);
  assert.ok(C.jump(single,3));
  assert.equal(single.reviewStart,0);
  assert.equal(single.reviewed.length,0);
  C.advance(single,90);
  assert.deepEqual(single.reviewed.map(row=>row.id),['usa_abrams']);
  assert.equal(single.mode,'result');
  assert.ok(!C.start(save,{stageOnly:true}).stageOnly);
});

test('시연은 마지막부터 첫 구간까지 역순으로 이동하며 직전 교전과 완료 상태를 정리한다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true});
  for(let i=C.stops(s)-1;i>=0;i--) {
    assert.ok(C.jump(s,i));
    assert.equal(C.section(s),i);
    assert.equal(s.pace,2);
    assert.ok(!s.strike && !s.wreck && !s.falling && !s.hazards.length && !s.bullets.length);
    assert.ok(!s.victory && !s.settlements && !s.summary);
    if(i===30) {
      for(let t=0;t<500 && s.phase!=='clear';t++) C.advance(s,.1);
      assert.equal(s.phase,'clear');
    } else C.advance(s,3);
  }
});

// Check live output, including delayed attacks: a card name alone is not
// proof that a missile, bomb, fighter or round actually left the launcher.
test('다섯 파일럿으로 43개 작전 전체 시연 시 적 편대와 모든 보스 패턴이 실제로 공격하고 자동 종료한다',()=>{
  for (const [stage,m] of D.CHAPTERS.entries()) for (const selectedSuit of Object.keys(D.SUITS)) {
    const label=m.code+' '+selectedSuit;
    const save=P.load({selectedStage:stage,selectedSuit,bestScore:19000});
    const before=JSON.stringify(save);
    const s=C.start(save,{review:true});
    const waves=m.sectors.map(()=>new Set()),armed=new Set(),fired=new Set();
    const units=new WeakSet();
    assert.equal(s.pace,2);
    for(let t=0;t<2260 && s.mode==='playing';t++) {
      C.advance(s,.2);
      if(s.shots.length || s.skills.length || s.ray || s.uses || s.items.length ||
        s.lives!==3 || s.grazes || 'score' in s || s.sp) assert.fail(label+' player combat leaked');
      for (const e of s.enemies) {
        if (s.phase==='wave' && e.y>0 && e.hull) waves[s.encounter].add(e.hull);
        if (!e.model && !e.hull && e.kind!=='supply') assert.fail(label+' unknown unit');
      }
      if (s.strike) fired.add('usa_sub/launch');
      for (const shot of [...s.bullets,...s.hazards]) {
        if(units.has(shot)) continue;
        if (shot.ordnance && !shot.launched || !shot.ordnance && !shot.fired && !shot.launched && shot.warn>0) continue;
        units.add(shot);
        if (s.phase==='wave') armed.add(s.encounter);
        if (s.boss?.attack) fired.add(s.boss.def.id+'/'+s.boss.attack);
      }
    }
    assert.deepEqual([s.mode,s.victory,s.settlements],['result',true,1],label);
    assert.equal(armed.size,4,label+' wave without fire');
    assert.deepEqual(s.reviewed.map(r=>r.id),m.sectors.flatMap(encounters),label);
    for (const r of s.reviewed) {
      assert.deepEqual(r.moves,C.program(D.BOSSES[r.id]),label);
      for (const k of r.moves) assert.ok(fired.has(r.id+'/'+k),label+' no attack '+r.id+' '+k);
    }
    if (m.code!=='USA') for(const [i,seq] of m.sectors.entries()) {
      for (const id of seq.escorts) assert.ok(waves[i].has(id),label+' '+seq.name+' missing '+id);
    }
    P.bank(s,save);assert.equal(JSON.stringify(save),before);
  }
});

test('시연 일시정지에서 개별 공격으로 이동하면 잔탄과 이전 예약이 사라지고 해당 패턴부터 이어진다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,pace:1,encounter:1,part:1});
  C.advance(s,5.2);
  assert.equal(s.boss.attack,'tubes');assert.ok(s.hazards.length);
  assert.equal(C.seekAttack(s,1),false);
  s.mode='paused';
  const player=s.player;
  assert.equal(C.seekAttack(s,1),true);
  assert.equal(s.boss.round,1);assert.equal(s.mode,'paused');assert.equal(s.player,player);
  assert.equal(s.bullets.length+s.enemies.length+s.hazards.length,0);
  assert.equal(C.seekAttack(s,8),false);
  s.mode='playing';C.advance(s,1.62);
  assert.equal(s.boss.attack,'silos');
  assert.ok(s.hazards.some(h=>h.kind==='cruise' && h.launched));
  assert.deepEqual(s.reviewed,[{id:'usa_sub',moves:['tubes','silos']}]);
  s.mode='paused';
  assert.equal(C.seekAttack(s,2),true);
  assert.equal(s.boss.exposed,true);
  s.mode='playing';C.advance(s,.55);
  assert.equal(s.boss.attack,'breach');assert.ok(s.boss.cloak && s.hazards[0].sonar);
  C.advance(s,1.64);assert.ok(s.bullets.length);
  C.advance(s,35);assert.equal(s.phase,'wave');assert.equal(s.encounter,1);
  const live=fresh();boss(live,'usa_sub');live.mode='paused';
  assert.equal(C.seekAttack(live,1),false);
});

test('모든 FINAL 배정이 해당 국가의 공개 사업 출처 두 건과 연결되어 있다',()=>{
  const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','docs','PROJECTS.md'),'utf8');
  const rows=source.split('\n').filter(line=>line.startsWith('| ') && line.includes('](<https://'));
  assert.equal(rows.length,D.CHAPTERS.length);
  for (const map of D.CHAPTERS) {
    const row=rows.find(line=>line.includes('('+map.code+')'));
    assert.ok(row,map.code+' missing program sources');
    const cols=row.split('|');
    const final=map.sectors[3];
    for(const [i,id] of [final.midboss,final.boss].entries()) {
      const title='['+D.BOSSES[id].name+'](<https://';
      assert.ok(cols[i+2]?.includes(title),map.code+' '+id+' missing program link');
    }
  }
});

test('국제 전장 공통 좌표를 쓰는 보스는 기체 회전 중에도 모든 포구와 엔진이 그림 안에 있다',()=>{
  const s=fresh();
  for (const def of Object.values(D.BOSSES)) {
    if (!def.world && !def.raid) continue;
    const b=C.spawnBoss(s,def.id);
    const mask=G.hullMask(def.hull);
    for (const banked of [false,true]) {
      b.age=banked?3.17:1.15;
      if (banked && def.medium==='air') b.turn={time:.79,cross:false,dir:1};
      C.locate(b);
      const c=Math.cos(b.bank), sn=Math.sin(b.bank);
      for (const p of b.parts) for (const o of p.ports) {
        const dx=o.x-b.x,dy=o.y-b.y;
        const i=Math.floor(16+32*(dx*c+dy*sn)/b.width+1e-7);
        const j=Math.floor(16+32*(dy*c-dx*sn)/b.height+1e-7);
        assert.ok(mask[j]&(1<<i),def.id+' '+p.part+' @ '+i+','+j);
      }
    }
  }
});

// Start every move with an empty field. A lingering bullet from an earlier
// attack must not count as evidence that the requested pattern actually fires.
test('최고 배속에서 698개 바로가기가 실사격 또는 조종 구간으로 연결된다',()=>{
  const armed=s=>s.bullets.length>0 || s.hazards.some(h=>h.launched || h.fired);
  const original=Math.random;
  let seed=2880;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  try {
    for(const [selectedStage,map] of D.CHAPTERS.entries()) {
      const save=P.load({selectedStage,selectedSuit:'gojo',difficulty:'apocalypse',cutIns:false});
      const before=JSON.stringify(save);
      const s=C.start(save,{review:true,pace:6});
      for (const [i,stop] of C.reviewRoute(map).entries()) {
        assert.ok(C.jump(s,i));
        assert.equal(C.section(s),i);
        if (stop.flight) {
          assert.equal(s.passage.id,stop.flight.id);
          assert.ok(!armed(s));finishFlight(s);
          assert.equal(s.phase,'wave');
          continue;
        }
        if (!stop.id) {
          for (let n=0;n<360 && s.phase==='wave' && !armed(s);n++) C.advance(s,1/60);
          assert.ok(armed(s) && s.phase==='wave',map.code+' wave '+i);
          continue;
        }
        const def=D.BOSSES[stop.id];
        C.advance(s,((def.intro || D.FLYBY_DURATION)+.04)/s.pace);
        assert.equal(s.boss?.def,def);
        for (const [index,key] of C.program(def).entries()) {
          s.mode='paused';
          assert.ok(C.seekAttack(s,index));
          assert.ok(!armed(s));
          s.mode='playing';
          for (let n=0;n<120 && s.boss && s.boss.round<=index+1 && !s.strike && !armed(s);n++) C.advance(s,1/60);
          assert.ok((s.strike || armed(s)) && s.boss?.attack===key,def.id+' '+key);
          assert.ok(!s.shots.length && !s.ray && !s.uses && !('score' in s) && !s.misses);
        }
      }
      P.bank(s,save);
      assert.equal(JSON.stringify(save),before);
    }
  } finally { Math.random=original; }
});

test('크리티컬은 직접 공격 12% 두 배, 장갑·초과 피해 상한과 개발자 관람을 준수한다',()=>{
  const chance=D.CRIT_CHANCE;
  assert.equal(chance,.12);assert.equal(D.CRIT_MULTIPLIER,2);
  try {
    const s=fresh(),t=target(s);
    s.critSeed=321;t.hp=1e7;
    for (let i=0;i<10000;i++) T.strike(s,t,2);
    assert.ok(s.criticals>1100 && s.criticals<1300);
    assert.equal(t.hp,1e7-2*(10000+s.criticals));
    const orig=s.criticals;
    T.hit(s,t,2);assert.equal(s.criticals,orig);
    D.CRIT_CHANCE=1;
    const b=boss(s,'usa_abrams'), core=b.parts[3];
    T.strike(s,core,250); T.strike(s,core,250);
    assert.ok(b.hit.critical);assert.equal(b.hit.amount,1000);
    assert.equal(b.hit.hits,2);assert.equal(s.criticals,orig+2);
    T.strike(s,core,1e7);assert.equal(b.hit.amount,core.max-core.hp);
    const before=s.criticals;
    s.review=true;T.strike(s,core,1e7);
    assert.ok(core.hp>0);assert.equal(s.criticals,before);
  } finally { D.CRIT_CHANCE=chance; }
});

test('에이브람스 3연사 포신이 각 표적으로 돌고 반동 후 다음 탄이 같은 발사구에서 순서대로 나간다',()=>{
  const s=usaEncounter(0),b=boss(s,'usa_abrams');
  b.deck=['triple'];s.fire=10;s.player.safe=0;
  C.salvo(s,b);
  const shells=s.hazards.slice(), launched=[];
  assert.equal(shells.length,3);
  for (let i=0;i<500;i++) {
    C.advance(s,1/120);
    for (const h of shells) {
      if (h.launched && !launched.includes(h)) {
        assert.ok(Math.abs(b.barrel-h.bearing)<.002);
        const base=C.tankGun({...b,kick:0});
        assert.ok(Math.hypot(base.x-h.x0,base.y-h.y0)<1);
        assert.ok(Math.abs(Math.atan2(h.x1-h.x0,h.y1-h.y0)-h.bearing)<.002);
        assert.equal(h.arc,0); launched.push(h);
      }
    }
  }
  assert.deepEqual(launched,shells);assert.ok(shells.every(h=>h.fired));
  assert.equal(s.lives,2);
});


test('22척 모두 잠수 중 피탄을 피하고 고정된 예고 지점에서 고유한 부상 공격을 한다',()=>{
  const boats=Object.values(D.BOSSES).filter(b=>b.kind==='sub');
  const names=new Set(), styles=new Set(),paths=new Set();
  assert.equal(boats.length,22);
  for (const def of boats) {
    const cfg=D.DIVES[def.hull];
    assert.ok(cfg,def.name);
    names.add(D.attackName(def,'breach'));styles.add(cfg.route+'/'+cfg.burst);
    assert.equal(C.patterns(def).filter(k=>k==='breach').length,1);
    for(const action of ['hit','dodge','cancel']) {
      const s=fresh('kizaru',D.CHAPTERS.findIndex(m=>m.code===def.country)),b=boss(s,def.id);
      s.fire=10;s.player.safe=0;
      const core=b.parts[3];b.deck=['breach'];
      C.salvo(s,b);
      assert.equal(b.cloak.type,'deep');
      assert.ok(!T.live(s).includes(core));
      T.strike(s,core,500);T.hit(s,core,100);
      assert.equal(core.hp,core.max);
      const h=s.hazards[0];
      assert.equal(h.radius,cfg.radius);
      assert.ok(h.sonar && h.x1>=0 && h.x1<=D.WIDTH);
      const {x1,y1}=h;
      C.advance(s,cfg.delay*.56);
      paths.add([b.x,b.y].map(Math.round).join());
      assert.equal(s.lives,3);
      if(action==='cancel') T.clear(s);
      s.player.x=action==='dodge'?15:x1;
      s.player.y=y1;
      C.advance(s,cfg.delay*.44+.034);
      assert.equal(h.x1,x1);assert.equal(h.y1,y1);
      assert.equal(s.lives,action==='hit'?2:3,def.id+' '+action);
      assert.equal(h.fired,action!=='cancel');
      assert.equal(s.bullets.length>0,action==='dodge',def.name);
      if(action!=='cancel') {
        assert.ok(Math.hypot(b.x-x1,b.y-y1)<.4,def.name);
        assert.ok(s.effects.some(f=>f.kind==='surfacing'));
      }
      // Isolate resurfacing from any later collision with the spread.
      s.player.safe=4;
      C.advance(s,action==='hit'?2.6:1.16);
      assert.ok(!b.cloak && T.live(s).includes(core),def.name);
      T.hit(s,core,50);assert.equal(core.max-core.hp,50);
    }
  }
  assert.equal(names.size,boats.length);
  assert.equal(styles.size,boats.length);
  assert.ok(paths.size>16);
});

test('랩터의 기습 네 종류는 모두 시야에서 사라진 뒤 새 위치를 알리고 실사격한다',()=>{
  const seen=new Set();
  for (const move of ['blindside','mirror','afterburn','echoPass']) {
    const s=fresh('kizaru',1),b=boss(s,'usa_raptor_mid');
    s.fire=s.player.safe=20;
    const origin=b.x;
    assert.ok(Math.abs(b.width/b.height-592/800)<1e-6);
    b.deck=[move];C.salvo(s,b);
    const released=new Set(s.bullets);
    assert.ok(released.size>=2 && [...released].every(t=>b.parts.slice(0,2).some(p=>t.x===p.x && t.y===p.y)));
    C.advance(s,.6);
    assert.ok(b.cloak && b.ambush && !T.live(s).includes(b.parts[3]));
    assert.ok(s.bullets.every(t=>released.has(t)));
    C.advance(s,.44);
    assert.ok(!b.cloak && Math.abs(b.x-origin)>34 && T.live(s).includes(b.parts[3]));
    assert.ok(s.bullets.every(t=>released.has(t)));
    C.advance(s,.54);
    const ambush=s.bullets.filter(t=>!released.has(t));
    assert.ok(ambush.length && ambush.every(p=>Number.isFinite(p.x+p.y)));
    seen.add(ambush[0].kind);
    T.clear(s);C.advance(s,.56);
    assert.equal(s.bullets.length,0);
  }
  assert.deepEqual([...seen].sort(),['cross','mine','rocket']);
  for(const k of ['usa_raptor','usa_f47','usa_raider','j3','w1','v15_13']) assert.ok(D.isStealth(k));
  assert.ok(!D.isStealth('a3'));
});

test('모든 항모에서 고속 초계기·자폭기가 출격하며 목표를 벗어나거나 요격하면 폭발을 피한다',()=>{
  const fleet=Object.values(D.BOSSES).filter(d=>d.kind==='carrier');
  assert.ok(fleet.length>=12);
  for (const d of fleet) {
    const s=fresh('gojo',D.CHAPTERS.findIndex(m=>m.code===d.country)),b=boss(s,d.id);
    s.fire=s.player.safe=15;
    b.deck=[d.pattern==='emals'?'relay':d.pattern==='carrier'?'catapult':'escort'];
    C.salvo(s,b);
    C.advance(s,d.pattern==='emals'?1.12:.34);
    assert.ok(s.enemies.some(e=>e.role==='fast' && e.speed>=390),d.id);
    assert.ok(s.enemies.some(e=>e.role==='diver'),d.id);
    assert.ok(s.enemies.every(e=>Number.isFinite(e.x+e.y)));
  }
  for (const action of ['hit','dodge','destroy']) {
    const s=fresh();
    s.fire=10;s.plan=[];s.player.safe=0;
    const e=C.spawn(s,'fighter',100,70,{role:'diver',side:1,bank:0});
    C.advance(s,.6);
    const {x,y}=e.lock;
    assert.ok(e.lock && x===s.player.x && y===s.player.y);
    if (action==='dodge') s.player.x=22;
    if (action==='destroy') T.hit(s,e,10000);
    C.advance(s,action==='hit'?2.9:1.44);
    assert.ok(e.dead && !s.enemies.includes(e));
    assert.equal(s.lives,action==='hit'?2:3);
    assert.equal(s.kills,action==='destroy'?1:0);
    assert.equal(s.items.length,0);
  }
});

test('미국 전후반 첫 6초 안에는 P와 SP가 각 1개이며 중간 보스와 본 보스 보상이 따로 있다',()=>{
  const s=fresh('gojo',1);
  const supply=id=>{
    const e=C.spawn(s,'heavy',175,112,{cargo:id});
    T.hit(s,e,1e6);
  };
  for(const second of [false,true]) {
    s.phase='wave';
    const start=second?s.sector.midAt:0;
    assert.equal(s.midDefeated,second);
    s.clock=start+.7;
    const before=s.items.length;
    supply('P');supply('SP');
    assert.equal(s.items.length,before);
    s.clock=start+5.8;
    for(let k=0;k<12;k++) {supply('P');supply('SP');}
    assert.deepEqual(s.items.slice(before).map(i=>i.id),['P','SP']);
    const b=boss(s,second?'usa_abrams':'usa_apache');
    for(const part of b.parts) if(part.index!==3) T.hit(s,part,1e6);
    assert.equal(s.items.length,before+(second?3:2));
    T.hit(s,b.parts[3],1e6);T.hit(s,b.parts[3],1e6);
    assert.equal(s.items.length,before+3);
    assert.equal(s.items.at(-1).id,'SP');
  }
  assert.deepEqual(s.items.map(i=>i.id),['P','SP','SP','P','SP','SP']);
});

test('출격 시간 기록은 승리 때만 국가·파일럿·난이도별로 단축한 값을 저장한다',()=>{
  const save=P.load({selectedStage:1,selectedSuit:'gojo',bestScore:4480,pace:1.5});
  function run(elapsed,victory,review=false) {
    const s=C.start(save,{review});
    s.elapsed=elapsed;s.victory=victory;
    P.bank(s,save);P.bank(s,save);
    return s.personalBest;
  }
  run(7,true,true);run(420,false);
  assert.equal(P.best(save),0);
  assert.ok(run(670,true));assert.ok(!run(690,true));assert.equal(P.best(save),670);
  assert.ok(run(645.99,true));assert.equal(P.best(save),645.99);
  assert.equal(D.clock(645.99,true),'10:45.99');assert.equal(D.clock(645.99),'10:45');
  for(const changes of [{selectedStage:2},{selectedSuit:'kizaru'},{difficulty:'overload'}])
    assert.equal(P.best({...save,...changes}),0);
  assert.equal(P.best({...save,pace:1}),645.99);
  assert.equal(save.bestScore,4480);
  assert.equal(save.records.gojo.wins,3);
});

test('버지니아 발사 10초 전 경보는 1·2·4 Hz로 가속하며 정지와 격파를 따른다',ctx=>{
  const cues=[];
  ctx.mock.method(IronGame.Audio,'strike',cue=>cues.push(cue));
  const s=usaEncounter(1), b=boss(s,'usa_sub');
  s.player.safe=b.timer=s.fire=100;
  assert.equal(D.clock(b.launch),'01:00');
  C.advance(s,49.95);
  assert.deepEqual(cues,[]);
  C.advance(s,.05);
  assert.equal(b.launch,10);
  assert.deepEqual(cues,['warn']);
  s.mode='paused';C.advance(s,4);s.mode='playing';
  assert.equal(cues.length,1);
  C.advance(s,9.95);
  assert.ok(!s.strike && b.launch>0);
  C.advance(s,.05);
  assert.ok(s.strike);
  assert.deepEqual(cues,[...Array(5).fill('warn'),...Array(6).fill('alarm'),...Array(8).fill('critical'),'launch']);
  C.advance(s,5.5);
  assert.deepEqual(cues.slice(-5),['dive','fall','blast','surf','echo']);
  const run=usaEncounter(1), sub=boss(run,'usa_sub');
  sub.launch=4.1;run.fire=100;
  C.advance(run,.15);
  assert.equal(cues.pop(),'alarm');
  T.hit(run,sub.parts[3],1e8);T.hit(run,sub.parts[3],1e8);
  C.advance(run,1.5);
  assert.equal(cues.at(-1),'echo');
});

test('미국 버지니아 제한 시간과 최종 패배는 다른 잠수함과 시연에 영향을 주지 않는다',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES)) {
    const s=C.start(P.load({selectedSuit:'gojo',selectedStage:1,difficulty}));
    const b=boss(s,'usa_sub');
    assert.equal(b.launch,60);
    b.timer=1000;
    s.fire=s.player.safe=1000;
    s.sp=110;
    C.advance(s,1);
    assert.equal(b.launch,59);
    b.launch=.12;
    assert.ok(A.use(s,3));
    C.advance(s,4);
    assert.ok(!s.strike && s.stasis===3 && s.ultimateTime===0);
    C.advance(s,3);
    assert.ok(!s.strike && Math.abs(.12-b.launch)<.0001 && !s.stasis);
    C.advance(s,.15);
    assert.ok(s.strike && !s.enemies.length && !s.skills.length && !s.shots.length);
    const x=s.player.x,t=s.elapsed;
    T.move(s,30,-28);
    assert.ok(!A.use(s,1) && !A.use(s,3) && x===s.player.x);
    s.mode='paused';
    const age=s.strike.age;
    C.advance(s,5);
    assert.equal(s.strike.age,age);
    s.mode='playing';
    C.advance(s,D.VIRGINIA.end-.1);
    assert.ok(s.mode==='playing' && s.strike && s.lives===3);
    C.advance(s,.2);
    assert.ok(s.mode==='result' && !s.victory && !C.continueRun(s) && s.defeat==='nuclear');
    assert.equal(t,s.elapsed);
  }
  const s=usaEncounter(1), b=boss(s,'usa_sub');
  b.launch=.07;
  T.hit(s,b.parts[3],1e8);T.hit(s,b.parts[3],1e8);
  C.advance(s,1.8);
  assert.ok(s.midDefeated && !s.strike && s.mode==='playing');
  for(const [stage,m] of D.CHAPTERS.entries()) for (const sector of m.sectors) {
    for(const id of [sector.midboss,sector.boss]) {
      const d=D.BOSSES[id];
      if (d.kind!=='sub') continue;
      assert.equal(C.program(d).includes('launch'),id==='usa_sub');
      if(id!=='usa_sub')assert.equal(boss(fresh('shanks',stage),id).launch,undefined);
    }
  }
  const rev=C.start(P.load({selectedStage:1}),{review:true,pace:1,encounter:1,part:1});
  C.advance(rev,rev.arrival.duration+.05);
  assert.equal(rev.boss.launch,undefined);
  rev.mode='paused';assert.ok(C.seekAttack(rev,rev.boss.program.indexOf("launch")));rev.mode='playing';
  C.advance(rev,1);assert.ok(!rev.strike && rev.boss.launch>9 && rev.boss.launch<10);
  C.advance(rev,10);assert.ok(rev.strike);
  C.advance(rev,D.VIRGINIA.end);assert.ok(rev.midDefeated && !rev.strike && rev.phase==='wave' && !rev.defeat);
});

test('무라사키 2초 집중은 이동과 주포를 멈추며 피격 시 취소된다',ctx=>{
  baseDamage(ctx);
  const s=fresh('gojo',1),b=boss(s,'usa_ford');
  s.sp=100;s.player.safe=0;
  const {x,y}=s.player;
  assert.ok(A.use(s,2));
  T.move(s,50,-70);C.advance(s,.82,{x:1,y:1});
  assert.ok(!s.shots.length && T.charging(s) && !A.use(s,3));
  assert.deepEqual([s.player.x,s.player.y],[x,y]);
  T.damagePlayer(s);
  assert.ok(!T.charging(s) && !s.skills.length && s.lives===2);
  assert.equal(s.sp,150);
  assert.ok(!A.use(s,2));
  s.fire=100;s.player.safe=100;b.timer=99;
  C.advance(s,.52);assert.ok(A.use(s,2));
  const hp=b.parts[3].hp,origin=s.player.x;
  C.advance(s,1.99,{x:-1,y:0});assert.equal(b.parts[3].hp,hp);
  C.advance(s,.01);assert.equal(hp-b.parts[3].hp,22000);
  assert.equal(b.parts[3].max-hp,0);
  T.move(s,-14,0);assert.equal(s.player.x,origin-14);
  C.advance(s,.6);assert.equal(hp-b.parts[3].hp,22000);
});

test('무량공처 종료 뒤 3초 동안 적·탄·보스 시계만 멈추며 플레이어는 E를 완성할 수 있다',ctx=>{
  baseDamage(ctx);
  const s=fresh('gojo',1), b=boss(s,'usa_abrams');
  b.timer=60;s.sp=70;s.fire=99;
  assert.ok(A.use(s,3));C.advance(s,4);
  assert.ok(s.stasis===3 && !s.ultimateTime);
  const e=target(s,34,160),a=b.age,tm=b.timer,hp=b.parts[3].hp;
  bullet(s,-120,-70,0,50);
  const y=s.bullets[0].y;
  assert.ok(A.use(s,2));
  C.advance(s,2.99);
  assert.ok(s.stasis>0 && s.stasis<.02);
  assert.deepEqual([e.age,b.age,b.timer,s.bullets[0].y],[0,a,tm,y]);
  assert.ok(b.parts[3].hp<hp-20000);
  C.advance(s,.05);
  assert.ok(!s.stasis && e.age>0 && b.age>a && b.timer<tm && s.bullets[0].y>y);
});

test('B-21의 여섯 가지 폭격 좌표가 매 묶음 한 번씩 나오고 경계에서도 연속 중복이 없다',()=>{
  const s=usaEncounter(2),b=boss(s,'usa_raider');
  s.fire=s.player.safe=100;
  let previous;
  for(let cycle=0;cycle<3;cycle++) {
    const plans=new Set();
    for(let i=0;i<6;i++) {
      b.deck=['ghost'];C.salvo(s,b);C.advance(s,.56);
      const cur=s.hazards.filter(h=>h.kind==='bomb');
      assert.equal(cur.length,6);
      assert.notEqual(previous,b.bombPlan);
      const points=cur.map(h=>[+(h.x1/D.WIDTH).toFixed(3),+(h.y1/D.HEIGHT).toFixed(3)]);
      assert.deepEqual(points,D.BOMB_PLANS[b.bombPlan]);
      plans.add(JSON.stringify(points));previous=b.bombPlan;
      C.advance(s,3.26);assert.ok(!b.cloak);
      s.hazards=[];
    }
    assert.equal(plans.size,6);
  }
});

test('국가별 편대와 스텔스 연출이 구분되고 모든 보스에 별도 광분 패턴이 있다',()=>{
  const profiles=IronGame.Formations.profiles;
  assert.equal(Object.keys(profiles).length,42);
  assert.equal(new Set(Object.values(profiles).map(p=>p.routes.join())).size,42);
  const signatures=Object.values(D.STEALTH);
  assert.ok(signatures.length>=28 && new Set(signatures.map(p=>JSON.stringify(p))).size===signatures.length);
  assert.notEqual(D.STEALTH.p1.cut,D.STEALTH.v16_10.cut);
  const all=Object.values(D.BOSSES);
  assert.equal(new Set(all.map(d=>D.rageProfile(d))).size,22);
  assert.equal(D.rageProfile(D.BOSSES.usa_fury),'swarm');
  for(const d of all) {
    const base=C.patterns(d), moves=C.program(d);
    assert.equal(new Set(base).size,(d.mid?3:6)+3*Number(d.country==='USA' || !!d.fusion));
    assert.equal(moves[base.length],'rage');
    assert.ok(D.attackName(d,'rage'));
  }
  const s=fresh('kizaru',1), b=boss(s,'usa_abrams');
  s.fire=s.player.safe=60;b.timer=.001;
  b.elapsed=12.1;b.sinceRage=4;
  C.advance(s,.01);
  assert.ok(b.rage && b.attack==='rage' && b.sinceRage===0 && b.timer>3);
  assert.ok(s.hazards.some(h=>h.bore && h.radius>45 && h.warn>0));
});

test('같은 난수로 모드·국가별 예비 보급 차이를 재현하고 추가분은 종류별 한 번으로 묶는다',()=>{
  const random=Math.random;
  try {
    const roll=(r,selectedStage,difficulty)=>{
      Math.random=()=>r;
      return C.start(P.load({selectedStage,difficulty}));
    };
    const count=s=>Object.keys(s.reserve).length;
    assert.equal(count(roll(.61,1,'standard')),2);
    assert.equal(count(roll(.61,1,'overload')),0);
    assert.equal(count(roll(.45,1,'overload')),2);
    assert.equal(count(roll(.45,1,'apocalypse')),0);
    assert.equal(count(roll(.81,1,'standard')),2);
    assert.equal(count(roll(.66,0,'standard')),2);
    assert.equal(count(roll(.83,1,'standard')),0);
    const s=roll(.12,1,'standard');
    for(const at of [5.2,8,11.2,12,15,19])for(const cargo of ['P','SP']) {
      s.clock=at;
      T.hit(s,C.spawn(s,'heavy',175,106,{cargo}),1e6);
    }
    assert.deepEqual(s.items.map(i=>i.id),['P','SP','P','SP','P','SP']);
    assert.equal(new Set(s.items.map(item=>item.id)).size,2);
  } finally {Math.random=random;}
});

test('샹크스 검기·패기, 짱구 방어별, 도라에몽 출구의 반사탄은 각자 다른 범위를 사용한다',()=>{
  const red=fresh('shanks'), kid=fresh('shinchan'), cat=fresh('doraemon');
  for (const s of [red,kid,cat]) {s.sp=70;s.fire=50;s.player.safe=0;}
  const center=target(red,red.player.x,106),left=target(red,19,140);
  bullet(red,90,-53);bullet(red,-182,-22);
  assert.ok(A.use(red,0)); A.update(red,.29);
  assert.ok(center.hp<1e5 && left.hp===1e5 && red.bullets.length===1);
  A.use(red,1);A.update(red,.25);
  assert.ok(!red.bullets.length && left.stun>1 && left.hp<1e5);
  red.critSeed=1;
  const before=red.criticals;
  for(let i=0;i<1000;i++) T.strike(red,left,1);
  assert.ok(red.criticals-before>300 && red.criticals-before<415);
  assert.ok(A.use(kid,1));A.update(kid,.4);
  const q=IronGame.Roster.starPosition(kid,kid.skills[0],1);
  kid.bullets.push({x:q.x,y:q.y,vx:0,vy:0,r:4});
  bullet(kid,0);A.update(kid,.001);
  assert.equal(kid.bullets.length,1);
  assert.equal(kid.bullets[0].y,kid.player.y);
  assert.ok(A.use(cat,1));A.update(cat,.38);
  T.move(cat,-110,0);A.update(cat,.06);
  const door=cat.skills[0],exit=IronGame.Roster.outlet(door);
  assert.ok(door.x===cat.player.x && exit.x>door.x);
  bullet(cat,7,-90);bullet(cat,101,-85);A.update(cat,.01);
  assert.equal(cat.bullets.length,1);
  assert.ok(cat.shots[0].art==='rebound' && cat.shots[0].x===exit.x && cat.shots[0].y===exit.y);
  assert.equal(cat.sp,50);
  assert.ok(A.use(cat,0));A.update(cat,.3);
  const cannon=cat.shots.find(b=>b.art==='cannon');
  assert.equal(cannon.x,cat.player.x+18);
  assert.equal(cannon.y,cat.player.y-25);
});

test('미국 보스 직접 타격 보급은 중간 2회, 주력 3회까지만 지급하며 최대 화력은 SP만 준다',ctx=>{
  baseDamage(ctx);
  for(const id of ['usa_apache','usa_abrams']) for(const power of [1,10]) {
    const s=fresh('kizaru',1), b=boss(s,id), core=b.parts[3];
    s.power=power;
    const fire=n=>{for(let i=0;i<n;i++) T.strike(s,core,core.max*.003);};
    fire(45);assert.equal(s.items.length,0);
    fire(60);assert.equal(s.items.length,1);
    fire(180);assert.equal(s.items.length,b.mid?2:3);
    if(power===10) assert.ok(s.items.every(item=>item.id==='SP'));
    else assert.deepEqual(s.items.slice(0,2).map(item=>item.id).sort(),['P','SP']);
  }
});

test('미국 12회 출격은 출발지 3곳·기상 4종에서 일몰과 밤을 지나 발사장에 합류한다',()=>{
  for (let i=0;i<4;i++) {
    const seen=new Set();
    for(let sortie=0;sortie<12;sortie++){
      const s=C.start(P.load({selectedStage:1,sortie}),{review:true,encounter:i});
      seen.add(s.chart+s.weather);
      const before=s.chart;
      C.jump(s,stop(s,i,1));
      assert.equal(s.chart,before);
    }
    assert.equal(seen.size,[12,6,3,1][i]);
  }
});

test('아파치 로터는 날씨와 무관하게 전장별 구조물 두 개를 차례로 절단한다',ctx=>{
  const cues=[];
  ctx.mock.method(IronGame.Audio,'lightSound',(kind,prop,pace)=>{
    if (kind==='mast') cues.push([prop,pace]);
  });
  const props=[['lights','dish'],['relay','radome'],['weather','lookout']];
  const {width:w,height:h,top}=C.geometry('longbow');
  for (let sortie=0;sortie<12;sortie++) {
    const pace=D.REVIEW_SPEEDS[sortie%4];
    const s=C.start(P.load({selectedStage:1,sortie}),{review:true,part:1,pace});
    const towers=s.arrival.towers;
    const expected=props[sortie%3];
    assert.deepEqual(towers.map(t=>t.kind),expected);
    assert.ok(towers[0].at<towers[1].at);
    for (const tower of towers) {
      const p=C.longbowPose(tower.at,w,h,top+Math.sin(1.15*1.6)*8);
      assert.ok(Math.hypot(tower.x-p.x,tower.head-p.y)<w*.91*p.scale);
    }
    cues.length=0;
    C.advance(s,3.34/pace);
    assert.deepEqual(cues,expected.map(prop=>[prop,pace]));
    assert.equal(s.boss.ruins.towers,towers);
    assert.ok(s.scroll>s.boss.ruins.scroll);
    assert.ok(C.jump(s,2) && !s.boss && !s.arrival);
    assert.ok(C.jump(s,1));
    assert.deepEqual(s.arrival.towers.map(t=>t.kind),expected);
  }
});
test('일반 출격에서 아파치 등장 연출을 켜야 해당 맵의 구조물이 배치된다',()=>{
  for (const cutIns of [true,false]) {
    const s=C.start(P.load({selectedStage:1,sortie:2,cutIns}));
    s.fire=s.player.safe=40;
    C.advance(s,s.sector.midAt+.2);
    if (cutIns) assert.deepEqual(s.arrival.towers.map(t=>t.kind),['weather','lookout']);
    else assert.ok(!s.arrival && s.boss.def.id==='usa_apache' && !s.boss.ruins);
  }
});

test('키자루 Q·W·Ult는 발사와 명중을 구별하고 허공에서는 명중음을 내지 않는다',ctx=>{
  const log=[];
  ctx.mock.method(IronGame.Audio,'lightSound',kind=>log.push(kind));
  for(const contact of [false,true]){
    log.length=0;
    const s=fresh('kizaru',1);
    s.sp=70;
    if(contact) boss(s,'usa_abrams');
    for (const index of [0,1,3]) {
      assert.ok(A.use(s,index));
      for(let i=0;i<(index===3?400:125);i++) { A.update(s,1/120); G.fly(s,1/120); }
    }
    for(const cue of ['fire','cut','salvo']) assert.ok(log.includes(cue),cue);
    for(const cue of ['scorch','cleave','shatter']) assert.equal(log.includes(cue),contact,cue);
    assert.equal(s.sp,0);
  }
});

test('키자루 P6~9는 직사 다섯 줄, P10만 첫 접촉에서 멈추며 피해가 매 단계 증가한다. SP는 150까지다',ctx=>{
  baseDamage(ctx);
  const s=fresh('kizaru',1),front=target(s,210,350),rear=target(s,210,150);
  assert.equal(s.suit.damage,75);
  s.power=5;
  for (const dmg of [562.5,637.5,712.5,787.5,900]) {
    s.shots=[];get(s,'P');s.fire=0;const hp=front.hp,backHP=rear.hp;
    G.update(s,.01);
    if (s.power<10) {
      assert.ok(!s.ray && s.shots.length===5 && s.shots.every(o=>!o.vx && o.vy<0));
      assert.equal(s.shots.reduce((n,o)=>n+o.amount,0),dmg);
      continue;
    }
    assert.equal(hp-front.hp,dmg);
    assert.equal(rear.hp,backHP);
    assert.ok(Math.abs(T.distance(s.ray.points.at(-1),front)-front.r-s.ray.width/2)<1e-6);
  }
  get(s,'P');assert.equal(s.power,10);
  for(let i=0;i<17;i++) get(s,'SP');
  assert.equal(s.sp,150);
});

test('야타의 거울은 빈 화면에서 낭비하지 않고 6회 반사 중 무적이며 원점에 복귀한다',ctx=>{
  baseDamage(ctx);
  const s=fresh('kizaru',1);s.sp=90;s.player.safe=0;
  assert.ok(!A.use(s,2) && s.sp===90);
  const targets=[target(s,65,180),target(s,217,270),target(s,325,135)];
  const {x,y}=s.player;
  assert.ok(A.use(s,2) && s.sp===60);
  const fx=s.mirror;
  for(let i=0;i<159;i++) {
    T.move(s,8,-8);T.damagePlayer(s);A.update(s,1/120);
    assert.equal(s.lives,3);
    assert.ok(!A.use(s,0));
  }
  assert.equal(fx.hits,6);
  for (const t of targets) assert.equal(t.hp,100000-2*1827);
  A.update(s,.06);
  assert.ok(!s.mirror && !s.skills.length);
  assert.deepEqual([fx.x,fx.y,s.player.x,s.player.y],[x,y,x,y]);
  T.damagePlayer(s);assert.equal(s.lives,2);
});

test('야타의 거울은 6기를 넘는 편대도 실제로 접촉한 순서대로 한 번씩 친다',ctx=>{
  baseDamage(ctx);
  const s=fresh();s.sp=30;
  const fleet=Array.from({length:8},(_,i)=>target(s,45+i*42,120+50*(i%3)));
  assert.ok(A.use(s,2));
  const c=s.mirror;
  for(let i=0;i<8;i++) {
    const hit=.1+(i+1)*.12;
    A.update(s,hit-c.elapsed-.01);
    const next=c.target;
    assert.equal(next.hp,100000);
    assert.ok(T.distance(c,next)<15);
    next.x+=8;
    A.update(s,.01);
    assert.equal(next.hp,99070);
    assert.ok(T.distance(c,next)<1e-5);
  }
  assert.ok(c.back && fleet.every(e=>e.hp===99070));
  A.update(s,.3);
  assert.ok(!s.mirror && !s.sp && T.distance(s.player,c)===0);
});

test('야타의 거울은 단독 보스를 하나로 보고 화면 안 다섯 방향으로 반사한 뒤 코어에 명중한다',ctx=>{
  baseDamage(ctx);
  for(const id of ['usa_abrams','usa_ford','usa_raptor_mid','usa_f47']) {
    const s=fresh(),b=boss(s,id),core=b.parts[3];
    s.sp=30;
    assert.ok(A.use(s,2));
    const c=s.mirror;
    A.update(s,.26);
    const turns=[];
    for(let i=1;i<6;i++) {
      A.update(s,.08);
      assert.ok(T.distance(c,core)>85);
      assert.ok(c.x>=12 && c.x<=D.WIDTH-12 && c.y>=12 && c.y<=D.HEIGHT-12);
      turns.push([Math.round(c.x),Math.round(c.y)].join());
      assert.equal(c.hits,i);
      core.x+=3;
      A.update(s,.08);
      assert.ok(T.distance(c,core)<1e-5);
    }
    assert.equal(new Set(turns).size,5);
    assert.equal(core.hp,core.max-5580);
    assert.ok(b.parts.every(p=>p===core || p.hp===p.max));
    A.update(s,.3);
    assert.ok(!s.mirror && T.distance(c,s.player)===0);
  }
});

test('야타의 거울은 이동 중 사라진 적을 건너뛰고 마지막 적이 숨으면 즉시 복귀한다',()=>{
  const s=fresh(),a=target(s,100,370),b=target(s,230,120);
  s.sp=30;A.use(s,2);
  const c=s.mirror;
  A.update(s,.2);
  assert.equal(c.target,a);
  const pos={x:c.x,y:c.y};
  a.dead=true;
  A.update(s,.001);
  assert.ok(c.target===b && T.distance(c,pos)<1);
  A.update(s,.13);
  assert.ok(c.hits===1 && c.via);
  b.cloak=true;
  A.update(s,.01);
  assert.ok(c.back);
  A.update(s,.3);
  assert.ok(!s.mirror && c.hits===1 && T.distance(c,s.player)===0);
});

test('추락과 하강은 잠시 조작을 막고 복귀한 다음부터 정확히 3초간 보호한다',()=>{
  const s=fresh('kizaru',1);s.plan=[];s.player.safe=0;s.sp=95;
  T.damagePlayer(s);
  C.advance(s,.5);assert.ok(s.hitStop.fall && !s.player.descent && !s.shots.length);
  C.advance(s,.5);assert.ok(!s.hitStop && s.player.descent>0 && s.sp===150);
  const y=s.player.y;T.move(s,5,6);assert.equal(s.player.y,y);
  s.mode='paused';const t=s.player.descent;C.advance(s,2);assert.equal(s.player.descent,t);
  s.mode='playing';C.advance(s,.425);
  assert.ok(!s.player.descent && s.player.shield===3 && s.player.safe===3);
  C.advance(s,2.99);T.damagePlayer(s);assert.equal(s.lives,2);
  C.advance(s,.02);T.damagePlayer(s);assert.equal(s.lives,1);
});

test('포드 사출대는 기체를 갑판에 고정하고 발진한 뒤에만 전투에 투입한다',()=>{
  const s=usaEncounter(1),b=boss(s,'usa_ford');s.fire=s.player.safe=b.timer=30;
  b.deck=['catapult'];C.salvo(s,b);
  const [a,z]=s.enemies.filter(e=>e.rail);
  assert.ok(a.rail && z.rail && !T.live(s).includes(a));
  C.advance(s,.36);
  assert.ok(a.rail.u>0 && a.rail.u<1 && a.y>a.rail.port.y && !a.lock && !z.lock);
  C.advance(s,.25);
  assert.ok(!a.rail && !z.rail && T.live(s).includes(a));
  C.salvo(s,Object.assign(b,{deck:['catapult']}));
  const waiting=s.enemies.filter(e=>e.rail);
  assert.equal(waiting.length,2);
  T.hit(s,b.parts[2],1e6);C.advance(s,.1);
  assert.ok(waiting.every(e=>e.dead) && !a.dead && !z.dead);
});

test('P1~10 팔척경곡옥은 기존 광선을 걷고 250발만 발사한 뒤 자동 사격으로 복귀한다',()=>{
  for(let power=1;power<=10;power++) {
    const s=fresh('kizaru',1);
    s.sp=40;s.fire=0;s.power=power;
    G.update(s,1/120);
    const firing=()=>s.ray || s.shots.some(b=>b.kind==='ray');
    assert.ok(firing());
    assert.ok(A.use(s,3));
    while(s.ultimateTime>0) {
      assert.ok(!firing());
      G.update(s,1/120);
      assert.ok(!firing());
      A.update(s,1/120);
    }
    assert.equal(s.ultimateShots,250);
    for(let i=0;i<16;i++) G.update(s,1/120);
    assert.ok(firing());
  }
});

test('포드 양쪽 이온포는 2차 예고를 기다리고 포구에서만 발사하며 파괴된 쪽은 즉시 끊긴다',()=>{
  const s=usaEncounter(1),b=boss(s,'usa_ford');
  b.deck=['rage'];s.fire=s.player.safe=10;
  C.salvo(s,b);
  assert.equal(s.hazards.filter(h=>!h.pending).length,2);
  C.advance(s,1.3);
  for(const h of s.hazards.filter(h=>h.fired)) {
    const m=C.fordMuzzle(h.mount);
    assert.deepEqual([h.x0,h.y0],[m.x,m.y]);
    assert.ok(Math.abs(Math.atan2(h.x1-m.x,h.y1-m.y)-m.turn)<.001);
  }
  assert.equal(s.hazards.filter(h=>h.fired).length,2);
  T.hit(s,b.parts[0],1e6);
  assert.ok(s.hazards.every(h=>h.mount===b.parts[1]));
  assert.equal(b.parts[0].brokenAt,s.time);
  C.advance(s,.91);
  assert.equal(s.hazards.length,1);
  assert.ok(s.hazards[0].fired && !s.hazards[0].pending);
  T.hit(s,b.parts[1],1e6);
  assert.equal(s.hazards.length,0);
});

test('미국 중간보스는 짧게 정지 후 전장만 감속하고 실제 격파 시계로 후속 편대를 재개한다',()=>{
  for (const {midboss} of D.CHAPTERS[1].sectors) {
    const s=fresh('kizaru',1),b=boss(s,midboss);
    const core=b.parts[3];
    T.hit(s,core,1e8);
    if (b.breakAway) C.advance(s,D.REAR_CUT+.04);
    T.hit(s,core,1e8);
    C.advance(s,1/120);
    const start=s.time;
    assert.equal(s.phase,'down');
    C.advance(s,.06);
    assert.equal(s.time,start);
    C.advance(s,.5);
    assert.ok(s.time-start>.12 && s.time-start<.15);
    const t=s.clock;s.mode='paused';C.advance(s,1);
    assert.equal(s.clock,t);
    s.mode='playing';C.advance(s,.85);
    assert.ok(s.clock>D.finishAt(b.def) && s.falling===b);
    C.advance(s,.1);
    assert.equal(s.phase,midboss==='usa_fury'?'passage':'wave');
  }
});

test('미국 키자루 주포와 Q는 역습 전후에도 검지에서 전방으로 발사된다',()=>{
  for (const rear of [false,true]) {
    const s=usaEncounter(2),b=boss(s,'usa_raptor_mid');
    b.rear=rear;
    const {x,y}=s.player, side=rear?-1:1;
    const tip={x:x+side*13,y:y-30};
    for (let power=1;power<=10;power++) {
      Object.assign(s,{power,fire:0,shots:[]});
      G.update(s,1/120);
      if (power<10) {
        assert.equal(s.shots.length,Math.min(5,power));
        assert.equal(s.shots.filter(o=>o.shoulder).length,power>=4?2:0);
        for (const shot of s.shots.filter(o=>!o.shoulder)) {
          assert.deepEqual(shot.tip,tip);
          assert.ok(shot.y<shot.originY && shot.originY<tip.y);
        }
      } else {
        assert.deepEqual(s.ray.points[0],tip);
        assert.ok(s.ray.points.slice(1).every(o=>o.y<tip.y));
      }
    }
    s.sp=10;
    assert.ok(A.use(s,0));
    A.update(s,.28);G.update(s,.01);
    const q=s.skills[0];
    assert.equal(s.ray,null);
    assert.equal(q.origin.x,x+side*q.origin.dx*q.origin.k);
    assert.ok(q.impact.y<q.origin.y && q.origin.y<y);
    T.move(s,27,15);
    A.update(s,.27);G.update(s,.01);
    assert.deepEqual(s.ray.points[0],{x:tip.x+27,y:tip.y+side*15});
  }
});

test('랩터 최종 광분은 과잉 피해에도 한 번만 상하를 바꾸며 입력과 격파 후 복귀를 보존한다',()=>{
  const s=usaEncounter(2), b=boss(s,'usa_raptor_mid'), c=b.parts[3];
  s.fire=80;s.sp=150;s.player.safe=0;
  const item=T.drop(s,'SP',44,110);
  T.hit(s,c,c.max);T.hit(s,c,c.max);
  assert.ok(!b.dead && b.breakAway && c.hp>=c.max*.3);
  C.advance(s,.6);
  assert.ok(b.turnCut && !s.bullets.length && !T.live(s).length);
  const before=b.turnCut.age,hp=c.hp;
  s.mode='paused';C.advance(s,3);s.mode='playing';
  assert.equal(b.turnCut.age,before);
  T.damagePlayer(s);T.hit(s,c,c.max);
  assert.ok(!A.use(s,3) && s.lives===3 && c.hp===hp);
  C.advance(s,1.23);
  assert.ok(s.player.y<D.HEIGHT*.3);
  C.advance(s,.42);
  assert.ok(D.reversed(s) && !b.turnCut && b.rage && s.hazards.length);
  assert.ok(Math.abs(D.HEIGHT-item.y-110)<4);
  const start=s.player.y;
  T.move(s,4,22);
  assert.equal(s.player.y,start-22);
  s.player.safe=0;T.damagePlayer(s);C.advance(s,1.51);
  assert.ok(D.reversed(s) && s.player.shield>2.8);
  s.power=10;s.fire=0;C.advance(s,.2);
  assert.ok(s.ray?.port && s.ray.points[0].y>s.ray.port.y);
  s.fire=80;
  T.hit(s,c,1e8,null,{x:b.x-20,y:b.y});
  assert.equal(b.roll,-1);
  C.advance(s,.2);assert.ok(D.reversed(s) && s.falling===b);
  C.advance(s,1.4);assert.ok(!D.reversed(s) && s.phase==='wave' && s.midDefeated);
  assert.ok(s.player.y>D.HEIGHT*.7);
});

test('랩터 역습은 궁극기를 완주한 후 시작하고 시연 탐색으로 초기화된다',()=>{
  const s=usaEncounter(2), b=boss(s,'usa_raptor_mid');
  s.sp=150;s.fire=80;
  assert.ok(A.use(s,3));T.hit(s,b.parts[3],1e8);
  C.advance(s,2.9);
  assert.ok(s.ultimateShots===250 && !b.turnCut && !b.dead);
  C.advance(s,2.5);
  assert.ok(b.rear);
  assert.ok(A.use(s,3));
  C.advance(s,1.2);
  const pose=A.cinema(s);
  assert.ok(pose.flipped && pose.sheet==='sunburst' && pose.lights.every(o=>o.y>D.HEIGHT*.35));
  assert.ok(pose.lights[0].x>pose.lights[1].x);
  assert.ok(s.shots.some(o=>o.kind==='star' && o.vy<0));
  const r=C.start(P.load({selectedStage:1}),{review:true,pace:1,encounter:2,part:1});
  C.advance(r,3.1);
  r.mode='paused';C.seekAttack(r,r.boss.program.indexOf("rage"));r.mode='playing';C.advance(r,2.81);
  assert.ok(r.boss.rear && r.hazards.length);
  r.mode='paused';C.seekAttack(r,0);assert.ok(!D.reversed(r));
  r.mode='playing';C.advance(r,1);
  assert.ok(r.boss.ambush && !r.boss.turnCut);
  C.jump(r,stop(r,2,2));
  assert.equal(r.phase,'wave');assert.ok(!r.boss && !r.hazards.length);
});

test('급반전 잔상, 지형 스크롤에 고정한 탄흔과 미국 보스 손상 단계',()=>{
  const s=fresh('kizaru',1);
  T.move(s,30,0);T.move(s,-5,0);
  assert.equal(s.effects.filter(f=>f.kind==='scatter').length,1);
  s.reduced=true;C.advance(s,.3);T.move(s,-50,0);T.move(s,50,0);
  assert.ok(!s.effects.some(f=>f.kind==='scatter'));
  const b=boss(s,'usa_abrams'), c=b.parts[3];
  s.fire=s.player.safe=60;
  b.deck=['triple'];C.salvo(s,b);C.advance(s,2.48);
  assert.ok(s.surfaceMarks.length);
  const mark=s.surfaceMarks[0],y=mark.y+s.scroll;
  C.advance(s,.1);assert.ok(mark.y+s.scroll>y);
  for (const [n,d] of [[1,.31],[2,.31],[3,.21]]) {
    T.hit(s,c,c.max*d);assert.equal(b.wear,n);
  }
  T.hit(s,c,c.max,null,{x:b.x+25,y:b.y});
  assert.equal(b.roll,1);
});

test('미국 보스 12기의 장비 파손과 장갑 파열은 최초 발생 시각을 유지한다',()=>{
  for(const sector of D.CHAPTERS[1].sectors) for(const id of [sector.midboss,sector.boss,sector.encore].filter(Boolean)) {
    const s=fresh('kizaru',1), b=boss(s,id), gun=b.parts[0], core=b.parts[3];
    s.time=2;
    T.hit(s,gun,gun.max);
    assert.equal(gun.brokenAt,2);
    s.time=3;
    T.hit(s,gun,gun.max);
    T.hit(s,core,.22*core.max);
    assert.equal(gun.brokenAt,2);
    assert.equal(b.wear,1);
    s.time=4;
    T.hit(s,core,1);
    assert.equal(b.peelAt,3);
  }
});

test('포드의 레이저가 지나간 바다에만 수증기가 일었다가 사라진다',()=>{
  const s=usaEncounter(1),b=boss(s,'usa_ford');
  s.fire=s.player.safe=60;
  b.deck=['reactor'];C.salvo(s,b);
  assert.equal(s.vapor.length,0);
  C.advance(s,1.1);assert.ok(s.vapor.length>0);
  T.clear(s);C.advance(s,.8);assert.equal(s.vapor.length,0);
});

test('역습 중 궁극기로 격추해도 마지막 광탄 뒤에 복귀한다',()=>{
  const s=usaEncounter(2),b=boss(s,'usa_raptor_mid');
  s.fire=80;s.sp=150;s.player.safe=10;
  T.hit(s,b.parts[3],1e8);C.advance(s,D.REAR_CUT+.05);
  assert.ok(b.rear && A.use(s,3));
  T.hit(s,b.parts[3],1e8);C.advance(s,2);
  assert.ok(s.falling?.rear && s.ultimateTime && D.reversed(s));
  C.advance(s,3);
  assert.ok(s.midDefeated && !D.reversed(s) && s.phase==='wave');
});

test('미국 야간의 두 추격전에서만 나이트호크 2기와 호위기 3기가 함께 출격한다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,encounter:2,pace:1});
  for (const part of [4,5]) {
    C.jump(s,stop(s,2,part));
    while(s.phase!=='wave') C.advance(s,1/60);
    assert.equal(s.night,1);
    const flight=s.plan.find(event=>event.role==='nighthawk' && event.at>s.clock);
    C.advance(s,flight.at-s.clock+.2);
    const pair=s.enemies.filter(e=>e.model==='f117');
    assert.equal(pair.length,2);
    const group=s.enemies.filter(e=>e.formation===pair[0].formation);
    assert.equal(group.length,5);assert.ok(group.includes(pair[1]));
    C.advance(s,1.43);
    const bombs=s.hazards.filter(h=>h.kind==='glide');
    assert.equal(bombs.length,2);
    assert.ok(bombs[0].warn<bombs[1].warn && bombs.every(h=>!h.launched));
    assert.ok(bombs[0].x1!==bombs[1].x1);
    assert.ok(bombs.every(h=>pair.includes(h.source) && h.color===D.THREAT));
  }
});

test('나이트호크 폭격은 투하 전 격추로 취소되며 투하 후에는 원래 표적에서 폭발한다',()=>{
  const s=usaEncounter(2);
  s.fire=s.player.safe=30;
  enterMid(s);finishMid(s);passRaid(s,1);passRaid(s,2);
  s.fire=s.player.safe=30;
  const at=s.plan.find(event=>event.role==='nighthawk').at;
  C.advance(s,at-s.clock+1.6);
  const [first,last]=s.hazards.filter(h=>h.kind==='glide');
  assert.ok(first && last);
  const x=first.x1,y=first.y1;
  T.move(s,100,-75);
  T.hit(s,last.source,1e5);
  C.advance(s,.16);
  assert.ok(!s.hazards.includes(last) && first.launched);
  T.hit(s,first.source,1e5);
  C.advance(s,.8);
  assert.ok(first.fired && Math.hypot(first.x-x,first.y-y)<1e-6);
  C.advance(s,.4);assert.ok(!s.hazards.includes(first));
});

test('키자루 P1~9만 단발음을 내고 P10 유도 광선은 피해 주기마다 다시 발사하지 않는다',t=>{
  const audio=IronGame.Audio;
  const shots=t.mock.method(audio,'playKizaruLaser',()=>{});
  const s=fresh('kizaru',1);
  for (let power=1;power<=10;power++) {
    s.power=power;
    for (let i=0;i<5;i++) { s.fire=0;G.update(s,1/120); }
    assert.equal(!!s.ray,power===s.suit.maxPower);
    assert.equal(shots.mock.callCount(),Math.min(power,9)*5);
  }
  s.midDefeated=true;s.clock=s.waveLength-.001;
  C.advance(s,.02);
  assert.equal(s.phase,'approach');assert.equal(s.ray,null);
});

test('빔 합성은 루프 경계에서 튀거나 끊기지 않고 일정한 음량을 유지한다',()=>{
  require('../js/synthesis.js');
  const sound=IronGame.Synthesis.guidedBeam({createBuffer(ch,n,sr){
    const data=new Float32Array(n);
    return {getChannelData:()=>data,sampleRate:sr};
  }});
  const v=sound.getChannelData(0),block=sound.sampleRate/40;
  // The seam spans one sample. Its slope must match both neighbours.
  const step=v[0]-v.at(-1);
  assert.ok(Math.abs(step-(v.at(-1)-v.at(-2)))<.04);
  assert.ok(Math.abs(step-(v[1]-v[0]))<.04);
  assert.ok(v.every(x=>Math.abs(x)<1));
  for (let i=0;i<v.length;i+=block) {
    const samples=v.subarray(i,i+block);
    const rms=Math.sqrt(samples.reduce((a,b)=>a+b*b,0)/samples.length);
    assert.ok(rms>.15 && rms<.48);
  }
});

test('미국 12기 광분 연출은 교전 시계에 맞춰 강화되고 은신·격추·취소 시 사라진다',()=>{
  require('../js/us-scenes.js');
  const {deployment}=IronGame.USScenes;
  const group=D.CHAPTERS[1].sectors.flatMap(encounters).filter(id=>!D.BOSSES[id].joint);
  assert.equal(group.length,12);
  for(const id of group) {
    const b={def:D.BOSSES[id],elapsed:1.1};
    assert.equal(deployment(b,false),0);
    b.rage={at:1.1,end:4.64};
    assert.equal(deployment(b,false),0);
    b.elapsed+=.18;
    const u=deployment(b,false);
    assert.ok(u>0 && u<1);
    assert.equal(deployment(b,true),1);
    b.elapsed=2;
    assert.equal(deployment(b,false),1);
    assert.equal(deployment({...b,cloak:{}},false),0);
    assert.equal(deployment({...b,dead:true},true),0);
    assert.equal(deployment({...b,rage:null},false),0);
    b.elapsed=4.5;
    assert.ok(deployment(b,false)>0 && deployment(b,false)<1);
    b.elapsed=4.64;assert.equal(deployment(b,false),0);assert.equal(deployment(b,true),0);
  }
  for (const def of Object.values(D.BOSSES).filter(d=>d.country!=='USA'))
    assert.equal(deployment({def,elapsed:2,rage:{at:1,end:4}},true),0);
});

test('F-47은 위장 엔딩이다. 편대 등장 중에는 전투와 저장을 막고 에어포스 원까지 격파한 뒤 한 번만 정산한다',()=>{
  for(const cut of [true,false]) {
    const s=usaEncounter(3,cut),b=boss(s,'usa_f47'),c=b.parts[3];
    s.sp=90;s.power=8;
    T.hit(s,c,c.max);T.hit(s,c,c.max);C.advance(s,2.75);
    assert.ok(!s.wreck && !s.boss && s.phase==='approach' && s.waveSeed==='usa_af1');
    assert.equal(s.arrival.duration,cut?10.25:2.2);
    if (cut) {
      C.advance(s,4-s.clock);
      assert.equal(D.commandTime(s),1.07);
      assert.ok(!s.settlements && !s.boss && !s.summary && !s.victory);
    }
    const t=s.clock, x=s.player.x, lives=s.lives;
    s.mode='paused';C.advance(s,10);s.mode='playing';
    T.move(s,88,0);T.damagePlayer(s);
    assert.equal(s.clock,t);assert.equal(s.player.x,x);assert.equal(s.lives,lives);
    assert.ok(!A.use(s,0) && !s.ray && !s.uses && !s.shots.length && !s.bullets.length);
    assert.ok(!s.summary && !s.victory && !s.settlements);
    C.advance(s,s.arrival.duration-t+.05);
    const f=s.boss;
    assert.equal(f.def.id,'usa_af1');assert.ok(f.parts[3].max>c.max);
    assert.equal(s.sp,90);assert.equal(s.power,8);
    for(const part of f.parts)for(const o of part.ports){
      const row=Math.floor(32*((o.y-f.y)/f.height+.5)),col=Math.floor(32*((o.x-f.x)/f.width+.5));
      assert.ok(G.hullMask(f.def.hull)[row] & 1<<col);
    }
    s.player.safe=0;s.lives=0;T.damagePlayer(s);C.advance(s,1);
    assert.ok(!s.victory && !s.settlements && C.continueRun(s) && s.boss===f);
    C.advance(s,1.5);
    T.hit(s,f.parts[3],1e8);T.hit(s,f.parts[3],1e8);
    C.advance(s,11);
    assert.ok(s.victory && s.mode==='result' && s.settlements===1);
    assert.deepEqual(s.defeated.slice(-2),['usa_f47','usa_af1']);
  }
});
test('에어포스 원 재생은 기본 9종과 지령 3종, 광분을 개별 시연하며 파괴된 엔진은 사격하지 않는다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,pace:1});
  C.jump(s,stop(s,3,6));C.advance(s,10.44);
  for (const [i,move] of C.program(s.boss.def).entries()) {
    s.mode='paused';assert.ok(C.seekAttack(s,i));s.mode='playing';
    C.advance(s,.94);
    assert.equal(s.boss.attack,move);assert.ok(s.hazards.length+s.bullets.length>0,move);
  }
  const live=usaEncounter(3), b=boss(live,'usa_af1');
  b.parts[0].dead=true;b.deck=['redline'];C.salvo(live,b);
  assert.equal(live.hazards.length,2);
  assert.ok(live.hazards.every(h=>h.mount===b.parts[1]));
});

test('에어포스 원 노출 단계별 지령은 기본 덱을 보존하고 광분과 함께 순환한다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1'),core=b.parts[3];
  const orders=['wingLock','thunderRun','lastDirective'];
  assert.deepEqual(C.program(b.def).slice(10),orders);
  s.fire=s.player.safe=90;
  b.deck=['redline','salute'];
  for (const [i,hp] of [.71,.42,.19].entries()) {
    T.hit(s,core,core.hp-core.max*hp);
    assert.equal(b.wear,i+1);
    b.timer=0;C.advance(s,.04);
    assert.equal(b.attack,orders[i]);
    assert.deepEqual(b.deck,['redline','salute']);
    assert.ok(s.hazards.every(h=>h.command===b.attack && !h.fired));
    C.advance(s,[4.26,4.69,5.63][i]);
    assert.equal(s.hazards.length+b.queue.length,0);
  }
  const attacks=new Set();
  for(let i=0;i<360;i++){C.advance(s,.1);attacks.add(b.attack);}
  for(const name of ['rage','redline','salute',...orders]) assert.ok(attacks.has(name),name);
});

test('에어포스 원 지령의 빔은 파괴한 엔진에서 끊기고 폭격 통로는 한 칸씩 움직인다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1');
  s.fire=s.player.safe=90;
  b.deck=['wingLock','thunderRun','lastDirective'];
  C.salvo(s,b);
  const [l,r]=s.hazards;
  assert.ok(l.sweep>0 && r.sweep<0 && l.warn>1);
  C.advance(s,1.7);
  assert.ok(l.fired && l.x1>l.base && r.x1<r.base && r.x1-l.x1>2*(r.radius+D.CORE));
  T.hit(s,b.parts[0],1e8);
  assert.deepEqual(s.hazards,[r]);
  C.advance(s,2.6);C.salvo(s,b);
  let last;
  for(let j=0;j<3;j++){
    if(j)C.advance(s,1.52-(j===2?.24:0));
    const lanes=s.hazards.map(h=>Math.floor(6*h.x1/D.WIDTH));
    const gap=[0,1,2,3,4,5].filter(i=>!lanes.includes(i));
    assert.equal(gap.length,2);
    assert.equal(gap[1]-gap[0],1);
    if (j)assert.equal(Math.abs(last-gap[0]),1);
    last=gap[0];
  }
  C.advance(s,1.8);
  C.salvo(s,b);
  T.hit(s,b.parts[2],1e8);
  C.advance(s,2.8);
  assert.ok(!s.hazards.some(h=>h.mount.dead));
  C.advance(s,1.52);
  assert.ok(s.hazards.some(h=>h.fired && h.mount===b.parts[3] && h.radius===34));
});

test('미국 최종전의 빔은 각각의 노즐을 따라가며 탄환은 발사 후 독립한다',()=>{
  for (const attack of ['redline','rage','wingLock','lastDirective']) {
    const s=usaEncounter(3),b=boss(s,'usa_af1');
    assert.ok(b.width>D.HEIGHT*.48 && b.width<=D.WIDTH);
    s.fire=s.player.safe=90;b.deck=[attack];C.salvo(s,b);
    const seen=new Set();
    for(let j=0;j<300;j++) {
      C.advance(s,.0167);
      for(const h of s.hazards) if(h.line && h.fired) {
        const p=h.origin || h.mount;
        assert.equal(p.x,h.x0);assert.equal(p.y,h.y0);
        seen.add(h.mount.index);
      }
    }
    assert.ok(seen.has(0) && seen.has(1));
    if(attack==='lastDirective') assert.ok(seen.has(2) && seen.has(3));
  }
  const s=usaEncounter(3),b=boss(s,'usa_af1');
  b.deck=['skyNet'];s.fire=s.player.safe=90;C.salvo(s,b);
  C.advance(s,.69);
  const missile=s.hazards.find(h=>h.launched);
  assert.ok(missile);
  const {x0,y0,source}=missile;
  T.hit(s,source,1e8);C.advance(s,.24);
  assert.ok(s.hazards.includes(missile));
  assert.equal(missile.x0,x0);assert.equal(missile.y0,y0);
  assert.ok(!s.hazards.some(h=>h.source===source && !h.launched));
});

test('에어포스 원의 6회 유폭과 주폭발까지 감속하고 결과창 전 한 번만 정산한다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1'),f=D.COMMAND_FINISH;
  T.hit(s,b.parts[3],1e8);T.hit(s,b.parts[3],1e8);
  assert.equal(D.finishAt(b.def),f.burst);
  C.advance(s,.14);assert.equal(s.wreck.rate,0);
  for(const t of [...f.chain,f.burst,f.recover-.02]) {
    C.advance(s,t-s.wreck.age);
    assert.equal(s.wreck.rate,.09);assert.ok(!s.victory && !s.summary);
  }
  s.mode='paused';const age=s.wreck.age;
  C.advance(s,6);assert.equal(s.wreck.age,age);
  s.mode='playing';C.advance(s,.64);
  assert.ok(s.wreck.rate>.09 && s.wreck.rate<1);
  C.advance(s,.95);
  assert.ok(!s.wreck && s.phase==='clear' && s.settlements===1);
  C.advance(s,5);assert.ok(s.mode==='result' && s.victory && s.settlements===1);
});

test('미군 기체의 기울기와 좌우 무장 위치가 예고·실탄 발사구에 반영된다',()=>{
  const s=usaEncounter(0);
  for(const [model,d] of [['f35c',16],['a10',21],['frigate',24],['burke',25]]) {
    const e=C.spawn(s,'fighter',110,160,{bank:.83,model});
    const o=C.unitMuzzle(e),shot=C.fire(s,e,1.3,272);
    assert.deepEqual(o,{x:110-d*Math.sin(e.bank),y:160+d*Math.cos(e.bank)});
    assert.equal(shot.x,o.x);assert.equal(shot.y,o.y);
    e.bank=-.5;
    assert.notEqual(C.unitMuzzle(e).x,shot.x);
  }
  const tank={model:'stryker',x:112,y:110};
  assert.deepEqual([-1,1].map(d=>C.unitMuzzle(tank,d)),[{x:106,y:123},{x:118,y:123}]);
});

test('미국 최종전은 MP3 디코더가 없어도 같은 악보를 끝까지 연주한다',()=>{
  require('../js/synthesis.js');
  IronGame.Music??={};
  require('../js/anthem.js');
  const track=IronGame.Synthesis.anthem({createBuffer(ch,n,sr){
    const channels=Array.from({length:ch},()=>new Float32Array(n));
    return {duration:n/sr,getChannelData:i=>channels[i]};
  }});
  assert.ok(track.duration>78 && track.duration<80);
  for (const i of [0,1]) {
    const samples=track.getChannelData(i);
    for(const t of [0,25,50,75]) assert.ok(samples.subarray(24000*t,24000*(t+2)).some(n=>n>.1));
  }
});

test('에이브람스의 측면 회전포는 장착점에서 조준하고 포구에서 발사한다',()=>{
  const s=usaEncounter(0),b=boss(s,'usa_abrams');
  const [left,right]=b.parts;
  s.fire=s.player.safe=30;b.deck=['flanks'];C.salvo(s,b);
  C.advance(s,.19);
  assert.ok(left.turn>0 && right.turn<0 && !s.bullets.length);
  // Sample the release tick. Motion advances the live rounds once after ignition.
  while (!s.bullets.length && b.elapsed<.45) C.advance(s,1/120);
  assert.equal(s.bullets.length,2);
  for (const [i,p] of [left,right].entries()) {
    const tip=C.flankMuzzle(b,p),shot=s.bullets[i];
    assert.ok(Math.abs(T.distance(tip,p)-25)<1e-6);
    assert.ok(Math.abs(tip.x-shot.x+shot.vx/120)<1e-6 && Math.abs(tip.y-shot.y+shot.vy/120)<1e-6);
    assert.ok(Math.abs(Math.atan2(shot.vx,shot.vy)-tip.turn)<1e-6);
  }
  const fired=s.bullets[0];
  T.hit(s,left,1e8);C.advance(s,.051);
  assert.ok(s.bullets.includes(fired) && !b.queue.some(q=>q.part===left));
  assert.ok(C.flankMuzzle(b,right).length<25);
  C.advance(s,.75);
  assert.equal(s.bullets.length,7);
  assert.ok(right.turn>0);
  T.hit(s,right,1e8);s.bullets=[];b.deck=['flanks'];C.salvo(s,b);
  assert.equal(s.bullets.length,5);
  const tip=C.tankGun({...b,kick:0});
  for (const shot of s.bullets) assert.ok(T.distance(shot,tip)<1e-6);
});

test('헬파이어, 버지니아 어뢰와 포드 수직발사대는 실제 레일을 따라 이동하다 분리된다',()=>{
  for (const [branch,id,move] of [[0,'usa_apache','hellfire'],[1,'usa_sub','tubes'],[1,'usa_ford','deckVLS']]) {
    const s=usaEncounter(branch),b=boss(s,id);
    b.deck=[move];s.fire=s.player.safe=8;C.salvo(s,b);
    C.advance(s,.21);
    for (const h of s.hazards) {
      const m=move==='deckVLS'?h.source.ports[h.rail]:C.auxiliary(b,h.source,Math.sign(h.dx));
      assert.ok(!h.launched && Math.hypot(m.x-h.x0,m.y-h.y0)<1e-6,id);
    }
    const first=s.hazards[0];
    C.advance(s,.47);
    assert.ok(first.launched);
    const tip=[first.x0,first.y0];
    C.advance(s,.15);assert.deepEqual([first.x0,first.y0],tip);
  }
});

test('미국 횡이동 전투기의 첫 조준탄은 기동 방향과 무관하게 플레이어 위치를 지난다',()=>{
  for(const model of ['a10','deck','hornet','f35c','f16','raptor','valkyrie','blue_angel','fast']) {
    const s=fresh('kizaru',1);
    s.fire=s.player.safe=5;s.player.x=90;s.player.y=620;
    const e=C.spawn(s,'fighter',310,50,{model,side:-1,launched:true,speed:160,sweep:119,
      turn:2,fire:.46,...(model==='fast'?{role:'fast',lane:360}:{})});
    C.advance(s,.49);
    const aimed=s.bullets.find(o=>o.vy>0 && Math.abs(o.x+(s.player.y-o.y)*o.vx/o.vy-s.player.x)<1e-5);
    assert.ok(aimed && aimed.vx<0 && e.heading>0 && e.bank<0,model);
    const theta=Math.atan2(aimed.vy,aimed.vx);
    assert.ok(Math.abs(theta-Math.PI/2-e.heading)<.06);
    s.player.x=399;C.advance(s,.38);
    assert.equal(Math.atan2(aimed.vy,aimed.vx),theta);
    assert.ok(Math.abs(e.heading-e.bank)<1e-8);
  }
});

test('블루 엔젤스는 에어포스 원과 함께 반복 진입하고 광분 시 간격이 줄어든다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1');
  s.enemies=[];b.timer=s.fire=s.player.safe=50;
  C.advance(s,.5);
  assert.deepEqual(s.enemies.map(e=>[e.model,e.side]),[['blue_angel',-1],['blue_angel',1]]);
  const next=b.nextGuard;
  assert.equal(b.passes,1);
  s.mode='paused';C.advance(s,10);assert.equal(b.passes,1);
  s.mode='playing';b.exposed=true;
  C.advance(s,next-b.elapsed+.03);
  assert.equal(b.passes,2);
  assert.ok(b.nextGuard-b.lastGuard<4 && s.enemies.every(e=>e.model==='blue_angel'));
  b.deck=['honorGuard'];C.salvo(s,b);
  assert.equal(b.passes,2);
  C.advance(s,3.71);assert.equal(b.passes,3);
  T.hit(s,b.parts[3],1e9);C.advance(s,.5);
  assert.ok(!s.enemies.length && b.dead);
  C.advance(s,5);assert.equal(b.passes,3);
});

test('미국 비 고정은 개발자 모드와 지상 4개 전장에 적용하고, 궤도 환경은 그대로 둔다',()=>{
  for(let sortie=0;sortie<12;sortie++) {
    const save=P.load({selectedStage:1,sortie,rain:true});
    const s=C.start(save,{review:true});
    assert.equal(C.start(save).weather,'Rain');
    for(let i=0;i<4;i++) {
      C.jump(s,stop(s,i));
      const normal=C.usRoute(sortie,i,s.sector);
      assert.equal(s.chart,normal.chart);
      assert.equal(s.forecast,i===3?'Rain at night':'Rain');
    }
  }
});

test('같은 궤적에서도 직사탄과 미사일만 비행 중 접촉 피해가 있다',()=>{
  for (const kind of ['hellfire','cruise','glide','intercept','torpedo','triple','shell']) {
    const s=fresh('kizaru',1);
    s.plan=[];s.fire=80;s.player.safe=0;
    const {x,y}=s.player;
    const h={kind,ordnance:true,launched:true,source:{},x0:x,y0:y-150,x1:x,y1:y+150,
      x,y,lastX:x,lastY:y-4,arc:0,bend:0,travel:.5,flight:1,radius:35,life:.29};
    s.hazards.push(h);
    C.advance(s,1/120);
    assert.equal(s.lives,kind==='shell'?3:2,kind);
  }
  for (const kind of ['rocket','shell','deck','carpet','bomb','meteor']) {
    assert.equal(D.flightContact({kind,signature:true,full:true}),false);
  }
  const s=fresh('kizaru',1),b=boss(s,'usa_abrams');
  b.timer=90;s.fire=80;s.player.safe=0;
  b.deck=['salvoArc'];C.salvo(s,b);
  const h=s.hazards[0];
  s.player.x=h.x1;s.player.y=h.y1;
  C.advance(s,h.warn+h.flight+.04);
  assert.equal(s.lives,2);
});

test('F-47 기수 끝과 B-21 두 무장창은 이동하는 기체와 함께 탄의 출발점을 유지한다',()=>{
  for(const id of ['usa_f47','usa_raider']) {
    const s=fresh('kizaru',1),b=boss(s,id);
    s.fire=s.player.safe=60;
    const core=b.parts[3];
    if(id==='usa_f47') {
      b.deck=['split'];C.salvo(s,b);
      assert.ok(s.hazards.length && s.hazards.every(h=>h.x0===b.x && h.y0===core.y));
      assert.ok((core.y-b.y)/b.height>.43);
      continue;
    }
    assert.equal(core.ports.length,2);
    for (const p of b.parts) for(const o of p.ports)
      assert.ok(Math.abs(o.x-b.x)>b.width*.12);
    for (const move of ['carpetRun','rage']) {
      s.hazards=[];b.deck=[move];C.salvo(s,b);
      C.advance(s,.09);
      assert.ok(s.hazards.length>=5);
      assert.deepEqual(new Set(s.hazards.map(h=>h.x0)),new Set(core.ports.map(p=>p.x)));
      assert.ok(s.hazards.every(h=>h.y0===core.y));
    }
  }
});

test('캠페인 18기의 본체에서 키자루 기술이 기본 화력 손실을 메우고 고비용일수록 SP당 피해가 높다',ctx=>{
  baseDamage(ctx);
  for (const id of D.CHAPTERS[1].sectors.flatMap(encounters)) for(const power of [1,10]) {
    function damage(index) {
      const s=fresh('kizaru',1),b=boss(s,id),core=b.parts[3];
      for(const part of b.parts) if(part!==core) part.dead=true;
      s.power=power;s.sp=150;
      if(index>=0) assert.ok(A.use(s,index));
      // Stationary, no incoming damage. Include the shots forfeited during the cast.
      for(let i=0;i<420;i++){A.update(s,1/120);G.update(s,1/120);}
      return core.max-core.hp;
    }
    const baseline=damage(-1);
    let prior=0;
    for (const [index,skill] of D.SKILLS.entries()) {
      const value=(damage(index)-baseline)/skill.cost;
      assert.ok(value>prior,id+' P'+power+' '+skill.key+' '+value+' vs '+prior);
      prior=value;
    }
  }
});

test('미국 근접 회피는 방향과 연속 횟수만 기록하고 피격·시간 초과로 끊긴다',()=>{
  const s=fresh('kizaru',1);
  s.player.safe=0;
  const p={x:s.player.x+19,y:s.player.y};
  T.graze(s,p);T.graze(s,p);
  assert.equal(s.chain.count,1);
  assert.equal(s.effects.at(-1).angle,0);
  s.time+=1.1;
  T.graze(s,{...p,grazed:false});
  assert.equal(s.chain.count,2);
  s.time+=1.16;
  s.reduced=true;
  T.graze(s,{...p,grazed:false});
  assert.deepEqual([s.grazes,s.chain.count,s.bestChain,s.sp],[3,1,2,0]);
  assert.equal(s.effects.length,2);
  T.damagePlayer(s);
  assert.equal(s.chain,null);
  assert.equal(s.bestChain,2);
});

test('전장별 최단 시간은 난이도별로 분리하고 재정산 때 기존 차이를 보존한다',()=>{
  const save=P.load({selectedStage:1,selectedSuit:'kizaru',difficulty:'standard'});
  const split=cs=>{
    const s=C.start(save);
    s.splits.push({cs,recorded:false});
    P.bank(s,save); P.bank(s,save);
    return s.splits[0].delta;
  };
  assert.equal(split(6201),null);
  assert.equal(split(6111),-90);
  assert.equal(split(6300),189);
  assert.equal(split(6111),0);
  save.difficulty='overload';
  assert.equal(split(6412),null);
  const demo=C.start(save,{review:true});
  assert.ok(!demo.splits);
  const before=JSON.stringify(save);
  P.bank(demo,save);
  assert.equal(JSON.stringify(save),before);
});

test('미국 천총운검은 오른쪽부터 검날과 0.12초 잔광에 닿은 적탄만 지우고 역습에서도 같은 방향을 따른다',ctx=>{
  const log=[];
  ctx.mock.method(IronGame.Audio,'lightSound',kind=>log.push(kind));
  for (const rear of [false,true]) {
    const s=fresh('kizaru',1);
    if (rear) boss(s,'usa_raptor_mid').rear=true;
    s.sp=20;s.fire=40;s.player.safe=0;s.plan=[];
    const ray={kind:'split',signature:true,line:true,warn:.92,maxWarn:.92,radius:9,x0:0,y0:0,x1:0,y1:740};
    s.hazards=[ray];
    assert.ok(A.use(s,1));assert.equal(s.sp,0);
    const c=s.skills[0],{x,y}=c.origin;
    function add(dx,dy,kind='cross') {
      const t={kind,x:x+dx,y:y+dy,vx:0,vy:0,r:4};
      s.bullets.push(t);return t;
    }
    add(132,-65);const left=add(-140,-54), center=add(0,-242,'aim'),behind=add(0,48);
    const mine=add(102,-44,'mine'),rocket=add(91,-44,'rocket');
    A.update(s,.15);assert.equal(s.bullets.length,6);
    A.update(s,.18);
    assert.deepEqual(s.bullets,[left,center,behind,mine,rocket]);
    const follow=add(130,-65,'fan');
    A.update(s,.04);
    assert.ok(!s.bullets.includes(follow) && s.bullets.includes(center));
    const late=add(138,-12,'aim');
    T.move(s,14,10);
    A.update(s,.075);
    assert.ok(!s.bullets.includes(center) && s.bullets.includes(late));
    assert.deepEqual(c.origin,A.fingertip(s,{}));
    A.update(s,.22);
    assert.deepEqual(s.bullets,[behind,mine,rocket,late]);
    assert.equal(s.hazards[0],ray);
    assert.equal(s.effects.filter(f=>f.kind==='shear').length,4);
    A.update(s,.17);
    const after=add(-85,-3);
    A.update(s,.1);assert.ok(s.bullets.includes(after));
    assert.deepEqual([s.grazes,s.kills,s.sp,s.items.length,s.player.safe],[0,0,0,0,0]);
  }
  assert.ok(log.includes('parry'));
  const s=fresh('kizaru',0);
  s.sp=20;bullet(s,35,-100);A.use(s,1);A.update(s,.63);
  assert.equal(s.bullets.length,1);
});

test('미국에서 키자루가 사라지면 마지막 목격 위치를 향해 교전하고 착지 때 조준을 갱신한다',()=>{
  for (const mode of ['fall','terminal','mirror','ultimate']) {
    const s=fresh('kizaru',1), b=boss(s,'usa_raider');
    const p=s.player;
    p.entry=p.safe=0;p.x=111;p.y=558;
    s.sp=150;s.fire=22;s.shots=[];
    b.deck=['carpetRun'];C.salvo(s,b);
    const train=s.hazards.slice();
    const rocket=C.fire(s,b.parts[0],Math.PI/2,105,'rocket');
    rocket.steer=.8;
    if (mode==='fall' || mode==='terminal') {
      if (mode==='terminal') s.lives=0;
      T.damagePlayer(s);
    } else assert.ok(A.use(s,mode==='mirror'?2:3));
    assert.deepEqual(T.sight(s),{x:111,y:558});
    assert.notEqual(T.sight(s),p);
    assert.deepEqual(s.hazards,train);
    if (mode==='ultimate') T.move(s,100,0);
    C.advance(s,.62);
    assert.ok(b.elapsed>.61 && rocket.y>b.parts[0].y+45 && rocket.steer<.2,mode);
    assert.ok(s.bullets.some(o=>o.kind==='fan') && train[0].launched,mode);
    assert.equal(s.stage.misses,Number(mode==='fall'||mode==='terminal'));
    assert.equal(s.shots.filter(o=>o.kind==='ray').length,0);
    if (mode==='terminal') {
      C.advance(s,.24);
      assert.equal(s.mode,'result');
      assert.ok(C.continueRun(s));C.advance(s,D.RETURN_TIME+.02);
      assert.equal(T.sight(s),s.player);
      continue;
    }
    C.advance(s,.35);
    assert.ok(T.lost(s) && T.sight(s).x===111 && T.sight(s).y===558);
    if (mode==='fall') assert.ok(p.descent>0 && p.x!==111);
    C.advance(s,mode==='ultimate'?2.04:.48);
    assert.equal(T.sight(s),p);
    if (mode==='fall') assert.ok(p.shield>2.94 && s.lives===2);
    if (mode==='ultimate') assert.ok(s.ultimateShots===250 && s.ultimateTime===0);
  }
  const s=fresh('kizaru',1);
  s.fire=99;s.plan=[];s.player.safe=0;
  const e=C.spawn(s,'fighter',134,90,{model:'f16',side:1,speed:100,turn:1.1,sweep:66,fire:.16});
  T.damagePlayer(s);C.advance(s,.33);
  assert.ok(s.hitStop?.fall && e.age>.31 && e.muzzle && s.bullets.length>0);
});

test('미국 탄속은 전장 순서대로 오르고 광폭 시 이미 발사한 탄과 버지니아 발사 시계는 변하지 않는다',()=>{
  let last=0;
  for (const id of ['usa_apache','usa_sub','usa_raider','usa_f47','usa_af1']) {
    const s=fresh('kizaru',1), b=boss(s,id),core=b.parts[3];
    const shot=C.fire(s,core,0,160), speed=shot.vx;
    assert.ok(speed>last);last=speed;
    T.hit(s,core,core.max*.59);
    assert.ok(b.exposed && b.overheatAt!=null);
    const newer=C.fire(s,core,0,160);
    assert.equal(shot.vx,speed);
    assert.ok(Math.abs(newer.vx/speed-1.055)<1e-7);
  }
  const s=usaEncounter(1),b=boss(s,'usa_sub');
  s.sp=150;s.fire=20;s.player.safe=20;
  b.deck=['rage'];C.salvo(s,b);
  const at=b.launch;
  assert.ok(A.use(s,3));
  C.advance(s,.75);
  assert.ok(Math.abs(at-b.launch-.75)<1e-6 && b.rage && s.hazards.some(h=>h.launched));
});

test('미국 신규 공격 9종은 각기 다른 무장·기동과 명중 규칙을 사용한다',()=>{
  const ids=D.CHAPTERS[1].sectors.flatMap(encounters);
  const moves=['hammerhead','flechette','mineRun','deckTrap','echoPass','forkBomb','orbit','relayBeam','diamondBreak'];
  assert.equal(ids.reduce((n,id)=>n+C.program(D.BOSSES[id]).length,0),130);
  for (const [i,id] of ids.filter(id=>!D.BOSSES[id].raid).entries()) {
    const s=fresh('kizaru',1), b=boss(s,id),move=moves[i];
    s.fire=s.player.safe=30;b.deck=[move];
    C.salvo(s,b);
    assert.equal(b.attack,move);
    assert.equal(C.patterns(b.def).at(-3),move);
    assert.ok(D.attackName(b.def,move) && D.attackName(b.def,move)!==move);
    switch (move) {
      case 'hammerhead':
        assert.deepEqual(s.hazards.map(h=>h.kind),['hellfire','hellfire']);
        C.advance(s,.89);
        assert.ok(b.chin && b.chinShot && s.bullets.length>=2);
        break;
      case 'flechette': {
        const shots=s.hazards.slice();
        assert.equal(shots.length,2);
        assert.ok(shots.every(h=>h.bore && h.airburst));
        assert.equal(shots[0].notch,-shots[1].notch);
        C.advance(s,1.24);
        assert.ok(shots[0].fired && !shots[1].launched);
        assert.equal(s.bullets.length,10);
        assert.ok(s.bullets.every(o=>Math.abs(Math.atan2(o.vy,o.vx)-
          (Math.PI/2-shots[0].bearing+shots[0].notch*.154))>.14));
        assert.equal(s.surfaceMarks.length,0);
        break;
      }
      case 'mineRun':
        assert.ok(s.hazards.every(h=>h.kind==='torpedo' && h.mines.length===2));
        C.advance(s,1.4);
        assert.ok(s.bullets.some(m=>m.depth && m.fuse>0));
        break;
      case 'deckTrap':
        C.advance(s,.32);
        assert.ok(s.enemies[0]?.rail && s.enemies[0].deckRun);
        C.advance(s,1.16);
        const plane=s.enemies.find(e=>e.deckRun && !e.rail && e.muzzle);
        assert.ok(plane && Number.isFinite(plane.heading));
        const mine=s.bullets.find(m=>m.depth);
        assert.ok(mine && mine.kind==='mine' && Math.abs(Math.atan2(mine.vy,mine.vx)-
          (Math.PI/2+plane.muzzle.heading))<1e-6);
        break;
      case 'echoPass':
        assert.ok(b.cloak && s.bullets.filter(m=>m.echo).length===2);
        C.advance(s,1.39);
        assert.ok(!b.cloak && b.ambush.emitted>0 && s.bullets.some(m=>m.echo));
        C.advance(s,.54);
        assert.ok(!s.bullets.some(m=>m.echo) && s.bullets.length>=12);
        break;
      case 'forkBomb':
        assert.ok(s.hazards.every(h=>h.bayBomb && h.cluster.length===2 && !h.radius));
        C.advance(s,2.04);
        assert.ok(s.hazards.some(h=>h.fired && h.child));
        assert.ok(s.effects.some(f=>f.kind==='raidImpact'));
        break;
      case 'orbit': {
        C.advance(s,.95);
        const pair=s.enemies.filter(e=>e.orbit);
        assert.equal(pair.length,2);
        const sign=Math.sign(pair[0].x-pair[1].x);
        C.advance(s,1.05);
        assert.equal(Math.sign(pair[0].x-pair[1].x),-sign);
        break;
      }
      case 'relayBeam': {
        C.advance(s,1.27);
        const [a,b]=s.hazards.filter(h=>h.reflector);
        assert.ok(a.fired && b.fired && a.reflector!==b.reflector);
        assert.ok(T.distance(C.unitMuzzle(a.reflector),{x:a.x0,y:a.y0})<.01);
        T.hit(s,a.reflector,1e8);
        assert.ok(!s.hazards.includes(a) && s.hazards.includes(b));
        break;
      }
      case 'diamondBreak':
        assert.equal(s.enemies.filter(e=>e.diamond && e.model==='blue_angel').length,4);
        assert.equal(s.hazards.filter(h=>h.sweep).length,2);
        C.advance(s,1.56);
        assert.ok(s.enemies.some(e=>e.muzzle) && s.hazards.every(h=>h.x1!==h.base));
        assert.ok(s.enemies.filter(e=>e.diamond).every(e=>Number.isFinite(e.bank) && Number.isFinite(e.heading)));
        assert.ok(s.enemies.some(e=>e.diamond && e.bank>.1) && s.enemies.some(e=>e.diamond && e.bank<-.1));
        break;
    }
  }
});

test('미국 광폭은 원래 공격과 보조 공격이 같은 시간대에 이어지며 발사 전 부위 파괴로 차단된다',()=>{
  for (const id of D.CHAPTERS[1].sectors.flatMap(encounters)) {
    const s=fresh('kizaru',1), b=boss(s,id);
    s.fire=s.player.safe=40;b.deck=['rage'];b.exposed=true;
    C.salvo(s,b);
    if (b.turnCut) C.advance(s,D.REAR_CUT+.02);
    if (b.def.orbital) {
      assert.ok(b.rage && s.hazards.length===2);
      C.advance(s,.82);
      assert.ok(s.hazards.every(h=>h.fired && h.orbital) && s.bullets.length && s.enemies.some(e=>e.orbital==='cube'));
      T.hit(s,b.parts[0],1e9);
      assert.equal(s.hazards.length,1);
      continue;
    }
    if (b.def.joint) {assert.ok(b.rage && s.hazards.length,id);continue;}
    if (b.def.raid) {
      assert.ok(b.rage && b.run && b.run.move==='rage');
      C.advance(s,b.run.recon?1.31:2.22);
      assert.ok(b.run.recon?s.enemies.some(e=>e.interceptor) && s.bullets.some(m=>m.steer):
        s.hazards.some(h=>h.night && h.fragments && h.launched));
      continue;
    }
    assert.ok(b.rage && s.hazards.length && s.hazards.every(h=>h.full),id);
    if (id==='usa_sub') {
      const wakes=s.hazards.filter(h=>h.depthAt);
      assert.equal(wakes.length,3);
      const w=wakes[0],u=w.depthAt;
      C.advance(s,.83);
      const mine=s.bullets.find(m=>m.depth);
      assert.ok(mine && s.hazards.includes(w));
      assert.ok(Math.abs(mine.x-(w.x0+(w.x1-w.x0)*u+4*w.bend*u*(1-u)))<.01);
      continue;
    }
    const linked=b.queue.filter(q=>q.linked);
    assert.ok(linked.length && linked.every(q=>q.delay>0 && q.delay<b.rage.end-b.rage.at),id);
    const victim=linked.find(q=>q.part.index<3)?.part;
    if (victim) {
      const other=b.queue.filter(q=>q.part!==victim);
      T.hit(s,victim,1e9);
      assert.deepEqual(b.queue,other);
      assert.ok(s.hazards.every(h=>h.mount!==victim));
    }
    C.advance(s,2.7);
    assert.ok(b.rage && !b.queue.some(q=>q.linked),id);
    if (victim) assert.ok(!victim.ports.some(o=>o.shot),id);
    if (id==='usa_ford') assert.ok(!s.enemies.some(e=>e.deckRun));
    if (id==='usa_apache') assert.ok(b.chinShot>2);
  }
  const s=fresh('kizaru',1),b=boss(s,'usa_apache');
  T.hit(s,b.parts[0],1e8);T.hit(s,b.parts[1],1e8);b.deck=['rage'];
  s.fire=s.player.safe=30;C.salvo(s,b);
  assert.ok(b.chin?.reverse && !s.hazards.length);
  C.advance(s,1.5);
  assert.ok(b.chinShot && s.bullets.length>=5 && !s.hazards.length);
});

test('레이더 투하구 분리에서 첫 자탄의 기점·기능과 폭발 연기 수명이 일치한다',()=>{
  const s=fresh('kizaru',1),b=boss(s,'usa_raider');
  s.fire=s.player.safe=20;b.deck=['forkBomb'];C.salvo(s,b);
  const casing=s.hazards[0];
  C.advance(s,1.2);
  const pair=s.hazards.filter(h=>h.child);
  assert.equal(pair.length,2);
  assert.ok(!s.hazards.includes(casing) && !s.effects.some(o=>o.kind==='raidImpact'));
  assert.ok(pair.every(h=>D.flightContact(h) && h.x0===casing.x1 && h.y0===casing.y1));
  assert.ok(pair[0].x1<pair[1].x1 && pair[0].bend===-pair[1].bend);
  C.advance(s,.82);
  assert.ok(pair.every(h=>h.fired));
  for (const h of pair) {
    const fx=s.effects.find(f=>f.kind==='raidImpact' && f.x===h.x1 && f.y===h.y1);
    assert.ok(fx && fx.active===.25 && fx.life>fx.active);
  }
  C.advance(s,.31);
  assert.ok(pair.every(h=>!s.hazards.includes(h)));
  assert.ok(s.effects.some(o=>o.kind==='raidImpact' && o.life>0));
});

test('육군 유도등과 해군 부표는 순서대로 성공해야 한 번만 지급하며 놓쳐도 진행을 유지한다',()=>{
  const save=P.load({selectedSuit:'kizaru',selectedStage:1});
  for (const index of [2,5]) for (const outcome of ['win','miss','cap','review','hidden']) {
    const s=C.start(save,{review:true,pace:1});
    assert.ok(C.jump(s,index));
    s.review=outcome==='review';s.plan=[];s.next=0;
    s.sp=outcome==='cap'?D.SP_CAP-1:0;s.fire=s.player.safe=50;
    const c=s.course,n=index===2?3:2;
    assert.equal(c.nodes.length,n);
    C.advance(s,c.first-s.clock+.05);
    assert.ok(c.active);
    if (outcome==='hidden') s.lightLock={x:210,y:300};
    for(let j=0;j<690 && !c.nodes.at(-1).result;j++) {
      const gate=c.nodes.find(o=>!o.result);
      s.player.x=(outcome==='miss' && gate.index===0?.03:gate.u)*D.WIDTH;
      C.advance(s,1/60);
    }
    assert.equal(c.count,outcome==='miss'?n-1:outcome==='hidden'?0:n);
    const expected=outcome==='win'?(c.sea?12:10):outcome==='cap'?D.SP_CAP:0;
    assert.equal(s.sp,expected);
    C.advance(s,1.2);
    assert.equal(s.sp,expected);
    assert.equal(s.phase,'wave');
    assert.equal(s.misses,0);
  }
  const s=C.start(save,{review:true,pace:1});
  for (const index of [6,7,8,9,10,12,15,18,19,22]) {
    assert.ok(C.jump(s,index));
    assert.equal(s.course,null,'seek '+index);
  }
});

function airChallenge(id,move) {
  const s=fresh('kizaru',1),b=boss(s,id);
  s.sp=0;s.player.safe=s.fire=40;
  b.deck=[move];C.salvo(s,b);
  return {s,b,r:b.run};
}

test('SR-71의 광학 띠가 고정된 뒤 두 차례 피하면 9 SP, 호위기가 없어지면 사격도 없다',()=>{
  for (const lose of [false,true]) {
    const {s,r}=airChallenge('usa_blackbird','snapshots');
    C.advance(s,.8);
    assert.equal(s.enemies.filter(e=>e.interceptor && e.model==='f16').length,2);
    if (lose) for (const e of s.enemies) T.hit(s,e,e.hp*10);
    const goal=r.target.x;
    s.player.x=77;
    C.advance(s,.29);
    assert.equal(r.target.x,goal);
    C.advance(s,.81);
    assert.equal(r.photos,1);
    assert.equal(r.dodged,1);
    assert.equal(!!s.bullets.length,!lose);
    s.player.x=330;
    C.advance(s,.72);
    assert.equal(r.dodged,2);
    assert.equal(s.sp,9);
    assert.equal(!!s.bullets.length,!lose);
    C.advance(s,.46);
    assert.equal(s.sp,9);
  }
  const {s,r}=airChallenge('usa_blackbird','rage');
  C.advance(s,3);
  assert.equal(r.photos,3);
  assert.equal(s.sp,0);
});

test('SR-71의 호위기는 화면 위까지 따라가도 기수 쪽으로 발사하고 가장 짧은 방향으로 선회한다',()=>{
  for(const y of [32,270,589]) for(const move of C.program(D.BOSSES.usa_blackbird)) {
    const {s,b}=airChallenge('usa_blackbird',move);
    s.player.y=y;
    let fired=0;
    const headings=new Map(),angle=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
    for(let i=0;i<480 && b.run;i++) {
      C.advance(s,1/120);
      for (const e of s.enemies.filter(e=>e.interceptor)) {
        assert.ok(angle((headings.get(e)??0)-e.heading)<=.071,move);
        headings.set(e,e.heading);
        if (e.age!==e.muzzle?.at) continue;
        fired++;
        // Wing missiles may leave at an outward angle; gun bursts may not fire aft.
        assert.ok(angle(e.muzzle.angle-Math.PI/2-e.heading)<=.521,move+' / '+y);
      }
    }
    assert.ok(fired>=8,move);
  }
});

test('SR-71 격추 시 호위기는 사격을 끝내고 양옆으로 이탈한 뒤 다음 구간으로 이어진다',()=>{
  const {s,b}=airChallenge('usa_blackbird','snapshots');
  C.advance(s,1.32);
  const planes=s.enemies.slice();
  assert.equal(planes.length,2);
  const x=planes.map(e=>e.x);
  for(let i=0;i<2;i++) T.hit(s,b.parts[3],b.parts[3].max);
  assert.ok(b.dead);
  C.advance(s,.54);
  assert.equal(s.phase,'down');
  assert.deepEqual(T.live(s),[]);
  assert.ok(planes.every((e,i)=>e.side*(e.x-x[i])>20 && !e.dead));
  assert.equal(s.bullets.length,0);
  C.advance(s,.69);
  assert.ok(!s.enemies.length && !s.bullets.length);
});

test('F-117의 탐조등은 소실·방치 중 발동하지 않고 적중 시 발사 전 폭탄만 두 발까지 끊는다',()=>{
  for(const move of Object.keys(D.FLIGHT_PLANS.usa_nighthawk)) {
    const {s,r}=airChallenge('usa_nighthawk',move);
    C.advance(s,3.55);
    assert.equal(r.reward,0,move);
    assert.equal(s.sp,0);
  }
  for (const hidden of [false,true]) {
    const {s,b,r}=airChallenge('usa_nighthawk','paveway');
    const [first,second,last]=s.hazards;
    C.advance(s,1.38);
    assert.ok(first.launched && !second.launched && !last.launched);
    for(let i=0;i<30;i++){
      s.player.x=b.x;
      if (hidden) s.lightLock={x:b.x,y:s.player.y};
      C.advance(s,1/60);
    }
    assert.equal(s.sp,hidden?0:12);
    assert.equal(s.hazards.length,hidden?3:1);
    assert.ok(s.hazards[0]===first && first.travel>0);
    assert.equal(r.lock===1,!hidden);
    C.advance(s,.4);
    assert.ok(first.fired && s.bullets.length);
  }
  const {s,b}=airChallenge('usa_nighthawk','rage');
  for(let i=0;i<63;i++) {s.player.x=b.x;C.advance(s,1/60);}
  assert.equal(s.hazards.length,4);
  assert.equal(s.sp,12);
});

test('미국 추가 기동은 화면 안에서 끝나며 무장 파괴 후에도 탄도와 부품 좌표가 유효하다',()=>{
  for (const [id,chart] of Object.entries(D.FLIGHT_PLANS)) {
    for(const move of Object.keys(chart)) for(const damaged of [false,true]) {
      const s=fresh('kizaru',1),b=boss(s,id),label=id+' / '+move;
      s.fire=s.player.safe=45;b.exposed=b.ragedExposed=damaged;b.nextRage=Infinity;
      if (damaged) for (const p of b.parts) if (p.index!==3) T.hit(s,p,1e9);
      b.deck=[move];C.salvo(s,b);b.timer=55;
      let armed=false;
      for (let i=0;i<120;i++) {
        C.advance(s,1/30);
        assert.ok(b.x>0 && b.x<D.WIDTH && b.y>0 && b.y<D.HEIGHT,label);
        for (const o of [...s.hazards,...s.bullets,...s.enemies]) {
          assert.ok([o.x??o.x0,o.y??o.y0,o.heading??0,o.bank??0].every(Number.isFinite),label);
          if (o.launched || o.fired || o.vx!=null) armed=true;
          if (!o.launched) assert.ok(!o.mount?.dead && !o.source?.dead,label);
        }
        assert.ok(b.queue.every(q=>!q.part?.dead),label);
      }
      assert.ok(armed,label);
    }
  }
});

// Review seeks and live transitions go through the same event constructor.
function crossing(branch,sortie=0,review=false,pace=1,rain=false) {
  const s=C.start(P.load({selectedStage:1,sortie,rain}),{review:true,encounter:branch,part:7,pace});
  if (!review) {s.review=false;s.splits=[];}
  return s;
}

test('연속 캠페인은 병과별 퇴장 없이 17기와 비행 다섯 구간, 마지막 정산 한 번으로 구성된다',()=>{
  const s=crossing(0,0,true);
  const route=C.reviewRoute(s.map);
  assert.equal(C.stops(s),32);
  assert.deepEqual(route.map(t=>t.flight?.id||t.id).filter(Boolean),[
    'usa_apache','usa_abrams','inlet','link_maya','usa_sub','link_j20','usa_ford','pursuit','link_foxhound','usa_raptor_mid','link_hornet',
    'usa_blackbird','usa_nighthawk','usa_raider','lights','usa_fury','orbit','usa_x37b','reentry','link_rafale','trident','usa_f47','usa_af1'
  ]);
  for (const k of [4,11,20,23]) {
    for(const at of [k,k+1,k-1,k]) {
      assert.ok(C.jump(s,at));
      assert.equal(C.section(s),at);
      assert.equal(s.passage?.id,route[at].flight?.id);
      assert.ok(!s.mission && !s.settlements && !s.wreck && !s.victory);
    }
    const f=s.passage;
    finishFlight(s);
    assert.equal(C.section(s),k+1);
    assert.equal(s.chart,f.id==='orbit'?'usa_terminator':f.next.chart);
    assert.ok(!s.mission && s.phase==='wave' && !s.passage);
  }
  assert.ok(s.space && !s.aloft);
  for(let t=0;t<800 && s.space;t++) C.advance(s,.1);
  assert.ok(s.midDefeated && s.aloft && s.clock>=s.sector.midAt);
  assert.equal(s.location,'Atlantic Sunrise');
});

test('세로·가로 화면의 비행 시연은 여섯 경로를 재현하고 직접 조종·일시정지·다시 보기를 지원한다',ctx=>{
  const width=D.WIDTH,height=D.HEIGHT;
  ctx.after(()=>{D.WIDTH=width;D.HEIGHT=height;});
  for (const [w,h] of [[420,740],[420,940],[1480,740]]) {
    D.WIDTH=w;D.HEIGHT=h;
    for (let i=0;i<4;i++) {
      const variants=new Set();
      for (let n=0;n<6;n++) {
        const speed=D.REVIEW_SPEEDS[n%4],s=crossing(i,n,true,speed);
        const f=s.passage;
        variants.add(f.variant);
        C.advance(s,(f.seconds-.06)/speed);
        assert.equal(f.count,f.goal,f.id+' '+n+' '+w);
        assert.ok(f.done>0 && !s.traces.length && !s.sp && !s.elapsed && !s.settlements);
        const at=C.section(s);
        C.jump(s,at);
        assert.equal(s.passage.variant,f.variant);
        assert.ok(!s.passage.manual && !s.passage.count && !s.passage.age);
        T.move(s,11,-9);
        assert.ok(s.passage.manual);
        const {x,y}=s.player;
        s.mode='paused';
        C.advance(s,12);
        T.move(s,33,1);
        assert.deepEqual([s.player.x,s.player.y,s.passage.age],[x,y,0]);
      }
      assert.equal(variants.size,6);
    }
  }
});

test('해안의 기뢰선을 긴 드래그로 뛰어넘어도 통과 순간의 간격을 적용하고 SP를 한 번만 준다',()=>{
  const F=IronGame.Passage;
  for(const [sp,slots,won] of [[0,3,10],[148,3,2],[15,2,7],[0,0,0]]) {
    const s=crossing(0), f=s.passage, p=s.player;
    s.sp=sp;s.power=9;p.safe=0;
    const lives=s.lives;
    for(const [i,n] of f.gates.entries()) {
      const y=D.HEIGHT*.8, x=i<slots?n.u*D.WIDTH:12;
      T.move(s,x-p.x,y-p.y);
      C.advance(s,n.at+1.22-f.age);
      const point=F.gate(f,n);
      assert.ok(point.y<y && point.y>130);
      T.move(s,0,92-p.y);
      C.advance(s,1/120);
      assert.equal(n.ok,i<slots);
    }
    T.damagePlayer(s);
    assert.equal(s.lives,lives);
    assert.ok([0,1,2,3].every(i=>!A.use(s,i)));
    C.advance(s,8-f.age);
    assert.deepEqual(s.traces,[{id:'inlet',score:slots,goal:3,reward:won}]);
    assert.equal(s.sp,sp+won);
    finishFlight(s);
    assert.equal(s.traces.length,1);
    assert.ok(s.sp===sp+won && s.power===9 && s.lives===lives && s.player.safe>0);
    assert.equal(s.splits.length,1);
  }
});

test('전투기 뒤의 두 엔진에서 넓어지는 항적을 실제로 따라간 시간만 누적한다',()=>{
  const s=crossing(1,3),f=s.passage,F=IronGame.Passage;
  s.player.y=28;
  C.advance(s,2);
  const craft=F.wake(f,0),narrow=F.wake(f,craft.rear+4);
  assert.ok(narrow.r<F.wake(f,D.HEIGHT*.77).r*.3);
  s.player.x=narrow.x+34;s.player.y=craft.rear+4;
  C.advance(s,.033);
  assert.ok(!f.onLine && !f.charge);
  s.player.y=D.HEIGHT*.77;
  const track=seconds=>{
    for(let i=0;i<seconds*60;i++) {
      s.player.x=F.wake(f,s.player.y).x;
      C.advance(s,1/60);
    }
  };
  track(1.3);assert.equal(f.count,1);
  const before=f.charge;
  s.player.y=28;
  C.advance(s,1);
  assert.equal(f.charge,before);
  s.player.y=D.HEIGHT*.77;
  track(1.87);assert.equal(f.count,3);
  finishFlight(s);
  assert.equal(s.sp,10);
  assert.ok(s.phase==='wave' && !s.night);
});

test('미국 전 경로에서 랩터는 황혼, SR-71과 F-117은 야간, 나이트호크는 강 하구에서 교전한다',()=>{
  for(let sortie=0;sortie<12;sortie++) for (const rain of [false,true]) {
    const s=crossing(2,sortie,true,1,rain),F=IronGame.Passage;
    C.jump(s,stop(s,2,1));
    assert.ok(s.night>0 && s.night<1 && !s.estuary);
    const times=[F.localTime(s)];
    for(const part of [4,5,3,7]) {
      C.jump(s,stop(s,2,part));
      assert.equal(s.night,1);
      assert.equal(s.weather,rain?'Rain':'Night');
      times.push(F.localTime(s));
      if(part===4) assert.equal(s.estuary,0);
      else {assert.equal(s.estuary,1);assert.equal(s.location,'Jacksonville');}
    }
    assert.deepEqual([...times].sort(),times);
    finishFlight(s);
    assert.ok(!s.estuary && s.chart==='usa_cape' && s.night===1);
    assert.equal(F.localTime(s),'23:48');
    C.jump(s,stop(s,3,1));
    assert.equal(F.localTime(s),'00:05');
    C.jump(s,stop(s,3,7));
    finishFlight(s);
    assert.equal(F.localTime(s),'05:00');
    clearOrbit(s);
    assert.equal(F.localTime(s),'06:04');
    assert.ok(s.aloft && !s.night && s.weather==='Dawn');
  }
});

test('서치라이트의 빛줄기와 바닥 원을 구분하고 세 번 모두 들켜도 진행한다',()=>{
  const s=crossing(2), f=s.passage, F=IronGame.Passage;
  const n=f.spots[0];
  C.advance(s,n.at+.12);
  for(let i=0;i<17;i++) {
    const a=F.spot(f,n);
    s.player.x=a.ox;s.player.y=a.oy;
    C.advance(s,1/120);
  }
  assert.ok(!n.lit);
  for (const lamp of f.spots) {
    C.advance(s,lamp.at+.58-f.age);
    const {x,y}=F.spot(f,lamp);
    Object.assign(s.player,{x,y});
    C.advance(s,.14);
    assert.equal(lamp.ok,false);
  }
  finishFlight(s);
  assert.ok(!s.sp && !s.misses && s.lives===3 && s.phase==='wave' && s.chart==='usa_cape');
});

test('스타쉽은 탑승 보조, 점화, 수평 조종, 단 분리, 위성 동기화, 사출과 복귀를 한 번씩 처리한다',ctx=>{
  const events=[];
  ctx.mock.method(IronGame.Audio,'signature',k=>events.push(k));
  const F=IronGame.Passage,s=crossing(3,0), f=s.passage, p=s.player;
  s.power=8;s.sp=60;
  T.move(s,-800,0);
  C.advance(s,3.66);
  assert.ok(f.join && !f.boarded && p.x===D.WIDTH*.5);
  T.move(s,70,100);assert.equal(p.x,D.WIDTH*.5);
  C.advance(s,2.02);
  const y=p.y;T.move(s,22,44);assert.equal(p.y,y);assert.ok(p.x>D.WIDTH*.5);
  assert.ok([0,1,2,3].every(i=>!A.use(s,i)));
  s.mode='paused';const time=f.age;
  C.advance(s,15);assert.equal(f.age,time);
  s.mode='playing';T.move(s,1000,50);C.advance(s,9.8-f.age);
  assert.ok(f.staging && !f.exit);
  const anchor={...f.staging};
  C.advance(s,10.56-f.age);T.move(s,-1000,100);C.advance(s,12.4-f.age);
  assert.deepEqual(f.staging,anchor);
  assert.ok(f.rocks.every(n=>n.resolved && !n.hit));
  for (let i=0;i<180;i++) {
    T.move(s,F.satellite(f).x-p.x,0);
    C.advance(s,1/60);
  }
  assert.equal(f.count,4);assert.ok(f.linked && !f.done);
  C.advance(s,17.5-f.age);
  assert.ok(f.exit && f.done && p.y<D.HEIGHT*.7);
  assert.deepEqual(s.traces,[{id:'orbit',score:4,goal:4,reward:18}]);
  finishFlight(s);
  assert.ok(s.sp===78 && s.power===8 && !s.victory && !s.settlements);
  assert.ok(!events.includes('reentry') && s.space && !s.splits.length);
  clearOrbit(s);
  assert.ok(s.aloft && s.waveSeed==='usa_f47' && s.phase==='wave' && !s.splits.length);
  assert.equal(events.filter(k=>k==='countdown').length,3);
  for(const id of ['liftReady','clamp','ignition','stageSep','hatchOpen','reentry','echoFound'])
    assert.equal(events.filter(k=>k===id).length,1,id);
});

test('고속 조종 중 선체를 가로지른 잔해만 충격을 주고 위성 실패 시에도 재진입한다',()=>{
  for(const sweep of [false,true]) {
    const s=crossing(3,0),f=s.passage,F=IronGame.Passage;
    const z=F.ship(s);s.player.x=z.port.x;s.player.y=z.port.y;
    C.advance(s,1.41);assert.ok(f.boarded);
    C.advance(s,4.94);
    T.move(s,-800,0);
    C.advance(s,f.rocks[0].at-f.age);
    assert.ok(!f.rocks[0].resolved);
    if (sweep) T.move(s,900,0);
    C.advance(s,1/120);
    assert.equal(!!f.rocks[0].hit,sweep);
    if(sweep) assert.ok(f.shake>0);
    finishFlight(s);
    assert.ok(!f.linked && f.done && !s.misses && s.space && !s.aloft && s.phase==='wave');
    assert.ok(s.sp>0 && s.sp<18);
    clearOrbit(s);
  }
});

test('미국 연속 비행의 기록은 이전 코스와 분리하고 예전 저장값을 덮지 않는다',()=>{
  const key='USA/kizaru/STANDARD';
  const save=P.load({selectedStage:1,selectedSuit:'kizaru',clearTimes:{[key]:407,[key+'/orbit']:514,[key+'/orbit2']:541},
    sectorBests:{[key]:{0:8840}},credits:153,records:{kizaru:{wins:7}}});
  assert.equal(P.best(save),0);
  const s=C.start(save);
  s.victory=true;s.elapsed=512;s.splits.push({cs:10023,recorded:false});
  P.bank(s,save);
  assert.equal(P.best(save),512);
  assert.equal(save.clearTimes[key],407);assert.equal(save.clearTimes[key+'/orbit'],514);
  assert.equal(save.clearTimes[key+'/orbit2'],541);assert.equal(save.clearTimes[key+'/triad1'],512);
  assert.equal(save.sectorBests[key][0],8840);
  assert.equal(s.splits[0].delta,null);
  assert.equal(save.records.kizaru.wins,8);
  assert.equal(save.credits,153);
});

test('저궤도는 독립된 편대 시계를 쓰고 두 통신위성 사이의 광선만 피격시킨다',()=>{
  const s=crossing(3);
  finishFlight(s);
  const next=s.next,old=s.space.next;
  s.fire=60;s.player.safe=30;
  C.advance(s,1.18);
  const h=s.hazards.find(q=>q.a);
  assert.ok(h && h.warn>0 && !h.fired);
  const center=()=>{
    s.player.x=(h.x0+h.x1)/2;s.player.y=(h.y0+h.y1)/2;s.player.safe=0;
  };
  center();C.advance(s,.05);
  assert.ok(!s.hitStop);
  s.player.safe=2;C.advance(s,.64);
  assert.ok(h.fired);
  assert.deepEqual([h.x0,h.y0],Object.values(C.unitMuzzle(h.a)));
  assert.deepEqual([h.x1,h.y1],Object.values(C.unitMuzzle(h.b)));
  assert.ok(s.bullets.length>0);
  s.bullets=[];
  center();C.advance(s,1/120);
  assert.ok(s.hitStop && s.misses===1);
  assert.equal(s.next,next);
  assert.equal(s.space.next,old);
});

test('P10에서도 통신위성·엘리트라·시그너스·큐브샛은 실사격과 사출 기회를 갖는다',ctx=>{
  baseDamage(ctx);
  const s=crossing(3,0,true);
  finishFlight(s);
  s.review=false;s.player.safe=90;s.power=10;
  const seen=new Set(),active=new Set();
  let linked=false;
  for (let i=0;i<27*60;i++) {
    C.advance(s,1/60);
    for (const e of s.enemies) {
      seen.add(e.orbital);
      if(e.round) active.add(e.orbital);
      assert.ok(Number.isFinite(e.x+e.y+e.bank));
    }
    linked ||= s.hazards.some(h=>h.a && h.fired);
  }
  assert.deepEqual([...seen],['transport','elytra','cygnus','cube']);
  assert.deepEqual(active,seen);
  assert.ok(linked && s.kills>0 && s.phase==='approach',JSON.stringify([linked,s.kills,s.phase,s.space.age]));
  assert.ok(!s.enemies.length && !s.hazards.length && !s.bullets.length);
});

test('통신위성 격추 시 연결만 끊기고 기발사 탄과 누적 P·SP는 남는다',()=>{
  const s=crossing(3);finishFlight(s);
  s.fire=30;s.player.safe=30;s.power=8;s.sp=37;
  C.advance(s,2.05);
  const h=s.hazards.find(q=>q.a),bullet=s.bullets[0];
  const state=[s.space.age,h.x0,bullet.x];
  s.mode='paused';C.advance(s,2);
  assert.deepEqual([s.space.age,h.x0,bullet.x],state);
  s.mode='playing';
  T.hit(s,h.a,1e9);
  assert.ok(!s.hazards.includes(h) && s.bullets.includes(bullet));
  assert.deepEqual([s.power,s.sp],[8,37]);
  C.advance(s,.21);
  assert.ok(!s.hazards.includes(h) && !h.b.dead);
});

test('X-37B는 선회 중 각 무장의 현재 좌표에서 발사하고 파손된 장비의 예약만 취소한다',()=>{
  const s=C.start(P.load({selectedStage:1}),{review:true,encounter:3,part:9,pace:1});
  C.advance(s,3.61);
  const b=s.boss,[left,right,bay]=b.parts;
  b.deck=['gate'];b.timer=0;
  C.advance(s,.98);
  const beams=s.hazards.filter(h=>h.mount);
  assert.equal(beams.length,2);
  for(const h of beams) {
    assert.ok(h.fired && h.mount.ports.length===1);
    assert.ok(T.distance({x:h.x0,y:h.y0},h.mount.ports[0])<1e-7);
  }
  assert.ok(b.bank && !bay.dead);
  T.hit(s,left,1e9);
  assert.deepEqual(s.hazards.map(h=>h.mount),[right]);
  const prev=s.bullets.length;
  b.deck=['seed'];C.salvo(s,b);
  assert.ok(b.queue.some(q=>q.part===bay));
  T.hit(s,bay,1e9);
  assert.ok(!b.queue.some(q=>q.part===bay || q.part===left));
  assert.ok(b.queue.some(q=>q.part===right) && s.bullets.length===prev);
  C.advance(s,1.32);
  assert.ok(!s.enemies.length);
});

test('X-37B 직행과 일반 출격 모두 귀환은 격추 후 한 번만 시작하며 도중에는 기술을 쓸 수 없다',()=>{
  for(const review of [false,true]) {
    const s=crossing(3,1,true);
    if (review) C.jump(s,stop(s,3,9));
    else {finishFlight(s);s.review=false;s.fire=s.player.safe=90;C.advance(s,27);}
    s.sp=75;
    C.advance(s,3.64);
    assert.equal(s.boss.def.id,'usa_x37b');
    const b=s.boss,expected=s.space.next.chart,idx=s.next;
    assert.equal(s.phase,'boss');
    for(let n=0;n<2;n++) T.hit(s,b.parts[3],1e9);
    C.advance(s,1.46);
    assert.ok(s.falling && s.space);
    C.advance(s,.08);
    assert.equal(s.phase,'reentry');
    assert.ok(!A.use(s,0) && !s.shots.length && !s.hazards.length);
    assert.ok(s.passage.wreck);finishFlight(s);
    assert.ok(!s.space && s.aloft && !s.passage && s.midDefeated);
    assert.equal(s.chart,expected);assert.equal(s.waveSeed,'usa_f47');
    assert.ok(!s.settlements && s.next>=idx && s.clock<s.sector.midAt+.2);
    if(!review) assert.ok(s.sp>=85);
  }
});

test('재진입은 여섯 경로에서 잔해 네 무리를 피해 귀환하고 시연 재생과 일시정지를 지원한다',ctx=>{
  const width=D.WIDTH,height=D.HEIGHT;
  ctx.after(()=>{D.WIDTH=width;D.HEIGHT=height;});
  const routes=new Set();
  for(const [w,h] of [[420,740],[420,940],[1480,740]]) {
    D.WIDTH=w;D.HEIGHT=h;
    for(let i=0;i<6;i++) {
      const s=crossing(3,i,true);
      C.jump(s,stop(s,3,10));
      const f=s.passage;
      routes.add(f.bands.map(b=>b.gap).join());
      assert.equal(f.id,'reentry');assert.equal(C.section(s),stop(s,3,10));
      C.advance(s,2);
      s.mode='paused';const before=f.age;C.advance(s,4);assert.equal(f.age,before);
      s.mode='playing';finishFlight(s);
      assert.equal(f.count,4);
      assert.equal(C.section(s),stop(s,3,2));assert.ok(s.aloft && !s.space);
      assert.ok(!s.sp && !s.traces.length);
      C.jump(s,stop(s,3,10));assert.deepEqual(s.passage.bands.map(b=>b.gap),f.bands.map(b=>b.gap));
    }
  }
  assert.equal(routes.size,6);
});

test('재진입 고속 드래그 교차와 장식 불꽃을 구분하고 충돌은 무리당 한 번만 정산한다',()=>{
  for (const [hits,sp] of [[0,0],[1,0],[4,53],[0,148]]) {
    const s=crossing(3,2,true);
    C.jump(s,stop(s,3,10));s.review=false;s.sp=sp;
    const f=s.passage,start=s.lives;
    for(const [i,b] of f.bands.entries()) {
      T.move(s,D.WIDTH*b.gap-s.player.x,120);
      const n=b.gap<.5?b.pieces.at(-2):b.pieces[1];
      C.advance(s,n.at-f.age);
      if (i<hits) T.move(s,b.gap<.5?D.WIDTH:-D.WIDTH,0);
      C.advance(s,.44);
      assert.equal(!!b.hit,i<hits);
    }
    C.advance(s,.7);
    assert.ok(f.manual && f.done && s.passage);
    finishFlight(s);
    assert.equal(s.lives,start);assert.equal(s.misses,0);
    const reward=Math.min(150-sp,4*(4-hits));
    assert.equal(s.sp,sp+reward);
    assert.deepEqual(s.traces,[{id:'reentry',score:4-hits,goal:4,reward}]);
  }
});

test('랜턴은 교체 가능한 직책이다. 다섯 전투 프로필로 같은 구조 기록과 무장 유지 이탈을 재현한다',()=>{
  const {Crisis}=IronGame;
  assert.deepEqual(D.CAMPAIGN_PILOTS,['kizaru']);
  for(const id of Object.keys(D.SUITS)) {
    const s=fresh(id,1);
    assert.equal(s.suit.id,id);
    s.player.safe=30;s.fire=30;
    C.advance(s,.25);
    assert.equal(s.story.call,'LANTERN');
    assert.ok(s.story.text.includes('두 번째는 내가 봤어'));
    for(const [name,record] of Object.entries(Crisis.witnesses)) {
      const b=boss(s,name);
      const hp=b.parts.map(p=>p.hp);
      for(let n=0;n<400 && !b.dead;n++) {
        const l=s.story.link;
        if(l) {s.player.x=l.x;s.player.y=l.y;}
        C.advance(s,1/120);
      }
      assert.ok(b.disengaged,id+name);
      assert.deepEqual(b.parts.map(p=>p.hp),hp);
      assert.equal(s.kills,0);
      assert.ok(s.story.secured.includes(record.key));
      C.advance(s,.05);
      assert.equal(s.phase,'down');
      C.advance(s,1.55);
      const guard=boss(s,record.target);guard.elapsed=2.21;
      Crisis.tick(s,.51);
      const c=s.story.cover;
      assert.equal(c.who.key,record.key);
      const shot={x:c.x,y:c.y},far={x:c.x,y:c.y+90};
      s.bullets=[shot,far];Crisis.screen(s);
      assert.ok(shot.spent && !far.spent);
      s.bullets=[];s.boss=null;s.phase='wave';Crisis.tick(s,.01);
      assert.equal(s.story.cover,null);
    }
    assert.equal(s.story.screened,3);
    assert.equal(Crisis.ending(s.story)[0],'공동 정전');
    assert.equal(Crisis.ending(fresh(id,1).story)[0],'공격 보류');
  }
});

test('교신을 놓치면 강행 돌파해야 하며 부분 기록과 검수 장면 이동도 분리된다',()=>{
  const {Crisis}=IronGame,s=fresh('gojo',1),b=boss(s,'link_maya');
  s.player.x=D.WIDTH-15;s.player.y=30;
  for(let n=0;n<140;n++) {b.elapsed+=.1;Crisis.tick(s,.1);}
  assert.ok(s.story.link.done && !b.dead && !s.story.secured.length);
  boss(s,'usa_sub').elapsed=4;Crisis.tick(s,.1);
  assert.equal(s.story.cover,null);
  s.story.secured.push('lin');
  assert.equal(Crisis.ending(s.story)[0],'구조 항로 확보');
  const demo=C.start(P.load({selectedStage:1}),{review:true});
  demo.story.secured.push('ito');C.jump(demo,2);
  assert.deepEqual(demo.story.secured,[]);
});

test('합체는 접힘, 동체 체결, 좌우 축 고정, 외장 폐쇄 순이며 시계만으로 복구된다',()=>{
  require('../js/trident.js');
  const rig=IronGame.Trident.mechanism;
  assert.deepEqual(rig(1).fold,[0,0,0]);
  assert.deepEqual(rig(5.3).fold,[1,1,1]);
  const frozen=rig(9.65);
  for(let i=0;i<=1540;i++){
    const a=rig(i/100), b=rig((i+1)/100);
    assert.ok(a.gap>=0 && a.gap>=b.gap);
    if(a.spread>0) assert.equal(a.gap,0);
    if(a.latch>0) assert.equal(a.spread,1);
    if(a.cover>0) assert.equal(a.latch,1);
    if(a.seal>0) assert.equal(a.slide,0);
    assert.ok(Math.hypot(a.axisX-b.axisX,a.axisY-b.axisY)<9);
  }
  assert.deepEqual(rig(9.65),frozen);
  assert.equal(rig(11.79).seal,1);
  assert.equal(rig(11.79).axisX,180);
});

test('트라이던트의 세 비행체는 15.4초 조립 후 같은 위치에서 교전을 시작한다',()=>{
  const save=P.load({selectedSuit:'kizaru',selectedStage:1});
  const s=C.start(save,{review:true,pace:1,encounter:3,part:12});
  assert.equal(s.phase,'approach');
  assert.equal(s.waveSeed,'trident');
  assert.equal(s.arrival.duration,15.4);
  const index=C.section(s);
  assert.equal(C.reviewRoute(s.map)[index-1].id,'link_rafale');
  assert.equal(C.reviewRoute(s.map)[index+1].id,'usa_f47');
  for(let n=0;n<461;n++) {
    C.advance(s,1/30);
    assert.ok(!s.boss && !s.shots.length && !s.bullets.length && !s.hazards.length);
  }
  C.advance(s,.042);
  const b=s.boss,geo=IronGame.Operations.geometry(b.def);
  assert.equal(b.def.id,'trident');
  assert.ok(Math.abs(b.x-D.WIDTH*.5)<1 && Math.abs(b.y-geo.top)<1);
  assert.equal(b.width,geo.width);
  assert.deepEqual(C.program(b.def),['pincers','refract','vector','ladder','eddy','salute','rage']);
  C.advance(s,1.14);
  assert.ok(s.bullets.length && s.bullets.every(o=>Number.isFinite(o.x+o.y)));
});

test('트라이던트의 여섯 기동은 살아 있는 장비에서 발사되고 한쪽 파괴 시 그쪽 협공만 멈춘다',()=>{
  const run=(move,lose=false)=>{
    const s=fresh('kizaru',1), b=boss(s,'trident');
    s.fire=9;s.player.safe=10;
    b.deck=[move];
    b.timer=0;
    if (lose) b.parts[0].dead=true;
    C.advance(s,.98);
    assert.equal(b.attack,move);
    assert.ok(s.bullets.length+s.hazards.length);
    return s.bullets;
  };
  for(const move of C.patterns(D.BOSSES.trident)) run(move);
  const intact=run('pincers'),half=run('pincers',true);
  assert.equal(half.length*2,intact.length);
});

test('구간 저장은 난이도와 시연을 분리하고 예비기 0, 증거, 시간, SP와 격추 누적을 정확하게 복원한다',()=>{
  const save=P.load({selectedSuit:'kizaru',selectedStage:1,sortie:4});
  const s=C.start(save);
  P.record(s,save);
  assert.equal(P.history(save).active,0);
  assert.equal(C.start(save,{resume:2}).encounter,0);
  s.boundary=2;s.kills=42;s.elapsed=52.44;s.lives=0;s.sp=88;s.power=7;
  s.defeated.push('usa_abrams');
  s.story.log.push(['YUN','My recorder is aboard Haedal. Find us.']);
  s.splits.push({end:5244,misses:3,hits:3,cs:5244});
  s.traces.push({id:'inlet',score:3,goal:3,reward:10});
  P.bank(s,save);
  assert.equal(P.record(s,save),true);
  assert.equal(P.record(s,save),false);
  s.sp=0;s.story.log.push(['YN','later']);
  const raw=JSON.parse(JSON.stringify(save)),state=P.load(raw);
  const r=C.start(state,{resume:P.history(state).active});
  assert.deepEqual([r.encounter,r.sp,r.power,r.lives,r.kills,r.elapsed,r.sortie],[1,88,7,0,42,52.44,4]);
  assert.deepEqual(r.story.log,[['YUN','기록기는 해달호에 있어. 우릴 찾아 줘.']]);
  assert.equal(r.traces[0].score,3);
  assert.equal(r.splits[0].recorded,true);
  r.kills++;
  P.bank(r,state);P.bank(r,state);
  assert.equal(state.records.kizaru.total,43);
  const before=JSON.stringify(state);
  const demo=C.start(state,{review:true,encounter:3,part:12});
  P.bank(demo,state);P.record(demo,state);
  assert.equal(JSON.stringify(state),before);
  state.difficulty='apocalypse';
  assert.ok(!P.history(state).points[1]);
  assert.equal(C.start(state,{resume:1}).encounter,0);
  state.difficulty='standard';
  P.history(state).points[1].sp=-20;
  assert.equal(P.history(state).active,0);
});

test('대기권 재진입 이후 이어하기는 추락을 다시 시작하지 않고 대서양 교신부터 시작한다',()=>{
  const save=P.load({selectedSuit:'kizaru',selectedStage:1});
  const s=C.start(save);
  s.boundary=5;s.splits=[1,2,3].map(n=>({end:n*1200,cs:1200}));
  s.elapsed=225;s.sp=95;s.power=9;
  s.story.secured=['ito','tower'];s.story.attempted=['ito','lin','tower'];
  s.story.relieved=['usa_sub'];
  for(const id of ['inlet','pursuit','lights','orbit','reentry'])s.traces.push({id,score:3,goal:4,reward:12});
  P.record(s,save);
  const r=C.start(save,{resume:4});
  assert.equal(r.clock,r.sector.midAt);
  assert.ok(r.aloft && !r.passage && !r.space && r.midDefeated);
  assert.equal(r.traces.length,5);
  assert.deepEqual(r.story.secured,s.story.secured);
  assert.deepEqual(r.story.relieved,s.story.relieved);
  r.player.safe=30;
  C.advance(r,r.sector.raids[0].at-r.clock+.02);
  assert.equal(r.waveSeed,'link_rafale');
  r.victory=true;P.record(r,save);
  assert.ok(P.history(save).complete && P.history(save).points[4]);
  assert.equal(P.history(save).active,0);
});

test('archived orders, witness replies and all three outcomes are readable in Korean',()=>{
  const {Crisis}=IronGame;
  for(const [id,[intro,line,reply,answer]] of Object.entries(Crisis.beats)){
    const mission=IronGame.Entrance.contact(id);
    assert.notEqual(mission,'레이더 포착');
    if(!['usa_f47','usa_af1'].includes(id))assert.match(mission,/[가-힣]/);
    assert.ok(intro && reply);
    assert.match(line,/[가-힣]/);
    assert.match(answer,/[가-힣]/);
  }
  for(const record of Object.values(Crisis.witnesses))for(const k of ['hint','reply','support'])
    assert.match(record[k],/[가-힣]/);
  for(let n=0;n<4;n++)for(const text of Crisis.ending({secured:Array(n)}))assert.match(text,/[가-힣]/);
  assert.equal(Crisis.restoreLine('We tracked no second missile.'),Crisis.witnesses.link_maya.reply);
  assert.equal(Crisis.restoreLine('확인 완료'), '확인 완료');
  assert.equal(Crisis.restoreLine('My beacon. My mistake. I give up command.'),'내가 켠 불빛이야. 내 오판이었어. 지휘권을 내려놓겠다.');
  assert.ok(!('speech' in P.load({speech:89})));
});
