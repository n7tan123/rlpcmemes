export const $ = selector => document.querySelector(selector);
const storageKey = 'rlpcmemes-v1';

export function avisar(text) {
  $('#aviso-texto').textContent = text;
  bootstrap.Toast.getOrCreateInstance($('#aviso')).show();
}

export function dados() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    return {
      favoritos: Array.isArray(saved.favoritos) ? saved.favoritos : [],
      historico: Array.isArray(saved.historico) ? saved.historico : [],
      colecoes: Array.isArray(saved.colecoes) ? saved.colecoes : []
    };
  } catch {
    avisar('Não foi possível ler seus dados salvos neste navegador.');
    return { favoritos: [], historico: [], colecoes: [] };
  }
}

export function salvar(data) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    return true;
  } catch {
    avisar('Não foi possível salvar. Verifique o armazenamento do navegador.');
    return false;
  }
}

export async function api(route) {
  const response = await fetch(route, { signal: AbortSignal.timeout(18000) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Não foi possível carregar os dados.');
  return body;
}

export function chave(video) {
  return video.origin + ':' + video.id;
}

export function linkVideo(video) {
  return '/assistir.html?' + new URLSearchParams({ id: video.id, origem: video.origin });
}

export function tempo(value = 0) {
  const seconds = Math.max(0, Math.floor(value));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function favorito(video) {
  return dados().favoritos.some(item => chave(item) === chave(video));
}

export function alternarFavorito(video) {
  const data = dados();
  const exists = data.favoritos.some(item => chave(item) === chave(video));
  data.favoritos = exists
    ? data.favoritos.filter(item => chave(item) !== chave(video))
    : [...data.favoritos, video];
  if (salvar(data)) avisar(exists ? 'Vídeo removido dos favoritos.' : 'Vídeo salvo nos favoritos.');
  return favorito(video);
}

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function vazio(container, text, href = '/catalogo.html', label = 'Explorar catálogo') {
  container.replaceChildren();
  const box = element('div', 'col-12');
  const content = element('div', 'empty');
  content.append(element('p', '', text));
  if (href) {
    const link = element('a', 'btn btn-outline-primary', label);
    link.href = href;
    content.append(link);
  }
  box.append(content);
  container.append(box);
}

function resumo(text = '', limit = 110) {
  return text.length > limit ? text.slice(0, limit) + '…' : text;
}

function miniatura(video) {
  const link = element('a');
  link.href = linkVideo(video);
  link.setAttribute('aria-label', 'Assistir ' + video.title);
  const image = element('img', 'card-img-top');
  image.src = video.poster;
  image.alt = '';
  image.loading = 'lazy';
  image.addEventListener('error', () => { image.hidden = true; });
  link.append(image);
  return link;
}

function progresso(video) {
  const percent = video.duration ? Math.min(100, Math.round((video.position || 0) / video.duration * 100)) : 0;
  const watched = new Date(video.watchedAt).toLocaleDateString('pt-BR');
  const total = video.duration ? ' / ' + tempo(video.duration) : '';
  const text = element('p', 'small text-secondary', `Assistido em ${watched} · ${tempo(video.position)}${total}`);
  const bar = element('progress', 'w-100 mb-2');
  bar.max = 100;
  bar.value = percent;
  bar.setAttribute('aria-label', 'Progresso de ' + video.title);
  return [text, bar];
}

function botaoFavorito(video, onFavorite) {
  const button = element('button', 'btn btn-outline-primary btn-sm');
  button.type = 'button';
  button.setAttribute('aria-label', 'Favoritar ' + video.title);
  const atualizar = active => {
    button.textContent = active ? 'Salvo ♥' : 'Favoritar';
    button.setAttribute('aria-pressed', String(active));
  };
  atualizar(favorito(video));
  button.addEventListener('click', () => {
    atualizar(alternarFavorito(video));
    onFavorite?.();
  });
  return button;
}

function card(video, options) {
  const col = element('div', 'col-sm-6 col-lg-3');
  const article = element('article', 'card h-100');
  const body = element('div', 'card-body');

  const info = element('div', 'd-flex justify-content-between align-items-center gap-2 mb-2');
  info.append(element('span', 'badge text-bg-light', video.category));
  if (video.duration) info.append(element('span', 'small text-secondary', tempo(video.duration)));
  body.append(info, element('h3', 'card-title', video.title), element('p', 'card-text', resumo(video.description)));
  if (options.history) body.append(...progresso(video));

  const actions = element('div', 'card-actions');
  const watch = element('a', 'btn btn-primary btn-sm', options.history ? 'Continuar' : 'Assistir');
  watch.href = linkVideo(video);
  actions.append(watch, botaoFavorito(video, options.onFavorite));
  if (options.remove) {
    const remove = element('button', 'btn btn-outline-danger btn-sm', 'Remover');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Remover ' + video.title);
    remove.addEventListener('click', () => options.remove(video));
    actions.append(remove);
  }
  body.append(actions);

  article.append(miniatura(video), body);
  col.append(article);
  return col;
}

export function cards(container, videos, options = {}) {
  container.replaceChildren();
  if (!videos.length) return vazio(container, options.empty || 'Nenhum vídeo encontrado.');
  container.append(...videos.map(video => card(video, options)));
}

export function erro(error) {
  $('#status').textContent = error.message || 'Ocorreu um erro. Tente novamente.';
  $('#status').classList.add('text-danger');
}
