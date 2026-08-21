import * as THREE from 'three';

/* ------------------------------- Base ------------------------------- */
export class Enemy {
  constructor(type) {
    this.type = type;
    this.dying = false;
    this.dieT = 0;
    this.hitFlash = 0;
    this.health = 100;
    this.maxHealth = 100;
    this.barY = 2;
    this.barScale = 1.1;
    this.barT = 0;
    this.speed = 1;
    this.x = 0;
    this.z = 0;
    this.fly = false;
    this.isBoss = false;
    this.group = new THREE.Group();
  }

  place(x, z, y = 0) {
    this.x = x;
    this.z = z;
    this.group.position.set(x, y, z);
  }

  dirTo(game) {
    const dx = game.player.x - this.x;
    const dz = game.player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const inv = dist > 0 ? 1 / dist : 0;
    return { dx, dz, dist, nx: dx * inv, nz: dz * inv };
  }

  // Mueve hacia (tx, tz) deslizándose por obstáculos; si queda atascado en ambos
  // ejes, intenta escapar en perpendicular y, si no, retrocediendo. Evita que
  // enemigos grandes queden pegados contra ruinas o esquinas.
  slideMove(game, tx, tz, r) {
    let okX = !game.collides(tx, this.z, r);
    let okZ = !game.collides(this.x, tz, r);
    if (okX) this.x = tx;
    if (okZ) this.z = tz;
    if (okX || okZ) return true;

    const { nx, nz } = this.dirTo(game);
    const s = this.slideSign === undefined ? (Math.random() < 0.5 ? -1 : 1) : this.slideSign;
    const tries = [
      [-nz * s, nx * s],
      [nz * s, -nx * s],
      [-nx, -nz],
    ];
    for (const [ux, uz] of tries) {
      const sx = this.x + ux * 0.6;
      const sz = this.z + uz * 0.6;
      if (!game.collides(sx, this.z, r)) {
        this.x = sx;
        return true;
      }
      if (!game.collides(this.x, sz, r)) {
        this.z = sz;
        return true;
      }
    }
    this.slideSign = -s;
    return false;
  }

  // Devuelve true cuando termina la animación de muerte (listo para eliminar)
  update(dt, game) {
    if (this.dying) {
      if (this.barSprite) this.barSprite.visible = false;
      this.dieT += dt;
      const k = 1 - Math.min(1, this.dieT / 0.5);
      this.group.scale.setScalar(Math.max(0.001, k));
      if (this.type === 'fly' || this.fly) this.group.position.y = Math.max(0.05, this.group.position.y - dt * 6);
      return this.dieT >= 0.5;
    }
    this.updateHitFlash(dt);
    if (this.barT > 0) {
      this.barT -= dt;
      if (this.barT <= 0 && this.barSprite) this.barSprite.visible = false;
    }
    this.onUpdate(dt, game);
    return false;
  }

  buildHealthBar() {
    this.barCanvas = document.createElement('canvas');
    this.barCanvas.width = 64;
    this.barCanvas.height = 8;
    this.barCtx = this.barCanvas.getContext('2d');
    this.barTexture = new THREE.CanvasTexture(this.barCanvas);
    const mat = new THREE.SpriteMaterial({ map: this.barTexture, transparent: true });
    this.barSprite = new THREE.Sprite(mat);
    this.barSprite.scale.set(this.barScale, this.barScale * 0.15, 1);
    this.barSprite.position.y = this.barY;
    this.barSprite.renderOrder = 10;
    this.barSprite.visible = false;
    this.group.add(this.barSprite);
    this.updateBar();
  }

  updateBar() {
    if (!this.barCtx) return;
    const w = 64, h = 8;
    const ctx = this.barCtx;
    ctx.clearRect(0, 0, w, h);
    const pct = Math.max(0, Math.min(1, this.health / this.maxHealth));
    ctx.fillStyle = 'rgba(8, 2, 2, 0.9)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff3020';
    ctx.fillRect(1, 1, (w - 2) * pct, h - 2);
    ctx.strokeStyle = '#7a1010';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    this.barTexture.needsUpdate = true;
  }

  updateHitFlash(dt) {
    if (this.hitFlash <= 0) return;
    this.hitFlash -= dt;
    if (this.hitFlash <= 0) {
      this.group.traverse(m => {
        if (m.isMesh && m.material.color) m.material.emissive = new THREE.Color(0x000000);
      });
    }
  }

  onUpdate(dt, game) {}

