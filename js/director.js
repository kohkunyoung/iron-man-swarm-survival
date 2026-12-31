'use strict';
// One rail, no level loads. The boss catalogue defines the equipment, this
// table defines pacing. Events are spaced between entry and the retreat cue.
window.IronGame.Director=(function({Data:D}) {
  const rounds=[
    // Hull             Terrain   HP (k)   Wave (s)     flight deck
    ['usa_apache',      0, 26, 17, 'strafe P column strafe heavy sweep'],
    ['usa_abrams',      0, 44, 16, 'column wing P hazard strafe heavy column'],
    ['kor_k3',          0, 54, 13, 'wing strafe heavy column hazard sweep'],
    ['link_maya',       1, 43, 15, 'screen ships P airWing subs screen'],
    ['usa_sub',         1, 55, 16, 'subs ships airWing hazard subs P heavy'],
    ['link_j20',        1, 59, 12, 'airWing P wing ships hook screen'],
    ['usa_ford',        1, 74, 17, 'ships subs airWing heavy hazard wing airWing hook'],
    ['usa_raptor_mid',  2, 76, 14, 'drones hook P hazard split sweep wing'],
    ['link_hornet',     2, 76, 13, 'hook wing heavy P split drones hazard'],
    ['usa_blackbird',   2, 91, 14, 'split drones sweep pincer hazard wing heavy'],
    ['usa_nighthawk',   2, 94, 13, 'stealth heavy pincer drones stealth hazard wing'],
    ['usa_raider',      2,115, 16, 'stealth hook P hazard split wing stealth pincer'],
    ['usa_fury',        3,109, 14, 'drones heavy split hazard hook pincer drones'],
    ['iss',             3,116, 27, '', 'orbit'],
    ['usa_x37b',        3,125, 12, '', 'orbit'],
    ['link_rafale',     3,104, 13, 'hook pincer P wing heavy split drones', 'sky'],
    ['link_su57',       3,119, 13, 'stealth hook P sweep drones pincer', 'sky'],
    ['trident',         3,149, 15, 'pincer sweep split hazard hook pincer wing', 'sky'],
    ['usa_f47',         3,162, 15, 'stealth split drones pincer P hook hazard wing', 'sky'],
    ['usa_af1',         3,192, 16, 'wing pincer drones split hazard stealth hook pincer', 'sky']
  ].map(([id,zone,hp,span,cards,sky])=>({id,zone,hp:hp*1000,span,cards:cards?cards.split(' '):[],sky}));
  function random(seed) {
    let v=seed>>>0;
    return ()=>((v=(Math.imul(v,1664525)+1013904223)>>>0)/4294967296);
  }
  // Shuffle the wave, not the rewards. Preserve the number of each kind
  // of opponent, leave the first pass readable and separate repeat attacks.
  function schedule(s,round) {
    const rand=s.rand,flank=['hook','split','pincer'];
    const pool=round.cards.filter(k=>k!=='P');
    if(!pool.length)return [];
    const pressure=s.rank>=.82 || s.loop>1;
    if(s.loop>1 || s.rank>=1.22){
      const i=pool.findLastIndex(k=>['wing','sweep','strafe','drones','airWing'].includes(k));
      if(i>=0)pool[i]=flank[Math.floor(rand()*3)];
    }
    const cards=[];
    for(const slot of round.cards){
      if(slot==='P'){cards.push(slot);continue;}
      let options=pool.filter(k=>cards.length || (k!=='hazard' && k!=='heavy' && k!=='stealth'));
      if(!options.length) options=pool;
      const fresh=options.filter(k=>k!==cards.at(-1));
      if(fresh.length)options=fresh;
      const pick=options[Math.floor(rand()*options.length)];
      cards.push(pick);
      pool.splice(pool.indexOf(pick),1);
    }
    if(pressure){
      const options=flank.filter(k=>k!==cards[1] && k!==cards[2]);
      cards.splice(2,0,options[Math.floor(rand()*options.length)]);
    }
    // Vary spacing inside disjoint slots. Keep the last exit window clear.
    const spacing=(round.span-3.6)/(cards.length-1);
    const jitter=Math.min(.57,Math.max(0,(spacing-.77)*.5));
    return cards.map((card,i)=>{
      const at=i?i*spacing+(rand()*2-1)*jitter:.05+rand()*.21;
      if(card==='P')return {at,i,kind:'supply',role:'P'};
      if(card==='stealth')return {at,i,kind:'sweep',role:'nighthawk'};
      const dispersed=['strafe','sweep','drones'].includes(card)&&rand()<.78;
      return {at,i,kind:card,dispersed};
    });
  }
  function configure(s,index) {
    const round=rounds[index];
    s.round=index;
    s.waveSeed=round.id;
    s.encounter=round.zone;
    s.sector=s.map.sectors[round.zone];
    // Start the shorter air leg at dusk so the Nighthawk still arrives at night.
    s.airAge=round.zone===2?5.7*(1+rounds.slice(0,index).filter(r=>r.zone===2).length):0;
    s.index=D.BOSSES[round.id].index;
    const tier=Object.keys(D.DIFFICULTIES).indexOf(s.level);
    const progress=index/Math.max(1,rounds.length-1);
    // Returning to the runway never resets the pressure of the prior lap.
    const ramp=s.loop===1?progress:1+.24*(s.loop-2+progress);
    s.rank=Math.min(1.6,s.difficulty.pressure+ramp);
    s.threat=Math.min(5,Math.floor(s.rank*5));
    s.speed=Math.min(1.1,.79+.21*s.rank);
    s.tempo=D.US_TEMPO[round.zone];
    // P10 stays equipped across laps. Give light hulls a fighting window
    // and a single, independently destroyable screening flight.
    const returning=s.loop>1 && round.hp<80000 && round.zone<=1;
    s.screen=returning?['wing','hook','split'][(index+s.loop)%3]:null;
    const hull=s.loop===1?round.hp:Math.max(round.hp,74000+round.hp*.21);
    s.hullHP=Math.round(hull*(1+tier*.085+Math.min(3,s.loop-1)*.04));
    s.plan=schedule(s,round);
    s.waveLength=round.span;
    return round;
  }
  return {rounds,random,configure};
})(window.IronGame);

