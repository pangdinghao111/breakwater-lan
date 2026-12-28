import { randomBytes } from 'node:crypto';
import { Match, createPlayer, resetControls } from './game.js';

export function clean(value, length) {
  return typeof value === 'string'
    ? Array.from(value.replace(/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, length).join('')
    : '';
}
const clamp = (n, min, max) => Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : 0;
const keys = 'hp armor helmet weapon reload ads kills deaths cash seq respawn kit shots hits headshots streak grounded crouch walk shield'.split(' ');
const coords = 'x y z vx vy vz yaw pitch'.split(' ');
const stateKeys = 'phase until round winner reason infinite bots goal'.split(' ');

// The transport is ordered. Delta baselines are shared across all peers. Joining,
// dropping a roster slot or reaching the 1-second keyframe resets the baseline.
function snapshotPlayer(p, full) {
  const out = { id: p.id };
  let dirty = full;
  const prev = p.prev || (p.prev = {});
  for (const k of keys) {
    if (full || prev[k] !== p[k]) { prev[k] = out[k] = p[k]; dirty = true; }
  }
  for (const k of coords) {
    const q = (k === 'yaw' || k === 'pitch') ? 10000 : 1000;
    const value = Math.round(p[k] * q) / q;
    if (full || prev[k] !== value) { prev[k] = out[k] = value; dirty = true; }
  }
  const inv = JSON.stringify(p.inv);
  if (full || prev.inv !== inv) { out.inv = p.inv; prev.inv = inv; dirty = true; }
  return dirty ? out : null;
}

export class Room {
  constructor(code, name, mode, config, newId) {
    Object.assign(this, {code, name, mode, config, newId});
    this.players = new Map();
    this.host = 0;
    this.prev = {};
    this.game = new Match(this);
  }
  humans() { return [...this.players.values()].filter(p => !p.bot && p.online); }
  publish(packet, player = null) {
    const message = JSON.stringify(packet);
    for (const p of player ? [player] : this.players.values()) {
      const socket = p.ws;
      if (!socket || socket.readyState !== 1) continue;
      if (socket.bufferedAmount > 512 * 1024) socket.terminate();
      else socket.send(message);
    }
  }
  roster() {
    const p = Array.from(this.players.values(), ({id,name,team,ready,online,bot,target}) => ({id,name,team,ready,online,bot,target}));
    this.publish({ t:'r', host:this.host, code:this.code, name:this.name, mode:this.mode, p });
    this.full = true;
  }
  count(team) { return [...this.players.values()].filter(p => p.team === team).length; }
  join(ws, message, send) {
    const now = Date.now();
    let p;
    if (message.token) {
      p = [...this.players.values()].find(p => !p.bot && p.token === message.token);
      if (!p) return send({ t:'error', message:'重连已过期，请重新加入' });
      if (p.ws) {
        p.ws.room = null;
        p.ws.close(1000);
      }
      resetControls(p);
      p.seq = 0;
      p.lastSeq = -1;
    } else {
      if (this.players.size >= 10 || (this.mode === 'train' && this.players.size)) return send({t:'full'});
      if (this.game.phase !== 'lobby' && !(this.mode === 'tdm' && this.game.phase === 'live')) {
        return send({ t:'error', message:'比赛中，请等待房主返回大厅' });
      }
      const id = this.newId();
      const team = this.count(0) <= this.count(1) ? 0 : 1;
      p = createPlayer(id, clean(message.name, 12) || '队员' + id, team);
      if (!this.host) this.host = id;
      this.players.set(id, p);
    }
    Object.assign(p, {ws, online:true, offlineAt:0, token:randomBytes(24).toString('base64url')});
    ws.room = this;
    ws.player = p;
    // This also covers a ticket issued in the lobby while the owner was
    // offline during start. Never revive an already spawned life on reconnect.
    if (this.mode === 'tdm' && this.game.phase === 'live' && !p.life) this.game.spawn(p, now);
    send({ t:'w', id:p.id, token:p.token, code:this.code });
    if (this.mode === 'train' && this.game.phase === 'lobby') this.game.start(now);
    if (!this.players.get(this.host)?.online) this.host = p.id;
    this.roster();
    this.snapshot(now, true);
  }
  leave(ws, explicit) {
    const p = ws.player;
    if (!p || p.ws !== ws) return;
    ws.player = ws.room = p.ws = null;
    p.online = false;
    p.offlineAt = Date.now();
    p.ready = false;
    resetControls(p);
    this.game.detach(p, explicit);
    if (explicit) this.players.delete(p.id);
    if (this.host === p.id && explicit) this.host = this.humans()[0]?.id || 0;
    this.roster();
  }
  message(p, m) {
    const now = Date.now(), game = this.game;
    const warn = message => this.publish({t:'e',type:'tip',message}, p);
    if (m.t === 'i') {
      if (game.phase === 'lobby' || game.phase === 'over' || !Number.isSafeInteger(m.seq) || m.seq <= p.lastSeq) return;
      p.lastSeq = m.seq;
      const input = {
        seq:m.seq, x:clamp(m.x,-1,1), z:clamp(m.z,-1,1),
        yaw:clamp(m.yaw,-1e6,1e6), pitch:clamp(m.pitch,-1.565,1.565),
        walk:!!m.walk, crouch:!!m.crouch, jump:!!m.jump, use:!!m.use,
        ads:!!m.ads, fire:!!m.fire, at:Number.isFinite(m.at) ? clamp(m.at, now-150, now+20) : now
      };
      if (p.inputs.length >= 6) {
        // A slow render frame can supply a burst of actions. Prefer discarding
        // a redundant held sample over losing the only click in that burst.
        const redundant = p.inputs.findIndex((sample,i,q) => i>0 &&
          sample.fire===q[i-1].fire && sample.jump===q[i-1].jump && sample.use===q[i-1].use);
        p.inputs.splice(Math.max(0,redundant),1);
      }
      p.inputs.push(input);
      return;
    }
    if (m.t === 'again' && p.id === this.host && game.phase === 'over') {
      game.reset();
      this.roster();
      return;
    }
    if (game.phase === 'lobby') {
      if (m.t === 'ready') p.ready = !!m.ready;
      else if (m.t === 'team' && (m.team === 0 || m.team === 1) && p.team !== m.team) {
        if (this.count(m.team) >= 5) return warn('该阵营已满');
        p.team = m.team; p.ready = false;
      } else if (m.t === 'mode' && this.host === p.id && (m.mode === 'bomb' || m.mode === 'tdm')) {
        this.mode = m.mode;
        for (const member of this.players.values()) member.ready = false;
      } else if (m.t === 'start' && this.host === p.id) {
        const people = this.humans();
        if (![0,1].every(team => people.some(o => o.team === team))) return warn('双方至少各有一名队员');
        if (!people.every(o => o.ready)) return warn('请等待全员准备');
        game.start(now);
      } else return;
      this.roster();
    } else if (typeof m.weapon === 'string' || ['drop','reload','infinite','bots'].includes(m.t)) {
      game.command(p, m, now, warn);
    }
  }
  snapshot(now, full) {
    const game = this.game;
    const msg = {t:'s',now,full,p:[]};
    for (const player of this.players.values()) {
      if (!player.online) continue;
      const item = snapshotPlayer(player, full);
      if (item) msg.p.push(item);
    }
    for (const key of stateKeys) {
      if (full || game[key] !== this.prev[key]) msg[key] = this.prev[key] = game[key];
    }
    for (const key of ['score','bomb','smokes','drops','grenades']) {
      const value = JSON.stringify(game[key]);
      if (full || value !== this.prev[key]) {
        this.prev[key] = value;
        msg[key] = game[key];
      }
    }
    this.full = false;
    this.publish(msg);
  }
  step(now, ticks) {
    if (ticks % 15 === 0) {
      let changed = false;
      for (const p of this.players.values()) {
        if (!p.online && now - p.offlineAt > this.config.rejoinSeconds * 1000) {
          this.game.detach(p, true);
          this.players.delete(p.id);
          changed = true;
        }
      }
      const host = this.players.get(this.host);
      if (!host || (!host.online && now - host.offlineAt > 4000)) {
        const id = this.humans()[0]?.id;
        if (id && this.host !== id) { this.host = id; changed = true; }
      }
      if (changed) this.roster();
    }
    if (![...this.players.values()].some(p => !p.bot)) return false;
    if (!this.humans().length) return true;
    if (!['lobby','over'].includes(this.game.phase)) this.game.step(now);
    const full = this.full || ticks % 60 === 0;
    if (full || (ticks % 2 === 0 && this.game.phase !== 'lobby' && this.game.phase !== 'over')) this.snapshot(now, full);
    return true;
  }
}
