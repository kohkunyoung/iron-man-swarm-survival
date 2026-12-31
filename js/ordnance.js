'use strict';
// Cell positions follow tools/ordnance.svg. Pre-filter the four-times artwork
// once, including a separate tiny tracer. Nothing here advances the simulation.
window.IronGame.Ordnance=(function({Stages}){
  const models={
    hellfire:[0,48], hydra:[1,33], intercept:[2,42], cruise:[3,49], torpedo:[4,55],
    dart:[5,36], shell:[6,34], glide:[7,43], mine:[8,36], sonic:[9,37]
  };
  const shells={triple:'dart',flak:'shell',shock:'shell',wake:'torpedo',deck:'cruise',
    rocket:'hydra',storm:'sonic',meteor:'sonic'};
  const stamp=Object.create(null);
  let atlas;
  function cell(n,w,h,sy=0,sh=96){
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const ctx=c.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(atlas,n%5*256,Math.floor(n/5)*384+sy*4,256,sh*4,0,0,w,h);
    return c;
  }
  function prepare(){
    if(atlas)return true;
    atlas=Stages.hull('ordnance');
    if(!atlas)return false;
    for(const [name,[n,length]] of Object.entries(models)){
      stamp[name]=cell(n,Math.round(length*4/3),length*2);
    }
    stamp.shot=cell(10,25,25,16,64);
    stamp.tail=cell(14,8,32);
    stamp.fire=[11,12,13].map(n=>cell(n,24,54));
    return true;
  }
  // Only the centre is live. Keep it fixed even when fins roll or the motor flickers.
  function marker(g,x,y,r){
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);
    g.strokeStyle='#21071e';g.lineWidth=3;g.stroke();
    g.strokeStyle='#ff1744';g.lineWidth=1.8;g.stroke();
    g.fillStyle='#ff0036';g.fill();
    g.beginPath();g.arc(x,y,r*.63,0,Math.PI*2);g.fillStyle='#fff9eb';g.fill();
  }
  function weapon(g,kind,size,t,reduced){
    const key=shells[kind]||kind;
    const name=Object.hasOwn(models,key)?key:'intercept';
    const length=models[name][1]*size;
    if(!prepare())return;
    g.save();
    g.imageSmoothingEnabled=true;
    if(['hellfire','hydra','intercept','cruise'].includes(name)){
      const n=reduced?0:Math.floor(t*23)%3;
      const h=length*(reduced?.18:.43+.07*Math.sin(73*t));
      const w=length*.30;
      g.drawImage(stamp.fire[n],-w/2,-length*.42-h,w,h*1.07);
    }
    g.drawImage(stamp[name],-length/3,-length/2,length*2/3,length);
    g.restore();
  }
  function rocket(g,b,t,reduced){
    g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(-b.vx,b.vy));
    weapon(g,b.skin, b.skin==='hydra'?1:.82,t,reduced);
    g.restore();
  }
  function tracer(g,b){
    const speed=Math.hypot(b.vx,b.vy);
    if(speed<20||!prepare())return;
    if(b.kind==='m230'){
      // Tracer streaks are decorative. The red pellet remains the hit marker.
      const len=Math.min(b.tracer?28:13,speed*.071);
      g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(-b.vx,b.vy));
      g.drawImage(stamp.tail,-3,-len-3,6,len);
      if(b.tracer){
        g.fillStyle='#ffb254';g.fillRect(-1,-len+2,2,len-5);
        g.fillStyle='#fff1b6';g.fillRect(-.6,-len*.62,1.2,len*.62-3);
      }
      g.restore();
      return;
    }
    const len=Math.min(29,speed*.073);
    g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(-b.vx,b.vy));
    g.drawImage(stamp.tail,-4,-len-3,8,len);g.restore();
  }
  function pellet(g,b){
    if(!prepare())return marker(g,b.x,b.y,b.r);
    if(b.kind==='m230'){
      g.save();g.translate(b.x,b.y);g.rotate(Math.atan2(-b.vx,b.vy));
      // Compress the painted halo across the bore. Keep the lethal centre at (0,0).
      g.drawImage(stamp.shot,-8,-12,16,22);
      g.beginPath();g.ellipse(0,-1,4.9,7,0,0,Math.PI*2);
      g.strokeStyle='#390d1d';g.lineWidth=2;g.stroke();
      g.fillStyle='#ff103f';g.fill();
      g.beginPath();g.ellipse(0,0,2.45,4.2,0,0,Math.PI*2);
      g.fillStyle='#fffce9';g.fill();
      g.restore();
      return;
    }
    g.drawImage(stamp.shot,Math.round(b.x)-12,Math.round(b.y)-12);
  }
  // Draw the actual airframe over friendly flashes. Bomb casings already have
  // a dedicated falling animation. Their live badge must also survive the flash.
  function live(g,h,reduced){
    if(h.bayBomb)return;
    g.save();g.translate(h.x,h.y);
    g.rotate(Math.atan2(h.lastX-h.x,h.y-h.lastY));
    weapon(g,h.direct?'dart':h.kind,1,h.travel*h.flight,reduced);
    g.restore();
  }
  return {weapon,live,rocket,tracer,pellet,marker};
})(window.IronGame);
