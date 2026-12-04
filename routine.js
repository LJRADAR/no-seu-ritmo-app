import {$} from './dom.js';
import {C, download, save, state} from './store.js';
import {notify} from './notices.js';
import {renderBackupReminder} from './protect.js';

// v4.13 · Rotina e segurança dos dados:
// - "Enviar backup" usa o menu Compartilhar do aparelho (navigator.share com arquivo), quando disponível.
//   Continua existindo "Exportar backup" (download), que funciona em qualquer navegador.
// - "Adicionar treinos ao Calendário" gera um .ics de segunda a quinta; quem avisa é o Calendário do aparelho.
function backupFile(now) {
  return new File([C.backupText(state, now)], C.backupFilename(now), {type: 'application/json'});
}
export function canShareBackup() {
  try {
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function'
      && navigator.canShare({files: [backupFile(new Date().toISOString())]});
  } catch { return false; }
}
function paintShareBackup() {
  const available = canShareBackup();
  $('#share-backup').hidden = !available;
  $('#share-backup-help').hidden = !available;
}
export async function shareBackup() {
  const now = new Date().toISOString();
  try {
    await navigator.share({files: [backupFile(now)], title: 'Backup No Seu Ritmo'});
  } catch (error) {
    // Cancelar no menu não conta como backup feito.
    if (error && error.name === 'AbortError') { notify('Envio cancelado. Nenhum backup foi enviado.'); return; }
    notify('Não foi possível abrir o menu Compartilhar. Use “Exportar backup”.');
    return;
  }
  state.lastBackupAt = now;
  save();
  renderBackupReminder();
  notify('Backup enviado. Guarde o arquivo num lugar fora do celular, como iCloud Drive ou seu e-mail.');
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#share-backup').onclick = shareBackup;
  $('#reminder-ics').onclick = () => {
    const time = $('#reminder-time').value;
    if (!C.validTime(time)) {
      notify('Escolha um horário válido para o lembrete.');
      $('#reminder-time').focus();
      return;
    }
    download(C.calendarIcs(time), 'no-seu-ritmo-treinos.ics', 'text/calendar');
    notify(`Arquivo do Calendário preparado: segunda a quinta, às ${time}. Abra o arquivo e confirme para adicionar.`);
  };
  paintShareBackup();
}
