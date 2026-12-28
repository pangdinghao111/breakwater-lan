// Medium/long distance meshes keep the skeleton and team panels. No decal or bump passes.
import {X,V,cached} from './meshKit.js'
import {kitColors} from './meshUniform.js'
const black=0x202325,pad=0x393a38
export function fieldPart(m,team,i,sign){
  const c=kitColors[team],slot=i<8?i:i-5
  switch(slot){
    case 0:
      m.shell(c.cloth,[[-.08,.132,.098],[.014,.173,.115],[.103,.167,.111]],'poly',10)
      m.tube(c.web,0,.053,0,.169,.183,.064,null,'poly',10)
      for(const s of [-1,1])m.box(c.pack,.157*s,.022,-.083,.082,.123,.065,0)
      break
    case 1:
      m.shell(c.vest,[[0,.171,.129],[.14,.191,.15],[.29,.209,.151],[.369,.199,.123],[.428,.13,.09]],'poly',12)
      m.box(c.web,0,.214,-.118,.309,.28,.077,0)
      m.box(c.pack,0,.22,.168,.301,.359,.177,.026)
      m.box(c.stripe,0,.279,.262,.18,.035,.012,0)
      m.box(black,0,.297,-.16,.162,.057,.018,0)
      for(const s of [-1,1])m.box(c.pack,.128*s,.342,-.032,.058,.144,.212,0)
      for(let j=-1;j<=1;j++)m.box(c.pack,j*.091,.108,-.194,.079,.15,.076,0)
      m.tube(c.web,0,.47,-.026,.096,.126,.141,null,'poly',10)
      m.rod(black,V(-.169,.3,.149),V(-.21,.635,.146),.006,'poly',.004,6)
      break
    case 2:
      m.shell(black,[[-.12,.057,.087,0,-.021],[-.042,.095,.119,0,-.012],[.041,.101,.108]],'poly',10)
      m.shell(c.cap,[[.021,.12,.141],[.064,.114,.134],[.13,.078,.093],[.144,.027,.04]],'poly',12)
      m.box(c.lens,0,0,-.112,.184,.056,.035,.014)
      for(const s of [-1,1])m.box(c.web,s*.112,-.013,0,.049,.12,.079,.014)
      m.box(c.stripe,0,.042,.139,.094,.025,.013,0)
      break
    case 3:
      m.shell(c.cloth,[[-.325,.065,.068],[-.161,.074,.081],[-.014,.085,.089],[.065,.051,.052]],'camo',9)
      m.box(c.pack,sign*.062,-.12,0,.064,.147,.121,0)
      m.tube(c.stripe,0,-.174,0,.092,.09,.05,null,'poly',9)
      m.box(c.stripe,.082*sign,-.17,0,.03,.04,.13,0)
      break
    case 4:
      m.shell(c.cloth,[[-.218,.053,.053],[-.185,.063,.062],[-.142,.06,.062],[-.126,.074,.071],[-.014,.067,.067],[.017,.06,.061]],'camo',9)
      m.tube(black,0,-.249,0,.056,.046,.097,null,'poly',9)
      break
    case 5:
      m.shell(c.cloth,[[-.43,.077,.079],[-.37,.089,.083],[-.341,.081,.084],[-.225,.096,.096],[-.07,.108,.107],[.012,.104,.107]],'camo',10)
      m.box(c.pack,.087*sign,-.171,0,.061,.16,.122,0)
      m.tube(c.web,0,-.224,0,.1,.098,.036,null,'poly',10)
      break
    case 6:
      m.shell(c.cloth,[[-.33,.064,.066],[-.287,.077,.076],[-.244,.066,.068],[-.182,.084,.08],[-.051,.088,.08],[.047,.079,.077]],'camo',9)
      m.box(pad,0,-.018,-.077,.13,.158,.062,.017)
      break
    case 7:
      m.tube(c.web,0,.037,0,.078,.069,.173,null,'poly',10)
      m.box(c.web,0,-.042,-.049,.143,.117,.26,.022)
      m.box(black,0,-.084,-.048,.147,.039,.265,0)
  }
}
export function fieldGun(id,spec){
  return cached('fieldGun'+id,m=>{
    const g=spec
    if(g.length){
      if(g.pistol){
        m.box(g.color,0,.014,-.042,.041,.046,g.length+.044,0)
      } else {
        m.tube(black,0,.008,-g.muzzle*.5,.014,.014,g.muzzle,X,'poly',8)
        m.box(g.color,0,.006,-.078,.053,.075,.25,0)
        m.box(black,0,.053,-.04,.042,.037,.045,0)
        m.egg(black,-.027,-.025,id==='smg'?-.186:-.255,.087,.071,.11,'poly',null,8)
        m.box(g.trim,0,.003,-(g.length+.169)*.5,.066,.073,g.length-.169,0)
        m.box(g.trim,0,0,.181,.048,.065,.27,0)
        m.box(black,0,-.03,.309,.052,.134,.044,0)
        if(id==='sniper')m.tube(black,0,.103,-.057,.03,.03,.35,X,'poly',10)
        else m.box(black,0,.064,-.04,.051,.084,.072,0)
        m.box(pad,0,-.123,-g.mag,.036,.18,.062,0)
        m.box(black,0,.008,-g.muzzle+.035,.036,.036,.07,0)
      }
      m.box(pad,0,-.087,.039,.038,.132,.054,0)
    }else if(g.melee){
      m.box(0x90989a,0,.101,.028,.013,.181,.046,0)
    }else if(g.device){
      m.box(pad,0,-.025,0,.203,.068,.14,0)
    }else m.tube(gunColor(id),0,-.05,.034,.036,.038,.136,null,'poly',8)
    m.egg(black,.019,-.094,.052,.079,.105,.082,'poly',null,8)
  })
}
function gunColor(id){return id==='he'?0x56573b:id==='smoke'?0x868785:0x35404a}

