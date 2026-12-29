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
  const span = Math.max(652, Math.min(1140, W * 1.16));
  const x = mix(W + span * .45, -span * .48, progress);
  const opacity = Math.min(smooth(progress * 9), smooth((1 - progress) * 8));
  ctx.save();
  ctx.globalAlpha = opacity * .87;
  center(shipShadow, x, 310, span, Math.PI/2);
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

// The same plate is drawn in the 640-unit flyby and in live field coordinates.
function nameplate(g,s,width,y,open) {
  if (open<=0) return;
  const name=D.BOSSES[s.waveSeed].name;
  const final=s.encounter===s.map.bosses.length-1;
  const label=final?'FINAL BOSS':'BOSS  0'+(s.encounter+1);
  const font='px "DejaVu Sans", sans-serif';
  g.save();
  g.translate(width/2,y);
  g.globalAlpha*=open;
  g.font='900 44'+font;
  const plate=Math.min(width-16,Math.max(270,g.measureText(name).width+68),620);
  const size=Math.min(44,44*(plate-46)/g.measureText(name).width);
  const edge=plate*open/2;
  g.fillStyle='#050b20eb'; g.fillRect(-edge,-44,edge*2,88);
  for (const side of [-1,1]) {
    g.fillStyle='#d48535';
    g.fillRect(-edge,side*43-1,edge*2,2);
    g.fillStyle='#ffdd79';
    for (let i=0;i<4;i++) g.fillRect(side*(edge-6-i*4),-32,side*2,10);
  }
  g.textAlign='center';
  g.textBaseline='middle';
  g.font='bold 16px monospace';
  g.fillText(label,0,-25);
  g.font='900 '+size+font;
  g.lineWidth=4;
  g.strokeStyle='#171236';
  g.strokeText(name,1,14,plate-22);
  const chrome=g.createLinearGradient(0,12-size*.38,0,12+size*.38);
  for (const [u,c] of [[0,'#ffffff'],[.43,'#b4e6ff'],[.5,'#728ccc'],[.56,'#ffffff'],[1,'#bfc9ff']]) chrome.addColorStop(u,c);
  g.fillStyle=chrome;
  g.fillText(name,0,12,plate-22);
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
  const pass = pulse(t, 1.43, 8.8);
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
