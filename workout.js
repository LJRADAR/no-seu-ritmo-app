import {$, DAYS} from './dom.js';
import {C, currentKey, currentList, currentLog, save, state} from './store.js';
import {notify} from './notices.js';
import {beep, speak, timer, unlockAudio} from './timer.js';
import {openVideo} from './video.js';
import {render} from './app.js';
import {equipment} from './experience.js';

// Modo treino em tela cheia (v4.10, protótipo v5): um exercício por vez, contadores grandes,
// descanso em anel e tela de conclusão. Usa as mesmas séries, anotações e registro de sempre:
// nada aqui muda o plano nem aumenta carga sozinho.
const RESISTANCE_SUGGESTIONS = {
  band: ['tubo verde', 'tubo vermelho', 'tubo preto', 'tubo azul', 'faixa preta'],
  weight: ['halter 10 kg', 'mochila leve'],
  body: ['peso corporal']
};
const wk = {hold: null, holdInterval: null, open: false, index: 0, set: 0, screen: 'set', startedAt: 0, restTimer: null, restInterval: null, reps: 0, resistance: '', tag: '', spokenKey: '', side: 1};

function wkEl(tag, text, className, attrs = {}) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  return node;
}
function wkButton(text, className, onClick, attrs = {}) {
  const button = wkEl('button', text, className, {type: 'button', ...attrs});
  button.onclick = onClick;
  return button;
}
function wkSession() {
  const session = C.session(state);
  session.measurements ||= C.measurements({}, state.selection.day, C.validSetKeys(state.selection.day, state.selection.week));
  return session;
}
function wkPositions() {
  return currentList().flatMap((exercise, index) => Array.from({length: exercise.series}, (_, set) => ({index, set, key: `${exercise.id}:${set}`})));
}
function wkFirstPending() {
  const sets = wkSession().sets;
  return wkPositions().find(position => sets[position.key] !== true) || null;
}
// Próxima série ainda não feita depois da atual (dá a volta para pegar séries puladas).
function wkNextPending(fromIndex, fromSet) {
  const positions = wkPositions(), sets = wkSession().sets;
  const start = positions.findIndex(p => p.index === fromIndex && p.set === fromSet);
  for (let step = 1; step <= positions.length; step++) {
    const position = positions[(start + step) % positions.length];
    if (sets[position.key] !== true) return position;
  }
  return null;
}
function wkSequential(offset) {
  const positions = wkPositions();
  const current = positions.findIndex(p => p.index === wk.index && p.set === wk.set);
  return positions[current + offset] || null;
}
function wkFormat(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
function wkAnnounce(message) { $('#wk-live').textContent = message; }

function wkHeader() {
  const list = currentList(), sets = wkSession().sets;
  $('#wk-step').textContent = wk.screen === 'done' ? 'Fim das séries' : wk.screen === 'checkin' ? 'Antes de começar' : `Exercício ${wk.index + 1} de ${list.length}`;
  $('#wk-segs').replaceChildren(...list.map((exercise, index) => {
    const done = Array.from({length: exercise.series}, (_, s) => sets[`${exercise.id}:${s}`] === true).every(Boolean);
    return wkEl('i', null, [done && 'done', index === wk.index && wk.screen !== 'done' && 'current'].filter(Boolean).join(' '));
  }));
}

function wkLoadSetValues() {
  const exercise = currentList()[wk.index], key = `${exercise.id}:${wk.set}`;
  const saved = wkSession().measurements[key] || {};
  const last = C.lastMeasurement(state, exercise.id, wk.set, currentKey());
  // Na 2ª série, parte do que acabou de fazer na 1ª.
  const previous = wk.set > 0 ? wkSession().measurements[`${exercise.id}:${wk.set - 1}`] || {} : {};
  wk.reps = Number.isInteger(saved.reps) ? saved.reps : Number.isInteger(previous.reps) ? previous.reps : last?.reps ?? C.repTarget(exercise);
  wk.resistance = saved.resistance || previous.resistance || last?.resistance || (equipment(exercise.id) === 'body' ? 'peso corporal' : '');
  wk.tag = C.setTag(saved.tag); // a marcação é de cada série: não vem da série anterior
  return last;
}

// v4.17 · Dica fixa do exercício: aparece aberta quando existe; pode ser escrita ou trocada aqui mesmo.
function wkTip(exercise) {
  const tip = state.exerciseTips[exercise.id] || '';
  const box = wkEl('details', null, 'wk-tip');
  box.open = !!tip;
  const summary = wkEl('summary', tip ? 'Minha dica' : '+ Adicionar minha dica');
  const input = wkEl('input', null, null, {type: 'text', maxlength: String(C.TIP_MAX), id: 'wk-tip', placeholder: 'Ex.: banco na altura 4', 'aria-label': `Minha dica para ${exercise.name}`});
  input.value = tip;
  input.oninput = () => { C.setTip(state, exercise.id, input.value); save(); };
  box.append(summary, input);
  return box;
}

// v4.18 · Marcar a série (opcional). Tocar de novo desmarca. "Senti dor" mostra o cuidado de sempre.
const PAIN_TEXT = 'Pare se a dor for forte ou não passar. Anote e converse com seu profissional antes do próximo treino. Dor no peito, falta de ar intensa ou desmaio exigem atendimento.';
function wkTags() {
  const box = wkEl('div', null, 'wk-tags');
  const group = wkEl('div', null, 'wk-tag-group', {role: 'group', 'aria-labelledby': 'wk-tags-label'});
  const pain = wkEl('p', '', 'wk-pain', {id: 'wk-pain', role: 'status'});
  const paint = () => {
    group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tag === wk.tag)));
    pain.textContent = wk.tag === 'dor' ? PAIN_TEXT : '';
    pain.hidden = wk.tag !== 'dor';
  };
  for (const [tag, label] of Object.entries(C.SET_TAGS)) {
    const button = wkButton(label, 'wk-suggestion wk-tag', () => { wk.tag = wk.tag === tag ? '' : tag; paint(); }, {'data-tag': tag});
    group.append(button);
  }
  box.append(wkEl('span', 'Como foi esta série? (opcional)', 'wk-tags-label', {id: 'wk-tags-label'}), group, pain);
  paint();
  return box;
}

