/* Story stems share Audio's output limiter. Decode lazily and keep only the
   current film chapter, fight radio and two rotating score cues in memory. */
'use strict';
window.IronGame.EarthSound=(function({Audio:A,Reel}){
  const clips=new Map(),pending=new Map(),fx=new Set(),bad=new Set();
  let io,voice,track,ambience,settings,wanted='',request=0,paused=false;
  let position=0,air='',lastFx=0;
  let session=0,phrase=0,act='',decoder,loadingScore='';
  function cache(key,buffer) {
    clips.delete(key);clips.set(key,buffer);
    // AudioBufferSourceNode retains exactly what is still playing.
    for(const id of clips.keys()){
      if(clips.size<=4)break;
      if(id!==key && id!=='cast' && id!==wanted && id!==act)clips.delete(id);
    }
  }
  function chapter(ch) {
    act='acts'+ch;
    if(!settings.muted && settings.speech)return warm(act);
  }
  function warm(key) {
    if(!key || !Reel.files[key] || !io || bad.has(key))return Promise.resolve(null);
    if(clips.has(key))return Promise.resolve(clips.get(key));
    if(pending.has(key))return pending.get(key);
    const epoch=session;
    const decode=decoder||io.ctx;
    const task=Promise.resolve().then(()=>{
      const raw=atob(Reel.files[key]),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      return new Promise((resolve,reject)=>decode.decodeAudioData(bytes.buffer,resolve,reject));
    }).then(buffer=>{
      if(epoch!==session)return null;
      cache(key,buffer);return buffer;
    }).catch(()=>{if(epoch===session)bad.add(key);return null;})
      .finally(()=>{if(pending.get(key)===task)pending.delete(key);});
    pending.set(key,task);return task;
  }
  function init(save) {
    settings=save;io=A.filmBus();paused=false;
    if(!decoder && window.OfflineAudioContext){
      // Avoid expanding the 24 kHz mono masters to the device sample rate.
      try {decoder=new OfflineAudioContext(1,1,24000);}catch{/* Hardware decode below. */}
    }
    if(!io || settings.muted)return Promise.resolve();
    return Promise.all([warm('cast'),warm('room')]);
  }
  function neutral(channel,sec=.04) {
    if (!channel || !io)return;
    const now=io.ctx.currentTime;
    channel.bus.gain.cancelScheduledValues(now);
    channel.bus.gain.setTargetAtTime(.00001,now,Math.max(.005,sec/5));
    channel.source.stop(now+sec+.01);
  }
  function play(buffer,offset,duration,volume,rate=1,loop=false,master=false,delay=0) {
    if (!io || !buffer || duration<=0 || (paused && !master))return;
    const {ctx}=io,t=ctx.currentTime+delay;
    const source=ctx.createBufferSource(),bus=ctx.createGain();
    source.buffer=buffer;source.loop=loop;source.playbackRate.value=rate;
    source.connect(bus);bus.connect(master?io.masterGain:io.sfxGain);
    const ch={source,bus,begin:t-offset/rate,length:buffer.duration};
    bus.gain.setValueAtTime(.00001,t);
    bus.gain.linearRampToValueAtTime(volume,t+(loop?.53:.008));
    source.onended=()=>{source.disconnect();bus.disconnect();fx.delete(ch);
      if(ch===voice){voice=null;mix();}
      if(ch===previewChannel){previewChannel=null;ch.done?.();}};
    if(loop)source.start(t,offset%buffer.duration);
    else {source.start(t,offset,duration);fx.add(ch);}
    return ch;
  }
  function mix() {
    if(!io)return;
    const current=io.ctx.currentTime;
    const level=io.radioGain.gain;
    const active=voice && !paused;
    level.cancelScheduledValues(current);
    // Attenuate combat chatter and laser repeats more than cinematic foley.
    const comm=voice?.id && (voice.id.includes('.radio') || ['pilot.stay','anna.brace','lin.crew'].includes(voice.id));
    level.setTargetAtTime(active?(comm?.39:.75):1,current,active?.025:.17);
    if(!track)return;
    const volume=(wanted==='room'?.76:.62)*settings.music/100;
    track.bus.gain.cancelScheduledValues(current);
    track.bus.gain.setTargetAtTime(volume*(voice?.34:1),current,voice?.042:.29);
  }
  function score(key,from=null) {
    if(key===wanted && track && from===null){mix();return;}
    if(key && key===loadingScore && from===null)return;
    wanted=key;position=from||0;
    const serial=++request;loadingScore='';
    neutral(track,.55);track=null;
    if(!key || settings.muted || paused || !io)return;
    loadingScore=key;
    warm(key).then(buffer=>{
      if(serial===request)loadingScore='';
      if(serial!==request || paused || !buffer || settings.muted)return;
      track=play(buffer,position,1,.001,1,true,true);mix();
    });
  }
  function hush() {
    phrase++;
    if(voice){neutral(voice);voice=null;mix();}
  }
  function say(id,offset=0) {
    hush();
    if(!id || !io || settings.muted || paused || !settings.speech)return;
    const mark=Reel.marks[id];
    if(!mark)return;
    const [at,length,,pack]=mark,token=phrase;
    function start(buffer){
      if(!buffer || token!==phrase || paused || !io)return;
      voice=play(buffer,at+offset,length-offset,settings.speech/100*1.28,1,false,true);
      if(voice)voice.id=id;
      mix();
    }
    if(clips.has(pack))start(clips.get(pack));
    else warm(pack).then(start);
  }
  function sample(name,volume=1,speed=1,delay=0) {
    const [at,length]=Reel.marks['fx.'+name];
    return play(clips.get('cast'),at,length,volume,speed,false,false,delay);
  }
  let airBuffer;
  function bed(type) {
    if(type===air && ambience)return;
    neutral(ambience,.68);ambience=null;air=type;
    if(!type || !io || paused || settings.muted)return;
    const {ctx}=io;
    // Air handling, pressure suit and wind are intentionally narrow-band.
    const cfg={dust:[325,.21,1.3],mine:[158,.24,.86],air:[620,.12,.87],
      orbit:[127,.165,.75],room:[273,.078,.72],sea:[495,.15,1.1],pump:[213,.28,1.5],tap:[2550,.30,.55]}[type];
    if(!cfg)return;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),bus=ctx.createGain();
    if(!airBuffer || airBuffer.sampleRate!==ctx.sampleRate){
      const n=Math.floor(ctx.sampleRate*2.7);
      airBuffer=ctx.createBuffer(1,n,ctx.sampleRate);
      const a=airBuffer.getChannelData(0);
      for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(.7+.22*Math.sin(12.56637*i/n)+.06*Math.sin(200*i/n));
    }
    filter.type='bandpass';filter.frequency.value=cfg[0];filter.Q.value=cfg[2];
    source.buffer=airBuffer;source.loop=true;
    source.connect(filter);filter.connect(bus);bus.connect(io.sfxGain);
    bus.gain.value=0;bus.gain.setTargetAtTime(cfg[1],ctx.currentTime,.24);
    source.onended=()=>{source.disconnect();filter.disconnect();bus.disconnect();};
    source.start();ambience={source,bus};
  }
  function cue(key,n=0) {
    if (!io || paused || settings.muted || document.hidden)return;
    const {playTone:t,playNoise:h,foley:f}=io;
    switch(key){
      case 'cast':
        f('plate',.2,1.15+n*.2);t('triangle',745-56*n,84,.27,.13);
        h(.35,.11,'bandpass',4170,580);break;
      case 'lock':
        f('steel',.33,.79+n*.065);t('square',128,72,.11,.07);
        t('sine',423,256,.38,.13,.036);break;
      case 'unlock':
        f('skin',.25,1.03);t('sine',433,692,.19,.13,.13);
        t('sine',685,937,.28,.14,.29);break;
      case 'drip':sample('drip',.64);break;
      case 'water':sample('trickle',.42,.73+n*.18);break;
      case 'switch':sample('click',.57);f('plate',.19,.82,.03);break;
      case 'pin':sample('throw',.47,1.22+n*.08);f('steel',.32,.94+n*.055);t('sine',192,55,.23,.25);break;
      case 'hello':sample('ding',.5);break;
      case 'train':sample('train',.29,1.34);break;
      case 'street':
        if(n===0){sample('train',.22,1.88);t('sine',523,523,.46,.135);t('sine',784,784,.55,.12,.28);}
        if(n===1)sample('whistle',.29,.95);
        if(n===2){t('sine',943,932,.67,.12);t('sine',729,722,1.1,.13,.39);}
        if(n===3)for(let i=0;i<4;i++)t('triangle',1360,920,.078,.11,i*.32);
        break;
      case 'acquire':f('steel',.19,1.65);t('sine',343,770,.23,.14);t('sine',732,780,.25,.13,.11);break;
      case 'dock':sample('bolt',.64);f('plate',.27,.69);t('sine',398,206,.41,.17);break;
      case 'alarm':t('square',566,539,.24,.05);t('sine',1132,1078,.3,.16);break;
      case 'liftoff':
        sample('bolt',.38,.79+n*.09);f('depth',.31,.68+n*.07,.38);
        h(1.88,.51,'lowpass',126,1130,.34);
        h(2.37,.27,'bandpass',271,1994,.47);
        t('sine',39,102,1.33,.37,.36);t('triangle',126,93,1.83,.078,.42);break;
      case 'salvage':f('beam',.48,.44);h(1.9,.30,'lowpass',110,3530);t('sine',83,780,1.8,.23);break;
      case 'seal':f('depth',.36,.67);h(.48,.31,'lowpass',2850,227);t('sine',136,28,.9,.36);break;
      case 'hold':f('beam',.18,1.25);break;
      case 'tear':f('skin',.47,.86);f('rupture',.49,.74,.22);h(.38,.25,'bandpass',900,3300);break;
      case 'retro':
        h(4.2,.32,'lowpass',694,284);h(4.4,.21,'bandpass',1903,632);
        t('sine',51,87,3.91,.25);f('gust',.23,.6,1.29);f('steel',.16,.64,1.36);break;
      case 'land':
        f('plate',.47,.57);f('steel',.29,.82,.11);f('depth',.31,.9);
        t('sine',81,37,.6,.37);h(1.27,.19,'bandpass',1480,144);break;
      case 'sail':f('gust',.4,.81);t('sine',51,166,.83,.18);break;
      case 'paper':
        h(.32,.084,'bandpass',2880,5650);h(.28,.13,'bandpass',4430,2130,.38);
        h(.14,.06,'highpass',4300,3080,.61);break;
      case 'approach':
        h(5.74,.18,'lowpass',149,996);h(5.91,.085,'bandpass',465,2182);
        t('sine',66,127,3.35,.104,.74);t('sine',127,66,1.93,.091,4.08);
        f('steel',.09,.78,1.48);f('plate',.092,.71,1.94);break;
      case 'rubber':
        f('depth',.15,1.23);h(.52,.24,'bandpass',3130,410);h(1.63,.17,'lowpass',1790,214,.04);
        t('sine',501,104,.36,.09);t('triangle',983,426,.14,.05,.04);
        f('plate',.084,.6,.39);h(.27,.09,'bandpass',2064,546,.39);
        f('gust',.17,.68,.72);break;
      case 'chimes':
        sample('ding',.19,.92);
        for(const [i,fq] of [349,523,698].entries()){
          t('sine',fq,fq,1.42,.083-i*.015,i*.195);
          t('sine',fq*2.01,fq*2.01,.66,.025,i*.195);
        }
        break;
      case 'gift':
        h(.6,.064,'bandpass',2880,900);sample('ding',.19,1.54,.72);break;
      case 'pass':f('gust',.42,1.26);t('triangle',690,74,.5,.1);break;
      case 'frost':f('skin',.26,1.56);h(.48,.19,'highpass',5500,2190);break;
      case 'launchPod':
        f('plate',.18,1.3+n*.16);
        h(.47,.105,'bandpass',2140,639);
        t('triangle',247+n*47,511,.19,.064,.035);break;
      case 'relay':
        f('skin',.12,1.71+n*.2);
        t('triangle',638+n*167,102,.18,.094);
        h(.24,.10,'lowpass',1920,166);break;
      case 'catchLight':
        t('sine',740,1108,.11,.085);
        t('sine',1108,1108,.43,.07,.09);t('sine',1661,1661,.3,.042,.14);break;
      case 'linkFeed':
        f('plate',.087,1.72);
        t('sine',292,598,.23,.113);t('triangle',627,731,.27,.046,.079);break;
      case 'fan':
        t('triangle',179,533,.31,.092);f('gust',.24,.97);
        for(let i=0;i<3;i++)t('triangle',864+134*i,137,.127,.062,.039*i);break;
      case 'shatter':
        f('steel',.21,1.91);f('plate',.13,1.48,.078);
        h(.59,.28,'highpass',4450,2000);
        for(let j=0;j<7;j++)t('sine',1570+j*279,910+j*178,.11,.026,j*.027);break;
      case 'rush':
        f('spray',.46,.86);h(1,.39,'bandpass',112,1630);t('sine',73,119,.73,.17);break;
      case 'burn':f('depth',.47,.62);f('gust',.62,.35);t('sine',58,109,2.86,.35);break;
      case 'fire':
        if(io.ctx.currentTime-lastFx<.079)return;
        lastFx=io.ctx.currentTime;
        h(.074,.13,'bandpass',1200+n*160,620);t('triangle',364+n*62,92,.134,.076);break;
      case 'tap':t('sine',1056,916,.075,.059);break;
      case 'fail':t('triangle',238,108,.45,.13);f('skin',.19,.66);break;
    }
  }
  function pause() {
    if(paused)return;
    paused=true;request++;loadingScore='';
    if(track)position=(io.ctx.currentTime-track.begin)%track.length;
    hush();neutral(track);neutral(ambience);track=ambience=null;
    for(const f of fx)neutral(f);
    A.guidedBeam();io?.silence();
  }
  function resume() {
    paused=false;io=A.filmBus();
    if(!settings.muted){warm('cast');if(act && settings.speech)warm(act);}
    score(wanted,position);bed(air);
  }
  function stop() {
    stopPreview();pause();session++;air=wanted=act=loadingScore='';
    clips.clear();bad.clear();pending.clear();fx.clear();
    io=decoder=airBuffer=null;lastFx=0;
  }
  let previewChannel,previewSerial=0;
  function stopPreview(){previewSerial++;neutral(previewChannel);previewChannel=null;}
  async function preview(id,done) {
    stopPreview();
    if(!Object.hasOwn(Reel.captions,id) || !Reel.marks[id] || settings.muted || !settings.speech || !paused)return false;
    io=io||A.filmBus();
    const generation=previewSerial;
    const [start,len,,pack]=Reel.marks[id];
    const buffer=await warm(pack);
    if(!buffer || generation!==previewSerial || !paused || !io)return false;
    previewChannel=play(buffer,start,len,settings.speech/100*1.28,1,false,true);
    if(!previewChannel)return false;
    previewChannel.id=id;previewChannel.done=done;
    return true;
  }
  function setup() {
    if(!settings.muted && !paused){
      io=A.filmBus();warm('cast');score(wanted);bed(air);
    }
    if(!settings.speech)hush();
    mix();
  }
  return {init,chapter,warm,preview,stopPreview,bed,score,cue,hush,say,pause,resume,stop,setup,
    cut:()=>io?.silence('approach'),failure:()=>[...bad],
    now:()=>({music:wanted,playing:!!track,voice:!!voice,line:voice?.id,preview:previewChannel?.id,air,paused,buffered:[...clips.keys()],
      bytes:[...clips.values()].reduce((v,c)=>v+c.length*c.numberOfChannels*4,0)})};
})(window.IronGame);
