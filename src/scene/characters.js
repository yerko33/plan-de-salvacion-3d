import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getFabricTexture } from './textures.js';
import { normalizeAndEnhanceGLB, createCharacterUpdater } from '../characters/AICharacter.js';

const MODEL_CACHE = new Map();
let preloadPromise = null;

const ARCHETYPE_FILES = {
  male: 'models/char_male.glb',
  female: 'models/char_female.glb',
  jesus: 'models/char_jesus.glb',
  father: 'models/char_father.glb',
  angel: 'models/char_angel.glb',
  lucifer: 'models/char_lucifer.glb'
};

/**
 * Precarga los modelos de personajes exportados desde Blender (.glb)
 * para instanciarlos sincrónicamente en las escenas.
 */
export function preloadCharacterModels() {
  if (preloadPromise) return preloadPromise;
  const loader = new GLTFLoader();
  const base = import.meta.env?.BASE_URL || '/';
  const entries = Object.entries(ARCHETYPE_FILES).map(([key, relPath]) =>
    new Promise((resolve) => {
      loader.load(
        `${base}${relPath}`,
        (gltf) => {
          normalizeAndEnhanceGLB(gltf.scene, { targetHeight: 1.75, enhanceMaterials: true });
          MODEL_CACHE.set(key, { scene: gltf.scene, animations: gltf.animations || [] });
          resolve();
        },
        undefined,
        () => resolve() // Fallback procedural si falla la carga
      );
    })
  );
  preloadPromise = Promise.all(entries);
  return preloadPromise;
}

// Iniciar precarga automáticamente al importar el módulo
preloadCharacterModels();

function pickArchetype({ archetype, robeColor, hasBeard, hasLongHair, hasWings, gender }) {
  if (archetype && ARCHETYPE_FILES[archetype]) return archetype;
  if (hasWings) {
    const c = new THREE.Color(robeColor);
    const luma = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    return luma < 0.3 ? 'lucifer' : 'angel';
  }
  if (hasBeard && hasLongHair) return 'jesus';
  if (gender === 'female') return 'female';
  return 'male';
}

