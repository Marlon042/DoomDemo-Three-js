import * as THREE from 'three';

/* ------------------------------- Base ------------------------------- */
export class Enemy {
  constructor(type) {
    this.type = type;
    this.dying = false;
    this.dieT = 0;
    this.hitFlash = 0;
    this.health = 100;
    this.speed = 1;
    this.x = 0;
    this.z = 0;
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

  // Devuelve true cuando termina la animación de muerte (listo para eliminar)
  update(dt, game) {
    if (this.dying) {
      this.dieT += dt;
      const k = 1 - Math.min(1, this.dieT / 0.5);
      this.group.scale.setScalar(Math.max(0.001, k));
      if (this.type === 'fly') this.group.position.y = Math.max(0.05, this.group.position.y - dt * 6);
      return this.dieT >= 0.5;
    }
    this.updateHitFlash(dt);
    this.onUpdate(dt, game);
    return false;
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

    if (this.health <= 0) {
      this.dying = true;
      this.dieT = 0;
      game.kills++;
      game.sfx.die();
      game.updateHUD();
      if (game.kills >= game.totalEnemies) game.gameOver(true);
    }
  }
}

/* ------------------------------- Imp ------------------------------- */
export class Imp extends Enemy {
  constructor(x, z) {
    super('imp');
    this.health = 100;
    this.speed = 1.7;
    this.attackCd = 0.5 + Math.random();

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
    head.castShadow = true;
    this.group.add(body, head, eyeL, eyeR, hornL, hornR);
    this.place(x, z);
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
    this.speed = 1.2;
    this.castCd = 1.5 + Math.random() * 1.5;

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
    head.castShadow = true;
    this.group.add(body, chest, crystal, head, eyeL, eyeR, hornL, hornR, handL, handR, this.orb);
    this.place(x, z);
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
    this.speed = 2.2;
    this.attackCd = 0.8 + Math.random();
    this.flyY = 4.2;
    this.dodgeT = 0;
    this.dodgeX = 0;
    this.dodgeZ = 0;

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
    head.castShadow = true;
    this.group.add(body, head, eyeL, eyeR, tail, hornL, hornR, wingL, wingR);
    this.place(x, z, 4.2);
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
    if (!game.collides(tx, this.z, 0.6)) this.x = tx;
    if (!game.collides(this.x, tz, 0.6)) this.z = tz;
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

/* ------------------------------- Fábrica ------------------------------- */
export function createEnemy(x, z, type) {
  if (type === 'fire') return new FireDemon(x, z);
  if (type === 'fly') return new FlyingDemon(x, z);
  return new Imp(x, z);
}