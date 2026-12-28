import test from 'node:test';
import assert from 'node:assert/strict';
import {move,trace,eye} from '../shared/physics.js';
import {spread,direction,W,recoil} from '../shared/weapons.js';
const start=(x=0,z=26)=>({id:1,hp:100,x,z,y:0,yaw:0,pitch:0,grounded:true,vx:0,vy:0,vz:0,weapon:'r1'});
function walk(p,ticks,cmd,others=[]){for(let i=0;i<ticks;i++)move(p,{x:0,z:0,yaw:0,pitch:0,...cmd},1/60,others)}
test('Opposite input brakes faster than friction. Stance and motion affect precision',()=>{
 const a=start();walk(a,22,{z:1});const b={...a};
 assert.equal(-a.vz,W.r1.speed);
 const moving=spread(a,{});walk(a,4,{z:-1});walk(b,4,{});
 assert(Math.abs(a.vz)<Math.abs(b.vz));walk(a,3,{});
 assert.equal(a.vz,0);
 const standing=spread(a,{});walk(a,1,{crouch:true});assert(eye(a).y<1.1);
 assert(spread(a,{})<standing&&standing<moving);
 walk(a,1,{jump:true});assert(!a.grounded&&spread(a,{})>moving);
 walk(a,63,{});assert(a.grounded&&a.y===0);
 assert.deepEqual(recoil('r1',7),recoil('r1',7));assert.notDeepEqual(recoil('r1',7),recoil('r2',7));
});
test('Vault ceiling and player separation',()=>{
 const p=start(-24.5,0);walk(p,1,{jump:true});
 let peak=p.y;for(let i=0;i<45;i++){walk(p,1,{});peak=Math.max(peak,p.y)}
 assert(peak>.4&&peak<=.491&&p.grounded);
 const a=start(),b={...start(0,24),id:2};
 walk(a,45,{z:1},[b]);assert(Math.abs(a.z-b.z-.64)<.003);
 walk(a,200,{z:1},[]);assert(a.z<19);
});
test('Crouching moves the head hitbox, no hit on a dead player',()=>{
 const p=start(),q={...start(0,20),id:2};
 const hit=()=>trace(eye(p),direction(0,0),40,[p,q],p.id);
 assert.equal(hit().mult,4);q.crouch=true;assert.equal(hit().mat,'stone');
 p.crouch=true;assert.equal(hit().id,2);assert.equal(hit().head,true);
 q.hp=0;assert.equal(hit().mat,'stone');
});
test('Single narrow wooden crate attenuates rifle damage, stone is opaque',()=>{
 const o={x:1.95,y:.81,z:8.7},q={...start(1.95,5.1),id:4};
 const d=direction(0,0);
 assert.equal(trace(o,d,30,[q]).mat,'wood');
 const hit=trace(o,d,30,[q],1,true);
 assert.equal(hit.id,4);assert(hit.mult<1);
 const wall=trace({x:0,y:1.61,z:9},d,30,[{...q,x:0,z:-8}],1,true);
 assert.equal(wall.mat,'stone');assert.equal(wall.nz,1);
})
