import './style.css';
import { STATIONS, TOUR_SEQUENCE } from './data/planData.js';
import { PlanScene } from './scene/planScene.js';
import { AmbientAudio } from './ui/ambientAudio.js';
import { TourNarrator } from './ui/tourNarrator.js';

const container = document.getElementById('canvas-container');
const inspectorPanel = document.getElementById('inspector-panel');
const simPanel = document.getElementById('sim-panel');

// Elementos del Inspector
const inspCategory = document.getElementById('insp-category');
const inspTitle = document.getElementById('insp-title');
const inspSubtitle = document.getElementById('insp-subtitle');
const inspSummary = document.getElementById('insp-summary');
const inspPoints = document.getElementById('insp-points');
const inspScriptures = document.getElementById('insp-scriptures');
const inspSources = document.getElementById('insp-sources');

// Elementos de Tour y Timeline
const timelineEl = document.getElementById('timeline');
const btnTourPlay = document.getElementById('btn-tour-play');
const btnTourPrev = document.getElementById('btn-tour-prev');
const btnTourNext = document.getElementById('btn-tour-next');
const btnTourVoice = document.getElementById('btn-tour-voice');
const tourNarrationBar = document.getElementById('tour-narration-bar');
const tourNarrationStage = document.getElementById('tour-narration-stage');
const tourNarrationText = document.getElementById('tour-narration-text');

// Elementos de Simulador de Albedrío
const simCovenants = document.getElementById('sim-covenants');
const simAtonement = document.getElementById('sim-atonement');
const simVicarious = document.getElementById('sim-vicarious');
const simOutcomeTitle = document.getElementById('sim-outcome-title');
const simOutcomeDesc = document.getElementById('sim-outcome-desc');
const btnAnimateSoul = document.getElementById('btn-animate-soul');

const ambientAudio = new AmbientAudio();
const tourNarrator = new TourNarrator();
let tourIndex = 0;
let tourPlaying = false;
let tourRunId = 0;

const btnExitInterior = document.getElementById('btn-exit-interior');
const substepsBar = document.getElementById('substeps-bar');
const substepsButtons = document.getElementById('substeps-buttons');
const substepsDesc = document.getElementById('substeps-desc');
let currentStationId = STATIONS[0].id;

let currentSubSteps = null;

function highlightSubStep(idx) {
  if (!currentSubSteps || !currentSubSteps[idx]) return;
  substepsDesc.textContent = currentSubSteps[idx].desc;
  substepsButtons.querySelectorAll('.timeline-item').forEach((b, i) => {
    b.classList.toggle('active', i === idx);
  });
}

function renderSubSteps(subSteps) {
  currentSubSteps = subSteps && subSteps.length > 0 ? subSteps : null;
  if (!currentSubSteps) {
    substepsBar.classList.add('hidden-btn');
    substepsButtons.innerHTML = '';
    substepsDesc.textContent = '';
    return;
  }

  substepsBar.classList.remove('hidden-btn');
  substepsBar.classList.toggle('tour-locked', tourPlaying);
  substepsButtons.innerHTML = '';
  currentSubSteps.forEach((step, idx) => {
    const btn = document.createElement('button');
    btn.className = `timeline-item ${idx === 0 ? 'active' : ''}`;
    btn.textContent = step.title;
    btn.disabled = tourPlaying;
    btn.addEventListener('click', () => {
      if (tourPlaying) return;
      scene3D.selectInteriorSubStep(idx, { smoothCamera: true });
      highlightSubStep(idx);
    });
    substepsButtons.appendChild(btn);
  });
  substepsDesc.textContent = currentSubSteps[0].desc;
}

function updateInteriorUI(isInside) {
  btnExitInterior.classList.toggle('hidden-btn', !isInside || tourPlaying);
}

function setTourLockUI(locked) {
  scene3D.setTourLock(locked);
  substepsBar.classList.toggle('tour-locked', locked);
  substepsButtons.querySelectorAll('button').forEach((b) => {
    b.disabled = locked;
  });
  updateInteriorUI(scene3D.isInsideStation);
  if (locked) {
    inspectorPanel.classList.add('hidden');
    simPanel.classList.add('hidden');
  }
}

