// Optional two-browser input test. Install Playwright separately; the shipped
// game doesn't need it. Pass --run to execute, --out for the evidence folder,
// --chrome for the Chrome binary and --playwright for a playwright-core path.
// It interacts exclusively via browser controls. Game diagnostics are read only.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createRequire} from 'node:module';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {startServer} from '../server/main.js';

const flag=(name,otherwise)=>process.argv.includes(name) ? process.argv[process.argv.indexOf(name)+1] : otherwise;
if(process.argv.includes('--run'))await run();

async function run() {
  const output=resolve(flag('--out','dual-run'));
  mkdirSync(output,{recursive:true});
  const chromium=createRequire(import.meta.url)(flag('--playwright','playwright-core')).chromium;
  const browser=await chromium.launch({headless:true,
    executablePath:flag('--chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'),
    args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--no-proxy-server','--enable-gpu']});
  const cfg=JSON.parse(readFileSync(new URL('../config.json',import.meta.url),'utf8'));
  cfg.tdm.goal=2;
  const server=await startServer(0,cfg);
  const home='http://127.0.0.1:'+server.port;
  const peer=server.ips[0]||home;
  const report={kind:'Headless Chrome, two separate contexts, localhost and local Ethernet',browser:browser.version(),
    started:new Date().toISOString(),home,peer,view:[960,540],quality:0,scale:.8,goal:2,logs:[],errors:[]};
  const save=()=>writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2));
  const log=(message,detail)=>{report.logs.push({message,detail,stamp:new Date().toISOString()});console.log(message,JSON.stringify(detail));save();};
  const clients=[];
  async function connect(origin,tag,nick){
    const opts={quality:0,shadow:0,textures:0,scale:report.scale,aa:false,showfps:true,volume:0};
    const ctx=await browser.newContext({viewport:{width:960,height:540},storageState:{cookies:[],origins:[
      {origin,localStorage:[{name:'bwPrefs',value:JSON.stringify(opts)}]}]}});
    const page=await ctx.newPage();
    const c={tag,page,ctx,nick,origin};
    clients.push(c);
    page.on('pageerror',e=>{report.errors.push(tag+': '+e.message);console.log(e.stack);});
    page.on('console',e=>{
      if(e.type()==='error'){const m=e.text();report.errors.push(tag+': '+m);console.log(m);}
    });
    await page.goto(origin,{waitUntil:'domcontentloaded',timeout:65000});
    await page.locator('#loading').waitFor({state:'hidden',timeout:60000});
    await page.locator('#nick').fill(nick);
    log(tag+' ready',await page.evaluate(()=>{
      const gl=document.getElementById('world').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return {renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),draws:window.telemetry().draws};
    }));
    return c;
  }
  const stats=c=>c.page.evaluate(()=>{
    const info=window.telemetry();
    const p=info.me;
    return {fps:info.fps,phase:info.phase,score:info.score,id:info.meta?.id,team:info.meta?.team,
      lock:!!document.pointerLockElement,paused:!document.getElementById('panel').hidden,
      ...(p?{x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,hp:p.hp,weapon:p.weapon,kills:p.kills,
        deaths:p.deaths,head:p.headshots,shots:p.shots,hits:p.hits,ammo:p.inv[p.weapon]?.ammo,reload:p.reload,dead:p.hp===0}:{}),
      other:info.peers?.filter(o=>o.id!==info.meta?.id).map(q=>({id:q.id,x:q.x,y:q.y,z:q.z,yaw:q.yaw,pitch:q.pitch,hp:q.hp,weapon:q.weapon}))};
  });
  const until=async(c,test,label,ms=12000)=>{
    const end=Date.now()+ms;
    let s;
    do{
      s=await stats(c);
      if(test(s))return s;
      await sleep(28);
    }while(Date.now()<end);
    throw Error(c.tag+' '+label+': '+JSON.stringify(s));
  };
  const snap=(c,name)=>c.page.screenshot({path:join(output,name+'-'+c.tag+'.png'),timeout:15000});
  const button=(c,action)=>c.page.locator('button[data-do="'+action+'"]').click({timeout:15000});
  const key=(c,k)=>c.page.keyboard.press(k);
  const lock=async c=>{
    const current=await stats(c);
    if(current.lock)return;
    if(current.paused)await button(c,'resume');
    else await c.page.mouse.click(480,270);
    await until(c,s=>s.lock,'pointer lock',3000);
  };
  const purchase=async c=>{
    await key(c,'b');
    await button(c,'get-sniper');
    await until(c,s=>s.weapon==='sniper','sniper selected');
    await lock(c);
  };
  const shot=async c=>{
    await lock(c);
    await c.page.mouse.down({button:'right'});
    await sleep(560);
    await c.page.mouse.down({button:'left'});
    await sleep(90);
    await c.page.mouse.up({button:'left'});
    await c.page.mouse.up({button:'right'});
  };
  async function walk(c,k,axis,target) {
    const o=await stats(c),sign=Math.sign(target-o[axis]);
    await c.page.keyboard.down(k);
    try{
      await until(c,s=>sign*(target-s[axis])<.48,'walk '+k+' to '+target,11500);
    } finally {await c.page.keyboard.up(k);}
    await sleep(430);
  }
  async function corner(c) {
    await lock(c);
    const s=await stats(c);
    const side=s.team===0?1:-1;
    await walk(c,'w','z',side*8.97);
    await walk(c,side===1?'a':'d','x',-4.13);
    log(c.tag+' crossed gate',await stats(c));
  }
  async function aim(c){
    await lock(c);
    let x=484,y=271;
    await c.page.mouse.move(x,y);
    await sleep(350);
    for(let i=0;i<7;i++){
      const s=await stats(c);
      const target=s.other[0];
      const angle=Math.atan2(s.x-target.x,s.z-target.z);
      const dx=Math.round(Math.atan2(Math.sin(s.yaw-angle),Math.cos(s.yaw-angle))/.002);
      const dy=Math.round(s.pitch/.002);
      if(!dx && !dy)return;
      x+=dx; y+=dy;
      await c.page.mouse.move(x,y);
      await sleep(180);
      log(c.tag+' aim input',{dx,dy,x,y,yaw:(await stats(c)).yaw});
    }
    throw Error('Pointer lock did not converge');
  }
  async function kill(shooter,target,n){
    await aim(shooter);
    await sleep(390);
    log(shooter.tag+' in sight',await stats(shooter));
    await snap(shooter,n+'-sight');
    await shot(shooter);
    await until(shooter,s=>s.kills===(n==='03'?2:1),'kill confirmation',3800);
    await until(target,s=>s.dead,'death');
    await snap(target,n+'-defeat');
    log(n+' score',await Promise.all([stats(shooter),stats(target)]));
  }

  try {
    const [a,b]=await Promise.all([connect(home,'alpha','南岸'),connect(peer,'bravo','北岸')]);
    await snap(a,'00-menu');
    await button(a,'create');
    await button(a,'make');
    await until(a,s=>s.phase==='lobby','lobby');
    const {rooms}=await (await fetch(home+'/info')).json();
    await button(b,'rooms');
    await button(b,'join-'+rooms[0].code);
    await until(b,s=>s.phase==='lobby','join');
    await Promise.all([button(a,'ready'),button(b,'ready')]);
    await a.page.locator('.roomactions').getByText('2 / 2',{exact:false}).waitFor();
    await snap(a,'00-lobby');
    await button(a,'start');
    await Promise.all([a,b].map(c=>until(c,s=>s.phase==='live' && s.hp===100,'spawn')));
    await Promise.all([lock(a),lock(b)]);
    log('spawn',await Promise.all([stats(a),stats(b)]));
    await snap(a,'00-spawn');
    await shot(a);
    await until(a,s=>s.ammo<30,'wall shot');
    const wall=await stats(b);assert.equal(wall.hp,100);
    await key(a,'r');
    await until(a,s=>s.reload>0,'reload started');
    await sleep(660);
    await snap(a,'00-reload');
    await until(a,s=>s.ammo===30 && !s.reload,'reload done');
    log('tower blocked shot, reloaded',await stats(a));
    await Promise.all([purchase(a),purchase(b)]);
    await Promise.all([corner(a),corner(b)]);
    await aim(b);
    await snap(b,'01-facing');
    await kill(a,b,'01');
    const original=await stats(b);
    await b.page.reload({waitUntil:'domcontentloaded',timeout:40000});
    await b.page.locator('#loading').waitFor({state:'hidden',timeout:45000});
    await until(b,s=>s.hp>0 && s.phase==='live','respawn');
    const back=await stats(b);
    assert.equal(back.id,original.id);assert.equal(back.deaths,1);
    log('reload preserved player',back);
    await corner(b);
    await kill(b,a,'02');
    await until(a,s=>s.hp>0,'respawn');
    await corner(a);
    await a.page.keyboard.down('Tab');
    await sleep(330);
    await snap(a,'03-board');
    await a.page.keyboard.up('Tab');
    await kill(a,b,'03');
    const final=await Promise.all([a,b].map(c=>until(c,s=>s.phase==='over','result')));
    for(const s of final)assert.deepEqual(s.score,[2,1]);
    await Promise.all([snap(a,'04-result'),snap(b,'04-result')]);
    await button(a,'again');
    await Promise.all([a,b].map(c=>until(c,s=>s.phase==='lobby','return to lobby')));
    await Promise.all([button(a,'ready'),button(b,'ready')]);
    await a.page.locator('.roomactions').getByText('2 / 2',{exact:false}).waitFor();
    await button(a,'start');
    const fresh=await Promise.all([a,b].map(c=>until(c,s=>s.phase==='live' && s.hp===100,'restart')));
    for(const s of fresh){assert.deepEqual(s.score,[0,0]);assert.equal(s.kills,0);}
    log('rematch verified',fresh);
    report.ok=true;
    assert.equal(report.errors.length,0);
  }catch(e){
    report.failure=e.message;
    for(const c of clients)try{await snap(c,'failure');log(c.tag+' error state',await stats(c));}catch{}
    throw e;
  }finally{
    report.finished=new Date().toISOString();save();
    await browser.close();await server.close();
  }
}
