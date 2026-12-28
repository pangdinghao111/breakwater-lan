// Breakwater's sound bank is entirely synthesized here. Each patch is rendered
// once to a short mono buffer. Spatial filters and room returns run in Web Audio.
import { eye, trace } from '../shared/physics.js';
import { W, direction } from '../shared/weapons.js';

const TAU = 2 * Math.PI;
const rate = 24000;
const clamp = (x,a,b)=>Math.max(a,Math.min(b,x));
const pick = (a,b)=>a+Math.random()*(b-a);
const point = p=>p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z);
function random(seed) {
  let state=seed;
  return ()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return (state>>>0)/2147483648-1;
  };
}

// Body pitch, muzzle transient, report decay, breech delay and tail density.
const reports = {
  r1:[92,1.07,.139,.053,.66],r2:[121,.94,.122,.041,.62],
  sniper:[62,1.22,.225,.096,.95],smg:[149,.81,.086,.033,.43],
  p1:[165,.96,.084,.048,.34],p2:[101,1.17,.149,.064,.56],
  shotgun:[75,.92,.201,.102,1.1],he:[51,.52,.31,.144,1.2],bomb:[40,.49,.4,.16,1.44]
};

function sample(ctx,key) {
  const rng=random(92147+[...key].reduce((v,c)=>((v*31)^c.charCodeAt(0))|0,0));
  const report=reports[key];
  const length=report?Math.ceil(rate*report[2]*5.5):Math.floor(rate*(key==='wind'?4:key==='flash'?1.72:.54));
  const buffer=ctx.createBuffer(1,length,rate), data=buffer.getChannelData(0);
  let low=0,sub=0,mid=0,slow=0;
  for(let i=0;i<length;i++){
    const t=i/rate,n=rng();
    low+=(n-low)*.12; sub+=(low-sub)*.04; mid+=(n-mid)*.52;slow+=(sub-slow)*.016;
    const hi=n-mid, body=mid-low;
    let value=0;
    if(report) {
      const [hz,crack,decay,rack,density]=report;
      const e=Math.exp(-t/decay), q=t-rack;
      // Sudden high-pressure front, dropping pitch, then diffuse low end.
      const impulse=Math.sin(TAU*(hz*t+2.5*(1-Math.exp(-125*t))))*Math.exp(-t/(decay*.33));
      value=(hi*.88+body*1.3)*crack*Math.exp(-t/.012);
      value+=e*(1.3*low+.65*body)*density+impulse*.73+sub*2.8*e;
      if(q>0) value+=Math.exp(-q/.021)*(body*.52+hi*.28+sub*1.4);
      if(key==='shotgun' && t>.017) value+=mid*.74*Math.exp(-48*(t-.017));
      if(key==='he'||key==='bomb') value+=slow*6.2*e+body*.24*e*Math.sin(t*113);
      value=Math.tanh(value*2.3)*.78;
    } else if(key==='wind') {
      // Integer cycles keep the wind envelope continuous at the loop point.
      value=(slow*2.8+sub*.53+low*.12)*(1+.17*Math.sin(t*TAU*.75)+.2*Math.cos(t*TAU*.25));
    } else if(key==='flash') {
      value=.48*mid*Math.exp(-t*17)+.075*Math.sin(t*TAU*2820)*Math.exp(-t*3.2);
    } else if(key==='stone' || key==='metal' || key==='land' || key==='jump') {
      const floor=key==='metal', hard=key==='land', lift=key==='jump';
      const q=t-(hard?.073:.05);
      value=(sub*2.8+low*.42+body*.34)*Math.exp(-t*26);
      if(q>0)value+=(low*.83+hi*.12)*Math.exp(-q*19);
      value+=Math.sin(TAU*((hard?68:104)*t+.64*(1-Math.exp(-86*t))))*.41*Math.exp(-t*35);
      if(floor) value+=.145*(Math.sin(1714*t)+Math.sin(3266*t))*Math.exp(-t*20);
      if(lift) value=value*.35+body*.24*Math.sin(Math.min(.22,t)*14.28)**2*Math.exp(-t*7);
    } else if(key==='knife'||key==='cloth') {
      value=(body*.52+hi*.14+low*.86)*Math.sin(Math.min(t,.21)*14.96)**2*Math.exp(-t*6);
    } else if(key==='debris'||key==='impact'||key==='hurt'){
      const flesh=key==='hurt';
      value=(low*1.56+body*(flesh?.31:.93)+sub*1.6)*Math.exp(-t*(flesh?28:41));
      if(key==='debris' && t>.04)value+=hi*.38*Math.sin(183*t)**8*Math.exp(-t*12);
      if(key==='impact')value+=(.29*Math.sin(9733*t)+.11*Math.sin(16042*t))*Math.exp(-t*21);
    } else {
      const [hz,ring,noise,decay]=timbre[key]||timbre.ui;
      const tone=Math.sin(TAU*hz*t)+.51*Math.sin(TAU*hz*1.57*t)+.3*Math.sin(TAU*hz*2.18*t);
      value=ring*tone*Math.exp(-t/decay)+noise*(hi*.81+body+low*1.36)*Math.exp(-t/.012);
    }
    const fade=key==='wind'?360:42;
    data[i]=value*Math.min(1,i/7,(length-i)/fade);
  }
  return buffer;
}

