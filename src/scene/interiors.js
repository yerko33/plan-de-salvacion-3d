import * as THREE from 'three';

/**
 * Crea un personaje 3D articulado con túnica, torso, hombros, brazos pivotados y cabeza,
 * devolviendo referencias para animar gestos, caminata o alabanza.
 */
function createArticulatedFigure({
  robeColor = '#f1f5f9',
  skinColor = '#f3d5b5',
  sashColor = null,
  emissive = '#ffe8a3',
  emissiveIntensity = 0.25,
  scale = 1,
  opacity = 1,
  isSpirit = false
} = {}) {
  const group = new THREE.Group();
  const transparent = opacity < 1;

  const robeMat = new THREE.MeshStandardMaterial({
    color: robeColor,
    emissive,
    emissiveIntensity,
    roughness: 0.45,
    metalness: 0.08,
    transparent,
    opacity
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: isSpirit ? robeColor : skinColor,
    emissive: isSpirit ? emissive : '#000000',
    emissiveIntensity: isSpirit ? emissiveIntensity * 0.8 : 0,
    roughness: 0.55,
    transparent,
    opacity
  });

  // Faldón / túnica inferior
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.31, 0.78, 16), robeMat);
  skirt.position.y = 0.39;
  group.add(skirt);

  // Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.17, 0.5, 16), robeMat);
  torso.position.y = 0.98;
  group.add(torso);

  // Manto o banda opcional
  if (sashColor) {
    const sash = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.035, 8, 24),
      new THREE.MeshStandardMaterial({ color: sashColor, emissive: sashColor, emissiveIntensity: 0.35 })
    );
    sash.position.y = 1.04;
    sash.rotation.x = Math.PI / 2.6;
    group.add(sash);
  }

  // Brazos pivotados desde los hombros
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.25, 1.18, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.48, 10), robeMat);
    sleeve.position.y = -0.22;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), skinMat);
    hand.position.y = -0.47;
    pivot.add(hand);

    group.add(pivot);
    return pivot;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Cabeza
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 16), skinMat);
  headGroup.add(head);

  if (!isSpirit) {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: '#3d2b1f', roughness: 0.8 })
    );
    hair.rotation.x = -0.2;
    headGroup.add(hair);
  }
  group.add(headGroup);

  group.scale.setScalar(scale);
  return { group, leftArm, rightArm, head: headGroup, phase: Math.random() * Math.PI * 2 };
}

/**
 * Crea una columna arquitectónica clásica con basa, fuste y capitel
 */
function createPillar(height = 10, radius = 0.42, color = '#f8f9fa', emissive = '#ffe8a3') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.18,
    roughness: 0.25,
    metalness: 0.15
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd97d',
    emissive: '#ffb703',
    emissiveIntensity: 0.3,
    roughness: 0.2,
    metalness: 0.6
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 3, 0.5, radius * 3), mat);
  base.position.y = 0.25;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, height - 1, 20), mat);
  shaft.position.y = height / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.1, 0.55, radius * 3.1), goldMat);
  cap.position.y = height - 0.27;

  g.add(base, shaft, cap);
  return g;
}

/**
 * Crea un trono majestuoso con gradas de mármol, apoyabrazos dorados y halo
 */
function createThrone(glowColor = '#ffe066', scale = 1) {
  const g = new THREE.Group();
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#fffdf7',
    emissive: glowColor,
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.2
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd97d',
    emissive: '#ffb703',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.65
  });

  // Gradas
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(3.8 - i * 0.55, 4.0 - i * 0.55, 0.32, 32), marbleMat);
    step.position.y = i * 0.32;
    g.add(step);
  }

  // Asiento, respaldo y apoyabrazos
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.4), goldMat);
  seat.position.set(0, 1.4, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.28), marbleMat);
  back.position.set(0, 2.75, -0.58);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 1.25), goldMat);
  armL.position.set(-0.85, 1.85, 0);
  const armR = armL.clone();
  armR.position.x = 0.85;

  // Halo detrás del trono
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.08, 12, 64),
    new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.9 })
  );
  halo.position.set(0, 3.0, -0.75);

  g.add(seat, back, armL, armR, halo);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Crea un árbol detallado con tronco, ramas y follaje en racimos
 */
