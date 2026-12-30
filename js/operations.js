'use strict';
// Field tactics for the international missions. All launches have a visible
// source. Delayed rounds share the same impact and cancel rules as US ordnance.
window.IronGame.Operations=(function ({Data:D,Tactics:T,Audio:A,Arsenal,Atlas}) {
  const PI=Math.PI;
  const navalNames={RUS:'Zircon',IND:'BrahMos',SWE:'RBS 15',FRA:'Exocet',TUR:'Atmaca'};
  // Both legs mix close formations and ranged support. The last group
  // enters early enough to complete a pass before the next encounter.
  const schedules=[
    [[0,'ground'],[1.2,'supply','P'],[2,'formation'],[3.2,'ground'],[4.4,'formation'],[5.7,'heavy','SP'],[7,'hazard'],[8.5,'formation'],
      [10.3,'ground'],[11.9,'formation'],[13.6,'heavy','SP'],[14.9,'ground'],[16.2,'hazard'],[17.4,'formation'],[18.9,'ground'],
      [22.3,'formation'],[23.4,'supply','P'],[24.3,'ground'],[25.5,'formation'],[27,'hazard'],[28,'heavy','SP'],[29.8,'formation'],
      [31.5,'ground'],[33,'formation'],[34.4,'heavy','SP'],[35.7,'hazard'],[37.4,'ground'],[38.7,'formation'],[40.1,'ground']],
    [[0,'formation'],[1.3,'supply','P'],[2,'ground'],[3.6,'formation'],[5,'heavy','SP'],[6.4,'hazard'],[7.9,'ground'],[8.6,'formation'],
      [10.2,'ground'],[11.9,'heavy','SP'],[13.3,'formation'],[14.7,'hazard'],[15.9,'ground'],[17.6,'formation'],
      [21.4,'ground'],[22.6,'supply','P'],[23.8,'formation'],[25.4,'ground'],[26.8,'hazard'],[28.1,'heavy','SP'],[29.4,'formation'],
      [31.1,'ground'],[32.7,'formation'],[34.4,'heavy','SP'],[36.1,'hazard'],[37.5,'formation'],[39,'ground'],[40.4,'formation']],
    [[0,'formation'],[1.2,'supply','P'],[2.1,'formation'],[3.8,'heavy','SP'],[5,'formation'],[6.5,'hazard'],[7.9,'formation'],
      [9.5,'formation'],[11.2,'heavy','SP'],[12.6,'formation'],[14.1,'hazard'],[15.4,'formation'],[16.9,'formation'],
      [20.3,'formation'],[21.8,'supply','P'],[22.8,'heavy','SP'],[24.3,'formation'],[25.4,'hazard'],[26.8,'formation'],
      [28.6,'formation'],[30.2,'heavy','SP'],[31.7,'formation'],[33.2,'hazard'],[34.9,'formation'],[36.6,'formation']],
    [[0,'formation'],[1,'supply','P'],[2.1,'heavy','SP'],[3.5,'formation'],[4.8,'hazard'],[6,'formation'],[7.2,'heavy','SP'],
      [8.7,'formation'],[10.1,'formation'],[11.4,'heavy','SP'],[12.9,'hazard'],[14.6,'formation'],[15.9,'formation'],
      [18.8,'formation'],[20.5,'supply','P'],[22,'formation'],[23.2,'hazard'],[24.4,'heavy','SP'],[25.9,'formation'],
      [27.4,'formation'],[28.6,'heavy','SP'],[30.1,'hazard'],[31.5,'formation'],[33.1,'heavy','SP'],[34.7,'formation']]
  ];
  // First attack is the weapon's signature. Remaining cards depend on
  // platform and mission, so even the same airframe can fly different roles.
  const roles={
    tank:['hammer','rake','barrage','relay'], gun:['siege','hammer','relay','salvo'],
    rockets:['salvo','siege','relay','hounds'], flak:['aegis','barrage','rake','helix'],
    ifv:['relay','rake','hammer','barrage'], train:['siege','barrage','salvo','rake'],
    battery:['aegis','hounds','salvo','helix'], sub:['surf','squall','salvo','relay'],
    patrol:['rake','surf','relay','squall'], frigate:['surf','barrage','aegis','salvo'],
    destroyer:['salvo','aegis','hounds','barrage'], carrier:['escort','aegis','hounds','squall'],
    landing:['escort','squall','rake','barrage'], rotor:['hounds','rake','relay','hunt'],
    jet:['hunt','helix','rake','hounds'], prop:['hunt','relay','barrage','rake'],
    drone:['rake','hunt','helix','relay'], command:['escort','relay','aegis','helix'],
    transport:['escort','carpet','relay','barrage'], bomber:['carpet','hounds','veil','salvo']
  };
  // Give each family a signature that uses its actual mounts. The final
  // engagements vary by country even where a prototype program is shared.
  const specialty={
    tank:'bracer',gun:'flak',rockets:'salvos',flak:'flak',ifv:'bracer',train:'bracer',battery:'salvos',
    patrol:'scout',sub:'sonar',frigate:'wake',destroyer:'vls',carrier:'squadron',landing:'scout',
    rotor:'rotary',jet:'bank',drone:'scissors',command:'squadron',prop:'bank',
    transport:'squadron',bomber:'cluster'
  };
  const trials={
    KOR:'vls',JPN:'bank',CHN:'cluster',RUS:'cluster',EUR:'scout',ISR:'salvos',IND:'scissors',
    GBR:'sonar',TUR:'squadron',AUS:'wake',SWE:'wake',BRA:'sonar',FRA:'squadron',DEU:'vls',
    ITA:'scissors',ESP:'sonar',NLD:'wake',NOR:'vls',FIN:'scout',POL:'vls',UKR:'salvos',
    CZE:'bank',SRB:'scissors',CHE:'squadron',AUT:'bank',ROU:'scissors',SVK:'bracer',BEL:'wake',
    DNK:'bank',GRC:'squadron',PAK:'scout',TWN:'sonar',IRN:'wake',SGP:'squadron',IDN:'bank',
    ARE:'scissors',PRK:'vls',ZAF:'rotary',EGY:'rotary',CAN:'vls',ARG:'bank',CHL:'scout'
  };
  function deck(def) {
    if (def.id==='usa_fury') return ['escort','helix','scissors'];
    if (def.hull==='usa_raptor') return ['blindside','mirror','afterburn'];
    const extra=roles[def.kind].filter(k=>k!==def.pattern);
    const final=def.branch===3 && !def.mid;
    for (let i=0;i<def.index%extra.length;i++) extra.push(extra.shift());
    const special=final?trials[def.country]:specialty[def.kind];
    // No duplicates even if a primary attack is already in the family's
    // rotation. Keep the platform-specific or prototype move for the finale.
    const reserve=def.medium==='sea'?['salvo','surf','squall','barrage','aegis','relay']:
      def.medium==='land'?['barrage','rake','relay','hammer','siege','salvo']:
      ['hounds','rake','helix','barrage','hunt','relay'];
    const pool=new Set([def.pattern,...extra,specialty[def.kind],...reserve]);
    pool.delete(special);
    const moves=[...pool].slice(0,def.mid?2:5).concat(special);
    if (def.kind==='sub') moves[1]='breach';
    return moves;
  }
  // Normalized mount locations are measured from the center of each hull.
  // Port pairs stay inside the drawing when a wide aircraft banks or dives.
  function geometry(def) {
    if (def.fusion) {
      const width=Math.min(D.WIDTH*.91, D.HEIGHT*.427*def.ratio);
      return {width,height:width/def.ratio,top:width/def.ratio*.5+50};
    }
    const info=Atlas[def.hull], kind=def.kind, air=def.medium==='air', sea=def.medium==='sea';
    const ratio=def.joint?def.ratio:info?info.rect[2]/info.rect[3]:def.hull==='usa_raptor'?592/800:.92;
    const small=def.joint?1:def.hull==='usa_raptor'?.995:def.mid?.82:1;
    let width,height;
    if (air && kind!=='rotor') {
      width=Math.min(D.WIDTH*(kind==='bomber'?.89:.72)*small,440*small,312*small*ratio);
      height=width/ratio;
    } else {
      height=(sea?337:kind==='rotor'?257:284)*small;
      // Narrow decks still need separate firing lanes for both mounts.
      const minimum=sea?(kind==='sub'?.34:.43):0;
      width=Math.min(D.WIDTH*.69,height*(def.joint?ratio:Math.max(minimum,ratio)));
    }
    const top=Math.max(131,height*.5+28);
    return {width,height,top};
  }
  // A propeller aircraft and a delta wing do not carry guns at the same
  // height. Snap off-hull pairs to the nearest solid row on BOTH wings.
  // Keep the emitter, hit area, flash and damage decal on the same point.
  const mountCache=new Map();
  function layout(def) {
    if (def.ports) return def.ports;
    if (mountCache.has(def.hull)) return mountCache.get(def.hull);
    const {kind,medium}=def, air=medium==='air', sea=medium==='sea', sub=kind==='sub';
    if (def.hull==='usa_raptor') return [[-.244,-.025],[.244,-.025],[-.058,-.366],[0,.425]];
    if (def.id==='usa_fury') return [[-.252,.012],[.252,.012],[-.108,.115],[0,.402]];
    const mask=Arsenal.hullMask(def.id==='usa_fury'?def.id:def.hull);
    const paint=(x,y)=>!!(mask[y] & (1<<x));
    function pair(u,v,min,max) {
      const col=Math.floor(16+u*32), row=Math.floor(16+v*32);
      if (paint(col,row) && paint(Math.floor(16-u*32),row)) return [u,v];
      let best=Infinity, point;
      for(let i=16+min;i<=16+max;i++) for(let j=1;j<31;j++) {
        const opposite=31-i;
        if(!paint(i,j) || !paint(opposite,j)) continue;
        // Prefer a seat just inside the edge over an isolated antenna.
        const solid=paint(i,j-1) && paint(i,j+1) && paint(opposite,j-1) && paint(opposite,j+1);
        const dist=(i-15.5-u*32)**2+(j-15.5-v*32)**2+(solid?0:6);
        if (dist<best) {best=dist;point=[(i-15.5)/32,(j-15.5)/32];}
      }
      return point || [u,v];
    }
    const side=air ? .297 : sub ? .237 : sea ? .309 : .33;
    const row=kind==='rotor' ? .108 : air ? -.062 : sub ? .057 : sea ? .07 : .132;
    const muzzle=kind==='gun'||kind==='tank' ? .468 : sub ? .437 : air ? .26 : sea ? .254 : .265;
    const [x,y]=pair(side,row,6,13);
    const [ex,ey]=pair(.125,air?-.202:-.245,2,5);
    const result=[[-x,y],[x,y],[-ex,ey],[0,muzzle]];
    mountCache.set(def.hull,result);
    return result;
  }
  function locate(b) {
    const air=b.def.medium==='air', sea=b.def.medium==='sea';
    const {width:w,height:h,top}=geometry(b.def);
    b.width=w;b.height=h;
    const t=Math.max(0,b.age-1.15), v=t*(.54+(b.def.index%7)*.047);
    const dive=b.dive?Math.sin(Math.min(1,b.dive/1.43)*PI)**2:0;
    const amp=Math.min((D.WIDTH-w)*.465,air?196:sea?100:65);
    b.x=D.WIDTH/2+amp*Math.sin(v)*(air?.81+.19*Math.cos(v*1.83):.88);
    b.y=top+Math.sin(v*1.92)*(air?21:8)+dive*D.HEIGHT*.16-Math.max(0,1-b.age/1.15)**2*(top+h*.57);
    b.bank=air ? .105*Math.sin(v*1.6) : 0;
    if (b.turn) {
      const u=b.turn.time/1.65, arc=Math.sin(PI*u)**2;
      b.bank+=b.turn.dir*.46*arc*(b.turn.cross?Math.cos(PI*u):1);
      b.y+=D.HEIGHT*.12*arc;
    }
    if (b.def.joint) {
      const sweep=Math.sin(v*1.9),arc=Math.sin(v*.93);
      if (b.def.fusion) {
        b.bank=.068*sweep;
        b.y+=13*arc;
      } else if (b.def.id==='link_maya') {
        b.bank=.081*arc;
        b.x=D.WIDTH/2+amp*.6*arc;
      } else if (b.def.id==='link_foxhound') {
        b.bank+=.09*sweep;b.y+=17*arc;
      } else if (b.def.id==='link_hornet') b.bank+=.17*sweep;
      else if (b.def.id==='link_rafale') {
        b.x+=.12*amp*sweep;b.bank-=.22*arc;
      }
    }
    specialPose(b);
    const mounts=layout(b.def);
    const c=Math.cos(b.bank),s=Math.sin(b.bank);
    for (const p of b.parts) {
      const [u,z]=mounts[p.index];
      p.r=p.index===3?21:T.clamp(w*.086,9,18);
      p.ports.forEach((pt,j)=>{
        const x=(j?-u:u)*w,y=z*h;
        pt.x=b.x+x*c-y*s;pt.y=b.y+y*c+x*s;
      });
      p.x=p.ports[0].x;p.y=p.ports[0].y;
    }
  }
  // The simulation owns the queue. Drawing, including the attract-mode
  // preview, never consumes randomness or advances the firing sequence.
  const ease=t=>{t=T.clamp(t,0,1);return t*t*(3-2*t);};
  function specialPose(b) {
    const c=b.cloak;
    if (c?.type==='deep') {
      const u=ease((c.age-.18)/(c.delay-.21)), v=ease((c.age-c.delay-.27)/.87);
      const arc=Math.sin(Math.PI*u), sign=c.side;
      const sweep=({track:.09,flank:.27,arc:.34,hook:-.25,rise:0})[c.route];
      let x=c.ox+(c.x-c.ox)*u+sign*D.WIDTH*sweep*arc;
      let y=c.oy+(c.y-c.oy)*u;
      if (c.route==='rise') y+=arc*D.HEIGHT*.15;
      if (c.route==='hook') x+=D.WIDTH*sign*.19*Math.sin(2*PI*u);
      if (c.small) { b.x=c.ox; b.y=c.oy; }
      b.x+=(T.clamp(x,24,D.WIDTH-24)-b.x)*(1-v);
      b.y+=(y-b.y)*(1-v);
      b.bank=sign*arc*sweep*.93;
    }
    if (b.rear && b.age<1.75) {
      const u=ease((b.age-1.15)/.60);
      b.x=D.WIDTH*.5+(b.x-D.WIDTH*.5)*u;
      b.y=D.HEIGHT*.247+(b.y-D.HEIGHT*.247)*u;
    }
    const a=b.ambush;
    if (!a) return;
    const u=ease((a.age-.18)/.55), v=1-ease((a.age-a.end+.85)/.85);
    const sweep=a.move==='afterburn'?ease((a.age-1.02)/1.33):a.move==='echoPass'?ease((a.age-1.41)/.85):0;
    const lane=a.move==='mirror'?a.side*.127:a.side*.218;
    const x=D.WIDTH*(.5+lane*(1-2*sweep));
    b.x+=(a.ox+(x-a.ox)*u-b.x)*v;
    b.y+=Math.sin(PI*sweep)*D.HEIGHT*.156*v;
    b.bank+=a.side*(.47*Math.sin(PI*sweep)-.15)*u*v;
  }

  function create({spawn,fire,fan,aim,payload,nextAttack,submerge}) {
    function support(s) {
      const {sector,map,midDefeated}=s;
      const escorts=midDefeated?sector.after:sector.before;
      const def=D.BOSSES[midDefeated?sector.boss:sector.midboss];
      const medium=sector.crossing || s.encounter===3 ? def.medium : ['land','sea','air'][s.encounter];
      const available=escorts.filter(k=>D.medium(D.HULLS[k])===medium);
      const hull=medium==='land'?map.gunHull:available[(def.index+s.encounter)%available.length];
      const kind=D.HULLS[hull];
      const type=kind==='gun'?'shell':kind==='sub'?'torpedo':
        kind==='battery'||medium==='air'?'intercept':'cruise';
      const label=medium==='land'?map.gunName:kind==='sub'?'Torpedoes':
        medium==='sea'?(navalNames[map.code] || 'Fleet missiles'):map.code==='EUR'?'Taurus':'Interceptors';
      const side=s.hazardCount%2?-1:1;
      const source=spawn(s,'heavy',D.WIDTH*(.5+side*.21),-44,
        {hull,r:26,hp:850*s.difficulty.hp,battery:true,ground:medium!=='air',fire:99,cargo:'SP',side});
      const muzzle=type==='shell'?40:kind==='sub'?42:medium==='air'?12:23;
      const variant=(Math.floor(def.index/8)+s.encounter+Number(midDefeated))%4;
      function lock(dx,delay) {
        const round=payload(s,type,source,delay,dx,muzzle);
        round.label=label;
        return round;
      }
      const first=lock(0,1.12);
      // The moving emitter remains vulnerable until each individual shot.
      if (variant===0) first.fragments=s.threat>=3?12:8;
      else if (variant===1) {
        first.bend=side*78;
        lock(-side*38,1.46).bend=-side*53;
      } else if (variant===2) {
        first.arc*=.7;
        const other=lock(side*48,1.12);
        other.flight+=.35;
      } else {
        first.flight+=.3;
        if (s.threat>=2) lock(-side*29,1.59);
        if (s.threat>=3.5) lock(side*39,1.94);
      }
      A.playEnemyLockOn();
    }
    function salvo(s,b) {
      b.round++;
      const lead=nextAttack(b), hard=b.exposed;
      const [, ,engine,core]=b.parts;
      const sides=b.parts.slice(0,2).filter(p=>!p.dead);
      const barrels=sides.length?sides:[core];
      const side=b.round%2?1:-1;
      const v=169+17*s.threat+(hard?24:0)+b.def.branch*6;
      const gap=1.8-.09*s.threat+(b.mid?.19:0)-(hard?.17:0);
      const queue=b.queue=[];
      const repeat=(n,interval,part,emit)=>{
        for(let j=0;j<n;j++) queue.push({delay:j*interval,part,emit:()=>emit(j)});
      };
      const flash=o=>T.effect(s,'burst',o.x,o.y,'#fff5b7',21,.18);
      function launch(o,kind,i,dx) {
        payload(s,kind,o,.55+.21*i,dx,0);
      }
      function ring(o,angle,n) {
        for(let j=0;j<n;j++) {
          const a=angle+j*2*PI/n;
          if (Math.cos(a-aim(s,o))<.983) fire(s,o,a,v*.74,'cross');
        }
      }
      const formation=b.mid?s.sector.before:s.sector.after;
      function missile(o,angle,speed,steer) {
        const m=fire(s,o,angle,speed,'rocket');
        m.steer=steer;
      }
      // Units deployed by a boss are regular targets. In review they still
      // take the same flight paths and fire their full attack.
      function dispatch(port,dir,hull,delay,sea) {
        queue.push({delay,part:port,emit:()=>{
          if (port.dead) return;
          spawn(s,sea?'gunboat':'fighter',port.x,port.y,{
            hull,bank:0,side:dir,sortie:true,patrol:sea,
            fire:sea?.85:.58,hp:(sea?178:96)*s.difficulty.hp
          });
          flash(port);
        }});
      }
      b.timer=gap;
      if (b.def.fusion) {
        // Queue each shot on a live store. A broken rail cancels its own
        // bursts. A surviving optical head can still return fire alone.
        b.timer=hard?2.12:2.48;
        const count=hard?7:6;
        const ping=(p,a,n,v0,d)=>{flash(p);fan(s,p,n,v0,d,a,'cross');};
        const pair=emit=>barrels.forEach(p=>emit(p,p.index===0?1:p.index===1?-1:side));
        switch(lead) {
          case 'pincers':
            pair((p,d)=>repeat(count,.245,p,i=>ping(p,PI/2+d*(.44-i*.153),3,v,.137)));
            break;
          case 'vector':
            pair((p,d)=>repeat(4,.324,p,i=>{
              flash(p);missile(p,PI/2+d*(.97-.35*i),178,.8);
            }));
            repeat(5,.35,core,j=>ping(core,aim(s,core),j%2?3:1,v*1.2,.3));break;
          case 'refract':
            repeat(count,.221,core,j=>{
              for (const d of [-1,1]) ping(core,PI/2+d*(.14+.116*j),3,v*.83,.123);
            });
            pair((p,d)=>repeat(3,.63,p,j=>ping(p,aim(s,p)-d*.07,1,v*1.26,0)));break;
          case 'ladder':
            pair((p,d)=>repeat(5,.293,p,j=>{
              const gate=(j+(d<0?1:0))%3;
              for(let i=0;i<5;i++) if(i!==gate+1) ping(p,PI/2+(i-2)*.192,1,v*.85,0);
            }));break;
          case 'eddy':
            pair((p,d)=>repeat(12,.126,p,j=>ping(p,PI/2+d*Math.cos(.43*j)*.81,2,v*.85,.193)));
            break;
          case 'salute':
            repeat(4,.399,core,j=>ping(core,aim(s,core),hard?7:5,v*1.09,.175));
            pair((p,d)=>repeat(4,.361,p,j=>ping(p,PI/2+d*.254*(j-1),2,v*.71,.133)));
            break;
        }
        A.signature(lead==='vector'?'intercept':lead==='refract'?'pulse':'barrage');
        return;
      }
      if (lead==='breach') { submerge(s,b);return; }
      if (b.def.hull==='usa_raptor') {
        const move=lead,end=move==='echoPass'?3.38:move==='afterburn'?3.04:move==='mirror'?2.93:2.69;
        // Commit the wing stores to the old sighting before breaking
        // contact. They keep flying after the Raptor disappears.
        for (const p of sides) {
          const side=p.index?1:-1;
          const a=aim(s,p);
          if (move==='echoPass') {
            const m=fire(s,p,a+side*.46,137,'mine');
            m.fuse=1.67;m.count=6;m.echo=true;
          } else if (move==='afterburn') fire(s,p,a,209,'cross');
          else {
            const m=fire(s,p,a+side*.48,179,'rocket');
            m.steer=.82;
            if (move==='blindside' && p===sides[0]) fire(s,p,a,274,'aim');
          }
          T.effect(s,'muzzle',p.x,p.y,'#ffb845',25,.134,{angle:a});
        }
        b.cloak=b.ambush={type:'raptor',age:0,ox:b.x,oy:b.y,move,end,side:b.x>D.WIDTH/2?-1:1,
          x:T.sight(s).x,y:T.sight(s).y,emitted:0};
        b.timer=end+.16;A.signature('vanish');return;
      }
      switch (lead) {
        case 'bracer': {
          const count=hard?4:3;
          for (const [i,p] of barrels.entries()) repeat(count,.31,p,j=>{
            const a=PI/2+[1,-1][i]*(.07+j*.16);
            flash(p);fire(s,p,a,v*1.29,'aim');
            fire(s,p,a,v*.78,'cross');
          });
          repeat(2,.53,core,()=>{flash(core);fire(s,core,aim(s,core),v*1.4);});
          b.timer=2.07;A.signature('barrage');break;
        }
        case 'flak':
        case 'cluster': {
          const heavy=lead==='cluster';
          const count=heavy?4:3;
          const angle=aim(s,core);
          repeat(count,.23,core,j=>{
            const a=angle+side*(j-(count-1)/2)*.31;
            const burst=fire(s,core,a,heavy?121:186,'mine');
            burst.fuse=(j%2?.81:1.21)*(heavy?1.15:.87);
            burst.count=(hard?10:8)+(heavy?2:0);
            flash(core);
          });
          A.signature(heavy?'bomb':'shrapnel');b.timer=2.82;break;
        }
        case 'salvos':
          for (const [i,p] of barrels.entries()) repeat(hard?5:4,.168,p,j=>{
            const a=PI/2+side*(.78-.34*j)*(i?-1:1);
            flash(p);missile(p,a,v*(.69+.081*j),.47);
          });
          A.signature('rocket');b.timer=2.19;break;
        case 'vls': {
          // The launch indicators move with the deck up to ignition.
          const n=hard?4:3;
          for (let j=0;j<n;j++) {
            const m=payload(s,'cruise',barrels[j%barrels.length],.63+.21*j,(j-(n-1)/2)*side*37,0);
            m.arc=97+j*12;m.bend=side*(j%2?68:-68);m.radius=35;
          }
          A.playEnemyLockOn();b.timer=2.74;break;
        }
        case 'wake':
          for(const d of [-1,1]) {
            const torpedo=payload(s,'torpedo',core,.61+(d>0?.14:0),d*16,0);
            torpedo.bend=d*81;torpedo.flight=1.38;
          }
          repeat(3,.27,core,j=>fire(s,core,PI/2,148+j*21,'cross'));
          A.signature('ping');b.timer=2.77;break;
        case 'sonar':
          for (let j=-1;j<=1;j++) {
            const mine=fire(s,core,PI/2+j*.53,112,'mine');
            mine.fuse=1.1+.25*(1+side*j);mine.count=hard?17:13;
            mine.depth=true;
          }
          T.effect(s,'wave',core.x,core.y,'#adfaff',156,.7);
          A.signature('ping');b.timer=2.65;break;
        case 'squadron':
        case 'scout': {
          const sea=lead==='scout',medium=sea?'sea':'air';
          const wing=formation.find(k=>D.medium(D.HULLS[k])===medium);
          for(const [i,p] of barrels.entries()) {
            const dir=i?1:-1;
            dispatch(p,dir,wing,.17,sea);
            if (!sea) dispatch(p,dir,wing,.57,sea);
          }
          repeat(2,.58,core,j=>fan(s,core,3,v*.89,.24,aim(s,core)+side*(j-.5)*.3));
          A.signature(sea?'broadside':'escort');b.timer=sea?3.22:2.78;break;
        }
        case 'bank':
        case 'scissors': {
          const cross=lead==='scissors';
          b.turn={time:0,dir:side,cross};
          repeat(cross?8:6,.165,core,j=>{
            const p=barrels[j%barrels.length];
            if(p.dead) return;
            flash(p);
            const heading=PI/2+side*(cross?Math.cos(j*PI/7):Math.sin(j*.54-1.32))*.72;
            if (cross) fan(s,p,2,v,.23,heading,'cross');
            else missile(p,heading,v,.48);
          });
          A.signature(cross?'curtain':'intercept');b.timer=2.55;break;
        }
        case 'rotary':
          repeat(hard?12:10,.122,core,j=>{
            const angle=PI/2+Math.sin(j*.67)*1.06;
            for (const p of barrels) fire(s,p,angle+Math.sign(b.x-p.x)*.15,v,'cross');
            if (j%4===0) {flash(core);missile(core,aim(s,core),v*1.12,.34);}
          });
          A.signature('chain');b.timer=2.36;break;
        case 'hammer': {
          const a=aim(s,core);
          repeat(hard?5:3,.155,core,j=>{
            flash(core);fire(s,core,a,v*1.44+j*18,'aim');
            if (j===0) fan(s,core,6,v*.82,.26,a,'cross');
          });
          b.recoil=.2; A.signature('shrapnel');break;
        }
        case 'barrage':
          barrels.forEach((p,i)=>repeat(4,.18,p,j=>{
            flash(p);fan(s,p,3,v,.16,PI/2+(1-2*i)*(.69-.32*j),'cross');
          }));
          A.signature('broadside');break;
        case 'relay':
          repeat(5,.19,core,j=>{
            const p=barrels[j%barrels.length];
            if (!p.dead) {flash(p);fan(s,p,j%2?2:3,v+18,.19,aim(s,p));}
          });
          A.signature('chain');break;
        case 'rake':
          for(const p of barrels) {
            flash(p);fan(s,p,hard?7:5,v,.18,PI/2+Math.sign(b.x-p.x)*.37,'cross');
          }
          A.signature('curtain');break;
        case 'hounds':
          for (const p of barrels) repeat(hard?3:2,.36,p,j=>{
            flash(p);
            const angle=aim(s,p)+side*(j-.5)*.56;
            missile(p,angle,v*.98,.62);
          });
          A.signature('rocket'); b.timer+=.32;break;
        case 'helix':
          repeat(hard?11:9,.104,core,j=>{
            for (const dir of [-1,1]) {
              const p=barrels[dir<0?0:barrels.length-1];
              if(!p.dead) fire(s,p,PI/2+dir*Math.sin(j*.54+.24)*.93,v*.91,'cross');
            }
          });
          A.signature('pulse');b.timer+=.25;break;
        case 'siege':
        case 'carpet':
          for(let i=-1;i<=1;i++) launch(core,lead==='siege'?'shell':'intercept',i+1,i*side*44);
          A.playEnemyLockOn();b.timer=2.37;break;
        case 'surf':
          for(const dir of [-1,1]) launch(core,'torpedo',dir*side===1?1:0,dir*29);
          A.signature('ping');b.timer=2.31;break;
        case 'squall':
          for (const [i,p] of barrels.entries()) {
            const mine=fire(s,p,PI/2+(i-.5)*.57,94,'mine');
            mine.fuse=1.08+i*.43;mine.count=hard?15:11;
          }
          A.signature('depth');b.timer=2.25;break;
        case 'salvo':
          barrels.forEach((p,i)=>launch(p,'cruise',i,side*(i-.5)*52));
          fan(s,core,hard?5:3,v*.89,.25,aim(s,core));b.timer=2.22;A.playEnemyLockOn();break;
        case 'hunt':
          b.dive=.001;
          repeat(3,.32,core,j=>{flash(core);fan(s,core,3,v+45,.18,aim(s,core)+side*(j-1)*.22);});
          b.timer=2.1;A.signature('intercept');break;
        case 'aegis':
          repeat(hard?3:2,.42,core,j=>{flash(core);ring(core,j*.23+side*.12,hard?27:22);});
          A.signature('pulse');b.timer+=.22;break;
        case 'escort': {
          const cover=formation.filter(k=>D.medium(D.HULLS[k])==='air');
          const wing=cover[cover.length-1];
          for (const [i,p] of barrels.entries()) repeat(hard?3:2,.29,p,j=>{
            const dir=i?1:-1;
            spawn(s,'fighter',p.x,p.y,{hull:wing,wing:true,bank:.15*dir,
              side:dir,sortie:true,fire:.46+.09*j,hp:96*s.difficulty.hp});
            flash(p);
          });
          A.signature('escort');b.timer=2.42;break;
        }
        case 'veil':
          b.cloak={age:0};
          A.signature('vanish');b.timer=3.8;break;
      }
      if (hard && !engine.dead && lead!=='veil') {
        for (const o of engine.ports) fire(s,o,aim(s,o),v+32);
      }
    }
    function ambush(s,b,dt) {
      const a=b.ambush, was=a.age, core=b.parts[3];
      a.age+=dt;
      if (was<.72 && a.age>=.72) A.signature('glitch');
      if (a.age>=.98) b.cloak=null;
      if (!a.cancelled) {
        const ports=b.parts.slice(0,2).filter(p=>!p.dead);
        const speed=229+s.threat*16;
        const schedule={echoPass:[1.16,.24,6],blindside:[1.23,.106,5],mirror:[1.25,.35,3],afterburn:[1.18,.213,6]};
        const [start,step,n]=schedule[a.move];
        if (a.emitted<n && a.age>=start+step*a.emitted) {
          locate(b);
          const j=a.emitted++;
          const heading=p=>Math.atan2(a.y-p.y,a.x-p.x);
          if (a.move==='echoPass') {
            // Two actual flare canisters keep transmitting the original
            // signature while the Raptor turns back across its own track.
            const p=ports[j%ports.length] || core;
            if (j===0 || j===5) fan(s,p,3,speed*.76,.155,aim(s,p),'cross');
            else fire(s,p,heading(p)+(j-2.5)*.145,speed*.98,'cross');
          } else if (a.move==='blindside') {
            // Lock the old position: the opening is a lateral escape lane.
            const p=ports[j%ports.length] || core;
            fire(s,p,heading(p)+(j-2)*.081,speed+32+j*11,'cross');
            if (j===4) fan(s,core,7,speed*.72,.21,aim(s,core));
          } else if (a.move==='mirror') {
            for (const p of ports.length?ports:[core]) {
              const m=fire(s,p,heading(p)+(p.x>b.x?-1:1)*(.63-j*.16),speed*.88,'rocket');
              m.steer=.89;
            }
            fan(s,core,3,speed*.69,.225,j===2?aim(s,core):heading(core));
          } else {
            // Drop a string of airburst mines from the moving wing.
            const p=ports[j%ports.length] || core;
            const m=fire(s,p,Math.PI/2+b.bank*.49,.45*speed,'mine');
            m.fuse=.64+.1*(j%2);m.count=8;
            if (j===3) fan(s,core,5,speed*.88,.18,aim(s,core));
          }
          A.signature(a.move==='echoPass'?'intercept':a.move==='mirror'?'rocket':a.move==='blindside'?'intercept':'emals');
        }
        if (a.move==='blindside' && b.exposed && was<a.end-.47 && a.age>=a.end-.47) {
          locate(b);
          fan(s,core,5,speed*.92,.15,aim(s,core));
          A.signature('intercept');
        }
      }
      if (a.age>=a.end) b.ambush=null;
    }
    function update(s,b,dt) {
      b.recoil=Math.max(0,(b.recoil||0)-dt);
      if (b.turn && (b.turn.time+=dt)>1.65) b.turn=null;
      if (b.dive && (b.dive+=dt)>1.43) b.dive=0;
      if (b.ambush) ambush(s,b,dt);
      else if (b.cloak && !b.cloak.type) {
        const old=b.cloak.age;
        b.cloak.age+=dt;
        if (old<.61 && b.cloak.age>=.61 && !b.cloak.cancelled) {
          for(let i=-1;i<=1;i++) payload(s,'intercept',b.parts[3],.44+Math.abs(i)*.36,i*50,0);
        }
        if (old<2.46 && b.cloak.age>=2.46) A.signature('glitch');
        if (b.cloak.age>=3.05) b.cloak=null;
      }
      if (b.def.country!=='USA') flush(s,b,dt);
    }
    function flush(s,b,dt) {
      if (b.queue?.length) b.queue=b.queue.filter(q=>{
        if (q.part.dead) return false;
        if ((q.delay-=dt)>0) return true;
        q.emit();return false;
      });
    }
    function guide(s,b,dt) {
      if (b.steer>0) {
        b.steer-=dt;
        const a=Math.atan2(b.vy,b.vx),d=aim(s,b)-a,v=Math.hypot(b.vx,b.vy);
        const angle=a+T.clamp(Math.atan2(Math.sin(d),Math.cos(d)),-dt*.91,dt*.91);
        b.vx=v*Math.cos(angle);b.vy=v*Math.sin(angle);
      }
      if (b.fuse && (b.fuse-=dt)<=0) {
        fan(s,b,b.count,177,2*PI/b.count,PI/2,'cross');
        if (b.canister) T.effect(s,'spark',b.x,b.y,'#fff1b1',37,.24);
        else T.effect(s,'wave',b.x,b.y,D.THREAT,46,.23);
        A.signature('depth');b.spent=true;
      }
    }
    return {support,salvo,update,guide,flush};
  }
  return {schedules,geometry,locate,create,deck,specialPose};
})(window.IronGame);
