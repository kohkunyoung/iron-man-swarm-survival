"""Real-clock playthrough with audio, frame intervals and end-state checks.

This run leaves requestAnimationFrame, keyboard handling, the combat clock,
loading and audio decoding intact. It reads the active objective to decide
which inputs to send. No save, position, time or outcome is injected.
"""
from argparse import ArgumentParser
import json
from pathlib import Path
import time

from earth_browser import local, sync_playwright


ACTIONS = r"""
()=>{
 const game=IronGame.Earth;
 const directions=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
 const key=(code,down=true)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
 const press=code=>{key(code);key(code,false);};
 const button=name=>document.querySelector('[data-do="'+name+'"]:not(:disabled)');
 const hit=name=>button(name)?.click();
 const visible=i=>!!document.querySelector('[data-skill="'+i+'"]:not(:disabled)');
 const quantile=(ds,k)=>ds.slice().sort((a,b)=>a-b)[Math.floor(ds.length*k)]||0;
 const history=window.flightStats=[];
 const lines=window.shownLines=[];
 const unlocked=window.unlock=[];
 // Inspect actual canvas text, including wrapped rows and letters. A cue
 // in game state alone is not evidence that the player can see its text.
 const ctx=document.querySelector('#earth-canvas').getContext('2d');
 const fill=ctx.fillText;
 const paper=window.paper=[];
 let drawn=[],active=null;
 const compact=text=>text.replace(/\s+/g,' ').trim();
 ctx.fillText=function(text,x,y,...rest) {
   if(this.globalAlpha>.65 && text && y>0 && y<740)drawn.push(String(text));
   return fill.call(this,text,x,y,...rest);
 };
 const visibleText=entry=>{
   if(active!==entry){
     active=entry;
     if(entry?.words && !entry.cue)paper.push({scene:current,who:entry.who,text:entry.words});
   }
   if(entry?.words){
     const data=entry.cue?lines.at(-1):paper.at(-1);
     if(!data.painted){
       const target=compact(entry.words);
       for(let start=0;start<drawn.length;start++){
         if(!target.startsWith(compact(drawn[start])))continue;
         let row='';
         for(let i=start;i<drawn.length;i++){
           row=compact(row+' '+drawn[i]);
           if(row===target){data.painted=true;break;}
           if(!target.startsWith(row))break;
         }
         if(data.painted)break;
       }
     }
   }
   drawn.length=0;
 };
 let prev,prevT,lastLine=null,start=performance.now(),current,memo,local=0,retry=0,lastSkill=0,seq=0;
 let frames=[],done=false;
 window.addEventListener('unhandledrejection',e=>{window.liveError=String(e.reason)});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)console.error('Hidden')});
 function record(){
   if(!current)return;
   const data=game.state(),s=memo;
   const r={id:current,frames:frames.length,duration:Math.round(local*100)/100,
     median:quantile(frames,.5),p95:quantile(frames,.95),max:quantile(frames,1-1e-8),
     fps:frames.length/(local||1),time:s?.time,hits:s?.misses,kills:s?.kills,sp:s?.sp,
     reason:s?.reason,course:s?.boss?.course,evac:s?.evacuated,
     elapsed:(performance.now()-start)/1000,
     peak:Math.round(data.sound.bytes/1024/1024*10)/10};
   history.push(r);
   if(r.duration>.4)console.info('LIVE',JSON.stringify(r));
 }
 function run(time){
  if(done)return;
  try{
   const view=game.state(),{node,flight:s,mode,film:f}=view;
   if(mode==='loading'){
     prevT=time;requestAnimationFrame(run);return;
   }
   if(!node||view.overlay||mode==='error')throw Error('Mode '+mode+' '+view.overlay);
   const tag=node.id+'/'+mode;
   if(prev!==tag){
     record();
     if(mode!=='fly')directions.forEach(k=>key(k,false));
     local=0;frames=[];prev=tag;prevT=time;current=tag;memo=s;
     if(unlocked[unlocked.length-1]!==node.id){retry=0;unlocked.push(node.id);}
     seq++;
     lastSkill=0;
   }else {
     frames.push(time-prevT);
     local+=(time-prevT)/1000;
     prevT=time;
   }
   const entry=mode==='film'?f.line:mode==='fly'?s.radio:null;
   const cue=entry?.cue||'';
   if(lastLine!==cue){
     lines.push({key:cue,at:(time-start)/1000,scene:tag,playhead:f?.t||s?.time||0,
       text:entry?.words,original:IronGame.EarthStory.lines[cue],
       length:cue?IronGame.EarthStory.readTime(entry.words):0});
     lastLine=cue;
   }
   visibleText(entry);
   if(mode==='ticket'&&local>1.42){
     record();done=true;window.ending=view.events;
   }else if(mode==='board'&&local>1.3)hit('launch');
   else if(mode==='brief'&&local>1.45)hit('fly');
   else if(mode==='report'){
     if(local>.8&&!view.choice) {
      const fitting={zero:'rig',car:'guard',joint:'cells'}[node.id];if(fitting)hit('fit-'+fitting);
     }
     if(local>1.68)hit('commit');
   }else if(mode==='act'&&local>1.37)hit('act');
   else if(mode==='failed'&&local>1.25){
     if(++retry>4)throw Error('No progress '+tag);
     hit('retry');
   }else if(mode==='fly'){
     const p=s.player,t=s.time,ace=s.boss;
     let target={x:ace?.x||s.enemies.find(e=>e.path==='leader'&&!e.dead)?.x||210,y:569};
     if(s.cargo)target=s.caught?s.dock:s.cargo;
     if(s.marks.length)target=s.marks.find(m=>!m.at)||s.gather||{x:218,y:552};
     if(s.node.wave)target.x=210+Math.sin(t*(1.54+.22*retry))*123;
     if(ace?.cast?.method===3)target.x=ace.cast.gap;
     const margin=Math.max(8, Math.min(19,(frames.at(-1)||20)*.23));
     const delta=[p.x-target.x,target.x-p.x,p.y-target.y,target.y-p.y];
     directions.forEach((k,j)=>key(k,delta[j]>margin));
     if(!s.finish && t>lastSkill+.78) {
       let n=-1;
       if((ace?.opening||s.pad||s.node.wave&&t>9||s.id==='leaders'&&t>1)&&visible(3))n=3;
       else if(t>2&&s.id==='lane'&&s.bullets.length&&visible(1))n=1;
       else if(s.id==='deckwing'&&t>3&&t<9&&visible(2))n=2;
       else if((s.id==='rings'||s.id==='guard'&&s.sp>65)&&visible(0))n=0;
       if(n!==-1){press(['KeyQ','KeyW','KeyE','KeyR'][n]);lastSkill=t;}
     }
   }
   if(local>160||performance.now()-start>2290000)throw Error('Stuck at '+tag);
   requestAnimationFrame(run);
  }catch(e){window.liveError=e.stack;console.error(e.stack);}
 }
 window.live=()=>[current,local,seq];
 requestAnimationFrame(run);
}
"""


