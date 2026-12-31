'use strict';
// Flight plans own the banking path, fuse and targeting rule. Rendering
// reads the same port and committed bearing that fire() will use.
window.IronGame.Flights=(function({Data:D,Audio:A,Tactics:T}) {
  const shapes={
    wing:{count:3,cell:0,speed:176,path:(u,k)=>.5+k*.196+.19*Math.sin(u*6)},
    hook:{count:3,cell:2,speed:201,path:(u,k)=>.2+.066*k+.61*Math.sin(u*3.65)**2},
    split:{count:4,cell:3,speed:161,path:(u,k)=>.5+Math.sign(k)*(.07+.105*Math.abs(k)+.167*Math.sin(u*8-1))},
    pincer:{count:4,cell:4,speed:204,path:(u,k)=>.5+Math.sign(k)*(.342-.6*T.clamp(u*2-.24,0,1))+.049*k}
  };
  const cells=[
    [12,0,392,412],[421,0,409,413],[844,0,402,416],
    [2,422,415,405],[418,422,417,409],[838,422,414,412]
  ];
  const position=(f,t)=>D.WIDTH*T.clamp(.5+f.side*(shapes[f.type].path(t*f.speed/810,f.k)-.5),.06,.94);
  function port(e){return {x:e.x-18*Math.sin(e.bank),y:e.y+18*Math.cos(e.bank)};}
  function socket(b,part) {
    return b.def.id==='usa_abrams'?window.IronGame.Combat.flankMuzzle(b,part):part.ports[0];
  }
  function create({spawn,aim,fire,fan}){
    function deploy(s,{kind,escort=false}) {
      const spec=shapes[kind];
      if(!spec)return false;
      const formation={kills:0,count:spec.count,prize:'SP'},side=s.rand()<.5?1:-1;
      for(let i=0;i<spec.count;i++) {
        const k=i-(spec.count-1)/2,delay=kind==='hook'?i*.24:Math.abs(k)*.2;
        const flight={type:kind,k,side,escort,speed:spec.speed,cell:spec.cell+(kind==='wing'||kind==='pincer'?s.groups%2:0),delay};
        spawn(s,'fighter',position(flight,0),-46-delay*spec.speed,{
          flight,formation,fire:delay+(escort?1.62:.97)+i*.125,bank:0,r:16,hp:85*s.difficulty.hp
        });
      }
      s.groups++;
      return true;
    }
    function step(s,e,dt) {
      const f=e.flight,t=e.age-f.delay;
      const x=position(f,Math.max(0,t));
      const bank=T.clamp(-Math.atan2(x-e.x,f.speed*dt),-.91,.91);
      e.bank+=(bank-e.bank)*Math.min(1,dt*12);
      e.x=x;e.y+=f.speed*dt;e.fire-=dt;
      if(e.fire<=.44 && e.lockAngle==null && e.y>=0)e.lockAngle=aim(s,port(e));
      if(e.fire>0)return;
      e.fire=Infinity;
      if(e.y>T.sight(s).y-68 || T.distance(e,s.player)<105)return;
      const fork=f.type==='split'||f.type==='pincer'&&Math.abs(f.k)===.5;
      if(fork)fan(s,e,2,253,.32,e.lockAngle,'cross');
      else fire(s,e,e.lockAngle,245+s.threat*12);
    }
    function counter(s,b) {
      const slots=b.parts.slice(0,2).filter(p=>!p.dead);
      if(!slots.length)return;
      const part=slots[b.round%slots.length];
      b.response={part,angle:aim(s,socket(b,part)),remaining:.82};
      b.timer=Math.max(b.timer,1.42);
    }
    function tick(s,b,dt){
      const c=b.response;
      if(!c)return;
      if(c.part.dead||b.cloak||b.turnCut||b.dead){b.response=null;return;}
      c.remaining-=dt;
      if(c.remaining>0)return;
      const port=c.part.ports[0];
      if(T.distance(socket(b,c.part),s.player)>100) {
        // Bracket the announced bearing. Holding the center or leaving
        // the cone beats the counter even at maximum difficulty.
        for(const sign of [-1,1])for(const a of [.16,.32])
          fire(s,port,c.angle+sign*a,240,'cross');
        A.playEnemyLockOn();
      }
      b.response=null;
    }
    return {deploy,step,port,counter,tick};
  }
  function lines(g,o,angle,fork,life) {
    g.save();g.translate(o.x,o.y);g.rotate(angle);
    g.setLineDash([6,6]);g.lineDashOffset=life*32;
    for(const a of fork===4?[-.32,-.16,.16,.32]:fork?[-.16,.16]:[0]) {
      g.save();g.rotate(a);g.strokeStyle='#ff7491bf';g.lineWidth=1.6;g.beginPath();
      g.moveTo(4,0);g.lineTo(156,0);g.stroke();g.restore();
    }
    g.fillStyle='#fff3aa';g.beginPath();g.arc(0,0,3+2*Math.sin(life*22),0,7);g.fill();g.restore();
  }
  function paint(g,e,art){
    const f=e.flight;
    if(art) {
      g.save();g.translate(e.x,e.y);g.rotate(e.bank);g.imageSmoothingEnabled=true;
      g.drawImage(art,...cells[f.cell],-23,-24,46,48);g.restore();
    }
    if(!e.exit && e.fire>0 && e.fire<.44 && e.lockAngle!=null)
      lines(g,port(e),e.lockAngle,f.type==='split'||f.type==='pincer'&&Math.abs(f.k)===.5,e.fire);
  }
  return {create,paint,lines,socket};
})(window.IronGame);
