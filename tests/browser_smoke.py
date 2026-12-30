"""브라우저 DOM, 미국·키자루 한정 선택, 패턴 시연, 지원 화기, 전체 폭 채움을 함께 확인한다. Python Playwright 필요."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


INIT = """
window.anthems=0;window.anthemStops=0;window.beamStarts=0;window.beamStops=0;
window.jetStarts=[];window.jetStops=0;
window.rotors=0;window.crisis=0;window.cues=[];window.titleStarts=0;window.titleStops=0;window.crashes=[];window.collapses=[];
window.printed=new Set();window.music=[];window.intros=[];
const proto2d=CanvasRenderingContext2D.prototype;
const fill=proto2d.fillText;
proto2d.fillText=function(value,...args) {
  if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(value)) throw Error('Untranslated canvas text '+value);
  printed.add(value);
  return fill.call(this,value,...args);
};
if (window.AudioBufferSourceNode) {
  const proto=AudioBufferSourceNode.prototype;
  for (const name of ['start','stop']) {
    const original=proto[name];
    proto[name]=function(...args) {
      if (this.loop && this.buffer?.numberOfChannels===1 && this.buffer.duration===3) {
        if (name==='start') beamStarts++; else beamStops++;
      }
      if (name==='start' && this.buffer?.sampleRate===24000 && this.buffer.numberOfChannels===2) {
        if (this.loop && this.buffer.duration===2) rotors++;

        if (!this.loop && [2.9,3.2,3.65,3.8,4,5.5].includes(this.buffer.duration)) intros.push([this.buffer.duration,args[1]||0,this.playbackRate.value]);
      }
      if (this.buffer?.numberOfChannels===2 && Math.abs(this.buffer.duration-7.2)<.1) {
        if (name==='start') jetStarts.push(args[1]||0);
        else jetStops++;
      }
      if (this.loop && Math.abs(this.buffer?.duration-79)<.12) {
        if (name==='start') anthems++; else anthemStops++;
      }
      if (name==='start' && this.loop && this.buffer?.duration>60) {
        cues.push({d:this.buffer.duration,offset:args[1]||0});
        if(this.buffer.duration>100)crisis++;
        else if(this.buffer.duration>70) music.push(this.buffer.duration);
      }
      if (this.loop && Math.abs(this.buffer?.duration-63.54)<.16) {
        if (name==='start') titleStarts++;
        else titleStops++;
      }
      if (name==='start' && this.buffer?.duration===2.24) crashes.push(this.buffer);
      // WebKit includes MP3 frame padding (~2.952 s). Count full foley
      // playback only, never the synthetic 2.9 s intro or an offset resume.
      if (name==='start' && !this.loop && this.buffer?.duration>=2.905 &&
          this.buffer.duration<2.96 && args[1]===0 && args[2]===this.buffer.duration)
        collapses.push(this.buffer);
      return original.apply(this,args);
    };
  }
}
window.hear=async key=>{
  if (!window.AudioBufferSourceNode) return;
  const wanted={ARMY:74.64,NAVY:79.65,'AIR FORCE':79.54,FINAL:87.955,mid:114.96,boss:107.49,anthem:79}[key];
  for(let j=0;j<500;j++) {
    if (Math.abs(cues.at(-1)?.d-wanted)<.095) return;
    await new Promise(r=>setTimeout(r,12));
  }
  throw Error('Missing music '+key+' '+JSON.stringify(cues));
};
const nativeFrame = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = fn => {
  if (fn.name === 'mainLoop') window.frame = fn;
  else return nativeFrame(fn);
};
let clock = 0;
window.tick = (count=1) => {
  for (let i=0;i<count;i++) frame(++clock*1000/60);
};
window.artReady = (...keys) => Promise.all(keys.map(key=>new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('Image load timeout '+key)),12000);
  IronGame.Stages.onArtReady(key,image=>{clearTimeout(timeout);resolve(image.width);});
})));
window.readSave = () => JSON.parse(localStorage.getItem('ironman_swarm_save_v1'));
"""

LEGACY = """
localStorage.setItem('ironman_swarm_save_v1', JSON.stringify({
  credits:1000, bestTime:92, bestKills:81, bestScore:12700, selectedSuit:'interceptor',
  muted:true, unlockedSuits:{patriot:true}, upgrades:{damage:2,magnet:2},
  records:{gojo:{total:430}}
}));
"""


def check_loading(browser,url):
    page=browser.new_page(viewport={'width':360,'height':640},has_touch=True)
    page.set_default_timeout(18000)
    page.add_init_script(INIT)
    held=[]
    page.route('**/js/samples.js*',lambda route:held.append(route))
    page.goto(url,wait_until='commit')
    page.wait_for_selector('#loading')
    assert page.locator('#lobby').get_attribute('inert') is not None
    while not held:
        page.wait_for_timeout(10)
    held.pop().continue_()
    page.wait_for_selector('#loading',state='hidden')
    page.unroute('**/js/samples.js*')
    page.route('**/techniques.webp*',lambda route:held.append(route))
    page.tap('#btn-pilot-confirm')
    page.tap('#btn-start-game')
    page.wait_for_function("document.querySelector('#load-bar').value>=90")
    page.tap('#btn-load-back')
    held.pop().continue_()
    page.wait_for_load_state('load')
    assert page.evaluate("IronGame.Game.getState().mode==='lobby' && !readSave().sortie")
    page.unroute('**/techniques.webp*')
    # The cancelled request completed with a valid image. Firefox and
    # WebKit may reuse its decoded bitmap without issuing a new request.
    # Isolate the corrupt response so the test always exercises Retry.
    pristine=page.evaluate("IronGame.Stages.paths.techniques")
    page.evaluate("IronGame.Stages.paths.techniques+='&test=corrupt'")
    page.route('**/techniques.webp*test=corrupt',lambda r:r.fulfill(content_type='image/webp',body=b'bad'),times=1)
    page.tap('#btn-start-game')
    page.wait_for_selector('#btn-load-retry')
    assert page.evaluate("IronGame.Game.getState().mode==='loading' && !readSave().sortie")
    page.evaluate("url=>{IronGame.Stages.paths.techniques=url}",pristine)
    page.tap('#btn-load-retry')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden")
    assert page.evaluate("readSave().sortie===1 && !IronGame.Game.getState().time")
    page.close()


def check_ui(page, url):
    errors = []
    page.on("console", lambda msg: errors.append(msg.text) if msg.type=="error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.add_init_script(INIT)
    page.goto(url)
    run = page.evaluate
    assert run("document.documentElement.lang==='en-US' && !titleStarts")
    assert run("!/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(document.body.innerText)")
    assert run("document.querySelector('.sky img').naturalWidth>500 && document.querySelector('h1 svg').clientWidth>240")
    assert page.locator('#btn-pilot-confirm').is_visible() and page.locator('#btn-start-game').is_hidden()
    source=page.locator('a.source-zip')
    assert source.is_visible() and source.get_attribute('target')=='_blank'
    assert source.get_attribute('href')=='https://codeload.github.com/kohkunyoung/iron-man-swarm-survival/zip/refs/heads/main'
    page.tap('#btn-pilot-confirm')
    page.tap('[data-stage="1"]')
    assert run("readSave().selectedStage===1")
    if run('!!window.AudioBufferSourceNode'):
        page.wait_for_function('titleStarts===1')
    page.wait_for_function("document.getElementById('mission-globe').dataset.ready==='true'")
    run("tick(70)")
    assert run("IronGame.Globe.position().code==='USA' && IronGame.Globe.position().done")
    assert run("Object.keys(IronGame.Samples).every(k=>!['finger','blade','yasakani','red','violet','azure','domain'].includes(k))")
    run(LEGACY)
    page.reload()
    run("artReady('yasakani','usa_units',...Object.keys(IronGame.Data.SUITS).map(id=>id+'Flight'))")
    run("""() => {
      const {Stages,Data}=IronGame;
      for (const art of ['yasakani','usa_units']) {
        const sheet=Stages.hull(art);
        const c=document.createElement('canvas');c.width=c.height=1254;
        const g=c.getContext('2d');g.drawImage(sheet,0,0);
        if (g.getImageData(2,2,1,1).data[3]>3 || sheet.width!==1254) throw Error('Sprite transparency '+art);
      }
      for (const id of Object.keys(Data.SUITS)) {
        const sheet=Stages.hull(id+'Flight');
        if (sheet.width!==(Data.SUITS[id].tech?1056:528) || sheet.height!==264) throw Error('비행 시트 크기');
        const canvas=document.createElement('canvas');
        canvas.width=264;canvas.height=264;
        const g=canvas.getContext('2d',{willReadFrequently:true});
        for (let x=0;x<sheet.width;x+=264) {
          g.clearRect(0,0,264,264);
          g.drawImage(sheet,x,0,264,264,0,0,264,264);
          const alpha=(x,y)=>g.getImageData(x,y,1,1).data[3];
          if (alpha(132,132)<220 || alpha(0,0)) throw Error('후면 비행 정렬 '+id);
        }
      }
    }""")
    assert run("readSave().records.gojo.total===430 && readSave().bestScore===12700")
    assert run("readSave().credits===1000 && readSave().upgrades.damage===2 && readSave().muted")
    assert page.locator('#suit-index button').count() == run('Object.keys(IronGame.Data.PILOTS).length') == 7
    assert page.locator('#stage-index button').count() == 43
    assert page.locator('#suit-index button[aria-pressed=true]').inner_text().find("KIZARU") >= 0
    for w, h in [(320, 568), (390, 844), (1280, 720), (360, 640)]:
        page.set_viewport_size({"width": w, "height": h})
        assert run("document.body.scrollWidth<=innerWidth+1")
        assert run("document.querySelector('#btn-pilot-confirm').getBoundingClientRect().bottom<=innerHeight")
        assert source.evaluate("el=>el.getBoundingClientRect().bottom<=innerHeight+1 && el.clientHeight>=44")
        page.tap('#btn-pilot-confirm')
        assert run("document.querySelector('#btn-review').getBoundingClientRect().bottom<=innerHeight")
        page.tap('#btn-change-pilot')
    assert run('''() => [...document.querySelectorAll('#stage-index button')].every((card,i)=>{
      const stars=IronGame.Data.CHAPTERS[i].stars;
      return card.querySelector('.flag') && card.querySelectorAll('.rating g').length===5 &&
        card.querySelectorAll('.rating g[fill="#ffdb55"]').length===Math.floor(stars) &&
        card.querySelectorAll('.rating g svg[width="10"][overflow="hidden"]').length===2*(stars%1) &&
        stars>=1 && stars<=5 && card.getAttribute('aria-label').includes(stars+' out of 5');
    })''')
    assert page.locator('.card .seal').count()==6 and page.locator('.stage-btn .seal').count()==42
    page.tap('#pilot-next')
    assert page.locator('#btn-pilot-confirm').is_disabled()
    page.locator('#suit-index [aria-pressed=true]').focus()
    page.keyboard.press('Enter')
    assert page.locator('#mission-step').is_hidden()
    page.tap('#pilot-prev')
    for row in ['#suit-index', '#stage-index']:
        if row=='#stage-index': page.tap('#btn-pilot-confirm');page.tap('#stage-prev')
        assert run("id=>{const el=document.querySelector(id);return el.scrollWidth>el.clientWidth}",row)
        box=page.locator(row).bounding_box()
        x, y = box['x']+box['width']*.68, box['y']+box['height']*.5
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x-84,y,steps=6)
        page.mouse.up()
        assert run("id=>document.querySelector(id).children[1].getAttribute('aria-pressed')==='true'",row),(row,run("row=>document.querySelector(row+' [aria-pressed=true]').dataset",row))
        page.locator(row+' button[aria-pressed=true]').focus()
        page.keyboard.press("ArrowLeft")
        assert run("id=>document.querySelector(id).children[0].getAttribute('aria-pressed')==='true'",row)
    # A real touch transfers implicit pointer capture from the pressed card to its row.
    if page.context.browser.browser_type.name == 'chromium':
        cdp=page.context.new_cdp_session(page)
        page.tap('#btn-change-pilot')
        for row,back in [('#suit-index','#pilot-prev'),('#stage-index','#stage-prev')]:
            if row=='#stage-index': page.tap('#btn-pilot-confirm')
            box=page.locator(row).bounding_box()
            x,y=box['x']+box['width']*.72,box['y']+box['height']*.5
            for i in range(9):
                cdp.send('Input.dispatchTouchEvent', {
                    'type':'touchMove' if i else 'touchStart',
                    'touchPoints':[{'x':x-i*13,'y':y}]
                })
            cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
            assert run("id=>document.querySelector(id).children[1].getAttribute('aria-pressed')==='true'",row)
            # A tap immediately after a swipe must still work.
            page.tap(back)
            assert run("id=>document.querySelector(id).children[0].getAttribute('aria-pressed')==='true'",row)
        cdp.detach()
    page.tap('#stage-next')
    assert run('readSave().selectedStage===1')
    page.tap('#stage-prev')
    assert page.get_by_text("Field Guide",exact=True).count()==0
    page.tap("#btn-missions")
    directory=page.locator('.mission-entry')
    assert directory.count()==43 and directory.locator('.flag.extra').count()==36
    for query, code in [('European Union','EUR'),('Israel','ISR'),('Japan','JPN'),('United States','USA')]:
        page.fill('#mission-search',query)
        assert directory.count()==1 and code in directory.first.inner_text()
    page.fill('#mission-search','Not a country')
    assert not directory.count()
    page.tap('#btn-close-country')
    assert page.locator('#country-modal').is_hidden()
    # 미국 첫 출격에서 실제 네 구간을 순회해 컷인과 사운드의 일시정지/재개를 확인한다.
    page.tap('#stage-index button[data-stage="1"]')
    assert 'United States' in page.locator('#stage-index [aria-pressed=true]').get_attribute('aria-label')
    lobby=page.locator('#lobby').inner_text().upper()
    assert all(text not in lobby for text in ['SHOT','ULTIMATE','BOSSES','FINAL','F-47'])
    assert run("new Set([...document.querySelectorAll('.stage-btn strong')].map(e=>getComputedStyle(e).color)).size===6")
    colors=set()
    for hp in [235750,353625,471500]:
        assert run('''() => {
          const c=IronGame.Campaign, trial=c.start(readSave());
          return c.spawnBoss(trial,'usa_f47').parts[3].hp;
        }''')==hp
        colors.add(run("getComputedStyle(document.querySelector('#btn-difficulty')).color"))
        page.tap('#btn-difficulty')
    assert len(colors)==3 and run("readSave().difficulty==='standard'")
    assert run("titleStarts===0")
    page.tap('#btn-sound')
    page.locator('#title-volume').fill('44')
    assert run("readSave().music===44 && document.querySelector('#music-level').value==='44'")
    if run('!!window.AudioBufferSourceNode'):
        page.wait_for_function('titleStarts===1')
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run('titleStops===titleStarts')
    run("""async () => {
      window.s=IronGame.Game.getState();
      const {Data:D,Campaign:C,Renderer:R}=IronGame;
      const draw=()=>R.renderGame(s);
      const fly=async name=>{
        const f=s.passage, p=s.player, {Passage:F,Tactics:T}=IronGame;
        if (!f || f.id!==name || s.phase!==(name==='reentry'?'reentry':'passage') || s.mission || s.settlements || s.boss) throw Error('Flight start '+name);
        const {lives,power,misses}=s;
        const ctx=document.querySelector('#game-canvas').getContext('2d');
        const thumb=document.createElement('canvas');thumb.width=24;thumb.height=32;
        const small=thumb.getContext('2d',{willReadFrequently:true});
        const checkPlate=()=>{
          if(ctx.globalAlpha!==1 || ctx.globalCompositeOperation!=='source-over' || ctx.getTransform().d!==1)
            throw Error('Canvas state '+name);
          small.drawImage(ctx.canvas,0,0,thumb.width,thumb.height);
          const data=small.getImageData(0,0,thumb.width,thumb.height).data;
          let lit=0;
          for (let i=0;i<data.length;i+=4) if (data[i]+data[i+1]+data[i+2]>65) lit++;
          if (lit<54 || new Set(new Uint32Array(data.buffer)).size<60)
            throw Error('Empty view '+name+' '+f.age+' '+lit);
        };
        await artReady('usa_signal','usa_clouds',f.next.chart,...[
           ['usa_shores','usa_ocean','outlet'],[],['usa_towers'],['usa_starship','usa_launch',f.orbit||'usa_x37b']][s.encounter]);
        const seconds=s.elapsed;
        for(let j=0;s.passage && j<254;j++) {
          if (j===6) {
            tick();
            const panel=document.querySelector('#flight-brief');
            if (!panel.offsetWidth || panel.dataset.route!==name || !document.querySelector('#flight-instruction').innerText ||
                 [...document.querySelectorAll('#flight-controls .action')].some(b=>b.offsetWidth))
              throw Error('Piloting controls '+name);
            if (!/^[0-9]{2}:[0-9]{2}$/.test(document.querySelector('#hud-stage').textContent)) throw Error('Local time');
          }
          if (j===68 && name==='orbit') {
            const age=f.age,sp=s.sp;
            document.querySelector('#btn-pause').click();tick(4);
            if(f.age!==age || s.sp!==sp || !document.querySelector('#pause-loadout').textContent.includes('hatch'))
              throw Error('Midair pause');
            document.querySelector('#btn-resume').click();
            await hear('FINAL');
          }
          const a=f.age;
          const h=D.HEIGHT, w=D.WIDTH;
          let x=w*.5, y=h*.74;
          if(name==='reentry') x=w*(f.bands.find(b=>!b.resolved)?.gap??.5);
          if(name==='inlet') x=w*(f.gates.find(n=>!n.resolved)?.u??.5);
          if(name==='pursuit') x=F.wake(f,y).x;
          if(name==='lights') x=w*((f.spots.find(n=>!n.resolved)?.u??.5)<.5?.87:.13);
          if(name==='orbit') {
            const v=F.ship(s);
            if(a<2.8){x=v.port.x;y=v.port.y;}
            else if(a>=12.53) x=F.satellite(f).x;
            else {const n=f.rocks.find(n=>!n.resolved);x=w*(n && n.u<.5?.79:.21);}
          }
          if (a<17.38) T.move(s,Math.max(-35,Math.min(35,x-p.x)),Math.max(-42,Math.min(42,y-p.y)));
          C.advance(s,.1);
          if(!(j%3) || !s.passage || Math.abs(a-f.seconds)<.2) {draw();checkPlate();}
          if (s.phase==='depart' || s.mission || s.settlements) throw Error('Unexpected transfer menu '+name);
        }
        if(s.phase!=='wave' || s.elapsed-seconds<f.seconds-1 || s.chart!==(name==='orbit'?'usa_terminator':f.next.chart) ||
            s.power<power || s.lives!==lives || s.misses!==misses || !f.count ||
            s.traces.at(-1)?.id!==name || s.player.safe<=0) throw Error('Unfinished flight '+name);
        if (name==='orbit' && (!f.linked || !f.staging || !f.join || !s.space || s.aloft || s.traces.length!==4))
          throw Error('Launch sequence');
        tick();
        if (document.querySelector('#flight-brief').offsetWidth || !document.querySelector('#btn-skill-1').offsetWidth)
          throw Error('Controls not restored');
      };
      const midFlight=async (raid=null) => {
        const id=raid?.id||s.sector.midboss;
        if(raid) await artReady(id,'usa_bomb','usa_motion','usa_impact','usa_estuary');
        C.advance(s,(raid?.at??s.sector.midAt)-s.clock+1.58);tick();
        await hear('mid');
        if (s.phase!=='approach' || s.waveSeed!==id || !printed.has(D.BOSSES[id].name)) throw Error('Midboss '+id);
        C.advance(s,s.arrival.duration-s.clock+2.35);tick();
        if (!s.boss?.mid || s.boss.def.id!==id || !s.boss.attack) throw Error('Midboss combat '+id);
        // Freeze only player damage while waiting for a valid precision
        // strike. Random first moves can include an entire cloak cycle.
        if (id==='usa_raptor_mid') {s.player.safe=12;s.fire=12;s.ray=null;}
        for (let i=0;i<80 && s.boss.cloak;i++) C.advance(s,.09);
        const core=s.boss.parts[3];
        IronGame.Tactics.hit(s,core,core.max);
        if (id==='usa_raptor_mid') {
          await artReady('kizaruReaction','yasakani','kizaruFlight');
          for (const dt of [.18,.42,.52,.39,.54,.24]) { C.advance(s,dt);draw(); }
          if (!D.reversed(s) || !printed.has('CHECK SIX')) throw Error('Rear ambush '+JSON.stringify([s.phase,s.boss?.attack,s.boss?.exposed,s.boss?.breakAway,s.boss?.turnCut?.age,s.boss?.cloak?.age,core.hp,s.ultimateTime,s.skills.length,printed.has('CHECK SIX')])) ;
          const ctx=document.querySelector('#game-canvas').getContext('2d');
          const sprite=IronGame.Stages.hull('kizaruFlight'), original=ctx.drawImage;
          let rotated=false;
          ctx.drawImage=function(image,...args) {
            if (image===sprite && args[0]===264) {
              const m=this.getTransform();
              rotated=m.a===-1 && m.d===-1;
            }
            return original.call(this,image,...args);
          };
          try {draw();} finally {ctx.drawImage=original;}
          if (!rotated) throw Error('Rear ambush flight sprite must face down');
          if (ctx.getTransform().d!==1) throw Error('Upside-down HUD');
          C.advance(s,1.3);draw();
        }
        IronGame.Tactics.hit(s,core,core.max);
        C.advance(s,.48);draw();
        C.advance(s,1.16);tick();
        if(id==='usa_fury') await fly('orbit');
        if(s.phase!=='wave' || !s.midDefeated || D.reversed(s)) throw Error('Midboss exit '+id);
        if(raid && (s.clock<raid.at || s.clock>raid.at+.3 || s.enemies.some(e=>e.interceptor))) throw Error('Resume after '+id);
        s.player.safe=60;
        await hear(s.sector.title);
      };
      for (const id of ['usa_abrams','usa_ford','usa_raider']) {
        await hear(s.sector.title);
        await artReady(s.sector.art,s.sector.midboss,id,'battery','usa_units','combat','elements','badges');
        if (id==='usa_ford') await artReady('outlet','usa_ocean','usa_deck','foam','fordGun','n3','n5','n12','usa_burke');
        if (id==='usa_raider') await artReady('usa_bomb','usa_impact');
        s.player.safe=120;
        C.advance(s,.6); tick();
        if (id==='usa_ford') {
          C.advance(s,1.4);draw();
          if(!s.enemies.some(e=>e.model==='tender') || s.enemies.some(e=>!e.ground)) throw Error('Harbor convoy');
          C.advance(s,4.2);draw();
          if(!s.enemies.some(e=>e.model==='attackSub')) throw Error('Underwater patrol');
          C.advance(s,3.2);draw();
          C.advance(s,2.22);draw();
          C.advance(s,s.sector.midAt-s.clock+1.15);draw();
          tick();
          await hear('mid');
          if (s.phase!=='approach' || s.boss || !printed.has('Virginia-class Submarine')) throw Error('Virginia introduction');
          C.advance(s,1.12);tick();
          C.advance(s,s.arrival.duration-s.clock+.5);tick();
          if (!s.boss?.mid || s.boss.def.id!=='usa_sub' || !printed.has(s.boss.def.name)) throw Error('Sub missing');
          s.boss.deck=['tubes'];
          C.advance(s,2.17);draw();
          if (!s.hazards.some(h=>h.kind==='torpedo' && h.launched)) throw Error('Torpedo missing');
          const c=s.boss.parts[3];
          IronGame.Tactics.hit(s,c,c.max);IronGame.Tactics.hit(s,c,c.max);
          C.advance(s,.64);draw();
          if (s.phase!=='down' || s.falling?.def.id!=='usa_sub') throw Error('Sub sinking');
          C.advance(s,1);draw();s.player.safe=60;await hear(s.sector.title);
          C.advance(s,s.plan.find(e=>e.kind==='airWing').at+.65-s.clock);draw();
          if(!s.enemies.some(e=>e.model==='deck')) throw Error('Flight missing');
        }
        if(id==='usa_abrams') {
          await artReady('usa_apache');
          C.advance(s,s.sector.midAt-s.clock+.72);tick();
          const apache=IronGame.Stages.hull('usa_apache');
          const stage=document.querySelector('#game-canvas').getContext('2d');
          const image=stage.drawImage,fill=stage.fill;
          const alphas=[];
          let blades=0;
          stage.drawImage=function(src,...args) {
            if(src===apache) alphas.push(this.globalAlpha);
            return image.call(this,src,...args);
          };
          stage.fill=function(...args) {
            if (this.fillStyle==='#090516') blades++;
            return fill.call(this,...args);
          };
          draw();
          if (alphas.length || blades<4 || s.boss) throw Error('Shadow must lead the Apache');
          C.advance(s,.74);tick();
          if (!(alphas[0]>0 && alphas[0]<.9)) throw Error('Apache reveal opacity');
          alphas.length=0;
          await hear('mid');
          const name='AH-64D Apache Longbow';
          if (s.phase!=='approach' || s.boss || !printed.has(name) || document.querySelector('#hud-boss').textContent!==name)
            throw Error('Apache arrival');
          C.advance(s,1.1);draw();
          stage.drawImage=image;stage.fill=fill;
          if (alphas[0]!==1 || s.player.safe<=0) throw Error('Apache final pose');
          C.advance(s,s.sector.intro-s.clock+.1);tick();
          if (!s.boss?.mid || s.boss.def.name!==name) throw Error('Apache combat');
          s.fire=6;s.player.safe=10;
          s.boss.deck=['hellfire','rockets'];
          C.advance(s,2.1);draw();
          if (s.hazards.filter(h=>h.kind==='hellfire').length!==2) throw Error('Hellfire lock');
          C.advance(s,.95);draw();
          if (!s.hazards.every(h=>h.launched)) throw Error('Hellfire launch');
          C.advance(s,1.55);draw();
          if (!s.hazards.some(h=>h.kind==='longbow')) throw Error('Rocket lock');
          const c=s.boss.parts[3];
          IronGame.Tactics.hit(s,c,c.max);IronGame.Tactics.hit(s,c,c.max);
          C.advance(s,.48);draw();
          if (s.phase!=='down' || !s.falling || s.defeated.length) throw Error('Apache crash');
          C.advance(s,2.48);draw();await hear(s.sector.title);
          if (s.phase!=='wave' || !s.enemies.length) throw Error('Army reinforcements');
        }
        if (id==='usa_raider') {
          await midFlight();
          await midFlight(s.sector.raids[0]);
          if (s.night!==1) throw Error('Nighthawk before dark');
          await midFlight(s.sector.raids[1]);
        }
        s.player.safe=30;
        C.advance(s,s.waveLength-s.clock+.06);
        if(s.phase!=='approach' || s.boss || s.shots.length) throw Error('No entry '+id);
        C.advance(s,.77);tick();await hear('boss');
        if(id==='usa_raider') {
          const c=D.cover(s.arrival);
          if (c.r*2!==99 || printed.has('SAFE')) throw Error('Cover marker');
          IronGame.Tactics.move(s,c.x-s.player.x,c.y-s.player.y);
        }
        if(id==='usa_abrams') {
          // tick() only advances the simulation. Allow a real audio quantum
          // to elapse before asking the device for a nonzero resume offset.
          await new Promise(resolve=>setTimeout(resolve,180));
          const pause=s.clock;
          document.querySelector('#btn-pause').click();tick(10);
          if (s.clock!==pause) throw Error('Pause');
          document.querySelector('#btn-resume').click();tick();
        }
        for (const seconds of [1.54,2.16,2.74,3.32,3.8,4.68,4.92]) {
          if(seconds>=s.sector.intro) break;
          C.advance(s,seconds-s.clock);draw();
        }
        if(id==='usa_raider' && (!s.arrival.sheltered || printed.has('+1,000'))) throw Error('Cover');
        if (s.clock<s.sector.intro-.4) { C.advance(s,s.sector.intro-s.clock-.4);draw(); }
        C.advance(s,s.sector.intro-s.clock+.06);
        if (s.boss?.def.id!==id) throw Error(id);
        s.fire=10;s.player.safe=30;
        s.boss.deck={usa_abrams:['cannon','triple'],usa_ford:['reactor'],usa_raider:['pincer','ghost']}[id];
        tick();
        if (!printed.has(s.boss.def.name) || document.querySelector('#hud-boss').textContent!==s.boss.def.name)
          throw Error('Missing boss name '+id);
        if (id==='usa_ford') {
          C.advance(s,1.55);tick();
          if (!s.hazards.some(h=>h.kind==='carrier' && !h.fired)) throw Error('Laser warning');
          C.advance(s,1.15);tick();
          if (!s.hazards.some(h=>h.kind==='carrier' && h.fired)) throw Error('Missing reactor beam');
          s.hazards=[];s.boss.deck=['rage'];C.salvo(s,s.boss);
          C.advance(s,1.25);draw();
          if (s.hazards.filter(h=>h.fired && h.kind==='ion').length!==2) throw Error('Twin beams');
          IronGame.Tactics.hit(s,s.boss.parts[0],1e6);
          C.advance(s,.12);draw();
          if(s.hazards.some(h=>h.mount===s.boss.parts[0])) throw Error('Disabled port');
          C.advance(s,.85);draw();
          IronGame.Tactics.hit(s,s.boss.parts[1],1e6);
          C.advance(s,.28);draw();
        }
        if (id!=='usa_ford') {
          const wanted=h=>id==='usa_abrams'?h.direct:h.signature;
          for(let i=0;i<80 && !s.hazards.some(wanted);i++) C.advance(s,.1);
          draw();
          if (!s.hazards.some(h=>wanted(h) && !h.fired)) throw Error('No warning '+id);
          for(let i=0;i<50 && !s.hazards.some(h=>wanted(h) && h.fired);i++) C.advance(s,.06);
          draw();
          if (!s.hazards.some(h=>wanted(h) && h.fired)) throw Error('No active hazard '+id);
          if(id==='usa_raider') {
            if(!s.boss.cloak || !printed.has('SIGNAL LOST')) throw Error('No stealth flight');
            // Exercise the actual canvas warning path. A falling Raider
            // bomb must cast a silhouette, with no circular area stroke.
            const tile=document.createElement('canvas');
            tile.width=D.WIDTH;tile.height=D.HEIGHT;
            const pen=tile.getContext('2d'),original=pen.arc;
            const air=s.hazards.find(h=>h.kind==='bomb' && !h.fired);
            if(!air || !s.effects.some(f=>f.kind==='raidImpact')) throw Error('Missing raid or impact');
            pen.arc=function(x,y,r,...args) {
              if(r>=air.radius*.72) throw Error('Circular bomb warning');
              return original.call(this,x,y,r,...args);
            };
            for(const reduced of [true,false]) {
              let shadows=0;
              const shade=art=>{if(art===IronGame.Stages.hull('usa_bomb')) shadows++};
              const sample={...air,warn:.34};
              IronGame.USScenes.signatures(pen,{...s,reduced,hazards:[sample]},shade);
              IronGame.USScenes.signatures(pen,{...s,reduced,hazards:[
                {...sample,kind:'carpet',full:true,flight:.76,fragments:9}]},shade);
              IronGame.USScenes.payload(pen,{...sample,source:s.boss.parts[3],kind:'intercept',
                travel:0,bayBomb:true,ordnance:true,bend:0,arc:0,flight:.68},reduced,true,shade);
              const hit={...sample,warn:0,fired:true,life:.18};
              IronGame.USScenes.signatures(pen,{...s,reduced,hazards:[
                hit,{...hit,kind:'carpet',full:true,flight:.76,fragments:9}]},shade);
              IronGame.USScenes.payload(pen,{...hit,kind:'intercept',bayBomb:true},reduced,true,shade);
              if(shadows!==3 || !pen.getTransform().isIdentity || pen.globalAlpha!==1)
                throw Error('Raider bomb silhouette or canvas state');
            }
            C.advance(s,3.02-s.boss.cloak.age);draw();
            if(!s.boss.cloak || !printed.has('RADAR CONTACT')) throw Error('No reentry');
            C.advance(s,.82);draw();
            if(s.boss.cloak) throw Error('Still cloaked');
          }
        }
        const c=s.boss.parts[3];
        IronGame.Tactics.hit(s,c,c.max);
        IronGame.Tactics.hit(s,c,c.max);
        for (const t of [.05,.76,.82,.36,1.06]) { C.advance(s,t);tick(); }
        await fly(['inlet','pursuit','lights'][s.encounter]);
      }
      await artReady('usa_sky','usa_f47','usa_f47_escort','usa_fury','elements','kizaruReaction');await hear('FINAL');
      s.player.safe=120;IronGame.Campaign.advance(s,.6);tick();
      if (['ARMY','NAVY','AIR FORCE','FINAL'].some(t=>printed.has(t))) throw Error('Unwanted chapter titles');
      if(s.chart!=='usa_cape' || s.night!==1) throw Error('Missed Cape');
      await midFlight();
      await artReady('usa_orbitals','usa_x37b','usa_terminator',s.space.next.chart);
      const craft=new Set(),next=s.space.next;
      s.fire=30;
      let link=false;
      while(s.space && s.phase==='wave') {
        C.advance(s,.16);draw();
        for(const e of s.enemies) craft.add(e.orbital);
        if(s.hazards.some(h=>h.a && h.fired)) link=true;
      }
      if(craft.size!==4 || !link || s.waveSeed!=='usa_x37b') throw Error('Orbital screen '+[...craft]);
      C.advance(s,1.77);tick();await hear('mid');
      if(s.phase!=='approach' || !printed.has('X-37B')) throw Error('Spaceplane entry');
      C.advance(s,s.arrival.duration-s.clock+.05);tick();
      s.fire=0;s.player.safe=40;
      const x=s.boss;
      if(!x.def.orbital) throw Error('No orbiter');
      x.deck=['gate'];
      C.advance(s,2.88);tick();
      if(!s.hazards.some(h=>h.fired && h.orbital)) throw Error('No optical payload');
      for(let i=0;i<2;i++) IronGame.Tactics.hit(s,x.parts[3],x.parts[3].max);
      for(const t of [.08,.62,.32,.6]) {C.advance(s,t);draw();}
      await fly('reentry');
      if(s.traces.at(-1).score!==4) throw Error('Reentry path');
      tick();await hear('FINAL');
      if(s.space || s.chart!==next.chart || !s.aloft || s.waveSeed!=='usa_f47') throw Error('Reentry');
      s.player.safe=60;
      C.advance(s,s.waveLength-s.clock+.05);tick();await hear('boss');
    }""")
    assert run("s.phase==='flyby' && !s.boss && s.suit.id==='kizaru'")
    assert page.locator("#btn-ultimate").is_disabled()
    run("IronGame.Campaign.advance(s,1.24);tick()")
    if page.evaluate("!!window.AudioBufferSourceNode"):
        assert run("intros.map(a=>a[0]).join()==='3.2,3.2,3.65,4,2.9,3.65,3.8,5.5,3.2' && intros[1][1]>.75"), run("intros")
        assert run("rotors===1"),run("rotors")
        assert run("crisis>=8 && cues.filter(c=>c.d>100).some(c=>c.offset>0)"),run("cues")
        # The mid-ascent pause restarts the last bed from its saved offset.
        assert run("music.length===12 && music.every((d,i)=>Math.abs(d-[74.64,74.64,79.65,79.65,79.54,79.54,79.54,79.54,87.955,87.955,87.955,87.955][i])<.095)"), run("music")
        page.wait_for_function("() => { tick(); return jetStarts.length>0; }", timeout=5000)
    page.tap("#btn-pause")
    t = run("s.clock")
    run("tick(12)")
    assert run("s.clock") == t
    page.tap("#btn-resume")
    if page.evaluate("!!window.AudioBufferSourceNode"):
        assert abs(run("jetStarts.at(-1)")-t)<.02 and run("jetStops>0")
    for t in [2.2, 2.55, 3.10, 4.74, 5.7]:
        run("t => { IronGame.Campaign.advance(s,t-s.clock);tick() }", t)
        assert run("s.phase==='flyby' && !s.shots.length && !s.bullets.length")
    page.set_viewport_size({"width": 1280, "height": 720})
    run("tick()")
    page.set_viewport_size({"width": 360, "height": 640})
    page.wait_for_function("IronGame.Data.WIDTH < 550")
    run("IronGame.Campaign.advance(s,1.6);tick()")
    assert page.locator('#hud-boss').inner_text()=='F-47' and run("printed.has('F-47')")
    assert run("s.boss.def.id==='usa_f47' && s.boss.width>IronGame.Data.WIDTH*.89 && s.phase==='boss'")
    run('''() => {
      s.player.safe=30;s.fire=15;
      s.boss.deck=['split','pulse','meteor','escort','barrage'];
      const seen=new Set();
      let escorts=false;
      for (let j=0;j<44;j++) {
        if (s.enemies.filter(e=>e.escort47).length===2) escorts=true;
        IronGame.Campaign.advance(s,.25);
        for (const h of s.hazards) if (h.signature) seen.add(h.kind);
        IronGame.Renderer.renderGame(s);
      }
      if (!escorts) throw Error('F-47 escorts');
      if (!['split','pulse','meteor'].every(t=>seen.has(t))) throw Error('F-47 signatures');
      if (['FAULT LINE','DEEP STRIKE','REACTOR LASER','SPLIT SKY','EVENT HORIZON','NIGHTFALL'].some(t=>printed.has(t)))
        throw Error('Attack slogan found');
      const c=s.boss.parts[3];
      IronGame.Tactics.hit(s,c,c.max);IronGame.Tactics.hit(s,c,c.max);
      IronGame.Campaign.advance(s,.78);tick();
    }''')
    if run('!!window.AudioBufferSourceNode'):
        assert run('new Set(crashes).size===4 && collapses.length>=4')
    page.tap("#btn-pause")
    age=run('s.wreck.age')
    run('tick(10)')
    assert run('s.wreck.age')==age
    page.tap('#btn-resume')
    run('IronGame.Campaign.advance(s,1.95);tick()')
    assert run("s.phase==='approach' && !s.wreck && !s.victory && s.defeated.length===4 && !s.settlements")
    assert not page.locator('#hud-boss').inner_text()
    run('''async () => {
      await artReady('usa_af1','usa_clouds','usa_raptor','usa_transmission','usa_hatch');
      const {Campaign:C,Renderer:R,Tactics:T}=IronGame;
      const ctx=document.querySelector('#game-canvas').getContext('2d');
      const face=IronGame.Stages.hull('usa_transmission'),draw=ctx.drawImage;
      const head=IronGame.Stages.hull('usa_hatch');
      let visible=false,hatch=false;
      ctx.drawImage=function(src,...args){
        if(src===head) hatch=true;
        if (src===face) visible=true;
        return draw.call(this,src,...args);
      };
      try {
        for (const t of [.85,1.32,2.48,3.9,4.43,5.53,6.95,8.28,9.88]) {
          visible=hatch=false;
          C.advance(s,t-s.clock);R.renderGame(s);
          if (hatch!==(t===9.88)) throw Error('Hatch or premature reveal '+t);
          if(t<4 && IronGame.Data.commandTime(s)>1.1) throw Error('Too little time for results');
          if (visible!==(t===5.53 || t===6.95)) throw Error('Transmission portrait timing');
          if (s.boss || s.summary || s.victory || s.shots.length) throw Error('Early settlement');
        }
        visible=false;
        R.renderGame({...s,clock:1.95,cutIns:false,arrival:{...s.arrival,duration:2.2}});
        if(visible) throw Error('Portrait shown with cut-ins off');
      } finally {ctx.drawImage=draw;}
      for(const key of ['MISSION CLEAR','PRESIDENT TRUMP ABOARD','MAKE AMERICA','GREAT AGAIN!','REAL FINAL BOSS','Air Force One'])
        if(!printed.has(key)) throw Error('Missing reveal '+key);
      C.advance(s,.45);tick();
      if (s.boss.def.id!=='usa_af1') throw Error('No encore');
      hatch=false;
      ctx.drawImage=function(src,...args){if(src===head)hatch=true;return draw.call(this,src,...args)};
      try {R.renderGame(s);} finally {ctx.drawImage=draw;}
      if(!hatch) throw Error('Head disappeared at handoff');
      await hear('anthem');
      const core=s.boss.parts[3];
      T.hit(s,core,core.max);T.hit(s,core,core.max);
      C.advance(s,3.5);tick();
      if (s.wreck?.rate!==.09 || s.summary) throw Error('Final blast cut short');
      C.advance(s,2.41);tick();
    }''')
    assert run("s.phase==='clear' && !s.wreck && s.defeated.length===5 && s.settlements===1")
    run("IronGame.Campaign.advance(s,3.3);tick(45)")
    assert run("s.mode==='result' && s.victory && s.map.code==='USA' && readSave().records.kizaru.wins===1")
    assert page.locator('#result-title').inner_text()=='USA MISSION CLEAR'
    assert page.locator('.sector-report .leg').count()==4
    assert run("s.splits.every(l=>l.recorded) && s.splits.at(-1).end===Math.floor(s.elapsed*100+1e-6)")
    assert run("Object.values(readSave().sectorBests).some(r=>Object.keys(r).length===4)")
    if run('!!window.AudioBufferSourceNode'):
        assert run('anthems===1 && anthemStops===0'),run('[anthems,anthemStops,cues]')

    assert page.locator('#btn-continue').is_hidden()
    assert page.locator('#btn-loop').count()==0
    page.tap('#btn-retry')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run("IronGame.Game.getState().waveSeed==='usa_abrams'")
    if run('!!window.AudioBufferSourceNode'):
        assert run('anthemStops===1')
    page.tap("#btn-pause")
    page.tap("#btn-pause-lobby")
    page.tap('#btn-sound')
    # Browsing a locked mission must not arm the launch or review buttons.
    page.tap('#btn-pilot-confirm')
    page.tap('#stage-index button[data-stage="4"]')
    assert "Russia" in page.locator('#stage-index [aria-pressed=true]').get_attribute('aria-label')
    assert page.locator('#btn-start-game').is_disabled() and page.locator('#btn-review').is_disabled()
    page.keyboard.press('Enter')
    assert run("IronGame.Game.getState().mode==='lobby' && readSave().selectedStage===1")
    run("document.querySelectorAll('.stage-btn')[1].click()")
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("window.s=IronGame.Game.getState(); tick(3)")
    assert run("s.suit.id==='kizaru' && s.map.code==='USA' && s.lives===3 && s.sp===0 && s.power===1")
    assert page.locator('#hud-lives svg:not(.empty)').count()==3
    for w, h in [(320, 568), (1280, 720), (390, 844), (360, 640)]:
        page.set_viewport_size({"width": w, "height": h})
        assert run("Array.from(document.querySelectorAll('.action')).every(b=>b.scrollWidth<=b.clientWidth+1 && b.scrollHeight<=b.clientHeight+1)")
        assert run("""() => {
          const hearts=document.querySelector('#hud-lives');
          return !hearts.textContent.trim() && [...hearts.children].every(el=>el.clientWidth>=16 && el.clientHeight>0)
            && hearts.getBoundingClientRect().right<=document.querySelector('#hud-boss').getBoundingClientRect().left;
        }""")
        if w==320:
            assert run("""() => {
              const el=document.querySelector('#hud-boss'), prev=el.textContent;
              try {
                return Object.values(IronGame.Data.BOSSES).every(b=>{
                  el.textContent=b.name;
                  return el.scrollWidth<=el.clientWidth+1;
                });
              } finally {el.textContent=prev;}
            }""")
        box = page.locator("#game-canvas").bounding_box()
        assert abs(box["x"]) < 1 and abs(box["width"] - w) < 1, f"양옆 여백 발생: {w}x{h} -> {box}"
    assert run("document.querySelector('#btn-ultimate').getBoundingClientRect().bottom<=innerHeight+1")
    # 트래킹은 손을 댄 위치로 점프하지 않고 프레임 전에도 CSS 픽셀의 변위만큼 움직인다.
    canvas = page.locator("#game-canvas").bounding_box()
    # Resize events are asynchronous on mobile engines. Let the DOM and the
    # simulation agree on the current viewport before sampling the finger.
    run("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))")
    dims = run("[IronGame.Data.WIDTH, IronGame.Data.HEIGHT]")
    start = run("[s.player.x,s.player.y]")
    page.mouse.move(canvas["x"]+34, canvas["y"]+68)
    page.mouse.down()
    assert run("[s.player.x,s.player.y]") == start
    page.mouse.move(canvas["x"]+72, canvas["y"]+36)
    page.mouse.up()
    end = run("[s.player.x,s.player.y]")
    assert abs((end[0]-start[0])*canvas["width"]/dims[0]-38*1.15) < 1.5
    assert abs((end[1]-start[1])*canvas["height"]/dims[1]+32*1.15) < 1.5
    page.keyboard.down("Shift")
    page.keyboard.down("ArrowLeft")
    run("tick(12)")
    page.keyboard.up("ArrowLeft")
    page.keyboard.up("Shift")
    assert abs(end[0]-run("s.player.x")-24.6) < .01
    run("""() => {
      for (const id of ['P','P','P','P',...Array(11).fill('SP')]) IronGame.Tactics.drop(s,id,s.player.x,s.player.y);
      tick(2);
    }""")
    assert run("s.power===5 && s.sp===110 && document.querySelector('#hud-sp').textContent==='110/150 SP'")
    run('''() => {
      window.spCells=()=>{
        const el=document.querySelector('.sp-meter');
        return Math.round(15*parseFloat(getComputedStyle(el,'::before').width)/el.clientWidth);
      };
    }''')
    assert run('spCells()===11')
    assert page.locator(".controls button:visible").count()==4
    run("""() => {
      const {Renderer,Data:D}=IronGame;
      const g=document.querySelector('#game-canvas').getContext('2d');
      s.shots=[];s.fire=0;tick();
      if (s.shots.length!==5 || !s.shots.every((b,i)=>b.vx===0 && b.r===4 && b.x===s.player.x+(i-2)*12)) throw Error('Main gun');
      s.bullets=['aim','cross','fan'].map((kind,i)=>({kind,x:45+i*50,y:180,r:4}));
      Renderer.renderGame(s);
      const rgb=x=>Array.from(g.getImageData(x,180,1,1).data).slice(0,3).join();
      for (const b of s.bullets) {
        if (rgb(b.x)!=='255,255,255' || rgb(b.x+4)!=='255,20,96') throw Error('Threat palette');
      }
      s.bullets=[];
    }""")
    run("artReady('yasakani','sunburst','techniques','flare')")
    # Q has a lit upper shell and a shallow elliptical base. Check its silhouette
    # without letting a moving map, damage label or second skill bias the sample.
    run('''() => {
      const canvas=document.createElement('canvas');
      canvas.width=360;canvas.height=300;
      const g=canvas.getContext('2d');
      const q={id:'strike',impact:{x:180,y:165},radius:105,blast:true,elapsed:.64};
      const alpha=(x,y)=>g.getImageData(x,y,1,1).data[3];
      for (const reduced of [false,true]) {
        g.clearRect(0,0,360,300);
        g.globalAlpha=.8;
        IronGame.Light.skill(g,{...s,reduced},q);
        if (alpha(180,85)<20 || alpha(115,125)<18 || alpha(180,248)>0)
          throw Error('Q hemisphere shape');
        if (Math.abs(g.globalAlpha-.8)>.001 || g.globalCompositeOperation!=='source-over')
          throw Error('Q canvas state');
      }
    }''')
    # The charge faces the viewer and the barrage faces the enemies.
    run('''() => {
      window.poses=new Set();
      const draw=IronGame.Abilities.cinema;
      IronGame.Abilities.cinema=(...args)=>{
        const frame=draw(...args); poses.add(frame.i); return frame;
      };
    }''')
    assert run("document.querySelector('#flight-controls').classList.contains('charged')")
    run("window.frozen=[s.time,s.elapsed,s.sp,s.uses];window.dispatchEvent(new Event('blur'))")
    assert run("s.mode==='paused'")
    page.tap('#btn-resume')
    run('tick(45)')
    page.keyboard.press('KeyQ')
    assert run("printed.has('READY   3') && printed.has('READY   2') && document.querySelector('#btn-skill-1').disabled")
    assert run("JSON.stringify(frozen)===JSON.stringify([s.time,s.elapsed,s.sp,s.uses])")
    run('tick(48)')
    assert run("s.time>frozen[0] && printed.has('READY   1')")
    page.tap("#btn-skill-1")
    assert run('spCells()===10')
    page.tap("#btn-skill-2")
    assert run('spCells()===8')
    run('''() => {
      const {x,y}=s.skills.find(c=>c.id==='support').origin;
      window.testCuts=[101,-108].map(d=>({x:x+d,y:y-62,kind:'aim',vx:0,vy:0,r:4}));
      s.bullets.push(...testCuts);
    }''')
    run("tick(22)")
    assert run("!s.bullets.includes(testCuts[0]) && s.bullets.includes(testCuts[1]) && s.effects.some(f=>f.kind==='shear')")
    assert "Cuts through red bullets" in page.locator('#btn-skill-2').get_attribute('aria-label')
    assert run("s.uses===2 && s.skills.length===2 && s.skills[0].blast && s.skills[1].angle>0")
    assert page.locator('.controls button:visible b').all_text_contents()==['Q','W','E','Ult']
    assert page.locator('.controls button:visible small').all_text_contents()==['10 SP','20 SP','30 SP','40 SP']
    run("s.bullets.push({x:70,y:10,vx:0,vy:10,r:4})")
    page.tap("#btn-ultimate")
    assert run("!s.bullets.length && s.sp===40 && spCells()===4 && s.player.safe>=3")
    run("tick(20)")
    page.tap("#btn-pause")
    delta = run("s.time")
    run("tick(30)")
    assert run("s.time") == delta and run("s.mode==='paused'")
    page.locator('#fx-opacity').fill('55')
    page.locator('#sfx-level').fill('73')
    page.tap("#btn-resume")
    assert run("!s.ultimateShots && s.ultimateTime>2 && !s.cutin")
    run("tick(64)")
    assert run("!printed.has('YASAKANI NO MAGATAMA') && poses.size===6 && IronGame.Abilities.cinema(s).i===5")
    assert run("s.ultimateShots>0 && s.ultimateShots<250 && s.shots.some(b=>b.kind==='star') && s.shots.every(b=>b.vy<0)")
    run("tick(116)")
    assert run("s.ultimateShots===250 && !s.ultimateTime")
    page.tap('#btn-pause')
    page.uncheck("#cinema-enabled")
    page.tap('#btn-resume')
    page.keyboard.press("Space")
    assert run("s.uses===4 && s.ultimateTime>0 && !s.cutin")
    run("""() => {
      tick(221);
      for (let power=6;power<=10;power++) {
        IronGame.Tactics.drop(s,'P',s.player.x,s.player.y);
        tick(2);
        const hud=power===10?'MAX 10':'PWR '+power;
        if (s.power!==power || !!s.ray!==(power===10) || document.querySelector('#hud-power').textContent!==hud)
          throw Error('Homing HUD '+power);
      }
      s.player.safe=0;
      s.bullets=[{x:s.player.x+20,y:s.player.y,vx:0,vy:0,r:4}];
      const grazes=s.grazes; tick(2);
      if (s.grazes!==grazes+1) throw Error('그레이즈 중복');
      s.bullets.push({x:s.player.x,y:s.player.y,vx:0,vy:0,r:4});
      tick();
    }""")
    assert run("s.lives===2 && s.power===9 && s.hitStop.fall")
    run("tick(60)")
    assert run("s.player.descent>0 && !s.hitStop")
    run("tick(28)")
    assert run("s.player.shield>2.9 && !printed.has('INVINCIBLE  3')")
    run("""() => {
      const ctx=document.querySelector('#game-canvas').getContext('2d');
      const shield=s.player.shield;
      const sample=t=>{
        s.player.shield=t; IronGame.Renderer.renderGame(s);
        return ctx.getImageData(s.player.x-13,s.player.y-20,26,40).data;
      };
      const a=sample(3),b=sample(2.75);
      sample(shield);
      if(a.filter((v,i)=>Math.abs(v-b[i])>35).length<70) throw Error('Missing revival shimmer');
    }""")
    run("""() => {
      const b=IronGame.Campaign.spawnBoss(s);
      b.age=1.2; IronGame.Campaign.locate(b);
      const part=b.parts[0]; part.hp=1; IronGame.Tactics.hit(s,b.parts[2],b.parts[2].hp);
      s.shots=[]; s.enemies=[];
      s.player.x=part.x; s.player.entry=0;
      tick(42);
      if(!part.dead || b.parts[1].dead || !s.items.some(i=>i.id==='SP')) throw Error('위치 사격 누락');
    }""")
    page.keyboard.press("Escape")
    page.tap("#btn-pause-lobby")
    page.reload()
    assert run("readSave().opacity===55 && readSave().sfx===73 && !readSave().cutIns")
    assert run("readSave().bestKills>=81 && readSave().bestTime>=92")
    page.tap('#btn-pilot-confirm')
    page.tap("#btn-start-game")
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("window.s=IronGame.Game.getState(); tick(2)")
    assert run("!s.sp && !s.boss && !s.uses && !s.ultimateTime && !s.skills.length")
    run("""() => {
      for(let i=0;i<4;i++){
        s.player.safe=0;
        s.bullets=[{x:s.player.x,y:s.player.y,vx:0,vy:0,r:4}];
        tick();
        const hearts=document.querySelector('#hud-lives');
        if(hearts.children.length!==3 || s.lives!==Math.max(0,2-i) ||
           [...hearts.children].some((el,n)=>el.classList.contains('empty')!==(n>=s.lives)) ||
           hearts.getAttribute('aria-label')!==s.lives+(s.lives===1?' extra life':' extra lives'))
          throw Error('Reserve hearts out of sync');
        if(i<3) tick(87);
      }
      if (!s.hitStop?.terminal || s.sp!==150 || s.mode!=='playing') throw Error('Missing death animation or re-entry SP');
      tick(54);
    }""")
    assert page.locator("#result-title").inner_text() == "GAME OVER"
    page.tap("#btn-continue")
    assert page.locator('#hud-lives svg:not(.empty)').count()==3
    assert run("s===IronGame.Game.getState() && s.mode==='playing' && s.continues===1 && s.lives===3 && s.player.safe>2 && s.sp===150 && s.player.descent>0")
    run("tick(37);s.lives=0;s.player.safe=0;s.bullets=[{x:s.player.x,y:s.player.y,vx:0,vy:0,r:4}];tick(55)")
    page.tap("#btn-retry")
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run("IronGame.Game.getState().lives===3")
    assert page.locator('#hud-lives svg:not(.empty)').count()==3
    page.keyboard.press('Escape')
    page.tap('#btn-pause-lobby')
    return errors


def check_review(browser, url):
    """Touch controls, player-only disarm, US image loading and review isolation."""
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.set_default_timeout(20000)
    errors,delayed=[],[]
    requested=set()
    page.on("request",lambda r:requested.add(r.url.split("?")[0]))
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    page.add_init_script(INIT)
    block_map=True
    def load_map(route):
        if block_map:
            delayed.append(route)
        else:
            route.continue_()
    page.route("**/usa.webp*",load_map)
    for key in ['usa_f117','usa_valkyrie','usa_hornet','usa_cargo','usa_units','usa_abrams']:
        page.route("**/"+key+".webp*",load_map)
    page.goto(url,wait_until='domcontentloaded')
    run=page.evaluate
    run("artReady('runway','kizaruFlight')")
    page.tap('#btn-pilot-confirm')
    page.tap('[data-stage="1"]')
    page.tap('#btn-speed')
    page.tap('#btn-start-game')
    page.wait_for_function("document.querySelector('#load-bar').value>0")
    assert run("tick(48);document.querySelector('#btn-start-game').click();IronGame.Game.getState().mode==='loading' && !IronGame.Game.safeLobby() && !readSave().sortie")
    assert page.locator('#loading').is_visible() and page.locator('#battle').is_hidden()
    assert run("document.querySelector('#load-bar').value<100")
    block_map=False
    for request in delayed[:]:
        if request.request.url.split('?')[0].endswith('/usa.webp'):
            request.continue_()
            delayed.remove(request)
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("""() => {
      window.s=IronGame.Game.getState(); window.C=IronGame.Campaign;
      window.R=IronGame.Renderer;
      window.terrain=()=>{
        const a=document.querySelector('#game-canvas').getContext('2d').getImageData(20,120,72,65);
        return new Set(new Uint32Array(a.data.buffer)).size;
      };
      tick(48);
    }""")
    assert delayed and run("IronGame.Stages.hull('usa') && s.suit.id==='kizaru' && s.map.code==='USA'")
    assert run("terrain()>130 && s.pace===1.25 && Math.abs(s.time-1)<.01 && s.shots.length>0")
    # Hold real downloads open. Reserve sprites must render from the actual
    # silhouettes, then relinquish their cache entries when originals arrive.
    run("""() => {
      const stages=IronGame.Stages;
      window.keysUnderTest=['usa_f117','usa_valkyrie','usa_hornet','usa_cargo','usa_units','usa_abrams'];
      window.previewArt=keysUnderTest.map(k=>stages.hull(k));
      if (!previewArt.every(img=>img instanceof HTMLCanvasElement)) throw Error('Missing reserve sprite');
      window.renderFlight=()=>{
        const canvas=document.querySelector('#game-canvas'),ctx=canvas.getContext('2d');
        const original=ctx.drawImage,tiles=[];
        const enemies=['f117','valkyrie','hornet','cargo','m113'].map((model,i)=>({
          model,x:52+i*74,y:190,age:1,kind:i===3?'supply':'fighter',cargo:'P',fire:1
        }));
        ctx.drawImage=function(image,...args) {
          if (image instanceof HTMLCanvasElement && [128,112,100,166,74].includes(image.width) &&
              args.length===4 && args[2]===image.width/2) tiles.push(image);
          return original.call(this,image,...args);
        };
        try { R.renderGame({...s,enemies}); } finally { ctx.drawImage=original; }
        if (new Set(tiles).size!==5) throw Error('Lost aircraft or armor '+tiles.length);
        return tiles;
      };
      window.previewTiles=renderFlight();
      window.abramsReady=false;
      stages.onArtReady('usa_abrams',()=>window.abramsReady=true);
      if(abramsReady) throw Error('Preview treated as original');
    }""")
    # Block only the first sortie. Selecting another country evicts USA art
    # and the return flight may make a fresh request even in the same session.
    block_map=False
    for request in delayed:
        request.continue_()
    run("artReady('usa',...keysUnderTest)")
    assert run("""abramsReady && keysUnderTest.every((k,i)=>{
      const full=IronGame.Stages.hull(k), before=previewArt[i];
      return full!==before && full.width===before.width && full.height===before.height;
    }) && renderFlight().every(tile=>!previewTiles.includes(tile))""")
    run("tick()")
    assert run("terrain()>180 && !s.review && !document.querySelector('#flight-controls').hidden")
    page.tap('#btn-pause')
    page.tap('#btn-pause-speed')
    assert run("s.pace===1.5 && readSave().pace===1.5")
    page.tap('#btn-resume')
    run("window.before=s.time;tick(40)")
    assert run("Math.abs(s.time-before-1)<.01")
    # Fire the P10 beam. The hit marker, floating amount and recorded loss
    # should all agree, with the boss health still hidden.
    run("""() => {
      s.player.safe=100;s.enemies=[];s.power=10;s.shots=[];s.fire=0;
      const b=C.spawnBoss(s);b.age=1.15;C.locate(b);
      for(let frame=0;frame<60 && !b.hit;frame++) tick();
      if(!b.hit || !b.contact || [...printed].some(name=>/^[−-][0-9]/.test(name)) || !printed.has(Math.round(b.hit.amount).toLocaleString('en-US')))
        throw Error('No hit feedback');
      const delta=b.parts.reduce((n,o)=>n+o.max-o.hp,0);
      if(Math.abs(delta-b.hit.amount)>.01) throw Error('Damage mismatch');
    }""")
    if run('!!window.AudioBufferSourceNode'):
        assert run("s.ray && beamStarts===1 && beamStops===0")
        run("s.power=10;tick(22)")
        assert run("s.ray && beamStarts===1 && beamStops===0")
        page.tap('#btn-pause')
        assert run("beamStops===1")
        page.tap('#btn-resume')
        run("tick(2)")
        assert run("beamStarts===2")
        run("s.sp=150; IronGame.Abilities.use(s,3);tick(2)")
        assert run("!s.ray && beamStops===2")
        run("tick(125)")
        assert run("s.ray && beamStarts===3")
        run("IronGame.Audio.setMuted(true);tick(2)")
        assert run("beamStarts===3 && beamStops===3")
        run("IronGame.Audio.setMuted(false);tick(2)")
        assert run("beamStarts===4")
    page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
    assert run("beamStarts===beamStops")
    # With a cold cache, the next map must be requested
    # during the Abrams duel, well before the first Navy frame.
    assert url+'art/usa_harbor.webp' in requested
    page.tap('#btn-missions')
    assert page.locator('.mission-entry:disabled .seal').count()==42
    page.fill('#mission-search','USA')
    page.tap('.mission-entry:enabled')
    saved=run('readSave()')
    page.tap('#btn-review')
    assert page.locator('#btn-review-pace').inner_text()=='2×'
    page.tap('#review-branch button:nth-child(4)')
    assert page.locator('#review-parts .flight strong').all_text_contents()==['Starship','Reentry']
    assert page.locator('#review-parts strong').all_text_contents()[3:5]==['Low Earth Orbit','X-37B']
    page.locator('#review-parts .flight').first.tap()
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run("s=IronGame.Game.getState(); C.section(s)===19 && s.passage.id==='orbit' && !s.passage.manual")
    run("C.advance(s,3.44);tick()")
    box=page.locator('#game-canvas').bounding_box()
    page.mouse.move(box['x']+box['width']*.5,box['y']+box['height']*.62)
    page.mouse.down()
    page.mouse.move(box['x']+box['width']*.72,box['y']+box['height']*.66,steps=4)
    page.mouse.up()
    assert run("s.passage.manual && !s.sp && !s.traces.length")
    page.tap('#btn-review-replay')
    assert run("C.section(s)===19 && s.passage.age===0 && !s.passage.manual")
    page.tap('#btn-review-next')
    run("C.advance(s,1.46);tick()")
    assert run("C.section(s)===20 && s.space && s.hazards.some(h=>h.orbital)")
    page.tap('#btn-review-next')
    run("C.advance(s,2.62);tick()")
    assert run("C.section(s)===21 && s.boss.def.orbital && s.bullets.length>0")
    page.tap('#btn-review-next')
    assert run("C.section(s)===22 && s.passage.id==='reentry'")
    run("C.advance(s,2.2);tick()")
    page.tap('#btn-review-replay')
    assert run("C.section(s)===22 && s.passage.age===0 && !s.passage.manual")
    page.tap('#btn-review-prev')
    page.tap('#btn-review-prev')
    assert run("C.section(s)===20 && !s.boss && !s.hazards.length && !s.bullets.length")
    page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
    page.tap('#btn-review')
    page.tap('#review-branch button:nth-child(3)')
    assert page.locator('#btn-review-stage').inner_text()=='WATCH NIGHTFALL ONLY'
    assert page.locator('#review-parts button:visible').count()==7
    assert page.locator('#review-parts .intercept strong').all_text_contents()==['SR-71 Blackbird','F-117 Nighthawk']
    assert run('''async () => {
       const cards=[...document.querySelectorAll('#review-parts button:not([hidden])')];
       await Promise.all(cards.map(el=>el.querySelector('img').decode()));
       return cards.every(el=>{
          const tag=el.querySelector('small'),title=el.querySelector('strong');
          return tag.getBoundingClientRect().bottom<=title.getBoundingClientRect().top+.5 &&
            el.querySelector('img').naturalWidth && el.scrollWidth<=el.clientWidth+1;
       });
    }''')
    for pos,expected in [(4,'usa_blackbird'),(5,'usa_nighthawk')]:
        page.tap(f'#review-parts button:nth-child({pos})')
        page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
        assert run("s=IronGame.Game.getState();s.waveSeed")==expected
        assert run("s.phase==='approach' && s.review && !s.stageOnly && s.pace===2")
        page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
        page.tap('#btn-review');page.tap('#review-branch button:nth-child(3)')
    page.tap('#btn-review-stage')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert page.locator('#hud-lives').inner_text()=='INVULN'
    assert run("s=IronGame.Game.getState(); s.stageOnly && s.pace===2 && C.section(s)===10")
    page.tap('#btn-review-prev')
    assert run("C.section(s)===9 && s.passage.id==='pursuit'")
    page.tap('#btn-review-prev')
    assert run("C.section(s)===8 && s.waveSeed==='usa_ford' && s.phase==='approach'")
    page.tap('#btn-review-next')
    assert run("C.section(s)===9 && s.passage.id==='pursuit'")
    page.tap('#btn-review-next')
    assert run("C.section(s)===10 && s.phase==='wave' && !s.arrival && s.pace===2")
    for n in [0,1,3]:
        page.tap('#btn-pause')
        page.tap('#pause-branch button:nth-child('+str(n+1)+')')
        page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
        assert run("s=IronGame.Game.getState(); s.stageOnly && s.pace===2 && C.section(s)==="+str([0,5,10,17][n]))
        assert page.locator('#btn-review-prev').is_disabled()==(n==0)
    for i in range(8):
        page.tap('#btn-review-next')
    assert page.locator('#btn-review-next').is_disabled() and run("C.section(s)===25")
    run("C.advance(s,10.44);tick()")
    for i,attack in enumerate(['wingLock','thunderRun','lastDirective']):
        page.tap('#btn-pause')
        assert page.locator('#pattern-picker button').count()==13
        assert page.locator('#pattern-picker button span').last.inner_text()=="13"
        page.tap(f'#pattern-picker [data-pattern="{10+i}"]')
        run("C.advance(s,1.01);tick()")
        assert run("s.boss.attack") == attack and run("s.boss.wear") == i+1
        run("C.advance(s,1.06);tick()")
        assert run("s.hazards.length+s.bullets.length>0")
    page.tap('#btn-review-prev')
    assert run("C.section(s)===24 && s.waveSeed==='usa_f47'")
    page.tap('#btn-pause')
    page.tap('#pause-branch button:nth-child(2)')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("s=IronGame.Game.getState();for(let i=0;i<600 && s.phase!=='clear';i++) C.advance(s,.25);tick(120)")
    assert page.locator('#result-time').inner_text()=='Pacific' and run("s.reviewed.length===2")
    page.tap('#btn-retry')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run("s=IronGame.Game.getState();s.stageOnly && s.pace===2 && C.section(s)===5")
    page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
    page.tap('#btn-review')
    assert run('readSave()')==saved
    for rate in [4,6,1,2,4]:
        page.tap('#btn-review-pace')
        assert page.locator('#btn-review-pace').inner_text()==str(rate)+'×' and run("readSave().pace===1.5")
    page.tap('#review-branch button:nth-child(2)')
    assert page.locator('#review-parts button:visible').count()==5
    assert "Virginia" in page.locator('#review-parts').inner_text()
    page.tap('#review-parts button:nth-child(2)')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("""async () => {
      window.s=IronGame.Game.getState();
      await artReady('usa_sub','usa_ocean','outlet','usa_harbor','kizaruFlight','whiteout');
      tick(26);
    }""")
    assert run("s.review && s.pace===4 && s.waveSeed==='usa_sub' && printed.has('Virginia-class Submarine')")
    assert page.locator('#review-controls').is_visible() and page.locator('#flight-controls').is_hidden()
    if run('!!window.AudioBufferSourceNode'):
        assert run("intros.some(i=>i[0]===3.65 && i[2]===4)"),run("intros")
    page.tap('#btn-review-speed')
    page.tap('#btn-review-speed')
    assert run("s.pace===1 && readSave().pace===1.5")
    page.tap('#btn-review-replay')
    assert run("C.section(s)===6 && s.clock===0 && !s.hazards.length")
    run("C.advance(s,4.97);tick()")
    assert run("s.hazards.some(h=>h.kind==='torpedo' && h.launched) && !s.shots.length && !s.ray")
    assert 'torpedo' in page.locator('#review-action').inner_text().lower()
    page.keyboard.down('ArrowRight')
    run("window.x=s.player.x;tick(8)")
    page.keyboard.up('ArrowRight')
    assert run('s.player.x>x')
    page.tap('#btn-pause')
    run("window.t=s.time;tick(5)")
    assert run('s.time===t')
    assert page.locator('#pattern-picker button').count()==8
    page.tap('#pattern-picker [data-pattern="1"]')
    run('C.advance(s,1.64);tick()')
    assert run("s.mode==='playing' && s.boss.attack==='silos' && s.hazards.some(h=>h.kind==='cruise' && h.launched)")
    assert 'Vertical launch' in page.locator('#review-action').inner_text()
    page.tap('#btn-pause')
    page.tap('#pattern-picker [data-pattern="7"]')
    run('C.advance(s,.65);tick()')
    assert run("s.boss.launch>9 && printed.has('NUCLEAR LAUNCH') && !s.strike")
    run('C.advance(s,10);tick()')
    assert run("s.strike && printed.has('MISSILE LAUNCHED')")
    run('''() => {
      const stages=IronGame.Stages, hull=stages.hull, draws=[];
      stages.hull=key=>{ draws.push(key);return hull(key); };
      try {
        C.advance(s,1.53);tick();
        if(!draws.includes('kizaruFlight') || draws.includes('horizon')) throw Error('Lost map or pilot');
        draws.length=0;
        C.advance(s,.81);tick();
        if(!draws.includes('whiteout') || !draws.includes('kizaruFlight')) throw Error('No thermal silhouette');
        draws.length=0;
        C.advance(s,3.86);tick();
        if(draws.includes('kizaruFlight') || s.hitStop) throw Error('Pilot still visible after blast');
        C.advance(s,1.03);tick();
      } finally { stages.hull=hull; }
    }''')
    assert run("s.strike.age>7.05 && printed.has('REVIEW  /  FLEET')")
    page.tap('#btn-review-next')
    assert run("C.section(s)===7 && !s.boss && !s.strike && !s.hazards.length && !s.bullets.length")
    page.tap('#btn-review-prev')
    assert run("C.section(s)===6 && s.waveSeed==='usa_sub' && !s.strike && !s.hazards.length")
    page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
    page.tap('#btn-review');page.tap('#btn-review-all')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("""async () => {
      const {Data:D}=IronGame;
      s=IronGame.Game.getState();
      if(s.pace!==1 || s.encounter!==0) throw Error('Full review');
      for(const v of s.map.sectors) {
        if(s.sector!==v) throw Error('Sector skipped');
        await artReady(v.art,...D.encounters(v));
        let armed=false, steps=0;
        while(s.mode==='playing' && s.sector===v && steps++<1230) {
          if (s.phase!=='clear') C.advance(s,.25);
          tick(s.phase==='clear'?16:1);
          if(s.shots.length || s.items.length || s.uses || 'score' in s || s.lives!==3 || s.grazes)
            throw Error('Review modified player');
          if(s.phase==='wave' && s.bullets.length) armed=true;
        }
        if(!armed) throw Error('No wave attacks '+v.title);
      }
      if(s.reviewed.length!==12 || !s.reviewed.every(row=>C.program(D.BOSSES[row.id]).join()===row.moves.join()))
        throw Error('Incomplete attack sequence');
    }""")
    assert run("s.mode==='result' && s.victory && readSave().pace===1.5")
    assert page.locator('#result-title').inner_text()=='REVIEW COMPLETE'
    assert page.locator('#btn-continue').is_hidden() and run("readSave()")==saved
    page.tap('#btn-retry')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    assert run("IronGame.Game.getState().review && IronGame.Game.getState().encounter===0")
    page.tap('#btn-pause');page.tap('#btn-pause-lobby');page.tap('#btn-pilot-confirm')
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run("s=IronGame.Game.getState(); tick(15)")
    assert run("!s.review && s.pace===1.5 && s.shots.length")
    assert page.locator('#review-controls').is_hidden()
    page.tap('#btn-pause')
    assert page.locator('#pause-branch').is_hidden()
    page.tap('#btn-resume')
    assert page.locator('#flight-controls').is_visible()
    assert not errors,errors
    page.close()


def check_mobile_update(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
    page.add_init_script(INIT)
    run=page.evaluate
    # Simulate a new build being deployed on this host, with the old game
    # still in memory. A running game must be left alone until the lobby.
    marker="0.0.0"
    def release(route):
        route.fulfill(status=200,content_type="text/html",
            body=f'<meta name="roster-version" content="{marker}">')
    page.route('**/*rr-check=*',release)
    with page.expect_response(lambda r:'rr-check=' in r.url):
        page.goto(url)
    page.tap('#btn-pilot-confirm')
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    run('window.s=IronGame.Game.getState();s.sp=130;tick(3)')
    run('''() => {
      s.fire=3;s.player.safe=0;
      window.originXY=[s.player.x,s.player.y];
      for(let i=0;i<4;i++) IronGame.Campaign.spawn(s,'heavy',70+i*77,90+30*i,{hp:4000,fire:10,side:1});
      tick();
    }''')
    page.tap('#btn-skill-3')
    run('tick(37)')
    assert run("s.mirror?.hits>=3 && s.sp===100 && s.lives===3")
    assert run("Math.abs(parseFloat(document.querySelector('#flight-controls').style.getPropertyValue('--sp'))-100*10/15)<.001")
    run('tick(48)')
    assert run("!s.mirror && s.player.x===originXY[0] && s.player.y===originXY[1]")
    run("s.enemies=[];s.bullets=[];s.uses=0;tick()")
    assert run('s.suit.id==="kizaru" && s.map.code==="USA"')
    assert run('document.fonts.ready.then(()=>document.fonts.check("18px Russo One") && document.fonts.check("900 14px Rajdhani"))')
    for width,height in [(320,568),(390,844),(430,932),(390,844)]:
        page.set_viewport_size({"width":width,"height":height})
        run("tick()")
        assert run("""()=>{
          const bar=document.querySelector('#flight-controls');
          const keys=[...bar.querySelectorAll('button:not([hidden])')];
          const bank=bar.querySelector('.status').getBoundingClientRect();
          let last=0;
          return keys.length===4 && keys.every(key=>{
            const r=key.getBoundingClientRect();
            const ok=r.left>=last && r.right<bank.left && r.bottom<=innerHeight+1 &&
              r.width>=48 && r.height>=48 && key.querySelector('i svg');
            last=r.right;
            return !!ok;
          }) && bank.right<=innerWidth+1 && document.body.scrollWidth<=innerWidth+1;
        }"""),width
    if browser.browser_type.name=='chromium':
        cdp=page.context.new_cdp_session(page)
        def touch(kind,points):
            cdp.send('Input.dispatchTouchEvent',{'type':'touch'+kind,'touchPoints':points})
        def right(x):
            return {'x':x,'y':413,'id':1}
        rect=page.locator('#btn-skill-1').bounding_box()
        left={'x':rect['x']+rect['width']/2,'y':rect['y']+rect['height']/2,'id':2}
        x0=run('s.player.x')
        touch('Start',[right(269)])
        touch('Move',[right(293)])
        x1=run('s.player.x')
        touch('Start',[right(293),left])
        touch('Move',[right(323),left])
        touch('End',[])
        run('tick(3)')
        assert x0<x1<run('s.player.x'),(x0,x1,run('s.player.x'))
        assert run('s.sp===90 && s.uses===1'),run('[s.sp,s.uses]')
        cdp.detach()
    parts=run('IronGame.Data.META.version').split('.')
    marker='.'.join(parts[:2]+[str(int(parts[2])+1)])
    with page.expect_response(lambda r:'rr-check=' in r.url):
        run("window.dispatchEvent(new Event('online'))")
    page.tap('#btn-pause')
    assert page.url==url and run("s.mode==='paused'")
    page.tap('#btn-pause-lobby')
    page.wait_for_url(url+'?v='+marker)
    page.wait_for_function('window.IronGame?.Game?.getState().mode==="lobby"')
    assert run("readSave().selectedStage===1 && readSave().selectedSuit==='kizaru'")
    assert not errors,errors
    page.close()


def check_source(browser,url):
    page=browser.new_page(viewport={"width":320,"height":568},has_touch=True)
    page.add_init_script(INIT)
    requests=[]
    page.on('request',lambda req:requests.append(req.url) if 'rr-check=' in req.url else None)
    page.goto(url+'edit.html')
    page.wait_for_url(url+'index.html?edit=1')
    page.wait_for_function("window.IronGame?.Game?.getState().mode==='lobby'")
    assert 'Auto-update off' in page.locator('.source-note').inner_text()
    assert page.evaluate("!readSave() && !!localStorage.getItem('ironman_swarm_save_v1_edit')")
    page.evaluate("window.dispatchEvent(new Event('online'))")
    page.tap('#btn-pilot-confirm')
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    page.evaluate('tick(20)')
    assert page.evaluate("IronGame.Game.getState().shots.length>0")
    assert not requests,requests
    page.close()


def check_roster(browser, url):
    page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
    page.add_init_script(INIT)
    page.goto(url)
    page.evaluate("localStorage.setItem('ironman_swarm_save_v1',JSON.stringify({selectedStage:40,selectedSuit:'gojo',credits:213}))")
    page.reload()
    assert page.evaluate("readSave().selectedStage===1 && readSave().selectedSuit==='kizaru' && readSave().credits===213")
    scenes=set()
    for _ in range(4):
        page.wait_for_function("document.querySelector('.sky .visible')?.dataset.scene===['titleA','titleB','titleC','title'][readSave().cover]")
        scenes.add(page.locator('.sky .visible').get_attribute('data-scene'))
        page.evaluate('tick(485)')
    assert len(scenes)==4
    assert page.locator('h1 img').count()==0 and page.locator('h1 svg').is_visible()
    assert page.locator('.sky img.visible').first.evaluate("async img=>{await img.decode();return img.naturalWidth>0}")
    assert page.evaluate('''() => {
      const badges=[...document.querySelectorAll('.card .origin')];
      const crew=badges.filter(x=>x.textContent==='One Piece');
      return crew.length===4 && new Set(crew.map(e=>e.innerHTML)).size===1 &&
        new Set(badges.map(e=>e.querySelector('svg').innerHTML)).size===4;
    }''')
    for i in range(4):
        page.tap('#pilot-next')
    for index,pilot in enumerate(['akainu','aokiji'],5):
        page.tap('#pilot-next')
        card=page.locator(f'.card[data-pilot="{pilot}"][aria-pressed="true"]')
        assert card.locator('.seal').inner_text()=='SOON'
        assert card.locator('.origin').inner_text().lower()=='one piece'
        assert card.locator('img').evaluate("async img=>{await img.decode();return img.naturalWidth===384 && img.naturalHeight===576}")
        assert page.locator('#pilot-pages i').nth(index).get_attribute('class')=='selected'
        assert page.locator('#btn-pilot-confirm').is_disabled()
        card.focus()
        page.keyboard.press('Enter')
        assert page.evaluate('''() => {
          for (const id of ['btn-pilot-confirm','btn-start-game','btn-review-all'])
            document.getElementById(id).click();
          return document.getElementById('mission-step').hidden && IronGame.Game.getState().mode==='lobby' &&
            readSave().selectedSuit==='kizaru' && !readSave().sortie;
        }''')
    assert page.locator('#pilot-next').is_disabled()
    for i in range(6):
        page.tap('#pilot-prev')
    page.tap('#btn-pilot-confirm')
    for i in range(3):
        if i!=1:
            page.tap('#btn-rain')
        assert page.locator('#btn-rain').get_attribute('aria-pressed')==('true' if i<2 else 'false')
        page.tap('#btn-start-game')
        page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
        assert page.evaluate("IronGame.Game.getState().sortie")==i
        assert page.evaluate("IronGame.Game.getState().weather")==('Rain' if i<2 else 'Snow')
        page.tap('#btn-pause')
        page.tap('#btn-pause-lobby')
        page.tap('#btn-pilot-confirm')
    page.close()


def main():
    parser = ArgumentParser()
    parser.add_argument("--engine", choices=["firefox", "webkit", "chromium"], default="chromium")
    parser.add_argument("--executable")
    parser.add_argument("--campaign", action="store_true")
    parser.add_argument("--art", action="store_true",help="Render 20 US locations, 5 playable crossings and 12 bosses")
    args = parser.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as playwright:
            browser = getattr(playwright, args.engine).launch(executable_path=args.executable)
            page = browser.new_page(viewport={"width": 360, "height": 640}, has_touch=True)
            check_loading(browser,url)
            check_source(browser,url)
            check_roster(browser,url)
            errors=check_ui(page, url)
            print(args.engine, "UI·연속 캠페인·스타쉽·F-47 연출·위치 선택·전체폭·저장·기습무기·BGM·P·SP·기술·잔기·부위 통과", flush=True)
            check_review(browser,url)
            print(args.engine, '키자루 미국 지연 로딩·배속·Dev mode 적 공격·전체 시연·기록 격리 통과',flush=True)
            check_mobile_update(browser,url)
            print(args.engine, '왼쪽 스킬·모바일 배치·자동 업데이트와 저장 보존 통과',flush=True)
            if args.art or args.campaign:
                page.reload()
                print(page.evaluate((ROOT/'tests/encounters.js').read_text()),flush=True)
            if args.campaign:
                test = (ROOT / "tests/campaign.js").read_text()
                for suit in ['kizaru']:
                    page.evaluate("localStorage.removeItem('ironman_swarm_save_v1')")
                    page.reload()
                    print(page.evaluate(test, suit), flush=True)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
