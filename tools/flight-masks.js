'use strict';
// Rebuild the 32x32 gameplay masks after changing a campaign hull.
// Offline authoring only. ImageMagick is never required by the game.
const fs=require('node:fs'), cp=require('node:child_process');
global.window=global;
require('../js/data.js');require('../js/fleet.js');require('../js/director.js');
const D=IronGame.Data, file='js/arsenal.js';
let code=fs.readFileSync(file,'utf8');
for(const id of IronGame.Director.rounds.map(r=>r.id)) {
  const key=id==='usa_fury'?id:D.BOSSES[id].hull;
  if(key==='usa_x37b'||key==='kor_k3') continue; // Authored masks, including the multi-part tank.
  const a=cp.execFileSync('convert',['art/'+key+'.webp','-alpha','extract','-filter','Box','-resize','32x32!','-depth','8','gray:-']);
  if(a.length!==1024) throw Error(key);
  const rows=Array.from({length:32},(_,r)=>{
    let mask=0;
    for(let i=0;i<32;i++) if(a[32*r+i]>=64) mask|=1<<i;
    return '0x'+(mask>>>0).toString(16);
  });
  const line='    '+key+':['+rows.join(',')+'],';
  const re=new RegExp('^    '+key+':\\[.*$','m');
  code=re.test(code)?code.replace(re,line):code.replace('  const hulls={','  const hulls={\n'+line);
}
fs.writeFileSync(file,code);
