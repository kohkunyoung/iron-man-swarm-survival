'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','fleet','atlas','progression','audio','director','radar','tactics','arsenal','roster','abilities','operations','onslaught','formations','orbital','flights','interceptors','trident-combat','k3','pursuit','dragon','combat','entrance','portable']) {
  require('../js/'+file+'.js');
}
const {Data:D,Progression:P,Tactics:T,Combat:C,Score,Director:R,Arsenal:G,Abilities:A}=IronGame;
// Freeze random criticals only for exact damage comparisons.
function baseDamage(t) {
  const chance=D.CRIT_CHANCE;
  t.after(()=>{ D.CRIT_CHANCE=chance; });
  D.CRIT_CHANCE=0;
}

function fresh(id='kizaru'){
  const s=C.start(P.load({}),{seed:32145});
  s.suit=D.SUITS[id];
  return s;
}
const roundIndex=id=>R.rounds.findIndex(r=>r.id===id);
function usaEncounter(branch,cutIns=true){
  const s=fresh();
  R.configure(s,roundIndex(['usa_abrams','usa_ford','usa_raider','usa_f47'][branch]));
  s.cutIns=cutIns;
  return s;
}
const get=(s,id,age=0)=>T.pickup(s,{id,age,x:123,y:222});
function target(s,x=210,y=200) {
  const t=C.spawn(s,'heavy',x,y);
  t.hp=100000;
  return t;
}
// Advance only the radar clock in fixed-position attack fixtures.
function acquire(s){
  const radar=IronGame.Radar;
  for(let i=0;i<3 && radar.contacts(s).some(t=>!radar.canHit(s,t));i++){
    if(s.nextScan>s.elapsed)s.elapsed=s.nextScan;
    assert.ok(radar.scan(s));
  }
}
function boss(s,id='kor_aegis') {
  s.waveSeed=id;
  s.hullHP=D.BOSSES[id].hp;
  const b=C.spawnBoss(s);
  b.age=1.2;
  C.locate(b);
  acquire(s);
  return b;
}
function bullet(s,dx,dy=0,vx=0,vy=0) {
  s.bullets.push({x:s.player.x+dx,y:s.player.y+dy,vx,vy,r:4});
}

function airChallenge(id,move) {
  const s=fresh('kizaru',1),b=boss(s,id);
  s.sp=0;s.player.safe=s.fire=40;
  b.deck=[move];C.salvo(s,b);
  return {s,b,r:b.run};
}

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
    assert.ok(s.shots.every(b=>b.vy<0 && b.kind==='star' && b.amount===61));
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

