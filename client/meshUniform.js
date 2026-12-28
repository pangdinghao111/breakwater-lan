// Sections in bone-local space. Armor is rigid, cloth folds overlap neighboring joints.
import * as T from 'three'
export {shoulder,elbow} from './meshTailor.js'
import {pi,X,Z,V,printed} from './meshKit.js'
const black=0x1b2022,gun=0x373d3d,trim=0x555754,pad=0x313332,dark=0x0b0f11,lead=0x797e80
export const kitColors=[
  {cloth:0xac906b,vest:0x6e604a,pack:0x75644d,web:0x51483a,stripe:0xe78c34,cap:0x877554,lens:0x724021},
  {cloth:0x51667a,vest:0x303c49,pack:0x384550,web:0x242b31,stripe:0x43a4ba,cap:0x384858,lens:0x254b5a}
]
function patch(team){
  return printed('unit'+team,(c,w,h)=>{
    c.fillStyle='#191b1c';c.fillRect(0,0,w,h)
    c.fillStyle=team?'#74cfdd':'#ecb273';c.fillRect(7,7,w-14,h-14)
    c.fillStyle='#191b1c';c.fillRect(12,12,w-24,h-24)
    c.fillStyle='#edd9b2';c.font='bold 112px Consolas';c.fillText(team?'B / 17':'A / 06',35,115)
  },450,160)
}
function pouch(m,c,x,y,z,w,h,d){
  m.box(c.pack,x,y,z,w,h,d,.009,'weave')
  m.box(c.web,x,y+h*.24,z-.009,w+.004,h*.36,d+.009,.005,'fabric')
  m.box(c.vest,x,y+h*.24,z-.013,w*.9,h*.29,d+.008,.004,'fabric')
  m.box(c.web,x,y-.014,z-d*.5-.002,w*.28,h*.65,.008,.001,'weave')
  m.box(pad,x,y-.004,z-d*.5-.005,w*.42,.02,.012,.002,'poly')
  m.tube(gun,x,y-.004,z-d*.5-.012,.005,.005,.004,X,'steel',8)
}
export function pelvis(m,team){
  const c=kitColors[team]
  m.shell(c.cloth,[[-.091,.127,.095],[-.052,.169,.115],[.021,.185,.128],[.102,.166,.114],[.127,.146,.103]],'camo',18)
  m.shell(c.web,[[.02,.188,.133],[.031,.194,.137],[.075,.192,.135],[.086,.176,.128]],'weave',18)
  m.box(black,0,.053,-.133,.094,.058,.019,.006,'poly')
  m.box(gun,0,.053,-.146,.061,.042,.011,.003,'steel')
  m.box(c.vest,0,.053,-.153,.043,.023,.006,.001,'weave')
  for(const a of [-1,1]){
    pouch(m,c,.156*a,.022,-.087,.073,.124,.063)
    m.box(c.web,a*.149,.039,.102,.087,.123,.081,.01,'fabric')
  }
  m.box(c.pack,0,.044,.143,.171,.108,.067,.012,'fabric')
  m.box(c.web,0,.057,.18,.177,.054,.013,.004,'weave')
  for(let j=0;j<2;j++)m.box(c.stripe,-.018+j*.036,.058,.19,.026,.007,.006,0)
}
export function torso(m,team){
  const c=kitColors[team]
  m.shell(c.cloth,[[-.064,.148,.107],[.002,.178,.112],[.034,.164,.114],[.118,.186,.122],[.247,.206,.124],[.334,.219,.122],[.377,.215,.105],[.409,.171,.093],[.433,.09,.083],[.444,.079,.071]],'camo',22)
  m.shell(c.vest,[[.032,.17,.136],[.052,.184,.143],[.22,.202,.151],[.3,.197,.14],[.354,.154,.126],[.377,.11,.113]],'weave',20,null,[0,0,0],.78)
  // Ballistic plates with layered binding, shoulders and radio.
  m.box(c.web,0,.192,-.121,.318,.309,.068,.022,'fabric')
  m.box(c.vest,0,.194,-.137,.303,.292,.061,.016,'weave')
  for(const a of [-1,1]){
    m.box(c.web,.124*a,.355,-.022,.067,.15,.241,.019,'fabric',[.11,0,.12*a])
    m.box(c.pack,.124*a,.357,-.038,.055,.147,.23,.011,'weave',[.11,0,.12*a])
    m.box(black,.125*a,.316,-.157,.06,.064,.018,.004,'poly')
    for(let j=-1;j<=1;j++)m.box(c.web,.125*a,.316+j*.018,-.167,.048,.012,.009,.002,'fabric')
    for(let j=0;j<4;j++){
      m.box(c.web,.184*a,.086+j*.043,0,.043,.026,.17,.004,'weave')
      m.box(c.pack,.183*a,.089+j*.043,0,.047,.014,.147,.003,'fabric')
    }
  }
  for(let j=0;j<5;j++)m.box(c.web,0,.079+.037*j,-.172,.28,.018,.011,.002,'fabric')
  for(let j=-1;j<=1;j++)pouch(m,c,j*.091,.103,-.203,.087,.149,.065)
  m.box(black,0,.294,-.174,.168,.065,.009,.002,'poly')
  m.label(patch(team),0,.294,-.18,.16,.057,[0,pi,0])
  m.box(gun,.086,.223,-.199,.074,.069,.044,.009,'poly',[.09,0,-.26])
  for(let j=0;j<4;j++)m.box(black,.086,.208+j*.01,-.224,.045,.005,.006,.001,'poly',[0,0,-.26])
  m.box(c.stripe,-.085,.227,-.189,.084,.017,.014,.002,'fabric')
  // Pack, hydration tube, breather and elastic retaining straps.
  m.box(c.web,0,.218,.151,.331,.372,.153,.037,'fabric')
  m.box(c.pack,0,.23,.207,.288,.319,.126,.032,'weave')
  m.box(c.vest,0,.22,.263,.228,.228,.05,.022,'fabric')
  m.box(c.stripe,0,.285,.289,.172,.026,.006,.001,'fabric')
  for(let j=0;j<4;j++)m.box(c.web,0,.152+j*.027,.289,.187,.014,.008,.002,'weave')
  for(const sign of [-1,1])m.box(c.web,.085*sign,.218,.273,.027,.301,.028,.004,'fabric')
  m.box(c.web,-.178,.223,.148,.074,.223,.091,.011,'weave')
  m.box(black,-.178,.353,.148,.062,.089,.061,.004,'poly')
  m.rod(gun,V(-.18,.384,.149),V(-.208,.637,.165),.004,'poly',.003)
  m.rod(black,V(-.18,.384,.149),V(-.185,.431,.152),.009,'poly',.007)
  for(let i=0;i<9;i++){
    const ang=i*pi/9,a=ang+pi/9
    m.rod(black,V(.138,.33+.108*Math.sin(ang),.157*Math.cos(ang)),V(.138,.33+.108*Math.sin(a),.157*Math.cos(a)),.008,'poly')
  }
  // Neck scarf has independently slanted folds to hide the joint during turns.
  m.tube(c.web,0,.461,-.015,.09,.103,.164,null,'weave')
  m.shell(c.web,[[.382,.12,.097],[.411,.134,.132,0,-.021],[.443,.122,.133,0,-.019],[.452,.115,.124,0,-.019],[.477,.117,.133,0,-.021],[.491,.109,.118,0,-.02],[.526,.099,.108]],'fabric',24)
  for(let i=0;i<3;i++){
    const r=.127-i*.008
    m.shell(i%2?c.web:c.pack,[[-.021,r-.014,r-.021],[-.01,r,r],[0,r+.001,r+.002],[.014,r-.007,r],[.018,r-.014,r-.01]],'fabric',22,[.11*Math.sin(i*2),.21*i,.2*Math.sin(i*5.2+.5)],[0,.422+.029*i,-.031])
  }
}
export function helmet(m,team){
  const c=kitColors[team]
  m.shell(black,[[-.131,.038,.04,0,-.041],[-.111,.068,.084,0,-.029],[-.071,.086,.099,0,-.019],[-.018,.097,.112],[.031,.098,.115],[.08,.083,.1],[.11,.05,.059]],'weave',24)
  m.shell(pad,[[-.126,.04,.043,0,-.043],[-.101,.071,.071,0,-.04],[-.072,.086,.074,0,-.049],[-.045,.091,.07,0,-.059],[-.028,.079,.063,0,-.068],[-.009,.037,.029,0,-.095]],'fabric',18,null,[0,0,0],.83)
  for(let i=0;i<3;i++)m.box(black,0,-.079+i*.012,-.125,.072-i*.006,.006,.009,.003,'poly')
  // Wraparound goggles with individual tinted lenses, bridge, brow gasket and highlights.
  m.egg(black,0,.003,-.079,.211,.081,.077,'poly')
  m.box(gun,0,.015,-.131,.028,.024,.015,.005,'poly')
  for(const sign of [-1,1]){
    const lens=new T.BufferGeometry(),v=[],shade=[],index=[]
    const outline=[]
    for(let i=0;i<=12;i++){
      const t=i/12,a=.003+.095*t,h=.026+.009*Math.sin(Math.PI*t)-.004*t
      const low=.007-.04*Math.min(t/.3,1)+.011*t+.013*Math.pow(t,7)
      const depth=-.14+.047*t*t
      outline.push([V(sign*a,low,depth+.004),V(sign*a,h,depth)])
      for(let j=0;j<=9;j++){
        const q=j/9,idx=i*10+j
        v.push(sign*a,low+q*(h-low),depth+.004*(1-q)-.008*Math.sin(Math.PI*q))
        shade.push((.28+.23*t+.37*q+(j>=6?.74:0))*(1-.28*Math.sin(t*8)))
        if(i&&j){
          if(sign>0)index.push(idx-11,idx-10,idx,idx,idx-1,idx-11)
          else index.push(idx-11,idx,idx-10,idx,idx-11,idx-1)
        }
      }
    }
    lens.setAttribute('position',new T.Float32BufferAttribute(v,3));lens.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
    lens.setIndex(index);lens.computeVertexNormals();m.add(lens,team?0x477589:0xb86a32,'visor')
    for(let j=0;j<2;j++)for(let i=0;i<12;i++)m.rod(0x191e20,outline[i][j],outline[i+1][j],.005,'poly',.005,6)
    m.rod(black,outline[12][0],outline[12][1],.009,'poly')
    m.rod(black,outline[0][0],outline[0][1],.004,'poly')
    m.box(0xc2c0aa,.038*sign,.019,-.138,.024,.001,.003,0,'visor',[-.07,-sign*.35,.076*sign])
    m.box(black,sign*.097,.008,-.039,.021,.047,.077,.006,'poly')
    m.box(c.web,.1*sign,.004,-.048,.022,.031,.051,.004,'weave')
  }
  m.shell(c.cap,[[.021,.111,.137],[.031,.118,.144],[.062,.115,.139],[.097,.101,.122],[.126,.07,.086],[.139,.043,.051],[.144,.022,.027],[.146,.004,.005]],'paint',24)
  m.shell(c.web,[[.022,.119,.144],[.026,.12,.144],[.034,.12,.145],[.041,.117,.144]],'weave',24)
  m.shell(c.pack,[[.086,.11,.132],[.089,.108,.129],[.12,.082,.102],[.142,.045,.057],[.149,.009,.013]],'camo',24)
  m.box(c.web,0,.039,.114,.133,.093,.063,.022,'fabric')
  m.box(c.stripe,0,.046,.147,.089,.021,.005,.001,'weave')
  // Helmet rail, night optics attachment bracket and headset ear cups.
  m.box(black,0,.079,-.131,.073,.067,.019,.005,'alloy',[-.41,0,0])
  m.box(gun,0,.077,-.142,.053,.049,.009,.003,'steel',[-.41,0,0])
  m.box(dark,0,.076,-.147,.029,.026,.008,.002,'poly',[-.41,0,0])
  for(const sign of [-1,1]){
    m.box(black,.11*sign,.058,-.001,.021,.033,.173,.005,'alloy',[.05,0,0])
    for(let j=-2;j<=2;j++)m.tube(lead,sign*.123,.058,.034*j,.005,.005,.004,Z,'steel',8)
    m.box(c.stripe,.111*sign,.081,-.009,.014,.016,.074,.002,'weave')
    m.egg(dark,.109*sign,-.014,.004,.061,.123,.093,'poly')
    m.box(c.cap,.129*sign,-.014,.006,.041,.094,.077,.019,'paint')
    m.box(c.web,.148*sign,-.014,.006,.011,.065,.048,.005,'poly')
    m.tube(gun,sign*.155,-.009,-.003,.014,.014,.012,Z,'steel')
    m.rod(gun,V(.14*sign,-.042,.02),V(.152*sign,.058,.041),.004,'steel')
    m.rod(gun,V(.14*sign,-.042,-.02),V(.152*sign,.058,-.028),.004,'steel')
    m.rod(gun,V(.124*sign,.057,0),V(.152*sign,.058,.04),.006,'steel')
  }
  m.rod(black,V(.136,-.035,-.022),V(.124,-.072,-.128),.005,'poly')
  m.rod(black,V(.124,-.072,-.128),V(.04,-.084,-.151),.005,'poly')
  m.egg(pad,.041,-.084,-.151,.043,.023,.024,'weave')
}
function cloth(m,c,length,top,bottom,n,kind='camo'){
  const sections=[]
  for(let j=0;j<=n;j++){
    const p=j/n
    const r=bottom*(1-p)+top*p+.004*Math.sin(j*1.67)+.004*Math.cos(j*.79)
    sections.push([-length*(1-p),r*.94,r,.003*Math.sin(j*.74),.004*Math.cos(j*1.35)])
  }
  m.shell(c,sections,kind,14)
}
export function thigh(m,team,sign){
  const c=kitColors[team]
  cloth(m,c.cloth,.414,.106,.077,21)
  m.egg(c.cloth,0,-.039,0,.208,.193,.215,'camo')
  m.box(c.pack,.075*sign,-.178,.007,.065,.188,.15,.019,'weave')
  m.box(c.web,.106*sign,-.132,.008,.025,.058,.149,.005,'fabric')
  for(let i=0;i<2;i++){
    const h=-.217-.073*i
    m.tube(c.web,0,h,0,.096-i*.002,.096-i*.002,.029,null,'fabric')
    m.box(gun,.092*sign,h,-.026,.027,.033,.058,.005,'poly')
  }
  if(sign===1)m.box(black,.118,-.19,0,.051,.204,.09,.015,'poly',[.14,0,0])
  m.egg(c.web,0,-.405,0,.167,.163,.167,'fabric')
}
export function shin(m,team){
  const c=kitColors[team]
  cloth(m,c.cloth,.324,.084,.066,17)
  m.box(c.web,0,-.035,-.06,.154,.186,.081,.03,'weave')
  m.box(pad,0,-.036,-.093,.119,.149,.051,.022,'poly')
  for(let i=0;i<3;i++)m.box(gun,0,-.033-i*.022,-.117,.082,.011,.012,.003,'poly')
  m.tube(c.web,0,-.147,0,.087,.085,.031,null,'fabric',14)
  m.tube(c.pack,0,-.277,0,.078,.073,.045,null,'weave',14)
}
export function boot(m,team){
  const c=kitColors[team]
  m.tube(c.web,0,.059,0,.071,.069,.15,null,'weave',14)
  m.box(c.web,0,-.034,-.048,.139,.122,.263,.037,'weave')
  m.box(black,0,-.079,-.053,.146,.047,.268,.014,'poly')
  m.box(pad,0,-.041,-.145,.141,.073,.093,.02,'poly')
  for(let i=0;i<6;i++)m.box(trim,0,.016+i*.015,-.107+.007*i,.094,.009,.011,.002,'fabric',[.15,0,i%2?.16:-.16])
}

