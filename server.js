const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = __dirname;
const databasePath = path.join(root, 'database.txt');
let databaseWrites = Promise.resolve();
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname === '/api/database') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'GET') {
      return fs.readFile(databasePath, 'utf8', (err, contents) => {
        if (err) { res.writeHead(200); return res.end(JSON.stringify({ state: null })); }
        try { res.writeHead(200); res.end(JSON.stringify(JSON.parse(contents))); }
        catch { res.writeHead(200); res.end(JSON.stringify({ state: null })); }
      });
    }
    if (req.method !== 'POST') { res.writeHead(405); return res.end(JSON.stringify({ error: 'Method not allowed' })); }
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 256 * 1024) { res.writeHead(413); res.end(JSON.stringify({ error: 'Database entry too large' })); req.destroy(); }
    });
    req.on('end', async () => {
      try {
        const state = JSON.parse(body);
        if (!Array.isArray(state.people) || !Array.isArray(state.drawn) || !Number.isFinite(Number(state.gifts))) throw new Error('Invalid database state');
        const record = { updatedAt: new Date().toISOString(), state };
        databaseWrites = databaseWrites.catch(() => {}).then(() => fs.promises.writeFile(databasePath, JSON.stringify(record, null, 2) + '\n', 'utf8'));
        await databaseWrites;
        res.writeHead(200); res.end(JSON.stringify({ ok: true, updatedAt: record.updatedAt }));
      } catch (err) {
        res.writeHead(400); res.end(JSON.stringify({ error: err.message || 'Could not save database' }));
      }
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end('Method not allowed'); }
  const requested = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(root, requested);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, 'index.html')) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
const port = Number(process.env.PORT) || 3000;
server.listen(port, () => console.log(`Gift wheel is ready at http://localhost:${port}`));
