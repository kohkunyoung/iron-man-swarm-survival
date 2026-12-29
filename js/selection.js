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
  return {flag,rating,picker};
})();
