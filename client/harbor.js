// Procedural port architecture. UV dimensions are in metres. Static triangles
// are batched by material and neighbourhood, retaining coarse frustum culling.
import * as T from 'three';
import {boxes,gates,sites} from '../shared/map.js';

const TAU=Math.PI*2, PI=Math.PI, sin=Math.sin, cos=Math.cos;
const white=0xffffff, ink=0x303431, brass=0xba8741, trim=0xf3ddbd, rust=0xaf5132;
const palette=[0xffefd1,0xefa86c,0xf6d69a,0xb3d1c6,0xd98b72];
const woods=[0x346875,0x557960,0x38595b,0x7e4531];
const vector=(v,w,k=1)=>[v[0]+k*w[0],v[1]+k*w[1],v[2]+k*w[2]];
const unit=v=>{const len=Math.hypot(...v)||1;return v.map(n=>n/len)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function buildHarbor(scene,quality=2) {
  const group=new T.Group(); group.name='Porto Lume';scene.add(group);
  let seed=8741;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const loader=new T.TextureLoader(),cache={},mats={},batches=new Map(),scales={};
  function tex(key,color=false) {
    if(cache[key])return cache[key];
    const t=loader.load('/assets/harbor/'+key+'.webp');
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=[1,2,4,8][quality]||2;
    if(color)t.colorSpace=T.SRGBColorSpace;
    return cache[key]=t;
  }
  const std=(opt={})=>new T.MeshStandardMaterial({roughness:.85,vertexColors:true,...opt});
  const simple=quality===0?(opt={})=>new T.MeshLambertMaterial({vertexColors:true,...opt}):std;
  for(const [key,k,n] of [['road',3.85,.82],['rock',3.08,.79],['lime',4.1,.7],['tile',2.7,.68],['board',1.9,.66]]){
    const opt={map:tex(key,true),roughness:1};
    if(quality>0 || key==='road'){
      opt.normalMap=tex(key+'-n');opt.normalScale=new T.Vector2(n,n);
    }
    if(quality>0){
      opt.aoMap=opt.roughnessMap=tex(key+'-arm'); opt.aoMapIntensity=.91;
    }
    if(key==='road'){
      opt.aoMap=tex('contact');opt.aoMap.channel=1;opt.aoMapIntensity=1;
    }
    mats[key]=std(opt);scales[key]=k;
  }
  // Darken the indirect contact zone and the grazing sun in masonry joints.
  mats.road.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb *= mix(.24,1.,texture2D(aoMap,vAoMapUv).r);');
  };
  mats.enamel=std({map:tex('enamel',true),metalness:.29,roughness:.62});
  scales.enamel=1.7;
  mats.fabric=std({map:tex('canvas',true),roughness:.94});
  mats.flat=simple();mats.steel=quality===0?simple({color:0xe0dde2}):std({metalness:.46,roughness:.52});
  mats.glass=std({metalness:.62,roughness:.17});
  mats.sign=simple({map:tex('port',true),alphaTest:.46,side:T.DoubleSide});
  mats.wear=simple({map:tex('wear',true),transparent:true,depthWrite:false,alphaTest:.014});
  mats.grime=simple({map:tex('port',true),transparent:true,depthWrite:false,opacity:.61});
  mats.light=new T.MeshBasicMaterial({vertexColors:true});
  mats.distant=new T.MeshLambertMaterial({vertexColors:true});
  mats.cliff=new T.MeshLambertMaterial({map:tex('coast',true),vertexColors:true});
  mats.cliff.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',
      '#include <fog_fragment>\n \n#ifdef USE_FOG\n gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.69,.76,.83),smoothstep(48.,166.,vFogDepth)*.85);\n#endif\n');
  };
  mats.water=std({metalness:.41,roughness:.17,normalMap:tex('tide'),normalScale:new T.Vector2(.58,.8)});
  scales.water=12;

  let ox=0,oz=0,cs=1,sn=0,zone=0;
  function frame(x=0,z=0,a=0){ox=x;oz=z;cs=cos(a);sn=sin(a)}
  function bucket(m){
    const key=m+':'+zone;
    if(!batches.has(key))batches.set(key,{m,p:[],n:[],uv:[],c:[],i:[]});
    return batches.get(key);
  }
  const colors=new Map();
  function tint(c){if(!colors.has(c))colors.set(c,new T.Color(c));return colors.get(c)}
  function quad(a,b,c,d,m,col=white,w=1,h=1,shade=1,u=0,v=0) {
    const target=bucket(m),start=target.p.length/3;
    const N=unit(cross(vector(b,a,-1),vector(d,a,-1)));
    const K=tint(col),k=scales[m]||1;
    let i=0;
    for(const p of [a,b,c,d]){
      target.p.push(ox+p[0]*cs+p[2]*sn,p[1],oz-p[0]*sn+p[2]*cs);
      target.n.push(N[0]*cs+N[2]*sn,N[1],-N[0]*sn+N[2]*cs);
      const l=i++<2?shade:1;
      target.c.push(K.r*l,K.g*l,K.b*l);
    }
    target.uv.push(u,v,u+w/k,v,u+w/k,v+h/k,u,v+h/k);
    target.i.push(start,start+1,start+2);
    if(c!==d)target.i.push(start,start+2,start+3);
  }
  function block(x,y,z,w,h,d,m='flat',c=white,shade=1) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    const A=[l,b,f],B=[r,b,f],C=[r,t,f],D=[l,t,f],E=[l,b,k],F=[r,b,k],G=[r,t,k],H=[l,t,k];
    const u=(x+ox+oz)/3,v=b/(scales[m]||1);
    quad(A,B,C,D,m,c,w,h,shade,u,v);
    if(quality===0&&d<.12&&Math.min(w,h)<.09){
      // Omit narrow underside and end caps of fine facade trim.
      quad(F,E,H,G,m,c,w,h,shade,u,v);
      if(h>=w){quad(B,F,G,C,m,c,d,h,shade,u,v);quad(E,A,D,H,m,c,d,h,shade,u,v)}
      else quad(D,C,G,H,m,c,w,d,1,u,v);
      return;
    }
    quad(F,E,H,G,m,c,w,h,shade,u,v);
    quad(B,F,G,C,m,c,d,h,shade,u,v);quad(E,A,D,H,m,c,d,h,shade,u,v);
    quad(D,C,G,H,m,c,w,d,1,u,v);
    if(b>.04)quad(E,F,B,A,m,c,w,d,1,u,v);
  }
  function tube(a,b,r,m,c,n=7,r2=r,cap=true) {
    if(quality===0&&r<.1){n=Math.min(n,4);cap=false}
    const dir=unit(vector(b,a,-1)),e=unit(cross(dir,Math.abs(dir[1])<.9?[0,1,0]:[1,0,0])),f=cross(dir,e);
    const span=Math.hypot(...vector(b,a,-1));
    const edge=t=>vector(e.map(n=>cos(t)*n),f,sin(t));
    let U=e;
    for(let i=0;i<n;i++){
      let V=edge((i+1)*TAU/n),A=vector(a,U,r),B=vector(a,V,r),C=vector(b,V,r2),D=vector(b,U,r2);
      quad(A,B,C,D,m,c,TAU*r/n,span,.82,i/n);
      if(cap&&r2>0){
        quad(b,D,C,C,m,c);
        if(r2>.32&&dir[1]>.999){
          const uv=bucket(m).uv,side=m==='water'?3:(scales[m]||2);
          for(const [j,q] of [b,D,C,C].entries()){
            uv[uv.length-8+2*j]=q[0]/side;
            uv[uv.length-7+2*j]=q[2]/side;
          }
        }
        if(r>.25&&dir[1]>.999&&a[1]>1.45)quad(a,B,A,A,m,c);
      }
      U=V;
    }
  }
  function pole(x,y,z,r,h,m,c,n=8,r2=r){tube([x,y,z],[x,y+h,z],r,m,c,n,r2)}
  function stamp(index,a,b,c,d,col=white) {
    quad(a,b,c,d,index===15?'grime':'sign',col,.247,.247,1,.0015+(index%4)*.25,.7515-Math.floor(index/4)*.25);
  }
  function label(index,x,y,z,w,h,col) {
    stamp(index,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],col);
  }
  function cable(a,b,sag,r=.013,n=11) {
    let p=a;
    for(let i=1;i<=n;i++){
      const t=i/n;
      const q=a.map((v,j)=>v+(b[j]-v)*t-(j===1?4*sag*t*(1-t):0));
      tube(p,q,r,'flat',0x24201b,4,r,false);p=q;
    }
  }
  function emit(){
    for(const [name,b] of batches){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      if(b.m==='road'){
        const uv=[];for(let i=0;i<b.p.length;i+=3)uv.push((b.p[i]+34)/68,(34-b.p[i+2])/68);
        g.setAttribute('uv1',new T.Float32BufferAttribute(uv,2));
      }
      g.setIndex(b.i);g.computeBoundingSphere();
      const mesh=new T.Mesh(g,mats[b.m]);
      mesh.name='Porto Lume / '+name;
      mesh.castShadow=!['light','water','road','distant','grime','cliff','wear'].includes(b.m);
      mesh.receiveShadow=!['light','water','distant','cliff'].includes(b.m);
      if(b.m==='water')mesh.onBeforeRender=()=>{mats.water.normalMap.offset.x=(performance.now()*.000019)%1};
      group.add(mesh);
    }
    batches.clear();
  }

  function wallFace(b,i){
    const w=i%2?b.d:b.w,depth=i%2?b.w:b.d,t=i*PI/2;
    frame(b.x+sin(t)*depth*.5,b.z+cos(t)*depth*.5,t);
    return w;
  }
  function awning(x,y,z,w,deep,color) {
    const stripes=Math.ceil(w/.31);
    for(let i=0;i<stripes;i++){
      const l=x-w/2+w*i/stripes,r=l+w/stripes,t=y-.49;
      const c=i%2?0xfff6db:color;
      quad([l,t,z+deep],[r,t,z+deep],[r,y,z],[l,y,z],'flat',c);
      block((l+r)/2,t-.099,z+deep,w/stripes,.2,.027,'flat',c,.78);
    }
    for(const s of [-1,1]){
      const u=x+s*w*.46;
      tube([u,y-.98,z],[u,y-.51,z+deep],.025,'steel',ink,5);
    }
  }
  function acUnit(x,y){
    block(x,y,.24,.94,.55,.42,'steel',0xd2c9b0,.63);
    label(9,x-.12,y,.455,.5,.5);
    for(let i=0;i<5;i++)block(x+.27,y+.12-.045*i,.454,.19,.016,.012,'flat',0x635e55);
    tube([x+.48,y+.06,.17],[x+.65,y+.06,.13],.046,'flat',0xb5b198,6);
    tube([x+.65,y+.06,.13],[x+.65,y-.9,.13],.039,'flat',0xb5b198,6);
  }
  function balcony(x,y,w,c,ivy){
    block(x,y-.075,.37,w,.16,.91,'tile',trim);
    for(let i=0;i<=10;i++)block(x+w*(i/10-.5),y+.39,.76,.028,.78,.036,'steel',ink);
    for(const h of [.13,.67,.83])block(x,y+h,.76,w+.05,.04,.056,'steel',ink);
    for(const s of [-1,1]){
      block(x+s*w/2,y+.83,.38,.045,.047,.78,'steel',ink);
      block(x+s*w/2,y+.4,.38,.034,.8,.036,'steel',ink);
      tube([x+s*w*.32,y-.16,.65],[x+s*w*.32,y-.55,.03],.07,'tile',trim,4);
    }
    if(ivy){
      block(x+.05,y+.59,.84,w*.65,.25,.28,'flat',rust);
      label(13,x+.05,y+.26,1,w*.78,1.14);
    }
  }
  function windowBay(x,y,c,bal,ivy){
    const w=.92,h=bal?2.12:1.55;
    block(x,y+h/2,.043,w+.2,h+.18,.12,'tile',trim,.65);
    block(x,y+h/2,.11,w,h,.06,'glass',0x193039);
    block(x,y,.14,w+.34,.12,.29,'tile',trim);
    block(x,y+h+.06,.1,w+.3,.14,.22,'tile',trim);
    block(x,y+h/2,.15,.05,h,.04,'flat',c);
    block(x,y+h*.68,.15,w,.058,.036,'flat',c);
    for(const s of [-1,1]){
      const X=x+s*.715;
      block(X,y+h/2,.085,.44,h,.085,'board',c);
      block(X,y+h/2,.13,.34,h-.14,.028,'flat',c,.68);
      for(let i=1;i<10;i+=quality===0?2:1){
        const l=X-.18,r=X+.18,t=y+i*h/10;
        quad([l,t-.021,.176],[r,t-.021,.176],[r,t+.023,.144],[l,t+.023,.144],'flat',c,.52);
      }
    }
    if(bal)balcony(x,y-.05,2.04,c,ivy);
    else if(ivy){block(x,y+.14,.26,.86,.23,.28,'flat',rust);label(13,x,y-.06,.41,1.26,.88)}
    label(15,x,y-.48,.012,1.63,.99);
  }
  function door(x,w,c,metal) {
    const h=2.57;
    block(x,h*.5,.023,w+.32,h,.086,'rock',trim);
    block(x,1.225,.084,w,2.45,.063,metal?'steel':'board',metal?0x696e69:c,.66);
    if(metal){
      for(let i=1;i<23;i++)block(x,.105*i,.122,w,.018,.025,'steel',0x383d3a);
      block(x,2.45,.142,w+.18,.18,.18,'steel',0x686a5e);
      label(11,x+.3,1.5,.144,.55,.5);
    }else{
      for(const dy of [.21,1.14,2.21])block(x,dy,.14,w,.105,.065,'board',c);
      for(const dx of [-.44,0,.44])block(x+w*dx,1.21,.15,.08,2.42,.075,'board',c);
      for(const s of [-1,1]){
        block(x+s*.1,1.13,.202,.08,.24,.042,'steel',ink);
        block(x+s*.14,1.14,.234,.13,.044,.042,'steel',brass);
      }
    }
    block(x,2.62,.137,w+.48,.13,.26,'tile',trim);
  }
  function villa(b){
    const {x,y,z,w,h,d,tint:t}=b;
    frame();
    block(x,y,z,w,h,d,'lime',palette[t],.65);
    block(x,.37,z,w+.13,.74,d+.13,'rock',trim,.43);
    block(x,.77,z,w+.2,.09,d+.2,'tile',trim);
    block(x,3.12,z,w+.16,.13,d+.16,'tile',trim);
    block(x,h-.18,z,w+.25,.23,d+.25,'tile',trim,.78);
    block(x,h+.01,z,w+.52,.15,d+.52,'flat',rust);
    block(x,h+.15,z,w+.21,.14,d+.21,'tile',trim);
    block(x+w*.31,h+.68,z-d*.27,.66,1.28,.7,'lime',palette[t]);
    block(x+w*.31,h+1.28,z-d*.27,.83,.14,.87,'flat',rust);
    if(rnd()<.56&&quality>0) {
      const u=x-.31*w;
      pole(u,h,z,.035,2.04,'steel',ink,5);
      for(let k=0;k<5;k++)block(u,h+2,z+(k-2)*.19,.67-.09*k,.026,.03,'steel',ink);
      block(u,h+2,z,.028,.03,1.04,'steel',ink);
    }
    for(let i=0;i<4;i++){
      const width=wallFace(b,i),edge=width/2,c=woods[(i+t)%4];
      if(ox>27.1||ox< -28.3||Math.abs(oz)>32.25)continue;
      if(boxes.some(q=>q!==b&&q.kind==='house'&&Math.abs(q.x-ox-sn*.11)<q.w/2&&Math.abs(q.z-oz-cs*.11)<q.d/2))continue;
      const bays=Math.max(1,Math.floor(width/2.46)),stories=Math.floor((h-.18)/3);
      const treatment=Math.floor(rnd()*4);
      if(width>2.75){
        door(0,Math.min(width*.5,treatment===1?3.15:1.79),c,treatment===1);
        if(treatment===0||treatment===2)awning(0,3.29,.05,Math.min(width-.36,3.29),1.09,t%2?0xb45436:0x367977);
        else label(7,Math.min(width*.22,1.45),2.91,.027,1.03,.39);
      }
      if(width>6.01){
        label(15,-edge+1.06,1.91,.018,1.32,2.41);
        if(treatment===1||treatment===3){
          block(edge-1.03,1.42,.117,.52,.82,.24,'steel',0x7e8071,.71);
          label(8,edge-1.03,1.53,.241,.23,.25);
          for(let r=0;r<2;r++)pole(edge-1.16+r*.19,.06,.135,.035,1.01,'steel',ink,5);
        }else label(11,-edge+1.01,1.58,.033,.59,.72);
      }
      for(let j=0;j<bays;j++)for(let level=1;level<stories;level++) {
        const X=width*((j+.5)/bays-.5);
        windowBay(X,3.58+(level-1)*3.05,c,(j+level+i+t)%3===0,rnd()<.24);
      }
      if(width>5&&treatment===0)acUnit(edge-1.11,2.91);
      if(quality>0){
        pole(-edge+.21,.09,.112,.079,h-.18,'steel',0x625e52,7);
        for(let y=1.12;y<h-.33;y+=2.65)pole(-edge+.21,y,.112,.096,.085,'steel',ink,7);
        cable([-edge,3.05,.15],[edge,3.21,.15],.26,.018,6);
        label(15,-edge+.78,h-1.13,.028,1.53,1.98);
      }
    }
  }
  // Stone archivolts are extruded in wedges, with separate inset joints.
  function arch(g){
    const {x,z,r,depth:d,lintel:y,top:h}=g;
    for(const side of [0,1]){
      frame(x,z,side*PI);
      const f=d/2;
      for(let j=0;j<23;j++){
        const a=j*PI/23,b=(j+1)*PI/23;
        const p=(t,r,z=f)=>[r*cos(t),y+r*sin(t),z];
        const L=p(a,r),R=p(b,r),A=[L[0],h,f],B=[R[0],h,f];
        quad(R,L,A,B,'rock',trim);
        const uv=bucket('rock').uv;
        for(const [i,q] of [R,L,A,B].entries()){
          uv[uv.length-8+2*i]=q[0]/scales.rock;
          uv[uv.length-7+2*i]=q[1]/scales.rock;
        }
        if(!side)quad(p(a,r,-f),L,R,p(b,r,-f),'tile',trim,d,.43,.65);
        const inner=r-.023,outer=r+(j===11?.56:.385),lip=f+(j===11?.22:.14);
        const c=j===11?0xffdda4:j%3===0?0xf5e3cd:white;
        const a1=a+.002,b1=b-.002;
        quad(p(a1,inner,lip),p(a1,outer,lip),p(b1,outer,lip),p(b1,inner,lip),'tile',c,.41,.44,.92,j*.135);
        quad(p(a1,inner,f),p(a1,inner,lip),p(b1,inner,lip),p(b1,inner,f),'rock',c,.14,.46);
        quad(p(b1,outer,lip),p(a1,outer,lip),p(a1,outer,f),p(b1,outer,f),'tile',c,.46,.14);
      }
      for(const s of [-1,1]){
        for(let j=0;j<6;j++)block((r+.218)*s,(j+.5)*y/6,f+.06,.49,y/6-.012,.17,'tile',trim);
        block(s*(r+.22),.235,f+.1,.76,.47,.23,'tile',trim,.55);
        block(s*(r+.22),y,f+.08,.84,.23,.28,'tile',trim);
        block(s*4.86,2.07,f+.05,2.06,2.82,.12,'lime',0xffeed7);
        const id=(side?-s:s)===-1?2:3, paint=id===2?0xa53824:0x175177;
        label(id,s*4.86,2.38,f+.116,1.49,1.59);
        const u=s*4.86;
        block(u-s*.112,1.38,f+.121,1.12,.14,.014,'flat',paint);
        const tip=[u+s*.784,1.38,f+.13],a=[u+s*.29,1.08,f+.13],b=[u+s*.29,1.68,f+.13];
        if(s>0)quad(a,tip,b,b,'flat',paint);
        else quad(b,tip,a,a,'flat',paint);
        label(15,s*4.86,2.07,f+.142,2.08,2.82);
        label(15,s*3.39,4.81,f+.01,1.86,2.73);
        label(7,s*4.86,3.97,f+.034,1.32,.56);
        wallLamp(s*3.86,4.34,f+.014);
      }
      block(0,h-.31,f+.12,13.25,.2,.3,'tile',trim);
      block(0,h-.15,f+.13,13.43,.12,.45,'tile',trim);
      for(let i=-6;i<=6;i++)block(i,6.43,f-.11,.97,.39,.36,'rock',trim);
      for(const s of [-1,1]){
        block(s*4.22,6.68,f-.075,4.21,.19,.58,'tile',trim);
        if(s===1||z<0)label(13,s*4.53,5.98,f+.265,2.44,1.61);
      }
      label(1,0,h-.5,f+.256,.84,.84);
      if(quality>0)cable([-6.6,6.44,f+.52],[6.6,6.73,f+.54],.52,.017,14);
    }
  }
  function wallLamp(x,y,z) {
    block(x,y+.12,z+.19,.055,.065,.43,'steel',ink);
    block(x,y,z+.405,.29,.11,.29,'steel',ink);
    block(x,y-.2,z+.405,.195,.32,.195,'light',0xffdfa0);
    block(x,y-.385,z+.405,.235,.07,.235,'steel',ink);
    for(const s of [-1,1])block(x+s*.097,y-.2,z+.5,.022,.33,.022,'steel',ink);
  }
  function tower(b){
    frame();
    block(0,b.y,0,b.w,b.h,b.d,'lime',0xffdfaa,.67);
    for(const [y,w,h] of [[.52,5.61,1.04],[1.07,5.78,.16],[4.27,5.74,.22],[8.36,5.72,.29],[11.94,5.76,.24],[12.15,5.99,.22],[12.42,6.14,.29]])block(0,y,0,w,h,w,'tile',trim,.74);
    for(let i=0;i<4;i++){
      const a=i*PI/2;frame(2.7*sin(a),2.7*cos(a),a);
      label(0,0,10.24,.06,2.72,2.72);
      block(0,3.69,.12,3.04,.83,.26,'steel',brass);
      label(5,0,3.69,.258,2.98,.79);
      for(const s of [-1,1]){
        const u=2.48*s;
        block(u,6.48,.046,.41,10.66,.141,'rock',trim);
        block(s*1.31,6,.05,.56,2.11,.16,'glass',ink);
        block(s*1.31,6,.14,.29,2.03,.04,'steel',0x5c6459);
        block(s*1.31,7.06,.146,.76,.134,.24,'tile',trim);
        label(15,s*1.31,4.82,.034,.91,.97);
        wallLamp(s*1.96,3.62,.07);
      }
      door(0,2.34,0x805234,false);
      label(7,1.82,2.31,.043,.89,.35);
      label(15,-1.81,1.68,.017,1.26,1.3);
      label(1,0,6.05,.079,1.6,1.6);
    }
    frame();
    for(const sx of [-1,1])for(const sz of [-1,1])pillar(sx*1.71,12.54,sz*1.71,.33,2.84);
    block(0,15.36,0,4.55,.37,4.55,'rock',trim);
    pole(0,15.5,0,3.32,2.55,'flat',rust,4,.14);pole(0,17.55,0,.088,1.44,'steel',brass);
    pole(0,13.4,0,.86,1.24,'steel',brass,14,.49);
    pole(0,14.5,0,.25,.9,'steel',ink);
  }
  function pillar(x,y,z,r,h){
    pole(x,y,z,r,.22,'tile',trim,8);
    pole(x,y+.2,z,r*.86,h-.39,'tile',trim,9,r*.7);
    pole(x,y+h-.27,z,r*.7,.25,'tile',trim,8,r*1.14);
  }
  function crate(b){
    const {x,y,z,w,h,d}=b;
    frame();
    block(x,y,z,w-.048,h-.048,d-.048,'board',0xffdb98,.78);
    for(let i=0;i<4;i++){
      wallFace(b,i);
      for(const s of [-1,1]){
        block(s*(w/2-.078),y,0,.131,h,.065,'board',0xffebb2);
        block(0,y+s*(h/2-.086),0,w-.22,.14,.079,'board',0xffe9b1);
        for(const j of [-1,1])block(s*(w/2-.078),y+j*(h/2-.086),.041,.056,.055,.019,'steel',ink);
      }
      tube([-.4*w,y-h*.39,0],[.4*w,y+h*.39,0],.091,'board',0xffdda2,4);
      if(i%2===0)label(8,-.217,y+.22,-.021,.28,.29);
      else label(10,.23,y-.222,.01,.291,.266);
    }
    frame();
    for(const s of [-1,0,1])block(x+s*w*.38,y+h/2,z,.144,.05,d,'board',0xffe9b1);
  }
  function container(b) {
    const {x,z,w,h,d,tint:t}=b;
    const color=t?0xba5038:0x356171;
    for(let i=0;i<4;i++){
      const a=i*PI/2+(w>d?0:PI/2);
      frame(x,z,a);
      if(!i)block(0,h/2,0,5.996,h-.07,2.35,'enamel',color,.48);
      if(i%2===0)for(const s of [-1,1]){
        block(s*2.95,h/2,1.16,.15,h,.15,'steel',ink);
        block(0,1.28+s*1.218,1.184,6.04,.13,.118,'enamel',color);
      }
      if(i%2===0){
        for(let j=0;j<33;j++)block(-2.79+j*.173,1.29,1.19,.085,2.32,.062,'enamel',color,.66);
        label(1,-1.76,1.4,1.224,1.4,1.4);
        label(10,2.11,1.76,1.224,.94,1.08);
        label(15,.6,1.62,1.233,3.73,1.68);
      }else{
        for(const s of [-1,1]){
          block(s*.59,1.29,3.002,1.14,2.42,.064,'enamel',color,.67);
          for(const l of [.27,.95]){
            pole(s*l,.09,3.071,.033,2.38,'steel',0x9a998f,6);
            block(s*l,.83,3.092,.22,.056,.042,'steel',ink);
          }
        }
        label(10,.61,1.84,3.042,.56,.54);
        label(8,-.61,1.14,3.042,.33,.32);
      }
    }
  }
  function bags(b){
    const {x,z,w,d,y}=b,wide=Math.max(w,d),dep=Math.min(w,d);
    frame(x,z,w>d?0:PI/2);
    const side=quality===0?8:12;
    const signed=v=>Math.sign(v)*Math.pow(Math.abs(v),.68);
    for(let j=0;j<5;j++){
      const n=Math.round(wide/.75)+(j%2),l=wide/n;
      for(let i=0;i<n;i++){
        const u=-wide/2+(i+.5)*l,v=y-.45+j*.224,p=(rnd()-.5)*.085;
        const shade=rnd()>.4?0xe2cd9d:0xccbc93,seed=i*41+j*11;
        const profile=[[-.52,.13],[-.44,.81],[-.30,1],[.02,1.01],[.33,.97],[.45,.82],[.516,.13]];
        function pt(k,t){
          const [f,s]=profile[k],a=t*TAU/side,jitter=sin(k*6.4+seed)*.041;
          const py=.151*s*signed(cos(a))*(1+.066*sin(t*1.6+seed));
          const pz=dep*.49*s*signed(sin(a));
          return [u+l*f+pz*.057*cos(seed),v+py+.024*f*cos(seed)+.012*sin(seed),p+pz*(1+jitter)+.04*f*sin(seed)];
        }
        for(let k=1;k<profile.length;k++)for(let t=0;t<side;t++){
          const p0=pt(k-1,t),p1=pt(k-1,t+1),p2=pt(k,t+1),p3=pt(k,t);
          quad(p0,p1,p2,p3,'fabric',shade,2/side,.167,.93,2*t/side,.167*k);
          const normal=bucket('fabric').n;
          for(const [idx,q] of [p0,p1,p2,p3].entries()){
            const a=unit([(q[0]-u)*3.3,(q[1]-v)*13,(q[2]-p)*3.7]);
            normal[normal.length-12+3*idx]=a[0]*cs+a[2]*sn;
            normal[normal.length-11+3*idx]=a[1];
            normal[normal.length-10+3*idx]=-a[0]*sn+a[2]*cs;
          }
        }
        if(quality>0)for(const t of [side/4,side*3/4])for(let k=1;k<profile.length;k++){
          const a=pt(k-1,t),b=pt(k,t),l=.009*Math.sign(a[2]-p);
          quad([a[0],a[1]-.008,a[2]+l],[b[0],b[1]-.008,b[2]+l],
            [b[0],b[1]+.008,b[2]+l],[a[0],a[1]+.008,a[2]+l],'fabric',0x8f7746);
        }
      }
    }
  }
  function van(b){
    frame(b.x,b.z,b.z>0?PI:0);
    const col=b.x>0?0xc98656:0x95b9bb,patina=0x5d6257;
    block(0,.62,0,4.3,.54,1.87,'enamel',col,.37);
    block(-.78,1.37,0,2.68,1.06,1.8,'enamel',col,.62);
    block(.95,1.36,0,.93,.91,1.77,'glass',0x293844);
    block(.91,1.84,0,1.23,.123,1.86,'enamel',col);
    block(-.31,1.9,0,3.66,.052,1.814,'enamel',col);
    block(-.31,.89,0,3.66,.045,1.892,'steel',ink);
    block(0,.37,0,4.34,.121,1.9,'steel',0x49483e);
    block(2.15,.62,0,.029,.369,1.77,'flat',0x181816);
    block(2.139,.351,0,.121,.132,1.966,'enamel',patina);
    block(2.208,.368,0,.028,.132,.48,'flat',0xffeed1);
    block(-2.137,.35,0,.131,.126,1.948,'enamel',patina);
    block(-2.159,1.077,0,.05,1.52,.048,'flat',ink);
    block(-2.171,.741,0,.041,.16,.47,'flat',0xffedce);
    quad([1.94,.89,.86],[1.94,.89,-.86],[1.45,1.83,-.86],[1.45,1.83,.86],'glass',0x495863);
    for(let i=0;i<6;i++)block(2.174,.502+i*.05,0,.035,.024,1.09,'steel',patina);
    for(const s of [-1,1]){
      block(2.18,.657,s*.702,.05,.216,.236,'glass',0xfae8c0);
      block(2.188,.647,s*.869,.039,.22,.072,'glass',0xe08e36);
      block(-2.165,.69,s*.76,.06,.36,.25,'glass',0x972322);
      block(-2.161,1.412,s*.438,.024,.692,.764,'glass',0x324147);
      block(-.79,1.43,s*.92,2.45,.81,.042,'enamel',col);
      block(-1.69,.907,s*.951,.18,.046,.04,'steel',ink);
      block(.516,.75,s*.936,.027,.869,.032,'steel',ink);
      block(.816,.766,s*.944,.224,.055,.035,'steel',ink);
      block(.552,1.367,s*.898,.076,.936,.053,'enamel',col);
      block(1.31,1.337,s*.912,.036,.901,.059,'steel',ink);
      block(.844,.573,s*.955,.568,.036,.033,'enamel',patina);
      block(-.314,.58,s*.954,1.458,.062,.03,'steel',ink);
      block(1.389,1.078,s*.994,.079,.063,.233,'steel',ink);
      block(1.354,1.191,s*1.061,.114,.28,.137,'steel',ink);
      block(1.301,1.196,s*1.064,.022,.232,.108,'glass',0xa4a398);
      tube([1.927,.95,s*.706],[1.834,1.16,s*.227],.017,'steel',ink,5);
      tube([1.796,1.22,s*.648],[1.877,1.061,s*.156],.023,'steel',ink,5);
      const Q=[[1.37,.89,s*.88],[1.94,.89,s*.88],[1.45,1.83,s*.88],[1.37,1.83,s*.88]];
      if(s<0)Q.reverse();quad(...Q,'glass',0x25343b);
      tube([1.91,.86,s*.88],[1.45,1.84,s*.88],.064,'enamel',col);
      for(const u of [-1.38,1.4]){
        const wheel=(r,z0,z1,m,c,n=16)=>tube([u,.355,s*z0],[u,.355,s*z1],r,m,c,n);
        wheel(.403,.851,.947,'flat',0x23241f);
        wheel(.353,.949,.992,'flat',0x303029,20);
        wheel(.223,.991,1.004,'enamel',patina);
        wheel(.184,1.005,1.018,'steel',0x7b7c71);
        wheel(.07,1.019,1.029,'steel',0x474339,9);
        if(quality>0)for(let j=0;j<7;j++){
          const a=j*TAU/7,X=u+.136*cos(a),Y=.355+.136*sin(a);
          tube([X,Y,1.018*s],[X,Y,1.023*s],.036,'flat',0x272821,6);
        }
      }
    }
    label(1,-.71,1.41,.949,.643,.643);
    label(15,.69,.566,.951,2.19,.63);
    wallWear(2,-1.31,1.35,.954,.79,.66);
    wallWear(2,.97,1.36,.916,.64,.67);
  }
  function lamp(b){
    const y=b.h,x=b.x,z=b.z;
    frame();
    pole(x,0,z,.15,.5,'steel',ink);
    pole(x,.48,z,.083,y-.9,'steel',ink,8,.057);
    pole(x,y-.59,z,.157,.115,'steel',ink);
    pole(x,y-.49,z,.138,.36,'light',0xffe3ac,6,.217);
    pole(x,y-.13,z,.283,.23,'steel',ink,6,.028);
    for(const s of [-1,1])for(const k of [-1,1])
      tube([x+s*.095,y-.47,z+k*.102],[x+s*.148,y-.11,z+k*.148],.02,'steel',ink,4);
  }
  function palm(x,y,z,h,reach) {
    frame();
    const dx=rnd()*.7-.35;
    let p=[x,y,z];
    for(let j=1;j<=8;j++){
      const t=j/8;let q=[x+dx*t*t,y+h*t,z];
      tube(p,q,.208-t*.075,'board',0xedcca3,8,.16-t*.064);
      p=q;
    }
    for(let j=0;j<18;j++){
      const a=j*2.4+.3*rnd(),l=reach*(.6+.4*rnd()),dy=(j-6)*l*.074;
      const strip=(i,s)=>{
        const t=i/5,w=s*l*.175;
        return [p[0]+cos(a)*l*t+sin(a)*w,p[1]+l*t*(1-t)*1.57+dy*t,p[2]+sin(a)*l*t-cos(a)*w];
      };
      const color= j%3===0?0xb8d3a8:0xfdffec;
      for(let i=0;i<5;i++){
        quad(strip(i,-1),strip(i+1,-1),strip(i+1,1),strip(i,1),'sign',color,.0494,.246,1,.0015+i*.0494,.002);
        if(quality>2)tube(strip(i,0),strip(i+1,0),.016,'flat',0x9c9748,3,.014,false);
      }
    }
  }
  function weeds(x,y,z,l){
    for(let i=0;i<3;i++){
      frame(x,z,PI/3*i+rnd()*.33);
      label(14,0,y+l*.45,0,l,l);
    }
    frame();
  }
  function planter(b){
    const {x,y,z,w,h,d}=b;
    frame();
    block(x,y,z,w,h,d,'tile',trim,.53);
    block(x,h-.1,z,w+.063,.14,d+.063,'rock',white);
    block(x,h+.016,z,w-.22,.042,d-.22,'board',0x805637);
    if(Math.abs(x)>3)palm(x,h,z,4.99+2.5*rnd(),2.85);
    for(let i=0;i<6;i++)weeds(x+(rnd()-.5)*(w-.26),h,z+(rnd()-.5)*(d-.24),.49+rnd()*.47);
  }
  function market(b){
    frame();
    block(b.x,b.y,b.z,b.w,b.h,b.d,'board',0x699089,.62);
    for(let i=0;i<4;i++){
      const w=wallFace(b,i);
      block(0,1.64,.053,w-.3,1.7,.093,'steel',0x697b78);
      if(quality>0)for(let j=0;j<16;j++)block(0,.83+.104*j,.106,w-.3,.03,.02,'steel',0x454e47);
      block(0,.81,.172,w-.2,.108,.36,'board',trim);
      awning(0,3.4,0,w,.86,0x25697b);
      label(4,0,3.75,.066,w*.66,.71);
      block(0,4.116,.04,w,.16,.26,'tile',trim);
    }
  }
  function warehouse(){
    frame();
    for(let x=13;x<25;x+=2.84)block(x,5,-3,.114,.42,14,'steel',ink);
    for(let z=-9.65;z<=4;z+=3.315){
      block(18.75,4.73,z,12.45,.31,.114,'steel',0x824638);
      block(18.75,4.56,z,12.45,.07,.27,'steel',0x99513d);
      for(const s of [-1,1])tube([18.75+s*5.91,3.46,z],[18.75+s*4.44,4.64,z],.087,'steel',0x99513d,5);
      for(const x of [15.86,21.35]){
        block(x,4.45,z,1.87,.17,.356,'steel',ink);
        block(x,4.375,z,1.69,.072,.24,'light',0xffffe6);
      }
    }
    for(const a of [0,PI]){
      frame(18.75,a===0?4:-10,a);
      label(6,0,4.5,.031,3.2,1.31);
      for(const s of [-1,1]){
        block(s*2.75,1.86,.012,.14,3.72,.11,'steel',ink);
        label(8,s*3.71,1.77,.033,.49,.52);
        for(let i=0;i<11;i++)block(s*2.75,.096+i*.181,.071,.13,.091,.024,'flat',0xffb337);
        label(15,s*4.7,4.19,.015,2.63,1.92);
        block(s*4.58,3.73,.074,2.43,1.08,.17,'glass',0x31494b);
        for(let i=0;i<5;i++)block(s*(3.51+i*.53),3.73,.167,.05,1.06,.044,'steel',ink);
      }
    }
    frame(25,-3,PI/2);
    label(6,0,4.44,.028,3.42,1.33);
    for(const s of [-1,1])label(11,s*4.23,1.82,.019,.7,.81);
  }
  function floorPaint(){
    for(const s of sites){
      const {x,z,r}=s,c=s.name==='A'?0xc55c2e:0x5fa9c9;
      const p=(a,t)=>[x+cos(a)*t,.008,z+sin(a)*t];
      for(let j=0;j<60;j++)if(j%5!==4){
        const a=j*TAU/60,b=(j+1)*TAU/60;
        quad(p(a,r),p(a,r-.125),p(b,r-.125),p(b,r),'flat',c);
      }
      stamp(s.name==='A'?2:3,[x-.89,.009,z+1],[x+.89,.009,z+1],[x+.89,.009,z-1],[x-.89,.009,z-1]);
    }
  }
  function renderBox(b){
    const {x,y,z,w,h,d,kind:k}=b;
    frame();zone=Math.abs(z)>21?Math.sign(z):0;
    switch(k){
      case 'house':return villa(b);
      case 'arch':return;
      case 'crate':return crate(b);
      case 'container':return container(b);
      case 'van':return van(b);
      case 'bags':return bags(b);
      case 'planter':return planter(b);
      case 'tower':return tower(b);
      case 'lamp':return lamp(b);
      case 'market':return market(b);
      case 'column':return pillar(x,0,z,.44,h);
      case 'ramp': {
        const l=x-w/2,r=x+w/2,f=z+d/2,t=z-d/2;
        quad([l,h,f],[r,h,f],[r,0,t],[l,0,t],'tile',trim,w,Math.hypot(d,h));
        quad([r,0,f],[r,0,t],[r,h,f],[r,h,f],'rock',white,d,h);
        quad([l,0,t],[l,0,f],[l,h,f],[l,h,f],'rock',white,d,h);
        return;
      }
      case 'stair':
        block(x,y,z,w,h,d,'tile',trim,.52);
        block(x,h-.031,z+d/2,.99*w,.061,.054,'rock',white);return;
      case 'obelisk':
        pole(x,.69,z,.5,2.02,'tile',trim,8,.34);
        pole(x,1.83,z,.27,.36,'tile',trim,18,.849);
        pole(x,2.17,z,.862,.069,'tile',trim,18);
        pole(x,2.24,z,.813,.014,'water',0x2d7477,18);
        pole(x,2.67,z,.46,.112,'tile',trim,16,.403);
        pole(x,2.782,z,.285,.137,'steel',0x668787,16,.161);
        pole(x,2.916,z,.164,.091,'steel',0x668787,16,.028);return;
      case 'fountain':
        pole(x,.01,z,1.69,.81,'tile',trim,12);
        pole(x,.69,z,1.72,.13,'rock',trim,12);
        pole(x,.822,z,1.53,.016,'water',0x245e62,18);
        for(let j=0;j<18;j++){
          const theta=j*TAU/18,pt=(r,y,t)=>[x+cos(t)*r,y,z+sin(t)*r],p=theta+TAU/18;
          quad(pt(1.76,.748,theta),pt(1.76,.876,theta),pt(1.76,.876,p),pt(1.76,.748,p),'tile',trim,.61,.24);
          quad(pt(1.76,.876,theta),pt(1.54,.876,theta),pt(1.54,.876,p),pt(1.76,.876,p),'tile',trim,.26,.61);
          quad(pt(1.54,.876,theta),pt(1.54,.836,theta),pt(1.54,.836,p),pt(1.54,.876,p),'tile',trim,.16,.61);
          if(j%3===0){
            let q=pt(.81,2.24,theta);
            for(let u=1;u<=9;u++){
              let v=pt(.79+u*.046,2.24-.0175*u*u,theta);
              tube(q,v,.015,'water',0x82bec7,4,.016,false);q=v;
            }
          }
        }
        return;
      case 'pier':case 'warehouse':case 'parapet':case 'terrace':case 'quay':
        block(x,y,z,w,h,d,'rock',white,.64);
        if(k==='parapet'||k==='quay'||k==='terrace')block(x,y+h/2-.062,z,w+.091,.129,d+.091,'tile',trim);
        return;
      case 'shed':case 'beam':block(x,y,z,w,h,d,'steel',0x6c777b,.72);return;
      default:throw new Error('Unknown Porto Lume feature '+k);
    }
  }
  quad([-34,0,34],[29,0,34],[29,0,-34],[-34,0,-34],'road',0xfff6e7,63,68);
  for(const b of boxes)renderBox(b);
  for(const g of gates)arch(g);
  warehouse();
  frame();floorPaint();
  for(const s of [-1,1]){
    cable([-7.56,7.11,25*s],[7.8,7.65,26*s],1.17,.023);
    cable([-6.68,6.87,19*s],[7.81,6.14,24.84*s],1.31,.016);
    cable([-7.61,7.08,25*s],[6.68,5.52,19*s],1.14,.024);
    cable([-6.56,6.28,10.24*s],[6.66,8.13,6.31*s],.91,.026);
    cable([-12.73,6.44,18.72*s],[-21.99,6.17,22.12*s],1.1,.023);
    cable([12.7,6.79,18.61*s],[21.55,6.31,22.07*s],1.15,.023);
    cable([-6.23,5.81,5*s],[-2.71,7.44,1.94*s],.45,.026);
    for(let k=0;k<9;k++){
      const x=-6.19+k*1.57,t=(x+7.61)/14.29,z=s*(25-t*6),y=7.08-1.56*t-4.56*t*(1-t);
      const C=[0xdc6f43,0xffdf9e,0x367678][k%3];
      const a=[x-.235,y+.026,z+s*.098],b=[x+.235,y-.026,z-s*.098],c=[x,y-.65,z+.06];
      quad(a,c,b,b,'flat',C);quad(b,c,a,a,'flat',C);
    }
    weeds(-6.95,0,s*19.22,.41);weeds(6.96,0,s*19.17,.44);
  }
  cable([-28,6.38,-8],[-12.01,6.01,-6.3],1.61,.019);
  cable([-28,7.13,3.3],[-12.01,6.04,5.5],1.88,.024);
  cable([16.64,7.22,22],[24.84,5.36,4],1.57,.021);
  quad([27,-1.15,190],[270,-1.15,190],[270,-1.15,-190],[27,-1.15,-190],'water',0x166587,243,380);
  function maritime(){
    frame();
    // Layered headlands. Adjacent cells share positions and continuous UVs,
    // with finer erosion on the waterline and unsupported ridges kept off-axis.
    const n=[98,156,210,246][quality],rows=[12,16,19,23][quality];
    const point=(i,j)=>{
      const t=i/n,a=-PI*.61+t*PI*1.22,r=j/rows;
      const ridge=.6+.28*sin(a*7)+.21*sin(4.9*a+6.7*r)+.14*sin(a*17+2.8*r);
      const rad=89+18*sin(a*6)+r*139;
      const h= Math.max(.21,ridge)*(Math.pow(r,.96)*34+1.23*sin(22*a+11*r)+.66*cos(61*a+r*17))+sin(32*a+12*r)*.79-2;
      return [28+cos(a)*rad,h,sin(a)*rad];
    };
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      const p=point(i,j),q=point(i+1,j),r=point(i+1,j+1),s=point(i,j+1);
      quad(p,q,r,s,'cliff',0x8b978a,21/n,7/rows,.9,i*21/n,j*7/rows);
      const normals=bucket('cliff').n;
      for(const [k,[u,v]] of [[i,j],[i+1,j],[i+1,j+1],[i,j+1]].entries()){
        const a=vector(point(u+1,v),point(u-1,v),-1);
        const b=vector(point(u,v+1),point(u,Math.max(0,v-1)),-1);
        const normal=unit(cross(a,b));
        for(let t=0;t<3;t++)normals[normals.length-12+k*3+t]=normal[t];
      }
    }
    function boulder(x,z,r,h,c){
      const count=8;
      const ring=[];
      for(let i=0;i<count;i++){
        const theta=i*TAU/count;
        const R=r*(.83+rnd()*.34);
        ring.push([[x+R*cos(theta),-1.49,z+R*sin(theta)],
          [x+R*.79*cos(theta),h*(.4+.38*rnd()),z+R*.84*sin(theta)],
          [x+R*.46*cos(theta),h*(.78+.33*rnd()),z+R*.45*sin(theta)]]);
      }
      for(let i=0;i<count;i++){
        const l=ring[i],k=ring[(i+1)%count];
        for(let j=0;j<2;j++)quad(k[j],l[j],l[j+1],k[j+1],'cliff',c,.18,.16,.83,.16*i,.17*j);
        quad(k[2],l[2],[x,h,z],[x,h,z],'cliff',c,.08,.06);
      }
    }
    for(let i=0;i<58;i++){
      const x=45+rnd()*7,z=-42+27*rnd();
      boulder(x,z,1.2+rnd()*2.36,.62+rnd()*2.07,0xcdc1aa);
    }
    for(let i=0;i<69;i++){
      const sign=i%2===0?1:-1,x=33+rnd()*48,z=sign*(50+23*rnd()),y=(Math.abs(z)-50)*.33;
      const h=3+rnd()*7,w=3+rnd()*5,d=3+rnd()*5;
      boulder(x,z,w*1.15,y+.2,0xd7ceae);
      frame(x,z,sign>0?PI:0);
      block(0,(h+y-1)/2,0,w,h+y+1,d,'lime',palette[i%5],.57);
      block(0,h+y,0,w+.37,.28,d+.31,'distant',rust);
      {
        for(let j=0;j<3;j++){
          const u=(j-1)*w/3;
          for(let k=0;k<(h>6.8?2:1);k++)
            block(u,y+h-1.52-k*2.74,d/2,.79,1.6,.14,'distant',woods[(i+j)%4]);
        }
        block(w*.35,y+h+.51,0,.77,1.06,.8,'distant',trim);
        pole(-w*.58,y-.44,.69*d,.98,h+1.28,'cliff',0x476343,6,.21);
      }
      frame();
    }
    for(let i=0;i<25;i++){
      const a=i*TAU/25;
      boulder(48+cos(a)*6,-26+sin(a)*5,1.5+rnd()*1.3,1.75*rnd(),0xb0a595);
    }
    const x=48,z=-26;
    pole(x,.07,z,3.85,3.52,'rock',trim,18,3.4);
    for(let j=0;j<5;j++)pole(x,3.52+3*j,z,2.76-.21*j,3,'lime',j%2?0xdd5030:white,22,2.55-.21*j);
    pole(x,18.52,z,1.75,.79,'tile',trim,18,2.55);
    pole(x,19.25,z,2.56,.39,'steel',ink,18);
    pole(x,19.64,z,1.35,2.31,'glass',0x498aaa,16);
    pole(x,20.33,z,1.39,.74,'light',0xffdda0,16);
    pole(x,21.95,z,1.95,.42,'steel',ink,16);
    pole(x,22.37,z,1.94,1.64,'steel',rust,16,.12);
    pole(x,23.96,z,.09,1.94,'steel',brass,6);
    for(let i=0;i<16;i++){
      const a=i*TAU/16,b=a+TAU/16;
      pole(x+cos(a)*2.51,19.62,z+sin(a)*2.51,.04,1,'steel',ink,5);
      pole(x+cos(a)*1.4,19.63,z+sin(a)*1.4,.078,2.33,'steel',ink,5);
      tube([x+cos(a)*2.51,20.6,z+sin(a)*2.51],[x+cos(b)*2.51,20.6,z+sin(b)*2.51],.047,'steel',ink,5);
      if(i%4===0){
        frame(x+sin(a)*2.68,z+cos(a)*2.68,a);
        block(0,5.08,0,.79,1.55,.12,'glass',ink);
        block(0,11.28,-.43,.74,1.38,.13,'glass',ink);
        block(0,16.84,-.84,.7,1.28,.16,'glass',ink);
        frame();
      }
    }
    for(const [x,z,a,c] of [[43,-4,.67,0xc05a36],[46,16,1.36,0x528298],[65,-13,2.08,0xe3c781],[76,1,.17,0x347487]]){
      frame(x,z,a);
      const hull=(u,y,s)=>[u,y,s*Math.min(1.16,Math.sqrt(Math.max(0,(4.09-u))*.41))*(y<-.88?.81:1)];
      for(const s of [-1,1]){
        for(let i=0;i<9;i++){
          const u=-3+i*.78,v=u+.78;
          for(const [l,h,color] of [[-1.38,-.84,ink],[-.84,-.34,c],[-.34,-.24,trim],[-.24,.035,white]]){
            const q=[hull(u,l,s),hull(v,l,s),hull(v,h,s),hull(u,h,s)];
            if(s<0)q.reverse();quad(...q,'distant',color,.76,h-l);
          }
          if(s===1)quad(hull(u,.035,1),hull(v,.035,1),hull(v,.035,-1),hull(u,.035,-1),'board',trim,.78,1.58);
          if(quality>0&&i%2===0)tube(hull(u,.035,s),hull(u,.42,s),.018,'steel',ink,4);
          tube(hull(u,.42,s),hull(v,.42,s),.016,'steel',ink,4,.015,false);
        }
      }
      quad(hull(-3,-1.38,-1),hull(-3,-1.38,1),hull(-3,.03,1),hull(-3,.03,-1),'distant',c);
      block(-.75,.18,0,2.84,.28,1.83,'steel',white);
      block(-.79,.46,0,2.48,.34,1.49,'glass',0x264554);
      block(-.85,.69,0,2.6,.12,1.67,'steel',white);
      pole(.75,.08,0,.061,8.64,'steel',ink,7);
      for(const s of [-1,1])tube([.75,8.57,0],[s*3,.13,0],.016,'distant',ink,4);
      const sail=(t,v)=>[.7+(t-1)*3.52*(1-v),1.1+7.3*v,.51*sin(t*PI)*(1-v)];
      for(let j=0;j<7;j++)for(let k=0;k<5;k++){
        const l=j/7,r=(j+1)/7,u=k/5,v=(k+1)/5;
        const q=[sail(l,u),sail(r,u),sail(r,v),sail(l,v)];
        const color=j===0?c:k===2?0xe3dcc5:0xeae6d9;
        quad(...q,'distant',color);quad(...q.reverse(),'distant',color);
      }
    }
    frame();
    for(const z of [-15,-6,4,14]){
      block(32,-.42,z,7.2,.31,1.88,'board',0xc3a57f);
      for(const s of [-1,1])for(let i=0;i<3;i++)pole(30.63+2.18*i,-2,z+s*.83,.129,2.07,'board',trim,7);
    }
  }
  maritime();

  for(const [x,z,h] of [[-28.7,3,12],[-27.96,-14,10],[-26,32,12],[8.22,34,12],[-12,-34,13],[-23,-33,11]])palm(x,0,z,h,4);
  function wear(id,a,b,c,d){
    quad(a,b,c,d,'wear',white,.496,.496,1,.002+(id%2)*.5,id>1?.002:.502);
  }
  function wallWear(id,x,y,z,w,h){
    wear(id,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  function streetDetails(){
    frame();
    const curbStones=[];
    function curb(x,z,run,yaw){
      const count=Math.ceil(run/.79),len=run/count;
      for(let i=0;i<count;i++){
        const m=new T.Matrix4().makeRotationY(yaw),k=i*len+len/2-run/2;
        m.setPosition(x+cos(yaw)*k,.018,z-sin(yaw)*k);
        m.scale(new T.Vector3(len-.012,.038,.23));
        curbStones.push(m);
      }
    }
    for(const s of [-1,1]){
      curb(3.14*s,0,5.99,PI/2);
      curb(2.99*s,16.52*s,3.66,PI/2);
      curb(5.78*s,4.92,5.46,PI/2);
      curb(5.78*s,-4.92,5.46,PI/2);
      curb(6.26*s,12.17,4.5,PI/2);
      curb(6.26*s,-12.17,4.5,PI/2);
      curb(2.86*s,26.77,10.42,PI/2);
      curb(2.86*s,-26.77,10.42,PI/2);
      curb(4.75*s,19.56,3.59,0);
      curb(4.75*s,-19.56,3.59,0);
    }
    curb(27.27,0,63.8,PI/2);
    curb(-19.92,-2.1,15,PI/2);
    const g=new T.BoxGeometry(1,1,1),uv=g.getAttribute('uv');
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.29,uv.getY(i)*.12);
    const m=mats.tile.clone();m.vertexColors=false;m.color.setHex(0xecdbc6);
    const mesh=new T.InstancedMesh(g,m,curbStones.length);
    curbStones.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.name='Cut limestone kerbs';mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
    for(const [x,z] of [[-1.95,21.35],[1.83,-20.3],[-4.98,-6.95],[5.11,7.12],[25.87,8],[-13.55,-3.35]]){
      frame(x,z);
      pole(0,.002,0,.386,.012,'steel',0x554f41,18);
      pole(0,.015,0,.343,.005,'steel',0x383834,18);
      for(let i=-3;i<=3;i++){
        const l=Math.sqrt(.31**2-(.082*i)**2);
        block(i*.082,.022,0,.039,.016,2*l,'steel',0x675e52);
      }
      block(0,.026,0,.61,.018,.039,'steel',0x6f6552);
      wear(1,[-.83,.0025,.81],[.83,.0025,.81],[.83,.0025,-.81],[-.83,.0025,-.81]);
    }
    for(const q of boxes){
      if(!['house','pier','quay','tower','market','planter','warehouse'].includes(q.kind))continue;
      for(let i=0;i<4;i++){
        const w=wallFace(q,i),u=(rnd()-.5)*(w-1.35);
        if(Math.abs(ox)>28||Math.abs(oz)>32)continue;
        if(q.kind==='house'&&w>4.15){
          if(rnd()<.86)wallWear(0,(w/2-1.14)*(rnd()>.5?1:-1),1.52+rnd()*.53,.024,1.71,1.76);
          if(rnd()<.51)wallWear(2,(w/2-1.03)*(rnd()>.5?1:-1),1.49,.031,1.02,1.08);
          wallWear(1,u,.37,.079,2.89,.79);
        }
        if(q.kind==='pier'&&i%2===0)wallWear(2,(i===0?1:-1)*1.16,1.72,.163,.85,1.16);
        if(q.kind==='planter')wallWear(1,0,.24,.024,1.34,.69);
        if(w>1.3)wear(1,[u-1.88,.003,1.54],[u+1.88,.003,1.54],[u+1.88,.003,-.72],[u-1.88,.003,-.72]);
        if(rnd()<.77)wear(3,[u-1.04,.007,1.52],[u+1.04,.007,1.52],[u+1.04,.007,-.53],[u-1.04,.007,-.53]);
      }
    }
    frame();
  }
  streetDetails();
  emit();
  return group;
}


