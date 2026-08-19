import * as THREE from 'three';
import { Sfx } from './sfx.js';
import { LEVELS, buildLevel } from './level.js';
import { buildWeapons } from './weapons.js';
import { createEnemy } from './enemies.js';

export class Game {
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
    this.enemies = [];
    this.pickups = [];
    this.fireballs = [];
    this.fireballGeo = new THREE.SphereGeometry(0.18, 8, 8);
    this.fireballMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.95 });
    this.rockets = [];
    this.rocketGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.4, 8);
    this.rocketMat = new THREE.MeshBasicMaterial({ color: 0xcc8844 });
    this.arrows = [];
    this.arrowGeo = new THREE.ConeGeometry(0.06, 0.5, 6);
    this.arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe8c0 });
    this.bolts = [];
    this.boltGeo = new THREE.SphereGeometry(0.16, 8, 8);
    this.boltMat = new THREE.MeshBasicMaterial({ color: 0xaa66ff, transparent: true, opacity: 0.95 });
    this.particles = [];
    this.explosionLights = [];
    this.particleGeo = new THREE.SphereGeometry(0.12, 6, 6);
    this.particleMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 1 });
    this.explosionGeo = new THREE.SphereGeometry(1, 12, 12);
    this.explosionMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    this.yaw = Math.PI;
    this.pitch = 0;
    this.health = 100;
    this.kills = 0;
    this.totalEnemies = 0;
    this.shootCd = 0;
    this.shake = 0;
    this.boss = null;
    this.bossType = 'boss';
    this.bossName = 'OGRO DEMONIO';
    this.levelIndex = 0;
    this.levelName = 'ARENA INFERNAL';
    this.player = { x: 0, z: 0, r: 0.45 };
    this.timePlayed = 0;
    this.frameCount = 0;
    this.logEl = document.getElementById('log');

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
    this.animate();
  }

  /* ----------------------------- Escena ----------------------------- */
  initLights() {
    this.hemi = new THREE.HemisphereLight(0x2a2018, 0x0a0805, 0.45);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffe0b0, 1.6);
    this.sun.position.set(18, 30, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -30;
    this.sun.shadow.camera.right = 30;
    this.sun.shadow.camera.top = 30;
    this.sun.shadow.camera.bottom = -30;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 70;
    this.sun.visible = false;
    this.scene.add(this.sun);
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
    this.applyTheme(def.theme);
  }

  clearLevel() {
    for (const e of this.enemies) this.scene.remove(e.group);
    this.enemies = [];
    this.boss = null;
    for (const fb of this.fireballs) this.scene.remove(fb.mesh);
    this.fireballs = [];
    for (const r of this.rockets) this.scene.remove(r.mesh);
    this.rockets = [];
    for (const a of this.arrows) this.scene.remove(a.mesh);
    this.arrows = [];
    for (const b of this.bolts) this.scene.remove(b.mesh);
    this.bolts = [];
    for (const p of this.particles) this.scene.remove(p);
    this.particles = [];
    for (const l of this.explosionLights) this.scene.remove(l.mesh);
    this.explosionLights = [];
    for (const p of this.pickups) this.scene.remove(p.group);
    this.pickups = [];
    for (const m of this.wallMeshes) this.scene.remove(m);
    this.wallMeshes = [];
    this.walls = [];
    for (const t of this.torches) { this.scene.remove(t.group); this.scene.remove(t.light); }
    this.torches = [];
    if (this.floorMesh) this.scene.remove(this.floorMesh);
    if (this.ceilingMesh) this.scene.remove(this.ceilingMesh);
    this.floorMesh = null;
    this.ceilingMesh = null;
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
  }

  switchWeapon(i) {
    if (i === this.currentWeapon) return;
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
  resetGame() {
    this.loadLevel(0);
    this.prepareLevel(true);
  }

  prepareLevel(resetStats) {
    if (resetStats) {
      this.health = 100;
      this.kills = 0;
      this.currentWeapon = 0;
      this.weapons.forEach((w, idx) => { w.group.visible = idx === 0; });
    }
    this.shootCd = 0;
    this.shake = 0;
    this.firing = false;
    document.getElementById('bossbar').classList.add('hidden');
    this.yaw = Math.PI;
    this.pitch = 0;
    this.player.x = this.playerStart.x;
    this.player.z = this.playerStart.z;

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
      this.sfx.levelClear();
      this.loadLevel(this.levelIndex + 1);
      this.prepareLevel(false);
      this.log('>>> NIVEL ' + (this.levelIndex + 1) + ' CARGADO: ' + this.levelName, true);
    } else {
      this.gameOver(true);
    }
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
    this.logEl.innerHTML = '';
    this.log('INICIANDO DOOM.EXE');
    this.log('NIVEL 1: ' + LEVELS[0].name);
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
      this.updateBossBar();
      this.updateSysStats(dt);
    }
    this.updateParticles(dt);

    const camX = this.player.x;
    const camZ = this.player.z;
    let sy = 1.55, sz = 0;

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
    for (const tor of this.torches) {
      const f = Math.sin(t * 9 + tor.phase) * 0.22 + Math.sin(t * 23 + tor.phase * 2.3) * 0.12;
      tor.light.intensity = tor.base * (1 + f);
      tor.flame.scale.setScalar(1 + f * 0.8);
    }
  }

  /* --------------------------- Terminal (log) --------------------------- */
  log(msg, warn) {
    const line = document.createElement('div');
    line.className = 'log-line' + (warn ? ' log-warn' : '');
    line.textContent = '> ' + msg;
    this.logEl.prepend(line);
    while (this.logEl.children.length > 7) this.logEl.removeChild(this.logEl.lastChild);
  }

  updateSysStats(dt) {
    this.frameCount++;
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

  damagePlayer(amount) {
    if (this.state !== 'playing') return;
    this.health -= amount;
    this.shake = 0.6;
    this.sfx.hurt();
    this.log('-' + amount + ' VIDA', true);
    const dmg = document.getElementById('damage');
    dmg.classList.add('flash');
    setTimeout(() => dmg.classList.remove('flash'), 120);
    this.updateHUD();
    if (this.health <= 0) this.gameOver(false);
  }

  /* ----------------------------- Enemigos ----------------------------- */
  spawnBoss() {
    if (this.boss) return;
    const e = createEnemy(0, 0, this.bossType);
    this.scene.add(e.group);
    this.enemies.push(e);
    this.boss = e;
    this.sfx.bossRoar();
    this.log('>>> BOSS DETECTADO: ' + this.bossName, true);
    this.updateHUD();
    this.updateBossBar();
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

  shootFireball(x, z, ang) {
    const mesh = new THREE.Mesh(this.fireballGeo, this.fireballMat);
    mesh.position.set(x, 1.3, z);
    const light = new THREE.PointLight(0xff5500, 2.2, 6);
    mesh.add(light);
    this.scene.add(mesh);
    this.fireballs.push({ mesh, x, z, vx: Math.cos(ang) * 6, vz: Math.sin(ang) * 6, life: 5 });
    this.sfx.fireball();
  }

  spawnFireball(e) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    this.shootFireball(e.x, e.z, Math.atan2(dz, dx));
  }

  // Aliento de fuego del dragón: cono de bolas de fuego hacia el jugador
  dragonBreath(e) {
    const dx = this.player.x - e.x;
    const dz = this.player.z - e.z;
    const base = Math.atan2(dz, dx);
    for (let i = -2; i <= 2; i++) {
      this.shootFireball(e.x, e.z, base + i * 0.16);
    }
    this.sfx.dragonRoar();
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
    this.sfx.shoot();
    this.recoil = Math.min(1, this.recoil + w.recoil);

    this.muzzle.visible = true;
    this.muzzleLight.intensity = 6;
    setTimeout(() => {
      this.muzzle.visible = false;
      this.muzzleLight.intensity = 0;
    }, 60);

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
    enemy.takeDamage(damage, this);
  }

  /* --------------------------- Lanzamisiles --------------------------- */
  spawnRocket() {
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const mesh = new THREE.Mesh(this.rocketGeo, this.rocketMat);
    mesh.position.copy(this.camera.position).addScaledVector(dir, 0.6);
    this.scene.add(mesh);
    this.rockets.push({ mesh, dir: dir.clone(), speed: 26, life: 3.5 });
    this.sfx.rocket();
  }

  updateRockets(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;
      r.mesh.position.addScaledVector(r.dir, r.speed * dt);
      r.mesh.rotation.set(0, 0, 0);
      r.mesh.lookAt(r.mesh.position.clone().add(r.dir));

      let boom = r.life <= 0;
      if (!boom && this.collides(r.mesh.position.x, r.mesh.position.z, 0.15)) {
        boom = true;
      } else if (!boom) {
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

    const light = new THREE.PointLight(0xff8833, 8, 18, 2);
    light.position.copy(p);
    this.scene.add(light);
    this.explosionLights.push({ mesh: light, t: 0 });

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
    for (const e of this.enemies) {
      if (e.dying) continue;
      const d = Math.hypot(e.group.position.x - p.x, e.group.position.z - p.z);
      if (d < RADIUS) {
        const dmg = Math.max(15, Math.round(this.weapons[2].damage * (1 - d / RADIUS)));
        e.takeDamage(dmg, this);
      }
    }
  }

  updateParticles(dt) {
    // Destellos de explosión: crecen y se desvanecen
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const m = this.particles[i];
      if (m.userData && m.userData.vel) {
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
    // Luces de explosión: se desvanecen
    for (let i = this.explosionLights.length - 1; i >= 0; i--) {
      const el = this.explosionLights[i];
      el.t += dt;
      el.mesh.intensity = Math.max(0, 8 * (1 - el.t / 0.4));
      if (el.t >= 0.4) {
        this.scene.remove(el.mesh);
        this.explosionLights.splice(i, 1);
      }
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
    document.getElementById('end').classList.remove('hidden');
  }
}