  takeDamage(damage, game) {
    if (this.dying) return;
    this.health -= damage;
    this.hitFlash = 0.08;
    this.group.traverse(m => {
      if (m.isMesh && m.material.color) m.material.emissive = new THREE.Color(0xff0000);
    });
    game.sfx.hit();
    this.updateBar();
    this.barT = 2.5;
    if (this.barSprite) this.barSprite.visible = true;

    if (this.health <= 0) {
      this.dying = true;
      this.dieT = 0;
      game.kills++;
      game.killStreak++;
      game.maxKillStreak = Math.max(game.maxKillStreak, game.killStreak);
      if (game.killsByWeapon[game.lastDamageWeapon] !== undefined) game.killsByWeapon[game.lastDamageWeapon]++;
      game.sfx.die();
      game.log(ENEMY_LABELS[this.type] + ' ELIMINADO');
      game.updateHUD();
      if (this.isBoss) {
        game.boss = null;
        game.updateBossBar();
        game.onBossDefeated();
      } else if (game.kills >= game.totalEnemies) {
        game.spawnBoss();
      }
    }
  }
}

const ENEMY_LABELS = {
  imp: 'IMP',
  fire: 'DEMONIO DE FUEGO',
  fly: 'DEMONIO VOLADOR',
  archer: 'ARQUERO ESQUELETO',
  warlock: 'BRUJO DEMONÍACO',
  boss: 'OGRO DEMONIO',
  dragon: 'DRAGÓN DEMONÍACO',
};

/* ------------------------------- Imp ------------------------------- */
export class Imp extends Enemy {
  constructor(x, z) {
    super('imp');
    this.health = 100;
    this.maxHealth = 100;
    this.speed = 1.7;
    this.attackCd = 0.5 + Math.random();
    this.barY = 2;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x7a1f14, roughness: 0.8 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xff8800, emissiveIntensity: 1.2 });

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
    head.name = 'head';
    head.castShadow = true;
    this.group.add(body, head, eyeL, eyeR, hornL, hornR);
    this.place(x, z);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    this.attackCd = Math.max(0, this.attackCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);

    if (dist > 1.4) {
      const tx = this.x + nx * this.speed * dt;
      const tz = this.z + nz * this.speed * dt;
      if (!game.collides(tx, this.z, 0.4)) this.x = tx;
      if (!game.collides(this.x, tz, 0.4)) this.z = tz;
      this.group.position.set(this.x, 0, this.z);
    }

    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.position.y = Math.sin(game.clock.elapsedTime * 5 + this.x) * 0.06;

    if (dist < 1.5 && this.attackCd <= 0 && game.state === 'playing') {
      this.attackCd = 1.1;
      game.damagePlayer(12);
    }
  }
}

/* --------------------------- Demonio de fuego --------------------------- */
export class FireDemon extends Enemy {
  constructor(x, z) {
    super('fire');
    this.health = 120;
    this.maxHealth = 120;
    this.speed = 1.2;
    this.castCd = 1.5 + Math.random() * 1.5;
    this.barY = 2.4;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1c3320, roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x101a12, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffcc44, emissive: 0xff8800, emissiveIntensity: 1.5 });
    this.orbMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff5500, emissiveIntensity: 2 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.85), bodyMat);
    body.position.y = 0.78;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.35), darkMat);
    chest.position.set(0, 0.95, 0.42);
    const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.14), this.orbMat);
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
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), this.orbMat);
    this.orb.position.set(0, 0.55, 0.62);

    body.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(body, chest, crystal, head, eyeL, eyeR, hornL, hornR, handL, handR, this.orb);
    this.place(x, z);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    this.castCd = Math.max(0, this.castCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);

    let tx = this.x, tz = this.z;
    if (dist > 8) {
      tx = this.x + nx * this.speed * dt;
      tz = this.z + nz * this.speed * dt;
    } else if (dist < 3.5) {
      tx = this.x - nx * 1.4 * dt;
      tz = this.z - nz * 1.4 * dt;
    } else {
      const sway = Math.sin(game.clock.elapsedTime * 1.2 + this.x * 3);
      tx = this.x + (-nz * sway) * 1.1 * dt;
      tz = this.z + (nx * sway) * 1.1 * dt;
    }
    if (!game.collides(tx, this.z, 0.45)) this.x = tx;
    if (!game.collides(this.x, tz, 0.45)) this.z = tz;
    this.group.position.set(this.x, 0, this.z);

    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.position.y = Math.sin(game.clock.elapsedTime * 5 + this.x) * 0.06;

    const charging = this.castCd < 0.7 ? 1 : 0;
    this.orb.scale.setScalar(1 + Math.sin(game.clock.elapsedTime * 10) * 0.12 + charging * 0.5);
    this.orbMat.emissiveIntensity = 2 + charging * 3;

    if (this.castCd <= 0 && dist < 16 && game.state === 'playing') {
      game.spawnFireball(this);
      this.castCd = 2.4;
    }
  }
}