// v4.19 · Exercícios de um lado por vez: marca a troca de lado. Não cria tempo nem repetição nova; não grava nada.
function wkSide(exercise) {
  const word = C.sideWord(exercise.reps);
  if (!word) return null;
  const box = wkEl('div', null, 'wk-side');
  const label = wkEl('strong', '', null, {id: 'wk-side-label'});
  const button = wkButton('', 'wk-secondary', () => {
    wk.side = wk.side === 1 ? 2 : 1;
    paint();
    if (wk.side === 2) {
      const message = word === 'braço' ? 'Agora o outro braço.' : word === 'perna' ? 'Agora a outra perna.' : 'Agora o outro lado.';
      wkAnnounce(message);
      speak(message);
    }
  }, {id: 'wk-side-btn'});
  const paint = () => {
    label.textContent = `${word === 'braço' ? 'Braço' : word === 'perna' ? 'Perna' : 'Lado'} ${wk.side} de 2`;
    // "perna" é feminino: "a 1ª perna"; braço e lado: "o 1º".
    const first = word === 'perna' ? `1ª ${word}` : `1º ${word}`;
    button.textContent = wk.side === 1 ? `Terminei ${word === 'perna' ? 'a' : 'o'} ${first}` : `Voltar ${word === 'perna' ? 'à' : 'ao'} ${first}`;
  };
  paint();
  box.append(label, button);
  return box;
}
// v4.19 · Com a voz ligada, cada série nova é anunciada: nome, série e meta, como estão no plano.
function wkSpeakSet(exercise) {
  const key = `${wk.index}:${wk.set}`;
  if (wk.spokenKey === key) return;
  wk.spokenKey = key;
  wk.side = 1;
  speak(`${exercise.name}. Série ${wk.set + 1} de ${exercise.series}. Meta: ${C.spokenTarget(exercise.reps)}.`);
}

