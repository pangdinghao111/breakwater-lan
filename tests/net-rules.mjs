// Deterministic simulation fixtures. Network and user-input walks live in net-lan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Match, createPlayer } from '../server/game.js';
import { direction } from '../shared/weapons.js';
import { trace, eye } from '../shared/physics.js';

function setup(mode,options={}) {
  const config=JSON.parse(readFileSync(new URL('../config.json',import.meta.url),'utf8'));
  Object.assign(config[mode],options);
  const events=[],members=[createPlayer(1,'A',0),createPlayer(2,'B',1)];
  const room={mode,config,players:new Map(members.map(p=>[p.id,p])),roster(){},publish(m){events.push(m);}};
  const game=new Match(room);
  for(const p of members) p.online=true;
  let tick=0;
  const start=Date.now();
  const now=()=>start+Math.round(tick*1000/60);
  game.start(start);
  const run=(duration,f)=>{
    for(let i=0;i<duration;i++){
      tick++;
      for(const p of members) p.inputs.push({seq:tick,x:0,z:0,yaw:p.yaw,pitch:0,at:now(),...f?.(p,i)});
      game.step(now());
      if(game.phase==='over') break;
    }
  };
  return {game,a:members[0],b:members[1],events,now,run};
}
test('Bounded historic target rewind and life ID isolation',()=>{
  const {game,a,b,run,now}=setup('tdm',{shield:0});
  Object.assign(a,{x:-4,z:2});
  Object.assign(b,{x:-4,z:-2});
  run(10);
  const before=now();
  run(9,p=>p===b?{x:1}:{});
  const ray=direction(0,0);
  assert.equal(trace(eye(a),ray,20,game.living,a.id).mat!=='flesh',true);
  assert.equal(trace(eye(a),ray,20,game.rewind(before+85,now()),a.id).id,b.id);
  game.spawn(b,now());
  assert.notEqual(trace(eye(a),ray,20,game.rewind(before+85,now()),a.id).id,b.id);
});
test('Three full rounds, overtime objective, explosion, loss bonus and survival inventory',()=>{
  const {game:g,a,b,run,events,now}=setup('bomb',{goal:3,roundSeconds:3,buySeconds:.2,endSeconds:.2,fuse:1,plant:.35});
  run(16);
  assert.equal(g.phase,'live');
  run(184);
  assert.equal(g.phase,'end');assert.deepEqual(g.score,[0,1]);
  assert.equal(a.cash,2400);assert.equal(b.cash,4250);
  run(30);
  assert.equal(g.round,2);
  Object.assign(a,{x:18,z:-4});
  run(25,p=>p===a?{use:true}:{});
  assert.equal(g.phase,'planted');
  g.damage(b,a,200,'sniper',false,b,now());
  run(8);
  assert.equal(g.phase,'planted','last attacker died after plant');
  run(50);
  assert.equal(g.phase,'end');
  assert.deepEqual(g.score,[1,1]);
  assert.ok(events.some(e=>e.type==='blast' && e.weapon==='bomb'));
  run(12);
  assert.equal(g.phase,'buy');
  assert.equal(a.team,1);assert.equal(b.team,0);
  assert.equal(g.bomb.carrier,b.id);
  assert.equal(a.cash,1000);
  g.command(a,{t:'buy',weapon:'p2'},now(),()=>{});
  run(15);
  g.damage(a,b,200,'p2',true,a,now());
  run(1);
  assert.equal(g.phase,'end');
  assert.equal(g.score[1],2);
  run(13);
  assert.ok(a.inv.p2);
  assert.ok(!b.inv.p2);
  run(15);
  g.damage(a,b,200,'p2',true,a,now());
  run(1);
  assert.equal(g.phase,'over');
  assert.equal(g.winner,1);
  assert.deepEqual(g.score,[1,3]);
});
test('Cadence, max ammo, empty trigger reload, walking stop, and snapshots of hit events',()=>{
  const {game,a,run,events}=setup('tdm',{shield:0});
  run(60,p=>p===a?{fire:true}:{});
  assert.equal(a.inv.r1.ammo,20);
  assert.equal(events.filter(e=>e.type==='shot').length,10);
  run(150,p=>p===a?{fire:true}:{});
  assert.equal(a.inv.r1.ammo,0);
  assert.ok(a.reload);
  run(132);
  assert.equal(a.inv.r1.ammo,30);
  assert.equal(a.inv.r1.reserve,60);
  assert.equal(a.streak,0);
  assert.equal(game.drops.length,0);
});
test('HE and flash trajectory, area damage and visual event dispatch',()=>{
  for (const weapon of ['he','flash']) {
    const {game:g,a,b,run,events,now}=setup('tdm',{shield:0});
    Object.assign(a,{x:-4,z:3});
    Object.assign(b,{x:-4,z:1});
    g.command(a,{t:'switch',weapon},now(),()=>{});
    run(25);
    run(1,p=>p===a?{pitch:-1.45,fire:true}:{});
    assert.equal(g.grenades.length,1);
    run(118);
    assert.equal(g.grenades.length,0);
    assert.ok(events.some(e=>e.type==='blast' && e.weapon===weapon));
    if (weapon==='he') assert.ok(events.some(e=>e.type==='hurt'));
    if (weapon==='flash') assert.ok(events.some(e=>e.type==='flash' && e.victim===b.id && e.duration>0));
  }
});

test('A missing packet does not fire twice, buffer a jump or release a held trigger',()=>{
  const {game:g,a,now}=setup('tdm',{shield:0});
  const t=now();
  const next=(n,cmd)=>{
    if(cmd) a.inputs.push({seq:n,x:0,z:0,yaw:0,pitch:0,at:t+n*17,...cmd});
    g.step(t+n*17);
  };
  Object.assign(a,{grounded:false,y:.01,vy:-2});
  next(1,{fire:true,jump:true});
  for(let i=2;i<=15;i++)next(i);
  assert.equal(a.inv.r1.ammo,29);
  assert.equal(a.grounded,true);
  assert.equal(a.y,0);
  assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z));
  g.command(a,{t:'buy',weapon:'smg'},t+270,()=>{});
  next(39,{fire:true});
  for(let i=40;i<=54;i++)next(i);
  assert.equal(a.inv.smg.ammo,31);
  g.command(a,{t:'switch',weapon:'p1'},t+930,()=>{});
  next(75,{fire:false});
  next(76,{fire:true});
  for(let i=77;i<=96;i++)next(i);
  next(97,{fire:true});
  assert.equal(a.inv.p1.ammo,15,'no synthetic release for a semi-auto');
  next(98,{fire:false});
  next(99,{fire:true});
  assert.equal(a.inv.p1.ammo,14);
});

test('All firearms obey magazine and cadence limits with one fresh input each tick',()=>{
  const guns={r1:[30,101],r2:[30,85],sniper:[5,1370],smg:[32,68],p1:[16,154],p2:[7,290],shotgun:[7,770]};
  for(const [weapon,[mag,delay]] of Object.entries(guns)){
    const {game:g,a,run,now}=setup('tdm',{shield:0});
    g.command(a,{t:'buy',weapon},now(),()=>{});
    run(48);
    const auto=['r1','r2','smg'].includes(weapon);
    const period=Math.ceil(delay*.06);
    run(105,(p,i)=>p===a?{fire:auto||i%period===0}:{});
    assert.ok(a.shots>0 && a.shots<=Math.min(mag,Math.ceil(1765/delay)),weapon+' cadence '+a.shots);
    assert.equal(a.inv[weapon].ammo,mag-a.shots);
  }
});

