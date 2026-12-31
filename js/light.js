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
    if (c.reflected && t<.52) {
      for(const r of [0,1,2]) {
        const theta=r*2*Math.PI/3+(s.reduced?0:t*8);
        const dist=21-13*sat(t/.27);
        ring(g,p.x+Math.cos(theta)*dist,p.y+Math.sin(theta)*dist,4,2,'#84fbff');
      }
    }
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
      if(c.reflected)stroke(g,p.x,p.y,x,y,w*2.56,'#55faff95');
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
          g.strokeStyle=c.reflected?'#81fff1':'#ffaa27';g.lineWidth=2.5;g.stroke();
        }
        glint(g,p.x,p.y,w*2.3,t*4);
      }
    }
    g.restore();
    if (c.blast) laserDome(g,s,x,y,c.radius,v);
  }

  function laserDome(g,s,x,y,r,v) {
    const reduced=s.reduced;
    const rise=1-(1-v)**6;
    const radius=r*(.09+.91*rise);
    // Keep the contact point inside the cap even for shots at the top edge.
    const base=Math.min(radius*.78,Math.max(0,radius+10-y));
    const fade=sat((1-v)*2.25);
    const alpha=g.globalAlpha*fade*(reduced?.6:1);
    g.save();
    g.translate(x,y+base);
    g.globalAlpha=alpha;
    const shock=radius*(1+.42*v);
    function footprint(size,width,color) {
      g.beginPath();g.ellipse(0,0,size,size*.18,0,0,tau);
      g.strokeStyle=color;g.lineWidth=width;g.stroke();
    }
    footprint(shock,5*(1-v)+1,'#ff981e99');
    footprint(shock,1.8,'#fff5bf');
    // The upper shell and the near half of its footprint share one silhouette.
    g.save();
    g.beginPath();
    g.arc(0,0,radius,Math.PI,tau);
    g.ellipse(0,0,radius,radius*.18,0,0,Math.PI);
    g.closePath();
    g.clip();
    const shell=g.createRadialGradient(0,0,0,0,0,radius);
    shell.addColorStop(0,'#ffffee');
    shell.addColorStop(.35,'#ffef75dc');
    shell.addColorStop(.72,'#ff821b79');
    shell.addColorStop(.91,'#ffae199b');
    shell.addColorStop(.98,'#fff476ed');
    shell.addColorStop(1,'#fffde1');
    g.fillStyle=shell;
    g.fillRect(-radius,-radius,2*radius,radius*1.2);
    // Animate the existing painted fire inside the shell, never below its lip.
    const atlas=Stages.hull('flare'), frame=5*v**.68;
    const size=radius*1.83;
    if (atlas) for (let j=Math.floor(frame);j<=Math.min(5,Math.floor(frame)+1);j++) {
      g.globalAlpha=alpha*(1-Math.abs(j-frame))*.82;
      g.drawImage(atlas,j%3*512,Math.floor(j/3)*512,512,512,-size/2,-size*(.57+.19*v),size,size);
    }
    g.globalAlpha=alpha;
    glow(g,0,-radius*.12,radius*(.86-.48*v),'#ffdc40');
    g.restore();
    g.beginPath();g.arc(0,0,radius,Math.PI,tau);
    g.strokeStyle='#fffbd4';g.lineWidth=2+3*(1-v);g.stroke();
    footprint(radius,2.5,'#fffed5');
    if (!reduced) {
      // Short, tapered ejecta fan away from the rim, then fall under gravity.
      g.globalCompositeOperation='lighter';
      for (let j=0;j<26;j++) {
        const a=Math.PI*(j+.2+.6*seed(j))/26, dx=Math.cos(a),dy=-Math.sin(a);
        const d=radius*(.92+(.28+.48*seed(j+27))*Math.sqrt(v));
        const px=dx*d,py=dy*d+v*v*r*.44;
        const len=(1-v)*(7+seed(j)*24);
        stroke(g,px,py,px-dx*len,py-dy*len,2,'#ff9f2a');
        stroke(g,px,py,px-dx*len*.52,py-dy*len*.52,1.3,'#fffbb9');
      }
      glint(g,0,-base,r*(.38-.32*v),v);
    }
    g.restore();
  }

  function sword(g,s,c) {
    const t=c.elapsed, a=c.angle;
    const {x,y}=c.origin;
    const len=Math.hypot(D.WIDTH,D.HEIGHT);
    const draw=sat(t/.18),fade=sat((1.03-t)/.39);
    g.save();g.translate(x,y);
    const alpha=g.globalAlpha*fade;
    const arc=c.trail??Math.min(a,1.22);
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
    g.save();
    if (p.flipped) {g.translate(2*x+sw*k,0);g.scale(-1,1);}
    g.drawImage(sheet,sx,sy,sw,sh,x,y,sw*k,sh*k);
    g.restore();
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

  // A narrow bevel, two planes of glass and a travelling specular reflection.
  // Keep its long axis perpendicular to the incoming ray at a reversal.
  function facet(g,x,y,angle,age,size,reduced) {
    const open=sat((age+.075)/.075), fade=1-sat(age/.24);
    if (!open || !fade) return;
    g.save();g.translate(x,y);g.rotate(angle);
    const a=g.globalAlpha*fade*open;
    g.globalAlpha=a;
    g.scale(size*(.06+.94*open),size*(.35+.65*open));
    const rim=g.createLinearGradient(-10,-32,12,31);
    rim.addColorStop(0,'#fffde5');rim.addColorStop(.31,'#ffcb54');
    rim.addColorStop(.55,'#fff');rim.addColorStop(1,'#c07a1e');
    const glass=g.createLinearGradient(0,-30,0,30);
    glass.addColorStop(0,'#ffcf49');glass.addColorStop(.29,'#fff4a2');
    glass.addColorStop(.3,'#678985');glass.addColorStop(.72,'#173745');
    glass.addColorStop(1,'#ffb127');
    const edge=()=>{
      g.beginPath();g.moveTo(0,-36);g.lineTo(10,-20);g.lineTo(12,14);
      g.lineTo(1,36);g.lineTo(-10,20);g.lineTo(-12,-14);g.closePath();
    };
    g.save();g.translate(4,0);edge();g.fillStyle='#734006';g.fill();
    g.strokeStyle='#ffb532';g.lineWidth=1.5;g.stroke();g.restore();
    edge();g.fillStyle=glass;g.fill();g.strokeStyle=rim;g.lineWidth=2.6;g.stroke();
    g.save();g.clip();
    g.fillStyle='#bffffd6c';g.fillRect(-12,-33,10,68);
    if(!reduced){
      const v=-34+sat((age+.055)/.15)*78;
      stroke(g,-13,v+12,13,v-12,6,'#ffffedbd');
      stroke(g,-13,v+20,13,v-4,1.5,'white');
    }
    g.restore();
    stroke(g,0,-34,1,33,1.4,'#fffbe3');
    if (!reduced && age>0) {
      for(const side of [-1,1]){
        const d=36+age*50;
        stroke(g,1,side*d,1,side*(d+8),1.4,'#fff5b8');
        for(let j=0;j<3;j++){
          const u=age*(85+seed(j)*76), px=9+u*seed(j+5),py=side*(6+j*6+u);
          stroke(g,px,py,px+4*fade,py+7*side*fade,2.1*fade,'#ffe776');
        }
      }
    }
    glint(g,0,0,8+19*sat(1-Math.abs(age)/.11),0);
    g.restore();
  }

  function lightPath(g,a,b,life,reduced) {
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d<1 || life<=0)return;
    g.save();g.translate(a.x,a.y);g.rotate(Math.atan2(dy,dx));
    g.globalAlpha*=life;
    const h=life*(reduced?3:6);
    if(!reduced){
      stroke(g,0,0,d,0,6*h,'#ff8a1230');
      stroke(g,0,0,d,0,3*h,'#ffb62562');
      // Dispersed edge colors pull apart as the beam cools.
      const split=(1-life)*7+2;
      stroke(g,0,0,d*.82,split,1.25,'#9affed');
      stroke(g,d*.16,-split,d,0,1.7,'#ffbb39');
    }
    stroke(g,0,0,d,0,h*1.7,'#ffbd2a');
    stroke(g,0,0,d,0,h,'#fff785');
    stroke(g,0,0,d,0,h*.47,'#fff');
    if(!reduced){
      for(let i=0;i<Math.min(13,d/18);i++){
        const u=(seed(2*i)+.32*(1-life))%1;
        const y=(i%2?1:-1)*(6+seed(i+3)*14)*(1-u*.72);
        stroke(g,d*u,y,d*u+Math.min(d*(1-u),5+seed(i)*26),y*.7,1.4,i%3?'#ffe479':'#fff');
      }
    }
    g.restore();
  }

  function mirrorStrike(g,hit,age,reduced) {
    const k=sat(age/(hit.finisher?.29:.165));
    if(k>=1)return;
    const u=1-(1-k)**3,r=(hit.finisher?78:44)*(reduced?.62:1);
    g.save();g.translate(hit.x,hit.y);g.rotate(Math.atan2(hit.vy,hit.vx));
    g.globalAlpha*=(1-k);
    // The luminous point punches beyond the actual contact. The trailing
    // pressure front spreads across the incoming vector, never ahead of it.
    g.save();g.scale(.45+u*.21,1);
    ring(g,0,0,r*(.24+u*.69),1+3*(1-k),'#fff39d');
    if(hit.finisher && !reduced)ring(g,0,0,r*(.35+u*.75),1.6,'#ffbf40');
    g.restore();
    if(!reduced){
      for(let j=0;j<(hit.finisher?19:10);j++){
        const a=(seed(j*3+5)-.5)*3.3,dx=Math.cos(a),dy=Math.sin(a);
        const d=r*(.26+seed(j+3))*(.18+u);
        const tail=d*(.28+.7*k);
        stroke(g,dx*tail,dy*tail,dx*d,dy*d,1+seed(j)*2,j%3?'#ffd858':'#ffffe5');
      }
    }
    g.globalCompositeOperation='lighter';
    glint(g,0,0,r*(1-k)*.84,.08+k*.5);
    g.restore();
  }

  // The same scan edge consumes and reconstructs the flight pose. The loop
  // samples no background pixels and can be run at any point in the cast.
  function reform(g,s,c,visible) {
    const art=Stages.hull('kizaruFlight');
    if (!art || visible<=0)return;
    const size=D.PILOT_SIZE,top=-size/2,edge=top+size*visible;
    g.save();g.translate(c.origin.x,c.origin.y);
    if(D.reversed(s))g.scale(-1,1);
    g.globalAlpha=1;
    g.drawImage(art,264,0,264,264*visible,top,top,size,size*visible);
    if(!s.reduced){
      g.globalCompositeOperation='lighter';
      g.globalAlpha=s.opacity*Math.sin(Math.PI*visible);
      glow(g,0,edge,24,'#ffb82d');
      stroke(g,-25,edge,25,edge,2.2,'#fffbdc');
      for(let j=0;j<13;j++){
        const u=(seed(j)+1-visible)%1;
        const x=(seed(j+3)-.5)*48;
        stroke(g,x,edge+u*26,x*.92,edge+u*26+3+u*9,1.6,'#ffdd6e');
      }
    }
    g.restore();
  }

  function reflections(g,s,c) {
    const t=c.elapsed, reduced=s.reduced;
    const returning=c.back?sat((t-c.back.at)/c.home):0;
    const form=Math.max(1-sat(t/c.wind),sat((returning-.7)/.30));
    const path=c.trail.slice();
    if(c.back && c.back!==path.at(-1))path.push(c.back);
    path.push(c);
    g.save();
    g.globalAlpha=s.opacity;
    g.lineCap='round';
    // Dim the home mark while away, then draw its arcs back to the pilot.
    const {x,y}=c.origin;
    const radius=19+11*(1-form);
    for(let j=0;j<4;j++){
      const a=j*tau/4+(reduced?0:t*2);
      g.beginPath();g.arc(x,y,radius,a,a+.95);
      g.strokeStyle='#fff4a9';g.lineWidth=1.6;g.stroke();
      if(!reduced)stroke(g,x+Math.cos(a)*(radius-4),y+Math.sin(a)*(radius-4),
        x+Math.cos(a)*(radius+3),y+Math.sin(a)*(radius+3),1.7,'#ffba23');
    }
    const tail=reduced?.11:.315;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      // Age a segment from the instant its tip arrives, not its launch.
      const age=Math.max(0,t-(b.at??t));
      const life=sat(1-age/tail)*(1-returning**3);
      lightPath(g,a,b,life,reduced);
    }
    if(c.via){
      const a=c.trail.at(-1),v=c.via;
      facet(g,v.x,v.y,Math.atan2(v.y-a.y,v.x-a.x),t-v.at,1,reduced);
    }
    for(let i=1;i<c.trail.length;i++){
      const a=c.trail[i-1],p=c.trail[i],age=t-p.at;
      if(age>.30)continue;
      const angle=Math.atan2(p.y-a.y,p.x-a.x);
      if(p.turn)facet(g,p.x,p.y,angle,age,1,reduced);
      if(p.hit){
        // A change of target reflects directly off the contact. A single
        // hull instead uses the outboard mirrors drawn above.
        if(!reduced && p.normal!=null)facet(g,p.x,p.y,p.normal,age,.64,false);
        mirrorStrike(g,p,age,reduced);
      }
    }
    const last=path.at(-2),angle=Math.atan2(c.y-last.y,c.x-last.x);
    g.save();g.translate(c.x,c.y);g.rotate(angle);
    g.globalAlpha=Math.max(.65,s.opacity)*(1-form);
    g.globalCompositeOperation='lighter';
    const length=Math.min(74,Math.hypot(c.x-last.x,c.y-last.y));
    if(!reduced && length>2){
      g.beginPath();g.moveTo(-length,0);g.lineTo(-4,-7);g.lineTo(13,0);
      g.lineTo(-4,7);g.closePath();g.fillStyle='#fff8a4';g.fill();
    }
    glint(g,0,0,reduced?14:23,0);
    g.restore();
    reform(g,s,c,form);
    g.restore();
  }
  function skill(g,s,c) {
    if (c.id==='mirror') return reflections(g,s,c);
    if (c.id==='strike') laser(g,s,c); else sword(g,s,c);
  }
  // Skill poses stay on the pilot's hitbox during touch movement.
  function pose(g,s) {
    if (s.suit.id!=='kizaru' || !s.skills.length || s.ultimateTime) return false;
    const c=s.skills.find(o=>o.id==='strike' && o.elapsed<.52)||s.skills.at(-1);
    const sheet=Stages.hull(c.id==='strike'?'pilots':'techniques');
    if (!sheet || c.elapsed>.87 || (s.ray && c.id==='strike' && c.elapsed>=.52)) return false;
    const blade=c.id==='support', t=c.elapsed;
    const k=.08+(s.reduced?0:.063*Math.sin(Math.PI*t/.87));
    const hand=Skills.fingertip(s,c.id==='strike'?c:{});
    g.save();
    g.imageSmoothingEnabled=true;
    if (D.reversed(s)) {g.translate(2*hand.x,0);g.scale(-1,1);}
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
      const follow=t>.64 && !s.reduced;
      g.drawImage(sheet,follow?1183:592,0,590,887,follow?-420:-295,follow?-257:-143,590,887);
    } else {
      const w=sheet.width/4, scale=hand.k, size=scale*w;
      g.drawImage(sheet,hand.frame*w+1,0,w-2,w,hand.x-hand.dx*scale-size/2,hand.y-hand.dy*scale-size/2,size,size);
      if (t<.42) glint(g,hand.x,hand.y,6+9*Math.sin(t*7),t*4);
    }
    g.restore();
    return true;
  }
  function guided(g,s) {
    const {points,port,width}=s.ray;
    const focused=s.map.code==='USA';
    g.save();g.lineCap=focused?'butt':'round';g.lineJoin='round';
    const tip=points[0];
    // A wide, round cap would cover the wrist. Taper the first few pixels.
    if (focused && tip.y-points[1].y>5) {
      const x=tip.x,y=tip.y;
      g.beginPath();g.moveTo(x-2,y);g.lineTo(x+2,y);
      g.lineTo(x+width,y-16);g.lineTo(D.WIDTH+32,y-16);
      g.lineTo(D.WIDTH+32,-32);g.lineTo(-32,-32);
      g.lineTo(-32,y-16);g.lineTo(x-width,y-16);
      g.closePath();g.clip();
    }
    g.beginPath();g.moveTo(tip.x,tip.y);
    for(const p of points) g.lineTo(p.x,p.y);
    for (const [scale,color] of [[1.78,'#ff9e1039'],[1,'#ff8f1a'],[.76,'#ffe43e'],[.43,'#ffffe5']]) {
      g.lineWidth=width*scale;g.strokeStyle=color;g.stroke();
    }
    if (!s.reduced) {
      g.lineWidth=3;g.strokeStyle='#ffffff';g.setLineDash([32,64]);
      g.lineDashOffset=-s.time*870;g.stroke();g.setLineDash([]);
    }
    g.restore();
    if (!s.reduced) {
      g.save();
      glint(g,tip.x,tip.y,focused?8:17,s.time*3);
      if (port) glint(g,port.x,port.y,19+5*Math.sin(s.time*35),s.time*4);
      g.restore();
    }
  }
  // The painted cels have irregular gutters. Feather each cut once, keeping
  // the corona and ink flecks while excluding the adjacent row's glow.
  const orbs=[];
  function cel(row,index) {
    const sheet=Stages.hull('sorcery');
    if(!sheet)return null;
    const id=4*row+index;
    if (orbs[id])return orbs[id];
    const canvas=document.createElement('canvas');canvas.width=canvas.height=304;
    const ctx=canvas.getContext('2d');
    if (!ctx)return null;
    const x=[[157,451,741,1075],[151,446,740,1068],[156,451,739,1077],[152,435,736,1066]][row][index];
    const y=[165,459,778,1086][row],a=[138,144,149,167][index];
    ctx.drawImage(sheet,x-a,y-a,2*a,2*a,0,0,304,304);
    const edge=ctx.createRadialGradient(152,152,96,152,152,152);
    edge.addColorStop(0,'#000');edge.addColorStop(.69,'#000c');edge.addColorStop(1,'#0000');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=edge;ctx.fillRect(0,0,304,304);
    orbs[id]=canvas;
    return canvas;
  }
  function energy(g,row,u,x,y,size,angle=0) {
    if(size<1)return;
    const i=Math.min(3,Math.floor(sat(u)*3)),k=sat(u)*3-i;
    const sheet=cel(row,i);
    if(!sheet)return;
    g.save();g.translate(x,y);g.rotate(angle);g.imageSmoothingEnabled=true;
    const alpha=g.globalAlpha;
    g.globalAlpha=alpha*(1-k*k);
    g.drawImage(sheet,-size/2,-size/2,size,size);
    if(k) {g.globalAlpha=alpha*k;g.drawImage(cel(row,i+1),-size/2,-size/2,size,size);}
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
    energy(g,0,.45+.15*Math.sin(age*31),0,0,r*3.3,age*2.9);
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
    energy(g,1,sat(t/.72)*.86+pulse*.14,0,0,r*(.71+.6*charge),-spin*.37);
    g.rotate(-.38);
    g.beginPath();g.ellipse(0,0,core*2.08,core*.58,0,0,Math.PI*1.13);
    g.lineWidth=2.3;g.strokeStyle='#93efff';g.stroke();
    stroke(g,-core*2.5,0,core*2.5,0,1,'#72e8ff8c');
  }
  function drawPurple(g,s,c) {
    const {x,y,elapsed:t,width:w}=c;
    if (!c.released) {
      const u=sat(t/D.PURPLE_CHARGE), a=1-sat((u-.57)/.38);
      const spin=t*(s.reduced?.2:4)*(1+.45*u);
      g.translate(x,y);
      // The channel stays aligned with the locked player, even at the edges.
      for(const sign of [-1,1]) {
        const color=sign===1?'#ff2259':'#168cff';
        const d=(1-u*u)*w*.51;
        const px=d*sign*Math.cos(spin),py=Math.sin(spin)*d*sign*.48;
        stroke(g,sign*w/2,0,sign*w/2,-y,1.5,'#eec0ff51');
        if(!s.reduced) {
          for(let i=1;i<=11;i++) {
            const phi=spin-i*.079;
            stroke(g,d*sign*Math.cos(phi),Math.sin(phi)*d*sign*.48,
              d*sign*Math.cos(phi-.097),Math.sin(phi-.097)*d*sign*.48,Math.max(.7,(12-i)*a*.66),color+'ba');
          }
        }
        glow(g,px,py,31+9*u,color);
        energy(g,sign===1?0:1,.28+.38*u,px,py,67+36*u,spin*sign);
        ring(g,px,py,9+5*u,1.5,'#fff5ff');
      }
      energy(g,2,sat((u-.25)*.93),0,0,w*(.56+.89*u),-.54*spin);
      const r=w*.53;
      ring(g,0,0,r,4,'#1e0d35d9');
      g.beginPath();g.arc(0,0,r,-tau/4,tau*(u-.25));
      g.strokeStyle='#fff0ff';g.lineWidth=3;g.stroke();
      const pos=Math.max(-x+37,Math.min(0,D.WIDTH-x-37)), top=y>98?-r-16:r+49;
      g.font='400 18px "Russo One", sans-serif';g.textAlign='center';g.lineWidth=4;
      const label=Math.max(0,D.PURPLE_CHARGE-t).toFixed(1)+' s';
      g.strokeStyle='#1f0e43';g.strokeText(label,pos,top);
      g.fillStyle='#ffecff';g.fillText(label,pos,top);
      return;
    }
    const u=sat((t-D.PURPLE_CHARGE)/.61), r=w*.5*(1-.8*u*u);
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
    energy(g,2,.62+u*.38,0,0,2.9*r,t);
    if(!s.reduced) energy(g,2,.75+u*.24,0,-Math.min(1,u*4)*y,3.9*r,-t);
  }
  function sorcery(g,s,c) {
    g.save();
    if(c.id==='vortex') drawBlue(g,s,c);
    else if(c.id==='lance') drawPurple(g,s,c);
    else if (!c.released) {
      const u=c.elapsed/.16;
      g.translate(s.player.x,s.player.y-30);
      glow(g,0,0,46*u,'#ff1740');
      energy(g,0,u*.53,0,0,109,.7*u);
      ring(g,0,0,42-27*u,2,'#ffc1ab');
      stroke(g,-u*46,0,u*46,0,1.8,'#fff5ee');
    }
    g.restore();
  }
  // Reference timing scaled to the four-second skill: the vanishing point
  // moves in from the left, the field bleaches, then the horizon tears open.
  function voidSky(g,s) {
    const {t,out}=Skills.domainPose(s), W=D.WIDTH,H=D.HEIGHT;
    const reach=Math.hypot(W,H),reduced=s.reduced || !s.cutIns;
    const open=sat(t/.25)*(1-out), cut=sat((t-1.78)/.18);
    const x=W*(.092+.28*sat(t/1.73)-.091*cut),y=H*(.345+.047*cut);
    g.save();g.globalAlpha=open*(reduced?.56:1);
    g.fillStyle='#02030c';g.fillRect(0,0,W,H);
    g.translate(x,y);
    if (cut<1) {
      const speed=reduced?.06:.87;
      const tunnel=g.createRadialGradient(0,0,0,0,0,reach);
      for(const [i,c] of [[0,'#100816'],[.21,'#160913'],[.62,'#3e092b'],[1,'#1b041d']])tunnel.addColorStop(i,c);
      g.fillStyle=tunnel;g.fillRect(-x,-y,W,H);
      const heat=sat((t-1)/.85);
      for(let i=0;i<(reduced?50:289);i++) {
        const a=i*2.4+t*speed*.024, v=(seed(i*2)+t*speed*(.43+.45*seed(i+6)))%1;
        const d=11+reach*v*v*v, length=(.1+.8*seed(i+37))*(d+24);
        const dx=Math.cos(a),dy=Math.sin(a),n=seed(i+72);
        const color=['#c8136f80','#e84b99a1','#a834c69e','#fa99b4bf','#ffeff9e0'][i%5];
        stroke(g,dx*d,dy*d,(d+length)*dx,(d+length)*dy,(.45+n**3*3.5)*(1+heat),color);
      }
      glow(g,0,0,20+heat*reach,'#fe76bd');
      if(!reduced) for(let j=0;j<42;j++) {
        const d=(t*.85+seed(j))%1;
        const px=d*d*W*.72, py=(seed(j+48)-.63)*px*1.65;
        glow(g,px,py,2+seed(j+7)*11,'#ffc6e7');
      }
    }
    if (cut>0) {
      const pulse=reduced?0:sat(1-(t-1.82-(s.ultimateShots-1)*.365)/.36);
      const r=Math.min(W*.191,H*.145)*(1+.035*pulse);
      // Blue-grey ink clouds extend across the right half of the field.
      g.save();
      for (let j=0;j<(reduced?26:94);j++) {
        const q=seed(j), z=(q-.35)*W*2.2;
        const d=(seed(j+70)-.5)*r*(1.18+seed(j+4))+.12*z;
        const m=r*(.18+.64*seed(j+17)),dx=z+9*Math.cos(t*1.2+j),dy=d+8*Math.sin(t*1.5+j);
        const gas=g.createRadialGradient(dx,dy,0,dx,dy,m);
        gas.addColorStop(0,j%3?'#ccdff352':'#7287b4a0');gas.addColorStop(1,'#31588000');
        g.fillStyle=gas;g.fillRect(dx-m,dy-m,m*2,m*2);
      }
      g.restore();
      for (let j=0;j<154;j++) {
        const z=W*(seed(j)-.31),v=H*(seed(j+391)-.4);
        g.fillStyle=j%3?'#9ccfff8a':'#fff';
        g.fillRect(z,v,1+(j%2),1);
      }
      energy(g,3,.45+.16*Math.cos(t*2.84),0,0,r*6.41,(t-2)*.19);
      const edge=g.createRadialGradient(0,0,0,0,0,r*2.88);
      for(const [p,c] of [[0,'#000006'],[.335,'#01030a'],[.355,'#d3dbf378'],[.412,'#a4d5ff48'],[.57,'#14192761'],
        [.65,'#acdfff50'],[.69,'#fffbd4aa'],[.707,'#ed9d836e'],[.732,'#79ccf983'],[.865,'#464f7500'],[1,'#00000000']]) edge.addColorStop(p,c);
      g.fillStyle=edge;g.fillRect(-3*r,-3*r,6*r,6*r);
      g.save();g.rotate(-t*.46);
      for(let i=0;i<20;i++) {
        g.rotate(.69);g.beginPath();
        g.arc(0,0,r*(1.84+.29*seed(i)),0,.5+seed(i+16)*.96);
        g.strokeStyle=i%3?'#fff6e5ac':'#cbf2ffcc';g.lineWidth=i%4===0?2:1;g.stroke();
      }
      g.restore();
      if (pulse) ring(g,0,0,r*(1.1+2*(1-pulse)),2,'#dbfdff9c');
    }
    g.restore();
  }
  // The target itself recedes instead of pasting a still of a different enemy
  // over the battle. Nothing in the simulation is scaled by the camera.
  function domainCamera(g,s) {
    const {t,out}=Skills.domainPose(s), b=s.boss || s.enemies.find(e=>!e.dead && e.y>0);
    if (!b || !s.cutIns || s.reduced) return;
    const pull=sat(t/1.8), z=pull*pull*(3-2*pull);
    const scale=1+((s.boss?1.47:2.4)*(1-z)-(s.boss?.37:0)*z)*(1-out);
    g.translate((1-out)*(.58*D.WIDTH-b.x), (1-out)*(.428*D.HEIGHT-b.y));
    g.translate(b.x,b.y);g.scale(scale,scale);g.translate(-b.x,-b.y);
  }
  function voidFront(g,s) {
    const {t,out}=Skills.domainPose(s), W=D.WIDTH,H=D.HEIGHT, reduced=s.reduced || !s.cutIns;
    const flash=sat(1-Math.abs(t-1.825)/.155);
    g.save();
    if (flash) {
      g.fillStyle='#fffbff';g.globalAlpha=flash*(reduced?.15:1);g.fillRect(0,0,W,H);
    }
    if (t>3) {
      g.globalAlpha=(1-out)*(reduced?.32:.93);
      const p=sat((t-3)/.36);
      g.translate(W,H*.29);g.rotate(-.41);
      const length=W*1.34*p;
      const color=g.createLinearGradient(0,0,-length,0);
      color.addColorStop(0,'#ffffff');color.addColorStop(.85,'#e6f3ff');color.addColorStop(1,'#d5ffff00');
      g.fillStyle=color;g.beginPath();
      for(let j=0;j<2;j++)for(let i=0;i<=84;i++){
        const a=j?1-i/84:i/84;
        const d=(.25+seed(i+35*j))*(W*(.175-.166*a)+6)*(j?-1:1)*p;
        g.lineTo(-a*length,d);
      }
      g.closePath();g.fill();
      for(let j=0;j<(reduced?16:154);j++){
        const a=seed(j+62),dx=-a*length,dy=(seed(j)-.5)*W*.42*(1-a);
        g.beginPath();g.arc(dx,dy,1+(1-a)*16*seed(j+1),0,tau);g.fill();
      }
    }
    g.restore();
  }
  function stun(g,s) {
    const W=D.WIDTH,H=D.HEIGHT, a=sat(s.stasis*5);
    g.save();
    g.globalAlpha=a;
    const grad=g.createLinearGradient(0,0,0,H);
    grad.addColorStop(0,'#97e7ff45');grad.addColorStop(.72,'#506ec325');grad.addColorStop(1,'#759afe00');
    g.fillStyle=grad;g.fillRect(0,0,W,H);
    const units=s.enemies.slice();
    if(s.boss && !s.boss.dead) units.push(s.boss);
    for(const u of units) {
      if(u.dead)continue;
      const x=u.x,y=u.y,r=u.def?Math.min(111,u.width*.48):u.r+5;
      g.save();g.translate(x,y);
      g.scale(1,.52);
      ring(g,0,0,r,2.6,'#16376a');ring(g,0,0,r,1.3,'#bbfcff');
      for(let i=0;i<4;i++){
        const a=i*tau/4+s.time*1.88;
        glint(g,r*Math.cos(a),r*Math.sin(a),u.def?12:6,.5);
      }
      g.restore();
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
  return {skill,cinematic,reactor,pose,guided,energy,stun,domainCamera,voidFront,redOrb,sorcery,voidSky,domain};
})(window.IronGame);
