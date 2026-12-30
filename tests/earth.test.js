'use strict';
// Run these tests with the unbundled game scripts, including its actual sound bank.
const test=require('node:test');
const assert=require('node:assert/strict');
global.window=global;
global.document={addEventListener(){}};
for(const file of ['data','missions','atlas','progression','audio','tactics','arsenal','roster','abilities',
  'operations','onslaught','formations','passage','orbital','crisis','campaign','earth-story','earth-reel',
  'earth-sound','earth-flight','earth-art','earth-scenes'])require('../js/'+file);
const {Data:D,Tactics:T,Progression:P,Arsenal:A,EarthStory:N,EarthFlight:F,EarthScenes:C,EarthLog:L,Reel:R}=IronGame;
const node=id=>N.lookup[id];
const step=1/120;
function start(id,carry={},settings={},report){
  return F.create(P.load(settings),node(id),carry,report);
}
function tick(s,t,driver){
  for(let i=0;i<Math.round(t/step) && !s.outcome;i++){
    if(driver)driver(s);
    F.advance(s,step);
  }
}
function steer(s) {
  const {player:p,boss:b}=s;
  let aim={x:b?.x||s.enemies.find(e=>e.path==='leader')?.x||210,y:569};
  if(s.cargo)aim=s.caught?s.dock:s.cargo;
  if(s.marks.length)aim=s.marks.find(m=>!m.at)||s.gather||{x:218,y:552};
  if(s.node.wave)aim.x=210+Math.sin(s.time*1.54)*123;
  if(b?.cast?.method===3)aim.x=b.cast.gap;
  const d=Math.max(1,Math.hypot(aim.x-p.x,aim.y-p.y)/(319*step));
  F.move(s,(aim.x-p.x)/d,(aim.y-p.y)/d);
  if((b?.opening || s.pad || s.node.wave && s.time>9 || s.id==='leaders' && s.time>1) && F.canCast(s,3))F.use(s,3);
}

test('chronology — the recorder is a forward cursor, including after every reload',()=>{
  const chapters=N.chapters.map(ch=>ch.day);
  assert.deepEqual(chapters,[-1,0,0,0,1,2,4,6,7,8,10,12,16,217,null]);
  assert.deepEqual(N.chapters.flatMap(ch=>ch.scenes),N.nodes.map(n=>n.id));
  assert.equal(new Set(N.nodes.map(n=>n.id)).size,N.nodes.length);
  const checkpoint=P.load({credits:711,operations:{legacy:true}});
  const log=L.read(checkpoint);
  const calls=new Set();
  let count=0;
  for(const n of N.nodes) {
    assert.equal(log.at,n.id);
    const ev=L.events(n);
    assert.equal(ev.launches.length,n.index>node('launch').index?4:0);
    assert.equal(ev.impacts+ev.detonations,0);
    assert.equal(ev.spent,n.index>node('choice').index?1:0);
    assert.equal(ev.bank,ev.spent?0:100);
    assert.equal(ev.roomOn,n.index<=node('window').index||n.index>node('ignite').index);
    assert.equal(ev.invitation,n.index>node('letter').index);
    assert.equal(ev.beacon,n.index>node('threat').index&&n.index<=node('orders').index);
    assert.equal(ev.aboard,n.index>node('release').index?2:0);
    assert.equal(ev.verification,n.index>node('letter').index);
    assert.equal(ev.landed,n.index>node('transit').index);
    assert.equal(ev.roundTrip,n.id==='ticket');
    assert.equal(ev.power,n.index>node('ignite').index);
    if(n.id==='ticket')break;
    let flight;
    if(n.kind==='fly'){
      assert.ok(F.briefs[n.id] && n.goal);
      assert.equal(L.commit(log,n),false);
      let previous;
      flight=F.create(checkpoint,n,log.carry,m=>{
        assert.equal(m.words,N.lines[m.cue]);
        assert.ok(m.words.length && m.duration/m.pace+1e-6>=N.readTime(m.words));
        if(previous)assert.ok(m.start>=previous.start+previous.duration,previous.cue);
        previous=m;
        L.record(log,n,m);
        calls.add(m.cue);
      });
      tick(flight,110,steer);
      assert.equal(flight.outcome,'won',n.id);
      assert.ok(flight.power>=1&&flight.power<=10 && flight.sp>=0&&flight.sp<=150);
      if(n.id==='brace'){
        assert.equal(flight.evacuated,36);
        assert.equal(flight.tenders.length,3);
        assert.ok(flight.strength>0);
      }
      if(n.ace){
        const b=flight.boss;
        assert.ok(b.dead && b.exit && b.parts.every(p=>p.dead));
        if(n.ace<=3)assert.ok(b.course.length>=2 && b.course.every(m=>m===n.ace-1));
        else assert.deepEqual(b.course.slice(0,4),[0,1,2,3]);
      }
      count++;
    }
    assert.ok(L.commit(log,n,flight,F.refit[n.id]?.[0]));
    assert.equal(L.commit(log,n,flight),false);
    L.checkpoint(checkpoint,log);
    const fresh=P.load(JSON.parse(JSON.stringify(checkpoint)));
    assert.deepEqual(L.read(fresh),log);
    assert.equal(fresh.credits,711);
    assert.ok(fresh.operations.legacy);
  }
  assert.equal(count,22);
  assert.deepEqual(log.carry.mods,['rig','guard','cells']);
  assert.equal(log.carry.rescues,5);
  for(const key of ['rig.radio0','rig.radio1','rig.radio2','rig.radio3','rig.radio8',
    'union.radio1','watch.radio9','pilot.stay','lin.crew','anna.brace','tech.radio0'])assert.ok(calls.has(key),key);
  assert.deepEqual(L.events(node('choice')).launches,['CN-US','RU-US','US-CN','US-RU']);
  assert.equal(C.date(node('go')),12);
  assert.equal(C.date(node('truth')),16);
  assert.deepEqual([0,1,2,3].map(i=>C.date(node('transit'),i)),[38,123,200,217]);
  assert.equal(C.date(node('ticket')),'10년 뒤');
  assert.equal(L.commit(log,node('ticket')),false);
  const copy=L.replay(log,7);
  copy.carry.power=1;
  L.checkpoint(checkpoint,copy);
  assert.deepEqual(L.read(checkpoint),log);
});

