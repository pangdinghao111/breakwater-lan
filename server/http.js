// HTTP and LAN discovery retain the single-port contract of legacy/lan-demo.js.
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.wav': 'audio/wav',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm',
  '.bin': 'application/octet-stream', '.hdr': 'application/octet-stream',
  '.exr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.ico': 'image/x-icon'
};
export function addresses(port, adapters = networkInterfaces()) {
  const list = [];
  for (const [name, rows] of Object.entries(adapters)) {
    for (const a of rows || []) {
      if (a.family !== 'IPv4' || a.internal || /^169\.254\./.test(a.address) ||
        a.netmask === '255.255.255.255' || /vethernet|virtualbox|vmware|docker|wsl|tailscale/i.test(name)) continue;
      const local = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      list.push({ ip: 'http://' + a.address + ':' + port, rank: (local ? 0 : 2) + Number(/vpn|tun|tap|zeroTier/i.test(name)) });
    }
  }
  return [...new Set(list.sort((a, b) => a.rank - b.rank).map(a => a.ip))];
}

export function createHTTP(info) {
  return createServer({ requestTimeout: 10000, headersTimeout: 10000 }, async (req, res) => {
    const stop = code => { res.writeHead(code); res.end(); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return stop(405);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    let route;
    try { route = decodeURIComponent(req.url.split('?')[0]); }
    catch { return stop(400); }
    if (route === '/info') {
      res.writeHead(200, { 'Content-Type': mime['.json'] });
      res.end(JSON.stringify(info()));
      return;
    }
    if (route === '/') route = '/index.html';
    const type = mime[extname(route).toLowerCase()];
    if (!type || (route !== '/index.html' && !/^\/(client|shared|assets|vendor)\//.test(route)) ||
      /[\\:\x00-\x1F]/.test(route) || route.split('/').some(s => s.startsWith('.') || /[ .]$/.test(s))) return stop(404);
    const file = resolve(root, '.' + route);
    if (!file.startsWith(root + sep)) return stop(404);
    try {
      const details = await stat(file);
      if (!details.isFile()) return stop(404);
      const etag = '"' + details.size + '-' + details.mtimeMs + '"';
      if (route.startsWith('/assets/') || route.startsWith('/vendor/')) {
        res.setHeader('Cache-Control', 'private, no-cache');
        res.setHeader('ETag', etag);
        if (req.headers['if-none-match'] === etag) return stop(304);
      }
      res.writeHead(200, { 'Content-Type': type, 'Content-Length': details.size });
      if (req.method === 'HEAD') return res.end();
      pipeline(createReadStream(file), res, () => {});
    } catch { stop(404); }
  });
}
