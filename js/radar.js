'use strict';
// Relative radar returns for this game, not measurements. Echoes belong to
// an airframe, so its weapons share a lock but a formation never does.
window.IronGame.Radar=(function({Data:D,Audio:A}){
  const tiers={
    felon:1, usa_valkyrie:1, valkyrie:1, f35c:1, f117:1,
    link_j20:2, usa_nighthawk:2, raptor:2, usa_fury:2,
    usa_raptor:3, usa_f47:3, usa_raider:3
  };
  const dwell=[0,8,6,5], interval=.42;
  function grade(t){
    if(!t)return 0;
    const h=t.def?.hull||t.hull;
    return tiers[t.def?.id]||tiers[h]||tiers[t.model]||(D.isStealth(h)?1:0);
  }
  function canHit(s,t){
    const target=t.part && t.part!=='ace'?s.boss:t;
    return !grade(target) || target.lockUntil>s.elapsed;
  }
  function contacts(s){
    const b=s.boss,targets=[];
    if(b && !b.dead && !b.turnCut && !b.cloak){
      for(const t of b.trio?b.parts:[b])if(!t.dead && !t.cloak && grade(t) && t.x>0 && t.x<D.WIDTH && t.y>0 && t.y<D.HEIGHT)targets.push(t);
    }
    for(const e of s.enemies)if(!e.dead && !e.rail && !e.breakOff && !e.cloak &&
      e.x>=0 && e.x<=D.WIDTH && e.y>0 && e.y<D.HEIGHT && grade(e))targets.push(e);
    return targets;
  }
  const echoes=(s,t)=>t.echoUntil>s.elapsed?t.echoes:0;
  function scan(s){
    if(s.mode!=='playing'||s.strike||s.elapsed<s.nextScan)return false;
    const list=contacts(s).filter(t=>!canHit(s,t));
    if(!list.length)return false;
    s.nextScan=s.elapsed+interval;
    let acquired=false;
    for(const t of list){
      t.echoes=echoes(s,t)+1;
      t.echoUntil=s.elapsed+2.5;
      if(t.echoes>=grade(t)){
        t.lockUntil=s.elapsed+dwell[grade(t)];
        t.echoUntil=0;acquired=true;
        if(t.dragon)window.IronGame.Dragon.resolve(s,t);
      }
    }
    A.signature(acquired?'radarLock':'radarPing');
    return true;
  }
  function hud(s,btn){
    const list=s.strike?[]:contacts(s);
    if(btn.hidden!==!list.length)btn.hidden=!list.length;
    if(!list.length)return;
    const free=list.filter(t=>!canHit(s,t));
    const next=free.reduce((a,t)=>!a||grade(t)-echoes(s,t)<grade(a)-echoes(s,a)?t:a,null);
    const state=next?s.elapsed<s.nextScan?'ping':'ready':'lock';
    const title=next?'SCAN '+echoes(s,next)+'/'+grade(next):'LOCK '+Math.ceil(Math.min(...list.map(t=>t.lockUntil))-s.elapsed)+'s';
    if(btn.dataset.state!==state)btn.dataset.state=state;
    if(btn.textContent!==title){btn.textContent=title;btn.setAttribute('aria-label',title+' (C)');}
  }
  function draw(g,s,reversed){
    const list=contacts(s);
    if(!list.length)return;
    g.save();
    const u=s.nextScan?1-(s.nextScan-s.elapsed)/interval:1;
    if(u>=0 && u<1 && !s.reduced){
      g.strokeStyle='#93f9ff';g.globalAlpha=.44*(1-u);g.lineWidth=2;
      g.beginPath();g.arc(s.player.x,s.player.y,D.HEIGHT*u,0,Math.PI*2);g.stroke();
    }
    g.globalAlpha=1;
    for(const t of list){
      if(t.dragon?.ghost && t.dragon.found==null && !t.dragon.closed)continue;
      const locked=canHit(s,t), n=grade(t), boss=t===s.boss, big=boss||t.part==='ace';
      const w=boss?Math.min(112,t.width*.45):big?45:20,h=boss?Math.min(94,t.height*.42):big?37:19;
      const c=locked?'#71fff0':'#ffc362';
      g.save();g.translate(t.x,t.y);if(reversed)g.scale(1,-1);
      g.beginPath();
      for(const x of [-1,1])for(const y of [-1,1]){
        const l=big?10:6;
        g.moveTo(x*(w-l),y*h);g.lineTo(x*w,y*h);g.lineTo(x*w,y*(h-l));
      }
      g.strokeStyle='#041525cc';g.lineWidth=3.6;g.stroke();
      g.strokeStyle=c;g.lineWidth=1.55;g.stroke();
      // Put the identifier clear of the central beam and the cockpit.
      const y=h+5;
      if(boss)g.translate((t.x>D.WIDTH/2?-1:1)*(w-32),0);
      if(big){
        const label=locked?'LOCK '+Math.ceil(t.lockUntil-s.elapsed)+'s':['','RCS MED','RCS LOW','RCS MIN'][n];
        g.fillStyle='#04101fed';g.fillRect(-33,y-2,66,18);
        g.fillStyle=c;g.font='bold 11px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText(label,0,y+5);
      }
      const progress=locked?(t.lockUntil-s.elapsed)/dwell[n]:echoes(s,t);
      const len=big?60:24;
      g.translate(-len/2,big?y+12:y);
      g.fillStyle='#162737';g.fillRect(-1,-1,len+2,5);
      g.fillStyle=c;
      if(locked)g.fillRect(0,0,len*progress,3);
      else for(let i=0;i<n;i++){g.globalAlpha=i<progress?1:.4;g.fillRect(i*len/n,0,len/n-2,3);}
      g.restore();
    }
    g.restore();
  }
  return {canHit,grade,scan,hud,draw,contacts};
})(window.IronGame);
