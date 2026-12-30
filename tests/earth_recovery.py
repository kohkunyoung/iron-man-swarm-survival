"""Interrupt chapter loads and simulate a write-disabled mobile browser."""
from argparse import ArgumentParser
from pathlib import Path

from earth_browser import CONTROL, INIT, keep_time, local, snap, sync_playwright, tap, wait_art

KEY = 'ironman_swarm_save_v1'


def open_lobby(page, url):
    page.goto(url, timeout=60000)
    page.wait_for_function("!document.querySelector('#lobby').inert", timeout=35000)
    page.wait_for_selector('#btn-earth:enabled')


def story(page, mode='board'):
    page.tap('#btn-earth')
    page.wait_for_function('m=>G.mode===m', arg=mode, timeout=41000)


def faulty_images(page, url, capture):
    open_lobby(page, url)
    pattern = '**/art/earth/arcadia.webp*'

    # No HTTP failure. An image can be incomplete even on a successful GET.
    def corrupt(route):
        route.fulfill(status=200, body=b'RIFF', content_type='image/webp')

    page.route(pattern, corrupt)
    story(page, 'error')
    assert page.locator('[data-do="reload"]').count() == 1
    snap(page, 'damaged-file', capture)
    page.unroute(pattern, corrupt)
    tap(page, 'reload')
    wait_art(page)
    assert page.evaluate("G.mode==='board' && G.node.id==='dust'")
    tap(page, 'exit')
    held = []
    # Chromium may keep a decoded image in memory until a document change.
    open_lobby(page, url)
    page.route(pattern, lambda r: held.append(r))
    with page.expect_request(pattern):
        story(page, 'loading')
    for _ in range(100):
        if held:
            break
        page.wait_for_timeout(20)
    assert held, 'request was not held'
    page.wait_for_selector('.e-loader progress')
    assert page.locator('.e-loader progress').count()
    page.wait_for_function("!document.querySelector('#earth').hidden")
    tap(page, 'exit')
    assert page.evaluate("G.mode==='closed' && !G.sound.playing")
    for handle in held:
        handle.continue_()
    page.unroute(pattern)
    page.wait_for_load_state('networkidle')
    assert page.evaluate("G.mode==='closed' && !G.sound.playing && !G.sound.buffered.length")
    story(page)
    tap(page, 'launch')
    keep_time(page, 1.5)
    assert page.evaluate("G.node.id==='dust' && G.mode==='film' && G.film.t>1")
    tap(page, 'pause')
    tap(page, 'board')
    tap(page, 'exit')

    # A late failure must not invoke the beginning of the story or wipe a refit.
    page.evaluate("""key=>{
      const state = readSave();
      state.speech=62;
      state.earth['kizaru-standard']={at:'tanker',started:true,carry:{power:8,sp:96,mods:['rig','guard','wake']},
        radio:[{id:'lane',who:'air',voice:'air.radio0',words:'old untranslated message'},
               {id:'brace',who:'lin',voice:'lin.crew',words:'future log'}]};
      localStorage.setItem(key, JSON.stringify(state));
    }""", KEY)
    open_lobby(page, url)
    pattern = '**/art/earth/skiffs.webp*'
    page.route(pattern, corrupt)
    story(page, 'error')
    assert page.evaluate("readSave().earth['kizaru-standard'].at==='tanker'")
    page.unroute(pattern, corrupt)
    tap(page, 'reload')
    wait_art(page)
    assert page.evaluate("G.node.id==='tanker' && G.mode==='board' && !('speech' in readSave())")
    assert page.evaluate("G.log.radio.length===1 && G.log.radio[0].cue==='air.radio0' && !('words' in G.log.radio[0])")
    tap(page, 'launch')
    tap(page, 'fly')
    assert page.evaluate("""G.flight.mods.has('guard') && G.flight.mods.size===3 &&
        G.flight.power===8 && G.flight.sp===96 && G.events.spent===1""")
    tap(page, 'pause')
    tap(page, 'radio')
    page.locator('.e-log-nav select').select_option('5')
    assert '신호 보입니다' in page.locator('[data-record="5"]').inner_text()
    assert not any(w in page.locator('.e-panel').inner_text() for w in ['old untranslated', 'future log'])
    snap(page, 'ko-legacy', capture)
    tap(page, 'close')
    tap(page, 'board')
    tap(page, 'exit')
    print('Recovery OK. Incomplete image, cancelled transfer, fresh load and late checkpoint.')


def blocked(page, url, capture):
    page.add_init_script("""Storage.prototype.setItem=function(){throw new DOMException('No storage','QuotaExceededError')};""")
    open_lobby(page, url)
    story(page)
    assert page.locator('.e-storage').is_visible()
    snap(page,'session-only',capture)
    tap(page,'launch')
    tap(page,'skip')
    assert page.evaluate("G.node.id==='tram' && G.mode==='brief'")
    tap(page, 'pause')
    assert page.locator('.e-storage').is_visible()
    assert '저장 후 나가기' not in page.locator('.e-panel').inner_text()
    tap(page,'board')
    assert page.evaluate("G.mode==='board' && G.log.at==='tram'")
    tap(page,'exit')
    story(page)
    assert page.evaluate("G.log.at==='tram'")
    tap(page, 'launch')
    tap(page, 'fly')
    keep_time(page, 1.4)
    assert page.evaluate("G.mode==='fly' && G.flight.time>1")
    print('Storage blocked OK. Visible warning and in-memory checkpoint across menu returns.')


def main():
    parser = ArgumentParser()
    parser.add_argument('--executable')
    parser.add_argument('--capture', type=Path)
    args = parser.parse_args()
    if args.capture:
        args.capture.mkdir(exist_ok=True, parents=True)
    with local() as url, sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=args.executable)
        for scenario in (faulty_images, blocked):
            p = b.new_page(viewport={'width': 320, 'height': 568}, is_mobile=True, has_touch=True)
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
            p.set_default_timeout(15000)
            p.add_init_script(INIT+CONTROL)
            try:
                scenario(p, url, args.capture)
                assert not errors and not p.evaluate('printErrors'), errors
            except Exception:
                print('Recovery error', errors[:3], p.evaluate('[G.mode,G.node?.id,printErrors]'))
                if args.capture:
                    p.screenshot(path=args.capture/'recovery-error.jpg')
                raise
            finally:
                p.close()
        b.close()


if __name__ == '__main__':
    main()
