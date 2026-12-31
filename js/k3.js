'use strict';
// K3 Shadow is an arcade concept. A single pose drives the turret art, the
// collision segment and the trajectory. Angles are measured from screen down.
window.IronGame.K3=(function({Data:D,Tactics:T,Audio:A}){
  const clamp=T.clamp, sat=u=>clamp(u,0,1), ease=u=>sat(u)**2*(3-2*sat(u));
  const scale=.342, length=716*scale;
  function mount(b){
    const kick=1-sat((b.elapsed-(b.discharge??-1))/.27);
    return {x:b.x,y:b.y-116*scale,a:b.barrel,reach:length-15*kick*kick};
  }
  function muzzle(b){
    const m=mount(b);
    return {x:m.x+m.reach*Math.sin(m.a),y:m.y+m.reach*Math.cos(m.a)};
  }
  function railContact(b,a,z,r){
    const m=mount(b),sin=Math.sin(m.a),cos=Math.cos(m.a);
    const dx=z.x-a.x,dy=z.y-a.y,x=a.x-m.x,y=a.y-m.y;
    let lo=0,hi=1;
    for(const [p,d,min,max] of [[x*cos-y*sin,dx*cos-dy*sin,-12-r,12+r],
        [x*sin+y*cos,dx*sin+dy*cos,68-r,m.reach+r]]){
      if(Math.abs(d)<1e-8){if(p<min||p>max)return;continue;}
      const t=(min-p)/d,v=(max-p)/d;
      lo=Math.max(lo,Math.min(t,v));hi=Math.min(hi,Math.max(t,v));
      if(lo>hi+1e-9)return; // A segment ending exactly at the muzzle can round past 1.
    }
    lo=sat(lo);
    return {x:a.x+lo*dx,y:a.y+lo*dy,u:lo,rail:true};
  }
  function locate(b){
    b.width=640*scale;b.height=930*scale;
    b.x=D.WIDTH/2+Math.sin(b.travel)*Math.min(66,D.WIDTH*.14);
    b.y=187+Math.sin(b.travel*2)*10;
    // Chassis hardpoints are independent of turret yaw.
    const ports=[[-201,165,17],[205,165,17],[0,-351,20],[0,-116,29]];
    b.parts.forEach((p,i)=>{
      const [dx,dy,r]=ports[i];
      const x=b.x+dx*scale,y=b.y+dy*scale;
      Object.assign(p,{x,y,r});Object.assign(p.ports[0],{x,y});
      if(i===2){p.ports[0].x=x-20;Object.assign(p.ports[1],{x:x+20,y});}
    });
  }
  function salvo(s,b,move,payload){
    const rage=move==='rage',sign=b.round%2?1:-1;
    const pods=b.parts.slice(0,2).filter(p=>!p.dead);
    const mark=T.sight(s);
    const rocket=(p,delay,dx,dy)=>{
      const h=payload(s,'intercept',p,delay);
      h.x1=clamp(mark.x+dx,38,D.WIDTH-38);h.y1=clamp(mark.y+dy,130,D.HEIGHT-40);
      h.bend=p.index?48:-48;h.arc=0;h.radius=32;h.flight=.87;
      h.k3Pod=true;
    };
    b.sinceRage=(b.sinceRage||0)+1;
    if(rage){
      b.rage={at:b.elapsed,end:b.elapsed+3.82,role:'overload'};
      b.sinceRage=0;b.nextRage=b.elapsed+12;b.ragedExposed=b.exposed;
    }
    if(rage || move==='crossLock'||move==='outrider'){
      pods.forEach((p,i)=>{
        const side=p.index?1:-1;
        rocket(p,.82+i*.19,side*(rage?96:76),-21);
        if(move==='outrider')rocket(p,1.53+i*.19,-side*29,24);
      });
      if(pods.length)A.playEnemyLockOn();
      if(move==='outrider' && pods.length){b.timer=2.83;return;}
    }
    const offsets=rage?[0,-sign*88,sign*58]:
      move==='bracketFire'?[-sign*65,0,sign*65]:move==='doubleTap'?[0,0]:[0];
    const cycle=b.railCycle={offsets,index:0,x:mark.x,y:mark.y,move};
    charge(s,b,cycle);
  }
  function charge(s,b,cycle){
    const {index,move,offsets}=cycle;
    const p=move==='doubleTap'?T.sight(s):cycle;
    const m=mount(b),split=move==='splitDart';
    const dx=clamp(p.x+offsets[index],14,D.WIDTH-14)-m.x;
    // Tracking ends before the warning settles. Power loss buys extra time.
    const a=clamp(Math.atan2(dx,Math.max(p.y-m.y,length+25)),-.82,.82);
    const delay=(index?.77:move==='crossLock'?1.36:1.12)+(b.parts[2].dead?.32:0);
    const range=split?length+104:(D.HEIGHT+22-m.y)/Math.cos(a);
    const h={kind:'railShot',railShot:true,signature:true,source:b.parts[3],a,split,
      maxWarn:delay,warn:delay,life:.26,duration:.26,radius:0,
      x0:m.x+Math.sin(a)*length,y0:m.y+Math.cos(a)*length,
      x1:m.x+Math.sin(a)*range,y1:m.y+Math.cos(a)*range};
    cycle.h=h;s.hazards.push(h);
    A.signature('railCharge');
  }
  function move(b,s,dt){
    b.sceneTime=s.time;b.trackScroll=s.scroll;
    const cycle=b.railCycle;
    if(!cycle){
      b.travel+=dt*(b.parts[2].dead?.42:.86);
      b.barrel+=clamp(-b.barrel,-dt*1.75,dt*1.75);
      return;
    }
    const h=cycle.h;
    b.barrel+=clamp(h.a-b.barrel,-dt*3.9,dt*3.9);
    if(h.done && b.elapsed-b.discharge>.31){
      if(++cycle.index<cycle.offsets.length)charge(s,b,cycle);
      else {
        b.railCycle=null;
        b.timer=b.exposed?.41:.65;
      }
    }
  }
  function track(s,h,dt,fire,crater){
    const b=s.boss;
    if(!b||b.dead)return false;
    h.liveStep=!h.done;
    if(h.done)return (h.life-=dt)>0;
    if(!h.launched){
      h.warn-=dt;
      if(!h.locked && h.warn<=.42) {h.locked=true;A.signature('railLock');}
      if(h.warn>0 || Math.abs(b.barrel-h.a)>.001)return true;
      const o=muzzle(b);
      h.x=h.x0=o.x;h.y=h.y0=o.y;
      h.launched=true;b.discharge=b.elapsed;b.shock=.31;
      h.speed=1510+190*s.rank;h.radius=9;
      A.signature('railShot');
    }
    h.lastX=h.x;h.lastY=h.y;
    const step=Math.min(h.speed*dt,Math.hypot(h.x1-h.x,h.y1-h.y));
    h.x+=step*Math.sin(h.a);h.y+=step*Math.cos(h.a);
    if(h.y>=h.y1-.01 || h.x< -14 || h.x>D.WIDTH+14){
      h.done=true;h.x1=h.x;h.y1=h.y;
      if(h.split){
        T.effect(s,'burst',h.x,h.y,'#c4faff',57,.34);
        for(const i of [-3,-2,-1,1,2,3])fire(s,h,Math.PI/2-h.a+i*.185,211,'cross');
        A.signature('separate');
      }else{
        crater(s,{x1:clamp(h.x,4,D.WIDTH-4),y1:Math.min(h.y,D.HEIGHT-4),radius:32});
      }
    }
    return true;
  }
  function stroke(g,x,y,xx,yy,width,color){
    g.strokeStyle=color;g.lineWidth=width;
    g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  function glow(g,x,y,r,color,intensity){
    if(intensity<=0)return;
    const f=g.createRadialGradient(x,y,0,x,y,r);
    f.addColorStop(0,'#ffffff');f.addColorStop(.23,color);f.addColorStop(1,color+'00');
    g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=sat(intensity);
    g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2);g.restore();
  }
  function arc(g,x,y,xx,yy,t,power){
    g.beginPath();g.moveTo(x,y);
    for(let i=1;i<14;i++){
      const u=i/14,k=Math.sin(u*Math.PI);
      g.lineTo(x+(xx-x)*u+power*k*Math.sin(78*t+i*17),y+(yy-y)*u+power*k*Math.cos(43*t+i*3));
    }
    g.lineTo(xx,yy);
    g.strokeStyle='#26cbff9a';g.lineWidth=3.4;g.stroke();
    g.strokeStyle='#d8ffff';g.lineWidth=1.1;g.stroke();
  }
  function trail(g,s,h){
    const d=Math.hypot(h.x1-h.x0,h.y1-h.y0),t=s.time;
    const turning=!h.launched && s.boss;
    const origin=turning?muzzle(s.boss):{x:h.x0,y:h.y0};
    g.save();g.translate(origin.x,origin.y);g.rotate(turning?-s.boss.barrel:-h.a);
    if(!h.launched){
      const u=sat(1-h.warn/h.maxWarn);
      g.globalAlpha*=h.locked?.92:.43+.42*u;
      stroke(g,0,0,0,d,18,'#ff123e33');
      g.setLineDash(h.locked?[]:[9,7]);g.lineDashOffset=-t*42;
      for(const sign of [-1,1]){
        const x=sign*(9+16*(1-ease(u*1.6)));
        stroke(g,x,0,x,d,1.3,'#ff3754');
      }
      stroke(g,0,0,0,d,2,h.locked?'#ffced2':'#ff6078');
      g.setLineDash([]);
      for(let y=45+(s.reduced?0:t*140%85);y<d;y+=85)
        for(const sign of [-1,1])stroke(g,0,y,sign*6,y-8,2,'#ffedef');
      if(h.split){
        g.beginPath();g.arc(0,d,21,0,Math.PI*2);g.strokeStyle='#ff4767';g.lineWidth=2;g.stroke();
        for(const i of [-3,-2,-1,1,2,3])stroke(g,0,d,Math.sin(.185*i)*64,d+Math.cos(.185*i)*64,1.7,'#ff6a83');
      }
    }else{
      const dist=Math.hypot(h.x-h.x0,h.y-h.y0);
      const fade=h.done?h.life/h.duration:1;
      g.globalAlpha*=fade;
      stroke(g,0,0,0,dist,15,'#26bbff35');
      stroke(g,0,0,0,dist,3.1,'#78ecffcd');
      if(!s.reduced)arc(g,0,0,0,dist,t,8);
      if(!h.done){
        stroke(g,0,Math.max(0,dist-58),0,dist,8,'#faffff');
        glow(g,0,dist,29,'#ff4775',.76);
        window.IronGame.Ordnance.marker(g,0,dist,h.radius);
      }
    }
    g.restore();
  }
  // Coordinates in the original two-part painting. Keep the fender
  // equipment on the hull and rotate the second sprite about the bearing.
  function paint(g,img,b,fall,flash){
    const m=mount(b),u=ease((fall-.39)/.61);
    const dx=m.x-b.x,dy=m.y-b.y;
    g.save();g.translate(b.x,b.y);
    if(flash){g.globalCompositeOperation='lighter';g.globalAlpha*=flash;}
    g.drawImage(img,110,10,670,990,-334*scale,-519*scale,670*scale,990*scale);
    g.translate(dx+u*91,dy-92*Math.sin(u*Math.PI)+u*86);
    g.rotate(-m.a+u*2.15);
    g.translate(0,m.reach-length);
    g.drawImage(img,904,8,540,1000,-271*scale,-272*scale,540*scale,1000*scale);
    g.restore();
  }
  function draw(g,s,b,fall=0){
    const img=window.IronGame.Stages.hull('kor_k3');
    if(!img)return;
    const us=window.IronGame.USScenes,m=mount(b);
    const t=b.elapsed,h=b.railCycle?.h;
    const charging=h&&!h.launched?sat(1-h.warn/h.maxWarn):0;
    const pulse=sat(1-(t-(b.discharge??-1))/.21);
    const hot=b.rage || b.exposed;
    g.save();
    g.globalAlpha*=1-ease((fall-.67)/.32);
    // Ground contact and a short track of dust under each caterpillar.
    for(const side of [-1,1]){
      const x=b.x+side*74;
      g.fillStyle='#09091145';g.fillRect(x-20,b.y-186,40,305);
      if(!s.reduced)for(let i=0;i<12;i++){
        const u=(i/12+(s.scroll||0)/160)%1;
        g.fillStyle='#0a111942';g.fillRect(x-19,b.y-105-u*120,38,5);
      }
    }
    g.save();g.translate(3,6);g.globalAlpha*=.82;g.globalCompositeOperation='multiply';paint(g,img,b,fall,0);g.restore();
    paint(g,img,b,fall,0);
    const flash=b.parts?Math.max(...b.parts.map(p=>p.flash)):0;
    if(flash>0 && !fall)paint(g,img,b,0,(s.reduced?.08:.26)*sat(flash/D.HIT_TIME));
    if(b.parts)for(const part of b.parts.slice(0,3)){
      if(part.dead)us.brokenMount(g,b,part,part,s.time,s.reduced);
      else if(part.index<2){
        const launch=s.hazards?.find(h=>h.k3Pod && h.source===part && !h.launched);
        if(launch)glow(g,part.x,part.y,24,'#ff5524',sat(1-launch.warn/.63));
      }
    }
    if(!fall){
      const glowColor=hot?'#ff7135':'#46caff';
      for(const side of [-1,1]){
        glow(g,b.x+side*38,b.y+98,16,'#14eeff',.48);
        if(hot&&!b.parts[2].dead)for(let j=0;j<6;j++){
          const y=b.y-133+4*j;
          stroke(g,b.x+side*6,y,b.x+side*32,y,1.3,'#ff873cba');
          glow(g,b.x+side*20,y,17,glowColor,.13);
        }
      }
      g.save();g.translate(m.x,m.y);g.rotate(-m.a);g.translate(0,m.reach-length);
      for(const sign of [-1,1]){
        glow(g,sign*29,28,19,glowColor,.25+.61*charging);
        if(charging>0){
          const front=76+(length-76)*Math.min(1,charging*1.38);
          stroke(g,sign*8,76,sign*8,front,2,glowColor);
          glow(g,sign*8,front,22,glowColor,.85);
          if(!s.reduced)arc(g,sign*9,78,sign*9,front,t+sign,5);
        }
      }
      glow(g,0,length,23+charging*15,glowColor,charging**2);
      if(pulse>0){
        glow(g,0,length,79,'#3bd5ff',pulse);
        for(const dir of [-1,1]){
          stroke(g,0,length,dir*77*pulse,length-12,4*pulse,'#c2faff');
          if(!s.reduced)arc(g,0,length,dir*87*(1-pulse),length-16,t,9);
        }
        g.strokeStyle='#adf9ff';g.lineWidth=2*pulse;g.beginPath();
        g.ellipse(0,length,74*(1-pulse),19*(1-pulse),0,0,Math.PI*2);g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  function approach(g,s){
    const u=s.clock/s.arrival.duration, k=ease(u/.73);
    const b={x:D.WIDTH/2,y:187-447*(1-k)+6*Math.sin(25*u)*(1-u),
      elapsed:s.clock,barrel:.48*Math.sin(7*u)*(1-ease((u-.64)/.32))};
    g.save();
    if(!s.reduced)g.translate(0,Math.sin(58*s.clock)*2*(1-k));
    window.IronGame.Stages.draw(g,s);
    draw(g,s,b);
    if(!s.reduced)for(const d of [-1,1])for(let i=0;i<17;i++){
      const phase=(i*.347+s.clock*.81)%1;
      const x=b.x+d*(96+51*phase),y=b.y+103-246*phase+Math.sin(i*32)*29;
      g.globalAlpha=.18*(1-phase)*(1-ease((u-.65)/.35));
      g.fillStyle=s.weather==='Snow'?'#c1d2db':s.weather==='Rain'?'#8a9cb0':'#b29a7a';
      g.beginPath();g.ellipse(x,y,7+24*phase,7+18*phase,i,0,Math.PI*2);g.fill();
    }
    g.restore();
    window.IronGame.Entrance.nameplate(g,s,D.WIDTH,D.HEIGHT*.61,ease((u-.12)/.14));
  }
  return {salvo,locate,railContact,move,track,muzzle,draw,trail,approach};
})(window.IronGame);
