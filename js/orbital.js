'use strict';
// LEO traffic. The optical links, payloads and station-keeping burns are
// inspired by real hardware. All combat behaviour is fictional.
window.IronGame.Orbital=(function({Data:D,Tactics:T,Audio:A}) {
  const tau=2*Math.PI,half=Math.PI/2;
  const sat=v=>T.clamp(v,0,1);
  const ease=v=>sat(v)**2*(3-2*sat(v));
  const fleet={
    transport:{cell:0,size:86,dy:.18,hp:2700,armor:8450,r:21},
    elytra:{cell:1,size:72,dy:.264,hp:3150,armor:6380,r:23},
    cygnus:{cell:2,size:135,dy:.33,hp:6880,armor:14200,r:37},
    cube:{cell:3,size:44,dy:.17,hp:995,armor:1840,r:13}
  };
  const slots=[[-.155,.045],[.155,.045],[0,.07],[0,-.038]];
  function point(e,x,y) {
    const a=e.bank||0,c=Math.cos(a),j=Math.sin(a);
    return {x:e.x+x*c-y*j,y:e.y+x*j+y*c};
  }
  function port(e,side=0) {
    const def=fleet[e.orbital];
    return point(e,e.orbital==='elytra'?side*.038*def.size:0,def.dy*def.size);
  }
  const truss=[[-.21,-.004],[.21,-.004],[0,.211],[0,-.006]];
  function pose(t,station=false) {
    if(station){
      const w=Math.min(D.WIDTH*.93,510,D.HEIGHT*.66);
      return {width:w,height:w*.5,x:D.WIDTH*.5+(D.WIDTH-w)*.41*Math.sin(.53*t),
        y:w*.27+32+14*Math.sin(.73*t),bank:.049*Math.sin(.63*t)};
    }
    const w=Math.min(306,D.WIDTH*.78,D.HEIGHT*.415);
    return {x:D.WIDTH*(.5+.193*Math.sin(.91*t)),y:w*.5+23+20*Math.sin(.76*t),
      width:w,height:w,bank:.098*Math.sin(.91*t)};
  }
  function locate(b) {
    Object.assign(b,pose(b.travel,b.def.station));
    for (const p of b.parts) {
      const [u,v]=(b.def.station?truss:slots)[p.index],o=point(b,u*b.width,v*b.width);
      p.x=o.x;p.y=o.y;p.r=b.width*(b.def.station?(p.index===3?.061:.038):p.index===3?.086:.058);
      Object.assign(p.ports[0],o);
    }
  }
  const events=[
    [.3,'pair',.2],[2.75,'pair',.32],[5.32,'pair',.19,'SP'],
    [7.45,'elytra',.19],[8.32,'elytra',.8],[9.92,'elytra',.34],
    [11.54,'pair',.23],[13.03,'elytra',.79],[14.23,'elytra',.24],
    [15.65,'cygnus',.34,'P'],[17.3,'elytra',.82],[18.9,'cygnus',.69,'SP'],
    [20.62,'pair',.2],[22.4,'elytra',.22],[22.83,'elytra',.78]
  ];
  const screen=[[.36,'elytra',.21],[1.02,'elytra',.74],[2.4,'pair',.29],
    [3.26,'cygnus',.49,'SP'],[5.64,'pair',.16],[7.05,'elytra',.37],[7.74,'elytra',.68]];
  function begin(s,next,f,duel) {
    const second=s.waveSeed==='usa_x37b',waves=second?screen:events,duration=second?12:27;
    // Keep paired optical links together. Reroll each crossing separately
    // while preserving the tug and reinforcement windows and their cargo.
    const passes=duel?[]:waves.map(([at,id,x,prize])=>[
      at+(s.rand()-.5)*.34,id,T.clamp((s.rand()<.5?x:1-x)+(s.rand()-.5)*.115,.14,.86),prize,
      .91+s.rand()*.18
    ]);
    return {next,origin:f?.orbit || (s.sortie%3===1?'usa_zone03':'usa_orbit'),
      duration,time:duel?duration:0,age:duel?duration:0,cursor:duel?waves.length:0,
      passes};
  }
  // A live link is a segment between two moving lenses, not a line across
  // the whole playfield. A wing beam pivots with its socket until it dies.
  function ray(s,options,warn,duration,radius) {
    const h={orbital:true,signature:true,line:true,kind:'optical',warn,maxWarn:warn,
      life:duration,duration,fired:false,radius,...options};
    if (track(s,h,0)) s.hazards.push(h);
  }
  function track(s,h,dt) {
    if (h.a) {
      if (h.a.dead || h.b.dead || Math.max(h.a.y,h.b.y)>D.HEIGHT+30) return false;
      const a=port(h.a),b=port(h.b);
      h.x0=a.x;h.y0=a.y;h.x1=b.x;h.y1=b.y;
    } else {
      if (h.mount.dead || !s.boss || s.boss.dead) return false;
      const p=h.mount.ports[0],u=ease(1-h.life/h.duration);
      h.x0=p.x;h.y0=p.y;h.x1=D.WIDTH*(h.from+(h.to-h.from)*u);h.y1=D.HEIGHT+24;
    }
    if (h.fired) return (h.life-=dt)>0;
    if ((h.warn-=dt)<=0) {
      h.fired=true;
      A.signature(h.a?'crosslink':'sunbeam');
    }
    return true;
  }
  function create({spawn,fire,fan,aim}) {
    function launch(s,id,u,y,extra) {
      const def=fleet[id];
      return spawn(s,id==='cygnus'?'heavy':'fighter',u*D.WIDTH,y,{
        orbital:id,model:id,r:def.r,hp:def.hp*s.difficulty.hp,
        u,y0:y,bank:0,round:0,side:u<.5?1:-1,...extra});
    }
    function waves(s,dt) {
      const q=s.space;
      q.age=q.age+dt>=q.duration-1e-9?q.duration:q.age+dt;
      while (q.cursor<q.passes.length && q.age>=q.passes[q.cursor][0]) {
        const [,id,u,prize,rate]=q.passes[q.cursor++];
        if (id==='pair') {
          const left=launch(s,'transport',u,-35,{prize,rate});
          left.peer=launch(s,'transport',1-u,-59,{rate});
        } else launch(s,id,u,-58,{prize,rate});
      }
      return q.age>=q.duration;
    }
    function cube(s,origin,side,fromBay=false) {
      if (s.enemies.filter(e=>e.orbital==='cube' && !e.dead).length>=6) return;
      launch(s,'cube',origin.x/D.WIDTH,origin.y,{side,fromBay});
      A.signature('eject');
    }
    function unit(s,e) {
      const t=e.age*(e.rate||1),w=D.WIDTH,h=D.HEIGHT,k=e.side;
      let at;
      if (e.orbital==='transport') {
        e.x=w*(e.u+k*.065*Math.sin(1.55*t));
        e.y=e.y0+(h+136)*t/6.45;
        e.bank=k*.18*Math.sin(t);
        if (e.peer && !e.linked && t>=.67) {
          e.linked=true;
          if (!e.peer.dead) ray(s,{a:e,b:e.peer},.75,2.18,5);
        }
        at=[.85,2.88,4.36][e.round];
      } else if (e.orbital==='elytra') {
        // Paired retro burns carry the tug across two firing lanes.
        const turn=ease((t-1.12)/1.04)-.83*ease((t-2.92)/.94);
        e.x=w*(e.u+k*.46*turn);e.y=e.y0+(h+155)*t/5.05;
        e.bank=-k*.37*(Math.sin(Math.PI*sat((t-1.12)/1.04))-Math.sin(Math.PI*sat((t-2.92)/.94)));
        at=[.76,1.57,2.47,3.32][e.round];
      } else if (e.orbital==='cygnus') {
        e.x=w*(e.u+k*.10*Math.sin(t*1.36));e.bank=k*.116*Math.sin(t*1.5);
        e.y=e.y0+h*(.315*ease(t/1.88)+.9*ease((t-4.34)/3.35));
        at=[1.14,1.74,3.41,4.12][e.round];
      } else {
        e.x=w*T.clamp(e.u+k*(.235*ease(t/.94)+.047*Math.sin(3*t)),.058,.942);
        e.y=e.y0+h*(.137*t+.033*t*t);
        e.bank=-k*.41*(1-ease(t/1.25))+.13*Math.sin(3*t);
        at=[.88,1.84][e.round];
      }
      e.charge=at && e.y<h*.84?sat((t-at+.28)/.28):0;
      if (at===undefined || t<at || e.y>h*.84) return;
      e.charge=0;
      e.round++;e.emit=e.age;
      const o=port(e);
      if (e.orbital==='cygnus') cube(s,o,e.round%2?k:-k);
      else if (e.orbital==='elytra') {
        for (const side of [-1,1]) {
          const m=port(e,side);
          fire(s,m,aim(s,m)+side*.117,171);
        }
      } else fan(s,o,e.orbital==='cube'?3:2,149,.24,aim(s,o));
    }
    function salvo(s,b,move,sign) {
      const [left,right,bay,core]=b.parts,hot=b.exposed;
      const wings=[left,right].filter(p=>!p.dead),ports=wings.length?wings:[core];
      const step=hot?.86:1;
      b.timer=3.08*step;
      function queue(p,delay,fn) {
        if (!p.dead) b.queue.push({part:p,delay,emit:()=>fn(p.ports[0])});
      }
      function beam(p,from,to,duration,delay=0) {
        const emit=()=>ray(s,{mount:p,from,to},hot?.73:.9,duration,hot?9:7);
        if (delay) queue(p,delay,emit); else emit();
      }
      function wheel(n,delta,speed,count) {
        for (let i=0;i<n;i++) queue(core,.31+i*.245,o=>
          fan(s,o,count,speed,tau/count,half+sign*i*delta));
      }
      function locks(loops,spread,delay=0) {
        for (const p of ports) for (let i=0;i<loops;i++)
          queue(p,delay+.32+i*.46,o=>fan(s,o,hot?5:3,171,spread,aim(s,o)));
      }
      A.signature('aperture');
      if(b.def.station){
        const deploy=(delay,dir)=>queue(bay,delay,o=>cube(s,o,dir,true));
        const shift=(from,to,duration)=>{
          for(const p of wings){
            const dx=p===left?-.205:.205;
            beam(p,from+dx,to+dx,duration);
          }
          if(!wings.length)beam(core,from,to,duration);
        };
        if(move==='curtain'){
          shift(.5-sign*.19,.5+sign*.19,1.75);locks(2,.25,.49);
        }else if(move==='relay'){
          for(let i=0;i<9;i++){
            const p=ports[i%ports.length];
            queue(p,.29+.213*i,o=>fan(s,o,hot?5:3,178,.166,half+sign*(i-4)*.142));
          }
          wheel(3,.21,126,11);
        }else if(move==='deployment'){
          if(!bay.dead)for(let i=0;i<4;i++)deploy(.21+.44*i,i%2?sign:-sign);
          else wheel(5,.17,146,12);
          locks(3,.32);
        }else if(move==='parallax'){
          beam(core,.5+sign*.39,.5-sign*.12,1.55);
          for(const p of ports)queue(p,.56,o=>fan(s,o,7,160,.19,aim(s,o)));
        }else if(move==='equinox'){
          for(const p of ports){
            const k=p===left?-1:1;
            beam(p,.5+k*.42,.5-k*.18,1.24,k===sign?.63:0);
          }
          deploy(.49,-sign);
        }else{
          b.rage={at:b.elapsed,end:b.elapsed+4.26};b.timer=4.52;
          shift(.5+sign*.17,.5-sign*.17,1.74);
          deploy(.38,sign);deploy(1.37,-sign);
          wheel(6,.15,117,14);locks(3,.24,1.97);
        }
        return;
      }
      if (move==='iris') {
        wheel(hot?9:7,.137,123,hot?18:16);
        locks(2,.31,.49);
      } else if (move==='shear') {
        for (const p of ports) for (let i=0;i<8;i++) {
          const k=(p===right?-1:1)*sign;
          queue(p,.32+i*.197,o=>fan(s,o,hot?5:4,148,.22,half+k*(.63-.18*i)));
        }
        queue(core,1.23,o=>fan(s,o,5,205,.17,aim(s,o)));
      } else if (move==='scan') {
        // A narrow sweep leaves an open flank, including on short screens.
        beam(core,.5-sign*.41,.5+sign*.13,1.32);
        locks(3,.31);
      } else if (move==='seed') {
        if (!bay.dead) for (let i=0;i<(hot?4:3);i++)
          queue(bay,.28+i*.47,o=>cube(s,o,i%2?sign:-sign,true));
        else wheel(4,.18,131,13);
        locks(4,.29);
      } else if (move==='gate') {
        // The moving corridor always has a traversable opening.
        for (const p of wings) {
          const offset=p===left?-.195:.195;
          beam(p,.5+offset-sign*.18,.5+offset+sign*.18,1.48);
        }
        if (!wings.length) beam(core,.5+sign*.19,.5+sign*.35,1.28);
        wheel(4,.212,126,hot?15:12);
      } else if (move==='pulse') {
        for (let i=0;i<3;i++) {
          const angle=aim(s,core)+sign*(i-1)*.21;
          for (const [delay,speed] of [[.27,102],[.53,200]])
            queue(core,delay+i*.64,o=>fan(s,o,hot?11:9,speed,.157,angle));
        }
        locks(2,.33,.46);
      } else {
        b.rage={at:b.elapsed,end:b.elapsed+4.12};
        b.timer=4.37;
        for (const p of wings) {
          const k=p===left?-1:1;
          beam(p,.5+k*.43,.5+k*.145,1.28);
          beam(p,.5+k*.145,.5+k*.43,1.13,2.06);
        }
        if (!wings.length) beam(core,.5-sign*.39,.5+sign*.12,1.84,.56);
        wheel(7,.142,113,hot?17:14);
        for (let i=0;i<4;i++)
          queue(core,2.22+.36*i,o=>fan(s,o,7,158,.235,aim(s,o)));
        for (const k of [-1,1]) queue(bay,.47+(k+1)*.36,o=>cube(s,o,k,true));
      }
    }
    return {waves,unit,salvo};
  }
  return {create,begin,pose,locate,point,slots,truss,port,fleet,track};
})(window.IronGame);
