/* The flight recorder doubles as the screenplay. Nodes are stable save IDs.
   Only this table advances Earth days. Dialogue can run on its own clock. */
'use strict';
window.IronGame.EarthStory=(function(){
  const speakers={
    mira:'Mira  /  Arcadia grid',pilot:'Pilot',reed:'Evelyn Reed  /  Washington',lin:'Lin Wei  /  Beijing',
    anna:'Anna Volkova  /  Moscow',rig:'Salvage rig',wire:'Earthwire',tower:'Pacific control',tech:'Deck mechanic',
    distress:'Emergency band',board:'Joint inquiry',union:'Joint command',fleet:'Traffic control',crew:'Rescue crew',
    request:'Original request  /  02:13:07 UTC',desk:'Evacuation desk',watch:'Traffic watch',notice:'Flight log',air:'Air traffic',analyst:'Watch officer',musk:'E. Musk  /  Fictional message',home:'Arcadia council',
    lab:'Grid control',transit:'Arcadia transit',earth:'Earth control',cab:'Cabin 4',broadcast:'Open broadcast'
  };
  const chapters=[],nodes=[],lookup=Object.create(null);
  let chapter;
  function entry(id,fields) {
    if(lookup[id]) throw Error('Repeated scene '+id);
    const item={id,ch:chapter.index,index:nodes.length,...fields};
    lookup[id]=item;nodes.push(item);chapter.scenes.push(id);return item;
  }
  function operation(title,day,place,news,journal) {
    chapter={index:chapters.length,title,day,place,news,journal,scenes:[]};
    chapters.push(chapter);
  }
  // Pose 0 listens, 1 speaks, 2 lowers the eyes, 3 looks up again.
  function scene(id,set,score,rows,options={}) {
    const lines=rows.map(([who,words,pose=0,beat='',span=0])=>{
      const voice=words?.startsWith('@')?who+'.'+words.slice(1):null;
      return {who,words:voice?null:words,voice,pose,beat,span};
    });
    return entry(id,{kind:'film',set,score,lines,...options});
  }
  function sortie(id,goal,area,score='pulse',fields={}) {
    return entry(id,{kind:'fly',goal,area,score,...fields});
  }
  function end(id,act) {return entry(id,{kind:'report',act:act||'Next chapter'});}
  operation('An empty room',-1,'Arcadia Planitia  /  Mars',
    'A public engineering broadcast reaches an unregistered receiver.','The last car was full. I took the long way up.');
  scene('dust','mars','room',[
    ['notice','MARS    /    2049',0,'storm',3.4],
    ['mira','@dust1',0,'cave'],
    ['lab','@dust2',0,'shaft'],
    ['mira','@dust3',2,'shaft'],
    ['mira','@cup',0,'cup',4.4],
    ['mira','@tram',1,'call'],
    ['pilot','@dust6',0,'rig']
  ]);
  sortie('tram','Touch the car, then tow it to the upper dock.','mine','room',{tow:true,quiet:true});
  scene('window','room','room',[
    ['mira','@lit',3,'windows'],
    ['pilot','@window1',0,'monitor'],
    ['mira','@window2',0,'desk'],
    ['pilot','@window3',0,'desk'],
    ['mira','@dark',0,'switch'],
    ['pilot','@room',0,'switch']
  ],{act:'Turn off my light',switch:true});
  scene('broadcast','room','',[
    ['broadcast','SELF-START TEST   /   40 MW',0,'clamps',4.1],
    ['rig','@broadcast1',0,'parts'],
    ['mira','@call',3,'mail']
  ],{act:'Send request'});
  scene('outbound','space','',[
    ['','',0,'receipt',2.65],['','',0,'departure',3.6]
  ]);
  end('away','Approach Earth');
  operation('Who fired first?',0,'Earth  /  High orbit',
    'World War III begins with a flash nobody can place.','I saw the sail split. They saw incoming fire.');
  scene('flash','space','pulse',[
    ['rig','@flash0',0,'glide'],
    ['pilot','@tear',1,'tear',3.2],
    ['','',0,'split',3.15],
    ['wire','@flash3',0,'fragments']
  ]);
  scene('alert','ops','pulse',[
    ['','',0,'alarm',2.35],
    ['analyst','@alert1',0,'mail'],
    ['wire','@alert2',0,'blind'],
    ['analyst','@alert3',0,'duplicate'],
    ['reed','@both',1,'duplicate'],
    ['analyst','@alert5',0,'guess'],
    ['lin','@none',1,'east'],
    ['anna','@neither',0,'north'],
    ['reed','@nothing',1,'west'],
    ['lin','@alert9',2,'east'],
    ['anna','@alert10',1,'north']
  ]);
  scene('launch','ops','pulse',[
    ['wire','@launch0',0,'rules'],
    ['wire','@launch1',0,'two',5.93],
    ['analyst','@launch2',0,'seen'],
    ['wire','@launch3',0,'four',5.93],
    ['lin','@now',1,'later'],
    ['wire','@launch5',0,'closed'],
    ['rig','@launch6',0,'origin'],
    ['pilot','@where',1,'origin'],
    ['rig','@launch8',0,'answer']
  ]);
  end('warning','Intercept the salvos');
  operation('The way back',0,'Four approach corridors',
    'Every warhead has disappeared. No city reports an impact.','The little rig still works. I can’t fly home on it.');
  sortie('rings','Link the four recovery marks.','orbit','pulse');
  scene('choice','salvage','',[
    ['rig','@choice0',0,'cost'],
    ['rig','@choice1',0,'cost'],
    ['pilot','@count',3,'people'],
    ['rig','@choice3',0,'people',2.45],
    ['pilot','@stop',2,'commit',2.68]
  ],{act:'Recover all  •  Spend 100% return power'});
  scene('sealed','salvage','',[
    ['','',0,'push',1.17],['','',0,'sweep',4.3],
    ['rig','@sealed1',0,'sealed'],
    ['','',0,'zero',3.2],
    ['mira','@call',3,'echo']
  ]);
  end('zero');
  operation('Enemy of Earth',0,'North Pacific  /  Empty sea',
    'An alien pilot claims the missing weapons. New designation, HOSTILE 001.','Three sights turned away from three cities. Leave the beacon on.');
  scene('threat','ops','pulse',[
    ['wire','@threat0',0,'second'],
    ['pilot','@threat1',2,'seal'],
    ['analyst','@threat2',0,'second'],
    ['pilot','@threat3',3,'second'],
    ['rig','@threat4',0,'radio']
  ],{act:'Broadcast my position'});
  scene('bait','ops','pulse',[
    ['pilot','@bait',2,'beacon'],['pilot','@come',2,'beacon'],
    ['rig','@bait2',0,'bend']
  ]);
  sortie('locks','Cross each sight. Draw all three out to sea.','pacific');
  sortie('leaders','Disable the three unmanned leaders.','pacific');
  scene('enemy','ops','',[
    ['analyst','@enemy0',0,'red'],
    ['reed','@second',1,'hold'],
    ['wire','@enemy2',0,'standDown'],
    ['rig','@enemy3',0,'tag'],
    ['pilot','@enemy4',2,'tag'],
    ['rig','@enemy5',0,'sites']
  ]);
  end('hostile');
  operation('Empty deck',1,'North Pacific  /  Carrier group',
    'Pacific drone carrier loses its launch deck.','One life sign in the lift. Evacuated at 06:14. Rail severed at 06:17.');
  scene('deck','pacific','pulse',[
    ['tower','@deck0',0,'carrier'],
    ['rig','@deck1',0,'raptor'],
    ['pilot','@deck2',2,'raptor']
  ]);
  sortie('deckwing','Break the carrier’s recall formation.','pacific','pulse',{wave:1});
  sortie('raptor','Slip between the wakes. Disarm the F-22.','pacific','pulse',{ace:1});
  scene('lift','pacific','',[
    ['tech','@lift0',0,'mayday'],
    ['pilot','@deck',1,'safety'],
    ['rig','@lift2',0,'safety']
  ]);
  sortie('mechanic','Tow the mechanic to the rescue launch.','pacific','pulse',{tow:true});
  sortie('rail','Lift empty. Sever the launch rail.','pacific','pulse',{pad:true});
  scene('number','pacific','room',[
    ['tech','@number0',0,'launch'],
    ['desk','@number1',0,'launch'],
    ['tech','@number2',0,'rescueRecord']
  ]);
  end('car');
  operation('An open lane',2,'East China Sea  /  Offshore',
    'Footage from an airliner appears to show a dive toward the city.','The missing half of that circle was for Flight 708.');
  scene('fuel','east','pulse',[
    ['air','@fuel0',0,'jet'],
    ['lin','@fuel1',1,'fan'],
    ['rig','@fuel2',0,'lane']
  ]);
  sortie('lane','Draw the fan below the passenger lane.','east');
  sortie('dragon','Find the moving gap in the J-20 fan.','east','pulse',{ace:2});
  sortie('relay','Take the empty relay offline.','east','pulse',{pad:true});
  scene('half','ops','room',[
    ['lin','@hole',0,'arc'],
    ['analyst','@half1',0,'arc'],
    ['lin','@track',1,'share'],
    ['analyst','@half3',0,'share'],
    ['lin','@half4',3,'share']
  ]);
  end('safeLane');
  operation('The first to stop',4,'Arctic Ocean  /  Pack ice',
    'Two flights stand down over the ice. Both sides retain a copy.','I didn’t have to ask the second one to stop.');
  scene('ice','polar','pulse',[
    ['anna','@ice0',0,'ice'],
    ['rig','@ice1',0,'frost']
  ]);
  sortie('polarLocks','Take both locks, then move to open ice.','polar');
  scene('first','ops','',[
    ['anna','@ice',0,'ice'],
    ['anna','@first1',2,'arc'],
    ['anna','@halt',1,'stand'],
    ['reed','@record',1,'both'],
    ['crew','@first4',0,'copy']
  ]);
  sortie('felon','Leave the ice trail before it erupts.','polar','pulse',{ace:3});
  sortie('hangar','Ship clear. Disable the empty hangar.','polar','pulse',{pad:true});
  scene('records','ops','room',[
    ['analyst','@records0',0,'socket'],
    ['wire','@records1',0,'copy']
  ]);
  end('joint');
  operation('Three keys',6,'Pacific  /  Joint exclusion zone',
    'Three capitals cancel mutual targeting orders. Pursuit of 001 continues.','I stripped off the guns. Underneath, the tow frame still works.');
  scene('mandate','ops','pulse',[
    ['wire','@mandate0',0,'coalition'],
    ['union','@mandate1',0,'watch'],
    ['rig','@mandate2',0,'socket'],
    ['analyst','@mandate3',0,'legacy'],
    ['reed','@mandate4',0,'keys']
  ]);
  sortie('converge','Hold the joint zone until the keys arrive.','joint','pulse',{wave:2});
  entry('coupling',{kind:'fusion',set:'joint',score:'lock',duration:15.4});
  sortie('unison','Disable the weapons. Leave the tow core intact.','joint','lock',{ace:4});
  scene('orders','joint','',[
    ['rig','@orders0',0,'guns'],
    ['pilot','@what',2,'guns'],
    ['rig','@orders2',0,'guns',2.3],
    ['pilot','@good',5,'off',3.4]
  ]);
  end('peace','End transmission');
  operation('An empty hold',7,'Low orbit  /  Abandoned service ring',
    'No new launches overnight. The alien signal has gone dark.','I ran the departure check twice.');
  scene('lonely','station','',[
    ['','',0,'silence',4],
    ['rig','@lonely1',0,'quiet']
  ],{act:'Return home'});
  scene('bill','station','room',[
    ['','',0,'empty',4.4],
    ['mira','@nine',2,'allocation'],
    ['','',0,'incoming',3],
    ['musk','Still looking to borrow that generator?',0,'sender']
  ]);
  end('message','Open the link');
  operation('Another passenger',8,'Starship  /  Cargo bay',
    'An orbital depot flags an unauthorized change of cargo use.','He moved his first city by one subway stop.');
  scene('exchange','bay','room',[
    ['musk','My engineers decoded your drawings. You asked for that part before you reached Earth.',0,'files'],
    ['musk','I don’t know what happened to the weapons. I do know this serial number.',0,'files'],
    ['musk','This unit was going to build the first city on Mars.',0,'plan'],
    ['pilot','How many people?',0,'plan'],
    ['musk','A hundred to start. Why?',0,'plan'],
    ['pilot','Yesterday the lights went out in our ninth city.',0,'plan'],
    ['','',0,'typing',4.6],
    ['','',0,'rewrite',4.6],
    ['musk','Our last tanker is stranded behind the blockade. I can’t move 48 tons without it.',0,'fuel'],
    ['pilot','If it’s still up here, I can tow it.',0,'fuel'],
    ['musk','And where would we make the fuel to get back?',0,'fuel'],
    ['pilot','Get us drinking water first. Then we’ll make it together.',0,'ice'],
    ['pilot','About that landing site. You’re right on top of our morning commute.',0,'planSite']
  ],{act:'Overlay the subway route'});
  scene('timetable','bay','pulse',[
    ['musk','One stop farther, then. Your pumps get first use of Dawn One. Put my name on the flight.',0,'move'],
    ['union','@timetable1',0,'order'],
    ['rig','@timetable2',0,'limit'],
    ['home','@timetable3',0,'limit']
  ]);
  end('deal','Find the tanker');
  operation('The last tanker',10,'Earth  /  Low orbit',
    'Coalition receives access to a sealed recovery volume.','I left them the flight recorder. I gave them Mira’s address.');
  scene('short','station','pulse',[
    ['rig','@short0',0,'tank'],
    ['pilot','@short1',2,'tank'],
    ['rig','@short2',0,'tow']
  ]);
  sortie('tanker','Tow the tanker. Pull away to fire.','orbit','pulse',{tow:true});
  scene('couplers','station','pulse',[
    ['','',0,'contact',1.81],
    ['rig','@couplers0',0,'dock'],
    ['reed','@loss',1,'fueling'],
    ['anna','@intact',1,'fueling']
  ],{day:11});
  sortie('guard','Keep capture boats off the fuel line.','orbit','pulse',{wave:3,day:11});
  scene('deed','station','',[
    ['home','@deed0',0,'rights'],
    ['pilot','@deed1',0,'release'],
    ['union','@deed2',0,'hold']
  ],{day:11,act:'Deposit flight recorder'});
  end('handoff','Escort Starship');
  operation('Don’t let go',12,'Earth departure  /  Last burn',
    'Pursuit suspended to recover a passenger cabin. Two people leave orbit.','The hand I was trying to break was the only one still holding on.');
  scene('chase','space','lock',[
    ['rig','@chase0',0,'pursuit'],
    ['pilot','@us',2,'target'],
    ['union','@chase2',0,'target']
  ]);
  sortie('pursuit','Break the restraint arms on Unison.','escape','lock',{ace:5});
  entry('fracture',{kind:'cut',duration:5.3,set:'escape',score:''});
  sortie('brace','Hook the cabin. Tow it to the upper dock.','escape','pulse',{tow:true,deadline:30});
  scene('release','space','',[
    ['cab','@release0',0,'pass',5.3],
    ['rig','@release1',0,'manifest'],
    ['lin','@take',1,'sight'],
    ['anna','@people',0,'across'],
    ['reed','@clear',1,'across'],
    ['','',0,'burn',5.2],
    ['union','@release6',0,'escape'],
    ['','',0,'latch',3.4]
  ]);
  end('go','Return to the first flash');
  operation('Before the flash',16,'Earth  /  Joint inquiry',
    'Pursuit withdrawn. The three capitals send a single file to Mars.','They wrote to my sister.');
  scene('rewind','ops','',[
    ['board','@rewind0',0,'rewind'],
    ['reed','@twice',2,'same'],
    ['lin','@before',2,'times'],
    ['anna','@gap',2,'raw'],
    ['analyst','@rewind4',0,'restored'],
    ['board','@rewind5',0,'proof'],
    ['analyst','@rewind6',0,'proof']
  ],{act:'Open the original request'});
  scene('letter','ops','',[
    ['request',[
      'To the people who run','Earth’s power stations,','','Could I borrow a machine?','',
      'If anyone would have to go','without power until I return it,','please tell me first.'
    ].join('\n'),0,'letter',8.7],
    ['board','@letter1',0,'waveform',5.9],
    ['board','@letter2',0,'audit'],
    ['union','@letter3',0,'manual'],
    ['tech','@letter4',0,'invite']
  ],{act:'Keep the invitation'});
  end('truth','Read the outbound log');
  operation('Dawn One',217,'Arcadia  /  Pump house',
    'Nine Martian cities are generating their own power again.','The first sound I heard was the cup.');
  scene('transit','space','room',[
    ['lab','@transit0',0,'delayed'],
    ['home','@transit1',0,'rations'],
    ['rig','@transit2',0,'frost'],
    ['rig','@transit3',0,'arrival']
  ]);
  sortie('cargo','Tow Dawn One onto the central cradle.','mine','room',{tow:true,quiet:true});
  sortie('connect','Link the three pump circuits.','mine','room',{quiet:true});
  scene('ready','reactor','',[
    ['lab','@ready0',0,'power'],
    ['mira','@ready1',1,'power']
  ],{act:'Start all three pumps'});
  scene('ignite','reactor','',[
    ['','',0,'start',5.7],
    ['','',0,'stutter',3.2],
    ['mira','@top',0,'drop',4],
    ['mira','@spill',3,'spill',4.3],
    ['lab','@ignite4',0,'lit',5.5],
    ['mira','@light',3,'last'],
    ['pilot','@home',5,'last']
  ],{act:'Turn my light back on',switch:true});
  scene('hush','room','',[
    ['','',0,'home',4.6],
    ['mira','@porch',3,'home'],
    ['','',0,'sun',4.1]
  ]);
  end('saved','One year later');
  operation('Flight 001',null,'Mars to Earth  /  First passenger service',
    'The first scheduled passenger service links Arcadia and Earth.','This time the landing lights were for us.');
  scene('treaty','ops','dawn',[
    ['wire','@treaty0',0,'year'],
    ['union','@treaty1',0,'year'],
    ['board','@treaty2',0,'year'],
    ['','',0,'alarmAgain',2.5],
    ['anna','@again',1,'gap'],
    ['lin','@fill',1,'join'],
    ['reed','@treaty6',3,'rescue'],
    ['wire','@treaty7',0,'rescue']
  ]);
  scene('port','port','dawn',[
    ['transit','@port0',0,'city'],
    ['home','@port1',0,'council'],
    ['rig','@port2',0,'fuel'],
    ['','',0,'civil',3.3]
  ]);
  scene('check','ops','',[
    ['','',0,'alarmLast',2.5],
    ['earth','@check1',0,'ghost']
  ],{act:'Confirm flight 001'});
  scene('invitation','ops','dawn',[
    ['reed','@flight',3,'civil'],
    ['pilot','@visit',5,'visitor'],
    ['earth','@invitation2',0,'oldTicket']
  ],{act:'Honolulu  /  HNL'});
  scene('welcome','ops','dawn',[
    ['reed','@welcome',3,'welcome'],
    ['','',0,'routes',6.5],
    ['','',0,'reef',6.3],
    ['','',0,'gate',6.75]
  ]);
  entry('credits',{kind:'roll',set:'port',score:'dawn',duration:23});
  entry('ticket',{kind:'ticket',set:'port',score:'dawn'});
  const dayAt=n=>n.id==='transit'?38:n.day??(n.ch===10 && n.kind==='report'?11:chapters[n.ch].day);
  const refit={zero:['rig','flux'],car:['guard','focus'],joint:['cells','wake']};
  const number=i=>i===14?'EP':String(i).padStart(2,'0');
  return {speakers,chapters,nodes,lookup,number,dayAt,refit};
})();

