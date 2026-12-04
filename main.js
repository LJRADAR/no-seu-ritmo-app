// Ponto de entrada (v4.14). Os arquivos da interface são módulos ES: cada um declara o que usa (import)
// e o que oferece (export), sem variáveis globais compartilhadas. Cada módulo só define funções ao ser
// carregado; eventos e a primeira pintura ficam em init(), chamado aqui uma vez, sempre nesta ordem.
// core.js e exercises.js são carregados antes, como scripts clássicos, e publicam TrainingCore.
import {init as initNotices} from './notices.js';
import {init as initStore} from './store.js';
import {init as initTimer} from './timer.js';
import {init as initVideo} from './video.js';
import {init as initDom} from './dom.js';
import {init as initApp} from './app.js';
import {init as initExperience} from './experience.js';
import {init as initDesign} from './design.js';
import {init as initProtect} from './protect.js';
import {init as initAwake} from './awake.js';
import {init as initOffline} from './offline.js';
import {init as initReport} from './report.js';
import {init as initWorkout} from './workout.js';
import {init as initWelcome} from './welcome.js';
import {init as initEvolution} from './evolution.js';
import {init as initRoutine} from './routine.js';

for (const init of [initDom, initNotices, initStore, initTimer, initVideo, initApp, initExperience, initDesign, initProtect, initAwake, initOffline, initReport, initWorkout, initWelcome, initEvolution, initRoutine]) init();
