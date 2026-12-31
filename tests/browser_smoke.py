"""Touch, audio, loss, records, replay, and optional input-only full loops."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
STATE = 'IronGame.Game.getState()'
PLAY = STATE+".mode==='playing' && !document.querySelector('#field').hidden"
KEY = "JSON.parse(localStorage.getItem('ironman_swarm_save_v1_edit'))"
CLOCK = """const nativeRAF=window.requestAnimationFrame;
window.requestAnimationFrame=f=>f.name==='mainLoop'?(window.loopFrame=f,1):nativeRAF(f);
window.now=0;
window.steps=n=>{for(let i=0;i<n;i++)loopFrame(window.now+=1000/60)};
"""
MONITOR = """const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dst,...args){
 if(dst instanceof AudioDestinationNode && !window.output) {
   window.output=this.context.createAnalyser(); output.fftSize=2048;
   connect.call(this,output);
 }
 return connect.call(this,dst,...args);
};
window.audible=()=>{
 if(!window.output)return false;
 const x=new Uint8Array(output.fftSize);
 output.getByteTimeDomainData(x);
 return x.some(a=>Math.abs(a-128)>1);
};"""


class Local(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(browser, url, full, drills):
    errors=[]
    page=browser.new_page(viewport=dict(width=390,height=844),has_touch=True)
    page.set_default_timeout(22000)
    page.on('pageerror',lambda error:errors.append(str(error)[:240]))
    page.on('console',lambda m:errors.append(m.text[:240]) if m.type=='error' else None)
    page.add_init_script(MONITOR)
    page.goto(url)
    page.wait_for_function("IronGame.Game.safeLobby() && document.querySelector('.poster').naturalWidth>0")
    for width,height in [(320,568),(390,844),(430,932),(768,1024)]:
        page.set_viewport_size(dict(width=width,height=height))
        assert page.evaluate("""()=>['launch','level','record','scores','sound','guide','waves','practice','dev'].every(k=>{
          const r=document.getElementById(k).getBoundingClientRect();
          return r.x>=0 && r.right<=innerWidth+.1 && r.y>=0 && r.bottom<=innerHeight+.1 && r.width>0;
        })"""),(width,height)
    page.set_viewport_size(dict(width=390,height=844))
    page.wait_for_function('innerWidth===390 && innerHeight===844')
    page.evaluate('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))')
    page.tap('#next')
    assert page.inner_text('#level')=='OVERLOAD'
    page.tap('#next')
    assert page.inner_text('#level')=='APOCALYPSE'
    page.tap('#next')
    page.tap('#launch')
    page.wait_for_function(PLAY)
    page.wait_for_function('audible()')
    area=page.locator('canvas').bounding_box()
    x,y=area['x']+area['width']*.5,area['y']+area['height']*.8
    start=page.evaluate(STATE+'.player.x')
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x-48,y)
    page.mouse.up()
    assert page.evaluate(STATE+'.player.x')<start-36
    page.tap('#q')
    assert page.evaluate(STATE+'.uses')==1
    page.tap('#pause')
    t=page.evaluate(STATE+'.elapsed')
    page.wait_for_timeout(200)
    assert page.evaluate(STATE+'.elapsed')==t
    page.tap('#resume')
    page.wait_for_function(STATE+'.elapsed>'+str(t+.2))
    page.keyboard.down('ArrowRight')
    page.wait_for_function(STATE+'.player.x>'+str(start))
    page.keyboard.up('ArrowRight')
    page.keyboard.press('Escape')
    page.tap('#end')
    assert page.is_visible('#retry')
    page.tap('#close')
    page.wait_for_function("IronGame.Game.safeLobby()")
    page.tap('#setup')
    page.tap('#intros')
    page.tap('#reduced')
    page.tap('#close')
    page.add_init_script(CLOCK)
    page.reload()
    page.wait_for_function("IronGame.Game.safeLobby()")
    page.tap('#launch')
    page.wait_for_function(PLAY)
    assert not page.is_visible('#boss-hp')
    # All four key labels must still point at their own panel after a reload.
    assert page.evaluate("""async()=>{
      const atlas=new Image();
      atlas.src=IronGame.Stages.paths.skillArt;
      await atlas.decode();
      const keys=['q','w','e','r'];
      return atlas.naturalWidth===768 && atlas.naturalHeight===768 && keys.every((key,i)=>{
        const svg=document.querySelector('#'+key+' svg'), v=svg.viewBox.baseVal;
        return svg.querySelector('image').href.baseVal===IronGame.Stages.paths.skillArt &&
          v.x===3+(i%2)*384 && v.y===3+Math.floor(i/2)*384 && v.width===378 && v.height===378;
      });
    }""")
    # The bitmap, input and playfield share a scale, even on short portrait screens.
    for width,height in [(320,568),(375,812),(768,1024),(360,800),(390,844)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_function("""w=>{
          const c=document.querySelector('canvas'),r=c.getBoundingClientRect();
          const {WIDTH,HEIGHT}=IronGame.Data;
          return innerWidth===w && Math.abs(r.left)<.1 && Math.abs(r.right-w)<.1 &&
            c.width===WIDTH && c.height===HEIGHT &&
            Math.abs(r.width/r.height-WIDTH/HEIGHT)<.002;
        }""",arg=width)
        assert page.evaluate("""()=>[...document.querySelectorAll('.tech')].every(btn=>{
          const r=btn.getBoundingClientRect(),icon=btn.querySelector('svg').getBoundingClientRect();
          return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            icon.height>=36 && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===btn;
        })""")
        assert page.evaluate("""()=>{
          const rect=q=>document.querySelector(q).getBoundingClientRect();
          return rect('.progress').bottom<=rect('canvas').top+.1 &&
            rect('.stock').top>=rect('canvas').bottom-.1 &&
            rect('#meter').width>innerWidth*.32 &&
            rect('#hearts').right<=innerWidth &&
            document.querySelector('#hearts').dataset.lives==='3';
        }""")
    # Let the ship die under the normal rules. Skip only canvas painting.
    loss=page.evaluate("""()=>{
      const {Renderer:r,Game:g}=IronGame,draw=r.renderGame;
      let n=0;r.renderGame=s=>{if(++n%120===0)draw(s)};
      const s=g.getState();
      while(s.mode==='playing' && n<12000)steps(1);
      r.renderGame=draw;
      return [s.lives,s.misses,s.mode,s.elapsed,s.score,s.cutIns,s.reduced];
    }""")
    assert loss[:3]==[0,3,'result'] and loss[4]>0 and loss[5:]==[False,True],loss
    page.tap('#retry')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.lives')==3 and page.evaluate(STATE+'.score')==0
    page.tap('#pause')
    page.tap('#end')
    page.tap('#close')
    page.reload()
    assert page.evaluate(KEY+'.arcade.standard[0].score')==int(page.inner_text('#record'))>=loss[4]
    page.tap('#scores')
    assert page.inner_text('#record') in page.inner_text('#ranking')
    page.tap('#close')
    page.tap('#practice')
    page.tap('#before')
    page.tap('#train')
    page.wait_for_function(PLAY)
    page.evaluate('steps(79)')
    assert page.evaluate(STATE+'.round')==15 and page.inner_text('#best')=='UNRANKED'
    # Exercise the live hull, armor gate and delayed damage in a drill.
    page.evaluate("""()=>{
      const s=IronGame.Game.getState();
      s.fire=20;s.player.safe=20;
      while(!s.boss)IronGame.Combat.advance(s,1/60);
      IronGame.Combat.advance(s,1.2);steps(1);
    }""")
    assert page.is_visible('#boss-hp') and page.inner_text('#boss-name')=='AF ONE'
    # Changing equipment must not stretch the SP gauge. The gold timer
    # reads the same clock as the action, including reductions from part breaks.
    assert page.evaluate("""()=>{
      const s=IronGame.Game.getState(), $=q=>document.querySelector(q);
      const {power,lives,cooldown,sp}=s,width=()=>$('#meter').getBoundingClientRect().width;
      const before=width();
      Object.assign(s,{power:s.suit.maxPower,lives:1,cooldown:5.5,sp:75});steps(1);
      const pct=q=>parseFloat($(q).style.getPropertyValue('--fill'));
      const ok=Math.abs(before-width())<.1 && $('#hearts').dataset.lives==='1' &&
        pct('#meter')===50 && $('#r').classList.contains('cooling') &&
        Math.abs(pct('#r')-50)<1 && $('#r span').textContent==='6s';
      Object.assign(s,{power,lives,cooldown,sp});steps(1);
      return ok && !$('#r').classList.contains('cooling') && $('#r span').textContent==='40';
    }""")
    # The canvas shows only the aggregated amount, with distinct, flat
    # colors for ordinary and critical hits, even against the screen edge.
    assert page.evaluate("""()=>{
      const {Game,Renderer,Tactics,Data}=IronGame,s=Game.getState();
      const g=document.querySelector('canvas').getContext('2d'),draw=g.fillText;
      const calls=[];
      g.fillText=function(label,x,y,...args){
        const at=g.getTransform().transformPoint({x,y}),half=this.measureText(label).width/2;
        calls.push([label,this.fillStyle,at.x-half,at.x+half]);
        draw.call(this,label,x,y,...args);
      };
      try {
        for(const critical of [false,true]){
          const x=critical?Data.WIDTH-2:2;
          Tactics.effect(s,'damage',x,120,'',18,.68,{amount:123456,hits:8,critical});
          Renderer.renderGame(s);s.effects.pop();
        }
      }finally{g.fillText=draw}
      const digits=calls.filter(([label])=>label==='123,456');
      return digits.length===2 && digits[0][1]!==digits[1][1] &&
        digits.every(([,color,l,r])=>typeof color==='string' && l>=0 && r<=Data.WIDTH) &&
        !calls.some(([label])=>/CRITICAL| HITS/.test(label));
    }""")
    assert page.evaluate("""()=>{
      const b=IronGame.Game.getState().boss,core=b.parts[3];
      const hit=hp=>{IronGame.Tactics.hit(IronGame.Game.getState(),core,core.hp-core.max*hp);steps(1)};
      hit(.67);
      const $=q=>document.querySelector(q),fill=q=>parseFloat($(q).style.getPropertyValue('--fill'));
      if($('#boss-hp').getAttribute('aria-valuenow')!=='67' || fill('#hp-fill')!==67 || fill('#hp-trail')<=67)return false;
      hit(.42);
      if(!$('#boss-hp').classList.contains('exposed'))return false;
      hit(.16);
      return $('#boss-hp').classList.contains('critical') && $('#hp-value').textContent==='16%' &&
        $('#boss-hp').getBoundingClientRect().bottom<=$('canvas').getBoundingClientRect().top;
    }""")
    page.tap('#pause')
    page.tap('#end')
    assert page.is_visible('#launch')
    page.tap('#setup')
    page.tap('#intros')
    page.tap('#reduced')
    page.tap('#close')
    page.tap('#guide')
    assert page.is_visible('#manual') and page.inner_text('#heading')=='HOW TO PLAY'
    assert page.evaluate("""()=>{const m=document.querySelector('#manual');
      return m.closest('[lang]').lang==='en-US' && !/[가-힣]/.test(m.textContent) &&
        ['3.25','P10','150','50%','ULT','Shift'].every(k=>m.textContent.includes(k))}""")
    page.tap('#close')
    # Touch radar and C must share a cooldown, a lock and the underlying damage gate.
    page.tap('#practice')
    page.evaluate('''()=>{
      for(let i=0;i<IronGame.Director.rounds.length && !document.querySelector('#opponent').textContent.includes('J-20');i++)
        document.querySelector('#after').click();
    }''')
    page.tap('#train')
    page.wait_for_function(PLAY)
    page.evaluate('''()=>{
      const s=IronGame.Game.getState();
      while(!s.boss)IronGame.Combat.advance(s,1/60);
      steps(2);
    }''')
    assert page.inner_text('#scan')=='SCAN 0/2'
    page.tap('#scan')
    assert page.inner_text('#scan')=='SCAN 1/2'
    page.keyboard.press('c')
    assert page.inner_text('#scan')=='SCAN 1/2'
    page.evaluate('steps(28)')
    page.keyboard.press('c')
    assert page.inner_text('#scan').startswith('LOCK')
    assert page.evaluate('()=>{const s=IronGame.Game.getState();return IronGame.Tactics.live(s).length===4}')
    page.tap('#pause')
    page.tap('#end')
    page.reload()
    page.wait_for_function('IronGame.Game.safeLobby()')
    # Verify what the player sees, including transient text outside the DOM.
    assert page.evaluate(r'''async()=>{
      const {Combat:C,Renderer,Director,Progression,Stages,Data}=IronGame;
      const g=document.querySelector('#game-canvas').getContext('2d');
      const paint=g.fillText, seen=new Set();
      const battle=id=>{
        const i=Director.rounds.findIndex(r=>r.id===id);
        const s=C.start(Progression.load({}), {practice:i,seed:23});
        s.fire=s.player.safe=100;
        C.advance(s,s.arrival.duration+.05);
        return s;
      };
      g.fillText=function(label,...args){
        seen.add(String(label));
        paint.call(this,label,...args);
      };
      try{
        const s=battle('usa_raider'),b=s.boss;
        b.deck=['ghost']; C.salvo(s,b);
        C.advance(s,.21); Renderer.renderGame(s);
        C.advance(s,2.75); Renderer.renderGame(s);
        const f=battle('usa_raptor_mid');
        f.boss.turnCut={age:.8,x:.5,y:.8};
        Renderer.renderGame(f);
        for(const [id,attack] of [['usa_blackbird','snapshots'],['usa_nighthawk','paveway']]){
          const r=battle(id);
          if(id==='usa_blackbird'){
            Renderer.renderGame(r);
            for(let i=0;i<16*60 && r.boss.pursuit.phase!=='chase';i++){
              const q=r.boss.pursuit;
              C.advance(r,1/60,{x:q.fixed?(q.target>210?-1:1):0,y:0});
            }
            if(r.boss.pursuit.phase!=='chase')throw Error('SR-71 overtake');
          }
          r.boss.deck=[attack];C.salvo(r,r.boss);
          C.advance(r,.2);Renderer.renderGame(r);
          const run=r.boss.run;
          if(run.recon)run.photos=run.frames.length;
          else r.hazards=[];
          Renderer.renderGame(r);
          run.success=.2;run.reward=12;
          Renderer.renderGame(r);
        }
        const i=Director.rounds.findIndex(r=>r.id==='trident');
        const t=C.start(Progression.load({}),{practice:i,seed:23});
        await Stages.preload(t.map,t.encounter,t.chart,t.suit.id,t.waveSeed,new AbortController().signal,()=>{});
        t.phase='approach';t.boss=null;
        for(const reduced of [false,true]){
          t.reduced=reduced;
          for(const time of [.8,2.2,3.32,4.44,5.45,6.7,7.04,7.69,8.33,8.66,9.93,10.12,10.73,11.69,12.1,12.74,13.23,14.5]){
            t.clock=time;Renderer.renderGame(t);
          }
        }
        for(const reduced of [false,true]){
          for(const move of [...C.patterns(Data.BOSSES.trident),'rage']){
            const run=C.start(Progression.load({}),{practice:i,seed:443});
            const b=C.spawnBoss(run);
            b.age=1.15;C.locate(b);run.reduced=reduced;
            b.deck=[move];b.exposed=true;run.player.safe=run.fire=10;
            C.salvo(run,b);
            const shots=move==='rage'?[.35,1.5,2.2,3.24,4.31,5.6]:[.39,.82,1.37];
            let last=0;
            for(const at of shots){
              C.advance(run,at-last);last=at;Renderer.renderGame(run);
            }
          }
        }
        if(!['CROWN BREAKER','FOCUS LOCK','CORE DISCHARGE','CORE OPEN  /  ×1.5'].every(k=>seen.has(k)))return false;
        return ['TWIN ENGINES COUPLING','CANARD HINGES DEPLOYING','WING ARMOR LOCKING',
          'ESCORT FIRE','BOMBS AWAY','RADAR CONTACT LOST','TARGET REACQUIRED','CHECK SIX!','STAY UNDER THE SHADOW',
          'DROP BLOCKED  /  12 SP','SCAN EVADED  /  12 SP'].every(k=>seen.has(k)) &&
          [...seen].some(k=>k.startsWith('DODGE SCAN')) &&
          !/\p{Script=Hangul}/u.test(document.body.innerText+[...seen].join(''));
      }finally{g.fillText=paint;}
    }''')
    page.reload()
    page.wait_for_function("IronGame.Game.safeLobby()")
    stored=page.evaluate(KEY)
    page.tap('#dev')
    page.wait_for_selector('#pace', state='visible')
    assert page.inner_text('#pace')=='2×'
    for area,start in [('NAVY','3'),('AIR FORCE','7'),('FINAL','11'),('ARMY','0')]:
        page.tap('#branches button:text-is("'+area+'")')
        assert page.input_value('#encounter')==start
    page.tap('#single')
    page.tap('#segments button:last-child')
    page.tap('#watch')
    page.wait_for_function(PLAY)
    assert page.is_visible('#review-deck') and not page.is_visible('#q')
    page.tap('#review-prev')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+".phase==='wave'") and page.is_disabled('#review-prev')
    assert not page.is_visible('#boss-hp')
    page.tap('#review-next')
    page.wait_for_function(PLAY)
    page.tap('#review-replay')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+".phase==='approach'")
    # Tower surfaces and the wreck must receive the terrain grade exactly once.
    # Inspect draw order instead of reading pixels from a file:// canvas.
    assert page.evaluate("""()=>{
      const {Combat,Game,Renderer,Stages}=IronGame;
      const canvas=document.querySelector('#game-canvas'),g=canvas.getContext('2d');
      const paint=g.drawImage,fill=g.fillRect,stage=Stages.draw;
      const s=Game.getState(),original=s.weather;
      let layers,mark;
      g.drawImage=function(...args){
        if(mark && this.globalCompositeOperation==='source-over')layers.push('surface');
        paint.apply(this,args);
      };
      g.fillRect=function(...args){
        if(this.globalCompositeOperation==='saturation')layers.push('grade');
        fill.apply(this,args);
      };
      Stages.draw=(ctx,state,scenery)=>stage(ctx,state,scenery && ((...args)=>{
        mark=true;try{scenery(...args)}finally{mark=false}
      }));
      try{
        for(const dt of [.3,.74,.68]){
          Combat.advance(s,dt);
          for(const weather of ['Day','Rain','Snow','Haze']){
            s.weather=weather;layers=[];Renderer.renderGame(s);
            if(layers.join()!=='surface,surface,surface,surface,grade')return false;
          }
        }
        return !!s.boss?.ruins;
      }finally{
        s.weather=original;Stages.draw=stage;g.fillRect=fill;g.drawImage=paint;
      }
    }""")
    page.tap('#review-replay')
    page.wait_for_function(PLAY)
    page.tap('#review-speed')
    assert page.inner_text('#review-speed')=='4×'
    page.evaluate("IronGame.Combat.advance(IronGame.Game.getState(),1.5);steps(1)")
    page.tap('#pause')
    page.select_option('#attack','2')
    page.evaluate('steps(76)')
    assert page.inner_text('#review-action')=='HELLFIRE'
    page.keyboard.press('KeyQ')
    assert page.evaluate(STATE+'.uses')==0
    page.evaluate("""()=>{
      const r=IronGame.Renderer,paint=r.renderGame;
      r.renderGame=()=>{};
      try {steps(600)} finally {r.renderGame=paint}
    }""")
    assert page.inner_text('#heading')=='REVIEW COMPLETE'
    page.tap('#retry')
    page.wait_for_function(PLAY)
    page.tap('#pause')
    page.tap('#end')
    assert page.evaluate(KEY)==stored
    page.tap('#dev')
    page.select_option('#encounter','2')
    page.tap('#segments button:last-child')
    page.tap('#watch')
    page.wait_for_function(PLAY)
    page.evaluate("IronGame.Combat.advance(IronGame.Game.getState(),2);steps(1)")
    for index,action in [(7,'CROSSFIRE'),(8,'SHATTER VOLLEY'),(9,'SIEGE PRESS')]:
        page.tap('#pause')
        page.select_option('#attack',str(index))
        page.evaluate('''()=>{
          const {Game,Combat,Renderer}=IronGame,s=Game.getState();
          for(const dt of [.64,.45,.68,1.08,.42,.53]){
            Combat.advance(s,dt/s.pace);
            Renderer.renderGame(s);
          }
          steps(1);
        }''')
        assert page.inner_text('#review-action')==action
        assert page.evaluate(STATE+'.boss.siegeMode && !!IronGame.Stages.hull("k3Wing")')
    page.tap('#pause')
    page.tap('#end')
    assert page.evaluate(KEY)==stored
    page.tap('#launch')
    page.wait_for_function(PLAY)
    assert page.is_visible('#q') and page.is_hidden('#review-deck')
    assert page.evaluate(STATE+'.pace')==1
    page.tap('#pause')
    page.tap('#end')
    page.tap('#close')
    before=page.evaluate(KEY)
    page.tap('#launch')
    page.wait_for_function(PLAY)
    page.evaluate("""()=>{
      const s=IronGame.Game.getState();
      s.fire=s.player.safe=100;
      for(let i=0;i<320 && s.phase!=='boss';i++)IronGame.Combat.advance(s,.1);
      s.power=6;s.sp=83;
      IronGame.Tactics.hit(s,s.boss.parts[3],1e9);
      IronGame.Tactics.hit(s,s.boss.parts[3],1e9);
      steps(1);
    }""")
    assert page.evaluate(KEY+'.checkpoints.standard.usa_apache.power')==6
    page.reload()
    page.tap('#next')
    assert page.is_hidden('#continue')
    page.tap('#prev')
    page.tap('#continue')
    assert '02/16' in page.inner_text('#loadout')
    assert page.evaluate("document.querySelector('#cleared-hull').decode().then(()=>true)")
    page.tap('#deploy')
    page.wait_for_function(PLAY)
    assert page.evaluate('()=>{const s='+STATE+';return [s.round,s.power,s.sp,s.lives,s.score]}')==[1,6,83,3,0]
    assert page.inner_text('#best')=='UNRANKED'
    page.evaluate("IronGame.Combat.advance(IronGame.Game.getState(),5);steps(1)")
    page.tap('#pause')
    page.tap('#end')
    page.tap('#restart-point')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.round')==1
    page.tap('#pause')
    page.tap('#end')
    page.tap('#retry')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.round')==0
    assert page.evaluate(KEY+'.arcade')==before['arcade']
    page.tap('#pause')
    page.tap('#end')
    page.tap('#close')
    page.evaluate("v=>localStorage.setItem('ironman_swarm_save_v1_edit',JSON.stringify(v))",before)
    page.reload()
    # Sample the entire maritime handoff through the actual frame loop.
    page.evaluate('''()=>{
      const r=IronGame.Renderer,draw=r.renderGame;
      window.sample=n=>{
        let i=0;
        r.renderGame=s=>{if(++i===n || i%12===1)draw(s)};
        try{steps(n)}finally{r.renderGame=draw}
      };
    }''')
    page.tap('#practice')
    page.tap('#after')
    page.tap('#after')
    page.tap('#after')
    page.tap('#train')
    page.wait_for_function(PLAY)
    page.evaluate('''()=>{
      const s=IronGame.Game.getState();
      s.fire=s.player.safe=100;
      IronGame.Combat.advance(s,4.4);
      for(const i of [0,3,3])IronGame.Tactics.hit(s,s.boss.parts[i],1e7);
      sample(66)
    }''')
    assert page.evaluate(STATE+".falling.def.id==='link_maya'")
    assert page.is_hidden('#boss-hp')
    page.tap('#pause')
    page.tap('#resume')
    page.evaluate('sample(112)')
    assert page.evaluate(STATE+".phase==='down'")
    page.evaluate('sample(48)')
    assert page.inner_text('#heading')=='DRILL CLEAR'
    page.tap('#close')
    page.tap('#setup')
    if page.is_checked('#intros'):
        page.tap('#intros')
    page.tap('#close')
    page.tap('#practice')
    page.tap('#after')
    page.tap('#train')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.clock')==0
    page.evaluate('sample(96)')
    assert page.evaluate(STATE+".phase==='approach'")
    assert page.is_hidden('#boss-hp')
    page.evaluate('sample(65)')
    assert page.is_visible('#boss-hp')
    assert page.inner_text('#boss-name')=='VIRGINIA'
    # Keep the drill going for the full launch clock without an early kill.
    assert page.evaluate('''()=>{
      const s=IronGame.Game.getState(), b=s.boss;
      if(!IronGame.Stages.hull('whiteout') || b.launch<59 || b.launch>60)return false;
      s.player.safe=s.fire=100;
      IronGame.Combat.advance(s,b.launch-9.6);
      sample(3);
      return b.launch>9 && b.launch<10;
    }''')
    page.tap('#pause')
    page.tap('#resume')
    page.evaluate('sample(68)')
    assert page.evaluate('''()=>{
      const {Game,Combat,Renderer}=IronGame,s=Game.getState();
      Combat.advance(s,s.boss.launch+.12);
      if(!s.strike || s.boss.dead || s.shots.length || s.bullets.length)return false;
      const clock=s.elapsed;
      for(const dt of [.28,.64,.81,.36,.79,1.13,1.52,1.8]){
        Combat.advance(s,dt);
        Renderer.renderGame(s);
      }
      return s.elapsed===clock && s.strike.age>7 && !s.cleared;
    }''')
    page.evaluate('sample(60)')
    assert page.inner_text('#heading')=='NUCLEAR STRIKE'
    assert not errors,errors[:4]
    page.tap('#close')
    page.evaluate("v=>localStorage.setItem('ironman_swarm_save_v1_edit',JSON.stringify(v))",before)
    page.reload()
    page.wait_for_function("IronGame.Game.safeLobby()")
    baseline=page.evaluate(KEY)
    page.tap('#waves')
    assert page.locator('#wave-select option').count()==16
    page.tap('#wave-prev')
    assert page.input_value('#wave-select')=='15'
    page.tap('#wave-next')
    page.select_option('#wave-power','4')
    page.select_option('#wave-sp','150')
    page.fill('#wave-seed','123456')
    page.tap('#wave-start')
    page.wait_for_function(PLAY)
    plan=page.evaluate(STATE+'.plan')
    assert page.evaluate(STATE+'.power===4 && '+STATE+'.sp===150')
    page.evaluate('steps(35)')
    page.tap('#pause')
    assert '123456' in page.inner_text('#stats')
    page.tap('#retry')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.plan')==plan
    page.evaluate('steps(25)')
    page.tap('#pause')
    page.tap('#wave-new')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+'.seed')!=123456
    page.tap('#pause')
    page.tap('#wave-edit')
    page.select_option('#wave-select','11')
    assert page.input_value('#wave-power')=='4'
    page.tap('#wave-start')
    page.wait_for_function(PLAY)
    page.evaluate('steps(20)')
    assert page.evaluate(STATE+'.space.passes.length>0')
    page.tap('#pause')
    page.tap('#wave-advance')
    page.wait_for_function(PLAY)
    assert page.evaluate(STATE+".round===12 && "+STATE+".waveSeed==='link_su57'")
    page.tap('#pause')
    page.tap('#end')
    assert page.evaluate(KEY)==baseline
    assert not errors,errors[:4]
    page.reload()
    print('Wave settings, retry, shuffle, setup, orbit, advance and save isolation OK',flush=True)
    print('Maya sinking, pause, Virginia surfacing, countdown, blast and drill defeat OK',flush=True)
    print('Boss checkpoint, reload, continue, restart, difficulty and score isolation OK',flush=True)
    print('English manual and combat overlays, dev navigation, attack seek, replay and score isolation OK',flush=True)
    print(browser.browser_type.name,'input, audio, settings, loss, retry, records, drill OK',loss,flush=True)
    bot=(ROOT/'tests/arcade.js').read_text()
    for i in range(16 if drills else 0):
        page.reload()
        r=page.evaluate(bot,dict(practice=i,seed=9384+i,drawEvery=120))
        assert not r['failed'] and r['cleared']==1 and r['mode']=='result',r
        assert not errors,errors[:4]
    if drills:
        print('16 boss drill clears OK',flush=True)
        for i in range(16):
            page.reload()
            r=page.evaluate(bot,dict(wave=i,seed=180054+i,drawEvery=60))
            assert not r['failed'] and not r['cleared'] and r['mode']=='result' and r['spawned']>0,r
            assert r['victory'] and page.inner_text('#heading')=='WAVE CLEAR',r
            assert page.is_disabled('#wave-advance')==(i==15)
            assert page.evaluate(KEY)==baseline
            assert not errors,errors[:4]
        print('16 wave drill clears OK',flush=True)
    for level in full:
        page.reload()
        for _ in range(level):
            page.tap('#next')
        name=page.inner_text('#level')
        r=page.evaluate(bot,dict(seed=9388+level,drawEvery=238))
        assert not r['failed'] and r['loop']==2 and r['cleared']==16,r
        assert {'rear','rage','orbit','ray','blend','triad','fusion','trident'}<=set(r['events']),r
        assert set(r['loot'])=={'P','SP'}
        print(name, {k:r[k] for k in ['score','time','frames','draws','misses','kills','combo','grazes','skills']},
              'attacks',len(r['attacks']),flush=True)
        assert not errors,errors[:4]
        page.tap('#pause')
        page.tap('#end')
        page.tap('#close')
        page.reload()
        page.tap('#continue')
        assert page.locator('#checkpoint option').count()==16
        assert page.input_value('#checkpoint')=='usa_af1'
        page.tap('#deploy')
        page.wait_for_function(PLAY)
        assert page.evaluate('()=>{const s='+STATE+';return [s.loop,s.round,s.continued]}')==[2,0,True]
        page.tap('#pause')
        page.tap('#end')
        page.tap('#close')
        for _ in range(level):
            page.tap('#prev')
    assert not errors,errors[:4]
    page.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine',default='chromium',choices=['chromium','webkit','firefox'])
    parser.add_argument('--executable')
    parser.add_argument('--file',action='store_true')
    parser.add_argument('--full',nargs='+',type=int,choices=[0,1,2],default=[])
    parser.add_argument('--drills',action='store_true')
    opts=parser.parse_args()
    if opts.file:
        url=(ROOT/'index.html').as_uri()
    else:
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(Local,directory=str(ROOT)))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url='http://127.0.0.1:%d/'%server.server_port
    with sync_playwright() as pw:
        browser=getattr(pw,opts.engine).launch(executable_path=opts.executable)
        try:
            verify(browser,url+'?edit=1',opts.full,opts.drills)
        finally:
            browser.close()
