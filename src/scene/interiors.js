import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createRealisticCharacter, poseKneelPray, poseSit, poseWeep } from './characters.js';
import { loadAICharacter } from '../characters/AICharacter.js';
import { buildProceduralEdenEnvironment, createOrganicTree, getEdenTerrainHeight } from './edenEnvironment.js';
import { makeLion, makeTiger, makeZebra } from './edenAnimals.js';
import {
  getMarbleTexture,
  getGrassTexture,
  getStoneTexture,
  getOceanTexture,
  getEarthTexture,
  getEarthElevation,
  getBookPageTexture
} from './textures.js';

const STAGE_CACHE = new Map();
const STAGE_LOADER = new GLTFLoader();

function loadStageGLB(relPath, targetGroup, onLoaded = null) {
  const base = import.meta.env?.BASE_URL || '/';
  const attach = (scene) => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    if (onLoaded) onLoaded(clone);
    targetGroup.add(clone);
  };
  if (STAGE_CACHE.has(relPath)) {
    attach(STAGE_CACHE.get(relPath));
    return true;
  }
  STAGE_LOADER.load(`${base}${relPath}`, (gltf) => {
    STAGE_CACHE.set(relPath, gltf.scene);
    attach(gltf.scene);
  });
  return false;
}

[
  'premortal', 'rebellion', 'creation', 'fall', 'veil', 'mortal', 'atonement',
  'spirit-paradise', 'spirit-prison', 'resurrection', 'celestial', 'terrestrial', 'telestial', 'outer-darkness'
].forEach((id) => {
  const path = `models/stage_${id}.glb`;
  STAGE_LOADER.load(`${import.meta.env?.BASE_URL || '/'}${path}`, (gltf) => {
    STAGE_CACHE.set(path, gltf.scene);
  });
});

['pillar', 'throne', 'tree', 'house_ornate', 'house_simple'].forEach((prop) => {
  const path = `models/prop_${prop}.glb`;
  STAGE_LOADER.load(`${import.meta.env?.BASE_URL || '/'}${path}`, (gltf) => {
    STAGE_CACHE.set(path, gltf.scene);
  });
});

function createPillar(height = 10, radius = 0.42, color = '#f8f9fa', emissive = '#ffe8a3') {
  const g = new THREE.Group();
  if (loadStageGLB('models/prop_pillar.glb', g)) {
    g.scale.set(radius / 0.4, height / 10, radius / 0.4);
    return g;
  }
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.16,
    roughness: 0.25,
    metalness: 0.15
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd97d',
    emissive: '#ffb703',
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.6
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(radius * 3, 0.5, radius * 3), mat);
  base.position.y = 0.25;
  base.castShadow = true;
  base.receiveShadow = true;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius, height - 1, 20), mat);
  shaft.position.y = height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(radius * 3.1, 0.55, radius * 3.1), goldMat);
  cap.position.y = height - 0.27;
  cap.castShadow = true;
  g.add(base, shaft, cap);
  return g;
}

function createThrone(glowColor = '#ffe066', scale = 1) {
  const g = new THREE.Group();
  if (loadStageGLB('models/prop_throne.glb', g)) {
    g.scale.setScalar(scale);
    return g;
  }
  const marbleMat = new THREE.MeshStandardMaterial({
    color: '#fffdf7',
    map: getMarbleTexture('#fffdf7', '#e2d9c8'),
    emissive: glowColor,
    emissiveIntensity: 0.18,
    roughness: 0.16,
    metalness: 0.2
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#ffd97d',
    emissive: '#ffb703',
    emissiveIntensity: 0.45,
    roughness: 0.22,
    metalness: 0.65
  });

  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(new THREE.CylinderGeometry(3.8 - i * 0.55, 4.0 - i * 0.55, 0.32, 32), marbleMat);
    step.position.y = i * 0.32;
    g.add(step);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.4), goldMat);
  seat.position.set(0, 1.4, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.0, 0.28), marbleMat);
  back.position.set(0, 2.75, -0.58);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 1.25), goldMat);
  armL.position.set(-0.85, 1.85, 0);
  const armR = armL.clone();
  armR.position.x = 0.85;

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.08, 12, 64),
    new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.9 })
  );
  halo.position.set(0, 3.0, -0.75);

  g.add(seat, back, armL, armR, halo);
  g.scale.setScalar(scale);
  return g;
}

function createDetailedTree({ trunkColor = '#4a3525', foliageColor = '#2d6a4f', fruitColor = null, scale = 1 } = {}) {
  const g = new THREE.Group();
  if (loadStageGLB('models/prop_tree.glb', g)) {
    g.traverse((obj) => {
      if (obj.isMesh && obj.material?.name?.startsWith('TreeFoliage')) {
        obj.material = obj.material.clone();
        obj.material.color.set(foliageColor);
      }
    });
    if (fruitColor) {
      const fMat = new THREE.MeshStandardMaterial({ color: fruitColor, emissive: fruitColor, emissiveIntensity: 0.7 });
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
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.32, 2.4, 12), trunkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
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
    cluster.castShadow = true;
    cluster.receiveShadow = true;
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

function createHouse({ ornate = true, wallColor = '#fffdf7', roofColor = '#ffd97d', emissive = '#ffe8a3', scale = 1 } = {}) {
  const g = new THREE.Group();
  const propKey = ornate ? 'models/prop_house_ornate.glb' : 'models/prop_house_simple.glb';
  if (loadStageGLB(propKey, g)) {
    g.scale.setScalar(scale);
    return g;
  }
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    map: ornate ? getMarbleTexture(wallColor, '#e2d9c8') : getStoneTexture(wallColor, '#94a3b8'),
    emissive,
    emissiveIntensity: ornate ? 0.2 : 0.06,
    roughness: ornate ? 0.22 : 0.65
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    emissive: ornate ? '#ffb703' : '#000000',
    emissiveIntensity: ornate ? 0.2 : 0,
    roughness: 0.35
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.2), wallMat);
  body.position.y = 0.9;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 1.15, 4), roofMat);
  roof.position.y = 2.38;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  // Ventanas luminosas a los lados de la puerta
  const winMat = new THREE.MeshStandardMaterial({
    color: ornate ? '#fff3b0' : '#bae6fd',
    emissive: ornate ? '#ffd97d' : '#38bdf8',
    emissiveIntensity: ornate ? 0.65 : 0.25
  });
  [-0.72, 0.72].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.08), winMat);
    win.position.set(wx, 1.05, 1.11);
    g.add(win);
  });

  // Puerta luminosa
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.0, 0.08),
    new THREE.MeshStandardMaterial({ color: ornate ? '#fff3b0' : '#495057', emissive: ornate ? '#ffd97d' : '#000000', emissiveIntensity: 0.5 })
  );
  door.position.set(0, 0.5, 1.11);
  g.add(door);

  if (ornate) {
    [-0.95, 0.95].forEach((x) => {
      const col = createPillar(1.85, 0.1, '#ffffff', '#ffe8a3');
      col.position.set(x, 0, 1.2);
      g.add(col);
    });
  }

  g.scale.setScalar(scale);
  return g;
}

function createStageFlowIndicators(waypoints, color = '#ffd97d') {
  const g = new THREE.Group();
  const pathMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    transparent: true,
    opacity: 0.72
  });
  const arrowMat = new THREE.MeshStandardMaterial({
    color: '#fff3b0',
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.25
  });

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = new THREE.Vector3(waypoints[i][0], 1.45, waypoints[i][1]);
    const b = new THREE.Vector3(waypoints[i + 1][0], 1.45, waypoints[i + 1][1]);
    const mid = a.clone().lerp(b, 0.5);
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();

    // Haz luminoso flotante entre etapas
    const trimLen = Math.max(0.8, len - 3.8);
    const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, trimLen, 8), pathMat);
    strip.rotation.x = Math.PI / 2;
    const stripWrap = new THREE.Group();
    stripWrap.position.copy(mid);
    stripWrap.lookAt(b);
    stripWrap.add(strip);
    g.add(stripWrap);

    // 3 flechas flotantes apuntando a la siguiente etapa
    [0.36, 0.5, 0.64].forEach((t) => {
      const p = a.clone().lerp(b, t);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 4), arrowMat);
      arrow.position.copy(p);
      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(arrow);
    });
  }
  return g;
}

