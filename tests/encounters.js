// Browser-only rendering audit. One sector at a time, with the same map
// cache used by the game. Read pixels only in the local HTTP test harness.
async () => {
  const {Renderer:R,Data:D,Stages,Campaign:C,Progression:P,Tactics:T}=IronGame;
  const charts=new Set(), locations=new Set(), seen=new Set(), profiles=new Set(), weaponOwners=new Map();
  const canvas=document.querySelector('#game-canvas');
  const g=canvas.getContext('2d');
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const terrain=document.createElement('canvas');
  const t=terrain.getContext('2d',{willReadFrequently:true});
  const index=1,map=D.CHAPTERS[index];
  function register(key,chart,slot=0,cols=1) {
    const id=key+':'+slot;
    if (locations.has(id)) return;
    check(chart && chart.width/cols>=300 && chart.height>=500,'Missing flight chart '+key);
    terrain.width=16;terrain.height=24;
    t.drawImage(chart,chart.width/cols*slot,0,chart.width/cols,chart.height,0,0,16,24);
    const hash=t.getImageData(0,0,16,24).data.reduce((v,n)=>Math.imul(v,31)+n|0,0);
    check(!charts.has(hash),'Repeated map '+key);
    charts.add(hash);locations.add(id);
  }
  for(let sortie=0;sortie<3;sortie++) {
    const s=C.start(P.load({selectedStage:index,selectedSuit:'kizaru',sortie}),{review:true,pace:1});
    for(const [branch,sector] of map.sectors.entries()) {
      C.jump(s,C.reviewRoute(map).findIndex(t=>t.branch===branch));
      await artReady(s.chart,sector.art,'usa_mounts',...sector.escorts,...D.encounters(sector),'usa_motion','usa_rage','usa_wear','blast','foam','wreck','combat','elements','badges');
      if([sector.midboss,sector.boss].some(id=>D.BOSSES[id].kind==='carrier')) await artReady('flights');
      if(map.code==='USA' && branch===3) await artReady('tridentFrame','felon','link_j20','usa_raptor','kizaruReaction','usa_af1','usa_blue_angel','usa_clouds');
      if (sector.art==='usa_harbor') await artReady('usa_ocean','outlet');
      if (!branch) await artReady('usa_af1','usa_raptor');
      printed.clear();
      R.renderGame({...s,clock:5.2});
      check(printed.has('SAM   28000')===(branch===0) && !printed.has(D.BOSSES.usa_af1.name),'Opening convoy '+s.chart);
      const chart=Stages.hull(s.chart);
      check(chart.width>=300 && chart.height>=500,sector.art+' chart size '+chart.width+'×'+chart.height);
      // Check coverage at several wrap offsets, including fractional canvas ratios.
      for (const w of [420,960]) {
        terrain.width=w;terrain.height=740;
        for (const scroll of [0,455,1077]) {
          Stages.draw(t,{...s,scroll,reduced:true});
          for(let y=0;y<740;y+=92) {
            const row=t.getImageData(0,y,w,1).data;
            check(new Set(new Uint32Array(row.buffer)).size>=8,'Map row '+sector.art+' w='+w+' y='+y);
          }
        }
      }
      // Fingerprint each map on a reduced grid to catch duplicated source regions.
      register(s.chart,chart);
      const gate=C.reviewRoute(map).findIndex(t=>t.branch===branch && t.flight);
      C.jump(s,gate);
      const f=s.passage;
      await artReady(f.art,f.next.chart,'usa_signal','usa_clouds',...[
        ['usa_ocean','outlet'],[],['usa_towers'],[f.orbit,'usa_launch','usa_orbitals','usa_terminator']][branch]);
      if (branch===2) {
        await artReady('usa_estuary');
        register('usa_estuary',Stages.hull('usa_estuary'));
      }
      if (branch===0) register('usa_shores',Stages.hull('usa_shores'),sortie,3);
      if (branch===3) {
        for (const key of [f.orbit,'usa_launch','usa_terminator',f.next.chart]) register(key,Stages.hull(key));
      }
      for(const at of (branch===3?[.46,1.33,3.12,4.33,6.2,8.27,9.64,10.31,13.4,15.6,17.62,19.7]:[.1,1.25,3.35,5.5,6.7,7.53])) {
        C.advance(s,at-f.age);
        R.renderGame(s);
        check(g.globalAlpha===1 && g.globalCompositeOperation==='source-over' && g.getTransform().a===1,'Flight state '+f.id);
      }
      check(f.count===f.goal && !s.sp && !s.settlements,'Review objective '+f.id+' sortie '+sortie+' '+f.count);
      C.advance(s,f.seconds-f.age+.03);
      check(!s.mission && !s.passage && !s.victory && s.chart===(branch===3?'usa_terminator':f.next.chart),'Seam '+f.id);
      if (branch===3) {
        C.jump(s,C.reviewRoute(map).findIndex(t=>t.part===10));
        const flight=s.passage;
        await artReady(flight.next.chart,'usa_x37b','wreck');
        for(const at of [.2,1.88,2.35,4.22,5.5,6.2,7.98,8.88,9.7]) {
          C.advance(s,at-flight.age);
          R.renderGame({...s,reduced:sortie===2});
          check(g.globalAlpha===1 && g.globalCompositeOperation==='source-over' && g.getTransform().isIdentity,'Descent state');
        }
        C.advance(s,flight.seconds-flight.age+.02);
        check(!s.space && s.aloft && flight.count===4 && s.chart===flight.next.chart,'Atlantic return');
      }
      C.jump(s,C.reviewRoute(map).findIndex(t=>t.branch===branch));
      await artReady(s.chart,sector.art,'usa_mounts',...sector.escorts,...D.encounters(sector),'usa_motion','usa_rage','usa_wear','blast','foam','wreck','combat','elements','badges');
      if(branch===0) await artReady('usa_af1','usa_raptor');
      if(branch===1) await artReady('usa_ocean','outlet','flights');
      if(branch===2) await artReady('usa_estuary');
      if(branch===3) await artReady('tridentFrame','felon','link_j20','usa_raptor','kizaruReaction','usa_af1','usa_blue_angel','usa_clouds','usa_dawn','usa_sky');
      for(const id of D.encounters(sector)) {
        C.jump(s,C.reviewRoute(map).findIndex(t=>t.id===id));
        const def=D.BOSSES[id], intro=def.intro||D.FLYBY_DURATION;
        const ship=Stages.hull(id);
        check(!!ship && ship.width>=42 && ship.height>=45,'Missing ship '+id);
        if (id==='trident' && !sortie) {
          const frame=IronGame.Trident.sheet(Stages.hull('tridentFrame')),paint=g.drawImage;
          check(frame?.width===1050 && frame.height===750,'Mechanical atlas coordinates');
          const views=[];
          g.drawImage=function(sprite,...args) {
            if(sprite===frame) views.push(args.slice(0,4));
            return paint.call(this,sprite,...args);
          };
          try {
            for(const reduced of [true,false]){
              for(const clock of [3.8,6.95,9.35,10.6,11.8]){
                views.length=0;
                R.renderGame({...s,clock,reduced});
                const wings=views.filter(v=>v[2]===345);
                check(views.length===(clock>11.79?0:clock>6?4:2),'Trident chassis '+clock);
                check(wings.length===(clock>8 && clock<11.79?2:0),'Trident wing roots '+clock);
              }
            }
          } finally {g.drawImage=paint;}
        }
        if (id==='usa_raider' && !sortie) {
          await artReady('usa_bomb','usa_impact','blast');
          const bomb=Stages.hull('usa_bomb'), impact=Stages.hull('usa_impact'),smoke=Stages.hull('blast');
          const draw=g.drawImage;
          const marks=[];
          g.drawImage=function(src,...args) {
            if (src===bomb || src===impact || src===smoke || src===ship) marks.push(src);
            return draw.call(this,src,...args);
          };
          try {
            for(const run of D.BOMB_PLANS.keys()) {
              const paint=clock=>{
                marks.length=0;
                R.renderGame({...s,clock,reduced:run===5,arrival:{...s.arrival,run}});
              };
              paint(.88);check(marks.includes(ship),'Missing release pass');
              paint(1.78);check(marks.includes(bomb) && !marks.includes(impact),'Early blast');
              paint(2.32);check(marks.includes(bomb) && marks.includes(impact),'No stagger');
              paint(3.49);check(!marks.includes(bomb) && marks.includes(smoke),'Aftermath');
              paint(5.38);check(marks.includes(ship) && !marks.includes(smoke),'Missing return');
            }
          } finally { g.drawImage=draw; }
        }
        if (id==='usa_f47') {
          const face=Stages.hull('kizaruReaction'),draw=g.drawImage;
          const spans=[];
          g.drawImage=function(src,...a) {
            if (src===face) {
              const tr=this.getTransform();
              spans.push([a[4]*tr.a+tr.e,(a[4]+a[6])*tr.a+tr.e]);
            }
            return draw.call(this,src,...a);
          };
          try {
            R.renderGame({...s,cutIns:true,clock:2.86});
            check(spans.length && spans[0][0]<1 && Math.max(...spans.map(o=>o[1]))>=canvas.width-1,'Cropped flyby');
          } finally {g.drawImage=draw;}
        }
        if (id==='usa_af1') {
          await artReady('usa_transmission','usa_hatch');
          printed.clear();
          R.renderGame({...s,clock:2.85+D.COMMAND_ENTRY.hold,cutIns:true});
          for(const line of ['PRIORITY  //  28000','MAKE AMERICA','GREAT AGAIN!']) check(printed.has(line),'Missing radio line '+line);
          R.renderGame({...s,clock:4.84+D.COMMAND_ENTRY.hold,cutIns:true});
          check(g.globalAlpha===1 && g.globalCompositeOperation==='source-over','Backdrop '+s.chart);
        }
        if (id==='usa_apache' && sortie) {
          await artReady('usa_towers');
          const sheet=Stages.hull('usa_towers');
          const cells=sortie===1?[0,1]:[3,2];
          const draw=g.drawImage,parts=[];
          g.drawImage=function(image,...args) {
            if(image===sheet) parts.push([args[0]/192,args[1],this.getTransform().f]);
            return draw.call(this,image,...args);
          };
          try {
            let ground;
            for (const time of [.82,2.08,3.23,4.24]) {
              parts.length=0;
              if (time<3.2) R.renderGame({...s,clock:time,time});
              else {
                const ruins={duration:3.2,scroll:0,towers:s.arrival.towers};
                IronGame.USScenes.runwayDamage(g,{...s,scroll:(time-3.2)*s.map.speed},ruins);
                if (ground!=null) check(parts[0][2]>ground+100,'Stationary debris '+s.chart);
                ground=parts[0][2];
              }
              check(parts.length===4 && parts.every(([cell,y],i)=>
                cell===cells[i>>1] && y===(i%2?0:207)), 'Tower layers '+s.chart);
            }
          } finally {g.drawImage=draw;}
        }
        printed.clear();
        C.advance(s,D.plateStart(s)-.12); R.renderGame(s);
        check(printed.has(def.name),'Missing introduction '+id);
        C.advance(s,.55); R.renderGame(s);
        check(g.globalAlpha===1 && g.globalCompositeOperation==='source-over','Name wipe '+id);
        C.advance(s,intro-s.clock+.88); R.renderGame(s);
        check(s.boss?.def===def && s.boss.attack,'No combat '+id);
        for(let j=0;j<45 && s.boss.cloak;j++) C.advance(s,.1);
        const b=s.boss;
        check(!b.cloak,'Cloaked '+id);
        if (def.joint) {
          check(!!b.width && b.parts.every(part=>part.ports.every(pt=>Number.isFinite(pt.x+pt.y))),'No contact points '+id);
          check(s.story.log.length && IronGame.Crisis.beats[id],'Missing orders '+id);
          R.renderGame(s);
        } else if (!sortie && def.orbital) {
          const render=()=>{
            g.clearRect(0,0,canvas.width,canvas.height);
            IronGame.OrbitalArt.boss(g,s,b);
            return g.getImageData(0,0,canvas.width,canvas.height).data.reduce((v,n)=>Math.imul(v,31)+n|0,0);
          };
          const clean=render();
          b.wear=3;
          const broken=render();
          b.rage={at:b.elapsed-.6,end:b.elapsed+2};
          const eclipse=render();
          check(new Set([clean,broken,eclipse]).size===3,'Missing thermal damage or eclipse');
          profiles.add('orbiter|'+eclipse);
          b.rage=null;
        } else if (!sortie) {
          // Compare identical poses without projectiles, including damaged mounts.
          const saved=b.rage,coords=()=>JSON.stringify(b.parts.map(p=>p.ports));
          const original=coords();
          const pose=age=>{
            b.rage=age==null?null:{at:b.elapsed-age,end:b.elapsed-age+3.54};
            R.renderGame(s);
            return g.getImageData(0,80,canvas.width,Math.floor(canvas.height*.35)).data;
          };
          const basic=pose(null);
          if (id==='usa_blackbird') {
            // A damaged engine can lose its exhaust, never the entire airframe.
            const {USScenes:US}=IronGame;
            const damaged={...b,parts:b.parts.map((p,i)=>i===2?{...p,dead:true}:p),
              run:{...b.run,age:.78,photos:0}};
            const layer=document.createElement('canvas');
            layer.width=D.WIDTH;layer.height=D.HEIGHT;
            const ctx=layer.getContext('2d',{willReadFrequently:true}),draw=ctx.drawImage;
            let opacity=0;
            ctx.drawImage=function(image,...args){
              if (image===ship) opacity=this.globalAlpha;
              return draw.call(this,image,...args);
            };
            US.interceptHull(ctx,s,damaged,ship,()=>{},0);
            check(opacity===1,'Damaged camera ship faded or lost its engine');
            ctx.clearRect(0,0,layer.width,layer.height);
            US.interceptSky(ctx,{...s,boss:damaged});
            const px=Math.round(damaged.run.target.x);
            check(ctx.getImageData(px,28,1,1).data[3]>0,'Photographic strip missing at top edge');
          }
          // Check the three damage stages separately from the moving backdrop.
          const layer=document.createElement('canvas');
          layer.width=D.WIDTH;layer.height=D.HEIGHT;
          const ctx=layer.getContext('2d',{willReadFrequently:true});
          const frame=(time,reduced=false)=>{
            ctx.clearRect(0,0,layer.width,layer.height);
            IronGame.USScenes.battleWear(ctx,b,time,reduced);
            check(ctx.globalAlpha===1 && ctx.globalCompositeOperation==='source-over' &&
              ctx.getTransform().isIdentity,'Wear canvas leak '+id);
            return new Uint32Array(ctx.getImageData(0,0,layer.width,layer.height).data.buffer);
          };
          // Idle equipment must already be painted. A cell must not be shared across bosses.
          const plate=Stages.hull('usa_mounts'),originalDraw=ctx.drawImage;
          const parts=new Set();
          ctx.drawImage=function(img,...args) {
            if (img===plate) {
              const key=args.slice(0,4).join(',');
              check(!weaponOwners.has(key) || weaponOwners.get(key)===id,'Reused weapon '+id);
              weaponOwners.set(key,id);
              parts.add(key);
            }
            return originalDraw.call(this,img,...args);
          };
          try {
            IronGame.USScenes.armament(ctx,{...s,hazards:[]},b);
            if (def.raid) {
              check(!parts.size && (b.run?.recon?s.enemies.some(e=>e.interceptor):
                s.hazards.some(h=>h.bayBomb && h.source.part)),'Missing integrated equipment '+id);
            } else check(parts.size===2,'Missing launch equipment '+id);
          } finally {ctx.drawImage=originalDraw;}
          const pixels=frame(s.time);
          check(!pixels.some(Boolean),'Undamaged hull '+id);
          b.peelAt=s.time;
          for (let stage=1;stage<=3;stage++) {
            b.wear=stage;
            const now=frame(s.time+1),again=frame(s.time+1),later=frame(s.time+1.21);
            check(now.some(Boolean) && now.every((v,i)=>v===again[i]) &&
              now.some((v,i)=>v!==later[i]),'Wear animation '+id+' '+stage);
          }
          const quiet=frame(s.time+1,true),still=frame(s.time+1.23,true);
          check(quiet.some(Boolean) && quiet.every((v,i)=>v===still[i]),'Reduced damage '+id);
          b.cloak={type:'test'};
          check(!frame(s.time).some(Boolean),'Cloaked smoke '+id);
          b.cloak=null;
          delete b.wear;delete b.peelAt;
          pose(.17);
          const armed=pose(.86);
          let changed=0;
          for(let j=0;j<basic.length;j+=4) if(Math.abs(basic[j]-armed[j])>30) changed++;
          check(changed>500,'Missing rage finish '+id);
          // Track the painted cells actually used, independent of the background.
          const sheet=Stages.hull('usa_rage'),US=IronGame.USScenes;
          const marks=new Set(),draw=ctx.drawImage;
          ctx.drawImage=function(img,...args) {
            if(img===sheet) marks.add(Math.floor(args[0]/300)+3*Math.floor(args[1]/300));
            draw.call(this,img,...args);
          };
          const renderRage=(time,quiet)=>{
            ctx.clearRect(0,0,layer.width,layer.height);
            const state={...b,elapsed:time,rage:{at:0,end:3.54}};
            const strength=US.deployment(state,quiet);
            US.rageWake(ctx,state,quiet,strength,s);
            US.rageDetail(ctx,state,quiet,strength);
            check(ctx.globalAlpha===1 && ctx.globalCompositeOperation==='source-over' &&
              ctx.getTransform().isIdentity,'Rage canvas leak '+id);
            return new Uint32Array(ctx.getImageData(0,0,layer.width,layer.height).data.buffer);
          };
          const peak=renderRage(.92,false), next=renderRage(1.13,false);
          check(peak.some((v,i)=>v!==next[i]) && marks.size,'Static or unpainted rage '+id);
          const low=renderRage(1.5,true);
          check(low.every((v,i)=>v===peak[i]),'Motion reduction '+id);
          check(!renderRage(3.54,false).some(Boolean),'Effect left behind '+id);
          // Pose geometry now includes water lines and vortices drawn without the atlas.
          // Compare normalized painted coverage as well as texture cells.
          const coverage=[];
          for(let i=0;i<peak.length;i+=67) if(peak[i]>>>24>48) coverage.push(i);
          profiles.add([...marks].sort().join(',')+'|'+coverage.join(','));
          ctx.drawImage=draw;
          const dead=b.parts[0].dead;
          b.parts[0].dead=true;b.parts[0].brokenAt=s.time;s.reduced=true;
          pose(.05);
          b.parts[0].dead=dead;s.reduced=false;
          pose(3.39);b.rage=saved;
          check(original===coords() && g.globalAlpha===1 && g.globalCompositeOperation==='source-over','Rage altered mounts '+id);
        }
        for (let n=0;n<2;n++) T.hit(s,b.parts[3],b.parts[3].max);
        if (def.mid) {
          // The lethal tick comes before the transfer to s.falling.
          const draw=g.drawImage;
          let present=false;
          g.drawImage=function(source,...args) {
            if (source===ship || (def.raid && args.length===4 && args[2]===b.width && args[3]===b.height)) present=true;
            return draw.call(this,source,...args);
          };
          try {R.renderGame(s);} finally {g.drawImage=draw;}
          check(present,'Missing lethal frame '+id);
        } else R.renderGame(s);
        check(s.phase==='boss' && !!b.dead,'Exit '+id);
        C.advance(s,.68);R.renderGame(s);
        check(def.mid?s.falling===b:s.wreck?.boss===b,'Missing destruction '+id);
        check(g.globalAlpha===1 && g.globalCompositeOperation==='source-over','Canvas state '+id);
        seen.add(id);
      }
    }
  }
  check(weaponOwners.size===18,'Missing weapon drawings');
  check(profiles.size===12,'Repeated US rage effects');
  check(charts.size===20 && seen.size===18,'Missing encounters');
  return charts.size+' CHARTS / '+seen.size+' ENCOUNTERS OK';
}
