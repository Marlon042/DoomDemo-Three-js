import { Game } from './game.js';

window.game = new Game();

const BOOT_LINES = [
  'DOOM.EXE v2.0 — MEMORIA: 640K OK',
  'DETECTANDO ARQUITECTURA DEMONÍACA...',
  'CARGA DE TEXTURAS [OK]',
  'CARGA DE NIVEL 1: ARENA INFERNAL',
  'INICIALIZANDO ARMAS... PISTOLA [OK]',
  'INICIALIZANDO HUD... [OK]',
  'CONECTANDO TERMINAL DEL INFIERNO... [OK]',
  'LISTO. C:\\DOOM>',
];

const boot = document.getElementById('boot');
const bootText = document.getElementById('bootText');
const menu = document.getElementById('menu');

function finishBoot() {
  boot.classList.add('done');
  setTimeout(() => { boot.style.display = 'none'; }, 700);
  menu.classList.remove('hidden');
}

if (sessionStorage.getItem('doom_booted')) {
  boot.style.display = 'none';
  menu.classList.remove('hidden');
} else {
  sessionStorage.setItem('doom_booted', '1');
  let i = 0;
  const typeLine = () => {
    if (i >= BOOT_LINES.length) {
      setTimeout(finishBoot, 260);
      return;
    }
    bootText.textContent += BOOT_LINES[i] + '\n';
    i++;
    setTimeout(typeLine, 95);
  };
  setTimeout(typeLine, 260);
}

// Glitch CRT aleatorio
const glitch = document.querySelector('.crt-glitch');
setInterval(() => {
  glitch.classList.add('on');
  setTimeout(() => glitch.classList.remove('on'), 130);
}, 2600 + Math.random() * 3200);