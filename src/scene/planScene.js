import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { STATIONS, CAMERA_PRESETS } from '../data/planData.js';
import { buildInteriorScene } from './interiors.js';

// Encuadres panorámicos calculados por etapa interior para ver todo el escenario completo
const INTERIOR_CAMERAS = {
  premortal: { pos: [0, 8.8, 22.5], lookAt: [0, 2.2, -1.5] },
  rebellion: { pos: [0, 3.8, 26.0], lookAt: [0, 1.2, -0.5] },
  creation: { pos: [0, 7.2, 18.8], lookAt: [0, 3.2, -1.0] },
  fall: { pos: [0, 8.8, 22.2], lookAt: [0, 1.8, 0.2] },
  veil: { pos: [0, 7.2, 21.0], lookAt: [0, 2.0, -1.0] },
  mortal: { pos: [0, 10.2, 27.5], lookAt: [0, 1.8, -0.5] },
  atonement: { pos: [0, 10.0, 28.0], lookAt: [0, 2.0, -0.5] },
  'spirit-paradise': { pos: [0, 8.6, 21.5], lookAt: [0, 1.8, -1.0] },
  'spirit-prison': { pos: [0, 8.4, 22.0], lookAt: [0, 1.8, -1.0] },
  resurrection: { pos: [0, 9.2, 23.8], lookAt: [0, 2.4, -1.2] },
  celestial: { pos: [0, 9.6, 24.5], lookAt: [0, 2.6, -1.5] },
  terrestrial: { pos: [0, 8.8, 22.8], lookAt: [0, 2.2, -1.2] },
  telestial: { pos: [0, 8.6, 22.5], lookAt: [0, 2.2, -1.2] },
  'outer-darkness': { pos: [0, 8.8, 23.0], lookAt: [0, 2.0, -1.2] }
};

// Encuadres panorámicos para cada sub-etapa interna (Creación, Vida Terrenal, Expiación y Paraíso Espiritual)
const INTERIOR_SUBSTEP_CAMERAS = {
  creation: [
    { pos: [-3.2, 7.0, 18.6], lookAt: [0, 3.2, -1.0] },
    { pos: [3.2, 6.8, 18.6], lookAt: [0, 3.2, -1.0] },
    { pos: [0.0, 7.6, 18.8], lookAt: [0, 3.3, -1.0] },
    { pos: [-3.0, 7.4, 19.2], lookAt: [0, 3.3, -1.0] },
    { pos: [3.4, 6.6, 18.0], lookAt: [0, 3.2, -1.0] },
    { pos: [0.0, 6.4, 17.6], lookAt: [0, 3.1, -1.0] }
  ],
  mortal: [
    { pos: [-9.5, 5.8, 14.2], lookAt: [-9.5, 1.5, 0.5] },
    { pos: [-3.2, 6.0, 13.0], lookAt: [-3.2, 1.5, -1.0] },
    { pos: [3.4, 5.8, 13.8], lookAt: [3.4, 1.5, 0.5] },
    { pos: [10.0, 7.6, 16.5], lookAt: [10.0, 2.8, -2.5] }
  ],
  atonement: [
    { pos: [-10.5, 5.8, 14.0], lookAt: [-10.5, 1.5, 0.8] },
    { pos: [-3.8, 6.2, 13.8], lookAt: [-3.8, 1.8, -0.5] },
    { pos: [3.8, 7.0, 15.2], lookAt: [3.8, 2.6, -0.5] },
    { pos: [10.5, 6.0, 14.4], lookAt: [10.5, 1.8, 0.8] }
  ],
  'spirit-paradise': [
    { pos: [0, 8.6, 21.5], lookAt: [0, 1.8, -1.0] },
    { pos: [-4.5, 6.2, 14.2], lookAt: [-4.5, 1.8, -0.5] },
    { pos: [4.8, 6.2, 14.8], lookAt: [4.8, 1.9, -0.2] }
  ]
};

