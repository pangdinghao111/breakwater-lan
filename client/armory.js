import * as T from 'three'
import {cached,group,pi,V,X,Z,printed,sat,lerp,smooth} from './meshKit.js'
import {createGun,specs} from './meshArsenal.js'
import {sleeve,gloves} from './meshHands.js'

const armAxis=V(0,1,0),armDir=V(),wrist=V(),support=V(),goal=V(),inverse=new T.Quaternion(),elbow=V()
function attachArm(arm,hand,point,end){
  wrist.copy(point).applyQuaternion(hand.quaternion).add(hand.position)
  arm.position.copy(wrist)
  armDir.subVectors(wrist,end)
  arm.scale.y=Math.max(.75,armDir.length()/.385)
  arm.quaternion.setFromUnitVectors(armAxis,armDir.normalize())
}
function flash(){
  return cached('muzzleFlash',m=>{
    const mat=printed('flame',(ctx,w,h)=>{
      const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2)
      g.addColorStop(0,'white');g.addColorStop(.2,'#fffcd0');g.addColorStop(.32,'#ffc850');g.addColorStop(.56,'#ff74149d');g.addColorStop(1,'#bd521100')
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    },128,128)
    mat.transparent=true;mat.blending=T.AdditiveBlending;mat.depthWrite=false;mat.alphaTest=.01;mat.toneMapped=false
    m.label(mat,0,0,-.006,.14,.14)
    for(let i=0;i<6;i++){
      let a=i*pi/3
      m.label(mat,Math.cos(a)*.043,Math.sin(a)*.043,-.013,i%2?.23:.14,.022,[0,0,a])
    }
    m.label(mat,0,0,-.066,.21,.064,[0,pi/2,0])
    m.label(mat,0,0,-.066,.065,.19,X)
  })
}
export function createViewmodel(){
  const root=group(),pivot=group(root),muzzle=group(pivot)
  const fire=flash();muzzle.add(fire);fire.visible=false
  const right=group(pivot),hold=gloves(false,false),throwGrip=gloves(false,false,true,'throw'),carry=gloves(false,false,true,'device'),handle=gloves(false,false,true,'knife'),left=group(pivot),cupped=gloves(true,true),fist=gloves(true,false)
  const ra=sleeve(false),la=sleeve(true)
  const ready=gloves(true,false,true,'ready'),palm=gloves(true,false,true,'palm'),device=gloves(true,false,true,'device')
  left.add(cupped,fist,ready,palm,device);right.add(hold,throwGrip,carry,handle);pivot.add(la,ra)
  const library=new Map()
  let gun=null,key='',clock=0,stride=0
  function update(s){
    const id=specs[s.weapon]?s.weapon:'r1'
    if(id!==key){
      if(gun)gun.root.removeFromParent()
      if(!library.has(id))library.set(id,createGun(id))
      gun=library.get(id);key=id;pivot.add(gun.root)
      muzzle.position.copy(gun.muzzle.position)
    }
    const def=gun.s
    const {dt=.016,time=0,move=0,walk=false,land=0,swayX=0,swayY=0,kick=0,fire:shot=0,reload=0,draw=0,inspect=0,vy=0}=s
    const ads=def.sight?s.ads||0:0,hip=1-ads
    const p=def.pistol,bomb=def.device,hands=!def.length,knife=def.melee
    clock+=dt*(walk?7.3:10.8)
    stride=lerp(stride,s.grounded===false?0:move,Math.min(1,dt*14))
    const sway=stride*(walk?.5:1)*hip
    const up=Math.sin(2*clock)*.005*sway+.0019*Math.sin(time*2.07)*hip
    const side=Math.cos(clock)*.009*sway+Math.sin(time*1.4)*.0015*hip
    const load=smooth(0,.2,reload)*smooth(.98,.78,reload)
    const look=smooth(.01,.22,inspect)*smooth(.99,.73,inspect)
    const pull=draw>0?1-smooth(0,.86,draw):0
    const twist=look*(1.08-.59*smooth(.38,.68,inspect))
    const jump=sat(Math.abs(vy)*.12),recoil=kick*(ads?.42:1),slash=knife?Math.sin(Math.PI*sat(kick)):0
    const bob=up-.024*land-.007*jump-.016*swayY*hip
    const restX=bomb?0:p?.115:hands?.163:.156,restY=bomb?-.171:p?-.121:hands?-.114:-.177,restZ=bomb?-.431:p?-.525:hands?-.46:-.412
    pivot.position.set(hip*restX+side+.018*swayX*hip+.024*load-.114*look-.04*pull-.25*slash,
      lerp(restY,-(def.sight||.1),ads)+bob+.008*recoil+.066*load+.073*look-.19*pull+.07*slash,
      lerp(restZ,p?-.50:-.386,ads)+.043*recoil-.075*load-.161*look+.089*pull-.17*slash)
    pivot.rotation.set((bomb?.54:knife?-.78:def.thrown?-.15:.026)*hip+.06*recoil+.11*load+.12*look-.45*pull-.1*land-.022*swayY-.18*slash,
      (hands?.16:.126)*hip+.01*swayX+.21*load+twist+.33*slash,
      -.01*hip-.023*(s.strafe||0)*hip+.016*swayX-.69*load-.4*look+.38*pull+.008*Math.sin(clock)*sway+.63*slash,'YXZ')
    const grab=smooth(.045,.212,reload)*smooth(.678,.60,reload)
    const out=smooth(.205,.36,reload)*smooth(.57,.424,reload)
    const bolt=smooth(.60,.736,reload)*smooth(.934,.84,reload)
    const pullBolt=smooth(.733,.793,reload)*smooth(.85,.797,reload)
    const mag=gun.mag
    mag.position.set(-.057*out,(p?-.057:-.056)-out*(p?.241:.244),-(def.mag||0)+out*.041)
    mag.rotation.set(-.1*out,-.31*out,.18*out)
    gun.slide.position.z=.064*pullBolt+.042*shot
    right.position.set(bomb?.093:0,bomb?.006:0,bomb?-.046:0)
    right.rotation.set(bomb?.041:0,0,0)
    hold.visible=!(bomb||def.thrown||knife);handle.visible=!!knife;throwGrip.visible=!!def.thrown;carry.visible=!!bomb
    support.set(0,0,def.length?(p?0:id==='smg'?-.206:id==='shotgun'?-.309:-.319):-.133)
    if(p)support.set(-.007,-.003,-.011)
    if(hands)support.set(bomb?-.093:-.331,bomb?.006:.033,bomb?-.046:-.107)
    goal.copy(mag.position);goal.x-=p?.029:.003;goal.z-=.034
    if(p)goal.y-=.038
    support.lerp(goal,grab)
    support.x-=.036*(Math.sin(grab*pi)+Math.sin(bolt*pi))
    support.y-=.065*Math.sin(grab*pi)
    support.lerp(goal.set(-.023,.041,(p?-.024:-.066)+gun.slide.position.z),bolt)
    left.position.copy(support)
    left.rotation.set(.16*grab-.18*bolt+(bomb?.041:knife?.71:def.thrown?.04:0),-.1*grab-.19*bolt+(hands&&!bomb?-.64:0),.12*grab)
    device.visible=!!bomb;ready.visible=!!(hands&&!bomb);fist.visible=grab>.42
    palm.visible=!!(p&&!fist.visible);cupped.visible=!(hands||p||fist.visible)
    inverse.copy(pivot.quaternion).invert()
    attachArm(ra,right,goal.set(.031,-.116,.089),elbow.set(.37,-.50,-.08).sub(pivot.position).applyQuaternion(inverse))
    attachArm(la,left,!cupped.visible?goal.set(-.031,-.116,.088):goal.set(-.052,-.055,.069),elbow.set(-.40,-.50,-.055).sub(pivot.position).applyQuaternion(inverse))
    la.rotateY(.82);la.tick(time)
    fire.visible=!!(def.length&&shot>.17)
    if(fire.visible){fire.rotation.z=time*111;fire.scale.setScalar((p?.74:1.08)*Math.sqrt(shot))}
  }
  update({})
  return {root,muzzle,update}
}

