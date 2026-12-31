'use strict';
// Playable geography between combat beats. The player, HUD, sky and ocean
// share the combat buffer. No full-screen curtain or intermediate menu.
window.IronGame.Horizon=(function({Data:D,Stages}) {
  const {PI,sin,cos,abs,min,max}=Math, TAU=PI*2;
  const sat=v=>max(0,min(v,1)), fade=v=>sat(v)*sat(v)*(3-2*sat(v));
  const bell=(t,a,b,c,d)=>fade((t-a)/(b-a))*fade((d-t)/(d-c));
  const mix=(a,b,t)=>a+(b-a)*t;
  function light(g,x,y,r,color,strength=1,ratio=1) {
    if (!(strength>0 && r>0)) return;
    g.save();g.translate(x,y);g.scale(1,ratio);g.globalAlpha*=sat(strength);
    const grad=g.createRadialGradient(0,0,0,0,0,r);
    grad.addColorStop(0,'#ffffea');grad.addColorStop(.15,color);
    grad.addColorStop(.46,color+'5c');grad.addColorStop(1,color+'00');
    g.globalCompositeOperation='lighter';g.fillStyle=grad;g.fillRect(-r,-r,r*2,r*2);g.restore();
  }
  function photo(g,key,alpha,offset=0,focus=.5,zoom=1) {
    const art=Stages.hull(key);
    if (!art || alpha<=0) return;
    const w=D.WIDTH,h=D.HEIGHT,scale=max(w/art.width,h/art.height)*zoom;
    const dw=art.width*scale,dh=art.height*scale;
    g.save();g.globalAlpha*=sat(alpha);
    g.drawImage(art,(w-dw)/2,(h-dh)*focus+offset,dw,dh);
    g.restore();
  }
  // Sample real pieces of the broken orbiter. The six polygons follow the
  // wing roots, black nose, two instruments and engine on its 760px sheet.
  const shards=[
    [92,175,92,[[44,168],[115,146],[126,158],[113,181],[120,196],[111,219],[48,183]]],
    [265,173,95,[[239,144],[314,163],[312,187],[254,216],[242,197],[248,184],[234,166]]],
    [180,320,85,[[143,304],[154,281],[179,290],[195,280],[214,303],[201,358],[158,358]]],
    [179,111,70,[[148,96],[171,80],[204,90],[208,124],[196,146],[159,141],[151,121]]],
    [184,224,77,[[153,194],[174,201],[206,188],[211,242],[182,258],[152,239]]],
    [179,43,77,[[157,6],[203,5],[196,37],[214,58],[203,77],[149,71],[164,37]]]
  ];
  function panel(g,tile,x,y,angle,size,hot) {
    const art=Stages.hull('usa_x37b');
    if (!art) return;
    const [cx,cy,d,poly]=shards[tile];
    g.save();g.translate(x,y);g.rotate(angle);g.scale(size/d,size/d);g.translate(-cx,-cy);
    g.beginPath();
    for(const [u,v] of poly) g.lineTo(u,v);
    g.closePath();g.clip();
    const k=art.width/360;
    g.drawImage(art,(cx-d/2)*k,(cy-d/2)*k,d*k,d*k,cx-d/2,cy-d/2,d,d);
    g.fillStyle='rgba(57,12,6,'+(.21+hot*.24)+')';g.fill();
    g.lineWidth=6;g.strokeStyle='#711902';g.stroke();
    g.lineWidth=3;g.strokeStyle=hot>.35?'#ffce62':'#f97937';g.stroke();
    g.restore();
  }
  // Both sides of the camera handoff use the same positions and spin.
  function breakup(g,s,b,age) {
    const t=age-1.01;
    if (!b || t<0 || t>1.72) return;
    const w=b.width,roll=s.reduced?0:.66*(b.roll||1);
    const x=b.x+roll*w*.19,y=b.y+62;
    g.save();g.globalAlpha*=bell(t,0,.22,.91,1.72);
    for(let i=0;i<12;i++) {
      const a=i*2.4+b.bank+roll,drift=w*(.22+.31*(i%4))*(1-Math.exp(-t*2.1));
      const xx=x+cos(a)*drift,yy=y+sin(a)*drift*.71+t*t*D.HEIGHT*.29;
      const r=(12+i%5*4)*(1-.42*sat(t));
      if (!s.reduced) light(g,xx,yy-r,r*1.5,'#ff6518',.72,1+t);
      panel(g,i%6,xx,yy,a+t*(s.reduced?.3:3.42),r,.51);
    }
    g.restore();
  }
  return {breakup,photo,light};
})(window.IronGame);
