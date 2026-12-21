// server.mjs — минимальный статический сервер без зависимостей (Node 18+)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import os from 'node:os';

const lanIps = () => {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const n of nets[name] || []) {
      if (n.family === 'IPv4' && !n.internal) out.push(n.address);
    }
  }
  return out;
};

const root = path.dirname(fileURLToPath(import.meta.url));
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.wasm': 'application/wasm',
};

function start(port, attemptsLeft) {
  const server = http.createServer((req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      const rel = (urlPath === '/' ? '/index.html' : urlPath).replace(/^\/+/, '');
      const file = path.resolve(root, rel);
      if (!file.toLowerCase().startsWith(root.toLowerCase()) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404');
        return;
      }
      const stat = fs.statSync(file);
      const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
      const range = req.headers.range;
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        let a = m && m[1] ? parseInt(m[1], 10) : 0;
        let b = m && m[2] ? parseInt(m[2], 10) : stat.size - 1;
        if (isNaN(a) || a < 0) a = 0;
        if (isNaN(b) || b >= stat.size) b = stat.size - 1;
        if (a > b) { res.writeHead(416); res.end(); return; }
        res.writeHead(206, {
          'Content-Type': type, 'Content-Length': b - a + 1,
          'Content-Range': `bytes ${a}-${b}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store',
        });
        if (req.method === 'HEAD') { res.end(); return; }
        fs.createReadStream(file, { start: a, end: b }).pipe(res);
        return;
      }
      res.writeHead(200, {
        'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store',
      });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      try { res.writeHead(500); res.end('500'); } catch (_) { /* ignore */ }
    }
  });
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE' && attemptsLeft > 0) start(port + 1, attemptsLeft - 1);
    else { console.error('Server error: ' + e.message); process.exit(1); }
  });
  server.listen(port, '0.0.0.0', () => {
    const url = `http://localhost:${port}/`;
    console.log(`Serving ${root}`);
    console.log(`Open: ${url}`);
    for (const ip of lanIps()) console.log(`Phone (same Wi-Fi): http://${ip}:${port}/`);
    console.log('Keep this window open. Ctrl+C to stop.');
    if (!process.argv.includes('--no-open')) exec(`start "" "${url}"`);
  });
}

start(8137, 20);