function renderInspector(station) {
  if (!station) return;
  currentStationId = station.id;
  if (!tourPlaying) {
    if (window.innerWidth <= 900) {
      simPanel.classList.add('hidden');
    }
    inspectorPanel.classList.remove('hidden');
  }

  inspCategory.textContent = station.category;
  inspTitle.textContent = station.title;
  inspSubtitle.textContent = station.subtitle;
  inspSummary.textContent = station.summary;

  inspPoints.innerHTML = '';
  station.keyPoints.forEach((pt) => {
    const li = document.createElement('li');
    li.textContent = pt;
    inspPoints.appendChild(li);
  });

  inspScriptures.innerHTML = '';
  station.scriptures.forEach((sc) => {
    const div = document.createElement('div');
    div.className = 'scripture-card';
    div.innerHTML = `<strong>${sc.ref}</strong><span>${sc.text}</span>`;
    inspScriptures.appendChild(div);
  });

  inspSources.innerHTML = '';
  station.sources.forEach((src) => {
    const li = document.createElement('li');
    li.textContent = src;
    inspSources.appendChild(li);
  });

  // Actualizar estado activo en la línea de tiempo
  document.querySelectorAll('#timeline .timeline-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.id === station.id);
  });
}

const scene3D = new PlanScene(container, {
  onSelectStation: (station) => {
    stopTour();
    renderInspector(station);
    updateInteriorUI(scene3D.isInsideStation);
    ambientAudio.playStageChime();
  },
  onHoverStation: () => {},
  onInteriorSubSteps: (subSteps) => {
    renderSubSteps(subSteps);
  }
});

btnExitInterior.addEventListener('click', () => {
  if (tourPlaying) return;
  scene3D.exitInterior();
  updateInteriorUI(false);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (tourPlaying) {
      stopTour();
      return;
    }
    if (scene3D.isInsideStation) {
      scene3D.exitInterior();
      updateInteriorUI(false);
    }
  }
});

// Construir línea de tiempo inferior con las etapas principales
TOUR_SEQUENCE.forEach((id, idx) => {
  const st = STATIONS.find((s) => s.id === id);
  if (!st) return;
  const btn = document.createElement('button');
  btn.className = 'timeline-item';
  btn.dataset.id = st.id;
  btn.textContent = `${idx + 1}. ${st.title}`;
  btn.addEventListener('click', () => {
    stopTour();
    tourIndex = idx;
    scene3D.enterStation(st.id);
    renderInspector(st);
    updateInteriorUI(true);
    ambientAudio.playStageChime();
  });
  timelineEl.appendChild(btn);
});

function showTourNarration(st, idx) {
  if (!tourNarrationBar) return;
  const desc = st.narration || `${st.title}. ${st.subtitle}.`;
  tourNarrationStage.textContent = `Etapa ${idx + 1} de ${TOUR_SEQUENCE.length} • ${st.title}`;
  tourNarrationText.textContent = desc;
  tourNarrationBar.classList.remove('hidden-btn');
  return desc;
}

function hideTourNarration() {
  tourNarrationBar?.classList.add('hidden-btn');
}

function waitCancellable(ms, runId) {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      if (runId !== tourRunId) {
        resolve(false);
        return;
      }
      if (performance.now() - start >= ms) {
        resolve(true);
        return;
      }
      setTimeout(tick, 120);
    };
    tick();
  });
}

async function runSubStepsAuto(subSteps, text, runId) {
  if (!subSteps || subSteps.length <= 1) return true;

  // Esperar brevemente para leer duración real del audio si está disponible
  await waitCancellable(350, runId);
  if (runId !== tourRunId) return false;

  const audioDur =
    tourNarrator.currentAudio && Number.isFinite(tourNarrator.currentAudio.duration) && tourNarrator.currentAudio.duration > 1
      ? tourNarrator.currentAudio.duration * 1000
      : Math.max(subSteps.length * 2600, text.length * 68);

  const stepMs = Math.max(2200, Math.round(audioDur / subSteps.length));

  for (let subIdx = 1; subIdx < subSteps.length; subIdx++) {
    const ok = await waitCancellable(stepMs, runId);
    if (!ok || runId !== tourRunId) return false;
    scene3D.selectInteriorSubStep(subIdx, { smoothCamera: true });
    highlightSubStep(subIdx);
  }
  // Breve pausa para apreciar la última sub-etapa antes de continuar
  return waitCancellable(Math.min(2000, Math.round(stepMs * 0.65)), runId);
}

