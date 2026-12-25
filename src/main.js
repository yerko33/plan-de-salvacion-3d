import './style.css';
import { STATIONS, TOUR_SEQUENCE } from './data/planData.js';
import { PlanScene } from './scene/planScene.js';
import { AmbientAudio } from './ui/ambientAudio.js';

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

// Elementos de Simulador de Albedrío
const simCovenants = document.getElementById('sim-covenants');
const simAtonement = document.getElementById('sim-atonement');
const simVicarious = document.getElementById('sim-vicarious');
const simOutcomeTitle = document.getElementById('sim-outcome-title');
const simOutcomeDesc = document.getElementById('sim-outcome-desc');
const btnAnimateSoul = document.getElementById('btn-animate-soul');

const ambientAudio = new AmbientAudio();
let tourIndex = 0;
let tourPlaying = false;
let tourTimer = null;

const btnExitInterior = document.getElementById('btn-exit-interior');
const substepsBar = document.getElementById('substeps-bar');
const substepsButtons = document.getElementById('substeps-buttons');
const substepsDesc = document.getElementById('substeps-desc');
let currentStationId = STATIONS[0].id;

function renderSubSteps(subSteps) {
  if (!subSteps || subSteps.length === 0) {
    substepsBar.classList.add('hidden-btn');
    substepsButtons.innerHTML = '';
    substepsDesc.textContent = '';
    return;
  }

  substepsBar.classList.remove('hidden-btn');
  substepsButtons.innerHTML = '';
  subSteps.forEach((step, idx) => {
    const btn = document.createElement('button');
    btn.className = `timeline-item ${idx === 0 ? 'active' : ''}`;
    btn.textContent = step.title;
    btn.addEventListener('click', () => {
      scene3D.interiorSetSubStep?.(idx);
      substepsDesc.textContent = step.desc;
      substepsButtons.querySelectorAll('.timeline-item').forEach((b, i) => {
        b.classList.toggle('active', i === idx);
      });
    });
    substepsButtons.appendChild(btn);
  });
  substepsDesc.textContent = subSteps[0].desc;
}

function updateInteriorUI(isInside) {
  btnExitInterior.classList.toggle('hidden-btn', !isInside);
}

function renderInspector(station) {
  if (!station) return;
  currentStationId = station.id;
  if (window.innerWidth <= 900) {
    simPanel.classList.add('hidden');
  }
  inspectorPanel.classList.remove('hidden');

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
  document.querySelectorAll('.timeline-item').forEach((btn) => {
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
  scene3D.exitInterior();
  updateInteriorUI(false);
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && scene3D.isInsideStation) {
    scene3D.exitInterior();
    updateInteriorUI(false);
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

function goToTourStep(idx) {
  tourIndex = (idx + TOUR_SEQUENCE.length) % TOUR_SEQUENCE.length;
  const stId = TOUR_SEQUENCE[tourIndex];
  const st = STATIONS.find((s) => s.id === stId);
  if (!st) return;
  if (scene3D.isInsideStation) {
    scene3D.exitInterior();
    updateInteriorUI(false);
  }
  scene3D.focusStation(st.id);
  scene3D.setSoulAtStation(st.id);
  renderInspector(st);
}

function startTour() {
  tourPlaying = true;
  btnTourPlay.textContent = '⏸ Pausar Tour';
  goToTourStep(tourIndex);
  tourTimer = setInterval(() => {
    goToTourStep(tourIndex + 1);
  }, 6500);
}

function stopTour() {
  tourPlaying = false;
  btnTourPlay.textContent = '▶ Tour Guiado';
  if (tourTimer) {
    clearInterval(tourTimer);
    tourTimer = null;
  }
}

btnTourPlay.addEventListener('click', () => {
  if (tourPlaying) stopTour();
  else startTour();
});

btnTourPrev.addEventListener('click', () => {
  stopTour();
  goToTourStep(tourIndex - 1);
});

btnTourNext.addEventListener('click', () => {
  stopTour();
  goToTourStep(tourIndex + 1);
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
