import * as THREE from 'three';
import { getGrassTexture, getStoneTexture } from './textures.js';

// Hash & 2D fBm noise determinista para terreno y rocas
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function streamCenterX(z) {
  return -5.8 + Math.sin(z * 0.25) * 1.15 - Math.max(0, -z - 2) * 0.22;
}

export function getEdenTerrainHeight(x, z) {
  const r = Math.sqrt(x * x + z * z);
  const sx = streamCenterX(z);
  const distStream = Math.abs(x - sx);

  // Mantener plano el claro central y el sendero de piedras
  const centerFlat = THREE.MathUtils.smoothstep(r, 4.5, 13.5);
  const hill = (fbm2(x * 0.14 + 4.2, z * 0.14 - 1.7, 4) - 0.35) * 4.4 * centerFlat;

  // Cauce del río a la izquierda
  const riverCarve = distStream < 2.2 ? (1 - THREE.MathUtils.smoothstep(distStream, 0.7, 2.2)) * 0.55 : 0;

  // Cascada elevada al fondo del río
  const waterfallRise = z < -6.5 && distStream < 4.5 ? THREE.MathUtils.smoothstep(-z, 6.5, 14.0) * 3.2 : 0;

  return Math.max(-0.55, hill + waterfallRise - riverCarve);
}

/**
 * Construye el entorno procedural realista del Jardín de Edén en Three.js:
 * - Terreno fBm con colores por vértice (sendero, musgo, pradera, roca)
 * - Río y cascada con ShaderMaterial GLSL (olas, Fresnel y espuma)
 * - Pasto instanciado (12,000 briznas) animado con viento en vertex shader
 * - Rocas orgánicas desplazadas con ruido
 * - Rayos de luz volumétricos (God Rays) y partículas de polen/luciérnagas
 */
