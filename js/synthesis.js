'use strict';
// Local Web Audio buffer factories. Timing is in seconds and all tails in
// the title score wrap around the buffer boundary, including the delay taps.
window.IronGame.Synthesis=(function() {
  const sr=24000, tau=Math.PI*2;
  function render(ctx,seconds,loop,compose) {
    const n=Math.round(sr*seconds), buffer=ctx.createBuffer(2,n,sr);
    const l=buffer.getChannelData(0), r=buffer.getChannelData(1);
    let rand=21617;
    function noise() {
      rand=(Math.imul(rand,1664525)+1013904223)>>>0;
      return rand/2147483648-1;
    }
    function layer(at,len,gain,pan,voice) {
      const start=Math.round(at*sr);
      const count=Math.min(Math.round(len*sr),loop?n:n-start);
      for (let i=0;i<count;i++) {
        const u=(start+i)%n;
        const fade=Math.min(1,i/48,(count-i)/120);
        const v=gain*fade*voice(i/sr,i/count);
        l[u]+=v*(1-pan);r[u]+=v*(1+pan);
      }
    }
    // Swept filtered noise, optionally with a second high-pass pole.
    function air(at,len,level,pan,hz,end,rumble=0) {
      let low=0,base=0;
      layer(at,len,level,pan,(t,u)=>{
        low+=Math.min(.95,(hz+(end-hz)*u)*tau/sr)*(noise()-low);
        base+=rumble*(low-base);
        return (low-base)*(1-u)**2;
      });
    }
    function tone(at,len,level,pan,hz,end,decay=4) {
      let phase=0;
      layer(at,len,level,pan,(t,u)=>{
        phase+=tau*(end+(hz-end)*(1-u)**3)/sr;
        return Math.sin(phase)*Math.exp(-u*decay);
      });
    }
    compose(layer,air,tone);
    for (let i=0;i<n;i++) {
      l[i]=Math.tanh(l[i]);r[i]=Math.tanh(r[i]);
    }
    return buffer;
  }
  // Local fallback for browsers unable to decode the orchestral MP3.
  // Generated in the same pass as the recording, including the rallentando.
  function anthem(ctx) {
    const [seconds,notes]=window.IronGame.AnthemNotes;
    return render(ctx,seconds,true,(layer,air,tone)=>{
      for (const [at,dur,n,velocity,bass] of notes) {
        const hz=440*2**((n-69)/12), w=tau*hz;
        const start=at/100, length=dur/100;
        if (bass) {
          tone(start,length,.17*velocity/105,-.11,hz,hz,1.1);
          tone(start,length,.07,.13,hz*2,hz*2,1.6);
        } else {
          layer(start,length,.18*velocity/105,.08,(t,u)=>{
            const f=w*t+.035*Math.sin(t*31);
            return Math.min(1,t*46,(1-u)*9)*(Math.sin(f)+.36*Math.sin(2*f)+.19*Math.sin(3*f)+.5*Math.sin(f/2));
          });
          tone(start+.026,length,.06,-.22,hz*.997,hz*.997,1.3);
        }
      }
    });
  }
  function title(ctx) {
    // Original eight-bar 120 BPM score: pulse bass, stereo plucks and drums.
    return render(ctx,16,true,(layer,air,tone)=>{
      const pitch=m=>440*2**((m-69)/12);
      const chords=[[38,57,62,65],[38,60,64,69],[34,57,62,65],[36,55,60,64],
        [38,57,65,69],[41,60,65,67],[34,57,62,65],[33,55,61,64]];
      chords.forEach(([root,...notes],bar)=>{
        const base=bar*2;
        notes.forEach((m,j)=>{
          const f=tau*pitch(m);
          layer(base,2.36,.037,(j-1)*.46,(t,u)=>Math.sin(Math.PI*u)*
            (Math.sin(f*t)+.7*Math.sin(f*t*1.003)+.27*Math.sin(2*f*t)));
        });
        [0,3,4,6,8,11,14].forEach((beat,i)=>{
          const f=tau*pitch(root+(i===3?12:i===5?7:0));
          layer(base+beat/8,.27,.16,0,(t,u)=>(1-u)**2*(Math.sin(f*t)+.44*Math.sin(f*t*2)+.18*Math.sin(f*t*3)));
        });
        for (const [i,j] of [0,2,1,2,0,1,2,1].entries()) {
          const at=base+i/4, f=tau*pitch(notes[j]+(bar>=4 && i%3===0?12:0));
          const pluck=(t,u)=>Math.exp(-u*6)*Math.sin(f*t+.62*Math.exp(-u*11)*Math.sin(2*f*t));
          layer(at,.48,.078,i%2?.32:-.32,pluck);
          layer(at+.375,.5,.027,i%2?-.58:.58,pluck);
          air(at+.125,.08,.045,i%2?.3:-.3,6000,2800,.46);
        }
        for (const t of [0,.75,1,1.75]) {
          tone(base+t,.24,.31,0,139,38,5);
          air(base+t,.03,.11,0,3100,600);
        }
        for (const t of [.5,1.5]) {
          air(base+t,.21,.18,0,4800,650,.09);
          tone(base+t,.15,.11,0,221,132);
        }
      });
    });
  }
  function defeat(ctx,id) {
    return render(ctx,2.24,false,(layer,air,tone)=>{
      function boom(at,depth,gain) {
        tone(at,.68,.52*gain,0,depth*2.4,depth);
        air(at,.72,1.08*gain,0,1100,86);
        air(at,.12,.39*gain,.08,6600,1100,.21);
      }
      function metal(at,base,pan) {
        [1,1.47,2.91,4.3].forEach(k=>tone(at,.48,.084,pan,k*base,k*base*.67,5));
        air(at,.16,.33,pan,3900,1300,.14);
      }
      switch (id) {
        case 'usa_abrams':
          metal(0,184,-.21);boom(.105,54,1.15);
          metal(.34,261,.39);metal(.58,128,-.4);boom(.78,46,.82);
          for (let i=0;i<18;i++) air(.8+i*.068,.09,.22,Math.sin(i)*.6,6000,400,.2);
          metal(1.23,116,.12);boom(1.54,42,1.36);
          break;
        case 'usa_ford':
          boom(.105,39,.9);
          for (let i=0;i<7;i++) metal(.26+i*.11,95+i*13,.46-i*.15);
          air(.58,1.53,.69,-.19,2300,250,.03);
          tone(.79,1.38,.46,.06,76,30,2);
          for (let i=0;i<32;i++) tone(.81+i*.04,.077,.074,.41*Math.sin(i),190+i%7*32,620+i%5*83);
          boom(1.54,33,1.11);air(1.68,.56,.65,.31,3500,300,.08);
          break;
        case 'usa_raider':
          air(0,1.78,.43,.21,5500,120,.14);
          for (const f of [1490,1513,2860]) tone(0,1.4,.058,-.35,f,120,2);
          boom(.34,88,.96);metal(.78,415,.31);
          air(1.03,1.18,.65,-.48,5900,130,.1);
          boom(1.54,61,1.25);air(1.56,.36,.71,.42,8100,530,.22);
          break;
        case 'usa_f47':
          for (const [i,t] of [.105,.34,.58,.78,1.03,1.23].entries()) {
            boom(t,89-i*7,.57+i*.07);
            tone(t,.31,.13,i%2?.44:-.44,721+i*86,64);
          }
          tone(.22,1.93,.27,0,51,29,1);
          tone(.65,.87,.17,0,155,1480,1.4);
          boom(1.54,37,1.55);
          tone(1.54,.68,.32,0,285,32,3);
          air(1.6,.64,.77,0,6800,150);
          break;
      }
    });
  }
  // Each sector uses an original four-bar loop. Echoes wrap across the seam.
  const charts={
    ARMY:{bpm:106,beats:16,roots:[35,35,38,33],bass:[0,3,6,8,12,14],snare:[4,12,14,15],theme:[0,7,3,2]},
    NAVY:{bpm:88,beats:12,roots:[33,29,36,31],bass:[0,6,9],snare:[6],theme:[12,7,14,15]},
    'AIR FORCE':{bpm:143,beats:16,roots:[40,36,43,38],bass:[0,4,7,10,12],snare:[4,12],theme:[7,12,15,19,14,12,7,3]},
    FINAL:{bpm:158,beats:16,roots:[32,33,29,31],bass:[0,2,3,6,8,10,13,14],snare:[4,7,12],theme:[0,1,12,7,6,3,0,7]}
  };
  function sector(ctx,key) {
    const {bpm,beats,roots,bass,snare,theme}=charts[key];
    const tick=15/bpm, bar=beats*tick;
    const sea=key==='NAVY', final=key==='FINAL', march=key==='ARMY';
    const pitch=m=>440*2**((m-69)/12);
    return render(ctx,4*bar,true,(layer,air,tone)=>{
      roots.forEach((root,k)=>{
        const at=k*bar;
        for (const i of bass) {
          const hz=pitch(root+(i===14?7:0)), start=at+i*tick;
          layer(start,tick*(sea?5:2.3),.17,0,(t,u)=>{
            const a=hz*tau*t;
            return (1-u)**2*(Math.sin(a)+.55*Math.sin(a*2)+(final?.53:.17)*Math.sin(a*3));
          });
          if (i%4===0 || final || sea) tone(start,.21,.33,0,144,42,5);
        }
        for (const i of snare) {
          const start=at+i*tick;
          if (march) air(start-.033,.085,.09,-.24,4400,780,.06);
          air(start,sea?.42:.19,i%4?.13:.22,.1,3600,600,.09);
          tone(start,.16,.12,.08,241,128,5);
        }
        for (let i=1;i<beats;i+=2) air(at+i*tick,.086,.061,i%4===1?.32:-.32,5100,2200,.65);
        for (const dir of [-1,1]) {
          const f=tau*pitch(root+(dir<0?19:24));
          layer(at,bar*1.21,sea?.059:.033,dir*.48,(t,u)=>Math.sin(Math.PI*u)*
            (Math.sin(f*t)+.56*Math.sin(1.005*f*t)));
        }
        theme.forEach((step,i)=>{
          const start=at+i*bar/theme.length;
          const f=tau*pitch(root+step+(march?12:24));
          const note=(t,u)=>Math.exp(-u*5)*Math.sin(f*t+(sea?.18:final?2:1)*(1-u)*Math.sin(f*t*2));
          layer(start,sea?1.2:.39,march?.132:.086,i%2?.23:-.23,note);
          layer(start+tick*3,sea?1.5:.46,.028,i%2?-.55:.55,note);
        });
      });
    });
  }

  function approach(ctx,id,duration) {
    return render(ctx,duration,false,(layer,air,tone)=>{
      const motor=(at,len,hz,level,pan,rate)=>{
        let phase=0;
        layer(at,len,level,pan,(t,u)=>{
          phase+=tau*hz*(1+.16*Math.sin(u*3.2)+.017*Math.cos(t*7))/sr;
          return Math.sin(Math.PI*u)**.5*(.71+.28*Math.sin(t*rate))*
            (Math.sin(phase)+.51*Math.sin(phase*2)+.32*Math.sin(phase*3.03));
        });
      };
      if (id==='sub' || id==='usa_sub') {
        // A reflected sonar pulse followed by the pressure hull creak,
        // ballast release, bubbles and the bow lifting out of the sea.
        motor(0,duration,38,.38,0,9);
        for (let i=0;i<3;i++) {
          const at=(.03+i*.18)*duration,p=i%2?.27:-.27;
          tone(at,.75,.14,p,995,958,4);
          tone(at+.102,.84,.055,-p,972,933,5);
          tone(at+.06,.59,.13,-p,116,51,2.8);
        }
        const t=.35*duration;
        tone(t,1.27,.19,-.13,177,71,2);
        tone(t+.08,1.36,.14,.19,339,88,3);
        for(let i=0;i<16;i++) {
          const hit=t+i*.074;
          air(hit,.6,.28,.43*Math.sin(i),2000+i*106,410,.022);
          tone(hit,.105,.051,.53*Math.cos(i),237+47*(i%7),774+89*(i%4),4);
        }
        air(duration*.53,duration*.46,1.33,0,242,65);
        tone(duration*.53,.69,.38,0,153,45,3.6);
      } else if (id==='jet' || id==='rotor') {
        const wing=id==='jet';
        motor(0,duration,wing?83:51,.29,-.09,wing?8:94);
        motor(duration*.2,duration*.78,wing?114:80,.22,.27,wing?13:88);
        for(let i=0;i<10;i++) {
          const t=duration*(.04+.062*i);
          air(t,.48,.28,(i-5)*.12,wing?4100:1130,119,.046);
          if (!wing) tone(t,.23,.23,0,135,44,2);
        }
        if (wing) {
          tone(.05,duration*.54,.055,-.24,925,187,1.6);
          air(duration*.34,duration*.64,.89,.16,1200,104);
        }
      } else if (id==='usa_abrams') {
        motor(0,3.2,46,.37,-.08,49);
        motor(.21,2.93,69,.19,.14,51);
        for (let i=0;i<32;i++) {
          const t=i*.093, p=i%2?.46:-.46;
          air(t,.135,.31,p,2850,370,.05);
          tone(t,.14,.16,p,505+i%3*30,163,6);
          if (i%4===0) tone(t,.43,.35,0,104,32,4);
        }
        air(2.83,.37,.47,0,1560,120);
      } else if (id==='usa_ford') {
        motor(0,3.91,34,.37,0,8);
        for (const p of [-.4,.4]) {
          tone(.54+p*.35,2.45,.16,p,62,121,1.7);
          tone(1.22,2.36,.11,p,198,128+p*5,2.2);
          for (let i=0;i<9;i++) {
            const t=1.23+i*.174+p*.12;
            air(t,1.21,.43,p,950+i*340,170,.016);
            air(t,.66,.76,p,245,65);
          }
        }
        tone(1.4,1.47,.55,0,132,33,4);
        air(3.13,.86,.45,0,4800,670);
      } else {
        // A low pass, a descending whistle and a rolling series of impacts.
        motor(.02,1.46,64,.36,0,8);
        air(.36,1.05,.61,0,1400,164);
        for (const [i,p] of [0,-.55,.23,.61,-.26].entries()) {
          const at=.59+.085*i, hit=2+.19*i;
          tone(at,hit-at,.076,p,2280+p*410,276,1.1);
          air(at,hit-at,.17,p,3900,310,.22);
          tone(hit,1.38,.51,p,164-i*8,29,4.2);
          air(hit,1.5,.74,p,5100,122);
          air(hit,2.18,1.21,p,350,53);
        }
        motor(2.59,2.91,57,.32,0,12);
        motor(2.88,2.62,88,.19,-.22,7);
        for (let i=0;i<6;i++) air(2.9+i*.34,1.36,.49,.16,540,180);
      }
    });
  }
  // Continuous energy beam. Whole cycles close the phase at the loop seam.
  // Only the turbulent air fades across the seam, never the beam itself.
  function guidedBeam(ctx) {
    const n=3*sr, buffer=ctx.createBuffer(1,n,sr), out=buffer.getChannelData(0);
    let seed=38291, high=0, low=0;
    for (let i=0;i<n;i++) {
      const a=tau*i/n;
      const drift=1.4*Math.sin(5*a)+.6*Math.sin(13*a);
      const field=468*a+drift+.48*Math.sin(79*a);
      const arc=2*field+1.7*Math.sin(963*a+.7*Math.sin(19*a))+.41*Math.sin(197*a);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      high+=.74*(seed/2147483648-1-high);
      low+=.16*(high-low);
      const hiss=(high-low)*Math.min(1,i/180,(n-i)/180);
      out[i]=Math.tanh(.27*Math.sin(field)+.27*Math.sin(arc)+.16*Math.sin(4*field+.87*Math.sin(arc))
        +.088*Math.sin(3386*a+2.7*Math.sin(548*a+drift))+.43*hiss);
    }
    return buffer;
  }
  function rotor(ctx) {
    // Sixteen blade passes per second, slightly staggered between channels.
    return render(ctx,2,true,(layer,air,tone)=>{
      layer(0,2,.082,0,t=>Math.sin(tau*79*t)+.27*Math.sin(tau*416*t));
      for (let i=0;i<32;i++) {
        const at=i/16, pan=.27*Math.sin(tau*at);
        tone(at,.082,i%4?.094:.14,pan,121,52,2);
        air(at,.082,.14,pan,1320,110,.006);
      }
    });
  }
  function brakeRotor(ctx) {
    return render(ctx,1.35,false,(layer,air,tone)=>{
      // Integrate falling rpm: increasingly widely spaced blade passes up to lock.
      for(let i=0;i<6;i++) {
        const at=.75*(1-Math.sqrt(1-i/6));
        const pitch=1-at/.87;
        tone(at,.112,.49,pitch*.35,142*pitch,51,2.7);
        air(at,.134,.72,-pitch*.35,1840*pitch,138,.009);
      }
      layer(0,.75,.16,0,(t,u)=>Math.sin(tau*(455*t-281*t*t))*(1-u*u));
      air(.18,.57,.45,-.1,4110,450,.19);
      for (const hz of [1273,1850,2641]) tone(.62,.19,.106,.1,hz,hz*.65,5);
      air(.625,.25,.67,.1,2700,180);
      tone(.63,.36,.58,0,156,49);
    });
  }
  function abrams(ctx) {
    return render(ctx,1.96,false,(layer,air,tone)=>{
      // Muzzle crack, pressure front, carriage recoil, then scattered field returns.
      air(0,.085,2.5,.05,12000,1100,.033);
      air(.006,.44,2.9,0,2100,94);
      tone(.003,.38,1.08,.02,152,44,3.6);
      tone(.021,.58,.54,-.02,89,35,4.8);
      for(const at of [.086,.186]) {
        air(at,.146,.61,.22,3750,460,.065);
        for(const f of [356,674,1102]) tone(at,.145,.13,.17,f,f*.78,6);
      }
      for(let i=0;i<15;i++) {
        const at=.102+.047*i+.021*Math.sin(13*i), pan=.68*Math.sin(i*4);
        air(at,1.14,.54*Math.exp(-i*.145),pan,920-i*48,79,.011);
      }
    });
  }
  return {title,anthem,defeat,sector,approach,guidedBeam,rotor,brakeRotor,abrams};
})();
