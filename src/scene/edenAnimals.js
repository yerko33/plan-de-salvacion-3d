import * as THREE from 'three';

function makeFurTexture(baseHex, accentHex, mode = 'mottled', count = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (mode === 'stripes-tiger' || mode === 'stripes-zebra') {
    ctx.fillStyle = accentHex;
    const isZebra = mode === 'stripes-zebra';
    for (let i = 0; i < count; i++) {
      const y = (i / count) * 256;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 12) {
        const wave = Math.sin(x * 0.045 + i * 1.35) * (isZebra ? 6 : 9);
        const taper = isZebra ? 5.5 : 4.5 + Math.sin(x * 0.025 + i) * 3.0;
        ctx.lineTo(x, y + taper + wave);
      }
      for (let x = 256; x >= 0; x -= 12) {
        const wave = Math.sin(x * 0.045 + i * 1.35) * (isZebra ? 6 : 9);
        ctx.lineTo(x, y - (isZebra ? 3.5 : 2.5) + wave);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (mode === 'dappled') {
    // Suave pelaje moteado para ciervo
    for (let i = 0; i < 48; i++) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 256;
      const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 256;
      const r = 3.5 + (i % 5) * 1.6;
      ctx.fillStyle = accentHex;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.3, r * 0.85, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  } else if (mode === 'wool') {
    // Rizos suaves de lana para cordero
    for (let i = 0; i < 160; i++) {
      const x = (Math.sin(i * 19.31) * 0.5 + 0.5) * 256;
      const y = (Math.cos(i * 43.17) * 0.5 + 0.5) * 256;
      const r = 6 + (i % 6) * 2;
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.32;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  // Micro-trazos de pelaje fino en todos los modos
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 240; i++) {
    const x = (Math.sin(i * 31.7) * 0.5 + 0.5) * 256;
    const y = (Math.cos(i * 17.3) * 0.5 + 0.5) * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7, y + 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Crea un torso orgánico esculpido (LatheGeometry rotado en eje Z)
 * con pecho robusto, cintura natural y grupa muscular.
 */
function makeOrganicTorso(profilePts, mat, scaleX = 0.85, scaleY = 0.92) {
  const geo = new THREE.LatheGeometry(profilePts, 24);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(scaleX, scaleY, 1.0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Patas articuladas de cuadrúpedo (muslo/hombro muscular -> rodilla -> caña delgada -> pata/pezuña)
 */
function addArticulatedLegs(
  group,
  legPositions,
  upperMat,
  lowerMat,
  pawMat,
  { upperR = 0.08, midR = 0.048, lowerR = 0.036, height = 0.60, isHoof = false } = {}
) {
  const upperH = height * 0.48;
  const lowerH = height * 0.50;
  legPositions.forEach(([lx, lz, isFront]) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, height, lz);

    // Hombro / cadera muscular
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(upperR * 1.15, 12, 10), upperMat);
    shoulder.scale.set(0.85, 1.15, 1.1);
    legGroup.add(shoulder);

    // Parte superior ligeramente inclinada
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(upperR, midR, upperH, 12), upperMat);
    upper.position.set(0, -upperH * 0.5, isFront ? -0.02 : -0.04);
    upper.rotation.x = isFront ? 0.08 : 0.22;
    legGroup.add(upper);

    // Articulación de rodilla / corvejón
    const knee = new THREE.Mesh(new THREE.SphereGeometry(midR * 1.05, 10, 10), lowerMat);
    knee.position.set(0, -upperH, isFront ? -0.03 : -0.08);
    legGroup.add(knee);

    // Parte inferior
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(midR * 0.92, lowerR, lowerH, 10), lowerMat);
    lower.position.set(0, -upperH - lowerH * 0.5, isFront ? -0.01 : -0.05);
    lower.rotation.x = isFront ? -0.05 : -0.10;
    legGroup.add(lower);

    // Pezuña o zarpa
    if (isHoof) {
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(lowerR * 0.95, lowerR * 1.18, 0.06, 10), pawMat);
      hoof.position.set(0, -height + 0.03, isFront ? 0.01 : -0.03);
      legGroup.add(hoof);
    } else {
      const paw = new THREE.Mesh(new THREE.SphereGeometry(lowerR * 1.35, 10, 8), pawMat);
      paw.scale.set(1.05, 0.55, 1.45);
      paw.position.set(0, -height + 0.035, isFront ? 0.03 : -0.01);
      legGroup.add(paw);
    }

    group.add(legGroup);
  });
}

function addExpressiveEyes(head, xOffset, yOffset, zOffset, irisHex = '#b45309', radius = 0.022) {
  const irisMat = new THREE.MeshStandardMaterial({ color: irisHex, roughness: 0.18 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0b0f19' });
  const catchMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 10), irisMat);
    eye.position.set(s * xOffset, yOffset, zOffset);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.58, 8, 8), pupilMat);
    pupil.position.set(s * (xOffset + radius * 0.2), yOffset, zOffset + radius * 0.62);
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.25, 6, 6), catchMat);
    catchlight.position.set(s * (xOffset + radius * 0.25), yOffset + radius * 0.35, zOffset + radius * 0.82);
    head.add(eye, pupil, catchlight);
  });
}

