"""Drive the full Korean story via buttons, drag and arrow/skill input.

Only requestAnimationFrame's clock is supplied by the harness. Use --capture
to retain the passage through every scene, briefing and sortie for review.
"""
from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

from browser_smoke import Handler, INIT, ROOT


CONTROL = """
Object.defineProperty(window, 'G', {get: () => IronGame.Earth.state()});
window.stepGame = (dt=50) => frame(clock += dt);
window.runClock = (seconds, step=52) => {
  const n=Math.ceil(seconds*1000/step);
  for(let i=0;i<n;i++)stepGame(step);
};
window.keyEvent = (code,down=true) => {
  window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
};
window.flyPath = async (frames, retry=0) => {
  const start = G.flight;
  const directions = ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  for(let i=0;i<frames && G.mode==='fly' && G.flight===start;i++) {
    const s=G.flight,p=s.player,t=s.time,ace=s.boss;
    let target={x:ace?.x || s.enemies.find(e=>e.path==='leader' && !e.dead)?.x || 210,y:569};
    if (s.cargo) target=s.caught?s.dock:s.cargo;
    if (s.marks.length) target=s.marks.find(m=>!m.at) || s.gather || {x:218,y:552};
    if (s.node.wave) target.x=210+Math.sin(t*(1.54+.22*retry))*123;
    if (ace?.cast?.method===3) target.x=ace.cast.gap;
    const delta=[p.x-target.x,target.x-p.x,p.y-target.y,target.y-p.y];
    directions.forEach((code,j)=>keyEvent(code,delta[j]>9));
    if(ace?.opening || s.pad || s.node.wave && s.time>9 || s.id==='leaders' && t>1) {
      const r=document.querySelector('[data-skill="3"]');
      if (r && !r.disabled) { keyEvent('KeyR');keyEvent('KeyR',false); }
    }
    stepGame(50);
    // Flush batches of WebKit canvas work. Hundreds of queued frames in a
    // single task can block the compositor well after the flight has ended.
    if (i%24===23) await new Promise(resolve=>setTimeout(resolve,0));
  }
  directions.forEach(k=>keyEvent(k,false));
  return [G.mode,start.time,start.outcome,start.misses,start.kills,start.power,start.sp,start.boss?.course,start.evacuated];
};
window.currentStatus = () => [G.node?.id,G.mode,G.overlay,G.node?.ch,G.day,G.log.at,G.log.replay||false];
window.printErrors = [];
window.addEventListener('unhandledrejection',e=>window.printErrors.push(String(e.reason)));
"""


@contextmanager
def local():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()
        server.server_close()


def enter(page, url):
    page.goto(url)
    page.wait_for_selector('#btn-earth:enabled')
    page.wait_for_function("!document.querySelector('#lobby').inert")
    page.tap('#btn-earth')
    page.wait_for_selector('[data-do="launch"]', timeout=36500)
    assert page.evaluate("G.mode==='board' && !IronGame.EarthSound.failure().length")
    page.evaluate("runClock(.76)")


def snap(page, suffix, path):
    if path:
        page.locator('.earth-frame').screenshot(path=path/(suffix+'.jpg'),quality=90)


def wait_art(page):
    page.wait_for_function("G.mode!=='loading'", timeout=38500, polling=100)
    assert page.evaluate("G.mode!=='error'"), page.locator('.earth-interface').inner_text()


def tap(page, button):
    target=page.locator('[data-do="'+button+'"]:visible').last
    assert target.is_enabled(), [button,page.evaluate("currentStatus()")]
    target.tap()


def keep_time(page, duration):
    page.evaluate("s=>runClock(s)", duration)


def drag(page, cdp, x, y, seconds):
    box=page.locator('#earth-canvas').bounding_box()
    u,v=page.evaluate("[G.flight.player.x,G.flight.player.y]")
    start_x=box['x']+box['width']*.52
    start_y=box['y']+box['height']*.73
    scale=box['width']/420/1.15
    n=int(seconds*20)
    # Native touch on Chromium. Use pointer capture via the mouse otherwise.
    for i in range(n+1):
        px=start_x+(x-u)*scale*i/n
        py=start_y+(y-v)*scale*i/n
        if cdp:
            cdp.send('Input.dispatchTouchEvent', dict(type='touchMove' if i else 'touchStart',
                                                     touchPoints=[dict(x=px,y=py,id=7)]))
        else:
            page.mouse.move(px,py)
            if i==0:
                page.mouse.down()
        page.evaluate("stepGame()")
    if cdp:
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
    else:
        page.mouse.up()


def act(page, name):
    if name in ('window','choice','ignite','invitation'):
        page.tap('.e-switch')
    else:
        tap(page,'act')


