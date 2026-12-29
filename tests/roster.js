// Exercise pilot and destination selection with the real DOM event handlers.
// Run in a fresh, mobile-sized browser page with the deterministic frame clock.
async () => {
  const {Data:D,Campaign:C,Renderer:R,Game,Tactics:T,Globe,Stages}=IronGame;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const el=selector=>document.querySelector(selector);
  const all=selector=>Array.from(document.querySelectorAll(selector));
  const tap=selector=>el(selector).click();
  const globe=el('#mission-globe');
  const movement=()=>Globe.position();
  const close=(a,b)=>Math.abs(a-b)<1e-7;
  const center=code=>{
    const {lat,lon,done,radius}=movement();
    check(close(radius,256),'Globe zoom '+code);
    const [north,east]=Globe.sites[code];
    check(close(lat,north)&&close(lon,east)&&done&&globe.dataset.centered===code,'Globe center '+code);
  };
  check(all('.card').length===5 && el('#mission-step').hidden && globe.hidden,'First screen');
  tap('#btn-pilot-confirm');
  const stages=all('.stage-btn');
  const jump=i=>stages[i].click();
  const overlay=globe.getContext('2d');
  jump(0);tick(70);center('KOR');
  const snap=()=>new Uint32Array(overlay.getImageData(315,190,57,41).data.buffer)
    .reduce((a,c)=>Math.imul(a^c,31)|0,0);
  const a=snap();
  jump(1);tick(14);
  const b=movement();
  check(!b.done && b.lon>127.8 && snap()!==a && globe.dataset.centered==='','Date line short arc');
  jump(2);
  check(close(b.lon,movement().lon) && close(b.lat,movement().lat),'Interrupted turn jumped');
  check(close(b.radius,movement().radius) && close(b.orbit,movement().orbit),'Interrupted zoom jumped');
  for(const i of [8,42,7,38,1,13,29,40,22,0,42]) {
    tick(4);
    const mid=movement();
    jump(i);
    check(mid.radius>=226 && mid.radius<=256 && close(mid.radius,movement().radius),'Repeated swipe zoom '+i);
  }
  tick(70);center('CHL');
  // The high-quality globe is rasterized in strips. A redirected flight
  // must not keep latitude bands from a previous destination.
  const chile=snap();
  check(chile!==a,'Different destinations share one terrain image');
  jump(0);tick(70);center('KOR');
  check(snap()===a,'Wrong terrain after returning to Korea');
  jump(2);tick(7);jump(42);tick(70);center('CHL');
  check(snap()===chile,'Interrupted turn left mixed terrain');
  for(const [i,mission] of D.CHAPTERS.entries()) {
    jump(i);
    // Flight and interruption are covered above. Skip to arrival for the atlas sweep.
    Globe.tick(0);Globe.tick(1100);
    center(mission.code);
    check(el('.stage-btn[aria-pressed="true"]')===stages[i] &&
      el('#mission-name strong').textContent===mission.country && readSave().selectedStage===i,'Selection '+mission.code);
  }
  jump(1);tick(70);center('USA');
  tap('#btn-change-pilot');
  const canvas=el('#game-canvas'),g=canvas.getContext('2d');
  const energy=()=>{
    const cells=g.getImageData(9,135,194,138).data;
    let v=0;
    for(let i=0;i<cells.length;i+=16) v=(Math.imul(31,v)+cells[i+1])|0;
    return v;
  };
  const intros=new Set();
  for (const [i,suit] of Object.values(D.SUITS).entries()) {
    const id=suit.id,card=all('.card')[i];
    card.click();
    check(card.getAttribute('aria-pressed')==='true' && card.querySelector('.origin').textContent===suit.origin,'Origin '+id);
    check(card.querySelectorAll('.meter').length===3 && card.querySelectorAll('.loadout-icons svg').length===suit.skills.length,'Stats '+id);
    check([...card.querySelectorAll('svg')].every(svg=>!svg.innerHTML.includes('undefined')),'Missing icon '+id);
    tap('#btn-pilot-confirm');tap('#btn-start-game');
    const s=Game.getState();
    const keys=D.actions(suit);
    check(s.suit.id===id && s.map.code==='USA' && readSave().selectedSuit===id,'Pilot '+id);
    s.fire=50;s.player.safe=50;s.sp=70;s.mission=0;
    const images=[id+'Flight',s.sector.art];
    if(suit.tech) images.push(id+'Action','tricks','rush');
    await artReady(...images);
    tick(2);
    const controls=all('.controls .action:not([hidden])');
    check(controls.length===keys.length && controls.every((b,n)=>b.title.includes(suit.skills[n]) && b.innerHTML.includes('<svg')),'Controls '+id);
    const step=dt=>{C.advance(s,dt);tick();};
    if(suit.tech) {
      const unit=C.spawn(s,'heavy',s.player.x,s.player.y-246);
      unit.hp=100000;unit.stun=8;
      controls[0].click();step(.32);
      check(s.sp===60 && s.skills[0]?.id===keys[0].id,'Q '+id);
      step(.57);
      check(unit.hp<100000,'No Q impact '+id);
      controls[1].click();step(.48);
      check(s.sp===40 && s.skills.some(q=>q.id===keys[1].id),'W '+id);
      const body=unit.hp;
      controls[2].click();step(.29);
      check(!s.sp && s.player.safe>2 && s.ultimateTime>2.8 && s.uses===3,'Ult '+id);
      const frames=new Set([energy()]);
      for(let j=0;j<11;j++){step(.25);frames.add(energy());}
      check(s.ultimateShots && frames.size>6 && unit.hp<body,'No distinct release frames '+id);
      step(.23);
      check(!s.ultimateTime && !s.defeat,'Recovery '+id);
      s.player.safe=0;T.damagePlayer(s);step(.16);
      check(s.hitStop && s.sp===80 && s.lives===2,'Death '+id);
    }
    Object.assign(s,C.start(readSave(),{review:true,pace:1}));
    C.jump(s,15);
    await artReady(id+'Reaction','usa_sky','usa_f47',id+'Flight');
    check(s.phase==='flyby' && Stages.hull(id+'Reaction').width%3===0,'No reaction '+id);
    for(const t of [2.31,2.58,3.07]) {
      s.clock=t;R.renderGame(s);
      intros.add(energy());
    }
    tap('#btn-pause');tap('#btn-pause-lobby');
  }
  check(intros.size===15,'Missing reaction frames '+intros.size);
  // A non-US independent campaign must not enter the F-47 flyby.
  for(const [i,m] of D.CHAPTERS.entries()) if(m.code!=='USA') {
    const s=C.start({selectedSuit:'shanks',selectedStage:i,difficulty:'standard',cutIns:true},{review:true});
    C.jump(s,15);
    check(s.phase!=='flyby','F-47 leaked into '+m.code);
  }
  return '43 DESTINATIONS / 5 PILOTS / 15 REACTIONS OK';
}