/** León esculpido con melena de mechones en capas, torso felino muscular y cola curva */
export function makeLion() {
  const g = new THREE.Group();
  const furTex = makeFurTexture('#d6a456', '#b88337', 'mottled');
  const fur = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: furTex,
    roughness: 0.78,
    sheen: 0.3,
    sheenColor: new THREE.Color('#fde68a')
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#ead2a0', roughness: 0.84 });
  const maneDark = new THREE.MeshStandardMaterial({ color: '#5c3114', roughness: 0.92 });
  const maneGold = new THREE.MeshStandardMaterial({ color: '#8a4f22', roughness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1f1a17', roughness: 0.35 });

  const bodyPts = [
    new THREE.Vector2(0.01, -0.56),
    new THREE.Vector2(0.21, -0.46),
    new THREE.Vector2(0.24, -0.22),
    new THREE.Vector2(0.21, 0.05),
    new THREE.Vector2(0.28, 0.34),
    new THREE.Vector2(0.24, 0.52),
    new THREE.Vector2(0.01, 0.58)
  ];
  const body = makeOrganicTorso(bodyPts, fur, 0.88, 0.96);
  body.position.set(0, 0.66, 0);
  g.add(body);

  // Pecho claro
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bellyMat);
  chest.scale.set(0.85, 0.95, 1.0);
  chest.position.set(0, 0.62, 0.36);
  g.add(chest);

  // Melena frondosa esculpida en capas radiales (no una sola esfera)
  const maneGroup = new THREE.Group();
  maneGroup.position.set(0, 0.84, 0.44);
  const maneCore = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 14), maneDark);
  maneCore.scale.set(0.95, 1.05, 0.88);
  maneGroup.add(maneCore);

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const tuft = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.26, 7),
      i % 2 === 0 ? maneDark : maneGold
    );
    tuft.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.23, -0.02 + (i % 3) * 0.03);
    tuft.rotation.z = a - Math.PI / 2;
    tuft.rotation.x = -0.38;
    maneGroup.add(tuft);
  }
  const chestMane = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 9), maneDark);
  chestMane.rotation.x = Math.PI - 0.2;
  chestMane.position.set(0, -0.24, 0.06);
  maneGroup.add(chestMane);
  g.add(maneGroup);

  // Cabeza felina noble
  const head = new THREE.Group();
  head.position.set(0, 0.88, 0.65);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 14), fur);
  skull.scale.set(0.95, 0.92, 1.08);
  const brow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), fur);
  brow.scale.set(1.2, 0.55, 0.85);
  brow.position.set(0, 0.06, 0.09);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), bellyMat);
  muzzle.scale.set(1.05, 0.78, 1.15);
  muzzle.position.set(0, -0.045, 0.165);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), bellyMat);
  chin.position.set(0, -0.105, 0.155);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), dark);
  nose.scale.set(1.2, 0.85, 0.75);
  nose.position.set(0, -0.012, 0.255);

  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), fur);
    ear.scale.set(0.9, 1.0, 0.45);
    ear.position.set(s * 0.135, 0.145, -0.01);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), maneDark);
    earIn.position.set(s * 0.135, 0.145, 0.012);
    head.add(ear, earIn);
  });
  addExpressiveEyes(head, 0.082, 0.038, 0.138, '#d97706', 0.022);
  head.add(skull, brow, muzzle, chin, nose);
  g.add(head);

  // Cola felina curva con borla oscura
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.72, -0.52),
    new THREE.Vector3(0, 0.58, -0.78),
    new THREE.Vector3(0.06, 0.44, -0.96),
    new THREE.Vector3(0.10, 0.50, -1.06)
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.022, 8, false), fur);
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 8), maneDark);
  tuft.position.set(0.11, 0.53, -1.10);
  tuft.rotation.x = -1.2;
  g.add(tail, tuft);

  addArticulatedLegs(
    g,
    [[-0.14, 0.34, true], [0.14, 0.34, true], [-0.14, -0.34, false], [0.14, -0.34, false]],
    fur,
    fur,
    bellyMat,
    { upperR: 0.082, midR: 0.056, lowerR: 0.044, height: 0.62, isHoof: false }
  );

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