test('주포 예고 후 발사, 포드 사출대 및 B-21 교차 투하',()=>{
  const s=usaEncounter(0);
  const b=boss(s,s.waveSeed);
  b.deck=['cannon']; s.player.x=60;
  C.salvo(s,b);
  assert.equal(s.hazards[0].kind,'cannon');
  C.advance(s,.08);
  const turning=C.tankGun(b);
  assert.ok(b.barrel>b.aim && s.hazards[0].x0===turning.x && s.hazards[0].y0===turning.y);
  assert.ok(s.hazards[0].maxWarn>.54 && s.hazards[0].maxWarn<1.2);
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
  assert.ok(s.hazards[0].fired && s.bullets.length===1 && shot.skin==='dart');
  const sea=usaEncounter(1);
  const carrier=boss(sea,sea.waveSeed);
  carrier.deck=['ramSalvo','broadside'];
  T.hit(sea,carrier.parts[0],1e6);
  C.salvo(sea,carrier);
  assert.ok(sea.enemies.some(e=>['hornet','f35c'].includes(e.model) && e.x===carrier.parts[2].ports[0].x && e.launched));
  T.hit(sea,carrier.parts[2],1e6);
  sea.enemies=[];
  C.salvo(sea,carrier);
  assert.ok(!sea.enemies.some(e=>e.launched));
  assert.ok(!sea.bullets.some(b=>b.x===carrier.parts[0].x));
  C.advance(sea,.75);
  assert.ok(carrier.parts[1].recoil && sea.bullets.length);
  assert.ok(sea.hazards.every(h=>h.source===carrier.parts[1]));
  const air=usaEncounter(2);
  const wing=boss(air,air.waveSeed);
  wing.deck=['pincer'];
  C.salvo(air,wing);
  assert.equal(air.hazards.length,4);
  assert.ok(air.hazards.every(h=>h.bayBomb && h.source===wing.parts[3]));
  C.advance(air,.24);
  for(const h of air.hazards)assert.equal(h.x0,h.source.ports[h.rail].x);
  C.advance(air,.8);
  assert.ok(air.hazards.some(h=>h.launched));
  assert.equal(air.bullets.length,0);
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

test('F-47 전용 호위기는 살아 있는 양 날개에서 기존 발키리 판정으로 출격한다',()=>{
  const s=usaEncounter(3), b=boss(s,'usa_f47');
  b.deck=['escort','escort'];
  C.salvo(s,b);
  const pair=s.enemies.filter(e=>e.escort47);
  assert.deepEqual(pair.map(e=>e.side),[-1,1]);
  assert.ok(pair.every(e=>e.model==='valkyrie' && e.launched && e.r===14 && e.initialHP===78*s.difficulty.hp && e.hp===940*s.difficulty.hp));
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
    if(i===64){acquire(s);T.hit(s,b.parts[3],b.parts[3].max*.7);}
    const {x,y}=b;
    C.advance(s,.1);
    drones ||= s.enemies.some(e=>e.launched && e.model==='valkyrie');
    barrage ||= b.phase===3 && s.bullets.length>=9;
    assert.ok(Math.abs(b.x-x)<10 && Math.abs(b.y-y)<3 && b.y<D.HEIGHT*.4);
    assert.ok(s.hazards.every(h=>h.signature && (h.full || ['split','pulse','meteor'].includes(h.kind))));
  }
  assert.ok(drones && barrage && b.phase===3);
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

test('포드의 RAM은 예고 후 이탈하고 정지·궁극기·회피 규칙을 지킨다',()=>{
  const s=usaEncounter(1), b=boss(s,s.waveSeed);
  T.hit(s,b.parts[2],1e6);
  s.fire=s.player.safe=10;b.deck=['ramSalvo'];C.salvo(s,b);
  const h=s.hazards[0];
  assert.equal(s.hazards.length,3);
  assert.ok(s.hazards.every(h=>h.kind==='intercept' && !h.line));
  C.advance(s,h.warn-.04);assert.ok(!h.launched);
  s.mode='paused';const warn=h.warn;C.advance(s,1);assert.equal(h.warn,warn);
  s.mode='playing';C.advance(s,.08);assert.ok(h.launched);
  s.sp=150;assert.ok(A.use(s,3));assert.ok(s.hazards.includes(h));
  C.advance(s,.76);assert.ok(h.fired);
  assert.equal(s.lives,3);
});

test('B-21 원형 엄폐는 코어 바깥 테두리까지 포함하면 보너스를 준다',()=>{
  for (const offset of [0,1]) {
    const s=C.start(P.load({}),{practice:roundIndex('usa_raider'),seed:123});
    s.player.safe=60;
    const {x,y,r}=D.cover(s.arrival);
    const d=r-D.CORE+offset;
    T.move(s,x+.6*d-s.player.x,y+.8*d-s.player.y);
    C.advance(s,2.4);
    assert.equal(s.arrival.sheltered,!offset);
    assert.equal(s.score,offset?0:3000);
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

test('단발은 즉시 밝아지고 연속 피해는 원래 색으로 돌아오는 구간을 보존한다',()=>{
  const s=fresh(),e=target(s);
  assert.equal(T.hitAlpha(s,e),0);
  T.hit(s,e,1);
  const peak=T.hitAlpha(s,e);
  assert.ok(peak>0);
  s.reduced=true;
  assert.ok(T.hitAlpha(s,e)>0 && T.hitAlpha(s,e)<peak);
  s.reduced=false;
  s.elapsed=.11;
  T.hit(s,e,1);
  assert.ok(T.hitAlpha(s,e)>0 && T.hitAlpha(s,e)<peak);
  for(let i=18;i<34;i++){
    s.elapsed=i/100;
    T.hit(s,e,1);
    assert.equal(T.hitAlpha(s,e),0);
  }
  s.elapsed=.35;
  T.hit(s,e,1);
  assert.equal(T.hitAlpha(s,e),peak);
  s.elapsed=.71;
  e.cloak={};T.hit(s,e,1);e.cloak=null;
  T.hit(s,e,0);
  assert.equal(T.hitAlpha(s,e),0);
  assert.equal(e.hp,100000-19);
});

test('보스 피격 시 선체는 한 번 점멸하고 편대는 피격 기체만 표시한다',()=>{
  const s=fresh(),b=boss(s,'usa_apache');
  s.fire=100;
  T.hit(s,b.parts[0],1);
  C.advance(s,.075);
  assert.ok(b.parts[0].flash>0 && b.parts[0].flash<D.HIT_TIME);
  C.advance(s,.12);
  T.hit(s,b.parts[3],1);
  assert.equal(T.hitAlpha(s,b),0);
  C.advance(s,.18);
  T.hit(s,b.parts[1],1);
  assert.ok(T.hitAlpha(s,b)>0);
  const triad=C.start(P.load({}),{practice:roundIndex('trident'),seed:54});
  const [a,j,f]=triad.boss.parts;
  C.advance(triad,1.4);acquire(triad);
  T.hit(triad,j,1);
  assert.ok(T.hitAlpha(triad,j)>0);
  for(const p of [a,f,triad.boss])assert.equal(T.hitAlpha(triad,p),0);
  T.hit(triad,j,j.hp);
  assert.equal(T.hitAlpha(triad,j),0);
});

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

test('헬파이어는 양쪽에서 시차 발사하고 발사 전 파괴된 장착대의 탄만 취소한다',()=>{
  const s=usaEncounter(0),b=boss(s,'usa_apache');
  s.fire=s.player.safe=10;
  b.deck=['hellfire'];C.salvo(s,b);
  const [left,right]=s.hazards;
  assert.ok(left.kind==='hellfire' && right.kind==='hellfire' && left.bend<0 && right.bend>0);
  assert.ok(left.source===b.parts[0] && right.source===b.parts[1]);
  assert.ok(left.x1<s.player.x && right.x1>s.player.x);
  const lock=left.x1;
  T.move(s,110,0);C.advance(s,left.warn+.018);
  assert.ok(left.launched && !right.launched && left.x1===lock);
  assert.ok(left.x<left.x0+(left.x1-left.x0)*left.travel);
  T.hit(s,b.parts[0],1e7);T.hit(s,b.parts[1],1e7);C.advance(s,.45);
  assert.equal(s.hazards.length,1);assert.equal(s.hazards[0],left);
  C.advance(s,.5);
  assert.ok(left.fired && left.x===lock && left.y===left.y1);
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
    acquire(s);
    T.hit(s,e,1e5);
    const burst=s.effects.filter(f=>f.kind==='detonation').at(-1);
    assert.equal(burst.sea,sea);assert.ok(burst.duration>.5 && burst.size>45);
  }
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
    core.cloak={};T.strike(s,core,1e7);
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
  assert.deepEqual([...seen].sort(),['cross','rocket']);
  for(const k of ['usa_raptor','usa_f47','usa_raider','j3','w1','v15_13']) assert.ok(D.isStealth(k));
  assert.ok(!D.isStealth('a3'));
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
  assert.equal(next.hp,100000-1783);
      assert.ok(T.distance(c,next)<1e-5);
  }
  assert.ok(c.back && fleet.every(e=>e.hp===98217));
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
    assert.equal(core.hp,core.max-1827*6);
    assert.equal(b.parts.filter(p=>p!==core).reduce((sum,p)=>sum+p.max-p.hp,0),6*Math.round(1827*.52));
    A.update(s,.3);
    assert.ok(!s.mirror && T.distance(c,s.player)===0);
  }
});

test('야타의 거울 효과음은 실제 반사 위치와 마지막 타격, 복귀에 한 번씩 맞춰진다',ctx=>{
  const cues=[],old=IronGame.Audio.lightSound;
  ctx.after(()=>{ IronGame.Audio.lightSound=old; });
  IronGame.Audio.lightSound=(id,x)=>cues.push([id,x]);
  const s=fresh();boss(s,'usa_ford');
  s.sp=30;
  assert.ok(A.use(s,2));
  const c=s.mirror;
  for(let i=0;i<170 && s.mirror;i++)A.update(s,1/120);
  assert.equal(c.hits,6);
  assert.equal(c.trail.filter(p=>p.finisher).length,1);
  assert.equal(c.trail.filter(p=>p.turn).length,5);
  assert.deepEqual(cues,[
    ['mirror',c.origin.x/D.WIDTH],
    ...c.trail.slice(1).map(p=>[p.turn?'facet':p.finisher?'mirrorBreak':'reflect',p.x/D.WIDTH]),
    ['recall',c.trail.at(-1).x/D.WIDTH],['reform',c.origin.x/D.WIDTH]
  ]);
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
  assert.ok(c.back && !c.via && !c.target);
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
  acquire(s);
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

test('근접방어 무장 파손은 해당 현의 발사 대기탄만 취소하고 갑판 손실 후 증원은 외부에서 온다',()=>{
  const s=usaEncounter(1),b=boss(s,'usa_ford');
  s.fire=s.player.safe=10;b.deck=['seaSparrow','ciws'];C.salvo(s,b);
  const first=s.hazards[0],p=first.source;
  C.advance(s,first.warn+.03);
  T.hit(s,p,1e6);
  assert.ok(first.launched && s.hazards.includes(first));
  assert.equal(s.hazards.filter(h=>h.source===p).length,1);
  assert.equal(p.brokenAt,s.time);
  T.hit(s,b.parts[1-p.index],1e6);
  T.hit(s,b.parts[2],1e6);
  assert.deepEqual(s.hazards,[first]);
  C.salvo(s,b);
  assert.ok(s.enemies.length===2 && s.enemies.every(e=>e.y<0 && !e.rail));
  assert.equal(s.bullets.length,0);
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
  acquire(s);
  s.power=10;s.fire=0;C.advance(s,.2);
  assert.ok(s.ray?.port && s.ray.points[0].y>s.ray.port.y);
  s.fire=80;
  T.hit(s,c,1e8,null,{x:b.x-20,y:b.y});
  assert.equal(b.roll,-1);
  C.advance(s,.2);assert.ok(D.reversed(s) && s.falling===b);
  C.advance(s,1.4);assert.ok(!D.reversed(s) && s.phase==='wave' && !s.boss);
  assert.ok(s.player.y>D.HEIGHT*.7);
});

test('랩터 역습은 궁극기를 완주한 후 시작하고 반전 상태에서 손의 위치를 바꾼다',()=>{
  const s=usaEncounter(2), b=boss(s,'usa_raptor_mid');
  s.sp=150;s.fire=80;
  assert.ok(A.use(s,3));T.hit(s,b.parts[3],1e8);
  C.advance(s,2.9);
  assert.ok(s.ultimateShots===250 && !b.turnCut && !b.dead);
  C.advance(s,2.5);
  assert.ok(b.rear);
  assert.ok(!A.use(s,3));s.cooldown=0;assert.ok(A.use(s,3));
  C.advance(s,1.2);
  const pose=A.cinema(s);
  assert.ok(pose.flipped && pose.sheet==='sunburst' && pose.lights.every(o=>o.y>D.HEIGHT*.35));
  assert.ok(pose.lights[0].x>pose.lights[1].x);
  assert.ok(s.shots.some(o=>o.kind==='star' && o.vy<0));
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

test('포드의 해면 분무는 착탄 뒤에만 생기고 사라진다',()=>{
  const s=usaEncounter(1),b=boss(s,'usa_ford');
  s.fire=s.player.safe=10;b.deck=['ramSalvo'];C.salvo(s,b);b.timer=6;
  const h=s.hazards[0];C.advance(s,h.warn+h.flight-.04);
  assert.equal(s.vapor.length,0);
  C.advance(s,.09);assert.ok(s.vapor.some(v=>v.x===h.x1 && v.y===h.y1));
  C.advance(s,1.64);assert.equal(s.vapor.length,0);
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
  C.advance(s,.83);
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

test('에어포스 원 노출 단계별 지령은 기본 덱을 보존하고 광분과 함께 순환한다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1'),core=b.parts[3];
  const orders=['wingLock','thunderRun','lastDirective'];
  assert.equal(C.patterns(b.def).length,9);
  s.fire=s.player.safe=90;
  b.deck=['redline','salute'];
  for (const [i,hp] of [.71,.42,.19].entries()) {
    T.hit(s,core,core.hp-core.max*hp);
    assert.equal(b.wear,i+1);
    b.timer=0;C.advance(s,.04);
    assert.equal(b.attack,orders[i]);
    assert.deepEqual(b.deck,['redline','salute']);
    assert.ok(s.enemies.some(e=>e.guard) && !s.hazards.length);
    C.advance(s,b.timer-.08);
    assert.equal(s.hazards.length+b.queue.length,0);
  }
  const attacks=new Set();
  for(let i=0;i<360;i++){C.advance(s,.1);attacks.add(b.attack);}
  for(const name of ['rage','redline','salute',...orders]) assert.ok(attacks.has(name),name);
});

test('에어포스 원은 직접 사격하지 않고 모든 지령과 일반 패턴에서 실체가 있는 호위기를 호출한다',()=>{
  const def=D.BOSSES.usa_af1;
  for(const move of [...C.patterns(def),'rage','wingLock','thunderRun','lastDirective']){
    const s=usaEncounter(3),b=boss(s,def.id);
    b.deck=[move];s.fire=s.player.safe=20;C.salvo(s,b);b.timer=9;
    assert.ok(s.enemies.length && s.enemies.every(e=>e.guard && ['raptor','f16'].includes(e.model)));
    for(const e of s.enemies)e.dead=true;
    C.advance(s,3);
    assert.equal(s.bullets.length+s.hazards.length,0,move);
    assert.ok(!b.parts.some(p=>p.ports.some(o=>o.shot)));
  }
});

test('호위기의 조준선은 사격보다 먼저 보이고 격추해도 이미 발사된 미사일은 남는다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1');
  b.deck=['skyNet'];s.fire=s.player.safe=90;C.salvo(s,b);
  C.advance(s,1);
  const e=s.enemies.find(p=>p.snipe!=null);
  assert.ok(e && e.fire>0 && s.bullets.length===0);
  C.advance(s,e.fire+.02);
  const m=s.bullets[0];assert.ok(m && m.steer && e.muzzle);
  const y=m.y;
  acquire(s);
  T.hit(s,e,1e9);C.advance(s,.14);
  assert.ok(e.dead && s.bullets.includes(m) && m.y>y);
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

test('에이브람스의 포탑 상부 기관총는 장착점에서 조준하고 포구에서 발사한다',()=>{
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
    assert.ok(Math.abs(T.distance(tip,p)-(i?20:16))<1e-6);
    assert.ok(Math.abs(tip.x-shot.x+shot.vx/120)<1e-6 && Math.abs(tip.y-shot.y+shot.vy/120)<1e-6);
    assert.ok(Math.abs(Math.atan2(shot.vx,shot.vy)-tip.turn)<1e-6);
  }
  const fired=s.bullets[0];
  T.hit(s,left,1e8);C.advance(s,.051);
  assert.ok(s.bullets.includes(fired) && !b.queue.some(q=>q.part===left));
  assert.ok(C.flankMuzzle(b,right).length<20);
  C.advance(s,.75);
  assert.equal(s.bullets.length,7);
  assert.ok(right.turn>0);
  T.hit(s,right,1e8);s.bullets=[];b.deck=['flanks'];C.salvo(s,b);
  assert.equal(s.bullets.length,5);
  const tip=C.tankGun({...b,kick:0});
  for (const shot of s.bullets) assert.ok(T.distance(shot,tip)<1e-6);
});

test('헬파이어, 버지니아 어뢰와 포드 대공미사일는 실제 레일을 따라 이동하다 분리된다',()=>{
  for (const [branch,id,move] of [[0,'usa_apache','hellfire'],[1,'usa_sub','tubes'],[1,'usa_ford','seaSparrow']]) {
    const s=usaEncounter(branch),b=boss(s,id);
    b.deck=[move];s.fire=s.player.safe=8;C.salvo(s,b);
    C.advance(s,.21);
    for (const h of s.hazards) {
      const m=move==='seaSparrow'?{x:h.source.x+h.dx,y:h.source.y+h.dy}:C.auxiliary(b,h.source,Math.sign(h.dx));
      assert.ok(!h.launched && Math.hypot(m.x-h.x0,m.y-h.y0)<1e-6,id);
    }
    const first=s.hazards[0];
    C.advance(s,first.warn+.03);
    assert.ok(first.launched);
    const tip=[first.x0,first.y0];
    C.advance(s,.15);assert.deepEqual([first.x0,first.y0],tip);
  }
});

test('F-16의 고정 기총 소사와 F-22의 유도탄이 교차하고 특수 비행팀은 전투에 참여하지 않는다',()=>{
  const s=usaEncounter(3),b=boss(s,'usa_af1');
  s.player.safe=s.fire=50;b.deck=['lastDirective'];C.salvo(s,b);
  assert.equal(s.enemies.length,8);
  C.advance(s,1.7);
  assert.ok(s.bullets.some(t=>t.kind==='rocket') && s.bullets.some(t=>t.kind==='cross'));
  assert.ok(s.enemies.every(e=>e.guard && e.model!=='blue_angel'));
  assert.ok(s.enemies.some(e=>e.bank<-.13) && s.enemies.some(e=>e.bank>.13));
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
  assert.deepEqual([s.grazes,s.chain.count,s.bestChain,s.sp],[3,1,2,23]);
  assert.equal(s.effects.length,2);
  T.damagePlayer(s);
  assert.equal(s.chain,null);
  assert.equal(s.bestChain,2);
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
  assert.equal(s.bullets.length,0);assert.equal(s.reflected,true);
});

test('미국에서 키자루가 사라지면 마지막 목격 위치를 향해 교전하고 착지 때 조준을 갱신한다',()=>{
  for (const mode of ['fall','terminal','mirror','ultimate']) {
    const s=fresh('kizaru',1), b=boss(s,'usa_raider');
    const p=s.player,atHit=s.elapsed;
    p.entry=p.safe=0;p.x=111;p.y=558;
    s.sp=150;s.fire=22;s.shots=[];
    b.deck=['carpetRun'];C.salvo(s,b);
    const train=s.hazards.slice();
    const rocket=C.fire(s,b.parts[0],Math.PI/2,105,'rocket');
    rocket.steer=.8;
    if (mode==='fall' || mode==='terminal') {
      if(mode==='terminal')s.lives=1;
      T.damagePlayer(s);
    } else assert.ok(A.use(s,mode==='mirror'?2:3));
    assert.deepEqual(T.sight(s),{x:111,y:558});
    assert.notEqual(T.sight(s),p);
    assert.deepEqual(s.hazards,train);
    if (mode==='ultimate') T.move(s,100,0);
    C.advance(s,.62);
    if (mode==='terminal') {
      assert.equal(b.elapsed,0);
      assert.equal(s.elapsed,atHit);
      assert.equal(s.stage.misses,1);
      C.advance(s,.24);
      assert.equal(s.mode,'result');
      assert.equal(s.lives,0);
      continue;
    }
    assert.ok(b.elapsed>.61 && rocket.y>b.parts[0].y+45 && rocket.steer<.2,mode);
    assert.ok(train[0].launched && train[0].bayBomb && !s.bullets.some(o=>o.kind==='fan'),mode);
    assert.equal(s.stage.misses,Number(mode==='fall'||mode==='terminal'));
    assert.equal(s.shots.filter(o=>o.kind==='ray').length,0);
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

test('미국 신규 공격 8종은 각기 다른 무장·기동과 명중 규칙을 사용한다',()=>{
  const ids=R.rounds.map(r=>r.id);
  const moves=['hammerhead','flechette','crossWake','deckTrap','echoPass','forkBomb','relayBeam','diamondBreak'];
  assert.equal(new Set(ids).size,16);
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
        C.advance(s,shots[0].warn+shots[0].flight+.03);
        assert.ok(shots[0].fired && !shots[1].launched);
        assert.equal(s.bullets.length,10);
        assert.ok(s.bullets.every(o=>Math.abs(Math.atan2(o.vy,o.vx)-
          (Math.PI/2-shots[0].bearing+shots[0].notch*.154))>.14));
        assert.equal(s.surfaceMarks.length,0);
        break;
      }
      case 'crossWake':
        assert.ok(s.hazards.length===3 && s.hazards.every(h=>h.kind==='torpedo' && !h.mines));
        C.advance(s,1.4);assert.ok(!s.bullets.some(m=>m.depth));
        break;
      case 'deckTrap':
        C.advance(s,.32);
        assert.ok(s.enemies[0]?.rail && s.enemies[0].deckRun);
        C.advance(s,1.16);
        const plane=s.enemies.find(e=>e.deckRun && !e.rail && e.muzzle);
        assert.ok(plane && Number.isFinite(plane.heading));
        assert.ok(s.bullets.some(m=>m.kind==='rocket' && m.skin==='intercept'));
        assert.ok(!s.bullets.some(m=>m.kind==='mine'));
        break;
      case 'echoPass':
        assert.ok(b.cloak && s.bullets.filter(m=>m.steer).length===2);
        C.advance(s,1.39);
        assert.ok(!b.cloak && b.ambush.emitted>0 && s.bullets.some(m=>m.kind==='cross'));
        assert.ok(!s.bullets.some(m=>m.kind==='mine'));
        break;
      case 'forkBomb':
        assert.ok(s.hazards.every(h=>h.bayBomb && h.cluster.length===2 && !h.radius));
        C.advance(s,s.hazards[0].warn+s.hazards[0].flight+.86);
        assert.ok(s.hazards.some(h=>h.fired && h.child));
        assert.ok(s.effects.some(f=>f.kind==='raidImpact'));
        break;
      case 'relayBeam': {
        C.advance(s,Math.max(...s.hazards.filter(h=>h.reflector).map(h=>h.warn))+.08);
        const [a,b]=s.hazards.filter(h=>h.reflector);
        assert.ok(a.fired && b.fired && a.reflector!==b.reflector);
        assert.ok(T.distance(C.unitMuzzle(a.reflector),{x:a.x0,y:a.y0})<.01);
        acquire(s);
        T.hit(s,a.reflector,1e8);
        assert.ok(!s.hazards.includes(a) && s.hazards.includes(b));
        break;
      }
      case 'diamondBreak':
        assert.equal(s.enemies.filter(e=>e.guard).length,6);
        C.advance(s,1.56);
        assert.ok(s.enemies.some(e=>e.muzzle));
        assert.ok(!s.hazards.length && s.enemies.every(e=>Number.isFinite(e.bank+e.heading)));
        break;
    }
  }
});

test('미국 광폭은 원래 공격과 보조 공격이 같은 시간대에 이어지며 발사 전 부위 파괴로 차단된다',()=>{
  for (const id of R.rounds.map(r=>r.id)) {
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
    if (b.def.railgun) {assert.ok(b.rage && s.hazards.some(h=>h.railShot));continue;}
    if (b.def.joint) {assert.ok(b.rage && s.hazards.length,id);continue;}
    if (b.def.raid) {
      assert.ok(b.rage && b.run && b.run.move==='rage');
      C.advance(s,b.run.recon?1.31:2.22);
      assert.ok(b.run.recon?s.enemies.some(e=>e.interceptor) && s.bullets.some(m=>m.steer):
        s.hazards.some(h=>h.night && h.fragments && h.launched));
      continue;
    }
    if(id==='usa_af1'){
      assert.ok(b.rage && s.enemies.length===6 && !s.hazards.length);
      continue;
    }
    assert.ok(b.rage && s.hazards.length,id);
    if (id==='usa_sub') {
      assert.equal(s.hazards.filter(h=>h.tube && h.full).length,4);
      assert.equal(s.hazards.filter(h=>h.cold).length,2);
      T.hit(s,b.parts[0],1e9);
      assert.equal(s.hazards.filter(h=>h.cold).length,1);
      continue;
    }
    if(id==='usa_raider'){
      assert.ok(s.hazards.every(h=>h.full && h.kind==='carpet' && b.parts[3].ports.includes(h.origin)));
      C.advance(s,.8);assert.equal(s.bullets.length,0);continue;
    }
    if(id==='usa_ford')assert.ok(s.hazards.every(h=>h.kind==='intercept' && h.source.index<2));
    else assert.ok(s.hazards.every(h=>h.full));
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
  C.advance(s,casing.warn+casing.flight+.04);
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
  for(const y of [32,270,589]) for(const move of C.patterns(D.BOSSES.usa_blackbird).concat('rage')) {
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
    const [first,second]=s.hazards;assert.equal(s.hazards.length,2);
    C.advance(s,1.38);
    assert.ok(first.launched && !second.launched);
    for(let i=0;i<30;i++){
      s.player.x=b.x;
      if (hidden) s.lightLock={x:b.x,y:s.player.y};
      C.advance(s,1/60);
    }
    assert.equal(s.sp,hidden?0:12);
    assert.equal(s.hazards.length,hidden?2:1);
    assert.ok(s.hazards[0]===first && first.travel>0);
    assert.equal(r.lock===1,!hidden);
    C.advance(s,.4);
    assert.ok(first.fired && !s.bullets.length);
  }
  const {s,b}=airChallenge('usa_nighthawk','rage');
  for(let i=0;i<63;i++) {s.player.x=b.x;C.advance(s,1/60);}
  assert.equal(s.hazards.length,0);
  assert.equal(s.sp,12);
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

test('트라이던트의 집게와 고정 링, 중앙 잠금, 조리개, 점화는 순차적으로 작동한다',()=>{
  require('../js/trident.js');
  const {contacts,mechanism}=IronGame.Trident;
  const keys=['reach','grip','seat','collar','bolt','iris','burn'];
  const end=mechanism(contacts.ignition);
  for(const key of keys)assert.equal(end[key],1);
  for(let i=0;i<1540;i++){
    const t=i/100, a=mechanism(t), b=mechanism(t+.01);
    for(const [j,key] of keys.entries()){
      assert.ok(0<=a[key] && a[key]<=b[key] && b[key]<=1);
      if(j && a[key]>0)assert.equal(a[keys[j-1]],1);
    }
    if(t<contacts.right)assert.equal(a.collar,0);
    if(t<contacts.bolt)assert.equal(a.iris,0);
  }
  assert.equal(mechanism(contacts.bolt).bolt,1);
  assert.ok(mechanism(12).iris>0 && mechanism(12).iris<1);
});

test('트라이던트 주익은 운반대에서 분리되지 않고 좌우 잠금과 외장 폐쇄가 순서대로 끝난다',()=>{
  require('../js/trident.js');
  const {contacts,wingPose,mechanism}=IronGame.Trident;
  const {keel,yoke,left,right,bolt}=contacts;
  assert.ok(keel<yoke && yoke<left && left<right && right<bolt);
  for(const d of [-1,1]){
    const at=d===-1?left:right;
    assert.equal(wingPose(keel,d).deploy,0);
    assert.equal(wingPose(yoke,d).axisY,-10);
    assert.equal(wingPose(at,d).latch,1);
    assert.equal(wingPose(at,d).axisX,180);
    for(let i=0;i<1540;i++){
      const t=i/100,p=wingPose(t,d),q=wingPose(t+.01,d);
      assert.ok(Math.hypot(p.axisX-q.axisX,p.axisY-q.axisY)<9);
      assert.ok(Math.cos(p.dihedral)>.28 && p.dihedral>=q.dihedral);
      if(p.latch>0)assert.ok(p.pin===1 && p.spread===1);
      if(mechanism(t).cover>0)assert.equal(p.latch,1);
    }
  }
  assert.ok(wingPose(left,1).latch<1);
});

test('세 기체가 개별로 조준하고 사격한다. 무력화한 기체는 다시 조준하지 않는다',()=>{
  const s=C.start(P.load({}),{practice:roundIndex('trident'),seed:610});
  const wing=s.boss;
  assert.ok(wing.trio);
  assert.equal(A.use(s,1),false);
  s.fire=s.player.safe=90;
  C.advance(s,2.55);
  acquire(s);
  assert.deepEqual(T.live(s).map(p=>p.def.name),['SU-57','J-20','F-22']);
  assert.ok(wing.parts.every(p=>p.volley && p.racks.every(o=>Number.isFinite(o.x+o.y))));
  C.advance(s,.71);
  assert.deepEqual(new Set(s.bullets.map(o=>o.kind)),new Set(['aim','rocket']));
  assert.ok(s.bullets.some(o=>o.steer>.5) && s.bullets.some(o=>o.steer<=0));
  assert.ok(wing.parts.every(p=>p.racks.some(o=>o.flash>0)));
  const [su,j,raptor]=wing.parts;
  T.hit(s,su,su.max*2);
  assert.equal(wing.hp,j.max+raptor.max);
  assert.deepEqual(T.live(s),[j,raptor]);
  assert.ok(s.bullets.length);
  const stamp=su.racks[0].flash;
  C.advance(s,4);
  assert.equal(su.racks[0].flash,stamp);
  assert.equal(su.volley,null);
  assert.ok(su.width<j.width);
  T.hit(s,raptor,raptor.max);
  assert.deepEqual(s.items.map(o=>o.id),['SP']);
  assert.equal(wing.left,1);
  assert.equal(s.phase,'boss');
});

test('야타의 거울은 세 기체를 각각 추적하고 검은 즉사 대신 보스 피해를 준다',()=>{
  const s=C.start(P.load({}),{practice:roundIndex('trident'),seed:587});
  s.fire=s.player.safe=90;
  C.advance(s,1.6);acquire(s);
  assert.ok(A.use(s,1));
  C.advance(s,1.1);
  assert.ok(s.boss.parts.every(p=>p.hp>0 && p.hp<p.max));
  assert.ok(A.use(s,2));
  assert.deepEqual([...s.mirror.initial],s.boss.parts);
});

test('세 기체의 마지막 위치에서 합체해 트라이던트로 이어진다',()=>{
  const save=P.load({selectedSuit:'kizaru',selectedStage:1});
  const s=C.start(save,{practice:roundIndex('trident')});
  s.fire=s.player.safe=90;
  C.advance(s,1.6);
  const wing=s.boss;
  s.misses++;
  acquire(s);
  for(const p of wing.parts)T.hit(s,p,p.max);
  assert.ok(!s.bullets.length && !s.cleared && !s.checkpointPending);
  assert.equal(A.use(s,3),false);
  while(s.phase==='boss' && wing.elapsed<4)C.advance(s,1/120);
  assert.equal(s.phase,'approach');
  const scale=Math.min(D.WIDTH/420,D.HEIGHT/636);
  s.arrival.donors.forEach((from,k)=>{
    const pose=IronGame.Trident.rendezvous(0,k,from);
    const p=wing.parts[k];
    assert.ok(Math.abs(p.x-D.WIDTH/2-pose.x*scale)<1e-6);
    assert.ok(Math.abs(p.y-D.HEIGHT*.413-pose.y*scale)<1e-6);
    assert.equal(p.bank,pose.r);
    assert.ok(Math.abs(p.width-pose.w*scale)<1e-6);
  });
  assert.equal(s.waveSeed,'trident');
  assert.equal(s.arrival.duration,15.4);
  const index=s.round;
  assert.deepEqual(R.rounds.slice(index-2).map(r=>r.id),['link_su57','usa_f47','trident','usa_af1']);
  for(let n=0;n<461;n++) {
    C.advance(s,1/30/s.entryRate);
    assert.ok(!s.boss && !s.shots.length && !s.bullets.length && !s.hazards.length);
  }
  C.advance(s,.042);
  const b=s.boss,geo=IronGame.Operations.geometry(b.def);
  assert.equal(b.def.id,'trident');
  assert.ok(!b.trio && s.entryMiss<s.misses);
  assert.ok(Math.abs(b.x-D.WIDTH*.5)<1 && Math.abs(b.y-geo.top)<1);
  assert.equal(b.width,geo.width);
  assert.deepEqual(C.patterns(b.def),['pincers','refract','vector','ladder','eddy','salute']);
  C.advance(s,1.14);
  // Every opening now telegraphs its strike before a live projectile exists.
  assert.ok(b.link && !s.bullets.length && !s.hazards.some(h=>h.launched));
  C.advance(s,.86);
  assert.ok(s.bullets.length || s.hazards.some(h=>h.launched));
  assert.ok(s.bullets.every(o=>Number.isFinite(o.x+o.y)));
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


function fused(move,hard=false){
  const s=C.start(P.load({}),{practice:roundIndex('trident'),seed:655});
  const b=boss(s,'trident');
  b.exposed=b.ragedExposed=hard;b.nextRage=1e5;
  s.fire=s.player.safe=90;b.deck=[move];C.salvo(s,b);
  return {s,b};
}

test('Trident rotates through all three donor systems, then through their other moves',()=>{
  const {identity,arrange}=IronGame.TridentCombat;
  for(const attack of C.patterns(D.BOSSES.trident)){
    const b={attack,deck:C.patterns(D.BOSSES.trident)};
    arrange(b);
    assert.notEqual(identity[attack],identity[b.deck[0]]);
    assert.equal(new Set(b.deck).size,6);
    for(const n of [0,3])assert.equal(new Set(b.deck.slice(n,n+3).map(m=>identity[m])).size,3);
    assert.notEqual(identity[b.deck[2]],identity[b.deck[3]]);
  }
});

test('Su-57 releases matched rockets, J-20 staggers locked interceptors, F-22 decloaks before firing',()=>{
  const su=fused('vector'),j=fused('ladder'),f=fused('eddy');
  C.advance(su.s,.54);
  assert.equal(su.s.bullets.length,2);
  assert.ok(su.s.bullets.every(o=>o.kind==='rocket' && o.steer>0));
  assert.ok(Math.abs(su.b.bank)>.2);
  const first=j.s.hazards[0],x=first.x1;
  j.s.player.x+=92;
  C.advance(j.s,.44);
  assert.equal(first.x1,x);
  assert.ok(j.s.hazards[1].x1>x+75);
  assert.notEqual(first.source,j.s.hazards[1].source);
  C.advance(j.s,.24);
  assert.ok(first.launched);
  T.hit(j.s,first.source,1e9);
  assert.ok(j.s.hazards.includes(first));
  C.advance(j.s,.25);
  assert.equal(j.s.hazards.filter(h=>h.source===first.source).length,1);
  C.advance(f.s,.4);
  assert.ok(IronGame.Trident.cloak(f.b)<.4 && !f.s.bullets.length);
  assert.ok(f.b.parts[0].fix);
  T.hit(f.s,f.b.parts[0],1e9);
  C.advance(f.s,.57);
  assert.equal(f.s.bullets.length,0);
  C.advance(f.s,.31);
  assert.ok(IronGame.Trident.cloak(f.b)===1 && f.s.bullets.every(o=>o.kind==='aim') && f.s.bullets.length>=2);
});

test('Crown Breaker is reserved for armor break, respects gun recovery and never interrupts a queued burst',ctx=>{
  baseDamage(ctx);
  const {s,b}=fused('salute');
  b.nextRage=0;b.sinceRage=10;
  C.advance(s,3.1);
  assert.notEqual(b.attack,'rage');
  const start=b.elapsed,remaining=b.timer;
  T.hit(s,b.parts[3],b.parts[3].max*.6);
  C.advance(s,remaining-.05);
  assert.ok(!b.rage);
  C.advance(s,.07);
  assert.ok(b.rage && b.rage.at>=start+remaining-.01);
  assert.equal(b.attack,'rage');
  C.advance(s,5.1);
  assert.ok(!b.rage && b.elapsed<b.ventUntil && !s.hazards.length);
  const core=b.parts[3],before=core.hp;
  T.strike(s,core,100);
  assert.equal(before-core.hp,150);
  C.advance(s,1.61);
  T.strike(s,core,100);
  assert.equal(before-core.hp,250);
});

test('Crown Breaker fixes its focus, follows the real mounts, loses power when a wing breaks and clears on death',()=>{
  const {s,b}=fused('rage',true);
  const [left,right,,core]=b.parts;
  assert.equal(s.hazards.length,3);
  C.advance(s,1.2);
  assert.ok(s.hazards.every(h=>!h.fired && h.x0===h.mount.x && h.y0===h.mount.y));
  C.advance(s,.16);
  assert.ok(s.hazards.every(h=>h.fired));
  const start=s.hazards[0].x1;
  C.advance(s,.61);
  assert.ok(s.hazards[0].x1>start+32);
  C.advance(s,.92);
  const beam=s.hazards.find(h=>h.prism==='lance');
  assert.ok(beam && !beam.fired && beam.radius===51);
  assert.ok(s.hazards.filter(h=>h.prism==='feed').every(h=>h.x1===beam.x0 && h.y1===beam.y0));
  const fixed=beam.x1;s.player.x=24;
  T.hit(s,left,left.hp);
  C.advance(s,1.12);
  assert.ok(beam.fired && beam.radius===39 && beam.x1===fixed);
  T.hit(s,right,right.hp);
  assert.equal(beam.radius,27);
  assert.deepEqual(s.hazards.map(h=>h.mount),[core,core]);
  T.hit(s,core,core.max);
  assert.ok(b.dead && !s.hazards.length && !b.queue.length && !b.link);
});

test('Crown Breaker can be escaped on foot from both edges and the center without skills on each difficulty',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES))for(const x of [18,D.WIDTH/2,D.WIDTH-18]){
    const s=C.start(P.load({difficulty}),{practice:roundIndex('trident'),seed:3});
    const b=boss(s,'trident');
    b.exposed=b.ragedExposed=true;b.deck=['rage'];
    s.player.x=x;s.player.y=D.HEIGHT*.82;s.player.safe=0;s.fire=90;
    C.salvo(s,b);
    const edge=x>D.WIDTH/2?D.WIDTH-18:18;
    for(let i=0;i<353;i++){
      const target=i<168?edge:D.WIDTH/2,dx=target-s.player.x;
      C.advance(s,1/60,{x:Math.abs(dx)>4?Math.sign(dx):0,y:0});
    }
    assert.ok(s.misses===0 && s.uses===0 && b.ventUntil>b.elapsed,difficulty+' '+x);
  }
  const {s}=fused('rage',true);
  s.player.safe=0;C.advance(s,1.15);assert.equal(s.misses,0);
  C.advance(s,.18);assert.equal(s.misses,1);
});

test('이전 저장과 음량을 보존하고 난이도별 5개 기록을 중복 없이 정렬한다',()=>{
  const raw={credits:26,bestTime:50,upgrades:{gun:3},operations:{old:1},muted:true,music:41,selectedSuit:'gojo',
    arcade:{standard:[null,{},-1,{score:'oops'}]}};
  const save=P.load(raw);
  assert.equal(save.arcade.standard.length,0);
  for(const score of [2,10,6,5,7,1,3]){
    const s=C.start(save);
    assert.equal(s.suit.id,'kizaru');
    Object.assign(s,{mode:'result',score,elapsed:score*2});
    P.record(save,s);P.record(save,s);
  }
  const loaded=P.load(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(loaded.arcade.standard.map(r=>r.score),[10,7,6,5,3]);
  assert.deepEqual([loaded.credits,loaded.bestTime,loaded.upgrades.gun,loaded.operations.old,loaded.music,loaded.muted,loaded.selectedSuit],
    [26,50,3,1,41,true,'gojo']);
  assert.deepEqual(loaded.arcade.overload,[]);
});

test('16개 훈련은 축약 등장에서도 실제 부위와 공격 목록을 가진다. 점수는 기록하지 않는다',()=>{
  const save=P.load({cutIns:false});
  assert.equal(new Set(R.rounds.map(r=>r.id)).size,16);
  for (let practice=0;practice<R.rounds.length;practice++) {
    const s=C.start(save,{practice,seed:127});
    assert.equal(s.sp,150);
    for(let n=0;n<120 && !s.boss;n++) C.advance(s,.05);
    assert.equal(s.boss.def.id,R.rounds[practice].id);
    assert.ok(s.boss.parts.every(p=>Number.isFinite(p.x+p.y+p.hp)));
    assert.ok(C.patterns(s.boss.def).length>=3);
    Object.assign(s,{mode:'result',score:9999});
    P.record(save,s);
  }
  assert.deepEqual(save.arcade.standard,[]);
});

test('동일 시드는 같은 편대를 예약하고 후반과 2회차는 보급을 줄이지 않고 협공을 끼워 넣는다',()=>{
  const s=fresh(),plan=s.plan;
  assert.deepEqual(fresh().plan,plan);
  assert.notDeepEqual(C.start(P.load({}),{seed:512}).plan,plan);
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const run=C.start(P.load({difficulty}));
    let rank=-1;
    for(let i=0;i<R.rounds.length;i++){
      const r=R.configure(run,i);
      assert.ok(run.rank>=rank && run.speed<=1.1);
      rank=run.rank;
      assert.ok(run.plan.every((e,i)=>e.at<r.span && (!i || e.at>run.plan[i-1].at)));
      if(!r.cards.length)assert.equal(r.sky,'orbit');
    }
  }
  s.loop++;
  R.configure(s,0);
  assert.equal(s.plan.length,plan.length+1);
  assert.ok(s.plan.some(e=>e.role==='P'));
  assert.ok(['hook','split','pincer'].includes(s.plan[2].kind));
});

test('스치기 1회 판정과 배율 상한, 도입 중 유예, 피격과 시간 만료로 연속 기록 초기화',()=>{
  const s=fresh();
  const b={x:0,y:0};
  T.graze(s,b);T.graze(s,b);
  assert.deepEqual([s.score,s.sp,s.combo],[80,21,1]);
  for(let i=1;i<50;i++)Score.graze(s);
  assert.equal(s.mult,8);
  s.phase='approach';Score.tick(s,5);
  assert.equal(s.combo,50);
  s.phase='wave';Score.tick(s,3.26);
  assert.deepEqual([s.combo,s.bestCombo,s.mult],[0,50,1]);
  Score.add(s,100,true);
  s.player.safe=0;T.damagePlayer(s);
  assert.equal(s.combo,0);
  assert.equal(s.lives,2);
});

test('보스 무한 대기 득점 방지와 6대마다 노미스·잔기 회복 판정',()=>{
  const s=fresh(),b=boss(s,'usa_apache');
  for(let i=0;i<72;i++) Score.graze(s);
  for(let i=0;i<16;i++) Score.kill(s,{kind:'fighter'});
  const before=[s.score,s.sp,s.combo];
  for(let i=0;i<12;i++){Score.graze(s);Score.kill(s,{kind:'fighter'});}
  assert.deepEqual([s.score,s.sp,s.combo],before);
  s.cleared=5;s.lives=1;
  Score.kill(s,b.parts[3]);
  assert.deepEqual([s.cleared,s.clean,s.lives,s.payout.title],[6,1,2,'1UP']);
  assert.ok(s.payout.value>0);
});

test('궁극기 재사용은 11초이며 부위 격파로 단축되고 잔여 SP만으로 연발하지 못한다',()=>{
  const s=fresh();s.sp=150;s.plan=[];
  assert.ok(A.use(s,3));
  assert.deepEqual([s.sp,s.cooldown],[110,11]);
  C.advance(s,3.1);
  assert.ok(!A.ready(s,3));
  const delay=s.cooldown;
  Score.kill(s,{part:'left'});
  assert.equal(s.cooldown,delay-1);
  C.advance(s,s.cooldown+.02);
  assert.ok(A.ready(s,3));
});

test('일시정지는 생존·연속·재사용 시간을 모두 멈추고, 게임오버 뒤에는 마지막 비행 점수를 확정한다',()=>{
  const s=fresh();s.cooldown=11;Score.add(s,300,true);s.mode='paused';
  C.advance(s,120);
  assert.deepEqual([s.elapsed,s.cooldown,s.remain],[0,11,Score.windowTime]);
  s.mode='playing';s.player.safe=0;s.lives=1;T.damagePlayer(s);
  C.advance(s,.9);
  assert.deepEqual([s.elapsed,s.score,s.mode,s.lives],[0,300,'result',0]);
});

test('같은 입력과 시드로 30 Hz, 60 Hz, 120 Hz의 스크롤·조준·피격 결과가 일치한다',()=>{
  const run=hz=>{
    const s=fresh();
    for(let n=0;n<hz*10;n++)C.advance(s,1/hz,{x:n<hz?1:0,y:0});
    return [s.elapsed,s.scroll,s.score,s.lives,s.power,s.grazes,s.bullets,s.enemies.map(e=>[e.x,e.y,e.hp])];
  };
  assert.deepEqual(run(30),run(120));
  assert.deepEqual(run(30),run(60));
});

test('P5에서 P6로 강화해도 이미 입힌 피해를 회복시키지 않고 새 편대만 진행도에 맞춰 강화한다',()=>{
  const s=fresh();
  const early=C.spawn(s,'fighter',121,59);
  R.configure(s,6);
  const later=C.spawn(s,'fighter',161,59);
  assert.ok(later.hp>early.hp);
  later.hp-=10;
  const before=later.hp;
  s.power=5;get(s,'P');
  assert.equal(s.power,6);
  assert.equal(later.hp,before);
  assert.equal(C.spawn(s,'fighter',201,59).hp,before+10);
});

test('F-47 축약 등장도 폭격기가 아닌 플라이바이 감속 기동으로 바로 연결한다',()=>{
  const s=C.start(P.load({cutIns:false}),{practice:roundIndex('usa_f47')});
  assert.equal(s.phase,'flyby');
  assert.ok(s.clock>=3.66 && s.clock<4);
  C.advance(s,2.6);
  assert.equal(s.boss.def.id,'usa_f47');
  assert.equal(s.phase,'boss');
  assert.deepEqual(s.hazards,[]);
});

test('측면 반격은 예고한 방향을 고정하고 파괴된 측면 총좌에서는 발사되지 않는다',()=>{
  for(const destroy of [false,true]){
    const s=fresh(),b=boss(s,'usa_abrams');
    const shots=[];
    const f=IronGame.Flights.create({aim:()=>1.7,fire:(s,o,a)=>shots.push([o,a])});
    f.counter(s,b);
    const p=b.response.part;
    assert.deepEqual(IronGame.Flights.socket(b,p),C.flankMuzzle(b,p));
    f.tick(s,b,.80);
    assert.equal(shots.length,0);
    s.player.x+=99;
    if(destroy)T.hit(s,p,1e6);
    f.tick(s,b,.03);
    assert.equal(b.response,null);
    assert.deepEqual(shots.map(x=>x[1]),destroy?[]:[1.7-.16,1.7-.32,1.7+.16,1.7+.32]);
  }
});

test('새 바퀴는 압박을 유지하고 한 편대가 사격한 뒤 첫 경량 보스가 반격한다',()=>{
  const s=fresh();
  R.configure(s,R.rounds.length-1);
  const last=s.rank;
  s.loop++;
  R.configure(s,0);
  const b=C.spawnBoss(s);
  b.age=1.15;C.locate(b);
  assert.equal(s.rank,last);
  assert.ok(s.enemies.length>=3 && s.enemies.every(e=>e.flight.escort));
  assert.ok(b.timer>s.enemies[0].fire);
  s.fire=3;
  C.advance(s,2.03);
  assert.ok(!b.attack && s.bullets.length);
  C.advance(s,.65);
  assert.ok(b.attack);
});

test('연발탄은 발사한 기체의 탄체를 유지하고 외형과 무관하게 중심점만 맞는다',()=>{
  const s=fresh(),apache=boss(s,'usa_apache');
  const rocket=C.fire(s,apache.parts[0],Math.PI/2,205,'rocket');
  const jet=C.spawn(s,'fighter',100,100);
  const aa=C.fire(s,jet,Math.PI/2,210,'rocket');
  const ship=C.spawn(s,'gunboat',230,140,{ground:true});
  const cruise=C.fire(s,ship,Math.PI/2,194,'rocket');
  assert.deepEqual([rocket.skin,aa.skin,cruise.skin],['hydra','intercept','cruise']);
  apache.parts[0].dead=true;
  assert.equal(rocket.skin,'hydra');
  assert.equal(rocket.r,4);
  s.bullets=[rocket];
  s.player.safe=0;
  rocket.x=s.player.x+rocket.r+D.CORE+.01;rocket.y=s.player.y;
  C.incoming(s,1/120);
  assert.equal(s.lives,3);
  rocket.x-=.02;rocket.y=s.player.y;
  C.incoming(s,1/120);
  assert.equal(s.lives,2);
});

test('헬파이어는 밝은 중심의 반경 6을 따라 움직이고 꼬리와 날개에는 판정이 없다',()=>{
  assert.equal(D.CONTACT_RADIUS,6);
  for(const offset of [-.01,.01]){
    const s=fresh(),{x,y}=s.player;
    s.player.safe=0;
    const px=x+D.CORE+D.CONTACT_RADIUS+offset;
    s.hazards=[{kind:'hellfire',ordnance:true,launched:true,x:px,lastX:px,lastY:y-6,y:y+6}];
    C.incoming(s,1/120);
    assert.equal(s.lives,offset>0?3:2);
  }
});

test('Developer mode plays the full ordered deck, including rage, rear ambush and directives, without a score entry',()=>{
  const save=P.load({cutIns:false}),before=JSON.stringify(save);
  const s=C.start(save,{review:{stop:0},seed:382});
  assert.equal(s.pace,2);
  assert.equal(s.cutIns,true);
  const triad=[],seen=R.rounds.map(()=>[]),stops=new Set();
  let rear=false,enemyFire=false;
  for(let i=0;i<13000 && s.mode==='playing';i++){
    stops.add(C.reviewStop(s));
    C.advance(s,.05);
    const b=s.boss;
    if(b?.trio){
      if(b.round>triad.length)triad.push(b.attack);
    }else if(b && b.round>seen[s.round].length)seen[s.round].push(b.attack);
    rear ||= !!b?.rear;
    enemyFire ||= !!s.bullets.length;
    assert.equal(s.shots.length,0);
    assert.ok(!s.ray);
  }
  assert.deepEqual(triad,['triangulation','vectorFan','canardSalvo','ghostLance']);
  assert.equal(stops.size,2*R.rounds.length);
  for(const [i,r] of R.rounds.entries()){
    const expected=[...C.patterns(D.BOSSES[r.id]),'rage'];
    if(r.id==='usa_sub')expected.push('launch');
    if(r.id==='usa_af1')expected.push('wingLock','thunderRun','lastDirective');
    assert.deepEqual(seen[i],expected,r.id);
  }
  assert.ok(rear && enemyFire && s.victory);
  assert.equal(s.mode,'result');
  assert.equal(s.misses,0);
  assert.equal(s.cleared,R.rounds.length);
  P.record(save,s);
  assert.equal(JSON.stringify(save),before);
});

test('Review entry, single encounter, invulnerability, attack seek and drill isolation',()=>{
  const save=P.load({});
  assert.throws(()=>C.start(save,{review:{stop:2*R.rounds.length}}),RangeError);
  const s=C.start(save,{review:{stop:1,single:true,pace:6}});
  assert.equal(s.pace,6);
  assert.equal(s.phase,'approach');
  C.advance(s,1);
  s.sp=150;
  for(let i=0;i<4;i++)assert.equal(A.use(s,i),false);
  s.player.safe=0;
  T.damagePlayer(s);
  assert.equal(s.lives,3);
  assert.equal(C.seekAttack(s,2),false);
  s.mode='paused';
  assert.equal(C.seekAttack(s,99),false);
  assert.equal(C.seekAttack(s,2),true);
  assert.equal(s.hazards.length+s.bullets.length,0);
  s.mode='playing';C.advance(s,.13);
  assert.equal(s.boss.attack,'hellfire');
  C.advance(s,10);
  assert.equal(s.mode,'result');
  assert.equal(s.cleared,1);
  const drill=C.start(save,{practice:0});
  C.advance(drill,5);
  assert.equal(drill.pace,1);
  assert.ok(drill.shots.length>0);
  drill.mode='paused';
  assert.equal(C.seekAttack(drill,2),false);
  const iss=2*roundIndex('iss');
  for(const stop of [iss,iss+1]){
    const orbit=C.start(save,{review:{stop}});
    assert.equal(orbit.space.time,stop===iss?0:27);
  }
});

test('첫 출몰과 순서가 바뀌며 같은 시드에서는 출현과 좌우 기동을 재현한다',()=>{
  const openings=new Set(),sequences=new Set(),passes=new Set();
  for(let i=0;i<96;i++){
    const seed=Math.imul(i,0x9e3779b1)>>>0;
    const s=C.start(P.load({}),{seed});
    openings.add(s.plan[0].kind);
    sequences.add(s.plan.map(e=>e.kind).join('/'));
    for(let j=0;j<R.rounds.length;j++){
      const round=R.configure(s,j);
      if(!round.cards.length) continue;
      assert.ok(!['hazard','supply','heavy'].includes(s.plan[0].kind));
      assert.equal(s.plan.filter(e=>e.role==='P').length,Number(round.cards.includes('P')));
      assert.ok(s.plan.at(-1).at<=round.span-3);
      for(let k=1;k<s.plan.length;k++)assert.ok(s.plan[k].at-s.plan[k-1].at>.7);
    }
    const orbit=C.start(P.load({}),{review:{stop:2*roundIndex('iss')},seed}).space.passes;
    assert.equal(orbit.length,15);
    assert.ok(orbit.every(([at,,u],j)=>u>=.14 && u<=.86 && (!j || at>orbit[j-1][0])));
    passes.add(orbit[0][2]);
  }
  assert.equal(openings.size,3);
  assert.ok(sequences.size>=20 && passes.size>80);
  const fly=seed=>{
    const s=C.start(P.load({}),{seed});
    s.plan=[{kind:'pincer',at:0}];s.fire=12;
    C.advance(s,1.25);
    return s.enemies.map(e=>[e.x,e.y,e.bank,e.flight.cell,e.fire]);
  };
  assert.deepEqual(fly(312),fly(312));assert.notDeepEqual(fly(312),fly(991));
});

test('측면 기습기는 화면에 진입한 뒤 조준되고 발사 전에 경고 시간을 확보한다',()=>{
  const lanes=new Set();
  for(let n=1;n<45;n++){
    const s=C.start(P.load({}),{seed:n*11127});
    s.plan=[{at:0,kind:'sweep',dispersed:true}];s.fire=s.player.safe=10;
    C.advance(s,.02);
    const e=s.enemies.find(e=>e.lateral);
    if(!e)continue;
    lanes.add(e.path.side);
    assert.ok(!T.live(s).includes(e));
    for(let i=0;i<300 && !T.live(s).includes(e);i++){C.advance(s,1/120);acquire(s);}
    assert.ok(T.live(s).includes(e) && e.fire>.41);
    C.advance(s,e.fire+.02);
    assert.ok(e.muzzle && e.x>8 && e.x<D.WIDTH-8);
  }
  assert.equal(lanes.size,2);
});

test('기종별 연사·분기·유도·분열·정밀사격과 격추 시 연사 중단',()=>{
  function pass(model){
    const s=fresh();s.plan=[];s.player.safe=s.fire=10;
    const e=C.spawn(s,'fighter',140,96,{model,side:1,offset:0,fire:.1,formation:{count:3,kills:0}});
    C.advance(s,.12);
    return {s,e};
  }
  const run=pass('a10');
  assert.equal(run.s.bullets.length,1);
  C.advance(run.s,.31);assert.equal(run.s.bullets.length,4);
  assert.equal(new Set(run.s.bullets.map(b=>Math.atan2(b.vy,b.vx))).size,4);
  const lost=pass('a10');lost.e.dead=true;
  C.advance(lost.s,.43);assert.equal(lost.s.bullets.length,1);
  const intercept=pass('f16').s.bullets;
  assert.ok(intercept.length===1 && intercept[0].steer>0 && intercept[0].skin==='intercept');
  const hornet=pass('hornet');C.advance(hornet.s,.3);assert.equal(hornet.s.bullets.length,4);
  const {s}=pass('f35c'),rocket=s.bullets[0];
  assert.equal(rocket.kind,'rocket');assert.ok(rocket.steer>0);
  C.advance(s,.46);assert.ok(rocket.steer<=0);
  const pod=pass('valkyrie').s;
  assert.equal(pod.bullets[0].kind,'mine');
  C.advance(pod,.9);assert.equal(pod.bullets.length,5);
  const sniper=pass('raptor'),b=sniper.s.bullets[0];
  assert.ok(Math.abs(Math.atan2(b.vy,b.vx)-sniper.e.snipe)<1e-6);
});

test('해상 지원은 호위함의 시차탄, 구축함의 순항미사일, 잠수함의 어뢰로 분리한다',()=>{
  for(const model of ['frigate','burke','attackSub']){
    const s=fresh();R.configure(s,3);s.plan=[];s.fire=s.player.safe=10;
    const e=C.spawn(s,'gunboat',161,90,{model,drift:14,side:-1,fire:.1,formation:{}});
    C.advance(s,.12);
    if(model==='frigate'){
      assert.equal(s.bullets.length,2);
      const [a,b]=s.bullets;
      assert.ok(Math.hypot(a.vx,a.vy)<Math.hypot(b.vx,b.vy));
    }else{
      const h=s.hazards[0];
      assert.equal(h.kind,model==='burke'?'cruise':'torpedo');
      assert.ok(!h.launched && h.source===e);
      e.dead=true;C.advance(s,.7);
      assert.ok(!s.hazards.includes(h));
    }
  }
});

test('Every boss opens the next wave, including orbit and loop rollover',()=>{
  const save=P.load({sortie:11});
  for(const [i,r] of R.rounds.entries()){
    const s=C.start(save);
    R.configure(s,i);
    const b=boss(s,r.id);
    s.power=8;s.sp=77;s.lives=1;
    b.exposed=true;
    if(r.id==='usa_raptor_mid')b.rear=true;
    T.hit(s,b.parts[3],1e9);
    assert.equal(P.checkpoint(save,s),true,r.id);
    assert.equal(P.checkpoint(save,s),false);
    const copy=P.load(JSON.parse(JSON.stringify(save))),points=P.unlocked(copy);
    assert.equal(points.length,i+1);
    assert.equal(points[0].after,r.id);
    const t=C.start(copy,{checkpoint:points[0]});
    const next=(i+1)%R.rounds.length;
    assert.deepEqual([t.round,t.loop,t.sortie,t.phase,t.practice,t.continued],[next,next?1:2,next?11:0,'wave',false,true]);
    assert.deepEqual([t.lives,t.power,t.sp,t.elapsed,t.score,t.cleared],[3,8,77,0,0,0]);
    if(t.waveSeed==='usa_nighthawk')assert.equal(t.night,1);
    if(t.waveSeed==='iss')assert.ok(t.space);
    C.advance(t,.15);
    assert.ok(t.elapsed>0);
  }
  const initial=C.start(save);
  assert.deepEqual([initial.round,initial.loop,initial.power,initial.sp],[0,1,1,20]);
});

test('Checkpoints are isolated by difficulty and unranked runs still unlock later waves',()=>{
  const save=P.load({}),s=C.start(save);
  const clear=t=>{
    const b=boss(t,t.waveSeed);b.exposed=true;
    T.hit(t,b.parts[3],1e9);
    return P.checkpoint(save,t);
  };
  assert.ok(clear(s));
  const t=C.start(save,{checkpoint:P.unlocked(save)[0]});
  assert.ok(clear(t));
  t.mode='result';P.record(save,t);
  assert.deepEqual(save.arcade.standard,[]);
  assert.deepEqual(P.unlocked(save).map(p=>p.after),['usa_abrams','usa_apache']);
  const old=JSON.stringify(save.checkpoints);
  for(const options of [{practice:0},{review:{stop:1}}]){
    const drill=C.start(save,options);
    drill.boss={elapsed:1};Score.kill(drill,{part:'core'});
    assert.equal(P.checkpoint(save,drill),false);
  }
  assert.equal(JSON.stringify(save.checkpoints),old);
  save.difficulty=Object.keys(D.DIFFICULTIES)[1];
  assert.deepEqual(P.unlocked(save),[]);
});

test('Invalid checkpoints are ignored, earlier laps cannot erase later ones',()=>{
  const a={after:'usa_apache',loop:3,power:10,sp:0,sortie:9};
  for(const bad of [null,{loop:0},{loop:2.2},{power:11},{sp:-1},{sp:151},{sortie:12},{after:'removed'}]){
    const save=P.load({checkpoints:{standard:{usa_apache:bad&&{...a,...bad},removed:{...a,after:'removed'}}}});
    assert.deepEqual(P.unlocked(save),[]);
  }
  const save=P.load({checkpoints:{standard:{usa_apache:a}}}),s=C.start(save);
  s.checkpointPending={...a,loop:1};
  assert.equal(P.checkpoint(save,s),false);
  assert.equal(s.lastCheckpoint.loop,1);
  assert.deepEqual(P.unlocked(save),[a]);
});

test('JS Maya keeps her last pose and destroyed mounts through the magazine burst and flooding',()=>{
  for(const reducedEffects of [false,true]){
    const s=C.start(P.load({reducedEffects}),{practice:3,seed:420});
    s.practice=false;s.player.safe=s.fire=50;
    C.advance(s,4.45);
    const b=s.boss;
    assert.equal(b.def.id,'link_maya');
    const {x,y,bank}=b;
    T.hit(s,b.parts[0],1e7);
    T.hit(s,b.parts[3],1e7);
    T.hit(s,b.parts[3],1e7);
    assert.equal(s.checkpointPending.after,'link_maya');
    C.advance(s,.84);
    assert.equal(s.phase,'down');assert.equal(s.falling,b);
    assert.deepEqual([b.x,b.y,b.bank,b.parts[0].dead],[x,y,bank,true]);
    const at=s.time;
    C.advance(s,.15);
    assert.ok(s.time-at<.05);
    C.advance(s,1.32);
    assert.equal(s.phase,'down');
    assert.equal(s.cleared,1);
    C.advance(s,.15);
    assert.deepEqual([s.phase,s.falling,s.waveSeed],['wave',null,'usa_sub']);
  }
});

test('Virginia always starts submerged, even with short intros, in review or on lap two',()=>{
  for(const cutIns of [true,false]){
    for(const options of [{practice:4},{review:{stop:9,pace:2}},{checkpoint:{loop:2,after:'link_maya',sp:32,power:5,sortie:2}}]){
      const s=C.start(P.load({cutIns}),options);
      if(options.checkpoint){
        s.fire=s.player.safe=50;
        for(let i=0;i<2200 && s.phase==='wave';i++)C.advance(s,1/120);
      }
      assert.deepEqual([s.phase,s.waveSeed,s.clock,s.boss],['approach','usa_sub',0,null]);
      const span=s.arrival.duration/s.entryRate;
      assert.ok(span>=2.4);
      assert.ok((s.scroll-s.harborStart)/s.map.speed>14);
      C.advance(s,(span-.05)/s.pace);
      assert.equal(s.boss,null);
      const pose={def:D.BOSSES.usa_sub,age:1.15,travel:0,parts:[]};
      C.locate(pose);
      C.advance(s,.07/s.pace);
      assert.equal(s.phase,'boss');
      assert.ok(Math.hypot(s.boss.x-pose.x,s.boss.y-pose.y)<2);
      assert.equal(s.boss.round,0);
    }
  }
});

test('실전 보스 전부의 장비를 표시하고 실존 기체는 일반전과 광폭에서 빔을 쓰지 않는다',()=>{
  const concepts=new Set(['usa_f47','iss','trident']);
  for(const {id} of R.rounds){
    assert.ok(D.EQUIPMENT[id],id);
    if(concepts.has(id))continue;
    for(const move of [...C.patterns(D.BOSSES[id]),'rage']){
      const s=fresh(), b=boss(s,id);
      s.player.safe=s.fire=15;
      b.deck=[move];b.exposed=true;C.salvo(s,b);b.timer=10;
      for(let k=0;k<35;k++){
        C.advance(s,.1);
        for(const h of s.hazards){
          assert.ok(!h.line && Number.isFinite(h.x1+h.y1),id+' '+move);
          if(id==='usa_raider')assert.ok(h.bayBomb||['bomb','carpet'].includes(h.kind),move);
        }
        for(const t of s.bullets)assert.ok(Number.isFinite(t.x+t.y+t.vx+t.vy),id+' '+move);
        if(id==='usa_blackbird'||id==='usa_af1')assert.ok(!b.parts.some(p=>p.ports.some(o=>o.shot)),move);
      }
    }
  }
});

test('공격 편대는 표식 위에 활공탄을 남기고 이탈한다. 투하 전에 격추하면 폭발하지 않는다',()=>{
  for(const kill of [false,true]){
    const s=usaEncounter(1);
    s.player.safe=s.fire=20;s.plan=[];
    const e=C.spawn(s,'fighter',86,40,{model:'hornet',side:1,role:'diver',launched:true});
    C.advance(s,.65);
    assert.ok(e.lock);
    const {x,y}=e.lock;
    if(kill)T.hit(s,e,1e6);
    C.advance(s,.35);
    if(kill){assert.ok(!s.hazards.length);continue;}
    const h=s.hazards[0];
    assert.deepEqual([h.kind,h.x1,h.y1,e.model],['glide',x,y,'hornet']);
    assert.ok(h.launched && !e.dead && !e.role);
    const oldY=e.y;
    C.advance(s,h.flight);
    assert.ok(h.fired && !e.dead && e.y>oldY);
  }
});

test('F-117은 한 항과에 두 발 이하로 제한하고 무장창을 잃으면 반대편만 투하한다',()=>{
  const s=usaEncounter(2),b=boss(s,'usa_nighthawk');
  b.deck=['rage'];T.hit(s,b.parts[0],1e8);
  C.salvo(s,b);
  assert.equal(s.hazards.length,1);
  assert.equal(s.hazards[0].source,b.parts[1]);
  T.hit(s,b.parts[1],1e8);
  assert.equal(s.hazards.length,0);
});

test('M230 두 점사 사이에서만 재조준하고 총구 방향과 발사음이 실제 발사에 맞는다',ctx=>{
  const s=fresh(),b=boss(s,'usa_apache'),sounds=[];
  ctx.mock.method(IronGame.Audio,'signature',kind=>sounds.push(kind));
  s.fire=s.player.safe=12;
  s.player.x=105;s.player.y=D.HEIGHT-110;
  b.deck=['m230'];C.salvo(s,b);
  assert.equal(D.attackName(b.def,'m230'),'M230 bursts');
  assert.ok(C.patterns(b.def).includes('chain'));
  const shots=[],seen=new Set();
  for(let frame=0;frame<372;frame++){
    if(frame===91)s.player.x=D.WIDTH-65;
    if(frame===246)s.player.x=42;
    C.advance(s,1/120);
    for(const t of s.bullets){
      if(seen.has(t))continue;
      seen.add(t);
      assert.equal(t.kind,'m230');
      assert.ok(T.cuttable(t) && !t.steer);
      const gun=C.chainGun(b),angle=Math.atan2(t.vx,t.vy);
      assert.ok(Math.abs(gun.turn-angle)<1e-6);
      // Incoming already advanced one tick. The pose at emission predates recoil.
      const length=b.height*.085;
      assert.ok(Math.abs(t.x-t.vx/120-b.x-length*Math.sin(angle))<1e-5);
      assert.ok(Math.abs(t.y-t.vy/120-gun.pivot-length*Math.cos(angle))<1e-5);
      shots.push({at:b.elapsed,mark:b.chin.x,tracer:t.tracer});
    }
  }
  assert.equal(shots.length,20);
  assert.ok(shots[0].at>=.54 && shots[9].at-shots[8].at>.55);
  shots.forEach(({at,mark,tracer},i)=>{
    assert.equal(mark,i<9?105:D.WIDTH-65);
    assert.equal(tracer,(i<9?i:i-9)%3===0);
    if(i && i!==9)assert.ok(Math.abs(at-shots[i-1].at-.096)<.009);
  });
  assert.equal(sounds.filter(x=>x==='m230').length,20);
  assert.equal(sounds.filter(x=>x==='feed').length,2);
  assert.equal(sounds.filter(x=>x==='gunTail').length,2);
  assert.equal(b.chin,null);
});

test('M230 장갑 파손 후 12+13발, 날개와 독립, 일시정지와 전탄 소거 시 대기열 처리',()=>{
  const s=fresh(),b=boss(s,'usa_apache');
  s.fire=s.player.safe=10;
  T.hit(s,b.parts[0],1e7);T.hit(s,b.parts[1],1e7);
  b.exposed=true;b.deck=['m230'];C.salvo(s,b);
  assert.equal(b.queue.length,25);
  assert.ok(b.queue.every(q=>q.part===b.parts[3]));
  C.advance(s,1.8);
  assert.equal(b.queue.length,13);
  const t=b.elapsed;
  s.mode='paused';C.advance(s,1);assert.equal(b.elapsed,t);
  s.mode='playing';C.advance(s,.56);
  assert.ok(b.queue.length>0 && b.queue.length<13);
  T.clear(s);C.advance(s,.81);
  assert.equal(b.chin,null);
  assert.equal(b.queue.length+s.bullets.length,0);
});

function railFight(move) {
  const s=fresh(),b=boss(s,'kor_k3');
  s.fire=s.player.safe=20;s.player.x=95;
  if(move)b.deck=[move];
  C.salvo(s,b);
  return {s,b,h:b.railCycle?.h};
}

test('K3 opens with a locked muzzle, a moving contact and a harmless wake',()=>{
  const {s,b,h}=railFight();
  assert.equal(b.attack,'railShot');
  C.advance(s,.85);
  const m=IronGame.K3.muzzle(b);
  assert.ok(h.locked && !h.launched && h.radius===0);
  assert.ok(Math.hypot(h.x0-m.x,h.y0-m.y)<.001);
  const contact=IronGame.K3.railContact(b,{x:m.x,y:m.y+35},m,0);
  assert.ok(contact.rail && Math.abs(contact.y-m.y)<.01);
  s.player.x+=105;
  C.advance(s,.32);
  assert.ok(h.launched && h.liveStep && h.y>m.y);
  assert.ok(Math.hypot(h.x0-m.x,h.y0-m.y)<.001);
  assert.ok(IronGame.K3.muzzle(b).y<m.y);
  s.player.x=95;
  C.advance(s,.28);
  assert.ok(h.done && !h.liveStep && s.hazards.includes(h));
  s.player.safe=0;C.incoming(s,0);
  assert.equal(s.lives,3);
  const direct=railFight();
  direct.s.player.safe=0;
  C.advance(direct.s,1.4);
  assert.equal(direct.s.lives,2);
});

test('K3 cycles through adjacent lanes, reacquires on double tap and splits at altitude',()=>{
  const walk=railFight('bracketFire');
  const tracks=new Set();
  for(let i=0;i<55 && walk.b.railCycle;i++){
    tracks.add(walk.b.railCycle.h.a); C.advance(walk.s,.1);
  }
  assert.equal(tracks.size,3);
  const {s,b,h}=railFight('doubleTap');
  s.player.x=D.WIDTH-50;
  C.advance(s,1.6);
  assert.ok(h.a<0 && b.railCycle.h.a>0);
  T.clear(s);assert.ok(!b.railCycle && !s.hazards.length);
  const split=railFight('splitDart');
  C.advance(split.s,1.22);
  assert.equal(split.s.bullets.length,6);
  assert.ok(split.h.done);
});

test('K3 power loss slows the next charge and a broken pod only cancels pending launches',()=>{
  const {s,b}=railFight('outrider');
  C.advance(s,.9);
  const fired=s.hazards.find(h=>h.k3Pod && h.launched);
  assert.equal(fired.source,b.parts[0]);
  T.hit(s,b.parts[0],1e6);
  C.advance(s,.05);
  assert.ok(s.hazards.includes(fired));
  assert.equal(s.hazards.filter(h=>h.k3Pod && h.source===b.parts[0]).length,1);
  T.hit(s,b.parts[2],1e6);
  T.clear(s);b.deck=['crossLock'];C.salvo(s,b);
  assert.equal(s.hazards.filter(h=>h.k3Pod).length,1);
  assert.ok(Math.abs(b.railCycle.h.warn-1.68)<1e-6);
  T.clear(s);T.hit(s,b.parts[3],1e6);C.advance(s,.55);
  assert.ok(b.deployment && !b.railCycle);
  C.advance(s,1.4);
  assert.equal(b.attack,'crossfire');
  assert.equal(b.railCycle.shots.length,2);
  assert.equal(b.railCycle.h.maxWarn,1.58);
  T.hit(s,b.parts[3],1e6);
  assert.ok(s.wreck && !s.hazards.length);
});

test('Virginia starts at 60 after surfacing. Alarms accelerate and stop at launch',ctx=>{
  const cues=[];
  ctx.mock.method(IronGame.Audio,'strike',cue=>cues.push(cue));
  const s=C.start(P.load({}),{practice:4,seed:911});
  s.fire=s.player.safe=100;
  C.advance(s,4.5);
  assert.ok(!s.boss);
  C.advance(s,.1);
  const b=s.boss;
  assert.equal(b.launch,60);
  b.timer=100;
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
  const {score,elapsed}=s,x=s.player.x;
  T.move(s,34,-12);
  assert.equal(s.player.x,x);
  assert.ok(!A.use(s,0) && !A.use(s,3));
  s.mode='paused';C.advance(s,4);s.mode='playing';
  assert.equal(s.strike.age,0);
  C.advance(s,5.5);
  assert.deepEqual(cues.slice(-5),['dive','fall','blast','surf','echo']);
  assert.equal(s.mode,'playing');
  C.advance(s,2.62);
  assert.deepEqual([s.score,s.elapsed,s.mode,s.defeat,s.cleared,s.victory],[score,elapsed,'result','nuclear',0,false]);
  assert.ok(!s.checkpointPending && !s.hitStop);
});

test('Virginia launch can be prevented until the deadline on every difficulty, even after a pause or stun',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const s=C.start(P.load({difficulty}),{seed:111});
    R.configure(s,4);
    const b=boss(s,'usa_sub');
    s.player.safe=s.fire=b.timer=100;
    s.pace=2;
    C.advance(s,29);
    assert.equal(b.launch,2);
    s.stasis=.5;C.advance(s,.25);
    assert.equal(b.launch,2);
    s.sp=150;assert.ok(A.use(s,3));
    C.advance(s,.25);assert.equal(b.launch,2);
    const next=C.start(P.load({difficulty}),{seed:42});
    R.configure(next,4);
    const sub=boss(next,'usa_sub');
    sub.launch=.025;sub.deck=['breach'];
    C.salvo(next,sub);
    assert.ok(!sub.cloak);
    T.hit(next,sub.parts[3],1e7);T.hit(next,sub.parts[3],1e7);
    C.advance(next,2);
    assert.ok(!next.strike && next.cleared===1 && next.checkpointPending.after==='usa_sub');
    assert.equal(next.waveSeed,'link_j20');
  }
  for(const r of R.rounds.filter(r=>r.id!=='usa_sub')){
    assert.equal(boss(fresh(),r.id).launch,undefined);
  }
});

test('Virginia DEV MODE launch is seekable and can be replayed or left mid-blast',()=>{
  const s=C.start(P.load({}),{review:{stop:9,single:true,pace:1},seed:774});
  C.advance(s,5);
  const jump=i=>{s.mode='paused';assert.ok(C.seekAttack(s,i));s.mode='playing';};
  assert.equal(s.boss.program[7],'launch');
  jump(7);C.advance(s,.5);
  assert.ok(s.boss.launch>9 && s.boss.launch<=10);
  C.advance(s,13);
  assert.ok(s.strike && s.strike.age>2.13);
  jump(0);
  assert.ok(!s.strike && s.boss.launch==null);
  C.advance(s,.6);assert.equal(s.boss.attack,'tubes');
  jump(7);C.advance(s,19);
  assert.ok(s.mode==='result' && s.victory && !s.defeat && !s.strike && !s.falling);
  assert.equal(s.kills,0);
});

function blackbird(level='standard',cutIns=true){
  const index=R.rounds.findIndex(r=>r.id==='usa_blackbird');
  const s=C.start({...P.load({}),difficulty:level,cutIns},{practice:index,seed:9384});
  C.advance(s,s.arrival.duration/s.entryRate+.02);
  return s;
}
function evadePhotos(s){
  const q=s.boss.pursuit;
  for(let i=0;i<60*16 && q.phase!=='chase';i++){
    C.advance(s,1/60,{x:q.fixed?(q.target>D.WIDTH*.5?-1:1):0,y:0});
  }
  assert.equal(q.phase,'chase');
  assert.deepEqual([q.seen,q.count,s.lives],[0,7,3]);
}
test('SR-71 commits an escort missile at threshold and resets only after the impact',()=>{
  for(const level of Object.keys(D.DIFFICULTIES)){
    const s=blackbird(level),b=s.boss,q=b.pursuit;
    assert.equal(q.limit,level==='apocalypse'?2:3);
    assert.ok(b.y>s.player.y && b.bank>3 && !T.live(s).length);
    assert.ok(!A.ready(s,3));
    T.hit(s,b.parts[3],1e7);
    assert.equal(b.parts[3].hp,b.parts[3].max);
    while(q.phase==='evade' && s.time<12)C.advance(s,1/60);
    assert.deepEqual([q.phase,q.seen,s.lives],['lock',q.limit,3]);
    const t=q.fired;
    s.mode='paused';C.advance(s,5);assert.equal(q.fired,t);
    s.mode='playing';C.advance(s,1.04);
    assert.equal(s.lives,3);
    C.advance(s,.12);
    assert.deepEqual([s.lives,s.misses,q.seen,q.count],[2,1,0,0]);
    assert.ok(T.returning(s));
    C.advance(s,1.7);
    assert.ok(!T.returning(s) && s.player.y<D.HEIGHT*.58);
    C.advance(s,17);
    assert.deepEqual([s.mode,s.lives,s.misses,s.cleared],['result',0,3,0]);
  }
});
test('SR-71 seven strips can be dodged on each difficulty even with short intros',()=>{
  for(const level of Object.keys(D.DIFFICULTIES))for(const full of [true,false]){
    const s=blackbird(level,full);
    evadePhotos(s);
    assert.ok(!s.boss.pursuit.range && !A.ready(s,3) && !s.ray);
    assert.ok(s.boss.y<s.player.y && s.boss.bank>3);
    C.advance(s,.86);
    assert.ok(s.boss.pursuit.range && T.live(s).includes(s.boss.parts[3]) && A.ready(s,3));
    const oldGap=s.boss.pursuit.gap;
    C.advance(s,.25,{x:-1,y:0});
    assert.ok(s.boss.pursuit.range && s.boss.pursuit.gap<oldGap+.05);
  }
});
test('SR-71 loss of contact ends a full flight even with lives left, no checkpoint',()=>{
  const s=blackbird();
  s.practice=false;
  evadePhotos(s);
  C.advance(s,6,{x:1,y:0});
  assert.equal(s.defeat,'escaped');
  assert.equal(s.mode,'result');
  assert.ok(!s.victory && s.lives>0 && !s.cleared && !s.checkpointPending);
  assert.ok(s.boss.y<0 && !s.bullets.length && !s.ray);
});
test('SR-71 can be intercepted with directional input only, without scripted damage',()=>{
  const s=blackbird();
  evadePhotos(s);
  for(let i=0;i<60*60 && s.mode==='playing';i++){
    const dx=s.boss?IronGame.Pursuit.lane(s.boss,s.player.y)-s.player.x:0;
    C.advance(s,1/60,{x:Math.abs(dx)>4?Math.sign(dx):0,y:0});
  }
  assert.ok(s.victory && s.cleared===1 && !s.defeat);
});
test('SR-71 DEV missile demonstration and pattern seek both preserve the pursuit heading',()=>{
  const s=C.start(P.load({}),{review:{stop:2*roundIndex('usa_blackbird')+1,single:true,pace:1},seed:22});
  C.advance(s,15);
  assert.equal(s.boss.pursuit.phase,'chase');
  assert.equal(s.lives,3);
  s.mode='paused';assert.ok(C.seekAttack(s,1));s.mode='playing';
  C.advance(s,.74);
  assert.ok(s.boss.pursuit.range && s.boss.bank>2.7 && s.boss.run);
  C.advance(s,80);
  assert.ok(s.mode==='result' && s.cleared===1 && !s.defeat);
});

test('K3 follows the opening shot with Thunderclap and keeps a fixed mark after lock',()=>{
  const {s,b}=railFight();
  assert.equal(b.deck[0],'thunderclap');
  while(b.attack==='railShot' && s.time<6)C.advance(s,.025);
  assert.equal(b.attack,'thunderclap');
  const h=b.railCycle.h;
  const before=h.x1;
  T.move(s,130,0);C.advance(s,.25);
  assert.ok(h.thunder && h.x1>before+125 && !h.locked);
  C.advance(s,.79);
  const mark=[h.x1,h.y1,h.gap];
  assert.ok(h.locked && !h.launched);
  T.move(s,-165,0);
  const m=IronGame.K3.muzzle(b);
  C.advance(s,.63);
  assert.ok(h.launched && !h.done);
  assert.ok(Math.hypot(m.x-h.x0,m.y-h.y0)<.001);
  assert.deepEqual([h.x1,h.y1,h.gap],mark);
  C.advance(s,.3);
  assert.equal(s.bullets.length,h.count+1);
  for(const shot of s.bullets){
    const delta=Math.atan2(shot.vy,shot.vx)-h.gap;
    assert.ok(Math.cos(delta)<=Math.cos(h.half)+1e-6);
  }
  assert.equal(s.surfaceMarks.length,1);
});

test('K3 echo travels with its crater, pauses with play and leaves a timed core opening',ctx=>{
  baseDamage(ctx);
  const {s,b}=railFight('thunderclap');
  C.advance(s,3.66);
  const h=b.railCycle.h;
  assert.ok(h.final && h.done && !h.echo);
  assert.ok(Math.cos(h.gap)*Math.cos(h.echoGap)<0);
  s.mode='paused';const age=h.age;C.advance(s,5);
  assert.equal(age,h.age);
  s.mode='playing';
  while(!h.echo && s.time<6)C.advance(s,1/120);
  assert.ok(h.echo && h.age>=h.after && h.age<h.after+.01);
  const impact=s.surfaceMarks.at(-1);
  for(const shot of s.bullets.slice(-h.count-1)){
    assert.ok(Math.abs(shot.x-shot.vx/120-impact.x)<.001);
    assert.ok(Math.abs(shot.y-shot.vy/120-(impact.y+s.scroll))<.001);
    assert.ok(Math.cos(Math.atan2(shot.vy,shot.vx)-h.echoGap)<=Math.cos(h.half)+1e-6);
  }
  C.advance(s,.16);
  const core=b.parts[3],hp=core.hp;
  assert.ok(!b.railCycle && b.ventUntil-b.elapsed>1.61);
  T.strike(s,core,100);assert.equal(core.hp,hp-140);
  const left=b.parts[0],plate=left.hp;
  T.strike(s,left,100);assert.equal(left.hp,plate-100);
  C.advance(s,1.7);T.strike(s,core,100);assert.equal(core.hp,hp-240);
});

test('K3 power bank delays the next dart and lethal damage cancels the buried fuse',()=>{
  const {s,b,h}=railFight('thunderclap');
  T.hit(s,b.parts[2],1e6);
  assert.equal(h.maxWarn,1.65);
  C.advance(s,2.35);
  const last=b.railCycle.h;
  assert.ok(last.final && Math.abs(last.maxWarn-1.5)<.001);
  C.advance(s,1.78);
  assert.ok(last.done && !last.echo);
  T.hit(s,b.parts[3],1e6);T.hit(s,b.parts[3],1e6);
  C.advance(s,1.4);
  assert.ok(b.dead && !last.echo && !s.bullets.length && !s.hazards.length);
});

test('Thunderclap can be dodged on all difficulties with normal movement and a timed reversal',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES))for(const x of [12,210,408]){
    const s=C.start({...P.load({}),difficulty},{practice:2,seed:9384});
    C.advance(s,3.5);
    const b=s.boss;
    s.player.x=x;b.deck=['thunderclap'];C.salvo(s,b);
    let reversed=false;
    for(let i=0;i<360 && b.railCycle;i++){
      const h=b.railCycle.h;
      let dx=0;
      if(h.locked){
        const turn=h.final && h.done && h.age>.67;
        reversed ||= turn;
        dx=h.x1+Math.sign(Math.cos(turn?h.echoGap:h.gap))*(turn?49:114)-s.player.x;
      }
      C.advance(s,1/60,{x:Math.abs(dx)>3?Math.sign(dx):0,y:0});
    }
    C.advance(s,.86);
    assert.ok(reversed && s.misses===0 && b.ventUntil>b.elapsed,difficulty+' '+x);
  }
});

test('K3 deploys once at 43%, preserves live ammunition and presents two moving weak points',ctx=>{
  baseDamage(ctx);
  const {s,b}=railFight('outrider'),core=b.parts[3];
  C.advance(s,.91);
  const fired=s.hazards.filter(h=>h.launched);
  T.hit(s,core,core.max*.56);
  assert.ok(!b.wings && fired.length && fired.length<s.hazards.length);
  T.hit(s,core,core.hp-core.max*.43);
  assert.ok(b.deployment && !b.siegeMode);
  assert.deepEqual(s.hazards,fired);
  const hp=core.hp, k=IronGame.K3, wings=b.wings;
  T.strike(s,core,100);
  assert.equal(core.hp,hp-28);
  const folded=k.muzzle(b,0);
  C.advance(s,.94);
  const mid=k.muzzle(b,0);
  s.mode='paused';C.advance(s,3);
  assert.deepEqual(k.muzzle(b,0),mid);
  s.mode='playing';C.advance(s,.96);
  const out=k.muzzle(b,0);
  assert.ok(out.x<mid.x && mid.x<folded.x && out.y>mid.y && mid.y>folded.y);
  assert.ok(b.siegeMode && !b.deployment && b.wings===wings);
  assert.equal(b.attack,'crossfire');
  const contact=G.hullContact(b,{x:out.x,y:out.y+80},out,1);
  assert.ok(contact.wing);
  T.strike(s,core,100,contact,contact);T.strike(s,core,100);
  assert.equal(core.hp,hp-28-135-38);
  assert.ok(!b.deployment && b.wings===wings);
});

test('K3 fires from each physical muzzle and leaves its core open after the closing salvo',ctx=>{
  baseDamage(ctx);
  const {s,b}=railFight(),core=b.parts[3];
  T.hit(s,core,core.max*.6);
  s.fire=s.player.safe=60;
  const moves=[],shots=new Set(),powers=new Set();
  for(let i=0;i<2600 && !(b.ventUntil>b.elapsed);i++){
    C.advance(s,1/120);
    const c=b.railCycle;
    if(!c?.shots)continue;
    if(moves.at(-1)!==c.move)moves.push(c.move);
    for(const h of c.shots){
      if(!h.launched){
        if(h.locked){
          const o=IronGame.K3.muzzle(b,h.wing);
          assert.ok(Math.hypot(h.x0-o.x,h.y0-o.y)<.01);
        }
        continue;
      }
      if(shots.has(h))continue;
      shots.add(h);powers.add(h.wing);
      assert.ok(h.locked && h.liveStep);
      assert.ok(Math.hypot(h.lastX-h.x0,h.lastY-h.y0)<.01);
      assert.ok(Math.abs(Math.atan2(h.x-h.lastX,h.y-h.lastY)-h.a)<1e-5);
    }
  }
  assert.deepEqual(moves,b.def.siegeMoves);
  assert.deepEqual(powers,new Set([0,1,null]));
  assert.equal(shots.size,5+4+9);
  assert.ok(b.ventUntil>b.elapsed);
  const hp=core.hp;T.strike(s,core,100);
  assert.equal(core.hp,hp-140);
});

test('K3 phase II attacks are gated and the developer menu can replay deployment from each entry',()=>{
  const s=C.start(P.load({}),{review:{stop:5,single:true,pace:1},seed:322});
  C.advance(s,4);
  const def=s.boss.def;
  for(const move of def.siegeMoves){
    s.mode='paused';
    assert.ok(C.seekAttack(s,s.boss.program.indexOf(move)));
    s.mode='playing';C.advance(s,1);
    assert.ok(s.boss.deployment && !s.hazards.length);
    C.advance(s,1.5);
    assert.ok(s.boss.siegeMode && s.boss.attack===move);
  }
  s.mode='paused';assert.ok(C.seekAttack(s,0));s.mode='playing';
  C.advance(s,.66);
  assert.ok(!s.boss.wings && s.boss.attack==='railShot');
  const freshBoss=railFight();
  for(let i=0;i<28;i++){
    T.clear(freshBoss.s);
    C.salvo(freshBoss.s,freshBoss.b);
    assert.ok(!def.siegeMoves.includes(freshBoss.b.attack));
  }
});

test('K3 siege sequence leaves a normal-speed dodge through all eight locks on each difficulty',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES))for(const x of [18,210,402]){
    const s=C.start({...P.load({}),difficulty},{practice:2,seed:9386});
    s.fire=60;C.advance(s,3.55);
    s.player.x=x;s.player.safe=0;
    const b=s.boss;
    T.hit(s,b.parts[3],b.parts[3].max*.6);
    let last=null,dest=x,locks=0;
    for(let i=0;i<1300 && !(b.ventUntil>b.elapsed);i++){
      const c=b.railCycle;
      if(c?.shots && c.h!==last && c.shots.some(h=>h.locked)){
        last=c.h;locks++;
        // Run toward the firing side to get behind the diverging fragments.
        const shift=c.move==='siege'?154:88;
        dest=c.move==='shatter'?(c.shots[0].wing?396:24):s.player.x+(s.player.x<210?shift:-shift);
      }
      const dx=dest-s.player.x;
      C.advance(s,1/60,{x:Math.abs(dx)>3?Math.sign(dx):0,y:0});
    }
    assert.ok(locks===8 && !s.misses && b.ventUntil>b.elapsed,difficulty+' '+x);
  }
});