function wkRenderSet() {
  const exercise = currentList()[wk.index];
  wkSpeakSet(exercise);
  const last = wkLoadSetValues();
  const body = $('#wk-body');
  body.replaceChildren();

  const video = wkButton(null, 'wk-video', () => openVideo(exercise.id, video), {'aria-label': `Ver demonstração: ${exercise.name}`});
  const image = wkEl('img', null, null, {src: `https://i.ytimg.com/vi/${exercise.video}/mqdefault.jpg`, alt: '', loading: 'lazy'});
  video.append(image, wkEl('span', '▶', 'wk-play', {'aria-hidden': 'true'}), wkEl('small', 'Ver demonstração'));
  body.append(video);

  body.append(wkEl('h2', exercise.name, 'wk-title', {id: 'wk-title'}));
  body.append(wkEl('p', `Meta ${exercise.reps} · ${exercise.focus}`, 'wk-meta'));
  const how = wkEl('details', null, 'wk-how');
  how.append(wkEl('summary', 'ⓘ Como fazer'), wkEl('p', exercise.instruction));
  body.append(how);
  if (last) {
    const parts = [last.reps !== null && `${last.reps} ${exercise.seconds ? 's' : 'reps'}`, last.resistance].filter(Boolean).join(' · ');
    body.append(wkEl('p', `↺ Última vez: ${parts}`, 'wk-chip'));
  }
  body.append(wkTip(exercise));

  const label = wkEl('div', null, 'wk-setlabel');
  label.append(wkEl('strong', `Série ${wk.set + 1} de ${exercise.series}`), wkEl('span', /por (braço|lado)/.exec(exercise.reps)?.[0] || ''));
  body.append(label);

  // v4.28 · Exercício por tempo (prancha): o contador anota segundos, de 5 em 5, e há um cronômetro da sustentação.
  const timed = Boolean(exercise.seconds), stepSize = timed ? 5 : 1;
  const stepper = wkEl('div', null, 'wk-stepper', {role: 'group', 'aria-label': timed ? 'Segundos' : 'Repetições'});
  const value = wkEl('output', String(wk.reps), 'wk-value', {'aria-live': 'polite', id: 'wk-reps'});
  const hold = timed ? wkHoldButton(exercise) : null;
  const change = delta => { wk.reps = Math.max(0, Math.min(500, wk.reps + delta)); value.textContent = String(wk.reps); hold?.repaint(); };
  const middle = wkEl('div');
  middle.append(value, wkEl('span', timed ? 'segundos' : 'repetições'));
  stepper.append(wkButton('−', 'wk-step-btn', () => change(-stepSize), {'aria-label': timed ? '5 segundos a menos' : 'Uma repetição a menos'}), middle,
    wkButton('+', 'wk-step-btn', () => change(stepSize), {'aria-label': timed ? '5 segundos a mais' : 'Uma repetição a mais'}));
  body.append(stepper);
  if (hold) body.append(hold);
  const side = wkSide(exercise);
  if (side) body.append(side);

  const resistance = wkEl('label', null, 'wk-resistance');
  const input = wkEl('input', null, null, {type: 'text', maxlength: '80', id: 'wk-resistance', placeholder: 'Ex.: tubo verde, halter 10 kg'});
  input.value = wk.resistance;
  input.oninput = () => { wk.resistance = input.value; };
  resistance.append(wkEl('span', 'Resistência usada'), input);
  body.append(resistance);
  const chips = wkEl('div', null, 'wk-chips', {role: 'group', 'aria-label': 'Sugestões de resistência'});
  for (const suggestion of RESISTANCE_SUGGESTIONS[equipment(exercise.id)]) {
    chips.append(wkButton(suggestion, 'wk-suggestion', () => { input.value = suggestion; wk.resistance = suggestion; }));
  }
  body.append(chips);
  body.append(wkTags());

  body.append(wkButton('✓ Série feita', 'wk-primary', wkSetDone, {id: 'wk-done'}));
  const links = wkEl('div', null, 'wk-links');
  const previous = wkSequential(-1);
  links.append(previous ? wkButton('‹ Série anterior', 'wk-plain', () => wkGo(previous)) : wkEl('span'));
  const next = wkSequential(1);
  links.append(wkButton(next ? 'Pular série ›' : 'Ir para o fim ›', 'wk-plain', () => (next ? wkGo(next) : wkShowDone())));
  body.append(links);
}

