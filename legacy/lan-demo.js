#!/usr/bin/env node
// 局域网联机小游戏 demo「抢星星」：一个文件，不装任何依赖。
// 用法：一个人运行  node lan-demo.js  （可选端口：node lan-demo.js 9000），
//       同一局域网的其他人用浏览器打开它打印出来的地址即可一起玩。最多 8 人。
'use strict';
const http = require('http'), crypto = require('crypto'), os = require('os');

const PORT = parseInt(process.argv[2], 10) || 8123;
const W = 960, H = 540, SPEED = 230, R = 16, STAR_R = 10, STARS = 6, MAX = 8, TICK = 50;
const COLORS = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#fd79a8'];

const players = new Map(); // id -> {id,name,color,x,y,dx,dy,score,sock}
let stars = [], nextId = 1, nextStar = 1;
const rnd = (a, b) => a + Math.random() * (b - a);
function fillStars() { while (stars.length < STARS) stars.push({ id: nextStar++, x: Math.round(rnd(30, W - 30)), y: Math.round(rnd(30, H - 30)) }); }
fillStars();

// ---------- 网页 ----------
const PAGE = `<!doctype html><html lang="zh"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>抢星星 · 局域网联机 demo</title>
<style>
html,body{margin:0;height:100%;background:#12151c;color:#e8eaf0;font:14px/1.5 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}
#wrap{display:flex;flex-direction:column;align-items:center;height:100%}
#bar{width:100%;max-width:960px;display:flex;gap:12px;align-items:center;padding:6px 10px;box-sizing:border-box}
#st{margin-left:auto}.ok{color:#2ecc71}.bad{color:#e74c3c}
canvas{background:#1c2130;border-radius:8px;max-width:100%;touch-action:none}
#join{position:fixed;inset:0;background:rgba(10,12,18,.92);display:flex;align-items:center;justify-content:center}
#join div{background:#1c2130;padding:24px 28px;border-radius:10px;text-align:center}
input,button{font:inherit;padding:8px 12px;border-radius:6px;border:1px solid #3a4258;background:#12151c;color:#e8eaf0}
button{background:#3498db;border-color:#3498db;cursor:pointer}
#rank{margin:0;padding:0;list-style:none;display:flex;gap:14px;flex-wrap:wrap}
#rank i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:4px}
</style></head><body><div id="wrap">
<div id="bar"><b>抢星星</b><ul id="rank"></ul><span id="st" class="bad">未连接</span></div>
<canvas id="c" width="${W}" height="${H}"></canvas>
<div style="opacity:.6;padding:4px">方向键或 WASD 移动；手机按住屏幕往哪边拖就往哪边走。碰到星星得 1 分。</div>
</div>
<div id="join"><div><h3 style="margin-top:0">抢星星 · 局域网联机 demo</h3>
<input id="nm" maxlength="12" placeholder="起个名字"> <button id="go">进入</button>
<p id="tip" style="opacity:.6;margin-bottom:0">把浏览器地址栏的地址发给同一个网络里的同事，就能一起玩</p></div></div>
<script>
(function(){
var W=${W},H=${H},R=${R},SR=${STAR_R};
var q=new URLSearchParams(location.search),auto=q.get('auto');
var cv=document.getElementById('c'),g=cv.getContext('2d'),st=document.getElementById('st'),rank=document.getElementById('rank');
var ws=null,me=0,roster={},pos={},stars=[],ping=0,name='',joined=false,retry=0;
function fit(){var s=Math.min(innerWidth/W,(innerHeight-70)/H,1.6);cv.style.width=Math.floor(W*s)+'px';cv.style.height=Math.floor(H*s)+'px';}
addEventListener('resize',fit);fit();
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));}
function status(t,ok){st.textContent=t;st.className=ok?'ok':'bad';}
function connect(){
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
  ws.onopen=function(){retry=0;status('已连接',true);send({t:'j',name:name});};
  ws.onclose=function(){status('连接断开，正在重连…',false);pos={};roster={};if(joined)setTimeout(connect,Math.min(5000,500*(++retry)));};
  ws.onmessage=function(e){var m;try{m=JSON.parse(e.data);}catch(x){return;}
    if(m.t==='w'){me=m.id;}
    else if(m.t==='full'){status('房间满了（最多 '+m.max+' 人）',false);joined=false;}
    else if(m.t==='r'){roster={};m.p.forEach(function(p){roster[p.id]=p;});}
    else if(m.t==='s'){var seen={};m.p.forEach(function(a){var id=a[0],o=pos[id]||(pos[id]={x:a[1],y:a[2]});o.tx=a[1];o.ty=a[2];o.sc=a[3];seen[id]=1;});
      for(var k in pos)if(!seen[k])delete pos[k];stars=m.s;drawRank();}
    else if(m.t==='p'){ping=Math.round(performance.now()-m.ts);status('已连接 · 延迟 '+ping+' 毫秒 · '+Object.keys(pos).length+' 人在线',true);}
  };
}
setInterval(function(){send({t:'p',ts:performance.now()});},1000);
function drawRank(){var a=Object.keys(pos).map(function(id){return {id:id,sc:pos[id].sc,r:roster[id]};}).filter(function(x){return x.r;}).sort(function(a,b){return b.sc-a.sc;});
  rank.textContent='';a.forEach(function(x){var li=document.createElement('li'),i=document.createElement('i');i.style.background=x.r.color;li.appendChild(i);
    li.appendChild(document.createTextNode(x.r.name+(x.id==me?'（我）':'')+' '+x.sc));rank.appendChild(li);});}
// 输入
var keys={},dx=0,dy=0,drag=null;
function push(nx,ny){if(nx!==dx||ny!==dy){dx=nx;dy=ny;send({t:'i',dx:dx,dy:dy});}}
function fromKeys(){var x=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0),y=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);push(x,y);}
addEventListener('keydown',function(e){if(!joined)return;var k=e.key.length===1?e.key.toLowerCase():e.key;if(k.indexOf('Arrow')===0)e.preventDefault();keys[k]=1;fromKeys();});
addEventListener('keyup',function(e){var k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=0;fromKeys();});
addEventListener('blur',function(){keys={};push(0,0);});
function ptr(e){var r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function steer(e){var p=ptr(e),m=pos[me];if(!m)return;var vx=p.x-m.x,vy=p.y-m.y,d=Math.hypot(vx,vy);if(d<12){push(0,0);return;}push(Math.round(vx/d*100)/100,Math.round(vy/d*100)/100);}
cv.addEventListener('pointerdown',function(e){drag=e.pointerId;steer(e);});
cv.addEventListener('pointermove',function(e){if(drag===e.pointerId)steer(e);});
addEventListener('pointerup',function(e){if(drag===e.pointerId){drag=null;push(0,0);}});
if(auto)setInterval(function(){var a=Math.random()*6.283;push(Math.round(Math.cos(a)*100)/100,Math.round(Math.sin(a)*100)/100);},700);
// 画面
function frame(){g.clearRect(0,0,W,H);
  g.strokeStyle='#262d40';g.lineWidth=1;for(var x=60;x<W;x+=60){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke();}for(var y=60;y<H;y+=60){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();}
  var t=performance.now()/300;
  stars.forEach(function(s){g.save();g.translate(s[1],s[2]);g.rotate(t+s[0]);g.fillStyle='#ffd54a';g.beginPath();for(var i=0;i<10;i++){var rr=i%2?SR*0.45:SR,a=i*Math.PI/5;g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}g.closePath();g.fill();g.restore();});
  g.textAlign='center';g.font='13px sans-serif';
  for(var id in pos){var o=pos[id],r=roster[id];o.x+=(o.tx-o.x)*0.35;o.y+=(o.ty-o.y)*0.35;if(!r)continue;
    g.fillStyle=r.color;g.beginPath();g.arc(o.x,o.y,R,0,6.283);g.fill();
    if(id==me){g.strokeStyle='#fff';g.lineWidth=3;g.stroke();}
    g.fillStyle='#e8eaf0';g.fillText(r.name,o.x,o.y-R-6);}
  requestAnimationFrame(frame);}
frame();
function go(){name=(document.getElementById('nm').value||'').trim()||('玩家'+Math.floor(Math.random()*900+100));joined=true;document.getElementById('join').style.display='none';connect();}
document.getElementById('go').onclick=go;
document.getElementById('nm').addEventListener('keydown',function(e){if(e.key==='Enter')go();});
if(auto){document.getElementById('nm').value=q.get('name')||'自动';go();}
})();
</script></body></html>`;