test('스텔스 편대는 기체별 반사 등급만큼 펄스를 받아야 하며 잠금이 끝나면 피격되지 않는다',()=>{
  const s=C.start(P.load({}),{practice:R.rounds.findIndex(r=>r.id==='trident')});
  const radar=IronGame.Radar;
  s.fire=s.player.safe=90;
  C.advance(s,1.55);
  const [su,j,f]=s.boss.parts;
  assert.deepEqual(T.live(s),[]);
  const sp=s.sp;
  for(const p of [su,j,f]){
    T.strike(s,p,500);
    assert.equal(p.hp,p.max);
  }
  assert.ok(radar.scan(s));
  assert.deepEqual(T.live(s),[su]);
  assert.equal(radar.scan(s),false);
  C.advance(s,.44);radar.scan(s);
  assert.deepEqual(T.live(s),[su,j]);
  C.advance(s,.44);radar.scan(s);
  assert.deepEqual(T.live(s),[su,j,f]);
  assert.equal(s.sp,sp);
  C.advance(s,5.01);
  assert.deepEqual(T.live(s),[su,j]);
  T.strike(s,f,500);
  assert.equal(f.hp,f.max);
  T.strike(s,j,500);assert.ok(j.hp<j.max);
  C.advance(s,2.2);assert.deepEqual(T.live(s),[]);
});

