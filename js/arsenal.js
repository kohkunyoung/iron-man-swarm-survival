'use strict';
/* 아군 사격. 포구에서 그려지는 궤적과 충돌 검사는 같은 선분을 쓴다. */
window.IronGame.Arsenal = (function ({Data:D, Audio:A, Tactics:T}) {
  function ports(t) { return t.ports || [t]; }
  function near(s, point, range = 1200) {
    let best = null;
    for (const t of T.live(s)) {
      for (const p of ports(t)) {
        const d = T.distance(point,p);
        if (d<range) { range=d; best={x:p.x,y:p.y,target:t}; }
      }
    }
    return best;
  }
  function separation(a,b,p) {
    const dx=b.x-a.x, dy=b.y-a.y;
    const u=T.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy || 1),0,1);
    return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy);
  }
  // 32 x 32 occupancy masks sampled from each sprite's alpha (BOX, cutoff
  // 64/255, bit 0 on the left). No canvas readback, including on file://.
  const hulls={
    felon:[0xc00300,0xce7300,0x6e7600,0x7ffe00,0xffff00,0x3ffffc0,0x7ffffc0,0x7ffffe0,0x3ffffffc,0x7ffffffe,0xffffffff,0xffffffff,0x3ffffffc,0x1ffffff8,0xffffff0,0x7ffffe0,0x1ffffc0,0xffff00,0x7ffe00,0x7ffe00,0x3ffc00,0x1ff800,0x1ff800,0xff000,0x7e000,0x7c000,0x3c000,0x3c000,0x3c000,0x18000,0x18000,0x18000],
    trident:[0x466200,0x6ff600,0x3ffc00,0x3ffc00,0xffff00,0xffff00,0xffff00,0x7ffffe0,0x1ffffff8,0x7ffffffe,0x7ffffffe,0xffffffff,0xffffffff,0x7ffffffe,0x3ffffffc,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffff80,0xffff00,0x7ffe00,0x3ffc00,0x3ffc00,0x1ff800,0xff000,0x3c000,0x3c000,0x18000,0x18000,0x18000,0x18000,0x0],
    link_rafale:[0x0,0x18000,0x18000,0x18000,0x7e000,0xff000,0x1ff800,0xfffe00,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0x5ffffffa,0xffffff0,0xffffff0,0xffffff0,0x3ffffc0,0x3ffffc0,0x3bffdc0,0xbffd00,0x1ff800,0xff000,0x7e000,0x3c000,0x3c000,0x3c000,0x3c000,0x18000,0x18000,0x18000,0x0],
    link_hornet:[0x200200,0x700600,0x37ec00,0x3ffc00,0x1ff800,0x1ff800,0x1ff800,0x1ff800,0x7ffffe0,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0x9ffffff9,0x8ffffff1,0xbffffd0,0xbffffd0,0x36fffc0,0x36ff6c0,0x6fe600,0x7e000,0x7e000,0x7c000,0x3c000,0x3c000,0x3c000,0x3c000,0x3c000,0x18000,0x18000,0x18000,0x0],
    link_foxhound:[0x400200,0x6e7600,0x6ff600,0x3ffc00,0x3ffc00,0x3ffc00,0x1ffff80,0x1ffffff0,0x7ffffffe,0x7ffffffe,0xffffffff,0xffffffff,0xfffffffe,0x1ffffff8,0x7ffffe0,0x1ffff80,0x1ffff00,0xbffd00,0x9ff900,0x1ff800,0x1ff800,0x1ff800,0xff000,0x7e000,0x3c000,0x3c000,0x3c000,0x3c000,0x38000,0x18000,0x18000,0x0],
    link_j20:[0x800100,0xce7300,0xffff00,0x7ffe00,0x7ffe00,0xffff00,0x3ffffc0,0x1ffffff8,0xfffffffe,0xffffffff,0xffffffff,0x3ffffffc,0x1ffffff8,0x7ffffe0,0x3ffffc0,0xffff00,0x7ffe00,0x7ffe00,0x1ffff80,0x1ffff80,0xffff00,0x3ffc00,0x1ff800,0x7e000,0x7e000,0x3c000,0x3c000,0x3c000,0x3c000,0x18000,0x18000,0x10000],
    link_maya:[0x0,0x1ffff80,0x7ffffe0,0x7ffffe0,0x7ffffe0,0xffffff0,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x1ffffff8,0x1ffffff8,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffffc0,0x1ffff80,0xffff00,0x7ffe00,0x3ffc00,0xff000,0x7e000,0x3c000],
    usa_x37b:[0x600200,0x63c600,0x33cc00,0x3bdc00,0x1ff800,0x1ff800,0xff000,0xff000,0x1ff800,0x1ff800,0x1ff800,0x1ff800,0x3ffc00,0x1ffffc0,0xffffff0,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffc0,0xffff00,0x7ffe00,0x1ffc00,0x1ff800,0xff800,0xff000,0xff000,0xff000,0x7e000,0x7e000,0x7e000,0x3c000,0x18000],
    usa_blackbird:[0x400,0x600600,0x618600,0xffff00,0x3ffffc0,0x3ffffffc,0xffffffff,0xffffffff,0x3ffffffc,0x1ffffff8,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffff80,0xffff00,0xffff00,0x5ffa00,0x1ff800,0x1ff800,0x1ff800,0xff000,0xff000,0xff000,0xff000,0x7e000,0x7e000,0x7e000,0x3c000,0x3c000,0x18000,0x8000,0x0],
    usa_nighthawk:[0x200000,0x100800,0x181800,0x1c3800,0x1e7800,0xff000,0xff000,0x1ff800,0x3ffc00,0x707ffe0e,0x7ffffffe,0xffffffff,0x7ffffffe,0x3ffffffc,0x1ffffff8,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffff80,0x1ffff00,0xffff00,0x7ffe00,0x3ffc00,0x1ff800,0x1ff800,0xff000,0x7e000,0x3c000,0x3c000,0x18000,0x10000],
    kor_aegis:[0x0,0x1ff000,0x1ff800,0x1ff800,0x3ffc00,0xe3ffc70,0x1f3ffcf8,0x1f3ffcf8,0x3fbffdfc,0x3ffffdfc,0x3ffffdfc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffdfc,0x3ffffdfc,0x3fbffdfc,0x3fbffdfc,0x3fbffdf8,0x1f1ff8f8,0x1f1ff8f8,0xe1ff070,0xe0ff070,0x407e020,0x3c000,0x38000,0x18000],
    kor_arsenal:[0x0,0x0,0x3ffff80,0x7ffffe0,0xffffff0,0x1ffffff8,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x7ffffffc,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffff8,0x1ffffff8,0x1ffffff8,0xfffffe0,0x3ffffc0,0xffff00,0x7ffe00,0x1ff800,0x7e000,0x18000],
    usa_abrams:[0x1000080,0x1000080,0x1ffff80,0x3ffffffc,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0xffffffff,0x7ffffffe,0x7ffffffe,0x3ffffffc,0x3e03807c,0x3c000,0x3c000,0x18000,0x38000,0x3c000,0x18000],
    usa_ford:[0x180,0x1c0,0x7e0,0x180,0x7f0,0x1e0,0x3e0,0x7f8,0x7f8,0x7f0,0x7ffff0,0x1fffff8,0x7fffff8,0x1ffffffc,0xffffffff,0xffffffff,0x7ffffffe,0x1ffffff8,0xffffff0,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffff80,0x1ffff80,0xffff00,0x7ffe00,0x3ffc00,0x1ff800,0xff000,0x7c000,0x18000],
    jpn_izumo:[0x0,0x0,0xfffe00,0xffff00,0xffff00,0xffff00,0xffff00,0x1ffff00,0x1dffff38,0x1dffff78,0x3fffff7c,0x3fffff7c,0x3ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x3ffffffc,0x3ffffffc,0x1cffff78,0x1cffff38,0x8ffff30,0xffff00,0x7ffe00,0x7ffe00,0x3ffc00,0x0],
    jpn_asev:[0x0,0x7ffe00,0x1ffff00,0x3ffff80,0x7ffffc0,0xfffffe0,0xffffff0,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x3ffffff8,0x3ffffff8,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x1ffffff8,0x1ffffff8,0x1ffffff8,0xffffff0,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffc0,0xffff00,0x7ffe00,0x1ff800,0xff000,0x3c000,0x18000],
    chn_sichuan:[0x0,0x0,0x1ffff80,0x1ffff80,0x1ffff80,0x1ffff80,0x1ffff80,0x1dffffb8,0x3dffffbc,0x3dfffffc,0x3ffffffc,0x7ffffffc,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x3ffffffc,0x3dffffbc,0x1dffffb8,0x19ffff98,0x9ffff90,0x1ffff80,0x1ffff80,0x0,0x0],
    chn_fujian:[0x7ffe00,0x1ffffe0,0x7fffff0,0xffffff0,0xffffff8,0xffffff8,0xffffff8,0x3ffffffc,0x3ffffffc,0x1ffffff8,0x1ffffff8,0x1ffffff8,0x3ffffffc,0x3ffffffc,0x1ffffff8,0x1ffffff8,0xffffff0,0x1ffffffc,0x1ffffff8,0xffffff0,0x3ffffe0,0x3ffffc0,0x3ffff80,0xffff00,0xffff00,0x7ffe00,0x3ffc00,0x1ff800,0xff000,0x7e000,0x3c000,0x18000],
    rus_nakhimov:[0x0,0x1ff800,0x3ff800,0x3ffc00,0x3ffc00,0x7ffe00,0x1e7ffe78,0x1f7ffef8,0x3f7ffef8,0x3f7ffefc,0x3ffffffc,0x3ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x3ffffffc,0x3f7ffefc,0x1f7ffcf8,0x1e3ffc78,0xe1ff870,0xc1ff070,0xff000,0x7e000,0x3c000,0x18000],
    rus_belgorod:[0x0,0x3c000,0x7e000,0x3ffc00,0x1ff800,0x1ff800,0xf1ff8f0,0x1fbffdf0,0x1fbffdf8,0x3ffffff8,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x7ffffffc,0x7ffffffc,0x7ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffff8,0x1ffffff8,0x1ffffff0,0xf7ffce0,0x3ffc00,0x1ff800,0xff000,0x0],
    eur_pang:[0x0,0x0,0x7ffe00,0xffff00,0xffff00,0x1ffff80,0x1ffffe0,0x3ffffe0,0x3ffffe0,0x7ffffe0,0x7ffffe0,0xfffffe0,0xfffffe0,0x1ffffff0,0x3ffffff0,0x3ffffff0,0x3ffffff0,0x3ffffff0,0x3ffffff0,0x3ffffff0,0x3ffffff0,0x1ffffff0,0x1ffffff0,0x1ffffff0,0x1ffffff0,0xfffffe0,0x7ffffc0,0x3ffff80,0x1ffff00,0xffff00,0x7ffc00,0x0],
    eur_fcas:[0x0,0x0,0x0,0x66000,0x6e000,0xff000,0xff000,0x201ff804,0x7c1ff83e,0x7fbffdfe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x3ffffffc,0x1ffffff8,0xffffff0,0xffffff0,0x7ffffe0,0x7ffffe0,0x6ffffe0,0x67ffe60,0x67ffc60,0x63ff840,0x1ff800,0xff000,0x7e000,0x7e000,0x3c000,0x3c000,0x18000,0x18000,0x0],
    isr_saar:[0x0,0x0,0x1ff800,0x3ffc00,0x3ffc00,0x3ffc00,0x7ffc00,0x1f7ffef8,0x1f7ffef8,0x3f7ffff8,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffffc,0x3ffffdfc,0x3fbffdfc,0x1f3ffcf8,0x1f3ffcf8,0xe3ff870,0xe1ff870,0xff000,0x7e000,0x3c000,0x38000,0x0],
    isr_ironbeam:[0x0,0x0,0x0,0x7ffffe0,0xffffff0,0x1ffffff0,0x3ffffff8,0x3ffffffc,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x7ffffffe,0x3ffffffc,0x3ffffffc,0x1ffffff8,0x1ffffff8,0xffffff0,0x3ffff80,0x7ffe00,0x1ff800,0x7e000,0x0,0x0],
    usa_raider:[0x8042018,0x1c0e7038,0x3e1ff87c,0x7fbffdfe,0xffffffff,0xffffffff,0xffffffff,0x7ffffffe,0x3ffffffe,0x3ffffffc,0x1ffffff8,0xffffff0,0xffffff0,0x7ffffe0,0x3ffffe0,0x3ffffc0,0x1ffff80,0xffff80,0xffff00,0x7ffe00,0x3ffe00,0x3ffc00,0x1ff800,0xff800,0xff000,0x7e000,0x7e000,0x3c000,0x3c000,0x18000,0x18000,0x0],
    usa_af1:[0x0,0x18000,0x399c00,0x3ffc00,0xff000,0x7e000,0x3c000,0x3c000,0x3e000,0x8007e001,0xe007e007,0x7c07e03f,0x7f47e2fe,0x3feff7fc,0xffffff8,0xffffff0,0xffffff0,0x1ffffff8,0x1effff78,0x1cffff38,0xcffffb0,0x1eff780,0x1eff780,0x1efe780,0x7e100,0x7e000,0x7e000,0x7e000,0x7c000,0x3c000,0x38000,0x18000],
    usa_f47:[0x200,0x600600,0x600600,0x36ec00,0x7ffe00,0x1ffff80,0x7ffffe0,0x1ffffff8,0x7ffffffe,0x7ffffffe,0xffffffff,0x7ffffffe,0x3ffffffc,0x1ffffff8,0xffffff0,0x7ffffe0,0x3ffffc0,0x1ffff80,0xffff00,0x7ffe00,0x7ffe00,0xffff00,0x1ff800,0xff000,0x7e000,0x7e000,0x7e000,0x3c000,0x3c000,0x18000,0x18000,0x0],
    usa_apache:[0x10000,0x3e000,0x3c000,0x3ffffc0,0x3ffffc0,0x3ffff80,0x3c000,0x7e000,0xfe000,0xfe000,0xdffa00,0x1ffff80,0x1ffff80,0x1ffff80,0x1ffff80,0x40ffff06,0x7ffffffe,0xffffffff,0x5ffffffa,0x3f9ff9f8,0x3fbffdf8,0x3fbffdfc,0x3b3ffdd8,0x1ff800,0x1ff000,0xff000,0xff000,0x7e000,0x3c000,0x18000,0x18000,0x18000],
    usa_raptor:[0x800100,0xc00300,0xe00700,0xfffe00,0x3ffffc0,0x7ffffc0,0x3ffffc0,0x1ffff80,0x3ffffc0,0x3ffffffc,0x7ffffffe,0xffffffff,0xffffffff,0xffffffff,0x3ffffffc,0x1ffffff8,0xffffff0,0x7ffffe0,0x1ffff80,0xffff00,0x7ffc00,0x3ffc00,0x3ff800,0x1ff800,0xff000,0x7e000,0x7c000,0x3c000,0x3c000,0x38000,0x18000,0x10000],
    usa_fury:[0x800000,0xc00300,0x600600,0x73ce00,0x3bdc00,0x3ffc00,0x1ff800,0x3ffc00,0x1ffff80,0x1ffffff8,0x7ffffffe,0xfffffffe,0xffffffff,0x3ffffffe,0x1ffffff8,0x7ffffe0,0x1ffff80,0xffff00,0x3ffc00,0x3ffc00,0x1ff800,0x1ff000,0xff000,0xfe000,0x7e000,0x7e000,0x7e000,0x3c000,0x3c000,0x3c000,0x18000,0x18000],
    usa_sub:[0x6e000,0x1ff800,0x1ff800,0x1ffffff8,0x7ffffe0,0x1ff800,0x3ffc00,0x3ffc00,0x7ffe00,0xfffe00,0xffff00,0xffff00,0x1ffff80,0x1ffff80,0xffffff0,0x7ffffffe,0x3ffffc0,0x3ffffc0,0x3ffffc0,0x3ffffc0,0x3ffffc0,0x3ffffc0,0x3ffffc0,0x1ffff80,0x1ffff80,0x1ffff00,0xffff00,0x7ffe00,0x7ffe00,0x3ffc00,0x1ff800,0x7e000],
  };
  function hullMask(key) {
    return window.IronGame.Atlas[key]?.mask || hulls[key];
  }
  function hullContact(b,a,z,r) {
    // Test a rolling airframe in its local plane, then return a point
    // on the original world-space trace for the impact flash and ray tip.
    const start=a, end=z;
    if (b.bank) {
      const c=Math.cos(b.bank), sn=Math.sin(b.bank);
      const local=p=>({x:b.x+c*(p.x-b.x)+sn*(p.y-b.y),y:b.y+c*(p.y-b.y)-sn*(p.x-b.x)});
      a=local(a);z=local(z);
    }
    const w=b.width || (b.exposed?252:296), h=b.height || (b.exposed?178:210);
    const left=b.x-w/2, top=b.y-h/2;
    if (Math.min(a.y,z.y)>top+h+r || Math.max(a.y,z.y)<top-r ||
        Math.min(a.x,z.x)>left+w+r || Math.max(a.x,z.x)<left-r) return;
    const key=b.def.id==='usa_fury'?'usa_fury':b.def.hull || b.def.id;
    const mask=hullMask(key);
    // Sample no farther apart than half a hull cell. The horizontal chord
    // of the shot circle is checked against every overlapped sprite row.
    const dx=z.x-a.x,dy=z.y-a.y, count=Math.max(1,Math.ceil(64*Math.max(Math.abs(dx)/w,Math.abs(dy)/h)));
    for (let i=0;i<=count;i++) {
      const u=i/count,x=a.x+dx*u,y=a.y+dy*u;
      const bottom=Math.min(31,Math.floor((y+r-top)*32/h));
      for (let j=Math.max(0,Math.floor((y-r-top)*32/h));j<=bottom;j++) {
        const gap=Math.max(0,Math.abs(y-top-(j+.5)*h/32)-h/64);
        const span=Math.sqrt(Math.max(0,r*r-gap*gap));
        const lo=Math.max(0,Math.floor((x-left-span)*32/w)), hi=Math.min(31,Math.floor((x-left+span)*32/w));
        if (lo<=hi && (mask[j] & (-1<<lo) & (0xffffffff>>>(31-hi)))) {
          return {x:start.x+(end.x-start.x)*u,y:start.y+(end.y-start.y)*u,u};
        }
      }
    }
  }
  // Resolve hull impacts to a mount in the shot's lane, otherwise to the
  // main body. The body still blocks fire after every mount has broken.
  function hullTarget(b,point) {
    let target=b.parts[3],port=point,dist=Infinity;
    for (const t of b.parts) if (!t.dead && t.index!==3) for (const o of t.ports) {
      const dx=Math.abs(o.x-point.x);
      if (dx<=t.r && dx<dist) { target=t;port=o;dist=dx; }
    }
    return {target,port,point};
  }
  function firstContact(s,targets,a,z,r,ignored) {
    const dx=z.x-a.x,dy=z.y-a.y,len=dx*dx+dy*dy;
    let contact,first=Infinity;
    for (const t of targets) {
      if (t.dead || ignored?.has(t)) continue;
      for (const p of ports(t)) {
        const x=a.x-p.x,y=a.y-p.y,c=x*x+y*y-(r+t.r)**2;
        let u=0;
        if (c>0) {
          const d=x*dx+y*dy,disc=d*d-len*c;
          if (d>=0 || disc<0) continue;
          u=(-d-Math.sqrt(disc))/len;
        }
        if (u>1 || u>=first) continue;
        first=u;
        contact={target:t,port:p,point:{x:a.x+dx*u,y:a.y+dy*u}};
      }
    }
    const b=s.boss;
    if (b && targets.includes(b.parts[3]) && !b.dead) {
      const p=hullContact(b,a,z,r);
      if (p && p.u<first) return hullTarget(b,p);
    }
    return contact;
  }
  function area(s, point, radius, amount, stun=0) {
    let contact=false;
    for (const t of T.live(s)) {
      if (ports(t).some(p=>T.distance(p,point)<=radius+t.r) ||
          (t.part==='core' && hullContact(s.boss,point,point,radius))) {
        if (!t.part) t.stun = Math.max(t.stun,stun);
        T.strike(s,t,amount);
        contact=true;
      }
    }
    return contact;
  }
  function beam(s, a, b, color, width, damage, life=.16, bonus=0) {
    if (life>0) T.effect(s,'beam',a.x,a.y,color,width,life,{end:{x:b.x,y:b.y}});
    let struck=false,contact=false;
    const targets=T.live(s);
    for (const t of targets) {
      const port=ports(t).find(p=>separation(a,b,p)<=t.r+width/2);
      if (port) {
        T.strike(s,t,damage+bonus,port,{x:port.x,y:port.y,vx:b.x-a.x});
        bonus=0;
        contact=true;
        if (t.part) struck=true;
      }
    }
    if (!struck && s.boss && targets.includes(s.boss.parts[3])) {
      const p=hullContact(s.boss,a,b,width/2);
      if (p) { T.strike(s,s.boss.parts[3],damage+bonus,p,{x:p.x,y:p.y,vx:b.x-a.x});contact=true; }
    }
    return contact;
  }
  // One direct hit per hull. Use the silhouette even if the channel only
  // clips a wing. Mount damage is not multiplied into four full core hits.
  function purple(s,c) {
    const end={x:c.x,y:-50}, r=c.width/2;
    const targets=T.live(s);
    for (const t of targets) {
      if (!t.part && separation(c,end,t)<=t.r+r) {
        T.strike(s,t,D.PURPLE_DAMAGE);
        T.effect(s,'fusion',t.x,t.y,'#cd96ff',91,.42);
      }
    }
    const b=s.boss;
    if (!b || !targets.includes(b.parts[3])) return;
    const port=b.parts.flatMap(part=>part.ports).find(o=>separation(c,end,o)<=r);
    const point=hullContact(b,c,end,r) || port;
    if (point) {
      T.strike(s,b.parts[3],D.PURPLE_DAMAGE,b.parts[3].ports[0],point);
      T.effect(s,'fusion',point.x,point.y,'#c980ff',184,.54);
    }
  }
  function shot(s, kind, x, y, vx, vy, color, amount, r, extra) {
    s.shots.push({kind,x,y,vx,vy,color,amount,r,age:0,hit:new Set(),...extra});
  }
  // Assign the five barrels across the visible front. Keep the lock while
  // the target moves, then reacquire a live port without turning back at the pilot.
  function seek(b,targets,dt) {
    const available=t=>!t.dead && !b.hit.has(t);
    if (!b.lock || !available(b.lock) || !targets.includes(b.lock) || b.port.y>=b.y) {
      b.lock=null;
      let best=Infinity;
      for (const t of targets) if (available(t)) for (const o of ports(t)) {
        if (o.y<0 || o.y>=b.y-6 || o.x<0 || o.x>D.WIDTH) continue;
        const distance=Math.abs(o.x-b.lane)*1.35+Math.abs(o.x-b.x)*.23+(b.y-o.y)*.42;
        if (distance<best) { best=distance; b.lock=t; b.port=o; }
      }
    }
    const aim=b.lock ? Math.atan2(b.port.x-b.x,b.y-b.port.y) : 0;
    b.heading+=T.clamp(aim-b.heading,-dt*8,dt*8);
    b.vx=990*Math.sin(b.heading);b.vy=-990*Math.cos(b.heading);
    b.trail.push({x:b.x,y:b.y});
    if (b.trail.length>16) b.trail.shift();
  }
  function homing(s) {
    const p=s.player,x=T.clamp(p.x,28,D.WIDTH-28);
    // The original 20% burst bonus carries over to Gojo's direct hits.
    for (let i=-2;i<=2;i++) {
      const dx=i*12;
      const color=i===0?'#c493ff':i%2?'#65caff':'#ff8157';
      shot(s,'seeker',x+dx,p.y-37+Math.abs(dx),0,-990,color,s.suit.damage*1.8,4,
        {pierce:false,heading:0,lane:D.WIDTH*(.5+i*.198),trail:[]});
    }
    A[s.suit.sound]();
  }
  // Frame 1 of the 264px flight sheet points at (184,12). The sprite rotates
  // with the pilot while the simulation keeps forward along negative Y.
  function flightTip(s) {
    const scale=D.PILOT_SIZE/264;
    return {x:T.clamp(s.player.x+(D.reversed(s)?-52:52)*scale,2,D.WIDTH-2),
      y:Math.max(1,s.player.y-120*scale)};
  }
  // For populated corridors the displayed cutter and its damage sweep must
  // make the same detour. Test the full segments including their round edges.
  function clearLane(crew,a,b,r) {
    for(const c of crew) {
      if(c.depart===1)continue;
      const rr=c.r+r;
      if(c.y-(c.half||0)-rr>Math.max(a.y,b.y)||c.y+(c.half||0)+rr<Math.min(a.y,b.y)||
        c.x-rr>Math.max(a.x,b.x)||c.x+rr<Math.min(a.x,b.x))continue;
      if(c.half){
        // Distance between an upright hull capsule and the weapon segment.
        const low={x:c.x,y:c.y-c.half},high={x:c.x,y:c.y+c.half};
        const u=b.x!==a.x?(c.x-a.x)/(b.x-a.x):-1;
        if(u>=0 && u<=1 && Math.abs(a.y+u*(b.y-a.y)-c.y)<=c.half)return false;
        if(Math.min(separation(a,b,low),separation(a,b,high),separation(low,high,a),separation(low,high,b))<rr)return false;
      } else if(separation(a,b,c)<rr)return false;
    }
    return true;
  }
  function rescuePath(crew,tip,end,padding) {
    // A vertical tangent at the fingertip, then bank around either side
    // of the cradle. No safe path means no shot. Try a different target.
    if (!clearLane(crew,tip,tip,padding)||!clearLane(crew,end,end,padding))return;
    const sign=end.x<tip.x?-1:1;
    for(const bend of [0,46,-46,111,-111,173,-173]) {
      const points=[tip];
      for(let i=1;i<=18;i++) {
        const u=i/18,v=u*(1-u);
        const x=tip.x+(end.x-tip.x)*(3-2*u)*u*u+16*v*v*bend*sign;
        if(x<1||x>D.WIDTH-1)break;
        const next={x,y:tip.y+(end.y-tip.y)*u};
        if(!clearLane(crew,points[i-1],next,padding))break;
        points.push(next);
      }
      if(points.length===19)return points;
    }
  }
  // One curved light column. Damage samples the displayed centerline each firing tick.
  function guided(s,fire) {
    const x=s.player.x,y=s.player.y-23, targets=T.live(s);
    const tip=s.map.code==='USA'?flightTip(s):{x,y};
    const salvage=s.earth && s.id==='brace',width=salvage?10:23;
    const crew=s.earth && s.protected.length?s.protected:null;
    let best=Infinity, lock=null, port=null,points;
    for (const t of targets) for (const o of ports(t)) {
      if (o.y>=y-15 || o.y<0 || o.x<0 || o.x>D.WIDTH) continue;
      const price=Math.hypot(o.x-x,(y-o.y)*.62)-(t===s.ray?.lock?67:0);
      if (price>=best)continue;
      if(crew) {
        const path=rescuePath(crew,tip,o,width*.9);
        if(!path)continue;
        points=path;
      }
      best=price;lock=t;port=o;
    }
    if(crew && !lock){s.ray=null;return;}
    if(!points){
      const tx=port?.x??tip.x,ty=port?.y??-15;
      points=[tip];
      for(let i=1;i<=18;i++) {
        const u=i/18;
        const blend=u*u*(3-2*u);
        points.push({x:tip.x+(tx-tip.x)*blend,y:tip.y+(ty-tip.y)*u});
      }
    }
    let contact=null;
    for (let i=1;i<points.length;i++) {
      contact=firstContact(s,targets,points[i-1],points[i],width/2);
      if (contact) {
        points.length=i;
        points.push(contact.point);
        break;
      }
    }
    s.ray={points,lock:crew && contact?contact.target:lock,port:contact?.point,width};
    if (!fire) return;
    if (contact) {
      const {target,point,port}=contact;
      T.strike(s,target,s.suit.damage*D.GUIDED,port,{...point,vx:point.x-points.at(-2).x});
      if (!s.reduced) T.effect(s,'spark',point.x,point.y,'#fff295',19,.13);
    }
  }
  function main(s) {
    const {player:p,suit,power}=s;
    if (suit.tech) return window.IronGame.Roster.main(s);
    if (power===suit.maxPower) return homing(s);
    if (suit.id==='kizaru') {
      // Keep every muzzle on the field, including at the edges on touch screens.
      const lanes=Math.min(5,power), span=12*(lanes-1), x=T.clamp(p.x,span/2+4,D.WIDTH-span/2-4);
      const damage=suit.damage*D.PWR[power-1]/lanes;
      const tip=s.map.code==='USA'?flightTip(s):null;
      for (let i=0;i<lanes;i++) {
        const dx=i*12-span/2;
        // Stagger the muzzle line into a chevron, retaining parallel trajectories.
        const lift=power<4 ? 18 : 13+span/2-Math.abs(dx);
        const shoulder=power>=4 && Math.abs(dx)===span/2;
        const hand=shoulder?null:tip;
        const originY=hand?hand.y-9-(lanes===5 && dx===0?12:0):p.y-lift;
        shot(s,'ray',x+dx,originY,0,-1120,suit.color,damage,4+Math.max(0,power-5)*.33,
          {pierce:true,originY,tip:hand,flashTip:i===Math.floor(lanes/2),shoulder:shoulder?Math.sign(dx):0});
      }
      A.playKizaruLaser();
      return;
    }
    const red=++s.volley%3===0;
    const amount=suit.damage*D.PWR[power-1];
    shot(s,red?'red':'blue',p.x,p.y-18,0,-770,red?'#ff7e39':'#4197ff',amount,
      [7,10,13,17,20][power-1],{burst:red?44:30});
    A[red?'playGojoRed':suit.sound]();
  }
  function pull(s,c,r,strength,dt) {
    for (const e of s.enemies) {
      if (e.ground || e.dead || T.distance(e,c)>r) continue;
      e.x+=(c.x-e.x)*strength*dt;
      e.y+=(c.y-e.y)*strength*dt;
    }
  }
  function fly(s,dt) {
    const W=D.WIDTH, H=D.HEIGHT;
    const targets=T.live(s);
    s.shots=s.shots.filter(b=>{
      b.age+=dt;
      if (b.kind==='seeker') seek(b,targets,dt);
      const last={x:b.x,y:b.y};
      b.x+=b.vx*dt; b.y+=b.vy*dt;

      if (s.earth && s.protected.length && !clearLane(s.protected,last,b,b.r+3))return false;
      const contact=firstContact(s,targets,last,b,b.r,b.hit);
      if (contact) {
        const {target:t,port,point}=contact;
        b.hit.add(t);
        T.strike(s,t,b.amount,port,{...point,vx:b.vx});
        if (b.art) window.IronGame.Roster.contact(s,b,t,point);
        else if (b.kind==='repel') {
          if (!t.part) {
            const push={x:T.clamp((t.x-b.x)*7,-280,280),y:t.ground?-440:-770};
            if (t.dead) {
              // Keep the impulse visible on light fighters killed by the first hit.
              // The tumbling wreck has no collision state.
              if (!s.reduced) T.effect(s,'recoil',t.x,t.y,b.color,t.r,.33,{
                push,body:{kind:t.kind,model:t.model,hull:t.hull,ground:t.ground,r:t.r,x:0,y:0,fire:1}
              });
            } else {
              t.push=push;
              t.stun=Math.max(t.stun,.29);
            }
          }
          T.effect(s,'redburst',port.x,port.y,'#ff336c',137,.34);
          A.signature('repel');
        } else if (b.kind==='star') {
          A.lightSound('shatter');
          const r=D.SOLAR_RADIUS;
          // The expanding hemisphere reaches adjacent units ahead of impact.
          // Never double-hit the primary target or a second part of its hull.
          for (const e of targets) {
            if (e===t || e.dead || (t.part && e.part)) continue;
            if (ports(e).some(o=>o.y<=point.y+e.r && T.distance(o,point)<=r+e.r)) {
              T.strike(s,e,b.amount*.55);
            }
          }
          T.effect(s,'dome',point.x,point.y,'#ffac22',r,s.reduced?.15:.29);
        } else if (b.burst) {
          if (b.kind==='blue') pull(s,b,88,14,dt);
          area(s,b,b.burst,b.amount*.2);
          T.effect(s,'burst',b.x,b.y,b.color,b.burst*.76,.23);
        } else if (!s.reduced) T.effect(s,'spark',point.x,point.y,b.color,12,.13);
        if (!b.pierce || t.part) return false;
      }
      return b.x>-55 && b.x<W+55 && b.y>-64 && b.y<H+60 && b.age<3.6;
    });
  }
  function update(s,dt) {
    if (s.review) return;
    if (s.story?.link?.active && s.phase==='boss') {s.ray=null;fly(s,dt);return;}
    if (T.charging(s) || ((s.suit.tech || s.suit.id==='kizaru') && s.ultimateTime)) { fly(s,dt);return; }
    s.fire-=dt;
    const fire=s.fire<=0;
    if (fire) s.fire+=s.suit.interval;
    if (s.suit.id==='kizaru' && s.power===s.suit.maxPower) {
      if (!s.skills.some(c=>c.id==='strike' && c.elapsed<.52)) guided(s,fire);
      else s.ray=null;
    } else {
      s.ray=null;
      if (fire) main(s);
    }
    fly(s,dt);
  }
  return {near,area,beam,purple,shot,pull,update,fly,guided,separation,hullMask};
})(window.IronGame);
