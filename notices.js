// Avisos (v4.15): mensagem passageira, faixa de avisos sobre os dados e diálogo de confirmação.
import {$} from './dom.js';
import {selectArea, selectTab} from './app.js';

let pendingAction = null;
let actionTrigger = null;
export function notify(message) {
  $('#notice').textContent = message;
}
// Avisos sobre os dados (recuperação, migração): ficam até o usuário fechar,
// mesmo ao trocar de dia ou aba, ao contrário das mensagens passageiras de notify().
let dataNoticeTab = null;
let dataNoticeArea = null;
export function dataNotice(message, action = null) {
  $('#data-notice-message').textContent = message;
  dataNoticeTab = action ? action.tab : null;
  dataNoticeArea = action?.area || null;
  $('#data-notice-action').hidden = !action;
  if (action) $('#data-notice-action').textContent = action.label;
  $('#data-notice').hidden = false;
}
export function ask(title, text, action) {
  actionTrigger = document.activeElement;
  pendingAction = action;
  $('#action-title').textContent = title;
  $('#action-description').textContent = text;
  $('#action-dialog').showModal();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#action-cancel').onclick = () => $('#action-dialog').close();
  $('#action-confirm').onclick = () => {
    const action = pendingAction;
    $('#action-dialog').close();
    pendingAction = null;
    action?.();
  };
  $('#action-dialog').addEventListener('close', () => {
    if (actionTrigger?.isConnected) actionTrigger.focus();
  });
  $('#data-notice-close').onclick = () => { $('#data-notice').hidden = true; };
  $('#data-notice-action').onclick = () => {
    if (dataNoticeTab) selectTab(dataNoticeTab, true);
    if (dataNoticeArea) selectArea(dataNoticeArea);
  };
}