test('Korean line breaks keep phrases together, fit the canvas and preserve the original letter',()=>{
  const {wrap}=IronGame.EarthArt;
  const g={measureText:t=>({width:t.length})};
  assert.deepEqual(wrap(g,'아홉 도시가 멈췄어. 집으로 돌아가자.',17,18),['아홉 도시가 멈췄어.','집으로 돌아가자.']);
  assert.deepEqual(wrap(g,'모두 함께 돌아갈 수 있다.',9,18),['모두 함께','돌아갈 수 있다.']);
  assert.deepEqual(wrap(g,'이 손을 잡아.\n\n같이 가자.',12,18),['이 손을 잡아.','','같이 가자.']);
  assert.deepEqual(wrap(g,'UNISON 001',4,18),['UNISON','001']);
  for(const sentence of Object.values(N.lines)){
    const rows=wrap(g,sentence,24,18);
    assert.equal(rows.join(' '),sentence);
    assert.ok(rows.every(s=>s.length<=24),sentence);
  }
});

test('A delayed frame cannot eat into a new caption, trigger its later cues or skip a manual hold',()=>{
  const save=P.load({});
  for(const n of N.nodes){
    if(!n.lines && n.kind!=='fusion')continue;
    const f=C.build(n,save);
    for(const q of f.lines){
      if(!q.words || q.start<=0)continue;
      C.advance(f,q.start-f.t-.001);
      C.play(f,.31,true);
      assert.equal(f.line,q);
      assert.ok(f.at<=.040001 && f.at>=0,q.words);
      if(f.cursor<f.events.length)assert.ok(f.events[f.cursor].at>f.t);
      if(n.kind==='film'){
        C.advance(f,q.end-f.t-.012);
        C.play(f,.31,false);
        assert.equal(f.line,q);
        assert.ok(!f.finished && f.t<q.end);
      }
    }
    const seek=C.build(n,save);
    C.advance(seek,seek.total);
    assert.ok(seek.finished,n.id);
  }
});

test('Korean captions, instrumental audio and action continuity, including the 4 launches and 4 latches',()=>{
  const save=P.load({});
  const seen=new Set();
  for(const n of N.nodes){
    if(n.kind==='fly'){
      assert.match(n.goal,/[가-힣]/);
      assert.match(F.briefs[n.id],/[가-힣]/);
    }
    if(n.act)assert.match(n.act,/[가-힣]/);
    const film=C.build(n,save);
    let last=0;
    for(const q of film.lines){
      if(q.who)assert.ok(N.speakers[q.who],q.who);
      assert.ok(q.start>=last && q.end>q.start && q.end<=film.total);
      last=q.end;
      if(q.words)assert.match(q.words,/[가-힣]/,n.id);
      assert.ok(!('voice' in q));
      if(q.cue){
        assert.equal(q.words,N.lines[q.cue]);
        assert.ok(q.end-q.start+1e-6>=N.readTime(q.words),q.cue);
        seen.add(q.cue);
      }else if(q.words)assert.ok(['notice','musk','broadcast','request'].includes(q.who)||n.id==='exchange',q.words);
      if(q.who==='musk')assert.ok(!q.cue && ['exchange','timetable','bill'].includes(n.id));
    }
    for(const cue of film.events){
      assert.ok(cue.at<=film.total && cue.at>=0,n.id);
      assert.ok(!('voice' in cue));
    }
  }
  assert.deepEqual(Object.keys(R).sort(),['effects','files']);
  assert.deepEqual(Object.keys(R.files).sort(),['dawn','effects','lock','pulse','room']);
  for(const key in R.files)assert.ok(R.files[key].length>25000);
  assert.equal(Object.keys(R.effects).length,8);
  let end=0;
  for(const [at,len] of Object.values(R.effects)){
    assert.ok(at>end && len>.05);
    end=at+len;
  }
  for(const ch of N.chapters)for(const text of [ch.title,ch.place,ch.journal,ch.news])assert.match(text,/[가-힣]/);
  for(const text of Object.values(N.lines))assert.match(text,/[가-힣]/);
  assert.equal(seen.size,155);
  assert.equal(Object.keys(N.lines).length,180);
  const film=C.build(node('launch'),save);
  const salvos=film.events.filter(q=>q.name==='liftoff');
  assert.equal(salvos.length,4);
  assert.ok(salvos[1].at<film.lines.find(l=>l.beat==='seen').start);
  assert.ok(salvos[2].at>film.lines.find(l=>l.beat==='seen').end);
  const departure=C.build(node('release'),save);
  assert.equal(departure.events.filter(q=>q.name==='pin').length,4);
  assert.ok(node('choice').act.includes('100%'));
  assert.ok(node('window').switch && node('ignite').switch);
  assert.match(node('invitation').act,/HNL/);
  const original=node('letter').lines[0];
  assert.equal(original.who,'request');
  assert.ok(!original.cue && original.words.includes('먼저 알려 주세요.'));
  assert.ok(!N.nodes.slice(0,node('letter').index).some(n=>n.lines?.some(m=>m.who==='request')));
  assert.equal(N.speakers.request,'최초 요청서  /  02:13:07 UTC');
});

