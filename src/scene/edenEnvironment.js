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

  // Mantener plano el claro central y suprimir colinas dentro del cauce del río
  const centerFlat = THREE.MathUtils.smoothstep(r, 4.5, 13.5);
  const streamSuppress = THREE.MathUtils.smoothstep(distStream, 1.8, 4.5);
  const hill = (fbm2(x * 0.14 + 4.2, z * 0.14 - 1.7, 4) - 0.35) * 4.4 * centerFlat * streamSuppress;

  // Acantilado rocoso al fondo del escenario (z < -9.5) para que la cascada nazca de la roca
  const cliffRise = z < -9.2 ? THREE.MathUtils.smoothstep(-z, 9.2, 12.2) * 3.6 : 0;

  // Cauce del río (arriba en el acantilado y abajo en el valle hasta el borde)
  const riverCarve = distStream < 2.6 ? (1 - THREE.MathUtils.smoothstep(distStream, 0.9, 2.6)) * 0.78 : 0;

  return Math.max(-0.78, hill + cliffRise - riverCarve);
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

  // 2. Shader GLSL de Agua (río ribbon sinuoso + cascada con Fresnel, destellos solares y espuma)
  const waterShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uDeepColor: { value: new THREE.Color('#075985') },
      uShallowColor: { value: new THREE.Color('#38bdf8') },
      uSkyColor: { value: new THREE.Color('#e0f2fe') },
      uSunColor: { value: new THREE.Color('#fef08a') },
      uFoamColor: { value: new THREE.Color('#f8fafc') }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w = sin(pos.x * 3.0 + uTime * 2.4) * 0.02 + cos(pos.z * 3.2 - uTime * 2.1) * 0.02;
        pos.y += w;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      float wave(vec2 p) {
        return sin(p.x * 5.2 + uTime * 2.8) * cos(p.y * 5.8 - uTime * 3.4);
      }

      void main() {
        // Flujo direccional a lo largo del río / cascada
        vec2 flowUv = vec2(vWorldPos.x * 1.1, vWorldPos.z * 1.1 - uTime * 0.85);
        float w1 = wave(flowUv);
        float w2 = wave(flowUv * 1.85 + vec2(1.7, -2.3));
        float ripple = 0.5 + 0.25 * (w1 + w2);

        // Normal perturbada para Fresnel y brillos del sol
        vec3 N = normalize(vNormalW + vec3(w1 * 0.16, 0.0, w2 * 0.16));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        vec3 sunDir = normalize(vec3(0.6, 0.7, -0.4));
        vec3 H = normalize(sunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 48.0);

        vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(ripple * 0.8 + 0.18, 0.0, 1.0));
        waterCol = mix(waterCol, uSkyColor, clamp(fresnel * 0.65, 0.0, 0.75));
        waterCol += uSunColor * spec * 0.55;

        // Espuma en orillas y caída de cascada
        float edgeFoam = smoothstep(0.37, 0.5, abs(vUv.x - 0.5));
        float streak = 0.5 + 0.5 * sin(vUv.x * 38.0 + uTime * 2.0 + sin(vUv.y * 12.0 - uTime * 6.0));
        float cascadeZone = smoothstep(-5.2, -7.4, vWorldPos.z);
        float splashFoam = smoothstep(1.3, 0.0, abs(vWorldPos.z + 6.9)) * 0.72;
        float foam = clamp(edgeFoam * 0.65 + cascadeZone * streak * 0.65 + splashFoam, 0.0, 0.94);

        vec3 finalCol = mix(waterCol, uFoamColor, foam);
        gl_FragColor = vec4(finalCol, 0.88);
      }
    `
  });

  // Cinta suave del río inferior (desde la base de la cascada z=-9.0 hasta el borde frontal z=22.0)
  const buildRiverRibbon = (zStart, zEnd, yBase, segs = 64) => {
    const rWidSegs = 8;
    const rVerts = [];
    const rUvs = [];
    const rIdx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = zStart + t * (zEnd - zStart);
      const cx = streamCenterX(z);
      const pondBulge = z > -5 ? Math.exp(-Math.pow((z - 1.2) / 3.2, 2)) * 1.65 : 0;
      const halfW = 1.4 + pondBulge;
      for (let j = 0; j <= rWidSegs; j++) {
        const u = j / rWidSegs;
        const x = cx + (u - 0.5) * 2 * halfW;
        rVerts.push(x, yBase, z);
        rUvs.push(u, t * 5.0);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < rWidSegs; j++) {
        const a = i * (rWidSegs + 1) + j;
        const b = a + 1;
        const c = a + (rWidSegs + 1);
        const d = c + 1;
        rIdx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    geo.setIndex(rIdx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, waterShaderMat);
  };

  // Río superior sobre el acantilado (desde el borde trasero z=-22.5 hasta el salto z=-11.2)
  group.add(buildRiverRibbon(-22.5, -11.2, 3.25, 24));
  // Río inferior hasta el borde delantero del escenario (z=-9.0 a z=+22.5)
  group.add(buildRiverRibbon(-9.0, 22.5, -0.02, 76));

  // Cascada curva cayendo desde el borde del acantilado (z=-11.2, y=3.25) hasta el río inferior (z=-8.8, y=-0.05)
  const fallGeo = new THREE.PlaneGeometry(3.0, 3.6, 20, 20);
  const fPos = fallGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const fy = fPos.getY(i);
    const tDown = Math.max(0, 1.8 - fy) / 3.6;
    const curveZ = Math.pow(tDown, 1.55) * 2.1;
    fPos.setZ(i, curveZ);
  }
  fallGeo.computeVertexNormals();
  const fallMesh = new THREE.Mesh(fallGeo, waterShaderMat);
  fallMesh.position.set(streamCenterX(-10.8), 1.58, -11.1);
  group.add(fallMesh);

  // Bruma / espuma de cascada en la base del acantilado
  const mistCount = 140;
  const mistPos = new Float32Array(mistCount * 3);
  const fallX = streamCenterX(-9.2);
  for (let i = 0; i < mistCount; i++) {
    mistPos[i * 3] = fallX + (hash2(i, 41.2) - 0.5) * 3.2;
    mistPos[i * 3 + 1] = 0.08 + hash2(i, 52.3) * 1.25;
    mistPos[i * 3 + 2] = -9.1 + (hash2(i, 63.4) - 0.5) * 1.8;
  }
  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  const mistMat = new THREE.PointsMaterial({
    color: '#f0f9ff',
    size: 0.28,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });
  const mistPts = new THREE.Points(mistGeo, mistMat);
  group.add(mistPts);

  // 3. Rocas orgánicas desplazadas con ruido a lo largo de la orilla y cascada
  const rockMat = new THREE.MeshStandardMaterial({
    map: getStoneTexture('#7c8288', '#4b5157'),
    roughness: 0.88,
    metalness: 0.05
  });
  const rockPositions = [
    [streamCenterX(-10.8) - 2.3, -10.8, 2.2], [streamCenterX(-10.8) + 2.3, -10.8, 2.1],
    [streamCenterX(-12.5) - 2.6, -12.5, 2.4], [streamCenterX(-12.5) + 2.5, -12.5, 2.3],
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

  // 5. Rayos de luz volumétricos (God Rays) con shader GLSL de desvanecimiento Fresnel y vertical
  const rayMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime,
      uColor: { value: new THREE.Color('#ffe8a3') }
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
        float edgeFade = pow(abs(dot(normalize(vNormalW), V)), 1.75);
        float vFade = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.3, vUv.y);
        float shimmer = 0.8 + 0.2 * sin(vUv.x * 16.0 + uTime * 0.65);
        float alpha = edgeFade * vFade * shimmer * 0.14;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });
  [
    [2.8, 6.6, -3.2, 2.7],
    [-2.0, 6.8, -2.0, 2.3],
    [5.2, 6.2, -5.0, 3.0],
    [-4.2, 6.0, 1.5, 2.0]
  ].forEach(([rx, ry, rz, rr]) => {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.32, rr, 16, 20, 1, true), rayMat);
    ray.position.set(rx, ry, rz);
    ray.rotation.z = 0.36;
    ray.rotation.x = 0.18;
    group.add(ray);
  });

  // 5b. Helechos / arbustos frondosos instanciados con viento (anclados al terreno)
  const fernCount = 240;
  const fernGeo = new THREE.ConeGeometry(0.28, 0.52, 5);
  fernGeo.translate(0, 0.26, 0);
  const fernMat = new THREE.MeshStandardMaterial({
    color: '#3f7d3a',
    roughness: 0.82
  });
  fernMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float fh = clamp(position.y / 0.52, 0.0, 1.0);
      vec4 fw = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      transformed.x += sin(uTime * 2.1 + fw.x * 0.9 + fw.z * 0.6) * 0.06 * fh;
      `
    );
  };
  const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
  fernInst.castShadow = true;
  fernInst.receiveShadow = true;
  let fernPlaced = 0;
  for (let i = 0; i < fernCount * 3 && fernPlaced < fernCount; i++) {
    const fx = (hash2(i * 2.31, 8.1) - 0.5) * 30;
    const fz = (hash2(9.7, i * 1.93) - 0.5) * 30;
    const distStream = Math.abs(fx - streamCenterX(fz));
    const pathDist = Math.abs(fx - Math.sin(fz * 0.45) * 0.55);
    if (distStream < 2.2 || (fz > -3.5 && fz < 10.5 && pathDist < 1.6)) continue;
    const fy = getEdenTerrainHeight(fx, fz);
    dummy.position.set(fx, fy - 0.03, fz);
    dummy.rotation.set(
      (hash2(i, 1.2) - 0.5) * 0.35,
      hash2(i, 2.4) * Math.PI * 2,
      (hash2(i, 3.6) - 0.5) * 0.35
    );
    const fs = 0.7 + hash2(i, 4.8) * 0.9;
    dummy.scale.set(fs * 1.25, fs * 0.85, fs * 1.25);
    dummy.updateMatrix();
    fernInst.setMatrixAt(fernPlaced, dummy.matrix);
    bladeCol.setHSL(0.28 + hash2(i, 5.9) * 0.05, 0.46, 0.24 + hash2(i, 6.7) * 0.14);
    fernInst.setColorAt(fernPlaced, bladeCol);
    fernPlaced++;
  }
  fernInst.count = fernPlaced;
  fernInst.instanceMatrix.needsUpdate = true;
  if (fernInst.instanceColor) fernInst.instanceColor.needsUpdate = true;
  group.add(fernInst);

  // 5c. Juncos en la orilla del río y nenúfares flotantes en el estanque
  const reedMat = new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.78 });
  const cattailMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
  for (let i = 0; i < 24; i++) {
    const rz = -6.0 + i * 0.95;
    const side = i % 2 === 0 ? -1 : 1;
    const pondBulge = rz > -5 ? Math.exp(-Math.pow((rz - 1.2) / 3.2, 2)) * 1.65 : 0;
    const rx = streamCenterX(rz) + side * (1.38 + pondBulge + hash2(i, 71.1) * 0.35);
    const ry = getEdenTerrainHeight(rx, rz);
    const reedGroup = new THREE.Group();
    reedGroup.position.set(rx, ry - 0.05, rz);
    for (let s = 0; s < 3; s++) {
      const h = 0.65 + hash2(i + s, 72.3) * 0.45;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, h, 5), reedMat);
      stalk.position.set((s - 1) * 0.07, h * 0.5, (hash2(s, i) - 0.5) * 0.08);
      stalk.rotation.z = (hash2(i, s + 3) - 0.5) * 0.22;
      reedGroup.add(stalk);
      if (s === 1) {
        const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 6), cattailMat);
        head.position.set(stalk.position.x, h * 0.85, stalk.position.z);
        head.rotation.z = stalk.rotation.z;
        reedGroup.add(head);
      }
    }
    group.add(reedGroup);
  }

  const lilyPadMat = new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.55, side: THREE.DoubleSide });
  const lotusMat = new THREE.MeshStandardMaterial({
    color: '#fbcfe8',
    emissive: '#f472b6',
    emissiveIntensity: 0.18,
    roughness: 0.4
  });
  const lilyCoords = [
    [-0.7, -0.5], [0.9, 0.4], [-0.4, 1.5], [0.8, 2.3], [0.1, 3.1]
  ];
  lilyCoords.forEach(([ox, lz], idx) => {
    const lx = streamCenterX(lz) + ox;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.015, 14, 1, false, 0, Math.PI * 1.85), lilyPadMat);
    pad.position.set(lx, -0.005, lz);
    pad.rotation.y = idx * 1.4;
    group.add(pad);
    if (idx % 2 === 0) {
      const lotus = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.11, 6), lotusMat);
      lotus.position.set(lx, 0.04, lz);
      lotus.rotation.x = Math.PI;
      group.add(lotus);
    }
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
    mistPts.position.y = Math.sin(t * 2.2) * 0.08;
  };

  return { group, update, timeUniform: uniforms.uTime };
}