function createFromBlenderGLB(archetype, opts) {
  const cached = MODEL_CACHE.get(archetype);
  if (!cached) return null;
  const template = cached.scene || cached;
  const animations = cached.animations || [];

  const {
    robeColor,
    skinColor,
    hairColor,
    sashColor,
    emissive,
    emissiveIntensity,
    scale,
    opacity,
    isSpirit,
    hasBeard,
    hasLongHair,
    gender
  } = opts;

  const group = new THREE.Group();
  const modelRoot = template.clone(true);
  group.add(modelRoot);

  const transparent = opacity < 1;
  const robeMat = new THREE.MeshStandardMaterial({
    color: robeColor,
    map: isSpirit ? null : getFabricTexture(robeColor),
    emissive,
    emissiveIntensity,
    roughness: isSpirit ? 0.35 : 0.72,
    metalness: 0.04,
    transparent,
    opacity
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    emissive: isSpirit ? emissive : '#3b1c0a',
    emissiveIntensity: isSpirit ? Math.min(0.12, emissiveIntensity * 0.25) : 0.06,
    roughness: 0.45,
    metalness: 0.02,
    transparent,
    opacity
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    emissive: isSpirit ? emissive : '#000000',
    emissiveIntensity: isSpirit ? Math.min(0.08, emissiveIntensity * 0.15) : 0,
    roughness: 0.8,
    transparent,
    opacity
  });

  const sashMat = sashColor
    ? new THREE.MeshStandardMaterial({
        color: sashColor,
        emissive: sashColor,
        emissiveIntensity: 0.3,
        roughness: 0.6,
        transparent,
        opacity
      })
    : robeMat;

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    const matName = obj.material?.name || '';
    if (matName.startsWith('RobeMat')) obj.material = robeMat;
    else if (matName.startsWith('SkinMat')) obj.material = skinMat;
    else if (matName.startsWith('HairMat')) obj.material = hairMat;
    else if (matName.startsWith('SashMat')) obj.material = sashMat;
    else if (obj.material) {
      obj.material = obj.material.clone();
      if (transparent) {
        obj.material.transparent = true;
        obj.material.opacity = opacity;
      }
    }
  });

  const findNode = (name) => modelRoot.getObjectByName(name);
  const sashObj = findNode('sash');
  if (sashObj && !sashColor) sashObj.visible = false;
  const beardObj = findNode('beard');
  if (beardObj && !hasBeard) beardObj.visible = false;
  const hairLongObj = findNode('hairLong');
  if (hairLongObj && !hasLongHair && gender !== 'female') hairLongObj.visible = false;

  const hipPivot = findNode('hipPivot') || new THREE.Group();
  const torsoPivot = findNode('torsoPivot') || new THREE.Group();
  const skirt = findNode('skirt') || new THREE.Group();
  const head = findNode('headGroup') || new THREE.Group();

  // Diferenciación clara entre silueta femenina y masculina
  if (gender === 'female') {
    torsoPivot.scale.set(0.84, 0.96, 0.88);
    skirt.scale.set(1.16, 1.02, 1.14);
    head.scale.set(0.94, 0.96, 0.94);
    if (hairLongObj) {
      hairLongObj.visible = true;
      // Desplazar atrás (-Z) y aplanar profundidad para que caiga por la espalda sin parecer barba
      hairLongObj.position.z -= 0.055;
      hairLongObj.scale.set(0.92, 1.18, 0.52);
    }
  } else {
    torsoPivot.scale.set(1.10, 1.02, 0.98);
    skirt.scale.set(0.92, 1.0, 0.92);
    if (hairLongObj && hairLongObj.visible) {
      hairLongObj.position.z -= 0.05;
      hairLongObj.scale.set(0.92, 1.02, 0.52);
    }
  }

  const leftArm = {
    shoulder: findNode('leftArm_shoulder') || new THREE.Group(),
    elbow: findNode('leftArm_elbow') || new THREE.Group()
  };
  const rightArm = {
    shoulder: findNode('rightArm_shoulder') || new THREE.Group(),
    elbow: findNode('rightArm_elbow') || new THREE.Group()
  };
  const leftLeg = {
    legPivot: findNode('leftLeg_legPivot') || new THREE.Group(),
    kneePivot: findNode('leftLeg_kneePivot') || new THREE.Group()
  };
  const rightLeg = {
    legPivot: findNode('rightLeg_legPivot') || new THREE.Group(),
    kneePivot: findNode('rightLeg_kneePivot') || new THREE.Group()
  };

  group.scale.setScalar(scale);

  const phase = Math.random() * Math.PI * 2;
  const { update } = createCharacterUpdater(modelRoot, {
    animations,
    isSpirit,
    phase
  });
  group.userData.updateCharacter = update;

  return {
    group,
    hipPivot,
    torsoPivot,
    skirt,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    phase
  };
}

