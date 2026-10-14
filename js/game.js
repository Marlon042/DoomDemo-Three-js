import * as THREE from 'three';
import { Sfx } from './sfx.js';
import { LEVELS, buildLevel, countEnemies, WALL_H } from './level.js';
import { buildWeapons, createWeaponLoader, createMetalEnvironment, loadWeaponModel } from './weapons.js';
import { createEnemy } from './enemies.js';

// Cuántas luces puntuales reales hay en escena (tamaño fijo = sin recompilar
// shaders). Se reasignan a lo que esté más cerca del jugador. El nivel 1 no
// tiene sol: si esto baja demasiado, el nivel se ve oscuro y hay que subir la
// intensidad hemisférica del tema.
const TORCH_LIGHTS = 6;
const EXPLOSION_LIGHTS = 3;

// Margen con el que el misil se considera tocando el suelo o el techo.
const ROCKET_RADIUS = 0.2;

export class Game {
  constructor() {
    this.state = 'menu'; // menu | playing | paused | end
    this.sfx = new Sfx();

    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
    // Resolución adaptativa: se parte del límite del dispositivo y se ajusta
    // sola según los FPS medidos. En una GPU débil con pixelRatio 2 el juego
    // dibujaba 4x más píxeles de los necesarios y se pegaba.
    this.maxPixelRatio = Math.min(window.devicePixelRatio, 2);
    this.pixelScale = 1;
    this.renderer.setPixelRatio(this.maxPixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0505);
    this.scene.fog = new THREE.Fog(0x0a0505, 18, 55);

    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.rotation.order = 'YXZ';

    this.clock = new THREE.Clock();
    this.keys = {};
    this.enemies = [];
    this.pickups = [];
    this.fireballs = [];
    this.orbQueue = []; // ráfagas escalonadas del dragón
    this.fireballPhase = 0; // fase del serpenteo de los orbes
    this.fireballGeo = new THREE.SphereGeometry(0.18, 8, 8);
    this.fireballMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.95 });
    this.rockets = [];
    this.smokeGeo = new THREE.SphereGeometry(0.1, 7, 7);
    this.smokeMat = new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.35, depthWrite: false });
    this.arrows = [];
    this.arrowGeo = new THREE.ConeGeometry(0.06, 0.5, 6);
    this.arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe8c0 });
    this.bolts = [];
    this.boltGeo = new THREE.SphereGeometry(0.16, 8, 8);
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xaa66ff, transparent: true, opacity: 0.95 });
this.particles = [];
this.particleGeo = new THREE.SphereGeometry(0.12, 6, 6);
    this.particleMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 1 });
this.explosionGeo = new THREE.SphereGeometry(1, 12, 12);
this.explosionMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
// Halo aditivo compartido para proyectiles: da sensación de resplandor sin
// crear luces reales (una luz real obliga a recompilar shaders y a multiplicar
// el coste de iluminación de cada fragmento).
this.glowGeo = new THREE.SphereGeometry(1, 10, 8);
this.glowMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    this.yaw = Math.PI;
    this.pitch = 0;
    this.health = 100;
    this.lives = 3;
    this.maxLives = 3;
    this.invulnT = 0;
    this.kills = 0;
    this.totalEnemies = 0;
    this.shootCd = 0;
    this.shake = 0;
    this.boss = null;
    this.bossType = 'boss';
    this.bossName = 'OGRO DEMONIO';
    this.levelIndex = 0;
    this.levelName = 'ARENA INFERNAL';
    this.selectedLevel = 0;
    this.player = { x: 0, z: 0, r: 0.45, y: 1.55, vy: 0, grounded: true };
    this.timePlayed = 0;
    this.frameCount = 0;
    this.logEl = document.getElementById('log');
    this.godMode = false;
    this.consoleOpen = false;
    this.pausedForConsole = false;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
      this.killsByWeapon = [0, 0, 0, 0];
    this.lastDamageWeapon = 0;
    this.killStreak = 0;
    this.maxKillStreak = 0;
    this.faceFlashT = 0;
    this.faceEl = document.getElementById('face');
    this.faceCtx = this.faceEl.getContext('2d');
    this.radarEl = document.getElementById('radar');
    this.radarCtx = this.radarEl.getContext('2d');
    this.radarAsciiEl = document.getElementById('radarAscii');
    // 0 = ASCII, 1 = circular (frente arriba), 2 = circular (norte fijo)
    this.radarMode = 1;
    this.radarBlink = 0;
    this.stepT = 0;
    this.aiming = false;
    this.baseFov = this.camera.fov;
    // Móvil / tablet: controles táctiles en lugar de teclado y puntero
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (this.isTouch) document.body.classList.add('touch');
    this.joyVec = null;
    this.consoleEl = document.getElementById('console');
    this.consoleOutEl = document.getElementById('consoleOut');
    this.consoleInput = document.getElementById('consoleCmd');

    this.walls = [];
    this.wallMeshes = [];
    this.enemySpawns = [];
    this.pickups = [];
    this.torches = [];
    this.playerStart = { x: 0, z: 0 };
    this.bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
    this.floorMesh = null;
    this.ceilingMesh = null;

    this.initLights();
    this.loadLevel(0);
    this.initGun();
    this.bindEvents();
    this.updateLevelSelect();
    this.animate();
  }

  /* ----------------------------- Escena ----------------------------- */
  initLights() {
    this.hemi = new THREE.HemisphereLight(0x2a2018, 0x0a0805, 0.45);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe0b0, 1.6);
    this.sun.position.set(18, 30, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 70;
    this.sun.visible = false;
    this.scene.add(this.sun);

    // Pool fijo de luces puntuales para antorchas y lámparas. El número de
    // luces de la escena nunca cambia, así que three.js no recompila shaders.
    // Antes cada antorcha tenía su propia PointLight (26 en el nivel 1) y cada
    // bola de fuego/explosión creaba y destruía otra en pleno juego: eso
    // obligaba a recompilar todos los materiales y congelaba la imagen.
    this.torchLightPool = [];
    for (let i = 0; i < TORCH_LIGHTS; i++) {
      const l = new THREE.PointLight(0xffaa55, 0, 20, 2);
      this.scene.add(l);
      this.torchLightPool.push(l);
    }
    // Pool para el fogonazo de las explosiones (también de tamaño fijo).
    this.explosionLightPool = [];
    for (let i = 0; i < EXPLOSION_LIGHTS; i++) {
      const l = new THREE.PointLight(0xff8833, 0, 18, 2);
      this.scene.add(l);
      this.explosionLightPool.push({ light: l, t: 1e9 });
    }
  }

  // Coge una luz libre del pool para el fogonazo de una explosión. Si todas
  // están ocupadas se recicla la más antigua.
  acquireExplosionLight() {
    const pool = this.explosionLightPool;
    let slot = pool[0];
    for (const s of pool) if (s.t < slot.t) slot = s;
    slot.t = 0;
    return slot;
  }

  applyTheme(th) {
    this.scene.background = new THREE.Color(th.sky);
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.hemi.color.set(th.hemi[0]);
    this.hemi.groundColor.set(th.hemi[1]);
    this.hemi.intensity = th.hemi[2];
    if (th.sun) {
      this.sun.visible = true;
      this.sun.color.set(th.sun.color);
      this.sun.intensity = th.sun.intensity;
    } else {
      this.sun.visible = false;
    }
  }

  loadLevel(idx) {
    this.clearLevel();
    const def = LEVELS[idx];
    this.levelIndex = idx;
    this.levelName = def.name;
    this.bossType = def.bossType;
    this.bossName = def.bossName;
    const level = buildLevel(this.scene, def);
    this.walls = level.walls;
    this.wallMeshes = level.wallMeshes;
    this.floorMesh = level.floor;
    this.ceilingMesh = level.ceiling;
    this.enemySpawns = level.enemySpawns;
    this.pickups = level.pickups;
    this.torches = level.torches;
    this.playerStart = level.playerStart;
    this.bounds = level.bounds;
    this.levelDisposables = level.disposables;
    this.hasCeiling = def.theme.hasCeiling;
    this.buildWallGrid();
    this.applyTheme(def.theme);
  }

