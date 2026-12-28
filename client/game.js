import {Vector3,MathUtils} from 'three';
import {move} from '../shared/physics.js';
import {W,recoil} from '../shared/weapons.js';
import {Link} from './net.js';

const clamp=MathUtils.clamp, active=s=>['live','planted'].includes(s.phase);
export const binds={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',crouch:'ControlLeft',
 walk:'ShiftLeft',reload:'KeyR',last:'KeyQ',drop:'KeyG',use:'KeyE',inspect:'KeyF',buy:'KeyB',score:'Tab',
 main:'Digit1',side:'Digit2',knife:'Digit3',grenade:'Digit4',bomb:'Digit5'};
export const initial={quality:2,shadow:2,textures:2,resolution:0,scale:1,aa:true,fov:73,volume:.55,sens:1,cross:0,
 showfps:false,bindings:binds};
export function readOptions(){
 try{return {...initial,...JSON.parse(localStorage.getItem('bwPrefs')||'{}')}}catch{return {...initial}}
}
export class Game{
 constructor(canvas,ui,audio,opts){
  Object.assign(this,{canvas,ui,audio,opts});
  this.link=new Link((...a)=>this.change(...a),m=>this.event(m),m=>ui.toast(m));
  this.keys=new Set();this.error=new Vector3();this.pending=[];
  this.yaw=0;this.pitch=0;this.spec=0;this.epoch=0;
  this.inspectEnd=this.drawEnd=this.shot=this.ads=this.smoke=this.roll=this.land=this.strafe=0;
  this.nextShot=this.spray=this.swayX=this.swayY=this.recoverPitch=this.recoverYaw=0;
  this.acc=0;this.pressed=false;this.previous='p1';this.resetInput();
  this.register();
 }
 get inGame(){return this.link.roster&&!['lobby','home'].includes(this.link.state.phase)}
 get engaged(){return this.inGame&&this.link.state.phase!=='over'&&this.link.online&&!this.ui.modal}
 get locked(){return document.pointerLockElement===this.canvas}
 resetInput(){
   this.keys.clear();this.trigger=this.aim=this.fired=this.tap=this.queuedJump=false;this.impulse=null;this.ui.score=false;
 }
 lock(){
   if(this.locked||!this.engaged)return;
   this.audio.unlock();
   try{this.canvas.requestPointerLock()?.catch(()=>this.ui.toast('单击画面重新锁定鼠标'))}catch{}
 }
 unlock(){this.resetInput();if(this.locked)document.exitPointerLock()}
 register(){
   const ui=this.ui;
   window.addEventListener('blur',()=>this.resetInput());
   document.addEventListener('pointerlockchange',()=>{
      if(!this.locked){this.resetInput();if(this.engaged&&performance.now()-this.lastLock>250)ui.open('pause')}
      else this.lastLock=performance.now();
   });
   document.addEventListener('contextmenu',e=>e.preventDefault());
   this.canvas.addEventListener('mousedown',e=>{
      if(!this.engaged)return;
      if(!this.locked){this.lock();return}
      if(e.button===0){
        if(this.self?.hp<=0){this.spec++;return}
        this.trigger=true;this.tap=true;this.inspectEnd=0;
        this.tryShot(this.link.now());
      }
      if(e.button===2){this.inspectEnd=0;this.aim=true}
   });
   window.addEventListener('mouseup',e=>{if(e.button===0)this.trigger=false;if(e.button===2)this.aim=false});
   document.addEventListener('mousemove',e=>{
     if(!this.engaged||!this.locked)return;
     const scale=.002*this.opts.sens*(1-this.ads*(this.self?.weapon==='sniper'?.72:.24));
     this.yaw-=e.movementX*scale;this.pitch=clamp(this.pitch-e.movementY*scale,-1.56,1.56);
     this.swayX=clamp(this.swayX+e.movementX*.013,-1,1);this.swayY=clamp(this.swayY+e.movementY*.013,-1,1);
   });
   window.addEventListener('keydown',e=>{
     if(ui.binding){e.preventDefault();ui.rebind(e.code);return}
     if(e.code==='Escape'){
       if(this.locked)return;
       if(ui.modal)ui.back();else if(this.engaged)ui.open('pause');return;
     }
     if(!this.inGame||this.link.state.phase==='over')return;
     const k=Object.entries(this.opts.bindings).find(([,code])=>code===e.code)?.[0];
     if(!k)return;
     e.preventDefault();if(e.repeat)return;
     if(k==='buy'&&ui.modal==='buy'){ui.back();return}
     if(!this.engaged)return;
     if(k==='score'){ui.score=true;return}
     if(!this.self)return;
     this.keys.add(k);
     if(k==='jump')this.queuedJump=true;
     if(k==='buy'&&this.self.hp>0){
       if(this.link.roster.mode==='bomb'&&this.link.state.phase!=='buy')return ui.toast('购买阶段已结束');
       ui.open('buy');return;
     }
     if(k==='inspect'&&!this.self.reload&&!this.trigger){this.aim=false;this.inspectEnd=this.link.now()+1900}
     if(k==='last')this.switch(this.previous);
     if(k==='reload'||k==='drop'){this.inspectEnd=0;this.link.send({t:k})}
     const slot=['','main','side','knife','grenade','bomb'].indexOf(k);
     if(slot>0){
       const ids=Object.keys(this.self.inv).filter(id=>W[id].slot===slot);
       this.switch(ids[(ids.indexOf(this.self.weapon)+1)%ids.length]);
     }
   });
   window.addEventListener('keyup',e=>{
    for(const [key,code] of Object.entries(this.opts.bindings))if(e.code===code){
      this.keys.delete(key);if(key==='score')ui.score=false;
    }
   });
   this.canvas.addEventListener('wheel',e=>{
    if(!this.engaged||!this.locked||!this.self)return;
    const ids=Object.keys(this.self.inv).sort((a,b)=>W[a].slot-W[b].slot);
    this.switch(ids[(ids.indexOf(this.self.weapon)+Math.sign(e.deltaY)+ids.length)%ids.length]);
   });
 }
 switch(weapon){
  if(this.self?.inv[weapon]&&weapon!==this.self.weapon){
    this.inspectEnd=0;this.link.send({t:'switch',weapon});
  }
 }
 change(type,old,prev){
  const l=this.link,ui=this.ui,s=l.state,me=l.me;
  if(type==='identity'||type==='leave'||type==='offline'){
    this.pending=[];this.resetInput();this.error.set(0,0,0);this.self=null;
    if(type!=='identity')this.unlock();
    if(type==='leave'){this.engine.clear();this.audio.listen(null);ui.home()}
  }
  if(type==='roster'&&s.phase==='lobby')ui.lobby();
  if(type==='roster'&&s.phase==='over'&&l.meta)ui.over();
  if(type!=='snapshot')return;
  const phase=s.phase!==old.phase;
  if(s.phase==='lobby'){
    if(phase){this.self=null;this.unlock();this.engine.clear();ui.lobby()}
    return;
  }
  if(!me)return;
  const spawn=!this.self||(!prev?.hp&&me.hp>0)||s.round!==old.round||old.phase==='lobby';
  if(spawn){
    this.yaw=me.yaw;this.pitch=me.pitch;this.error.set(0,0,0);this.pending=[];this.previous='p1';
    this.inspectEnd=this.nextShot=this.recoverPitch=this.recoverYaw=this.ads=this.shot=this.spray=0;
    this.drawEnd=l.now()+W[me.weapon].draw;this.epoch=l.now();this.spec=0;
    if(!this.self||old.phase==='lobby'||s.round!==old.round){this.engine.clear();ui.play();this.audio.cue('start')}
  }
  if(prev?.hp>0&&me.hp<=0)this.resetInput();
  if(!spawn&&me.hp>0&&me.weapon!==prev?.weapon){
     if(prev)this.previous=prev.weapon;
     this.drawEnd=l.now()+W[me.weapon].draw;this.inspectEnd=this.spray=0;this.nextShot=this.drawEnd-30;
  }
  if(s.phase==='over'&&phase){ui.over();this.unlock();this.audio.cue('end')}
  if(s.phase==='end'&&phase)this.audio.cue('end');
  if(phase&&s.phase!=='buy'&&ui.modal==='buy')ui.back();
  this.pending=this.pending.filter(i=>i.seq>me.seq);
  const p={...me};
  if(me.hp>0&&active(s)){
    for(const input of this.pending)move(p,input,1/60,[...l.people.values()]);
  }
  if(!spawn&&this.self&&p.hp>0){
    const delta=new Vector3(this.self.x-p.x,this.self.y-p.y,this.self.z-p.z);
    if(delta.lengthSq()<.36)this.error.add(delta).clampLength(0,.23);else this.error.set(0,0,0);
  }
  this.self=p;
  p.yaw=this.yaw;p.pitch=this.pitch;
 }
 event(m){
   const l=this.link;
   if(m.type==='tip')return this.ui.toast(m.message);
   this.engine.event(m,l.id,l.now());
   if(m.type==='shot'){
     if(m.id!==l.id){
       const p=l.people.get(m.id);if(p)this.engine.fx.shoot(p,m.weapon,false);
     }
     if(m.id===l.id){
       this.audio.impacts(m.hits);const hits=m.hits.filter(h=>h.damage>0);
       if(hits.length){
         const head=hits.some(h=>h.head);
         this.ui.hit(head,hits.reduce((n,h)=>n+h.damage,0));this.audio.cue(head?'head':'hit');
       }
       return;
     }
   }
   if(m.type==='kill')this.ui.kill(m);
   if(m.type==='hurt'&&m.victim===l.id&&this.self)this.ui.damage(Math.atan2(m.x-this.self.x,this.self.z-m.z)+this.yaw);
   if(m.type==='flash'&&m.victim===l.id)this.ui.flash(m.duration);
   if(m.type==='land'&&m.id===l.id)this.land=1;
   this.audio.event(m,l.id);
 }
 tryShot(now){
  const p=this.self;
  if(!p||p.hp<=0||!active(this.link.state)||p.reload||now<this.nextShot||!this.engaged||!this.locked)return;
  const w=W[p.weapon];
  if(!p.inv[p.weapon]?.ammo||w.slot===5||this.fired&&!w.auto)return;
  if(now-this.shot>Math.max(300,w.delay*1.6))this.spray=0;
  this.fired=true;this.shot=now;this.nextShot=now+w.delay-2;
  this.roll=(Math.random()-.5)*2;
  const [x,y]=recoil(p.weapon,this.spray++);
  this.impulse=[x,y];this.audio.event({type:'shot',id:p.id,x:p.x,y:p.y,z:p.z,weapon:p.weapon},p.id);
  this.engine.fx.shoot(p,p.weapon,true);
 }
 step(){
  const l=this.link,p=this.self;
  if(!p||!l.online||l.state.phase==='over')return;
  const k=name=>this.keys.has(name),fire=this.trigger||this.tap;
  const input={t:'i',seq:++l.seq,x:+k('right')-k('left'),z:+k('forward')-k('back'),
    yaw:this.yaw,pitch:this.pitch,jump:k('jump')||this.queuedJump,walk:k('walk'),crouch:k('crouch'),use:k('use'),fire,ads:this.aim,at:Math.round(l.now())};
  this.strafe=input.x;this.tap=this.queuedJump=false;
  if(fire)this.tryShot(l.now());else this.fired=false;
  l.send(input);
  if(this.impulse){
   const [x,y]=this.impulse;
   this.yaw+=x;this.pitch=Math.min(this.pitch+y,1.56);this.recoverYaw+=x;this.recoverPitch+=y;
   this.impulse=null;
  }
  if(!active(l.state)||p.hp<=0)return;
  this.pending.push(input);if(this.pending.length>45)this.pending.shift();
  move(p,input,1/60,[...l.people.values()]);
 }
 frame(dt){
  const p=this.self;
  this.acc=Math.min(.13,this.acc+dt);
  while(this.acc>=1/60){this.acc-=1/60;this.step()}
  const decay=Math.exp(-dt*14);
  this.swayX*=decay;this.swayY*=decay;this.land*=decay;this.roll*=decay;this.error.multiplyScalar(decay);
  if(p){
    this.ads=MathUtils.damp(this.ads,+(this.aim&&!p.reload&&W[p.weapon].slot<3),23,dt);
    if(this.link.now()-this.shot>170){
     this.pitch=clamp(this.pitch-this.recoverPitch*(1-decay),-1.56,1.56);this.yaw-=this.recoverYaw*(1-decay);
     this.recoverPitch*=decay;this.recoverYaw*=decay;
    }
    p.pitch=this.pitch;p.yaw=this.yaw;this.audio.listen(this.watching||p);
  }
 }
}

