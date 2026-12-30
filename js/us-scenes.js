'use strict';
// US intermissions. Pose and particles are functions of elapsed time, so a
// paused frame is stable and drawing never changes combat state or its RNG.
window.IronGame.USScenes=(function({Data:D,Stages,Entrance}) {
  const sat=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>sat(x)**2*(3-2*sat(x));
  const seed=i=>Math.abs(Math.sin(i*143.67+7.72)*1372.4)%1;
  const tau=2*Math.PI;

  function fade(g,a) {
    g.fillStyle='rgba(0,2,8,'+smooth(a)+')';
    g.fillRect(0,0,D.WIDTH,D.HEIGHT);
  }
  function title(g,s) {
    const t=s.clock, inTime=s.encounter ? .12 : 0;
    const rise=smooth((t-inTime)/.26), fall=smooth((t-1)/.44);
    const size=Math.min(65,D.WIDTH*.115);
    const heading=s.story?s.sector.route.toUpperCase():s.sector.title;
    g.save();
    g.translate(D.WIDTH/2,D.HEIGHT/2);
    g.globalAlpha=rise*(1-fall);
    const zoom=s.reduced ? 1 : .8+.2*rise+.04*fall;
    g.scale(zoom,zoom);
    g.textAlign='center'; g.textBaseline='middle';
    const glow=g.createLinearGradient(-260,0,260,0);
    for (const [stop,c] of [[0,'#02112800'],[.3,'#041427ce'],[.7,'#041427ce'],[1,'#02112800']]) glow.addColorStop(stop,c);
    g.fillStyle=glow; g.fillRect(-260,-size,520,size*2);
    g.fillStyle='#ffc451';
    for (const side of [-1,1]) {
      for (let j=0;j<4;j++) g.fillRect(side*(90+10*j),-size*.86,side*6,5);
    }
    g.font='900 14px "Rajdhani",sans-serif';
    g.fillText((s.story?'WWIII':s.map.code)+'  /  0'+(s.encounter+1)+' OF 04',0,-size*.8);
    g.font='400 '+size+'px "Russo One",sans-serif';
    const metal=g.createLinearGradient(0,-size*.4,0,size*.44);
    for (const [stop,c] of [[0,'#ffffff'],[.47,'#d3f3ff'],[.51,'#87afcf'],[1,'#ffffff']]) metal.addColorStop(stop,c);
    g.lineWidth=6; g.strokeStyle='#061626'; g.strokeText(heading,0,2);
    g.fillStyle=metal; g.fillText(heading,0,0);
    g.fillStyle='#8befff'; g.font='900 15px "Rajdhani",sans-serif';
    g.fillText((s.location?s.location+'  /  '+s.forecast:s.sector.name).toUpperCase(),0,size*.73);
    g.restore();
  }
  function depart(g,s,pilot,t=s.clock) {
    const u=sat(t/.74), x=s.player.x;
    const y=s.player.y-(s.player.y+150)*u*u*u;
    const streak=32+u*u*300;
    const plume=g.createLinearGradient(0,y,0,y+streak);
    plume.addColorStop(0,'white'); plume.addColorStop(.23,s.suit.color); plume.addColorStop(1,'transparent');
    g.fillStyle=plume;
    for (const dir of [-1,1]) g.fillRect(x+dir*6-3,y+12,6,streak);
    if (!s.reduced) {
      // Two compression rings stay behind as the pilot accelerates away.
      for (let i=0;i<2;i++) {
        const a=sat((t-.16-i*.2)/.48);
        if (!a || a===1) continue;
        g.save();
        g.translate(x,s.player.y*(1-i*.14)+20+a*26);
        g.scale(1,.3);
        g.globalAlpha=1-a;
        circle(g,0,0,23+126*a,s.suit.color,6);
        circle(g,0,0,20+126*a,'white',3);
        g.restore();
      }
      for (let i=0;i<18;i++) {
        g.globalAlpha=.4*u;
        g.fillRect(x+(seed(i)-.5)*98,y+seed(i+81)*streak,2,streak*.39);
      }
      for (let i=4;i>0;i--) {
        g.globalAlpha=.33/i;
        pilot(s,x,y+i*streak*.16,D.PILOT_SIZE,false);
      }
      g.globalAlpha=1;
    }
    pilot(s,x,y,D.PILOT_SIZE,false);
    if (s.phase==='depart') fade(g,(t-.76)/.42);
  }

  const hits=[.105,.34,.58,.78,1.03,1.23,1.54];
  const pulse=t=>Math.max(0,...hits.map(at=>t<at?0:Math.exp(-(t-at)*12)*(at===1.54?1:.46)));
  function shake(g,s) {
    if (s.reduced) return;
    const t=s.wreck.age, force=s.wreck.boss.def.id==='usa_af1'?15*commandPulse(t):10*pulse(t);
    g.translate(Math.sin(t*104)*force,Math.cos(t*77)*force*.6);
    g.translate(D.WIDTH/2,D.HEIGHT/2);
    g.scale(1+force*2/D.WIDTH,1+force*2/D.HEIGHT);
    g.translate(-D.WIDTH/2,-D.HEIGHT/2);
  }
  function circle(g,x,y,r,c,stroke=0) {
    g.beginPath();g.arc(x,y,r,0,tau);
    if (stroke) { g.strokeStyle=c;g.lineWidth=stroke;g.stroke(); }
    else { g.fillStyle=c;g.fill(); }
  }
  // A small indexed-color fireball atlas. Each expanding frame has a noisy
  // edge and a cooling interior. Build once, then scale with nearest neighbors.
  const frames=[];
  function fireball(frame) {
    if (frames[frame]) return frames[frame];
    const tile=document.createElement('canvas');
    tile.width=tile.height=72;
    const ctx=tile.getContext('2d'), age=frame/20;
    const shades=['#261723','#542833','#832319','#c7360c','#ff6113','#ffa719','#ffdf48','#fff9ae','#fffff2'];
    for (let j=0;j<72;j++) for (let i=0;i<72;i++) {
      const x=i-36,y=j-36+age*7,a=Math.atan2(y,x);
      const r=Math.hypot(x,y);
      const turbulence=Math.sin(9*a+age*6)+.6*Math.sin(a*19+age*3)+.36*Math.sin(a*37);
      const cell=Math.sin(x*.58+age*7)*Math.cos(y*.42+age*8)+.42*Math.sin(y+x*.55);
      const edge=8+16*Math.sin(Math.min(1,age*1.6)*1.57)+turbulence*3+cell*3+seed(i+j*72)*2;
      const heat=(edge-r)*.51+cell*1.7+4-age*9;
      if (r<edge && heat>=0) {
        ctx.fillStyle=shades[Math.min(8,Math.floor(heat))];
        ctx.fillRect(i,j,1,1);
      }
    }
    frames[frame]=tile;
    return tile;
  }
  function blast(g,t,r,water,reduced) {
    if (t<0 || t>=.72) return;
    const v=t/.72, spread=1-(1-v)**3;
    g.save();
    g.globalAlpha=(1-v)**2;
    circle(g,0,0,r*(.25+spread*1.66),water?'#c1fbff':'#fff7cf',r*.04*(1-v)+1);
    if (!reduced) circle(g,0,0,r*(.12+spread*1.6),'#ff9628',1.5);
    for (let i=0;i<10;i++) {
      const a=i*2.4, d=r*(.2+seed(i)*.72);
      const x=Math.cos(a)*d, y=Math.sin(a)*d;
      g.globalAlpha=.8*Math.sin(v*Math.PI);
      circle(g,x*spread,y*spread*.67-r*v*.61,r*(.09+v*.29),i%2?'#211e31':'#4f3542');
    }
    g.globalAlpha=sat((1-v)*3);
    const painted=Stages.hull('blast');
    if (painted) {
      const i=Math.floor(v*16),cell=painted.width/4;
      g.drawImage(painted,i%4*cell+2,Math.floor(i/4)*cell+2,cell-4,cell-4,-r,-r,r*2,r*2);
    } else g.drawImage(fireball(Math.floor(v*20)),-r,-r,r*2,r*2);
    for (let i=0;i<(reduced?9:48);i++) {
      const a=i*2.4, d=r*(.8+seed(i)*1.44);
      const spray=water && i%2;
      const x=Math.cos(a)*d*spread;
      const y=(spray?-Math.abs(Math.sin(a))*d:Math.sin(a)*d)*spread+r*v*v;
      g.globalAlpha=sat((1-v)*1.6);
      g.save();g.translate(x,y);
      g.rotate(Math.atan2(y,x));
      if (i%4 || spray) {
        g.fillStyle=spray?'#54caff':'#ff730a';
        g.fillRect(-r*.32*(1-v),-1,r*.32*(1-v),3);
        g.fillStyle=spray?'#dcffff':'#fffccb';
        g.fillRect(-6,-1,7,2);
      } else {
        g.rotate(v*10);
        g.fillStyle='#251323';g.fillRect(-3,-3,8,5);
        g.fillStyle='#ffbf48';g.fillRect(-3,-3,8,2);
      }
      g.restore();
    }
    if (!reduced) {
      g.globalAlpha=sat(1-v*4);
      g.fillStyle='#fff8ae';g.fillRect(-r*1.8,-2,r*3.6,4);
    }
    g.restore();
  }
  // The waterline clips the listing hull. A widening wake and droplets linger
  // after the last piece of the deck slips below the surface.
  function debris(g,row,u,x,y,w,h=w,roll=0) {
    Stages.strip(g,row,u,x,y,w,h,roll,'wreck');
  }
  function sink(g,ship,w,h,t,reduced,def,roll,b) {
    const sub=def.kind==='sub',carrier=def.kind==='carrier',large=def.kind==='destroyer';
    const side=roll || (def.index%2?1:-1);
    const depth=smooth((t-(carrier?.23:.12))/(sub?.64:carrier?.73:.78));
    const surface=h*(.51-depth*.47);
    g.save();
    g.beginPath();g.rect(-w,-h*2,2*w,h*2+surface);g.clip();
    g.translate(side*depth*w*(sub?.03:carrier?.075:.15),depth*h*(sub?.87:.68));
    g.rotate(side*depth*(sub?.147:carrier?.31:large?.43:.68));
    g.globalAlpha=1-depth*.65;
    g.drawImage(ship,-w/2,-h/2,w,h);
    wreckFittings(g,b);
    g.restore();
    if (!reduced) {
      if (carrier) {
        // Ford capsizes broadside. Fujian loses the three rails separately.
        if (def.id==='chn_fujian') {
          for(let i=-1;i<=1;i++) debris(g,1,(t-.12-.079*(i+1))/.82,i*w*.18,h*.11,117,182);
        } else {
          const count=def.id==='usa_ford'?5:3;
          for (let i=0;i<count;i++) {
            const x=(i/(count-1)-.5)*w;
            debris(g,1,(t-.059*i)/.74,x,h*.13,w*.53,h*.94,side*.09);
          }
          // Broken island, still carrying the bridge windows, shears off.
          if (t>.21) {
            const f=sat((t-.21)/.73);
            g.save();g.translate(w*(.22+f*.27)*side,h*(-.19+.5*f*f));g.rotate(f*side*1.06);
            g.globalAlpha=1-smooth((f-.59)/.41);
            g.drawImage(ship,ship.width*(side===1?.65:.14),ship.height*.18,ship.width*.21,ship.height*.25,
              -w*.105,-h*.125,w*.21,h*.25);g.restore();
          }
        }
      } else if (sub) {
        Stages.strip(g,0,t,0,h*(.24-.47*t),w*2.42,h*.81);
        for (let j=0;j<3;j++) debris(g,1,(t-j*.13)/.68,side*Math.sin(j*7)*w*.24,h*(.24-j*.27),w*1.11,h*.48);
      } else {
        for(const d of [-1,1]) debris(g,1,(t-.15*(d+1))/.7,w*.38*d,h*(.06+d*.136),w*1.27,h*.64);
      }
    }
    if (!depth) return;
    const foam=1-smooth((t-.84)/.16);
    g.save();
    g.translate(0,surface);
    g.globalAlpha=foam*Math.min(1,5*depth);
    g.scale(1,.18);
    for (let j=0;j<3;j++) {
      circle(g,0,0,Math.max(.5,w*(.29+depth*.29)-j*11),j%2?'#369ce8':'#c9faff',3+j);
    }
    g.restore();
    for (let i=0;i<(reduced?30:112);i++) {
      const u=(seed(i)+t*2.5)%1, a=seed(i+30)-.5;
      const x=a*w*(1+.21*u);
      const y=surface+Math.sin(13*a+11*t)*8-4*u*(1-u)*depth*seed(i+8)*63;
      g.globalAlpha=foam*(1-u)*Math.min(1,6*depth);
      g.fillStyle=i%3?'#efffff':'#49caff';
      g.fillRect(x,y,3+seed(i+12)*9,3+seed(i+13)*5);
    }
    g.globalAlpha=1;
  }

  // Three interlocking chunks of the current sprite. Tracks peel outward,
  // aircraft roll nose-down and leave a burning trail behind each broken wing.
  function fracture(g,ship,w,h,t,def,reduced,tilt,b) {
    const {kind,id,index}=def,air=def.medium==='air';
    const heavy=kind==='bomber'||kind==='transport'||kind==='command';
    const roll=tilt || (index%2?1:-1), rotor=kind==='rotor',tank=kind==='tank';
    const k=sat((t-.25)/.75), split=k*(2-k);
    const fall=(air ? (heavy?.28:.44)*D.HEIGHT : tank?62:114)*k*k;
    const seam=air ? heavy?.135:.189 : .30;
    if (tank && tilt) {g.translate(tilt*18*k,0);g.rotate(tilt*k*(reduced?.04:.28));}
    if (air) {
      // Catch a wing, bank into a spiral and shed an engine before breakup.
      const turn=rotor?3.88:heavy?.53:kind==='drone'?2.1:id==='usa_raptor_mid'?1.32:.86;
      g.translate(roll*Math.sin(k*3)*w*(heavy?.064:.17),0);
      g.rotate(roll*k*turn*(reduced?.12:1));
      if (rotor && !reduced) {
        const span=w*(.84+split*.37);
        g.save();g.rotate(17*t*(1-.37*t));g.globalAlpha=1-smooth((t-.4)/.47);
        for(let i=0;i<4;i++) {
          g.rotate(tau/4);ray(g,0,0,span,0,6,'#0f1a2c');ray(g,span*.91,0,span,0,4,'#ffb135');
        }
        g.restore();
      }
    } else if (kind==='train') g.translate(k*34*roll,k*60);
    for (const side of [-1,1,0]) {
      const pivot=side*w*.34;
      const drift=air?heavy?86:58:tank?67:91;
      const x=pivot+side*split*drift+k*k*(air?(tilt||-1)*49:0);
      const y=fall*(side ? .81 : 1)+k*(side===roll?34:0)-(air?42:tank?25:88)*4*k*(1-k);
      const angle=side?side*(air?1.36:.92)*k*(heavy && side===roll?1.7:1):(air?-.57:.25)*k;
      if (k && !reduced) {
        for(let i=0;i<15;i++) {
          const a=(t*2.4+seed(i))%1;
          const dx=x+side*(seed(i+15)-.6)*30-a*split*side*45;
          const dy=y-a*(air?140:86);
          g.globalAlpha=sat(k*8)*(1-a)*(1-smooth((t-.8)/.2));
          circle(g,dx,dy,6+a*18,a<.18?'#f98421':i%2?'#322737':'#57414a');
        }
      }
      g.save();
      g.translate(x,y);g.rotate(angle);g.translate(-pivot,0);
      g.beginPath();
      for (const edge of [-1,1]) {
        for (let i=0;i<=8;i++) {
          const n=edge<0?i:8-i;
          const cut=side===edge ? edge*.5 : (side || edge)*(seam+n%2*.045);
          g.lineTo(cut*w,(n/8-.5)*h);
        }
      }
      g.clip();
      g.globalAlpha=1-smooth((t-.7)/.29);
      g.drawImage(ship,-w/2,-h/2,w,h);
      wreckFittings(g,b);
      g.restore();
      g.globalAlpha=1;
      if (k && k<.97) {
        const r=12+split*26;
        g.globalAlpha=sat(k*10)*(1-smooth((t-.73)/.24));
        g.drawImage(fireball(3+Math.floor(t*25)%9),x-r,y-r,r*2,r*2);
        g.globalAlpha=1;
      }
    }
  }
  // Half profiles from the two airframes. Adjacent pieces share the same
  // edge, so the first frame is the intact aircraft, bank and all.
  const spar={
    spine:[[.14,-.51],[.14,-.32],[.15,-.17],[.115,-.115],[.16,-.042],[.14,.51]],
    nacelle:[[.307,-.51],[.296,-.24],[.304,-.15],[.34,-.084],[.34,.51]],
    facet:[[.167,-.51],[.15,-.22],[.205,-.106],[.195,-.031],[.262,.057],[.245,.11],[.128,.221],[.133,.51]],
    tip:[[.36,-.51],[.318,-.215],[.351,-.164],[.309,.014],[.377,.067],[.38,.51]],
    outside:[[.51,-.51],[.51,.51]]
  };
  function contour(g,w,h,side,inner,outer) {
    g.beginPath();
    for (const [x,y] of inner) g.lineTo(w*x*side,h*y);
    for(let i=outer.length-1;i>=0;i--)
      g.lineTo(outer[i][0]*w*side,outer[i][1]*h);
    g.closePath();g.clip();
  }
  // Reuse the center section's actual flight path for the last flash,
  // environmental spill, and the pressure front. Hold the origin from
  // ignition onward; a pressure wave doesn't follow a falling fragment.
  function lossPose(b,t,reduced) {
    const recon=b.def.pattern==='recon',hit=b.roll||1,rate=reduced?.23:1;
    const drift=smooth((t-.06)/1.42),fall=sat((t-.29)/1.19);
    const x=b.x+hit*rate*drift*(recon?34:58);
    const y=b.y+(recon?88*drift:53*fall*fall);
    const turn=b.bank+hit*(recon?.32:.66)*drift*rate;
    const drop=(recon?38:98)*fall*fall, bank=-hit*rate*fall*(recon?.62:.18);
    return {x,y,turn,drop,bank,nozzle:b.height*(recon?.016:.046)};
  }
  function lossCenter(b,t,reduced) {
    const {x,y,turn,drop,bank,nozzle}=lossPose(b,Math.min(t,D.finishAt(b.def)),reduced);
    return {x:x-drop*Math.sin(turn)-nozzle*Math.sin(turn+bank),
      y:y+drop*Math.cos(turn)+nozzle*Math.cos(turn+bank)};
  }
  function interceptLoss(g,b,base,t,reduced) {
    const {width:w,height:h}=b, recon=b.def.pattern==='recon',hit=b.roll||1;
    const lit=deployment({...b,dead:false,rage:b.lastRage},reduced)*(1-smooth(t/.64));
    const ship=ragePlating(b,base,lit),sheet=Stages.hull('usa_wear');
    const seam=recon?spar.spine:spar.facet, edge=recon?spar.nacelle:spar.tip;
    const pose=lossPose(b,t,reduced),rate=reduced?.23:1;
    const visible=recon?1:1-(1-nightVisibility(b.run,reduced))*(1-smooth(t/.25));
    const fade=1-smooth((t-.94)/.47), time=b.elapsed+t;
    g.save();g.translate(pose.x,pose.y);g.rotate(pose.turn);
    if (recon && !b.parts[2].dead && t<.29) {
      g.save();g.globalAlpha*=1-smooth(t/.29);
      intake(g,w,h,time,.68*(1-t/.29),reduced);g.restore();
    }
    const paint=(side,inner,outer,opacity,mirror=side)=>{
      g.save();contour(g,w,h,side,inner,outer);
      g.globalAlpha=visible*fade*opacity;
      g.drawImage(ship,-w/2,-h/2,w,h);
      // The torn metal stays with its section after separation.
      if (sheet) for (let i=0;i<(b.wear||0);i++) {
        const [x,y,r]=seams[b.def.id][i];
        if (mirror && Math.sign(x)!==mirror) continue;
        g.save();g.translate(w*x,h*y);breach(g,sheet,i,r,.26);g.restore();
      }
      g.restore();
    };
    for(const side of [-hit,hit]) {
      const first=side===hit;
      const at=recon?(first?.112:.375):(first?.19:.49);
      const clock=t-at, u=sat(clock/.94),v=u*(2-u);
      const pivot=w*(recon?.222:.258)*side,cy=-h*(recon?.26:.096);
      // Outer tips trail the detached pod on the SR-71. On the F-117
      // they peel away first along the sawtooth panels.
      const q=sat((clock+(recon?-.105:.075))/.93);
      g.save();g.translate(side*w*(.394+q*(recon?.24:.31)),cy+q*q*174-132*q*(1-q));
      g.rotate(side*rate*q*(recon?1.7:2.64));
      g.translate(-side*w*.394,-cy);
      paint(side,edge,spar.outside,1-smooth((q-.57)/.43));
      g.restore();
      g.save();
      g.translate(pivot+side*v*(recon?63:49),cy+u*u*(recon?173:149)-(recon?80:39)*u*(1-u));
      g.rotate(side*rate*u*(recon?2.1:-1.38));
      if (!recon) g.scale(1-.52*rate*Math.sin(u*Math.PI),1);
      g.translate(-pivot,-cy);
      paint(side,seam,edge,1-smooth((u-.77)/.23));
      if (clock>0) {
        const sourceX=side*w*(recon?.212:.224),sourceY=h*(recon?-.36:.015);
        g.save();g.translate(sourceX,sourceY);
        const burn=smooth(u*13)*(1-smooth((u-.43)/.57));
        if (sheet && burn>0) vent(g,sheet,b,side===1?1:2,25,time,reduced,burn*1.32,burn*.86,side);
        blast(g,clock,recon?38:28,false,reduced);g.restore();
      }
      g.restore();
    }
    // Keep the cockpit whole. Trace the fracture down the skin as flexing
    // turns to separation, then ignite the central bay at the audio cue.
    g.save();
    g.translate(0,pose.drop);g.rotate(pose.bank);
    paint(1,seam,oppositeSpar[recon?'spine':'facet'],1,0);
    for (const side of [-1,1]) {
      const start=side===hit?.01:recon?.265:.31;
      const q=sat((t-start)/(recon?.41:.47));
      if (!q || q>=1) continue;
      g.save();g.globalAlpha=Math.sin(Math.PI*q)*.95;
      const y=h*((recon?-.378:-.19)+q*(recon?.302:.33));
      const x=w*side*(recon?.13:.184+.028*Math.sin(6*q));
      heat(g,x,y,33,.87);
      if (!reduced) sequence(g,3,q,x,y,68,side*.55,.91);
      if (!recon) lens(g,x,y,32,.62,true);
      g.restore();
    }
    if (!recon && !reduced && t<.31) {
      // The last blue-white edge runs from the tail to the nose.
      const u=t/.31;g.save();
      g.globalCompositeOperation='screen';g.globalAlpha=Math.sin(u*Math.PI)*.94;
      g.beginPath();g.rect(-w/2,-h*.5+u*h-9,w,18);g.clip();
      g.drawImage(base,-w/2,-h/2,w,h);g.restore();
    }
    for (const p of b.parts) if (p.dead && p.index!==3 && t<.46) {
      g.save();g.globalAlpha*=1-smooth(t/.46);
      g.rotate(-(b.bank||0));g.translate(-b.x,-b.y);
      for (const o of p.ports) brokenMount(g,b,p,o,time,reduced);
      g.restore();
    }
    if (recon) {
      g.save();g.translate(0,h*.16);blast(g,t-.56,40,false,reduced);g.restore();
    } else {
      g.save();g.translate(-hit*.044*w,-h*.08);blast(g,t-.31,43,false,reduced);g.restore();
    }
    g.restore();g.restore();
    const point=lossCenter(b,t,reduced);
    g.save();g.translate(point.x,point.y);
    blast(g,t-D.finishAt(b.def),recon?89:106,false,reduced);
    g.restore();
  }
  const oppositeSpar={
    spine:spar.spine.map(([x,y])=>[-x,y]),
    facet:spar.facet.map(([x,y])=>[-x,y])
  };
  function remains(g,b,t,reduced) {
    const ship=Stages.hull(b.def.id);
    if (!ship || t>=1) return;
    if (b.def.raid) return interceptLoss(g,b,ship,t*1.48,reduced);
    const w=b.width||(b.exposed?252:296), h=b.height||(b.exposed?178:210);
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    const def=b.def,{kind,medium,index}=def,dir=b.roll || (index%2?-1:1);
    g.save();
    if (medium==='sea') sink(g,ship,w,h,t,reduced,def,b.roll,b);
    else fracture(g,ship,w,h,t,def,reduced,b.roll,b);
    g.restore();
    if (!reduced && medium==='land') {
      const tracked=kind==='tank'||kind==='ifv';
      const fire=kind==='battery'||kind==='rockets'||kind==='flak';
      if (tracked) {
        // A wheel or turret leaves its socket, arcs, then falls past the hull.
        const u=sat((t-.16)/.74);
        if (u>0 && u<1) {
          g.save();g.translate(dir*w*.55*u,h*(-.03+1.93*u*u-1.56*u));g.rotate(dir*u*4.2);
          g.globalAlpha=1-smooth((u-.72)/.28);
          g.beginPath();g.ellipse(0,0,w*.238,h*.215,0,0,tau);g.clip();
          g.drawImage(ship,-w/2,-h/2,w,h);g.restore();
        }
        debris(g,0,(t-.08)/.77,0,-h*.04,w*1.2,h*.77);
      } else if (fire) {
        for (let i=0;i<5;i++) {
          const u=(t-i*.097)/.56,x=w*(i-2)*.126;
          debris(g,0,u,x,(i%2-.5)*h*.28,w*.74);
          if(u>0 && u<.63)ray(g,x,0,x+dir*u*62,-u*215,3,'#ffcb56');
        }
      } else debris(g,0,t,0,0,w*1.35,h*.86);
    }
    if (!reduced && medium==='air') {
      const wide=kind==='bomber'||kind==='transport';
      for(const side of [-1,1]) {
        const u=(t-(side===dir?.03:.215))/.76;
        if (u<0 || u>=1) continue;
        const x=w*side*((wide?.205:.086)+.22*u);
        const y=-h*.28+u*u*h*.76;
        debris(g,2,u,x,y-33,w*(wide?.37:.46),h*.6+62,side*.36*u);
      }
    }
    if (def.branch===3 && !def.mid) {
      const size=Math.min(378,w*1.11+97);
      const u=(t-.32)/.68;
      if (u>0) {
        if (!reduced) debris(g,3,u,0,0,size,size);
        if (u>.49) circle(g,0,0,(u-.49)*size, '#bcf4ff',4*(1-u)+1);
      }
    }
    if (def.mid) {
      const i=index%3;
      for(let j=0;j<3;j++) {
        const at=[.03,.34,.91][j];
        g.save();g.translate(j===2?0:w*(j-.5)*dir*.31,h*(j===2?.12:Math.sin(i+j)*.21));
        blast(g,t*1.48-at,j===2?84:39,medium==='sea',reduced);g.restore();
      }
    }
    g.restore();
  }
  // Separate the outward shock from the slower incandescent debris. The
  // pressure front reaches the screen edges while the center is still bright.
  function pressure(g,b,t,reduced) {
    const age=t-D.finishAt(b.def);
    if (age<0 || age>.69 || b.def.country!=='USA') return;
    const u=age/.69, k=1-(1-u)**3, water=b.def.medium==='sea';
    const r=(b.mid?147:258)*(b.def.branch===3?1.18:1);
    const center=b.def.raid?lossCenter(b,t,reduced):b.mid?b:b.parts[3];
    g.save();g.translate(center.x,center.y+(b.mid && !b.def.raid?32:0));
    const shine=g.createRadialGradient(0,0,0,0,0,r);
    shine.addColorStop(0,'#fffee9');shine.addColorStop(.28,water?'#ffd69b':'#ffb54e');
    shine.addColorStop(1,'#ff661000');
    g.globalCompositeOperation='lighter';
    g.globalAlpha=(reduced?.18:.68)*(1-u)**4;
    circle(g,0,0,r,shine);
    if(!reduced) {
      for (let i=0;i<42;i++) {
        const a=i*2.4, x=Math.cos(a),y=Math.sin(a);
        const d=(.16+u*.85)*r*(.39+seed(i)*1.37);
        const gravity=u*u*94;
        g.globalAlpha=(1-u)**1.45;
        ray(g,x*d,y*d+gravity,x*(d+9),y*(d+9)+gravity,1+seed(i+85)*2,water?'#abdfff':'#ffd174');
      }
      g.scale(1,water?.46:.83);
      g.globalAlpha=(1-u)**2;
      circle(g,0,0,21+r*k,water?'#bcfaff':'#fff6cf',1+(1-u)*5);
      circle(g,0,0,18+r*k*.9,'#ffac5c',2);
    }
    g.restore();
  }
  // All four pods, both wing roots and the core share the same falling
  // coordinate system until separation. Use the clip along each actual
  // wing joint, never a scaled duplicate of the plane as flying debris.
  function commandPulse(t) {
    const {chain,burst}=D.COMMAND_FINISH;
    let p=t<burst?0:Math.exp(-(t-burst)*4.2);
    for(const at of chain) if (t>=at) p=Math.max(p,.27*Math.exp(-9*(t-at)));
    return p;
  }
  // The aft edge of the presidential seal leaves a clear strip between
  // the radome and the main emitter. The open lip is the anchor in all
  // four paintings. Hair, eyes, mouth and hands change together.
  const hatchCels=[[2,1,249,237],[259,1,248,237],[2,247,249,247],[259,247,248,247]];
  function hatch(g,x,y,w,open,t,reduced,b) {
    const sheet=Stages.hull('usa_hatch');
    if (!sheet || open<=0) return;
    const startled=b?.dead || t-(b?.startle??-2)<.57;
    const shout=b?.rage && t-b.rage.at<1.05 || t<-.21;
    const pressure=b && (b.rage || b.attack==='lastDirective');
    const squint=!reduced && (t%3.27>3.04 || t<-.05);
    const cel=startled?3:shout?2:pressure || squint?1:0;
    const scale=w*.178;
    const lean=reduced?0:Math.sin(4.2*t)*.012;
    g.save();
    g.translate(x,y+w*.009);
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    const roof=scale*.41, deep=scale*.39*open;
    g.fillStyle='#0c1728';
    g.beginPath();g.ellipse(0,-deep,roof,deep,0,0,tau);g.fill();
    const ledge=scale*(.66+.21*open);
    g.beginPath();
    g.rect(-scale*.58,-scale*1.07,1.16*scale,scale*1.09);g.clip();
    g.translate(0,(1-open)*scale*.98);
    g.rotate(lean);
    const height=scale*(cel<2?.95:.99);
    // Projected archival feed on the uncrewed relay.
    g.globalAlpha*=.85;
    g.drawImage(sheet,...hatchCels[cel],-scale*.5,-height,scale,height);
    g.fillStyle='#5ae4ff6a';
    for(let k=0;k<height;k+=3) g.fillRect(-scale*.5,-height+k,scale,1);
    g.fillStyle='#11384e';g.fillRect(-scale*.52,-5,scale*1.04,12);
    g.fillStyle='#b3fcff';g.font='bold 9px sans-serif';g.textAlign='center';g.fillText('REPLAY',0,4);
    g.restore();
    if (open<1) {
      g.save();g.globalAlpha*=Math.sin(Math.PI*open);
      ray(g,x-ledge*.5,y+w*.009,x+ledge*.5,y+w*.009,3,'#866543');
      ray(g,x-ledge*.5,y+w*.006,x+ledge*.5,y+w*.006,1.4,'#ffefcb');
      g.restore();
    }
  }
  function commandWreck(g,s,b,t) {
    // Let the live finish cool on the wreck. Preserve existing holes until
    // the corresponding engine ruptures, including the twin inboard mounts.
    const lit=b.lastRage?deployment({...b,dead:false,rage:b.lastRage},s.reduced)*(1-smooth(t/.74)):0;
    const image=Stages.hull('usa_af1'),wear=Stages.hull('usa_wear');
    const ship=image && ragePlating(b,image,lit);
    const {chain,burst,end}=D.COMMAND_FINISH;
    const w=b.width,k=w/420,side=b.roll||1,reduced=s.reduced;
    const roll=smooth((t-.18)/burst),after=t-burst,drift=sat(after/(end-burst));
    const x=b.x+side*w*(.058*roll+.022*drift),y=b.y+w*(.14*roll+.075*drift);
    const [l,r,pair]=b.parts, [u,v]=pair.ports;
    const order=side>0?[r,v,l,u]:[l,u,r,v];
    const sites=order.map(o=>[o.x-b.x,o.y-b.y]);
    sites.push([side*w*.126,-w*.018],[-side*w*.116,w*.072]);
    const pulse=commandPulse(t);
    g.save();g.imageSmoothingEnabled=true;
    g.translate(x,y);g.rotate(side*(.112*roll+.14*drift));
    g.scale(1-.091*roll,1-.032*roll);
    const tear=smooth((t-2.65)/1.77);
    // The two wing roots give way at slightly different times.
    const moveWing=d=>{
      const f=tear*(d===side?1:.77)+drift;
      g.translate(w*d*(.1*f*f),w*(.076*f+.4*drift*drift));
      g.rotate(d*(.12*f+.84*drift));
    };
    if (ship && drift<.8) {
      g.save();g.globalAlpha=1-smooth((drift-.14)/.64);
      for (const d of [-1,1,0]) {
        g.save();
        if(d) moveWing(d);
        else {
          g.translate(-side*w*.14*drift,w*.63*drift*drift);
          g.rotate(-side*drift*.91);
        }
        g.beginPath();
        if (d) {
          g.moveTo(d*w*.097,-w*.182);g.lineTo(d*w*.51,-w*.182);
          g.lineTo(d*w*.51,w*.32);g.lineTo(d*w*.097,w*.32);
        } else {
          g.rect(-w*.098,-w*.51,w*.196,w*1.02);
          g.rect(-w*.36,-w*.51,w*.72,w*.328);
        }
        g.clip();g.drawImage(ship,-w/2,-w/2,w,w);
        if (!d && t<burst) {
          hatch(g,0,0,w,1-smooth((t-.26)/.62),b.elapsed+t,reduced,b);
          const sheet=Stages.hull('usa_mounts');
          if (sheet) fitting(g,sheet,'usa_af1',1,0,b.parts[3].y-b.y,w*.104);
        }
        if (!d && t<burst && wear) {
          // Keep the scars already visible on the hull through the hit stop.
          for(const [i,[a,c,r]] of seams.usa_af1.entries()) {
            if (i<b.wear) {
              g.save();g.translate(w*a,w*c);breach(g,wear,i,r*.85,side*.17);g.restore();
            }
          }
        }
        g.restore();
      }
      g.restore();
    }
    for (const [i,[px,py]] of sites.entries()) {
      const age=t-chain[i],d=Math.sign(px);
      if (age<0 && i<4 && wear) {
        const part=i%2?pair:order[i];
        if (!part.dead) {
          const sheet=Stages.hull('usa_mounts');
          g.save();moveWing(d);
          if (sheet) fitting(g,sheet,'usa_af1',0,px,py,w*.084);
          g.restore();
        } else {
          g.save();moveWing(d);g.translate(px,py);
          breach(g,wear,part.index*2+(d>0?1:0),Math.min(13,part.r*.8),d*.24);
          g.restore();
        }
      }
      if (age<0 || drift>.48) continue;
      g.save();moveWing(d);g.translate(px,py);
      const size=k*(i<4?51+i*5:89),fade=1-smooth(drift/.48);
      if (wear) {
        g.globalAlpha=fade;
        breach(g,wear,i,size*.34,d*.35);
        vent(g,wear,b,i,size*.62,t*.58,reduced,(.62+.4*smooth(age))*fade,.7*fade,d);
      }
      blast(g,age*.68,size,false,reduced);
      g.restore();
    }
    g.translate(0,w*.073);
    const charge=smooth((t-2.11)/1.37);
    if (after<0 && charge>0) {
      heat(g,0,0,w*.59,charge*.74);
      if (!reduced) {
        for(let i=0;i<19;i++) {
          const a=i*2.4+t*.08,reach=w*charge*(.07+.38*seed(i)*charge);
          ray(g,0,0,Math.cos(a)*reach,Math.sin(a)*reach,charge*(.7+2*seed(i+9)),'#ffef9daf');
        }
        ray(g,-w*.48*charge,0,w*.48*charge,0,2*charge,'#fff9cc');
      }
      circle(g,0,0,24*k*charge*charge,'#fffde1');
    }
    if (after>=0) {
      const expand=1-(1-drift)**3;
      heat(g,0,0,w*1.18,1-drift);
      // Cool plumes trail the outward ring and peel up around the edges.
      if (wear) for(let i=0;i<(reduced?4:14);i++) {
        const a=i*2.4,len=w*(.19+.34*seed(i))*expand;
        const [sx,sy,sw,sh]=plumes[i%3];
        const r=w*(.16+.23*seed(i+27))*expand;
        g.save();g.translate(Math.cos(a)*len,Math.sin(a)*len-w*.24*drift);
        g.globalAlpha=.83*Math.sin(Math.PI*drift);g.rotate(a+drift);
        g.drawImage(wear,sx,sy,sw,sh,-r,-r,2*r,2*r);g.restore();
      }
      for (let j=0;j<(reduced?2:6);j++) {
        const a=j*2.4,d=w*(.13+.21*seed(j));
        g.save();g.translate(d*Math.cos(a),d*Math.sin(a));
        blast(g,(after-.09-j*.105)*.64,w*(.17+.083*seed(j+4)),false,true);
        g.restore();
      }
      // Slow down the original 16 painted fireball frames. Cross-fade
      // adjacent exposures so the shock front moves even at 60 Hz.
      const atlas=Stages.hull('blast'),frame=drift*16;
      if (atlas) {
        const cell=atlas.width/4,R=w*(.25+.52*expand);
        for (let j=0;j<2;j++) {
          const i=Math.floor(frame)+j;
          if(i>=16) continue;
          g.save();g.globalAlpha=(1-smooth((drift-.63)/.37))*(j?frame%1:1);
          g.drawImage(atlas,i%4*cell+2,Math.floor(i/4)*cell+2,cell-4,cell-4,-R,-R-w*.079*drift,R*2,R*2);
          g.restore();
        }
      } else blast(g,after*.39,w*.61,false,reduced);
      if (!reduced) {
        g.save();g.globalAlpha=1-smooth(drift);
        for (let j=0;j<86;j++) {
          const a=j*2.4,len=w*(.33+seed(j)*.87),f=expand*len;
          const dx=Math.cos(a),dy=Math.sin(a),gravity=drift*drift*w*.86;
          const length=1+(1-drift)*w*(.011+.05*seed(j+29));
          ray(g,dx*f,dy*f+gravity,dx*(f+length),dy*(f+length)+gravity,1+3*seed(4+j),j%4?'#ffd875':'#432e3c');
        }
        g.restore();
      }
      for (const lag of [0,.18]) {
        const v=sat((after-lag)/1.1);
        if (!v || v>=1) continue;
        g.save();g.globalAlpha=(1-v)**2;g.scale(1,lag?.72:1);
        circle(g,0,0,w*(.12+1.19*(1-(1-v)**2)),'#fff8ce',8*(1-v)+1);
        g.restore();
      }
    }
    g.restore();
    if (!reduced && pulse>.002) {
      g.save();g.globalAlpha=pulse*.48;g.fillStyle='#fff3bd';
      g.fillRect(0,0,D.WIDTH,D.HEIGHT);g.restore();
    }
  }
  function explode(g,s) {
    const {boss:b,age:t}=s.wreck;
    if (b.def.id==='usa_af1') return commandWreck(g,s,b,t);
    const water=b.def.medium==='sea';
    const u=sat((t-.1)/2.14);
    // Hold the broken hull in the blast, then accelerate the pieces away.
    remains(g,b,b.def.country==='USA'?u*(.46+.54*u):u,s.reduced);
    g.save();
    g.translate(b.x,b.y);
    const [left,right,motor,core]=b.parts,second=motor.ports[1] || motor;
    const anchors=water?[left,right,motor,second,core,{x:b.x,y:b.y},core]:
      b.def.medium==='air'?[motor,second,right,left,core,motor,{x:b.x,y:b.y+48}]:
        [core,left,right,motor,second,core,core];
    if (b.def.index%2) [anchors[0],anchors[1]]=[anchors[1],anchors[0]];
    hits.forEach((at,i)=>{
      const o=anchors[i];
      g.save();g.translate(o.x-b.x,o.y-b.y);
      blast(g,t-at,i===6?(s.encounter===3?158:122):43+i*4,water,s.reduced);
      g.restore();
    });
    g.restore();
    pressure(g,b,t,s.reduced);
    if (!s.reduced) {
      g.fillStyle='rgba(255,233,177,'+(.32*pulse(t))+')';
      g.fillRect(0,0,D.WIDTH,D.HEIGHT);
    }
  }
  // The projection leads the fuselage. The shadow and real blades stay
  // phase-locked, including after a pause or a change of playback speed.
  function rotorShade(g,x,y,w,t,opacity,tilt) {
    g.save();g.translate(x,y);g.scale(1,1-.19*tilt);
    g.rotate(t*13);g.globalAlpha*=opacity;
    const span=w*.91;
    for (let blade=0;blade<4;blade++) {
      g.rotate(tau/4);
      for (let j=3;j>0;j--) {
        g.beginPath();g.arc(0,0,span*.79,-.19*j,-.19*j+.19);
        g.lineWidth=span*.4;g.strokeStyle=['','#07041826','#07041819','#0704180b'][j];g.stroke();
      }
      g.beginPath();g.moveTo(0,-4);g.lineTo(span*.24,-8);
      g.lineTo(span,-9);g.lineTo(span,2);g.lineTo(span*.28,6);g.lineTo(0,4);
      g.closePath();g.fillStyle='#090516';g.fill();
    }
    circle(g,0,0,w*.096,'#090516');g.restore();
  }

  // Painted in two layers at twice the display resolution. Both share the
  // rotor contact at (0,0), so the snapped ends stay aligned through flex.
  const runwayParts=new Map();
  function mastPart(side,top) {
    const key=side*(top?2:1);
    if (runwayParts.has(key)) return runwayParts.get(key);
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=top?180:200;
    const g=canvas.getContext('2d');
    g.scale(2,2);g.translate(40,top?84:6);
    const ink='#111626',light='#f5deaf',rust='#af4027';
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
    const beam=(x,y,X,Y,w,c)=>{
      ray(g,x,y,X,Y,w+2,ink);ray(g,x,y,X,Y,w,c);
      ray(g,x-.7,y,X-.7,Y,.75,light);
    };
    const rail=(x,y,w)=>{
      for(let i=0;i<=6;i++) ray(g,x+w*i/6,y,x+w*i/6,y-7,1.5,ink);
      ray(g,x,y-7,x+w,y-7,2,ink);ray(g,x,y-8,x+w,y-8,1,light);
      rect(x-1,y,w+2,7,ink);rect(x,y,w,3,'#8a8278');rect(x,y,w,1,light);
      for(let i=3;i<w-3;i+=7) ray(g,x+i,y+2,x+i-2,y+5,3,'#e7a238');
    };
    if (!top) {
      // Cast foundation, inset service panels and a red-white lattice truss.
      for(const [y,w,c] of [[73,65,ink],[69,61,'#514856'],[66,58,'#958170'],[65,53,light],[60,45,'#2b2933']])
        rect(-w/2,y,w,9,c);
      for(let i=-2;i<=2;i++) rect(i*11-3,73,7,2,'#292431');
      for(const d of [-1,1]) {
        beam(8*d,0,19*d,65,4,'#625e60');
        beam(8*d,0,11*d,65,2,'#968670');
        for(let j=0;j<4;j++) {
          const y=j*15, w=8+j*2.4;
          beam(d*w,y,-d*(w+2),y+15,2,j%2?rust:'#aba499');
          beam(d*w,y,d*(w+2),y+15,3,j%2?'#e1c8a1':rust);
          circle(g,d*w,y+1,1.7,ink);circle(g,d*w,y+.5,.8,light);
        }
      }
      for(let i=0;i<15;i++) ray(g,-3,i*4,3,i*4,1.5,'#d9c8a5');
      for(const d of [-1,1]) beam(d*3,0,d*3,60,1,'#453837');
      rail(-17,27,34);
      const x=side===1?7:-23;
      rect(x,43,17,23,ink);rect(x+2,44,12,19,'#827b71');rect(x+2,44,12,2,light);
      for(let j=0;j<4;j++) rect(x+4,48+j*2,8,1,'#282a36');
      rect(x+4,59,4,2,'#f5a028');
    } else {
      for(const d of [-1,1]) {
        beam(d*8,2,d*10,-28,4,'#a24327');
        beam(d*8,1,-d*9,-14,2,'#c4b4a4');
        beam(d*9,-14,-d*10,-27,2,'#937955');
        beam(d*8,-7,d*23,-29,2,'#817e78');
        beam(d*8,-1,d*9,-11,3,'#d0bb98');
      }
      beam(0,-32,0,-75,2,'#817d79');
      rail(-26,-33,52);
      if (side>0) {
        rect(-27,-62,54,29,ink);
        for(let j=0;j<2;j++) for(let i=0;i<4;i++){
          const x=i*13-25,y=j*13-60;
          rect(x,y,11,11,'#757683');rect(x,y,11,1,light);
          circle(g,x+5.5,y+6,5,ink);circle(g,x+5.5,y+6,3.5,'#454151');
          rect(x+3,y+5,5,1,'#8c7871');
        }
        for(const d of [-1,1]) beam(22*d,-62,12*d,-35,1.3,'#957763');
        rect(-28,-64,56,3,'#232331');rect(-27,-64,54,1,light);
      } else {
        beam(-10,-34,7,-55,5,'#636779');
        g.save();g.translate(0,-52);g.rotate(-.48);
        const enamel=g.createLinearGradient(0,-11,0,15);
        for(const [p,c] of [[0,'#fff5cc'],[.34,'#bebdb1'],[.68,'#70788c'],[1,'#24293e']])
          enamel.addColorStop(p,c);
        g.beginPath();g.ellipse(0,0,24,16,0,0,tau);g.fillStyle=enamel;g.fill();
        g.lineWidth=2.8;g.strokeStyle=ink;g.stroke();
        for(let i=0;i<12;i++) ray(g,0,2,23*Math.cos(i*tau/12),15*Math.sin(i*tau/12),1,'#585465');
        for(const r of [11,18,23]) {
          g.beginPath();g.ellipse(0,0,r,r*.66,0,0,tau);g.strokeStyle='#f2e1bf';g.lineWidth=.9;g.stroke();
        }
        circle(g,0,0,4,ink);
        for(const x of [-19,0,19]) ray(g,x,3,7,-10,1.5,ink);
        circle(g,7,-10,4,ink);circle(g,7,-11,3,rust);circle(g,6,-12,1,light);
        g.restore();
      }
    }
    runwayParts.set(key,canvas);
    return canvas;
  }
  // Four cells, each 192×384. Register the truss (not the asymmetric
  // antenna outline) on the shear point. Both halves share a texel there.
  const structures={
    relay:  {cell:0,axis:91,width:80},
    radome: {cell:1,axis:94,width:82},
    lookout:{cell:2,axis:96,width:85},
    weather:{cell:3,axis:105,width:83}
  };
  function towerLayer(g,tower,top,sheet) {
    const prop=structures[tower.kind];
    if (!prop || !sheet) {
      g.drawImage(mastPart(tower.side,top),-40,top?-84:-6,80,top?90:100);
      return;
    }
    const {cell,axis,width}=prop;
    const z=width/192, cut=207;
    const y=top?0:cut, h=top?cut+1:384-cut;
    g.drawImage(sheet,cell*192,y,192,h,-axis*z,(y-cut)*z,width,h*z);
  }
  function runwayDamage(g,s,field=s.arrival) {
    const {towers}=field;
    if (!towers) return;
    const settled=field.scroll!=null;
    const clock=settled?field.duration:s.clock;
    const drift=settled?s.scroll-field.scroll:0;
    if (drift>D.HEIGHT) return;
    const sheet=structures[towers[0].kind] && Stages.hull('usa_towers');
    for (const tower of towers) {
      const {side,x,head,at,kind}=tower;
      const snow=kind==='weather' || kind==='lookout', dome=kind==='radome';
      const t=clock-at, wind=smooth((t+.43)/.43);
      // Short flex at the footing, shear at the crossbar, then a free fall.
      const flex=side*(wind*.023+Math.sin(25*t)*wind*.012+
        (t>0?.1*Math.exp(-4*t)*Math.sin(19*t):0));
      // Follow the ground scroll. At t=0 the blade and cut line coincide.
      g.save();g.translate(x,head+drift+t*s.map.speed*.45);
      const opacity=smooth(clock/.28)*(1-.36*smooth((clock-2.85)/.34));
      g.globalAlpha=opacity;
      g.save();g.translate(5,73);g.scale(1,.28);
      circle(g,0,0,36,snow?'#0f25435e':'#260f1b66');g.restore();
      g.translate(0,68);g.rotate(flex);g.translate(0,-68);
      towerLayer(g,tower,false,sheet);
      // A cut cable whips back against the stationary half.
      const snap=sat(t/.37),whip=side*Math.sin(snap*Math.PI)*24;
      g.beginPath();g.moveTo(9*side,37);
      g.quadraticCurveTo(24*side+whip,20,8*side+whip,22*snap);
      g.strokeStyle='#171522';g.lineWidth=2.3;g.stroke();
      if(t>0) for(const d of [-1,1]) {
        ray(g,d*8,3,d*11,-6,3,'#432e30');
        ray(g,d*8,3,d*11,-6,1.6,t<.32?'#ffbb3e':'#bb794e');
      }
      g.save();
      const u=sat((t-.042)/.58), bounce=sat((t-.622)/.24);
      const shift=-side*(18*u+3*bounce), landing=78*u*u-19*u-9*Math.sin(bounce*Math.PI);
      g.translate(shift,landing);
      g.rotate(-side*(.13*sat(t/.042)+1.42*u+.31*u*u+.14*Math.sin(bounce*Math.PI)));
      if (t>0) {
        g.save();
        g.globalAlpha*=1-smooth(t/.14);
        ray(g,-7,0,6,23,2,'#fff5a3');
        g.restore();
      }
      towerLayer(g,tower,true,sheet);
      if (kind==='lights') {
        for(let j=0;j<2;j++) for(let i=0;i<4;i++) {
          if (t>.025+(.022*i+.043*j)) continue;
          const x=i*13-19.5,y=j*13-54;
          circle(g,x,y,7,'#ffbe3659');circle(g,x,y,4,'#ffa626');
          circle(g,x,y,3,'#fff7bb');ray(g,x-2,y-1,x+2,y-1,1.4,'#ffffff');
        }
      }
      if (t<.06 && !structures[kind]) {
        circle(g,0,-75,6,'#f3231e88');circle(g,0,-75,3,s.clock%.5>.2?'#fff49a':'#ff4138');
      }
      // The relay beacon goes dark on contact. Snow shaken off the roof
      // falls behind the detached section, independent of its rotation.
      if (kind==='relay' && t<0) circle(g,5,-81,3.4,'#ff594cc9');
      g.restore();
      if (snow && !s.reduced && t>-.35 && t<.84) {
        for (let i=0;i<27;i++) {
          const a=t+.35-seed(i+19)*.54;
          if (a<0 || a>1) continue;
          g.globalAlpha=opacity*(1-a);
          circle(g,(seed(i)-.5)*52-side*a*54,-44+a*a*162,1+seed(i+32)*3.2,'#effaff');
        }
        g.globalAlpha=opacity;
      }
      if (t>=0 && t<1.08) {
        g.save();
        // The advancing blade throws a tangential fan of hot metal.
        if (t<.34) {
          const f=t/.34;
          g.save();g.globalAlpha*=(1-f)**2;
          if(t<.09) circle(g,0,0,13*(1-f),'#fff6b4');
          for(let i=0;i<(s.reduced?5:23);i++) {
            const a=(side>0?1.05:-1.75)+1.7*(seed(i)-.5);
            const d=(27+seed(i+44)*103)*f, dx=Math.cos(a),dy=Math.sin(a);
            ray(g,dx*d,dy*d+31*f*f,dx*(d+15),dy*(d+15)+31*f*f,2,'#ffb039');
            ray(g,dx*d,dy*d+31*f*f,dx*(d+9),dy*(d+9)+31*f*f,1,'#fffad8');
          }
          g.restore();
        }
        if (t>.61) {
          const a=sat((t-.61)/.47);
          for(let i=0;i<11;i++) {
            const px=-side*43+(seed(i+2)-.5)*(28+110*a),py=70-seed(i)*42*a;
            const r=9+a*28, dust=g.createRadialGradient(px,py,0,px,py,r);
            dust.addColorStop(0,snow?'#e3f6ff':dome || kind==='relay'?'#ffb76e':'#f8cf92');
            dust.addColorStop(1,snow?'#add5ff00':'#bf794700');
            g.globalAlpha=opacity*.79*(1-a);circle(g,px,py,r,dust);
          }
        }
        g.globalAlpha=opacity;
        const count=s.reduced?6:29;
        for (let i=0;i<count;i++) {
          const age=t/(.5+seed(i)*.56);
          if (age>1) continue;
          const vx=side*(seed(i+26)*2-1.44)*117, vy=52+seed(i+9)*125;
          const px=vx*age,py=age*(259*age-vy);
          g.save();g.translate(px,py);g.rotate(age*i);
          g.globalAlpha*=1-age*age;
          if(i%4===1) circle(g,0,0,6+age*17,snow?'#cfe5ff7a':'#59424588');
          else if (dome || snow) {
            const r=3+seed(i+12)*(dome?8:5);
            g.beginPath();g.moveTo(-r,0);g.lineTo(r*.72,-r*.84);g.lineTo(r,r*.56);g.closePath();
            g.fillStyle=dome?(i%3?'#fff4d9':'#936843'):kind==='lookout' && i%3===0?'#ffc747':'#d4f6ff';
            g.fill();g.strokeStyle=snow?'#7195c9':'#553b38';g.lineWidth=1;g.stroke();
          } else {
            g.fillStyle=i%2?'#262539':'#ffa431';g.fillRect(-4,-3,9,5);
            g.fillStyle=age<.42?'#fff9ac':'#928073';g.fillRect(-4,-3,9,1.5);
          }
          g.restore();
        }
        g.restore();
      }
      g.restore();
    }
  }
  function longbow(g,s,shadow,ship,w,h,y) {
    const t=s.clock, W=D.WIDTH, x=W/2, reduced=s.reduced;
    const sweep=smooth(t/1.14),settle=smooth((t-1.65)/1.35),bank=reduced?0:1-settle;
    const {scale,angle,approach,x:cx,y:cy}=window.IronGame.Campaign.longbowPose(t,w,h,y);
    const snow=s.chart==='usa_zone10', desert=s.chart==='usa_zone00';
    runwayDamage(g,s);
    const sx=x+7+W*.21*bank*(1-sweep)-bank*27*sweep;
    const sy=y+18+(reduced?0:105*(1-settle))-(y+245)*(1-sweep);
    const size=1+.24*bank;
    if (ship) {
      const dark=smooth(t/.42);
      if (!reduced) {
        // Use reflected snow or sand to separate the projected blades from the map.
        const pool=g.createRadialGradient(sx,sy,9,sx,sy,w*1.42);
        pool.addColorStop(0,snow?'#deefff82':'#ffc2717a');
        pool.addColorStop(.64,snow?'#99c6ff4d':'#ffa94c47');
        pool.addColorStop(1,snow?'#87b4fa00':'#d5743300');
        g.save();g.globalAlpha=bank*dark;circle(g,sx,sy,w*1.42,pool);g.restore();
      }
      g.save();g.translate(sx,sy);g.rotate(angle);
      shadow(ship,0,0,w*size,h*size,(.50+.21*bank)*smooth((t-.20)/.62));
      g.restore();
      rotorShade(g,sx+Math.sin(bank)*h*.151*size,sy-Math.cos(bank)*h*.151*size,w*size,s.time+angle/13,dark*(.22+.64*(1-settle)),bank);
      if (!reduced) {
        g.save();g.translate(sx,sy);
        const strength=smooth((t-.45)/.98)*(1-settle);
        for (let i=0;i<43;i++) {
          const p=(seed(i)+t*.82)%1,a=i*2.4+.52*p;
          const r=w*(.32+1.14*p),px=Math.cos(a)*r,py=Math.sin(a)*r*.69;
          g.globalAlpha=Math.sin(p*Math.PI)*.51*strength;
          const cloud=g.createRadialGradient(px,py,0,px,py,22+48*p);
          cloud.addColorStop(0,snow?(i%2?'#bad9ff':'#ffffff'):desert?(i%2?'#e67939':'#ffbd74'):(i%2?'#e0a462':'#ffe2a7'));
          cloud.addColorStop(1,snow?'#a6cfff00':'#e7ba8500');
          circle(g,px,py,22+48*p,cloud);
          ray(g,px,py,px+Math.cos(a)*13,py+Math.sin(a)*9,2,snow?'#ffffff':'#fff1b3');
        }
        g.restore();
      }
      if (approach>0) {
        g.save();g.translate(cx,cy);g.rotate(angle);
        g.scale(scale,scale);
        g.globalAlpha=smooth((t-.88)/1.20);
        apache(g,{x:0,y:0,width:w,height:h,age:approach*1.15,snow},ship,s.time,reduced);
        installed(g,'usa_apache',0,0,w);
        g.restore();
      }
    }
    Entrance.nameplate(g,s,W,Math.max(D.HEIGHT*.59,y+h/2+96),smooth((t-1.12)/.30));
  }

  // Render the final pose at exactly the same location as the first live frame.
  // The pylons and sonobuoys are scenery below the combat layer. They
  // never intercept shots, hide the threat overlay or drop a third item.
  function course(g,s) {
    const sheet=Stages.hull('usa_course'),c=s.course;
    if (!c?.active || !sheet || s.phase!=='wave') return;
    const W=D.WIDTH,H=D.HEIGHT, t=s.clock;
    const frost=s.weather==='Snow'||s.chart==='usa_zone10';
    const tone='#73ffcf';
    for (const k of c.nodes) {
      const {x,y,r,age}=k;
      if (age<0 || y>H+58) continue;
      const elapsed=t-k.atResult;
      const found=k.result==='found';
      const fade=k.result?1-smooth(elapsed/(found?.65:.34)):1;
      if (fade<=0) continue;
      g.save();g.globalAlpha=fade;g.translate(x,y);
      if (c.sea) {
        const bob=s.reduced?0:Math.sin(4.7*age);
        const ping=smooth((age-.95)/1.16),listen=age>=2.11 && age<3.66;
        g.lineWidth=1.32;
        for (let i=0;i<3;i++) {
          const u=(age*.69+i/3)%1;
          g.strokeStyle='rgba(141,250,249,'+(.49*(1-u))+')';
          g.beginPath();g.ellipse(0,12,16+u*45,7+u*27,0,0,tau);g.stroke();
        }
        if (ping>0 && !found) {
          g.save();g.globalAlpha*=ping;
          const grad=g.createLinearGradient(0,-y,0,H-y);
          grad.addColorStop(0,'#26ffce00');grad.addColorStop(.11,'#36ffce0b');
          grad.addColorStop(.5,listen?'#5affef33':'#4ef7ff17');grad.addColorStop(1,'#35ffc616');
          g.fillStyle=grad;g.fillRect(-r,-y,2*r,H);
          g.setLineDash([6,10]);g.lineDashOffset=s.reduced?0:-t*60;
          for (const sign of [-1,1]) ray(g,sign*r,32,sign*r,H,1.3,listen?'#91ffccaa':'#89cff37a');
          g.restore();
        }
        const j=k.index?224:0;
        g.save();g.translate(0,bob*2);g.rotate(.064*bob);
        g.drawImage(sheet,j+12,224,200,219,-22,-29,44,48);
        g.restore();
        const rot=-Math.PI/2;
        g.beginPath();g.arc(0,-3,29,0,tau);
        g.lineWidth=4;g.strokeStyle='#001426c7';g.stroke();
        g.lineWidth=2.4;g.strokeStyle=listen||found?tone:'#88e0ff9a';
        g.beginPath();g.arc(0,-3,29,rot,rot+tau*(listen||found?k.lock:ping));g.stroke();
        if (listen || found) lens(g,0,-14+bob,15+7*k.lock,.96,true);
      } else {
        g.save();g.globalAlpha*=.7;
        const lit=g.createLinearGradient(-r,0,r,0);
        lit.addColorStop(0,'#47ffd9a8');lit.addColorStop(.5,'#71ffbe25');lit.addColorStop(1,'#47ffd9a8');
        g.fillStyle=lit;g.fillRect(-r,-4,2*r,8);
        g.lineWidth=2;g.setLineDash([9,7]);g.lineDashOffset=s.reduced?0:-t*26;
        ray(g,-r,0,r,0,1.8,tone);g.restore();
        for (const sign of [-1,1]) {
          g.save();g.translate(sign*(r+10),0);g.scale(-sign,1);
          g.fillStyle='#020f20a8';g.beginPath();g.ellipse(1,16,14,7,0,0,tau);g.fill();
          g.drawImage(sheet,frost?268:51,2,122,214,-13,-24,26,45);
          const intensity=s.reduced?.64:.6+.22*Math.sin(9*t);
          lens(g,0,-18,13,intensity,true);
          if (found) sequence(g,3,elapsed/.56,0,0,63,0,.7);
          g.restore();
        }
      }
      g.restore();
    }
  }
  // Interpolate four painted frames around a fixed waterline, nose or bore.
  function sequence(g,row,t,x,y,size,angle=0,alpha=1) {
    const sheet=Stages.hull('usa_motion');
    if (!sheet || t<0 || t>=1 || alpha<=0) return;
    const u=t*3, cell=Math.floor(u), fraction=u-cell;
    g.save();g.translate(x,y);g.rotate(angle);
    const base=g.globalAlpha*alpha*smooth(t/.075)*(1-smooth((t-.71)/.29));
    const top=-size*[.383,.828,.78,.49][row];
    for (let i=0;i<2;i++) {
      g.globalAlpha=base*(i?fraction:1-fraction);
      g.drawImage(sheet,160*(cell+i)+2,160*row+2,156,156,-size*.5,top,size,size);
    }
    g.restore();
  }
  function lens(g,x,y,r,bright,cool=false) {
    if (bright<=0) return;
    g.save();g.translate(x,y);g.globalAlpha*=bright;
    g.globalCompositeOperation='screen';
    const radial=g.createRadialGradient(0,0,0,0,0,r);
    radial.addColorStop(0,'#fffdf3');radial.addColorStop(.13,cool?'#abfaff':'#fff487');
    radial.addColorStop(.39,cool?'#28d4fb99':'#ff982caa');
    radial.addColorStop(1,cool?'#1668cd00':'#ff630700');
    g.fillStyle=radial;g.fillRect(-r,-r,2*r,2*r);
    g.scale(1.88,.077);g.fillRect(-r,-r,2*r,2*r);g.restore();
  }
  function intake(g,w,h,t,v,reduced) {
    // The J58 plumes continue just behind each engine, not the rudders.
    for (const dir of [-1,1]) {
      const x=w*.222*dir, y=-h*.414;
      const len=w*(.23+.37*v)*(reduced?1:.97+.03*Math.sin(47*t+dir));
      g.save();g.translate(x,y);g.scale(w*.041,len);
      const grad=g.createLinearGradient(0,0,0,-1);
      grad.addColorStop(0,'#fff6d1');grad.addColorStop(.21,'#ff933fb6');
      grad.addColorStop(.48,'#927bfe83');grad.addColorStop(1,'#364af900');
      g.fillStyle=grad;g.beginPath();g.moveTo(-1,0);g.quadraticCurveTo(-.6,-.77,0,-1);
      g.quadraticCurveTo(.6,-.77,1,0);g.fill();
      if (!reduced) {
        g.fillStyle='#fff6b881';
        for(let j=0;j<5;j++) {
          const y=-(j+(t*6)%1)*.13;
          g.beginPath();g.moveTo(0,y);g.lineTo(-.48,y-.048);g.lineTo(0,y-.14);
          g.lineTo(.48,y-.048);g.closePath();g.fill();
        }
      }
      g.restore();lens(g,x,y,16+v*12,.97);
    }
  }
  function raidEntry(g,s,ship,w,h,end,shadow) {
    const t=s.clock,W=D.WIDTH,H=D.HEIGHT,x=W*.5;
    const recon=s.waveSeed==='usa_blackbird', quiet=s.reduced;
    Stages.draw(g,s);
    if (!ship) return;
    if (recon && !quiet) {
      const pass=smooth((t-.07)/.98), speed=1.46-.28*pass;
      const y=pass*(H+h*speed*1.3)-h*speed*.62;
      if (pass>0 && pass<1) {
        g.save();g.translate(x+(pass-.5)*.24*W,y);g.rotate(-.10);g.scale(speed,speed);
        shadow(ship,13,29,w,h,.54);
        intake(g,w,h,t,1,false);g.drawImage(ship,-w/2,-h/2,w,h);
        g.restore();
      }
      sequence(g,2,(t-.47)/1.11,x,H*.63,W*1.23,-.10,.64);
    } else if (!recon) {
      const d=smooth(t/.84)*(1-smooth((t-2.05)/1.75));
      // The local districts below are already losing power. Leave the
      // river and moonlit shore visible throughout the Nighthawk's turn.
      g.save();g.fillStyle='#050721';g.globalAlpha=.22*d;g.fillRect(0,0,W,H);
      // Slivers of reflected moonlight trace a single pass over the facets.
      g.restore();
    }
    const u=smooth(recon?(t-(quiet?.23:.86))/(quiet?2.74:2.31):(t-.08)/3.25);
    const scale=recon?.42+.58*u:.81+.19*u;
    const x0=x+(recon?-.18:.33)*W*(1-u);
    const y=recon?end*u-h*.29*(1-u):end-(1-u)*h*.5;
    const a=(recon?-.21:.37)*(1-u);
    g.save();g.translate(x0,y);g.rotate(a);g.scale(scale,scale);
    g.globalAlpha=recon?smooth(u/.18):smooth(t/.84)*(.1+.90*smooth((t-1.27)/1.61));
    shadow(ship,8,15,w,h,.39);
    if (recon) intake(g,w,h,t,1-u,quiet);
    g.drawImage(ship,-w/2,-h/2,w,h);
    if (!recon && !quiet) {
      const z=(t-.25)/2.03;
      g.globalAlpha=smooth(z/.35)*(1-smooth((z-.74)/.27));
      g.save();g.translate(w*(z*1.6-.8),0);g.rotate(.35);
      g.beginPath();g.rect(-w*.09,-h,w*.18,h*2);g.clip();
      g.rotate(-.35);g.translate(-w*(z*1.6-.8),0);
      g.globalCompositeOperation='screen';g.drawImage(ship,-w/2,-h/2,w,h);
      g.restore();
    }
    g.restore();
    Entrance.nameplate(g,s,W,Math.min(H*.68,Math.max(H*.57,end+h*.5+65)),smooth((t-1.17)/.33));
  }
  // Draw before weapons, never over a hostile bullet or a player hit flash.
  function interceptSky(g,s) {
    const b=s.boss||s.falling,r=b?.run;
    if (!r) return;
    const W=D.WIDTH,H=D.HEIGHT,t=r.age,alpha=smooth(t/.28)*(1-smooth((t-r.end+.45)/.45));
    g.save();g.globalAlpha=alpha*(s.falling?1-smooth(s.clock/.49):1);
    if (r.recon) {
      const n=r.photos, life=t-(r.last?.at??-1);
      if (n<r.frames.length) {
        const left=r.frames[n]-t,hold=left<=.45,mid=r.target.x;
        const span=hold?r.radius:r.target.width||r.radius;
        const light=hold?'#ffcc6f':'#85f4ff';
        const active=b.parts.slice(0,2).filter(p=>!p.dead);
        // With both optics lost, the centre backup lens feeds the channel.
        if (!active.length) active.push(b.parts[3]);
        for (const p of active) {
          const edge=p.index===0?-1:p.index===1?1:0;
          const near=edge===1?mid:mid-span,far=edge===-1?mid:mid+span;
          const grad=g.createLinearGradient(0,p.y,0,H);
          grad.addColorStop(0,light+'56');grad.addColorStop(1,light+'0a');
          g.fillStyle=grad;g.beginPath();g.moveTo(p.x,p.y);
          g.lineTo(far,H-10);g.lineTo(near,H-10);g.closePath();g.fill();
        }
        // This is a photographic strip, not a beam hazard. Its sides stay
        // parallel down the entire screen, matching the sampling condition.
        g.fillStyle=light+(hold?'28':'11');
        g.fillRect(mid-span,0,span*2,H);
        g.lineWidth=1.3;g.strokeStyle=light;g.setLineDash(hold?[]:[7,6]);
        for (const k of [-1,1]) {
          const x=mid+k*span;
          g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();
          g.fillStyle=light;
          const y=(H-10)*(1-sat(left/.45));
          g.fillRect(x-(k===1?12:0),y,12,3);
        }
        g.setLineDash([]);
        if (hold) {
          const v=smooth(1-left/.45);
          g.fillStyle='#fff5c7b8';g.fillRect(mid-span,(H-10)*v,span*2,2);
        }
      }
      if (r.last && life<.23 && !s.reduced) {
        g.fillStyle=r.last.captured?'#ffbb83':'#a3fcff';g.globalAlpha*=.48*(1-life/.23)**2;
        g.fillRect(r.last.x-r.radius,0,2*r.radius,H);
      }
    } else {
      const p=window.IronGame.Tactics.sight(s);
      const dim=g.createRadialGradient(p.x,p.y,8,p.x,p.y,H*.88);
      dim.addColorStop(0,'#0d224266');dim.addColorStop(.43,'#090f29ce');dim.addColorStop(1,'#03051af2');
      if (r.success) g.globalAlpha*=1-.48*smooth((t-r.success)/.34);
      g.fillStyle=dim;g.fillRect(0,0,W,H);
      const reach=p.y-b.y;
      if (reach>8 && !window.IronGame.Tactics.lost(s)) {
        const k=Math.min(46,b.width*.153);
        const beam=g.createLinearGradient(0,p.y,0,b.y-80);
        beam.addColorStop(0,'#f8c1600f');beam.addColorStop(.8,'#f5df8c41');beam.addColorStop(1,'#aacdff00');
        g.globalCompositeOperation='screen';g.fillStyle=beam;
        g.beginPath();g.moveTo(p.x-7,p.y);g.lineTo(p.x-k-5,b.y-80);
        g.lineTo(p.x+k+5,b.y-80);g.lineTo(p.x+7,p.y);g.fill();
        g.strokeStyle='#faf1a8a6';g.lineWidth=1.1;g.beginPath();
        g.ellipse(p.x,b.y,k,k*.42,0,0,tau);g.stroke();
        lens(g,p.x,b.y,61,.32);
      }
    }
    g.restore();
  }
  function nightVisibility(r,reduced) {
    if (!r || r.success) return 1;
    const u=r.age/r.end,fade=smooth(u/.115)*(1-smooth((u-.70)/.3));
    return 1-(reduced?.38:.66)*fade*(1-r.lock);
  }
  function interceptHull(g,s,b,ship,shadow,amount) {
    const {x,y,width:w,height:h,run:r}=b, recon=b.def.pattern==='recon';
    const t=b.elapsed, u=r?r.age/r.end:0;
    const intensity=r?Math.sin(Math.PI*u)**2:0;
    g.save();g.translate(x,y);g.rotate(b.bank);
    shadow(Stages.hull(b.def.id),8,12,w,h,.34);
    if (recon && !b.parts[2].dead) intake(g,w,h,t,intensity+amount*.61,s.reduced);
    if (!recon) g.globalAlpha*=nightVisibility(r,s.reduced);
    g.drawImage(ship,-w/2,-h/2,w,h);
    if (recon && r && !s.reduced) {
      sequence(g,2,(r.age-.29)/1.12,0,h*.03,w*1.24,0,.48);
    }
    g.restore();
    for (const p of b.parts) {
      if (p.dead) {
        for(const o of p.ports) brokenMount(g,b,p,o,s.time,s.reduced);
        continue;
      }
      if (recon && r && (p.index<2 || p.index===3 && b.parts[0].dead && b.parts[1].dead)) {
        const dt=r.frames[r.photos]-r.age;
        const power=(dt>0?.28+.66*(1-sat(dt/.66)):.04);
        lens(g,p.x,p.y,11+22*power,power,dt>.45);
      } else if (!recon && r) {
        let open=0;
        for (const z of s.hazards) if (z.night===r && z.source===p && !z.fired)
          open=Math.max(open,z.launched?1-smooth(z.travel*4):smooth(1-z.warn/.45));
        if (open>0) {
          g.save();g.translate(p.x,p.y);g.rotate(b.bank);
          // Dark aperture with two warm door edges on the painted facets.
          g.scale(1+open*4,1);g.fillStyle='#130e17';
          g.fillRect(-1.1,-9,2.2,18);g.fillStyle='#feb250';
          for (const sign of [-1,1]) g.fillRect(sign*1.1-.13,-8,.26,16);
          g.restore();lens(g,p.x,p.y,18,open);
        }
      }
    }
    if (r && !recon && (r.success || s.hazards.some(z=>z.night===r && !z.launched))) {
      const a=b.y+h*.35;
      g.save();g.translate(b.x,a);
      const bar=r.success?'#94ffee':'#ffe59b';
      g.fillStyle='#05172bdd';g.fillRect(-37,-5,74,10);
      g.fillStyle=bar;g.fillRect(-34,-2.5,68*r.lock,5);
      for (const k of [-1,1]) g.fillRect(k*37,-6,2,12);
      if (r.lock>0) lens(g,-34+68*r.lock,0,9,.84,true);
      g.restore();
    }
  }
  function approach(g,s,shadow) {
    const t=s.clock, W=D.WIDTH, H=D.HEIGHT, x=W/2;
    const boss=D.BOSSES[s.waveSeed], ship=Stages.hull(boss.id);
    const {width:w,height:h,entryY:y}=window.IronGame.Campaign.geometry(boss.pattern);
    if (boss.raid) return raidEntry(g,s,ship,w,h,y,shadow);
    if (boss.pattern==='longbow') {
      Stages.draw(g,s);
      longbow(g,s,shadow,ship,w,h,y);
      return;
    }
    const tank=boss.pattern==='cannon', sea=boss.pattern==='carrier';
    const impact=tank ? (1-smooth((t-2.52)/.65))*(.4+.6*Math.cos(t*8)**2)*4 :
      sea ? 7*Math.exp(-Math.abs(t-1.52)*3) : (t<2?0:(2.6+2.8*Math.cos(25*(t-2))**2)*smooth((t-2)/.05)*(1-smooth((t-2.52)/.62)));
    g.save();
    if (!s.reduced) {
      g.translate(impact*Math.cos(93*t),impact*Math.sin(119*t));
      g.translate(x,H/2); g.scale(1+2*impact/W,1+2*impact/H); g.translate(-x,-H/2);
    }
    Stages.draw(g,s);
    // Only the terrain shakes under the raid. Keep the pilot and the
    // cover marker in the same screen coordinates.
    if (!tank && !sea) { g.restore();g.save(); }
    if (ship && tank) {
      const u=smooth(t/3.03);
      const cy=-h*.56+(y+h*.56)*u+Math.sin(33*t)*(1-u)*2;
      shadow(ship,x+7,cy+18,w,h,.5);
      for (const dir of [-1,1]) {
        const xx=x+dir*w*.375;
        for (let j=0;j<18;j++) {
          g.fillStyle='#291729aa';
          g.fillRect(xx-12,cy-h*.4-j*11,24,7);
        }
        for (let i=0;i<(s.reduced?12:40);i++) {
          const a=(t*1.24+seed(i))%1;
          circle(g,xx+dir*seed(i+33)*a*55,cy+(seed(i+14)-.73)*h-a*30,
            4+19*a,'rgba(238,188,111,'+(.42*(1-a)*(1-u*.87))+')');
        }
      }
      g.drawImage(ship,x-w/2,cy-h/2,w,h);
      installed(g,boss.id,x,cy,w);
    } else if (ship && sea) {
      const rise=smooth((t-1.42)/2.14), swell=smooth(t/1.5);
      const cy=y+153*(1-rise);
      const depth=smooth((t-.08)/1.04);
      const shade=g.createRadialGradient(x,cy,0,x,cy,w*.72);
      shade.addColorStop(0,'#00142baf');shade.addColorStop(1,'#012c4800');
      g.fillStyle=shade;g.globalAlpha=depth*(1-rise);
      g.fillRect(0,0,W,H);g.globalAlpha=1;
      shadow(ship,x+7,cy+18,w*(.9+.16*swell-.06*rise),h,depth*(.78-.47*rise));
      for (let i=0;i<7;i++) {
        const a=(i/7+t*.47)%1;
        g.strokeStyle='rgba(167,232,255,'+swell*(1-a)*.67+')';
        g.lineWidth=2.8;
        g.beginPath(); g.ellipse(x,cy+22,w*(.32+a*.41),22+a*78,0,0,tau); g.stroke();
      }
      const surface=cy-h/2+h*smooth((t-1.27)/1.44);
      spray(g,t,surface-18,x,w,s.reduced,0);
      // The waterline uncovers the hull from the deck down.
      g.save();
      g.beginPath(); g.rect(0,0,W,surface); g.clip();
      g.drawImage(ship,x-w/2,cy-h/2,w,h);
      installed(g,boss.id,x,cy,w);
      g.restore();
      spray(g,t,surface-7,x,w,s.reduced,1);
    } else if (!sea && !tank) {
      if (t<4.45) bunker(g,s,ship,shadow);
      if (ship && t>=2.72) {
        const u=smooth((t-2.72)/2.78), cy=-h*.6+(y+h*.6)*u;
        const phase=sat((t-3.41)/1.18);
        shadow(ship,x+7,cy+44+95*(1-u),w,h,.39*u*phase);
        materialize(g,ship,x,cy,w,h,phase,s.reduced);
        g.save();g.globalAlpha*=smooth((phase-.51)/.49);
        installed(g,boss.id,x,cy,w);g.restore();
      }
    }
    g.restore();
    const start=tank?.94:sea?2.02:3.1;
    const open=smooth((t-start)/.3);
    Entrance.nameplate(g,s,W,Math.min(H*.69,Math.max(H*.56,y+h/2+63)),open);
  }

  // A breaking crest, thin jets and airborne droplets move on distinct arcs.
  function spray(g,t,base,x,w,reduced,front) {
    const age=t-1.22-front*.14;
    if (age<0 || age>2.52) return;
    g.save();
    const height=front?114:205;
    const count=reduced?34:96;
    for (const side of [-1,1]) {
      const root=x+side*w*(front?.32:.24);
      for (let i=0;i<count;i++) {
        const k=i+front*156+(side+1)*213;
        const u=sat((age-.38*seed(k+6))/(1.17+.61*seed(k+3)));
        if (!u || u===1) continue;
        const wave=4*u*(1-u), scale=.35+seed(k+8)*.85;
        const xx=root+side*w*(seed(k+17)-.5)*.29;
        const yy=base+seed(k+27)*29;
        const rise=height*wave*scale;
        const jet=side*(seed(k+40)-.23)*(.38+u)*rise*.54;
        const start=xx+side*u*18;
        g.globalAlpha=.85*(1-u**3);
        g.strokeStyle=['#14528b','#439ce1','#82d8ff','#bfefff'][i%4];
        g.lineWidth=2+seed(k+7)*6;
        g.beginPath();g.moveTo(start,yy);
        g.quadraticCurveTo(start+jet*.16,yy-rise*.63,start+jet,yy-rise);
        g.stroke();
        g.fillStyle='#edffff';
        g.fillRect(start+jet,yy-rise,2,2+seed(k+33)*10);
      }
      for (let j=0;j<count*2;j++) {
        const k=j+front*500+Math.sign(side)*31;
        const u=(age-.55*seed(k+1))/(1.1+seed(k+2)*.88);
        if (u<=0 || u>=1) continue;
        const r=seed(k+40), size=1+seed(k)*3;
        const xx=root+side*(w*(seed(k+87)-.5)*.3+(r-.22)*180*u);
        const yy=base-height*(.43+seed(k+3)*.97)*4*u*(1-u)+95*u*u;
        g.globalAlpha=sat((1-u)*2);
        g.fillStyle=j%3?'#ffffff':'#99f1ff';
        g.fillRect(xx,yy,size,size*(1+5*Math.abs(.5-u)));
      }
    }
    // Expanding bow wake leaves a fringe of foam along the emerging waterline.
    const spread=smooth(age/.7);
    g.globalAlpha=spread*(1-smooth((age-1.15)/1.12));
    for(let j=0;j<count*2;j++) {
      const u=seed(j+11)*2-1;
      const xx=x+w*.58*u*spread;
      const yy=base+22*seed(j+2)+Math.sin(u*18+t*5)*6+age*14;
      g.fillStyle=j%3?'#a8ddff':'#fff';
      g.fillRect(xx,yy,3+seed(j+1)*14,1+seed(j+4)*3);
    }
    g.restore();
  }

  // Use the bomber alpha mask as the interference contour. CPU work is
  // limited to thin image slices, with no per-frame readback of the stage.
  let outline;
  function materialize(g,ship,x,y,w,h,u,reduced) {
    const left=x-w/2, top=y-h/2;
    if (u<=0) return;
    g.save();
    if (u>=1 || reduced) {
      g.globalAlpha=smooth(u);
      g.drawImage(ship,left,top,w,h);
      g.restore();
      return;
    }
    if (!outline) {
      outline=document.createElement('canvas');
      outline.width=ship.width;outline.height=ship.height;
      const c=outline.getContext('2d');
      c.drawImage(ship,0,0);
      c.globalCompositeOperation='source-in';
      c.fillStyle='#50f6ff';c.fillRect(0,0,ship.width,ship.height);
      c.globalCompositeOperation='destination-out';
      c.drawImage(ship,0,5);
    }
    const beat=Math.floor(u*24), noise=(1-u)*Math.min(1,u*9);
    g.globalAlpha=smooth(u/.15)*(.11+.89*u);
    g.drawImage(ship,left,top,w,h);
    g.globalAlpha=Math.min(1,noise*2);
    g.drawImage(outline,left-3,top+1,w,h);
    for (let i=0;i<28;i++) {
      const k=seed(i+beat*19),sy=ship.height*i/28,dy=top+i*h/28;
      const dx=noise*(k-.5)*(i%3?28:94);
      g.globalAlpha=noise*(k+.25)*.74;
      g.drawImage(ship,0,sy,ship.width,ship.height/28,left+dx,dy,w,h/28+1);
      if (k<.66) continue;
      g.fillStyle=i%3?'#8fffff':'#ba88ff';
      g.fillRect(left+w*seed(beat+2*i)+dx,dy,w*(.025+.26*seed(i)),1+i%2);
    }
    g.restore();
  }
  function stealth(g,b,ship,reduced) {
    const t=b.cloak.age;
    if (t<.5) {
      const u=smooth(t/.5), w=b.width*(1-.35*u), h=b.height*(1-.35*u);
      materialize(g,ship,b.x,b.y-(b.y+b.height)*u,w,h,1-u,reduced);
    } else if (t>2.84) {
      const u=sat((t-2.84)/.81);
      materialize(g,ship,b.x,b.y-(1-u)*22,b.width,b.height,u,reduced);
    }
  }
  function apache(g,b,ship,t,reduced,fall=0) {
    const {x,y,width:w,height:h}=b, u=sat(fall/1.38);
    if (u>=1) return;
    const rise=sat(b.age/1.16);
    g.save();
    const tilt=b.roll||1;
    g.translate(x+26*u*tilt,y+130*u*u);
    if (!reduced) g.rotate(tilt*u*u*3.3);
    g.scale(1-u*.46,1-u*.46);
    g.globalAlpha*=1-smooth((u-.6)/.4);
    if (!reduced) {
      for (let i=0;i<23;i++) {
        const a=i*2.4, v=(t*.88+seed(i))%1, r=(.28+.65*v)*w;
        const dx=Math.cos(a)*r,dy=Math.sin(a)*r*.73+27;
        g.fillStyle=(b.snow?'rgba(213,238,255,':'rgba(255,184,106,')+(.24*(1-v)*(1-.62*rise))+')';
        circle(g,dx,dy,5+14*v,g.fillStyle);
      }
    }
    if (!fall && b.chinTurn!=null) {
      const gun=window.IronGame.Campaign.chainGun(b);
      // Re-articulate the painted nose, including the reserve atlas version.
      g.drawImage(ship,0,0,ship.width,ship.height*.899,-w/2,-h/2,w,h*.899);
      g.save();g.translate(0,gun.pivot-y);g.rotate(-gun.turn);
      g.drawImage(ship,ship.width*.449,ship.height*.888,ship.width*.102,ship.height*.112,
        -w*.051,-h*.011,w*.102,gun.length+h*.027);
      g.restore();
    } else g.drawImage(ship,-w/2,-h/2,w,h);
    if (fall) wreckFittings(g,b);
    const open=fall?0:deployment(b,reduced);
    // Register the rotor on the Longbow radar cap, 34.9% down the new hull.
    g.save();g.translate(0,-h*.151);
    // Integrate the slowing rotor until the gearbox seizes at 0.63 s.
    const spin=Math.min(fall,.63);
    const phase=13*((b.rotorEpoch??(t-fall))+spin-spin*spin/1.26);
    g.rotate(phase);
    for (let i=0;i<4;i++) {
      g.rotate(Math.PI/2);
      const len=w*.91;
      if (!reduced) for (let j=1;j<=5*(1-spin/.63);j++) {
        g.beginPath();g.arc(0,0,len*.91,-j*.106,-j*.106+.105);
        g.strokeStyle='rgba(194,206,185,'+(.15-j*.023)+')';g.lineWidth=17;g.stroke();
      }
      ray(g,0,0,len,-4,7,'#0e1428ba');
      ray(g,0,-2,len,-6,2,'#91a48fd0');
      ray(g,len*.92,-3,len,-4,4,'#ffcc46');
      if (open) {
        ray(g,len*(1-.38*open),-4,len,-4,4,'#ff470b');
        ray(g,len*(1-.34*open),-5,len,-5,1.6,'#fff4b9');
        if(!reduced) {
          g.beginPath();g.arc(0,0,len,-.65*open,0);
          g.lineWidth=3;g.strokeStyle='#ff730da6';g.stroke();
        }
      }
    }
    g.restore();
    g.drawImage(ship,189,226,136,84,-w*.133,-h*.206,w*.266,h*.11);
    g.restore();
    if (fall) {
      g.save();g.translate(x+25*u*tilt,y+90*u*u);
      for (const i of [-1,1]) {
        g.save();g.translate(42*i,-38*u);
        blast(g,fall-(i+1)*.14,53,false,reduced);
        g.restore();
      }
      blast(g,fall-.7,115,false,reduced);
      g.restore();
    }
  }
  function tank(g,b,ship,shadow=false) {
    const {pivotX,pivotY,angle,k,x,y,recoil}=window.IronGame.Campaign.tankGun(b);
    // Reuse the hull armor below the turret to cover the stowed barrel.
    g.save();g.translate(pivotX,pivotY);g.scale(k,k);
    g.drawImage(ship,0,0,254,324,-126,-207,254,324);
    g.drawImage(ship,86,231,19,93,-15,24,31,93);
    g.rotate(-angle);
    g.beginPath();
    g.moveTo(-18,-4);g.lineTo(18,-4);g.lineTo(12,58);g.lineTo(12,186);
    g.lineTo(-12,186);g.lineTo(-12,58);g.closePath();g.clip();
    const kick=b.kick||0;
    g.drawImage(ship,109,203,36,190,-18,-4,36,190-recoil);
    g.restore();
    if (kick && !shadow) {
      const age=1-kick/.32;
      g.save();g.translate(x,y);g.rotate(-angle);
      Stages.strip(g,1,age,0,5+age*18,102,112,Math.PI);
      if (age<.34) {
        g.globalAlpha*=1-age/.34;
        ray(g,0,0,0,56*age,10,'#fffad7');
        circle(g,0,0,5,'#fff');
      }
      g.restore();
    }
  }

  // The Raider drops unpowered ordnance. Cool slipstreams start at the
  // stabilizers, not at a rocket motor. (0, 0) is the nose on impact.
  function bomb(g,length,speed,reduced) {
    const art=Stages.hull('usa_bomb');
    if (!art) return;
    const w=length*.356;
    if (!reduced && speed>.12) {
      const end=-length*(1+speed*.72);
      const fog=g.createLinearGradient(0,end,0,-length*.86);
      fog.addColorStop(0,'#dbeaff00');
      fog.addColorStop(1,'#fffdea99');
      for (const side of [-1,1]) {
        const x=side*w*.41;
        ray(g,x,-length*.87,x*1.16,end,1+speed*.7,fog);
      }
    }
    g.drawImage(art,-w*.5,-length,w,length);
    ray(g,-w*.06,-length*.24,-w*.06,-length*.47,1.2,'#ffeca894');
    heat(g,0,0,w*.73,.27*speed);
    ray(g,-w*.066,-length*.055,0,-length*.02,1.5,'#fff1c3');
  }

  // A cast shadow and four separated tips show the true impact extent.
  // Only the outer fins close. No expanding hoop implies moving damage.
  function dropMark(g,shadow,x,y,r,left,angle,reduced,pass=false,shards=0,phase=.15,night=false) {
    const art=Stages.hull('usa_bomb');
    const close=smooth(1-left/.94), fade=night?.58+.42*smooth((1.68-left)/.98):.24+.76*smooth((1.68-left)/.98);
    const hot=smooth(1-left/.28);
    g.save();g.translate(x,y);g.globalAlpha*=fade;
    if (!pass) {
      g.save();g.rotate(angle);g.scale(.79,.98);
      const pool=g.createRadialGradient(0,-r*.12,1,0,0,r*1.15);
      pool.addColorStop(0,'#0b0b1beb');
      pool.addColorStop(.46,'#0e0e22ba');
      pool.addColorStop(1,'#0b0a1e00');
      g.fillStyle=pool;g.fillRect(-r*1.2,-r*1.2,2.4*r,2.4*r);
      g.restore();
    }
    if (art && shadow) {
      const h=r*(.69+.94*close);
      g.save();g.rotate(angle);
      shadow(art,0,-h*.071,h*.38,h,.59+.41*close);
      g.restore();
    }
    if (pass && left>.78) {g.restore();return;}
    const size=pass?4:Math.min(9,r*.23);
    const reach=pass?r*.61:r, drift=reduced?0:(1-close)*size*1.55;
    g.lineCap='round';g.lineJoin='round';
    for (let i=0;i<4;i++) {
      if (!pass || i%2===0) {
        g.beginPath();
        g.moveTo(reach+size*.69+drift,-size*.86);
        g.lineTo(reach+drift,0);
        g.lineTo(reach+size*.69+drift,size*.86);
        g.lineWidth=pass?3.5:5;g.strokeStyle='#250f20';g.stroke();
        g.lineWidth=pass?1.6:2.7;g.strokeStyle=hot>.35?'#fff7dd':'#ff9045';g.stroke();
        if (!pass) {
          ray(g,reach,-size*.34,reach,size*.34,3.6,'#451527');
          ray(g,reach,-size*.34,reach,size*.34,1.9,'#ff6132');
          ray(g,reach-3,0,reach-4-size*close,0,1.6,'#ffeac0');
        }
      }
      g.rotate(Math.PI/2);
    }
    for (let i=0;i<shards;i++) {
      const a=i*tau/shards+phase,d=r+6+close*6;
      const dx=Math.cos(a),dy=Math.sin(a);
      ray(g,dx*(r-6),dy*(r-6),dx*d,dy*d,3,'#461426');
      ray(g,dx*(r-6),dy*(r-6),dx*d,dy*d,1.7,'#ff7081');
    }
    if (!reduced && hot) heat(g,0,0,r*1.32,.77*hot);
    g.restore();
  }

  // Retain the incandescent billows, feathering out the ground splash in
  // midair. Cache a single small transparent sprite across all six raids.
  let airborne;
  function fireCloud(art) {
    if (airborne?.art===art) return airborne.tile;
    const tile=document.createElement('canvas');
    tile.width=256;tile.height=198;
    const ctx=tile.getContext('2d');
    ctx.drawImage(art,0,0,art.width,art.height*.895,0,0,256,198);
    ctx.globalCompositeOperation='destination-in';
    const edge=ctx.createLinearGradient(0,102,0,198);
    edge.addColorStop(0,'#fff');edge.addColorStop(.51,'#ffffffc4');
    edge.addColorStop(1,'#fff0');ctx.fillStyle=edge;ctx.fillRect(0,0,256,198);
    airborne={art,tile};
    return tile;
  }
  function raidImpact(g,f,reduced) {
    const age=f.duration-f.life;
    const size=f.size, id=f.x+f.y, factor=.85+seed(id)*.24;
    const hot=smooth(1-age/f.active);
    const lift=smooth(age/.34), drift=(seed(id+16)-.41)*size*age*.68;
    const z=size*(.48+.62*(1-Math.exp(-age*18)))*factor;
    const art=Stages.hull('usa_impact');
    g.save();g.translate(f.x,f.y);
    const ash=Stages.hull('blast');
    if (ash) {
      const cell=ash.width/4, frame=2+13*(age/f.duration)**.68;
      const w=size*(1.18+.73*lift);
      for(let i=Math.floor(frame);i<=Math.min(15,Math.ceil(frame));i++) {
        g.save();g.globalAlpha*=(1-Math.abs(frame-i))*(1-smooth((age-.33)/.6))*.72;
        g.drawImage(ash,i%4*cell+2,(i>>2)*cell+2,cell-4,cell-4,
          drift-w,-w-size*(age*.72+.13),2*w,2*w);g.restore();
      }
    }
    if (art && age<f.active+.14) {
      g.save();g.globalAlpha*=1-smooth((age-f.active+.07)/.21);
      g.scale(seed(id+8)<.5?-1:1,1);
      g.drawImage(fireCloud(art),-z,-z*(.88+age*1.29),2*z,z*1.58);g.restore();
    }
    if (hot && !reduced) {
      heat(g,0,0,z*1.8,hot*.87);
      for(let j=0;j<10;j++) {
        const a=seed(id+j)*tau,d=z*(.56+lift*(.63+seed(53+j)));
        const x=Math.cos(a)*d,y=Math.sin(a)*d-age*24;
        ray(g,x,y,x*.86,y*.86,1.9,'#ffd678');
      }
    }
    g.restore();
  }
  // Sparks stay just inside the active footprint. The ash outlives it.
  function hotFootprint(g,x,y,r,t) {
    g.save();g.translate(x,y);
    const flare=g.createRadialGradient(0,0,1,0,0,r*1.04);
    flare.addColorStop(0,'#ffefd47c');flare.addColorStop(.6,'#ff963747');
    flare.addColorStop(.91,'#ff551a6a');flare.addColorStop(1,'#ff401900');
    g.fillStyle=flare;g.fillRect(-r*1.05,-r*1.05,r*2.1,r*2.1);
    for (let j=0;j<4;j++) {
      ray(g,r-5,0,r,0,2.6,'#fff2ce');
      ray(g,r*(.83+.07*t),-6,r,-3,1.2,'#ffa236');
      g.rotate(Math.PI/2);
    }
    g.restore();
  }
  function detonate(g,x,y,r,u,reduced) {
    const art=Stages.hull('usa_impact');
    g.save();
    g.globalAlpha*=1-smooth((u-.53)/.47);
    const z=r*(.73+.47*smooth(u*3));
    if (art) g.drawImage(art,x-z,y-z*(1.04+u*.49),2*z,z*1.66);
    if (!reduced) {
      circle(g,x,y,r*(.65+.92*u),'#ffdb83',4*(1-u));
      if (u<.28) circle(g,x,y,z*(1-u/.28),'#fff9d7cb');
      for (let j=0;j<14;j++) {
        const a=j*2.4, d=z*(.39+u*(.6+seed(j)));
        circle(g,x+Math.cos(a)*d,y+Math.sin(a)*d-45*u,1+j%3,j%2?'#ff7626':'#ffefaa');
      }
    }
    g.restore();
  }
  function ray(g,x,y,xx,yy,w,c) {
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  // Draw only the unflown quadratic. Mark the moving collision centre, never the exhaust.
  function routeCue(g,h,live,progress,arc,bend,reduced) {
    const dx=h.x1-h.x0,dy=h.y1-h.y0;
    const px=u=>D.payloadX(h,u,bend);
    const py=u=>h.y0+dy*u-4*arc*u*(1-u);
    const t=progress, span=1-t, sx=px(t),sy=py(t);
    g.save();g.lineCap='round';
    g.beginPath();g.moveTo(sx,sy);
    if (h.wire) {
      for (let j=1;j<=40;j++) {
        const u=t+span*j/40;g.lineTo(px(u),py(u));
      }
    } else g.quadraticCurveTo(sx+span*(dx+4*bend*(1-2*t))/2,sy+span*(dy-4*arc*(1-2*t))/2,h.x1,h.y1);
    g.setLineDash(live?(h.bayBomb?[5,9]:[8,6]):[1.6,10]);
    g.lineDashOffset=reduced?0:-(t*16+(h.launched?1:sat(1-h.warn/h.maxWarn))*14);
    g.lineWidth=live?3.6:2.8;g.strokeStyle=live?'#480c35ab':'#2a180983';g.stroke();
    g.lineWidth=live?1.9:1.45;g.strokeStyle=live?'#ff436b':'#ffdd9acd';g.stroke();
    if (live) {
      g.setLineDash([]);g.lineJoin='round';
      const count=h.bayBomb?1:Math.min(5,Math.max(1,Math.floor(Math.hypot(dx,dy)/106)));
      for(let i=0;i<count;i++) {
        const u=(i+.5)/count;
        if(u<t+.045 || Math.hypot(h.x1-px(u),h.y1-py(u))<h.radius+9) continue;
        g.save();g.translate(px(u),py(u));g.rotate(Math.atan2(py(u+.001)-py(u),px(u+.001)-px(u)));
        g.beginPath();g.moveTo(-4,-5);g.lineTo(2,0);g.lineTo(-4,5);
        g.strokeStyle='#4b0925';g.lineWidth=5;g.stroke();
        g.strokeStyle='#ff4167';g.lineWidth=3;g.stroke();
        g.restore();
      }
    }
    g.restore();
  }
  function flightBadge(g,x,y,live,r=8) {
    g.save();g.translate(x,y);
    if (live) {
      g.rotate(Math.PI/4);
      g.strokeStyle='#56042a';g.lineWidth=5;g.strokeRect(-r,-r,r*2,r*2);
      g.strokeStyle='#ff164d';g.lineWidth=3;g.strokeRect(-r,-r,r*2,r*2);
      circle(g,0,0,5,'#eb0c4b');circle(g,0,0,3.5,'white');
    } else {
      circle(g,0,0,r,'#392513',3.7);circle(g,0,0,r,'#ffdf92',2);
    }
    g.restore();
  }
  // The red perimeter is always the damage radius. A white fuse runs
  // down the OUTSIDE of it, so a shrinking reticle never implies safety.
  function targetRing(g,h,left,reduced) {
    const {x1:x,y1:y,radius:r}=h;
    const focus=smooth((1.37-left)/.73), last=smooth((.48-left)/.48);
    const start=-Math.PI/2, span=tau*sat(left/1.18);
    g.save();g.translate(x,y);
    g.globalAlpha*=.52+.48*focus;
    circle(g,0,0,r,'rgba(255,6,59,'+(.055+.09*focus+.14*last)+')');
    circle(g,0,0,r,'#1e0c23',4.7);
    circle(g,0,0,r,focus>.5?D.THREAT:'#ff5e79',1.65+.9*focus);
    const ticks=4, tilt=reduced?0:.34*(1-focus);
    for (let i=0;i<ticks;i++) {
      g.save();g.rotate(i*tau/ticks+tilt);
      const a=r+3,d=4+3*focus;
      g.beginPath();g.moveTo(a+d,-d*.75);g.lineTo(a,0);g.lineTo(a+d,d*.75);
      g.strokeStyle='#38041b';g.lineWidth=3.6;g.stroke();
      g.strokeStyle=last>.1?'#fffae8':'#ff6781';g.lineWidth=2;g.stroke();
      g.restore();
    }
    if (left<=1.18) {
      g.beginPath();g.arc(0,0,r+3,start,start+span);
      g.lineWidth=1.75;g.strokeStyle='#fff3ce';g.stroke();
      const cap=r+3;
      circle(g,cap*Math.cos(start+span),cap*Math.sin(start+span),2.6,'#fffde3');
    }
    if (h.fragments && !h.ordnance) {
      for (let i=0;i<h.fragments;i++) {
        const a=tau*i/h.fragments+(h.full?.12:.15),c=Math.cos(a),s=Math.sin(a);
        ray(g,(r-8)*c,(r-8)*s,r*c,r*s,2,'#ff95aa');
      }
    }
    if (last>0) {
      const reach=8+4*(1-last);
      for (let i=0;i<4;i++) {
        ray(g,reach,0,reach+5,0,2,'#fff0d5');g.rotate(Math.PI/2);
      }
    }
    g.restore();
  }
  function payload(g,h,reduced,usa,shadow) {
    const {x1:x,y1:y,radius:r,travel:u}=h;
    const shell=h.kind==='shell'||h.direct,wet=h.kind==='torpedo';
    g.save();
    if (h.fired) {
      if (h.bayBomb) {hotFootprint(g,x,y,r,1-h.life/(h.child?.25:.29));g.restore();return;}
      g.translate(x,y);
      blast(g,(1-h.life/.29)*.72,r,wet,reduced);
      circle(g,0,0,r,'#ff125d',2);
      g.restore();return;
    }
    const lock=h.launched?1:1-h.warn/h.maxWarn;
    const left=Math.max(0,h.warn)+h.flight*(1-u);
    if (h.cluster) {
      // A gold split symbol is an event in the air, never a damage disk.
      g.save();g.translate(x,y);g.globalAlpha*=.32+.68*smooth(1-left);
      for (const side of [-1,1]) {
        ray(g,0,-6,side*8,6,5,'#351831');
        ray(g,0,-6,side*8,6,2.4,'#ffcf86');
        ray(g,side*8,6,side*8,0,2.1,'#fff3ce');
        ray(g,side*8,6,side*2,5,2.1,'#fff3ce');
      }
      g.restore();
    } else if (h.bayBomb) {
      dropMark(g,shadow,x,y,r,left,Math.atan2(h.x0-x+4*h.bend,y-h.y0),reduced,false,h.fragments,.15,!!h.night);
    } else if (usa && h.source.part) targetRing(g,h,left,reduced);
    else {
      circle(g,x,y,r,'#ff063029');
      circle(g,x,y,r,'#4e0b39',4);
      circle(g,x,y,r,'#ff3d70',2);
      circle(g,x,y,r*(1-u),'#fff2cb',1);
      for (const k of [-1,1]) {
        ray(g,x+k*(r+6),y,x+k*(r-9),y,3,'#ff1154');
        ray(g,x,y+k*(r+6),x,y+k*(r-9),3,'#ff1154');
      }
    }
    if (h.fragments && !h.bayBomb) {
      for (let i=0;i<h.fragments;i++) {
        const a=2*Math.PI*i/h.fragments+.15;
        ray(g,x+r*Math.cos(a),y+r*Math.sin(a),x+(r+8)*Math.cos(a),y+(r+8)*Math.sin(a),2,'#ff6286');
      }
    }
    if (h.airburst) {
      g.save();g.globalAlpha*=.5+.5*smooth(1-left);
      for(let i=-5;i<=5;i++) {
        if (i===h.notch) continue;
        const a=Math.PI/2-h.bearing+i*.154, d=r+11+7*smooth(1-left);
        const dx=Math.cos(a),dy=Math.sin(a);
        ray(g,x+dx*(r+4),y+dy*(r+4),x+dx*d,y+dy*d,3,'#42182d');
        ray(g,x+dx*(r+4),y+dy*(r+4),x+dx*d,y+dy*d,1.55,'#ffa09a');
      }
      g.restore();
    }
    const live=D.flightContact(h);
    if (usa) {
      g.save();
      if (h.source.part && !h.launched) g.globalAlpha=.2+.8*smooth(1-h.warn/.85);
      if (h.bayBomb) g.globalAlpha*=h.night?(h.launched?.86:.57):h.launched?.61:.32;
      routeCue(g,h,live,u,h.arc,h.bend,reduced);
      g.restore();
    }
    if (!usa && h.direct && !h.launched) {
      const aligned=h.warn<.38;
      g.setLineDash([6,9]);g.lineDashOffset=lock*27;
      ray(g,h.x0,h.y0,x,y,aligned?2.3:1.5,aligned?'#ff3c68':'#ffe5bb70');
      g.setLineDash([]);
    }
    if (!usa && (h.kind==='hellfire' || h.bend)) {
      // The quadratic path is identical to the traced missile and collision sweep.
      g.save();g.setLineDash([6,7]);
      g.beginPath();g.moveTo(h.x0,h.y0);
      g.quadraticCurveTo((h.x0+x)/2+2*h.bend,(h.y0+y)/2-2*h.arc,x,y);
      g.strokeStyle=h.launched?'#ff769360':'#ff95aaaa';g.lineWidth=2;g.stroke();
      g.restore();
    }
    if (!h.launched) {
      if (h.bayBomb) {
        if (h.warn<.4) {
          const k=smooth(1-h.warn/.4);
          heat(g,h.x0,h.y0,19,.7*k);
          ray(g,h.x0-5,h.y0,h.x0+5,h.y0,1.5+1.6*k,'#ffeaa9');
        }
      } else if (!h.bore || h.warn<.4) {
        circle(g,h.x0,h.y0,4+9*lock,usa && !live?'#ffcd72':'#ff1965',2);
        circle(g,h.x0,h.y0,2+3*lock,'#fffbdb');
      }
    } else {
      if (usa && wet && !reduced) {
        // Both foam ridges follow the actual wake of the turning torpedo.
        const dx=x-h.x0,dy=y-h.y0;
        const wake=(q,d)=>{
          const k=u-q,vx=dx+4*h.bend*(1-2*k),len=Math.hypot(vx,dy)||1;
          return [h.x0+dx*k+4*h.bend*k*(1-k)+d*dy/len,
            h.y0+dy*k-d*vx/len];
        };
        for(const side of [-1,1]) for(let j=0;j<12;j++) {
          const q=j*.016;
          if(q+.016>u) break;
          const a=wake(q,side*(3+q*124)),b=wake(q+.016,side*(5+q*124));
          g.globalAlpha=(1-j/12)*.64;
          ray(g,...a,...b,5,'#6bffff76');ray(g,...a,...b,1.5,'#f0ffff');
        }
      }
      if (!reduced && !h.bayBomb) for (let i=1;i<=16;i++) {
        const v=u-i*.009;
        if (v<=0) break;
        const point=h.x0+(x-h.x0)*v+4*h.bend*v*(1-v);
        const altitude=h.y0+(y-h.y0)*v-4*h.arc*v*(1-v);
        const spread=i*(wet?.88:.37);
        g.globalAlpha=.86*(1-i/17);
        circle(g,point+Math.sin(i*2.6)*spread,altitude,2+spread*.69,
          wet?'#d8ffff':h.kind==='glide'?'#b6defc':i<7?'#ffbc56':'#e0dbd4');
      }
      g.globalAlpha=1;
      g.translate(h.x,h.y);
      g.rotate(Math.atan2(h.y-h.lastY,h.x-h.lastX)-Math.PI/2);
      const sheet=Stages.hull('battery');
      if (h.bayBomb && Stages.hull('usa_bomb')) {
        const n=(h.child?37:h.cluster?64:58)*(.68+.32*u);
        g.translate(0,n*.45);bomb(g,n,u,reduced);
      } else if (h.kind==='glide') {
        // Fin-guided gravity bomb, without a rocket motor.
        for (const side of [-1,1]) {
          ray(g,0,-7,9*side,-14,4,'#d8deef');
          ray(g,0,7,6*side,5,3,'#f6b13a');
        }
        ray(g,0,-14,0,13,9,'#292635');
        ray(g,-1,-12,-1,12,4,'#899898');
        ray(g,-4,8,4,8,2,'#ffe389');
        circle(g,0,13,4,'#ff4961');
      } else if (h.kind==='hellfire') {
        g.fillStyle='#ff8125';
        g.beginPath();g.moveTo(-4,-17);g.lineTo(0,-31);g.lineTo(4,-17);g.fill();
        for (const side of [-1,1]) {
          ray(g,0,-7,10*side,-16,4,'#a6abbc');
          ray(g,0,6,8*side,2,3,'#b9c1d7');
        }
        g.fillStyle='#242534';g.fillRect(-4,-18,8,32);
        g.fillStyle='#eee8af';g.fillRect(-3,-16,6,4);
        g.fillStyle='#888f85';g.fillRect(-3,-11,2,21);
        circle(g,0,14,4,'#fbcb98');
      } else if (shell || !sheet) {
        if (h.bore) {
          const z=h.loft?Math.sin(Math.PI*u):0;
          g.save();g.scale(1+.68*z,1+.68*z);
          for (const [w,c] of [[9,'#250f1a'],[6.5,'#ff8828'],[3,'#fffccb']])
            ray(g,0,-12,0,8,w,c);
          ray(g,-3,-6,3,-6,2,'#551919');
          circle(g,0,8,3.4,'#fff6ca');
          g.restore();
        } else {
          circle(g,0,0,9,'#552031');circle(g,0,0,7,'#ff9b37');
        }
      } else {
        const height=wet?69:55;
        g.drawImage(sheet,wet?1024:512,0,512,1024,-height/4,-height/2,height/2,height);
      }
      if (usa) {if (!live) flightBadge(g,0,0,false);}
      else {
        circle(g,0,0,8,'#ff1154',3);
        circle(g,0,0,4,'#fffbd9');
      }
    }
    g.restore();
  }
  function submarine(g,b,ship,time,reduced,fall=0) {
    const {x,y,width:w,height:h}=b, u=sat(fall/1.48), rise=smooth(b.age/1.1);
    const surface=rise*(1-smooth((u-.16)/.8));
    g.save();
    g.translate(x+(b.roll||0)*u*24,y+20*(1-surface)+u*32);
    g.rotate((b.roll||-1)*.24*u*u);
    g.save();
    g.scale(.56,1);
    for (let i=0;i<3;i++) {
      const v=(time*.46+i/3)%1;
      g.globalAlpha=(1-v)*(.24+.6*(1-surface));
      circle(g,0,0,h*(.22+.66*v),'#aefaff',3);
    }
    g.restore();
    g.globalAlpha=(1-u)*(.45+.55*surface);
    g.fillStyle='#06284d';
    g.beginPath();g.ellipse(0,6,w*.33,h*.51,0,0,tau);g.fill();
    g.globalAlpha=surface;
    g.drawImage(ship,-w/2,-h/2,w,h);
    if (fall) wreckFittings(g,b);
    for (let i=0;i<(reduced?20:96);i++) {
      const v=(time*.75+seed(i))%1;
      const dy=seed(i+73)-.5, spread=1-surface;
      const dx=w*(.22+.14*v+spread*v*.52)*Math.sqrt(1-4*dy*dy);
      const px=(i%2?1:-1)*dx,py=h*dy-v*30-Math.sin(v*Math.PI)*spread*52;
      g.globalAlpha=(1-v)*sat((1-u)*3);
      circle(g,px,py,.8+seed(i+15)*(1.5+2.6*spread),i%3?'#eaffff':'#49b6ef',u>.5?1:0);
    }
    if (fall) for (let i=0;i<5;i++) {
      g.save();g.translate(Math.sin(i*4)*23,(i-2)*h*.15);
      blast(g,fall-i*.162,36+i*8,true,reduced);g.restore();
    }
    g.restore();
  }
  // Dashes mark the final edge of the swept lane. The live beam starts
  // on the solid centerline. Do not paint a second lethal beam in advance.
  function sweepLimit(g,h,clock,command=false) {
    const {x0:x,y0:y,y1:ty,base,sweep}=h;
    const d=Math.sign(sweep);
    g.save();g.setLineDash([5,7]);
    ray(g,x,y,base+sweep,ty,2,command?'#ffdf78':'#ffacdcbb');
    g.setLineDash([]);g.lineCap='round';
    const n=Math.max(2,Math.ceil(Math.abs(sweep)/21));
    for (let j=0;j<n;j++) {
      const v=.83,u=(j+(clock*2)%1)/n;
      const px=x+(base+sweep*u-x)*v,py=y+(ty-y)*v;
      for(const side of [-1,1]) {
        ray(g,px-d*4.7,py+side*4,px,py,4,'#2f1827ab');
        ray(g,px-d*4.7,py+side*4,px,py,1.9,command?'#fff7c6':'#ffebf4');
      }
    }
    g.restore();
  }
  function rupture(g,h,t,reduced) {
    const {x0:x,y0:y,x1:xx,y1:yy,radius:r}=h;
    if (h.reflector) {
      const source=h.beamGun;
      // The violet feed is overhead. Only the red section beyond
      // the drone carries a hitbox. Charge both endpoints together.
      g.save();g.globalAlpha*=h.fired?.84:.46*smooth(2*t);
      const offset=(h.reflector.side||1)*16;
      g.beginPath();g.moveTo(source.x,source.y);
      g.quadraticCurveTo((source.x+x)*.5+offset,source.y+14,x,y);
      g.lineWidth=h.fired?6:3;g.strokeStyle='#746af69e';g.stroke();
      g.setLineDash([8,6]);g.lineDashOffset=-46*t;g.lineWidth=1.8;g.strokeStyle='#c6e6ff';g.stroke();
      g.setLineDash([]);heat(g,source.x,source.y,37,.85);
      circle(g,x,y,9,'#b8deff',2);circle(g,x,y,5,'#fffffe');g.restore();
    }
    if (!h.fired) {
      if (h.sweep) sweepLimit(g,h,reduced?0:t);
      ray(g,x,y,xx,yy,2*r,'#ff00582e');
      g.setLineDash([10,6]);g.lineDashOffset=-t*55;
      ray(g,x,y,xx,yy,3,'#ff1456');
      ray(g,x,y,xx,yy,1,'#fff');
      g.setLineDash([]);
      circle(g,x,y,7+13*t,'#ff235f',2);
      return;
    }
    ray(g,x,y,xx,yy,r*3.5,'#ad35ff65');
    ray(g,x,y,xx,yy,r*2,D.THREAT);
    ray(g,x,y,xx,yy,r*1.52,'#f7a1ff');
    ray(g,x,y,xx,yy,r*.67,'#ffffe0');
    if (reduced) return;
    for (let j=0;j<24;j++) {
      const u=(t*2+j/24)%1;
      const px=x+(xx-x)*u,py=y+(yy-y)*u, dir=j%2?-1:1;
      const z=r*(.6+seed(j)*1.5);
      ray(g,px+dir*z,py,px+dir*z+(xx-x)*.045,py+(yy-y)*.045,1.6,'#ffe3ff');
    }
  }
  function heavy(g,h,t,reduced,usa,shadow) {
    const {x1:x,y1:y,x0:ox,y0:oy,radius:r}=h;
    const wet=['wake','deck'].includes(h.kind), plasma=h.kind==='storm' || h.kind==='sonic';
    if (h.line) {
      if (usa && !h.fired && h.warn>1.14) g.globalAlpha*=.29+.71*smooth((1.78-h.warn)/.64);
      if(!h.fired) {
        ray(g,ox,oy,x,y,r*2,'#ff326329');
        for(const d of [-1,1]) ray(g,ox+d*r,oy,x+d*r,y,1.3,D.THREAT);
        circle(g,ox,oy,r*(1.2-t),'#ffc5ea',3);
      } else {
        const a=Math.atan2(y-oy,x-ox);
        Stages.strip(g,2,t,ox,oy,r*7,r*8,a-Math.PI/2,'heavyFX');
        ray(g,ox,oy,x,y,r*(3.8-t),'#d807517a');
      }
      rupture(g,h,t,reduced);return;
    }
    const raid=usa && h.kind==='carpet';
    if (!h.fired) {
      if (raid) dropMark(g,shadow,x,y,r,h.warn,Math.atan2(ox-x,y-oy+88),reduced,false,h.fragments,.12);
      else if (usa) targetRing(g,h,h.warn,reduced);
      else {
        g.globalAlpha=h.warn>1.53?.49:1;
        circle(g,x,y,r,'#f206462a');
        circle(g,x,y,r,'#350629',5);circle(g,x,y,r,D.THREAT,3);
        const a=sat(h.warn/1.18);
        g.beginPath();g.arc(x,y,r-4,-Math.PI/2,tau*(a-.25));
        g.strokeStyle='#ffeede';g.lineWidth=2;g.stroke();
      }
      if (h.link) {
        const u=sat(1-h.warn/(h.link.delay||.29));
        ray(g,h.link.x,h.link.y,x,y,1.5,'#ff6e56a6');
        if(u)circle(g,h.link.x+(x-h.link.x)*u,h.link.y+(y-h.link.y)*u,5,'#fff9d6');
        return;
      }
      if (!usa) for(let i=0;i<4;i++){
        const a=i*tau/4+t;
        ray(g,x+Math.cos(a)*r*.73,y+Math.sin(a)*r*.73,x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6),3,'#ff5275');
      }
      const big=h.main,v=sat(1-h.warn/h.flight);
      const bend=h.bend||0,arc=h.kind==='deck'?140:h.kind==='carpet'?(raid?22:80):0;
      if (usa && !raid && h.warn<h.flight+.48) {
        g.save();g.globalAlpha*=.23+.77*smooth(1-(h.warn-h.flight)/.48);
        routeCue(g,h,false,v,arc,bend,reduced);
        g.restore();
      }
      if(big) {
        const angle=Math.atan2(y-oy,x-ox);
        if(!v) {
          if(!usa) {g.setLineDash([12,7]);ray(g,ox,oy,x,y,2,'#fff0ca');g.setLineDash([]);}
          circle(g,ox,oy,26*t,'#fc651560');circle(g,ox,oy,8*t,'#fff8a3');
        } else {
          Stages.strip(g,3,v,ox,oy,157,197,angle-Math.PI/2,'heavyFX');
        }
      }
      if (v) {
        const point=u=>[ox+(x-ox)*u+4*bend*u*(1-u),oy+(y-oy)*u-4*arc*u*(1-u)];
        const [px,py]=point(v);
        if (!raid) for(let i=0;i<(reduced?3:10);i++) {
          const q=Math.max(0,v-.026*i),[xx,yy]=point(q);
          const [lx,ly]=point(Math.max(0,q-.026));
          ray(g,xx,yy,lx,ly,(big?25:12)*(1-i/11),wet?'#b6efff9a':usa?'#eab86b82':plasma?'#ff93f293':'#ff903ec9');
          ray(g,xx,yy,lx,ly,Math.max(1,6-i),'#fff8c4');
        }
        if(h.kind==='carpet' && Stages.hull('usa_bomb')) {
          const a=Math.atan2(y-oy-4*arc*(1-2*v),x-ox+4*bend*(1-2*v));
          g.save();g.translate(px,py);g.rotate(a-Math.PI/2);
          bomb(g,raid?31+42*v:70,v,reduced);
          if (!raid) flightBadge(g,0,0,false,8);
          g.restore();
        }
        else if (usa) {
          const a=Math.atan2(y-oy-4*arc*(1-2*v),x-ox+4*bend*(1-2*v));
          g.save();g.translate(px,py);g.rotate(a);
          const r=big?12:8;
          ray(g,-r*1.7,0,r,0,r*.94,'#412e23');
          ray(g,-r*1.4,0,r*.84,0,r*.55,wet?'#a1dbe4':'#ffbf62');
          for (const d of [-1,1]) ray(g,-r*.66,0,-r*1.65,d*r*.69,3,'#fcdb9c');
          flightBadge(g,0,0,false,r);g.restore();
        }
        else {
          circle(g,px,py,big?13:8,'#ff114c');
          circle(g,px,py,big?8:5,'#fffed2');
        }
      }
    } else if (raid) hotFootprint(g,x,y,r,t);
    else {
      const size=r*(h.main?3.32:2.82);
      circle(g,x,y,r,'#ff0a4f36');
      Stages.strip(g,wet?1:plasma?2:0,t,x,y-(wet?r*.6:0),size,size,0,'heavyFX');
      if (!reduced) {
        circle(g,x,y,r*(.3+.7*t),'#fff3cd',3.8*(1-t));
        for(let j=0;j<16;j++) {
          const a=j*tau/16+seed(j)*.2,d=r*(.51+.58*t),f=d+seed(j+8)*r*.46*(1-t);
          ray(g,x+d*Math.cos(a),y+d*Math.sin(a),x+f*Math.cos(a),y+f*Math.sin(a),2,wet?'#bcf8ff':'#fff2d2');
        }
      }
      circle(g,x,y,r,D.THREAT,2.4);
    }
  }
  function fordBeam(g,h,t,reduced) {
    const {x0:x,y0:y,x1:xx,y1:yy,radius:r}=h;
    const a=h.sighting?Math.PI/2-h.mount.turn:Math.atan2(yy-y,xx-x);
    const len=Math.hypot(xx-x,yy-y);
    g.translate(x,y);g.rotate(a);
    if (!h.fired) {
      g.fillStyle='#ff144726';g.fillRect(0,-r,len,2*r);
      g.setLineDash([12,7]);g.lineDashOffset=-t*94;
      for(const d of [-1,1]) ray(g,0,d*r,len,d*r,1.4,'#ff376b');
      g.setLineDash([]);
      ray(g,0,0,len,0,2,'#ff537a');
      circle(g,0,0,5+3*t,'#ff2066');circle(g,0,0,2+3*t,'white');
      if (!reduced) for(let i=0;i<9;i++) {
        const u=(i*.41+t*2)%1, ang=i*2.4+.6*u, dist=38*(1-u);
        ray(g,dist*Math.cos(ang),dist*Math.sin(ang),dist*.75*Math.cos(ang),dist*.75*Math.sin(ang),1.8,'#ffe0c7');
      }
    } else {
      // A fixed outer envelope marks the actual lethal width. The hot core pulses.
      const hot=reduced?.6:.5+.5*Math.sin(t*41);
      const color=g.createLinearGradient(0,-r*1.65,0,r*1.65);
      for(const [k,c] of [[0,'#ff145400'],[.19,'#ff0053ac'],[.2,'#ff1954'],[.36,'#ff83ba'],[.5,'#fff'],[.64,'#ff83ba'],[.8,'#ff1954'],[.81,'#ff0053ac'],[1,'#ff145400']]) color.addColorStop(k,c);
      g.fillStyle=color;g.fillRect(0,-r*1.65,len,r*3.3);
      ray(g,0,0,len,0,r*(.29+.23*hot),'#fffff4');
      const flare=g.createRadialGradient(0,0,2,0,0,22+hot*5);
      flare.addColorStop(0,'#fffde7');flare.addColorStop(.28,'#ff90ba');
      flare.addColorStop(.43,'#ff235aaf');flare.addColorStop(1,'#ff145400');
      circle(g,0,0,28,flare);circle(g,0,0,4+hot*2,'#fffce0');
      if(!reduced) for(let i=0;i<20;i++){
        const d=((seed(i)+t*1.58)%1)*len, y=(i%2?1:-1)*r*(.55+.69*seed(i+8));
        ray(g,d,y,d+21,y,1.5,'#ffedf2');
      }
    }
  }
  // The ray and its muzzle share one world coordinate. The flash is
  // composited over the gun, below incoming shots and warning markings.
  function muzzle(g,x,y,angle,size,strength,reduced) {
    if (strength<=0) return;
    const k=sat(strength);
    g.save();g.translate(x,y);g.rotate(angle);
    g.globalAlpha*=Math.sqrt(k)*(reduced?.64:1);
    heat(g,0,0,size*1.6,k*.69);
    for(const i of [0,1,-1]) {
      const len=size*(i?.53:1)*(.5+.5*k);
      const z=i*len*.49;
      ray(g,0,0,len,z,1+size*.19*k,'#ffac22');
      ray(g,0,0,len*.81,z*.81,1+size*.09*k,'#ffffda');
    }
    g.restore();
  }
  // Layered collars sit inside the painted turbine intakes. The shutter
  // retracts toward the rim as current builds, revealing the live aperture.
  function iris(g,x,y,r,charge,spin,core) {
    g.save();g.translate(x,y);g.scale(1,core?1:.74);
    const metal=g.createLinearGradient(-r,-r,r,r);
    ['#0e1d34','#b9ced9','#564328','#fce4a7','#10172a'].forEach((c,i)=>metal.addColorStop(i/4,c));
    circle(g,0,0,r,'#080e1a');circle(g,0,0,r*.97,metal,r*.14);
    g.rotate(spin);
    for (let i=0;i<10;i++) {
      g.rotate(tau/10);g.beginPath();
      g.moveTo(-r*.23,-r*.85);g.lineTo(r*.21,-r*.86);
      g.lineTo(r*.34,-r*(.21+.45*charge));g.lineTo(r*.05,-r*(.16+.45*charge));
      g.closePath();g.fillStyle=metal;g.fill();
    }
    circle(g,0,0,r*(.23+charge*.37),charge>.8?'#ffffdb':'#ffe079');
    if (charge>.01) {
      g.globalAlpha*=charge;heat(g,0,0,r*3.4,.75);
      circle(g,0,0,r*.83,'#fff4a9',1.5);
    }
    g.restore();
  }
  // Each row is a matched equipment pair, not a common turret colour swap.
  // Absolute source bounds, then the painted aperture on the 1280px illustration.
  // The second plate sits directly below the first on the compact webp.
  const fittings={
    usa_apache:     [[86,83,275,266,223,309], [98,83,247,294,182,362]],
    usa_abrams:     [[479,41,298,368,627,384],[490,74,272,316,576,373]],
    usa_sub:        [[928,38,217,368,1038,389],[894,24,298,383,1042,299]],
    usa_ford:       [[74,469,301,294,223,727],[56,483,337,279,224,644]],
    usa_raptor_mid: [[461,464,333,320,627,752],[476,443,302,350,605,714]],
    usa_raider:     [[832,490,411,263,1004,694],[850,508,386,237,1008,728]],
    usa_fury:       [[81,855,278,356,223,1194],[98,847,250,367,224,1075]],
    usa_f47:        [[426,885,402,311,627,1126],[450,862,351,348,628,1140]],
    usa_af1:        [[891,877,296,320,1040,1117],[866,854,350,335,1044,1020]]
  };
  function fitting(g,sheet,id,slot,x,y,w,angle=0,stretch=1,mirror=false) {
    const [left,top,sw,sh,u,v]=fittings[id][slot], k=w/sw, z=sheet.width/1280;
    g.save();
    g.translate(x,y);g.rotate(angle);g.scale(mirror?-k:k,k*stretch);
    g.imageSmoothingEnabled=true;
    g.drawImage(sheet,left*z,(top+1280*slot)*z,sw*z,sh*z,left-u,top-v,sw,sh);
    g.restore();
  }
  // Fit the same hardware during the approach, before the first attack.
  // Local coordinates are transformed with the airframe, including its bank.
  const rackPoses=new Map();
  function installed(g,id,x,y,w,angle=0,h) {
    const def=D.BOSSES[id];
    if (!fittings[id]) return;
    let b=rackPoses.get(id);
    if (!b || b.viewport!==D.WIDTH || b.screen!==D.HEIGHT) {
      b={def,mid:def.mid,elapsed:0,travel:0,age:1.15,viewport:D.WIDTH,screen:D.HEIGHT,
        parts:[0,1,2,3].map(index=>({index,ports:window.IronGame.Campaign.weaponPorts(id,index)}))};
      window.IronGame.Campaign.locate(b);
      rackPoses.set(id,b);
    }
    g.save();g.translate(x,y);g.rotate(angle);g.scale(w/b.width,h?h/b.height:w/b.width);
    g.translate(-b.x,-b.y);
    armament(g,{reduced:true,hazards:[]},b);
    g.restore();
  }
  // Inverse of the live pose so the remaining hardware follows its own
  // clipped chunk, including the last turn of each independently aimed gun.
  function wreckFittings(g,b) {
    if (b.def.country!=='USA') return;
    g.save();g.rotate(-(b.bank||0));g.translate(-b.x,-b.y);
    armament(g,{reduced:true,hazards:[]},b);
    for (const p of b.parts) if (p.dead && p.index!==3) {
      for (const o of p.ports) brokenMount(g,b,p,o,Infinity,true);
    }
    g.restore();
  }
  function raiderBay(g,s,b,o,i) {
    const w=b.width*.068;
    let open=0;
    for (const h of s.hazards) {
      if (h.fired || h.child || !(h.bayBomb && h.rail===i || h.kind==='carpet' && h.origin===o)) continue;
      const lead=h.bayBomb?(h.launched?-h.travel*h.flight:h.warn):h.warn-h.flight;
      open=Math.max(open,smooth(1-lead/.43)*smooth(1+lead/.29));
    }
    if (!open) return;
    g.save();g.translate(o.x,o.y);
    // The inner shadow and two retracting flaps share the painted bay's
    // hinge positions. A release cannot illuminate the other opening.
    g.scale(w,w);
    const door=.32*open;
    g.beginPath();g.moveTo(-door,-.3);g.lineTo(0,-.45);g.lineTo(door,-.3);
    g.lineTo(door,.028);g.lineTo(0,.161);g.lineTo(-door,.028);
    g.closePath();g.fillStyle='#100e18';g.fill();
    for (const side of [-1,1]) {
      ray(g,side*door,-.31,side*door,.036,.092,'#494d5c');
      ray(g,side*door,-.28,side*door,.013,.031,'#ffd598');
    }
    g.restore();
    heat(g,o.x,o.y-3,w*.74,open*.57);
    if (!s.reduced && open>.5)
      for (const d of [-1,1])
        mistPuff(g,o.x+d*w*.33,o.y-3-open*5,3+open*5,.48*open);
  }
  function armament(g,s,b) {
    const id=b.def.id, sheet=Stages.hull('usa_mounts');
    if (!sheet || !fittings[id]) return;
    const C=window.IronGame.Campaign;
    const bank=b.bank||0;
    if (id==='usa_apache') {
      const gun=C.chainGun(b);
      if (b.chin && !b.dead && b.elapsed>=b.chin.start-.42) {
        const sight=b.chin, lead=sat(1-(sight.start-b.elapsed)/.39);
        const a=Math.PI/2-gun.turn;
        if (lead>0 && lead<1) {
          g.save();g.translate(gun.x,gun.y);g.rotate(a);
          g.globalAlpha*=.4+.55*lead;g.setLineDash([5,7]);
          ray(g,0,0,Math.min(240,D.HEIGHT-gun.y),0,1.7,'#ff6486');
          g.setLineDash([]);
          for (const d of [-1,1]) ray(g,42,0,33,d*5,2.2,'#ffdae0');
          g.restore();
        }
        heat(g,gun.x,gun.y,18,.58*lead);
        muzzle(g,gun.x,gun.y,a,29,gun.kick,s.reduced);
      }
    }
    if (id==='usa_sub') {
      if (b.age<1) return;
      for (const side of [-1,1]) {
        const tip=C.auxiliary(b,b.parts[3],side);
        fitting(g,sheet,id,0,tip.x,tip.y,17);
      }
    }
    for (const p of b.parts) {
      const side=p.index<2, motor=p.index===2, core=p.index===3;
      if (id==='usa_ford' && side && !p.dead && (b.dead || !p.part)) {
        const turret=Stages.hull('fordGun');
        if (turret) {
          g.save();g.translate(p.x,p.y);g.rotate(-(p.turn||0));
          g.drawImage(turret,-30,C.fordMuzzle(p).length-40,61,47);g.restore();
        }
      }
      if (p.dead || (id==='usa_ford' && side) || (id==='usa_apache' && !side) ||
          (id==='usa_abrams' && core)) continue;
      for (const [i,o] of p.ports.entries()) {
        const kick=!b.dead && o.shot?sat(1-(b.elapsed-o.shot.at)/.15):0;
        const angle=kick?Math.atan2(o.shot.y,o.shot.x):Math.PI/2;
        let charge=kick, port=o;
        if (!b.dead && b.queue) for (const q of b.queue) {
          const lead=q.linked?.42:.24;
          if (q.part!==p || q.delay>lead || (q.port?q.port!==o:i>0)) continue;
          charge=Math.max(charge,(q.linked?.95:.62)*smooth(1-q.delay/lead));
        }
        if (id==='usa_apache') {
          const rack=C.auxiliary(b,p,0);
          fitting(g,sheet,id,1,rack.x,rack.y,14,0,1,p.index===1);
        }
        for (const h of s.hazards) {
          if (h.pending || h.link || h.bore || h.sonar || h.kind==='bomb') continue;
          if (h.tube && h.mount===p) {
            if (!h.launched && i===0) heat(g,h.x0,h.y0,22,.7*smooth(1-(h.warn-h.flight)/.55));
            continue;
          }
          const from=h.origin||h.mount||h.source;
          if (from!==o && !(from===p && (h.rail??0)===i)) continue;
          const delay=h.warn-((h.full || h.kind==='meteor') && !h.line?h.flight:0);
          const power=h.line && h.fired?1:h.launched || h.fired?0:smooth(1-delay/.61);
          if (power>charge) {
            charge=power;
            if (h.ordnance) port={x:h.x0,y:h.y0};
          }
        }
        const right=o.x>b.x;
        const draw=(slot,w,stretch=1,mirror=false)=>fitting(g,sheet,id,slot,o.x,o.y,w,bank,stretch,mirror);
        switch(id) {
          case 'usa_abrams':
            if (side) {
              const m=port=C.flankMuzzle(b,p);
              fitting(g,sheet,id,0,m.x,m.y,298*25/231,-m.turn,m.length/25);
              if (p.sweep && !b.dead) charge=Math.max(charge,.58*smooth(1-(p.sweep.start-b.elapsed)/.32));
            } else draw(1,17,1,right);
            break;
          case 'usa_apache': draw(0,23);break;
          case 'usa_sub': draw(1,core?27:motor?15:21,.91);break;
          case 'usa_ford': draw(motor?1:0,b.width*(motor?.061:.094));break;
          case 'usa_raptor_mid':
            // Keep the exhaust free. The Raptor attacks from wing bays and chin gun.
            if (!motor) draw(side?1:0,b.width*(side?.113:.105),.86,right);
            break;
          case 'usa_raider':
            draw(core?0:1,b.width*(core?.075:side?.048:.035),.83,right);
            if (core && !b.dead) raiderBay(g,s,b,o,i);
            break;
          case 'usa_fury': draw(side?0:1,b.width*(side?.107:core?.092:.071),.87,right);break;
          case 'usa_f47':
            // The axial cannon is painted into the nose, from the feed rails to the bore.
            if (!core) draw(motor?1:0,b.width*(motor?.054:.062),.74,right);
            break;
          case 'usa_af1': {
            const spin=s.reduced?0:b.elapsed*(right?1:-1)*.49+charge*.41;
            const width=b.width*(core?.104:.084);
            draw(core?1:0,width);
            if (charge) iris(g,o.x,o.y,width*(core?.24:.22),charge,spin,core);
            break;
          }
        }
        if (charge && id!=='usa_af1') {
          heat(g,port.x,port.y,18,.75*charge);
          circle(g,port.x,port.y,1+charge*2.1,'#fff7da');
        }
        if (kick) muzzle(g,port.x,port.y,angle,id==='usa_af1'?32:21,kick,s.reduced);
      }
    }
  }
  function commandBeam(g,h,t,s) {
    const {x0:x,y0:y,x1:tx,y1:ty,radius:r}=h;
    const length=Math.hypot(tx-x,ty-y),spin=s.reduced?0:s.time;
    if (h.sweep && !h.fired) sweepLimit(g,h,spin,true);
    g.translate(x,y);g.rotate(Math.atan2(ty-y,tx-x));
    if (!h.fired) {
      ray(g,0,0,length,0,2*r,'#ffb60026');
      for(const side of [-1,1]) {
        ray(g,0,r*side,length,r*side,3.2,'#401822b8');
        ray(g,0,r*side,length,r*side,1.35,'#ffd646');
      }
      g.setLineDash([12,11]);g.lineDashOffset=spin*62;
      ray(g,0,0,length,0,1.7,'#fff7bf');g.setLineDash([]);
      const charge=smooth(1-h.warn/.61);
      if (!s.reduced && charge) for(let i=0;i<14;i++) {
        const v=(seed(i)+spin*1.54)%1,a=tau*seed(i+19),d=r+57*(1-v);
        ray(g,Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*(d-9),Math.sin(a)*(d-9),1.7,'#ffea6c');
      }
      heat(g,0,0,r*3.7,.49*charge);
      circle(g,0,0,2+charge*9,'#ffffdb');
      return;
    }
    // The opaque golden band is exactly the diameter of the damage corridor.
    const grad=g.createLinearGradient(0,-r,0,r);
    for (const [at,c] of [[0,'#a45104'],[.07,'#ffb405'],[.24,'#ffed39'],[.47,'#fffdda'],[.57,'#fffffa'],[.78,'#ffe21a'],[.97,'#ffc505'],[1,'#823413']]) grad.addColorStop(at,c);
    ray(g,0,0,length,0,r*3.14,'#ffc61b3d');
    ray(g,0,0,length,0,r*2,grad);
    g.lineJoin='round';
    if (!s.reduced) for (const side of [-1,1]) {
      g.beginPath();g.moveTo(0,0);
      for (let j=1;j<=36;j++) {
        const v=j/36,noise=seed(j+32*side+Math.floor(spin*24)*53);
        g.lineTo(length*v,r*side*(.85+noise*.64+.12*Math.sin(54*v-spin*29)));
      }
      g.strokeStyle='#c9780a';g.lineWidth=3;g.stroke();
      g.strokeStyle='#ffff89';g.lineWidth=1.7;g.stroke();
    }
    heat(g,0,0,r*4.3,.82);
    circle(g,0,0,r*.92,'#ffffdc');
    for (let j=0;j<(s.reduced?0:16);j++){
      const d=((seed(j)+spin*1.93)%1)*length,a=(j%2?1:-1)*r*(.62+seed(j+41)*.82);
      ray(g,d,a,d+22,a,1.6,'#ffffe4');
    }
  }
  function signatures(g,s,shadow) {
    for (const h of s.hazards) {
      if (!h.signature || h.pending || h.orbital) continue;
      const {x1:x,y1:y,radius:r}=h;
      const t=sat(h.fired?1-h.life/h.duration:1-h.warn/h.maxWarn);
      g.save();
      if (s.boss?.def.id==='usa_af1' && h.line) commandBeam(g,h,t,s);
      else if (h.kind==='ion' && s.boss?.def.id==='usa_ford') fordBeam(g,h,t,s.reduced);
      else if(h.full) {
        heavy(g,h,t,s.reduced,s.map.code==='USA',shadow);
      }
      else if (h.sonar) {
        if (h.fired) {
          circle(g,x,y,r,'#ff277751');
          circle(g,x,y,r*t,'#edfeff',3);
        } else {
          const k=1-t;
          g.setLineDash([6,5]);g.lineDashOffset=-s.time*36;
          circle(g,x,y,r+9+16*k,'#94ebff',1.9);
          g.setLineDash([]);
          circle(g,x,y,r,'#fe15532e');
          circle(g,x,y,r*k,'#fdfbff',1.8);
          circle(g,x,y,5,'white');
          if (!s.reduced) Stages.strip(g,0,t*.34,x,y,3*r,2*r);
        }
        circle(g,x,y,r,'#380229',5);
        circle(g,x,y,r,D.THREAT,3);
      } else if (h.line) rupture(g,h,t,s.reduced);
      else if (h.kind==='pulse') {
        const radius=h.fired?20+t*50:64-46*t;
        if (!h.fired && s.map.code==='USA') {
          for (const side of [-1,1]) {
            const a=h.gap+.19*side,dx=Math.cos(a),dy=Math.sin(a);
            g.save();g.setLineDash([7,9]);g.lineDashOffset=-12*t;
            ray(g,x+dx*25,y+dy*25,x+dx*192,y+dy*192,1.8,'#ffd5eaac');g.restore();
            circle(g,x+dx*radius,y+dy*radius,3.6,'#fff7fa');
          }
        }
        g.beginPath();g.arc(x,y,radius,h.gap+.19,h.gap+tau-.19);
        g.lineWidth=h.fired?3:1.7;g.strokeStyle=h.fired?'#ffe4ff':'#ff478a';g.stroke();
        circle(g,x,y,8,'#fff0ff');
      } else if (!h.fired) {
        const drift=h.drift||0;
        if (h.kind==='bomb' && s.map.code==='USA')
          dropMark(g,shadow,x,y,r,h.warn,Math.atan2(drift,y+20),s.reduced,false,h.fragments);
        else if (s.map.code==='USA') targetRing(g,h,h.warn,s.reduced);
        else {
          circle(g,x,y,r,'#ff07412d');
          circle(g,x,y,r,D.THREAT,3);
          circle(g,x,y,r*(1-t),'#fff0cf',1.6);
          for (let i=0;i<4;i++) {
            const a=i*tau/4+t*1.5;
            ray(g,x+Math.cos(a)*(r-10),y+Math.sin(a)*(r-10),x+Math.cos(a)*(r+8),y+Math.sin(a)*(r+8),2,'white');
          }
        }
        const v=sat(1-h.warn/(h.flight||.8));
        if (v && h.kind==='bomb') {
          const q=v*(.31+.69*v);
          g.save();g.translate(x+drift*(1-q),-20+(y+20)*q);
          g.rotate(Math.atan2(drift,y+20));
          bomb(g,25+56*v,v,s.reduced);g.restore();
        }
        if (h.kind==='meteor') {
          const bend=h.bend||0;
          const point=u=>[h.x0+(x-h.x0)*u+4*bend*u*(1-u),h.y0+(y-h.y0)*u];
          if (s.map.code==='USA' && h.warn<h.flight+.44) {
            g.save();g.globalAlpha*=smooth(1-(h.warn-h.flight)/.44);
            routeCue(g,h,false,v,0,bend,s.reduced);g.restore();
          }
          if (v) {
            const [px,py]=point(v);
            for(let j=0;j<(s.reduced?4:12);j++) {
              const q=Math.max(0,v-j*.018);
              if (!q) break;
              const o=point(q),p=point(Math.max(0,q-.018));
              ray(g,...o,...p,(12-j)*1.6,'#ff884d87');
              ray(g,...o,...p,Math.max(1,7-j*.49),'#fff7da');
            }
            circle(g,px,py,10,'#ffb027');circle(g,px,py,6,'white');
            if (s.map.code==='USA') flightBadge(g,px,py,false,12);
          }
        }
      } else {
        if (h.kind==='bomb' && s.map.code==='USA') hotFootprint(g,x,y,r,t);
        else if (h.kind==='bomb') detonate(g,x,y,r,t,s.reduced);
        else {
          if (!s.reduced) detonate(g,x,y,r,t,false);
          circle(g,x,y,r,'#c70a48a8');
          circle(g,x,y,r*(1-t),'#fff5dc');
          circle(g,x,y,r*t,'#ffba50',5);
          if (!s.reduced) for (let i=0;i<22;i++) {
            const a=2.4*i, d=r*(.45+t*.8);
            ray(g,x+d*Math.cos(a),y+d*Math.sin(a),x+1.3*d*Math.cos(a),y+1.3*d*Math.sin(a),2,'#ffcc84');
          }
        }
        if (h.kind!=='bomb' || s.map.code!=='USA') circle(g,x,y,r,D.THREAT,3);
      }
      g.restore();
    }
  }
  // Heat travels across the existing sea chart. Use the actual flight sprite's
  // alpha channel so the last silhouette still matches the pilot at impact.
  let thermalMask;
  function thermalPilot(g,s,age) {
    if (age>=1.18) return;
    const art=Stages.hull(s.suit.id+'Flight'), size=D.PILOT_SIZE;
    if (!art) return;
    if (!thermalMask) {
      thermalMask=document.createElement('canvas');
      thermalMask.width=thermalMask.height=132;
    }
    const m=thermalMask.getContext('2d'), red=s.reduced;
    const burn=sat((age-.16)/.69);
    m.clearRect(0,0,132,132);
    m.drawImage(art,264,0,264,264,0,0,132,132);
    m.globalCompositeOperation='source-in';
    const hot=m.createLinearGradient(0,0,0,132);
    hot.addColorStop(0,'#fffbd6');hot.addColorStop(.7,age<.22?'#321622':'#fff4a7');
    hot.addColorStop(1,'#fa6111');m.fillStyle=hot;m.fillRect(0,0,132,132);
    m.globalCompositeOperation='source-over';
    g.save();g.translate(s.player.x,s.player.y);
    const strength=smooth(age/.23)*(1-smooth((age-.56)/.42));
    heat(g,0,0,73,(red?.24:.64)*strength);
    // A rough burn front sweeps over the coat. Lift the fragments in the
    // thermal column instead of playing the falling/respawn animation.
    const columns=red?1:22;
    for (let i=0;i<columns;i++) {
      const v=i/columns,n=seed(i+11);
      const cut=sat(burn*1.45-n*.45);
      if (cut===1) continue;
      g.globalAlpha=1-smooth((age-.62)/.24);
      g.drawImage(thermalMask,v*132,cut*132,132/columns,132*(1-cut),
        size*(v-.5),size*(cut-.5),size/columns+.25,size*(1-cut));
    }
    for (let i=0;i<(red?14:92);i++) {
      const n=seed(i), q=sat((age-.15-n*.53)/.5);
      if (!q || q===1) continue;
      const dx=seed(i+131)-.5;
      const x=dx*size*(.59+1.9*q)+Math.sin(i+q*6)*q*7;
      const y=(n-.45)*size-q*q*(48+99*seed(i+211));
      g.globalAlpha=(1-q)*.96;
      ray(g,x,y,x-dx*5*q,y+2+q*9,1+i%3,q<.43?'#fffde1':i%3?'#ffbd32':'#ef5623');
    }
    g.restore();
  }
  function strikeImpact(g,s,player) {
    const W=D.WIDTH,H=D.HEIGHT,t=s.strike.age,red=s.reduced;
    const {x,y}=s.player;
    const cx=s.strike.impactX*W,cy=s.strike.impactY*H;
    const u=D.seaTime(t);
    if (u<0) {
      player(s);
      if (t<1.43) return;
      const p=sat((t-1.43)/.7);
      g.save();
      g.globalAlpha=smooth(p*3);
      const r=14+65*(1-p);
      circle(g,cx,cy,r,'#ff944c',2);
      circle(g,cx,cy,r*.54,'#fff3c7',1);
      heat(g,cx,cy,24+102*p,.68*p);
      reentry(g,W,cx,cy,p,red);
      g.restore();
      return;
    }
    const speed=Math.hypot(W,H)*.84;
    const lag=Math.hypot(cx-x,cy-y)/speed;
    g.save();
    g.translate(0,D.seaFollow(s.strike));
    seaBlast(g,W,H,cx,cy,u,red);
    // The leading condensation band also determines when the pilot is hit.
    const r=speed*u;
    if (u>0 && u<1.16) {
      const band=g.createRadialGradient(cx,cy,0,cx,cy,r*1.09);
      for (const [p,c] of [[0,'#ffecc900'],[.79,'#ffad4c00'],[.89,'#ffbb668a'],[.918,'#fffbe1'],[.93,'#fff7d75e'],[1,'#fffeee00']]) band.addColorStop(p,c);
      g.globalAlpha=(red?.27:.82)*(1-smooth((u-.38)/.78));
      circle(g,cx,cy,r*1.09,band);
    }
    g.globalAlpha=1;
    if (u<lag) player(s);
    else thermalPilot(g,s,u-lag);
    g.restore();
  }

  function reentry(g,W,cx,cy,p,red) {
    // Draw the hot bow and the wake in the local tangent of the flight path.
    const dx=(cx>W*.5?-1:1)*W*.32,dy=cy+50,x=cx+dx*(1-p*p),y=-50+dy*p*p;
    g.save();
    g.translate(x,y);g.rotate(Math.atan2(dx,dy));
    const tail=g.createLinearGradient(0,-320,0,0);
    for (const [k,c] of [[0,'#ff662200'],[.66,'#ff4d1180'],[.94,'#ffffb3'],[1,'white']]) tail.addColorStop(k,c);
    g.fillStyle=tail;g.beginPath();g.moveTo(-28,-320);g.lineTo(-9,0);
    g.lineTo(9,0);g.lineTo(28,-320);g.fill();
    ray(g,0,-142,0,0,4,'#ffffe2');
    for (let j=0;j<(red?8:44);j++) {
      const a=(p*3+seed(j))%1, v=(seed(j+89)-.5)*72;
      g.globalAlpha=1-a;
      ray(g,a*v,-240*a,a*v*1.1,-264*a,1+j%3,j%3?'#ffbf42':'#fffce4');
    }
    g.globalAlpha=1;
    const nose=g.createRadialGradient(0,0,1,0,0,46);
    nose.addColorStop(0,'#fff');nose.addColorStop(.24,'#ffdc72');nose.addColorStop(1,'#ff320000');
    circle(g,0,0,46,nose);
    g.scale(1.25-p*.62,1.25-p*.62);
    const body=g.createLinearGradient(-8,0,8,0);
    for(const [k,c] of [[0,'#ff9f55'],[.25,'#fffce1'],[.47,'#8d9eb2'],[.7,'#212a42'],[1,'#ff9f46']]) body.addColorStop(k,c);
    g.fillStyle=body;g.beginPath();g.moveTo(-8,-49);g.lineTo(8,-49);
    g.lineTo(7,-12);g.lineTo(0,2);g.lineTo(-7,-12);g.fill();
    g.fillStyle='#c73022';g.fillRect(-8,-21,16,5);
    ray(g,-20,-7,20,-7,2,'#fff5b0');
    circle(g,0,0,5,'#ffffed');
    g.restore();
  }

  // Fade the painted horizon into the actual scrolling sea. Keep a single
  // working tile for the blended exposure and its rippled reflection.
  let column;
  function plume(sheet,u) {
    if (!column) {
      column=document.createElement('canvas');
      column.width=column.height=448;
    }
    const c=column.getContext('2d'), cell=sheet.width/4;
    const stops=[0,.115,.285,.52,.88,1.37,1.97,2.62];
    let i=0;
    while(i<7 && u>=stops[i+1]) i++;
    const mix=i===7?0:smooth((u-stops[i])/(stops[i+1]-stops[i]));
    c.save();c.clearRect(0,0,448,448);
    c.globalCompositeOperation='lighter';
    for (let j=i;j<=Math.min(7,i+1);j++) {
      c.globalAlpha=j===i?1-mix:mix;
      // Both rows meet at y=360. The original art has different waterlines.
      c.drawImage(sheet,j%4*cell+5,(j>>2)*cell+2,cell-10,cell-4,0,j<4?3:-20,448,448);
    }
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;
    const fall=c.createLinearGradient(0,310,0,363);
    fall.addColorStop(0,'#fff');fall.addColorStop(.62,'#ffffffc0');fall.addColorStop(1,'#fff0');
    c.fillStyle=fall;c.fillRect(0,0,448,448);c.restore();
    return column;
  }

  // Water moves outward more slowly than the air shock. Draw the far and
  // near halves separately so the spray curls around the foot of the column.
  function breaker(g,x,y,r,u,front,red) {
    const life=smooth(u/.08)*(1-smooth((u-.8)/1.67));
    if (!life) return;
    g.save();g.translate(x,y);g.scale(1,.52);
    g.beginPath();g.rect(-r*1.5,front?0:-1.6*r,3*r,1.6*r);g.clip();
    const fill=g.createRadialGradient(0,0,0,0,0,r*1.25);
    for(const [k,c] of [[0,'#f5782500'],[.46,'#e8934420'],[.67,'#04243b8a'],[.76,'#52d7ffc9'],[.8,'#fffddd'],[.85,'#8fd9ff77'],[1,'#acffff00']]) fill.addColorStop(k,c);
    g.globalAlpha=life*.48;circle(g,0,0,r*1.25,fill);
    if (!red) {
      for (let i=0;i<44;i++) {
        const a=(i+.5)*Math.PI/44+(front?0:Math.PI);
        const d=r*(.83+.19*seed(i+34)),w=r*(.14+.18*seed(i+43));
        g.save();g.translate(Math.cos(a)*d,Math.sin(a)*d);g.rotate(a+Math.PI/2);
        g.globalAlpha=life*.49;
        Stages.strip(g,1,.44+.24*Math.sin(seed(i)*tau+u*3.8),0,0,w,w*.76,0,'heavyFX');
        g.restore();
      }
    }
    if (!red) for(let i=0;i<96;i++) {
      const a=(i+seed(i))*Math.PI/96+(front?0:Math.PI);
      const q=(u*1.64+seed(i+87))%1, d=r*(.86+.13*q+.14*seed(i+12));
      const px=Math.cos(a)*d,py=Math.sin(a)*d;
      const lift=Math.sin(q*Math.PI)*Math.min(82,r*.29)*seed(i+91);
      g.globalAlpha=life*Math.sin(Math.PI*q);
      ray(g,px,py-lift,px-6*Math.cos(a),py-lift+7,1+seed(i)*4,i%4?'#fff8e5':'#a4e9ff');
    }
    g.restore();
  }
  function seaBlast(g,W,H,cx,cy,u,red) {
    const sheet=Stages.hull('whiteout'), crest=sheet && plume(sheet,u);
    const heatLife=1-smooth((u-1.24)/1.6), rise=1-Math.exp(-u*9);
    const size=Math.min(W*1.92,H*1.09)*(.145+.57*(1-Math.exp(-u*4))+.285*smooth((u-.33)/1.35));
    const radius=Math.hypot(W,H)*(.065+.67*rise);
    const r=15+W*(.42*(1-Math.exp(-u*5))+.42*u);
    g.save();
    const fire=g.createRadialGradient(cx,cy,0,cx,cy,radius);
    for (const [k,c] of [[0,'#fff9d8'],[.12,'#ffb546d9'],[.32,'#ff703878'],[.67,'#e0521e39'],[1,'#82271a00']]) fire.addColorStop(k,c);
    g.globalAlpha=heatLife;g.fillStyle=fire;g.fillRect(0,0,W,H);
    if (crest) {
      // Ripple the reflected fire in horizontal bands. Never replace the
      // underlying wave texture with a second water surface.
      g.save();g.globalCompositeOperation='lighter';
      const span=size*.58,step=red?7:2;
      for (let y=0;y<span && y<H-cy;y+=step) {
        const q=y/span,n=seed(y+423), a=y*.27+u*7;
        const w=size*(.63+.33*q)*(.66+.58*n);
        g.globalAlpha=heatLife*(.09+.34*n)*(1-q);
        g.drawImage(crest,0,342-q*300,448,4,
          cx-w/2+(Math.sin(a)*22+62*(n-.5))*(q+.48),cy+y,w,step*(.52+.48*n));
      }
      g.restore();
    }
    breaker(g,cx,cy,r,u,false,red);
    if (crest) {
      g.globalAlpha=1;
      g.drawImage(crest,cx-size/2,cy-size*360/448,size,size);
    }
    // Stagger sprays around the base, feather out their dark waterlines.
    for (let i=0;i<(red?4:13);i++) {
      const q=(u-.16*seed(i+12))/(.77+.61*seed(i+35));
      if (q<=0 || q>=1) continue;
      const side=i%2?-1:1, h=size*(.14+.22*seed(i+5));
      const dx=side*size*(.08+.21*seed(i+2))*(.62+q);
      g.save();g.globalCompositeOperation='lighter';
      g.globalAlpha=(red?.17:.21)*Math.sin(Math.PI*q)**.8;
      Stages.strip(g,1,q,cx+dx,cy-h*.29+size*.064*seed(i+29),h*.87,h,side*(.1+seed(i+54)*.68),'heavyFX');
      g.restore();
    }
    breaker(g,cx,cy,r,u,true,red);
    if (!red) for(let j=0;j<83;j++) {
      const a=seed(j+53)*Math.PI, q=u-seed(j)*.52;
      if(q<0 || q>1.7) continue;
      const v=H*(.31+.63*seed(j+28)),vx=v*Math.cos(a)*.62,vy=-v*Math.sin(a);
      const x=cx+vx*q,y=cy+vy*q+H*.48*q*q;
      if(y>cy+24 || x<0 || x>W) continue;
      g.globalAlpha=1-q/1.7;
      ray(g,x,y,x-vx*.018,y-(vy+H*.96*q)*.018,1+j%3,j%4?'#ffce74':'#fffde9');
    }
    g.globalAlpha=(red?.07:.49)*(1-smooth(u/.126));
    g.fillStyle='#fffbed';g.fillRect(0,0,W,H);g.globalAlpha=1;
    fade(g,smooth((u-1.99)/1.13)*.91);
    g.restore();
  }

  function strikeCamera(g,s) {
    const u=D.seaTime(s.strike.age);
    if (s.reduced || u<=0 || u>=.57) return;
    const k=smooth(u/.037)*(1-smooth(u/.57)),w=D.WIDTH,h=D.HEIGHT;
    g.translate(w/2+Math.sin(u*75)*3*k,h/2+Math.sin(u*49)*5*k);
    g.scale(1+8*k/w,1+12*k/h);g.translate(-w/2,-h/2);
  }
  function whiteout(g,s,player) {
    const W=D.WIDTH,H=D.HEIGHT,t=s.strike.age,red=s.reduced;
    const x=s.strike.x*W,y=s.strike.y*H,b=s.boss;
    const dive=smooth((t-.45)/.92), hull=Stages.hull('usa_sub');
    g.save();
    g.imageSmoothingEnabled=true;
    fade(g,.12+smooth(t/2)*.22);
    if (t<1.48) {
      g.save();
      g.translate(x,y);
      const z=1-.42*dive;
      g.fillStyle='#001932';
      g.globalAlpha=.67*(1-dive);
      g.beginPath();g.ellipse(0,0,b.width*.32*z,b.height*.53*z,0,0,tau);g.fill();
      if (hull) {
        g.globalAlpha=1-dive;
        g.drawImage(hull,-b.width*z/2,-b.height*z/2,b.width*z,b.height*z);
        g.save();g.scale(z,z);g.translate(-b.x,-b.y);
        armament(g,s,b);g.restore();
      }
      const froth=Stages.hull('foam');
      if (froth) {
        const w=b.width*(.92+1.31*dive),h=b.height*(1.31+.42*dive);
        g.globalAlpha=.55*smooth(t/.31)*(1-smooth((t-.79)/.68));
        g.drawImage(froth,-w/2,-h/2,w,h);
      }
      for(let j=0;j<(red?23:118);j++) {
        const p=sat((t-.56-seed(j)*.92)/.87);
        if (!p || p===1) continue;
        g.globalAlpha=1-p;
        circle(g,(j%2?-1:1)*(19+seed(j+3)*42+p*67),b.height*(seed(j+26)-.5)-p*46,
          1+seed(j+17)*3,'#e2fbff',j%3?0:1.2);
      }
      g.restore();
      const v=sat(t/1.04);
      g.save();g.translate(0,b.parts[3].y-b.y);
      // Keep the sea plume separate from the tail, even at the top edge.
      Stages.strip(g,1,v*.96,x,y-26,185,249,0,'heavyFX');
      if (t<1.04) {
        const py=y-(y+112)*v*v;
        const light=g.createLinearGradient(x,py,x,y+45);
        light.addColorStop(0,'#fffdcd');light.addColorStop(.36,'#fbe294b2');light.addColorStop(1,'#ffeeb100');
        g.fillStyle=light;g.beginPath();g.moveTo(x-6,py);g.lineTo(x-29,y+37);
        g.lineTo(x+27,y+37);g.lineTo(x+6,py);g.fill();
        ray(g,x,py,x,py+62,6,'#fff8b0');
        g.save();g.translate(x,py);g.scale(.54+.5*smooth(t*5),1);
        g.beginPath();g.moveTo(-6,0);g.lineTo(-13,3);g.lineTo(-6,-17);g.lineTo(-6,-50);
        g.lineTo(0,-64);g.lineTo(6,-50);g.lineTo(6,-17);g.lineTo(13,3);g.lineTo(6,0);
        const metal=g.createLinearGradient(-6,0,6,0);
        for(const [k,c] of [[0,'#465878'],[.31,'#ffffff'],[.72,'#afb9c5'],[1,'#32415b']]) metal.addColorStop(k,c);
        g.fillStyle=metal;g.fill();g.strokeStyle='#17314a';g.lineWidth=2;g.stroke();
        g.fillStyle='#ec1f4f';g.fillRect(-6,-45,12,7);
        g.fillStyle='#35435a';g.fillRect(-6,-17,12,3);g.fillRect(-6,-5,12,5);
        g.restore();
      }
      g.restore();
    }
    strikeImpact(g,s,player);
    g.restore();
  }

  // Run the same pass on every redraw, even after a pause. Each bomb
  // separates from the moving bay and travels to its own ground mark.
  function raidPass(run,t,W,H) {
    const side=run%2?1:-1;
    return {x:W*(.5+side*(t-.86)*.21), y:H*(.34+(t-.86)*1.19)};
  }
  function raidTargets(s,c) {
    const run=s.arrival.run||0,W=D.WIDTH,H=D.HEIGHT;
    const cols=Math.max(3,Math.ceil(W/152)),rows=Math.max(4,Math.ceil(H/162));
    const drops=[];
    for (let j=0;j<rows;j++) for (let i=0;i<cols;i++) {
      const id=i+cols*j+run*79;
      const x=W*(i+.5+(seed(id+13)-.5)*.64)/cols;
      const y=H*(j+.48+(seed(id+38)-.5)*.56)/rows;
      if (Math.hypot(c.x-x,c.y-y)<c.r+19) continue;
      const a=x/W,b=y/H;
      const order=[b,.72*a+.28*b,.72*(1-a)+.28*b,Math.abs(a-.5)+.5*b,
        (a+b)/2,.34*(i%2)+.66*b][run]+.15*seed(id+49);
      drops.push({id,x,y,order});
    }
    drops.sort((a,b)=>a.order-b.order);
    for (const [i,d] of drops.entries()) {
      const f=i/Math.max(1,drops.length-1);
      d.hit=2+.76*f;
      d.release=.59+.31*f+.09*seed(d.id+21);
    }
    return drops;
  }
  function fallingBomb(g,d,run,t,W,H,reduced,shadow) {
    const age=t-d.hit;
    if (age>=0) return;
    const {x,y}=d;
    const p=sat((t-d.release)/(d.hit-d.release));
    g.save();
    const origin=raidPass(run,d.release,W,H);
    const w=W*(.79+.22*d.release),a=run%2?-.11:.11;
    const bay=(d.x<origin.x?-.145:.145)*w;
    origin.x+=bay*Math.cos(a)-.067*w*Math.sin(a);
    origin.y+=bay*Math.sin(a)+.067*w*Math.cos(a);
    const dx=x-origin.x,dy=y-origin.y;
    const arc=H*.08+Math.abs(dy)*.08;
    if (p>0) {
      dropMark(g,shadow,x,y,26,-age,Math.atan2(-dx,dy+arc),reduced,true);
      const pos=q=>[x-dx*(1-q),y-dy*(1-q)-arc*q*(1-q)];
      const [px,py]=pos(p), angle=Math.atan2(-dx,dy+arc*(2*p-1));
      const h=(13+56*p**1.9)*(.8+.25*seed(d.id+62));
      g.globalAlpha=smooth(p/.13);
      if (!reduced) for (let k=0;k<5;k++) {
        const q=p-k*.025;
        if(q<.04) break;
        ray(g,...pos(q),...pos(q-.025),1+p*2,'rgba(248,239,211,'+(.28-k*.05)+')');
      }
      g.translate(px,py);g.rotate(angle);
      bomb(g,h,p,reduced);
    }
    g.restore();
  }
  function airburst(g,d,t,red) {
    const age=t-d.hit;
    if (age<0 || age>=1.68) return;
    const {x,y,id}=d, scale=.79+seed(id+71)*.41;
    const spread=1-Math.exp(-age*10);
    const radius=(18+96*spread)*scale;
    const drift=(seed(id+85)-.34)*42*age, lift=47*age;
    g.save();g.translate(x+drift,y-lift);
    const late=smooth((age-.24)/.83), smoke=Stages.hull('blast');
    if (!red && age<.41) {
      heat(g,0,0,radius*1.56,.87*(1-smooth(age/.41)));
      circle(g,0,0,radius*(.48+age*2),'rgba(255,235,184,'+(.6*(1-age/.41))+')',2);
    }
    const art=Stages.hull('usa_impact');
    if (art && age<.56) {
      g.save();g.globalAlpha=(1-smooth((age-.1)/.46))*.89;
      g.scale(id%2?-1:1,1);
      const w=radius*(.69+.29*seed(id+8));
      g.drawImage(art,-w,-w*1.36,w*2,w*1.72);g.restore();
    }
    if (smoke) {
      // Roll the fire into drifting, painted smoke. Blend adjacent frames.
      const f=2+13*smooth(age/1.56)**.59,cell=smoke.width/4;
      for(let i=Math.floor(f);i<=Math.min(15,Math.ceil(f));i++) {
        const z=radius*(1.12+late*.56);
        g.globalAlpha=(1-Math.abs(f-i))*(1-smooth((age-1.15)/.53));
        g.drawImage(smoke,i%4*cell+2,(i>>2)*cell+2,cell-4,cell-4,-z,-z*1.14,z*2,z*2);
      }
    }
    if(!red && age<.58) {
      g.globalAlpha=1-smooth(age/.58);
      for(let i=0;i<9;i++) {
        const a=seed(i+id*9)*tau,v=radius*(.65+.77*seed(i+34));
        const px=Math.cos(a)*v,py=Math.sin(a)*v+100*age*age;
        ray(g,px,py,px*.89,py*.89,1.7,'#ffcd72');
      }
    }
    g.restore();
  }
  function bunker(g,s,ship,shadow) {
    const t=s.clock,W=D.WIDTH,H=D.HEIGHT,run=s.arrival.run||0;
    const c=D.cover(s.arrival),{x:cx,y:cy,r}=c;
    const drops=raidTargets(s,c);
    g.save();
    if (ship && t<1.64) {
      const {x,y}=raidPass(run,t,W,H), w=W*(.79+.22*t),h=w*ship.height/ship.width;
      const alpha=.78*smooth(t/.38)*(1-smooth((t-1.16)/.48));
      g.save();g.translate(x,y);g.rotate(run%2?-.11:.11);
      shadow(ship,0,0,w,h,alpha);
      g.globalAlpha=alpha*.42;g.drawImage(ship,-w/2,-h/2,w,h);
      g.restore();
    }
    const opening=r*(1-smooth((t-2.47)/.56));
    if (opening>0) {
      g.beginPath();g.rect(0,0,W,H);g.moveTo(cx+opening,cy);g.arc(cx,cy,opening,0,tau);
      g.clip('evenodd');
    }
    const warn=smooth(t/.26)*(1-smooth((t-1.74)/.51));
    if (warn) {
      // A front of warm light moves beneath the bomber. Leave the one
      // sheltered opening and the cloud texture legible throughout.
      const y=H*(t*.69-.16);
      const band=g.createLinearGradient(0,y-H*.39,0,y+H*.23);
      band.addColorStop(0,'#1e122ec2');
      band.addColorStop(.52,'#9834237e');
      band.addColorStop(.66,'#ec773878');
      band.addColorStop(.7,'#c55a2e62');
      band.addColorStop(1,'#561327ab');
      g.fillStyle=band;g.globalAlpha=warn*.87;g.fillRect(0,0,W,H);
    }
    g.globalAlpha=1;
    for(const d of drops) airburst(g,d,t,s.reduced);
    g.restore();
    // Let airborne objects pass the perimeter without clipping the nose.
    for(const d of drops) fallingBomb(g,d,run,t,W,H,s.reduced,shadow);
    g.save();
    g.globalAlpha=smooth(t/.19)*(1-smooth((t-2.38)/.36));
    circle(g,cx,cy,r,'#072b3abe');
    circle(g,cx,cy,r,'#00182b',7);
    circle(g,cx,cy,r,'#71ffdf',3);
    circle(g,cx,cy,r-5,'#26ccb6',1);
    if (t<2) {
      g.strokeStyle='white';g.lineWidth=3;
      g.beginPath();g.arc(cx,cy,r+6,-Math.PI/2,tau*(1-t/2)-Math.PI/2);g.stroke();
    }
    g.restore();
  }
  // Three armor seams per hull. Coordinates are in the local image frame,
  // so banking the aircraft carries the torn skin and its ignition points.
  const seams={
    usa_blackbird:[[.218,-.18,14],[-.223,-.23,16],[.028,.26,9]],
    usa_nighthawk:[[.258,-.058,15],[-.211,.046,17],[.063,-.247,13]],
    usa_apache:[[-.19,-.05,13],[.194,-.033,16],[-.064,.16,12]],
    usa_abrams:[[-.27,.18,15],[.19,-.145,20],[-.1,-.25,15]],
    usa_sub:[[-.09,-.27,10],[.09,.27,13],[-.1,.12,13]],
    usa_ford:[[-.17,-.09,24],[.23,.095,28],[-.115,.235,23]],
    usa_raptor_mid:[[-.29,-.123,17],[.115,.013,21],[-.07,-.315,15]],
    usa_raider:[[-.312,-.17,15],[.148,-.06,20],[-.089,.017,15]],
    usa_fury:[[.209,-.051,15],[-.107,.064,15],[.025,-.166,14]],
    usa_af1:[[-.29,.02,17],[.143,.071,19],[-.031,-.175,25]],
    usa_f47:[[-.205,-.017,17],[.13,.055,22],[-.063,-.17,18]]
  };
  function heat(g,x,y,r,alpha) {
    if (alpha<=0 || r<=0) return;
    g.save();g.translate(x,y);g.globalAlpha*=alpha;
    g.globalCompositeOperation='lighter';
    const a=g.createRadialGradient(0,0,1,0,0,r);
    a.addColorStop(0,'#ffc174');a.addColorStop(.28,'#ff6711b0');
    a.addColorStop(.68,'#ec380947');a.addColorStop(1,'#b3260000');
    g.fillStyle=a;g.fillRect(-r,-r,2*r,2*r);
    g.restore();
  }
  function torn(g,i,r) {
    g.beginPath();
    for(let j=0;j<19;j++){
      const a=j*tau/19,d=r*(.69+seed(23*i+j)*.42);
      g.lineTo(d*Math.cos(a),d*Math.sin(a)*.8);
    }
    g.closePath();
  }
  // Atlas rectangles in usa_wear.webp (724 x 543). Fire pivots sit on the
  // white foot of each jet, not the centre of its windblown silhouette.
  const rents=[[8,28,168,116],[186,33,171,108],[358,41,185,90],[546,22,175,129]];
  const flames=[[49,183,86,177,91],[218,181,105,179,268],[395,177,117,183,447],[573,166,126,194,622]];
  const plumes=[[32,400,119,113],[190,381,160,141],[368,370,171,161]];
  function soot(g,sheet,size,wind,time,i,opacity) {
    // A puff keeps its own outline and spin as it leaves the vent.
    const alpha=g.globalAlpha, drift=time*wind.rate+seed(i);
    for (let j=3;j>=0;j--) {
      const clock=drift+j/4,u=clock%1, n=i+j+4*Math.floor(clock);
      const [x,y,w,h]=plumes[n%3];
      const width=size*(.76+u*wind.spread);
      g.save();
      g.translate(size*u*(wind.side+.31*Math.sin(n+u*4)), -size*(.22+wind.lift*u));
      g.rotate(.3*Math.sin(n*7)+u*(seed(n)-.5)*1.7);
      g.globalAlpha=alpha*opacity*(1-u*u)*smooth(u*9);
      g.drawImage(sheet,x,y,w,h,-width*.5,-width*.5,width,width);
      g.restore();
    }
  }
  const winds={
    slipstream:{rate:1.17,lift:3.21,spread:1.26,side:.14,reach:1.61},
    rotor:{rate:1.35,lift:1.47,spread:1.4,side:1.42,reach:.87},
    sea:{rate:.54,lift:2.13,spread:1.8,side:1.01,reach:1.02},
    ground:{rate:.69,lift:1.9,spread:1.35,side:-.56,reach:1.09}
  };
  function airflow(b) {
    if (b.def.id==='usa_apache') return winds.rotor;
    return b.def.medium==='air'?winds.slipstream:b.def.medium==='sea'?winds.sea:winds.ground;
  }
  function vent(g,sheet,b,i,r,time,reduced,fire,smoke,side) {
    const wind=airflow(b), phase=seed(i)*18;
    const flicker=reduced?1:1+.09*Math.sin(time*17+phase)+.062*Math.sin(time*29+i);
    g.save();
    if (wind===winds.rotor) g.scale(side,1);
    if (smoke>0 && !reduced) soot(g,sheet,r,wind,time,i,smoke);
    heat(g,0,0,r*(.83+fire*.8),(.13+fire*.24)*flicker);
    if (fire>0) {
      g.rotate(Math.atan2(wind.side,wind.lift)*.73+(reduced?0:.09*Math.sin(time*13+phase)));
      const cursor=reduced?i%4:time*10+phase;
      const height=r*fire*flicker*wind.reach;
      const width=r*Math.sqrt(fire)*(wind===winds.slipstream?.86:1.06);
      // Blend adjacent drawings and keep their fuel source pinned to the rent.
      const alpha=g.globalAlpha;
      for (let k=0;k<(reduced?1:2);k++) {
        const [x,y,w,h,root]=flames[(Math.floor(cursor)+k)%4];
        g.globalAlpha=alpha*(k?cursor%1:1-cursor%1);
        g.drawImage(sheet,x,y,w,h,-width*(root-x)/w,-height*.96,width,height);
      }
      g.globalAlpha=alpha;
      if (!reduced) for (let j=0;j<4;j++) {
        const t=(time*(1.1+seed(i+j))+seed(7*i+j))%1;
        const x=width*(seed(i*19+j)-.5)*(.65+t);
        const y=-height*(.21+t*1.35);
        g.globalAlpha=alpha*(1-t*t);
        ray(g,x,y,x*.94,y+2+3*t,1.2,j%2?'#ff9738':'#ffe698');
      }
    }
    g.restore();
  }
  function breach(g,sheet,i,r,angle) {
    const [sx,sy,sw,sh]=rents[i%4],w=r*2.15,h=w*sh/sw;
    g.save();g.rotate(angle);
    // A second dark imprint gives scorched edges even on a white wing.
    g.globalCompositeOperation='multiply';
    g.globalAlpha*=.72;
    g.drawImage(sheet,sx,sy,sw,sh,-w*.57,-h*.54,w*1.14,h*1.16);
    g.restore();
    g.save();g.rotate(angle);
    g.drawImage(sheet,sx,sy,sw,sh,-w/2,-h/2,w,h);
    g.restore();
  }
  function brokenMount(g,b,p,o,time,reduced) {
    const sheet=Stages.hull('usa_wear');
    const ford=b.def.id==='usa_ford' && p.index<2;
    const age=Math.max(0,time-(p.brokenAt??-10)), side=o.x<b.x?-1:1;
    const i=p.index*2+(side>0?1:0), r=ford?20:Math.min(13,p.r*.8);
    if (!sheet) return;
    g.save();g.translate(o.x,o.y);g.rotate(b.bank||0);
    g.imageSmoothingEnabled=true;
    breach(g,sheet,i,r,side*.24);
    const cooling=1-smooth((age-.55)/(ford?3.6:1.8));
    if (cooling>0) vent(g,sheet,b,i,r*1.4,time,reduced,cooling*.92,.65*cooling,side);
    g.restore();
  }
  const ignition=[[0],[.46,.91],[.9,.66,1.18]];
  function tear(g,sheet,b,index,time,reduced) {
    const [u,v,r]=seams[b.def.id][index],i=index+b.def.index*3;
    const age=index===b.wear-1?time-b.peelAt:10;
    const side=u<0?-1:1;
    g.save();g.translate(u*b.width,v*b.height);
    breach(g,sheet,i,r,(seed(i+4)-.5)*.67);
    const flare=reduced?0:1-smooth(age/.52);
    const fire=ignition[b.wear-1][index]+flare*.77;
    vent(g,sheet,b,i,r*1.82,time,reduced,fire,.48+.34*Math.min(1,fire),side);
    if (flare>0) {
      // Short-lived spall, ejected once on a threshold crossing.
      const t=age/.52;
      for (let j=0;j<9;j++) {
        const a=seed(j+i*5)*tau;
        const d=r*(.32+t*(1.45+seed(i+j)*2.7));
        const x=d*Math.cos(a),y=d*Math.sin(a)+t*(62*t-21);
        g.save();g.translate(x,y);g.rotate(a+t*9);
        g.globalAlpha*=flare;
        ray(g,-5,0,3,0,3,'#292438');ray(g,-5,-1,2,-1,1.4,j%2?'#ffbd64':'#e0e9f4');
        g.restore();
      }
    }
    g.restore();
  }
  // Each finish follows the contours of the original illustration. All
  // coordinates below are fractions of the hull, measured from top left.
  const finishes={
    usa_blackbird:['#270636','#302f56','#223558',.88],
    usa_nighthawk:['#500f0b','#231421','#181226',.84],
    usa_apache:    ['#321f16','#9e8154','#382d29',.76],
    usa_abrams:    ['#502522','#964435','#2c2b32',.78],
    usa_sub:       ['#146487','#113953','#039caa',.83],
    usa_ford:      ['#365e9a','#638cbc','#122254',.78],
    usa_raptor_mid:['#324754','#aed8dd','#242841',.84],
    usa_raider:    ['#100f21','#291927','#7a2020',.95],
    usa_fury:      ['#761021','#401328','#ef361e',.91],
    usa_f47:       ['#370360','#72518f','#052756',.87],
    usa_af1:       ['#fff2d4','#17223d','#090d23',.93]
  };
  function deployment(b,reduced) {
    if (b.dead || b.cloak || (!finishes[b.def?.id] && !b.def?.orbital)) return 0;
    // Keep a warm hull after the armor sheds. The full finish blooms
    // over it at each combination, then cools back to its hot idle.
    const idle=b.exposed && b.overheatAt!=null ?
      .54*(reduced?1:smooth((b.elapsed-b.overheatAt)/.55)):0;
    if (!b.rage || b.elapsed<b.rage.at || b.elapsed>=b.rage.end) return idle;
    if (reduced) return 1;
    return idle+(1-idle)*smooth((b.elapsed-b.rage.at)/.39)*smooth((b.rage.end-b.elapsed)/.32);
  }
  // The canvas is masked once, including glass, wing edges and any holes.
  // No pixel readback is required in a file:// or offline installation.
  const armor=new WeakMap();
  let transition;
  function finish(id,ship) {
    const [aft,mid,nose,strength]=finishes[id];
    const tile=document.createElement('canvas');
    const w=tile.width=ship.width,h=tile.height=ship.height;
    const c=tile.getContext('2d');
    c.drawImage(ship,0,0);
    c.scale(w,h);
    const wash=c.createLinearGradient(0,0,0,1);
    wash.addColorStop(0,aft);wash.addColorStop(.55,mid);wash.addColorStop(1,nose);
    c.globalCompositeOperation='multiply';c.globalAlpha=strength;
    c.fillStyle=wash;c.fillRect(0,0,1,1);
    c.globalCompositeOperation='overlay';c.globalAlpha=.74;c.drawImage(ship,0,0,1,1);
    c.globalCompositeOperation='screen';c.globalAlpha=1;
    function pool(x,y,rx,ry,tint) {
      c.save();c.translate(x,y);c.scale(rx,ry);
      const grad=c.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,tint);grad.addColorStop(1,tint.slice(0,7)+'00');
      c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
    }
    function edge(color,points) {
      c.beginPath();
      for (const [x,y] of points) c.lineTo(x,y);
      c.closePath();c.fillStyle=color;c.fill();
    }
    for (const sign of [-1,1]) {
      c.save();c.translate(.5,0);c.scale(sign,1);
      switch(id) {
        case 'usa_blackbird':
          pool(.223,.102,.083,.18,'#ff633df0');
          edge('#5ca7ffc9',[[.025,.10],[.123,.412],[.078,.537],[.105,.424]]);
          pool(.212,.32,.028,.25,'#9282fedb');
          break;
        case 'usa_nighthawk':
          edge('#f9933e98',[[.05,.577],[.44,.29],[.336,.413],[.159,.55]]);
          pool(.174,.504,.043,.078,'#ff4f06cf');
          edge('#f5d39677',[[.5,.31],[.42,.441],[.014,.96],[.18,.707]]);
          break;
        case 'usa_apache':
          pool(.182,.421,.13,.17,'#ff7a1c9c');
          pool(.05,.704,.09,.12,'#ed590082');
          edge('#ffce6d80',[[.14,.55],[.5,.51],[.48,.54],[.15,.57]]);
          break;
        case 'usa_abrams':
          // Keep the painted tread blocks dark and the cast turret hot.
          edge('#aaaea635',[[.05,.14],[.23,.19],[.33,.39],[.25,.46],[.27,.31]]);
          pool(.16,.23,.18,.14,'#ff4400bb');
          pool(.34,.53,.054,.23,'#ff9c4680');
          pool(0,.64,.041,.37,'#ff7c13cf');
          break;
        case 'usa_sub':
          pool(.144,.52,.052,.51,'#58fbffe8');
          pool(.07,.88,.16,.22,'#009edd90');
          edge('#97f7fcbc',[[.06,.604],[.265,.57],[.305,.581],[.07,.619]]);
          break;
        case 'usa_ford':
          // Catapult strips follow the perspective of the angled flight deck.
          edge('#6ae9ffbc',[[.098,.31],[.107,.31],[.207,.581],[.166,.581]]);
          pool(.183,.55,.108,.095,'#00ddffce');
          pool(.37,.51,.105,.19,'#318affcd');
          pool(.092,.8,.13,.17,'#2666dd77');
          break;
        case 'usa_raptor_mid':
          edge('#c8e6f668',[[.13,.21],[.52,.3],[.49,.41],[.17,.53]]);
          pool(.41,.455,.21,.2,'#e7faff98');
          pool(.073,.155,.058,.12,'#ffdca094');
          pool(.018,.684,.047,.115,'#ff9719eb');
          break;
        case 'usa_raider':
          // Red reflection hugs the sweeping leading edge. Keep the spine black.
          c.save();c.scale(1,4);
          c.translate(.26,.144);c.rotate(-.36);
          pool(0,0,.33,.033,'#ff2418be');
          c.restore();
          pool(.27,.58,.22,.16,'#f6291181');
          pool(.145,.743,.052,.081,'#ff4517ee');
          break;
        case 'usa_fury':
          edge('#ff4925b0',[[.06,.52],[.48,.43],[.42,.64],[.12,.78]]);
          pool(.212,.214,.047,.22,'#ff6927ff');
          pool(.37,.565,.17,.17,'#ff1f008c');
          break;
        case 'usa_f47':
          pool(.16,.45,.156,.4,sign<0?'#af41ecbb':'#2196ffc9');
          edge(sign<0?'#e0b7ff94':'#bbfaff94',[[.07,.2],[.275,.28],[.45,.42],[.16,.34]]);
          edge('#8674ff73',[[.12,.68],[.18,.46],[.51,.4],[.33,.5]]);
          break;
        case 'usa_af1':
          // Gilded fan nacelles, pale gold along the fuselage, dark navy outboard.
          pool(.034,.39,.064,.43,'#fff2cece');
          pool(.071,.59,.017,.37,'#ffce69f0');
          pool(.367,.624,.056,.085,'#f6a431ba');
          pool(.237,.717,.071,.085,'#ffbf57bc');
          edge('#ffda82c8',[[.08,.66],[.478,.357],[.474,.376],[.08,.69]]);
          break;
      }
      c.restore();
    }
    c.globalCompositeOperation='destination-in';c.drawImage(ship,0,0,1,1);
    return tile;
  }
  function ragePlating(b,ship,amount) {
    if (!amount) return ship;
    if (!armor.has(ship)) armor.set(ship,finish(b.def.id,ship));
    const painted=armor.get(ship);
    if (amount===1) return painted;
    transition??=document.createElement('canvas');
    if (transition.width!==ship.width || transition.height!==ship.height) {
      transition.width=ship.width;transition.height=ship.height;
    }
    const c=transition.getContext('2d');
    c.globalCompositeOperation='copy';c.globalAlpha=1;
    c.drawImage(ship,0,0);
    c.globalCompositeOperation='source-atop';c.globalAlpha=amount;
    c.drawImage(painted,0,0);
    return transition;
  }

  // Nine black-backed light and atmosphere paintings, in a 3x3 sheet.
  // Offsets are in each cell. Anchor points keep blast roots fixed as they swell.
  const artFX={
    dust:[0,0,0,298,298,.5,.5], diesel:[1,0,0,298,298,.97,.965],
    surf:[2,0,0,300,298,.5,.94], steam:[3,0,0,298,298,.94,.94],
    jet:[6,74,0,154,300,.5,.99], prism:[7,0,45,298,186,.5,.51],
    arc:[8,0,0,300,300,.066,.92]
  };
  function stamp(g,sheet,kind,x,y,w,h,alpha,turn=0) {
    if (!sheet || alpha<=0) return;
    const [i,sx,sy,sw,sh,ax,ay]=artFX[kind];
    g.save();g.translate(x,y);g.rotate(turn);
    g.scale(w<0?-1:1,1);w=Math.abs(w);
    g.globalAlpha*=sat(alpha);
    g.drawImage(sheet,(i%3)*300+sx,Math.floor(i/3)*300+sy,sw,sh,-w*ax,-h*ay,w,h);
    g.restore();
  }
  // Behind the hull, in its own banking frame. The contrast is local so
  // terrain elsewhere, hostile rounds and warning lanes retain their colours.
  // Condensation peels off the trailing edges. The bank skews the outer
  // strands first, then the disturbance travels aft and diffuses.
  function vortex(g,w,h,d,t,bank) {
    g.save();g.translate(d*w*.471,-h*.165);
    const len=h*(.58+.065*Math.sin(t*4.8+d)),skew=bank*w*.81;
    const ink=g.createLinearGradient(0,0,0,-len);
    ink.addColorStop(0,'#f6ffffc9');ink.addColorStop(.18,'#c9edff78');
    ink.addColorStop(.55,'#b5d6fc40');ink.addColorStop(1,'#9fcbf900');
    g.strokeStyle=ink;g.lineCap='round';
    for(let i=0;i<7;i++){
      g.beginPath();g.moveTo(0,0);
      for(let j=1;j<=16;j++){
        const u=j/16,a=t*7-u*15+i*.83;
        const spread=(2+i*1.6)*Math.sin(a)*u;
        g.lineTo(d*(spread+w*.085*u*u)+skew*u,-u*len);
      }
      g.save();g.globalAlpha*=i?.21:.78;g.lineWidth=i?1+i*.86:1.2;g.stroke();g.restore();
    }
    g.restore();
  }
  function bowSpray(g,w,h,t) {
    // The bow splits the water. Two low wakes follow the hull's waterline.
    for(const d of [-1,1]) {
      g.save();g.scale(d,1);g.translate(0,h*.475);
      const foam=g.createLinearGradient(0,0,w*.54,0);
      foam.addColorStop(0,'#f0ffef96');foam.addColorStop(.28,'#94e8fe80');
      foam.addColorStop(.7,'#5dc5fc47');foam.addColorStop(1,'#4594dd00');
      for(let k=0;k<5;k++){
        const u=(t*.78+k*.2)%1;
        g.save();g.globalAlpha*=Math.sin(Math.PI*u);
        g.strokeStyle=foam;g.lineWidth=2+6*u;
        g.beginPath();g.moveTo(0,h*u*.064);
        g.bezierCurveTo(w*.07,h*(.016+u*.13),w*.34,-h*(.37-u*.13),w*.54,-h*(.32-u*.27));
        g.stroke();g.restore();
      }
      for(let i=0;i<49;i++){
        const u=(seed(i+54*d)+t*(.41+.32*seed(i)))%1;
        const x=u*w*.49, y=h*(.012-u*.45+u*u*.23)-Math.sin(Math.PI*u)*seed(i+712)*13;
        g.save();g.globalAlpha*=Math.sin(u*Math.PI)*.8;
        ray(g,x,y,x+2+8*seed(i+18),y-1.5,1.4,foam);g.restore();
      }
      g.restore();
    }
  }
  function rageWake(g,b,reduced,amount,s={}) {
    if (!amount) return;
    const {width:w,height:h}=b, id=b.def.id, sheet=Stages.hull('usa_rage');
    const t=reduced?.92:b.elapsed-(b.rage?.at??b.overheatAt);
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    g.imageSmoothingEnabled=true;g.globalAlpha*=amount;
    // Air, water and dust take their ambient colour from the stage beneath.
    const dark=!!s.night || s.weather==='Night';
    g.save();g.globalAlpha*=dark?.38:.66;g.scale(w*.92,Math.max(h*.91,w*.47));
    const shade=g.createRadialGradient(0,0,.16,0,0,1);
    shade.addColorStop(0,'#040616cc');shade.addColorStop(.61,'#0b071d87');shade.addColorStop(1,'#07081900');
    g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore();
    g.globalCompositeOperation='screen';
    g.globalAlpha*=dark?.72:s.weather==='Rain'?.81:1;
    switch(id) {
      case 'usa_blackbird':
        if (!b.parts[2].dead) for (const d of [-1,1]) {
          const lift=.21+.048*Math.sin(24*t+d);
          stamp(g,sheet,'jet',d*w*.216,-h*.395,w*.15,h*lift,.93);
          stamp(g,sheet,'prism',d*w*.216,-h*.403,w*.3,h*.08,.74,-.025*d);
        }
        break;
      case 'usa_nighthawk':
        for (const d of [-1,1]) {
          const sweep=.5+.5*Math.sin(7*t);
          stamp(g,sheet,'prism',d*w*(.16+.14*sweep),-h*(.07+.10*sweep),
            w*.49,h*.09,.67,d*-.58);
        }
        break;
      case 'usa_apache':
        for(let i=0;i<2;i++) {
          const u=(t*.64+i*.5)%1, span=w*(1.35+u*.96);
          stamp(g,sheet,'dust',0,9,span,span,Math.sin(u*Math.PI)*.78,t*1.8+i*2.37);
        }
        break;
      case 'usa_abrams':
        for (const d of [-1,1]) {
          const pressure=.9+.1*Math.sin(19*t+d);
          stamp(g,sheet,'diesel',d*w*.32,-h*.29,-d*w*.58*pressure,h*.41*pressure,.88,.21*d);
          stamp(g,sheet,'dust',d*w*.46,-h*.08,w*.89,h*.86,.37,d*t);
        }
        break;
      case 'usa_sub':
        for(let j=0;j<3;j++) {
          const u=(t*.68+j/3)%1;
          stamp(g,sheet,'surf',0,h*(.57-.055*u),w*(1.07+1.1*u),h*(.72+.29*u),Math.sin(Math.PI*u)*.92);
        }
        break;
      case 'usa_ford':
        bowSpray(g,w,h,t);
        break;
      case 'usa_raptor_mid':
        for (const d of [-1,1]) {
          vortex(g,w,h,d,t,b.bank||0);
          if (!b.parts[2].dead) stamp(g,sheet,'jet',d*w*.055,-h*.34,w*.14,h*(.36+.036*Math.sin(t*18)),.94);
        }
        break;
      case 'usa_raider':
        // Thin condensation sheets separate at the two wingtip lights,
        // then shear aft in the wind. Keep the belly clear for the bays.
        for (const side of [-1,1]) {
          g.save();g.translate(side*w*.477,-h*.208);
          const bankWind=(s.weather==='Rain'?-.11:0)-side*.14;
          stamp(g,sheet,'steam',0,0,side*w*.077,h*(.49+.067*Math.sin(t*6+side)),
            s.weather==='Rain'?.36:.21,bankWind);
          const pale=g.createLinearGradient(0,0,0,-h*.72);
          pale.addColorStop(0,'#f6f7ff99');pale.addColorStop(.42,'#ccd9ef38');
          pale.addColorStop(1,'#b5c4e800');
          g.strokeStyle=pale;g.lineCap='round';
          for (let i=0;i<4;i++) {
            const wind=h*(.052*Math.sin(t*3.6+side+i)+(s.weather==='Rain'?-.085:0));
            g.lineWidth=i?2+i*1.55:1.24;
            g.globalAlpha=amount*(i?.16:.83);
            g.beginPath();g.moveTo(0,0);
            g.bezierCurveTo(0,-h*.21,wind,-h*.32,side*w*.032+wind,-h*.76);g.stroke();
          }
          g.restore();
        }
        break;
      case 'usa_fury':
        // Repeated silhouettes are a fading slipstream, not extra targets.
        for (let j=0;j<3;j++) {
          const u=(t*.95+j/3)%1;
          g.save();g.globalAlpha*=.34*(1-u);
          g.drawImage(Stages.hull(id),-w*.5,-h*(.5+u*.38),w,h);
          g.restore();
        }
        if (!b.parts[2].dead) stamp(g,sheet,'jet',0,-h*.31,w*.25,h*(.66+.08*Math.sin(t*28)),1);
        break;
      case 'usa_f47':
        for (const d of [-1,1]) {
          if (!b.parts[2].dead) stamp(g,sheet,'prism',d*w*.122,-h*.293,w*.43,h*.27,.79,Math.PI/2);
        }
        break;
      case 'usa_af1':
        // Disturb the existing air or orbital light only behind live engines.
        for (const p of b.parts.slice(0,3)) if (!p.dead) for (const o of p.ports) {
          const x=o.x-b.x,y=o.y-b.y,side=Math.sign(x);
          const wind=s.weather==='Rain'?-.13:0;
          const u=.89+.09*Math.sin(t*5+side);
          stamp(g,sheet,'steam',x,y,side*w*.25,h*.48*u,.47,side*.17+wind);
          for (let j=0;j<3;j++) {
            const v=(t*.71+j/3)%1;
            g.save();g.globalAlpha*=Math.sin(v*Math.PI)*.7;
            const dx=(side*(.057+.075*j)+wind)*w;
            const color=s.weather==='Dawn'?'#ffdc81':'#ebc2ff';
            const px=x+dx*v*v,py=y-v*h*.58;
            ray(g,px,py,px+dx*v*.13,py-h*.043,1.5,color);
            g.restore();
          }
        }
        break;
    }
    g.restore();
  }
  // Charge peaks use the same offsets as the corresponding rage salvo.
  function rageDetail(g,b,reduced,amount,s={}) {
    if (!amount) return;
    const sheet=Stages.hull('usa_rage'),{width:w,height:h}=b,id=b.def.id;
    const t=reduced?.92:b.elapsed-(b.rage?.at??b.overheatAt);
    const beat=(at,span)=>b.rage?smooth(1-Math.abs(t-at)/span):0;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    g.globalAlpha*=amount;g.globalCompositeOperation='screen';g.imageSmoothingEnabled=true;
    switch(id) {
      case 'usa_apache': {
        // Backlight the original cockpit behind the sweeping rotor.
        heat(g,0,h*.21,w*.22,.76);
        for(const h of s.hazards || []) {
          if (h.kind!=='rocket' || !h.full || h.fired || h.mount.dead) continue;
          const kick=smooth(1-Math.abs(h.warn-h.flight)/.18);
          if (kick) heat(g,h.x0-b.x,h.y0-b.y,41,.97*kick);
        }
        break;
      }
      case 'usa_abrams': {
        const m=window.IronGame.Campaign.tankGun(b);
        const pressure=.42+.56*beat(.91,.62);
        g.translate(m.pivotX-b.x,m.pivotY-b.y);g.rotate(-m.angle);g.scale(m.k,m.k);
        heat(g,0,13,88,pressure*.8);
        const length=179-m.recoil;
        const hot=g.createLinearGradient(-11,0,11,0);
        hot.addColorStop(0,'#ff260000');hot.addColorStop(.34,'#ff4b00ec');hot.addColorStop(.52,'#ffdc81');
        hot.addColorStop(.84,'#f5220088');hot.addColorStop(1,'#ff1d0000');
        g.fillStyle=hot;g.globalAlpha*=pressure;
        g.fillRect(-11,19,22,length-21);
        heat(g,0,length-6,53,.82);
        break;
      }
      case 'usa_sub': {
        // The pressure front sweeps from the bow to the rudder.
        const u=(t*.81)%1;
        stamp(g,sheet,'surf',0,h*(.52-.66*u),w*(.91+.28*u),h*.48,.78*Math.sin(u*Math.PI));
        stamp(g,sheet,'surf',0,h*.515,w*.85,h*.59,.82);
        break;
      }
      case 'usa_ford':
        for(const p of b.parts.slice(0,2)) {
          if (p.dead) continue;
          const d=p.index?1:-1, x=p.x-b.x,y=p.y-b.y;
          const charge=beat(1.18,.45)+beat(2.13,.45);
          // Vent briefly from the outboard cooling rail after the pulse.
          const vent=beat(1.47,.42)+beat(2.45,.5);
          if (vent) for(let j=0;j<7;j++){
            const u=(t*1.75+j/7)%1, drift=s.weather==='Rain'?-22:3;
            mistPuff(g,x+d*(17+u*9)+u*drift,y-2-u*(17+17*seed(j)),4+u*11,
              vent*.25*Math.sin(u*Math.PI));
          }
          const m=window.IronGame.Campaign.fordMuzzle(p);
          stamp(g,sheet,'prism',m.x-b.x,m.y-b.y,71+42*charge,36,.46+.48*charge);
        }
        break;
      case 'usa_raptor_mid':
        for (const d of [-1,1]) {
          // A thin sheet over the leading edge dissolves before the canopy.
          g.save();g.scale(d,1);
          const lift=.5+.5*Math.sin(6*t+1.1*d);
          const fog=g.createLinearGradient(w*.31,h*.085,w*.23,-h*.16);
          fog.addColorStop(0,'#e0f6ff00');fog.addColorStop(.17,'#d4efff60');fog.addColorStop(1,'#eefbff00');
          g.globalAlpha*=(s.weather==='Rain'?.66:.45)+lift*.23;
          g.beginPath();g.moveTo(w*.137,h*.155);g.lineTo(w*.482,-h*.102);
          g.quadraticCurveTo(w*.39,-h*(.27+.08*lift),w*.158,-h*.18);
          g.closePath();g.fillStyle=fog;g.fill();g.restore();
        }
        break;
      case 'usa_raider':
        // A hot reflection stays inside the wing, never over the sky.
        // The actual moving doors and release lights are drawn by armament.
        for (const d of [-1,1]) {
          g.save();g.scale(d,1);
          const u=(.71*t+(d+1)*.12)%1;
          const edge=g.createLinearGradient(w*.115,0,w*.46,0);
          edge.addColorStop(0,'#fff3c600');
          edge.addColorStop(.09+u*.82,'#ffad4fc9');
          edge.addColorStop(1,'#fc5e2600');
          ray(g,w*.115,h*.323,w*.46,-h*.125,1.5,edge);g.restore();
        }
        break;
      case 'usa_fury':
        for(const d of [-1,1]) {
          if (b.parts[d<0?0:1].dead) continue;
          const surge=beat(1.06+(d>0?.09:0),.25)+beat(1.59+(d>0?.09:0),.25)+beat(2.12+(d>0?.09:0),.25);
          stamp(g,sheet,'jet',w*.45*d,h*.003,d*w*.079,h*(.42+.11*surge),.79,d*.07);
        }
        break;
      case 'usa_f47': {
        const charge=beat(1,.39)+beat(1.54,.33)+beat(2.12,.46);
        const y=b.parts[3].y-b.y;
        for (const d of [-1,1]) {
          const u=smooth((t*1.8)%1), x=d*w*.0215;
          ray(g,x*1.31,-.015*h,x,y-8,2,'#5fbeffab');
          ray(g,x*(1.3-.3*u),h*.32*u,x*(1.24-.3*u),h*(.32*u+.055),2.8,'#cdfbff');
        }
        stamp(g,sheet,'prism',0,y,w*(.11+.22*charge),h*(.11+.16*charge),.55+.38*charge);
        break;
      }
      case 'usa_af1': {
        // Arc between surviving engines and the central command seal.
        const core=b.parts[3];
        for(const d of [-1,1]) {
          const outer=b.parts[d<0?0:1], inner=b.parts[2];
          const flare=.62+.28*Math.sin(8*t+d);
          const connect=(a,c,phase)=>{
            const dx=c.x-a.x,dy=c.y-a.y,len=Math.hypot(dx,dy);
            const pulse=.51+.29*Math.sin(t*17+phase)+.2*Math.sin(t*31-phase);
            // The stroke runs from lower left to upper right on the sheet.
            const angle=.4+.35*pulse;
            g.save();g.translate(a.x-b.x,a.y-b.y);g.rotate(Math.atan2(dy,dx));
            g.scale(1,Math.sin(15*t+phase)>0?1:-1);
            stamp(g,sheet,'arc',0,0,len*Math.cos(angle)/.856,len*Math.sin(angle)/.86,.51+.48*pulse,angle);
            g.restore();
          };
          const nozzle=inner.ports[d<0?0:1];
          if (!inner.dead) connect(core,nozzle,d*2);
          if (!outer.dead) connect(inner.dead?core:nozzle,outer,d*5);
          if (!inner.dead) heat(g,nozzle.x-b.x,nozzle.y-b.y,32,flare);
          if (!outer.dead) heat(g,outer.x-b.x,outer.y-b.y,28,1-flare*.49);
        }
        heat(g,0,core.y-b.y,54,.58+.36*beat(2.48,.42));
        break;
      }
    }
    g.restore();
  }
  function battleWear(g,b,time,reduced) {
    if (!seams[b.def.id] || b.cloak || b.dead || !b.wear) return;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    const sheet=Stages.hull('usa_wear');
    g.imageSmoothingEnabled=true;
    if (sheet) for(let i=0;i<b.wear;i++) tear(g,sheet,b,i,time,reduced);
    g.restore();
  }

  function terrainScars(g,s) {
    for (const m of s.surfaceMarks) {
      const t=s.time-m.at, r=m.r;
      g.save();g.translate(m.x,m.y+s.scroll);g.scale(1,.74);g.rotate(seed(m.x)*tau);
      g.globalAlpha=.86;
      for(let j=0;j<28;j++) {
        const a=j*2.4,d=r*(.94+.6*seed(j));
        ray(g,0,0,d*Math.cos(a),d*Math.sin(a),2+j%4,'#291520bb');
      }
      const pit=g.createRadialGradient(0,0,0,0,0,r);
      pit.addColorStop(0,'#100f18');pit.addColorStop(.69,'#211b27');
      pit.addColorStop(.9,'#473032');pit.addColorStop(1,'#221719');
      torn(g,m.x,r);g.fillStyle=pit;g.fill();
      g.lineWidth=3;g.strokeStyle='#3f2925';g.stroke();
      for(let i=0;i<74;i++){
        const a=i*2.4,d=r*(.47+.86*seed(i+m.x)),q=seed(i+9)*.17;
        const x=d*Math.cos(a),y=d*Math.sin(a);
        ray(g,x,y,x*(1+q),y*(1+q),1+seed(i+22)*3,i%4===0?'#94674b':'#130f18');
      }
      heat(g,0,0,1.12*r,.45*Math.max(0,1-t*1.5));
      if (!s.reduced) for(let i=0;i<16;i++){
        const a=2.4*i,d=r*(.66+.28*seed(i+1));
        g.fillStyle=i%3?'#733d29':'#f88537';
        g.fillRect(d*Math.cos(a),d*Math.sin(a),1+i%4,2);
      }
      g.restore();
    }
  }
  let steamTile;
  function mistPuff(g,x,y,r,opacity) {
    if (!steamTile) {
      steamTile=document.createElement('canvas');
      steamTile.width=steamTile.height=72;
      const c=steamTile.getContext('2d');
      // A feathered, uneven silhouette to break up overlapping plumes.
      for(let i=0;i<23;i++){
        const a=2.4*i, d=seed(i+3)*17, size=10+seed(i+6)*9;
        const px=36+Math.cos(a)*d,py=36+Math.sin(a)*d;
        const p=c.createRadialGradient(px,py,0,px,py,size);
        p.addColorStop(0,'#e2f5ff73');p.addColorStop(1,'#b7e6ff00');
        c.fillStyle=p;c.fillRect(px-size,py-size,size*2,size*2);
      }
    }
    g.save();g.globalAlpha*=opacity;
    g.drawImage(steamTile,x-r*1.4,y-r,2.8*r,2*r);g.restore();
  }
  function seaWake(g,s) {
    const wind=s.weather==='Rain'?-34:9;
    g.save();g.imageSmoothingEnabled=true;
    for(const v of s.vapor) {
      const u=(s.time-v.at)/.67;
      if (u<0 || u>=1) continue;
      const y=v.y+(s.scroll-v.scroll)*.48, phase=seed(v.x+v.at);
      g.save();g.globalAlpha=.59*(1-u);
      g.beginPath();g.ellipse(v.x,y,3+u*25,2+u*6,-.11,phase*4,phase*4+4.8);
      g.strokeStyle='#dfffff';g.lineWidth=1.7-u;g.stroke();g.restore();
      if (s.reduced) continue;
      for(let j=0;j<2;j++) {
        const dx=u*(wind+(seed(j+v.x+v.y)-.5)*39)+u*6*Math.sin(phase*6+5*u);
        const lift=u*(19+seed(v.y+j)*41);
        mistPuff(g,v.x+dx,y-lift,6+u*(16+j*9),.48*(1-u)*smooth(u*9));
      }
    }
    g.restore();
  }
  // Project short-lived light onto the already painted terrain and hulls.
  // Enemy projectiles, hazard lines and readouts are composited afterwards.
  function lightSpill(g,s) {
    if (s.map.code!=='USA') return;
    const scale=s.reduced?.18:1;
    let budget=7;
    for(let i=s.effects.length-1;i>=0 && budget;i--) {
      const f=s.effects[i];
      if (f.kind!=='detonation' && !(f.kind==='burst' && f.size>25)) continue;
      const u=1-f.life/f.duration;
      if(u>.54)continue;
      heat(g,f.x,f.y,Math.min(198,f.size*2.2),scale*.72*(1-u/.54)**2);
      budget--;
    }
    for(const h of s.hazards) if (h.fired && !h.line && h.kind!=='carrier' && h.radius>24)
      heat(g,h.x1,h.y1,h.radius*2.37,scale*.64*h.life/(h.duration||.3));
    for (const c of s.skills) if (c.id==='strike' && c.blast)
      heat(g,c.impact.x,c.impact.y,c.radius*1.56,scale*.77*sat(1-(c.elapsed-.34)/.42));
    const b=s.falling||s.wreck?.boss;
    if (b && !b.def.joint) {
      const t=s.wreck?.age??s.clock;
      const pulse=Math.max(0,1-Math.abs(t-D.finishAt(b.def))/.56);
      const source=b.def.raid && !b.def.orbital?lossCenter(b,t,s.reduced):b;
      heat(g,source.x,source.y,Math.min(385,b.width*1.32),(.17+.73*pulse)*scale);
    }
  }

  return {course,sequence,interceptSky,interceptHull,strikeCamera,hatch,raidImpact,flightBadge,installed,armament,muzzle,runwayDamage,deployment,ragePlating,rageWake,rageDetail,battleWear,brokenMount,terrainScars,seaWake,lightSpill,pressure,blast,whiteout,payload,submarine,stealth,apache,rotorShade,tank,signatures,title,remains,explode,shake,depart,fade,approach,fireball};
})(window.IronGame);