test('salvage failure is local. A dropped tow, retry, chapter replay and corrupt saves cannot advance the story',()=>{
  const save=P.load({earth:{'kizaru-standard':{at:'brace',carry:{mods:['rig','rig','oops'],power:900,sp:-1},radio:[null]}}});
  const log=L.read(save);
  assert.deepEqual(log.carry.mods,['rig']);
  assert.equal(log.carry.power,10);
  assert.equal(log.carry.sp,0);
  assert.equal(log.radio.length,0);
  const s=start('brace',log.carry);
  tick(s,31);
  assert.equal(s.outcome,'failed');
  assert.ok(!s.evacuated && !s.misses && s.reason.includes('다시 붙잡으세요'));
  assert.equal(L.commit(log,s.node,s),false);
  assert.equal(log.at,'brace');
  assert.ok(!L.replay(log,12));
  const fresh=start('brace',log.carry);
  assert.equal(fresh.timeLeft,30);
  assert.ok(!fresh.caught);
  tick(fresh,1.8,steer);
  assert.ok(fresh.caught && fresh.strength>s.strength);
  tick(fresh,29,steer);
  assert.ok(L.commit(log,fresh.node,fresh));
  L.checkpoint(save,log);
  assert.equal(L.read(save).at,'release');
  save.difficulty='overload';
  assert.equal(L.read(save).at,'dust');
  assert.equal(L.read(P.load({earth:{'kizaru-standard':{at:'__proto__'}}})).at,'dust');
});

test('allied hulls, clamp, passengers and rescue workers survive full power, chain damage, and all four skills',()=>{
  for(const id of ['mechanic','lane','brace','tanker','guard','pursuit']){
    for(let i=0;i<4;i++){
      const s=start(id,{power:10,sp:150});
      const crew=s.protected;
      assert.ok(crew.length>0);
      if(id==='lane') {
        tick(s,1.65,steer);
        // Decoys belong to the no-fire zone. Do not ricochet toward 708.
        assert.equal(F.use(s,i),i===1);
        assert.equal(s.sp,i===1?130:150);
      } else {
        for(let frame=0;frame<360&&!F.canCast(s,i);frame++)F.advance(s,step);
        assert.ok(F.use(s,i),id+' skill '+i);
      }
      for(const c of crew) {
        T.hit(s,c,1e6);T.strike(s,c,1e6);
        A.area(s,c,1111,1e5,4);
      }
      tick(s,5,x=>{
        if(x.ray?.lock)assert.ok(!x.ray.lock.civilian);
        if(id==='brace' && x.ray)assert.equal(x.ray.lock.path,'wreck');
        if(x.cargo)steer(x);
      });
      assert.ok(crew.every(c=>c.civilian && !c.dead && !c.flash && !('hp'in c)));
      assert.ok(!T.live(s).some(t=>t.civilian));
    }
  }
});

test('watching / skipping fusion cannot mutate the wing in play or advance combat time',()=>{
  const save=P.load({});
  const launch={power:9,sp:124,mods:['cells','guard'],seed:39381};
  const trial=steps=>{
    const f=C.build(node('coupling'),save);
    const pilot=f.pilot;
    for(let j=0;j<steps;j++)C.advance(f,f.total/steps);
    assert.equal(pilot.time,0);
    assert.equal(pilot.boss,null);
    const s=F.create(save,node('unison'),launch);
    tick(s,11.8,steer);
    return [s.time,s.seed,s.critSeed,s.dropSeed,s.power,s.sp,s.boss.course,s.boss.parts.map(p=>p.hp),s.fired,s.boss.x];
  };
  assert.deepEqual(trial(940),trial(1));
  assert.deepEqual(trial(0),trial(1));
});