def check(result):
    assert not result['errors'] and not result.get("error"), (result['errors'], result.get('error'))
    assert not result['failures'], result['failures']
    assert result['ending']['roundTrip'] and result['ending']['power']
    assert result['order'] == result['unlock']
    assert any(t.get('evac') == 36 for t in result['stats'])
    lines = result['lines']
    played = [a for a in lines if a['key']]
    absent = set(result['catalogue']) - {line['key'] for line in played}
    assert not absent, sorted(absent)
    paper = result['paper']
    assert len(paper) == 16, paper
    missing = [(row['scene'], row['text']) for row in played + paper if not row.get('painted')]
    assert not missing, missing
    bad = []
    for current, following in zip(lines, lines[1:]):
        if not current['key']:
            continue
        early = current['at'] + current['length'] - following['at']
        if (early > .18 or not any('가'<=c<='힣' for c in current['text'])
                or current.get('text') != current.get('original')):
            bad.append((current['scene'], current['key'], round(early, 3)))
    assert not bad, bad
    frames = sum(x['frames'] for x in result['stats'])
    seconds = result['stats'][-1]['elapsed']
    print('%d nodes, %d Korean captions, %d distinct lines, %.1f seconds, %.1f fps'
          % (len(result['unlock']), len(played), len(result['catalogue']), seconds, frames/seconds))
    print(len(played), 'captions and', len(paper), 'written messages and notices drawn on canvas')
    print('Boarding pass verified', result['save']['carry'])