export function buildProceduralEdenEnvironment() {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 } };

  // 1. Terreno procedural fBm
  const terrainGeo = new THREE.PlaneGeometry(44, 44, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cMeadow = new THREE.Color('#3b6e34');
  const cMoss = new THREE.Color('#5a8f3d');
  const cPath = new THREE.Color('#7d674d');
  const cRock = new THREE.Color('#6a7076');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getEdenTerrainHeight(x, z);
    posAttr.setY(i, y);

    const sx = streamCenterX(z);
    const distStream = Math.abs(x - sx);
    const pathDist = Math.abs(x - Math.sin(z * 0.45) * 0.55);

    tmpColor.copy(cMeadow).lerp(cMoss, fbm2(x * 0.3, z * 0.3, 2));
    if (z > -2.5 && z < 10.5 && pathDist < 1.35) {
      tmpColor.lerp(cPath, 1 - THREE.MathUtils.smoothstep(pathDist, 0.35, 1.35));
    }
    if (distStream < 2.6 || y > 1.6) {
      const rockMix = distStream < 2.6 ? 0.55 * (1 - distStream / 2.6) : THREE.MathUtils.smoothstep(y, 1.6, 3.2);
      tmpColor.lerp(cRock, rockMix);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: getGrassTexture(),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Shader GLSL de Agua (río sinuoso + laguna + cascada)
  const waterShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: uniforms.uTime,
      uDeepColor: { value: new THREE.Color('#0c4a6e') },
      uShallowColor: { value: new THREE.Color('#38bdf8') },
      uFoamColor: { value: new THREE.Color('#f0f9ff') }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.y += sin(pos.x * 2.4 + uTime * 2.2) * 0.018 + cos(pos.z * 2.8 - uTime * 1.9) * 0.018;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p) {
        return sin(p.x * 4.5 + uTime * 2.6) * cos(p.y * 5.2 - uTime * 3.1);
      }

      void main() {
        float w1 = wave(vWorldPos.xz * 0.9);
        float w2 = wave(vWorldPos.xz * 1.7 + vec2(1.4, -2.1));
        float ripple = 0.5 + 0.25 * (w1 + w2);

        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(ripple * 0.75 + 0.2, 0.0, 1.0));

        // Espuma cerca de los bordes y en la zona de caída de cascada
        float edgeFoam = smoothstep(0.36, 0.5, abs(vUv.x - 0.5));
        float cascadeFoam = smoothstep(-5.0, -7.2, vWorldPos.z) * 0.65;
        float shimmer = pow(max(0.0, ripple), 6.0) * 0.45;
        vec3 col = mix(baseCol, uFoamColor, clamp(edgeFoam * 0.6 + cascadeFoam + shimmer, 0.0, 0.92));

        gl_FragColor = vec4(col, 0.86);
      }
    `
  });

  // Geometría del río siguiendo el cauce
  const riverPts = [];
  for (let z = -7.2; z <= 14.0; z += 0.8) {
    riverPts.push(new THREE.Vector3(streamCenterX(z), -0.06, z));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverPts);
  const riverGeo = new THREE.TubeGeometry(riverCurve, 56, 1.45, 8, false);
  riverGeo.scale(1.0, 0.05, 1.0);
  const riverMesh = new THREE.Mesh(riverGeo, waterShaderMat);
  riverMesh.position.y = 0.02;
  group.add(riverMesh);

  // Cascada cayendo desde z=-9.5 hacia z=-7.2
  const fallGeo = new THREE.PlaneGeometry(2.6, 3.6, 16, 16);
  const fallMesh = new THREE.Mesh(fallGeo, waterShaderMat);
  fallMesh.position.set(streamCenterX(-7.5), 1.45, -7.8);
  fallMesh.rotation.x = -0.35;
  group.add(fallMesh);

  // 3. Rocas orgánicas desplazadas con ruido a lo largo de la orilla y cascada
  const rockMat = new THREE.MeshStandardMaterial({
    map: getStoneTexture('#7c8288', '#4b5157'),
    roughness: 0.88,
    metalness: 0.05
  });
  const rockPositions = [
    [-7.8, -7.2, 1.35], [-4.1, -6.8, 1.15], [-8.0, -3.5, 0.9], [-3.8, -1.8, 0.75],
    [-8.2, 2.2, 1.05], [-3.5, 3.8, 0.82], [-8.8, 6.5, 1.1], [6.8, -5.2, 1.25], [8.5, 4.5, 0.95]
  ];
  rockPositions.forEach(([rx, rz, rs], idx) => {
    const rGeo = new THREE.IcosahedronGeometry(rs, 2);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const vx = rp.getX(i);
      const vy = rp.getY(i);
      const vz = rp.getZ(i);
      const d = 0.78 + 0.42 * fbm2(vx * 2.1 + idx, vz * 2.1 - vy, 3);
      rp.setXYZ(i, vx * d, vy * d * 0.72, vz * d);
    }
    rGeo.computeVertexNormals();
    const rock = new THREE.Mesh(rGeo, rockMat);
    rock.position.set(rx, Math.max(0, getEdenTerrainHeight(rx, rz)) + rs * 0.28, rz);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });

  // 4. Pasto instanciado (12,000 briznas) animado con viento
  const bladeCount = 12000;
  const bladeGeo = new THREE.ConeGeometry(0.032, 0.34, 3);
  bladeGeo.translate(0, 0.17, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#4f8a36',
    roughness: 0.75,
    side: THREE.DoubleSide
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float hFactor = clamp(position.y / 0.34, 0.0, 1.0);
      vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 2.6 + instWorld.x * 0.7 + instWorld.z * 0.5) * 0.11 * hFactor * hFactor;
      transformed.x += sway;
      transformed.z += sway * 0.5;
      `
    );
  };

  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, bladeCount);
  grassInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const bladeCol = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < bladeCount * 2 && placed < bladeCount; i++) {
    const x = (hash2(i * 1.13, 3.7) - 0.5) * 34;
    const z = (hash2(7.9, i * 1.71) - 0.5) * 34;
    const distStream = Math.abs(x - streamCenterX(z));
    const pathDist = Math.abs(x - Math.sin(z * 0.45) * 0.55);
    if (distStream < 1.9 || (z > -2.0 && z < 10.5 && pathDist < 1.05)) continue;

    const y = getEdenTerrainHeight(x, z);
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.y = hash2(i, 9.1) * Math.PI * 2;
    const sc = 0.65 + hash2(i, 2.3) * 0.85;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placed, dummy.matrix);

    bladeCol.setHSL(0.26 + hash2(i, 4.4) * 0.06, 0.48, 0.28 + hash2(i, 5.5) * 0.16);
    grassInst.setColorAt(placed, bladeCol);
    placed++;
  }
  grassInst.count = placed;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  group.add(grassInst);

  // 5. Rayos de luz volumétricos (God Rays) desde el amanecer
  const rayMat = new THREE.MeshBasicMaterial({
    color: '#ffe8a3',
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  [
    [2.5, 6.5, -3.0, 2.6],
    [-1.8, 6.8, -1.5, 2.2],
    [5.2, 6.2, -5.0, 3.0],
    [-4.2, 6.0, 1.5, 2.0]
  ].forEach(([rx, ry, rz, rr]) => {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.35, rr, 16, 16, 1, true), rayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = 0.38;
    ray.rotation.x = 0.18;
    group.add(ray);
  });

  // 6. Partículas de polen / luciérnagas doradas
  const pCount = 450;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (hash2(i, 11.1) - 0.5) * 24;
    pPos[i * 3 + 1] = 0.4 + hash2(i, 22.2) * 5.5;
    pPos[i * 3 + 2] = (hash2(i, 33.3) - 0.5) * 24;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: '#fff3b0',
    size: 0.09,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const fireflies = new THREE.Points(pGeo, pMat);
  group.add(fireflies);

  const update = (t) => {
    uniforms.uTime.value = t;
    fireflies.rotation.y = t * 0.025;
    fireflies.position.y = Math.sin(t * 0.8) * 0.15;
  };

  return { group, update };
}
