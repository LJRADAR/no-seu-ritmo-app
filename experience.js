import {$, escapeHtml} from './dom.js';
import {C, currentKey, currentList, save, state} from './store.js';
import {canSpeak, speak, startTimer} from './timer.js';
import {renderEvolution} from './evolution.js';
import {notify} from './notices.js';

// Recursos de experiência; o plano e os identificadores de séries são preservados.
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
// v4.28 · O equipamento vem do próprio exercício (campo "equipment" em exercises.js).
export const equipment = id => C.ALL_EXERCISES().find(e => e.id === id)?.equipment || 'body';
const equipmentName = {
  body: 'Peso corporal / apoio',
  weight: 'Halter / mochila',
  band: 'Elástico'
};

export function renderExperience() {
  const current = C.session(state);
  current.measurements ||= C.measurements({}, state.selection.day, C.validSetKeys(state.selection.day, state.selection.week));
  $('#effort').value = current.effort || '';
  // v4.20 · Como estou hoje.
  const checkin = current.checkin || {};
  $('#checkin-pain').value = checkin.pain ?? '';
  $('#checkin-pain-after').value = checkin.painAfter ?? '';
  $('#checkin-sleep').value = checkin.sleep || '';
  $('#checkin-energy').value = checkin.energy || '';
  $('#ask-checkin').checked = state.preferences.askCheckin;
  $('#rest-length').value = String(state.preferences.rest);
  $('#auto-rest').checked = state.preferences.autoRest;
  $('#voice').checked = state.preferences.voice;
  document.querySelectorAll('#exercises .exercise').forEach(card => {
    const e = currentList().find(e => e.id === card.dataset.exercise);
    const wasOpen = card.querySelector('.performance-fields')?.open;
    card.querySelector('.performance-fields')?.remove();
    card.querySelector('.tip-field')?.remove();
    const panel = document.createElement('details');
    panel.className = 'performance-fields';
    panel.open = !!wasOpen;
    const summary = document.createElement('summary');
    const unit = e.seconds ? 's' : 'reps';
    summary.textContent = e.seconds ? 'Anotar segundos' : 'Anotar repetições e resistência';
    panel.append(summary);
    const hint = document.createElement('p');
    hint.className = 'small';
    hint.textContent = 'Opcional. Anote por lado quando indicado. Resistência: peso usado, cor do elástico ou “peso corporal”.';
    panel.append(hint);
    for (let i = 0; i < e.series; i++) {
      const key = `${e.id}:${i}`,
        data = current.measurements[key];
      const row = document.createElement('div');
      row.className = 'measurement-row';
      const repsLabel = document.createElement('label');
      repsLabel.textContent = `Série ${i+1} · ${e.seconds ? 'segundos' : 'reps'}`;
      const reps = document.createElement('input');
      reps.type = 'number';
      reps.min = '0';
      reps.max = '500';
      reps.step = '1';
      reps.inputMode = 'numeric';
      reps.value = data.reps ?? '';
      reps.setAttribute('aria-label', `${e.name}, série ${i+1}, ${e.seconds ? 'segundos' : 'repetições'}`);
      reps.oninput = () => {
        if (!reps.validity.valid) return;
        data.reps = reps.value === '' ? null : Number(reps.value);
        save();
      };
      const loadLabel = document.createElement('label');
      loadLabel.textContent = 'Resistência usada';
      const load = document.createElement('input');
      load.type = 'text';
      load.maxLength = 80;
      load.placeholder = equipment(e.id) === 'band' ? 'Ex.: tubo verde ou faixa preta' : 'Ex.: 5 kg ou peso corporal';
      load.value = data.resistance;
      load.setAttribute('aria-label', `${e.name}, série ${i+1}, resistência`);
      load.oninput = () => {
        data.resistance = load.value;
        save();
      };
      // v4.18 · Marcação da série, a mesma do modo treino.
      const tagLabel = document.createElement('label');
      tagLabel.textContent = 'Marcação';
      const tag = document.createElement('select');
      tag.setAttribute('aria-label', `${e.name}, série ${i+1}, marcação`);
      for (const [value, text] of [['', 'Nenhuma'], ...Object.entries(C.SET_TAGS)]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        tag.append(option);
      }
      tag.value = C.setTag(data.tag);
      tag.onchange = () => {
        if (tag.value) data.tag = tag.value; else delete data.tag;
        save();
        if (tag.value === 'dor') notify('Pare se a dor for forte ou não passar. Anote e converse com seu profissional antes do próximo treino. Dor no peito, falta de ar intensa ou desmaio exigem atendimento.');
      };
      repsLabel.append(reps);
      loadLabel.append(load);
      tagLabel.append(tag);
      row.append(repsLabel, loadLabel, tagLabel);
      panel.append(row);
    }
    const previous = state.logs.slice().reverse().find(l => l.key !== currentKey() && l.measurements && Object.entries(l.measurements).some(([key, m]) => key.startsWith(e.id + ':') && (m.reps !== null || m.resistance)));
    if (previous) {
      const past = document.createElement('p');
      past.className = 'last-performance';
      past.textContent = 'Último registro: ' + Array.from({
        length: e.series
      }, (_, i) => {
        const m = previous.measurements[`${e.id}:${i}`];
        return `S${i+1}: ${m?.reps??'—'} ${unit} · ${m?.resistance||'sem resistência anotada'}`;
      }).join(' / ');
      panel.append(past);
    }
    card.querySelector('.ex-more-body').append(tipField(e), panel);
    card.querySelector('.rest').textContent = `Descansar ${state.preferences.rest} segundos`;
  });
  renderJourney();
  renderDashboard();
  renderLibrary();
}

