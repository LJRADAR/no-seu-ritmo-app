import {$, DAYS} from './dom.js';
import {C, currentList, save, state} from './store.js';
import {selectDay} from './app.js';

// v4.26 · Sábado e domingo: descanso (força de segunda a sexta).
const RECOVERY_DAYS = {
  5: {
    title: 'Um tempo para você',
    subtitle: 'Sábado · descanso · sem meta de minutos',
    text: 'Hoje é dia de descanso. Se tiver vontade, uma caminhada leve e curta também vale; se estiver cansado, descanse. Sem séries de força.',
    seconds: 0
  },
  6: {
    title: 'Recuperar também conta',
    subtitle: 'Domingo · descanso · sem meta de minutos',
    text: 'Hoje não há treino obrigatório. Aproveite para descansar, revisar como se sentiu e preparar seu espaço para a próxima semana.',
    seconds: 0
  }
};

// v4.28 · Um treino fixo por dia (escolha do usuário). O cardio do fim muda com o dia: escada na segunda,
// quarta e sexta; corda (pulando de verdade) na terça e na quinta.
const TITLES = {A: 'Peito e tríceps', B: 'Pernas · frente da coxa', C: 'Costas e bíceps', D: 'Pernas · posteriores', E: 'Ombros'};
const workoutTitle = letter => TITLES[letter] || '';
const cardioFor = day => day === 1 || day === 3 ? 'jump-rope' : 'stairs';
const CARDIO = {
  stairs: {step: 'min · escada', label: 'Cardio · escada', text: 'Cardio: até 10 minutos subindo e descendo a escada, em ritmo confortável e segurando no corrimão. Pode dividir em blocos menores e encerrar antes se precisar.'},
  'jump-rope': {step: 'min · corda', label: 'Cardio · corda', text: 'Cardio: pular corda até 10 minutos, em blocos de 30 segundos pulando e 30 parado. Pulos baixos, de tênis, em piso que amorteça. Se a lombar doer, pare e troque pela escada.'}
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
  renderCardio(state.selection.day);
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
  const recovery = day >= C.STRENGTH_DAYS;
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
    $('#recovery-panel').innerHTML = `<div class="recovery-mark" aria-hidden="true">${day===6?'☼':'◯'}</div><h2>${day===6?'Uma pausa faz parte.':'Descansar também é treino.'}</h2><p>${p.text}</p>${p.seconds?`<div class="backup-actions"><button data-timer="${p.seconds}" data-label="Movimento leve">Cronometrar 10 min</button><button data-video="march">Ver marcha em casa</button></div>`:''}<p class="small">Registrar este dia não adiciona um treino de força às suas metas.</p>`;
  } else {
    const letter = C.letter(day, week);
    $('#title').textContent = workoutTitle(letter);
    const when = day === (now.getDay() + 6) % 7 ? 'HOJE' : DAYS[day].toUpperCase();
    $('#type').textContent = `${when} · TREINO ${letter}`;
    // v4.25 · Estimativa aproximada: 20 min de aquecimento, cardio e desaceleração, mais cerca de 2 min por série
    // (execução e descanso). Arredondada em faixas de 10 min; não é meta.
    const sets = C.validSetKeys(day, week).length, low = Math.floor((20 + sets * 2) / 5) * 5, setsLow = Math.floor(sets * 2 / 5) * 5;
    $('#subtitle').textContent = `${currentList().length} exercícios · ${sets} séries · ${low}–${low + 10} min`;
    $('#plan-minutes').textContent = `${low}–${low + 10} MIN`;
    $('#sets-minutes').textContent = `${setsLow}–${setsLow + 10}`;
  }
  renderLevelProgress();
}

// v4.27 · Quantos treinos do Iniciante já foram registrados. Ao completar, sugere conversar com o profissional; não muda o plano.
export function renderLevelProgress() {
  const box = $('#level-progress');
  if (!box) return;
  const p = C.levelProgress(state);
  box.textContent = p.finished
    ? `Você registrou os ${p.target} treinos do ${p.level.name}. Leve seus registros ao profissional. O ${p.next.name} abre quando a ficha dele chegar; até lá, continue no ${p.level.name}.`
    : `${p.done} de ${p.target} treinos registrados (2 semanas, de segunda a sexta).`;
}

function renderName(hour = new Date().getHours()) {
  const name = C.displayName(state);
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  $('#greeting').textContent = name ? `${greeting}, ${name}.` : `${greeting}!`;
  document.title = name ? `No Seu Ritmo · ${name}` : 'No Seu Ritmo';
  // Não sobrescreve o campo enquanto a pessoa digita nele.
  if (document.activeElement !== $('#user-name')) $('#user-name').value = state.userName || '';
}

