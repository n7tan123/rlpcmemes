import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { indexar, root } from './indexar.js';

const mediaDir = path.join(root, 'media');
const linksFile = path.join(root, 'dados/youtube.json');
const configFile = path.join(root, 'dados/videos.config.json');

function baixar(url) {
  const output = execFileSync('yt-dlp', [
    '--no-playlist',
    '--encoding', 'utf-8',
    '-S', 'vcodec:h264,res:1080,acodec:m4a',
    '--merge-output-format', 'mp4',
    '--remux-video', 'mp4',
    '-o', path.join(mediaDir, '%(id)s.%(ext)s'),
    '--no-simulate',
    '--print', '%(.{id,title,uploader})j',
    url
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  return JSON.parse(output.trim().split('\n').pop());
}

async function lerConfiguracao() {
  try {
    return JSON.parse(await readFile(configFile, 'utf8'));
  } catch {
    return {};
  }
}

const links = JSON.parse(await readFile(linksFile, 'utf8'));
const configuration = await lerConfiguracao();
await mkdir(mediaDir, { recursive: true });

for (const [index, url] of links.entries()) {
  console.log(`Baixando ${index + 1}/${links.length}: ${url}`);
  let info;
  try {
    info = baixar(url);
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.error('yt-dlp não encontrado. No Windows, instale com: winget install yt-dlp.yt-dlp');
      process.exit(1);
    }
    throw error;
  }
  configuration[info.id + '.mp4'] = {
    titulo: info.title,
    categoria: 'Memes',
    descricao: info.uploader ? 'Vídeo publicado originalmente por ' + info.uploader + '.' : '',
    autor: info.uploader || '',
    ...configuration[info.id + '.mp4']
  };
}

await writeFile(configFile, JSON.stringify(configuration, null, 2) + '\n');
const videos = await indexar();
console.log(videos.length + ' vídeo(s) prontos no site.');
