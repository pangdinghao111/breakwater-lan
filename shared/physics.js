import {W} from './weapons.js';
import {boxes,bounds} from './map.js';
const R=.32,EPS=.00001,step=.37,grid=new Map(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const key=(i,j)=>i*1024+j,cell=x=>Math.floor(x/4);
const solids=boxes.map(b=>({...b,l:b.x-b.w/2,r:b.x+b.w/2,f:b.z-b.d/2,b:b.z+b.d/2,lo:b.y-b.h/2,hi:b.y+b.h/2}));
for(const a of solids){
 for(let i=cell(a.l-.8);i<=cell(a.r+.8);i++)for(let j=cell(a.f-.8);j<=cell(a.b+.8);j++){
  const k=key(i,j);
  if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push(a);
 }
}
function near(x,z){return grid.get(key(cell(x),cell(z)))||[]}
function top(a,x,z){
 if(!a.ramp)return a.hi;
 const t=a.ramp.endsWith('x')?(x-a.l)/a.w:(z-a.f)/a.d;
 return a.lo+a.h*clamp(a.ramp.startsWith('-')?1-t:t,0,1);
}
export function floorAt(x,z,limit=Infinity){
 let h=0;
 for(const a of near(x,z)){
  if(x<a.l||x>a.r||z<a.f||z>a.b)continue;
  const v=top(a,x,z); if(v<=limit+EPS&&v>h)h=v;
 }
 return h;
}
export function eye(p){return {x:p.x,y:p.y+(p.crouch?1.08:1.61),z:p.z}}
function overlaps(p,a){const x=p.x-clamp(p.x,a.l,a.r),z=p.z-clamp(p.z,a.f,a.b);return x*x+z*z<R*R-EPS}
function height(p){return p.crouch?1.245:1.79}
function push(p,x,z,r){
 const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz);
 if(d>=r||d<EPS)return;
 const ux=dx/d,uz=dz/d,v=Math.min(0,p.vx*ux+p.vz*uz);
 p.x+=ux*(r-d);p.z+=uz*(r-d);p.vx-=ux*v;p.vz-=uz*v;
}
export function move(p,input,dt,others=[]){
 p.yaw=input.yaw??p.yaw??0; p.pitch=input.pitch??p.pitch??0;
 const n=near(p.x,p.z);
 p.crouch=!!input.crouch||!!(p.crouch&&n.some(a=>a.lo>=p.y+1.23&&a.lo<p.y+1.79&&overlaps(p,a)));
 let speed=(W[p.weapon]||W.r1).speed*(p.crouch?.41:input.walk?.53:1)*(input.ads?.72:1);
 const len=Math.max(1,Math.hypot(input.x,input.z)),s=Math.sin(p.yaw),c=Math.cos(p.yaw);
 let u=(c*input.x-s*input.z)/len*speed,v=(-s*input.x-c*input.z)/len*speed;
 const dv=Math.hypot(u-p.vx,v-p.vz);
 const accel=p.grounded?(u*p.vx+v*p.vz<0?63:(!u&&!v?45:36)):6.8;
 const f=Math.min(1,accel*dt/(dv||1));
 p.vx+=(u-p.vx)*f;p.vz+=(v-p.vz)*f;
 if(input.jump&&p.grounded){p.vy=5.55;p.grounded=false}
 p.x+=p.vx*dt;p.z+=p.vz*dt;
 const h=height(p),limit=p.y+(p.grounded?step:EPS);
 for(const q of others){
   if(q===p||(p.id!=null&&q.id===p.id)||!(q.hp>0)||q.online===false||q.y>=p.y+h||q.y+height(q)<=p.y)continue;
   push(p,q.x,q.z,2*R);
 }
 const list=near(p.x,p.z);
 for(let pass=0;pass<2;pass++)for(const a of list){
   if(a.lo>=p.y+h-EPS||top(a,p.x,p.z)<=limit+EPS||!overlaps(p,a))continue;
   push(p,clamp(p.x,a.l,a.r),clamp(p.z,a.f,a.b),R);
 }
 p.x=clamp(p.x,bounds.minX+R,bounds.maxX-R);p.z=clamp(p.z,bounds.minZ+R,bounds.maxZ-R);
 let floor=0,ceiling=Infinity;
 for(const a of list){
   if(!overlaps(p,a))continue;
   const high=top(a,p.x,p.z);
   if(high<=limit+EPS)floor=Math.max(floor,high);
   if(a.lo>=p.y+h-EPS)ceiling=Math.min(ceiling,a.lo);
 }
 p.vy-=15.4*dt;
 let y=p.y+p.vy*dt;
 if(y+h>ceiling){y=ceiling-h;p.vy=Math.min(p.vy,0)}
 if(y<=floor+EPS||p.grounded&&p.vy<=0&&floor>=p.y-.25){
   y=floor;p.vy=0;p.grounded=true;
 }else p.grounded=false;
 p.y=y;
}
// Slab intersection, retaining the entry normal for impacts and grenade bounces.
function boxHit(o,d,a,far){
 let t=0,axis=0,sign=0;
 for(let k=0;k<3;k++){
  const pos=k===0?o.x:k===1?o.y:o.z,dir=k===0?d.x:k===1?d.y:d.z;
  const lo=k===0?a.l:k===1?a.lo:a.f,hi=k===0?a.r:k===1?a.hi:a.b;
  if(Math.abs(dir)<1e-9){if(pos<lo||pos>hi)return;continue}
  let i=(lo-pos)/dir,j=(hi-pos)/dir;
  if(i>j){const q=j;j=i;i=q}
  if(i>t){t=i;axis=k;sign=dir<0?1:-1}
  far=Math.min(far,j);
  if(t>far||far<0)return;
 }
 let nx=axis===0?sign:0,ny=axis===1?sign:0,nz=axis===2?sign:0;
 if(a.ramp){
  let sx=a.ramp.endsWith('x')?a.h/a.w:0,sz=a.ramp.endsWith('z')?a.h/a.d:0;
  if(a.ramp[0]==='-'){sx=-sx;sz=-sz}
  const slope=sx*d.x+sz*d.z-d.y,gap=o.y+d.y*t-top(a,o.x+d.x*t,o.z+d.z*t);
  if(gap>EPS){
    if(slope<=0)return;
    t+=gap/slope;if(t>far)return;
    const m=Math.hypot(sx,1,sz);nx=-sx/m;ny=1/m;nz=-sz/m;
  }
 }
 return {distance:t,mat:a.mat,nx,ny,nz,thickness:far-t};
}
function ellipsoid(o,d,p,cx,cy,cz,rx,ry,rz){
 const x=(o.x-p.x-cx)/rx,y=(o.y-p.y-cy)/ry,z=(o.z-p.z-cz)/rz;
 const u=d.x/rx,v=d.y/ry,w=d.z/rz;
 const a=u*u+v*v+w*w,b=u*x+v*y+w*z,g=b*b-a*(x*x+y*y+z*z-1);
 if(g<0)return Infinity;
 const t=(-b-Math.sqrt(g))/a;return t>0?t:Infinity;
}
export function trace(o,d,maxDistance,players=[],ignoreId=0,pierce=false){
 let hit={distance:maxDistance,mat:'air',nx:0,ny:1,nz:0,mult:1},thin=Infinity,entry;
 if(d.y<0&&-o.y/d.y<maxDistance)hit={...hit,distance:-o.y/d.y,mat:'stone'};
 for(const a of solids){
   const r=boxHit(o,d,a,hit.distance);
   if(!r||r.distance>=hit.distance)continue;
   if(pierce&&((a.mat==='wood'&&r.thickness<1.55)||a.mat==='glass')){
    if(r.distance<thin){thin=r.distance;entry=r}continue;
   }
   hit={...r,mult:1};
 }
 for(const p of players){
   if(p.id===ignoreId||!(p.hp>0)||p.online===false)continue;
   const low=p.crouch,eyeY=low?1.08:1.61,scale=low?.68:1;
   const parts=[[0,eyeY,0,.164,.19,.164,4],[0,1.20*scale,0,.325,.315*scale,.26,1],
    [0,.862*scale,0,.257,.235*scale,.218,1.2],[-.126,.425*scale,0,.153,.46*scale,.17,.73],[.126,.425*scale,0,.153,.46*scale,.17,.73]];
   for(const [x,y,z,a,b,c,m] of parts){
    const t=ellipsoid(o,d,p,x*Math.cos(p.yaw||0),y,z-x*Math.sin(p.yaw||0),a,b,c);
    if(t<hit.distance)hit={distance:t,id:p.id,head:m===4,mult:m,mat:'flesh',nx:-d.x,ny:-d.y,nz:-d.z};
   }
 }
 if(thin<hit.distance){
   hit.mult*=.56;
   hit.entry={...entry,x:o.x+d.x*thin,y:o.y+d.y*thin,z:o.z+d.z*thin};
 }
 const t=hit.distance;
 return {...hit,x:o.x+d.x*t,y:o.y+d.y*t,z:o.z+d.z*t};
}