// v4.17 · Dica fixa por exercício. Texto do usuário (ajuste do banco, cor do elástico…), não orientação do app.
function tipField(exercise) {
  const label = document.createElement('label');
  label.className = 'tip-field';
  label.textContent = 'Minha dica para este exercício';
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = C.TIP_MAX;
  input.placeholder = 'Ex.: banco na altura 4, elástico verde';
  input.value = state.exerciseTips[exercise.id] || '';
  input.setAttribute('aria-describedby', `tip-help-${exercise.id}`);
  input.oninput = () => { C.setTip(state, exercise.id, input.value); save(); };
  const help = document.createElement('span');
  help.className = 'small';
  help.id = `tip-help-${exercise.id}`;
  help.textContent = 'Fica fixa e aparece no modo treino. Só neste aparelho e nos seus backups.';
  label.append(input, help);
  return label;
}

function renderJourney() {
  const {
    cycle,
    week
  } = state.selection, done = state.logs.filter(l => l.cycle === cycle && l.week === week && !C.isRecoveryLog(l)).length;
  // Desde a v4.9 a semana aparece nos botões dos dias; o bloco só existe se o HTML o tiver.
  if (!$('#journey')) return;
  $('#journey').innerHTML = `<div class="journey-head"><span>SEU COMPROMISSO DA SEMANA</span><strong>${done} de 5 treinos</strong></div><progress max="5" value="${done}" aria-label="Treinos registrados nesta semana do ciclo"></progress><p>5 dias de força · 2 dias de descanso · ${week===1?'Adaptação':'Consistência'} · Recuperar também é evoluir.</p>`;
}

// O antigo modo guiado (v4) foi substituído pelo modo treino em tela cheia (workout.js, v4.10).

export function afterSet(key, done) {
  const {day, week} = state.selection;
  const remaining = C.validSetKeys(day, week).length - C.count(C.session(state).sets, day, week);
  $('#set-feedback').textContent = remaining ? `${remaining} séries restantes. Respeite seu descanso.` : 'Séries marcadas. Faça o cardio no seu ritmo e registre como foi.';
  if (done && state.preferences.autoRest && remaining) startTimer(state.preferences.rest, 'Descanso');
}

export function renderDashboard() {
  renderJourney();
  renderEvolution();
  // v4.26: ciclo completo = todos os treinos de força das duas semanas. Ciclos antigos (força de segunda a
  // quinta, sem treino na sexta) continuam completos com 8.
  const strength = state.logs.filter(l => !C.isRecoveryLog(l)), total = strength.length,
    cycles = state.cycles.filter(c => {
      const own = strength.filter(l => l.cycle === c);
      return own.length >= (own.some(l => l.day === 4) ? 10 : 8);
    }).length;
  const sets = state.logs.reduce((n, l) => n + C.logSetCount(l), 0);
  const goals = [
    [1, 'Primeiro passo'],
    [4, 'Quatro treinos'],
    [8, 'Oito treinos'],
    [24, '24 treinos']
  ];
  $('#dashboard').innerHTML = `<div class="metric-grid"><div><strong>${total}</strong><span>treinos de força</span></div><div><strong>${sets}</strong><span>séries com registro</span></div><div><strong>${cycles}</strong><span>ciclos completos</span></div></div><div class="milestones">${goals.map(([n,name])=>`<span class="milestone ${total>=n?'earned':''}">${total>=n?'✓ ':''}${name} · ${Math.min(total,n)}/${n}</span>`).join('')}</div><p class="small">Conquistas por constância, sem cobrança por dias seguidos. Registros antigos sem séries não entram na soma de séries.</p>`;
  renderCalendar();
}

