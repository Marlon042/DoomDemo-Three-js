import * as THREE from 'three';

const TILE = 2;
const WALL_H = 2.6;

// Nivel: # pared · . suelo · P jugador · E imp · F demonio de fuego · V demonio volador · H botiquín
const MAP = [
  "########################",
  "#......#....#..E..#....#",
  "#.P....#....#..E..#....#",
  "#......#....#.....#....#",
  "#......#....#.....#..E.#",
  "#......###########.....#",
  "#....E.....F.....E..V..#",
  "#..####.........#####..#",
  "#..#....E.......#..#...#",
  "#..#............#..#...#",
  "#..####.........#####..#",
  "#.V....H....H......E...#",
  "#......#####.....#.....#",
  "#......#.........#..E.F#",
  "#......#....E....#.....#",
  "#......#.........#..F..#",
  "#..E...#.........#.....#",
  "########################",
];

const COLS = MAP[0].length;
const ROWS = MAP.length;

/* ------------------------- Sonidos (WebAudio) ------------------------- */
class Sfx {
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
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + 0.46);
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

/* ------------------------- Texturas procedurales ------------------------- */
function noiseTexture(baseR, baseG, baseB) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
  ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    let x = Math.random() * size, y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += (Math.random() - 0.5) * 46;
      y += (Math.random() - 0.5) * 46;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ------------------------------- Juego ------------------------------- */
class Game {
  constructor() {
    this.state = 'menu'; // menu | playing | paused | end
    this.sfx = new Sfx();

    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0505);
    this.scene.fog = new THREE.Fog(0x0a0505, 18, 55);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.rotation.order = 'YXZ';

