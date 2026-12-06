import {$, DAYS} from './dom.js';
import {C, currentList, save, state} from './store.js';
import {selectDay} from './app.js';

const RECOVERY_DAYS = {
  4: {
    title: 'Movimento leve',
    subtitle: 'Sexta · recuperação ativa · opcional',
    text: 'Hoje é um dia leve. Se estiver bem, faça uma caminhada tranquila ou marcha por 5–10 minutos. Repita apenas se estiver confortável, até 20 minutos. Sem séries de força.',
    seconds: 600
  },
  5: {
    title: 'Um tempo para você',
    subtitle: 'Sábado · caminhada leve · opcional',
    text: 'Caminhe em ritmo confortável. Comece com 10 minutos; se já tolera bem, pode dividir até 20–30 minutos em blocos. Se estiver cansado, escolha descansar.',
    seconds: 600
  },
  6: {
    title: 'Recuperar também conta',
    subtitle: 'Domingo · descanso · sem meta de minutos',
    text: 'Hoje não há treino obrigatório. Aproveite para descansar, revisar como se sentiu e preparar seu espaço para a próxima semana.',
    seconds: 0
  }
};

function applyText() {
  const size = state.preferences.textSize || 'normal';
  if (size === 'normal') delete document.documentElement.dataset.text;
  else document.documentElement.dataset.text = size;
  $('#text-size').value = size;
}

function applyTheme() {
  const theme = state.preferences.theme || 'light';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#151714' : '#f5f5f2';
  $('#theme-toggle').textContent = theme === 'dark' ? '☼' : '◐';
  $('#theme-toggle').setAttribute('aria-label', theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro');
}

export function renderDesign() {
  renderCardio();
  applyTheme();
  applyText();
  const now = new Date(),
    h = now.getHours(),
    {
      cycle,
      week,
      day
    } = state.selection;
  renderName(h);
  const dateLabel = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short'
  });
  $('#today-date').textContent = dateLabel.charAt(0).toLocaleUpperCase('pt-BR') + dateLabel.slice(1);
  renderTodayNotice(now);
  $('#selection-label').textContent = `Ciclo ${cycle} · Semana ${week}`;
  const recovery = day >= 4;
  $('.notelabel').textContent = recovery ? 'Como foi seu dia?' : 'Como foi o treino?';
  $('#notes').placeholder = recovery ? 'Ex.: descansei, caminhada confortável, como me senti.' : 'Ex.: 8 flexões, resistência usada, como me senti.';
  $('#strength-content').hidden = recovery;
  $('.coach-panel').hidden = recovery;
  $('#recovery-panel').hidden = !recovery;
  if (recovery) {
    const p = RECOVERY_DAYS[day];
    $('#type').textContent = day === (now.getDay() + 6) % 7 ? 'HOJE · RECUPERAÇÃO' : 'RECUPERAÇÃO';
    $('#title').textContent = p.title;
    $('#subtitle').textContent = p.subtitle;
    $('#recovery-panel').innerHTML = `<div class="recovery-mark" aria-hidden="true">${day===6?'☼':'◯'}</div><h2>${day===6?'Uma pausa faz parte.':'Mais leve, por escolha.'}</h2><p>${p.text}</p>${p.seconds?`<div class="backup-actions"><button data-timer="${p.seconds}" data-label="Movimento leve">Cronometrar 10 min</button><button data-video="march">Ver marcha em casa</button></div>`:''}<p class="small">Registrar este dia não adiciona um treino de força às suas metas.</p>`;
  } else {
    $('#title').textContent = day % 2 ? 'Pernas, costas e braços' : 'Peito e controle';
    const when = day === (now.getDay() + 6) % 7 ? 'HOJE' : DAYS[day].toUpperCase();
    $('#type').textContent = `${when} · TREINO ${day % 2 ? 'B' : 'A'}`;
    // v4.25 · Estimativa aproximada: 20 min de aquecimento, caminhada e desaceleração, mais cerca de 2 min por série
    // (execução e descanso). Arredondada em faixas de 10 min; não é meta.
    const sets = C.validSetKeys(day).length, low = Math.floor((20 + sets * 2) / 5) * 5, setsLow = Math.floor(sets * 2 / 5) * 5;
    $('#subtitle').textContent = `${currentList().length} exercícios · ${sets} séries · ${low}–${low + 10} min`;
    $('#plan-minutes').textContent = `${low}–${low + 10} MIN`;
    $('#sets-minutes').textContent = `${setsLow}–${setsLow + 10}`;
  }
}

function renderName(hour = new Date().getHours()) {
  const name = C.displayName(state);
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  $('#greeting').textContent = name ? `${greeting}, ${name}.` : `${greeting}!`;
  document.title = name ? `No Seu Ritmo · ${name}` : 'No Seu Ritmo';
  // Não sobrescreve o campo enquanto a pessoa digita nele.
  if (document.activeElement !== $('#user-name')) $('#user-name').value = state.userName || '';
}

function renderCardio() {
  $('#cardio').textContent = 'Até 10 minutos de caminhada ou marcha confortável, sem saltos. Pode dividir em blocos menores e encerrar antes se precisar. Use a corda apenas como simulação, com os pés no chão.';
}

