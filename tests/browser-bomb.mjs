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
  const output=resolve(flag('--out','bomb-run'));
  mkdirSync(output,{recursive:true});
  const chromium=createRequire(import.meta.url)(flag('--playwright','playwright-core')).chromium;
  const browser=await chromium.launch({headless:true,
    executablePath:flag('--chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'),
    args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--no-proxy-server','--enable-gpu']});
  const cfg=JSON.parse(readFileSync(new URL('../config.json',import.meta.url),'utf8'));
  Object.assign(cfg.bomb,{goal:1,buySeconds:9});
  const server=await startServer(0,cfg);
  const home='http://127.0.0.1:'+server.port;
  const peer=server.ips[0]||home;
  const report={kind:'Headless Chrome, two separate contexts, localhost and local Ethernet',browser:browser.version(),
    started:new Date().toISOString(),home,peer,view:[1280,720],quality:1,scale:1,goal:1,logs:[],errors:[]};
  const save=()=>writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2));
  const log=(message,detail)=>{report.logs.push({message,detail,stamp:new Date().toISOString()});console.log(message,JSON.stringify(detail));save();};
  const clients=[];
  async function connect(origin,tag,nick,invite=''){
    const opts={quality:1,shadow:1,textures:1,scale:report.scale,aa:true,showfps:true,volume:0};
    const ctx=await browser.newContext({viewport:{width:1280,height:720},storageState:{cookies:[],origins:[
      {origin,localStorage:[{name:'bwPrefs',value:JSON.stringify(opts)}]}]}});
    const page=await ctx.newPage();
    const c={tag,page,ctx,nick,origin};
    clients.push(c);
    page.on('pageerror',e=>{report.errors.push(tag+': '+e.message);console.log(e.stack);});
    page.on('console',e=>{
      if(e.type()==='error'){const m=e.text();report.errors.push(tag+': '+m);console.log(m);}
    });
    await page.goto(origin+invite,{waitUntil:'domcontentloaded',timeout:65000});
    await page.locator('#loading').waitFor({state:'hidden',timeout:60000});
    await page.locator(invite?'#joinnick':'#nick').fill(nick);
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
        deaths:p.deaths,head:p.headshots,shots:p.shots,hits:p.hits,bomb:!!p.inv.bomb,armor:p.armor,kit:p.kit,cash:p.cash,ammo:p.inv[p.weapon]?.ammo,reload:p.reload,dead:p.hp===0}:{}),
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
    else await c.page.mouse.click(640,360);
    await until(c,s=>s.lock,'pointer lock',3000);
  };

  async function moveTo(c,axis,target){
    const side=c.tag==='alpha'?1:-1;
    const read=async()=>target-(await stats(c))[axis];
    for(let i=0;i<4;i++){
      const delta=await read();
      if(Math.abs(delta)<.16)break;
      const positive=Math.sign(delta)*side>0;
      const k=axis==='x'?(positive?'d':'a'):(positive?'s':'w');
      const slow=i>0||Math.abs(delta)<1.6;
      if(slow)await c.page.keyboard.down('Shift');
      await c.page.keyboard.down(k);
      try {
        await until(c,s=>Math.sign(delta)*(target-s[axis])<(slow?.153:.475),'reach '+axis+target,6400);
      } finally {
        await c.page.keyboard.up(k);
        if(slow)await c.page.keyboard.up('Shift');
      }
      await sleep(240);
    }
    const p=await stats(c);log(c.tag+' arrived '+axis+target,[p.x,p.z,p.fps]);
  }
  async function march(c,side){
    await moveTo(c,'z',side*23.48);
    await moveTo(c,'x',-10);
    await moveTo(c,'z',side*20.6);
    await moveTo(c,'x',side===1?-13.91:-13.65);
    if(side<0) {
      await moveTo(c,'z',-12);
      await moveTo(c,'x',-19.72);
    }
    await moveTo(c,'z',side===1?-2.17:-3.38);
    await moveTo(c,'x',-17.15);
  }
  async function equip(c,item){
    await key(c,'b');
    await c.page.locator('button[data-do="get-'+item+'"]').waitFor();
    await snap(c,'04-shop');
    await button(c,'get-'+item);
    await lock(c);
  }
  try{
    const a=await connect(home,'alpha','南岸');
    await button(a,'create');
    await a.page.locator('#roomname').fill('灯塔港 · 交接班');
    await button(a,'make');
    await until(a,s=>s.phase==='lobby','lobby');
    const {rooms}=await (await fetch(home+'/info')).json();
    const code=rooms[0].code;
    assert.equal(rooms[0].mode,'tdm');
    const b=await connect(peer,'bravo','北岸','/?room='+code);
    assert.equal(await b.page.locator('#code').inputValue(),code);
    await snap(b,'01-invite');
    await button(b,'connect');
    await until(b,s=>s.phase==='lobby','invite accepted');
    await button(b,'ready');
    await a.page.locator('.roomactions').getByText('1 / 2',{exact:false}).waitFor();
    await button(a,'mode-bomb');
    await a.page.locator('.roomactions').getByText('0 / 2',{exact:false}).waitFor();
    await b.page.locator('.settingsrow').getByText('竞技爆破',{exact:false}).waitFor();
    log('LAN invite accepted, changed mode, ready reset',{room:code});
    await Promise.all([button(a,'ready'),button(b,'ready')]);
    await a.page.locator('.roomactions').getByText('2 / 2',{exact:false}).waitFor();
    await snap(a,'02-lobby');
    await button(a,'start');
    await Promise.all([a,b].map(c=>until(c,s=>s.phase==='buy' && s.hp===100,'spawn')));
    await Promise.all([lock(a),lock(b)]);
    await snap(a,'03-spawn');
    await Promise.all([equip(a,'armor'),equip(b,'kit')]);
    await until(a,s=>s.armor===100 && s.cash===350,'armor');
    await until(b,s=>s.kit && s.cash===600,'kit');
    log('shopping',await Promise.all([stats(a),stats(b)]));
    await until(a,s=>s.phase==='live','live');
    await key(a,'5');
    await until(a,s=>s.weapon==='bomb','device drawn');
    await sleep(480);
    await snap(a,'05-device');
    await key(a,'g');
    await until(a,s=>!s.bomb,'device dropped');
    await sleep(250);await snap(a,'06-dropped');
    await a.page.keyboard.down('e');
    await until(a,s=>s.bomb,'device recovered');
    await a.page.keyboard.up('e');
    await key(a,'2');
    await sleep(450);
    await Promise.all([march(a,1),march(b,-1)]);
    log('A site both arrived',await Promise.all([stats(a),stats(b)]));
    await Promise.all([snap(a,'07-site'),snap(b,'07-site')]);
    await key(a,'5');
    await sleep(550);
    await a.page.keyboard.down('e');
    await a.page.locator('#action progress').waitFor({timeout:4000});
    await sleep(1100);
    await snap(a,'08-plant');
    await until(a,s=>s.phase==='planted','planted');
    await a.page.keyboard.up('e');
    await sleep(400);
    await snap(b,'09-active');
    await b.page.keyboard.down('e');
    await b.page.locator('#action progress').waitFor({timeout:4000});
    await sleep(1050);
    await snap(b,'10-disarm');
    await until(b,s=>s.phase==='over','defuse');
    await b.page.keyboard.up('e');
    const result=await Promise.all([a,b].map(c=>until(c,s=>s.phase==='over','scores')));
    for(const s of result)assert.deepEqual(s.score,[0,1]);
    log('device defused and score verified',result);
    await Promise.all([snap(a,'11-final'),snap(b,'11-final')]);
    await button(a,'again');
    await Promise.all([a,b].map(c=>until(c,s=>s.phase==='lobby','lobby again')));
    await button(a,'mode-tdm');
    await b.page.locator('.settingsrow').getByText('团队死斗',{exact:false}).waitFor();
    await snap(b,'12-return');
    log('recovered lobby, mode TDM',code);
    assert.equal(report.errors.length,0);
    report.ok=true;
  }catch(e){
    report.failure=e.message;
    for(const c of clients)try{await snap(c,'failure');log(c.tag+' error state',await stats(c));}catch{}
    throw e;
  }finally{
    report.finished=new Date().toISOString();save();
    await browser.close();await server.close();
  }
}
