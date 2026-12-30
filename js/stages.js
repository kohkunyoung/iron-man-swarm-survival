/* Local flight charts. Only the current route and its next crossing are decoded.
   Sprite masks and source rectangles are shared with the hit detection code. */
window.IronGame.Stages = (function () {
  'use strict';

  var paths = {
    eSquall:'art/earth/squall.webp',
    eArrival:'art/earth/arrival.webp',eMechanic:'art/earth/mechanic.webp',eConnector:'art/earth/connector.webp',
    eWitness:'art/earth/witness.webp',eEvidence:'art/earth/evidence.webp',
    eSkiffs:'art/earth/skiffs.webp',eGantry:'art/earth/gantry.webp',eDocks:'art/earth/docks.webp',
    eDesks:'art/earth/desks.webp',eCover:'art/earth/cover.webp',eArcadia:'art/earth/arcadia.webp',ePlaces:'art/earth/places.webp',
    eDispatch:'art/earth/dispatch.webp',eLead:'art/earth/lead.webp',eFleet:'art/earth/fleet.webp',
    eBridge:'art/earth/bridge.webp',eMira:'art/earth/mira.webp',
    eResolve:'art/earth/resolve.webp',eHands:'art/earth/hands.webp',
    eSalvo:'art/earth/salvo.webp',eSpray:'art/earth/spray.webp',eIgnition:'art/earth/ignition.webp',
    eVoyage:'art/earth/voyage.webp',eRack:'art/earth/rack.webp',
    eFields:'art/earth/fields.webp',eWings:'art/earth/wings.webp',eLink:'art/earth/link.webp',
    trident:'art/trident.webp', tridentFrame:'art/trident-frame.webp', felon:'art/felon.webp', loadout:'art/loadout.webp',
    usa_rage:'art/usa_rage.webp', usa_towers:'art/usa_towers.webp',
    usa_wear:'art/usa_wear.webp',
    usa_transmission:'art/usa_transmission.webp',usa_hatch:'art/usa_hatch.webp',
    usa_liveries:'art/usa_liveries.webp',usa_motion:'art/usa_motion.webp',usa_course:'art/usa_course.webp',
    usa_blackbird:'art/usa_blackbird.webp',usa_nighthawk:'art/usa_nighthawk.webp',
    usa_clouds:'art/usa_clouds.webp', usa_af1:'art/usa_af1.webp',
    usa_blue_angel:'art/usa_blue_angel.webp', usa_mounts:'art/usa_mounts.webp',
    link_maya:'art/link_maya.webp',
    link_j20:'art/link_j20.webp',
    link_foxhound:'art/link_foxhound.webp',
    link_hornet:'art/link_hornet.webp',
    link_sub:'art/link_sub.webp',link_corvette:'art/link_corvette.webp',link_lander:'art/link_lander.webp',
    link_rafale:'art/link_rafale.webp',
    link_haedal:'art/link_haedal.webp',
    link_boat:'art/link_boat.webp',
    link_lens:'art/link_lens.webp',
    usa_fury:'art/usa_fury.webp',
    usa_zone00:'art/usa_zone00.webp', usa_zone01:'art/usa_zone01.webp',
    usa_zone02:'art/usa_zone02.webp', usa_zone03:'art/usa_zone03.webp',
    usa_zone10:'art/usa_zone10.webp', usa_zone11:'art/usa_zone11.webp',
    usa_zone12:'art/usa_zone12.webp', usa_shores:'art/usa_shores.webp',
    usa_signal:'art/usa_signal.webp', usa_starship:'art/usa_starship.webp',
    usa_launch:'art/usa_launch.webp', usa_cape:'art/usa_cape.webp', usa_estuary:'art/usa_estuary.webp',
    usa_terminator:'art/usa_terminator.webp',usa_x37b:'art/usa_x37b.webp',usa_orbitals:'art/usa_orbitals.webp',
    usa_dawn:'art/usa_dawn.webp', usa_orbit:'art/usa_orbit.webp',
    titleA:'art/title-a.webp', titleB:'art/title-b.webp', titleC:'art/title-c.webp',
    akainuPortrait:'art/roster/akainu-portrait.webp',
    aokijiPortrait:'art/roster/aokiji-portrait.webp',
    shanksPortrait: 'art/roster/shanks-portrait.webp',
    shanksFlight: 'art/roster/shanks-flight.webp',
    shanksAction: 'art/roster/shanks-action.webp',
    shanksReaction: 'art/roster/shanks-reaction.webp',
    shinchanPortrait: 'art/roster/shinchan-portrait.webp',
    shinchanFlight: 'art/roster/shinchan-flight.webp',
    shinchanAction: 'art/roster/shinchan-action.webp',
    shinchanReaction: 'art/roster/shinchan-reaction.webp',
    doraemonPortrait: 'art/roster/doraemon-portrait.webp',
    doraemonFlight: 'art/roster/doraemon-flight.webp',
    doraemonAction: 'art/roster/doraemon-action.webp',
    doraemonReaction: 'art/roster/doraemon-reaction.webp',
    rush:'art/roster/rush.webp',
    tricks:'art/roster/techniques.webp',
    sorcery:'art/sorcery.webp', pilots:'art/pilots.webp', whiteout:'art/whiteout.webp', heavyFX:'art/heavy-effects.webp',
    sheet_aces:'art/world/aces.webp',
    foam:'art/world/foam.webp',
    flags:'art/world/flags.webp',
    runway:'art/world/runway.webp',
    blast:'art/world/blast.webp',
    chart_kor:'art/world/kor.webp',
    chart_jpn:'art/world/jpn.webp',
    chart_chn:'art/world/chn.webp',
    chart_rus:'art/world/rus.webp',
    chart_isr:'art/world/isr.webp',
    chart_eur:'art/world/eur.webp',
    chart_ind:'art/world/ind.webp',
    chart_gbr:'art/world/gbr.webp',
    chart_tur:'art/world/tur.webp',
    chart_aus:'art/world/aus.webp',
    chart_swe:'art/world/swe.webp',
    chart_bra:'art/world/bra.webp',
    chart_fra:'art/world/fra.webp',
    chart_deu:'art/world/deu.webp',
    chart_ita:'art/world/ita.webp',
    chart_esp:'art/world/esp.webp',
    chart_nld:'art/world/nld.webp',
    chart_nor:'art/world/nor.webp',
    chart_fin:'art/world/fin.webp',
    chart_pol:'art/world/pol.webp',
    chart_ukr:'art/world/ukr.webp',
    chart_cze:'art/world/cze.webp',
    chart_srb:'art/world/srb.webp',
    chart_che:'art/world/che.webp',
    chart_aut:'art/world/aut.webp',
    chart_rou:'art/world/rou.webp',
    chart_svk:'art/world/svk.webp',
    chart_bel:'art/world/bel.webp',
    chart_dnk:'art/world/dnk.webp',
    chart_grc:'art/world/grc.webp',
    chart_pak:'art/world/pak.webp',
    chart_twn:'art/world/twn.webp',
    chart_irn:'art/world/irn.webp',
    chart_sgp:'art/world/sgp.webp',
    chart_idn:'art/world/idn.webp',
    chart_are:'art/world/are.webp',
    chart_prk:'art/world/prk.webp',
    chart_zaf:'art/world/zaf.webp',
    chart_egy:'art/world/egy.webp',
    chart_can:'art/world/can.webp',
    chart_arg:'art/world/arg.webp',
    chart_chl:'art/world/chl.webp',
    sheet_armor:'art/world/armor.webp',
    sheet_fleet:'art/world/fleet.webp',
    sheet_jets:'art/world/jets.webp',
    sheet_rotors:'art/world/rotors.webp',
    sheet_proto:'art/world/proto.webp',
    sheet_naval:'art/world/naval.webp',
    sheet_armor2:'art/world/armor2.webp',
    sheet_wings:'art/world/wings.webp',
    sheet_craft1:'art/world/craft1.webp',
    sheet_craft2:'art/world/craft2.webp',
    sheet_craft3:'art/world/craft3.webp',
    sheet_craft4:'art/world/craft4.webp',
    sheet_craft5:'art/world/craft5.webp',
    sheet_craft6:'art/world/craft6.webp',
    sheet_craft7:'art/world/craft7.webp',
    sheet_craft8:'art/world/craft8.webp',
    sheet_craft9:'art/world/craft9.webp',
    sheet_craft10:'art/world/craft10.webp',
    sheet_craft11:'art/world/craft11.webp',
    sheet_craft12:'art/world/craft12.webp',
    sheet_craft13:'art/world/craft13.webp',
    sheet_craft14:'art/world/craft14.webp',
    sheet_craft15:'art/world/craft15.webp',
    sheet_craft16:'art/world/craft16.webp',
    sheet_craft17:'art/world/craft17.webp',
    battery:'art/battery.webp',
    sunburst:'art/sunburst.webp', infinity:'art/infinity.webp', flare:'art/flare.webp',
    techniques:'art/techniques.webp', usa_bomb:'art/usa_bomb.webp', usa_impact:'art/usa_impact.webp',
    usa_sub:'art/usa_sub.webp', usa_deck:'art/usa_deck.webp',
    flights:'art/naval-flights.webp',wreck:'art/destruction.webp',
    elements:'art/elements.webp',combat:'art/combat-strip.webp',badges:'art/impact-badges.webp',
    outlet:'art/usa_outlet.webp',
    orbit:'art/world/orbit.webp',title: 'art/title.webp', yasakani:'art/yasakani.webp', usa_ocean:'art/usa_ocean.webp',
    usa: 'art/usa.webp',
    usa_apache:'art/usa_apache.webp', usa_abrams: 'art/usa_abrams.webp', usa_f47: 'art/usa_f47.webp',
    usa_harbor: 'art/usa_harbor.webp', usa_air: 'art/usa_air.webp', usa_sky: 'art/usa_sky.webp',
    usa_units:'art/usa_units.webp', usa_f117:'art/usa_f117.webp', usa_reserve:'art/usa_reserve.webp',
    usa_stryker: 'art/usa_stryker.webp', usa_bradley: 'art/usa_bradley.webp',
    usa_burke: 'art/usa_burke.webp', usa_hornet: 'art/usa_hornet.webp',
    usa_f47_escort: 'art/usa_f47_escort.webp',
    usa_raptor: 'art/usa_raptor.webp', usa_valkyrie: 'art/usa_valkyrie.webp',
    usa_cargo: 'art/usa_cargo.webp', kizaruReaction: 'art/kizaru-reaction.webp', gojoReaction:'art/gojo-reaction.webp',
    usa_raider: 'art/usa_raider.webp', usa_ford: 'art/usa_ford.webp', fordGun:'art/ford_gun.webp',
    chn_fujian: 'art/chn_fujian.webp',
    kizaruPortrait: 'art/kizaru-portrait.webp', kizaruFlight: 'art/kizaru-flight.webp',
    gojoPortrait: 'art/gojo-portrait.webp', gojoFlight: 'art/gojo-flight.webp'
  };
  const D=window.IronGame.Data;
  if (window.RRImages) {
    for (const key in paths) paths[key]=window.RRImages[paths[key]] || paths[key];
  } else if (/^https?:$/.test(window.location?.protocol)) {
    for (const key in paths) if (paths[key].startsWith('art/')) paths[key]+='?v='+D.META.version;
  }
  const images=Object.create(null), sprites=new Map(), surfaces=new Map();
  const charts=new Map();
  for (const map of D.CHAPTERS) {
    if (map.code==='USA') continue;
    map.sectors.forEach((sector,i)=>charts.set(sector.art,{sheet:'chart_'+map.art, index:i}));
  }

  function load(key) {
    if (images[key] || !Object.hasOwn(paths,key)) return images[key];
    const img=document.createElement('img');
    images[key]=img;
    if (key==='usa_reserve' || key==='usa' || key==='runway' || key.startsWith('chart_') || key.endsWith('Flight')) img.fetchPriority='high';
    img.src=paths[key];
    return img;
  }
  // Only keep the selected operation and its active branch decoded. The
  // browser HTTP cache still serves a fast replay. A chart holds four tiles.
  const common=['title','runway','blast','foam','flare'];
  const crossings=[
    ['usa_shores','usa_signal','usa_clouds'],
    ['usa_signal','usa_clouds'],
    ['usa_signal','usa_clouds','usa_cape','usa_towers','usa_estuary'],
    ['usa_signal','usa_cape','usa_launch','usa_starship','usa_clouds','usa_terminator','usa_orbitals','usa_x37b']
  ];
  const usAssets=[
    ['usa_course','usa_units','usa_stryker','usa_bradley','usa_af1','usa_raptor'],
    ['usa_course','outlet','usa_ocean','link_sub','link_corvette','link_lander','n3','n5','n12','usa_burke','usa_hornet','usa_units','usa_deck'],
    ['usa_units','usa_raptor','usa_valkyrie','usa_f117','usa_bomb','usa_impact','usa_blackbird','usa_nighthawk'],
    ['usa_units','usa_raptor','usa_valkyrie','usa_f47_escort','usa_af1','usa_clouds','usa_transmission','usa_hatch','usa_blue_angel']
  ];
  function fileFor(id) {
    const key=id==='usa_fury'?id:D.BOSSES[id]?.hull || id;
    const entry=window.IronGame.Atlas?.[key];
    return charts.get(key)?.sheet || (entry?'sheet_'+entry.sheet:key);
  }
  function branchNeedsGun(map,sector) {
    return sector===map.sectors[0] || [sector.midboss,sector.boss].some(id=>D.BOSSES[id].medium==='land');
  }
  function prepare(map,sector,suit,chart) {
    if (!map) return;
    // Keep the pilot sheet resident from briefing to liftoff.
    const retain=new Set(common);
    if (D.SUITS[suit]) retain.add(suit+'Flight');
    const us=map.code==='USA';
    if (us) {retain.add('usa_reserve');retain.add('usa'); if (chart) retain.add(chart);}
    else retain.add('chart_'+map.art);
    const add=key=>retain.add(fileFor(key));
    if (sector) {
      add(sector.art); add('heavyFX');
      if (D.SUITS[suit]?.tech) { add(suit+'Action');add('tricks');add('rush'); }
      else add('pilots');
      add('battery');add('combat');add('elements');add('badges');add('wreck');
      if (!us && branchNeedsGun(map,sector)) add(map.gunHull);
      const branch=map.sectors.indexOf(sector);
      if (us) {
        if (branch===0 && (chart==='usa_zone00' || chart==='usa_zone10')) add('usa_towers');
        if (branch===1) {add('whiteout');add('link_haedal');add('link_boat');}
        if (branch===2 || branch===3) add('link_lens');
        if (branch===3) { add('tridentFrame'); add('felon');add('link_j20'); }
        add('loadout');
        for (const r of sector.raids||[]) add(r.id);
        if (branch===2) add('link_hornet');
        add('fordGun'); add('usa_mounts');add('usa_liveries');add('usa_motion');
        add('usa_cargo');add('usa_wear');add('usa_rage');
        if (branch===2 && suit==='kizaru') add('kizaruReaction');
        if (branch===3 && paths[(suit||D.DEFAULT_SUIT)+'Reaction']) add((suit||D.DEFAULT_SUIT)+'Reaction');
        for (const key of usAssets[branch]) add(key);
        for (const key of crossings[branch]) add(key);
        if (branch===3) for (const key of ['usa_orbit','usa_zone03','usa_dawn']) add(key);
      }
      if (map.code==='CHN') add('cnCargo');
      if (map.code==='CHN' && branch===1) add('usa_ocean');
      if (!us || branch===3) for (const id of sector.escorts) add(id);
      add(sector.midboss);add(sector.boss);
      if ([sector.midboss,sector.boss].some(id=>D.BOSSES[id].kind==='carrier')) add('flights');
      if (suit==='gojo') {add('infinity');add('sorcery');}
      else if (!D.SUITS[suit]?.tech) {add('techniques');add('yasakani');add('sunburst');}
    }
    if (!us || sector?.art!=='usa_harbor') route=null;
    for (const key of Object.keys(images)) if (!retain.has(key)) delete images[key];
    for (const key of sprites.keys()) if (!retain.has(fileFor(key))) sprites.delete(key);
    for (const key of surfaces.keys()) if (!retain.has(fileFor(key))) surfaces.delete(key);
    // Send the map request first, ahead of the larger visual effects.
    load(us?chart||sector?.art||'usa':'chart_'+map.art);
    for (const key of retain) load(key);
    if(retain.has('trident') && window.IronGame.Trident){
      for(const id of ['tridentFrame','felon','link_j20','usa_raptor','trident']) onArtReady(id,window.IronGame.Trident.sheet);
    }
  }
  load('usa_reserve');
  // Only gate the first playable sector. Full enemy originals stream over
  // the reserve sheet, even on a cold launch or in an offline update frame.
  async function preload(map,index,chart,suit,part,signal,progress) {
    const sector=map.sectors[index];
    const keys=new Set([chart,suit+'Flight','combat','blast','flare','badges']);
    const kit=D.SUITS[suit]?.tech?[suit+'Action','tricks','rush']:suit==='gojo'?['infinity','sorcery']:['techniques','sunburst','yasakani'];
    for(const key of kit) keys.add(key);
    if (index===1) {keys.add('link_haedal');keys.add('link_boat');}
    if (index>=2) keys.add('link_lens');
    if ([7,8,9,10].includes(part)) {
      if (part===10) keys.add('wreck');
      for (const k of crossings[index]) keys.add(k);
      if (index===3) for (const k of ['usa_orbit','usa_zone03','usa_dawn','usa_sky']) keys.add(k);
    }
    if (index===2 && [3,4,5].includes(part)) keys.add('usa_estuary');
    if (index===1) ['usa_ocean','outlet','foam'].forEach(k=>keys.add(k));
    const first=part===1?sector.midboss:part===3?sector.boss:sector.raids?.find(r=>r.part===part)?.id;
    if (first==='trident') for (const k of ['tridentFrame','felon','link_j20','usa_raptor']) keys.add(k);
    keys.add('loadout');
    if(index===1) for(const k of ['link_sub','link_corvette','link_lander']) keys.add(k);
    if (first) {
      keys.add(fileFor(first));
      keys.add('elements');
      if (index===3 && part===3 && paths[suit+'Reaction']) keys.add(suit+'Reaction');
    }
    const total=keys.size+1;
    let done=0;
    progress(0,total);
    function decoded(key) {
      const image=load(key);
      if (!image) return Promise.reject(Error(key));
      const evict=()=>{if (images[key]===image) delete images[key];};
      signal.addEventListener('abort',evict,{once:true});
      const ready=image.decode ? image.decode() : new Promise((resolve,reject)=>{
        if (image.complete) return image.naturalWidth?resolve():reject(Error(key));
        image.addEventListener('load',resolve,{once:true});
        image.addEventListener('error',reject,{once:true});
      });
      return ready.then(()=>{
        if (!image.naturalWidth) throw Error(key);
      }).catch(err=>{
        evict();
        throw err;
      }).finally(()=>signal.removeEventListener('abort',evict));
    }
    prepare(map,sector,suit,chart);
    const reserve=decoded('usa_reserve').catch(()=>{
      if (signal.aborted) throw Error('Cancelled');
      return Promise.all([...usAssets[index],...(index===3?['usa_x37b','usa_orbitals']:[]),'usa_cargo', sector.midboss,sector.boss]
        .map(fileFor).filter(k=>!keys.has(k)).map(decoded));
    });
    const imagesReady=[...keys].map(decoded).concat(reserve);
    await Promise.all(imagesReady.map(p=>p.then(()=>{
      if (!signal.aborted) progress(++done,total);
    })));
  }
  load('runway'); load('title');

  function region(key,sheet,x,y,w,h) {
    const canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;
    const c=canvas.getContext('2d');
    if (!c) return null;
    c.drawImage(sheet,x,y,w,h,0,0,w,h);
    sprites.set(key,canvas);
    return canvas;
  }
  // 연속으로 그릴 타일의 양 끝을 미리 포갠다. 프레임마다 전장을 재합성하지 않는다.
  function surface(key) {
    if (surfaces.has(key)) return surfaces.get(key);
    var image = hull(key);
    if (!image) return null;
    var tile = document.createElement('canvas');
    tile.width = image.width;
    var blend = Math.floor(image.height * 0.13);
    tile.height = image.height - blend;
    var g = tile.getContext('2d');
    if (!g) return image;
    g.drawImage(image, 0, 0);
    var fade = g.createLinearGradient(0, 0, 0, blend);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(1, '#000');
    g.save();
    g.beginPath();
    g.rect(0, 0, tile.width, blend);
    g.clip();
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = fade;
    g.fillRect(0, 0, tile.width, blend);
    g.restore();
    g.globalCompositeOperation = 'destination-over';
    g.drawImage(image, 0, -tile.height);
    surfaces.set(key,tile);
    return tile;
  }

  // Match the helicopter's grey finish and the pale flying wing without
  // applying a canvas filter to every live draw. Both plates share one crop.
  function mountFinish(image,key) {
    const tile=document.createElement('canvas');
    const w=tile.width=image.width;
    tile.height=image.height;
    const c=tile.getContext('2d');
    c.drawImage(image,0,0);
    c.save();c.scale(w/1280,w/1280);c.beginPath();
    for (const offset of [0,1280]) {
      c.rect(60,offset+48,330,348);
      c.rect(823,offset+445,438,346);
    }
    c.clip();c.globalCompositeOperation='saturation';
    c.fillStyle='#808080';c.globalAlpha=.85;c.fillRect(0,0,1280,2560);
    c.globalCompositeOperation='screen';
    c.globalAlpha=.42;c.fillStyle='#57769a';c.fillRect(0,0,420,2560);
    c.globalAlpha=.58;c.fillStyle='#dde9ff';c.fillRect(823,0,450,2560);
    c.restore();
    c.globalCompositeOperation='destination-in';c.drawImage(image,0,0);
    sprites.set(key,tile);
    return tile;
  }

  // tools/us-reserve.sh packs the original silhouettes into 7 columns.
  // Preserve native coordinates for gun pivots and multi-frame sprite sheets.
  const reserveSizes={
    usa_units:[1254,1254],usa_stryker:[171,243],usa_bradley:[181,244],usa_burke:[102,292],
    usa_deck:[644,626],usa_hornet:[360,371],usa_cargo:[360,363],
    usa_f117:[360,352],usa_valkyrie:[360,350],usa_raptor:[592,800],usa_f47_escort:[448,303],
    flights:[864,576],battery:[1536,1024],fordGun:[384,384],
    usa_apache:[512,768],usa_abrams:[254,393],usa_sub:[300,630],usa_ford:[1561,1008],
    usa_raider:[895,240],usa_fury:[398,507],usa_f47:[1180,590],usa_af1:[820,820],
    n3:[114,347],n5:[108,338],n12:[118,357],usa_towers:[768,384],
    usa_blue_angel:[360,360],usa_mounts:[648,1296],usa_blackbird:[480,720],usa_nighthawk:[576,576],
    usa_hatch:[512,512],usa_liveries:[576,576],usa_motion:[640,640],usa_course:[448,448],
    usa_orbitals:[960,960],usa_x37b:[760,760]
  };
  const reserveKeys=Object.keys(reserveSizes);
  function reserve(key) {
    const sheet=images.usa_reserve;
    if (!sheet?.complete || !sheet.naturalWidth || !reserveSizes[key]) return null;
    const id='preview_'+key;
    if (sprites.has(id)) return sprites.get(id);
    const i=reserveKeys.indexOf(key),size=sheet.naturalWidth/7;
    const tile=document.createElement('canvas');
    [tile.width,tile.height]=reserveSizes[key];
    tile.getContext('2d').drawImage(sheet,i%7*size,Math.floor(i/7)*size,size,size,0,0,tile.width,tile.height);
    if (key==='usa_mounts') return mountFinish(tile,id);
    sprites.set(id,tile);
    return tile;
  }
  function hull(id) {
    const key=id==='usa_fury'?id:D.BOSSES[id]?.hull || id;
    if (sprites.has(key)) return sprites.get(key);
    const chart=charts.get(key);
    if (chart) {
      const sheet=hull(chart.sheet);
      if (!sheet) return null;
      const w=sheet.width>>1,h=sheet.height>>1;
      return region(key,sheet,(chart.index%2)*w,Math.floor(chart.index/2)*h,w,h);
    }
    const entry=window.IronGame.Atlas?.[key];
    if (entry) {
      const sheet=hull('sheet_'+entry.sheet);
      return sheet ? region(key,sheet,...entry.rect) : reserve(key);
    }
    const sprite=load(key);
    if (!sprite?.complete || !sprite.naturalWidth) return reserve(key);
    if (reserveSizes[key]) sprites.delete('preview_'+key);
    if (key==='usa_mounts') return mountFinish(sprite,key);
    return sprite;
  }

  function onArtReady(id,useImage) {
    const image=load(fileFor(id));
    if (!image) return;
    if (image.complete && image.naturalWidth && hull(id)) useImage(hull(id));
    else image.addEventListener('load',()=>{ const ready=hull(id);if (ready) useImage(ready); },{once:true});
  }

  // Always draw terrain, even if a browser discards an image on low memory.
  function backup(g,w,h,state) {
    const sea=state.encounter===1, sky=state.encounter>1;
    const lane=Math.floor(w*.31);
    g.fillStyle=sky?'#2d456d':sea?'#145075':'#653e45'; g.fillRect(0,0,w,h);
    g.fillStyle=sky?'#37567b':sea?'#083b61':'#252136';g.fillRect(lane,0,w-2*lane,h);
    for(let y=state.scroll%76-76;y<h;y+=76) {
      for (const x of [lane-4,w-lane]) {
        g.fillStyle=sea?'#4cc8c6':sky?'#6788aa':'#db9c73';
        g.fillRect(x,y,4,44);
        g.fillStyle='#edc783';g.fillRect(x-2,y,8,3);
      }
      if (!sea && !sky) {g.fillStyle='#8b7172';g.fillRect(w/2-2,y,4,35);}
    }
  }

  // Attach the failure to districts painted on the tile, not to the screen.
  // The ocean, bridges and the central channel keep their moonlight.
  function blackout(g,w,h,t,quiet) {
    const areas=[
      [[0,0],[.49,0],[.51,.12],[.39,.208],[.245,.244],[.165,.37],[0,.39]],
      [[0,.39],[.165,.37],[.21,.46],[.36,.57],[.25,.686],[0,.68]],
      [[0,.68],[.25,.686],[.245,.85],[.345,1],[0,1]],
      [[.53,0],[.91,0],[.846,.415],[.58,.42],[.61,.18],[.51,.12]],
      [[.58,.42],[.846,.415],[.813,1],[.45,1],[.44,.74],[.53,.68]]
    ];
    g.save();g.scale(w,h);
    // Cap only the bright pixels so the coastline and river retain
    // their natural blue tones. No opaque polygons or spotlight masks.
    g.globalCompositeOperation='darken';
    for (const [j,outline] of areas.entries()) {
      const k=[1,0,2,3,4][j];
      const fall=Math.max(0,Math.min(1,(t-.22-.189*k)/(quiet?.62:.115)));
      const back=Math.max(0,Math.min(1,(t-2.32-.139*(4-k))/.86));
      const dim=fall*(1-back*back*(3-2*back));
      if (dim<=0) continue;
      g.fillStyle='rgba(23,37,62,'+.97*dim+')';
      g.beginPath();
      for (const [x,y] of outline) g.lineTo(x,y);
      g.closePath();g.fill();
    }
    g.restore();
  }
  function tileMap(g,image,w,h,scroll,outage) {
    const colW=w<=560 ? w : Math.round(Math.min(540,Math.max(420,h*.62)));
    const colH=Math.round(colW*image.height/image.width);
    const offset=Math.floor(scroll%colH);
    const centerX=Math.round((w-colW)/2);
    const firstK=-Math.ceil(centerX/colW), lastK=Math.ceil((w-centerX)/colW)-1;
    for (let k=firstK;k<=lastK;k++) {
      const x=centerX+k*colW, flip=Math.abs(k)%2===1;
      g.save();
      g.translate(x+(flip?colW:0),0);
      if (flip) g.scale(-1,1);
      for (let y=offset-colH;y<h;y+=colH) {
        g.drawImage(image,0,y,colW,colH);
        if (outage) {
          g.save();g.translate(0,y);blackout(g,colW,colH,outage.clock,outage.reduced);g.restore();
        }
      }
      g.restore();
    }
  }
  // Paint the route once. The beacons, shoals and deep swells now travel
  // together with the same scroll offset, including during the Ford approach.
  let route;
  function pierHeads(c,w,h,edge) {
    // Two breakwaters end separately over the scrolling water. Soften the
    // mouth along the current, never at one horizontal edge across the bay.
    c.save();
    c.globalCompositeOperation='destination-out';
    const m=edge-.43*h, step=Math.max(1,Math.round(w/150));
    for(let x=0;x<w;x+=step) {
      const k=x/w,u=Math.abs(k-.5);
      const jetty=Math.min(1,Math.max(0,(u-.246)/.114));
      const end=m+h*(.27+.147*jetty+.017*Math.sin(k*18)+.004*Math.cos(k*89));
      const lead=h*(.26-.19*jetty);
      const wash=c.createLinearGradient(0,end-lead,0,end);
      wash.addColorStop(0,'#0000');wash.addColorStop(1,'#000');
      c.fillStyle=wash;c.fillRect(x,m-h*.04,step,h*.54);
    }
    c.restore();
  }
  function channel(harbor,exit,w,h) {
    if (route && route.harbor===harbor && route.width===w && route.height===h*3) return route;
    const tile=document.createElement('canvas');
    tile.width=w; tile.height=h*3;
    tile.harbor=harbor;
    const c=tile.getContext('2d');
    c.imageSmoothingEnabled=false;
    const mouth=Math.round(h*1.47);
    if (harbor!==images.usa_harbor) {
      // Extend the open end of each port into the underlying ocean tile.
      c.drawImage(harbor,0,Math.round(h*.42),w,Math.ceil(h*2.36));
      const mouthFade=c.createLinearGradient(0,h*.42,0,h*1.06);
      mouthFade.addColorStop(0,'#000');mouthFade.addColorStop(1,'#0000');
      c.globalCompositeOperation='destination-out';
      c.fillStyle=mouthFade;c.fillRect(0,0,w,h*1.06);
      pierHeads(c,w,h,h*2.78);
      return route=tile;
    }
    c.drawImage(harbor,0,mouth*.845,w,mouth);
    // Only crossfade the channel. Overlap the quay behind the radar mast
    // and the deck, keeping the buildings opaque through the entire scroll.
    c.globalCompositeOperation='destination-out';
    c.save();
    c.scale(w/420,mouth/840);
    c.beginPath();
    for(const [x,y] of [[0,0],[420,0],[420,838],[338,754],[325,761],[307,807],
      [289,807],[103,807],[74,833],[42,822],[34,798],[0,798]]) c.lineTo(x,y);
    c.closePath();c.fill();
    const channelBlend=c.createLinearGradient(0,807,0,840);
    channelBlend.addColorStop(0,'black');channelBlend.addColorStop(1,'transparent');
    c.fillStyle=channelBlend;c.fillRect(95,807,205,33);
    c.restore();
    c.globalCompositeOperation='destination-over';
    c.drawImage(exit,0,0,w,mouth);
    const foam=c.createLinearGradient(0,h*.39,0,h*.69);
    foam.addColorStop(0,'#000');foam.addColorStop(1,'#0000');
    c.globalCompositeOperation='destination-out';
    c.fillStyle=foam;c.fillRect(0,0,w,mouth);
    pierHeads(c,w,h,mouth*1.845);
    return route=tile;
  }
  function navalRoute(g,state,harbor,w,h) {
    const ocean=surface('usa_ocean'), exit=hull('outlet');
    if (!ocean || !exit) { tileMap(g,harbor,w,h,state.scroll);return; }
    const elapsed=(state.scroll-state.harborStart)/state.map.speed;
    // Follow the rising column without moving the water under its base.
    const follow=state.strike?window.IronGame.Data.seaFollow(state.strike):0;
    const y=Math.round(h*(-1.65+elapsed*.165))+follow;
    tileMap(g,ocean,w,h,y);
    if (y<h*.62) g.drawImage(channel(harbor,exit,w,h),0,y);
    else route=null;
  }

  // Draw weather behind all firing lanes and targeting marks.
  function downpour(g,state,w,h) {
    const t=state.reduced?0:state.time, drift=.27+.046*Math.sin(t*.74);
    g.save();
    // A broad moving cloud bank darkens the terrain without dimming threats.
    g.translate(w*(.5+.61*Math.sin(t*.34)),h*.29);
    g.scale(1,1.46);
    const cloud=g.createRadialGradient(0,0,0,0,0,w*.93);
    cloud.addColorStop(0,'#020d22a6');cloud.addColorStop(1,'#132f4a00');
    g.fillStyle=cloud;g.fillRect(-w,-w,2*w,2*w);g.restore();
    if (state.reduced) return;
    g.save();g.lineCap='round';
    for(let k=0;k<3;k++) {
      const span=h+74, speed=[512,817,1190][k];
      g.strokeStyle=['#a8ccea52','#a4dbf575','#dcf6ff9c'][k];
      g.lineWidth=.73+k*.34;g.beginPath();
      for(let i=0;i<126-43*k;i++) {
        const y=(i*358.371+k*111.7+t*speed*(1+(i%7)*.023))%span-37;
        const x=(i*143.42+k*23.6+Math.sin(i*3.6)*26-y*drift+2*w)%(w+40)-20;
        const l=8+k*9+(i%7);
        g.moveTo(x,y);g.lineTo(x-l*drift,y+l);
      }
      g.stroke();
    }
    if(state.encounter<2) {
      const sea=state.encounter===1;
      g.lineWidth=.96;
      for(let i=0;i<(sea?43:25);i++) {
        const clock=t*(1.43+(i%5)*.24)+i*.394, u=clock%1;
        const x=(i*136.16+Math.floor(clock)*171.72)%w;
        const y=(i*236.3+Math.floor(clock)*74.2+u*13)%h;
        g.strokeStyle=sea?'#d2f8ff':'#a4d6f5';
        g.globalAlpha=(1-u)*(sea?.68:.42);
        const r=1+(sea?11:5)*u;
        g.beginPath();g.ellipse(x,y,r,r*.33,-.1,0,Math.PI*2);
        if(u<.32){g.moveTo(x-3,y-4+u*10);g.lineTo(x,y);g.lineTo(x+2,y-2);}
        g.stroke();
      }
    }
    g.restore();
  }
  // The next chart is requested while the boss is alive. Direct chapter
  // inspection also primes it, even if the previous duel never rendered.
  function primePassage(s) {
    const i=s.encounter, dest=Math.min(3,i+1), next=s.map.sectors[dest];
    for (const k of crossings[i]) load(k);
    const chart=s.passage?.next.chart || window.IronGame.Campaign.usRoute(s.sortie,dest,next,s.rain,i===3).chart;
    load(chart);
    if (!i) {load('outlet');load('usa_ocean');}
    if (i===3) load(s.sortie%3===1?'usa_zone03':'usa_orbit');
  }
  function weather(g,state,w,h) {
    const type=state.weather, t=state.time;
    const night=type==='Night',rain=type==='Rain',snow=type==='Snow';
    const shade=state.night??Number(night);
    const twilight=type==='Dusk'||night;
    g.save();
    const sky=g.createLinearGradient(0,0,w*.45,h);
    sky.addColorStop(0,twilight?'#ff974757':type==='Dawn'?'#ffc88d0c':snow?'#b1d9ff50':rain?'#051d436c':'#ffcf6b39');
    sky.addColorStop(1,twilight?'#57176137':type==='Dawn'?'#f88c5331':snow?'#67bce424':rain?'#0841664b':'#ffd35c04');
    g.globalAlpha=1-shade;
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    if (shade>0) {
      // Preserve the lights on the coastal runway. Night over a bright
      // cloud bank needs a much deeper indigo grade than the painted Cape.
      g.globalAlpha=shade*(1-(state.encounter===2?state.estuary||0:0)*.91);
      const dusk=g.createLinearGradient(0,0,w*.6,h);
      dusk.addColorStop(0,state.chart==='usa_cape'?'#07246636':'#061043cd');
      dusk.addColorStop(1,state.chart==='usa_cape'?'#33104212':'#160d42ae');
      g.fillStyle=dusk;g.fillRect(0,0,w,h);
    }
    g.restore();
    if (type==='Haze') {
      const bank=hull('usa_clouds');
      g.save();
      g.fillStyle='#ffb66427';g.fillRect(0,0,w,h);
      if (bank) {
        g.globalAlpha=.25;
        for(let i=0;i<3;i++) {
          const drift=state.reduced?0:t*12;
          const x=w*((i%2?.88:-.11)+.17*Math.sin((t+4*i)*.19));
          const y=((drift+i*(h+w*.44)/3)%(h+w*.44))-w*.41;
          g.drawImage(bank,x-w*.52,y,w*1.3,w*.44);
        }
      }
      g.restore();
    }
    if (rain) return downpour(g,state,w,h);
    if (state.reduced || !(night||rain||snow)) return;
    g.save();g.lineWidth=1.1;g.beginPath();
    for (let i=0;i<(night?42:96);i++) {
      const layer=(i%7)/7;
      const speed=night?39:rain?584:94;
      const y=(i*331.41+t*speed*(1+layer))%(h+56)-28;
      const x=(i*137.42+20*Math.sin(t*1.4+i)+w*2-(rain?y*.23:0))%w;
      if (rain) {g.moveTo(x,y);g.lineTo(x,y+11+layer*12);}
      else {g.moveTo(x,y);g.arc(x,y,(night?.75:1)+layer,0,Math.PI*2);}
    }
    if (rain) {g.strokeStyle='#ffca8688';g.stroke();}
    else {g.fillStyle=night?'#ffeabf91':'#eafeffb8';g.fill();}
    g.restore();
  }
  function draw(g,state) {
    const D=window.IronGame.Data;
    const w=g.canvas?.width || D.WIDTH, h=g.canvas?.height || D.HEIGHT;
    if (state.map.code==='USA' && state.boss && (!state.boss.mid || state.encounter===3)) primePassage(state);
    const key=state.sector?.art || state.map.art;
    const chart=state.chart && hull(state.chart)?state.chart:key;
    const sky=key==='usa_sky' && chart!=='usa_cape' && hull(chart);
    const still=charts.has(key) && (state.encounter===2 || state.encounter===3);
    const image=sky ? null : key==='usa_harbor'||still ? hull(chart) : surface(chart);
    g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.fillStyle='#080e24';
    g.fillRect(0,0,w,h);
    if (sky) {
      // 성층권 지평선은 하나만 남기고 구름 위를 천천히 이동한다.
      const scale=Math.max(w/sky.width, (h+92)/sky.height);
      const dw=Math.ceil(sky.width*scale), dh=Math.ceil(sky.height*scale);
      g.drawImage(sky,Math.floor((w-dw)/2),Math.floor((h-dh)*.58+24*Math.sin(state.scroll*.002)),dw,dh);
    } else if (image && still) {
      // A horizon or a city skyline should never wrap into a second horizon.
      const span=Math.ceil(h*1.13);
      const ww=Math.max(w,Math.round(span*image.width/image.height));
      const t=state.scroll;
      g.drawImage(image,Math.round((w-ww)*(.5+.18*Math.sin(t*.00052))),Math.round((h-span)*(.5+.45*Math.cos(t*.00093))),ww,span);
    } else if (image) {
      if (key==='usa_harbor') navalRoute(g,state,image,w,h);
      else if (state.encounter===2 && state.estuary>0 && surface('usa_estuary')) {
        const u=state.estuary;
        if (u<1) tileMap(g,image,w,h,state.scroll);
        g.save();g.globalAlpha=u;
        const outage=state.waveSeed==='usa_nighthawk' && state.phase==='approach';
        tileMap(g,surface('usa_estuary'),w,h,state.scroll,outage?state:null);
        const bank=u<1 && hull('usa_clouds');
        if (bank) {
          const a=Math.sin(Math.PI*u),y=h*(1.62*u-.35);
          g.globalAlpha=a*.88;
          for (const dir of [-1,1]) {
            g.save();g.translate(w*(.5+.41*dir),y+w*dir*.12);g.scale(dir,1);
            g.drawImage(bank,-.73*w,-.24*w,1.46*w,.49*w);g.restore();
          }
        }
        g.restore();
      } else tileMap(g,image,w,h,state.scroll);
    } else if (key==='usa' && surface('runway')) tileMap(g,surface('runway'),w,h,state.scroll);
    else backup(g,w,h,state);
    // A shore battery needs solid ground and the sea trials need water.
    // Move between both sides of a test facility during the interlude.
    if (image && state.sector?.crossing) {
      const start=D.BOSSES[state.sector.midboss].medium==='sea';
      const other=surface(state.map.art+'_'+(start && state.map.code!=='UKR'?1:0));
      const passed=state.phase==='down'?0:state.phase==='wave'?
        Math.min(1,Math.max(0,(state.clock-state.sector.midAt-1)/4)):(state.midDefeated?1:0);
      if (other) {
        g.save();g.globalAlpha=state.map.code==='UKR'?passed:1-passed;
        tileMap(g,other,w,h,state.scroll);g.restore();
      }
    }
    if (state.waveSeed==='chn_fujian' && state.midDefeated) {
      const sea=surface('usa_ocean');
      const exit=state.phase==='wave' ? Math.min(1,Math.max(0,(state.clock-state.sector.midAt-2)/5)) : 1;
      if (sea && exit>0) {
        g.save();
        g.globalAlpha=exit;
        tileMap(g,sea,w,h,state.scroll);
        const dusk=g.createLinearGradient(0,0,0,h);
        dusk.addColorStop(0,'#ff8844aa');dusk.addColorStop(.48,'#6f407577');dusk.addColorStop(1,'#031a49ac');
        g.fillStyle=dusk;g.fillRect(0,0,w,h);g.restore();
      }
    }
    const combat=state.boss || state.phase==='approach';
    if (charts.has(key)) {
      g.fillStyle=combat?'#03091d76':'#04112747';g.fillRect(0,0,w,h);
      if (!state.reduced) window.IronGame.WorldArt?.weather(g,state,w,h);
      return;
    }
    g.fillStyle=key==='usa_harbor' ? (combat?'#00234929':'#0039630a') : (combat?'#03051a72':'#04051c3c');
    g.fillRect(0,0,w,h);
    if (state.map.code==='USA') {
      weather(g,state,w,h);
      // Grade the finished terrain, including rain and whitecaps. This layer
      // precedes the units, muzzle lights, red ordnance, pilot and HUD. Keep
      // dark nights readable and tame the brighter snow and ocean separately.
      const snow=state.weather==='Snow', shade=state.night||0, sea=state.encounter===1;
      g.save();
      g.globalCompositeOperation='saturation';
      g.globalAlpha=sea?.38:.32-.06*shade;
      g.fillStyle='#808080';g.fillRect(0,0,w,h);
      g.globalCompositeOperation='source-over';
      g.globalAlpha=(snow?.32:state.weather==='Rain'?.19-.06*shade:.25-.13*shade)+(combat?0:.055);
      g.fillStyle='#060a16';g.fillRect(0,0,w,h);
      g.restore();
      return;
    }
    if (state.reduced || key==='usa_harbor') return;
    const stars=Math.max(36,Math.round(36*w/420));
    for (let i=0;i<stars;i++) {
      const x=(i*121)%w, y=(i*89+state.scroll*(1.36+i%3))%(h+12);
      g.fillStyle=['#83cffc58','#ffc55372','#cfffff38'][i%3];
      g.fillRect(x,Math.floor(y)-9,1,i%4===0 ? 8:2);
    }
  }
  // Four painted exposures per action. Interpolate by exposure time, so a
  // speed change or a replay seek always resolves to the same two drawings.
  function strip(g,row,progress,x,y,w,h=w,rotation=0,key='combat') {
    const img=hull(key);
    if (!img || progress<0 || progress>=1 || w<=0 || h<=0) return;
    const u=progress*3.65,i=Math.min(3,Math.floor(u));
    const mix=i===3?0:Math.min(1,Math.max(0,(u-i-.33)/.67));
    const cell=img.width/4, alpha=g.globalAlpha;
    g.save();g.translate(x,y);g.rotate(rotation);
    for (let n=0;n<2;n++) {
      const a=n?mix:1-mix;
      if (!a) continue;
      g.globalAlpha=alpha*a*(progress>.87?(1-progress)/.13:1);
      g.drawImage(img,(i+n)*cell+1,row*cell+1,cell-2,cell-2,-w/2,-h/2,w,h);
    }
    g.restore();
  }
  // Only a few WebP decodes at once. Starting the remaining work after
  // each completion prevents a long first frame on memory-bound phones.
  const panels=new Set(['trident','tridentFrame','felon','link_j20','usa_raptor']);
  const liveSheets=new Set(['eLink','eFleet','eRack','eSpray','eSquall','eSkiffs','eWings','combat',
    'elements','badges','wreck','blast','flare','yasakani','sunburst','loadout','kizaruFlight','usa_starship']);
  async function storyArt(keys,progress=()=>{},valid=()=>true,slots=4) {
    let count=0,next=0;
    async function worker(){
      while(next<keys.length && valid()){
        const key=keys[next++],img=load(key);
        try {
          if(!img)throw Error(key);
          if(img.decode)await img.decode();
          else if(!img.complete)await new Promise((yes,no)=>{
            img.addEventListener('load',yes,{once:true});
            img.addEventListener('error',no,{once:true});
          });
          if(!valid())return;
          if(!img.naturalWidth)throw Error(key);
          // decode() only promises one frame of readiness. Keep frequently
          // sampled combat atlases resident until their last chapter. A
          // cancelled load must not leak a decoded sheet into the next run.
          if(panels.has(key)){
            window.IronGame.Trident.sheet(img);
          }else if(liveSheets.has(key) && !sprites.has(key) && window.createImageBitmap){
            const frame=await createImageBitmap(img).catch(()=>null);
            if(frame){
              if(!valid() || images[key]!==img || sprites.has(key))frame.close?.();
              else sprites.set(key,frame);
            }
            if(!valid())return;
          }
          progress(++count,keys.length,key);
        } catch(error) {
          if(!valid())return;
          if(images[key]===img)delete images[key];
          throw Error('Cannot load '+key);
        }
      }
    }
    await Promise.all(Array.from({length:Math.min(keys.length,slots)},worker));
  }
  function storyRelease(keys) {
    for(const key of keys) {
      if(liveSheets.has(key))sprites.get(key)?.close?.();
      delete images[key];sprites.delete(key);surfaces.delete(key);
    }
  }
  return {draw, hull, storyArt, storyRelease, onArtReady, preload, prepare, primePassage, paths, strip};
})();