    this.clock = new THREE.Clock();
    this.keys = {};
    this.walls = [];
    this.wallMeshes = [];
    this.enemySpawns = [];
    this.enemies = [];
    this.pickups = [];
    this.fireballs = [];
    this.fireballGeo = new THREE.SphereGeometry(0.18, 8, 8);
    this.fireballMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.95 });
    this.yaw = Math.PI;
    this.pitch = 0;
    this.health = 100;
    this.kills = 0;
    this.totalEnemies = 0;
    this.shootCd = 0;
    this.shake = 0;
    this.player = { x: 0, z: 0, r: 0.45 };

    this.initLights();
    this.initLevel();
    this.initGun();
    this.bindEvents();
    this.animate();
  }

  initLights() {
    const hemi = new THREE.HemisphereLight(0x443322, 0x111111, 0.7);
    this.scene.add(hemi);

    const dir = new THREE.DirectionalLight(0xffccaa, 1.1);
    dir.position.set(10, 20, 6);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -30;
    dir.shadow.camera.right = 30;
    dir.shadow.camera.top = 30;
    dir.shadow.camera.bottom = -30;
    this.scene.add(dir);
  }

  initLevel() {
    const floorTex = noiseTexture(46, 48, 44);
    floorTex.repeat.set(COLS, ROWS);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * TILE, ROWS * TILE), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const wallTex = noiseTexture(84, 66, 56);
    wallTex.repeat.set(1, 1);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
    const wallGeo = new THREE.BoxGeometry(TILE, WALL_H, TILE);

    this.bounds = {
      minX: -(COLS / 2) * TILE + 0.5,
      maxX: (COLS / 2) * TILE - 0.5,
      minZ: -(ROWS / 2) * TILE + 0.5,
      maxZ: (ROWS / 2) * TILE - 0.5,
    };

    for (let z = 0; z < ROWS; z++) {
      for (let x = 0; x < COLS; x++) {
        const c = MAP[z][x];
        const wx = (x - COLS / 2) * TILE;
        const wz = (z - ROWS / 2) * TILE;

        if (c === '#') {
          const m = new THREE.Mesh(wallGeo, wallMat);
          m.position.set(wx, WALL_H / 2, wz);
          m.castShadow = true;
          m.receiveShadow = true;
          this.scene.add(m);
          this.wallMeshes.push(m);
          this.walls.push({ minX: wx - 1, maxX: wx + 1, minZ: wz - 1, maxZ: wz + 1 });
        } else if (c === 'P') {
          this.player.x = wx;
          this.player.z = wz;
        } else if (c === 'E') {
          this.enemySpawns.push({ x: wx, z: wz, type: 'imp' });
        } else if (c === 'F') {
          this.enemySpawns.push({ x: wx, z: wz, type: 'fire' });
        } else if (c === 'V') {
          this.enemySpawns.push({ x: wx, z: wz, type: 'fly' });
        } else if (c === 'H') {
          this.createPickup(wx, wz);
        }
      }
    }
  }

  createPickup(x, z) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x33ff55, emissive: 0x115511 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), mat);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.28), mat);
    g.add(a, b);
    g.position.set(x, 0.75, z);
    this.scene.add(g);
    this.pickups.push({ group: g, x, z, t: Math.random() * 10 });
  }

  initGun() {
    this.gun = new THREE.Group();
    this.gunBasePos = new THREE.Vector3(0, -0.45, -0.55);
    this.gun.position.copy(this.gunBasePos);
    this.recoil = 0;
    this.moving = false;
    this.firing = false;
    this.switchAnim = 0;
    this.currentWeapon = 0;

    const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.7, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.5, roughness: 0.5 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0xff6600, emissiveIntensity: 0.5 });

    const pistol = this.buildPistol(metal, dark, tipMat);
    const ak = this.buildAK(metal, dark, wood, tipMat);
    ak.visible = false;

    this.weapons = [
      { name: 'PISTOLA', group: pistol, damage: 34, fireRate: 0.2, auto: false, recoil: 1 },
      { name: 'AK-7', group: ak, damage: 18, fireRate: 0.08, auto: true, recoil: 0.5 },
    ];

    this.gun.add(pistol, ak);

    this.muzzle = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.muzzle.rotation.x = Math.PI / 2;
    this.muzzle.position.set(0, 0.03, -0.85);
    this.muzzle.visible = false;
    this.gun.add(this.muzzle);
    this.muzzleLight = new THREE.PointLight(0xff9933, 0, 7);
    this.muzzleLight.position.set(0, 0.05, -0.5);
    this.gun.add(this.muzzleLight);

    this.camera.add(this.gun);
    this.scene.add(this.camera);

    const tgeo = new THREE.BufferGeometry();
    tgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    this.tracer = new THREE.Line(tgeo, new THREE.LineBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.85 }));
    this.tracer.frustumCulled = false;
    this.tracer.visible = false;
    this.scene.add(this.tracer);
  }

  buildPistol(metal, dark, tipMat) {
    const g = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.55), metal);
    barrel.position.set(0, 0.02, -0.28);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.42), dark);
    slide.position.set(0, 0.11, -0.1);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.34), metal);
    body.position.set(0, 0.0, 0.05);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.16), dark);
    grip.position.set(0, -0.2, 0.14);
    grip.rotation.z = 0.15;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), tipMat);
    tip.position.set(0, 0.02, -0.56);
    const sightF = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.02), dark);
    sightF.position.set(0, 0.16, -0.32);
    const sightR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), dark);
    sightR.position.set(0, 0.16, 0.08);
    g.add(barrel, slide, body, grip, tip, sightF, sightR);
    return g;
  }

  buildAK(metal, dark, wood, tipMat) {
    const g = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.7), dark);
    barrel.position.set(0, 0.04, -0.35);
    const gas = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.4), metal);
    gas.position.set(0, 0.11, -0.25);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.26), wood);
    handguard.position.set(0, -0.01, -0.18);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.32), metal);
    receiver.position.set(0, 0.03, 0.05);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.36), wood);
    stock.position.set(0, -0.06, 0.28);
    stock.rotation.x = -0.08;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.1), dark);
    mag.position.set(0, -0.1, -0.02);
    mag.rotation.x = 0.35;
    const sightF = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), dark);
    sightF.position.set(0, 0.19, -0.55);
    const sightR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), dark);
    sightR.position.set(0, 0.18, 0.02);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), tipMat);
    tip.position.set(0, 0.04, -0.72);
    g.add(barrel, gas, handguard, receiver, stock, mag, sightF, sightR, tip);
    return g;
  }

  switchWeapon(i) {
    if (i === this.currentWeapon) return;
    this.currentWeapon = i;
    this.weapons.forEach((w, idx) => { w.group.visible = idx === i; });
    this.switchAnim = 1;
    this.shootCd = 0.25;
    this.firing = false;
    this.sfx.switchWeapon();
    this.updateHUD();
  }

  resetGame() {
    this.enemies.forEach(e => this.scene.remove(e.group));
    this.enemies = [];
    this.fireballs.forEach(fb => this.scene.remove(fb.mesh));
    this.fireballs = [];
    this.health = 100;
    this.kills = 0;
    this.shootCd = 0;
    this.shake = 0;
    this.firing = false;
    this.currentWeapon = 0;
    this.weapons.forEach((w, idx) => { w.group.visible = idx === 0; });
    this.yaw = Math.PI;
    this.pitch = 0;

    let px = 0, pz = 0;
    for (let z = 0; z < ROWS; z++) {
      for (let x = 0; x < COLS; x++) {
        if (MAP[z][x] === 'P') {
          px = (x - COLS / 2) * TILE;
          pz = (z - ROWS / 2) * TILE;
        }
      }
    }
    this.player.x = px;
    this.player.z = pz;

    for (const s of this.enemySpawns) this.createEnemy(s.x, s.z, s.type);
    this.totalEnemies = this.enemies.length;
    this.updateHUD();
  }

  createEnemy(x, z, type) {
    if (type === 'fire') this.createFireDemon(x, z);
    else if (type === 'fly') this.createFlyingDemon(x, z);
    else this.createImp(x, z);
  }

  createImp(x, z) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7a1f14, roughness: 0.8 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xff8800, emissiveIntensity: 1.2 });

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.65), bodyMat);
    body.position.y = 0.62;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.55), headMat);
    head.position.y = 1.42;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.04), eyeMat);
    eyeL.position.set(-0.16, 1.45, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;
    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), bodyMat);
    hornL.position.set(-0.2, 1.75, 0);
    hornL.rotation.z = 0.4;
    const hornR = hornL.clone();
    hornR.position.x = 0.2;
    hornR.rotation.z = -0.4;

    body.castShadow = true;
    head.castShadow = true;
    g.add(body, head, eyeL, eyeR, hornL, hornR);
    g.position.set(x, 0, z);
    this.scene.add(g);

    this.enemies.push({
      group: g, x, z, type: 'imp', health: 100, speed: 1.7, attackCd: 0.5 + Math.random(),
      dying: false, dieT: 0, baseY: 0, hitFlash: 0,
    });
  }

  createFireDemon(x, z) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c3320, roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x101a12, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffcc44, emissive: 0xff8800, emissiveIntensity: 1.5 });
    const orbMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff5500, emissiveIntensity: 2 });

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.85), bodyMat);
    body.position.y = 0.78;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), darkMat);
    chest.position.set(0, 0.95, 0.42);
    const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.14), orbMat);
    crystal.position.set(0, 0.95, 0.52);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), darkMat);
    head.position.y = 1.8;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.04), eyeMat);
    eyeL.position.set(-0.16, 1.84, 0.28);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.16;
    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), bodyMat);
    hornL.position.set(-0.22, 2.1, 0);
    hornL.rotation.z = 0.45;
    const hornR = hornL.clone();
    hornR.position.x = 0.22;
    hornR.rotation.z = -0.45;
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.35), darkMat);
    handL.position.set(-0.4, 0.55, 0.4);
    const handR = handL.clone();
    handR.position.x = 0.4;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), orbMat);
    orb.position.set(0, 0.55, 0.62);

    body.castShadow = true;
    head.castShadow = true;
    g.add(body, chest, crystal, head, eyeL, eyeR, hornL, hornR, handL, handR, orb);
    g.position.set(x, 0, z);
    this.scene.add(g);

    this.enemies.push({
      group: g, x, z, type: 'fire', health: 120, speed: 1.2,
      castCd: 1.5 + Math.random() * 1.5, dying: false, dieT: 0, baseY: 0, hitFlash: 0,
      orb, orbMat,
    });
  }

  createFlyingDemon(x, z) {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b2a5a, roughness: 0.8 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1430, roughness: 0.8 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x4a3570, roughness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x88ffcc, emissive: 0x33ffaa, emissiveIntensity: 1.4 });

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.85), bodyMat);
    body.position.y = 0.3;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.4), darkMat);
    head.position.set(0, 0.75, -0.15);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), eyeMat);
    eyeL.position.set(-0.12, 0.78, -0.36);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.4), darkMat);
    tail.position.set(0, 0.15, 0.45);
    const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), bodyMat);
    hornL.position.set(-0.14, 1.02, -0.1);
    hornL.rotation.z = 0.35;
    const hornR = hornL.clone();
    hornR.position.x = 0.14;
    hornR.rotation.z = -0.35;

    const wingL = new THREE.Group();
    wingL.position.set(-0.3, 0.35, 0);
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.5), wingMat);
    wingMeshL.position.x = -0.55;
    wingL.add(wingMeshL);
    const wingR = new THREE.Group();
    wingR.position.set(0.3, 0.35, 0);
    const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.5), wingMat);
    wingMeshR.position.x = 0.55;
    wingR.add(wingMeshR);

    body.castShadow = true;
    head.castShadow = true;
    g.add(body, head, eyeL, eyeR, tail, hornL, hornR, wingL, wingR);
    g.position.set(x, 2.9, z);
    this.scene.add(g);

    this.enemies.push({
      group: g, x, z, type: 'fly', health: 80, speed: 2.2, attackCd: 0.8 + Math.random(),
      dying: false, dieT: 0, hitFlash: 0, flyY: 2.9,
      wingL, wingR, dodgeT: 0, dodgeX: 0, dodgeZ: 0,
    });
  }

  /* ----------------------------- Eventos ----------------------------- */
  bindEvents() {
    document.getElementById('btnPlay').addEventListener('click', () => this.startGame());
    document.getElementById('btnExit').addEventListener('click', () => this.exitApp());
    document.getElementById('btnResume').addEventListener('click', () => this.resume());
    document.getElementById('btnMenu').addEventListener('click', () => this.toMenu());
    document.getElementById('btnAgain').addEventListener('click', () => this.startGame());
    document.getElementById('btnMenu2').addEventListener('click', () => this.toMenu());

    document.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    document.addEventListener('keyup', e => { this.keys[e.code] = false; });

    document.addEventListener('mousemove', e => {
      if (this.state !== 'playing') return;
      this.yaw -= e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0022;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
    });

    document.addEventListener('mousedown', e => {
      if (this.state !== 'playing' || e.button !== 0) return;
      this.firing = true;
      if (!this.weapons[this.currentWeapon].auto) this.shoot();
    });

    document.addEventListener('mouseup', e => {
      if (e.button === 0) this.firing = false;
    });

    document.addEventListener('wheel', e => {
      if (this.state !== 'playing') return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.switchWeapon((this.currentWeapon + dir + this.weapons.length) % this.weapons.length);
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      if (!locked && this.state === 'playing') {
        this.state = 'paused';
        this.firing = false;
        document.getElementById('pause').classList.remove('hidden');
      }
    });

    document.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => this.onResize());
  }

  startGame() {
    this.sfx.init();
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('pause').classList.add('hidden');
    document.getElementById('end').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.resetGame();
    this.state = 'playing';
    this.firing = false;
    this.requestLock();
  }

  resume() {
    document.getElementById('pause').classList.add('hidden');
    this.state = 'playing';
    this.firing = false;
    this.requestLock();
  }

  toMenu() {
    this.state = 'menu';
    document.exitPointerLock();
    document.getElementById('pause').classList.add('hidden');
    document.getElementById('end').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
  }

  requestLock() {
    try { this.renderer.domElement.requestPointerLock(); }
    catch (err) { /* fallback: se juega sin puntero bloqueado */ }
  }

  exitApp() {
    try { window.close(); } catch (err) { /* noop */ }
    setTimeout(() => {
      const t = document.getElementById('btnExit');
      t.textContent = 'CIERRA ESTA PESTAÑA PARA SALIR';
    }, 400);
  }

  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /* ------------------------------ Bucle ------------------------------ */
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.state === 'playing') {
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateFireballs(dt);
      this.updatePickups(dt);
      this.updateGun(dt);
      this.animateGun();
    }

    const camX = this.player.x;
    const camZ = this.player.z;
    let sy = 1.55, sz = 0;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      const s = this.shake * 0.05;
      sy += (Math.random() - 0.5) * s;
      sz += (Math.random() - 0.5) * s;
    }
    this.camera.position.set(camX, sy, camZ + sz);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    this.renderer.render(this.scene, this.camera);
  }

  updatePlayer(dt) {
    let dx = 0, dz = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dz += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
    this.moving = (dx !== 0 || dz !== 0);

    const speed = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) ? 9 : 6;
    if (dx !== 0 || dz !== 0) {
      const len = Math.hypot(dx, dz);
      const mx = Math.sin(this.yaw) * (dz / len) + Math.cos(this.yaw) * (dx / len);
      const mz = Math.cos(this.yaw) * (dz / len) - Math.sin(this.yaw) * (dx / len);
      const px = this.player.x + mx * speed * dt;
      const pz = this.player.z + mz * speed * dt;
      if (!this.collides(px, this.player.z)) this.player.x = px;
      if (!this.collides(this.player.x, pz)) this.player.z = pz;
    }
  }

  collides(x, z, r = this.player.r) {
    if (x - r < this.bounds.minX || x + r > this.bounds.maxX || z - r < this.bounds.minZ || z + r > this.bounds.maxZ) return true;
    for (const w of this.walls) {
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) return true;
    }
    return false;
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      if (e.dying) {
        e.dieT += dt;
        const k = 1 - Math.min(1, e.dieT / 0.5);
        e.group.scale.setScalar(Math.max(0.001, k));
        if (e.type === 'fly') e.group.position.y = Math.max(0.05, e.group.position.y - dt * 6);
        if (e.dieT >= 0.5) {
          this.scene.remove(e.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      const dx = this.player.x - e.x;
      const dz = this.player.z - e.z;
      const dist = Math.hypot(dx, dz);
      const nx = dist > 0 ? dx / dist : 0;
      const nz = dist > 0 ? dz / dist : 0;

      if (e.type === 'imp') {
        e.attackCd = Math.max(0, e.attackCd - dt);
        if (dist > 1.4) {
          const step = e.speed * dt;
          const tx = e.x + nx * step;
          const tz = e.z + nz * step;
          if (!this.collides(tx, e.z, 0.4)) e.x = tx;
          if (!this.collides(e.x, tz, 0.4)) e.z = tz;
          e.group.position.set(e.x, 0, e.z);
        }
        if (dist < 1.5 && e.attackCd <= 0 && this.state === 'playing') {
          e.attackCd = 1.1;
          this.damagePlayer(12);
        }
      } else if (e.type === 'fire') {
        e.castCd = Math.max(0, e.castCd - dt);
        let tx = e.x, tz = e.z;
        if (dist > 8) {
          tx = e.x + nx * e.speed * dt;
          tz = e.z + nz * e.speed * dt;
        } else if (dist < 3.5) {
          tx = e.x - nx * 1.4 * dt;
          tz = e.z - nz * 1.4 * dt;
        } else {
          const sway = Math.sin(this.clock.elapsedTime * 1.2 + e.x * 3);
          tx = e.x + (-nz * sway) * 1.1 * dt;
          tz = e.z + (nx * sway) * 1.1 * dt;
        }
        if (!this.collides(tx, e.z, 0.45)) e.x = tx;
        if (!this.collides(e.x, tz, 0.45)) e.z = tz;
        e.group.position.set(e.x, 0, e.z);

        const charging = e.castCd < 0.7 ? 1 : 0;
        e.orb.scale.setScalar(1 + Math.sin(this.clock.elapsedTime * 10) * 0.12 + charging * 0.5);
        e.orbMat.emissiveIntensity = 2 + charging * 3;

        if (e.castCd <= 0 && dist < 16 && this.state === 'playing') {
          this.spawnFireball(e);
          e.castCd = 2.4;
        }
      } else if (e.type === 'fly') {
        e.attackCd = Math.max(0, e.attackCd - dt);

        let vx, vz;
        if (e.dodgeT > 0) {
          e.dodgeT -= dt;
          vx = e.dodgeX * e.speed * 2.6;
          vz = e.dodgeZ * e.speed * 2.6;
        } else {
          const sway = Math.sin(this.clock.elapsedTime * 2.2 + e.x);
          vx = (dx / dist) * e.speed + (-nz * sway) * 0.8;
          vz = (dz / dist) * e.speed + (nx * sway) * 0.8;
        }
        e.x = Math.max(this.bounds.minX + 0.6, Math.min(this.bounds.maxX - 0.6, e.x + vx * dt));
        e.z = Math.max(this.bounds.minZ + 0.6, Math.min(this.bounds.maxZ - 0.6, e.z + vz * dt));

        const flap = Math.sin(this.clock.elapsedTime * 8) * 0.7;
        e.wingL.rotation.z = flap;
        e.wingR.rotation.z = -flap;

        const hover = e.flyY + Math.sin(this.clock.elapsedTime * 2 + e.x) * 0.3;
        e.group.position.set(e.x, hover, e.z);
        e.group.rotation.z = Math.sin(this.clock.elapsedTime * 8) * 0.06;

        if (dist < 2.2 && e.attackCd <= 0 && this.state === 'playing') {
          e.attackCd = 1.2;
          this.damagePlayer(10);
          e.x = e.x - (dx / dist) * 0.6;
          e.z = e.z - (dz / dist) * 0.6;
        }
      }

      e.group.rotation.y = Math.atan2(dx, dz);
      if (e.type !== 'fly') e.group.position.y = Math.sin(this.clock.elapsedTime * 5 + e.x) * 0.06;

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        if (e.hitFlash <= 0) {
          e.group.traverse(m => { if (m.isMesh && m.material.color) m.material.emissive = new THREE.Color(0x000000); });
        }
      }
    }
  }

  spawnFireball(e) {
    const mesh = new THREE.Mesh(this.fireballGeo, this.fireballMat);
    mesh.position.set(e.x, 1.25, e.z);
    const light = new THREE.PointLight(0xff5500, 2.2, 6);
    mesh.add(light);
    this.scene.add(mesh);
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const len = Math.hypot(dx, dz) || 1;
    this.fireballs.push({ mesh, x: e.x, z: e.z, vx: (dx / len) * 6, vz: (dz / len) * 6, life: 5 });
    this.sfx.fireball();
  }

  updateFireballs(dt) {
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.life -= dt;
      fb.x += fb.vx * dt;
      fb.z += fb.vz * dt;
      fb.mesh.position.set(fb.x, 1.25 + Math.sin(this.clock.elapsedTime * 9) * 0.05, fb.z);
      fb.mesh.scale.setScalar(1 + Math.sin(this.clock.elapsedTime * 18) * 0.25);
      const hitWall = fb.life <= 0 || this.collides(fb.x, fb.z, 0.12);
      const d = Math.hypot(this.player.x - fb.x, this.player.z - fb.z);
      if (hitWall) {
        this.scene.remove(fb.mesh);
        this.fireballs.splice(i, 1);
      } else if (d < 0.7 && this.state === 'playing') {
        this.scene.remove(fb.mesh);
        this.fireballs.splice(i, 1);
        this.damagePlayer(10);
      }
    }
  }

  updatePickups(dt) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.t += dt;
      p.group.rotation.y = p.t * 2;
      p.group.position.y = 0.75 + Math.sin(p.t * 3) * 0.1;
      const d = Math.hypot(this.player.x - p.x, this.player.z - p.z);
      if (d < 1.1 && this.health < 100) {
        this.health = Math.min(100, this.health + 25);
        this.scene.remove(p.group);
        this.pickups.splice(i, 1);
        this.sfx.pickup();
        this.updateHUD();
      }
    }
  }

  damagePlayer(amount) {
    if (this.state !== 'playing') return;
    this.health -= amount;
    this.shake = 0.6;
    this.sfx.hurt();
    const dmg = document.getElementById('damage');
    dmg.classList.add('flash');
    setTimeout(() => dmg.classList.remove('flash'), 120);
    this.updateHUD();
    if (this.health <= 0) this.gameOver(false);
  }

  /* ------------------------------ Disparo ------------------------------ */
  shoot() {
    const w = this.weapons[this.currentWeapon];
    if (this.shootCd > 0) return;
    this.shootCd = w.fireRate;
    this.sfx.shoot();
    this.recoil = Math.min(1, this.recoil + w.recoil);

    this.muzzle.visible = true;
    this.muzzleLight.intensity = 6;
    setTimeout(() => {
      this.muzzle.visible = false;
      this.muzzleLight.intensity = 0;
    }, 60);

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    for (const e of this.enemies) {
      if (e.type !== 'fly' || e.dying || e.dodgeT > 0) continue;
      const p = e.group.position;
      const o = raycaster.ray.origin;
      const dd = raycaster.ray.direction;
      const px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z;
      const t = px * dd.x + py * dd.y + pz * dd.z;
      if (t < 0 || t > 40) continue;
      const qx = o.x + dd.x * t, qy = o.y + dd.y * t, qz = o.z + dd.z * t;
      if (Math.hypot(p.x - qx, p.y - qy, p.z - qz) < 1.6) {
        const ang = Math.random() * Math.PI * 2;
        e.dodgeX = Math.cos(ang);
        e.dodgeZ = Math.sin(ang);
        e.dodgeT = 0.45;
        this.sfx.dodge();
      }
    }

    const enemyMeshes = this.enemies.filter(e => !e.dying).map(e => e.group);
    const wallHits = raycaster.intersectObjects(this.wallMeshes, false);
    const enemyHits = raycaster.intersectObjects(enemyMeshes, true);
    const wallD = wallHits.length ? wallHits[0].distance : Infinity;
    const enemyD = enemyHits.length ? enemyHits[0].distance : Infinity;

    let endPoint = this.camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(30));
    if (enemyD < wallD && enemyD < Infinity) {
      endPoint.copy(enemyHits[0].point);
      const enemy = this.enemies.find(e => e.group === enemyHits[0].object.parent || e.group === enemyHits[0].object);
      if (enemy) this.hitEnemy(enemy, w.damage);
    } else if (wallD < Infinity) {
      endPoint.copy(wallHits[0].point);
    }

    const attr = this.tracer.geometry.attributes.position;
    attr.setXYZ(0, this.camera.position.x, this.camera.position.y, this.camera.position.z);
    attr.setXYZ(1, endPoint.x, endPoint.y, endPoint.z);
    attr.needsUpdate = true;
    this.tracer.visible = true;
    setTimeout(() => { this.tracer.visible = false; }, 70);
  }

  hitEnemy(enemy, damage) {
    if (enemy.dying) return;
    enemy.health -= damage;
    enemy.hitFlash = 0.08;
    enemy.group.traverse(m => {
      if (m.isMesh && m.material.color) m.material.emissive = new THREE.Color(0xff0000);
    });
    this.sfx.hit();

    if (enemy.health <= 0) {
      enemy.dying = true;
      enemy.dieT = 0;
      this.kills++;
      this.sfx.die();
      this.updateHUD();
      if (this.kills >= this.totalEnemies) this.gameOver(true);
    }
  }

  updateGun(dt) {
    this.shootCd = Math.max(0, this.shootCd - dt);
    this.recoil = Math.max(0, this.recoil - dt * 6);
    this.switchAnim = Math.max(0, this.switchAnim - dt * 3.5);
    if (this.firing && this.weapons[this.currentWeapon].auto) this.shoot();
  }

  animateGun() {
    const t = this.clock.elapsedTime;
    const bob = this.moving ? 1 : 0;
    const bp = this.gunBasePos;
    const bx = Math.sin(t * 6) * 0.018 * bob;
    const by = Math.sin(t * 12) * 0.012 * bob;
    const idle = (1 - bob) * 0.004;
    let y = bp.y + by + Math.sin(t * 1.5) * idle;
    let rx = Math.sin(t * 12) * 0.012 * bob + this.recoil * 0.14;

    if (this.switchAnim > 0) {
      const s = Math.sin(this.switchAnim * Math.PI);
      y -= s * 0.35;
      rx += s * 0.5;
    }

    this.gun.position.set(bp.x + bx, y, bp.z + this.recoil * 0.1);
    this.gun.rotation.x = rx;
    this.gun.rotation.z = Math.sin(t * 6) * 0.008 * bob;
  }

  updateHUD() {
    document.getElementById('health').textContent = Math.max(0, Math.round(this.health));
    document.getElementById('enemies').textContent = this.enemies.filter(e => !e.dying).length;
    document.getElementById('kills').textContent = this.kills;
    document.getElementById('weapon').textContent = this.weapons[this.currentWeapon].name;
  }

  gameOver(win) {
    this.state = 'end';
    this.firing = false;
    document.exitPointerLock();
    this.sfx.fanfare(win);
    document.getElementById('endTitle').textContent = win ? 'HAS GANADO' : 'HAS MUERTO';
    document.getElementById('endStats').textContent =
      `${this.kills} de ${this.totalEnemies} demonios eliminados · Vida restante: ${Math.max(0, Math.round(this.health))}`;
    document.getElementById('end').classList.remove('hidden');
  }
}

// Inicialización
const game = new Game();