def run(browser, args, url):
    width, height = map(int, args.size.split('x'))
    page = browser.new_page(viewport={'width': width, 'height': height},
                            device_scale_factor=args.dpr, is_mobile=True, has_touch=True)
    errors = []

    def watch(message):
        if message.text.startswith('LIVE '):
            line = json.loads(message.text[5:])
            print(line['id'], 's', line['duration'], 'fps', round(line['fps']),
                  'p95 ms', round(line['p95']), 'hits', line.get('hits', ''),
                  line.get('reason', ''), 'elapsed', round(line['elapsed']), flush=True)
        elif message.type == 'error':
            errors.append(message.text[:250])
            print('ERROR', message.text[:250], flush=True)

    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', watch)
    if args.out:
        args.out.mkdir(exist_ok=True, parents=True)
    start = time.monotonic()
    page.goto(args.url or url, timeout=120000)
    page.wait_for_selector('#btn-earth:enabled')
    page.wait_for_function("!document.querySelector('#lobby').inert")
    page.tap('#btn-earth')
    page.wait_for_selector('[data-do="launch"]', timeout=60000)
    print('Loaded story in %.2fs' % (time.monotonic()-start), flush=True)
    page.evaluate(ACTIONS)
    seq = 0
    while True:
        page.wait_for_function("""
          n=>window.ending || window.liveError || (window.live()[2]>n && window.live()[1]>.77)
        """, arg=seq, timeout=182000, polling=390)
        if page.evaluate('!!window.ending || !!window.liveError'):
            break
        name, _, seq = page.evaluate('live()')
        if args.out and args.capture:
            page.screenshot(path=args.out/('%03d-%s.jpg' % (seq, name.replace('/', '-'))),
                            quality=86, timeout=12000)
        if args.out and seq % 6 == 1:
            status = page.evaluate('({stats:flightStats,lines:shownLines,paper,unlock})')
            (args.out/'metrics.json').write_text(json.dumps(status))
    result = page.evaluate("""({
      stats:flightStats, lines:shownLines, paper, unlock,
      order:IronGame.EarthStory.nodes.map(n=>n.id),
      catalogue:Object.keys(IronGame.EarthStory.lines), error:window.liveError,
      ending:window.ending, save:IronGame.Earth.state().log, failures:IronGame.EarthSound.failure()
    })""")
    result['errors'] = errors
    if args.out:
        (args.out/'metrics.json').write_text(json.dumps(result, indent=2))
    check(result)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--url')
    parser.add_argument('--executable')
    parser.add_argument('--size', default='390x844')
    parser.add_argument('--dpr', type=float, default=1)
    parser.add_argument('--out', type=Path, help='directory for metrics.json')
    parser.add_argument('--capture', action='store_true', help='save screenshots to --out as well')
    args = parser.parse_args()
    if args.capture and not args.out:
        parser.error('--capture needs an --out directory')
    with local() as url, sync_playwright() as pl:
        browser = pl.chromium.launch(executable_path=args.executable,
                                     args=['--disable-background-timer-throttling'])
        try:
            run(browser, args, url)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
