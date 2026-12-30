'use strict';
// Lantern is a duty station. No dialogue, rescue check or choice depends on
// the selected fighter, its primary weapon, or the pilot's origin.
window.IronGame.Crisis=(function({Data:D,Tactics:T,Audio:A}) {
  const beats={
    usa_apache:['OUTPOST','We took a hit. Close the airfield.','LANTERN','Open a way to the dock. Yun has the log.'],
    usa_abrams:['GARRISON','Seal the pier. Impound all recordings.','YUN','You switched on our beacon. Hear the tape.'],
    link_maya:['ITO · JAPAN','Turn back. Mines in the rescue lane.','LANTERN','Share your radar track. I will mark the boat.'],
    usa_sub:['VIRGINIA','High-speed contact inside the screen.','LANTERN','Break the lock before the launch.'],
    link_j20:['LIN · CHINA','You took our crew. Where are they?','YUN','Alive on my ship. Let me show you.'],
    usa_ford:['FORD','Strike group cleared for retaliation.','LANTERN','Stop the launches. The crews are alive.'],
    link_foxhound:['FAR EAST · RUSSIA','Turn south. Our early warning sites are live.','LANTERN','Check that track. A warhead would fall.'],
    usa_raptor_mid:['ALASKA','No flight plan. Intercept the courier.','YUN','Lost radar. Check behind you!'],
    link_hornet:['CONTROL · CANADA','Alaska handed us your track. Identify.','LANTERN','Compare your civil clock to mine.'],
    usa_blackbird:['RECON','Blackbird has the orbital pass on film.','LANTERN','Follow the survey run to its source.'],
    usa_nighthawk:['RECON','Lights out. Mask the downlink site.','LANTERN','Follow their return path to the coast.'],
    usa_raider:['RAIDER','Receiver compromised. Deny access.','YUN','Keep it online. We need a launch window.'],
    usa_fury:['RANGE','No launches under emergency orders.','LANTERN','Clear the pad for the recovery ship.'],
    usa_x37b:['FLIGHT','Recorder in the optical bay. Free it.','YUN','Look at the glass. No missile trail.'],
    link_rafale:['ESCORT · FRANCE','Falling debris over our relief fleet!','LANTERN','Give me a line to the airborne command.'],
    trident:['PARIS RELAY','Three unmanned jets. One rescue override.','LANTERN','That lens is jamming the recall. Disable it.'],
    usa_f47:['ESCORT','No approach to the command flight.','LANTERN','Carry the recall through the escort.'],
    usa_af1:['PARIS RELAY','The crewed flight turned west at dawn.','YUN','That is a drone replaying the order.']
  };
  // A successful challenge earns a witness, not a kill. Each one can take
  // over a different escort duty. The three buffers never persist into retry.
  const witnesses={
    link_maya:{key:'ito',name:'ITO',target:'usa_sub',x:.24,icon:'boat',hint:'Hold over the lifeboat for a radar fix.',reply:'We tracked no second missile.',support:'I can screen the rescue lane.'},
    link_j20:{key:'lin',name:'LIN',target:'usa_ford',x:.74,icon:'haedal',hint:'Hold over Haedal to show Lin the crew.',reply:'I see our crew. Sending my video.',support:'Crew confirmed. Covering the deck.'},
    link_hornet:{key:'tower',name:'YUKON',target:'usa_raider',x:.26,icon:'lens',hint:'Hold in the ring to sync civil time.',reply:'Both clocks agree. Sending the time code.',support:'Civil channel open. Flares away.'}
  };
  const records=Object.values(witnesses);
  const routes=[
    [[0,'LANTERN','Two launches. I saw the second one.'],[4.1,'YUN · KOREA','You saw a light. Did you see a missile?'],
      [8.3,'DISPATCH','Japan returned fire. China hit the base.'],[13,'YUN','You lit our beacon for two rescue crews.'],
      [17.5,'LANTERN','Withdraw my report. I need the original.'],[22,'YUN','Tag the lit gates. Get my people out.'],
      [31,'DISPATCH','US forces joined the fight. Our lane is shut.'],[37,'LANTERN','Then we open it. Get Haedal ready.']],
    [[0,'YUN','My recorder is aboard Haedal. Find us.'],[5,'ITO','Two sonar returns. Line up with each.'],
      [12,'YUN','Watch for our orange lifeboat.'],[17.12,'LANTERN','Got the recorder. Take the crew to port.'],
      [21,'YUN','Chinese boats are searching for their crew.'],[26,'DISPATCH','The carrier is launching a second wave.'],
      [29.75,'LIN','An orbital camera watched the rescue.'],[38,'LANTERN','We need that film before the strike.']],
    [[0,'DISPATCH','Convoy hit off Europe. Paris sent escorts.'],
      [7.44,'FAR EAST','An orbital test craft. Track it east.'],[10.6,'ALASKA','Handing pursuit to Canadian control.'],
      [16.67,'YUKON','Our survey track leads to a US test plane.'],[20,'RECON','Track ends in Florida. Find the receiver.'],
      [25,'YUN','They are blacking out Jacksonville.'],[30.6,'LANTERN','Keep the site alive until liftoff.']],
    [[0,'FLIGHT','Recovery ship fueled. Reach the launch pad.'],[6,'YUN','Three test jets share our rescue channel.'],
      [12,'LANTERN','The original is still in orbit. I’ll bring it down.'],
      [18.5,'LANTERN','The second flash was our beacon reflected in glass.'],[23,'YUN','Tell them before the fleet fires again.'],
      [27.44,'PARIS RELAY','We can patch you into the command flight.'],[30,'YUN','Our old rescue drones are locking us out.'],[33,'LANTERN','Relay is clear. Send my correction.']]
  ];
  const flights={
    inlet:['YUN','Follow the marker buoys to my ship.'],pursuit:['LIN','Follow the jet trail north. I have the convoy.'],
    lights:['FLIGHT','Cross the searchlights to the Cape.'],orbit:['FLIGHT','Rescue flight cleared. Protect the pickup.'],
    reentry:['FLIGHT','Recorder secured. Evade the wreckage.']
  };
  const sat=x=>Math.min(1,Math.max(0,x));
  function begin() {
    return {log:[],secured:[],attempted:[],relieved:[],screened:0,link:null,cover:null,call:'',text:'',key:null};
  }
  function say(st,from,line) {
    if (from===st.call && line===st.text) return;
    st.call=from;st.text=line;
    st.log.push([from,line]);
  }
  function startLink(st,w) {
    st.attempted.push(w.key);
    st.link={w,age:0,lock:0,done:false,active:false};
  }
  function contact(s,st,dt) {
    const l=st.link;
    if (!l) return;
    l.age+=dt;
    const {w}=l,t=l.age;
    l.x=D.WIDTH*(w.x+.046*Math.sin(t*.95));l.y=D.HEIGHT*(.71-.043*Math.sin(t*.61));
    if (l.done || t<1.6) return;
    l.active=t<10.6 && !T.returning(s) && !T.lost(s) && !s.player.entry && !s.mirror &&
      T.distance(l,s.player)<=47;
    if (t>=10.6) {
      l.done=true;l.fade=t;
      say(st,'DISPATCH','Link lost. Break through without cover.');
      return;
    }
    l.lock=sat(l.lock+dt*(l.active?1:-.30)/1.25);
    if (l.lock<1) {
      if(t>=2) say(st,'LINK  /  '+w.name,w.hint);
      return;
    }
    l.done=true;l.fade=t;l.active=false;
    st.secured.push(w.key);
    say(st,w.name,w.reply);
    T.effect(s,'wave',l.x,l.y,'#69ffe4',92,.46);
    A.signature('echoFound');
    // An identification pass lets the opposing patrol stand down early.
    // Bring the contact off the board through the ordinary exit sequence.
    if (!s.review) {
      const b=s.boss;
      b.cloak=null;b.disengaged=true;b.dead=true;
      s.ray=null;T.clear(s);
      s.midKills++; // Encounter count. The contact leaves without a kill or loot.
      s.stage.spawned--;
      s.player.safe=Math.max(s.player.safe,1.6);
    }
  }
  function screen(s) {
    const c=s.story.cover;
    if (!c || s.phase!=='boss' || s.boss?.def.id!==c.id || s.boss.dead || c.t<0 || c.t>1.34) return;
    // The escort cuts through red rounds only at its visible moving line.
    for (const bullet of s.bullets) {
      if (bullet.spent || Math.abs(bullet.y-c.y)>13 || Math.abs(bullet.x-c.x)>c.width) continue;
      bullet.spent=true;s.story.screened++;
      T.effect(s,'spark',bullet.x,bullet.y,'#77ffe0',16,.19);
    }
  }
  function assist(s,st,b,who,dt) {
    if (!st.cover && b.elapsed>=2.2 && !st.relieved.includes(b.def.id)) {
      st.relieved.push(b.def.id);
      st.cover={t:-.5,id:b.def.id,who};
      A.signature('gate');
    }
    const c=st.cover;
    if (!c) return;
    c.t+=dt;
    const u=sat(c.t/1.34);
    c.x=D.WIDTH*(.5+.28*Math.sin(Math.PI*(u-.5)));
    c.y=D.HEIGHT*(.83-u*.57);
    c.width=18+Math.sin(Math.PI*u)*D.WIDTH*.54;
    if (c.t<2.1) say(st,who.name,who.support);
    if (c.t>2.2) {
      st.cover=null;
      say(st,'LANTERN',beats[b.def.id][3]);
    }
  }
  function tick(s,dt) {
    const st=s.story;
    if (s.strike || s.mode!=='playing') return;
    if (s.passage) {
      if (s.passage.id==='pursuit' && !st.secured.includes('lin'))
        say(st,'YUN','Track the high trail. I have the convoy.');
      else say(st,...flights[s.passage.id]);
      return;
    }
    const b=s.boss || s.falling || s.wreck?.boss;
    const id=b?.def.id || (['approach','flyby','warning'].includes(s.phase)?s.waveSeed:null);
    if (st.key!==id) {
      st.key=id;st.link=null;st.cover=null;
      if (id && beats[id] && !(id==='usa_af1' && s.cutIns && s.phase==='approach'))
        say(st,...beats[id].slice(0,2));
    }
    if (s.phase==='clear') {
      say(st,'LANTERN','My beacon. My mistake. I give up command.');
      return;
    }
    if (s.phase==='wave') {
      if (s.space) {
        say(st,...(s.clock<7?['FLIGHT','Cut the links. The camera must stay intact.']:
          ['YUN','Find the frame just before the second flash.']));
      } else {
        const cues=routes[s.encounter];
        for(let i=cues.length-1;i>=0;i--) if (s.clock>=cues[i][0]) {
          const [,from,line]=cues[i];
          if(from==='LIN' && !st.secured.includes('lin')) say(st,'YUN','The log shows a camera overhead. Find it.');
          else if(from==='YUKON' && !st.secured.includes('tower')) say(st,'DISPATCH','An unknown survey plane followed that orbit.');
          else say(st,from,line);
          break;
        }
      }
      return;
    }
    if (!id || !beats[id]) return;
    if (id==='usa_af1' && s.phase==='approach') {
      // Keep the false ending intact until the incoming transmission.
      if (s.cutIns && s.clock<4.16) {say(st,'DISPATCH','Escort clear. Strike recalled. Stand by.');return;}
      if (s.clock>(s.cutIns?7.6:1.35)) say(st,'PARIS RELAY','That voice is a recording. Stop the relay!');
      else say(st,...beats[id].slice(0,2));
      return;
    }
    if (!b) return;
    if (s.phase==='down') {
      if (b.def.orbital) say(st,'YUN','Freeze there. That is the bridge window.');
      if (b.def.joint && !b.disengaged) say(st,'DISPATCH','Patrol disengaging. Corridor open.');
      return;
    }
    if (s.phase!=='boss' || b.dead || s.wreck) return;
    const w=witnesses[id];
    if (w && !st.attempted.includes(w.key)) startLink(st,w);
    if (!b.responseSent && b.elapsed>=(w ? .55 : 1.45)) {
      b.responseSent=true;
      say(st,...beats[id].slice(2));
    }
    if (w) contact(s,st,dt);
    const who=records.find(r=>r.target===id && st.secured.includes(r.key));
    if (who) assist(s,st,b,who,dt);
    if (id==='usa_af1') {
      if (b.exposed && b.elapsed>=9) say(st,'LANTERN','Cancel the strike. I gave you a false report.');
      else if (b.elapsed>=6) say(st,'YUN · TAPE','“Lantern, light the water. Two crews out there.”');
    }
  }
  function draw(g,s,stages) {
    const {link:l,cover:c}=s.story;
    const sprite=(img,x,y,h)=>{
      if (!img) return;
      const w=h*img.width/img.height;
      g.drawImage(img,x-w/2,y-h/2,w,h);
    };
    // Haedal runs along the marked channel, behind combat units.
    if (s.phase==='wave' && s.encounter===1 && s.clock<17.12) {
      const u=s.clock/17.12,x=D.WIDTH*(.37+.26*u),y=D.HEIGHT*(u*1.24-.12);
      g.save();g.translate(x,y);g.rotate(-.105);
      g.globalAlpha=sat(u*7)*sat((1-u)*8);
      for (const side of [-1,1]) for(let j=0;j<3;j++) {
        g.beginPath();g.moveTo(6*side,19-j*4);
        g.quadraticCurveTo(21*side,-16,side*(32+j*2),-87+5*Math.sin(6*s.time+j));
        g.strokeStyle='#e6ffff85';g.lineWidth=1.5;g.stroke();
      }
      sprite(stages.hull('link_haedal'),0,0,86);
      g.fillStyle='#032139';g.fillRect(-23,-62,46,13);
      g.fillStyle='#65ffdb';g.textAlign='center';g.font='bold 10px sans-serif';g.fillText('HAEDAL',0,-52);
      g.restore();
    }
    if (s.phase!=='boss') return;
    if (l && (!l.done || l.age-l.fade<.6)) {
      const {x,y,age:t}=l,k=sat((t-.36)/1.24),a=Math.PI*2;
      const ship=stages.hull('link_'+l.w.icon);
      g.save();
      g.globalAlpha=l.done?sat(1-(t-l.fade)/.6):k;
      const water=l.w.icon!=='lens';
      if (water) for(const side of [-1,1]){
        g.beginPath();g.moveTo(x+side*5,y+16);
        g.quadraticCurveTo(x+side*18,y,x+side*25,y-47);
        g.strokeStyle='#e0ffffc0';g.lineWidth=2;g.stroke();
      }
      sprite(ship,x,y-(1-k)**2*y,water?64:46);
      g.translate(x,y);
      for (const [r,end,color,width] of [[47,1,'#001826',7],[47,1,'#4cd9d8',1.6],
        [47,l.lock,l.active?'#fff7bc':'#66ffbe',5],[54,sat((10.6-t)/9),'#fff5cb',2]]) {
        g.beginPath();g.arc(0,0,r,-a/4,a*(end-.25));g.strokeStyle=color;g.lineWidth=width;g.stroke();
      }
      g.fillStyle='#00202cef';g.fillRect(-32,-72,64,15);
      g.textAlign='center';g.font='bold 11px sans-serif';g.fillStyle='#c7ffff';
      g.fillText(l.active?Math.floor(100*l.lock)+'%':'LINK',0,-61);
      g.restore();
    }
    if (c) {
      g.save();g.translate(c.x,c.y);
      g.globalAlpha=sat((c.t+.5)*2)*sat((2.2-c.t)*1.3);
      if (c.who.key==='ito') {
        // A ship keeps station. Its interceptor travels to the clearing front.
        const dx=D.WIDTH*.23-c.x,dy=D.HEIGHT*.9-c.y;
        g.save();g.translate(dx,dy);g.rotate(Math.PI);
        sprite(stages.hull('link_maya'),0,0,98);
        g.restore();
        if(c.t>0 && c.t<1.34) {
          g.beginPath();g.moveTo(dx,dy-36);g.lineTo(0,0);
          g.strokeStyle='#c5fff7a4';g.lineWidth=2;g.stroke();
          g.fillStyle='#eaffee';g.beginPath();g.arc(0,0,4,0,2*Math.PI);g.fill();
        }
      } else {
        g.save();g.rotate(Math.PI+.38*Math.sin(Math.PI*sat(c.t/1.34)));
        sprite(stages.hull(c.who.key==='lin'?'link_j20':'link_hornet'),0,0,82);g.restore();
      }
      if (c.t>0 && c.t<1.34) {
        const beam=g.createLinearGradient(-c.width,0,c.width,0);
        beam.addColorStop(0,'#48ffe622');beam.addColorStop(.5,'#dbfff4');beam.addColorStop(1,'#48ffe622');
        g.fillStyle=beam;g.fillRect(-c.width,-2,c.width*2,4);
        for(let i=-10;i<=10;i++) g.fillRect(c.width*i/10,3,1,10+7*Math.sin(i*4-c.t*13));
      }
      g.restore();
    }
  }
  function ending(st) {
    const n=st.secured.length;
    return [n===3?'JOINT CEASEFIRE':n?'RESCUE CORRIDOR':'STRIKE ON HOLD',
      n===3?'Three independent records verify your correction. Both fleets stand down. Yun brings the crews home.':
      n?'The witnesses win a corridor for Haedal. A wider truce still hangs on the hearing.':
      'The orbital film buys one hour. Yun waits offshore for permission to return.',
      'You surrender command and testify under your own name.'];
  }
  return {begin,tick,draw,screen,ending,beats,witnesses};
})(window.IronGame);
