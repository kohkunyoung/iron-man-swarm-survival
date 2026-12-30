'use strict';
// Outside the regular shuffle bag. Each weapon puts a mark on the ground,
// emerges from a live port, then damages exactly the area that was marked.
window.IronGame.Onslaught=(function({Data:D,Audio:A,Tactics:T}) {
  // Staggered ranks, X, arrowhead, split columns, stairway and perimeter.
  D.BOMB_PLANS=[
    [[.12,.56],[.435,.56],[.75,.56],[.25,.81],[.565,.81],[.88,.81]],
    [[.13,.46],[.87,.46],[.4,.66],[.6,.66],[.13,.87],[.87,.87]],
    [[.5,.88],[.29,.73],[.71,.73],[.12,.58],[.88,.58],[.5,.5]],
    [[.27,.43],[.73,.88],[.27,.655],[.73,.655],[.27,.88],[.73,.43]],
    [[.12,.73],[.27,.61],[.42,.49],[.58,.86],[.73,.74],[.88,.62]],
    [[.5,.46],[.85,.54],[.85,.8],[.5,.91],[.15,.8],[.15,.54]]
  ];
  function create({spawn,fire,fan,aim,signal,tankGun,chainGun,auxiliary,furyLaunch,deckRun,chinPass,flankPass,payload,burst,fordShot,sortie}) {
    function start(s,b,type,port,x,y,warn,r,extras) {
      const line=['light','ion'].includes(type), duration=line?.44:type==='shell'?.37:.29;
      const heavy=type==='shell', from=heavy && b.def.id==='usa_abrams'?tankGun(b):extras?.origin || port;
      signal(s,type,from,x,y,warn,{
        full:true,signature:true,line,mount:port,duration,life:duration,radius:r,
        bore:heavy && b.def.id==='usa_abrams',flight:line?0:type==='wake'?.81:.52,...extras
      });
    }
    function salvo(s,b) {
      const W=D.WIDTH,H=D.HEIGHT,core=b.parts[3],role=D.rageProfile(b.def);
      const dir=(b.rageCount=(b.rageCount||0)+1)%2?1:-1;
      const mounts=b.parts.slice(0,2).filter(p=>!p.dead);
      const port=j=>mounts.length?mounts[j%mounts.length]:core;
      const px=T.clamp(T.sight(s).x/W,.16,.84),py=T.clamp(T.sight(s).y/H,.59,.88);
      const flip=u=>dir===1?u:1-u;
      const mark=(kind,o,u,v,seconds,r,extras)=>start(s,b,kind,o,u*W,v*H,seconds/D.BOSS_WARNING,r,extras);
      b.rage={role,at:b.elapsed,end:b.elapsed+3.54};
      b.timer=3.75;
      A.overdrive(b.def,'charge');
      switch(role) {
        case 'trident': {
          // Interlocking beams, delayed gaps and a final optical strike.
          for (const p of mounts) {
            const d=p.index===0?-1:1;
            mark('ion',p,.5+d*.34,1,1.03,13);
            mark('ion',p,.5-d*.26,1,2.31,12);
          }
          for (const side of [-1,1]) mark('sonic',core,flip(.5+side*.205),.74,1.49+side*.17,44,{bend:side*49});
          mark('ion',core,px,1,2.88,17);
          b.timer=4.13;break;
        }
        case 'eagle':
          // Red-white-blue reactor crown. The two outer lanes close first,
          // then the center. Retreat through the previously marked openings.
          for (const p of mounts) {
            const side=p.index===0?-1:1;
            mark('ion',p,.5+side*.31,1,1.07,16);
            mark('ion',p,.5-side*.23,1,2.45,13);
          }
          for (const i of [-1,0,1])
            mark('sonic',core,flip(.5+.22*i),.76+.065*i,1.46+.24*i,54,{bend:i*77});
          mark('ion',core,.5,1,2.48,15);
          break;
        case 'howitzer': {
          // A single gun round detonates at its lock, sending staggered
          // explosions sideways down the line. Never shoot from empty air.
          const abrams=b.def.id==='usa_abrams',x=abrams?px:T.clamp(core.x/W,.18,.82);
          const {pivotX,pivotY}=abrams?tankGun(b):{};
          if (abrams) b.aim=Math.atan2(x*W-pivotX,py*H-pivotY);
          const radius=Math.min(108,W*.22);
          mark('shell',core,x,py,1.43,radius,{main:true,fragments:b.mid?9:14});
          for(const side of [-1,1]) for(let j=1;j<=3;j++) {
            const lane=x+side*j*radius*1.1/W;
            if(lane<-.06 || lane>1.06)continue;
            const link=abrams?{x:x*W+side*(j-1)*radius*1.1,y:(py-.052*(j-1)*dir*side)*H,delay:j===1?.24:.16}:{x:x*W,y:py*H};
            mark('shock',core,lane,py-.052*j*dir*side,1.51+.16*j,radius*.58,{link});
          }
          break;
        }
        case 'trench': {
          const profile=D.DIVES[b.def.hull];
          const gap=(b.def.index+b.rageCount)%3;
          for(let j=0;j<4;j++){
            const lane=(j+gap)%4;
            const v=profile.route==='track'?py:profile.route==='rise'?.5+.1*j:.88-.13*j;
            const side=dir*(j%2?1:-1);
            const tube=b.def.id==='usa_sub'?{tube:side,origin:auxiliary(b,core,side)}:null;
            mark('wake',core,flip(.14+lane*.24),v,1.25+j*.33,profile.radius,{bend:side*66,fragments:j===3?10:0,...tube});
          }
          break;
        }
        case 'reactor':
          // Ford's two outer batteries bracket a safe corridor. A destroyed
          // battery stays silent. The bow emitter is the last fallback.
          for(const o of mounts.length?mounts:[core]) {
            const left=o.index===0 || o===core;
            mark('ion',o,left?.28:.72,1,1.18,22);
            mark('ion',o,left?.76:.24,1,2.13,17);
          }
          break;
        case 'rails':
          b.launches=[];
          for(let j=0;j<6;j++) {
            const rail=j%3;
            if (!b.parts[rail].dead) b.launches.push({rail,after:.42+j*.25,lane:flip([.18,.82,.5,.7,.3,.5][j]),cross:j>2});
          }
          for(const [i,o] of b.parts.slice(4).entries()) if(!o.dead)
            mark('deck',o,flip(i?.77:.23),.64,1.3+i*.41,67,{fragments:8});
          if (b.launches.length) break;
          mark('deck',core,px,py,1.45,79,{fragments:13});
          break;
        case 'flight': {
          const cover=b.mid?s.sector.before:s.sector.after;
          const deck=cover.filter(k=>D.medium(D.HULLS[k])==='air');
          for(let j=0;j<5;j++) {
            const o=port(j), side=j%2?-1:1;
            b.queue.push({part:o,delay:.38+.32*j,emit:()=>{
              spawn(s,'fighter',o.x,o.y,{sortie:true,side,hull:deck[j%deck.length],
                lane:W*flip(.14+j*.18),fire:.76,role:j%2?'diver':'fast'});
              A.signature('emals');
            }});
          }
          mark('deck',core,px,py,1.54,62,{fragments:9});
          break;
        }
        case 'prism':
          for (const side of [-1,1]) {
            mark('light',core,.5+side*.46,1,1,15);
            mark('light',core,.5+side*.23,1,1.54,18);
          }
          mark('light',core,.5,1,2.12,22);
          for(const o of mounts) mark('storm',o,flip(o.index?.81:.19),py,2.13,72,{fragments:10});
          break;
        case 'carpet':
          for (let j=0;j<8;j++) {
            const lane=(j%4+.5)/4;
            const v=j<4?.48+.18*lane:.925-.21*lane;
            const bay=b.def.id==='usa_raider';
            mark('carpet',bay?core:port(j),flip(lane),v,1.07+.194*j,57,
              {flight:.76,origin:bay?core.ports[j%2]:undefined,fragments:bay && (j===1 || j===6)?9:0});
          }
          break;
        case 'fence':
          // Long-range pairs bracket the incoming contact at two depths.
          for(let j=0;j<3;j++) for (const side of [-1,1]) {
            const p=port(side>0?1:0);
            mark('sonic',p,.5+side*(.37-j*.119),j%2?.8:.57,
              1.14+.56*j+.12*(side>0),48,{bend:side*82});
          }
          break;
        case 'handoff':
          // The first wing marks an interception. Its partner trails the sighting.
          for(let j=0;j<3;j++) {
            const u=T.clamp(px+(j-1)*dir*.24,.1,.9);
            mark('sonic',port(0),u,py,1.22+j*.64,44,{bend:-62});
            mark('sonic',port(1),1-u,.49,1.54+j*.64,41,{bend:76});
          }
          break;
        case 'convoy':
          // Protect a moving convoy lane. Its gap travels with the formation.
          for(let j=0;j<3;j++) for(const side of [-1,1]) {
            const lane=flip(.29+.21*j);
            mark('deck',port(side>0?1:0),lane+side*.22,.49+.16*j,
              1.18+.58*j,52,{bend:-side*57,fragments:j===2?4:0});
          }
          break;
        case 'broadside':
          for(let j=0;j<6;j++) {
            const lane=(j%2?.78:.22)+(j%2?-1:1)*Math.floor(j/2)*.078;
            mark('deck',port(j),flip(lane),.48+.166*Math.floor(j/2),1.15+j*.22,61,{bend:j%2?72:-72,fragments:j>=4?7:0});
          }
          break;
        case 'rotor':
          for(let j=0;j<7;j++) {
            const a=dir*(j-3)*.91;
            const pod=b.def.id==='usa_apache'?b.parts[j%2]:port(j);
            if (!pod.dead) mark('rocket',pod,.5+.332*Math.sin(a),.66+.21*Math.cos(a),1.1+j*.21,57,
              {bend:j%2?83:-83});
          }
          break;
        case 'flak':
          for(let j=0;j<3;j++) mark('flak',port(j),flip(.19+.31*j),j===1?.75:.49,1.08+j*.39,68,{fragments:12});
          break;
        case 'battery':
          for(let j=0;j<6;j++) {
            const u=(j+.5)/6;
            mark('rocket',port(j),flip(u),.55+.28*Math.sin(u*Math.PI),1.09+j*.226,55,{bend:dir*62});
          }
          break;
        case 'swarm': {
          // A formation of interceptable remotes replaces the generic
          // six-marker airstrike. Hot rails are vulnerable during launch.
          for (const p of mounts) for (let j=0;j<2;j++)
            b.queue.push({part:p,delay:.26+j*.73+p.index*.14,emit:()=>furyLaunch(s,p,j,true)});
          for (let j=0;j<3;j++) {
            mark('sonic',core,flip(.23+j*.27),j===1?py:.7,1.25+.59*j,51,{bend:dir*(j-1)*74});
            b.queue.push({part:core,delay:.55+j*.82,emit:()=>{
              fan(s,core,mounts.length?5:9,195,.154,aim(s,core),'cross');
              A.signature('barrage');
            }});
          }
          break;
        }
        case 'phantom':
          for(let j=0;j<3;j++)for(let k=0;k<2;k++)
            mark('sonic',port(k),k?.85-j*.31:.15+j*.31,.5+j*.176,1.06+.53*j+.09*k,59,{bend:k?-58:58});
          break;
        default:
          for(let j=0;j<5;j++) mark('sonic',port(j),flip(.12+.19*j),j%2?.52:.76,1.08+j*.23,71,{fragments:j===4?12:0});
      }
      if (b.tempo) linkedAttack(s,b,dir,mounts);
    }
    // A second weapon enters before the original pattern has resolved.
    // Queue by hardpoint so severing it during lock interrupts just that
    // side. No new attack is acquired after a projectile has separated.
    function linkedAttack(s,b,dir,wings) {
      const W=D.WIDTH,H=D.HEIGHT, [, ,inner,core]=b.parts;
      const hard=b.exposed, down=Math.PI/2, sight=T.sight(s);
      const x=T.clamp(sight.x,W*.18,W*.82),y=T.clamp(sight.y,H*.59,H*.89);
      const begin=b.queue.length;
      function volley(part,port,delay,emit) {
        if (!part.dead) b.queue.push({part,port,delay,emit});
      }
      switch (b.rage.role) {
        case 'rotor': {
          // The rockets deny the edges before the chin gun walks back
          // over the sighting. The strafing direction flips on each pass.
          const angle=T.clamp(Math.atan2(x-b.x,y-chainGun(b).pivot),-.64,.64);
          if (wings.length) chinPass(s,b,1.26,.87,angle,-dir,.83,hard?9:7,244);
          else {
            // No rockets from an empty rack. Reverse the traverse after
            // a short trigger break, still using the chin gun's actual bore.
            chinPass(s,b,.55,2.05,angle,-dir,.96,hard?16:13,262,true);
          }
          break;
        }
        case 'howitzer':
          // The rail on the side where the shock is about to clear fires
          // first. Both turrets turn visibly through the same arc as the shots.
          flankPass(s,b,1.49,.36,hard?7:5,.132,227);
          break;
        case 'trench':
          // The return ping seeds alternating depth charges from two
          // moving wakes. Their fuse starts at separation, not at launch.
          for (const [i,h] of s.hazards.filter(h=>h.tube && h.full && !h.launched && !h.fired).entries())
            if (i%2===0 || hard && i===3) h.depthAt=.43+.04*i;
          break;
        case 'reactor':
          // Fire up the catapults between beam locks. A lost deck
          // cancels both the waiting launches and jets still on the rail.
          deckRun(s,b,dir,.82);
          if (hard) deckRun(s,b,-dir,1.39);
          break;
        case 'phantom':
          // Lock the old position for the cross. Reacquire from the
          // physical wing bays only after the first sonic wave has passed.
          for (const p of wings) {
            const side=p.index?1:-1;
            volley(p,p.ports[0],1.56+(side===dir?.32:0),()=>{
              const m=fire(s,p,aim(s,p)+side*.58,hard?223:193,'rocket');
              m.steer=.88;
              A.signature('rocket');
            });
          }
          volley(core,core.ports[0],2.37,()=>{
            fan(s,core,hard?7:5,242,.119,aim(s,core),'cross');
            A.signature('intercept');
          });
          break;
        case 'carpet':
          // Leave a moving two-lane gap behind the bomb train. Outboard
          // pods fire from opposite sides, not from the centre canopy.
          for (const p of wings) for (let j=0;j<(hard?3:2);j++) {
            const side=p.index?1:-1;
            volley(p,p.ports[0],.98+j*.49+(side===dir?.17:0),()=>{
              const skip=5+dir*(j-1)*2;
              for(let i=p.index*6;i<(p.index+1)*6;i++) {
                if (i===skip || i===skip+1) continue;
                const dx=W*(i+.5)/12-p.x,dy=H*.88-p.y;
                fire(s,p,Math.atan2(dy,dx),183*Math.hypot(dx,dy)/dy,'cross');
              }
              A.signature('curtain');
            });
          }
          break;
        case 'swarm':
          // The remotes fly out as the inboard rails braid inward.
          for (let j=0;j<(hard?8:6);j++) for (const [i,o] of inner.ports.entries())
            volley(inner,o,1.47+.136*j,()=>{
              const a=down+(i?1:-1)*dir*.63*Math.cos(j*.56);
              fire(s,o,a,187+5*j,'cross');
              if (!i && j%3===0) A.signature('pulse');
            });
          break;
        case 'prism':
          // The outboard emitters are still on their own charge clock.
          // Fire through the two inner gun ports while the prism closes.
          for (const [i,o] of inner.ports.entries()) for (let j=0;j<(hard?3:2);j++)
            volley(inner,o,1.08+.56*j+i*.19,()=>{
              fan(s,o,3,214+j*13,.136,aim(s,o)+(i?1:-1)*(.31-j*.147),'cross');
              if (!i) A.signature('induction');
            });
          break;
        case 'eagle':
          // Inboard turbine banks sweep inside the two closing gold
          // beams. Leave the original sighting clear on the first pair.
          for (const [i,o] of inner.ports.entries()) for (let j=0;j<(hard?4:3);j++)
            volley(inner,o,.81+j*.46+i*.18,()=>{
              const offset=(i?1:-1)*(.41-j*.159);
              fan(s,o,3,202+14*j,.126,Math.atan2(y-o.y,x-o.x)+offset,'cross');
              if (!i) A.signature('barrage');
            });
          break;
      }
      // Only active stations participate in charge cues.
      for (let j=begin;j<b.queue.length;j++) b.queue[j].linked=true;
    }
    // Command aircraft. Timings here are in seconds after the attack starts.
    // Each wave locks separately so it never paints tomorrow's safe gap red.
    function directive(s,b,move,sign) {
      const [left,right,inner,core]=b.parts, W=D.WIDTH,H=D.HEIGHT;
      const wings=[left,right], duration=move==='wingLock'?4.45:move==='thunderRun'?4.9:5.8;
      const later=(part,delay,emit)=>{
        if (part.dead) return;
        if (!delay) emit();
        else b.queue.push({part,delay,emit});
      };
      function beam(part,u,delay,warn,r,life,origin=part,sweep=0) {
        later(part,delay,()=>start(s,b,'ion',origin,u*W,H,warn/D.BOSS_WARNING,r,{
          mount:part,origin,command:move,duration:life,life,base:u*W,sweep:sweep*W
        }));
      }
      function curtain(delay,gap,speed) {
        later(core,delay,()=>{
          // Aim a scalloped curtain at a row below the pilot. Omit three
          // neighboring rays to leave a corridor all the way from the nose.
          for(let j=-10;j<=10;j++) {
            if (Math.abs(j-gap)<=1) continue;
            const angle=Math.atan2(H*.86-core.y,W*(.5+j*.064)-core.x);
            fire(s,core,angle,speed+Math.abs(j-gap)*2,'cross');
          }
          T.effect(s,'wave',core.x,core.y,'#ff9c73',52,.29);
          A.signature('barrage');
        });
      }
      b.timer=duration/.88;
      b.rage={role:'eagle',command:move,at:b.elapsed,end:b.elapsed+duration};
      A.signature(move);
      if (move==='wingLock') {
        // Close the outer engines like pincers, then punish a stationary pilot.
        wings.forEach((p,i)=>beam(p,i?.96:.04,0,1.13,13,1.24,p,i?-.36:.36));
        curtain(.34,0,195);
        later(core,1.97,()=>beam(core,T.clamp(T.sight(s).x/W,.12,.88),0,1.16,29,.72));
        if (wings.every(p=>p.dead)) curtain(.82,sign*2,194);
      } else if (move==='thunderRun') {
        // Three staggered rows march towards the camera. Each one leaves
        // two adjacent lanes empty. The inner turbines own the edge charges.
        for (let row=0;row<3;row++) {
          const gap=2+sign*(row-1);
          for(let i=0;i<6;i++) {
            if (i===gap || i===gap+1) continue;
            const p=i===0 || i===5?inner:core;
            const o=p===inner?inner.ports[Number(i===5)]:p;
            later(p,1.28*row,()=>start(s,b,'sonic',o,W*(i+.5)/6,H*(.55+.154*row),
              1.19/D.BOSS_WARNING,W*.098,{mount:p,origin:o,command:move,bend:(i-2.5)*34,flight:.72}));
          }
          curtain(.36+1.28*row,sign*(row-1)*3,205);
        }
      } else {
        // Rotate the fan through the central aisle. The outer pair sets
        // the boundaries, inner pair crosses, nose fires the last lance.
        wings.forEach((p,i)=>beam(p,i?.83:.17,0,1.18,11,1.41));
        for (let k=0;k<3;k++) curtain(.16+.36*k,sign*(k-1)*2,218);
        inner.ports.forEach((o,i)=>beam(inner,i?.26:.74,1.89,1.14,13,.57,o));
        later(core,2.92,()=>beam(core,.5,0,1.24,34,1.02));
        for(let j=0;j<2;j++) curtain(3.24+j*.48,sign*(4+j),221);
      }
    }
    function track(s,b,h) {
      if (h.depthAt && h.launched && h.warn<=h.flight*(1-h.depthAt)) {
        const u=h.depthAt;
        const origin={x:h.x0+(h.x1-h.x0)*u+4*h.bend*u*(1-u),y:h.y0+(h.y1-h.y0)*u};
        h.depthAt=0;
        const m=fire(s,origin,Math.PI/2,26,'mine');
        m.fuse=.82;m.count=9;m.depth=true;
        T.effect(s,'wave',m.x,m.y,'#abedff',35,.27);
        A.signature('ping');
      }
      if(h.launched || h.link)return;
      const p=h.bore?tankGun(b):h.tube?auxiliary(b,h.mount,h.tube):h.origin || h.mount;
      h.x0=p.x;h.y0=p.y;
      if(h.warn-h.flight<=1/120) {
        h.launched=true;
        if (h.tube) A.signature('torpedo');
        if (!h.line && b.def.country==='USA') {
          const arc=h.kind==='deck'?140:h.kind==='carpet'?22:0;
          const angle=Math.atan2(h.y1-p.y-4*arc,h.x1-p.x+4*(h.bend||0));
          const wet=h.kind==='wake';
          T.effect(s,'muzzle',p.x,p.y,wet?'#c8ffff':'#ffb960',h.main?53:wet?26:31,.17,{angle});
          if (h.kind==='carpet') A.signature('release');
        }
      }
      if(h.kind==='shell' && h.launched) {
        if(h.bore)b.kick=.32;
        else b.recoil=.29;
        A.overdrive(b.def,'fire');
      }
    }
    function impact(s,h) {
      const p={x:h.x1,y:h.y1},b=s.boss;
      if(h.main)b.shock=.33;
      A.overdrive(b.def,h.main?'impact':h.line?'line':'burst');
      for(let j=0;j<h.fragments;j++) {
        // Lateral fragments start outside the hot impact area.
        const a=j*Math.PI*2/h.fragments+.12;
        const shot=fire(s,{x:p.x+Math.cos(a)*h.radius*.41,y:p.y+Math.sin(a)*h.radius*.41},a,132,'cross');
        shot.r=5;
      }
      if (h.line) T.effect(s,'wave',h.x0,h.y0,'#ff7278',62,.28);
    }
    // Orders can queue against a named port, never an arbitrary world
    // coordinate. Launch positions are sampled on the frame of separation.
    function maneuver(s,b,move,dir) {
      const W=D.WIDTH,H=D.HEIGHT, [left,right,inner,core]=b.parts, hard=b.exposed;
      const sides=[left,right].filter(p=>!p.dead);
      const ports=sides.length?sides:[core];
      const target=T.sight(s), x=T.clamp(target.x,W*.16,W*.84), y=T.clamp(target.y,H*.61,H*.88);
      const down=Math.PI/2;
      const clipX=u=>T.clamp(u,30,W-30), clipY=v=>T.clamp(v,H*.48,H-34);
      function at(part,delay,emit,port=part.ports[0]) {
        if (!part.dead) b.queue.push({part,port,delay,emit});
      }
      function flash(o,row=3,w=67,life=.45,angle=0) {
        T.effect(s,'sequence',o.x,o.y,'',w,life,{row,angle});
      }
      function rocket(p,a,speed,turn) {
        const m=fire(s,p,a,speed,'rocket');
        m.steer=turn;
        A.signature('rocket');
      }
      function ranging(offset,lead,depth,v,burstRadius) {
        const m=tankGun(b);
        const h=payload(s,v?'triple':'shell',core,lead/D.BOSS_WARNING);
        h.x1=clipX(x+dir*offset*W);h.y1=clipY(y+depth*H);
        h.bearing=Math.atan2(h.x1-m.pivotX,h.y1-m.pivotY);
        h.bore=true;h.direct=!!v;h.radius=burstRadius;
        // The delayed-fuse shot is still one physical round. It cannot
        // leapfrog a previous round while the same barrel is recoiling.
        h.arc=v?0:13;
        h.flight=v?Math.max(.23,Math.hypot(h.x1-m.x,h.y1-m.y)/v):.63;
        return h;
      }
      function bay(j,lead,u,v,drift) {
        const h=payload(s,'intercept',core,lead/D.BOSS_WARNING);
        h.rail=j;h.x0=core.ports[j].x;h.y0=core.ports[j].y;
        h.x1=clipX(u);h.y1=clipY(v);
        h.bayBomb=true;h.bend=drift;h.arc=0;
        h.radius=39;h.flight=.88;
        return h;
      }
      function gunSweep(p,start,count,spacing,sign) {
        p.track={start:b.elapsed+start,end:b.elapsed+start+(count-1)*spacing,
          center:Math.atan2(x-p.x,Math.max(100,y-p.y)),side:sign};
        burst(b,p,count,spacing,j=>{
          fordShot(s,p,224+j*5,'cross');
          if (!(j%3)) A.signature('chain',false,true);
        },start);
      }
      switch (move) {
        case 'runningFire': {
          // The Apache traverses the same chin mount as in the fly-in.
          const lead=T.clamp(Math.atan2(x-b.x,y-chainGun(b).pivot),-.64,.64);
          chinPass(s,b,.41,1.69,lead,dir,1.17,hard?16:12,247,true);
          for (const p of sides) at(p,.47+(p.index?.63:0),()=>{
            const m=fire(s,p,aim(s,p)+(p.index?-.33:.33),185,'rocket');
            m.steer=.42;A.signature('rocket');
          });
          b.timer=3.26;A.signature('feed');break;
        }
        case 'maskFire': {
          // Pop up above the ridge, paint an old position, then climb out
          // along the opposite wing. No rockets from the chin turret.
          b.offset={at:b.elapsed,duration:2.57,dir,depth:62,shift:48};
          for (const p of sides) {
            const d=p.index?1:-1;
            const h=payload(s,'hellfire',p,(d===dir?.76:1.28)/D.BOSS_WARNING);
            h.x1=clipX(x-d*W*.091);h.y1=clipY(y+d*54);h.arc=46;
            h.bend=d*W*.19;h.flight=.9;
          }
          const a=T.clamp(Math.atan2(x-b.x,y-chainGun(b).pivot),-.58,.58);
          chinPass(s,b,sides.length?1.58:.45,sides.length?.54:1.43,a,dir,.84,sides.length?6:12,260);
          b.timer=3.42;A.playEnemyLockOn();break;
        }
        case 'bracket': {
          // A short ranging round and a delayed long round bracket
          // the sight. A third round follows the line between the two.
          ranging(-.21,.68,-.13,0,51);
          ranging(.195,1.41,.065,0,51);
          const close=ranging(0,2.18,0,0,64);
          close.fragments=hard?11:8;
          if(hard) flankPass(s,b,.8,.36,5,.112,230);
          b.timer=3.92;A.playEnemyLockOn();break;
        }
        case 'sabot': {
          // Fast, flat, contact-fused tracer. One end of the rake is
          // intentionally clear before the gun traverses there.
          for(const [j,k] of [0,.28,-.24].entries())
            ranging(k,.74+j*.79,(1-j)*.07,739,32);
          flankPass(s,b,.64,.85,hard?8:6,.152,224);
          b.timer=3.81;A.signature('feed');break;
        }
        case 'wire': {
          // Wire-guided fish form two distinct S tracks with a marked
          // crossing between them. A third stays in the near wake.
          for (const [i,k] of [dir,-dir,dir].entries()) {
            const h=payload(s,'torpedo',core,(.43+i*.57)/D.BOSS_WARNING,k);
            h.x1=clipX(x+W*k*(i===2?-.19:.11));h.y1=clipY(y+41*(i-1));
            h.wire=k*W*(i===2?.098:.175);h.bend=0;h.flight=1.59-.14*i;h.radius=37;
            if (hard && i===2) h.fragments=9;
          }
          b.timer=3.74;A.signature('ping');break;
        }
        case 'coldLaunch': {
          // Vertical launch tubes throw spray before the booster lights.
          // If the sail has been destroyed, the bow still has torpedoes.
          for (const p of sides) {
            const side=p.index?1:-1;
            const h=payload(s,'cruise',p,(side===dir?.55:1.03)/D.BOSS_WARNING);
            h.x1=clipX(x+side*89);h.y1=clipY(y+side*52);
            h.bend=side*Math.min(84,(side===1?W-p.x:p.x)*.7);
            h.arc=Math.max(14,Math.min(107,p.y*.82));h.flight=1.07;h.cold=true;
            h.fragments=hard?10:7;
          }
          for(const d of [-1,1]) {
            const h=payload(s,'torpedo',core,(1.53+.26*d)/D.BOSS_WARNING,d);
            h.x1=clipX(x+d*53);h.bend=-d*49;h.flight=1.12;
          }
          b.timer=3.66;A.signature('ping');break;
        }
        case 'cyclic':
          for (let i=0;i<4;i++) {
            const side=dir*(i%2?-1:1),rail=inner.ports[side>0?1:0];
            at(inner,.14+i*.48,()=>sortie(s,rail,side,'hornet'),rail);
          }
          for (const p of sides) burst(b,p,4,.26,j=>{
            fordShot(s,p,226+13*j);A.signature('chain',false,true);
          },.59+p.index*.56);
          burst(b,core,inner.dead?4:2,.53,()=>{
            fan(s,core,5,203,.174,aim(s,core));A.signature('barrage');
          },.97);
          b.timer=4.32;break;
        case 'pointDefense':
          for (const [i,p] of sides.entries()) gunSweep(p,.49+.6*i,hard?15:12,.104,dir*(i?1:-1));
          // A salvo from the bow cell forces a swap between the two
          // cones while the guns reach their travel stops.
          burst(b,core,3,.58,j=>{
            for (const d of [-1,1]) rocket(core,aim(s,core)+d*(.77-j*.15),185,.83);
          },.63);
          b.timer=3.54;A.playEnemyLockOn();break;
        case 'crank':
        case 'tailChase': {
          const crank=move==='crank';
          b.turn={time:0,dir,cross:crank};if (!crank) b.dive=.001;
          const lock={x,y};
          for (const [i,p] of ports.entries()) {
            const d=sides.length?p.index?1:-1:dir;
            at(p,.46+.24*i,()=>{
              rocket(p,aim(s,p)+d*(crank?.87:1.08),crank?228:205,crank?.79:1.18);
              flash(p,3,59,.42);
            });
            at(p,1.27+i*.14,()=>{
              const a=crank?Math.atan2(lock.y-p.y,lock.x-p.x):aim(s,p);
              fan(s,p,hard?7:5,229,.139,a,'cross');A.signature('intercept');
            });
          }
          at(core,.81,()=>flash({x:b.x,y:b.y+b.height*.28},2,b.width*1.34,.63,b.bank));
          burst(b,core,crank?3:6,crank?.38:.17,j=>{
            const a=crank?aim(s,core):down+dir*(.6-.24*j);
            if(crank) fan(s,core,3,266,.10,a);
            else fan(s,core,2,243,.18,a,'cross');
            if(!(j%2)) A.signature('chain',false,true);
          },.76);
          b.timer=crank?2.94:2.81;A.signature('overtake');break;
        }
        case 'offset':
        case 'glider': {
          const drift=move==='glider', rows=drift?2:3;
          for(let i=0;i<rows;i++) for (const j of [0,1]) {
            const d=j?1:-1;
            const lane=drift?x+d*W*(i?.07:.32):W*(.5+.265*d+.115*dir*(i-1));
            const depth=drift?y+(i?0:-.13*H):H*(.51+i*.17)+d*26;
            const h=bay(j,.51+i*(drift?.85:.49)+(d===dir?.18:0),lane,depth,
              drift?-d*(i?61:105):dir*(1-i)*24);
            h.flight=drift?1.16:.79;
            if (hard && i===rows-1 && d===dir || drift && !i) h.fragments=10;
          }
          for (const p of sides) burst(b,p,2,.76,j=>{
            fan(s,p,hard?5:3,225,.15,aim(s,p)+(j?0:dir*.176));A.signature('barrage');
          },.49+p.index*.28);
          b.timer=3.76;A.playEnemyLockOn();break;
        }
        case 'bait':
        case 'wolfpack': {
          const split=move==='bait';
          b.turn={time:0,dir,cross:split};
          for (const [i,p] of sides.entries()) {
            at(p,.23+i*(split?.83:.18),()=>furyLaunch(s,p,i,split));
            if (!split || hard) at(p,1.55+i*.24,()=>furyLaunch(s,p,1-i,true));
          }
          burst(b,core,split?4:5,.406,j=>{
            if (split && j%2) {
              for(const d of [-1,1]) rocket(core,aim(s,core)+d*.67,207,.72);
            } else {
              fan(s,core,hard?7:5,238,.14,aim(s,core)+(split?0:dir*(.46-.21*j)),'cross');
              A.signature('pulse');
            }
          },.4);
          b.timer=3.85;break;
        }
        case 'picket':
        case 'wingNet': {
          const pair=move==='wingNet';
          for(const [i,p] of sides.entries()) {
            const side=p.index?1:-1;
            at(p,.17+i*(pair?.19:.87),()=>{
              sortie(s,p,side,'valkyrie');flash(p);A.signature('drone');
            });
            if (pair && hard) at(p,1.65+.28*i,()=>sortie(s,p,-side,'valkyrie'));
          }
          if(pair) {
            burst(b,core,4,.42,j=>{
              // Two curtains at the same height. Shift their opening
              // one lane per pulse, then reverse after the centre.
              const gap=6+dir*[3,1,-1,1][j];
              for(let i=0;i<13;i++) {
                if (Math.abs(i-gap)<=1) continue;
                const dx=(i+.5)*W/13-core.x,dy=H*.84-core.y;
                fire(s,core,Math.atan2(dy,dx),219*Math.hypot(dx,dy)/Math.max(80,dy),'cross');
              }
              A.signature('induction');
            },.63);
          } else {
            burst(b,core,4,.37,j=>{
              for(const d of [-1,1]) rocket(core,aim(s,core)+d*(1.03-j*.19),223,.63);
            },.44);
            if(!inner.dead) for (const [i,o] of inner.ports.entries())
              at(inner,1.26+.33*i,()=>fan(s,o,7,226,.148,aim(s,o)),o);
          }
          b.timer=3.64;A.playEnemyLockOn();break;
        }
        case 'countermeasures': {
          // Hot wing dispensers send out two aft-to-forward strings.
          // Pale cinders dissipate. Only red-cored cartridges burst.
          for (const p of ports) burst(b,p,3,.37,j=>{
            const d=p.index===0?1:p.index===1?-1:dir;
            const a=aim(s,p)+d*(.71-.31*j);
            const m=fire(s,p,a,153+18*j,'mine');
            m.fuse=.77+.09*j;m.count=hard?10:8;
            flash(p,3,80,.63,a-down);A.signature('separate');
          },.26);
          burst(b,core,4,.53,()=>{fan(s,core,4,245,.115,aim(s,core));A.signature('chain');},.87);
          b.timer=4.19;break;
        }
        case 'motorcade': {
          // Blue escorts cross behind the wing, emerge on alternating
          // sides, and cover the protected lane with a rolling bank.
          b.lastGuard=b.elapsed;b.nextGuard=b.elapsed+4.36;
          for(let j=0;j<6;j++) {
            const d=(j%2?-1:1)*dir, row=Math.floor(j/2);
            spawn(s,'fighter',W*(.5+d*(.34-row*.084)),-65-row*123,{
              model:'blue_angel',launched:true,side:d,speed:254+row*14,sweep:W*(.44+.07*row),
              turn:1.53+row*.2,fire:1.23+row*.44,hp:112*s.difficulty.hp
            });
          }
          for(const p of ports) {
            const d=p===core?dir:p===left?-1:1;
            const base=W*(.5+d*.406);
            signal(s,'split',p,base,H,2.27,{signature:true,mount:p,line:true,duration:.94,life:.94,
              radius:12,base,sweep:-d*W*.237});
          }
          burst(b,core,3,.52,()=>{fan(s,core,hard?7:5,244,.143,aim(s,core));A.signature('barrage');},.48);
          b.timer=4.29;A.signature('diamond');break;
        }
      }
    }
    // The intercepts occupy the same combat clock as the guns, so an
    // afterimage or a missing pilot never stops a shutter or a release.
    // The Blackbird has cameras, never a cannon. Only the two escort
    // aircraft actually release ammunition, even with both lenses lost.
    const scans={
      // first exposure, second, optional third, tracking bias, bracket radius
      snapshots:[1.16,2.25,0,0,54],
      parallax:[1.04,1.97,0,.23,60],
      sideLook:[1.34,2.48,0,-.31,58],
      lineScan:[1.13,2.08,2.96,.10,43],
      sunRun:[1.67,2.35,0,.12,66],
      doublePrint:[1.19,1.82,2.55,0,46],
      rage:[1.05,1.86,2.73,.15,66]
    };
    // Relative offset of each impact from the photographed position.
    // Lead, lateral separation, depth and fragmentation are never rolled
    // after the bomb has left the aircraft.
    const strikeCharts={
      paveway: [[0,0,0],[.53,.28,-.07],[.93,-.28,-.07]],
      scissorsDrop: [[0,-.24,-.19],[.09,.24,-.19],[.74,.11,0],[.88,-.11,0]],
      skipBomb: [[0,0,-.18],[.37,.16,-.08],[.74,.32,.02],[1.13,.05,.07]],
      blindSpot: [[0,.31,0],[.12,-.31,0],[.78,.02,-.04]],
      canyon: [[0,-.25,.07],[.07,.28,.07],[.45,.27,-.14],[.56,-.28,-.14],[1.14,0,0]],
      falseDawn: [[0,.04,-.07],[.74,-.21,.06],[1.12,.21,.06]],
      rage: [[0,-.19,-.18],[.08,.19,-.18],[.69,0,.01],[1.05,-.34,.03],[1.14,.34,.03],[1.55,0,-.14]]
    };
    function raid(s,b,move,sign) {
      const recon=b.def.pattern==='recon', hard=b.exposed, rage=move==='rage';
      const W=D.WIDTH,H=D.HEIGHT,origin=T.sight(s);
      const r=b.run={recon,move,sign,at:b.elapsed,age:0,photos:0,lock:0,
        origin:{x:origin.x,y:origin.y},target:{x:origin.x,y:origin.y},reward:0};
      if (recon) {
        const [first,second,third,bias,radius]=scans[move];
        r.frames=[first,second,third].filter(Boolean);
        r.radius=radius+(hard?6:0);r.bias=bias;
        r.end=r.frames.at(-1)+.98;
        for (const side of [-1,1]) {
          const start=side*sign===1?.07:.29;
          const u=move==='sideLook'?.45:move==='parallax'?.26:.37;
          const jet=spawn(s,'fighter',W*(.5+u*side),-38,{
            model:'f16',side,launched:true,bank:0,fire:Infinity,hp:(hard?216:167)*s.difficulty.hp,
            interceptor:{r,start,rounds:[],lane:u,hard}
          });
          jet.heading=0;
        }
        A.signature('optics');
      } else {
        // Holding the light on the fuselage interrupts the *next* release.
        // Bombs already in flight always continue to their marked target.
        r.end=rage?4.41:3.92;
        r.required=hard?.61:.48;
        r.breakSide=Math.abs(origin.x-W/2)<12?sign:origin.x<W/2?1:-1;
        r.open=.36;
        r.returnAt=1.79+strikeCharts[move].at(-1)[0]*.42;
        const cx=T.clamp(origin.x,W*.27,W*.73),cy=T.clamp(origin.y,H*.57,H*.85);
        const stations=b.parts.slice(0,2).filter(p=>!p.dead);
        const chart=strikeCharts[move];
        for (const [i,[delay,dx,dy]] of chart.entries()) {
          const side=dx*sign>0?1:dx?0:(i+(sign>0?1:0))%2;
          const p=stations.length>1?stations[side]:stations[0]||b.parts[3];
          const h=payload(s,'intercept',p,(1.29+delay+(hard?-.08:.08))/D.BOSS_WARNING);
          h.night=r;h.bayBomb=true;h.arc=0;h.flight=move==='skipBomb'?.59:.8;
          h.radius=move==='paveway' && !i?66:move==='blindSpot'?54:43;
          h.x1=T.clamp(cx+dx*W*sign,36,W-36);
          h.y1=T.clamp(cy+dy*H,Math.min(H*.47,h.y0+60),H-40);
          h.bend=move==='scissorsDrop'?(side?1:-1)*W*.16:move==='falseDawn'?sign*68:0;
          if (i===0 || i===chart.length-1 || hard && i===1 || rage && i===2)
            h.fragments=move==='falseDawn'?16:move==='paveway'?15:12;
          // Outer bomblets are released from the parent. A light lock can
          // prevent this release, but never neutralizes an airborne cluster.
          if (i===chart.length-1 || rage && i===1) h.shower=true;
        }
        A.signature('lightsOut');
      }
      b.timer=r.end;
      if (rage) {
        b.rage={role:D.rageProfile(b.def),at:b.elapsed,end:b.elapsed+r.end};
        A.overdrive(b.def,'charge');
      }
    }
    function interceptPose(b,span) {
      if (!b.def.raid) return;
      const r=b.run,t=b.elapsed;
      const a=r?t-r.at:0;
      const u=r?Math.min(1,a/r.end):0;
      const ramp=Math.sin(u*Math.PI)**2, dir=r?.sign||1;
      const speed=r?.move==='sunRun' || r?.move==='skipBomb'?2:1;
      const side=r?.recon?Math.sin((u*speed-.26)*Math.PI):Math.cos(u*Math.PI*speed);
      const lane=Math.sin(b.travel*.65);
      let shift=lane*(1-ramp)+dir*side*ramp;
      if (r && !r.recon) {
        // Bank away from the pilot as the lights go out. The first
        // release is preventable, but sitting still won't earn a lock.
        const turn=T.clamp(a/.64,0,1),back=T.clamp((a-r.returnAt)/1.25,0,1);
        const orbit=.87+.105*Math.sin(a*Math.PI*speed+r.sign);
        shift+=(r.breakSide*orbit-shift)*turn*turn*(3-2*turn)*(1-back*back*(3-2*back));
      }
      b.x=D.WIDTH/2+shift*span;
      b.bank=.13*shift+.115*ramp*dir*Math.sin(2*u*Math.PI);
      b.y+=ramp*(r?.recon?(r.move==='sunRun'?62:33):19);
    }
    function reward(s,r,sp) {
      if (s.review || T.returning(s) || T.lost(s) || s.mode!=='playing') return;
      r.reward=Math.min(D.SP_CAP-s.sp,sp);r.success=r.age;
      s.sp+=r.reward;
      A.signature('exposed');
    }
    function shutter(s,b,r,i) {
      const captured=Math.abs(T.sight(s).x-r.target.x)<=r.radius;
      const lock={...r.target,at:r.age,captured};
      r.last=lock;r.photos++;
      if (!captured && !T.lost(s) && !T.returning(s)) r.dodged=(r.dodged||0)+1;
      if (r.dodged===r.frames.length) reward(s,r,r.move==='rage'?15:9);
      const total=r.move==='lineScan'?3:r.move==='rage'?4:2;
      for (const e of s.enemies) {
        if (!e.interceptor || e.interceptor.r!==r || e.dead) continue;
        for(let n=0;n<total;n++) {
          // A lit target prompts an extra burst. Crossfire is confined to
          // the photographed lane. The escort never tracks after release.
          const delay=.115*n+(e.side===r.sign?0:.146);
          const across=r.move==='parallax'?e.side*D.WIDTH*.19:r.move==='sideLook'?-e.side*58:0;
          const x=lock.x+across+(n-(total-1)*.5)*e.side*(r.move==='doublePrint'?14:32);
          e.interceptor.rounds.push({at:r.age+delay,x,y:lock.y,captured,i,n});
        }
      }
      A.signature('shutter');
    }
    function intercept(s,e,dt) {
      // No more fire after the camera ship is down. The surviving jets
      // peel away on their own heading through the slow-motion breakup.
      if (e.breakOff) {
        const q=e.breakOff,u=T.clamp(s.clock/1.07,0,1),k=u*u*(3-2*u);
        const delta=-e.side*1.17-q.a;
        e.heading=q.a+Math.atan2(Math.sin(delta),Math.cos(delta))*k;
        e.x=q.x+e.side*(q.span*u*u+.02*D.WIDTH*u);
        e.y=q.y+u*(82+145*u);
        if (u>=1) e.dead=true;
        return;
      }
      const {r,start,lane,rounds,hard}=e.interceptor,t=e.age-start;
      const u=T.clamp(t/.73,0,1),v=T.clamp((t-r.end+1.02)/1.16,0,1);
      const cross=r.move==='parallax'||r.move==='rage';
      const a=t/r.end*Math.PI*(cross?2:1);
      const bend=(cross?.26:.11)*Math.sin(a)**2;
      const x=D.WIDTH*(.5+e.side*(lane-bend-v*v*.15));
      const y=-46+(D.HEIGHT*(.245+.10*Math.sin(a+e.side*.86))+46)*u*u*(3-2*u)+v*v*D.HEIGHT*1.2;
      e.x=x;e.y=y;e.bank=.34*r.sign*Math.sin(2*a)+e.side*v*.41;
      const mark=rounds[0]||r.target;
      // Track in all four quadrants. Keep the shortest bank across ±π.
      // Fire along the nose if a close pass outruns the turn.
      const angle=Math.atan2(x-mark.x,mark.y-y);
      const desired=rounds.length || r.photos<r.frames.length?angle:e.bank;
      const delta=desired-e.heading;
      e.heading+=T.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-dt*8.4,dt*8.4);
      if (t>r.end+.30) {e.dead=true;return;}
      while (rounds.length && rounds[0].at<=e.age) {
        const shot=rounds.shift();
        const a=Math.PI/2+e.heading;
        const n=shot.n===0?(shot.captured || hard?5:3):1;
        fan(s,e,n,shot.n===0?234:271,.094,a,'cross');
        if (!shot.n) {
          A.signature('chain');
          if ((shot.captured && hard) || r.move==='rage') {
            const m=fire(s,e,a-e.side*.52,204,'rocket');
            m.steer=.47;
          }
        }
      }
    }
    function interceptClock(s,b,dt) {
      const r=b.run;
      if (!r) return;
      const age=r.age=b.elapsed-r.at;
      if (age>=r.end) {b.run=null;return;}
      const pilot=T.sight(s);
      if (r.recon) {
        if (r.photos>=r.frames.length) return;
        const n=r.photos,next=r.frames[n],left=next-age;
        const begin=r.frames[n-1]||0;
        const lead=T.clamp((age-begin)/Math.max(.01,next-begin-.47),0,1);
        if (left>.45) {
          const shift=r.move==='doublePrint' && n?r.origin.x:pilot.x;
          const goal=T.clamp(shift+r.bias*r.sign*(n%2?-1:1)*D.WIDTH,r.radius,D.WIDTH-r.radius);
          r.target.x+=T.clamp(goal-r.target.x,-dt*682,dt*682);
          r.target.y=T.clamp(pilot.y,95,D.HEIGHT-48);
          r.target.width=r.radius+(1-lead)*38;
        }
        if (left<=0) shutter(s,b,r,n);
        else if (left<=.45 && left+dt>.45) A.signature('focus');
      } else if (!r.success) {
        const focus=age>=r.open && !T.lost(s) && !T.returning(s) &&
          Math.abs(pilot.x-b.x)<Math.min(46,b.width*.153) && pilot.y>b.y;
        r.lock=T.clamp(r.lock+dt*(focus?1:-.54)/r.required,0,1);
        if (r.lock>=1 && !s.review && focus) {
          const armed=s.hazards.filter(h=>h.night===r && !h.launched);
          if (armed.length && !T.returning(s)) {
            const cancel=armed.sort((x,y)=>x.warn-y.warn).slice(0,2);
            s.hazards=s.hazards.filter(h=>!cancel.includes(h));
            reward(s,r,12);
            for(const h of cancel) T.effect(s,'spark',h.source.x,h.source.y,'#d6eeff',37,.32);
          }
        }
      }
    }
    return {salvo,directive,track,impact,maneuver,interceptPose,intercept,raid,interceptClock};

  }
  return {create};
})(window.IronGame);