// Rejilla uniforme para consultar colisiones. Antes collides() recorría los
  // ~90 muros del mapa en cada llamada, y esa función la invocan todos los
  // enemigos (hasta 8 veces por fotograma cada uno) y todos los proyectiles.
  buildWallGrid() {
    // La rejilla cubre la extensión real de los muros, no la de `bounds`:
    // los muros del borde sobresalen de los límites jugables y si se quedaran
    // fuera de la rejilla el jugador podría atravesarlos.
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const w of this.walls) {
      if (w.minX < minX) minX = w.minX;
      if (w.maxX > maxX) maxX = w.maxX;
      if (w.minZ < minZ) minZ = w.minZ;
      if (w.maxZ > maxZ) maxZ = w.maxZ;
    }
    if (!this.walls.length) { minX = minZ = 0; maxX = maxZ = 1; }
    const CELL = 4;
    const cols = Math.max(1, Math.ceil((maxX - minX) / CELL));
    const rows = Math.max(1, Math.ceil((maxZ - minZ) / CELL));
    const grid = new Array(cols * rows).fill(null);
    for (const w of this.walls) {
      const x0 = Math.floor((w.minX - minX) / CELL), x1 = Math.floor((w.maxX - minX) / CELL);
      const z0 = Math.floor((w.minZ - minZ) / CELL), z1 = Math.floor((w.maxZ - minZ) / CELL);
      for (let cz = z0; cz <= z1; cz++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) continue;
          const k = cz * cols + cx;
          (grid[k] || (grid[k] = [])).push(w);
        }
      }
    }
    this.wallGrid = grid;
    this.wallGridCols = cols;
    this.wallGridRows = rows;
    this.wallGridCell = CELL;
    this.wallGridMin = { x: minX, z: minZ };
  }

  clearLevel() {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    this.boss = null;
    for (const fb of this.fireballs) this.scene.remove(fb.mesh);
    this.fireballs = [];
    this.orbQueue = [];
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.rockets = [];
    for (const a of this.arrows) this.scene.remove(a.mesh);
    this.arrows = [];
    for (const b of this.bolts) this.scene.remove(b.mesh);
    this.bolts = [];
    for (const p of this.particles) this.scene.remove(p);
    this.particles = [];
    // Las luces de explosión viven en un pool fijo: solo hay que apagarlas.
    for (const s of this.explosionLightPool) { s.t = 1e9; s.light.intensity = 0; }
    for (const p of this.pickups) this.scene.remove(p.group);
    this.pickups = [];
    for (const m of this.wallMeshes) this.scene.remove(m);
    this.wallMeshes = [];
    this.walls = [];
    for (const t of this.torches) this.scene.remove(t.group);
    this.torches = [];
    for (const l of this.torchLightPool) l.intensity = 0;
    if (this.floorMesh) this.scene.remove(this.floorMesh);
    if (this.ceilingMesh) this.scene.remove(this.ceilingMesh);
    this.floorMesh = null;
    this.ceilingMesh = null;
    // Libera la memoria de GPU del nivel anterior. Sin esto, cada cambio de
    // nivel deja buffers huérfanos y el rendimiento se degrada partida a partida.
    this.disposeLevelResources();
  }

  // Los recursos del nivel los crea buildLevel() y no se comparten con nada
  // fuera de él, salvo las texturas, que están cacheadas en textures.js.
  disposeLevelResources() {
    if (!this.levelDisposables) return;
    for (const o of this.levelDisposables) {
      if (!o) continue;
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    }
    this.levelDisposables = null;
  }

  /* ------------------------------ Armas ------------------------------ */
  initGun() {
    this.gun = new THREE.Group();
    this.gunBasePos = new THREE.Vector3(0, -0.45, -0.55);
    this.gun.position.copy(this.gunBasePos);
    this.recoil = 0;
    this.moving = false;
    this.firing = false;
    this.switchAnim = 0;
    this.currentWeapon = 0;

    this.weapons = buildWeapons();
    for (const w of this.weapons) this.gun.add(w.group);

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

    // Haz de luz del PRL-412 (arma experimental)
    const beamInner = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 1),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const beamHalo = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.1, 1),
      new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beamInner.frustumCulled = false;
    beamHalo.frustumCulled = false;
    this.prlBeam = new THREE.Group();
    this.prlBeam.add(beamInner, beamHalo);
    this.prlBeam.visible = false;
    this.prlBeamT = 0;
    this.scene.add(this.prlBeam);

    // Carga del PRL-412: mantener pulsado para cargar, soltar para disparar
    this.prlCharging = false;
    this.prlCharge = 0;
    this.prlChargeTime = 2;
    this.prlChargeFlashed = false;
    this.prlRays = [];

    // Los modelos 3D se sustituyen más tarde, cuando llegan: el juego es
    // jugable desde el primer fotograma con los armas procedurales.
    this.loadWeaponModels();
  }

  /* --------------------- Modelos 3D de las armas --------------------- */
  // Sustituye el arma procedural por su modelo .glb cuando esté disponible.
  // Cualquier fallo se ignora en silencio: el juego sigue con las primitivas.
  async loadWeaponModels() {
    let loader;
    try {
      loader = await createWeaponLoader();
    } catch (e) {
      return; // sin GLTFLoader: nada que hacer
    }
    // Entorno para que los metales de los .glb no se vean negros. Si falla,
    // los modelos cargan igualmente (solo Pearon más apagados).
    let env = null;
    try { env = await createMetalEnvironment(this.renderer); }
    catch (e) { console.warn('[armas] sin entorno PBR', e); }

    const indices = [0, 1, 4];
    let loaded = 0;
    await Promise.all(indices.map(async i => {
      const model = await loadWeaponModel(loader, i, env);
      if (!model) return;
      this.swapWeaponModel(i, model);
      loaded++;
    }));
    this.weaponEnv = env;
    if (loaded > 0 && this.state === 'playing') {
      this.log('MODELOS 3D: ' + loaded + '/3 ARMAS', false);
    }
  }

  swapWeaponModel(i, model) {
    const w = this.weapons[i];
    if (!w) return;
    this.gun.remove(w.group);
    model.visible = i === this.currentWeapon;
    this.gun.add(model);
    w.group = model;
  }

  switchWeapon(i) {
    if (i === this.currentWeapon) return;
    this.stopAim();
    this.currentWeapon = i;
    this.weapons.forEach((w, idx) => { w.group.visible = idx === i; });
    this.switchAnim = 1;
    this.shootCd = 0.25;
    this.firing = false;
    this.sfx.switchWeapon();
    this.log('ARMA: ' + this.weapons[i].name);
    this.updateHUD();
  }

  /* --------------------------- Estado de juego --------------------------- */
  resetGame(idx = 0) {
    this.loadLevel(idx);
    this.prepareLevel(true);
  }

  prepareLevel(resetStats) {
    if (resetStats) {
      this.health = 100;
      this.lives = 3;
      this.invulnT = 0;
      this.kills = 0;
      this.currentWeapon = 0;
      this.weapons.forEach((w, idx) => { w.group.visible = idx === 0; });
      this.godMode = false;
      this.timePlayed = 0;
      this.shotsFired = 0;
      this.shotsHit = 0;
      this.damageDealt = 0;
      this.damageTaken = 0;
    this.killsByWeapon = [0, 0, 0, 0];
      this.killStreak = 0;
      this.maxKillStreak = 0;
      this.prlCharging = false;
      this.prlCharge = 0;
      this.prlChargeFlashed = false;
      this.prlRays = [];
      this.resetPRLChargeVisual();
    }
    this.shootCd = 0;
    this.shake = 0;
    this.firing = false;
    document.getElementById('bossbar').classList.add('hidden');
    this.yaw = Math.PI;
    this.pitch = 0;
    this.player.x = this.playerStart.x;
    this.player.z = this.playerStart.z;
    this.player.y = 1.55;
    this.player.vy = 0;
    this.player.grounded = true;

    for (const s of this.enemySpawns) {
      const e = createEnemy(s.x, s.z, s.type);
      this.scene.add(e.group);
      this.enemies.push(e);
    }
    this.totalEnemies = this.enemies.length;
    this.updateHUD();
  }

  onBossDefeated() {
    this.boss = null;
    this.updateBossBar();
    if (this.levelIndex < LEVELS.length - 1) {
      this.showLevelClear();
    } else {
      this.gameOver(true);
    }
  }

  showLevelClear() {
    this.state = 'cleared';
    this.firing = false;
    document.exitPointerLock();
    this.sfx.levelClear();
    this.log('>>> NIVEL ' + (this.levelIndex + 1) + ' SUPERADO: ' + this.levelName, true);
    document.getElementById('clearTitle').textContent = 'NIVEL ' + (this.levelIndex + 1) + ' SUPERADO';
    document.getElementById('clearStats').textContent = this.kills + ' demonios eliminados · Vidas: ' + this.lives + '/' + this.maxLives;
    document.getElementById('clearNextName').textContent = LEVELS[this.levelIndex + 1].name;
    document.getElementById('levelClear').classList.remove('hidden');
  }

  continueToNextLevel() {
    document.getElementById('levelClear').classList.add('hidden');
    this.loadLevel(this.levelIndex + 1);
    this.prepareLevel(false);
    this.log('>>> NIVEL ' + (this.levelIndex + 1) + ' CARGADO: ' + this.levelName, true);
    this.levelBoot();
    this.state = 'playing';
    this.requestLock();
  }

  levelBoot() {
    const boot = document.getElementById('boot');
    const bootText = document.getElementById('bootText');
    const lines = [
      'DOOM.EXE v2.0 — CARGA DE NIVEL ' + (this.levelIndex + 1),
      'NIVEL: ' + this.levelName,
      'DETECTANDO ENEMIGOS... [OK]',
      'LISTO. C:\\DOOM>',
    ];
    boot.style.display = 'flex';
    boot.classList.remove('done');
    bootText.textContent = '';
    let i = 0;
    const type = () => {
      if (i >= lines.length) {
        setTimeout(() => {
          boot.classList.add('done');
          setTimeout(() => { boot.style.display = 'none'; }, 650);
        }, 350);
        return;
      }
      bootText.textContent += lines[i] + '\n';
      i++;
      setTimeout(type, 70);
    };
    setTimeout(type, 40);
  }

  /* ----------------------------- Eventos ----------------------------- */
  bindEvents() {
    document.getElementById('btnPlay').addEventListener('click', () => this.startGame());
    document.getElementById('btnExit').addEventListener('click', () => this.exitApp());
    document.getElementById('btnResume').addEventListener('click', () => this.resume());
    document.getElementById('btnMenu').addEventListener('click', () => this.toMenu());
    document.getElementById('btnAgain').addEventListener('click', () => this.startGame());
    document.getElementById('btnMenu2').addEventListener('click', () => this.toMenu());
    document.getElementById('btnContinue').addEventListener('click', () => this.continueToNextLevel());
    document.getElementById('btnClearMenu').addEventListener('click', () => this.toMenu());
    document.getElementById('btnLevelPrev').addEventListener('click', () => this.prevLevel());
    document.getElementById('btnLevelNext').addEventListener('click', () => this.nextLevel());

    document.addEventListener('keydown', e => {
      if (e.code === 'Backquote') {
        e.preventDefault();
        this.toggleConsole();
        return;
      }
      // Abrir la consola con ENTER (cuando estás jugando)
      if (e.code === 'Enter' && this.state === 'playing' && !this.consoleOpen) {
        e.preventDefault();
        this.toggleConsole();
        return;
      }
      if (this.consoleOpen) {
        if (e.code === 'Enter') { e.preventDefault(); this.runConsoleCommand(); }
        else if (e.code === 'Escape') { this.toggleConsole(); }
        return;
      }
      this.keys[e.code] = true;
      if (e.code === 'Space' && this.state === 'playing') this.tryJump();
      if (e.code === 'KeyM' && this.state === 'playing') this.cycleRadar();
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    document.addEventListener('keyup', e => { this.keys[e.code] = false; });

    document.addEventListener('mousemove', e => {
      if (this.state !== 'playing' || this.consoleOpen) return;
      const sens = this.aiming ? 0.0008 : 0.0022;
      this.yaw -= e.movementX * sens;
      this.pitch -= e.movementY * sens;
      this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
    });

    document.addEventListener('mousedown', e => {
      // Sin pointer lock el cursor aparece y la vista falla: re-bloquear con este clic
      if (this.state === 'playing' && !this.consoleOpen && !this.isTouch && document.pointerLockElement !== this.renderer.domElement) {
        e.preventDefault();
        this.requestLock();
        return;
      }
      if (this.state !== 'playing' || this.consoleOpen) return;
      if (e.button === 2) { this.startAim(); return; }
      if (e.button !== 0) return;
      this.firePress();
    });

    document.addEventListener('mouseup', e => {
      if (e.button === 2) { this.stopAim(); return; }
      if (e.button === 0) {
        this.firing = false;
        if (this.weapons[this.currentWeapon].prl) this.releasePRL();
      }
    });

    document.addEventListener('wheel', e => {
      if (this.state !== 'playing' || this.consoleOpen) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.switchWeapon((this.currentWeapon + dir + this.weapons.length) % this.weapons.length);
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.renderer.domElement;
      this.pointerLocked = locked;
      if (!locked && this.state === 'playing' && !this.consoleOpen && !this.isTouch) {
        this.pauseGame();
      }
    });

    // Chrome bloquea re-adquirir el lock ~1s tras perderlo: reintento automático
    document.addEventListener('pointerlockerror', () => {
      if (this.state === 'playing' && !this.consoleOpen) {
        setTimeout(() => {
          if (this.state === 'playing' && !this.consoleOpen && document.pointerLockElement !== this.renderer.domElement) {
            this.requestLock();
          }
        }, 1300);
      }
    });

        document.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => this.onResize());
    document.querySelectorAll('.btn').forEach(b => b.addEventListener('click', () => this.sfx.uiBeep()));

    /* --------------------- Controles táctiles (móvil) --------------------- */
    if (this.isTouch) this.bindTouchControls();
  }

  bindTouchControls() {
    const joyBase = document.getElementById('joyBase');
    const joyKnob = document.getElementById('joyKnob');
    let joyId = null, lookId = null, joyOrigin = null, lookLast = null;

    const onTargetButton = t => !!(t.target && t.target.closest && t.target.closest('.tbtn'));

    document.addEventListener('touchstart', e => {
      if (this.state !== 'playing' || this.consoleOpen) return;
      for (const t of e.changedTouches) {
        if (onTargetButton(t)) continue; // los botones tienen su propio manejador
        e.preventDefault();
        if (t.clientX < window.innerWidth * 0.45 && joyId === null) {
          // Zona izquierda: joystick virtual con origen donde tocas
          joyId = t.identifier;
          joyOrigin = { x: t.clientX, y: t.clientY };
          joyBase.style.left = (t.clientX - 60) + 'px';
          joyBase.style.top = (t.clientY - 60) + 'px';
          joyBase.classList.add('active');
          joyKnob.style.transform = 'translate(0px, 0px)';
        } else if (lookId === null) {
          // Zona derecha: arrastrar para mirar
          lookId = t.identifier;
          lookLast = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    document.addEventListener('touchmove', e => {
      if (this.state !== 'playing' || this.consoleOpen) return;
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          e.preventDefault();
          const dx = t.clientX - joyOrigin.x;
          const dy = t.clientY - joyOrigin.y;
          const max = 48; // radio del joystick
          const len = Math.hypot(dx, dy) || 1;
          const cl = Math.min(len, max);
          const nx = dx / len * cl, ny = dy / len * cl;
          joyKnob.style.transform = `translate(${nx}px, ${ny}px)`;
          this.joyVec = { x: nx / max, z: ny / max };
        } else if (t.identifier === lookId) {
          e.preventDefault();
          this.yaw -= (t.clientX - lookLast.x) * 0.006;
          this.pitch -= (t.clientY - lookLast.y) * 0.006;
          this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));
          lookLast = { x: t.clientX, y: t.clientY };
        }
      }
    }, { passive: false });

    const endTouch = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyId) {
          joyId = null;
          this.joyVec = null;
          joyBase.classList.remove('active');
        } else if (t.identifier === lookId) {
          lookId = null;
        }
      }
    };
    document.addEventListener('touchend', endTouch);
    document.addEventListener('touchcancel', endTouch);

    // Botones
    const bindBtn = (id, start, end) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); if (this.state === 'playing' && !this.consoleOpen) start(); }, { passive: false });
      if (end) el.addEventListener('touchend', e => { e.preventDefault(); e.stopPropagation(); end(); }, { passive: false });
    };

    bindBtn('btnFire', () => this.firePress(), () => this.fireRelease());
    bindBtn('btnJump', () => this.tryJump());
    bindBtn('btnSwap', () => this.switchWeapon((this.currentWeapon + 1) % this.weapons.length));
    bindBtn('btnAim', () => { if (this.aiming) this.stopAim(); else this.startAim(); });
    bindBtn('btnPauseM', () => { if (this.state === 'playing') this.pauseGame(); });
  }

  startGame() {
    this.sfx.init();
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('pause').classList.add('hidden');
    document.getElementById('end').classList.add('hidden');
    document.getElementById('levelClear').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.logEl.innerHTML = '';
    const idx = this.selectedLevel;
    this.log('INICIANDO DOOM.EXE');
    this.log('NIVEL ' + (idx + 1) + ': ' + LEVELS[idx].name);
    this.resetGame(idx);
    this.state = 'playing';
    this.firing = false;
    if (this.isTouch) this.tryLandscape();
    this.requestLock();
  }

  // En móvil: pantalla completa + bloqueo horizontal (Android).
  // Si el navegador no lo permite (iOS), el aviso #rotateHint pide girar.
  tryLandscape() {
    try {
      const el = document.documentElement;
      const fs = el.requestFullscreen ? el.requestFullscreen() : Promise.resolve();
      Promise.resolve(fs).then(() => {
        if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape');
      }).catch(() => { /* iOS y otros: queda el aviso de girar */ });
    } catch (err) { /* noop */ }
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
    document.getElementById('levelClear').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('menu').classList.remove('hidden');
  }

  requestLock() {
    if (this.isTouch) return; // en móvil no hay pointer lock
    try { this.renderer.domElement.requestPointerLock(); }
    catch (err) { /* fallback: se juega sin puntero bloqueado */ }
  }

  // Disparo (compartido entre ratón y botón táctil)
  firePress() {
    this.firing = true;
    const w = this.weapons[this.currentWeapon];
    if (w.prl) this.startPRLCharge();
    else if (!w.auto) this.shoot();
  }

  fireRelease() {
    this.firing = false;
    if (this.weapons[this.currentWeapon].prl) this.releasePRL();
  }

  pauseGame() {
    this.stopAim();
    this.state = 'paused';
    this.firing = false;
    document.getElementById('pause').classList.remove('hidden');
  }

  /* --------------------------- Selector de nivel --------------------------- */
  updateLevelSelect() {
    const lv = LEVELS[this.selectedLevel];
    const n = countEnemies(lv);
    document.getElementById('levelSelectName').textContent = 'NIVEL ' + (this.selectedLevel + 1) + ' · ' + lv.name;
    document.getElementById('levelSelectDesc').textContent = 'JEFE: ' + lv.bossName + ' · ENEMIGOS: ' + n.total;
  }

  prevLevel() {
    this.selectedLevel = (this.selectedLevel - 1 + LEVELS.length) % LEVELS.length;
    this.sfx.uiBeep();
    this.updateLevelSelect();
  }

  nextLevel() {
    this.selectedLevel = (this.selectedLevel + 1) % LEVELS.length;
    this.sfx.uiBeep();
    this.updateLevelSelect();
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
    this.renderer.setPixelRatio(this.maxPixelRatio * this.pixelScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /* ------------------------------ Bucle ------------------------------ */
  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    if (this.state === 'playing' && !this.consoleOpen) {
      this.timePlayed += dt;
      this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateFireballs(dt);
      this.updateArrows(dt);
      this.updateBolts(dt);
      this.updateRockets(dt);
      this.updatePickups(dt);
      this.updateGun(dt);
      this.animateGun();
      this.updatePRLCharge(dt);
      this.updateBossBar();
      this.updateSysStats(dt);
    }
    this.updateParticles(dt);
    this.updatePRLBeam(dt);

    if (this.faceFlashT > 0) this.faceFlashT = Math.max(0, this.faceFlashT - dt);
    if (this.invulnT > 0) this.invulnT = Math.max(0, this.invulnT - dt);
    // La cara solo cambia con la vida o al recibir daño: no hace falta
    // redibujarla en los ~60 fotogramas por segundo en los que no cambia.
    const faceState = this.faceFlashT > 0 ? 3 : this.health > 50 ? 0 : this.health > 25 ? 1 : 2;
    if (faceState !== this._faceState) { this._faceState = faceState; this.drawFace(); }
    // Oculta el cursor del sistema mientras se juega (seguro aunque falte el
    // pointer lock). classList en cada fotograma provocaba recálculos de estilo.
    const hideCursor = this.state === 'playing' && !this.consoleOpen;
    if (hideCursor !== this._hideCursor) {
      this._hideCursor = hideCursor;
      document.body.classList.toggle('hide-cursor', hideCursor);
    }
    // El radar a 30 Hz: es un canvas 2D y a 60 Hz solo gastaba CPU.
    this._radarT = (this._radarT || 0) + dt;
    if (this._radarT >= 1 / 30) { this._radarT = 0; this.updateRadar(); }

    const camX = this.player.x;
    const camZ = this.player.z;
    let sy = this.player.y, sz = 0;

    this.updateTorches();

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

  /* ------------------------------ Jugador ------------------------------ */
  updateTorches() {
    const t = this.clock.elapsedTime;
    const pool = this.torchLightPool;

    // Parpadeo de la llama en todas las antorchas: solo cambia la escala, es
    // gratis y no toca la iluminación.
    for (const tor of this.torches) {
      const f = Math.sin(t * 9 + tor.phase) * 0.22 + Math.sin(t * 23 + tor.phase * 2.3) * 0.12;
      tor._f = f;
      tor.flame.scale.setScalar(1 + f * 0.8);
      const dx = tor.x - this.player.x, dz = tor.z - this.player.z;
      tor._d2 = dx * dx + dz * dz;
    }

    // Solo las `pool.length` antorchas más cercanas reciben una luz real. Con
    // 26 luces puntuales cada fragmento de la pantalla pagaba 26|Per-fragment
    // lighting, y ahora paga 4.
    const n = Math.min(pool.length, this.torches.length);
    const near = this._nearTorches || (this._nearTorches = []);
    near.length = 0;
    for (const tor of this.torches) {
      if (near.length < n) {
        near.push(tor);
        if (near.length === n) near.sort((a, b) => a._d2 - b._d2);
      } else if (tor._d2 < near[n - 1]._d2) {
        near[n - 1] = tor;
        near.sort((a, b) => a._d2 - b._d2);
      }
    }
    for (let i = 0; i < pool.length; i++) {
      const l = pool[i];
      const tor = near[i];
      if (!tor) { l.intensity = 0; continue; }
      l.position.set(tor.x, tor.y, tor.z);
      l.color.setHex(tor.color);
      l.distance = tor.range;
      l.intensity = tor.base * (1 + tor._f);
    }
  }

  /* --------------------------- Terminal (log) --------------------------- */
  log(msg, warn) {
    const line = document.createElement('div');
    line.className = 'log-line' + (warn ? ' log-warn' : '');
    line.textContent = '> ' + msg;
    this.logEl.prepend(line);
    while (this.logEl.children.length > 7) this.logEl.removeChild(this.logEl.lastChild);
    if (this.state === 'playing') this.sfx.logBlip();
  }

  updateSysStats(dt) {
    this.frameCount++;
    this.adaptResolution(dt);
    if (this.frameCount % 15 !== 0) return;
    document.getElementById('stFps').textContent = Math.round(1 / dt);
    document.getElementById('stMs').textContent = (dt * 1000).toFixed(1);
    document.getElementById('stX').textContent = this.player.x.toFixed(1);
    document.getElementById('stZ').textContent = this.player.z.toFixed(1);
    if (performance.memory) {
      document.getElementById('stRam').textContent = Math.round(performance.memory.usedJSHeapSize / 1048576);
    }
    const secs = Math.floor(this.timePlayed);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    document.getElementById('stTime').textContent = mm + ':' + ss;
  }

  // Ajusta la resolución interna para mantener la fluidez. Sube y baja en pasos
  // pequeños y con histéresis para que no oscile entre dos valores.
  adaptResolution(dt) {
    this._resAcc = (this._resAcc || 0) + dt;
    this._resFrames = (this._resFrames || 0) + 1;
    if (this._resAcc < 1) return;
    const fps = this._resFrames / this._resAcc;
    this._resAcc = 0;
    this._resFrames = 0;
    let s = this.pixelScale;
    if (fps < 45) s -= 0.1;
    else if (fps > 58) s += 0.05;
    s = Math.max(0.5, Math.min(1, s));
    if (Math.abs(s - this.pixelScale) > 0.001) {
      this.pixelScale = s;
      this.renderer.setPixelRatio(this.maxPixelRatio * s);
    }
  }

  /* --------------------------- Radar --------------------------- */
  cycleRadar() {
    this.radarMode = (this.radarMode + 1) % 3;
    this.radarAsciiEl.classList.toggle('hidden', this.radarMode !== 0);
    this.radarEl.style.display = this.radarMode === 0 ? 'none' : 'block';
    this.log('RADAR: ' + (this.radarMode === 0 ? 'ASCII' : this.radarMode === 1 ? 'CIRCULAR (FRENTE ARRIBA)' : 'CIRCULAR (NORTE FIJO)'));
  }

  updateRadar() {
    // El modo solo cambia a petición del jugador: evita tocar el DOM en cada
    // actualización del radar.
    if (this._radarModeShown !== this.radarMode) {
      this._radarModeShown = this.radarMode;
      this.radarAsciiEl.classList.toggle('hidden', this.radarMode !== 0);
      this.radarEl.style.display = this.radarMode === 0 ? 'none' : 'block';
    }
    if (this.radarMode === 0) this.renderRadarAscii();
    else this.renderRadarCircle();
  }

  renderRadarAscii() {
    const COLS = 17, ROWS = 11;
    const b = this.bounds;
    const grid = [];
    for (let i = 0; i < ROWS; i++) grid.push(new Array(COLS).fill('.'));
    const cx = v => Math.min(COLS - 1, Math.max(0, Math.round(((v - b.minX) / (b.maxX - b.minX)) * (COLS - 1))));
    const cz = v => Math.min(ROWS - 1, Math.max(0, Math.round(((v - b.minZ) / (b.maxZ - b.minZ)) * (ROWS - 1))));

    // Flecha de orientación del jugador (hacia dónde mira)
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    let pg = '@';
    if (Math.abs(fx) > Math.abs(fz)) pg = fx > 0 ? '>' : '<';
    else pg = fz > 0 ? 'v' : '^';
    grid[cz(this.player.z)][cx(this.player.x)] = pg;

    // Enemigos por tipo; el jefe parpadea
    const bossAlive = this.enemies.some(e => !e.dying && e.isBoss);
    this.radarBlink ^= 1;
    for (const e of this.enemies) {
      if (e.dying) continue;
      const x = cx(e.group.position.x);
      const z = cz(e.group.position.z);
      if (grid[z][x] !== '.') continue;
      if (e.isBoss) grid[z][x] = this.radarBlink ? '!' : '*';
      else if (e.type === 'fly') grid[z][x] = 'V';
      else if (e.type === 'archer') grid[z][x] = 'A';
      else if (e.type === 'warlock') grid[z][x] = 'W';
      else grid[z][x] = 'E';
    }

    for (const p of this.pickups) {
      const x = cx(p.x);
      const z = cz(p.z);
      if (grid[z][x] === '.') grid[z][x] = '+';
    }

    // Marco con el punto cardinal "N" fijo arriba
    const border = ('+' + '-'.repeat(COLS) + '+').split('');
    border[Math.floor(border.length / 2)] = 'N';
    const top = border.join('');
    const bottom = '+' + '-'.repeat(COLS) + '+';

    // Brújula: rumbo actual
    const boss = this.enemies.some(e => !e.dying && e.isBoss);
    this.radarAsciiEl.classList.toggle('boss-alert', boss);
    this.radarAsciiEl.textContent = top + '\n|' + grid.map(r => r.join('')).join('|\n|') + '|\n' + bottom + '\nRUMBO: ' + this.headingName();
  }

  // Radar circular estilo Halo: jugador en el centro, contactos como puntos
  renderRadarCircle() {
    const c = this.radarCtx;
    const S = this.radarEl.width;          // 136
    const cx = S / 2, cy = S / 2;
    const R = S / 2 - 4;                    // radio del círculo
    const RANGE = 18;                       // unidades de mundo visibles
    const t = this.clock.elapsedTime;

    c.clearRect(0, 0, S, S);

    // Círculo de fondo
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.fillStyle = 'rgba(8, 2, 2, 0.78)';
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = '#b83020';
    c.stroke();

    const yaw = this.radarMode === 2 ? 0 : this.yaw; // norte fijo: yaw=0
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const scale = R / RANGE;

    // Barrido de radar (línea que gira)
    const sweep = t * 2.2 + (this.radarMode === 2 ? 0 : this.yaw);
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.sin(sweep) * R, cy - Math.cos(sweep) * R);
    c.strokeStyle = 'rgba(255, 90, 40, 0.28)';
    c.lineWidth = 1;
    c.stroke();

    // Marca del norte
    c.save();
    c.translate(cx, cy);
    const nAngle = this.radarMode === 2 ? 0 : Math.atan2(-syw, -cyw);
    c.rotate(nAngle);
    c.fillStyle = 'rgba(255, 200, 120, 0.9)';
    c.font = '10px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('N', 0, -(R - 6));
    c.restore();

    // Proyección de un punto del mundo al radar
    const proj = (wx, wz) => {
      const dx = wx - this.player.x;
      const dz = wz - this.player.z;
      const px = (dx * cyw - dz * syw) * scale;
      const py = (dx * syw + dz * cyw) * scale;
      const d = Math.hypot(px, py);
      if (d > R) return null;
      return { x: cx + px, y: cy + py, d };
    };

    // Contactos
    this.radarBlink ^= 1;
    const bossAlive = this.enemies.some(e => !e.dying && e.isBoss);

    for (const e of this.enemies) {
      if (e.dying) continue;
      const p = proj(e.group.position.x, e.group.position.z);
      if (!p) continue;
      c.beginPath();
      if (e.isBoss) {
        c.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        c.fillStyle = this.radarBlink ? '#ff2a1a' : '#ff8a3a';
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = '#fff';
        c.stroke();
      } else {
        c.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        c.fillStyle = '#ff3a2a';
        c.fill();
      }
    }

    for (const pk of this.pickups) {
      const p = proj(pk.x, pk.z);
      if (!p) continue;
      c.beginPath();
      c.arc(p.x, p.y, 2, 0, Math.PI * 2);
      c.fillStyle = '#3aff5a';
      c.fill();
    }

    // Flecha del jugador en el centro
    c.save();
    c.translate(cx, cy);
    const arrowRot = this.radarMode === 2 ? Math.atan2(-Math.sin(this.yaw), Math.cos(this.yaw)) : 0;
    c.rotate(arrowRot);
    c.beginPath();
    c.moveTo(0, -6);
    c.lineTo(-4, 5);
    c.lineTo(4, 5);
    c.closePath();
    c.fillStyle = '#fff';
    c.fill();
    c.strokeStyle = '#333';
    c.lineWidth = 1;
    c.stroke();
    c.restore();

    this.radarEl.classList.toggle('boss-alert', bossAlive);
  }

  headingName() {
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const ang = Math.atan2(fx, -fz) * 180 / Math.PI;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    return dirs[Math.round(((ang + 360) % 360) / 45) % 8];
  }

  /* --------------------------- Cara clásica DOOM --------------------------- */
  drawFace() {
    const c = this.faceCtx;
    c.clearRect(0, 0, 64, 64);
    const hurt = this.faceFlashT > 0;
    const hp = this.health;
    let state = hp > 50 ? 0 : hp > 25 ? 1 : 2;
    if (hurt) state = 3;

    // Cabeza (más clara para que resalte sobre el fondo)
    c.fillStyle = state === 2 ? '#9a3a22' : '#c06040';
    c.fillRect(11, 8, 42, 40);

    // Ojos
    if (state === 0 || state === 1) {
      c.fillStyle = '#200505';
      const w = state === 0 ? 8 : 6;
      c.fillRect(19, 18, w, 10);
      c.fillRect(37, 18, w, 10);
    } else {
      c.strokeStyle = '#ff3020';
      c.lineWidth = 4;
      const pairs = [[19, 18, 27, 28], [27, 18, 19, 28], [37, 18, 45, 28], [45, 18, 37, 28]];
      for (const [x1, y1, x2, y2] of pairs) {
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
    }

    // Boca
    c.strokeStyle = '#2a0a05';
    c.lineWidth = 4;
    if (state === 0) {
      c.beginPath(); c.moveTo(19, 40); c.quadraticCurveTo(32, 49, 45, 40); c.stroke();
    } else {
      c.beginPath(); c.moveTo(19, 45); c.quadraticCurveTo(32, 37, 45, 45); c.stroke();
    }

    // Sangre
    if (state >= 1) {
      c.fillStyle = '#ff3020';
      c.fillRect(13, 28, 7, 8);
      c.fillRect(44, 27, 7, 10);
    }
    if (state >= 2) {
      c.fillRect(27, 10, 10, 5);
      c.fillRect(11, 44, 8, 4);
      c.fillRect(45, 42, 8, 4);
    }
  }

  updatePlayer(dt) {
    // Salto y gravedad
    this.player.vy -= 24 * dt;
    this.player.y += this.player.vy * dt;
    if (this.player.y <= 1.55) {
      this.player.y = 1.55;
      this.player.vy = 0;
      this.player.grounded = true;
    } else {
      this.player.grounded = false;
    }

    let dx = 0, dz = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dz -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dz += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;
    // Joystick virtual (móvil)
    if (this.joyVec) { dx += this.joyVec.x; dz += this.joyVec.z; }
    this.moving = (dx !== 0 || dz !== 0);

    const px0 = this.player.x;
    const pz0 = this.player.z;
    const baseSpeed = (this.keys['ShiftLeft'] || this.keys['ShiftRight']) ? 9 : 6;
    const speed = this.aiming ? baseSpeed * 0.45 : baseSpeed;
    if (dx !== 0 || dz !== 0) {
      const len = Math.hypot(dx, dz);
      const mx = Math.sin(this.yaw) * (dz / len) + Math.cos(this.yaw) * (dx / len);
      const mz = Math.cos(this.yaw) * (dz / len) - Math.sin(this.yaw) * (dx / len);
      const px = this.player.x + mx * speed * dt;
      const pz = this.player.z + mz * speed * dt;
      if (!this.collides(px, this.player.z)) this.player.x = px;
      if (!this.collides(this.player.x, pz)) this.player.z = pz;
    }
    this.player.vx = dt > 0 ? (this.player.x - px0) / dt : 0;
    this.player.vz = dt > 0 ? (this.player.z - pz0) / dt : 0;

    // Pasos: suenan solo al caminar/correr en el suelo
    if (this.moving && this.player.grounded) {
      this.stepT -= dt;
      if (this.stepT <= 0) {
        this.sfx.step();
        this.stepT = speed > 6 ? 0.3 : 0.42;
      }
    } else {
      this.stepT = 0.12; // el primer paso suena casi al empezar a moverse
    }
  }

  tryJump() {
    if (!this.player.grounded) return;
    this.player.vy = 7.6;
    this.player.grounded = false;
    this.sfx.jump();
  }

  /* --------------------- Mira del francotirador --------------------- */
  startAim() {
    const w = this.weapons[this.currentWeapon];
    if (!w.sniper || this.aiming) return;
    this.aiming = true;
    this.camera.fov = 20;
    this.camera.updateProjectionMatrix();
    w.group.visible = false;
    document.getElementById('scope').classList.remove('hidden');
  }

  stopAim() {
    if (!this.aiming) return;
    this.aiming = false;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();
    this.weapons[this.currentWeapon].group.visible = true;
    document.getElementById('scope').classList.add('hidden');
  }

  collides(x, z, r = this.player.r, h = 0) {
    const b = this.bounds;
    if (x - r < b.minX || x + r > b.maxX || z - r < b.minZ || z + r > b.maxZ) return true;
    const grid = this.wallGrid;
    if (!grid) return this.collidesSlow(x, z, r, h);
    const CELL = this.wallGridCell;
    const min = this.wallGridMin;
    const cols = this.wallGridCols;
    const cx0 = Math.floor((x - r - min.x) / CELL), cx1 = Math.floor((x + r - min.x) / CELL);
    const cz0 = Math.floor((z - r - min.z) / CELL), cz1 = Math.floor((z + r - min.z) / CELL);
    const rows = this.wallGridRows;
    for (let cz = cz0; cz <= cz1; cz++) {
      if (cz < 0 || cz >= rows) continue;
      for (let cx = cx0; cx <= cx1; cx++) {
        if (cx < 0 || cx >= cols) continue;
        const cell = grid[cz * cols + cx];
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const w = cell[i];
          if (h > w.h) continue; // proyectil que vuela por encima de este muro
          if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) return true;
        }
      }
    }
    return false;
  }

  collidesSlow(x, z, r, h) {
    for (const w of this.walls) {
      if (h > w.h) continue;
      if (x + r > w.minX && x - r < w.maxX && z + r > w.minZ && z - r < w.maxZ) return true;
    }
    return false;
  }

  damagePlayer(amount) {
    if (this.state !== 'playing') return;
    if (this.godMode) return;
    if (this.invulnT > 0) return;
    this.health -= amount;
    this.damageTaken += amount;
    this.killStreak = 0;
    this.faceFlashT = 0.3;
    this.shake = 0.6;
    this.sfx.hurt();
    this.log('-' + amount + ' VIDA', true);
    const dmg = document.getElementById('damage');
    dmg.classList.add('flash');
    setTimeout(() => dmg.classList.remove('flash'), 120);
    this.updateHUD();
    if (this.health <= 0) this.onPlayerDeath();
  }

  onPlayerDeath() {
    this.lives--;
    if (this.lives <= 0) {
      this.health = 0;
      this.updateHUD();
      this.gameOver(false);
      return;
    }
    this.showLifeLost();
    this.health = 100;
    this.invulnT = 1.5;
    this.killStreak = 0;
    this.shake = 0.6;
    this.player.x = this.playerStart.x;
    this.player.z = this.playerStart.z;
    this.player.y = 1.55;
    this.player.vy = 0;
    this.player.grounded = true;
    this.yaw = Math.PI;
    this.pitch = 0;
    this.sfx.hurt();
    this.log('VIDA PERDIDA · QUEDAN ' + this.lives + '/' + this.maxLives, true);
    const dmg = document.getElementById('damage');
    dmg.classList.add('flash');
    setTimeout(() => dmg.classList.remove('flash'), 120);
    this.updateHUD();
  }

  // Combo visual + sonoro al perder una vida (respawneo)
  showLifeLost() {
    const df = document.getElementById('deathFlash');
    df.classList.add('flash');
    setTimeout(() => df.classList.remove('flash'), 520);

    const msg = document.getElementById('deathMsg');
    document.getElementById('deathMsgTitle').textContent = '¡HAS CAÍDO!';
    document.getElementById('deathMsgSub').textContent = 'VIDAS RESTANTES: ' + this.lives + '/' + this.maxLives;
    msg.classList.remove('hidden');
    msg.classList.add('show');
    setTimeout(() => {
      msg.classList.remove('show');
      msg.classList.add('hidden');
    }, 1650);

    const lives = document.getElementById('lives');
    lives.classList.add('pulse');
    setTimeout(() => lives.classList.remove('pulse'), 920);

    this.sfx.death();
  }

  /* --------------------------- Consola interactiva --------------------------- */
  toggleConsole() {
    if (this.consoleOpen) {
      this.consoleOpen = false;
      this.consoleEl.classList.add('hidden');
      this.consoleInput.blur();
      if (this.pausedForConsole) {
        this.pausedForConsole = false;
        if (this.state === 'playing') this.requestLock();
      }
    } else {
      this.consoleOpen = true;
      this.consoleOutEl.innerHTML = '';
      this.consoleOut('CONSOLA DEL INFIERNO — ESCRIBE HELP PARA VER COMANDOS');
      this.consoleEl.classList.remove('hidden');
      this.consoleInput.focus();
      if (this.state === 'playing') {
        this.pausedForConsole = true;
        document.exitPointerLock();
      }
    }
  }

  consoleOut(text, warn) {
    const div = document.createElement('div');
    div.textContent = text;
    if (warn) div.className = 'warn';
    this.consoleOutEl.appendChild(div);
    this.consoleOutEl.scrollTop = this.consoleOutEl.scrollHeight;
  }

  runConsoleCommand() {
    const raw = this.consoleInput.value.trim();
    this.consoleInput.value = '';
    if (!raw) return;
    this.consoleOut('DOOM> ' + raw);
    this.execCommand(raw);
  }

  execCommand(raw) {
    const parts = raw.toLowerCase().split(/\s+/);
    const cmd = parts[0];
    const arg = parts[1];

    switch (cmd) {
      case 'help':
        this.consoleOut('COMANDOS: help · version · god · hp <0-100> · weapon <0-3 o nombre> · level · coords · killall · boss · radar <ascii|frente|norte> · cls');
        break;
      case 'radar':
        if (arg === 'ascii') this.radarMode = 0;
        else if (arg === 'norte') this.radarMode = 2;
        else this.radarMode = 1;
        this.radarAsciiEl.classList.toggle('hidden', this.radarMode !== 0);
        this.radarEl.style.display = this.radarMode === 0 ? 'none' : 'block';
        this.consoleOut('RADAR: ' + (this.radarMode === 0 ? 'ASCII' : this.radarMode === 1 ? 'CIRCULAR (FRENTE ARRIBA)' : 'CIRCULAR (NORTE FIJO)'));
        break;
      case 'version':
        this.consoleOut('DOOM.EXE v2.0 — TERMINAL DEL INFIERNO');
        break;
      case 'god':
        this.godMode = !this.godMode;
        this.consoleOut(this.godMode ? 'MODO INMORTAL ACTIVADO' : 'MODO INMORTAL DESACTIVADO', !this.godMode);
        break;
      case 'hp': {
        const v = parseInt(arg, 10);
        if (!isNaN(v)) {
          this.health = Math.max(0, Math.min(100, v));
          this.updateHUD();
          this.consoleOut('VIDA: ' + this.health);
        } else {
          this.consoleOut('USO: hp <0-100>', true);
        }
        break;
      }
      case 'weapon': {
        let idx = parseInt(arg, 10);
        if (isNaN(idx)) {
          idx = this.weapons.findIndex(w => w.name.toLowerCase() === raw.slice(7).trim().toLowerCase());
        }
        if (idx >= 0 && idx < this.weapons.length) {
          this.switchWeapon(idx);
          this.consoleOut('ARMA: ' + this.weapons[idx].name);
        } else {
          this.consoleOut('USO: weapon <0-3 o nombre>', true);
        }
        break;
      }
      case 'level':
        this.consoleOut('NIVEL ' + (this.levelIndex + 1) + ': ' + this.levelName + ' · ENEMIGOS: ' + this.enemies.filter(e => !e.dying).length);
        break;
      case 'coords':
        this.consoleOut('X=' + this.player.x.toFixed(1) + ' · Z=' + this.player.z.toFixed(1));
        break;
      case 'killall': {
        let n = 0;
        for (const e of this.enemies.slice()) {
          if (!e.isBoss && !e.dying) { e.takeDamage(99999, this); n++; }
        }
        this.consoleOut(n + ' ENEMIGOS ELIMINADOS');
        break;
      }
      case 'boss':
        if (this.boss) this.consoleOut('EL BOSS YA ESTA ACTIVO');
        else if (this.state === 'playing') this.spawnBoss();
        else this.consoleOut('INICIA LA PARTIDA PRIMERO', true);
        break;
      case 'cls':
        this.consoleOutEl.innerHTML = '';
        this.logEl.innerHTML = '';
        break;
      default:
        this.consoleOut('COMANDO NO RECONOCIDO: ' + raw + ' — ESCRIBE HELP', true);
    }
  }

  /* ----------------------------- Enemigos ----------------------------- */
  spawnBoss() {
    if (this.boss) return;
    const e = createEnemy(0, 0, this.bossType);
    this.scene.add(e.group);
    this.enemies.push(e);
    this.boss = e;
    this.sfx.bossRoar();
    this.showBossAlert();
    this.log('>>> BOSS DETECTADO: ' + this.bossName, true);
    this.updateHUD();
    this.updateBossBar();
  }

  showBossAlert() {
    const el = document.getElementById('bossAlert');
    document.getElementById('bossAlertName').textContent = this.bossName;
    el.classList.remove('hidden');
    el.classList.remove('active');
    void el.offsetWidth; // reinicia la animación
    el.classList.add('active');
    this.shake = Math.min(1, this.shake + 0.5);
    setTimeout(() => el.classList.remove('active'), 2100);
    setTimeout(() => el.classList.add('hidden'), 2600);
  }

  updateBossBar() {
    const bar = document.getElementById('bossbar');
    if (!this.boss) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    document.getElementById('bosslabel').textContent = this.bossName || 'BOSS';
    const pct = Math.max(0, Math.round(this.boss.health / this.boss.maxHealth * 100));
    document.getElementById('bossfill').style.width = pct + '%';
  }

  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].update(dt, this)) {
        this.scene.remove(this.enemies[i].group);
        this.enemies.splice(i, 1);
      }
    }
  }

  shootFireball(x, z, ang, y = 1.3, turn = 0, destructible = false) {
    const mesh = new THREE.Mesh(this.fireballGeo, this.fireballMat);
    mesh.position.set(x, y, z);
    // Halo aditivo en vez de PointLight: el dragón puede soltar 7 orbes de
    // golpe y cada luz nueva provocaba una recompilación de shaders.
    const glow = new THREE.Mesh(this.glowGeo, this.glowMat);
    glow.scale.setScalar(0.55);
    mesh.add(glow);
    this.scene.add(mesh);
    this.fireballs.push({ mesh, x, z, bx: x, bz: z, y, y0: y, turn, destructible, hp: destructible ? 2 : 0, vx: Math.cos(ang) * 6, vz: Math.sin(ang) * 6, life: 5, wob: Math.random() * Math.PI * 2 });
    this.sfx.fireball();
  }

  spawnFireball(e) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    this.shootFireball(e.x, e.z, Math.atan2(dz, dx));
  }

  // Aliento de fuego del dragón: cono de bolas de fuego con seguimiento
  dragonBreath(e) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const base = Math.atan2(dz, dx);
    const y = e.flyY; // nacen desde el cuerpo del dragón (en vuelo)
    const turn = e.enraged ? 6 : 4;
    const n = e.enraged ? 7 : 5;
    const half = Math.floor(n / 2);
    // Ráfaga escalonada: cada orbe sale uno tras otro (cada ~150 ms)
    // desde la posición actual del dragón, en abanico lateral
    let k = 0;
    for (let i = -half; i <= half; i++) {
      this.orbQueue.push({ e, base, y, turn, i, t: k * 0.15 });
      k++;
    }
    this.sfx.dragonRoar();
  }

  // Orbes del ogro enrage: homing como el dragón, pero destructibles con disparos
  ogreOrbs(e) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const base = Math.atan2(dz, dx);
    const n = 5;
    const half = Math.floor(n / 2);
    for (let i = -half; i <= half; i++) {
      const off = i * 0.85;
      const px = e.x - Math.sin(base) * off;
      const pz = e.z + Math.cos(base) * off;
      this.shootFireball(px, pz, base + i * 0.08, 1.6, 5, true);
    }
  }

  // Los orbes de los bosses se pueden disparar: reciben daño por disparo,