test('스텔스 외피와 무장 잠금 공유, 미완료 탐색 만료, 일반기와 독립',()=>{
  const s=fresh(),radar=IronGame.Radar;
  s.waveSeed='usa_raptor_mid';s.hullHP=40000;
  const b=C.spawnBoss(s);
  b.age=1.4;C.locate(b);
  const ordinary=C.spawn(s,'fighter',54,191,{model:'f16'});
  const ghost=C.spawn(s,'fighter',92,191,{model:'f35c'});
  assert.deepEqual(T.live(s),[ordinary]);
  for(const p of b.parts){T.strike(s,p,700);T.hit(s,p,700);assert.equal(p.hp,p.max);}
  assert.ok(radar.scan(s));assert.deepEqual(T.live(s),[ordinary,ghost]);
  s.elapsed+=2.51;radar.scan(s);
  s.elapsed+=.44;radar.scan(s);
  assert.ok(!T.live(s).includes(b.parts[3]));
  s.mode='paused';s.elapsed+=.45;
  assert.equal(radar.scan(s),false);
  s.mode='playing';radar.scan(s);
  assert.ok(b.parts.every(p=>T.live(s).includes(p)));
  T.strike(s,b.parts[3],700);
  assert.ok(b.parts[3].hp<b.parts[3].max);
});

