"""A real file URL and intercepted releases, including a changed texture."""
import hashlib
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = json.loads((root/'release.json').read_text())
origin = 'https://raw.githubusercontent.com/kohkunyoung/iron-man-swarm-survival/main/'
def verify(browser,html):
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
    page.set_default_timeout(35000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)[:150]))
    page.on('console',lambda msg:print(msg.text[:190],flush=True) if msg.type=='error' else None)
    requests=[]
    bad=True
    def release(v):
        global_list=base['files'].copy()
        data={file:(root/file).read_bytes().replace(base['version'].encode(),v.encode())
              for file in ['index.html','js/data.js']}
        data['art/title.webp']=(root/'art/world/orbit.webp').read_bytes()
        for name,body in data.items():
            global_list[name]=hashlib.sha256(body).hexdigest()
        data['release.json']=json.dumps({'version':v,'files':global_list}).encode()
        return data
    files=release('98.0.1')
    def respond(route):
        name=route.request.url.split('?')[0].split('/main/')[-1]
        requests.append(name)
        if name not in files:
            errors.append(name)
            return route.abort()
        body=files[name] if not bad or name!='js/data.js' else b'bad bytes'
        route.fulfill(body=body,content_type='text/plain',headers={'Access-Control-Allow-Origin':'*'})
    page.route(origin+'**',respond)
    page.goto(html.resolve().as_uri(),timeout=65000)
    assert page.locator('a.source-zip').is_visible()
    print(browser.browser_type.name,html.name,page.evaluate('[location.protocol,window.IronGame?.Data?.META.version,!!window.indexedDB,document.querySelector("#save-notice")?.hidden]'), flush=True)
    page.wait_for_timeout(700)
    assert 'js/data.js' in requests and not page.frames[1:],(requests,errors)
    for i in range(4):
        page.tap('#pilot-next')
    for pilot in ['akainu','aokiji']:
        page.tap('#pilot-next')
        card=page.locator(f'.card[data-pilot="{pilot}"][aria-pressed="true"]')
        assert card.locator('.seal').inner_text()=='SOON'
        assert card.locator('img').evaluate('async img=>{await img.decode();return img.naturalWidth>0}')
        assert page.locator('#btn-earth').is_disabled()
        assert page.locator('#btn-pilot-confirm').is_disabled()
        card.focus()
        page.keyboard.press('Enter')
        assert page.locator('#mission-step').is_hidden()
    for i in range(6):
        page.tap('#pilot-prev')
    page.tap('#btn-pilot-confirm')
    page.tap('#btn-start-game')
    page.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    bad=False
    requests.clear()
    online="window.dispatchEvent(new Event('online'))"
    page.evaluate(online)
    page.wait_for_timeout(700)
    assert set(requests)==set(files) and not page.frames[1:],(requests,errors)
    page.tap('#btn-pause')
    assert page.evaluate('IronGame.Game.getState().mode')=='paused'
    page.tap('#btn-pause-lobby')
    def check(v):
        page.wait_for_function("""v=>{const f=document.querySelector('iframe');
          return f?.style.visibility==='visible' && f.contentWindow.IronGame?.Data.META.version===v}""",arg=v)
        new=page.frames[-1]
        new.wait_for_function("document.querySelector('.sky img.visible')?.naturalWidth>0")
        assert new.locator('a.source-zip').is_visible()
        assert new.evaluate("IronGame.Game.getState().mode==='lobby' && !!IronGame.Stages.hull('title') && IronGame.Stages.hull('title').src.startsWith('blob:')")
        assert new.evaluate("JSON.parse(localStorage.getItem('ironman_swarm_save_v1')).selectedStage===1")
        return new
    new=check('98.0.1')
    new.tap('#btn-pilot-confirm')
    new.tap('#btn-missions')
    assert 'LANTERN' in new.locator('#country-options').inner_text()
    files=release('98.0.2')
    requests.clear()
    page.evaluate(online)
    page.wait_for_timeout(600)
    assert 'art/title.webp' not in requests,requests
    assert new.evaluate("IronGame.Data.META.version==='98.0.1'")
    new.tap('#btn-close-country')
    new=check('98.0.2')
    new.tap('#btn-pilot-confirm')
    new.tap('#btn-start-game')
    new.wait_for_function("IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden",timeout=19000)
    new.wait_for_function("!!IronGame.Stages.hull('usa_apache')")
    assert new.evaluate("IronGame.Game.getState().map.code==='USA'")
    if browser.browser_type.name=='webkit':
        # Playwright's WebKit network emulation blocks file: navigation too.
        page.add_init_script("Object.defineProperty(navigator, 'onLine', {get:()=>false})")
    else:
        page.context.set_offline(True)
    requests.clear()
    page.reload(timeout=65000)
    cached=check('98.0.2')
    cached.tap('#btn-earth')
    cached.tap('[data-do="launch"]',timeout=35000)
    cached.wait_for_function("IronGame.Earth.state().film?.line?.cue==='mira.dust1'",timeout=22000)
    assert cached.evaluate("IronGame.Earth.state().film.line.words.includes('아홉 도시') && !('say' in IronGame.EarthSound)")
    cached.tap('[data-do="skip"]')
    cached.tap('[data-do="fly"]')
    cached.wait_for_function("IronGame.Earth.state().flight?.time>.3")
    assert cached.evaluate("IronGame.Earth.state().node.id==='tram'")
    assert not requests,requests
    assert not errors,errors
    print('Corrupt file rejected, battle and briefing deferred, two upgrades, image, USA, save, offline Korean captions and tram OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=getattr(pw,sys.argv[1]).launch(executable_path=sys.argv[2] or None)
        for html in sys.argv[3:] or [root/'index.html']:
            verify(b,Path(html))
        b.close()
