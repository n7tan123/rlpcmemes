import { $, api, cards, erro } from '../js/comum.js';

let videos = [];
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function filtrar() {
  const term = normalize($('#busca').value.trim());
  const category = $('#categoria').value;
  const results = videos.filter(video => normalize(video.title).includes(term) && (!category || category === video.category));
  results.sort($('#ordem').value === 'duracao' ? (a, b) => a.duration - b.duration : (a, b) => a.title.localeCompare(b.title));
  cards($('#videos'), results);
  $('#status').textContent = results.length + ' vídeo(s) encontrado(s).';
}

async function carregar() {
  try {
    const [catalog, categories] = await Promise.all([api('/api/videos'), api('/api/categorias')]);
    videos = catalog;
    categories.forEach(category => {
      const option = document.createElement('option');
      option.value = category.name;
      option.textContent = category.name + ' (' + category.count + ')';
      $('#categoria').append(option);
    });
    $('#busca').addEventListener('input', filtrar);
    $('#categoria').addEventListener('change', filtrar);
    $('#ordem').addEventListener('change', filtrar);
    $('#filtros').addEventListener('submit', event => { event.preventDefault(); filtrar(); });
    $('#categoria').value = new URLSearchParams(location.search).get('categoria') || '';
    filtrar();
  } catch (error) {
    erro(error);
  }
}

carregar();
