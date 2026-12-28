import * as T from 'three'
import {V,X,Z,pi,cached,printed} from './meshKit.js'

const matte=0x24282a,edge=0x777975,seam=0x777e7c,thread=0x989486
// The sleeve profile uses its own unwrapped coordinates. Asymmetric folds are baked into
// both the silhouette and the local diffuse occlusion, avoiding a texture or shader pass.
function drape(m,color,profile,kind='camo',seed=0,amount=1) {
  const N=26,stride=N+1,geom=new T.BufferGeometry(),position=[],index=[],uv=[],shade=[]
  const scale=kind==='camo'?2.33:4
  for(let j=0;j<profile.length;j++){
    const [y,rx,rz,ao=1,dz=0]=profile[j]
    for(let i=0;i<=N;i++){
      const t=2*pi*i/N
      const wave=Math.sin(t*3+1.9*j+seed),crease=Math.sin(5*t-.54*j+.02*seed)
      const offset=amount*(.002*wave+.0024*crease+.0015*Math.sin(t*8-.84*j))
      const twist=amount*(Math.sin(t*2+.19*j)*.006+Math.cos(t*3-j*.32)*.005)
      const x=(rx+offset)*Math.cos(t),z=(rz+offset)*Math.sin(t)
      position.push(x,y+twist,z+dz)
      uv.push(t*.081*scale,(y+.4*twist)*scale)
      shade.push(Math.max(.11,ao*(1+offset*57+twist*4)))
      const k=j*stride+i
      if(i<N&&j>0)index.push(k-stride,k,k+1,k+1,k-stride+1,k-stride)
      if(i>=2&&i<N){
        if(j===0)index.push(0,i-1,i)
        if(j===profile.length-1)index.push(k,k-1,j*stride)
      }
    }
  }
  for(const [name,arr,d] of [['position',position,3],['atlas',uv,2],['shade',shade,1]])geom.setAttribute(name,new T.Float32BufferAttribute(arr,d))
  geom.setIndex(index);geom.computeVertexNormals()
  const normals=geom.attributes.normal
  for(let i=0;i<stride*profile.length;i+=stride){
    const n=V().fromBufferAttribute(normals,i).add(V().fromBufferAttribute(normals,i+N)).normalize()
    normals.setXYZ(i,n.x,n.y,n.z);normals.setXYZ(i+N,n.x,n.y,n.z)
  }
  m.add(geom,color,kind)
}
export function shoulder(m,c,sign){
  drape(m,c.cloth,[
    [-.323,.05,.05,.45],[-.298,.068,.069,.78],[-.286,.076,.078,.78],[-.274,.07,.07,.55],
    [-.264,.079,.08,.83],[-.255,.074,.076,.69],[-.241,.081,.085,.93],[-.222,.078,.079,.82],
    [-.212,.084,.087,1],[-.20,.079,.079,.43],[-.171,.076,.077,.52],[-.146,.078,.077,.51],
    [-.131,.087,.086,1],[-.118,.083,.085,.72],[-.097,.084,.088,.83],[-.085,.091,.094,.99],
    [-.069,.087,.086,.53],[-.053,.093,.095,.88],[-.019,.094,.099,.87],[.006,.094,.096,1],
    [.031,.087,.086,1],[.047,.073,.075,.89],[.061,.055,.052,.91],[.068,.029,.027,.75],[.071,.009,.009,.6]
  ],'camo',sign)
  // The cap and arm shield deliberately overlap the vest at the inner shoulder seam.
  drape(m,c.web,[[-.065,.092,.096,.51],[-.056,.098,.099,.89],[-.045,.099,.099,.65],[-.031,.093,.096,.83],[.007,.096,.098,.88],[.039,.089,.089,.93],[.054,.079,.079],[.069,.048,.052],[.073,.034,.038]],'weave',sign,.38)
  drape(m,c.pack,[[-.031,.097,.1,.63],[-.024,.101,.103,.89],[.004,.101,.102,1],[.019,.098,.104,.97],[.041,.092,.091,.73],[.063,.078,.077,.91],[.078,.051,.048,1],[.082,.021,.024]],'fabric',sign,.45)
  m.box(c.web,.074*sign,-.091,-.014,.046,.123,.132,.014,'weave',[.08,0,.089*sign])
  m.box(c.pack,.089*sign,-.09,-.015,.022,.104,.114,.008,'fabric',[.08,0,.089*sign])
  m.box(matte,.099*sign,-.086,-.016,.011,.074,.091,.005,'poly')
  for(let i=-1;i<=1;i++)m.box(c.stripe,.105*sign,-.087,i*.023-.016,.004,.037,.012,.001,'fabric',[.39,0,0])
  m.tube(c.web,0,-.17,0,.089,.088,.058,null,'weave',24)
  m.tube(c.stripe,0,-.17,0,.09,.089,.033,null,'fabric',24)
  m.tube(c.web,0,-.181,0,.091,.091,.004,null,'fabric',24)
  m.box(matte,.087*sign,-.172,-.018,.014,.052,.073,.004,'poly')
  for(let i=-1;i<=1;i++)m.box(c.stripe,.095*sign,-.172,-.018+i*.023,.004,.032,.011,.001,'fabric')
  m.egg(c.web,0,-.303,0,.138,.137,.134,'weave')
  m.box(c.web,0,-.282,.047,.114,.101,.053,.019,'weave')
}
export function elbow(m,c,sign){
  drape(m,c.cloth,[
    [-.251,.042,.043,.68],[-.209,.052,.051,.69],[-.194,.056,.054,.74],
    [-.172,.057,.058,.45],[-.163,.064,.06,.87],[-.147,.071,.065,.99],[-.142,.066,.062,.59],
    [-.132,.073,.069,1],[-.114,.076,.073,.91],[-.088,.075,.079,.79],[-.08,.072,.073,.67],
    [-.065,.08,.08,1],[-.047,.076,.075,.66],[-.034,.069,.061,.43],[-.022,.078,.076,.9],
    [-.005,.074,.073,.73],[.02,.066,.065,.68],[.041,.061,.056,.41]
  ],'camo',sign*1.86)
  m.box(c.web,0,-.07,.055,.1,.151,.032,.011,'weave')
  for(const off of [-1,1])m.box(c.pack,.019*off,-.067,.068,.031,.11,.012,.003,'fabric')
  drape(m,c.web,[[-.265,.037,.038,.57],[-.242,.046,.047,.89],[-.224,.05,.049,.8],[-.208,.055,.056,.91],[-.184,.06,.06,.84],[-.166,.057,.057,.62]],'weave',sign,.45)
  m.tube(matte,0,-.22,0,.058,.055,.038,null,'weave',18)
  m.tube(c.pack,0,-.217,0,.059,.058,.022,null,'fabric',18)
  m.box(matte,.05*sign,-.218,.013,.02,.038,.066,.005,'poly')
  m.box(c.web,.061*sign,-.218,.013,.009,.022,.046,.002,'fabric')
  m.egg(matte,0,-.255,0,.081,.091,.082,'weave')
}
function badge(team){
  return printed('chevron'+team,(c,w,h)=>{
    c.fillStyle='#191e21';c.fillRect(0,0,w,h)
    c.fillStyle=team?'#69bac9':'#e6a453'
    c.fillRect(7,7,w-14,4);c.fillRect(7,h-11,w-14,4)
    c.beginPath();c.moveTo(30,24);c.lineTo(124,24);c.lineTo(37,118);c.lineTo(36,88);c.lineTo(80,42);c.lineTo(49,42);c.lineTo(67,64);c.lineTo(50,77);c.fill()
    c.font='bold 86px Consolas';c.fillText(team?'17':'06',133,98)
  },256,137)
}
function stitches(m,a,b,count,color=thread){
  for(let i=0;i<count;i++)m.rod(color,a.clone().lerp(b,i/count),a.clone().lerp(b,(i+.58)/count),.00064,'fabric',.00064,4)
}
function contour(m,color,points,r=.002){
  for(let i=1;i<points.length;i++)m.rod(color,points[i-1],points[i],r,'weave',r,7)
}
function sleeveSeam(c,sign){
  return cached('sleeveSeam'+c.stripe+sign,m=>{
    for(const [r,y] of [[.099,-.053],[.094,.032],[.089,-.144],[.089,-.195]]){
      for(let j=0;j<32;j++){
        const a=j*pi/16,b=a+.101
        m.rod(seam,V(r*Math.sin(a),y,r*Math.cos(a)),V(r*Math.sin(b),y,r*Math.cos(b)),.00078,'fabric',.00078,5)
      }
    }
    const points=[V(0,.078,-.019),V(.008*sign,.068,-.064),V(.011*sign,.048,-.092),V(.015*sign,.014,-.103),V(.021*sign,-.014,-.102),V(.026*sign,-.041,-.095)]
    contour(m,c.web,points,.0034)
    for(let j=1;j<points.length;j++)stitches(m,points[j-1],points[j],6)
    m.box(c.web,0,-.017,-.093,.087,.058,.022,.006,'fabric')
    m.box(matte,0,-.017,-.106,.079,.051,.009,.004,'poly')
    m.label(badge(c.stripe===0x43a4ba),0,-.017,-.111,.074,.042,[0,pi,0])
    for(let j=0;j<3;j++)m.box(c.web,-.004*sign,-.078-j*.019,-.087,.054,.012,.011,.003,'fabric',[-.1,.05*sign,.1*sign])
  })
}
function chestTrim(c){
  return cached('tacticalTrim'+c.stripe,m=>{
    for(const s of [-1,1]){
      for(const v of [-1,1])stitches(m,V(.118*s+v*.017,.403,-.149),V(.118*s+v*.017,.343,-.161),10)
      m.box(matte,.12*s,.366,-.156,.048,.038,.012,.004,'poly')
      m.box(c.pack,.12*s,.366,-.164,.041,.013,.009,.002,'fabric')
      m.tube(edge,.12*s,.366,-.172,.0046,.0046,.005,X,'steel',8)
      for(let j=0;j<3;j++)m.box(c.web,.121*s,.41-j*.009,-.147,.051,.004,.007,.001,'fabric')
      m.box(c.pack,.117*s,.268,-.162,.052,.023,.023,.003,'weave')
      stitches(m,V(.145*s,.253,-.178),V(.145*s,.083,-.178),19)
      m.box(c.web,s*.057,.36,-.122,.094,.039,.032,.011,'fabric')
    }
    for(let j=0;j<=3;j++)m.box(c.vest,0,.24-j*.019,-.182,.075,.009,.009,.002,'weave')
    for(let j=-1;j<=1;j++){
      stitches(m,V(j*.091-.035,.147,-.255),V(j*.091+.035,.147,-.255),10)
      m.box(c.vest,j*.091,.079,-.24,.022,.049,.011,.003,'fabric')
      m.tube(edge,j*.091,.095,-.247,.006,.006,.003,X,'steel',10)
    }
    contour(m,matte,[V(-.155,.408,-.094),V(-.141,.37,-.147),V(-.135,.304,-.18),V(-.131,.241,-.188),V(-.116,.209,-.201)],.008)
    for(let i=-2;i<=2;i++){
      m.box(0x14191c,i*.019,.347,-.139,.016,.028,.023,.002,'poly')
      m.box(c.pack,i*.019,.347,-.153,.011,.008,.005,.001,'fabric')
    }
    for(const s of [-1,1])for(let j=0;j<4;j++){
      m.box(matte,s*.131,.205-.025*j,-.177,.045,.009,.011,.001,'poly')
    }
    // Spiral lead between the shoulder microphone and radio.
    const nodes=[]
    for(let j=0;j<=30;j++)nodes.push(V(-.126+.008*Math.sin(j*1.72),.377-j*.005,-.17+.008*Math.cos(j*1.72)))
    nodes.push(V(-.098,.212,-.182),V(-.072,.21,-.196))
    contour(m,matte,nodes,.0034)
    m.box(0x13191a,-.074,.214,-.197,.069,.071,.035,.009,'poly',[.1,0,-.21])
    m.box(c.web,-.074,.214,-.217,.055,.053,.01,.004,'weave',[.1,0,-.21])
    for(let j=-2;j<=2;j++)m.box(matte,-.074+j*.0018,.214+j*.008,-.224,.037,.004,.004,.001,'poly',[0,0,-.21])
  })
}
function headTrim(c){
  return cached('helmetTrim'+c.stripe,m=>{
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const a=.33+i*.22
        m.box(c.web,.107*Math.sin(a)*s,.059,-.142*Math.cos(a),.018,.012,.008,.002,'weave',[0,-s*a,0])
      }
      m.rod(matte,V(.032*s,.089,-.136),V(.098*s,.043,-.083),.0025,'weave')
      m.rod(matte,V(.035*s,.097,-.132),V(.1*s,.05,-.081),.0025,'weave')
      m.tube(edge,.023*s,.091,-.14,.005,.005,.007,X,'steel',8)
      m.tube(edge,.022*s,.062,-.153,.003,.003,.005,X,'steel',8)
      m.rod(c.web,V(.104*s,.031,-.082),V(.06*s,.126,-.065),.007,'fabric')
      const seam=[V(.089*s,-.021,-.068),V(.071*s,-.045,-.116),V(.054*s,-.063,-.121),V(.033*s,-.111,-.11)]
      contour(m,c.web,seam,.0032)
      m.box(matte,.071*s,-.05,-.105,.031,.028,.024,.004,'poly',[0,-s*.64,s*.19])
      m.tube(edge,.071*s,-.048,-.121,.004,.004,.005,X,'alloy',8)
      m.box(c.web,.076*s,.029,-.107,.032,.015,.012,.003,'weave',[0,-s*.49,s*.01])
    }
    m.box(matte,0,.077,-.15,.028,.031,.009,.002,'poly',[-.38,0,0])
    m.box(edge,0,.069,-.156,.02,.004,.004,.001,'steel')
    for(let j=-2;j<=2;j++)m.box(0x494d4d,.011*j,-.074,-.131,.005,.02,.007,.002,'weave',[.3,0,0])
    m.box(c.web,0,-.042,-.124,.053,.015,.017,.004,'weave')
    m.box(matte,0,-.021,-.131,.026,.037,.015,.006,'poly',[.12,0,0])
  })
}
function belts(c){
  return cached('belts'+c.stripe,m=>{
    for(const sign of [-1,1]){
      const x=.155*sign
      m.box(c.pack,x,.019,-.112,.06,.096,.027,.006,'weave')
      m.box(0x161a1b,x,.011,-.128,.034,.039,.01,.003,'poly')
      m.box(c.pack,x,.03,-.133,.025,.038,.01,.002,'fabric')
      m.box(matte,x,.005,-.134,.017,.012,.007,.003,'poly')
      m.tube(0x7b7a74,x,.012,-.139,.006,.006,.003,X,'steel',8)
      stitches(m,V(x-.029,.053,-.129),V(x+.029,.053,-.129),10)
      stitches(m,V(x-.026,-.022,-.129),V(x+.026,-.022,-.129),9)
      m.box(c.web,.079*sign,.053,-.125,.032,.082,.026,.004,'fabric')
      m.box(matte,.079*sign,.04,-.137,.027,.014,.008,.002,'poly')
      m.tube(0x6d7475,sign*.041,.052,-.145,.005,.005,.008,X,'steel',8)
      m.box(matte,sign*.009,.053,-.158,.009,.022,.005,.002,'poly')
      contour(m,c.web,[V(sign*.049,.047,-.138),V(sign*.049,.075,-.14),V(sign*.128,.074,-.114)],.004)
      m.box(c.web,sign*.103,.0,-.106,.013,.09,.014,.004,'weave',[.07,.14,.67*sign])
    }
  })
}
function leg(c,sign){
  return cached('legKit'+c.stripe+sign,m=>{
    m.tube(c.web,0,-.119,0,.107,.105,.042,null,'weave',18)
    m.tube(c.pack,0,-.119,0,.108,.106,.018,null,'fabric',18)
    m.box(0x171b1d,sign*.031,-.119,-.098,.044,.047,.018,.004,'poly',[0,-.29*sign,0])
    m.box(c.vest,sign*.031,-.119,-.107,.029,.023,.012,.002,'fabric',[0,-.29*sign,0])
    stitches(m,V(sign*.086,-.066,-.059),V(sign*.081,-.183,-.065),16)
    if(sign<0){
      m.box(c.web,-.104,-.167,-.054,.064,.148,.112,.009,'weave',[.04,.37,.032])
      m.box(c.pack,-.116,-.156,-.079,.057,.127,.1,.008,'fabric',[.04,.37,.032])
      m.box(matte,-.119,-.128,-.12,.052,.05,.021,.005,'poly',[.04,.37,.032])
      m.box(c.web,-.117,-.137,-.129,.032,.009,.011,.002,'fabric',[.04,.37,.032])
    }
    if(sign>0){
      m.box(matte,.125,-.097,-.007,.057,.107,.076,.009,'poly',[-.35,0,0])
      m.box(0x3d4447,.129,-.057,.013,.066,.023,.079,.003,'alloy',[-.31,0,0])
      m.box(0x3d4040,.132,-.13,-.057,.059,.087,.042,.005,'poly')
      m.tube(edge,.138,-.111,-.079,.007,.007,.003,X,'steel',8)
    }
  })
}
export function heroRig(rig,c){
  const parts=[]
  for(const [i,o] of [[0,belts(c)],[5,leg(c,-1)],[10,leg(c,1)],[1,chestTrim(c)],[2,headTrim(c)],[3,sleeveSeam(c,-1)],[8,sleeveSeam(c,1)]]){
    rig.bones[i].add(o);parts.push(o)
  }
  return parts
}