def options(page, path):
    page.wait_for_function("G.sound.buffered.includes('effects') && G.sound.buffered.includes('room')")
    keep_time(page,4.7)
    assert page.evaluate("G.film.line.cue==='mira.dust1' && G.film.line.words.includes('아홉 도시')")
    tap(page,'pause')
    saved_time=page.evaluate("G.film.t")
    keep_time(page,2)
    assert saved_time==page.evaluate("G.film.t")
    tap(page,'radio')
    assert page.locator('.e-log').count()>=1
    assert '지구에 오신 걸 환영합니다' not in page.locator('.e-panel').inner_text()
    assert page.locator('.e-log-nav option').count()==1
    assert '아홉 도시가 전부' in page.locator('.e-panel').inner_text()
    assert '냉각 펌프' not in page.locator('.e-panel').inner_text()
    assert not page.locator('.e-hear,[data-do^="hear-"]').count()
    assert page.evaluate("!('preview' in G.sound) && !('say' in IronGame.EarthSound)")
    snap(page,'00-radio',path)
    tap(page,'close')
    tap(page,'settings')
    assert page.locator('[data-slider]').count()==2 and not page.locator('[data-slider="speech"]').count()
    assert '배경음악' in page.locator('.e-panel').inner_text()
    assert '효과음' in page.locator('.e-panel').inner_text()
    tap(page,'auto')
    snap(page,'00-manual',path)
    tap(page,'close')
    tap(page,'close')
    keep_time(page,15)
    assert page.evaluate("G.film.line.cue==='mira.dust1'")
    tap(page,'next')
    assert page.evaluate("G.film.line.cue==='lab.dust2'")
    tap(page,'pause')
    tap(page,'settings')
    tap(page,'auto')
    tap(page,'close')
    tap(page,'restart')
    assert page.evaluate("!G.overlay && G.film.t===0 && readSave().autoRead")
    return True


