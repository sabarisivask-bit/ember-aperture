const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const rootStyles = getComputedStyle(document.documentElement);
const THEME = {
  purple: rootStyles.getPropertyValue("--forge-purple").trim() || "#2b143b",
  lavender: rootStyles.getPropertyValue("--forge-lavender").trim() || "#b39ddb",
  orange: rootStyles.getPropertyValue("--forge-orange").trim() || "#ff6d1f",
  cream: rootStyles.getPropertyValue("--forge-cream").trim() || "#f5ebd6",
  obsidian: rootStyles.getPropertyValue("--forge-obsidian").trim() || "#12091c",
};

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

let currentScreen = "menu";
let currentLevel = 1;

const screens = {
  menu: document.getElementById("menuScreen"),
  play: document.getElementById("playScreen"),
  levels: document.getElementById("levelsScreen"),
  howToPlay: document.getElementById("howToPlayScreen"),
  settings: document.getElementById("settingsScreen"),
  lightDied: document.getElementById("lightDiedScreen"),
  results: document.getElementById("resultsScreen"),
};

const hudLevelLabel = document.getElementById("hudLevelLabel");
const lightBarFill = document.getElementById("lightBarFill");
const timerLabel = document.getElementById("timerLabel");
const scoreLabel = document.getElementById("scoreLabel");
const comboLabel = document.getElementById("comboLabel");
const resCapturePoints = document.getElementById("resCapturePoints");
const resComboBonus = document.getElementById("resComboBonus");
const resTimeBonus = document.getElementById("resTimeBonus");
const resTotalScore = document.getElementById("resTotalScore");
const resMaxCombo = document.getElementById("resMaxCombo");
const btnNextLevel = document.getElementById("btnNextLevel");
const apertureSlider = document.getElementById("apertureSlider");
const apertureStatus = document.getElementById("apertureStatus");
const focusStatus = document.getElementById("focusStatus");
const btnCapture = document.getElementById("btnCapture");
const captureMessage = document.getElementById("captureMessage");
const btnRingClose = document.getElementById("btnRingClose");
const btnRingOpen = document.getElementById("btnRingOpen");
const settingSfx = document.getElementById("settingSfx");
const settingGlow = document.getElementById("settingGlow");
const settingWiderBeat = document.getElementById("settingWiderBeat");
const settingSlowFade = document.getElementById("settingSlowFade");

const SESSION_SETTINGS_KEY = "emberApertureSettings";
let gameSettings = loadSessionSettings();

function loadSessionSettings() {
  const defaults = { sfx: true, glow: true, widerBeat: false, slowFade: false };
  try {
    const raw = sessionStorage.getItem(SESSION_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        sfx: typeof parsed.sfx === "boolean" ? parsed.sfx : defaults.sfx,
        glow: typeof parsed.glow === "boolean" ? parsed.glow : defaults.glow,
        widerBeat: typeof parsed.widerBeat === "boolean" ? parsed.widerBeat : defaults.widerBeat,
        slowFade: typeof parsed.slowFade === "boolean" ? parsed.slowFade : defaults.slowFade,
      };
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

function saveSessionSettings() {
  try {
    sessionStorage.setItem(SESSION_SETTINGS_KEY, JSON.stringify(gameSettings));
  } catch {
    // Ignore storage errors
  }
}

function applySessionSettingsToUI() {
  if (settingSfx) settingSfx.checked = gameSettings.sfx;
  if (settingGlow) settingGlow.checked = gameSettings.glow;
  if (settingWiderBeat) settingWiderBeat.checked = gameSettings.widerBeat;
  if (settingSlowFade) settingSlowFade.checked = gameSettings.slowFade;
}

applySessionSettingsToUI();

if (settingSfx) {
  settingSfx.addEventListener("change", () => {
    gameSettings.sfx = settingSfx.checked;
    saveSessionSettings();
  });
}
if (settingGlow) {
  settingGlow.addEventListener("change", () => {
    gameSettings.glow = settingGlow.checked;
    saveSessionSettings();
  });
}
if (settingWiderBeat) {
  settingWiderBeat.addEventListener("change", () => {
    gameSettings.widerBeat = settingWiderBeat.checked;
    saveSessionSettings();
  });
}
if (settingSlowFade) {
  settingSlowFade.addEventListener("change", () => {
    gameSettings.slowFade = settingSlowFade.checked;
    saveSessionSettings();
  });
}

let audioCtx = null;
function playTone(freq, duration = 0.12) {
  if (!gameSettings.sfx) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors
  }
}

// 5 level settings driving both gameplay and dynamically generated level buttons
const LEVEL_SETTINGS = [
  { level: 1, name: "I. First Ember", rings: 2, duration: 60, pulseSpeed: 1.4, pulseWindow: 0.38 },
  { level: 2, name: "II. Twin Latch", rings: 3, duration: 70, pulseSpeed: 1.8, pulseWindow: 0.19 },
  { level: 3, name: "III. Falling Ash", rings: 3, duration: 75, pulseSpeed: 2.2, pulseWindow: 0.16 },
  { level: 4, name: "IV. Iron Weave", rings: 4, duration: 90, pulseSpeed: 2.9, pulseWindow: 0.14 },
  { level: 5, name: "V. Furnace Crown", rings: 5, duration: 110, pulseSpeed: 3.4, pulseWindow: 0.12 },
];

const LEVEL_RING_COUNTS = LEVEL_SETTINGS.map((s) => s.rings);
// Target aperture opening (0–1) where shapes snap into one solid sharp silhouette
const LEVEL_TARGET_OPENINGS = [0.55, 0.35, 0.72, 0.42, 0.65];

// Fixed limits for random per-ring target openings
const TARGET_MIN = 0.25;
const TARGET_MAX = 0.8;

// Separate pulsing capture indicator speed (rad/s) and window (0–1) per level
const LEVEL_PULSE_SETTINGS = LEVEL_SETTINGS.map((s) => ({
  speed: s.pulseSpeed,
  window: s.pulseWindow,
}));

const BEST_SCORES_KEY = "emberApertureBestScores";
let bestScores = loadBestScores();

function loadBestScores() {
  try {
    const raw = localStorage.getItem(BEST_SCORES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === LEVEL_SETTINGS.length) {
        return parsed.map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
      }
    }
  } catch {
    // Ignore storage errors
  }
  return LEVEL_SETTINGS.map(() => 0);
}

