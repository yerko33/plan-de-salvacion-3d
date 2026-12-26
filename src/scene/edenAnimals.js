import * as THREE from 'three';

function makeStripeTexture(baseColor, stripeColor, stripeCount = 12) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = stripeColor;
  for (let i = 0; i < stripeCount; i++) {
    const y = (i / stripeCount) * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) {
      const wave = Math.sin(x * 0.05 + i * 1.4) * 5;
      ctx.lineTo(x, y + 6 + wave);
    }
    for (let x = 256; x >= 0; x -= 16) {
      const wave = Math.sin(x * 0.05 + i * 1.4) * 5;
      ctx.lineTo(x, y - 3 + wave);
    }
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addQuadrupedLegs(group, legPositions, mat, hoofMat = null, radius = 0.06, height = 0.56) {
  legPositions.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.72, height, 10), mat);
    leg.position.set(lx, height / 2, lz);
    leg.castShadow = true;
    group.add(leg);
    if (hoofMat) {
      const paw = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.78, radius * 0.88, 0.06, 8), hoofMat);
      paw.position.set(lx, 0.03, lz);
      group.add(paw);
    }
  });
}

export function makeLion() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: '#d4a359', roughness: 0.78 });
  const maneMat = new THREE.MeshStandardMaterial({ color: '#6b3e1b', roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 14), fur);
  body.scale.set(0.76, 0.82, 1.75);
  body.position.y = 0.66;
  body.castShadow = true;

  // Melena frondosa alrededor del cuello/cabeza
  const mane = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), maneMat);
  mane.scale.set(1.02, 1.10, 0.92);
  mane.position.set(0, 0.84, 0.42);
  mane.castShadow = true;

  const head = new THREE.Group();
  head.position.set(0, 0.88, 0.64);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), fur);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.16), fur);
  muzzle.position.set(0, -0.04, 0.16);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), dark);
  nose.position.set(0, -0.01, 0.24);
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), fur);
    ear.position.set(s * 0.14, 0.14, -0.02);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), dark);
    eye.position.set(s * 0.08, 0.04, 0.14);
    head.add(ear, eye);
  });
  head.add(skull, muzzle, nose);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.62, 8), fur);
  tail.position.set(0, 0.68, -0.72);
  tail.rotation.x = -0.75;
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), maneMat);
  tuft.position.set(0, 0.48, -0.94);

  addQuadrupedLegs(
    g,
    [[-0.13, 0.31], [0.13, 0.31], [-0.13, -0.31], [0.13, -0.31]],
    fur,
    null,
    0.075,
    0.62
  );
  [[-0.13, 0.31], [0.13, 0.31], [-0.13, -0.31], [0.13, -0.31]].forEach(([lx, lz]) => {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), fur);
    joint.position.set(lx, 0.56, lz);
    joint.castShadow = true;
    g.add(joint);
  });

  g.add(body, mane, head, tail, tuft);
  g.userData.head = head;
  return g;
}

export function makeTiger() {
  const g = new THREE.Group();
  const tigerTex = makeStripeTexture('#e07a24', '#1f1b18', 14);
  const orange = new THREE.MeshStandardMaterial({ map: tigerTex, roughness: 0.74 });
  const solidOrange = new THREE.MeshStandardMaterial({ color: '#e07a24', roughness: 0.74 });
  const white = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: '#111827' });

  const bodyGeo = new THREE.SphereGeometry(0.34, 20, 18);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, orange);
  body.scale.set(0.84, 0.86, 1.72);
  body.position.y = 0.64;
  body.castShadow = true;

  const head = new THREE.Group();
  head.position.set(0, 0.80, 0.62);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), orange);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), white);
  muzzle.position.set(0, -0.04, 0.14);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), dark);
  nose.position.set(0, -0.01, 0.21);
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), solidOrange);
    ear.position.set(s * 0.13, 0.13, -0.02);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), dark);
    eye.position.set(s * 0.08, 0.04, 0.13);
    head.add(ear, eye);
  });
  head.add(skull, muzzle, nose);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.65, 8), orange);
  tail.position.set(0, 0.64, -0.72);
  tail.rotation.x = -0.85;

  addQuadrupedLegs(
    g,
    [[-0.16, 0.38], [0.16, 0.38], [-0.16, -0.38], [0.16, -0.38]],
    orange,
    null,
    0.072,
    0.48
  );

  g.add(body, head, tail);
  g.userData.head = head;
  return g;
}

export function makeZebra() {
  const g = new THREE.Group();
  const zebraTex = makeStripeTexture('#f8fafc', '#18181b', 16);
  const striped = new THREE.MeshStandardMaterial({ map: zebraTex, roughness: 0.72 });
  const white = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72 });
  const black = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.75 });

  const bodyGeo = new THREE.SphereGeometry(0.35, 20, 18);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, striped);
  body.scale.set(0.82, 0.88, 1.62);
  body.position.y = 0.82;
  body.castShadow = true;

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 0.56, 12), striped);
  neck.position.set(0, 1.12, 0.44);
  neck.rotation.x = 0.45;
  neck.castShadow = true;

  // Crin oscura erguida
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.09), black);
  mane.position.set(0, 1.16, 0.36);
  mane.rotation.x = 0.45;

  const head = new THREE.Group();
  head.position.set(0, 1.36, 0.58);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), striped);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 10), white);
  snout.rotation.x = Math.PI / 2.3;
  snout.position.set(0, -0.04, 0.16);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), black);
  muzzle.position.set(0, -0.06, 0.26);
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 8), white);
    ear.position.set(s * 0.09, 0.12, -0.03);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), black);
    eye.position.set(s * 0.09, 0.03, 0.06);
    head.add(ear, eye);
  });
  head.add(skull, snout, muzzle);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.52, 8), black);
  tail.position.set(0, 0.78, -0.62);
  tail.rotation.x = -0.6;

  addQuadrupedLegs(
    g,
    [[-0.15, 0.36], [0.15, 0.36], [-0.15, -0.36], [0.15, -0.36]],
    striped,
    black,
    0.055,
    0.66
  );

  g.add(body, neck, mane, head, tail);
  g.userData.head = head;
  return g;
}
