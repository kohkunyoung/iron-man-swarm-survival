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
    glow(g,x,y,edge+18,'#ff9720');
    ring(g,x,y,edge,1+8*(1-v),'#ffe372');
    ring(g,x,y,edge*.88,2,'#fff7c6');
    if (!s.reduced) {
      for (let i=0;i<9;i++) {
        const a=i*tau/9, delay=.04+.14*seed(i);
        const age=(v-delay)/.65;
        if (age<=0 || age>=1) continue;
        const z=r*(.23+.13*seed(i+8)),dist=edge*(.48+.23*seed(i+17));
        g.drawImage(US.fireball(Math.floor(age*20)),x+dist*Math.cos(a)-z,y+dist*Math.sin(a)-z-age*35,2*z,2*z);
      }
      for(let i=0;i<18;i++) {
        const a=i*2.4, z=seed(i), d=edge*(.35+.52*z);
        const u=sat((v-.22*seed(i+3))*1.5);
        if (!u || u===1) continue;
        const px=x+d*Math.cos(a),py=y+d*Math.sin(a)-u*u*38;
        const size=(13+z*33)*Math.sin(u*Math.PI);
        glow(g,px,py,size*1.42,'#ff6710');
        glint(g,px,py,size*.72,a);
      }
      for (let j=0;j<56;j++) {
        const a=j*2.4, d=edge*(.36+.85*seed(j+90)), dx=d*Math.cos(a),dy=d*Math.sin(a);
        stroke(g,x+dx*.8,y+dy*.8,x+dx,y+dy,1+j%3,j%2?'#fffacc':'#ff902a');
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
      const cx=D.WIDTH/2;
      g.fillStyle='#350421ee';g.fillRect(cx-91,y+50,182,26);
      g.fillStyle='#ff437f';g.fillRect(cx-91,y+76,182*u,3);
      g.font='bold 16px monospace';g.textAlign='center';
      g.fillStyle='#fff7f8';g.fillText(h.tag,cx,y+69);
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
  // The two new poses stay at the controllable pilot, never in a separate cut-in.
  function pose(g,s) {
    if (s.suit.id!=='kizaru' || !s.skills.length || s.ultimateTime) return false;
    const c=s.skills[s.skills.length-1], sheet=Stages.hull('techniques');
    if (!sheet || c.elapsed>.87) return false;
    const blade=c.id==='support', t=c.elapsed;
    const k=.08+(s.reduced?0:.063*Math.sin(Math.PI*t/.87));
    const hand=Skills.fingertip(s,{});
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
      g.drawImage(sheet,0,0,494,887,hand.x-426*k,hand.y-30*k,494*k,887*k);
      if (t<.42) glint(g,hand.x,hand.y,6+9*Math.sin(t*7),t*4);
    }
    g.restore();
    return true;
  }
  return {skill,cinematic,reactor,pose};
})(window.IronGame);
