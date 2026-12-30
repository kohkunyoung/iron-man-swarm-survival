'use strict';
// Repeatable pressure comparison, deliberately separate from the full-game
// steering test. No damage, firing, W, grazing, or chasing drops. Twelve
// observation lanes on each of three rows. The player moves one step toward
// the nearest clear lane whenever a live threat reaches the current one.
// A "move" is demand for an evasive input, not a hit or a measured win rate.
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
global.window=global;
global.document={addEventListener(){}};
const root=process.argv[2]||resolve(__dirname,'..');
for (const f of ['data','missions','atlas','progression','audio','tactics','arsenal','roster',
                 'abilities','operations','onslaught','formations','passage','orbital','crisis','campaign'])
  require(resolve(root,'js',f+'.js'));
const {Data:D,Campaign:C,Tactics:T,Progression:P,Arsenal:G}=IronGame;
const sectors=D.CHAPTERS.find(c=>c.code==='USA').sectors;
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length;
const trials=24,seconds=42,hz=30;
function simulate(id,branch,trial,difficulty) {
  let seed=trial*10000+24;
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const s=C.start(P.load({selectedSuit:'kizaru',selectedStage:1,cutIns:false,difficulty}));
  if (branch) {
    s.review=true;s.reviewed=[];
    C.jump(s,C.reviewRoute?C.reviewRoute(s.map).findIndex(t=>t.branch===branch):branch*4);
    s.review=false;s.midDefeated=!D.BOSSES[id].mid;
  }
  s.waveSeed=id;s.clock=s.mission=0;s.pace=1;
  s.player.safe=s.fire=seconds+2;
  const b=C.spawnBoss(s,id),p=s.player;
  // Exercise the full combat branch even when a test lane coincides with a LINK ring.
  const contact=IronGame.Crisis.witnesses[id];
  if (contact) s.story.attempted.push(contact.key);
  b.age=1.3;b.timer=.48;b.exposed=trial%2===0;
  C.locate(b);
  const lanes=Array.from({length:12},(_,i)=>({x:(.07+.08*i)*D.WIDTH,y:D.HEIGHT*(.71+.07*(trial%3))}));
  p.x=lanes[(trial*3+2)%12].x;p.y=lanes[0].y;
  function danger(o,h) {
    if (h.launched && !h.fired && D.flightContact(h)) return T.distance(o,h)<15;
    if (!h.fired || !h.radius) return false;
    const at={x:h.x1,y:h.y1};
    const d=h.line || h.kind==='carrier'?G.separation({x:h.x0,y:h.y0},at,o):T.distance(o,at);
    return d<=h.radius+9;
  }
  let cooldown=0,inputs=0,closed=0;
  for(let i=0;i<seconds*hz;i++) {
    C.advance(s,1/hz);
    assert.ok(s.mode==='playing' && s.phase==='boss' && !s.shots.length,id);
    if (b.turnCut) continue;
    for (const entity of [...s.enemies,...s.bullets,...s.hazards]) {
      if (!Number.isFinite(entity.x??entity.x0) || !Number.isFinite(entity.y??entity.y0) ||
          (entity.heading!=null && !Number.isFinite(entity.heading)) ||
          (entity.bank!=null && !Number.isFinite(entity.bank)))
        throw Error(id+' invalid '+entity.kind+' pose in '+b.attack);
    }
    const near=s.bullets.filter(t=>Math.abs(t.y-p.y)<25);
    const hot=o=>near.some(t=>T.distance(t,o)<t.r+11)||s.hazards.some(t=>danger(o,t));
    if (--cooldown>0 || !hot(p)) continue;
    const aim=p.x+(p.x<65 || p.x<330 && trial%2?65:-65);
    const next=lanes.filter(o=>Math.abs(o.x-p.x)>45 && !hot(o))
      .sort((u,v)=>Math.abs(u.x-aim)-Math.abs(v.x-aim))[0];
    if (next) { p.x=next.x;inputs++; }
    else closed++;
    cooldown=.3*hz;
  }
  return {inputs,closed};
}
const original=Math.random;
try {
  for (const mode of Object.keys(D.DIFFICULTIES)) {
    const stats=sectors.map((sector,branch)=>{
      const bosses=D.encounters?D.encounters(sector):[sector.midboss,sector.boss,sector.encore].filter(Boolean);
      const average=bosses.map(id=>{
        const samples=Array.from({length:trials},(_,i)=>simulate(id,branch,i,mode));
        console.log(mode,id,mean(samples.map(r=>r.inputs)).toFixed(2),'blocked',mean(samples.map(r=>r.closed)).toFixed(2));
        return mean(samples.map(r=>r.inputs));
      });
      return mean(average);
    });
    console.log(mode,'STAGES',stats.map(v=>v.toFixed(2)).join(' '));
    if (!process.argv[2]) for(let i=1;i<stats.length;i++)
      assert.ok(stats[i]>stats[i-1],mode+' pressure dropped entering '+sectors[i].title);
  }
} finally {Math.random=original;}
