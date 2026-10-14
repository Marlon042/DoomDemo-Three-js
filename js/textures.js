import * as THREE from 'three';

// Caché de texturas por color y repetición. Antes cada carga de nivel
// generaba tres canvases de 256x256 desde cero (65k píxeles de ruido cada uno)
// y los volvía a subir a la GPU, lo que se notaba como una pausa al empezar.
const cache = new Map();

export function noiseTexture(baseR, baseG, baseB, repX = 1, repY = 1) {
  const key = `${baseR},${baseG},${baseB},${repX},${repY}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
  ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath();
    let x = Math.random() * size, y = Math.random() * size;
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += (Math.random() - 0.5) * 46;
      y += (Math.random() - 0.5) * 46;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = 4;
  tex.__shared = true; // marcada para no liberarla al cambiar de nivel
  cache.set(key, tex);
  return tex;
}