window.IronGame.Score=(function({Audio:A,Data:D}) {
  const windowTime=3.25;
  function init(s) {
    Object.assign(s,{score:0,combo:0,mult:1,bestMult:1,bestCombo:0,remain:0,clean:0,cleared:0,bestChain:0});
  }
  function tick(s,dt) {
    if(s.payout && (s.payout.life-=dt)<=0)s.payout=null;
    if(!['wave','boss'].includes(s.phase)||s.boss?.dead)return;
    if(s.remain>0 && (s.remain-=dt)<=0) reset(s);
  }
  function reset(s){s.combo=0;s.remain=0;s.mult=1;}
  function add(s,base,chain=false) {
    if(chain) {
      s.combo++;
      s.bestCombo=Math.max(s.combo,s.bestCombo);
      s.remain=windowTime;
      const previous=s.mult;
      s.mult=Math.min(8,1+Math.floor(s.combo/5));
      s.bestMult=Math.max(s.mult,s.bestMult);
      if(previous<s.mult)A.rankUp?.(s.mult);
    }
    s.score+=base*s.mult;
  }
  function kill(s,t) {
    const b=s.boss;
    if(t.part && t.part!=='core')s.cooldown=Math.max(0,s.cooldown-1);
    if(t.part==='core') {
      const clean=s.misses===s.entryMiss;
      if(clean)s.clean++;
      s.cleared++;
      // Capture the loadout at the killing blow, before the wreck or loop transition.
      if(!s.practice)s.checkpointPending={after:s.waveSeed,loop:s.loop,sortie:s.sortie,power:s.power,sp:s.sp};
      const points=(b.mid?8000:16000)+(clean?6000:0)+Math.max(0,45-Math.floor(b.elapsed))*100;
      add(s,points,true);
      const extend=s.cleared%6===0 && s.lives<3;
      if(extend)s.lives++;
      s.payout={title:extend?'1UP':clean?'NO MISS':'BREAK',value:points*s.mult,life:2.35};
    } else if(t.part) add(s,1800,true);
    else if(!b || ++b.supportKills<=16) add(s,t.kind==='heavy'?900:t.ground?420:250,true);
  }
  function graze(s) {
    if(s.boss && ++s.boss.skims>72)return;
    s.sp=Math.min(D.SP_CAP,s.sp+1);
    add(s,80,true);
  }
  return {init,tick,kill,reset,add,graze,windowTime};
})(window.IronGame);
