import * as THREE from 'three';

export function buildWeapons() {
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.5, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0xff6600, emissiveIntensity: 0.5 });

  const pistol = buildPistol(metal, dark, tipMat);
  const ak = buildAK(metal, dark, wood, tipMat);
  const launcher = buildLauncher(metal, dark, tipMat);
  const prl = buildPRL();
  const sniper = buildSniper(metal, dark, wood);
  ak.visible = false;
  launcher.visible = false;
  prl.visible = false;
  sniper.visible = false;

  return [
    { name: 'PISTOLA', group: pistol, damage: 34, fireRate: 0.2, auto: false, recoil: 1 },
    { name: 'AK-7', group: ak, damage: 18, fireRate: 0.08, auto: true, recoil: 0.5 },
    { name: 'LANZAMISILES', group: launcher, damage: 70, fireRate: 0.9, auto: false, recoil: 1.4, rocket: true },
    { name: 'PRL-412', group: prl, damage: 99999, fireRate: 1.1, auto: false, recoil: 1.2, prl: true },
    { name: 'FRANCOTIRADOR', group: sniper, damage: 120, fireRate: 1.3, auto: false, recoil: 2.2, sniper: true },
  ];
}

function buildSniper(metal, dark, wood) {
  const g = new THREE.Group();
  const lens = new THREE.MeshStandardMaterial({ color: 0x88ccff, emissive: 0x2266aa, emissiveIntensity: 0.8 });

  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.95), dark);
  barrel.position.set(0, 0.04, -0.5);
  const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.12), metal);
  muzzleBrake.position.set(0, 0.04, -0.98);
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.4), metal);
  receiver.position.set(0, 0.03, 0.02);
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.14), metal);
  bolt.position.set(0.08, 0.09, 0.08);
  bolt.rotation.z = 0.6;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.42), wood);
  stock.position.set(0, -0.04, 0.32);
  stock.rotation.x = -0.06;
  const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), wood);
  cheek.position.set(0, 0.06, 0.3);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.12), wood);
  grip.position.set(0, -0.15, 0.14);
  grip.rotation.z = 0.25;
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.1), dark);
  mag.position.set(0, -0.08, -0.02);

  // Mira telescópica
  const scopeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), dark);
  scopeBody.rotation.x = Math.PI / 2;
  scopeBody.position.set(0, 0.17, -0.12);
  const scopeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 10), metal);
  scopeFront.rotation.x = Math.PI / 2;
  scopeFront.position.set(0, 0.17, -0.3);
  const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 10), lens);
  scopeLens.rotation.x = Math.PI / 2;
  scopeLens.position.set(0, 0.17, -0.33);
  const scopeRear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), metal);
  scopeRear.rotation.x = Math.PI / 2;
  scopeRear.position.set(0, 0.17, 0.06);
  const mountL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.04), dark);
  mountL.position.set(-0.03, 0.11, -0.12);
  const mountR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.04), dark);
  mountR.position.set(0.03, 0.11, -0.12);

  // Bípode
  const bipodL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.02), metal);
  bipodL.position.set(-0.06, -0.06, -0.85);
  bipodL.rotation.z = 0.35;
  const bipodR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.02), metal);
  bipodR.position.set(0.06, -0.06, -0.85);
  bipodR.rotation.z = -0.35;

  g.add(barrel, muzzleBrake, receiver, bolt, stock, cheek, grip, mag,
    scopeBody, scopeFront, scopeLens, scopeRear, mountL, mountR, bipodL, bipodR);
  return g;
}

function buildPistol(metal, dark, tipMat) {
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

function buildAK(metal, dark, wood, tipMat) {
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

function buildLauncher(metal, dark, tipMat) {
  const g = new THREE.Group();
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 12), metal);
  tube.rotation.x = Math.PI / 2;
  tube.position.set(0, 0.05, -0.3);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 12), dark);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.05, -0.72);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.18), dark);
  sight.position.set(0, 0.2, -0.3);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.3), metal);
  body.position.set(0, 0.02, 0.08);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.14), dark);
  grip.position.set(0, -0.17, 0.12);
  grip.rotation.z = 0.1;
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.3), metal);
  stock.position.set(0, -0.05, 0.3);
  stock.rotation.x = 0.05;
  const rocket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.28, 8), dark);
  rocket.rotation.x = Math.PI / 2;
  rocket.position.set(0, 0.05, -0.42);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 8), tipMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.05, -0.64);
  g.add(tube, muzzle, sight, body, grip, stock, rocket, nose);
  return g;
}

function buildPRL() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe8eef5, metalness: 0.85, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x10141c, metalness: 0.4, roughness: 0.6 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x55ccff, emissiveIntensity: 1.6 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.4), white);
  body.position.set(0, 0.02, 0.02);
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), dark);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(0, 0.05, -0.22);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), glow);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0.05, -0.22);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.24, 0.14), dark);
  grip.position.set(0, -0.19, 0.14);
  grip.rotation.z = 0.12;
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 0.2), white);
  sight.position.set(0, 0.17, 0.02);

  const prongGeo = new THREE.ConeGeometry(0.03, 0.18, 6);
  const prongs = [];
  for (let i = -1; i <= 1; i++) {
    const prong = new THREE.Mesh(prongGeo, glow);
    prong.rotation.x = Math.PI / 2;
    prong.position.set(i * 0.07, 0.05, -0.42);
    prongs.push(prong);
    g.add(prong);
  }

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), dark);
  cap.position.set(0, 0.05, -0.3);
  g.add(body, coil, core, grip, sight, cap);
  g.userData = { glow, prongs };
  return g;
}