function saveBestScore(level, newScore) {
  const index = Math.max(0, Math.min(LEVEL_SETTINGS.length - 1, level - 1));
  if (newScore > bestScores[index]) {
    bestScores[index] = newScore;
    try {
      localStorage.setItem(BEST_SCORES_KEY, JSON.stringify(bestScores));
    } catch {
      // Ignore storage errors
    }
  }
}

// Countdown timer: 60s base for 2 rings + 10s per ring above two
const BASE_TIME_SECONDS = 60;
let totalTimeSeconds = BASE_TIME_SECONDS;
let timeRemaining = BASE_TIME_SECONDS;
let isLightOut = false;

// Scoring constants and state
const CAPTURE_BASE_POINTS = 100;
const COMBO_BONUS_STEP = 50;
const TIME_BONUS_PER_SECOND = 10;
let score = 0;
let combo = 0;
let maxCombo = 0;
let capturePointsTotal = 0;
let comboBonusTotal = 0;
let timeBonusTotal = 0;
let hasWon = false;
let resultsDelayTimer = 0;
let gameCompleteDelayTimer = 0;
let captureGlowTimer = 0;

// Level 3 & Level 5 charcoal hazard state
let charcoalPiece = null;
let charcoalSpawnTimer = 0;

let ringTargets = [];
let ringOpenings = [];
let capturedRings = [];
let activeRingIndex = 0;
let apertureOpening = 0.55; // 0 = closed, 1 = wide open
let apertureTime = 0;
let pulsePhase = 0;
let feedbackTimer = 0;

function getPulseSettingsForLevel(level) {
  const index = Math.max(0, Math.min(LEVEL_PULSE_SETTINGS.length - 1, level - 1));
  const base = LEVEL_PULSE_SETTINGS[index];
  if (gameSettings.widerBeat) {
    return { speed: base.speed, window: Math.min(0.65, base.window + 0.14) };
  }
  return base;
}

// Input state for A/D and W/S keys and mouse drag
const keysPressed = { a: false, d: false, w: false, s: false };
let isDraggingCanvas = false;
let lastPointerX = 0;

function getRingCountForLevel(level) {
  const index = Math.max(0, Math.min(LEVEL_RING_COUNTS.length - 1, level - 1));
  return LEVEL_RING_COUNTS[index];
}

function generateRingTargets(level) {
  const count = getRingCountForLevel(level);
  ringTargets = [];
  ringOpenings = [];
  capturedRings = [];
  for (let i = 0; i < count; i += 1) {
    const rand = TARGET_MIN + Math.random() * (TARGET_MAX - TARGET_MIN);
    ringTargets.push(rand);
    ringOpenings.push(0.55);
    capturedRings.push(false);
  }
  activeRingIndex = 0;
  apertureOpening = 0.55;
}

function getTargetOpeningForLevel(level) {
  if (ringTargets.length === 0) {
    generateRingTargets(level);
  }
  if (activeRingIndex >= 0 && activeRingIndex < ringTargets.length) {
    return ringTargets[activeRingIndex];
  }
  return ringTargets[0];
}

