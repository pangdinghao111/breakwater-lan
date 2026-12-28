import assert from 'node:assert/strict';
import { spawns, boxes, waypoints } from '../shared/map.js';
import { move, trace } from '../shared/physics.js';

const routes = [
  ['South to mid',0,[[0,11],[-4.4,8],[-4.4,0]]],
  ['North to mid',1,[[0,-11],[-4.4,-8],[-4.4,0]]],
  ['South to A',0,[[0,10.8],[-4.2,8.66],[-13.6,8.66],[-13.55,.2],[-17,-3]]],
  ['North to A',1,[[0,-10.8],[-4.2,-8.06],[-16.7,-8],[-15.35,-5.4],[-17,-3]]],
  ['South to B',0,[[0,10.9],[4,8.35],[17.95,8.35],[18,-4]]],
  ['North to B',1,[[8,-23.4],[13.35,-20.25],[13.35,-12.1],[18,-11.8],[18,-4]]],
  ['A to B',[-17,-3],[[-15.1,0],[-4.5,0],[-4.3,4.5],[3.7,4.1],[5.2,0],[17.5,0],[18,-4]]],
  ['South stairs to gallery',[-22.25,11],[[-22.25,0,2.7]]],
  ['North ramp to gallery',[-22.25,-15],[[-22.25,0,2.7]]],
  ['Below gallery',[-24.8,11],[[-24.5,-15]]]
];
const results=[];
for(const [name,start,steps] of routes){
  let p={y:0,vx:0,vy:0,vz:0,grounded:true,weapon:'r1',...(Array.isArray(start)?{x:start[0],z:start[1]}:spawns[start][0])};
  let ticks=0,d=0;
  for(const [x,z,y=0] of steps){
    let progress=0;
    while(Math.hypot(p.x-x,p.z-z)>.18 && progress++<330){
      const old={...p};
      const dist=Math.hypot(x-p.x,z-p.z); move(p,{x:(x-p.x)/dist,z:(p.z-z)/dist,yaw:0,pitch:0},1/60);
      d+=Math.hypot(p.x-old.x,p.y-old.y,p.z-old.z);ticks++;
    }
    assert(Math.hypot(p.x-x,p.z-z,p.y-y)<.22, name+' stalled on route to '+[x,z,y]+' at '+[p.x,p.z,p.y]);
  }
  results.push({name,distance:+d.toFixed(2),seconds:+(ticks/60).toFixed(2)});
}
console.table(results);
for(const a of spawns[0])for(const b of spawns[1]){
  const l=Math.hypot(b.x-a.x,b.z-a.z);
  const hit=trace({...a,y:1.61},{x:(b.x-a.x)/l,z:(b.z-a.z)/l,y:0},l);
  assert(hit.mat==='stone','Unshielded spawn pair '+[a.x,b.x]);
}
for(const [x,z] of waypoints)for(const b of boxes){
  assert(b.y-b.h/2>=1.8||Math.abs(x-b.x)>b.w/2+.32||Math.abs(z-b.z)>b.d/2+.32,'Waypoint in wall '+[x,z]);
}
for(const [x,z,d] of [[-4.4,8,16],[4.4,8,16],[18,8,20],[26,17,20]]){
  const hit=trace({x,y:1.61,z},{x:0,y:0,z:-1},d);
  assert.equal(hit.mat,'air','Blocked sight line '+[x,z]);
}
console.log('25 spawn pairs shielded, 4 sight lines clear, '+waypoints.length+' waypoints accessible at ground height.');



