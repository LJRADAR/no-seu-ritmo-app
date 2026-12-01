/* Modelo independente da interface: migração, validação e snapshots. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./exercises.js'));
  else root.TrainingCore = factory(WORKOUTS);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (workouts) {
  'use strict';
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const list = day => day >= 4 ? [] : day % 2 ? workouts.B : workouts.A;
  const sessionKey = (cycle, week, day) => `${cycle}:${week}:${day}`;
  const parseKey = key => {
    const match = /^(\d+):([12]):([0-6])$/.exec(key);
    if (!match || !Number.isSafeInteger(+match[1]) || +match[1] < 1) return null;
    return {cycle: +match[1], week: +match[2], day: +match[3]};
  };
  const validSetKeys = day => list(day).flatMap(e => Array.from({length: e.series}, (_, i) => `${e.id}:${i}`));
  function normalizeSets(value, day, legacy = false) {
    const input = object(value) ? value : {};
    const result = {};
    list(day).forEach((e, index) => {
      for (let s = 0; s < e.series; s++) {
        result[`${e.id}:${s}`] = input[legacy ? `${index}-${s}` : `${e.id}:${s}`] === true;
      }
    });
    return result;
  }
  function measurements(value, day) {
    const result = {};
    for (const key of validSetKeys(day)) {
      const m = object(value) && object(value[key]) ? value[key] : {};
      result[key] = {reps: Number.isInteger(m.reps) && m.reps >= 0 && m.reps <= 500 ? m.reps : null,
        resistance: typeof m.resistance === 'string' ? m.resistance.slice(0, 80) : ''};
    }
    return result;
  }
  const effort = value => ['leve', 'moderado', 'difícil'].includes(value) ? value : '';
  function extras(value, day) { return {measurements: measurements(value.measurements, day), effort: effort(value.effort)}; }
  function emptyState() {
    return {schemaVersion: 2, cycles: [1], sessions: {}, logs: [], selection: {cycle: 1, week: 1, day: 0}, sound: false, keepAwake: true, lastBackupAt: null, userName: '', preferences: {rest: 75, autoRest: false, lowImpact: true, theme: 'light'}};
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
      state.sessions[key] = {sets: normalizeSets(value.sets, position.day, legacy), note: typeof value.note === 'string' ? value.note : '', ...extras(value, position.day)};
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
      state.logs.push({key, ...position, date,
        note: typeof log.note === 'string' ? log.note : '',
        // A versão anterior não guardava séries no momento da conclusão.
        sets: legacy || !object(log.sets) ? null : normalizeSets(log.sets, position.day),
        legacy: legacy || log.legacy === true, ...extras(log, position.day)});
    }
    state.cycles = [...cycles].sort((a, b) => a - b);
    const sel = object(input.selection) ? input.selection : {};
    state.selection = {
      cycle: cycles.has(sel.cycle) ? sel.cycle : state.cycles[state.cycles.length - 1],
      week: sel.week === 2 ? 2 : 1,
      day: Number.isInteger(sel.day) && sel.day >= 0 && sel.day <= 6 ? sel.day : 0
    };
    const pref = object(input.preferences) ? input.preferences : {};
    state.preferences = {rest: [60,75,90].includes(pref.rest) ? pref.rest : 75, autoRest: pref.autoRest === true, lowImpact: pref.lowImpact !== false, theme: pref.theme === 'dark' ? 'dark' : 'light'};
    state.sound = input.sound === true;
    // Campo opcional (v4.3): manter a tela acesa no cronômetro e no modo guiado. Ligado por padrão.
    state.keepAwake = input.keepAwake !== false;
    // Campo opcional (v4.4): nome exibido. Estados anteriores, sem o campo, mantêm o nome que o app já usava.
    state.userName = typeof input.userName === 'string' ? cleanName(input.userName) : 'Julhão';
    // Campo opcional (v4.2): data da última exportação. Ausente ou inválido vira null, sem gerar aviso.
    state.lastBackupAt = typeof input.lastBackupAt === 'string' && Number.isFinite(Date.parse(input.lastBackupAt)) ? input.lastBackupAt : null;
    return {state, issues: [...new Set(issues)], migrated: legacy};
  }
  function session(state) {
    const {cycle, week, day} = state.selection;
    const key = sessionKey(cycle, week, day);
    if (!state.sessions[key]) state.sessions[key] = {sets: normalizeSets({}, day), note: '', ...extras({}, day)};
    return state.sessions[key];
  }
  function count(sets, day) { return validSetKeys(day).filter(k => sets?.[k] === true).length; }
  function complete(state, now = new Date().toISOString()) {
    const {cycle, week, day} = state.selection;
    const key = sessionKey(cycle, week, day), current = session(state);
    if (state.logs.some(l => l.key === key) || count(current.sets, day) !== validSetKeys(day).length) return false;
    state.logs.push({key, cycle, week, day, date: now, note: current.note,
      sets: {...current.sets}, legacy: false, ...extras(current, day)});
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
    const strength = logs.filter(log => log.day < 4);
    const report = {period, strengthCount: strength.length, recoveryCount: logs.length - strength.length, setsDone: 0,
      legacyCount: strength.filter(log => log.sets === null).length, exercises: [], sessions: []};
    for (const exercise of [...workouts.A, ...workouts.B]) {
      const rows = strength.filter(log => log.sets !== null && list(log.day).some(e => e.id === exercise.id)).map(log => ({
        date: log.date, cycle: log.cycle, week: log.week, day: log.day,
        series: Array.from({length: exercise.series}, (_, i) => {
          const key = `${exercise.id}:${i}`, m = log.measurements?.[key] || {};
          return {done: log.sets[key] === true, reps: Number.isInteger(m.reps) ? m.reps : null, resistance: typeof m.resistance === 'string' ? m.resistance.trim() : ''};
        })
      }));
      rows.forEach(row => { report.setsDone += row.series.filter(s => s.done).length; });
      report.exercises.push({id: exercise.id, name: exercise.name, target: exercise.reps, rows});
    }
    report.sessions = logs.map(log => ({date: log.date, cycle: log.cycle, week: log.week, day: log.day, recovery: log.day >= 4,
      legacy: log.day < 4 && log.sets === null, effort: log.effort || '', note: typeof log.note === 'string' ? log.note.trim() : ''}));
    return report;
  }
  function csvCell(value) {
    let text = value === null || value === undefined ? '' : String(value);
    // Evita que planilhas interpretem o texto como fórmula.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }
  function reportCsv(state, period = 'all', now = Date.now()) {
    const rows = [['Data', 'Ciclo', 'Semana', 'Dia', 'Treino', 'Exercício', 'Série', 'Feita', 'Repetições', 'Resistência', 'Esforço', 'Nota']];
    for (const log of reportLogs(state, period, now)) {
      const base = [formatDate(log.date), log.cycle, log.week, DAY_NAMES[log.day]];
      const tail = [log.effort || '', typeof log.note === 'string' ? log.note.trim() : ''];
      if (log.day >= 4) { rows.push([...base, 'Recuperação', '', '', '', '', '', ...tail]); continue; }
      const workout = log.day % 2 ? 'B' : 'A';
      if (log.sets === null) { rows.push([...base, workout, 'Séries não registradas na versão antiga', '', '', '', '', ...tail]); continue; }
      for (const exercise of list(log.day)) {
        for (let i = 0; i < exercise.series; i++) {
          const key = `${exercise.id}:${i}`, m = log.measurements?.[key] || {};
          rows.push([...base, workout, exercise.name, i + 1, log.sets[key] === true ? 'sim' : 'não',
            Number.isInteger(m.reps) ? m.reps : '', typeof m.resistance === 'string' ? m.resistance.trim() : '', ...tail]);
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
  return {DAY_NAMES, formatDate, reportLogs, buildReport, reportCsv, csvCell, cleanName, displayName, NAME_MAX, backupReminder, BACKUP_DAYS, BACKUP_LOGS, measurements, effort, object, list, sessionKey, parseKey, validSetKeys, normalize, emptyState, session, count, complete, newCycle, parseBackup, Timer};
});
