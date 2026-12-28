// Optional manual regression for a local game page. No gameplay state or networking needed.
import * as T from 'three'
import {createOperator} from './operator.js'
import {createViewmodel} from './armory.js'
import {specs} from './meshArsenal.js'

export function auditModels(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
  renderer.setSize(1280,720)
  const cam=new T.PerspectiveCamera(58,1280/720,.01,150),s=new T.Scene()
  const light=new T.DirectionalLight(0xffedd1,2.5)
  light.position.set(-3,6,-3)
  s.add(new T.HemisphereLight(0xddeeff,0xffdabf,1.6),light)
  const a=createViewmodel()
  s.add(a.root)
  const actors=[createOperator(0),createOperator(1)]
  for(const op of actors)s.add(op.root)
  const geometries=new Set()
  let checks=0,views=0,renders=0
  const visualModelCounts={}
  function validate(root){
    root.updateMatrixWorld(true)
    root.traverseVisible(obj=>{
      if(!obj.matrixWorld.elements.every(Number.isFinite))throw Error('Transform invalid '+obj.type)
      if(obj.isSkinnedMesh){
        obj.skeleton.update()
        if(!obj.skeleton.boneMatrices.every(Number.isFinite))throw Error('Bone invalid')
      }
      const g=obj.geometry
      if(!g||geometries.has(g))return
      if(!g.index.array.every(idx=>idx>=0&&idx<g.attributes.position.count))throw Error('Index out of bounds')
      for(let [name,attr]of Object.entries(g.attributes))if(!attr.array.every(Number.isFinite))throw Error('Attribute invalid '+name)
      geometries.add(g)
    })
    checks++
  }
  try {
    for(const weapon of Object.keys(specs)){
      for(let i=0;i<90;i++){
        const state={time:i/60,dt:1/60,weapon,ads:i<16?i/15:0,reload:i/90,move:Math.sin(i*0.03)**2,strafe:Math.sin(i*.12),
          forward:Math.cos(i*.12),inspect:i>55? (i-55)/35 : 0,kick:i%17===1?1:0,fire:i%21===0?.9:0,grounded:i<39||i>63,
          crouch:i>=24&&i<52,land:i===64?.9:0,vy:i>38&&i<63?Math.sin((i-38)/25*Math.PI):0,pitch:Math.sin(i*.09)*1.51,
          menu:i%13===1,dead:i>=78?(i-78)/11:0,quality:i%4,distance:i%10===0?25:8,draw:i<9?i/9:0}
        a.update(state);validate(a.root)
        for(const o of actors){o.update(state);validate(o.root)}
        views++
      }
      a.update({weapon});a.root.visible=true
      for(const o of actors)o.root.visible=false
      renderer.render(s,cam);renders++
      if(weapon==='r1'){
        const measure=()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})
        visualModelCounts.first=measure()
        a.root.visible=false
        const hero=actors[1];hero.root.visible=true
        cam.position.set(-.4,1.35,-2.25);cam.lookAt(0,.93,0)
        for(const [name,settings]of Object.entries({near:{distance:5},far:{distance:30},menu:{menu:true}})){
          hero.update({weapon,...settings});renderer.render(s,cam);renders++
          visualModelCounts[name]=measure()
        }
        cam.position.set(0,0,0);cam.rotation.set(0,0,0)
      }
      for(const o of actors)o.root.visible=true
    }
    return {renderer:renderer.getContext().getParameter(renderer.getContext().VERSION),weapons:Object.keys(specs).length,views,checks,geometries:geometries.size,renders,visualModelCounts}
  } finally {
    for(const actor of actors)actor.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
