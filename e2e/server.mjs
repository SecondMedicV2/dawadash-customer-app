import http from 'http';
import fs from 'fs';
import path from 'path';

const dir = process.argv[2] || 'web-dist';
const port = Number(process.env.PORT || 3333);

const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0];
  if (url === '/') url = '/index.html';
  let file = path.join(dir, url);
  if (!fs.existsSync(file)) file = path.join(dir, 'index.html');
  const ext = path.extname(file).toLowerCase();
  res.setHeader('Content-Type', mime[ext] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

server.listen(port, () => {
  console.log(`Demo server listening on http://localhost:${port}`);
});
