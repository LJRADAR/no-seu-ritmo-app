'use strict';

const C = TrainingCore;
const $ = selector => document.querySelector(selector);
const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const STORAGE = 'julhao-force-v2';
const LEGACY = 'julhao-force-v1';
const RECOVERY = 'julhao-force-recovery';
let state = C.emptyState();
let preservedRaw = null;
let needsPreservation = false;
let storageBlocked = false;
let pendingAction = null;
let actionTrigger = null;
let videoTrigger = null;
let audioContext = null;
let activeTab = 'training';
const timer = new C.Timer();

function notify(message) {
  $('#notice').textContent = message;
}

function storageWarning(message) {
  storageBlocked = true;
  $('#storage-warning').hidden = false;
  $('#storage-message').textContent = message;
}

// Avisos sobre os dados (recuperação, migração): ficam até o usuário fechar,
// mesmo ao trocar de dia ou aba, ao contrário das mensagens passageiras de notify().
let dataNoticeTab = null;
function dataNotice(message, action = null) {
  $('#data-notice-message').textContent = message;
  dataNoticeTab = action ? action.tab : null;
  $('#data-notice-action').hidden = !action;
  if (action) $('#data-notice-action').textContent = action.label;
  $('#data-notice').hidden = false;
}

function save() {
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

function load() {
  try {
    const current = localStorage.getItem(STORAGE);
    const raw = current ?? localStorage.getItem(LEGACY);
    if (raw === null) return;
    preservedRaw = raw;
    let parsed;
    try { parsed = JSON.parse(raw); }
    catch {
      needsPreservation = true;
      dataNotice('Dados ilegíveis. O app abriu vazio; a cópia original está guardada e pode ser baixada em Meu plano → Recuperação de dados.', {label: 'Abrir Meu plano', tab: 'guide'});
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

function currentKey() {
  const {cycle, week, day} = state.selection;
  return C.sessionKey(cycle, week, day);
}
function currentLog() { return state.logs.find(log => log.key === currentKey()); }
function currentList() { return C.list(state.selection.day); }
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
}

function renderDays() {
  const {cycle, week, day} = state.selection;
  $('#days').innerHTML = DAYS.map((name, index) => {
    const done = state.logs.some(log => log.key === C.sessionKey(cycle, week, index));
    const kind=index<4?`Treino ${index%2?'B':'A'}`:index===6?'Descanso':'Movimento leve';
    // Nome acessível vem do texto (sem aria-label), para coincidir com o que aparece na tela (WCAG 2.5.3).
    return `<button class="${index===day?'selected':''} ${done?'day-done':''}" data-day="${index}" aria-pressed="${index===day}"><b><span aria-hidden="true">${name.slice(0,3)}</span><span class="sr-only">${name}, ${kind}${done?', registrado':''}</span></b><span aria-hidden="true">${done?'✓':''}</span></button>`;
  }).join('');
}

function updateCount() {
  const {day} = state.selection;
  const total = C.validSetKeys(day).length;
  const count = C.count(C.session(state).sets, day);
  const done = !!currentLog();
  $('#count').textContent = `${count} / ${total}`;
  $('#progress').max = total || 1;
  $('#progress').value = count;
  $('#complete').disabled = done || count !== total;
  $('#complete').textContent = done ? 'Dia registrado ✓' : day >= 4 ? 'Registrar meu dia' : count === total ? 'Registrar treino concluído' : 'Conclua as séries para registrar';
  $('#snapshot-note').hidden = !done;
  // Registros novos ou desfeitos mudam o lembrete de backup.
  if (typeof renderBackupReminder === 'function') renderBackupReminder();
}

function render() {
  const {cycle, week, day} = state.selection;
  $('#cycle').replaceChildren(...state.cycles.map(id => new Option(`Ciclo ${id}`, id)));
  $('#cycle').value = String(cycle);
  $('#week').value = String(week);
  renderDays();
  const session = C.session(state);
  $('#exercises').innerHTML = currentList().map((e, index) => `
    <article class="exercise" data-exercise="${e.id}">
      <div class="cardtop"><span class="num">${String(index + 1).padStart(2, '0')}</span>
        <div><h3>${escapeHtml(e.name)}</h3><p>${escapeHtml(e.reps)} · ${escapeHtml(e.focus)}</p></div>
      </div>
      <div class="cardbody">
        <button class="videocta" data-video="${e.id}"><img src="https://i.ytimg.com/vi/${e.video}/mqdefault.jpg" alt="" loading="lazy"><span>▶ Ver demonstração<small>Vídeo + orientação</small></span></button>
        <p class="instruction">${escapeHtml(e.instruction)}</p>
        <div class="sets">${Array.from({length: e.series}, (_, s) => {
          const id = `${e.id}:${s}`, done = session.sets[id] === true;
          return `<button data-set="${id}" data-series="${s + 1}" aria-label="${escapeHtml(e.name)}, série ${s + 1}" aria-pressed="${done}" class="${done ? 'done' : ''}">${done ? '✓ ' : ''}Série ${s + 1}</button>`;
        }).join('')}</div>
        <button class="rest" data-timer="75">◷ Descansar 75 segundos</button>
      </div>
    </article>`).join('');
  $('#notes').value = session.note;
  $('#sound').checked = state.sound;
  updateCount();
  if (typeof renderDesign === 'function') renderDesign();
  if (typeof renderExperience === 'function') renderExperience();
  if (typeof renderAwake === 'function') renderAwake();
}

function selectDay(day) {
  if (day !== state.selection.day) notify('');
  state.selection.day = day;
  save();
  render();
  document.querySelector(`[data-day="${day}"]`).focus();
}

function selectTab(id, focus = false) {
  if (id !== activeTab) notify('');
  activeTab = id;
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  tabs.forEach(tab => {
    const selected = tab.dataset.tab === id;
    tab.classList.toggle('active', selected);
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focus) tab.focus();
  });
  ['training', 'history', 'guide'].forEach(name => { $('#' + name).hidden = name !== id; });
  if (id === 'history') renderHistory();
  window.scrollTo({top:0,behavior:'instant'});
}

function renderHistory() {
  if (typeof renderDashboard === 'function') renderDashboard();
  const root = $('#historylist');
  root.replaceChildren();
  if (!state.logs.length) { root.textContent = 'Seu primeiro treino registrado vai aparecer aqui. Cada sessão conta.'; return; }
  state.logs.slice().reverse().forEach(log => {
    const article = document.createElement('article');
    article.className = 'historyitem';
    const heading = document.createElement('h3');
    heading.textContent = `${DAYS[log.day]} · Ciclo ${log.cycle} · Semana ${log.week}`;
    const text = document.createElement('p');
    heading.textContent += log.day >= 4 ? ' · Recuperação' : '';
    const date = log.date ? new Date(log.date).toLocaleString('pt-BR') : 'Data não disponível';
    text.textContent = `${date}\n${log.note || 'Sem anotação no momento do registro.'}`;
    const details = document.createElement('p');
    details.className = 'small';
    details.textContent = log.day >= 4 ? 'Dia de recuperação. Não conta como treino de força.' : log.sets === null
      ? 'Registro anterior à atualização: as séries não foram guardadas naquela versão.'
      : C.list(log.day).map(e => `${e.name}: ${Array.from({length: e.series}, (_, i) => log.sets[`${e.id}:${i}`] === true).filter(Boolean).length}/${e.series}`).join(' · ');
    const button = document.createElement('button');
    button.textContent = 'Desfazer registro';
    button.onclick = () => ask('Desfazer este registro?', 'A conclusão sairá do histórico. Suas séries e notas da sessão serão mantidas.', () => {
      state.logs = state.logs.filter(item => item.key !== log.key);
      save(); renderHistory(); renderDays(); updateCount();
      $('#history-title').focus();
      notify('Registro desfeito. A sessão continua disponível.');
    });
    const performance = document.createElement('p'); performance.className = 'small';
    performance.textContent = C.list(log.day).flatMap(e => Array.from({length:e.series}, (_,i) => {
      const m = log.measurements?.[`${e.id}:${i}`];
      return m && (m.reps !== null || m.resistance) ? `${e.name}, S${i+1}: ${m.reps ?? '—'} reps · ${m.resistance || 'sem resistência anotada'}` : '';
    })).filter(Boolean).join(' | ') + (log.effort ? ` · Esforço: ${log.effort}` : '');
    article.append(heading, text, details, performance, button);
    root.append(article);
  });
}

function ask(title, text, action) {
  actionTrigger = document.activeElement;
  pendingAction = action;
  $('#action-title').textContent = title;
  $('#action-description').textContent = text;
  $('#action-dialog').showModal();
}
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

function download(text, filename, type = 'application/json') {
  const blob = new Blob([text], {type});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function backup() {
  // Registra a exportação antes de gerar o arquivo, para o próprio backup levar essa data.
  state.lastBackupAt = new Date().toISOString();
  save();
  if (typeof renderBackupReminder === 'function') renderBackupReminder();
  download(JSON.stringify({app: 'julhao-force', exportedAt: new Date().toISOString(), state}, null, 2), `julhao-treino-backup-${new Date().toISOString().slice(0, 10)}.json`);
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
$('#export').onclick = backup;
$('#export-warning').onclick = backup;
$('#data-notice-close').onclick = () => { $('#data-notice').hidden = true; };
$('#data-notice-action').onclick = () => { if (dataNoticeTab) selectTab(dataNoticeTab, true); };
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

function openVideo(id, trigger) {
  const exercise = [...WORKOUTS.A, ...WORKOUTS.B].find(item => item.id === id);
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
$('#closevideo').onclick = () => $('#video').close();
$('#video').addEventListener('close', () => {
  $('#player').replaceChildren();
  if (videoTrigger?.isConnected) videoTrigger.focus();
});

async function unlockAudio() {
  if (!state.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Som indisponível');
    audioContext ||= new Audio();
    await audioContext.resume();
  } catch { notify('O som não está disponível neste navegador. O aviso visual continua ativo.'); }
}
function beep() {
  if (!state.sound || audioContext?.state !== 'running') return;
  try {
    const tone = audioContext.createOscillator(), volume = audioContext.createGain();
    tone.frequency.value = 700;
    volume.gain.setValueAtTime(0.08, audioContext.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.25);
    tone.connect(volume); volume.connect(audioContext.destination);
    tone.start(); tone.stop(audioContext.currentTime + 0.25);
    tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  } catch { /* Visual/live-region completion is always available. */ }
}
function paintTimer() {
  $('#clock').textContent = `${String(Math.floor(timer.remaining / 60)).padStart(2, '0')}:${String(timer.remaining % 60).padStart(2, '0')}`;
  $('#timerlabel').textContent = timer.remaining === 0 ? `${timer.label} concluído` : timer.label;
  $('#pause').textContent = timer.remaining === 0 ? 'Repetir' : timer.running ? 'Pausar' : 'Continuar';
}
function startTimer(seconds, label) {
  unlockAudio();
  timer.start(seconds, label || (seconds === 75 ? 'Descanso' : seconds === 300 ? 'Aquecimento' : 'Cardio'));
  $('#timer').hidden = false;
  $('#timer-announcement').textContent = '';
  paintTimer();
}
function tick() {
  if (timer.tick()) {
    $('#timer-announcement').textContent = `${timer.label}: tempo concluído.`;
    beep();
    try { navigator.vibrate?.(200); } catch {}
  }
  paintTimer();
}
setInterval(tick, 250);
document.addEventListener('visibilitychange', tick);
$('#pause').onclick = () => {
  unlockAudio();
  if (timer.remaining === 0) {
    timer.repeat();
    $('#timer-announcement').textContent = '';
  } else if (timer.running) timer.pause();
  else timer.resume();
  paintTimer();
};
$('#dismiss').onclick = () => { timer.running = false; $('#timer').hidden = true; };
$('#sound').onchange = async event => { state.sound = event.target.checked; save(); await unlockAudio(); beep(); };

$('#week').onchange = event => { state.selection.week = Number(event.target.value); save(); render(); };
$('#cycle').onchange = event => { state.selection.cycle = Number(event.target.value); save(); render(); };
$('#new-cycle').onclick = () => ask('Começar um novo ciclo?', 'O próximo ciclo começará na semana 1, com séries vazias. Os ciclos e históricos anteriores permanecem disponíveis. O plano e as cargas não aumentam automaticamente.', () => {
  C.newCycle(state); save(); render(); notify(`Ciclo ${state.selection.cycle} iniciado. Seus ciclos anteriores foram mantidos.`);
});
$('#notes').oninput = event => { C.session(state).note = event.target.value; save(); };
$('#complete').onclick = () => {
  if (!C.complete(state)) return;
  const persisted = save();
  updateCount(); renderDays();
  if (typeof renderDashboard === 'function') renderDashboard();
  $('#notice').focus();
  const name = C.displayName(state);
  notify(persisted ? (name ? `Dia registrado, ${name}.` : 'Dia registrado!') : 'Treino registrado apenas nesta aba. Exporte um backup antes de fechar.');
};

$('.tabs').addEventListener('keydown', event => {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const index = tabs.indexOf(event.target);
  if (index < 0) return;
  let next;
  if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
  else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = tabs.length - 1;
  else return;
  event.preventDefault(); selectTab(tabs[next].dataset.tab, true);
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.day !== undefined) {
    const day = Number(button.dataset.day);
    selectDay(day);
  }
  if (button.dataset.set) {
    const key = button.dataset.set, current = C.session(state);
    if (!C.validSetKeys(state.selection.day).includes(key)) return;
    current.sets[key] = !current.sets[key];
    button.classList.toggle('done', current.sets[key]);
    button.setAttribute('aria-pressed', String(current.sets[key]));
    button.textContent = `${current.sets[key] ? '✓ ' : ''}Série ${button.dataset.series}`;
    save(); updateCount();
    if (typeof afterSet === 'function') afterSet(key, current.sets[key]); // Keep the actual button, its focus and scroll position.
  }
  if (button.dataset.video) openVideo(button.dataset.video, button);
  if (button.dataset.timer) {const rest = Number(button.dataset.timer) === 75; startTimer(rest ? state.preferences.rest : Number(button.dataset.timer), button.dataset.label || (rest ? 'Descanso' : undefined));}
  if (button.dataset.tab) selectTab(button.dataset.tab);
});

load();
render();
