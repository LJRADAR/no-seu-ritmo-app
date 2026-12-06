import {$} from './dom.js';
import {C, download, state} from './store.js';
import {notify} from './notices.js';

// Resumo para o profissional (v4.7): página para imprimir/salvar em PDF e planilha CSV.
// Só lê o histórico já registrado. Não altera treinos, registros nem snapshots.
const REPORT_PERIODS = {'30d': 'Últimos 30 dias', cycle: 'Ciclo selecionado', all: 'Todo o histórico'};

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function seriesText(series, seconds = false) {
  if (!series) return '—';
  if (!series.done) return 'não feita';
  const parts = [];
  if (series.reps !== null) parts.push(seconds ? `${series.reps} s` : `${series.reps} reps`);
  if (series.resistance) parts.push(series.resistance);
  if (series.tag) parts.push(C.SET_TAGS[series.tag].toLowerCase());
  return parts.length ? parts.join(' · ') : 'feita, sem anotação';
}

function sessionLabel(session) {
  const kind = session.recovery ? 'recuperação' : session.letter === C.PREVIOUS ? 'treino do plano anterior' : `Treino ${session.letter}`;
  return `${C.formatDate(session.date)} · ${C.DAY_NAMES[session.day]} (${kind}) · ciclo ${session.cycle}, semana ${session.week}`;
}

function renderReport(period = $('#report-period').value, now = new Date()) {
  const report = C.buildReport(state, period, now);
  const root = $('#report');
  root.replaceChildren();
  const name = C.displayName(state);

  root.append(el('h3', 'Resumo dos registros · No Seu Ritmo'));
  root.append(el('p', `${name ? `${name} · ` : ''}${REPORT_PERIODS[period] || REPORT_PERIODS.all}${period === 'cycle' ? ` (ciclo ${state.selection.cycle})` : ''} · gerado em ${C.formatDate(now.toISOString())}`, 'report-meta'));
  const disclaimer = el('p', 'Resumo dos registros feitos pela própria pessoa no app, para conversar com o profissional. Não é uma avaliação nem uma prescrição.', 'report-disclaimer');
  root.append(disclaimer);
  root.append(el('p', 'Plano: Iniciante · Base. Desde a v4.28, um grupo por dia, escolha do usuário ainda sem revisão do profissional: segunda peito e tríceps (Treino A), terça pernas · frente da coxa (B), quarta costas e bíceps (C), quinta pernas · posteriores (D), sexta ombros (E); 3 séries por exercício, um abdominal diferente por dia e cardio no fim (escada ou corda). Agachamento búlgaro: 3 × até 8, sem peso, orientação do profissional. Sábado e domingo, descanso. Registros de planos anteriores mantêm as séries que tinham. Esforço e resistência são anotações pessoais.', 'small'));

  const totals = el('ul', undefined, 'report-totals');
  totals.append(el('li', `Treinos de força registrados: ${report.strengthCount}`));
  totals.append(el('li', `Dias de recuperação registrados: ${report.recoveryCount}`));
  totals.append(el('li', `Séries marcadas como feitas: ${report.setsDone}`));
  // v4.18 · Marcações das séries, só quando existem. "Senti dor" vem primeiro: é o que mais importa na consulta.
  for (const tag of ['dor', 'parei-antes', 'mais-leve']) if (report.tagCounts[tag]) totals.append(el('li', `Séries marcadas “${C.SET_TAGS[tag]}”: ${report.tagCounts[tag]}`));
  if (report.legacyCount) totals.append(el('li', `Registros da versão antiga, sem séries guardadas: ${report.legacyCount}`));
  root.append(totals);

  if (!report.sessions.length) {
    root.append(el('p', 'Nenhum registro no período escolhido.'));
  } else {
    root.append(el('h4', 'Por exercício'));
    for (const exercise of report.exercises) {
      const section = el('section', undefined, 'report-exercise');
      section.append(el('h5', `${exercise.name} · meta ${exercise.target}`));
      if (!exercise.rows.length) {
        section.append(el('p', 'Sem registros deste exercício no período.', 'small'));
      } else {
        const wrap = el('div', undefined, 'report-table-wrap');
        const table = el('table', undefined, 'report-table');
        const head = el('tr');
        head.append(el('th', 'Data'));
        const columns = Math.max(...exercise.rows.map(row => row.series.length));
        for (let i = 0; i < columns; i++) head.append(el('th', `Série ${i + 1}`));
        const thead = el('thead'); thead.append(head);
        const tbody = el('tbody');
        for (const row of exercise.rows) {
          const tr = el('tr');
          tr.append(el('td', C.formatDate(row.date)));
          for (let i = 0; i < columns; i++) tr.append(el('td', seriesText(row.series[i], Boolean(exercise.seconds))));
          tbody.append(tr);
        }
        table.append(thead, tbody);
        wrap.append(table);
        section.append(wrap);
      }
      root.append(section);
    }
    root.append(el('h4', 'Esforço, como estava e anotações'));
    const list = el('ul', undefined, 'report-sessions');
    for (const session of report.sessions) {
      const item = el('li');
      item.append(el('strong', sessionLabel(session)));
      const details = [];
      if (session.legacy) details.push('séries não guardadas na versão antiga');
      details.push(session.effort ? `esforço ${session.effort}` : 'esforço não anotado');
      if (session.checkin) details.push(C.checkinText(session.checkin));
      details.push(session.note || 'sem anotação');
      item.append(el('span', details.join(' · ')));
      list.append(item);
    }
    root.append(list);
  }

  const actions = el('div', undefined, 'backup-actions report-actions');
  const print = el('button', 'Imprimir ou salvar PDF', 'primary');
  print.type = 'button';
  print.onclick = printReport;
  const close = el('button', 'Fechar resumo');
  close.type = 'button';
  close.onclick = () => { root.hidden = true; root.replaceChildren(); $('#report-show').focus(); };
  actions.append(print, close);
  root.append(actions);
  root.hidden = false;
  return report;
}

function printReport() {
  // Imprime só o resumo; no iPhone, "Imprimir" também permite salvar em PDF ou compartilhar.
  document.body.classList.add('print-report');
  const done = () => { document.body.classList.remove('print-report'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#report-show').onclick = () => {
    renderReport();
    $('#report h3').setAttribute('tabindex', '-1');
    $('#report h3').focus();
  };
  $('#report-csv').onclick = () => {
    const period = $('#report-period').value;
    download(C.reportCsv(state, period), `no-seu-ritmo-resumo-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
    notify('Planilha preparada. Ela abre no Excel, no Numbers ou no Google Planilhas. No iPhone, confira em Arquivos.');
  };
  $('#report-period').onchange = () => { if (!$('#report').hidden) renderReport(); };
}