function createDetailedTree({ trunkColor = '#4a3525', foliageColor = '#2d6a4f', fruitColor = null, scale = 1 } = {}) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 2.4, 12), trunkMat);
  trunk.position.y = 1.2;
  g.add(trunk);

  const offsets = [
    [0, 3.0, 0, 1.25],
    [-0.75, 2.55, 0.4, 0.85],
    [0.75, 2.6, -0.35, 0.88],
    [0.2, 2.65, 0.7, 0.8],
    [-0.2, 2.7, -0.65, 0.82]
  ];
  offsets.forEach(([x, y, z, r]) => {
    const cluster = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), leafMat);
    cluster.position.set(x, y, z);
    g.add(cluster);
  });

  if (fruitColor) {
    const fMat = new THREE.MeshStandardMaterial({
      color: fruitColor,
      emissive: fruitColor,
      emissiveIntensity: 0.7
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), fMat);
      fruit.position.set(Math.cos(a) * 1.15, 2.55 + (i % 2) * 0.35, Math.sin(a) * 1.15);
      g.add(fruit);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Haz de luz volumétrico suave
 */
function createLightShaft(x, y, z, topR, botR, height, color = '#fff3b0', opacity = 0.11) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(topR, botR, height, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false
    })
  );
  mesh.position.set(x, y, z);
  return mesh;
}

/**
 * Construye el diorama 3D interior realista y animado para cada etapa.
 */