// ---------- WebSocket（手写，够这个 demo 用）----------
function frame(str) {
  const b = Buffer.from(str), n = b.length;
  const h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : null;
  if (!h) { const x = Buffer.alloc(10); x[0] = 0x81; x[1] = 127; x.writeUInt32BE(0, 2); x.writeUInt32BE(n, 6); return Buffer.concat([x, b]); }
  return Buffer.concat([h, b]);
}
function send(sock, obj) { if (!sock.destroyed && sock.writable) sock.write(frame(JSON.stringify(obj))); }
function broadcast(obj) { const f = frame(JSON.stringify(obj)); for (const p of players.values()) if (!p.sock.destroyed && p.sock.writable) p.sock.write(f); }
function roster() { broadcast({ t: 'r', p: [...players.values()].map(p => ({ id: p.id, name: p.name, color: p.color })) }); }

function onMessage(sock, text) {
  let m; try { m = JSON.parse(text); } catch { return; }
  if (!m || typeof m !== 'object') return;
  if (m.t === 'p') { send(sock, { t: 'p', ts: Number(m.ts) || 0 }); return; }
  if (m.t === 'j' && !sock.pid) {
    if (players.size >= MAX) { send(sock, { t: 'full', max: MAX }); return; }
    const id = nextId++, used = new Set([...players.values()].map(p => p.color));
    const color = COLORS.find(c => !used.has(c)) || COLORS[id % COLORS.length];
    const name = String(m.name == null ? '' : m.name).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 12) || ('玩家' + id);
    players.set(id, { id, name, color, x: rnd(60, W - 60), y: rnd(60, H - 60), dx: 0, dy: 0, score: 0, sock });
    sock.pid = id; send(sock, { t: 'w', id }); roster();
    console.log(`[进入] ${name}（${sock.remoteAddress}），现在 ${players.size} 人`);
    return;
  }
  if (m.t === 'i' && sock.pid) {
    const p = players.get(sock.pid); if (!p) return;
    let dx = Number(m.dx) || 0, dy = Number(m.dy) || 0; const d = Math.hypot(dx, dy);
    if (d > 1) { dx /= d; dy /= d; }
    p.dx = dx; p.dy = dy;
  }
}
function leave(sock) {
  if (sock.pid && players.has(sock.pid)) { const p = players.get(sock.pid); players.delete(sock.pid); console.log(`[离开] ${p.name}，现在 ${players.size} 人`); roster(); }
  sock.pid = 0;
}

