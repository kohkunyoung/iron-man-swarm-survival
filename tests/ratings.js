'use strict';
// Observe actual fire before each first duel. Compare a fixed shot and
// identical attack card alongside it, controlling for different schedules.
const assert=require('node:assert/strict');
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','missions','atlas','progression','audio','tactics','arsenal','roster','abilities','operations','onslaught','formations','passage','orbital','crisis','campaign']) {
  require('../js/'+file+'.js');
}
const {Data:D,Campaign:C,Progression:P}=IronGame;
const report=[];
const random=Math.random;
const series=new Map();
function measure(selectedStage,map) {
  let seed=1945;
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const s=C.start(P.load({selectedStage,difficulty:'standard'}));
  s.fire=s.player.safe=s.waveLength+1;
  const bullets=new Set();
  let peak=0;
  for (let tick=0;tick<120*s.sector.midAt-1;tick++) {
    C.advance(s,1/120);
    for (const b of s.bullets) bullets.add(b);
    peak=Math.max(peak,s.bullets.length);
  }
  assert.ok(peak>0 && s.hazardCount>0 && s.phase==='wave',map.code);
  s.bullets=[];
  const boss=C.spawnBoss(s,'kor_aegis');
  boss.age=1.3;
  C.locate(boss);
  boss.deck=['rake'];
  C.salvo(s,boss);
  const {vx,vy}=s.bullets[0];
  const stats={speed:Number(Math.hypot(vx,vy).toFixed(2)),interval:Number(boss.timer.toFixed(3))};
  if (series.has(map.stars)) assert.deepEqual(stats,series.get(map.stars));
  series.set(map.stars,stats);
  report.push({mission:map.code,stars:map.stars,observed:bullets.size,peak,...stats});
}
try {
  for (const [i,map] of D.CHAPTERS.entries()) measure(i,map);
} finally { Math.random=random; }
assert.equal(report.length,43);
let prior;
for (const [stars,stats] of [...series].sort((a,b)=>a[0]-b[0])) {
  if (prior) assert.ok(stats.speed>prior.speed && stats.interval<prior.interval,stars+' stars');
  prior=stats;
}
console.table(report);
