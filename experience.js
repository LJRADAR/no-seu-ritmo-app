'use strict';
// Recursos de experiência; o plano e os identificadores de séries são preservados.
let focusIndex = null;
let focusSession = '';
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const equipment = id => ['curl', 'lateral-raise'].includes(id) ? 'band' : id === 'row' ? 'weight' : 'body';
const equipmentName = {
  body: 'Peso corporal / apoio',
  weight: 'Halter / mochila',
  band: 'Elástico'
};

function renderExperience() {
  if (focusSession !== currentKey()) {
    focusIndex = null;
    focusSession = currentKey();
  }
  const current = C.session(state);
  current.measurements ||= C.measurements({}, state.selection.day);
  $('#effort').value = current.effort || '';
  $('#rest-length').value = String(state.preferences.rest);
  $('#auto-rest').checked = state.preferences.autoRest;
  document.querySelectorAll('#exercises .exercise').forEach(card => {
    const e = currentList().find(e => e.id === card.dataset.exercise);
    const wasOpen = card.querySelector('.performance-fields')?.open;
    card.querySelector('.performance-fields')?.remove();
    const panel = document.createElement('details');
    panel.className = 'performance-fields';
    panel.open = !!wasOpen;
    const summary = document.createElement('summary');
    summary.textContent = 'Anotar repetições e resistência';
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
      repsLabel.textContent = `Série ${i+1} · reps`;
      const reps = document.createElement('input');
      reps.type = 'number';
      reps.min = '0';
      reps.max = '500';
      reps.step = '1';
      reps.inputMode = 'numeric';
      reps.value = data.reps ?? '';
      reps.setAttribute('aria-label', `${e.name}, série ${i+1}, repetições`);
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
      repsLabel.append(reps);
      loadLabel.append(load);
      row.append(repsLabel, loadLabel);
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
        return `S${i+1}: ${m?.reps??'—'} reps · ${m?.resistance||'sem resistência anotada'}`;
      }).join(' / ');
      panel.append(past);
    }
    card.querySelector('.cardbody').append(panel);
    card.querySelector('.rest').textContent = `Descansar ${state.preferences.rest} segundos`;
  });
  renderJourney();
  paintFocus();
  renderDashboard();
  renderLibrary();
}

function renderJourney() {
  const {
    cycle,
    week
  } = state.selection, done = state.logs.filter(l => l.cycle === cycle && l.week === week && l.day < 4).length;
  $('#journey').innerHTML = `<div class="journey-head"><span>SEU COMPROMISSO DA SEMANA</span><strong>${done} de 4 treinos</strong></div><progress max="4" value="${done}" aria-label="Treinos registrados nesta semana do ciclo"></progress><p>4 dias de força · 3 dias de recuperação · ${week===1?'Adaptação':'Consistência'} · Recuperar também é evoluir.</p>`;
}

function paintFocus(move = false) {
  const cards = [...document.querySelectorAll('#exercises .exercise')];
  $('#exercises').classList.toggle('focused', focusIndex !== null);
  cards.forEach((card, i) => {
    card.hidden = focusIndex !== null && i !== focusIndex;
  });
  $('#focus-controls').hidden = focusIndex === null;
  $('#focus-start').hidden = focusIndex !== null;
  if (focusIndex === null) return;
  $('#focus-status').textContent = `Exercício ${focusIndex+1} de ${cards.length} · ${currentList()[focusIndex].name}`;
  $('#focus-prev').disabled = focusIndex === 0;
  $('#focus-next').textContent = focusIndex === cards.length - 1 ? 'Revisar e finalizar' : 'Próximo exercício';
  if (move) {
    const heading = cards[focusIndex].querySelector('h3');
    heading.tabIndex = -1;
    heading.focus();
  }
}
$('#focus-start').onclick = () => {
  const current = C.session(state);
  if (!currentList().length) return;
  focusIndex = Math.max(0, currentList().findIndex(e => Array.from({
    length: e.series
  }, (_, i) => current.sets[`${e.id}:${i}`]).some(done => !done)));
  focusSession = currentKey();
  paintFocus(true);
  notify('Modo guiado iniciado. Faça o aquecimento antes das séries; avance no seu ritmo.');
};
$('#focus-prev').onclick = () => {
  focusIndex = Math.max(0, focusIndex - 1);
  paintFocus(true);
};
$('#focus-next').onclick = () => {
  if (focusIndex < currentList().length - 1) {
    focusIndex++;
    paintFocus(true);
  } else {
    focusIndex = null;
    paintFocus();
    $('#effort').focus();
    notify('Revise suas séries e anotações. Somente séries feitas devem ser marcadas.');
  }
};
$('#focus-exit').onclick = () => {
  focusIndex = null;
  paintFocus();
  $('#focus-start').focus();
};

function afterSet(key, done) {
  const remaining = C.validSetKeys(state.selection.day).length - C.count(C.session(state).sets, state.selection.day);
  $('#set-feedback').textContent = remaining ? `${remaining} séries restantes. Respeite seu descanso.` : 'Séries marcadas. Faça o cardio no seu ritmo e registre como foi.';
  if (done && state.preferences.autoRest && remaining) startTimer(state.preferences.rest, 'Descanso');
}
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

function renderDashboard() {
  renderJourney();
  const total = state.logs.filter(l => l.day < 4).length,
    cycles = state.cycles.filter(c => state.logs.filter(l => l.cycle === c && l.day < 4).length === 8).length;
  const sets = state.logs.reduce((n, l) => n + (l.sets ? C.count(l.sets, l.day) : 0), 0);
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
$('#month-prev').onclick = () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
  renderCalendar();
};
$('#month-next').onclick = () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
  renderCalendar();
};

function renderLibrary() {
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const term = normalize($('#exercise-search').value),
    filter = $('#equipment-filter').value;
  const exercises = [...WORKOUTS.A, ...WORKOUTS.B].filter(e => normalize(`${e.name} ${e.focus}`).includes(term) && (filter === 'all' || equipment(e.id) === filter));
  $('#library-count').textContent = `${exercises.length} exercícios encontrados no seu plano.`;
  $('#exercise-library').innerHTML = exercises.map(e => `<article class="library-item"><div><span class="equipment-tag">${equipmentName[equipment(e.id)]}</span><h3>${escapeHtml(e.name)}</h3><p>${escapeHtml(e.instruction)}</p></div><button data-video="${e.id}">Ver demonstração</button></article>`).join('') || '<p>Nenhum exercício encontrado. Tente outro termo ou equipamento.</p>';
}
$('#exercise-search').oninput = renderLibrary;
$('#equipment-filter').onchange = renderLibrary;
renderExperience();