test('the final linked sweep leaves a reachable gap on all three difficulties',()=>{
  for(const id of ['unison','pursuit']){
    for(const difficulty of Object.keys(D.DIFFICULTIES)){
      const s=start(id,{power:10},{difficulty});
      const b=s.boss;
      let gap,samples=0,margin=Infinity;
      s.player.safe=60; // Probe all sections, even when deliberately standing in incoming fire.
      for(let i=0;i<120*44 && !s.outcome;i++){
        F.advance(s,step);
        if(b.cast?.method===3 && b.cycle===4)gap=b.cast.gap;
        if(!gap)continue;
        if(b.spent>=4&&!b.opening)break;
        for(const y of [446,498,546,558,582,604,624]){
          const core={x:gap,y};
          for(const f of s.fields){
            if(f.age<f.delay||f.age>f.delay+f.duration)continue;
            for(let j=1;j<f.path.length;j++){
              margin=Math.min(margin,A.separation(f.path[j-1],f.path[j],core)-D.CORE-f.r);
              samples++;
            }
          }
          for(const bullet of s.bullets){
            margin=Math.min(margin,Math.hypot(bullet.x-gap,bullet.y-y)-D.CORE-bullet.r);
            samples++;
          }
        }
      }
      assert.ok(samples>1000 && margin>14,id+' '+difficulty+' '+margin);
    }
  }
});

test('Flight 708 crosses once without stopping. Pulling back risks the lane but never the passengers',()=>{
  for (const wrong of [0,.53,2]){
    const calls=[];
    const s=start('lane',{power:10,sp:150},{},m=>calls.push(m.cue));
    let x=-86,inside=0;
    for(let i=0;i<1600 && !s.outcome;i++){
      if(!s.finish && s.airTime>2 && inside<wrong) {
        F.move(s,0,-319*step);inside+=step;
      } else steer(s);
      F.advance(s,step);
      const jet=s.protected[0];
      assert.equal(s.shots.length,0);assert.ok(!s.ray);
      assert.ok(!jet.dead && !jet.flash);
      if(!s.airTime)continue;
      assert.ok(jet.x>x && jet.y>=216 && jet.y<=278);
      for(const e of s.enemies)assert.ok(e.y-jet.y>67);
      x=jet.x;
    }
    assert.equal(s.outcome,wrong>1?'failed':'won');
    if(!wrong)assert.deepEqual(calls,['air.radio0','air.radio1']);
  }
});

test('every displayed cut in the final rescue clears the tow socket, cabin and boarding craft by its full width',()=>{
  for(const difficulty of Object.keys(D.DIFFICULTIES)){
    for(const drifting of [false,true]){
      const s=start('brace',{power:10,sp:150},{difficulty});
      s.player.safe=60;
      let seen=0;
      tick(s,27,s=>{
        if(s.ray) {
          const {points,width}=s.ray;
          assert.equal(s.ray.lock.path,'wreck');
          for(const c of s.protected.filter(c=>c.depart!==1)){
            for(let j=1;j<points.length;j++){
              const d=A.separation(points[j-1],points[j],c);
              assert.ok(d>c.r+width/2,difficulty+' / '+c.name+' / '+d);
            }
          }
          seen++;
        }
        if(!drifting)steer(s);
        else {
          const dx=210+162*Math.cos(s.time*1.44)-s.player.x;
          const dy=369+255*Math.sin(s.time*1.32)-s.player.y;
          const k=Math.max(1,Math.hypot(dx,dy)/2.52);
          F.move(s,dx/k,dy/k);
        }
      });
      assert.ok(seen>20,difficulty+' '+drifting+' cutter never found a route');
    }
  }
});

test('the fuel hose feeds continuously across the cut until a visible clamp jams it. Breaking a link costs nothing',()=>{
  const film=C.build(node('couplers'),P.load({}));
  assert.ok(film.events.find(e=>e.name==='dock').at<film.lines.find(q=>q.cue).start);
  for(const difficulty of Object.keys(D.DIFFICULTIES)) {
    const stuck=start('guard',{power:1},{difficulty});
    stuck.player.safe=60;
    const types=new Set();
    tick(stuck,45,s=>{
      for(const e of s.enemies) {
        assert.ok(e.orbit && e.model<6 && e.nozzle>0);
        if(e.reel?.attached) {
          const {x,y}=e.reel;
          assert.ok(Math.hypot(x-s.feed.x,y-s.feed.y)<.01);
          types.add(e.model);
        }
      }
    });
    assert.equal(stuck.outcome,'won');
    assert.deepEqual([...types],[3,4,5]);
    assert.ok(stuck.feed.lost>6 && stuck.remaining===0);
    const freed=start('guard',{power:1},{difficulty});
    tick(freed,3.55);
    const tug=freed.enemies.find(e=>e.reel?.attached);
    assert.ok(tug);
    const {jointX,jointY}=tug.reel;
    const fuel=freed.remaining;
    tick(freed,.32);
    assert.ok(Math.abs(freed.remaining-fuel)<.01 && freed.feed.stalled);
    freed.sp=0;
    F.move(freed,jointX-freed.player.x,jointY-freed.player.y);
    tick(freed,.12);
    assert.equal(freed.feed.freed,1);
    assert.ok(!freed.feed.stalled && freed.sp>=7 && freed.remaining<fuel-.08);
    assert.ok(!freed.protected.some(p=>p.hp||p.dead));
  }
});