function isBeatActive() {
  const pulse = getPulseSettingsForLevel(currentLevel);
  const pulseValue = (Math.sin(pulsePhase) + 1) / 2;
  return pulseValue >= 1 - pulse.window;
}

function setCaptureMessage(text) {
  if (captureMessage) {
    captureMessage.textContent = text;
  }
  feedbackTimer = 1.6;
}

function selectNextUncapturedRing() {
  const count = capturedRings.length;
  if (count === 0) return -1;
  for (let step = 1; step <= count; step += 1) {
    const candidate = (activeRingIndex + step) % count;
    if (!capturedRings[candidate]) {
      activeRingIndex = candidate;
      // Switching rings avoids any falling charcoal piece
      if (charcoalPiece && charcoalPiece.ringIndex !== activeRingIndex) {
        charcoalPiece = null;
      }
      return candidate;
    }
  }
  return -1;
}

function updateScoreUI() {
  if (scoreLabel) scoreLabel.textContent = `Score ${score}`;
  if (comboLabel) comboLabel.textContent = `Combo x${combo}`;
}

function showResultsScreen() {
  if (resCapturePoints) resCapturePoints.textContent = String(capturePointsTotal);
  if (resComboBonus) resComboBonus.textContent = String(comboBonusTotal);
  if (resTimeBonus) resTimeBonus.textContent = String(timeBonusTotal);
  if (resTotalScore) resTotalScore.textContent = String(score);
  if (resMaxCombo) resMaxCombo.textContent = `x${maxCombo}`;
  if (btnNextLevel) {
    btnNextLevel.style.display = currentLevel < LEVEL_RING_COUNTS.length ? "" : "none";
  }
  showScreen("results");
}

function attemptCapture() {
  if (currentScreen !== "play") return;
  if (hasWon || isLightOut) return;
  if (capturedRings.length === 0) return;

  if (capturedRings.every(Boolean)) {
    setCaptureMessage("All Captured");
    return;
  }

  const targetOpening = getTargetOpeningForLevel(currentLevel);
  const focusError = Math.abs(apertureOpening - targetOpening);
  const isSharp = focusError < 0.04;
  const beatActive = isBeatActive();

  if (isSharp && beatActive) {
    capturedRings[activeRingIndex] = true;
    combo += 1;
    if (combo > maxCombo) maxCombo = combo;

    const bonus = (combo - 1) * COMBO_BONUS_STEP;
    capturePointsTotal += CAPTURE_BASE_POINTS;
    comboBonusTotal += bonus;
    score += CAPTURE_BASE_POINTS + bonus;
    captureGlowTimer = 0.45;
    playTone(580, 0.14);

    if (capturedRings.every(Boolean)) {
      hasWon = true;
      timeBonusTotal = Math.floor(Math.max(0, timeRemaining)) * TIME_BONUS_PER_SECOND;
      score += timeBonusTotal;
      saveBestScore(currentLevel, score);
      if (currentLevel === LEVEL_RING_COUNTS.length) {
        gameCompleteDelayTimer = 1.0;
        setCaptureMessage("Game Complete");
      } else {
        resultsDelayTimer = 0.6;
        setCaptureMessage("All Captured");
      }
    } else {
      selectNextUncapturedRing();
      setCaptureMessage("Captured — next ring");
    }
  } else {
    combo = 0;
    playTone(190, 0.16);
    if (!isSharp && !beatActive) {
      setCaptureMessage("Missed — need Sharp & Beat");
    } else if (!isSharp) {
      setCaptureMessage("Missed — ring not Sharp");
    } else {
      setCaptureMessage("Missed — off Beat");
    }
    selectNextUncapturedRing();
  }

  updateScoreUI();
  updateStatusLabels();
}

generateRingTargets(currentLevel);

function getOpeningStatusLabel(opening) {
  if (opening < 0.2) return "Closed";
  if (opening < 0.4) return "Narrow";
  if (opening < 0.65) return "Balanced";
  if (opening < 0.85) return "Wide";
  return "Open";
}

function getFocusStatusLabel(focusError) {
  if (focusError < 0.04) return "Sharp";
  if (focusError < 0.14) return "Near Focus";
  return "Out of Focus";
}

function updateStatusLabels() {
  if (apertureStatus) {
    apertureStatus.textContent = getOpeningStatusLabel(apertureOpening);
  }
  if (focusStatus) {
    const focusError = Math.abs(apertureOpening - getTargetOpeningForLevel(currentLevel));
    focusStatus.textContent = getFocusStatusLabel(focusError);
  }
}

