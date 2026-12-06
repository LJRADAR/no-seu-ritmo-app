// Dados (v4.15): estado, salvamento, leitura com migração e recuperação, backup, importação e restauração.
// Preserva as chaves de armazenamento e os snapshots; nunca grava por cima de dados que não conseguiu ler.
import {$} from './dom.js';
import {ask, dataNotice, notify} from './notices.js';
import {render, renderHistory} from './app.js';
import {renderBackupReminder} from './protect.js';

// core.js e exercises.js continuam scripts clássicos (os testes Node usam require) e publicam TrainingCore.
export const C = globalThis.TrainingCore;
const STORAGE = 'julhao-force-v2';
const LEGACY = 'julhao-force-v1';
const RECOVERY = 'julhao-force-recovery';
export let state = C.emptyState();
let preservedRaw = null;
let needsPreservation = false;
let storageBlocked = false;
function storageWarning(message) {
  storageBlocked = true;
  $('#storage-warning').hidden = false;
  $('#storage-message').textContent = message;
}
export function save() {
  try {
    if (needsPreservation) {
      // Preserve damaged input before writing a normalized replacement.
      localStorage.setItem(RECOVERY, preservedRaw);
      needsPreservation = false;
    }
    localStorage.setItem(STORAGE, JSON.stringify(state));
    storageBlocked = false;
    $('#storage-warning').hidden = true;
    return true;
  } catch {
    storageWarning('Não está salvando neste navegador. Seus ajustes permanecem nesta aba; exporte um backup antes de fechá-la.');
    return false;
  }
}
export function load() {
  try {
    const current = localStorage.getItem(STORAGE);
    const raw = current ?? localStorage.getItem(LEGACY);
    if (raw === null) return;
    preservedRaw = raw;
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch {
      needsPreservation = true;
      dataNotice('Dados ilegíveis. O app abriu vazio; a cópia original está guardada e pode ser baixada em Meu plano → Ajustes e dados → Recuperação de dados.', {label: 'Abrir Ajustes e dados', tab: 'guide', area: 'ajustes'});
      return;
    }
    // Preserve data from another version before any replacement.
    if (C.object(parsed) && parsed.schemaVersion !== undefined && parsed.schemaVersion !== 2) {
      storageWarning('Dados de outra versão encontrados. Exporte a cópia original antes de restaurar ou importar.');
      needsPreservation = true;
      return;
    }
    const result = C.normalize(parsed);
    state = result.state;
    needsPreservation = current !== null && result.issues.length > 0;
    if (result.issues.length) dataNotice('Alguns campos foram recuperados. A cópia original foi preservada; confira seu histórico.', {label: 'Ver histórico', tab: 'history'});
    else if (result.migrated) dataNotice('Seus treinos anteriores foram trazidos para o ciclo 1. A cópia original foi mantida.', {label: 'Ver histórico', tab: 'history'});
    save();
  } catch {
    storageWarning('Armazenamento indisponível. Você pode treinar nesta aba e exportar um backup.');
  }
}
export function currentKey() {
  const {cycle, week, day} = state.selection;
  return C.sessionKey(cycle, week, day);
}
export function currentLog() { return state.logs.find(log => log.key === currentKey()); }
export function currentList() { return C.list(state.selection.day, state.selection.week); }
export function download(text, filename, type = 'application/json') {
  const blob = new Blob([text], {type});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function backup() {
  // Registra a exportação antes de gerar o arquivo, para o próprio backup levar essa data.
  const now = new Date().toISOString();
  state.lastBackupAt = now;
  save();
  renderBackupReminder();
  download(C.backupText(state, now), C.backupFilename(now));
  notify('Backup preparado. No iPhone, confira se o arquivo foi salvo em Arquivos.');
}
function preserveBeforeReplace() {
  // If rollback cannot be persisted, refuse destructive replacement.
  try {
    localStorage.setItem('julhao-force-before-replace', JSON.stringify(state));
    return true;
  } catch {
    notify('Não foi possível guardar uma cópia de segurança. Exporte seu backup e libere o armazenamento antes de substituir os dados.');
    return false;
  }
}
function replaceState(next) {
  if (!preserveBeforeReplace()) return false;
  const before = state;
  state = next;
  if (!save()) { state = before; notify('Substituição cancelada: não foi possível salvar. Seus dados anteriores continuam ativos.'); return false; }
  render(); renderHistory();
  return true;
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#export').onclick = backup;
  $('#export-warning').onclick = backup;
  $('#retry-save').onclick = () => { if (save()) notify('Salvamento restabelecido.'); };
  $('#export-original').onclick = () => {
    try {
      const raw = preservedRaw ?? localStorage.getItem(RECOVERY) ?? localStorage.getItem(LEGACY);
      if (raw === null) { notify('Não há cópia original anterior disponível.'); return; }
      download(raw, 'julhao-treino-dados-originais.json');
      notify('Cópia original preparada. Se estiver corrompida, guarde-a para recuperação técnica.');
    } catch { notify('Não foi possível acessar a cópia original.'); }
  };
  $('#restore-previous').onclick = () => {
    try {
      const raw = localStorage.getItem('julhao-force-before-replace');
      if (!raw) { notify('Nenhuma substituição anterior disponível para desfazer.'); return; }
      const previous = C.parseBackup(raw);
      ask('Restaurar a cópia anterior?', 'Voltará ao estado salvo antes da última importação ou restauração. O estado atual também será preservado.', () => {
        if (replaceState(previous)) notify('Cópia anterior restaurada.');
      });
    } catch { notify('A cópia anterior não pôde ser lida. Nenhum dado foi alterado.'); }
  };
  $('#reset-data').onclick = () => ask('Restaurar dados do app?', 'O app voltará a um ciclo vazio. Uma cópia do estado atual será guardada neste navegador e poderá ser restaurada. Recomendamos exportar um backup antes.', () => {
    if (replaceState(C.emptyState())) notify('App restaurado. Use “Restaurar cópia anterior” para desfazer.');
  });
  $('#import-button').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { notify('Arquivo maior que 5 MB. Nenhum dado foi alterado.'); return; }
    try {
      const next = C.parseBackup(await file.text());
      ask('Importar este backup?', `${next.cycles.length} ciclo(s), ${Object.keys(next.sessions).length} sessão(ões) e ${next.logs.length} registro(s). A importação SUBSTITUI os dados atuais; não mescla. Guardaremos uma cópia para desfazer.`, () => {
        if (replaceState(next)) notify('Backup importado. Confira seu histórico.');
      });
    } catch (error) { notify(error.message || 'Não foi possível ler o backup.'); }
  };
}
