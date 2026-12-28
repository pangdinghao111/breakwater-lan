// Long-running client load fixture. To run explicitly from the project root:
// node tests/net-soak.mjs 1800 log.json
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';

if (process.argv[2] === 'serve') {
  const {startServer} = await import('../server/main.js');
  const server=await startServer(0);
  process.send(server.port);
  process.on('disconnect',async()=>{await server.close();process.exit(0);});
} else if (Number(process.argv[2])>0) {
  const child=fork(fileURLToPath(import.meta.url),['serve'],{windowsHide:true});
  try { await exercise(await new Promise(resolve=>child.once('message',resolve)),Number(process.argv[2])); }
  finally { if(child.connected) child.disconnect(); }
}
async function exercise(port,seconds) {
  const players=[],samples=[],errors=[],matches=[];
  const start=Date.now();
  let sent=0, bytes=0, frames=0, kills=0, shots=0, retryAt=0, pings=[], closed=0;
  let ready=false, ending=false, setup=0;
  const awaitState=async test=>{
    for(let i=0;i<400;i++) { if (test()) return; await wait(10); }
    throw Error('等待状态超时');
  };
  const emit=(actor,data)=>{
    if(actor.ws.readyState !== 1) return;
    actor.ws.send(JSON.stringify(data));
    sent++;
  };
  for(let i=0;i<10;i++){
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws');
    const c={ws,index:i,seq:0,p:{},phase:'',me:null,score:[]};
    players.push(c);
    ws.onopen=()=>emit(c,{t:'j',name:'TEST-'+i,code:players[0].code,mode:'tdm'});
    ws.onclose=()=>closed++;
    ws.onerror=()=>errors.push('socket '+i);
    ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      bytes+=Buffer.byteLength(e.data);
      if(m.t==='w') {c.id=m.id;c.code=m.code;emit(c,{t:'ready',ready:true});}
      if(m.t==='r') c.roster=m.p;
      if(m.t==='error') errors.push(m.message);
      if(m.t==='p') pings.push(performance.now()-m.ts);
      if(m.t==='e' && i===0) {
        if(m.type==='kill') kills++;
        if(m.type==='shot') shots++;
      }
      if(m.t!=='s') return;
      frames++;
      if (m.full) c.p={};
      for(const o of m.p) c.p[o.id]={...c.p[o.id],...o};
      c.me=c.p[c.id];
      c.phase=m.phase||c.phase;
      if(m.score) c.score=m.score;
    };
    await awaitState(()=>c.id);
  }
  const host=players[0], allReady=()=>host.roster.length===10 && host.roster.every(o=>o.ready);
  await awaitState(allReady);
  emit(host,{t:'start'});
  await awaitState(()=>players.every(c=>c.phase==='live'));
  const report=()=>({fixture:'10 Node WebSocket clients, localhost, no renderer',start:new Date(start).toISOString(),
    elapsed:(Date.now()-measured)/1000,seconds,frames,sent,bytes,closed,kills,shots,errors,matches,samples});
  const record=()=>{if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify(report(),null,2));};
  const info=async()=> (await fetch('http://127.0.0.1:'+port+'/info')).json();
  const measured=Date.now(),baseline=await info();
  let last=measured, next=measured, pingAt=0;
  try{
    while(Date.now()-measured<seconds*1000){
      const now=Date.now();
      if(now>=pingAt){
        pingAt=now+1000;
        for(const c of players) emit(c,{t:'p',ts:performance.now()});
      }
      if(host.phase==='over' && !ending && players.every(c=>c.phase==='over')){
        const scores=players.map(c=>c.score.join('-'));
        if(new Set(scores).size!==1) errors.push('score mismatch');
        matches.push(scores[0]);ending=true;setup=1;
        emit(host,{t:'again'});
      }
      if(setup===1 && players.every(c=>c.phase==='lobby')){
        for(const c of players) emit(c,{t:'ready',ready:true});
        setup=2;
      }
      if(setup===2 && allReady()) {emit(host,{t:'start'});setup=0;}
      if(ending && !setup && host.phase==='live') ending=false;
      for (const c of players) {
        const p=c.me;
        if(!p || c.phase!=='live') continue;
        const t=(now-measured)/1000;
        const sign=c.index%2===0 ? 1 : -1;
        const lane=c.index%4<2?4.3:-4.3;
        const k=sign*p.z;
        const axis=k>18 ? 0 : lane;
        const aimZ=sign*(k>18 ? 14 : (k>8?6:-9));
        let yaw=Math.atan2(p.x-axis,p.z-aimZ),pitch=0,forward=1,x=0;
        const candidates=c.roster.filter(o=>o.team!==c.index%2).map(o=>c.p[o.id]).filter(e=>e?.hp>0);
        const dist=e=>Math.hypot(e.x-p.x,e.z-p.z);
        const closest=candidates.sort((a,b)=>dist(a)-dist(b))[0];
        if(closest && (dist(closest)<8 || k<6)){
          yaw=Math.atan2(p.x-closest.x,p.z-closest.z);
          pitch=Math.atan2(closest.y-p.y,dist(closest));
          forward=dist(closest)<5 ? -.4:.47;
          x=Math.sin(t*1.6+c.index);
        }
        if(!p.inv[p.weapon]?.ammo && !p.reload && now>(c.reloadAt||0)){
          emit(c,{t:'reload'});c.reloadAt=now+500;
          if(!p.inv[p.weapon]?.reserve) emit(c,{t:'buy',weapon:'r1'});
        }
        emit(c,{t:'i',seq:++c.seq,x,z:forward,yaw,pitch,at:now,fire:p.hp>0,walk:false,ads:true,jump:t%4.5<.03,crouch:false});
      }
      if(now-last>=15000 || now-measured>seconds*1000-24) {
        const svc=await info(),elapsed=(now-measured)/1000;
        pings.sort((a,b)=>a-b);
        const percentile=f=>Math.round((pings[Math.floor(pings.length*f)]||0)*100)/100;
        if(elapsed>.5) samples.push({elapsed,rssMB:Math.round(svc.rss/104857.6)/10,
          hz:Math.round((svc.ticks-baseline.ticks)*100/elapsed)/100,
          p50ms:percentile(.5),p95ms:percentile(.95),players:svc.rooms[0]?.count,frames,kills,shots,closed});
        last=now;pings=[];
        record();
      }
      next+=1000/60;
      if(next<now-100) next=now;
      await wait(Math.max(0,next-Date.now()));
    }
    record();
    console.log(JSON.stringify({...report(),samples:samples.slice(-1)}));
    assert.equal(closed,0); assert.equal(errors.length,0); assert.ok(shots>0);
    assert.ok(samples.every(s=>s.players===10));
  } finally { for(const c of players)c.ws.close(); }
}
