/* Identificadores estáveis: preservar para manter o histórico. */
// v4.25: Treino A = peito; Treino B = pernas, costas e braços.
// v4.26: peito com 3 séries (escolha do usuário); força de segunda a sexta, alternando A e B a cada semana.
const WORKOUTS = {
  "A": [
    {
      "id": "dumbbell-press",
      "name": "Supino com halteres no chão",
      "reps": "3 × 10–12",
      "focus": "Peito e tríceps · halteres, no chão",
      "video": "JHrTzJFHeqw",
      "instruction": "Deite no chão ou no colchonete, joelhos dobrados e pés apoiados. Para começar, sente-se com os halteres nas coxas e deite devagar, levando-os junto ao peito. Empurre para cima sem travar os cotovelos e desça com controle até os braços encostarem no chão. Para levantar, leve os halteres de volta às coxas antes de sentar.",
      "note": "Ramirez Treinador · português. No chão, a descida para nos braços, o que protege o ombro. Comece com carga leve: 10 kg em cada mão só se fizer as repetições com controle e reserva. Quando o banco reto chegar, atualizamos a instrução.",
      "series": 3,
      "start": 0
    },
    {
      "id": "pushup",
      "name": "Flexão de braços",
      "reps": "3 × 5–10",
      "focus": "Peito e tríceps · peso corporal",
      "video": "Gvm5Q29UHbk",
      "instruction": "No chão, com os suportes de flexão para manter o punho reto, ou com as mãos no banco reto ou numa bancada fixa, se precisar de uma versão mais leve. Mantenha o corpo alinhado e desça com controle, só até a altura confortável.",
      "note": "NASM · inglês. A demonstração mostra a versão inclinada; a bancada deve estar firme.",
      "series": 3,
      "start": 0
    },
    {
      "id": "dumbbell-fly",
      "name": "Crucifixo com halteres no chão",
      "reps": "3 × 10–12",
      "focus": "Peito · halteres, no chão",
      "video": "9VblekaxkSM",
      "instruction": "Deitado no chão, como no supino. Braços para cima, palmas uma de frente para a outra e cotovelos levemente dobrados. Abra os braços devagar até os cotovelos tocarem o chão e volte juntando os halteres acima do peito, sem bater um no outro.",
      "note": "Ramirez Treinador · português. Use carga mais leve que no supino: o braço aberto pesa mais no ombro. Se o halter de 10 kg ficar pesado, use a mochila leve ou faça só o elástico.",
      "series": 3,
      "start": 0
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
      "start": 0
    }
  ],
  "B": [
    {
      "id": "squat",
      "name": "Agachamento com cabo",
      "reps": "2 × 8–12",
      "focus": "Pernas · peso corporal",
      "video": "Zugp_0jVvY0",
      "instruction": "Pés firmes, calcanhares no chão. Desça devagar até uma altura confortável. O cabo à frente é só referência; não apoie seu peso nele.",
      "note": "Rafael Cachorari · português. Referência de agachamento livre. Faça sem carga, com o cabo apenas como referência de equilíbrio.",
      "series": 2,
      "start": 0
    },
    {
      "id": "split-squat",
      "name": "Agachamento búlgaro",
      "reps": "3 × até 8 por perna",
      "focus": "Pernas e glúteos · banco reto, sem peso",
      "video": "M0P1XrGQ7XU",
      "instruction": "Sem peso. Pé de trás apoiado no banco reto; até ele chegar, use um apoio baixo e firme que não deslize. Se precisar, segure numa bancada ou parede para o equilíbrio. Desça devagar, só até uma altura confortável e sem dor, com o tronco firme. Faça as duas pernas antes de marcar a série.",
      "note": "Ana Sensolo · português. Orientação do seu profissional (06/12/2026): sem peso, 3 séries de até 8 repetições no começo. Faça sem carga, mesmo que o vídeo mostre halteres.",
      "series": 3,
      "start": 0
    },
    {
      "id": "bridge",
      "name": "Ponte de glúteos",
      "reps": "2 × 10–15",
      "focus": "Glúteos · colchonete",
      "video": "3kQfcIUXI28",
      "instruction": "Deite com joelhos dobrados e pés apoiados. Eleve o quadril sem arquear a lombar; retorne devagar.",
      "note": "RUH Bath / NHS · inglês. Use apenas a versão com os DOIS pés apoiados; não avance para uma perna.",
      "series": 2,
      "start": 0
    },
    {
      "id": "hip-abduction",
      "name": "Elevação lateral da perna",
      "reps": "2 × 10 por lado",
      "focus": "Quadril · apoio fixo",
      "video": "apu4gRKY0fY",
      "instruction": "Mão numa bancada fixa, tronco ereto. Abra uma perna pouco para o lado, sem inclinar o corpo. Faça os dois lados antes de marcar a série.",
      "note": "RUH Bath / NHS · inglês. Nesta fase, faça sem elástico e sem peso.",
      "series": 2,
      "start": 0
    },
    {
      "id": "calf",
      "name": "Elevação de panturrilhas",
      "reps": "2 × 12–15",
      "focus": "Panturrilhas · apoio fixo",
      "video": "qmihweq30nA",
      "instruction": "Segure numa bancada fixa. Eleve os dois calcanhares e desça com controle, mantendo os pés no chão entre repetições.",
      "note": "Kar Weng · inglês. Use os dois pés e apoio estável.",
      "series": 2,
      "start": 0
    },
    {
      "id": "march",
      "name": "Elevação alternada dos joelhos",
      "reps": "2 × 8 por lado",
      "focus": "Abdômen e equilíbrio · cabo",
      "video": "oeBQGTG-HME",
      "instruction": "Eleve um joelho de cada vez até uma altura confortável, sem inclinar ou torcer o tronco. Cabo como referência; bancada para apoio firme.",
      "note": "VNA Health Group · inglês. A demonstração usa apoio fixo, uma alternativa mais estável ao cabo.",
      "series": 2,
      "start": 0
    },
    {
      "id": "row",
      "name": "Remada unilateral apoiada",
      "reps": "2 × 8–12 por braço",
      "focus": "Costas · halter ou mochila leve",
      "video": "pCceSg5mWD8",
      "instruction": "Apoie uma mão numa bancada firme ou no banco reto. Puxe o peso em direção ao quadril, sem girar o tronco. Complete os dois braços antes de marcar a série.",
      "note": "Lauret Training · português. 10 kg só se conseguir oito repetições com controle e reserva; caso contrário, use carga menor.",
      "series": 2,
      "start": 0
    },
    {
      "id": "lateral-raise",
      "name": "Elevação lateral com elástico",
      "reps": "2 × 10–12",
      "focus": "Ombros · elástico leve",
      "video": "BF4pT6qWJZA",
      "instruction": "Pise no elástico conforme o manual do kit. Eleve os braços até, no máximo, a altura dos ombros e desça devagar.",
      "note": "Danilo Amorim · português. O vídeo usa elástico tubular com pegadores, como o seu kit: comece pelo tubo mais leve (confira na tabela do kit). Mantenha as duas séries do app, sem ir à falha.",
      "series": 2,
      "start": 0
    },
    {
      "id": "curl",
      "name": "Rosca de bíceps com elástico",
      "reps": "2 × 10–12",
      "focus": "Bíceps · elástico leve",
      "video": "eBJr7e7OJoc",
      "instruction": "Elástico firme sob os pés, cotovelos junto ao corpo. Dobre os braços sem embalar o tronco; controle a volta.",
      "note": "Matheus Nascimento - Emagrecimento Feminino · português. O vídeo usa uma super band, igual à sua faixa longa preta: pise no centro com os dois pés. Se preferir o kit tubular, use as alças e feche os mosquetões até travar. Mantenha duas séries e reserva de repetições.",
      "series": 2,
      "start": 0
    }
  ]
};
if (typeof module !== "undefined") module.exports = WORKOUTS;
