import * as THREE from 'three';

/**
 * Crea una figura humana estilizada (silueta con cabeza, torso y túnica/cuerpo)
 * para poblar las escenas interiores (concilio, familias, multitudes, etc.).
 */
function createFigure({
  color = '#ffffff',
  emissive = '#ffe8a3',
  emissiveIntensity = 0.5,
  scale = 1,
  opacity = 1
} = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness: 0.35,
    metalness: 0.1,
    transparent: opacity < 1,
    opacity
  });

  // Túnica / cuerpo
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.15, 12), mat);
  body.position.y = 0.58;
  g.add(body);

  // Cabeza
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 14), mat);
  head.position.y = 1.35;
  g.add(head);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Crea un trono luminoso con respaldo, asiento, gradas y halo
 */
function createThrone(color = '#ffe066', scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#fff8dc',
    emissive: color,
    emissiveIntensity: 0.7,
    roughness: 0.2,
    metalness: 0.3
  });

  // Gradas
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(3.2 - i * 0.6, 3.4 - i * 0.6, 0.35, 24), mat);
    step.position.y = i * 0.35;
    g.add(step);
  }

  // Asiento y respaldo
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.3), mat);
  seat.position.set(0, 1.25, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.5, 0.3), mat);
  back.position.set(0, 2.3, -0.5);
  g.add(seat, back);

  // Halo detrás del trono
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.3, 0.08, 12, 48),
    new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85 })
  );
  halo.position.set(0, 2.6, -0.65);
  g.add(halo);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Crea un árbol estilizado (para Edén o Getsemaní)
 */
function createTree({ trunkColor = '#5c4033', foliageColor = '#2d6a4f', fruitColor = null, scale = 1 } = {}) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 2.2, 10),
    new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.9 })
  );
  trunk.position.y = 1.1;
  g.add(trunk);

  const foliage = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 16, 14),
    new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.7 })
  );
  foliage.position.y = 2.8;
  g.add(foliage);

  if (fruitColor) {
    const fMat = new THREE.MeshStandardMaterial({
      color: fruitColor,
      emissive: fruitColor,
      emissiveIntensity: 0.6
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), fMat);
      fruit.position.set(Math.cos(a) * 1.0, 2.6 + (i % 2) * 0.4, Math.sin(a) * 1.0);
      g.add(fruit);
    }
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Construye el diorama 3D interior específico para cada etapa del Plan de Salvación.
 */
