'use strict';
// One pass in combat coordinates for each emitted projectile and technique.
// The nameplate, dangerous shots and damage readouts render above this layer.
window.IronGame.RosterArt=(function ({Data:D, Stages, Roster}) {
  const tau=2*Math.PI, {cos,sin}=Math;
  const sat=x=>Math.max(0,Math.min(1,x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const tone=['#ffe762','#7effcf','#ff9176','#74e7ff','#ec99ff'];
  const index={shanks:0,shinchan:1,doraemon:2};
  function line(g,x,y,a,b,w,c) {
    g.lineWidth=w;g.strokeStyle=c;
    g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  }
  function ring(g,x,y,r,color,width=1,scale=1) {
    if (r<=0) return;
    g.beginPath();g.ellipse(x,y,r,r*scale,0,0,tau);
    g.lineWidth=width;g.strokeStyle=color;g.stroke();
  }
  function glow(g,x,y,r,c) {
    if (r<=0) return;
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'#fffbd7');grad.addColorStop(.19,c);grad.addColorStop(1,c+'00');
    g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r);
  }
  function star(g,x,y,r,color,angle=0) {
    g.beginPath();
    for(let n=0;n<10;n++) {
      const a=angle+n*tau/10, d=r*(n%2?.47:1);
      g.lineTo(x+sin(a)*d,y-cos(a)*d);
    }
    g.closePath();g.fillStyle=color;g.fill();
    g.strokeStyle='#702350';g.lineWidth=Math.min(1.6,r*.16);g.stroke();
    if (r>7) {
      g.fillStyle='#ffffffcb';g.fillRect(x-r*.26,y-r*.37,r*.28,r*.22);
    }
  }
  // Cut the isolated art on the painted cell boundaries of the source atlas.
  const panels=[
    [3,1,352,355],[376,1,338,354],[726,1,350,342],[1096,1,349,357],
    [90,369,176,329],[374,368,331,327],[731,371,346,321],[1094,370,348,323],
    [53,717,251,347],[380,709,319,366],[727,710,345,360],[1095,706,348,367]
  ];
  function vfx(g,k,x,y,w,h=w,angle=0) {
    const image=Stages.hull('tricks');
    if (!image || w<=0 || h<=0) return;
    g.save();g.translate(x,y);g.rotate(angle);
    g.drawImage(image,...panels[k],-w/2,-h/2,w,h);
    g.restore();
  }
  function cel(g,s,n,x,y,size,rotation=0) {
    const img=Stages.hull(s.suit.id+'Action');
    if(!img) return false;
    const h=img.height/3,w=img.width/4;
    g.save();g.translate(x,y);g.rotate(rotation);
    g.drawImage(img,(n%4)*w+3,Math.floor(n/4)*h+3,w-6,h-6,-size/2,-size/2,size,size);
    g.restore();return true;
  }
  function trail(g,s) {
    if (s.reduced) return;
    const p=s.player,id=s.suit.id;
    g.save();
    for (let i=0;i<5;i++) {
      const f=(s.time*2.7+i*.21)%1,y=p.y+23+39*f,x=p.x+(i%2?-1:1)*(5+i*2+sin(6*f+i)*7);
      g.globalAlpha=.91*(1-f);
      if(id==='shinchan') star(g,x,y,5-i*.46,tone[i],s.time*3+i);
      else if(id==='shanks') {
        g.translate(x,y);g.rotate(f*5+i);
        g.fillStyle=i%2?'#ff9e57':'#ff4358';
        g.beginPath();g.moveTo(-2,-5);g.quadraticCurveTo(-4,1,2,6);
        g.quadraticCurveTo(4,-3,-2,-5);g.fill();g.rotate(-f*5-i);g.translate(-x,-y);
      } else {
        ring(g,x,y,3+i*.45,'#93ffff',1.5);
        g.fillStyle='#dbfffc';g.fillRect(x-1,y-2,2,2);
      }
    }
    g.restore();
  }
  function pose(g,s) {
    const p=s.player;
    // Support poses hand control back quickly. The active shield and doors
    // keep moving with the live character rather than holding a still frame.
    const c=s.skills.find(c=>['slash','air','crayon'].includes(c.id)) ||
      s.skills.find(c=>c.elapsed<.6);
    if (!c) return false;
    const t=c.elapsed,u=sat(t/Math.min(.57,c.duration)),w=sin(u*Math.PI);
    let frame;
    switch(c.id) {
      case 'slash': frame=t<.13?0:t<.26?1:t<.4?2:3;break;
      case 'haki': frame=4+Math.min(3,Math.floor(t*7));break;
      case 'air': frame=t<.13?0:t<.28?1:t<.45?2:3;break;
      case 'crayon': frame=t<.15?0:t<.29?1:t<.46?2:3;break;
      case 'shield':frame=t<.15?4:t<.27?5:6;break;
      default:frame=4+Math.min(3,Math.floor(t*7));
    }
    if (c.id==='air' && t>.15 && t<.35) glow(g,p.x+18,p.y-23,25*w,'#50eaff');
    return cel(g,s,frame,p.x,p.y-3*w,D.PILOT_SIZE+(s.reduced?0:18*w),sin(t*8)*.06);
  }
  function shot(g,b) {
    const {x,y,color:c,art,r}=b;
    g.save();
    if (b.trail?.length) {
      g.lineJoin='round';g.lineCap='round';
      for(const [w,hue,n] of [[r*.98,c+'6a',9],[r*.45,c,7],[1.7,'white',4]]) {
        g.beginPath();g.moveTo(x,y);
        for(let i=b.trail.length-1;i>=Math.max(0,b.trail.length-n);i--) g.lineTo(b.trail[i].x,b.trail[i].y);
        g.lineWidth=w;g.strokeStyle=hue;g.stroke();
      }
    }
    g.translate(x,y);g.rotate(b.heading||0);
    switch(art) {
      case 'edge':
        g.rotate(.12*b.side);
        vfx(g,0,0,1,r*3.1,r*1.68,Math.PI);
        line(g,-r*.56,0,r*.56,0,2,'#fffdda');
        break;
      case 'rocket':
        vfx(g,4,0,0,33,61);break;
      case 'pencil':
        g.lineWidth=1.5;g.strokeStyle='#2e1035';g.fillStyle=c;
        g.beginPath();g.moveTo(0,-15);g.lineTo(4,-9);g.lineTo(4,7);g.lineTo(-4,7);g.lineTo(-4,-9);g.closePath();
        g.fill();g.stroke();
        g.fillStyle='#fff5bb';g.fillRect(-2.8,-9,5.6,2);g.fillRect(-2.8,2,5.6,2);
        if (!b.trail) line(g,0,7,0,19,2,c+'aa');
        break;
      case 'rebound':
        star(g,0,0,14,'#ffa2ed',b.age*18);
        ring(g,0,0,12,'#ebefee',1.4);
        break;
      default:
        vfx(g,10,0,0,r*2.8,r*2.65,b.age*14);
        ring(g,0,0,r,'white',2.3,.73);
        if(art==='cannon') {
          ring(g,0,17,39,'#77fff4',3,.64);
          ring(g,0,35,29,'#ceffff',2,.51);
        }
    }
    g.restore();
  }
  function arc(g,x1,y1,x2,y2,t,color,n=11) {
    const x=x2-x1,y=y2-y1,d=Math.hypot(x,y)||1;
    g.beginPath();g.moveTo(x1,y1);
    for(let i=1;i<n;i++){
      const w=(sin(i*27.6+t)+sin(i*12.1-t))*Math.min(12,d/18);
      g.lineTo(x1+x*i/n+w*y/d,y1+y*i/n-w*x/d);
    }
    g.lineTo(x2,y2);
    for(const [size,c] of [[9,'#350420'],[5,color],[1.9,'#fffeca']]) {
      g.lineWidth=size;g.strokeStyle=c;g.stroke();
    }
  }
  function effect(g,f) {
    const t=sat(1-f.life/f.duration),r=f.size,u=1-(1-t)**3;
    g.save();
    if(f.end) {
      const q=f.end;
      const x=lerp(f.x,q.x,sat(t*2.4)),y=lerp(f.y,q.y,sat(t*2.4));
      line(g,f.x,f.y,x,y,10,'#038ff5a8');line(g,f.x,f.y,x,y,4,'#5cfcff');
      line(g,f.x,f.y,x,y,2,'white');
      vfx(g,11,x,y,r*u,r*u,t*2);
      ring(g,x,y,t*64,'#a3f9ff',3*(1-t));
    } else {
      const size=r*(.32+.74*u);
      vfx(g,f.art,f.x,f.y,size,size,f.art===0?Math.PI:(f.turn||1)*t*(f.art===11?.91:.22));
    }
    g.restore();
  }
  function power(g,s,c) {
    const p=s.player,t=c.elapsed;
    switch(c.id) {
      case 'slash':
        if(c.pulses && t<.73) {
          const f=sat((t-.26)/.47),w=c.width,x=c.x,y=c.y;
          const dx=w*(1-cos(f*Math.PI))*.27;
          g.globalAlpha*=1-f;
          for(const d of [-1,1]) {
            line(g,x,y,x+dx*d,0,(w*.76)*(1-f),'#ff1c474c');
            arc(g,x,y,x+dx*d,0,t*35,'#ff5628',16);
            line(g,x,y,x+dx*d,0,6*(1-f),'#fff6bf');
          }
          vfx(g,0,x,y-y*sat(f*3.7),w,w*.46,Math.PI);
        }
        break;
      case 'haki':
        if (t<1.16 && t>=.24) {
          const v=sat((t-.24)/.92);
          g.globalAlpha*=1-v;
          vfx(g,3,c.x,c.y,D.HEIGHT*v*1.7);
          for(let i=0;i<6;i++) {
            const a=tau*i/6;
            arc(g,c.x,c.y,c.x+D.WIDTH*.82*cos(a),c.y+D.HEIGHT*.75*sin(a),v*7,'#df114f');
          }
        } else if(t>=1.16) {
          g.globalAlpha*=Math.min(1,c.remaining*3);
          for(const d of [-1,1]) arc(g,p.x+17*d,p.y+18,p.x+31*d,p.y-19,t*27,'#ff1649',4);
        }
        break;
      case 'shield':
        ring(g,p.x,p.y,59,'#ffed7f72',2);
        for(let i=0;i<4;i++) {
          const q=Roster.starPosition(s,c,i);
          const a=t*4.3+i*tau/4;
          vfx(g,5,q.x+5*sin(a),q.y-5*cos(a),45,45,a+.8);
          star(g,q.x,q.y,15,'#ffe551',t*7);
        }
        break;
      case 'door': {
        const end=Roster.outlet(c),k=Math.min(1,t*4,c.remaining*4);
        g.globalAlpha*=.84;
        for(const point of [end,c]) {
          glow(g,point.x,point.y,64*k,'#fe8da8');
          vfx(g,t>.32 && c.remaining>.24?9:8,point.x,point.y,87*k,108*k);
        }
        break;
      }
    }
  }
  function banner(g,s,t) {
    if (t<.04 || t>.8 || !s.cutIns || s.reduced) return;
    const rush=Stages.hull('rush');
    if (!rush) return;
    const w=D.WIDTH,h=w/3,y=D.HEIGHT*.18;
    const smooth=x=>1-(1-sat(x))**3;
    const open=smooth((t-.04)/.19),leave=1-smooth((.8-t)/.24);
    const offset=(open-leave-1)*(w+5);
    g.save();g.translate(offset,y);
    g.beginPath();g.moveTo(0,12);g.lineTo(w,-10);g.lineTo(w,h-11);g.lineTo(0,h+13);
    g.closePath();g.clip();
    const width=w*1.15;
    g.drawImage(rush,0,index[s.suit.id]*384+1,1152,382,-w*(.03+.098*t),-h*.07,width,width/3);
    for (const [stroke,shift] of [[8,'#171329'],[4,s.suit.color]]) {
      line(g,0,12,w,-10,stroke,shift);line(g,0,h+13,w,h-11,stroke,shift);
    }
    if(t<.24){
      g.globalAlpha=(.24-t)/.2;g.fillStyle='#fff0cd';
      g.fillRect(0,-10,w,h+23);
    }
    g.restore();
  }
  function gryphon(g,s,q) {
    const {x,y,t,size}=q,wrap=Math.min(1,t*2.8,s.ultimateTime*2.2);
    const charge=t<.76,pulse=t<.76?t:Math.min(1,(t-.76)/1.4);
    const frame=charge?4+Math.min(3,Math.floor(t*6)):t<2.18?[0,1,2,3][Math.floor((t-.76)*9)%4]:2;
    g.save();
    g.globalAlpha*=wrap;
    if(!s.reduced){
      for(let i=0;i<7;i++) {
        const angle=tau*i/7+.46*t;
        arc(g,x,y-18,x+D.WIDTH*.85*cos(angle),y+D.HEIGHT*.71*sin(angle),Math.floor(t*21)+i,'#ef212c');
      }
    }
    const rising=sat((t-1.35)/.9),scale=D.WIDTH*(.3+.89*pulse);
    const pos=y-80-(y-D.HEIGHT*.23)*rising;
    g.globalAlpha*=Math.min(1,sat((t-.45)*2.6),sat((2.76-t)*3.2));
    vfx(g,2,x,pos,scale,scale*.75);
    g.restore();
    cel(g,s,frame,x,y,size,charge?-.06:.065*sin(t*15));
    if (t>2.12 && t<2.82) {
      const burst=sat((t-2.12)/.7);
      g.save();g.globalAlpha*=1-burst;
      line(g,0,D.HEIGHT*.67,D.WIDTH,D.HEIGHT*.11,24,'#d2103f');
      line(g,0,D.HEIGHT*.67,D.WIDTH,D.HEIGHT*.11,7,'#fff6cc');
      g.restore();
    }
  }
  function action(g,s,q) {
    const {x,y,t,size}=q;
    const r=sat((t-.72)/.18)*sat((2.86-t)/.36),ox=x,oy=y-25;
    if(r>0) {
      const w=D.WIDTH*.76*r;
      const center=D.WIDTH*.5;
      const h=Math.min(64,Math.max(0,oy*.18));
      const shoulder=lerp(ox,center,h/(oy+50));
      for(let i=0;i<7;i++){
        const q1=center+w*(i/7-.5),q2=q1+w/7+1;
        const left=shoulder+w*(i/7-.5);
        g.beginPath();g.moveTo(ox-10,oy);
        g.quadraticCurveTo(left,oy-h*.5,left,oy-h);
        g.lineTo(q1,-50);g.lineTo(q2,-50);g.lineTo(left+w/7+1,oy-h);
        g.quadraticCurveTo(left+w/7+1,oy-h*.5,ox+10,oy);
        g.closePath();
        g.fillStyle=['#f8442469','#ff9317c0','#ffec56dc','#fffea2f5','#66fbb8ae','#6ccff8b1','#f563ff89'][i];
        g.fill();
      }
      for(const d of [-1,1]) {
        line(g,shoulder+d*w*.5,oy-h,center+d*w*.5,-50,4,'#fff3b484');
        line(g,shoulder+d*w/14,oy-h,center+d*w/14,-50,2,'#ffffe5cb');
      }
      const count=s.reduced?7:24;
      for(let i=0;i<count;i++){
        const a=(t*1.5+.187*i)%1;
        const sx=lerp(ox,center,a)+w*.49*sin(i*27.2)*sat(a*7),sy=lerp(oy,-50,a);
        star(g,sx,sy,4+(i%6)*3,tone[i%5],t*13+i);
      }
      glow(g,x,oy,84,'#ffe533');
    }
    cel(g,s,t<.21?4:t<.53?5:t<.83?6:7,x,y+4*sin(t*31),size);
    if(t>.37 && t<.89) vfx(g,5,x,y-44,69,69,-.65);
  }
  function gadgets(g,s,q) {
    const {x,y,t,size}=q;
    const r=Math.min(1,sat((t-.38)*2.9),s.ultimateTime*2.9);
    if(r>0) {
      const sources=Roster.doors(s);
      for(let i=0;i<3;i++){
        const p=sources[i],k=.95+.05*sin(t*17+i*5);
        const y0=p.y+3*sin(t*10+i);
        glow(g,p.x,p.y,66*r,'#f493cb');
        vfx(g,t>.75?9:8,p.x,y0,r*k*112,r*k*138);
      }
      if(!s.reduced) for(let i=0;i<15;i++) {
        const f=(i*.242+t*1.3)%1,p=sources[i%3];
        star(g,lerp(x,p.x,f)+sin(i*7)*26*f,lerp(y,p.y,f)-34*sin(f*Math.PI),3+7*sin(f*Math.PI),tone[i%5],i+t*4);
      }
    }
    cel(g,s,t<.58?4+Math.min(2,Math.floor(t*5)):6+Math.floor(t*5)%2,x,y,size,sin(t*7)*.1);
    if(t>.64) glow(g,x,y+size*.21,29*r,'#ffee79');
  }
  function specials(g,s) {
    for(const c of s.skills) {
      g.save();power(g,s,c);g.restore();
    }
    if(!s.ultimateTime) return;
    const q=Roster.pose(s);
    g.save();
    g.fillStyle=['#280115','#4d1377','#050843'][index[s.suit.id]];
    g.globalAlpha=(s.reduced?.076:.34)*Math.min(1,q.t*3,s.ultimateTime*2.2);
    g.fillRect(0,0,D.WIDTH,D.HEIGHT);
    g.globalAlpha=1;
    [gryphon,action,gadgets][index[s.suit.id]](g,s,q);
    banner(g,s,q.t);
    g.restore();
  }
  return {trail,pose,shot,effect,specials};
})(window.IronGame);