def go(page, path, engine, url, fast):
    enter(page,url)
    cdp=page.context.new_cdp_session(page) if engine=='chromium' else None
    tap(page,'index')
    assert page.locator('.e-route:disabled').count()==14
    tap(page,'close')
    tap(page,'launch')
    options(page,path)
    first=True
    retried=False
    checked=set()
    expected=page.evaluate("IronGame.EarthStory.nodes.map(n=>n.id)")
    legs=[]
    total_losses=0
    size=0
    while True:
        wait_art(page)
        name,mode,overlay,ch,day,at,replay=page.evaluate("currentStatus()")
        assert not overlay and at==name and not replay, [mode,at,name,overlay]
        if not legs or legs[-1]!=name:
            assert name==expected[len(legs)], [legs[-1:],name]
            legs.append(name)
        assert page.evaluate("""(() => {
          const el=document.getElementById('earth');
          return el.lang==='ko' && !/(Save & exit|Skip scene|Begin story|Continue|Welcome to Earth)/.test(el.innerText)
            && (G.mode==='fly' || /[가-힣]/.test(el.innerText));
        })()""")
        size=max(size,page.evaluate("G.sound.bytes"))
        assert page.evaluate("!printErrors.length && !IronGame.EarthSound.failure().length")
        tag=f'{len(legs):02d}-{name}-{mode}'
        if name in ('choice','coupling','brace','letter','transit','check') and name not in checked:
            assert page.evaluate("readSave().earth['kizaru-standard'].at")==name
            if name=='brace':
                keep_time(page,31.4)
                assert page.evaluate("G.mode==='failed' && !G.flight.evacuated && G.flight.protected.every(o=>!o.dead)")
                assert page.evaluate("readSave().earth['kizaru-standard'].at==='brace'")
                snap(page,'brace-timeout',path)
                tap(page,'retry')
                assert page.evaluate("G.mode==='fly' && G.flight.timeLeft===30")
                retried=True
            if name=='coupling':
                if fast:
                    tap(page,'skip')
                else:
                    keep_time(page,15.1)
                    assert page.evaluate("G.mode==='film' && G.events.mutualHold===false && G.film.pilot.time===0")
                    snap(page,'coupling-ready',path)
                    page.evaluate("() => {while (G.mode==='film')stepGame(38)}")
                assert page.evaluate("G.node.id==='unison' && G.mode==='fly'")
                after_link=page.evaluate("[G.flight.seed,G.flight.power,G.flight.sp,G.flight.boss.maximum,G.flight.player.x]")
                page.keyboard.down('ArrowLeft')
                keep_time(page,.5)
                page.keyboard.up('ArrowLeft')
                assert page.evaluate("G.flight.player.x<150")
                tap(page,'pause')
                tap(page,'restart')
                assert after_link==page.evaluate("[G.flight.seed,G.flight.power,G.flight.sp,G.flight.boss.maximum,G.flight.player.x]")
                tap(page,'pause')
                tap(page,'board')
                wait_art(page)
                tap(page,'index')
                tap(page,'replay-7')
                wait_art(page)
                assert page.evaluate("G.log.replay && G.node.id==='mandate'")
                tap(page,'pause')
                tap(page,'board')
                wait_art(page)
                assert page.evaluate("G.log.at==='unison' && !G.log.replay")
                tap(page,'launch')
                name='unison'
                legs.append(name)
                mode='fly'
                tag='46-unison-fly'
            else:
                before=page.evaluate("[G.day,G.events,G.log.carry]")
                enter(page,url)
                assert name==page.evaluate("G.log.at")
                tap(page,'launch')
                assert before==page.evaluate("[G.day,G.events,G.log.carry]")
                mode=page.evaluate("G.mode")
            checked.add(name)
        if mode=='film':
            if name=='letter':
                tap(page,'pause')
                tap(page,'settings')
                tap(page,'auto')
                tap(page,'close')
                tap(page,'close')
                keep_time(page,10.2)
                assert page.evaluate("G.film.line.who==='request' && G.film.k===0")
                assert '기계를 빌리고 싶습니다.' in page.locator('.e-live').text_content()
                snap(page,'letter-read',path)
                tap(page,'pause')
                tap(page,'radio')
                assert '02:13:07 UTC' in page.locator('.e-original').inner_text()
                assert '먼저 알려 주세요.' in page.locator('.e-original').inner_text()
                assert '다음에 오시면' not in page.locator('[data-record="12"]').inner_text()
                snap(page,'letter-log',path)
                tap(page,'close')
                tap(page,'settings')
                tap(page,'auto')
                tap(page,'close')
                tap(page,'close')
            if name=='welcome':
                for beat,sec in [('reef',3.86),('gate',5.36)]:
                    page.evaluate('''([key,offset])=>{
                      const f=G.film,t=f.lines.find(q=>q.beat===key).start+offset;
                      while(f.t<t)stepGame(96);
                      if(f.line.beat!==key)throw Error('Arrival cue');
                    }''',[beat,sec])
                    snap(page,beat,path)
            if fast and name not in ('launch','coupling','fracture','hush'):
                tap(page,'skip')
            else:
                # Let the actual scene clock select every line on its own.
                page.evaluate("""() => {
                  const b=G.film;
                  for(let j=0;j<900 && G.film===b && G.mode==='film';j++)stepGame(190);
                  if (G.mode==='film' && G.film===b) throw Error('Stuck film '+G.node.id);
                }""")
        elif mode=='act':
            keep_time(page,.85)
            snap(page,tag,path)
            act(page,name)
            if name=='choice':
                assert page.evaluate("G.events.launches.length===4 && G.events.spent===1 && G.events.bank===0 && G.events.impacts===0")
        elif mode=='brief':
            keep_time(page,.67)
            snap(page,tag,path)
            if name=='rings':
                tap(page,'guide')
                assert page.locator('.e-skill-row').count()==4
                assert 'W → Q' in page.locator('.e-panel').inner_text()
                snap(page,'skill-guide',path)
                tap(page,'close')
                assert page.evaluate("G.mode==='brief' && !G.overlay")
            tap(page,'fly')
        elif mode=='report':
            if name=='truth':
                # The invitation fills the previous canvas. Its old heading
                # must be gone before the incoming chapter text is legible.
                alpha="Number(getComputedStyle(document.querySelector('.e-head')).opacity)"
                page.evaluate('stepGame(0);stepGame(130)')
                assert page.evaluate(alpha)==0
                snap(page,'report-out',path)
                page.evaluate('stepGame(108)')
                assert 0<page.evaluate(alpha)<1
                snap(page,'report-in',path)
            keep_time(page,3 if name=='peace' else 1)
            assert page.evaluate("getComputedStyle(document.querySelector('.e-head')).opacity==='1'")
            fitting={'zero':'rig','car':'guard','joint':'cells'}.get(name)
            if fitting:tap(page,'fit-'+fitting)
            snap(page,tag,path)
            tap(page,'commit')
        elif mode=='fly':
            if name=='tram' and first:
                keep_time(page,.67)
                drag(page,cdp,142,464,.73)
                assert page.evaluate('G.flight.caught')
                drag(page,cdp,210,192,1.74)
                assert page.evaluate('G.flight.caught')
                first=False
            if name=='rings':
                tap(page,'pause')
                tap(page,'guide')
                page.keyboard.press('Escape')
                assert page.evaluate("G.overlay==='pause'")
                tap(page,'close')
                assert page.evaluate("!G.overlay && G.mode==='fly'")
                page.keyboard.press('q')
                assert page.evaluate("G.flight.sp<20")
            for attempt in range(3):
                page.evaluate("flyPath(43)")
                snap(page,tag,path)
                result=page.evaluate("n=>flyPath(2800,n)",attempt)
                if result[2]=='won':break
                assert result[0]=='failed', [name,result]
                total_losses+=1
                tap(page,'retry')
            assert result[2]=='won', [name,result]
            print('flight',name,round(result[1],1),result[3:],flush=True)
            if name=='brace':assert result[-1]==36
        elif mode=='ticket':
            keep_time(page,.88)
            snap(page,tag,path)
            assert day=='10년 뒤'
            assert page.evaluate("G.events.flight && G.events.roundTrip && G.events.roomOn && G.events.spent===1 && G.events.aboard===2")
            break
        else:
            raise AssertionError([name,mode])
    assert legs==expected and retried
    tap(page,'radio')
    assert page.locator('.e-log').count()>=145
    assert page.locator('.e-log-nav option').count()==15
    assert page.locator('.e-original').count()==1
    assert page.evaluate('''IronGame.EarthStory.chapters.every(ch=>{
      const record=document.querySelector('[data-record="'+ch.index+'"]');
      return record && record.textContent.includes(ch.news) && record.textContent.includes(ch.journal);
    })''')
    assert '착륙 유도등을 켰다.' in page.locator('[data-record="14"]').inner_text()
    snap(page,'log-end',path)
    page.locator('.e-log-nav select').select_option('0')
    assert page.locator('[data-record="0"]').is_visible()
    assert not page.locator('[data-record="14"]').is_visible()
    assert '아홉 도시가 전부' in page.locator('[data-record="0"]').inner_text()
    page.locator('.e-log-nav select').select_option('7')
    assert '비행 제어권을 넘깁니다.' in page.locator('[data-record="7"]').inner_text()
    snap(page,'log-7',path)
    tap(page,'close')
    # Replay a distant chapter with a cold cache. Neither the replay nor
    # a difficulty switch can modify the finished boarding pass.
    original=page.evaluate("JSON.stringify(readSave().earth)")
    tap(page,'again')
    tap(page,'rerun')
    wait_art(page)
    assert page.evaluate("G.mode==='film' && G.node.id==='dust' && G.log.continuous && G.log.radio.length===0")
    tap(page,'skip')
    tap(page,'fly')
    page.evaluate('flyPath(350)')
    assert page.evaluate("G.node.id==='window' && G.log.replay")
    assert original==page.evaluate("JSON.stringify(readSave().earth)")
    tap(page,'pause')
    tap(page,'board')
    wait_art(page)
    tap(page,'index')
    tap(page,'replay-1')
    wait_art(page)
    assert page.evaluate("G.node.id==='flash' && G.log.replay")
    keep_time(page,1.25)
    tap(page,'pause')
    tap(page,'board')
    wait_art(page)
    tap(page,'settings')
    tap(page,'difficulty')
    wait_art(page)
    assert page.evaluate("G.mode==='board' && G.node.id==='dust'")
    assert original==page.evaluate("JSON.stringify(readSave().earth)")
    tap(page,'exit')
    assert page.evaluate("G.mode==='closed' && !G.sound.playing && !printErrors.length")
    print(engine,len(legs),'nodes, retreats',total_losses,'max sampled audio',round(size/1048576,1),'MiB',flush=True)