/* --------------------------- Demonio volador --------------------------- */
export class FlyingDemon extends Enemy {
  constructor(x, z) {
    super('fly');
    this.health = 80;
    this.maxHealth = 80;
    this.speed = 2.2;
    this.fly = true;
    this.attackCd = 0.8 + Math.random();
    this.flyY = 4.2;
    this.dodgeT = 0;
    this.dodgeX = 0;
    this.dodgeZ = 0;
    this.barY = 1.35;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b2a5a, roughness: 0.8 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1c1430, roughness: 0.8 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x4a3570, roughness: 0.85 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x88ffcc, emissive: 0x33ffaa, emissiveIntensity: 1.4 });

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

    this.wingL = wingL;
    this.wingR = wingR;

    body.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(body, head, eyeL, eyeR, tail, hornL, hornR, wingL, wingR);
    this.place(x, z, 4.2);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    this.attackCd = Math.max(0, this.attackCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);

    let vx, vz;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      vx = this.dodgeX * this.speed * 2.6;
      vz = this.dodgeZ * this.speed * 2.6;
    } else {
      const sway = Math.sin(game.clock.elapsedTime * 2.2 + this.x);
      vx = nx * this.speed + (-nz * sway) * 0.8;
      vz = nz * this.speed + (nx * sway) * 0.8;
    }

    const tx = this.x + vx * dt;
    const tz = this.z + vz * dt;
    this.slideMove(game, tx, tz, 0.6);
    this.x = Math.max(game.bounds.minX + 0.6, Math.min(game.bounds.maxX - 0.6, this.x));
    this.z = Math.max(game.bounds.minZ + 0.6, Math.min(game.bounds.maxZ - 0.6, this.z));

    const flap = Math.sin(game.clock.elapsedTime * 8) * 0.7;
    this.wingL.rotation.z = flap;
    this.wingR.rotation.z = -flap;
    const hover = this.flyY + Math.sin(game.clock.elapsedTime * 2 + this.x) * 0.3;
    this.group.position.set(this.x, hover, this.z);
    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.rotation.z = Math.sin(game.clock.elapsedTime * 8) * 0.06;

    if (dist < 2.2 && this.attackCd <= 0 && game.state === 'playing') {
      this.attackCd = 1.2;
      game.damagePlayer(10);
      this.x -= nx * 0.6;
      this.z -= nz * 0.6;
    }
  }

  tryDodge(rayOrigin, rayDir, game) {
    if (this.dying || this.dodgeT > 0) return;
    const p = this.group.position;
    const px = p.x - rayOrigin.x, py = p.y - rayOrigin.y, pz = p.z - rayOrigin.z;
    const t = px * rayDir.x + py * rayDir.y + pz * rayDir.z;
    if (t < 0 || t > 40) return;
    const qx = rayOrigin.x + rayDir.x * t;
    const qy = rayOrigin.y + rayDir.y * t;
    const qz = rayOrigin.z + rayDir.z * t;
    if (Math.hypot(p.x - qx, p.y - qy, p.z - qz) < 1.6) {
      const ang = Math.random() * Math.PI * 2;
      this.dodgeX = Math.cos(ang);
      this.dodgeZ = Math.sin(ang);
      this.dodgeT = 0.45;
      game.sfx.dodge();
    }
  }
}

