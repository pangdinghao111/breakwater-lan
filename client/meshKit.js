// Original hard-surface and cloth tools. Static sub-assemblies are batched by shader.
// Meter units. Weapons are drawn looking down -Z in both camera spaces.
import * as T from 'three'
const cache = new Map(), resources = new Set(), materials = new Map()
export const pi = Math.PI, X = [pi/2,0,0], Z = [0,0,pi/2], V = (x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const sat = x=>Math.max(0, Math.min(1,x)), lerp=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){let t=sat((x-a)/(b-a));return t*t*(3-2*t)}
export function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);if(parent)parent.add(g);return g}
export function keep(resource){resources.add(resource);return resource}
export function disposeModels(){for(const r of resources)r.dispose(); resources.clear();cache.clear();materials.clear()}
export function printed(key,paint,w=512,h=256){
  if(materials.has(key))return materials.get(key)
  const c=document.createElement('canvas');c.width=w;c.height=h
  paint(c.getContext('2d'),w,h)
  const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const m=keep(new T.MeshBasicMaterial({map:t,alphaTest:.35,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetUnits:-1,polygonOffsetFactor:-1}))
  materials.set(key,m);return m
}
function getMaterial(kind){
  if(kind?.isMaterial)return kind
  if(materials.has(kind))return materials.get(kind)
  const opt={roughness:.55,metalness:.04,vertexColors:true}
  const cloth=['fabric','weave','camo'].includes(kind)
  const hard=['steel','alloy','paint'].includes(kind)
  if(cloth||hard){
    let r=3371; const rnd=()=>((r=Math.imul(16807,r)>>>0)/4294967296)
    const c=document.createElement('canvas');c.width=c.height=512
    const ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height),data=img.data
    for(let v=0,i=0;v<512;v++)for(let u=0;u<512;u++,i+=4){
      const weave=cloth?(Math.sin(pi*(v+u)/2)*Math.cos(pi*(u-v)/4)*27-16):0
      const shade=221+weave+(rnd()-.5)*(cloth?60:40)+(Math.sin(u*.1+v*.02)+Math.sin(v*.13-u*.04))*4
      data[i]=data[i+1]=data[i+2]=shade;data[i+3]=255
    }
    ctx.putImageData(img,0,0)
    if(hard){
      for(let i=0;i<950;i++){
        const x=rnd()*512,y=rnd()*512;ctx.strokeStyle=rnd()<.5?'#fff8':'#25232163';ctx.lineWidth=.3+rnd()*.85
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(rnd()-.5)*24,y+(rnd()-.5)*13);ctx.stroke()
      }
    } else if(kind==='camo'){
      for(let i=0;i<160;i++){
        ctx.fillStyle=['#322d2067','#17181369','#fff9d33e','#090d082e'][i%4]
        let u=rnd()*512,v=rnd()*512
        for(let j=0;j<12;j++){
          u+=Math.round(rnd()*4-1.6)*6;v+=Math.round(rnd()*4-2)*6
          for(let x=-512;x<=512;x+=512)for(let y=-512;y<=512;y+=512)ctx.fillRect(u+x,v+y,12+6*Math.floor(rnd()*3),6+6*Math.floor(rnd()*3))
        }
      }
    } else {
      ctx.fillStyle='#17150d22'
      for(let i=0;i<512;i+=32){ctx.fillRect(0,i,512,2);ctx.fillRect(i,0,2,512)}
    }
    const tex=keep(new T.CanvasTexture(c));tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4
    Object.assign(opt,{map:tex,bumpMap:tex,bumpScale:cloth?.00032:.00012,metalness:cloth?0:kind==='steel'?.75:kind==='paint'?.25:.47,roughness:cloth?.85:kind==='steel'?.38:.55,...(cloth?{}:{roughnessMap:tex})})
  }
  if(kind==='glass')Object.assign(opt,{roughness:.09,metalness:.56,transparent:true,opacity:.24,depthWrite:false})
  if(kind==='visor')Object.assign(opt,{roughness:.12,metalness:.66})
  const m=keep(kind==='lamp'?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):new T.MeshStandardMaterial(opt))
  materials.set(kind,m);return m
}
export function cached(key,make){
  if(!cache.has(key)){
    const m=new Kit();make(m);cache.set(key,m.finish())
  }
  return cache.get(key).clone()
}
const Yaxis=V(0,1,0)
export class Kit{
  batches=new Map()
  add(geo,c=0x989789,k='poly',x=0,y=0,z=0,rot=null,wear=false){
    if(rot?.isQuaternion)geo.applyQuaternion(rot)
    else if(rot)geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...rot)))
    geo.translate(x,y,z)
    const mat=getMaterial(k)
    let b=this.batches.get(mat)
    if(!b){b={v:[],n:[],c:[],u:[],i:[]};this.batches.set(mat,b)}
    const {position:p,normal:n,uv:u,edge:e,atlas:tex,shade:shade}=geo.attributes,base=b.v.length/3
    const col=new T.Color(c)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),h=p.getY(i),d=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
      b.v.push(a,h,d);b.n.push(nx,ny,nz)
      let w=wear&&e?e.getX(i)*(.6+.4*Math.sin(720*a+512*h+882*d)):0
      const light=shade?shade.getX(i):1
      b.c.push(col.r*light+w,col.g*light+w,col.b*light+w)
      if(tex)b.u.push(tex.getX(i),tex.getY(i))
      else if(k?.isMaterial)b.u.push(u.getX(i),u.getY(i))
      else {
        const scale=k==='camo'?2.65:k==='fabric'?5:9
        b.u.push((d+a*.83+h*.13)*scale,(h+d*.31-a*.63)*scale)
      }
    }
    for(let i=0;i<(geo.index?.count||p.count);i++)b.i.push(base+(geo.index?geo.index.getX(i):i))
    geo.dispose()
  }
  // Re-space a segmented box into three strips and wrap the edge vertices around the bevel.
  box(c,x,y,z,w,h,d,r=.002,k='poly',rot=null){
    r=Math.min(r,w*.49,h*.49,d*.49)
    const g=r?new T.BoxGeometry(1,1,1,3,3,3):new T.BoxGeometry(w,h,d)
    if(r){
      const p=g.attributes.position,n=g.attributes.normal,edges=new Float32Array(p.count)
      const f=(q,t)=>Math.sign(q)*(t*.5-(Math.abs(q)>.4?0:r))
      for(let i=0;i<p.count;i++){
        const a=p.getX(i),b=p.getY(i),e=p.getZ(i),s=V(Math.round(a*1.5),Math.round(b*1.5),Math.round(e*1.5))
        if(s.lengthSq()>1&&['alloy','paint','steel'].includes(k))edges[i]=.065
        s.normalize()
        p.setXYZ(i,f(a,w)-r*Math.sign(a)+r*(s.x||Math.sign(a)),f(b,h)-r*Math.sign(b)+r*(s.y||Math.sign(b)),f(e,d)-r*Math.sign(e)+r*(s.z||Math.sign(e)))
        n.setXYZ(i,s.x,s.y,s.z)
      }
      g.setAttribute('edge',new T.BufferAttribute(edges,1))
    }
    this.add(g,c,k,x,y,z,rot,true)
  }
  tube(c,x,y,z,rt,rb,h,rot=null,k='poly',n=16){this.add(new T.CylinderGeometry(rt,rb,h,n),c,k,x,y,z,rot)}
  ring(c,x,y,z,r,t,rot=null,k='poly',n=24){this.add(new T.TorusGeometry(r,t,6,n),c,k,x,y,z,rot)}
  egg(c,x,y,z,w,h,d,k='poly',rot=null,n=14){
    this.add(new T.SphereGeometry(1,n,Math.max(6,n>>1)).scale(w*.5,h*.5,d*.5),c,k,x,y,z,rot)
  }
  rod(c,a,b,r,k='poly',r2=r,n=10){
    const mid=V().addVectors(a,b).multiplyScalar(.5),dir=V().subVectors(b,a)
    this.tube(c,...mid.toArray(),r2,r,dir.length(),new T.Quaternion().setFromUnitVectors(Yaxis,dir.normalize()),k,n)
  }
  // Lathed asymmetric rings, from low to high. Each section [height, xRadius, zRadius, xOffset, zOffset].
  shell(c,sections,k='fabric',n=18,rot=null,origin=[0,0,0],p=1){
    const g=new T.BufferGeometry(),v=[],index=[],uv=[],shade=[]
    const stride=n+1,scale=k==='camo'?2.7:k==='fabric'?5:9,rad=sections.reduce((s,r)=>s+r[1]+r[2],0)/(2*sections.length)
    const curve=t=>Math.sign(t)*Math.pow(Math.abs(t),p)
    for(let j=0;j<sections.length;j++)for(let i=0;i<=n;i++){
      const [y,x,z,dx=0,dz=0]=sections[j],theta=2*pi*i/n
      v.push(dx+x*curve(Math.cos(theta)),y,dz+z*curve(Math.sin(theta)))
      uv.push(theta*rad*scale,y*scale)
      shade.push(k==='camo'?Math.max(.38,sat(.8+21*(x-rad))):1)
      const a=j*stride+i,b=a+1
      if(j&&i<n)index.push(a-stride,a,b,b,b-stride,a-stride)
      if(i>1&&j===0&&i<n)index.push(0,i-1,i)
      if(i>1&&j===sections.length-1&&i<n)index.push(j*stride,a,a-1)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(index);g.computeVertexNormals()
    g.setAttribute('atlas',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
    for(let i=0;i<sections.length*stride;i+=stride){
      const norm=g.attributes.normal,normal=V().fromBufferAttribute(norm,i).add(V().fromBufferAttribute(norm,i+n)).normalize()
      norm.setXYZ(i,normal.x,normal.y,normal.z);norm.setXYZ(i+n,normal.x,normal.y,normal.z)
    }
    this.add(g,c,k,...origin,rot)
  }
  label(mat,x,y,z,w,h,rot=null){this.add(new T.PlaneGeometry(w,h),0xffffff,mat,x,y,z,rot)}
  finish(){
    const out=group()
    for(const [mat,b] of this.batches){
      const geo=keep(new T.BufferGeometry())
      for(const [attr,buf,stride] of [['position',b.v,3],['normal',b.n,3],['color',b.c,3],['uv',b.u,2]])geo.setAttribute(attr,new T.Float32BufferAttribute(buf,stride))
      if(b.bones){
        geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.bones,4))
        geo.setAttribute('skinWeight',new T.Float32BufferAttribute(b.weights,4))
      }
      geo.setIndex(b.i);geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,mat);mesh.castShadow=!mat.transparent&&!mat.isMeshBasicMaterial;mesh.receiveShadow=true;out.add(mesh)
    }
    this.batches.clear();return out
  }
}

