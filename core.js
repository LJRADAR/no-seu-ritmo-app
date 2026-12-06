/* Modelo independente da interface: migração, validação e snapshots. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./exercises.js'));
  else root.TrainingCore = factory(WORKOUTS);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (workouts) {
  'use strict';
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  // v4.28 · Um treino fixo por dia (escolha do usuário): A segunda, B terça, C quarta, D quinta, E sexta.
  // Sábado e domingo, descanso. "week" fica no parâmetro só por compatibilidade (v4.26 alternava A e B por semana).
  const STRENGTH_DAYS = 5;
  const PLAN = ['A', 'B', 'C', 'D', 'E'];
  const letter = (day, week = 1) => Number.isInteger(day) && day >= 0 && day < STRENGTH_DAYS ? PLAN[day] : null;
  const list = (day, week = 1) => { const l = letter(day, week); return l ? workouts[l] : []; };
  const sessionKey = (cycle, week, day) => `${cycle}:${week}:${day}`;
  const parseKey = key => {
    const match = /^(\d+):([12]):([0-6])$/.exec(key);
    if (!match || !Number.isSafeInteger(+match[1]) || +match[1] < 1) return null;
    return {cycle: +match[1], week: +match[2], day: +match[3]};
  };
  const validSetKeys = (day, week = 1) => list(day, week).flatMap(e => Array.from({length: e.series}, (_, i) => `${e.id}:${i}`));
  // Ordem dos exercícios na versão 1 (dados sem schemaVersion guardavam a posição, "0-0"), antes de qualquer
  // mudança no plano. Mantida fixa para que backups antigos continuem lendo os exercícios certos.
  const LEGACY_ORDER = [['squat', 'bridge', 'hip-abduction', 'calf', 'march'], ['pushup', 'row', 'lateral-raise', 'curl']];
  // Todos os exercícios do catálogo (treinos do plano e extras em X), sem repetir.
  const ALL_EXERCISES = () => { const seen = new Set(); return Object.values(workouts).flat().filter(e => !seen.has(e.id) && seen.add(e.id)); };
  // Séries aceitas em dados guardados: até 10 por exercício, mesmo que o plano atual tenha menos ou mais
  // (v4.28: o número de séries mudou; o registro antigo continua com as que tinha).
  const MAX_SERIES = 10;
  const knownKeys = () => ALL_EXERCISES().flatMap(e => Array.from({length: Math.max(e.series, MAX_SERIES)}, (_, i) => `${e.id}:${i}`));
  // Sessão em andamento: séries do plano atual do dia, mais as já marcadas de exercícios que mudaram de dia
  // (v4.25). Essas ficam guardadas, mas não contam nem entram no registro do dia.
  function normalizeSets(value, day, legacy = false, week = 1) {
    const input = object(value) ? value : {};
    const result = {};
    if (legacy) {
      const legacyKey = {};
      if (day < 4) LEGACY_ORDER[day % 2].forEach((id, index) => { for (let s = 0; s < 2; s++) legacyKey[`${id}:${s}`] = `${index}-${s}`; });
      for (const key of validSetKeys(day, week)) result[key] = input[legacyKey[key]] === true;
      for (const [key, old] of Object.entries(legacyKey)) if (!(key in result) && input[old] === true) result[key] = true;
      return result;
    }
    for (const key of validSetKeys(day, week)) result[key] = input[key] === true;
    for (const key of knownKeys()) if (!(key in result) && Object.prototype.hasOwnProperty.call(input, key) && input[key] === true) result[key] = true;
    return result;
  }
  // Medidas de uma sessão: as do plano do dia e as já anotadas em exercícios que mudaram de dia.
  const presentKeys = value => knownKeys().filter(k => object(value) && Object.prototype.hasOwnProperty.call(value, k));
  const sessionMeasureKeys = (value, day, week = 1) => [...new Set([...validSetKeys(day, week), ...knownKeys().filter(k => object(value) && Object.prototype.hasOwnProperty.call(value, k))])];
  // v4.24 · Registro concluído guarda só as séries do plano daquele dia: exercício incluído depois não entra
  // em registro antigo (não aparece como "não feito" no histórico, no resumo nem no CSV).
  // v4.25: o registro guarda os exercícios do treino daquele dia, mesmo que depois mudem de dia no plano.
  const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  function normalizeLogSets(value, day) {
    const result = {};
    for (const e of ALL_EXERCISES()) for (let s = 0; s < Math.max(e.series, MAX_SERIES); s++) {
      const key = `${e.id}:${s}`;
      if (has(value, key)) result[key] = value[key] === true;
    }
    return result;
  }
  // v4.26 · Registro de recuperação: sábado e domingo, ou sexta registrada quando ela era dia leve (sem séries).
  const isRecoveryLog = log => log.day >= STRENGTH_DAYS || (log.day === 4 && !(object(log.sets) && Object.keys(log.sets).length));
  // Exercícios que existiam no registro. Sem séries guardadas (versão antiga), os do treino daquela época.
  const byId = id => ALL_EXERCISES().find(e => e.id === id);
  const logExercises = log => isRecoveryLog(log) ? [] : !log.sets ? LEGACY_ORDER[log.day % 2].map(byId).filter(Boolean)
    : ALL_EXERCISES().filter(e => has(log.sets, `${e.id}:0`));
  // Letra do treino de um registro, pelo conteúdo guardado: se todos os exercícios cabem num treino do plano
  // atual, a letra dele. Sem séries (versão antiga) ou com uma mistura de planos anteriores, 'anterior'.
  const PREVIOUS = 'anterior';
  function logLetter(log) {
    if (isRecoveryLog(log)) return null;
    const exercises = log.sets ? logExercises(log) : [];
    if (!exercises.length) return PREVIOUS;
    return PLAN.find(l => exercises.every(e => workouts[l].includes(e))) || PREVIOUS;
  }
  // Séries de um exercício num registro: as que foram guardadas nele (não as do plano atual).
  const logSeries = (log, exercise) => {
    if (!log.sets) return exercise.series;
    let n = 0;
    while (n < MAX_SERIES && has(log.sets, `${exercise.id}:${n}`)) n++;
    return n;
  };
  const logSetTotal = log => logExercises(log).reduce((n, e) => n + logSeries(log, e), 0);
  const logSetCount = log => !log.sets ? 0 : logExercises(log).reduce((n, e) => n + Array.from({length: logSeries(log, e)}, (_, i) => log.sets[`${e.id}:${i}`] === true).filter(Boolean).length, 0);
  // v4.18 · Marcação opcional da série, escolhida pelo usuário. Só descreve; não muda a contagem nem o plano.
  const SET_TAGS = {'mais-leve': 'Fiz mais leve', 'parei-antes': 'Parei antes do fim', dor: 'Senti dor'};
  const setTag = value => Object.prototype.hasOwnProperty.call(SET_TAGS, value) ? value : '';
  function measurements(value, day, keys = validSetKeys(day), week = 1) {
    const result = {};
    for (const key of keys) {
      const m = object(value) && object(value[key]) ? value[key] : {};
      result[key] = {reps: Number.isInteger(m.reps) && m.reps >= 0 && m.reps <= 500 ? m.reps : null,
        resistance: typeof m.resistance === 'string' ? m.resistance.slice(0, 80) : ''};
      // Campo só presente quando escolhido: registros sem marcação continuam iguais aos antigos.
      if (setTag(m.tag)) result[key].tag = m.tag;
    }
    return result;
  }
  const effort = value => ['leve', 'moderado', 'difícil'].includes(value) ? value : '';
  // Tempo real de treino em segundos (v4.10), medido no modo treino. Até 6 h; fora disso, null.
  const duration = value => Number.isInteger(value) && value >= 0 && value <= 6 * 3600 ? value : null;
  // v4.20 · "Como estou hoje": anotação opcional antes e depois do treino, para levar à consulta.
  // Dor de 0 a 10 (antes e depois), sono e disposição. Só existe quando algo foi anotado; não muda o plano.
  const SLEEP = ['ruim', 'ok', 'bom'], ENERGY = ['baixa', 'ok', 'boa'];
  const TEXT_SIZES = ['normal', 'grande', 'muito-grande'];
  const painValue = value => Number.isInteger(value) && value >= 0 && value <= 10 ? value : null;
  function checkin(value) {
    if (!object(value)) return null;
    const result = {pain: painValue(value.pain), painAfter: painValue(value.painAfter),
      sleep: SLEEP.includes(value.sleep) ? value.sleep : '', energy: ENERGY.includes(value.energy) ? value.energy : ''};
    return result.pain !== null || result.painAfter !== null || result.sleep || result.energy ? result : null;
  }
  function checkinText(value) {
    const c = checkin(value);
    if (!c) return '';
    return [c.pain !== null && `dor antes ${c.pain}/10`, c.painAfter !== null && `dor depois ${c.painAfter}/10`,
      c.sleep && `sono ${c.sleep}`, c.energy && `disposição ${c.energy}`].filter(Boolean).join(' · ');
  }
  function extras(value, day, keys) {
    const result = {measurements: measurements(value.measurements, day, keys), effort: effort(value.effort), duration: duration(value.duration)};
    const c = checkin(value.checkin);
    if (c) result.checkin = c;
    return result;
  }
  // Primeiro número da meta ("2 × 8–12 por braço" → 8): valor inicial das repetições no modo treino.
  // As boas-vindas aparecem só para quem ainda não usou o app (sem registros, séries marcadas nem notas).
  function needsWelcome(state) {
    if (state.onboarded === true) return false;
    if (Array.isArray(state.logs) && state.logs.length) return false;
    const sessions = object(state.sessions) ? Object.values(state.sessions) : [];
    return !sessions.some(s => object(s) && ((object(s.sets) && Object.values(s.sets).some(v => v === true)) || (typeof s.note === 'string' && s.note.trim())));
  }
  function repTarget(exercise) { const match = /×\s*(?:até\s*)?(\d+)/.exec(exercise?.reps || ''); return match ? Number(match[1]) : 10; }
  // Último registro anotado de uma série (ou de qualquer série do exercício), sem contar a sessão atual.
  function lastMeasurement(state, exerciseId, setIndex, excludeKey) {
    const logs = (Array.isArray(state.logs) ? state.logs : []).filter(log => log.key !== excludeKey && log.measurements)
      .slice().sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    const useful = m => m && (Number.isInteger(m.reps) || (typeof m.resistance === 'string' && m.resistance.trim()));
    for (const exact of [true, false]) {
      for (const log of logs) {
        const entries = Object.entries(log.measurements).filter(([key, m]) => (exact ? key === `${exerciseId}:${setIndex}` : key.startsWith(`${exerciseId}:`)) && useful(m));
        if (entries.length) {
          const [, m] = entries[0];
          return {reps: Number.isInteger(m.reps) ? m.reps : null, resistance: typeof m.resistance === 'string' ? m.resistance.trim() : '', date: log.date};
        }
      }
    }
    return null;
  }
  // v4.27 · Caminho de níveis pedido pelo usuário. Só o Iniciante tem ficha; os outros ficam bloqueados até a ficha
  // vir do profissional. A passagem nunca é automática: o app só mostra quantos treinos do nível foram registrados.
  const LEVELS = [
    {id: 'iniciante', name: 'Iniciante', weeks: 2, ready: true},
    {id: 'intermediario', name: 'Intermediário', weeks: 3, ready: false},
    {id: 'avancado', name: 'Avançado', weeks: 4, changes: 3, ready: false},
    {id: 'super', name: 'Super', weeks: null, ready: false}
  ];
  function levelProgress(state) {
    const level = LEVELS[0], target = level.weeks * STRENGTH_DAYS;
    const total = (Array.isArray(state.logs) ? state.logs : []).filter(log => !isRecoveryLog(log)).length;
    return {level, next: LEVELS[1], done: Math.min(total, target), target, finished: total >= target};
  }
  // v4.12 · Evolução: resumo da semana e série de um exercício. Só descrevem o que foi registrado;
  // não sugerem carga nem mudam o plano.
  function dayKind(day, week = 1) { return letter(day, week) || 'pausa'; }
  function weekSummary(state, cycle, week) {
    const logs = Array.isArray(state.logs) ? state.logs : [];
    const keys = new Set(logs.map(log => log.key));
    const strengthKeys = new Set(logs.filter(log => !isRecoveryLog(log)).map(log => log.key));
    const days = DAY_NAMES.map((name, day) => {
      const key = `${cycle}:${week}:${day}`;
      return {day, name, kind: dayKind(day, week), strength: day < STRENGTH_DAYS, done: keys.has(key), strengthDone: strengthKeys.has(key)};
    });
    return {cycle, week, days, strengthDone: days.filter(d => d.strengthDone).length, strengthTotal: STRENGTH_DAYS};
  }
  function exerciseSeries(state, exerciseId) {
    const points = [];
    for (const log of Array.isArray(state.logs) ? state.logs : []) {
      if (isRecoveryLog(log) || !log.sets || !log.measurements || !logExercises(log).some(e => e.id === exerciseId)) continue;
      const entries = Object.entries(log.measurements).filter(([key]) => key.startsWith(`${exerciseId}:`)).map(([, m]) => m);
      const reps = entries.map(m => m && m.reps).filter(Number.isInteger);
      if (!reps.length) continue;
      const resistance = entries.map(m => (m && typeof m.resistance === 'string' ? m.resistance.trim() : '')).filter(Boolean).pop() || '';
      points.push({date: log.date, cycle: log.cycle, week: log.week, day: log.day, reps: Math.max(...reps), resistance});
    }
    return points.sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
  }
  // v4.16 · Melhor marca: o maior número de repetições anotado e a primeira vez em que apareceu. Só descreve; não vira meta.
  function exerciseBest(state, exerciseId) {
    let best = null;
    for (const point of exerciseSeries(state, exerciseId)) if (!best || point.reps > best.reps) best = point;
    return best && {reps: best.reps, date: best.date, resistance: best.resistance};
  }
  // v4.19 · Meta em palavras, para a voz: "2 × 8–12 por braço" → "2 séries de 8 a 12 por braço". Só lê o plano.
  function spokenTarget(reps) {
    return String(reps).replace(/(\d+)\s*s\b/g, '$1 segundos').replace(/^(\d+)\s*×\s*/, (_, n) => `${n} ${n === '1' ? 'série' : 'séries'} de `).replace(/\s*[–-]\s*/g, ' a ');
  }
  // Exercício feito um lado de cada vez ("por braço", "por lado", "por perna"): devolve a palavra, ou '' se não for.
  function sideWord(reps) { return /por (braço|lado|perna)/.exec(String(reps))?.[1] || ''; }
  function exercisesWithData(state) {
    return ALL_EXERCISES().map(e => ({id: e.id, name: e.name, points: exerciseSeries(state, e.id).length})).filter(e => e.points);
  }
  // v4.13 · Backup em texto (o mesmo do download e do "Enviar backup") e lembretes no Calendário (.ics).
  function backupText(state, nowIso) {
    return JSON.stringify({app: 'julhao-force', exportedAt: nowIso, state: {...state, lastBackupAt: nowIso}}, null, 2);
  }
  function backupFilename(nowIso) { return `julhao-treino-backup-${String(nowIso).slice(0, 10)}.json`; }
  const ICS_DAYS = ['MO', 'TU', 'WE', 'TH', 'FR'];
  function icsText(value) { return String(value).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  // Linhas do .ics com mais de 75 bytes continuam na linha seguinte, começando com espaço (RFC 5545).
  function icsFold(line) {
    const parts = [];
    let current = '', bytes = 0;
    for (const char of line) {
      const size = new TextEncoder().encode(char).length;
      if (bytes + size > (parts.length ? 74 : 75)) { parts.push(current); current = ''; bytes = 0; }
      current += char; bytes += size;
    }
    parts.push(current);
    return parts.join('\r\n ');
  }
  function validTime(time) { return typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time); }
  // Primeiro dia de força (segunda a sexta) a partir de agora, no horário escolhido (hora local).
  function firstTrainingStart(time, now = new Date()) {
    const [hour, minute] = time.split(':').map(Number);
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
    for (let i = 0; i < 8; i++) {
      const weekday = date.getDay(); // 0 = domingo
      if (weekday >= 1 && weekday <= 5 && date.getTime() > now.getTime()) return date;
      date.setDate(date.getDate() + 1);
    }
    return date;
  }
  function calendarIcs(time, now = new Date()) {
    if (!validTime(time)) throw new Error('Horário inválido');
    const start = firstTrainingStart(time, now);
    const p = n => String(n).padStart(2, '0');
    const local = d => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
    const utc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(start.getTime() + 50 * 60000);
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//JC Creative Works//No Seu Ritmo//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', `UID:nsr-treino-forca-${local(start)}@no-seu-ritmo`, `DTSTAMP:${utc(now)}`,
      `DTSTART:${local(start)}`, `DTEND:${local(end)}`, `RRULE:FREQ=WEEKLY;BYDAY=${ICS_DAYS.join(',')}`,
      `SUMMARY:${icsText('Treino de força · No Seu Ritmo')}`,
      `DESCRIPTION:${icsText('Abra o No Seu Ritmo e toque em Começar treino. Segunda peito e tríceps, terça pernas (frente), quarta costas e bíceps, quinta pernas (posteriores), sexta ombros; abdominal e cardio no fim. Cerca de 40–75 min com pausas, no seu ritmo.\nInterrompa com tontura, dor no peito ou falta de ar.')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText('Hora do treino de força')}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'];
    return lines.map(icsFold).join('\r\n') + '\r\n';
  }
  function emptyState() {
    return {schemaVersion: 2, cycles: [1], sessions: {}, logs: [], selection: {cycle: 1, week: 1, day: 0}, sound: false, keepAwake: true, lastBackupAt: null, userName: '', onboarded: false, exerciseTips: {}, preferences: {rest: 75, autoRest: false, lowImpact: true, theme: 'light', voice: false, askCheckin: true, textSize: 'normal'}};
  }
  function normalize(input) {
    const state = emptyState();
    const issues = [];
    if (!object(input)) return {state, issues: ['Formato de dados inválido; iniciada uma sessão vazia.']};
    if (input.schemaVersion !== undefined && input.schemaVersion !== 2) throw new Error('Versão de backup não suportada.');
    const legacy = input.schemaVersion === undefined;
    const cycles = new Set([1]);
    if (!legacy && Array.isArray(input.cycles)) input.cycles.forEach(c => {
      if (Number.isSafeInteger(c) && c > 0 && c < Number.MAX_SAFE_INTEGER) cycles.add(c);
      else issues.push('Identificador de ciclo inválido.');
    });
    if (!object(input.sessions)) issues.push('Sessões ausentes ou inválidas.');
    for (const [oldKey, value] of Object.entries(object(input.sessions) ? input.sessions : {})) {
      const match = legacy ? /^([12])-([0-3])$/.exec(oldKey) : null;
      const key = legacy ? (match ? `1:${match[1]}:${match[2]}` : '') : oldKey;
      const position = parseKey(key);
      if (!position || !object(value)) { issues.push('Sessão inválida preservada apenas na cópia original.'); continue; }
      if (!object(value.sets) || typeof value.note !== 'string') issues.push('Campos de sessão recuperados.');
      cycles.add(position.cycle);
      state.sessions[key] = {sets: normalizeSets(value.sets, position.day, legacy, position.week), note: typeof value.note === 'string' ? value.note : '', ...extras(value, position.day, sessionMeasureKeys(value.measurements, position.day, position.week))};
    }
    if (!Array.isArray(input.logs)) issues.push('Histórico ausente ou inválido.');
    for (const log of Array.isArray(input.logs) ? input.logs : []) {
      if (!object(log)) { issues.push('Registro inválido.'); continue; }
      const match = legacy && typeof log.key === 'string' ? /^([12])-([0-3])$/.exec(log.key) : null;
      const key = legacy ? (match ? `1:${match[1]}:${match[2]}` : '') : log.key;
      const position = typeof key === 'string' && parseKey(key);
      if (!position || state.logs.some(l => l.key === key)) { issues.push('Registro inválido ou repetido.'); continue; }
      cycles.add(position.cycle);
      const date = typeof log.date === 'string' && Number.isFinite(Date.parse(log.date)) ? log.date : null;
      if (!date && (legacy || log.date !== null)) issues.push('Registro sem data válida.');
      // A versão anterior não guardava séries no momento da conclusão.
      const sets = legacy || !object(log.sets) ? null : normalizeLogSets(log.sets, position.day);
      // Medidas do registro: as das séries guardadas; sem séries, só as que foram anotadas (v4.26: o plano do dia
      // pode ter mudado desde então, e o registro não ganha medidas vazias de outro treino).
      const keys = sets && Object.keys(sets).length ? Object.keys(sets) : presentKeys(log.measurements);
      state.logs.push({key, ...position, date,
        note: typeof log.note === 'string' ? log.note : '',
        sets, legacy: legacy || log.legacy === true, ...extras(log, position.day, keys)});
    }
    state.cycles = [...cycles].sort((a, b) => a - b);
    const sel = object(input.selection) ? input.selection : {};
    state.selection = {
      cycle: cycles.has(sel.cycle) ? sel.cycle : state.cycles[state.cycles.length - 1],
      week: sel.week === 2 ? 2 : 1,
      day: Number.isInteger(sel.day) && sel.day >= 0 && sel.day <= 6 ? sel.day : 0
    };
    const pref = object(input.preferences) ? input.preferences : {};
    state.preferences = {rest: [60,75,90].includes(pref.rest) ? pref.rest : 75, autoRest: pref.autoRest === true, lowImpact: pref.lowImpact !== false, theme: pref.theme === 'dark' ? 'dark' : 'light', voice: pref.voice === true, askCheckin: pref.askCheckin !== false, textSize: TEXT_SIZES.includes(pref.textSize) ? pref.textSize : 'normal'};
    state.sound = input.sound === true;
    // Campo opcional (v4.3): manter a tela acesa no cronômetro e no modo treino. Ligado por padrão.
    state.keepAwake = input.keepAwake !== false;
    // Campo opcional (v4.4): nome exibido. Estados anteriores, sem o campo, mantêm o nome que o app já usava.
    state.userName = typeof input.userName === 'string' ? cleanName(input.userName) : 'Julhão';
    // Campo opcional (v4.17): dica fixa por exercício, escrita pelo usuário.
    state.exerciseTips = cleanTips(input.exerciseTips);
    // Campo opcional (v4.11): boas-vindas já vistas.
    state.onboarded = input.onboarded === true;
    // Campo opcional (v4.2): data da última exportação. Ausente ou inválido vira null, sem gerar aviso.
    state.lastBackupAt = typeof input.lastBackupAt === 'string' && Number.isFinite(Date.parse(input.lastBackupAt)) ? input.lastBackupAt : null;
    return {state, issues: [...new Set(issues)], migrated: legacy};
  }
  function session(state) {
    const {cycle, week, day} = state.selection;
    const key = sessionKey(cycle, week, day);
    if (!state.sessions[key]) state.sessions[key] = {sets: normalizeSets({}, day, false, week), note: '', ...extras({}, day, validSetKeys(day, week))};
    return state.sessions[key];
  }
  function count(sets, day, week = 1) { return validSetKeys(day, week).filter(k => sets?.[k] === true).length; }
  function complete(state, now = new Date().toISOString()) {
    const {cycle, week, day} = state.selection;
    const key = sessionKey(cycle, week, day), current = session(state);
    if (state.logs.some(l => l.key === key) || count(current.sets, day, week) !== validSetKeys(day, week).length) return false;
    // O registro guarda só as séries do treino daquele dia (no sábado e no domingo, nenhuma).
    const keys = validSetKeys(day, week);
    const sets = Object.fromEntries(keys.map(k => [k, current.sets[k] === true]));
    state.logs.push({key, cycle, week, day, date: now, note: current.note,
      sets, legacy: false, ...extras(current, day, keys)});
    return true;
  }
  function newCycle(state) {
    const id = Math.max(...state.cycles) + 1;
    if (!Number.isSafeInteger(id)) throw new Error('Limite de ciclos atingido.');
    state.cycles.push(id);
    state.selection = {cycle: id, week: 1, day: 0};
    return id;
  }
  function parseBackup(text) {
    let value;
    try { value = JSON.parse(text); } catch { throw new Error('Arquivo JSON inválido.'); }
    if (object(value) && value.app === 'julhao-force') value = value.state;
    if (!object(value) || !object(value.sessions) || !Array.isArray(value.logs)) throw new Error('Este arquivo não é um backup de treino válido.');
    const result = normalize(value);
    if (result.issues.length) throw new Error('Backup com campos inválidos. Nenhum dado foi alterado.');
    return result.state;
  }
  const NAME_MAX = 40;
  // Remove caracteres de controle e limita o tamanho; espaços são preservados durante a digitação.
  // v4.17 · Dica por exercício: texto do usuário, até 120 caracteres, só para exercícios do plano.
  const TIP_MAX = 120;
  function cleanTip(value) { return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, TIP_MAX) : ''; }
  function cleanTips(value) {
    const tips = {};
    if (!object(value)) return tips;
    for (const exercise of ALL_EXERCISES()) {
      const tip = cleanTip(value[exercise.id]);
      if (tip) tips[exercise.id] = tip;
    }
    return tips;
  }
  function setTip(state, exerciseId, value) {
    const tips = cleanTips({...state.exerciseTips, [exerciseId]: value});
    state.exerciseTips = tips;
    return tips[exerciseId] || '';
  }
  function cleanName(value) { return String(value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, NAME_MAX); }
  function displayName(state) { return typeof state.userName === 'string' ? cleanName(state.userName).trim() : ''; }
  const DAY_MS = 24 * 60 * 60 * 1000;
  const BACKUP_DAYS = 14, BACKUP_LOGS = 8;
  // Lembrete de backup: só informa; nunca bloqueia o uso nem altera dados.
  function backupReminder(state, now = Date.now()) {
    const time = now instanceof Date ? now.getTime() : now;
    const last = typeof state.lastBackupAt === 'string' ? Date.parse(state.lastBackupAt) : NaN;
    const never = !Number.isFinite(last);
    const logs = Array.isArray(state.logs) ? state.logs : [];
    const dates = logs.map(log => Date.parse(log.date)).filter(Number.isFinite);
    const pending = never ? logs.length : dates.filter(date => date > last).length;
    const reference = never ? (dates.length ? Math.min(...dates) : null) : last;
    const days = reference === null ? 0 : Math.max(0, Math.floor((time - reference) / DAY_MS));
    return {due: pending > 0 && (days >= BACKUP_DAYS || pending >= BACKUP_LOGS), never, days, pending};
  }
  // v4.21 · Volta sem culpa: dias desde o último registro, a partir de 7. Só para a mensagem; não muda plano nem ciclo.
  const RETURN_DAYS = 7, RETURN_LONG_DAYS = 28;
  function returnGap(state, now = Date.now()) {
    const time = now instanceof Date ? now.getTime() : now;
    const dates = (Array.isArray(state.logs) ? state.logs : []).map(log => Date.parse(log.date)).filter(Number.isFinite);
    if (!dates.length) return null;
    const days = Math.floor((time - Math.max(...dates)) / DAY_MS);
    return days >= RETURN_DAYS ? {days, long: days >= RETURN_LONG_DAYS} : null;
  }
  // Resumo para o profissional (v4.7): só lê o histórico; não altera registros nem snapshots.
  const DAY_NAMES = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const pad = n => String(n).padStart(2, '0');
  function formatDate(iso) {
    const date = typeof iso === 'string' ? new Date(iso) : null;
    return date && Number.isFinite(date.getTime()) ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : 'sem data';
  }
  function reportLogs(state, period = 'all', now = Date.now()) {
    const time = now instanceof Date ? now.getTime() : now;
    const logs = (Array.isArray(state.logs) ? state.logs : []).filter(log => {
      if (period === 'cycle') return log.cycle === state.selection?.cycle;
      if (period === '30d') { const date = Date.parse(log.date); return Number.isFinite(date) && date >= time - 30 * DAY_MS && date <= time + DAY_MS; }
      return true;
    });
    // Ordem cronológica; registros sem data (versão antiga) primeiro, na ordem em que foram salvos.
    return logs.map((log, index) => ({log, index})).sort((a, b) => {
      const da = Date.parse(a.log.date), db = Date.parse(b.log.date);
      if (!Number.isFinite(da) || !Number.isFinite(db)) return Number.isFinite(da) - Number.isFinite(db) || a.index - b.index;
      return da - db || a.index - b.index;
    }).map(item => item.log);
  }
  function buildReport(state, period = 'all', now = Date.now()) {
    const logs = reportLogs(state, period, now);
    const strength = logs.filter(log => !isRecoveryLog(log));
    const report = {period, strengthCount: strength.length, recoveryCount: logs.length - strength.length, setsDone: 0,
      legacyCount: strength.filter(log => log.sets === null).length, tagCounts: {}, exercises: [], sessions: []};
    for (const exercise of ALL_EXERCISES()) {
      const rows = strength.filter(log => log.sets !== null && logExercises(log).some(e => e.id === exercise.id)).map(log => ({
        date: log.date, cycle: log.cycle, week: log.week, day: log.day,
        series: Array.from({length: logSeries(log, exercise)}, (_, i) => {
          const key = `${exercise.id}:${i}`, m = log.measurements?.[key] || {};
          const row = {done: log.sets[key] === true, reps: Number.isInteger(m.reps) ? m.reps : null, resistance: typeof m.resistance === 'string' ? m.resistance.trim() : ''};
          if (setTag(m.tag)) row.tag = m.tag;
          return row;
        })
      }));
      rows.forEach(row => {
        report.setsDone += row.series.filter(s => s.done).length;
        for (const s of row.series) if (s.tag) report.tagCounts[s.tag] = (report.tagCounts[s.tag] || 0) + 1;
      });
      if (rows.length || PLAN.some(l => workouts[l].includes(exercise))) report.exercises.push({id: exercise.id, name: exercise.name, target: exercise.reps, seconds: exercise.seconds || null, rows});
    }
    report.sessions = logs.map(log => ({date: log.date, cycle: log.cycle, week: log.week, day: log.day, recovery: isRecoveryLog(log), letter: logLetter(log),
      legacy: !isRecoveryLog(log) && log.sets === null, effort: log.effort || '', note: typeof log.note === 'string' ? log.note.trim() : '', checkin: checkin(log.checkin)}));
    return report;
  }
  function csvCell(value) {
    let text = value === null || value === undefined ? '' : String(value);
    // Evita que planilhas interpretem o texto como fórmula.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }
  function reportCsv(state, period = 'all', now = Date.now()) {
    const rows = [['Data', 'Ciclo', 'Semana', 'Dia', 'Treino', 'Exercício', 'Série', 'Feita', 'Repetições', 'Resistência', 'Esforço', 'Nota', 'Marcação', 'Dor antes', 'Dor depois', 'Sono', 'Disposição']];
    for (const log of reportLogs(state, period, now)) {
      const base = [formatDate(log.date), log.cycle, log.week, DAY_NAMES[log.day]];
      const tail = [log.effort || '', typeof log.note === 'string' ? log.note.trim() : ''];
      const c = checkin(log.checkin) || {pain: null, painAfter: null, sleep: '', energy: ''};
      const daily = [c.pain ?? '', c.painAfter ?? '', c.sleep, c.energy];
      if (isRecoveryLog(log)) { rows.push([...base, 'Recuperação', '', '', '', '', '', ...tail, '', ...daily]); continue; }
      const workout = logLetter(log) === PREVIOUS ? 'plano anterior' : logLetter(log);
      if (log.sets === null) { rows.push([...base, workout, 'Séries não registradas na versão antiga', '', '', '', '', ...tail, '', ...daily]); continue; }
      for (const exercise of logExercises(log)) {
        for (let i = 0; i < logSeries(log, exercise); i++) {
          const key = `${exercise.id}:${i}`, m = log.measurements?.[key] || {};
          rows.push([...base, workout, exercise.name, i + 1, log.sets[key] === true ? 'sim' : 'não',
            Number.isInteger(m.reps) ? m.reps : '', typeof m.resistance === 'string' ? m.resistance.trim() : '', ...tail, SET_TAGS[setTag(m.tag)] || '', ...daily]);
        }
      }
    }
    // Ponto e vírgula e BOM: abre com acentos e colunas certas no Excel em português e no Google Planilhas.
    return '﻿' + rows.map(row => row.map(csvCell).join(';')).join('\r\n') + '\r\n';
  }
  class Timer {
    constructor() { this.duration = 75; this.label = 'Descanso'; this.remaining = 75; this.running = false; this.end = 0; }
    start(seconds, label, now = Date.now()) { this.duration = seconds; this.label = label; this.remaining = seconds; this.end = now + seconds * 1000; this.running = true; }
    tick(now = Date.now()) { if (!this.running) return false; this.remaining = Math.max(0, Math.ceil((this.end - now) / 1000)); if (!this.remaining) { this.running = false; return true; } return false; }
    pause(now = Date.now()) { this.tick(now); this.running = false; }
    resume(now = Date.now()) { this.end = now + this.remaining * 1000; this.running = this.remaining > 0; }
    repeat(now = Date.now()) { this.start(this.duration, this.label, now); }
  }
  return {backupText, backupFilename, validTime, firstTrainingStart, calendarIcs, icsFold, dayKind, weekSummary, exerciseSeries, exerciseBest, spokenTarget, sideWord, exercisesWithData, needsWelcome, repTarget, lastMeasurement, DAY_NAMES, formatDate, reportLogs, buildReport, reportCsv, csvCell, cleanName, displayName, NAME_MAX, cleanTip, setTip, TIP_MAX, backupReminder, BACKUP_DAYS, BACKUP_LOGS, returnGap, RETURN_DAYS, RETURN_LONG_DAYS, measurements, SET_TAGS, setTag, effort, checkin, checkinText, SLEEP, ENERGY, TEXT_SIZES, object, list, sessionKey, parseKey, validSetKeys, logExercises, logSetTotal, logSetCount, logSeries, letter, PLAN, PREVIOUS, ALL_EXERCISES, isRecoveryLog, logLetter, STRENGTH_DAYS, LEVELS, levelProgress, normalize, emptyState, session, count, complete, newCycle, parseBackup, Timer};
});