function renderCalendar() {
  $('#month-title').textContent = calendarMonth.toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric'
  });
  const y = calendarMonth.getFullYear(),
    m = calendarMonth.getMonth(),
    today = new Date();
  const cells = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<span class="weekday">${x}</span>`);
  for (let i = 0; i < (new Date(y, m, 1).getDay() + 6) % 7; i++) cells.push('<span></span>');
  for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
    const count = state.logs.filter(l => {
      if (!l.date) return false;
      const date = new Date(l.date);
      return date.getFullYear() === y && date.getMonth() === m && date.getDate() === d;
    }).length;
    const now = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
    const fullDate = new Date(y, m, d).toLocaleDateString('pt-BR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    cells.push(`<span class="calendar-day ${count?'trained':''} ${now?'today':''}"><span aria-hidden="true">${d}</span><span class="sr-only">${fullDate}, ${count} ${count===1?'registro':'registros'}${now?', hoje':''}</span>${count?'<i aria-hidden="true"></i>':''}</span>`);
  }
  $('#calendar').innerHTML = cells.join('');
}

function renderLibrary() {
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = normalize($('#exercise-search').value),
    filter = $('#equipment-filter').value;
  const exercises = C.ALL_EXERCISES().filter(e => normalize(`${e.name} ${e.focus}`).includes(term) && (filter === 'all' || equipment(e.id) === filter));
  $('#library-count').textContent = `${exercises.length} exercícios encontrados no seu plano.`;
  $('#exercise-library').innerHTML = exercises.map(e => `<article class="library-item"><div><span class="equipment-tag">${equipmentName[equipment(e.id)]}</span><h3>${escapeHtml(e.name)}</h3><p>${escapeHtml(e.instruction)}</p></div><button data-video="${e.id}">Ver demonstração</button></article>`).join('') || '<p>Nenhum exercício encontrado. Tente outro termo ou equipamento.</p>';
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  for (const id of ['#checkin-pain', '#checkin-pain-after']) {
    const select = $(id);
    select.append(new Option('Não anotada', ''));
    for (let n = 0; n <= 10; n++) select.append(new Option(n === 0 ? '0 · sem dor' : n === 10 ? '10 · a pior possível' : String(n), String(n)));
  }
  const checkinFields = {'#checkin-pain': 'pain', '#checkin-pain-after': 'painAfter', '#checkin-sleep': 'sleep', '#checkin-energy': 'energy'};
  for (const [id, field] of Object.entries(checkinFields)) {
    $(id).onchange = e => {
      const current = C.session(state);
      const value = field.startsWith('pain') ? (e.target.value === '' ? null : Number(e.target.value)) : e.target.value;
      const next = C.checkin({...current.checkin, [field]: value});
      if (next) current.checkin = next; else delete current.checkin;
      save();
      if (field.startsWith('pain')) $('#checkin-help').textContent = value > 0 ? 'Anotado. Se a dor for forte ou não passar, não treine hoje e converse com seu profissional.' : '';
    };
  }
  $('#ask-checkin').onchange = e => {
    state.preferences.askCheckin = e.target.checked;
    save();
  };
  $('#effort').onchange = e => {
    C.session(state).effort = C.effort(e.target.value);
    save();
  };
  $('#rest-length').onchange = e => {
    state.preferences.rest = Number(e.target.value);
    save();
    renderExperience();
  };
  $('#auto-rest').onchange = e => {
    state.preferences.autoRest = e.target.checked;
    save();
  };
  // v4.16 · Voz no fim do descanso. Ao ligar, fala uma frase de teste (o toque libera a voz no iPhone).
  if (!canSpeak()) {
    $('#voice').disabled = true;
    $('#voice-status').textContent = 'Este navegador não oferece voz. O som e o aviso na tela continuam.';
  }
  $('#voice').onchange = e => {
    state.preferences.voice = e.target.checked;
    save();
    if (e.target.checked) speak('Aviso por voz ligado.');
  };
  $('#month-prev').onclick = () => {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
    renderCalendar();
  };
  $('#month-next').onclick = () => {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
    renderCalendar();
  };
  $('#exercise-search').oninput = renderLibrary;
  $('#equipment-filter').onchange = renderLibrary;
  renderExperience();
}