export class PlanScene {
  constructor(container, { onSelectStation, onHoverStation, onInteriorSubSteps }) {
    this.container = container;
    this.onSelectStation = onSelectStation;
    this.onHoverStation = onHoverStation;
    this.onInteriorSubSteps = onInteriorSubSteps;

    this.stationMeshes = new Map();
    this.clickableMeshes = [];
    this.labels = new Map();
    this.showLabels = true;
    this.isInsideStation = false;
    this.currentInteriorId = null;
    this.interiorAnimatables = [];
    this.interiorInteractive = [];
    this.interiorSetSubStep = null;
    this.currentSubSteps = null;
    this.tourLocked = false;

    this.macroGroup = new THREE.Group();
    this.interiorGroup = new THREE.Group();

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = new THREE.Vector2();

    // Cámara suave
    this.camTransition = {
      active: false,
      targetPos: new THREE.Vector3(),
      targetLook: new THREE.Vector3()
    };

    // Alma viajera y recorrido siguiendo la línea entre etapas
    this.soulPathCurve = null;
    this.soulProgress = 0;
    this.soulAnimating = false;
    this.soulTargetProgress = 1;
    this.soulSpeed = 0.12;
    this.pathTravel = null;
    this.activePathTrail = null;

    // Estado de simulación de albedrío
    this.simState = {
      covenants: true,      // Fe, arrepentimiento, bautismo y convenios
      atonementApplied: true, // Aplicar la Expiación
      vicariousWork: true   // Obra misional / templo en el mundo de los espíritus
    };

    this.initRenderer();
    this.initScene();
    this.initLights();
    this.initStarfield();
    this.initStations();
    this.initBaseConnections();
    this.initSoulOrb();
    this.initSimPath();
    this.bindEvents();
    this.animate();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050814');
    this.scene.fog = new THREE.FogExp2('#050814', 0.0055);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.scene.add(this.macroGroup);
    this.scene.add(this.interiorGroup);

    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.1, 400);
    this.camera.position.set(...CAMERA_PRESETS.overview.pos);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.container.clientWidth, this.container.clientHeight),
      0.15,
      0.35,
      0.94
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.screenSpacePanning = true;
    this.controls.zoomToCursor = true;
    this.controls.enableZoom = true;
    this.controls.zoomSpeed = 1.25;
    this.controls.enablePan = true;
    this.controls.panSpeed = 1.15;
    this.controls.rotateSpeed = 0.85;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 120;
    this.controls.target.set(...CAMERA_PRESETS.overview.lookAt);

    // Movimiento libre en todas direcciones con teclas W, A, S, D
    this.keysPressed = new Set();
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') {
        this.keysPressed.add(k);
        this.camTransition.active = false;
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keysPressed.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keysPressed.clear();
    });
  }

  initLights() {
    const ambient = new THREE.AmbientLight('#8aa4d6', 0.65);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight('#fff5db', 1.5);
    dirLight.position.set(15, 35, 25);
    this.scene.add(dirLight);

    // Luz central de la Expiación
    const atonementLight = new THREE.PointLight('#ffe89c', 3.5, 55, 1.4);
    atonementLight.position.set(5, 7.5, 0);
    this.scene.add(atonementLight);

    // Luz del Reino Celestial
    const celestialLight = new THREE.PointLight('#ffd86b', 2.5, 45, 1.4);
    celestialLight.position.set(37, 8, 0);
    this.scene.add(celestialLight);
  }

  initStarfield() {
    const count = 2200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color('#cfe2ff'),
      new THREE.Color('#ffe8a3'),
      new THREE.Color('#b8c0ff')
    ];

    for (let i = 0; i < count; i++) {
      const r = 65 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });

    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  initStations() {
    this.labelsLayer = document.getElementById('labels-layer');

    for (const st of STATIONS) {
      const group = new THREE.Group();
      group.position.set(...st.pos);
      group.userData = { station: st };

      // Núcleo base sutil (la geometría distintiva va en addStationSymbolism)
      const color = new THREE.Color(st.color);
      const coreGeo = new THREE.SphereGeometry(st.radius * 0.34, 24, 24);
      const coreMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: st.id === 'outer-darkness' ? 0.08 : st.id === 'atonement' || st.id === 'celestial' ? 0.65 : 0.32,
        roughness: st.id === 'outer-darkness' ? 0.9 : 0.3,
        metalness: 0.15,
        transparent: true,
        opacity: st.id === 'creation' || st.id === 'veil' ? 0.18 : 0.55
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      group.add(coreMesh);

      // Halo exterior sutil
      if (st.id !== 'outer-darkness') {
        const haloGeo = new THREE.SphereGeometry(st.radius * 0.78, 24, 24);
        const haloMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: st.id === 'atonement' || st.id === 'celestial' ? 0.16 : 0.08,
          depthWrite: false
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        group.add(halo);
      }

      // Detalles simbólicos y arquitectura 3D específica por estación
      this.addStationSymbolism(group, st, color);

      group.traverse((obj) => {
        if (obj.isMesh) {
          obj.userData.station = st;
          this.clickableMeshes.push(obj);
        }
      });

      this.macroGroup.add(group);
      this.stationMeshes.set(st.id, group);

      // Etiqueta HTML flotante
      if (this.labelsLayer) {
        const el = document.createElement('button');
        el.className = 'station-label';
        el.type = 'button';
        el.innerHTML = `<span class="dot" style="background:${st.color}"></span><span>${st.title}</span>`;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          this.enterStation(st.id);
          this.onSelectStation?.(st);
        });
        this.labelsLayer.appendChild(el);
        this.labels.set(st.id, { el, station: st });
      }
    }
  }

  addStationSymbolism(group, st, color) {
    const r = st.radius;
    const marbleMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      emissive: '#fff3b0',
      emissiveIntensity: 0.18,
      roughness: 0.3,
      metalness: 0.15
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#ffd97d',
      emissive: '#ffb703',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.65
    });

    if (st.id === 'premortal') {
      // Rotonda celestial con columnata, trono dorado, orbe del Plan y espíritus
      const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.74, r * 0.84, 0.45, 24), marbleMat);
      base.position.y = -0.9;
      group.add(base);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.8, 10), marbleMat);
        col.position.set(Math.cos(a) * r * 0.58, 0.2, Math.sin(a) * r * 0.58);
        group.add(col);
      }
      const canopy = new THREE.Mesh(new THREE.TorusGeometry(r * 0.58, 0.12, 10, 32), goldMat);
      canopy.rotation.x = Math.PI / 2;
      canopy.position.y = 1.15;
      const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.15, 0.7), goldMat);
      throneSeat.position.set(0, -0.1, -0.65);
      const miniPlanOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 16),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.45, roughness: 0.25 })
      );
      miniPlanOrb.position.set(0, -0.05, 0.35);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI + Math.PI * 0.08;
        const sp = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.06, 0.18, 4, 6),
          new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fef08a', emissiveIntensity: 0.35 })
        );
        sp.position.set(Math.cos(a) * 1.15, -0.48, Math.sin(a) * 1.15);
        group.add(sp);
      }
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.92, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.75 })
      );
      halo.rotation.x = Math.PI / 2.6;
      group.add(canopy, throneSeat, miniPlanOrb, halo);
      group.userData.animRing = halo;
    } else if (st.id === 'rebellion') {
      // Expulsión celestial: halo dorado de decreto arriba, espira oscura quebrada, fragmentos carmesí en órbita y esfera oscura abajo
      const darkMat = new THREE.MeshStandardMaterial({
        color: '#2b090c',
        emissive: '#7f1d1d',
        emissiveIntensity: 0.42,
        roughness: 0.7,
        metalness: 0.28
      });
      const spire = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * 1.25, 6), darkMat);
      spire.rotation.x = 0.22;
      spire.position.y = 0.05;
      group.add(spire);

      // Anillo dorado superior simbolizando el umbral celestial del que fueron expulsados
      const topDecree = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.58, 0.05, 10, 36),
        new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.85 })
      );
      topDecree.rotation.x = Math.PI / 2;
      topDecree.position.y = r * 0.72;
      group.add(topDecree);

      // Esfera oscura inferior simbolizando la tierra hacia donde caen
      const miniDarkEarth = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.32, 18, 18),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#450a0a', emissiveIntensity: 0.3, roughness: 0.85 })
      );
      miniDarkEarth.position.y = -r * 0.68;
      group.add(miniDarkEarth);

      const shardRing = new THREE.Group();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const shard = new THREE.Mesh(
          new THREE.OctahedronGeometry(i % 2 === 0 ? 0.28 : 0.2, 0),
          darkMat
        );
        shard.position.set(Math.cos(a) * r * 0.82, (i % 2 === 0 ? 0.32 : -0.28), Math.sin(a) * r * 0.82);
        shardRing.add(shard);
      }
      const brokenRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.86, 0.04, 10, 36, Math.PI * 1.5),
        new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.68 })
      );
      brokenRing.rotation.x = Math.PI / 2 + 0.25;
      shardRing.add(brokenRing);
      group.add(shardRing);
      group.userData.animRing = shardRing;
    } else if (st.id === 'creation') {
      // Planeta Tierra detallado con océano, continentes, atmósfera, luna y sol
      const ocean = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.58, 28, 28),
        new THREE.MeshStandardMaterial({ color: '#1d6fa5', emissive: '#0e4a73', emissiveIntensity: 0.25, roughness: 0.35 })
      );
      const atmo = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.65, 24, 24),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.14, depthWrite: false })
      );
      group.add(ocean, atmo);
      const landMat = new THREE.MeshStandardMaterial({ color: '#4c956c', roughness: 0.7 });
      [
        [0.45, 0.25, 0.75, 0.55],
        [-0.5, -0.15, 0.7, 0.48],
        [0.1, -0.45, -0.75, 0.42],
        [-0.2, 0.55, -0.65, 0.45]
      ].forEach(([x, y, z, s]) => {
        const cont = new THREE.Mesh(new THREE.DodecahedronGeometry(r * s * 0.52, 1), landMat);
        cont.position.set(x * r * 0.62, y * r * 0.62, z * r * 0.62);
        cont.scale.set(1.2, 0.9, 0.65);
        cont.lookAt(0, 0, 0);
        group.add(cont);
      });
      const orbit = new THREE.Group();
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#cbd5e1', emissiveIntensity: 0.3 })
      );
      moon.position.set(r * 0.95, 0.25, 0);
      const miniSun = new THREE.Mesh(
        new THREE.SphereGeometry(0.34, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      miniSun.position.set(-r * 0.98, 0.42, 0);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.95, 0.035, 10, 48),
        new THREE.MeshBasicMaterial({ color: '#90e0ef', transparent: true, opacity: 0.5 })
      );
      ring.rotation.x = Math.PI / 2.2;
      orbit.add(moon, miniSun, ring);
      group.add(orbit);
      group.userData.animRing = orbit;
    } else if (st.id === 'fall') {
      // Jardín de Edén en miniatura: colina verde, río, Árbol de la Ciencia, Árbol de la Vida y Adán y Eva
      const mound = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.72, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
        new THREE.MeshStandardMaterial({ color: '#4f9d69', roughness: 0.85 })
      );
      mound.position.y = -0.62;
      group.add(mound);

      const miniRiver = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.04, r * 1.15),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.25, roughness: 0.2 })
      );
      miniRiver.position.set(-0.55, 0.06, 0.1);
      miniRiver.rotation.y = 0.22;
      group.add(miniRiver);

      const buildMiniTree = (tx, tz, foliageCol, fruitCol, hScale) => {
        const tg = new THREE.Group();
        tg.position.set(tx, 0.05, tz);
        const tr = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.14, 0.95 * hScale, 8),
          new THREE.MeshStandardMaterial({ color: '#6f4e37', roughness: 0.9 })
        );
        tr.position.y = 0.45 * hScale;
        const can = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55 * hScale, 1),
          new THREE.MeshStandardMaterial({ color: foliageCol, emissive: foliageCol, emissiveIntensity: 0.15, roughness: 0.72 })
        );
        can.position.y = 1.05 * hScale;
        tg.add(tr, can);
        [[-0.25, 0.95, 0.35], [0.28, 1.05, 0.3], [0, 0.85, 0.45]].forEach(([fx, fy, fz]) => {
          const fr = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 8, 8),
            new THREE.MeshStandardMaterial({ color: fruitCol, emissive: fruitCol, emissiveIntensity: 0.55 })
          );
          fr.position.set(fx * hScale, fy * hScale, fz * hScale);
          tg.add(fr);
        });
        group.add(tg);
      };

      buildMiniTree(-0.35, -0.35, '#2d6a4f', '#ef4444', 1.0);
      buildMiniTree(0.58, -0.42, '#74c69d', '#fef08a', 1.08);

      // Siluetas de Adán y Eva en el claro
      [[-0.14, '#e9edc9'], [0.14, '#faedcd']].forEach(([px, col]) => {
        const fig = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.075, 0.24, 4, 8),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
        );
        fig.position.set(px, 0.25, 0.48);
        group.add(fig);
      });
    } else if (st.id === 'veil') {
      // Portal luminoso con pilares laterales, doble aro dorado/celeste, cortina translúcida y orbe espiritual
      [-0.95, 0.95].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 2.5, 12), marbleMat);
        pillar.position.set(0, 0, px);
        group.add(pillar);
      });
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.78, 0.11, 14, 48),
        new THREE.MeshBasicMaterial({ color: '#a8dadc', transparent: true, opacity: 0.75 })
      );
      torus.rotation.y = Math.PI / 2;
      const innerTorus = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.54, 0.05, 10, 40),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.7 })
      );
      innerTorus.rotation.y = Math.PI / 2;
      const spiritOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 16),
        new THREE.MeshStandardMaterial({ color: '#fffbeb', emissive: '#fde047', emissiveIntensity: 0.85, roughness: 0.2 })
      );
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(r * 0.74, 40),
        new THREE.MeshBasicMaterial({
          color: '#e0fbfc',
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      disc.rotation.y = Math.PI / 2;
      group.add(torus, innerTorus, spiritOrb, disc);
    } else if (st.id === 'mortal') {
      // Plaza terrenal con Templo iluminado, espejo de agua, pila bautismal y pináculo dorado
      const plaza = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.74, r * 0.80, 0.36, 24),
        new THREE.MeshStandardMaterial({ color: '#3b8ea5', roughness: 0.65 })
      );
      plaza.position.y = -0.85;
      const templeBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.05, 1.25), marbleMat);
      templeBody.position.set(0.18, -0.15, -0.2);
      const winMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fbbf24', emissiveIntensity: 0.7 });
      [-0.35, 0.35].forEach((wx) => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 1.28), winMat);
        w.position.set(0.18 + wx, -0.12, -0.2);
        group.add(w);
      });
      const upperTier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.85), marbleMat);
      upperTier.position.set(0.18, 0.68, -0.2);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.45, 4), marbleMat);
      spire.position.set(0.18, 1.65, -0.2);
      spire.rotation.y = Math.PI / 4;
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), goldMat);
      finial.position.set(0.18, 2.48, -0.2);
      const miniPool = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.05, 0.95),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.3, roughness: 0.2 })
      );
      miniPool.position.set(0.18, -0.65, 0.95);
      const miniFont = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.3, 0.28, 14),
        marbleMat
      );
      miniFont.position.set(-1.05, -0.54, 0.45);
      const miniFontWater = new THREE.Mesh(
        new THREE.CircleGeometry(0.3, 14),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.35 })
      );
      miniFontWater.rotation.x = -Math.PI / 2;
      miniFontWater.position.set(-1.05, -0.39, 0.45);
      group.add(plaza, templeBody, upperTier, spire, finial, miniPool, miniFont, miniFontWater);
    } else if (st.id === 'atonement') {
      // Colina + Cruz de Luz radiante + tumba vacía en miniatura + doble anillo de gloria
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(r * 0.62, 1.15, 16),
        new THREE.MeshStandardMaterial({ color: '#4a5d3f', roughness: 0.9 })
      );
      hill.position.y = -1.18;
      const miniTomb = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 })
      );
      miniTomb.position.set(0.75, -1.25, 0.55);
      const miniTombGlow = new THREE.Mesh(
        new THREE.CircleGeometry(0.18, 10),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      miniTombGlow.position.set(0.75, -1.06, 0.98);
      const vBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 4.4, 16),
        new THREE.MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.95 })
      );
      vBar.position.y = 0.4;
      const hBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 2.8, 16),
        new THREE.MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.95 })
      );
      hBar.rotation.z = Math.PI / 2;
      hBar.position.y = 1.15;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.92, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.72 })
      );
      ring.rotation.x = Math.PI / 2.4;
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.58, 0.04, 10, 40),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })
      );
      innerRing.position.y = 0.95;
      group.add(hill, miniTomb, miniTombGlow, vBar, hBar, ring, innerRing);
      group.userData.animRing = ring;
    } else if (st.id === 'spirit-paradise') {
      // Jardín paradisíaco con pabellón blanco, fuente cristalina, árboles y espíritus en paz
      const island = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.74, r * 0.54, 0.45, 24),
        new THREE.MeshStandardMaterial({ color: '#52b788', roughness: 0.75 })
      );
      island.position.y = -0.55;
      const gazebo = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.14, 16), marbleMat);
      gazebo.position.set(0, 0.75, -0.35);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        goldMat
      );
      dome.position.set(0, 0.82, -0.35);
      const miniFountain = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.14, 16), marbleMat);
      miniFountain.position.set(0, -0.26, 0.65);
      const miniWater = new THREE.Mesh(
        new THREE.CircleGeometry(0.32, 16),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.45 })
      );
      miniWater.rotation.x = -Math.PI / 2;
      miniWater.position.set(0, -0.18, 0.65);
      group.add(island, gazebo, dome, miniFountain, miniWater);
      [-0.45, 0.45].forEach((px) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 8), marbleMat);
        col.position.set(px, 0.15, -0.35);
        const treeTop = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.34, 0),
          new THREE.MeshStandardMaterial({ color: '#2d6a4f', roughness: 0.8 })
        );
        treeTop.position.set(px * 2.3, 0.15, 0.35);
        group.add(col, treeTop);
      });
    } else if (st.id === 'spirit-prison') {
      // Peña oscura con rejas entreabiertas y haz dorado de esperanza
      const rockMat = new THREE.MeshStandardMaterial({ color: '#495057', roughness: 0.92 });
      const rockBase = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.64, 0), rockMat);
      rockBase.scale.set(1.15, 0.7, 1.0);
      rockBase.position.y = -0.45;
      group.add(rockBase);
      const barMat = new THREE.MeshStandardMaterial({ color: '#343a40', metalness: 0.65, roughness: 0.4 });
      [-0.56, -0.34, 0.34, 0.56].forEach((bx) => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 8), barMat);
        bar.position.set(bx, 0.35, 0.35);
        group.add(bar);
      });
      const hopeBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.52, 2.2, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ffe89c', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      hopeBeam.position.set(0, 0.75, 0.15);
      const hopeOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.20, 12, 12),
        new THREE.MeshBasicMaterial({ color: '#fef08a' })
      );
      hopeOrb.position.set(0, 0.25, 0.2);
      group.add(hopeBeam, hopeOrb);
    } else if (st.id === 'resurrection') {
      // Sepulcro abierto de mármol + dos anillos entrelazados (cuerpo y espíritu) + haz de gloria
      const resBase = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.64, 0.28, 20), marbleMat);
      resBase.position.y = -0.82;
      const tombArch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 12, 24, Math.PI), marbleMat);
      tombArch.position.y = -0.68;
      const resOrb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#fffbeb' })
      );
      resOrb.position.y = 0.05;
      const resBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.55, 2.4, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: '#fef08a', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      resBeam.position.y = 0.45;
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.72, 0.06, 12, 40),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 })
      );
      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.72, 0.06, 12, 40),
        new THREE.MeshBasicMaterial({ color: '#ffd97d', transparent: true, opacity: 0.88 })
      );
      r1.rotation.x = Math.PI / 3;
      r2.rotation.y = Math.PI / 3;
      group.add(resBase, tombArch, resOrb, resBeam, r1, r2);
      group.userData.animRing = r1;
    } else if (st.id === 'celestial') {
      // Ciudadela de cristal y oro + Sol radiante + 3 anillos concéntricos (3 grados de gloria)
      const celBase = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.72, 0.34, 24), marbleMat);
      celBase.position.y = -0.95;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.3, 6), goldMat);
      spire.position.y = 0.25;
      const sunTop = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#fffbeb' })
      );
      sunTop.position.y = 1.65;
      const sunAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 16, 16),
        new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      sunAura.position.y = 1.65;
      group.add(celBase, spire, sunTop, sunAura);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r * (0.76 + i * 0.22), 0.055, 12, 48),
          new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.8 - i * 0.15 })
        );
        ring.rotation.x = Math.PI / 3 + i * 0.4;
        ring.rotation.y = i * 0.5;
        group.add(ring);
        if (i === 0) group.userData.animRing = ring;
      }
    } else if (st.id === 'terrestrial') {
      // Pabellón plateado-zafiro + columnas plateadas + Luna luminosa con halo
      const pavBase = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.58, r * 0.68, 0.35, 20),
        new THREE.MeshStandardMaterial({ color: '#818cf8', emissive: '#4f46e5', emissiveIntensity: 0.25, roughness: 0.35 })
      );
      pavBase.position.y = -0.62;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.85, 8), marbleMat);
        p.position.set(Math.cos(a) * r * 0.45, -0.05, Math.sin(a) * r * 0.45);
        group.add(p);
      }
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.68, 20, 20),
        new THREE.MeshStandardMaterial({ color: '#e0e7ff', emissive: '#a5b4fc', emissiveIntensity: 0.58, roughness: 0.25 })
      );
      moon.position.y = 0.48;
      const moonAura = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 18, 16),
        new THREE.MeshBasicMaterial({ color: '#c7d2fe', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      moonAura.position.y = 0.48;
      const moonRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.74, 0.04, 10, 40),
        new THREE.MeshBasicMaterial({ color: '#c7d2fe', transparent: true, opacity: 0.68 })
      );
      moonRing.rotation.x = Math.PI / 2.3;
      moonRing.position.y = 0.42;
      group.add(pavBase, moon, moonAura, moonRing);
      group.userData.animRing = moonRing;
    } else if (st.id === 'telestial') {
      // Pedestal amatista + estrella central + constelación 3D brillante y anillo orbital
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 0.50, r * 0.64, 0.35, 16),
        new THREE.MeshStandardMaterial({ color: '#7e22ce', emissive: '#581c87', emissiveIntensity: 0.3, roughness: 0.45 })
      );
      base.position.y = -0.65;
      const centerStar = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: '#faf5ff', emissive: '#e9d5ff', emissiveIntensity: 0.9 })
      );
      centerStar.position.y = 0.25;
      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.66, 0.035, 10, 40),
        new THREE.MeshBasicMaterial({ color: '#d8b4fe', transparent: true, opacity: 0.55 })
      );
      orbitRing.rotation.x = Math.PI / 2.2;
      orbitRing.position.y = 0.2;
      group.add(base, centerStar, orbitRing);
      const starRing = new THREE.Group();
      const starMat = new THREE.MeshStandardMaterial({ color: '#f3e8ff', emissive: '#d8b4fe', emissiveIntensity: 0.85 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), starMat);
        star.position.set(Math.cos(a) * r * 0.64, (i % 2 === 0 ? 0.42 : -0.05), Math.sin(a) * r * 0.64);
        starRing.add(star);
      }
      group.add(starRing);
      group.userData.animRing = starRing;
    } else if (st.id === 'outer-darkness') {
      // Cráter oscuro abismal de obsidiana con agujas fracturadas y anillo quebrado
      const voidMat = new THREE.MeshStandardMaterial({ color: '#0b0c14', roughness: 0.96, metalness: 0.15 });
      const crater = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.56, 0), voidMat);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 4), voidMat);
        spike.position.set(Math.cos(a) * r * 0.52, -0.05, Math.sin(a) * r * 0.52);
        spike.rotation.z = Math.cos(a) * -0.45;
        spike.rotation.x = Math.sin(a) * 0.45;
        group.add(spike);
      }
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(r * 0.76, 0.06, 8, 28, Math.PI * 1.65),
        new THREE.MeshBasicMaterial({ color: '#5c1420', transparent: true, opacity: 0.55 })
      );
      rim.rotation.x = Math.PI / 2.2;
      group.add(crater, rim);
      group.userData.animRing = rim;
    }
  }

  getPos(id) {
    const st = STATIONS.find((s) => s.id === id);
    return new THREE.Vector3(...st.pos);
  }

  createCurveTube(points, colorHex, radius = 0.07, opacity = 0.5) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(curve, 48, radius, 8, false);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    this.macroGroup.add(mesh);
    return { mesh, curve };
  }

  initBaseConnections() {
    // Flujo principal base (tenue)
    this.createCurveTube(
      [this.getPos('premortal'), this.getPos('creation'), this.getPos('fall'), this.getPos('veil'), this.getPos('mortal')],
      '#7cc6fe',
      0.06,
      0.38
    );

    // Rebelión de Lucifer
    this.createCurveTube(
      [this.getPos('premortal'), this.getPos('rebellion')],
      '#9e3a3a',
      0.05,
      0.35
    );

    // Puentes de la Expiación hacia Vida Terrenal, Mundo de los Espíritus y Resurrección
    this.createCurveTube(
      [this.getPos('mortal'), this.getPos('atonement'), this.getPos('resurrection')],
      '#ffe89c',
      0.06,
      0.35
    );

    // Muerte física hacia Paraíso y Prisión
    this.createCurveTube(
      [this.getPos('mortal'), new THREE.Vector3(12, 2.5, -1), this.getPos('spirit-paradise'), this.getPos('resurrection')],
      '#80ed99',
      0.05,
      0.3
    );
    this.createCurveTube(
      [this.getPos('mortal'), new THREE.Vector3(12, -4.5, 1), this.getPos('spirit-prison'), this.getPos('resurrection')],
      '#6c757d',
      0.05,
      0.28
    );

    // Puente misional / vicario entre Paraíso y Prisión
    this.vicariousBridge = this.createCurveTube(
      [this.getPos('spirit-paradise'), this.getPos('spirit-prison')],
      '#ffd97d',
      0.08,
      0.65
    ).mesh;

    // Resurrección hacia los 3 Reinos de Gloria
    this.createCurveTube([this.getPos('resurrection'), this.getPos('celestial')], '#ffe066', 0.06, 0.38);
    this.createCurveTube([this.getPos('resurrection'), this.getPos('terrestrial')], '#a5b4fc', 0.05, 0.32);
    this.createCurveTube([this.getPos('resurrection'), this.getPos('telestial')], '#9d75cb', 0.045, 0.28);

    // Tinieblas de afuera (desconectado / tenue línea de advertencia)
    this.createCurveTube([this.getPos('resurrection'), this.getPos('outer-darkness')], '#3a3d56', 0.03, 0.2);
  }

  initSoulOrb() {
    const geo = new THREE.SphereGeometry(0.45, 24, 24);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.soulOrb = new THREE.Mesh(geo, mat);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 24, 24),
      new THREE.MeshBasicMaterial({
        color: '#ffe89c',
        transparent: true,
        opacity: 0.45,
        depthWrite: false
      })
    );
    this.soulOrb.add(glow);
    this.soulOrb.position.copy(this.getPos('premortal'));
    this.macroGroup.add(this.soulOrb);
  }

  initSimPath() {
    this.simPathMesh = null;
    this.updateSimulationPath(this.simState);
  }

  /**
   * Calcula y dibuja el camino luminoso activo según las decisiones del usuario
   */
  updateSimulationPath(state) {
    this.simState = { ...state };

    if (this.simPathMesh) {
      this.macroGroup.remove(this.simPathMesh);
      this.simPathMesh.geometry.dispose();
      this.simPathMesh.material.dispose();
    }

    const points = [
      this.getPos('premortal'),
      this.getPos('creation'),
      this.getPos('fall'),
      this.getPos('veil'),
      this.getPos('mortal')
    ];

    let destId = 'celestial';
    let pathColor = '#ffe066';

    if (state.covenants && state.atonementApplied) {
      // Camino fiel directo por la Expiación -> Paraíso -> Resurrección -> Celestial
      points.push(this.getPos('atonement'));
      points.push(this.getPos('spirit-paradise'));
      points.push(this.getPos('resurrection'));
      points.push(this.getPos('celestial'));
      destId = 'celestial';
      pathColor = '#ffe066';
    } else if (!state.covenants && state.atonementApplied && state.vicariousWork) {
      // Se desvió en la vida terrenal, pero aceptó el Evangelio y la obra vicaria en el mundo de los espíritus
      points.push(this.getPos('spirit-prison'));
      points.push(this.getPos('spirit-paradise'));
      points.push(this.getPos('atonement'));
      points.push(this.getPos('resurrection'));
      points.push(this.getPos('terrestrial'));
      destId = 'terrestrial';
      pathColor = '#a5b4fc';
    } else if (state.atonementApplied && !state.vicariousWork) {
      // Rechazó convenios y no aceptó obra vicaria -> Reino Telestial
      points.push(this.getPos('spirit-prison'));
      points.push(this.getPos('resurrection'));
      points.push(this.getPos('telestial'));
      destId = 'telestial';
      pathColor = '#9d75cb';
    } else {
      // Sin aplicar la Expiación (rechazo total) -> Tinieblas de afuera / Telestial
      points.push(this.getPos('spirit-prison'));
      points.push(this.getPos('resurrection'));
      points.push(this.getPos('telestial'));
      destId = 'telestial';
      pathColor = '#9d75cb';
    }

    if (this.vicariousBridge) {
      this.vicariousBridge.visible = state.vicariousWork;
    }

    this.soulPathCurve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(this.soulPathCurve, 140, 0.16, 10, false);
    const mat = new THREE.MeshBasicMaterial({
      color: pathColor,
      transparent: true,
      opacity: 0.88
    });
    this.simPathMesh = new THREE.Mesh(geo, mat);
    this.macroGroup.add(this.simPathMesh);

    return destId;
  }

  enterStation(stationId, { focusSubStep = null, startSlightlyZoomedOut = false } = {}) {
    const st = STATIONS.find((s) => s.id === stationId);
    if (!st) return null;
    this.cancelPathTravel();
    this.userAdjustedZoom = false;

    // Limpiar interior previo
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    this.interiorAnimatables = [];

    const { root, animatables, interactiveObjects, subSteps, setSubStep } = buildInteriorScene(stationId);
    this.interiorGroup.add(root);
    this.interiorAnimatables = animatables;
    this.interiorInteractive = interactiveObjects || [];
    this.interiorSetSubStep = setSubStep || null;
    this.currentSubSteps = subSteps || null;
    this.onInteriorSubSteps?.(this.currentSubSteps);

    this.isInsideStation = true;
    this.currentInteriorId = stationId;
    this.macroGroup.visible = false;
    if (this.labelsLayer) this.labelsLayer.style.display = 'none';

    // Atmósfera acorde a la etapa
    const bgHex =
      stationId === 'celestial'
        ? '#241c09'
        : stationId === 'outer-darkness' || stationId === 'rebellion'
        ? '#030306'
        : stationId === 'spirit-paradise'
        ? '#0a1f18'
        : '#081126';
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, 0.0085);

    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 48;

    // Encuadre calculado por etapa o sub-etapa inicial
    const subCam =
      focusSubStep !== null ? INTERIOR_SUBSTEP_CAMERAS[stationId]?.[focusSubStep] : null;
    const baseCam = subCam || INTERIOR_CAMERAS[stationId] || { pos: [0, 8.8, 22.5], lookAt: [0, 2.0, -1.2] };

    if (startSlightlyZoomedOut) {
      // Inicia ligeramente más atrás y entra suavemente hacia adentro mientras desaparece el fade
      this.camera.position.set(baseCam.pos[0], baseCam.pos[1] + 0.8, baseCam.pos[2] + 3.6);
      this.controls.target.set(...baseCam.lookAt);
      this.camTransition.targetPos.set(...baseCam.pos);
      this.camTransition.targetLook.set(...baseCam.lookAt);
      this.camTransition.active = true;
    } else {
      this.camera.position.set(...baseCam.pos);
      this.controls.target.set(...baseCam.lookAt);
      this.camTransition.active = false;
    }
    this.controls.update();

    if (focusSubStep !== null && this.interiorSetSubStep) {
      this.interiorSetSubStep(focusSubStep);
    }

    return this.currentSubSteps;
  }

  zoomTowardStationForEntry(stationId) {
    const st = STATIONS.find((s) => s.id === stationId);
    if (!st || this.isInsideStation) return;
    const fromPos = this.camera.position.clone();
    const stPos = new THREE.Vector3(...st.pos);
    this.camTransition.targetPos.copy(fromPos).lerp(stPos, 0.56);
    this.camTransition.targetLook.copy(stPos);
    this.camTransition.active = true;
  }

  nudgeInteriorOutward() {
    if (!this.isInsideStation) return;
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    if (dir.lengthSq() < 0.001) dir.set(0, 1, 3);
    dir.normalize();
    this.camTransition.targetPos.copy(this.camera.position).addScaledVector(dir, 4.2);
    this.camTransition.targetLook.copy(this.controls.target);
    this.camTransition.active = true;
  }

  cancelPathTravel() {
    if (this.pathTravel) {
      const done = this.pathTravel.resolve;
      this.pathTravel = null;
      done?.({ cancelled: true });
    }
    if (this.activePathTrail) {
      this.macroGroup.remove(this.activePathTrail);
      this.activePathTrail.geometry?.dispose();
      this.activePathTrail.material?.dispose();
      this.activePathTrail = null;
    }
  }

  /**
   * Recorre suavemente la línea de conexión entre dos etapas en el mapa general,
   * moviendo el orbe del alma y la cámara a lo largo de la trayectoria sin cortes.
   */
  travelAlongLine(fromStationId, toStationId, durationMs = 2100) {
    this.cancelPathTravel();
    const fromSt = STATIONS.find((s) => s.id === fromStationId);
    const toSt = STATIONS.find((s) => s.id === toStationId);
    if (!toSt) return Promise.resolve({ cancelled: true });

    const fromPos = fromSt ? new THREE.Vector3(...fromSt.pos) : this.soulOrb.position.clone();
    const toPos = new THREE.Vector3(...toSt.pos);
    const midPos = fromPos.clone().lerp(toPos, 0.5);
    midPos.y += 1.2;

    const lineCurve = new THREE.CatmullRomCurve3([fromPos, midPos, toPos]);

    const startCam = this.camera.position.clone();
    const endCam = new THREE.Vector3(...toSt.camPos);
    const midCam = startCam.clone().lerp(endCam, 0.5);
    midCam.y = Math.max(midCam.y, midPos.y + 7.2);
    midCam.z = Math.max(midCam.z, midPos.z + 18.0);
    const camCurve = new THREE.CatmullRomCurve3([startCam, midCam, endCam]);

    const startLook = this.controls.target.clone();
    const endLook = new THREE.Vector3(...toSt.lookAt);

    // Resaltar el tramo recorrido a lo largo de la línea
    const trailGeo = new THREE.TubeGeometry(lineCurve, 48, 0.22, 10, false);
    const trailMat = new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.72
    });
    this.activePathTrail = new THREE.Mesh(trailGeo, trailMat);
    this.macroGroup.add(this.activePathTrail);

    this.camTransition.active = false;
    this.soulAnimating = false;
    this.soulOrb.position.copy(fromPos);

    return new Promise((resolve) => {
      this.pathTravel = {
        elapsed: 0,
        durationMs: Math.max(600, durationMs),
        lineCurve,
        camCurve,
        startLook,
        endLook,
        resolve
      };
    });
  }

  selectInteriorSubStep(idx, { smoothCamera = true } = {}) {
    if (!this.isInsideStation) return;
    this.interiorSetSubStep?.(idx);
    const subCam = INTERIOR_SUBSTEP_CAMERAS[this.currentInteriorId]?.[idx];
    if (subCam && smoothCamera) {
      const targetLook = new THREE.Vector3(...subCam.lookAt);
      const targetPos = new THREE.Vector3(...subCam.pos);
      // Si el usuario ajustó el zoom manualmente dentro de la etapa, conservar su distancia de zoom
      if (this.userAdjustedZoom) {
        const currentDist = this.camera.position.distanceTo(this.controls.target);
        const dir = targetPos.clone().sub(targetLook);
        if (dir.lengthSq() > 0.0001) {
          dir.normalize();
          targetPos.copy(targetLook).addScaledVector(dir, currentDist);
        }
      }
      this.camTransition.targetPos.copy(targetPos);
      this.camTransition.targetLook.copy(targetLook);
      this.camTransition.active = true;
    }
  }

  setTourLock(locked) {
    this.tourLocked = Boolean(locked);
    if (this.controls) {
      // Mantener siempre el zoom habilitado dentro de cada etapa; bloquear rotación y paneo durante el tour
      this.controls.enabled = true;
      this.controls.enableZoom = true;
      this.controls.enableRotate = !this.tourLocked;
      this.controls.enablePan = !this.tourLocked;
    }
    if (this.tourLocked) {
      this.keysPressed?.clear();
      if (this.renderer?.domElement) {
        this.renderer.domElement.style.cursor = 'default';
      }
    }
  }

  prewarmRender() {
    this.controls.update();
    this.composer.render();
  }

  exitInterior({ returnToStation = null } = {}) {
    if (!this.isInsideStation) return;
    this.cancelPathTravel();
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    this.interiorAnimatables = [];
    this.interiorInteractive = [];
    this.interiorSetSubStep = null;
    this.currentSubSteps = null;
    this.onInteriorSubSteps?.(null);
    this.isInsideStation = false;
    this.currentInteriorId = null;
    this.macroGroup.visible = true;
    if (this.labelsLayer) {
      this.labelsLayer.style.display = this.showLabels ? 'block' : 'none';
    }

    this.scene.background = new THREE.Color('#050814');
    this.scene.fog = new THREE.FogExp2('#050814', 0.0055);
    this.controls.minDistance = 7;
    this.controls.maxDistance = 120;

    if (returnToStation) {
      const st = STATIONS.find((s) => s.id === returnToStation);
      if (st) {
        this.camera.position.set(...st.camPos);
        this.controls.target.set(...st.lookAt);
        this.camTransition.active = false;
        this.controls.update();
        return;
      }
    }
    this.setPresetView('overview');
  }

  playSoulJourney() {
    this.soulProgress = 0;
    this.soulTargetProgress = 1;
    this.soulAnimating = true;
  }

  setSoulAtStation(stationId) {
    this.soulAnimating = false;
    this.soulOrb.position.copy(this.getPos(stationId));
  }

  focusStation(stationId) {
    const st = STATIONS.find((s) => s.id === stationId);
    if (!st) return;
    this.camTransition.targetPos.set(...st.camPos);
    this.camTransition.targetLook.set(...st.lookAt);
    this.camTransition.active = true;
  }

  setPresetView(presetKey) {
    const preset = CAMERA_PRESETS[presetKey];
    if (!preset) return;
    this.camTransition.targetPos.set(...preset.pos);
    this.camTransition.targetLook.set(...preset.lookAt);
    this.camTransition.active = true;
  }

  setShowLabels(visible) {
    this.showLabels = visible;
    if (this.labelsLayer) {
      this.labelsLayer.style.display = visible ? 'block' : 'none';
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => this.onResize());

    const dom = this.renderer.domElement;
    dom.addEventListener(
      'wheel',
      () => {
        if (this.isInsideStation) {
          this.userAdjustedZoom = true;
          this.camTransition.active = false;
        } else if (!this.tourLocked) {
          this.camTransition.active = false;
        }
      },
      { passive: true }
    );
    dom.addEventListener(
      'touchstart',
      (e) => {
        if (this.isInsideStation && e.touches.length >= 2) {
          this.userAdjustedZoom = true;
          this.camTransition.active = false;
        }
      },
      { passive: true }
    );
    dom.addEventListener('pointerdown', (e) => {
      if (this.tourLocked) return;
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.camTransition.active = false;
    });

    dom.addEventListener('pointermove', (e) => {
      if (this.tourLocked) {
        dom.style.cursor = 'default';
        return;
      }
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      if (this.isInsideStation) {
        const meshes = this.interiorInteractive.map((i) => i.mesh);
        const hits = meshes.length > 0 ? this.raycaster.intersectObjects(meshes, false) : [];
        dom.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
        return;
      }
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
      dom.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
      this.onHoverStation?.(hits.length > 0 ? hits[0].object.userData.station : null);
    });

    dom.addEventListener('pointerup', (e) => {
      if (this.tourLocked) return;
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist > 6) return; // Fue arrastre de cámara, no clic

      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      if (this.isInsideStation) {
        const meshes = this.interiorInteractive.map((i) => i.mesh);
        const hits = meshes.length > 0 ? this.raycaster.intersectObjects(meshes, false) : [];
        if (hits.length > 0) {
          const item = this.interiorInteractive.find((i) => i.mesh === hits[0].object);
          item?.action?.();
        }
        return;
      }
      const hits = this.raycaster.intersectObjects(this.clickableMeshes, false);
      if (hits.length > 0 && !this.isInsideStation) {
        const st = hits[0].object.userData.station;
        this.enterStation(st.id);
        this.onSelectStation?.(st);
      }
    });
  }

  onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  updateLabels() {
    if (!this.showLabels || !this.labelsLayer) return;

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const tempV = new THREE.Vector3();
    const visible = [];

    for (const [id, item] of this.labels.entries()) {
      const group = this.stationMeshes.get(id);
      if (!group) continue;

      const side = item.station.labelSide || 'top';
      tempV.copy(group.position);
      if (side === 'bottom') {
        tempV.y -= item.station.radius * 0.72 + 0.85;
      } else if (side === 'right') {
        tempV.x += item.station.radius * 0.95 + 1.0;
      } else {
        tempV.y += item.station.radius * 0.78 + 0.85;
      }
      tempV.project(this.camera);

      if (tempV.z > 1) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
      } else {
        const x = (tempV.x * 0.5 + 0.5) * w;
        const y = (-tempV.y * 0.5 + 0.5) * h;
        const anchor =
          side === 'bottom'
            ? 'translate(-50%, 0%)'
            : side === 'right'
            ? 'translate(0%, -50%)'
            : 'translate(-50%, -100%)';
        visible.push({ el: item.el, x, y, anchor });
      }
    }

    // Evitar superposición vertical entre etiquetas cercanas en pantalla
    visible.sort((a, b) => a.y - b.y);
    for (let i = 0; i < visible.length; i++) {
      for (let j = 0; j < i; j++) {
        const dx = Math.abs(visible[i].x - visible[j].x);
        const dy = visible[i].y - visible[j].y;
        if (dx < 145 && dy < 28) {
          visible[i].y = visible[j].y + 28;
        }
      }
    }

    for (const v of visible) {
      v.el.style.transform = `${v.anchor} translate(${v.x}px, ${v.y}px)`;
      v.el.style.opacity = '1';
      v.el.style.pointerEvents = 'auto';
    }
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = this.clock.getDelta();
    const elapsed = this.clock.getElapsedTime();

    // Rotación sutil de estrellas y anillos
    if (this.starfield) {
      this.starfield.rotation.y += dt * 0.008;
    }

    for (const group of this.stationMeshes.values()) {
      if (group.userData.animRing) {
        group.userData.animRing.rotation.z += dt * 0.35;
      }
    }

    // Animación del alma viajera
    if (this.soulAnimating && this.soulPathCurve) {
      this.soulProgress += dt * this.soulSpeed;
      if (this.soulProgress >= this.soulTargetProgress) {
        this.soulProgress = this.soulTargetProgress;
        this.soulAnimating = false;
      }
      const pt = this.soulPathCurve.getPointAt(this.soulProgress);
      this.soulOrb.position.copy(pt);
    }

    // Recorrido continuo siguiendo la línea entre etapas durante el tour
    if (this.pathTravel) {
      this.pathTravel.elapsed += dt * 1000;
      const rawT = Math.min(1, this.pathTravel.elapsed / this.pathTravel.durationMs);
      const u = rawT * rawT * (3 - 2 * rawT); // smoothstep
      const linePt = this.pathTravel.lineCurve.getPoint(u);
      const camPt = this.pathTravel.camCurve.getPoint(u);
      this.soulOrb.position.copy(linePt);
      this.camera.position.copy(camPt);
      // Seguir el orbe sobre la línea y encuadrar suavemente el destino al final
      const lookTarget = linePt.clone().lerp(this.pathTravel.endLook, u * u);
      this.controls.target.lerp(lookTarget, 0.22);

      if (rawT >= 1) {
        this.controls.target.copy(this.pathTravel.endLook);
        const done = this.pathTravel.resolve;
        this.pathTravel = null;
        if (this.activePathTrail) {
          this.macroGroup.remove(this.activePathTrail);
          this.activePathTrail.geometry?.dispose();
          this.activePathTrail.material?.dispose();
          this.activePathTrail = null;
        }
        done?.({ cancelled: false });
      }
    }

    // Pulso del orbe del alma
    const s = 1 + Math.sin(elapsed * 3.5) * 0.1;
    this.soulOrb.scale.set(s, s, s);

    // Transición suave de cámara independiente del framerate
    if (this.camTransition.active) {
      const alpha = 1 - Math.exp(-5.8 * Math.min(dt, 0.05));
      this.camera.position.lerp(this.camTransition.targetPos, alpha);
      this.controls.target.lerp(this.camTransition.targetLook, alpha);
      if (
        this.camera.position.distanceTo(this.camTransition.targetPos) < 0.08 &&
        this.controls.target.distanceTo(this.camTransition.targetLook) < 0.08
      ) {
        this.camTransition.active = false;
      }
    }

    if (this.isInsideStation) {
      for (const fn of this.interiorAnimatables) {
        fn(elapsed, dt);
      }
      this.interiorGroup.traverse((obj) => {
        obj.userData?.updateCharacter?.(elapsed, dt);
      });
    }

    // Desplazamiento con teclas W, A, S, D relativo a la orientación de la cámara (deshabilitado durante el tour)
    if (!this.tourLocked && this.keysPressed && this.keysPressed.size > 0) {
      const speed = (this.isInsideStation ? 8.5 : 24.0) * dt;
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() > 0.0001) forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const move = new THREE.Vector3();
      if (this.keysPressed.has('w')) move.addScaledVector(forward, speed);
      if (this.keysPressed.has('s')) move.addScaledVector(forward, -speed);
      if (this.keysPressed.has('d')) move.addScaledVector(right, speed);
      if (this.keysPressed.has('a')) move.addScaledVector(right, -speed);

      this.camera.position.add(move);
      this.controls.target.add(move);
    }

    this.controls.update();
    if (!this.isInsideStation) {
      this.updateLabels();
    }
    this.composer.render();
  }
}
