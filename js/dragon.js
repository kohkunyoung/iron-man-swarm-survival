'use strict';
// The false returns exist only on the scope. All weapons, targeting and
// damage stay on the one airframe and its three internal weapon stations.
window.IronGame.Dragon=(function({Data:D,Tactics:T,Audio:A}){
  const {sin,cos,PI}=Math;
  const sat=x=>T.clamp(x,0,1);
  const ease=x=>sat(x)**2*(3-2*sat(x));
  function launch(s,b,move,payload){
    const rage=move==='rage',ghost=rage||move==='veil',hard=b.exposed;
    const sign=b.x>D.WIDTH/2?-1:1;
    const cutoff=(rage?1.67:2.04)-.055*s.threat;
    const end=rage?4.79:ghost?3.85:move==='hounds'?3.57:3.34;
    const a=b.dragon={move,age:0,sign,ghost,cutoff,end,slot:b.rand()<.5?-1:1};
    b.timer=end+.25;
    if(rage){
      b.rage={role:'dragon',at:b.elapsed,end:b.elapsed+end};
      A.overdrive(b.def,'charge');
    }
    const keel=b.parts[3];
    // Launch coordinates track the door until release. The sighting is
    // sampled only when that particular pair starts its warning.
    function pair(style,delay,side=1){
      const mark=T.sight(s),w=D.WIDTH,h=D.HEIGHT;
      const clampX=x=>T.clamp(x,31,w-31),clampY=y=>T.clamp(y,85,h-33);
      const gap=T.clamp(mark.x+side*w*.21,w*.23,w*.77);
      const rails=b.parts.slice(0,2).filter(p=>!p.dead);
      const mounts=style==='chase'||!rails.length?[keel]:rails;
      for(const p of mounts){
        const d=p===keel?side:p.index?1:-1;
        const q=payload(s,'intercept',p,delay+(d===side?.12:0));
        p.releaseAt=b.elapsed+q.warn;
        q.dragon=style;q.arc=0;q.radius=hard?37:33;
        q.flight=(hard?.82:.96)-s.threat*.022;
        q.y1=clampY(mark.y);
        if(style==='gate'){
          // The outer pair folds inward without covering the escape seam.
          q.x1=clampX(gap+d*w*.181);
          q.bend=d*w*.126;q.y1=clampY(mark.y-21);
        }else if(style==='coil'){
          q.x1=clampX(mark.x-d*35);
          q.wire=d*w*.213;q.bend=0;q.flight+=.38;
        }else{
          q.x1=clampX(mark.x);
          q.bend=d*w*.105;
          q.radius=style==='chase'?45:35;
        }
      }
      A.signature('dragonBay');
    }
    // Each scheduled order is owned by the live boss. Clearing the queue
    // cannot recall missiles already tracking through the water vapour.
    const at=(delay,emit)=>b.queue.push({part:keel,delay,emit});
    if(ghost){
      b.lockUntil=b.echoUntil=0;b.echoes=0;
      A.signature('dragonSplit');
      if(rage)pair('gate',.87,sign);
      at(cutoff,()=>{
        a.closed=true;
        if(a.found==null){
          pair('coil',.79,sign);
          A.signature('dragonMiss');
        }
      });
      if(rage)at(cutoff+.66,()=>pair('chase',.89,-sign));
      else at(.29,()=>pair('chase',.84,sign));
    }else if(move==='hounds'){
      // Stagger the sightings. Holding the old line avoids the first
      // sweep but leaves the pilot in the second interceptor's path.
      pair('chase',.77,sign);
      at(.79,()=>pair('chase',.74,-sign));
      at(1.51,()=>pair('gate',.73,sign));
    }else{
      pair('coil',.87,sign);
      at(1.4,()=>pair('chase',.76,-sign));
    }
  }
  function resolve(s,b){
    const a=b.dragon;
    if(!a?.ghost || a.closed || a.found!=null)return;
    a.found=a.age;
    a.refund=Math.min(10,D.SP_CAP-s.sp);
    s.sp+=a.refund;
    A.signature('dragonBreak');
  }
  function tick(b,dt){
    const a=b.dragon;
    if(!a)return;
    const prev=a.age;
    a.age+=dt;
    if(prev<.66 && a.age>=.66)A.signature('dragonPass');
    if(a.age>=a.end)b.dragon=null;
  }
  // Normalized tracks give the same turn on narrow and wide fields.
  // Both the hit mask and every bay are transformed by Operations.locate.
  function pose(b){
    const a=b.dragon;
    if(!a)return;
    const t=a.age,k=ease(t/(a.ghost?.48:.67))*ease((a.end-t)/.91),d=a.sign;
    const w=D.WIDTH,turn=a.move==='bank';
    const phase=ease((t-.67)/(a.end-1.58));
    const lane=a.ghost?a.slot*cos(PI*ease((t-a.cutoff)/1.23)):d*cos(phase*PI);
    const scale=1-k*(a.ghost?.51:turn?.27:.2);
    b.width*=scale;b.height*=scale;
    b.x+=k*(w*(.5+lane*(a.ghost?.302:.235))-b.x);
    b.y+=k*(D.HEIGHT*(.212+sin(phase*PI)*(turn?.17:.072))-b.y);
    b.bank+=k*(lane*(turn?.68:.31)-b.bank);
  }
  return {launch,tick,pose,resolve};
})(window.IronGame);
