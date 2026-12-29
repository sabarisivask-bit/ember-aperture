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