/* ------------------------------- Boss ------------------------------- */
export class Boss extends Enemy {
  constructor(x, z) {
    super('boss');
    this.health = 600;
    this.maxHealth = 600;
    this.speed = 1.3;
    this.isBoss = true;
    this.attackCd = 1;
    this.dodgeT = 0;
    this.dodgeX = 0;
    this.dodgeZ = 0;
    this.barY = 3.4;
    this.barScale = 1.8;

    // Enrage: al bajar del 40% de vida dispara orbes homing destructibles
    this.enraged = false;
    this.breathCd = 2;

    // Ataques en tierra
    this.chargeCd = 5 + Math.random() * 3;
    this.charging = false;
    this.chargeT = 0;
    this.chargeX = 0;
    this.chargeZ = 0;
    this.chargeSpeed = 9;
    this.slamCd = 6 + Math.random() * 3;
    this.slamState = 0;
    this.jumpCd = 8 + Math.random() * 3;
    this.jumpState = null;
    this.jumpT = 0;
    this.jumpTargetX = 0;
    this.jumpTargetZ = 0;

    const skinMat = new THREE.MeshStandardMaterial({ color: 0x5a1414, roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a0a0a, roughness: 0.8 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0x3d2320, roughness: 0.85 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.4 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0xff8800, emissiveIntensity: 1.8 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x3a1620, roughness: 0.9 });
    this.skinMat = skinMat;
    this.eyeMat = eyeMat;

    // Cuerpo grande de ogro
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.7), skinMat);
    legL.position.set(-0.6, 0.35, 0);
    const legR = legL.clone();
    legR.position.x = 0.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.4, 1.15), skinMat);
    body.position.y = 1.2;
    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.5), bellyMat);
    belly.position.set(0, 1.1, 0.55);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.3), darkMat);
    chest.position.set(0, 1.7, 0.5);
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), skinMat);
    shoulderL.position.set(-1.15, 1.9, 0);
    const shoulderR = shoulderL.clone();
    shoulderR.position.x = 1.15;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.2, 0.55), skinMat);
    armL.position.set(-1.3, 1.0, 0);
    const armR = armL.clone();
    armR.position.x = 1.3;
    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), skinMat);
    fistL.position.set(-1.35, 0.35, 0);
    const fistR = fistL.clone();
    fistR.position.x = 1.35;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.9, 0.95), skinMat);
    head.position.y = 2.45;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 0.7), bellyMat);
    jaw.position.set(0, 2.0, 0.2);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.06), eyeMat);
    eyeL.position.set(-0.24, 2.55, 0.48);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.24;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), hornMat);
    hornL.position.set(-0.3, 3.1, 0);
    hornL.rotation.z = 0.4;
    const hornR = hornL.clone();
    hornR.position.x = 0.3;
    hornR.rotation.z = -0.4;

    // Alas (decorativas en tierra)
    const wingL = new THREE.Group();
    wingL.position.set(-0.95, 2.1, 0);
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.9), wingMat);
    wingMeshL.position.x = -0.95;
    wingL.add(wingMeshL);
    const wingR = new THREE.Group();
    wingR.position.set(0.95, 2.1, 0);
    const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.9), wingMat);
    wingMeshR.position.x = 0.95;
    wingR.add(wingMeshR);

    this.wingL = wingL;
    this.wingR = wingR;

    body.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(legL, legR, body, belly, chest, shoulderL, shoulderR, armL, armR, fistL, fistR, head, jaw, eyeL, eyeR, hornL, hornR, wingL, wingR);
    this.place(x, z);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    if (!this.enraged && this.health < this.maxHealth * 0.4) this.triggerEnrage(game);

    this.attackCd = Math.max(0, this.attackCd - dt);
    this.chargeCd = Math.max(0, this.chargeCd - dt);
    this.slamCd = Math.max(0, this.slamCd - dt);
    this.jumpCd = Math.max(0, this.jumpCd - dt);
    this.breathCd = Math.max(0, this.breathCd - dt);

    const { dx, dz, dist, nx, nz } = this.dirTo(game);
    const t = game.clock.elapsedTime;

    // --- Embestida: carga recta, daña al contacto, vulnerable al fallar ---
    if (this.charging) {
      this.chargeT -= dt;
      const tx = this.x + this.chargeX * this.chargeSpeed * dt;
      const tz = this.z + this.chargeZ * this.chargeSpeed * dt;
      this.slideMove(game, tx, tz, 0.8);
      this.x = Math.max(game.bounds.minX + 0.8, Math.min(game.bounds.maxX - 0.8, this.x));
      this.z = Math.max(game.bounds.minZ + 0.8, Math.min(game.bounds.maxZ - 0.8, this.z));
      this.group.position.set(this.x, 0, this.z);
      this.group.rotation.y = Math.atan2(this.chargeX, this.chargeZ);
      this.wingL.rotation.z = Math.sin(t * 12) * 0.6;
      this.wingR.rotation.z = -Math.sin(t * 12) * 0.6;
      if (dist < 2.6 && game.state === 'playing') {
        game.damagePlayer(this.enraged ? 30 : 25);
        this.stopCharge();
      } else if (this.chargeT <= 0) {
        this.stopCharge();
      }
      return;
    }

    // --- Golpe de tierra: se alza un instante y golpea el suelo (AoE) ---
    if (this.slamState > 0) {
      this.slamState -= dt;
      const raise = Math.min(1, (0.6 - this.slamState) / 0.12);
      this.group.position.set(this.x, raise * 0.6, this.z);
      this.group.rotation.y = Math.atan2(dx, dz);
      this.wingL.rotation.z = 0.6;
      this.wingR.rotation.z = -0.6;
      if (this.slamState <= 0) this.slamLand(game);
      return;
    }

    // --- Salto aplastante: salta a la posición del jugador y aterriza (AoE) ---
    if (this.jumpState) {
      if (this.jumpState === 'air') {
        this.jumpT -= dt;
        const jd = Math.hypot(this.jumpTargetX - this.x, this.jumpTargetZ - this.z);
        if (jd > 0.4 && this.jumpT > 0) {
          const jx = (this.jumpTargetX - this.x) / jd;
          const jz = (this.jumpTargetZ - this.z) / jd;
          const step = 13 * dt;
          this.x += jx * step;
          this.z += jz * step;
        }
        this.x = Math.max(game.bounds.minX + 0.8, Math.min(game.bounds.maxX - 0.8, this.x));
        this.z = Math.max(game.bounds.minZ + 0.8, Math.min(game.bounds.maxZ - 0.8, this.z));
        const arc = Math.sin((0.55 - this.jumpT) / 0.55 * Math.PI);
        this.group.position.set(this.x, arc * 2.4, this.z);
        this.group.rotation.y = Math.atan2(this.jumpTargetX - this.x, this.jumpTargetZ - this.z);
        this.wingL.rotation.z = Math.sin(t * 9) * 0.4;
        this.wingR.rotation.z = -Math.sin(t * 9) * 0.4;
        if (this.jumpT <= 0) {
          this.jumpState = null;
          this.group.position.set(this.x, 0, this.z);
          this.jumpLand(game);
          this.jumpCd = this.enraged ? 6 + Math.random() * 2 : 7 + Math.random() * 4;
        }
      }
      return;
    }

    // --- Comportamiento normal en tierra ---
    if (dist > 1.8) {
      const sx = -nz, sz = nx;
      const sway = Math.sin(t * 1.5 + this.x);
      const tx = this.x + (nx + sx * sway * 0.5) * this.speed * dt;
      const tz = this.z + (nz + sz * sway * 0.5) * this.speed * dt;
      this.slideMove(game, tx, tz, 0.8);
      this.group.position.set(this.x, 0, this.z);
    }
    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.position.y = Math.sin(t * 4 + this.x) * 0.05;
    this.wingL.rotation.z = 0.3 + Math.sin(t * 4) * 0.1;
    this.wingR.rotation.z = -0.3 - Math.sin(t * 4) * 0.1;

    if (dist < 2.2 && this.attackCd <= 0 && game.state === 'playing') {
      this.attackCd = this.enraged ? 1.0 : 1.3;
      game.damagePlayer(this.enraged ? 30 : 25);
    }

    if (game.state === 'playing') {
      if (this.enraged && this.breathCd <= 0 && dist < 18) {
        this.breathCd = 2.2;
        game.ogreOrbs(this);
      }
      if (this.chargeCd <= 0 && dist > 7) {
        this.startCharge(game);
      } else if (this.jumpCd <= 0 && dist > 4 && dist < 11) {
        this.startJump(game);
      } else if (this.slamCd <= 0 && dist > 2.5 && dist < 7) {
        this.startSlam(game);
      }
    }
  }

  startCharge(game) {
    const { nx, nz } = this.dirTo(game);
    this.charging = true;
    this.chargeT = 1.0;
    this.chargeX = nx;
    this.chargeZ = nz;
    this.chargeSpeed = this.enraged ? 11 : 9;
    game.log('>>> ¡EMBESTIDA!', true);
    game.sfx.bossRoar();
  }

  stopCharge() {
    this.charging = false;
    this.chargeCd = this.enraged ? 4 + Math.random() * 2 : 6 + Math.random() * 3;
  }

  startSlam(game) {
    this.slamState = 0.6;
    game.log('>>> ¡GOLPE DE TIERRA!', true);
    game.sfx.bossRoar();
  }

  slamLand(game) {
    this.slamCd = this.enraged ? 5 + Math.random() * 2 : 6 + Math.random() * 3;
    this.group.position.set(this.x, 0, this.z);
    game.shake = Math.min(1, game.shake + 0.8);
    game.sfx.explosion();
    game.burstAt(new THREE.Vector3(this.x, 1, this.z));
    const { dist } = this.dirTo(game);
    if (dist < 5.5 && game.state === 'playing') game.damagePlayer(this.enraged ? 28 : 20);
  }

  startJump(game) {
    this.jumpState = 'air';
    this.jumpT = 0.55;
    this.jumpTargetX = game.player.x;
    this.jumpTargetZ = game.player.z;
    game.log('>>> ¡SALTO!', true);
    game.sfx.bossRoar();
  }

  jumpLand(game) {
    game.shake = Math.min(1, game.shake + 0.7);
    game.sfx.explosion();
    game.burstAt(new THREE.Vector3(this.x, 1, this.z));
    const { dist } = this.dirTo(game);
    if (dist < 4.5 && game.state === 'playing') game.damagePlayer(this.enraged ? 30 : 24);
  }

  // Modo enrage: más rápido y lanza orbes homing destructibles
  triggerEnrage(game) {
    if (this.enraged) return;
    this.enraged = true;
    this.speed *= 1.25;
    game.log('>>> ¡EL OGRO ESTÁ ENRAGEADO! ¡CUIDADO CON LOS ORBES!', true);
    game.sfx.bossRoar();
    this.skinMat.color.set(0x8a1a10);
    this.skinMat.emissive.set(0x5a0000);
    this.skinMat.emissiveIntensity = 0.6;
    this.eyeMat.color.set(0xff2200);
    this.eyeMat.emissive.set(0xff2200);
    this.eyeMat.emissiveIntensity = 4;
    this.group.scale.setScalar(1.1);
  }

  tryDodge(rayOrigin, rayDir, game) {
    if (this.dying || this.dodgeT > 0) return;
    const p = this.group.position;
    const px = p.x - rayOrigin.x, py = p.y - rayOrigin.y, pz = p.z - rayOrigin.z;
    const t = px * rayDir.x + py * rayDir.y + pz * rayDir.z;
    if (t < 0 || t > 40) return;
    const qx = rayOrigin.x + rayDir.x * t;
    const qy = rayOrigin.y + rayDir.y * t;
    const qz = rayOrigin.z + rayDir.z * t;
    if (Math.hypot(p.x - qx, p.y - qy, p.z - qz) < 2.4) {
      const ang = Math.random() * Math.PI * 2;
      this.dodgeX = Math.cos(ang);
      this.dodgeZ = Math.sin(ang);
      this.dodgeT = 0.45;
      game.sfx.dodge();
    }
  }
}