// v4.28 · Cronômetro da sustentação: conta os segundos do contador e avisa no fim. Não marca a série sozinho.
function wkStopHold() {
  clearInterval(wk.holdInterval);
  wk.holdInterval = null;
  wk.hold = null;
}
function wkHoldButton(exercise) {
  const button = wkButton('', 'wk-secondary wk-hold', () => {
    if (wk.hold) { wkStopHold(); paint(); wkAnnounce('Cronômetro parado.'); return; }
    unlockAudio();
    wk.hold = new C.Timer();
    wk.hold.start(Math.max(1, wk.reps), exercise.name);
    wkAnnounce(`Valendo: ${wk.reps} segundos.`);
    wk.holdInterval = setInterval(() => {
      if (!wk.hold) return;
      const finished = wk.hold.tick();
      paint();
      if (finished) {
        wkStopHold();
        paint();
        beep();
        try { navigator.vibrate?.(200); } catch { /* sem vibração */ }
        const message = C.sideWord(exercise.reps) ? 'Tempo! Troque de lado ou marque a série.' : 'Tempo! Pode soltar e marcar a série.';
        wkAnnounce(message);
        speak(message);
      }
    }, 250);
    paint();
  }, {id: 'wk-hold'});
  const paint = () => {
    button.textContent = wk.hold ? `■ Parar · ${wkFormat(wk.hold.remaining)}` : `▶ Cronometrar ${wk.reps} segundos`;
    button.setAttribute('aria-pressed', String(Boolean(wk.hold)));
  };
  paint();
  button.repaint = () => { if (!wk.hold) paint(); }; // o texto acompanha o contador
  return button;
}

function wkGo(position) {
  wkStopRest();
  wk.index = position.index;
  wk.set = position.set;
  wk.screen = 'set';
  wkRender();
  $('#wk-title').focus();
}

function wkSetDone() {
  unlockAudio();
  const exercise = currentList()[wk.index], key = `${exercise.id}:${wk.set}`, session = wkSession();
  session.sets[key] = true;
  session.measurements[key] = {reps: wk.reps, resistance: wk.resistance.trim().slice(0, 80)};
  if (wk.tag) session.measurements[key].tag = wk.tag;
  save();
  const next = wkNextPending(wk.index, wk.set);
  if (!next) { wkShowDone(); return; }
  wkStartRest(next);
}

