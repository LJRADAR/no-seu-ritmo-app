import {$} from './dom.js';
import {C, save, state} from './store.js';
import {render, selectArea, selectTab} from './app.js';
import {isStandalone} from './protect.js';

// Boas-vindas (v4.11): aparecem uma vez, na primeira abertura sem dados.
// Três passos curtos: nome, equipamento e cuidados, proteção dos dados. "Pular" encerra a qualquer momento.
let welcomeStep = 1;

function paintWelcome() {
  document.querySelectorAll('#welcome .wl-step').forEach(step => { step.hidden = Number(step.dataset.step) !== welcomeStep; });
  document.querySelectorAll('#welcome .wl-dots i').forEach((dot, index) => dot.classList.toggle('on', index < welcomeStep));
  $('#welcome-next').textContent = welcomeStep === 3 ? 'Começar' : 'Continuar';
  const installed = isStandalone();
  $('#welcome-install').textContent = installed
    ? 'Você já está usando o app instalado. Ele guarda melhor os dados e abre sem internet.'
    : 'No iPhone, toque em Compartilhar → "Adicionar à Tela de Início". O app instalado guarda melhor os dados e abre sem internet.';
  document.querySelector(`#welcome .wl-step[data-step="${welcomeStep}"] .wl-title`)?.focus();
}

function finishWelcome() {
  state.onboarded = true;
  save();
  if ($('#welcome').open) $('#welcome').close();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#welcome-next').onclick = () => {
    if (welcomeStep === 1) {
      state.userName = C.cleanName($('#welcome-name').value).trim();
      save();
      render();
    }
    if (welcomeStep < 3) { welcomeStep++; paintWelcome(); return; }
    finishWelcome();
  };
  $('#welcome-skip').onclick = finishWelcome;
  $('#welcome-import').onclick = () => {
    finishWelcome();
    selectTab('guide', true);
    selectArea('ajustes');
    $('#import-file').click();
  };
  // Fechar com Esc também conta como "pular": as boas-vindas não voltam.
  // v4.19 · O Esc dispara "cancel" na hora; o "close" chega depois. Gravar já no cancel evita perder a escolha
  // se o app for recarregado ou fechado logo em seguida.
  $('#welcome').addEventListener('cancel', () => {
    if (!state.onboarded) { state.onboarded = true; save(); }
  });
  $('#welcome').addEventListener('close', () => {
    // Sem render(): o nome já foi aplicado no passo 1, e redesenhar aqui trocava os botões
    // da tela logo após "Pular", enquanto a pessoa (ou um teste) já interagia com eles.
    if (!state.onboarded) { state.onboarded = true; save(); }
  });
  if (C.needsWelcome(state)) {
    welcomeStep = 1;
    $('#welcome-name').value = C.displayName(state);
    $('#welcome').showModal();
    paintWelcome();
  }
}
