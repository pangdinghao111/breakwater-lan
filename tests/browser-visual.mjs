// Reproducible real input captures. Nothing is injected into the simulation.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {startServer} from '../server/main.js';
if(process.argv.includes('--run')){
 const out=resolve(process.env.BW_CAPTURES||'visual');mkdirSync(out,{recursive:true});
 const {chromium}=createRequire(import.meta.url)(process.env.BW_PLAYWRIGHT||'playwright-core');
 const server=await startServer(0,undefined,'127.0.0.1');
 const b=await chromium.launch({headless:true,executablePath:process.env.BW_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--no-proxy-server','--disable-renderer-backgrounding','--enable-gpu']});
 const p=await b.newPage({viewport:{width:1920,height:1080}});
 const info={browser:b.version(),errors:[],remote:[],network:[],stats:{}};
 p.on('pageerror',err=>info.errors.push(err.message));
 p.on('response',r=>{if(r.status()>=400)info.errors.push(r.status()+' '+r.url());info.network.push(r.url())});
 const origin='http://127.0.0.1:'+server.port;
 await p.route('**/*',r=>{
   const url=r.request().url();
   if(url.startsWith(origin+'/'))return r.continue();
   info.remote.push(url);return r.abort();
 });
 const click=k=>p.locator('[data-do="'+k+'"]').first().click({timeout:7000});
 const key=k=>p.keyboard.press(k);
 const state=()=>p.evaluate(()=>{const s=window.telemetry(),q=s.me;return {fps:s.fps,peers:s.peers.length,lock:!!document.pointerLockElement,
   weapon:q?.weapon,kills:q?.kills,hits:q?.hits,shots:q?.shots,hp:q?.hp,pitch:q?.pitch,yaw:q?.yaw,ammo:q?.inv[q.weapon]?.ammo,x:q?.x,z:q?.z,ads:q?.ads}});
 const shot=async(name,ms=260)=>{
   await wait(ms);
   await p.screenshot({path:out+'/'+name+'.jpg',quality:94,timeout:15000});
   info.stats[name]=await state();console.log(name,JSON.stringify(info.stats[name]));
 };
 const lock=async()=>{
   if(!(await state()).lock)await p.mouse.click(960,540);
   await p.waitForFunction(()=>!!document.pointerLockElement,null,{timeout:4000});
 };
 const shop=async action=>{await key('KeyB');await click(action);await wait(280);await lock()};
 let mx=960,my=540;
 async function face(yaw,pitch){
   await p.mouse.move(mx,my);await wait(160);
   for(let i=0;i<6;i++){
     const s=await state();
     const dx=Math.round((s.yaw-yaw)/.002),dy=Math.round((s.pitch-pitch)/.002);
     if(!dx&&!dy)break;
     await p.mouse.move(mx+=dx,my+=dy);await wait(115);
   }
 }
 try{
   await p.goto(origin+'/');
   await p.locator('#loading').waitFor({state:'hidden'});
   await shot('menu',420);
   await p.fill('#nick','海风');await click('settings');await shot('settings');await click('back');
   await click('create');await shot('create');await click('make');await p.waitForSelector('[data-do="ready"]');await shot('lobby');
   await click('leave');await click('train');await p.waitForSelector('#hud');await lock();
   await shot('spawn',930);
   await shop('bots');
   assert.equal((await state()).peers,3);
   await wait(2950);
   await shot('rifle');
   await p.keyboard.down('Tab');await shot('score');await p.keyboard.up('Tab');
   await p.keyboard.press('KeyB');await shot('shop');await click('infinite');await wait(300);await lock();
   await key('KeyF');await shot('inspect',730);await wait(1300);
   await face(.207,0);await p.mouse.down({button:'right'});await shot('ads',530);
   await p.mouse.down();await wait(48);await p.mouse.up();await p.mouse.up({button:'right'});
   await shot('hit',100);await wait(880);
   await face(0,0);await p.mouse.down();
   for(let i=1;i<=5;i++)await shot('fire'+i,24);
   await p.mouse.up();await wait(240);await key('KeyR');
   await shot('reload1',398);await shot('reload2',215);await shot('reload3',515);await wait(1000);
   assert.equal((await state()).ammo,30);
   await key('Digit4');await wait(300);await key('Digit4');await shot('throw',540);
   assert.equal((await state()).weapon,'smoke');
   await face(0,-.53);await p.mouse.down();await wait(60);await p.mouse.up();await face(0,-.04);
   await shot('flight',160);await shot('smoke',2360);
   await key('Digit2');await shot('pistol',390);
   await key('Digit3');await shot('knife',390);
   await shop('get-sniper');await shot('sniper',500);await p.mouse.down({button:'right'});await shot('scope',500);await p.mouse.up({button:'right'});
   for(const gun of ['r2','smg','shotgun','p2','r1']){await shop('get-'+gun);await shot(gun,450)}
   await p.keyboard.down('Control');await wait(340);await shot('crouch');await p.keyboard.up('Control');
   assert.deepEqual(info.errors,[]);assert.deepEqual(info.remote,[]);
 }finally{
   writeFileSync(out+'/report.json',JSON.stringify(info,null,2));await b.close();await server.close();
 }
}
