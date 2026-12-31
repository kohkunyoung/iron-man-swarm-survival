'use strict';
// Stage order is part of the save format. Keep the original seven indices.
// Each sector specifies a chart, three escort silhouettes, then its two duels.
// FINAL program evidence and the meaning of provisional names are in docs/PROJECTS.md.
(function (D) {
  const titles=['ARMY','NAVY','AIR FORCE','FINAL'];
  const fleet={
    usa_x37b:'spaceplane',
    // Single images inherited from the original game.
    kor_aegis:'destroyer', jpn_izumo:'carrier', jpn_asev:'destroyer', chn_sichuan:'carrier',
    chn_fujian:'carrier', rus_nakhimov:'destroyer', eur_pang:'carrier', isr_saar:'destroyer',
    usa_apache:'rotor', usa_sub:'sub', usa_abrams:'tank', usa_ford:'carrier', usa_raider:'bomber',
    usa_blackbird:'jet', usa_nighthawk:'bomber', usa_af1:'command', usa_f47:'jet', usa_raptor:'jet', usa_valkyrie:'drone'
  };
  function sheet(prefix,kinds) {
    kinds.split(' ').forEach((kind,i)=>{fleet[prefix+i]=kind;});
  }
  Object.assign(fleet,{cnDeck:'jet',cnLight:'jet',cnTwin:'jet',cnCargo:'transport',cn055:'destroyer',
    cn022:'patrol',cnArmor:'ifv',cnBattery:'rockets',cnRotor:'rotor'});
  sheet('a','tank tank tank tank tank ifv flak ifv rockets battery radar gun tank bunker walker tank');
  sheet('d','gun gun gun tank tank tank tank tank ifv ifv ifv ifv flak battery rockets train');
  sheet('f','patrol patrol patrol patrol frigate frigate destroyer destroyer sub sub sub patrol carrier carrier carrier landing');
  sheet('n','sub sub sub sub destroyer frigate frigate frigate destroyer destroyer frigate frigate patrol landing landing destroyer');
  sheet('j','jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet');
  sheet('w','jet jet jet jet jet jet jet jet jet transport jet jet jet bomber transport drone');
  sheet('p','drone jet jet bomber jet bomber drone jet drone jet drone drone jet jet jet jet');
  sheet('r','rotor rotor rotor rotor bomber bomber transport transport command command prop prop drone drone drone drone');
  sheet('v1_','tank tank tank tank tank tank tank tank tank tank tank tank tank tank tank tank');
  sheet('v2_','ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv');
  sheet('v3_','ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv ifv gun gun gun');
  sheet('v4_','gun gun gun gun gun gun gun gun gun gun gun gun rockets rockets rockets rockets');
  sheet('v5_','rockets rockets rockets rockets rockets rockets rockets rockets battery battery battery battery battery battery flak flak');
  sheet('v6_','carrier carrier carrier carrier carrier carrier carrier carrier landing landing landing landing landing landing sub sub');
  sheet('v7_','sub sub sub sub sub sub sub sub sub sub sub sub sub sub sub sub');
  sheet('v8_','sub patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol');
  sheet('v9_','patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol patrol frigate frigate frigate frigate');
  sheet('v10_','frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate');
  sheet('v11_','frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate frigate destroyer destroyer');
  sheet('v12_','destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer destroyer');
  sheet('v13_','rotor rotor rotor rotor rotor rotor rotor rotor rotor rotor rotor rotor rotor command command command');
  sheet('v14_','transport prop prop prop drone drone drone drone drone drone drone drone bomber jet jet jet');
  sheet('v15_','jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet');
  sheet('v16_','jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet');
  sheet('v17_','jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet jet');
  const arms={
    orbiter:'Optical payload bay',
    bracer:'Staggered cannons',flak:'Airburst shells',salvos:'Ripple rockets',scout:'Flanking patrol',
    sonar:'Sonar mines',wake:'Wake torpedoes',vls:'Bow launch',squadron:'Flying wedge',
    bank:'Banking pass',rotary:'Rotor sweep',cluster:'Cluster bombs',scissors:'Scissor turn',
    hammer:'Heavy shell salvo', barrage:'Rolling fire', rake:'Crossfire', hounds:'Pursuit missiles',
    helix:'Twin spiral', siege:'Mortar barrage', hunt:'Intercept', escort:'Strike flight', squall:'Drifting mines',
    surf:'Torpedo spread', veil:'Stealth run', relay:'Ripple fire', carpet:'Bombing run', aegis:'Interceptor screen',
    salvo:'Cluster rockets', emals:'Three launch rails', cannon:'Main gun', carrier:'Point defense', sentinel:'Wing pulse',
    recon:'Optical reconnaissance', blackout:'Internal bomb bays',
    executive:'Fighter escort', virginia:'Torpedoes', longbow:'Hellfire missiles', pincer:'Bunker busters'
  };
  const sea=['sub','patrol','frigate','destroyer','carrier','landing'];
  const air=['spaceplane','jet','prop','rotor','command','transport','bomber','drone'];
  D.HULLS=fleet;
  D.medium=kind=>sea.includes(kind)?'sea':air.includes(kind)?'air':'land';
  D.PATTERNS=arms;
  // Arcade profiles. Lock a visible patch of water, then vary the approach,
  // the position of the wake and the projectile geometry on breaking surface.
  // [review title, direction, dive seconds, rupture radius, payload, count]
  const dives={
    usa_sub:['Silent ambush','track',1.61,58,'pursuit',4],
    n0:['Vertical breach','rise',1.75,65,'columns',5],
    v6_14:['Black wake','hook',1.44,47,'mines',3],
    n2:['Crown tide','rise',1.93,74,'ring',22],
    v6_15:['Reef turn','flank',1.57,53,'twin',6],
    v7_10:['Deep sprint','track',1.25,50,'fork',7],
    v7_13:['Baltic trap','hook',1.6,48,'cross',5],
    v7_11:['Atlantic spiral','arc',1.89,63,'spiral',13],
    v7_0:['Coastal ambush','flank',1.36,44,'columns',3],
    v7_5:['North Sea lock','track',1.57,57,'mines',4],
    v7_14:['Strait crossing','arc',1.45,51,'cross',4],
    v7_6:['Orka sweep','flank',1.67,61,'spiral',11],
    v7_7:['Fjord surge','rise',1.54,51,'fork',5],
    v7_15:['Scissor wake','hook',1.72,59,'twin',8],
    v7_8:['Island screen','arc',1.65,56,'ring',18],
    v7_1:['Shallow rush','track',1.21,39,'twin',4],
    v7_4:['Gulf vortex','hook',1.83,68,'ring',28],
    v8_0:['Reef pursuit','flank',1.48,45,'pursuit',3],
    v7_2:['Midget rush','flank',1.12,35,'fork',3],
    v7_3:['Shelf salvo','rise',1.68,61,'mines',5],
    v7_12:['Pressure front','arc',1.99,78,'columns',9],
    v7_9:['Icebreaker','rise',1.84,70,'cross',6],
    f8:['Patrol dive','arc',1.21,32,'fork',3],
    f10:['Fast patrol','hook',1.08,29,'twin',2]
  };
  D.DIVES=Object.fromEntries(Object.entries(dives).map(([key,[name,route,delay,radius,burst,count]])=>
    [key,{name,route,delay,radius,burst,count}]));
  const stealth=new Set(('usa_raptor usa_raider usa_f47 usa_valkyrie w1 j3 p0 p1 p2 p3 p4 p5 p6 p7 p8 p9 p11 p13 p14 '+
    'v14_4 v15_13 v15_14 v16_10 v16_12 v16_13 v16_14 v16_15 v17_0 v17_2').split(' '));
  D.isStealth=key=>stealth.has(key);
  // Hue, slicing direction, shimmer period and spacing are keyed to the
  // hull, not to the encounter. Allies of the same aircraft retain its look.
  const signatures={
    usa_raptor:['#7aeaff','wake',2.02,17], usa_f47:['#ac9dff','iris',3.26,25],
    usa_raider:['#cf8fff','film',3.75,23],usa_valkyrie:['#c0ffc8','split',1.66,11],
    p1:['#46fcff','scan',2.32,27],v16_10:['#77ffc4','split',2.68,34],
    w1:['#ff6b56','shard',2.17,18],p2:['#ffd07c','wake',2.87,23],
    p3:['#ff547f','iris',3.12,21],p4:['#80b9ff','shard',2.54,30],
    p5:['#ed92ff','film',3.42,21],p7:['#ffbf6a','iris',2.7,24],
    p9:['#f792b1','split',2.66,26],v17_2:['#f4b33e','shard',2.53,16],
    j3:['#a3e6ff','film',1.91,19],p8:['#ff585b','wake',1.79,14],
    p11:['#83ffa4','scan',2.07,22],p6:['#81fff6','shard',2.51,23],
    p14:['#affddc','wake',2.89,24],p0:['#61f6ff','split',1.81,16]
  };
  D.STEALTH={};
  [...stealth].forEach((h,i)=>{
    const [color,cut,period,n]=signatures[h] ||
      [['#bff4ff','#ffbcd5','#a6c6ff','#fff7b3','#d0a6ff'][i%5],
        ['iris','split','film','wake','scan','shard'][i%6],1.66+.049*i,14+i%16];
    D.STEALTH[h]={color,cut,period,n};
  });
  const moveNames={
    hammerhead:'Hammerhead',flechette:'Airburst',crossWake:'Crossing wakes',
    deckTrap:'Air cover',echoPass:'Missile feint',forkBomb:'Split salvo',
    orbit:'Hunter orbit',relayBeam:'Relay lance',diamondBreak:'Diamond break',
    wingLock:'Pincer escort',thunderRun:'Guns sweep',lastDirective:'Last intercept',
    honorGuard:'Close escort',engineWash:'Scissor strafe',redline:'Crossing patrol',
    starfall:'Rolling intercept',skyNet:'Missile screen',salute:'Twin gun pass',
    blindside:'Blindside',mirror:'Ghost pincer',afterburn:'Silent pass',
    flanks:'Roof guns',salvoArc:'Ranging shells',canister:'Muzzle spread',
    seaSparrow:'Sea Sparrow',ciws:'Phalanx fire',overwatch:'Combat air patrol',
    pods:'Glide pair',carpetRun:'Bomb train',scatter:'Fragmentation',twist:'Helical volley',
    tubes:'Bow torpedoes',silos:'Vertical launch',rockets:'Rocket pods',chain:'Gun sweep',m230:'M230 bursts',scissors:'Crossfire',
    hellfire:'Hellfire',cannon:'Main gun',triple:'Triple traverse',shrapnel:'Canister shot',ramSalvo:'RAM salvo',
    catapult:'Deck launch',broadside:'Broadside',ghost:'Stealth run',pincer:'Pincer',curtain:'Wing barrage',
    split:'Split beams',pulse:'Pulse rings',meteor:'Meteor salvo',scramble:'Flight scramble'
  };
  // Cinematic attacks stay outside each boss's shuffled repertoire.
  D.rageProfile=def=>{
    if (def.fusion) return 'trident';
    if (def.id==='link_su57') return 'vortex';
    if (def.id==='link_j20') return 'dragon';
    if (def.id==='link_foxhound') return 'fence';
    if (def.id==='link_hornet') return 'handoff';
    if (def.id==='link_rafale') return 'convoy';
    if (def.raid && !def.joint) return def.pattern;
    if (def.id==='usa_fury') return 'swarm';
    if (def.id==='usa_af1') return 'eagle';
    if (def.id==='usa_f47') return 'prism';
    if (def.id==='usa_ford') return 'ramSalvo';
    if (def.pattern==='emals') return 'rails';
    if (def.kind==='sub') return 'trench';
    if (def.kind==='carrier') return 'flight';
    if (def.medium==='sea') return 'broadside';
    if (['tank','gun'].includes(def.kind)) return 'howitzer';
    if (['flak','radar','battery'].includes(def.kind)) return 'flak';
    if (def.medium==='land') return 'battery';
    if (def.kind==='rotor') return 'rotor';
    if (['bomber','command','transport'].includes(def.kind)) return 'carpet';
    if (D.isStealth(def.hull) || def.pattern==='veil') return 'phantom';
    return 'break';
  };
  const fullFire={
    trident:'Three-body lock',vortex:'Vector reversal',
    fence:'Radar barrier', handoff:'Intercept handoff', convoy:'Convoy screen',
    orbiter:'Solar eclipse',
    recon:'Mach three exposure', blackout:'Eclipse cascade',
    swarm:'Drone relay', eagle:'Eagle storm', prism:'Prism lattice', ramSalvo:'Fleet defense', rails:'Triple catapult', trench:'Deep-water rupture',
    flight:'All decks launch', broadside:'Rolling broadside', howitzer:'Siege cannon',flak:'Skyburst',
    battery:'Saturation volley',rotor:'Cyclone strike',carpet:'Fire corridor',phantom:'Phantom cross',break:'Sonic break'
  };
  // The keys here are also the live shuffle bag and developer's playlist.
  D.FLIGHT_PLANS={
    iss:{curtain:'Twin light curtains',relay:'Relay cascade',deployment:'Satellite deployment',
      parallax:'Parallax sweep',equinox:'Equinox crossing'},
    usa_x37b:{iris:'Rotating aperture',shear:'Crossed vectors',scan:'Ground track',
      seed:'CubeSat train',gate:'Narrow pass',pulse:'Pulse echo'},
    usa_blackbird:{snapshots:'Double exposure',parallax:'Parallax',sideLook:'Side-looking radar',
      lineScan:'Strip mapping',sunRun:'Mach dash',doublePrint:'Ghost image'},
    usa_nighthawk:{paveway:'Paveway',scissorsDrop:'Crossing shadows',skipBomb:'Stepping stones',
      blindSpot:'Blind spot',canyon:'Canyon lights',falseDawn:'False dawn'},
    usa_apache:{runningFire:'Running fire',maskFire:'Defilade pop-up'},
    usa_abrams:{bracket:'Range bracket',sabot:'Sabot lane'},
    usa_sub:{wire:'Wire turn',coldLaunch:'Cold launch'},
    usa_ford:{cyclic:'Cyclic operations',pointDefense:'Point defense'},
    usa_raptor_mid:{crank:'Crank and drag',tailChase:'High-alpha break'},
    usa_raider:{offset:'Offset release',glider:'Glide corridor'},
    usa_fury:{bait:'Decoy switch',wolfpack:'Wolf pack'},
    usa_f47:{picket:'Forward picket',wingNet:'Loyal wingmen'},
    usa_af1:{countermeasures:'Relief patrol',motorcade:'Airborne motorcade'}
  };
  // Public roles and representative stores. Do not infer classified fits.
  D.EQUIPMENT={
    iss:'International Space Station · Fictional defense array',link_su57:'Internal interceptors · 30 mm',
    usa_apache:'M230 · Hydra 70 · Hellfire',usa_abrams:'120 mm M256 · Roof MGs',
    kor_k3:'Concept · Deployable railguns',
    link_maya:'127 mm gun · Mk 41 VLS',usa_sub:'Mk 48 · Tomahawk',
    link_j20:'Internal missiles · Scan twice to break the decoys',usa_ford:'RAM · ESSM · CIWS · Air wing',
    link_foxhound:'Long-range intercept · 23 mm',usa_raptor_mid:'Internal missiles · M61A2',
    link_hornet:'Air-to-air missiles · M61',usa_blackbird:'Recon · F-16 cover',
    usa_nighthawk:'Two internal guided bombs',usa_raider:'Stealth strike · Simulated bays',
    usa_fury:'Concept · Drone formation',usa_x37b:'Fictional armed test vehicle',
    link_rafale:'Air-to-air missiles · 30 mm',trident:'Triad · Fictional fusion',
    usa_f47:'Concept · Drone control',usa_af1:'VC-25A · F-16 / F-22 cover'
  };
  const calls={
    iss:{rage:'Orbital lockdown'},
    link_su57:{cobra:'Cobra reversal',crank:'Offset intercept',splitS:'Split-S pursuit'},
    usa_sub:{launch:'Nuclear launch'},
    kor_k3:{railShot:'Railgun',bracketFire:'Walking salvo',crossLock:'Cross lock',
      splitDart:'Airburst dart',doubleTap:'Double tap',outrider:'Flank barrage',thunderclap:'Thunderclap',
      crossfire:'Crossfire',shatter:'Shatter volley',siege:'Siege press',rage:'Capacitor overload'},
    usa_af1:{rage:'Escort surge'},usa_raider:{pincer:'Cross drop',curtain:'Rolling release'},
    link_j20:{veil:'Ghost flight',hounds:'Trail hunt',bank:'Scissor dive',rage:'Dragon storm'},
    link_maya:{aegis:'Area defense',vls:'Vertical launch',salvo:'Gun and missile salvo'},
    link_foxhound:{hunt:'Long intercept',rake:'Gun pass',relay:'Staggered pursuit'},
    link_rafale:{bank:'Banked launch',rake:'Cannon pass',hounds:'Crossing volley'},
    link_hornet:{scissors:'Scissor turn',hunt:'Intercept',helix:'Ripple launch'}
  };
  function attackName(def,key) {
    if(calls[def.id]?.[key])return calls[def.id][key];
    if (def.fusion && key!=='rage') return {
      pincers:'Wing clamp',refract:'Optical split',vector:'Vector chase',
      ladder:'Staggered gates',eddy:'Double vortex',salute:'Relay burst'}[key];
    const description=D.FLIGHT_PLANS[def.id]?.[key];
    if (description) return description;
    if (key==='rage' && def.id==='usa_raptor_mid') return 'Rear ambush';
    if (key==='rage') return fullFire[D.rageProfile(def)];
    if (def.id==='usa_fury' && key!=='orbit') return {escort:'Paired intercept',helix:'Double helix',scissors:'Scissor pass'}[key];
    if(def.pattern==='emals') return {relay:'Launch sequence',scissors:'Crossing flights',scramble:'Flight scramble',lattice:'Parallel launch',stagger:'Alternating launches',gunline:'Sponson fire'}[key];
    if (key==='breach') return D.DIVES[def.hull].name;
    if(def.world && key==='scissors') return 'Scissor turn';
    return moveNames[key] || D.PATTERNS[key];
  }
  D.attackName=attackName;
  const oldArt={kor_aegis:'kor_aegis',jpn_izumo:'jpn_izumo',jpn_asev:'jpn_asev',chn_sichuan:'chn_sichuan',
    chn_fujian:'chn_fujian',rus_nakhimov:'rus_nakhimov',eur_pang:'fra_pang',isr_saar:'isr_saar'};
  // Ground support is drawn from the local artillery or launcher class.
  // Names identify the source. Trajectory, volley and aim are arcade rules.
  const artillery={
    KOR:['Hyunmoo','a8'],JPN:['Type 99','d1'],CHN:['DF-17','cnBattery'],RUS:['BM-30 Smerch','d14'],
    EUR:['PzH 2000','d2'],ISR:['Iron Dome','d13'],IND:['Pinaka','a8'],GBR:['AS90','d1'],
    TUR:['T-155 Fırtına','d0'],AUS:['M777','d2'],SWE:['Archer','v4_10'],BRA:['ASTROS','a8'],
    FRA:['CAESAR','d1'],DEU:['MARS II','d14'],ITA:['PzH 2000','d2'],ESP:['M109A5E','d1'],
    NLD:['PzH 2000NL','d2'],NOR:['K9 Vidar','d0'],FIN:['K9 Moukari','d0'],POL:['AHS Krab','d2'],
    UKR:['Bohdana','v4_5'],CZE:['RM-70','a8'],SRB:['M-77 Oganj','a8'],CHE:['M109 KAWEST','d1'],
    AUT:['M109A5Ö','d1'],ROU:['LAROM','d14'],SVK:['Zuzana 2','d2'],BEL:['M109','d1'],
    DNK:['PULS','d14'],GRC:['M270','d14'],PAK:['KRL-122','a8'],TWN:['Thunderbolt-2000','a8'],
    IRN:['Fajr-5','a8'],SGP:['Primus','d1'],IDN:['ASTROS','a8'],ARE:['G6','d2'],
    PRK:['Koksan','v4_3'],ZAF:['G6 Rhino','v4_9'],EGY:['Sakr','a8'],CAN:['M109','d1'],
    ARG:['VCA Palmaria','d1'],CHL:['M109','d1']
  };
  // At these test sites the route actually crosses a shoreline between duels.
  // Use the matching escort set on each side of the transition.
  const crossings={ISR:[3],POL:[3],UKR:[1,3]};
  let serial=0;
  function register(code,country,region,stars,units,...sectors) {
    const art=code.toLowerCase(), us=code==='USA';
    const map={code,country,region,stars,art,units,zone:sectors[0][0],name:code+' '+country,
      speed:us?104:88+stars*5,bosses:[],sectors:[]};
    if (!us) [map.gunName,map.gunHull]=artillery[code];
    D.FLEETS.push(map);
    sectors.forEach(([name,escorts,mid,main],i)=>{
      function build([label,hull,pattern,ref,hp],isMid) {
        const id=ref || oldArt[hull] || art+'_'+['army','navy','air','final'][i]+(isMid?'_mid':'');
        const kind=fleet[hull], medium=D.medium(kind);
        const baseHP=hp || (isMid?[5800,7100,8150,9950]:[8000,11100,13800,18500])[i];
        const special=us && !['usa_raptor','p0'].includes(hull);
        const def=D.BOSSES[id]={id,name:label,hull,pattern,kind,medium,index:serial++,branch:i,mid:isMid,
          hp:baseHP*D.BOSS_SCALE,arms:arms[pattern],country:code,world:!special && pattern!=='emals'};
        if (!kind || !def.arms) throw Error('Invalid weapon data for '+id);
        return id;
      }
      const midboss=build(mid,true), boss=build(main,false);
      map.bosses.push(boss);
      const intro=us?[3.2,4,5.5,0][i]:[3.15,3.7,3.28,4.15][i];
      const midIntro=us?[3.2,4.6,2.9,3.2][i]:[2.6,3.05,2.68,3][i];
      D.BOSSES[midboss].intro=midIntro;
      D.BOSSES[boss].intro=intro;
      const crossing=crossings[code]?.includes(i);
      const cover=escorts.split(' ');
      const group=duel=>cover.filter(key=>!crossing || D.medium(fleet[key])==='air' ||
        D.medium(fleet[key])===D.BOSSES[duel].medium);
      map.sectors.push({title:titles[i],name,midboss,boss,escorts:cover,
        before:group(midboss),after:group(boss),crossing:!!crossing,
        art:us?['usa','usa_harbor','usa_air','usa_sky'][i]:art+'_'+i,
        intro,midIntro,duration:[44,44,40,38][i],
        midAt:[22,21,20,18.5][i]});
    });
  }

  register('KOR','South Korea','Asia',4,'K21 · K30 Biho · Chamsuri · FA-50',
    ['Taebaek Pass','a5 d12 r1',['K239 Chunmoo','a8','salvo'],['K9 Thunder','d0','hammer']],
    ['Yellow Sea','f0 f2 r2',['PKG Yoon Youngha','v8_15','rake'],['ROKS Jeongjo the Great','v12_9','aegis','kor_aegis',13800]],
    ['Southern Islands','j14 j0 j11',['FA-50 Fighting Eagle','j14','hunt'],['KF-21 Boramae','j11','helix']],
    ['Geoje Trials','f11 r12 j11',['KSS-III Batch II','n0','surf'],['KDDX Destroyer','n4','barrage']]);
  register('USA','United States','Americas',5,'Bradley · Stryker · F-35C · F/A-18E · F-16C · F-117 Nighthawk · XQ-58A',
    ['Kyushu Range','a5 a7 w8',['AH-64D Apache Longbow','usa_apache','longbow','usa_apache'],['M1A2 Abrams SEPv3','usa_abrams','cannon','usa_abrams',11000]],
    ['Sasebo Roads','f6 j1 j3',['Virginia-class Submarine','usa_sub','virginia','usa_sub',8000],['USS Gerald R. Ford','usa_ford','carrier','usa_ford',14500]],
    ['Kuril Approach','j0 r14 w0',['F-22A Raptor','usa_raptor','hunt','usa_raptor_mid',12500],['B-21 Raider','usa_raider','pincer','usa_raider',17000]],
    ['Stratosphere','w0 r14 p0',['YFQ-44A Fury','p0','escort','usa_fury',9400],['F-47','usa_f47','sentinel','usa_f47',20500]]);
  register('JPN','Japan','Asia',4,'Type 16 · Mogami · F-2A · P-3C',
    ['Yoshino Gorge','a7 a5 r3',['Type 16 MCV','v2_5','rake'],['Type 10','a3','barrage']],
    ['Tokyo Bay','f4 f0 r2',['JS Maya','v11_14','aegis'],['JS Izumo','v6_7','escort','jpn_izumo']],
    ['Fuji Approach','w6 j12 r6',['F-2A','w6','hounds'],['F-15J Eagle','j12','hunt']],
    ['Pacific Test Range','f11 f4 j3',['Aegis System Equipped Vessel','v12_8','salvo','jpn_asev',13800],['GCAP Fighter','p1','veil']]);
  register('CHN','China','Asia',5,'ZBL-08 · Type 055 · J-10C · J-15',
    ['Loess Plateau','cnArmor cnBattery cnRotor cnLight',['Z-10','v13_0','hounds'],['HQ-9 Battery','v5_8','aegis']],
    ['South China Sea','cn022 cn055 cnDeck',['Type 076 Sichuan','v6_0','escort','chn_sichuan'],['Type 003 Fujian','chn_fujian','emals',null,15700]],
    ['Shanghai Skyline','cnLight cnTwin cnDeck',['H-6K','v14_12','carpet'],['J-20 Mighty Dragon','w1','veil','chn_j20']],
    ['Crimson Ceiling','cnTwin w15 p2',['Shenyang J-XDS','p2','hunt'],['Chengdu J-36','p3','helix']]);
  register('RUS','Russia','Europe',4,'BTR-82 · Su-30 · MiG-29 · Mi-24',
    ['Siberian Line','a1 a5 r0',['Mi-28 Havoc','r0','hounds'],['Armored Train','d15','siege']],
    ['Kara Sea','f8 f2 r2',['Kilo-class Submarine','v6_14','surf'],['Admiral Nakhimov','v12_15','barrage','rus_nakhimov']],
    ['Polar Lights','j9 j2 r5',['MiG-31 Foxhound','v15_10','hunt'],['Tu-160','r4','carpet']],
    ['Northern Trials','j8 w15 j2',['Su-75 Checkmate','p4','rake'],['Tupolev PAK DA','p5','veil']]);
  register('EUR','European Union','Europe',4.5,'Boxer · FREMM · Typhoon · Rafale',
    ['Alpine Pass','a7 d5 r1',['Puma IFV','v2_0','rake'],['IRIS-T SLM','v5_9','aegis']],
    ['Strait of Sicily','f2 f4 r2',['FREMM Frigate','v9_12','surf'],['Horizon Destroyer','v12_13','hounds']],
    ['Alpine Divide','j6 j4 r13',['nEUROn','v14_4','veil'],['Eurofighter Typhoon','j6','hunt']],
    ['Offshore Trials','r13 f11 j4',['Eurodrone','v14_8','relay'],['European Patrol Corvette','v11_1','squall']]);
  register('ISR','Israel','Asia',3.5,'Namer · Harop · Sa’ar 5 · F-16I',
    ['Negev Corridor','a5 d7 r14',['Merkava Mk 4','d7','hammer'],['Iron Dome','d13','aegis']],
    ['Haifa Channel','f0 f2 r2',['Sa’ar 5','v9_0','salvo'],['Sa’ar 6 Corvette','v12_7','rake','isr_saar']],
    ['Dead Sea Rift','r12 j0 j3',['Heron TP','r12','escort'],['F-35I Adir','j3','veil']],
    ['Desert Proving Ground','r14 d13 f2',['Reshef Corvette','v9_13','hounds'],['Arrow 4 Battery','v5_12','helix']]);
  register('IND','India','Asia',4.5,'BMP-2 · Dhruv · MiG-29K · Jaguar',
    ['Himalayan Line','a5 a8 r1',['LCH Prachand','v13_1','hunt'],['Pinaka','v4_12','siege']],
    ['Mumbai Harbor','f1 f4 j9',['INS Kolkata','v11_15','hounds'],['INS Vikrant','v6_2','escort']],
    ['Deccan Plateau','j9 j5 j2',['Su-30MKI','j2','rake'],['HAL Tejas','v16_2','helix']],
    ['High Range','r14 p6 j5',['Ghatak UCAV','p6','veil'],['AMCA','p7','barrage']]);
  register('GBR','United Kingdom','Europe',4,'Warrior · Wildcat · Hawk · Typhoon',
    ['Salisbury Plain','a5 d6 r1',['AS90','v3_13','hammer'],['Challenger 2','d6','siege']],
    ['Portsmouth','f0 f4 r2',['HMS Daring','v12_0','aegis'],['HMS Queen Elizabeth','f14','escort']],
    ['Thames Crossing','w12 j6 j3',['Hawk T2','v17_4','relay'],['Typhoon FGR4','v16_4','hounds']],
    ['Clyde Deep','r2 f8 j3',['Type 26 Glasgow','n7','surf'],['Dreadnought','n2','squall']]);
  register('TUR','Türkiye','Asia',3.5,'Cobra · Anka · ULAQ · F-16',
    ['Cappadocia','a7 d1 r12',['T129 ATAK','v13_2','hounds'],['Altay','a2','hammer']],
    ['Bosphorus','f11 f2 r12',['TCG Istanbul','v9_14','rake'],['TCG Anadolu','v6_3','escort']],
    ['Black Sea Cloudbank','r12 j0 w5',['Bayraktar Akinci','v14_9','carpet'],['F-16 Block 50','j0','hunt']],
    ['Anatolian Flight Lab','r12 p8 j0',['Kizilelma Supersonic','p8','helix'],['KAAN','p9','veil']]);
  register('AUS','Australia','Oceania',3.5,'ASLAV · Tiger · F/A-18F · EA-18G',
    ['Red Center','a7 a2 r1',['Boxer CRV','v2_6','relay'],['NASAMS','v5_10','aegis']],
    ['Sydney Heads','f0 f4 r2',['Collins Submarine','v6_15','surf'],['HMAS Hobart','v12_1','salvo']],
    ['Coral Sea','j1 j3 r9',['EA-18G Growler','j1','rake'],['E-7A Wedgetail','v13_13','escort']],
    ['Western Shelf','w15 f8 j3',['MQ-28 Block 3','p10','hunt'],['SSN-AUKUS','v7_10','squall']]);
  register('SWE','Sweden','Europe',3,'CV90 · CB90 · Visby · Gripen C',
    ['Småland Track','d8 a5 r3',['Strv 122','d5','hammer'],['Archer','v4_10','siege']],
    ['Baltic Skerries','f0 f1 r2',['CB90','v8_1','rake'],['HSwMS Visby','v11_2','hounds']],
    ['Stockholm Night','j7 r9 r11',['S 100B Argus','v13_14','escort'],['JAS 39 Gripen E','j7','hunt']],
    ['Ice Basin','f8 r2 f1',['A26 Blekinge','v7_13','surf'],['Luleå Frigate','v11_6','barrage']]);
  register('BRA','Brazil','Americas',2.5,'Guarani · Riachuelo · A-29 · F-5EM',
    ['Amazon Highway','a7 a8 r3',['EE-9 Cascavel','v2_7','rake'],['ASTROS II','v4_13','salvo']],
    ['Guanabara Bay','f0 f2 r2',['Niterói Frigate','v9_15','surf'],['NAM Atlântico','v6_4','escort']],
    ['Sugarloaf','r10 w7 w14',['A-29 Super Tucano','r10','hunt'],['KC-390 Millennium','w14','carpet']],
    ['Atlantic Basin','f11 f8 j7',['Tamandaré Batch II','v11_7','aegis'],['Álvaro Alberto','v7_11','squall']]);
  register('FRA','France','Europe',4.5,'VBL · VBCI · Mirage 2000 · Rafale M',
    ['Rhône Vineyards','a7 d1 r1',['Tiger HAD','v13_3','hounds'],['Leclerc','a0','hammer']],
    ['Toulon Roads','f4 f2 j4',['FS Aquitaine','v10_0','relay'],['Charles de Gaulle','f12','escort']],
    ['Paris After Dark','j5 j4 r9',['Mirage 2000D','j5','carpet'],['Rafale B','j4','hunt']],
    ['Atlantic Proving Sea','p6 j4 f4',['Rafale F5','p12','helix'],['PA-NG','v6_1','escort','fra_pang']]);
  register('DEU','Germany','Europe',4.5,'Wiesel · Boxer · Sea Lynx · Tornado',
    ['Black Forest','a5 a7 r1',['Gepard','a6','barrage'],['Leopard 2A7','v1_10','hammer']],
    ['Kiel Canal','f0 f2 r2',['Type 212A','v7_0','surf'],['Sachsen Frigate','v12_2','aegis']],
    ['Rhine Valley','w4 j6 r7',['Tornado IDS','v17_14','carpet'],['Typhoon Tranche 3','v16_5','hunt']],
    ['Baltic Yards','f8 f11 j6',['Type 212CD','v7_5','squall'],['F127 Frigate','v12_10','hounds']]);
  register('ITA','Italy','Europe',4,'Dardo · Centauro · M-345 · AMX',
    ['Tuscan Hills','a7 a5 r1',['A129 Mangusta','v13_4','hounds'],['C1 Ariete','v1_0','hammer']],
    ['Venetian Lagoon','f2 f4 r2',['Carlo Bergamini','v10_1','surf'],['ITS Cavour','v6_5','escort']],
    ['Vesuvius','w10 w4 p15',['M-346 Master','p15','rake'],['F-2000A','v16_6','hunt']],
    ['Tyrrhenian Range','j6 f6 p6',['DDX Destroyer','v12_14','salvo'],['GCAP Interceptor','v16_10','veil']]);
  register('ESP','Spain','Europe',3.5,'VAMTAC · Pizarro · C-295 · EF-18',
    ['La Mancha','a7 a5 r1',['Pizarro','v2_1','relay'],['Leopardo 2E','v1_11','siege']],
    ['Gibraltar Strait','f0 f4 r2',['Álvaro de Bazán','v12_3','aegis'],['Juan Carlos I','v6_6','escort']],
    ['Castile Heights','w9 j1 j6',['C-295','w9','carpet'],['EF-18M','v15_5','hounds']],
    ['Atlantic Wind Farm','f8 f0 j6',['S-83 Submarine','v7_14','surf'],['F110 Frigate','n10','barrage']]);
  register('NLD','Netherlands','Europe',3,'Fennek · Boxer · NH90 · F-35A',
    ['Polder Road','a7 d9 r1',['CV9035NL','v3_1','rake'],['PzH 2000NL','v3_14','siege']],
    ['Rotterdam','f0 f11 r2',['Holland OPV','v9_1','relay'],['De Zeven Provinciën','v12_4','aegis']],
    ['Delta Skies','j0 j3 r11',['AH-64E','v13_5','hounds'],['F-35A','v15_13','hunt']],
    ['Maas Test Lock','f11 r2 j3',['ASW Frigate NL','v11_11','escort'],['Orka Submarine','v7_6','squall']]);
  register('NOR','Norway','Europe',3,'CV90 · Skjold · Bell 412 · P-8A',
    ['Fjord Road','d8 a7 r3',['K9 Vidar','v3_15','siege'],['NASAMS III','v5_11','aegis']],
    ['Bergen Fjord','f1 f0 r2',['Skjold Patrol Ship','v11_3','rake'],['Fridtjof Nansen','v10_2','hounds']],
    ['Lofoten Lights','j0 j3 r6',['P-8A Poseidon','r6','carpet'],['F-35A Lightning','v15_14','veil']],
    ['Arctic Pens','f8 f1 j3',['Type 212CD Norway','v7_7','surf'],['Type 26 Norway','v11_13','barrage']]);
  register('FIN','Finland','Europe',3,'Sisu · Patria · Jehu · Hawk',
    ['Lapland Road','d9 d8 r3',['Patria AMOS','v3_4','siege'],['NEMO Mortar','v2_8','hammer']],
    ['Turku Archipelago','f0 f1 r2',['Jehu Landing Craft','v8_2','relay'],['Hamina Missile Boat','v9_2','salvo']],
    ['Lake District','w12 j1 r11',['Hawk Mk 51','v17_5','hunt'],['F/A-18C Hornet','v15_6','rake']],
    ['Frozen Sound','f0 f11 j1',['HX F-35A','p13','veil'],['Pohjanmaa Corvette','v11_8','squall']]);
  register('POL','Poland','Europe',3.5,'Rosomak · FlyEye · F-16C · FA-50',
    ['Masurian Marsh','d9 a5 r15',['M120 Rak','v3_5','siege'],['AHS Krab','v4_0','hammer']],
    ['Gdansk Yard','f0 f2 r2',['Orkan Missile Ship','v9_3','salvo'],['ORP Slazak','v10_3','aegis']],
    ['Warsaw Overflight','r14 j14 j0',['Warmate Flight','v14_10','escort'],['F-16C Jastrzab','v14_13','hunt']],
    ['Baltic Slipway','f0 r15 d9',['Borsuk IFV','d10','rake'],['Miecznik Frigate','n11','barrage']]);
  register('UKR','Ukraine','Europe',3.5,'Kozak · BTR-4 · TB2 · Su-27',
    ['Golden Steppe','a7 a5 r15',['2S22 Bohdana','v4_5','siege'],['BM Oplot','a1','hammer']],
    ['Black Sea Port','f11 a7 r12',['Magura V5','v8_14','squall'],['Neptune Battery','v5_4','hounds']],
    ['Dnipro Lights','r12 j9 j2',['Bayraktar TB2','v14_5','escort'],['Su-27 Flanker','v15_11','rake']],
    ['Estuary Trials','r15 f11 a7',['Ada Corvette F212','v10_4','surf'],['Sapsan Launcher','v5_5','salvo']]);
  // Landlocked routes use local river and lake security forces or engineering exercises.
  register('CZE','Czechia','Europe',3,'Tatra · Pandur · L-39 · L-159',
    ['Bohemian Hills','a7 d9 r3',['RM-70','v4_14','salvo'],['DANA vz. 77','v4_6','siege']],
    ['Vltava Crossing','f0 f15 r3',['River Patrol','v8_3','relay'],['Pontoon Convoy','v6_8','squall']],
    ['Prague Mist','r11 w12 j7',['L-159 ALCA','v17_6','rake'],['JAS 39C Gripen','v16_8','hunt']],
    ['Bohemian Hangars','r15 d8 j7',['CV90 Mk IV CZ','v3_2','barrage'],['Czech F-35A','v16_12','veil']]);
  register('SRB','Serbia','Europe',2.5,'Milos · Lazar · Gazelle · G-4',
    ['Balkan Rail Line','a7 d9 r3',['M-77 Oganj','v4_15','salvo'],['Nora B-52','v4_7','siege']],
    ['Danube Fortress','f0 f3 r3',['Neštin River Patrol','v8_4','relay'],['Kozara','v6_11','squall']],
    ['Sava Heights','r3 w12 j9',['G-4 Super Galeb','v17_7','rake'],['J-22 Orao','v17_3','hunt']],
    ['Canyon Test Road','d9 r15 j9',['Sumadija MLRS','v5_6','salvo'],['Rafale Serbia','v15_15','helix']]);
  register('CHE','Switzerland','Europe',2.5,'Eagle · Piranha · PC-7 · PC-21',
    ['Alpine Tunnel','a7 d9 r3',['Piranha V','v3_6','rake'],['Panzer 87','v1_12','hammer']],
    ['Lake Lucerne','f0 r3 r11',['Lake Patrol','v8_5','relay'],['Patrol Boat 16','v8_9','barrage']],
    ['Matterhorn','r11 w7 j1',['PC-21','r11','hunt'],['F/A-18C','v15_7','hounds']],
    ['Glacier Station','a7 r11 j1',['Piranha IV AGM','v4_11','siege'],['Air2030 F-35A','v16_13','veil']]);
  register('AUT','Austria','Europe',2.5,'Husar · Pandur · PC-7 · S-70',
    ['Styrian Forest','a7 d9 r3',['SK-105 Kürassier','v1_7','hammer'],['Ulan IFV','v2_2','rake']],
    ['Wachau Valley','f0 f15 r3',['Engineer Boat','v8_6','relay'],['Danube Ferry Group','v6_9','barrage']],
    ['Vienna Dawn','r11 r3 j6',['S-70 Black Hawk','v13_11','hounds'],['Typhoon T1','v16_7','hunt']],
    ['Alpine Airstrip','d9 r11 j6',['Pandur Skyranger','v5_14','aegis'],['M-346 F Block 20','v17_1','helix']]);
  register('ROU','Romania','Europe',2.5,'TAB-77 · Piranha · IAR-330 · IAR-99',
    ['Carpathian Tracks','a7 a1 r3',['TR-85M1','v1_2','hammer'],['LAROM','v5_0','salvo']],
    ['Black Sea Delta','f0 f3 r2',['Mihail Kogalniceanu','v9_8','siege'],['Marasesti Frigate','v10_5','surf']],
    ['Transylvanian Ridge','w12 r3 j0',['IAR-99 Soim','v17_8','rake'],['F-16AM','v14_14','hunt']],
    ['Mountain Watch','a7 w12 j0',['K9 Romania','v4_1','siege'],['F-35A Romania','v16_14','veil']]);
  register('SVK','Slovakia','Europe',2.5,'Aligator · BVP · Mi-17 · L-39',
    ['Tatra Forest','a7 a5 r3',['RM-70 Modular','v5_1','salvo'],['Zuzana 2','v4_8','siege']],
    ['Danube Locks','f0 f15 r3',['River Engineers','v8_7','relay'],['Amphibious Column','v6_10','rake']],
    ['High Tatras','w12 j9 j0',['L-39 Albatros','v17_9','hunt'],['F-16 Block 70','v14_15','hounds']],
    ['Armor Test Center','a5 a7 r15',['Patria AMV XP','v3_7','barrage'],['CV9035 Mk IV','v3_3','hammer']]);
  register('BEL','Belgium','Europe',2.5,'Dingo · Piranha · NH90 · F-16AM',
    ['Ardennes Road','a7 d9 r3',['Piranha IIIC','v3_8','relay'],['Cockerill 90','v2_9','hammer']],
    ['Zeebrugge','f11 f0 r2',['Castor Patrol','v8_8','rake'],['Leopold I','v10_6','surf']],
    ['Brussels Dusk','r2 j0 w12',['NH90 NFH','v13_8','hounds'],['F-16AM Falcon','v15_0','hunt']],
    ['North Sea Docks','f11 f10 r2',['City Minehunter','v9_9','squall'],['ASW Frigate BE','v11_12','escort']]);
  register('DNK','Denmark','Europe',3,'Piranha V · Fennek · Diana · MH-60R',
    ['Jutland Road','d9 a7 r3',['Piranha V DK','v3_9','rake'],['Leopard 2A7DK','v1_13','hammer']],
    ['Danish Straits','f0 f4 r2',['HDMS Absalon','v6_12','escort'],['Iver Huitfeldt','v12_11','aegis']],
    ['Great Belt','r2 j0 j3',['MH-60R Seahawk','v13_9','hounds'],['F-16 MLU','v15_1','hunt']],
    ['Dune Air Station','d9 r15 j3',['Skyranger 30 DK','v5_15','barrage'],['F-35A Expansion','v16_15','veil']]);
  register('GRC','Greece','Europe',2.5,'Leonidas · Kentaurus · Mirage 2000 · F-4E',
    ['Olympus Pass','a5 a7 r1',['Leonidas 2','v2_3','relay'],['Leopard 2HEL','v1_14','hammer']],
    ['Aegean Passage','f0 f1 r2',['Roussen Missile Boat','v8_10','salvo'],['Hydra Frigate','v10_7','surf']],
    ['Caldera Skies','w5 j5 j4',['Mirage 2000-5','v16_3','rake'],['Rafale EG','v16_0','hunt']],
    ['Moonlit Sea','f0 r2 j4',['FDI HN Formion','v11_9','aegis'],['F-35A Greece','v17_0','helix']]);
  register('PAK','Pakistan','Asia',3.5,'Mushshak · Talha · Burraq · Mirage III',
    ['Indus Gate','a7 a5 r12',['Al-Zarrar','v1_3','hammer'],['Al-Khalid','v1_6','barrage']],
    ['Karachi Harbor','f0 f1 r2',['Azmat Missile Boat','v8_11','salvo'],['Tughril Frigate','v10_8','aegis']],
    ['Karakoram','r11 j5 w3',['Shahpar II','v14_6','carpet'],['JF-17 Block III','w3','hunt']],
    ['Arabian Sea Trials','f1 f8 w3',['Hangor Program','v7_15','surf'],['Jinnah Frigate','v11_5','hounds']]);
  register('TWN','Taiwan','Asia',3.5,'Clouded Leopard · T-5 · F-16V · Tuo Chiang',
    ['Jade Highway','a7 a8 r1',['Thunderbolt 2000','v5_2','salvo'],['Hsiung Feng Battery','v5_7','siege']],
    ['Island Strait','f1 f5 r2',['Tuo Chiang','v11_4','rake'],['Keelung Destroyer','v12_5','aegis']],
    ['Taipei Basin','w12 j0 w7',['T-5 Brave Eagle','v17_10','hunt'],['F-CK-1 Ching-kuo','v17_13','helix']],
    ['Deep Trials','f11 f5 j0',['Light Frigate AAW','v11_10','barrage'],['Hai Kun Program','v7_8','squall']]);
  register('IRN','Iran','Asia',3.5,'Karrar · Mohajer-6 · Zolfaghar · F-4',
    ['Zagros Road','a1 a8 r14',['Karrar Tank','v1_4','hammer'],['Bavar-373','v5_13','aegis']],
    ['Hormuz','f0 f1 r12',['Fateh Submarine','v7_1','surf'],['Moudge Frigate','v10_9','salvo']],
    ['Plateau Storm','r12 w5 w7',['Mohajer-6','v14_7','carpet'],['F-14A Tomcat','v17_15','hunt']],
    ['Gulf Test Basin','r14 f1 r12',['JAS-313 Drone','p11','veil'],['Besat Submarine','v7_4','squall']]);
  register('SGP','Singapore','Asia',3,'Bronco · Terrex · F-15SG · Super Puma',
    ['Forest Link','a5 d9 r3',['Primus','v4_2','siege'],['Hunter AFV','v2_14','rake']],
    ['Marina Passage','f11 f2 r2',['Independence LMV','v9_4','surf'],['Formidable Frigate','v10_10','aegis']],
    ['Lion City','j0 j12 r9',['G550 AEW','v13_15','escort'],['F-15SG','v15_9','hunt']],
    ['Southern Test Harbor','f11 r15 j0',['F-35B STOVL','p14','veil'],['MRCV','n13','escort']]);
  register('IDN','Indonesia','Asia',3,'Komodo · Anoa · CN-235 · KCR-60',
    ['Volcanic Road','a7 d9 r3',['Anoa','v3_10','relay'],['Harimau','v1_8','hammer']],
    ['Java Passage','f0 f1 r2',['KCR-60','v8_12','salvo'],['Martadinata','v10_11','surf']],
    ['Ring of Fire','w9 j0 j2',['CN-235 Patrol','v14_0','carpet'],['Su-30MK2','v15_12','hounds']],
    ['Archipelago Lab','f8 f1 j0',['Scorpène Evolved','v8_0','squall'],['KAAN Indonesia','v17_2','hunt']]);
  register('ARE','United Arab Emirates','Asia',3,'Nimr · Jais · Garmousha · Mirage 2000',
    ['Dune Highway','a7 a2 r15',['Jais','v2_10','rake'],['Rabdan','v2_15','barrage']],
    ['Palm Islands','f11 f0 r2',['Falaj 2','v9_5','salvo'],['Baynunah Corvette','v10_12','surf']],
    ['Gulf Towers','r15 j5 j0',['Garmousha','v14_11','escort'],['F-16E Desert Falcon','v15_2','hunt']],
    ['Solar Flight Lab','w15 j0 j5',['Calidus B-250','v14_1','carpet'],['Rafale F4 UAE','v16_11','helix']]);
  register('PRK','North Korea','Asia',3,'Chonma · M1978 · MiG-21 · MiG-29',
    ['Snow Ridge','a1 a8 r0',['Koksan','v4_3','siege'],['Chonma Tank','v1_5','hammer']],
    ['Eastern Roadstead','f0 f1 j9',['Yono Submarine','v7_2','surf'],['Sinpo Submarine','v7_3','squall']],
    ['Winter Sky','j13 j9 r0',['MiG-21','j13','rake'],['MiG-29','j9','hunt']],
    ['East Coast Yard','f1 f8 j9',['Choe Hyon No. 3','v12_12','salvo'],['New SSBN Project','v7_12','squall']]);
  register('ZAF','South Africa','Africa',3.5,'Ratel · Rooikat · Oryx · Hawk',
    ['Highveld','a7 d11 r3',['Rooikat','v2_11','rake'],['G6 Rhino','v4_9','siege']],
    ['Cape Approach','f0 f2 r2',['Warrior Patrol Ship','v9_6','surf'],['Valour Frigate','v10_13','hounds']],
    ['Cape Heights','w12 r3 j7',['Oryx','v13_12','escort'],['Gripen C','v16_9','hunt']],
    ['Bushveld Test Track','a7 d11 r3',['Badger IFV','v3_0','barrage'],['Rooivalk Upgrade','v13_6','hounds']]);
  register('EGY','Egypt','Africa',3,'Fahd · Sakr · K-8E · F-16C',
    ['Western Desert','a7 a2 r1',['Fahd APC','v2_12','relay'],['Sakr Battery','v5_3','salvo']],
    ['Suez Canal','f1 f2 r2',['Ambassador Mk III','v8_13','rake'],['El Fateh Corvette','v10_14','aegis']],
    ['Nile Delta','w12 j0 j4',['K-8E','v17_11','hunt'],['Rafale EM','v16_1','helix']],
    ['Desert Trials','a7 r1 j0',['K9A1 EGY','v4_4','hammer'],['AH-64E Egypt','v13_7','hounds']]);
  register('CAN','Canada','Americas',3.5,'LAV III · CH-148 · CP-140 · CF-18',
    ['Maple Line','d9 a7 r3',['Coyote','v2_13','rake'],['LAV 6.0','v3_11','barrage']],
    ['Arctic Passage','f0 f4 r2',['Harry DeWolf','v9_10','surf'],['Halifax Frigate','v10_15','aegis']],
    ['Rocky Divide','r6 j1 r2',['CH-148 Cyclone','v13_10','hounds'],['CF-18 Hornet','v15_8','hunt']],
    ['Atlantic Sea Trials','f8 r6 j1',['Patrol Submarine Project','v7_9','squall'],['River Destroyer','n15','escort']]);
  register('ARG','Argentina','Americas',2.5,'TAM · Pucará · Pampa · A-4AR',
    ['Pampas','a5 a4 r3',['VCTP','v2_4','rake'],['TAM','v1_9','hammer']],
    ['River Plate','f0 f4 r2',['Espora Corvette','v9_7','surf'],['Almirante Brown','v12_6','salvo']],
    ['Patagonian Skies','r10 w11 w12',['IA-58 Pucará','v14_2','carpet'],['IA-63 Pampa III','v17_12','relay']],
    ['Southern Flight Lab','a4 r10 w11',['TAM 2C Upgrade','v1_1','siege'],['F-16AM Follow-on','v15_3','hunt']]);
  register('CHL','Chile','Americas',2.5,'Piranha · T-35 · F-5E · F-16',
    ['Atacama Road','d9 a7 r3',['Piranha','v3_12','relay'],['Leopard 2A4CHL','v1_15','hammer']],
    ['Magellan Strait','f0 f2 r2',['Piloto Pardo','v9_11','rake'],['Almirante Cochrane','v11_0','hounds']],
    ['Andes Crossing','r11 w7 j0',['F-5E Tiger III','w7','hunt'],['F-16 Block 50M','v15_4','helix']],
    ['Pacific Construction','r11 f0 f15',['Pillán II','v14_3','rake'],['Escotillón IV','v6_13','escort']]);
  // Independent hull definitions. Only director.js decides their order.
  D.BOSSES.usa_af1={id:'usa_af1',name:'Air Force One',hull:'usa_af1',
    pattern:'executive',arms:arms.executive,kind:'command',medium:'air',branch:3,
    index:serial++,country:'USA',world:false,mid:false,hp:24500*D.BOSS_SCALE,intro:2.65};
  for(const {id,name,pattern,hp,intro} of [
    {id:'usa_blackbird',name:'SR-71 Blackbird',pattern:'recon',hp:11800,intro:3.65},
    {id:'usa_nighthawk',name:'F-117 Nighthawk',pattern:'blackout',hp:13700,intro:3.8}
  ]) {
    D.BOSSES[id]={id,name,hull:id,pattern,arms:arms[pattern],kind:fleet[id],medium:'air',branch:2,
      index:serial++,country:'USA',world:false,mid:true,raid:true,hp:hp*D.BOSS_SCALE,intro};
  }
  D.BOSSES.usa_x37b={id:'usa_x37b',name:'X-37B',hull:'usa_x37b',
    pattern:'orbiter',arms:arms.orbiter,kind:'spaceplane',medium:'air',branch:3,
    index:serial++,country:'USA',world:false,mid:true,raid:true,orbital:true,hp:18700*D.BOSS_SCALE,intro:3.6};
  // The historic USA save slot is the continuous flight. Do not mutate the
  // reserve rosters to stage an encounter, or change their saved indices.
  const crossingsInFlight=[
    // branch, hull, operator, name, attack deck, HP
    [1,'maya','JPN','JS Maya',['aegis','vls','salvo'],6800],
    [1,'j20','CHN','J-20 Mighty Dragon',['veil','hounds','bank'],8650],
    [2,'foxhound','RUS','MiG-31 Foxhound',['hunt','rake','relay'],9350],
    [2,'hornet','CAN','CF-18 Hornet',['scissors','hunt','helix'],9800],
    [3,'rafale','FRA','Rafale M',['bank','rake','hounds'],13300]
  ];
  for(const [branch,call,country,name,moves,hp] of crossingsInFlight) {
    const id='link_'+call, kind=call==='maya'?'destroyer':'jet',pattern=moves[0];
    fleet[id]=kind;
    D.BOSSES[id]={id,name,hull:id,pattern,moves,arms:arms[pattern],kind,medium:D.medium(kind),branch,
      index:serial++,country,world:true,joint:true,mid:true,raid:true,hp:hp*D.BOSS_SCALE,intro:kind==='jet'?3.35:3.95};
  }
  D.BOSSES.link_maya.sinking=D.MAYA_FINISH;
  // Local coordinates. Wingtip missile rails, recessed feed mechanisms and
  // the bow gun are measured in the alpha-trimmed sprite, before banking.
  for(const [name,ratio,rail,row,feed,fy,nose] of [
    ['maya',.354,.116,.15,.25,-.174,.371],
    ['j20',.908,.117,.061,.081,-.41,.025],
    ['foxhound',.945,.233,.075,.092,-.237,.331],
    ['hornet',.94,.286,.085,.12,-.194,.361],
    ['rafale',.869,.305,.107,.104,-.174,.385]
  ]) Object.assign(D.BOSSES['link_'+name],{ratio,ports:[[-rail,row],[rail,row],[-feed,fy],[0,nose]]});
  // Each hardpoint belongs to a moving section of the combined airframe.
  fleet.trident='jet';
  D.BOSSES.trident={id:'trident',name:'TRIDENT',hull:'trident',kind:'jet',medium:'air',
    pattern:'scissors',arms:arms.scissors,moves:['pincers','refract','vector','ladder','eddy','salute'],
    index:serial++,country:'INT',world:true,mid:true,raid:true,joint:true,fusion:true,
    hp:19200*D.BOSS_SCALE,intro:15.4,branch:3,ratio:1.4,
    ports:[[-.163,-.013],[.163,-.013],[-.061,-.447],[0,-.078]]};
  // Fictional electromagnetic variant. Keep the reserve country indices intact.
  fleet.kor_k3='tank';
  D.BOSSES.kor_k3={id:'kor_k3',name:'K3 Shadow',hull:'kor_k3',kind:'tank',medium:'land',
    pattern:'railgun',arms:'Railgun · Twin pods',index:serial++,country:'KOR',branch:0,
    mid:false,raid:true,railgun:true,hp:54000,intro:3.45,
    moves:['railShot','bracketFire','crossLock','splitDart','doubleTap','outrider','thunderclap'],
    siegeMoves:['crossfire','shatter','siege']};
  fleet.iss='spaceplane';
  D.BOSSES.iss={...D.BOSSES.usa_x37b,id:'iss',name:'ISS',hull:'iss',station:true,
    index:serial++,hp:116000,intro:3.8,arms:'Truss optics · CubeSat bay'};
  fleet.felon='jet';
  D.BOSSES.link_su57={id:'link_su57',name:'Su-57 Felon',hull:'felon',kind:'jet',medium:'air',
    pattern:'hunt',arms:arms.hunt,moves:['cobra','crank','splitS'],
    index:serial++,country:'RUS',world:true,mid:true,raid:true,joint:true,hp:119000,
    intro:3.35,branch:3,ratio:549/579,ports:[[-.19,.144],[.19,.144],[-.106,-.38],[0,.33]]};
  stealth.add('felon');
  D.STEALTH.felon={color:'#ffba83',cut:'split',period:2.95,n:18};
  stealth.add('link_j20');
  D.STEALTH.link_j20={color:'#fcd7a4',cut:'shard',period:2.46,n:19};
})(window.IronGame.Data);