function setApertureOpening(value) {
  const clamped = Math.max(0, Math.min(1, value));
  const prev = ringOpenings.length > 0 && activeRingIndex < ringOpenings.length
    ? ringOpenings[activeRingIndex]
    : apertureOpening;
  const delta = clamped - prev;

  apertureOpening = clamped;
  if (ringOpenings.length > 0 && activeRingIndex < ringOpenings.length) {
    if (!capturedRings[activeRingIndex]) {
      ringOpenings[activeRingIndex] = clamped;
    }

    // Level 2, 4 & 5: adjusting a ring also moves the ring on its right (captured rings remain fixed)
    if ((currentLevel === 2 || currentLevel === 4 || currentLevel === 5) && ringOpenings.length > 1 && delta !== 0) {
      const coupling = currentLevel === 5 ? 0.4 : currentLevel === 4 ? 0.45 : 0.5;
      const rightIndex = (activeRingIndex + 1) % ringOpenings.length;
      if (!capturedRings[rightIndex]) {
        ringOpenings[rightIndex] = Math.max(0, Math.min(1, ringOpenings[rightIndex] + delta * coupling));
      }
    }
  }

  const pct = Math.round(apertureOpening * 100);
  if (apertureSlider && Number(apertureSlider.value) !== pct) {
    apertureSlider.value = String(pct);
  }
  updateStatusLabels();
}

if (apertureSlider) {
  apertureSlider.addEventListener("input", (event) => {
    setApertureOpening(Number(event.target.value) / 100);
  });
}

if (btnRingClose) {
  btnRingClose.addEventListener("click", () => {
    setApertureOpening(apertureOpening - 0.05);
  });
}

if (btnRingOpen) {
  btnRingOpen.addEventListener("click", () => {
    setApertureOpening(apertureOpening + 0.05);
  });
}

if (btnCapture) {
  btnCapture.addEventListener("click", () => {
    attemptCapture();
  });
}

// Keyboard A/D, W/S, and Space capture support (prevent Space & Arrow keys from scrolling)
window.addEventListener("keydown", (event) => {
  if (
    event.code === "Space" ||
    event.code === "ArrowUp" ||
    event.code === "ArrowDown" ||
    event.code === "ArrowLeft" ||
    event.code === "ArrowRight"
  ) {
    event.preventDefault();
  }
  if (event.code === "Space" && currentScreen === "play") {
    if (!event.repeat) {
      attemptCapture();
    }
    return;
  }
  const key = event.key.toLowerCase();
  if (key === "a") keysPressed.a = true;
  if (key === "d") keysPressed.d = true;
  if (key === "w") keysPressed.w = true;
  if (key === "s") keysPressed.s = true;
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "a") keysPressed.a = false;
  if (key === "d") keysPressed.d = false;
  if (key === "w") keysPressed.w = false;
  if (key === "s") keysPressed.s = false;
});

// Mouse drag and wheel support on canvas (also click charcoal on Level 3)
canvas.addEventListener("mousedown", (event) => {
  if (currentScreen !== "play") return;
  if (charcoalPiece) {
    const rect = canvas.getBoundingClientRect();
    const mx = event.clientX - rect.left;
    const my = event.clientY - rect.top;
    const dist = Math.hypot(mx - charcoalPiece.x, my - charcoalPiece.y);
    if (dist <= charcoalPiece.radius + 12) {
      charcoalPiece = null;
      charcoalSpawnTimer = 2.6;
      setCaptureMessage("Charcoal dodged");
      return;
    }
  }
  isDraggingCanvas = true;
  lastPointerX = event.clientX;
});

window.addEventListener("mousemove", (event) => {
  if (!isDraggingCanvas || currentScreen !== "play") return;
  const dx = event.clientX - lastPointerX;
  lastPointerX = event.clientX;
  setApertureOpening(apertureOpening + dx * 0.004);
});

window.addEventListener("mouseup", () => {
  isDraggingCanvas = false;
});

canvas.addEventListener(
  "wheel",
  (event) => {
    if (currentScreen !== "play") return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.04 : -0.04;
    setApertureOpening(apertureOpening + delta);
  },
  { passive: false }
);

updateStatusLabels();

function showScreen(name) {
  currentScreen = name;
  Object.entries(screens).forEach(([key, el]) => {
    if (el) {
      el.classList.toggle("active", key === name);
    }
  });
}

function getLevelDuration(level) {
  if (level === 3) return 75;
  if (level === 4) return 90;
  if (level === 5) return 110;
  const ringCount = getRingCountForLevel(level);
  const extraRings = Math.max(0, ringCount - 2);
  return BASE_TIME_SECONDS + extraRings * 10;
}

function updateTimerUI() {
  if (timerLabel) {
    timerLabel.textContent = `${Math.ceil(Math.max(0, timeRemaining))}s`;
  }
  if (lightBarFill) {
    const pct = totalTimeSeconds > 0 ? Math.max(0, Math.min(100, (timeRemaining / totalTimeSeconds) * 100)) : 0;
    lightBarFill.style.width = `${pct}%`;
  }
}

