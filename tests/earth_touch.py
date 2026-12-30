"""Mobile regression tests. Drag with a right thumb and cast with the left.

The only initial fixture is a saved checkpoint. No edits to live combat state.
Use Chromium's touchscreen input so pointer capture and cancellation are real.
"""
from argparse import ArgumentParser
from pathlib import Path

from earth_browser import INIT, CONTROL, enter, keep_time, local, snap, sync_playwright, tap, wait_art


def hands(page, path):
    send = page.context.new_cdp_session(page).send
    rect = page.locator('#earth-canvas').bounding_box()

    def right(x, y):
        return dict(id=7, x=rect['x']+x*rect['width']/420, y=rect['y']+y*rect['height']/740)

    def left(slot):
        box = page.locator(f'[data-skill="{slot}"]').bounding_box()
        return dict(id=15, x=box['x']+box['width']*.5, y=box['y']+box['height']*.5)

    def fingers(kind, *points):
        send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=list(points)))

    def moved(x, y):
        # Compositor batching can deliver the pointer event after the
        # dispatch call returns. Wait for the actual HUD-space position.
        page.wait_for_function("""([x,y])=>Math.abs(G.flight.player.x-x)<2 &&
          Math.abs(G.flight.player.y-y)<2""",arg=[x,y],timeout=3500)

    def pos():
        return page.evaluate('[G.flight.player.x,G.flight.player.y,G.flight.sp,G.flight.uses]')

    tap(page, 'launch')
    wait_art(page)
    tap(page, 'guide')
    assert page.locator('.e-panel').evaluate("e=>e.scrollWidth<=e.clientWidth")
    tap(page, 'close')
    tap(page, 'fly')
    keep_time(page, 3.7)
    assert page.evaluate("G.node.id==='dragon' && G.mode==='fly' && G.flight.bullets.length>0")
    before = pos()
    # Start outside the left controls. A touch alone must never teleport.
    fingers('Start', right(337, 573))
    assert before == pos()
    fingers('Move', right(317, 536))
    moved(before[0]-23,before[1]-42.55)
    x, y, sp, uses = pos()
    assert abs(x-before[0]+23) < 2 and abs(y-before[1]+42.55) < 2, pos()
    fingers('Start', right(317, 536), left(1))
    assert pos()[2:] == [sp-20, uses+1], pos()
    fingers('Move', right(337, 573), left(1))
    moved(*before[:2])
    fingers('End')
    keep_time(page, .73)
    assert page.evaluate("G.flight.reflected && G.flight.uses===1 && !!document.querySelector('.e-reflected')")
    snap(page, 'parry', path)
    # Touch-down AND the browser's synthesized click must consume the skill once.
    before = pos()
    page.tap('[data-skill="0"]')
    assert pos()[2:] == [before[2]-10, before[3]+1]
    assert page.evaluate("""!G.flight.reflected && !document.querySelector('.e-reflected')
      && Number(document.querySelector('.e-meter b').textContent)===G.flight.sp
      && Math.abs(parseFloat(document.querySelector('.e-meter i').style.getPropertyValue('--fill'))-100*G.flight.sp/150)<.01""")
    keep_time(page, .38)
    snap(page, 'boosted', path)
    keep_time(page, 1.50)
    before = pos()
    # Ult spends 40 before its area hit. The closed shield can refund
    # three-point increments for overflow during the same input event.
    page.tap('[data-skill="3"]')
    after = pos()
    assert after[3] == before[3]+1 and after[2] < before[2], (before, after)
    refund = after[2] - (before[2]-40)
    assert refund >= 0 and refund % 3 == 0, refund
    if refund:
        assert page.evaluate("G.flight.boss.charged===.38 && G.flight.boss.shielded===.33")
    print("Ult charge returned", refund, "SP", flush=True)
    keep_time(page, 3.45)
    assert page.evaluate("G.flight.recharge>0 && !document.querySelector('.e-cooling').hidden")
    snap(page, 'recharge', path)
    # A system cancel must release the old pointer. A new finger must not
    # inherit the last delta, even after moving near the bottom controls.
    fingers('Start', right(367, 508))
    fingers('Cancel')
    before = pos()
    fingers('Start', right(260, 316))
    assert before == pos()
    fingers('Move', right(293, 318))
    fingers('End')
    moved(before[0]+37.95,before[1]+2.3)
    page.wait_for_timeout(300)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    frozen = page.evaluate('G.flight.time')
    keep_time(page, 1.86)
    assert page.evaluate("G.overlay==='pause' && G.sound.paused")
    assert frozen == page.evaluate('G.flight.time')
    # Resize while paused. The aspect ratio and touch mapping must survive.
    page.set_viewport_size({'width': 428, 'height': 926})
    page.wait_for_function("innerWidth===428 && document.querySelector('.earth-frame').clientWidth>320")
    # Let the updated viewport reach the compositor before sending a real tap.
    snap(page, 'paused', path)
    page.wait_for_timeout(320)
    tap(page, 'close')
    page.wait_for_function("!G.overlay", timeout=4000)
    keep_time(page, .28)
    rect = page.locator('#earth-canvas').bounding_box()
    assert abs(rect['width']*740/420-rect['height']) < 1
    before = pos()
    fingers('Start', right(280, 405))
    fingers('Move', right(251, 402))
    fingers('End')
    moved(before[0]-33.35,before[1]-3.45)
    assert page.evaluate("G.flight.time>0 && !G.sound.paused && !G.overlay")
    snap(page, 'resumed', path)
    print('Two-thumb cast, W to Q, spend, Ult, pointer cancellation and resized resume OK', flush=True)


def main():
    parser = ArgumentParser()
    parser.add_argument('--executable')
    parser.add_argument('--capture', type=Path)
    args = parser.parse_args()
    if args.capture:
        args.capture.mkdir(parents=True, exist_ok=True)
    with local() as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.executable)
        p = browser.new_page(viewport={'width': 320, 'height': 568},
                             has_touch=True, is_mobile=True, device_scale_factor=2)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        p.set_default_timeout(40000)
        p.add_init_script(INIT+CONTROL+"""
        localStorage.setItem('ironman_swarm_save_v1', JSON.stringify({difficulty:'standard',
          earth:{'kizaru-standard':{at:'dragon',started:true,carry:{power:1,sp:150}}}}));
        """)
        try:
            enter(p, url)
            hands(p, args.capture)
            assert not errors and not p.evaluate('printErrors'), errors
        except Exception:
            print('Touch error', errors, p.evaluate('[G.mode,G.node?.id,printErrors]'))
            if args.capture:
                p.screenshot(path=args.capture/'error.jpg')
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    main()
