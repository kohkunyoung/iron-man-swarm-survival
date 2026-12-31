'use strict';
// The camera ship is unarmed. Its escort only commits after a positive ID.
// Positions are functions of simulation time so pause and fast play agree.
window.IronGame.Pursuit=(function({Data:D,Audio:A,Tactics:T}){
  const scans=7, passTime=2.35, escapeTime=1.54;
  const ease=v=>{v=T.clamp(v,0,1);return v*v*(3-2*v);};
  const tier=s=>s.level==='apocalypse'?2:s.level==='overload'?1:0;
  function entry(s) {
    const u=ease(s.clock/s.arrival.duration);
    return {x:D.WIDTH*(.5-.19*(1-u)),y:D.HEIGHT*(.81+.38*(1-u)),
      width:148-52*(1-u),bank:Math.PI+.16*(1-u)};
  }
  function start(s,b,seek=false) {
    const n=tier(s);
    b.pursuit={phase:'evade',age:0,count:0,seen:0,limit:n===2?2:3,
      left:1.76,freeze:.47-n*.035,radius:65+6*n,target:s.player.x,
      n,dir:s.rand()<.5?-1:1,half:58-5*n,range:false};
    if(seek){
      Object.assign(b.pursuit,{phase:'chase',range:true,gap:.28});
      s.player.y=D.HEIGHT*.76;
    }else A.signature('optics');
  }
  // Follow the path already flown, with a short delay toward the bottom.
  // Both engine wakes and the catch-up calculation sample this same curve.
  function path(q,t) {
    const v=Math.max(0,t);
    // Cap the lateral velocity even when the viewport is landscape.
    return D.WIDTH*.5+Math.min(D.WIDTH,455)*q.dir*.278*
      Math.sin(v*(1.02+q.n*.07)+.44*Math.sin(v*.83))*ease(v/.87);
  }
  function lane(b,y) {
    const q=b.pursuit;
    return path(q,q.age-T.clamp((y-b.y-b.height*.45)/D.HEIGHT,0,1)*1.08);
  }
  function setPose(b,x,y,w,a) {
    b.x=x;b.y=y;b.width=w;b.height=w*1.5;b.bank=Math.PI+a;
  }
  function pose(b) {
    const q=b.pursuit,t=q.age,W=D.WIDTH,H=D.HEIGHT;
    if(q.phase==='chase'){
      const x=path(q,t),drift=path(q,t+.08)-path(q,t-.08);
      setPose(b,x,H*(.245-.111*q.gap),173-70*q.gap,drift*.007);
    } else if(q.phase==='escape'){
      const u=ease(t/escapeTime);
      setPose(b,W*q.from.x+q.dir*u*29,H*q.from.y*(1-u)-u*114,q.from.w*(1-.63*u),q.from.a*(1-u));
    } else if(q.phase==='pass'){
      const u=ease(t/passTime),swing=Math.sin(Math.PI*u);
      setPose(b,W*(q.from.x*(1-u)+.5*u+q.side*.31*swing),
        H*(.81-(.565+.111*q.gap)*u),148+(25-70*q.gap)*u,
        q.from.a*(1-u)+q.side*.30*Math.sin(2*Math.PI*u));
    } else {
      setPose(b,W*(.5+.104*Math.sin(t*1.16)),H*.81,148,.05*Math.sin(t*2.32));
    }
  }
  function escort(q){
    return {x:D.WIDTH*(.5-q.dir*.374),y:D.HEIGHT*(1.08-.245*ease(q.age/2.3))};
  }
  function scramble(s,b,dt) {
    const q=b.pursuit,p=s.player;
    if(q.phase==='escape'){
      q.age+=dt;
      if(q.age>=escapeTime){s.defeat='escaped';s.victory=false;s.mode='result';}
      return;
    }
    if(q.phase==='pass'){
      q.age+=dt;
      const u=ease(q.age/passTime);
      p.y=D.HEIGHT*(q.from.y*(1-u)+.76*u);
      p.x=D.WIDTH*(q.from.px*(1-u)+.5*u);
      if(q.age>=passTime){
        q.phase='chase';q.age=0;b.elapsed=b.travel=0;b.timer=1.78;
        p.motion=null;
      }
      return;
    }
    if(T.returning(s)){
      if(p.descent>0)p.y=D.HEIGHT*.43;
      return;
    }
    q.age+=dt;
    if(q.phase==='lock'){
      const last=q.fired;
      q.fired+=dt;
      if(last<.29 && q.fired>=.29) A.signature('intercept');
      if(q.fired>=1.13){
        if(s.review){
          // Demonstrate the consequence once, then advance the review reel.
          q.phase='evade';q.count=scans;q.last.at=q.age;
          T.effect(s,'burst',p.x,p.y,'#ff7827',54,.37);
          return;
        }
        T.damagePlayer(s);
        q.phase='evade';q.left=1.8;q.count=q.seen=0;q.last=null;q.fixed=false;
      }
      return;
    }
    if(q.count===scans){
      if(q.age-q.last.at<.42)return;
      q.phase='pass';q.age=0;q.gap=.63;
      q.from={x:b.x/D.WIDTH,y:p.y/D.HEIGHT,px:p.x/D.WIDTH,a:b.bank-Math.PI};
      q.side=p.x>D.WIDTH*.5?-1:1;
      A.signature('overtake');
      return;
    }
    q.left-=dt;
    if(!q.fixed){
      q.target=p.x;
      if(q.left<=q.freeze){q.fixed=true;A.signature('focus');}
    }
    if(q.left>0)return;
    const caught=Math.abs(p.x-q.target)<=q.radius;
    q.last={at:q.age,caught,x:q.target};
    q.count++;q.fixed=false;
    A.signature('shutter');
    if(caught)q.seen++;
    if(q.seen>=q.limit){
      const e=escort(q);
      q.phase='lock';q.fired=0;
      q.launch={x:(e.x+q.dir*13)/D.WIDTH,y:(e.y-4)/D.HEIGHT};
      A.playEnemyLockOn();
      return;
    }
    if(q.count<scans)q.left=[1.49,1.19,1.36,1.06,1.23,1.02][q.count-1]-.06*q.n;
  }
  function chase(s,b,dt) {
    const q=b.pursuit,p=s.player;
    q.age+=dt;
    q.inside=p.y>=b.y+b.height*.5 && Math.abs(p.x-lane(b,p.y))<=q.half;
    if(s.review) q.gap=Math.max(.28,q.gap-dt*.185);
    else if(!T.returning(s) && !s.ultimateTime && !s.mirror){
      // A brief break to dodge costs little. Parking at one turning point
      // repeatedly loses the target on the long leg of the opposite turn.
      q.away=q.inside?0:(q.away||0)+dt;
      const loss=.098+.012*q.n+.105*ease((q.away-.98)/.9);
      q.gap=T.clamp(q.gap+dt*(q.inside?-.169:loss),.04,1);
    }
    // Hysteresis leaves room to break off the wake to evade escort fire.
    const range=q.gap<=(q.range?.60:.5);
    if(range!==q.range) A.signature(range?'exposed':'optics');
    q.range=range;
    if(q.gap>=1){
      q.from={x:b.x/D.WIDTH,y:b.y/D.HEIGHT,w:b.width,a:b.bank-Math.PI};
      q.age=0;q.phase='escape';b.run=b.rage=null;
      s.shots=[];s.enemies=[];s.ray=null;s.skills=[];T.clear(s);
      A.signature('overtake');
    }
  }
  function streak(g,x,y,w,a,alpha) {
    g.save();g.translate(x,y);g.rotate(a);
    const grad=g.createLinearGradient(0,w*.43,0,w*1.6);
    grad.addColorStop(0,'#d5f6ff00');grad.addColorStop(.24,'#daefff71');grad.addColorStop(1,'#d6ebff00');
    g.globalAlpha*=alpha;g.fillStyle=grad;
    for(const side of [-1,1]){
      const dx=side*w*.222;
      g.beginPath();g.moveTo(dx-1,w*.42);g.lineTo(dx+1,w*.42);
      g.lineTo(dx+12,w*1.6);g.lineTo(dx-12,w*1.6);g.fill();
    }
    g.restore();
  }
  function arrival(g,s,image,intake) {
    const {x,y,width:w,bank}=entry(s);
    streak(g,x,y,w,bank-Math.PI,.8);
    g.save();g.translate(x,y);g.rotate(bank);
    intake(g,w,w*1.5,s.clock,0,s.reduced);
    g.drawImage(image,-w/2,-w*.75,w,w*1.5);g.restore();
  }
  function trail(g,s,b) {
    const q=b.pursuit,H=D.HEIGHT,y0=b.y+b.height*.46;
    const color=q.inside?'#77ffdf':'#c9e9ff',width=b.width*.222;
    const beam=g.createLinearGradient(0,y0,0,H);
    beam.addColorStop(0,'#f4fbff80');beam.addColorStop(.44,'#e2f3ff37');beam.addColorStop(1,'#e5f8ff12');
    for(const side of [-1,1]){
      g.beginPath();
      for(let y=y0;y<H+14;y+=12){
        const u=ease((y-y0)/126);
        const origin=b.x-(y0-b.y)*Math.sin(b.bank-Math.PI)+side*width;
        g.lineTo(origin*(1-u)+(lane(b,y)+q.half*side)*u,y);
      }
      g.strokeStyle=beam;g.lineWidth=6;g.stroke();
      g.strokeStyle=color+'77';g.lineWidth=1.2;g.stroke();
      for(let j=0;j<4;j++){
        const u=(j+(q.age*1.62)%1)*.25,y=y0+u*(H-y0);
        const x=lane(b,y)+side*q.half;
        g.globalAlpha=Math.sin(u*Math.PI)*.65*ease((y-y0)/125);g.strokeStyle=color;g.lineWidth=2;
        g.beginPath();g.moveTo(x-4,y+4);g.lineTo(x,y);g.lineTo(x+4,y+4);g.stroke();
      }
      g.globalAlpha=1;
      const y=Math.max(y0+25,s.player.y),x=lane(b,y)+side*q.half;
      g.strokeStyle='#071d34';g.lineWidth=5;
      g.beginPath();g.moveTo(x+side*6,y-8);g.lineTo(x,y);g.lineTo(x+side*6,y+8);g.stroke();
      g.strokeStyle=color;g.lineWidth=2.5;g.stroke();
    }
  }
  function draw(g,s,jet) {
    const b=s.boss,q=b.pursuit,p=s.player,H=D.HEIGHT;
    g.save();
    if(q.phase==='chase')trail(g,s,b);
    else {
      streak(g,b.x,b.y,b.width,b.bank-Math.PI,1);
      const e=escort(q);
      if(jet && q.phase!=='escape'){
        g.save();g.translate(e.x,e.y+(q.phase==='pass'?ease(q.age/1.38)*H*.3:0));
        g.rotate(Math.PI);g.drawImage(jet,-24,-26,48,52);g.restore();
      }
      if(q.phase==='evade' && q.count<scans && !T.returning(s)){
        const x=q.target,r=q.radius,y=b.y-b.height*.398;
        const ink=q.fixed?'#ffb755':'#8feaff';
        const grad=g.createLinearGradient(0,0,0,y);
        grad.addColorStop(0,ink+'07');grad.addColorStop(1,ink+'3d');
        g.fillStyle=grad;g.fillRect(x-r,0,r*2,H*.59);
        g.strokeStyle=ink;g.lineWidth=1.6;
        if(!q.fixed)g.setLineDash([10,6]);
        for(const i of [-1,1]){
          g.beginPath();g.moveTo(x+i*r,0);g.lineTo(x+i*r,H*.59);g.lineTo(b.x+i*3,y);g.stroke();
        }
        if(q.fixed){
          const u=q.left/q.freeze;
          g.fillStyle=ink;g.fillRect(x-r*u,H*.59-2,2*r*u,4);
        }
      }
    }
    g.restore();
  }
  function overlay(g,s,text){
    const b=s.boss,q=b.pursuit,p=s.player;
    if(T.returning(s) && q.phase==='evade')return;
    let msg,color='#a5ebff';
    if(q.phase==='chase'){
      const gap=Math.min(99,Math.ceil(q.gap*100));
      color=gap>=80?'#ff996c':q.range?'#89ffda':'#ffe599';
      msg=(gap>=80?'LOSING CONTACT':p.y<b.y+b.height*.5?'GET BEHIND':q.range?'IN RANGE':'FOLLOW WAKE')+'   GAP '+gap+'%';
    }else if(q.phase==='escape')msg='CONTACT LOST';
    else if(q.phase==='pass')msg='INTERCEPT   /   FOLLOW THE WAKE';
    else if(q.phase==='lock'){
      color='#ff9460';msg='DETECTED   /   MISSILE INBOUND';
      if(q.fired>.29){
        const u=(q.fired-.29)/.84,v=.38*u+.62*u*u;
        const x=q.launch.x*D.WIDTH,y=q.launch.y*D.HEIGHT,dx=p.x-x,dy=p.y-y;
        g.save();
        const plume=g.createLinearGradient(x,y,x+dx*v,y+dy*v);
        plume.addColorStop(0,'#c1daf000');plume.addColorStop(.85,'#ffedd79a');plume.addColorStop(1,'#fff1ad');
        g.lineWidth=3;g.strokeStyle=plume;g.beginPath();g.moveTo(x,y);
        g.lineTo(x+dx*v,y+dy*v);g.stroke();g.restore();
        window.IronGame.Ordnance.rocket(g,{skin:'intercept',x:x+dx*v,y:y+dy*v,vx:dx,vy:dy},s.time,s.reduced);
      }
    }else{
      const recent=q.last && q.age-q.last.at<.35;
      if(q.fixed || recent && q.last.caught)color='#ffc16f';
      msg=(recent?(q.last.caught?'CAPTURED':'EVADED'):q.fixed?'MOVE NOW':'DODGE SCAN')+
        ' '+Math.min(scans,q.count+(recent?0:1))+'/'+scans+'   SEEN '+q.seen+'/'+q.limit;
    }
    const rage=b.rage && b.elapsed-b.rage.at<1.17;
    const cx=D.WIDTH*.5,y=p.y<100?D.HEIGHT-30:rage?62:26;
    g.save();g.fillStyle='#041122e6';g.fillRect(cx-145,y-14,290,28);
    if(q.phase==='chase'){
      g.fillStyle='#374252';g.fillRect(cx-145,y+12,290,3);
      g.fillStyle=color;g.fillRect(cx-145,y+12,290*q.gap,3);
      g.fillStyle='#fff';g.fillRect(cx+(q.range?29:0)-1,y+10,2,7);
    }
    text(msg,cx,y,13,color);g.restore();
    const r=b.run;
    if(r && q.phase==='chase' && (r.success!=null || r.photos===r.frames.length)){
      const won=r.success!=null;
      text(won?'SCAN EVADED  /  '+r.reward+' SP':'ESCORT FIRE',cx,y+(p.y<100?-32:31),13,won?'#86ffcb':'#ffd285');
    }
  }
  return {start,pose,scramble,chase,lane,arrival,draw,overlay};
})(window.IronGame);
