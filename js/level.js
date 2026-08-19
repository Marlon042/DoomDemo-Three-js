import * as THREE from 'three';
import { noiseTexture } from './textures.js';

export const TILE = 2;
export const WALL_H = 8;

// Obstáculos de ruinas (tamaño en tiles y altura en unidades de mundo)
const OBSTACLES = {
  b: { w: 1, d: 1, h: 0.9, style: 'rubble' },
  B: { w: 1, d: 1, h: 2.2, style: 'block' },
  C: { w: 1, d: 1, h: 5.6, style: 'column' },
  S: { w: 2, d: 1, h: 1.5, style: 'slab' },
  R: { w: 2, d: 2, h: 1.1, style: 'pile' },
};

// Nivel: # pared · . suelo · P jugador · E imp · F demonio de fuego · V demonio volador · H botiquín · T antorcha
// Nivel 2 añade: A arquero esqueleto · W brujo demoníaco
// Obstáculos de ruinas (alturas variables): b escombros bajos · B bloque medio · C columna rota alta · S losa caída (2 tiles) · R montículo de escombros (2x2)
export const LEVELS = [
  {
    name: 'ARENA INFERNAL',
    bossType: 'boss',
    bossName: 'OGRO DEMONIO',
    map: [
      "########################",
      "#...T..........T.......#",
      "#.P...........#........#",
      "#.................E....#",
      "#......#......E........#",
      "#..E...#......T........#",
      "#......#...............#",
      "#........V.............#",
      "#....#........F........#",
      "#....#.................#",
      "#..V..........#....E...#",
      "#..........T..#........#",
      "#...........#..#.......#",
      "#...H........#.....F...#",
      "#..........#.........E.#",
      "#..........#.......T...#",
      "#..E.....H.............#",
      "########################",
    ],
    theme: {
      sky: 0x0a0505,
      fog: 0x0a0505, fogNear: 18, fogFar: 55,
      floor: [52, 52, 48],
      ceil: [26, 24, 26],
      wall: [88, 72, 60],
      hemi: [0x2a2018, 0x0a0805, 0.45],
      sun: null,
      hasCeiling: true,
      hasTorches: true,
    },
  },
  {
    name: 'RUINAS AL AMANECER',
    bossType: 'dragon',
    bossName: 'DRAGÓN DEMONÍACO',
map: [
      "########################",
      "#.P..........A.........#",
      "#.....C..........S.....#",
      "#..R........b.......E..#",
      "#....W........B........#",
      "#..V............b..V...#",
      "#.........A....W.......#",
      "#.F.....S....C.....E...#",
      "#...W.....b............#",
      "#....E...R....H..E.....#",
      "#.....C.............W..#",
      "#.A.......W............#",
      "#...E.......C..b..F....#",
      "#.F....b.....A....V....#",
      "#.....W......B......E..#",
      "#..E..............b....#",
      "#...A........H....E..A.#",
      "########################",
    ],
    theme: {
      sky: 0xffd9b8,
      fog: 0xffdcbe, fogNear: 30, fogFar: 90,
      floor: [214, 186, 143],
      ceil: [0, 0, 0],
      wall: [233, 217, 190],
      hemi: [0xfff4e0, 0xc8a878, 1.1],
      sun: { color: 0xffe0b0, intensity: 1.6 },
      hasCeiling: false,
      hasTorches: false,
    },
  },
];