function createAnatomicalCharacter({
  archetype = null,
  robeColor = '#f1f5f9',
  skinColor = '#eab696',
  hairColor = '#3b281c',
  sashColor = null,
  emissive = '#ffe8a3',
  emissiveIntensity = 0.12,
  scale = 1,
  opacity = 1,
  isSpirit = false,
  hasBeard = false,
  hasLongHair = false,
  hasWings = false,
  gender = 'male'
} = {}) {
  const group = new THREE.Group();
  const transparent = opacity < 1;
  const isFemale = gender === 'female';

  const robeMat = new THREE.MeshStandardMaterial({
    color: robeColor,
    map: isSpirit ? null : getFabricTexture(robeColor),
    emissive,
    emissiveIntensity,
    roughness: 0.72,
    metalness: 0.04,
    transparent,
    opacity
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(robeColor).multiplyScalar(0.72),
    map: isSpirit ? null : getFabricTexture(robeColor),
    emissive,
    emissiveIntensity: emissiveIntensity * 0.6,
    roughness: 0.8,
    transparent,
    opacity
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    emissive: '#3b1c0a',
    emissiveIntensity: 0.05,
    roughness: 0.44,
    metalness: 0.02,
    transparent,
    opacity
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.82,
    transparent,
    opacity
  });

  // Pelvis anatómica
  const hipPivot = new THREE.Group();
  hipPivot.position.y = 0.84;
  group.add(hipPivot);

  const pelvis = new THREE.Mesh(
    new THREE.SphereGeometry(isFemale ? 0.155 : 0.15, 16, 12),
    pantsMat
  );
  pelvis.scale.set(1.12, 0.75, 0.78);
  hipPivot.add(pelvis);

  // Túnica corta / camisa con caída vertical (sin cono hasta los pies)
  const tunicPts = [
    new THREE.Vector2(isFemale ? 0.175 : 0.165, -0.22),
    new THREE.Vector2(isFemale ? 0.165 : 0.158, -0.10),
    new THREE.Vector2(isFemale ? 0.145 : 0.145, 0.02)
  ];
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(tunicPts, 20), robeMat);
  skirt.scale.set(1.12, 1.0, 0.78);
  hipPivot.add(skirt);

  // Piernas anatómicas visibles (muslo curvo + rodilla + pantorrilla + pie)
  const makeLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.095, -0.02, 0);

    const thighPts = [
      new THREE.Vector2(0.056, -0.40),
      new THREE.Vector2(0.072, -0.22),
      new THREE.Vector2(0.080, -0.04),
      new THREE.Vector2(0.068, 0.02)
    ];
    const thigh = new THREE.Mesh(new THREE.LatheGeometry(thighPts, 14), pantsMat);
    legPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.41;
    legPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), pantsMat);
    kneePivot.add(kneeCap);

    const shinPts = [
      new THREE.Vector2(0.038, -0.40),
      new THREE.Vector2(0.050, -0.24),
      new THREE.Vector2(0.058, -0.10),
      new THREE.Vector2(0.052, 0.0)
    ];
    const shin = new THREE.Mesh(new THREE.LatheGeometry(shinPts, 14), pantsMat);
    kneePivot.add(shin);

    const foot = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.05, 0.17),
      new THREE.MeshStandardMaterial({ color: '#3b281c', roughness: 0.75 })
    );
    foot.position.set(0, -0.40, 0.04);
    kneePivot.add(foot);

    hipPivot.add(legPivot);
    return { legPivot, kneePivot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Torso anatómico con LatheGeometry (cintura marcada -> pecho -> hombros)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.02;
  hipPivot.add(torsoPivot);

  const torsoPts = isFemale
    ? [
        new THREE.Vector2(0.132, 0.0),
        new THREE.Vector2(0.128, 0.12),
        new THREE.Vector2(0.155, 0.28),
        new THREE.Vector2(0.165, 0.42),
        new THREE.Vector2(0.135, 0.50),
        new THREE.Vector2(0.062, 0.54)
      ]
    : [
        new THREE.Vector2(0.145, 0.0),
        new THREE.Vector2(0.150, 0.14),
        new THREE.Vector2(0.175, 0.30),
        new THREE.Vector2(0.190, 0.43),
        new THREE.Vector2(0.155, 0.50),
        new THREE.Vector2(0.068, 0.54)
      ];
  const chest = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 22), robeMat);
  chest.scale.set(1.12, 1.0, 0.72);
  torsoPivot.add(chest);

  if (sashColor) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.136 : 0.150, isFemale ? 0.136 : 0.150, 0.055, 20),
      new THREE.MeshStandardMaterial({ color: sashColor, emissive: sashColor, emissiveIntensity: 0.25 })
    );
    belt.scale.set(1.12, 1.0, 0.74);
    belt.position.y = 0.03;
    torsoPivot.add(belt);
  }

  // Alas opcionales (para ángeles y Lucifer)
  if (hasWings) {
    const isDarkWing = archetype === 'lucifer';
    const wingMat = new THREE.MeshStandardMaterial({
      color: isDarkWing ? '#1e1b2e' : '#ffffff',
      emissive: isDarkWing ? '#7f1d1d' : '#fff3b0',
      emissiveIntensity: isDarkWing ? 0.35 : 0.5,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    [-1, 1].forEach((side) => {
      const wingGroup = new THREE.Group();
      wingGroup.position.set(side * 0.14, 0.42, -0.14);
      const upperFeather = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 5), wingMat);
      upperFeather.scale.set(1.15, 1.0, 0.22);
      upperFeather.rotation.z = side * -0.78;
      upperFeather.rotation.x = 0.22;
      upperFeather.position.set(side * 0.22, 0.14, -0.04);
      wingGroup.add(upperFeather);

      const lowerFeather = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.62, 5), wingMat);
      lowerFeather.scale.set(1.0, 1.0, 0.2);
      lowerFeather.rotation.z = side * -0.52;
      lowerFeather.rotation.x = 0.16;
      lowerFeather.position.set(side * 0.15, -0.06, -0.03);
      wingGroup.add(lowerFeather);

      torsoPivot.add(wingGroup);
    });
  }

  // Brazos anatómicos pegados al hombro
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isFemale ? 0.185 : 0.215), 0.44, 0);

    const shSphere = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 12), robeMat);
    shoulder.add(shSphere);

    const upperPts = [
      new THREE.Vector2(0.042, -0.26),
      new THREE.Vector2(0.048, -0.14),
      new THREE.Vector2(0.052, 0.0)
    ];
    const upperArm = new THREE.Mesh(new THREE.LatheGeometry(upperPts, 12), robeMat);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.26;
    shoulder.add(elbow);

    const elCap = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 10), skinMat);
    elbow.add(elCap);

    const forePts = [
      new THREE.Vector2(0.028, -0.23),
      new THREE.Vector2(0.036, -0.12),
      new THREE.Vector2(0.040, 0.0)
    ];
    const forearm = new THREE.Mesh(new THREE.LatheGeometry(forePts, 12), skinMat);
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.040, 10, 10), skinMat);
    hand.scale.set(0.75, 1.2, 0.55);
    hand.position.y = -0.25;
    elbow.add(hand);

    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Cuello y cabeza proporcionada
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.12, 12), skinMat);
  neck.position.y = 0.56;
  torsoPivot.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.71;
  torsoPivot.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.132, 20, 18), skinMat);
  cranium.scale.set(0.86, 1.06, 0.94);
  head.add(cranium);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, -0.01, 0.13);
  head.add(nose);

  const eyeWMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const irisMat = new THREE.MeshBasicMaterial({ color: '#2b2d42' });
  [-1, 1].forEach((side) => {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 10), eyeWMat);
    eyeW.scale.set(1.1, 0.75, 0.5);
    eyeW.position.set(side * 0.042, 0.022, 0.114);
    head.add(eyeW);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.010, 8, 8), irisMat);
    iris.position.set(side * 0.042, 0.022, 0.122);
    head.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.012), hairMat);
    brow.position.set(side * 0.042, 0.048, 0.118);
    head.add(brow);
  });

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.040, 0.010, 0.012),
    new THREE.MeshStandardMaterial({ color: '#a96b5e', roughness: 0.55 })
  );
  mouth.position.set(0, -0.055, 0.118);
  head.add(mouth);

  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.140, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairTop.scale.set(0.88, 1.06, 0.96);
  hairTop.rotation.x = -0.22;
  head.add(hairTop);

  if (hasLongHair || isFemale) {
    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.26, 14), hairMat);
    hairBack.scale.set(0.95, 1.0, 0.55);
    hairBack.position.set(0, -0.09, -0.085);
    head.add(hairBack);
  }

  if (hasBeard) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.14, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.095, 0.055);
    head.add(beard);
  }

  if (archetype === 'father') {
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.012, 8, 24),
      new THREE.MeshStandardMaterial({
        color: '#fde68a',
        emissive: '#fbbf24',
        emissiveIntensity: 0.85,
        roughness: 0.2
      })
    );
    halo.rotation.x = Math.PI / 2 - 0.18;
    halo.position.set(0, 0.20, -0.02);
    head.add(halo);
  }

  group.scale.setScalar(scale);
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return {
    group,
    hipPivot,
    torsoPivot,
    skirt,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    phase: Math.random() * Math.PI * 2
  };
}

