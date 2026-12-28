import { sites } from '../shared/map.js';
import { eye, trace } from '../shared/physics.js';
import { ammo, equip, pickup } from './combat.js';

const near = (p,q,r) => Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<=r;
const pay = (p,amount) => {p.cash=Math.min(p.cash+amount,16000);};
const blank = {actor:0,action:'',progress:0};
const atFoot = p => ({x:p.x,y:p.y,z:p.z});

export function finish(g,winner,reason) {
  Object.assign(g,{phase:'over',winner,reason,until:0});
  g.room.full=true;
}

export function roundStart(g, now, opening=false) {
  g.clearField();
  if (!opening) g.round++;
  const halftime = !opening && g.round === g.goal;
  if (halftime) {
    g.score.reverse();
    g.losses=[0,0];
    for (const p of g.players.values()) p.team = 1-p.team;
    g.room.roster();
    g.event('tip',{message:'半场换边 · 经济已重置'});
  }
  Object.assign(g,{phase:'buy',until:now+g.config.bomb.buySeconds*1000,winner:-1,reason:''});
  for (const p of g.players.values()) {
    if (opening || halftime) p.cash=1000;
    g.spawn(p,now,!opening && !halftime && p.hp>0);
  }
  const attackers=g.online.filter(p=>p.team===0);
  const carrier=attackers[(g.round-1)%attackers.length] || [...g.players.values()].find(p=>p.team===0);
  if (carrier) {
    carrier.inv.bomb=ammo('bomb');
    g.bomb={carrier:carrier.id,...atFoot(carrier),site:'',planted:false,...blank};
    if (!carrier.online) releaseBomb(g,carrier);
  }
  g.room.full=true;
}

function roundWin(g,team,reason,now) {
  g.score[team]++;
  g.losses[team]=0;
  g.losses[1-team]++;
  for (const p of g.players.values()) pay(p,p.team===team ? 3250 : Math.min(3400,900+g.losses[p.team]*500));
  if (g.score[team]>=g.goal) return finish(g,team,reason);
  Object.assign(g,{phase:'end',winner:team,reason,until:now+g.config.bomb.endSeconds*1000});
  g.room.full=true;
}

export function tickBomb(g,now) {
  if (g.phase==='end') {
    if (now>=g.until) roundStart(g,now);
    return;
  }
  if (g.phase==='buy' && now>=g.until) {
    g.phase='live';
    g.until=now+g.config.bomb.roundSeconds*1000;
  }
  if (!g.active) return;
  const planted=g.phase==='planted';
  const living=g.living;
  if (now>=g.until) {
    if (planted) {
      const {x,y,z}=g.bomb;
      g.event('blast',{id:0,x,y,z,weapon:'bomb'});
    }
    return roundWin(g,planted ? 0 : 1,planted ? '信标引爆' : '防守超时获胜',now);
  }
  if (g.bomb?.actor && !living.some(p=>p.id===g.bomb.actor)) Object.assign(g.bomb,blank);
  for (const t of [1,0]) {
    if ((planted && t===0) || living.some(p=>p.team===t)) continue;
    const pending=[...g.players.values()].some(p=>p.team===t && !p.online && p.hp>0 && now-p.offlineAt<8000);
    if (pending) continue;
    if (!g.online.some(p=>p.team===t)) return finish(g,1-t,'对方已离开');
    return roundWin(g,1-t,t===0?'进攻方全灭':'防守方全灭',now);
  }
}

function removeDevice(g,p,now) {
  delete p.inv.bomb;
  if (p.weapon==='bomb') equip(g,p,'knife',now);
}

export function releaseBomb(g,p) {
  const b=g.bomb;
  if (!b) return;
  if (b.actor===p.id) Object.assign(b,blank);
  if (b.carrier!==p.id) return;
  Object.assign(b,{carrier:0,...atFoot(p)});
  removeDevice(g,p,Date.now());
}

function visible(p,b) {
  const o=eye(p), v={x:b.x-o.x,y:b.y+.2-o.y,z:b.z-o.z};
  const d=Math.hypot(v.x,v.y,v.z) || .001;
  return trace(o,{x:v.x/d,y:v.y/d,z:v.z/d},d).distance>=d-.01;
}

export function objective(g,p,input,now) {
  const b=g.bomb;
  if (b?.carrier===p.id) Object.assign(b,atFoot(p));
  if (!input.use) {
    if (b?.actor===p.id) Object.assign(b,blank);
    return false;
  }
  if (b && !b.carrier && !b.planted && p.team===0 && near(p,b,1.85) && visible(p,b)) {
    b.carrier=p.id;
    p.inv.bomb=ammo('bomb');
    return true;
  }
  const site=b?.carrier===p.id && sites.find(s=>Math.hypot(p.x-s.x,p.z-s.z)<=s.r);
  const defuse=b?.planted && p.team===1 && near(p,b,1.85) && visible(p,b);
  const stable=p.grounded && Math.hypot(p.vx,p.vz)<.55;
  if ((!site && !defuse) || !stable || (b.actor && b.actor!==p.id)) {
    if (b?.actor===p.id) Object.assign(b,blank);
    if (!p.wasUse) pickup(g,p,now);
    return false;
  }
  if (b.actor!==p.id) {
    p.reload=0;
    b.actor=p.id; b.action=defuse?'defuse':'plant';
    g.useSince=now;
  }
  const settings=g.config.bomb;
  const duration=defuse ? (p.kit ? settings.defuse*.6 : settings.defuse) : settings.plant;
  b.progress=Math.min(1,(now-g.useSince)/(duration*1000));
  if (b.progress>=1) {
    Object.assign(b,blank);
    pay(p,300);
    if (defuse) roundWin(g,1,'信标已拆除',now);
    else {
      removeDevice(g,p,now);
      Object.assign(b,{carrier:0,site:site.name,...atFoot(p),planted:true});
      g.phase='planted';
      g.until=now+settings.fuse*1000;
      g.room.full=true;
    }
  }
  return true;
}
