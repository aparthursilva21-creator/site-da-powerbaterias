import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../dist', import.meta.url));
const pagesPrefix = '/site-da-powerbaterias/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json'
};

function videoRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header || '');
  if (!match || (!match[1] && !match[2])) return undefined;
  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  return start <= end ? { start, end } : null;
}

const { values } = parseArgs({
  options: { host: { type: 'string' }, port: { type: 'string' }, strictPort: { type: 'boolean' } }
});
const port = Number(values.port || process.env.PORT || 3000);
const host = values.host || '0.0.0.0';
createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let path;
  try {
    path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (path.startsWith(pagesPrefix)) path = path.slice(pagesPrefix.length);
  if (path.endsWith('/') || !path) path += 'index.html';
  let file = resolve(root, `./${path}`);
  if (!file.startsWith(root + sep)) {
    response.writeHead(403).end();
    return;
  }

  let code = 200;
  let info;
  try {
    info = await stat(file);
    if (!info.isFile()) throw new Error('Não é um arquivo.');
  } catch {
    file = resolve(root, '404.html');
    info = await stat(file).catch(() => null);
    code = 404;
  }
  if (!info) {
    response.writeHead(404).end();
    return;
  }
  const type = types[extname(file)] || 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    'Content-Length': info.size,
    'X-Content-Type-Options': 'nosniff'
  };
  let range;
  if (code === 200 && type.startsWith('video/')) {
    headers['Accept-Ranges'] = 'bytes';
    if (request.method === 'GET') range = videoRange(request.headers.range, info.size);
    if (range === null) {
      response.writeHead(416, { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${info.size}` }).end();
      return;
    }
    if (range) {
      code = 206;
      headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
      headers['Content-Length'] = range.end - range.start + 1;
    }
  }
  response.writeHead(code, headers);
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  const body = createReadStream(file, range);
  response.on('close', () => body.destroy());
  body.on('error', error => response.destroy(error));
  body.pipe(response);
}).listen(port, host, () => {
  console.log(`Power Baterias em http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
});
