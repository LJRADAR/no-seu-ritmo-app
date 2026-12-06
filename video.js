// Demonstrações em vídeo (v4.15). Sem internet, explica em vez de abrir um player vazio.
import {$} from './dom.js';
import {notify} from './notices.js';
import {C} from './store.js';

let videoTrigger = null;
export function openVideo(id, trigger) {
  const exercise = C.ALL_EXERCISES().find(item => item.id === id);
  if (!exercise) { notify('Demonstração não encontrada. Escolha outro exercício na biblioteca.'); return; }
  videoTrigger = trigger;
  $('#videotitle').textContent = exercise.name;
  $('#videonote').textContent = exercise.note;
  const start = exercise.start || 0;
  if (navigator.onLine === false) {
    // Sem internet o player não carrega: explica em vez de mostrar um quadro vazio.
    const message = document.createElement('p');
    message.className = 'offline-video';
    message.textContent = 'Sem conexão. A demonstração precisa de internet; as orientações abaixo continuam valendo.';
    $('#youtube').href = `https://www.youtube.com/watch?v=${exercise.video}&t=${start}s`;
    $('#player').replaceChildren(message);
    $('#video').showModal();
    return;
  }
  $('#youtube').href = `https://www.youtube.com/watch?v=${exercise.video}&t=${start}s`;
  const iframe = document.createElement('iframe');
  iframe.title = `Demonstração: ${exercise.name}`;
  iframe.src = `https://www.youtube-nocookie.com/embed/${exercise.video}?start=${start}`;
  iframe.allow = 'encrypted-media; picture-in-picture; fullscreen';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.allowFullscreen = true;
  $('#player').replaceChildren(iframe);
  $('#video').showModal();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#closevideo').onclick = () => $('#video').close();
  $('#video').addEventListener('close', () => {
    $('#player').replaceChildren();
    if (videoTrigger?.isConnected) videoTrigger.focus();
  });
}
