import { W, gear, spread, direction } from '../shared/weapons.js';
import { trace, eye, floorAt } from '../shared/physics.js';
import { releaseBomb } from './rounds.js';

export const ammo = key => ({ ammo:W[key].mag, reserve:W[key].reserve });
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const bySlot = (p, slot) => Object.keys(p.inv).find(k=>W[k].slot===slot);

export function equip(game,p,weapon,now) {
  if (!Object.hasOwn(p.inv,weapon) || p.weapon === weapon) return;
  p.weapon = weapon;
  p.ads = false;
  p.reload = p.streak = 0;
  p.drawAt = now+W[weapon].draw;
  game.effect('switch',p,{weapon});
}

function fallback(game,p,now) {
  equip(game,p,bySlot(p,1) || bySlot(p,2) || 'knife',now);
}

export function drop(game,p,now,weapon=p.weapon) {
  if (weapon === 'bomb') return releaseBomb(game,p);
  if (!Object.hasOwn(p.inv,weapon) || weapon==='knife') return;
  const y = floorAt(p.x,p.z,p.y+.38);
  const item = {id:game.nextObject++,x:p.x,y,z:p.z,weapon,...p.inv[weapon],until:now+45000};
  game.drops.push(item);
  if (game.drops.length>32) game.drops.shift();
  delete p.inv[weapon];
  if (p.weapon === weapon) fallback(game,p,now);
}

export function pickup(game,p,now) {
  let best = 1.8, item;
  for (const d of game.drops) {
    const r = distance(d,p);
    if (r >= best || (W[d.weapon].slot===4 && p.inv[d.weapon])) continue;
    const start = eye(p);
    const dir = {x:d.x-start.x,y:d.y+.18-start.y,z:d.z-start.z};
    const size = Math.hypot(dir.x,dir.y,dir.z) || .001;
    const wall = trace(start,{x:dir.x/size,y:dir.y/size,z:dir.z/size},size);
    if (wall.distance+.04 < size) continue;
    best = r; item = d;
  }
  if (!item) return;
  game.drops.splice(game.drops.indexOf(item),1);
  const key = item.weapon, slot = W[key].slot;
  const old = bySlot(p,slot);
  if (slot<3 && old) drop(game,p,now,old);
  p.inv[key] = {ammo:item.ammo,reserve:item.reserve};
  equip(game,p,key,now);
}

export function reload(game,p,now) {
  const gun = W[p.weapon], item = p.inv[p.weapon];
  if (gun.slot>2 || !item || item.ammo >= gun.mag || item.reserve<=0 || p.reload || now < p.drawAt) return;
  p.reload = now + gun.reload;
  p.ads = false;
  game.effect('reload',p,{weapon:p.weapon});
}

function buy(game,p,key,now,warn) {
  if (game.mode === 'bomb' && game.phase !== 'buy') return warn('购买阶段已结束');
  const isGear = Object.hasOwn(gear,key);
  if (!isGear && (!Object.hasOwn(W,key) || ['bomb','knife'].includes(key))) return;
  const price = game.mode==='bomb' ? (isGear ? gear[key] : W[key].price) : 0;
  if (price>p.cash) return warn('余额不足');
  if (isGear) {
    if (key==='kit' && p.team!==1) return warn('只有防守方可购买拆除工具');
    if (key==='armor' ? p.armor===100 : p[key]) return warn('已装备');
    p[key] = key==='armor' ? 100 : true;
  } else {
    const slot=W[key].slot;
    if (p.inv[key] && game.mode==='bomb') return warn('已装备');
    // A free selection replaces the same slot, without producing loot.
    const old=bySlot(p,slot);
    if (slot<3 && old && old!==key) {
      if (price) drop(game,p,now,old);
      else delete p.inv[old];
    }
    if (slot===1) p.loadout=key;
    if (slot===2) p.sidearm=key;
    p.inv[key] = ammo(key);
    if (p.weapon===key) p.reload=0;
    equip(game,p,key,now);
  }
  p.cash -= price;
}

export function command(game,p,m,now,warn) {
  if (m.t==='infinite' && game.mode==='train') { game.infinite=!!m.value; return; }
  if (p.hp<=0 || !(game.active || game.phase==='buy')) return;
  if (m.t==='buy') buy(game,p,m.weapon,now,warn);
  if (m.t==='switch') equip(game,p,m.weapon,now);
  if (m.t==='drop') drop(game,p,now);
  if (m.t==='reload') reload(game,p,now);
}