test('ISS 양쪽 렌즈의 광선이 실제 포구를 따르고 파괴 시 해당 빔만 중단된다',()=>{
  const s=C.start(P.load({}),{practice:R.rounds.findIndex(r=>r.id==='iss')});
  C.advance(s,3.98);
  const b=s.boss;
  s.player.safe=s.fire=40;
  b.deck=['curtain'];C.salvo(s,b);
  assert.equal(s.hazards.length,2);
  C.advance(s,.41);
  for(const h of s.hazards){
    assert.equal(h.x0,h.mount.x);
    assert.equal(h.y0,h.mount.y);
  }
  T.hit(s,b.parts[0],1e6);
  assert.equal(s.hazards.length,1);
  assert.equal(s.hazards[0].mount,b.parts[1]);
});

test('Su-57 단독전은 내부 무장 두 곳에서 경로를 예고하고 광폭에서 두 쌍의 요격탄을 쏜다',()=>{
  const s=fresh(),b=boss(s,'link_su57');
  b.deck=['cobra'];s.player.safe=s.fire=20;
  C.salvo(s,b);
  assert.deepEqual(s.hazards.map(h=>h.source),b.parts.slice(0,2));
  assert.notEqual(s.hazards[0].warn,s.hazards[1].warn);
  C.advance(s,.54);
  assert.ok(s.bullets.length && b.turn);
  T.clear(s);b.queue=[];b.deck=['rage'];C.salvo(s,b);
  assert.equal(b.rage.role,'vortex');
  assert.equal(s.hazards.filter(h=>h.kind==='intercept').length,4);
  assert.equal(b.queue.length,9);
});

