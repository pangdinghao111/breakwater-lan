import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { startServer } from '../server/main.js';
import { addresses } from '../server/http.js';

const config=()=>JSON.parse(readFileSync(new URL('../config.json',import.meta.url),'utf8'));
async function eventually(check,label,timeout=3000){
  const until=Date.now()+timeout;
  while(!check()) {
    if(Date.now()>until) throw Error('Timed out: '+label);
    await wait(12);
  }
}

class Client {
  constructor(endpoint,params) {
    this.ws=new WebSocket(endpoint.replace(/^http/,'ws')+'/ws');
    this.p={};this.seq=0;this.log=[];this.frames=0;this.deltas=0;
    this.ws.onopen=()=>this.send({t:'j',...params});
    this.ws.onmessage=e=>{
      const m=JSON.parse(e.data);
      if(m.t==='s') {
        if(m.full)this.p={};else this.deltas++;
        this.frames++;
        for (const o of m.p) this.p[o.id]={...this.p[o.id],...o};
        for(const [k,v] of Object.entries(m)) if(!['t','p'].includes(k)) this[k]=v;
        return;
      }
      if(m.t==='r') this.roster=m;
      if(m.t==='w') {this.id=m.id;this.token=m.token;this.code=m.code;}
      this.log.push(m);
    };
  }
  get me(){return this.p[this.id];}
  send(m){this.ws.send(JSON.stringify(m));}
  input(o={}){this.send({t:'i',seq:++this.seq,x:0,z:0,yaw:this.me.yaw,pitch:0,at:Date.now(),...o});}
  async click(o={}){this.input({...o,fire:true});this.input({...o,fire:false});await wait(82);}
  async close(){this.ws.close();await eventually(()=>this.ws.readyState===3,'close');}
}
async function pair(server,mode='tdm'){
  const host=new Client('http://127.0.0.1:'+server.port,{name:'Host',mode});
  await eventually(()=>host.me,'host joins');
  const endpoint=server.ips[0]||'http://127.0.0.1:'+server.port;
  const second=new Client(endpoint,{code:host.code,name:'Peer'});
  await eventually(()=>second.me && host.roster.p.length===2,'both sockets joined');
  assert.equal(second.code,host.code);
  assert.notEqual(second.id,host.id);
  assert.equal(host.roster.host,host.id);
  return [host,second,endpoint];
}
async function start(a,b,phase='live'){
  a.send({t:'ready',ready:true});b.send({t:'ready',ready:true});
  await eventually(()=>a.roster.p.every(p=>p.ready),'readiness');
  a.send({t:'start'});
  await eventually(()=>a.phase===phase && b.phase===phase,'match start');
}
async function walk(c,axis,target,input){
  const sign=Math.sign(target-c.me[axis]),until=Date.now()+6900;
  while ((target-c.me[axis])*sign>.30) {
    assert.ok(Date.now()<until,'walk timeout '+JSON.stringify(c.me));
    c.input(input);await wait(34);
  }
  c.input();
  await wait(200);
}
function aim(a,b){
  return {yaw:Math.atan2(a.me.x-b.me.x,a.me.z-b.me.z),pitch:0,ads:true};
}

test('Legacy IPv4 selection filters loopback, /32 tunnels, APIPA and WSL',()=>{
  const a=address=>({family:'IPv4',address,internal:false});
  assert.deepEqual(addresses(1234,{
    Loopback:[{...a('127.0.0.1'),internal:true}],
    Ethernet:[a('192.168.8.3'),a('169.254.1.2')],
    Tunnel:[{...a('1.1.1.1'),netmask:'255.255.255.255'}],
    'vEthernet (WSL)':[a('172.23.2.1')]
  }),['http://192.168.8.3:1234']);
});

