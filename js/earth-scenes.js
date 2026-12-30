/* Continuity sheets for Enemy of Earth. Shot, sound and caption events
   have one playhead. No cutscene advances combat, deadlines or stored days. */
'use strict';
window.IronGame.EarthScenes=(function({Data:D,Audio:A,EarthSound:S,Reel,EarthArt:V,
  EarthStory:Story,EarthFlight:F,Trident,Renderer}){
  const {PI,sin,cos,abs,min,max,floor}=Math;
  const {art,planes,rect,path,line,disk,ring,halo,star,fade,type,wrap,plaque,label,
    draw,part,panel,motes,background,flame,rocket,tug,pulse,cable,actor,envelope,actors,hue,
    globe,dawn,hatch,burn,deck,drone,unrig,car,bar,cream,gold,blue,mint,red,ink,tau,sm,sat,mix,step,fract}=V;
  const quiet=new Set(['departure','receipt','letter','empty','push','zero','silence','split','tear','sweep','clamps','start','stutter','sun','burn','latch','home','reef','gate']);
  const fullName=who=>Story.speakers[who]||'';
  function date(n,line=0) {
    if(n.id==='transit')return [38,123,200,217][line];
    if(n.ch===14)return n.id==='treaty'?(line<3?'+1 YEAR':'+3 YEARS'):'+10 YEARS';
    return Story.dayAt(n);
  }
  function stamp(d){return d===-1?'BEFORE DEPARTURE':typeof d==='string'?d:'D+'+d;}
  function interval(q) {
    const count=(q.voice?Reel.captions[q.voice]:q.words)?.split(/\s+/).length||0;
    if(q.voice)return Math.max(q.span||2.37,Reel.marks[q.voice][1]+.59,.49+count*.279);
    if(q.span)return q.span;
    return Math.max(2.52,Math.min(7.5,.87+count*.315));
  }
  const fusion=[
    [1.36,'reed.key'],[4.36,'lin.key'],[8.2,'anna.key']
  ];
  const queue={
    push:[[.44,'switch'],[.59,'hold']],cave:[[.05,'tear']],storm:[[.34,'sail']],cup:[[1.83,'drip']],
    windows:[[.1,'train']],switch:[],call:[[.05,'hello']],mail:[[.18,'hello']],
    clamps:[.42,1.12,1.82,2.52].map((t,k)=>[t,'pin',k]),
    departure:[[.18,'sail']],tear:[[.23,'tear'],[1.04,'frost']],split:[[.13,'seal'],[1.79,'sail']],
    alarm:[[.12,'alarm'],[.79,'alarm']],two:[[.36,'liftoff',0],[1.34,'liftoff',1]],
    four:[[.36,'liftoff',2],[.97,'liftoff',2]],sweep:[[.02,'salvage'],[2.76,'seal']],
    echo:[[.18,'hello']],second:[[.15,'alarm']],beacon:[[.06,'switch']],
    hold:[[.13,'switch']],carrier:[[.66,'pass']],raptor:[[.02,'sail']],mayday:[[.16,'alarm']],
    safety:[[.27,'switch']],rescueRecord:[[.28,'dock']],fan:[[.51,'fan']],jet:[[.04,'pass']],
    frost:[[.02,'frost']],stand:[[.38,'switch'],[.78,'tap']],both:[[.31,'switch'],[.68,'tap']],
    copy:[[.15,'hello'],[3.26,'pass']],share:[[.61,'hello'],[2.24,'acquire']],
    coalition:[[.04,'hold']],socket:[[.17,'pin']],guns:[[.42,'tear']],off:[[1.08,'switch']],
    incoming:[[.54,'hello']],typing:[[1.75,'switch']],rewrite:[[1.28,'dock']],
    move:[[1.19,'acquire']],tank:[[1.27,'tear'],[1.87,'frost']],
    tow:[[1.29,'acquire']],contact:[[.73,'pin'],[1.51,'dock']],fueling:[[.1,'hold']],
    files:[[1.02,'tap']],plan:[[.36,'tap']],same:[[2.16,'tap']],times:[[2.51,'tap']],
    rights:[[.38,'switch']],pursuit:[[.43,'burn']],pass:[[.84,'switch'],[1.32,'dock'],[2.07,'sail'],[4.37,'dock'],[4.67,'switch'],[4.91,'switch']],
    manifest:[[.28,'acquire']],
    sight:[[.41,'alarm']],burn:[[.52,'burn'],[2.18,'pass'],[3.25,'sail']],escape:[],
    latch:[.34,.81,1.28,1.75].map((t,k)=>[t,'pin',k]),
    rewind:[[.12,'frost']],raw:[[.48,'switch']],restored:[[.49,'seal']],proof:[[.37,'acquire']],
    manual:[[.7,'hello']],invite:[[.33,'hello']],rations:[[.3,'switch']],arrival:[[.09,'retro'],[4.21,'land']],
    start:[[.15,'dock'],[.75,'pin',1],[1.35,'pin',2],[1.95,'pin',3],[2.53,'burn']],
    stutter:[[.04,'hold'],[.73,'fail'],[1.74,'dock']],drop:[[1.93,'drip'],[3.26,'water']],
    spill:[[.06,'water'],[1.52,'water'],[2.75,'water']],lit:[[.13,'acquire']],
    home:[[.32,'switch'],[1.26,'train']],city:[[.23,'train']],join:[[.48,'hello']],
    rescue:[[.05,'acquire']],routes:[[.48,'pass']],oldTicket:[[.27,'paper']],
    reef:[[.02,'approach'],[3.8,'rubber']],gate:[[.06,'chimes'],[4.76,'gift']]
  };
  queue.alarmAgain=queue.alarmLast=queue.alarm;
  function ambient(n,beat) {
    if((n.id==='first'||n.id==='records')&&['stand','both','copy'].includes(beat))return 'sea';
    if(beat==='reef'||n.kind==='roll')return 'sea';
    if(beat==='spill')return 'tap';
    if(beat==='lit'||beat==='start')return 'pump';
    if(['empty','letter','zero','cost','people','commit','silence','latch','stutter'].includes(beat))return '';
    if(['shaft','cave','rig','windows'].includes(beat))return 'mine';
    if(['mars','port'].includes(n.set))return beat==='storm'||beat==='sun'?'dust':'room';
    if(['room','ops','reactor','bay'].includes(n.set))return 'room';
    if(['pacific','east','polar','joint'].includes(n.set))return 'sea';
    return 'orbit';
  }
  function build(node,save) {
    const f={node,t:0,at:0,beatTime:0,k:0,cast:save.selectedSuit,reduced:save.reducedEffects,
      steps:[],events:[],cursor:0,lines:[],finished:false};
    let end=0,head=0,last='';
    if(node.lines)node.lines.forEach((q,i)=>{
      if(last!==q.beat) {
        head=end;
        for(const [offset,name,n] of queue[q.beat]||[])f.events.push({at:end+offset,name,n});
      }
      const part={...q,i,start:end,head,words:q.voice?Reel.captions[q.voice]:q.words};
      end+=interval(q);part.end=end;f.lines.push(part);
      if(q.voice)f.events.push({at:part.start+.09,voice:q.voice});
      f.events.push({at:part.start,bed:ambient(node,q.beat)});
      last=q.beat;
    });
    if(node.kind==='fusion'){
      for(let j=0;j<3;j++)f.events.push({at:.01+j*.13,name:'fire',n:j});
      for(const [at,voice] of fusion) {
        const who=voice.split('.')[0],length=Reel.marks[voice][1];
        f.events.push({at,voice});
        f.lines.push({who,voice,start:at,head:at,end:at+length+.3,words:Reel.captions[voice],pose:1,beat:'fusion'});
      }
      f.events.push({at:11.74,name:'pin',n:3},{at:12.86,name:'seal'});
      f.pilot=F.create(save,Story.lookup.unison);
      f.pilot.boss=null;f.pilot.player.safe=0;
    }
    if(node.id==='chase'){
      f.pilot=F.create(save,Story.lookup.pursuit);
      f.events.push({at:1.83,name:'lock'},{at:end-2.75,name:'pass'});
    }
    if(node.id==='release'){
      f.pilot=F.create(save,Story.lookup.brace);
      f.pilot.player.safe=0;
    }
    if(node.kind==='cut'){
      f.pilot=F.create(save,Story.lookup.brace);
      f.pilot.player.safe=0;
      f.events.push({at:.61,name:'tear'},{at:1.48,name:'alarm'},{at:2.82,name:'dock'},{at:3.62,name:'frost'});
    }
    f.events.sort((a,b)=>a.at-b.at);
    f.total=node.duration||end;
    return f;
  }
  function advance(f,dt) {
    const time=f.t=Math.min(f.total,f.t+dt);
    while(f.cursor<f.events.length && f.events[f.cursor].at<=time){
      const q=f.events[f.cursor++];
      if(q.bed!==undefined)S.bed(q.bed);
      else if(q.voice)S.say(q.voice);
      else S.cue(q.name,q.n);
    }
    while(f.k<f.lines.length-1 && f.lines[f.k].end<=time)f.k++;
    const q=f.lines[f.k];
    f.line=q && q.start<=time && (q.end>time||f.node.kind==='film')?q:null;
    f.at=q?time-q.start:time;f.beatTime=q?time-q.head:time;
    f.finished=time>=f.total;
  }
  function resume(f) {
    if(f.line?.voice && f.at>0)S.say(f.line.voice,Math.max(0,f.at-.09));
    if(f.node.kind==='fusion')A.approach('trident',f.t,1,true);
  }
  function waveform(g,x,y,w,t,voice,active,col){
    const env=Reel.marks[voice]?.[2];
    for(let i=0;i<24;i++) {
      const k=env?.[floor(t*24)+i-11],h=active?(env?(parseInt(k,16)||1):8+7*sin(i*2+t*14))*.48:1;
      rect(g,x+w*i/24,y-h,w/36,2*h,col);
    }
  }
  function caption(g,f,y=536){
    if(f.finished && (!f.node.act || f.node.id==='choice'))return;
    const q=f.line;if(!q?.words || q.who==='notice'||q.who==='musk' || f.node.id==='exchange' || f.node.id==='timetable'&&f.k===0)return;
    const t=f.at,color=hue[q.who]||blue;
    const who=q.who==='pilot'?D.SUITS[f.cast].name+'   /   Salvage pilot':fullName(q.who);
    const u=step(t,0,.19);
    g.save();g.translate(0,5*(1-u));g.globalAlpha*=u;
    const rows=q.captionRows||(q.captionRows=wrap(g,q.words,360,17.6));
    // Leave room for both the longest English line and the touch controls.
    const h=55+rows.length*23;
    y=min(y,(f.finished?632:653)-h);
    fade(g,y-88,828-y,ink,.96);
    plaque(g,14,y,392,h,'#071120ed','#91b6ca68');
    rect(g,14,y+16,3,h-23,color);
    type(g,who.toUpperCase(),30,y+22,13,color,'left','mono',265);
    waveform(g,322,y+21,67,t-.09,q.voice,t+q.start<q.end-.32,color);
    rows.forEach((str,i)=>type(g,str,30,y+51+23*i,17.6,cream,'left','copy',361));
    if(!f.finished)rect(g,30,y+h-1,(t/(q.end-q.start))*352,1.2,color);
    g.restore();
  }
  function portrait(g,f,width=282,side,base=558) {
    const q=f.line;if(!q || !actors.includes(q.who))return;
    const t=f.at,who=q.who,pilot=who==='pilot';
    const k=side??(pilot || who==='reed'||who==='anna'?1:-1);
    const x=k?210+k*(210-width*.46):210;
    const open=step(t,0,.37);
    if(f.cast!=='kizaru' && pilot){
      draw(g,art(f.cast+'Portrait'),x,base-width/2,width,width,0,open);
      return;
    }
    const env=envelope(q.voice,t-.09,t<q.end-q.start-.36);
    if(who==='mira' && ['call','last','home','spill','light','cave','allocation'].includes(q.beat)){
      const seq=({
        cave:[1,2,3,4],call:[2,3,4,4],last:[3,4,5,5],home:[6,7,7,8],
        spill:[2,3,4,5],allocation:[4,4,4,0]
      })[q.beat]||[4,5,6,6];
      const u=f.reduced?3:t<.32?0:t<.57?1:t<(q.beat==='home'?1.37:1.19)?2:3;
      gesture(g,'eMira',seq[u],x,base,width,t,env,open,.009*sin(t*2));
      return;
    }
    if(['reed','lin','anna'].includes(who) &&
      ['duplicate','east','north','times','same','raw','seal','west','keys'].includes(q.beat)){
      const i=['reed','lin','anna'].indexOf(who),start=[0,3,6][i];
      const u=f.reduced?2:t<.38?0:t<.56?1:2;
      const k=q.beat==='north'?(q.pose===0?6:t<.33?6:7)
        :q.beat==='east'&&q.pose===1?3+min(1,u)
        :q.beat==='west'?(t<.29?2:t<1.36?1:0):start+u;
      gesture(g,'eBridge',k,x,base,width,t,env,open,.014*sin(t*3));
      return;
    }
    const closeup=width>300 && !f.reduced;
    const lean=(closeup?9:4)*sin(PI*step(t,0,2.6))*k;
    halo(g,x,base-.44*width,width*.7,hue[who],.21);
    actor(g,who,q.pose,x-lean,base,width,t,env,open,-.02*k*env);
    if(q.voice==='pilot.count'||q.voice==='pilot.good'){
      const look=q.voice==='pilot.good'?0:2;
      if(t<.28)actor(g,who,look,x,base,width,t,0,1-open);
    }
  }
  function above(g,title,caption,t,color=blue,y=96) {
    const u=step(t,0,.48);
    g.save();g.globalAlpha*=u;
    fade(g,0,y+89,ink,.87,true);
    line(g,23,y-17,23+u*65,y-17,color,2.4);
    type(g,title,23,y+5,24,cream,'left','head',371);
    if(caption)type(g,caption,23,y+32,12.5,color,'left','mono',372);
    g.restore();
  }
  function countLabel(g,x,y,over,value,col,w=120){
    rect(g,x,y,w,53,'#051224f2');rect(g,x,y,w,1.4,col);
    type(g,over,x+11,y+17,10.4,col,'left','mono',w-17);
    type(g,value,x+11,y+37,16.8,cream,'left','head',w-17);
  }
  function room(g,lamp=.18,flow=0,t=0,hotspot=false) {
    panel(g,'eArcadia',2);
    rect(g,0,0,420,740,'rgba(3,12,35,'+(1-lamp)*.77+')');
    halo(g,310,445,327,gold,lamp*.27);
    // Paint over the inset of the wall switch at the same anchor both times.
    const sx=349,sy=341,lit=lamp>.55;
    rect(g,sx-15,sy-21,31,44,'#091422');
    rect(g,sx-13,sy-17,26,32,lit?'#d6c59d':'#505267');
    rect(g,sx-12,sy+(lit?-14:6),24,9,lit?'#fff1ba':'#838697');
    disk(g,sx,sy+21,2.4,lit?mint:gold);
    if(hotspot)pulse(g,sx,sy,36,t,gold);
    if(flow){
      const x=208,y=512,z=556;
      const u=sat(flow);
      if(flow<1) {
        const n=step(u,.14,.83);
        halo(g,x,y+n*(z-y),9,blue,.31);
        disk(g,x,y+n*(z-y),2.3,cream,1.63);
        ring(g,x,z,(u-.84)*130,cream,1.17);
      } else {
        const k=step(flow,1,2.8),p=step(flow,1.42,3.9);
        g.save();
        // Stream bends under gravity. The lip and falling overflow sit in
        // front of separate faces of the mug.
        for(let j=0;j<5;j++) {
          const d=(j-2)*2.21*k;
          g.beginPath();g.moveTo(x+d,512);
          g.quadraticCurveTo(x+d+sin(t*13)*3,526,x+d*1.5,556);
          g.lineWidth=1.67;g.strokeStyle=j%2?'#fffbed':'#7ec5f5';g.stroke();
        }
        disk(g,210,556,49*sat(.39+k),'#589ccaaf',.134);
        for(let j=0;j<9;j++){
          const dx=(j-4)*10.1,a=fract(t*1.4+j*.21);
          if(p>.01)line(g,209+dx,558,212+dx+sin(t*10+j)*2,558+108*p*(1-a*.2),'#a6eaffc9',1.6+j%3*1.8);
          if(k>.05)disk(g,x+(j%2?1:-1)*31*a,555-30*a*(1-a)*3,1.53,'#f4fbff');
        }
        if(p>.05)disk(g,214,665,p*98,'#a6dafa91',.11);
        g.restore();
      }
    }
  }
  function cityGrid(g,t,restore) {
    const dx=restore?-7*Math.sin(t*.35):t<1.5?9*Math.sin(t*24)*(1-t/1.5):0;
    const dy=restore?-50+7*Math.sin(t*.59):-54+4*Math.cos(t*9);
    panel(g,'eVoyage',0,-11+dx,dy,442,884);
    // The power loss runs downhill. Restart follows the feed back up.
    for(let i=0;i<9;i++){
      const y=dy+i*98;
      const on=restore?step(t,.06+.39*(8-i),.67+.39*(8-i)):1-step(t,i*.118,.43+i*.118);
      const v=restore?.06+.91*on:.055+.86*on;
      g.save();g.globalAlpha*=1-v;
      rect(g,0,y,420,99,'#050e22e9');
      g.restore();
      const x=49+322*fract(i*1.235);
      if(v>.19){
        halo(g,x,y+52,128,gold,.29*on,.61);
        for(let j=0;j<6;j++){
          const k=fract(.21*t+j*.168);
          const xx=x-128+256*k,yy=y+59+13*sin(xx*.02+i);
          star(g,xx,yy,2.8,cream,on*.86);
        }
      }else{
        disk(g,x,y+52,2.3,t*3%2<1?red:gold);
        halo(g,x,y+52,19,red,.45);
      }
    }
    motes(g,t,'#ffd99d99',42,-34,29);
    fade(g,0,172,ink,.9,true);fade(g,394,346,ink,.79);
  }
  function cargoHold(g,t) {
    panel(g,'eVoyage',1);
    g.save();g.beginPath();g.arc(210,308,39,0,tau);g.clip();
    for(let i=0;i<28;i++) {
      const x=170+82*fract(i*.527-.043*t),y=265+88*fract(i*.719+.012*t);
      disk(g,x,y,.5+.44*sin(i*2.47),i%4?cream:blue);
    }
    halo(g,238,333,55,blue,.16);
    g.restore();
    for(let i=0;i<2;i++) {
      const x=i?282:138;
      for(let j=0;j<3;j++)halo(g,x,30+j*86,32,blue,.3+.13*sin(t*2-j),.47);
    }
    fade(g,0,192,ink,.91,true);fade(g,402,338,ink,.8);
  }
  function cel(g,key,k,x,y,size,rot=0,opacity=1) {
    if(opacity<=0)return;
    const sheet=art(key),unit=sheet.width/3;
    g.save();g.translate(x,y);g.rotate(rot);g.globalAlpha*=sat(opacity);
    g.drawImage(sheet,k%3*unit+4,floor(k/3)*unit+4,unit-8,unit-8,-size*.5,-size*.5,size,size);
    g.restore();
  }
  // Mouth guides are measured in the complete source sheet. The mouth
  // rests between words and eyes and hands change cel independently.
  const faces={
    eMechanic:[[229,227,29,.13],[645,194,29,-.05],[1069,163,23,-.12]],
    eBridge:[
      [136,169,16,-.27],[594,161,20,-.19],[1073,191,20,-.08],
      [255,580,14,.2],[630,601,14,-.13],[1033,610,15,-.12],
      [194,990,21,-.07],[632,986,22,-.06],[1100,1048,19,-.07]
    ],
    eMira:[
      [141,283,14,-.19],[695,221,16,.02],[1117,210,16,.14],
      [280,623,15,.07],[678,636,20,-.04],[1093,634,19,-.04],
      [266,1049,23,-.06],[682,1088,21,-.2],[1095,1026,30,-.03]
    ]
  };
  function gesture(g,key,k,x,base,w,t,amp,a=1,roll=0){
    const y=base-w/2+sin(2.7*t)*1.8;
    const [mx,my,r,angle]=faces[key][k];
    const bridge=key==='eBridge',crew=key==='eMechanic',tone=crew?'#cf8656':bridge&&k<3?'#92472e':'#e79972';
    g.save();g.translate(x,y);g.rotate(roll);
    g.globalAlpha*=sat(a);
    cel(g,key,k,0,0,w);
    g.scale(w/410,w/410);g.translate(-209-418*(k%3),-209-418*floor(k/3));
    if(crew && k===1 || bridge && (k<3||k===4||k===5) || amp>.09) {
      g.save();g.translate(mx,my);g.rotate(angle);
      if(crew&&k===1 || bridge&&(k<3||k===4||k===5)) {
        const mask=g.createRadialGradient(0,1,r*.79,0,1,r*1.38);
        mask.addColorStop(0,tone);mask.addColorStop(1,tone+'00');disk(g,0,1,1.38*r,mask);
      }
      const h=r*amp*((crew?.74:.5)+.1*sin(t*26)),ww=r*(.92+.097*sin(25*t));
      const smile=!bridge&&k>5?r*.16:0;
      g.beginPath();g.moveTo(-ww,-smile);
      g.quadraticCurveTo(-ww*.2,-h*.94,ww,-smile);
      g.quadraticCurveTo(-ww*.1,h*1.46+1.5,-ww,-smile);
      g.fillStyle='#45222b';g.fill();g.strokeStyle='#301827';g.lineWidth=2;g.stroke();
      g.clip();
      if(h>1.5) {
        disk(g,0,h*.61,ww*.64,'#c76165',h*.59/ww);
        if(amp>.5)disk(g,0,-h*.39,ww*.82,cream,h*.31/ww);
      }
      g.restore();
    }
    if(k===5 && bridge)star(g,1023+160*step(t,1.15,2.47),811-8*step(t,1.15,2.47),16,mint,.67);
    if(k===8 && bridge)star(g,1082,1227,21,mint,.48+.28*cos(t*7));
    if(key==='eMira' && [5,6,8].includes(k)) {
      const v=step(t,.04,2.33);
      const x=[1027,196,1027][k===5?0:k===6?1:2],y=k===5?590:k===6?1011:983;
      disk(g,x,y+41*v,1.89,'#f4ffffd6',1.61);
      star(g,x,y+41*v,7,cream,.63);
    }
    g.restore();
  }
  function hand(g,x,y,width,t,rot=.03){
    const k=t<.25?0:t<.56?1:2;
    const reach=step(t,0,.63),touch=step(t,.31,.59),release=step(t,.99,1.62);
    const r=rot+(1-touch)*.23-.31*release;
    const dx=(k===0?.28:.337)*width,dy=(k===0?.26:.374)*width;
    cel(g,'eHands',k,x+dx*cos(r)-dy*sin(r)+(1-reach)*66+release*94,
      y+dy*cos(r)+dx*sin(r)+(1-reach)*74+release*169,width,r,step(t,-.17,.18)*(1-release));
  }
  function resolve(g,f,t){
    if(f.cast!=='kizaru')return portrait(g,f,331,0,566);
    const at=f.at;
    const cell=f.reduced?2:at<.37?0:at<.53?1:at<1.18?2:at<1.37?3:at<1.52?4:5;
    const shift=step(at,.22,.72),reach=step(at,1.06,1.64);
    const y=350-14*shift+28*reach+1.6*cos(at*3);
    const w=378+27*shift+23*reach;
    cel(g,'eResolve',cell,210,y,w);
    const mouthX=210+(cell%3===0?3:0);
    const mouthY=y+[69,41,2,2,2,2][cell]*w/512;
    const env=envelope(f.line.voice,at-.07),open=env**1.14;
    if(open>0){
      const width=(20+5*cos(at*24))*w/512;
      disk(g,mouthX,mouthY,width,'#3d2020',open*.43);
      if(open>.4)disk(g,mouthX,mouthY-open*2,width*.76,cream,.13*open);
    }
    const beam=step(at,.12,.66)*(1-step(at,.9,1.35));
    star(g,210-54+97*step(at,.17,1.18),mouthY-64,23,gold,beam*.71);
    fade(g,453,287,ink,.94);
    halo(g,165,543,117,gold,.39,.57);
  }
  function sendPower(g,t,push,cast,reduced) {
    const x=187,y=312;
    const u=push?step(t,.36,.56):0;
    rect(g,0,0,420,740,'#061327c9');
    for(const dx of [-37,-24,24,37]){
      line(g,x+dx,0,x+dx,740,'#07111b',11);
      line(g,x+dx,0,x+dx,740,'#4f5f7d',3);
    }
    cel(g,'eHands',u>.51?5:4,x,y+2*u,295);
    const col=u>.51?mint:gold;
    halo(g,x,y,112,col,.39+.13*sin(7*t));
    if(!push)pulse(g,x,y+3,61,t,gold);
    if(cast==='kizaru' && !reduced)hand(g,x+20,y-9,453,push?t+.16:.13,-.09);
    if(push) {
      if(t>.37)ring(g,x,y,59+161*step(t,.37,1.09),'#85faff83',2);
      star(g,x,y,99,col,step(t,.34,.49)*(1-step(t,.46,.89)));
    }
    above(g,'Wide recovery',push?'RETURN BANK   /   DISCHARGING':'RETURN BANK   /   100%   •   SINGLE USE',t,gold);
    if(!push){
      plaque(g,27,496,366,113,'#071425ee',gold);
      type(g,'After recovery',45,522,14,cream,'left','mono');
      type(g,'Return to Mars',45,551,17,cream,'left','copy');
      type(g,'0%',373,551,20,red,'right');
      type(g,'Local flight',45,581,17,cream,'left','copy');
      type(g,'Available',373,581,17,mint,'right','copy');
    }
  }
  function lamps(g,t,lit=true){
    panel(g,'eArcadia',1,-17,-85+19*sin(t*.3),454,905);
    rect(g,0,0,420,740,'#091022a3');
    for(const d of [-1,1])for(let k=0;k<5;k++) {
      const u=sat((lit?t:5-t)*2.3-k-(d>0?.47:0));
      const x=d<0?4:370,y=72+k*64+d*11;
      if(!u)continue;
      for(let j=0;j<5;j++){rect(g,x+j*9,y,5,8,gold);rect(g,x+j*9,y+10,5,5,cream);}
      halo(g,x+22,y+8,69,gold,u*.59,.86);
    }
    motes(g,t,'#ffc572b3',39,-47,27);
  }
  function opening(g,f,q,beat,t) {
    const id=f.node.id;
    if(beat==='storm') {
      panel(g,'eArcadia',0,-37+(f.reduced?14:8.6*t),-76,462,918);
      for(let i=0;i<3;i++)halo(g,64+110*i+14*t,268+46*i,152,'#ffc184',.25,.56);
      motes(g,t,'#fed28ba1',111,31,160);
      fade(g,198,542,'#110b1e',.93);
      type(g,'2049     /     MARS',31,360,15,cream,'left','mono');
      type(g,'Arcadia Planitia',30,399,36,cream,'left');
      line(g,31,432,31+180*step(t,.46,1.22),432,gold,2);
      type(g,'NINE CITIES BELOW THE DUST',32,459,14,gold,'left','mono');
      return;
    }
    if(['cave','shaft','call','rig','windows'].includes(beat)){
      if(beat==='cave')cityGrid(g,t,false);
      else lamps(g,t,beat==='windows');
      const stable=beat==='windows';
      if(beat==='cave'||beat==='shaft'){
        if(beat==='cave') {
          for(let j=0;j<12;j++) {
            const v=fract(t*.33+j*.07);
            part(g,'link',8,45+j*28+18*sin(j),v*v*756,10+j*2,0,j+t*4);
          }
          burn(g,118,173,t-.47,.86);burn(g,284,282,t-.98,1.04);
        }
        above(g,'Emergency power','THE GRID   /   BLACK START REQUIRED',t,gold);
        if(beat==='shaft') {
          for(let i=0;i<3;i++){
            const x=110+100*i;
            hatch(g,x,236,66,t*.19);
            label(g,x,297,'12 MW',gold);
          }
          type(g,'+  4 MW  /  LIFE SUPPORT',210,327,14,cream,'center','mono');
        }
        portrait(g,f,206);
      } else {
        car(g,210+7*sin(t*2),mix(244,181,sm(t*.47)),201,.07*sin(t*2),t,stable?step(t,0,1.67):0);
        if(!stable) {
          tug(g,211,350+13*sin(t*2),83,t,.042*sin(t*2));
          cable(g,{x:210,y:267},{x:211,y:341},t,gold,8);
        }
        above(g,stable?'Last car clear':'Shaft 09',stable?'36 RIDERS   /   ALL ACCOUNTED FOR':'SALVAGE TEAM   /   LAST CAR',t,stable?mint:gold,77);
        portrait(g,f,226);
      }
      return;
    }
    if(beat==='switch' && f.finished) {
      room(g,.77,0,t,true);
      if(!f.reduced)hand(g,349,341,295,min(.22,f.rest||0),-.07);
      above(g,'Private line','ROOM 001   /   MANUAL DISCONNECT',t,gold);
      return;
    }
    const black=id==='broadcast'||id==='outbound';
    room(g,black?.07:.77,beat==='cup'?min(.999,t/2.16):0,t,beat==='switch');
    if(beat==='cup'){
      g.save();g.translate(0,-102);room(g,.59,min(.999,t/2.16),t);g.restore();
      fade(g,425,315,ink,.99);portrait(g,f,157,-1);return;
    }
    if(beat==='switch'){
      above(g,'Private line','MIRA   /   YOUR SISTER',t,gold);
      portrait(g,f,251,-1);
      return;
    }
    if(beat==='desk'){
      fade(g,232,508,ink,.84);
      dailyMap(g,25,96,370,176,t);
      portrait(g,f,292);return;
    }
    if(beat==='receipt'||beat==='departure'){
      if(beat==='receipt'){
        rect(g,0,0,420,740,'#030818e8');
        type(g,'ARCADIA   /   RELAY',210,318,24,cream);
        type(g,'18:42   MRT    /    TRANSMITTING',210,359,13,blue,'center','mono');
        type(g,'AWAITING REPLY',210,414,14,gold,'center','mono');
        line(g,62,387,62+296*sm(t/1.7),387,blue,1.8);
      } else {
        background(g,'orbit',t);
        rect(g,0,0,420,740,'#090f27a0');
        tug(g,210,520-139*sm(t*.57),98,t,0,1.51);
        type(g,'Destination     Earth',210,180,25,cream);
        type(g,'Return power      100%',210,224,21,mint);
      }
      return;
    }
    plaque(g,25,84,370,383,'#020f22ee',blue);
    type(g,beat==='parts'?'SALVAGE RIG   /   MATCH':'PUBLIC ENGINEERING FEED',44,113,14,blue,'left','mono');
    dawn(g,210,267,206,t,beat==='clamps'?(t-.19)/.67:4,.083*sin(t));
    for(let j=0;j<4;j++)rect(g,164+25*j,409,17,5,(beat!=='clamps'||t>.41+.7*j)?mint:'#49506b');
    const inset=beat==='monitor'||beat==='mail';
    type(g,beat==='mail'?'DRAWINGS + LETTER':'D–01   /   48 t   •   40 MW',inset?256:210,438,16,cream);
    if(inset)portrait(g,f,159,-1);
  }
  function dailyMap(g,x,y,w,h,t,days=0){
    plaque(g,x,y,w,h,'#091629f2',gold);
    type(g,'ARCADIA   /   CITY LIGHTS',x+16,y+24,14,cream,'left','mono');
    for(let i=0;i<9;i++) {
      const district=(i+9-floor(t*.75)%9)%9;
      const u=days===7?i===8&&t<1.2:days===0?i===8:district<2;
      const p=x+15+i*(w-28)/9;
      rect(g,p,y+47,(w-30)/9-6,46,u?'#e9a054':'#17314c');
      type(g,String(i+1),p+14,y+70,13,u?ink:cream,'center','mono');
    }
    type(g,'AIR  9/9     HEAT  9/9     WATER  0/9',x+16,y+121,12.4,blue,'left','mono');
    type(g,days===7?'PRIVATE   /   —':days?'ROTATION   /   TWO DISTRICTS':'ROOM 001   /   SWITCH PENDING',x+16,y+148,13,gold,'left','mono');
  }
  function veil(g,x,y,r,color,a) {
    g.save();g.translate(x,y);g.globalAlpha*=sat(a);
    rect(g,-r,0,2*r,1.4,color);rect(g,0,-r,1.4,r*2,color);
    for(let k=0;k<4;k++){
      ring(g,0,0,r*.61,color,1.8,k*PI/2+.14,k*PI/2+1.34);
    }
    disk(g,0,0,3,color);g.restore();
  }
  function sail(g,t,view=false) {
    const u=step(t,0,2.36),r=150;
    const x=211-72*u,y=338-56*u;
    g.save();g.translate(x,y);g.rotate(.13+t*.27);
    const img=V.tile('link',5);
    // Each petal has its own hinge angle, centrifugal drift and spin.
    for(let i=0;i<8;i++){
      const a=i*PI/4,b=a+PI/8;
      const q=step(t,.027*i,1.79+.097*i);
      const len=(126+(i*117)%145)*q;
      g.save();g.translate(len*cos(b),len*sin(b));g.rotate((i%2?1:-1)*q*(1+i*.42));
      g.beginPath();g.moveTo(0,0);g.arc(0,0,r+3,a,a+PI/4+.002);
      g.closePath();g.clip();draw(g,img,0,0,r*2);g.restore();
    }
    g.restore();
    if(u>.01) {
      hatch(g,x,y,49+67*sm(u*2),t*2);
      star(g,x,y,107,cream,step(t,0,.16)*(1-step(t,.16,.69)));
      ring(g,x,y,230*sm(t*.68),'#ffe7c595',1.5);
    }
    tug(g,x,y-76*u,74,t,-.05-u*.51,view?.23:1.05);
  }
  function flash(g,f,b,t) {
    background(g,'orbit',t);
    motes(g,t,cream,30,165,18);
    if(b==='glide'){
      draw(g,V.tile('link',5),210,325,219,197,t*.28);
      tug(g,210,325,65,t);
      above(g,'Earth orbit','RETURN BANK   /   100%     •     AIR   /   220 DAYS',t,mint);
    } else if(b==='tear') {
      sail(g,-1+.01*t);
      const u=sm(t*.82);
      for(let i=0;i<4;i++) {
        line(g,225,328,233+91*min(1,u+i*.14),338+18*i-8*u,cream,1.7);
        star(g,233+91*min(1,u+i*.14),338+18*i-8*u,12,gold,u);
      }
      portrait(g,f,243,1);
    } else if(b==='split')sail(g,t-.16);
    else{
      dailyTracks(g,12,152,396,200,t,'raw',0);
      above(g,'First flash','02:13:10 UTC    /    SOURCE UNKNOWN',t,red);
      for(let i=0;i<7;i++)star(g,65+46*i,170+135*fract(i*.818+t*.19),10,cream,.37);
    }
  }
  function dailyTracks(g,x,y,w,h,t,mode,count=0,u=1) {
    plaque(g,x-3,y-3,w+6,h+6,'#040f20ef','#699bbd');
    globe(g,x,y,w,h,t,mode,u,count);
    for(const i of [0,1]){
      const sx=x+(w-14)*i;
      line(g,sx,y,sx+14,y,blue,2);
      line(g,sx,y+h,sx+14,y+h,blue,2);
    }
  }
  // The same building, from the same side, when each controller
  // supplies the record which will later overturn the first report.
  const stations={duplicate:0,west:0,east:1,north:2,same:0,times:1,raw:2,later:1};
  function desk(g,b,t,review) {
    const idx=stations[b],color=[blue,gold,'#b6ccf1'][idx];
    panel(g,'eDesks',idx,0,-48);
    const w=step(t,0,.88);
    if(!review) {
      const lamp=.54+.41*cos(5*t+.5);
      for(const d of [-1,1]){
        const x=210+d*[146,101,87][idx],y=[87,58,118][idx];
        halo(g,x,y,92,red,lamp*.78,.82);
        halo(g,x,507,106,red,lamp*.22,.41);
      }
    }
    // Snow outside the Russian watch floor. Traffic is still moving in
    // the streets while the room is looking at the provisional tracks.
    g.save();g.beginPath();g.rect(24,159,371,286);g.clip();
    if(idx===2)motes(g,t,'#e9f4ffbf',115,39,26,.9);
    if(idx===1)halo(g,243,275,137,'#ffce82',.26+.13*sin(t*1.4));
    else if(idx===0)for(let j=0;j<12;j++){
      const x=29+371*fract(t*.068+j*.39);
      star(g,x,399+1*sin(j*63),2.2,gold,.69);
      line(g,x,403,x+1,418+3*sin(t*7+j),'#ffbd5473',1);
    }
    g.restore();
    rect(g,0,0,420,740,idx===1?'#03102743':'#0310272a');
    fade(g,0,255,ink,.66,true);
    fade(g,384,356,ink,.96);
    if(['west','east','north'].includes(b)){
      const x=idx===1?267:12;
      const local=['22:15','10:15','05:15'][idx];
      g.save();g.globalAlpha*=w;
      plaque(g,x,431,140,77,'#031427ec',color);
      type(g,'HOTLINE',x+12,449,12,color,'left','mono');
      for(let j=0;j<31;j++){

        const h=3+10*(.5+.5*sin(t*7+j*2.75))*abs(sin(t*3+j*.58));
        rect(g,x+13+j*3.72,468-h/2,2,h,color);
      }
      type(g,local+'   LOCAL',x+12,491,13,cream,'left','mono');
      g.restore();
    }
  }
  function roomOps(g,t,alarm=false) {
    if(alarm) {
      panel(g,'eVoyage',2,0,-50,420,840);
      for(let j=0;j<3;j++) {
        const pulse=(.5+.5*cos(7.44*t-.31*j))**1.3;
        halo(g,87+123*j,153,89,red,.55*pulse,.71);
        halo(g,87+123*j,500,85,red,.19*pulse,.45);
      }
      rect(g,0,0,420,740,'#030c214f');
    }else{
      panel(g,'ePlaces',0);
      rect(g,0,0,420,740,'#000b2080');
    }
    for(let i=0;i<2;i++){
      const x=20+i*380;
      halo(g,x,98,102,alarm?red:blue,.38+.22*sin(t*6+i));
      for(let j=0;j<7;j++)rect(g,x-7,422+j*6,18*fract(t*.36+j*.3),2,alarm?red:blue);
    }
    fade(g,404,336,ink,.94);
  }
  // The reconstructed track stays put when the observer changes. It is
  // also the civil feed that Moscow sees on the ice, two days later.
  function escortArc(g,t,share=false,arctic=false) {
    const x=203,y=176,w=319;
    plaque(g,36,115,348,219,'#041428ed',mint);
    const u=share?1:step(t,0,2.83),r=w*.425,a=PI*(1-u);
    const lane=196;
    g.save();
    g.beginPath();g.rect(38,149,344,182);g.clip();
    for(const d of [-9,9])line(g,46,lane+d,374,lane+d,'#78edfd84',1.3);
    line(g,43,lane,379,lane,'#78edfd33',15);
    if(u>0)ring(g,x,y,r,gold,2.4,a,PI);
    const px=42+307*(share?1:step(t,1.31,5.81));
    for(let d=0;d<5;d++) {
      const k=PI-(PI*d+.68)/4.5;
      if(k>=a)drone(g,1,x+r*.8*cos(k),y+21+r*.79*sin(k),19,t,k-1.57,.82);
    }
    tug(g,x+r*cos(a),y+r*sin(a)-31*step(u,.91,1),23,t,a-.15,.41);
    part(g,'fleet',5,px,lane,43,50,PI/2);
    line(g,46,lane,px-28,lane,cream,.75);
    g.restore();
    label(g,211,138,arctic?'708    /    LIN WEI’S FILE':'708    /    OVERHEAD TRACK',blue);
    if(share) {
      const progress=step(t,.6,2.25);
      line(g,241,369,241+133*progress,369,mint,2.5);
      type(g,progress===1?'SENT  /  US + RU':'CN   /   UPLOAD',307,355,13,progress===1?mint:gold,'center','mono');
    }
  }
  function passage(g,f,b,t) {
    const evidence=f.node.id==='records',copy=b==='copy';
    // The clocks continue through the two replies. Never restart the boat
    // at the edge of the floe on the reverse shot.
    const rows=f.lines,u=evidence?0:f.t-rows[2].start;
    const russian=evidence?1:step(u,.34,.97);
    const american=evidence?1:step(f.t-rows[3].start,.30,.93);
    const shared=evidence||copy;
    const travel=evidence?1:step(f.t-rows[3].start,.88,f.total-rows[3].start+.82);
    const sy=425-253*travel,sx=211+19*cos(travel*4.02);
    // Match heading to the boat's tangent and leave a rippled wake
    // attached to the stern rather than to the moving chart.
    const yaw=Math.atan2(-76*sin(4.02*travel),318);
    background(g,'polar',evidence?9.2+t:u*.71);
    if(!evidence) {
      for(let side=0;side<2;side++){
        const d=side?1:-1,k=side?american:russian;
        const x=210+d*(107+49*k),y=218+39*k;
        for(let j=-1;j<=1;j++){
          const end=210+45*sin(j*.48);
          const xx=x+d*(j===0?0:23)+d*sin(j+u*1.13)*4,yy=y+89*j+4*cos(u+j);
          if(k<1) {
            g.save();g.globalAlpha*=1-k;
            const a=Math.atan2(xx-end,317-yy),nose=(j===0?53:37)*.43;
            line(g,xx-sin(a)*nose,yy+cos(a)*nose,end,317,red,.9);
            veil(g,end,317,18,red,.78);g.restore();
          }
          const initial=Math.atan2(xx-end,317-yy);
          drone(g,side?0:2,xx,yy,j===0?53:37,u,mix(initial,d*(PI+.85),k),1);
        }
      }
      const power=sm(travel*6);
      g.save();g.translate(sx,sy);g.rotate(yaw);
      if(power)for(const d of [-1,1])for(let j=0;j<20;j++){
        const v=fract(u*.85+j*.458);
        const x=d*(10+22*v),y=25+115*v;
        g.globalAlpha=.64*(1-v)*power;
        line(g,x,y,x+3*d,y+8+3*cos(9*u+j),cream,2.6);
      }
      g.restore();
      halo(g,sx,sy,46,mint,.21);draw(g,art('link_boat'),sx,sy,35,76,yaw+PI);
      star(g,sx,sy+26,9,gold,.67+.32*sin(u*8));
    }
    if(shared){
      const v=evidence?step(t,.68,4.97):step(t,-1.35,5.12);
      const fx=evidence?217+192*v:289-19*sin(t);
      const fy=evidence?229-351*v:sy+86-69*v;
      const w=evidence?138-68*v:74;
      g.save();g.translate(fx,fy);g.rotate(PI+.073*sin(t)+(evidence?.68*step(t,.35,1.57):0));
      for(const d of [-1,1]) {
        g.save();g.rotate(PI);flame(g,d*w*.119,w*.433,w*.046,w*.39,t,gold);g.restore();
      }
      draw(g,art('felon'),0,0,w,w*1.07);
      g.restore();
    }
    fade(g,370,370,ink,.94);
    if(!evidence) {
      for(let k=0;k<2;k++){
        const loading=k?american:russian,x=22+194*k;
        countLabel(g,x,111,k?'US    /    REC 02':'RU    /    REC 01',
          !loading?'Tracking':loading<1?'Saving…':'Hold saved',loading===1?mint:gold,179);
        if(loading)rect(g,x,163,179*loading,2,mint);
      }
      portrait(g,f,192);
    }else {
      for(let k=0;k<2;k++) {
        const x=18+k*195,v=step(t,.17+.45*k,1.7+.45*k);
        plaque(g,x,310,186,130,'#05172de5',k?blue:gold);
        type(g,k?'WASHINGTON':'MOSCOW',x+16,333,13,k?blue:gold,'left','mono');
        for(let j=0;j<28*v;j++) {
          const h=4+23*(.52+.48*cos(j*1.24))*abs(sin(j*.71));
          rect(g,x+15+j*5.54,384-h,3,2*h,k?blue:gold);
        }
        if(v===1)type(g,'14:11:26 UTC',x+94,420,15,cream,'center','mono');
      }
      if(t>2.15){
        const v=step(t,2.15,3);
        line(g,209,456,209-169*v,456,mint,2.2);
        line(g,209,456,209+169*v,456,mint,2.2);
        label(g,209,480,'HOLD RECORDS   /   MATCH',mint,14);
      }
    }
  }
  function chronometer(g,y,focus,extra=false) {
    const times=['02:13:10','02:16:31','02:17:26','02:20:08'];
    const labels=['First flash','China authorizes','Russia authorizes','US launches'];
    plaque(g,38,y,344,144,'#061125ed','#b78979');
    for(let k=0;k<4;k++) {
      const selected=focus===k||extra && k===0;
      if(selected)rect(g,40,y+6+k*33,340,32,'#73423986');
      type(g,times[k],53,y+23+k*33,16,selected?gold:cream,'left','mono');
      type(g,labels[k],164,y+23+k*33,15,selected?gold:cream,'left','copy',202);
    }
  }
  function source(g,t,same=false){
    const y=123,k=same?step(t,0,2.2):0;
    for(let j=0;j<2;j++) {
      const x=mix(17+195*j,114,k);
      plaque(g,x,y,186,159,'#09182dfa',j?gold:blue);
      type(g,'CONSOLE   '+(j?'B':'A'),x+13,y+23,14,cream,'left','mono');
      for(let i=0;i<5;i++)line(g,x+13,y+40+i*16,x+173,y+40+i*16,'#5285af62');
      for(let i=0;i<36;i++){
        const a=i*4.38,h=21*sin(i*.26)*sin(PI*i/36)+7*cos(i*.87);
        rect(g,x+15+a,y+71-h,2.5,abs(h)+2,i<34*step(t,0,1.16)?gold:blue);
      }
      type(g,'FEED   A–0417',x+91,y+130,16,same?mint:cream,'center','mono');
    }
    if(same && k>.95)label(g,208,305,'ONE INPUT   /   TWO DISPLAYS',mint,13);
  }
  // A positive track is shown with the source that produced it. The
  // analytical dotted arcs live on the warning desk only.
  function smoke(g,x,y,age,size,dir=1,alpha=1){
    if(age<=0||age>=2.16)return;
    const q=step(age,0,1.38),index=q*4.99,i=floor(index);
    const a=(1-step(age,1.16,2.14))*alpha;
    const w=size*(.15+.85*q);
    for(let k=0;k<2;k++){
      const f=1-abs(index-i-k);
      part(g,'launch',6+i+k,x+dir*q*w*.23,y-q*w*.17,w,.78*w,dir*.11*q,a*f,dir<0);
    }
  }
  function silo(g,k,t,shake){
    // In plate coordinates the centre of each hatch is at y=834.
    const rise=max(0,t-.56),boost=rise*63+rise*rise*112;
    const tracking=step(boost,139,613);
    const bob=shake?sin(122*t)*expShake(t):0;
    const y=-167+tracking*153+bob;
    const dx=shake?2*sin(t*78)*expShake(t):0;
    g.save();
    panel(g,'eSalvo',k,-6+dx,y,432,864);
    const y0=y+705,x0=210+dx;
    // Separate, more distant silos remain behind the horizon. The exhaust
    // trail stays in the world as its engine moves away from it.
    for(const side of [-1,1]){
      const age=t-(side<0?.73:1.02),u=max(0,age);
      if(age<=0)continue;
      const x=x0+side*(74+7*u*u),ground=y0-[121,149,134][k];
      const tail=ground+46-32*u-67*u*u;
      g.save();g.beginPath();g.rect(x-59,-50,118,ground+50);g.clip();
      for(let j=0;j<10;j++){
        const h=.54+j*.136;
        if(h>u)break;
        smoke(g,x-6*side*(u-h),ground+44-32*h-67*h*h,u-h+.1,38,side,.83);
      }
      part(g,'launch',k,x,tail-23,[7,8,6][k],46,.015*side);
      flame(g,x,tail,3.8,77,t,'#ffb466',.78);
      halo(g,x,tail,18,cream,.69);g.restore();
      smoke(g,x,ground+4,u,69,side,.78);
    }
    if(k===1)motes(g,t,'#c7e3ffb6',62,53,26);
    g.translate(x0,y0);
    // Retract two halves of the lid from the centre. Reveal the nose from
    // inside the shaft; the lower fuselage stays behind the near wall.
    const open=step(t,.03,.63);
    disk(g,0,0,73,'#0a0f1b',.17);
    for(const d of [-1,1]){
      g.save();g.scale(d,1);g.beginPath();g.rect(open*73,-19,76,44);g.clip();
      disk(g,0,-1,74,'#9c8e95',.161);
      disk(g,0,-1,66,'#483e48',.143);
      disk(g,0,-1,64,'#b69a88',.14);
      disk(g,0,-1,19,'#635765',.13);g.restore();
    }
    const len=[153,178,176][k],height=len-boost;
    const delta=(k===0?1:-1)*tracking;
    g.save();g.beginPath();g.rect(-260,-920,520,925);g.clip();
    if(rise>0){
      g.save();g.translate(delta*27,height);g.rotate(delta*.113);
      const glow=step(rise,.42,.85);
      flame(g,0,0,12,155,t,'#ff904c',glow);
      flame(g,0,1,6.9,94,-t,'#ffe698',glow);
      const w=[23.5,29,22.6][k];
      part(g,'launch',k,0,-len*.5,w,len);
      halo(g,0,3,45,gold,glow,.88);g.restore();
    }
    g.restore();
    const under=step(t,.44,.98)*(1-step(t,1.45,2.18));
    halo(g,0,-8,167,'#ff9746',under,.63);halo(g,0,-3,162,cream,.74*under,.09);
    // The wake is shed at the previous nozzle position, not painted to the jet.
    for(let i=0;i<13;i++){
      const when=.96+i*.12,q=rise-when;
      if(q<=0)continue;
      const h=len-(when*63+when*when*112);
      smoke(g,delta*27,h+34*q,q+.07,81+46*q,1-2*(i%2),.87);
    }
    for(let i=0;i<6;i++) {
      const d=i%2?1:-1;
      const a=t-.51-i*.075;
      smoke(g,d*(28+i*8+a*27),11,a,147+i*11,d);
    }
    g.restore();
    function expShake(t){return 1.6*step(t,.46,.86)*(1-step(t,1.1,2));}
  }
  function launch(g,f,b,t){
    const first=b==='two',dual=first?.98:.61;
    // The incoming call opens a second camera. Both clocks remain on
    // screen until the satellite record replaces the ground view.
    const split=step(t,dual-.43,dual+.24),map=step(t,3.61,4.21);
    // The opaque tracking board fully covers the launch cameras.
    for(let i=0;i<2 && map<1;i++) {
      if(i && split===0)continue;
      const sx=i?420-split*210:0,w=i?210*split:420-210*split;
      g.save();g.beginPath();g.rect(sx,0,w,538);g.clip();
      g.translate(sx+w*.5-210,-81);
      silo(g,first?i:2,t-(i?dual:0)-.31,!f.reduced);
      g.restore();
      if(i)line(g,sx,51,sx,523,cream+'ce',1.7);
      const tick=first?['02:16:31','02:17:26']:['02:20:08','02:20:08'];
      const text=first?['CHINA  →  US','RUSSIA  →  US']:['US  →  CHINA','US  →  RUSSIA'];
      g.save();g.beginPath();g.rect(sx,0,w,539);g.clip();
      fade(g,416,122,ink,1);g.restore();
      if(w>115){
        g.save();g.globalAlpha=step(w,115,178);
        label(g,sx+w*.5,474,text[i],cream,14);
        label(g,sx+w*.5,503,tick[i]+' UTC',gold,12.5);
        g.restore();
      }
    }
    if(!map)above(g,first?'Launch confirmed':'Counterstrike','EARTHWIRE   /   NUCLEAR ALERT',t,red);
    if(map>0) {
      g.save();g.globalAlpha*=map;
      rect(g,0,0,420,740,ink);
      roomOps(g,t,true);
      dailyTracks(g,17,156,386,180,t,'launch',first?2:4,step(t,3.48,4.96));
      above(g,first?'Two routes active':'Four routes active','MULTIPLE ICBMs   /   TRACKS CONFIRMED',t-3.61,red);
      label(g,210,383,first?'CN → US    /    RU → US':'CN → US     RU → US     US → CN     US → RU',gold,12.3);
      type(g,'FIRST FLASH   02:13:10 UTC',210,438,14,cream,'center','mono');
      g.restore();
    }
  }
  function control(g,f,b,t){
    if(b==='reef')return reef(g,t,f.reduced);
    if(b==='gate')return gate(g,t,f.reduced);
    if(b==='two'||b==='four')return launch(g,f,b,t);
    const {id}=f.node,alert=['alarm','alarmAgain','alarmLast','red','two','four','second','beacon'].includes(b);
    const office=stations[b]!==undefined;
    if(office)desk(g,b,t,id==='rewind');
    else if(!['stand','both','copy','letter'].includes(b))roomOps(g,t,alert);
    const tone=alert?red:blue;
    const title={
      alarm:'Unidentified tracks',alarmAgain:'Telemetry lost',alarmLast:'Unidentified tracks',mail:'Unregistered message',
      rules:'Strategic alert',blind:'Three closed networks',duplicate:'Washington',east:'Beijing',north:'Moscow',
      west:'Washington',guess:'First report',two:'Two launches confirmed',four:'Four routes active',origin:'Salvage rig',
      answer:'Origin found',seen:'Incoming vehicles',closed:'Airspace closed',later:'Launch timeline',second:'Second strike pending',
      seal:'Verification requested',radio:'Emergency channel',beacon:'Open transmission',bend:'Target redirect',
      standDown:'Second strike suspended',sites:'Pursuit network',
      red:'Hostile 001',hold:'Second launch on hold',tag:'Beacon active',arc:'The missing turn',share:'A gap in the fan',
      ice:'Independent reports',stand:'First hold',both:'Both sides stop',copy:'Rescue lane open',
      coalition:'World Coalition',watch:'Support flights',socket:'Recovery coupling',legacy:'Orbital rescue frame',
      keys:'Transfer pending',rewind:'First flash review',same:'Reed releases the audit',times:'Lin releases the timeline',
      raw:'Volkova opens the blind spot',restored:'The missing seconds',proof:'Evidence accepted',
      waveform:'End of recording',audit:'Final finding',manual:'Joint dispatch',invite:'A private invitation',
      year:'Joint Warning Center',gap:'Open sensor feeds',join:'Corroborated return',rescue:'One rescue capsule',
      civil:'Flight 001',ghost:'Identification requested',visitor:'Arcadia to Earth',welcome:'Arrival confirmed',routes:'Open skies'
    }[b];
    const subtitle={
      blind:'RAW TRACKS LOCKED    /    3 REGIONS',rules:'FICTIONAL CRISIS PROTOCOL   /   2049',alarm:'02:13:10 UTC    •    NO LAUNCH ORIGIN',
      alarmAgain:'UNREGISTERED   /   SENSOR LOSS',alarmLast:'AWAITING FLIGHT NUMBER',mail:'02:13:07 UTC    •    STORED BEFORE FLASH',
      guess:'SOLID   OBSERVED      /      DASHES   ESTIMATED',two:'CN → US   /   RU → US     •     MULTIPLE ICBMs',
      four:'US → CN   /   US → RU     •     MULTIPLE ICBMs',seen:'OBSERVED   /   CN + RU',later:'FIRST FLASH    ≠    US LAUNCH',
      standDown:'THREE CAPITALS   /   ONE COMMON TARGET',sites:'AUTONOMOUS BASES   /   SHIPPING EXCLUDED',
      second:'TARGETS SELECTED    /    NO NEW LAUNCH',red:'THREE INDEPENDENT CONTACTS',
      watch:'ORDERS LIMITED TO CAPTURE AND RECOVERY',coalition:'TEMPORARY JOINT CONTROL   /   D+6',
      keys:'ALL THREE COUNTRIES MUST STAND DOWN',rewind:'D+16    /    ORIGINAL FEEDS',
      times:'FIRST FLASH   /   ACTUAL US LAUNCH',civil:'MARS   →   EARTH     •     PASSENGER SERVICE',
      year:'NO LAUNCH AUTHORITY',rescue:'INTERNATIONAL RESCUE    /    DISPATCHED',
      join:'CONFIRMED BY TWO STATIONS',gap:'THE FIRST REPORT IS THE BLIND SPOT',
      welcome:'HONOLULU    /    CLEARED TO LAND',routes:'FREIGHT   /   PASSENGERS    /    RESEARCH'
    }[b];
    if(b==='letter') {
      rect(g,0,0,420,740,'#070e1a');
      type(g,'02:13:07   UTC',34,207,16,gold,'left','mono');
      line(g,34,229,380,229,'#c49867',1);
      const rows=f.line.words.split('\n');
      rows.forEach((str,i)=>{
        g.save();g.globalAlpha=step(t,.34*i,.34*i+.53);
        type(g,str,34,273+i*29,20,cream,'left','copy',355);g.restore();
      });
      return;
    }
    if(b==='oldTicket'){
      above(g,'Approach request','PACIFIC   /   SELECT ARRIVAL GATE',t,blue);
      invitation(g,t+(f.rest||0),true);return;
    }
    if(['arc','share'].includes(b)){
      escortArc(g,t,b==='share',id==='first');portrait(g,f,223);
    } else if(b==='proof'||b==='audit') {
      const data=b==='proof'?['SEALED   /   ALL FOUR ROUTES','06:14   BOARDING     •     06:17   RAIL','FLIGHT 708    /    LANE CLEAR','ARCTIC    /    TWO COPIES']:
        ['NO THREAT IN ORIGINAL REQUEST','LATER PROVOCATION   /   CONFIRMED','UNCREWED SYSTEMS    /    DAMAGED','PURSUIT ORDER    /    WITHDRAWN'];
      data.forEach((str,k)=>{
        const y=174+67*k,u=step(t,k*.48,k*.48+.31);
        plaque(g,28,y,364,49);rect(g,29,y+7,3,34,u?mint:gold);
        if(u)type(g,str,43,y+25,14,cream,'left','mono',328);
      });
    } else if(['duplicate','same'].includes(b)){
      source(g,t,b==='same');portrait(g,f,246);
    } else if(['times','later'].includes(b)){
      chronometer(g,157,3,true);portrait(g,f,232);
    } else if(['origin','answer','restored','raw'].includes(b)){
      const replay=id==='rewind';
      g.save();g.translate(53,55);g.scale(.75,.75);
      sail(g,replay?max(0,2.43-.71*t):b==='origin'?1.64:0,true);g.restore();
      if(b==='origin'||b==='answer'||b==='raw')portrait(g,f,193);
      if(b!=='raw')label(g,210,433,replay?'02:13:07    /    ORIGINAL FEED':'02:13:10    /    RECOVERY RING',gold);
    } else if(['stand','both','copy'].includes(b)){
      passage(g,f,b,t);
    } else if(['keys','coalition','watch'].includes(b)){
      dailyTracks(g,17,148,386,176,t,b==='watch'?'quiet':'joint',0,step(t,0,1.41));
      if(b==='keys') {
        ['US','CN','RU'].forEach((str,k)=>countLabel(g,31+k*122,339,str,'Locked',gold,112));
      } else if(b==='watch') {
        ['UK + FR   /   MONITORING','IN   /   CLOCK CHECK','KR + JP   /   CIVIL RESCUE'].forEach((str,k)=>
          type(g,str,36,362+32*k,16,cream,'left','mono'));
      }
      portrait(g,f,175);
    } else if(['socket','legacy'].includes(b)) {
      const linked=step(t,.49,2.06);
      draw(g,art('tridentFrame'),210,297,328,233,0,.61);
      hatch(g,210,296,154-87*linked,t,1);
      for(let i=0;i<3;i++){
        const x=72+138*i;
        draw(g,art(planes[i]),x,441-38*linked,77,85,0,1);
        star(g,x,427-38*linked,11,mint);
      }
    } else if(b==='manual'||b==='invite'){
      if(b==='manual') {
        dawn(g,210,279,171,t);
        label(g,210,419,'DAWN ONE   /   STARTUP MANUAL',blue);
        label(g,210,448,'TO   MIRA   /   ARCADIA GRID',mint);
      } else invitation(g,t,false);
    } else if(b==='waveform'){
      const p=sm(t/4.8);
      plaque(g,27,182,366,196);
      for(let i=0;i<101;i++){
        const a=1+24*sin(i*5.48)**2*abs(cos(i*.24));
        rect(g,44+i*3.29,267-a,1.93,a*2,p>i/101?mint:'#405f84');
      }
      line(g,44+329*p,203,44+329*p,331,cream,1.79);
      type(g,p>.99?'END OF REQUEST':'ORIGINAL MESSAGE',210,349,14,cream,'center','mono');
    } else if(b==='seal'){
      for(let j=0;j<3;j++){
        hatch(g,81+128*j,229,95,t);
        label(g,81+128*j,302,['US–178','CN–045','RU–319'][j]);
      }
      portrait(g,f,213);
    } else {
      const [style,count,u]=({
        two:['launch',2],seen:['launch',2,1],four:['launch',4],closed:['launch',4,1],second:['guess',0],
        guess:['guess',0],east:['guess',0,1],west:['guess',0,1],north:['guess',0,1],
        blind:['raw',0],rewind:['guess',0,1],bend:['bend',3],red:['bend',3,1],tag:['bend',3,1],standDown:['bend',3,1],sites:['bend',3,1],
        routes:['civil',4],welcome:['civil',4],ghost:['raw',0],civil:['civil',4],
        year:['quiet',0],gap:['raw',0],join:['raw',0],rescue:['joint',3]
      })[b]||['raw',0];
      if(b==='year')exposure(g,5,17,145,386,189);
      else if(office) {
        g.save();g.globalAlpha=step(t,.16,.83);
        dailyTracks(g,52,108,316,142,t,style,count,u??1);
        g.restore();
      } else dailyTracks(g,17,150,386,180,t,style,count,u??step(t,.13,b==='routes'?4.25:2.74));
      if(b==='standDown'||b==='sites') {
        const locations=b==='sites'?['CARRIER','COAST','POLAR']:['US','CN','RU'];
        locations.forEach((str,k)=> {
          if(t>.24+k*.37)countLabel(g,23+k*126,351,str,b==='sites'?'Uncrewed':'On hold',b==='sites'?gold:mint,119);
        });
      }else if(b==='closed') {
        type(g,'NO ADDITIONAL LAUNCHES',210,378,16,mint);
        type(g,'HELD   /   UK   FR   IN   PK   KR   JP',210,414,13,cream,'center','mono');
      } else if(b==='year') {
        ['SHARE WARNING DATA','REGISTER FLIGHTS','HOLD FIRE DURING INQUIRY'].forEach((row,j)=>
          label(g,210,362+j*38,row,mint,14));
      } else if(['rescue','join','gap'].includes(b)) {
        if(b!=='rescue')part(g,'link',4,210,413,119,54,.08*sin(t*2));
        if(b==='rescue'){
          const u=step(t,.18,2.97);
          part(g,'launch',3,210,432,33,47,.74*(1-u));
          for(let k=0;k<3;k++){
            const a=-PI/2+tau*k/3+1.42*u,r=188-118*u;
            drone(g,k,210+r*cos(a),432+r*sin(a),38,t,a-PI/2);
          }
        }
      } else if(['alarm','alarmLast','alarmAgain'].includes(b)){
        veil(g,203,211,62+16*sin(t*7),red,.83);
        if(b==='alarmLast')label(g,210,401,'ARCHIVE   /   HOSTILE 001',red,13);
      } else if(b==='red'||b==='ghost'||b==='routes'){
        const id=b==='routes'?'FLIGHT 001':'HOSTILE 001';
        type(g,id,210,424,35,b==='routes'?mint:red);
        if(b==='red')type(g,'PURSUIT AUTHORIZED',210,462,14,cream,'center','mono');
      }
      portrait(g,f,office?237:['beacon','tag','welcome'].includes(b)?280:207);
    }
    if(id==='rewind'){
      // Retract only the forecast attached to the released evidence.
      // White sensor observations stay on the plate through all cuts.
      const idx=['same','times','raw'].indexOf(b);
      if(idx>=0){
        const x=idx===1?227:15,v=step(t,.43,2.08);
        dailyTracks(g,x,365,178,84,t,'guess',idx+v);
        label(g,x+89,465,['US','CN','RU'][idx]+(v<1?'   /   VERIFYING':'   /   CORRECTED'),v<1?gold:mint,11);
      } else if(b==='rewind'){
        const k=step(t,.23,3.04);
        plaque(g,42,346,336,70);
        line(g,57,398,361,398,'#84b2d2',1.3);
        for(let i=0;i<31;i++)rect(g,57+10.1*i,396-(i%10?2:7),1,i%10?5:12,blue);
        rect(g,356-298*k,385,4,22,gold);
        type(g,'REW   /   02:13:'+(10-3*k).toFixed(2).padStart(5,'0')+' UTC',210,368,15,gold,'center','mono');
      }
    }
    if(b==='coalition') {
      exposure(g,5,30,338,360,136,step(t,.36,.93));
      const q=step(t,.47,1.48);
      halo(g,212,368,83,blue,.21*q);
      for(let i=0;i<3;i++) {
        const x=176+53*i,y=390+25*sin(i*2.7)-q*17;
        if(t>.87+i*.25)star(g,x,y,9,mint,.52+.39*sin(7*t+i));
      }
    }
    if(title)above(g,title,subtitle||'',t,tone,77);
  }
  function recover(g,f,b,t){
    background(g,'orbit',t);
    if(b==='push'||b==='commit'&&f.finished) {
      sendPower(g,b==='push'?t:f.rest||0,b==='push',f.cast,f.reduced);
      return;
    }
    const sealed=f.node.id==='sealed';
    if(!sealed){
      const over=b==='commit' || b==='people';
      const r=over?123:142;
      fade(g,0,468,ink,.85,true);
      if(b==='cost'){
        above(g,'Wide recovery','INTERPLANETARY RETURN BANK',t,gold);
        countLabel(g,36,163,'AVAILABLE','100%',mint,157);
        countLabel(g,226,163,'AFTER USE','0%',red,157);
        path(g,[202,182,213,190,202,197],gold,2);
        tug(g,210,334,79,t);
        ring(g,210,331,95+1.7*sin(t*6),gold,2);
        for(let i=0;i<4;i++){
          const a=t*.43+i*PI/2;
          hatch(g,210+r*cos(a),334+89*sin(a),43,t);
        }
        label(g,210,479,'LOCAL FLIGHT   /   AVAILABLE',blue);
      } else {
        const close=step(t,.28,1.92);
        draw(g,art('usa_orbit'),210,372,640,886,.06,.5);
        for(let j=0;j<35;j++){
          const x=27+370*fract(j*.767),y=203+83*sin(j*3.53);
          star(g,x,y,5,gold,.51+.24*sin(j*1.4+t*2));
        }
        above(g,'Four routes',b==='commit'?'RETURN RESERVE   100%   /   READY':'CITY FEEDS   /   LIVE',t,gold);
        if(b==='commit')resolve(g,f,t);
        else portrait(g,f,over?348:253,0,571);
        if(f.line.who==='rig'){
          type(g,String(Math.floor(15185521+close*7744480+92187*t)).replace(/\B(?=(\d{3})+(?!\d))/g,','),210,334,38,cream);
          type(g,'POPULATION    /    COUNTING',210,378,14,gold,'center','mono');
        }
      }
      return;
    }
    if(b==='zero') {
      rect(g,0,0,420,740,'#030712ee');
      ['IMPACTS','NUCLEAR DETONATIONS','RETURN POWER'].forEach((title,j)=>{
        const u=step(t,.18+j*.31,.49+j*.31);
        g.save();g.globalAlpha=u;
        type(g,title,41,264+j*76,15,cream,'left','mono');
        type(g,j===2?'0%':'0',373,264+j*76,34,j<2?mint:gold,'right');
        line(g,39,296+j*76,382,296+j*76,'#42526b');g.restore();
      });
    } else if(b==='echo') {
      above(g,'Private line','PLAYBACK   /   BEFORE DEPARTURE',t,gold);
      portrait(g,f,345,0);
    } else {
      const take=b==='sealed'?1:step(t,.15,2.77),shut=b==='sealed'?1:step(t,2.45,3.38);
      const x=210,y=284;
      hatch(g,x,y,mix(91,232,sm(t*.5))*(1-shut*.47),t,1-shut);
      for(let j=0;j<4;j++) {
        const a=j*PI*.5+.79;
        for(let i=0;i<6;i++){
          const v=sat(take*1.19-i*.035),ang=a+v*1.84;
          const r=(1-v)*(203+14*i),dx=x+cos(ang)*r,dy=y+sin(ang)*r*1.15;
          if(v<1){
            line(g,dx,dy,dx+18*cos(ang-.5),dy+18*sin(ang-.5),gold,1.8);
            disk(g,dx,dy,3,cream);
          }
        }
        if(shut)ring(g,x,y,76,mint,3,a,a+shut*1.47);
      }
      if(shut>.94)label(g,210,407,'QUARANTINE   /   ALL SEALS HOLD',mint);
      else type(g,'RETURN POWER   '+Math.ceil(100-take*100)+'%',210,433,21,gold);
      tug(g,85,517-24*take,64,t,.15,.53);
    }
  }
  function sea(g,f,b,t) {
    const n=f.node,id=n.id;
    background(g,n.set,f.t);
    if(['deck','number','lift'].includes(id)){
      if(b==='carrier'||b==='raptor'||b==='mayday'||b==='safety'){
        const y=b==='carrier'?198:171;
        deck(g,210,y,t,true);
        for(let i=0;i<5 && b==='carrier';i++){
          const v=step(t,i*.24,.96+i*.24);
          drone(g,i%2?3:0,210+v*(i-2)*64,y+23+v*301,23+v*46,t,-(i-2)*.14,v);
        }
        if(b==='raptor'){
          const u=step(t,.01,1.93);
          for(const side of [-1,1]) {
            const x=210+side*61;
            path(g,[x,145,x+side*47,297,x-side*50,530],'#eefcff99',2.5);
          }
          draw(g,art('usa_raptor'),210,239+61*u,196,251,0,1-.79*step(t,1,2.3));
          hatch(g,210,218+61*u,47,t);
          portrait(g,f,201);
        }
        if(id==='lift') {
          const x=247,y0=212;
          veil(g,x,y0,32+11*sin(t*3.8),gold,.97);
          line(g,x,y0,x+54,298,gold,2.1);
          car(g,300,301,126,-.04,t,1);
          label(g,291,365,'LIFT 4    /    1 LIFE SIGN',gold);
          above(g,'Firing lockout','DECK TRACK   /   REMOVED',t,red);
          if(b==='mayday')mechanic(g,f,false);
          else portrait(g,f,216,-1);
        }
      } else {
        const x=190+34*sin(f.t*.39);
        for(const d of [-1,1])for(let i=0;i<18;i++){
          const q=fract(t*.77+i/18);
          disk(g,x+d*(12+37*q),325+q*134,6*(1-q),cream+'7e',1.7);
        }
        draw(g,art('link_boat'),x,274,95,198,.078*sin(t*3));
        if(b==='rescueRecord'){
          countLabel(g,47,427,'MECHANIC ABOARD','06:14',mint,153);
          countLabel(g,214,427,'RAIL SEVERED','06:17',gold,153);
        } else above(g,'Pacific rescue','PERSONNEL   /   1 ABOARD',t,mint);
        if(f.line.who==='tech')mechanic(g,f,true);
      }
      return;
    }
    if(n.set==='east'){
      const u=f.t/f.total,h=step(u,.31,.84),bank=sin(3*u-.72);
      // Track the liner with a long lens. The fan continues to turn but
      // never overlaps the civilian wings, even at full extension.
      const x=47+301*u+11*sin(u*5),y=197+25*bank,roll=.14*cos(3*u-.72);
      g.save();g.translate(x,y);g.rotate(roll);
      for(const d of [-1,1]){
        line(g,-41,17*d,-221,18*d-3,'#fff9dc91',2.1);
        halo(g,-36,17*d,19,gold,.29,.39);
      }
      part(g,'fleet',5,0,0,113,142,PI/2);
      star(g,-7,-52,9,red,.78*max(0,cos(7*f.t)));
      g.restore();
      const spread=step(u,.26,.69);
      for(let i=0;i<7;i++){
        const a=(i-3)*(.15+.26*spread)+.14*sin(f.t*.56);
        const r=133+34*spread,dy=(1-cos(a))*.68*r;
        const dx=sin(a)*r;
        drone(g,1,210+dx,425-110*h+dy,18+26*spread,f.t,PI+.41*a);
      }
      above(g,'Flight 708','PRIORITY LANDING REQUEST',f.t,blue);
      portrait(g,f,214);return;
    }
    if(n.set==='polar'){
      for(const d of [-1,1]) {
        for(let j=0;j<3;j++)drone(g,d+1,210+d*(105+17*j),170+81*j,(j===1?60:43),t,d*.53);
        const u=step(t,0,1.52);
        const px=210+d*114;
        line(g,px,259,mix(px,210-d*96,u),259,red,2.1);
        veil(g,210-d*96,259,39,red,u);
      }
      if(b==='frost'){
        draw(g,art('felon'),210,229+36*step(t,0,1),184,191,-.08);
        hatch(g,210,227,44,t);
      }
      portrait(g,f,231);return;
    }
    draw(g,art('tridentFrame'),210,225,334,238);
    hatch(g,210,211,59,t);
    for(const d of [-1,1]){
      const v=step(t,.12,.97);
      part(g,'link',6,210+d*(116+81*v),220+212*v,39,48,v*d*3.42,1-v);
      if(b==='guns')burn(g,210+d*112,214,t-.07,.56);
    }
    if(b==='off')label(g,210,93,t<1?'BEACON    /    ON':'BEACON    /    OFF',t<1?red:mint,14);
    portrait(g,f,248);
  }
  function fusionCut(g,f){
    const t=f.t;
    background(g,'joint',t);
    // Rendering has its own clock. A spectator never ages the pilot,
    // even if frame capture or a resize repaints the same playhead.
    const display={...f.pilot,clock:t,time:t};
    Trident.draw(g,display,()=>Renderer.storyLayer(g,display,true),(img,x,y,w,h,a)=>{
      g.save();g.globalCompositeOperation='multiply';draw(g,img,x,y,w,h,0,a);g.restore();
    },{link:(g,k,...rest)=>part(g,'link',k,...rest),fitted:V.fitted});
    if(t<1.65 || t>12.2) {
      for(let i=0;i<3;i++){
        const end=t>12,k=(i-1)*124,st=step(t,12.31,14.25);
        g.save();g.globalAlpha=end?st*(1-step(t,14.52,15.36)):1-step(t,.24+i*.41,.76+i*.41);
        const px=end?210+(1-st)*k:210+k;
        const py=end?608:427;
        g.setLineDash([8,5]);
        const tx=210+k;
        line(g,tx,185,px,py,red,1.4);g.setLineDash([]);
        if(!end){
          for(let j=0;j<4;j++){
            const r=step(t,-.11+j*.09,.39+j*.09);
            if(r && r<1){
              line(g,tx,mix(172,400,r),tx,mix(199,427,r),cream,1.5);
              halo(g,tx,mix(199,427,r),6,gold);
            }
          }
        }
        veil(g,px,py,28,red,.8);g.restore();
      }
    }
    if(t<11.79){
      const keys=['US','CN','RU'];
      for(let i=0;i<3;i++){
        const q=sat((t-[3.83,7.88,11.6][i])/.1),x=137+i*73;
        g.save();g.globalAlpha=step(t,.34,1.2);
        label(g,x,91,keys[i]+(q?'  ●':'  ○'),q?mint:gold,13);g.restore();
      }
      const captions=[[1.56,2.98,'F-22    /    TOW SOCKET'],[2.98,4.1,'J-20    /    CANARDS'],[4.1,5.38,'SU-57    /    TWIN DRIVE'],
        [6.11,7.87,'ALIGN   /   DRIVE SHAFT'],[7.87,10.23,'LOCK   /   WING ROOTS'],[10.23,11.76,'FINAL COUPLING']];
      for(const [a,b,k] of captions)if(t>=a && t<b){
        g.save();g.globalAlpha=step(t,a,a+.11)*(1-step(t,b-.11,b));
        label(g,210,119,k,cream,12.5);g.restore();
      }
      if(t>10.66){
        const u=(t-10.66)/1.13;
        ring(g,210,306,58,cream,2.4,0,tau*sat(u));
        if(u>.79)star(g,210,307,32,gold,.54+.2*sin(t*13));
      }
    } else {
      const u=step(t,11.79,12.23);
      g.save();g.globalAlpha=u*(1-step(t,14.75,15.37));
      const y=432+32*(1-u);
      fade(g,y-71,70,ink,.92);fade(g,y,110,ink,.97,true);
      line(g,41,y-34,41+338*u,y-34,mint,1.6);
      type(g,'MISSION SUCCESS',210,y,32,mint);
      type(g,'MUTUAL STRIKES CANCELED',210,y+34,14,cream,'center','mono');
      if(t>12.93){
        type(g,'WORLD COALITION',210,y+89,14,gold,'center','mono');
        type(g,'UNISON',210,y+125,43,cream);
      }
      g.restore();
      if(t>13.16)bar(g,'UNISON',step(t,13.16,13.89),gold,'WEAPONS');
    }
    if(f.line) {
      // The speaking controller is an inset, leaving both latches visible.
      const who=f.line.who;
      g.save();g.beginPath();g.rect(19,479,102,93);g.clip();
      rect(g,19,479,102,93,'#0b1934cf');
      const j=['reed','lin','anna'].indexOf(who);
      const h=f.at/(f.line.end-f.line.start);
      const phase=f.reduced?2:h<.19?0:h<(j===2?.81:.47)?1:2;
      gesture(g,'eBridge',3*j+phase,70,571,97,f.at,envelope(f.line.voice,f.at),sm(f.at*6));
      g.restore();
      caption(g,f,565);
    }
  }
  function station(g,f,b,t) {
    const id=f.node.id;
    const space=id==='short'||id==='couplers'||id==='deed';
    if(space) {
      panel(g,'eGantry',1,0,-64+19*sin(f.t*.14));
      motes(g,f.t,'#b6cffe80',34,8,-5);
    } else panel(g,'ePlaces',1);
    fade(g,0,267,ink,.7,true);fade(g,391,349,ink,.86);
    if(id==='lonely'||b==='empty'){
      motes(g,t,cream+'91',23,-5,11);
      if(b==='empty'){
        rect(g,0,0,420,740,'#010918c7');
        for(let i=0;i<3;i++){
          const text=['Interplanetary return power','Requested cargo','Cargo aboard'][i];
          const value=['0%','Dawn One','0 / 1'][i],y=251+77*i;
          g.save();g.globalAlpha=step(t,.2+i*.66,.72+i*.66);
          type(g,text,29,y,16,cream,'left','copy',241);
          type(g,value,390,y,19,gold,'right','head',129);
          line(g,29,y+27,390,y+27,'#47627d',1.3);g.restore();
        }
      } else {
        const v=step(f.t,0,3.1);
        tug(g,83,429-67*v,68,t,.11-v*.19,1-v);
        label(g,210,133,'NO CONTACTS',mint,13);
      }
    } else if(b==='allocation') {
      dailyMap(g,24,110,372,179,t,7);portrait(g,f,273);
    } else if(b==='incoming'||b==='sender') {
      const u=step(t,.2,.71);
      g.save();g.globalAlpha*=u;
      plaque(g,26,169,368,240,'#071525f2',gold);
      type(g,'E. MUSK',45,206,27,cream,'left');
      type(g,'FICTIONAL CORRESPONDENCE',45,236,12.4,gold,'left','mono');
      dawn(g,305,223,67,t);
      type(g,'D–01    /    SERIAL MATCH',45,275,13,blue,'left','mono');
      if(b==='sender')wrap(g,f.line.words,315,20).forEach((r,j)=>type(g,r,46,328+31*j,20,cream,'left','copy'));
      g.restore();
    } else {
      if(id==='short') {
        const sep=step(f.t,1.34,4.5),approach=step(f.t,6.7,11.94);
        const impact=.1*step(f.t,1.29,1.45)*(1-step(f.t,1.47,1.74));
        const x=228-36*sep+42*approach,y=244+46*sep-26*approach;
        const angle=-.068+step(f.t,1.32,4.68)*.42+.082*sin(f.t*1.54)+impact;
        part(g,'fleet',2,x,y,112,158,angle);
        const damage={x:x-46*cos(angle)-32*sin(angle),y:y-46*sin(angle)+32*cos(angle)};
        if(f.t<7.62){
          const age=f.t-1.27;
          const ox=damage.x+min(0,age)*204-max(0,age)*68;
          const oy=damage.y-126*age;
          part(g,'link',8,ox,oy,53,58,f.t*1.79);
          if(age>0) {
            burn(g,damage.x,damage.y,age,.53);
            for(let j=0;j<14;j++){
              const r=40+24*(j%6);
              const a=(j-7)*.35,xx=damage.x-r*age*cos(a),yy=damage.y-r*age*sin(a);
              line(g,xx,yy,xx+8*cos(a),yy+8*sin(a),j%2?gold:cream,1.24);
            }
          }
        }
        if(sep>0)star(g,damage.x,damage.y,13,gold,.45+.38*sin(17*f.t));
        const capture=step(f.t,10.37,11.88);
        const tx=352-122*approach+5*sin(f.t),ty=551-93*approach;
        tug(g,tx,ty,55,f.t,-.42*(1-approach),.25+.66*(1-approach));
        const target={x:x-49*sin(angle),y:y+49*cos(angle)};
        if(capture) {
          cable(g,{x:tx,y:ty-41},{x:mix(tx,target.x,capture),y:mix(ty-41,target.y,capture)},f.t,gold,6);
          if(capture===1)hatch(g,target.x,target.y,26,t);
        }
        above(g,'Last tanker','ORBITAL SERVICE   /   UNCREWED',f.t,gold);
      } else {
        const dock=id==='couplers';
        const contact=dock?step(f.t,0,1.47):1;
        const join=dock?step(f.t,.64,1.49):1;
        const x=246+(1-contact)*51,y=311-(1-contact)*29;
        const flow=dock?.12*sat((f.t-1.6)/(f.total-1.6)):1;
        const catchUp=dock?sin(31*(f.t-1.5))*4*step(f.t,1.49,1.61)*(1-step(f.t,1.62,2.04)):0;
        rocket(g,142-catchUp,274,355,f.t,0);
        part(g,'fleet',2,x+catchUp,y,79,118,.116*(1-contact));
        const port=169-catchUp,stop=x-36+catchUp,dist=(stop-port)*join;
        part(g,'docks',3,port,309,22,22,.21*f.t);
        part(g,'docks',3,stop,y-2,18,18,-.14*f.t);
        if(dist>0) {
          const dy=(y-311)*join;
          part(g,'docks',4,port+dist/2,309+dy/2,Math.hypot(dist,dy)+5,14,Math.atan2(dy,dist));
        }
        if(join===1){
          for(let i=0;i<3 && flow<1;i++){
            const v=fract(f.t*.77+i/3);
            halo(g,stop-dist*v,309,8,blue,.86);
          }
          star(g,stop,309,27,mint,.92*(1-step(f.t,1.56,1.96)));
        }
        if(dock){
          plaque(g,217,150,177,60,'#02142ae6',mint);
          type(g,join===1?'FUEL  /  '+floor(flow*100)+'%':'MATING',306,172,15,cream);
          rect(g,235,190,140,4,'#244258');rect(g,235,190,140*flow,4,mint);
          above(g,'Tanker approach','STARSHIP    /    PORT 02',f.t,blue);
        } else {
        plaque(g,32,155,356,163,'#051628ef',mint);
        type(g,'FLIGHT RECORDER',51,190,24,cream,'left');
        type(g,'RECOVERY VOLUME ACCESS',51,224,14,blue,'left','mono');
        type(g,'REPLY TO   /   MIRA   •   ARCADIA GRID',51,259,14,gold,'left','mono');
        rect(g,51,289,305*step(f.t,0,6),4,mint);
        }
      }
      portrait(g,f,204);
    }
  }
  function manipulator(g,base,wrist,reach,side,angle,t) {
    // Both lengths are in the plane of the rack. The elbow stays on one
    // side of the shoulder-to-wrist axis, even in full extension.
    const dx=wrist.x-base.x,dy=wrist.y-base.y;
    const d=min(reach*1.989,max(1,Math.hypot(dx,dy)));
    const a=Math.atan2(dy,dx),bend=side*Math.acos(.5*d/reach);
    const arm=a+bend,rod=a-bend;
    const ex=base.x+cos(arm)*reach,ey=base.y+sin(arm)*reach;
    const px=ex+cos(rod)*reach,py=ey+sin(rod)*reach;
    function segment(k,x,y,a,thickness){
      g.save();g.translate(x,y);g.rotate(a);
      part(g,'docks',k,reach*.49,0,reach*1.38,reach*thickness);
      g.restore();
    }
    segment(0,base.x,base.y,arm,.52);
    segment(1,ex,ey,rod,.43);
    const w=reach*.66;
    g.save();g.translate(px,py);g.rotate(angle);
    part(g,'docks',2,.383*w,0,w,.72*w);
    g.restore();
    const r=reach*.088;disk(g,ex,ey,r,'#23344a');
    star(g,ex,ey,r,gold,.56+.13*sin(3*t));
  }
  function serviceRack(g,t,motion) {
    panel(g,'eGantry',0,0,-17);
    const flex=step(motion,0,.4)*(1-step(motion,.76,1));
    const size=126+22*flex,x=211,y=243;
    halo(g,x,y,154,gold,.26);
    dawn(g,x,y,size,t,4,.19*(1-flex));
    for(const d of [-1,1]){
      const start={x:x+d*204,y:436},goal={x:x+d*(161-flex*60),y:303-67*flex};
      const a=(d===1?PI:0)+d*(.61-.61*flex);
      manipulator(g,start,goal,123,d,a,t);
      if(flex>.99) {
        star(g,x+d*65,y-4,13,blue,.45+.34*sin(7*t+d));
        line(g,x+d*65,y-4,x+d*37,y-4,blue,1.4);
      }
    }
  }
  function exchange(g,f,b,t){
    const limit=f.node.id==='timetable' && f.k>0;
    if(limit)panel(g,'eGantry',1);
    else serviceRack(g,f.t,b==='typing'?t/7.1:b==='rewrite'?(4.6+t)/7.1:0);
    if(limit) {
      rect(g,0,0,420,740,'#0310237f');
      above(g,'Departure hold','CURRENT MASS   /   LAST VIABLE BURN',t,red);
      countLabel(g,27,179,'DEPART BY','D+12',gold,174);
      countLabel(g,218,179,'INQUIRY DUE','D+16',red,174);
      const q=step(t,0,3.1);
      for(let j=0;j<23;j++){
        const p=150+18*sin(j*.7);
        line(g,47+j*14,368+p*.37,59+j*14,368+p*.37,blue,.88);
      }
      ring(g,126,338,62,blue);ring(g,126,338,41,gold);
      disk(g,126+41*cos(q*2.7),338+41*sin(q*2.7),8,blue);
      disk(g,126+62*cos(q*1.7),338+62*sin(q*1.7),6,gold);
      type(g,'Next window',223,321,14,cream,'left','copy');
      type(g,'26 months',223,350,22,gold,'left');
      type(g,'Reserve   /   212 days',210,465,19,cream);return;
    }
    const inspection=b==='typing'?step(t,.04,.59):b==='rewrite'?1-step(t,1.3,2.21):0;
    if(inspection){
      g.save();g.globalAlpha*=inspection;
      fade(g,0,157,ink,.91,true);fade(g,345,395,ink,.98);
      type(g,'DAWN ONE   /   INSPECTION',35,95,14,gold,'left','mono');
      type(g,'STARSHIP   /   CARGO 01',35,122,12,cream,'left','mono');
      plaque(g,20,471,380,121,'#041327ed',blue);
      type(g,'E. MUSK   /   FICTIONAL CORRESPONDENCE',36,493,12,gold,'left','mono');
      const incoming=b==='typing'&&(t<1.42||t>2.14&&t<3.65);
      if(incoming)for(let i=0;i<3;i++)disk(g,46+i*15,538+3*sin(t*5+i*1.91),3.5,gold);
      if(b==='rewrite') {
        type(g,'Build settlement 01',36,527,17,cream,'left','copy');
        const v=step(t,0,.69);
        line(g,34,528,34+176*v,528,red,2.5);
        if(t>.63)type(g,'Restore the nine cities'.slice(0,floor(22*step(t,.61,1.43))),36,562,18,mint,'left','copy');
      }
      g.restore();
    }
    g.save();g.globalAlpha*=1-inspection;
    rect(g,0,0,420,740,'#0311269e');
    plaque(g,16,69,388,195,'#071526ec',gold);
    type(g,'STARSHIP   /   CARGO 01',33,94,13.6,blue,'left','mono');
    const moving=['planSite','move'].includes(b);
    if(moving){
      const x=168+86*(b==='move'?step(t,0,1.29):0);
      for(let j=0;j<6;j++) {
        const dx=73+62*j;
        line(g,dx-48,181,dx,181,blue,3);
        disk(g,dx,181,5,blue);
      }
      line(g,168,142,168,224,gold,2);
      type(g,'Line 9',35,211,12,cream,'left','mono');
      disk(g,x,181,11,gold);ring(g,x,181,21,mint,2);
      type(g,b==='move'?'Site moved one stop':'Surface site / Line 9',211,134,18,cream);
    } else {
      dawn(g,91,175,109,t);
      type(g,'Dawn One',159,145,24,cream,'left');
      type(g,'48 t     /     40 MW',159,172,13,blue,'left','mono');
      const edit=b==='rewrite'?step(t,.11,1.27):f.k>7?1:0;
      if(edit<.67) {
        const word='Build settlement 01';
        type(g,word.slice(0,Math.ceil(word.length*sat(1-edit/.65))),159,202,16,cream,'left','copy');
      } else type(g,'Restore the nine cities'.slice(0,Math.ceil(23*(edit-.66)/.34)),159,202,16,mint,'left','copy');
      type(g,edit===1?'PRIORITY   /   GRID START':'USE   /   CONSTRUCTION',159,228,11.8,gold,'left','mono');
    }
    type(g,'PRIVATE LINK   /   FICTIONAL CORRESPONDENCE',25,286,12,cream,'left','mono');
    const rows=f.lines.slice(0,f.k+1).filter(o=>o.words).slice(-3);
    let y=639;
    for(const ln of rows.reverse()){
      const own=ln.who==='pilot',x=own?64:19;
      const parts=wrap(g,ln.words,299,16);
      const h=43+parts.length*21;
      y-=h+9;
      g.save();g.globalAlpha*=ln===f.line?step(f.at,0,.34):.97;
      plaque(g,x,y,337,h,own?'#12354cf7':'#09172cf7',own?blue:gold);
      type(g,own?D.SUITS[f.cast].call:'E. MUSK',x+14,y+16,11.5,own?blue:gold,'left','mono');
      parts.forEach((txt,i)=>type(g,txt,x+14,y+39+i*21,16,cream,'left','copy',302));g.restore();
    }
    g.restore();
    if(b==='rewrite'&&t>2.21)label(g,210,647,'MANIFEST REVISED',mint,13);
  }
  function fractured(g,t,f){
    background(g,'escape',t);
    const hit=step(t,.57,1.26);
    const x=210+4*sin(t*1.7),y=171;
    const cab={x:mix(146,181,step(t,.69,5.3)),y:mix(375,467,step(t,.65,5.3)),
      tilt:.82*sin(PI*step(t,.63,3.87))+.11*sin(3.816+.84*(t-5.3))*step(t,3,5.3)};
    if(t<2.81) {
      V.broken(g,x,y,t);
    } else unrig(g,t,cab,0,.03);
    const rx=66,ry=382-220*step(t,2,5.02);
    rocket(g,rx,ry,186,t,.12+.41*step(t,2,4.5));
    if(t<2.81) {
      const cast=step(t,1.29,1.83),snatch=step(t,1.81,2.27),snap=step(t,2.39,2.81);
      for(const sign of [-1,1]){
        const origin={x:x+sign*(55+cast*4),y:y+9+43*cast};
        const yaw=sign===1?snap:0,slack=38*cast*(1-snatch);
        const handX=mix(rx+sign*19,cab.x+sign*34*cos(cab.tilt),snatch);
        const handY=mix(ry,cab.y+sign*34*sin(cab.tilt),snatch);
        const reel=1-.51*sin(PI*snatch);
        const end={
          x:mix(mix(origin.x,handX,reel),origin.x+47*sin(t*3.6),yaw),
          y:mix(mix(origin.y,handY,reel),origin.y+44+19*cos(t*3.1),yaw)
        };
        line(g,x,y+9,origin.x,origin.y,ink,8);
        line(g,x,y+9,origin.x,origin.y,'#a0b5c6',4.2);
        cable(g,origin,end,t,sign>0&&snap?'#ffae69':snatch>.88?mint:gold,19*(1-cast)+slack,.95);
        part(g,'link',7,end.x,end.y,16,null,t*.5);
        if(yaw)burn(g,origin.x,origin.y,t-2.4,.47);
      }
      hatch(g,x,y+9,37,t);
    }
    const noseX=269+step(t,.62,4)*264;
    if(!hit)rect(g,cab.x+51,cab.y-6,27,11,'#bead92');
    part(g,'link',3,noseX,371-62*hit,125,56,-.17*hit);
    const j=step(t,0,1.09);
    const dx=t<.63?376-j*264:213-22*(t-.63);
    const dy=t<.63?205+j*271:372+147*(t-.63);
    part(g,'link',8,dx,dy,61,64,4*t);
    burn(g,207,377,t-.61,.45);
    car(g,cab.x,cab.y,122,cab.tilt,t,1,true);
    if(t>2.34)star(g,272,233,28,gold,1-step(t,3,3.6));
    if(t>1.04)label(g,232,520,'CABIN 4   /   36 SIGNALS',gold,14);
    if(t>2.47) {
      bar(g,'TOW JOINT STRENGTH',1-.03*step(t,2.47,5),red,'CLAMP 02 LOST');
      label(g,108,602,'DEPARTURE CLEAR',mint,15);
    } else bar(g,'UNISON',0,gold,'DISARMED');
    if(t>3.11)pulse(g,cab.x,cab.y,47,t,gold);
    const pull=sin(PI*step(t,.2,4.97));
    const close=step(t,1.22,3.38);
    const p=f.pilot;
    const player={...p.player,x:266+pull*24,y:583+pull*14-16*close*(1-step(t,3.38,5.3))};
    Renderer.storyLayer(g,{...p,player,time:t,clock:t},true);
  }
  // The left cable remains on the cabin. The right-hand couple belongs
  // to the player. Follow the tug until it can close on Starship's hatch.
  function boardTug(g,f) {
    const t=f.t,pan=step(t,1.42,3.79);
    const approach=step(t,0,1.37),climb=step(t,1.65,3.65);
    const drift=step(t,2.85,4.42),dock=step(t,4.33,4.97);
    const bx=134,by=-282+546*pan;
    const px=mix(366,299,approach)+72*sin(PI*climb)-65*climb-50*drift;
    const py=mix(441,265,approach)-88*sin(PI*climb)+12*drift;
    const width=37+5*climb;
    if(pan<1){
      g.save();g.translate(0,697*pan);g.translate(210,273);g.scale(1-.35*pan,1-.35*pan);g.translate(-210,-273);
      const c={x:210,y:303,tilt:0};
      unrig(g,t+21,c,1,.15);
      car(g,210,303,122,0,t,0,true);
      g.restore();
    }
    if(pan) {
      rocket(g,bx,by,391,t,.048*(1-drift));
      const y=by+14;
      const reach=step(t,2.9,3.88);
      const post=bx+21+11*reach;
      part(g,'docks',4,bx+21,y,24+13*reach,12);
      part(g,'docks',3,post+2,y,17,17,t*.17);
      for(const sign of [-1,1]){
        const a=sign*(-1.41+1.43*reach-.46*dock),x=post+cos(a)*20;
        const pivot=y+sign*(9+17*reach);
        part(g,'docks',4,post,(y+pivot)/2,Math.abs(pivot-y)+6,7,PI*.5);
        part(g,'docks',3,post,pivot,12,12,sign*reach);
        const dy=pivot+sin(a)*20;
        part(g,'docks',0,x,dy,45,13,a);
        const locked=step(t,4.62+(sign+1)*.115,4.8+(sign+1)*.115);
        if(locked)halo(g,x+19,dy-sign*8,13,mint,locked*.79);
      }
      if(dock>.95){
        line(g,158,y,174,y,mint,2);
        disk(g,174-16*fract((t-5)*1.31),y,2.4,cream);
      }
    }
    const attitude=-.37*(1-approach)+.49*sin(PI*climb)-.22*sin(PI*drift);
    const motor=.27*(1-approach)+.96*sin(PI*climb)+.36*sin(PI*drift);
    tug(g,px,py,width,t,attitude,motor);
    // A small closing fairing sinks behind the lock, then latches on top.
    if(t>3.82){
      const lid=step(t,4.44,4.99);
      for(const sign of [-1,1]){
        const a=sign*(.07-.58*dock);
        const y=by+14+sign*26+36*sin(a);
        part(g,'docks',1,197+6*lid,y,24,8,sign*PI*.5*lid);
      }
      if(t>4.35)star(g,168,278,19,cream,1-step(t,4.35,4.61));
    }
    if(t<1.39){
      const meet=step(t,.22,1.39);
      const pilot={...f.pilot.player,x:299-15*sin(PI*meet),y:265+18*sin(PI*meet)};
      g.save();g.translate(pilot.x,pilot.y);
      const a=1-.998*step(t,1.04,1.39);g.scale(a,a);g.translate(-pilot.x,-pilot.y);
      Renderer.storyLayer(g,{...f.pilot,player:pilot,time:t+21,clock:t+21},true);
      g.restore();
    }
    if(t>3.8 && t<f.lines[1].start){
      g.save();g.globalAlpha*=step(t,3.8,4.08);
      type(g,'CABIN 4',302,217,13,mint,'center','mono');
      for(let i=0;i<3;i++) {
        const x=255+i*47;
        ring(g,x,266,18,mint,2,-1.57,tau*step(t,3.8+.17*i,4.14+.17*i)-1.57);
        type(g,'12',x,266,13,cream);
      }
      label(g,302,320,'36 / 36',mint);
      g.restore();
    }
  }
  function coupled(g,x,y,h,t,thrust,r=0){
    g.save();g.translate(x,y);g.rotate(r);
    rocket(g,0,0,h,t,thrust);
    const k=h/391;
    g.scale(k,k);
    part(g,'docks',4,28,13,32,14);
    tug(g,50,13,42,t,0,0);
    for(const sign of [-1,1]){
      part(g,'docks',4,31,13+13*sign,34,9,PI*.5);
      part(g,'docks',0,49,13+17*sign,45,13,-.46*sign);
      part(g,'docks',1,69,13+11*sign,24,8,sign*PI*.5);
      halo(g,68,13+11*sign,12,mint,.68);
    }
    g.restore();
  }
  function departure(g,f,b,t) {
    if(f.node.id==='chase'){
      V.rendezvous(g,f.pilot,f.t,f.total);
      portrait(g,f,234);
      return;
    }
    background(g,'escape',f.t);
    if(b==='latch'){
      panel(g,'eGantry',0,0,-6);
      const v=step(t,0,1.78);
      halo(g,210,254,180,blue,.46);
      dawn(g,210,254,186+17*v,t,(t+.1)/.47);
      fade(g,373,367,ink,.92);
      if(t>1.92)type(g,'DAWN ONE   /   CARGO  1 OF 1',210,503,18,mint);
      return;
    }
    if(b==='pass'||b==='manifest'){
      boardTug(g,f);
      if(b==='manifest') {
        plaque(g,38,178,344,206,'#08172afa',mint);
        type(g,'PASSENGER MANIFEST',57,214,19,cream,'left');
        const people=['Elon Musk',D.SUITS[f.cast].name];
        for(let i=0;i<2;i++){
          const y=274+43*i;
          type(g,people[i],58,y,17,cream,'left','copy',174);
          type(g,t>.24+i*.39?'ABOARD':'—',358,y,14,mint,'right','mono');
          line(g,58,y+19,360,y+19,'#436383');
        }
        type(g,'D+12    /    FICTIONAL FLIGHT',208,423,13,gold,'center','mono');
      }
      return;
    }
    const track=f.t-f.lines[2].start;
    const fire=f.t-f.lines[5].start;
    const run=max(0,fire),drift=step(track,0,f.lines[5].start-f.lines[2].start);
    const age=step(run,.31,4.72);
    const x=211+30*age,y=186-34*drift-9.7*max(0,run-.58)**2;
    const h=242-52*drift-128*age;
    const distance=step(run,1.98,2.85);
    // The engine is well beyond the cabin. Cut its visible plume short
    // until the passenger ship clears the line, then widen the burn.
    const thrust=min(.103+(1.23+.56*age)*step(run,.16,.94),
      (.42+1.55*step(run,1.64,3.17)));
    // Once the engines flare, the camera takes up the relative motion
    // in a long lens. The same civilian hull must cross the sight.
    const lens=1+.32*step(run,.14,1.44)*(1-step(run,2.25,4.42));
    const dragX=(run>0 && run<2.75 && !f.reduced)?1.1*sin(run*89):0;
    g.save();g.translate(210+dragX,180);g.scale(lens,lens);g.translate(-210,-180);
    if(run>0)motes(g,run,'#aedcffb8',58,48+27*run,0);
    if(y>-101) {
      coupled(g,x,y,h,f.t,thrust,-.063*age);
      halo(g,x,y+.44*h,91+79*age,blue,step(run,.32,1.18)*.59,1.4);
    } else star(g,242,49,16,cream,1-step(run,4.21,6));
    const planeX=202+10*sin(track*.43),planeY=469+17*sin(.83*track);
    const ux=planeX,uy=planeY-25;
    const held=1-step(run,2.12,2.65);
    if(held){
      g.save();g.globalAlpha*=held;
      line(g,ux,uy,x,y,red,1.2);
      veil(g,x,y,38,red,.88);
      g.restore();
    }
    const shipX=132+24*drift+384*step(run,0,4.12),shipY=355-18*age+5*sin(track);
    // Show where the thirty-six passengers went. The evacuation ferry
    // carries the same three launches that left the dark fourth cabin.
    for(let i=0;i<3;i++){
      const tx=shipX-64+i*37;
      line(g,tx,shipY+13,tx,shipY+38,ink,10);
      line(g,tx,shipY+13,tx,shipY+38,cream,5);
      part(g,'launch',i===1?5:4,tx,shipY+34,14,32,PI*.5);
      halo(g,tx-12,shipY+34,8,mint,.5);
    }
    part(g,'docks',4,shipX+17,shipY,43,17);
    part(g,'docks',3,shipX+14,shipY,18,18);
    part(g,'docks',4,shipX-6,shipY+21,42,11,PI*.50);
    part(g,'docks',3,shipX-6,shipY+29,16,16);
    part(g,'link',3,shipX+66,shipY,103,47,-.015);
    car(g,shipX-44,shipY,124,0,f.t,1,true);
    part(g,'docks',5,shipX+36,shipY+30,43,21,.036);
    if(run>.52){
      for(let i=0;i<2;i++) {
        halo(g,shipX-96+i*121,shipY,18,blue,.69);
        halo(g,shipX+15,shipY+30,13,gold,.83);
      }
    }
    drone(g,0,planeX,planeY,73,f.t,PI-.86*distance);
    g.restore();
    if(!run)label(g,210,291,'CIVILIAN IN LINE OF FIRE',gold,12);
    else if(run>2.42 && run<4.97)label(g,210,346,'PURSUIT LIMIT',mint,13);
    portrait(g,f,177,1,565);
  }
  function transit(g,f,b,t) {
    cargoHold(g,f.t);
    if(b==='delayed') {
      above(g,'Adapter drawings','ARCADIA   /   DELAYED REPLY',t,blue);
      for(const d of [-1,1]){
        const x=210+d*(91-63*step(t,.34,2.77));
        hatch(g,x,304,127,t*d,.84);
      }
      label(g,210,436,'NEXT RELAY    /    QUEUED',mint);
    } else if(b==='rations')dailyMap(g,21,265,378,183,t,123);
    else if(b==='frost'){
      dawn(g,210,303,216,t);
      for(let j=0;j<4;j++){
        const x=210+(j%2?78:-78),y=303+(j<2?-78:78);
        halo(g,x,y,42,'#ace9ff',.67);
        for(let i=0;i<17;i++) {
          const x0=x+17*sin(i*8+j),y0=y+9*cos(j+i*7.31);
          line(g,x0,y0,x0-2,y0+9+6*sin(i),cream+'b2',1.4);
        }
      }
      motes(g,t,cream,56,14,-9);
      label(g,210,459,'CARGO 01   /   SEAL INTACT',mint);
    } else {
      landing(g,t,f.reduced);
    }
  }
  function landing(g,t,reduced) {
    // The vehicle settles onto the same spot no matter how long the
    // player holds this line. A little spring travel takes up the load.
    const descent=1-(1-sat(t/4.23))**1.52,brake=step(t,.93,2.83);
    const plume=step(t,1.52,3.54)*(1-step(t,4.17,5.64));
    const legs=step(t,1.17,2.62);
    const weight=step(t,4.18,4.38),bounce=reduced?0:sin(28*max(0,t-4.21))*4*Math.exp(-7*max(0,t-4.21));
    const x=212+74*(1-step(t,.49,4.13)),pad=480;
    const h=186+97*descent,y=pad-462*(1-descent)-.466*h-12*legs+weight*3+bounce;
    const thrust=(.42+.33*brake)*(1-step(t,3.6,4.29));
    const tilt=(1-step(t,.85,3.74))*.108*cos(t*2.1);
    panel(g,'eGantry',2,0,-50);
    halo(g,310,113,61,blue,.18+.04*cos(5*t));
    g.save();g.translate(x,pad);g.scale(1,.18);
    disk(g,0,0,85+46*(1-descent),'rgba(17,11,25,'+(.58*descent)+')');g.restore();
    if(!reduced)motes(g,t,'#ffe0a677',29,-6,-38);
    // Dust rolls in two fore and aft sheets originating at the pad.
    function dust(front){
      if(!plume)return;
      for(const d of [-1,1]){
        g.save();g.translate(x,pad);g.scale(d,1);
        for(let j=0;j<3;j++){
          const v=fract(t*.62+j/3+(front?.6:0));
          const w=74+176*v;
          const a=(front?.54:.83)*plume*sin(PI*v);
          draw(g,V.tile('docks',7),29+v*159,(front?3:-13)-w*.075,w,w*(front?.22:.39),0,a,true);
        }
        g.restore();
      }
    }
    dust(false);
    if(thrust)halo(g,x,pad,137,gold,thrust*descent,.27);
    g.save();g.translate(x,y);g.rotate(tilt);
    for(const d of [-1,1]){
      g.save();g.scale(d,1);
      g.translate(10,.382*h);
      g.rotate(.48*(1-legs));
      part(g,'docks',6,13*legs,14,46*legs,46-5*weight-bounce);
      g.restore();
    }
    coupled(g,0,0,h,t,thrust);g.restore();
    dust(true);
    fade(g,0,183,ink,.85,true);
    countLabel(g,38,77,'FLIGHT TIME','205 DAYS',cream,158);
    countLabel(g,215,77,'POWER LEFT','72 HOURS',gold,166);
    if(weight)label(g,210,166,'ARCADIA    /    TOUCHDOWN',mint,14);
  }
  function restoration(g,f,b,t) {
    if(b==='power'||b==='start'||b==='stutter') {
      panel(g,'eArcadia',1);
      rect(g,0,0,420,740,'#080d20a1');
      const running=b!=='power',fail=b==='stutter',working=running&&(!fail||t<.66||t>1.84);
      const turn=b==='power'?t*.2:fail?.6*min(.72,t)+max(0,t-1.87)*1.5:8*sm(t*.11)+t;
      const elapsed=fail?6:6*step(t,.47,5.62);
      dawn(g,210,369,141,t);
      for(let i=0;i<3;i++){
        const a=i*2*PI/3-PI/2,x=210+146*cos(a),y=315+133*sin(a);
        cable(g,{x:210,y:352},{x,y},t,working?mint:gold,i*6,.9);
        g.save();g.translate(x,y);g.rotate(turn);
        hatch(g,0,0,75,0,working?1:.26);
        for(let j=0;j<3;j++) {
          g.rotate(tau/3);path(g,[0,3,13,1,12,-15,5,-12],working?mint:gold,1,true);
        }
        g.restore();
        label(g,x,y-56,'12 MW',working?mint:gold);
      }
      if(running) {
        type(g,'STARTUP   /   '+('0'+floor(elapsed)).slice(-2)+':'+('0'+floor(fract(elapsed)*60)).slice(-2)+'   /   06:00',
          210,485,17,working?mint:gold,'center','mono');
        rect(g,44,514,332*elapsed/6,4,working?mint:gold);
        if(!working)rect(g,0,0,420,740,'#030516bb');
      } else {
        above(g,'Dawn One','EXTERNAL POWER   /   40 MW',t,gold,71);
        portrait(g,f,161,1);
        if(f.finished) {
          const rest=f.rest||0;
          const x=-86+step(rest,0,.58)*204;
          cel(g,'eHands',3,x,481+47*(1-step(rest,0,.58)),289,.14);
        }
      }
      return;
    }
    if(b==='drop'||b==='spill'){
      g.save();g.translate(-19,-174);g.scale(1.09,1.09);
      room(g,.52,b==='drop'?sm(t/2.7)+max(0,t-2.87):2.19+t,t);
      g.restore();fade(g,455,285,ink,1);
      portrait(g,f,157,-1,546);return;
    }
    if(b==='lit') {
      cityGrid(g,t,true);
      above(g,'Grid restored',t<1?'EXTERNAL SUPPLY ISOLATING':'SELF-SUSTAINING   /   NINE CITIES',t,mint);
      for(let j=0;j<9;j++){
        const x=63+36*j;
        const u=step(t,.32+j*.39,.88+j*.39);
        rect(g,x-10,271,21,37,u>.5?gold:'#324968');
        halo(g,x,288,31,gold,.53*u);type(g,String(j+1),x,319,12,cream);
      }
      return;
    }
    if(b==='sun') {
      panel(g,'eArcadia',0);
      const x=148,y=246+step(t,0,4)*39;
      halo(g,x,y,141,'#569cff',.9,.77);halo(g,x,y,61,'#9de4ff',.87);
      disk(g,x,y,14,'#ffffe5');
      motes(g,t,'#ffdfae9d',62,36,38);return;
    }
    const last=b==='last';
    room(g,last?.18:.18+.82*step(t,.32,.6),0,t,last);
    if(!f.reduced && (last&&f.finished || b==='home' && t<1.48))
      hand(g,349,341,295,last?min(.22,f.rest||0):t+.21,-.07);
    if(last)above(g,'One room left','PERSONAL CIRCUIT   /   001',t,gold);
    if(last && f.finished)return;
    if(b==='home'){
      if(t<=1.51)return;
      const spoken=!!f.line.who,when=f.at;
      const k=spoken?(when<.5?6:when<1.46?7:8):t<2.02?0:t<2.28?1:t<2.54?2:t<2.78?3:t<3.28?4:5;
      const u=step(t,1.51,1.98);
      g.save();g.globalAlpha*=u;
      // A live, clipped call panel so Mira stays in the same frame as
      // the lamp, rather than hovering in front of the empty cup.
      g.translate(-15*(1-u),0);
      plaque(g,17,208,237,274,'#0c1625ec','#ffd69eb3');
      g.save();g.beginPath();g.rect(21,213,229,250);g.clip();
      panel(g,'eVoyage',1,-44,106,300,600);
      rect(g,20,214,231,252,'#382136a2');
      gesture(g,'eMira',f.reduced?(spoken?8:5):k,138,467,242,t-2.45,
        spoken?envelope(f.line.voice,when-.09):0);
      g.restore();
      disk(g,32,472,2.1,mint);type(g,'MIRA    /    PRIVATE',45,472,11.5,cream,'left','mono');
      g.restore();
    }else if(f.line.who)portrait(g,f,250,-1);
  }
  function settlement(g,f,b,t) {
    panel(g,'ePlaces',2,-19+18*sin(f.t*.07),-87,468,935);
    motes(g,t,gold+'ac',35,12,33);
    const x=526-942*fract(f.t/9.83);
    g.save();g.translate(210,483);g.rotate(.282);
    for(let j=0;j<2;j++) {
      line(g,-276,16+j*6,276,16+j*6,'#291b27',5.5);
      line(g,-276,14+j*6,276,14+j*6,'#f4af77',1.41);
    }
    for(let j=0;j<3;j++){
      const xx=x-210+j*135;
      part(g,'docks',8,xx,-4,133,48);
      if(j>0)rect(g,xx-75,-2,13,7,'#281827');
    }
    halo(g,x-272,1,46,gold,.86);g.restore();
    if(b==='city')above(g,'Arcadia Station','SCHOOL   /   WORKSHOP   /   GREENHOUSES',t,gold);
    if(b==='council'){
      plaque(g,39,107,342,231,'#211929ed',gold);
      type(g,'Settlement charter',63,151,24,cream,'left');
      type(g,'ORIGINAL PLAN   /   E. MUSK',63,193,14,cream,'left','mono');
      line(g,63,218,361,218,gold,1);
      type(g,'RATIFIED BY BOTH COUNCILS',63,241,13,gold,'left','mono');
      type(g,'Arcadia   +   Earth settlers',63,284,17,cream,'left','copy');
    }
    if(b==='fuel'){
      countLabel(g,28,94,'LOCAL INPUT','Ice  +  CO₂',blue,156);
      countLabel(g,206,94,'PROPELLANT','CH₄  +  O₂',mint,189);
    }
    if(b==='civil'){
      rocket(g,277,310-138*sm(t*.46),175,t,step(t,.12,.62)*.54);
      above(g,'Flight 001','PASSENGER SERVICE   /   FIRST DEPARTURE',t,mint);
    }
  }
  function mechanic(g,f,safe) {
    const t=f.at,q=f.line,relief=safe && (f.k>0||t>3.41);
    const a=step(t,0,.33)*(1-step(t,q.end-q.start-.34,q.end-q.start));
    const amp=envelope(q.voice,t-.09,t<q.end-q.start-.36);
    const k=f.reduced?(safe?2:1):relief?2:t<.44?0:1;
    const w=!safe?243:f.k?193:228,x=!safe?93:f.k?308:335;
    const y=562+14*(1-a);
    g.save();g.globalAlpha*=a;
    // The lift occupies camera right. Keep the life-sign and time stamps clear.
    if(!safe)line(g,x,465,234,222,gold+'99',1.5);
    if(safe && f.k) {
      plaque(g,225,182,172,238,'#071927cd','#89e9ff6a');
      type(g,'PACIFIC   /   01',311,204,12.5,blue,'center','mono');
      g.beginPath();g.rect(226,219,170,201);g.clip();
    }
    gesture(g,'eMechanic',k,x,safe&&f.k?421:y,w,t,k===1?amp:0,1,.008*sin(t*3));
    if(safe && f.k)fade(g,359,62,ink,.85);
    g.restore();
  }

  // The original crease bisects the airport card. Hinge the back and face
  // around that same row of pixels so the two sides trade places edge-on.
  function invitation(g,t,worn) {
    const enter=step(t,0,.73),k=worn?step(t,.24,1.41):1;
    const turn=-cos(PI*k),im=art('eConnector');
    g.save();g.translate(208+23*(1-enter),340+258*(1-enter)+1.35*sin(t*2));
    g.rotate((worn?-.052:.02)+.19*(1-enter));
    g.globalAlpha*=step(t,0,.16);
    const paper=(top)=>{
      g.save();g.beginPath();g.rect(-182,top?-130:0,364,130);g.clip();
      g.drawImage(im,14,900,384,282,-182,-130,364,260);
      g.restore();
    };
    disk(g,3,62,181,'#100c1185',.42);
    paper(false);
    type(g,'HNL',-148,44,32,'#123341','left');
    type(g,'Daniel K. Inouye',-53,34,16,'#442f29','left','head');
    type(g,'International Airport',-53,56,14,'#442f29','left','copy');
    line(g,-148,80,148,80,'#906041',1);
    type(g,'FROM  /  THE MECHANIC IN LIFT 4',0,98,13.1,'#823b21','center','mono');
    if(abs(turn)>.014) {
      g.save();
      g.transform(1,0,.048*sin(PI*k),turn,0,0);
      paper(true);
      if(turn>0) {
        type(g,'Dinner in Honolulu',-148,-68,24,'#16354a','left','head',235);
        type(g,'I still owe you one.',-146,-34,16,'#71351f','left','copy');
        cel(g,'eConnector',8,118,-65,66,.35);
      } else {
        g.scale(1,-1);type(g,'TO THE PILOT OF 001',0,70,17,'#824525','center','mono');
      }
      g.restore();
      if(turn<0)halo(g,0,-turn*122,163,'#704719',-.1*turn,.053);
    }
    if(worn) {
      for(let i=0;i<16;i++){
        const x=-144+i*19;
        line(g,x,-.63,x+6+5*sin(i*73),-.63+i%2*.64,'#84583561',1.2);
      }
    }
    g.restore();
  }

  // The landing shuttle, not the interplanetary ship, is cleared for the
  // reef runway. Its gear, wheel contact, reflections and spray share a clock.
  function reef(g,t,reduced) {
    const touch=3.80,tt=t-touch;
    const k=t<1.49?0:t<1.98?1:t<3.62?2:t<4?3:t<4.37?4:5;
    const zoom=1/(1.28-.144*t),w=155*zoom;
    const pitch=step(t,1.86,touch),flared=1-step(t,0,touch);
    const x=215+35*(1-pitch)*sin(1.47*t);
    const ground=423+w*.338;
    const level=ground-w*.287-227*flared+3.5*sin(tt*18)*step(tt,0,.11)*(1-step(tt,.1,.61));
    const cam=reduced?0:max(0,tt)*8;
    g.save();g.translate(0,-cam);
    panel(g,'eArrival',0);
    const wisp=(u,d,offset)=>{
      if(u<=0||u>1)return;
      const px=x+d*w*(offset+.25*u),py=ground-u*19;
      part(g,'launch',6+min(5,floor(u*6)),px,py,23+w*.45*u,12+w*.19*u,-d*.16,sin(PI*u)*.65,d<0);
    };
    for(let i=0;i<7;i++) {
      const u=1-i/7,a=fract(t*.49-i*.098);
      for(const d of [-1,1]) {
        const xx=215+d*228*u,y=421+85*u;
        halo(g,xx,y,10+24*u,'#ffa23b',.24+.38*sin(PI*a));
        halo(g,xx,y+31*u,6,gold,.66*u,4);
      }
    }
    // Low-intensity mirrored fuselage in the wet surface. It ends at the
    // tire line and changes angle as the nose gear takes the weight.
    g.save();g.translate(x,2*ground-level);g.scale(1,-.81);
    cel(g,'eConnector',k,0,0,w,.035*flared,.23*step(t,1.61,3.73));g.restore();
    disk(g,x,ground,w*(.28+.19*pitch),'#2b182579',.082);
    if(!reduced)for(const d of [-1,1]){
      wisp(tt/1.09,d,.188);
      wisp((tt-.36)/.89,d,.028);
    }
    cel(g,'eConnector',k,x,level,w,-.054*flared*cos(t*1.3));
    for(const d of [-1,1]) {
      const lamp=x+d*w*.2,y=level+.046*w;
      star(g,lamp,y,w*.043,cream,.69);
      halo(g,lamp,ground+10,w*.025,gold,.7*pitch,4);
    }
    if(!reduced)motes(g,t,'#fff9de66',25,8,-39);
    g.restore();
    fade(g,451,226,ink,.74*(1-step(t,3.22,4.28)));
    g.save();g.globalAlpha*=step(t,.18,.84)*(1-step(t,3.24,4.2));
    type(g,'OAHU    /    18:26  HST',24,579,13,cream,'left','mono');
    type(g,'Honolulu',24,609,27,cream,'left');g.restore();
    if(t>5.72)halo(g,228,339,643,cream,.48*step(t,5.72,6.3));
  }

  function gate(g,t,reduced){
    const turn=step(t,.88,1.41),approach=step(t,1.46,5.16),offer=step(t,4.69,6.28);
    const y=748+18*(1-approach),w=403+88*approach+95*offer;
    const cadence=sin(t*7.4)*sin(PI*approach);
    const x=239-47*turn+(reduced?0:11*cadence)+15*offer;
    const k=t<1.14?3:t<1.86?4:t<2.24?5:t<2.68?6:t<3.03?7:t<3.44?6:t<4.1?7:t<4.58?6:8;
    panel(g,'eArrival',1,-18+9*approach,-77-7*approach,456,912);
    halo(g,198,336,327,'#ffbe66',.55,.59);
    if(!reduced)motes(g,t,'#ffe4b5b8',52,-18,8,.86);
    // Keep the lower edge of the torso outside the frame as he leans in.
    // Both shots use the same blossom at the cut.
    const dip=step(t,5.7,6.75),size=w+(reduced?24:146)*dip;
    g.save();g.translate(x,y+7*cadence-size*.5);
    if(k===5)g.scale(-1,1);
    const r=reduced?0:sin(t*4)*.015+.034*cadence+(k===6?.026:k===7?-.04:0);
    cel(g,'eMechanic',k,0,0,size,r);
    g.restore();
    halo(g,100,387-68*approach,154,gold,.22);
    fade(g,576,164,ink,.76-.53*approach);
    // One close blossom wipes across the lens as the pilot bows.
    if(dip>0) {
      cel(g,'eConnector',8,174+54*dip,655-267*dip,52+(reduced?352:1305)*dip*dip,.18+.56*dip,step(t,5.7,6.03));
      halo(g,242,371,663,'#ffe8c4',.69*dip);
    }
    halo(g,212,327,679,cream,.49*(1-step(t,0,.48)));
  }
  function dinner(g,t,reduced) {
    const pan=step(t,12,21),y=-7-58*pan;
    panel(g,'eArrival',2,0,y);
    g.save();g.translate(0,y);
    // String lights and a changing reflection on the harbor immediately
    // below each street light. No airborne debris over the dinner table.
    for(const [x,b] of [[19,61],[53,89],[111,112],[186,109],[269,84],[331,42],[395,1]]){
      halo(g,x,b,37,'#ffaf4a',.35+.15*sin(t*1.41+x*.027));
    }
    for(let i=0;i<56;i++){
      const a=i*43,xx=99+224*fract(a/57),yy=387+38*fract(a/79),q=.5+.5*sin(t*2+1.392*a);
      if(xx>258&&yy>404)continue;
      g.save();g.globalAlpha*=q*.8;line(g,xx,yy,xx+q*6,yy,gold,1);g.restore();
    }
    for(const [x,b] of [[119,553],[292,518]]){
      for(let i=0;i<6;i++){
        const s=fract(.251*t+i/6+x*.31);
        const xx=x+22*sin(s*5+i*31)+17*sin(t+3*s),yy=b-135*s;
        halo(g,xx,yy,7+22*s,cream,.114*sin(s*PI),1.65);
      }
    }
    g.restore();
    if(t<1.09){
      const a=step(t,0,1.04);
      const m=1-a;
      cel(g,'eConnector',8,228+163*a,388+93*a,56+(reduced?348:1301)*m*m,.74+(reduced?.39:1.97)*a,1-a);
    }
  }
  function ticket(g,t) {
    const u=step(t,0,.68),dy=(1-u)*212;
    g.save();g.translate(210,265+dy);g.rotate(.082*(1-u));
    g.scale(1,.72+.28*u);
    path(g,[-178,-134,169,-134,178,-123,178,-26,168,-16,178,-5,178,125,162,136,-178,136,-178,-1,-168,-16,-178,-27], '#f2d49f',0,true);
    rect(g,-165,-121,330,49,'#163046');
    type(g,'ROSTER RIFT     /     001',-152,-95,19,cream,'left','head',300);
    type(g,'HNL     →     ARC',-149,-38,33,ink,'left');
    type(g,'Honolulu to Arcadia Planitia',-149,17,15,ink,'left','copy',294);
    g.setLineDash([4,4]);line(g,-156,41,156,41,'#715639',1);g.setLineDash([]);
    type(g,'ROUND TRIP',-149,83,28,'#874221','left');
    for(let j=0;j<24;j++)rect(g,100+j*2.35,59,1+(j%2),51,'#312631');
    cel(g,'eConnector',8,133,-94-138*(1-u),88,.78+.67*(1-u),u);
    g.restore();
  }
  function roll(g,t,reduced){
    dinner(g,t,reduced);
    g.save();g.globalAlpha*=step(t,.26,1.24)*(1-step(t,17.96,20.16));
    rect(g,0,0,420,740,'#07152999');
    const labels=[
      ['ROSTER RIFT','Enemy of Earth'],['FROM ARCADIA','The pilot   •   Mira'],
      ['EARTH CONTROL','Evelyn Reed   /   Lin Wei   /   Anna Volkova'],
      ['THE PASSENGERS','The mechanic   •   Flight 708   •   Cabin 4'],
      ['2049   /   FICTION','The events and private messages are fictional.'],
      ['FLIGHT 001','Thank you for flying.']
    ];
    labels.forEach(([a,b],i)=>{
      const y=526+i*135-t*59;
      if(y<50 || y>694)return;
      g.save();g.globalAlpha*=min(step(y,48,132),step(694-y,0,94));
      type(g,a,210,y,16,gold,'center','mono');
      type(g,b,210,y+34,i?16:33,cream,'center','head',380);g.restore();
    });
    fade(g,0,150,ink,.91,true);fade(g,565,175,ink,.97);
    g.restore();
  }
  function render(g,f) {
    const {node:n,t,line:q}=f;
    const b=q?.beat,time=f.beatTime;
    rect(g,0,0,420,740,ink);
    if(n.kind==='fusion')return fusionCut(g,f);
    if(n.kind==='cut')return fractured(g,t,f);
    if(n.kind==='roll')return roll(g,t,f.reduced);
    if(!q)return;
    const key=n.id;
    if(n.ch===0)opening(g,f,q,b,time);
    else if(key==='flash')flash(g,f,b,time);
    else if(n.ch===2)recover(g,f,b,time);
    else if(n.set==='ops')control(g,f,b,time);
    else if(['pacific','east','polar','joint'].includes(n.set))sea(g,f,b,time);
    else if(n.set==='station')station(g,f,b,time);
    else if(n.set==='bay')exchange(g,f,b,time);
    else if(key==='fracture')fractured(g,t,f);
    else if(['chase','release'].includes(key))departure(g,f,b,time);
    else if(key==='transit')transit(g,f,b,time);
    else if(n.ch===13)restoration(g,f,b,time);
    else if(n.set==='port')settlement(g,f,b,time);
    if(!quiet.has(b)) {
      fade(g,0,85,ink,.87,true);
      const day=date(n,f.k);
      const title=n.ch===14?'EARTH ACCORD':key==='transit'?'FLIGHT LOG':Story.chapters[n.ch].title;
      type(g,stamp(day)+'   /   '+title.toUpperCase(),19,28,12.5,cream,'left','mono',299);
    }
    if(!['letter','receipt','departure','empty'].includes(b))caption(g,f);
    if(!f.reduced && f.at<.36 && f.k>0 && f.lines[f.k-1].beat!==q.beat) {
      const u=1-step(f.at,0,.33);
      rect(g,0,0,420,740,'rgba(9,15,30,'+u*.32+')');
    }
  }
  // News stills share a contact sheet. They are log evidence, outside the
  // cutscene clock. Crop in native coordinates so no gutter reaches the HUD.
  function exposure(g,k,x,y,w,h,v=1){
    const i=k%4,img=art(k<4?'eWitness':'eEvidence');
    if(!img||!v)return;
    const cw=img.naturalWidth/(k<4?1:2),ch=img.naturalHeight/(k<4?4:2);
    const ox=k<4?0:(i%2)*cw,oy=k<4?i*ch:floor(i/2)*ch;
    const a=max(w/(cw-10),h/(ch-10)),sw=w/a,sh=h/a;
    const crop=[.79,.5,.38,.53,.54,.46,.55,.48][k];
    const row=[.5,.4,.5,.5,.61,.28,.71,.36][k];
    g.save();g.globalAlpha*=v;
    plaque(g,x-3,y-3,w+6,h+6,'#030917','#81bfeb');
    g.drawImage(img,ox+max(3,(cw-sw)*crop),oy+max(3,(ch-sh)*row),sw,sh,x,y,w,h);
    for(const d of [-1,1])for(const j of [-1,1]){
      const X=x+(d+1)*w/2,Y=y+(j+1)*h/2;
      path(g,[X-d*15,Y,X,Y,X,Y-j*9],cream,1.6);
    }
    g.restore();
  }
  const captures=[0,-1,1,-1,2,3,4,5,6,-1,-1,7,1,-1];
  const receipts=[
    'SHAFT 09   /   36 ON BOARD','EARLY WARNING   /   4 ROUTES','GROUND REPORT   /   0 IMPACTS',
    'BEACON ON   /   THIRD PARTY','LIFT 4   /   ABOARD 06:14','708   /   CLEAR TO LAND',
    '14:11:26 UTC   /   TWO COPIES','THREE KEYS   /   MUTUAL HOLD','INTERPLANETARY BANK   /   0%',
    'DAWN ONE   /   USE REASSIGNED','FUEL 100%   /   LAUNCH ON HOLD','CABIN 4   /   36 ACCOUNTED FOR',
    '02:13:07 UTC   /   FIRST CALL','ARCADIA   /   SELF-SUSTAINING'
  ];
  function evidence(g,t,n){
    const k=n.ch,i=captures[k],day=Story.dayAt(n);
    const x=21,y=141,w=378,h=166;
    if(i>=0){
      exposure(g,i,x,y,w,h);
    } else if(k===1 || k===3){
      dailyTracks(g,x,y,w,h,t,k===1?'launch':'bend',4,step(t,.02,1.25));
    } else {
      g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
      if(k===9){
        panel(g,'eGantry',0,0,-32);dawn(g,210,221,135,t);
      } else if(k===10){
        panel(g,'eGantry',1,-3,-372,426,852);
        rocket(g,159,234,152,t);
        part(g,'fleet',2,236,239,46,72);
        part(g,'docks',4,199,239,49,11);
        for(const d of [-1,1])part(g,'docks',3,198+17*d,239,15,15,d*t*.08);
      } else if(k===13){
        g.translate(0,-116);
        room(g,.97,0,t);
      }
      g.restore();
    }
    const safe=day>=0 && day<217;
    const remaining=220-day,caption=day<0?'RETURN  100%':safe?'AIR   '+remaining+' DAYS':'GRID ONLINE';
    rect(g,x,310,w,32,'#051329ee');
    type(g,receipts[k],x+8,327,12.1,blue,'left','mono',239);
    type(g,caption,x+w-8,327,13.1,safe?gold:mint,'right','mono',111);
    rect(g,x,344,w,2.5,'#173252');
    rect(g,x,344,w*(safe?remaining/220:1),2.5,safe?gold:mint);
  }
  function book(g,t,n,mode) {
    draw(g,art('eCover'),210,370,466,745,0,1);
    const c=n.ch;
    if(mode==='board') {
      fade(g,0,380,ink,.78,true);fade(g,283,457,ink,.99);
      const u=fract(t*.076);
      const x=88+201*u,y=594-u*192+54*cos(u*PI);
      star(g,x,y,14,cream,Math.sin(PI*u));
    } else if(mode==='ticket'){
      rect(g,0,0,420,740,'#09142699');ticket(g,t);
    } else {
      rect(g,0,0,420,740,'#020d20af');
      if(mode==='report'){
        fade(g,0,337,ink,.93,true);fade(g,311,429,ink,.99);
        evidence(g,t,n);
        return;
      }
      const plane=c-1;
      const status=plane<1?'quiet':plane===1?'launch':plane<=2?'quiet':plane<7?'bend':plane===7?'joint':plane>=14?'civil':'quiet';
      if(c===0 || c===13){
        panel(g,'eArcadia',c===13?2:0);
        rect(g,0,0,420,740,'#050e2387');
      } else if(c>7 && c<12) {
        panel(g,'ePlaces',1);
        draw(g,art('usa_terminator'),210,252,471,655,0,.28);
        rocket(g,210,327+12*sin(t*.73),286,t,c===11?.48:.04,.17);
      } else dailyTracks(g,16,170,388,195,t,status,4,step(t,.16,1.87));
      fade(g,0,263,ink,.87,true);fade(g,291,449,ink,.99);
    }
  }
  return {build,advance,render,book,resume,date,stamp,interval,queue,fusion,ambient};
})(window.IronGame);