const timbre={
  case:[2960,.14,.38,.046],bolt:[424,.14,.84,.023],mag:[216,.2,.65,.032],
  bounce:[586,.19,.76,.063],hit:[1075,.21,.52,.014],head:[2150,.21,.5,.043],
  start:[708,.26,.09,.071],end:[281,.32,.16,.089],beep:[1160,.21,.03,.044],
  ui:[830,.19,.18,.016]
};

function reflections(ctx,destination,indoor) {
  const channels=2;
  const hz=ctx.sampleRate;
  const impulse=ctx.createBuffer(channels,Math.ceil(hz*(indoor?.79:.53)),hz);
  for(let ch=0;ch<channels;ch++){
    const data=impulse.getChannelData(ch);
    const next=random(56717+ch*237);
    const first=indoor?.009:.044;
    let smooth=0;
    for(let i=Math.ceil(hz*first);i<data.length;i++) {
      smooth+=(next()-smooth)*.38;
      const t=i/hz;
      data[i]=smooth*(indoor?.024:.011)*Math.exp(-(t-first)*(indoor?7.7:11.4));
    }
    const taps=indoor?[.012,.019,.034,.059]:[.055,.109,.163,.208];
    taps.forEach((t,i)=>{data[Math.floor((t+.003*ch)*hz)]+=(.31-i*.061)*(ch&&i%2?-1:1);});
  }
  const bus=ctx.createConvolver();
  bus.normalize=false;
  bus.buffer=impulse;
  bus.connect(destination);
  return bus;
}