/* --------------------------- Arquero esqueleto --------------------------- */
export class Archer extends Enemy {
  constructor(x, z) {
    super('archer');
    this.health = 80;
    this.maxHealth = 80;
    this.speed = 1.7;
    this.shootCd = 1.2 + Math.random() * 0.8;
    this.barY = 2;

    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.7 });
    const darkBone = new THREE.MeshStandardMaterial({ color: 0x8a8474, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x88ccff, emissive: 0x2277ff, emissiveIntensity: 1.6 });

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), boneMat);
    pelvis.position.y = 0.55;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.4), boneMat);
    torso.position.y = 1.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), boneMat);
    head.position.y = 1.7;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.24), darkBone);
    jaw.position.set(0, 1.58, 0.1);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.03), eyeMat);
    eyeL.position.set(-0.1, 1.74, 0.2);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.7, 0.18), boneMat);
    legL.position.set(-0.16, 0.25, 0);
    const legR = legL.clone();
    legR.position.x = 0.16;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), boneMat);
    armL.position.set(-0.36, 1.1, 0.15);
    const armR = armL.clone();
    armR.position.x = 0.36;
    // Arco y flecha
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 12, Math.PI * 1.6), darkBone);
    bow.position.set(0.34, 1.18, 0.3);
    bow.rotation.x = Math.PI / 2;
    bow.rotation.z = -0.9;
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), boneMat);
    arrow.position.set(0.34, 1.18, 0.55);
    arrow.rotation.x = Math.PI / 2;
    const quiver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.14), darkBone);
    quiver.position.set(-0.36, 1.25, -0.25);
    quiver.rotation.z = 0.3;

    this.bow = bow;
    this.arrow = arrow;

    torso.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(pelvis, torso, head, jaw, eyeL, eyeR, legL, legR, armL, armR, bow, arrow, quiver);
    this.place(x, z);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    this.shootCd = Math.max(0, this.shootCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);
    const t = game.clock.elapsedTime;

    let tx = this.x, tz = this.z;
    if (dist > 11) {
      tx = this.x + nx * this.speed * dt;
      tz = this.z + nz * this.speed * dt;
    } else if (dist < 5.5) {
      tx = this.x - nx * 1.5 * dt;
      tz = this.z - nz * 1.5 * dt;
    } else {
      const sway = Math.sin(t * 1.3 + this.x * 3);
      tx = this.x + (-nz * sway) * 1.2 * dt;
      tz = this.z + (nx * sway) * 1.2 * dt;
    }
    if (!game.collides(tx, this.z, 0.4)) this.x = tx;
    if (!game.collides(this.x, tz, 0.4)) this.z = tz;
    this.group.position.set(this.x, Math.sin(t * 5 + this.x) * 0.06, this.z);
    this.group.rotation.y = Math.atan2(dx, dz);

    const pulling = this.shootCd < 0.35 ? 1 : 0;
    this.bow.rotation.z = -0.9 + pulling * 0.4;
    this.arrow.position.z = 0.55 - pulling * 0.28;

    if (this.shootCd <= 0 && dist < 20 && game.state === 'playing') {
      game.spawnArrow(this);
      this.shootCd = 1.6 + Math.random() * 0.8;
    }
  }
}

