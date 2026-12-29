'use strict';
// Compare the opening wave at the default 420×740 logical resolution.
// Keep the pilot stationary, invulnerable and unable to remove enemy units.
global.window=global;
global.document={addEventListener() {}};
for (const file of ['data','progression','audio','tactics','arsenal','abilities','campaign']) {
  require('../js/'+file+'.js');
}
const {Data:D,Campaign:C,Progression:P}=IronGame;
const report=[];
for (const [selectedStage,map] of D.CHAPTERS.entries()) {
  if (map.sectors) continue; // The US starts its first duel after just 12 seconds.
  const s=C.start(P.load({selectedStage,selectedSuit:'kizaru',difficulty:'standard'}));
  s.fire=s.player.safe=s.waveLength+1;
  const bullets=new Set();
  let peak=0;
  for (let tick=0;tick<120*s.waveLength;tick++) {
    C.advance(s,1/120);
    for (const b of s.bullets) bullets.add(b);
    peak=Math.max(peak,s.bullets.length);
  }
  const boss=C.spawnBoss(s);
  boss.age=1.3;
  C.locate(boss);
  const before=boss.timer;
  C.salvo(s,boss);
  report.push({mission:map.code,stars:map.stars,observed:bullets.size,peak,
    intervalSeconds:Number((boss.timer-before).toFixed(3))});
}
console.table(report);
