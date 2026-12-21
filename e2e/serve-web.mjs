import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'apps', 'web', 'dist', 'mallcity-web');
const port = Number(process.env.WEB_PORT || 4200);
const host = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error(`Built Angular bundle not found at ${distDir}. Run "npm run build:web" first.`);
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const reqUrl = (req.url || '/').split('?')[0];
  const normalized = path.normalize(reqUrl).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(distDir, normalized === '/' ? 'index.html' : normalized);

  const resolvedFile =
    fs.existsSync(candidate) && fs.statSync(candidate).isFile()
      ? candidate
      : path.join(distDir, 'index.html');

  const ext = path.extname(resolvedFile).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(resolvedFile).pipe(res);
});

server.listen(port, host, () => {
  console.log(`MallCity static web server listening at http://${host}:${port}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