export function buildLevel(scene, def) {
  const MAP = def.map;
  const COLS = MAP[0].length;
  const ROWS = MAP.length;
  const th = def.theme;

  const floorTex = noiseTexture(...th.floor);
  floorTex.repeat.set(COLS, ROWS);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * TILE, ROWS * TILE), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Techo (solo en interiores)
  let ceiling = null;
  if (th.hasCeiling) {
    const ceilTex = noiseTexture(...th.ceil);
    ceilTex.repeat.set(COLS, ROWS);
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.95 });
    ceiling = new THREE.Mesh(new THREE.PlaneGeometry(COLS * TILE, ROWS * TILE), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = WALL_H;
    scene.add(ceiling);
  }

  const wallTex = noiseTexture(...th.wall);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x6a5a48, roughness: 0.95 });
  const wallGeo = new THREE.BoxGeometry(TILE, WALL_H, TILE);

  const walls = [];
  const wallMeshes = [];
  const enemySpawns = [];
  const pickups = [];
  const torches = [];
  const playerStart = { x: 0, z: 0 };
  const bounds = {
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
        scene.add(m);
        wallMeshes.push(m);
        walls.push({ minX: wx - 1, maxX: wx + 1, minZ: wz - 1, maxZ: wz + 1, h: WALL_H });
      } else if (c === 'b' || c === 'B' || c === 'C' || c === 'S' || c === 'R') {
        const ob = buildObstacle(wx, wz, OBSTACLES[c], wallMat, darkMat);
        for (const m of ob.meshes) scene.add(m);
        wallMeshes.push(...ob.meshes);
        walls.push(ob.aabb);
      } else if (c === 'T' && th.hasTorches) {
        const t = buildTorch(wx, wz, 3.4);
        scene.add(t.group);
        scene.add(t.light);
        torches.push(t);
      } else if (c === 'P') {
        playerStart.x = wx;
        playerStart.z = wz;
      } else if (c === 'E') {
        enemySpawns.push({ x: wx, z: wz, type: 'imp' });
      } else if (c === 'F') {
        enemySpawns.push({ x: wx, z: wz, type: 'fire' });
      } else if (c === 'V') {
        enemySpawns.push({ x: wx, z: wz, type: 'fly' });
      } else if (c === 'A') {
        enemySpawns.push({ x: wx, z: wz, type: 'archer' });
      } else if (c === 'W') {
        enemySpawns.push({ x: wx, z: wz, type: 'warlock' });
      } else if (c === 'H') {
        const p = createPickupMesh(wx, wz);
        scene.add(p.group);
        pickups.push(p);
      }
    }
  }

  // Antorchas fijas en los muros del contorno (interior)
  if (th.hasTorches) {
    const bz = -(ROWS / 2) * TILE + 1;
    const bz2 = (ROWS / 2) * TILE - 1;
    const bx = -(COLS / 2) * TILE + 1;
    const bx2 = (COLS / 2) * TILE - 1;
    for (const c of [3, 7, 11, 15, 19]) {
      const x = (c - COLS / 2) * TILE;
      const t1 = buildTorch(x, bz, 3.4);
      scene.add(t1.group); scene.add(t1.light); torches.push(t1);
      const t2 = buildTorch(x, bz2, 3.4);
      scene.add(t2.group); scene.add(t2.light); torches.push(t2);
    }
    for (const r of [4, 9, 14]) {
      const z = (r - ROWS / 2) * TILE;
      const t3 = buildTorch(bx, z, 3.4);
      scene.add(t3.group); scene.add(t3.light); torches.push(t3);
      const t4 = buildTorch(bx2, z, 3.4);
      scene.add(t4.group); scene.add(t4.light); torches.push(t4);
    }

    // Lámparas colgantes del techo (iluminación central)
    for (const [lx, lz] of [[0, 0], [14, -10], [14, 10], [-14, -10], [-14, 10]]) {
      const lamp = buildHangingLamp(lx, lz);
      scene.add(lamp.group); scene.add(lamp.light); torches.push(lamp);
    }
  }

  return { walls, wallMeshes, floor, ceiling, enemySpawns, pickups, torches, playerStart, bounds };
}

function buildHangingLamp(x, z) {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.5, roughness: 0.5 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 6), darkMetal);
  chain.position.y = WALL_H - 1.2;
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.55, 8), darkMetal);
  cage.position.y = WALL_H - 2.5;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 8), flameMat);
  flame.position.y = WALL_H - 2.55;

  g.add(chain, cage, flame);
  g.position.set(x, 0, z);

  const light = new THREE.PointLight(0xffaa55, 5, 24, 2);
  light.position.set(x, WALL_H - 2.4, z);

  return { group: g, light, flame, base: 5, phase: Math.random() * 10 };
}

