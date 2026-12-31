'use strict';
// The relay pass, combat and gravity turn share a continuous Earth plate.
// Every lens uses the transform used by the emitter in orbital.js.
window.IronGame.OrbitalArt=(function({Data:D,Orbital:O,Tactics:T,Stages,Horizon,Entrance}) {
  const {light,photo}=Horizon;
  const {sin,cos}=Math;
  const sat=v=>Math.max(0,Math.min(1,v)),ease=v=>sat(v)**2*(3-2*sat(v));
  const heat='#ff7242',ice='#50eaff';
  function line(g,x,y,a,b,c,n) {
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=c;g.lineWidth=n;g.stroke();
  }
  function sky(g,s) {
    const w=D.WIDTH,h=D.HEIGHT,q=s.space,t=q.time;
    const descent=0;
    const dawn=ease(t/13),drift=s.reduced?0:.033*sin(.064*t);
    g.save();
    if (dawn<1 || !Stages.hull('usa_terminator')) {
      g.fillStyle='#08152e';g.fillRect(0,0,w,h);
      photo(g,Stages.hull(q.origin)?q.origin:'usa_terminator',1,0,.55,1.06+.07*dawn);
    }
    photo(g,'usa_terminator',dawn,-h*.12*descent,.51,1.09+drift+.4*descent);
    g.globalAlpha=ease(t/1.4);
    g.fillStyle='#02091e37';g.fillRect(0,0,w,h);
    if (!s.reduced) {
      for (let i=1;i<=44;i++) {
        const x=w*((i*.618+.001*t)%1),y=h*((i*.0811+t*(.004+i%4*.002))%.32);
        g.fillStyle=i%8?'#aecdf276':'#d6fffacc';
        g.fillRect(x,y,1,i%8?1:1.85);
      }
    }
    g.restore();
  }
  function satellite(g,s,e) {
    const img=Stages.hull('usa_orbitals');
    if (!img || e.dead) return;
    const {cell,size}=O.fleet[e.orbital],a=img.width/2;
    g.save();g.translate(e.x,e.y);g.rotate(e.bank);
    if (e.orbital==='elytra' && Math.abs(e.bank)>.04) {
      const d=Math.sign(e.bank),power=Math.abs(e.bank)*2.6;
      for (const y of [-6,7]) {
        light(g,d*22,y,21,ice,power,.23);
        line(g,d*18,y,d*(20+16*power),y,'#94efffb9',1.2);
      }
    }
    g.drawImage(img,cell%2*a,(cell>>1)*a,a,a,-size/2,-size/2,size,size);
    Stages.hitTint(g,img,T.hitAlpha(s,e),cell%2*a,(cell>>1)*a,a,a,-size/2,-size/2,size,size);
    g.restore();
    const power=1-sat((e.age-(e.emit??-1))/.22);
    if (power>0 || e.charge>0) for (const side of (cell===1?[-1,1]:[0])) {
      const p=O.port(e,side);
      light(g,p.x,p.y,23,cell===2?ice:heat,power || e.charge*.82);
    }
  }
  function links(g,s) {
    for (const h of s.hazards) {
      if (!h.orbital) continue;
      const {x0:x,y0:y,x1:a,y1:b,radius:r}=h;
      const u=sat(1-h.warn/h.maxWarn);
      g.save();
      if (!h.fired) {
        g.setLineDash([8,6]);g.lineDashOffset=-u*48;
        line(g,x,y,a,b,'#140620df',4.5);
        line(g,x,y,a,b,'#ffbd64',1.8);
        g.setLineDash([]);
        if (!s.reduced) {
          const k=(u*2)%1;
          light(g,x+(a-x)*k,y+(b-y)*k,15,'#ffbd47',.87);
        }
      } else {
        const strength=s.reduced?1:.89+.11*sin(s.time*51);
        line(g,x,y,a,b,'#150624df',r*2+4);
        line(g,x,y,a,b,'#ff145a',r*2);
        line(g,x,y,a,b,'#ffacc3',r*1.37*strength);
        line(g,x,y,a,b,'#fff9ed',r*.73*strength);
      }
      light(g,x,y,16+u*19,h.fired?'#ff3a80':'#fba242',.97);
      if (h.a) light(g,a,b,29,h.fired?'#ff3a80':'#fba242',.89);
      g.restore();
    }
  }
  function casing(g,u,v,r) {
    g.save();g.translate(u,v);
    // Carbon scoring follows the ruptured rim, leaving the gold hardware
    // around it visible. The black socket stays dark until the wreck.
    g.beginPath();
    for (let j=0;j<23;j++) {
      const k=r*(.56+.36*Math.abs(sin(j*7.45)));
      g.lineTo(cos(j*.274)*k,sin(j*.274)*k);
    }
    g.closePath();g.fillStyle='#100f18';g.fill();
    g.strokeStyle='#765443';g.lineWidth=1.8;g.stroke();
    line(g,-r*.52,-r*.25,r*.37,r*.22,'#504754',2);
    line(g,-r*.28,r*.43,r*.17,r*.08,'#996b52',1.3);
    g.restore();
  }
  function station(g,s,b,t,offline=false){
    const img=Stages.hull('iss'),w=b.width;
    if(!img)return;
    g.save();g.translate(b.x,b.y);g.rotate(b.bank);
    g.drawImage(img,-w/2,-w/4,w,w*.5);
    if(b.parts && !offline)Stages.hitTint(g,img,T.hitAlpha(s,b),-w/2,-w/4,w,w*.5);
    for(const [i,[dx,dy]] of O.truss.entries()){
      const x=w*dx,y=w*dy,p=b.parts?.[i];
      if(p?.dead || offline){casing(g,x,y,w*.031);continue;}
      const ray=p && s.hazards.find(h=>h.mount===p);
      const next=p && b.queue.find(q=>q.part===p);
      const prep=ray?1-sat(ray.warn/ray.maxWarn):next?1-sat(next.delay/.38):0;
      const pulse=s.reduced?.38:.31+.12*sin(5*t+i*1.8);
      light(g,x,y,w*(.046+.084*prep),prep?heat:i<2?'#ffb348':ice,prep||pulse);
      if(prep)light(g,x,y,w*.043,'#ffedbc',prep);
      if(p?.flash>0)light(g,x,y,w*.16,'#fff7dd',sat(p.flash*7));
    }
    if(b.rage)for(const side of [-1,1])
      light(g,side*w*.19,0,w*.25,heat,.37,.21);
    g.restore();
  }
  function boss(g,s,b) {
    station(g,s,b,b.elapsed);
  }
  function approach(g,s) {
    sky(g,s);
    const t=s.clock,w=D.WIDTH,h=D.HEIGHT;
    const ship=O.pose(0),k=1-ease(t/3.14);
    ship.y-=(ship.y+ship.width*.41)*k;
    ship.x-=w*.24*k;ship.bank=-.39*k;ship.width*=1-.26*k;
    station(g,s,ship,t);
    Entrance.nameplate(g,s,w,h*.55,ease((t-.77)/.43));
  }
  function fragments(g,x,y,r,u,reduced) {
    if (u<0 || u>=1) return;
    g.save();g.globalAlpha*=1-u;
    light(g,x,y,r*(.48+u*.64),u>.32?'#ff813c':'#91eaff',1-u);
    light(g,x,y,r*1.18,'#ffd58b',1-ease(u*1.75),.085);
    for (let i=0;i<(reduced?6:19);i++) {
      const a=i*2.4,k=(.32+(i%7)*.112)*r*ease(Math.sqrt(u));
      const dx=cos(a),dy=sin(a);
      const x0=x+k*dx,y0=y+k*dy,tail=3+10*(1-u);
      line(g,x0,y0,x0-dx*tail,y0-dy*tail,i%3?'#ffbd56':'#d0faff',i%2?1.42:2.26);
    }
    g.restore();
  }
  function fall(g,s,b,t) {
    // The disabled truss tumbles out of the flight path. Only the four
    // defense modules rupture, with no atmospheric fire trail.
    const k=ease(t/1.48),w=b.width;
    g.save();g.translate(b.x,b.y-k*(b.y+w*.47));g.rotate(b.bank+(s.reduced?0:.33*k));
    station(g,s,{...b,x:0,y:0,bank:0},t,true);
    O.truss.forEach(([x,y],i)=>fragments(g,x*w,y*w,w*(i===3?.57:.32),(t-i*.19)/.68,s.reduced));
    g.restore();
  }
  return {sky,approach,satellite,links,boss,fall,fragments};
})(window.IronGame);