test('Two independent TCP clients run through the map, trade kills, reconnect and restart', {timeout:30000}, async t=>{
  const cfg=config();
  Object.assign(cfg.tdm,{goal:1,shield:0,respawn:.6});
  // Use two points for each side before forcing the final winning shot.
  cfg.tdm.goal=2;
  const s=await startServer(0,cfg);
  t.after(()=>s.close());
  const [a,b,endpoint]=await pair(s);
  t.diagnostic('single host loopback and '+endpoint);
  const info=await (await fetch(endpoint+'/info')).json();
  assert.equal(info.rooms[0].count,2);
  assert.equal((await fetch(endpoint+'/server/game.js')).status,404);
  assert.equal((await fetch(endpoint+'/config.json')).status,404);
  assert.equal((await fetch(endpoint+'/shared/physics.js')).status,200);
  b.send({t:'p',ts:132});
  await eventually(()=>b.log.some(m=>m.t==='p' && m.ts===132 && m.now),'time reply');
  b.send({t:'start'});a.send({t:'start'});await wait(80);
  assert.equal(a.phase,'lobby','unready and non-host starts rejected');
  await start(a,b);
  assert.equal(a.me.hp,100);
  await a.click();
  assert.equal(a.me.inv.r1.ammo,29);
  assert.equal(b.me.hp,100,'central tower blocks spawn shots');
  assert.ok(b.log.some(m=>m.type==='shot' && m.hits[0].mat==='stone'));
  const seq=a.seq;
  a.send({t:'i',seq,fire:true,yaw:1,pitch:0,x:999,z:999});
  await wait(180);
  assert.equal(a.me.inv.r1.ammo,29,'replayed sequence ignored');
  a.send({t:'reload'});
  await eventually(()=>b.p[a.id].reload>Date.now(),'remote reload');
  await Promise.all([walk(a,'z',8.8,{z:1}),walk(b,'z',-8.8,{z:1})]);
  assert.equal(a.me.inv.r1.ammo,30);
  assert.equal(a.me.inv.r1.reserve,89);
  await Promise.all([walk(a,'x',-4.2,{x:-1}),walk(b,'x',-4.2,{x:1})]);
  assert.ok(a.me.z<10 && b.me.z>-10);
  assert.ok(Math.abs(a.me.x-b.p[a.id].x)<.05);
  assert.ok(Math.abs(b.me.z-a.p[b.id].z)<.05);
  for (const c of [a,b]) c.send({t:'buy',weapon:'sniper'});
  await wait(760);
  b.input({...aim(b,a),crouch:true});
  await eventually(()=>a.p[b.id].crouch,'remote crouch');
  b.input(aim(b,a));
  await wait(210);
  assert.ok(Math.abs(aim(b,a).yaw-a.p[b.id].yaw)<.003);
  await a.click(aim(a,b));
  await eventually(()=>!b.me.hp && a.score[0]===1,'headshot damage');
  assert.equal(a.me.headshots,1);
  assert.equal(b.me.deaths,1);
  await b.click(aim(b,a));
  assert.ok(!a.log.some(m=>m.type==='shot' && m.id===b.id),'dead player cannot fire');
  await eventually(()=>b.me.hp===100,'respawn');
  assert.equal(b.me.weapon,'sniper');
  const previousId=b.id;
  await b.close();
  await eventually(()=>a.roster.p.some(p=>p.id===previousId && !p.online) && !a.p[previousId],'disconnect removes avatar');
  const back=new Client(endpoint,{code:b.code,token:b.token});
  await eventually(()=>back.me,'token reconnect');
  assert.equal(back.id,previousId);
  assert.equal(back.me.deaths,1);
  assert.notEqual(back.token,b.token);
  const stale=new Client(endpoint,{code:b.code,token:b.token});
  await eventually(()=>stale.log.some(m=>m.t==='error'),'old token rejected');
  await stale.close();
  await walk(back,'z',-8.8,{z:1,yaw:Math.PI});
  await walk(back,'x',-4.2,{x:1,yaw:Math.PI});
  await back.click(aim(back,a));
  await eventually(()=>a.me.hp===0 && back.me.kills===1,'return fire');
  assert.deepEqual(a.score,[1,1]);
  await eventually(()=>a.me.hp===100,'second respawn');
  await walk(a,'z',8.8,{z:1});
  await walk(a,'x',-4.2,{x:-1});
  await a.click(aim(a,back));
  await eventually(()=>a.phase==='over' && back.phase==='over','scoreboard');
  assert.deepEqual(a.score,[2,1]);
  assert.deepEqual(a.score,back.score);
  assert.equal(a.winner,0);
  assert.ok(a.deltas>100 && back.deltas>100);
  a.send({t:'again'});
  await eventually(()=>a.phase==='lobby' && back.phase==='lobby','return to lobby');
  await start(a,back);
  assert.deepEqual(back.score,[0,0]);
  assert.equal(back.me.hp,100);
  assert.equal(a.me.kills,0);
  assert.deepEqual(a.drops,[]);
  a.send({t:'leave'});
  await eventually(()=>back.roster.host===back.id && back.roster.p.length===1,'host transfer');
  back.send({t:'leave'});
  await eventually(()=>!s.rooms.size,'empty room cleanup');
  await Promise.all([a.close(),back.close()]);
});

