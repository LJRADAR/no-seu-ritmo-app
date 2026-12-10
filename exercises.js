/* Identificadores estáveis: preservar para manter o histórico. */
// v4.25: Treino A = peito; Treino B = pernas, costas e braços.
// v4.26: peito com 3 séries (escolha do usuário); força de segunda a sexta, alternando A e B a cada semana.
// v4.28: um treino fixo por dia, escolha do usuário (sem revisão do profissional):
//   A segunda = peito e tríceps; B terça = pernas (frente da coxa); C quarta = costas e bíceps;
//   D quinta = pernas (posteriores); E sexta = ombros. Um abdominal diferente em cada dia, no fim.
//   X = fora dos dias: aquecimento e cardio (corda, escada). Exercício que sai do plano vai para X, para o histórico continuar lendo.
// v4.29: o banco reto chegou. Supino e crucifixo passam do chão para o banco (mesmos ids, para manter o histórico).
// O agachamento búlgaro (3 × até 8, sem peso) segue a orientação do profissional. "seconds": exercício por tempo.
const WORKOUTS = {
  "A": [
    {
      "id": "dumbbell-press",
      "name": "Supino reto com halteres",
      "reps": "3 × 10–12",
      "focus": "Peito e tríceps · halteres, banco reto",
      "video": "tDxKGeY-hjQ",
      "instruction": "Sente na ponta do banco com os halteres apoiados nas coxas e deite devagar, levando-os junto ao peito. Pés firmes no chão, costas e cabeça apoiadas no banco, sem arquear a lombar além da curva natural. Empurre para cima sem travar os cotovelos e desça com controle até os cotovelos ficarem na altura do banco, ou antes, se o ombro incomodar. Para levantar, traga os halteres de volta às coxas antes de sentar.",
      "note": "Treino Mestre · português. No banco, a descida é maior que no chão: comece com carga leve e pare na altura confortável. Se o ombro incomodar, volte a fazer no chão, onde o braço para ao encostar. 10 kg em cada mão só se fizer as repetições com controle e reserva. Banco reto (v4.29).",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "pushup",
      "name": "Flexão de braços",
      "reps": "3 × 5–10",
      "focus": "Peito e tríceps · peso corporal",
      "video": "Gvm5Q29UHbk",
      "instruction": "No chão, com os suportes de flexão para manter o punho reto, ou com as mãos no banco reto (encostado na parede, para não arrastar) ou numa bancada fixa, se precisar de uma versão mais leve. Mantenha o corpo alinhado e desça com controle, só até a altura confortável.",
      "note": "NASM · inglês. A demonstração mostra a versão inclinada; a bancada deve estar firme.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "dumbbell-fly",
      "name": "Crucifixo reto com halteres",
      "reps": "3 × 10–12",
      "focus": "Peito · halteres, banco reto",
      "video": "ZjIKUMtW37c",
      "instruction": "Deitado no banco, como no supino. Braços para cima, palmas uma de frente para a outra e cotovelos levemente dobrados. Abra os braços devagar só até os cotovelos chegarem à altura do banco, sem passar dela, e volte juntando os halteres acima do peito, sem bater um no outro.",
      "note": "Treino Mestre · português. Use carga mais leve que no supino: o braço aberto pesa mais no ombro. No banco, não deixe os braços descerem abaixo da linha do corpo. Se o halter de 10 kg ficar pesado, use a mochila leve ou faça só o elástico. Banco reto (v4.29).",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "band-crossover",
      "name": "Crossover com elástico",
      "reps": "3 × 10–12",
      "focus": "Peito · elástico leve",
      "video": "uRzJdRZLnIs",
      "instruction": "Prenda o elástico num ponto firme na altura do peito, atrás de você (grade, poste ou móvel pesado que não se mexa; nunca na maçaneta). Sem ponto firme, passe o tubo por trás das costas, na altura do peito. Uma alça em cada mão, cotovelos levemente dobrados: junte as mãos à frente do peito e volte devagar.",
      "note": "Fabricio Galli · português. Comece pelo tubo mais leve (confira na tabela do kit) e feche os mosquetões até travar. Confira tubos e alças antes de cada série.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "triceps-overhead",
      "name": "Tríceps francês com halter",
      "reps": "3 × 10–12",
      "focus": "Tríceps · 1 halter",
      "video": "YJ4kGE3eemY",
      "instruction": "Sentado na ponta do banco reto, pés firmes no chão, tronco reto e abdômen firme. Segure um halter com as duas mãos atrás da cabeça, cotovelos apontando para cima. Estenda os braços para cima sem abrir os cotovelos e desça devagar. Não arqueie a lombar.",
      "note": "Leandro Twin · português. Um halter de 10 kg acima da cabeça pode pesar: se a técnica piorar, use a mochila leve. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "triceps-kickback",
      "name": "Tríceps coice com halter",
      "reps": "3 × 10–12 por braço",
      "focus": "Tríceps · halter, apoiado",
      "video": "PyKv23F-fVM",
      "instruction": "Apoie uma mão e o joelho do mesmo lado no banco reto, costas retas. Cotovelo colado ao corpo, na altura do tronco. Estenda o braço para trás até ficar reto e volte devagar, sem mexer o cotovelo. Faça os dois braços antes de marcar a série.",
      "note": "Leandro Twin · português. Costas retas o tempo todo, para proteger a lombar. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "triceps-pushdown",
      "name": "Tríceps com elástico, puxando para baixo",
      "reps": "3 × 10–12",
      "focus": "Tríceps · elástico",
      "video": "Xua6bDZCIF8",
      "instruction": "Prenda o elástico num ponto firme acima da cabeça (grade ou barra firme; nunca na maçaneta). Cotovelos colados ao corpo, empurre as alças para baixo até esticar os braços e volte devagar até a altura do peito.",
      "note": "Treino Certo · português. Comece pelo tubo mais leve e feche os mosquetões até travar. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "curl-up",
      "name": "Abdominal curto (McGill)",
      "reps": "3 × 8",
      "focus": "Abdômen superior · sem forçar a coluna",
      "video": "FnVQS84F-bA",
      "instruction": "Deite de costas, uma perna dobrada e a outra esticada, mãos embaixo da lombar para manter a curva natural. Contraia o abdômen e tire só a cabeça e os ombros do chão, sem dobrar o pescoço. Segure 8 segundos e desça. Na metade das repetições, troque a perna dobrada.",
      "note": "Cloud Gym · português (sem narração detalhada). Versão de abdominal feita para quem tem dor ou hérnia na lombar: o tronco não enrola. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    }
  ],
  "B": [
    {
      "id": "squat",
      "name": "Agachamento com cabo",
      "reps": "3 × 8–12",
      "focus": "Pernas · peso corporal",
      "video": "Zugp_0jVvY0",
      "instruction": "Pés firmes, calcanhares no chão. Desça devagar até uma altura confortável. O cabo à frente é só referência; não apoie seu peso nele.",
      "note": "Rafael Cachorari · português. Referência de agachamento livre. Faça sem carga, com o cabo apenas como referência de equilíbrio.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "split-squat",
      "name": "Agachamento búlgaro",
      "reps": "3 × até 8 por perna",
      "focus": "Pernas e glúteos · banco reto, sem peso",
      "video": "M0P1XrGQ7XU",
      "instruction": "Sem peso. Pé de trás apoiado no banco reto; confira antes se ele não arrasta. Se ficar alto demais para o quadril, use um apoio mais baixo e firme que não deslize. Se precisar, segure numa bancada ou parede para o equilíbrio. Desça devagar, só até uma altura confortável e sem dor, com o tronco firme. Faça as duas pernas antes de marcar a série.",
      "note": "Ana Sensolo · português. Orientação do seu profissional (06/12/2026): sem peso, 3 séries de até 8 repetições no começo. Faça sem carga, mesmo que o vídeo mostre halteres.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "knee-extension",
      "name": "Extensão de joelho com elástico",
      "reps": "3 × 10–12 por perna",
      "focus": "Frente da coxa · elástico",
      "video": "LQjD_HhBZZs",
      "instruction": "Sentado numa cadeira firme, costas apoiadas. Prenda o elástico no tornozelo e no pé da cadeira, atrás. Estenda o joelho até a perna ficar reta e volte devagar. Faça as duas pernas antes de marcar a série.",
      "note": "Lifestyle App · português. Confira se a cadeira não arrasta com a força do elástico. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "step-up",
      "name": "Subida no degrau",
      "reps": "3 × 10 por perna",
      "focus": "Frente da coxa e glúteos · escada",
      "video": "9LBlAgBjDKM",
      "instruction": "Use o primeiro degrau da escada, segurando no corrimão. Suba apoiando o pé inteiro no degrau e empurrando com o calcanhar; desça devagar com a mesma perna. Faça as 10 de uma perna e depois a outra.",
      "note": "Treinador Morin · português. Sem peso. Um degrau baixo é suficiente. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "dead-bug",
      "name": "Dead bug",
      "reps": "3 × 8 por lado",
      "focus": "Abdômen inferior · sem forçar a coluna",
      "video": "0loS0bRNqfs",
      "instruction": "Deite de costas, braços apontando para o teto, quadril e joelhos dobrados em 90°. A lombar fica encostada no chão o tempo todo. Estenda devagar um braço para trás e a perna oposta para a frente, sem encostar no chão, e volte. Alterne os lados.",
      "note": "Treinadora Sarah Castro · português. Se a lombar sair do chão, estenda menos a perna. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    }
  ],
  "C": [
    {
      "id": "row",
      "name": "Remada unilateral apoiada",
      "reps": "3 × 8–12 por braço",
      "focus": "Costas · halter ou mochila leve",
      "video": "pCceSg5mWD8",
      "instruction": "Apoie a mão e o joelho do mesmo lado no banco reto, costas retas e paralelas ao chão; o outro pé fica firme no chão. Puxe o peso em direção ao quadril, sem girar o tronco. Complete os dois braços antes de marcar a série.",
      "note": "Lauret Training · português. 10 kg só se conseguir oito repetições com controle e reserva; caso contrário, use carga menor.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "band-row",
      "name": "Remada com elástico em pé",
      "reps": "3 × 10–12",
      "focus": "Costas · elástico",
      "video": "WBrgH8kx7ZM",
      "instruction": "Prenda o elástico num ponto firme à sua frente, na altura do peito (nunca na maçaneta). Afaste-se até o elástico esticar, joelhos levemente dobrados e tronco firme. Puxe as alças até a lateral do corpo, juntando as escápulas, e volte devagar.",
      "note": "WINZ Personal · português. O tronco fica parado: quem puxa são as costas. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "band-pulldown",
      "name": "Puxada com elástico",
      "reps": "3 × 10–12",
      "focus": "Costas · elástico preso no alto",
      "video": "fprA5prKcXA",
      "instruction": "Prenda o elástico num ponto firme acima da cabeça. De joelhos ou em pé, braços esticados para cima, puxe as alças até a altura do peito, levando os cotovelos para baixo e para trás. Volte devagar.",
      "note": "Lifestyle App · português. Confira se o ponto alto aguenta a força antes da primeira série. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "pullover",
      "name": "Pullover com halter no chão",
      "reps": "3 × 10–12",
      "focus": "Costas e peito · 1 halter, no chão",
      "video": "ieFKuQAGYIA",
      "instruction": "Deite no chão, joelhos dobrados e pés apoiados. Segure um halter com as duas mãos acima do peito, cotovelos levemente dobrados. Leve o halter para trás da cabeça devagar, só até onde a lombar não arqueia, e volte.",
      "note": "The Active Life · português. Movimento curto e controlado; não precisa encostar o halter no chão. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "curl",
      "name": "Rosca de bíceps com elástico",
      "reps": "3 × 10–12",
      "focus": "Bíceps · elástico leve",
      "video": "eBJr7e7OJoc",
      "instruction": "Elástico firme sob os pés, cotovelos junto ao corpo. Dobre os braços sem embalar o tronco; controle a volta.",
      "note": "Matheus Nascimento - Emagrecimento Feminino · português. O vídeo usa uma super band, igual à sua faixa longa preta: pise no centro com os dois pés. Se preferir o kit tubular, use as alças e feche os mosquetões até travar. Mantenha duas séries e reserva de repetições.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "hammer-curl",
      "name": "Rosca martelo com halteres",
      "reps": "3 × 10–12",
      "focus": "Bíceps e antebraço · halteres",
      "video": "0qkQy8V2FC0",
      "instruction": "Em pé, um halter em cada mão, palmas viradas para o corpo. Cotovelos colados, dobre os braços sem embalar o tronco e desça devagar.",
      "note": "Leandro Twin · português. Se os 10 kg embalarem o corpo, faça um braço de cada vez. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "concentration-curl",
      "name": "Rosca concentrada",
      "reps": "3 × 10–12 por braço",
      "focus": "Bíceps · 1 halter, sentado",
      "video": "EEpvOQAAtRo",
      "instruction": "Sentado no banco reto, pernas afastadas, cotovelo apoiado na parte de dentro da coxa. Dobre o braço levando o halter ao ombro e desça devagar até quase esticar. Faça os dois braços antes de marcar a série.",
      "note": "Leandro Twin · português. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "side-plank",
      "name": "Prancha lateral com joelhos apoiados",
      "reps": "3 × 20 s por lado",
      "focus": "Oblíquos (lateral do abdômen)",
      "video": "0kujan6jlAc",
      "instruction": "Deite de lado, apoiado no antebraço (cotovelo embaixo do ombro) e nos joelhos dobrados. Suba o quadril até o corpo ficar reto dos joelhos à cabeça e segure. Faça os dois lados antes de marcar a série.",
      "note": "Suporte Saúde · português. Respire normalmente durante a prancha. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body",
      "seconds": 20
    }
  ],
  "D": [
    {
      "id": "bridge",
      "name": "Ponte de glúteos",
      "reps": "3 × 10–15",
      "focus": "Glúteos · colchonete",
      "video": "3kQfcIUXI28",
      "instruction": "Deite com joelhos dobrados e pés apoiados. Eleve o quadril sem arquear a lombar; retorne devagar.",
      "note": "RUH Bath / NHS · inglês. Use apenas a versão com os DOIS pés apoiados; não avance para uma perna.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "elevated-bridge",
      "name": "Ponte com os pés no degrau",
      "reps": "3 × 10–12",
      "focus": "Glúteos e posterior da coxa · degrau",
      "video": "ku0U3oEnWH0",
      "instruction": "Deite com os dois pés apoiados no primeiro degrau da escada (ou na lateral do banco reto, se a altura ficar confortável), joelhos dobrados. Suba o quadril sem arquear a lombar, aperte o glúteo e desça devagar.",
      "note": "Bruno Treinador · português. Sempre com os dois pés. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "band-leg-curl",
      "name": "Flexão de joelho com elástico, deitado",
      "reps": "3 × 10–12 por perna",
      "focus": "Posterior da coxa · elástico",
      "video": "p2QpoF5TNbw",
      "instruction": "Deite de bruços. Prenda o elástico no tornozelo e num ponto firme e baixo à frente dos pés (pé de um móvel pesado). Dobre o joelho trazendo o calcanhar em direção ao glúteo e volte devagar, com o quadril encostado no chão. Faça as duas pernas antes de marcar a série.",
      "note": "Cloud Gym · português. Comece pelo tubo mais leve. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "hip-abduction",
      "name": "Elevação lateral da perna",
      "reps": "3 × 10 por lado",
      "focus": "Quadril · apoio fixo",
      "video": "apu4gRKY0fY",
      "instruction": "Mão numa bancada fixa, tronco ereto. Abra uma perna pouco para o lado, sem inclinar o corpo. Faça os dois lados antes de marcar a série.",
      "note": "RUH Bath / NHS · inglês. Nesta fase, faça sem elástico e sem peso.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "calf",
      "name": "Elevação de panturrilhas",
      "reps": "3 × 12–15",
      "focus": "Panturrilhas · apoio fixo",
      "video": "qmihweq30nA",
      "instruction": "Segure numa bancada fixa. Eleve os dois calcanhares e desça com controle, mantendo os pés no chão entre repetições.",
      "note": "Kar Weng · inglês. Use os dois pés e apoio estável.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "bird-dog",
      "name": "Perdigueiro",
      "reps": "3 × 8 por lado",
      "focus": "Lombar e estabilizadores",
      "video": "p6czwaejDY8",
      "instruction": "De quatro apoios, mãos embaixo dos ombros e joelhos embaixo do quadril. Estenda um braço à frente e a perna oposta para trás até a linha do corpo, sem girar o quadril. Segure 2 segundos e volte. Alterne os lados.",
      "note": "Junior Santé · português. Movimento lento; o tronco não balança. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body"
    }
  ],
  "E": [
    {
      "id": "lateral-raise",
      "name": "Elevação lateral com elástico",
      "reps": "3 × 10–12",
      "focus": "Ombros · elástico leve",
      "video": "BF4pT6qWJZA",
      "instruction": "Pise no elástico conforme o manual do kit. Eleve os braços até, no máximo, a altura dos ombros e desça devagar.",
      "note": "Danilo Amorim · português. O vídeo usa elástico tubular com pegadores, como o seu kit: comece pelo tubo mais leve (confira na tabela do kit). Mantenha as duas séries do app, sem ir à falha.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "front-raise",
      "name": "Elevação frontal com halter",
      "reps": "3 × 10–12",
      "focus": "Ombro (frente) · halter",
      "video": "NxSuojHZa8k",
      "instruction": "Em pé, joelhos levemente dobrados e abdômen firme. Eleve o halter à frente até a altura dos ombros, braço quase reto, e desça devagar, sem jogar o tronco para trás.",
      "note": "Leandro Twin · português. Se 10 kg em cada mão for pesado, segure um halter com as duas mãos. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "weight"
    },
    {
      "id": "band-reverse-fly",
      "name": "Crucifixo invertido com elástico",
      "reps": "3 × 10–12",
      "focus": "Ombro (parte de trás) e costas altas · elástico",
      "video": "V2Vo0UIlFEE",
      "instruction": "Em pé, segure o elástico à frente do peito com os braços esticados. Abra os braços para os lados, juntando as escápulas, até o elástico encostar no peito, e volte devagar.",
      "note": "Matheus Nascimento · português. Comece pelo tubo mais leve. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "band"
    },
    {
      "id": "plank",
      "name": "Prancha com joelhos apoiados",
      "reps": "3 × 20 s",
      "focus": "Abdômen e core inteiro",
      "video": "mUdVjQatAbo",
      "instruction": "Apoie os antebraços (cotovelos embaixo dos ombros) e os joelhos. Corpo reto dos joelhos à cabeça, abdômen firme, sem deixar o quadril cair. Segure e respire normalmente.",
      "note": "For Health · português. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 3,
      "start": 0,
      "equipment": "body",
      "seconds": 20
    }
  ],
  "X": [
    {
      "id": "march",
      "name": "Elevação alternada dos joelhos",
      "reps": "2 × 8 por lado",
      "focus": "Abdômen e equilíbrio · cabo",
      "video": "oeBQGTG-HME",
      "instruction": "Eleve um joelho de cada vez até uma altura confortável, sem inclinar ou torcer o tronco. Cabo como referência; bancada para apoio firme.",
      "note": "VNA Health Group · inglês. A demonstração usa apoio fixo, uma alternativa mais estável ao cabo. Desde a v4.28, fica como aquecimento.",
      "series": 2,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "jump-rope",
      "name": "Pular corda",
      "reps": "até 10 min",
      "focus": "Cardio · corda",
      "video": "bB2BMeZTygg",
      "instruction": "Em blocos: 30 segundos pulando e 30 segundos parado, até 10 minutos. Pulos baixos, na ponta dos pés, joelhos levemente dobrados, de tênis e em piso que amorteça (borracha ou madeira, nunca cimento). Se a lombar doer, pare e troque pela escada.",
      "note": "PedroFelipeFit · português. Cardio do fim do treino na terça e na quinta. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 1,
      "start": 0,
      "equipment": "body"
    },
    {
      "id": "stairs",
      "name": "Subir e descer escada",
      "reps": "até 10 min",
      "focus": "Cardio · escada",
      "video": "5JHrs8G6_sc",
      "instruction": "Até 10 minutos subindo e descendo a escada em ritmo confortável, segurando no corrimão. Pise com o pé inteiro no degrau. Pare com tontura, dor no peito ou falta de ar forte.",
      "note": "Aurélio Alfieri · português. Cardio do fim do treino na segunda, na quarta e na sexta. Escolha sua (v4.28), ainda sem revisão do profissional.",
      "series": 1,
      "start": 0,
      "equipment": "body"
    }
  ]
};
if (typeof module !== "undefined") module.exports = WORKOUTS;
