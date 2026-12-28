import {createRequire} from 'node:module';
import {writeFileSync,readFileSync} from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {startServer} from '../server/main.js';
import {cpus,totalmem} from 'node:os';
import assert from 'node:assert/strict';

// One real, rendered browser plus nine independent WebSocket traffic sources.
// Input and fire commands use the regular protocol. No direct position writes.
if(process.argv.includes('--run')){
 const {chromium}=createRequire(import.meta.url)(process.env.BW_PLAYWRIGHT||'playwright-core');
 const cfg=JSON.parse(readFileSync(new URL('../config.json',import.meta.url)));
 const service=await startServer(0,cfg,'127.0.0.1');
 const origin='http://127.0.0.1:'+service.port;
 const b=await chromium.launch({headless:true,executablePath:process.env.BW_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 args:['--no-proxy-server','--enable-gpu','--disable-renderer-backgrounding','--disable-background-timer-throttling']});
 const report={browser:b.version(),cpu:cpus()[0].model,ramGiB:+(totalmem()/2**30).toFixed(1),start:new Date().toISOString(),results:[],errors:[]};
 const save=()=>writeFileSync(process.env.BW_RESULTS||'performance.json',JSON.stringify(report,null,2));
 try{
 for(const tier of (process.env.BW_TIERS||'0,1,2,3').split(',')){
  const q=+tier,options={quality:q,scale:Number(process.env.BW_SCALE||1),aa:q>0,shadow:q,textures:q,volume:0,showfps:true};
  const ctx=await b.newContext({viewport:{width:1920,height:1080},storageState:{cookies:[],origins:[{origin,localStorage:[{name:'bwPrefs',value:JSON.stringify(options)}]}]}});
  const p=await ctx.newPage();p.on('pageerror',e=>report.errors.push(e.message));
  const sockets=[];let timer;
  const click=k=>p.locator('[data-do="'+k+'"]').first().click({timeout:9000});
  try{
   const t0=Date.now();
   await p.goto(origin);await p.locator('#loading').waitFor({state:'hidden'});
   const readyMs=Date.now()-t0;
   await p.fill('#nick','测量端');await click('create');await click('make');await p.locator('[data-do="ready"]').waitFor();
   const code=(await (await fetch(origin+'/info')).json()).rooms.find(r=>r.phase==='lobby'&&r.count===1).code;
   for(let i=1;i<10;i++)await new Promise((ok,reject)=>{
     const sock=new WebSocket(origin.replace('http:','ws:')+'/ws');
     sockets.push(sock);
     sock.onopen=()=>sock.send(JSON.stringify({t:'j',name:'取样连接'+i,code}));
     sock.onmessage=e=>{
       const m=JSON.parse(e.data);
       if(m.t==='w'){sock.send(JSON.stringify({t:'ready',ready:true}));ok()}
       if(m.t==='error'||m.t==='full')reject(new Error('join failed'));
     };
     sock.onerror=reject;
   });
   await wait(300);await click('ready');await wait(200);await click('start');await p.waitForSelector('#hud');
   await p.mouse.click(960,540);await p.waitForFunction(()=>!!document.pointerLockElement);
   const start=performance.now();let seq=0;
   timer=setInterval(()=>{
     const elapsed=(performance.now()-start)/1000;
     seq++;
     sockets.forEach((ws,i)=>{
       if(ws.readyState!==1)return;
       const side=i%2===0?Math.PI:0;
       ws.send(JSON.stringify({t:'i',seq,x:.52*Math.sin(elapsed*3+i),z:.93,yaw:side+.15*Math.sin(elapsed+i),pitch:0,
         crouch:Math.sin(elapsed*1.6+i)>.94,fire:Math.sin(elapsed*4+i)>.53,at:Date.now()}));
       if(seq%534===0)ws.send('{"t":"reload"}');
     });
   },1000/60);
   await wait(3800);
   await p.mouse.down();
   const duration=Number(process.env.BW_SAMPLE||18000);
   const measurement=p.evaluate(duration=>new Promise(resolve=>{
     const cv=document.getElementById('world'),gl=cv.getContext('webgl2');
     const gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
     const samples=[],counts=[],tri=[],ping=[],draws=[];let first=0,last=0;
     function frame(now){
       if(!first)first=now;
       if(last)samples.push(now-last);
       if(samples.length%15===0){
         const s=window.telemetry();counts.push(s.peers.length);ping.push(s.ping);tri.push(s.triangles);draws.push(s.draws);
       }
       last=now;
       if(now-first<duration){requestAnimationFrame(frame);return}
       function pct(a,p){const list=a.slice().sort((x,y)=>x-y);return +list[Math.min(list.length-1,Math.floor(list.length*p))].toFixed(2)}
       resolve({gpu,width:cv.width,height:cv.height,ms:Math.round(now-first),frames:samples.length,fps:+(samples.length*1000/(now-first)).toFixed(2),
        frameP50:pct(samples,.5),frameP95:pct(samples,.95),frameP99:pct(samples,.99),minPlayers:Math.min(...counts),
        medianCalls:pct(draws,.5),medianTriangles:pct(tri,.5),pingP95:pct(ping,.95),memory:telemetry().memory});
     }
     requestAnimationFrame(frame);
   }),duration);
   const move=async (k,t)=>{await p.keyboard.down(k);await wait(t);await p.keyboard.up(k)};
   await move('w',2610);await move('a',725);await p.mouse.up();
   await p.keyboard.press('r');await wait(2370);await p.mouse.down();
   await move('w',1300);await move('d',900);await p.mouse.up();
   await move('s',1350);await move('a',720);
   const result=await measurement;
   const row={options,readyMs,...result};report.results.push(row);save();
   console.log(JSON.stringify(row));assert.equal(row.minPlayers,10);
  }finally{
   clearInterval(timer);for(const ws of sockets){ws.send('{"t":"leave"}');ws.close()}
   await ctx.close();await wait(250);
  }
 }
 }finally{save();await b.close();await service.close()}
}
