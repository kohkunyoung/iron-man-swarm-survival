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
  function create({spawn,fire,signal,tankGun,chainGun}) {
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
      const px=T.clamp(s.player.x/W,.16,.84),py=T.clamp(s.player.y/H,.59,.88);
      const flip=u=>dir===1?u:1-u;
      const mark=(kind,o,u,v,seconds,r,extras)=>start(s,b,kind,o,u*W,v*H,seconds/D.BOSS_WARNING,r,extras);
      b.rage={role,at:b.elapsed,end:b.elapsed+3.54};
      b.timer=3.75;
      A.overdrive(b.def,'charge');
      switch(role) {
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
            mark('shock',core,lane,py-.052*j*dir*side,1.51+.16*j,radius*.58,{link:{x:x*W,y:py*H}});
          }
          break;
        }
        case 'trench': {
          const profile=D.DIVES[b.def.hull];
          const gap=(b.def.index+b.rageCount)%3;
          for(let j=0;j<4;j++){
            const lane=(j+gap)%4;
            const v=profile.route==='track'?py:profile.route==='rise'?.5+.1*j:.88-.13*j;
            mark('wake',core,flip(.14+lane*.24),v,1.25+j*.33,profile.radius,{bend:dir*(j%2?1:-1)*66,fragments:j===3?10:0});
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
              {flight:.76,origin:bay?core.ports[j%2]:undefined});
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
            const chin=b.def.id==='usa_apache' && !mounts.length;
            mark('rocket',port(j),.5+.332*Math.sin(a),.66+.21*Math.cos(a),1.1+j*.21,57,
              {bend:j%2?83:-83,...(chin?{chin:true,origin:chainGun(b)}:{})});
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
        case 'phantom':
          for(let j=0;j<3;j++)for(let k=0;k<2;k++)
            mark('sonic',port(k),k?.85-j*.31:.15+j*.31,.5+j*.176,1.06+.53*j+.09*k,59,{bend:k?-58:58});
          break;
        default:
          for(let j=0;j<5;j++) mark('sonic',port(j),flip(.12+.19*j),j%2?.52:.76,1.08+j*.23,71,{fragments:j===4?12:0});
      }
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
      b.rage={role:'eagle',at:b.elapsed,end:b.elapsed+duration};
      A.signature(move);
      if (move==='wingLock') {
        // Close the outer engines like pincers, then punish a stationary pilot.
        wings.forEach((p,i)=>beam(p,i?.96:.04,0,1.13,13,1.24,p,i?-.36:.36));
        curtain(.34,0,195);
        later(core,1.97,()=>beam(core,T.clamp(s.player.x/W,.12,.88),0,1.16,29,.72));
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
    function track(b,h) {
      if(h.launched || h.link)return;
      const p=h.bore?tankGun(b):h.chin?chainGun(b):h.origin || h.mount;
      h.x0=p.x;h.y0=p.y;
      if(h.warn-h.flight<=1/120) h.launched=true;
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
    return {salvo,directive,track,impact};
  }
  return {create};
})(window.IronGame);
