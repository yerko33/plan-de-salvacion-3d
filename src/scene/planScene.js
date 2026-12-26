import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { STATIONS, CAMERA_PRESETS } from '../data/planData.js';
import { buildInteriorScene } from './interiors.js';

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

    // Alma viajera
    this.soulPathCurve = null;
    this.soulProgress = 0;
    this.soulAnimating = false;
    this.soulTargetProgress = 1;
    this.soulSpeed = 0.12;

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

      // Núcleo principal
      const color = new THREE.Color(st.color);
      const coreGeo = new THREE.SphereGeometry(st.radius * 0.52, 32, 32);
      const coreMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: st.id === 'outer-darkness' ? 0.1 : st.id === 'atonement' || st.id === 'celestial' ? 0.9 : 0.45,
        roughness: st.id === 'outer-darkness' ? 0.9 : 0.25,
        metalness: 0.15
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.userData = { station: st };
      group.add(coreMesh);
      this.clickableMeshes.push(coreMesh);

      // Halo exterior translúcido
      if (st.id !== 'outer-darkness') {
        const haloGeo = new THREE.SphereGeometry(st.radius * 0.82, 24, 24);
        const haloMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: st.id === 'atonement' || st.id === 'celestial' ? 0.22 : 0.12,
          depthWrite: false
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        group.add(halo);
      }

      // Detalles simbólicos específicos por estación
      this.addStationSymbolism(group, st, color);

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
    if (st.id === 'atonement') {
      // Pilar vertical y horizontal luminoso (cruz estilizada de luz)
      const vBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 6.2, 16),
        new THREE.MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.9 })
      );
      const hBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 3.8, 16),
        new THREE.MeshBasicMaterial({ color: '#fff8d6', transparent: true, opacity: 0.9 })
      );
      hBar.rotation.z = Math.PI / 2;
      hBar.position.y = 0.8;
      group.add(vBar, hBar);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(st.radius * 1.15, 0.06, 12, 64),
        new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.7 })
      );
      ring.rotation.x = Math.PI / 2.4;
      group.add(ring);
      group.userData.animRing = ring;
    } else if (st.id === 'veil') {
      // Cortina/portal de anillo translúcido
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.14, 16, 64),
        new THREE.MeshBasicMaterial({ color: '#a8dadc', transparent: true, opacity: 0.65 })
      );
      torus.rotation.y = Math.PI / 2;
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(2.5, 48),
        new THREE.MeshBasicMaterial({
          color: '#a8dadc',
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      disc.rotation.y = Math.PI / 2;
      group.add(torus, disc);
    } else if (st.id === 'celestial') {
      // Tres anillos concéntricos representando los 3 grados del Reino Celestial (D. y C. 131)
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(st.radius * (0.85 + i * 0.28), 0.05, 12, 64),
          new THREE.MeshBasicMaterial({ color: '#ffe680', transparent: true, opacity: 0.75 - i * 0.15 })
        );
        ring.rotation.x = Math.PI / 3 + i * 0.4;
        ring.rotation.y = i * 0.5;
        group.add(ring);
        if (i === 0) group.userData.animRing = ring;
      }
    } else if (st.id === 'resurrection') {
      // Dos anillos entrelazados (cuerpo y espíritu reunidos inseparablemente)
      const r1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 })
      );
      const r2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.06, 12, 48),
        new THREE.MeshBasicMaterial({ color: '#ffd97d', transparent: true, opacity: 0.8 })
      );
      r1.rotation.x = Math.PI / 3;
      r2.rotation.y = Math.PI / 3;
      group.add(r1, r2);
      group.userData.animRing = r1;
    } else if (st.id === 'creation') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(st.radius * 0.95, 0.04, 12, 64),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2.2;
      group.add(ring);
      group.userData.animRing = ring;
    } else if (st.id === 'mortal') {
      // Pequeño hito de templo/convenio orbitando la vida terrenal
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 1.3, 4),
        new THREE.MeshStandardMaterial({ color: '#fff8e7', emissive: '#ffd97d', emissiveIntensity: 0.35 })
      );
      spire.position.set(0, st.radius * 0.65, 0);
      group.add(spire);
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
      [this.getPos('mortal'), new THREE.Vector3(6, 1.5, -1), this.getPos('spirit-paradise'), this.getPos('resurrection')],
      '#80ed99',
      0.05,
      0.3
    );
    this.createCurveTube(
      [this.getPos('mortal'), new THREE.Vector3(6, -2.5, 1), this.getPos('spirit-prison'), this.getPos('resurrection')],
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

  enterStation(stationId) {
    const st = STATIONS.find((s) => s.id === stationId);
    if (!st) return;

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
    this.onInteriorSubSteps?.(subSteps || null);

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
    this.scene.fog = new THREE.FogExp2(bgHex, 0.012);

    this.controls.minDistance = 1.2;
    this.controls.maxDistance = 38;
    this.camera.position.set(0, 7.5, 16);
    this.controls.target.set(0, 1.8, -2);
    this.camTransition.active = false;
  }

  exitInterior() {
    if (!this.isInsideStation) return;
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children[0]);
    }
    this.interiorAnimatables = [];
    this.interiorInteractive = [];
    this.interiorSetSubStep = null;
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
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.camTransition.active = false;
    });

    dom.addEventListener('pointermove', (e) => {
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

    for (const [id, item] of this.labels.entries()) {
      const group = this.stationMeshes.get(id);
      if (!group) continue;

      tempV.copy(group.position);
      tempV.y += item.station.radius * 0.72 + 0.6;
      tempV.project(this.camera);

      if (tempV.z > 1) {
        item.el.style.opacity = '0';
        item.el.style.pointerEvents = 'none';
      } else {
        const x = (tempV.x * 0.5 + 0.5) * w;
        const y = (-tempV.y * 0.5 + 0.5) * h;
        item.el.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
        item.el.style.opacity = '1';
        item.el.style.pointerEvents = 'auto';
      }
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

    // Pulso del orbe del alma
    const s = 1 + Math.sin(elapsed * 3.5) * 0.1;
    this.soulOrb.scale.set(s, s, s);

    // Transición suave de cámara
    if (this.camTransition.active) {
      this.camera.position.lerp(this.camTransition.targetPos, 0.06);
      this.controls.target.lerp(this.camTransition.targetLook, 0.06);
      if (
        this.camera.position.distanceTo(this.camTransition.targetPos) < 0.15 &&
        this.controls.target.distanceTo(this.camTransition.targetLook) < 0.15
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

    // Desplazamiento con teclas W, A, S, D relativo a la orientación de la cámara
    if (this.keysPressed && this.keysPressed.size > 0) {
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