function resetLevelState(level) {
  currentLevel = level;
  generateRingTargets(currentLevel);
  totalTimeSeconds = getLevelDuration(currentLevel);
  timeRemaining = totalTimeSeconds;
  isLightOut = false;
  score = 0;
  combo = 0;
  maxCombo = 0;
  capturePointsTotal = 0;
  comboBonusTotal = 0;
  timeBonusTotal = 0;
  hasWon = false;
  resultsDelayTimer = 0;
  gameCompleteDelayTimer = 0;
  captureGlowTimer = 0;
  charcoalPiece = null;
  charcoalSpawnTimer = 2.2;
  feedbackTimer = 0;
  keysPressed.a = false;
  keysPressed.d = false;
  keysPressed.w = false;
  keysPressed.s = false;
  isDraggingCanvas = false;
  updateTimerUI();
  updateScoreUI();
  if (hudLevelLabel) {
    hudLevelLabel.textContent = `Level ${currentLevel}`;
  }
  if (captureMessage) {
    captureMessage.textContent = "Ready";
  }
  updateStatusLabels();
}

function startLevel(level) {
  resetLevelState(level);
  showScreen("play");
}

function exitLevelToMenu() {
  resetLevelState(currentLevel);
  showScreen("menu");
}

const levelsGrid = document.getElementById("levelsGrid");

function renderLevelButtons() {
  if (!levelsGrid) return;
  levelsGrid.innerHTML = "";
  LEVEL_SETTINGS.forEach((setting, index) => {
    const btn = document.createElement("button");
    btn.className = "forge-btn level-btn";
    btn.type = "button";
    btn.dataset.level = String(setting.level);

    const nameEl = document.createElement("span");
    nameEl.className = "level-name";
    nameEl.textContent = setting.name;

    const bestEl = document.createElement("span");
    bestEl.className = "level-best";
    bestEl.textContent = `Best: ${bestScores[index] || 0}`;

    btn.appendChild(nameEl);
    btn.appendChild(bestEl);
    btn.addEventListener("click", () => startLevel(setting.level));
    levelsGrid.appendChild(btn);
  });
}

document.getElementById("btnPlay").addEventListener("click", () => startLevel(currentLevel));
document.getElementById("btnLevels").addEventListener("click", () => {
  renderLevelButtons();
  showScreen("levels");
});
document.getElementById("btnHowToPlay").addEventListener("click", () => showScreen("howToPlay"));
document.getElementById("btnSettings").addEventListener("click", () => showScreen("settings"));

document.getElementById("btnPlayBack").addEventListener("click", exitLevelToMenu);
const btnExit = document.getElementById("btnExit");
if (btnExit) {
  btnExit.addEventListener("click", exitLevelToMenu);
}
document.getElementById("btnLevelsBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnHowToPlayBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnSettingsBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnRetry").addEventListener("click", () => startLevel(currentLevel));
document.getElementById("btnDiedMenu").addEventListener("click", exitLevelToMenu);
if (btnNextLevel) {
  btnNextLevel.addEventListener("click", () => {
    const next = Math.min(LEVEL_RING_COUNTS.length, currentLevel + 1);
    startLevel(next);
  });
}
document.getElementById("btnResultsRetry").addEventListener("click", () => startLevel(currentLevel));
document.getElementById("btnResultsMenu").addEventListener("click", exitLevelToMenu);

renderLevelButtons();

let lastTime = 0;

