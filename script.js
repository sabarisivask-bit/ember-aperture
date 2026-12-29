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
  // Game state updates using delta time (in seconds)
  void dt;
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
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
