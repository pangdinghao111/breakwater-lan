import {cached,group,pi,V,X,Z,printed} from './meshKit.js'
const black=0x16191a,steel=0x393e41,rubber=0x24282a,silver=0x81868a,anod=0x292e31,sand=0xb49a6c,orange=0xf1a736, dark=0x080c0e
const rotSide=[0,-pi/2,0],rotTop=[-pi/2,0,0]
export const specs={
 r1:{length:.455,muzzle:.603,color:0x8d8067,trim:0x44423b,mag:.095,sight:.106},
 r2:{length:.40,muzzle:.589,color:0x474e4b,trim:0x67583e,mag:.102,sight:.106},
 sniper:{length:.49,muzzle:.824,color:0x737960,trim:0x3b4035,mag:.097,sight:.108},
 smg:{length:.267,muzzle:.373,color:0x454c51,trim:0x21262b,mag:.08,sight:.092},
 shotgun:{length:.47,muzzle:.738,color:0x686665,trim:0x615245,mag:.108,sight:.08},
 p1:{pistol:true,length:.143,muzzle:.156,color:0x494f52,trim:0x2b3031,mag:-.035,sight:.055},
 p2:{pistol:true,length:.18,muzzle:.21,color:0x8c8675,trim:0x4a3b31,mag:-.035,sight:.061},
 knife:{melee:true},he:{thrown:true},smoke:{thrown:true},flash:{thrown:true},bomb:{device:true}
}
function plate(id){return printed('plate_'+id,(ctx,w,h)=>{
 ctx.fillStyle='#e3ded0';ctx.font='bold 38px Consolas';ctx.fillText('B·W   '+id.toUpperCase()+'   //   07',4,42)
 ctx.fillStyle='#d8d3bb';ctx.font='25px Consolas';ctx.fillText('PORTO LUME    8426910',5,76)
 for(let j=5;j<318;j+=7)ctx.fillRect(j,88,1+((j*33)%5),32)
},324,128)}
function insignia(id){
  return printed('optics'+id,(c,w,h)=>{
    c.fillStyle='#26282a';c.fillRect(0,0,w,h)
    c.fillStyle='#aaa89e';c.font='bold 59px Consolas';c.fillText('BW',22,65)
    c.fillStyle='#d6ad63';c.font='bold 52px Consolas';c.fillText('REFLEX',137,65)
    c.fillStyle='#999a91'
    for(let i=0;i<19;i++)c.fillRect(25+i*18,h-20,9,7)
  },376,111)
}
function wear(m,id){
  // Fine chipped edges are baked once into narrow strips, with no extra image requests.
  const strip=printed('alloy-edge',(ctx,w,h)=>{
    let seed=3321
    const rng=()=>((seed=Math.imul(seed,48271)>>>0)/4294967296)
    for(let j=0;j<620;j++){
      const u=rng()*w,y=rng()**3*h,sz=.22+rng()**2
      ctx.fillStyle=['#aca690','#706953','#222423','#c7bda7'][j%4]
      ctx.fillRect(u,y,sz*12,sz*1.8)
    }
  },1024,48)
  m.label(strip,.0236,.029,-.076,.158,.008,[0,pi/2,0])
  m.label(strip,-.0236,.027,-.076,.153,.008,rotSide)
  m.label(strip,-.0236,-.001,-.075,.139,.006,[0,-pi/2,pi])
  m.label(strip,0,.032,.0747,.054,.005)
  m.label(strip,0,.0378,-.067,.028,.139,rotTop)
  for(let i=0;i<6;i++){
    m.box(i===1?orange:steel,-.028,.034,.057+i*.0028,.014,.005,.0008,0,'steel')
  }
  if(id==='r1'){
    m.label(insignia(id),0,.072,-.0117,.034,.009)
    m.label(strip,0,.128,-.029,.039,.003)
    m.label(strip,-.02805,.112,-.053,.046,.006,rotSide)
    m.label(strip,0,.1319,-.053,.032,.04,rotTop)
    for(const side of [-1,1]){
      m.tube(black,.023*side,.078,-.02,.0035,.0035,.003,X,'steel',12)
      m.tube(silver,.023*side,.078,-.0185,.0024,.0024,.001,X,'alloy',6)
      m.box(black,.023*side,.078,-.017,.004,.0007,.001,0,'steel',[0,0,.7])
    }
  }
}
function bolt(m,x,y,z,r=.004){
  m.tube(black,x,y,z,r*1.17,r*1.17,.002,Z,'steel',12)
  m.tube(silver,x-.001,y,z,r,r,.002,Z,'steel',6)
  m.tube(dark,x-.002,y,z,r*.52,r*.52,.001,Z,'poly',6)
}
function scope(m,id,s){
  const y=s.sight
  if(id==='sniper'){
    m.tube(black,0,y,-.075,.024,.024,.323,X,'alloy',24)
    for(const dir of [-1,1]){
      m.box(black,0,.071,-.07+dir*.05,.051,.04,.025,.003,'steel')
      m.ring(steel,0,y,-.07+dir*.05,.026,.005,null,'steel')
      const z=dir>0?.07:-.222,r=dir>0?.036:.044
      m.tube(anod,0,y,z-.032*dir,dir>0?r:.024,dir>0?.024:r,.051,X,'steel',24)
      m.tube(black,0,y,z+dir*.019,r,r,.062,X,'alloy',24)
      for(let i=-1;i<7;i++)m.ring(i===0?sand:steel,0,y,z+dir*.007*i,r,.0018,null,'alloy')
      m.tube(0x174153,0,y,z+dir*.051,r-.004,r-.004,.001,X,'visor',32)
    }
    m.tube(steel,0,y+.031,-.073,.019,.019,.03,null,'steel')
    for(let i=0;i<6;i++)m.ring(i===3?sand:black,0,y+.03+i*.003,-.073,.019,.001,X,'alloy')
    m.tube(anod,-.036,y,-.073,.014,.014,.032,Z,'steel')
    return
  }
  if(id==='shotgun'){
    m.box(black,0,.056,.011,.032,.015,.055,.002,'alloy')
    m.ring(steel,0,.08,.021,.017,.003,null,'alloy')
    m.box(steel,0,.062,.021,.011,.017,.012,.001,'steel')
    return
  }
  if(id==='r2'||id==='smg'){
    const z=id==='r2'?-.074:-.025,r=id==='r2'?.027:.021,len=id==='r2'?.09:.05
    m.box(black,0,(y-r+.04)*.5,z,.036,y-r-.04,len,.004,'alloy')
    m.box(steel,0,y-r,z,.053,.014,len,.003,'steel')
    for(let i=0;i<=8;i++)m.ring(i===2?s.trim:anod,0,y,z-len/2+len*i/8,r,r*.15,null,'alloy')
    m.tube(0x286482,0,y,z,r-.003,r-.003,.002,X,'glass',24)
    m.tube(anod,0,y+r+.005,z,.012,.012,.016,null,'alloy')
    m.tube(steel,-r-.007,y,z,.012,.012,.017,Z,'steel')
    m.tube(black,-r-.017,y,z,.01,.01,.004,Z,'alloy')
    m.box(silver,-r-.02,y,z,.001,.002,.014,0,'steel',[.42,0,0])
    m.egg(0xff3e1b,0,y,z,.003,.003,.003,'lamp')
    for(const a of [-1,1])m.box(0xf3823b,a*.011,y,z,.005,.001,.001,0,'lamp')
    if(id==='r2'){
      m.box(steel,-.035,0,-.337,.021,.044,.091,.004,'alloy')
      m.tube(anod,-.042,.002,-.343,.021,.021,.126,X,'alloy')
      m.tube(black,-.042,.002,-.278,.017,.017,.007,X,'poly')
      m.tube(0x76654e,-.042,.002,-.274,.013,.013,.004,X,'weave')
      for(let j=0;j<4;j++)m.ring(black,-.042,.002,-.399+j*.007,.021,.002,null,'steel')
    }
    return
  }
  const z=id==='smg'?-.068:-.053
  m.box(black,0,(y-.034+.044)*.5,z,.036,y-.078,.064,.0016,'steel')
  m.box(anod,0,y-.034,z,.054,.018,.082,.003,'alloy')
  m.box(black,0,y-.025,z,.051,.012,.067,.002,'poly')
  m.box(steel,0,y-.022,z+.022,.058,.013,.024,.003,'steel')
  m.tube(black,-.032,y-.026,z,.01,.01,.009,Z,'alloy',16)
  m.tube(silver,-.037,y-.026,z,.006,.006,.002,Z,'steel',8)
  m.box(dark,-.038,y-.026,z,.002,.002,.009,0,'steel',[.55,0,0])
  const short=id==='smg',w=short?.020:.025,h=short?.018:.022
  for(const sign of [-1,1]){
    m.box(black,w*sign,y-.004,z,.006,h*2,.047,.0014,'alloy')
    m.box(steel,(w-.003)*sign,y+h-.004,z,.006,.015,.047,.001,'alloy',[0,0,.65*sign])
    m.box(anod,(w+.0035)*sign,y-.008,z-.009,.003,.023,.019,.001,'alloy')
    m.box(rubber,sign*.01,y-.023,z+.035,.015,.009,.005,.001,'poly')
    m.box(sand,sign*.01,y-.023,z+.038,.006,.001,.001,0)
    if(sign>0)m.box(sand,sign*.01,y-.023,z+.038,.001,.006,.001,0)
  }
  m.box(steel,0,y+h+.001,z,w*2-.009,.006,.047,.002,'alloy')
  m.box(0x498391,0,y-.002,z-.014,w*2-.006,h*2-.004,.001,0,'glass')
  m.box(orange,0,y-.024,z+.036,.004,.004,.003,.0008,'lamp')
  m.egg(0xff3712,0,y,z,.0024,.0024,.0024,'lamp')
  m.ring(0xe04421,0,y,z,.008,.00048,null,'lamp')
}
function rifle(m,id,s,near){
  const l=s.length,col=s.color,trim=s.trim,smg=id==='smg',shot=id==='shotgun',long=id==='sniper',b=id==='r2'
  const casing=smg?.132:.184
  // Buffer, sliding stock, cheek rest, sling mount and recoil pad.
  m.tube(steel,0,.007,.173,.019,.019,.286,X,'steel')
  m.tube(black,0,.008,.075,.022,.022,.018,X,'alloy')
  m.ring(silver,0,.008,.085,.019,.0018,null,'steel')
  const stock=smg?.227:.324
  m.box(trim,0,.012,stock-.085,.054,.058,.162,.008,'paint')
  m.box(rubber,0,.032,stock-.094,.058,.024,.143,.007,'poly')
  if(near){
    m.box(0x25282a,0,.042,stock-.098,.047,.008,.122,.003,'weave')
    m.box(0x181b1c,0,.045,stock-.098,.038,.004,.119,.001,'weave')
    for(let j=0;j<18;j++){
      const row=j*.0064
      for(const sign of [-1,1])m.box(0x313436,.009*sign,.047,stock-.152+row,.018,.0012,.0017,0,'weave',[0,sign*.22,0])
    }
    for(const sign of [-1,1]){
      m.box(0x3d413e,.023*sign,.042,stock-.092,.003,.006,.116,.001,'poly')
      m.tube(0x464747,.022*sign,.044,stock-.148,.0028,.0028,.003,null,'steel',8)
    }
  }
  m.box(trim,0,-.038,stock-.01,.048,.132,.044,.006,'paint',[.11,0,0])
  m.box(trim,0,-.044,stock-.078,.038,.029,.153,.005,'paint',[.55,0,0])
  m.box(black,0,-.041,stock+.014,.055,.139,.014,.004,'poly',[.11,0,0])
  for(let j=0;j<6;j++)m.box(anod,-.027,.011,stock-.078+j*.009,.004,.024,.003,.001,'poly',[.21,0,0])
  m.tube(black,-.026,-.041,stock-.023,.01,.01,.008,Z,'steel')
  // Sculpted upper receiver, lower trigger housing and magazine well.
  m.shell(col,[[-.045,.017,.070,0,-.027],[-.039,.021,.079,0,-.027],[-.008,.022,.105,0,-.048],[.014,.024,.113,0,-.051],[.026,.022,.114,0,-.051],[.037,.015,.112,0,-.051],[.04,.013,.11,0,-.051]],'paint',12,null,[0,0,0],.22)
  m.box(col,0,.015,-casing*.5,.047,.049,casing+.025,.006,'paint')
  m.box(trim,0,-.028,-s.mag,.051,.057,.082,.003,'paint',[b?-.14:-.055,0,0])
  m.box(col,0,-.056,-s.mag-.002,.056,.01,.088,.002,'paint')
  m.box(trim,0,-.019,.009,.045,.043,.09,.005,'paint')
  m.box(black,0,-.099,.043,.034,.126,.057,.008,'weave',[-.29,0,0])
  for(let j=0;j<10;j++)m.box(anod,0,-.064-j*.009,.03+.0027*j,.035,.003,.052,.001,'poly',[-.29,0,0])
  m.box(steel,0,-.073,-.018,.015,.006,.079,.002,'steel')
  m.box(anod,0,-.056,-.054,.015,.033,.006,.002,'steel',[.3,0,0])
  m.box(black,0,-.053,-.009,.007,.028,.007,.002,'steel',[-.31,0,0])
  m.box(black,-.024,.012,-.067,.003,.029,.123,.001,'alloy')
  m.box(dark,-.025,.013,-.066,.003,.014,.1,.001,'poly')
  m.box(steel,.024,.008,-.051,.003,.022,.09,.002,'steel')
  if(near){
    m.box(black,.024,.011,-.067,.006,.028,.131,.003,'alloy')
    m.box(dark,.027,.014,-.066,.003,.016,.108,.001,'poly')
    m.box(0x858887,.029,.014,-.057,.003,.011,.056,.001,'steel')
    m.tube(steel,.028,-.002,-.061,.004,.004,.096,X,'alloy',12)
    for(let i=0;i<3;i++)m.tube(silver,.028,-.002,-.027-i*.033,.0043,.0043,.007,X,'steel',10)
    m.box(steel,.027,.008,.019,.019,.034,.023,.004,'alloy',[.14,.41,0])
    m.tube(silver,.022,-.021,-.045,.007,.007,.009,Z,'steel',12)
    m.box(black,.027,-.021,-.045,.003,.002,.009,0,'poly',[-.27,0,0])
    m.label(plate(id),.0267,-.032,-s.mag,.051,.019,[0,pi/2,0])
    m.box(orange,.026,.026,-.076,.003,.003,.046,0,'paint')
    m.box(trim,.026,.021,-.158,.006,.026,.023,.002,'paint')
    m.tube(steel,.03,.021,-.158,.005,.005,.004,Z,'steel',8)
    for(let i=0;i<4;i++)m.box(steel,.024,-.014,.021-i*.006,.006,.018,.003,.001,'alloy',[-.31,0,0])
  }
  m.box(steel,-.023,-.019,.016,.009,.008,.039,.003,'steel',[-.36,0,0])
  m.tube(black,-.028,-.016,.024,.007,.007,.006,Z,'alloy')
  m.box(orange,-.032,-.016,.024,.002,.002,.009,0,'lamp',[-.38,0,0])
  m.box(steel,0,.032,.064,.069,.009,.021,.002,'alloy')
  m.box(anod,-.035,.028,.063,.012,.017,.028,.003,'alloy')
  if(near){
    for(const [y,z] of [[-.019,-.038],[-.024,.045],[.015,.043],[.013,-.138],[-.035,-s.mag-.027],[.027,.016]])bolt(m,-.025,y,z)
    m.label(plate(id),-.0263,-.034,-s.mag+.002,.049,.02,rotSide)
    wear(m,id)
    m.box(orange,-.026,.029,-.075,.001,.003,.033,0)
    m.box(dark,-.0245,-.033,.013,.001,.002,.042,0)
  }
  // Vented forend wraps a free floating barrel. Mirrored rails, offset screws, sling hoop.
  m.tube(anod,0,.008,-(l+casing)*.5,.035,.035,l-casing+.018,X,'alloy',8)
  for(let i=0;i<2;i++){
    const sign=i?1:-1
    m.box(trim,sign*.022,.007,-(l+casing)*.5,.019,.044,l-casing+.02,.003,'paint')
    if(near||i===0)for(let j=casing+.012;j<l-.012;j+=.032){
      m.box(black,.0315*sign,.013,-j,.002,.01,.024,.00085,'poly')
      m.box(dark,.0315*sign,-.003,-j,.002,.005,.021,.0008,'poly')
    }
    if(near)for(const j of [l-.012,casing-.003,casing+.011])bolt(m,sign*.032,-.01,-j,.0033)
  }
  if(near)for(let j=0;j<2;j++){
    m.rod(steel,V(.032,.022,-l+.021+j*.003),V(.032,.022,-casing-.013),.001,'alloy')
  }
  if(shot) {
    m.tube(black,0,-.024,-.418,.014,.014,.49,X,'steel')
    m.box(trim,0,-.019,-.326,.064,.061,.195,.013,'weave')
    for(let i=0;i<14;i++)m.box(black,0,-.019,-.236-i*.013,.065,.062,.004,.001,'poly')
  } else if(b) {
    m.box(trim,0,-.015,-.297,.065,.043,.19,.007,'paint')
    for(let i=0;i<11;i++)m.box(black,0,-.013,-.223-i*.015,.066,.048,.004,.001,'poly')
  } else m.box(black,0,-.026,-(l+casing)*.5,.039,.013,l-casing,.002,'poly')
  m.box(black,0,.041,-(l-.046)*.5,.024,.009,l+.046,.001,'alloy')
  for(let z=.044;z>=-l;z-=near?.011:.023)m.box(steel,0,.049,z,.027,.008,.006,0,'alloy')
  m.tube(black,0,.008,-(l+s.muzzle)*.5,.012,.012,s.muzzle-l+.02,X,'steel')
  m.tube(steel,0,.008,-l,.019,.019,.022,X,'alloy')
  if(!long){
    const y=shot?.08:id==='smg'?.068:.071
    m.box(black,0,.041,-l+.016,.019,.067,.021,.002,'alloy')
    m.ring(black,0,y,-l+.013,.014,.003,null,'steel')
    m.box(steel,0,y-.008,-l+.013,.003,.016,.006,0,'steel')
    m.box(0xded8a6,0,y,-l+.01,.004,.004,.004,0,'lamp')
  }
  const muz=s.muzzle,sil=long||smg
  m.tube(anod,0,.008,-muz+(sil?.052:.029),sil?.024:.017,sil?.024:.017,sil?.105:.059,X,'steel')
  for(let i=0;i<(sil?9:5);i++)m.ring(i===4&&sil?trim:black,0,.008,-muz+.01*i,sil?.024:.017,.0018,null,'alloy')
  scope(m,id,s)
}
function pistol(m,id,s,near){
  const l=s.length
  m.box(s.trim,0,-.076,.036,.035,.133,.052,.007,'weave',[-.19,0,0])
  m.box(black,0,-.012,-l*.38,.036,.043,l+.043,.004,'paint')
  m.box(anod,0,-.046,-.021,.018,.005,.068,.002,'steel')
  m.box(anod,0,-.034,-.056,.018,.029,.006,.002,'steel')
  m.box(steel,0,-.032,-.006,.005,.023,.006,.001,'steel',[-.33,0,0])
  m.tube(steel,0,.015,-l,.011,.011,2*(s.muzzle-l),X,'steel')
  m.tube(black,0,.012,-l+.032,.011,.011,.076,X,'alloy')
  if(near)bolt(m,-.019,-.012,.018)
  m.box(black,0,-.034,.039,.027,.036,.033,.004,'poly')
  m.box(steel,0,-.018,.047,.014,.033,.012,.002,'steel',[-.32,0,0])
  for(let i=0;i<4;i++)m.box(anod,0,-.073-i*.015,.035+.0024*i,.039,.004,.056,.001,'poly')
}
function pistolSlide(m,id,s,near){
  const h=id==='p2'?.043:.034,l=s.length
  m.box(s.color,0,.015,-l*.36,.037,h,l+.055,.004,'alloy')
  m.box(steel,0,.029,-.046,.031,.015,.061,.002,'steel')
  m.box(rubber,0,.014,.041,.033,.029,.005,.002,'poly')
  for(let i=0;i<4;i++)m.box(steel,0,.012+i*.004,.044,.021,.001,.001,0,'steel')
  m.box(anod,0,s.sight-.023,.021,.037,.009,.027,.001,'steel')
  if(id==='p2'){
    m.box(s.color,0,.011,-.19,.038,.051,.037,.004,'alloy')
    for(let j=0;j<3;j++)m.box(black,0,.03,-.18-j*.011,.039,.017,.006,.001,'steel')
  }
  for(let i=0;i<8;i++)m.box(black,0,.016,.031-i*.005,.038,.027,.002,.0007,'steel',[-.3,0,0])
  m.box(black,0,.002,.046,.034,.028,.015,.004,'poly')
  for(const side of [-1,1]){
    m.box(black,.009*side,s.sight-.013,.019,.011,.027,.012,.001,'alloy')
    m.egg(0xf7ecc1,.009*side,s.sight-.005,.025,.004,.004,.003,'lamp')
  }
  m.box(black,0,s.sight-.013,-l+.015,.006,.027,.009,.001,'alloy')
  m.egg(orange,0,s.sight-.004,-l+.02,.003,.004,.003,'lamp')
  if(near){
    m.label(plate(id),-.019,.012,-.064,.04,.015,rotSide)
  }
}
function magazine(m,id,s,near){
  const slim=id==='smg'||s.pistol,w=slim?.026:.035,d=slim?.039:.067,h=s.pistol?.085:id==='sniper'?.076:id==='smg'?.18:.15
  const x=id==='r2'?-.043:id==='smg'||s.pistol?0:-.013
  m.shell(0x36393b,[[-h,w*.48,d*.48,0,x],[-h+.015,w*.50,d*.5,0,x*.8],[-h*.54,w*.52,d*.5,0,x*.2],[.02,w*.50,d*.5]],'alloy',12,null,[0,0,0],.28)
  m.box(black,0,-h,x,w+.007,.013,d+.008,.002,'poly',[x*5,0,0])
  if(!s.pistol&&near){
    for(let i=0;i<4;i++)for(const j of [-1,1]){
      m.box(black,j*w*.5,-h*.305,(i-1.5)*d*.18+x*.1,.002,h*.49,.006,.001,'steel',[x*3,0,0])
      m.box(black,j*w*.5,-h*.75,(i-1.5)*d*.18+x*.55,.002,h*.37,.006,.001,'steel',[x*7,0,0])
    }
    m.box(0x918269,0,-h*.8,x*.6,w+.004,.026,d+.004,.001,'fabric',[x*7,0,0])
    m.box(orange,0,-h*.77,x*.6,w+.005,.004,d+.005,0,'poly',[x*7,0,0])
  }
  m.tube(0xc7a067,0,.02,0,.004,.005,d*.88,X,'steel')
}
function special(m,id){
  if(id==='knife'){
    m.tube(anod,0,-.057,.035,.019,.017,.144,null,'weave',12)
    for(let i=0;i<7;i++)m.ring(black,0,-.104+i*.015,.035,.018,.002,X,'poly')
    m.box(steel,0,.012,.035,.03,.012,.073,.003,'alloy')
    m.box(0x342e24,0,-.011,.035,.031,.038,.041,.005,'weave')
    m.ring(orange,0,-.009,.035,.021,.001,X,'paint')
    m.shell(0x9ba3a4,[[.014,.003,.019],[.054,.005,.024],[.124,.004,.023],[.167,.003,.012,0,-.012],[.206,.00025,.001,0,-.024]],'steel',6,null,[0,0,.035],.76)
    m.box(steel,-.004,.083,.042,.002,.092,.008,.001,'alloy')
    for(let i=0;i<8;i++)m.box(steel,0,.039+i*.006,.058,.006,.003,.007,0,'alloy')
    return
  }
  if(id==='bomb'){
    m.box(0x464942,0,-.021,0,.205,.063,.136,.012,'camo')
    for(const i of [-1,1])m.box(black,i*.075,-.021,0,.026,.068,.138,.004,'fabric')
    m.box(anod,0,.018,.003,.113,.026,.122,.004,'alloy')
    m.box(0x0b2420,0,.033,-.024,.096,.006,.037,.002,'poly')
    const mat=printed('code',(c)=>{c.fillStyle='#f3c465';c.font='bold 88px Consolas';c.fillText('B-W   08',20,110)},512,170)
    m.label(mat,0,.037,-.024,.091,.032,rotTop)
    for(let i=-3;i<=3;i++)for(let j=0;j<3;j++)m.box(i===3?orange:steel,i*.014,.034,.008+j*.018,.012,.008,.013,.001,'poly')
    return
  }
  const he=id==='he',color=he?0x66633d:id==='smoke'?0xa5a898:0x5a6673,stripe=he?orange:id==='smoke'?0x284f39:0xe3e1d4
  if(he)m.egg(color,0,-.057,.03,.087,.11,.087,'paint',null,20)
  else m.tube(color,0,-.055,.03,.036,.036,.122,null,'paint',20)
  for(let i=-1;i<2;i+=2)m.tube(stripe,0,-.055+i*.04,.03,.037,.037,.008,null,'poly',20)
  m.tube(black,0,.009,.03,.021,.03,.035,null,'alloy')
  m.tube(steel,0,-.006,.03,.029,.028,.014,null,'steel')
  m.box(steel,0,.029,.023,.022,.018,.073,.003,'alloy')
  m.box(anod,0,-.018,-.014,.024,.096,.009,.002,'alloy',[.15,0,0])
  m.ring(silver,-.021,.025,.042,.021,.0018,[0,pi/2,0],'steel')
  if(!he){
    const tag=printed('shell'+id,(ctx)=>{ctx.fillStyle='#31312b';ctx.font='bold 82px Consolas';ctx.fillText(id==='flash'?'FL / 23':'SM / 74',12,99)},342,128)
    m.label(tag,0,-.078,.0665,.029,.012)
    for(let j=0;j<3;j++)m.ring(black,0,-.107+j*.005,.03,.036,.0011,X,'alloy')
  }
  m.tube(silver,0,.023,.03,.003,.003,.061,Z,'steel')
}
export function createGun(id='r1',near=true){
  const s=specs[id]||specs.r1
  const root=cached('receiver'+id+near,m=>s.length?(s.pistol?pistol:rifle)(m,id,s,near):special(m,id))
  const mag=group(root),slide=group(root)
  if(s.length){
    mag.add(cached('mag'+id+near,m=>magazine(m,id,s,near)))
    mag.position.set(0,s.pistol?-.057:-.056,-s.mag)
    slide.add(cached('bolt'+id+near,m=>{
      if(s.pistol)pistolSlide(m,id,s,near)
      else {
        m.box(silver,-.026,.013,-.083,.003,.012,.056,.001,'steel')
        m.box(black,-.035,.012,-.063,.023,.01,.009,.002,'alloy')
        m.tube(steel,-.046,.012,-.063,.006,.006,.018,null,'alloy')
      }
    }))
  }
  const muzzle=group(root,0,s.pistol?.015:.008,-(s.muzzle||.1))
  return {root,mag,slide,muzzle,s}
}

