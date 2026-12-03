import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const mediaDir = path.join(root, 'media');
const thumbnailsDir = path.join(root, 'public/miniaturas');
const configFile = path.join(root, 'dados/videos.config.json');
const catalogFile = path.join(root, 'dados/catalogo.json');
const videoExtension = /\.(mp4|webm|m4v)$/i;

async function lerConfiguracao() {
  try {
    return JSON.parse(await readFile(configFile, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return {};
    throw error;
  }
}

function duracao(file) {
  const output = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8', timeout: 30000 });
  const seconds = Number(output);
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error('Duração inválida');
  return seconds;
}

async function gerarMiniatura(file, thumbnail, seconds, settings) {
  const previous = await stat(thumbnail).catch(() => null);
  const video = await stat(file);
  const config = await stat(configFile).catch(() => null);
  const updated = previous && previous.mtimeMs >= video.mtimeMs && (!config || previous.mtimeMs >= config.mtimeMs);
  if (updated) return;

  const chosen = Number(settings.miniaturaEm) || seconds * (0.1 + Math.random() * 0.6);
  const position = Math.min(Math.max(0, chosen), Math.max(0, seconds - 0.2));
  execFileSync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-ss', String(position), '-i', file, '-frames:v', '1', '-vf', 'thumbnail=60,scale=640:-2', '-q:v', '4', '-y', thumbnail], { timeout: 60000 });
}

export async function indexar() {
  await mkdir(mediaDir, { recursive: true });
  await mkdir(thumbnailsDir, { recursive: true });
  const configuration = await lerConfiguracao();
  const catalog = [];

  for (const name of (await readdir(mediaDir)).sort()) {
    if (!videoExtension.test(name)) continue;
    const file = path.join(mediaDir, name);
    if (!(await stat(file)).isFile()) continue;

    const settings = configuration[name] || {};
    const id = createHash('sha256').update(name).digest('hex').slice(0, 16);

    try {
      const seconds = duracao(file);
      await gerarMiniatura(file, path.join(thumbnailsDir, id + '.jpg'), seconds, settings);
      catalog.push({
        id,
        title: settings.titulo || path.parse(name).name.replace(/[-_]/g, ' '),
        category: settings.categoria || 'Geral',
        description: settings.descricao || '',
        author: settings.autor || '',
        license: settings.licenca || '',
        duration: seconds,
        poster: '/miniaturas/' + id + '.jpg',
        url: '/media/' + encodeURIComponent(name),
        origin: 'catalogo'
      });
    } catch (error) {
      throw new Error(`Não foi possível preparar ${name}. Verifique o arquivo e a instalação do FFmpeg. ${error.message}`);
    }
  }

  await writeFile(catalogFile, JSON.stringify(catalog, null, 2) + '\n');
  return catalog;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const videos = await indexar();
  console.log(videos.length + ' vídeo(s) preparado(s).');
}
