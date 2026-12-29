'use strict';
// US intermissions. Pose and particles are functions of elapsed time, so a
// paused frame is stable and drawing never changes combat state or its RNG.
window.IronGame.USScenes=(function({Data:D,Stages}) {
  const sat=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>sat(x)**2*(3-2*sat(x));
  const seed=i=>Math.abs(Math.sin(i*143.67+7.72)*1372.4)%1;
  const tau=2*Math.PI;

  function fade(g,a) {
    g.fillStyle='rgba(0,2,8,'+smooth(a)+')';
    g.fillRect(0,0,D.WIDTH,D.HEIGHT);
  }
  function title(g,s) {
    const t=s.clock, inTime=s.encounter ? .12 : 0;
    const rise=smooth((t-inTime)/.26), fall=smooth((t-1)/.44);
    const size=Math.min(80,D.WIDTH*.135);
    g.save();
    g.translate(D.WIDTH/2,D.HEIGHT/2);
    g.globalAlpha=rise*(1-fall);
    const zoom=s.reduced ? 1 : .8+.2*rise+.04*fall;
    g.scale(zoom,zoom);
    g.textAlign='center'; g.textBaseline='middle';
    const glow=g.createLinearGradient(-260,0,260,0);
    for (const [stop,c] of [[0,'#02112800'],[.3,'#041427ce'],[.7,'#041427ce'],[1,'#02112800']]) glow.addColorStop(stop,c);
    g.fillStyle=glow; g.fillRect(-260,-size,520,size*2);
    g.fillStyle='#ffc451';
    for (const side of [-1,1]) {
      for (let j=0;j<4;j++) g.fillRect(side*(90+10*j),-size*.86,side*6,5);
    }
    g.font='bold 14px monospace';
    g.fillText('US   /   0'+(s.encounter+1)+' OF 04',0,-size*.8);
    g.font='1000 '+size+'px system-ui, sans-serif';
    const metal=g.createLinearGradient(0,-size*.4,0,size*.44);
    for (const [stop,c] of [[0,'#ffffff'],[.47,'#d3f3ff'],[.51,'#87afcf'],[1,'#ffffff']]) metal.addColorStop(stop,c);
    g.lineWidth=6; g.strokeStyle='#061626'; g.strokeText(s.sector.title,0,2);
    g.fillStyle=metal; g.fillText(s.sector.title,0,0);
    g.fillStyle='#8befff'; g.font='bold 15px monospace';
    g.fillText(s.sector.name.toUpperCase(),0,size*.73);
    g.restore();
  }
  function depart(g,s,pilot) {
    const t=s.clock, u=sat(t/.74), x=s.player.x;
    const y=s.player.y-(s.player.y+150)*u*u*u;
    const streak=32+u*u*300;
    const plume=g.createLinearGradient(0,y,0,y+streak);
    plume.addColorStop(0,'white'); plume.addColorStop(.23,s.suit.color); plume.addColorStop(1,'transparent');
    g.fillStyle=plume;
    for (const dir of [-1,1]) g.fillRect(x+dir*6-3,y+12,6,streak);
    if (!s.reduced) {
      for (let i=0;i<18;i++) {
        g.globalAlpha=.4*u;
        g.fillRect(x+(seed(i)-.5)*98,y+seed(i+81)*streak,2,streak*.39);
      }
      for (let i=4;i>0;i--) {
        g.globalAlpha=.33/i;
        pilot(s,x,y+i*streak*.16,66,false);
      }
      g.globalAlpha=1;
    }
    pilot(s,x,y,66,false);
    fade(g,(t-.76)/.42);
  }

  const hits=[.105,.34,.58,.78,1.03,1.23,1.54];
  const pulse=t=>Math.max(0,...hits.map(at=>t<at?0:Math.exp(-(t-at)*12)*(at===1.54?1:.46)));
  function shake(g,s) {
    if (s.reduced) return;
    const t=s.wreck.age, force=10*pulse(t);
    g.translate(Math.sin(t*104)*force,Math.cos(t*77)*force*.6);
    g.translate(D.WIDTH/2,D.HEIGHT/2);
    g.scale(1+force*2/D.WIDTH,1+force*2/D.HEIGHT);
    g.translate(-D.WIDTH/2,-D.HEIGHT/2);
  }
  function circle(g,x,y,r,c,stroke=0) {
    g.beginPath();g.arc(x,y,r,0,tau);
    if (stroke) { g.strokeStyle=c;g.lineWidth=stroke;g.stroke(); }
    else { g.fillStyle=c;g.fill(); }
  }
  // A small indexed-color fireball atlas. Each expanding frame has a noisy
  // edge and a cooling interior. Build once, then scale with nearest neighbors.
  const frames=[];
  function fireball(frame) {
    if (frames[frame]) return frames[frame];
    const tile=document.createElement('canvas');
    tile.width=tile.height=72;
    const ctx=tile.getContext('2d'), age=frame/20;
    const shades=['#261723','#542833','#832319','#c7360c','#ff6113','#ffa719','#ffdf48','#fff9ae','#fffff2'];
    for (let j=0;j<72;j++) for (let i=0;i<72;i++) {
      const x=i-36,y=j-36+age*7,a=Math.atan2(y,x);
      const r=Math.hypot(x,y);
      const turbulence=Math.sin(9*a+age*6)+.6*Math.sin(a*19+age*3)+.36*Math.sin(a*37);
      const cell=Math.sin(x*.58+age*7)*Math.cos(y*.42+age*8)+.42*Math.sin(y+x*.55);
      const edge=8+16*Math.sin(Math.min(1,age*1.6)*1.57)+turbulence*3+cell*3+seed(i+j*72)*2;
      const heat=(edge-r)*.51+cell*1.7+4-age*9;
      if (r<edge && heat>=0) {
        ctx.fillStyle=shades[Math.min(8,Math.floor(heat))];
        ctx.fillRect(i,j,1,1);
      }
    }
    frames[frame]=tile;
    return tile;
  }
  function blast(g,t,r,water,reduced) {
    if (t<0 || t>=.72) return;
    const v=t/.72, spread=1-(1-v)**3;
    g.save();
    g.globalAlpha=(1-v)**2;
    circle(g,0,0,r*(.25+spread*1.66),water?'#c1fbff':'#fff7cf',r*.04*(1-v)+1);
    if (!reduced) circle(g,0,0,r*(.12+spread*1.6),'#ff9628',1.5);
    for (let i=0;i<10;i++) {
      const a=i*2.4, d=r*(.2+seed(i)*.72);
      const x=Math.cos(a)*d, y=Math.sin(a)*d;
      g.globalAlpha=.8*Math.sin(v*Math.PI);
      circle(g,x*spread,y*spread*.67-r*v*.61,r*(.09+v*.29),i%2?'#211e31':'#4f3542');
    }
    g.globalAlpha=sat((1-v)*3);
    g.drawImage(fireball(Math.floor(v*20)),-r,-r,r*2,r*2);
    for (let i=0;i<(reduced?9:48);i++) {
      const a=i*2.4, d=r*(.8+seed(i)*1.44);
      const spray=water && i%2;
      const x=Math.cos(a)*d*spread;
      const y=(spray?-Math.abs(Math.sin(a))*d:Math.sin(a)*d)*spread+r*v*v;
      g.globalAlpha=sat((1-v)*1.6);
      g.save();g.translate(x,y);
      g.rotate(Math.atan2(y,x));
      if (i%4 || spray) {
        g.fillStyle=spray?'#54caff':'#ff730a';
        g.fillRect(-r*.32*(1-v),-1,r*.32*(1-v),3);
        g.fillStyle=spray?'#dcffff':'#fffccb';
        g.fillRect(-6,-1,7,2);
      } else {
        g.rotate(v*10);
        g.fillStyle='#251323';g.fillRect(-3,-3,8,5);
        g.fillStyle='#ffbf48';g.fillRect(-3,-3,8,2);
      }
      g.restore();
    }
    if (!reduced) {
      g.globalAlpha=sat(1-v*4);
      g.fillStyle='#fff8ae';g.fillRect(-r*1.8,-2,r*3.6,4);
    }
    g.restore();
  }
  function explode(g,s) {
    const {boss:b,age:t}=s.wreck;
    const ship=Stages.hull(b.def.id);
    const w=b.width||300,h=b.height||130;
    const water=b.def.id==='usa_ford';
    g.save();
    g.translate(b.x,b.y);
    if (ship && t<1.77) {
      g.save();
      g.globalAlpha=1-smooth((t-1.45)/.32);
      const drift=Math.max(0,t-.12);
      if (water) { g.translate(0,14*drift); g.scale(1,1-.24*drift); }
      else if (s.encounter>=2) { g.rotate(.09*drift); g.translate(-drift*9,12*drift); }
      g.drawImage(ship,-w/2,-h/2,w,h);
      g.restore();
    }
    const anchors=[b.parts[3],b.parts[0],b.parts[2].ports[1],b.parts[1],b.parts[2],b.parts[3],b.parts[3]];
    hits.forEach((at,i)=>{
      const o=anchors[i];
      g.save();g.translate(o.x-b.x,o.y-b.y);
      blast(g,t-at,i===6?(s.encounter===3?158:122):43+i*4,water,s.reduced);
      g.restore();
    });
    g.restore();
    if (!s.reduced) {
      g.fillStyle='rgba(255,233,177,'+(.32*pulse(t))+')';
      g.fillRect(0,0,D.WIDTH,D.HEIGHT);
    }
  }
  return {title,explode,shake,depart,fade};
})(window.IronGame);
