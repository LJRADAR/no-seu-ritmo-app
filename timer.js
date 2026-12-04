// Cronômetro flutuante, som e aviso falado (v4.15; voz na v4.16).
import {$} from './dom.js';
import {C, save, state} from './store.js';
import {notify} from './notices.js';

let audioContext = null;
export const timer = new C.Timer();
export async function unlockAudio() {
  primeVoice();
  if (!state.sound) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('Som indisponível');
    audioContext ||= new Audio();
    await audioContext.resume();
  } catch { notify('O som não está disponível neste navegador. O aviso visual continua ativo.'); }
}
export function beep() {
  if (!state.sound || audioContext?.state !== 'running') return;
  try {
    const tone = audioContext.createOscillator(), volume = audioContext.createGain();
    tone.frequency.value = 700;
    volume.gain.setValueAtTime(0.08, audioContext.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.25);
    tone.connect(volume); volume.connect(audioContext.destination);
    tone.start(); tone.stop(audioContext.currentTime + 0.25);
    tone.onended = () => { tone.disconnect(); volume.disconnect(); };
  } catch { /* Visual/live-region completion is always available. */ }
}
// v4.16 · Aviso falado, opcional e desligado por padrão. Usa a voz do próprio aparelho (funciona sem internet).
// No iPhone a fala só é liberada depois de um toque; primeVoice() roda dentro desses toques.
export function canSpeak() {
  return typeof window.speechSynthesis?.speak === 'function' && typeof window.SpeechSynthesisUtterance === 'function';
}
let voicePrimed = false;
function primeVoice() {
  if (voicePrimed || !state.preferences.voice || !canSpeak()) return;
  try {
    const silent = new SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    speechSynthesis.speak(silent);
    voicePrimed = true;
  } catch { /* sem voz: o som e o aviso na tela continuam */ }
}
export function speak(text) {
  if (!state.preferences.voice || !canSpeak()) return;
  try {
    const phrase = new SpeechSynthesisUtterance(text);
    phrase.lang = 'pt-BR';
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang === 'pt-BR') || voices.find(v => /^pt/i.test(v.lang));
    if (voice) phrase.voice = voice;
    speechSynthesis.cancel();
    speechSynthesis.speak(phrase);
  } catch { /* sem voz: o som e o aviso na tela continuam */ }
}
function paintTimer() {
  $('#clock').textContent = `${String(Math.floor(timer.remaining / 60)).padStart(2, '0')}:${String(timer.remaining % 60).padStart(2, '0')}`;
  $('#timerlabel').textContent = timer.remaining === 0 ? `${timer.label} concluído` : timer.label;
  $('#pause').textContent = timer.remaining === 0 ? 'Repetir' : timer.running ? 'Pausar' : 'Continuar';
}
export function startTimer(seconds, label) {
  unlockAudio();
  timer.start(seconds, label || (seconds === 75 ? 'Descanso' : seconds === 300 ? 'Aquecimento' : 'Cardio'));
  $('#timer').hidden = false;
  $('#timer-announcement').textContent = '';
  paintTimer();
}
function tick() {
  if (timer.tick()) {
    $('#timer-announcement').textContent = `${timer.label}: tempo concluído.`;
    beep();
    speak(`${timer.label}: tempo concluído.`);
    try { navigator.vibrate?.(200); } catch {}
  }
  paintTimer();
}

// Inicialização: eventos e primeira pintura. Chamado uma vez por main.js, na ordem dos módulos.
export function init() {
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', tick);
  $('#pause').onclick = () => {
    unlockAudio();
    if (timer.remaining === 0) {
      timer.repeat();
      $('#timer-announcement').textContent = '';
    } else if (timer.running) timer.pause();
    else timer.resume();
    paintTimer();
  };
  $('#dismiss').onclick = () => { timer.running = false; $('#timer').hidden = true; };
  $('#sound').onchange = async event => { state.sound = event.target.checked; save(); await unlockAudio(); beep(); };
}