test('new flights and chapter replays cannot change a completed ticket or import later radio and refits',()=>{
  const save=P.load({});
  const main=L.read(save);
  main.at='ticket';main.started=true;
  main.carry.mods=['rig','flux','guard','focus','wake','cells','junk'];
  main.starts[2]={mods:['flux','cells']};
  main.radio=[{id:'brace',who:'lin',voice:'lin.crew',words:'legacy English text'}];
  L.checkpoint(save,main);
  const original=L.read(save);
  assert.deepEqual(original.radio,[{id:'brace',who:'lin',cue:'lin.crew'}]);
  assert.match(N.lines[original.radio[0].cue],/[가-힣]/);
  assert.deepEqual(original.carry.mods,['rig','guard','wake']);
  const early=L.replay(original,2);
  assert.deepEqual(early.carry.mods,[]);
  assert.deepEqual(early.radio,[]);
  assert.equal(L.replay(original,2,true),null);
  const whole=L.replay(original,0,true);
  assert.ok(whole.continuous && whole.carry.power===1 && !whole.carry.mods.length && !whole.carry.sp);
  assert.equal(L.commit(whole,node('dust'),null,'guard'),false);
  assert.ok(L.commit(whole,node('dust')));
  L.checkpoint(save,whole);
  assert.deepEqual(L.read(save),original);
});

test('each auxiliary fires from its own deployed tip and loses power if the central pack is severed',()=>{
  for(const id of ['raptor','dragon','felon','unison','pursuit'])for(const cut of [false,true]){
    const s=start(id),b=s.boss;
    s.fire=90;s.player.safe=90;
    let pack,seen=new Set(),last=0;
    tick(s,4.96,()=>{
      const a=b.cast;
      if(!a?.pods)return;
      for(const p of b.parts){
        assert.equal(p.x,p.ports[0].x);
        assert.equal(p.y,p.ports[0].y);
      }
      if(cut && !pack && !b.cloak && a.pods.some(p=>p.charge>.45)){
        pack=b.parts[2];
        T.hit(s,pack,pack.max);
        assert.ok(pack.dead && !b.dead);
      }
      for(const p of s.bullets){
        if(p.muzzle!=='pod'||seen.has(p))continue;
        seen.add(p);
        const dist=Math.min(...a.pods.map(o=>Math.hypot(o.tip.x-p.x,o.tip.y-p.y)));
        assert.ok(dist<2.1,id+' muzzle error '+dist);
      }
      last=Math.max(last,...a.pods.map(o=>o.arm));
    });
    assert.ok(last>.98);
    if(cut){
      assert.ok(pack && b.cast.pods.every(p=>p.cut && !p.charge && !p.fired),id);
      assert.equal(seen.size,0);
    }else assert.equal(seen.size,id==='raptor'||id==='felon'?4:2,id);
  }
});

test('the aircraft bank out under power, but the final tow rig stays in frame',()=>{
  for(const id of ['raptor','dragon','felon','unison','pursuit']){
    const s=start(id),b=s.boss;
    tick(s,1.5);
    b.spent=4;T.hit(s,b.parts[3],b.maximum);
    tick(s,step);
    assert.ok(s.finish && b.outbound && !s.bullets.length && !s.fields.length);
    const m=b.outbound;
    let prior={...m},distance=0;
    tick(s,7,()=>{
      const delta=Math.hypot(m.x-prior.x,m.y-prior.y);
      assert.ok(delta<5 && Math.abs(m.yaw-prior.yaw)<.048,'jump '+id);
      prior={...m};distance+=delta;
    });
    assert.equal(s.outcome,'won');
    if(id==='pursuit'){
      assert.equal(distance,0);
      const next=start('brace');
      assert.ok(Math.hypot(s.player.x-next.player.x,s.player.y-next.player.y)<1);
    }else {
      assert.ok(distance>399 && m.scale<.8 && m.y<0,id+' '+distance+' '+m.y);
      if(!b.joint)assert.ok(m.trail.length>12 && m.trail.length<40);
    }
  }
});

