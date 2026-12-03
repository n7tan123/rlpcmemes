import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { indexar, root } from './scripts/indexar.js';

const publicDir = path.join(root, 'public');
const mediaDir = path.join(root, 'media');
const catalogFile = path.join(root, 'dados/catalogo.json');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm'
};

const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'"
  ].join('; ')
};

function json(res, status, data) {
  res.writeHead(status, {
    ...securityHeaders,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

export function intervalo(range, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range || '');
  if (!match || (!match[1] && !match[2])) return null;

  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = Math.min(first && last ? Number(last) : size - 1, size - 1);

  const valid = Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && start < size && end >= start;
  return valid ? { start, end } : null;
}

async function lerCatalogo() {
  return JSON.parse(await readFile(catalogFile, 'utf8'));
}

function contarCategorias(videos) {
  const names = [...new Set(videos.map(video => video.category))];
  return names.map(name => ({ name, count: videos.filter(video => video.category === name).length }));
}

function resolverArquivo(pathname) {
  const isMedia = pathname.startsWith('/media/');
  const directory = isMedia ? mediaDir : publicDir;
  const relative = decodeURIComponent(isMedia ? pathname.slice('/media/'.length) : pathname === '/' ? 'index.html' : pathname.slice(1));

  if (relative.split(/[\\/]/).some(part => part.startsWith('.'))) return null;
  const file = path.resolve(directory, relative);
  if (!file.startsWith(directory + path.sep)) return null;
  if (isMedia && !/\.(mp4|webm|m4v)$/i.test(file)) return null;
  return file;
}

async function enviarArquivo(req, res, file) {
  let info;
  try {
    info = await stat(file);
  } catch (error) {
    if (error.code === 'ENOENT') return json(res, 404, { error: 'Arquivo não encontrado.' });
    throw error;
  }
  if (!info.isFile()) return json(res, 404, { error: 'Página não encontrada.' });

  const headers = {
    ...securityHeaders,
    'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache'
  };

  let range = null;
  if (req.headers.range) {
    range = intervalo(req.headers.range, info.size);
    if (!range) {
      res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + info.size });
      return res.end();
    }
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${info.size}`;
  }

  const start = range?.start ?? 0;
  const end = range?.end ?? info.size - 1;
  headers['Content-Length'] = Math.max(0, end - start + 1);
  res.writeHead(range ? 206 : 200, headers);

  if (req.method === 'HEAD' || !info.size) return res.end();
  const stream = createReadStream(file, { start, end });
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
}

export const server = http.createServer(async (req, res) => {
  try {
    if (!['GET', 'HEAD'].includes(req.method)) return json(res, 405, { error: 'Método não permitido.' });
    const { pathname } = new URL(req.url, 'http://localhost');

    if (pathname === '/api/videos') return json(res, 200, await lerCatalogo());
    if (pathname === '/api/categorias') return json(res, 200, contarCategorias(await lerCatalogo()));
    if (pathname.startsWith('/api/')) return json(res, 404, { error: 'Recurso não encontrado.' });

    const file = resolverArquivo(pathname);
    if (!file) return json(res, 403, { error: 'Acesso negado.' });
    await enviarArquivo(req, res, file);
  } catch {
    if (!res.headersSent) json(res, 500, { error: 'Não foi possível carregar os dados. Atualize o catálogo e tente novamente.' });
    else res.end();
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await indexar();
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '127.0.0.1';
  server.listen(port, host, () => console.log(`RLPCmemes disponível em http://${host}:${port}`));
}