async function goToTourStep(idx, { narrate = false, runId = tourRunId, lockInterior = tourPlaying, macroApproach = true } = {}) {
  tourIndex = (idx + TOUR_SEQUENCE.length) % TOUR_SEQUENCE.length;
  const stId = TOUR_SEQUENCE[tourIndex];
  const st = STATIONS.find((s) => s.id === stId);
  if (!st) return { cancelled: true };

  // 1. Si estamos dentro de otra etapa, salir al mapa general desde la etapa previa
  if (scene3D.isInsideStation) {
    scene3D.exitInterior({ returnToStation: scene3D.currentInteriorId });
  }
  setTourLockUI(lockInterior);
  renderInspector(st);
  const text = showTourNarration(st, tourIndex);

  // 2. En la vista general, acercarse suavemente a la etapa en el mapa antes de ingresar
  scene3D.setSoulAtStation(st.id);
  scene3D.focusStation(st.id);
  if (macroApproach) {
    const approachOk = await waitCancellable(1700, runId);
    if (!approachOk || runId !== tourRunId) return { cancelled: true };
  }

  // 3. Ingresar al interior de la etapa con encuadre panorámico completo (y en sub-etapa 0 si tiene etapas internas)
  const subSteps = scene3D.enterStation(st.id, { focusSubStep: 0 });
  setTourLockUI(lockInterior);
  if (subSteps && subSteps.length > 0) {
    highlightSubStep(0);
  }

  if (!narrate) return { cancelled: false };

  const narrationPromise = tourNarrator.speak(st, text);
  const subStepsPromise =
    subSteps && subSteps.length > 1
      ? runSubStepsAuto(subSteps, text, runId)
      : Promise.resolve(true);

  const [result, subOk] = await Promise.all([narrationPromise, subStepsPromise]);
  if (result.cancelled || !subOk || runId !== tourRunId) return { cancelled: true };

  // 4. Al terminar la etapa en el tour continuo, salir al mapa para dirigirse a la siguiente
  if (lockInterior && tourPlaying && runId === tourRunId) {
    scene3D.exitInterior({ returnToStation: st.id });
    setTourLockUI(true);
    const exitOk = await waitCancellable(650, runId);
    if (!exitOk || runId !== tourRunId) return { cancelled: true };
  }

  return { cancelled: false };
}

async function startTour() {
  tourRunId += 1;
  const runId = tourRunId;
  tourPlaying = true;
  btnTourPlay.textContent = '⏸ Pausar Tour';
  setTourLockUI(true);

  // Mostrar primero la vista general completa del Plan de Salvación
  if (scene3D.isInsideStation) {
    scene3D.exitInterior();
  } else {
    scene3D.setPresetView('overview');
  }
  const overviewOk = await waitCancellable(1600, runId);
  if (!overviewOk || !tourPlaying || runId !== tourRunId) return;

  let step = tourIndex;
  while (tourPlaying && runId === tourRunId) {
    const res = await goToTourStep(step, { narrate: true, runId, lockInterior: true, macroApproach: true });
    if (res.cancelled || !tourPlaying || runId !== tourRunId) break;
    step = (tourIndex + 1) % TOUR_SEQUENCE.length;
    if (step === 0) {
      scene3D.setPresetView('overview');
      stopTour();
      break;
    }
  }
}

function stopTour() {
  tourRunId += 1;
  tourPlaying = false;
  btnTourPlay.textContent = '▶ Tour Guiado';
  tourNarrator.stop();
  hideTourNarration();
  setTourLockUI(false);
}

btnTourPlay.addEventListener('click', () => {
  if (tourPlaying) stopTour();
  else startTour();
});