test('last live actuator traverses after a cut, launches at its barrel and shuts down before the empty station',()=>{
  for(const id of ['rail','relay','hangar'])for(const side of [0,1]){
    const s=start(id,{power:1,sp:150});
    const first=s.pad.arms[side],second=s.pad.arms[1-side];
    s.player.safe=30;s.fire=30;
    assert.ok(F.use(s,1));
    tick(s,1);
    for(const arm of s.pad.arms)assert.ok(Math.abs(arm.hp/arm.maximum-.45)<.00001);
    T.hit(s,first,first.hp);
    // The attack, normally resolved between the shot loop and cleanup,
    // goes through the same one-frame handover as a player attack.
    tick(s,.72);
    assert.ok(second.transfer && Math.abs(second.x-210)<9);
    assert.equal(s.pad.remaining,1);
    while(!s.pad.wave && s.time<3)tick(s,step);
    assert.equal(s.pad.wave,1);
    const origins=id==='hangar'?s.fields.map(f=>f.a):s.bullets.filter(p=>p.muzzle==='actuator');
    assert.ok(origins.length>=1);
    for(const o of origins)assert.ok(Math.hypot(o.x-second.muzzle.x,o.y-second.muzzle.y)<2);
    const waves=s.pad.wave;
    T.hit(s,second,second.hp);tick(s,3);
    assert.equal(s.outcome,'won');
    assert.equal(s.pad.wave,waves);
    assert.equal(s.pad.remaining,0);
  }
});

test('sortie seeds reproduce all three flight doctrines without repeating the same choreography on a new sortie',()=>{
  function track(id,seed){
    const s=start(id,{power:1,seed});
    s.player.safe=60;s.fire=60;
    const samples=[],paths=new Set();
    let cloaked=0;
    for(let i=0;i<1680;i++){
      F.advance(s,step);
      for(const e of s.enemies){
        paths.add(e.path);
        if(e.cloak)cloaked++;
        if(i%35===0)samples.push([e.x,e.y,e.bank]);
      }
    }
    return {samples,paths:[...paths].sort(),cloaked};
  }
  const types={deckwing:['deck'],converge:['fan','pass','reverse'],guard:['capture']};
  for(const [id,paths] of Object.entries(types)){
    const run=track(id,512);
    assert.deepEqual(run,track(id,512));
    assert.deepEqual(run.paths,paths);
    assert.ok(run.samples.length>60);
    assert.notDeepEqual(run.samples,track(id,71).samples,id);
    if(id!=='guard')assert.ok(run.cloaked>48);
  }
});


test('linked returns start from alternate flanks. Every charge inside both guide rails is safe and paid exactly once',()=>{
  for(const id of ['unison','pursuit'])for(const difficulty of Object.keys(D.DIFFICULTIES)){
    const s=start(id,{power:1,sp:0},{difficulty});
    // One P1 core, no outgoing damage. Inspect live hit geometry on three
    // consecutive returns, including the off-beat nozzles on the second one.
    s.player.safe=120;s.fire=120;
    const b=s.boss,episodes=[],rewards=[],links=[];
    let gap,current,last;
    const first=[];let margin=Infinity;
    for(let i=0;i<120*54;i++){
      F.advance(s,step);
      const a=b.cast;
      if(a?.method===3 && current!==a) {
        if(episodes.length===3)break;
        current=a;gap=a.gap;episodes.push(gap);
        s.player.x=gap;s.player.y=446;last=s.sp;links.push(a.reverseLink);
      }
      if(!gap)continue;
      if(current.award&&!current.logged) {
        current.logged=true;rewards.push([s.sp-last,s.power]);
      }
      if(current.vent && !current.cold) {
        current.cold=true;first.push([current.vent.z,current.vent.at]);
      }
      // Shortest distance of each live danger to the line segment between
      // the first and last legal centers, expanded by the gauge half-width.
      for(const f of s.fields)if(f.age>=f.delay&&f.age<=f.delay+f.duration){
        for(let j=1;j<f.path.length;j++){
          const p=f.path[j-1],q=f.path[j];
          for(const end of [p,q]){
            const dy=Math.max(446-end.y,0,end.y-632);
            margin=Math.min(margin,Math.hypot(end.x-gap,dy)-D.CORE-f.r);
          }
          for(const y of [446,632])margin=Math.min(margin,A.separation(p,q,{x:gap,y})-D.CORE-f.r);
        }
      }
      for(const p of s.bullets){
        const dy=Math.max(446-p.y,0,p.y-632);
        margin=Math.min(margin,Math.hypot(p.x-gap,dy)-D.CORE-p.r);
      }
    }
    assert.deepEqual(rewards,[[15,2],[15,3],[15,4]],id);
    assert.deepEqual(links,[false,true,false]);
    assert.equal(b.returned,3);
    assert.ok(episodes[0]>210 && episodes[1]<210 && episodes[2]===episodes[0]);
    assert.ok(first.length===3 && first[0][0]===1 && first[1][0]===-1 && first[1][1]<first[0][1]);
    assert.ok(margin>17,id+' '+difficulty+' '+margin);
  }
});

