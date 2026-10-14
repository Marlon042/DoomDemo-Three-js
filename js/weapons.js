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

/* --------------------------- Modelos 3D externos ---------------------------
 * Los modelos_GLTF_ son opcionales: si el archivo no está o falla la carga,
 * el juego se queda con el arma procedural de arriba y todo funciona igual.
 *
 * Procedimiento para añadir un modelo nuevo:
 *   1. Copia el .glb en assets/weapons/
 *   2. Añádelo a WEAPON_MODELS con la ruta
 *   3. Ajusta WEAPON_MODEL_CFG (orientación, tamaño y encuadre)
 *
 * Ajustes por arma, para afinar a ojo:
 *   rot  - rotación en grados (X, Y, Z). Lo más habitual es que el modelo venga
 *          con el cañón hacia otro eje: try rot = [0, 90, 0] o [90, 0, 0].
 *   size - longitud máxima deseada en unidades de mundo (1 unidad = 1 m).
 *   pos  - desplazamiento dentro del grupo del arma para encuadrarlo.
 */

export const WEAPON_MODELS = {
  0: 'assets/weapons/pistol_001.glb',         // PISTOLA
  1: 'assets/weapons/rifle_001.glb',          // AK-7
  4: 'assets/weapons/sniper_rifle_001.glb',   // FRANCOTIRADOR
};

// rot: los modelos de Fab vienen con el cañón a lo largo del eje X, así que
//      ~90° en Y los pone mirando al frente (-Z). Pasarse de 90° (unos 100°)
//      es lo que hace que se vea el flanco del arma en vez de solo el cañón:
//      es el ángulo típico de un viewmodel en primera persona.
// size: longitud máxima deseada en unidades del mundo (1 unidad = 1 m).
// pos:  encuadre dentro del grupo del arma (a la derecha y abajo).
export const WEAPON_MODEL_CFG = {
  0: { rot: [0, 100, 0], size: 0.52, pos: [0.19, 0.02, -0.15] },
  1: { rot: [0, 100, 0], size: 0.92, pos: [0.22, 0.00, -0.24] },
  4: { rot: [0, 100, 0], size: 1.25, pos: [0.22, 0.00, -0.30] },
};

/**
 * Carga GLTFLoader solo si hace falta. Se importa de forma diferida para que
 * el juego arranque igual aunque no haya modelos 3D en el proyecto.
 */
export async function createWeaponLoader() {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  return new GLTFLoader();
}

/**
 * Entorno de iluminación para que los materiales PBR (los .glb traen metalness
 * alto) no se vean negros. Sin un mapa de entorno, un metal es prácticamente
 * una superficie negra. Se genera una sola vez y se reutiliza.
 *
 * Solo se aplica a los modelos externos: el resto de la escena mantiene su
 * iluminación original.
 */
export async function createMetalEnvironment(renderer) {
  const [{ RoomEnvironment }, THREE] = await Promise.all([
    import('three/addons/environments/RoomEnvironment.js'),
    import('three'),
  ]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  return env;
}

/**
 * Devuelve un Group listo para colgar del arma, o null si no se pudo cargar.
 * Nunca lanza: un asset roto no debe tumbar el juego.
 */
export function loadWeaponModel(loader, index, env) {
  const url = WEAPON_MODELS[index];
  if (!url) return Promise.resolve(null);
  return new Promise(resolve => {
    loader.load(
      url,
      gltf => {
        try { resolve(prepareWeaponModel(gltf.scene, index, env)); }
        catch (e) { console.warn('[armas] modelo inválido en ' + url, e); resolve(null); }
      },
      undefined,
      () => resolve(null) // 404 o error de red: se mantiene el arma procedural
    );
  });
}

const DEG = Math.PI / 180;

function prepareWeaponModel(root, index, env) {
  const cfg = WEAPON_MODEL_CFG[index] || {};
  const rot = cfg.rot || [0, 0, 0];

  // 1. Orientación primero: el encuadre se calcula sobre el modelo ya girado.
  root.rotation.set(rot[0] * DEG, rot[1] * DEG, rot[2] * DEG);
  root.updateMatrixWorld(true);

  // 2. Escala: se normaliza la dimensión mayor a la longitud pedida, para que
  //    un revolver y un francotirador ocupen lo mismo en pantalla.
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = (cfg.size || 0.7) / maxDim;

  // 3. Centrado en el origen del pivote (el agarre queda donde el grupo).
  const center = box.getCenter(new THREE.Vector3());
  root.position.sub(center);

  const pivot = new THREE.Group();
  pivot.add(root);
  pivot.scale.setScalar(scale);
  const pos = cfg.pos || [0, 0, 0];
  pivot.position.set(pos[0], pos[1], pos[2]);

  // El arma cuelga de la cámara: no projectiona sombras (el mapa de sombras es
  // una pasada extra por fotograma) ni se recorta por el plano cercano.
  pivot.traverse(m => {
    if (!m.isMesh) return;
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    // Los .glb traen materiales PBR con metalness alto. Sin un mapa de entorno
    // un metal es prácticamente negro, así que se les asigna el generado por
    // createMetalEnvironment(). Solo afecta a estos modelos.
    if (env && m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        mat.envMap = env;
        mat.envMapIntensity = 0.6;
        mat.needsUpdate = true;
      }
    }
  });

  return pivot;
}