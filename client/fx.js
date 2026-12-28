import * as T from 'three';
import {floorAt} from '../shared/physics.js';
import {createGun} from './meshArsenal.js';
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const unit=vec(0,0,1);
const rnd=()=>Math.random()-.5;
function stamp(kind){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d'),ring=g.createRadialGradient(64,64,0,64,64,64);
 if(kind==='hole'){
  for(let i=0;i<50;i++){
   g.fillStyle='rgba(96,79,58,.42)';
   g.fillRect(60+rnd()*89,60+rnd()*89,3+Math.random()*8,3+Math.random()*7);
  }
  ring.addColorStop(0,'#151615');ring.addColorStop(.28,'#1d1813');
  ring.addColorStop(.36,'#6a5e50');ring.addColorStop(.48,'#c8baa8bb');ring.addColorStop(1,'#88776b00');
 }else{
  ring.addColorStop(0,'#ffffff');ring.addColorStop(.38,'#ffffffcf');ring.addColorStop(.76,'#ffffff47');ring.addColorStop(1,'#ffffff00');
 }
 g.fillStyle=ring;g.fillRect(0,0,128,128);
 if(kind==='smoke'){
  // Tile-free, layered value noise modulates opacity and scattering of a puff.
  const pixels=g.getImageData(0,0,128,128),data=pixels.data;
  let sample=41737;
  const seed=Float32Array.from({length:64*64},()=>(sample=Math.imul(sample,1664525)+1013904223>>>0)/4294967296);
  const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f);
  function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
   const k=(i&63)+64*(j&63),l=(k+64)%4096;
   return mix(mix(seed[k],seed[(k+1)%4096],a),mix(seed[l],seed[(l+1)%4096],a),b);
  }
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const k=(x+y*128)*4;
    let f=0;
    for(let i=0;i<5;i++){const n=2**i;f+=noise(x*n/32,y*n/32)/n}
    const lum=114+f*76+(128-y)*.31;
    data[k]=lum+3;data[k+1]=lum;data[k+2]=lum-6;
    data[k+3]*=Math.pow(f,1.75);
  }
  g.putImageData(pixels,0,0);
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
export class Effects {
 constructor(scene,audio){
  this.scene=scene;this.audio=audio;this.pools={};this.active=[];this.loot=new Map();this.clouds=new Map();
  this.soft=stamp('haze');this.smoke=stamp('smoke');this.dot=stamp('hole');
  this.light=new T.PointLight(0xffa644,0,4.8,2);scene.add(this.light);
  const brass=new T.CylinderGeometry(.007,.007,.037,8),dust=new T.IcosahedronGeometry(.025,0),plane=new T.PlaneGeometry(.15,.15);
  const mesh=(g,m)=>new T.Mesh(g,m),flat=color=>new T.MeshBasicMaterial({color});
  this.types={
    hole:[80,()=>mesh(plane,new T.MeshBasicMaterial({map:this.dot,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))],
    haze:[48,()=>new T.Sprite(new T.SpriteMaterial({map:this.soft,transparent:true,depthWrite:false}))],
    case:[25,()=>mesh(brass,new T.MeshStandardMaterial({color:0xdb9f49,roughness:.32,metalness:.73}))],
    spark:[48,()=>mesh(dust,flat(0xffcd57))],
    stone:[60,()=>mesh(dust,flat(0xac906e))]
  };
 }
 emit(type,p,life,v=vec(),size=1){
   const [cap,make]=this.types[type],pool=this.pools[type]??=[];
   let a=pool.find(e=>!e.node.visible);
   if(!a&&pool.length<cap){
     a={node:make()};this.scene.add(a.node);pool.push(a);
   }
   if(!a){a=pool.shift();pool.push(a)}
   Object.assign(a,{type,v,size,life,left:life,bounced:0});
   const n=a.node;n.visible=true;n.position.set(p.x,p.y,p.z);n.scale.setScalar(size);n.material.opacity=1;
   return n;
 }
 shoot(p,weapon,local){
  const knife=weapon==='knife';if(knife||['he','smoke','flash','bomb'].includes(weapon))return;
  const dir=vec(0,0,-1).applyEuler(new T.Euler(p.pitch,p.yaw,0,'YXZ')),right=vec(-dir.z,0,dir.x).normalize();
  const at=vec(p.x,p.y+(p.crouch?1.08:1.61)-.12,p.z).addScaledVector(dir,.69).addScaledVector(right,.13);
  this.light.position.copy(at);this.light.intensity=local?2.45:8;
  const cloud=this.emit('haze',at,.32,vec(.12,.38,-.2),.36);cloud.material.color.setHex(0xc7bfac);
  if(local)this.emit('case',at.addScaledVector(dir,-.31),2.1,right.multiplyScalar(1.7+rnd()).add(vec(.4,1.4+rnd(),.33)));
 }
 impact(h){
  if(h?.entry)this.impact(h.entry);
  if(!h||h.mat==='air'||h.mat==='flesh')return;
  const n=vec(h.nx,h.ny,h.nz),at=vec(h.x,h.y,h.z).addScaledVector(n,.007);
  const hole=this.emit('hole',at,34,undefined,.78+Math.random()*.43);
  hole.quaternion.setFromUnitVectors(unit,n);hole.rotateZ(Math.random()*6.28);
  this.emit('haze',at,.49,vec(.1,.58,0),.67).material.color.setHex(h.mat==='wood'?0xbd926d:0xcdc5b5);
  for(let i=0;i<5;i++){
   const spark=h.mat==='metal',v=vec(rnd()*3,1.1+rnd()*2,rnd()*3).addScaledVector(n,1.24);
   const chip=this.emit(spark?'spark':'stone',at,spark?.24:.42,v,.33+Math.random()*.43);
   if(spark)chip.scale.z=2.4,chip.lookAt(at.clone().add(v));
  }
 }
 blast(e){
  if(e.weapon==='smoke')return;
  this.light.position.set(e.x,e.y+.38,e.z);this.light.intensity=58;
  for(let i=0;i<15;i++){
   const n=this.emit('haze',e,.7+Math.random()*.55,vec(4*rnd(),3*Math.random(),4*rnd()),2);
   n.material.color.setHex(i%4?0x887965:0xffb04e);
  }
 }
 update(dt,state,now,cam){
  this.light.intensity*=Math.exp(-dt*33);
  for(const pool of Object.values(this.pools))for(const a of pool){
   const n=a.node;if(!n.visible)continue;
   a.left-=dt;
   if(a.left<=0){n.visible=false;continue}
   if(a.type==='hole'){n.material.opacity=Math.min(1,a.left/4);continue}
   if(a.type==='haze'){
    n.scale.setScalar((1-a.left/a.life+.36)*a.size);
    n.material.opacity=.55*a.left/a.life;
   }else{
    a.v.y-=dt*9.8;
    if(a.type==='case'){
     const ground=floorAt(n.position.x,n.position.z,n.position.y+.06)+.009;
     if(n.position.y<=ground&&a.v.y<0){
       n.position.y=ground;
       if(!a.bounced)this.audio.cue('case');
       a.v.multiplyScalar(.4);a.v.y*=-.65;a.bounced++;
     }
     n.rotation.x+=dt*(a.bounced>1?0:16);n.rotation.z=a.bounced?Math.PI/2:n.rotation.z+dt*8;
    }
   }
   n.position.addScaledVector(a.v,dt);
  }
  const objects=[...state.drops,...state.grenades];
  if(state.bomb&&!state.bomb.carrier)objects.push({...state.bomb,id:-1,weapon:'bomb'});
  for(const [id,o] of this.loot)if(!objects.some(e=>e.id===id&&e.weapon===o.name)){this.loot.delete(id);o.removeFromParent()}
  for(const e of objects){
   let m=this.loot.get(e.id);
   if(!m){
    m=createGun(e.weapon,false).root;m.name=e.weapon;this.scene.add(m);this.loot.set(e.id,m);
   }
   const flying=state.grenades.includes(e);
   m.position.set(e.x,e.y+(flying?0:.092),e.z);
   m.rotation.set(flying?now*.006:0,e.id*2,Math.PI/2);
  }
  for(const [id,g] of this.clouds)if(!state.smokes.some(e=>e.id===id)){
    g.removeFromParent();g.children.forEach(o=>o.material.dispose());this.clouds.delete(id);
  }
  let fog=0;
  for(const e of state.smokes){
   let g=this.clouds.get(e.id);
   if(!g){
    g=new T.Group();this.clouds.set(e.id,g);this.scene.add(g);
    let seed=2026+e.id;const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
    for(let i=0;i<32;i++){
      const mat=new T.SpriteMaterial({map:this.smoke,opacity:.91,color:new T.Color().setScalar(.41+random()*.24),transparent:true,depthWrite:false});
      const s=new T.Sprite(mat);const r=i%8*.285;
      s.position.set(Math.sin(i*2.4)*r,.29+random()*2.06,Math.cos(i*2.4)*r);s.userData.base=s.position.y;s.scale.setScalar(4.18);g.add(s);
    }
   }
   const strength=Math.max(.01,Math.min(1,(e.until-now)/1800,(now-e.until+14000)/660));
   g.position.set(e.x,e.y,e.z);g.scale.setScalar(strength);g.rotation.y=(now-e.until)*.00008;
   for(let i=0;i<g.children.length;i++){const s=g.children[i];s.material.rotation=i*2.63+Math.sin(now*.00064+i)*.29;s.position.y=s.userData.base+.23*Math.sin(now*.001+i*.73)}
   fog=Math.max(fog,Math.min(1,(3.2-Math.hypot(cam.x-e.x,cam.y-e.y-1,cam.z-e.z))*1.3)*strength);
  }
  return fog;
 }
 clear(){
  for(const pool of Object.values(this.pools))for(const a of pool)a.node.visible=false;
  this.update(0,{drops:[],grenades:[],smokes:[]},0,{});
 }
}
