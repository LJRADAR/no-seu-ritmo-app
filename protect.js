import {$} from './dom.js';
import {C, backup, state} from './store.js';
import {notify} from './notices.js';
import {canShareBackup, shareBackup} from './routine.js';

// Proteção dos dados (v4.2): instalação na Tela de Início, armazenamento persistente e lembrete de backup.
// Nada aqui bloqueia o uso do app nem altera treinos, registros ou snapshots.
let installPrompt = null;
let backupReminderDismissed = false;

export function isStandalone() {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches === true || navigator.standalone === true;
  } catch {
    return false;
  }
}

const STORAGE_STATUS = {
  persisted: 'Protegido: o navegador confirmou que guarda seus dados de forma persistente. Mesmo assim, mantenha backups.',
  'not-persisted': 'Não confirmado: o navegador ainda pode apagar os dados se o app ficar muito tempo sem uso. Instale na Tela de Início e mantenha backups.',
  unsupported: 'Este navegador não informa se os dados estão protegidos. Instale na Tela de Início e mantenha backups.'
};

async function storageStatus() {
  try {
    if (!navigator.storage?.persisted) return 'unsupported';
    return (await navigator.storage.persisted()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'unsupported';
  }
}

async function requestPersistence() {
  try {
    if (!navigator.storage?.persist) return 'unsupported';
    return (await navigator.storage.persist()) ? 'persisted' : 'not-persisted';
  } catch {
    return 'unsupported';
  }
}

function paintStorageStatus(status) {
  $('#persist-status').textContent = STORAGE_STATUS[status] || STORAGE_STATUS.unsupported;
  $('#persist-request').hidden = status !== 'not-persisted';
}

async function renderProtection() {
  const installed = isStandalone();
  $('#install-steps').hidden = installed;
  $('#install-done').hidden = !installed;
  $('#install-native').hidden = installed || !installPrompt;
  paintStorageStatus(await storageStatus());
}

function backupReminderText(reminder) {
  const one = reminder.pending === 1;
  if (reminder.never) return `Você ainda não exportou um backup. ${one ? 'Há 1 registro guardado' : `Há ${reminder.pending} registros guardados`} só neste navegador.`;
  const records = `${reminder.pending} ${one ? 'registro novo' : 'registros novos'}`;
  const when = reminder.days === 0 ? 'hoje' : reminder.days === 1 ? 'há 1 dia' : `há ${reminder.days} dias`;
  return `Seu último backup foi ${when}. Desde então: ${records}.`;
}

export function renderBackupReminder(now = new Date()) {
  const reminder = C.backupReminder(state, now);
  $('#backup-reminder').hidden = backupReminderDismissed || !reminder.due;
  if (reminder.due) $('#backup-reminder-message').textContent = backupReminderText(reminder);
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#backup-reminder-export').onclick = () => {
    // v4.13: onde o menu Compartilhar aceita arquivos (iPhone, Android), o lembrete usa "Enviar backup".
    if (canShareBackup()) { shareBackup(); return; }
    backup();
    renderBackupReminder();
  };
  $('#backup-reminder-dismiss').onclick = () => {
    // Só esconde nesta visita; o lembrete volta quando o app for aberto de novo.
    backupReminderDismissed = true;
    renderBackupReminder();
    notify('Lembrete adiado. Você pode exportar quando quiser em Meu plano → Ajustes e dados.');
  };
  $('#persist-request').onclick = async () => {
    const status = await requestPersistence();
    paintStorageStatus(status);
    notify(status === 'persisted' ? 'O navegador confirmou a proteção dos dados.' : 'O navegador não confirmou a proteção. Instale na Tela de Início e mantenha backups.');
  };
  $('#install-native').onclick = async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { /* O usuário ainda pode instalar pelo menu do navegador. */ }
    renderProtection();
  };
  window.addEventListener('beforeinstallprompt', event => {
    // Chrome/Android: guarda o convite para mostrar um botão próprio, sem abrir nada sozinho.
    event.preventDefault();
    installPrompt = event;
    renderProtection();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    renderProtection();
  });
  // Aberto como app da Tela de Início: pede a proteção uma vez por abertura, sem janela extra.
  if (isStandalone()) requestPersistence().then(paintStorageStatus);
  renderProtection();
  renderBackupReminder();
}