function wkStartRest(next) {
  wk.screen = 'rest';
  wk.next = next;
  wk.restTimer = new C.Timer();
  wk.restTimer.start(state.preferences.rest, 'Descanso');
  wkRender();
  wkAnnounce(`Série registrada. Descanso de ${state.preferences.rest} segundos.`);
  $('#wk-skip-rest').focus();
  wk.restInterval = setInterval(wkTickRest, 250);
}
function wkStopRest() {
  wkStopHold();
  clearInterval(wk.restInterval);
  wk.restInterval = null;
  wk.restTimer = null;
}
function wkTickRest() {
  if (!wk.restTimer) return;
  const finished = wk.restTimer.tick();
  wkPaintRest();
  if (finished) {
    beep();
    try { navigator.vibrate?.(200); } catch { /* sem vibração */ }
    wkAnnounce('Descanso concluído. Próxima série.');
    wkGo(wk.next); // a nova série é falada por wkRenderSet()
  }
}
function wkPaintRest() {
  const timer = wk.restTimer;
  if (!timer || !$('#wk-ring')) return;
  const length = 2 * Math.PI * 110;
  $('#wk-ring').style.strokeDasharray = `${length}`;
  $('#wk-ring').style.strokeDashoffset = `${length * (1 - timer.remaining / timer.duration)}`;
  $('#wk-clock').textContent = wkFormat(timer.remaining);
}
function wkRenderRest() {
  const body = $('#wk-body'), next = wk.next, nextExercise = currentList()[next.index];
  body.replaceChildren();
  const wrap = wkEl('div', null, 'wk-rest');
  wrap.append(wkEl('p', 'Descanso', 'eyebrow'));
  const ring = wkEl('div', null, 'wk-ring', {role: 'timer', 'aria-label': 'Tempo de descanso restante'});
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 250 250');
  svg.setAttribute('aria-hidden', 'true');
  for (const [cls, id] of [['wk-ring-bg', ''], ['wk-ring-fg', 'wk-ring']]) {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', '125'); circle.setAttribute('cy', '125'); circle.setAttribute('r', '110');
    circle.setAttribute('class', cls);
    if (id) circle.id = id;
    svg.append(circle);
  }
  const center = wkEl('div');
  center.append(wkEl('strong', wkFormat(wk.restTimer.remaining), null, {id: 'wk-clock'}), wkEl('span', `de ${wkFormat(wk.restTimer.duration)}`));
  ring.append(svg, center);
  wrap.append(ring);
  const buttons = wkEl('div', null, 'wk-rest-buttons');
  buttons.append(wkButton('+15 s', 'wk-secondary', () => { wk.restTimer.end += 15000; wk.restTimer.duration += 15; wk.restTimer.tick(); wkPaintRest(); }),
    wkButton('Pular descanso', 'wk-secondary', () => wkGo(next), {id: 'wk-skip-rest'}));
  wrap.append(buttons);
  const card = wkEl('div', null, 'wk-next');
  card.append(wkEl('span', 'A seguir', 'eyebrow'), wkEl('strong', `Série ${next.set + 1} · ${nextExercise.name}`), wkEl('span', `Meta ${nextExercise.reps}`, 'muted'));
  wrap.append(card);
  body.append(wrap);
  wkPaintRest();
}

function wkShowDone() {
  wkStopRest();
  wk.screen = 'done';
  wkRender();
  $('#wk-title').focus();
}

function wkComparisons() {
  const lines = [];
  const session = wkSession();
  for (const exercise of currentList()) {
    const now = session.measurements[`${exercise.id}:0`];
    const before = C.lastMeasurement(state, exercise.id, 0, currentKey());
    if (!now || !Number.isInteger(now.reps) || !before || before.reps === null) continue;
    const same = (now.resistance || '') === (before.resistance || '');
    const reps = now.reps === before.reps ? `igual (${now.reps} reps)` : `${before.reps} → ${now.reps} reps`;
    lines.push(`${exercise.name}: ${reps}${same ? '' : ` · ${before.resistance || 'sem resistência'} → ${now.resistance || 'sem resistência'}`}`);
  }
  return lines.slice(0, 4);
}

