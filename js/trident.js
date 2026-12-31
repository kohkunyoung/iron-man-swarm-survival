/* Three unmanned aircraft. Each hinge has a painted outside and a separate
   docking face. The shot clock is in simulation seconds, never wall time. */
'use strict';
window.IronGame.Trident=(function({Data:D,Stages,Operations:Ops}){
  const clamp=x=>Math.max(0,Math.min(1,x)), mix=(a,b,u)=>a+(b-a)*u;
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
  const PI=Math.PI,TAU=2*PI,{sin,cos}=Math;
  const {specs}=window.IronGame.Interceptors;
  const jets=specs.map(p=>p.hull),names=specs.map(p=>p.name),accents=specs.map(p=>p.color);
  // A single decoded copy per airframe serves the approach, all of
  // its moving panels and the shadow. Keep high detail for close-ups.
  const backings=new WeakMap();
  function sheet(img){
    if(!img)return null;
    if(!backings.has(img)){
      const tile=document.createElement('canvas');
      tile.width=img.width;
      tile.height=img.height;
      const m=tile.getContext('2d');
      m.imageSmoothingQuality='high';
      m.drawImage(img,0,0,tile.width,tile.height);
      backings.set(img,tile);
    }
    return backings.get(img);
  }
  function light(g,x,y,r,col,a=1,sy=1){
    if(a<=0 || r<=0)return;
    g.save();g.globalAlpha*=Math.min(1,a);g.translate(x,y);g.scale(1,sy);
    const gr=g.createRadialGradient(0,0,0,0,0,r);
    gr.addColorStop(0,'#ffffff');gr.addColorStop(.17,col);gr.addColorStop(1,col+'00');
    g.fillStyle=gr;g.fillRect(-r,-r,2*r,2*r);g.restore();
  }
  function strip(g,x,y,z,v,color,w=1){
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(z,v);g.stroke();
  }
  function wave(g,x,y,r,u,a=1){
    if(u<0 || u>1)return;
    g.save();g.globalAlpha*=a*(1-u);g.strokeStyle='#d4fff8';g.lineWidth=1+6*(1-u)**4;
    g.beginPath();g.ellipse(x,y,5+r*u,4+r*u*.68,0,0,TAU);g.stroke();g.restore();
  }
  function exhaust(g,x,y,w,q,t){
    for(const d of [-1,1]){
      const bx=x+w*d*.064;
      light(g,bx,y-w*.038,w*.055,'#42edff',q,2.4+sin(t*19)*.23);
      light(g,bx,y,w*.041,'#ff9c34',q*.86);
    }
  }
  function plane(g,a,img,t,k,alpha=1,starts=foldAt){
    g.save();g.globalAlpha*=alpha;g.translate(a.x,a.y);g.rotate(a.r);
    const h=a.w*img.height/img.width;
    g.save();if(starts)g.globalAlpha*=1-ease((t-4.94)/.27);
    for(const d of [-1,1]){
      const x=a.w*d*[.094,.082,.061][k];
      const l=1.08+.05*sin(42*t+k);
      g.fillStyle=accents[k]+'4a';g.beginPath();g.moveTo(x-3,-h*.41);
      g.lineTo(x,-h*l);g.lineTo(x+3,-h*.41);g.fill();
      light(g,x,-h*.47,a.w*.041,accents[k],1,3.7);
    }
    g.restore();
    if(!starts || t<starts[k])g.drawImage(img,-a.w/2,-h/2,a.w,h);
    g.restore();
  }
  function pose(t,k){
    const x=[-343,70,384][k],y=[-395,-536,465][k];
    const u=ease((t-k*.18)/1.32),drift=sin(t*1.93+k)*3*ease(u);
    const dy=[-60,76,-60][k];
    return {x:mix(x,(k-1)*112,u)+drift,y:mix(y,dy,u)+drift,
      r:mix([-.83,.2,2.46][k],(k-1)*.078,u)+.027*sin(t*3+k),
      w:mix(73,[126,124,102][k],u)};
  }
  // Local units are pixels on the 1050 × 750 master drawing. The split
  // lines below are the two wing bearings and the transverse socket.
  const WING=180, AXLE=-10, SEAT=-112;
  const step=(t,a,b)=>ease((t-a)/(b-a));
  const foldAt=[2.04,3.16,4.28];
  function openHatch(t,k,rig){
    const at=rig.starts[k];
    return step(t,at+.36,at+1.19);
  }
  function mechanism(t,starts=foldAt){
    const spread=step(t,8.04,9.36), latch=step(t,9.38,9.86);
    const seat=step(t,7.07,7.69), reach=step(t,6.59,7.13);
    const slide=76*(1-latch), deploy=step(t,7.32,8.3);
    return {
      starts,fold:starts.map(a=>step(t,a,a+.93)),
      gap:106*(1-seat), reach, seat, spread, latch,
      slide,deploy,axisX:(WING+slide)*step(t,7.18,8.26),axisY:AXLE-461*(1-deploy),
      pin:step(t,8.96,9.47),
      sweep:.81*(1-spread)-.032*sin(PI*step(t,9.36,9.64)),
      cover:step(t,10.02,10.94),seal:step(t,11.51,11.774)
    };
  }
  function scope(g,fn){g.save();fn();g.restore();}
  function box(g,x,y,w,h){
    g.beginPath();g.rect(x,y,w,h);g.clip();
  }
  function half(g,d,fn){scope(g,()=>{g.scale(d,1);fn();});}
  // Steel cylinders, chrome rams and shouldered sockets. Both ends of
  // a ram are specified in mount coordinates, even as the wing rotates.
  function metal(g,x,y,w,h,gold=false){
    const shade=g.createLinearGradient(0,y,0,y+h);
    const ink=gold?['#351823','#be691b','#fff3a5','#f2a335','#83331d','#241927']:
      ['#070d1e','#63738c','#f6fcff','#94a4b7','#384155','#0c1020'];
    ink.forEach((v,i)=>shade.addColorStop([0,.19,.31,.48,.78,1][i],v));
    g.fillStyle=shade;g.fillRect(x,y,w,h);
  }
  function ram(g,x,y,a,b,r){
    const len=Math.hypot(a-x,b-y);
    scope(g,()=>{
      g.translate(x,y);g.rotate(Math.atan2(b-y,a-x));
      metal(g,0,-r*.52,len,r*1.04);
      const sleeve=Math.min(r*4,len*.76);
      metal(g,0,-r,sleeve,2*r,true);
      for(const j of [0,.2,.82,1])metal(g,sleeve*j,-r*1.1,r*.34,r*2.2);
    });
  }
  // Bearing teeth rotate together. Rasterize once per lamp state so
  // each close-up uses two sprites rather than hundreds of gradients.
  const bearings=[];
  function lock(g,x,y,r,angle,lit){
    if(r<.001)return;
    const index=Number(lit);
    if(!bearings[index]){
      const tile=document.createElement('canvas');
      tile.width=tile.height=144;
      paintBearing(tile.getContext('2d'),72,72,60,lit);
      bearings[index]=tile;
    }
    scope(g,()=>{
      g.translate(x,y);g.rotate(angle);
      g.drawImage(bearings[index],-1.2*r,-1.2*r,2.4*r,2.4*r);
    });
  }
  function paintBearing(g,x,y,r,lit){
    scope(g,()=>{
      g.translate(x,y);
      const disk=(q,c)=>{g.fillStyle=c;g.beginPath();g.arc(0,0,r*q,0,TAU);g.fill();};
      disk(1,'#090e1d');
      for(let i=0;i<12;i++){
        g.rotate(PI/6);
        metal(g,.68*r,-r*.13,.41*r,.26*r,true);
      }
      disk(.83,'#ecaf5e');disk(.73,'#533932');disk(.64,'#aabdd0');disk(.52,'#182037');
      for(const d of [-1,1])metal(g,d*r*.53-r*.24,-r*.1,.48*r,.2*r,true);
      for(let i=0;i<8;i++){
        g.rotate(PI/4);
        g.fillStyle='#141628';g.fillRect(.638*r,-2,7,5);
        g.fillStyle='#ffe6ae';g.fillRect(.638*r,-2,6,2);
      }
      disk(.31,lit?'#76ffff':'#ffad42');
      if(lit)light(g,0,0,r*.92,'#23e9ff',.86);
    });
  }
  function burst(g,x,y,age,reduced){
    if(age<0 || age>.37)return;
    light(g,x,y,64,'#ff9522',(1-age/.37)*.88,.65);
    if(reduced)return;
    for(let i=0;i<15;i++){
      const a=i*2.4,l=age*(125+19*i);
      strip(g,x+cos(a)*l,y+sin(a)*l+84*age*age,x+cos(a)*l*.65,y+sin(a)*l*.65+54*age*age,'#ffe08ac9',2);
    }
  }
  // Folding is about a fixed root, never about the wing's centre.
  // Project the sweep and dihedral separately so the leading edge
  // travels back while the wing tip rises towards the camera.
  function donor(g,k,img,frame,fold,open,stow){
    const h=img.height/img.width,root=[.162,.144,.17][k],row=[-.16,-.18,-.106][k]*h;
    const span=.5-root;
    if(!fold){g.drawImage(img,-.5,-h/2,1,h);return;}
    // The F-22 carries two wing bearings inside its central bay.
    if(open>0 && k===2)scope(g,()=>{
      const port=root*open;
      box(g,-port,-h*.5,2*port,h);
      for(const d of [-1,1])half(g,d,()=>{
        g.drawImage(frame,647,87,314,450,0,-h*.5,root,h);
      });
    });
    for(const d of [-1,1])half(g,d,()=>{
      // The two dorsal doors travel on short tracks, exposing the rack.
      scope(g,()=>{
        g.translate(root*open*.78,-.048*open);
        g.scale(1-.74*open,1);
        box(g,0,-h*.5,root+.001,h);
        g.drawImage(img,-.5,-h/2,1,h);
      });
      // The front plane folds on a second crank before the main wing
      // turns edge-on. Its spar disappears inside the fuselage, not behind it.
      if(k===1 && fold>0){
        const sweep=step(fold,0,.74);
        g.save();g.translate(root*.68,h*.217);g.rotate(-1.32*sweep);
        const chord=.149*(1-.69*sweep);
        g.globalAlpha*=Math.min(1,fold*7)*(1-stow);
        g.drawImage(img,img.width*.58,img.height*.655,img.width*.18,img.height*.092,0,-.044,chord,.096);
        strip(g,0,.023,chord*.9,-.009,'#9fcbdc',.004);
        g.scale(.001,.001);lock(g,0,0,12,sweep*PI,false);g.restore();
      }
      g.translate(root,row);
      const theta=fold*1.34,depth=sin(theta),sweep=fold*[.34,.15,.41][k];
      const pivot=cos(theta)*(1-stow*.87);
      g.rotate(-sweep);
      scope(g,()=>{
        g.transform(pivot,-depth*.28,0,1-.22*fold,0,0);
        box(g,0,-.5*h-row,span,h);
        g.drawImage(img,-.5-root,-.5*h-row,1,h);
      });
      if(fold>.01){
        g.scale(.001,.001);
        ram(g,-47,102,pivot*174,-depth*53,9*depth);
        lock(g,0,0,31*depth,theta*1.7,false);
      }
    });
    if(k===2 && open>.01){
      const q=open*(1-stow);
      lock(g,0,-.014,.084*q,open*1.21,q>.7);
      light(g,0,-.014,.091,'#b5feff',q*.78);
    }
  }
  function rack(g,t,rig,reduced){
    const {gap,reach,seat}=rig;
    const engage=step(t,6.35,6.65)*(1-step(t,7.8,8.11));
    if(!engage)return;
    scope(g,()=>{
      g.globalAlpha*=engage;
      g.translate(0,SEAT);
      for(const d of [-1,1])half(g,d,()=>{
        // A male tongue slides down between two receiving fingers.
        for(const x of [35,104,154]){
          const lead=x===104?0:x===35?.03:.062;
          const stroke=step(t,6.53+lead,7.08+lead);
          const outer=x===154;
          if(outer){
            ram(g,x,-gap/2-38,x,-gap/2+14+stroke*27,12);
            lock(g,x,gap/2+6,19,seat*PI,seat>.95);
            continue;
          }
          scope(g,()=>{
            g.translate(x,-gap/2-29);g.rotate(PI/2);
            metal(g,0,-14,48+60*stroke,28);
            metal(g,-21,-20,51,40);
            metal(g,23,-22,12,44,true);
            metal(g,42+60*stroke,-10,13,20,true);
            for(let j=0;j<5;j++)metal(g,37+stroke*(12*j+8),-16,5,32,true);
          });
          for(const sign of [-1,1])scope(g,()=>{
            g.translate(x+sign*(20+6*(1-seat)),gap/2+65);g.rotate(-PI/2);
            metal(g,0,-6,72+reach*15,12,true);
            metal(g,0,-9,45,18);
            metal(g,68+reach*15,-8,12,16);
          });
          lock(g,x,46+gap/2,14,seat*PI*1.5,seat>.96);
          burst(g,x,0,t-7.69,reduced);
        }
      });
    });
  }
  function leaf(g,img,d,x,y,width,height){
    const sx=d>0?525+x:525-x-width;
    g.drawImage(img,sx,375+y,width,height,sx-525,y,width,height);
  }
  // The mechanism under each door is the same module that docks.
  // Carry the donor pose through the hinge motion; the rails extend
  // out of it, with no extra ship behind the original fuselage.
  function carriage(t,k,p){
    const approach=step(t,[5.04,5.35,5.19][k],[6.31,6.57,7.17][k]);
    const pull=k===2?step(t,7.18,8.26):0;
    const targetY=[-87,55,-66+pull*62][k];
    const dy=k===2?-103*sin(PI*approach)-94*approach*(1-pull):0;
    return {x:mix(p.x,0,approach),y:mix(p.y,targetY,approach)+dy,r:p.r*(1-approach)};
  }
  function chassis(g,frame,frames,jet,rig,t,w){
    for(const k of [0,1]){
      const open=openHatch(t,k,rig);
      if(open<=0)continue;
      const side=k===0?-1:1;
      const u=step(t,k?5.42:5.13,k?6.66:6.44);
      const p=jet[k],src=carriage(t,k,p),unit=1050/w;
      const top=k?SEAT:-375,h=k?375-SEAT:375+SEAT,mid=top+h/2;
      const target=mid+side*rig.gap*.5;
      scope(g,()=>{
        g.translate(src.x*unit*(1-u),mix(src.y*unit,target,u));
        g.rotate(src.r*(1-u));
        g.scale(mix(p.w*unit*[.324,.288][k]/360,1,u),
          mix(p.w*unit*frames[k].height/frames[k].width/h,1,u));
        g.translate(0,-mid);
        if(open<1)box(g,-180*open,top,360*open,h);
        g.drawImage(frame,345,375+top,360,h,-180,top,360,h);
        if(rig.seat<1 && u>0){
          g.globalAlpha*=u*(1-rig.seat);
          metal(g,-174,SEAT+(side<0?-14:0),348,14);
          for(const d of [-1,1])half(g,d,()=>{
            for(const x of [30,103,152])metal(g,x-19,SEAT+(side<0?-26:-5),38,31,true);
          });
        }
      });
    }
  }
  function wings(g,frame,t,rig,reduced){
    const deploy=rig.deploy;
    if(!deploy)return;
    for(const d of [-1,1]){
      const side=d>0?.149:0;
      const {sweep,pin,latch,spread,axisX:x,axisY:y}=side?mechanism(t-side,rig.starts):rig;
      const shock=!reduced?.015*sin((t-9.86-side)*62)*Math.exp(-9*Math.max(0,t-9.86-side))*+(t>9.86+side):0;
      const lift=1-.64*(1-spread);
      scope(g,()=>{
        g.translate(x*d,y);
        g.rotate(-d*(sweep+shock));
        g.scale(lift*deploy,deploy);
        g.translate(-WING*d,-AXLE);
        leaf(g,frame,d,WING,-375,345,750);
      });
      half(g,d,()=>{
        const u=step(t,7.81,8.29)*(1-step(t,10.35,10.88));
        if(u<=0)return;
        g.globalAlpha*=u;
        // One rigid cheek holds all three pins, including when extended.
        scope(g,()=>{
          g.translate(x,y);g.rotate(PI/2);
          metal(g,-72,-13,144,26);
          for(const r of [-56,0,56]) metal(g,r-11,-18,22,36,true);
        });
        // Actuator endpoints move with the crank at the wing bearing.
        for(const sign of [-1,1]){
          const a=105*lift*deploy,b=sign*60*deploy;
          const tip=x+a*cos(sweep)+b*sin(sweep),ty=y-a*sin(sweep)+b*cos(sweep);
          ram(g,x,y,tip,ty,10);
          lock(g,tip,ty,9,3*spread,false);
        }
        for(const row of [-56,0,56]){
          const yr=y+row;
          metal(g,x-42-pin*89,yr-9,48+pin*89,18);
          for(let j=0;j<4;j++)metal(g,x-34-pin*(j*18+19),yr-11,6,22,true);
          for(const sign of [-1,1])metal(g,115,yr+sign*(15-5*latch)-4,61,8,true);
        }
        lock(g,x,y,38,-sweep*2.8+latch*PI*.75,latch>.97);
        lock(g,x-47,y,14,(sweep*2.8-latch*PI*.75)*3,latch>.97);
        burst(g,WING,y,t-9.86-side,reduced);
      });
    }
  }
  function plating(g,img,rig,t){
    // Outboard skins hinge down first. The engine shutters and the
    // two inner covers slide into their guides after the pins engage.
    for(const d of [-1,1]){
      const {cover,seal}=rig;
      if(cover>0)scope(g,()=>{
        g.translate(d*WING,AXLE);
        g.transform(sin(cover*PI/2),-d*.34*(1-cover),0,1,0,0);
        g.translate(-d*WING,-AXLE);
        leaf(g,img,d,WING,-375,345,750);
      });
      const u=step(t,10.49,11.36);
      if(u>0)scope(g,()=>{
        g.translate(d*WING,0);g.scale(u,1);g.translate(-d*WING,0);
        leaf(g,img,d,53,-375,WING-53,750);
      });
      if(seal>0)scope(g,()=>{
        g.translate(d*53,0);g.scale(seal,1);g.translate(-d*53,0);
        leaf(g,img,d,0,-375,53,750);
      });
    }
    // Retract the last pair of split doors along the rim of the reactor.
    const door=step(t,10.34,10.95)*(1-step(t,11.08,11.71));
    if(door>0)for(const d of [-1,1])scope(g,()=>{
      g.translate(d*53*(1-door),0);g.globalAlpha*=step(t,10.34,10.71)*(1-step(t,11.07,11.7));
      leaf(g,img,d,53,-180,48,216);
    });
  }
  function assembly(g,t,img,frame,frames,jet,w,reduced,starts){
    const rig=mechanism(t,starts);
    scope(g,()=>{
      g.scale(w/1050,w/1050);
      chassis(g,frame,frames,jet,rig,t,w);
      rack(g,t,rig,reduced);
      // The F-22 carries a telescoping yoke. Keep the folded wings
      // captured on both rails until each locking pin bottoms out.
      const yoke=step(t,7.18,8.26)*(1-step(t,9.91,10.31));
      if(yoke>0)for(const d of [-1,1]){
        const root=AXLE-461*(1-step(t,7.18,8.26));
        for(const s of [-1,1]){
          const start=step(t,7.8,8.25)*88;
          ram(g,start*d,root+s*28,rig.axisX*d,rig.axisY+s*28,12*yoke);
        }
      }
      wings(g,frame,t,rig,reduced);
      // The last transverse bolt stays cocked until the third key.
      if(t>10.02 && t<11.79) {
        const travel=step(t,10.02,10.79)*.58+.42*step(t,11.49,11.72);
        const halt=t>10.79 && t<11.5;
        scope(g,()=>{
          g.translate(0,-58);
          const x=-150*(1-travel)+(halt&&!reduced?2.5*sin(t*161):0);
          metal(g,-116,-22,221,44);
          metal(g,x-49,-13,103,26,true);
          for(let k=0;k<3;k++)metal(g,x-48+k*12,-16,5,32);
          lock(g,0,0,27,travel*PI,travel>.95);
          if(travel>.98)burst(g,0,0,t-11.69,reduced);
        });
      }
      plating(g,img,rig,t);
    });
    for(const k of [0,1,2]){
      if(!starts || t<starts[k])continue;
      const p=jet[k],src=carriage(t,k,p);
      const retract=step(t,[5.26,5.51,7.29][k],[6.46,6.68,8.41][k]);
      if(retract>=1)continue;
      const fold=rig.fold[k];
      scope(g,()=>{
        g.translate(src.x,src.y);
        g.rotate(src.r);g.scale(p.w,p.w);
        // The casings telescope lengthwise onto the exposed modules.
        g.scale(1+.35*retract,1-retract);
        donor(g,k,frames[k],frame,fold,openHatch(t,k,rig),retract);
      });
    }
  }
  function label(g,x,y,str,accent,u,sub){
    if(u<=0)return;
    g.save();g.globalAlpha*=u;g.translate(x,y);
    g.fillStyle='#050e1ee6';g.fillRect(-130,-9,260,51);
    strip(g,-130,-9,130,-9,accent,2);strip(g,-130,41,130,41,accent);
    g.textAlign='center';g.textBaseline='middle';
    g.font='900 22px "Arial",sans-serif';g.fillStyle='#fff6db';g.fillText(str,0,7);
    g.font='900 15px "Rajdhani",sans-serif';g.fillStyle=accent;g.fillText(sub,0,28,240);
    g.restore();
  }
  function hp(g,b,a=1){
    const W=D.WIDTH,w=Math.min(303,W*.7),x=(W-w)/2;
    g.save();g.globalAlpha*=a;g.translate(x,10);
    g.fillStyle='#060e1ced';g.fillRect(-8,-5,w+16,27);
    g.fillStyle='#ffdb87';g.font='bold 10px monospace';g.textBaseline='top';
    g.textAlign='left';g.fillText('TRIDENT  /  HULL',0,0);
    for(let i=0;i<3;i++){
      g.fillStyle=b?.parts[i]?.dead?'#583b40':'#47ddd5';g.fillRect(w-38+i*14,1,10,5);
    }
    g.fillStyle='#502b3a';g.fillRect(0,11,w,5);
    const core=b?.parts[3],life=core?clamp(core.hp/core.max):1;
    g.fillStyle=life<.33?'#ff694d':'#ffe09b';g.fillRect(0,11,w*life,5);
    g.fillStyle='#160f25';
    for(let i=1;i<12;i++)g.fillRect(i*w/12,10,1,7);
    g.restore();
  }
  function detail(g,b,t,reduced){
    g.save();g.translate(b.x,b.y);g.rotate(b.bank);
    if(!b.parts[2].dead)exhaust(g,0,-b.height*.456,b.width,.94,t);
    const core=b.parts[3];
    if(!core.dead) light(g,0,-b.height*.078,13+4*sin(t*6),b.rage?'#ff5523':'#55ffed',.77);
    g.restore();
  }
  function formation(g,s,b,shadow){
    const {plan,bearing}=window.IronGame.Interceptors;
    const W=D.WIDTH,H=D.HEIGHT,t=b.elapsed;
    const link=b.left?0:ease((t-b.linkAt)/.9);
    g.save();g.imageSmoothingEnabled=true;
    for(const p of b.parts){
      const k=p.index,img=sheet(Stages.hull(jets[k]));
      if(!img)continue;
      const color=accents[k],a={x:p.x,y:p.y,r:p.bank,w:p.width};
      g.save();g.globalAlpha*=mix(p.alpha,1,link);
      g.save();g.translate(a.x,a.y);g.rotate(a.r);
      shadow(img,6,13,a.w,p.height,.4*(1-link));
      g.restore();
      plane(g,a,img,t,k,1,null);
      if(p.flash>0){
        g.save();g.globalCompositeOperation='lighter';g.globalAlpha*=p.flash/D.HIT_TIME*(s.reduced ? .22 : .62);
        g.translate(p.x,p.y);g.rotate(p.bank);
        g.drawImage(img,-a.w/2,-p.height/2,a.w,p.height);
        g.restore();
      }
      if(p.dead){
        light(g,p.x,p.y,p.width*.37,color,.66);
        wave(g,p.x,p.y,p.width*1.18,(t-p.out)/.64);
      }else for(const [i,o] of p.racks.entries()){
        if(k===2 && i!==0)continue;
        // Missile well opens on its own warning clock. The Raptor's
        // fixed starboard gun only shows a short recessed vent.
        const lock=p.volley && t>=p.volley.at && plan(p,p.volley).sides.includes(i);
        const aperture=k===2?0:lock?ease((t-p.volley.at)/.33):0;
        g.save();g.translate(o.x,o.y);g.rotate(p.bank);
        g.fillStyle='#101827';g.fillRect(-2-aperture*2,-10,4+aperture*4,11);
        g.fillStyle='#75889b';
        for(const d of [-1,1])g.fillRect(d*(2+aperture*2)-.5,-10,1,11);
        if(aperture){
          g.globalAlpha*=aperture;g.fillStyle='#e4e6db';
          g.fillRect(-1.3,-9,2.6,10);g.fillStyle='#e98836';g.fillRect(-1.3,0,2.6,2);
        }
        g.restore();
        const heat=Math.max(0,1-(t-(o.flash??-1))/.19);
        light(g,o.x,o.y,5+heat*24,heat?'#ff8d35':color,.78,1+heat);
        if(!p.volley || t<p.volley.at)continue;
        const v=p.volley,q=plan(p,v);
        if(!q.sides.includes(i))continue;
        const remaining=v.at+.67+q.gap*v.step-t;
        const angle=bearing(p,v,i);
        window.IronGame.Flights.lines(g,o,angle,q.arc.map(d=>d*(i*2-1)),remaining);
        light(g,o.x,o.y,6+11*ease(1-remaining/.67),'#ff304c',.88);
      }
      g.restore();
    }
    if(link){
      for(const p of b.parts){
        const next=b.parts[(p.index+1)%3];
        g.save();g.globalAlpha=link*.78;
        strip(g,p.x,p.y,mix(p.x,next.x,link),mix(p.y,next.y,link),accents[p.index],1.8);
        g.restore();
      }
    }
    // Each airframe carries its own transponder. Keep the status label
    // outside the nose and the firing arcs, below the foreground bullets.
    for(const p of b.parts){
      const k=p.index,color=accents[k],x=Math.max(42,Math.min(W-42,p.x));
      const y=Math.max(14,p.y-p.height*.51-16);
      if(p.dead || p.y<0)continue;
      g.save();g.translate(x,y);g.globalAlpha*=ease((t-.54)/.52);
      g.fillStyle='#020c1bec';g.beginPath();g.moveTo(-41,-12);g.lineTo(41,-12);
      g.lineTo(36,12);g.lineTo(-36,12);g.closePath();g.fill();
      g.textAlign='center';g.textBaseline='middle';
      g.font='13px "Russo One",sans-serif';g.fillStyle=color;g.fillText(names[k],0,-3);
      g.fillStyle='#4b4050';g.fillRect(-33,5,66,4);
      g.fillStyle=color;g.fillRect(-33,5,66*p.hp/p.max,4);
      g.restore();
    }
    label(g,W/2,H*.595,'TRIAD','#90eaff',ease(t/.18)*ease((1-t)/.24),'SU-57 / J-20 / F-22 RAPTOR');
    if(link)label(g,W/2,H*.595,'LINK UP','#86ffea',link,'TRIPLE FUSION');
    g.restore();
  }
  // Convert the outgoing pose into the incoming camera's coordinate system.
  // The last frame in combat and the first frame of the fold coincide.
  function rendezvous(t,k,from){
    const target=pose(Math.max(1.7,t),k);
    if(!from || t>=1.68)return from?target:pose(t,k);
    const view=Math.min(D.WIDTH/420,D.HEIGHT/636);
    const u=ease(t/1.68),arc=sin(PI*u);
    return {x:mix((from.x-D.WIDTH/2)/view,target.x,u)+(k-1)*arc*24,
      y:mix((from.y-D.HEIGHT*.413)/view,target.y,u),
      w:mix(from.w/view,target.w,u),r:mix(from.r,target.r,u)+(k-1)*arc*.26};
  }
  function draw(g,s,player,shadow){
    const W=D.WIDTH,H=D.HEIGHT,t=s.clock,mid=H*.413;
    const frame=sheet(Stages.hull('tridentFrame'));
    const frames=jets.map(k=>sheet(Stages.hull(k))),img=sheet(Stages.hull('trident'));
    const {width:w,top}=Ops.geometry(D.BOSSES.trident);
    const starts=foldAt;
    const donors=s.arrival?.donors;
    const jet=frames.map((_,i)=>rendezvous(Math.min(t,5.04),i,donors?.[i]));
    Stages.draw(g,s);
    player(s);
    if(!img || frames.some(f=>!f))return;

    const zoomOut=ease((t-12.74)/1.42);
    const shudder=s.reduced?0:Math.exp(-6*Math.abs(t-12.82))*6;
    g.save();
    g.globalAlpha*=(.33*ease(t/.7))*(1-zoomOut);
    g.fillStyle='#00112b';g.fillRect(0,0,W,H);g.restore();
    let view=mix(Math.min(W/420,H/636),1,zoomOut);
    let cx=0,cy=0,roll=0;
    const titles=[];
    for(let i=0;i<3;i++){
      const phase=t-(starts[i]-.33);
      const u=ease(phase/.39)*ease((1.32-phase)/.5);
      const factor=s.reduced?.29:1;
      view+=u*factor*1.38;cx+=jet[i].x*u*factor;cy+=(jet[i].y-6)*u*factor;
      roll+=u*[-.135,.11,.124][i]*factor;
      titles.push([u,names[i],['TWIN ENGINES COUPLING','CANARD HINGES DEPLOYING','WING ARMOR LOCKING'][i],accents[i]]);
    }
    // Track the transfer across both joints in one continuous move.
    const travel=step(t,7.79,9.18);
    const close=step(t,5.55,6.94)*(1-travel);
    const pin=travel*(1-step(t,9.94,11.36));
    const pan=s.reduced?0:1;
    view+=pan*(2.16*close+1.82*pin-.58*sin(PI*travel));
    cy-=pan*close*33;
    cx+=pan*pin*57;
    roll+=pan*(close*.105-pin*.08);
    {
      // Return to the last bolt before the recoil and wide reveal.
      const hold=step(t,10.04,10.92)*(1-step(t,11.54,12.58));
      view+=pan*hold*1.55;
      cy-=pan*hold*17;
    }
    const elapsed=Math.max(0,t-11.697);
    const kick=!s.reduced?19*sin(elapsed*14)*Math.exp(-6.2*elapsed):0;
    const width=mix(312,w,zoomOut),base=mix(mid,top,zoomOut)+kick;
    g.save();g.translate(W/2+shudder*sin(t*147),base+shudder*cos(t*126));
    g.rotate(roll);g.scale(view,view);g.translate(-cx,-cy);
    if(t<11.79){
      if(t<5.04)for(let k=0;k<3;k++){
        if(!s.reduced && t<1.74)for(let j=3;j>0;j--)plane(g,rendezvous(t-.026*j,k,donors?.[k]),frames[k],t,k,.069,starts);
        plane(g,jet[k],frames[k],t,k,1,starts);
        wave(g,jet[k].x,jet[k].y,82,(t-1.28-k*.155)/.98,.62);
      }
      assembly(g,t,img,frame||img,frames,jet,width,s.reduced,starts);
    } else {
      const height=width/1.4;
      shadow(img,12,37,width,height,.52*ease((t-11.79)/1.62));
      g.drawImage(img,-width/2,-height/2,width,height);
      exhaust(g,0,-height*.456,width,.94*ease((t-11.79)/.52),s.time);
      const a=ease((t-11.96)/.77),r=ease((t-12.74)/.97);
      wave(g,0,-height*.078,380,r);
      light(g,0,-height*.078,13+4*sin(s.time*6)+98*(a-r),'#55ffed',a*(1-.23*r));
      if(!s.reduced){
        light(g,0,-height*.078,167,'#abffff',a*(1-r),.044);
        for(let i=0;i<42;i++){
          const angle=i*2.4,len=(.62+i%7/13)*r*338;
          strip(g,len*cos(angle),-height*.078+len*sin(angle),len*1.22*cos(angle),-height*.078+len*1.22*sin(angle),'#e1fffebb',1.3);
        }
      }
    }
    g.restore();
    if(donors && t<.58)label(g,W/2,H*.595,'LINK UP','#86ffea',1-ease(t/.58),'TRIPLE FUSION');
    const alpha=ease(t/.5)*ease((14.97-t)/1.11);
    g.fillStyle='#071021';g.fillRect(0,0,W,12*alpha);g.fillRect(0,H-12*alpha,W,12*alpha);
    for(const [u,n,sub,col] of titles)label(g,W/2,H*.76,n,col,u,sub);
    label(g,W/2,H*.765,'TRIDENT','#ffcc74',ease((t-13.09)/.41)*ease((15.37-t)/.68),'TRIPLE FUSION');
    if(t>13.38)hp(g,null,ease((t-13.38)/.58));
  }
  return {draw,hp,detail,pose,sheet,mechanism,formation,rendezvous};
})(window.IronGame);
