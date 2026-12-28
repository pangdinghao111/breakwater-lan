import { spawns } from '../shared/map.js';
import { move } from '../shared/physics.js';
import { W } from '../shared/weapons.js';
import { combat, command, throwables, drop, ammo } from './combat.js';
import { objective, tickBomb, roundStart, finish, releaseBomb } from './rounds.js';
import { trainerInput, addTrainers } from './training.js';

const idle = Object.freeze({x:0,z:0,fire:false,jump:false,crouch:false,walk:false,ads:false,use:false});

export function resetControls(p) {
  p.input = idle;
  p.inputs = [];
  p.rx = 0;
  p.wasFire = false;
  p.wasUse = false;
}

export function createPlayer(id, name, team, bot = false) {
  const p = {
    id,name,team,bot,online:true,ready:bot,seq:0,lastSeq:-1,
    ...spawns[team][0],pitch:0,vx:0,vy:0,vz:0,grounded:true,crouch:false,
    hp:0,armor:0,helmet:false,kit:false,weapon:'p1',inv:{},loadout:'r1',sidearm:'p1',
    walk:false,ads:false,streak:0,shots:0,hits:0,headshots:0,kills:0,deaths:0,
    cash:0,respawn:0,shield:0,reload:0,life:0
  };
  resetControls(p);
  return p;
}