export function buildInteriorScene(stationId) {
  const root = new THREE.Group();
  const animatables = [];

  // Iluminación base del diorama
  const hemi = new THREE.HemisphereLight('#ffffff', '#1b263b', 0.9);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff5d6', 1.4);
  keyLight.position.set(8, 16, 10);
  root.add(keyLight);

  switch (stationId) {
    case 'premortal': {
      // Concilio en los Cielos
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(18, 48),
        new THREE.MeshStandardMaterial({
          color: '#1b2845',
          emissive: '#ffd97d',
          emissiveIntensity: 0.12,
          roughness: 0.3
        })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      // Anillos concéntricos del anfiteatro celestial
      for (let r = 5; r <= 14; r += 3) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.06, 10, 64),
          new THREE.MeshBasicMaterial({ color: '#ffe89c', transparent: true, opacity: 0.45 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.05;
        root.add(ring);
      }

      // Trono del Padre Celestial en el centro
      const throne = createThrone('#ffe066', 1.1);
      throne.position.set(0, 0, -4);
      root.add(throne);

      const fatherFig = createFigure({ color: '#ffffff', emissive: '#ffe89c', emissiveIntensity: 1.0, scale: 1.35 });
      fatherFig.position.set(0, 1.3, -4);
      root.add(fatherFig);

      // Jesucristo (a la derecha, luminoso) y Lucifer (a la izquierda, rojizo)
      const jesus = createFigure({ color: '#fff8dc', emissive: '#ffd97d', emissiveIntensity: 0.9, scale: 1.15 });
      jesus.position.set(2.2, 0, 0.5);
      root.add(jesus);

      const lucifer = createFigure({ color: '#c94c4c', emissive: '#7a1c1c', emissiveIntensity: 0.5, scale: 1.1 });
      lucifer.position.set(-2.5, 0, 0.8);
      root.add(lucifer);

      // Multitud de hijos espirituales alrededor del concilio
      const spirits = new THREE.Group();
      for (let i = 0; i < 48; i++) {
        const ringR = 6 + (i % 3) * 3.2;
        const angle = (i / 48) * Math.PI * 2 + (i % 3) * 0.2;
        const fig = createFigure({
          color: '#e0ecff',
          emissive: '#ffd97d',
          emissiveIntensity: 0.45,
          scale: 0.72,
          opacity: 0.9
        });
        fig.position.set(Math.cos(angle) * ringR, 0.2 + (i % 3) * 0.35, Math.sin(angle) * ringR);
        fig.lookAt(0, 1, -3);
        spirits.add(fig);
      }
      root.add(spirits);
      animatables.push((t) => {
        spirits.children.forEach((f, idx) => {
          f.position.y = 0.2 + (idx % 3) * 0.35 + Math.sin(t * 1.5 + idx) * 0.12;
        });
      });
      break;
    }

    case 'rebellion': {
      // Plataformas oscuras descendentes y huestes que caen
      const light = new THREE.PointLight('#d90429', 2.5, 30);
      light.position.set(0, 6, 0);
      root.add(light);

      const base = new THREE.Mesh(
        new THREE.CircleGeometry(14, 32),
        new THREE.MeshStandardMaterial({ color: '#140b0e', roughness: 0.9 })
      );
      base.rotation.x = -Math.PI / 2;
      root.add(base);

      const lucifer = createFigure({ color: '#9e2a2b', emissive: '#660708', emissiveIntensity: 0.6, scale: 1.3 });
      lucifer.position.set(0, 0.5, 0);
      root.add(lucifer);

      const fallenGroup = new THREE.Group();
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const r = 3.5 + (i % 4) * 2.1;
        const fig = createFigure({ color: '#6a1b1b', emissive: '#450a0a', emissiveIntensity: 0.35, scale: 0.75 });
        fig.position.set(Math.cos(a) * r, 0.3 + (i % 3) * 0.8, Math.sin(a) * r);
        fallenGroup.add(fig);
      }
      root.add(fallenGroup);
      animatables.push((t) => {
        fallenGroup.rotation.y = t * 0.15;
      });
      break;
    }

    case 'creation': {
      // Tierra en formación con anillos de creación y astros
      const earth = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 36, 36),
        new THREE.MeshStandardMaterial({ color: '#1d70b8', emissive: '#0b3954', roughness: 0.4 })
      );
      earth.position.set(0, 3.2, 0);
      root.add(earth);

      // Continentes estilizados
      const land = new THREE.Mesh(
        new THREE.IcosahedronGeometry(3.24, 1),
        new THREE.MeshStandardMaterial({ color: '#52b788', wireframe: true, transparent: true, opacity: 0.5 })
      );
      land.position.copy(earth.position);
      root.add(land);

      // Sol y luna orbitando
      const sun = new THREE.Mesh(
        new THREE.SphereGeometry(1.0, 20, 20),
        new THREE.MeshBasicMaterial({ color: '#ffd97d' })
      );
      sun.position.set(9, 6, -4);
      root.add(sun);

      const creator = createFigure({ color: '#fff8dc', emissive: '#ffe066', emissiveIntensity: 0.9, scale: 1.3 });
      creator.position.set(-6, 1.5, 4);
      creator.lookAt(0, 3.2, 0);
      root.add(creator);

      animatables.push((t) => {
        earth.rotation.y = t * 0.25;
        land.rotation.y = t * 0.25;
      });
      break;
    }

    case 'fall': {
      // Jardín de Edén con Árbol del Conocimiento, Árbol de la Vida, Adán y Eva
      const garden = new THREE.Mesh(
        new THREE.CircleGeometry(15, 40),
        new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.85 })
      );
      garden.rotation.x = -Math.PI / 2;
      root.add(garden);

      const knowledgeTree = createTree({ foliageColor: '#40916c', fruitColor: '#f4a261', scale: 1.4 });
      knowledgeTree.position.set(-2.5, 0, -2);
      root.add(knowledgeTree);

      const lifeTree = createTree({ foliageColor: '#74c69d', fruitColor: '#fff3b0', scale: 1.5 });
      lifeTree.position.set(3.2, 0, -3);
      root.add(lifeTree);

      const adam = createFigure({ color: '#e9edc9', emissive: '#a3b18a', emissiveIntensity: 0.2, scale: 1.05 });
      adam.position.set(-0.7, 0, 1.6);
      const eve = createFigure({ color: '#faedcd', emissive: '#d4a373', emissiveIntensity: 0.2, scale: 1.0 });
      eve.position.set(0.7, 0, 1.6);
      root.add(adam, eve);

      // Sendero hacia la mortalidad
      const path = new THREE.Mesh(
        new THREE.PlaneGeometry(2.5, 10),
        new THREE.MeshStandardMaterial({ color: '#b08968' })
      );
      path.rotation.x = -Math.PI / 2;
      path.position.set(0, 0.02, 7.5);
      root.add(path);
      break;
    }

    case 'veil': {
      // Cortina luminosa del Velo del Olvido
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 16),
        new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(16, 9, 20, 20),
        new THREE.MeshBasicMaterial({
          color: '#a8dadc',
          transparent: true,
          opacity: 0.35,
          side: THREE.DoubleSide
        })
      );
      curtain.position.set(0, 4.5, 0);
      root.add(curtain);

      const frame = new THREE.Mesh(
        new THREE.TorusGeometry(4.8, 0.14, 16, 64),
        new THREE.MeshBasicMaterial({ color: '#ffd97d', transparent: true, opacity: 0.8 })
      );
      frame.position.set(0, 4.5, 0);
      root.add(frame);

      const soulPre = createFigure({ color: '#fff8dc', emissive: '#ffd97d', emissiveIntensity: 0.9, scale: 1.05 });
      soulPre.position.set(-1.5, 0, 3.2);
      const soulMortal = createFigure({ color: '#48cae4', emissive: '#0096c7', emissiveIntensity: 0.4, scale: 1.05 });
      soulMortal.position.set(1.5, 0, -3.2);
      root.add(soulPre, soulMortal);

      animatables.push((t) => {
        curtain.material.opacity = 0.28 + Math.sin(t * 2) * 0.08;
      });
      break;
    }

    case 'mortal': {
      // Vida terrenal: suelo, camino bifurcado, Templo blanco y familias
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 40),
        new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.8 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      // Templo estilizado
      const temple = new THREE.Group();
      const tMat = new THREE.MeshStandardMaterial({
        color: '#f8f9fa',
        emissive: '#ffe8a3',
        emissiveIntensity: 0.25,
        roughness: 0.25
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 3.2), tMat);
      base.position.y = 1.3;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), tMat);
      tower.position.y = 3.8;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 4), tMat);
      spire.position.y = 6.5;
      spire.rotation.y = Math.PI / 4;
      temple.add(base, tower, spire);
      temple.position.set(0, 0, -5);
      root.add(temple);

      // Pila bautismal simbólica
      const font = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 1.2, 0.7, 24),
        new THREE.MeshStandardMaterial({ color: '#48cae4', emissive: '#0077b6', emissiveIntensity: 0.4 })
      );
      font.position.set(-4.5, 0.35, 1);
      root.add(font);

      // Familias y personas caminando
      for (let i = 0; i < 12; i++) {
        const fig = createFigure({
          color: '#e0fbfc',
          emissive: '#48cae4',
          emissiveIntensity: 0.25,
          scale: i % 3 === 2 ? 0.65 : 0.95
        });
        fig.position.set(-3 + (i % 4) * 2.1, 0, 2 + Math.floor(i / 4) * 2.2);
        root.add(fig);
      }
      break;
    }

    case 'atonement': {
      // Getsemaní, Cruz luminosa y Sepulcro vacío
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(16, 40),
        new THREE.MeshStandardMaterial({ color: '#161a2d', roughness: 0.7 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const glow = new THREE.PointLight('#ffe89c', 4, 35);
      glow.position.set(0, 5, 0);
      root.add(glow);

      // Olivos de Getsemaní a la izquierda
      const olive1 = createTree({ foliageColor: '#3a5a40', scale: 1.1 });
      olive1.position.set(-6, 0, -2);
      const olive2 = createTree({ foliageColor: '#3a5a40', scale: 0.9 });
      olive2.position.set(-8, 0, 2);
      root.add(olive1, olive2);

      // Cruz luminosa central
      const crossMat = new THREE.MeshBasicMaterial({ color: '#fff8d6' });
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7, 0.45), crossMat);
      vBar.position.set(0, 3.5, -2);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 0.45), crossMat);
      hBar.position.set(0, 5.2, -2);
      root.add(vBar, hBar);

      // Sepulcro vacío a la derecha
      const tomb = new THREE.Mesh(
        new THREE.SphereGeometry(2.2, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#adb5bd', roughness: 0.9 })
      );
      tomb.position.set(6.5, 0, -1);
      const tombLight = new THREE.Mesh(
        new THREE.CircleGeometry(0.9, 20),
        new THREE.MeshBasicMaterial({ color: '#fff3b0' })
      );
      tombLight.position.set(6.5, 0.9, 1.1);
      root.add(tomb, tombLight);

      // Figura resucitada del Salvador
      const savior = createFigure({ color: '#ffffff', emissive: '#ffe066', emissiveIntensity: 1.1, scale: 1.3 });
      savior.position.set(0, 0, 2.2);
      root.add(savior);
      break;
    }

    case 'spirit-paradise': {
      // Jardín sereno lleno de luz y espíritus justos
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(16, 40),
        new THREE.MeshStandardMaterial({ color: '#2b5848', emissive: '#52b788', emissiveIntensity: 0.15 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        const tree = createTree({ foliageColor: '#74c69d', scale: 1.1 });
        tree.position.set(Math.cos(a) * 8, 0, Math.sin(a) * 8);
        root.add(tree);
      }

      const group = new THREE.Group();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 2.5 + (i % 3) * 2.5;
        const fig = createFigure({ color: '#ffffff', emissive: '#95d5b2', emissiveIntensity: 0.55, scale: 0.9 });
        fig.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.lookAt(0, 1, 0);
        group.add(fig);
      }
      root.add(group);
      break;
    }

    case 'spirit-prison': {
      // Valle en penumbra iluminado por haces de luz misional desde lo alto
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(15, 36),
        new THREE.MeshStandardMaterial({ color: '#212529', roughness: 0.95 })
      );
      ground.rotation.x = -Math.PI / 2;
      root.add(ground);

      // Haces de luz descendentes (predicación del Evangelio y obra vicaria)
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 14, 24, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#ffe89c',
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      beam.position.set(0, 7, 0);
      root.add(beam);

      const messenger = createFigure({ color: '#ffffff', emissive: '#ffe066', emissiveIntensity: 0.95, scale: 1.15 });
      messenger.position.set(0, 0, -1.5);
      root.add(messenger);

      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const r = 3.5 + (i % 3) * 2.2;
        const fig = createFigure({ color: '#adb5bd', emissive: '#495057', emissiveIntensity: 0.25, scale: 0.88 });
        fig.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.lookAt(0, 1, -1.5);
        root.add(fig);
      }
      break;
    }

    case 'resurrection': {
      // Plaza blanca del Juicio Final con Jesucristo y multitud resucitada
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(17, 48),
        new THREE.MeshStandardMaterial({ color: '#dee2e6', emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.2 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const throne = createThrone('#ffffff', 1.0);
      throne.position.set(0, 0, -5);
      root.add(throne);

      const judge = createFigure({ color: '#ffffff', emissive: '#ffe89c', emissiveIntensity: 1.0, scale: 1.3 });
      judge.position.set(0, 1.2, -5);
      root.add(judge);

      for (let i = 0; i < 30; i++) {
        const row = Math.floor(i / 6);
        const col = (i % 6) - 2.5;
        const fig = createFigure({ color: '#ffffff', emissive: '#e9ecef', emissiveIntensity: 0.5, scale: 0.9 });
        fig.position.set(col * 2.0, 0, 1 + row * 1.8);
        root.add(fig);
      }
      break;
    }

    case 'celestial': {
      // Reino Celestial: Trono de Dios, mar de vidrio, mucha luz y multitudes de familias eternas
      const celestialGlow = new THREE.PointLight('#fff3b0', 5, 50);
      celestialGlow.position.set(0, 10, -4);
      root.add(celestialGlow);

      // Mar de vidrio luminoso
      const seaOfGlass = new THREE.Mesh(
        new THREE.CircleGeometry(20, 64),
        new THREE.MeshStandardMaterial({
          color: '#fff8e7',
          emissive: '#ffd97d',
          emissiveIntensity: 0.38,
          roughness: 0.1,
          metalness: 0.4
        })
      );
      seaOfGlass.rotation.x = -Math.PI / 2;
      root.add(seaOfGlass);

      // Trono de Dios en lo alto
      const throne = createThrone('#ffe066', 1.35);
      throne.position.set(0, 0.2, -7);
      root.add(throne);

      const godFigure = createFigure({ color: '#ffffff', emissive: '#fff3b0', emissiveIntensity: 1.3, scale: 1.5 });
      godFigure.position.set(0, 1.8, -7);
      root.add(godFigure);

      // Arco de gloria sobre el trono
      const rainbow = new THREE.Mesh(
        new THREE.TorusGeometry(6.5, 0.14, 16, 64, Math.PI),
        new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.85 })
      );
      rainbow.position.set(0, 1.5, -7);
      root.add(rainbow);

      // Columnas de luz celestial
      for (let i = -2; i <= 2; i++) {
        if (i === 0) continue;
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(0.4, 0.45, 11, 16),
          new THREE.MeshStandardMaterial({
            color: '#ffffff',
            emissive: '#ffe89c',
            emissiveIntensity: 0.45,
            roughness: 0.15
          })
        );
        col.position.set(i * 4.2, 5.5, -6);
        root.add(col);
      }

      // Muchas personas y familias eternas glorificadas llenando el lugar
      const crowd = new THREE.Group();
      for (let i = 0; i < 54; i++) {
        const ring = 4.5 + (i % 4) * 3.0;
        const angle = ((i / 54) * Math.PI * 1.5) - Math.PI * 0.25;
        const isChild = i % 5 === 4;
        const fig = createFigure({
          color: '#ffffff',
          emissive: '#ffe89c',
          emissiveIntensity: 0.75,
          scale: isChild ? 0.62 : 0.95
        });
        fig.position.set(Math.cos(angle) * ring, 0, Math.sin(angle) * ring + 2);
        fig.lookAt(0, 2, -7);
        crowd.add(fig);
      }
      root.add(crowd);

      // Partículas de luz flotando en el Reino Celestial
      const pCount = 250;
      const pPos = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3] = (Math.random() - 0.5) * 28;
        pPos[i * 3 + 1] = Math.random() * 12;
        pPos[i * 3 + 2] = (Math.random() - 0.5) * 28;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      const pMesh = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: '#fff3b0', size: 0.25, transparent: true, opacity: 0.85 })
      );
      root.add(pMesh);

      animatables.push((t) => {
        pMesh.rotation.y = t * 0.04;
      });
      break;
    }

    case 'terrestrial': {
      // Reino Terrestre: luz plateada lunar, personas honorables visitadas por el Hijo
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(16, 48),
        new THREE.MeshStandardMaterial({ color: '#2b3a67', emissive: '#a5b4fc', emissiveIntensity: 0.22 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      const christ = createFigure({ color: '#ffffff', emissive: '#e0e7ff', emissiveIntensity: 1.0, scale: 1.3 });
      christ.position.set(0, 1.8, -3);
      root.add(christ);

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const r = 4 + (i % 3) * 2.5;
        const fig = createFigure({ color: '#e0e7ff', emissive: '#a5b4fc', emissiveIntensity: 0.45, scale: 0.9 });
        fig.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.lookAt(0, 1.8, -3);
        root.add(fig);
      }
      break;
    }

    case 'telestial': {
      // Reino Telestial: firmamento estrellado, luz de las estrellas y multitud redimida
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(15, 40),
        new THREE.MeshStandardMaterial({ color: '#241b35', emissive: '#7b2cbf', emissiveIntensity: 0.15 })
      );
      floor.rotation.x = -Math.PI / 2;
      root.add(floor);

      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = 3.5 + (i % 3) * 2.8;
        const fig = createFigure({ color: '#e0aaff', emissive: '#9d75cb', emissiveIntensity: 0.4, scale: 0.88 });
        fig.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        root.add(fig);
      }
      break;
    }

    case 'outer-darkness': {
      // Tinieblas de afuera: vacío oscuro aislado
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