export function buildInteriorScene(stationId) {
  const root = new THREE.Group();
  const animatables = [];

  const hemi = new THREE.HemisphereLight('#ffffff', '#1b263b', 0.95);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff5d6', 1.45);
  keyLight.position.set(10, 18, 12);
  root.add(keyLight);

  switch (stationId) {
    case 'premortal': {
      // Concilio en los Cielos
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(19, 64),
        new THREE.MeshStandardMaterial({
          color: '#1b2a4a',
          emissive: '#ffd97d',
          emissiveIntensity: 0.14,
          roughness: 0.2,
          metalness: 0.35
        })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      for (let r = 5; r <= 15; r += 3.2) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.06, 10, 64),
          new THREE.MeshBasicMaterial({ color: '#ffe89c', transparent: true, opacity: 0.5 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.04;
        root.add(ring);
      }

      root.add(createLightShaft(0, 7, -4.5, 2.2, 5.5, 14, '#ffe89c', 0.14));

      const throne = createThrone('#ffe066', 1.15);
      throne.position.set(0, 0, -4.5);
      root.add(throne);

      const father = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.95,
        scale: 1.35,
        isSpirit: true
      });
      father.group.position.set(0, 1.35, -4.5);
      root.add(father.group);

      // Jesucristo (a la derecha, con gesto humilde y luminoso)
      const jesus = createArticulatedFigure({
        robeColor: '#fffdf5',
        sashColor: '#ffd97d',
        emissive: '#ffd97d',
        emissiveIntensity: 0.85,
        scale: 1.18,
        isSpirit: true
      });
      jesus.group.position.set(2.4, 0, 0.5);
      jesus.group.lookAt(0, 1.5, -4.5);
      root.add(jesus.group);

      // Lucifer (a la izquierda, tono carmesí oscuro, gesto desafiante)
      const lucifer = createArticulatedFigure({
        robeColor: '#9e2a2b',
        emissive: '#660708',
        emissiveIntensity: 0.45,
        scale: 1.15,
        isSpirit: true
      });
      lucifer.group.position.set(-2.6, 0, 0.8);
      lucifer.group.lookAt(0, 1.5, -4.5);
      root.add(lucifer.group);

      // Multitud de espíritus alrededor del concilio
      const spirits = [];
      for (let i = 0; i < 48; i++) {
        const ringR = 6.2 + (i % 3) * 3.1;
        const angle = (i / 48) * Math.PI * 2 + (i % 3) * 0.2;
        const fig = createArticulatedFigure({
          robeColor: '#e2ecff',
          emissive: '#ffd97d',
          emissiveIntensity: 0.45,
          scale: 0.78,
          opacity: 0.92,
          isSpirit: true
        });
        const baseY = 0.15 + (i % 3) * 0.35;
        fig.group.position.set(Math.cos(angle) * ringR, baseY, Math.sin(angle) * ringR);
        fig.group.lookAt(0, 1.5, -3);
        fig.baseY = baseY;
        root.add(fig.group);
        spirits.push(fig);
      }

      animatables.push((t) => {
        father.rightArm.rotation.x = -0.7 + Math.sin(t * 1.2) * 0.12;
        jesus.rightArm.rotation.x = -0.55 + Math.sin(t * 1.6) * 0.15;
        jesus.leftArm.rotation.x = -0.35 + Math.cos(t * 1.6) * 0.1;
        lucifer.leftArm.rotation.z = -0.45 - Math.sin(t * 2.2) * 0.25;
        lucifer.rightArm.rotation.x = -0.9 + Math.sin(t * 2.2) * 0.2;

        spirits.forEach((f, idx) => {
          f.group.position.y = f.baseY + Math.sin(t * 1.5 + f.phase) * 0.12;
          // Regocijo levantando los brazos suavemente
          const raise = -0.4 - Math.sin(t * 1.8 + idx * 0.3) * 0.45;
          f.leftArm.rotation.x = raise;
          f.rightArm.rotation.x = raise;
        });
      });
      break;
    }

    case 'rebellion': {
      const light = new THREE.PointLight('#d90429', 3.5, 35);
      light.position.set(0, 7, 0);
      root.add(light);

      const base = new THREE.Mesh(
        new THREE.CircleGeometry(15, 36),
        new THREE.MeshStandardMaterial({ color: '#140b0e', roughness: 0.9 })
      );
      base.rotation.x = -Math.PI / 2;
      root.add(base);

      const lucifer = createArticulatedFigure({
        robeColor: '#9e2a2b',
        emissive: '#660708',
        emissiveIntensity: 0.55,
        scale: 1.3,
        isSpirit: true
      });
      lucifer.group.position.set(0, 0.3, 0);
      root.add(lucifer.group);

      const fallen = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 3.5 + (i % 4) * 2.1;
        const fig = createArticulatedFigure({
          robeColor: '#6a1b1b',
          emissive: '#450a0a',
          emissiveIntensity: 0.3,
          scale: 0.8,
          isSpirit: true
        });
        fig.group.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
        fig.angle = a;
        fig.radius = r;
        root.add(fig.group);
        fallen.push(fig);
      }

      animatables.push((t) => {
        lucifer.leftArm.rotation.z = -0.6 + Math.sin(t * 2.5) * 0.25;
        lucifer.rightArm.rotation.z = 0.6 - Math.sin(t * 2.5) * 0.25;
        fallen.forEach((f, i) => {
          const curA = f.angle + t * 0.18;
          f.group.position.x = Math.cos(curA) * f.radius;
          f.group.position.z = Math.sin(curA) * f.radius;
          f.group.rotation.y = -curA;
          f.leftArm.rotation.x = Math.sin(t * 3 + i) * 0.4;
          f.rightArm.rotation.x = -Math.sin(t * 3 + i) * 0.4;
        });
      });
      break;
    }

    case 'creation': {
      // Tierra realista en capas (océanos, continentes, nubes y atmósfera)
      const earthGroup = new THREE.Group();
      earthGroup.position.set(0, 3.5, -1);

      const ocean = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 48, 48),
        new THREE.MeshStandardMaterial({ color: '#1b6ca8', roughness: 0.3, metalness: 0.2 })
      );
      const continents = new THREE.Mesh(
        new THREE.IcosahedronGeometry(3.23, 2),
        new THREE.MeshStandardMaterial({ color: '#40916c', wireframe: true, transparent: true, opacity: 0.55 })
      );
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(3.32, 32, 32),
        new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, roughness: 0.9 })
      );
      earthGroup.add(ocean, continents, clouds);
      root.add(earthGroup);

      const sun = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 24), new THREE.MeshBasicMaterial({ color: '#ffd97d' }));
      sun.position.set(9, 7, -6);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 16, 16),
        new THREE.MeshStandardMaterial({ color: '#dee2e6', roughness: 0.8 })
      );
      moon.position.set(-7, 5, -3);
      root.add(sun, moon);

      const creator = createArticulatedFigure({
        robeColor: '#fffdf5',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 0.9,
        scale: 1.35,
        isSpirit: true
      });
      creator.group.position.set(-6.2, 0.2, 4.2);
      creator.group.lookAt(0, 3.5, -1);
      root.add(creator.group);

      animatables.push((t) => {
        earthGroup.rotation.y = t * 0.22;
        clouds.rotation.y = t * 0.32;
        creator.rightArm.rotation.x = -1.1 + Math.sin(t * 1.4) * 0.12;
        creator.leftArm.rotation.x = -0.6 + Math.cos(t * 1.4) * 0.1;
      });
      break;
    }

    case 'fall': {
      // Jardín de Edén realista con río, árboles detallados, Adán y Eva caminando juntos
      const garden = new THREE.Mesh(
        new THREE.CircleGeometry(16, 48),
        new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.88 })
      );
      garden.rotation.x = -Math.PI / 2;
      root.add(garden);

      // Río del Edén
      const river = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 28),
        new THREE.MeshStandardMaterial({ color: '#48cae4', emissive: '#0077b6', emissiveIntensity: 0.25, roughness: 0.1 })
      );
      river.rotation.x = -Math.PI / 2;
      river.position.set(-5, 0.02, 0);
      root.add(river);

      // Sendero hacia la mortalidad
      const path = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 15),
        new THREE.MeshStandardMaterial({ color: '#b08968', roughness: 0.95 })
      );
      path.rotation.x = -Math.PI / 2;
      path.position.set(0, 0.02, 4);
      root.add(path);

      const knowledgeTree = createDetailedTree({ foliageColor: '#40916c', fruitColor: '#f4a261', scale: 1.45 });
      knowledgeTree.position.set(-2.6, 0, -2.5);
      const lifeTree = createDetailedTree({ foliageColor: '#74c69d', fruitColor: '#fff3b0', scale: 1.55 });
      lifeTree.position.set(3.4, 0, -3.5);
      const bgTree = createDetailedTree({ foliageColor: '#2d6a4f', scale: 1.2 });
      bgTree.position.set(7, 0, 2);
      root.add(knowledgeTree, lifeTree, bgTree);

      const adam = createArticulatedFigure({ robeColor: '#e9edc9', scale: 1.05 });
      const eve = createArticulatedFigure({ robeColor: '#faedcd', scale: 1.0 });
      root.add(adam.group, eve.group);

      animatables.push((t) => {
        // Adán y Eva caminando suavemente por el sendero del Edén
        const walkZ = 1.5 + Math.sin(t * 0.45) * 3.5;
        const dir = Math.cos(t * 0.45) >= 0 ? 0 : Math.PI;
        adam.group.position.set(-0.65, Math.abs(Math.sin(t * 3.5)) * 0.04, walkZ);
        eve.group.position.set(0.65, Math.abs(Math.sin(t * 3.5 + 0.5)) * 0.04, walkZ);
        adam.group.rotation.y = dir;
        eve.group.rotation.y = dir;
        adam.leftArm.rotation.x = Math.sin(t * 3.5) * 0.35;
        adam.rightArm.rotation.x = -Math.sin(t * 3.5) * 0.35;
        eve.leftArm.rotation.x = -Math.sin(t * 3.5) * 0.35;
        eve.rightArm.rotation.x = Math.sin(t * 3.5) * 0.35;
      });
      break;
    }

    case 'veil': {
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(26, 18),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.2 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 9, 24, 24),
        new THREE.MeshBasicMaterial({ color: '#a8dadc', transparent: true, opacity: 0.32, side: THREE.DoubleSide })
      );
      curtain.position.set(0, 4.5, 0);
      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.14, 16, 64),
        new THREE.MeshBasicMaterial({ color: '#ffd97d', transparent: true, opacity: 0.85 })
      );
      frame.position.set(0, 4.5, 0);
      root.add(curtain, frame);

      const soulWalking = createArticulatedFigure({
        robeColor: '#fff8dc',
        emissive: '#ffd97d',
        emissiveIntensity: 0.85,
        scale: 1.05,
        isSpirit: true
      });
      root.add(soulWalking.group);

      animatables.push((t) => {
        curtain.material.opacity = 0.25 + Math.sin(t * 2) * 0.08;
        // El alma camina cruzando el velo del olvido repetidamente
        const z = 5 - ((t * 1.4) % 10);
        soulWalking.group.position.set(0, Math.abs(Math.sin(t * 4)) * 0.05, z);
        soulWalking.group.rotation.y = Math.PI;
        soulWalking.leftArm.rotation.x = Math.sin(t * 4) * 0.35;
        soulWalking.rightArm.rotation.x = -Math.sin(t * 4) * 0.35;
      });
      break;
    }

    case 'mortal': {
      // Paisaje terrenal con colinas, sendero, Templo detallado, pila bautismal y familias caminando
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(18, 48),
        new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.82 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      const path = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 22),
        new THREE.MeshStandardMaterial({ color: '#6c757d', roughness: 0.9 })
      );
      path.rotation.x = -Math.PI / 2;
      path.position.set(0, 0.02, 2);
      root.add(path);

      // Templo detallado
      const temple = new THREE.Group();
      const tMat = new THREE.MeshStandardMaterial({
        color: '#f8f9fa',
        emissive: '#ffe8a3',
        emissiveIntensity: 0.22,
        roughness: 0.22
      });
      const goldMat = new THREE.MeshStandardMaterial({ color: '#ffd97d', emissive: '#ffb703', emissiveIntensity: 0.5 });
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.8, 3.6), tMat);
      base.position.y = 1.4;
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 2.4), tMat);
      tier2.position.y = 3.5;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.3), tMat);
      tower.position.y = 5.4;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 4), tMat);
      spire.position.y = 8.1;
      spire.rotation.y = Math.PI / 4;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.7, 8), goldMat);
      finial.position.y = 9.5;
      temple.add(base, tier2, tower, spire, finial);
      temple.position.set(0, 0, -6.5);
      root.add(temple);

      // Pila bautismal
      const font = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.3, 0.75, 24),
        new THREE.MeshStandardMaterial({ color: '#e9ecef', roughness: 0.3 })
      );
      font.position.set(-5, 0.37, 0);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(1.35, 24),
        new THREE.MeshStandardMaterial({ color: '#48cae4', emissive: '#0077b6', emissiveIntensity: 0.35, roughness: 0.1 })
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(-5, 0.76, 0);
      root.add(font, water);

      // Árboles en los lados
      const t1 = createDetailedTree({ foliageColor: '#2d6a4f', scale: 1.0 });
      t1.position.set(6, 0, -2);
      const t2 = createDetailedTree({ foliageColor: '#40916c', scale: 0.9 });
      t2.position.set(-7, 0, -4);
      root.add(t1, t2);

      // Personas y familias caminando por el sendero hacia el templo
      const walkers = [];
      for (let i = 0; i < 10; i++) {
        const fig = createArticulatedFigure({
          robeColor: i % 2 === 0 ? '#e0fbfc' : '#bde0fe',
          scale: i % 3 === 2 ? 0.68 : 0.95
        });
        fig.laneX = (i % 3 - 1) * 1.1;
        fig.offsetZ = (i * 2.1) % 12;
        root.add(fig.group);
        walkers.push(fig);
      }

      animatables.push((t) => {
        walkers.forEach((f, idx) => {
          const z = 8 - ((t * 1.1 + f.offsetZ) % 12);
          f.group.position.set(f.laneX, Math.abs(Math.sin(t * 4 + idx)) * 0.04, z);
          f.group.rotation.y = Math.PI;
          f.leftArm.rotation.x = Math.sin(t * 4 + idx) * 0.32;
          f.rightArm.rotation.x = -Math.sin(t * 4 + idx) * 0.32;
        });
      });
      break;
    }

    case 'atonement': {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(17, 48),
        new THREE.MeshStandardMaterial({ color: '#181c30', roughness: 0.75 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const glow = new THREE.PointLight('#ffe89c', 4.5, 38);
      glow.position.set(0, 6, 0);
      root.add(glow);
      root.add(createLightShaft(0, 7, 1.5, 1.8, 4.5, 14, '#fff3b0', 0.14));

      // Olivos de Getsemaní a la izquierda
      const o1 = createDetailedTree({ foliageColor: '#3a5a40', scale: 1.15 });
      o1.position.set(-6.5, 0, -2);
      const o2 = createDetailedTree({ foliageColor: '#3a5a40', scale: 0.95 });
      o2.position.set(-8.5, 0, 2.2);
      root.add(o1, o2);

      // Cruz luminosa central
      const crossMat = new THREE.MeshBasicMaterial({ color: '#fff8d6' });
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.2, 0.45), crossMat);
      vBar.position.set(0, 3.6, -2.5);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 0.45), crossMat);
      hBar.position.set(0, 5.4, -2.5);
      root.add(vBar, hBar);

      // Sepulcro vacío con piedra removida
      const tomb = new THREE.Mesh(
        new THREE.SphereGeometry(2.3, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#adb5bd', roughness: 0.9 })
      );
      tomb.position.set(6.5, 0, -1.5);
      const tombLight = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
      tombLight.position.set(6.5, 0.95, 0.7);
      const stone = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 0.35, 18),
        new THREE.MeshStandardMaterial({ color: '#8d99ae', roughness: 0.9 })
      );
      stone.rotation.x = Math.PI / 2;
      stone.position.set(8.2, 0.95, 0.9);
      root.add(tomb, tombLight, stone);

      // Salvador resucitado con brazos abiertos en invitación
      const savior = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 1.0,
        scale: 1.32,
        isSpirit: true
      });
      savior.group.position.set(0, 0, 2.2);
      root.add(savior.group);

      animatables.push((t) => {
        savior.leftArm.rotation.z = -0.75 + Math.sin(t * 1.4) * 0.08;
        savior.rightArm.rotation.z = 0.75 - Math.sin(t * 1.4) * 0.08;
        savior.leftArm.rotation.x = -0.45;
        savior.rightArm.rotation.x = -0.45;
      });
      break;
    }

    case 'spirit-paradise': {
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(17, 48),
        new THREE.MeshStandardMaterial({ color: '#2b5848', emissive: '#52b788', emissiveIntensity: 0.14 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        const tree = createDetailedTree({ foliageColor: '#74c69d', scale: 1.15 });
        tree.position.set(Math.cos(a) * 9, 0, Math.sin(a) * 9);
        root.add(tree);
      }

      const spirits = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 2.8 + (i % 3) * 2.6;
        const fig = createArticulatedFigure({
          robeColor: '#ffffff',
          emissive: '#95d5b2',
          emissiveIntensity: 0.45,
          scale: 0.92,
          isSpirit: true
        });
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.group.lookAt(0, 1, 0);
        fig.angle = a;
        fig.radius = r;
        root.add(fig.group);
        spirits.push(fig);
      }

      animatables.push((t) => {
        spirits.forEach((f, idx) => {
          if (idx % 3 === 0) {
            // Mensajeros caminando suavemente en paz
            const a = f.angle + t * 0.12;
            f.group.position.x = Math.cos(a) * f.radius;
            f.group.position.z = Math.sin(a) * f.radius;
            f.group.rotation.y = -a;
            f.leftArm.rotation.x = Math.sin(t * 2.5 + idx) * 0.25;
            f.rightArm.rotation.x = -Math.sin(t * 2.5 + idx) * 0.25;
          } else {
            // Conversando en paz
            f.head.rotation.y = Math.sin(t * 1.5 + f.phase) * 0.2;
            f.rightArm.rotation.x = -0.3 + Math.sin(t * 1.8 + f.phase) * 0.18;
          }
        });
      });
      break;
    }

    case 'spirit-prison': {
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 40),
        new THREE.MeshStandardMaterial({ color: '#212529', roughness: 0.95 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      root.add(createLightShaft(0, 7.5, -1, 1.5, 5.2, 15, '#ffe89c', 0.16));

      const messenger = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 0.95,
        scale: 1.15,
        isSpirit: true
      });
      messenger.group.position.set(0, 0, -1.5);
      root.add(messenger.group);

      const listeners = [];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const r = 3.5 + (i % 3) * 2.2;
        const fig = createArticulatedFigure({
          robeColor: '#adb5bd',
          emissive: '#495057',
          emissiveIntensity: 0.22,
          scale: 0.88,
          isSpirit: true
        });
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.group.lookAt(0, 1.2, -1.5);
        root.add(fig.group);
        listeners.push(fig);
      }

      animatables.push((t) => {
        messenger.rightArm.rotation.x = -0.75 + Math.sin(t * 2) * 0.18;
        messenger.leftArm.rotation.x = -0.45 + Math.cos(t * 2) * 0.12;
        listeners.forEach((f, idx) => {
          f.head.rotation.x = -0.15 + Math.sin(t * 1.4 + idx) * 0.08;
          if (idx % 2 === 0) {
            f.rightArm.rotation.x = -0.45 + Math.sin(t * 1.6 + idx) * 0.15;
          }
        });
      });
      break;
    }

    case 'resurrection': {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(18, 64),
        new THREE.MeshStandardMaterial({ color: '#e9ecef', emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.15, metalness: 0.25 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      root.add(createLightShaft(0, 8, -5.5, 2.5, 5.5, 16, '#ffffff', 0.15));

      const throne = createThrone('#ffffff', 1.05);
      throne.position.set(0, 0, -5.5);
      root.add(throne);

      const judge = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.95,
        scale: 1.32,
        isSpirit: true
      });
      judge.group.position.set(0, 1.3, -5.5);
      root.add(judge.group);

      const crowd = [];
      for (let i = 0; i < 28; i++) {
        const row = Math.floor(i / 7);
        const col = (i % 7) - 3;
        const fig = createArticulatedFigure({
          robeColor: '#ffffff',
          emissive: '#e9ecef',
          emissiveIntensity: 0.45,
          scale: 0.92
        });
        fig.group.position.set(col * 2.0, 0, 1.2 + row * 1.9);
        fig.group.lookAt(0, 1.5, -5.5);
        root.add(fig.group);
        crowd.push(fig);
      }

      animatables.push((t) => {
        judge.rightArm.rotation.x = -0.6 + Math.sin(t * 1.3) * 0.12;
        crowd.forEach((f, idx) => {
          f.leftArm.rotation.x = -0.25 - Math.sin(t * 1.8 + idx * 0.4) * 0.25;
          f.rightArm.rotation.x = -0.25 - Math.sin(t * 1.8 + idx * 0.4) * 0.25;
        });
      });
      break;
    }

    case 'celestial': {
      // Reino Celestial: Trono de Dios, mar de vidrio, columnas de mármol y oro, mucha luz y familias eternas
      const celestialGlow = new THREE.PointLight('#fff3b0', 5.5, 55);
      celestialGlow.position.set(0, 11, -5);
      root.add(celestialGlow);

      const seaOfGlass = new THREE.Mesh(
        new THREE.CircleGeometry(22, 64),
        new THREE.MeshStandardMaterial({
          color: '#fffaf0',
          emissive: '#ffd97d',
          emissiveIntensity: 0.35,
          roughness: 0.08,
          metalness: 0.45
        })
      );
      seaOfGlass.rotation.x = -Math.PI / 2;
      root.add(seaOfGlass);

      // Haces de luz celestial descendiendo
      root.add(createLightShaft(0, 9, -7.5, 3.2, 7.5, 18, '#fff3b0', 0.18));
      root.add(createLightShaft(-6, 8, -2, 1.4, 3.5, 16, '#ffe89c', 0.09));
      root.add(createLightShaft(6, 8, -2, 1.4, 3.5, 16, '#ffe89c', 0.09));

      const throne = createThrone('#ffe066', 1.35);
      throne.position.set(0, 0.2, -7.5);
      root.add(throne);

      const godFigure = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#fff3b0',
        emissiveIntensity: 1.2,
        scale: 1.5,
        isSpirit: true
      });
      godFigure.group.position.set(0, 1.9, -7.5);
      root.add(godFigure.group);

      const rainbow = new THREE.Mesh(
        new THREE.TorusGeometry(6.8, 0.14, 16, 64, Math.PI),
        new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.85 })
      );
      rainbow.position.set(0, 1.6, -7.5);
      root.add(rainbow);

      // Columnas corintias blancas y doradas
      [-9, -4.8, 4.8, 9].forEach((x) => {
        const pillar = createPillar(11.5, 0.45);
        pillar.position.set(x, 0, -6.5);
        root.add(pillar);
      });

      // Multitudes de personas y familias eternas caminando y regocijándose
      const crowd = [];
      for (let i = 0; i < 48; i++) {
        const ring = 4.5 + (i % 4) * 3.0;
        const angle = (i / 48) * Math.PI * 1.45 - Math.PI * 0.22;
        const isChild = i % 5 === 4;
        const fig = createArticulatedFigure({
          robeColor: '#ffffff',
          sashColor: i % 3 === 0 ? '#ffd97d' : null,
          emissive: '#ffe89c',
          emissiveIntensity: 0.65,
          scale: isChild ? 0.64 : 0.95
        });
        fig.group.position.set(Math.cos(angle) * ring, 0, Math.sin(angle) * ring + 2);
        fig.group.lookAt(0, 2.2, -7.5);
        fig.baseX = fig.group.position.x;
        fig.baseZ = fig.group.position.z;
        root.add(fig.group);
        crowd.push(fig);
      }

      // Partículas doradas flotando
      const pCount = 260;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 30;
        pPos[i * 3 + 1] = Math.random() * 13;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMesh = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: '#fff3b0', size: 0.24, transparent: true, opacity: 0.85 })
      );
      root.add(pMesh);

      animatables.push((t) => {
        pMesh.rotation.y = t * 0.04;
        godFigure.rightArm.rotation.x = -0.65 + Math.sin(t * 1.1) * 0.1;
        godFigure.leftArm.rotation.x = -0.5 + Math.cos(t * 1.1) * 0.08;

        crowd.forEach((f, idx) => {
          if (idx % 4 === 0) {
            // Familias caminando suavemente en gozo
            f.group.position.x = f.baseX + Math.sin(t * 0.6 + f.phase) * 0.8;
            f.leftArm.rotation.x = Math.sin(t * 2.5 + idx) * 0.25;
            f.rightArm.rotation.x = -Math.sin(t * 2.5 + idx) * 0.25;
          } else {
            // Alabanza y gozo
            const raise = -0.5 - Math.sin(t * 1.7 + f.phase) * 0.4;
            f.leftArm.rotation.x = raise;
            f.rightArm.rotation.x = raise;
            f.head.rotation.y = Math.sin(t * 1.2 + f.phase) * 0.15;
          }
        });
      });
      break;
    }

    case 'terrestrial': {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(17, 48),
        new THREE.MeshStandardMaterial({ color: '#2b3a67', emissive: '#a5b4fc', emissiveIntensity: 0.22, roughness: 0.2 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      [-6, 6].forEach((x) => {
        const col = createPillar(9, 0.35, '#e0e7ff', '#a5b4fc');
        col.position.set(x, 0, -5);
        root.add(col);
      });

      const christ = createArticulatedFigure({
        robeColor: '#ffffff',
        sashColor: '#a5b4fc',
        emissive: '#e0e7ff',
        emissiveIntensity: 1.0,
        scale: 1.3,
        isSpirit: true
      });
      christ.group.position.set(0, 1.5, -3);
      root.add(christ.group);

      const people = [];
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 4 + (i % 3) * 2.5;
        const fig = createArticulatedFigure({
          robeColor: '#e0e7ff',
          emissive: '#a5b4fc',
          emissiveIntensity: 0.4,
          scale: 0.92
        });
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.group.lookAt(0, 1.5, -3);
        root.add(fig.group);
        people.push(fig);
      }

      animatables.push((t) => {
        christ.group.position.y = 1.5 + Math.sin(t * 1.4) * 0.15;
        christ.rightArm.rotation.x = -0.6 + Math.sin(t * 1.4) * 0.1;
        people.forEach((f, idx) => {
          f.head.rotation.x = -0.1 + Math.sin(t * 1.2 + idx) * 0.06;
        });
      });
      break;
    }

    case 'telestial': {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(16, 40),
        new THREE.MeshStandardMaterial({ color: '#241b35', emissive: '#7b2cbf', emissiveIntensity: 0.15 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const people = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = 3.5 + (i % 3) * 2.8;
        const fig = createArticulatedFigure({
          robeColor: '#e0aaff',
          emissive: '#9d75cb',
          emissiveIntensity: 0.35,
          scale: 0.88
        });
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.angle = a;
        fig.radius = r;
        root.add(fig.group);
        people.push(fig);
      }

      animatables.push((t) => {
        people.forEach((f, idx) => {
          const a = f.angle + t * 0.08;
          f.group.position.x = Math.cos(a) * f.radius;
          f.group.position.z = Math.sin(a) * f.radius;
          f.group.rotation.y = -a;
          f.leftArm.rotation.x = Math.sin(t * 2 + idx) * 0.25;
          f.rightArm.rotation.x = -Math.sin(t * 2 + idx) * 0.25;
        });
      });
      break;
    }

    case 'outer-darkness': {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(12, 32),
        new THREE.MeshStandardMaterial({ color: '#090a0f', roughness: 1 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);
      break;
    }
  }

  return { root, animatables };
}