async function useUntil(c,condition,timeout=3200){
  const t=Date.now();
  while(!condition() && Date.now()-t<timeout){c.input({use:true});await wait(35);}
  c.input();
  assert.ok(condition(),'interaction '+JSON.stringify([c.me,c.bomb,c.phase]));
}

test('Bomb route A: equipment, dropped device, interrupted plant, kit defuse and side swap', {timeout:35000}, async t=>{
  const cfg=config();
  Object.assign(cfg.bomb,{goal:2,buySeconds:.85,endSeconds:.48,plant:.65,defuse:1,fuse:4});
  const s=await startServer(0,cfg);
  t.after(()=>s.close());
  const [a,b]=await pair(s,'bomb');
  await start(a,b,'buy');
  a.send({t:'buy',weapon:'sniper'});
  a.send({t:'buy',weapon:'armor'});
  b.send({t:'buy',weapon:'kit'});
  a.input({z:1,fire:true});
  await wait(240);
  assert.equal(a.me.z,26);
  assert.equal(a.me.shots,0);
  assert.equal(a.me.cash,350);
  assert.equal(a.me.armor,100);
  assert.equal(b.me.cash,600);
  assert.equal(b.me.kit,true);
  assert.equal(a.bomb.carrier,a.id);
  await eventually(()=>a.phase==='live','start live round');
  a.send({t:'switch',weapon:'bomb'});
  a.send({t:'drop'});
  await eventually(()=>a.bomb.carrier===0,'device dropped');
  await useUntil(a,()=>a.bomb.carrier===a.id);
  a.send({t:'switch',weapon:'p1'});
  a.send({t:'buy',weapon:'helmet'});
  await wait(150);
  assert.equal(a.me.helmet,false);
  const march=async(c,sign)=>{
    await walk(c,'z',23.56*sign,{z:1});
    await walk(c,'x',-10,{x:-sign});
    await walk(c,'z',20.5*sign,{z:1});
    await walk(c,'x',sign===1?-13.94:-13.68,{x:-sign});
    if(sign===-1){
      await walk(c,'z',-12,{z:1});
      await walk(c,'x',-19.76,{x:1});
    }
    await walk(c,'z',-2.45,{z:1});
    await walk(c,'x',sign===1?-17:-18.15,{x:-1});
  };
  await Promise.all([march(a,1),march(b,-1)]);
  await useUntil(a,()=>a.bomb.progress>.15);
  await eventually(()=>a.bomb.progress===0,'plant cancelled');
  await useUntil(a,()=>a.phase==='planted');
  assert.equal(a.bomb.site,'A');
  assert.equal(a.bomb.planted,true);
  assert.ok(!a.me.inv.bomb);
  await useUntil(b,()=>b.phase==='end');
  await eventually(()=>a.phase==='end','round ended');
  assert.equal(a.winner,1);
  assert.deepEqual(a.score,[0,1]);
  assert.deepEqual(b.score,a.score);
  assert.equal(a.me.cash,2050);
  assert.equal(b.me.cash,4150);
  await eventually(()=>a.phase==='buy' && b.phase==='buy','second round');
  assert.equal(b.bomb.carrier,b.id);
  assert.equal(a.me.cash,1000);
  assert.deepEqual(a.score,[1,0]);
  assert.equal(a.roster.p.find(o=>o.id===a.id).team,1);
  await Promise.all([a.close(),b.close()]);
});

