import {V,X,Z,group,cached,pi,printed} from './meshKit.js'

const rubber=0x212528,pads=0x393b39,seam=0x838173,webbing=0x34342f
export function gloves(left=true,cradle=true,detail=true,pose='grip'){
  const sign=left?-1:1
  return cached('glove'+left+cradle+detail+pose,m=>{
    const cloth=0x565448
    const finger=(j,points,r)=>{
      for(let i=0;i<points.length;i++){
        const a=points[i]
        const tip=i===points.length-1
        const col=tip?rubber:i===0?cloth:pads
        if(i>0)m.rod(col,points[i-1],a,r,'weave',tip?r*.91:r,detail?10:6)
        m.egg(col,...a.toArray(),r*2.1,r*1.96,r*2.02,'weave',null,detail?12:8)
        if(detail&&i>=1){
          const near=a.clone().lerp(points[i-1],.24),far=a.clone().lerp(points[i-1],.37)
          m.rod(0x171a1b,near,far,r*1.05,'weave',r*1.04,9)
        }
        if(i===1&&detail){
          const b=points[2].clone().lerp(a,.54)
          const off=cradle?V(0,-r,0):V(r*sign,0,0)
          m.rod(rubber,a.clone().add(off),b.clone().add(off),r*.42,'poly')
          m.rod(seam,a.clone().addScaledVector(off,1.35),b.clone().addScaledVector(off,1.35),r*.075,'fabric')
        }
      }
    }
    function palmPad(x,y,z,rot,sign){
      m.egg(0x41413b,x,y,z,.052,.073,.064,'weave',rot)
      m.egg(0x252727,x+.01*sign,y-.009,z+.008,.047,.061,.047,'poly',rot)
      for(let i=0;i<3;i++){
        m.box(0x4c4c44,x+sign*.01,y-.006-i*.01,z+.031,.032,.006,.005,.002,'weave',[.1,.21,.11*sign])
      }
    }
    if(pose==='ready'){
      palmPad(-.019,-.075,.044,[-.31,0,.29],1)
      m.egg(pads,-.018,-.054,.031,.048,.052,.046,'weave',[.4,0,.41])
      m.egg(0x2e3030,-.028,-.071,.014,.053,.067,.059,'weave',[.21,0,.32])
      for(let j=0;j<4;j++){
        m.box(rubber,-.009,-.064-j*.012,.002,.011,.008,.027,.003,'poly',[.1,.31,.22])
      }
      m.egg(webbing,-.029,-.087,.046,.071,.091,.104,'weave',[-.42,0,-.31])
      m.egg(pads,-.047,-.081,.026,.056,.086,.093,'weave',[-.36,0,-.28])
      m.egg(rubber,-.027,-.116,.084,.068,.074,.071,'weave')
      for(let j=0;j<4;j++){
        const y=-.049-j*.019,z=-.004+j*.004
        finger(j,[V(-.042,y,z),V(-.026,y+.004-j*.002,z-.034+j*.002),V(-.001,y+.007-.003*j,z-.055+.002*j),V(.022-j*.001,y+.005-.005*j,z-.061+.007*j)],.0105-j*.0005)
        m.egg(rubber,-.068,y,.004+j*.006,.018,.021,.019,'poly')
      }
      finger(4,[V(-.021,-.076,.048),V(-.002,-.054,.037),V(.012,-.033,.02),V(.023,-.035,-.004)],.013)
      m.box(pads,-.069,-.076,.033,.012,.048,.039,.004,'poly',[-.27,0,-.22])
      return
    }
    if(pose==='throw'||pose==='device'){
      const device=pose==='device',sx=device?.013:.034,y=device?-.061:-.078
      m.egg(webbing,sx*sign,y,.052,.069,.096,.088,'weave',[-.24,0,.18*sign])
      m.egg(pads,(sx+.02)*sign,y,.029,.052,.09,.069,'weave')
      m.egg(webbing,.034*sign,-.108,.082,.076,.081,.086,'weave')
      for(let j=0;j<4;j++){
        const h=(device?-.041:-.035)-j*.019,rad=device?.037:.048
        finger(j,[V(rad*sign,h,.034),V((rad-.008)*sign,h-.003,.003),V(.018*sign,h-.005,-.014),V(-.006*sign,h-.009,-.018)],.0105-.00047*j)
        m.egg(rubber,(rad+.013)*sign,h,.028,.019,.02,.018,'poly')
      }
      palmPad(.031*sign,-.084,.07,[.16,.16,.11*sign],sign)
      if(device)finger(4,[V(.017*sign,-.048,.068),V(.031*sign,-.02,.066),V(.018*sign,.006,.058),V(-.004*sign,.009,.052)],.013)
      else finger(4,[V(.037,-.078,.076),V(.018,-.054,.084),V(-.009,-.039,.08),V(-.033,-.028,.068)],.013)
      return
    }
    if(pose==='palm'){
      m.egg(webbing,-.031,-.092,.036,.055,.079,.08,'weave',[-.23,0,.19])
      m.egg(cloth,-.039,-.107,.068,.067,.072,.082,'weave')
      for(let j=0;j<4;j++){
        const h=-.067-.018*j
        finger(j,[V(-.032,h,.014),V(-.021,h,-.007),V(.004,h,-.017),V(.019,h,-.009)],.0094-.00048*j)
        m.egg(pads,-.051,h,.024,.017,.018,.019,'poly')
      }
      palmPad(-.031,-.087,.063,[.28,.22,.12],-1)
      finger(4,[V(-.034,-.092,.064),V(-.044,-.065,.036),V(-.037,-.056,.005),V(-.028,-.054,-.021)],.012)
      return
    }
    if(cradle){
      m.egg(cloth,-.035,-.029,.017,.045,.073,.105,'weave',[-.15,0,-.4])
      m.egg(rubber,-.01,-.048,.014,.079,.032,.096,'weave')
      m.egg(pads,-.046,-.024,.024,.034,.069,.087,'weave',[.16,0,-.35])
      for(let j=0;j<4;j++){
        const z=-.024+j*.021
        finger(j,[V(-.027,-.04,z),V(.003,-.048,z-.005),V(.029,-.034,z-.004),V(.038,-.012+.003*j,z-.002)],.0101-j*.00048)
        m.egg(rubber,-.054,-.039,z+.003,.018,.021,.019,'poly')
        if(detail)m.box(0x56554e,.043,-.022,z,.009,.017,.013,.003,'weave',[.09,0,.26])
      }
      finger(4,[V(-.047,-.009,.036),V(-.043,.011,.01),V(-.041,.02,-.023),V(-.038,.02,-.047)],.012)
      m.egg(webbing,-.05,-.044,.06,.074,.066,.082,'weave')
      m.egg(0x303130,-.053,-.026,.053,.048,.061,.076,'weave',[.12,.11,-.26])
      m.egg(rubber,-.052,-.013,.023,.025,.053,.036,'weave',[.32,.14,0])
      if(detail){
        m.box(rubber,-.061,-.017,.016,.01,.034,.052,.003,'poly',[.1,0,-.35])
        for(let j=0;j<3;j++)m.box(0x514f45,-.067,-.015,.004+.012*j,.004,.026,.008,.001,'weave',[.12,0,-.35])
      }
    } else {
      m.egg(webbing,sign*.029,-.09,.047,.055,.093,.073,'weave',[-.26,0,0])
      m.egg(rubber,sign*.047,-.092,.046,.025,.084,.065,'weave',[.12,0,0])
      m.egg(cloth,sign*.032,-.11,.081,.076,.079,.084,'weave')
      for(let j=0;j<4;j++){
        const a=(pose==='knife'?-.037:-.061)-.019*j,z=pose==='knife'?.026:.019+.006*j
        if(j===0&&!left&&pose!=='knife')finger(j,[V(.03,a,z),V(.024,a,-.008),V(.011,a,-.018),V(-.004,a,-.019)],.0095)
        else finger(j,[V(.036*sign,a,z+.021),V(.031*sign,a,z-.005),V(.011*sign,a,z-.017),V(-.016*sign,a,z-.013)],.010-.00047*j)
        m.egg(rubber,.054*sign,a,.032+j*.004,.017,.019,.028,'poly')
        if(detail){
          m.box(0x56534b,.046*sign,a,.022+.005*j,.009,.015,.025,.004,'weave',[0,-.44*sign,0])
          m.box(0x272a2b,.044*sign,a-.003,.014+.005*j,.009,.011,.008,.002,'poly',[0,-.44*sign,0])
        }
      }
      if(pose==='knife')finger(4,[V(.035,-.091,.071),V(.025,-.061,.073),V(.001,-.04,.066),V(-.016,-.025,.049)],.012)
      else finger(4,[V(.033*sign,-.091,.072),V(.016*sign,-.069,.082),V(-.016*sign,-.057,.07),V(-.026*sign,-.058,.037)],.012)
      m.egg(webbing,.026*sign,-.087,.074,.049,.048,.044,'weave')
      palmPad(.026*sign,-.098,.074,[.27,-.23,-.24*sign],sign)
      m.egg(0x3a3b39,.021*sign,-.078,.077,.043,.059,.039,'weave',[.24,.05,.55*sign])
      if(detail){
        m.box(pads,.057*sign,-.093,.056,.01,.069,.049,.004,'weave',[-.14,0,0])
        for(let j=0;j<4;j++)m.box(0x202321,.063*sign,-.072-j*.014,.049+j*.003,.007,.01,.026,.003,'poly',[-.15,0,0])
      }
    }
  })
}
export function sleeve(left){
  const root=group()
  root.add(cached('arms'+left,m=>{
    // Organic folds and a compression cuff, wrist at y=0, elbow at y=-.36
    const sections=[]
    for(let i=0;i<=36;i++){
      const t=i/36,r=.067-.018*t+.005*Math.sin(i*.92)+.002*Math.sin(i*2.3)
      sections.push([-.42+t*.335,r,r*1.07,.004*Math.sin(i),.006*Math.cos(i*.5)])
    }
    m.shell(0x72705d,sections,'camo',26)
    for(const y of [-.28,-.175,-.141]){
      const r=.069+.059*y
      m.ring(0x5c5e50,0,y,0,r,.003,[1.48,.31,.3],'fabric')
    }
    m.shell(0x383932,[[-.106,.055,.058],[-.094,.057,.061],[-.071,.046,.048],[-.031,.043,.042],[-.012,.038,.04],[.013,.033,.03]],'weave')
    m.tube(0x242628,0,-.003,0,.038,.042,.022,null,'weave',22)
    m.tube(0x504e42,0,.003,0,.038,.039,.004,null,'fabric',22)
    m.tube(0x1c1d1a,0,-.052,0,.049,.05,.038,null,'poly',22)
    for(let i=0;i<30;i++){
      const angle=2*pi*i/30
      m.box(0x333434,.049*Math.cos(angle),-.052,.049*Math.sin(angle),.003,.03,.006,.001,'poly',[0,-angle,0])
    }
    m.ring(0x584e34,0,-.079,0,.049,.003,X,'fabric')
    if(left){
      m.tube(0x313531,-.046,-.052,0,.028,.027,.017,Z,'steel',24)
      m.tube(0x111718,-.055,-.052,0,.023,.023,.003,Z,'visor',24)
      m.ring(0x75766c,-.056,-.052,0,.023,.0015,[0,pi/2,0],'steel')
      for(let i=0;i<12;i++){
        const angle=pi*i/6
        m.box(i%3===0?0xf1b751:0xb9b59d,-.057,-.052+.019*Math.sin(angle),.019*Math.cos(angle),.001,.0016,.004,0,'lamp',[-angle,0,0])
      }
      m.tube(0x878781,-.057,-.052,0,.002,.002,.005,Z,'steel',12)
      for(let i=0;i<4;i++)m.tube(0x1e2124,-.054,-.052+.018*Math.sign(1.5-i),.018*(i%2?1:-1),.002,.002,.004,Z,'steel',8)
    }
  }))
  if(left){
    const needles=[.011,.016,.018].map((l,i)=>cached('hand'+i,m=>m.box([0xefc369,0xf8f9de,0xd06639][i],0,l*.35,0,.0005,l*1.32,i===2?.0005:.0012,0,'lamp')))
    for(let i=0;i<3;i++){root.add(needles[i]);needles[i].position.set(-.057-.00065*i,-.052,0)}
    root.tick=t=>{for(let i=0;i<3;i++)needles[i].rotation.x=(t+36640)*2*pi/[43200,3600,60][i]}
  }
  return root
}