function buildTorch(x, z, base) {
  const g = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c1c20, metalness: 0.6, roughness: 0.4 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.9 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 6), wood);
  pole.position.y = 0.55;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.2, 8), darkMetal);
  cup.position.y = 1.3;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.4, 8), flameMat);
  flame.position.y = 1.62;

  g.add(pole, cup, flame);
  g.position.set(x, 0, z);

  const light = new THREE.PointLight(0xff9944, base, 16, 2);
  light.position.set(x, 2.6, z);

  return { group: g, light, flame, base, phase: Math.random() * 10 };
}

function createPickupMesh(x, z) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x33ff55, emissive: 0x115511 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.28), mat);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.28), mat);
  g.add(a, b);
  g.position.set(x, 0.75, z);
  return { group: g, x, z, t: Math.random() * 10 };
}

/* --------------------------- Obstáculos de ruinas --------------------------- */
export function countEnemies(def) {
  const s = def.map.join('');
  const c = ch => (s.split(ch).length - 1);
  const imps = c('E'), fire = c('F'), fly = c('V'), archer = c('A'), warlock = c('W');
  return { total: imps + fire + fly + archer + warlock, imps, fire, fly, archer, warlock };
}
function buildObstacle(wx, wz, def, wallMat, darkMat) {
  const meshes = [];
  const cx = wx + (def.w - 1) * TILE / 2;
  const cz = wz + (def.d - 1) * TILE / 2;
  const H = def.h;

  const addBox = (bx, by, bz, bw, bh, bd, mat, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(bx, by, bz);
    m.rotation.y = rotY;
    m.castShadow = true;
    m.receiveShadow = true;
    meshes.push(m);
  };

  if (def.style === 'rubble') {
    // Escombros bajos: amasijo de piedras pequeñas
    addBox(cx, H / 2, cz, def.w * TILE * 0.85, H, def.d * TILE * 0.85, wallMat, Math.random() * 0.5);
    addBox(cx + 0.35, H + 0.25, cz - 0.2, 0.55, 0.5, 0.45, darkMat, 0.6);
    addBox(cx - 0.4, H + 0.15, cz + 0.3, 0.45, 0.3, 0.45, wallMat, -0.4);
  } else if (def.style === 'block') {
    // Bloque de piedra medio con coronación
    addBox(cx, H / 2, cz, def.w * TILE * 0.92, H, def.d * TILE * 0.92, wallMat);
    addBox(cx, H + 0.2, cz, def.w * TILE * 1.02, 0.38, def.d * TILE * 1.02, darkMat);
  } else if (def.style === 'column') {
    // Columna rota: fuste + capitel caído en la cima
    addBox(cx, H * 0.42, cz, def.w * TILE * 0.5, H * 0.84, def.d * TILE * 0.5, wallMat);
    addBox(cx + 0.18, H * 0.9, cz - 0.1, 0.65, 0.95, 0.65, darkMat, 0.7);
    addBox(cx - 0.32, H * 0.95, cz + 0.15, 0.45, 0.5, 0.45, wallMat, -0.5);
  } else if (def.style === 'slab') {
    // Losa caída tumbada con junta oscura
    addBox(cx, H / 2, cz, def.w * TILE * 0.96, H, def.d * TILE * 0.92, wallMat);
    addBox(cx, H * 0.74, cz, def.w * TILE * 0.96, 0.14, def.d * TILE * 0.92, darkMat);
  } else if (def.style === 'pile') {
    // Montículo de escombros grande
    addBox(cx, H * 0.5, cz, def.w * TILE * 0.9, H, def.d * TILE * 0.9, wallMat);
    addBox(cx - 0.5, H + 0.3, cz - 0.3, 0.75, 0.8, 0.6, darkMat, 0.4);
    addBox(cx + 0.55, H + 0.25, cz + 0.35, 0.85, 0.6, 0.75, wallMat, -0.5);
    addBox(cx + 0.15, H + 0.55, cz - 0.5, 0.5, 0.5, 0.5, darkMat, 0.9);
  }

  const halfW = (def.w * TILE) / 2;
  const halfD = (def.d * TILE) / 2;
  return {
    meshes,
    aabb: { minX: cx - halfW, maxX: cx + halfW, minZ: cz - halfD, maxZ: cz + halfD, h: def.h },
  };
}