/**
 * Crea un personaje 3D articulado con rostro detallado (ojos, cejas, nariz, boca, cabello/barba),
 * torso, cadera, brazos con codos y piernas con rodillas para poses realistas.
 * Usa los modelos .glb de Blender cuando están cargados, con fallback procedural.
 */
export function createRealisticCharacter({
  archetype: forcedArchetype = null,
  anatomical = false,
  robeColor = '#f1f5f9',
  skinColor = '#eab696',
  hairColor = '#3b281c',
  sashColor = null,
  emissive = '#ffe8a3',
  emissiveIntensity = 0.15,
  scale = 1,
  opacity = 1,
  isSpirit = false,
  hasBeard = false,
  hasLongHair = false,
  hasWings = false,
  gender = 'male'
} = {}) {
  const opts = {
    archetype: forcedArchetype,
    robeColor,
    skinColor,
    hairColor,
    sashColor,
    emissive,
    emissiveIntensity,
    scale,
    opacity,
    isSpirit,
    hasBeard,
    hasLongHair,
    hasWings,
    gender
  };
  if (anatomical) {
    return createAnatomicalCharacter(opts);
  }
  const archetype = pickArchetype(opts);
  const glbChar = createFromBlenderGLB(archetype, opts);
  if (glbChar) return glbChar;

  const group = new THREE.Group();
  const transparent = opacity < 1;

  const robeMat = new THREE.MeshStandardMaterial({
    color: robeColor,
    map: isSpirit ? null : getFabricTexture(robeColor),
    emissive,
    emissiveIntensity,
    roughness: isSpirit ? 0.35 : 0.68,
    metalness: 0.04,
    transparent,
    opacity
  });

  const skinMat = new THREE.MeshStandardMaterial({
    color: isSpirit ? robeColor : skinColor,
    emissive: isSpirit ? emissive : '#3b1c0a',
    emissiveIntensity: isSpirit ? emissiveIntensity * 0.72 : 0.06,
    roughness: 0.42,
    metalness: 0.02,
    transparent,
    opacity
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: isSpirit ? robeColor : hairColor,
    emissive: isSpirit ? emissive : '#000000',
    emissiveIntensity: isSpirit ? emissiveIntensity * 0.5 : 0,
    roughness: 0.85,
    transparent,
    opacity
  });

  // Raíz pélvica / cadera (permite agacharse, arrodillarse o sentarse)
  const hipPivot = new THREE.Group();
  hipPivot.position.y = 0.82;
  group.add(hipPivot);

  // Piernas articuladas (muslo + pantorrilla)
  const makeLeg = (side) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.11, 0, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.42, 12), robeMat);
    thigh.position.y = -0.21;
    legPivot.add(thigh);

    const kneePivot = new THREE.Group();
    kneePivot.position.y = -0.42;
    legPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 10, 10), robeMat);
    kneePivot.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.052, 0.4, 12), robeMat);
    shin.position.y = -0.2;
    kneePivot.add(shin);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.17), robeMat);
    foot.position.set(0, -0.39, 0.04);
    kneePivot.add(foot);

    hipPivot.add(legPivot);
    return { legPivot, kneePivot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Faldón de túnica (ocultable cuando se arrodilla o sienta si es necesario, o flexible)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.72, 18), robeMat);
  skirt.position.y = -0.36;
  hipPivot.add(skirt);

  // Torso superior pivotado desde la cintura
  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.02;
  hipPivot.add(torsoPivot);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(gender === 'female' ? 0.19 : 0.22, 0.17, 0.52, 18),
    robeMat
  );
  chest.position.y = 0.26;
  torsoPivot.add(chest);

  // Banda / manto
  if (sashColor) {
    const sash = new THREE.Mesh(
      new THREE.TorusGeometry(0.195, 0.036, 8, 24),
      new THREE.MeshStandardMaterial({ color: sashColor, emissive: sashColor, emissiveIntensity: 0.35 })
    );
    sash.position.y = 0.32;
    sash.rotation.x = Math.PI / 2.5;
    torsoPivot.add(sash);
  }

  // Alas opcionales (para ángeles en el Reino Celestial)
  if (hasWings) {
    const wingMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#fff3b0',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 4), wingMat);
      wing.position.set(side * 0.28, 0.45, -0.18);
      wing.rotation.z = side * -0.65;
      wing.rotation.x = 0.25;
      torsoPivot.add(wing);
    });
  }

  // Brazos articulados (hombro -> codo -> antebrazo -> mano)
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.47, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), robeMat);
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.27, 12), robeMat);
    upperArm.position.y = -0.135;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), skinMat);
    elbow.add(elbowCap);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.25, 12), skinMat);
    forearm.position.y = -0.125;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
    hand.scale.set(0.85, 1.25, 0.65);
    hand.position.y = -0.26;
    elbow.add(hand);

    torsoPivot.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Cuello y Cabeza con rostro detallado
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 12), skinMat);
  neck.position.y = 0.56;
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.72;
  torsoPivot.add(headGroup);

  // Cráneo ligeramente ovalado
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 20), skinMat);
  cranium.scale.set(0.92, 1.06, 0.98);
  headGroup.add(cranium);

  // Orejas
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.scale.set(0.5, 1.1, 0.7);
    ear.position.set(side * 0.142, -0.01, 0);
    headGroup.add(ear);
  });

  // Nariz esculpida
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, -0.015, 0.155);
  headGroup.add(nose);

  // Ojos (esclerótica + iris) y Cejas
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const irisMat = new THREE.MeshBasicMaterial({ color: isSpirit ? '#ffe8a3' : '#2b2d42' });
  const browMat = hairMat;

  [-1, 1].forEach((side) => {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), eyeWhiteMat);
    eyeW.scale.set(1.1, 0.75, 0.6);
    eyeW.position.set(side * 0.052, 0.025, 0.132);
    headGroup.add(eyeW);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), irisMat);
    iris.position.set(side * 0.052, 0.025, 0.143);
    headGroup.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.011, 0.015), browMat);
    brow.position.set(side * 0.052, 0.056, 0.138);
    brow.rotation.z = side * -0.08;
    headGroup.add(brow);
  });

  // Boca
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.012, 0.015),
    new THREE.MeshStandardMaterial({ color: isSpirit ? '#ffd97d' : '#a96b5e', roughness: 0.6 })
  );
  mouth.position.set(0, -0.068, 0.138);
  headGroup.add(mouth);

  // Cabello
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.163, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairTop.scale.set(0.95, 1.06, 1.0);
  hairTop.rotation.x = -0.22;
  headGroup.add(hairTop);

  if (hasLongHair || gender === 'female') {
    const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.28, 14), hairMat);
    hairBack.position.set(0, -0.1, -0.06);
    headGroup.add(hairBack);
  }

  // Barba opcional
  if (hasBeard) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 12), hairMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.11, 0.075);
    headGroup.add(beard);
  }

  group.scale.setScalar(scale);
  group.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const fig = {
    group,
    hipPivot,
    torsoPivot,
    skirt,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head: headGroup,
    phase: Math.random() * Math.PI * 2
  };

  // Si los .glb de Blender aún se estaban descargando, hidratar en cuanto terminen
  preloadCharacterModels().then(() => {
    const hydrated = createFromBlenderGLB(archetype, opts);
    if (!hydrated) return;
    // Copiar poses aplicadas al fallback
    hydrated.skirt.visible = fig.skirt.visible;
    hydrated.hipPivot.position.y = fig.hipPivot.position.y;
    hydrated.torsoPivot.rotation.copy(fig.torsoPivot.rotation);
    hydrated.head.rotation.copy(fig.head.rotation);
    hydrated.leftArm.shoulder.rotation.copy(fig.leftArm.shoulder.rotation);
    hydrated.leftArm.elbow.rotation.copy(fig.leftArm.elbow.rotation);
    hydrated.rightArm.shoulder.rotation.copy(fig.rightArm.shoulder.rotation);
    hydrated.rightArm.elbow.rotation.copy(fig.rightArm.elbow.rotation);
    hydrated.leftLeg.legPivot.rotation.copy(fig.leftLeg.legPivot.rotation);
    hydrated.leftLeg.kneePivot.rotation.copy(fig.leftLeg.kneePivot.rotation);
    hydrated.rightLeg.legPivot.rotation.copy(fig.rightLeg.legPivot.rotation);
    hydrated.rightLeg.kneePivot.rotation.copy(fig.rightLeg.kneePivot.rotation);

    while (fig.group.children.length > 0) {
      fig.group.remove(fig.group.children[0]);
    }
    while (hydrated.group.children.length > 0) {
      fig.group.add(hydrated.group.children[0]);
    }
    fig.hipPivot = hydrated.hipPivot;
    fig.torsoPivot = hydrated.torsoPivot;
    fig.skirt = hydrated.skirt;
    fig.leftArm = hydrated.leftArm;
    fig.rightArm = hydrated.rightArm;
    fig.leftLeg = hydrated.leftLeg;
    fig.rightLeg = hydrated.rightLeg;
    fig.head = hydrated.head;
    if (hydrated.group.userData.updateCharacter) {
      fig.group.userData.updateCharacter = hydrated.group.userData.updateCharacter;
    }
  });

  return fig;
}

