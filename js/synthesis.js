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
  return {title,defeat};
})();
