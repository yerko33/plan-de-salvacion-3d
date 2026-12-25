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

export function getEarthTexture() {
  const key = 'earth';
  if (cache.has(key)) return cache.get(key);

  const tex = makeCanvas(512, (ctx, s) => {
    // Océano profundo
    ctx.fillStyle = '#145da0';
    ctx.fillRect(0, 0, s, s);

    // Continentes orgánicos
    ctx.fillStyle = '#2d6a4f';
    const blobs = [
      [110, 160, 58, 85],
      [145, 290, 42, 70],
      [275, 145, 72, 65],
      [310, 250, 50, 62],
      [410, 190, 60, 55],
      [430, 320, 38, 30]
    ];
    blobs.forEach(([cx, cy, rx, ry]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Casquetes polares
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, s, 26);
    ctx.fillRect(0, s - 26, s, 26);
  });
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