/* Progress is an event cursor and a flight manifest. Never serialize live
   targets, JavaScript timers or device dates. Replays use detached copies. */
window.IronGame.EarthLog=(function({EarthStory:Story,Data:D}){
  const {nodes,lookup,chapters}=Story;
  const integer=(n,max=1e6)=>Number.isInteger(n)&&n>=0?Math.min(n,max):0;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const after=(n,key)=>n.index>lookup[key].index;
  function events(n) {
    const has=key=>after(n,key);
    const spent=has('choice');
    return {
      launches:has('launch')?['CN-US','RU-US','US-CN','US-RU']:[],
      impacts:0,detonations:0,bank:spent?0:100,spent:spent?1:0,
      roomOn:!has('window')||has('ignite'),transmitted:has('broadcast'),
      beacon:has('threat')&&!has('orders'),mutualHold:has('coupling'),
      invitation:has('letter'),lane:has('half'),mechanic:has('mechanic'),
      seals:spent,loaded:has('release'),aboard:has('release')?2:0,
      verification:has('letter'),landed:has('transit'),pumps:has('ready'),power:has('ignite'),
      flight:has('check'),roundTrip:n.id==='ticket'
    };
  }
  function kit(source={},cursor=nodes.length) {
    const opts=Array.isArray(source?.mods)?source.mods:[];
    const mods=[];
    for(const [id,pair] of Object.entries(Story.refit)){
      if(lookup[id].index>=cursor)continue;
      const upgrade=opts.find(k=>pair.includes(k));
      if(upgrade)mods.push(upgrade);
    }
    return {power:integer(source?.power,10)||1,sp:integer(source?.sp,150),mods,
      kills:integer(source?.kills),misses:integer(source?.misses),grazes:integer(source?.grazes),
      rescues:integer(source?.rescues,9),elapsed:integer(source?.elapsed,1e8),seed:integer(source?.seed)||31459};
  }
  function key(save){return save.selectedSuit+'-'+save.difficulty;}
  function read(save) {
    if(!save.earth || Array.isArray(save.earth) || typeof save.earth!=='object')save.earth={};
    const record=save.earth[key(save)]||{};
    const n=lookup[record.at]||nodes[0],starts={};
    for(const c of chapters.slice(0,n.ch+1))starts[c.index]=kit(record.starts?.[c.index],lookup[c.scenes[0]].index);
    const logs=(Array.isArray(record.radio)?record.radio:[]).filter(m=>m&&lookup[m.id]?.kind==='fly'&&lookup[m.id].index<=n.index&&
      typeof m.who==='string'&&typeof m.words==='string'&&typeof m.voice==='string').slice(-75);
    return {at:n.id,started:record.started===true,carry:kit(record.carry,n.index),starts,radio:logs};
  }
  function checkpoint(save,log) {
    if(!log.replay)save.earth[key(save)]=clone(log);
  }
  function replay(log,index,continuous=false) {
    if(!Number.isInteger(index)||index<0||index>lookup[log.at].ch)return null;
    if(continuous && (index!==0 || lookup[log.at].kind!=='ticket'))return null;
    const copy=clone(log);
    copy.replay=true;copy.continuous=continuous;
    copy.at=chapters[index].scenes[0];
    copy.carry=kit(log.starts[index],lookup[copy.at].index);
    copy.radio=copy.radio.filter(line=>lookup[line.id].index<lookup[copy.at].index);
    if(continuous) {
      copy.carry=kit();
      copy.carry.seed=1+Math.floor(Math.random()*999999);
      copy.starts={0:kit(copy.carry)};
    }
    return copy;
  }
  function commit(log,n,flight=null,choice=null) {
    if(log.at!==n.id || n.kind==='ticket')return false;
    if(choice && !Story.refit[n.id]?.includes(choice))return false;
    if(n.kind==='fly'){
      if(!flight || flight.node!==n || flight.outcome!=='won')return false;
      const c=log.carry;
      c.power=flight.power;c.sp=flight.sp;
      c.elapsed+=Math.round(flight.time*100);
      for(const k of ['kills','misses','grazes'])c[k]+=flight[k];
      if(['tram','mechanic','lane','polarLocks','brace'].includes(n.id))c.rescues++;
      c.seed=(c.seed+1777)%1000000;
    }
    if(choice && !log.carry.mods.includes(choice))log.carry.mods.push(choice);
    const next=nodes[n.index+1];
    if(next.ch!==n.ch)log.starts[next.ch]=kit(log.carry);
    log.at=next.id;return true;
  }
  function record(log,n,m) {
    const row={id:n.id,who:m.who,words:m.words||'',voice:m.voice||''};
    if(!log.radio.some(r=>r.id===row.id && r.words===row.words && r.voice===row.voice))log.radio.push(row);
  }
  return {events,key,read,replay,checkpoint,commit,record};
})(window.IronGame);
