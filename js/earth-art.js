/* Portrait aperture, in logical pixels. Foreground arcs, moving hardware and
   collision cues are driven by the simulation, including at half playback. */
'use strict';
window.IronGame.EarthArt=(function({Data:D,Stages,Renderer,Trident,Globe,EarthStory:Story,EarthFlight:F}){
  const {PI,sin,cos,abs,hypot,min,max,floor}=Math,tau=PI*2;
  const sat=n=>min(1,max(n,0)),mix=(a,b,u)=>a+(b-a)*u,sm=u=>sat(u)**2*(3-2*sat(u));
  const step=(u,a,b)=>sm((u-a)/(b-a)),fract=n=>n-floor(n);
  const cream='#fff1d5',gold='#ffc476',blue='#89e9ff',mint='#9bffdc',red='#ff647f',ink='#061221';
  const actors=['mira','reed','lin','anna','pilot'];
  const hue={pilot:gold,reed:'#97d2ff',anna:'#d2c2fe',lin:'#8fffe0',mira:'#ffa76f',musk:'#ffe09c',wire:'#ffac7e'};
  const art=id=>Stages.hull(id);
  const planes=['usa_raptor','link_j20','felon','trident'];
  const setRects=[
    [88,1,232,402],[402,133,447,149],[908,0,284,403],
    [47,450,320,321],[390,402,467,392],[859,415,375,376],
    [23,795,363,405],[425,800,402,412],[836,822,393,344]
  ];
  const hardware=[
    [63,0,322,416],[424,18,412,396],[856,2,387,403],
    [0,483,417,225],[422,526,416,187],[842,411,411,400],
    [33,823,366,398],[423,826,403,391],[846,833,403,376]
  ];
  const wingRects=[
    [12,0,392,412],[421,0,409,413],[844,0,402,416],
    [2,422,415,405],[418,422,417,409],[838,422,414,412],
    [52,843,324,400],[422,837,413,405],[842,841,403,407]
  ];
  // F-22, J-20, Su-57, Unison, then deck, relay and hangar guns.
  const rackRects=[
    [74,31,233,311],[462,26,162,317],[823,20,163,327],[1143,18,249,331],
    [61,467,264,149],[414,382,259,303],[766,388,278,296],[1148,376,238,312],
    [64,730,254,323],[407,732,273,303],[755,727,299,325],[1101,728,327,317]
  ];
  const launchRects=[
    [105,91,70,455],[347,19,86,531],[601,22,68,528],
    [790,228,181,274],[1020,74,241,451],[1318,143,154,382],
    [84,733,103,108],[254,707,166,141],[446,680,218,188],
    [668,662,242,210],[911,627,279,252],[1191,600,345,311]
  ];
  const sprayRects=[
    [132,2,206,408],[480,1,300,411],[890,2,309,402],
    [7,599,402,207],[417,414,419,397],[858,414,388,392],
    [63,818,280,429],[414,825,428,408],[907,815,282,429]
  ];
  const docks=[
    [8,139,398,149],[434,155,382,123],[844,56,404,292],
    [20,428,378,363],[428,544,397,126],[843,465,404,281],
    [20,820,371,396],[397,863,436,287],[834,926,420,172]
  ];
  const squall=[
    [58,73,300,326],[396,0,395,410],[791,0,463,417],
    [0,438,406,305],[412,444,419,292],[836,435,418,308],
    [68,773,223,459],[426,751,346,493],[788,746,466,508]
  ];
  const skiffs=[
    [78,26,280,336],[464,25,328,336],[929,24,209,338],
    [24,381,382,394],[415,382,424,379],[839,381,387,389],
    [46,808,350,378],[461,789,329,404],[855,796,369,385]
  ];
  const palette={squall:['eSquall',squall],skiff:['eSkiffs',skiffs],docks:['eDocks',docks],spray:['eSpray',sprayRects],launch:['eIgnition',launchRects],rack:['eRack',rackRects],fleet:['eFleet',setRects],link:['eLink',hardware],wing:['eWings',wingRects]};
  let texture;
  const tiles=new Map(),masks=new WeakMap();
  function prime() {
    if(!texture){texture=new Image();texture.src=Globe.texture;}
    const pending=texture;
    if(!pending.decode)return Promise.resolve();
    return pending.decode().catch(err=>{
      // A cancelled or damaged decode must not poison every retry.
      if(pending===texture)texture=null;
      throw err;
    });
  }
  function tile(key,k) {
    const name=key+k;
    if(!tiles.has(name)) {
      const [id,list]=palette[key],r=list[k];
      const c=document.createElement('canvas');
      c.width=r[2];c.height=r[3];c.getContext('2d').drawImage(art(id),...r,0,0,c.width,c.height);
      tiles.set(name,c);
    }
    return tiles.get(name);
  }
  // One opaque plate and one joined airframe, sized for the *current*
  // viewport. Never keep full atlas copies for inactive chapters.
  let plate,joined,backdrop;
  function trim(wanted) {
    if(plate && !wanted.has(plate.key))plate=null;
    if(backdrop && !wanted.has(backdrop.key))backdrop=null;
    if(!wanted.has('trident'))joined=null;
    for(const [key,[sheet]] of Object.entries(palette))if(!wanted.has(sheet))
      for(const name of tiles.keys())if(name.startsWith(key))tiles.delete(name);
  }
  function release(){tiles.clear();texture=plate=backdrop=joined=null;}
  function rect(g,x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h);}
  function path(g,pts,col,w=1,fill=false){
    g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    if(fill){g.closePath();g.fillStyle=col;g.fill();}
    else{g.strokeStyle=col;g.lineWidth=w;g.stroke();}
  }
  function line(g,x,y,X,Y,col,w=1){path(g,[x,y,X,Y],col,w);}
  function disk(g,x,y,r,col,wy=1){
    if(r<=0)return;
    g.fillStyle=col;g.beginPath();g.ellipse(x,y,r,r*wy,0,0,tau);g.fill();
  }
  function ring(g,x,y,r,col,w=1,start=0,end=tau) {
    if(r<=0)return;
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(x,y,r,start,end);g.stroke();
  }
  function halo(g,x,y,r,col,a=1,sy=1){
    if(a<=0||r<=0)return;
    g.save();g.translate(x,y);g.scale(1,sy);
    g.globalAlpha*=sat(a);g.globalCompositeOperation='lighter';
    const grd=g.createRadialGradient(0,0,0,0,0,r);
    grd.addColorStop(0,col);grd.addColorStop(.32,col+'61');grd.addColorStop(1,col+'00');
    rect(g,-r,-r,2*r,2*r,grd);g.restore();
  }
  function star(g,x,y,r,col,a=1){
    halo(g,x,y,r,col,a);halo(g,x,y,r*2,col,a*.7,.043);
    g.save();g.globalAlpha*=sat(a);
    for(let k=0;k<2;k++){line(g,x-r*(.75-k*.7),y-r*k*.59,x+r*(.75-k*.7),y+r*k*.59,cream,k?1:1.76);}
    disk(g,x,y,r*.084,'#fff');g.restore();
  }
  function fade(g,y,h,col=ink,alpha=.92,reverse=false){
    const grd=g.createLinearGradient(0,y,0,y+h);
    grd.addColorStop(reverse?0:1,col);grd.addColorStop(reverse?1:0,col+'00');
    g.save();g.globalAlpha*=sat(alpha);rect(g,0,y,420,h,grd);g.restore();
  }
  function font(px,face='head') {
    return face==='mono'?'bold '+px+'px "Rift Hangul",ui-monospace,monospace':
      face==='copy'?'600 '+px+'px "Rift Hangul",system-ui,sans-serif':face==='body'?'700 '+px+'px "Rift Hangul",Rajdhani,system-ui,sans-serif':
        px+'px "Rift Hangul","Russo One","Arial Black",sans-serif';
  }
  function type(g,str,x,y,size=16,col=cream,align='center',face='head',width=396){
    g.font=font(size,face);g.textAlign=align;g.textBaseline='middle';
    g.fillStyle=col;g.fillText(str,x,y,width);
  }
  // Preserve authored lines (including the blank lines in the letter).
  // Among layouts with the fewest lines, balance widths and prefer pauses.
  // Keep a counter with its number and avoid splitting phrases like 할 수 있다.
  function wrap(g,words,width,px,face='copy'){
    g.font=font(px,face);
    const rows=[];
    for(const para of words.split('\n')){
      if(g.measureText(para).width<=width){rows.push(para);continue;}
      const list=para.split(/ +/),n=list.length,best=Array(n+1);
      best[n]={count:0,cost:0};
      for(let i=n-1;i>=0;i--){
        let line='';
        for(let j=i+1;j<=n;j++){
          line+=(j>i+1?' ':'')+list[j-1];
          const used=g.measureText(line).width;
          if(used>width && j>i+1)break;
          const count=best[j].count+1;
          let cost=best[j].cost+(1-used/width)**2;
          if(j<n){
            if(/[.!?…]$/.test(line))cost-=.14;
            else if(line.endsWith(','))cost-=.055;
            if(/^(한|두|세|네|첫|몇|그|이|저|수|할|내)$/.test(list[j-1]) ||
               /^(수|건|게|걸|때|데|줄도|뒤|중에)$/.test(list[j]))cost+=.28;
          }
          if(!best[i] || count<best[i].count || (count===best[i].count && cost<best[i].cost))
            best[i]={count,cost,line,next:j};
        }
      }
      for(let i=0;i<n;i=best[i].next)rows.push(best[i].line);
    }
    return rows;
  }
  function plaque(g,x,y,w,h,col='#0a1930e6',rim='#99cbdb52'){
    path(g,[x,y+8,x+8,y,x+w,y,x+w,y+h-7,x+w-7,y+h,x,y+h],col,0,true);
    path(g,[x,y+h,x,y+8,x+8,y,x+w,y],rim,1.2);
    path(g,[x+w,y+h-7,x+w-7,y+h,x+w-38,y+h],rim,1.2);
  }
  function label(g,x,y,words,col=cream,px=12){
    g.font=font(px,'mono');
    const w=Math.min(398,g.measureText(words).width+16);
    x=min(max(w/2+4,x),416-w/2);
    rect(g,x-w/2,y-px*.8,w,px*1.65,'#071327ed');
    type(g,words,x,y+1,px,col,'center','mono',w-8);
  }
  function draw(g,img,x,y,w,h,angle=0,a=1,flip=false) {
    if(!img||a<=0||!w)return;
    h=h||w*img.height/img.width;
    g.save();g.translate(x,y);if(angle)g.rotate(angle);if(flip)g.scale(-1,1);
    g.globalAlpha*=sat(a);g.drawImage(img,-w/2,-h/2,w,h);g.restore();
  }
  function part(g,key,k,x,y,w,h,angle=0,a=1,flip=false){
    // Most moving parts don't require a damage mask. Draw them directly
    // out of the decoded sheet instead of allocating a second canvas each.
    if(a<=0 || !w)return;
    const [id,list]=palette[key],img=art(id);
    if(!img)return;
    const [sx,sy,sw,sh]=list[k];
    h=h||w*sh/sw;
    g.save();g.translate(x,y);if(angle)g.rotate(angle);if(flip)g.scale(-1,1);
    g.globalAlpha*=sat(a);
    g.drawImage(img,sx,sy,sw,sh,-w/2,-h/2,w,h);g.restore();
  }
  function silhouette(img) {
    if(!masks.has(img)) {
      const c=document.createElement('canvas');
      c.width=img.width;c.height=img.height;const m=c.getContext('2d');
      m.drawImage(img,0,0);m.globalCompositeOperation='source-in';
      rect(m,0,0,c.width,c.height,'#fff0cd');masks.set(img,c);
    }
    return masks.get(img);
  }
  function panel(g,key,k,x=0,y=-50,w=420,h=840){
    // Keep a single, already cropped still for a locked camera. A pan,
    // tilt or close-up samples the original art, without rounding motion.
    const img=art(key),sx=512*k+3;
    if(x===0 && w===420 && h===840 && Number.isInteger(y) && y<=0 && y>=-100) {
      const m=g.getTransform(),u=g.canvas.width/420;
      if(!m.b && !m.c && !m.e && !m.f && abs(m.a-u)<.001 && abs(m.d-u)<.001) {
        if(!backdrop || backdrop.key!==key || backdrop.img!==img || backdrop.k!==k ||
           backdrop.u!==u || backdrop.y!==y) {
          const c=document.createElement('canvas');
          c.width=g.canvas.width;c.height=g.canvas.height;
          c.getContext('2d').drawImage(img,sx,4,506,1016,0,y*u,c.width,h*u);
          backdrop={key,img,k,u,y,c};
        }
        g.save();g.resetTransform();g.drawImage(backdrop.c,0,0);g.restore();
        return;
      }
    }
    g.drawImage(img,sx,4,506,1016,x,y,w,h);
  }
  function motes(g,t,col,n=23,rate=28,drift=9,scale=1){
    for(let i=0;i<n;i++) {
      const k=(1.075+cos(i*95)*.55);
      const x=434*fract(i*.618+drift*t*k/430)-6,y=753*fract(i*.4281+t*k*rate/753)-6;
      const r=(.69+.39*sin(t*2+i))*k*scale;
      line(g,x,y,x+drift*.024*k,y+rate*.024*k,col,r);
    }
  }
  // Rasterize the opaque scenery and its grading once, retaining the
  // sub-pixel layer above it (falling snow, dust, stars, sparks). Keep
  // camera moves in world coordinates for nested cinematic shots.
  function scenery(g,key,k,x,y,w,h,shade) {
    const matrix=g.getTransform(),u=g.canvas.width/420;
    if(matrix.b || matrix.c || matrix.e || matrix.f || abs(matrix.a-u)>.001 || abs(matrix.d-u)>.001){
      if(k<0)draw(g,art(key),x+w/2,y+h/2,w,h);
      else panel(g,key,k,x,y,w,h);
      rect(g,0,0,420,740,shade);
      return;
    }
    if(plate?.key!==key || plate.k!==k || plate.u!==u){
      const c=document.createElement('canvas');
      c.width=Math.ceil(w*u);c.height=Math.ceil(h*u);
      const p=c.getContext('2d',{alpha:false});
      if(k<0)p.drawImage(art(key),0,0,c.width,c.height);
      else panel(p,key,k,0,0,c.width,c.height);
      rect(p,0,0,c.width,c.height,shade);
      plate={key,k,u,c};
    }
    g.save();g.resetTransform();
    g.drawImage(plate.c,Math.round(x*u),Math.round(y*u));
    g.restore();
  }
  function background(g,area,t,quiet=false) {
    const slow=quiet?.25:1;
    if(area==='mine') {
      scenery(g,'eArcadia',1,-18,-71+21*sin(t*.19),456,913,'#170d2255');
      for(const x of [29,391]){
        line(g,x,0,x,740,'#21182f',5);
        line(g,x-1,0,x-1,740,'#bf896e',1.7);
        for(let i=0;i<10;i++) {
          const y=(i*80+t*29*slow)%800;
          rect(g,x-4,y,8,12,'#141c32');rect(g,x-3,y,6,3,gold);
        }
      }
      motes(g,t,'#ffa15a91',32,-37,4);
    } else if(area==='orbit'||area==='escape'||area==='space') {
      const id=area==='orbit'?'usa_terminator':'usa_orbit';
      scenery(g,id,-1,-73+25*sin(t*.17),-67+25*sin(t*.13),566,884,'#080b2058');
      motes(g,t,'#bbddff9c',57,area==='escape'?60:11);
    } else {
      const i=area==='east'?1:area==='polar'?2:0;
      const speed=area==='joint'?.17:.24;
      scenery(g,'eFields',i,-48+28*sin(t*.111),-141+135*sin(t*speed-.6),516,1031,i===2?'#050a227d':'#010d225f');
      if(i===2)motes(g,t,'#e2f5ffbb',65,69,-25);
      else for(let j=0;j<50;j++){
        const x=fract(j*.624+t*.007*j%3*.01)*423;
        const y=740*fract(j*.3184+.117*sin(t*speed-.6));
        const k=abs(sin(j*77+t*2.1));
        if(k>.68)line(g,x,y,x+8*k,y-2*k,'#fff8e567',1.15);
      }
    }
  }
  function flame(g,x,y,r,len,t,col=blue,a=1) {
    g.save();g.translate(x,y);g.globalAlpha*=sat(a);
    const h=len*(.87+.08*sin(t*75)+.055*cos(t*51));
    const fill=g.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,'#fffbe9');fill.addColorStop(.22,col);fill.addColorStop(1,col+'00');
    path(g,[-r,0,-r*.89,h*.29,0,h,r*.83,h*.3,r,0],fill,0,true);
    path(g,[-r*.6,0,0,h*.45,r*.6,0],'#fff',0,true);
    halo(g,0,0,2.86*r,col,.51,.63);g.restore();
  }
  function rocket(g,x,y,h,t,engine=0,angle=0,light=1) {
    g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha*=sat(light);
    const a=art('usa_starship'),w=h*.375;
    if(engine)for(const d of [-1,0,1])flame(g,h*.033*d,h*.435,h*.018,h*engine*(.68+.24*!d),t+d,'#6cd6ff');
    g.drawImage(a,0,0,288,768,-w/2,-h/2,w,h);
    if(engine)halo(g,0,h*.44,w*.42,'#85ddff',.55);
    g.restore();
  }
  function tug(g,x,y,w,t,a=0,power=1){
    g.save();g.translate(x,y);g.rotate(a);
    if(power)flame(g,0,w*.75,w*.108,w*.91*power,t,'#ffaf45');
    part(g,'fleet',0,0,0,w);
    halo(g,0,w*.715,w*.35,gold,.41*power);g.restore();
  }
  function pulse(g,x,y,r,t,col=gold,u=0) {
    g.save();g.translate(x,y);
    disk(g,0,0,r*.99,'#0212256e');ring(g,0,0,r,col+'87',1.7);
    for(let i=0;i<4;i++){
      const a=i*PI/2+t*.72;
      ring(g,0,0,r+4,col,3.9,a-.18,a+.18);
      path(g,[cos(a-.15)*r,sin(a-.15)*r,cos(a)*(r-8),sin(a)*(r-8),cos(a+.15)*r,sin(a+.15)*r],col,1.8);
    }
    const p=fract(t*.88);
    g.globalAlpha*=1-p;ring(g,0,0,r+22*p,col,1.6);
    g.restore();if(u)ring(g,x,y,r-3,mint,5,-PI/2,tau*sat(u)-PI/2);
  }
  function cable(g,a,z,t,col,slack=0,power=1) {
    const d=hypot(z.x-a.x,z.y-a.y);
    if(d<1)return;
    const len=min(46,slack),cx=(a.x+z.x)*.5,cy=(a.y+z.y)*.5+len;
    g.save();g.globalAlpha*=sat(power);
    for(const [c,l] of [['#081423',5.1],[col,2.1],['#fff6da',.7]]) {
      g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo(cx,cy,z.x,z.y);
      g.lineWidth=l;g.strokeStyle=c;g.stroke();
    }
    for(let j=0;j<3;j++){
      const u=fract(t*1.12+j/3);
      const x=mix(a.x,z.x,u),y=mix(a.y,z.y,u)+2*u*(1-u)*len;
      disk(g,x,y,2.3,'#fff8e8');
    }
    halo(g,a.x,a.y,14,col,.7);halo(g,z.x,z.y,17,col,.84);g.restore();
  }
  // Landmarks in original cel coordinates. A closed mouth, teeth and the
  // lip contour are drawn separately over the cheek. RMS is sampled at 24 Hz.
  const face=[
    [[215,176,14,.04,188,119,232,127],[501,189,16,-.15,462,135,524,125],
      [802,231,18,-.01],[1159,168,19,-.04,1121,118,1176,118]],
    [[80,484,12,.04,106,422],[451,482,19,-.29,413,428,470,411],
      [801,524,20,-.03],[1126,464,27,-.17,1083,413,1147,404]],
    [[232,813,16,.17,212,741,259,760],[505,839,16,-.19,460,773,533,761],
      [805,866,19,-.05],[1120,804,25,0,1077,742,1151,740]],
    [[140,1106,24,-.25,101,1059,153,1037],[488,1113,23,-.23,434,1056,502,1040],
      [808,1157,23,-.15],[1106,1113,27,-.26,1059,1064,1121,1046]],
    [[225,262,35,-.31],[705,232,25,-.07,661,156,735,141],
      [1240,284,28,.1,1185,199,1255,196],[266,818,28,-.09],
      [857,714,38,-.37,795,652,860,619],[1257,728,43,-.32]]
  ];
  const skin=[
    ['#eea579','#f7b981','#d37d61','#ffc48c'],['#965138','#a85f45','#8d4631','#b9714d'],
    ['#f2ae89','#f3b489','#df976e','#f1ae86'],['#df9074','#e8987c','#d4846b','#e9a082'],
    ['#eda566','#eda969','#f6b06c','#8e533e','#ffbd7c','#eda363']
  ];
  function mouth(g,row,k,t,env) {
    const [x,y,w,a,lx,ly,rx,ry]=face[row][k],man=row===4,complexion=skin[row][k];
    g.save();g.translate(x,y);g.rotate(a);
    const open=man?[1,2,4].includes(k):k===1;
    const high=man&&k===4;
    if(open) {
      g.save();
      // Close the jaw during rests without moving the painted head.
      const height=w*(high?.91:k===1&&man?.63:.77);
      const scale=high?1:.96;
      const shade=g.createRadialGradient(0,0,w*.88*scale,0,0,w*1.44);
      shade.addColorStop(0,complexion);shade.addColorStop(1,complexion+'00');
      g.scale(1,(height+7)/w);disk(g,0,0,w*1.44,shade);g.restore();
    }
    if(open || env>.1) {
      const round=sin(30*t+.6)>0,rx=w*(round?.76:1.01),h=powMouth(env)*w*(high?.78:man?.56:.53);
      const smile=(k===3&&!man||k===5||k===0&&man)?w*.19:0;
      g.beginPath();g.moveTo(-rx,-smile);
      g.quadraticCurveTo(-rx*.3,-h*.87,rx*.25,-h*.75);
      g.quadraticCurveTo(rx*.68,-h*.56,rx,-smile);
      g.quadraticCurveTo(rx*.26,h*1.6,-rx,-smile);
      g.closePath();g.fillStyle='#421a22';g.fill();
      g.lineWidth=man?2.4:1.5;g.strokeStyle='#371421';g.stroke();
      if(h>3){
        g.save();g.clip();disk(g,0,h*1.08,rx*.68,'#b74c48',.61*h/(rx*.68));
        if(env>.38)disk(g,1,-h*.74,rx*.91,'#fff1d6',.32*h/(rx*.91));
        g.restore();
      }
      line(g,-w*.22,h+.11*w,w*.36,h+.09*w,man?'#ae583e':'#bf5d52',man?2:1.4);
    }
    g.restore();
    const blink=Math.max(0,1-abs(fract((t+.83+row*.34)/3.34)-.5)*30);
    if(lx && blink>.05)for(const [ex,ey] of [[lx,ly],[rx,ry]]) {
      if(!ex)continue;
      const size=(man?16:13)*(ex===rx&&k===0?.68:1);
      g.save();g.translate(ex,ey);g.rotate(a);g.globalAlpha*=blink;
      disk(g,0,0,size*1.16,man?'#9e4727':complexion,.58);
      g.beginPath();g.moveTo(-size,1);g.quadraticCurveTo(0,7,size,0);
      g.strokeStyle='#321724';g.lineWidth=2.85;g.stroke();g.restore();
    }
    if(row===0&&k===3) {
      const f=fract(t*.41);
      disk(g,1110,136+64*f,2.13,'#ffefd7b8',1.83);
      ring(g,1110,136+64*f,2.4,'#9c6d57b5',.87,0,PI);
    }
  }
  const powMouth=u=>u<.11?0:.13+.87*sat(u);
  // A small change of expression with a pause at each punctuation mark.
  // Written exchanges and the end of a held shot stay at rest.
  function envelope(q,t,active=true) {
    if(!active||!q?.cue||t<=0)return 0;
    const run=Math.min(q.end-q.start-.44,Story.readTime(q.words)-.51);
    if(t>=run)return 0;
    const syllables=q.syllables||(q.syllables=q.words.replace(/\s/g,'').replace(/([.?!,])/g,'$1 '));
    const at=syllables.length*t/run,c=syllables[floor(at)];
    if(!c || /[.?!, ]/.test(c))return 0;
    const openness=.44+.35*(c.charCodeAt(0)%8)/7;
    return openness*(.31+.69*sin(PI*fract(at)))*step(t,0,.11)*step(run-t,0,.15);
  }
  function actor(g,who,k,x,baseline,width,t,env=0,entry=1,roll=0) {
    const i=actors.indexOf(who);if(i<0||entry<=0)return;
    const pilot=i===4,img=art(pilot?'eLead':'eDispatch'),size=pilot?512:313.5;
    const sx=(k%(pilot?3:4))*size,sy=(pilot?floor(k/3):i)*size;
    const f=width/size,beat=.67*sin(t*2.2)+.33*sin(t*4.51);
    g.save();g.translate(x+(i%2?-1:1)*(1-entry)*53,baseline+(1-entry)*17+beat*2.4+env*1.2);
    g.rotate(roll+.006*beat);g.scale(f,f);g.translate(-size*.5-sx,-size-sy);
    g.globalAlpha*=sat(entry);
    g.drawImage(img,sx+1,sy+2,size-2,size-6,sx+1,sy+2,size-2,size-6);
    mouth(g,i,k,t,env);
    if(pilot && k===1)star(g,656,162,27,gold,.3+.38*env);
    if(i===2 && k===1)star(g,487,775,11,cream,.36*(.5+.5*sin(t*3)));
    g.restore();
  }
  // Pacific-centered projection. Launch arcs, incomplete observations and
  // rescue routes all share this basis. No lines originate at observer states.
  const ports=[[-99,39],[114,35],[92,60],[171,31]];
  const mapXY=(p,w,h)=>[w*(fract((p[0]-7)/360)),h*(86-p[1])/150];
  const routes=[[1,0,-37],[2,0,-47],[0,1,25],[0,2,14]];
  function globe(g,x,y,w,h,t,style,amount=1,record=0){
    if(!texture?.naturalWidth)return;
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.translate(x,y);
    const i=texture,dx=187/360,fy=4/180,fh=150/180;
    g.drawImage(i,i.width*dx,i.height*fy,i.width*(1-dx),i.height*fh,0,0,w*(1-dx)+.5,h);
    g.drawImage(i,0,i.height*fy,i.width*dx,i.height*fh,w*(1-dx),0,w*dx,h);
    rect(g,0,0,w,h,'#04112d66');
    for(let j=0;j<13;j++)line(g,w*j/12,0,w*j/12,h,'#abf2ff24',.8);
    for(let j=0;j<6;j++)line(g,0,h*j/6,w,h*j/6,'#abf2ff24',.7);
    const geo=p=>mapXY(p,w,h),p=ports.map(geo),a=p[3];
    const cur=(from,to,bend,u,col,dotted=false) => {
      if(u<=0)return;
      // The flare and the tip share the same parametric parabola. Use
      // its exact prefix, so a partial route doesn't drift ahead of the
      // marker. A single stroke also keeps the ground line continuous.
      const dx=to[0]-from[0],dy=to[1]-from[1],height=4*bend*h/238;
      const x=from[0]+u*dx,y=from[1]+u*(dy+height*(1-u));
      g.save();g.lineCap='round';g.beginPath();
      if(dotted){
        // Estimated tracks stay dashed. Keep gaps aligned in time,
        // including a partial final segment, even while the target turns.
        for(let i=3;i<=42 && i-1<42*u;i+=3){
          const a=(i-1)/42,z=min(u,i/42);
          g.moveTo(from[0]+dx*a,from[1]+a*(dy+height*(1-a)));
          g.lineTo(from[0]+dx*z,from[1]+z*(dy+height*(1-z)));
        }
      }else{
        g.moveTo(...from);
        g.quadraticCurveTo(from[0]+u*dx/2,from[1]+u*(dy+height)/2,x,y);
      }
      g.lineWidth=3.9;g.strokeStyle='#0313279c';g.stroke();
      g.lineWidth=dotted?1.8:1.9;g.strokeStyle=col;g.stroke();
      if(!dotted)disk(g,x,y,2.75,col);
      g.restore();
    };
    const civil=style==='civil',locks=style==='bend',guess=style==='guess';
    if(style==='launch'||civil||locks){
      for(let j=0;j<4;j++){
        if(style==='launch' && j>=record)continue;
        const [from,to,bend]=routes[j];
        const q=locks?sat(amount*3.15-j*.73):0;
        const target=p[to].map((v,k)=>mix(v,a[k],q));
        const col=civil?j%2?mint:gold:locks?red:'#ff5360';
        const u=locks?1:style==='launch' && j<record-2?1:sat(amount*1.47-(civil?j:j%2)*.14);
        if(locks && j===3)continue;
        cur(p[from],target,bend,u,col);
        if(u>.3)for(let k=0;k<(civil?1:3);k++){
          const v=fract(t*(.124+.017*j)+k*.115+j*.3)*u;
          const px=mix(p[from][0],target[0],v),py=mix(p[from][1],target[1],v)+4*v*(1-v)*bend*h/238;
          halo(g,px,py,10,col,.79);disk(g,px,py,1.82,cream);
        }
      }
    }
    if(guess || style==='raw'){
      for(let j=0;j<3;j++){
        const q=[a[0]+19*cos(j*2.1)*w/386,a[1]+(-6+22*sin(j*2.1))*h/180];
        cur(a,q,j-4,1,cream);
        if(guess && record<j+1)cur(q,p[j],[-20,17,-24][j],sat(amount)*(1-sat(record-j)),'#ff8594',true);
      }
    }
    if(style==='joint')for(let j=0;j<3;j++)cur(p[j],a,-11-5*j,amount,blue);
    for(let j=0;j<3;j++){
      const [ax,ay]=p[j];
      ring(g,ax,ay,5,cream,1.3);
      disk(g,ax,ay,2.7,j===1?gold:blue);
      if(w>195)label(g,ax,ay+(j===2?-14:16),['US','CN','RU'][j],cream,10.5);
    }
    if(!civil && style!=='launch') {
      const col=style==='joint'?mint:style==='quiet'?blue:gold;
      star(g,...a,9,col,.83);ring(g,...a,7+8*fract(t*.64),col,1);
    }
    if(civil) {
      const [mx,my]=geo([-157,21]);
      star(g,mx,my,12,gold);
      label(g,mx,my+28,'HNL',cream,11);
    }
    g.restore();
  }
  function dawn(g,x,y,w,t,count=4,angle=0) {
    g.save();g.translate(x,y);g.rotate(angle);
    part(g,'fleet',3,0,0,w);
    for(let i=0;i<4;i++) {
      const closed=sat(count-i),angle=PI*.25+i*PI*.5;
      const pos=w*(.48+.135*(1-closed));
      g.save();g.rotate(angle);g.translate(pos,0);
      line(g,-w*.196,0,-w*.024,0,'#11192b',w*.063);
      rect(g,-w*.172,-w*.037,w*.155,w*.074,'#e8ddd2');
      rect(g,-w*.162,-w*.037,w*.019,w*.074,'#ad6b33');
      rect(g,-w*.041,-w*.018,w*.024,w*.035,closed>.95?mint:gold);
      if(closed>.95)halo(g,-w*.047,0,w*.078,mint,.76);
      g.restore();
    }
    halo(g,0,0,w*.26,blue,.36+.14*sin(3*t));
    ring(g,0,0,w*.163,'#97f7ff8e',w*.018,t,t+2.6);g.restore();
  }
  function hatch(g,x,y,w,t,open=1) {
    g.save();g.translate(x,y);g.rotate(t*.28);
    part(g,'link',7,0,0,w);
    ring(g,0,0,w*.25,open?blue:gold,1.5,-2.7,tau*open-2.7);
    halo(g,0,0,w*.42,open?blue:gold,.74);g.restore();
  }
  function burn(g,x,y,t,size=1){
    if(t<0 || t>.91)return;
    const u=t/.91;
    g.save();g.globalAlpha*=sat(1-u);
    halo(g,x,y,size*78,gold,.86);ring(g,x,y,(u**.52)*size*84,cream,1.8*(1-u));
    for(let j=0;j<24;j++){
      const q=(u**.68)*size*(32+(j*271)%67),a=j*2.39;
      const px=x+q*cos(a),py=y+q*sin(a)+23*u*u*size;
      line(g,px,py,px+sin(a*3)*7*size,py+cos(a*3)*6*size,j%2?cream:gold,1+j%3);
    }
    Stages.strip(g,0,u,x,y,115*size);
    g.restore();
  }
  function deck(g,x,y,t,launch=false) {
    g.save();g.translate(x,y+2*sin(t*1.5));
    for(const d of [-1,1]){
      for(let j=0;j<12;j++){
        const q=fract(t*.266+j/12);
        line(g,d*(54+134*q),42+31*q,d*(91+118*q),31+45*q,'#c1efff7b',.9+j%2);
      }
    }
    draw(g,art('usa_ford'),0,-19,397,231);
    for(let i=0;i<9;i++) {
      const q=fract(t*.76+i/9);
      for(const d of [-1,1])disk(g,d*(24+36*q),14+23*q,1.4,launch&&q<.76?mint:gold);
    }
    g.restore();
  }
  function drone(g,m,x,y,w,t,bank=0,alpha=1,flash=0,kick=0) {
    const img=tile('wing',m),h=w*img.height/img.width;
    g.save();g.translate(x,y);g.rotate(bank);g.globalAlpha*=alpha;
    const m2=m%3;
    if(m<6) {
      g.save();g.rotate(PI);
      for(const d of [-1,1])flame(g,w*d*[.09,.063,.079][m2],h*.355,w*.05,w*.39,t+d,['#8caaff',gold,'#f9acff'][m2]);
      g.restore();
    }
    draw(g,img,0,0,w,h);
    if(flash>0)draw(g,silhouette(img),0,0,w,h,0,.84*flash/D.HIT_TIME);
    if(kick>0)star(g,0,w*.43,15,red,sat(kick/.11));
    g.restore();
  }
  function retrieval(g,e,s) {
    const k=e.model,i=k%3,t=s.time,w=e.w,img=tile('skiff',k),h=w*img.height/img.width;
    const r=e.reel,tip=e.nozzle;
    g.save();g.translate(e.x,e.y);g.rotate(e.bank);
    g.save();g.rotate(PI);
    const spread=[.10,.12,.148,.096,.079,.109][k];
    for(const d of [-1,1])flame(g,d*w*spread,h*.417,w*.044,h*(.16+.05*sin(t*9)),
      t+2*d,[blue,gold,'#e3a2ff'][i],.82);
    g.restore();
    draw(g,img,0,0,w,h);
    if(e.flash>0)draw(g,silhouette(img),0,0,w,h,0,.72*e.flash/D.HIT_TIME);
    if(e.kick>0)star(g,0,tip,19,red,sat(e.kick/.11));
    else if(!e.rail && !e.breakOff && e.timer>0 && e.timer<.36 && (!r || e.age<1.23))halo(g,0,tip,14,red,.78);
    if(e.rail && !e.breakOff)ring(g,0,0,w*.64,'#86dfff9b',1.45,-PI/2,-PI/2+tau*sat(e.rack/.81));
    g.restore();
    if(!r || e.breakOff || e.gone)return;
    const a=e.muzzle;
    if(!a)return;
    if(!r.sent && e.age>1){
      const v=step(e.age,1,1.92);
      g.save();g.globalAlpha*=v;
      g.setLineDash([4,6]);line(g,a.x,a.y,s.feed.x,s.feed.y,'#ffac69',1.7);g.restore();
      halo(g,a.x,a.y,8+v*16,red,v);
      ring(g,s.feed.x,s.feed.y,34-16*v,gold,1.4);
    }
    if(r.sent && r.reach>0){
      const u=r.reach,sz=[29,23,30][i]*sm(u*4);
      const angle=i===0?t*2.6:r.angle;
      cable(g,a,r,t,red,16*(1-u));
      halo(g,r.x,r.y,23,red,.41);
      part(g,'skiff',6+i,r.x,r.y,sz,sz,angle);
      if(r.attached) {
        const x=r.jointX,y=r.jointY;
        ring(g,s.feed.x,s.feed.y,sz*.59,red,2);
        halo(g,x,y,25,blue,.6);
        pulse(g,x,y,21,t,mint);
        path(g,[x-7,y,x,y-7,x+7,y,x,y+7,x-7,y],cream,2.3);
      }
    }
  }
  function installation(g,s){
    const p=s.pad,{x,y,model,arms}=p,t=s.time;
    if(model===6)part(g,'fleet',6,x,y+26,132,66);
    else part(g,'wing',model,x,y,model===7?156:173);
    const h=y+p.dy;
    // Both actuators slide on the same rail. When an end loses power
    // its winding goes dark and the surviving piece glides over the bus.
    for(const d of [-1,1]){
      line(g,x-36,h+d*5,x+36,h+d*5,'#0e1d32',5);
      line(g,x-36,h+d*5,x+36,h+d*5,'#8c97a1',1.6);
    }
    for(const e of arms){
      const u=e.dead?t-e.offline:0;
      if(e.dead){
        part(g,'rack',11,e.x,e.y-4,38,32,e.side*.34);
        if(u<1.12)burn(g,e.x,e.y-6,u,.49);
      }else{
        const a=e.bank,gun=e.muzzle||{x:e.x,y:e.y+15};
        g.save();g.translate(e.x,e.y);g.rotate(a);
        const tip=15-17*e.kick;
        disk(g,0,0,14,'#0c182a');ring(g,0,0,13,'#8598af',1.5);
        part(g,'rack',model+2,0,tip-15,25,31);
        if(e.flash)halo(g,0,0,27,cream,sat(e.flash/D.HIT_TIME));
        for(const d of [-1,1])disk(g,d*8,-6,1.7,e.charge>.3?red:blue);
        g.restore();
        if(e.kick>0)star(g,gun.x,gun.y,26,model===8?blue:red,e.kick*5);
        if(e.charge>0){
          const len=24*e.charge;
          line(g,gun.x,gun.y,gun.x-len*sin(a),gun.y+len*cos(a),red,1.8);
          halo(g,gun.x,gun.y,14+5*sin(t*26),red,.9*e.charge);
        }
      }
      const bx=x+e.side*28-24;
      rect(g,bx-2,h-47,52,7,'#031323');
      rect(g,bx,h-45,48*(e.dead?1:e.hp/e.maximum),3,e.dead?'#505f74':gold);
    }
  }
  function hostile(g,e,s){
    if(e.y< -62 || e.y>790 || e.age<0)return;
    const t=s.time;
    if(e.orbit)return retrieval(g,e,s);
    if(e.path==='pad')return; // The installation draws both actuators.
    if(e.path==='wreck'){
      const w=e.size||57;
      part(g,'link',8,e.x,e.y,w,w*.94,e.bank);
      if(e.flash)halo(g,e.x,e.y,28,cream,.63);
      return;
    }
    const launch=e.path==='deck'?step(e.age,-.18,.62)*(1-(e.stow||0)):1;
    if(e.path==='deck' && e.age<.56){
      const u=e.age/.56;
      for(const d of [-1,1]){
        const x=e.x+d*e.w*.088;
        line(g,x,e.y-e.w*.22,210+d*6,173,'#d8f8ff96',3*(1-u));
        halo(g,210+d*9,182,23,blue,(1-u)*.66);
      }
    }
    if(e.fade>0 || e.path==='leader' && e.slot===0){
      g.save();g.translate(e.x,e.y);g.rotate(e.bank);
      g.globalAlpha*=e.fade||.69;
      const wing=e.w*.29;
      for(const d of [-1,1]){
        const x=d*wing;
        line(g,x,-e.w*.99,x,-e.w*.11,'#ddf5ffc0',1.6);
        for(let j=0;j<3;j++){
          const k=fract(4*t+.37*j+e.slot*.163);
          line(g,x-d*5*k,-k*e.w,x,-k*e.w+4,'#ccd9e766',2.5);
        }
      }
      g.restore();
    }
    if(e.rail&&e.rack>0){
      if(e.muzzle && !e.released && e.rack<.46 && !e.cloak)halo(g,e.muzzle.x,e.muzzle.y,14,red,.65);
      const q=e.rack/.79;
      ring(g,e.x,e.y,e.w*.58,'#91f6ff9a',1.9,-PI*.5,-PI*.5+tau*q);
    }
    drone(g,e.model,e.x,e.y,e.w*(.26+.74*launch),t,e.bank,1-.76*(e.fade||0),e.flash,e.kick);
    if(!(e.stow || ((e.path==='deck'||e.path==='pass')&&!e.burst)) && e.timer>0 && e.timer<.34 && (!e.rail || e.path==='flock' && s.count && e.slot%2 && s.fan.y>350) && !e.cloak && e.muzzle)
      halo(g,e.muzzle.x,e.muzzle.y,13,red,.64);
    if(e.path==='leader')label(g,e.x,e.y-61,['US','CN','RU'][e.slot]+'   /   편대장',gold);
  }
  function fields(g,s) {
    for(const f of s.fields){
      const {age,delay,duration,r}=f,ice=f.type==='ice';
      const hot=age>=delay && age<delay+duration,u=sat(age/delay);
      const lit=hot?red:ice?'#95e5ff':cream;
      const lingering=age>=delay+duration;
      const fade=1-step(age,delay+duration,delay+duration+.42);
      g.save();g.lineJoin='round';g.globalAlpha*=fade;
      const along=(col,w)=>{
        g.beginPath();
        for(const p of f.path)g.lineTo(p.x,p.y);
        g.strokeStyle=col;g.lineWidth=w;g.stroke();
      };
      along(hot?'#ff204f8a':ice?'#609cbb3c':'#8ddff223',r*2);
      if(hot){
        along('#ff254d',r*.79);
        along('#fff4df',3);
      } else if(!lingering){
        g.save();g.setLineDash([5,10]);g.lineDashOffset=-35*age;
        along(u>.78?'#ff9696':'#deeeffaa',u>.78?2.6:1.5);g.restore();
      }
      const n=f.vent?8:ice?6:7;
      for(let i=0;i<n;i++){
        const frac=(i+.44)/n;
        const p=F.fieldPoint(f,frac);
        const q=F.fieldPoint(f,frac+.01),angle=-Math.atan2(q.x-p.x,q.y-p.y);
        const k=step(u,frac*.33,frac*.33+.165);
        if(!k)continue;
        const offset=age-delay;
        g.save();g.translate(p.x,p.y);g.rotate(angle);
        if(ice){
          const z=step(offset,-.11,.056),fall=step(offset,.13,.55);
          const rise=(1-fall)*z;
          const jitter=sin(i*1.73+age*17);
          const span=2*r+8+z*18;
          if(!z)part(g,'spray',3,0,0,2*r+9,(14+4*jitter)*k,(i%2?1:-1)*.33,.82*k);
          else {
            part(g,'spray',4,2*jitter,-9*rise,span,span*z,.07*jitter,rise);
            if(fall)part(g,'spray',5,2*jitter,-25*fall,span*1.24,span,.52*fall,fall*.94);
          }
          if(!hot&&!lingering) {
            const x=(i%2?1:-1)*(r*.62+2*jitter);
            line(g,x,-2,x,-.71*u*r,lit,1.23);
            disk(g,x,-.71*u*r,1.3,cream);
          }
        } else {
          const sign=f.side,h=hypot(f.z.x-f.a.x,f.z.y-f.a.y)/n*1.32;
          const flip=sign<0;
          const v=fract(age*1.86+i*.71),w=22+10*u;
          const kind=lingering?2:hot?1:u>.49 && v>.5?1:0;
          if(s.area==='escape'){
            for(let j=0;j<3;j++){
              const y=h*(fract(1.73*age+.473*j+.304*i)-.5),x=sign*(j*3+r-2);
              line(g,x,y,x-sign*2,y-13,hot?cream:blue,1.68);
            }
          } else if(lingering || hot || !s.reduced){
            part(g,'spray',kind,sign*(r*.7+9*+hot),5*v,w*(kind===2?1.9:1.21),h,.04*sin(i*3),k*(hot?.89:.72),flip);
          }
          line(g,-sign*r*.69,-h*.39,-sign*r*.67,h*.38,lit,hot?2.5:1.22);
        }
        if(!hot&&!lingering && i%2) {
          const w=u>.73?7:5;
          path(g,[-w,-6,0,1,w,-6],u>.76?red:cream,2);
        }
        g.restore();
      }
      if(ice && f.vent && !hot && !lingering){
        // Follow the ejecting pod, then leave the trail it wrote behind it.
        const p=F.fieldPoint(f,step(u,0,.44));
        if(u<.78){
          part(g,'spray',8,p.x,p.y,13,23,-age*8,1-step(u,.46,.78));
          halo(g,p.x,p.y,13,blue,.66);
        }
      }
      if(!ice && !hot && !lingering && u<.95){
        part(g,'spray',6,f.a.x,f.a.y,21,31,.13*f.side,step(u,0,.22));
        const p=F.fieldPoint(f,step(u,0,.48));
        halo(g,p.x,p.y,18,cream,.75,1.54);
      }
      g.restore();
    }
  }
  function pods(g,b,a,t){
    if(!a.pods)return;
    const p=b.parts[2];
    for(const o of a.pods){
      if(o.arm<.02 || !o.tip)continue;
      const {x,y,angle,arm,kick,d,tip,charge}=o;
      if(!o.cut && !b.cloak && arm<.97){
        line(g,p.x,p.y,x,y,'#08243b',3.2);
        line(g,p.x,p.y,x,y,'#abdfffcb',1.3);
        const q=fract(t*3);
        halo(g,mix(p.x,x,q),mix(p.y,y,q),6,blue,.83);
      }
      const w=[23,27,23][a.method]*arm;
      if(o.aim && charge){
        const v=step(charge,0,.76);
        g.save();
        g.setLineDash([5,11]);g.lineDashOffset=-36*t;
        line(g,tip.x,tip.y,mix(tip.x,o.aim.x,v),mix(tip.y,o.aim.y,v),'#ffbf9eb1',1.24);
        g.restore();
        const px=o.aim.x,py=o.aim.y;
        if(charge>.48)path(g,[px-5,py-6,px,py,px+5,py-6],red,1.85);
      }
      g.save();g.translate(x,y);g.rotate(angle);
      halo(g,0,-w*.38,11*arm,blue,.78*arm);
      part(g,'spray',6+a.method,0,-kick*14,w,null,0,arm);
      g.restore();
      if(charge)halo(g,tip.x,tip.y,11+5*charge,red,charge);
      if(kick>0&&!o.cut)star(g,tip.x,tip.y,22,'#ffb796',kick*5.6);
    }
  }
  function fan(g,a){
    if(!a.drones.length)return;
    for(const d of a.drones){
      if(!d?.active || !d.u)continue;
      const {x,y,angle,charge,kick,u,tip}=d;
      if(u<.89)line(g,d.slotX,d.slotY,x,y,'#9bffe3be',1.3);
      if(charge>.45){
        const q=charge-.45;
        line(g,tip.x,tip.y,mix(tip.x,d.target,q*.48),mix(tip.y,582,q*.48),'#ffc799bd',1.28);
      }
      const w=u*32;
      part(g,'spray',7,x,y-kick*24,w,w*.97,angle,sat(u*2));
      if(charge)halo(g,tip.x,tip.y,13,red,charge*.97);
      if(kick>0)star(g,tip.x,tip.y,19,'#ffb48d',kick*5.1);
    }
  }
  function insignia(g,w,h){
    // Keep the donor markings on three different panels after lockdown.
    g.save();g.scale(w/382.2,h/273);
    for(const [x,y,c,i] of [[-112,-10,'#8d2120',1],[111,-9,'#15355c',0],[-27,-91,'#b1373a',2]]){
      g.save();g.translate(x,y);g.rotate(i===1?-.28:i===0?.28:0);
      if(i!==2){
        rect(g,-12,-1.9,24,3.8,i?gold:cream);rect(g,-12,-1.2,24,2.4,c);
        disk(g,0,0,6.92,i?gold:cream);disk(g,0,0,6.14,c);
      }
      const points=[];
      for(let k=0;k<10;k++){
        const a=tau*k/10-PI*.5,r=k%2?2.34:5.69;
        points.push(cos(a)*r,sin(a)*r);
      }
      path(g,points,i===1?gold:i===2?c:cream,0,true);
      g.restore();
    }
    g.restore();
  }
  function fitted(g,w,h,t){
    g.save();g.globalAlpha*=step(t,11.77,12.45);insignia(g,w,h);
    const u=step(t,12.42,13.4);
    if(u) {
      const dx=w*.177,dy=h*.041;
      g.globalAlpha*=u;
      for(const d of [-1,1])part(g,'rack',3,d*dx,dy-32*.46-8*(1-u),24,32*u);
      part(g,'rack',7,0,-h*.174-34*.46-8*(1-u),28,34*u);
      hatch(g,0,-h*.067,32,t-15.4);
    }
    g.restore();
  }
  // The white ring is working hardware. The vent and the two removable
  // packs have their own hinges. A lost mount must never cut a tow cable.
  function bridle(g,x,y,w,h,angle,ship,t,engage=1,len=0){
    const c=cos(angle),s=sin(angle),drop=h*(-.067+len*.106);
    const m={x:x-s*drop,y:y+c*drop};
    const relief=13+6*len;
    const a=step(engage,0,1);
    if(!a)return;
    const col='#ffe7a9';
    for(const sign of [-1,1]){
      const delta=sign*w*(.021+.15*len);
      const tip={x:m.x+c*delta,y:m.y+s*delta};
      const end={x:ship.x+sign*19,y:ship.y};
      const r={x:mix(tip.x,end.x,a),y:mix(tip.y,end.y,a)};
      const v=step(a,.83,1);
      line(g,m.x,m.y,tip.x,tip.y,ink,9);
      line(g,m.x,m.y,tip.x,tip.y,'#879cb5',5);
      disk(g,tip.x,tip.y,6.1,ink);ring(g,tip.x,tip.y,4.4,cream,1.8);
      cable(g,tip,r,t,col,relief,a);
      part(g,'link',7,r.x,r.y,13+3*v,null,t*.4);
      if(a>.85&&a<1)star(g,r.x,r.y,23,gold,.92*sin(PI*v));
    }
    return m;
  }
  // Keep the vehicle and the broken hardpoints in the same coordinate
  // system in combat, in the collision shot and under the opening flaps.
  function beacons(g,w,h,t){
    for(const side of [-1,1]){
      const x=side*w*.172,y=h*.04;
      line(g,x-3,y,x+3,y,cream,1.6);
      halo(g,x,y,8,blue,.6+.34*sin(t*5+side));
    }
  }
  function scars(g,w,h){
    for(const side of [-1,1])part(g,'rack',11,side*.177*w,h*.041-12.48,23,23,side*.48);
    part(g,'rack',11,0,-h*.174-13.26,28,25,.35);
  }
  function broken(g,x,y,t){
    g.save();g.translate(x,y);
    draw(g,art('tridentFrame'),0,0,321,229);
    draw(g,art('trident'),0,0,321,229);
    insignia(g,321,229);scars(g,321,229);beacons(g,321,229,t);g.restore();
  }
  // The tracking camera catches up with the same launch and gun mounts
  // used by the battle simulation. Nothing advances the playable state.
  function rendezvous(g,s,t,total) {
    const k=step(t,total-3.05,total-.07);
    const hull=s.boss;
    const b={...hull,bank:mix(.3,0,k),x:mix(300,210,k),y:mix(160+54*step(t,0,2.2),hull.top,k),
      width:mix(208,hull.width,k),height:mix(148,hull.height,k)};
    const ship={x:mix(132+21*sin(t*.82),64,k),y:mix(270+21*cos(t*.82),356,k)};
    // Decay the tracking pan to the frame that gameplay starts on.
    const clock=(t-total)*(1.26-.26*k);
    background(g,'escape',clock);
    ace(g,{...s,time:clock,boss:b,protected:[ship]},{
      engagement:step(t,.34,2),k,hull
    });
    if(k>.3){
      const v=step(k,.31,1);
      g.save();g.globalAlpha*=v;
      const player={...s.player,y:604+(1-v)*118};
      Renderer.storyLayer(g,{...s,player,time:clock,clock},true);
      g.restore();
    }
  }
  // Atmospheric keyframes are world-anchored. Foam persists after the
  // wing moves on. Condensation drifts past and covers the climbing J-20.
  function atmosphere(g,b,m,t,front){
    if(t<.65 || b.i>2 || !m.trail.length)return;
    if(b.i===1){
      const flow=step(t,.74,2.64);
      for(let j=0;j<5;j++) {
        if(front!==(j%2===0))continue;
        const phase=step(t,.78+.175*j,1.86+.12*j);
        if(!phase)continue;
        const side=j%3===0?-1:1,y=80+29*j+26*flow;
        const x=175+side*(274-201*phase)+18*sin(j+t);
        part(g,'squall',3+j%3,x,y,219+63*phase,null,-.28+side*.14,
          phase*(front?.85:.56)*(1-step(t,2.36,3.28)),j===2);
      }
      return;
    }
    if(front)return;
    const sea=b.i===0;
    for(let j=0;j<m.trail.length;j++){
      const p=m.trail[j],age=t-p.time;
      if(p.time<.77)continue;
      const decay=(1-step(age,.32,1.16))*step(p.time,.77,1.34);
      const prev=m.trail[j-1]||p;
      for(const d of [-1,1]){
        const a=sea?.267:.092,h=sea?.041:-.40;
        const ox=o=>o.x+cos(o.yaw)*o.width*a*d-sin(o.yaw)*o.height*h;
        const oy=o=>o.y+sin(o.yaw)*o.width*a*d+cos(o.yaw)*o.height*h;
        const x=ox(p),y=oy(p);
        if(!decay)continue;
        g.save();g.globalAlpha*=decay;
        line(g,x,y,ox(prev),oy(prev),sea?'#98ecff':'#caf9ff',sea?3.4:1.95);
        if(floor(p.time/.124)!==floor(prev.time/.124)){
          const k=step(age,0,.91),frame=min(2,floor(k*3));
          const w=(sea?38:33)*(1+1.14*k);
          part(g,'squall',(sea?0:6)+frame,x+d*k*23,y+16*k,w,w*(sea?1:1.45),p.yaw-PI,.67,d<0);
        }
        g.restore();
      }
    }
  }
  function airframe(g,img,w,h){
    // Joined plating is static. Thrusters, the lighted crest, damaged
    // hardpoints and the rescue arm remain independent moving parts.
    const px=Math.ceil(g.canvas.width*w/420),py=Math.ceil(g.canvas.width*h/420);
    if(joined?.skin!==img || joined.c.width!==px || joined.c.height!==py){
      const c=document.createElement('canvas');
      c.width=px;c.height=py;
      const p=c.getContext('2d');
      p.drawImage(Trident.sheet(art('tridentFrame')),0,0,px,py);
      p.drawImage(img,0,0,px,py);
      joined={skin:img,c};
    }
    return joined.c;
  }
  function ace(g,s,dolly){
    const b=s.boss,t=s.time,a=b.cast,i=b.i,dead=b.dead;
    const dt=dead?t-b.exit:0,out=b.ace!==5?b.outbound:null;
    const retreat=out?step(dt,.79,2.17):0;
    const hold=b.ace===5&&dead?step(dt/s.resolve,.1,.97):0;
    const x=out?.x??mix(b.x,210,hold),y=out?.y??mix(b.y,171,hold);
    const scale=out?.scale??1;
    const w=mix(b.width*scale,321,hold),h=mix(b.height*scale,229,hold);
    const img=Trident.sheet(art(b.def.hull)),bank=out?.yaw??(b.bank*(1-hold));
    if(out)atmosphere(g,b,out,dt,false);
    const ship=s.protected[0];
    if(b.ace===5) {
      const k=dolly?.k??1;
      rocket(g,ship.x,ship.y,mix(314,172,k)+14*hold,t, .13+.08*k-.09*hold,.03*k*(1-hold));
      if(hold){
        // The hull that broke loose from the capture boat tumbles back
        // into frame. Preserve both its rotation and its incoming velocity.
        const u=step(hold,.4,1);
        const train=420*(1-step(hold,.25,1));
        rect(g,197+train,369,27,11,'#bead92');
        part(g,'link',3,269+train,371,125,56);
        car(g,146+train,375,122,0,t,1,true);
        part(g,'link',8,481-105*u,101+104*u,61,64,4.3*(u-1));
      }
    }
    if(a?.trail.length && !s.reduced){
      for(const p of a.trail) {
        const v=1-(a.time-p.u)/.6;
        if(v<=0)continue;
        const x=p.x+sin(p.r)*h*.32,y=p.y-cos(p.r)*h*.32;
        halo(g,x,y,29,blue,.24*v);
        if(v<.57)part(g,'spray',5,x,y,37,24,p.r,v*.71);
      }
    }
    const opacity=(dead?1:b.alpha??1)*(out&&i===0?1-.72*step(dt,1.61,2.18):1);
    g.save();g.globalAlpha*=opacity;
    g.translate(x,y);g.rotate(bank);
    for(const d of [-1,1]){
      const ex=d*w*F.exhaust[i],ey=-h*.402;
      if(a?.vent?.z===d && a.time-a.vent.at<.34){
        const hot=1-step(a.time-a.vent.at,0,.34);
        ring(g,ex,ey,5+(1-hot)*12,'#beffff',hot*2);
        star(g,ex,ey,25,blue,hot);
      }
      g.save();g.rotate(PI);
      flame(g,ex,-ey,h*.037,h*(.26+retreat),t+d,dead?gold:blue);g.restore();
    }
    const body=b.joint && !dead && !dolly?airframe(g,img,w,h):img;
    if(b.joint && body===img)draw(g,Trident.sheet(art('tridentFrame')),0,0,w,h);
    draw(g,body,0,0,w,h,0,dead&&b.joint?.87+.13*hold:1);
    const flash=Math.max(...b.parts.map(p=>p.flash));
    if(flash>0 && b.lastStrike && !dead) {
      // Continuous rays used to white out the entire wing. The contact
      // stencil travels in hull coordinates while the jet rolls away.
      const hit=b.lastStrike,lit=hit.active,amt=flash/D.HIT_TIME;
      const sx=hit.x*cos(bank)+hit.y*sin(bank),sy=hit.y*cos(bank)-hit.x*sin(bank);
      const size=lit?min(58,w*.23):31;
      g.save();g.beginPath();g.arc(sx,sy,size,0,tau);g.clip();
      if(lit)draw(g,silhouette(body),0,0,w,h,0,(s.reduced?.15:.24)*amt);
      halo(g,sx,sy,size,lit?gold:blue,.72*amt);
      g.restore();
    }
    if(b.joint){
      insignia(g,w,h);Trident.detail(g,{...b,bank:0,x:0,y:0},t,s.reduced);
    }
    g.restore();
    g.save();g.globalAlpha*=opacity;
    for(const p of b.parts.slice(0,3)){
      const center=p.index===2,sz=center?[23,21,23,28][i]:[18,15,16,24][i];
      const height=center?[14,25,24,34][i]:[25,32,32,32][i];
      // Local (0,0) is the exact weapon tip used for ballistics. Both
      // recoil and the torn mount move in that mount's frame of reference.
      const source=dolly?.hull||b;
      g.save();g.translate(x,y);g.rotate(bank-source.bank);
      g.translate((p.x-source.x)*w/source.width,(p.y-source.y)*h/source.height);g.rotate(source.bank);
      if(dolly || out)g.scale(w/source.width,h/source.height);
      if(dead || p.dead) {
        part(g,'rack',11,0,-height*.39,mix(sz*1.22,center?28:23,hold),mix(sz*1.08,center?25:23,hold),
          center?.35:p.index?.48:-.48);
        if(!p.brokenAt || t-p.brokenAt<.77)burn(g,0,-height*.41,p.brokenAt?t-p.brokenAt:dt,.48);
      } else {
        const recoil=(p.kick||0)*23;
        part(g,'rack',i+(center?4:0),0,-height*.46-recoil,sz,height);
        if(recoil>0)star(g,0,0,23,red,recoil*.4);
        else if(p.charge>0) {
          halo(g,0,0,14,red,p.charge);disk(g,0,0,2.7*p.charge,cream);
        } else if(center && b.cloak)halo(g,0,-3,18,blue,.84);
      }
      g.restore();
    }
    const pivot=b.ace===5?bridle(g,x,y,w,h,bank,ship,t,dolly?.engagement??1,hold):null;
    const blocked=F.sealed(b),exposed=!blocked && !dead && b.opening;
    if(blocked) {
      const fill=b.heat/.088,signal=sat((b.shielded||0)*10),focus=b.lastStrike;
      const r=b.joint?43:32,fire=focus?Math.atan2(focus.y,focus.x):PI*.5;
      for(let j=0;j<6;j++){
        const u=fire+j*PI/3;
        ring(g,x,y,r,'#061426',4,u-.43,u+.43);
        ring(g,x,y,r,j<fill*6?mint:blue,1.8,u-.43,u+.43);
      }
      if(signal && focus){
        const xx=x+focus.x,yy=y+focus.y;
        const range=hypot(focus.x,focus.y);
        if(range>r+8){
          const v=fract(t*2.25),radius=mix(range,r,v);
          line(g,xx,yy,x+r*cos(fire),y+r*sin(fire),'#8efcff87',1.3);
          disk(g,x+radius*cos(fire),y+radius*sin(fire),1.7,cream);
        }
        star(g,xx,yy,13,blue,signal*.73);
      }
    }
    if(dead || exposed || b.joint){
      const offset=h*(b.joint?.067:.062);
      const cx=pivot?.x??x+sin(bank)*offset,cy=pivot?.y??y-cos(bank)*offset;
      const lid=out&&i===1?step(dt,1.18,1.72):0;
      if(lid<1)hatch(g,cx,cy,dead?mix(min(67,w*.23),37,hold):mix(23,32,dolly?.k??1),t,!exposed);
      if(lid){
        g.save();g.translate(cx,cy);g.rotate(bank);
        for(const d of [-1,1])part(g,'rack',5,d*9*scale,0,lid*20*scale,43*scale,0,1,d<0);
        g.restore();
      }
      if(dead)star(g,cx,cy,32*scale,mint,.64*(1-hold)*(1-lid));
      if(exposed)ring(g,cx,cy,31,mint,2,-PI*.5,-PI*.5+tau*min(1,b.opening/(b.openSpan||2)));
    }
    if(hold){g.save();g.translate(x,y);g.globalAlpha*=hold;beacons(g,w,h,t);g.restore();}
    g.restore();
    if(a){
      pods(g,b,a,t);
      fan(g,a);
    }
    if(out)atmosphere(g,b,out,dt,true);
  }
  function unrig(g,t,c,u,tension){
    // The attacked wing pods stay missing. Lay the matching service panels
    // inside the moving outer halves, then open them along their bearings.
    const {x,y}=F.braceCenter(t,tension);
    const motor=step(u,.025,.62),unpair=step(u,.07,.38),q=step(u,.33,.91);
    const enginesY=mix(y-54,c.y+78,motor);
    for(const sign of [-1,1]){
      const start={x:mix(x+sign*59,x+sign*26,unpair),y:y+52};
      if(sign===-1) {
        const angle=c.tilt||0;
        cable(g,start,{x:c.x-34*cos(angle),y:c.y-34*sin(angle)},t,mint,18*tension,1);
      }
      else {
        const end={x:start.x+47*sin(t*3.6),y:start.y+44+19*cos(t*3.1)};
        cable(g,start,end,t,'#ffae69',14,.82);
        star(g,end.x,end.y,12,gold,.55+.22*sin(38*t));
      }
      if(q) {
        // Illuminated moving tunnel; the escorts travel with the lifeboats.
        for(let j=0;j<4;j++){
          const v=step(q,.03+j*.09,.53+j*.14);
          const X=mix(x+sign*151,210+sign*(128+5*sin(t+j)),v),Y=mix(y+q*58,237+j*83,v);
          if(j>0 && v>.82)line(g,X,Y-69,X,Y-17,mint,1.24);
          drone(g,1,X,Y,26,t,sign*PI*.47,v);
          if(v>.85)halo(g,X,Y-4,14,mint,.31);
        }
      }
    }
    if(motor){
      const path=sin(PI*motor),bx=mix(x,c.x,motor)-145*path;
      g.save();g.translate(bx,enginesY);g.rotate(PI*motor);
      part(g,'link',2,0,0,98-motor*13,95);
      part(g,'rack',11,-20,18,20,17,.77);
      for(const sign of [-1,1]){
        flame(g,sign*14,-42,5,18+motor*32,t,blue,.79);
        if(motor>.87)star(g,sign*14,-43,13,mint,.51);
      }
      g.restore();
    }
    for(const sign of [-1,1]){
      const px=x+sign*(89+56*q),py=y+q*26;
      g.save();g.translate(px,py);g.rotate(-sign*.57*q);
      part(g,'link',1,0,0,146-72*q,116-53*q,0,1,sign===1);
      part(g,'rack',11,-sign*10,13,23,26,sign);
      if(u<.38){
        const fold=step(u,.08,.36);
        g.save();g.translate(-sign*37,0);g.scale(1-.995*fold,1-.26*fold);
        g.rotate(-sign*.64*fold);g.translate(sign*37,0);
        g.beginPath();g.rect(sign===1?-55:-81,-111,136,222);g.clip();
        draw(g,art('trident'),-sign*89,0,321,229);
        g.translate(-sign*89,0);insignia(g,321,229);scars(g,321,229);
        g.restore();
      }
      if(q)for(let j=0;j<3;j++){
        const v=step(q,.06+j*.09,.52+j*.135);
        halo(g,-sign*24,-8+j*9,8,mint,v);
      }
      g.restore();
    }
    const y0=y+8;
    part(g,'link',0,x,y0,103,151);
    part(g,'rack',11,x+21,y-13,17,27,.17);
    if(u<.24){
      // The rocker retracts toward the hinge while the full engine package
      // separates. Neither the fuselage nor either cable blinks off.
      const lift=step(u,.018,.24);
      g.save();g.translate(x,y);g.scale(1-.993*lift,1-lift*.51);
      g.beginPath();g.rect(-43,-116,86,232);g.clip();
      draw(g,art('trident'),0,0,321,229);
      insignia(g,321,229);scars(g,321,229);g.restore();
    }
    hatch(g,x,y+9,37,t);
    if(tension)star(g,x+41,y+57,17,gold,(.56+.37*sin(t*22))*tension);
  }
  function lifeboats(g,s){
    const {time:t,cargo:c}=s;
    for(const ship of s.tenders){
      if(!ship || ship.depart===1)continue;
      const side=ship.x>c.x?1:-1;
      const {x,y,depart:out,angle:r,passengers:q,approach:v}=ship;
      if(v>.87 && out<.09){
        const edge=c.x+side*48;
        line(g,edge,c.y,x,y,ink,11);line(g,edge,c.y,x,y,cream,7);
        line(g,edge,c.y,x,y,gold,3);
        if(q)disk(g,mix(edge,x,fract(t*3)),y,2.4,mint);
      }
      g.save();g.translate(x,y);g.rotate(r);
      const i=s.tenders.indexOf(ship),width=i===1?26:34,len=i===1?64:72;
      part(g,'launch',i===1?5:4,0,0,width,len);
      if(v<.92 || out)flame(g,0,len*.42,4,11+31*out,t,mint);
      if(v>=.92 && !out)ring(g,0,0,32,mint,2.9,-PI/2,tau*q-PI/2);
      g.restore();
    }
  }
  function car(g,x,y,w,angle,t,lights,passenger=false) {
    g.save();g.translate(x,y);g.rotate(angle);
    const h=w*.397;
    part(g,passenger?'link':'fleet',passenger?4:1,0,0,w,h);
    if(passenger||lights<1.1)for(let i=0;i<6;i++) {
      const pos=(-.224+i*.089)*w;
      const lit=sat(lights*7-i);
      rect(g,pos-w*.036,passenger?-h*.056:-h*.071,w*.079,h*.255,'#111a2f');
      if(lit){
        rect(g,pos-w*.032,-h*.049,w*.068,h*.184,'#ffbd63');
        halo(g,pos,h*.03,w*.109,gold,lit,.81);
      }
    }
    g.restore();
  }
  function load(g,s) {
    const {id,cargo:c,dock:d,time:t}=s;
    if(id==='brace'){
      const rise=step(t,.08,4.12);
      if(rise<1)rocket(g,66,162-286*rise,186,t,.52);
      unrig(g,t,c,s.unfold,1-s.strength);
      lifeboats(g,s);
    }
    if(id==='mechanic') {
      deck(g,264,326,t);
      draw(g,art('link_boat'),99,159,49,107,-.11);
    }
    if(id==='tanker') {
      rocket(g,194,150,214,t);line(g,200,180,d.x,d.y,cream,5.9);
    }
    if(id==='cargo'){
      part(g,'fleet',6,210,476,154,174);
    }
    const steer=id==='brace' && s.caught && s.evacuated<36;
    if(steer){
      const v=s.lift%5.9;
      const [next,targetY]=s.courseTarget||[264,332];
      if(v<3.82 && hypot(next-d.x,targetY-d.y)>38) {
        for(let k=0;k<4;k++){
          const u=fract(t+k/4);
          disk(g,mix(d.x,next,u),mix(d.y,targetY,u),2.6,mint);
        }
      }
    }
    if(id!=='brace' || !steer && s.evacuated<36)pulse(g,d.x,d.y,39,t,mint,c.docked/.78);
    if(!c.docked)label(g,d.x,d.y+(id==='cargo'?64:-57),id==='mechanic'?'구조정':id==='brace'?'이쪽으로 유도':'도착 지점',mint);
    if(!s.caught && !s.finish)pulse(g,c.x,c.y,48,t,gold);
    if(s.caught || c.reel) {
      const tension=sat(hypot(c.x-s.player.x,c.y-s.player.y)/164);
      const release=id==='brace' && s.finish && !s.reason?step(s.resolve-s.finish,.92,1.53):0;
      const tip=release?{x:mix(c.x,s.player.x,release),y:mix(c.y,s.player.y,release)}:c;
      if(release<1)cable(g,s.player,tip,t,c.stale?red:gold,31*(1-tension)*(1-release),s.caught?1:c.reel*2.5);
      if(release && release<1)part(g,'link',7,tip.x,tip.y,14,null,release*1.6);
    }
    switch(id){
      case 'brace':case 'tram':case 'mechanic':
        car(g,c.x,c.y,id==='mechanic'?80:122,c.tilt,t,id==='tram'?c.docked:id==='brace'?(1-s.evacuated/36)*.857:(.85+.1*sin(t*4)),id==='brace');
        break;
      case 'cargo':dawn(g,c.x,c.y,95,t,4*sat(c.docked/.76),c.tilt);break;
      case 'tanker':part(g,'fleet',2,c.x,c.y,89,132,c.tilt);break;
    }
    if(steer) {
      ring(g,d.x,d.y,43,'#071424',4);
      ring(g,d.x,d.y,43,mint,1.25);
      ring(g,d.x,d.y,43,cream,3.8,-PI*.5,-PI*.5+tau*fract(s.lift/5.9));
      for(let j=0;j<4;j++){
        const a=j*PI*.5+t*.71;
        ring(g,d.x,d.y,45,mint,5,a,a+.21);
      }
    }
    if(!s.caught) {
      label(g,c.x,c.y+(id==='tanker'?81:51),c.name.toUpperCase()+'  /  연결',gold);
      for(let j=1;j<=4;j++){
        const k=fract(t*.51+j/4);
        disk(g,mix(s.player.x,c.x,k),mix(s.player.y,c.y,k),2.2,gold);
      }
    } else if(c.docked<.67 && id!=='brace') {
      part(g,'wing',6,c.x,c.y+14,39,47,.08*sin(t*2));
      if(c.stale)label(g,c.x,c.y+42,'줄을 늦추세요',red);
    }
    if(c.docked>.12)star(g,d.x+34,d.y-12,20,mint,sat((.91-c.docked)*1.45));
  }
  function bar(g,text,value,col=gold,sub='',y=67){
    plaque(g,26,y,368,33,'#061320e8','#9cdfea91');
    type(g,text,36,y+12,13,col,'left','head',218);
    if(sub)type(g,sub,385,y+13,11,cream,'right','mono',119);
    rect(g,35,y+23,350,5,'#472d3c');rect(g,35,y+23,350*sat(value),5,col);
    for(let j=1;j<12;j++)rect(g,34+350*j/12,y+23,1.35,5,ink);
  }
  function info(s){
    if(s.reason)return s.reason;
    const a=s.boss?.cast;
    if(a?.method===3) {
      if(a.locked)return '충전 완료. 빈틈을 노리세요.';
      return s.power<6?'틈에 머물러 화력과 SP를 채우세요.':'틈에 머물러 SP를 채우세요.';
    }
    if(s.outcome==='won' || s.finish)return {brace:'객실 고정 완료',tram:'막차 도착',rail:'발진 레일 정지',relay:'중계기 두 대 정지',hangar:'격납고 정지',tanker:'급유관 연결',
      mechanic:'정비사 탑승 완료',lane:'708편 통과',connect:'펌프 회로 세 개 연결 완료',rings:'인양 구역 고정',
      locks:'모든 조준이 001로',polarLocks:'교차 사격 중단',cargo:'새벽 1호 고정',pursuit:'출항 가능'}[s.id]||
      (s.node.ace?'무장 해제':'항로 확보');
    if(s.marks.length && s.id!=='lane' && !s.gather)return s.objective+'   '+s.count+'/'+s.marks.length;
    if(s.pad)return s.objective+'   '+(2-s.pad.remaining)+'/2';
    if(s.feed?.stalled)return '나포정을 쏘거나 파란 연결부를 통과하세요.';
    if(s.node.wave)return s.objective+'   '+Math.ceil(s.remaining)+'s';
    return s.objective;
  }
  // After the last hit, the central stamp names the result. The small
  // line above it reports the human consequence or the next handoff.
  const handoff={
    tram:'갱도 안의 승객을 모두 구조했습니다.',rings:'네 경로 연결 완료. 지시를 기다립니다.',
    locks:'추적 신호가 먼바다로 옮겨 갔습니다.',leaders:'세 편대의 제어 신호를 끊었습니다.',
    deckwing:'마지막 편대가 철수합니다.',raptor:'F-22가 귀환합니다.',
    mechanic:'4번 승강기가 비었습니다.',rail:'구조정이 빠져나갔습니다.',
    lane:'민항로를 확보했습니다.',dragon:'J-20이 귀환합니다.',
    relay:'추가 무인기 발진을 차단했습니다.',polarLocks:'두 조준선이 빈 얼음판을 향합니다.',
    felon:'Su-57이 구조정을 호위합니다.',hangar:'선박 통항이 재개됐습니다.',
    converge:'세 나라의 제어 키를 모두 받았습니다.',unison:'구조 장치는 무사합니다.',
    tanker:'급유 펌프가 작동합니다.',guard:'스타십의 추진제를 확보했습니다.',
    pursuit:'스타십이 구속 장치에서 풀려났습니다.',
    brace:'승객 36명이 모두 탑승했습니다.',cargo:'발전기가 자리를 잡았습니다.',
    connect:'전력망을 다시 켤 준비가 됐습니다.'
  };
  function hud(g,s) {
    fade(g,0,126,ink,.99,true);
    type(g,'♥'.repeat(s.lives)+'♡'.repeat(3-s.lives),16,18,17,'#ff8491','left','copy');
    type(g,'P'+s.power+(s.reserveShield?'  ◈':''),96,19,14,gold,'left','head');
    const tag=s.node.ch===0?'아르카디아':s.node.ch<3?'인양 작전':s.node.ch<=7?'적성 001':s.node.ch===13?'아르카디아':'스타십';
    type(g,tag,350,18,13,blue,'right','mono');
    const headline=s.finish?(s.reason?'재시작 지점 저장':handoff[s.id]):info(s);
    type(g,headline,16,45,16,s.reason || s.feed?.stalled?red:s.finish?mint:cream,'left','copy',344);
    if(s.boss) {
      const b=s.boss;
      const blocked=F.sealed(b);
      const vulnerable=!blocked && !b.dead && b.opening;
      const cap=b.stops[min(b.spent,b.stops.length-1)];
      bar(g,b.def.name,b.parts[3].hp/b.parts[3].max,blocked?blue:vulnerable?mint:gold,
        b.dead?(b.ace===5?'무장 해제':'연결구 정상'):blocked?(s.sp===D.SP_CAP?'SP 최대':b.shielded?'SP 충전':'방어막'):
          vulnerable?'빈틈  '+b.opening.toFixed(1)+'초':b.cast?['물살','부채꼴','빙결','연결'][b.cast.method]:'무장');
      if(!b.dead && !s.finish) {
        // The small white stops mark individual weapons banks. Keep
        // the active maneuver readable when a bank is already locked.
        for(const limit of b.stops) {
          if(!limit || limit<cap)continue;
          const xx=35+limit*350;
          path(g,[xx-3,88,xx+3,88,xx,92],cream,0,true);
          rect(g,xx-.83,90,1.66,5,cream);
        }
        if(blocked && b.cast) {
          const tag=['물살','부채꼴','빙결','연결'][b.cast.method];
          type(g,tag,269,80,11,cream,'center','mono');
        }
        if(vulnerable){
          const v=b.opening/b.openSpan;
          rect(g,35,98,350*v,1.4,mint);
          star(g,35+350*v,98,4,mint);
        }
      }
    }
    if(s.feed?.stalled && !s.finish){
      const stopped=s.enemies.find(e=>e.reel?.attached);
      if(stopped)bar(g,'급유 중단',1-(stopped.age-2.63)/1.89,red,'고정쇠 해제');
    }
    if(s.id==='brace'){
      bar(g,'견인 장치 내구도',s.strength,s.caught?mint:red,s.evacuated===36?'고정 완료':Math.ceil(s.timeLeft)+'초');
      const seat=s.tenders.find(boat=>boat?.approach===1 && boat.depart===0);
      const count=Math.max(s.evacuated,seat?s.tenders.indexOf(seat)*12+floor(seat.passengers*12):0);
      label(g,341,123,'구조  '+count+' / 36',mint,12);
    }
    if(s.node.ace && !s.boss.dead && s.time<1.54 && s.node.ace!==4){
      g.save();const k=step(s.time,.04,.4)*(1-step(s.time,1,1.54));g.globalAlpha=k;
      plaque(g,22,354,376,64,'#051528ed');
      type(g,s.boss.def.name,210,378,25,cream);
      type(g,s.node.ace===5?'구속 장치   /   작동 중':'무인 항공대',210,404,12,gold,'center','mono');
      g.restore();
    }
    if(s.radio) {
      const msg=s.radio,low=s.player.y<361 || s.boss;
      const y=s.id==='brace'?(s.player.y>503?147:555):s.boss?
        (s.player.y<219?514:118):low?(s.player.y>524?418:553):119;
      const speaker=msg.who==='pilot'?Story.pilotName(s.suit):Story.speakers[msg.who]||'무전';
      const words=msg.words||Story.lines[msg.cue]||'';
      const rows=msg.captionRows||(msg.captionRows=wrap(g,words,337,15.7));
      g.save();g.globalAlpha=.87*sat((s.time-msg.start)*8)*sat((msg.start+msg.duration-s.time)*5);
      const x=s.player.x>210?15:44;
      plaque(g,x,y-16,361,31+21*rows.length,'#040f23dc','#c7dbff62');
      type(g,speaker,x+12,y,12.5,hue[msg.who]||blue,'left','mono');
      rows.forEach((row,j)=>type(g,row,x+12,y+21+j*21,15.7,cream,'left','copy',340));g.restore();
    }
    if(s.finish){
      const k=1-s.finish/s.resolve;
      const c=s.reason?red:mint;
      g.save();g.globalAlpha=step(k,.01,.28)*(1-step(k,.83,1));
      const y=s.boss?456:378;
      if(s.id==='pursuit')g.globalAlpha*=1-step(k,.47,.67);
      fade(g,y-64,65,ink,.8);fade(g,y,61,ink,.8,true);
      type(g,info(s),210,y,25,c,'center','head',374);
      line(g,210-k*190,y+26,210+k*190,y+26,c,1);g.restore();
    }
    fade(g,624,116,ink,.93);
  }
  function flight(g,s,withHud=true){
    const {time:t,id}=s;
    background(g,s.area,t,s.grid);
    if(s.deck)deck(g,s.deck.x,s.deck.y,t,!s.pad);
    if(s.pad)installation(g,s);
    if(s.id==='guard') {
      rocket(g,56,361,244,t);
      part(g,'fleet',2,107,367,56,84);
      const {stalled}=s.feed,col=stalled?red:mint;
      part(g,'docks',4,81,349,41,13);
      part(g,'docks',3,72,349,17,17);
      part(g,'docks',3,92,349,17,17);
      if(!stalled)for(let j=0;j<2;j++)halo(g,94-25*fract(1.32*t+.5*j),349,8,mint,.87);
      const fuel=100-88*sat(s.remaining/s.required);
      label(g,82,499,'연료   '+floor(fuel)+'%',col);
      rect(g,35,517,94,4,'#172338');rect(g,35,517,.94*fuel,4,col);
    }
    if(s.marks.length){
      if(id==='rings') {
        for(let j=0;j<4;j++){
          const m=s.marks[j],dir=j%2?-1:1;
          const n=s.marks[(j+1)%4];
          if(m.at&&n.at)line(g,m.x,m.y,n.x,n.y,'#9debc786',1.8);
          for(let i=0;i<4;i++){
            const f=fract(.12*t+i*.25);
            const x=m.x+dir*194*(f-.5),y=m.y+135*(f-.5);
            const r=Math.atan2(135,dir*194)+PI/2;
            // Small rail-guided silhouettes echo the four launch corridors.
            line(g,x,y,x-dir*31,y-21,'#ffdb9c99',2.1);
            part(g,'launch',min(j,2),x,y,5.4,27,r,.92);
            disk(g,x-dir*10.9,y-7.6,1.8,gold);
          }
        }
      }
      if(id==='connect') {
        dawn(g,210,436,123,t,4);
        for(const m of s.marks){
          const active=!!m.at,x=m.x,y=m.y;
          line(g,x,y,210,436,ink,11);line(g,x,y,210,436,active?mint:'#9d7172',5);
          hatch(g,x,y,64,t*(active?1:.12));
        }
      }
      if(id==='lane' && !s.outcome){
        const jet=s.protected[0];
        rect(g,0,216,420,62,'#3fa3cb4a');
        for(const j of [216,278])line(g,0,j,420,j,'#f3fff2b3',1.4);
        // Each engine leaves its trail at the position it actually passed.
        for(const side of [-1,1]){
          for(let j=0;j<17 && jet.x-28-j*12>-12;j++) {
            const x=jet.x-28-j*12,y=251+side*11;
            const a=(x+86)/98.06*.55;
            g.save();g.globalAlpha=.62*(1-j/17);
            line(g,x,y-18*sin(a),x-12,y-18*sin(a-.0673),cream,1.38+j*.14);
            g.restore();
          }
        }
        label(g,90,197,'여객기 708편',cream);
        if(s.count && !s.finish) {
          const urgent=s.danger>.17,rim=urgent?red:mint;
          g.save();g.globalAlpha=urgent?.87:.43;
          g.setLineDash([14,9]);line(g,0,431,420,431,rim,1.6);g.restore();
          for(let j=0;j<3;j++) {
            const y=432+j*19+fract(t*1.6)*18;
            path(g,[196,y,210,y+9,224,y],rim,2.58);
          }
          if(urgent) {
            label(g,210,405,'아래로 유도',cream,14);
            rect(g,161,418,98*(1-s.danger/1.1),3,red);
          }
        }
      }
      for(const m of s.marks) {
        const {x,y,at}=m;
        if(at && id==='lane' && t-at>.6)continue;
        if(at){
          if(id==='polarLocks'||id==='locks') {
            const u=step(t-at,0,.65);
            cable(g,{x,y},{x:mix(x,s.player.x,u),y:mix(y,s.player.y,u)},t,red,15,.75);
          }
          ring(g,x,y,27,mint,3);path(g,[x-13,y,x-6,y+7,x+12,y-10],mint,3.8);
        } else pulse(g,x,y,32,t,gold);
        label(g,x,y+(id==='connect'?47:-46),m.name,at?mint:cream);
      }
      if(s.gather)pulse(g,s.gather.x,s.gather.y,57,t,mint,s.joined/1.37);
    }
    if(s.cargo)load(g,s);
    const link=s.boss?.cast;
    if(link?.method===3 && link.time<5.93){
      const {gap:x,time:u,recovery:v,locked}=link;
      const t0=locked?step(t-link.award,0,.63):0;
      g.save();g.globalAlpha=step(u,.2,.94)*(1-t0)*(1-step(u,5.66,5.93));
      // Thin guide marks, below all missiles. These end at the first
      // point where the whole core fits even on a crossing wake.
      for(const d of [-1,1]){
        for(let i=0;i<4;i++){
          const q=s.reduced?(i+.5)/4:fract(i*.25+u*.47);
          const y=450+167*q;
          path(g,[x+d*22,y-6,x+d*17,y,x+d*22,y+6],mint,1.45);
        }
      }
      const y=442;
      disk(g,x,y,10,'#052332d9');ring(g,x,y,10,mint+'67',1.5);
      ring(g,x,y,10,mint,3,-PI*.5,-PI*.5+tau*v);
      if(v)disk(g,x,y,6*v,mint);
      if(locked) {
        const e=step(t-link.award,.01,.28);
        line(g,x,y,s.player.x,mix(y,s.player.y,e),mint,1.3);
        star(g,mix(x,s.player.x,e),mix(y,s.player.y,e),15,mint,1-t0);
      }
      g.restore();
    }
    fields(g,s);
    if(s.boss)ace(g,s);
    for(const e of s.enemies)hostile(g,e,s);
    for(const d of s.debris) {
      const k=t-d.time;
      part(g,'rack',s.boss.i+(d.i===2?4:0),d.x+d.turn*k*123,d.y+166*k*k+41*k,
        (s.boss.joint?26:20)*(1-k*.41),null,k*d.turn*6,sat((1.45-k)*2.3));
    }
    Renderer.storyLayer(g,s);
    if(id==='brace' && s.caught && (s.ultimateTime || s.skills.length)){
      const c=s.cargo;
      car(g,c.x,c.y,122,c.tilt,t,(1-s.evacuated/36)*.857,true);
      ring(g,c.x,c.y,64,'#c8fff692',1.2);
    }
    if(id==='lane' && s.protected[0].x>-60 && s.protected[0].x<480){
      const jet=s.protected[0];
      g.save();g.translate(jet.x,jet.y);g.rotate(jet.bank||0);
      part(g,'fleet',5,0,0,81,97,PI/2);
      for(const d of [-1,1]){
        const col=d>0?mint:red;
        disk(g,-8,36*d,1.45,col);
        if(fract(t*.87)<.085)halo(g,-8,36*d,9,cream,.84);
      }
      g.restore();
    }
    if(withHud)hud(g,s);
  }
  return {prime,release,trim,art,tile,planes,palette,rect,path,line,disk,ring,halo,star,fade,type,wrap,font,
    plaque,label,draw,part,panel,motes,background,flame,rocket,tug,pulse,cable,actor,envelope,actors,hue,
    globe,dawn,hatch,burn,deck,drone,insignia,fitted,broken,bridle,rendezvous,unrig,car,bar,flight,info,hud,
    cream,gold,blue,mint,red,ink,tau,sm,sat,mix,step,fract};
})(window.IronGame);