/** Tigre esculpido con rayas orgánicas, mejillas blancas, cuerpo felino y cola curva */
export function makeTiger() {
  const g = new THREE.Group();
  const tigerTex = makeFurTexture('#e57c23', '#181412', 'stripes-tiger', 15);
  const orange = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: tigerTex,
    roughness: 0.74,
    sheen: 0.28,
    sheenColor: new THREE.Color('#fdba74')
  });
  const solidOrange = new THREE.MeshStandardMaterial({ color: '#e57c23', roughness: 0.76 });
  const white = new THREE.MeshStandardMaterial({ color: '#f8f5ef', roughness: 0.85 });
  const pinkNose = new THREE.MeshStandardMaterial({ color: '#b45a5a', roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.5 });

  const bodyPts = [
    new THREE.Vector2(0.01, -0.58),
    new THREE.Vector2(0.22, -0.46),
    new THREE.Vector2(0.25, -0.18),
    new THREE.Vector2(0.22, 0.08),
    new THREE.Vector2(0.27, 0.36),
    new THREE.Vector2(0.22, 0.54),
    new THREE.Vector2(0.01, 0.60)
  ];
  const body = makeOrganicTorso(bodyPts, orange, 0.86, 0.92);
  body.position.set(0, 0.62, 0);
  g.add(body);

  // Pecho y vientre blanco característico
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), white);
  belly.scale.set(0.75, 0.62, 1.85);
  belly.position.set(0, 0.50, 0.06);
  g.add(belly);

  // Cabeza felina con patillas/mejillas blancas
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.62);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), orange);
  skull.scale.set(1.02, 0.90, 1.04);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), white);
  muzzle.scale.set(1.08, 0.78, 1.05);
  muzzle.position.set(0, -0.042, 0.145);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), pinkNose);
  nose.scale.set(1.2, 0.8, 0.7);
  nose.position.set(0, -0.01, 0.225);

  [-1, 1].forEach((s) => {
    const cheekRuff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), white);
    cheekRuff.scale.set(1.15, 0.75, 0.65);
    cheekRuff.position.set(s * 0.125, -0.035, 0.04);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), solidOrange);
    ear.scale.set(0.9, 1.0, 0.45);
    ear.position.set(s * 0.128, 0.135, -0.01);
    const earSpot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), dark);
    earSpot.position.set(s * 0.128, 0.135, 0.01);
    head.add(cheekRuff, ear, earSpot);
  });
  addExpressiveEyes(head, 0.078, 0.036, 0.132, '#f59e0b', 0.021);
  head.add(skull, muzzle, nose);
  g.add(head);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.66, -0.54),
    new THREE.Vector3(-0.04, 0.52, -0.82),
    new THREE.Vector3(-0.08, 0.46, -1.04)
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.024, 8, false), orange);
  g.add(tail);

  addArticulatedLegs(
    g,
    [[-0.15, 0.36, true], [0.15, 0.36, true], [-0.15, -0.36, false], [0.15, -0.36, false]],
    orange,
    orange,
    white,
    { upperR: 0.078, midR: 0.052, lowerR: 0.042, height: 0.56, isHoof: false }
  );

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

