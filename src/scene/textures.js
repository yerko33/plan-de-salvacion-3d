import * as THREE from 'three';

const cache = new Map();

function makeCanvas(size, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getMarbleTexture(baseColor = '#f8f9fa', veinColor = '#cbd5e1') {
  const key = `marble_${baseColor}_${veinColor}`;
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, s, s);

    ctx.strokeStyle = veinColor;
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.lineWidth = 0.8 + (i % 3) * 1.2;
      let x = (i * 53) % s;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < s) {
        y += 24;
        x += Math.sin(y * 0.03 + i) * 14;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
  tex.repeat.set(3, 3);
  cache.set(key, tex);
  return tex;
}

export function getGrassTexture() {
  const key = 'grass';
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(0, 0, s, s);
    const colors = ['#40916c', '#1b4332', '#52b788', '#3a5a40'];
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = colors[i % colors.length];
      const x = (i * 97) % s;
      const y = (i * 53) % s;
      ctx.fillRect(x, y, 2, 4);
    }
  });
  tex.repeat.set(6, 6);
  cache.set(key, tex);
  return tex;
}

export function getStoneTexture(base = '#495057', speck = '#343a40') {
  const key = `stone_${base}_${speck}`;
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? speck : 'rgba(255,255,255,0.06)';
      ctx.fillRect((i * 73) % s, (i * 41) % s, 3, 3);
    }
  });
  tex.repeat.set(4, 4);
  cache.set(key, tex);
  return tex;
}

export function getFabricTexture(base = '#f1f5f9') {
  const key = `fabric_${base}`;
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let y = 0; y < s; y += 3) {
      ctx.fillRect(0, y, s, 1);
    }
    for (let x = 0; x < s; x += 3) {
      ctx.fillRect(x, 0, 1, s);
    }
  });
  tex.repeat.set(4, 4);
  cache.set(key, tex);
  return tex;
}

export function getOceanTexture() {
  const key = 'ocean_only';
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#1e6091');
    grad.addColorStop(0.5, '#184e77');
    grad.addColorStop(1, '#1e6091');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Sutiles corrientes marinas
    ctx.strokeStyle = 'rgba(144, 224, 239, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      ctx.beginPath();
      const y = (i * 19) % s;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(s * 0.33, y + 10, s * 0.66, y - 10, s, y);
      ctx.stroke();
    }
  });
  cache.set(key, tex);
  return tex;
}

function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const lerp = (a, b, t) => a + (b - a) * t;
  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  return lerp(
    lerp(lerp(n000, n100, ux), lerp(n010, n110, ux), uy),
    lerp(lerp(n001, n101, ux), lerp(n011, n111, ux), uy),
    uz
  );
}

/**
 * Elevación continental determinista [0..1] para una dirección unitaria (nx, ny, nz)
 * en la esfera de la Tierra. > 0.50 es tierra firme, <= 0.50 es océano.
 */
export function getEarthElevation(nx, ny, nz) {
  let val = 0;
  let amp = 0.52;
  let freq = 1.65;
  for (let i = 0; i < 4; i++) {
    val += amp * noise3(nx * freq + 3.1, ny * freq + 1.7, nz * freq + 4.9);
    freq *= 2.1;
    amp *= 0.48;
  }
  return val;
}

export function getEarthTexture() {
  const key = 'earth_fbm_v2';
  if (cache.has(key)) return cache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let py = 0; py < size; py++) {
    const theta = (py / size) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let px = 0; px < size; px++) {
      const phi = (px / size) * Math.PI * 2;
      const nx = -Math.cos(phi) * sinT;
      const ny = cosT;
      const nz = Math.sin(phi) * sinT;
      const elev = getEarthElevation(nx, ny, nz);

      let r, g, b;
      if (elev < 0.45) {
        r = 14; g = 68; b = 112;
      } else if (elev < 0.50) {
        const t = (elev - 0.45) / 0.05;
        r = 14 + t * 22; g = 68 + t * 64; b = 112 + t * 52;
      } else if (elev < 0.535) {
        r = 205; g = 180; b = 128;
      } else if (elev < 0.68) {
        const t = (elev - 0.535) / 0.145;
        r = 74 - t * 32; g = 148 - t * 44; b = 76 - t * 22;
      } else if (elev < 0.78) {
        const t = (elev - 0.68) / 0.10;
        r = 122 + t * 24; g = 104 + t * 12; b = 74 + t * 24;
      } else {
        r = 236; g = 242; b = 248;
      }

      const idx = (py * size + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function getBookPageTexture() {
  const key = 'book_page';
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(256, (ctx, s) => {
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#b08968';
    for (let y = 28; y < s - 24; y += 14) {
      ctx.fillRect(24, y, s - 48 - ((y * 7) % 40), 3);
    }
  });
  cache.set(key, tex);
  return tex;
}