test('B-21 → ISS → Su-57 keeps the orbital wave and blends into dawn after the station falls',()=>{
  assert.deepEqual(R.rounds.slice(10,13).map(r=>r.id),['usa_raider','iss','link_su57']);
  const s=C.start(P.load({}),{checkpoint:{after:'usa_raider',power:8,loop:1,sp:20,sortie:1}});
  s.fire=s.player.safe=80;
  assert.equal(s.waveSeed,'iss');
  assert.equal(s.space.passes.length,15);
  C.advance(s,32);
  const {time,origin}=s.space;
  assert.equal(s.boss.def.id,'iss');
  T.hit(s,s.boss.parts[3],1e7);T.hit(s,s.boss.parts[3],1e7);
  C.advance(s,2.41);
  assert.equal(s.waveSeed,'link_su57');
  assert.equal(s.blend.old.space.origin,origin);
  assert.ok(s.blend.old.space.exit>=time && !s.space && s.aloft);
  C.advance(s,3.26);
  assert.ok(!s.blend && s.enemies.length);
});

test('Retired Fury, X-37B and Rafale checkpoints recover the next playable wave with the latest gear',()=>{
  for(const [id,after,next] of [['usa_fury','usa_raider','iss'],['usa_x37b','iss','link_su57'],['link_rafale','iss','link_su57']]){
    assert.ok(!D.BOSSES[id] && !D.FLIGHT_PLANS[id] && !D.EQUIPMENT[id]);
    for(const difficulty of Object.keys(D.DIFFICULTIES)){
      const retired={after:id,loop:2,sortie:5,power:8,sp:82};
      for(const loop of [1,2,3]){
        const prior={...retired,after,loop,power:5,sp:43};
        const save=P.load({version:'12.9.3',difficulty,checkpoints:{[difficulty]:{[id]:retired,[after]:prior}}});
        const points=P.unlocked(save),gear=loop>2?prior:retired;
        assert.deepEqual(points,[{...gear,after}]);
        assert.deepEqual(P.unlocked(P.load(JSON.parse(JSON.stringify(save)))),points);
        const s=C.start(save,{checkpoint:points[0]});
        assert.deepEqual([s.waveSeed,s.loop,s.power,s.sp,s.sortie],[next,gear.loop,gear.power,gear.sp,gear.sortie]);
      }
    }
  }
});