def main():
    parser=ArgumentParser()
    parser.add_argument('--engine',choices=['chromium','firefox','webkit'],default='chromium')
    parser.add_argument('--executable')
    parser.add_argument('--url')
    parser.add_argument('--capture',type=Path)
    parser.add_argument('--size',default='390x844')
    parser.add_argument('--fast',action='store_true')
    args=parser.parse_args()
    w,h=map(int,args.size.split('x'))
    if args.capture:args.capture.mkdir(parents=True,exist_ok=True)
    with local() as url, sync_playwright() as pl:
        b=getattr(pl,args.engine).launch(executable_path=args.executable)
        p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=True,
                     is_mobile=args.engine!='firefox')
        errors=[]
        p.set_default_timeout(10000)
        if args.url:
            p.set_default_navigation_timeout(110000)
        p.on('pageerror',lambda e: errors.append((str(e),e.stack)))
        p.on('console',lambda m:errors.append(m.text[:290]) if m.type=='error' else None)
        p.add_init_script(INIT+CONTROL)
        try:
            go(p,args.capture,args.engine,args.url or url,args.fast)
            assert not errors,errors[:3]
        except Exception:
            print('errors',errors[:2],p.evaluate("[currentStatus(),printErrors,document.querySelector('#earth')?.innerText?.slice(0,182)]"))
            snap(p,'error',args.capture)
            raise
        finally:
            b.close()


if __name__=='__main__':
    main()
