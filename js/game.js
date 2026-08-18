import * as THREE from 'three';
import { Sfx } from './sfx.js';
import { buildLevel } from './level.js';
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
    this.yaw = Math.PI;
    this.pitch = 0;
    this.health = 100;
    this.kills = 0;
    this.totalEnemies = 0;
    this.shootCd = 0;
    this.shake = 0;
    this.player = { x: 0, z: 0, r: 0.45 };

    const level = buildLevel(this.scene);
    this.walls = level.walls;
    this.wallMeshes = level.wallMeshes;
    this.enemySpawns = level.enemySpawns;
    this.pickups = level.pickups;
    this.playerStart = level.playerStart;
    this.bounds = level.bounds;

    this.initLights();
    this.initGun();
    this.bindEvents();
    this.animate();
  }

  /* ----------------------------- Escena ----------------------------- */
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
    this.updateHUD();
  }

  /* --------------------------- Estado de juego --------------------------- */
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

  /* ------------------------------ Jugador ------------------------------ */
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
    const dmg = document.getElementById('damage');
    dmg.classList.add('flash');
    setTimeout(() => dmg.classList.remove('flash'), 120);
    this.updateHUD();
    if (this.health <= 0) this.gameOver(false);
  }

  /* ----------------------------- Enemigos ----------------------------- */
  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].update(dt, this)) {
        this.scene.remove(this.enemies[i].group);
        this.enemies.splice(i, 1);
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

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);

    // Los voladores esquivan si el disparo pasa cerca
    for (const e of this.enemies) {
      if (e.type === 'fly') e.tryDodge(raycaster.ray.origin, raycaster.ray.direction, this);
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