export class Match {
  constructor(room) {
    this.room = room;
    this.config = room.config;
    this.reset();
  }
  get mode() { return this.room.mode; }
  get players() { return this.room.players; }
  get goal() { return this.mode === 'train' ? 0 : this.config[this.mode].goal; }
  get active() { return this.phase === 'live' || this.phase === 'planted'; }
  get online() { return [...this.players.values()].filter(p => p.online); }
  get living() { return this.online.filter(p => p.hp > 0); }
  event(type, data) { this.room.publish({ t:'e', type, ...data }); }
  effect(type, p, extra = {}) { this.event(type, { id:p.id,x:p.x,y:p.y,z:p.z,...extra }); }
  clearField() {
    Object.assign(this,{drops:[],grenades:[],smokes:[],history:[],bomb:null,nextObject:1});
  }
  reset() {
    this.clearField();
    this.bots=this.mode==='train' && this.config.training.bots>0;
    Object.assign(this,{phase:'lobby',score:[0,0],losses:[0,0],round:0,winner:-1,reason:'',until:0,infinite:this.config.training.infinite});
    for (const p of this.players.values()) {
      if (p.bot) { this.players.delete(p.id); continue; }
      const clean = createPlayer(p.id,p.name,p.team);
      Object.assign(p,clean,{online:!!p.ws});
    }
  }
  start(now) {
    this.clearField();
    this.phase = 'live';
    this.round = 1;
    this.until = this.mode === 'tdm' ? now + this.config.tdm.seconds * 1000 : 0;
    if (this.mode === 'bomb') return roundStart(this, now, true);
    if (this.mode === 'train') addTrainers(this, createPlayer);
    for (const p of this.online) this.spawn(p, now);
    this.room.full = true;
  }
  spawn(p, now, carry = false) {
    const team = this.online.filter(o => o.team === p.team);
    const spots = spawns[p.team];
    let spawn = p.spawn || spots[(Math.max(team.indexOf(p), 0) + p.deaths) % spots.length];
    if (!p.spawn) {
      const free = s => !this.living.some(o => o !== p && Math.hypot(s.x-o.x,s.z-o.z) < .84);
      if (!free(spawn)) spawn = spots.find(free) || spawn;
    }
    resetControls(p);
    if (p.bot) {
      p.spawnAt=now;
      p.alertAt=0;
      p.destination=0;
      p.flinchUntil=0;
    }
    const bomb = this.mode === 'bomb';
    if (!carry) {
      const loadout = bomb ? ['p1','knife'] : [p.loadout,p.sidearm,'knife','he','smoke','flash'];
      p.inv = Object.fromEntries(loadout.map(key => [key,ammo(key)]));
      p.armor = bomb || p.target ? 0 : 100;
      p.helmet = !bomb && !p.target;
      p.kit = false;
    } else {
      delete p.inv.bomb;
      for (const key of Object.keys(p.inv)) p.inv[key] = ammo(key);
    }
    if (!bomb) p.cash = 16000;
    Object.assign(p, spawn, {life:p.life+1,hp:100,pitch:0,grounded:true,crouch:false,vx:0,vy:0,vz:0,
      weapon:Object.keys(p.inv).sort((a,b)=>W[a].slot-W[b].slot)[0],
      walk:false,ads:false,streak:0,reload:0,respawn:0,fireAt:0,lastShot:0,drawAt:0,stepAt:0,
      shield:this.mode === 'tdm' ? now + this.config.tdm.shield * 1000 :
        this.mode==='train' && !p.bot ? now+4000 : 0
    });
  }
  detach(p, explicit) {
    releaseBomb(this,p);
    if (explicit && this.active && this.mode === 'bomb' && p.hp > 0) drop(this,p,Date.now(),p.weapon);
  }
  command(p,m,now,warn) {
    if (m.t==='bots') {
      if (this.mode!=='train' || typeof m.value!=='boolean' || m.value===this.bots) return;
      this.bots=m.value;
      if (this.bots) {
        addTrainers(this,createPlayer,false);
        for (const actor of this.players.values()) {
          if (actor.bot && !actor.target) this.spawn(actor,now);
        }
      } else {
        for (const actor of this.players.values()) {
          if (actor.bot && !actor.target) this.players.delete(actor.id);
        }
      }
      this.room.roster();
      return;
    }
    command(this,p,m,now,warn);
  }
  damage(p, victim, amount, weapon, head, origin, now) {
    if (!this.active || victim.hp <= 0 || victim.shield > now) return 0;
    if (p.team === victim.team && victim !== p) return 0;
    const damage = Math.min(victim.hp, Math.max(1, Math.round(amount)));
    victim.hp -= damage;
    this.event('hurt',{id:p.id,victim:victim.id,damage,x:origin.x,y:origin.y,z:origin.z});
    if (victim.hp > 0) return damage;
    victim.deaths++;
    victim.reload = victim.streak = 0;
    victim.vx = victim.vz = victim.vy = 0;
    resetControls(victim);
    if (p !== victim) {
      p.kills++;
      if (this.mode === 'tdm') this.score[p.team]++;
      if (this.mode === 'bomb') p.cash = Math.min(16000,p.cash+300);
    }
    this.event('kill',{id:p.id,victim:victim.id,weapon,head});
    const main = Object.keys(victim.inv).find(key => W[key].slot===1);
    if (!victim.bot && this.mode !== 'train') drop(this,victim,now,main || victim.weapon);
    if (this.mode === 'bomb') releaseBomb(this,victim);
    else {
      victim.respawn = now + 1000*(this.mode === 'tdm' ? this.config.tdm.respawn : this.config.training.respawn);
      if (this.mode === 'tdm' && this.score[p.team] >= this.goal) finish(this,p.team,'达到击杀目标');
    }
    return damage;
  }
  input(p,now) {
    if (p.bot) return trainerInput(this,p,now);
    const fresh = p.inputs.shift();
    if (fresh) {
      p.seq = fresh.seq;
      p.rx = now;
      p.input = fresh;
      return fresh;
    }
    // Keep continuous motion briefly through packet jitter. A missing packet
    // is neither a new fire/jump command nor a semi-auto trigger release.
    if (now - p.rx > 120) p.input = idle;
    return {...p.input,yaw:p.yaw,pitch:p.pitch,fire:false,jump:false,repeated:true};
  }
  rewind(at,now) {
    const time = Math.max(now-230, Math.min(now,at-85));
    let a = this.history[0], b = a;
    if (!a) return this.living;
    for (const frame of this.history) {
      b = frame;
      if (frame.time >= time) break;
      a = frame;
    }
    const f = Math.min(1, Math.max(0,(time-a.time)/Math.max(1,b.time-a.time)));
    return this.living.map(p=>{
      const start=a.people.get(p.id), end=b.people.get(p.id);
      if (!start || !end || start.life!==p.life || end.life!==p.life) return p;
      return { ...start, x:start.x+(end.x-start.x)*f, y:start.y+(end.y-start.y)*f,
        z:start.z+(end.z-start.z)*f, crouch:f<.5?start.crouch:end.crouch };
    });
  }
  step(now) {
    if (this.mode === 'bomb') tickBomb(this,now);
    else if (this.mode === 'tdm' && now>=this.until) {
      return finish(this, this.score[0] === this.score[1] ? -1 : Number(this.score[1] > this.score[0]), '比赛时间结束');
    }
    if (this.phase === 'end' || this.phase === 'over') return;
    const people = this.online;
    const commands = new Map();
    for (const p of people) {
      if (p.hp <= 0 && p.respawn && now >= p.respawn) this.spawn(p,now);
      const input = this.input(p,now);
      if (p.hp <= 0) continue;
      if (Number.isFinite(input.yaw)) { p.yaw=input.yaw; p.pitch=input.pitch; }
      p.ads = !!input.ads && W[p.weapon].slot<3 && !p.reload && p.drawAt<=now;
      p.walk = !!input.walk;
      commands.set(p,input);
      if (!this.active) continue;
      const grounded = p.grounded, lastVy = p.vy;
      if (!p.target) move(p,input,1/60,people);
      const speed = Math.hypot(p.vx,p.vz);
      if (grounded && !p.grounded && p.vy>0) this.effect('jump',p);
      if (!grounded && p.grounded && lastVy < -1.7) this.effect('land',p);
      if (p.grounded && speed>1.0 && !p.crouch && !p.walk && now>p.stepAt) {
        const floor = p.x>12 && p.z<4 && p.z>-10 ? 'metal' : 'stone';
        this.effect('step',p,{mat:floor});
        p.stepAt = now + Math.min(550,1520/speed);
      }
    }
    const frame = new Map();
    for (const p of this.living) {
      const {id,life,hp,team,x,y,z,crouch,yaw,pitch} = p;
      frame.set(id,{id,life,hp,team,x,y,z,crouch,yaw,pitch});
    }
    this.history.push({time:now,people:frame});
    if (this.history.length > 18) this.history.shift();
    if (!this.active) return;
    this.drops = this.drops.filter(d=>d.until>now);
    this.smokes = this.smokes.filter(d=>d.until>now);
    for (const [p,input] of commands) {
      if (p.hp <= 0 || !this.active) continue;
      const using = objective(this,p,input,now);
      if (!using) combat(this,p,input,now);
      if (!input.repeated) p.wasFire = input.fire;
      p.wasUse = input.use;
    }
    if (this.active) throwables(this,now);
  }
}

