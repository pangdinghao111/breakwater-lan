import { WebSocketServer } from 'ws';
import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addresses, createHTTP } from './http.js';
import { Room, clean } from './room.js';

const defaults = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const validModes = new Set(['tdm', 'bomb', 'train']);
const hz = 60;
const codeAlphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const code = () => Array.from({ length: 5 }, () => codeAlphabet[randomInt(codeAlphabet.length)]).join('');

export async function startServer(port = defaults.port, config = defaults, host = '0.0.0.0') {
  const rooms = new Map();
  let ticks = 0, ips = [], nextId = 1;
  const server = createHTTP(() => ({
    title: 'Breakwater', port, ips, tick: hz, ticks,
    uptime: Math.floor(process.uptime()), rss: process.memoryUsage.rss(),
    rooms: [...rooms.values()].filter(r => r.mode !== 'train' && r.humans().length).map(r => ({
      code: r.code, name: r.name, mode: r.mode, count: r.humans().length, phase: r.game.phase
    }))
  }));
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    let allowed = true;
    try {
      if (req.headers.origin) allowed = new URL(req.headers.origin).host === req.headers.host;
    } catch { allowed = false; }
    if (!allowed || req.url !== '/ws' || wss.clients.size >= config.maxRooms * 12) return socket.destroy();
    socket.setNoDelay(true);
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
  });
  wss.on('connection', ws => {
    let credit = 200, last = performance.now();
    ws.lastPong = last;
    ws.on('pong', () => { ws.lastPong = performance.now(); });
    ws.on('error', () => ws.terminate());
    const send = packet => { if (ws.readyState === 1) ws.send(JSON.stringify(packet)); };
    ws.on('message', (buf, binary) => {
      const start = performance.now();
      credit = Math.min(200, credit + (start - last) * .14) - 1;
      last = start;
      if (credit < 0 || binary) return ws.close(1008);
      let m;
      try { m = JSON.parse(buf); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'p') {
        if (Number.isFinite(m.ts)) send({ t: 'p', ts: m.ts, now: Date.now() });
        return;
      }
      if (m.t === 'leave') {
        ws.room?.leave(ws, true);
        send({ t: 'left' });
        return;
      }
      if (ws.room) return ws.room.message(ws.player, m);
      if (m.t !== 'j') return;
      let room;
      if (m.code) {
        room = rooms.get(clean(m.code, 5).toUpperCase());
        if (!room) return send({ t: 'error', message: '房间不存在或已经关闭' });
      } else {
        if (m.token) return send({ t:'error', message: '重连失败，请重新进入' });
        if (rooms.size >= config.maxRooms) return send({ t: 'error', message: '房间数量已达上限' });
        let key = code();
        while (rooms.has(key)) key = code();
        room = new Room(key, clean(m.room, 20) || '灯塔港 ' + key, validModes.has(m.mode) ? m.mode : 'tdm', config, () => nextId++);
        rooms.set(key, room);
      }
      room.join(ws, m, send);
    });
    ws.on('close', () => ws.room?.leave(ws, false));
  });

  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, () => { server.off('error', fail); ok(); });
  });
  port = server.address().port;
  ips = addresses(port);
  const heartbeat = setInterval(() => {
    ips = addresses(port);
    for (const ws of wss.clients) {
      if (performance.now() - ws.lastPong > 12500 || ws.bufferedAmount > 512 * 1024) ws.terminate();
      else if (ws.readyState === 1) ws.ping();
    }
  }, 4000);
  // Fixed 60 Hz even if a Windows timer wakes late. Cap catch-up after sleep.
  const step = 1000 / hz;
  let previous = performance.now(), debt = 0;
  const loop = setInterval(() => {
    const time = performance.now();
    debt = Math.min(8 * step, debt + time - previous);
    previous = time;
    const wallTime = Date.now();
    while (debt >= step) {
      debt -= step;
      ticks++;
      const now = wallTime - Math.round(debt);
      for (const [key, room] of rooms) {
        if (!room.step(now, ticks)) rooms.delete(key);
      }
    }
  }, 4);
  return {
    port, ips, rooms,
    close() {
      clearInterval(loop); clearInterval(heartbeat);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      server.closeAllConnections();
      return new Promise(resolve => server.close(resolve));
    }
  };
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? defaults.port);
  try {
    const service = await startServer(port);
    console.log('断潮行动 · BREAKWATER\n游戏服务已启动');
    console.log('本机游戏地址：http://localhost:' + service.port);
    for (const url of service.ips) console.log('局域网游戏地址：' + url);
    if (!service.ips.length) console.log('未发现局域网 IPv4，请检查网络连接。');
    console.log('关闭服务可按 Ctrl+C。');
  } catch (error) {
    console.error(error.code === 'EADDRINUSE' ? '端口 ' + port + ' 被占用，请更换端口。' : error.message);
    process.exitCode = 1;
  }
}
