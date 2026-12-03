import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { server } from '../server.js';
let base;
let videos;

before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  videos = await (await fetch(base + '/api/videos')).json();
});
after(() => new Promise(resolve => server.close(resolve)));

test('as oito páginas e seus recursos estão disponíveis', async () => {
  for (const name of ['index', 'catalogo', 'assistir', 'categorias', 'favoritos', 'historico', 'colecoes', 'colecao']) {
    const response = await fetch(base + '/' + name + '.html');
    assert.equal(response.status, 200);
    const html = await response.text();
    const paths = [...html.matchAll(/(?:src|href)="(\/[^"?#]+)"/g)].map(match => match[1]);
    for (const path of paths) assert.equal((await fetch(base + path)).status, 200, path);
  }
});

test('as duas APIs fornecem catálogo e contagens coerentes', async () => {
  assert(videos.length > 0, 'Nenhum vídeo no catálogo. Execute npm run baixar antes dos testes.');
  const categories = await (await fetch(base + '/api/categorias')).json();
  assert.equal(categories.reduce((sum, item) => sum + item.count, 0), videos.length);
  for (const video of videos) {
    assert(video.duration > 0);
    assert(video.url.startsWith('/media/'));
    assert.equal((await fetch(base + video.poster)).status, 200);
  }
});

test('reprodução permite avanço e leitura parcial sem enviar o vídeo inteiro', async () => {
  const response = await fetch(base + videos[0].url, { headers: { Range: 'bytes=0-31' } });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-type'), 'video/mp4');
  assert.match(response.headers.get('content-range'), /^bytes 0-31\//);
  assert.equal((await response.arrayBuffer()).byteLength, 32);
  const suffix = await fetch(base + videos[0].url, { headers: { Range: 'bytes=-16' } });
  assert.equal(suffix.status, 206);
  assert.equal((await suffix.arrayBuffer()).byteLength, 16);
  const invalid = await fetch(base + videos[0].url, { headers: { Range: 'bytes=999999999999-' } });
  assert.equal(invalid.status, 416);
});

test('arquivos internos não são publicados e não há rota para postagem', async () => {
  for (const url of ['/server.js', '/dados/videos.config.json', '/.env', '/nao-existe.html', '/api/inexistente']) {
    const response = await fetch(base + url);
    assert([403, 404].includes(response.status), url);
  }
  assert.equal((await fetch(base + '/api/videos', { method: 'POST' })).status, 405);
});