// animación pequeña al recibir daño y explosión grande al destruirse
hitFireball(i) {
    const fb = this.fireballs[i];
    this.shotsHit++;
    fb.hp--;
    if (fb.hp <= 0) {
      this.destroyFireball(i);
    } else {
      this.sparkAt(fb.mesh.position);
      this.sfx.orbHit();
    }
  }

  // Destruye un orbe con una explosión real (grande)
  destroyFireball(i) {
    const fb = this.fireballs[i];
    this.burstAt(fb.mesh.position);
    this.scene.remove(fb.mesh);
    this.fireballs.splice(i, 1);
    this.sfx.orbPop();
  }

  updateFireballs(dt) {
    this.fireballPhase += dt;
    // Ráfagas escalonadas: lanzar los orbes pendientes uno tras otro
    for (let i = this.orbQueue.length - 1; i >= 0; i--) {
      const q = this.orbQueue[i];
      q.t -= dt;
      if (q.t <= 0) {
        if (!q.e.dying) {
          const off = q.i * 1.1;
          const px = q.e.x - Math.sin(q.base) * off;
          const pz = q.e.z + Math.cos(q.base) * off;
          this.shootFireball(px, pz, q.base + q.i * 0.06, q.y, q.turn, true);
        }
        this.orbQueue.splice(i, 1);
      }
    }

    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.life -= dt;

      // Orbes con seguimiento: giran hacia el jugador (con predicción),
      // descienden en arco desde que nacen y serpentean lateralmente
      let sp = 0;
      if (fb.turn > 0 && this.state === 'playing') {
        const leadX = this.player.x + (this.player.vx || 0) * 0.3;
        const leadZ = this.player.z + (this.player.vz || 0) * 0.3;
        const dx = leadX - fb.x;
        const dz = leadZ - fb.z;
        const d = Math.hypot(dx, dz);
        sp = Math.hypot(fb.vx, fb.vz);
        const targetSp = d < 6 ? 4.2 : 6;
        const ns = sp + (targetSp - sp) * Math.min(1, dt * 2);
        const ca = Math.atan2(fb.vz, fb.vx);
        const ta = Math.atan2(dz, dx);
        let da = ta - ca;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        const na = ca + Math.max(-fb.turn * dt, Math.min(fb.turn * dt, da));
        fb.vx = Math.cos(na) * ns;
        fb.vz = Math.sin(na) * ns;

        // Descenso gradual en arco: cuanto más cerca, más bajo (trayectoria diagonal)
        const frac = Math.min(1, d / 14);
        const targetY = 1.5 + (fb.y0 - 1.5) * frac * frac;
        fb.y += (targetY - fb.y) * Math.min(1, dt * 3);
      }

      // Trayectoria base (sin ondulación)
      fb.bx += fb.vx * dt;
      fb.bz += fb.vz * dt;

      // Vuelo serpenteante: desplazamiento sinusoidal puro perpendicular
      // a la trayectoria base (a ambos lados, sin que el homing lo absorba)
      if (sp > 0.01) {
        const w = Math.sin(this.fireballPhase * 4.5 + fb.wob) * 1.2;
        fb.x = fb.bx + (-fb.vz / sp) * w;
        fb.z = fb.bz + (fb.vx / sp) * w;
      } else {
        fb.x = fb.bx;
        fb.z = fb.bz;
      }

      fb.mesh.position.set(fb.x, fb.y + Math.sin(this.clock.elapsedTime * 9) * 0.05, fb.z);
      fb.mesh.scale.setScalar(1 + Math.sin(this.clock.elapsedTime * 18) * 0.25);
      // Los orbes con seguimiento ignoran obstáculos (solo el borde los detiene): vuelan alto y se clavan en el jugador
      const hitWall = fb.life <= 0 || this.collides(fb.x, fb.z, 0.12, fb.turn > 0 ? Infinity : fb.y);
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

  /* --------------------------- Proyectiles nuevos --------------------------- */
  spawnArrow(e) {
    const mesh = new THREE.Mesh(this.arrowGeo, this.arrowMat);
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    mesh.position.set(e.x, 1.35, e.z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.y = Math.atan2(dx, dz);
    this.scene.add(mesh);
    this.arrows.push({ mesh, x: e.x, z: e.z, vx: nx * 20, vz: nz * 20, life: 3 });
    this.sfx.arrow();
  }

  updateArrows(dt) {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      a.x += a.vx * dt;
      a.z += a.vz * dt;
      a.mesh.position.set(a.x, 1.35 + Math.sin(this.clock.elapsedTime * 12) * 0.02, a.z);
      const hitWall = a.life <= 0 || this.collides(a.x, a.z, 0.1);
      const d = Math.hypot(this.player.x - a.x, this.player.z - a.z);
      if (hitWall) {
        this.scene.remove(a.mesh);
        this.arrows.splice(i, 1);
      } else if (d < 0.7 && this.state === 'playing') {
        this.scene.remove(a.mesh);
        this.arrows.splice(i, 1);
        this.damagePlayer(8);
      }
    }
  }

  spawnBolt(e) {
    const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const len = Math.hypot(dx, dz) || 1;
    mesh.position.set(e.x, 1.35, e.z);
    this.scene.add(mesh);
    this.bolts.push({ mesh, x: e.x, z: e.z, vx: (dx / len) * 16, vz: (dz / len) * 16, life: 4 });
    this.sfx.bolt();
  }

  updateBolts(dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 1.35 + Math.sin(this.clock.elapsedTime * 14) * 0.04, b.z);
      b.mesh.scale.setScalar(1 + Math.sin(this.clock.elapsedTime * 22) * 0.25);
      const hitWall = b.life <= 0 || this.collides(b.x, b.z, 0.12);
      const d = Math.hypot(this.player.x - b.x, this.player.z - b.z);
      if (hitWall) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      } else if (d < 0.7 && this.state === 'playing') {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
        this.damagePlayer(12);
      }
    }
  }

  teleportWarlock(e) {
    for (let i = 0; i < 12; i++) {
      const x = this.bounds.minX + Math.random() * (this.bounds.maxX - this.bounds.minX);
      const z = this.bounds.minZ + Math.random() * (this.bounds.maxZ - this.bounds.minZ);
      if (!this.collides(x, z, 0.5)) {
        e.x = x;
        e.z = z;
        e.group.position.set(x, 0, z);
        this.sfx.teleport();
        return;
      }
    }
  }

  /* --------------------------- Botiquines --------------------------- */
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
        this.log('+25 VIDA');
        this.updateHUD();
      }
    }
  }

  /* ------------------------------ Disparo ------------------------------ */
  shoot() {
    const w = this.weapons[this.currentWeapon];
    if (this.shootCd > 0) return;
    this.shootCd = w.fireRate;
    this.shotsFired++;
    this.lastDamageWeapon = this.currentWeapon;
    this.recoil = Math.min(1, this.recoil + w.recoil);

    this.muzzle.visible = true;
    this.muzzleLight.intensity = 6;
    setTimeout(() => {
      this.muzzle.visible = false;
      this.muzzleLight.intensity = 0;
    }, 60);

        if (w.sniper) this.sfx.sniper();
    else this.sfx.shoot();

    if (w.rocket) {
      this.spawnRocket();
      return;
    }

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    // Los voladores y los bosses esquivan si el disparo pasa cerca
    for (const e of this.enemies) {
      if (e.type === 'fly' || e.type === 'boss' || e.type === 'dragon') e.tryDodge(raycaster.ray.origin, raycaster.ray.direction, this);
    }

    const enemyMeshes = this.enemies.filter(e => !e.dying).map(e => e.group);
    const wallHits = raycaster.intersectObjects(this.wallMeshes, false);
    const enemyHits = raycaster.intersectObjects(enemyMeshes, true);
    const wallD = wallHits.length ? wallHits[0].distance : Infinity;
    const enemyD = enemyHits.length ? enemyHits[0].distance : Infinity;

    // Impacto de orbes por prueba de esfera generosa (fácil de acertar)
    // y con prioridad sobre los muros (los orbes atraviesan las paredes)
    const ray = raycaster.ray;
    let orbD = Infinity;
    let orbTarget = null;
    for (const fb of this.fireballs) {
      if (!fb.destructible) continue;
      const c = fb.mesh.position;
      const t = (c.x - ray.origin.x) * ray.direction.x + (c.y - ray.origin.y) * ray.direction.y + (c.z - ray.origin.z) * ray.direction.z;
      if (t < 0) continue;
      const cx = ray.origin.x + ray.direction.x * t;
      const cy = ray.origin.y + ray.direction.y * t;
      const cz = ray.origin.z + ray.direction.z * t;
      const d = Math.hypot(cx - c.x, cy - c.y, cz - c.z);
      if (d < 0.6 && t < orbD) { orbD = t; orbTarget = fb; }
    }

    let endPoint = this.camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(30));
    if (orbD < enemyD && orbD < Infinity) {
      endPoint.copy(ray.origin).addScaledVector(ray.direction, orbD);
      this.hitFireball(this.fireballs.indexOf(orbTarget));
    } else if (enemyD < wallD && enemyD < Infinity) {
      endPoint.copy(enemyHits[0].point);
      const enemy = this.enemies.find(e => e.group === enemyHits[0].object.parent || e.group === enemyHits[0].object);
      if (enemy) {
        // Francotirador: daño extra si el disparo da en la cabeza
        const headshot = w.sniper && enemyHits[0].object.name === 'head';
        if (headshot) {
          this.hitEnemy(enemy, w.damage * 2.5);
          this.sfx.headshot();
          this.log('¡TIRO A LA CABEZA!', true);
        } else {
          this.hitEnemy(enemy, w.damage);
        }
      }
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
    this.shotsHit++;
    this.damageDealt += damage;
    enemy.takeDamage(damage, this);
  }

  /* --------------------------- PRL-412 (experimental) --------------------------- */
  // Carga: mantener pulsado para cargar el rayo; al llegar al 100% suena el "listo".
  startPRLCharge() {
    if (this.prlCharging || this.shootCd > 0 || this.state !== 'playing') return;
    this.prlCharging = true;
    this.prlCharge = 0;
    this.prlChargeFlashed = false;
    this.setPRLChargeHUD();
  }

  updatePRLCharge(dt) {
    if (!this.prlCharging) return;
    this.prlCharge = Math.min(1, this.prlCharge + dt / this.prlChargeTime);

    const ud = this.weapons[3].group.userData;
    if (this.prlCharge >= 1) {
      // Carga completa: el núcleo pulsa y avisa
      ud.glow.emissiveIntensity = 5 + Math.sin(this.clock.elapsedTime * 18) * 1.5;
      ud.prongs.forEach(p => p.scale.setScalar(1.6 + Math.sin(this.clock.elapsedTime * 18) * 0.2));
      if (!this.prlChargeFlashed) {
        this.prlChargeFlashed = true;
        this.sfx.prlReady();
        this.log('PRL-412 ¡LISTA!', true);
      }
    } else {
      ud.glow.emissiveIntensity = 1.6 + this.prlCharge * 3.4;
      ud.prongs.forEach(p => p.scale.setScalar(1 + this.prlCharge * 0.6));
    }
    this.setPRLChargeHUD();
  }

  releasePRL() {
    if (!this.prlCharging) return;
    this.prlCharging = false;
    this.prlChargeFlashed = false;
    if (this.prlCharge >= 1) {
      this.firePRLFull();
    } else if (this.prlCharge > 0.05) {
      this.firePRLPartial();
    }
    this.prlCharge = 0;
    this.resetPRLChargeVisual();
    this.shootCd = 0.35;
    this.setPRLChargeHUD();
  }

  resetPRLChargeVisual() {
    const ud = this.weapons[3].group.userData;
    ud.glow.emissiveIntensity = 1.6;
    ud.prongs.forEach(p => p.scale.setScalar(1));
  }

  // Carga completa: un rayo hacia CADA enemigo del nivel; todos mueren
  firePRLFull() {
    this.shake = Math.min(1, this.shake + 0.6);
    this.showPRLBeam(45);
    this.spawnPRLRays();

    const flash = document.getElementById('lightflash');
    flash.classList.remove('flash');
    void flash.offsetWidth;
    flash.classList.add('flash');
    setTimeout(() => flash.classList.remove('flash'), 600);

    this.sfx.prl();
    this.log('>>> ¡PRL-412: LIMPIEZA DE PLAGAS!', true);

    let n = 0;
    for (const e of this.enemies.slice()) {
      if (!e.dying) { e.takeDamage(99999, this); n++; }
    }
    if (n > 0) this.log('PURGADOS: ' + n, false);
  }

  // Carga parcial: rayo dirigido hacia delante con daño proporcional
  firePRLPartial() {
    this.shake = Math.min(1, this.shake + 0.25);
    this.showPRLBeam(25);

    const dmg = Math.max(34, Math.round(this.weapons[3].damage * this.prlCharge));
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const enemyMeshes = this.enemies.filter(e => !e.dying).map(e => e.group);
    const wallHits = raycaster.intersectObjects(this.wallMeshes, false);
    const enemyHits = raycaster.intersectObjects(enemyMeshes, true);
    const wallD = wallHits.length ? wallHits[0].distance : Infinity;
    const enemyD = enemyHits.length ? enemyHits[0].distance : Infinity;
    let endPoint = this.camera.position.clone().add(raycaster.ray.direction.clone().multiplyScalar(25));
    if (enemyD < wallD && enemyD < Infinity) {
      endPoint.copy(enemyHits[0].point);
      const enemy = this.enemies.find(e => e.group === enemyHits[0].object.parent || e.group === enemyHits[0].object);
      if (enemy) this.hitEnemy(enemy, dmg);
    } else if (wallD < Infinity) {
      endPoint.copy(wallHits[0].point);
    }
    const attr = this.tracer.geometry.attributes.position;
    attr.setXYZ(0, this.camera.position.x, this.camera.position.y, this.camera.position.z);
    attr.setXYZ(1, endPoint.x, endPoint.y, endPoint.z);
    attr.needsUpdate = true;
    this.tracer.visible = true;
    setTimeout(() => { this.tracer.visible = false; }, 70);

    this.sfx.bolt();
  }

  // Haz principal (visual) a lo largo de la mira
  showPRLBeam(length) {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const start = this.camera.position.clone().addScaledVector(dir, 0.5);
    const end = start.clone().addScaledVector(dir, length);
    this.prlBeam.position.copy(start.clone().add(end).multiplyScalar(0.5));
    this.prlBeam.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir));
    this.prlBeam.scale.set(1, 1, length);
    this.prlBeam.visible = true;
    this.prlBeamT = 0.5;
  }

  // Un rayo hacia cada enemigo vivo (carga completa)
  spawnPRLRays() {
    const mat = new THREE.LineBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const e of this.enemies) {
      if (e.dying) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const line = new THREE.Line(geo, mat.clone());
      line.frustumCulled = false;
      const attr = geo.attributes.position;
      attr.setXYZ(0, this.camera.position.x, this.camera.position.y, this.camera.position.z);
      attr.setXYZ(1, e.group.position.x, e.group.position.y + 1, e.group.position.z);
      attr.needsUpdate = true;
      this.scene.add(line);
      this.prlRays.push({ line, t: 0.4 });
    }
  }

  updatePRLBeam(dt) {
    if (this.prlBeam.visible) {
      this.prlBeamT = Math.max(0, this.prlBeamT - dt);
      const k = this.prlBeamT / 0.5;
      this.prlBeam.children[0].material.opacity = 0.95 * k;
      this.prlBeam.children[1].material.opacity = 0.3 * k;
      if (this.prlBeamT <= 0) this.prlBeam.visible = false;
    }
    for (let i = this.prlRays.length - 1; i >= 0; i--) {
      const r = this.prlRays[i];
      r.t -= dt;
      r.line.material.opacity = Math.max(0, (r.t / 0.4) * 0.95);
      if (r.t <= 0) {
        this.scene.remove(r.line);
        this.prlRays.splice(i, 1);
      }
    }
  }

  setPRLChargeHUD() {
    if (!this.weapons[this.currentWeapon].prl) return;
    const el = document.getElementById('weapon');
    if (this.prlCharging) {
      el.textContent = this.prlCharge >= 1 ? 'PRL-412 ¡LISTA!' : 'PRL-412 CARGANDO ' + Math.round(this.prlCharge * 100) + '%';
    } else {
      el.textContent = 'PRL-412';
    }
  }

  /* --------------------------- Lanzamisiles --------------------------- */
  buildRocket() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xb8b8b8 });
    const noseMat = new THREE.MeshBasicMaterial({ color: 0xff5533 });
    const finMat = new THREE.MeshBasicMaterial({ color: 0x8a5a2a });
    const darkMat = new THREE.MeshBasicMaterial({ color: 0x333333 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 10), bodyMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 10), noseMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 0.26;
    g.add(nose);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 10), darkMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.z = -0.21;
    g.add(nozzle);

    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / 3) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.12), finMat);
      fin.position.y = 0.09;
      fin.position.z = -0.16;
      holder.add(fin);
      g.add(holder);
    }

    // Resplandor de la cola: halo aditivo compartido, no una luz real.
    const glow = new THREE.Mesh(this.glowGeo, this.glowMat);
    glow.scale.setScalar(0.45);
    glow.position.z = -0.28;
    g.add(glow);

    return g;
  }

  spawnRocket() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const mesh = this.buildRocket();
    mesh.position.copy(this.camera.position).addScaledVector(dir, 0.6);
    this.scene.add(mesh);
    this.rockets.push({ mesh, dir: dir.clone(), speed: 26, life: 3.5, trailT: 0 });
    this.sfx.rocket();
  }

  updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.mesh.position.addScaledVector(r.dir, r.speed * dt);
      r.mesh.rotation.set(0, 0, 0);
      r.mesh.lookAt(r.mesh.position.clone().add(r.dir));

      // Estela de humo: bocanadas detrás del misil que suben y se desvanecen
      r.trailT += Math.min(dt, 0.05);
      const puffsPerSec = 45;
      let need = Math.floor(r.trailT * puffsPerSec);
      need = Math.min(need, 8);
      r.trailT -= need / puffsPerSec;
      for (let n = 0; n < need; n++) {
        const back = r.mesh.position.clone().addScaledVector(r.dir, -0.32);
        const jitter = new THREE.Vector3((Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08, (Math.random() - 0.5) * 0.08);
        back.add(jitter);
        const a = Math.random() * Math.PI * 2;
        const s = new THREE.Mesh(this.smokeGeo, this.smokeMat.clone());
        s.position.copy(back);
        s.userData = {
          smoke: true,
          vel: new THREE.Vector3(Math.cos(a) * 0.25, 0.5 + Math.random() * 0.5, Math.sin(a) * 0.25),
          life: 0.6 + Math.random() * 0.35,
          tot: 0.95,
          r0: 0.8 + Math.random() * 0.5,
        };
        this.scene.add(s);
        this.particles.push(s);

        // Chispas del escape (amarillas, cortas)
        const e = new THREE.Mesh(this.particleGeo, this.particleMat.clone());
        e.material.color.set(0xffcc44);
        e.position.copy(back);
        const sp = 2 + Math.random() * 3;
        e.userData = {
          vel: new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).normalize().multiplyScalar(sp),
          life: 0.12 + Math.random() * 0.12,
        };
        this.scene.add(e);
        this.particles.push(e);
      }

      let boom = r.life <= 0;
      if (!boom && this.collides(r.mesh.position.x, r.mesh.position.z, 0.15)) {
        boom = true;
      } else if (!boom) {
        // Suelo y techo: collides() solo mira el array `walls`, que contiene
        // los muros pero no el suelo. Sin esta comprobación un misil disparado
        // hacia abajo se cruzaba el suelo y salía disparado por debajo.
        const y = r.mesh.position.y;
        if (y <= ROCKET_RADIUS || (this.hasCeiling && y >= WALL_H - ROCKET_RADIUS)) boom = true;
      }
      if (!boom) {
        for (const e of this.enemies) {
          if (e.dying) continue;
          const dx = e.group.position.x - r.mesh.position.x;
          const dy = e.group.position.y - r.mesh.position.y;
          const dz = e.group.position.z - r.mesh.position.z;
          if (dx * dx + dy * dy + dz * dz < 1.2) { boom = true; break; }
        }
      }

      if (boom) {
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        this.explode(r.mesh.position);
      }
    }
  }

  explode(pos) {
    const p = pos.clone();
    this.sfx.explosion();
    this.shake = Math.min(1, this.shake + 0.7);

    const flash = new THREE.Mesh(this.explosionGeo, this.explosionMat.clone());
    flash.position.copy(p);
    flash.scale.setScalar(0.5);
    this.scene.add(flash);
    this.particles.push(flash);

    // Fogonazo con una luz del pool fijo (nunca se crean ni se destruyen luces,
    // así que no hay recompilación de shaders).
    const slot = this.acquireExplosionLight();
    slot.light.position.copy(p);
    slot.light.intensity = 8;

    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(this.particleGeo, this.particleMat.clone());
      m.position.copy(p);
      const a = Math.random() * Math.PI * 2;
      const b = Math.random() * Math.PI - Math.PI / 2;
      const sp = 3 + Math.random() * 7;
      m.userData = {
        vel: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(sp),
        life: 0.5 + Math.random() * 0.5,
      };
      this.scene.add(m);
      this.particles.push(m);
    }

    // Daño en área
    const RADIUS = 4.5;
    this.lastDamageWeapon = 2;
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.dying) continue;
      const d = Math.hypot(e.group.position.x - p.x, e.group.position.z - p.z);
      if (d < RADIUS) {
        const dmg = Math.max(15, Math.round(this.weapons[2].damage * (1 - d / RADIUS)));
        hitAny = true;
        this.damageDealt += dmg;
        e.takeDamage(dmg, this);
      }
    }
    if (hitAny) this.shotsHit++;
  }

  // Pequeña explosión visual (sin daño) para orbes destruidos
  // Explosión real (grande): cuando un orbe se destruye
  burstAt(pos) {
    // Presupuesto de partículas: si ya hay demasiadas, no crear más (evita bajones de FPS)
    if (this.particles.length > 120) return;
    const p = pos.clone();
    const flash = new THREE.Mesh(this.explosionGeo, this.explosionMat.clone());
    flash.position.copy(p);
    flash.scale.setScalar(0.06);
    this.scene.add(flash);
    this.particles.push(flash);

    // Sin PointLight: con MeshBasicMaterial las luces no afectan nada y
    // añadirlas/quitarlas recompila shaders (tirones de FPS)
    const m = new THREE.Mesh(this.particleGeo, this.particleMat.clone());
    m.position.copy(p);
    m.scale.setScalar(0.35);
    m.userData = {
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.5, (Math.random() - 0.5) * 1.5),
      life: 0.08 + Math.random() * 0.07,
    };
    this.scene.add(m);
    this.particles.push(m);
  }

  // Chispa pequeña: cuando un orbe recibe daño pero no se destruye
  sparkAt(pos) {
    if (this.particles.length > 120) return;
    const p = pos.clone();
    const flash = new THREE.Mesh(this.explosionGeo, this.explosionMat.clone());
    flash.position.copy(p);
    flash.scale.setScalar(0.12);
    this.scene.add(flash);
    this.particles.push(flash);

    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(this.particleGeo, this.particleMat.clone());
      m.position.copy(p);
      const a = Math.random() * Math.PI * 2;
      const b = Math.random() * Math.PI - Math.PI / 2;
      const sp = 1.5 + Math.random() * 2.5;
      m.userData = {
        vel: new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(sp),
        life: 0.2 + Math.random() * 0.15,
      };
      this.scene.add(m);
      this.particles.push(m);
    }
  }

  updateParticles(dt) {
    // Destellos de explosión: crecen y se desvanecen
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const m = this.particles[i];
      if (m.userData && m.userData.smoke) {
        // Humo: sube despacio, se expande y se desvanece
        m.userData.life -= dt;
        const k = Math.max(0, m.userData.life / m.userData.tot);
        m.position.addScaledVector(m.userData.vel, dt);
        m.userData.vel.y += 0.9 * dt;
        m.material.opacity = 0.35 * k;
        m.scale.setScalar(m.userData.r0 * (1 + (1 - k) * 2.5));
        if (m.userData.life <= 0) {
          this.scene.remove(m);
          this.particles.splice(i, 1);
        }
      } else if (m.userData && m.userData.vel) {
        m.userData.life -= dt;
        m.position.addScaledVector(m.userData.vel, dt);
        m.userData.vel.y -= 12 * dt;
        const k = Math.max(0, m.userData.life / 0.6);
        m.material.opacity = Math.max(0, Math.min(1, k));
        m.scale.setScalar(Math.max(0.05, k));
        if (m.userData.life <= 0) {
          this.scene.remove(m);
          this.particles.splice(i, 1);
        }
      } else {
        m.scale.multiplyScalar(1 + 8 * dt);
        m.material.opacity = Math.max(0, m.material.opacity - 2.5 * dt);
        if (m.material.opacity <= 0.01) {
          this.scene.remove(m);
          this.particles.splice(i, 1);
        }
      }
    }
    // Luces de explosión: se desvanecen. Usan el pool fijo (sin altas/bajas).
    for (const s of this.explosionLightPool) {
      if (s.t > 1e8) continue;
      s.t += dt;
      s.light.intensity = Math.max(0, 8 * (1 - s.t / 0.4));
      if (s.t >= 0.4) s.t = 1e9;
    }
  }

  /* ----------------------------- Arma en mano ----------------------------- */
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

  /* ------------------------------- HUD ------------------------------- */
  updateHUD() {
    document.getElementById('health').textContent = Math.max(0, Math.round(this.health));
    document.getElementById('enemies').textContent = this.enemies.filter(e => !e.dying).length;
    document.getElementById('kills').textContent = this.kills;
    document.getElementById('weapon').textContent = this.weapons[this.currentWeapon].name;
    document.getElementById('level').textContent = this.levelIndex + 1;
    const pentagram = (on) =>
      `<svg class="pent" viewBox="0 0 20 20" width="16" height="16"><path d="M10,1 L7.98,12.78 L1.44,12.78 L6.73,8.94 L4.71,2.72 L10,6.56 L15.29,2.72 L13.27,8.94 L18.56,12.78 L12.02,12.78 Z" fill="${on ? '#ff4433' : '#3a0d08'}" stroke="#ff3020" stroke-width="1"/></svg>`;
    let html = '';
    for (let i = 0; i < this.maxLives; i++) html += pentagram(i < this.lives);
    document.getElementById('lives').innerHTML = html;
  }

  gameOver(win) {
    this.state = 'end';
    this.firing = false;
    document.exitPointerLock();
    this.sfx.fanfare(win);
    document.getElementById('bossbar').classList.add('hidden');
    this.log(win ? 'HAS GANADO' : 'HAS MUERTO', true);
    document.getElementById('endTitle').textContent = win ? 'HAS GANADO' : 'HAS MUERTO';
    document.getElementById('endStats').textContent = win
      ? `${this.kills} demonios eliminados en total · Vida restante: ${Math.max(0, Math.round(this.health))}`
      : `${this.kills} de ${this.totalEnemies} demonios eliminados · Vida restante: ${Math.max(0, Math.round(this.health))}`;

    // Informe de misión (debriefing)
    const debrief = document.getElementById('debrief');
    if (win) {
      const pct = this.shotsFired > 0 ? Math.round(this.shotsHit / this.shotsFired * 100) : 0;
      const secs = Math.floor(this.timePlayed);
      const mm = String(Math.floor(secs / 60)).padStart(2, '0');
      const ss = String(secs % 60).padStart(2, '0');
      const byWeapon = this.weapons.map((w, i) => w.name + '=' + (this.killsByWeapon[i] || 0)).join('  ');
      debrief.textContent = [
        'INFORME DE MISION',
        '-----------------',
        'TIEMPO: ' + mm + ':' + ss,
        'DEMONIOS ELIMINADOS: ' + this.kills,
        'POR ARMA: ' + byWeapon,
        'DISPAROS: ' + this.shotsFired + ' · ACIERTOS: ' + this.shotsHit + ' · PRECISION: ' + pct + '%',
        'DANO INFLIGIDO: ' + this.damageDealt + ' · RECIBIDO: ' + this.damageTaken,
        'RACHA MAXIMA: ' + this.maxKillStreak,
      ].join('\n');
      debrief.classList.remove('hidden');
    } else {
      debrief.classList.add('hidden');
    }
    document.getElementById('end').classList.remove('hidden');
  }
}