/** Cebra esculpida con cuello equino arqueado, crin en cresta, hocico estilizado y patas con pezuñas */
export function makeZebra() {
  const g = new THREE.Group();
  const zebraTex = makeFurTexture('#f8fafc', '#18181b', 'stripes-zebra', 18);
  const striped = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: zebraTex,
    roughness: 0.7,
    sheen: 0.25,
    sheenColor: new THREE.Color('#ffffff')
  });
  const white = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const black = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.65 });

  const bodyPts = [
    new THREE.Vector2(0.01, -0.54),
    new THREE.Vector2(0.24, -0.44),
    new THREE.Vector2(0.28, -0.14),
    new THREE.Vector2(0.26, 0.16),
    new THREE.Vector2(0.25, 0.42),
    new THREE.Vector2(0.01, 0.52)
  ];
  const body = makeOrganicTorso(bodyPts, striped, 0.84, 0.94);
  body.position.set(0, 0.84, 0);
  g.add(body);

  // Cuello equino arqueado (TubeGeometry)
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.90, 0.34),
    new THREE.Vector3(0, 1.12, 0.45),
    new THREE.Vector3(0, 1.32, 0.54)
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.12, 12, false), striped);
  neck.scale.set(0.78, 1.0, 1.05);
  g.add(neck);

  // Crin erguida en mechones escalonados (en lugar de caja)
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const p = neckCurve.getPoint(t);
    const tuft = new THREE.Mesh(
      new THREE.ConeGeometry(0.032, 0.11, 6),
      i % 2 === 0 ? black : white
    );
    tuft.position.set(0, p.y + 0.04, p.z - 0.10);
    tuft.rotation.x = -0.85;
    g.add(tuft);
  }

  // Cabeza equina alargada
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.56);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), striped);
  skull.scale.set(0.82, 0.95, 1.15);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.088, 0.24, 12), striped);
  snout.rotation.x = Math.PI / 2.25;
  snout.position.set(0, -0.045, 0.165);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.060, 10, 8), black);
  muzzle.scale.set(0.95, 0.85, 1.0);
  muzzle.position.set(0, -0.072, 0.275);

  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.15, 8), white);
    ear.position.set(s * 0.075, 0.13, -0.02);
    ear.rotation.z = s * -0.18;
    const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), black);
    earTip.position.set(s * 0.088, 0.195, -0.02);
    earTip.rotation.z = s * -0.18;
    head.add(ear, earTip);
  });
  addExpressiveEyes(head, 0.082, 0.025, 0.072, '#3b2414', 0.020);
  head.add(skull, snout, muzzle);
  g.add(head);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.88, -0.50),
    new THREE.Vector3(0, 0.68, -0.62),
    new THREE.Vector3(0, 0.46, -0.64)
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 10, 0.018, 6, false), white);
  const tailBrush = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 8), black);
  tailBrush.rotation.x = Math.PI;
  tailBrush.position.set(0, 0.40, -0.64);
  g.add(tail, tailBrush);

  addArticulatedLegs(
    g,
    [[-0.14, 0.34, true], [0.14, 0.34, true], [-0.14, -0.34, false], [0.14, -0.34, false]],
    striped,
    striped,
    black,
    { upperR: 0.068, midR: 0.042, lowerR: 0.032, height: 0.72, isHoof: true }
  );

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

