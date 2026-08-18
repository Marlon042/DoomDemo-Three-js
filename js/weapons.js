import * as THREE from 'three';

export function buildWeapons() {
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x232528, metalness: 0.5, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0xff6600, emissiveIntensity: 0.5 });

  const pistol = buildPistol(metal, dark, tipMat);
  const ak = buildAK(metal, dark, wood, tipMat);
  ak.visible = false;

  return [
    { name: 'PISTOLA', group: pistol, damage: 34, fireRate: 0.2, auto: false, recoil: 1 },
    { name: 'AK-7', group: ak, damage: 18, fireRate: 0.08, auto: true, recoil: 0.5 },
  ];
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