const server = http.createServer((req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(PAGE); }
  else if (req.method === 'GET' && req.url.startsWith('/duo')) { // 一台电脑自测用：一页里开两个自动走的玩家
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><meta charset="utf-8"><title>双开自测</title><body style="margin:0;background:#12151c"><iframe src="/?auto=1&name=甲" style="width:100%;height:50vh;border:0"></iframe><iframe src="/?auto=1&name=乙" style="width:100%;height:50vh;border:0"></iframe>');
  }
  else { res.writeHead(404); res.end('not found'); }
});
server.on('upgrade', (req, sock) => {
  const key = req.headers['sec-websocket-key'];
  if (!req.url.startsWith('/ws') || !key) { sock.destroy(); return; }
  const acc = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  let buf = Buffer.alloc(0);
  sock.on('data', d => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 15, masked = buf[1] & 128; let len = buf[1] & 127, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { sock.destroy(); return; }
      if (!masked || len > 4096) { sock.destroy(); return; }
      if (buf.length < off + 4 + len) return;
      const mask = buf.subarray(off, off + 4), body = Buffer.from(buf.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) body[i] ^= mask[i & 3];
      buf = buf.subarray(off + 4 + len);
      if (op === 8) { sock.end(Buffer.from([0x88, 0])); return; }
      if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, body.length]), body])); continue; }
      if (op === 1) onMessage(sock, body.toString('utf8'));
    }
  });
  sock.on('close', () => leave(sock));
  sock.on('error', () => sock.destroy());
});

// ---------- 游戏循环：服务端说了算，每秒 20 次 ----------
setInterval(() => {
  if (!players.size) return;
  const dt = TICK / 1000;
  for (const p of players.values()) {
    p.x = Math.max(R, Math.min(W - R, p.x + p.dx * SPEED * dt));
    p.y = Math.max(R, Math.min(H - R, p.y + p.dy * SPEED * dt));
    for (let i = stars.length - 1; i >= 0; i--) if (Math.hypot(stars[i].x - p.x, stars[i].y - p.y) < R + STAR_R) { stars.splice(i, 1); p.score++; }
  }
  fillStars();
  broadcast({ t: 's', p: [...players.values()].map(p => [p.id, Math.round(p.x), Math.round(p.y), p.score]), s: stars.map(s => [s.id, s.x, s.y]) });
}, TICK);

server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `端口 ${PORT} 被占用了，换一个：node lan-demo.js 9000` : e.message); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => {
  const ips = []; for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  console.log('抢星星 · 局域网联机 demo 已启动');
  console.log(`  自己打开：  http://localhost:${PORT}`);
  ips.forEach(ip => console.log(`  发给同事：  http://${ip}:${PORT}`));
  if (!ips.length) console.log('  没找到局域网地址，请确认已连上网络');
  console.log('同事要和你在同一个网络；Windows 第一次运行如弹出防火墙提示，请点「允许」。按 Ctrl+C 结束。');
});