export function combat(game,p,input,now) {
  const key = p.weapon, gun=W[key], inv=p.inv[key];
  if (!inv) return;
  if (p.reload && now>=p.reload) {
    const refill=Math.min(gun.mag-inv.ammo,inv.reserve);
    inv.reserve-=refill; inv.ammo+=refill; p.reload=0;
  }
  if (now-p.lastShot > Math.max(300,gun.delay*1.6)) p.streak=0;
  if (!input.fire || (!gun.auto && p.wasFire) || p.reload || now < p.drawAt || now < p.fireAt || gun.slot===5) return;
  if (!inv.ammo) return reload(game,p,now);
  const infinite=game.mode==='train' && !p.bot && game.infinite;
  const origin=eye(p);
  p.fireAt=Math.max(now-14,p.fireAt) + gun.delay;
  p.lastShot=now;
  p.shield=0;
  if (gun.slot===4) {
    const dir=direction(p.yaw,p.pitch+.11);
    const item={weapon:key,id:game.nextObject++,owner:p.id,team:p.team,...origin,
      vx:dir.x*16+p.vx,vy:dir.y*16+2,vz:dir.z*16+p.vz,until:now+(key==='flash'?1450:1850)};
    game.grenades.push(item);
    if (!infinite) delete p.inv[key];
    fallback(game,p,now);
    return;
  }
  if (gun.slot<3 && !infinite) inv.ammo--;
  p.shots++;
  const previous=p.bot ? game.living : game.rewind(input.at,now);
  const hits=[];
  let landed=false, headshot=false;
  const bloom=spread(p,input,p.streak)+(p.bot?.045:0);
  p.streak=Math.min(60,p.streak+1);
  for (let i=0;i<(gun.pellets||1);i++) {
    const dir=direction(p.yaw,p.pitch,bloom);
    const h=trace(origin,dir,gun.range,previous,p.id,gun.slot===1 && key!=='shotgun');
    if (h.mat==='flesh') {
      const v=game.players.get(h.id);
      h.damage=0;
      if (v && v.hp>0 && v.shield<=now && v.team!==p.team) {
        let amount=gun.damage*h.mult;
        if (v.armor>0 && (!h.head || v.helmet) && gun.slot!==3) {
          const absorbed=Math.min(amount*(1-gun.pen),v.armor*2);
          amount-=absorbed;
          v.armor=Math.max(0,v.armor-Math.ceil(absorbed*.5));
        }
        h.damage=game.damage(p,v,amount,key,!!h.head,origin,now);
        if (h.damage>0) { landed=true; if (h.head) headshot=true; }
      }
    }
    hits.push(h);
  }
  if (landed) p.hits++;
  if (headshot) p.headshots++;
  game.event('shot',{ id:p.id,weapon:key,...origin,hits });
}

function detonate(game,g,now) {
  const {x,y,z,weapon,owner,id} = g;
  game.event('blast',{id:owner,x,y,z,weapon});
  if (weapon==='smoke') {
    game.smokes.push({id,x,y,z,weapon,until:now+14000});
    if (game.smokes.length>18) game.smokes.shift();
    return;
  }
  const shooter=game.players.get(owner) || {id:owner,team:g.team,cash:0,kills:0};
  for (const v of game.living) {
    const dest=eye(v), r=distance(g,dest);
    const limit=weapon==='flash'?22:9;
    if (r>=limit || r<.001) continue;
    const dir={x:(dest.x-x)/r,y:(dest.y-y)/r,z:(dest.z-z)/r};
    if (trace(g,dir,r).distance < r-.01) continue;
    if (weapon==='flash') {
      const forward=direction(v.yaw,v.pitch);
      const dot=-(forward.x*dir.x+forward.y*dir.y+forward.z*dir.z);
      const duration=Math.round(3500*(1-r/limit)*(.16+.84*Math.max(0,dot)));
      if (v.bot) v.flinchUntil=Math.max(v.flinchUntil,now+duration);
      game.event('flash',{victim:v.id,duration});
    } else {
      game.damage(shooter,v,142*(1-r/limit)*(v.armor?.85:1),weapon,false,g,now);
    }
  }
}

export function throwables(game,now) {
  for (let i=game.grenades.length-1;i>=0;i--) {
    const g=game.grenades[i];
    if (now >= g.until) {
      game.grenades.splice(i,1);
      detonate(game,g,now);
      continue;
    }
    if (g.rest) continue;
    g.vy-=14/60;
    const speed=Math.hypot(g.vx,g.vy,g.vz) || .0001;
    const dir={x:g.vx/speed,y:g.vy/speed,z:g.vz/speed};
    const h=trace(g,dir,speed/60+.06);
    if (h.mat!=='air') {
      const dot=g.vx*h.nx+g.vy*h.ny+g.vz*h.nz;
      for (const a of ['x','y','z']) {
        const n=h['n'+a];
        g[a]=h[a]+n*.065;
        g['v'+a]=(g['v'+a]-1.57*dot*n)*.73;
      }
      if (speed>2.5) game.event('bounce',{id:g.owner,x:g.x,y:g.y,z:g.z,weapon:g.weapon,mat:h.mat});
      if (speed<1.65 && h.ny>0) g.rest=true;
    } else {
      g.x+=g.vx/60;g.y+=g.vy/60;g.z+=g.vz/60;
    }
  }
}
