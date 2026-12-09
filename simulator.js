/**
 * Enjin Simulator Latihan Pematerian SMD (SMT Virtual Training Simulator)
 * Menguruskan fizik haba, logik alat, drag soldering, kecacatan IPC, dan kemaskini antaramuka.
 */

(function () {
  const STORAGE_KEY = 'smt_simulator_progress_v1';

  const dom = {
    canvas: document.getElementById('pcbCanvas'),
    canvasWrapper: document.getElementById('canvasWrapper'),
    activeStepPill: document.getElementById('activeStepPill'),
    activeStepText: document.getElementById('activeStepText'),
    btnToggleGuidance: document.getElementById('btnToggleGuidance'),
    guidanceDrawer: document.getElementById('guidanceDrawer'),
    btnCollapseGuidance: document.getElementById('btnCollapseGuidance'),
    statusCard: document.getElementById('statusCard'),
    exerciseList: document.getElementById('exerciseList'),
    sidebar: document.getElementById('exerciseSidebar'),
    btnToggleDrawer: document.getElementById('btnToggleDrawer'),
    btnCloseDrawer: document.getElementById('btnCloseDrawer'),
    btnToggleVr: document.getElementById('btnToggleVr'),
    btnResetView: document.getElementById('btnResetView'),
    btnZoomIn: document.getElementById('btnZoomIn'),
    btnZoomOut: document.getElementById('btnZoomOut'),
    btnViewTop: document.getElementById('btnViewTop'),
    btnViewIso: document.getElementById('btnViewIso'),
    btnCamLockMode: document.getElementById('btnCamLockMode'),
    btnToggleStatusCard: document.getElementById('btnToggleStatusCard'),
    statusCardBody: document.getElementById('statusCardBody'),
    zoomReadout: document.getElementById('zoomReadout'),
    headerExerciseBadge: document.getElementById('headerExerciseBadge'),
    headerExerciseName: document.getElementById('headerExerciseName'),
    headerProgressText: document.getElementById('headerProgressText'),
    overallPercent: document.getElementById('overallPercent'),
    overallBar: document.getElementById('overallBar'),
    btnResetProgress: document.getElementById('btnResetProgress'),

    toolBtns: document.querySelectorAll('.tool-btn'),
    btnRotateComp: document.getElementById('btnRotateComp'),
    btnResetExercise: document.getElementById('btnResetExercise'),
    btnInspectQuality: document.getElementById('btnInspectQuality'),

    statusBadge: document.getElementById('statusBadge'),
    selectedToolTitle: document.getElementById('selectedToolTitle'),
    selectedTempBadge: document.getElementById('selectedTempBadge'),
    selectedToolDesc: document.getElementById('selectedToolDesc'),
    toolControlsArea: document.getElementById('toolControlsArea'),
    tempControlRow: document.getElementById('tempControlRow'),
    tipControlRow: document.getElementById('tipControlRow'),
    tempSlider: document.getElementById('tempSlider'),
    tempSliderVal: document.getElementById('tempSliderVal'),
    recTempSpan: document.getElementById('recTempSpan'),
    tipSelect: document.getElementById('tipSelect'),

    stepChecklist: document.getElementById('stepChecklist'),
    stepProgressCount: document.getElementById('stepProgressCount'),
    exerciseTipNote: document.getElementById('exerciseTipNote'),

    detailTitle: document.getElementById('detailTitle'),
    detailObjective: document.getElementById('detailObjective'),
    specComponent: document.getElementById('specComponent'),
    specFootprint: document.getElementById('specFootprint'),
    specTemp: document.getElementById('specTemp'),
    specTip: document.getElementById('specTip'),
    componentStatusChip: document.getElementById('componentStatusChip'),
    componentStatusText: document.getElementById('componentStatusText'),
    padTelemetryList: document.getElementById('padTelemetryList'),

    thermalHud: document.getElementById('thermalHud'),
    thermalPadLabel: document.getElementById('thermalPadLabel'),
    thermalBarFill: document.getElementById('thermalBarFill'),
    thermalStateText: document.getElementById('thermalStateText'),
    toastBanner: document.getElementById('toastBanner'),

    inspectionModal: document.getElementById('inspectionModal'),
    btnCloseModal: document.getElementById('btnCloseModal'),
    inspModalTitle: document.getElementById('inspModalTitle'),
    inspVerdictBadge: document.getElementById('inspVerdictBadge'),
    inspScore: document.getElementById('inspScore'),
    inspIllustration: document.getElementById('inspIllustration'),
    inspGoodList: document.getElementById('inspGoodList'),
    inspIssueList: document.getElementById('inspIssueList'),
    btnModalRepair: document.getElementById('btnModalRepair'),
    btnModalRetry: document.getElementById('btnModalRetry'),
    btnModalNext: document.getElementById('btnModalNext')
  };

  const renderer = new PcbRenderer3D(dom.canvas);

  let progressMap = loadProgress();
  let currentExerciseIdx = 0;
  let camLockMode = 'auto'; // 'auto' | 'orbit' | 'pan'
  let toastTimer = null;
  let lastFrameTime = performance.now();

  const state = {
    exercise: EXERCISES[0],
    activeTool: 'iron',
    ironTemp: 345,
    liveIronTemp: 345,
    hotAirTemp: 365,
    liveHotAirTemp: 365,
    wickTemp: 350,
    ironTip: 'chisel',

    componentPlaced: false,
    componentPos: { x: 0, y: 0 },
    componentRotation: 0,
    tombstoned: false,
    hotAirProgress: 0,
    hotAirReadyAnnounced: false,
    damagedRemoved: false,
    tqfpBridgeSeeded: false,
    forceLiftAttempts: 0,

    padStates: {},
    bridges: [],
    solderBalls: [],
    completedSteps: new Set(),
    isApplyingTool: false,
    activePadId: null,
    activeBridge: null,
    draggingComponent: false
  };

  let lastTempUiSync = 0;

  // KAWALAN POINTER & SENTUH
  const pointer = {
    down: false,
    mode: null, // 'orbit' | 'pan' | 'tool' | 'dragComp'
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    touches: new Map(),
    lastPinchDist: null
  };

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progressMap));
    } catch {
      // Abaikan jika storan disekat
    }
  }

  function showToast(msg, duration = 3000) {
    dom.toastBanner.textContent = msg;
    dom.toastBanner.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toastBanner.classList.add('hidden');
    }, duration);
  }

  function populateTipsSelect() {
    dom.tipSelect.innerHTML = '';
    for (const tip of IRON_TIPS) {
      const opt = document.createElement('option');
      opt.value = tip.id;
      opt.textContent = tip.name;
      dom.tipSelect.appendChild(opt);
    }
  }

  function loadExercise(idx) {
    currentExerciseIdx = Math.max(0, Math.min(EXERCISES.length - 1, idx));
    const ex = EXERCISES[currentExerciseIdx];
    state.exercise = ex;

    // Tetapkan suhu dan mata disyorkan secara automatik sebagai titik permulaan mudah,
    // tetapi pelajar masih bebas melarasnya.
    const midTemp = Math.round((ex.recommendedTemp[0] + ex.recommendedTemp[1]) / 2 / 5) * 5;
    state.ironTemp = midTemp;
    state.liveIronTemp = midTemp - 4;
    state.ironTip = ex.recommendedTips[0] || 'chisel';
    state.hotAirTemp = ex.isRework ? 365 : 350;
    state.liveHotAirTemp = state.hotAirTemp;

    state.padStates = {};
    for (const pad of ex.pads) {
      state.padStates[pad.id] = {
        flux: 0,
        heat: 0,
        heatTime: 0,
        tinned: ex.isRework ? true : false,
        solderState: ex.isRework ? 'oxidized' : 'none', // none | tacked | good | cold | excess | open | oxidized | cleaned
        lifted: false,
        overheated: false,
        tackAmount: 0,
        tackOffset: { u: 0, v: 0 },
        solderAmount: 0
      };
    }

    state.bridges = [];
    state.solderBalls = [];
    state.completedSteps = new Set();
    state.tombstoned = false;
    state.tombstonePivotSide = 'left';
    state.hotAirProgress = 0;
    state.hotAirReadyAnnounced = false;
    state.damagedRemoved = false;
    state.tqfpBridgeSeeded = false;
    state.forceLiftAttempts = 0;
    state.isApplyingTool = false;
    state.activePadId = null;

    if (ex.isRework) {
      state.componentPlaced = true;
      state.componentPos = { x: 0, y: 0 };
      state.componentRotation = 0;
      state.activeTool = 'flux';
    } else {
      state.componentPlaced = false;
      state.componentPos = { x: 0, y: 0 };
      state.componentRotation = ex.initialRotation || 0;
      state.activeTool = 'flux';
    }

    renderer.setCameraPreset('reset');
    if (ex.id === 3 || ex.id === 4) {
      renderer.camera.zoom = 1.45;
    } else if (ex.id === 8) {
      renderer.camera.zoom = 1.05;
    }

    dom.sidebar.classList.remove('open');
    setGuidanceOpen(false);
    renderAllUI();
    showToast(`Latihan ${ex.id}: ${ex.title} dimuatkan.`);
  }

  function renderExerciseList() {
    dom.exerciseList.innerHTML = '';
    let passedCount = 0;

    EXERCISES.forEach((ex, idx) => {
      const rec = progressMap[ex.id];
      if (rec && rec.passed) passedCount++;

      const btn = document.createElement('button');
      btn.className = `ex-item${idx === currentExerciseIdx ? ' active' : ''}`;
      let statusCls = 'todo';
      let statusText = ex.difficulty;
      if (rec) {
        statusCls = rec.passed ? 'pass' : 'fail';
        statusText = rec.passed ? `Lulus (${rec.score}%)` : `Perlu Baiki (${rec.score}%)`;
      }

      btn.innerHTML = `
        <div class="ex-top">
          <span class="ex-code">${ex.code} • ${ex.footprint}</span>
          <span class="ex-status ${statusCls}">${statusText}</span>
        </div>
        <span class="ex-title">${ex.id}. ${ex.title}</span>
        <span class="ex-sub">${ex.subtitle}</span>
      `;
      btn.addEventListener('click', () => loadExercise(idx));
      dom.exerciseList.appendChild(btn);
    });

    const pct = Math.round((passedCount / EXERCISES.length) * 100);
    dom.headerProgressText.textContent = `${passedCount}/${EXERCISES.length} Lulus`;
    dom.overallPercent.textContent = `${pct}%`;
    dom.overallBar.style.width = `${pct}%`;
  }

  function evaluateStepsProgress() {
    const ex = state.exercise;
    const pads = ex.pads;
    const allFluxed = pads.filter(p => state.padStates[p.id].flux > 0.1).length >= Math.min(2, pads.length);
    const anyFluxed = pads.some(p => state.padStates[p.id].flux > 0.1);

    if (anyFluxed) state.completedSteps.add('flux');

    if (ex.id === 1) {
      if (state.padStates.P1.tinned || state.padStates.P1.solderState !== 'none') state.completedSteps.add('tack_prep');
      if (state.componentPlaced) state.completedSteps.add('place');
      if (state.componentPlaced && state.padStates.P1.solderState === 'good' && state.padStates.P2.solderState === 'good') {
        state.completedSteps.add('solder');
      }
    } else if (ex.id === 2) {
      if (state.componentPlaced) state.completedSteps.add('place');
      if (state.componentPlaced && state.padStates.P1.solderState === 'good') state.completedSteps.add('solder_1');
      if (state.componentPlaced && state.padStates.P2.solderState === 'good') state.completedSteps.add('solder_2');
    } else if (ex.id === 3) {
      if (renderer.camera.zoom >= 1.3) state.completedSteps.add('zoom');
      if (state.componentPlaced) state.completedSteps.add('place');
      if (state.componentPlaced && pads.every(p => state.padStates[p.id].solderState === 'good')) state.completedSteps.add('solder');
    } else if (ex.id === 4) {
      if (allFluxed) state.completedSteps.add('flux');
      if (state.componentPlaced) state.completedSteps.add('place');
      if (state.componentPlaced && pads.every(p => state.padStates[p.id].solderState === 'good')) state.completedSteps.add('solder');
    } else if (ex.id === 5) {
      if (state.componentPlaced) state.completedSteps.add('place');
      if (state.componentPlaced && normalizeRot(state.componentRotation) === ex.targetRotation) state.completedSteps.add('orient');
      if (state.componentPlaced && pads.every(p => state.padStates[p.id].solderState === 'good')) state.completedSteps.add('solder');
    } else if (ex.id === 6) {
      if (state.componentPlaced && normalizeRot(state.componentRotation) === ex.targetRotation) state.completedSteps.add('place');
      if (state.componentPlaced && state.padStates.P3.solderState === 'good') state.completedSteps.add('solder_tack');
      if (state.componentPlaced && state.padStates.P1.solderState === 'good' && state.padStates.P2.solderState === 'good') {
        state.completedSteps.add('solder_rest');
      }
    } else if (ex.id === 7) {
      if (state.componentPlaced && normalizeRot(state.componentRotation) === ex.targetRotation) state.completedSteps.add('place');
      if (state.componentPlaced && (state.padStates.P1.solderState === 'good' || state.padStates.P5.solderState === 'good')) {
        state.completedSteps.add('tack');
      }
      if (state.componentPlaced && pads.every(p => state.padStates[p.id].solderState === 'good')) state.completedSteps.add('drag');
    } else if (ex.id === 8) {
      if (state.componentPlaced && normalizeRot(state.componentRotation) === ex.targetRotation) state.completedSteps.add('place');
      if (state.componentPlaced && state.padStates.P1.solderState === 'good' && state.padStates.P17.solderState === 'good') {
        state.completedSteps.add('tack');
      }
      const goodCount = pads.filter(p => state.padStates[p.id].solderState === 'good').length;
      if (state.componentPlaced && goodCount >= 28) state.completedSteps.add('drag');
      if (state.tqfpBridgeSeeded && state.bridges.every(b => !b.active) && goodCount >= 28) state.completedSteps.add('wick');
    } else if (ex.id === 9) {
      if (state.componentPlaced && normalizeRot(state.componentRotation) === ex.targetRotation) state.completedSteps.add('place');
      const anchorsOk = ['A1', 'A2', 'A3', 'A4'].every(id => state.padStates[id].solderState === 'good');
      const sigOk = ['D1', 'D2', 'D3', 'D4', 'D5'].every(id => state.padStates[id].solderState === 'good');
      if (state.componentPlaced && anchorsOk) state.completedSteps.add('anchor');
      if (state.componentPlaced && sigOk) state.completedSteps.add('signal');
    } else if (ex.id === 10) {
      if (state.hotAirProgress >= 0.85) state.completedSteps.add('hotair');
      if (state.damagedRemoved) state.completedSteps.add('lift');
      if (state.damagedRemoved && pads.every(p => state.padStates[p.id].solderState === 'cleaned')) state.completedSteps.add('wick');
    }
  }

  function normalizeRot(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function getAlignmentInfo() {
    const ex = state.exercise;
    const offset = Math.hypot(state.componentPos.x, state.componentPos.y);
    // Toleransi ketat mengikut piawaian IPC-A-610 supaya komponen senget dikesan sebagai ralat
    const tolerance = ex.id === 4 ? 2.0 : ex.id === 3 ? 2.5 : ex.id >= 6 ? 3.0 : 3.5;
    return {
      offset,
      tolerance,
      isAligned: offset <= tolerance,
      isSeverelyMisaligned: offset > tolerance * 2.1
    };
  }

  function isComponentSolderLocked() {
    if (!state.componentPlaced || state.hotAirProgress >= 0.7) return false;
    return state.exercise.pads.some(p => {
      const s = state.padStates[p.id].solderState;
      return ['good', 'cold', 'excess', 'tacked', 'oxidized', 'open'].includes(s);
    });
  }

  function isLeadOffPad(pad) {
    if (!state.componentPlaced || state.exercise.isRework) return false;
    // Kira jarak pergeseran kaki komponen berbanding kedudukan pad
    const dx = state.componentPos.x;
    const dy = state.componentPos.y;
    const maxShiftX = pad.w * 0.45 + 6;
    const maxShiftY = pad.h * 0.45 + 6;
    return Math.abs(dx) > maxShiftX || Math.abs(dy) > maxShiftY;
  }

  function worldToPadLocal(pad, pt) {
    let ux = 0, uy = 0, vx = 0, vy = 0, padOuter = 0, padWidth = 0;
    if (pad.side === 'left') {
      ux = -1; uy = 0; vx = 0; vy = 1; padOuter = pad.w / 2; padWidth = pad.h;
    } else if (pad.side === 'right') {
      ux = 1; uy = 0; vx = 0; vy = 1; padOuter = pad.w / 2; padWidth = pad.h;
    } else if (pad.side === 'top') {
      ux = 0; uy = -1; vx = 1; vy = 0; padOuter = pad.h / 2; padWidth = pad.w;
    } else {
      ux = 0; uy = 1; vx = 1; vy = 0; padOuter = pad.h / 2; padWidth = pad.w;
    }
    const dx = pt.x - pad.x;
    const dy = pt.y - pad.y;
    const uRaw = dx * ux + dy * uy;
    const vRaw = dx * vx + dy * vy;
    return {
      u: Math.max(-padOuter * 0.55, Math.min(padOuter * 0.55, uRaw)),
      v: Math.max(-padWidth * 0.35, Math.min(padWidth * 0.35, vRaw))
    };
  }

  function spawnSolderBallsNearPad(pad, count = 4) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.max(pad.w, pad.h) * 0.6 + 5 + Math.random() * 14;
      state.solderBalls.push({
        x: pad.x + Math.cos(ang) * dist,
        y: pad.y + Math.sin(ang) * dist,
        r: 1.5 + Math.random() * 1.6
      });
    }
  }

  function renderStatusCard() {
    const tool = TOOL_CATALOG[state.activeTool];
    const ex = state.exercise;

    dom.toolBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === state.activeTool);
    });

    dom.selectedToolTitle.textContent = tool.name;
    dom.selectedToolDesc.textContent = tool.description;

    // Suhu & status badge (memaparkan suhu semasa yang turun naik secara realistik)
    if (tool.hasTemp) {
      const targetTemp = state.activeTool === 'iron' ? state.ironTemp : state.activeTool === 'hotair' ? state.hotAirTemp : state.wickTemp;
      const liveTemp = state.activeTool === 'iron'
        ? Math.round(state.liveIronTemp)
        : state.activeTool === 'hotair'
          ? Math.round(state.liveHotAirTemp)
          : state.wickTemp;

      dom.selectedTempBadge.classList.remove('hidden');
      dom.selectedTempBadge.textContent = state.activeTool === 'iron'
        ? `${liveTemp}°C / ${targetTemp}°C`
        : `${liveTemp}°C`;
      dom.toolControlsArea.classList.remove('hidden');
      dom.tempControlRow.classList.remove('hidden');
      dom.tempSlider.min = tool.minTemp;
      dom.tempSlider.max = tool.maxTemp;
      dom.tempSlider.value = targetTemp;
      dom.tempSliderVal.textContent = `${targetTemp}°C (Mata: ${liveTemp}°C)`;
      dom.recTempSpan.textContent = `${ex.recommendedTemp[0]}°C – ${ex.recommendedTemp[1]}°C`;

      if (liveTemp < 300) {
        dom.statusBadge.textContent = 'TERLALU SEJUK';
        dom.statusBadge.className = 'status-badge badge-warn';
      } else if (liveTemp > 390) {
        dom.statusBadge.textContent = 'RISIKO OVERHEAT';
        dom.statusBadge.className = 'status-badge badge-hot';
      } else if (liveTemp >= ex.recommendedTemp[0] && liveTemp <= ex.recommendedTemp[1]) {
        dom.statusBadge.textContent = 'SUHU OPTIMUM';
        dom.statusBadge.className = 'status-badge badge-ok';
      } else {
        dom.statusBadge.textContent = 'SUHU BOLEH GUNA';
        dom.statusBadge.className = 'status-badge badge-ok';
      }

      if (tool.hasTip) {
        dom.tipControlRow.classList.remove('hidden');
        dom.tipSelect.value = state.ironTip;
      } else {
        dom.tipControlRow.classList.add('hidden');
      }
    } else {
      dom.selectedTempBadge.classList.add('hidden');
      dom.toolControlsArea.classList.add('hidden');
      dom.statusBadge.textContent = tool.badge;
      dom.statusBadge.className = 'status-badge badge-ok';
    }

    // Panduan langkah demi langkah & Bar Langkah Aktif
    evaluateStepsProgress();
    dom.stepChecklist.innerHTML = '';
    let firstPending = true;
    let doneCount = 0;
    let activeIdx = ex.steps.length - 1;
    let activeText = 'Semua langkah selesai! Klik "Periksa Kualiti".';

    ex.steps.forEach((step, i) => {
      const isDone = state.completedSteps.has(step.id);
      if (isDone) doneCount++;
      const li = document.createElement('li');
      if (isDone) {
        li.className = 'done';
      } else if (firstPending) {
        li.className = 'current';
        activeIdx = i;
        activeText = step.text;
        firstPending = false;
      }
      li.innerHTML = `
        <span class="step-dot">${isDone ? '✓' : i + 1}</span>
        <span>${step.text}</span>
      `;
      dom.stepChecklist.appendChild(li);
    });

    if (doneCount === ex.steps.length) {
      dom.activeStepPill.textContent = `✓ ${doneCount}/${ex.steps.length} Selesai`;
      dom.activeStepText.textContent = 'Semua langkah selesai! Klik "Periksa Kualiti".';
    } else {
      dom.activeStepPill.textContent = `Langkah ${activeIdx + 1}/${ex.steps.length}`;
      dom.activeStepText.textContent = activeText;
    }

    dom.stepProgressCount.textContent = `${doneCount}/${ex.steps.length}`;
    dom.exerciseTipNote.textContent = `💡 Tip Industri: ${ex.tipsHint}`;
  }

  function renderInspectorPanel() {
    const ex = state.exercise;
    dom.headerExerciseBadge.textContent = `Latihan ${ex.id}/10`;
    dom.headerExerciseName.textContent = ex.title;

    dom.detailTitle.textContent = `Latihan ${ex.id}: ${ex.title}`;
    dom.detailObjective.textContent = ex.objective;
    dom.specComponent.textContent = ex.componentLabel;
    dom.specFootprint.textContent = ex.footprint;
    dom.specTemp.textContent = `${ex.recommendedTemp[0]}°C – ${ex.recommendedTemp[1]}°C`;
    const recTipObj = IRON_TIPS.find(t => t.id === ex.recommendedTips[0]);
    dom.specTip.textContent = recTipObj ? recTipObj.name.split(' (')[0] : 'Standard';

    // Status komponen
    const dot = dom.componentStatusChip.querySelector('.dot');
    if (ex.isRework) {
      if (!state.damagedRemoved) {
        dot.className = 'dot dot-err';
        dom.componentStatusText.textContent = state.hotAirProgress >= 0.85
          ? 'Pateri cair! Guna Pinset untuk angkat IC rosak'
          : 'IC rosak masih terpateri — guna Fluks + Udara Panas';
      } else {
        dot.className = 'dot dot-ok';
        dom.componentStatusText.textContent = 'IC rosak berjaya ditanggalkan — bersihkan pad guna Solder Wick';
      }
    } else if (!state.componentPlaced) {
      dot.className = 'dot dot-pending';
      dom.componentStatusText.textContent = 'Komponen di dalam dulang — pilih Pinset & klik PCB';
    } else if (state.tombstoned) {
      dot.className = 'dot dot-err';
      dom.componentStatusText.textContent = 'TOMBSTONING! Komponen terjungkit — baiki guna Udara Panas';
    } else if (ex.requirePolarity && normalizeRot(state.componentRotation) !== ex.targetRotation) {
      dot.className = 'dot dot-err';
      dom.componentStatusText.textContent = `Orientasi salah (${normalizeRot(state.componentRotation)}°) — tekan Putar 90°`;
    } else {
      const align = getAlignmentInfo();
      if (!align.isAligned) {
        dot.className = 'dot dot-err';
        dom.componentStatusText.textContent = `Tidak di tengah pad! (Ralat: ${align.offset.toFixed(1)} unit) — seret guna Pinset`;
      } else {
        dot.className = 'dot dot-ok';
        dom.componentStatusText.textContent = 'Komponen sejajar di tengah tapak PCB';
      }
    }

    // Telemetri pad (ringkaskan jika > 12 pad supaya kemas)
    dom.padTelemetryList.innerHTML = '';
    const padsToShow = ex.pads.length <= 10 ? ex.pads : ex.pads.filter((_, i) => i % 2 === 0 || state.padStates[ex.pads[i].id].solderState !== 'none');
    for (const pad of padsToShow) {
      const ps = state.padStates[pad.id];
      let pillCls = 'idle';
      let label = 'Belum dipateri';
      if (ps.lifted) { pillCls = 'bad'; label = 'Pad Terangkat!'; }
      else if (ps.overheated) { pillCls = 'bad'; label = 'Overheat (Baiki)'; }
      else if (ps.solderState === 'good') { pillCls = 'good'; label = 'Fillet Baik'; }
      else if (ps.solderState === 'cleaned') { pillCls = 'good'; label = 'Bersih & Rata'; }
      else if (ps.solderState === 'tacked') {
        const amt = ps.tackAmount || 0.7;
        pillCls = amt > 1.05 ? 'warn' : 'good';
        label = amt < 0.45 ? 'Tack (Sedikit)' : amt > 1.05 ? 'Tack (Berlebihan)' : 'Tack (Optimum)';
      }
      else if (ps.solderState === 'cold') { pillCls = 'bad'; label = 'Pateri Sejuk'; }
      else if (ps.solderState === 'open') { pillCls = 'bad'; label = 'Litar Terbuka'; }
      else if (ps.solderState === 'excess') { pillCls = 'warn'; label = 'Lebihan Pateri'; }
      else if (ps.solderState === 'oxidized') { pillCls = 'warn'; label = 'Pateri Lama'; }
      else if (ps.flux > 0.1) { pillCls = 'idle'; label = 'Fluks Disapu'; }

      const row = document.createElement('div');
      row.className = 'pad-row';
      row.innerHTML = `<span>${pad.label}</span><span class="pad-pill ${pillCls}">${label}</span>`;
      dom.padTelemetryList.appendChild(row);
    }

    const activeBridges = state.bridges.filter(b => b.active);
    if (activeBridges.length > 0) {
      const bRow = document.createElement('div');
      bRow.className = 'pad-row';
      bRow.innerHTML = `<span>⚠ Jambatan Pateri (${activeBridges.length})</span><span class="pad-pill bad">Guna Solder Wick</span>`;
      dom.padTelemetryList.prepend(bRow);
    }
    if (state.solderBalls.length > 0) {
      const sbRow = document.createElement('div');
      sbRow.className = 'pad-row';
      sbRow.innerHTML = `<span>⚠ Bebola Pateri (${state.solderBalls.length})</span><span class="pad-pill bad">Balling / Beading</span>`;
      dom.padTelemetryList.prepend(sbRow);
    }

    dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
  }

  function renderAllUI() {
    renderExerciseList();
    renderStatusCard();
    renderInspectorPanel();
  }

  // CARIAN SASARAN DALAM KOORDINAT DUNIA PCB
  function findNearestPad(pt, extraMargin = 11) {
    let best = null;
    let bestDist = Infinity;
    for (const pad of state.exercise.pads) {
      const hw = pad.w / 2 + extraMargin;
      const hh = pad.h / 2 + extraMargin;
      if (Math.abs(pt.x - pad.x) <= hw && Math.abs(pt.y - pad.y) <= hh) {
        const d = Math.hypot(pt.x - pad.x, pt.y - pad.y);
        if (d < bestDist) {
          bestDist = d;
          best = pad;
        }
      }
    }
    return best;
  }

  function findNearestBridge(pt) {
    for (const b of state.bridges) {
      if (!b.active) continue;
      const pA = state.exercise.pads.find(p => p.id === b.a);
      const pB = state.exercise.pads.find(p => p.id === b.b);
      if (!pA || !pB) continue;
      const mx = (pA.x + pB.x) / 2;
      const my = (pA.y + pB.y) / 2;
      if (Math.hypot(pt.x - mx, pt.y - my) < 22) {
        return b;
      }
    }
    return null;
  }

  function isInsideComponent(pt) {
    if (!state.componentPlaced) return false;
    const { w, h } = state.exercise.componentDims;
    return Math.abs(pt.x - state.componentPos.x) <= w * 0.65 && Math.abs(pt.y - state.componentPos.y) <= h * 0.65;
  }

  function isNearFootprint(pt) {
    const sz = state.exercise.pcbSize;
    return Math.abs(pt.x) <= sz.w * 0.42 && Math.abs(pt.y) <= sz.h * 0.42;
  }

  function createBridgeIfMissing(idA, idB) {
    const exists = state.bridges.some(b => b.active && ((b.a === idA && b.b === idB) || (b.a === idB && b.b === idA)));
    if (!exists) {
      state.bridges.push({ a: idA, b: idB, active: true });
    }
  }

  // TINDAKAN ALAT SEKALI KLIK
  function handleSingleToolAction(pt) {
    const tool = state.activeTool;
    const ex = state.exercise;
    const pad = findNearestPad(pt);
    const bridge = findNearestBridge(pt);
    const onComp = isInsideComponent(pt);

    if (tool === 'inspect') {
      if (bridge) {
        showToast(`Pemeriksaan: Jambatan pateri dikesan antara ${bridge.a} & ${bridge.b}. Gunakan Solder Wick untuk membersihkannya!`);
        return;
      }
      if (pad) {
        const ps = state.padStates[pad.id];
        const statusMap = {
          none: 'Belum dipateri',
          tacked: 'Telah di-tack (timah pegangan)',
          good: 'Fillet pateri cekung & berkilat (Baik)',
          cold: 'Kecacatan: Sambungan pateri sejuk (kusam) — panaskan semula pada 330°C–355°C',
          open: 'Kecacatan: Litar terbuka (Open Joint) — kaki komponen tidak menyentuh pad!',
          excess: 'Lebihan pateri — sedut dengan Solder Wick',
          oxidized: 'Pateri lama teroksida — perlu Udara Panas & Solder Wick',
          cleaned: 'Pad bersih & rata'
        };
        const msg = ps.lifted
          ? `${pad.label}: Kerosakan — Pad tembaga terangkat akibat haba berlebihan!`
          : `${pad.label}: ${statusMap[ps.solderState]} | Fluks: ${ps.flux > 0.1 ? 'Ada ✓' : 'Tiada'}`;
        showToast(msg, 3800);
        return;
      }
      if (onComp) {
        if (state.tombstoned) {
          showToast('Komponen mengalami TOMBSTONING (terjungkit sebelah). Gunakan Udara Panas untuk meratakannya.');
        } else if (ex.requirePolarity && normalizeRot(state.componentRotation) !== ex.targetRotation) {
          showToast(`Orientasi komponen salah (${normalizeRot(state.componentRotation)}°)! Guna Pinset & tekan "Putar 90°".`);
        } else {
          showToast(`Komponen ${ex.componentLabel}: Kedudukan baik.`);
        }
        return;
      }
      showToast('Klik tepat pada pad tembaga, jambatan pateri, atau komponen SMD untuk diperiksa.');
      return;
    }

    if (tool === 'flux') {
      if (pad) {
        // Sapu fluks pada pad diklik & pad bersebelahan dalam radius 42 unit untuk kemudahan drag soldering
        let count = 0;
        for (const p of ex.pads) {
          if (Math.hypot(p.x - pad.x, p.y - pad.y) <= (ex.supportsDragSolder ? 70 : 25)) {
            state.padStates[p.id].flux = 1.0;
            count++;
          }
        }
        showToast(`Fluks disapu pada ${count > 1 ? count + ' pad berhampiran' : pad.label}.`);
        renderAllUI();
      } else if (onComp || isNearFootprint(pt)) {
        for (const p of ex.pads) state.padStates[p.id].flux = 1.0;
        showToast('Fluks disapu pada semua pad tapak komponen.');
        renderAllUI();
      }
      return;
    }

    if (tool === 'tweezers') {
      if (ex.isRework) {
        if (state.damagedRemoved) {
          showToast('IC rosak sudah ditanggalkan. Tukar ke Solder Wick untuk membersihkan semua pad.');
          return;
        }
        if (onComp || pad) {
          if (state.hotAirProgress >= 0.85) {
            state.damagedRemoved = true;
            state.componentPlaced = false;
            showToast('Berjaya! IC rosak diangkat dengan selamat tanpa merosakkan pad. Kini bersihkan pad dengan Solder Wick.');
            renderAllUI();
          } else {
            state.forceLiftAttempts++;
            if (state.forceLiftAttempts >= 2) {
              // Pad terangkat jika terus dipaksa tanpa udara panas
              state.padStates.P1.lifted = true;
              showToast('AMARAN: Anda memaksa angkat sebelum pateri cair — Pad 1 telah terangkat! Guna Stesen Udara Panas dahulu.', 4200);
              renderAllUI();
            } else {
              showToast('Pateri masih keras! Panaskan semua kaki dengan Stesen Udara Panas dahulu sebelum mengangkat komponen.');
            }
          }
        }
        return;
      }

      // Mod pemasangan manual (L1 - L9) tanpa auto-tengah
      if (!state.componentPlaced) {
        if (isNearFootprint(pt)) {
          state.componentPlaced = true;
          state.componentPos = {
            x: Math.max(-70, Math.min(70, pt.x)),
            y: Math.max(-70, Math.min(70, pt.y))
          };
          const align = getAlignmentInfo();
          if (ex.requirePolarity && normalizeRot(state.componentRotation) !== ex.targetRotation) {
            showToast(`Komponen diletak! Putar orientasi dengan "↻ Putar 90°" & seret ke tengah pad.`, 4000);
          } else if (!align.isAligned) {
            showToast(`Komponen diletak sedikit tersasar dari tengah! Seret komponen dengan Pinset supaya tepat di tengah.`, 4000);
          } else {
            showToast(`${ex.componentLabel} diletakkan tepat di tengah pad PCB.`);
          }
          renderAllUI();
        }
      } else if (onComp) {
        const align = getAlignmentInfo();
        if (!align.isAligned) {
          showToast(`Seret komponen dengan Pinset untuk menjajarkannya tepat ke tengah garis sutera.`);
        } else {
          showToast(`Komponen sudah sejajar di tengah tapak PCB.`);
        }
      }
      return;
    }
  }

  function updateLiveTemperatures(dt) {
    const t = performance.now() * 0.001;
    const ripple = Math.sin(t * 2.1) * 1.6 + Math.cos(t * 5.3) * 0.8;

    let thermalDroop = 0;
    if (state.isApplyingTool && state.activeTool === 'iron' && state.activePadId) {
      const activePad = state.exercise.pads.find(p => p.id === state.activePadId);
      const mass = activePad ? (activePad.thermalMass || 1.0) : 1.0;
      const ps = state.padStates[state.activePadId];
      // Apabila mata pemateri menyentuh pad sejuk, suhu mata jatuh sementara sebelum PID memulihkannya
      const coldPadFactor = ps ? Math.max(0.25, 1 - ps.heat * 0.65) : 0.7;
      thermalDroop = mass * 22 * coldPadFactor;
    }

    const desiredIron = state.ironTemp + ripple - thermalDroop;
    state.liveIronTemp += (desiredIron - state.liveIronTemp) * Math.min(1, dt * 2.4);

    const desiredAir = state.hotAirTemp + Math.sin(t * 1.7) * 2.5;
    state.liveHotAirTemp += (desiredAir - state.liveHotAirTemp) * Math.min(1, dt * 1.8);

    if (t - lastTempUiSync > 0.16) {
      lastTempUiSync = t;
      if (state.activeTool === 'iron' || state.activeTool === 'hotair') {
        const liveVal = Math.round(state.activeTool === 'iron' ? state.liveIronTemp : state.liveHotAirTemp);
        const targetVal = state.activeTool === 'iron' ? state.ironTemp : state.hotAirTemp;
        dom.selectedTempBadge.textContent = state.activeTool === 'iron' ? `${liveVal}°C / ${targetVal}°C` : `${liveVal}°C`;
        dom.tempSliderVal.textContent = `${targetVal}°C (Mata: ${liveVal}°C)`;
      }
    }
  }

  // KEMAS KINI FIZIK HABA BERTERUSAN (PEMATERI, UDARA PANAS, SOLDER WICK)
  function stepToolPhysics(dt) {
    updateLiveTemperatures(dt);

    if (!state.isApplyingTool || !renderer.pointerWorld) {
      if (!dom.thermalHud.classList.contains('hidden')) {
        dom.thermalHud.classList.add('hidden');
      }
      // Sejukkan haba pad secara perlahan
      for (const id of Object.keys(state.padStates)) {
        if (state.padStates[id].heat > 0) {
          state.padStates[id].heat = Math.max(0, state.padStates[id].heat - dt * 0.9);
        }
      }
      return;
    }

    const pt = renderer.pointerWorld;
    const ex = state.exercise;
    const tool = state.activeTool;

    if (tool === 'iron') {
      const pad = findNearestPad(pt, 12);
      if (!pad) {
        dom.thermalHud.classList.add('hidden');
        return;
      }
      state.activePadId = pad.id;
      const ps = state.padStates[pad.id];

      if (ps.lifted || ps.overheated) {
        dom.thermalHud.classList.remove('hidden');
        dom.thermalPadLabel.textContent = pad.label;
        dom.thermalBarFill.style.width = '100%';
        dom.thermalStateText.textContent = ps.lifted ? 'Pad Terangkat — guna Solder Wick untuk baiki!' : 'Pad Hangus/Overheat — guna Solder Wick untuk baiki!';
        return;
      }

      // Kadar pemanasan berdasarkan suhu semasa mata pemateri, fluks, teknik drag-soldering, dan jisim haba pad sauh
      const tempFactor = Math.max(0.45, (state.liveIronTemp - 230) / 115);
      const fluxBoost = ps.flux > 0.1 ? 1.35 : 0.78;
      const dragBoost = ex.supportsDragSolder && !pad.isAnchor && state.ironTip === 'bevel' ? 2.2 : ex.supportsDragSolder && !pad.isAnchor ? 1.45 : 1.0;
      const massDiv = pad.thermalMass || 1.0;
      const rate = (tempFactor * fluxBoost * dragBoost) / massDiv;

      ps.heat = Math.min(1.6, ps.heat + dt * rate * 1.15);
      ps.heatTime += dt;

      if (ps.flux > 0.1 && Math.random() < 0.25) {
        renderer.spawnParticles(pad.x, pad.y, 3, 'smoke', 1);
      }

      dom.thermalHud.classList.remove('hidden');
      dom.thermalPadLabel.textContent = `${pad.label} (${Math.round(state.liveIronTemp)}°C)`;
      const pct = Math.min(100, Math.round((ps.heat / 1.25) * 100));
      dom.thermalBarFill.style.width = `${pct}%`;

      if (ps.heat < 0.52) {
        dom.thermalStateText.textContent = 'Memanaskan pad...';
      } else if (ps.heat <= 1.15) {
        dom.thermalStateText.textContent = state.liveIronTemp < 300 ? 'Suhu Rendah (Risiko Pateri Sejuk)' : 'Mencair & Membasah (Optimum)';
      } else {
        dom.thermalStateText.textContent = 'AMARAN: Terlalu Panas!';
      }

      // Hasilkan sambungan apabila cukup panas
      if (!state.componentPlaced) {
        // Tack pad sebelum letak komponen: ikut lokasi sebenar sentuhan & kawalan jumlah timah
        const localUV = worldToPadLocal(pad, pt);
        if (ps.heat >= 0.30) {
          ps.tackOffset = localUV;
          ps.tackAmount = Math.min(1.35, (ps.tackAmount || 0) + dt * rate * 0.88);
          const prevState = ps.solderState;
          ps.solderState = 'tacked';
          ps.tinned = true;
          if (prevState !== 'tacked') {
            showToast(`Timah tack mula melekat pada ${pad.label} — lepas untuk timah sedikit, atau tahan lagi untuk tambah.`);
            renderAllUI();
          } else if (ps.tackAmount > 1.08 && !ps._warnedExcessTack) {
            ps._warnedExcessTack = true;
            showToast(`Tack pad pada ${pad.label} berlebihan! Guna Solder Wick untuk mengurangkannya.`);
            renderAllUI();
          }
        }
      } else {
        // Semak overheat dua peringkat: hangus ringan (overheated) -> terangkat (lifted)
        if (!ps.overheated && ((state.liveIronTemp >= 388 && ps.heat >= 0.92) || (ps.heat >= 1.24 && ps.heat < 1.38))) {
          ps.overheated = true;
          ps.solderState = 'oxidized';
          renderer.spawnParticles(pad.x, pad.y, 4, 'spark', 2);
          showToast(`OVERHEAT pada ${pad.label}! Baiki dengan Solder Wick, sapu Fluks & buat semula pematerian.`, 4200);
          renderAllUI();
          return;
        }
        if ((state.liveIronTemp >= 405 && ps.heat >= 1.10) || ps.heat >= 1.42) {
          ps.lifted = true;
          ps.overheated = false;
          ps.solderState = 'none';
          renderer.spawnParticles(pad.x, pad.y, 4, 'spark', 4);
          showToast(`AMARAN OVERHEAT TERUK: ${pad.label} terangkat! Guna Solder Wick untuk membaik pulih pad & pateri semula.`, 4200);
          renderAllUI();
          return;
        }

        // Semak Balling & Beading jika haba tinggi + fluks berlebihan
        if (state.liveIronTemp >= 375 && ps.flux >= 0.75 && ps.heat >= 0.65 && state.solderBalls.length < 12) {
          spawnSolderBallsNearPad(pad, 3);
          ps.flux = 0.25;
          showToast(`Solder Balling & Beading! Suhu tinggi (${Math.round(state.liveIronTemp)}°C) dengan fluks banyak memercikkan bebola pateri.`, 4000);
          renderAllUI();
        }

        // Semak tombstoning pada 0805/0402/1206 jika tiada fluks & terlalu panas
        if ((ex.tombstoneSensitive || (ex.id === 1 && state.liveIronTemp > 375)) && !state.tombstoned && ps.flux < 0.1 && state.liveIronTemp > 355 && ps.heat >= 0.6) {
          state.tombstoned = true;
          state.tombstonePivotSide = pad.side === 'right' ? 'right' : 'left';
          ps.solderState = 'excess';
          // Kaki bertentangan terangkat ke udara (litar terbuka)
          const otherPad = ex.pads.find(p => p.id !== pad.id);
          if (otherPad) state.padStates[otherPad.id].solderState = 'open';
          showToast('TOMBSTONING! Satu kaki terangkat ke udara akibat haba tidak seimbang & tiada fluks. Guna Udara Panas untuk meratakannya.', 4200);
          renderAllUI();
          return;
        }

        // Semak Open Joint jika komponen terlampau senget sehingga kaki lari dari pad
        if (ps.heat >= 0.55 && isLeadOffPad(pad)) {
          if (ps.solderState !== 'open') {
            ps.solderState = 'open';
            showToast(`LITAR TERBUKA (Open Joint) pada ${pad.label}! Kaki komponen tidak kena pada pad — jajarkan semula dengan Pinset.`, 4200);
            renderAllUI();
          }
          return;
        }

        if (ps.heat >= 0.42) {
          ps.solderAmount = Math.min(1.35, (ps.solderAmount || 0) + dt * rate * 0.92);

          if (state.liveIronTemp < 300) {
            if (ps.solderState !== 'cold') {
              ps.solderState = 'cold';
              showToast(`Sambungan Pateri Sejuk pada ${pad.label} (suhu ${Math.round(state.liveIronTemp)}°C < 300°C)! Naikkan suhu ke ${ex.recommendedTemp[0]}°C+.`);
              renderAllUI();
            }
          } else if (ps.solderAmount >= 1.08) {
            if (ps.solderState !== 'excess') {
              ps.solderState = 'excess';
              showToast(`Pateri berlebihan pada ${pad.label} kerana memateri terlalu lama! Guna Solder Wick untuk mengurangkannya.`, 3800);
              renderAllUI();
            }
            // Pateri terlalu lama pada pin rapat boleh menyebabkan jambatan pateri (Solder Bridge)
            if (ps.solderAmount >= 1.16 && ex.bridgeRiskPairs && ex.bridgeRiskPairs.length > 0) {
              const pair = ex.bridgeRiskPairs.find(pr => pr[0] === pad.id || pr[1] === pad.id);
              if (pair && !state.bridges.some(b => b.active && b.a === pair[0] && b.b === pair[1])) {
                createBridgeIfMissing(pair[0], pair[1]);
                showToast(`Jambatan pateri (Solder Bridge) terbentuk pada ${pair[0]}–${pair[1]} akibat pateri terlalu banyak! Bersihkan guna Solder Wick.`, 4200);
                renderAllUI();
              }
            }
          } else if (ps.heat >= 0.52) {
            // Semak jika mata pemateri terlalu besar untuk komponen mikro/fine pitch atau tiada fluks pada pitch halus
            const oversizedTip = !ex.recommendedTips.includes(state.ironTip) && state.ironTip === 'chisel' && (ex.id === 4 || ex.id === 6 || ex.id === 8);
            const dryDrag = ex.supportsDragSolder && ps.flux < 0.1 && Math.random() < 0.35;
            if ((oversizedTip || dryDrag) && ex.bridgeRiskPairs && ex.bridgeRiskPairs.length > 0) {
              const pair = ex.bridgeRiskPairs.find(pr => pr[0] === pad.id || pr[1] === pad.id);
              if (pair && !state.bridges.some(b => b.active && b.a === pair[0] && b.b === pair[1])) {
                createBridgeIfMissing(pair[0], pair[1]);
                showToast(`Jambatan pateri terbentuk (${pair[0]}–${pair[1]})! Gunakan Solder Wick untuk membersihkannya.`, 4000);
              }
            }

            // Latihan 8: Demo jambatan pateri realistik pada Pin 19-20 semasa drag sisi kanan
            if (ex.id === 8 && !state.tqfpBridgeSeeded && (pad.id === 'P19' || pad.id === 'P20')) {
              state.tqfpBridgeSeeded = true;
              createBridgeIfMissing('P19', 'P20');
              showToast('Jambatan pateri (Solder Bridge) terbentuk pada Pin 19–20! Gunakan alat Solder Wick untuk menyedutnya.', 4200);
            }

            if (ps.solderState !== 'good' && ps.solderState !== 'excess') {
              ps.solderState = 'good';
              ps.tinned = true;
              ps.flux = Math.max(0, ps.flux - 0.35);
              renderAllUI();
            }
          }
        }
      }
    } else if (tool === 'hotair') {
      if (!isNearFootprint(pt)) {
        dom.thermalHud.classList.add('hidden');
        return;
      }
      const tempFactor = Math.max(0.5, (state.liveHotAirTemp - 260) / 110);
      state.hotAirProgress = Math.min(1.35, state.hotAirProgress + dt * 0.55 * tempFactor);

      // Panaskan semua pad dalam julat muncung udara panas secara visual
      for (const p of ex.pads) {
        if (Math.hypot(p.x - pt.x, p.y - pt.y) <= 95) {
          state.padStates[p.id].heat = Math.min(1.15, state.padStates[p.id].heat + dt * 0.75 * tempFactor);
        }
      }

      dom.thermalHud.classList.remove('hidden');
      dom.thermalPadLabel.textContent = `Udara Panas (${Math.round(state.liveHotAirTemp)}°C)`;
      dom.thermalBarFill.style.width = `${Math.min(100, Math.round(state.hotAirProgress * 100))}%`;

      if (Math.random() < 0.35) {
        renderer.spawnParticles(pt.x, pt.y, 5, 'smoke', 1);
      }

      if (state.liveHotAirTemp < 300) {
        dom.thermalStateText.textContent = 'Suhu udara terlalu rendah (<300°C)!';
        return;
      }

      // Baiki tombstoning
      if (state.tombstoned && state.hotAirProgress >= 0.6) {
        state.tombstoned = false;
        showToast('Reflow Udara Panas berjaya! Komponen kembali rata di atas pad.');
        renderAllUI();
      }

      // Reflow sambungan sejuk / terbuka (jika sejajar) pada latihan 1–9
      if (!ex.isRework && state.componentPlaced && state.hotAirProgress >= 0.55) {
        let reflowed = 0;
        for (const p of ex.pads) {
          const ps = state.padStates[p.id];
          if (Math.hypot(p.x - pt.x, p.y - pt.y) <= 95 && !ps.lifted && !ps.overheated) {
            if (ps.solderState === 'cold' || (ps.solderState === 'open' && !isLeadOffPad(p))) {
              ps.solderState = 'good';
              ps.tinned = true;
              reflowed++;
            }
          }
        }
        if (reflowed > 0) {
          showToast(`Reflow Udara Panas berjaya membaiki ${reflowed} sambungan pateri!`);
          renderAllUI();
        }
      }

      if (ex.isRework && !state.damagedRemoved) {
        if (state.liveHotAirTemp > 420 && state.hotAirProgress > 1.15) {
          state.padStates.P4.lifted = true;
          dom.thermalStateText.textContent = 'AMARAN: Suhu udara terlalu panas!';
          showToast('AMARAN: Udara panas melebihi 420°C merosakkan Pad 4! Guna Solder Wick untuk baiki.', 3600);
          renderAllUI();
        } else if (state.hotAirProgress >= 0.85) {
          dom.thermalStateText.textContent = 'Semua pateri cair! Angkat guna Pinset';
          if (!state.hotAirReadyAnnounced) {
            state.hotAirReadyAnnounced = true;
            showToast('Semua kaki pateri telah cair! Tukar ke Pinset dan klik IC untuk mengangkatnya.');
            renderAllUI();
          }
        } else {
          dom.thermalStateText.textContent = 'Mencairkan semua kaki IC...';
        }
      } else if (!ex.isRework) {
        if (state.liveHotAirTemp > 420 && state.hotAirProgress > 1.18) {
          const nearPad = findNearestPad(pt, 45);
          if (nearPad && !nearPad.lifted && !state.padStates[nearPad.id].overheated) {
            state.padStates[nearPad.id].overheated = true;
            showToast(`OVERHEAT Udara Panas pada ${nearPad.label}! Kurangkan suhu atau masa pemanasan.`, 3600);
            renderAllUI();
          }
        }
        dom.thermalStateText.textContent = state.hotAirProgress >= 0.55 ? 'Pateri mencair & reflow...' : 'Memanaskan kawasan PCB...';
      }
    } else if (tool === 'wick') {
      const bridge = findNearestBridge(pt);
      const pad = findNearestPad(pt, 16);
      const nearBalls = state.solderBalls.some(b => Math.hypot(b.x - pt.x, b.y - pt.y) <= 38);

      if (!bridge && !pad && !nearBalls) {
        dom.thermalHud.classList.add('hidden');
        return;
      }

      if (state.wickTemp < 300) {
        dom.thermalHud.classList.remove('hidden');
        dom.thermalPadLabel.textContent = `Solder Wick (${state.wickTemp}°C)`;
        dom.thermalBarFill.style.width = '25%';
        dom.thermalStateText.textContent = 'Suhu terlalu rendah (<300°C)!';
        return;
      }

      dom.thermalHud.classList.remove('hidden');
      dom.thermalPadLabel.textContent = bridge ? `Jambatan ${bridge.a}-${bridge.b}` : pad ? pad.label : 'Bebola Pateri';
      dom.thermalBarFill.style.width = '82%';
      dom.thermalStateText.textContent = 'Menyedut pateri & membersihkan pad...';

      if (Math.random() < 0.25) renderer.spawnParticles(pt.x, pt.y, 4, 'smoke', 1);

      if (bridge) {
        bridge.active = false;
        showToast(`Jambatan pateri antara ${bridge.a} & ${bridge.b} berjaya disedut bersih dengan Solder Wick!`);
        renderAllUI();
        return;
      }

      // Bersihkan bebola pateri (Balling & Beading) berhampiran kursor
      const beforeBalls = state.solderBalls.length;
      state.solderBalls = state.solderBalls.filter(b => Math.hypot(b.x - pt.x, b.y - pt.y) > 38);
      if (state.solderBalls.length < beforeBalls) {
        showToast('Bebola pateri dibersihkan menggunakan Solder Wick.');
        renderAllUI();
      }

      if (pad) {
        const ps = state.padStates[pad.id];
        if (ps.lifted || ps.overheated) {
          ps.lifted = false;
          ps.overheated = false;
          ps.solderState = 'cleaned';
          ps.solderAmount = 0;
          ps.tinned = true;
          ps.heat = 0;
          showToast(`${pad.label} dibersihkan & dibaik pulih! Sapu Fluks dan buat semula pematerian.`);
          renderAllUI();
        } else if (ps.solderState === 'excess') {
          ps.solderState = state.componentPlaced ? 'good' : 'tacked';
          ps.solderAmount = 0.78;
          ps.tackAmount = Math.min(0.75, ps.tackAmount || 0.75);
          showToast(`Lebihan pateri pada ${pad.label} berjaya disedut.`);
          renderAllUI();
        } else if (ps.solderState === 'tacked') {
          if (ps.tackAmount > 0.85) {
            ps.tackAmount = 0.65;
            ps._warnedExcessTack = false;
            showToast(`Lebihan timah tack pada ${pad.label} dikurangkan ke tahap optimum.`);
          } else {
            ps.solderState = 'cleaned';
            ps.tackAmount = 0;
            ps.solderAmount = 0;
            ps.tinned = true;
            showToast(`Timah pada ${pad.label} disedut bersih.`);
          }
          renderAllUI();
        } else if (['oxidized', 'cold', 'open', 'good'].includes(ps.solderState)) {
          ps.solderState = 'cleaned';
          ps.solderAmount = 0;
          ps.tinned = true;
          ps.heat = 0;
          showToast(`${pad.label} disedut bersih & rata menggunakan Solder Wick.`);
          renderAllUI();
        }
      }
    } else {
      dom.thermalHud.classList.add('hidden');
    }
  }

  // PEMERIKSAAN KUALITI IPC-A-610 & PENSKORAN
  function evaluateAndShowInspection() {
    const ex = state.exercise;
    const pads = ex.pads;
    const goodReasons = [];
    const issueReasons = [];
    let score = 100;
    let criticalFail = false;

    const liftedPads = pads.filter(p => state.padStates[p.id].lifted);
    const activeBridges = state.bridges.filter(b => b.active);

    if (ex.isRework) {
      if (!state.damagedRemoved) {
        score -= 50;
        criticalFail = true;
        issueReasons.push('Komponen rosak belum ditanggalkan. Gunakan Udara Panas dan angkat dengan Pinset.');
      } else {
        goodReasons.push('Komponen rosak berjaya ditanggalkan tanpa memaksa tarikan mekanikal.');
      }

      const cleanedCount = pads.filter(p => state.padStates[p.id].solderState === 'cleaned').length;
      if (cleanedCount === pads.length && liftedPads.length === 0) {
        goodReasons.push('Kesemua 8 pad bersih, rata dan bersedia untuk komponen gantian baharu.');
      } else {
        const dirty = pads.length - cleanedCount - liftedPads.length;
        if (dirty > 0) {
          score -= Math.min(40, dirty * 6);
          issueReasons.push(`${dirty} pad masih mempunyai sisa pateri lama — bersihkan menggunakan Solder Wick.`);
        }
      }
    } else {
      if (!state.componentPlaced) {
        score -= 60;
        criticalFail = true;
        issueReasons.push('Komponen belum diletakkan di atas PCB. Gunakan Pinset untuk memasangnya.');
      } else {
        goodReasons.push(`Komponen ${ex.componentLabel} telah dipasang di atas tapak PCB.`);
      }

      if (ex.requirePolarity && state.componentPlaced) {
        if (normalizeRot(state.componentRotation) !== ex.targetRotation) {
          score -= 35;
          criticalFail = true;
          issueReasons.push('Orientasi / polariti komponen terbalik! Putar komponen supaya tanda Katod / Pin 1 sepadan dengan PCB.');
        } else {
          goodReasons.push('Orientasi & polariti komponen tepat mengikut penanda sutera PCB.');
        }
      }

      if (state.tombstoned) {
        score -= 35;
        criticalFail = true;
        issueReasons.push('Kesan Tombstoning dikesan — satu hujung komponen terjungkit ke atas.');
      }

      if (state.componentPlaced) {
        const align = getAlignmentInfo();
        if (align.isSeverelyMisaligned) {
          score -= 32;
          criticalFail = true;
          issueReasons.push(`Kedudukan komponen tersasar jauh dari tengah pad (ralat ${align.offset.toFixed(1)} unit) — perlu buang pateri guna Solder Wick & alih semula.`);
        } else if (!align.isAligned) {
          score -= 22;
          criticalFail = true;
          issueReasons.push(`Komponen diletakkan senget / tidak di tengah pad (ralat ${align.offset.toFixed(1)} unit). Buang pateri guna Solder Wick & jajarkan semula.`);
        } else {
          goodReasons.push('Kedudukan komponen tepat di tengah pad PCB.');
        }
      }

      const goodPads = pads.filter(p => state.padStates[p.id].solderState === 'good').length;
      const coldPads = pads.filter(p => state.padStates[p.id].solderState === 'cold').length;
      const openPads = pads.filter(p => state.padStates[p.id].solderState === 'open').length;
      const excessPads = pads.filter(p => state.padStates[p.id].solderState === 'excess').length;
      const missingPads = pads.filter(p => ['none', 'tacked'].includes(state.padStates[p.id].solderState) && !state.padStates[p.id].lifted).length;

      if (goodPads === pads.length && !state.tombstoned && activeBridges.length === 0 && state.solderBalls.length === 0) {
        goodReasons.push(`Kesemua ${pads.length} sambungan membentuk fillet cekung yang licin dan berkilat (IPC Kelas 2/3).`);
      } else {
        if (goodPads > 0) {
          goodReasons.push(`${goodPads}/${pads.length} pad mempunyai fillet pateri yang baik.`);
        }
        if (missingPads > 0) {
          score -= Math.min(45, missingPads * (pads.length > 10 ? 3 : 18));
          criticalFail = true;
          issueReasons.push(`${missingPads} kaki/pad masih belum dipateri sepenuhnya.`);
        }
        if (openPads > 0) {
          score -= Math.min(40, openPads * 20);
          criticalFail = true;
          issueReasons.push(`${openPads} sambungan mengalami Litar Terbuka (Open Joint) kerana kaki komponen tidak mengenai pad.`);
        }
        if (coldPads > 0) {
          score -= Math.min(30, coldPads * 12);
          issueReasons.push(`${coldPads} sambungan mengalami Pateri Sejuk (Cold Joint) — suhu mata rendah (<300°C) atau sentuhan terlalu singkat.`);
        }
        if (excessPads > 0) {
          score -= Math.min(20, excessPads * 8);
          issueReasons.push(`${excessPads} sambungan mempunyai lebihan pateri (pemanasan terlalu lama) — bersihkan dengan Solder Wick.`);
        }
      }

      if (state.completedSteps.has('flux')) {
        goodReasons.push('Penggunaan fluks membantu pembasahan pateri yang bersih.');
      } else {
        score -= 8;
        issueReasons.push('Fluks tidak disapu sebelum memateri; pembasahan pateri kurang optimum.');
      }

      if (ex.recommendedTips.includes(state.ironTip)) {
        goodReasons.push('Pemilihan mata pemateri sesuai dengan saiz dan jarak kaki komponen.');
      } else {
        score -= 6;
        issueReasons.push('Mata pemateri kurang sesuai — rujuk cadangan mata pada kad panduan untuk ketepatan lebih tinggi.');
      }
    }

    if (activeBridges.length > 0) {
      score -= Math.min(30, activeBridges.length * 15);
      criticalFail = true;
      issueReasons.push(`Terdapat ${activeBridges.length} jambatan pateri (solder bridge) yang memintaskan pin bersebelahan. Bersihkan dengan Solder Wick.`);
    } else if (!ex.isRework && pads.length >= 3 && state.componentPlaced) {
      goodReasons.push('Tiada jambatan pateri antara kaki bersebelahan.');
    }

    if (state.solderBalls.length > 0) {
      score -= Math.min(20, state.solderBalls.length * 3);
      issueReasons.push(`Terdapat ${state.solderBalls.length} bebola pateri (Solder Balling & Beading) pada papan PCB akibat haba tinggi & fluks berlebihan.`);
    }

    const overheatedPads = pads.filter(p => state.padStates[p.id].overheated);
    if (overheatedPads.length > 0) {
      score -= overheatedPads.length * 16;
      criticalFail = true;
      issueReasons.push(`${overheatedPads.length} pad mengalami overheat / teroksida. Bersihkan dengan Solder Wick, sapu Fluks & buat semula pematerian.`);
    }

    if (liftedPads.length > 0) {
      score -= liftedPads.length * 25;
      criticalFail = true;
      issueReasons.push(`${liftedPads.length} pad tembaga terangkat akibat haba terlalu tinggi atau terlalu lama (boleh dibaik pulih dengan Solder Wick & pateri semula).`);
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    const passed = !criticalFail && score >= 75;

    // Simpan kemajuan
    const prev = progressMap[ex.id];
    if (!prev || score >= prev.score || passed) {
      progressMap[ex.id] = { passed, score };
      saveProgress();
    }
    renderExerciseList();

    // Papar modal laporan
    dom.inspModalTitle.textContent = `Latihan ${ex.id}: ${ex.title}`;
    dom.inspScore.textContent = score;
    dom.inspVerdictBadge.textContent = passed ? 'LULUS' : 'PERLU PEMBAIKAN';
    dom.inspVerdictBadge.className = `verdict-badge ${passed ? 'verdict-pass' : 'verdict-fail'}`;

    dom.inspGoodList.innerHTML = (goodReasons.length ? goodReasons : ['Tiada pencapaian penuh direkodkan lagi.'])
      .map(r => `<li>${r}</li>`).join('');
    dom.inspIssueList.innerHTML = (issueReasons.length ? issueReasons : ['Tiada isu dikesan! Kerja pematerian amat kemas.'])
      .map(r => `<li>${r}</li>`).join('');

    dom.inspIllustration.innerHTML = buildIpcIllustrationSvg({
      passed,
      lifted: liftedPads.length > 0,
      bridge: activeBridges.length > 0,
      tombstone: state.tombstoned,
      open: pads.some(p => state.padStates[p.id].solderState === 'open'),
      balling: state.solderBalls.length > 0,
      cold: pads.some(p => state.padStates[p.id].solderState === 'cold'),
      isRework: ex.isRework
    });

    dom.btnModalNext.classList.toggle('hidden', currentExerciseIdx >= EXERCISES.length - 1);
    dom.inspectionModal.classList.remove('hidden');
  }

  function buildIpcIllustrationSvg(flags) {
    if (flags.lifted) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Pad Terangkat">
          <rect x="10" y="65" width="220" height="22" rx="3" fill="#0c5c39"/>
          <path d="M55 65 L95 48 L108 54 L65 65 Z" fill="#b45309" stroke="#ef4444" stroke-width="1.5"/>
          <text x="120" y="30" fill="#fca5a5" font-size="11" font-weight="700" text-anchor="middle">Pad Terangkat (Overheat)</text>
          <text x="120" y="96" fill="#94a3b8" font-size="9" text-anchor="middle">Kurangkan suhu &amp; tempoh sentuhan</text>
        </svg>`;
    }
    if (flags.bridge) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Jambatan Pateri">
          <rect x="10" y="68" width="220" height="20" rx="3" fill="#0c5c39"/>
          <rect x="55" y="62" width="42" height="7" fill="#eab308"/>
          <rect x="140" y="62" width="42" height="7" fill="#eab308"/>
          <path d="M72 62 C95 36, 145 36, 165 62 Z" fill="#cbd5e1" stroke="#ef4444" stroke-width="2"/>
          <text x="120" y="25" fill="#fca5a5" font-size="11" font-weight="700" text-anchor="middle">Jambatan Pateri (Pintas)</text>
          <text x="120" y="97" fill="#94a3b8" font-size="9" text-anchor="middle">Sedut lebihan guna Solder Wick</text>
        </svg>`;
    }
    if (flags.tombstone) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Tombstoning">
          <rect x="10" y="70" width="220" height="18" rx="3" fill="#0c5c39"/>
          <rect x="55" y="64" width="35" height="6" fill="#eab308"/>
          <rect x="150" y="64" width="35" height="6" fill="#eab308"/>
          <g transform="translate(72,62) rotate(-38)">
            <rect x="0" y="-18" width="70" height="18" rx="2" fill="#c28b4e"/>
            <rect x="0" y="-18" width="14" height="18" fill="#cbd5e1"/>
            <rect x="56" y="-18" width="14" height="18" fill="#cbd5e1"/>
          </g>
          <text x="150" y="25" fill="#fcd34d" font-size="11" font-weight="700" text-anchor="middle">Tombstoning</text>
        </svg>`;
    }
    if (flags.open) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Litar Terbuka">
          <rect x="10" y="68" width="220" height="20" rx="3" fill="#0c5c39"/>
          <rect x="45" y="62" width="44" height="6" fill="#eab308"/>
          <rect x="105" y="34" width="60" height="26" rx="3" fill="#1e293b"/>
          <path d="M52 62 Q64 55 76 62 Z" fill="#cbd5e1" stroke="#ef4444" stroke-width="1.4"/>
          <text x="120" y="20" fill="#fca5a5" font-size="11" font-weight="700" text-anchor="middle">Litar Terbuka (Open Joint)</text>
          <text x="120" y="97" fill="#94a3b8" font-size="9" text-anchor="middle">Jajarkan komponen tepat di tengah pad</text>
        </svg>`;
    }
    if (flags.balling) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Balling & Beading">
          <rect x="10" y="68" width="220" height="20" rx="3" fill="#0c5c39"/>
          <circle cx="52" cy="64" r="4" fill="#e2e8f0" stroke="#ef4444" stroke-width="1"/>
          <circle cx="70" cy="65" r="3" fill="#cbd5e1" stroke="#ef4444" stroke-width="1"/>
          <circle cx="176" cy="64" r="4.5" fill="#e2e8f0" stroke="#ef4444" stroke-width="1"/>
          <rect x="92" y="36" width="56" height="26" rx="3" fill="#1e293b"/>
          <text x="120" y="20" fill="#fcd34d" font-size="11" font-weight="700" text-anchor="middle">Solder Balling &amp; Beading</text>
          <text x="120" y="97" fill="#94a3b8" font-size="9" text-anchor="middle">Bersihkan bebola pateri guna Solder Wick</text>
        </svg>`;
    }
    if (flags.cold) {
      return `
        <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Pateri Sejuk">
          <rect x="10" y="68" width="220" height="20" rx="3" fill="#0c5c39"/>
          <rect x="65" y="62" width="110" height="6" fill="#eab308"/>
          <circle cx="120" cy="48" r="18" fill="#64748b" stroke="#334155" stroke-width="2"/>
          <text x="120" y="20" fill="#fcd34d" font-size="11" font-weight="700" text-anchor="middle">Pateri Sejuk (Kusam &amp; Berbiji)</text>
          <text x="120" y="97" fill="#94a3b8" font-size="9" text-anchor="middle">Panaskan semula pada 325°C–355°C</text>
        </svg>`;
    }
    return `
      <svg viewBox="0 0 240 100" width="230" height="96" aria-label="Ilustrasi Fillet Pateri Baik">
        <rect x="10" y="68" width="220" height="20" rx="3" fill="#0c5c39"/>
        <rect x="50" y="62" width="140" height="6" fill="#eab308"/>
        <rect x="92" y="34" width="56" height="28" rx="3" fill="#1e293b"/>
        <path d="M58 62 Q86 60 92 38 L92 62 Z" fill="#e2e8f0"/>
        <path d="M182 62 Q154 60 148 38 L148 62 Z" fill="#e2e8f0"/>
        <text x="120" y="20" fill="#6ee7b7" font-size="11" font-weight="700" text-anchor="middle">✓ ${flags.isRework ? 'Pad Bersih &amp; Rata (IPC)' : 'Fillet Cekung Sempurna (IPC)'}</text>
      </svg>`;
  }

  // PENGENDALI PERISTIWA KANVAS (TETIKUS & SENTUH)
  function getCanvasLocal(clientX, clientY) {
    const rect = dom.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  dom.canvas.addEventListener('contextmenu', e => e.preventDefault());

  dom.canvas.addEventListener('pointerdown', e => {
    try { dom.canvas.setPointerCapture(e.pointerId); } catch {}
    const local = getCanvasLocal(e.clientX, e.clientY);
    pointer.touches.set(e.pointerId, local);

    if (pointer.touches.size === 2) {
      const pts = Array.from(pointer.touches.values());
      pointer.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      state.isApplyingTool = false;
      pointer.mode = 'pinch';
      return;
    }

    pointer.down = true;
    dom.canvasWrapper.classList.add('hud-interacting');
    pointer.startX = local.x;
    pointer.startY = local.y;
    pointer.lastX = local.x;
    pointer.lastY = local.y;
    pointer.moved = false;

    const worldPt = renderer.screenToBoard(local.x, local.y, state.exercise.pcbSize);
    renderer.pointerWorld = worldPt;

    // Tentukan mod interaksi
    if (e.button === 2 || e.button === 1 || e.shiftKey || camLockMode === 'pan') {
      pointer.mode = e.shiftKey || camLockMode === 'pan' ? 'pan' : 'orbit';
      return;
    }
    if (camLockMode === 'orbit') {
      pointer.mode = 'orbit';
      return;
    }

    const hitPad = findNearestPad(worldPt, 12);
    const hitBridge = findNearestBridge(worldPt);
    const hitComp = isInsideComponent(worldPt);

    if (state.activeTool === 'tweezers' && state.componentPlaced && !state.exercise.isRework && hitComp) {
      if (isComponentSolderLocked()) {
        state.forceLiftAttempts++;
        if (state.forceLiftAttempts >= 3) {
          const lockedPad = state.exercise.pads.find(p => ['good', 'cold', 'excess', 'tacked'].includes(state.padStates[p.id].solderState));
          if (lockedPad) {
            state.padStates[lockedPad.id].lifted = true;
            state.padStates[lockedPad.id].solderState = 'none';
            showToast(`AMARAN: Memaksa Pinset semasa masih terpateri menyebabkan ${lockedPad.label} terangkat! Guna Solder Wick untuk bersihkan dahulu.`, 4500);
            renderAllUI();
          }
        } else {
          showToast('Komponen sudah terkunci oleh pateri! Gunakan Solder Wick untuk membuang pateri sebelum mengalihkannya.', 4000);
        }
        return;
      }
      pointer.mode = 'dragComp';
      pointer.dragOffsetX = worldPt.x - state.componentPos.x;
      pointer.dragOffsetY = worldPt.y - state.componentPos.y;
      return;
    }

    if ((state.activeTool === 'iron' || state.activeTool === 'hotair' || state.activeTool === 'wick') && (hitPad || hitBridge || hitComp || isNearFootprint(worldPt))) {
      const nearBall = state.activeTool === 'wick' && state.solderBalls.some(b => Math.hypot(b.x - worldPt.x, b.y - worldPt.y) <= 38);
      if (hitPad || hitBridge || nearBall || ((state.activeTool === 'hotair' || state.activeTool === 'wick') && isNearFootprint(worldPt))) {
        pointer.mode = 'tool';
        state.isApplyingTool = true;
        return;
      }
    }

    if ((state.activeTool === 'flux' || state.activeTool === 'tweezers' || state.activeTool === 'inspect') && (hitPad || hitBridge || hitComp || isNearFootprint(worldPt))) {
      pointer.mode = 'clickTool';
      return;
    }

    // Kawasan kosong: orbit kamera 3D
    pointer.mode = 'orbit';
  });

  dom.canvas.addEventListener('pointermove', e => {
    const local = getCanvasLocal(e.clientX, e.clientY);
    if (pointer.touches.has(e.pointerId)) {
      pointer.touches.set(e.pointerId, local);
    }

    if (pointer.touches.size === 2 && pointer.mode === 'pinch') {
      const pts = Array.from(pointer.touches.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pointer.lastPinchDist) {
        const factor = dist / pointer.lastPinchDist;
        renderer.camera.zoom = Math.max(0.6, Math.min(5.0, renderer.camera.zoom * factor));
        dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
      }
      pointer.lastPinchDist = dist;
      return;
    }

    const worldPt = renderer.screenToBoard(local.x, local.y, state.exercise.pcbSize);
    renderer.pointerWorld = worldPt;
    const hoverPad = findNearestPad(worldPt, 10);
    renderer.hoveredPadId = hoverPad ? hoverPad.id : null;

    if (!pointer.down) return;

    const dx = local.x - pointer.lastX;
    const dy = local.y - pointer.lastY;
    if (Math.hypot(local.x - pointer.startX, local.y - pointer.startY) > 5) {
      pointer.moved = true;
    }

    if (pointer.mode === 'orbit') {
      renderer.camera.yaw += dx * 0.008;
      renderer.camera.pitch = Math.max(0.04, Math.min(1.18, renderer.camera.pitch + dy * 0.007));
    } else if (pointer.mode === 'pan') {
      renderer.camera.panX += dx;
      renderer.camera.panY += dy;
    } else if (pointer.mode === 'dragComp') {
      state.componentPos.x = Math.max(-70, Math.min(70, worldPt.x - (pointer.dragOffsetX || 0)));
      state.componentPos.y = Math.max(-70, Math.min(70, worldPt.y - (pointer.dragOffsetY || 0)));
    } else if (pointer.mode === 'clickTool' && pointer.moved && state.activeTool === 'flux') {
      // Seret berus fluks ke atas pad lain
      if (hoverPad && state.padStates[hoverPad.id].flux < 0.9) {
        state.padStates[hoverPad.id].flux = 1.0;
        renderStatusCard();
      }
    }

    pointer.lastX = local.x;
    pointer.lastY = local.y;
  });

  function endPointer(e) {
    pointer.touches.delete(e.pointerId);
    if (pointer.touches.size < 2) pointer.lastPinchDist = null;

    const local = getCanvasLocal(e.clientX, e.clientY);
    const worldPt = renderer.screenToBoard(local.x, local.y, state.exercise.pcbSize);

    if (pointer.mode === 'dragComp') {
      const align = getAlignmentInfo();
      if (align.isAligned) {
        showToast(`Komponen sejajar di tengah pad (ralat ${align.offset.toFixed(1)} unit).`);
      } else {
        showToast(`Perhatian: Komponen belum tepat di tengah (ralat ${align.offset.toFixed(1)} unit). Seret dengan berhati-hati.`, 3400);
      }
      renderAllUI();
    } else if (pointer.mode === 'tool' && state.activeTool === 'wick') {
      if (!pointer.moved) {
        state.isApplyingTool = true;
        renderer.pointerWorld = worldPt;
        stepToolPhysics(0.12);
      }
    } else if (pointer.mode === 'tool' && state.activeTool === 'hotair') {
      if (!pointer.moved && state.hotAirProgress < 0.55) {
        showToast('Tekan & tahan Udara Panas di atas komponen/pad untuk mencairkan & reflow pateri.');
      }
    } else if (pointer.mode === 'tool' && state.activeTool === 'iron') {
      const pad = findNearestPad(worldPt, 14);
      if (pad && !state.padStates[pad.id].lifted) {
        const ps = state.padStates[pad.id];
        if (state.componentPlaced && ps.heat >= 0.20 && ps.heat < 0.55 && ps.solderState === 'none') {
          ps.solderState = 'cold';
          showToast(`Sentuhan terlalu singkat pada ${pad.label} — sambungan pateri sejuk (Cold Joint) terbentuk! Panaskan lebih lama.`);
          renderAllUI();
        } else if (!pointer.moved && ps.heat < 0.55) {
          ps.heat = Math.min(1.1, ps.heat + 0.35);
          if (ps.heat >= 0.55) {
            state.isApplyingTool = true;
            renderer.pointerWorld = worldPt;
            stepToolPhysics(0.05);
          } else {
            showToast('Tekan & tahan seketika pada pad supaya haba cukup untuk mencairkan pateri.');
          }
        }
      }
    } else if (!pointer.moved && (pointer.mode === 'clickTool' || pointer.mode === 'orbit' || pointer.mode === 'pan')) {
      if (state.activeTool === 'iron') {
        const pad = findNearestPad(worldPt, 14);
        if (pad && !state.padStates[pad.id].lifted) {
          const ps = state.padStates[pad.id];
          ps.heat = Math.min(1.1, ps.heat + 0.35);
          if (ps.heat >= 0.55) {
            state.isApplyingTool = true;
            renderer.pointerWorld = worldPt;
            stepToolPhysics(0.05);
          } else {
            showToast('Tekan & tahan (atau klik sekali lagi) pada pad untuk mencairkan pateri sepenuhnya.');
          }
        }
      } else {
        handleSingleToolAction(worldPt);
      }
    }

    pointer.down = false;
    pointer.mode = null;
    state.isApplyingTool = false;
    dom.canvasWrapper.classList.remove('hud-interacting');
    dom.thermalHud.classList.add('hidden');
  }

  dom.canvas.addEventListener('pointerup', endPointer);
  dom.canvas.addEventListener('pointercancel', endPointer);

  dom.canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    renderer.camera.zoom = Math.max(0.6, Math.min(5.0, renderer.camera.zoom * factor));
    dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
    evaluateStepsProgress();
    renderStatusCard();
  }, { passive: false });

  // KAWALAN BUTANG UI
  dom.toolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeTool = btn.dataset.tool;
      renderStatusCard();
    });
  });

  dom.tempSlider.addEventListener('input', () => {
    const val = Number(dom.tempSlider.value);
    if (state.activeTool === 'iron') state.ironTemp = val;
    else if (state.activeTool === 'hotair') state.hotAirTemp = val;
    else if (state.activeTool === 'wick') state.wickTemp = val;
    renderStatusCard();
  });

  dom.tipSelect.addEventListener('change', () => {
    state.ironTip = dom.tipSelect.value;
    renderStatusCard();
  });

  dom.btnRotateComp.addEventListener('click', () => {
    if (state.exercise.isRework) {
      showToast('Latihan ini ialah mod rework — tidak perlu memutar komponen rosak.');
      return;
    }
    if (isComponentSolderLocked()) {
      showToast('Komponen sudah dipateri! Buang pateri dengan Solder Wick dahulu sebelum memutarnya.');
      return;
    }
    state.componentRotation = normalizeRot(state.componentRotation + 90);
    showToast(`Orientasi komponen diputar ke ${state.componentRotation}°.`);
    renderAllUI();
  });

  dom.btnResetExercise.addEventListener('click', () => loadExercise(currentExerciseIdx));
  dom.btnInspectQuality.addEventListener('click', evaluateAndShowInspection);

  dom.btnResetView.addEventListener('click', () => {
    renderer.setCameraPreset('reset');
    dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
    showToast('Pandangan kamera dipulihkan.');
  });

  dom.btnZoomIn.addEventListener('click', () => {
    renderer.camera.zoom = Math.min(5.0, renderer.camera.zoom * 1.2);
    renderStatusCard();
    dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
  });

  dom.btnZoomOut.addEventListener('click', () => {
    renderer.camera.zoom = Math.max(0.6, renderer.camera.zoom / 1.2);
    dom.zoomReadout.textContent = `${renderer.camera.zoom.toFixed(1)}x`;
  });

  dom.btnViewTop.addEventListener('click', () => renderer.setCameraPreset('top'));
  dom.btnViewIso.addEventListener('click', () => renderer.setCameraPreset('iso'));

  dom.btnCamLockMode.addEventListener('click', () => {
    if (camLockMode === 'auto') {
      camLockMode = 'orbit';
      dom.btnCamLockMode.textContent = 'Seret: Orbit';
      dom.btnCamLockMode.classList.add('active');
      showToast('Seretan dikunci kepada Orbit 3D (klik pad masih berfungsi).');
    } else if (camLockMode === 'orbit') {
      camLockMode = 'pan';
      dom.btnCamLockMode.textContent = 'Seret: Sorot';
      dom.btnCamLockMode.classList.add('active');
      showToast('Seretan dikunci kepada Sorot / Pan (klik pad masih berfungsi).');
    } else {
      camLockMode = 'auto';
      dom.btnCamLockMode.textContent = 'Seret: Auto';
      dom.btnCamLockMode.classList.remove('active');
      showToast('Mod seretan automatik dipulihkan.');
    }
  });

  function setGuidanceOpen(open) {
    dom.guidanceDrawer.classList.toggle('collapsed', !open);
    dom.guidanceDrawer.setAttribute('aria-hidden', String(!open));
    dom.btnToggleGuidance.setAttribute('aria-expanded', String(open));
    dom.btnToggleGuidance.textContent = open ? 'Sembunyi Panduan' : 'Lihat Semua Langkah';
  }

  dom.btnToggleGuidance.addEventListener('click', () => {
    const isCurrentlyCollapsed = dom.guidanceDrawer.classList.contains('collapsed');
    setGuidanceOpen(isCurrentlyCollapsed);
  });

  dom.btnCollapseGuidance.addEventListener('click', () => setGuidanceOpen(false));

  dom.btnToggleStatusCard.addEventListener('click', () => {
    const collapsed = dom.statusCardBody.classList.toggle('hidden');
    dom.statusCard.classList.toggle('is-collapsed', collapsed);
    dom.btnToggleStatusCard.textContent = collapsed ? '>' : '<';
    dom.btnToggleStatusCard.setAttribute('aria-expanded', String(!collapsed));
  });

  dom.btnToggleVr.addEventListener('click', () => {
    renderer.vrMode = !renderer.vrMode;
    dom.btnToggleVr.classList.toggle('active', renderer.vrMode);
    dom.btnToggleVr.setAttribute('aria-pressed', String(renderer.vrMode));
    showToast(renderer.vrMode ? 'Mod VR Stereoskopik diaktifkan (Kanta Kiri & Kanan).' : 'Mod VR dimatikan.');
  });

  dom.btnToggleDrawer.addEventListener('click', () => dom.sidebar.classList.add('open'));
  dom.btnCloseDrawer.addEventListener('click', () => dom.sidebar.classList.remove('open'));

  dom.btnResetProgress.addEventListener('click', () => {
    progressMap = {};
    saveProgress();
    renderExerciseList();
    showToast('Rekod kemajuan latihan telah diset semula.');
  });

  dom.btnCloseModal.addEventListener('click', () => dom.inspectionModal.classList.add('hidden'));
  dom.btnModalRepair.addEventListener('click', () => dom.inspectionModal.classList.add('hidden'));
  dom.btnModalRetry.addEventListener('click', () => {
    dom.inspectionModal.classList.add('hidden');
    loadExercise(currentExerciseIdx);
  });
  dom.btnModalNext.addEventListener('click', () => {
    dom.inspectionModal.classList.add('hidden');
    loadExercise(currentExerciseIdx + 1);
  });

  window.addEventListener('resize', () => renderer.resize());

  function tick(now) {
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;
    stepToolPhysics(dt);
    renderer.render(state, dt);
    requestAnimationFrame(tick);
  }

  // MULAKAN SIMULATOR
  populateTipsSelect();
  renderer.resize();
  loadExercise(0);
  requestAnimationFrame(tick);
})();
