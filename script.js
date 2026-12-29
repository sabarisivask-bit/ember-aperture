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
};

const hudLevelLabel = document.getElementById("hudLevelLabel");
const apertureSlider = document.getElementById("apertureSlider");
const apertureValue = document.getElementById("apertureValue");
const settingGlow = document.getElementById("settingGlow");

// 2 to 5 hexagonal aperture rings across Levels 1–5
const LEVEL_RING_COUNTS = [2, 3, 4, 4, 5];

let apertureOpening = 0.55; // 0 = closed, 1 = wide open
let apertureTime = 0;

function getRingCountForLevel(level) {
  const index = Math.max(0, Math.min(LEVEL_RING_COUNTS.length - 1, level - 1));
  return LEVEL_RING_COUNTS[index];
}

function setApertureOpening(value) {
  apertureOpening = Math.max(0, Math.min(1, value));
  const pct = Math.round(apertureOpening * 100);
  if (apertureSlider && Number(apertureSlider.value) !== pct) {
    apertureSlider.value = String(pct);
  }
  if (apertureValue) {
    apertureValue.textContent = `${pct}%`;
  }
}

if (apertureSlider) {
  apertureSlider.addEventListener("input", (event) => {
    setApertureOpening(Number(event.target.value) / 100);
  });
}

function showScreen(name) {
  currentScreen = name;
  Object.entries(screens).forEach(([key, el]) => {
    if (el) {
      el.classList.toggle("active", key === name);
    }
  });
}

function startLevel(level) {
  currentLevel = level;
  if (hudLevelLabel) {
    hudLevelLabel.textContent = `Level ${currentLevel}`;
  }
  showScreen("play");
}

document.getElementById("btnPlay").addEventListener("click", () => startLevel(currentLevel));
document.getElementById("btnLevels").addEventListener("click", () => showScreen("levels"));
document.getElementById("btnHowToPlay").addEventListener("click", () => showScreen("howToPlay"));
document.getElementById("btnSettings").addEventListener("click", () => showScreen("settings"));

document.getElementById("btnPlayBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnLevelsBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnHowToPlayBack").addEventListener("click", () => showScreen("menu"));
document.getElementById("btnSettingsBack").addEventListener("click", () => showScreen("menu"));

document.querySelectorAll(".level-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const level = Number(btn.dataset.level) || 1;
    startLevel(level);
  });
});

let lastTime = 0;

function update(dt) {
  apertureTime += dt;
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

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const ringSize = getRingSize();
  const ringCount = getRingCountForLevel(currentLevel);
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

  // Draw rings from outermost to innermost
  for (let i = 0; i < ringCount; i += 1) {
    const outerRadius = maxOuterRadius - i * step;
    const direction = i % 2 === 0 ? 1 : -1;
    const rotation = apertureTime * 0.12 * direction + i * (Math.PI / 12);
    const ringOpening = Math.max(0, Math.min(1, apertureOpening + (i - (ringCount - 1) / 2) * 0.04));
    drawApertureRing(cx, cy, outerRadius, ringThickness, ringOpening, rotation, i, ringCount);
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
