import {$} from './dom.js';
import {save, state} from './store.js';

// Tela acesa (v4.3): usa a Screen Wake Lock API enquanto o cronômetro está na tela
// ou o modo treino está aberto. Não altera treino, registros nem snapshots.
// No iPhone: Safari 16.4+; no app da Tela de Início, iOS 18.4+. Sem suporte, nada muda.
let wakeLock = null;
let wakePending = false;
let wakeError = false;

function wakeSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.wakeLock?.request === 'function';
}

function wantsAwake() {
  // O cronômetro fica visível até ser encerrado; o modo treino, enquanto estiver aberto.
  return state.keepAwake !== false && !document.hidden && (!$('#timer').hidden || $('#workout')?.open === true);
}

export function renderAwake() {
  $('#keep-awake').checked = state.keepAwake !== false;
  let status;
  if (!wakeSupported()) status = 'Este navegador não permite manter a tela acesa. Durante o treino, aumente o tempo de bloqueio automático do aparelho.';
  else if (state.keepAwake === false) status = 'Desligado: a tela pode apagar no tempo normal do aparelho.';
  else if (wakeLock) status = 'Tela acesa agora.';
  else if (wakeError) status = 'O aparelho recusou manter a tela acesa (por exemplo, no modo de economia de bateria).';
  else status = 'A tela fica acesa enquanto o cronômetro ou o modo treino estiver aberto.';
  $('#awake-status').textContent = status;
  $('#timer-awake').textContent = wakeLock ? 'Tela acesa. ' : '';
  const workoutBadge = $('#wk-awake');
  if (workoutBadge) workoutBadge.textContent = wakeLock ? '☀ Tela acesa' : '';
}

async function syncWakeLock() {
  const want = wantsAwake();
  if (want && !wakeLock && !wakePending && wakeSupported()) {
    wakePending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeError = false;
      wakeLock = lock;
      // O sistema solta o bloqueio ao trocar de app ou bloquear; ao voltar, pedimos de novo.
      lock.addEventListener?.('release', () => {
        if (wakeLock === lock) wakeLock = null;
        renderAwake();
      });
    } catch {
      wakeError = true;
      wakeLock = null;
    } finally {
      wakePending = false;
    }
    // A situação pode ter mudado enquanto o pedido estava em andamento.
    if (!wantsAwake()) await releaseWakeLock();
  } else if (!want) {
    await releaseWakeLock();
  }
  renderAwake();
}

async function releaseWakeLock() {
  const lock = wakeLock;
  wakeLock = null;
  if (!lock) return;
  try { await lock.release(); } catch { /* Já liberado pelo sistema. */ }
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#keep-awake').onchange = event => {
    state.keepAwake = event.target.checked;
    save();
    syncWakeLock();
  };
  document.addEventListener('visibilitychange', () => { syncWakeLock(); });
  // Observa quando o cronômetro ou o modo treino aparecem ou somem, sem mexer na lógica deles.
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver(() => { syncWakeLock(); });
    for (const id of ['#timer', '#workout']) observer.observe($(id), {attributes: true, attributeFilter: ['hidden', 'open']});
  }
  renderAwake();
}