test('boarding needs a completed transfer. The pilot lets go and enters the same space as the approaching tug',()=>{
  const s=start('brace');
  tick(s,33,steer);
  assert.equal(s.outcome,'won');
  assert.equal(s.evacuated,36);
  assert.ok(s.reeling && s.tenders.every(o=>o.depart===1));
  assert.deepEqual([s.player.x,s.player.y],[299,265]);
  const f=C.build(node('release'),P.load({}));
  const pass=f.lines[0],manifest=f.lines[1];
  const locks=f.events.filter(q=>q.name==='dock');
  assert.equal(locks.length,2);
  assert.ok(locks[0].at>pass.start && locks[1].at<manifest.start);
  assert.ok(manifest.start>5);
});


test('one successful sweep powers one Q, only in combat. A miss, a missile and a passenger lane arm nothing',()=>{
  const trial=(kind='shot',id='raptor')=>{
    const s=start(id,{power:1,sp:150});
    s.fire=50;
    if(id==='lane')s.count=1;
    assert.ok(F.use(s,1));
    const blade=s.skills.at(-1);
    if(kind)s.bullets.push({kind,x:312,y:450,r:4,vx:0,vy:0});
    for(let j=0;j<56;j++)IronGame.Abilities.update(s,step);
    assert.equal(s.sp,130);
    return [s,blade];
  };
  const [s,blade]=trial();
  assert.ok(s.reflected && blade.caughtLight);
  assert.equal(s.bullets.length,0);
  assert.equal(F.use(s,0),true);
  assert.equal(s.reflected,false);
  assert.equal(s.skills.at(-1).reflected,true);
  assert.equal(s.sp,120);
  s.bullets.push({kind:'shot',x:84,y:511,r:4,vx:0,vy:0});
  for(let j=0;j<160;j++)IronGame.Abilities.update(s,step);
  assert.ok(!s.reflected && !s.bullets.length);
  assert.equal(F.use(s,0),true);
  assert.ok(!s.skills.at(-1).reflected);
  assert.equal(s.sp,110);
  for(const [kind,id] of [['shot','lane'],['mine'],['rocket'],[null]])assert.equal(trial(kind,id)[0].reflected,false);
  const [lost]=trial();
  lost.player.safe=0;T.damagePlayer(lost);
  assert.ok(!lost.reflected && !lost.skills.length);
  const [towed]=trial('shot','mechanic');
  F.move(towed,towed.cargo.x-towed.player.x,towed.cargo.y-towed.player.y);
  tick(towed,step);assert.ok(towed.caught && !towed.reflected);
  function damage(enable){
    const x=start('leaders',{power:1,sp:45});
    const dummy={x:233,y:218,hp:10000,stun:0,r:15};
    x.reflected=enable;x.enemies=[dummy];x.critSeed=989;
    F.use(x,0);
    for(let i=0;i<35;i++)IronGame.Abilities.update(x,step);
    const ray=10000-dummy.hp;
    for(let i=0;i<12;i++)IronGame.Abilities.update(x,step);
    return [ray,10000-dummy.hp-ray];
  }
  const base=damage(false);
  assert.ok(base.every(hit=>hit>0));
  assert.deepEqual(damage(true),base.map(hit=>hit*1.5));
});

test('bank stops grant charge only on absorbed damage and never reopen early after a burst',()=>{
  for(const id of ['raptor','dragon','felon','unison','pursuit']){
    const s=start(id,{sp:20});
    const b=s.boss,c=b.parts[3];
    const stops=b.joint?[.78,.54,.28,.095,0]:[.55,.12,0];
    assert.deepEqual(b.stops,stops);
    const prev=c.max*stops[0];
    T.hit(s,c,c.max-prev+c.max*.18);
    assert.equal(c.hp,prev);
    assert.equal(s.sp,26);
    assert.ok(b.shielded && b.heat<.088);
    b.shielded=0;
    assert.ok(F.sealed(b),'shield persists through a pause in fire');
    T.hit(s,c,c.max*8);
    assert.equal(s.sp,D.SP_CAP);assert.equal(c.hp,prev);assert.ok(!b.dead);
    b.spent++;
    assert.ok(!F.sealed(b));
    T.hit(s,c,1);
    assert.ok(b.lastStrike.active && !b.shielded);
    assert.equal(c.hp,prev-1);
  }
});

test('arrival follows the civil routes. The same checkpoint reproduces a wing after a legacy sortie',()=>{
  const save=P.load({sortie:1});
  const last=C.build(node('welcome'),save);
  assert.deepEqual(last.lines.map(q=>q.beat),['welcome','routes','reef','gate']);
  const wheels=last.events.find(q=>q.name==='rubber');
  const f=last.lines[2];
  assert.ok(Math.abs(wheels.at-f.start-3.8)<.00001);
  assert.ok(last.events.find(q=>q.name==='gift').at>wheels.at);
  const sortie=n=>{
    const s=F.create({...save,sortie:n},node('deckwing'),{seed:100460});
    tick(s,7);
    return [s.seed,s.critSeed,s.dropSeed,s.enemies.map(e=>[e.x,e.y,e.bank])];
  };
  assert.deepEqual(sortie(1),sortie(43));
});

