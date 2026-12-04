import {$} from './dom.js';

// Funcionamento sem internet (v4.6): registra o service worker, avisa quando há versão nova
// e quando o aparelho está sem conexão. Não altera treino, registros nem snapshots.
let waitingWorker = null;
let reloading = false;
let updateRequested = false;

function renderConnection() {
  const offline = navigator.onLine === false;
  $('#offline-notice').hidden = !offline;
}

function showUpdate(worker) {
  waitingWorker = worker;
  $('#update-notice').hidden = !worker;
}

function watchRegistration(registration) {
  if (registration.waiting && navigator.serviceWorker.controller) showUpdate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    worker?.addEventListener('statechange', () => {
      // Só oferece atualização se já havia uma versão controlando a página (não na primeira visita).
      if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
    });
  });
}

async function registerOffline() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) {
    $('#offline-status').textContent = 'Este navegador não guarda o app para uso sem internet.';
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('sw.js');
    watchRegistration(registration);
    await navigator.serviceWorker.ready;
    $('#offline-status').textContent = 'Pronto para abrir sem internet neste aparelho. Os vídeos continuam precisando de conexão.';
    return registration;
  } catch {
    $('#offline-status').textContent = 'Não foi possível preparar o uso sem internet agora. O app funciona normalmente com conexão.';
    return null;
  }
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#update-apply').onclick = () => {
    if (!waitingWorker) return;
    updateRequested = true;
    $('#update-apply').disabled = true;
    waitingWorker.postMessage('skip-waiting');
  };
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Só recarrega quando a pessoa pediu a atualização (evita recarregar no meio do treino).
      // (Uma atualização iniciada em outra aba não recarrega esta.)
      if (reloading || !updateRequested) return;
      reloading = true;
      location.reload();
    });
  }
  window.addEventListener('online', renderConnection);
  window.addEventListener('offline', renderConnection);
  renderConnection();
  registerOffline();
}
