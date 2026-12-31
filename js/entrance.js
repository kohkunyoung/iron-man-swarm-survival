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
  ctx.drawImage(pilot, pilot.width===1584 ? [0,2,3,2][Math.floor(t*6)%4]*264 : pilot.width>528 ? Math.floor(t*10)%4*264 : 0, 0, 264, 264, pos(x - 36), pos(y - 34), 72, 72);
  ctx.restore();
}

function arrivalPose(t) {
  const travel = easeOut((t - 3.68) / 1.06);
  const {entryY} = window.IronGame.Combat.geometry('sentinel');
  const target = entryY * H / D.HEIGHT;
  const brake = 23 * smooth((t - 4.44) / .30) * (1 - smooth((t - 4.74) / .39));
  const drift = Math.sin((t - 4.74) * 2.6) * 3 * (1 - smooth((t - 6.4) / .8));
  return {
    x: W / 2,
    y: mix(-73, target + drift, travel) + brake,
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
  window.IronGame.USScenes.installed(ctx,'usa_f47',pose.x,pose.y,pose.width);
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
  const pictureWidth = Math.min(W, 504);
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
  const portraitHeight = sh * pictureWidth / (sw - 6);
  const top = pos(y + height * .46 - portraitHeight * .34);
  const sx = pos(frame * sw + 3), edge = (W - pictureWidth) / 2;
  // Extend only the outer speed lines on wide tablets. Keep the face at 1:1 aspect.
  if (edge>0) {
    ctx.drawImage(portrait,sx,0,10,sh,0,top,edge+1,portraitHeight);
    ctx.drawImage(portrait,sx+sw-16,0,10,sh,W-edge-1,top,edge+1,portraitHeight);
  }
  ctx.drawImage(portrait,sx,0,pos(sw-6),sh,edge,top,pictureWidth,portraitHeight);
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

// Each branch reveals and erases the same plate with its own moving edge.
const tones=['#ffb344','#51faff','#b3eaff','#fe8dff'];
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
  g.fillStyle=tone;g.font='900 14px "Rajdhani",sans-serif';
  g.fillText(label,0,-23,edge*2-39);
  g.font='400 36px "Russo One",sans-serif';
  g.lineWidth=5;g.strokeStyle='#02091f';
  g.strokeText(name,0,10,edge*2-39);
  g.fillText(name,0,12,edge*2-39);
  const chrome=g.createLinearGradient(0,-5,0,24);
  for (const [a,c] of [[0,'#fff'],[.44,'#c0dbff'],[.46,'#8197c7'],[.55,'#fff'],[1,'#cedcff']])chrome.addColorStop(a,c);
  g.fillStyle=chrome;g.fillText(name,0,10,edge*2-39);
  g.restore();
}

// Reuse the painted dust silhouette for blowing snow, once per atlas.
let snowSheet;
function snowPlume(src) {
  if (snowSheet) return snowSheet;
  const tile=document.createElement('canvas');
  tile.width=tile.height=src.width/2;
  const c=tile.getContext('2d');
  c.filter='grayscale(1) brightness(1.35)';
  c.drawImage(src,0,0);
  c.filter='none';
  c.globalCompositeOperation='source-atop';
  c.fillStyle='#b6d9ff80';c.fillRect(0,0,tile.width,tile.height);
  return snowSheet=tile;
}
function breach(g,kind,x,u,entry,snow) {
  const sheet=Stages.hull('elements');
  if (!sheet) return;
  const cell=sheet.width/2,tone=tones[kind];
  const dust=kind===0,sea=kind===1,wind=kind===2,laser=kind===3;
  const span=entry?102:175;
  g.save();g.translate(x,0);
  g.globalAlpha*=clamp(u*10)*clamp((1-u)*5)*(entry?.88:1);
  const power=g.globalAlpha;
  g.imageSmoothingEnabled=true;
  // Curls rotate in the wake; dust and water shed particles that coast
  // ballistically. An oblique plasma front cuts a straight line through FINAL.
  if (wind || laser) {
    g.save();g.globalCompositeOperation='lighter';
    for (let j=0;j<(wind?14:6);j++) {
      const v=(u*2.3+hash(j+42))%1,lat=(hash(j+33)-.5)*102;
      const start=laser?-lat:0;
      g.globalAlpha=power*(1-v)*.88;
      g.beginPath();g.moveTo(start,lat);
      if (wind) g.quadraticCurveTo(-53,lat-57*Math.sin(u*11+j),-30-v*218,lat*.85);
      else g.lineTo(start-36-201*v,lat);
      g.lineWidth=1+j%3;g.strokeStyle=j%3?tone:'#fff';g.stroke();
    }
    g.restore();
  }
  const layers=laser?1:3;
  for (let i=layers-1;i>=0;i--) {
    const d=span*(1-i*.15)*(1+.091*Math.sin(11*u+i*4));
    g.save();
    g.translate(laser?0:-i*span*.39, Math.sin(u*12+i*3)*8);
    if (sea) g.scale(-1,1);
    if (wind) g.rotate(3.2*u-i*1.13);
    else if (!laser) g.rotate(Math.sin(9*u+i)*.105);
    g.globalAlpha=power*(1-i*.28);
    g.drawImage(snow?snowPlume(sheet):sheet,cell*(kind%2)+2,cell*(kind>>1)+2,cell-4,cell-4,-d*.5,-d*.5,d,d);
    g.restore();
  }
  for (let j=0;j<(laser?30:58);j++) {
    const v=(hash(j)+u*(1.16+hash(j+20)))%1,k=hash(j+7),z=hash(j+83);
    const dy=(z-.5)*(wind?141:96);
    const yy=sea||dust?dy-4*v*(1-v)*k*63+v*v*62:dy+Math.sin(v*5+j)*13;
    const xx=(laser?-yy:0)+20-(88+132*k)*v;
    g.globalAlpha=power*(1-v*v);
    g.fillStyle=snow?'#e3f7ff':dust?['#945029','#ffdd9b','#ffc266'][j%3]:j%2?tone:'#fff';
    if (wind || laser) g.fillRect(xx,yy,5+k*17,1+z);
    else {
      g.beginPath();g.ellipse(xx,yy,1+(dust?5:2)*k,1+z*3,4*v,0,TAU);g.fill();
    }
  }
  g.restore();
}
const contacts={
  usa_apache:'ATTACK HELICOPTER',usa_abrams:'HEAVY ARMOR',kor_k3:'ROK  //  RAILGUN CONCEPT',link_maya:'AEGIS DESTROYER',
  usa_sub:'HUNTER SUBMARINE',link_j20:'LOW ALTITUDE  //  ECM',usa_ford:'SUPERCARRIER',
  link_foxhound:'HIGH ALTITUDE INTERCEPTOR',usa_raptor_mid:'AIR SUPERIORITY',
  link_hornet:'MULTIROLE FIGHTER',usa_blackbird:'RECONNAISSANCE',
  usa_nighthawk:'STEALTH ATTACK',usa_raider:'STRATEGIC BOMBER',
  iss:'ORBITAL DEFENSE ARRAY',link_su57:'VECTOR INTERCEPTOR',
  usa_fury:'CONCEPT LOADOUT',usa_x37b:'FICTIONAL VARIANT',
  link_rafale:'NAVAL STRIKE',trident:'TRIPLE FUSION',usa_f47:'AIR DOMINANCE',usa_af1:'COMMAND AIRCRAFT'
};
function contact(id) {
  return contacts[id] || 'RADAR CONTACT';
}
function nameplate(g,s,width,y,open) {
  if (open<=0) return;
  const kind=D.branch(s.waveSeed),name=D.BOSSES[s.waveSeed].name;
  const label=s.map.code==='USA'?contact(s.waveSeed):s.waveSeed===s.sector?.midboss?'MIDBOSS  //  '+s.sector.title:s.encounter===s.map.bosses.length-1?'FINAL BOSS':'BOSS  0'+(s.encounter+1);
  const u=clamp((s.clock-D.plateStart(s))/D.BREAK_TIME);
  if (u===1) return;
  const entry=!u && open<1;
  const v=entry?open:u;
  const edge=Math.min(width/2-10,302);
  const x=-edge-75+(edge*2+(entry?150:289))*v;
  g.save();g.translate(width/2,y);g.save();
  g.globalAlpha*=s.reduced?open*(1-smooth(u)):1;
  if ((u>0 || entry) && !s.reduced) {
    const opposite=entry?-edge-5:edge+5;
    g.beginPath();g.moveTo(opposite,-52);
    for(let i=0;i<=26;i++) {
      const dy=-52+i*4;
      const cut=kind===3?-dy:kind===2?Math.sin(dy*.08+u*9)*19:
        -26+hash(i)*20+Math.sin(16*u+i*.34)*16;
      g.lineTo(x+cut,dy);
    }
    g.lineTo(opposite,52);g.clip();
  }
  // Keep the text run present for assistive capture throughout the reveal.
  plate(g,edge,name,label,s.waveSeed==='usa_af1'?'#ffcf65':tones[kind],open);
  g.restore();
  if ((u>0 || entry) && !s.reduced) breach(g,kind,x,v,entry,s.waveSeed==='usa_apache' && s.chart==='usa_zone10');
  g.restore();
}

function draw(g,s) {
  ctx = g;
  W = D.WIDTH * H / D.HEIGHT;
  const t = s.clock;
  const boss = Stages.hull('usa_f47'), sky = Stages.hull(s.chart || 'usa_sky');
  const pilot = Stages.hull(s.suit.id + 'Flight');
  const portrait = s.map.code==='USA' && s.waveSeed==='usa_f47' && Stages.hull(s.suit.id+'Reaction');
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
  // Continue over the exact same dawn plate and scroll position. The
  // pilot banks in from wherever the player actually ended the flight.
  if(s.map.code==='USA') {
    ctx.save();ctx.scale(H/D.HEIGHT,H/D.HEIGHT);
    Stages.draw(ctx,s);
    ctx.restore();
  } else drawSky(sky,t);
  drawFlyby(shadow, t);
  bossShip({boss,shadow}, t);
  const dodge = Math.sin(smooth((t - 1.06) / 1.21) * Math.PI);
  const join=smooth((t-(s.cutIns && s.loop===1?0:3.68))/.98);
  const x=mix(s.player.x*H/D.HEIGHT,W/2,join),y=mix(s.player.y*H/D.HEIGHT,H*.845,join);
  player(pilot,t,x-20*dodge+2*Math.sin(t*2.2),y+4*Math.sin(t*5));
  if (!s.reduced) {
    wind(t, Math.max(pass, brake), 0, H);
    if (brake > .04) rect(0, 0, W, H, 'rgba(174,208,255,' + (brake * .14) + ')');
  }
  ctx.restore();
  if (portrait && s.cutIns) reaction(portrait, t, W);
  nameplate(ctx,s,W,431,easeOut((t-5)/.35));
  for (let y = 1; y < H; y += 3) rect(0, y, W, 1, '#100b280f');
  ctx.restore();
}
return {draw,nameplate,contact};
})(window.IronGame);
