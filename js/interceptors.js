'use strict';
// Three independent airframes share one encounter slot with the assembled hull.
// A broken weapons link leaves a flyable donor, never a wreck or a checkpoint.
window.IronGame.Interceptors=(function({Data:D,Audio:A,Tactics:T,Score}) {
  const specs=[
    {kind:'jet',name:'SU-57',hull:'felon',color:'#ff9764',ratio:549/579,span:120,load:.20,rack:[.19,.144]},
    {kind:'jet',name:'J-20',hull:'link_j20',color:'#5ef9e0',ratio:560/617,span:111,load:.19,rack:[.115,.21]},
    {kind:'jet',name:'F-22',hull:'usa_raptor',color:'#92c8ff',ratio:592/800,span:96,load:.18,rack:[.116,.13]}
  ];
  const tau=2*Math.PI,program=['triangulation','vectorFan','canardSalvo','ghostLance'];
  const ease=x=>{x=T.clamp(x,0,1);return x*x*(3-2*x);};
  const mix=(a,b,u)=>a+(b-a)*u;
  function start(s,skip=0){
    const parts=specs.map((def,index)=>{
      const max=Math.round(s.hullHP*def.load);
      return {def,index,part:'ace',max,hp:max,flash:0,r:18,ports:[{}],racks:[{},{}],alpha:1};
    });
    const b=s.boss={def:D.BOSSES.trident,trio:true,mid:true,tempo:s.tempo,parts,age:0,elapsed:0,round:0,
      x:D.WIDTH/2,y:0,program,skims:0,cycle:skip,next:2.08,side:s.review?1:s.rand()<.5?1:-1,
      max:parts.reduce((sum,p)=>sum+p.max,0),left:3};
    b.hp=b.max;
    s.entryMiss=s.misses;s.phase='boss';s.clock=0;s.arrival=null;
    position(b);
    A.signature('tailwind');
  }
  function pose(p){return {x:p.x,y:p.y,r:p.bank,w:p.width};}
  // The body, the actual launch rail and the warning all use the same transform.
  function position(b){
    const W=D.WIDTH,H=D.HEIGHT,t=b.elapsed;
    const radius=Math.min(W*.313,H*.24);
    const beat=Math.max(0,(t-3.60)/3.08);
    const turn=(Math.floor(beat)+ease(beat%1*2.18))*tau/3*b.side;
    for(const p of b.parts){
      const k=p.index,side=k-1;
      const u=ease((t-[.06,.21,0][k])/1.36);
      const angle=turn+side*tau/3+.125*Math.sin(t*1.57);
      const sx=Math.sin(angle),sy=Math.cos(angle);
      const attack=(!p.dead && p.volley)?Math.sin(Math.PI*ease((t-p.volley.at)/1.14)):0;
      const width=p.def.span*Math.min(W/420,1.22);
      const entryX=W/2+side*(W*.5+width);
      p.x=mix(entryX,W/2+radius*sx,u);
      p.y=mix(side?H*.30:-width,H*(.279+.118*sy+.018*Math.sin(2.18*t+k)) + attack*19,u);
      p.bank=mix(side*1.04,.21*sx-.12*Math.cos(beat*tau)*sy,u);
      p.width=width*(.65+.35*u)*(.95+.057*sy+.045*attack);
      if(p.dead){
        const v=ease((t-p.out)/.94);
        p.x=mix(p.from.x,W/2+side*radius*.85,v);
        p.y=mix(p.from.y,64+7*Math.sin(t*2+k),v);
        p.bank=mix(p.from.r,side*.06,v);
        p.width=mix(p.from.w,width*.48,v);
        p.alpha=1-v*.52;
      }else if(k===2){
        const cloak=ease((beat%1)*7)*ease((.58-beat%1)*7);
        p.alpha=1-.68*cloak;
      }
      p.height=p.width/p.def.ratio;
      const c=Math.cos(p.bank),sn=Math.sin(p.bank);
      p.ports[0].x=p.x;p.ports[0].y=p.y;
      p.racks.forEach((o,i)=>{
        const x=(i*2-1)*p.width*p.def.rack[0],y=p.height*p.def.rack[1];
        o.x=p.x+x*c-y*sn;o.y=p.y+x*sn+y*c;
      });
    }
    const lead=b.parts.find(p=>!p.dead);
    if(lead){b.x=lead.x;b.y=lead.y;}
  }
  function disable(s,p){
    const b=s.boss;
    p.hp=0;p.out=b.elapsed;p.from=pose(p);p.volley=null;
    b.left--;
    A.playLayerBreak();
    T.effect(s,'spark',p.x,p.y,p.def.color,48,.42);
    T.effect(s,'wave',p.x,p.y,p.def.color,82,.54);
    if(!s.review){
      Score.add(s,1800,true);
      if(b.left===1)T.drop(s,'SP',p.x,p.y);
    }
    if(!b.left){
      b.hp=0;b.linkAt=b.elapsed;
      s.retreat=true;s.shots=[];s.ray=null;
      T.clear(s);A.signature('crosslink');
    }
  }
  function paintLock(s,p,at,cross){
    const mark=T.sight(s);
    p.volley={at,cross,step:0,mark:{x:mark.x,y:mark.y}};
    if(p.index===2)A.playEnemyLockOn();
  }
  // Lock the launch bearing to the last fix. Only missiles steer in flight.
  function plan(p,v){
    const i=v.step;
    if(p.index===0)return {sides:[0,1],arc:[.115],type:'rocket',speed:246,gap:.36,n:v.cross?1:2};
    if(p.index===1)return {sides:[i%2],arc:[.28],type:'rocket',speed:204,gap:.26,n:v.cross?2:4};
    return {sides:[0],arc:[0],type:'aim',speed:378,gap:.105,n:v.cross?2:4};
  }
  function bearing(p,v,side){
    const o=p.racks[side];
    const a=Math.atan2(v.mark.y-o.y,v.mark.x-o.x);
    const bias=p.index===0?(v.step ? .075 : .018):0;
    return a+(side*2-1)*bias;
  }
  function volley(s,p,b,fire){
    const v=p.volley,shot=plan(p,v);
    if(b.elapsed<v.at+.67+v.step*shot.gap)return;
    let launched=false;
    for(const i of shot.sides){
      const o=p.racks[i];
      if(T.distance(o,s.player)<111)continue;
      const angle=bearing(p,v,i);
      for(const offset of shot.arc){
        const a=angle+(i*2-1)*offset;
        const round=fire(s,o,a,shot.speed,shot.type);
        if(shot.type==='rocket')round.steer=p.index===0?.25:.71;
      }
      o.flash=b.elapsed;
      launched=true;
    }
    if(launched)A.signature(['intercept','rocket','chain'][p.index]);
    if(++v.step===shot.n)p.volley=null;
  }
  function update(s,b,dt,fire){
    b.age+=dt;b.elapsed+=dt;
    position(b);
    for(const p of b.parts)p.flash=Math.max(0,p.flash-dt);
    if(!b.left)return;
    if(s.review && b.cycle>=4 && b.elapsed>=b.next-.85){
      const p=b.parts.find(p=>!p.dead);
      T.hit(s,p,p.hp);
      b.next+=.32;
      return;
    }
    if(b.elapsed>=b.next){
      const n=b.cycle++%4;
      const active=b.parts.filter(p=>!p.dead);
      const lead=active.find(p=>p.index===n-1) || active[n%active.length];
      const cross=n===0 && active.length>1;
      b.attack=program[cross?0:lead.index+1];b.round=n+1;
      b.next+=3.08;
      if(cross){
        A.signature('aperture');
        for(const p of active)paintLock(s,p,b.elapsed+.18*p.index,true);
      }else{
        paintLock(s,lead,b.elapsed,false);
        if(active.length>1){
          const other=active[(active.indexOf(lead)+1)%active.length];
          paintLock(s,other,b.elapsed+.48,true);
        }
      }
    }
    for(const p of b.parts)if(p.volley)volley(s,p,b,fire);
  }
  return {specs,start,pose,disable,update,plan,bearing};
})(window.IronGame);