/** Ciervo esculpido con pelaje moteado, cuello elegante y astas ramificadas curvas */
export function makeDeer() {
  const g = new THREE.Group();
  const furTex = makeFurTexture('#a86f42', '#f4e3c9', 'dappled');
  const fur = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: furTex,
    roughness: 0.76,
    sheen: 0.32,
    sheenColor: new THREE.Color('#fde68a')
  });
  const belly = new THREE.MeshStandardMaterial({ color: '#f3e5d0', roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: '#241c18', roughness: 0.38 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: '#d8c3ab', roughness: 0.65 });

  const bodyPts = [
    new THREE.Vector2(0.01, -0.48),
    new THREE.Vector2(0.20, -0.38),
    new THREE.Vector2(0.24, -0.12),
    new THREE.Vector2(0.22, 0.14),
    new THREE.Vector2(0.23, 0.38),
    new THREE.Vector2(0.01, 0.46)
  ];
  const body = makeOrganicTorso(bodyPts, fur, 0.82, 0.92);
  body.position.set(0, 0.76, 0);
  g.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), belly);
  chest.scale.set(0.82, 0.95, 1.0);
  chest.position.set(0, 0.74, 0.32);
  g.add(chest);

  // Cuello esbelto y curvo
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.82, 0.32),
    new THREE.Vector3(0, 1.06, 0.44),
    new THREE.Vector3(0, 1.26, 0.54)
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 14, 0.088, 12, false), fur);
  g.add(neck);

  // Cabeza fina y astas ramificadas curvas
  const head = new THREE.Group();
  head.position.set(0, 1.30, 0.56);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), fur);
  skull.scale.set(0.84, 0.88, 1.18);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.078, 0.20, 12), fur);
  snout.rotation.x = Math.PI / 2.1;
  snout.position.set(0, -0.025, 0.16);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), dark);
  nose.position.set(0, -0.015, 0.26);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.18, 8), fur);
    ear.scale.set(1.0, 1.0, 0.45);
    ear.position.set(side * 0.11, 0.11, -0.03);
    ear.rotation.z = side * -0.55;
    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.13, 6), belly);
    earInner.scale.set(1.0, 1.0, 0.3);
    earInner.position.set(side * 0.11, 0.105, -0.015);
    earInner.rotation.z = side * -0.55;

    // Asta principal curva + 2 puntas
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.05, 0.09, -0.01),
      new THREE.Vector3(side * 0.14, 0.24, -0.04),
      new THREE.Vector3(side * 0.22, 0.39, 0.03),
      new THREE.Vector3(side * 0.19, 0.50, 0.11)
    ]);
    const mainAntler = new THREE.Mesh(new THREE.TubeGeometry(mainCurve, 12, 0.014, 6, false), antlerMat);

    const tine1Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.13, 0.22, -0.03),
      new THREE.Vector3(side * 0.17, 0.29, 0.09)
    ]);
    const tine1 = new THREE.Mesh(new THREE.TubeGeometry(tine1Curve, 6, 0.009, 5, false), antlerMat);

    const tine2Curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.21, 0.37, 0.02),
      new THREE.Vector3(side * 0.28, 0.46, -0.02)
    ]);
    const tine2 = new THREE.Mesh(new THREE.TubeGeometry(tine2Curve, 6, 0.008, 5, false), antlerMat);

    head.add(ear, earInner, mainAntler, tine1, tine2);
  });
  addExpressiveEyes(head, 0.082, 0.028, 0.075, '#3b2414', 0.021);
  head.add(skull, snout, nose);
  g.add(head);

  // Cola blanca corta
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.17, 8), belly);
  tail.position.set(0, 0.80, -0.48);
  tail.rotation.x = -0.85;
  g.add(tail);

  addArticulatedLegs(
    g,
    [[-0.13, 0.30, true], [0.13, 0.30, true], [-0.13, -0.30, false], [0.13, -0.30, false]],
    fur,
    fur,
    dark,
    { upperR: 0.056, midR: 0.034, lowerR: 0.026, height: 0.66, isHoof: true }
  );

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

