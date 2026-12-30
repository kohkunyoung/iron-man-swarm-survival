'use strict';
/* New pilots share the arsenal's swept collision test, not the other pilots'
   moves. The renderers read these exact launch times and points. */
window.IronGame.Roster=(function ({Data:D,Audio:A,Tactics:T,Arsenal:G}) {
  const tau=Math.PI*2,span=3.2;
  const full=()=>Math.hypot(D.WIDTH,D.HEIGHT);
  function main(s) {
    const {player:p,suit,power}=s;
    const blade=suit.id==='shanks',toy=suit.id==='shinchan';
    const art=blade?'edge':toy?'pencil':'puff';
    const colors=blade?['#ff7366','#ffd882']:toy?['#ff914d','#f9ea48','#62f7b2','#81ddff','#ef9cff']:['#62eeff','#dcfbff'];
    s.volley++;
    if (power===suit.maxPower) {
      const count=blade?2:toy?5:3;
      for(let i=0;i<count;i++) {
        const d=i-(count-1)*.5;
        const x=T.clamp(p.x+14*d,7,D.WIDTH-7);
        // Alternating paired cuts home on a narrow front. Crayons fan to
        // five targets. The air cannon pursues three lanes and splashes.
        const lane=blade?T.clamp(p.x+d*68,10,D.WIDTH-10):D.WIDTH*(i+.5)/count;
        G.shot(s,'seeker',x,p.y-28+Math.abs(d)*5,0,-990,colors[i%colors.length],
          suit.damage*(blade?7.8:toy?9.1:8.7)/count,blade?11:toy?4.8:7,
          {art,heading:0,lane,trail:[],side:d||1});
      }
    } else {
      const amount=suit.damage*D.PWR[power-1],side=s.volley%2?1:-1;
      if (blade) {
        G.shot(s,'crescent',p.x,p.y-25,0,-895,colors[s.volley%2],amount,
          13+power*3.5,{art,pierce:true,side});
      } else if (toy) {
        for(let i=0;i<power;i++) {
          const dx=11*(i-(power-1)*.5);
          G.shot(s,'toy',T.clamp(p.x+dx,6,D.WIDTH-6),p.y-21+Math.abs(dx)*.5,0,-1020,
            colors[(i+s.volley)%5],amount/power,4.4,{art,side});
        }
      } else {
        G.shot(s,'air',p.x,p.y-20,0,-841,colors[s.volley%2],amount,6+3*power,{art,side});
      }
    }
    A[suit.sound]();
  }
  function effect(s,art,x,y,size,life,extra) {
    T.effect(s,'trick',x,y,s.suit.color,size,life,{art,...extra});
  }
  function contact(s,b,t,point) {
    const blast=b.art==='rocket',air=b.art==='puff' || b.art==='cannon';
    const special=blast || b.art==='cannon';
    if (air && !t.part && !t.ground && !t.dead && b.art==='cannon') {
      t.push={x:0,y:-745};
      t.stun=Math.max(t.stun,.64);
    }
    if (!t.part && (blast || air || b.art==='pencil')) {
      // Secondary damage is for adjacent escorts only. A hit cannot echo
      // across multiple turrets into the same core.
      const r=blast?92:air?b.r*2.7:28;
      for(const e of s.enemies) {
        if (t===e || e.dead || e.y<0 || e.cloak || T.distance(e,point)>r+e.r) continue;
        T.strike(s,e,b.amount*(special?.75:.31));
      }
    }
    if (special) A.pilotCue(b.art);
    if (!s.reduced || special) effect(s,air?11:b.art==='edge'?1:b.art==='rebound'?10:6,
      point.x,point.y,special?157:36+b.r*1.3,special?.43:.15,{turn:b.side||1});
  }
  function cast(s,index) {
    const p=s.player,id=s.suit.tech[index];
    if (index===2) {
      s.player.safe=Math.max(s.player.safe,span+.35);
      s.ultimateTime=span;s.ultimateShots=0;
      T.clear(s);
      T.effect(s,'wave',p.x,p.y,s.suit.color,full()*.83,.64);
      A.power();
    } else {
      const duration={slash:.77,haki:4.5,crayon:.94,shield:5,air:.76,door:4.2}[id];
      const c={id,remaining:duration,elapsed:0,duration,pulses:0};
      s.skills.push(c);
      if (id==='door') {
        c.x=T.clamp(p.x,50,D.WIDTH-50);
        c.y=Math.max(52,p.y-89);
      }
    }
    A.pilotCue(id);
    return true;
  }
  function starPosition(s,c,i) {
    const a=c.elapsed*4.3+i*tau/4,scale=Math.min(1,c.elapsed*3.7,c.remaining*3.7);
    const r=scale*59;
    return {x:s.player.x+Math.cos(a)*r,y:s.player.y+Math.sin(a)*r};
  }
  function outlet(c) {
    return {x:D.WIDTH-c.x,y:Math.max(36,c.y-181)};
  }
  function redirect(s,c) {
    // The lower door follows the player's hand, the mirrored upper door
    // redirects fire. Only bullets crossing the aperture are intercepted.
    const dest=outlet(c);
    let count=0;
    s.bullets=s.bullets.filter(b=>{
      if(Math.abs(b.x-c.x)>36+b.r || Math.abs(b.y-c.y)>50+b.r) return true;
      if (count++<3) {
        G.shot(s,'seeker',dest.x,dest.y,0,-990,'#ff8bcc',460,9,
          {heading:0,trail:[],lane:dest.x,art:'rebound'});
        effect(s,10,b.x,b.y,46,.29);
      }
      return false;
    });
    if(count) A.pilotCue('rebound');
  }
  function skill(s,c) {
    const p=s.player,t=c.elapsed;
    switch(c.id) {
      case 'slash':
        if (!c.pulses && t>=.26) {
          c.x=p.x;c.y=p.y-22;c.width=Math.min(D.WIDTH*.48,210);c.pulses++;
          G.beam(s,c,{x:p.x,y:-32},'#ff7441',c.width,1740,0);
          s.bullets=s.bullets.filter(b=>b.y>c.y || Math.abs(b.x-c.x)>c.width/2);
          effect(s,0,c.x,c.y-39,c.width,.35);
          A.pilotCue('slice');
        }
        break;
      case 'haki':
        if (!c.pulses && t>=.24) {
          c.x=p.x;c.y=p.y;c.pulses++;
          G.area(s,p,full(),1040,1.65);T.clear(s);
          T.effect(s,'wave',p.x,p.y,'#ff4d80',full(),.7);
          A.pilotCue('roar');
        }
        break;
      case 'crayon':
        while(c.pulses<3 && t>=.34+.116*c.pulses) {
          const side=[0,-1,1][c.pulses++];
          G.shot(s,'seeker',T.clamp(p.x+side*22,9,D.WIDTH-9),p.y-32,0,-990,'#ffbb29',650,15,
            {heading:0,trail:[],lane:T.clamp(p.x+side*83,6,D.WIDTH-6),art:'rocket',side});
          A.pilotCue('zip');
        }
        break;
      case 'shield':
        for(let i=0;i<4;i++) {
          const q=starPosition(s,c,i);
          if (T.clear(s,q,19)) {
            effect(s,6,q.x,q.y,56,.24);
            A.pilotCue('pop');
          }
          if (t>=(c.pulses+1)*.16) G.area(s,q,21,189,.16);
        }
        if(t>=(c.pulses+1)*.16) c.pulses++;
        break;
      case 'air':
        if(!c.pulses && t>=.29) {
          c.pulses++;
          G.shot(s,'cannon',T.clamp(p.x+18,8,D.WIDTH-8),p.y-25,0,-920,'#75faff',1850,48,{art:'cannon',pierce:true});
          A.pilotCue('cannon');
        }
        break;
      case 'door':
        c.x=T.clamp(p.x,35,D.WIDTH-35);c.y=Math.max(53,p.y-88);
        if (t>.32 && c.remaining>.24) redirect(s,c);
        break;
    }
  }
  // The film moves up from the current pilot position, then returns to
  // the actual live position, including when the player drags mid-cast.
  function pose(s) {
    const t=span-s.ultimateTime,p=s.player;
    const ramp=Math.min(1,t/.67,s.ultimateTime/.46);
    const k=s.cutIns?Math.sin(Math.max(0,ramp)*Math.PI/2):0;
    const x=p.x+(D.WIDTH*.5-p.x)*k,y=p.y+(D.HEIGHT*.75-p.y)*k;
    return {x,y,t,k,size:D.PILOT_SIZE+k*(Math.min(260,D.WIDTH*.58)-D.PILOT_SIZE)};
  }
  function doors(s) {
    const y=D.HEIGHT*.49;
    return [{x:D.WIDTH*.15,y:y-49},{x:D.WIDTH*.85,y:y-49},{x:D.WIDTH*.5,y:y+17}];
  }
  function finale(s) {
    const {x,y,t}=pose(s),id=s.suit.id;
    if (id==='shanks') {
      const times=[.76,1.19,1.58,2.17];
      while(s.ultimateShots<4 && t>=times[s.ultimateShots]) {
        const i=s.ultimateShots++;
        const heavy=i===3,tx=D.WIDTH*[.32,.68,.5,.5][i],ty=D.HEIGHT*[.28,.31,.24,.33][i];
        G.area(s,{x:tx,y:ty},full(),heavy?5200:2160,heavy?1:.29);
        effect(s,heavy?3:1,tx,ty,D.WIDTH*(heavy?1.36:.78),heavy?.85:.4,{turn:i%2?1:-1});
        A.pilotCue(heavy?'roar':'slice');
      }
    } else if (id==='shinchan') {
      while(s.ultimateShots<16 && t>=.87+s.ultimateShots*.11) {
        const i=s.ultimateShots++,point={x,y:y-25},z={x:D.WIDTH*.5,y:-50};
        G.beam(s,point,z,'#ffeb86',D.WIDTH*.76,728,0);
        const hit=G.near(s,point);
        if(hit) effect(s,i%3?6:7,hit.x+Math.sin(i*13)*26,hit.y,125,.28,{turn:i%2?1:-1});
        if(i%4===0) A.pilotCue('burst');
      }
    } else {
      const sources=doors(s);
      while(s.ultimateShots<15 && t>=.8+s.ultimateShots*.12) {
        const n=s.ultimateShots++,q=sources[n%3];
        const dest=G.near(s,q)||{x:q.x,y:0};
        effect(s,10,q.x,q.y,102,.39,{end:{x:dest.x,y:dest.y}});
        if (n%3===2) {
          T.effect(s,'wave',dest.x,dest.y,'#76edff',n===14?full():D.WIDTH*.74,n===14?.6:.32);
          if (!s.reduced) {
            for (const e of s.enemies) {
              if (e.dead || e.cloak || e.y<0 || e===dest.target) continue;
              effect(s,11,e.x,e.y,n===14?107:69,.29);
            }
          }
        }
        G.area(s,dest,full(),n===14?2030:684,.16);
        A.pilotCue(n===14?'cannon':'rebound');
      }
    }
    if (!s.ultimateTime) T.clear(s);
  }
  return {main,contact,cast,skill,pose,starPosition,outlet,doors,finale};
})(window.IronGame);