export class Sound {
  constructor(){
    this.ctx=null;
    this.level=.7;
    this.cache=new Map();
    this.voices=new Set();
    this.isInside=false;
    this.position=null;
    this.checkRoof=0;
  }
  unlock(){
    const AC=globalThis.AudioContext || globalThis.webkitAudioContext;
    if(!AC) return;
    try {
      if(!this.ctx){
        const ctx=this.ctx=new AC({latencyHint:'interactive'});
        this.master=ctx.createGain();
        const limit=ctx.createDynamicsCompressor();
        limit.threshold.value=-13;limit.ratio.value=6;limit.knee.value=8;
        limit.attack.value=.002;limit.release.value=.115;
        this.bus=limit;
        limit.connect(this.master).connect(ctx.destination);
        this.master.gain.value=this.level;
        this.ambience=ctx.createGain();this.ambience.gain.value=0;
        const wind=ctx.createBufferSource();
        wind.buffer=this.get('wind');wind.loop=true;
        wind.connect(this.ambience).connect(limit);
        this.wind=wind;
        wind.start();
        this.openAir=reflections(ctx,limit,false);
        this.indoor=reflections(ctx,limit,true);
        this.get('r1');
        this.get('stone');
      }
      if(this.ctx.state==='suspended'||this.ctx.state==='interrupted') this.ctx.resume().catch(()=>{});
    } catch { this.close(); }
  }
  close(){
    if(!this.ctx)return;
    for(const voice of this.voices) voice.source.stop();
    this.voices.clear();
    this.cache.clear();
    this.ctx.close?.().catch(()=>{});
    this.ctx=null;
  }
  get(key){
    if(!this.cache.has(key)) this.cache.set(key,sample(this.ctx,key));
    return this.cache.get(key);
  }
  volume(value){
    if(!Number.isFinite(value))return;
    this.level=clamp(value,0,1);
    if(this.ctx)this.master.gain.setTargetAtTime(this.level,this.ctx.currentTime,.018);
  }
  listen(p){
    const ctx=this.ctx;
    const old=!!this.position;
    this.position=point(p)?eye(p):null;
    if(!ctx)return;
    if(!this.position){
      if(old)this.ambience.gain.setTargetAtTime(0,ctx.currentTime,.18);
      return;
    }
    const {x,y,z}=this.position;
    const forward=direction(p.yaw||0,p.pitch||0);
    const listener=ctx.listener;
    if(listener.positionX){
      for(const k of ['X','Y','Z']){
        listener['position'+k].value=this.position[k.toLowerCase()];
        listener['forward'+k].value=forward[k.toLowerCase()];
      }
    } else {
      listener.setPosition(x,y,z);
      listener.setOrientation(forward.x,forward.y,forward.z,0,1,0);
    }
    if(!old || this.checkRoof<=ctx.currentTime){
      this.checkRoof=ctx.currentTime+.18;
      this.isInside=trace(this.position,{x:0,y:1,z:0},6).mat!=='air';
      this.ambience.gain.setTargetAtTime(this.isInside?.018:.066,ctx.currentTime,.21);
    }
  }
  acoustics(position){
    if(!this.position||!point(position))return {distance:0,blocked:false,position:null};
    const x=position.x-this.position.x,y=position.y-this.position.y,z=position.z-this.position.z;
    const distance=Math.hypot(x,y,z);
    const blocked=distance>1 && trace(this.position,{x:x/distance,y:y/distance,z:z/distance},distance).distance<distance-.18;
    return {distance,blocked,position:distance>.05?position:null};
  }
  play(key,level,space={},speed=1,delay=0,send=.11,reloadId=0){
    const ctx=this.ctx;
    if(!ctx||ctx.state==='closed'||this.level<=0)return;
    const {position,distance=0,blocked=false}=space;
    if(distance>75 || (this.voices.size>36 && distance>17))return;
    if(this.voices.size>=60){
      const oldest=this.voices.values().next().value;
      oldest.source.stop();
      this.voices.delete(oldest);
    }
    const source=ctx.createBufferSource();
    source.buffer=this.get(key);
    source.playbackRate.value=speed;
    const voice={source,reloadId};
    this.voices.add(voice);
    const volume=ctx.createGain();
    const strength=level*(blocked?.31:1)/(1+Math.max(0,distance-2)*.095);
    volume.gain.value=strength;
    const nodes=[source,volume];
    let end=volume;
    source.connect(volume);
    if(position){
      const filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.Q.value=.45;
      filter.frequency.value=blocked?1280:clamp(15500/(1+distance*.075),2100,16200);
      const pan=ctx.createPanner();
      pan.panningModel='equalpower';
      pan.rolloffFactor=0;
      pan.positionX.value=position.x;
      pan.positionY.value=position.y;
      pan.positionZ.value=position.z;
      volume.connect(filter).connect(pan);end=pan;
      nodes.push(filter,pan);
    }
    end.connect(this.bus);
    if(send>0){
      const wet=ctx.createGain();
      wet.gain.value=send*(this.isInside?1.2:.7)*(1+Math.min(distance*.033,.9));
      end.connect(wet).connect(this.isInside?this.indoor:this.openAir);
      nodes.push(wet);
    }
    source.onended=()=>{
      for(const node of nodes)node.disconnect();
      this.voices.delete(voice);
    };
    source.start(ctx.currentTime+delay+Math.min(.18,distance/343));
  }
  event(m,myId){
    if(!this.ctx||!m||!this.level)return;
    const self=m.id===myId;
    const spatial=self && m.type!=='blast' && m.type!=='bounce' ? null : m;
    const space=this.acoustics(spatial);
    const weapon=m.weapon;
    switch(m.type) {
      case 'shot': {
        if(weapon==='knife')this.play('knife',.86,space,pick(1.15,1.45));
        else if(reports[weapon]) {
          const strength=weapon==='sniper'?1.02:weapon==='smg'?.61:weapon==='p1'?.64:.81;
          this.play(weapon,strength,space,pick(.973,1.025),0,.59);
          if(self)this.play('bolt',.21,space,pick(.92,1.12),.037,.04);
        }
        if(m.hits?.length)this.impacts(m.hits);
        break;
      }
      case 'reload': {
        const scale=(W[weapon]?.reload||2000)*.001;
        for(const [name,dt,g,pitch] of [['cloth',.02,.56,.86],['mag',.17,.57,.81],['bolt',.25,.36,1.45],
          ['cloth',.41,.62,.8],['mag',.59,.72,1.09],['bolt',.63,.35,.86],['bolt',.81,.56,.9],['bolt',.875,.61,1.14]])
          this.play(name,g,space,pitch,dt*scale,.16,m.id);
        break;
      }
      case 'switch':
        for(const v of this.voices)if(v.reloadId===m.id)v.source.stop();
        this.play('cloth',.52,space,1.25);
        this.play('bolt',.44,space,1.03,.13);
        break;
      case 'jump': this.play('jump',.51,space,pick(.88,1.21));break;
      case 'land': this.play('land',.78,space,pick(.83,1.07),0,.34);break;
      case 'step':
        this.play(m.mat==='metal'?'metal':'stone',self?.41:.67,space,pick(.84,1.18),0,.22);
        break;
      case 'bounce': this.play('bounce',.62,space,pick(.78,1.21),0,.27);break;
      case 'blast':
        if(weapon==='bomb'||weapon==='he')this.play(weapon,1.24,space,pick(.92,1.04),0,.76);
        else if(weapon==='flash')this.play('p1',.72,space,1.31,0,.45);
        else {
          this.play('mag',.74,space,.74);
          this.play('knife',.75,space,.29,.05,.24);
        }
        break;
      case 'flash': if(m.victim===myId)this.play('flash',clamp(m.duration/2200,.18,.78),{},1,0,0);break;
      case 'hurt': if(m.victim===myId)this.play('hurt',.72,space,pick(.73,.97));break;
    }
  }
  impacts(hits){
    for(const h of hits.slice(0,2)){
      if(h.mat==='air'||h.mat==='flesh')continue;
      const a=this.acoustics(h);
      if(a.distance<15)this.play(h.mat==='metal'?'impact':'debris',.48,a,pick(.91,1.11),.017,.21);
    }
  }
  cue(key){
    const gain={ui:.42,start:.72,end:.75,head:.72,hit:.67,case:.37,beep:.74}[key];
    if(!gain)return;
    this.play(key,gain,{},key==='case'?pick(.92,1.14):1,0,key==='case'?.16:0);
  }
}