/* --------------------------- Brujo demoníaco --------------------------- */
export class Warlock extends Enemy {
  constructor(x, z) {
    super('warlock');
    this.health = 150;
    this.maxHealth = 150;
    this.speed = 1.3;
    this.castCd = 1.6 + Math.random();
    this.teleportCd = 4 + Math.random() * 3;
    this.barY = 2.45;

    const robeMat = new THREE.MeshStandardMaterial({ color: 0x3a1650, roughness: 0.85 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x2a0f3d, roughness: 0.8 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x66ff88, emissive: 0x22ff55, emissiveIntensity: 1.8 });
    this.orbMat = new THREE.MeshStandardMaterial({ color: 0x66ff88, emissive: 0x22ff55, emissiveIntensity: 2.5 });

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.72, 1.5, 10), robeMat);
    robe.position.y = 0.75;
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.74, 0.14, 10), hoodMat);
    trim.position.y = 1.4;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), robeMat);
    head.position.y = 1.68;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.6, 8), hoodMat);
    hood.position.y = 1.85;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.03), eyeMat);
    eyeL.position.set(-0.1, 1.7, 0.24);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.1;
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), this.orbMat);
    this.orb.position.set(0.35, 1.05, 0.32);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), robeMat);
    armL.position.set(-0.36, 1.0, 0.15);
    const armR = armL.clone();
    armR.position.x = 0.36;

    robe.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(robe, trim, head, hood, eyeL, eyeR, this.orb, armL, armR);
    this.place(x, z);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    this.castCd = Math.max(0, this.castCd - dt);
    this.teleportCd = Math.max(0, this.teleportCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);
    const t = game.clock.elapsedTime;

    let tx = this.x, tz = this.z;
    if (dist > 9) {
      tx = this.x + nx * this.speed * dt;
      tz = this.z + nz * this.speed * dt;
    } else if (dist < 4) {
      if (this.teleportCd <= 0) {
        game.teleportWarlock(this);
        this.teleportCd = 4 + Math.random() * 3;
      } else {
        tx = this.x - nx * 1.6 * dt;
        tz = this.z - nz * 1.6 * dt;
      }
    } else {
      const sway = Math.sin(t * 1.1 + this.x * 3);
      tx = this.x + (-nz * sway) * 1.1 * dt;
      tz = this.z + (nx * sway) * 1.1 * dt;
    }
    if (!game.collides(tx, this.z, 0.5)) this.x = tx;
    if (!game.collides(this.x, tz, 0.5)) this.z = tz;
    this.group.position.set(this.x, Math.sin(t * 4 + this.x) * 0.05, this.z);
    this.group.rotation.y = Math.atan2(dx, dz);

    const charging = this.castCd < 0.6 ? 1 : 0;
    this.orb.scale.setScalar(1 + Math.sin(t * 9) * 0.12 + charging * 0.5);
    this.orbMat.emissiveIntensity = 2.5 + charging * 3;

    if (this.castCd <= 0 && dist < 18 && game.state === 'playing') {
      game.spawnBolt(this);
      this.castCd = 2.1 + Math.random() * 0.5;
    }
  }
}