function update(dt) {
  apertureTime += dt;
  const pulse = getPulseSettingsForLevel(currentLevel);
  pulsePhase += dt * pulse.speed;

  if (captureGlowTimer > 0) {
    captureGlowTimer = Math.max(0, captureGlowTimer - dt);
  }

  if (feedbackTimer > 0) {
    feedbackTimer -= dt;
    if (feedbackTimer <= 0 && captureMessage && !capturedRings.every(Boolean)) {
      captureMessage.textContent = "Ready";
    }
  }

  if (currentScreen === "play" && hasWon && gameCompleteDelayTimer > 0) {
    gameCompleteDelayTimer -= dt;
    if (gameCompleteDelayTimer <= 0) {
      gameCompleteDelayTimer = 0;
      exitLevelToMenu();
      return;
    }
  }

  if (currentScreen === "play" && hasWon && resultsDelayTimer > 0) {
    resultsDelayTimer -= dt;
    if (resultsDelayTimer <= 0) {
      resultsDelayTimer = 0;
      showResultsScreen();
      return;
    }
  }

  if (currentScreen === "play" && !isLightOut && !hasWon) {
    if (!capturedRings.every(Boolean)) {
      const fadeRate = gameSettings.slowFade ? 0.65 : 1;
      timeRemaining -= dt * fadeRate;
      if (timeRemaining <= 0) {
        timeRemaining = 0;
        isLightOut = true;
        updateTimerUI();
        showScreen("lightDied");
        return;
      }
      updateTimerUI();
    }

    // Level 3 & Level 5 charcoal hazard: drops one piece above the selected ring
    if (currentLevel === 3 || currentLevel === 5) {
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      if (!charcoalPiece) {
        charcoalSpawnTimer -= dt;
        if (charcoalSpawnTimer <= 0) {
          charcoalPiece = {
            x: cx,
            y: Math.max(70, cy - getRingSize() * 0.78),
            vy: 85,
            radius: 14,
            ringIndex: activeRingIndex,
          };
        }
      } else {
        charcoalPiece.y += charcoalPiece.vy * dt;
        if (charcoalPiece.y >= cy) {
          // Hit removes 4 seconds and blurs the ring
          timeRemaining = Math.max(0, timeRemaining - 4);
          const nudge = ringOpenings[activeRingIndex] > 0.5 ? -0.18 : 0.18;
          setApertureOpening(ringOpenings[activeRingIndex] + nudge);
          setCaptureMessage("Hit by charcoal");
          charcoalPiece = null;
          charcoalSpawnTimer = 2.8;
          updateTimerUI();
          if (timeRemaining <= 0) {
            isLightOut = true;
            showScreen("lightDied");
            return;
          }
        }
      }
    }

    const adjustSpeed = 0.65;
    const closing = keysPressed.a || keysPressed.s;
    const opening = keysPressed.d || keysPressed.w;
    if (closing && !opening) {
      setApertureOpening(apertureOpening - adjustSpeed * dt);
    } else if (opening && !closing) {
      setApertureOpening(apertureOpening + adjustSpeed * dt);
    }
  }
}

function traceHexagon(cx, cy, radius, rotation) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const angle = rotation + (i * Math.PI) / 3;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