/** Cordero esculpido con lana rizada procedural, rostro suave y orejas caídas */
export function makeLamb() {
  const g = new THREE.Group();
  const woolTex = makeFurTexture('#f8f6f0', '#d6cfc2', 'wool');
  const wool = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: woolTex,
    roughness: 0.94,
    sheen: 0.45,
    sheenColor: new THREE.Color('#ffffff')
  });
  const faceMat = new THREE.MeshStandardMaterial({ color: '#dbc4b0', roughness: 0.72 });
  const dark = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.4 });
  const pink = new THREE.MeshStandardMaterial({ color: '#d49a9a', roughness: 0.55 });

  // Cuerpo de lana esponjoso en racimo orgánico
  [
    [0, 0.42, 0.0, 0.23],
    [0.09, 0.45, 0.11, 0.17],
    [-0.09, 0.45, 0.11, 0.17],
    [0.08, 0.45, -0.11, 0.18],
    [-0.08, 0.45, -0.11, 0.18],
    [0, 0.50, 0.02, 0.18],
    [0, 0.47, -0.18, 0.14]
  ].forEach(([wx, wy, wz, wr]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(wr, 14, 12), wool);
    puff.position.set(wx, wy, wz);
    g.add(puff);
  });

  // Cola lanosa
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), wool);
  tail.position.set(0, 0.40, -0.31);
  g.add(tail);

  // Cabeza tierna con copete de lana y orejas caídas
  const head = new THREE.Group();
  head.position.set(0, 0.58, 0.28);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), faceMat);
  skull.scale.set(0.85, 0.92, 1.24);
  const woolCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), wool);
  woolCap.position.set(0, 0.075, -0.02);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pink);
  nose.scale.set(1.2, 0.8, 0.7);
  nose.position.set(0, -0.025, 0.135);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), faceMat);
    ear.scale.set(1.45, 0.48, 0.58);
    ear.position.set(side * 0.115, 0.015, -0.02);
    ear.rotation.z = side * 0.42;
    head.add(ear);
  });
  addExpressiveEyes(head, 0.062, 0.022, 0.088, '#3b2414', 0.017);
  head.add(skull, woolCap, nose);
  g.add(head);

  addArticulatedLegs(
    g,
    [[-0.09, 0.13, true], [0.09, 0.13, true], [-0.09, -0.13, false], [0.09, -0.13, false]],
    faceMat,
    faceMat,
    dark,
    { upperR: 0.032, midR: 0.024, lowerR: 0.020, height: 0.30, isHoof: true }
  );

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}

/** Conejo esculpido con orejas largas curvas con interior rosado, ancas musculosas y cola algodonosa */
export function makeRabbit(furHex = '#e7dfd5') {
  const g = new THREE.Group();
  const furTex = makeFurTexture(furHex, '#ffffff', 'mottled');
  const fur = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: furTex,
    roughness: 0.84,
    sheen: 0.4,
    sheenColor: new THREE.Color('#ffffff')
  });
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 });
  const pink = new THREE.MeshStandardMaterial({ color: '#f4acb7', roughness: 0.55 });

  // Cuerpo encorvado natural + ancas traseras
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.175, 16, 14), fur);
  body.scale.set(0.86, 0.82, 1.28);
  body.position.set(0, 0.16, 0);
  g.add(body);

  [-1, 1].forEach((s) => {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), fur);
    haunch.scale.set(0.75, 1.0, 1.15);
    haunch.position.set(s * 0.10, 0.11, -0.07);
    const hindFoot = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), fur);
    hindFoot.scale.set(0.72, 0.45, 1.75);
    hindFoot.position.set(s * 0.095, 0.025, 0.02);
    const frontPaw = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), fur);
    frontPaw.scale.set(0.8, 0.55, 1.2);
    frontPaw.position.set(s * 0.065, 0.028, 0.16);
    g.add(haunch, hindFoot, frontPaw);
  });

  // Cola blanca de algodón
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), white);
  tail.position.set(0, 0.14, -0.22);
  g.add(tail);

  // Cabeza con mejillas suaves y orejas largas curvas
  const head = new THREE.Group();
  head.position.set(0, 0.285, 0.175);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), fur);
  skull.scale.set(0.92, 0.88, 1.12);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 8), pink);
  nose.scale.set(1.15, 0.8, 0.8);
  nose.position.set(0, -0.01, 0.118);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.16, 6, 10), fur);
    ear.scale.set(1.0, 1.0, 0.52);
    ear.position.set(side * 0.048, 0.155, -0.02);
    ear.rotation.z = side * -0.18;
    ear.rotation.x = -0.15;
    const earIn = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.12, 5, 8), pink);
    earIn.scale.set(1.0, 1.0, 0.3);
    earIn.position.set(side * 0.048, 0.155, -0.008);
    earIn.rotation.z = side * -0.18;
    earIn.rotation.x = -0.15;
    head.add(ear, earIn);
  });
  addExpressiveEyes(head, 0.062, 0.022, 0.072, '#2d1c14', 0.016);
  head.add(skull, nose);
  g.add(head);

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData.head = head;
  return g;
}
