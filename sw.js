'use strict';
// Service worker (v4.6): guarda os arquivos do próprio app para abrir sem internet.
// Vídeos, miniaturas e qualquer endereço de outro site NÃO são interceptados nem guardados.
// Ao publicar uma versão nova, atualize VERSION (um teste confere que é igual ao package.json).
const VERSION = '4.27.0';
const CACHE = `nsr-${VERSION}`;
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'design.css',
  'assets/fonts.css',
  'assets/fonts/barlow-400.woff2',
  'assets/fonts/barlow-500.woff2',
  'assets/fonts/barlow-600.woff2',
  'assets/fonts/barlow-700.woff2',
  'assets/fonts/barlow-condensed-700-italic.woff2',
  'assets/fonts/barlow-condensed-800-italic.woff2',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/apple-touch-icon.png',
  'exercises.js',
  'core.js',
  'app.js',
  'experience.js',
  'design.js',
  'protect.js',
  'awake.js',
  'offline.js',
  'report.js',
  'workout.js',
  'welcome.js',
  'evolution.js',
  'routine.js',
  'main.js',
  'dom.js',
  'store.js',
  'notices.js',
  'timer.js',
  'video.js'
];

self.addEventListener('install', event => {
  // Baixa a versão inteira de uma vez; se algum arquivo falhar, a versão anterior continua ativa.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(PRECACHE.map(path => new Request(path, {cache: 'reload'})))));
});

self.addEventListener('activate', event => {
  // Remove só caches antigos deste app; os dados do treino (localStorage) não são tocados.
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith('nsr-') && key !== CACHE).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', event => {
  // A página pede para ativar a versão nova quando a pessoa toca em "Atualizar".
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // A página sempre sai do mesmo pacote de arquivos guardados, para não misturar versões.
    event.respondWith(caches.match('index.html', {cacheName: CACHE}).then(cached => cached || fetch(request)));
    return;
  }
  event.respondWith(caches.match(request, {cacheName: CACHE, ignoreSearch: true}).then(cached => cached || fetch(request)));
});