function wkRenderDone() {
  const session = wkSession(), {day, week} = state.selection;
  const total = C.validSetKeys(day, week).length, count = C.count(session.sets, day, week);
  // Prancha anota segundos, não repetições: fica fora da soma.
  const timedIds = new Set(currentList().filter(e => e.seconds).map(e => e.id));
  const reps = C.validSetKeys(day, week).reduce((sum, key) => sum + (!timedIds.has(key.split(':')[0]) && session.sets[key] === true && Number.isInteger(session.measurements[key]?.reps) ? session.measurements[key].reps : 0), 0);
  const minutes = Math.round(((session.duration || 0) + (wk.startedAt ? (Date.now() - wk.startedAt) / 1000 : 0)) / 60);
  const registered = !!currentLog();
  const complete = count === total;
  const body = $('#wk-body');
  body.replaceChildren();
  body.append(wkEl('p', `Treino ${C.letter(day, week)} · ${DAYS[day].toLowerCase()}`, 'eyebrow'));
  body.append(wkEl('h2', registered ? 'Treino registrado ✓' : complete ? 'Treino concluído!' : 'Quase lá', 'wk-title wk-big', {id: 'wk-title', tabindex: '-1'}));
  body.append(wkEl('p', complete ? 'Constância é o que muda o jogo.' : total - count === 1 ? 'Falta 1 série para registrar o treino.' : `Faltam ${total - count} séries para registrar o treino.`, 'wk-meta'));
  const stats = wkEl('div', null, 'wk-stats');
  for (const [value, label] of [[`${count}/${total}`, 'séries'], [String(minutes), minutes === 1 ? 'minuto' : 'minutos'], [String(reps), 'repetições anotadas']]) {
    const box = wkEl('div');
    box.append(wkEl('strong', value), wkEl('span', label));
    stats.append(box);
  }
  body.append(stats);
  const comparisons = wkComparisons();
  if (comparisons.length) {
    const card = wkEl('div', null, 'wk-compare');
    card.append(wkEl('span', 'Comparado à última vez (1ª série)', 'eyebrow'));
    for (const line of comparisons) card.append(wkEl('p', line));
    card.append(wkEl('p', 'Só um registro. Mudanças de carga: converse com seu profissional.', 'small'));
    body.append(card);
  }
  if (!complete) {
    const pending = wkFirstPending();
    body.append(wkButton('Voltar às séries que faltam', 'wk-primary', () => wkGo(pending)));
    body.append(wkButton('Sair e continuar depois', 'wk-secondary wk-wide', wkClose));
    return;
  }
  if (registered) {
    body.append(wkEl('p', 'Este dia já está no histórico. Alterações agora não mudam o registro.', 'small'));
    body.append(wkButton('Fechar', 'wk-primary', wkClose));
    return;
  }
  body.append(wkPainSelect('wk-pain-after', 'Dor agora, depois do treino (0 a 10, opcional)', session.checkin?.painAfter, pain => wkSetCheckin('painAfter', pain)));
  body.append(wkEl('p', 'Como ficou o esforço?', 'wk-label', {id: 'wk-effort-label'}));
  const effort = wkEl('div', null, 'wk-effort', {role: 'group', 'aria-labelledby': 'wk-effort-label'});
  for (const [value, label] of [['leve', 'Leve'], ['moderado', 'Moderado'], ['difícil', 'Difícil']]) {
    const button = wkButton(label, 'wk-choice', () => {
      session.effort = session.effort === value ? '' : value;
      save();
      effort.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button && session.effort === value)));
    }, {'aria-pressed': String(session.effort === value)});
    effort.append(button);
  }
  body.append(effort);
  const noteLabel = wkEl('label', null, 'wk-note');
  const note = wkEl('textarea', null, null, {rows: '3', placeholder: 'Anotação (opcional): como se sentiu, alguma dor…'});
  note.value = session.note || '';
  note.oninput = () => { session.note = note.value; save(); };
  noteLabel.append(wkEl('span', 'Anotação'), note);
  body.append(noteLabel);
  body.append(wkButton('Registrar treino', 'wk-primary', wkRegister, {id: 'wk-register'}));
}

function wkRegister() {
  wkSaveDuration();
  if (!C.complete(state)) return;
  const persisted = save();
  const name = C.displayName(state);
  wkClose();
  notify(persisted ? (name ? `Dia registrado, ${name}.` : 'Dia registrado!') : 'Treino registrado apenas nesta aba. Exporte um backup antes de fechar.');
}

// Soma o tempo desta abertura do modo treino à duração da sessão.
function wkSaveDuration() {
  if (!wk.startedAt) return;
  const session = wkSession();
  const elapsed = Math.max(0, Math.round((Date.now() - wk.startedAt) / 1000));
  session.duration = Math.min(6 * 3600, (session.duration || 0) + elapsed);
  wk.startedAt = 0;
  save();
}

function wkRender() {
  wkHeader();
  if (wk.screen === 'rest') wkRenderRest();
  else if (wk.screen === 'done') wkRenderDone();
  else if (wk.screen === 'checkin') wkRenderCheckin();
  else wkRenderSet();
}

