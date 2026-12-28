import * as T from 'three';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {buildHarbor} from './harbor.js';
import {createViewmodel} from './armory.js';
import {createOperator} from './operator.js';
import {Effects} from './fx.js';
import {eye,trace,floorAt} from '../shared/physics.js';
import {W} from '../shared/weapons.js';
const vec=(...p)=>new T.Vector3(...p),sat=x=>Math.min(1,Math.max(0,x));
function lights(scene,strength=1){
 const sun=new T.DirectionalLight(0xffe4bf,3.96*strength);
 sun.position.set(30,45,22);scene.add(sun,new T.HemisphereLight(0xdaebff,0xc09872,.68));
 return sun;
}
export class Engine{
 constructor(canvas,opts,audio){
  this.opts=opts;
  const r=this.r=new T.WebGLRenderer({canvas,antialias:opts.aa,powerPreference:'high-performance',alpha:false});
  r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.96;
  r.autoClear=false;r.info.autoReset=false;
  const scene=this.scene=new T.Scene(), hands=this.hands=new T.Scene(),studio=this.studio=new T.Scene();
  scene.fog=new T.FogExp2(0xf3dfc8,.007);scene.background=new T.Color(0x9cbfda);
  this.cam=new T.PerspectiveCamera(opts.fov,1,.044,270);
  this.handCam=new T.PerspectiveCamera(58,1,.01,7);
  this.stageCam=new T.PerspectiveCamera(37,1,.01,8);
  const sun=this.sun=lights(scene);
  this.shadow(opts.shadow);
  const warm=this.key=lights(hands,.77);warm.position.set(-3,5,-3);
  this.frustum=new T.Frustum();this.vp=new T.Matrix4();this.sphere=new T.Sphere(vec(),1.92);
  this.sunDir=sun.position.clone().normalize();this.shade=1;this.nextShade=0;
  const edge=new T.DirectionalLight(0xbad7ff,1.42);edge.position.set(1,0,1);hands.add(edge);
  this.gunLight=new T.PointLight(0xffb151,0,1.35,1.8);hands.add(this.gunLight);
  const key=lights(studio,1.13);key.position.set(-3,4,2.3);
  const rim=new T.DirectionalLight(0xffbc72,4);rim.position.set(2,1,-1.6);studio.add(rim);
  scene.environmentIntensity=.31;hands.environmentIntensity=.64;studio.environmentIntensity=.56;
  this.loaded=false;
  this.hdr=new RGBELoader().load('/assets/sky.hdr',hdr=>{
    hdr.mapping=T.EquirectangularReflectionMapping;
    scene.background=scene.environment=studio.environment=hands.environment=hdr;
    scene.backgroundIntensity=.83;scene.backgroundRotation.y=1.2;this.loaded=true;
  });
  this.map=buildHarbor(scene,opts.quality);
  this.map.traverse(o=>{
    o.updateMatrix();o.matrixAutoUpdate=false;
    if(!o.material)return;
    for(const m of [].concat(o.material))for(const k of ['map','normalMap','roughnessMap']){
      const t=m[k];if(t)t.anisotropy=[1,2,4,8][opts.textures];
    }
  });
  this.model=createViewmodel();hands.add(this.model.root);
  this.hero=createOperator(1);studio.add(this.hero.root);
  this.fx=new Effects(scene,audio);
  this.contact=new T.Mesh(new T.PlaneGeometry(1.45,.93),new T.MeshBasicMaterial({
    map:this.fx.soft,color:0x140f0d,transparent:true,depthWrite:false,opacity:.58,polygonOffset:true,polygonOffsetFactor:-1
  }));
  this.contact.rotation.x=-Math.PI/2;
  this.badges=document.getElementById('badges');this.operators=new Map();this.anim=new Map();
  this.lastShadow=-1;this.nextStats=0;this.pitch=0;this.height=1.61;
  this.resize();window.addEventListener('resize',()=>this.resize());
 }
 shadow(level){
   const s=this.sun,r=this.r,sh=s.shadow;
   r.shadowMap.enabled=s.castShadow=level>0;r.shadowMap.type=T.PCFSoftShadowMap;
   sh.autoUpdate=false;sh.needsUpdate=true;
   Object.assign(sh.camera,{left:-38,right:38,top:38,bottom:-38,near:.1,far:125});sh.camera.updateProjectionMatrix();
   sh.mapSize.setScalar([512,1024,2048,4096][level]);sh.bias=-.00018;sh.normalBias=.028;
   if(sh.map){sh.map.dispose();sh.map=null}
 }
 resize(){
   const o=this.opts,scale=Math.min(o.resolution?o.resolution/innerHeight:devicePixelRatio,2)*o.scale;
   this.r.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false);
   for(const c of [this.cam,this.handCam,this.stageCam]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix()}
 }
 event(m,me,now){
  const key=m.type==='hurt'?m.victim:m.id;
  if(key){const v=this.anim.get(key)||{};v[m.type]=now;this.anim.set(key,v)}
  if(m.type==='shot')for(const hit of m.hits||[])this.fx.impact(hit);
  if(m.type==='blast')this.fx.blast(m);
 }
 clear(){
   this.fx.clear();this.anim.clear();
   for(const actor of this.operators.values())actor.dispose();
   this.badges?.replaceChildren();this.operators.clear();this.lastShadow=-1;
 }
 menu(time,dt){
   const x=.35*Math.sin(time*.19);
   this.cam.position.set(3+x,1.52,25);
   this.cam.lookAt(-.8,3.32,10);
   this.cam.fov=50;this.cam.updateProjectionMatrix();
   this.r.render(this.scene,this.cam);this.r.clearDepth();
   const hero=this.hero;
   hero.root.position.set(.265*this.stageCam.aspect, -1.255, -1.67);
   hero.root.rotation.y=Math.PI-.62+.035*Math.sin(time*.44);
   hero.update({menu:true,weapon:'r1',time,dt});
   this.r.render(this.studio,this.stageCam);
 }
 actors(list,viewer,now,time,dt){
  const map=this.operators;
  this.cam.updateMatrixWorld();
  this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse));
  for(const [id,a] of map)if(!list.some(p=>p.id===id&&p.team===a.team)){
    a.badge?.remove();a.dispose();map.delete(id);
  }
  for(const p of list){
   let a=map.get(p.id);if(a?.badge)a.badge.hidden=true;
   if(p.id===viewer.id){if(a)a.root.visible=false;continue}
   if(!a){
     a=createOperator(p.team);a.contact=this.contact.clone();a.root.add(a.contact);a.team=p.team;map.set(p.id,a);this.scene.add(a.root);
   }
   if(p.hp>0)a.death=0;
   else if(!a.death)a.death=now;
   const dist=Math.hypot(viewer.x-p.x,viewer.z-p.z);
   const gap=p.y-floorAt(p.x,p.z,p.y+.04);
   a.contact.visible=gap<1.2;
   a.contact.position.y=.014-gap;
   a.contact.scale.setScalar(p.hp?1-.39*gap:1.32);
   if(a.death&&now-a.death>3600){a.root.visible=false;continue}
   a.root.position.set(p.x,p.y,p.z);a.root.rotation.y=p.yaw;
   this.sphere.center.set(p.x,p.y+.9,p.z);
   if(dist>4.2&&!this.frustum.intersectsSphere(this.sphere)){a.root.visible=false;continue}
   if(dist>9&&now>(a.check||0)){
     // Reject actors only behind a deep solid. Probe feet, shoulders and head.
     const v=eye(viewer);
     a.hidden=[[-.37,1.35],[.37,1.35],[0,p.crouch?1.09:1.76],[0,.21]].every(([x,y])=>{
       const ray=vec(p.x+x-v.x,p.y+y-v.y,p.z-v.z);
       return trace(v,ray.normalize(),dist-1.35).mat==='stone';
     });
     a.check=now+66;
   }
   a.root.visible=!(a.hidden&&dist>9);
   if(!a.root.visible)continue;
   this.label(a,p,viewer,dist,now);
   const fx=this.anim.get(p.id)||{},pulse=(k,len)=>Math.max(0,1-(now-(fx[k]||0))/len);
   const w=W[p.weapon],c=Math.cos(p.yaw),s=Math.sin(p.yaw);
   a.update({dt,time,distance:viewer.ads&&viewer.weapon==='sniper'?dist/4:dist*1.28,quality:this.opts.quality,weapon:p.weapon,pitch:p.pitch,move:sat(Math.hypot(p.vx,p.vz)/w.speed),
    strafe:(c*p.vx-s*p.vz)/w.speed,forward:(-s*p.vx-c*p.vz)/w.speed,ads:+p.ads,
    grounded:p.grounded,crouch:p.crouch,walk:p.walk,vy:p.vy,land:pulse('land',180),
    reload:p.reload?sat(1-(p.reload-now)/w.reload):0,fire:pulse('shot',79),kick:pulse('shot',148),
    hurt:pulse('hurt',220),draw:fx.switch&&now-fx.switch<w.draw?(now-fx.switch)/w.draw:0,
    dead:a.death?sat((now-a.death)/650):0});
  }
 }
 label(a,p,viewer,dist,now){
  if(!this.badges||!p.hp||dist>26||this.noLabels||(!p.target&&p.team!==this.myTeam))return;
  const y=p.y+(p.crouch?1.36:1.94);
  const pt=vec(p.x,y,p.z),src=eye(viewer);
  if(!a.badge){
   a.badge=document.createElement('span');a.badge.className=p.target?'practice':'ally';
   a.badge.textContent=p.target?(p.target==='static'?'固定靶':'移动靶'):p.name;
   this.badges.appendChild(a.badge);
  }
  if(!a.probe||a.probe<now){
   a.probe=now+105;
   const v=vec(p.x-src.x,y-src.y-.3,p.z-src.z);
   a.los=trace(src,v.clone().normalize(),v.length()-.25).mat==='air';
  }
  if(!a.los)return;
  pt.project(this.cam);
  if(pt.z>1||pt.z<0||Math.abs(pt.x)>.93||Math.abs(pt.y)>.88)return;
  a.badge.style.left=50*(1+pt.x)+'%';a.badge.style.top=50*(1-pt.y)+'%';
  a.badge.hidden=false;
 }
 frame(g,dt,time){
   const {r,cam}=this,now=g.link.now();
   r.info.reset();r.clear();
   const play=g.inGame&&g.self;
   if(this.lastShadow===-1||play&&time-this.lastShadow>[1,.145,.09,.05][this.opts.shadow]){
     this.sun.shadow.needsUpdate=true;this.lastShadow=time;
   }
   if(!play){this.menu(time,dt);return}
   const list=g.link.sample(),state=g.link.state;
   const local=g.self,spectators=list.filter(p=>p.id!==local.id&&p.team===g.link.meta.team&&p.hp>0);
   const target=local.hp<=0&&spectators.length?spectators[g.spec%spectators.length]:local;
   g.watching=target.id===local.id?null:target;
   const e=eye(target);
   if(target.hp<=0)e.y=target.y+.42;
   const old=this.height;
   this.height=Math.abs(e.y-old)>1?e.y:T.MathUtils.damp(old,e.y,target.grounded?26:70,dt);
   cam.position.set(e.x,this.height+(g.error?.y||0),e.z);
   if(target===local){cam.position.x+=g.error.x;cam.position.z+=g.error.z}
   const scope=target.weapon==='sniper';
   const ads=target===local?g.ads:+target.ads;
   cam.fov=T.MathUtils.lerp(this.opts.fov,scope?16:this.opts.fov*.82,ads);cam.updateProjectionMatrix();
   cam.rotation.set(target.pitch-.009*g.land,target.yaw,g.roll*.008,'YXZ');
   this.myTeam=g.link.meta.team;this.noLabels=state.smokes.length>0||ads>.65;
   this.actors(list,target,now,time,dt);
   g.smoke=this.fx.update(dt,state,now,cam.position);
   r.render(this.scene,cam);
   if(target.hp>0&&!(scope&&ads>.9)){
    if(time>this.nextShade){
      this.nextShade=time+.09;
      this.shade=trace(e,this.sunDir,55).mat==='air'?1:.29;
    }
    this.key.intensity=T.MathUtils.damp(this.key.intensity,3.05*this.shade,11,dt);
    this.hands.environmentIntensity=T.MathUtils.damp(this.hands.environmentIntensity,.39+this.shade*.25,11,dt);
    const w=W[target.weapon],reload=target.reload?sat(1-(target.reload-now)/w.reload):0;
    const spec=target!==local,shot=spec?this.anim.get(target.id)?.shot||0:g.shot;
    const age=Math.max(0,now-shot);
    const kick=sat(1-age/(w.slot===3?390:172)),fire=sat(1-age/72);
    this.model.update({dt,time,weapon:target.weapon,move:sat(Math.hypot(target.vx,target.vz)/w.speed),
      strafe:g.strafe,walk:target.walk,crouch:target.crouch,grounded:target.grounded,
      land:g.land,swayX:g.swayX,swayY:g.swayY,kick:kick*kick,fire,reload,
      draw:!spec&&now<g.drawEnd?sat(1-(g.drawEnd-now)/w.draw):0,
      inspect:!spec&&now<g.inspectEnd?sat(1-(g.inspectEnd-now)/1900):0,ads,vy:target.vy});
    this.gunLight.position.copy(this.model.muzzle.getWorldPosition(vec())).z+=.24;this.gunLight.intensity=fire*1.1;
    r.clearDepth();r.render(this.hands,this.handCam);
   }
 }
}


