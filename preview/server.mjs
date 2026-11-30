import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wxss': 'text/plain; charset=utf-8', '.wxml': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let requestPath = decodeURIComponent(url.pathname);
    if (requestPath === '/') requestPath = '/preview/index.html';
    else if (requestPath.startsWith('/mini/')) requestPath = '/miniprogram/' + requestPath.slice(6);
    else if (requestPath.startsWith('/assets/')) requestPath = '/miniprogram' + requestPath;
    else if (!requestPath.startsWith('/preview/')) throw new Error('Not found');
    const filename = path.resolve(root, '.' + requestPath);
    if (!filename.startsWith(root + path.sep) || !(await stat(filename)).isFile()) throw new Error('Not found');
    res.writeHead(200, { 'Content-Type': types[path.extname(filename)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(await readFile(filename));
  } catch (error) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); }
});
server.listen(port, '127.0.0.1', () => console.log(`薛定谔的饭 · 交互预览 http://localhost:${port}`));
