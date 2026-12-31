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
      const x=a.w*d*[.078,.078,.064][k];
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
  // All joints use the same absolute clock, including after a seek.
  const contacts=Object.freeze({keel:7.69,yoke:8.66,left:9.86,right:10.01,bolt:11.69});
  function impulse(t,at){
    const age=t-at;
    return age<0?0:sin(age*29)*Math.exp(-age*10);
  }
  function wingPose(t,d){
    const at=d<0?contacts.left:contacts.right, local=t-(at-contacts.left);
    // The hard stop on the centre beam is shared. The second carriage
    // trails the first only once it has reached the end of the guide.
    const deploy=step(t,7.72,contacts.yoke), travel=step(local,7.81,8.65);
    const spread=step(local,8.65,9.34),pin=step(local,9.02,9.42);
    const latch=step(t,at-.43,at),slide=76*(1-latch);
    return {deploy,travel,spread,pin,latch,slide,at,
      axisX:mix(52,WING+slide,travel),axisY:mix(-471,AXLE,deploy),
      sweep:(.105+.32*travel)*(1-spread), dihedral:1.27*(1-spread)};
  }
  function mechanism(t,starts=foldAt){
    const reach=step(t,6.59,7.13), seat=step(t,7.07,contacts.keel);
    return {
      starts,fold:starts.map(a=>step(t,a,a+.93)),
      gap:106*(1-seat), reach, seat,...wingPose(t,-1),
      cover:step(t,10.05,10.94),seal:step(t,11.51,11.774)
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
    const ink=gold?['#211421','#88471d','#fff3b7','#cc832d','#74401b','#1b1323']:
      ['#070d1e','#63738c','#f6fcff','#94a4b7','#384155','#0c1020'];
    ink.forEach((v,i)=>shade.addColorStop([0,.19,.31,.48,.78,1][i],v));
    g.fillStyle=shade;g.fillRect(x,y,w,h);
    if(w>22 && h>12){
      const lip=Math.min(h*.09,2.1);
      g.fillStyle='#060d1e98';g.fillRect(x,y,lip,h);g.fillRect(x+w-lip*2,y,lip,h);
      g.fillStyle='#ffffff52';g.fillRect(x+lip,y,lip*.55,h);
      g.fillStyle='#10172970';g.fillRect(x,y+h*.83,w,h*.08);
    }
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
      const m=tile.getContext('2d');
      const frame=sheet(Stages.hull('tridentFrame'));
      if(frame){
        // Match the steel, weathering and bolt circle to the load-bearing
        // hub in the master drawing rather than painting a flat icon.
        m.translate(72,72);
        m.beginPath();m.arc(0,0,62,0,TAU);m.clip();
        m.drawImage(frame,659,318,92,92,-64,-64,128,128);
        for(let i=0;i<6;i++){
          m.rotate(PI/3);
          strip(m,40,0,53,0,lit?'#84fdff':'#ffe3a1',4);
        }
        if(lit)light(m,0,0,40,'#23e9ff',.95);
      }else paintBearing(m,72,72,60,lit);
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
  // Hinge outlines in airframe coordinates (360 units across). Keep
  // the canards, tail fins, nacelles and cockpit out of the wing mask.
  const profiles=[
    {root:67,row:143,edge:[[69,78],[61,133],[70,202],[62,239]],end:259,rim:[[62,239],[75,212],[179,130],[179,121],[166,110],[70,81]]},
    {root:55,row:131,edge:[[57,54],[49,99],[54,165],[57,211]],end:221,rim:[[57,211],[174,128],[173,109],[57,66]]},
    {root:62,row:211,edge:[[68,121],[57,169],[53,228],[64,295]],end:321,rim:[[64,308],[174,199],[174,178],[154,148],[67,123]]}
  ];
  function outline(g,points){
    g.beginPath();
    for(const [i,[x,y]] of points.entries())i?g.lineTo(x,y):g.moveTo(x,y);
    g.closePath();
  }
  function donor(g,k,img,fold,open,stow){
    const {root,row,edge,end,rim}=profiles[k],h=360*img.height/img.width;
    const draw=()=>g.drawImage(img,-180,0,360,h);
    if(!fold){g.drawImage(img,-.5,-h/720,1,h/360);return;}
    g.scale(1/360,1/360);g.translate(0,-h/2);
    const retract=step(stow,0,.94),doors=step(open,0,.84);
    const panel=edge.concat(rim);
    const fin=[[42,243],[51,231],[101,218],[101,288],[42,289]];
    for(const d of [-1,1])half(g,d,()=>{
      // Broad doors roll outboard on runners. Keep a single solid centre
      // spine and feed it lengthwise under the lip of the exposed bay.
      const doorX=40+12*doors;
      scope(g,()=>{
        g.translate(12*doors,0);
        g.translate(40,0);g.scale(cos(doors*1.29),1);g.translate(-40,0);
        outline(g,[[40,0],[180,0],[181,edge[0][1]],...edge,
          [180,end],[180,h],[40,h]]);
        if(k===1){
          g.clip();g.beginPath();g.rect(0,0,180,h);
          for(const [i,[x,y]] of fin.entries())i?g.lineTo(x,y):g.moveTo(x,y);
          g.closePath();g.clip('evenodd');
        }else g.clip();
        draw();
      });
      if(doors>0){
        strip(g,doorX,row-44,doorX,row+44,'#101624',6);
        metal(g,doorX-2,row-43,4,86);
        for(const y of [row-36,row+36])ram(g,doorX-28*doors,y,doorX+3,y,4);
      }
      // Slide the nose and engine covers under opposite ends of the
      // saddle. Their texture scale never changes during the stroke.
      const split=h*(k===0?.39:.5);
      // The cockpit stays on twin longitudinal guide rods throughout
      // retraction, including while the Raptor carries its folded yoke.
      if(open>0){
        const ext=step(open,0,.81);
        const x=10+6*ext;
        for(const sign of [-1,1]){
          const end=split+sign*ext*(sign>0?h-split:split)*.87;
          ram(g,x,split,x,end,4.7*ext);
          if(ext>.2)lock(g,x,end,5*ext,PI*ext,false);
        }
      }
      for(const sign of [-1,1])scope(g,()=>{
        const span=sign>0?h-split:split;
        const slide=step(open,0,1);
        const length=span*(1-slide*.69);
        // Open from the middle of the back, towards the nose and tail.
        // The root-side edge rides on the same rail as the outer skin.
        const travel=span*.17*slide;
        box(g,-.25,sign>0?h-length-travel:travel,40.65,length);
        g.translate(0,-sign*travel);
        draw();
      });
      if(k===1)scope(g,()=>{
        const a=step(fold,.01,.69);
        g.translate(47,251);g.rotate(-a*1.57);g.scale(cos(a*1.22),1);
        g.translate(-47,-251);outline(g,fin);g.clip();draw();
      });
      // Outboard mass rotates on a fixed spar. The foreshortened top
      // skin, exposed rib and piston rod share the same crank endpoint.
      const theta=1.36*fold,depth=sin(theta);
      const sweep=fold*[.31,.21,.38][k];
      const x=root-19*retract,y=row-13*retract;
      const dx=cos(theta)*86,dy=-depth*18;
      scope(g,()=>{
        g.translate(x,y);g.rotate(-sweep);
        const surface=()=>{
          g.transform(cos(theta),-depth*.21,0,1,0,0);
          g.translate(-root,-row);
          outline(g,panel);g.clip();
        };
        scope(g,()=>{
          g.translate(-4*depth,3*depth);surface();
          g.fillStyle='#111931';g.fillRect(0,0,180,h);
        });
        scope(g,()=>{
          surface();draw();
          const shade=g.createLinearGradient(root,0,180,0);
          shade.addColorStop(0,'#071220');shade.addColorStop(.74,'#28324c');shade.addColorStop(1,'#eaf6ff');
          g.globalAlpha*=.5*depth;g.fillStyle=shade;g.fillRect(0,0,180,h);
        });
        if(depth>.015){
          ram(g,-18,46,dx,dy,4.4*depth);
          lock(g,dx,dy,5*depth,-theta,false);
          lock(g,0,0,11*depth,theta,false);
        }
      });
    });
  }
  function rack(g,t,rig,reduced){
    const {gap,reach,seat}=rig;
    const engage=step(t,6.35,6.65)*(1-step(t,7.84,8.18));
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
          burst(g,x,0,t-contacts.keel,reduced);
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
    const pull=k===2?step(t,7.72,contacts.yoke):0;
    const targetY=[-87,55,-140+pull*137][k];
    const dy=k===2?-69*sin(PI*approach):0;
    return {x:mix(p.x,0,approach),y:mix(p.y,targetY,approach)+dy,r:p.r*(1-approach)};
  }
  function chassis(g,frame,frames,jet,rig,t,w,reduced){
    for(const k of [0,1]){
      const open=openHatch(t,k,rig);
      if(open<=0)continue;
      const side=k===0?-1:1;
      const u=step(t,k?5.42:5.13,k?6.66:6.44);
      const p=jet[k],src=carriage(t,k,p),unit=1050/w;
      const top=k?SEAT:-375,h=k?375-SEAT:375+SEAT,mid=top+h/2;
      const compression=reduced?0:impulse(t,contacts.keel)*7;
      const target=mid+side*(rig.gap*.5-compression);
      scope(g,()=>{
        g.translate(src.x*unit*(1-u),mix(src.y*unit,target,u));
        g.rotate(src.r*(1-u));
        g.scale(mix(p.w*unit*[.324,.288][k]/360,1,u),
          mix(p.w*unit*frames[k].height/frames[k].width/h,1,u));
        g.translate(0,-mid);
        // The interior is recessed under the original silhouette before
        // the telescoping keel clears it. Allow the nose to emerge last.
        const shell=step(t,k?5.48:5.19,k?6.45:6.21);
        const halfWidth=180*open;
        const cap=h*(1-shell);
        box(g,-halfWidth,top+cap*(k?.15:.04),2*halfWidth,h-cap*(k?.23:.19));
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
  // The yoke is carried inside the Raptor from the instant its bay
  // opens. Each truss stays at full chord while rotating off the spine.
  function wings(g,frame,t,rig,reduced,jet,unit){
    const open=openHatch(t,2,rig);
    if(!open)return;
    const p=carriage(t,2,jet[2]),lift=step(t,5.28,7.17);
    const origin=mix(p.y*unit,-471,lift);
    const span=mix(.83,1,lift);
    scope(g,()=>{
      g.translate(p.x*unit,origin);
      g.rotate(p.r);
      g.scale(span,span);
      if(lift<1){
        const length=mix(255,430,lift);
        const width=(115+220*lift)*open;
        box(g,-width,-length,2*width,2*length);
      }
      const shroud=step(t,9.89,10.38);
      for(const d of [-1,1])half(g,d,()=>{
        const side=d<0?rig:wingPose(t,d),{sweep,pin,latch,spread,axisX:x,at}=side;
        const y=side.axisY+471;
        const shock=reduced?0:impulse(t,at);
        const angle=sweep+.036*shock;
        const projected=cos(side.dihedral);
        const tip=(a,b)=>[x+projected*a*cos(angle)+b*sin(angle),
          y-projected*a*sin(angle)+b*cos(angle)];
        // A contact shadow tracks the overflying carriage. Narrow it
        // onto the receiver as the yoke drops into the guide channels.
        if(side.deploy>0 && latch<1)scope(g,()=>{
          g.globalAlpha*=.52*side.deploy*(1-latch);
          const r=88-23*side.travel;
          const shade=g.createRadialGradient(x,y+14,0,x,y+14,r);
          shade.addColorStop(0,'#010510');shade.addColorStop(1,'#01051000');
          g.fillStyle=shade;g.fillRect(x-r,y+14-r,r*2,r*2);
        });
        // Telescoping outriggers are pinned to the moving crosshead.
        if(shroud<1)scope(g,()=>{
          g.globalAlpha*=1-shroud;
          const base=step(t,8.05,8.64)*88;
          for(const sign of [-1,1])ram(g,base,y+sign*29,x,y+sign*29,12);
          metal(g,base-7,y-41,17,82);
        });
        scope(g,()=>{
          g.translate(x,y);g.rotate(-angle);g.scale(projected,1);
          g.translate(-WING,-AXLE);
          if(d<0)g.scale(-1,1);
          leaf(g,frame,d,WING,-375,345,750);
        });
        const u=1-step(t,10.36,10.78);
        if(!u)return;
        g.globalAlpha*=u;
        // Piston mount points follow the painted hardpoints on the frame.
        for(const sign of [-1,1]){
          const [tx,ty]=tip(170,sign<0?-45:17);
          ram(g,x,y+sign*35,tx,ty,9);
          lock(g,tx,ty,10,3*spread,false);
        }
        scope(g,()=>{
          g.translate(x,y);g.rotate(PI/2);
          metal(g,-72,-13,144,26);
          for(const r of [-56,0,56])metal(g,r-11,-18,22,36,true);
        });
        // Slot jaws are fixed on the fuselage. No rods crossing the
        // opposite half or floating alongside the inbound assembly.
        if(side.travel>.7)scope(g,()=>{
          g.globalAlpha*=step(side.travel,.7,1);
          for(const row of [-56,0,56]){
            const yr=y+row;
            const extend=step(pin,Math.abs(row)*.003,1);
            metal(g,x-42-extend*89,yr-9,48+extend*89,18);
            for(let j=0;j<4;j++)metal(g,x-34-extend*(j*18+19),yr-11,6,22,true);
            for(const sign of [-1,1])metal(g,115,yr+sign*(15-5*latch)-4,61,8,true);
          }
        });
        lock(g,x,y,38,-angle*2.8+latch*PI*.75,latch>.97);
        burst(g,WING,y,t-at,reduced);
      });
    });
  }
  function plating(g,img,rig,t){
    // Outboard skins hinge down first. The engine shutters and the
    // two inner covers slide into their guides after the pins engage.
    for(const d of [-1,1]){
      const {cover,seal}=rig;
      if(cover>0)scope(g,()=>{
        g.translate(d*WING,AXLE);
        const hinge=(1-cover)*PI/2;
        g.transform(cos(hinge),-d*.18*sin(hinge),0,1,0,0);
        g.translate(-d*WING,-AXLE);
        leaf(g,img,d,WING,-375,345,750);
      });
      const u=step(t,10.49,11.36);
      if(u>0)scope(g,()=>{
        g.translate(d*WING,0);g.scale(sin(PI*u/2),1);g.translate(-d*WING,0);
        leaf(g,img,d,53,-375,WING-53,750);
      });
      if(seal>0)scope(g,()=>{
        g.translate(d*53,0);g.scale(sin(PI*seal/2),1);g.translate(-d*53,0);
        leaf(g,img,d,0,-375,53,750);
      });
    }
  }
  function assembly(g,t,img,frame,frames,jet,w,reduced,starts){
    const rig=mechanism(t,starts);
    scope(g,()=>{
      g.scale(w/1050,w/1050);
      chassis(g,frame,frames,jet,rig,t,w,reduced);
      rack(g,t,rig,reduced);
      wings(g,frame,t,rig,reduced,jet,1050/w);
      // The final bolt waits for both sleeves to cover the wing pins.
      if(t>10.02 && t<11.77) {
        const travel=step(t,10.02,10.79)*.58+.42*step(t,11.49,contacts.bolt);
        scope(g,()=>{
          g.translate(0,-58);
          const x=-106*(1-travel);
          const lift=step(t,10.02,10.32)*(1-step(t,11.68,11.77));
          g.scale(1,lift);
          metal(g,-104,-15,208,30);
          metal(g,x-28,-11,101,22,true);
          for(let k=0;k<3;k++)metal(g,x-28+k*12,-13,5,26);
          lock(g,0,0,25,travel*PI,travel>.95);
        });
      }
      plating(g,img,rig,t);
    });
    for(const k of [0,1,2]){
      if(!starts || t<starts[k])continue;
      const p=jet[k],src=carriage(t,k,p);
      const retract=step(t,[5.26,5.51,7.37][k],[6.46,6.68,8.69][k]);
      if(retract>=1)continue;
      const fold=rig.fold[k];
      scope(g,()=>{
        g.translate(src.x,src.y);
        g.rotate(src.r);g.scale(p.w,p.w);
        // Withdraw the folded casing into the receiving collar.
        const h=frames[k].height/frames[k].width;
        const edge=.5*h*(1-retract);
        box(g,-.51,-edge,1.02,2*edge);
        if(retract>0){
          g.translate(0,(k===0?1:-1)*retract*.085);
        }
        donor(g,k,frames[k],fold,openHatch(t,k,rig),retract);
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
    const shudder=s.reduced || t<12.74?0:Math.exp(-6*(t-12.74))*6;
    g.save();
    g.globalAlpha*=(.33*ease(t/.7))*(1-zoomOut);
    g.fillStyle='#00112b';g.fillRect(0,0,W,H);g.restore();
    let view=mix(Math.min(W/420,H/636),1,zoomOut);
    let cx=0,cy=0,roll=0;
    const titles=[];
    for(let i=0;i<3;i++){
      const phase=t-(starts[i]-.33);
      const u=ease(phase/.34)*ease((1.34-phase)/.36);
      const factor=s.reduced?.29:1;
      view+=u*factor*1.58;cx+=jet[i].x*u*factor;cy+=(jet[i].y-6)*u*factor;
      roll+=u*[-.135,.11,.124][i]*factor;
      titles.push([u,names[i],['TWIN ENGINES COUPLING','CANARD HINGES DEPLOYING','WING ARMOR LOCKING'][i],accents[i]]);
    }
    // Track the transfer across both joints in one continuous move.
    const travel=step(t,7.55,9.38);
    const close=step(t,5.55,6.94)*(1-travel);
    // Pull wide to keep both tips visible. Follow the starboard
    // lock only after the two spars have cleared the fuselage.
    const pin=step(t,9.26,9.93)*(1-step(t,10.12,11.36));
    const wide=step(t,8.27,8.88)*(1-step(t,9.3,9.57));
    const pan=s.reduced?0:1;
    view+=pan*(1.88*close+1.84*pin-.48*sin(PI*travel)-.034*wide);
    cy-=pan*(close*33+37*sin(PI*travel));
    cx+=pan*pin*59;
    roll+=pan*(close*.105-pin*.08);
    {
      // Return to the last bolt before the recoil and wide reveal.
      const hold=step(t,10.04,10.92)*(1-step(t,11.54,12.58));
      view+=pan*hold*1.55;
      cy-=pan*hold*17;
    }
    if(!s.reduced){
      const tap=impulse(t,contacts.left)-impulse(t,contacts.right);
      cx+=tap*3.6;
      roll+=tap*.028;
      cy+=impulse(t,contacts.keel)*3.1+impulse(t,contacts.yoke)*2.6;
    }
    const elapsed=Math.max(0,t-contacts.bolt);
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
    if(t>=contacts.bolt && t<contacts.bolt+.37)scope(g,()=>{
      g.scale(width/1050,width/1050);
      burst(g,0,-58,t-contacts.bolt,s.reduced);
    });
    g.restore();
    if(donors && t<.58)label(g,W/2,H*.595,'LINK UP','#86ffea',1-ease(t/.58),'TRIPLE FUSION');
    const alpha=ease(t/.5)*ease((14.97-t)/1.11);
    g.fillStyle='#071021';g.fillRect(0,0,W,12*alpha);g.fillRect(0,H-12*alpha,W,12*alpha);
    for(const [u,n,sub,col] of titles)label(g,W/2,H*.76,n,col,u,sub);
    label(g,W/2,H*.765,'TRIDENT','#ffcc74',ease((t-13.09)/.41)*ease((15.37-t)/.68),'TRIPLE FUSION');
    if(t>13.38)hp(g,null,ease((t-13.38)/.58));
  }
  return {draw,hp,detail,pose,sheet,mechanism,wingPose,contacts,formation,rendezvous};
})(window.IronGame);