function renderCardio(day) {
  const id = cardioFor(day), c = CARDIO[id];
  $('#cardio').textContent = c.text;
  const step = document.querySelector('.steps [data-timer="600"]');
  if (step) { step.dataset.label = c.label; step.querySelector('span').textContent = c.step; }
  document.querySelectorAll('[data-cardio-video]').forEach(button => { button.dataset.video = id; });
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
  // v4.27 · Caminho de níveis: Iniciante (2 semanas) → Intermediário (3) → Avançado (4, com 3 trocas de exercícios) → Super.
  // Só o Iniciante tem ficha. Os outros ficam bloqueados até a ficha vir do profissional; a passagem é sempre confirmada pela pessoa.
  $('#level-path').innerHTML = `<p class="eyebrow">SEU CAMINHO</p><h2>Uma base forte.<br>Um passo de cada vez.</h2><p>Seu plano disponível é o <strong>Iniciante · Base</strong>. O caminho abaixo foi pensado por você; as fichas dos próximos níveis vêm do seu profissional. Nada muda sozinho: ao fim de cada nível, você decide passar, depois de conversar com ele.</p>`
    + `<div class="level-card current"><span class="level-number">01</span><div><span class="equipment-tag">PLANO ATUAL · 2 SEMANAS</span><h3>Iniciante</h3><p id="level-progress" role="status"></p><ol class="level-steps"><li><b>1.1 · Técnica</b><span>Conhecer os movimentos, os apoios e uma amplitude confortável.</span></li><li><b>1.2 · Regularidade</b><span>Registrar séries e repetições, respeitar os intervalos e observar a recuperação.</span></li><li><b>1.3 · Revisão da base</b><span>Levar seus registros ao profissional e revisar o próximo passo.</span></li></ol></div></div>`
    + `<div class="level-card"><span class="level-number">02</span><div><span class="equipment-tag">AGUARDANDO A FICHA · 3 SEMANAS</span><h3>Intermediário</h3><p>Exercícios, séries e vídeos virão do seu profissional. Até lá, este nível fica bloqueado.</p></div></div>`
    + `<div class="level-card"><span class="level-number">03</span><div><span class="equipment-tag">AGUARDANDO A FICHA · 4 SEMANAS</span><h3>Avançado</h3><p>Os exercícios mudam 3 vezes ao longo das 4 semanas. As fichas de cada troca, e quando trocar, virão do seu profissional.</p></div></div>`
    + `<div class="level-card"><span class="level-number">04</span><div><span class="equipment-tag">AGUARDANDO A FICHA</span><h3>Super</h3><p>O nível máximo. Duração e ficha ainda a definir com o seu profissional.</p></div></div>`
    + `<details class="progress-review"><summary>O que observar antes de passar de nível</summary><ul><li>Consigo executar com controle, sem compensar o movimento?</li><li>Completei as repetições previstas com reserva e sem dor?</li><li>Recuperei-me bem entre as sessões?</li><li>Revisei esses registros com meu profissional?</li></ul><p>São pontos para conversar, não uma liberação automática. O calendário e as conquistas não medem prontidão física.</p></details>`;
  $('#equipment-panel').innerHTML = `<h2>Seu espaço. Seu equipamento.</h2><div class="equipment-list">` +
    `<article><h3>Halteres · 2 × 10 kg</h3><p>Use com controle. Se a técnica piorar, troque pela mochila leve ou pelos elásticos. Retire o plástico antes de usar, para o halter não escorregar.</p></article>` +
    `<article><h3>Elásticos tubulares</h3><p>4 tubos (verde, vermelho, preto e azul), 2 alças com mosquetões e uma tira que parece ser de tornozelo. A força de cada cor ainda não foi conferida: veja a tabela na embalagem, no manual ou na alça. Feche os mosquetões até travar e confira tubos e alças antes de cada sessão.</p></article>` +
    `<article><h3>Faixa longa preta</h3><p>Faixa larga em laço (super band), como a do vídeo de rosca de bíceps. Pise no centro com os dois pés. A força dela também não foi conferida.</p></article>` +
    `<article><h3>Corda</h3><p>Para pular de verdade, no cardio de terça e quinta (sua escolha, ainda sem revisão do profissional). Pulos baixos, de tênis, em piso que amorteça. Se a lombar doer, troque pela escada.</p></article>` +
    `<article><h3>Escada</h3><p>Cardio de segunda, quarta e sexta, e o degrau da subida e da ponte com pés elevados. Segure no corrimão e pise com o pé inteiro.</p></article>` +
    `<article><h3>Cabo de vassoura</h3><p>Referência de movimento. Não deve sustentar seu peso.</p></article>` +
    `<article><h3>Suportes de flexão · par</h3><p>Apoios em H com espuma, para a flexão no chão. Deixam o punho reto em vez de dobrado. Use no piso firme, sem tapete que escorregue, e confira se não balançam. Com eles dá para descer mais: desça só até a altura confortável de sempre.</p></article>` +
    `<article><h3>Banco reto</h3><p>Banco fixo de academia (o anúncio diz que suporta 250 kg). Usado no supino e no crucifixo, no tríceps francês e na rosca concentrada (sentado), no apoio da remada e do tríceps coice, e no pé de trás do agachamento búlgaro. Antes de cada treino, confira se está nivelado e não balança; em piso liso, encoste na parede. É baixo para apoiar o equilíbrio em pé; nesses exercícios, continue na bancada.</p></article>` +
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
