import { $, api, cards, erro } from '../js/comum.js';

let videos = [];

function pesquisar() {
  const term = $('#busca').value.trim().toLocaleLowerCase('pt-BR');
  const result = videos.filter(video => video.title.toLocaleLowerCase('pt-BR').includes(term));
  cards($('#videos'), result);
  $('#status').textContent = result.length + ' vídeo(s).';
}

async function carregar() {
  try {
    videos = await api('/api/videos');
    $('#busca').addEventListener('input', pesquisar);
    $('#pesquisa').addEventListener('submit', event => { event.preventDefault(); pesquisar(); });
    pesquisar();
  } catch (error) {
    erro(error);
  }
}

carregar();
