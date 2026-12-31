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
        data['art/title-a.webp']=(root/'art/title-b.webp').read_bytes()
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
    assert page.locator('#settings a').count()==1
    print(browser.browser_type.name,html.name,page.evaluate('[location.protocol,window.IronGame?.Data?.META.version,!!window.indexedDB,document.querySelector("#save-notice")?.hidden]'),flush=True)
    page.wait_for_timeout(1100)
    assert 'js/data.js' in requests and not page.frames[1:],(requests,errors)
    page.tap('#launch')
    play="IronGame.Game.getState().mode==='playing' && document.querySelector('#loading').hidden"
    page.wait_for_function(play,timeout=19000)
    assert page.evaluate('''()=>{
        const art=IronGame.Stages.paths.skillArt;
        const icons=[...document.querySelectorAll('.tech image')];
        return (!window.RRImages || art.startsWith('data:image/webp;')) && icons.length===4 &&
          icons.every(node=>node.href.baseVal===art);
    }''')
    bad=False
    requests.clear()
    online="window.dispatchEvent(new Event('online'))"
    page.evaluate(online)
    page.wait_for_timeout(1100)
    assert set(requests)==set(files) and not page.frames[1:],(requests,errors)
    page.tap('#pause')
    assert page.evaluate('IronGame.Game.getState().mode')=='paused'
    page.tap('#end')
    assert not page.frames[1:]
    page.tap('#close')
    def check(v):
        page.wait_for_function("""v=>{const f=document.querySelector('iframe');
          return f?.style.visibility==='visible' && f.contentWindow.IronGame?.Data.META.version===v}""",arg=v)
        new=page.frames[-1]
        new.wait_for_function("document.querySelector('.poster')?.naturalWidth>0")
        assert new.locator('#launch').is_visible()
        assert new.evaluate("IronGame.Game.safeLobby() && IronGame.Stages.paths.titleA.startsWith('blob:')")
        assert new.evaluate("JSON.parse(localStorage.getItem('ironman_swarm_save_v1')).sortie===1")
        return new
    new=check('98.0.1')
    new.tap('#guide')
    files=release('98.0.2')
    requests.clear()
    page.evaluate(online)
    page.wait_for_timeout(1000)
    assert 'art/title-a.webp' not in requests,requests
    assert new.evaluate("IronGame.Data.META.version==='98.0.1'")
    new.tap('#close')
    new=check('98.0.2')
    new.tap('#launch')
    new.wait_for_function(play,timeout=19000)
    new.wait_for_function("!!IronGame.Stages.hull('usa_apache')")
    assert new.evaluate("IronGame.Game.getState().round===0")
    new.tap('#pause')
    if browser.browser_type.name=='webkit':
        # Playwright's WebKit network emulation blocks file: navigation too.
        page.add_init_script("Object.defineProperty(navigator, 'onLine', {get:()=>false})")
    else:
        page.context.set_offline(True)
    requests.clear()
    page.reload(timeout=65000)
    page.wait_for_function("document.querySelector('iframe')?.style.visibility==='visible'")
    cached=page.frames[-1]
    assert cached.evaluate("IronGame.Data.META.version==='98.0.2'")
    cached.tap('#launch')
    cached.wait_for_function(play)
    assert not requests,requests
    assert not errors,errors
    print('Corrupt file rejected, battle and menu deferred, two upgrades, image, scores and offline play OK',flush=True)
    page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=getattr(pw,sys.argv[1]).launch(executable_path=sys.argv[2] or None)
        for html in sys.argv[3:] or [root/'index.html']:
            verify(b,Path(html))
        b.close()
