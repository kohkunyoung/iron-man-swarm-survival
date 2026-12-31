'use strict';
// Playable geography between combat beats. The player, HUD, sky and ocean
// share the combat buffer. No full-screen curtain or intermediate menu.
window.IronGame.Horizon=(function({Data:D,Stages}) {
  const sat=v=>Math.max(0,Math.min(v,1));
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
    const w=D.WIDTH,h=D.HEIGHT,scale=Math.max(w/art.width,h/art.height)*zoom;
    const dw=art.width*scale,dh=art.height*scale;
    g.save();g.globalAlpha*=sat(alpha);
    g.drawImage(art,(w-dw)/2,(h-dh)*focus+offset,dw,dh);
    g.restore();
  }
  return {photo,light};
})(window.IronGame);
