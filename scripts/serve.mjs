import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3000;
const HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
};

function resolveFile(reqUrl) {
  const cleanUrl = decodeURIComponent((reqUrl || '/').split('?')[0]);
  const relPath = cleanUrl === '/' ? 'tools/extension/extension.html' : cleanUrl.replace(/^\/+/, '');
  const resolved = path.resolve(ROOT, relPath);
  if (resolved !== ROOT && !resolved.startsWith(`${ROOT}${path.sep}`)) return null;
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) return null;
  return resolved;
}

const server = http.createServer((req, res) => {
  let filePath = null;
  try {
    filePath = resolveFile(req.url);
  } catch {
    res.writeHead(400);
    res.end('Bad request');
    return;
  }

  if (!filePath) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Serving EW Extension Starter at http://localhost:${PORT}`);
  console.log(`  Standalone demo : http://localhost:${PORT}/tools/extension/extension.html?demo=1`);
  console.log(`  EW ?ref=local   : http://localhost:${PORT}/tools/extension/extension.html`);
});
