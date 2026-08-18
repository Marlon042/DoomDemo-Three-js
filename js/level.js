import * as THREE from 'three';
import { noiseTexture } from './textures.js';

export const TILE = 2;
export const WALL_H = 2.6;

// Nivel: # pared · . suelo · P jugador · E imp · F demonio de fuego · V demonio volador · H botiquín
export const MAP = [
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

export const COLS = MAP[0].length;
export const ROWS = MAP.length;

export function buildLevel(scene) {
  const floorTex = noiseTexture(46, 48, 44);
  floorTex.repeat.set(COLS, ROWS);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(COLS * TILE, ROWS * TILE), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallTex = noiseTexture(84, 66, 56);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const wallGeo = new THREE.BoxGeometry(TILE, WALL_H, TILE);

  const walls = [];
  const wallMeshes = [];
  const enemySpawns = [];
  const pickups = [];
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
        walls.push({ minX: wx - 1, maxX: wx + 1, minZ: wz - 1, maxZ: wz + 1 });
      } else if (c === 'P') {
        playerStart.x = wx;
        playerStart.z = wz;
      } else if (c === 'E') {
        enemySpawns.push({ x: wx, z: wz, type: 'imp' });
      } else if (c === 'F') {
        enemySpawns.push({ x: wx, z: wz, type: 'fire' });
      } else if (c === 'V') {
        enemySpawns.push({ x: wx, z: wz, type: 'fly' });
      } else if (c === 'H') {
        const p = createPickupMesh(wx, wz);
        scene.add(p.group);
        pickups.push(p);
      }
    }
  }

  return { walls, wallMeshes, enemySpawns, pickups, playerStart, bounds };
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