/** Pose arrodillado orando (rodillas en el suelo y manos juntas) */
export function poseKneelPray(fig) {
  fig.skirt.visible = false;
  fig.hipPivot.position.y = 0.44;
  // Muslos hacia abajo para apoyar las rodillas en el suelo; pantorrillas dobladas hacia atrás
  fig.leftLeg.legPivot.rotation.x = 0.08;
  fig.leftLeg.kneePivot.rotation.x = 1.52;
  fig.rightLeg.legPivot.rotation.x = 0.08;
  fig.rightLeg.kneePivot.rotation.x = 1.52;
  fig.torsoPivot.rotation.x = 0.18;
  // Brazos y manos juntas frente al pecho en oración
  fig.leftArm.shoulder.rotation.set(-0.95, 0.25, -0.34);
  fig.leftArm.elbow.rotation.set(-1.35, 0, -0.22);
  fig.rightArm.shoulder.rotation.set(-0.95, -0.25, 0.34);
  fig.rightArm.elbow.rotation.set(-1.35, 0, 0.22);
  fig.head.rotation.x = 0.28;
}

/** Pose sentado */
export function poseSit(fig) {
  fig.skirt.visible = false;
  fig.hipPivot.position.y = 0.45;
  fig.leftLeg.legPivot.rotation.x = -1.45;
  fig.leftLeg.kneePivot.rotation.x = 1.45;
  fig.rightLeg.legPivot.rotation.x = -1.45;
  fig.rightLeg.kneePivot.rotation.x = 1.45;
}

/** Pose de llanto/lamento (arrodillado cubriéndose el rostro) */
export function poseWeep(fig) {
  poseKneelPray(fig);
  fig.torsoPivot.rotation.x = 0.48;
  fig.leftArm.shoulder.rotation.set(-1.6, 0, 0.3);
  fig.leftArm.elbow.rotation.x = -1.6;
  fig.rightArm.shoulder.rotation.set(-1.6, 0, -0.3);
  fig.rightArm.elbow.rotation.x = -1.6;
  fig.head.rotation.x = 0.55;
}