/* --------------------------- Dragón demoníaco --------------------------- */
export class Dragon extends Enemy {
  constructor(x, z) {
    super('dragon');
    this.health = 800;
    this.maxHealth = 800;
    this.fly = true;
    this.isBoss = true;
    this.flySpeed = 3.2;
    this.flyY = 6.5;
    this.breathCd = 2;
    this.attackCd = 1;
    this.dodgeT = 0;
    this.dodgeX = 0;
    this.dodgeZ = 0;
    this.barY = 2.8;
    this.barScale = 1.8;

    const scaleMat = new THREE.MeshStandardMaterial({ color: 0x7a1a14, roughness: 0.85 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a0d0a, roughness: 0.8 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0x8a4a2a, roughness: 0.9 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.4 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffdd44, emissive: 0xff8800, emissiveIntensity: 2 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x5a1414, roughness: 0.9 });
    this.enraged = false;
    this.scaleMat = scaleMat;
    this.wingMat = wingMat;
    this.eyeMat = eyeMat;

    // Cuerpo de dragón
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 2.2), scaleMat);
    body.position.y = 0.5;
    const belly = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 1.6), bellyMat);
    belly.position.set(0, 0.4, 0.2);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.5), darkMat);
    chest.position.set(0, 1.0, -1.1);
    // Cuello y cabeza
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.9), scaleMat);
    neck.position.set(0, 1.5, -1.35);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 1.2), scaleMat);
    head.position.set(0, 1.85, -2.0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.55), darkMat);
    snout.position.set(0, 1.78, -2.7);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.05), eyeMat);
    eyeL.position.set(-0.28, 1.95, -2.35);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.28;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 6), hornMat);
    hornL.position.set(-0.25, 2.35, -1.95);
    hornL.rotation.z = 0.4;
    const hornR = hornL.clone();
    hornR.position.x = 0.25;
    hornR.rotation.z = -0.4;
    // Cola
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.9), scaleMat);
    tail1.position.set(0, 0.5, 1.5);
    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.7), darkMat);
    tail2.position.set(0, 0.5, 2.3);
    const tailSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 6), hornMat);
    tailSpike.position.set(0, 0.7, 2.75);
    tailSpike.rotation.x = Math.PI / 2;
    // Patas
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.55, 0.5), darkMat);
    legL.position.set(-0.6, 0.25, 0.4);
    const legR = legL.clone();
    legR.position.x = 0.6;
    const legFwdL = legL.clone();
    legFwdL.position.set(-0.55, 0.3, -0.7);
    const legFwdR = legFwdL.clone();
    legFwdR.position.x = 0.55;

    // Alas grandes
    const wingL = new THREE.Group();
    wingL.position.set(-0.7, 1.1, -0.3);
    const wingMeshL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.1), wingMat);
    wingMeshL.position.x = -1.3;
    const wingTipL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6, 6), hornMat);
    wingTipL.position.set(-2.5, 0, 0.55);
    wingTipL.rotation.z = -Math.PI / 2;
    wingL.add(wingMeshL, wingTipL);
    const wingR = new THREE.Group();
    wingR.position.set(0.7, 1.1, -0.3);
    const wingMeshR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.1), wingMat);
    wingMeshR.position.x = 1.3;
    const wingTipR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6, 6), hornMat);
    wingTipR.position.set(2.5, 0, 0.55);
    wingTipR.rotation.z = Math.PI / 2;
    wingR.add(wingMeshR, wingTipR);

    this.wingL = wingL;
    this.wingR = wingR;

    body.castShadow = true;
    head.name = 'head';
    head.castShadow = true;
    this.group.add(body, belly, chest, neck, head, snout, eyeL, eyeR, hornL, hornR, tail1, tail2, tailSpike, legL, legR, legFwdL, legFwdR, wingL, wingR);
    this.place(x, z, this.flyY);
    this.buildHealthBar();
  }

  onUpdate(dt, game) {
    if (!this.enraged && this.health < this.maxHealth * 0.4) this.triggerEnrage(game);
    this.breathCd = Math.max(0, this.breathCd - dt);
    this.attackCd = Math.max(0, this.attackCd - dt);
    const { dx, dz, dist, nx, nz } = this.dirTo(game);
    const t = game.clock.elapsedTime;

    let vx, vz;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      vx = this.dodgeX * this.flySpeed * 2.6;
      vz = this.dodgeZ * this.flySpeed * 2.6;
    } else if (dist > 11) {
      vx = nx * this.flySpeed;
      vz = nz * this.flySpeed;
    } else if (dist < 6) {
      vx = -nx * this.flySpeed * 0.7;
      vz = -nz * this.flySpeed * 0.7;
    } else {
      const sway = Math.sin(t * 1.6 + this.x);
      vx = (-nz * sway) * 1.4;
      vz = (nx * sway) * 1.4;
    }

    const tx = this.x + vx * dt;
    const tz = this.z + vz * dt;
    this.slideMove(game, tx, tz, 1.1);
    this.x = Math.max(game.bounds.minX + 1.1, Math.min(game.bounds.maxX - 1.1, this.x));
    this.z = Math.max(game.bounds.minZ + 1.1, Math.min(game.bounds.maxZ - 1.1, this.z));

    const hover = this.flyY + Math.sin(t * 1.8 + this.x) * 0.5;
    this.group.position.set(this.x, hover, this.z);
    this.group.rotation.y = Math.atan2(dx, dz);
    this.group.rotation.z = Math.sin(t * 7) * 0.05;
    this.wingL.rotation.z = Math.sin(t * 7) * 0.9;
    this.wingR.rotation.z = -Math.sin(t * 7) * 0.9;

    if (this.breathCd <= 0 && dist < 20 && game.state === 'playing') {
      game.dragonBreath(this);
      this.breathCd = this.enraged ? 1.3 : 2.2;
    }
    if (dist < 3 && this.attackCd <= 0 && game.state === 'playing') {
      this.attackCd = this.enraged ? 1.0 : 1.4;
      game.damagePlayer(this.enraged ? 30 : 22);
      this.x -= nx * 1.2;
      this.z -= nz * 1.2;
    }
  }

  // Modo enrage: al caer bajo cierto % de vida el dragón se enfurece
  triggerEnrage(game) {
    if (this.enraged) return;
    this.enraged = true;
    this.flySpeed *= 1.35;
    game.log('>>> ¡EL DRAGÓN ESTÁ ENRAGEADO! MÁS RÁPIDO Y PELIGROSO', true);
    game.sfx.dragonRoar();
    this.scaleMat.color.set(0xff4a20);
    this.scaleMat.emissive.set(0x8a0a00);
    this.scaleMat.emissiveIntensity = 0.7;
    this.wingMat.color.set(0xd02014);
    this.wingMat.emissive.set(0x5a0a00);
    this.wingMat.emissiveIntensity = 0.5;
    this.eyeMat.emissiveIntensity = 4;
    this.group.scale.setScalar(1.12);
  }

  tryDodge(rayOrigin, rayDir, game) {
    if (this.dying || this.dodgeT > 0) return;
    const p = this.group.position;
    const px = p.x - rayOrigin.x, py = p.y - rayOrigin.y, pz = p.z - rayOrigin.z;
    const t = px * rayDir.x + py * rayDir.y + pz * rayDir.z;
    if (t < 0 || t > 40) return;
    const qx = rayOrigin.x + rayDir.x * t;
    const qy = rayOrigin.y + rayDir.y * t;
    const qz = rayOrigin.z + rayDir.z * t;
    if (Math.hypot(p.x - qx, p.y - qy, p.z - qz) < 2.6) {
      const ang = Math.random() * Math.PI * 2;
      this.dodgeX = Math.cos(ang);
      this.dodgeZ = Math.sin(ang);
      this.dodgeT = 0.45;
      game.sfx.dodge();
    }
  }
}

/* ------------------------------- Fábrica ------------------------------- */
export function createEnemy(x, z, type) {
  if (type === 'fire') return new FireDemon(x, z);
  if (type === 'fly') return new FlyingDemon(x, z);
  if (type === 'boss') return new Boss(x, z);
  if (type === 'archer') return new Archer(x, z);
  if (type === 'warlock') return new Warlock(x, z);
  if (type === 'dragon') return new Dragon(x, z);
  return new Imp(x, z);
}