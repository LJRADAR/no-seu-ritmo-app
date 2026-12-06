// Tela Treinar e navegação (v4.15): dias, séries, cartão do dia, abas, áreas de Meu plano e histórico.
import {$, DAYS, escapeHtml} from './dom.js';
import {C, currentList, currentLog, load, save, state} from './store.js';
import {ask, notify} from './notices.js';
import {startTimer} from './timer.js';
import {openVideo} from './video.js';
import {afterSet, renderDashboard, renderExperience} from './experience.js';
import {renderDesign, renderLevelProgress} from './design.js';
import {renderBackupReminder} from './protect.js';
import {renderAwake} from './awake.js';

let activeTab = 'training';
function renderDays() {
  const {cycle, week, day} = state.selection;
  $('#days').innerHTML = DAYS.map((name, index) => {
    const done = state.logs.some(log => log.key === C.sessionKey(cycle, week, index));
    const letter = C.letter(index, week);
    const kind = letter ? `Treino ${letter}` : 'Descanso';
    const short = letter || 'pausa';
    const today = index === (new Date().getDay() + 6) % 7;
    const classes = [index === day && 'selected', done && 'day-done', index >= C.STRENGTH_DAYS && 'rest-day', today && 'today'].filter(Boolean).join(' ');
    // Nome acessível vem do texto (sem aria-label), para coincidir com o que aparece na tela (WCAG 2.5.3).
    return `<button class="${classes}" data-day="${index}" aria-pressed="${index === day}"><b><span aria-hidden="true">${name.slice(0, 3)}</span><span class="sr-only">${name}, ${kind}${today ? ', hoje' : ''}${done ? ', registrado' : ''}</span></b><span aria-hidden="true">${short}${done ? ' ✓' : ''}</span></button>`;
  }).join('');
}
function updateCount() {
  const {day, week} = state.selection;
  const total = C.validSetKeys(day, week).length;
  const count = C.count(C.session(state).sets, day, week);
  const done = !!currentLog();
  $('#count').textContent = `${count}/${total}`;
  $('#progress').max = total || 1;
  $('#progress').value = count;
  // Anel do cartão do dia: a parte verde cresce com as séries feitas.
  const ring = $('#ring');
  if (ring) {
    const length = 2 * Math.PI * 27;
    ring.style.strokeDasharray = `${length}`;
    ring.style.strokeDashoffset = `${total ? length * (1 - count / total) : length}`;
    $('#today-ring').hidden = !total;
  }
  $('#complete').disabled = done || count !== total;
  $('#complete').textContent = done ? 'Dia registrado ✓' : day >= C.STRENGTH_DAYS ? 'Registrar meu dia' : count === total ? 'Registrar treino concluído' : 'Conclua as séries para registrar';
  $('#snapshot-note').hidden = !done;
  renderLevelProgress();
  // Registros novos ou desfeitos mudam o lembrete de backup.
  renderBackupReminder();
  renderReturnNotice();
}
// v4.21 · Volta sem culpa: depois de 7 dias ou mais sem registro, uma mensagem acolhedora. Some ao registrar
// um dia ou ao fechar (só nesta visita). Não pula semana, não muda ciclo nem carga.
let returnDismissed = false;
function renderReturnNotice(now = new Date()) {
  const gap = C.returnGap(state, now);
  $('#return-notice').hidden = returnDismissed || !gap;
  if (!gap) return;
  const name = C.displayName(state);
  $('#return-message').textContent = `Que bom te ver de volta${name ? `, ${name}` : ''}! Seu último registro foi há ${gap.days} dias. Retome no seu ritmo: o plano continua o mesmo, sem cobrança.`
    + (gap.long ? ' Depois de uma pausa longa, vale conversar com seu profissional antes de retomar.' : '');
}
export function render() {
  const {cycle, week, day} = state.selection;
  $('#cycle').replaceChildren(...state.cycles.map(id => new Option(`Ciclo ${id}`, id)));
  $('#cycle').value = String(cycle);
  $('#week').value = String(week);
  renderDays();
  const session = C.session(state);
  $('#exercises').innerHTML = currentList().map((e, index) => `
    <article class="exercise" data-exercise="${e.id}" data-index="${index + 1}">
      <div class="ex-row">
        <button class="ex-thumb" data-video="${e.id}" aria-label="Ver demonstração: ${escapeHtml(e.name)}"><img src="https://i.ytimg.com/vi/${e.video}/mqdefault.jpg" alt="" loading="lazy"><span aria-hidden="true">▶</span></button>
        <div class="ex-info"><h3>${escapeHtml(e.name)}</h3><p>${escapeHtml(e.reps)} · ${escapeHtml(e.focus)}</p></div>
        <div class="sets">${Array.from({length: e.series}, (_, s) => {
          const id = `${e.id}:${s}`, done = session.sets[id] === true;
          return `<button data-set="${id}" data-series="${s + 1}" aria-label="${escapeHtml(e.name)}, série ${s + 1}" aria-pressed="${done}" class="${done ? 'done' : ''}">${done ? '✓' : s + 1}</button>`;
        }).join('')}</div>
      </div>
      <details class="ex-more"><summary>Como fazer, descanso e anotações</summary>
        <div class="ex-more-body">
          <p class="instruction">${escapeHtml(e.instruction)}</p>
          <button class="rest" data-timer="75">Descansar 75 segundos</button>
        </div>
      </details>
    </article>`).join('');
  $('#notes').value = session.note;
  $('#sound').checked = state.sound;
  updateCount();
  renderDesign();
  renderExperience();
  renderAwake();
}
export function selectDay(day) {
  if (day !== state.selection.day) notify('');
  state.selection.day = day;
  save();
  render();
  document.querySelector(`[data-day="${day}"]`).focus();
}
export function selectTab(id, focus = false) {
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
// Meu plano em 4 áreas (v4.11): Plano, Equipamento, Exercícios, Ajustes e dados.
export function selectArea(area, focus = false) {
  document.querySelectorAll('[data-area]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.area === area)));
  document.querySelectorAll('[data-area-panel]').forEach(panel => { panel.hidden = panel.dataset.areaPanel !== area; });
  document.querySelector(`[data-area="${area}"]`)?.scrollIntoView?.({block: 'nearest', inline: 'nearest'});
  if (focus) document.querySelector(`[data-area="${area}"]`)?.focus();
}
export function renderHistory() {
  renderDashboard();
  const root = $('#historylist');
  root.replaceChildren();
  if (!state.logs.length) { root.textContent = 'Seu primeiro treino registrado vai aparecer aqui. Cada sessão conta.'; return; }
  // v4.12: lista compacta. Cada registro abre para mostrar nota, séries, repetições e "Desfazer registro".
  state.logs.slice().reverse().forEach(log => {
    const item = document.createElement('details');
    item.className = 'historyitem';
    const summary = document.createElement('summary');
    const title = document.createElement('span');
    title.className = 'hi-title';
    const when = log.date ? new Date(log.date) : null;
    const valid = when && Number.isFinite(when.getTime());
    const shortDay = valid ? when.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) : 'sem data';
    title.textContent = `${DAYS[log.day]}, ${shortDay} · ${C.isRecoveryLog(log) ? 'Recuperação' : C.logLetter(log) === C.PREVIOUS ? 'Treino do plano anterior' : `Treino ${C.logLetter(log)}`}`;
    const meta = document.createElement('span');
    meta.className = 'hi-meta';
    const total = log.sets ? C.logSetTotal(log) : 0;
    const parts = [`Ciclo ${log.cycle} · semana ${log.week}`];
    if (!C.isRecoveryLog(log)) parts.push(log.sets === null ? 'séries não guardadas' : `${C.logSetCount(log)}/${total} séries`);
    if (Number.isInteger(log.duration)) parts.push(`${Math.max(1, Math.round(log.duration / 60))} min de treino`);
    meta.textContent = parts.join(' · ');
    summary.append(title, meta);
    if (log.effort) {
      const tag = document.createElement('span');
      tag.className = 'evo-tag hi-tag';
      tag.textContent = log.effort;
      summary.append(tag);
    }
    const text = document.createElement('p');
    text.textContent = `${valid ? when.toLocaleString('pt-BR') : 'Data não disponível'}\n${log.note || 'Sem anotação no momento do registro.'}`;
    const details = document.createElement('p');
    details.className = 'small';
    details.textContent = C.isRecoveryLog(log) ? 'Dia de recuperação. Não conta como treino de força.' : log.sets === null
      ? 'Registro anterior à atualização: as séries não foram guardadas naquela versão.'
      : C.logExercises(log).map(e => { const n = C.logSeries(log, e); return `${e.name}: ${Array.from({length: n}, (_, i) => log.sets[`${e.id}:${i}`] === true).filter(Boolean).length}/${n}`; }).join(' · ');
    const button = document.createElement('button');
    button.textContent = 'Desfazer registro';
    button.onclick = () => ask('Desfazer este registro?', 'A conclusão sairá do histórico. Suas séries e notas da sessão serão mantidas.', () => {
      state.logs = state.logs.filter(entry => entry.key !== log.key);
      save(); renderHistory(); renderDays(); updateCount();
      $('#history-title').focus();
      notify('Registro desfeito. A sessão continua disponível.');
    });
    const performance = document.createElement('p'); performance.className = 'small';
    performance.textContent = C.logExercises(log).flatMap(e => Array.from({length: C.logSeries(log, e)}, (_,i) => {
      const m = log.measurements?.[`${e.id}:${i}`];
      return m && (m.reps !== null || m.resistance) ? `${e.name}, S${i+1}: ${m.reps ?? '—'} ${e.seconds ? 's' : 'reps'} · ${m.resistance || 'sem resistência anotada'}` : '';
    })).filter(Boolean).join(' | ') + (log.effort ? ` · Esforço: ${log.effort}` : '');
    const body = document.createElement('div');
    body.className = 'hi-body';
    body.append(text, details);
    if (performance.textContent) body.append(performance);
    body.append(button);
    item.append(summary, body);
    root.append(item);
  });
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#return-dismiss').onclick = () => { returnDismissed = true; renderReturnNotice(); $('#focus-start').focus(); };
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
    renderDashboard();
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
      if (!C.validSetKeys(state.selection.day, state.selection.week).includes(key)) return;
      current.sets[key] = !current.sets[key];
      button.classList.toggle('done', current.sets[key]);
      button.setAttribute('aria-pressed', String(current.sets[key]));
      button.textContent = current.sets[key] ? '✓' : button.dataset.series;
      save(); updateCount();
      afterSet(key, current.sets[key]); // Keep the actual button, its focus and scroll position.
    }
    if (button.dataset.video) openVideo(button.dataset.video, button);
    if (button.dataset.timer) {const rest = Number(button.dataset.timer) === 75; startTimer(rest ? state.preferences.rest : Number(button.dataset.timer), button.dataset.label || (rest ? 'Descanso' : undefined));}
    if (button.dataset.tab) selectTab(button.dataset.tab);
    if (button.dataset.area) selectArea(button.dataset.area);
  });
  // Miniatura do YouTube que não carrega (sem internet ou bloqueada) some, em vez de mostrar o ícone de imagem quebrada.
  document.addEventListener('error', event => {
    if (event.target instanceof HTMLImageElement && event.target.closest('.ex-thumb, .wk-video')) event.target.hidden = true;
  }, true);
  load();
  render();
}