function renderTodayNotice(now = new Date()) {
  const today = (now.getDay() + 6) % 7;
  $('#today-notice').hidden = state.selection.day === today;
  $('#today-message').textContent = `Você está vendo ${DAYS[state.selection.day].toLocaleLowerCase('pt-BR')}; hoje é ${DAYS[today].toLocaleLowerCase('pt-BR')}.`;
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  $('#theme-toggle').onclick = () => {
    state.preferences.theme = state.preferences.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    save();
  };
  $('#level-path').innerHTML = `<p class="eyebrow">SEU CAMINHO</p><h2>Uma base forte.<br>Um passo de cada vez.</h2><p>Seu plano disponível é o <strong>Iniciante · Base</strong>. As etapas abaixo organizam o aprendizado; não são aumentos automáticos de carga.</p><div class="level-card current"><span class="level-number">01</span><div><span class="equipment-tag">PLANO ATUAL</span><h3>Iniciante</h3><ol class="level-steps"><li><b>1.1 · Técnica</b><span>Conhecer os movimentos, os apoios e uma amplitude confortável.</span></li><li><b>1.2 · Regularidade</b><span>Registrar séries e repetições, respeitar os intervalos e observar a recuperação.</span></li><li><b>1.3 · Revisão da base</b><span>Levar seus registros ao profissional e revisar o próximo passo.</span></li></ol><p class="small">As três etapas usam o plano atual. Não é necessário passar de etapa em uma data fixa.</p></div></div><div class="level-card"><span class="level-number">02</span><div><span class="equipment-tag">AINDA NÃO DISPONÍVEL</span><h3>Intermediário</h3><p>Etapas previstas: consolidar técnica, variar resistência e revisar desempenho. A ficha de exercícios e os vídeos precisam de definição e revisão profissional.</p></div></div><div class="level-card"><span class="level-number">03</span><div><span class="equipment-tag">AINDA NÃO DISPONÍVEL</span><h3>Avançado</h3><p>Etapas previstas: controle, força e habilidades específicas. Não há exercícios avançados liberados nesta versão.</p></div></div><details class="progress-review"><summary>O que observar antes de progredir</summary><ul><li>Consigo executar com controle, sem compensar o movimento?</li><li>Completei as repetições previstas com reserva e sem dor?</li><li>Recuperei-me bem entre as sessões?</li><li>Revisei esses registros com meu profissional?</li></ul><p>São pontos para conversar, não uma liberação automática. O calendário e as conquistas não medem prontidão física.</p></details>`;
  $('#equipment-panel').innerHTML = `<h2>Seu espaço. Seu equipamento.</h2><div class="equipment-list">` +
    `<article><h3>Halteres · 2 × 10 kg</h3><p>Use com controle. Se a técnica piorar, troque pela mochila leve ou pelos elásticos. Retire o plástico antes de usar, para o halter não escorregar.</p></article>` +
    `<article><h3>Elásticos tubulares</h3><p>4 tubos (verde, vermelho, preto e azul), 2 alças com mosquetões e uma tira que parece ser de tornozelo. A força de cada cor ainda não foi conferida: veja a tabela na embalagem, no manual ou na alça. Feche os mosquetões até travar e confira tubos e alças antes de cada sessão.</p></article>` +
    `<article><h3>Faixa longa preta</h3><p>Faixa larga em laço (super band), como a do vídeo de rosca de bíceps. Pise no centro com os dois pés. A força dela também não foi conferida.</p></article>` +
    `<article><h3>Corda</h3><p>Nesta base, use só como simulação, com os pés no chão.</p></article>` +
    `<article><h3>Cabo de vassoura</h3><p>Referência de movimento. Não deve sustentar seu peso.</p></article>` +
    `<article><h3>Suportes de flexão · par</h3><p>Apoios em H com espuma, para a flexão no chão. Deixam o punho reto em vez de dobrado. Use no piso firme, sem tapete que escorregue, e confira se não balançam. Com eles dá para descer mais: desça só até a altura confortável de sempre.</p></article>` +
    `<article><h3>Banco reto · a comprar</h3><p>Banco fixo de academia (90 cm ou 1 m; o anúncio diz que suporta 250 kg). Quando chegar, serve de apoio firme para a flexão inclinada e para a mão na remada. É baixo para apoiar o equilíbrio em pé; nesses exercícios, continue na bancada. Antes de usar, confira se está nivelado e não balança.</p></article>` +
    `<article><h3>Cinta lombar</h3><p>Use apenas se indicada pelo seu médico ou fisioterapeuta. Ela não substitui a técnica nem permite aumentar a carga.</p></article>` +
    `</div><p class="small">Itens conferidos por foto do equipamento. Âncora de porta não foi identificada. Bancada fixa e colchonete são apoios sugeridos; sua disponibilidade ainda não foi confirmada.</p>`;
  $('#text-size').onchange = event => {
    state.preferences.textSize = C.TEXT_SIZES.includes(event.target.value) ? event.target.value : 'normal';
    applyText();
    save();
  };
  $('#user-name').oninput = event => {
    state.userName = C.cleanName(event.target.value);
    save();
    renderName();
  };
  $('#go-today').onclick = () => selectDay((new Date().getDay() + 6) % 7);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderTodayNotice();
  });
  renderDesign();
}
