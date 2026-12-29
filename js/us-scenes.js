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
    g.font='bold 14px monospace';
    g.fillText('US   /   0'+(s.encounter+1)+' OF 04',0,-size*.8);
    g.font='1000 '+size+'px system-ui, sans-serif';
    const metal=g.createLinearGradient(0,-size*.4,0,size*.44);
    for (const [stop,c] of [[0,'#ffffff'],[.47,'#d3f3ff'],[.51,'#87afcf'],[1,'#ffffff']]) metal.addColorStop(stop,c);
    g.lineWidth=6; g.strokeStyle='#061626'; g.strokeText(s.sector.title,0,2);
    g.fillStyle=metal; g.fillText(s.sector.title,0,0);
    g.fillStyle='#8befff'; g.font='bold 15px monospace';
    g.fillText(s.sector.name.toUpperCase(),0,size*.73);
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
    g.drawImage(fireball(Math.floor(v*20)),-r,-r,r*2,r*2);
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
  function sink(g,ship,w,h,t,reduced) {
    const depth=smooth((t-.14)/.79);
    const surface=h*(.51-depth*.47);
    g.save();
    g.beginPath();g.rect(-w,-h*2,2*w,h*2+surface);g.clip();
    g.translate(-depth*w*.055,depth*h*.68);
    g.rotate(-depth*.28);
    g.globalAlpha=1-depth*.65;
    g.drawImage(ship,-w/2,-h/2,w,h);
    g.restore();
    if (!depth) return;
    const foam=1-smooth((t-.84)/.16);
    g.save();
    g.translate(0,surface);
    g.globalAlpha=foam*Math.min(1,5*depth);
    g.scale(1,.18);
    for (let j=0;j<3;j++) {
      circle(g,0,0,w*(.29+depth*.29)-j*11,j%2?'#369ce8':'#c9faff',3+j);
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
  function fracture(g,ship,w,h,t,air,reduced) {
    const k=sat((t-.25)/.75), split=k*(2-k);
    const fall=(air ? .47*D.HEIGHT : 135)*k*k;
    const seam=air ? .19 : .30;
    for (const side of [-1,1,0]) {
      const pivot=side*w*.34;
      const x=pivot+side*split*(air?65:90)-k*k*(air?49:0);
      const y=fall*(side ? .81 : 1)+k*(side===1?34:0)-(air?42:88)*4*k*(1-k);
      const angle=side ? side*(air?1.36:.92)*k : (air?-.57:.25)*k;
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
    const air=['usa_raider','usa_f47','eur_fcas'].includes(b.def.id);
    g.save();g.translate(b.x,b.y);
    if (air || ['usa_abrams','isr_ironbeam'].includes(b.def.id)) fracture(g,ship,w,h,t,air,reduced);
    else sink(g,ship,w,h,t,reduced);
    g.restore();
  }
  function explode(g,s) {
    const {boss:b,age:t}=s.wreck;
    const water=b.def.id==='usa_ford';
    remains(g,b,sat((t-.1)/2.14),s.reduced);
    g.save();
    g.translate(b.x,b.y);
    const anchors=[b.parts[3],b.parts[0],b.parts[2].ports[1],b.parts[1],b.parts[2],b.parts[3],b.parts[3]];
    hits.forEach((at,i)=>{
      const o=anchors[i];
      g.save();g.translate(o.x-b.x,o.y-b.y);
      blast(g,t-at,i===6?(s.encounter===3?158:122):43+i*4,water,s.reduced);
      g.restore();
    });
    g.restore();
    if (!s.reduced) {
      g.fillStyle='rgba(255,233,177,'+(.32*pulse(t))+')';
      g.fillRect(0,0,D.WIDTH,D.HEIGHT);
    }
  }
  // Render the final pose at exactly the same location as the first live frame.
  function approach(g,s,shadow) {
    const t=s.clock, W=D.WIDTH, H=D.HEIGHT, x=W/2;
    const boss=D.BOSSES[s.waveSeed], ship=Stages.hull(boss.id);
    const {width:w,height:h,top}=window.IronGame.Campaign.geometry(boss.pattern);
    const y=top+Math.sin(1.15*1.6)*8;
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
      shadow(boss.id,ship,x+7,cy+18,w,h,.5);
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
      shadow(boss.id,ship,x+7,cy+18,w*(.9+.16*swell-.06*rise),h,depth*(.78-.47*rise));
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
        shadow(boss.id,ship,x+7,cy+44+95*(1-u),w,h,.76*u);
        g.drawImage(ship,x-w/2,cy-h/2,w,h);
      }
    }
    g.restore();
    const warning=!tank && !sea && t<2;
    const bonus=s.arrival.sheltered && t>=2 && t<3.08;
    if (!warning && !bonus) {
      const start=tank?1.1:sea?2.28:3.1;
      const open=smooth((t-start)/.3);
      Entrance.nameplate(g,s,W,Math.min(H*.69,Math.max(H*.56,y+h/2+63)),open);
      return;
    }
    const caption=warning?'BUNKER BUSTER  /  FIND COVER':'COVER  +1,000';
    const size=Math.min(22,W*.049), ty=D.cover(s.arrival).y<H*.48?H*.72:H*.25;
    g.save();
    g.globalAlpha=smooth(t/.18)*smooth((s.sector.intro-t)/.32);
    g.font='900 '+size+'px system-ui, sans-serif';
    g.textBaseline='middle';g.textAlign='center';
    const width=Math.min(W-12,g.measureText(caption).width+44);
    g.fillStyle='#030e20e8';g.fillRect(x-width/2,ty-size,width,size*2);
    g.fillStyle=bonus?'#5cfbff':'#ff5c94';
    g.fillRect(x-width/2,ty-size,5,size*2);g.fillRect(x+width/2-5,ty-size,5,size*2);
    g.fillStyle='#fff';g.fillText(caption,x,ty,width-24);
    g.restore();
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
      const x=(i%cols+.36+seed(i)*.29)*W/cols, y=(Math.floor(i/cols)+.5)*H/rows;
      const age=t-2-seed(i+4)*.37;
      if (age<0) {
        circle(g,x,y,16+sat(-age)*26,D.THREAT,2);
        if (age<-.84) continue;
        const v=y-(y+90)*(1-((age+.84)/.84)**2);
        g.fillStyle='#ff2676';g.fillRect(x-4,v-89,8,90);
        g.fillStyle='#fff';g.fillRect(x-2,v-72,4,73);
        g.fillStyle='#101327';g.fillRect(x-6,v-28,12,32);
        circle(g,x,v,6,'#ffe7ea');
      } else if (age<.82) {
        g.globalAlpha=1-smooth((age-.39)/.43);
        const radius=35+112*smooth(age/.46);
        const tile=fireball(Math.min(19,Math.floor(age*25)));
        g.drawImage(tile,x-radius,y-radius,radius*2,radius*2);
        circle(g,x,y,radius*1.24,'#ffebbd',2);
        g.globalAlpha=1;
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
    g.fillStyle='#052038';g.fillRect(cx-31,cy-r-30,62,20);
    g.fillStyle='#8afff5';g.font='bold 15px monospace';g.textAlign='center';
    g.textBaseline='middle';g.fillText('SAFE',cx,cy-r-19);
    g.globalAlpha=1;
  }
  return {title,remains,explode,shake,depart,fade,approach,fireball};
})(window.IronGame);