function drawApertureRing(cx, cy, outerRadius, ringThickness, opening, rotation, ringIndex, totalRings) {
  const glowEnabled = !settingGlow || settingGlow.checked;
  const innerRadius = Math.max(
    outerRadius * 0.16,
    outerRadius * (0.22 + opening * 0.56) - ringIndex * 0.5
  );
  const frameInner = outerRadius - ringThickness;
  const bladePivotRadius = outerRadius - ringThickness * 0.35;

  // Clip shutter blades inside the hexagonal ring housing
  ctx.save();
  traceHexagon(cx, cy, frameInner, rotation);
  ctx.clip();

  // Draw 6 iris shutter blades around the ring
  const bladeTwist = (1 - opening) * 0.52;
  for (let i = 0; i < 6; i += 1) {
    const a0 = rotation + (i * Math.PI) / 3;
    const a1 = a0 + Math.PI / 3;
    const aInner0 = a0 + bladeTwist;
    const aInner1 = a1 + bladeTwist;

    const p0x = cx + Math.cos(a0) * bladePivotRadius;
    const p0y = cy + Math.sin(a0) * bladePivotRadius;
    const p1x = cx + Math.cos(a1) * bladePivotRadius;
    const p1y = cy + Math.sin(a1) * bladePivotRadius;
    const p2x = cx + Math.cos(aInner1) * innerRadius;
    const p2y = cy + Math.sin(aInner1) * innerRadius;
    const p3x = cx + Math.cos(aInner0) * innerRadius;
    const p3y = cy + Math.sin(aInner0) * innerRadius;

    ctx.beginPath();
    ctx.moveTo(p0x, p0y);
    ctx.lineTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.closePath();

    const grad = ctx.createLinearGradient(p0x, p0y, p2x, p2y);
    grad.addColorStop(0, ringIndex % 2 === 0 ? THEME.purple : "#381a4e");
    grad.addColorStop(1, THEME.obsidian);
    ctx.fillStyle = grad;
    ctx.fill();

    // Blade seam edge
    ctx.strokeStyle = THEME.lavender;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Glowing inner shutter edge
    ctx.beginPath();
    ctx.moveTo(p3x, p3y);
    ctx.lineTo(p2x, p2y);
    ctx.strokeStyle = opening < 0.25 ? THEME.cream : THEME.orange;
    ctx.lineWidth = glowEnabled ? 2 : 1.5;
    if (glowEnabled) {
      ctx.shadowColor = THEME.orange;
      ctx.shadowBlur = 10;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.restore();

  // Draw outer hexagonal bezel
  ctx.save();
  traceHexagon(cx, cy, outerRadius, rotation);
  traceHexagon(cx, cy, frameInner, rotation);
  ctx.fillStyle = ringIndex % 2 === 0 ? "#241033" : "#2f1542";
  ctx.fill("evenodd");

  traceHexagon(cx, cy, outerRadius, rotation);
  ctx.strokeStyle = ringIndex === totalRings - 1 ? THEME.cream : THEME.lavender;
  ctx.lineWidth = 2;
  if (glowEnabled && ringIndex === 0) {
    ctx.shadowColor = THEME.orange;
    ctx.shadowBlur = 14;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Rivets on the 6 corners
  for (let i = 0; i < 6; i += 1) {
    const angle = rotation + (i * Math.PI) / 3;
    const r = outerRadius - ringThickness * 0.5;
    const rx = cx + Math.cos(angle) * r;
    const ry = cy + Math.sin(angle) * r;
    ctx.beginPath();
    ctx.arc(rx, ry, Math.max(2, ringThickness * 0.16), 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? THEME.orange : THEME.cream;
    ctx.fill();
  }
  ctx.restore();
}

function getRingSize() {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--ring-size").trim();
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 200;
}

function drawAnvilShape(x, y, size) {
  const s = size;
  ctx.beginPath();
  // Horn (left)
  ctx.moveTo(x - s * 0.95, y - s * 0.18);
  ctx.quadraticCurveTo(x - s * 0.55, y - s * 0.28, x - s * 0.35, y - s * 0.28);
  // Top face
  ctx.lineTo(x + s * 0.65, y - s * 0.28);
  ctx.lineTo(x + s * 0.65, y - s * 0.08);
  // Waist
  ctx.lineTo(x + s * 0.32, y + s * 0.02);
  ctx.lineTo(x + s * 0.28, y + s * 0.32);
  // Base (right)
  ctx.lineTo(x + s * 0.58, y + s * 0.52);
  ctx.lineTo(x + s * 0.58, y + s * 0.64);
  // Base bottom
  ctx.lineTo(x - s * 0.58, y + s * 0.64);
  ctx.lineTo(x - s * 0.58, y + s * 0.52);
  // Base (left)
  ctx.lineTo(x - s * 0.28, y + s * 0.32);
  ctx.lineTo(x - s * 0.32, y + s * 0.02);
  ctx.closePath();
}

function drawHammerShape(x, y, size) {
  const s = size;
  ctx.beginPath();
  // Hammer head
  ctx.rect(x - s * 0.55, y - s * 0.62, s * 1.1, s * 0.4);
  // Handle
  ctx.rect(x - s * 0.12, y - s * 0.22, s * 0.24, s * 0.92);
  ctx.closePath();
}

function drawTongsShape(x, y, size) {
  const s = size;
  ctx.beginPath();
  // Left jaw and handle
  ctx.moveTo(x - s * 0.34, y - s * 0.66);
  ctx.quadraticCurveTo(x - s * 0.52, y - s * 0.32, x - s * 0.12, y - s * 0.05);
  ctx.lineTo(x + s * 0.36, y + s * 0.68);
  ctx.lineTo(x + s * 0.2, y + s * 0.68);
  ctx.lineTo(x - s * 0.04, y + s * 0.14);
  ctx.lineTo(x - s * 0.28, y + s * 0.68);
  ctx.lineTo(x - s * 0.44, y + s * 0.68);
  ctx.lineTo(x + s * 0.04, y - s * 0.05);
  // Right jaw
  ctx.quadraticCurveTo(x + s * 0.44, y - s * 0.32, x + s * 0.26, y - s * 0.66);
  ctx.lineTo(x + s * 0.14, y - s * 0.56);
  ctx.quadraticCurveTo(x + s * 0.22, y - s * 0.3, x - s * 0.04, y - s * 0.12);
  ctx.quadraticCurveTo(x - s * 0.3, y - s * 0.3, x - s * 0.22, y - s * 0.56);
  ctx.closePath();
}

function drawForgeToolWithFocus(drawFn, x, y, size, focusError) {
  const isSharp = focusError < 0.04;

  ctx.save();
  if (isSharp) {
    // One solid crisp shape when sharp/in focus
    ctx.filter = "none";
    ctx.globalAlpha = 1;
    drawFn(x, y, size);
    ctx.fillStyle = THEME.cream;
    ctx.fill();
    ctx.strokeStyle = THEME.orange;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // Blurry overlapping copies when out of focus
    const spread = Math.min(26, focusError * 46);
    const blurPx = Math.min(8, 1 + focusError * 12);
    const offsets = [
      { dx: -spread, dy: -spread * 0.25, alpha: 0.35, color: THEME.lavender },
      { dx: spread, dy: spread * 0.25, alpha: 0.35, color: THEME.orange },
      { dx: -spread * 0.35, dy: spread * 0.45, alpha: 0.3, color: THEME.cream },
      { dx: spread * 0.35, dy: -spread * 0.45, alpha: 0.3, color: THEME.purple },
    ];

    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    offsets.forEach((copy) => {
      ctx.globalAlpha = copy.alpha;
      drawFn(x + copy.dx, y + copy.dy, size);
      ctx.fillStyle = copy.color;
      ctx.fill();
    });
  }
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const ringSize = getRingSize();
  const ringCount = getRingCountForLevel(currentLevel);
  const targetOpening = getTargetOpeningForLevel(currentLevel);
  const focusError = Math.abs(apertureOpening - targetOpening);
  const maxOuterRadius = ringSize / 2;
  const minOuterRadius = maxOuterRadius * 0.35;
  const step = ringCount > 1 ? (maxOuterRadius - minOuterRadius) / (ringCount - 1) : 0;
  const ringThickness = Math.max(8, ringSize * 0.055);

  // Subtle ember core glow at the center of the aperture
  const glowEnabled = !settingGlow || settingGlow.checked;
  if (glowEnabled) {
    const coreRadius = minOuterRadius * (0.45 + apertureOpening * 0.8);
    const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreRadius);
    coreGrad.addColorStop(0, "rgba(245, 235, 214, 0.35)");
    coreGrad.addColorStop(0.45, "rgba(255, 109, 31, 0.22)");
    coreGrad.addColorStop(1, "rgba(43, 20, 59, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw canvas capture glow burst on successful capture
  if (captureGlowTimer > 0 && glowEnabled) {
    const progress = 1 - captureGlowTimer / 0.45;
    const glowRadius = maxOuterRadius + progress * 28;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
    ctx.strokeStyle = THEME.cream;
    ctx.lineWidth = 6 * (1 - progress);
    ctx.globalAlpha = 0.9 * (1 - progress);
    ctx.shadowColor = THEME.orange;
    ctx.shadowBlur = 24;
    ctx.stroke();
    ctx.restore();
  }

  // Draw pulsing capture indicator around the aperture
  const pulse = getPulseSettingsForLevel(currentLevel);
  const pulseValue = (Math.sin(pulsePhase) + 1) / 2;
  const inCaptureWindow = pulseValue >= 1 - pulse.window;
  const pulseRadius = maxOuterRadius + 10 + pulseValue * 14;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, pulseRadius, 0, Math.PI * 2);
  ctx.strokeStyle = inCaptureWindow ? THEME.orange : THEME.lavender;
  ctx.lineWidth = inCaptureWindow ? 4 : 2;
  ctx.globalAlpha = inCaptureWindow ? 0.95 : 0.35 + pulseValue * 0.3;
  if (glowEnabled) {
    ctx.shadowColor = inCaptureWindow ? THEME.cream : THEME.lavender;
    ctx.shadowBlur = inCaptureWindow ? 18 : 8;
  }
  ctx.stroke();
  ctx.restore();

  // Draw rings from outermost to innermost
  for (let i = 0; i < ringCount; i += 1) {
    const outerRadius = maxOuterRadius - i * step;
    const direction = i % 2 === 0 ? 1 : -1;
    const rotation = apertureTime * 0.12 * direction + i * (Math.PI / 12);
    const baseOpening = ringOpenings[i] !== undefined ? ringOpenings[i] : apertureOpening;
    const ringOpening = Math.max(0, Math.min(1, baseOpening));
    drawApertureRing(cx, cy, outerRadius, ringThickness, ringOpening, rotation, i, ringCount);
  }

  // Draw anvil, hammer, and tongs (blurry overlapping copies vs. one solid sharp shape)
  const toolSize = Math.max(20, ringSize * 0.16);
  const toolSpacing = ringSize * 0.34;
  const toolsY = cy;
  drawForgeToolWithFocus(drawAnvilShape, cx - toolSpacing, toolsY, toolSize, focusError);
  drawForgeToolWithFocus(drawHammerShape, cx, toolsY, toolSize, focusError);
  drawForgeToolWithFocus(drawTongsShape, cx + toolSpacing, toolsY, toolSize, focusError);

  // Draw falling charcoal piece on Level 3 & Level 5
  if (currentScreen === "play" && (currentLevel === 3 || currentLevel === 5) && charcoalPiece) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(charcoalPiece.x, charcoalPiece.y, charcoalPiece.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#1a121f";
    ctx.fill();
    ctx.strokeStyle = THEME.orange;
    ctx.lineWidth = 2;
    if (glowEnabled) {
      ctx.shadowColor = THEME.orange;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    ctx.restore();
  }
}

function gameLoop(timestamp) {
  if (!lastTime) {
    lastTime = timestamp;
  }

  const dt = Math.min((timestamp - lastTime) / 1000, 0.1);
  lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