test('An older X-37B clear cannot overwrite a later Rafale clear on the same lap',()=>{
  const point=(after,sp)=>({after,sp,loop:2,sortie:3,power:9});
  const save=P.load({version:'12.9.3',checkpoints:{standard:{
    link_rafale:point('link_rafale',67),usa_x37b:point('usa_x37b',91),iss:point('iss',25)
  }}});
  assert.deepEqual(P.unlocked(save),[point('iss',67)]);
  assert.equal(C.start(save,{checkpoint:P.unlocked(save)[0]}).waveSeed,'link_su57');
});

test('wave drills play the real formations, including the ISS orbital pass, then stop before the boss',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const save=P.load({difficulty}),snapshot=JSON.stringify(save);
    for(const [practice,round] of R.rounds.entries()){
      const options={practice,waveDrill:{seed:451200+practice,power:4,sp:20}};
      const s=C.start(save,options),copy=C.start(save,options);
      assert.ok(s.practice && !s.review && s.phase==='wave' && !s.boss);
      assert.deepEqual([s.power,s.sp,s.lives,s.waveLength,s.waveSeed],[4,20,3,round.span,round.id]);
      assert.equal(s.seed,options.waveDrill.seed);
      assert.deepEqual(s.plan,copy.plan);
      if(round.sky==='orbit'){
        assert.ok(s.space.passes.length && !s.space.cursor);
        assert.deepEqual(s.space.passes,copy.space.passes);
      }else assert.ok(s.plan.length);
      s.player.safe=60;
      C.advance(s,round.span+2);
      assert.ok(s.stage.spawned>0 && s.mode==='result' && s.victory,round.id);
      assert.ok(!s.boss && !s.arrival && !s.cleared && !s.checkpointPending);
      P.record(save,s);
    }
    assert.equal(JSON.stringify(save),snapshot);
  }
});
test('wave drill settings, attack input and loss stay separate from spectator and boss practice',()=>{
  const save=P.load({}),waveDrill={seed:123456,power:10,sp:150};
  const s=C.start(save,{practice:0,waveDrill});
  assert.deepEqual(s.plan,C.start(save,{seed:waveDrill.seed}).plan);
  assert.equal(s.sp,150);
  assert.equal(s.power,10);
  assert.equal(C.start(save,{practice:0}).phase,'approach');
  assert.throws(()=>C.start(save,{waveDrill}),RangeError);
  assert.throws(()=>C.start(save,{practice:5,waveDrill:{...waveDrill,power:11}}),RangeError);
  C.advance(s,3,{x:1,y:0});
  assert.ok(s.player.x>D.WIDTH/2 && s.stage.spawned>0 && s.kills+s.shots.length+(s.ray?1:0)>0);
  s.player.safe=0;s.lives=1;
  T.damagePlayer(s);
  assert.deepEqual(s.waveHits,[s.elapsed]);
  C.advance(s,3);
  assert.ok(s.mode==='result' && !s.victory);
});

