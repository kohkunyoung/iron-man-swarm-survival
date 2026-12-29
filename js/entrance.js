'use strict';
/* F-47 진입 연출. 기준 높이 640, 전투와 같은 캔버스와 시뮬레이션 시계를 쓴다. */
window.IronGame.Entrance = (function ({Stages,Data:D}) {
let ctx, W, shadow;
const H=640;
const TAU = Math.PI * 2;
const clamp = value => Math.max(0, Math.min(1, value));
const mix = (a, b, value) => a + (b - a) * value;
const smooth = value => clamp(value) ** 2 * (3 - 2 * clamp(value));
const easeOut = value => 1 - (1 - clamp(value)) ** 3;
const hash = n => ((Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;
const pos = n => Math.round(n);
const colors = ['#5175d4', '#97d2ff', '#fff0d4', '#fbb280', '#846aef'];

function rect(x, y, width, height, fill) {
  if (width <= 0 || height <= 0) return;
  ctx.fillStyle = fill;
  ctx.fillRect(pos(x), pos(y), Math.max(1, pos(width)), Math.max(1, pos(height)));
}

function streak(x, y, dx, dy, thickness, fill) {
  ctx.beginPath();
  ctx.moveTo(pos(x), pos(y));
  ctx.lineTo(pos(x + dx), pos(y + dy));
  ctx.strokeStyle = fill;
  ctx.lineWidth = thickness;
  ctx.stroke();
}

function cross(x, y, radius, fill) {
  rect(x - radius, y, radius * 2 + 1, 1, fill);
  rect(x, y - radius, 1, radius * 2 + 1, fill);
  rect(x - 1, y - 1, 3, 3, '#fff9e4');
}

function matte(ship) {
  const image = document.createElement('canvas');
  image.width = ship.width;
  image.height = ship.height;
  const layer = image.getContext('2d');
  layer.drawImage(ship, 0, 0);
  layer.globalCompositeOperation = 'source-in';
  layer.fillStyle = '#08051f';
  layer.fillRect(0, 0, image.width, image.height);
  return image;
}

function center(image, x, y, width, angle = 0) {
  const height = image.height * width / image.width;
  ctx.save();
  ctx.translate(pos(x), pos(y));
  ctx.rotate(angle);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, pos(-width / 2), pos(-height / 2), pos(width), pos(height));
  ctx.restore();
}

function pulse(now, at, rate) {
  return Math.exp(-Math.abs(now - at) * rate);
}

function wind(t, surge, start, end) {
  for (let i = 0; i < 64; ++i) {
    const speed = 88 + 100 * hash(i + 5);
    const x = ((hash(i + 34) * (W + 92) + t * 8 * Math.sin(i)) % (W + 92) + W + 92) % (W + 92) - 46;
    const y = ((hash(i + 4) * (H + 130) + speed * t) % (H + 130)) - 90;
    if (y < start || y > end) continue;
    const length = (5 + 11 * hash(i + 2)) * (1 + 2 * surge);
    ctx.globalAlpha = .10 + .16 * hash(i + 13) + .36 * surge;
    streak(x, y, Math.sin(i) * length * .10, length, i % 8 === 0 ? 2 : 1, colors[i % 5]);
  }
  ctx.globalAlpha = 1;
}

function drawSky(sky, t) {
  const zoom = 1 + .035 * smooth((t - 3.6) / 1.0);
  const height = Math.max(H + 72, (W+32)*sky.height/sky.width) * zoom;
  const width = height * sky.width / sky.height;
  const top = -54 + t * 5 - (height - H - 72) * .58;
  ctx.drawImage(sky, pos((W-width)/2), pos(top), pos(width), pos(height));
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#070b33aa');
  grad.addColorStop(.47, '#06082022');
  grad.addColorStop(.85, '#09071c00');
  grad.addColorStop(1, '#0a073ab8');
  rect(0, 0, W, H, grad);
}

function drawFlyby(shipShadow, t) {
  if (t < .52 || t > 2.19) return;
  const progress = clamp((t - .52) / 1.67);
  // The nose points along the pilot's course, from below the camera to the horizon.
  const span=mix(Math.max(620,W*1.46),W*.78,progress);
  const y=mix(H+span*.27,-span*.29,progress);
  ctx.save();
  ctx.globalAlpha=.88*Math.min(smooth(progress*8),smooth((1-progress)*8));
  center(shipShadow,W/2,y,span,Math.PI);
  ctx.restore();
}

function player(pilot, t, x, y) {
  const beat = Math.floor(t * 32) % 5;
  const thrustStart = y + 25;
  ctx.save();
  for (const offset of [-5, 5]) {
    rect(x + offset - 3, thrustStart, 6, 11 + beat * 2, '#ae491f');
    rect(x + offset - 2, thrustStart, 4, 10 + beat * 2, '#ffc52b');
    rect(x + offset - 1, thrustStart, 2, 6 + beat, '#ffffc6');
    rect(x + offset, thrustStart + 19 + beat * 2, 1, 3, '#dc6421');
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pilot, 0, 0, 264, 264, pos(x - 36), pos(y - 34), 72, 72);
  ctx.restore();
}

function arrivalPose(t) {
  const travel = easeOut((t - 3.68) / 1.06);
  return {
    x: W / 2,
    y: mix(-73, W>440?255:279, travel) + 23 * smooth((t - 4.44) / .30) * (1 - smooth((t - 4.74) / .39)) + Math.sin((t - 4.74) * 2.6) * 3 * travel,
    width: mix(66, Math.min(W * .92, 508), travel),
  };
}

function shock(t, pose) {
  const dt = t - 4.69;
  if (dt < 0 || dt > 1.23) return;
  for (let n = 0; n < 78; n++) {
    const phase = hash(n + 111) * TAU;
    const span = 66 + dt * (180 + 135 * hash(n + 610));
    const x = pose.x + Math.cos(phase) * span;
    const y = pose.y + Math.sin(phase) * span * .49 + dt * 68;
    ctx.globalAlpha = (1 - dt / 1.23) ** 1.8 * (.22 + .66 * hash(n + 313));
    const length = 2 + 22 * hash(n + 24);
    streak(x, y, Math.cos(phase) * length, Math.sin(phase) * length / 2, n % 7 === 0 ? 3 : 1, colors[n % 5]);
  }
  ctx.globalAlpha = 1;
}

function exhaust(t, pose) {
  const {x, y, width} = pose;
  const speed = Math.max(.14, 1 - (t - 4.01) / .97);
  ctx.save();
  ctx.translate(pos(x), pos(y));
  for (const side of [-1, 1]) {
    const ex = side * width * .095;
    const ey = -width * .19;
    for (let i = 0; i < 22; i++) {
      const age = (hash(i + 31) + t * 3.2) % 1;
      const spread = (hash(i * 2 + 72) - .5) * (6 + age * 15);
      const plume = width * speed * age * .48;
      ctx.globalAlpha = (1 - age) * .62;
      rect(ex + spread, ey - plume, (1 - age) * width / 28 + 1, 2 + speed * 12 * (1 - age), colors[i % 3]);
    }
    ctx.globalAlpha = .85;
    cross(ex, ey - 4, Math.max(2, pos(width / 34)), '#aadfff');
  }
  ctx.restore();
}

function bossShip(assets, t) {
  if (t < 3.66) return;
  const pose = arrivalPose(t);
  ctx.save();
  ctx.globalAlpha = .28;
  center(assets.shadow, pose.x + 12, pose.y + 62, pose.width * 1.05);
  ctx.restore();
  shock(t, pose);
  exhaust(t, pose);
  center(assets.boss, pose.x, pose.y, pose.width);
  const glint = pulse(t, 4.74, 8);
  if (glint > .15) {
    ctx.globalAlpha = glint;
    cross(pose.x + 5, pose.y + 2, 12 * glint, '#ffe681');
    ctx.globalAlpha = 1;
  }
}

function reaction(portrait, t, W) {
  const elapsed = t - 2.12;
  if (elapsed < 0 || elapsed > 1.55) return;
  const open = Math.min(easeOut(elapsed / .125), easeOut((1.55 - elapsed) / .16));
  const frame = elapsed < .31 ? 0 : elapsed < .70 ? 1 : 2;
  const sw = portrait.width / 3;
  const sh = portrait.height;
  const y = 104;
  const height = 404;
  const pictureWidth = W;
  ctx.save();
  rect(-D.WIDTH, 0, D.WIDTH * 3, H, '#0b0b24b0');
  ctx.beginPath();
  ctx.moveTo(W * (1 - open) - 30, y + 6);
  ctx.lineTo(W + 30, y - 14);
  ctx.lineTo(W + 30, y + height - 2);
  ctx.lineTo(W * (1 - open) - 63, y + height + 22);
  ctx.closePath();
  ctx.clip();
  rect(0, y - 15, W, height + 38, '#100929');
  const factor = Math.max(height / sh, pictureWidth / sw);
  const portraitHeight = sh * factor;
  ctx.drawImage(portrait, pos(frame * sw + 3), 0, pos(sw - 6), sh,
    0, pos(y - (portraitHeight - height) * .34), pos(sw * factor), pos(portraitHeight));
  const highlight = pulse(t, 2.84, 9) * .19;
  if (highlight > .03) {
    ctx.globalAlpha = highlight;
    rect(0, y - 14, W, height + 38, '#b7c4ff');
    ctx.globalAlpha = 1;
  }
  streak(0, y + 7, W, -21, 5, '#ffce64');
  streak(0, y + 11, W, -21, 2, '#78365c');
  streak(0, y + height + 21, W, -24, 5, '#ffce64');
  streak(0, y + height + 25, W, -24, 2, '#74306a');
  ctx.restore();
}

// A moving front clips the plate behind the passing tracks, surf or jets.
// Side profiles cut from the Break Contact artwork. All effects follow the
// simulation clock, including fragments of the actual lettering and armor.
const profiles=[
  [115,0,1075,309,'#ffb02d'], [24,311,1204,305,'#42eaff'],
  [160,617,927,327,'#7bd3ff'], [138,945,1012,309,'#d28bff']
];
function plate(g,edge,name,label,tone,open) {
  const bevel=g.createLinearGradient(0,-44,0,44);
  for (const [stop,color] of [[0,'#f9fbff'],[.13,'#536483'],[.51,'#141e35'],[.82,'#445471'],[1,'#a7bed9']])
    bevel.addColorStop(stop,color);
  function armor(inset,paint) {
    const w=edge-inset,h=44-inset;
    g.beginPath();
    for(const [x,y] of [[-w,-h+22],[-w+20,-h],[w-8,-h],[w,-h+9],[w,h-22],[w-20,h],[-w+8,h],[-w,h-9]]) g.lineTo(x,y);
    g.closePath();g.fillStyle=paint;g.fill();
    g.strokeStyle='#000719';g.lineWidth=2;g.stroke();
  }
  g.save();
  g.scale(.82+.18*open,open);
  armor(0,bevel);armor(6,'#08152ef5');
  for(let i=-35;i<36;i+=4) {g.fillStyle='#94bcff0d';g.fillRect(-edge+20,i,2*edge-40,1);}
  for(const side of [-1,1]) {
    g.save();
    if(side<0)g.rotate(Math.PI);
    g.fillStyle=tone;
    g.fillRect(0,40,edge-71,2);
    g.transform(1,0,-.6,1,0,0);
    for(let i=0;i<4;i++)g.fillRect(edge-45+i*9,30,5,11);
    g.restore();
  }
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle=tone;g.font='bold 14px monospace';
  g.fillText(label,0,-23);
  g.font='italic 1000 35px "DejaVu Sans",sans-serif';
  g.lineWidth=5;g.strokeStyle='#02091f';
  g.strokeText(name,0,10,edge*2-39);
  g.fillText(name,0,12,edge*2-39);
  const chrome=g.createLinearGradient(0,-5,0,24);
  for (const [a,c] of [[0,'#fff'],[.44,'#c0dbff'],[.46,'#8197c7'],[.55,'#fff'],[1,'#cedcff']])chrome.addColorStop(a,c);
  g.fillStyle=chrome;g.fillText(name,0,10,edge*2-39);
  g.restore();
}

function breach(g,kind,x,u,span) {
  const sheet=Stages.hull('interceptors');
  if (!sheet) return;
  const [sx,sy,sw,sh,tone]=profiles[kind], h=span*sh/sw;
  const tank=kind===0, sea=kind===1, fin=kind===3;
  const fade=clamp((1-u)*7);
  g.save();g.translate(x,0);
  g.globalAlpha=fade;
  if (kind>=2) {
    // Split contrails and the final fighter's expanding Mach rings.
    for (const sign of [-1,1]) {
      const y=sign*(fin?5:13);
      const jet=g.createLinearGradient(-span-190,0,-span+55,0);
      jet.addColorStop(0,tone+'00');jet.addColorStop(.76,tone);jet.addColorStop(1,'white');
      g.fillStyle=jet;g.fillRect(-span-190,y-5,244,10);
      g.fillStyle='#fff';g.fillRect(-span-58,y-1,104,2);
    }
    if (fin) for(let i=0;i<7;i++) {
      const a=(u*2.7+i/7)%1;
      g.globalAlpha=fade*(1-a);
      g.beginPath();g.ellipse(-150*a,0,5+30*a,14+105*a,0,0,TAU);
      g.strokeStyle=tone;g.lineWidth=7;g.stroke();
      g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
    }
  }
  g.globalAlpha=fade;
  g.imageSmoothingEnabled=true;
  g.drawImage(sheet,sx,sy,sw,sh,-span,-h/2+(tank?Math.sin(u*83):0),span,h);
  if (sea) {
    // A curling bow wave sweeps across the lower hull in three layers.
    for (let j=0;j<3;j++) {
      g.fillStyle=['#075ebcd6','#0ec2dbee','#efffff'][j];
      g.beginPath();
      for (let i=0;i<=110;i++) {
        const a=i/110, surf=h*.46-22*Math.exp(-((a-.13)**2)/.003);
        const y=surf+Math.sin(28*a+u*27)*4+hash(i+Math.floor(17*u))*7;
        g.lineTo(-span*a,y-6+j*2);
      }
      for (let i=55;i>=0;i--) {
        const a=i/55;
        g.lineTo(-span*a,h*.53+(1-a)*6+Math.sin(a*23-u*37)*4+hash(i)*7-j*5);
      }
      g.fill();
    }
  }
  if (tank || sea) {
    for(let j=0;j<100;j++) {
      const a=(hash(j)+u*2)%1;
      const xx=-span*(a*1.24+(tank?.26:.08)), yy=h*.46+hash(j+5)*13;
      g.globalAlpha=fade*(1-a)*.9;
      g.fillStyle=sea?['#026ab3','#45dfff','#efffff'][j%3]:['#804327','#d8904a','#ffda90'][j%3];
      g.beginPath();
      if (sea) g.fillRect(xx,yy-18*hash(j+41),2+hash(j+16)*6,2);
      else {
        const y=yy-a*a*hash(j+41)*38;
        const r=3+hash(j+16)*13;
        g.globalAlpha*=.6;
        for (let n=0;n<7;n++) {
          const d=hash(j*7+n);
          g.fillRect(xx+(d-.5)*2*r,y+(n-3)*r*.28,r*(1.2-d),1+r*.34);
        }
      }
    }
  }
  // Each shard travels away from the contact point along its own arc.
  for(let i=0;i<68;i++) {
    const a=(hash(i)+u*2.4)%1, d=hash(i+91), sign=i%2?1:-1;
    const xx=-(14+130*d)*a+(sea?0:9);
    const yy=sea?19-4*a*(1-a)*(16+61*d)+18*a:sign*(4+d*65)*(kind===2?1:Math.sin(a*2.2));
    g.save();g.translate(xx,yy);
    g.globalAlpha=fade*(1-a*a);
    g.rotate(kind===2?0:sign*(.3+3*a));
    if (i%5===0 && !sea) {
      g.fillStyle='#51658c';g.fillRect(-9,-3,17,7);
      g.fillStyle='#c5daff';g.fillRect(-9,-3,17,2);
    } else {
      g.fillStyle=i%3?tone:'#fff';
      g.fillRect(0,0,(kind===2?58:15)*d+2,1+i%3);
    }
    g.restore();
  }
  g.globalAlpha=fade;
  g.globalCompositeOperation='lighter';
  const glow=g.createRadialGradient(0,0,1,0,0,44);
  glow.addColorStop(0,'white');glow.addColorStop(.21,tone);glow.addColorStop(1,tone+'00');
  g.fillStyle=glow;g.fillRect(-44,-44,88,88);
  g.fillStyle='#fff';g.fillRect(-24,-1,58,2);
  g.restore();
}

function nameplate(g,s,width,y,open,sweep=breach) {
  if (open<=0) return;
  const kind=D.branch(s.waveSeed);
  const name=D.BOSSES[s.waveSeed].name;
  const label=s.waveSeed===s.sector?.midboss?'MIDBOSS  //  '+s.sector.title:s.encounter===s.map.bosses.length-1?'FINAL BOSS':'BOSS  0'+(s.encounter+1);
  const u=clamp((s.clock-D.plateStart(s))/D.BREAK_TIME);
  if (u===1) return;
  g.save();g.translate(width/2,y);
  const edge=Math.min(width/2-10,302), span=Math.min(edge*1.32,264);
  const x=-edge-40+(edge*2+span+110)*u;
  g.save();
  g.globalAlpha=open*(s.reduced?1-smooth(u):1);
  if(u>0 && !s.reduced) {
    // Rip the metal along a ragged front, leaving the name legible until impact.
    g.beginPath();g.moveTo(edge+5,-52);
    for(let i=0;i<=26;i++)g.lineTo(x-19+hash(i)*25+Math.sin(31*u+i)*6,-52+i*4);
    g.lineTo(edge+5,52);g.clip();
  }
  if(x<edge+36 || s.reduced) plate(g,edge,name,label,profiles[kind][4],open);
  g.restore();
  if (u>0 && !s.reduced) sweep(g,kind,x,u,span);
  g.restore();
}

function draw(g,s) {
  ctx = g;
  W = D.WIDTH * H / D.HEIGHT;
  const t = s.clock;
  const boss = Stages.hull('usa_f47'), sky = Stages.hull('usa_sky');
  const pilot = Stages.hull(s.suit.id + 'Flight');
  const portrait = s.suit.id === 'kizaru' && Stages.hull('kizaruReaction');
  if (!boss || !sky || !pilot) { Stages.draw(ctx,s); return; }
  if (!shadow) shadow = matte(boss);
  const pass = pulse(t, 1.02, 8.8);
  const brake = pulse(t, 4.74, 9.7);
  const intensity = s.reduced ? 0 : pass * 7 + brake * 9;
  ctx.save();
  ctx.scale(D.HEIGHT/H, D.HEIGHT/H);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.translate(pos(intensity * Math.sin(t * 75)), pos(intensity * .43 * Math.cos(t * 93)));
  drawSky(sky, t);
  drawFlyby(shadow, t);
  bossShip({boss,shadow}, t);
  const dodge = Math.sin(smooth((t - 1.06) / 1.21) * Math.PI);
  player(pilot, t, W / 2 - 20 * dodge + 2 * Math.sin(t * 2.2), H - 99 + 4 * Math.sin(t * 5));
  if (!s.reduced) {
    wind(t, Math.max(pass, brake), 0, H);
    if (brake > .04) rect(0, 0, W, H, 'rgba(174,208,255,' + (brake * .14) + ')');
  }
  ctx.restore();
  if (portrait && s.cutIns) {
    const width = Math.min(W, 374);
    ctx.save();
    ctx.translate((W - width) / 2,0);
    reaction(portrait, t, width);
    ctx.restore();
  }
  nameplate(ctx,s,W,431,easeOut((t-5)/.35));
  for (let y = 1; y < H; y += 3) rect(0, y, W, 1, '#100b280f');
  ctx.restore();
}
return {draw,nameplate};
})(window.IronGame);
