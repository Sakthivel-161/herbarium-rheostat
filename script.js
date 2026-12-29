const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("canvas-overlay");
const menuMain = document.getElementById("menu-main");
const menuLevels = document.getElementById("menu-levels");
const menuInstructions = document.getElementById("menu-instructions");
const startBtn = document.getElementById("start-btn");
const levelsBtn = document.getElementById("levels-btn");
const instructionsBtn = document.getElementById("instructions-btn");
const levelsBackBtn = document.getElementById("levels-back-btn");
const instructionsBackBtn = document.getElementById("instructions-back-btn");
const menuBtn = document.getElementById("menu-btn");
const resetBtn = document.getElementById("reset-btn");
const levelCards = document.querySelectorAll(".level-card");
const dial = document.getElementById("rheostat-dial");
const valueLabel = document.getElementById("rheostat-value");
const specimenStatus = document.getElementById("specimen-status");
const hudStability = document.getElementById("hud-stability");
const hudScore = document.getElementById("hud-score");
const hudStage = document.getElementById("hud-stage");

const state = {
  running: false,
  intensity: Number(dial.value),
  stability: 100,
  score: 0,
  stage: 1,
};

function getStatusMessage(value) {
  if (value < 30) {
    return "Low intensity — cool, shaded herbarium preservation.";
  }
  if (value <= 70) {
    return "Balanced environment — specimen thriving.";
  }
  return "High intensity — warm, bright drying conditions.";
}

function drawGameScreen() {
  const { width, height } = canvas;
  const { intensity } = state;

  // Background tinted by rheostat intensity
  const bgHue = 135 - (intensity / 100) * 65;
  ctx.fillStyle = `hsl(${bgHue}, 24%, 15%)`;
  ctx.fillRect(0, 0, width, height);

  // Subtle botanical grid
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 1;
  const step = 40;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Ideal climate zone band
  const zoneWidth = width * 0.6;
  const zoneX = (width - zoneWidth) / 2;
  ctx.fillStyle = "rgba(116, 189, 134, 0.14)";
  ctx.fillRect(zoneX, 60, zoneWidth, height - 120);
  ctx.strokeStyle = "rgba(116, 189, 134, 0.5)";
  ctx.lineWidth = 2;
  ctx.strokeRect(zoneX, 60, zoneWidth, height - 120);

  // Specimen glow & placeholder leaf silhouette
  const centerX = width / 2;
  const centerY = height / 2;
  const glowRadius = 55 + (intensity / 100) * 65;
  const glow = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, glowRadius);
  glow.addColorStop(0, "rgba(180, 232, 168, 0.55)");
  glow.addColorStop(1, "rgba(180, 232, 168, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.fillStyle = intensity < 30 ? "#6ea6a0" : intensity > 70 ? "#d9a45b" : "#7ec88b";
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(46, -20, 0, 58);
  ctx.quadraticCurveTo(-46, -20, 0, -58);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(0, 68);
  ctx.stroke();
  ctx.restore();

  // Bottom intensity meter bar
  const barWidth = width - 160;
  const barX = 80;
  const barY = height - 34;
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fillRect(barX, barY, barWidth, 10);

  const markerX = barX + (intensity / 100) * barWidth;
  ctx.fillStyle = "#e8f5e6";
  ctx.beginPath();
  ctx.arc(markerX, barY + 5, 7, 0, Math.PI * 2);
  ctx.fill();
}

function updateUI() {
  valueLabel.textContent = state.intensity;
  specimenStatus.textContent = getStatusMessage(state.intensity);
  hudStability.textContent = `${state.stability}%`;
  hudScore.textContent = state.score;
  hudStage.textContent = state.stage;
  drawGameScreen();
}

dial.addEventListener("input", () => {
  state.intensity = Number(dial.value);
  updateUI();
});

function showMenuView(view) {
  menuMain.classList.toggle("is-hidden", view !== "main");
  menuLevels.classList.toggle("is-hidden", view !== "levels");
  menuInstructions.classList.toggle("is-hidden", view !== "instructions");
}

function openMainMenu() {
  state.running = false;
  showMenuView("main");
  overlay.classList.remove("is-hidden");
}

startBtn.addEventListener("click", () => {
  state.running = true;
  overlay.classList.add("is-hidden");
  updateUI();
});

levelsBtn.addEventListener("click", () => showMenuView("levels"));
instructionsBtn.addEventListener("click", () => showMenuView("instructions"));
levelsBackBtn.addEventListener("click", () => showMenuView("main"));
instructionsBackBtn.addEventListener("click", () => showMenuView("main"));
menuBtn.addEventListener("click", openMainMenu);

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    const level = Number(card.dataset.level);
    state.stage = level;
    levelCards.forEach((c) => c.classList.toggle("is-selected", c === card));
    updateUI();
  });
});

resetBtn.addEventListener("click", () => {
  state.running = false;
  state.intensity = 50;
  state.stability = 100;
  state.score = 0;
  state.stage = 1;
  dial.value = "50";
  levelCards.forEach((c) => c.classList.toggle("is-selected", c.dataset.level === "1"));
  openMainMenu();
  updateUI();
});

updateUI();
