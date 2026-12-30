'use strict';
// The flags are drawn locally, including on systems without flag emoji fonts.
window.IronGame.Selection=(function () {
  const repeat=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('');
  const star=(x,y,r,angle=0)=>'<path transform="translate('+x+' '+y+') rotate('+angle+') scale('+r+')" d="M0 -1 .225 -.31 .951 -.309 .364 .118 .588 .809 0 .382 -.588 .809 -.364 .118 -.951 -.309 -.225 -.31Z"/>';
  /*
   * Additional flags, rasterized from flag-icons 7.5.0 (4x3).
   * The MIT License (MIT)
   *
   * Copyright (c) 2013 Panayiotis Lipiridis
   *
   * Permission is hereby granted, free of charge, to any person obtaining a copy of
   * this software and associated documentation files (the "Software"), to deal in
   * the Software without restriction, including without limitation the rights to
   * use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
   * of the Software, and to permit persons to whom the Software is furnished to do
   * so, subject to the following conditions:
   *
   * The above copyright notice and this permission notice shall be included in all
   * copies or substantial portions of the Software.
   *
   * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   * SOFTWARE.
   */
  const extras='IND GBR TUR AUS SWE BRA FRA DEU ITA ESP NLD NOR FIN POL UKR CZE SRB CHE AUT ROU SVK BEL DNK GRC PAK TWN IRN SGP IDN ARE PRK ZAF EGY CAN ARG CHL'.split(' ');
  function flag(code) {
    const n=extras.indexOf(code);
    if (n>=0) {
      return '<span class="flag extra" aria-hidden="true" style="background-position:'+20*(n%6)+'% '+20*Math.floor(n/6)+'%"></span>';
    }
    let art='';
    if (code==='USA') {
      art='<path fill="#bf143a" d="M0 0H150V100H0Z"/>'+
        repeat(6,i=>'<rect y="'+((2*i+1)*100/13)+'" width="150" height="7.7"/>')+
        '<rect width="66" height="54" fill="#213c76"/>'+
        repeat(9,i=>repeat(6-i%2,j=>star(5.5+5.5*(i%2)+j*11,4.4+i*5.6,3.5)));
    } else if (code==='KOR') {
      art='<g transform="translate(75 50) rotate(33.69)"><circle r="25" fill="#0047a0"/>'+
        '<path fill="#cd2e3a" d="M-25 0a25 25 0 0 1 50 0a12.5 12.5 0 0 0-25 0a12.5 12.5 0 0 1-25 0"/></g>';
      // The four corner trigrams, ordered from the outside in.
      for (const [x,y,bars] of [[-1,-1,'111'],[1,-1,'010'],[-1,1,'101'],[1,1,'000']]) {
        art+='<g fill="#151518" transform="translate(75 50) scale('+x+' '+y+') rotate(33.69)">'+
          repeat(3,i=>'<path transform="translate('+(50-i*6.25)+' 0)" d="'+
            (bars[i]==='1'?'M-2 -12.5h4v25h-4Z':'M-2 -12.5h4V-1h-4ZM-2 1h4v11.5h-4Z')+'"/>')+'</g>';
      }
    } else if (code==='JPN') {
      art='<circle cx="75" cy="50" r="30" fill="#bc002d"/>';
    } else if (code==='CHN') {
      art='<path fill="#e92418" d="M0 0H150V100H0Z"/><g fill="#ffde00">'+star(25,25,15)+
        [[50,10],[60,20],[60,35],[50,45]].map(([x,y])=>star(x,y,5,90+Math.atan2(25-y,25-x)*180/Math.PI)).join('')+'</g>';
    } else if (code==='RUS') {
      art='<path fill="#1248a0" d="M0 33.33H150V67H0Z"/><path fill="#d52b1e" d="M0 66.67H150V100H0Z"/>';
    } else if (code==='EUR') {
      art='<path fill="#003399" d="M0 0H150V100H0Z"/><g fill="#ffcc00">'+
        repeat(12,i=>star(75+33.33*Math.cos(i*Math.PI/6),50+33.33*Math.sin(i*Math.PI/6),6.2))+'</g>';
    } else if (code==='ISR') {
      art='<path fill="#1653a7" d="M0 8H150V22H0ZM0 78H150V92H0Z"/>'+
        '<path fill="none" stroke="#1653a7" stroke-width="3.5" d="M75 28 94 61H56ZM75 72 94 39H56Z"/>';
    }
    return '<svg class="flag" viewBox="0 0 150 100" aria-hidden="true" fill="white"><rect width="150" height="100"/>'+art+'</svg>';
  }
  function rating(count) {
    return '<svg class="rating" viewBox="0 0 100 20" aria-hidden="true">'+
      repeat(5,i=>{
        const full=i+1<=count;
        // Clip a second star to the left half without IDs shared by multiple cards.
        const half=count===i+.5 ? '<svg x="'+i*20+'" width="10" height="20" overflow="hidden" fill="#ffdb55">'+
          star(10,10.5,9.7)+'</svg>' : '';
        return '<g fill="'+(full?'#ffdb55':'#49607a')+'">'+star(10+i*20,10.5,9.7)+half+'</g>';
      })+'</svg>';
  }

  // Both rows use the actual card measurements, so pilots can be appended freely.
  function picker(track,prev,next,onChange) {
    let index=0, gesture=null, skipClick=false, wheelTime=-Infinity;
    const cards=track.children;
    function align(animated) {
      const card=cards[index];
      if (!track.clientWidth || !card) return;
      const left=card.offsetLeft+(card.offsetWidth-track.clientWidth)/2;
      const smooth=animated && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      track.scrollTo({left,behavior:smooth?'smooth':'instant'});
    }
    function show(i,animated=false) {
      index=i;
      for (let n=0;n<cards.length;n++) {
        cards[n].setAttribute('aria-pressed',String(index===n));
        cards[n].tabIndex=n===index?0:-1;
      }
      prev.disabled=index===0;
      next.disabled=index===cards.length-1;
      align(animated);
    }
    function step(delta,focus=false) {
      const i=Math.max(0,Math.min(cards.length-1,index+delta));
      if (i!==index) onChange(i);
      else align(true);
      if (focus) cards[i].focus({preventScroll:true});
    }
    prev.addEventListener('click',()=>step(-1));
    next.addEventListener('click',()=>step(1));
    track.addEventListener('wheel',e=>{
      if (e.ctrlKey || e.metaKey || Math.max(Math.abs(e.deltaX),Math.abs(e.deltaY))<2) return;
      const dir=Math.sign(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY);
      if (dir<0?index===0:index===cards.length-1) return;
      e.preventDefault();
      if (e.timeStamp-wheelTime<170) return;
      wheelTime=e.timeStamp;
      step(dir);
    },{passive:false});
    track.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary || gesture) return;
      skipClick=false;
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,origin:track.scrollLeft,dragging:false};
    });
    track.addEventListener('pointermove',e=>{
      if (!gesture || gesture.id!==e.pointerId) return;
      const dx=e.clientX-gesture.x;
      if (!gesture.dragging) {
        if (Math.abs(dx)<6 || Math.abs(dx)<Math.abs(e.clientY-gesture.y)) return;
        gesture.dragging=skipClick=true;
        track.setPointerCapture(e.pointerId);
        track.classList.add('dragging');
      }
      track.scrollLeft=gesture.origin-dx;
    });
    // Avoid a native fling swallowing the next tap after a horizontal swipe.
    track.addEventListener('touchmove',e=>{
      if (gesture?.dragging && e.cancelable && e.touches.length===1) e.preventDefault();
    },{passive:false});
    function release(e) {
      // Touch first captures the card. Its loss bubbles when the track takes over.
      if (e.type==='lostpointercapture' && e.target!==track) return;
      if (!gesture || gesture.id!==e.pointerId) return;
      const {dragging,x}=gesture;
      gesture=null;
      if (!dragging) return;
      track.classList.remove('dragging');
      const dx=x-e.clientX;
      const stride=cards.length>1?cards[1].offsetLeft-cards[0].offsetLeft:1;
      if (e.type==='pointerup' && Math.abs(dx)>18) step(Math.sign(dx)*Math.max(1,Math.round(Math.abs(dx)/stride)));
      else align(true);
    }
    for (const name of ['pointerup','pointercancel','lostpointercapture']) track.addEventListener(name,release);
    track.addEventListener('pointerleave',e=>{
      if (gesture && !gesture.dragging && e.pointerId===gesture.id) gesture=null;
    });
    track.addEventListener('click',e=>{
      if (skipClick && e.detail) { e.preventDefault();e.stopPropagation(); }
      skipClick=false;
    },true);
    return {show,step,align};
  }
  // Hand-drawn 32px silhouettes stay readable beside the input and SP cost.
  const icons={
    slash:'<path d="m2 24 11-10 2 2L30 1q-1 10-13 18l1 3-4 2-2-2-8 8z"/><path d="M1 14Q6 0 19 3 9 5 1 14" fill="#ffed85"/>',
    haki:'<path d="M1 6 11 16 16 2l5 14L31 6l-5 18H6ZM6 26h20v4H6z"/><circle cx="16" cy="19" r="3" fill="white"/>',
    gryphon:'<path d="M0 3 14 12l2-5 8 1 2 4 6 1-3 7-3-3-5 6-1 7-8-5-7 1 5-5-6-2 4-2-7-5 5 1z"/><path d="M18 11l5 1-4 2z" fill="#8f2243"/>',
    crayon:'<path d="M29 2l-2 11L11 29l-8-8L20 4z"/><path d="M17 8l8 8M7 18l8 8" stroke="#ffedb5" stroke-width="3"/>',
    shield:'<path d="M3 6 16 1 29 6Q29 25 16 31 3 25 3 6" fill="none" stroke="currentColor" stroke-width="2.2"/>'+star(16,15,10),
    rainbow:'<path d="M1 26Q16-8 31 26" fill="none" stroke="#ff7062" stroke-width="4"/><path d="M5 28Q16 3 27 28" fill="none" stroke="currentColor" stroke-width="5"/>'+star(16,20,10),
    air:'<ellipse cx="16" cy="9" rx="14" ry="6" stroke="currentColor" stroke-width="3.1" fill="none"/><path d="M4 15Q16 22 28 15L24 22Q16 27 8 22ZM10 25Q16 29 22 25l-3 6h-6z"/>',
    door:'<path d="M3 29V2h23v27h-4V6H7v23Z"/><path d="M15 8 30 2v29l-15-4Z"/><circle cx="19" cy="18" r="2" fill="white"/>',
    pocket:'<path d="M1 14h30A15 15 0 0 1 1 14Z"/><path d="M2 20Q15 15 30 20" fill="none" stroke="#ec9234" stroke-width="3"/><circle cx="16" cy="24" r="3.6" fill="#803328"/>'+star(16,7,7),
    mirror:'<path d="M16 1 30 16 16 31 2 16Z" stroke="currentColor" fill="none" stroke-width="2"/><path d="M2 9 17 14 9 19 31 22 15 17 23 12Z" fill="#fff9a1"/>'+star(22,9,6),
    strike:'<path d="M3 29 19 9l3 3Z"/><path d="m23 1 1.7 6L31 9l-6.3 2L23 18l-2-7-6.8-2L21 7Z" fill="#fffaa4"/><path d="m1 22 11-9M10 31l8-12" stroke="currentColor" stroke-width="2"/>',
    support:'<path d="M10 19 26 3l4-1-2 7-14 14zm-4-4 11 11-2.5 2L4 17zm2 7 2 2-6 6-3-1z"/><path d="M1 14Q8 4 18 5Q6 9 1 14" fill="#fff9ae"/>',
    flare:'<path d="m16 0 3 11L29 5l-6 10 9 3-10 2 5 10-11-7-10 7 4-10-10-2 9-3L3 5l10 6Z"/><circle cx="16" cy="17" r="5.4" fill="#ffb726"/><circle cx="16" cy="17" r="3"/>',
    repel:'<circle cx="16" cy="16" r="8.8"/><circle cx="16" cy="16" r="13.7" fill="none" stroke="currentColor" stroke-dasharray="13 4" stroke-width="2"/><circle cx="18" cy="18" r="5" fill="#ff9188"/>',
    vortex:'<path d="M30 12C21-6 1 6 7 19 6 10 20 4 30 12M3 6C-7 23 10 36 21 25 12 30 3 18 3 6M15 30c19 0 20-24 4-21 9 3 9 15-4 21"/><circle cx="16" cy="16" r="5"/>',
    lance:'<path d="m0 28 10-14 1 6L26 1l-2 7 7-2-17 17h6L4 32l4-9z"/><path d="M4 18 8 4l8 4M17 27l11-11v9" fill="none" stroke="currentColor" stroke-width="2"/>',
    domain:'<path d="M0 16Q16-5 32 16 16 37 0 16Zm6 0Q16 30 26 16 16 2 6 16Z" fill-rule="evenodd"/><circle cx="16" cy="16" r="6.3"/><circle cx="18" cy="14" r="3" fill="#3d75ed"/><path d="M16 2v4m0 20v4M6 4l2 4m16 16 2 4M6 28l2-4M24 8l2-4" stroke="currentColor" stroke-width="2.5"/>'
  };
  function icon(id,pilot) {
    const key=id==='ultimate'?(window.IronGame.Data.SUITS[pilot]?.tech?.[2] || (pilot==='gojo'?'domain':'flare')):id;
    return '<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">'+icons[key]+'</svg>';
  }
  // One mark per franchise, including unreleased members of the roster.
  const emblems={
    'One Piece':'<circle r="16.5" fill="#101525" stroke="#ffcf5c" stroke-width="1.8"/>'+
      '<path d="M-11-8 11 10M-11 10 11-8" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'+
      '<path d="M-6 5V11Q0 15 6 11V5" fill="white" stroke="#161522" stroke-width="1.5"/>'+
      '<path d="M-2 6V12M2 6V12M-6 9H6" stroke="#161522"/>'+
      '<ellipse rx="9" ry="8" fill="#fff" stroke="#15111b" stroke-width="1.4"/>'+
      '<path d="M-9-4Q-9-13 0-13T9-4Z" fill="#ffc942" stroke="#271521"/>'+
      '<path d="M-9-6H9" stroke="#e13224" stroke-width="3.5"/>'+
      '<path d="M-13-4H13" stroke="#ffd959" stroke-width="2.6" stroke-linecap="round"/>'+
      '<g fill="#131420"><circle cx="-4" cy=".7" r="2.65"/><circle cx="4" cy=".7" r="2.65"/><circle cy="4.4" r="1.2"/></g>',
    'Jujutsu Kaisen':'<circle r="16" fill="#190d3b" stroke="#e3b4ff" stroke-width="2"/>'+
      '<path d="M-15 -2Q-2 -17 14 1Q0 16 -15 -2ZM-8 8L-4 13M0 10V15M8 7L5 12" fill="none" stroke="#d8c4ff" stroke-width="2"/>'+
      '<circle r="6.6" fill="#72ffff"/><circle r="3"/><circle r="1.9" cx="3" cy="-3" fill="white"/>',
    'Crayon Shin-chan':'<circle r="16" fill="#ce303b" stroke="#fff471" stroke-width="2"/><g fill="#ffe76e">'+star(1,0,14)+'</g><path d="M-10 0-3-4 1 0 6-6 11-1" fill="none" stroke="#371c43" stroke-width="3"/>',
    Doraemon:'<circle r="16" fill="#0078b9" stroke="#9ff3ff" stroke-width="2"/><circle r="11" fill="#ffe136" stroke="#713c21" stroke-width="1.7"/><path d="M-11-3H11M0 1v10" stroke="#532516" stroke-width="2.4"/><circle cy="3" r="3.6" fill="#50201a"/>'
  };
  function insignia(suit) {
    return '<span class="origin"><svg viewBox="-18 -18 36 36" aria-hidden="true">'+emblems[suit.origin]+'</svg>'+
      suit.origin+'</span>';
  }
  function admiral(suit) {
    const emblem=suit.id==='akainu'
      ? '<path fill="currentColor" d="M32 3 48 24 50 15Q68 44 44 56L30 61 16 55Q1 44 13 23L18 32 27 19Z"/>'+
        '<path fill="#892d27" d="M25 56 19 45 31 24 35 36 41 31 45 48 39 56 33 43Z"/><path fill="#ffe7a5" d="M25 56 32 39 39 56 32 60Z"/>'
      : '<g stroke="currentColor" fill="none" stroke-width="3.6" stroke-linejoin="round">'+
        repeat(6,i=>'<path transform="rotate('+60*i+' 32 32)" d="M32 32V2M23 8 32 17 41 8M26 20 32 26 38 20"/>')+
        '</g><path fill="white" d="m32 23 8 5v8l-8 5-8-5v-8z"/>';
    return '<span class="profile admiral"><small>ADMIRAL</small>'+
      '<svg aria-hidden="true" viewBox="0 0 64 64">'+emblem+'</svg>'+
      '<b>'+suit.alias+'</b></span>';
  }
  function card(suit,src,D) {
    const k=suit.id==='kizaru';
    function stat(title,value,pct,tone) {
      return '<span class="meter"><span>'+title+'</span><b>'+value+'</b><i style="--value:'+Math.min(100,pct)+'%;--hue:'+tone+'"></i></span>';
    }
    const portrait='<span class="portrait"><img alt="" draggable="false" src="'+src+'">'+insignia(suit)+
      '<strong>'+suit.call+'<small>'+suit.trait+'</small></strong></span>';
    if (!D.SUITS[suit.id]) return portrait+admiral(suit);
    const dmg=suit.damage*D.PWR[0],rate=1/suit.interval;
    const trait=suit.style || (k?'Piercing beams':'Slow field · '+Math.round(D.INFINITY_SLOW*100)+'%');
    return portrait+
      '<span class="profile"><span class="loadout">'+trait+'</span>'+
      stat('Power',Math.round(dmg),dmg/1.5,'#ff904d')+stat('Rate',+rate.toFixed(1)+'/s',rate*10,'#4feeff')+
      stat('Critical',Math.round(D.CRIT_CHANCE*100)+'%',D.CRIT_CHANCE*100,'#ffdb60')+
      '<span class="loadout-icons">'+D.actions(suit).map((skill,i)=>
        '<span style="--key:'+skill.color+'" title="'+suit.skills[i]+'"><b>'+skill.label+'</b>'+icon(skill.id,suit.id)+'<small>'+skill.cost+'</small></span>'
      ).join('')+'</span><span class="cost-hint">SP COST</span></span>';
  }
  return {flag,rating,picker,icon,card};
})();
