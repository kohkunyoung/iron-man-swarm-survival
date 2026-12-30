/* Three unmanned aircraft. Each hinge has a painted outside and a separate
   docking face. The shot clock is in simulation seconds, never wall time. */
'use strict';
window.IronGame.Trident=(function({Data:D,Stages,Operations:Ops}){
  const clamp=x=>Math.max(0,Math.min(1,x)), mix=(a,b,u)=>a+(b-a)*u;
  const ease=x=>{const u=clamp(x);return u*u*(3-2*u);};
  const PI=Math.PI,TAU=2*PI,{sin,cos}=Math;
  const jets=['felon','link_j20','usa_raptor'];
  const names=['SU-57','J-20','F-22'];
  const accents=['#ff9764','#5ef9e0','#92c8ff'];
  // Inboard-to-outboard cut lines in half-width per 1000 units.
  // Non-intersecting polygons share the entire seam, including the kink
  // at the front of the wing box. Wing roots fold about counteracting axes.
  const high=[[308,0],[277,135],[268,331],[210,600],[196,651],[170,825],[190,1000]];
  const low=[[178,0],[172,125],[112,262],[102,566],[172,656],[162,829],[163,1000]];
  // Source panels are disjoint within a donor. Target panels are disjoint
  // across all three donors. Turn the blades edge-on to show their reverse.
  const line=(x,y=0,z=1000)=>[[x,y],[x,z]];
  const halves=[
    [line(0),[[418,0],[387,170],[343,350],[267,650],[183,734],[170,1000]],line(1000)],
    [line(0),[[352,0],[331,303],[266,535],[239,624],[179,799],[175,1000]],line(1000)],
    [line(0),[[300,0],[349,225],[337,551],[303,670],[185,853],[128,1000]],line(1000)]
  ];
  const locks=[[6.96,7.46],[7.96,6.38],[8.32,8.73]];
  const cache=new WeakMap();
  // A single decoded copy per airframe serves the approach, all of
  // its moving panels and the shadow. Keep high detail for close-ups.
  const backings=new WeakMap();
  function sheet(img){
    if(!img)return null;
    if(!backings.has(img)){
      const tile=document.createElement('canvas');
      tile.width=Math.min(672,img.width);
      tile.height=Math.round(img.height*tile.width/img.width);
      const m=tile.getContext('2d');
      m.imageSmoothingQuality='high';
      m.drawImage(img,0,0,tile.width,tile.height);
      backings.set(img,tile);
    }
    return backings.get(img);
  }
  function cut(img,lo,hi,dir,top=0,bottom=1000){
    const edge=b=>b.map(([x,y])=>[img.width*(.5+dir*x/2000),img.height*y/1000]);
    const poly=edge(lo).concat(edge(hi).reverse());
    const x=Math.max(0,Math.floor(Math.min(...poly.map(p=>p[0])))-1);
    const y=Math.floor(top*img.height/1000);
    const w=Math.min(img.width-x,Math.ceil(Math.max(...poly.map(p=>p[0])))-x+1);
    const h=Math.min(img.height-y,Math.ceil((bottom-top)*img.height/1000)+1);
    const scale=Math.min(1,576/img.width);
    const tile=document.createElement('canvas');
    tile.width=Math.ceil(w*scale);tile.height=Math.ceil(h*scale);
    const m=tile.getContext('2d');m.scale(tile.width/w,tile.height/h);m.translate(-x,-y);m.beginPath();
    for(const p of poly)m.lineTo(...p);
    m.closePath();m.clip();m.drawImage(img,x,y,w,h,x,y,w,h);
    return {tile,x:(x+w/2)/img.width-.5,y:(y+h/2)/img.height-.5,w:w/img.width,h:h/img.height};
  }
  // Prepare one hinge at a time during formation. A direct seek still
  // renders a whole aircraft, and a decoded hull supersedes any preview.
  function parts(hull,frames,warming=false){
    const prev=cache.get(hull);
    const items=prev && prev.frames.every((f,i)=>f===frames[i])?prev.items:[];
    if(items.length===12) return items;
    const total=warming?items.length+1:12;
    for(let i=items.length;i<total;i++){
      const d=i<6?-1:1, k=Math.floor((i%6)/2), side=i%2;
      const a=halves[k],img=frames[k],out=side===1;
      const src=cut(img,a[side],a[side+1],d);
      let dest;
      if(k===0) dest=cut(hull,low,high,d,out?0:245,out?245:1000);
      if(k===1) dest=cut(hull,line(0),low,d,out?0:610,out?610:1000);
      if(k===2) dest=cut(hull,high,line(1000),d,out?0:645,out?645:1000);
      items.push({k,d,src,dest,out,lock:locks[k][side]+(d>0?.044:0)});
    }
    cache.set(hull,{items,frames});return items;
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
  function plane(g,a,img,t,k,alpha=1){
    g.save();g.globalAlpha*=alpha;g.translate(a.x,a.y);g.rotate(a.r);
    const h=a.w*img.height/img.width;
    g.save();g.globalAlpha*=1-ease((t-4.94)/.27);
    for(const d of [-1,1]){
      const x=a.w*d*[.094,.082,.061][k];
      const l=1.08+.05*sin(42*t+k);
      g.fillStyle=accents[k]+'4a';g.beginPath();g.moveTo(x-3,-h*.41);
      g.lineTo(x,-h*l);g.lineTo(x+3,-h*.41);g.fill();
      light(g,x,-h*.47,a.w*.041,accents[k],1,3.7);
    }
    g.restore();
    g.drawImage(img,-a.w/2,-h/2,a.w,h);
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
  function docking(g,t,img,frames,arr,w,reduced){
    for(const item of parts(img,frames)){
      const {src,dest,d,k,out,lock}=item,jet=arr[k];
      const from=5.21+k*.165+(out?.04:0),u=ease((t-from)/(lock-from));
      const z=ease((u-.09)/.64),bump=sin(PI*u),lead=sin(PI*clamp(u*1.26));
      const proj=jet.w,xx=src.x*proj,yy=src.y*proj*frames[k].height/frames[k].width;
      const sx=jet.x+cos(jet.r)*xx-sin(jet.r)*yy,sy=jet.y+sin(jet.r)*xx+cos(jet.r)*yy;
      const tx=dest.x*w,ty=dest.y*w/1.4;
      const y=mix(sy,ty,u)+lead*([out?-68:-9,out?2:88,out?-26:68][k]);
      const x=mix(sx,tx,u)+(out?49:15)*lead*d-(k-1)*14*bump;
      const r=(1-u)*jet.r+d*bump*(out?.97:-.41);
      const tilt=PI*z,c=cos(tilt);
      const target=c<0, face=target?dest:src;
      const sw=mix(src.w*proj,dest.w*w,z),sh=mix(src.h*proj*frames[k].height/frames[k].width,dest.h*w/1.4,z);
      const point=1.3+5*bump;
      if(u>0 && u<1){
        const bx=mix(jet.x,tx,u),by=mix(jet.y,ty,u);
        strip(g,bx,by,x,y,'#11162b',point);
        strip(g,bx,by,mix(bx,x,.78),mix(by,y,.78),'#acb9cb',point*.42);
        strip(g,bx,by,mix(bx,x,.46),mix(by,y,.46),'#e7a94c',point*.56);
      }
      g.save();g.translate(x,y);g.rotate(r);
      const edge=Math.abs(c);
      if(bump>.04){
        strip(g,0,-sh*.36,0,sh*.36,'#111726',4.5);
        strip(g,0,-sh*.36,0,sh*.36,'#c19559',2.4);
      }
      // A half-roll about the local long axis seats each docking surface.
      g.transform(edge,0,.104*sin(tilt)*d,1,0,0);
      // The hinge itself covers a side-on panel. Avoid sampling a
      // full texture across a fraction of a pixel while it turns over.
      if(edge*sw>1)g.drawImage(face.tile,-sw/2,-sh/2,sw,sh);
      g.restore();
      const age=t-lock;
      if(age>0 && age<.42){
        const ax=k===2?d*w*.147:d*w*.074,ay=ty*(out?.56:.82);
        light(g,ax,ay,23,'#ffad54',(1-age/.42)*.94,.57);
        if(!reduced) for(let j=0;j<8;j++){
          const a=j*2.402+k,l=age*(85+j*15);
          strip(g,ax+cos(a)*l,ay+sin(a)*l+32*age*age,ax+cos(a)*l*.7,ay+sin(a)*l*.7+32*age*age,'#ffda8ccc',1.25);
        }
      }
    }
  }
  function label(g,x,y,str,accent,u,sub){
    if(u<=0)return;
    g.save();g.globalAlpha*=u;g.translate(x,y);
    g.fillStyle='#050e1ee6';g.fillRect(-130,-9,260,51);
    strip(g,-130,-9,130,-9,accent,2);strip(g,-130,41,130,41,accent);
    g.textAlign='center';g.textBaseline='middle';
    g.font='900 22px "Arial",sans-serif';g.fillStyle='#fff6db';g.fillText(str,0,7);
    g.font='bold 11px monospace';g.fillStyle=accent;g.fillText(sub,0,28);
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
  function draw(g,s,player,shadow){
    const W=D.WIDTH,H=D.HEIGHT,t=s.clock,mid=H*.413;
    const frames=jets.map(k=>sheet(Stages.hull(k))),img=sheet(Stages.hull('trident'));
    const {width:w,top}=Ops.geometry(D.BOSSES.trident);
    const jet=frames.map((_,i)=>pose(Math.min(t,5.21),i));
    Stages.draw(g,s);
    player(s);
    if(!img || frames.some(f=>!f))return;
    if(t>.22 && t<5.21)parts(img,frames,true);
    const zoomOut=ease((t-9.74)/1.42);
    const shudder=s.reduced?0:Math.exp(-6*Math.abs(t-9.82))*6;
    g.save();
    g.globalAlpha*=(.33*ease(t/.7))*(1-zoomOut);
    g.fillStyle='#00112b';g.fillRect(0,0,W,H);g.restore();
    let view=mix(Math.min(W/420,H/636),1,zoomOut);
    let cx=0,cy=0,roll=0;
    const titles=[];
    for(let i=0;i<3;i++){
      const phase=t-(1.71+i*1.12), u=ease(phase/.39)*ease((1.32-phase)/.5);
      const factor=s.reduced?.29:1;
      view+=u*factor*1.38;cx+=jet[i].x*u*factor;cy+=(jet[i].y-6)*u*factor;
      roll+=u*[-.135,.11,.124][i]*factor;
      titles.push([u,names[i],['TWIN DRIVES','CANARD SPINE','WING ARMOR'][i],accents[i]]);
    }
    const grip=ease((t-5.7)/.9)*(1-ease((t-7.08)/1.12));
    view*=1+(s.reduced?.055:.24)*grip;
    const width=mix(312,w,zoomOut),base=mix(mid,top,zoomOut);
    g.save();g.translate(W/2+shudder*sin(t*147),base+shudder*cos(t*126));
    g.rotate(roll);g.scale(view,view);g.translate(-cx,-cy);
    if(t<5.21){
      for(let k=0;k<3;k++){
        if(!s.reduced)for(let j=3;j>0;j--)plane(g,pose(t-.026*j,k),frames[k],t,k,.069);
        plane(g,jet[k],frames[k],t,k);
        wave(g,jet[k].x,jet[k].y,82,(t-1.28-k*.155)/.98,.62);
      }
    } else if(t<8.79) {
      docking(g,t,img,frames,jet,width,s.reduced);
    } else {
      const height=width/1.4;
      shadow(img,12,37,width,height,.52*ease((t-8.79)/1.62));
      g.drawImage(img,-width/2,-height/2,width,height);
      exhaust(g,0,-height*.456,width,.94*ease((t-8.79)/.52),s.time);
      const a=ease((t-8.96)/.77),r=ease((t-9.74)/.97);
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
    const alpha=ease(t/.5)*ease((11.97-t)/1.11);
    g.fillStyle='#071021';g.fillRect(0,0,W,12*alpha);g.fillRect(0,H-12*alpha,W,12*alpha);
    for(const [u,n,sub,col] of titles)label(g,W/2,H*.76,n,col,u,sub);
    label(g,W/2,H*.765,'TRIDENT','#ffcc74',ease((t-10.09)/.41)*ease((12.37-t)/.68),'JOINT TEST FLIGHT   /   OVERRIDE');
    if(t>10.38)hp(g,null,ease((t-10.38)/.58));
  }
  return {draw,hp,detail,pose,sheet};
})(window.IronGame);