test('Ult leaves four seconds of flight. A timed parry recovers 1.5 s once, even at double speed',()=>{
  const s=start('dragon',{power:1,sp:150});
  s.fire=60;
  assert.ok(F.use(s,3));
  assert.equal(s.sp,110);
  assert.equal(s.recharge,7);
  tick(s,3.25);
  assert.ok(!s.ultimateTime && !F.canCast(s,3) && F.canCast(s,1));
  assert.ok(Math.abs(s.recharge-3.75)<1e-7);
  F.pace(s,2);
  assert.equal(F.use(s,3),false);
  const amount=s.sp;
  F.use(s,1);
  // The sword can immediately refill SP on the next shield contact.
  // Measure the cost before combat resumes.
  assert.equal(s.sp,amount-20);
  for(const x of [277,318,119])s.bullets.push({kind:'shot',x,y:433,r:4,vx:0,vy:0});
  tick(s,.7);
  assert.ok(s.reflected);
  assert.ok(Math.abs(s.recharge-1.55)<1e-7);
  assert.ok(!F.canCast(s,3));
  tick(s,1.55);
  assert.ok(F.canCast(s,3) && s.recharge===0);
  assert.equal(start('dragon',{sp:150}).recharge,0);
});

// Observe the drawing commands, including partial curves. No browser or
// software rasterizer is needed for these geometry and cache invariants.
function trackEarthArt() {
  const sheet={},calls=[],surfaces=[];
  const canvas={width:840,height:1480};
  const g=new Proxy({canvas,globalAlpha:1,
    getTransform:()=>({a:canvas.width/420,d:canvas.width/420,b:0,c:0,e:0,f:0}),
    measureText:()=>({width:10}),createRadialGradient:()=>({addColorStop(){}})},
    {get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args])});
  const scope={
    window:{IronGame:{Stages:{hull:()=>sheet},Globe:{texture:''}}},
    Image:class {constructor(){this.width=this.naturalWidth=100;this.height=50;}},
    document:{createElement(name){
      assert.equal(name,'canvas');
      const c={getContext:()=>({drawImage(...args){c.crop=args;}})};
      surfaces.push(c);return c;
    }}
  };
  const file=require.resolve('../js/earth-art.js');
  require('node:vm').runInNewContext(require('node:fs').readFileSync(file,'utf8'),scope);
  return {V:scope.window.IronGame.EarthArt,sheet,g,calls,surfaces};
}
test('World track prefixes end on the flare, with four confirmed launches and distinct estimated paths',async()=>{
  const {V,g,calls}=trackEarthArt();
  await V.prime();
  function draw(style,t,n) {
    calls.length=0;
    V.globe(g,0,0,386,180,1,style,t,n);
    return calls.filter(c=>c[0]==='quadraticCurveTo');
  }
  assert.equal(draw('launch',1,0).length,0);
  const u=.2*1.47;
  const [curve]=draw('launch',.2,1);
  const dx=(261-114)*386/360,dy=(35-39)*180/150;
  const x=107*386/360+u*dx,y=51*180/150+u*(dy-4*37*180*(1-u)/238);
  assert.ok(Math.abs(curve[3]-x)<1e-9 && Math.abs(curve[4]-y)<1e-9);
  assert.ok(calls.some(c=>c[0]==='ellipse' && c[1]===curve[3] && c[2]===curve[4] && c[3]===2.75));
  assert.equal(draw('launch',1,4).length,4);
  assert.ok(calls.filter(c=>c[0]==='stroke').length<50);
  assert.equal(draw('guess',1,0).length,3);
  const estimated=calls.filter(c=>c[0]==='lineTo').length;
  assert.equal(draw('guess',1,3).length,3);
  assert.equal(estimated-calls.filter(c=>c[0]==='lineTo').length,42);
});
test('Locked rooms reuse one full-resolution plate, moving cameras read the original and exit frees it',()=>{
  const {V,g,sheet,calls,surfaces}=trackEarthArt();
  const frame=(x=0,k=0)=>{V.panel(g,'eDesks',k,x,-48);return calls.findLast(c=>c[0]==='drawImage')[1];};
  const a=frame();
  assert.deepEqual([a.width,a.height,a.crop[6]],[840,1480,-96]);
  assert.equal(frame(),a);
  assert.equal(frame(.5),sheet);
  V.trim(new Set(['eDesks']));
  assert.equal(frame(),a);
  assert.equal(surfaces.length,1);
  assert.notEqual(frame(0,1),a);
  g.canvas.width=420;g.canvas.height=740;
  const b=frame(0,1);
  assert.equal(b.width,420);
  V.trim(new Set());
  const c=frame(0,1);
  assert.notEqual(c,b);
  V.release();
  assert.notEqual(frame(0,1),c);
  assert.equal(surfaces.length,5);
});
