import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dados, salvar, alternarFavorito, favorito } from '../public/js/comum.js';
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
globalThis.document = { querySelector: () => ({ textContent: '' }) };
globalThis.bootstrap = { Toast: { getOrCreateInstance: () => ({ show() {} }) } };

test('favoritos persistem e não duplicam o mesmo vídeo', () => {
  storage.clear();
  const video = { id: 'filme', origin: 'catalogo', title: 'Filme' };
  assert.equal(favorito(video), false);
  assert.equal(alternarFavorito(video), true);
  assert.equal(dados().favoritos.length, 1);
  assert.equal(alternarFavorito(video), false);
  assert.equal(dados().favoritos.length, 0);
});

test('histórico e coleções continuam salvos entre leituras', () => {
  storage.clear();
  const state = dados();
  state.historico.push({ id: 'filme', position: 15 });
  state.colecoes.push({ id: 'colecao', name: 'Meus vídeos', videos: [] });
  assert.equal(salvar(state), true);
  assert.equal(dados().historico[0].position, 15);
  assert.equal(dados().colecoes[0].name, 'Meus vídeos');
});

test('armazenamento inválido e sem espaço não derruba a aplicação', () => {
  storage.set('rlpcmemes-v1', 'inválido');
  assert.deepEqual(dados(), { favoritos: [], historico: [], colecoes: [] });
  const previous = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('Sem espaço'); };
  assert.equal(salvar({}), false);
  localStorage.setItem = previous;
});
