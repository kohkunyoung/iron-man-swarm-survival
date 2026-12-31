/* Three unmanned aircraft. Each hinge has a painted outside and a separate
   docking face. The shot clock is in simulation seconds, never wall time. */
'use strict';
window.IronGame.Trident=(function({Data:D,Stages,Operations:Ops,Tactics:T}){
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
  const contacts=Object.freeze({keel:7.69,yoke:8.66,left:9.86,right:10.01,bolt:11.69,ignition:12.74});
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
    const reach=step(t,6.25,6.88), seat=step(t,7.07,contacts.keel);
    // The dogs catch the tapered ends before the winch takes the load.
    const grip=step(t,6.88,7.07), collar=step(t,contacts.right,10.42);
    const bolt=step(t,11.26,contacts.bolt);
    const iris=step(t,contacts.bolt,12.45);
    const burn=step(t,12.45,contacts.ignition);
    return {
      starts,fold:starts.map(a=>step(t,a,a+.93)),
      gap:106*(1-seat), reach, grip, seat, collar, bolt, iris, burn,...wingPose(t,-1),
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
    // Collapse the folded skin around its longitudinal hinge. Carry the
    // nose and tail with their own bogies under the lip of the bay.
    if(stow>0){
      g.translate(0,h*.5);
      g.transform(cos(stow*PI/2),0,0,1-.22*stow,0,0);
      g.translate(0,-h*.5);
    }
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
        const length=span*(1-slide*.52);
        // Open from the middle of the back, towards the nose and tail.
        // The root-side edge rides on the same rail as the outer skin.
        const travel=span*(.17*slide+.34*stow);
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
  // A matched plug and split socket, anchored to opposite sides of
  // the keel. Local +Y always points out of its parent casting.
  function coupler(g,rig,male){
    const {reach,grip,seat}=rig;
    const stem=12+reach*71-seat*87;
    scope(g,()=>{
      g.rotate(PI/2);
      if(male){
        metal(g,-23,-13,stem+23,26);
        for(let i=0;i<5;i++)metal(g,stem-10-i*8,-14,3,28,i===0);
        metal(g,stem-4,-9,13,18,true);
        metal(g,stem+6,-15,7,30);
        outline(g,[[stem+13,-15],[stem+20,-7],[stem+20,7],[stem+13,15]]);
        g.fillStyle='#b38451';g.fill();
      }else{
        metal(g,-23,-19,32,38);
        for(const d of [-1,1])scope(g,()=>{
          g.scale(1,d);g.translate(-18,21);
          g.rotate(.26*(1-grip)-.07);
          const l=44-29*seat;
          metal(g,0,-6,l,12,true);
          metal(g,0,-9,l*.62,18);
          metal(g,l-5,-8,8,16);
          outline(g,[[l,-7],[l+1,-13],[l+6,-13],[l+11,-4],[l+7,7],[l,7]]);
          g.fillStyle='#e3aa58';g.fill();g.strokeStyle='#281e27';g.lineWidth=1.5;g.stroke();
          lock(g,0,0,10,grip*1.8,false);
        });
      }
      metal(g,-55,-19,42,38);
      for(const sign of [-1,1])scope(g,()=>{
        g.scale(1,sign);
        for(const [ink,width] of [['#160e16',6],['#9f592a',4],['#ffdc84',1.5]]){
          g.lineWidth=width;g.strokeStyle=ink;
          g.beginPath();g.moveTo(-73,9);g.bezierCurveTo(-45,7,-62,25,-18,18);g.stroke();
        }
        metal(g,-52,7,23,9);
        lock(g,-46,11,6,0,false);
        lock(g,-28,11,5,0,false);
      });
      metal(g,-22,-22,12,44,true);
      for(const x of [-54,-39,-34])metal(g,x,-20,3,40);
      for(const sign of [-1,1])metal(g,-24,sign*13-3,9,6);
    });
  }
  function dockingFace(g,t,rig,k,u,reduced,frame){
    const male=k===0, visible=step(u,.22,.87)*(1-step(t,7.8,8.32));
    if(!visible)return;
    scope(g,()=>{
      g.translate(0,SEAT);g.scale(1,male?1:-1);g.globalAlpha*=visible;
      for(const d of [-1,1])half(g,d,()=>{
        for(const x of [57,134])scope(g,()=>{
          g.translate(x,0);
          // Bevel the plate over the rail ends and leave a dark well.
          outline(g,[[-36,-58],[-27,-69],[27,-69],[36,-58],[36,-7],[23,5],[-23,5],[-36,-7]]);
          g.fillStyle='#0b1122';g.fill();g.lineWidth=3;g.strokeStyle='#696e81';g.stroke();
          scope(g,()=>{
            g.clip();
            g.drawImage(frame,581,221,87,85,-38,-70,76,78);
            g.fillStyle='#08112966';g.fillRect(-36,-69,72,74);
          });
          for(const sign of [-1,1])ram(g,sign*30,-53,sign*29,-4,4);
          coupler(g,rig,male);
          if(male){
            burst(g,0,rig.gap*.76,t-7.04,reduced);
            burst(g,0,0,t-contacts.keel,reduced);
          }
        });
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
    const approach=step(t,[5.04,5.35,5.19][k],[6.18,6.28,7.17][k]);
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
      const u=step(t,k?5.35:5.04,k?6.28:6.18);
      const p=jet[k],src=carriage(t,k,p),unit=1050/w;
      const top=k?SEAT:-375,h=k?375-SEAT:375+SEAT,mid=top+h/2;
      const compression=reduced?0:impulse(t,contacts.keel)*7;
      const target=mid+side*(rig.gap*.5-compression);
      scope(g,()=>{
        g.translate(src.x*unit,mix(src.y*unit,target,u));
        g.rotate(src.r);
        g.scale(mix(p.w*unit*[.324,.288][k]/360,1,u),
          mix(p.w*unit*frames[k].height/frames[k].width/h,1,u));
        g.translate(0,-mid);
        // The interior is recessed under the original silhouette before
        // the telescoping keel clears it. Allow the nose to emerge last.
        const shell=step(t,k?5.48:5.19,k?6.45:6.21);
        const halfWidth=180*open;
        const cap=h*(1-shell);
        scope(g,()=>{
          box(g,-halfWidth,top+cap*(k?.15:.04),2*halfWidth,h-cap*(k?.23:.19));
          g.drawImage(frame,345,375+top,360,h,-180,top,360,h);
        });
        dockingFace(g,t,rig,k,u,reduced,frame);
        if(k===1 && t<10.05)scope(g,()=>{
          box(g,-halfWidth,top,2*halfWidth,h);
          iris(g,t,rig,reduced);
        });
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
      const shroud=step(t,10.16,10.62);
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
            const tip=x-21-extend*67;
            // The taper enters a hollow bushing. The two castellated
            // halves then rotate into the grooves on the gold shaft.
            metal(g,tip,yr-11,x-tip,22,true);
            for(let j=0;j<4;j++)metal(g,tip+4+j*6,yr-12,3,24);
            for(const sign of [-1,1]){
              const jaw=yr+sign*(22-8*latch);
              metal(g,93,jaw-6,58,12);
              metal(g,103,jaw-8,8,16,true);
              metal(g,131,jaw-8,6,16,true);
              strip(g,97,jaw-2,146,jaw-2,'#e2f1ff',1);
            }
            metal(g,86,yr-18,13,36);
            metal(g,147,yr-20,11,40,true);
          }
        });
        if(latch>0)scope(g,()=>{
          g.translate(x,y);g.rotate(rig.collar*PI/3);
          for(let i=0;i<8;i++){
            g.rotate(PI/4);
            metal(g,31,-6,11+7*latch,12,i%2===0);
          }
        });
        lock(g,x,y,38,-angle*2.8+latch*PI*.75+rig.collar*PI/3,rig.collar>.78);
        burst(g,WING,y,t-at,reduced);
      });
    });
  }
  function plating(g,img,rig,t){
    // Draw the thickness of each skin using its own alpha contour.
    for(const d of [-1,1]){
      const delay=d>0?.08:0;
      const panels=[
        [WING,345,delay?step(t,10.05+delay,10.94+delay):rig.cover],
        [53,WING-53,step(t,10.49+delay,11.36+delay)],
        [0,53,rig.seal]
      ];
      for(const [x,w,u] of panels){
        if(!u)continue;
        scope(g,()=>{
          const axis=x===WING?x:x+w,angle=(1-u)*PI/2;
          g.translate(d*axis,0);
          g.transform(cos(angle),-d*.18*sin(angle),0,1,0,0);
          g.translate(-d*axis,0);
          if(u<1)scope(g,()=>{
            g.translate(0,9*sin(angle));g.globalAlpha*=.57;
            leaf(g,img,d,x,-375,w,750);
          });
          leaf(g,img,d,x,-375,w,750);
        });
      }
    }
  }
  // The unpowered core is behind an eight-leaf iris. Both the underlying
  // skeleton and the flight skin share this optical centre at (0,-58).
  function iris(g,t,rig,reduced){
    const {bolt,iris:u}=rig;
    if(u>=1)return;
    scope(g,()=>{
      g.translate(0,-58);
      const radius=41;
      g.beginPath();g.arc(0,0,radius,0,TAU);g.clip();
      for(let i=0;i<8;i++)scope(g,()=>{
        g.rotate(i*PI/4+.38*bolt);
        g.translate(42+22*u,0);g.rotate(-u*1.22);g.translate(-42,0);
        const blade=g.createLinearGradient(4,-19,39,12);
        for(const [f,col] of [[0,'#0a0e1c'],[.55,'#38465a'],[.83,'#798499'],[1,'#283348']])blade.addColorStop(f,col);
        outline(g,[[-3,-2],[34,-29],[50,-19],[45,18],[26,14]]);
        g.fillStyle=blade;g.fill();g.strokeStyle='#060914';g.lineWidth=1.6;g.stroke();
        strip(g,6,-7,36,-28,'#cbd6de',1);
        metal(g,27,-9,9,5,true);
      });
      if(u<.94){
        g.globalAlpha*=1-step(u,.44,.94);
        lock(g,0,0,17*(1-u),bolt*PI*.75,bolt===1);
      }
    });
    if(!reduced)for(const d of [-1,1])half(g,d,()=>{
      const flow=step(t,10.44,11.34);
      if(flow>0 && flow<1){
        const x=mix(WING,42,flow),y=mix(AXLE,-58,flow);
        light(g,x,y,41,'#ffbe57',sin(PI*flow)*.75,.62);
      }
    });
  }
  function assembly(g,t,img,frame,frames,jet,w,reduced,starts){
    const rig=mechanism(t,starts);
    scope(g,()=>{
      g.scale(w/1050,w/1050);
      chassis(g,frame,frames,jet,rig,t,w,reduced);
      wings(g,frame,t,rig,reduced,jet,1050/w);
      plating(g,img,rig,t);
      if(t>=10.05)iris(g,t,rig,reduced);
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
    g.textAlign='left';g.fillText(b?.link?'TRIDENT':'TRIDENT  /  HULL',0,0);
    for(let i=0;i<3;i++){
      g.fillStyle=b?.parts[i]?.dead?'#583b40':'#47ddd5';g.fillRect(w-38+i*14,1,10,5);
    }
    g.fillStyle='#502b3a';g.fillRect(0,11,w,5);
    if(b?.link)status(g,b,w);
    const core=b?.parts[3],life=core?clamp(core.hp/core.max):1;
    g.fillStyle=life<.33?'#ff694d':'#ffe09b';g.fillRect(0,11,w*life,5);
    g.fillStyle='#160f25';
    for(let i=1;i<12;i++)g.fillRect(i*w/12,10,1,7);
    g.restore();
  }
  const combat=window.IronGame.TridentCombat;
  // The donor named on the meter is also the material cue on the hull.
  // The red threat palette stays independent from the systems lighting.
  function status(g,b,w){
    const a=b.link;
    if(!a)return;
    const t=combat.age(b),vent=b.elapsed<b.ventUntil;
    const color=vent?'#80ffdd':accents[a.id]||'#ffb153';
    const title=a.id<3?D.attackName(b.def,a.move).toUpperCase():
      vent?'CORE OPEN  /  ×1.5':t>=combat.times.fire?'CORE DISCHARGE':a.focus?'FOCUS LOCK':'CROWN BREAKER';
    g.fillStyle=color;g.font='bold 11px monospace';g.textAlign='center';
    g.fillText(title,w*.52,-1,w*.59);
    const progress=vent?(b.ventUntil-b.elapsed)/(combat.times.end-combat.times.vent):t/a.span;
    g.fillRect(0,18,w*clamp(progress),1.6);
  }
  function cloak(b){
    if(b.link?.id!==2)return 1;
    const t=combat.age(b);
    return 1-.7*step(t,0,.23)*(1-step(t,.48,.76));
  }
  function detail(g,b,t,reduced){
    const a=b.link,u=a?combat.age(b):0;
    const core=b.parts[3],hot=a?.id===3,vent=b.elapsed<b.ventUntil;
    const mode=a?.id,accent=vent?'#72ffe3':accents[mode]||'#ff823d';
    const glow=a?step(u,0,.22)*(1-step(u,a.span-.42,a.span)):0;
    const power=hot?step(u,combat.times.lock,combat.times.fire)*(1-step(u,4.85,5.12)):0;
    scope(g,()=>{
      g.translate(b.x,b.y);g.rotate(b.bank);
      if(!b.parts[2].dead){
        exhaust(g,0,-b.height*.456,b.width,.94,t);
        if(mode===0 || hot)for(const d of [-1,1])scope(g,()=>{
          g.translate(b.width*.061*d,-b.height*.447);
          g.rotate(mode===0?-.83*b.bank:0);
          light(g,0,-13,17,accent,glow,2.7);
          const len=glow*(62+5*sin(t*44+d));
          outline(g,[[-7,0],[7,0],[4,-len*.4],[0,-len],[-4,-len*.4]]);
          g.fillStyle='#ffecbdac';g.fill();
        });
      }
      if(mode===2 && !reduced && cloak(b)<1){
        const image=sheet(Stages.hull('trident'));
        if(image)for(let j=0;j<13;j++)scope(g,()=>{
          const v=(j*.173+u*1.6)%1;
          g.globalAlpha*=.43*(1-cloak(b));
          g.drawImage(image,0,v*(image.height-10),image.width,10,
            -.5*b.width+sin(j*3+t*28)*13,(v-.5)*b.height,b.width,3);
        });
      }
    });
    if(core.dead)return;
    for(const p of b.parts.slice(0,2)){
      if(p.dead || !a)continue;
      const d=p.index===0?-1:1;
      const open=hot?glow:mode===1?step(p.doorUntil-b.elapsed,0,.2):glow;
      if(!open)continue;
      if(hot){
        // Busbars run from the hinge locks into the same lens as in the cut.
        const mid={x:p.x+(core.x-p.x)*.44,y:p.y-2};
        for(const [from,to] of [[p,mid],[mid,core]]){
          strip(g,from.x,from.y,to.x,to.y,'#211e34',5);
          strip(g,from.x,from.y,to.x,to.y,accent,2);
          const v=(u*2.6)%1;
          if(!reduced)light(g,mix(from.x,to.x,v),mix(from.y,to.y,v),8,accent,glow);
        }
      }
      scope(g,()=>{
        g.translate(p.x,p.y);
        g.rotate(b.bank);
        if(hot){
          lock(g,0,0,13+3*power,d*PI*glow+u*.68,true);
        }else if(mode===2){
          if(p.fix)g.rotate(Math.atan2(p.fix.y-p.y,p.fix.x-p.x)-PI/2-b.bank);
          g.rotate(PI/2);
          const kick=1-step(b.elapsed-(p.released??-1),0,.07);
          metal(g,-15,-4,17-kick*3,8);metal(g,-10,-5,4,10,true);
        }else{
          g.scale(open,1);
          g.fillStyle='#0b101b';g.fillRect(-8,-16,16,20);
          for(const sign of [-1,1]){
            strip(g,sign*8,-16,sign*8,4,'#b8becf',2);
            strip(g,sign*3,-13,sign*3,1,accent,2.5);
          }
        }
        light(g,0,0,hot?25:16,accent,open*.8);
      });
    }
    const r=15+glow*6+power*13;
    light(g,core.x,core.y,r,hot?accent:'#55ffed',.77);
    if(hot){
      scope(g,()=>{
        g.translate(core.x,core.y);g.rotate(u*1.9);
        for(let i=0;i<3;i++){
          g.rotate(TAU/3);
          g.beginPath();g.arc(0,0,r*.84,0,1.55);
          g.lineWidth=2;g.strokeStyle=vent?'#99ffef':'#ffe5a1';g.stroke();
          if(vent)strip(g,r*.46,0,r*1.45,0,'#bafff6',2);
        }
      });
      if(vent && !reduced)for(let j=0;j<12;j++){
        const v=(u*1.7+j*.37)%1,d=j%2?-1:1;
        light(g,core.x+d*(15+v*34),core.y-55*v,6+13*v,'#a4edff',.43*(1-v)*glow,1.8);
      }
    }
  }
  // Draw the true beam radius and the shrinking warning rails in local
  // coordinates. Only the white-hot interior has an active collision line.
  function beam(g,h,t,reduced){
    const dx=h.x1-h.x0,dy=h.y1-h.y0,len=Math.hypot(dx,dy);
    const r=h.radius,main=h.prism==='lance';
    const charge=clamp(1-h.warn/h.maxWarn);
    scope(g,()=>{
      g.translate(h.x0,h.y0);g.rotate(Math.atan2(dy,dx));
      if(main){
        // Match the rounded start of the collision capsule at the focus.
        g.beginPath();g.arc(0,0,r,PI/2,PI*1.5);g.closePath();
        g.fillStyle=h.fired?'#ff4561':'#ff164728';g.fill();
        g.strokeStyle='#ff4867';g.lineWidth=1.6;g.stroke();
      }
      if(!h.fired){
        g.fillStyle='rgba(255,31,79,'+(.045+.12*charge)+')';g.fillRect(0,-r,len,r*2);
        for(const d of [-1,1]){
          strip(g,0,r*d,len,r*d,'#450822',3.6);
          strip(g,0,r*d,len,r*d,charge>.8?'#ffebcb':'#ff466e',1.7);
          if(main)for(let x=26;x<len;x+=39){
            const y=d*(r+12*(1-charge));
            strip(g,x,y,x+6,r*d,'#ffd9c5',1.5);
          }
        }
        g.setLineDash([5,10]);g.lineDashOffset=reduced?0:-t*54;
        strip(g,0,0,len,0,'#ffbccd',1.6);
        g.setLineDash([]);
        light(g,0,0,14+18*charge,'#ff295b',charge);
        return;
      }
      const gradient=g.createLinearGradient(0,-r,0,r);
      for(const [at,c] of [[0,'#ad003e'],[.06,'#ff2564'],[.28,'#ff977e'],[.44,'#fffddb'],[.56,'#ffffff'],[.72,'#ff977e'],[.94,'#ff2564'],[1,'#ad003e']])gradient.addColorStop(at,c);
      g.fillStyle=gradient;g.fillRect(0,-r,len,2*r);
      for(const d of [-1,1]){
        strip(g,0,r*d,len,r*d,'#ff4c8a',2);
        if(!reduced){
          g.beginPath();
          for(let j=0;j<=32;j++){
            const x=len*j/32,y=d*r*(.58+.14*sin(26*t+j*.9)+.083*cos(31*t+7*j));
            if(j)g.lineTo(x,y);else g.moveTo(x,y);
          }
          g.strokeStyle='#fff7c8ce';g.lineWidth=main?2.3:1.15;g.stroke();
        }
      }
      light(g,0,0,r*1.5+10,'#ff385c',.94);
    });
  }
  function danger(g,s){
    const b=s.boss,a=b.link;
    if(!a || b.dead)return;
    const t=combat.age(b);
    if(a.id===3){
      for(const h of s.hazards)if(h.prism){
        beam(g,h,t,s.reduced);
        if(h.prism==='fork' && h.mount.index<2 && t<combat.times.close-.28){
          // Chevron tips point in the direction of the coming sweep.
          const d=h.mount.index?1:-1;
          for(const u of [.55,.81]){
            const x=mix(h.x0,h.x1,u)-d*23,y=mix(h.y0,h.y1,u);
            for(const sign of [-1,1])strip(g,x,y,x+d*7,y+sign*6,'#ffda94',2.2);
          }
        }
      }
      if(a.focus && t<combat.times.vent){
        const {x,y}=a.focus;
        const q=step(t,combat.times.lock,combat.times.fire);
        scope(g,()=>{
          g.translate(x,y);g.rotate(s.reduced?0:t*2);
          for(let i=0;i<3;i++){
            g.rotate(TAU/3);
            g.beginPath();g.arc(0,0,12+26*(1-q),0,1.64);
            g.strokeStyle='#ffdc8c';g.lineWidth=2.5;g.stroke();
          }
          light(g,0,0,16+30*q,'#ff602a',.93);
          if(t>=combat.times.fire){
            light(g,0,0,33,'#fff4bb',1);
            if(!s.reduced)for(let i=0;i<18;i++){
              const k=(t*1.8+i*.37)%1,r=21+k*53;
              g.rotate(2.4);strip(g,r,0,r+9*(1-k),0,'#ffddaead',1.6);
            }
          }
        });
      }
      return;
    }
    if(a.id===1)return; // The actual missile trajectories carry their own cues.
    for(const p of b.parts){
      if(p.dead || !p.fix || (a.id===2 && b.elapsed>p.aimEnd) || (a.id===0 && t>1.45))continue;
      const {x,y}=p.fix;
      scope(g,()=>{
        g.globalAlpha*=a.id===2?.9:.54;
        g.setLineDash([6,7]);g.lineDashOffset=s.reduced?0:-t*40;
        if(a.id===2 && p.traverse){
          const angle=Math.atan2(y-p.y,x-p.x),length=Math.hypot(y-p.y,x-p.x);
          for(const d of [-1,1]){
            const aim=angle+d*p.traverse;
            strip(g,p.x,p.y,p.x+cos(aim)*length,p.y+sin(aim)*length,'#ff8f85',1.3);
          }
        }else strip(g,p.x,p.y,x,y,'#ff678b',1.45);
        g.setLineDash([]);
        const r=9+10*(1-step(t,.24,.74));
        for(const d of [-1,1]){
          strip(g,x+d*r,y-4,x+d*r,y+4,'#ffbc92',2);
          strip(g,x-4,y+d*r,x+4,y+d*r,'#ffbc92',2);
        }
      });
    }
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
      const blink=T.hitAlpha(s,p);
      if(blink){
        g.save();g.translate(a.x,a.y);g.rotate(a.r);
        Stages.hitTint(g,img,blink,-a.w/2,-p.height/2,a.w,p.height);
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
  // Sample earlier engine positions in the moving air mass. This keeps
  // the vapor attached as the three fighters bank out of combat.
  function trails(g,t,k,from,img){
    if(t<=0 || t>=2.58)return;
    const q=step(t,0,.28)*(1-step(t,1.34,2.58));
    for(const d of [-1,1]){
      let prev;
      for(let i=0;i<=15;i++){
        const age=i*.058,p=rendezvous(Math.max(0,t-age),k,from);
        const x=p.w*d*(k===2?.064:.078),y=-p.w*.43*img.height/img.width;
        const px=p.x+x*cos(p.r)-y*sin(p.r),py=p.y+y*cos(p.r)+x*sin(p.r)-age*203;
        if(prev)scope(g,()=>{
          g.globalAlpha*=q*.32*(1-i/16)**1.3;
          g.lineCap='round';
          strip(g,prev.x,prev.y,px,py,'#bdd6e8',3+i*.72);
          strip(g,prev.x,prev.y,px,py,'#ffe9ca',1+i*.22);
        });
        prev={x:px,y:py};
      }
    }
  }
  function ignite(g,t,w,reduced){
    const rig=mechanism(t),spark=contacts.ignition;
    const wave=step(t,spark,spark+1.12);
    const charge=rig.iris*(1-wave);
    const scale=w/1050;
    scope(g,()=>{
      g.scale(scale,scale);
      iris(g,t,rig,reduced);
      // The two generators energise in succession before the throttle opens.
      for(const d of [-1,1])half(g,d,()=>{
        const u=step(t,d<0?11.83:11.99,12.65);
        const thrust=rig.burn*(1-step(t,13.16,14.89));
        light(g,67,-335,43,'#ffc06a',.9*u);
        if(reduced || thrust<=0)return;
        const len=(285+14*sin(48*t))*thrust;
        const glow=g.createLinearGradient(0,-340,0,-340-len);
        glow.addColorStop(0,'#fffcea');glow.addColorStop(.25,'#b9fbff');glow.addColorStop(1,'#48b9ff00');
        outline(g,[[40,-343],[94,-343],[83,-343-len*.35],[67,-343-len],[51,-343-len*.35]]);
        g.fillStyle=glow;g.fill();
        light(g,67,-393,79,'#37efff',thrust*.74,2.38);
      });
      light(g,0,-58,49+124*charge,'#31f7ec',charge*.85);
      light(g,0,-58,44+9*sin(t*4),'#55ffed',wave*.77);
      if(reduced || !charge)return;
      light(g,0,-58,445,'#a7fffa',charge*rig.burn,.022);
      if(wave>0){
        // Broken vapor arcs are convected aft by the accelerating airframe.
        g.translate(0,-58-305*wave);g.scale(1,.61);
        const r=47+wave*987;
        g.globalAlpha*=(1-wave)*.75;
        const fog=g.createRadialGradient(0,0,r*.69,0,0,r*1.12);
        for(const [a,c] of [[0,'#7ccaed00'],[.62,'#b5dcf551'],[.73,'#eefcffc5'],[1,'#bfd7ff00']])fog.addColorStop(a,c);
        g.fillStyle=fog;g.fillRect(-r*1.12,-r*1.12,2.24*r,2.24*r);
        for(let i=0;i<34;i++){
          const a=i*2.4;
          g.beginPath();g.arc(0,0,r*(.94+.06*sin(i*7)),a,a+.12+.1*cos(i));
          g.strokeStyle='#e4f9ff93';g.lineWidth=1+i%4;g.stroke();
        }
      }
    });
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
    const pin=step(t,9.18,9.88)*(1-step(t,10.28,11.25));
    const wide=step(t,8.27,8.88)*(1-step(t,9.3,9.57));
    const pan=s.reduced?0:1;
    view+=pan*(2.45*close+3.37*pin-.36*sin(PI*travel)-.034*wide);
    cy-=pan*(close*34+37*sin(PI*travel)+pin*4);
    cx+=pan*pin*mix(58,46,step(t,9.68,10.25));
    roll+=pan*(close*.145-pin*.16);
    {
      // Return to the last bolt before the recoil and wide reveal.
      const hold=step(t,10.48,11.51)*(1-step(t,12.13,12.97));
      view+=pan*hold*2.59;
      cy-=pan*hold*17;
    }
    if(!s.reduced){
      const tap=impulse(t,contacts.left)-impulse(t,contacts.right);
      cx+=tap*3.6;
      roll+=tap*.028;
      cy+=impulse(t,contacts.keel)*3.1+impulse(t,contacts.yoke)*2.6;
    }
    const elapsed=Math.max(0,t-contacts.bolt);
    const kick=!s.reduced?8*sin(elapsed*14)*Math.exp(-6.2*elapsed):0;
    const width=mix(312,w,zoomOut),base=mix(mid,top,zoomOut)+kick;
    g.save();g.translate(W/2+shudder*sin(t*147),base+shudder*cos(t*126));
    g.rotate(roll);g.scale(view,view);g.translate(-cx,-cy);
    if(t<11.79){
      if(t<5.04)for(let k=0;k<3;k++){
        if(!s.reduced)trails(g,t,k,donors?.[k],frames[k]);
        plane(g,jet[k],frames[k],t,k,1,starts);
      }
      assembly(g,t,img,frame||img,frames,jet,width,s.reduced,starts);
    } else {
      const height=width/1.4;
      shadow(img,12,37,width,height,.52*ease((t-11.79)/1.62));
      g.drawImage(img,-width/2,-height/2,width,height);
      exhaust(g,0,-height*.456,width,.94*step(t,12.17,12.74),s.time);
      ignite(g,t,width,s.reduced);
    }
    if(t>=contacts.bolt && t<contacts.bolt+.37)scope(g,()=>{
      g.scale(width/1050,width/1050);
      for(const d of [-1,1])burst(g,d*42,-58,t-contacts.bolt,s.reduced);
    });
    g.restore();
    if(donors && t<.58)label(g,W/2,H*.595,'LINK UP','#86ffea',1-ease(t/.58),'TRIPLE FUSION');
    const alpha=ease(t/.5)*ease((14.97-t)/1.11);
    g.fillStyle='#071021';g.fillRect(0,0,W,12*alpha);g.fillRect(0,H-12*alpha,W,12*alpha);
    for(const [u,n,sub,col] of titles)label(g,W/2,H*.76,n,col,u,sub);
    label(g,W/2,H*.765,'TRIDENT','#ffcc74',ease((t-13.09)/.41)*ease((15.37-t)/.68),'TRIPLE FUSION');
    if(t>13.38)hp(g,null,ease((t-13.38)/.58));
  }
  return {draw,hp,detail,cloak,danger,pose,sheet,mechanism,wingPose,contacts,formation,rendezvous};
})(window.IronGame);