function createLightShaft(x, y, z, topR, botR, height, color = '#fff3b0', opacity = 0.12) {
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
 * Construye el diorama 3D interior para cada etapa, devolviendo:
 * - root: THREE.Group
 * - animatables: Array de funciones (t, dt)
 * - interactiveObjects: Array de { mesh, onClick }
 * - subSteps: Array opcional de sub-etapas / escenas interactivas para la UI
 * - setSubStep: Función opcional (idx) => void
 */
export function buildInteriorScene(stationId) {
  const root = new THREE.Group();
  const animatables = [];
  const interactiveObjects = [];
  let subSteps = null;
  let setSubStep = null;

  const hemi = new THREE.HemisphereLight('#ffffff', '#1b263b', 0.65);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fff5d6', 1.05);
  keyLight.position.set(10, 18, 12);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 2;
  keyLight.shadow.camera.far = 60;
  const d = 20;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  root.add(keyLight);

  switch (stationId) {
    case 'premortal': {
      // Concilio en los Cielos: escenario arquitectónico modelado en Blender + atmósfera celestial GLSL
      loadStageGLB('models/stage_premortal.glb', root);

      const preTime = { value: 0 };

      // Haces de luz volumétricos Fresnel suaves sobre el Trono y el Concilio
      const makePreBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.18) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: preTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
              float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.7);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 24, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      root.add(
        makePreBeam(0, 8.2, -5.5, 2.2, 5.8, 16, '#fff3b0', 0.20),
        makePreBeam(2.6, 7.2, -0.8, 0.8, 2.2, 14, '#fef3c7', 0.10),
        makePreBeam(-2.6, 7.2, -0.5, 0.7, 2.0, 14, '#991b1b', 0.08)
      );

      // Mar de cristal celestial con destellos dorados en el piso central
      const crystalFloorMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: preTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float dist = length(p) * 2.0;
            float fade = 1.0 - smoothstep(0.2, 1.0, dist);
            float wave = 0.5 + 0.5 * sin(dist * 18.0 - uTime * 1.4);
            vec3 col = mix(vec3(0.65, 0.85, 1.0), vec3(1.0, 0.92, 0.65), wave);
            gl_FragColor = vec4(col, fade * (0.08 + 0.08 * wave));
          }
        `
      });
      const crystalDisc = new THREE.Mesh(new THREE.CircleGeometry(7.2, 48), crystalFloorMat);
      crystalDisc.rotation.x = -Math.PI / 2;
      crystalDisc.position.set(0, 0.04, -0.5);
      root.add(crystalDisc);

      // Halo de gloria detrás del Trono del Padre Celestial
      const throneHalo = new THREE.Mesh(
        new THREE.TorusGeometry(2.35, 0.06, 12, 64),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.68 })
      );
      throneHalo.position.set(0, 2.75, -6.1);
      const throneHaloInner = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.04, 10, 48),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 })
      );
      throneHaloInner.position.set(0, 2.75, -6.05);
      root.add(throneHalo, throneHaloInner);

      // Anillos celestiales de gloria girando en lo alto sobre el Concilio
      const skyRings = [];
      [
        { r: 5.5, y: 9.8, col: '#fef08a', op: 0.35, tilt: 0.14 },
        { r: 8.2, y: 10.6, col: '#bae6fd', op: 0.25, tilt: -0.12 }
      ].forEach((cfg) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(cfg.r, 0.05, 10, 64),
          new THREE.MeshBasicMaterial({ color: cfg.col, transparent: true, opacity: cfg.op })
        );
        ring.rotation.x = Math.PI / 2 + cfg.tilt;
        ring.position.set(0, cfg.y, -2.5);
        root.add(ring);
        skyRings.push(ring);
      });

      // Visión del Plan de Salvación: Orbe luminoso de la Tierra futura en el centro del Concilio
      const planOrbGroup = new THREE.Group();
      planOrbGroup.position.set(0, 1.55, -2.0);
      const orbPedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 0.9, 16),
        new THREE.MeshStandardMaterial({ color: '#f8fafc', emissive: '#fef08a', emissiveIntensity: 0.15, roughness: 0.25 })
      );
      orbPedestal.position.y = -1.1;
      const planEarth = new THREE.Mesh(
        new THREE.SphereGeometry(0.52, 28, 28),
        new THREE.MeshStandardMaterial({
          map: getEarthTexture(),
          emissive: '#38bdf8',
          emissiveIntensity: 0.22,
          roughness: 0.35
        })
      );
      const planRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.025, 8, 48),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.72 })
      );
      planRing.rotation.x = Math.PI / 2.4;
      const planLight = new THREE.PointLight('#bae6fd', 1.4, 8, 2);
      planOrbGroup.add(orbPedestal, planEarth, planRing, planLight);
      root.add(planOrbGroup);

      // Partículas luminosas ("estrellas del alba", Job 38:7)
      const starCount = 380;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 2.5 + ((i * 7.13) % 14.5);
        starPos[i * 3] = Math.cos(a) * rad;
        starPos[i * 3 + 1] = 0.8 + ((i * 3.77) % 10.0);
        starPos[i * 3 + 2] = Math.sin(a) * rad - 2.0;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const morningStars = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: '#fef3c7',
          size: 0.11,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      root.add(morningStars);

      const father = createRealisticCharacter({
        archetype: 'father',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#e2e8f0',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.22,
        scale: 1.35,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: true
      });
      poseSit(father);
      father.group.position.set(0, 1.05, -5.35);
      root.add(father.group);

      // Jehová (Jesucristo) en blanco luminoso a la derecha, erguido mirando hacia el trono
      const jehovah = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#fffdf5',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#ffd97d',
        emissive: '#ffd97d',
        emissiveIntensity: 0.22,
        scale: 1.18,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: true
      });
      jehovah.group.position.set(2.5, 0, -0.8);
      jehovah.group.lookAt(0, 0, -5.5);
      jehovah.head.rotation.x = -0.18;
      root.add(jehovah.group);

      // Lucifer a la izquierda, erguido con postura orgullosa y alas oscuras
      const lucifer = createRealisticCharacter({
        archetype: 'lucifer',
        robeColor: '#8b2635',
        skinColor: '#d9a78c',
        hairColor: '#1f1614',
        sashColor: '#660708',
        emissive: '#660708',
        emissiveIntensity: 0.22,
        scale: 1.16,
        hasWings: true,
        isSpirit: true
      });
      lucifer.group.position.set(-2.6, 0, -0.5);
      lucifer.group.lookAt(0, 0, -5.5);
      lucifer.head.rotation.x = -0.14;
      root.add(lucifer.group);

      // Multitud de espíritus escuchando y regocijándose
      const spiritSkins = ['#f1c29b', '#e5b38c', '#d49a6a', '#eab696'];
      const spiritHairs = ['#4a3525', '#2c1e16', '#6b4c35', '#8d6e4c', '#c9a66b'];
      const spirits = [];
      for (let i = 0; i < 42; i++) {
        const tier = i % 3;
        const r = 7.2 + tier * 3.4;
        const angle = -Math.PI * 0.1 + ((i / 42) * Math.PI * 1.2);
        const isAngel = i % 5 === 0;
        const isFemale = i % 2 === 1;
        const fig = createRealisticCharacter({
          archetype: isAngel ? 'angel' : (isFemale ? 'female' : 'male'),
          robeColor: isFemale ? '#f1f5f9' : '#e2ecff',
          skinColor: spiritSkins[i % spiritSkins.length],
          hairColor: spiritHairs[i % spiritHairs.length],
          sashColor: isAngel ? '#ffd97d' : null,
          emissive: '#ffd97d',
          emissiveIntensity: 0.12,
          scale: isFemale ? 0.78 : 0.82,
          hasWings: isAngel,
          hasLongHair: isFemale,
          isSpirit: true,
          gender: isFemale ? 'female' : 'male'
        });
        const baseY = 0.2 + tier * 0.3;
        fig.group.position.set(Math.cos(angle) * r, baseY, Math.sin(angle) * r);
        fig.group.lookAt(0, baseY, -5.5);
        fig.baseY = baseY;
        root.add(fig.group);
        spirits.push(fig);
      }

      animatables.push((t) => {
        preTime.value = t;

        // Orbe del Plan y anillos celestiales
        planEarth.rotation.y = t * 0.28;
        planEarth.position.y = Math.sin(t * 1.4) * 0.06;
        planRing.rotation.z = t * 0.45;
        throneHalo.rotation.z = t * 0.18;
        throneHaloInner.rotation.z = -t * 0.25;
        skyRings.forEach((sr, i) => {
          sr.rotation.z = t * (i === 0 ? 0.12 : -0.09);
        });
        morningStars.rotation.y = t * 0.03;

        father.rightArm.shoulder.rotation.x = -0.85 + Math.sin(t * 1.1) * 0.12;
        father.rightArm.elbow.rotation.x = -0.45;
        jehovah.rightArm.shoulder.rotation.x = -0.65 + Math.sin(t * 1.5) * 0.14;
        jehovah.rightArm.elbow.rotation.x = -0.55;
        jehovah.head.rotation.y = Math.sin(t * 0.8) * 0.15;

        lucifer.leftArm.shoulder.rotation.set(-0.7, 0, -0.4);
        lucifer.leftArm.elbow.rotation.x = -0.6;
        lucifer.rightArm.shoulder.rotation.set(-1.1 + Math.sin(t * 2.2) * 0.2, 0, 0.25);

        spirits.forEach((f, idx) => {
          f.group.position.y = f.baseY + Math.sin(t * 1.5 + f.phase) * 0.08;
          const raise = -0.5 - Math.sin(t * 1.8 + idx * 0.3) * 0.35;
          f.leftArm.shoulder.rotation.x = raise;
          f.rightArm.shoulder.rotation.x = raise;
          f.leftArm.elbow.rotation.x = -0.4;
          f.rightArm.elbow.rotation.x = -0.4;
        });
      });
      break;
    }

    case 'rebellion': {
      // Expulsión de Lucifer y la tercera parte de las huestes del cielo + ciudadela de Blender
      loadStageGLB('models/stage_rebellion.glb', root, (stageClone) => {
        stageClone.traverse((obj) => {
          if (obj.name && (obj.name.includes('RebellionFloor') || obj.name.includes('Toroide'))) {
            obj.visible = false;
          }
        });
      });

      const rebTime = { value: 0 };

      // Iluminación contrastada: gloria celestial arriba vs. abismo carmesí abajo
      const topLight = new THREE.PointLight('#fff3b0', 4.6, 34);
      topLight.position.set(0, 11.5, -3);
      root.add(topLight);

      const abyssLight = new THREE.PointLight('#b91c1c', 3.4, 28);
      abyssLight.position.set(0, -2.5, 1.5);
      root.add(abyssLight);

      root.add(createLightShaft(0, 9.6, -3, 1.8, 5.2, 7.6, '#fff3b0', 0.22));
      root.add(createLightShaft(0, 10.4, -3, 0.9, 2.8, 6.2, '#ffffff', 0.18));

      // Umbral celestial (plataforma de luz dorada en lo alto)
      const heavenDaisMat = new THREE.ShaderMaterial({
        uniforms: { uTime: rebTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec2 c = vUv - 0.5;
            float r = length(c) * 2.0;
            float angle = atan(c.y, c.x);
            float pulse = 0.85 + 0.15 * sin(uTime * 1.6 - r * 5.0);
            float rays = 0.5 + 0.5 * sin(angle * 12.0 + uTime * 0.5);
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 2.0);
            vec3 col = mix(vec3(1.0, 0.96, 0.82), vec3(1.0, 0.82, 0.35), r * 0.65 + rays * 0.15);
            col += vec3(1.0, 0.95, 0.72) * fresnel * 0.5;
            float alpha = smoothstep(1.0, 0.3, r) * (0.78 * pulse);
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const heavenDais = new THREE.Mesh(new THREE.CircleGeometry(6.2, 56), heavenDaisMat);
      heavenDais.rotation.x = -Math.PI / 2;
      heavenDais.position.set(0, 7.35, -3);
      root.add(heavenDais);

      // Halo radiante detrás de la presencia divina
      const heavenHaloMat = new THREE.ShaderMaterial({
        uniforms: { uTime: rebTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float d = length(p) * 2.0;
            float ang = atan(p.y, p.x);
            float beams = 0.6 + 0.4 * sin(ang * 16.0 - uTime * 0.7) * cos(ang * 8.0 + uTime * 0.4);
            float ring = smoothstep(0.68, 0.52, d) * smoothstep(0.18, 0.48, d);
            float core = exp(-d * 3.0);
            float alpha = (core * 0.62 + ring * 0.34 * beams) * smoothstep(1.0, 0.6, d);
            vec3 col = mix(vec3(1.0, 0.84, 0.38), vec3(1.0, 0.98, 0.9), core);
            gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const heavenHalo = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), heavenHaloMat);
      heavenHalo.position.set(0, 9.2, -4.4);
      root.add(heavenHalo);

      // Anillo de decreto divino que separa la luz celestial de la expulsión
      const decreeRingMat = new THREE.ShaderMaterial({
        uniforms: { uTime: rebTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float wave = 0.55 + 0.45 * sin(vUv.x * 37.699 + uTime * 2.4);
            vec3 col = mix(vec3(1.0, 0.78, 0.25), vec3(1.0, 0.97, 0.85), wave);
            gl_FragColor = vec4(col, 0.48 + wave * 0.32);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const decreeRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.1, 14, 72), decreeRingMat);
      decreeRing.rotation.x = Math.PI / 2;
      decreeRing.position.set(0, 6.2, -1.6);
      root.add(decreeRing);

      // Presencia / autoridad arriba
      const authority = createRealisticCharacter({
        robeColor: '#ffffff',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 1.05,
        scale: 1.28,
        isSpirit: true
      });
      authority.group.position.set(0, 7.45, -3);
      authority.rightArm.shoulder.rotation.x = -1.15;
      root.add(authority.group);

      // Huestes fieles en el umbral celestial (defendiendo el albedrío junto a Miguel)
      const faithfulHosts = [];
      for (let i = 0; i < 6; i++) {
        const side = i < 3 ? -1 : 1;
        const idx = i % 3;
        const host = createRealisticCharacter({
          robeColor: '#f8fafc',
          sashColor: '#fcd34d',
          emissive: '#fef08a',
          emissiveIntensity: 0.65,
          scale: 0.88,
          isSpirit: true
        });
        const x = side * (2.1 + idx * 1.15);
        const z = -2.8 + idx * 0.45;
        host.group.position.set(x, 7.42, z);
        host.group.rotation.y = -side * 0.35;
        host.rightArm.shoulder.rotation.x = -0.85;
        root.add(host.group);
        faithfulHosts.push(host);
      }

      // Vórtice carmesí-obsidiana de la expulsión (guerra en los cielos)
      const vortexMat = new THREE.ShaderMaterial({
        uniforms: { uTime: rebTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float twist = vUv.x * 18.8495 - vUv.y * 10.0 + uTime * 2.2;
            float band = pow(0.5 + 0.5 * sin(twist), 3.0);
            float streak = pow(0.5 + 0.5 * sin(vUv.x * 37.699 + vUv.y * 14.0 - uTime * 3.1), 4.0);
            float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
            vec3 crimson = vec3(0.75, 0.11, 0.14);
            vec3 amber = vec3(0.96, 0.55, 0.18);
            vec3 col = mix(crimson, amber, vUv.y * 0.55 + streak * 0.35);
            float alpha = (band * 0.2 + streak * 0.18) * vFade;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const expulsionVortex = new THREE.Mesh(
        new THREE.CylinderGeometry(4.2, 6.4, 11.2, 48, 1, true),
        vortexMat
      );
      expulsionVortex.position.set(0, 0.4, 0.2);
      root.add(expulsionVortex);

      // Tierra primordial oscura abajo con shader turbulento y atmósfera tormentosa
      const darkEarthMat = new THREE.ShaderMaterial({
        uniforms: { uTime: rebTime },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          varying vec3 vLocalPos;
          void main() {
            vLocalPos = normalize(position);
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          varying vec3 vLocalPos;
          float hash(vec3 p) {
            return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          }
          float noise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                  mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                  mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }
          void main() {
            vec3 p = vLocalPos * 3.4 + vec3(uTime * 0.08, 0.0, -uTime * 0.05);
            float n = noise(p) * 0.65 + noise(p * 2.2) * 0.35;
            vec3 deepSea = vec3(0.05, 0.09, 0.18);
            vec3 darkLand = vec3(0.14, 0.13, 0.16);
            vec3 stormCloud = vec3(0.38, 0.1, 0.12);
            vec3 col = mix(deepSea, darkLand, smoothstep(0.42, 0.62, n));
            col = mix(col, stormCloud, smoothstep(0.68, 0.88, n) * 0.45);
            vec3 lightDir = normalize(vec3(0.0, 1.0, -0.35));
            float diff = max(dot(normalize(vNormalW), lightDir), 0.0);
            vec3 viewDir = normalize(cameraPosition - vWorldPos);
            float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 3.0);
            col = col * (0.32 + diff * 0.75) + vec3(0.65, 0.15, 0.18) * fresnel * 0.55;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const earthBelow = new THREE.Mesh(new THREE.SphereGeometry(5.6, 48, 48), darkEarthMat);
      earthBelow.position.set(0, -6.7, 2);
      root.add(earthBelow);

      const earthAtmo = new THREE.Mesh(
        new THREE.SphereGeometry(6.05, 36, 36),
        new THREE.ShaderMaterial({
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 3.2);
              gl_FragColor = vec4(0.65, 0.14, 0.18, fresnel * 0.48);
            }
          `,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      earthAtmo.position.copy(earthBelow.position);
      root.add(earthAtmo);

      // Lucifer cayendo con alas oscuras quebradas y corona fracturada ("Lucero, hijo de la mañana")
      const lucifer = createRealisticCharacter({
        robeColor: '#9e2a2b',
        sashColor: '#1f0708',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.65,
        scale: 1.32,
        isSpirit: true
      });
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#2b0709',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.45,
        roughness: 0.5,
        metalness: 0.3,
        side: THREE.DoubleSide
      });
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(1.55, 0.85);
      wingShape.lineTo(1.2, 0.2);
      wingShape.lineTo(1.45, -0.3);
      wingShape.lineTo(0.85, -0.45);
      wingShape.lineTo(0.45, -0.85);
      wingShape.lineTo(0, -0.35);
      wingShape.closePath();
      const wingGeo = new THREE.ShapeGeometry(wingShape);
      const lucLeftWing = new THREE.Mesh(wingGeo, wingMat);
      lucLeftWing.position.set(-0.18, 1.35, -0.18);
      lucLeftWing.scale.x = -1;
      lucLeftWing.rotation.y = -0.35;
      const lucRightWing = new THREE.Mesh(wingGeo, wingMat);
      lucRightWing.position.set(0.18, 1.35, -0.18);
      lucRightWing.rotation.y = 0.35;
      lucifer.group.add(lucLeftWing, lucRightWing);

      // Halo fracturado sobre Lucifer (gloria perdida)
      const brokenCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.04, 10, 28, Math.PI * 1.45),
        new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.78 })
      );
      brokenCrown.rotation.x = Math.PI / 2 + 0.25;
      brokenCrown.position.set(0, 2.02, 0);
      lucifer.group.add(brokenCrown);
      root.add(lucifer.group);

      // Tercera parte de las huestes descendiendo en espiral
      const fallen = [];
      for (let i = 0; i < 24; i++) {
        const fig = createRealisticCharacter({
          robeColor: i % 3 === 0 ? '#7f1d1d' : '#581214',
          emissive: '#450a0a',
          emissiveIntensity: 0.38,
          scale: 0.76 + (i % 3) * 0.06,
          isSpirit: true
        });
        fig.angle = (i / 24) * Math.PI * 2;
        fig.radius = 2.0 + (i % 4) * 1.35;
        fig.offset = (i * 0.42) % 9.5;
        root.add(fig.group);
        fallen.push(fig);
      }

      // 220 estrellas / brasas cayendo del cielo (Apocalipsis 12:4)
      const emberCount = 220;
      const emberPos = new Float32Array(emberCount * 3);
      const emberCol = new Float32Array(emberCount * 3);
      const emberMeta = [];
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const rad = 0.8 + Math.random() * 6.4;
        const y = -4.0 + Math.random() * 12.0;
        emberPos[i * 3] = Math.cos(a) * rad;
        emberPos[i * 3 + 1] = y;
        emberPos[i * 3 + 2] = Math.sin(a) * rad;
        emberMeta.push({ a, rad, speed: 1.4 + Math.random() * 2.2, spin: (Math.random() - 0.5) * 0.6 });
        const topness = THREE.MathUtils.clamp((y + 4.0) / 12.0, 0, 1);
        emberCol[i * 3] = 0.85 + topness * 0.15;
        emberCol[i * 3 + 1] = 0.18 + topness * 0.68;
        emberCol[i * 3 + 2] = 0.12 + topness * 0.35;
      }
      const emberGeo = new THREE.BufferGeometry();
      emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
      emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));
      const fallingEmbers = new THREE.Points(
        emberGeo,
        new THREE.PointsMaterial({
          size: 0.14,
          vertexColors: true,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      root.add(fallingEmbers);

      animatables.push((t) => {
        rebTime.value = t;
        decreeRing.rotation.z = t * 0.35;
        heavenHalo.rotation.z = t * 0.08;
        earthBelow.rotation.y = t * 0.06;

        // Caída continua de Lucifer hacia la tierra abajo
        const lucY = 4.6 - ((t * 1.45) % 8.6);
        lucifer.group.position.set(Math.sin(t * 0.7) * 0.35, lucY, 0.55);
        lucifer.group.rotation.y = Math.sin(t * 0.9) * 0.3;
        lucifer.leftArm.shoulder.rotation.set(-2.2, 0, -0.45);
        lucifer.rightArm.shoulder.rotation.set(-2.2, 0, 0.45);
        lucLeftWing.rotation.y = -0.35 - Math.sin(t * 3.8) * 0.22;
        lucRightWing.rotation.y = 0.35 + Math.sin(t * 3.8) * 0.22;
        brokenCrown.rotation.z = t * 1.2;

        // Huestes fieles con respiración luminosa serena
        faithfulHosts.forEach((h, i) => {
          h.group.position.y = 7.42 + Math.sin(t * 1.6 + i) * 0.08;
        });

        // Tercera parte descendiendo en espiral
        fallen.forEach((f, i) => {
          const y = 5.6 - ((t * 1.55 + f.offset) % 9.8);
          const a = f.angle + t * 0.42;
          f.group.position.set(Math.cos(a) * f.radius, y, Math.sin(a) * f.radius);
          f.group.rotation.y = -a + Math.PI / 2;
          f.leftArm.shoulder.rotation.x = -2.0 + Math.sin(t * 4 + i) * 0.3;
          f.rightArm.shoulder.rotation.x = -2.0 - Math.sin(t * 4 + i) * 0.3;
        });

        // Estrellas / brasas descendiendo continuamente
        const posArr = emberGeo.attributes.position.array;
        const colArr = emberGeo.attributes.color.array;
        for (let i = 0; i < emberCount; i++) {
          const m = emberMeta[i];
          let y = posArr[i * 3 + 1] - m.speed * 0.032;
          if (y < -4.2) y = 7.8;
          const a = m.a + t * m.spin;
          posArr[i * 3] = Math.cos(a) * m.rad;
          posArr[i * 3 + 1] = y;
          posArr[i * 3 + 2] = Math.sin(a) * m.rad;
          const topness = THREE.MathUtils.clamp((y + 4.2) / 12.0, 0, 1);
          colArr[i * 3] = 0.85 + topness * 0.15;
          colArr[i * 3 + 1] = 0.16 + topness * 0.7;
          colArr[i * 3 + 2] = 0.1 + topness * 0.38;
        }
        emberGeo.attributes.position.needsUpdate = true;
        emberGeo.attributes.color.needsUpdate = true;
      });
      break;
    }

    case 'creation': {
      // 2 personajes: Jehová y Miguel (Adán) lado a lado, sin pilares detrás, más planeta interactivo con los 6 días
      loadStageGLB('models/stage_creation.glb', root, (stageClone) => {
        stageClone.traverse((obj) => {
          if (obj.name && (obj.name.includes('pillar') || obj.name.includes('orb'))) {
            obj.visible = false;
          }
        });
      });

      const creationTime = { value: 0 };

      const earthGroup = new THREE.Group();
      earthGroup.position.set(0, 3.6, -1);
      root.add(earthGroup);

      // Núcleo primordial (Día 1: separación dinámica de Luz y Tinieblas con shader)
      const day1Mat = new THREE.ShaderMaterial({
        uniforms: { uTime: creationTime },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vLocalPos;
          void main() {
            vLocalPos = normalize(position);
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vNormalW;
          varying vec3 vLocalPos;
          void main() {
            float angle = uTime * 0.7;
            vec3 lightAxis = normalize(vec3(cos(angle), 0.35, sin(angle)));
            float split = smoothstep(-0.35, 0.35, dot(vLocalPos, lightAxis));
            float swirl = sin(vLocalPos.x * 7.0 + uTime) * cos(vLocalPos.y * 7.0 - uTime * 0.8) * 0.15;
            vec3 darkCol = vec3(0.06, 0.09, 0.18);
            vec3 lightCol = vec3(1.0, 0.88, 0.48);
            vec3 col = mix(darkCol, lightCol, clamp(split + swirl, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const coreSphere = new THREE.Mesh(new THREE.SphereGeometry(3.1, 48, 48), day1Mat);
      coreSphere.userData.interactiveId = 'creation-planet';
      earthGroup.add(coreSphere);
      interactiveObjects.push({ mesh: coreSphere, action: () => setSubStep((currentDay + 1) % 6) });

      // Halo atmosférico Fresnel alrededor del planeta
      const atmoMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: {
          uColor: { value: new THREE.Color('#38bdf8') },
          uStrength: { value: 0.55 }
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uStrength;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float rim = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 3.0);
            gl_FragColor = vec4(uColor, rim * uStrength);
          }
        `
      });
      const atmoShell = new THREE.Mesh(new THREE.SphereGeometry(3.42, 48, 48), atmoMat);

      // Luz de separación Luz y Tinieblas (Día 1)
      const day1Light = new THREE.PointLight('#ffd97d', 0, 22);
      day1Light.position.set(5, 6, 3);
      root.add(day1Light);

      // Capas dinámicas según el día de la creación
      const oceanLayer = new THREE.Mesh(
        new THREE.SphereGeometry(3.12, 48, 48),
        new THREE.MeshStandardMaterial({ map: getOceanTexture(), roughness: 0.25, metalness: 0.15 })
      );
      const landGeo = new THREE.SphereGeometry(3.12, 72, 72);
      const lPos = landGeo.attributes.position;
      for (let i = 0; i < lPos.count; i++) {
        const vx = lPos.getX(i);
        const vy = lPos.getY(i);
        const vz = lPos.getZ(i);
        const len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
        const nx = vx / len;
        const ny = vy / len;
        const nz = vz / len;
        const elev = getEarthElevation(nx, ny, nz);
        const r = elev > 0.50 ? 3.12 + (elev - 0.50) * 0.42 : 3.105;
        lPos.setXYZ(i, nx * r, ny * r, nz * r);
      }
      landGeo.computeVertexNormals();
      const landLayer = new THREE.Mesh(
        landGeo,
        new THREE.MeshStandardMaterial({ map: getEarthTexture(), roughness: 0.55, metalness: 0.05 })
      );

      // Nubes procedurales con shader GLSL suave (sin opacar los continentes)
      const cloudMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: creationTime },
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec3 vPos;
          float n3(vec3 p) {
            return sin(p.x * 4.5 + uTime * 0.15) * cos(p.y * 5.2 - uTime * 0.1) * sin(p.z * 4.8 + uTime * 0.12);
          }
          void main() {
            float c = n3(vPos) * 0.6 + n3(vPos * 2.1 + 1.3) * 0.4;
            float alpha = smoothstep(0.12, 0.58, c) * 0.42;
            gl_FragColor = vec4(1.0, 1.0, 1.0, alpha);
          }
        `
      });
      const cloudLayer = new THREE.Mesh(new THREE.SphereGeometry(3.32, 42, 42), cloudMat);

      // Día 3+: Tierra seca (cordilleras en relieve) y vegetación 3D estrictamente sobre tierra firme
      const miniForest = new THREE.Group();
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.75 });
      const leafLightMat = new THREE.MeshStandardMaterial({ color: '#52b788', roughness: 0.72 });
      const mtnMat = new THREE.MeshStandardMaterial({ color: '#7c7870', roughness: 0.88 });

      const landPoints = [];
      const oceanPoints = [];
      for (let i = 0; i < 360; i++) {
        const y = 1 - (i / 359) * 2;
        const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = i * 2.39996323;
        const nx = Math.cos(theta) * rSlice;
        const ny = y;
        const nz = Math.sin(theta) * rSlice;
        const elev = getEarthElevation(nx, ny, nz);
        if (elev > 0.545) {
          landPoints.push({ nx, ny, nz, elev });
        } else if (elev < 0.46) {
          oceanPoints.push({ nx, ny, nz, elev });
        }
      }

      landPoints.filter((p) => p.elev > 0.67).slice(0, 12).forEach(({ nx, ny, nz, elev }) => {
        const mtn = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 6), mtnMat);
        const rSurf = 3.12 + (elev - 0.50) * 0.42;
        const pos = new THREE.Vector3(nx, ny, nz).multiplyScalar(rSurf + 0.14);
        mtn.position.copy(pos);
        mtn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
        miniForest.add(mtn);
      });

      landPoints.filter((p) => p.elev > 0.545 && p.elev <= 0.68).slice(0, 22).forEach(({ nx, ny, nz, elev }, idx) => {
        const tGroup = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 6), trunkMat);
        trunk.position.y = 0.11;
        const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), idx % 2 === 0 ? leafMat : leafLightMat);
        crown1.position.y = 0.25;
        const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.10, 0), leafLightMat);
        crown2.position.set(0.05, 0.32, 0.04);
        tGroup.add(trunk, crown1, crown2);
        const rSurf = 3.12 + (elev - 0.50) * 0.42;
        const pos = new THREE.Vector3(nx, ny, nz).multiplyScalar(rSurf);
        tGroup.position.copy(pos);
        tGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
        miniForest.add(tGroup);
      });

      // Día 5+: Peces esculpidos en el océano, aves con alas orgánicas en el cielo y animales sobre tierra firme
      const creaturesGroup = new THREE.Group();
      const creationBirds = [];
      const creationFish = [];
      const cWingShape = new THREE.Shape();
      cWingShape.moveTo(0, 0);
      cWingShape.quadraticCurveTo(0.1, 0.045, 0.2, 0.01);
      cWingShape.quadraticCurveTo(0.11, -0.03, 0, -0.04);
      cWingShape.closePath();
      const cWingGeoR = new THREE.ShapeGeometry(cWingShape, 5);
      cWingGeoR.rotateX(-Math.PI / 2);
      const cWingGeoL = cWingGeoR.clone();
      cWingGeoL.scale(-1, 1, 1);

      const birdMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffe8a3', emissiveIntensity: 0.35, side: THREE.DoubleSide });
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Group();
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), birdMat);
        body.scale.set(0.7, 0.7, 1.8);
        const wL = new THREE.Mesh(cWingGeoL, birdMat);
        wL.position.x = -0.02;
        const wR = new THREE.Mesh(cWingGeoR, birdMat);
        wR.position.x = 0.02;
        b.add(body, wL, wR);
        b.userData = { wL, wR, angle: (i / 8) * Math.PI * 2, lat: ((i % 3) - 1) * 0.45, radius: 3.65 + (i % 2) * 0.14 };
        creaturesGroup.add(b);
        creationBirds.push(b);
      }

      const fishMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.55 });
      oceanPoints.slice(0, 12).forEach(({ nx, ny, nz }, i) => {
        const fg = new THREE.Group();
        const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), fishMat);
        fBody.scale.set(0.65, 1.6, 0.85);
        const fTail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 4), fishMat);
        fTail.position.y = -0.09;
        fg.add(fBody, fTail);
        const dir = new THREE.Vector3(nx, ny, nz);
        fg.position.copy(dir.clone().multiplyScalar(3.15));
        fg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-nz, 0, nx).normalize());
        fg.userData = { baseDir: dir, phase: i * 0.7 };
        creaturesGroup.add(fg);
        creationFish.push(fg);
      });

      const animalMat = new THREE.MeshStandardMaterial({ color: '#d4a373', roughness: 0.8 });
      landPoints.filter((p) => p.elev > 0.55 && p.elev < 0.67).slice(22, 30).forEach(({ nx, ny, nz, elev }) => {
        const a = new THREE.Group();
        const ab = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), animalMat);
        ab.scale.set(0.8, 0.8, 1.4);
        ab.position.y = 0.09;
        const ah = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), animalMat);
        ah.position.set(0, 0.17, 0.09);
        a.add(ab, ah);
        const rSurf = 3.12 + (elev - 0.50) * 0.42;
        a.position.copy(new THREE.Vector3(nx, ny, nz).multiplyScalar(rSurf));
        a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
        creaturesGroup.add(a);
      });

      earthGroup.add(oceanLayer, landLayer, miniForest, creaturesGroup, cloudLayer, atmoShell);

      // Día 4+: Sol con corona Fresnel suave y luz cálida, Luna con textura/cráteres y campo de estrellas
      const sunGroup = new THREE.Group();
      sunGroup.position.set(8.5, 7.2, -5.0);
      const sunCore = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 28), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
      const sunCorona = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 28, 24),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color('#ffb703') } },
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float glow = pow(max(dot(normalize(vNormalW), V), 0.0), 2.2);
              gl_FragColor = vec4(uColor, glow * 0.52);
            }
          `
        })
      );
      const sunPointLight = new THREE.PointLight('#ffe8a3', 2.8, 35);
      sunGroup.add(sunCore, sunCorona, sunPointLight);

      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.48, 24, 24),
        new THREE.MeshStandardMaterial({ map: getStoneTexture('#e2e8f0', '#94a3b8'), roughness: 0.85 })
      );
      moon.position.set(-7, 5.5, -3);

      const starCount = 900;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 22 + Math.random() * 14;
        starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = Math.max(-1, rad * Math.cos(phi));
        starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starsMat = new THREE.PointsMaterial({ color: '#f8fafc', size: 0.16, transparent: true, opacity: 0.88 });
      const starsField = new THREE.Points(starGeo, starsMat);

      root.add(sunGroup, moon, starsField);

      // Partículas doradas de energía creativa fluyendo hacia el planeta en formación
      const cMoteCount = 120;
      const cMotePos = new Float32Array(cMoteCount * 3);
      for (let i = 0; i < cMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 3.8 + (i % 7) * 0.45;
        cMotePos[i * 3] = Math.cos(a) * rad;
        cMotePos[i * 3 + 1] = 2.0 + (i % 9) * 0.45;
        cMotePos[i * 3 + 2] = Math.sin(a) * rad - 1.0;
      }
      const cMoteGeo = new THREE.BufferGeometry();
      cMoteGeo.setAttribute('position', new THREE.BufferAttribute(cMotePos, 3));
      const creationMotes = new THREE.Points(
        cMoteGeo,
        new THREE.PointsMaterial({ color: '#fef08a', size: 0.1, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(creationMotes);

      // Pequeñas figuras de Adán y Eva estrictamente sobre tierra firme verde en el día 6
      const humanSpot =
        landPoints.find((p) => p.ny > 0.35 && p.elev > 0.56 && p.elev < 0.65) ||
        landPoints[0] || { nx: 0, ny: 1, nz: 0, elev: 0.58 };
      const spotNormal = new THREE.Vector3(humanSpot.nx, humanSpot.ny, humanSpot.nz).normalize();
      const spotTangent = new THREE.Vector3(1, 0, 0).cross(spotNormal);
      if (spotTangent.lengthSq() < 0.01) spotTangent.set(0, 0, 1).cross(spotNormal);
      spotTangent.normalize();

      const placeOnLand = (charGroup, offset) => {
        const dir = spotNormal.clone().addScaledVector(spotTangent, offset).normalize();
        const elev = getEarthElevation(dir.x, dir.y, dir.z);
        const rSurf = 3.12 + Math.max(0, elev - 0.50) * 0.42;
        charGroup.position.copy(dir.clone().multiplyScalar(rSurf));
        charGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      };

      const adamOnEarth = createRealisticCharacter({ archetype: 'male', scale: 0.42, robeColor: '#e9edc9' });
      placeOnLand(adamOnEarth.group, -0.075);
      const eveOnEarth = createRealisticCharacter({ archetype: 'female', scale: 0.4, robeColor: '#faedcd', gender: 'female', hasLongHair: true });
      placeOnLand(eveOnEarth.group, 0.075);
      earthGroup.add(adamOnEarth.group, eveOnEarth.group);

      // Jehová y Miguel (Adán) uno al lado del otro sobre el puente celestial (sin pilares detrás)
      const jehovah = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#fffdf5',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 0.25,
        scale: 1.25,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: true
      });
      jehovah.group.position.set(-1.15, 0.16, 6.2);
      jehovah.group.lookAt(0, 0.16, -1);
      jehovah.head.rotation.x = -0.22;

      const michael = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#e0ecff',
        skinColor: '#e5b38c',
        hairColor: '#5c3d2e',
        sashColor: '#a8dadc',
        emissive: '#90e0ef',
        emissiveIntensity: 0.18,
        scale: 1.18,
        isSpirit: true
      });
      michael.group.position.set(1.15, 0.16, 6.2);
      michael.group.lookAt(0, 0.16, -1);
      michael.head.rotation.x = -0.22;
      root.add(jehovah.group, michael.group);

      let currentDay = 0;
      const applyDay = (dayIdx) => {
        currentDay = dayIdx;
        oceanLayer.visible = dayIdx === 1;
        cloudLayer.visible = dayIdx >= 1;
        landLayer.visible = dayIdx >= 2;
        miniForest.visible = dayIdx >= 2;
        sunGroup.visible = dayIdx >= 3;
        moon.visible = dayIdx >= 3;
        starsField.visible = dayIdx >= 3;
        creaturesGroup.visible = dayIdx >= 4;
        adamOnEarth.group.visible = dayIdx >= 5;
        eveOnEarth.group.visible = dayIdx >= 5;

        day1Light.intensity = dayIdx === 0 ? 2.5 : 0;
        atmoMat.uniforms.uColor.value.set(dayIdx === 0 ? '#fde68a' : '#38bdf8');
        atmoMat.uniforms.uStrength.value = dayIdx === 0 ? 0.38 : 0.60;
      };

      subSteps = [
        { title: '1. Luz y Tinieblas', desc: 'Jehová y Miguel organizan la luz y la separan de las tinieblas (haz clic en el planeta o elige un día).' },
        { title: '2. Cielos y Aguas', desc: 'Se forma la expansión atmosférica y se separan las aguas sobre la tierra.' },
        { title: '3. Tierra Seca y Vegetación', desc: 'Aparecen los continentes, montañas, hierba verde, plantas y árboles frutales.' },
        { title: '4. Sol, Luna y Estrellas', desc: 'Se colocan las lumbreras en el firmamento para alumbrar la tierra y señalar las estaciones y días.' },
        { title: '5. Peces, Aves y Animales', desc: 'Los mares y la tierra se llenan de peces, aves volando y toda criatura viviente.' },
        { title: '6. El Hombre y la Mujer', desc: 'Dios crea a Adán y a Eva a Su propia imagen para cuidar la tierra y comenzar la familia humana.' }
      ];
      setSubStep = applyDay;
      applyDay(0);

      animatables.push((t) => {
        creationTime.value = t;
        earthGroup.rotation.y = t * 0.22;
        cloudLayer.rotation.y = t * 0.3;
        creationMotes.rotation.y = -t * 0.14;
        jehovah.rightArm.shoulder.rotation.x = -1.05 + Math.sin(t * 1.4) * 0.12;
        michael.leftArm.shoulder.rotation.x = -0.85 + Math.cos(t * 1.4) * 0.12;

        // Día 1: luz orbital alrededor del planeta separando la luz de las tinieblas
        if (currentDay === 0) {
          const lightWave = 0.5 + 0.5 * Math.sin(t * 1.05);
          day1Light.intensity = 0.6 + lightWave * 3.8;
          day1Light.position.set(Math.cos(t * 0.7) * 7, 5, Math.sin(t * 0.7) * 7);
        }

        // Día 4+: órbita suave de la Luna, pulso de corona solar y parpadeo de estrellas
        if (currentDay >= 3) {
          moon.position.set(Math.cos(t * 0.35) * -7.2, 5.4 + Math.sin(t * 0.5) * 0.4, Math.sin(t * 0.35) * -4.2 - 1);
          sunCorona.scale.setScalar(1.0 + Math.sin(t * 2.2) * 0.06);
          starsMat.opacity = 0.72 + Math.sin(t * 1.8) * 0.18;
        }

        // Día 5+: aves volando y peces nadando alrededor del planeta
        if (currentDay >= 4) {
          creationBirds.forEach((b) => {
            const a = b.userData.angle + t * 0.55;
            const r = b.userData.radius;
            b.position.set(
              Math.cos(a) * Math.cos(b.userData.lat) * r,
              Math.sin(b.userData.lat) * r,
              Math.sin(a) * Math.cos(b.userData.lat) * r
            );
            b.lookAt(0, 0, 0);
            const flap = Math.sin(t * 9 + b.userData.angle) * 0.5;
            b.userData.wL.rotation.z = flap;
            b.userData.wR.rotation.z = -flap;
          });
          creationFish.forEach((f) => {
            const { baseDir, phase } = f.userData;
            const swim = Math.sin(t * 1.4 + phase) * 0.08;
            const p = baseDir.clone();
            p.x += swim * -baseDir.z;
            p.z += swim * baseDir.x;
            p.normalize().multiplyScalar(3.15);
            f.position.copy(p);
          });
        }
      });
      break;
    }

    case 'fall': {
      // Jardín de Edén procedural realista: terreno fBm, río/cascada GLSL, god rays Fresnel, helechos, juncos, nenúfares y luciérnagas
      const edenEnv = buildProceduralEdenEnvironment();
      root.add(edenEnv.group);
      animatables.push((t) => edenEnv.update(t));

      // Sendero orgánico de piedras hasta el umbral del Edén (z = -4.5 a z = +21.5)
      const stoneMat = new THREE.MeshStandardMaterial({ map: getStoneTexture('#9c8872', '#6e5d4b'), roughness: 0.9 });
      for (let i = 0; i < 26; i++) {
        const z = -4.5 + i * 1.02;
        const x = Math.sin(z * 0.45) * 0.55;
        const y = getEdenTerrainHeight(x, z);
        const step = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.09, 12), stoneMat);
        step.position.set(x, y + 0.04, z);
        step.receiveShadow = true;
        root.add(step);
      }

      // Árbol de la Ciencia del Bien y del Mal (izquierda) y Árbol de la Vida (derecha), anclados al terreno
      const knowledgeTree = createOrganicTree({
        trunkColor: '#3d2817',
        foliageColor: '#2d6a4f',
        fruitColor: '#e63946',
        scale: 1.48,
        timeUniform: edenEnv.timeUniform,
        variant: 'knowledge'
      });
      knowledgeTree.position.set(-2.6, getEdenTerrainHeight(-2.6, -2.8), -2.8);

      // Serpiente enroscada en el Árbol de la Ciencia del Bien y del Mal
      const serpentGroup = new THREE.Group();
      const serpentMat = new THREE.MeshStandardMaterial({
        color: '#2b5839',
        emissive: '#132a1c',
        emissiveIntensity: 0.2,
        roughness: 0.32,
        metalness: 0.25
      });
      const serpentCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.28, 0.55, 0.12),
        new THREE.Vector3(-0.24, 1.05, 0.24),
        new THREE.Vector3(-0.22, 1.55, -0.18),
        new THREE.Vector3(0.26, 2.05, -0.12),
        new THREE.Vector3(0.38, 2.38, 0.45),
        new THREE.Vector3(0.55, 2.28, 0.85)
      ]);
      const serpentGeo = new THREE.TubeGeometry(serpentCurve, 44, 0.055, 10, false);
      const sPos = serpentGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const py = sPos.getY(i);
        const taper = py < 0.7 ? 0.65 : py > 2.2 ? 0.78 : 1.0;
        const center = serpentCurve.getPointAt(THREE.MathUtils.clamp((py - 0.55) / 1.9, 0, 1));
        sPos.setX(i, center.x + (sPos.getX(i) - center.x) * taper);
        sPos.setZ(i, center.z + (sPos.getZ(i) - center.z) * taper);
      }
      serpentGeo.computeVertexNormals();
      const serpentBody = new THREE.Mesh(serpentGeo, serpentMat);
      serpentBody.castShadow = true;

      const serpentHead = new THREE.Group();
      serpentHead.position.set(0.58, 2.27, 0.92);
      const sSkull = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), serpentMat);
      sSkull.scale.set(0.85, 0.7, 1.35);
      const sEyeMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', emissive: '#f59e0b', emissiveIntensity: 0.7 });
      [-1, 1].forEach((side) => {
        const sEye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), sEyeMat);
        sEye.position.set(side * 0.045, 0.025, 0.05);
        serpentHead.add(sEye);
      });
      serpentHead.add(sSkull);
      serpentGroup.add(serpentBody, serpentHead);
      knowledgeTree.add(serpentGroup);

      const lifeTree = createOrganicTree({
        trunkColor: '#6b5344',
        foliageColor: '#74c69d',
        fruitColor: '#fef08a',
        scale: 1.58,
        timeUniform: edenEnv.timeUniform,
        variant: 'life'
      });
      lifeTree.position.set(3.4, getEdenTerrainHeight(3.4, -3.5), -3.5);
      const lifeLight = new THREE.PointLight('#fef3c7', 1.6, 11, 2);
      lifeLight.position.set(0, 3.1, 0);
      lifeTree.add(lifeLight);

      const bgTrees = [
        { x: 7.5, z: 2.0, col: '#2d6a4f', sc: 1.25 },
        { x: -9.5, z: -3.5, col: '#52b788', sc: 1.15 },
        { x: 8.8, z: -6.5, col: '#3a7d44', sc: 1.35 },
        { x: -10.5, z: 4.5, col: '#4a8b4e', sc: 1.20 },
        { x: 5.8, z: -9.5, col: '#2d6a4f', sc: 1.30 },
        { x: -4.2, z: -8.8, col: '#40916c', sc: 1.18 }
      ].map(({ x, z, col, sc }) => {
        const tr = createOrganicTree({ foliageColor: col, scale: sc, timeUniform: edenEnv.timeUniform });
        tr.position.set(x, getEdenTerrainHeight(x, z), z);
        return tr;
      });
      root.add(knowledgeTree, lifeTree, ...bgTrees);

      // Umbral de piedra hacia la vida mortal al final del sendero (z = 11.2)
      const gateGroup = new THREE.Group();
      const gateZ = 11.2;
      const gateX = Math.sin(gateZ * 0.45) * 0.55;
      gateGroup.position.set(gateX, getEdenTerrainHeight(gateX, gateZ), gateZ);
      const gateStoneMat = new THREE.MeshStandardMaterial({ map: getStoneTexture('#8c7b6b', '#5c5045'), roughness: 0.85 });
      const gateGoldMat = new THREE.MeshStandardMaterial({ color: '#d4a373', emissive: '#f59e0b', emissiveIntensity: 0.25, roughness: 0.4 });
      [-1.75, 1.75].forEach((gx) => {
        const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 3.6, 10), gateStoneMat);
        pil.position.set(gx, 1.8, 0);
        pil.castShadow = true;
        pil.receiveShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.76), gateStoneMat);
        cap.position.set(gx, 3.65, 0);
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), gateGoldMat);
        lantern.position.set(gx, 3.92, 0);
        gateGroup.add(pil, cap, lantern);
      });
      const gateArch = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.18, 10, 28, Math.PI), gateStoneMat);
      gateArch.position.set(0, 3.6, 0);
      gateArch.castShadow = true;
      gateGroup.add(gateArch);
      root.add(gateGroup);

      // Flores detalladas (tallo, centro y 5 pétalos) ancladas al terreno
      const flowerColors = ['#ffb703', '#fb8500', '#ffafcc', '#fde4cf', '#e0aaff'];
      const stemMat = new THREE.MeshStandardMaterial({ color: '#386641', roughness: 0.8 });
      const centerMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 });
      const petalMats = flowerColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }));
      for (let i = 0; i < 34; i++) {
        const fx = Math.sin(i * 7.3) * 9.5;
        const fz = Math.cos(i * 5.1) * 8.5;
        const distStream = Math.abs(fx - (-5.8 + Math.sin(fz * 0.25) * 1.15 - Math.max(0, -fz - 2) * 0.22));
        const pathDist = Math.abs(fx - Math.sin(fz * 0.45) * 0.55);
        if (distStream < 2.2 || (fz > -4.5 && fz < 12 && pathDist < 1.25)) continue;

        const fy = getEdenTerrainHeight(fx, fz);
        const fGroup = new THREE.Group();
        fGroup.position.set(fx, fy, fz);
        const h = 0.22 + (i % 3) * 0.06;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, h, 5), stemMat);
        stem.position.y = h * 0.5;
        const head = new THREE.Group();
        head.position.y = h;
        head.rotation.x = 0.15;
        const center = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), centerMat);
        head.add(center);
        const pMat = petalMats[i % petalMats.length];
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), pMat);
          petal.scale.set(1.2, 0.35, 0.8);
          petal.position.set(Math.cos(ang) * 0.055, 0, Math.sin(ang) * 0.055);
          petal.rotation.y = -ang;
          head.add(petal);
        }
        fGroup.add(stem, head);
        root.add(fGroup);
      }

      // Animales realistas en el Jardín de Edén: Ciervo con astas, Cordero lanudo, Conejos, León, Tigre y Cebra
      const makeDeer = () => {
        const d = new THREE.Group();
        const fur = new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.78 });
        const belly = new THREE.MeshStandardMaterial({ color: '#ede0d4', roughness: 0.85 });
        const dark = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.4 });
        const antlerMat = new THREE.MeshStandardMaterial({ color: '#d5bdaf', roughness: 0.7 });

        const torso = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), fur);
        torso.scale.set(0.78, 0.82, 1.55);
        torso.position.y = 0.72;
        const chest = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), belly);
        chest.position.set(0, 0.7, 0.34);

        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.5, 12), fur);
        neck.position.set(0, 1.0, 0.42);
        neck.rotation.x = 0.42;

        const headGroup = new THREE.Group();
        headGroup.position.set(0, 1.24, 0.56);
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), fur);
        skull.scale.set(0.85, 0.9, 1.2);
        const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 0.18, 10), fur);
        snout.rotation.x = Math.PI / 2;
        snout.position.set(0, -0.02, 0.16);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), dark);
        nose.position.set(0, -0.01, 0.25);

        [-1, 1].forEach((side) => {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), dark);
          eye.position.set(side * 0.09, 0.03, 0.07);
          const ear = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 8), fur);
          ear.position.set(side * 0.11, 0.1, -0.03);
          ear.rotation.z = side * -0.5;
          const antler = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.34, 6), antlerMat);
          antler.position.set(side * 0.07, 0.22, -0.02);
          antler.rotation.z = side * -0.25;
          const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.16, 6), antlerMat);
          branch.position.set(side * 0.12, 0.28, 0.04);
          branch.rotation.set(0.5, 0, side * -0.6);
          headGroup.add(eye, ear, antler, branch);
        });
        headGroup.add(skull, snout, nose);

        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), belly);
        tail.position.set(0, 0.78, -0.5);
        tail.rotation.x = -0.8;

        [
          [-0.14, 0.32],
          [0.14, 0.32],
          [-0.14, -0.32],
          [0.14, -0.32]
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.032, 0.62, 10), fur);
          leg.position.set(lx, 0.31, lz);
          const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.05, 8), dark);
          hoof.position.set(lx, 0.025, lz);
          d.add(leg, hoof);
        });

        d.add(torso, chest, neck, headGroup, tail);
        d.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        d.userData.head = headGroup;
        return d;
      };

      const deer = makeDeer();
      deer.position.set(4.8, getEdenTerrainHeight(4.8, 2.2), 2.2);
      deer.rotation.y = -0.8;
      root.add(deer);

      const makeLamb = () => {
        const l = new THREE.Group();
        const wool = new THREE.MeshStandardMaterial({ color: '#f8f9fa', roughness: 0.95 });
        const faceMat = new THREE.MeshStandardMaterial({ color: '#d5bdaf', roughness: 0.75 });
        const dark = new THREE.MeshStandardMaterial({ color: '#2b2d42' });

        [
          [0, 0.42, 0, 0.24],
          [0.08, 0.45, 0.12, 0.18],
          [-0.08, 0.45, -0.1, 0.19],
          [0, 0.48, -0.14, 0.17]
        ].forEach(([wx, wy, wz, wr]) => {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(wr, 12, 12), wool);
          puff.position.set(wx, wy, wz);
          l.add(puff);
        });

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), faceMat);
        head.scale.set(0.85, 0.95, 1.2);
        head.position.set(0, 0.56, 0.28);
        [-1, 1].forEach((side) => {
          const ear = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), faceMat);
          ear.scale.set(1.4, 0.5, 0.6);
          ear.position.set(side * 0.12, 0.58, 0.24);
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), dark);
          eye.position.set(side * 0.06, 0.58, 0.37);
          l.add(ear, eye);
        });
        [
          [-0.09, 0.12],
          [0.09, 0.12],
          [-0.09, -0.12],
          [0.09, -0.12]
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.28, 8), faceMat);
          leg.position.set(lx, 0.14, lz);
          l.add(leg);
        });
        l.add(head);
        l.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        return l;
      };

      const lamb = makeLamb();
      lamb.position.set(2.4, getEdenTerrainHeight(2.4, -0.8), -0.8);
      lamb.rotation.y = 0.6;
      root.add(lamb);

      const makeRabbit = () => {
        const r = new THREE.Group();
        const fur = new THREE.MeshStandardMaterial({ color: '#e5e5e5', roughness: 0.85 });
        const pink = new THREE.MeshStandardMaterial({ color: '#f4acb7', roughness: 0.6 });
        const dark = new THREE.MeshStandardMaterial({ color: '#1f2937' });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), fur);
        body.scale.set(0.88, 0.85, 1.25);
        body.position.y = 0.16;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 14), fur);
        head.position.set(0, 0.29, 0.17);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), pink);
        nose.position.set(0, 0.28, 0.28);
        const tail = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), fur);
        tail.position.set(0, 0.14, -0.2);
        [-1, 1].forEach((side) => {
          const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.2, 8), fur);
          ear.position.set(side * 0.045, 0.44, 0.14);
          ear.rotation.z = side * -0.15;
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), dark);
          eye.position.set(side * 0.06, 0.31, 0.25);
          r.add(ear, eye);
        });
        r.add(body, head, nose, tail);
        r.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        return r;
      };

      const rabbit1 = makeRabbit();
      rabbit1.position.set(-2.2, getEdenTerrainHeight(-2.2, 3.2), 3.2);
      const rabbit2 = makeRabbit();
      rabbit2.position.set(2.5, getEdenTerrainHeight(2.5, 4.4), 4.4);

      const lion = makeLion();
      lion.position.set(4.6, getEdenTerrainHeight(4.6, 5.2), 5.2);
      lion.rotation.y = -0.9;

      const tiger = makeTiger();
      tiger.position.set(-2.3, getEdenTerrainHeight(-2.3, 0.6), 0.6);
      tiger.rotation.y = 0.75;

      const zebra = makeZebra();
      zebra.position.set(6.4, getEdenTerrainHeight(6.4, -1.2), -1.2);
      zebra.rotation.y = -1.15;

      root.add(rabbit1, rabbit2, lion, tiger, zebra);

      // Aves con alas orgánicas ahusadas y cola en abanico
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(0.18, 0.08, 0.36, 0.02);
      wingShape.quadraticCurveTo(0.20, -0.06, 0, -0.08);
      wingShape.closePath();
      const wingGeoR = new THREE.ShapeGeometry(wingShape, 6);
      wingGeoR.rotateX(-Math.PI / 2);
      const wingGeoL = wingGeoR.clone();
      wingGeoL.scale(-1, 1, 1);

      const birds = [];
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Group();
        const bMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#f8fafc' : '#fde68a',
          emissive: '#ffe8a3',
          emissiveIntensity: 0.18,
          side: THREE.DoubleSide
        });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), bMat);
        body.scale.set(0.8, 0.75, 1.85);
        const tailFan = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), bMat);
        tailFan.rotation.x = -Math.PI / 2;
        tailFan.scale.set(1.4, 1, 0.25);
        tailFan.position.z = -0.16;
        const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 6), new THREE.MeshStandardMaterial({ color: '#ffb703' }));
        beak.rotation.x = Math.PI / 2;
        beak.position.z = 0.14;
        const wingL = new THREE.Mesh(wingGeoL, bMat);
        wingL.position.x = -0.03;
        const wingR = new THREE.Mesh(wingGeoR, bMat);
        wingR.position.x = 0.03;
        b.add(body, tailFan, beak, wingL, wingR);
        b.userData = { wingL, wingR, angle: (i / 5) * Math.PI * 2, radius: 4.8 + i * 0.75, y: 5.0 + (i % 3) * 0.7 };
        root.add(b);
        birds.push(b);
      }

      // Mariposas animadas cerca de las flores y el claro
      const butterflies = [];
      const bfColors = ['#fbbf24', '#f472b6', '#60a5fa', '#fb923c'];
      for (let i = 0; i < 6; i++) {
        const bf = new THREE.Group();
        const wMat = new THREE.MeshStandardMaterial({
          color: bfColors[i % bfColors.length],
          emissive: bfColors[i % bfColors.length],
          emissiveIntensity: 0.25,
          side: THREE.DoubleSide
        });
        const wL = new THREE.Mesh(new THREE.CircleGeometry(0.055, 6), wMat);
        wL.rotation.x = -Math.PI / 2;
        wL.position.x = -0.03;
        const wR = new THREE.Mesh(new THREE.CircleGeometry(0.055, 6), wMat);
        wR.rotation.x = -Math.PI / 2;
        wR.position.x = 0.03;
        bf.add(wL, wR);
        bf.userData = {
          wL, wR,
          cx: (i % 2 === 0 ? -1 : 1) * (1.8 + (i % 3) * 1.1),
          cz: -1.0 + i * 1.3,
          phase: i * 1.3
        };
        root.add(bf);
        butterflies.push(bf);
      }

      // Adán y Eva + fruto prohibido compartido en mano de Eva durante la escena de elección
      const adam = createRealisticCharacter({ robeColor: '#e9edc9', hairColor: '#4a3525', scale: 1.06 });
      const eve = createRealisticCharacter({
        robeColor: '#faedcd',
        hairColor: '#5c3d2e',
        scale: 1.0,
        gender: 'female',
        hasLongHair: true
      });
      const heldFruit = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        new THREE.MeshStandardMaterial({ color: '#e63946', emissive: '#e63946', emissiveIntensity: 0.5, roughness: 0.25 })
      );
      heldFruit.position.set(0, -0.58, 0.06);
      heldFruit.visible = false;
      eve.rightArm.shoulder.add(heldFruit);
      root.add(adam.group, eve.group);

      animatables.push((t) => {
        // Ciclo narrativo de 20s:
        // 0-5s: caminan juntos hacia el Árbol de la Ciencia; 5-10s: contemplan y toman el fruto;
        // 10-16s: avanzan juntos por el sendero hacia el umbral de la mortalidad; 16-20s: regresan suavemente
        const cycle = t % 20.0;
        let ax = -0.65, az = -1.2, ex = 0.65, ez = -1.2;
        let aDir = 0, eDir = 0;
        let isWalking = false;
        let reachFruit = 0;

        if (cycle < 5.0) {
          const p = THREE.MathUtils.smoothstep(cycle, 0.0, 5.0);
          ax = THREE.MathUtils.lerp(-0.6, -1.65, p);
          az = THREE.MathUtils.lerp(2.2, -1.25, p);
          ex = THREE.MathUtils.lerp(0.6, -0.85, p);
          ez = THREE.MathUtils.lerp(2.2, -1.45, p);
          aDir = Math.PI + 0.35;
          eDir = Math.PI + 0.45;
          isWalking = cycle > 0.3 && cycle < 4.7;
        } else if (cycle < 10.0) {
          ax = -1.65;
          az = -1.25;
          ex = -0.85;
          ez = -1.45;
          aDir = Math.PI + 0.35;
          eDir = Math.PI + 0.48;
          isWalking = false;
          reachFruit = THREE.MathUtils.smoothstep(cycle, 5.2, 6.8) * (1 - THREE.MathUtils.smoothstep(cycle, 9.0, 10.0));
        } else if (cycle < 16.0) {
          const p = THREE.MathUtils.smoothstep(cycle, 10.0, 16.0);
          ax = THREE.MathUtils.lerp(-1.65, -0.58, p);
          az = THREE.MathUtils.lerp(-1.25, 5.2, p);
          ex = THREE.MathUtils.lerp(-0.85, 0.58, p);
          ez = THREE.MathUtils.lerp(-1.45, 5.2, p);
          aDir = 0;
          eDir = 0;
          isWalking = cycle > 10.3 && cycle < 15.7;
        } else {
          const p = THREE.MathUtils.smoothstep(cycle, 16.0, 20.0);
          ax = THREE.MathUtils.lerp(-0.58, -0.6, p);
          az = THREE.MathUtils.lerp(5.2, 2.2, p);
          ex = THREE.MathUtils.lerp(0.58, 0.6, p);
          ez = THREE.MathUtils.lerp(5.2, 2.2, p);
          aDir = Math.PI;
          eDir = Math.PI;
          isWalking = cycle > 16.3 && cycle < 19.7;
        }

        const yAdam = getEdenTerrainHeight(ax, az);
        const yEve = getEdenTerrainHeight(ex, ez);
        adam.group.position.set(ax, yAdam, az);
        eve.group.position.set(ex, yEve, ez);
        adam.group.rotation.y = aDir;
        eve.group.rotation.y = eDir;

        const armSwing = isWalking ? Math.sin(t * 2.4) * 0.24 : 0;
        const legSwing = isWalking ? Math.sin(t * 2.4) * 0.22 : 0;
        adam.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(adam.leftArm.shoulder.rotation.x, armSwing, 0.12);
        adam.rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(adam.rightArm.shoulder.rotation.x, -armSwing, 0.12);
        eve.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(eve.leftArm.shoulder.rotation.x, -armSwing, 0.12);

        const eveReachAngle = reachFruit > 0.05 ? -reachFruit * 1.15 : armSwing;
        eve.rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(eve.rightArm.shoulder.rotation.x, eveReachAngle, 0.12);
        heldFruit.visible = reachFruit > 0.35;

        adam.leftLeg.legPivot.rotation.x = THREE.MathUtils.lerp(adam.leftLeg.legPivot.rotation.x, -legSwing, 0.12);
        adam.rightLeg.legPivot.rotation.x = THREE.MathUtils.lerp(adam.rightLeg.legPivot.rotation.x, legSwing, 0.12);
        eve.leftLeg.legPivot.rotation.x = THREE.MathUtils.lerp(eve.leftLeg.legPivot.rotation.x, legSwing, 0.12);
        eve.rightLeg.legPivot.rotation.x = THREE.MathUtils.lerp(eve.rightLeg.legPivot.rotation.x, -legSwing, 0.12);

        if (!isWalking) {
          adam.head.rotation.y = Math.sin(t * 0.8) * 0.16;
          eve.head.rotation.y = -Math.sin(t * 0.8) * 0.16;
        } else {
          adam.head.rotation.y = THREE.MathUtils.lerp(adam.head.rotation.y, 0, 0.1);
          eve.head.rotation.y = THREE.MathUtils.lerp(eve.head.rotation.y, 0, 0.1);
        }

        // Balanceo sutil de la serpiente en el Árbol de la Ciencia
        serpentHead.rotation.y = Math.sin(t * 1.4) * 0.22;
        serpentHead.position.y = 2.27 + Math.sin(t * 1.9) * 0.03;

        // Pulso suave de la luz del Árbol de la Vida
        lifeLight.intensity = 1.45 + Math.sin(t * 1.6) * 0.25;

        // Conejos: saltos anclados al terreno
        const r1Cycle = t % 4.2;
        const r1Hop = r1Cycle < 1.4 ? Math.abs(Math.sin(r1Cycle * Math.PI * 2.15)) * 0.12 : 0;
        const r1Step = r1Cycle < 1.4 ? (r1Cycle / 1.4) * 0.35 : 0.35 * (1 - (r1Cycle - 1.4) / 2.8);
        const r1x = -2.2 + r1Step;
        const r1z = 3.2 + Math.sin(t * 0.3) * 0.25;
        rabbit1.position.set(r1x, getEdenTerrainHeight(r1x, r1z) + r1Hop, r1z);
        rabbit1.rotation.y = r1Cycle < 1.4 ? 0.8 : 0.8 + Math.sin(t * 4) * 0.08;

        const r2Cycle = (t + 2.0) % 4.6;
        const r2Hop = r2Cycle < 1.2 ? Math.abs(Math.sin(r2Cycle * Math.PI * 2.0)) * 0.10 : 0;
        const r2z = 4.4 + (r2Cycle < 1.2 ? r2Cycle * 0.22 : 0.26 * (1 - (r2Cycle - 1.2) / 3.4));
        rabbit2.position.set(2.5, getEdenTerrainHeight(2.5, r2z) + r2Hop, r2z);
        rabbit2.rotation.y = -0.6 + Math.sin(t * 1.1) * 0.15;

        deer.rotation.y = -0.8 + Math.sin(t * 0.7) * 0.15;
        if (deer.userData.head) {
          deer.userData.head.rotation.x = Math.sin(t * 1.4) * 0.12;
        }
        lamb.rotation.y = 0.6 + Math.cos(t * 0.9) * 0.12;

        if (lion.userData.head) {
          lion.userData.head.rotation.y = Math.sin(t * 0.6) * 0.18;
          lion.userData.head.rotation.x = Math.sin(t * 1.1) * 0.06;
        }
        if (tiger.userData.head) {
          tiger.userData.head.rotation.y = Math.cos(t * 0.75) * 0.2;
        }
        if (zebra.userData.head) {
          zebra.userData.head.rotation.x = 0.15 + Math.sin(t * 1.3) * 0.16;
          zebra.userData.head.rotation.y = Math.sin(t * 0.5) * 0.12;
        }

        birds.forEach((b) => {
          const a = b.userData.angle + t * 0.45;
          b.position.set(Math.cos(a) * b.userData.radius, b.userData.y, Math.sin(a) * b.userData.radius);
          b.rotation.y = -a;
          const flap = Math.sin(t * 8 + b.userData.angle) * 0.52;
          b.userData.wingL.rotation.z = flap;
          b.userData.wingR.rotation.z = -flap;
        });

        butterflies.forEach((bf) => {
          const p = t * 1.7 + bf.userData.phase;
          const bx = bf.userData.cx + Math.cos(p * 0.6) * 0.75;
          const bz = bf.userData.cz + Math.sin(p * 0.8) * 0.75;
          const by = getEdenTerrainHeight(bx, bz) + 0.65 + Math.sin(p * 1.9) * 0.22;
          bf.position.set(bx, by, bz);
          bf.rotation.y = -p * 0.6;
          const f = Math.sin(t * 16 + bf.userData.phase) * 0.85;
          bf.userData.wL.rotation.z = f;
          bf.userData.wR.rotation.z = -f;
        });
      });
      break;
    }

    case 'veil': {
      // Escena orgánica y viva del Velo + portal arquitectónico de Blender (sin piso plano para ver la Tierra)
      loadStageGLB('models/stage_veil.glb', root, (stageClone) => {
        stageClone.traverse((obj) => {
          if (obj.name && obj.name.includes('VeilFloor')) {
            obj.visible = false;
          }
        });
      });

      const veilTime = { value: 0 };

      const preGlow = new THREE.PointLight('#ffe89c', 3.5, 24);
      preGlow.position.set(0, 8, -2);
      root.add(preGlow);

      // Haz de luz Fresnel descendente desde el Santuario Preterrenal hacia la Tierra
      const veilBeamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: veilTime,
          uTopCol: { value: new THREE.Color('#fef08a') },
          uBotCol: { value: new THREE.Color('#a8dadc') }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uTopCol;
          uniform vec3 uBotCol;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
            float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
            float shimmer = 0.85 + 0.15 * sin(vUv.x * 12.0 + uTime * 0.9);
            vec3 col = mix(uBotCol, uTopCol, vUv.y);
            gl_FragColor = vec4(col, edge * vFade * shimmer * 0.18);
          }
        `
      });
      const veilBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 3.6, 9.5, 24, 1, true), veilBeamMat);
      veilBeam.position.set(0, 3.6, -0.2);
      veilBeam.rotation.x = 0.45;
      root.add(veilBeam);

      // Santuario Celestial Preterrenal arriba
      const premortalTop = new THREE.Group();
      premortalTop.position.set(0, 6.8, -2.5);
      loadStageGLB('models/stage_premortal.glb', premortalTop, (clone) => {
        clone.scale.setScalar(0.28);
      });
      root.add(premortalTop);

      // Espíritus despidiendo al alma desde el reino preterrenal
      [-1.4, 1.4].forEach((sx, idx) => {
        const companion = createRealisticCharacter({
          archetype: idx === 0 ? 'female' : 'male',
          robeColor: '#e2ecff',
          skinColor: '#eab696',
          hairColor: idx === 0 ? '#5c3d2e' : '#3b281c',
          emissive: '#ffd97d',
          emissiveIntensity: 0.16,
          scale: 0.72,
          gender: idx === 0 ? 'female' : 'male',
          hasLongHair: idx === 0,
          isSpirit: true
        });
        companion.group.position.set(sx, 6.82, -2.9);
        companion.group.lookAt(0, 6.82, 0);
        companion.rightArm.shoulder.rotation.x = -1.2;
        root.add(companion.group);
      });

      // Velo del Olvido: vórtice de anillos translúcidos y cortina GLSL en espiral
      const veilRings = [];
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(4.2 - i * 0.55, 0.10, 16, 64),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? '#a8dadc' : '#ffe89c',
            transparent: true,
            opacity: 0.48 - i * 0.06
          })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 3.0 + (i - 1.5) * 0.25, 0);
        root.add(ring);
        veilRings.push(ring);
      }

      const veilMistMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: veilTime,
          uPulse: { value: 0.0 }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uPulse;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float ang = atan(p.y, p.x);
            float spiral = 0.5 + 0.5 * sin(ang * 5.0 + r * 9.0 - uTime * 2.2);
            float ripple = 0.5 + 0.5 * sin(r * 14.0 - uTime * 3.0);
            float fade = (1.0 - smoothstep(0.45, 1.0, r)) * smoothstep(0.0, 0.15, r);
            vec3 c1 = vec3(0.66, 0.85, 0.86);
            vec3 c2 = vec3(1.0, 0.92, 0.65);
            vec3 col = mix(c1, c2, spiral * 0.55 + uPulse * 0.4);
            float alpha = fade * (0.20 + 0.22 * spiral + 0.14 * ripple + uPulse * 0.25);
            gl_FragColor = vec4(col, alpha);
          }
        `
      });
      const veilMist = new THREE.Mesh(new THREE.CircleGeometry(4.6, 48), veilMistMat);
      veilMist.rotation.x = Math.PI / 2;
      veilMist.position.set(0, 3.0, 0);
      root.add(veilMist);

      // Partículas estelares girando en el velo
      const vCount = 320;
      const vPos = new Float32Array(vCount * 3);
      for (let i = 0; i < vCount; i++) {
        const r = 1.0 + ((i * 3.7) % 4.6);
        const a = (i * 2.39996) % (Math.PI * 2);
        vPos[i * 3] = Math.cos(a) * r;
        vPos[i * 3 + 1] = 2.3 + ((i * 1.13) % 1.5);
        vPos[i * 3 + 2] = Math.sin(a) * r;
      }
      const vGeo = new THREE.BufferGeometry();
      vGeo.setAttribute('position', new THREE.BufferAttribute(vPos, 3));
      const vParticles = new THREE.Points(
        vGeo,
        new THREE.PointsMaterial({ color: '#e0fbfc', size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(vParticles);

      // Planeta Tierra orgánico abajo recibiendo al espíritu + atmósfera Fresnel
      const earthBelow = new THREE.Mesh(
        new THREE.SphereGeometry(4.8, 48, 48),
        new THREE.MeshStandardMaterial({ map: getEarthTexture(), roughness: 0.35, metalness: 0.1 })
      );
      earthBelow.position.set(0, -4.8, 2.2);
      earthBelow.receiveShadow = true;

      const earthAtmo = new THREE.Mesh(
        new THREE.SphereGeometry(5.12, 48, 48),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color('#38bdf8') } },
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float rim = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 3.0);
              gl_FragColor = vec4(uColor, rim * 0.55);
            }
          `
        })
      );
      earthAtmo.position.copy(earthBelow.position);
      root.add(earthBelow, earthAtmo);

      const soul = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#fffdf5',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        emissive: '#ffd97d',
        emissiveIntensity: 0.32,
        scale: 0.95,
        isSpirit: true
      });
      root.add(soul.group);

      animatables.push((t) => {
        veilTime.value = t;
        earthBelow.rotation.y = t * 0.18;
        vParticles.rotation.y = t * 0.35;
        veilRings.forEach((r, idx) => {
          r.rotation.z = t * (0.25 + idx * 0.1);
        });

        // Ciclo: 0..1.5s en Vida Preterrenal -> 1.5..6.5s descendiendo por el Velo -> 6.5..8.5s llegando a la Tierra
        const cycle = t % 8.5;
        let y = 6.85;
        let z = -2.5;
        if (cycle < 1.5) {
          y = 6.85;
          z = -2.5;
        } else if (cycle < 6.5) {
          const p = THREE.MathUtils.smoothstep(cycle, 1.5, 6.5);
          y = 6.85 - p * 6.85;
          z = -2.5 + p * 4.7;
        } else {
          y = 0.0;
          z = 2.2;
        }
        soul.group.position.set(0, y, z);

        // Pulso luminoso cuando el alma cruza el Velo (y ≈ 3.0)
        const distVeil = Math.abs(y - 3.0);
        veilMistMat.uniforms.uPulse.value = Math.max(0, 1.0 - distVeil / 1.4);

        const descending = cycle >= 1.5 && cycle < 6.5;
        soul.leftArm.shoulder.rotation.x = descending ? -0.35 + Math.sin(t * 3) * 0.18 : 0;
        soul.rightArm.shoulder.rotation.x = descending ? -0.35 - Math.sin(t * 3) * 0.18 : 0;
      });
      break;
    }

    case 'mortal': {
      // Vida Terrenal ambientada por etapas con patio y pórtico de Blender
      loadStageGLB('models/stage_mortal.glb', root);

      const mortalTime = { value: 0 };

      // Shader GLSL compartido para agua serena (pila bautismal y espejo de agua del templo)
      const makeCalmWaterMat = (deepHex = '#0369a1', shallowHex = '#38bdf8') =>
        new THREE.ShaderMaterial({
          transparent: true,
          uniforms: {
            uTime: mortalTime,
            uDeep: { value: new THREE.Color(deepHex) },
            uShallow: { value: new THREE.Color(shallowHex) }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uDeep;
            uniform vec3 uShallow;
            varying vec2 vUv;
            varying vec3 vWorldPos;
            void main() {
              float r1 = sin(vWorldPos.x * 6.0 + uTime * 1.8) * cos(vWorldPos.z * 6.5 - uTime * 1.5);
              float r2 = sin((vWorldPos.x + vWorldPos.z) * 9.0 - uTime * 2.2);
              float rip = 0.5 + 0.25 * (r1 + r2);
              vec3 col = mix(uDeep, uShallow, clamp(rip, 0.0, 1.0));
              float spec = pow(max(0.0, rip), 5.0) * 0.45;
              col += vec3(0.95, 0.98, 1.0) * spec;
              gl_FragColor = vec4(col, 0.88);
            }
          `
        });

      // Shader GLSL de rayo de luz Fresnel suave (sin bordes duros)
      const makeSoftBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.16) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: mortalTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.8);
              float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 12.0 + uTime * 0.8);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 20, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      // 1. Arrepentimiento: bosque sereno con árboles orgánicos, roca musgosa, flores y luz cálida Fresnel
      const repentGroup = new THREE.Group();
      repentGroup.position.set(-9.5, 0, 1);
      const rMossPad = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 3.1, 0.1, 24),
        new THREE.MeshStandardMaterial({ color: '#3b6e34', map: getGrassTexture(), roughness: 0.92 })
      );
      rMossPad.position.y = 0.05;
      rMossPad.receiveShadow = true;

      const rTree1 = createOrganicTree({ foliageColor: '#2d6a4f', scale: 1.05, timeUniform: mortalTime });
      rTree1.position.set(-1.7, 0.08, -1.4);
      const rTree2 = createOrganicTree({ foliageColor: '#40916c', scale: 0.88, timeUniform: mortalTime });
      rTree2.position.set(1.6, 0.08, -1.6);

      const rRockGeo = new THREE.IcosahedronGeometry(0.95, 2);
      const rRockPos = rRockGeo.attributes.position;
      for (let i = 0; i < rRockPos.count; i++) {
        const vx = rRockPos.getX(i);
        const vy = rRockPos.getY(i);
        const vz = rRockPos.getZ(i);
        const n = 0.82 + 0.28 * Math.sin(vx * 3.1 + vz * 2.7) * Math.cos(vy * 3.5);
        rRockPos.setXYZ(i, vx * n * 1.35, vy * n * 0.62, vz * n * 1.1);
      }
      rRockGeo.computeVertexNormals();
      const rRock = new THREE.Mesh(
        rRockGeo,
        new THREE.MeshStandardMaterial({ map: getStoneTexture('#6c757d', '#495057'), roughness: 0.9 })
      );
      rRock.position.set(0, 0.28, -1.05);
      rRock.castShadow = true;
      rRock.receiveShadow = true;

      // Flores silvestres alrededor de la roca
      const rFlowerMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.5 });
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const rad = 1.35 + (i % 2) * 0.45;
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), rFlowerMat);
        fl.position.set(Math.cos(ang) * rad, 0.14, Math.sin(ang) * rad * 0.85 - 0.3);
        repentGroup.add(fl);
      }

      const repentFig = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#cbd5e1',
        skinColor: '#e5b38c',
        hairColor: '#3b281c',
        emissiveIntensity: 0.04,
        scale: 1.0
      });
      poseKneelPray(repentFig);
      repentFig.group.position.set(0, 0.08, 0.05);

      const repentLight = new THREE.PointLight('#ffe89c', 1.4, 8, 2);
      repentLight.position.set(0, 3.2, 0);

      // Partículas suaves de paz ascendiendo en oración
      const rpCount = 45;
      const rpPos = new Float32Array(rpCount * 3);
      for (let i = 0; i < rpCount; i++) {
        const a = (i / rpCount) * Math.PI * 2;
        const rad = 0.4 + (i % 5) * 0.25;
        rpPos[i * 3] = Math.cos(a) * rad;
        rpPos[i * 3 + 1] = 0.3 + (i / rpCount) * 3.8;
        rpPos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const rpGeo = new THREE.BufferGeometry();
      rpGeo.setAttribute('position', new THREE.BufferAttribute(rpPos, 3));
      const repentMotes = new THREE.Points(
        rpGeo,
        new THREE.PointsMaterial({ color: '#fef3c7', size: 0.075, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
      );

      repentGroup.add(
        rMossPad,
        rTree1,
        rTree2,
        rRock,
        repentFig.group,
        repentLight,
        repentMotes,
        makeSoftBeam(0, 4.0, 0, 0.65, 1.75, 8.0, '#ffe89c', 0.16)
      );
      root.add(repentGroup);

      // 2. Bautismo por inmersión: bautisterio de mármol con escalones, borde moldurado, arco y agua GLSL
      const bapGroup = new THREE.Group();
      bapGroup.position.set(-3.2, 0, -1);
      const marbleLightMat = new THREE.MeshStandardMaterial({ map: getMarbleTexture('#f8f9fa', '#cbd5e1'), roughness: 0.22 });
      const marbleBaseMat = new THREE.MeshStandardMaterial({ map: getMarbleTexture('#e9ecef', '#cbd5e1'), roughness: 0.25 });
      const bapGoldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.28, metalness: 0.8 });

      const bapPad = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.25, 0.16, 32), marbleBaseMat);
      bapPad.position.y = 0.08;
      bapPad.receiveShadow = true;

      // Escalones frontales hacia la pila
      [0, 1].forEach((s) => {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.4 - s * 0.15, 0.14, 0.45), marbleLightMat);
        step.position.set(0, 0.22 + s * 0.14, 1.72 - s * 0.3);
        step.receiveShadow = true;
        bapGroup.add(step);
      });

      const font = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 0.82, 28), marbleLightMat);
      font.position.y = 0.45;
      font.castShadow = true;
      font.receiveShadow = true;

      const fontRim = new THREE.Mesh(new THREE.TorusGeometry(1.74, 0.09, 10, 32), marbleLightMat);
      fontRim.rotation.x = Math.PI / 2;
      fontRim.position.y = 0.86;

      const fontGoldTrim = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.03, 8, 32), bapGoldMat);
      fontGoldTrim.rotation.x = Math.PI / 2;
      fontGoldTrim.position.y = 0.62;

      const water = new THREE.Mesh(new THREE.CircleGeometry(1.62, 32), makeCalmWaterMat('#0284c7', '#67e8f9'));
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.85;

      [-2.15, 2.15].forEach((px) => {
        const col = createPillar(4.1, 0.21, '#f8f9fa', '#e2e8f0');
        col.position.set(px, 0.16, -1.65);
        bapGroup.add(col);
      });
      // Dintel / arco superior del bautisterio
      const bapArch = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 10, 28, Math.PI), marbleLightMat);
      bapArch.position.set(0, 4.2, -1.65);
      bapGroup.add(bapArch);

      const baptizer = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8fafc',
        skinColor: '#eab696',
        hairColor: '#3b281c',
        emissiveIntensity: 0.04,
        scale: 0.96
      });
      baptizer.group.position.set(0.24, 0.28, -0.22);
      baptizer.group.rotation.y = 0;
      baptizer.rightArm.shoulder.rotation.set(0, 0, -1.55);
      baptizer.rightArm.elbow.rotation.set(0, 0, 1.55);
      baptizer.leftArm.shoulder.rotation.set(-0.95, 0, -0.25);
      baptizer.leftArm.elbow.rotation.x = -0.35;

      const candidate = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8fafc',
        skinColor: '#e5b38c',
        hairColor: '#4a3525',
        emissiveIntensity: 0.04,
        scale: 0.93
      });
      candidate.group.position.set(-0.22, 0.25, 0.14);
      candidate.group.rotation.y = Math.PI * 0.32;
      candidate.leftArm.shoulder.rotation.set(-0.85, 0, -0.25);
      candidate.leftArm.elbow.rotation.x = -0.55;
      candidate.rightArm.shoulder.rotation.set(-1.35, 0, 0.32);
      candidate.rightArm.elbow.rotation.x = -1.55;
      bapGroup.add(bapPad, font, fontRim, fontGoldTrim, water, baptizer.group, candidate.group);
      root.add(bapGroup);

      // 3. Don del Espíritu Santo: salón de capilla con alfombra, silla real tapizada, mesa sacramental y símbolo del Espíritu
      const confirmGroup = new THREE.Group();
      confirmGroup.position.set(3.4, 0, 0.5);
      const chapelRug = new THREE.Mesh(
        new THREE.CylinderGeometry(2.65, 2.65, 0.08, 32),
        new THREE.MeshStandardMaterial({ color: '#5c2626', roughness: 0.88 })
      );
      chapelRug.position.y = 0.04;
      chapelRug.receiveShadow = true;
      const rugBorder = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.045, 8, 36),
        new THREE.MeshStandardMaterial({ color: '#d4af37', roughness: 0.45, metalness: 0.5 })
      );
      rugBorder.rotation.x = Math.PI / 2;
      rugBorder.position.y = 0.08;

      // Silla de capilla tallada (patas de madera, asiento y respaldo tapizado)
      const woodMat = new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.55 });
      const velvetMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.8 });
      const chairGroup = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.54), velvetMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.52, 0.08), velvetMat);
      back.position.set(0, 0.74, -0.23);
      back.castShadow = true;
      [[-0.23, -0.22], [0.23, -0.22], [-0.23, 0.22], [0.23, 0.22]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.44, 6), woodMat);
        leg.position.set(lx, 0.22, lz);
        chairGroup.add(leg);
      });
      chairGroup.add(seat, back);

      // Pequeño púlpito / mesa lateral con escrituras
      const pulpit = new THREE.Group();
      pulpit.position.set(1.55, 0.08, -1.15);
      pulpit.rotation.y = -0.35;
      const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.02, 0.42), woodMat);
      pBody.position.y = 0.51;
      pBody.castShadow = true;
      const pTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.52), woodMat);
      pTop.position.y = 1.04;
      pTop.rotation.x = 0.12;
      const scriptureBook = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.05, 0.22),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 })
      );
      scriptureBook.position.set(0, 1.09, 0);
      scriptureBook.rotation.x = 0.12;
      pulpit.add(pBody, pTop, scriptureBook);

      const seated = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8fafc',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        emissiveIntensity: 0.04,
        scale: 0.95
      });
      poseSit(seated);
      seated.group.position.set(0, 0.1, 0);

      const elder1 = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#1e293b',
        skinColor: '#e5b38c',
        hairColor: '#2c1e16',
        emissiveIntensity: 0.03,
        scale: 1.0
      });
      elder1.group.position.set(-0.42, 0, -0.46);
      elder1.group.lookAt(0, 0, 0);
      elder1.rightArm.shoulder.rotation.set(-1.78, 0, 0.20);
      elder1.rightArm.elbow.rotation.x = 0.35;
      elder1.leftArm.shoulder.rotation.set(-1.78, 0, -0.20);
      elder1.leftArm.elbow.rotation.x = 0.35;

      const elder2 = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#1e293b',
        skinColor: '#d49a6a',
        hairColor: '#3b281c',
        emissiveIntensity: 0.03,
        scale: 1.0
      });
      elder2.group.position.set(0.42, 0, -0.46);
      elder2.group.lookAt(0, 0, 0);
      elder2.leftArm.shoulder.rotation.set(-1.78, 0, -0.20);
      elder2.leftArm.elbow.rotation.x = 0.35;
      elder2.rightArm.shoulder.rotation.set(-1.78, 0, 0.20);
      elder2.rightArm.elbow.rotation.x = 0.35;

      // Paloma blanca luminosa y haz suave simbolizando el don del Espíritu Santo
      const doveGroup = new THREE.Group();
      doveGroup.position.set(0, 2.75, 0);
      const doveMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#bae6fd',
        emissiveIntensity: 0.65,
        roughness: 0.3,
        side: THREE.DoubleSide
      });
      const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), doveMat);
      dBody.scale.set(0.8, 0.75, 1.8);
      const dWingShape = new THREE.Shape();
      dWingShape.moveTo(0, 0);
      dWingShape.quadraticCurveTo(0.22, 0.12, 0.42, 0.02);
      dWingShape.quadraticCurveTo(0.22, -0.06, 0, -0.08);
      dWingShape.closePath();
      const dWingRGeo = new THREE.ShapeGeometry(dWingShape, 6);
      dWingRGeo.rotateX(-Math.PI / 2);
      const dWingLGeo = dWingRGeo.clone();
      dWingLGeo.scale(-1, 1, 1);
      const dWingL = new THREE.Mesh(dWingLGeo, doveMat);
      dWingL.position.x = -0.04;
      const dWingR = new THREE.Mesh(dWingRGeo, doveMat);
      dWingR.position.x = 0.04;
      doveGroup.add(dBody, dWingL, dWingR);

      const spiritLight = new THREE.PointLight('#bae6fd', 1.25, 7, 2);
      spiritLight.position.set(0, 2.9, 0);

      confirmGroup.add(
        chapelRug,
        rugBorder,
        chairGroup,
        pulpit,
        seated.group,
        elder1.group,
        elder2.group,
        doveGroup,
        spiritLight,
        makeSoftBeam(0, 2.6, 0, 0.35, 1.15, 4.2, '#e0f2fe', 0.13)
      );
      root.add(confirmGroup);

      // 4. Familia entrando al Templo: arquitectura escalonada, ventanales iluminados, ángel Moroni, espejo de agua y jardines
      const templeGroup = new THREE.Group();
      templeGroup.position.set(10.0, 0, -2.5);
      const tMat = new THREE.MeshStandardMaterial({
        color: '#f1f5f9',
        map: getMarbleTexture('#f8fafc', '#cbd5e1'),
        emissive: '#ffd97d',
        emissiveIntensity: 0.04,
        roughness: 0.35
      });
      const tWinMat = new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        emissive: '#fbbf24',
        emissiveIntensity: 0.75,
        roughness: 0.2
      });
      const tGoldMat = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#f59e0b',
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.88
      });

      // Podio escalonado del templo
      const tPlinth1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 3.8), tMat);
      tPlinth1.position.y = 0.11;
      tPlinth1.receiveShadow = true;
      const tPlinth2 = new THREE.Mesh(new THREE.BoxGeometry(4.75, 0.22, 3.35), tMat);
      tPlinth2.position.y = 0.33;
      tPlinth2.receiveShadow = true;

      const tBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.7, 3.0), tMat);
      tBase.position.y = 1.78;
      tBase.castShadow = true;
      tBase.receiveShadow = true;

      // Cornisa superior
      const tCornice = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.24, 3.25), tMat);
      tCornice.position.y = 3.2;

      // Pilastras y ventanales arqueados en la fachada
      [-1.75, -0.95, 0.95, 1.75].forEach((px) => {
        const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.75, 3.12), tMat);
        pilaster.position.set(px, 1.78, 0);
        templeGroup.add(pilaster);
      });
      [-1.35, 1.35].forEach((wx) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 3.06), tWinMat);
        win.position.set(wx, 1.85, 0);
        templeGroup.add(win);
      });

      // Puertas dobles con marco dorado e iluminación cálida
      const tDoorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.65, 0.16), tGoldMat);
      tDoorFrame.position.set(0, 1.25, 1.5);
      const tDoor = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 1.52, 0.18),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.45 })
      );
      tDoor.position.set(0, 1.2, 1.51);

      // Torre escalonada en 2 cuerpos + aguja esbelta + Ángel Moroni dorado
      const tTower1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.9, 1.35), tMat);
      tTower1.position.y = 4.25;
      tTower1.castShadow = true;
      const tTowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 1.4), tWinMat);
      tTowerWin.position.y = 4.3;
      const tTower2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.95), tMat);
      tTower2.position.y = 5.85;
      tTower2.castShadow = true;
      const tSpire = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.0, 4), tMat);
      tSpire.position.y = 7.5;
      tSpire.rotation.y = Math.PI / 4;

      // Estatua dorada de Moroni en la cima
      const moroni = new THREE.Group();
      moroni.position.y = 8.68;
      const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), tGoldMat);
      const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), tGoldMat);
      mHead.position.y = 0.2;
      const mTrumpet = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.24, 6), tGoldMat);
      mTrumpet.rotation.x = Math.PI / 2.2;
      mTrumpet.position.set(0, 0.18, 0.15);
      moroni.add(mBody, mHead, mTrumpet);

      const templeLight = new THREE.PointLight('#fef3c7', 1.5, 12, 2);
      templeLight.position.set(0, 3.2, 2.5);

      const walkway = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.08, 5.5),
        new THREE.MeshStandardMaterial({ map: getStoneTexture('#cbd5e1', '#94a3b8') })
      );
      walkway.position.set(0, 0.04, 3.9);
      walkway.receiveShadow = true;

      // Espejo de agua reflectante frente al templo y cipreses
      const poolBorder = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.14, 3.8),
        new THREE.MeshStandardMaterial({ map: getMarbleTexture('#e2e8f0', '#94a3b8'), roughness: 0.35 })
      );
      poolBorder.position.set(-1.95, 0.07, 4.2);
      const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 3.55), makeCalmWaterMat('#0ea5e9', '#bae6fd'));
      poolWater.rotation.x = -Math.PI / 2;
      poolWater.position.set(-1.95, 0.15, 4.2);

      const poolBorderR = poolBorder.clone();
      poolBorderR.position.x = 1.95;
      const poolWaterR = poolWater.clone();
      poolWaterR.position.x = 1.95;

      [-3.1, 3.1].forEach((tx) => {
        const tree = createOrganicTree({ foliageColor: '#2d6a4f', scale: 0.95, timeUniform: mortalTime });
        tree.position.set(tx, 0, 1.8);
        templeGroup.add(tree);
      });

      const dad = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8f9fa',
        skinColor: '#eab696',
        hairColor: '#3b281c',
        emissiveIntensity: 0.04,
        scale: 1.0
      });
      const mom = createRealisticCharacter({
        archetype: 'female',
        robeColor: '#f8f9fa',
        skinColor: '#f1c29b',
        hairColor: '#5c3d2e',
        emissiveIntensity: 0.04,
        scale: 0.96,
        gender: 'female',
        hasLongHair: true
      });
      const child = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8f9fa',
        skinColor: '#f1c29b',
        hairColor: '#4a3525',
        emissiveIntensity: 0.04,
        scale: 0.65
      });
      templeGroup.add(
        tPlinth1,
        tPlinth2,
        tBase,
        tCornice,
        tDoorFrame,
        tDoor,
        tTower1,
        tTowerWin,
        tTower2,
        tSpire,
        moroni,
        templeLight,
        walkway,
        poolBorder,
        poolWater,
        poolBorderR,
        poolWaterR,
        dad.group,
        mom.group,
        child.group
      );
      root.add(templeGroup);

      // Indicadores visuales de flujo entre las 4 etapas de la Vida Terrenal
      root.add(
        createStageFlowIndicators([
          [-9.5, 1.0],
          [-3.2, -1.0],
          [3.4, 0.5],
          [10.0, -2.5]
        ])
      );

      subSteps = [
        { title: '1. Arrepentimiento', desc: 'En un momento de quietud, la persona se arrodilla en oración para arrepentirse y volverse a Dios.' },
        { title: '2. Bautismo por Inmersión', desc: 'En el bautisterio, realiza el convenio sagrado del bautismo por alguien con la autoridad del sacerdocio.' },
        { title: '3. Don del Espíritu Santo', desc: 'Recibe la confirmación y el don del Espíritu Santo mediante imposición de manos.' },
        { title: '4. Familia en el Templo', desc: 'La familia camina junta por los jardines hacia la Casa del Señor para hacer convenios eternos.' }
      ];
      setSubStep = (idx) => {
        repentGroup.scale.setScalar(idx === 0 ? 1.1 : 1);
        bapGroup.scale.setScalar(idx === 1 ? 1.1 : 1);
        confirmGroup.scale.setScalar(idx === 2 ? 1.1 : 1);
        templeGroup.scale.setScalar(idx === 3 ? 1.08 : 1);
      };

      animatables.push((t) => {
        mortalTime.value = t;

        // Oración: respiración y movimiento sutil de cabeza + partículas de paz
        repentFig.head.rotation.x = 0.25 + Math.sin(t * 1.1) * 0.05;
        repentMotes.rotation.y = t * 0.25;
        repentMotes.position.y = Math.sin(t * 0.9) * 0.15;

        // Paloma del Espíritu Santo: aleteo suave y flotación serena
        doveGroup.position.y = 2.75 + Math.sin(t * 1.8) * 0.08;
        const dFlap = Math.sin(t * 6.5) * 0.35;
        dWingL.rotation.z = dFlap;
        dWingR.rotation.z = -dFlap;

        // Familia caminando hacia el templo por el sendero
        const cycle = t % 7.0;
        const walking = cycle < 5.0;
        const p = walking ? THREE.MathUtils.smoothstep(cycle, 0.0, 5.0) : 1.0;
        const z = 5.8 - p * 3.5;

        dad.group.position.set(-0.52, 0.08, z);
        mom.group.position.set(0.52, 0.08, z);
        child.group.position.set(0, 0.08, z + 0.32);
        dad.group.rotation.y = Math.PI;
        mom.group.rotation.y = Math.PI;
        child.group.rotation.y = Math.PI;

        const swing = walking && cycle > 0.2 && cycle < 4.8 ? Math.sin(t * 2.6) * 0.26 : 0;
        [dad, mom, child].forEach((person, idx) => {
          const phase = idx === 1 ? -swing : swing;
          person.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(person.leftArm.shoulder.rotation.x, phase, 0.14);
          person.rightArm.shoulder.rotation.x = THREE.MathUtils.lerp(person.rightArm.shoulder.rotation.x, -phase, 0.14);
          person.leftLeg.legPivot.rotation.x = THREE.MathUtils.lerp(person.leftLeg.legPivot.rotation.x, -phase, 0.14);
          person.rightLeg.legPivot.rotation.x = THREE.MathUtils.lerp(person.rightLeg.legPivot.rotation.x, phase, 0.14);
        });
      });
      break;
    }

    case 'atonement': {
      // Línea temporal de la Expiación con escenario de piedra de Jerusalén de Blender
      loadStageGLB('models/stage_atonement.glb', root);

      const atonementTime = { value: 0 };

      // Helper para haces de luz volumétricos Fresnel suaves
      const makeAtoneBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.16) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: atonementTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
              float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 12.0 + uTime * 0.8);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 22, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      // 1. Getsemaní: huerto de olivos antiguos, roca de oración, Jesús orando y ángel confortador (Lucas 22:43)
      const geth = new THREE.Group();
      geth.position.set(-10.5, 0, 1);
      const gethGrass = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8, 3.1, 0.1, 24),
        new THREE.MeshStandardMaterial({ color: '#334e32', map: getGrassTexture(), roughness: 0.92 })
      );
      gethGrass.position.y = 0.05;
      gethGrass.receiveShadow = true;

      const olive1 = createOrganicTree({ trunkColor: '#4a3525', foliageColor: '#4f6d4a', scale: 1.15, timeUniform: atonementTime, variant: 'knowledge' });
      olive1.position.set(-1.35, 0.08, -1.55);
      const olive2 = createOrganicTree({ trunkColor: '#4a3525', foliageColor: '#3f5a3c', scale: 0.92, timeUniform: atonementTime, variant: 'knowledge' });
      olive2.position.set(1.55, 0.08, -1.75);

      const gRockGeo = new THREE.IcosahedronGeometry(0.82, 2);
      const gRockPos = gRockGeo.attributes.position;
      for (let i = 0; i < gRockPos.count; i++) {
        const vx = gRockPos.getX(i), vy = gRockPos.getY(i), vz = gRockPos.getZ(i);
        const n = 0.84 + 0.25 * Math.sin(vx * 3.5 + vz * 2.4);
        gRockPos.setXYZ(i, vx * n * 1.25, vy * n * 0.62, vz * n * 1.05);
      }
      gRockGeo.computeVertexNormals();
      const gRock = new THREE.Mesh(gRockGeo, new THREE.MeshStandardMaterial({ map: getStoneTexture('#6c757d', '#495057'), roughness: 0.9 }));
      gRock.position.set(0.15, 0.28, -0.95);
      gRock.castShadow = true;
      gRock.receiveShadow = true;

      const jesusPray = createRealisticCharacter({ archetype: 'jesus', robeColor: '#f8f9fa', scale: 1.0, hasBeard: true, hasLongHair: true });
      poseKneelPray(jesusPray);
      jesusPray.group.position.set(0, 0.08, 0.05);

      const comfortAngel = createRealisticCharacter({
        archetype: 'angel',
        robeColor: '#fffbeb',
        sashColor: '#fde68a',
        emissive: '#fef08a',
        emissiveIntensity: 0.25,
        scale: 0.78,
        hasWings: true,
        isSpirit: true
      });
      comfortAngel.group.position.set(-0.95, 2.35, -0.35);
      comfortAngel.group.lookAt(0, 0.6, 0.05);
      comfortAngel.rightArm.shoulder.rotation.x = -0.85;
      comfortAngel.leftArm.shoulder.rotation.x = -0.65;

      const gethLight = new THREE.PointLight('#ffe89c', 1.4, 9, 2);
      gethLight.position.set(-0.4, 3.2, -0.2);

      geth.add(
        gethGrass,
        olive1,
        olive2,
        gRock,
        jesusPray.group,
        comfortAngel.group,
        gethLight,
        makeAtoneBeam(-0.3, 4.2, -0.1, 0.75, 2.0, 8.2, '#ffe89c', 0.16)
      );
      root.add(geth);

      // 2. Juicio ante Pilato: estrado escalonado con columnas romanas, Pilato, Jesús, Barrabás y multitud
      const trial = new THREE.Group();
      trial.position.set(-3.8, 0, -0.5);
      const stoneTrialMat = new THREE.MeshStandardMaterial({ map: getStoneTexture('#cbd5e1', '#94a3b8'), roughness: 0.7 });
      const daisStep = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 1.9), stoneTrialMat);
      daisStep.position.set(0, 0.1, -1.15);
      daisStep.receiveShadow = true;
      const dais = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.35, 1.45), stoneTrialMat);
      dais.position.set(0, 0.35, -1.25);
      dais.receiveShadow = true;

      // Columnas romanas y estandarte carmesí detrás de Pilato
      [-1.15, 1.15].forEach((px) => {
        const col = createPillar(3.6, 0.18, '#e2e8f0', '#cbd5e1');
        col.position.set(px, 0.52, -1.75);
        trial.add(col);
      });
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 1.3, 0.04),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 })
      );
      banner.position.set(0, 2.8, -1.75);
      const bannerTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.08, 0.06),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7, roughness: 0.3 })
      );
      bannerTrim.position.set(0, 3.45, -1.75);
      trial.add(daisStep, dais, banner, bannerTrim);

      const pilate = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#7f1d1d',
        sashColor: '#ffd97d',
        skinColor: '#eab696',
        hairColor: '#3b281c',
        scale: 1.05
      });
      pilate.group.position.set(0, 0.52, -1.25);
      pilate.rightArm.shoulder.rotation.set(-0.9, 0, -0.35);

      const jesusTrial = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#f8f9fa',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        scale: 1.0,
        hasBeard: true,
        hasLongHair: true
      });
      jesusTrial.group.position.set(-0.85, 0, 0.35);
      jesusTrial.group.lookAt(0, 0, 2.2);

      const barabbas = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#5c4033',
        skinColor: '#d49a6a',
        hairColor: '#1f1614',
        scale: 1.02,
        hasBeard: true
      });
      barabbas.group.position.set(0.85, 0, 0.35);
      barabbas.group.lookAt(0, 0, 2.2);

      trial.add(pilate.group, jesusTrial.group, barabbas.group);

      const crowdColors = ['#78350f', '#475569', '#6b705c', '#582f0e', '#334155'];
      const trialCrowd = [];
      [
        [-1.6, 2.0], [-0.8, 2.25], [0, 2.35], [0.85, 2.2], [1.65, 2.0]
      ].forEach(([cx, cz], idx) => {
        const isWoman = idx === 1 || idx === 3;
        const citizen = createRealisticCharacter({
          archetype: isWoman ? 'female' : 'male',
          robeColor: crowdColors[idx],
          skinColor: '#e5b38c',
          hairColor: '#2c1e16',
          scale: isWoman ? 0.92 : 0.96,
          gender: isWoman ? 'female' : 'male',
          hasLongHair: isWoman
        });
        citizen.group.position.set(cx, 0, cz);
        citizen.group.lookAt(0, 0, -1.0);
        citizen.rightArm.shoulder.rotation.x = -1.6 + (idx % 2) * 0.25;
        trial.add(citizen.group);
        trialCrowd.push(citizen);
      });
      root.add(trial);

      // 3. Crucifixión: colina rocosa del Gólgota, cruz con placa INRI, haz Fresnel y discípulos orando
      const crux = new THREE.Group();
      crux.position.set(3.8, 0, -0.5);

      const golgothaGeo = new THREE.IcosahedronGeometry(1.75, 2);
      const goPos = golgothaGeo.attributes.position;
      for (let i = 0; i < goPos.count; i++) {
        const vx = goPos.getX(i), vy = goPos.getY(i), vz = goPos.getZ(i);
        const n = 0.85 + 0.22 * Math.sin(vx * 2.5 + vz * 2.8);
        goPos.setXYZ(i, vx * n * 1.25, Math.max(-0.1, vy * 0.42), vz * n * 1.05);
      }
      golgothaGeo.computeVertexNormals();
      const golgotha = new THREE.Mesh(
        golgothaGeo,
        new THREE.MeshStandardMaterial({ map: getStoneTexture('#57534e', '#44403c'), roughness: 0.92 })
      );
      golgotha.position.set(0, 0.08, -0.1);
      golgotha.receiveShadow = true;

      const woodMat = new THREE.MeshStandardMaterial({ color: '#4a3222', roughness: 0.9 });
      const vBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.9, 0.26), woodMat);
      vBeam.position.y = 2.65;
      vBeam.castShadow = true;
      const hBeam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 0.24), woodMat);
      hBeam.position.y = 3.95;
      hBeam.castShadow = true;
      const inriPlaque = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.22, 0.06),
        new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.7 })
      );
      inriPlaque.position.set(0, 4.55, 0.14);

      const jesusCross = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#f1f5f9',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        scale: 0.95,
        hasBeard: true,
        hasLongHair: true
      });
      jesusCross.group.position.set(0, 2.25, 0.22);
      jesusCross.leftArm.shoulder.rotation.z = 1.45;
      jesusCross.rightArm.shoulder.rotation.z = -1.45;

      const kneelerSpecs = [
        { x: -1.15, z: 1.45, gender: 'female', robe: '#475569' },
        { x: 0.0, z: 1.7, gender: 'female', robe: '#6d597a' },
        { x: 1.15, z: 1.45, gender: 'male', robe: '#5c4033' }
      ];
      kneelerSpecs.forEach((k) => {
        const person = createRealisticCharacter({
          archetype: k.gender === 'female' ? 'female' : 'male',
          robeColor: k.robe,
          skinColor: '#e5b38c',
          hairColor: '#3b281c',
          scale: k.gender === 'female' ? 0.93 : 0.98,
          gender: k.gender,
          hasLongHair: k.gender === 'female'
        });
        poseKneelPray(person);
        person.group.position.set(k.x, 0, k.z);
        person.group.lookAt(0, 0, 0);
        crux.add(person.group);
      });

      crux.add(
        golgotha,
        vBeam,
        hBeam,
        inriPlaque,
        jesusCross.group,
        makeAtoneBeam(0, 4.6, 0, 0.85, 2.3, 8.6, '#fde68a', 0.12)
      );
      root.add(crux);

      // 4. Tumba vacía y Resurrección: sepulcro tallado con piedra rodada, luz interior, halo de gloria y partículas
      const resGroup = new THREE.Group();
      resGroup.position.set(10.5, 0, 1);
      const tombStoneMat = new THREE.MeshStandardMaterial({ map: getStoneTexture('#adb5bd', '#64748b'), roughness: 0.86 });

      const tomb = new THREE.Mesh(
        new THREE.SphereGeometry(2.05, 22, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        tombStoneMat
      );
      tomb.scale.set(1.1, 1.0, 0.95);
      tomb.position.set(0, 0, -1.25);
      tomb.castShadow = true;
      tomb.receiveShadow = true;

      // Marco de entrada del sepulcro y luz interior radiante
      const tombFrame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 0.35), tombStoneMat);
      tombFrame.position.set(0, 0.82, 0.55);
      const tombLight = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 1.38),
        new THREE.MeshBasicMaterial({ color: '#fef3c7' })
      );
      tombLight.position.set(0, 0.72, 0.74);

      // Piedra circular rodada a un lado de la entrada
      const rolledStone = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.28, 22), tombStoneMat);
      rolledStone.rotation.x = Math.PI / 2;
      rolledStone.rotation.z = -0.35;
      rolledStone.position.set(-1.35, 0.82, 0.65);
      rolledStone.castShadow = true;

      const saviorRisen = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 0.26,
        scale: 1.12,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: true
      });
      saviorRisen.group.position.set(0, 0, 1.65);
      saviorRisen.leftArm.shoulder.rotation.set(-0.4, 0, 0.65);
      saviorRisen.rightArm.shoulder.rotation.set(-0.4, 0, -0.65);

      const risenHalo = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.045, 10, 48),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.72 })
      );
      risenHalo.position.set(0, 1.45, 1.25);

      const risenLight = new THREE.PointLight('#fef08a', 2.2, 11, 2);
      risenLight.position.set(0, 2.2, 1.6);

      // Partículas doradas ascendentes de victoria sobre la muerte
      const rMoteCount = 60;
      const rMotePos = new Float32Array(rMoteCount * 3);
      for (let i = 0; i < rMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 0.5 + (i % 6) * 0.28;
        rMotePos[i * 3] = Math.cos(a) * rad;
        rMotePos[i * 3 + 1] = 0.3 + (i / rMoteCount) * 3.8;
        rMotePos[i * 3 + 2] = 1.4 + Math.sin(a) * rad;
      }
      const rMoteGeo = new THREE.BufferGeometry();
      rMoteGeo.setAttribute('position', new THREE.BufferAttribute(rMotePos, 3));
      const risenMotes = new THREE.Points(
        rMoteGeo,
        new THREE.PointsMaterial({ color: '#fef3c7', size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );

      resGroup.add(
        tomb,
        tombFrame,
        tombLight,
        rolledStone,
        risenHalo,
        risenLight,
        risenMotes,
        saviorRisen.group,
        makeAtoneBeam(0, 4.5, 1.65, 1.0, 2.6, 9.0, '#fff3b0', 0.20)
      );
      root.add(resGroup);

      // Indicadores visuales de flujo entre las 4 etapas de la Expiación
      root.add(
        createStageFlowIndicators([
          [-10.5, 1.0],
          [-3.8, -0.5],
          [3.8, -0.5],
          [10.5, 1.0]
        ])
      );

      subSteps = [
        { title: '1. Getsemaní', desc: 'Jesucristo ora en agonía en el huerto de Getsemaní, tomando sobre Sí nuestros pecados y dolores.' },
        { title: '2. Juicio ante Pilato', desc: 'Pilato presenta a Jesús y a Barrabás ante la multitud del pueblo judío.' },
        { title: '3. Crucifixión', desc: 'Entrega Su vida voluntariamente en la cruz del Gólgota mientras Sus seres cercanos oran al pie.' },
        { title: '4. Resurrección', desc: 'Al tercer día sale glorioso de la tumba vacía, venciendo la muerte para siempre.' }
      ];
      setSubStep = (idx) => {
        [geth, trial, crux, resGroup].forEach((grp, i) => {
          grp.scale.setScalar(i === idx ? 1.15 : 0.95);
        });
      };

      animatables.push((t) => {
        atonementTime.value = t;
        jesusPray.head.rotation.x = 0.25 + Math.sin(t * 1.1) * 0.05;
        comfortAngel.group.position.y = 2.35 + Math.sin(t * 1.6) * 0.10;
        pilate.rightArm.shoulder.rotation.x = -0.9 + Math.sin(t * 1.2) * 0.10;
        trialCrowd.forEach((c, idx) => {
          c.rightArm.shoulder.rotation.x = -1.55 + Math.sin(t * 2.2 + idx) * 0.15;
        });
        risenHalo.rotation.z = t * 0.22;
        risenMotes.rotation.y = t * 0.25;
        risenMotes.position.y = Math.sin(t * 0.9) * 0.15;
        risenLight.intensity = 2.0 + Math.sin(t * 1.8) * 0.35;
      });
      break;
    }

    case 'spirit-paradise': {
      // Paraíso Espiritual:
      // Vista 0 (por defecto): Jardín vivo con fuente GLSL, árboles orgánicos con viento, flores, bancos tallados, mariposas y espíritus felices.
      // Vista 1 (al dar clic en un personaje): Escenario tipo Vida Preterrenal con Dios (izq) + Visión de la vida terrenal (der) + Letrero "Paraíso Espiritual" para volver.
      loadStageGLB('models/stage_spirit-paradise.glb', root);

      const paradiseTime = { value: 0 };

      // Helper para haces de luz volumétricos Fresnel suaves
      const makeParadiseBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.14) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: paradiseTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
              float vFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 12.0 + uTime * 0.7);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 22, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      // Helper para sincronizar clic 3D con los botones y la descripción de la barra inferior
      const activateSubStep = (idx) => {
        const btns = document.querySelectorAll('#substeps-buttons .timeline-item');
        if (btns[idx]) {
          btns[idx].click();
        } else {
          setSubStep(idx);
        }
      };

      const makeSignMesh = (label, bgColor, width = 2.8) => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 144;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 512, 144);
        ctx.strokeStyle = '#ffd97d';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, 496, 128);
        ctx.fillStyle = '#fff8dc';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 256, 74);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        return new THREE.Mesh(
          new THREE.BoxGeometry(width, 0.78, 0.12),
          new THREE.MeshStandardMaterial({ map: tex, emissive: '#fff3b0', emissiveMap: tex, emissiveIntensity: 0.25 })
        );
      };

      // --- VISTA 0: JARDÍN DEL PARAÍSO ESPIRITUAL ---
      const gardenGroup = new THREE.Group();
      root.add(gardenGroup);

      // Fuente cristalina central con borde moldurado, agua GLSL concéntrica y chorros de agua
      const pMarbleMat = new THREE.MeshStandardMaterial({ map: getMarbleTexture('#f8fafc', '#cbd5e1'), roughness: 0.22 });
      const fountainPool = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.30, 32), pMarbleMat);
      fountainPool.position.set(0, 0.15, -1.2);
      fountainPool.receiveShadow = true;
      const fountainRim = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.085, 10, 36), pMarbleMat);
      fountainRim.rotation.x = Math.PI / 2;
      fountainRim.position.set(0, 0.30, -1.2);

      const fountainWaterMat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { uTime: paradiseTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float r = length((vUv - 0.5) * 2.0);
            float ripple = 0.5 + 0.5 * sin(r * 22.0 - uTime * 3.2);
            vec3 deep = vec3(0.02, 0.45, 0.75);
            vec3 light = vec3(0.55, 0.90, 1.0);
            vec3 col = mix(deep, light, ripple * 0.65 + 0.25);
            float foam = smoothstep(0.86, 0.98, ripple) * 0.35;
            gl_FragColor = vec4(col + foam, 0.88);
          }
        `
      });
      const fountainWater = new THREE.Mesh(new THREE.CircleGeometry(2.22, 36), fountainWaterMat);
      fountainWater.rotation.x = -Math.PI / 2;
      fountainWater.position.set(0, 0.30, -1.2);

      const fountainPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.40, 1.4, 16), pMarbleMat);
      fountainPillar.position.set(0, 0.74, -1.2);
      fountainPillar.castShadow = true;
      const fountainBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.42, 0.24, 24), pMarbleMat);
      fountainBasin.position.set(0, 1.42, -1.2);
      const fountainTopWater = new THREE.Mesh(new THREE.CircleGeometry(0.88, 24), fountainWaterMat);
      fountainTopWater.rotation.x = -Math.PI / 2;
      fountainTopWater.position.set(0, 1.55, -1.2);
      const fountainFinial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), pMarbleMat);
      fountainFinial.position.set(0, 1.78, -1.2);

      // Partículas de agua cayendo desde la copa superior hacia la pila
      const dropCount = 90;
      const dropPos = new Float32Array(dropCount * 3);
      const dropMeta = [];
      for (let i = 0; i < dropCount; i++) {
        const a = (i / dropCount) * Math.PI * 2 + (i % 5) * 0.1;
        dropMeta.push({ a, offset: (i % 15) / 15 });
        dropPos[i * 3] = Math.cos(a) * 0.92;
        dropPos[i * 3 + 1] = 1.4;
        dropPos[i * 3 + 2] = -1.2 + Math.sin(a) * 0.92;
      }
      const dropGeo = new THREE.BufferGeometry();
      dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
      const fountainDrops = new THREE.Points(
        dropGeo,
        new THREE.PointsMaterial({ color: '#e0f2fe', size: 0.07, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );

      gardenGroup.add(
        fountainPool,
        fountainRim,
        fountainWater,
        fountainPillar,
        fountainBasin,
        fountainTopWater,
        fountainFinial,
        fountainDrops,
        makeParadiseBeam(0, 5.2, -1.2, 1.1, 2.8, 10, '#d1fae5', 0.12)
      );

      // Árboles orgánicos alrededor del jardín con viento suave
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.3;
        const rad = 9.5 + (i % 2) * 2.2;
        const tree = createOrganicTree({
          foliageColor: i % 2 === 0 ? '#52b788' : '#74c69d',
          fruitColor: i % 3 === 0 ? '#fff3b0' : null,
          scale: 1.05 + (i % 2) * 0.2,
          timeUniform: paradiseTime
        });
        tree.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
        gardenGroup.add(tree);
      }

      // Bancos de mármol esculpidos (patas, asiento y respaldo)
      [-5.2, 5.2].forEach((bx) => {
        const benchGroup = new THREE.Group();
        benchGroup.position.set(bx, 0, 3.2);
        benchGroup.rotation.y = bx < 0 ? 0.45 : -0.45;
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.11, 0.68), pMarbleMat);
        seat.position.y = 0.42;
        seat.castShadow = true;
        seat.receiveShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.42, 0.09), pMarbleMat);
        back.position.set(0, 0.66, -0.28);
        back.rotation.x = -0.1;
        back.castShadow = true;
        [-0.75, 0.75].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.56), pMarbleMat);
          leg.position.set(lx, 0.19, 0);
          leg.castShadow = true;
          benchGroup.add(leg);
        });
        benchGroup.add(seat, back);
        gardenGroup.add(benchGroup);
      });

      // Flores detalladas de 5 pétalos y centro luminoso
      const paradiseFlowers = ['#fff3b0', '#fde4cf', '#a7f3d0', '#fbcfe8'];
      const pStemMat = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.75 });
      const pCenterMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.25 });
      const pPetalMats = paradiseFlowers.map(
        (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.2, side: THREE.DoubleSide })
      );
      for (let i = 0; i < 28; i++) {
        const fa = (i / 28) * Math.PI * 2;
        const fr = 4.2 + (i % 4) * 1.9;
        const fg = new THREE.Group();
        fg.position.set(Math.cos(fa) * fr, 0, Math.sin(fa) * fr);
        const h = 0.24 + (i % 3) * 0.06;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, h, 5), pStemMat);
        stem.position.y = h * 0.5;
        const head = new THREE.Group();
        head.position.y = h;
        head.add(new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), pCenterMat));
        const pm = pPetalMats[i % pPetalMats.length];
        for (let p = 0; p < 5; p++) {
          const ang = (p / 5) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(0.044, 6, 6), pm);
          petal.scale.set(1.2, 0.35, 0.8);
          petal.position.set(Math.cos(ang) * 0.058, 0, Math.sin(ang) * 0.058);
          petal.rotation.y = -ang;
          head.add(petal);
        }
        fg.add(stem, head);
        gardenGroup.add(fg);
      }

      // Mariposas blancas/doradas y luciérnagas de paz en el jardín
      const pButterflies = [];
      for (let i = 0; i < 5; i++) {
        const bf = new THREE.Group();
        const bm = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#fef3c7' : '#a7f3d0',
          emissive: '#fde68a',
          emissiveIntensity: 0.35,
          side: THREE.DoubleSide
        });
        const wL = new THREE.Mesh(new THREE.CircleGeometry(0.055, 6), bm);
        wL.rotation.x = -Math.PI / 2;
        wL.position.x = -0.03;
        const wR = new THREE.Mesh(new THREE.CircleGeometry(0.055, 6), bm);
        wR.rotation.x = -Math.PI / 2;
        wR.position.x = 0.03;
        bf.add(wL, wR);
        bf.userData = { wL, wR, ang: (i / 5) * Math.PI * 2, rad: 3.1 + (i % 3) * 0.9, phase: i * 1.4 };
        gardenGroup.add(bf);
        pButterflies.push(bf);
      }

      const pMoteCount = 140;
      const pMotePos = new Float32Array(pMoteCount * 3);
      for (let i = 0; i < pMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.5 + ((i * 2.9) % 10.5);
        pMotePos[i * 3] = Math.cos(a) * rad;
        pMotePos[i * 3 + 1] = 0.6 + ((i * 1.7) % 4.5);
        pMotePos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const pMoteGeo = new THREE.BufferGeometry();
      pMoteGeo.setAttribute('position', new THREE.BufferAttribute(pMotePos, 3));
      const pMotes = new THREE.Points(
        pMoteGeo,
        new THREE.PointsMaterial({ color: '#d1fae5', size: 0.09, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      gardenGroup.add(pMotes);

      // Grupos de personas felices conversando unas con otras (clicables para ir a la vista con Dios)
      const gardenTalkers = [];
      const convGroups = [
        [
          { x: -3.4, z: 0.6, lookX: -2.4, lookZ: 0.6, gender: 'male', hair: '#3b281c', robe: '#f8fafc' },
          { x: -2.4, z: 0.6, lookX: -3.4, lookZ: 0.6, gender: 'female', hair: '#5c3d2e', robe: '#ecfdf5' }
        ],
        [
          { x: 2.5, z: 0.4, lookX: 3.5, lookZ: 0.8, gender: 'female', hair: '#4a3525', robe: '#f8fafc' },
          { x: 3.5, z: 0.8, lookX: 2.5, lookZ: 0.4, gender: 'male', hair: '#2c1e16', robe: '#eff6ff' },
          { x: 2.9, z: 1.5, lookX: 3.0, lookZ: 0.6, gender: 'female', hair: '#8d6e4c', robe: '#fefce8' }
        ],
        [
          { x: -1.4, z: 3.5, lookX: -0.3, lookZ: 3.6, gender: 'male', hair: '#4a3525', robe: '#f8fafc' },
          { x: -0.3, z: 3.6, lookX: -1.4, lookZ: 3.5, gender: 'male', hair: '#6b4c35', robe: '#f1f5f9' }
        ],
        [
          { x: 0.4, z: -4.2, lookX: 1.4, lookZ: -4.0, gender: 'female', hair: '#3b281c', robe: '#ecfdf5' },
          { x: 1.4, z: -4.0, lookX: 0.4, lookZ: -4.2, gender: 'male', hair: '#5c3d2e', robe: '#f8fafc' }
        ]
      ];

      convGroups.flat().forEach((cfg, idx) => {
        const fig = createRealisticCharacter({
          archetype: cfg.gender === 'female' ? 'female' : 'male',
          robeColor: cfg.robe,
          skinColor: idx % 2 === 0 ? '#eab696' : '#f1c29b',
          hairColor: cfg.hair,
          emissive: '#a7f3d0',
          emissiveIntensity: 0.08,
          scale: cfg.gender === 'female' ? 0.94 : 0.98,
          gender: cfg.gender,
          hasLongHair: cfg.gender === 'female',
          isSpirit: true
        });
        fig.group.position.set(cfg.x, 0, cfg.z);
        fig.group.lookAt(cfg.lookX, 0, cfg.lookZ);
        fig.group.traverse((obj) => {
          if (obj.isMesh) {
            interactiveObjects.push({ mesh: obj, action: () => activateSubStep(1) });
          }
        });
        gardenGroup.add(fig.group);
        gardenTalkers.push(fig);
      });

      // --- VISTA 1: CONVERSACIÓN CON DIOS (IZQ, TIPO VIDA PRETERRENAL) + VISIÓN DE VIDA TERRENAL (DER) + LETRERO ---
      const presenceGroup = new THREE.Group();
      presenceGroup.visible = false;
      root.add(presenceGroup);

      const premortalHall = new THREE.Group();
      premortalHall.position.set(-4.5, 0.02, -0.5);
      loadStageGLB('models/stage_premortal.glb', premortalHall, (clone) => {
        clone.scale.setScalar(0.36);
      });
      presenceGroup.add(premortalHall);

      const godFig = createRealisticCharacter({
        archetype: 'father',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#e2e8f0',
        sashColor: '#ffd97d',
        emissive: '#fff3b0',
        emissiveIntensity: 0.25,
        scale: 1.05,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: true
      });
      poseSit(godFig);
      godFig.group.position.set(-4.5, 0.36, -2.42);

      const soulWithGod = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        emissive: '#95d5b2',
        emissiveIntensity: 0.14,
        scale: 0.95,
        isSpirit: true
      });
      soulWithGod.group.position.set(-4.5, 0.02, 0.3);
      soulWithGod.group.lookAt(-4.5, 0.02, -2.42);
      presenceGroup.add(
        godFig.group,
        soulWithGod.group,
        makeParadiseBeam(-4.5, 4.5, -2.42, 1.1, 2.8, 9, '#fff3b0', 0.18)
      );

      // Lado derecho: Personaje viendo su vida pasada en la vida terrenal (Diorama vivo en marco dorado)
      const lifeReviewGroup = new THREE.Group();
      lifeReviewGroup.position.set(4.8, 0, -0.2);
      presenceGroup.add(lifeReviewGroup);

      const soulReview = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f8fafc',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        emissive: '#95d5b2',
        emissiveIntensity: 0.12,
        scale: 0.98,
        isSpirit: true
      });
      soulReview.group.position.set(-1.3, 0, 2.0);
      soulReview.group.lookAt(0.8, 0, -0.6);
      soulReview.head.rotation.x = -0.15;
      lifeReviewGroup.add(soulReview.group);

      const frameRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.09, 14, 48),
        new THREE.MeshStandardMaterial({ color: '#ffd97d', emissive: '#ffb703', emissiveIntensity: 0.25, metalness: 0.8, roughness: 0.25 })
      );
      frameRing.position.set(0.8, 2.25, -0.6);
      const memoryBackdrop = new THREE.Mesh(
        new THREE.CircleGeometry(1.98, 40),
        new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          uniforms: { uTime: paradiseTime },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            varying vec2 vUv;
            void main() {
              float r = length((vUv - 0.5) * 2.0);
              float wave = 0.5 + 0.5 * sin(r * 10.0 - uTime * 1.4);
              vec3 c1 = vec3(0.06, 0.16, 0.28);
              vec3 c2 = vec3(0.16, 0.34, 0.45);
              gl_FragColor = vec4(mix(c1, c2, wave * (1.0 - r * 0.5)), 1.0);
            }
          `
        })
      );
      memoryBackdrop.position.set(0.8, 2.25, -0.64);
      lifeReviewGroup.add(frameRing, memoryBackdrop);

      const memGround = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.5, 0.16, 28),
        new THREE.MeshStandardMaterial({ color: '#40916c', roughness: 0.85 })
      );
      memGround.position.set(0.8, 1.35, -0.45);
      lifeReviewGroup.add(memGround);

      const memScene1 = new THREE.Group();
      const memHouse = createHouse({ ornate: false, scale: 0.38 });
      memHouse.position.set(1.25, 1.43, -0.65);
      const memTree = createOrganicTree({ foliageColor: '#2d6a4f', scale: 0.35, timeUniform: paradiseTime });
      memTree.position.set(0.15, 1.43, -0.7);
      const memPath = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, 1.1),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1' })
      );
      memPath.position.set(0.8, 1.44, -0.1);
      const memSelf = createRealisticCharacter({ archetype: 'male', robeColor: '#94a3b8', scale: 0.32 });
      memSelf.group.position.set(0.65, 1.43, -0.05);
      const memFamily = createRealisticCharacter({ archetype: 'female', robeColor: '#e2e8f0', scale: 0.30, gender: 'female', hasLongHair: true });
      memFamily.group.position.set(0.95, 1.43, -0.05);
      memScene1.add(memHouse, memTree, memPath, memSelf.group, memFamily.group);

      const memScene2 = new THREE.Group();
      const memTree2 = createOrganicTree({ foliageColor: '#52b788', scale: 0.32, timeUniform: paradiseTime });
      memTree2.position.set(1.3, 1.43, -0.7);
      const memPray = createRealisticCharacter({ archetype: 'male', robeColor: '#cbd5e1', scale: 0.33 });
      poseKneelPray(memPray);
      memPray.group.position.set(0.45, 1.43, -0.25);
      const memHelp1 = createRealisticCharacter({ archetype: 'male', robeColor: '#64748b', scale: 0.31 });
      memHelp1.group.position.set(1.0, 1.43, -0.1);
      memHelp1.group.lookAt(1.3, 1.43, -0.1);
      memHelp1.rightArm.shoulder.rotation.x = -0.9;
      const memHelp2 = createRealisticCharacter({ archetype: 'female', robeColor: '#e2e8f0', scale: 0.30, gender: 'female', hasLongHair: true });
      memHelp2.group.position.set(1.32, 1.43, -0.1);
      memHelp2.group.lookAt(1.0, 1.43, -0.1);
      memScene2.add(memTree2, memPray.group, memHelp1.group, memHelp2.group);

      const memScene3 = new THREE.Group();
      const memTemple = createHouse({ ornate: true, scale: 0.42 });
      memTemple.position.set(0.8, 1.43, -0.7);
      const memSpire = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.55, 4),
        new THREE.MeshStandardMaterial({ color: '#ffd97d', emissive: '#ffb703', emissiveIntensity: 0.25 })
      );
      memSpire.position.set(0.8, 2.55, -0.7);
      memSpire.rotation.y = Math.PI / 4;
      const memCovenant1 = createRealisticCharacter({ archetype: 'male', robeColor: '#ffffff', scale: 0.32 });
      memCovenant1.group.position.set(0.62, 1.43, 0.15);
      memCovenant1.group.lookAt(0.8, 1.43, -0.7);
      const memCovenant2 = createRealisticCharacter({ archetype: 'female', robeColor: '#ffffff', scale: 0.30, gender: 'female', hasLongHair: true });
      memCovenant2.group.position.set(0.98, 1.43, 0.15);
      memCovenant2.group.lookAt(0.8, 1.43, -0.7);
      memScene3.add(memTemple, memSpire, memCovenant1.group, memCovenant2.group);

      lifeReviewGroup.add(memScene1, memScene2, memScene3);

      const optGodSign = makeSignMesh('1. FRENTE A DIOS', '#14284b', 2.7);
      optGodSign.position.set(-4.5, 4.3, 1.2);
      interactiveObjects.push({ mesh: optGodSign, action: () => activateSubStep(1) });

      const optLifeSign = makeSignMesh('2. VISIÓN VIDA TERRENAL', '#1b3a2e', 3.1);
      optLifeSign.position.set(4.8, 4.3, 1.2);
      interactiveObjects.push({ mesh: optLifeSign, action: () => activateSubStep(2) });

      const signPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 1.0, 12),
        new THREE.MeshStandardMaterial({ color: '#ffd97d', metalness: 0.7, roughness: 0.25 })
      );
      signPost.position.set(0, 0.5, 4.8);
      const signBoard = makeSignMesh('← PARAÍSO ESPIRITUAL', '#0f2e24', 2.9);
      signBoard.position.set(0, 1.25, 4.8);
      interactiveObjects.push({ mesh: signBoard, action: () => activateSubStep(0) });
      interactiveObjects.push({ mesh: signPost, action: () => activateSubStep(0) });
      presenceGroup.add(optGodSign, optLifeSign, signPost, signBoard);

      subSteps = [
        {
          title: '1. Paraíso Espiritual',
          desc: 'Espíritus justos descansan en paz y alegría conversando en el jardín. Haz clic en cualquier persona para ver las opciones.'
        },
        {
          title: '2. Frente a Dios',
          desc: 'En el Paraíso Espiritual tendremos un recuerdo perfecto de las promesas y convenios que hicimos con Dios antes de nacer.'
        },
        {
          title: '3. Visión de la Vida Terrenal',
          desc: 'En el Paraíso Espiritual tendremos un recuerdo perfecto de todo lo que hicimos en la vida terrenal y de todo lo que no hicimos en la vida terrenal.'
        }
      ];
      setSubStep = (idx) => {
        gardenGroup.visible = idx === 0;
        presenceGroup.visible = idx === 1 || idx === 2;
        premortalHall.scale.setScalar(idx === 1 ? 1.06 : 0.92);
        lifeReviewGroup.scale.setScalar(idx === 2 ? 1.08 : 0.92);
      };

      animatables.push((t) => {
        paradiseTime.value = t;

        // Gotas de agua cayendo en arco desde la copa superior de la fuente
        const dArr = fountainDrops.geometry.attributes.position.array;
        for (let i = 0; i < dropCount; i++) {
          const { a, offset } = dropMeta[i];
          const p = (t * 0.85 + offset) % 1.0;
          const r = 0.88 + p * 0.45;
          dArr[i * 3] = Math.cos(a) * r;
          dArr[i * 3 + 1] = 1.48 - p * p * 1.18;
          dArr[i * 3 + 2] = -1.2 + Math.sin(a) * r;
        }
        fountainDrops.geometry.attributes.position.needsUpdate = true;

        pMotes.rotation.y = t * 0.04;
        pButterflies.forEach((bf) => {
          const ang = bf.userData.ang + t * 0.55;
          bf.position.set(
            Math.cos(ang) * bf.userData.rad,
            1.15 + Math.sin(t * 2.2 + bf.userData.phase) * 0.28,
            -1.2 + Math.sin(ang) * bf.userData.rad
          );
          bf.rotation.y = -ang;
          const flap = Math.sin(t * 16 + bf.userData.phase) * 0.8;
          bf.userData.wL.rotation.z = flap;
          bf.userData.wR.rotation.z = -flap;
        });

        gardenTalkers.forEach((f, idx) => {
          f.rightArm.shoulder.rotation.x = -0.45 + Math.sin(t * 2.1 + idx) * 0.18;
          f.head.rotation.y = Math.sin(t * 1.4 + idx * 0.7) * 0.16;
        });
        godFig.rightArm.shoulder.rotation.x = -0.7 + Math.sin(t * 1.3) * 0.12;
        soulWithGod.head.rotation.y = Math.sin(t * 1.1) * 0.1;

        const memIdx = Math.floor(t / 3.5) % 3;
        memScene1.visible = memIdx === 0;
        memScene2.visible = memIdx === 1;
        memScene3.visible = memIdx === 2;
      });
      break;
    }

    case 'spirit-prison': {
      // Prisión Espiritual: anfiteatro de basalto de Blender + niebla GLSL, rejas abriéndose y luz del Evangelio (1 Pedro 4:6, D. y C. 138)
      loadStageGLB('models/stage_spirit-prison.glb', root);

      const prisonTime = { value: 0 };

      // Gran haz de luz volumétrico Fresnel dorado rompiendo las tinieblas sobre los mensajeros
      const beamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: prisonTime,
          uColor: { value: new THREE.Color('#ffe89c') }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
            float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
            float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.8);
            gl_FragColor = vec4(uColor, edge * vFade * shimmer * 0.22);
          }
        `
      });
      const mainBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 5.4, 15.5, 24, 1, true), beamMat);
      mainBeam.position.set(0, 7.6, -2.5);
      root.add(mainBeam);

      // Bruma sombría GLSL sobre el suelo que se disipa donde toca la luz del Evangelio
      const mistMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: prisonTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float swirl = 0.5 + 0.5 * sin(p.x * 6.0 + uTime * 0.55) * cos(p.y * 6.0 - uTime * 0.45);
            float innerClear = smoothstep(0.18, 0.58, r);
            float outerFade = 1.0 - smoothstep(0.72, 1.0, r);
            vec3 mistCol = mix(vec3(0.07, 0.08, 0.12), vec3(0.16, 0.18, 0.25), swirl);
            gl_FragColor = vec4(mistCol, innerClear * outerFade * (0.28 + 0.18 * swirl));
          }
        `
      });
      const floorMist = new THREE.Mesh(new THREE.CircleGeometry(14.5, 48), mistMat);
      floorMist.rotation.x = -Math.PI / 2;
      floorMist.position.set(0, 0.06, 0.5);
      root.add(floorMist);

      // Luz cálida central sobre los mensajeros
      const gospelLight = new THREE.PointLight('#ffe89c', 2.4, 16, 2);
      gospelLight.position.set(0, 3.8, -2.2);
      root.add(gospelLight);

      // Estrado de piedra y atril con escrituras luminosas para los mensajeros
      const basaltMat = new THREE.MeshStandardMaterial({ map: getStoneTexture('#3b3f46', '#1f2328'), roughness: 0.88 });
      const ironMat = new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.42, metalness: 0.82 });
      const dais = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.24, 24), basaltMat);
      dais.position.set(0, 0.12, -2.5);
      dais.receiveShadow = true;
      root.add(dais);

      const lectern = new THREE.Group();
      lectern.position.set(0, 0.24, -1.05);
      const lecStand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.20, 0.95, 8), basaltMat);
      lecStand.position.y = 0.475;
      const lecTop = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.45), basaltMat);
      lecTop.position.y = 0.98;
      lecTop.rotation.x = 0.18;
      const openBook = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.05, 0.30),
        new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde047', emissiveIntensity: 0.45, roughness: 0.5 })
      );
      openBook.position.set(0, 1.03, 0);
      openBook.rotation.x = 0.18;
      lectern.add(lecStand, lecTop, openBook);
      root.add(lectern);

      // Puertas/rejas simbólicas de la prisión entreabiertas detrás de los mensajeros (liberación de cautivos)
      const gateFrame = new THREE.Group();
      gateFrame.position.set(0, 0, -6.2);
      [-2.3, 2.3].forEach((gx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.8, 0.55), basaltMat);
        post.position.set(gx, 2.4, 0);
        post.castShadow = true;
        gateFrame.add(post);
      });
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.48, 0.65), basaltMat);
      lintel.position.set(0, 4.95, 0);
      gateFrame.add(lintel);

      const makeGateLeaf = (side) => {
        const leaf = new THREE.Group();
        leaf.position.set(side * 2.02, 0, 0);
        leaf.rotation.y = side * -0.58; // Entreabierta dejando pasar la luz
        for (let b = 0; b < 5; b++) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.4, 8), ironMat);
          bar.position.set(-side * (0.25 + b * 0.36), 2.25, 0);
          leaf.add(bar);
        }
        [0.8, 2.4, 4.1].forEach((hy) => {
          const cross = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.08), ironMat);
          cross.position.set(-side * 0.98, hy, 0);
          leaf.add(cross);
        });
        return leaf;
      };
      gateFrame.add(makeGateLeaf(-1), makeGateLeaf(1));

      // Halo de esperanza detrás del umbral abierto (obra vicaria en los templos)
      const hopePortal = new THREE.Mesh(
        new THREE.CircleGeometry(1.85, 32),
        new THREE.MeshBasicMaterial({ color: '#fef3c7', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      hopePortal.position.set(0, 2.4, -0.35);
      gateFrame.add(hopePortal);
      root.add(gateFrame);

      // 4 Braseros de hierro con llamas cálidas animadas flanqueando el anfiteatro
      const brazierFlames = [];
      const flameMat = new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
      const flameCoreMat = new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.95 });
      [
        [-5.8, -3.2], [5.8, -3.2], [-6.8, 3.8], [6.8, 3.8]
      ].forEach(([bx, bz], idx) => {
        const bg = new THREE.Group();
        bg.position.set(bx, 0, bz);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.05, 8), ironMat);
        stand.position.y = 0.525;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.24, 0.32, 10), ironMat);
        bowl.position.y = 1.15;
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 8), flameMat);
        flame.position.y = 1.58;
        const core = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.38, 6), flameCoreMat);
        core.position.y = 1.48;
        const flLight = new THREE.PointLight('#f97316', 1.1, 8, 2);
        flLight.position.y = 1.75;
        bg.add(stand, bowl, flame, core, flLight);
        root.add(bg);
        brazierFlames.push({ flame, core, flLight, phase: idx * 1.7 });
      });

      // Partículas doradas de la luz del Evangelio descendiendo por el haz central
      const gMoteCount = 150;
      const gMotePos = new Float32Array(gMoteCount * 3);
      for (let i = 0; i < gMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 0.4 + ((i * 1.37) % 3.8);
        gMotePos[i * 3] = Math.cos(a) * rad;
        gMotePos[i * 3 + 1] = 0.4 + ((i * 2.13) % 9.5);
        gMotePos[i * 3 + 2] = -2.5 + Math.sin(a) * rad;
      }
      const gMoteGeo = new THREE.BufferGeometry();
      gMoteGeo.setAttribute('position', new THREE.BufferAttribute(gMotePos, 3));
      const gospelMotes = new THREE.Points(
        gMoteGeo,
        new THREE.PointsMaterial({ color: '#fef08a', size: 0.095, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(gospelMotes);

      // Varios mensajeros luminosos llegando a enseñar
      const teachers = [];
      [-2.4, 0, 2.4].forEach((x, idx) => {
        const teacher = createRealisticCharacter({
          anatomical: true,
          robeColor: '#ffffff',
          skinColor: '#eab696',
          hairColor: idx === 1 ? '#4a3525' : '#3b281c',
          sashColor: '#ffd97d',
          emissive: '#ffe066',
          emissiveIntensity: 0.28,
          scale: 1.08,
          isSpirit: true
        });
        teacher.group.position.set(x, 0.24, -2.5 + (idx === 1 ? 0.65 : 0));
        root.add(teacher.group);
        teachers.push(teacher);
      });

      // Espíritus en actitud de espera, escucha y arrepentimiento (arrodillados y sentados sobre asientos de piedra)
      const listeners = [];
      const seatMat = new THREE.MeshStandardMaterial({
        map: getStoneTexture('#343a40', '#1f2328'),
        roughness: 0.9
      });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 1.2 - Math.PI * 0.1;
        const r = 4.2 + (i % 3) * 2.1;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r + 1.5;
        const fig = createRealisticCharacter({
          anatomical: true,
          robeColor: i % 3 === 0 ? '#cbd5e1' : '#94a3b8',
          skinColor: '#d9a78c',
          hairColor: '#2c1e16',
          emissive: '#475569',
          emissiveIntensity: 0.12,
          scale: 0.9,
          gender: i % 2 === 0 ? 'male' : 'female',
          hasLongHair: i % 2 === 1,
          isSpirit: false
        });
        if (i % 2 === 0) {
          poseKneelPray(fig);
        } else {
          poseSit(fig);
          const stoneSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.40, 8), seatMat);
          stoneSeat.position.set(px, 0.20, pz);
          stoneSeat.castShadow = true;
          stoneSeat.receiveShadow = true;
          root.add(stoneSeat);
        }
        fig.group.position.set(px, 0, pz);
        fig.group.lookAt(0, 0, -2.5);
        root.add(fig.group);
        listeners.push(fig);
      }

      animatables.push((t) => {
        prisonTime.value = t;
        gospelLight.intensity = 2.2 + Math.sin(t * 1.5) * 0.3;
        gospelMotes.rotation.y = t * 0.08;
        gospelMotes.position.y = Math.sin(t * 0.7) * 0.2;

        teachers.forEach((f, idx) => {
          f.rightArm.shoulder.rotation.x = -0.75 + Math.sin(t * 2 + idx) * 0.18;
          f.leftArm.shoulder.rotation.x = -0.5 + Math.cos(t * 2 + idx) * 0.14;
          f.head.rotation.y = Math.sin(t * 0.9 + idx) * 0.14;
        });

        listeners.forEach((l, idx) => {
          l.head.rotation.x = -0.08 + Math.sin(t * 1.1 + idx * 0.6) * 0.06;
        });

        brazierFlames.forEach((bf) => {
          const flick = 0.88 + Math.sin(t * 9.0 + bf.phase) * 0.16;
          bf.flame.scale.set(1.0, flick, 1.0);
          bf.core.scale.set(1.0, 0.9 + Math.cos(t * 11.0 + bf.phase) * 0.14, 1.0);
          bf.flLight.intensity = 0.95 + Math.sin(t * 8.0 + bf.phase) * 0.25;
        });
      });
      break;
    }

    case 'resurrection': {
      // Resurrección y Juicio Final: salón de mármol blanco y oro de Blender + atmósfera celestial GLSL
      loadStageGLB('models/stage_resurrection.glb', root);

      const resTime = { value: 0 };

      // Helper para haces de luz volumétricos Fresnel suaves
      const makeResBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.18) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: resTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
              float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.7);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 24, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      root.add(
        makeResBeam(0, 8.2, -5.5, 2.3, 5.4, 16.5, '#ffffff', 0.20),
        makeResBeam(0.85, 6.2, 1.0, 0.65, 1.85, 12.5, '#fef08a', 0.12)
      );

      // Piso radiante GLSL bajo el corredor del Juicio Final
      const judgmentFloorMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: resTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float pulse = 0.5 + 0.5 * sin(r * 16.0 - uTime * 1.6);
            float fade = 1.0 - smoothstep(0.25, 1.0, r);
            vec3 col = mix(vec3(0.95, 0.97, 1.0), vec3(1.0, 0.90, 0.55), pulse);
            gl_FragColor = vec4(col, fade * (0.06 + 0.08 * pulse));
          }
        `
      });
      const judgmentFloorGlow = new THREE.Mesh(new THREE.CircleGeometry(7.6, 48), judgmentFloorMat);
      judgmentFloorGlow.rotation.x = -Math.PI / 2;
      judgmentFloorGlow.position.set(0, 0.04, -0.5);
      root.add(judgmentFloorGlow);

      // Halos concéntricos de gloria detrás del Trono del Juez Justo
      const judgeHaloOuter = new THREE.Mesh(
        new THREE.TorusGeometry(2.65, 0.06, 12, 64),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.7 })
      );
      judgeHaloOuter.position.set(0, 3.05, -6.25);
      const judgeHaloInner = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.04, 10, 48),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.52 })
      );
      judgeHaloInner.position.set(0, 3.05, -6.18);
      root.add(judgeHaloOuter, judgeHaloInner);

      // Anillos entrelazados en lo alto simbolizando la reunión inseparable de cuerpo y espíritu (Alma 11:43)
      const reunionGroup = new THREE.Group();
      reunionGroup.position.set(0, 7.6, -1.5);
      const bodyRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.05, 12, 56),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.72 })
      );
      const spiritRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.75, 0.05, 12, 56),
        new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.72 })
      );
      bodyRing.rotation.x = Math.PI / 3;
      spiritRing.rotation.y = Math.PI / 3;
      const reunionCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#fffbeb', transparent: true, opacity: 0.85 })
      );
      reunionGroup.add(bodyRing, spiritRing, reunionCore);
      root.add(reunionGroup);

      // Partículas ascendentes de resurrección y gloria
      const resMoteCount = 220;
      const resMotePos = new Float32Array(resMoteCount * 3);
      for (let i = 0; i < resMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.5 + ((i * 3.17) % 10.5);
        resMotePos[i * 3] = Math.cos(a) * rad;
        resMotePos[i * 3 + 1] = 0.4 + ((i * 2.11) % 9.5);
        resMotePos[i * 3 + 2] = Math.sin(a) * rad - 1.5;
      }
      const resMoteGeo = new THREE.BufferGeometry();
      resMoteGeo.setAttribute('position', new THREE.BufferAttribute(resMotePos, 3));
      const resMotes = new THREE.Points(
        resMoteGeo,
        new THREE.PointsMaterial({ color: '#fffbeb', size: 0.10, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(resMotes);

      const throne = createThrone('#ffffff', 1.15);
      throne.position.set(0, 0, -5.5);
      root.add(throne);

      const godJudge = createRealisticCharacter({
        archetype: 'father',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#e2e8f0',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.24,
        scale: 1.35,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: false
      });
      poseSit(godJudge);
      godJudge.group.position.set(0, 1.38, -4.95);
      godJudge.head.rotation.x = 0.15;
      root.add(godJudge.group);

      // Dos ángeles testigos flanqueando el Trono del Juicio
      const witnessAngels = [];
      [-3.1, 3.1].forEach((ax) => {
        const angel = createRealisticCharacter({
          archetype: 'angel',
          robeColor: '#ffffff',
          skinColor: '#eab696',
          hairColor: '#c9a66b',
          sashColor: '#fde68a',
          emissive: '#fef3c7',
          emissiveIntensity: 0.18,
          scale: 1.05,
          hasWings: true,
          isSpirit: true
        });
        angel.group.position.set(ax, 0.35, -4.6);
        angel.group.lookAt(0, 0.35, 1.0);
        angel.leftArm.shoulder.rotation.x = -0.45;
        angel.rightArm.shoulder.rotation.x = -0.45;
        root.add(angel.group);
        witnessAngels.push(angel);
      });

      // Persona siendo juzgada frente al trono (erguida, sin inclinarse ni saltar)
      const judged = createRealisticCharacter({
        archetype: 'male',
        robeColor: '#f1f5f9',
        scale: 1.02,
        isSpirit: false
      });
      judged.group.position.set(-0.7, 0, 1.2);
      judged.group.lookAt(0, 0, -5.5);
      judged.head.rotation.x = -0.12;
      root.add(judged.group);

      // Jesucristo al lado de la persona como Abogado (erguido, sin saltar)
      const advocate = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#ffd97d',
        emissive: '#ffe066',
        emissiveIntensity: 0.26,
        scale: 1.12,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: false
      });
      advocate.group.position.set(0.85, 0, 1.0);
      advocate.group.lookAt(0, 0, -5.5);
      advocate.head.rotation.x = -0.12;
      advocate.leftArm.shoulder.rotation.set(-0.4, 0, 0.4);
      advocate.rightArm.shoulder.rotation.x = -0.8;
      root.add(advocate.group);

      // Más personas en posición de espera detrás/alrededor de Jesucristo y la persona juzgada
      const waitingPositions = [
        { x: -2.2, z: 2.5, gender: 'female', robe: '#f8fafc' },
        { x: -0.9, z: 2.9, gender: 'male', robe: '#e2e8f0' },
        { x: 0.6, z: 2.8, gender: 'female', robe: '#f1f5f9' },
        { x: 2.1, z: 2.5, gender: 'male', robe: '#f8fafc' },
        { x: -1.6, z: 4.1, gender: 'male', robe: '#f1f5f9' },
        { x: 0.0, z: 4.3, gender: 'female', robe: '#e2e8f0' },
        { x: 1.6, z: 4.1, gender: 'female', robe: '#f8fafc' }
      ];
      waitingPositions.forEach((wp) => {
        const isFemale = wp.gender === 'female';
        const waiter = createRealisticCharacter({
          archetype: isFemale ? 'female' : 'male',
          robeColor: wp.robe,
          scale: isFemale ? 0.96 : 1.0,
          gender: wp.gender,
          hasLongHair: isFemale,
          isSpirit: false
        });
        waiter.group.position.set(wp.x, 0, wp.z);
        waiter.group.lookAt(0, 0, -5.5);
        waiter.leftArm.shoulder.rotation.set(-0.45, 0.15, -0.22);
        waiter.leftArm.elbow.rotation.set(-0.85, 0, -0.15);
        waiter.rightArm.shoulder.rotation.set(-0.45, -0.15, 0.22);
        waiter.rightArm.elbow.rotation.set(-0.85, 0, 0.15);
        root.add(waiter.group);
      });

      // Púlpito con el Libro de la Vida abierto e iluminado frente al Padre Celestial
      const pulpit = new THREE.Group();
      pulpit.position.set(0, 1.10, -3.75);
      pulpit.rotation.y = Math.PI;
      const stand = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.45, 1.45, 16),
        new THREE.MeshStandardMaterial({ color: '#ffd97d', metalness: 0.55, roughness: 0.25 })
      );
      stand.position.y = 0.725;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.1, 0.8),
        new THREE.MeshStandardMaterial({ color: '#fffdf7' })
      );
      top.position.y = 1.48;
      top.rotation.x = 0.28;
      const pageL = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.06, 0.65),
        new THREE.MeshStandardMaterial({ map: getBookPageTexture(), emissive: '#fef3c7', emissiveIntensity: 0.35, roughness: 0.6 })
      );
      pageL.position.set(-0.24, 1.55, 0);
      pageL.rotation.set(0.28, 0, 0.12);
      const pageR = pageL.clone();
      pageR.position.x = 0.24;
      pageR.rotation.z = -0.12;
      const bookLight = new THREE.PointLight('#fef08a', 1.5, 6, 2);
      bookLight.position.set(0, 1.9, 0);
      pulpit.add(stand, top, pageL, pageR, bookLight);
      root.add(pulpit);

      animatables.push((t) => {
        resTime.value = t;
        judgeHaloOuter.rotation.z = t * 0.16;
        judgeHaloInner.rotation.z = -t * 0.22;
        bodyRing.rotation.z = t * 0.38;
        spiritRing.rotation.x = t * 0.32;
        reunionGroup.position.y = 7.6 + Math.sin(t * 1.2) * 0.15;
        resMotes.rotation.y = t * 0.04;
        bookLight.intensity = 1.35 + Math.sin(t * 1.8) * 0.25;

        godJudge.rightArm.shoulder.rotation.x = -0.65 + Math.sin(t * 0.9) * 0.08;
        advocate.rightArm.shoulder.rotation.x = -0.8 + Math.sin(t * 1.2) * 0.08;
        witnessAngels.forEach((a, idx) => {
          a.group.position.y = 0.35 + Math.sin(t * 1.4 + idx * 1.5) * 0.06;
        });
      });
      break;
    }

    case 'celestial': {
      // Reino Celestial y Exaltación: terraza de cristal y oro de Blender + Gloria del Sol GLSL (D. y C. 76:70, 131:1-4)
      loadStageGLB('models/stage_celestial.glb', root);

      const celTime = { value: 0 };

      const celestialGlow = new THREE.PointLight('#fff3b0', 2.6, 55);
      celestialGlow.position.set(0, 12, -6);
      root.add(celestialGlow);

      // Haces de luz volumétricos Fresnel dorados sobre el Trono y la Familia Eterna
      const makeCelBeam = (x, y, z, rTop, rBot, h, colorHex, maxAlpha = 0.20) => {
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: celTime,
            uColor: { value: new THREE.Color(colorHex) },
            uAlpha: { value: maxAlpha }
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uAlpha;
            varying vec2 vUv;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
              float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
              float shimmer = 0.85 + 0.15 * sin(vUv.x * 16.0 + uTime * 0.75);
              gl_FragColor = vec4(uColor, edge * vFade * shimmer * uAlpha);
            }
          `
        });
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 24, 1, true), mat);
        mesh.position.set(x, y, z);
        return mesh;
      };

      root.add(
        makeCelBeam(0, 10.2, -8, 3.2, 7.6, 20.5, '#fff3b0', 0.22),
        makeCelBeam(0, 6.2, 2.2, 1.1, 2.8, 12.5, '#fef08a', 0.11)
      );

      // Sol Celestial en lo alto detrás del Trono (Gloria del Sol, D. y C. 76:70)
      const celSunGroup = new THREE.Group();
      celSunGroup.position.set(0, 9.8, -12.5);
      const celSunCore = new THREE.Mesh(
        new THREE.SphereGeometry(1.85, 28, 28),
        new THREE.MeshBasicMaterial({ color: '#fffbeb' })
      );
      const celSunCorona = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 28, 24),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color('#fde047') } },
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float glow = pow(max(dot(normalize(vNormalW), V), 0.0), 2.1);
              gl_FragColor = vec4(uColor, glow * 0.60);
            }
          `
        })
      );
      celSunGroup.add(celSunCore, celSunCorona);
      root.add(celSunGroup);

      // Tres anillos concéntricos de gloria en lo alto (3 grados del Reino Celestial, D. y C. 131:1)
      const degreeRings = [];
      [
        { r: 4.6, y: 10.6, col: '#fef08a', op: 0.45, tilt: 0.12 },
        { r: 6.8, y: 11.4, col: '#fde68a', op: 0.34, tilt: -0.10 },
        { r: 9.2, y: 12.2, col: '#ffffff', op: 0.25, tilt: 0.08 }
      ].forEach((cfg) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(cfg.r, 0.06, 12, 64),
          new THREE.MeshBasicMaterial({ color: cfg.col, transparent: true, opacity: cfg.op })
        );
        ring.rotation.x = Math.PI / 2 + cfg.tilt;
        ring.position.set(0, cfg.y, -4.5);
        root.add(ring);
        degreeRings.push(ring);
      });

      // Mar de Cristal y Fuego GLSL en la terraza central (Apocalipsis 15:2 / D. y C. 130:7)
      const crystalSeaMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: celTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float shimmer = 0.5 + 0.5 * sin(r * 20.0 - uTime * 1.5);
            float fade = 1.0 - smoothstep(0.25, 1.0, r);
            vec3 col = mix(vec3(1.0, 0.94, 0.72), vec3(1.0, 0.80, 0.35), shimmer);
            gl_FragColor = vec4(col, fade * (0.07 + 0.08 * shimmer));
          }
        `
      });
      const crystalSea = new THREE.Mesh(new THREE.CircleGeometry(10.5, 56), crystalSeaMat);
      crystalSea.rotation.x = -Math.PI / 2;
      crystalSea.position.set(0, 0.04, 0.5);
      root.add(crystalSea);

      // Río de Agua de Vida fluyendo desde el Trono (Apocalipsis 22:1)
      const riverLifeMat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: { uTime: celTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            float flow = 0.5 + 0.5 * sin(vUv.y * 24.0 - uTime * 3.0 + sin(vUv.x * 10.0));
            float edge = smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
            vec3 c1 = vec3(0.55, 0.88, 1.0);
            vec3 c2 = vec3(1.0, 0.96, 0.78);
            vec3 col = mix(c1, c2, flow * 0.55);
            gl_FragColor = vec4(col, edge * 0.72);
          }
        `
      });
      const riverOfLife = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 13.5), riverLifeMat);
      riverOfLife.rotation.x = -Math.PI / 2;
      riverOfLife.position.set(0, 0.05, 0.8);
      root.add(riverOfLife);

      // Dos Árboles de la Vida luminosos flanqueando el Río de Agua de Vida (Apocalipsis 22:2)
      [-6.8, 6.8].forEach((tx) => {
        const lifeTree = createOrganicTree({
          trunkColor: '#7c6248',
          foliageColor: '#a7f3d0',
          fruitColor: '#fef08a',
          scale: 1.25,
          timeUniform: celTime,
          variant: 'life'
        });
        lifeTree.position.set(tx, 0, -4.2);
        root.add(lifeTree);
      });

      // Partículas doradas ascendentes de gloria celestial
      const celMoteCount = 320;
      const celMotePos = new Float32Array(celMoteCount * 3);
      for (let i = 0; i < celMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.5 + ((i * 4.13) % 14.5);
        celMotePos[i * 3] = Math.cos(a) * rad;
        celMotePos[i * 3 + 1] = 0.5 + ((i * 2.71) % 12.0);
        celMotePos[i * 3 + 2] = Math.sin(a) * rad - 2.0;
      }
      const celMoteGeo = new THREE.BufferGeometry();
      celMoteGeo.setAttribute('position', new THREE.BufferAttribute(celMotePos, 3));
      const celMotes = new THREE.Points(
        celMoteGeo,
        new THREE.PointsMaterial({ color: '#fef3c7', size: 0.11, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(celMotes);

      // Trono de Dios arriba en el centro con doble halo de gloria
      const throne = createThrone('#ffe066', 1.35);
      throne.position.set(0, 1.2, -8);
      const celThroneHalo = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.07, 12, 64),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.72 })
      );
      celThroneHalo.position.set(0, 4.4, -8.8);
      root.add(throne, celThroneHalo);

      const god = createRealisticCharacter({
        archetype: 'father',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#e2e8f0',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.25,
        scale: 1.35,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: false
      });
      poseSit(god);
      god.group.position.set(0, 2.86, -7.30);

      const jesus = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#ffd97d',
        emissive: '#ffe89c',
        emissiveIntensity: 0.28,
        scale: 1.22,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: false
      });
      jesus.group.position.set(2.15, 2.72, -7.2);
      root.add(god.group, jesus.group);

      // Ángeles con alas alrededor del trono
      const angels = [];
      [-4.2, -2.5, 4.2].forEach((x, idx) => {
        const angel = createRealisticCharacter({
          robeColor: '#ffffff',
          emissive: '#fff3b0',
          emissiveIntensity: 0.85,
          scale: 1.05,
          hasWings: true,
          isSpirit: true
        });
        angel.group.position.set(x, 2.4 + (idx % 2) * 0.6, -7.5);
        root.add(angel.group);
        angels.push(angel);
      });

      // Casas celestiales hermosas en los costados
      [
        [-11, -3, 1.1],
        [-12, 4, 1.05],
        [11, -3, 1.1],
        [12, 4, 1.05]
      ].forEach(([x, z, s]) => {
        const house = createHouse({ ornate: true, scale: s });
        house.position.set(x, 0, z);
        house.lookAt(0, 0, 0);
        root.add(house);
      });

      // Familia eterna destacada frente al Río de Agua de Vida (Exaltación, D. y C. 131:2)
      const eternalDad = createRealisticCharacter({ archetype: 'male', robeColor: '#ffffff', sashColor: '#ffd97d', emissive: '#fef3c7', emissiveIntensity: 0.22, scale: 1.04 });
      eternalDad.group.position.set(-0.75, 0.05, 2.1);
      eternalDad.group.lookAt(0, 0.05, -8);
      const eternalMom = createRealisticCharacter({ archetype: 'female', robeColor: '#ffffff', sashColor: '#ffd97d', emissive: '#fef3c7', emissiveIntensity: 0.22, scale: 1.0, gender: 'female', hasLongHair: true });
      eternalMom.group.position.set(0.75, 0.05, 2.1);
      eternalMom.group.lookAt(0, 0.05, -8);
      const eternalChild = createRealisticCharacter({ archetype: 'male', robeColor: '#ffffff', sashColor: '#fef08a', emissive: '#fef3c7', emissiveIntensity: 0.22, scale: 0.66 });
      eternalChild.group.position.set(0, 0.05, 2.35);
      eternalChild.group.lookAt(0, 0.05, -8);
      root.add(eternalDad.group, eternalMom.group, eternalChild.group);

      // Familias y personas glorificadas caminando y regocijándose
      const crowd = [];
      for (let i = 0; i < 36; i++) {
        const ring = 4.8 + (i % 3) * 2.8;
        const angle = (i / 36) * Math.PI * 1.3 - Math.PI * 0.15;
        const fig = createRealisticCharacter({
          robeColor: '#ffffff',
          sashColor: i % 3 === 0 ? '#ffd97d' : null,
          emissive: '#ffe89c',
          emissiveIntensity: 0.5,
          scale: i % 5 === 4 ? 0.66 : 0.95,
          gender: i % 2 === 0 ? 'male' : 'female'
        });
        fig.group.position.set(Math.cos(angle) * ring, 0, Math.sin(angle) * ring + 2);
        fig.group.lookAt(0, 0, -8);
        fig.head.rotation.x = -0.08;
        fig.baseX = fig.group.position.x;
        root.add(fig.group);
        crowd.push(fig);
      }

      animatables.push((t) => {
        celTime.value = t;
        celSunCorona.scale.setScalar(1.0 + Math.sin(t * 1.6) * 0.06);
        celThroneHalo.rotation.z = t * 0.16;
        celMotes.rotation.y = t * 0.03;
        degreeRings.forEach((dr, i) => {
          dr.rotation.z = t * (i % 2 === 0 ? 0.12 : -0.09);
        });

        god.rightArm.shoulder.rotation.x = -0.65 + Math.sin(t * 1.1) * 0.1;
        jesus.rightArm.shoulder.rotation.x = -0.55 + Math.cos(t * 1.2) * 0.1;
        angels.forEach((a, idx) => {
          a.group.position.y = 2.4 + (idx % 2) * 0.6 + Math.sin(t * 2 + idx) * 0.25;
        });
        crowd.forEach((f, idx) => {
          if (idx % 3 === 0) {
            f.group.position.x = f.baseX + Math.sin(t * 0.55 + f.phase) * 0.7;
          } else {
            f.leftArm.shoulder.rotation.x = -0.45 - Math.sin(t * 1.6 + f.phase) * 0.35;
            f.rightArm.shoulder.rotation.x = -0.45 - Math.sin(t * 1.6 + f.phase) * 0.35;
          }
        });
      });
      break;
    }

    case 'terrestrial': {
      // Reino Terrestre: santuario plateado y zafiro de Blender + Gloria de la Luna GLSL (D. y C. 76:71, 77)
      loadStageGLB('models/stage_terrestrial.glb', root);

      const terTime = { value: 0 };

      // Gran Luna llena luminosa en lo alto del santuario con corona Fresnel plateada
      const moonGroup = new THREE.Group();
      moonGroup.position.set(0, 9.6, -11.8);
      const moonSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 32, 32),
        new THREE.MeshStandardMaterial({
          map: getStoneTexture('#e0e7ff', '#94a3b8'),
          emissive: '#c7d2fe',
          emissiveIntensity: 0.48,
          roughness: 0.55
        })
      );
      const moonCorona = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 28, 24),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color('#a5b4fc') } },
          vertexShader: /* glsl */ `
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalW = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uColor;
            varying vec3 vNormalW;
            varying vec3 vWorldPos;
            void main() {
              vec3 V = normalize(cameraPosition - vWorldPos);
              float glow = pow(max(dot(normalize(vNormalW), V), 0.0), 2.2);
              gl_FragColor = vec4(uColor, glow * 0.52);
            }
          `
        })
      );
      const moonLight = new THREE.PointLight('#c7d2fe', 2.2, 42);
      moonGroup.add(moonSphere, moonCorona, moonLight);
      root.add(moonGroup);

      // Haz de luz Fresnel plateado-celeste sobre Jesucristo ministrando en el centro
      const terBeamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: terTime,
          uColor: { value: new THREE.Color('#c7d2fe') }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
            float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
            float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.7);
            gl_FragColor = vec4(uColor, edge * vFade * shimmer * 0.20);
          }
        `
      });
      const terBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.2, 15.0, 24, 1, true), terBeamMat);
      terBeam.position.set(0, 7.5, 0);
      root.add(terBeam);

      // Anillo lunar girando suavemente en lo alto
      const lunarSkyRing = new THREE.Mesh(
        new THREE.TorusGeometry(6.8, 0.05, 10, 64),
        new THREE.MeshBasicMaterial({ color: '#c7d2fe', transparent: true, opacity: 0.35 })
      );
      lunarSkyRing.rotation.x = Math.PI / 2 + 0.12;
      lunarSkyRing.position.set(0, 9.2, -1.0);
      root.add(lunarSkyRing);

      // Reflejo lunar GLSL en el piso del patio central
      const lunarFloorMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: terTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float wave = 0.5 + 0.5 * sin(r * 16.0 - uTime * 1.4);
            float fade = 1.0 - smoothstep(0.2, 1.0, r);
            vec3 col = mix(vec3(0.45, 0.58, 0.95), vec3(0.88, 0.92, 1.0), wave);
            gl_FragColor = vec4(col, fade * (0.08 + 0.09 * wave));
          }
        `
      });
      const lunarFloorGlow = new THREE.Mesh(new THREE.CircleGeometry(7.8, 48), lunarFloorMat);
      lunarFloorGlow.rotation.x = -Math.PI / 2;
      lunarFloorGlow.position.set(0, 0.04, 0);
      root.add(lunarFloorGlow);

      // Estrado circular de alabastro y plata para Jesucristo ministrando
      const alabMat = new THREE.MeshStandardMaterial({ map: getMarbleTexture('#e2e8f0', '#94a3b8'), roughness: 0.24 });
      const silverMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.22 });
      const terDais = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 0.26, 32), alabMat);
      terDais.position.y = 0.13;
      terDais.receiveShadow = true;
      const terDaisTrim = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.04, 8, 40), silverMat);
      terDaisTrim.rotation.x = Math.PI / 2;
      terDaisTrim.position.y = 0.26;
      root.add(terDais, terDaisTrim);

      // Partículas plateadas de luz lunar flotando suavemente
      const tMoteCount = 200;
      const tMotePos = new Float32Array(tMoteCount * 3);
      for (let i = 0; i < tMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.5 + ((i * 3.41) % 12.0);
        tMotePos[i * 3] = Math.cos(a) * rad;
        tMotePos[i * 3 + 1] = 0.5 + ((i * 2.13) % 9.5);
        tMotePos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const tMoteGeo = new THREE.BufferGeometry();
      tMoteGeo.setAttribute('position', new THREE.BufferAttribute(tMotePos, 3));
      const terMotes = new THREE.Points(
        tMoteGeo,
        new THREE.PointsMaterial({ color: '#e0e7ff', size: 0.095, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(terMotes);

      // Árboles serenos en tonos verde-azulado bajo la luz de la luna
      [
        [-7.5, -6.5],
        [7.5, -6.5],
        [-10.5, 0.2],
        [10.5, 0.2]
      ].forEach(([tx, tz]) => {
        const tree = createOrganicTree({
          trunkColor: '#475569',
          foliageColor: '#3b7a75',
          scale: 1.05,
          timeUniform: terTime
        });
        tree.position.set(tx, 0, tz);
        root.add(tree);
      });

      // Casas sencillas (sin columnas doradas ni brillo intenso)
      [
        [-9, -3],
        [-9.5, 3.5],
        [9, -3],
        [9.5, 3.5]
      ].forEach(([x, z]) => {
        const house = createHouse({
          ornate: false,
          wallColor: '#cbd5e1',
          roofColor: '#64748b',
          emissive: '#000000',
          scale: 0.92
        });
        house.position.set(x, 0, z);
        house.lookAt(0, 0, 0);
        root.add(house);
      });

      const christ = createRealisticCharacter({
        archetype: 'jesus',
        robeColor: '#ffffff',
        skinColor: '#eab696',
        hairColor: '#4a3525',
        sashColor: '#a5b4fc',
        emissive: '#e0e7ff',
        emissiveIntensity: 0.28,
        scale: 1.25,
        hasBeard: true,
        hasLongHair: true,
        isSpirit: false
      });
      christ.group.position.set(0, 0.26, 0);
      root.add(christ.group);

      const people = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const r = 3.6 + (i % 3) * 2.0;
        const fig = createRealisticCharacter({
          robeColor: i % 2 === 0 ? '#e0e7ff' : '#f1f5f9',
          scale: 0.92,
          gender: i % 2 === 0 ? 'male' : 'female',
          hasLongHair: i % 2 === 1
        });
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        fig.group.lookAt(0, 0, 0);
        fig.head.rotation.x = -0.05;
        root.add(fig.group);
        people.push(fig);
      }

      animatables.push((t) => {
        terTime.value = t;
        moonSphere.rotation.y = t * 0.08;
        moonCorona.scale.setScalar(1.0 + Math.sin(t * 1.5) * 0.05);
        lunarSkyRing.rotation.z = t * 0.10;
        terMotes.rotation.y = t * 0.035;

        christ.rightArm.shoulder.rotation.x = -0.65 + Math.sin(t * 1.3) * 0.12;
        christ.leftArm.shoulder.rotation.x = -0.4 + Math.cos(t * 1.2) * 0.08;
        christ.head.rotation.y = Math.sin(t * 0.55) * 0.22;

        people.forEach((p, idx) => {
          p.head.rotation.y = Math.sin(t * 0.9 + idx * 0.7) * 0.10;
        });
      });
      break;
    }

    case 'telestial': {
      // Reino Telestial: observatorio estelar amatista y plata de Blender + Gloria de las Estrellas GLSL (D. y C. 76:81, 89)
      loadStageGLB('models/stage_telestial.glb', root);

      const telTime = { value: 0 };

      // Haz de luz Fresnel violáceo-celeste descendiendo sobre el centro (ministración del Espíritu Santo)
      const telBeamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: telTime,
          uColor: { value: new THREE.Color('#c084fc') }
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            vNormalW = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform vec3 uColor;
          varying vec2 vUv;
          varying vec3 vNormalW;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
            float vFade = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
            float shimmer = 0.85 + 0.15 * sin(vUv.x * 14.0 + uTime * 0.8);
            gl_FragColor = vec4(uColor, edge * vFade * shimmer * 0.19);
          }
        `
      });
      const telBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 3.8, 14.5, 24, 1, true), telBeamMat);
      telBeam.position.set(0, 7.2, 0);
      root.add(telBeam);

      // Piso estelar GLSL amatista-plata bajo el patio central
      const starFloorMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: telTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float pulse = 0.5 + 0.5 * sin(r * 16.0 - uTime * 1.3);
            float fade = 1.0 - smoothstep(0.2, 1.0, r);
            vec3 col = mix(vec3(0.48, 0.28, 0.78), vec3(0.85, 0.76, 1.0), pulse);
            gl_FragColor = vec4(col, fade * (0.08 + 0.08 * pulse));
          }
        `
      });
      const starFloor = new THREE.Mesh(new THREE.CircleGeometry(7.2, 48), starFloorMat);
      starFloor.rotation.x = -Math.PI / 2;
      starFloor.position.set(0, 0.04, 0);
      root.add(starFloor);

      // Constelación 3D de estrellas brillantes en lo alto (Gloria de las Estrellas)
      const constellationGroup = new THREE.Group();
      constellationGroup.position.set(0, 8.8, -4.0);
      const star3DMat = new THREE.MeshBasicMaterial({ color: '#f3e8ff' });
      const starGlowMat = new THREE.MeshBasicMaterial({
        color: '#c084fc',
        transparent: true,
        opacity: 0.35,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const stars3D = [];
      [
        [0, 0.8, 0, 0.52],
        [-3.2, 0.3, -1.2, 0.38],
        [3.1, 0.5, -0.9, 0.42],
        [-5.2, -0.2, 1.5, 0.30],
        [5.0, -0.1, 1.8, 0.34],
        [-1.8, 1.4, -2.5, 0.32],
        [2.0, 1.3, -2.2, 0.28]
      ].forEach(([sx, sy, sz, ss], idx) => {
        const sg = new THREE.Group();
        sg.position.set(sx, sy, sz);
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(ss, 0), star3DMat);
        const aura = new THREE.Mesh(new THREE.SphereGeometry(ss * 1.75, 14, 12), starGlowMat);
        sg.add(core, aura);
        sg.userData = { baseY: sy, phase: idx * 1.1 };
        constellationGroup.add(sg);
        stars3D.push(sg);
      });
      const starOrbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(6.2, 0.045, 10, 64),
        new THREE.MeshBasicMaterial({ color: '#d8b4fe', transparent: true, opacity: 0.32 })
      );
      starOrbitRing.rotation.x = Math.PI / 2 + 0.14;
      constellationGroup.add(starOrbitRing);
      root.add(constellationGroup);

      // Partículas estelares flotando en el observatorio
      const stMoteCount = 260;
      const stMotePos = new Float32Array(stMoteCount * 3);
      for (let i = 0; i < stMoteCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.4 + ((i * 3.57) % 13.0);
        stMotePos[i * 3] = Math.cos(a) * rad;
        stMotePos[i * 3 + 1] = 0.5 + ((i * 2.31) % 10.5);
        stMotePos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const stMoteGeo = new THREE.BufferGeometry();
      stMoteGeo.setAttribute('position', new THREE.BufferAttribute(stMotePos, 3));
      const starMotes = new THREE.Points(
        stMoteGeo,
        new THREE.PointsMaterial({ color: '#e9d5ff', size: 0.10, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      root.add(starMotes);

      // Pedestal amatista central y paloma luminosa simbolizando la ministración del Espíritu Santo
      const telestialSeatMat = new THREE.MeshStandardMaterial({
        map: getStoneTexture('#645480', '#3a304d'),
        roughness: 0.78,
        metalness: 0.12
      });
      const centerPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.95, 12), telestialSeatMat);
      centerPedestal.position.set(0, 0.475, 0);
      centerPedestal.castShadow = true;
      centerPedestal.receiveShadow = true;
      const centerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.04, 8, 28),
        new THREE.MeshStandardMaterial({ color: '#d8b4fe', emissive: '#a855f7', emissiveIntensity: 0.5, metalness: 0.7, roughness: 0.25 })
      );
      centerRing.rotation.x = Math.PI / 2;
      centerRing.position.set(0, 0.96, 0);
      root.add(centerPedestal, centerRing);

      const telDove = new THREE.Group();
      telDove.position.set(0, 2.35, 0);
      const tDoveMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#e9d5ff',
        emissiveIntensity: 0.7,
        side: THREE.DoubleSide
      });
      const tdBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), tDoveMat);
      tdBody.scale.set(0.8, 0.75, 1.85);
      const tdWingShape = new THREE.Shape();
      tdWingShape.moveTo(0, 0);
      tdWingShape.quadraticCurveTo(0.24, 0.12, 0.46, 0.02);
      tdWingShape.quadraticCurveTo(0.24, -0.06, 0, -0.08);
      tdWingShape.closePath();
      const tdWingRGeo = new THREE.ShapeGeometry(tdWingShape, 6);
      tdWingRGeo.rotateX(-Math.PI / 2);
      const tdWingLGeo = tdWingRGeo.clone();
      tdWingLGeo.scale(-1, 1, 1);
      const tdWingL = new THREE.Mesh(tdWingLGeo, tDoveMat);
      tdWingL.position.x = -0.04;
      const tdWingR = new THREE.Mesh(tdWingRGeo, tDoveMat);
      tdWingR.position.x = 0.04;
      telDove.add(tdBody, tdWingL, tdWingR);
      root.add(telDove);

      const lantern = new THREE.PointLight('#d8b4fe', 2.2, 18);
      lantern.position.set(0, 2.5, 0);
      root.add(lantern);

      // Rocas orgánicas desplazadas con ruido y faroles cálidos en el perímetro
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rGeo = new THREE.IcosahedronGeometry(0.85 + (i % 2) * 0.4, 2);
        const rp = rGeo.attributes.position;
        for (let j = 0; j < rp.count; j++) {
          const vx = rp.getX(j), vy = rp.getY(j), vz = rp.getZ(j);
          const n = 0.82 + 0.28 * Math.sin(vx * 3.1 + i) * Math.cos(vz * 2.9 - vy);
          rp.setXYZ(j, vx * n, vy * n * 0.65, vz * n);
        }
        rGeo.computeVertexNormals();
        const rock = new THREE.Mesh(rGeo, telestialSeatMat);
        rock.position.set(Math.cos(a) * 8.4, 0.35, Math.sin(a) * 8.4);
        rock.castShadow = true;
        rock.receiveShadow = true;
        root.add(rock);

        // 4 faroles cálidos alternados
        if (i % 2 === 0) {
          const lp = new THREE.Group();
          lp.position.set(Math.cos(a + 0.35) * 6.8, 0, Math.sin(a + 0.35) * 6.8);
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.09, 1.55, 8),
            new THREE.MeshStandardMaterial({ color: '#4c3b66', metalness: 0.6, roughness: 0.4 })
          );
          post.position.y = 0.775;
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.16, 10, 10),
            new THREE.MeshBasicMaterial({ color: '#fde68a' })
          );
          orb.position.y = 1.65;
          lp.add(post, orb);
          root.add(lp);
        }
      }

      // 4 árboles nocturnos serenos en tonos ciruela/índigo suave
      [
        [-8.5, -5.8],
        [8.5, -5.8],
        [-9.2, 4.5],
        [9.2, 4.5]
      ].forEach(([tx, tz]) => {
        const tree = createOrganicTree({
          trunkColor: '#3f3452',
          foliageColor: '#4c3a6e',
          scale: 1.0,
          timeUniform: telTime
        });
        tree.position.set(tx, 0, tz);
        root.add(tree);
      });

      const telResidents = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = 3.2 + (i % 3) * 2.1;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r;
        const fig = createRealisticCharacter({
          robeColor: i % 3 === 0 ? '#e9d5ff' : '#d8b4fe',
          scale: 0.9,
          gender: i % 2 === 0 ? 'male' : 'female',
          hasLongHair: i % 2 === 1
        });
        if (i % 2 === 0) {
          poseSit(fig);
          const chair = new THREE.Group();
          const seatBase = new THREE.Mesh(
            new THREE.CylinderGeometry(0.30, 0.35, 0.40, 10),
            telestialSeatMat
          );
          seatBase.position.y = 0.20;
          seatBase.castShadow = true;
          seatBase.receiveShadow = true;
          const backrest = new THREE.Mesh(
            new THREE.BoxGeometry(0.50, 0.42, 0.08),
            telestialSeatMat
          );
          backrest.position.set(0, 0.56, -0.24);
          backrest.castShadow = true;
          backrest.receiveShadow = true;
          chair.add(seatBase, backrest);
          chair.position.set(px, 0, pz);
          chair.lookAt(0, 0, 0);
          root.add(chair);
        } else {
          poseKneelPray(fig);
        }
        fig.group.position.set(px, 0, pz);
        fig.group.lookAt(0, 0, 0);
        root.add(fig.group);
        telResidents.push(fig);
      }

      animatables.push((t) => {
        telTime.value = t;
        starOrbitRing.rotation.z = t * 0.12;
        starMotes.rotation.y = t * 0.035;
        stars3D.forEach((s) => {
          s.rotation.y = t * 0.6 + s.userData.phase;
          s.position.y = s.userData.baseY + Math.sin(t * 1.4 + s.userData.phase) * 0.12;
        });

        telDove.position.y = 2.35 + Math.sin(t * 1.7) * 0.1;
        telDove.rotation.y = Math.sin(t * 0.45) * 0.35;
        const flap = Math.sin(t * 6.5) * 0.38;
        tdWingL.rotation.z = flap;
        tdWingR.rotation.z = -flap;

        telResidents.forEach((res, idx) => {
          res.head.rotation.x = -0.08 + Math.sin(t * 1.1 + idx * 0.6) * 0.05;
        });
      });
      break;
    }

    case 'outer-darkness': {
      // Tinieblas de Afuera: plataforma abismal de obsidiana de Blender + vacío GLSL (D. y C. 76:32-36)
      loadStageGLB('models/stage_outer-darkness.glb', root);

      const darkTime = { value: 0 };

      // Iluminación fría y muy tenue para legibilidad sin transmitir gloria
      const dimLight = new THREE.PointLight('#64748b', 1.9, 24);
      dimLight.position.set(0, 6.5, 4);
      const emberUnderGlow = new THREE.PointLight('#7f1d1d', 1.2, 18);
      emberUnderGlow.position.set(0, 1.8, -5.5);
      root.add(dimLight, emberUnderGlow);

      // Piso de obsidiana agrietada GLSL con fisuras sombrías y brasas muy apagadas
      const obsidianFloorMat = new THREE.ShaderMaterial({
        uniforms: { uTime: darkTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float crack1 = abs(sin(p.x * 11.0 + sin(p.y * 7.0)) * cos(p.y * 11.0 - cos(p.x * 6.0)));
            float crackMask = 1.0 - smoothstep(0.0, 0.09, crack1);
            float pulse = 0.45 + 0.55 * sin(uTime * 1.1 + r * 4.0);
            vec3 base = vec3(0.035, 0.038, 0.055);
            vec3 ember = vec3(0.32, 0.05, 0.06) * pulse * (1.0 - smoothstep(0.35, 0.95, r));
            vec3 col = base + ember * crackMask;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const floor = new THREE.Mesh(new THREE.CircleGeometry(14.2, 48), obsidianFloorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.02;
      root.add(floor);

      // Neblina abismal oscura arremolinada sobre el borde del vacío
      const abyssMistMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: darkTime },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            float ang = atan(p.y, p.x);
            float swirl = 0.5 + 0.5 * sin(ang * 4.0 + r * 7.0 - uTime * 0.5);
            float band = smoothstep(0.32, 0.72, r) * (1.0 - smoothstep(0.78, 1.0, r));
            vec3 col = mix(vec3(0.05, 0.04, 0.08), vec3(0.16, 0.06, 0.08), swirl * 0.45);
            gl_FragColor = vec4(col, band * (0.35 + 0.25 * swirl));
          }
        `
      });
      const abyssMist = new THREE.Mesh(new THREE.CircleGeometry(15.5, 48), abyssMistMat);
      abyssMist.rotation.x = -Math.PI / 2;
      abyssMist.position.y = 0.14;
      root.add(abyssMist);

      // Monolitos fracturados de obsidiana alrededor del abismo
      const obsidianMat = new THREE.MeshStandardMaterial({
        map: getStoneTexture('#1e1b24', '#09090d'),
        roughness: 0.85,
        metalness: 0.2
      });
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.25;
        const rad = 8.4 + (i % 2) * 1.6;
        const h = 1.6 + (i % 3) * 1.1;
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.65 + (i % 2) * 0.25, h, 5), obsidianMat);
        shard.position.set(Math.cos(a) * rad, h * 0.45, Math.sin(a) * rad);
        shard.rotation.set((i % 2 === 0 ? 0.15 : -0.12), a, (i % 3 - 1) * 0.16);
        shard.castShadow = true;
        shard.receiveShadow = true;
        root.add(shard);
      }

      // Risco de obsidiana al fondo donde permanece Lucifer (Satanás)
      const cragGeo = new THREE.IcosahedronGeometry(1.9, 2);
      const cPos = cragGeo.attributes.position;
      for (let i = 0; i < cPos.count; i++) {
        const vx = cPos.getX(i), vy = cPos.getY(i), vz = cPos.getZ(i);
        const n = 0.8 + 0.3 * Math.sin(vx * 2.8 + vz * 2.3);
        cPos.setXYZ(i, vx * n * 1.25, Math.max(0, vy * 0.65), vz * n);
      }
      cragGeo.computeVertexNormals();
      const crag = new THREE.Mesh(cragGeo, obsidianMat);
      crag.position.set(0, 0, -5.8);
      root.add(crag);

      const satan = createRealisticCharacter({
        archetype: 'lucifer',
        robeColor: '#1f1218',
        skinColor: '#6c757d',
        hairColor: '#0b090a',
        sashColor: '#450a0a',
        emissive: '#3b0712',
        emissiveIntensity: 0.25,
        scale: 1.16,
        hasWings: true,
        isSpirit: true
      });
      satan.group.position.set(0, 1.05, -5.8);
      satan.group.lookAt(0, 1.05, 4);
      satan.leftArm.shoulder.rotation.set(-0.35, 0, 0.25);
      satan.rightArm.shoulder.rotation.set(-0.35, 0, -0.25);
      root.add(satan.group);

      // Anillo oscuro fracturado flotando en lo alto (ausencia de gloria)
      const voidRing = new THREE.Mesh(
        new THREE.TorusGeometry(6.4, 0.07, 8, 40, Math.PI * 1.55),
        new THREE.MeshBasicMaterial({ color: '#450a0a', transparent: true, opacity: 0.45 })
      );
      voidRing.rotation.x = Math.PI / 2 + 0.16;
      voidRing.position.set(0, 8.2, -1.5);
      root.add(voidRing);

      // Diminuto destello lejano de gloria inalcanzable en lo más alto del firmamento
      const distantLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 12, 12),
        new THREE.MeshBasicMaterial({ color: '#fef3c7', transparent: true, opacity: 0.65 })
      );
      distantLight.position.set(0, 14.5, -16.0);
      root.add(distantLight);

      // Cenizas y brasas apagadas cayendo lentamente en el vacío
      const ashCount = 180;
      const ashPos = new Float32Array(ashCount * 3);
      for (let i = 0; i < ashCount; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const rad = 1.2 + ((i * 3.19) % 12.0);
        ashPos[i * 3] = Math.cos(a) * rad;
        ashPos[i * 3 + 1] = 0.3 + ((i * 1.93) % 9.5);
        ashPos[i * 3 + 2] = Math.sin(a) * rad;
      }
      const ashGeo = new THREE.BufferGeometry();
      ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
      const ashMotes = new THREE.Points(
        ashGeo,
        new THREE.PointsMaterial({ color: '#6b7280', size: 0.085, transparent: true, opacity: 0.55, depthWrite: false })
      );
      root.add(ashMotes);

      const weepers = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = 2.8 + (i % 2) * 2.4;
        const fig = createRealisticCharacter({
          robeColor: i % 2 === 0 ? '#2b2d38' : '#343a40',
          skinColor: '#6c757d',
          emissive: '#000000',
          scale: 0.95
        });
        poseWeep(fig);
        fig.group.position.set(Math.cos(a) * r, 0, Math.sin(a) * r + 0.8);
        fig.group.lookAt(0, 0, 0.8);
        root.add(fig.group);
        weepers.push(fig);
      }

      animatables.push((t) => {
        darkTime.value = t;
        voidRing.rotation.z = t * 0.06;
        ashMotes.rotation.y = -t * 0.03;
        emberUnderGlow.intensity = 1.0 + Math.sin(t * 1.4) * 0.25;
        satan.head.rotation.y = Math.sin(t * 0.5) * 0.14;
        weepers.forEach((f, idx) => {
          f.torsoPivot.rotation.x = 0.48 + Math.sin(t * 3 + idx) * 0.06;
        });
      });
      break;
    }
  }

  return { root, animatables, interactiveObjects, subSteps, setSubStep };
}