btnTourPrev.addEventListener('click', () => {
  const wasPlaying = tourPlaying;
  stopTour();
  tourIndex = (tourIndex - 1 + TOUR_SEQUENCE.length) % TOUR_SEQUENCE.length;
  if (wasPlaying) {
    startTour();
  } else {
    goToTourStep(tourIndex, { narrate: true, lockInterior: false });
  }
});

btnTourNext.addEventListener('click', () => {
  const wasPlaying = tourPlaying;
  stopTour();
  tourIndex = (tourIndex + 1) % TOUR_SEQUENCE.length;
  if (wasPlaying) {
    startTour();
  } else {
    goToTourStep(tourIndex, { narrate: true, lockInterior: false });
  }
});

btnTourVoice?.addEventListener('click', () => {
  const nextMuted = !tourNarrator.muted;
  tourNarrator.setMuted(nextMuted);
  btnTourVoice.textContent = nextMuted ? '🔇 Voz' : '🔊 Voz';
  btnTourVoice.classList.toggle('active', !nextMuted);
});

// Vistas rápidas
document.querySelectorAll('[data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    stopTour();
    if (scene3D.isInsideStation) {
      scene3D.exitInterior();
      updateInteriorUI(false);
    }
    document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    scene3D.setPresetView(btn.dataset.preset);
  });
});

// Toggle Etiquetas
const btnLabels = document.getElementById('btn-toggle-labels');
let labelsOn = true;
btnLabels.addEventListener('click', () => {
  labelsOn = !labelsOn;
  btnLabels.classList.toggle('active', labelsOn);
  scene3D.setShowLabels(labelsOn);
});

// Toggle Audio
const btnAudio = document.getElementById('btn-toggle-audio');
btnAudio.addEventListener('click', async () => {
  const active = await ambientAudio.toggle();
  btnAudio.textContent = active ? 'Audio: On' : 'Audio: Off';
  btnAudio.classList.toggle('active', active);
});

// Toggle Paneles
document.getElementById('btn-close-inspector').addEventListener('click', () => {
  inspectorPanel.classList.add('hidden');
});

document.getElementById('btn-toggle-sim').addEventListener('click', () => {
  const willOpen = simPanel.classList.contains('hidden');
  if (willOpen && window.innerWidth <= 900) {
    inspectorPanel.classList.add('hidden');
  }
  simPanel.classList.toggle('hidden');
});

document.getElementById('btn-close-sim').addEventListener('click', () => {
  simPanel.classList.add('hidden');
});

// Simulador de Albedrío
function updateSimulation() {
  const state = {
    covenants: simCovenants.checked,
    atonementApplied: simAtonement.checked,
    vicariousWork: simVicarious.checked
  };
  const destId = scene3D.updateSimulationPath(state);

  if (destId === 'celestial') {
    simOutcomeTitle.textContent = 'Reino Celestial y Exaltación';
    simOutcomeDesc.textContent =
      'Mediante la Expiación de Cristo, el arrepentimiento y los convenios fieles, el alma mora en la presencia del Padre y del Hijo.';
  } else if (destId === 'terrestrial') {
    simOutcomeTitle.textContent = 'Reino Terrestre';
    simOutcomeDesc.textContent =
      'Aunque no se guardaron los convenios en la mortalidad, la persona aceptó el Evangelio y la obra vicaria en el mundo de los espíritus.';
  } else {
    simOutcomeTitle.textContent = 'Reino Telestial';
    simOutcomeDesc.textContent =
      'Quienes rechazaron el Evangelio y los convenios son redimidos tras el Milenio mediante la resurrección universal.';
  }
}

[simCovenants, simAtonement, simVicarious].forEach((el) => {
  el.addEventListener('change', updateSimulation);
});

btnAnimateSoul.addEventListener('click', () => {
  stopTour();
  if (scene3D.isInsideStation) {
    scene3D.exitInterior();
    updateInteriorUI(false);
  }
  scene3D.setPresetView('overview');
  scene3D.playSoulJourney();
});

// Inicialización
renderInspector(STATIONS[0]);
updateSimulation();
