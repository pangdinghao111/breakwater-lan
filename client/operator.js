// Third-person rig. An identity bind pose lets each sculpt use local bone coordinates.
// Rigid plate and cloth weights are batched per material, not separate meshes per limb.
import * as T from 'three'
import {V,group,cached,smooth,sat,lerp,pi} from './meshKit.js'
import {createGun,specs} from './meshArsenal.js'
import {gloves} from './meshHands.js'
import * as uniform from './meshUniform.js'
import {heroRig} from './meshTailor.js'
import {fieldPart,fieldGun} from './meshField.js'

const down=V(0,-1,0),tmp=V(),axis=V(),bend=V(),joint=V()
const names=['pelvis','torso','helmet','upperArm','forearm','thigh','shin','boot','upperArm','forearm','thigh','shin','boot']
function skin(team,far){
  return cached('skeleton'+team+far,kit=>{
    for(let i=0;i<names.length;i++){
      const key=names[i],sign=i<8?-1:1,c=uniform.kitColors[team]
      const part=cached('uniform'+team+':'+i+':'+far,m=>{
        if(far)fieldPart(m,team,i,sign)
        else if(key==='upperArm')uniform.shoulder(m,c,sign)
        else if(key==='forearm')uniform.elbow(m,c,sign)
        else uniform[key](m,team,sign)
      })
      for(const mesh of part.children){
        // Merge geometry while preserving material UVs, tint and one rigid bone weight.
        const mat=mesh.material
        if(!kit.batches.has(mat))kit.batches.set(mat,{v:[],n:[],u:[],c:[],i:[],weights:[],bones:[]})
        const dst=kit.batches.get(mat),g=mesh.geometry,base=dst.v.length/3
        const {position,normal,color,uv}=g.attributes
        for(let k=0;k<position.count;k++){
          dst.v.push(position.getX(k),position.getY(k),position.getZ(k))
          dst.n.push(normal.getX(k),normal.getY(k),normal.getZ(k))
          dst.c.push(color.getX(k),color.getY(k),color.getZ(k))
          dst.u.push(uv.getX(k),uv.getY(k))
          dst.weights.push(1,0,0,0);dst.bones.push(i,0,0,0)
        }
        for(let j=0;j<g.index.count;j++)dst.i.push(base+g.index.getX(j))
      }
    }
  })
}
function buildRig(root,team){
  const bones=names.map((n,i)=>{const bone=new T.Bone();bone.name=n+(i<=2?'':i<8?'.L':'.R');return bone})
  const pelvis=bones[0]
  root.add(pelvis);pelvis.add(...bones.slice(1))
  const rig=new T.Skeleton(bones)
  for(const far of [false,true])for(const part of skin(team,far).children){
    const mesh=new T.SkinnedMesh(part.geometry,part.material)
    mesh.bind(rig,new T.Matrix4())
    mesh.boundingSphere=new T.Sphere(V(0,.92,0),1.35)
    mesh.castShadow=part.castShadow;mesh.receiveShadow=true
    mesh.userData.far=far;mesh.visible=!far
    root.add(mesh)
  }
  return rig
}
// Closed-form two-link solve in pelvis space. The pole steers the knee or elbow.
function link(a,b,start,end,pole,L,R){
  axis.subVectors(end,start)
  const span=Math.max(.0001,axis.length())
  axis.multiplyScalar(1/span)
  const along=Math.min(span,(L*L-R*R+span*span)/(2*span))
  bend.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize()
  joint.copy(start).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(.00005,L*L-along*along)))
  a.position.copy(start);b.position.copy(joint)
  a.quaternion.setFromUnitVectors(down,tmp.subVectors(joint,start).normalize())
  b.quaternion.setFromUnitVectors(down,tmp.subVectors(end,joint).normalize())
  a.scale.y=start.distanceTo(joint)/L
  b.scale.y=end.distanceTo(joint)/R
}
export function createOperator(team=0){
  const root=group(),body=group(root)
  const rig=buildRig(body,team?1:0),[hips,chest,head]=rig.bones
  const aim=group(hips),gunMount=group(aim)
  const right=gloves(false,false,true),support=group(gunMount),open=gloves(true,true,true),fist=gloves(true,false,false)
  support.add(open,fist);gunMount.add(right)
  const limp=[gloves(true,false,false,'ready'),gloves(false,false,false)]
  hips.add(...limp)
  let details
  const library=new Map(),start=V(),end=V(),pole=V()
  const blast=cached('shot',m=>{
    m.egg(0xffedaa,0,0,-.037,.088,.088,.212,'lamp',null,8)
    for(let i=0;i<4;i++)m.egg(0xffbd54,0,0,-.033,.025,.155,.037,'lamp',[.35,0,i*pi/4],8)
  })
  let gun=null,id=null,cycle=0,amount=0,duck=0,air=0,far=false
  function update(s){
    let weapon=specs[s.weapon]?s.weapon:'r1'
    const threshold=[10,14,18,24][s.quality??2]??18
    const nextFar=!s.menu&&(s.distance||0)>threshold+(far?-1:1)
    if(nextFar!==far){
      far=nextFar
      for(const child of body.children)if(child.isSkinnedMesh)child.visible=child.userData.far===far
    }
    if(s.menu&&!details)details=heroRig(rig,uniform.kitColors[team?1:0])
    if(details)for(const item of details)item.visible=!!s.menu
    const modelKey=s.menu?'menu-'+weapon:weapon
    if(modelKey!==gun?.key){
      if(gun){gun.root.removeFromParent();gun.field.removeFromParent()}
      if(!library.has(modelKey))library.set(modelKey,{key:modelKey,...createGun(weapon,!!s.menu),field:fieldGun(weapon,specs[weapon])})
      gun=library.get(modelKey);id=weapon;gunMount.add(gun.root,gun.field);gunMount.add(blast);blast.position.copy(gun.muzzle.position)
    }
    gun.root.visible=right.visible=support.visible=!far;gun.field.visible=far
    const {time=0,dt=.016,grounded=true,strafe=0,forward=0,move=0,walk=false,crouch=false,land=0,hurt=0,
      pitch=0,dead=0,menu=false,fire=0,kick=0,reload=0,ads=0,draw=0}=s
    const f=Math.min(1,dt*16)
    duck=lerp(duck,crouch?1:0,f);air=lerp(air,grounded?0:1,f)
    amount=lerp(amount,move*(1-air),f);cycle+=dt*(walk?7.4:10.5)*(forward<-.2?-1:1)
    const g=gun.s,load=smooth(.04,.2,reload)*smooth(.94,.67,reload),extract=smooth(.19,.34,reload)*smooth(.588,.434,reload)
    const death=smooth(0,.95,dead),breathe=.004*Math.sin(time*2.03),bob=Math.sin(cycle*2)*.021*amount
    const lean=.09+.27*duck+.10*amount+.06*land-.13*hurt
    const height=.892-.477*duck+bob-.043*amount-.07*land
    const drawWeight=draw?1-smooth(.02,.84,draw):0
    const angle=menu?-.46+.017*Math.sin(time*1.6):T.MathUtils.clamp(pitch,-1.14,1.12)*.91
    const turn=menu?.06:-.29,lower=menu?0:smooth(.12,1,-angle),raise=menu?0:smooth(.16,1,angle)
    body.rotation.set(-death*1.51,0,.21*Math.sin(death*pi))
    body.position.set(0,.194*death,.87*death)
    hips.position.set(-.015*strafe,height,.05*duck)
    chest.position.set(0,.112+breathe,0)
    chest.rotation.set(-lean+.1*angle,turn+.045*Math.sin(cycle)*amount,.063*strafe+.11*hurt,'ZXY')
    head.position.set(menu?-.018:.015,.725+breathe-lean*.098-(menu?.043:0)+.018*lower,-.048-.12*lean-.028*lower)
    head.rotation.set(.77*angle+(menu?.28:0)+.14*hurt,menu?.63+.105*Math.sin(time*.68):.07*strafe,(menu?.044:0)-.14*hurt)
    aim.position.set(menu?.245:.106+.062*raise+.058*lower,(menu?.54:.493)-.057*duck+breathe+.018*lower-.054*raise,menu?-.194:.008-.267*lower-.112*raise)
    aim.rotation.set(angle+.055*kick-.1*load-.42*drawWeight-.31*death,menu?1.01+.022*Math.sin(time*.9):.039+.41*load,.021-.49*load+.08*hurt,'YXZ')
    gunMount.visible=death<.42
    gunMount.position.set(0,menu?.012:.053+.04*ads,(g.pistol?-.441:-.281)+.03*kick)
    gunMount.rotation.set(g.melee?-.76:0,0,menu?-.17:0)
    gun.mag.position.y=(g.pistol?-.057:-.056)-extract*.193
    gun.slide.position.z=fire*.034+smooth(.7,.79,reload)*smooth(.89,.79,reload)*.057
    blast.visible=!!(g.length&&fire>.13);blast.scale.setScalar(Math.max(.5,fire))
    right.position.set(g.device?.081:0,g.device?.015:0,g.device?-.034:0)
    support.position.set(0,0,id==='smg'?-.186:-.255)
    if(g.pistol)support.position.set(-.026,-.019,.006)
    if(!g.length)support.position.set(g.device?-.077:-.25,g.device?.014:-.088,g.device?-.04:-.105)
    support.position.lerp(tmp.set(-.01,gun.mag.position.y,-(g.mag||0)-.03),load)
    fist.visible=!!(g.pistol||!g.length||load>.4);open.visible=!fist.visible
    for(let j=0;j<2;j++){
      const sign=j===0?-1:1,u=j===0?3:8,upper=rig.bones[u],lower=rig.bones[u+1],thigh=rig.bones[u+2],shin=rig.bones[u+3],foot=rig.bones[u+4]
      start.set(sign*.202,.356,0).applyQuaternion(chest.quaternion).add(chest.position)
      if(j)end.set(.029,-.111,.083).add(right.position)
      else end.set(-.044,fist.visible?-.116:-.057,.082).add(support.position)
      end.applyQuaternion(gunMount.quaternion).add(gunMount.position).applyQuaternion(aim.quaternion).add(aim.position)
      end.lerp(tmp.set(.429*sign,.107,-.113+.067*sign),death)
      pole.set(.51*sign,-1,.28)
      link(upper,lower,start,end,pole,.3,.266)
      limp[j].visible=death>=.42&&!far
      if(limp[j].visible){limp[j].rotation.set(1.53,.4*sign,.19*sign);limp[j].position.copy(end).add(tmp.set(-.029*sign,-.063,.097))}
      const step=sign*Math.sin(cycle)*amount*(walk?.23:.312)*(1-.54*duck),lift=Math.max(0,sign*Math.cos(cycle))*amount
      start.set(sign*.096,-.012,0)
      end.set(sign*(.166+.061*duck)+step*strafe,.103-height+.109*lift+air*(j?.166:.076),.091*sign-step*(Math.abs(forward)>0?Math.abs(forward):Math.abs(strafe)>0?0:1)-.063*duck+.047*air)
      pole.set(sign*(.18+.21*duck),0,-1)
      link(thigh,shin,start,end,pole,.409,.393)
      foot.position.copy(end);foot.rotation.set(-.27*lift-.26*air,-sign*.22+.15*strafe,0)
    }
  }
  update({})
  return {root,update,dispose(){root.removeFromParent();rig.dispose()}}
}

