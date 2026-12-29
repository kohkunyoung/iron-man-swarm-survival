'use strict';
// Combat-space light effects. All positions and animation clocks come from the simulation.
window.IronGame.Light=(function({Data:D,Stages,Abilities:Skills,USScenes:US}) {
  const tau=2*Math.PI;
  const sat=x=>Math.max(0,Math.min(1,x));
  const seed=i=>Math.abs(Math.sin(i*139.73+23.2)*4987.2)%1;
  function stroke(g,x,y,xx,yy,w,c) {
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function ring(g,x,y,r,w,c) {
    g.beginPath();g.arc(x,y,Math.max(r,.1),0,tau);
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function glow(g,x,y,r,color) {
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'#fffde4');grad.addColorStop(.2,color);grad.addColorStop(1,color+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function glint(g,x,y,r,angle) {
    g.save();g.translate(x,y);g.rotate(angle);
    glow(g,0,0,r*.84,'#ffb321');
    for (let i=0;i<8;i++) {
      g.rotate(Math.PI/4);
      const len=r*(i%2?1.22:.64);
      g.beginPath();g.moveTo(-r*.14,0);g.lineTo(0,len);g.lineTo(r*.14,0);
      g.fillStyle=i%2?'white':'#fff8ab';g.fill();
    }
    g.restore();
  }
  function laser(g,s,c) {
    const t=c.elapsed,p=Skills.fingertip(s,c);
    g.save();g.globalCompositeOperation='lighter';
    if (t<.46) {
      const u=Math.min(1,t/.27);
      if (!s.reduced) for (let j=0;j<22;j++) {
        const a=2.4*j+u, r=(1-u)*(24+63*seed(j));
        stroke(g,p.x+r*Math.cos(a),p.y+r*Math.sin(a),p.x+r*.66*Math.cos(a),p.y+r*.66*Math.sin(a),1.8,'#ffb72e');
      }
      ring(g,p.x,p.y,35-31*u,1.5,'#ffe764');
      glint(g,p.x,p.y,7+u*20,u*1.5);
    }
    if (!c.impact) { g.restore();return; }
    const {x,y}=c.impact;
    const v=sat((t-.34)/.74);
    if (t<.52) {
      const w=1+16*(1-sat((t-.27)/.25));
      stroke(g,p.x,p.y,x,y,w*2,'#ff811960');
      stroke(g,p.x,p.y,x,y,w*.5,'#fff8bf');
      if (!s.reduced) {
        // Bright double helix travels down the laser towards the impact point.
        for (const side of [-1,1]) {
          g.beginPath();
          for (let i=0;i<=60;i++) {
            const u=i/60, offset=side*w*Math.sin(u*Math.PI)*Math.sin(u*22-t*64);
            g.lineTo(p.x+(x-p.x)*u+offset,p.y+(y-p.y)*u);
          }
          g.strokeStyle='#ffaa27';g.lineWidth=2.5;g.stroke();
        }
        glint(g,p.x,p.y,w*2.3,t*4);
      }
    }
    g.restore();
    if (!v) return;
    const r=c.radius, edge=r*(1-(1-v)**4);
    g.save();
    const alpha=g.globalAlpha;
    g.globalAlpha=alpha*(1-v);
    const atlas=Stages.hull('flare');
    // Crossfade successive hand-painted stages while the expanding front outruns the smoke.
    const frame=sat(v**.68)*5;
    const size=r*(.42+1.68*(1-(1-v)**6));
    if (atlas) for(let j=0;j<6;j++) {
      const weight=1-Math.abs(j-frame);
      if (weight<=0) continue;
      g.globalAlpha=alpha*weight**.58*sat((1-v)*3.2)*(s.reduced?.58:.95);
      g.drawImage(atlas,j%3*512,Math.floor(j/3)*512,512,512,x-size/2,y-size/2-v*r*.19,size,size);
    }
    g.globalAlpha=alpha*(1-v);
    ring(g,x,y,edge,1+6*(1-v),'#ffb234');
    ring(g,x,y,edge*.96,1.5,'#fff9cf');
    if (!s.reduced) {
      g.save();g.translate(x,y);g.scale(1,.26);
      ring(g,0,0,edge*1.38,4,'#ffe491'); g.restore();
      for(let j=0;j<36;j++) {
        const a=2.4*j,d=edge*(.63+.7*seed(j)),px=x+Math.cos(a)*d,py=y+Math.sin(a)*d+v*v*50;
        stroke(g,px,py,px-Math.cos(a)*23*(1-v),py-Math.sin(a)*23*(1-v),2,'#ff913d');
        stroke(g,px,py,px-Math.cos(a)*12*(1-v),py-Math.sin(a)*12*(1-v),1.5,'#fffacc');
      }
    }
    glint(g,x,y,r*(.6-v*.56),v);
    g.restore();
  }

  function sword(g,s,c) {
    const t=c.elapsed, a=c.angle;
    const {x,y}=c.origin;
    const len=Math.hypot(D.WIDTH,D.HEIGHT);
    const draw=sat(t/.18),fade=sat((1.03-t)/.39);
    g.save();g.translate(x,y);
    const alpha=g.globalAlpha*fade;
    const arc=Math.min(a,1.22);
    // Bands of gradually cooling light behind the leading edge of the blade.
    for (let i=1;i<=16;i++) {
      const u=i/16;
      g.globalAlpha=alpha*(1-u)*.44;
      g.beginPath();g.moveTo(0,0);
      g.arc(0,0,len,-a+arc*(i-1)/16,-a+arc*u);g.closePath();
      g.fillStyle=i<5?'#fff47a':'#ff790c';g.fill();
    }
    if (!s.reduced && arc>0) for (let i=0;i<36;i++) {
      const r=47+seed(i)*len*.81;
      g.globalAlpha=alpha*(.28+seed(4+i)*.57);
      g.beginPath();g.arc(0,0,r,-a,-a+arc*(.24+seed(i+1)*.95));
      g.strokeStyle=i%2?'#fff9ad':'#ffab32';g.lineWidth=1+i%3;g.stroke();
    }
    g.globalAlpha=alpha;
    g.rotate(-a);
    const reach=len*draw;
    stroke(g,0,0,reach,0,41,'#ff8c1944');
    stroke(g,0,0,reach,0,20,'#ffd036a0');
    stroke(g,0,0,reach,0,6,'#fffddb');
    // Faceted luminous sword, wrapped grip and a gold crossguard.
    const tip=Math.min(204,reach);
    g.beginPath();g.moveTo(7,-8);g.lineTo(tip-20,-6);g.lineTo(tip,0);g.lineTo(tip-20,6);g.lineTo(7,8);
    g.fillStyle='#fff';g.fill();
    stroke(g,9,3,tip-12,2,3,'#ffb434');
    stroke(g,-27,0,7,0,10,'#5e2919');stroke(g,-27,0,7,0,5,'#ffdb63');
    for (let i=-23;i<5;i+=6) stroke(g,i,4,i+4,-4,2,'#8b512c');
    stroke(g,5,18,5,-18,9,'#ad5113');stroke(g,6,18,6,-18,5,'#fff4a5');
    glint(g,tip,0,21,t*6);
    g.restore();
  }

  function reactor(g,s,h) {
    const {x0:x,y0:y,x1:xx,y1:yy,radius:r}=h;
    const u=h.fired?1-h.life/h.duration:1-h.warn/h.maxWarn;
    const pulse=s.reduced?.5:Math.sin(s.time*19)*.5+.5;
    g.save();
    if (!h.fired) {
      g.beginPath();g.moveTo(x,y);g.lineTo(h.start,yy);g.lineTo(h.end,yy);g.closePath();
      g.fillStyle='rgba(255,0,76,'+(.12+pulse*.11)+')';g.fill();
      g.setLineDash([9,7]);
      stroke(g,x,y,h.end,yy,2,'#ff668f');
      g.setLineDash([]);
      stroke(g,x,y,xx,yy,4,'#ff1456');stroke(g,x,y,xx,yy,1,'white');
      const dir=Math.sign(h.end-h.start);
      for(let i=0;i<3;i++) {
        const cx=x*.32+(h.start+(h.end-h.start)*((i/3+s.time*1.2)%1))*.68, cy=y*.32+yy*.68;
        for (const j of [-1,1]) stroke(g,cx-dir*7,cy+j*7,cx,cy,3,'#ffedf4');
      }
      ring(g,x,y,47-36*u,3,'#ff4781');
    } else {
      stroke(g,x,y,xx,yy,r*3.1,'#ff006057');
      stroke(g,x,y,xx,yy,r*2,'#ff0053');
      stroke(g,x,y,xx,yy,r*1.42,'#ff85c8');
      stroke(g,x,y,xx,yy,r*(.57+.26*pulse),'white');
      if (!s.reduced) for (let k=0;k<38;k++) {
        const v=(k*.618+u*2.7)%1;
        const cx=x+(xx-x)*v+(k%2?1:-1)*(r+seed(k)*12),cy=y+(yy-y)*v;
        stroke(g,cx,cy,cx+(xx-x)*.032,cy+(yy-y)*.032,2,k%2?'#fff':'#ff276e');
      }
    }
    glow(g,x,y,h.fired?55:10+32*u,'#ff0642');
    ring(g,x,y,14+pulse*4,2,'#fff7fb');
    g.restore();
  }

  function cinematic(g,s) {
    const p=Skills.cinema(s);
    const sheet=Stages.hull(p.sheet);
    if (!sheet) return false;
    const {i,t,at,x,y,k,sw,sh,sx,sy,recovery,lights}=p;
    const cx=x+sw*k/2, h=y+sh*k;
    const fade=sat(t/.07)*(1-recovery);
    const alpha=s.opacity*fade;
    g.save();
    g.globalAlpha=fade;
    g.imageSmoothingEnabled=true;
    g.drawImage(sheet,sx,sy,sw,sh,x,y,sw*k,sh*k);
    if (!s.reduced) {
      g.globalCompositeOperation='lighter';
      // A spinning, foreshortened pair of trails bridges the changes of pose.
      const angle=Skills.lightPose(s).turn;
      g.save();
      g.translate(cx,y+sh*k*.61);
      g.rotate(Math.sin(angle)*.21-.14);
      g.scale(1,.23);
      for (let j=0;j<6;j++) {
        const a=angle+(j%2)*Math.PI+(t>1.04?(t-1.04)*4:0);
        const r=sw*k*(.52-.013*j+.022*Math.sin(t*8));
        g.globalAlpha=alpha*(i===5?.25:.76);
        g.beginPath();g.arc(0,0,r,a-1.73+j*.15,a);
        g.strokeStyle=j<2?'#fff692':'#ff9215';g.lineWidth=j<2?8:3;g.stroke();
      }
      g.restore();
      // Spark trajectories use the skill clock so that a pause freezes all layers.
      for (let n=0;n<60;n++) {
        const f=(t*1.54+seed(n))%1, dir=n%2?1:-1;
        const px=cx+dir*(.09+seed(n+7)*.4)*sw*k;
        const py=h-f*sh*k;
        g.globalAlpha=alpha*(1-f)*.84;
        stroke(g,px,py,px+dir*6,py-(7+seed(n+3)*23),1+n%3,'#ffc936');
      }
      if (i===0) {
        glint(g,cx,y+sh*k*.95,76,0);
      } else {
        const flash=sat(1-(t-at)/.075);
        g.globalAlpha=alpha*flash*(i===5?.86:.4);
        stroke(g,x,y+sh*k*.8,x+sw*k,y+sh*k*.25,12,'#ffbd41');
        stroke(g,x,y+sh*k*.8,x+sw*k,y+sh*k*.25,2,'white');
      }
      if (i===5 && t<1.42) {
        g.globalAlpha=alpha*(1-(t-at)/.38);
        ring(g,cx,lights[0].y,(t-at)*670,6,'#ffdb5b');
      }
    }
    g.globalCompositeOperation='source-over';
    g.globalAlpha=alpha;
    for (const o of lights) {
      const pulse=s.reduced?0:Math.sin(t*(i===5?42:20))*5;
      glint(g,o.x,o.y,(i===5?31:22)+pulse,t*2.5);
      if (i===5 && t<2.62 && !s.reduced) {
        for (let j=0;j<6;j++) {
          const a=-Math.PI/2+.24*Math.sin(t*24+j*2.4);
          const len=39+31*Math.sin(t*25+j*2.4);
          stroke(g,o.x,o.y,o.x+len*Math.cos(a),o.y+len*Math.sin(a),3,'#fff49aab');
        }
      }
    }
    g.restore();
    return true;
  }

  function skill(g,s,c) {
    if (c.id==='strike') laser(g,s,c); else sword(g,s,c);
  }
  // Skill poses stay on the pilot's hitbox during touch movement.
  function pose(g,s) {
    if (s.suit.id!=='kizaru' || !s.skills.length || s.ultimateTime) return false;
    const c=s.skills.find(o=>o.id==='strike' && o.elapsed<.52)||s.skills.at(-1);
    const sheet=Stages.hull(c.id==='strike'?'sunburst':'techniques');
    if (!sheet || c.elapsed>.87) return false;
    const blade=c.id==='support', t=c.elapsed;
    const k=.08+(s.reduced?0:.063*Math.sin(Math.PI*t/.87));
    const hand=Skills.fingertip(s,c.id==='strike'?c:{});
    g.save();
    g.imageSmoothingEnabled=true;
    if (blade) {
      // Follow the sweeping light with the torso, settling into the left follow-through.
      const swing=s.reduced?0:.18*Math.cos(c.angle);
      g.translate(hand.x,hand.y);
      g.rotate(swing);
      g.scale(k,k);
      // Keep the wrist at the sword pivot. The light blade replaces the ink
      // blade during the sweep, leaving the painted blade in the final pose.
      if (t<.64) {
        g.beginPath();g.rect(-280,-17,620,780);g.clip();
      }
      g.drawImage(sheet,590,0,570,887,-255,-160,570,887);
    } else {
      const scale=Skills.fingerScale(s,c);
      g.drawImage(sheet,0,0,768,1024,hand.x-314*scale,hand.y-30*scale,768*scale,1024*scale);
      if (t<.42) glint(g,hand.x,hand.y,6+9*Math.sin(t*7),t*4);
    }
    g.restore();
    return true;
  }
  function guided(g,s) {
    const {points,port,width}=s.ray;
    g.save();g.lineCap='round';g.lineJoin='round';
    g.beginPath();g.moveTo(points[0].x,points[0].y);
    for(const p of points) g.lineTo(p.x,p.y);
    for (const [scale,color] of [[1.78,'#ff9e1039'],[1,'#ff8f1a'],[.76,'#ffe43e'],[.43,'#ffffe5']]) {
      g.lineWidth=width*scale;g.strokeStyle=color;g.stroke();
    }
    if (!s.reduced) {
      g.lineWidth=3;g.strokeStyle='#ffffff';g.setLineDash([32,64]);
      g.lineDashOffset=-s.time*870;g.stroke();g.setLineDash([]);
      glint(g,points[0].x,points[0].y,17,s.time*3);
      if (port) glint(g,port.x,port.y,19+5*Math.sin(s.time*35),s.time*4);
    }
    g.restore();
  }
  function redOrb(g,b) {
    const {x,y,r,age}=b;
    g.save();
    g.translate(x,y);
    glow(g,0,0,r*1.9,'#d91742');
    // Foreshortened pressure fronts peel away from the rising orb.
    for(let j=0;j<3;j++) {
      const u=(age*5+j/3)%1;
      g.save();g.globalAlpha*=1-u;
      g.beginPath();g.ellipse(0,r*(.24+u*2.2),r*(1.1+.7*u),r*.5,0,0,tau);
      g.strokeStyle='#ffaba1';g.lineWidth=3;g.stroke();g.restore();
    }
    for (let i=0;i<14;i++) {
      const phase=(age*3+seed(i))%1;
      const dx=(seed(i+81)-.5)*r*1.47;
      stroke(g,dx,r*phase*3,dx*.6,r*phase*3+r*(1-phase),1+seed(i)*3,'#ff6c77c2');
    }
    const sphere=g.createRadialGradient(-r*.16,-r*.25,1,0,0,r);
    for(const [at,color] of [[0,'#fff8ee'],[.4,'#ff513b'],[.68,'#f20627'],[.92,'#6f001f'],[1,'#ffaaa0']])
      sphere.addColorStop(at,color);
    g.fillStyle=sphere;g.beginPath();g.arc(0,0,r,0,tau);g.fill();
    for (let j=0;j<3;j++) {
      g.save();g.rotate(age*6+j*tau/3);g.scale(1,.54);
      g.beginPath();g.arc(0,0,r*1.24,0,tau*.64);
      g.lineWidth=2.6;g.strokeStyle='#ffdfc6';g.stroke();g.restore();
    }
    stroke(g,-r*1.52,-r*.2,r*1.35,-r*.2,1.6,'#ffe7ca');
    g.restore();
  }
  function drawBlue(g,s,c) {
    const {x,y,elapsed:t,radius:r}=c;
    const charge=sat(t/.23), fade=sat(c.remaining/.26);
    const pulse=c.pulses?sat(1-(t-.23-(c.pulses-1)*.2)/.2):0;
    const core=(17+11*charge+4*pulse)*fade;
    g.globalAlpha*=fade;
    g.translate(x,y);
    // Keep the outer edge on the pull radius during the first damage-free pull.
    const disk=g.createRadialGradient(0,0,0,0,0,r);
    for(const [at,col] of [[0,'#000e41ee'],[.16,'#0956fabe'],[.51,'#028eff55'],[.98,'#4fb6ff12'],[1,'#c6f2ff55']])
      disk.addColorStop(at,col);
    g.fillStyle=disk;g.beginPath();g.arc(0,0,r,0,tau);g.fill();
    const arms=s.reduced?3:6, spin=t*(s.reduced?.72:2.9);
    for(let j=0;j<arms;j++){
      const angle=j*tau/arms+spin;
      g.save();g.rotate(angle);
      // Each taper follows the same curved path as the infalling debris.
      g.beginPath();
      for(let i=0;i<=32;i++){
        const u=i/32, a=u*2.32, d=core+(r-core)*u;
        g.lineTo(d*Math.cos(a),d*Math.sin(a));
      }
      for(let i=32;i>=0;i--){
        const u=i/32, a=u*2.32+.19*(1-u), d=core+(r-core)*u;
        g.lineTo(d*Math.cos(a),d*Math.sin(a));
      }
      g.fillStyle=j%2?'#38c6ffad':'#d4fbff80';g.fill();
      g.restore();
    }
    for(let i=0;i<(s.reduced?10:46);i++){
      const u=(1+seed(i)-(t*(.62+.63*seed(i+2)))%1)%1;
      const a=i*tau/arms+u*2.32+spin+.27*seed(i+5);
      const d=core+(r-core)*u, len=4+22*(1-u);
      stroke(g,d*Math.cos(a),d*Math.sin(a),(d-len)*Math.cos(a-.11),(d-len)*Math.sin(a-.11),
        i%4?1.7:3.2,i%4?'#eafeff':'#083fa5');
    }
    if (!s.reduced && pulse>0) ring(g,0,0,core+r*.38*pulse,2,'#92f3ff99');
    glow(g,0,0,core*2.2,'#118bff');
    const well=g.createRadialGradient(0,0,0,0,0,core+1);
    well.addColorStop(0,'#020726');well.addColorStop(.56,'#081766');
    well.addColorStop(.84,'#008bff');well.addColorStop(1,'#bcffff');
    g.fillStyle=well;g.beginPath();g.arc(0,0,core,0,tau);g.fill();
    ring(g,0,0,core,2.2,'#ffffff');
    g.rotate(-.38);
    g.beginPath();g.ellipse(0,0,core*2.08,core*.58,0,0,Math.PI*1.13);
    g.lineWidth=2.3;g.strokeStyle='#93efff';g.stroke();
    stroke(g,-core*2.5,0,core*2.5,0,1,'#72e8ff8c');
  }
  function drawPurple(g,s,c) {
    const {x,y,elapsed:t,width:w}=c;
    if (!c.released) {
      const u=sat(t/.32);
      g.translate(s.player.x,s.player.y-20);
      // Two sources converge on the lane before its position locks.
      for(const sign of [-1,1]) {
        const color=sign===1?'#ff194a':'#1285ff';
        const d=(1-u*u)*w*.58;
        const px=d*sign,py=Math.sin(u*Math.PI)*16*sign;
        glow(g,px,py,25+11*u,color);
        ring(g,px,py,12+7*u,2,'#fff5ff');
        stroke(g,px,py,sign*w*.69,0,2,color);
      }
      if (u>.68) glow(g,0,0,68*(u-.68)/.32,'#c449ff');
      return;
    }
    const u=sat((t-.32)/.61), r=w*.5*(1-.8*u*u);
    g.translate(x,y);
    g.globalAlpha*=Math.pow(1-u,.72);
    // The bright violet edges delimit the actual lane at the instant of discharge.
    const light=g.createLinearGradient(-r*1.35,0,r*1.35,0);
    for(const [at,color] of [[0,'#5417ff00'],[.13,'#d67bff'],[.19,'#6e1fb4'],[.36,'#de65ff'],[.46,'#ffedff'],
      [.54,'#ffffff'],[.64,'#c987ff'],[.81,'#5022ac'],[.87,'#f68fff'],[1,'#9127fb00']]) light.addColorStop(at,color);
    g.fillStyle=light;
    g.beginPath();g.moveTo(-r*1.35,-y);g.lineTo(r*1.35,-y);
    g.ellipse(0,0,r*1.35,r*.36,0,0,Math.PI);
    g.closePath();g.fill();
    g.beginPath();g.ellipse(0,0,r,r*.3,0,0,Math.PI);
    g.strokeStyle='#f8dfff';g.lineWidth=2;g.stroke();
    for(const sign of [-1,1]) {
      stroke(g,sign*r,0,sign*r,-y,2,'#f8dfff');
      if(s.reduced)continue;
      g.beginPath();g.moveTo(sign*r,0);
      for(let i=1;i<=30;i++){
        const dx=seed(i+Math.floor(t*16)*sign)*(i%3?.12:.45);
        g.lineTo(sign*r*(1+dx),-y*i/30);
      }
      g.strokeStyle='#f8c4ff';g.lineWidth=2;g.stroke();
    }
    for(let i=0;i<(s.reduced?6:28);i++){
      const px=(i%2?-1:1)*r*(.32+seed(i)*.99),py=-y*((seed(i+5)+u*1.8)%1);
      stroke(g,px,py,px,py-26-75*seed(i+6),1+i%3,'#fff3ffbf');
    }
    if(!s.reduced) for (let j=0;j<3;j++){
      const k=(u*1.38+j/3)%1;
      g.beginPath();g.ellipse(0,-k*y,r*(1.13+k*.5),r*.28,-.08,.05,Math.PI*1.15);
      g.lineWidth=3;g.strokeStyle='#fde5ff';g.stroke();
    }
    glow(g,0,0,r*1.65,'#af38ff');
    g.beginPath();g.ellipse(0,0,r*1.35,r*.43,-.07,0,tau);
    g.strokeStyle='#e1aeff';g.lineWidth=2;g.stroke();
    glow(g,0,0,r*.8,'#f5ccff');
  }
  function sorcery(g,s,c) {
    g.save();
    if(c.id==='vortex') drawBlue(g,s,c);
    else if(c.id==='lance') drawPurple(g,s,c);
    else if (!c.released) {
      const u=c.elapsed/.16;
      g.translate(s.player.x,s.player.y-30);
      glow(g,0,0,46*u,'#ff1740');
      ring(g,0,0,42-27*u,2,'#ffc1ab');
      stroke(g,-u*46,0,u*46,0,1.8,'#fff5ee');
    }
    g.restore();
  }
  function voidSky(g,s) {
    const {t,out}=Skills.domainPose(s), x=D.WIDTH/2, y=D.HEIGHT*.365;
    const open=sat((t-.55)/.93)*(1-out);
    const reach=Math.hypot(D.WIDTH,D.HEIGHT);
    g.save();g.globalAlpha=open*(s.reduced?.48:.9);
    g.fillStyle='#020321';g.fillRect(0,0,D.WIDTH,D.HEIGHT);
    g.translate(x,y);
    // The iris echoes the six damage pulses, including when cut-ins are disabled.
    const pulse=s.ultimateShots && !s.reduced?sat(1-(t-1.38-(s.ultimateShots-1)*.45)/.42):0;
    const r=(D.WIDTH*.27+4*Math.sin(t*5))*open*(1-.09*pulse);
    if (!s.reduced) for (let i=0;i<210;i++) {
      const a=i*2.4+t*.17, u=(seed(i)+t*.45)%1, d=r*.82+u*u*reach;
      stroke(g,Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*d*(1+.42*u),Math.sin(a)*d*(1+.42*u),
        i%5?1.1:2.4,['#cdfbffbc','#916cffbe','#4064feaa'][i%3]);
    }
    const rim=g.createRadialGradient(0,0,0,0,0,r*2.4+1);
    for(const [at,color] of [[0,'#000013'],[.34,'#050424'],[.39,'#2a72ff'],[.408,'#ffffff'],[.44,'#65ecff'],[.56,'#282bfaa1'],[1,'#06061d00']]) rim.addColorStop(at,color);
    g.fillStyle=rim;g.fillRect(-3*r,-3*r,r*6,r*6);
    if (pulse) {
      g.save();g.globalAlpha*=pulse;
      ring(g,0,0,r+(1-pulse)*reach*.52,3,'#daffff');
      for(let i=0;i<48;i++){
        g.rotate(tau/48);
        const d=r*(1.03+seed(i)*.1);
        stroke(g,0,d,0,d+(9+32*seed(i+9))*pulse,i%4?1.5:4,'#a7fbff');
      }
      g.restore();
    }
    if (!s.reduced) for(let i=0;i<6;i++){
      g.save();g.rotate(Math.sin(t*.56+i*.09)*.44-.25);g.scale(1,.23+i*.013);
      ring(g,0,0,r*(1.12+i*.23),i===2?9:3,i%2?'#7deaffbd':'#8d68ffae');g.restore();
    }
    g.restore();
  }
  function domain(g,s) {
    const sheet=Stages.hull('infinity');
    if (!sheet || !s.cutIns) return;
    const p=Skills.domainPose(s),{t,frame,out}=p;
    const h=s.reduced?Math.min(290,p.height):p.height;
    const step=sat((t-1.18)/.32)*(1-out);
    const k=h/1024*(s.reduced?1:1+.22*step);
    const hover=s.reduced?0:step*Math.sin((t-1.21)*3.5)*8;
    const x=p.x-256*k,y=p.y-h*.32+step*27+hover;
    g.save();g.imageSmoothingEnabled=true;
    g.globalAlpha*=sat(t*14)*sat((4-t)*6);
    if (frame===0 && !s.reduced) {
      for (let i=3;i>0;i--) {
        const q=Skills.domainPose({...s,ultimateTime:s.ultimateTime+.04*i});
        g.save();g.globalAlpha*=.17;g.drawImage(sheet,0,0,512,1024,q.x-q.height*.25,q.y-q.height*.32,q.height*.5,q.height);g.restore();
      }
    }
    g.drawImage(sheet,frame*512,0,512,1024,x,y,512*k,1024*k);
    if (frame===2) {
      const cy=y+117*k;
      for(const dx of [217,259]) {
        const cx=x+dx*k;
        glow(g,cx,cy,13*k,'#19ccff');
        stroke(g,cx-31*k,cy,cx+31*k,cy,1.2,'#cbffff');
      }
      if (!s.reduced) {
        const pulse=sat(1-((t-1.38+.45)%.45)/.32)*step;
        const tx=x+240*k, ty=y+171*k;
        glow(g,tx,ty,18*k*pulse,'#6bebff');
        stroke(g,tx-47*k*pulse,ty,tx+47*k*pulse,ty,1.3,'#aeffff');
        const z=sat((t-1.28)/.41);
        g.globalAlpha*=1-z;ring(g,x+242*k,y+170*k,1+z*D.WIDTH,7,'#d1ffff');
      }
    }
    g.restore();
  }
  return {skill,cinematic,reactor,pose,guided,redOrb,sorcery,voidSky,domain};
})(window.IronGame);
