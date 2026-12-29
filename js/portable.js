'use strict';
// A downloaded game keeps its original local files. Store verified differences
// in this browser, and mount a complete newer version only from a safe lobby.
window.IronGame.Portable=(function () {
  const root='https://raw.githubusercontent.com/kohkunyoung/iron-man-swarm-survival/main/';
  const releases='rr_portable_v1';
  const allowed=/^(?:index\.html|fonts\/arcade\.css|style\.css|js\/[a-z0-9-]+\.js|art\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.webp)$/;
  const valid=v=>typeof v==='string' && /^\d+\.\d+\.\d+$/.test(v);
  function newer(a,b) {
    if (!valid(a) || !valid(b)) return false;
    const base=b.split('.').map(Number);
    return a.split('.').map((v,i)=>Number(v)-base[i]).find(Boolean)>0;
  }
  async function hash(buffer) {
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
    return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  }
  async function get(path) {
    const ctrl=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),45000);
    try {
      const res=await fetch(root+path,{signal:ctrl.signal,cache:'no-store',credentials:'omit',
        referrerPolicy:'no-referrer',redirect:'error'});
      if (!res.ok) throw Error('Release not available');
      return await res.arrayBuffer();
    } finally {clearTimeout(timer);}
  }
  const decode=bytes=>new TextDecoder().decode(bytes);
  function open() {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(releases,1);
      req.onupgradeneeded=()=>req.result.createObjectStore('updates');
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
  }
  async function cache(key,data) {
    const db=await open();
    try {
      return await new Promise((resolve,reject)=>{
        const tx=db.transaction('updates',data?'readwrite':'readonly');
        const store=tx.objectStore('updates');
        const req=data?store.put(data,key):store.get(key);
        tx.oncomplete=()=>resolve(req.result);
        tx.onabort=()=>reject(tx.error);
      });
    } finally { db.close(); }
  }
  function checkList(list) {
    const entries=Object.entries(list.files);
    if (!valid(list.version) || !list.files['index.html'] || entries.length>1024 ||
        entries.some(([path,digest])=>!allowed.test(path) || !/^[a-f0-9]{64}$/.test(digest)))
      throw Error('Invalid release');
    return entries;
  }
  async function stage(list,base,prior) {
    const todo=checkList(list).filter(([path,digest])=>base[path]!==digest);
    const files={};
    async function worker() {
      while (todo.length) {
        const [path,digest]=todo.pop();
        const bytes=prior?.list.files[path]===digest && prior.files[path] ||
          await get(path+'?rr-sha='+digest);
        if (await hash(bytes)!==digest) throw Error('Incomplete release');
        files[path]=bytes;
      }
    }
    await Promise.all(Array.from({length:4},worker));
    if (!files['index.html'] || !decode(files['index.html']).includes('name="roster-version" content="'+list.version+'"'))
      throw Error('Mismatched index');
    return {list,files};
  }
  function launch(update) {
    // Fill unchanged modules from the embedded game (or the adjacent folder).
    // Changed images use blob URLs, so an interrupted connection is harmless.
    const {files,list}=update;
    const doc=new DOMParser().parseFromString(decode(files['index.html']),'text/html');
    const urls=[];
    function blob(data,type) {
      const url=URL.createObjectURL(new Blob([data],{type}));
      urls.push(url);
      return url;
    }
    const art={};
    for (const name of Object.keys(list.files)) {
      if (!name.endsWith('.webp')) continue;
      if (files[name]) art[name]=blob(files[name],'image/webp');
      else if (window.RRImages?.[name]) art[name]=window.RRImages[name];
    }
    const single=!!window.RRImages;
    for (const el of doc.querySelectorAll('script[src],link[rel="stylesheet"]')) {
      const attr=el.tagName==='SCRIPT'?'src':'href';
      const file=el.getAttribute(attr).split('?')[0];
      if (!allowed.test(file) || !list.files[file]) throw Error('Unexpected dependency');
      const data=files[file] || (single && document.querySelector('[data-file="'+file+'"]')?.textContent);
      if (data) el.setAttribute(attr,blob(data,attr==='src'?'text/javascript':'text/css'));
      else if (single) throw Error('Missing dependency');
    }
    const frame=document.createElement('iframe');
    frame.title='ROSTER RIFT';
    frame.style.cssText='display:block;position:fixed;inset:0;width:100%;height:100%;border:0;z-index:10000;background:#040921';
    frame.style.visibility='hidden';
    // about:srcdoc inherits the local page storage and its relative asset base.
    const setup=doc.createElement('script');
    setup.textContent='window.RRImages=parent.IronGame.Portable.images;';
    doc.head.prepend(setup);
    api.images=art;
    frame.srcdoc='<!doctype html>'+doc.documentElement.outerHTML;
    document.body.appendChild(frame);
    return {frame,dispose(){frame.remove();urls.forEach(url=>URL.revokeObjectURL(url));}};
  }
  function start(version,base,canSwap,suspend) {
    const key=location.pathname+'@'+version;
    let busy=false,active=null,ready=null,installing=false,restored=false;
    async function restore() {
      const prior=await cache(key);
      if (!prior || !newer(prior.list.version,version)) return;
      for (const [name,digest] of checkList(prior.list)) {
        if (base[name]!==digest && (!prior.files[name] || await hash(prior.files[name])!==digest))
          throw Error('Incomplete cache');
      }
      return prior;
    }
    const safe=()=>active?active.frame.contentWindow.IronGame.Game.safeLobby():canSwap();
    async function apply() {
      if (!ready || installing || !safe()) return;
      installing=true;
      const update=ready;
      ready=null;
      let candidate;
      try {
        candidate=launch(update);
        const frame=candidate.frame;
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error('Startup timeout')),20000);
          frame.onload=()=>{
            const game=frame.contentWindow.IronGame;
            if (!game) return;
            clearTimeout(timer);
            if (game.Data?.META.version===update.list.version && game.Game?.safeLobby?.()) resolve();
            else reject(Error('Boot failed'));
          };
        });
        if (!safe()) { ready=update;candidate.dispose();return; }
        suspend();
        const old=active;
        active=candidate;
        frame.style.visibility='visible';
        frame.contentWindow.focus();
        document.title='ROSTER RIFT · v'+update.list.version;
        old?.dispose();
        version=update.list.version;
        // Commit only after a successful boot. A failed build never displaces
        // a working offline release, even if all its hashes were correct.
        if (!update.cached) await cache(key,update).catch(()=>{});
      } catch { candidate?.dispose(); }
      finally { installing=false; }
    }
    async function check() {
      if (busy || installing || document.hidden) return;
      if (ready) return apply();
      busy=true;
      try {
        if (!restored) {
          restored=true;
          const prior=await restore().catch(()=>null);
          if (prior) {
            ready={...prior,cached:true};
            await apply();
          }
        }
        if (!navigator.onLine || ready) return;
        const list=JSON.parse(decode(await get('release.json?rr-check='+Date.now())));
        if (!newer(list.version,version)) return;
        // Loading a full cache on every poll is expensive on mobile.
        const previous=active ? await cache(key).catch(()=>null) : null;
        ready=await stage(list,base,previous);
        await apply();
      } catch { /* Offline, blocked or mid-publish. Keep playing this copy. */ }
      finally { busy=false; }
    }
    api.apply=apply;
    document.addEventListener('visibilitychange',check);
    window.addEventListener('online',check);
    window.setInterval(check,60000);
    check();
    return apply;
  }
  const api={start,newer,images:null};
  return api;
})();
