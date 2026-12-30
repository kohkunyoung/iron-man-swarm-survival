'use strict';
// Headless input-only route. Sweep all 22 flights with either a combat loadout
// or P1, no refits and no banked SP at every restart, on each difficulty.
// The player observes the current board only. No time jumps or damage edits.
const assert=require('node:assert/strict');
global.window=global;
global.document={addEventListener(){}};
for(const file of ['data','missions','atlas','progression','audio','tactics','arsenal','roster','abilities',
  'operations','onslaught','formations','passage','orbital','crisis','campaign','earth-story','earth-reel',
  'earth-sound','earth-flight'])require('../js/'+file);

let passed=0;
const {EarthFlight:F,EarthStory:S,Progression:P,Data:D}=IronGame;
const flights=S.nodes.filter(n=>n.kind==='fly');
for(const difficulty of Object.keys(D.DIFFICULTIES)){
  for(const weak of [false,true]){
    const carry={power:1,sp:0,mods:weak?[]:['flux','focus','wake']};
    let damage=0,clock=0,streakMax=0,peakBullets=0;
    for(const n of flights){
     const s=F.create(P.load({difficulty}),n,weak?{power:1,sp:0}:carry);
     let streak=0;
     for(let i=0;i<120*205 && !s.outcome;i++){
       const t=s.time,p=s.player,b=s.boss;
       const arm=s.pad?.arms.find(o=>!o.dead);
       const select=b?.parts?.find(o=>o.index<3 && !o.dead && o.index!==2);
       let q={x:select?.x||s.boss?.x||arm?.x||s.enemies.find(e=>e.path==='leader')?.x||210,y:563};
       if(s.cargo)q=s.caught?s.dock:s.cargo;
       if(s.marks.length)q=s.marks.find(m=>!m.at)||s.gather||{x:218,y:552};
       if(s.node.wave)q.x=210+Math.sin(t*1.56)*126;
       if(b?.cast?.method===3)q.x=b.cast.gap;
       if(!s.cargo && !s.marks.length&& !s.grid){
         if(s.items?.length&& !(s.pad || b)) {
           const drop=s.items.filter(o=>o.y>423&&Math.abs(o.x-p.x)<95).sort((a,b)=>b.y-a.y)[0];
           if(drop)q={x:drop.x,y:drop.y};
         }
         if(!p.safe && b?.cast?.method!==3) {
           let best=1e6,move=q;
           for(let j=-3;j<=3;j++) {
             const x=Math.min(390,Math.max(27,p.x+j*30)),y=556+24*Math.sin(t*3.4);
             let cost=Math.abs(x-q.x)*.75+Math.abs(x-p.x)*.11;
             for(const f of s.fields){
               if(f.age+.5<f.delay||f.age>f.delay+f.duration)continue;
               const pt=F.fieldPoint(f,Math.min(1,Math.max(0,(y-f.a.y)/(f.z.y-f.a.y))));
               if(Math.abs(pt.x-x)<36+f.r)cost+=1200/(1+Math.max(0,Math.abs(pt.x-x)-f.r-12));
             }
             for(const o of s.bullets){
               if(o.y<y-96||o.y>y+46)continue;
               const advance=(y-o.y)/(o.vy||1);
               if(advance<-.1 || advance>.5)continue;
               const sep=Math.abs(o.x+o.vx*advance-x);
               if(sep<28)cost+=800/Math.max(1,sep-8);
             }
             if(cost<best){best=cost;move={x:cost<24?q.x:x,y};}
           }
           q=move;
         }
       }
       const cap=Math.max(1,Math.hypot(q.x-p.x,q.y-p.y)/2.53);
       F.move(s,(q.x-p.x)/cap,(q.y-p.y)/cap);
       if((b?.opening || s.pad || n.wave && s.time>8 || n.id==='leaders' && s.time>1) && F.canCast(s,3))F.use(s,3);
       if((s.pad || b?.opening) && !s.ultimateTime && s.sp<40 && F.canCast(s,0) && i%17===0)F.use(s,0);
       if((s.bullets.length>=13||s.pad) && !s.ultimateTime && F.canCast(s,1)&&s.sp<40)F.use(s,1);
       if(p.safe && !s.finish){
         streak++;streakMax=Math.max(streakMax,streak);
       }else streak=0;
       if(streak>3000)throw Error(n.id+' >25 uninterrupted seconds');
       F.advance(s,1/120);
       peakBullets=Math.max(peakBullets,s.bullets.length);
     }
     assert.equal(s.outcome,'won',difficulty+' '+(weak?'P1':'carried')+' '+n.id+' '+s.reason);
     passed++;
     const missed=s.misses||0;
     damage+=missed;clock+=s.time;
     carry.power=s.power;carry.sp=s.sp;
    }
    console.log(difficulty,weak?'P1':'kit',damage,'hits,',clock.toFixed(1),'s,',peakBullets,'bullets,',
      (streakMax/120).toFixed(2),'s longest protection');
  }
}
assert.equal(passed,132);
console.log('FLIGHTS OK',passed);