test('J-20 starts with three returns. The first available ping counts and the second cancels only the follow-up',()=>{
  for(const start of [30,147,150]){
    const s=C.start(P.load({}),{practice:5,seed:34});
    s.sp=start;s.fire=20;
    while(s.phase==='approach')C.advance(s,1/120);
    const b=s.boss,r=IronGame.Radar;
    assert.equal(b.attack,'veil');
    assert.deepEqual(r.contacts(s),[b]);
    assert.ok(r.scan(s) && !r.canHit(s,b) && !r.scan(s));
    C.advance(s,.55);
    assert.ok(r.scan(s) && r.canHit(s,b));
    assert.equal(s.sp,Math.min(150,start+10));
    assert.equal(b.dragon.refund,s.sp-start);
    assert.equal(s.hazards[0].dragon,'chase');
    C.advance(s,1.58,{x:-1,y:0});
    assert.ok(b.dragon.closed && !s.hazards.some(h=>h.dragon==='coil'));
  }
});

test('J-20 late locks cannot stop the crossing salvo. A lost bay cancels its missile only before launch',()=>{
  const s=C.start(P.load({}),{practice:5,seed:34});
  s.fire=s.player.safe=20;s.sp=0;
  C.advance(s,5.46);
  const b=s.boss,missiles=s.hazards.filter(h=>h.dragon==='coil');
  assert.equal(missiles.length,2);
  acquire(s);
  assert.equal(s.sp,0);
  const [left,right]=missiles;
  assert.equal(left.wire,-right.wire);
  for(const h of missiles){
    const [u,v]=b.def.ports[h.source.index],c=Math.cos(b.bank),d=Math.sin(b.bank);
    assert.ok(Math.abs(h.x0-(b.x+u*b.width*c-v*b.height*d))<.01);
    assert.ok(Math.abs(h.y0-(b.y+u*b.width*d+v*b.height*c))<.01);
  }
  T.hit(s,left.source,1e6);
  C.advance(s,.81);
  assert.ok(!s.hazards.includes(left) && right.launched);
  T.hit(s,right.source,1e6);
  const travel=right.travel;
  C.advance(s,.18);
  assert.ok(s.hazards.includes(right) && right.travel>travel);
});

test('J-20 armor break finishes the current pass and starts a tighter Dragon Storm',()=>{
  const s=C.start(P.load({}),{practice:5,seed:2});
  s.player.safe=s.fire=20;
  C.advance(s,3.46);
  const b=s.boss,opening=b.dragon;
  acquire(s);
  T.hit(s,b.parts[3],b.parts[3].max*.60);
  C.advance(s,1);
  assert.equal(b.dragon,opening);
  C.advance(s,3);
  assert.ok(b.ragedExposed && b.attack==='rage' && b.dragon.cutoff<opening.cutoff);
  assert.ok(!IronGame.Radar.canHit(s,b) && s.hazards.some(h=>h.dragon==='gate'));
});

test('J-20 all four attacks allow ordinary lateral evasion without radar, invulnerability or skills',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES))for(const [move,wait,side] of [
    ['veil',96,1],['hounds',0,-1],['bank',0,1],['rage',48,1]
  ]){
    const s=C.start({...P.load({}),difficulty},{practice:5,seed:331});
    const b=C.spawnBoss(s);
    b.age=1.15;C.locate(b);
    s.fire=22;s.player.safe=0;
    b.deck=[move];b.exposed=true;C.salvo(s,b);b.timer=20;
    const seen=new Set();
    // Bait the initial sighting, reverse through the gap, exit on the far side.
    for(let i=0;i<310;i++){
      const offset=i<wait?0:i<wait+39?-170:i<wait+80?0:176;
      const dx=210+side*offset-s.player.x;
      C.advance(s,1/60,{x:Math.abs(dx)>4?Math.sign(dx):0,y:0});
      for(const h of s.hazards)if(h.launched)seen.add(h.dragon);
    }
    assert.equal(seen.size,move==='rage'?3:2);
    assert.deepEqual([s.misses,s.hazards.length],[0,0],difficulty+' '+move);
  }
});

test('포드함 다음은 F-22 편대와 보스이며 구형 MiG-31 기록은 장비를 유지한다',()=>{
  const ids=R.rounds.map(r=>r.id);
  assert.deepEqual(ids.slice(6,9),['usa_ford','usa_raptor_mid','usa_blackbird']);
  assert.ok(!ids.includes('link_foxhound') && !D.BOSSES.link_foxhound);
  const old={after:'link_foxhound',loop:2,sortie:4,power:9,sp:72};
  const ford={...old,after:'usa_ford',power:7,sp:42};
  for (const difficulty of Object.keys(D.DIFFICULTIES)){
    const save=P.load({difficulty,checkpoints:{[difficulty]:{usa_ford:ford,link_foxhound:old}}});
    const points=P.unlocked(save);
    assert.deepEqual(points,[{...old,after:'usa_ford'}]);
    assert.deepEqual(P.unlocked(P.load(JSON.parse(JSON.stringify(save)))),points);
    const s=C.start(save,{checkpoint:points[0]});
    assert.deepEqual([s.waveSeed,s.phase,s.loop,s.sortie,s.power,s.sp],['usa_raptor_mid','wave',2,4,9,72]);
    s.player.safe=s.fire=40;
    C.advance(s,s.waveLength+1);
    assert.equal(s.phase,'approach');
    C.advance(s,s.arrival.duration);
    assert.equal(s.boss.def.id,'usa_raptor_mid');
  }
  const read=legacy=>P.unlocked(P.load({checkpoints:{standard:{usa_ford:ford,link_foxhound:legacy}}}));
  assert.deepEqual(read({...old,loop:1}),[ford]);
  assert.deepEqual(read({...old,sp:151}),[ford]);
});

test('호넷 격파 기록은 랩터 다음 SR-71 추격전으로 이어지고 구버전 두 지점을 함께 이전한다',()=>{
  assert.ok(!D.BOSSES.link_hornet && roundIndex('link_hornet')===-1);
  const old={after:'link_hornet',loop:2,sortie:7,power:9,sp:76};
  const raptor={...old,after:'usa_raptor_mid',power:7,sp:12};
  const mig={...old,after:'link_foxhound',sp:55};
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const load=legacy=>P.load({difficulty,checkpoints:{[difficulty]:{
      link_hornet:legacy,usa_raptor_mid:raptor,link_foxhound:mig
    }}});
    const save=load(old),points=P.unlocked(save);
    assert.deepEqual(points,[{...old,after:'usa_raptor_mid'},{...mig,after:'usa_ford'}]);
    assert.deepEqual(P.unlocked(P.load(JSON.parse(JSON.stringify(save)))),points);
    assert.deepEqual(P.unlocked(load({...old,loop:1}))[0],raptor);
    assert.deepEqual(P.unlocked(load({...old,sp:151}))[0],raptor);
    const s=C.start(save,{checkpoint:points[0]});
    assert.deepEqual([s.waveSeed,s.phase,s.loop,s.sortie,s.power,s.sp],['usa_blackbird','wave',2,7,9,76]);
    s.player.safe=s.fire=40;
    C.advance(s,s.waveLength+1);
    assert.equal(s.phase,'approach');
    C.advance(s,s.arrival.duration/s.entryRate);
    assert.equal(s.boss.def.id,'usa_blackbird');
    assert.equal(s.boss.pursuit.phase,'evade');
  }
});

test('14 F-47 flyby precedes 15 Triad and 16 Air Force One in drills and continuous flight',()=>{
  const ids=['usa_f47','trident','usa_af1'];
  assert.deepEqual(R.rounds.slice(13).map(r=>r.id),ids);
  const save=P.load({});
  for(const [n,id] of ids.entries()){
    const practice=n+13;
    for(const opts of [{practice},{review:{stop:practice*2+1,single:true}},
      {practice,waveDrill:{seed:12345,power:9,sp:20}}]){
      const s=C.start(save,opts);
      assert.equal(s.waveSeed,id);
      if(opts.waveDrill)assert.equal(s.phase,'wave');
      else if(n===0)assert.equal(s.phase,'flyby');
      else if(n===1)assert.ok(s.boss.trio);
    }
    const point={after:['link_su57','usa_f47','trident'][n],loop:1,power:10,sp:20,sortie:5};
    assert.equal(C.start(save,{checkpoint:point}).waveSeed,id);
  }
});

test('Pre-12.9.3 saves still face an unbeaten F-47 and keep the final unlocked after both clears',()=>{
  const tri={after:'trident',loop:2,sortie:5,power:9,sp:71};
  const jet={after:'usa_f47',loop:2,sortie:5,power:10,sp:12};
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const load=points=>P.load({version:'12.9.2',difficulty,checkpoints:{[difficulty]:points}});
    const launch=save=>C.start(save,{checkpoint:P.unlocked(save)[0]});
    const first=load({trident:tri}),both=load({trident:tri,usa_f47:jet});
    for(const [save,id,gear] of [[first,'usa_f47',tri],[both,'usa_af1',jet],
      [load({trident:tri,usa_f47:{...jet,loop:1}}),'usa_f47',tri]]){
      const s=launch(save);
      assert.deepEqual([s.waveSeed,s.loop,s.sortie,s.power,s.sp],[id,gear.loop,gear.sortie,gear.power,gear.sp]);
      assert.deepEqual(P.unlocked(P.load(JSON.parse(JSON.stringify(save)))),P.unlocked(save));
    }
    const state=launch(first);
    state.checkpointPending=jet;
    assert.ok(P.checkpoint(first,state));
    assert.equal(launch(P.load(JSON.parse(JSON.stringify(first)))).waveSeed,'trident');
  }
});