test('Single-player training is private, explicitly marks AI, and supports unlimited ammo and grenade lifecycle', {timeout:13000}, async t=>{
  const s=await startServer(0,config());
  t.after(()=>s.close());
  const root='http://127.0.0.1:'+s.port;
  const a=new Client(root,{name:'Trainer',mode:'train'});
  await eventually(()=>a.phase==='live','training');
  assert.equal((await (await fetch(root+'/info')).json()).rooms.length,0);
  assert.ok(a.roster.p.filter(p=>p.bot).length>=3);
  assert.equal(a.bots,true);
  assert.ok(a.me.shield>Date.now()+2500);
  const fixed=a.roster.p.find(p=>p.target==='static'),moving=a.roster.p.find(p=>p.target==='moving');
  const x=a.p[moving.id].x;
  const b=new Client(root,{name:'Join',code:a.code});
  await eventually(()=>b.log.some(e=>e.t==='full'),'private train session');
  await b.close();
  await a.click(aim(a,{me:a.p[fixed.id]}));
  assert.equal(a.me.hits,1);
  assert.equal(a.me.shield,0);
  assert.equal(a.me.headshots,1);
  assert.equal(a.me.inv.r1.ammo,30);
  assert.notEqual(a.p[moving.id].x,x);
  a.send({t:'bots',value:false});
  await eventually(()=>a.bots===false && a.roster.p.length===3,'disable AI opponents only');
  assert.equal(Object.keys(a.p).length,3);
  assert.ok(a.p[fixed.id] && a.p[moving.id]);
  assert.equal(a.me.hits,1);
  a.send({t:'bots',value:true});
  await eventually(()=>a.bots===true && a.roster.p.length>=4,'restore AI');
  assert.equal(a.me.hits,1);
  assert.ok(a.p[fixed.id] && a.p[moving.id]);
  a.send({t:'infinite',value:false});
  await wait(165);
  await a.click();
  assert.equal(a.me.inv.r1.ammo,29);
  a.send({t:'drop'});
  await eventually(()=>a.drops.length===1 && !a.me.inv.r1,'drop');
  await useUntil(a,()=>!!a.me.inv.r1);
  assert.equal(a.me.inv.r1.ammo,29);
  a.send({t:'switch',weapon:'smoke'});
  await wait(420);
  await a.click({pitch:-.47});
  await eventually(()=>a.grenades.length===1,'throw');
  await eventually(()=>a.smokes.length===1 && !a.grenades.length,'smoke deployed');
  assert.ok(a.log.some(e=>e.type==='bounce'));
  assert.ok(a.log.some(e=>e.type==='blast' && e.weapon==='smoke'));
  await a.close();
});

test('Capacity, room isolation, pre-start disconnect, ticket expiry and host recovery', {timeout:12000}, async t=>{
  const cfg=config();
  cfg.rejoinSeconds=1.1;
  const server=await startServer(0,cfg), url='http://127.0.0.1:'+server.port;
  t.after(()=>server.close());
  const [a,b]=await pair(server);
  const extra=[];
  for(let i=0;i<8;i++) extra.push(new Client(url,{name:'Slot'+i,code:a.code}));
  await eventually(()=>extra.every(c=>c.me) && a.roster.p.length===10,'all slots');
  for(const team of [0,1])assert.equal(a.roster.p.filter(p=>p.team===team).length,5);
  const reject=new Client(url,{name:'Overflow',code:a.code});
  await eventually(()=>reject.log.some(e=>e.t==='full'),'overflow denied');
  const other=new Client(url,{name:'Solo',mode:'bomb'});
  await eventually(()=>other.me,'second room');
  assert.notEqual(a.code,other.code);
  const absent=extra.pop();
  await absent.close();
  await eventually(()=>a.roster.p.some(p=>!p.online),'reserved slot');
  for(const c of [a,b,...extra])c.send({t:'ready',ready:true});
  await eventually(()=>a.roster.p.every(p=>p.ready||!p.online),'online clients ready');
  a.send({t:'start'});
  await eventually(()=>b.phase==='live','match started without disconnected player');
  const back=new Client(url,{code:a.code,token:absent.token});
  await eventually(()=>back.me?.hp===100,'lobby ticket spawned into live TDM');
  assert.equal(back.id,absent.id);
  await a.click();
  assert.equal(other.phase,'lobby');
  assert.ok(!other.log.some(e=>e.type==='shot'));
  assert.equal(Object.keys(other.p).length,1);
  await a.close();
  await eventually(()=>b.roster.host===b.id && b.roster.p.length===9,'offline host expires');
  const stale=new Client(url,{code:a.code,token:a.token});
  await eventually(()=>stale.log.some(e=>e.t==='error'),'expired ticket rejected');
  await Promise.all([...extra,b,back,reject,other,stale].map(c=>c.close()));
});
