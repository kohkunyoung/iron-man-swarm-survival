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
    const size=Math.min(80,D.WIDTH*.135);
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
    g.fillText(s.map.code+'  /  0'+(s.encounter+1)+' OF 04',0,-size*.8);
    g.font='400 '+size+'px "Russo One",sans-serif';
    const metal=g.createLinearGradient(0,-size*.4,0,size*.44);
    for (const [stop,c] of [[0,'#ffffff'],[.47,'#d3f3ff'],[.51,'#87afcf'],[1,'#ffffff']]) metal.addColorStop(stop,c);
    g.lineWidth=6; g.strokeStyle='#061626'; g.strokeText(s.sector.title,0,2);
    g.fillStyle=metal; g.fillText(s.sector.title,0,0);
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
    const t=s.wreck.age, force=10*pulse(t);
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
  function sink(g,ship,w,h,t,reduced,def,roll) {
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
  function fracture(g,ship,w,h,t,def,reduced,tilt) {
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
  function remains(g,b,t,reduced) {
    const ship=Stages.hull(b.def.id);
    if (!ship || t>=1) return;
    const w=b.width||(b.exposed?252:296), h=b.height||(b.exposed?178:210);
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    const def=b.def,{kind,medium,index}=def,dir=b.roll || (index%2?-1:1);
    g.save();
    if (medium==='sea') sink(g,ship,w,h,t,reduced,def,b.roll);
    else fracture(g,ship,w,h,t,def,reduced,b.roll);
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
    const center=b.mid?b:b.parts[3];
    g.save();g.translate(center.x,center.y+(b.mid?32:0));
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
  function explode(g,s) {
    const {boss:b,age:t}=s.wreck;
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
  function runwayDamage(g,s) {
    for (const {side,x,head,at} of s.arrival.towers || []) {
      const t=s.clock-at, wind=smooth((t+.43)/.43);
      // Short flex at the footing, shear at the crossbar, then a free fall.
      const flex=side*(wind*.023+Math.sin(25*t)*wind*.012+
        (t>0?.1*Math.exp(-4*t)*Math.sin(19*t):0));
      g.save();g.translate(x,head);
      g.globalAlpha=smooth(s.clock/.28)*(1-smooth((s.clock-2.85)/.34));
      g.translate(0,68);g.rotate(flex);g.translate(0,-68);
      g.drawImage(mastPart(side,false),-40,-6,80,100);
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
      g.drawImage(mastPart(side,true),-40,-84,80,90);
      if (side>0) {
        for(let j=0;j<2;j++) for(let i=0;i<4;i++) {
          if (t>.025+(.022*i+.043*j)) continue;
          const x=i*13-19.5,y=j*13-54;
          circle(g,x,y,7,'#ffbe3659');circle(g,x,y,4,'#ffa626');
          circle(g,x,y,3,'#fff7bb');ray(g,x-2,y-1,x+2,y-1,1.4,'#ffffff');
        }
      }
      if (t<.06) {
        circle(g,0,-75,6,'#f3231e88');circle(g,0,-75,3,s.clock%.5>.2?'#fff49a':'#ff4138');
      }
      g.restore();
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
            dust.addColorStop(0,'#f8cf92');dust.addColorStop(1,'#bf794700');
            g.globalAlpha=.79*(1-a);circle(g,px,py,r,dust);
          }
        }
        g.globalAlpha=smooth(s.clock/.28)*(1-smooth((s.clock-2.85)/.34));
        const count=s.reduced?6:29;
        for (let i=0;i<count;i++) {
          const age=t/(.5+seed(i)*.56);
          if (age>1) continue;
          const vx=side*(seed(i+26)*2-1.44)*117, vy=52+seed(i+9)*125;
          const px=vx*age,py=age*(259*age-vy);
          g.save();g.translate(px,py);g.rotate(age*i);
          g.globalAlpha*=1-age*age;
          if(i%4===1) circle(g,0,0,6+age*17,'#59424588');
          else {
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
    runwayDamage(g,s);
    const sx=x+7+W*.21*bank*(1-sweep)-bank*27*sweep;
    const sy=y+18+(reduced?0:105*(1-settle))-(y+245)*(1-sweep);
    const size=1+.24*bank;
    if (ship) {
      const dark=smooth(t/.42);
      if (!reduced) {
        // Warm dust catches the projected blades over the dark Nevada runway.
        const pool=g.createRadialGradient(sx,sy,9,sx,sy,w*1.42);
        pool.addColorStop(0,'#ffc2717a');pool.addColorStop(.64,'#ffa94c47');pool.addColorStop(1,'#d5743300');
        g.save();g.globalAlpha=bank*dark;circle(g,sx,sy,w*1.42,pool);g.restore();
      }
      g.save();g.translate(sx,sy);g.rotate(angle);
      shadow(ship,0,0,w*size,h*size,(.50+.21*bank)*smooth((t-.20)/.62));
      g.restore();
      rotorShade(g,sx,sy,w*size,s.time+angle/13,dark*(.22+.64*(1-settle)),bank);
      if (!reduced) {
        g.save();g.translate(sx,sy);
        const strength=smooth((t-.45)/.98)*(1-settle);
        for (let i=0;i<43;i++) {
          const p=(seed(i)+t*.82)%1,a=i*2.4+.52*p;
          const r=w*(.32+1.14*p),px=Math.cos(a)*r,py=Math.sin(a)*r*.69;
          g.globalAlpha=Math.sin(p*Math.PI)*.51*strength;
          const cloud=g.createRadialGradient(px,py,0,px,py,22+48*p);
          cloud.addColorStop(0,i%2?'#e0a462':'#ffe2a7');
          cloud.addColorStop(1,'#e7ba8500');
          circle(g,px,py,22+48*p,cloud);
          ray(g,px,py,px+Math.cos(a)*13,py+Math.sin(a)*9,2,'#fff1b3');
        }
        g.restore();
      }
      if (approach>0) {
        g.save();g.translate(cx,cy);g.rotate(angle);
        g.scale(scale,scale);
        g.globalAlpha=smooth((t-.88)/1.20);
        apache(g,{x:0,y:0,width:w,height:h,age:approach*1.15},ship,s.time,reduced);
        g.restore();
      }
    }
    Entrance.nameplate(g,s,W,Math.max(D.HEIGHT*.59,y+h/2+96),smooth((t-1.12)/.30));
  }

  // Render the final pose at exactly the same location as the first live frame.
  function approach(g,s,shadow) {
    const t=s.clock, W=D.WIDTH, H=D.HEIGHT, x=W/2;
    const boss=D.BOSSES[s.waveSeed], ship=Stages.hull(boss.id);
    const {width:w,height:h,top}=window.IronGame.Campaign.geometry(boss.pattern);
    const y=top+Math.sin(1.15*1.6)*8;
    if (boss.pattern==='longbow') {
      Stages.draw(g,s);
      longbow(g,s,shadow,ship,w,h,y);
      return;
    }
    const tank=boss.pattern==='cannon', sea=boss.pattern==='carrier';
    const impact=tank ? (1-smooth((t-2.52)/.65))*(.4+.6*Math.cos(t*8)**2)*4 :
      sea ? 7*Math.exp(-Math.abs(t-1.52)*3) : (t<2?0:10*Math.exp(-Math.abs(t-2.14)*4));
    g.save();
    if (!s.reduced) {
      g.translate(impact*Math.cos(93*t),impact*Math.sin(119*t));
      g.translate(x,H/2); g.scale(1+2*impact/W,1+2*impact/H); g.translate(-x,-H/2);
    }
    Stages.draw(g,s);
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
      g.restore();
      spray(g,t,surface-7,x,w,s.reduced,1);
    } else if (!sea && !tank) {
      if (t<3.26) bunker(g,s);
      if (ship && t>=2.72) {
        const u=smooth((t-2.72)/2.78), cy=-h*.6+(y+h*.6)*u;
        const phase=sat((t-3.41)/1.18);
        shadow(ship,x+7,cy+44+95*(1-u),w,h,.76*u*phase);
        materialize(g,ship,x,cy,w,h,phase,s.reduced);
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
    g.globalAlpha=.11+.75*u;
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
        g.fillStyle='rgba(255,184,106,'+(.24*(1-v)*(1-.62*rise))+')';
        circle(g,dx,dy,5+14*v,g.fillStyle);
      }
    }
    g.drawImage(ship,-w/2,-h/2,w,h);
    const open=fall?0:deployment(b,reduced);
    unfold(g,b,reduced,open);
    // The radar dome sits above the spinning rotor, at the sprite's center.
    g.save();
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
    g.drawImage(ship,208,346,96,70,-w*.094,-h*.05,w*.188,h*.091);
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
  function tank(g,b,ship,shadow=false,open=0,reduced=false) {
    const {pivotX,pivotY,angle,k,x,y,recoil}=window.IronGame.Campaign.tankGun(b);
    // Reuse the hull armor below the turret to cover the stowed barrel.
    g.save();g.translate(pivotX,pivotY);g.scale(k,k);
    g.drawImage(ship,0,0,254,324,-126,-207,254,324);
    g.drawImage(ship,86,231,19,93,-15,24,31,93);
    if (open) {
      g.save();g.scale(1/k,1/k);g.translate(b.x-pivotX,b.y-pivotY);
      unfold(g,b,reduced,open);g.restore();
    }
    g.rotate(-angle);
    if (open) {
      g.save();g.globalAlpha*=open;
      for (const d of [-1,1]) {
        const offset=d*(11+8*open);
        ray(g,offset,12,offset,140-recoil,17,'#0b0f1b');
        ray(g,offset,13,offset,136-recoil,12,'#555c6b');
        for (let j=0;j<7;j++)ray(g,offset,19+j*15-recoil,offset,28+j*15-recoil,7,'#ff8f1a');
      }
      g.restore();
    }
    g.beginPath();
    g.moveTo(-18,-4);g.lineTo(18,-4);g.lineTo(12,58);g.lineTo(12,186);
    g.lineTo(-12,186);g.lineTo(-12,58);g.closePath();g.clip();
    const kick=b.kick||0;
    g.drawImage(ship,108,203,36,190,-18,-4,36,190-recoil);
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

  function bomb(g,x,y,h) {
    const art=Stages.hull('usa_bomb');
    const tail=g.createLinearGradient(x,y-h*1.9,x,y);
    tail.addColorStop(0,'#ffedbc00'); tail.addColorStop(.66,'#ffecca9e');tail.addColorStop(1,'#ff1a55');
    g.fillStyle=tail;g.fillRect(x-4,y-h*1.9,8,h*1.82);
    if (art) g.drawImage(art,x-h*.19,y-h,h*.38,h);
    circle(g,x,y,4,'#fff6be');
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
  // The target is fixed at lock-on. Walk backwards along the same parabola
  // for a short exhaust trail without drawing a line across the playfield.
  function payload(g,h,reduced) {
    const {x1:x,y1:y,radius:r,travel:u}=h;
    const shell=h.kind==='shell'||h.direct,wet=h.kind==='torpedo';
    g.save();
    if (h.fired) {
      g.translate(x,y);
      blast(g,(1-h.life/.29)*.72,r,wet,reduced);
      circle(g,0,0,r,'#ff125d',2);
      g.restore();return;
    }
    const lock=h.launched?1:1-h.warn/h.maxWarn;
    circle(g,x,y,r,'#ff063029');
    circle(g,x,y,r,'#4e0b39',4);
    circle(g,x,y,r,'#ff3d70',2);
    circle(g,x,y,r*(1-u),'#fff2cb',1);
    for (const k of [-1,1]) {
      ray(g,x+k*(r+6),y,x+k*(r-9),y,3,'#ff1154');
      ray(g,x,y+k*(r+6),x,y+k*(r-9),3,'#ff1154');
    }
    if (h.fragments) {
      for (let i=0;i<h.fragments;i++) {
        const a=2*Math.PI*i/h.fragments+.15;
        ray(g,x+r*Math.cos(a),y+r*Math.sin(a),x+(r+8)*Math.cos(a),y+(r+8)*Math.sin(a),2,'#ff6286');
      }
    }
    if (h.direct && !h.launched) {
      const aligned=h.warn<.38;
      g.setLineDash([6,9]);g.lineDashOffset=lock*27;
      ray(g,h.x0,h.y0,x,y,aligned?2.3:1.5,aligned?'#ff3c68':'#ffe5bb70');
      g.setLineDash([]);
    }
    if (h.kind==='hellfire' || h.bend) {
      // The quadratic path is identical to the traced missile and collision sweep.
      g.save();g.setLineDash([6,7]);
      g.beginPath();g.moveTo(h.x0,h.y0);
      g.quadraticCurveTo((h.x0+x)/2+2*h.bend,(h.y0+y)/2-2*h.arc,x,y);
      g.strokeStyle=h.launched?'#ff769360':'#ff95aaaa';g.lineWidth=2;g.stroke();
      g.restore();
    }
    if (!h.launched) {
      circle(g,h.x0,h.y0,4+9*lock,'#ff1965',2);
      circle(g,h.x0,h.y0,2+3*lock,'#fffbdb');
    } else {
      if (!reduced) for (let i=1;i<=16;i++) {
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
      if (h.kind==='glide') {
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
        circle(g,0,0,9,'#552031');circle(g,0,0,7,'#ff9b37');
      } else {
        const height=wet?69:55;
        g.drawImage(sheet,wet?1024:512,0,512,1024,-height/4,-height/2,height/2,height);
      }
      circle(g,0,0,8,'#ff1154',3);
      circle(g,0,0,4,'#fffbd9');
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
    if (!fall) unfold(g,b,reduced,deployment(b,reduced));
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
  function rupture(g,h,t,reduced) {
    const {x0:x,y0:y,x1:xx,y1:yy,radius:r}=h;
    if (!h.fired) {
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
  function heavy(g,h,t,reduced) {
    const {x1:x,y1:y,x0:ox,y0:oy,radius:r}=h;
    const wet=['wake','deck'].includes(h.kind), plasma=h.kind==='storm' || h.kind==='sonic';
    if (h.line) {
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
    if (!h.fired) {
      g.globalAlpha=h.warn>1.53?.49:1;
      circle(g,x,y,r,'#f206462a');
      circle(g,x,y,r,'#350629',5);circle(g,x,y,r,D.THREAT,3);
      const a=sat(h.warn/1.18);
      g.beginPath();g.arc(x,y,r-4,-Math.PI/2,tau*(a-.25));
      g.strokeStyle='#ffeede';g.lineWidth=2;g.stroke();
      if (h.link) {
        const u=sat(1-h.warn/.29);
        ray(g,h.link.x,h.link.y,x,y,1.5,'#ff6e56a6');
        if(u)circle(g,h.link.x+(x-h.link.x)*u,h.link.y+(y-h.link.y)*u,5,'#fff9d6');
        return;
      }
      for(let i=0;i<4;i++){
        const a=i*tau/4+t;
        ray(g,x+Math.cos(a)*r*.73,y+Math.sin(a)*r*.73,x+Math.cos(a)*(r+6),y+Math.sin(a)*(r+6),3,'#ff5275');
      }
      const big=h.main,v=sat(1-h.warn/h.flight);
      if(big) {
        const angle=Math.atan2(y-oy,x-ox);
        if(!v) {
          g.setLineDash([12,7]);ray(g,ox,oy,x,y,2,'#fff0ca');g.setLineDash([]);
          circle(g,ox,oy,26*t,'#fc651560');circle(g,ox,oy,8*t,'#fff8a3');
        } else {
          Stages.strip(g,3,v,ox,oy,157,197,angle-Math.PI/2,'heavyFX');
        }
      }
      if (v) {
        const bend=h.bend||0, arc=h.kind==='deck'?140:h.kind==='carpet'?80:0;
        const point=u=>[ox+(x-ox)*u+4*bend*u*(1-u),oy+(y-oy)*u-4*arc*u*(1-u)];
        const [px,py]=point(v);
        for(let i=0;i<(reduced?3:10);i++) {
          const q=Math.max(0,v-.026*i),[xx,yy]=point(q);
          const [lx,ly]=point(Math.max(0,q-.026));
          ray(g,xx,yy,lx,ly,(big?25:12)*(1-i/11),wet?'#b6efff9a':plasma?'#ff93f293':'#ff903ec9');
          ray(g,xx,yy,lx,ly,Math.max(1,6-i),'#fff8c4');
        }
        if(h.kind==='carpet' && Stages.hull('usa_bomb')) bomb(g,px,py,70);
        else {
          circle(g,px,py,big?13:8,'#ff114c');
          circle(g,px,py,big?8:5,'#fffed2');
        }
      }
    } else {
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
  function signatures(g,s) {
    for (const h of s.hazards) {
      if (!h.signature || h.pending) continue;
      const {x1:x,y1:y,radius:r}=h;
      const t=sat(h.fired?1-h.life/h.duration:1-h.warn/h.maxWarn);
      g.save();
      if (h.kind==='ion' && s.boss?.def.id==='usa_ford') fordBeam(g,h,t,s.reduced);
      else if(h.full) heavy(g,h,t,s.reduced);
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
        g.beginPath();g.arc(x,y,radius,h.gap+.19,h.gap+tau-.19);
        g.lineWidth=h.fired?3:1.7;g.strokeStyle=h.fired?'#ffe4ff':'#ff478a';g.stroke();
        circle(g,x,y,8,'#fff0ff');
      } else if (!h.fired) {
        circle(g,x,y,r,'#ff07412d');
        circle(g,x,y,r,D.THREAT,3);
        circle(g,x,y,r*(1-t),'#fff0cf',1.6);
        for (let i=0;i<4;i++) {
          const a=i*tau/4+t*1.5;
          ray(g,x+Math.cos(a)*(r-10),y+Math.sin(a)*(r-10),x+Math.cos(a)*(r+8),y+Math.sin(a)*(r+8),2,'white');
        }
        const v=sat(1-h.warn/.8);
        if (v && h.kind==='bomb') bomb(g,x,-20+(y+20)*v*v,82);
        if (v && h.kind==='meteor') {
          const px=h.x0+(x-h.x0)*v,py=h.y0+(y-h.y0)*v*v;
          for (let j=0;j<12;j++) {
            const q=v-j*.017;
            if (q>0) circle(g,h.x0+(x-h.x0)*q,h.y0+(y-h.y0)*q*q,15-j,'#ff442372');
          }
          circle(g,px,py,11,'#ffb027');circle(g,px,py,7,'white');
        }
      } else {
        if (h.kind==='bomb') detonate(g,x,y,r,t,s.reduced);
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
        circle(g,x,y,r,D.THREAT,3);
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
    const u=t-2.13;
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
    if (!red) {
      const k=1-smooth(u/.83);
      g.translate(cx+Math.sin(u*75)*4*k,cy+Math.sin(u*49)*6*k);
      g.scale(1+.03*k,1+.03*k);g.translate(-cx,-cy);
    }
    seaBlast(g,W,H,cx,cy,u,red);
    for(let i=0;i<3;i++) {
      const q=u-i*.18;
      if (q<0 || q>1.15) continue;
      const r=speed*q;
      g.globalAlpha=(1-q/1.15)*(.84-i*.18);
      circle(g,cx,cy,r,'#ff862892',red?5:22);
      circle(g,cx,cy,r,'#fffee4',3);
      if (!red) for(let j=0;j<60;j++) {
        const a=j*tau/60, d=r+22*seed(j+17);
        ray(g,cx+r*Math.cos(a),cy+r*Math.sin(a),cx+d*Math.cos(a),cy+d*Math.sin(a),2,'#fff4da');
      }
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

  function seaBlast(g,W,H,cx,cy,u,red) {
    const sheet=Stages.hull('whiteout');
    const heat=1-smooth((u-1.16)/1.93),rise=smooth(u/.29);
    const r=Math.hypot(W,H);
    const size=Math.min(W*1.24,H*.77)*(.37+.38*smooth(u/.58)+.25*smooth((u-.58)/1.85));
    g.save();
    g.globalAlpha=heat;
    const fire=g.createRadialGradient(cx,cy,0,cx,cy,1+r*(.15+rise*.62));
    for (const [k,c] of [[0,'#fffee3'],[.19,'#ffbb3c'],[.42,'#ee4c17af'],[.82,'#94110847'],[1,'#47082100']]) fire.addColorStop(k,c);
    g.fillStyle=fire;g.fillRect(0,0,W,H);
    // Glints on the water below the explosion.
    for(let i=0;i<(red?36:144);i++) {
      const q=(seed(i)+u*.21)%1,y=cy+q*q*(H-cy);
      const x=cx+(seed(i+121)-.5)*W*(.28+q*.63);
      g.globalAlpha=heat*(.8-.6*q);
      ray(g,x,y,x+(8+q*38)*Math.sin(8*u+17*i),y,1+3*q,i%3?'#fff7af':'#ff8a32');
    }
    if (sheet) {
      const cell=sheet.width/4;
      const stops=[0,.13,.32,.58,.96,1.42,1.98,2.54,3.3];
      let i=0;
      while (i<7 && u>=stops[i+1]) i++;
      const k=smooth((u-stops[i])/(stops[i+1]-stops[i]));
      for(let j=i;j<=Math.min(7,i+1);j++) {
        g.globalAlpha=i===7?1:j===i?1-k*k:k;
        g.drawImage(sheet,j%4*cell+5,(j>>2)*cell+2,cell-10,cell-4,
          cx-size/2,cy-size*(j<4?.79:.82),size,size);
      }
    }
    // Ballistic ejecta arc out from the flash, separate from the water front.
    for(let j=0;j<(red?12:106);j++) {
      const a=seed(j+53)*Math.PI, q=u-seed(j)*.94;
      if(q<0 || q>2) continue;
      const v=H*(.46+.78*seed(j+28)),vx=v*Math.cos(a)*.62,vy=-v*Math.sin(a);
      const x=cx+vx*q,y=cy+vy*q+H*.43*q*q;
      if(y>H || x<0 || x>W) continue;
      g.globalAlpha=1-q/2;
      ray(g,x,y,x-vx*.027,y-(vy+H*.86*q)*.027,1+j%3,j%4?'#ffcc64':'#43101a');
    }
    g.globalAlpha=(red?.10:.64)*(1-smooth(u/.25));
    g.fillStyle='#fffbed';g.fillRect(0,0,W,H);
    g.globalAlpha=1;
    fade(g,smooth((u-2.04)/1.06)*.91);
    g.restore();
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
      }
      for(let j=0;j<6;j++) {
        const p=sat((t-j*.22)/1.37);
        g.globalAlpha=(1-p)*Math.sin(Math.PI*p);
        g.beginPath();g.ellipse(0,3,30+p*153,105+p*128,.02,tau*p*.35,tau*(1+p*.35));
        g.strokeStyle=j%2?'#78d5ff':'#effdff';g.lineWidth=1+5*(1-p);g.stroke();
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
    }
    strikeImpact(g,s,player);
    g.restore();
  }

  function bunker(g,s) {
    const t=s.clock,W=D.WIDTH,H=D.HEIGHT;
    const {x:cx,y:cy,r}=D.cover(s.arrival);
    g.save();
    g.beginPath();g.rect(0,0,W,H);
    g.moveTo(cx+r,cy);g.arc(cx,cy,r,0,tau);
    g.clip('evenodd');
    g.fillStyle='#9b003f';g.globalAlpha=t<2?.32+.11*Math.sin(12*t):.32*(1-smooth(t-2));
    g.fillRect(0,0,W,H);
    if (t<2) {
      g.strokeStyle=D.THREAT;g.lineWidth=8;g.globalAlpha=.43;
      g.beginPath();
      for (let x=-H;x<W;x+=42) {g.moveTo(x,0);g.lineTo(x+H,H);}
      g.stroke();
    }
    g.globalAlpha=1;
    const cols=Math.ceil(W/115), rows=Math.ceil(H/135);
    for (let i=0;i<cols*rows;i++) {
      const run=s.arrival.run||0, row=Math.floor(i/cols),col=i%cols;
      const x=(col+.5+.42*(seed(i+run*73)-.5))*W/cols;
      const y=(row+.5+.32*(seed(i+run*151)-.5))*H/rows;
      const delay=[row/rows,col/cols,1-col/cols,Math.abs(.5-x/W)*2,
        (col+row)/(cols+rows-2),.5*(i%2)+.5*row/rows][run];
      const age=t-2-delay*.43;
      if (age<0) {
        circle(g,x,y,16+sat(-age)*26,D.THREAT,2);
        if (age<-.84) continue;
        const v=y-(y+90)*(1-((age+.84)/.84)**2);
        bomb(g,x,v,Math.min(104,1.02*W/cols));
      } else if (age<.82) {
        const radius=32+Math.min(92,W/cols)*smooth(age/.4);
        detonate(g,x,y,radius,age/.82,s.reduced);
      }
    }
    g.restore();
    g.globalAlpha=1-smooth((t-2.38)/.65);
    circle(g,cx,cy,r,'#072b3abe');
    circle(g,cx,cy,r,'#00182b',7);
    circle(g,cx,cy,r,'#71ffdf',3);
    circle(g,cx,cy,r-5,'#26ccb6',1);
    if (t<2) {
      g.strokeStyle='white';g.lineWidth=3;
      g.beginPath();g.arc(cx,cy,r+6,-Math.PI/2,tau*(1-t/2)-Math.PI/2);g.stroke();
    }
    g.globalAlpha=1;
  }
  // Three armor seams per hull. Coordinates are in the local image frame,
  // so banking the aircraft carries the torn skin and its ignition points.
  const seams={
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
  // All dimensions below are local to the hull. Only the outer armor moves:
  // weapon pivots, impact markers and hit masks stay on the original hardpoints.
  const rigs={
    usa_apache:    [176,264,'#ff681f','#ffdb76'],
    usa_abrams:    [164,254,'#ff560c','#ffec92'],
    usa_sub:       [147,309,'#00c9ff','#aafff7'],
    usa_ford:      [386,250,'#ff7119','#fff0a5'],
    usa_raptor_mid:[230,310,'#12c8ff','#c8ffff'],
    usa_raider:    [386,104,'#ff7d16','#ffefd2'],
    usa_fury:      [223,256,'#ff4921','#ffcd5a'],
    usa_af1:       [386,386,'#3584eb','#ffde7b'],
    usa_f47:       [386,193,'#ae6bff','#e7faff']
  };
  function deployment(b,reduced) {
    if (!b.rage || b.dead || b.cloak || !rigs[b.def.id]) return 0;
    if (reduced) return 1;
    return smooth((b.elapsed-b.rage.at)/.39)*smooth((b.rage.end-b.elapsed)/.32);
  }

  // Cut steel, engraved ribs, glowing seams and fasteners. Paint each moving
  // component once and animate its hinges rather than redrawing its detail.
  const hardware=new Map();
  function part(name,ink,hot) {
    const key=name+ink;
    if (hardware.has(key)) return hardware.get(key);
    const tile=document.createElement('canvas'), size=104;
    tile.width=tile.height=4*size;
    const c=tile.getContext('2d');
    c.scale(2,2);c.translate(size,size);
    c.lineJoin='round';
    function path(points) {
      c.beginPath();
      for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.closePath();
    }
    function steel(points,light=false) {
      path(points);
      c.strokeStyle='#05091a';c.lineWidth=4;c.stroke();
      const grad=c.createLinearGradient(-18,-27,31,35);
      for(const [i,v] of [[0,'#151c30'],[.23,'#54617a'],[.245,'#202a43'],[.58,'#0d1426'],[.79,'#434d66'],[1,'#110f21']])
        grad.addColorStop(i,v);
      c.fillStyle=grad;c.fill();c.strokeStyle=light?'#d8e4ee':'#8992aa';c.lineWidth=1.1;c.stroke();
      c.save();c.clip();c.translate(-1,-2);path(points);
      c.strokeStyle='#040914';c.lineWidth=3;c.stroke();
      c.translate(2,3);path(points);
      c.strokeStyle='#dae8ff99';c.lineWidth=1;c.stroke();
      // Sparse scoring and rivet heads keep the finish close to the sprite art.
      for(let j=0;j<154;j++) {
        c.fillStyle=j%2?'#c0e2ff35':'#02081e77';
        c.fillRect(seed(j)*126-27,seed(j+256)*163-73,1+seed(j+90)*4,1);
      }
      c.restore();
    }
    function bar(x,y,X,Y,r=2) {
      ray(c,x,y,X,Y,r+3,'#050817');
      ray(c,x,y,X,Y,r+1,ink);
      ray(c,x,y,X,Y,r*.42,hot);
    }
    function bolt(x,y,r) {
      circle(c,x,y,r+1,'#040915');circle(c,x,y,r,'#a6adbe');
      circle(c,x,y+.5,r*.76,'#1b243b');circle(c,x,y,r*.44,ink);
    }
    function vent(x,y,w,n) {
      c.fillStyle='#060816';c.fillRect(x-2,y-2,w+4,n*5+3);
      for(let i=0;i<n;i++) {
        ray(c,x,y+5*i,x+w,y+5*i-1,3,ink);
        ray(c,x,y+5*i,x+w*.65,y+5*i-.65,1,hot);
        ray(c,x,y+5*i+2,x+w,y+5*i+1,1,'#79839c');
      }
    }
    if(name==='salvo') {
      steel([-19,-20,5,-37,21,-30,24,6,16,27,-16,27,-21,10]);
      vent(-9,-22,20,3);
      for(let i=-1;i<=1;i++) {
        const x=i*13;
        steel([x-6,0,x,-8,x+6,0,x+6,24,x-6,24]);
        bar(x,-1,x,12,1);
        for(let j=0;j<2;j++) {
          const y=19+j*10-Math.abs(i)*4;
          bolt(x,y,6.4);circle(c,x,y,4.7,'#140911');circle(c,x,y,2.85,ink);
          circle(c,x,y+1,1.65,hot);
        }
      }
      bar(20,-24,21,5);
    } else if(name==='brace') {
      steel([-18,-49,5,-58,13,-49,21,-8,17,39,1,54,-20,45,-12,8]);
      steel([-5,-42,9,-35,12,26,2,39,-11,31,0,-8],true);
      vent(-3,-26,10,8);bar(14,-29,18,0);bar(17,2,14,31);
      for(const y of [-42,28,42])bolt(1,y,3.2);
      for(let j=0;j<3;j++)ray(c,-14+j*6,36,-8+j*6,42,3,'#ffc559');
    } else if(name==='silo') {
      steel([-12,-54,7,-47,17,-30,16,32,6,47,-14,53,-18,8]);
      for(let i=0;i<5;i++) {
        const y=-32+16*i;
        bolt(0,y,8);circle(c,0,y,6,'#050922');circle(c,0,y,4.7,ink,1.4);
        ray(c,-4,y-1,4,y-1,1,hot);
      }
      bar(13,-28,13,29);
      for(let j=0;j<4;j++)ray(c,-14,j*19-36,-10,j*19-25,3,'#eca538');
    } else if(name==='tower') {
      steel([-17,24,-14,-16,-6,-54,9,-64,17,-58,19,-19,25,22,12,32,-6,32]);
      steel([-5,-22,-1,-45,11,-50,15,-42,13,-18,4,6]);
      bar(12,-53,15,-23);vent(-4,-13,17,6);
      for (const y of [-24,20])bolt(5,y,4);
      for(let i=0;i<3;i++)bar(-11,-3+i*8,-13,2+i*8,1.5);
      bar(-8,24,15,24);
    } else if (name==='bay') {
      steel([-27,-13,16,-21,30,-11,20,19,-28,13]);
      for(let i=-2;i<=2;i++){
        const x=i*9;
        c.fillStyle='#08091a';c.fillRect(x-4,-9,8,19);
        ray(c,x,-8,x,10,4,'#9cacc7');
        bar(x,2,x,11,2);circle(c,x,10,1.6,hot);
      }
      bar(-21,-12,17,-16);
    } else if(name==='sickle') {
      steel([-17,-23,13,-35,39,-55,28,10,4,61,-6,82,-3,25,-14,5]);
      steel([2,-14,34,-47,23,5,2,51,10,5],true);
      bar(31,-37,21,2);bar(20,5,2,49,3);
      vent(-8,-16,13,5);bolt(0,15,4);
    } else if(name==='prism') {
      steel([-14,39,-9,-21,60,-69,54,-32,34,13,9,40,-18,58],true);
      steel([-3,7,49,-51,35,-6,7,25]);
      bar(2,10,47,-45,4);bar(8,23,35,-5,1.5);bar(37,-9,54,-47,1.5);
      for(let i=0;i<4;i++)ray(c,5+i*8,-24-i*5,9+i*8,-25-i*6,2,'#b2efff');
      bolt(-3,28,5);
    } else if (name==='talon') {
      steel([-13,-6,33,-58,74,-73,53,-42,9,27,-18,37]);
      steel([-3,-5,41,-54,65,-67,16,-3,0,15],true);
      bar(2,2,55,-59,3);bar(4,14,30,-17,1);
      bolt(-5,15,4);
    }
    hardware.set(key,tile);return tile;
  }
  // Retain the sprite's engraved highlights and alpha. Never read pixels:
  // the same finish works on local file URLs and in the portable edition.
  const armor=new WeakMap();
  let transition;
  function ragePlating(b,ship,amount) {
    if (!amount) return ship;
    if (!armor.has(ship)) {
      const [,,ink,hot]=rigs[b.def.id], tile=document.createElement('canvas');
      const w=tile.width=ship.width,h=tile.height=ship.height;
      const c=tile.getContext('2d');
      c.drawImage(ship,0,0);
      c.globalCompositeOperation='multiply';
      const wash=c.createLinearGradient(0,0,w,0);
      for(const [i,v] of [[0,ink],[.16,'#343655'],[.36,'#9a93aa'],[.46,ink],[.5,'#dddce6'],
          [.54,ink],[.64,'#9a93aa'],[.84,'#343655'],[1,ink]])wash.addColorStop(i,v);
      c.fillStyle=wash;c.fillRect(0,0,w,h);
      c.globalCompositeOperation='overlay';c.drawImage(ship,0,0);
      c.globalCompositeOperation='screen';c.globalAlpha=.72;
      c.strokeStyle=hot;c.lineWidth=Math.max(2,w*.004);
      for(const d of [-1,1]){
        c.beginPath();c.moveTo(w*(.5+d*.43),0);c.lineTo(w*(.5+d*.18),h*.47);
        c.lineTo(w*(.5+d*.125),h*.55);c.lineTo(w*(.5+d*.06),h*.93);c.stroke();
      }
      c.globalAlpha=1;c.globalCompositeOperation='destination-in';c.drawImage(ship,0,0);
      armor.set(ship,tile);
    }
    const painted=armor.get(ship);
    if (amount===1) return painted;
    // There is only one active boss. Blend the two skins in a single reusable
    // buffer so material, opacity and wing articulation change in sync.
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
  // Called on the hull layer before the rotor, barrel, gun turrets and hit cues.
  function unfold(g,b,reduced,amount) {
    if (!amount) return;
    const id=b.def.id,[w,h,ink,hot]=rigs[id],age=b.elapsed-b.rage.at;
    const pulse=reduced?.82:.84+.16*Math.sin(15*age);
    const lock=smooth((amount-.3)/.7);
    g.save();g.globalAlpha*=amount;g.scale(b.width/w,b.height/h);
    function add(key,x,y,angle=0,k=1) {
      g.save();g.translate(x,y);g.rotate(angle);g.scale(k,k);
      const tile=part(key,ink,hot);
      g.drawImage(tile,-104,-104,208,208);g.restore();
    }
    function trace(x,y,X,Y,r=2) {
      ray(g,x,y,X,Y,r+5,'#070a19');
      ray(g,x,y,X,Y,r+2,ink);
      ray(g,x,y,X,Y,r,hot);
    }
    function rim(x,y,r) {
      circle(g,x,y,r+4,'#0b1022',5);
      circle(g,x,y,r+2,'#b9c4d7',1);
      circle(g,x,y,r,ink,3);
      circle(g,x,y,r-2,hot,1);
    }
    for (const side of [-1,1]) {
      g.save();g.scale(side,1);
      const live=!b.parts[side<0?0:1].dead;
      switch(id) {
        case 'usa_apache':
          trace(12,13,31,27,2);
          if(live) {
            trace(55,23,57+41*amount,9);
            add('salvo',58+40*amount,23,-.47+.44*amount,1.1);
          }
          trace(5,36,13,51,1.5);
          if (!b.parts[2].dead) trace(20,-17,20,-4);
          break;
        case 'usa_abrams':
          // Open the stabilizers and reveal the glowing recoil rails.
          add('brace',59+35*amount,-9,-.44+.32*amount,1.23);
          trace(33,-8,47,-30,3);trace(39,0,46,-13,1);
          trace(10,-89,32,-81,2);
          if(live) trace(28,8,48,19);
          break;
        case 'usa_sub':
          if (live) {
            add('silo',20+29*amount,-57,.24*(1-amount),.95);
            trace(18,-93,34,-98);
          }
          add('sickle',25+21*amount,39,.75-.24*amount,.74);
          trace(13,117,28,66);trace(10,121,5,134,1);
          break;
        case 'usa_ford':
          if(live) {
            add('tower',97+27*amount,-31,.98-.86*amount,1.05);
            trace(77,24,111,15,2);
          }
          trace(25,-41,50,1,3);trace(61,18,89,10,2);
          trace(11,80,68,53,2);
          break;
        case 'usa_raptor_mid':
          add('sickle',49+24*amount,-28,.7*amount-.44,1.04);
          trace(24,-20,16,51,2);trace(16,51,4,86,2);
          if (!b.parts[2].dead) trace(33,-61,46,-111,2);
          break;
        case 'usa_raider':
          if (live) add('bay',107+19*amount,-21+25*amount,-.22,1.12);
          add('talon',53+18*amount,-6,.69-.30*amount,.96);
          trace(12,29,49,8,2);trace(53,6,87,-5,1.3);
          break;
        case 'usa_fury':
          add('talon',40+22*amount,-28,.35-.56*amount,.78);
          if(live) add('bay',66,-17+21*amount,-.44,.73);
          trace(12,9,18,49,2);trace(17,54,6,76);
          break;
        case 'usa_af1':
          trace(15,-15,38,16);
          trace(38,16,144,-13);
          if (live) {
            add('bay',141,7+16*amount,-.14,.82);
            rim(142,49,14);
          }
          if (!b.parts[2].dead) {
            add('talon',66+26*amount,-21,.2-.7*amount,.83);
            rim(92,87,15);
          }
          add('prism',29+18*lock,-95,.42-.92*lock,.81);
          break;
        case 'usa_f47':
          // Two independent wing hinges on each side form the prism crown.
          add('prism',38+18*amount,-12,.7-.96*amount,1.15);
          add('prism',83+30*lock,0,1.14-.73*lock,.92);
          add('sickle',39+15*lock,19,.42-.14*lock,.80);
          trace(103,14,175,0,2);trace(18,60,5,81,2);
          trace(11,-35,33,-68,1.5);
          break;
      }
      g.restore();
    }
    if(id==='usa_af1' || id==='usa_f47' || id==='usa_ford' || id==='usa_fury') {
      const y=id==='usa_af1'?28:id==='usa_ford'?35:id==='usa_f47'?10:-45;
      const r=id==='usa_af1'?23:id==='usa_f47'?32:id==='usa_ford'?18:16;
      g.save();g.translate(0,y);
      rim(0,0,r);
      g.rotate(reduced?0:age*1.8);
      for (let j=0;j<6;j++) {
        g.rotate(tau/6);
        ray(g,r+1,-4,r+1,4,6,'#11142c');
        ray(g,r+2,-3,r+2,3,2,hot);
      }
      g.restore();
    }
    if(!b.parts[2].dead && id==='usa_apache')rim(0,0,17);
    if (!reduced && lock>0) {
      const span=id==='usa_sub'?39:w*.36;
      for(const side of [-1,1]) {
        g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=lock*pulse*.4;
        const x=side*span;
        const a=g.createRadialGradient(x,0,0,x,0,42);
        a.addColorStop(0,ink);a.addColorStop(1,ink+'00');
        g.fillStyle=a;g.fillRect(x-42,-42,84,84);g.restore();
      }
    }
    g.restore();
  }
  function battleWear(g,b,time,reduced) {
    if (!seams[b.def.id] || b.cloak || b.dead || !b.wear && !b.rage) return;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank||0);
    const sheet=Stages.hull('usa_wear');
    g.imageSmoothingEnabled=true;
    if (sheet) for(let i=0;i<b.wear;i++) tear(g,sheet,b,i,time,reduced);
    g.restore();
    if (!b.rage) return;
    const flare=reduced?.6:.73+.24*Math.sin(time*27);
    const id=b.def.id;
    if (id==='usa_abrams') {
      const m=window.IronGame.Campaign.tankGun(b);
      const x=m.x*.74+m.pivotX*.26,y=m.y*.74+m.pivotY*.26;
      heat(g,x,y,61,flare);
      ray(g,x,y,m.x,m.y,10,'#ff350485');
      ray(g,x,y,m.x,m.y,3,'#ffd14d');
    }
    const jets=b.def.medium==='air';
    const nozzles=jets?b.parts[2]:null;
    const hot=jets && !nozzles.dead?nozzles.ports:b.parts.slice(0,2).filter(p=>!p.dead);
    if (!hot.length) hot.push(b.parts[3]);
    for(const o of hot) {
      if (jets && !nozzles.dead && (id==='usa_f47' || id==='usa_raptor_mid' || id==='usa_fury')) {
        const [,,ink,tint]=rigs[id];
        const length=35+flare*(id==='usa_f47'?56:28);
        g.save();g.translate(o.x,o.y);g.rotate(b.bank||0);
        const flame=g.createLinearGradient(0,0,0,-length);
        flame.addColorStop(0,tint);flame.addColorStop(.32,ink);flame.addColorStop(1,ink+'00');
        g.globalCompositeOperation='lighter';
        for (const side of [-1,1]) {
          g.beginPath();g.moveTo(-12,0);g.lineTo(4*side,-length);
          g.lineTo(12,0);g.fillStyle=flame;g.fill();
        }
        ray(g,-15,0,15,0,3,tint);ray(g,0,0,0,-length*.38,4,'#ffffff');
        g.restore();continue;
      }
      heat(g,o.x,o.y,42,flare);
      if (sheet) {
        g.save();g.translate(o.x,o.y);g.rotate(b.bank||0);
        g.imageSmoothingEnabled=true;
        const side=o.x<b.x?-1:1;
        vent(g,sheet,b,side<0?0:3,jets?17:12,time,reduced,.78,.38,side);
        g.restore();
      }
    }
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
  function seaWake(g,s) {
    if (s.vapor.length && !s.reduced && !steamTile) {
      steamTile=document.createElement('canvas');
      steamTile.width=steamTile.height=64;
      const c=steamTile.getContext('2d'),plume=c.createRadialGradient(32,32,0,32,32,32);
      plume.addColorStop(0,'#ffffff');plume.addColorStop(.54,'#beebffc9');plume.addColorStop(1,'#92eaff00');
      c.fillStyle=plume;c.fillRect(0,0,64,64);
    }
    for(const v of s.vapor) {
      const u=(s.time-v.at)/.67;
      if (u<0 || u>=1) continue;
      g.save();g.globalAlpha=.62*(1-u);
      const y=v.y+(s.scroll-v.scroll)*.48;
      g.translate(v.x,y);g.scale(1,.42);
      circle(g,0,0,7+u*29,'#c0f9ff',2.4);
      circle(g,0,0,5+u*20,'#389dca',3);g.restore();
      if (s.reduced) continue;
      for(let j=0;j<4;j++) {
        const dx=(seed(j+v.x+v.y)-.5)*(u*108+26);
        const h=u*(23+seed(v.y+j)*63);
        g.save();g.globalAlpha=.54*(1-u);
        const r=5+u*(12+j*4);
        g.drawImage(steamTile,v.x+dx-r,y-h-r,2*r,2*r);
        g.globalAlpha=.84*(1-u);
        ray(g,v.x+dx*1.58,y-h*.75,v.x+dx*1.63,y-h*.75+5,1.8,'#f4ffff');
        g.restore();
      }
    }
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
    if (b) {
      const t=s.wreck?.age??s.clock;
      const pulse=Math.max(0,1-Math.abs(t-D.finishAt(b.def))/.56);
      heat(g,b.x,b.y,Math.min(385,b.width*1.32),(.17+.73*pulse)*scale);
    }
  }

  return {deployment,ragePlating,unfold,battleWear,brokenMount,terrainScars,seaWake,lightSpill,pressure,blast,whiteout,payload,submarine,stealth,apache,rotorShade,tank,signatures,title,remains,explode,shake,depart,fade,approach,fireball};
})(window.IronGame);