// v4.20 · "Como estou hoje": pergunta opcional antes da primeira série. Fica no resumo para a consulta; não muda o treino.
const CHECKIN_PAIN_TEXT = 'Anotado. Se a dor for forte ou não passar, não treine hoje e converse com seu profissional.';
const checkinSkipped = new Set();
function wkAskCheckin() {
  const session = wkSession();
  return state.preferences.askCheckin && !session.checkin && C.count(session.sets, state.selection.day, state.selection.week) === 0 && !checkinSkipped.has(currentKey());
}
function wkPainSelect(id, label, value, onChange) {
  const wrap = wkEl('label', null, 'wk-resistance');
  const select = wkEl('select', null, null, {id});
  select.append(wkEl('option', 'Não anotada', null, {value: ''}));
  for (let n = 0; n <= 10; n++) select.append(wkEl('option', n === 0 ? '0 · sem dor' : n === 10 ? '10 · a pior possível' : String(n), null, {value: String(n)}));
  select.value = value === null || value === undefined ? '' : String(value);
  select.onchange = () => onChange(select.value === '' ? null : Number(select.value));
  wrap.append(wkEl('span', label), select);
  return wrap;
}
function wkChoices(id, label, options, value, onChange) {
  const box = wkEl('div');
  box.append(wkEl('p', label, 'wk-label', {id: `${id}-label`}));
  const group = wkEl('div', null, 'wk-effort', {role: 'group', 'aria-labelledby': `${id}-label`});
  let current = value;
  for (const [option, text] of options) {
    group.append(wkButton(text, 'wk-choice', () => {
      current = current === option ? '' : option;
      onChange(current);
      group.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === current)));
    }, {'aria-pressed': String(value === option), 'data-value': option}));
  }
  box.append(group);
  return box;
}
function wkSetCheckin(field, value) {
  const session = wkSession();
  const next = C.checkin({...session.checkin, [field]: value});
  if (next) session.checkin = next; else delete session.checkin;
  save();
}
function wkRenderCheckin() {
  const body = $('#wk-body'), session = wkSession(), c = session.checkin || {};
  body.replaceChildren();
  body.append(wkEl('h2', 'Como você está hoje?', 'wk-title', {id: 'wk-title', tabindex: '-1'}));
  body.append(wkEl('p', 'Opcional. Fica no resumo para a consulta e não muda o treino.', 'wk-meta'));
  const help = wkEl('p', '', 'wk-pain', {id: 'wk-checkin-help', role: 'status'});
  const paintHelp = pain => { help.textContent = pain > 0 ? CHECKIN_PAIN_TEXT : ''; help.hidden = !(pain > 0); };
  body.append(wkPainSelect('wk-checkin-pain', 'Dor agora (0 a 10)', c.pain, pain => { wkSetCheckin('pain', pain); paintHelp(pain); }), help);
  paintHelp(c.pain);
  body.append(wkChoices('wk-sleep', 'Como dormiu?', [['ruim', 'Mal'], ['ok', 'Mais ou menos'], ['bom', 'Bem']], c.sleep || '', v => wkSetCheckin('sleep', v)));
  body.append(wkChoices('wk-energy', 'Disposição', [['baixa', 'Baixa'], ['ok', 'Média'], ['boa', 'Boa']], c.energy || '', v => wkSetCheckin('energy', v)));
  const go = () => { checkinSkipped.add(currentKey()); wkGo({index: wk.index, set: wk.set}); };
  body.append(wkButton('Começar as séries', 'wk-primary', go, {id: 'wk-checkin-go'}));
  body.append(wkButton('Pular', 'wk-secondary wk-wide', go, {id: 'wk-checkin-skip'}));
  body.append(wkEl('p', 'Para não ver esta pergunta, desligue em Meu plano → Ajustes e dados.', 'small'));
}

function wkOpen() {
  if (!currentList().length) return;
  const pending = wkFirstPending();
  wk.startedAt = Date.now();
  wk.spokenKey = '';
  if (pending) { wk.index = pending.index; wk.set = pending.set; wk.screen = wkAskCheckin() ? 'checkin' : 'set'; }
  else wk.screen = 'done';
  wk.open = true;
  wkRender();
  $('#workout').showModal();
  $('#wk-title').setAttribute('tabindex', '-1');
  $('#wk-title').focus();
}

function wkClose() {
  wkStopRest();
  if ($('#workout').open) $('#workout').close();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#focus-start').onclick = wkOpen;
  $('#wk-exit').onclick = wkClose;
  $('#workout').addEventListener('close', () => {
    wkStopRest();
    wkSaveDuration();
    wk.open = false;
    render();
    $('#focus-start').focus();
  });
}
