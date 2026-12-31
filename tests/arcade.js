// Run from a page with the animation clock under test control. All steering,
// trigger and pickup inputs are the same as in live play.
async ({practice=null,wave=null,seed=9384,drawEvery=300,until=2}={})=>{
  const {Game,Data:D,Renderer,Tactics:T}=IronGame;
  const click=sel=>document.querySelector(sel).click();
  let s,p;
  const render=Renderer.renderGame;
  let frames=0,draws=0;
  const held=new Set();
  function key(code,down) {
    if (held.has(code)===down) return;
    document.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true}));
    if (down) held.add(code); else held.delete(code);
  }
  function tap(index) { const code='Key'+D.actions(s.suit)[index].key; key(code,true);key(code,false); }
  // A telegraphed explosion stays dangerous even after its projectile vanishes.
  // Evaluate the marked circle or beam at the time we'd reach this position.
  function zoneRisk(h,t,px,py) {
    // Clear a locked rail before release. The luminous wake is harmless.
    if (h.railShot) {
      if (!h.locked || h.done || h.warn>t+.12) return 0;
      const start=h.launched?h:{x:h.x0,y:h.y0};
      const d=IronGame.Arsenal.separation(start,{x:h.x1,y:h.y1},{x:px,y:py});
      return Math.max(0,34-d)*120;
    }
    if (!h.radius) return 0;
    const impact=h.fired?0:Math.max(0,h.warn)+(h.ordnance?h.flight*(1-h.travel):0);
    const elapsed=t-impact;
    if (elapsed<-.15 || elapsed>h.life) return 0;
    let distance;
    if (h.line) {
      let x=h.x1;
      if (h.sweep) {
        const u=T.clamp(1-(h.life-elapsed)/h.duration,0,1);
        const shift=u*u*(3-2*u);
        x=h.base+h.sweep*shift;
      }
      distance=IronGame.Arsenal.separation({x:h.x0,y:h.y0},{x,y:h.y1},{x:px,y:py});
    } else distance=Math.hypot(h.x1-px,h.y1-py);
    const clearance=distance-h.radius-D.CORE;
    return clearance<5 && elapsed>=0 ? 20000-100*clearance : Math.max(0,22-clearance)*25;
  }
  // Pick a keyboard direction by projecting nearby threats over the next 0.24 s.
  // Use only observations available on the current frame. Never modify the ship.
  function steer(x,y) {
    const threats=[];
    for(const b of s.bullets) {
      if (Math.abs(b.x-p.x)>114+.25*Math.abs(b.vx) || Math.abs(b.y-p.y)>114+.25*Math.abs(b.vy)) continue;
      threats.push([b.x,b.y,b.vx,b.vy,D.CORE+b.r+4]);
    }
    const zones=s.hazards.filter(h=>h.radius || h.railShot);
    // A missile crossing the ship can hit before the marked blast.
    for(const h of s.hazards) if(D.flightContact(h) && h.launched && !h.fired) {
      threats.push([h.x,h.y,(h.x-h.lastX)*120,(h.y-h.lastY)*120,D.CORE+12]);
    }
    for (const e of s.enemies) {
      if (e.dead || e.ground || e.cloak) continue;
      if (e.lock) {
        const a=e.lock, dt=Math.max(0,a.wait)+a.travel*(1-a.u);
        zones.push({warn:dt,radius:a.r,x1:a.x,y1:a.y,life:.21});
        if (dt<.42) threats.push([e.x,e.y,(a.x-e.x)/dt,(a.y-e.y)/dt,e.r*.77+D.CORE+8]);
      } else if (T.distance(e,p)<221) {
        threats.push([e.x,e.y,0,e.speed || (e.kind==='fighter'?178:85),e.r*.77+D.CORE+9]);
      }
    }
    if (s.boss && !s.boss.cloak) for(const part of s.boss.parts) {
      for(const port of part.ports) if (!part.dead && T.distance(p,port)<156)
        threats.push([port.x,port.y,0,0,part.r+D.CORE+16]);
    }
    let best=Infinity, move, risk=0;
    for (let dx=-1;dx<=1;dx++) for (let dy=-1;dy<=1;dy++) {
      const speed=323/(Math.hypot(dx,dy)||1);
      let danger=0;
      for(let j=1;j<=8;j++) {
        const t=j*.03;
        if(p.safe>t) continue;
        const px=T.clamp(p.x+t*speed*dx,12,D.WIDTH-12),py=T.clamp(p.y+t*speed*dy,24,D.HEIGHT-23);
        for (const h of zones) danger+=zoneRisk(h,t,px,py)/(j*j);
        for (const [bx,by,vx,vy,r] of threats) {
          const a=bx+t*vx-px,b=by+t*vy-py;
          const u=(a*a+b*b)/(r*r);
          if(u<4) danger+=(u<1?20000:4)*(4-u)/(j*j);
        }
      }
      const cost=danger+Math.hypot(p.x+dx*speed/60-x,p.y+dy*speed/60-y);
      if (cost<best) { best=cost;move=[dx,dy];risk=danger; }
    }
    if(risk>500) tap(D.actions(s.suit).length-1);
    key('ArrowLeft',move[0]<0);key('ArrowRight',move[0]>0);
    const vertical=D.reversed(s)?-move[1]:move[1];
    key('ArrowUp',vertical<0);key('ArrowDown',vertical>0);
  }
  let time=0,last='',failed='';
  const visits=[],attacks=new Set(),events=new Set(),pictures={}, lootTypes=new Set(),hits=[];
  const rng=IronGame.Director.random(seed);
  const real=Math.random;
  Math.random=rng;
  if(wave!==null){
    click('#waves');
    const select=document.querySelector('#wave-select');
    select.value=String(wave);
    select.dispatchEvent(new Event('change'));
    document.querySelector('#wave-seed').value=String(seed);
    click('#wave-start');
  }else if(practice!==null){
    click('#practice');
    for(let i=0;i<practice;i++)click('#after');
    click('#train');
  }else click('#launch');
  while(Game.getState().mode==='loading' && document.querySelector('#btn-load-retry').hidden)
    await new Promise(r=>setTimeout(r,8));
  Math.random=real;
  s=Game.getState(); p=s.player;
  if(!p)throw Error('Loading failed '+practice);
  Renderer.renderGame=state=>{
    const tag=state.round+' '+state.phase;
    const frame=++frames;
    if(tag!==last){
      visits.push([tag,Math.round(s.elapsed),s.power,s.lives,s.score]);
      last=tag;
    }
    if(frame%drawEvery===0 || s.clock<.02 || s.blend&&frame%20===0 || s.phase==='approach'&&frame%20===0) {
      render(state);draws++;
      const id=s.waveSeed;
      if(window.capture && (s.phase==='boss' && s.clock>3 || s.phase==='approach' && s.clock>s.arrival.duration-1.2) && !pictures[tag]){
        pictures[tag]=document.querySelector('canvas').toDataURL('image/jpeg',.75);
      }
    }
    if(s.boss?.attack)attacks.add(s.waveSeed+' '+s.boss.attack);
    if(s.misses>hits.length)hits.push([s.waveSeed,s.phase,s.boss?.attack,s.time.toFixed(1)]);
    if(s.boss?.trio)events.add('triad');
    if(s.arrival?.donors)events.add('fusion');
    if(s.boss?.def.fusion && !s.boss.trio)events.add('trident');
    if(s.boss?.rear)events.add('rear');
    if(s.boss?.rage)events.add('rage');
    if(s.blend)events.add('blend');
    if(s.space)events.add('orbit');
    if(s.ray)events.add('ray');
  };
  for(let i=0;i<60*1500 && s.mode==='playing' && s.loop<until;i++){
    for(const a of s.items)lootTypes.add(a.id);
    const loot=s.items.filter(o=>o.y>D.HEIGHT*.42 && (o.id==='SP'?s.sp<110:s.power<10))
      .sort((a,b)=>T.distance(a,p)-T.distance(b,p))[0];
    const mark=s.enemies.find(e=>e.cargo==='P' && e.y>0 && e.y<p.y) || s.enemies.find(e=>e.cargo && e.y>0 && e.y<p.y);
    let x=loot?.x??s.boss?.x??mark?.x??(D.WIDTH/2+115*Math.sin(s.time*1.3));
    let y=loot?.y??(D.HEIGHT-165);
    if(s.phase==='approach' && s.waveSeed==='usa_raider')({x,y}=D.cover(s.arrival));
    const q=s.boss?.pursuit;
    if(q?.phase==='evade'){
      x=q.fixed?q.target+(q.target>D.WIDTH/2?-110:110):p.x;
      y=D.HEIGHT*.42;
    }else if(q?.phase==='chase'){
      x=s.boss.x*.45+IronGame.Pursuit.lane(s.boss,y)*.55;
    }
    const radar=document.getElementById('scan');
    if(i%6===0 && !radar.hidden && radar.dataset.state==='ready'){key('KeyC',true);key('KeyC',false);}
    if((radar.hidden || radar.dataset.state==='lock') && s.boss?.age>1.1 && !s.boss.cloak && !s.ultimateTime && !s.skills.length) {
      if(s.sp>=40)tap(3);
      else if(s.sp>=30)tap(2);
      else if(s.sp>=20)tap(1);
      else if(s.sp>=10)tap(0);
    }
    steer(x,y);
    try {window.loopFrame(time+=1000/60);}
    catch(e){failed=s.waveSeed+' '+s.phase+' '+s.clock+' '+e.stack;break;}
    if(i%480===0)await new Promise(r=>setTimeout(r,1));
    if(!Number.isFinite(s.score+s.elapsed+s.player.x+s.scroll) || s.bullets.some(b=>!Number.isFinite(b.x+b.y)))throw Error('nonfinite state '+s.waveSeed);
  }
  for(const code of held)key(code,false);
  Renderer.renderGame=render;
  return {visits,victory:s.victory,spawned:s.stage.spawned,score:s.score,lives:s.lives,loop:s.loop,time:s.elapsed,misses:s.misses,hitCount:s.misses,hits,kills:s.kills,
    grazes:s.grazes,skills:s.uses,combo:s.bestCombo,round:s.round,cleared:s.cleared,mode:s.mode,
    loot:[...lootTypes],events:[...events],attacks:[...attacks],frames,draws,failed,pictures};
}
