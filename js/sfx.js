export class Sfx {
  constructor() { this.ctx = null; }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  shoot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.12, this.ctx.sampleRate);
    const data = len.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = len;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.35, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(gain).connect(this.ctx.destination);
    o.connect(og).connect(this.ctx.destination);
    src.start(t); o.start(t); o.stop(t + 0.13); src.stop(t + 0.13);
  }

  hit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(300, t + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.1);
  }

  die() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    try {
      const t = this.ctx.currentTime;
      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.001, t);
      master.gain.exponentialRampToValueAtTime(0.6, t + 0.05);
      master.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      master.connect(this.ctx.destination);

      // Rugido grave: osciladores desafinados que bajan
      [75, 80, 86].forEach(f => {
        const o = this.ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.45, t + 0.6);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.3, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
        o.connect(g).connect(master);
        o.start(t); o.stop(t + 0.62);
      });

      // Grito agudo que cae bruscamente
      const sh = this.ctx.createOscillator();
      sh.type = 'sawtooth';
      sh.frequency.setValueAtTime(1200, t);
      sh.frequency.exponentialRampToValueAtTime(160, t + 0.6);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.2, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      sh.connect(sg).connect(master);
      sh.start(t); sh.stop(t + 0.62);

      // Ráfaga de ruido áspera (aliento demoníaco)
      const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.6), this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(900, t);
      filt.frequency.exponentialRampToValueAtTime(120, t + 0.6);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.4, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
      src.connect(filt).connect(ng).connect(master);
      src.start(t); src.stop(t + 0.62);
    } catch (err) {
      // Nunca debe romper el juego aunque falle el sonido
    }
  }

  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.26);
  }

  pickup() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [660, 990].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.2);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.22);
    });
  }

  switchWeapon() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(200, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.08);
  }

  uiBeep() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(950, t);
    o.frequency.exponentialRampToValueAtTime(480, t + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.07);
  }

  logBlip() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1450, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.04);
  }

  fireball() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
    const data = len.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = len;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(400, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.3);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.15, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    src.connect(g).connect(this.ctx.destination);
    o.connect(og).connect(this.ctx.destination);
    src.start(t); o.start(t); o.stop(t + 0.32); src.stop(t + 0.32);
  }

  dodge() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.15, this.ctx.sampleRate);
    const data = len.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = len;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(g).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.15);
  }

  rocket() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.5);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.6);
  }

  explosion() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const data = len.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.5);
    const src = this.ctx.createBufferSource();
    src.buffer = len;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(g).connect(this.ctx.destination);
    src.start(t); src.stop(t + 0.52);

    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.8, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(og).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.52);
  }

  bossRoar() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, t);
    master.gain.exponentialRampToValueAtTime(0.8, t + 0.08);
    master.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
    master.connect(this.ctx.destination);

    [40, 43, 47, 52].forEach(f => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 1.1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 1.15);
    });

    const sh = this.ctx.createOscillator();
    sh.type = 'square';
    sh.frequency.setValueAtTime(300, t);
    sh.frequency.exponentialRampToValueAtTime(90, t + 1.1);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.15, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    sh.connect(sg).connect(master);
    sh.start(t); sh.stop(t + 1.15);
  }

  bossFly() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.7);
  }

  arrow() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1600, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.14);
  }

  bolt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(200, t + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.27);
  }

  // PRL-412: rayo de luz experimental (zumbido agudo + chispazo brillante)
  prl() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, t);
    master.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    master.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    master.connect(this.ctx.destination);

    [2400, 1180].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.12, t + 0.42);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.47);
    });

    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.35), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(3000, t);
    filt.frequency.exponentialRampToValueAtTime(900, t + 0.3);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.4, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(filt).connect(ng).connect(master);
    src.start(t); src.stop(t + 0.37);
  }

  // PRL-412 cargado al 100%: aviso brillante de dos tonos
  prlReady() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, t);
    master.gain.exponentialRampToValueAtTime(0.45, t + 0.02);
    master.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    master.connect(this.ctx.destination);

    [1320, 1760].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t + i * 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.32, t + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.16);
      o.connect(g).connect(master);
      o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.18);
    });
  }

  // Salto: subida corta
  jump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.18);
  }

  // Paso del jugador: golpecito sordo y corto
  step() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(90 + Math.random() * 30, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.1);
  }

  // Francotirador: disparo seco y potente
  sniper() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.28);

    const o2 = this.ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(1200, t);
    o2.frequency.exponentialRampToValueAtTime(200, t + 0.08);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.15, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o2.connect(g2).connect(this.ctx.destination);
    o2.start(t); o2.stop(t + 0.14);
  }

  // Headshot: ding agudo característico
  headshot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.24);

    const o2 = this.ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(2100, t);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.1, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o2.connect(g2).connect(this.ctx.destination);
    o2.start(t); o2.stop(t + 0.32);
  }

  // Muerte del jugador: grave y retumbante
  death() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.6);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.75);

    const o2 = this.ctx.createOscillator();
    o2.type = 'square';
    o2.frequency.setValueAtTime(70, t);
    o2.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.18, t);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    o2.connect(g2).connect(this.ctx.destination);
    o2.start(t); o2.stop(t + 0.6);
  }

  // Orbe destruido: pop corto
  orbPop() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(700, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.14);
  }

  // Orbe recibe daño: tink pequeño y suave
  orbHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1100, t);
    o.frequency.exponentialRampToValueAtTime(800, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.1);
  }

  dragonRoar() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, t);
    master.gain.exponentialRampToValueAtTime(0.7, t + 0.06);
    master.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    master.connect(this.ctx.destination);

    [55, 60, 66, 74].forEach(f => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(master);
      o.start(t); o.stop(t + 0.95);
    });

    const sh = this.ctx.createOscillator();
    sh.type = 'square';
    sh.frequency.setValueAtTime(500, t);
    sh.frequency.exponentialRampToValueAtTime(150, t + 0.9);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.12, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    sh.connect(sg).connect(master);
    sh.start(t); sh.stop(t + 0.95);

    // Chisporroteo de fuego
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.5), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 800;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.3, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    src.connect(filt).connect(ng).connect(master);
    src.start(t); src.stop(t + 0.52);
  }

  teleport() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.32);
  }

  levelClear() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [392, 523, 659, 784, 1046].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.4);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.42);
    });
  }

  fanfare(win) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = win ? [392, 523, 659, 784] : [220, 174, 146, 110];
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t + i * 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 0.5);
      o.connect(g).connect(this.ctx.destination);
      o.start(t + i * 0.16); o.stop(t + i * 0.16 + 0.52);
    });
  }
}