import {$} from './dom.js';
import {C, state} from './store.js';

// v4.12 · Evolução com gráficos: semana em barras e um gráfico por exercício.
// Os gráficos só mostram o que foi anotado. Não sugerem carga nem mudam o plano.
const EVO_KIND = {A: 'Treino A', B: 'Treino B', C: 'Treino C', D: 'Treino D', E: 'Treino E', pausa: 'descanso'};
let evoExercise = null;

function evoEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function evoSvg(tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

function renderWeekCard() {
  const {cycle, week} = state.selection;
  const summary = C.weekSummary(state, cycle, week);
  const card = evoEl('article', 'evo-card evo-week');
  card.setAttribute('aria-labelledby', 'evo-week-title');
  const head = evoEl('div', 'evo-head');
  const titles = evoEl('div');
  titles.append(evoEl('p', 'eyebrow', 'ESTA SEMANA'));
  const title = evoEl('h3', '', `${summary.strengthDone} de ${summary.strengthTotal} treinos`);
  title.id = 'evo-week-title';
  titles.append(title);
  head.append(titles, evoEl('span', 'evo-tag', `Ciclo ${cycle} · semana ${week}`));
  const bars = evoEl('ol', 'evo-bars');
  bars.setAttribute('aria-label', 'Dias da semana selecionada');
  for (const day of summary.days) {
    // Sexta registrada quando era dia leve (antes da v4.26) aparece como recuperação.
    const oldLight = day.strength && day.done && !day.strengthDone;
    const item = evoEl('li', `evo-day ${oldLight ? 'light' : day.strength ? 'strength' : 'rest'}${day.done ? ' done' : ''}`);
    const bar = evoEl('span', 'evo-bar');
    bar.setAttribute('aria-hidden', 'true');
    const label = evoEl('span', 'evo-label', day.name.slice(0, 3));
    label.setAttribute('aria-hidden', 'true');
    item.append(bar, label, evoEl('span', 'sr-only', `${day.name}, ${oldLight ? 'recuperação' : EVO_KIND[day.kind]}, ${day.done ? 'registrado' : 'sem registro'}`));
    bars.append(item);
  }
  card.append(head, bars, evoEl('p', 'small', 'Treinos de força em verde-limão. Sábado e domingo são de descanso.'));
  return card;
}

function shortDate(iso) {
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'}) : 'sem data';
}

function drawChart(points) {
  const width = 300, height = 110, left = 28, right = 14, top = 14, bottom = 92;
  const values = points.map(p => p.reps);
  let min = Math.min(...values), max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const x = i => points.length === 1 ? (left + width - right) / 2 : left + i * (width - right - left) / (points.length - 1);
  const y = v => bottom - (v - min) * (bottom - top) / (max - min);
  const svg = evoSvg('svg', {viewBox: `0 0 ${width} ${height}`, class: 'evo-chart', 'aria-hidden': 'true', focusable: 'false'});
  svg.append(evoSvg('line', {x1: left, x2: width - right, y1: bottom, y2: bottom, class: 'evo-axis'}));
  for (const value of [Math.min(...values), Math.max(...values)]) {
    const label = evoSvg('text', {x: left - 8, y: y(value) + 4, class: 'evo-value', 'text-anchor': 'end'});
    label.textContent = String(value);
    svg.append(label);
  }
  if (points.length > 1) svg.append(evoSvg('polyline', {points: points.map((p, i) => `${x(i)},${y(p.reps)}`).join(' '), class: 'evo-line'}));
  points.forEach((p, i) => svg.append(evoSvg('circle', {cx: x(i), cy: y(p.reps), r: i === points.length - 1 ? 5 : 3.5, class: 'evo-dot'})));
  return svg;
}

function renderExerciseCard() {
  const card = evoEl('article', 'evo-card evo-exercise');
  card.id = 'evo-exercise-card';
  card.setAttribute('aria-labelledby', 'evo-exercise-title');
  const title = evoEl('h3', '', 'Repetições por exercício');
  title.id = 'evo-exercise-title';
  card.append(title);
  const options = C.exercisesWithData(state);
  if (!options.length) {
    card.append(evoEl('p', 'small', 'Anote as repetições no modo treino (ou em “Mais detalhes” de cada exercício) e registre o treino. O gráfico aparece aqui.'));
    return card;
  }
  if (!options.some(o => o.id === evoExercise)) evoExercise = options.slice().sort((a, b) => b.points - a.points)[0].id;
  const label = evoEl('label', 'evo-select', 'Exercício');
  const select = evoEl('select');
  select.id = 'evo-exercise';
  for (const option of options) {
    const node = evoEl('option', '', option.name);
    node.value = option.id;
    node.selected = option.id === evoExercise;
    select.append(node);
  }
  select.addEventListener('change', () => { evoExercise = select.value; const old = $('#evo-exercise-card'); if (old) old.replaceWith(renderExerciseCard()); $('#evo-exercise').focus(); });
  label.append(select);
  card.append(label);
  const points = C.exerciseSeries(state, evoExercise);
  const first = points[0], last = points[points.length - 1];
  const resistance = last.resistance ? ` · ${last.resistance}` : '';
  const summary = points.length > 1
    ? `${first.reps} → ${last.reps} repetições em ${points.length} treinos${resistance}`
    : `${last.reps} repetições no único treino anotado${resistance}. Anote mais treinos para ver a linha.`;
  const caption = evoEl('p', 'evo-summary', summary);
  caption.id = 'evo-summary';
  card.append(drawChart(points), caption);
  // v4.16 · Melhor marca, só descritiva: sem meta, sem sugestão de aumentar.
  const best = C.exerciseBest(state, evoExercise);
  if (best && points.length > 1) {
    const mark = evoEl('p', 'evo-best', `Melhor marca anotada: ${best.reps} repetições em ${shortDate(best.date)}${best.resistance ? ` · ${best.resistance}` : ''}`);
    mark.id = 'evo-best';
    card.append(mark);
  }
  const table = evoEl('table', 'sr-only');
  table.append(evoEl('caption', '', 'Melhor série anotada em cada treino'));
  const head = evoEl('tr');
  for (const text of ['Data', 'Repetições', 'Resistência']) head.append(evoEl('th', '', text));
  table.append(head);
  for (const p of points) {
    const row = evoEl('tr');
    row.append(evoEl('td', '', C.formatDate(p.date)), evoEl('td', '', String(p.reps)), evoEl('td', '', p.resistance || 'não anotada'));
    table.append(row);
  }
  card.append(table, evoEl('p', 'small', 'Mostra a série com mais repetições de cada treino registrado. Mudança de carga ou de nível: converse antes com seu profissional.'));
  return card;
}

export function renderEvolution() {
  const root = $('#evolution');
  if (!root) return;
  root.replaceChildren(renderWeekCard(), renderExerciseCard());
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() { /* desenhado por renderDashboard() */ }
