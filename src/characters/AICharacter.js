import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();

/**
 * Normaliza la escala de un modelo .glb para que mida `targetHeight` unidades
 * y apoye los pies exactamente en y = 0 usando THREE.Box3, además de activar
 * sombras y mejorar la respuesta PBR de sus materiales.
 */
export function normalizeAndEnhanceGLB(modelRoot, { targetHeight = 1.75, enhanceMaterials = true } = {}) {
  modelRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(modelRoot);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.y > 0.001) {
    const scaleFactor = targetHeight / size.y;
    modelRoot.scale.multiplyScalar(scaleFactor);
    modelRoot.updateMatrixWorld(true);
  }

  const alignedBox = new THREE.Box3().setFromObject(modelRoot);
  if (Number.isFinite(alignedBox.min.y)) {
    modelRoot.position.y -= alignedBox.min.y;
  }

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    if (enhanceMaterials && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((mat) => {
        if (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) {
          mat.envMapIntensity = 0.85;
          if (typeof mat.roughness === 'number') {
            mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.18, 0.92);
          }
          mat.needsUpdate = true;
        }
      });
    }
  });

  return modelRoot;
}

/**
 * Crea un actualizador de animación por frame:
 * - Si el .glb incluye clips en `animations`, los reproduce con THREE.AnimationMixer.
 * - Si es estático, aplica respiración sutil (Y/Z), balanceo suave y flotación leve para espíritus.
 */
export function createCharacterUpdater(
  animatedRoot,
  { animations = [], isSpirit = false, phase = Math.random() * Math.PI * 2 } = {}
) {
  let mixer = null;
  if (animations && animations.length > 0) {
    mixer = new THREE.AnimationMixer(animatedRoot);
    animations.forEach((clip) => {
      mixer.clipAction(clip).play();
    });
  }

  const baseScale = animatedRoot.scale.clone();
  const basePosY = animatedRoot.position.y;

  const update = (elapsed, dt = 0.016) => {
    if (mixer) {
      mixer.update(dt);
      return;
    }

    // Respiración sutil en Y y Z
    const breath = Math.sin(elapsed * 2.1 + phase);
    animatedRoot.scale.set(
      baseScale.x,
      baseScale.y * (1 + breath * 0.012),
      baseScale.z * (1 + breath * 0.016)
    );

    // Balanceo corporal suave
    animatedRoot.rotation.z = Math.sin(elapsed * 1.15 + phase) * 0.018;

    // Flotación leve opcional para espíritus/ángeles
    if (isSpirit) {
      animatedRoot.position.y = basePosY + Math.sin(elapsed * 1.6 + phase) * 0.035;
    }
  };

  return { mixer, update };
}

/**
 * Carga un personaje .glb independiente (por ejemplo `public/models/personaje.glb`),
 * lo normaliza a ~1.75m, activa sombras/PBR y devuelve { group, mixer, update }.
 */
export function loadAICharacter(relPath = 'models/personaje.glb', options = {}) {
  const { targetHeight = 1.75, isSpirit = false } = options;
  const group = new THREE.Group();
  const base = import.meta.env?.BASE_URL || '/';
  let currentUpdater = () => {};
  let currentMixer = null;

  const ready = new Promise((resolve, reject) => {
    loader.load(
      `${base}${relPath}`,
      (gltf) => {
        const model = gltf.scene;
        normalizeAndEnhanceGLB(model, { targetHeight });
        group.add(model);

        const { mixer, update } = createCharacterUpdater(model, {
          animations: gltf.animations,
          isSpirit
        });
        currentMixer = mixer;
        currentUpdater = update;
        group.userData.updateCharacter = update;
        resolve({ group, mixer, update });
      },
      undefined,
      (err) => reject(err)
    );
  });

  group.userData.updateCharacter = (t, dt) => currentUpdater(t, dt);

  return {
    group,
    ready,
    get mixer() {
      return currentMixer;
    },
    update: (t, dt) => currentUpdater(t, dt)
  };
}