/**
 * Crea un árbol orgánico realista en Three.js con tronco sinuoso, raíces,
 * 5 ramas curvadas y copa instanciada de cientos de racimos de hojas con variación tonal.
 */
export function createOrganicTree({
  trunkColor = '#4a3525',
  foliageColor = '#2d6a4f',
  fruitColor = null,
  scale = 1,
  timeUniform = null,
  variant = 'standard'
} = {}) {
  const tree = new THREE.Group();
  const barkSecondary = variant === 'life' ? '#8b7355' : variant === 'knowledge' ? '#241811' : '#2f1f14';
  const barkMat = new THREE.MeshStandardMaterial({
    map: getStoneTexture(trunkColor, barkSecondary),
    roughness: variant === 'life' ? 0.78 : 0.92
  });

  // Tronco principal sinuoso (más retorcido para el Árbol de la Ciencia)
  const twist = variant === 'knowledge' ? 2.2 : variant === 'life' ? 0.85 : 1.0;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06 * twist, 0.8, 0.04 * twist),
    new THREE.Vector3(-0.05 * twist, 1.7, -0.04 * twist),
    new THREE.Vector3(0.02, 2.55, 0.02)
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.23, 10, false);
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const py = tPos.getY(i);
    const taper = Math.max(0.42, 1.38 - (py / 2.55) * 0.8);
    tPos.setX(i, tPos.getX(i) * taper);
    tPos.setZ(i, tPos.getZ(i) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  // Raíces en la base (más marcadas)
  const rootCount = variant === 'standard' ? 4 : 6;
  for (let r = 0; r < rootCount; r++) {
    const ang = (r / rootCount) * Math.PI * 2 + 0.3;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.14, 0.48, Math.sin(ang) * 0.14),
      new THREE.Vector3(Math.cos(ang) * 0.38, 0.13, Math.sin(ang) * 0.38),
      new THREE.Vector3(Math.cos(ang) * 0.58, -0.05, Math.sin(ang) * 0.58)
    ]);
    const rMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 7, 0.075, 6, false), barkMat);
    rMesh.castShadow = true;
    tree.add(rMesh);
  }

  // Ramas principales + ramitas secundarias
  const branchTips = [];
  const mainBranches = variant === 'standard' ? 5 : 6;
  for (let b = 0; b < mainBranches; b++) {
    const ang = (b / mainBranches) * Math.PI * 2 + 0.2;
    const len = 1.08 + (b % 2) * 0.32;
    const tip = new THREE.Vector3(Math.cos(ang) * len, 2.75 + (b % 2) * 0.35, Math.sin(ang) * len);
    branchTips.push(tip);
    const mid = new THREE.Vector3(tip.x * 0.5, 2.35, tip.z * 0.5);
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.92 + (b % 2) * 0.15, 0),
      mid,
      tip
    ]);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 8, 0.085, 7, false), barkMat);
    bMesh.castShadow = true;
    tree.add(bMesh);

    // Ramita secundaria
    const subAng = ang + (b % 2 === 0 ? 0.55 : -0.55);
    const subTip = new THREE.Vector3(
      mid.x + Math.cos(subAng) * 0.68,
      mid.y + 0.62,
      mid.z + Math.sin(subAng) * 0.68
    );
    branchTips.push(subTip);
    const subMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mid, subTip]), 5, 0.042, 5, false),
      barkMat
    );
    subMesh.castShadow = true;
    tree.add(subMesh);
  }
  branchTips.push(new THREE.Vector3(0, 3.35, 0));

  // Copa densa de racimos de hojas instanciadas con variación tonal y viento
  const leafCount = variant === 'standard' ? 140 : 185;
  const leafGeo = new THREE.DodecahedronGeometry(0.24, 0);
  leafGeo.scale(1.25, 0.72, 1.15);
  const baseCol = new THREE.Color(foliageColor);
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: variant === 'life' ? '#fde68a' : '#000000',
    emissiveIntensity: variant === 'life' ? 0.16 : 0.0,
    roughness: variant === 'life' ? 0.58 : 0.76,
    metalness: 0.02
  });
  if (timeUniform) {
    leafMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `
        #include <begin_vertex>
        vec4 wInst = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        transformed.x += sin(uTime * 1.9 + wInst.y * 1.5 + wInst.x) * 0.045;
        `
      );
    };
  }

  const foliageInst = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  foliageInst.castShadow = true;
  foliageInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < leafCount; i++) {
    const center = branchTips[i % branchTips.length];
    const rx = (hash2(i * 2.1, 1.3) - 0.5) * 1.25;
    const ry = (hash2(i * 3.7, 2.9) - 0.4) * 0.82;
    const rz = (hash2(i * 5.3, 4.1) - 0.5) * 1.25;
    dummy.position.set(center.x + rx, center.y + ry, center.z + rz);
    dummy.rotation.set(hash2(i, 6.1) * 2, hash2(i, 7.2) * 3, hash2(i, 8.3) * 2);
    const s = 0.65 + hash2(i, 9.4) * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    foliageInst.setMatrixAt(i, dummy.matrix);

    const hsl = {};
    baseCol.getHSL(hsl);
    cTmp.setHSL(
      hsl.h + (hash2(i, 10.1) - 0.5) * 0.04,
      THREE.MathUtils.clamp(hsl.s + (hash2(i, 11.2) - 0.5) * 0.15, 0.25, 0.85),
      THREE.MathUtils.clamp(hsl.l + (ry > 0.15 ? 0.09 : -0.06), 0.16, 0.68)
    );
    foliageInst.setColorAt(i, cTmp);
  }
  foliageInst.instanceMatrix.needsUpdate = true;
  if (foliageInst.instanceColor) foliageInst.instanceColor.needsUpdate = true;
  tree.add(foliageInst);

  if (fruitColor) {
    const fMat = new THREE.MeshStandardMaterial({
      color: fruitColor,
      emissive: fruitColor,
      emissiveIntensity: variant === 'life' ? 0.72 : 0.42,
      roughness: 0.24,
      metalness: 0.08
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#4a3525', roughness: 0.9 });
    const leafAccentMat = new THREE.MeshStandardMaterial({ color: '#52b788', roughness: 0.65, side: THREE.DoubleSide });
    const fruitCount = variant === 'standard' ? 8 : 11;
    for (let i = 0; i < fruitCount; i++) {
      const tip = branchTips[i % mainBranches];
      const fGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), fMat);
      body.scale.set(1.0, 0.92, 1.0);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.09, 5), stemMat);
      stem.position.y = 0.11;
      const smallLeaf = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), leafAccentMat);
      smallLeaf.position.set(0.035, 0.13, 0);
      smallLeaf.rotation.z = -0.9;
      fGroup.add(body, stem, smallLeaf);
      fGroup.position.set(
        tip.x + (hash2(i, 15.1) - 0.5) * 0.68,
        tip.y - 0.25 + (hash2(i, 16.2) - 0.5) * 0.3,
        tip.z + (hash2(i, 17.3) - 0.5) * 0.68
      );
      tree.add(fGroup);
    }
  }

  // Halo luminoso suave para el Árbol de la Vida (desvanecimiento radial Fresnel sin bordes duros)
  if (variant === 'life') {
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 24, 18),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color('#fef3c7') } },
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
            float rim = pow(max(dot(normalize(vNormalW), V), 0.0), 2.4);
            gl_FragColor = vec4(uColor, rim * 0.16);
          }
        `
      })
    );
    halo.position.y = 2.85;
    tree.add(halo);
  }

  tree.scale.setScalar(scale);
  return tree;
}
