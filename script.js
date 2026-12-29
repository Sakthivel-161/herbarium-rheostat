const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("canvas-overlay");
const menuMain = document.getElementById("menu-main");
const menuLevels = document.getElementById("menu-levels");
const menuInstructions = document.getElementById("menu-instructions");
const menuWin = document.getElementById("menu-win");
const menuLose = document.getElementById("menu-lose");
const winSummary = document.getElementById("win-summary");
const loseSummary = document.getElementById("lose-summary");
const winRestartBtn = document.getElementById("win-restart-btn");
const winMenuBtn = document.getElementById("win-menu-btn");
const loseRestartBtn = document.getElementById("lose-restart-btn");
const loseMenuBtn = document.getElementById("lose-menu-btn");
const pauseBtn = document.getElementById("pause-btn");
const startBtn = document.getElementById("start-btn");
const levelsBtn = document.getElementById("levels-btn");
const instructionsBtn = document.getElementById("instructions-btn");
const levelsBackBtn = document.getElementById("levels-back-btn");
const instructionsBackBtn = document.getElementById("instructions-back-btn");
const menuBtn = document.getElementById("menu-btn");
const resetBtn = document.getElementById("reset-btn");
const levelCards = document.querySelectorAll(".level-card");
const speedButtons = document.querySelectorAll(".speed-btn");

const dial = document.getElementById("rheostat-dial");
const valueLabel = document.getElementById("rheostat-value");
const specimenStatus = document.getElementById("specimen-status");
const hudStability = document.getElementById("hud-stability");
const hudScore = document.getElementById("hud-score");
const hudTimer = document.getElementById("hud-timer");
const hudStage = document.getElementById("hud-stage");
const hudWarning = document.getElementById("hud-warning");
const hudWarningCard = document.getElementById("hud-warning-card");

const LEVELS = {
  1: { name: "Fern Nursery", minIdeal: 30, maxIdeal: 70, driftSpeed: 4.5, drainRate: 8 },
  2: { name: "Orchid Conservatory", minIdeal: 40, maxIdeal: 72, driftSpeed: 7.5, drainRate: 11 },
  3: { name: "Desert Glasshouse", minIdeal: 48, maxIdeal: 78, driftSpeed: 11, drainRate: 14 },
};

const state = {
  running: false,
  intensity: Number(dial.value),
  stability: 100,
  score: 0,
  stage: 1,
  speed: 1,
  elapsed: 0,
  beltOffset: 0,
  upperBeltOffset: 0,
  scoreTimer: 0,
  penaltyTimer: 0,
  driftDir: 1,
  particles: [],
  specimens: [],
  spawnTimer: 0,
  spriteFrame: 0,
  warning: null,
  warningTimer: 0,
  tutorialStep: 0,
  tutorialHoldTime: 0,
  tutorialDone: false,
  speedChanged: false,
  noiseLevel: 0,
  sporeLevel: 0,
  sentry: { x: 140, dir: 1, alert: 0 },
  rafId: null,
  lastTime: 0,
};

function initParticles(count = 28) {
  state.particles = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 1.5 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 14,
    vy: -8 - Math.random() * 14,
    alpha: 0.2 + Math.random() * 0.45,
  }));
}

function getLevelConfig() {
  return LEVELS[state.stage] || LEVELS[1];
}

function isInIdealZone(value) {
  const { minIdeal, maxIdeal } = getLevelConfig();
  return value >= minIdeal && value <= maxIdeal;
}

function getStatusMessage(value) {
  const { name, minIdeal, maxIdeal } = getLevelConfig();
  if (state.stability <= 0) {
    return `${name} lost stability — press Start or Reset to try again.`;
  }
  if (value < minIdeal) {
    return `${name}: Too cool & shaded (${value}%) — raise the rheostat above ${minIdeal}%.`;
  }
  if (value > maxIdeal) {
    return `${name}: Too warm & dry (${value}%) — lower the rheostat below ${maxIdeal}%.`;
  }
  return `${name}: Balanced climate (${value}%) — specimen thriving.`;
}

function updateEngine(dt) {
  const level = getLevelConfig();
  state.elapsed += dt;

  // Environmental drift gently shifts intensity over time
  if (Math.random() < dt * 0.35) {
    state.driftDir *= -1;
  }
  const wave = Math.sin(state.elapsed * 0.9) * 0.4 + state.driftDir * 0.6;
  state.intensity = Math.max(0, Math.min(100, state.intensity + wave * level.driftSpeed * dt));
  dial.value = String(Math.round(state.intensity));

  // Stability, specimen preservation scoring & difficulty progression
  if (isInIdealZone(state.intensity)) {
    state.stability = Math.min(100, state.stability + dt * 5.5);
    state.scoreTimer += dt;
    if (state.scoreTimer >= 1.2) {
      state.score += state.stage;
      state.scoreTimer = 0;

      // Auto-advance stages at score milestones
      if (state.stage === 1 && state.score >= 10) {
        state.stage = 2;
        levelCards.forEach((c) => c.classList.toggle("is-selected", c.dataset.level === "2"));
      } else if (state.stage === 2 && state.score >= 25) {
        state.stage = 3;
        levelCards.forEach((c) => c.classList.toggle("is-selected", c.dataset.level === "3"));
      } else if (state.score >= 40) {
        triggerEndState("win");
        return;
      }
    }
    state.penaltyTimer = 0;
  } else {
    state.stability = Math.max(0, state.stability - dt * level.drainRate);
    state.scoreTimer = 0;
    state.penaltyTimer += dt;
    if (state.penaltyTimer >= 2.2) {
      state.score = Math.max(0, state.score - 1);
      state.penaltyTimer = 0;
    }
  }

  // Advance animated conveyor belt(s) based on rheostat intensity
  const beltSpeed = 24 + state.intensity * 1.15;
  const upperBeltSpeed = 18 + state.intensity * 0.85;
  state.beltOffset = (state.beltOffset + beltSpeed * dt) % 48;
  state.upperBeltOffset = (state.upperBeltOffset + upperBeltSpeed * dt) % 48;
  state.spriteFrame = Math.floor(state.elapsed * 6) % 4;

  // Spawn & move botanical specimens along the conveyor belt(s)
  state.spawnTimer += dt;
  const spawnInterval = Math.max(1.2, (state.stage === 2 ? 2.6 : 3.6) - beltSpeed / 70);
  if (state.spawnTimer >= spawnInterval) {
    state.spawnTimer = 0;
    const types = ["fern", "orchid", "succulent"];
    const type = types[Math.floor(Math.random() * types.length)];
    const lane = state.stage === 2 && Math.random() < 0.5 ? 1 : 0;
    state.specimens.push({
      x: lane === 1 ? canvas.width - 56 : 56,
      lane,
      type,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }
  for (const s of state.specimens) {
    if (s.lane === 1) {
      s.x -= upperBeltSpeed * dt;
    } else {
      s.x += beltSpeed * dt;
    }
  }
  state.specimens = state.specimens.filter((s) =>
    s.lane === 1 ? s.x > 42 : s.x < canvas.width - 42
  );

  // Collision detection: specimen spacing & climate scanner gate
  if (state.warningTimer > 0) {
    state.warningTimer = Math.max(0, state.warningTimer - dt);
    if (state.warningTimer === 0) {
      state.warning = null;
    }
  }

  for (let i = 0; i < state.specimens.length; i++) {
    for (let j = i + 1; j < state.specimens.length; j++) {
      const a = state.specimens[i];
      const b = state.specimens[j];
      if (a.lane !== b.lane) continue;
      const dist = Math.abs(a.x - b.x);
      if (dist < 30) {
        const push = (30 - dist) * 0.5;
        if (a.x <= b.x) {
          a.x -= push;
          b.x += push;
        } else {
          a.x += push;
          b.x -= push;
        }
        state.warning = "WARNING: Specimen crowding detected!";
        state.warningTimer = 1.2;
      }
    }
  }

  const gateHalfWidth = 55;
  const gateCenter = canvas.width / 2;
  const inZone = isInIdealZone(state.intensity);
  for (const s of state.specimens) {
    const inGate = s.x + 13 >= gateCenter - gateHalfWidth && s.x - 13 <= gateCenter + gateHalfWidth;
    if (inGate && !inZone) {
      state.stability = Math.max(0, state.stability - dt * 5);
      state.warning = `WARNING: ${s.type.toUpperCase()} entering gate in unstable climate!`;
      state.warningTimer = 0.8;
    }
  }

  // Level 1 (Fern Nursery) guided tutorial progression
  if (state.stage === 1 && !state.tutorialDone) {
    if (state.tutorialStep === 0 && inZone) {
      state.tutorialHoldTime += dt;
      if (state.tutorialHoldTime >= 1.2) {
        state.tutorialStep = 1;
        state.tutorialHoldTime = 0;
      }
    } else if (state.tutorialStep === 1 && state.score >= 3) {
      state.tutorialStep = 2;
    } else if (state.tutorialStep === 2 && state.speedChanged) {
      state.tutorialStep = 3;
      state.tutorialDone = true;
    }
  }

  // Sound-sensitive sentry patrol mechanics
  const speedNoise = Math.max(0, (state.speed - 0.5) * 32);
  const intensityNoise = state.intensity > 70 ? (state.intensity - 70) * 1.4 : state.intensity * 0.25;
  state.noiseLevel = Math.min(100, Math.round(speedNoise + intensityNoise));

  const sentrySpeed = 52 + (state.sentry.alert > 0.3 ? 36 : 0);
  state.sentry.x += state.sentry.dir * sentrySpeed * dt;
  if (state.sentry.x <= 86) {
    state.sentry.x = 86;
    state.sentry.dir = 1;
  } else if (state.sentry.x >= canvas.width - 86) {
    state.sentry.x = canvas.width - 86;
    state.sentry.dir = -1;
  }

  if (state.noiseLevel > 58) {
    state.sentry.alert = Math.min(1, state.sentry.alert + dt * 0.9);
    if (state.sentry.alert > 0.65) {
      state.stability = Math.max(0, state.stability - dt * 4.5);
      state.warning = "WARNING: Sentry heard loud machinery! Lower speed or intensity.";
      state.warningTimer = 0.7;
    }
  } else {
    state.sentry.alert = Math.max(0, state.sentry.alert - dt * 0.5);
  }

  // Spore contamination rises when too cool/humid or during sentry alerts
  if (state.intensity < level.minIdeal || state.sentry.alert > 0.5) {
    state.sporeLevel = Math.min(100, state.sporeLevel + dt * 9.5);
  } else if (inZone) {
    state.sporeLevel = Math.max(0, state.sporeLevel - dt * 7);
  } else {
    state.sporeLevel = Math.max(0, state.sporeLevel - dt * 2.5);
  }

  if (state.sporeLevel > 75) {
    state.stability = Math.max(0, state.stability - dt * 4);
    state.warning = "WARNING: High spore contamination! Warm up into the green zone.";
    state.warningTimer = 0.75;
  }

  // Update floating pollen/mist particles
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.y < -10) {
      p.y = canvas.height + 10;
      p.x = Math.random() * canvas.width;
    }
    if (p.x < -10) p.x = canvas.width + 10;
    if (p.x > canvas.width + 10) p.x = -10;
  }

  if (state.stability <= 0) {
    triggerEndState("lose");
  }
}

function drawConveyorBelt(width, height, beltY = height - 92, offset = state.beltOffset, lane = 0) {
  const beltH = 26;
  const beltX = 48;
  const beltW = width - 96;
  const slatSpacing = 48;
  const dir = lane === 1 ? -1 : 1;

  // Belt housing
  ctx.fillStyle = "#1f2b22";
  ctx.strokeStyle = lane === 1 ? "#c79b57" : "#b78d4a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(beltX, beltY, beltW, beltH, 13);
  ctx.fill();
  ctx.stroke();

  // Animated moving treads
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(beltX + 6, beltY + 3, beltW - 12, beltH - 6, 10);
  ctx.clip();
  ctx.strokeStyle = "rgba(226, 200, 150, 0.35)";
  ctx.lineWidth = 4;
  const shift = dir === 1 ? offset : slatSpacing - offset;
  for (let x = beltX - slatSpacing + shift; x < beltX + beltW + slatSpacing; x += slatSpacing) {
    ctx.beginPath();
    ctx.moveTo(x, beltY + 2);
    ctx.lineTo(x + 12 * dir, beltY + beltH - 2);
    ctx.stroke();
  }
  ctx.restore();

  // Rotating end rollers
  const rollerAngle = (offset / slatSpacing) * Math.PI * 2 * dir;
  [beltX + 13, beltX + beltW - 13].forEach((rx) => {
    const ry = beltY + beltH / 2;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rollerAngle);
    ctx.fillStyle = "#b78d4a";
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1f2b22";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.stroke();
    ctx.restore();
  });

  // Draw moving specimen sprites riding along this lane
  for (const s of state.specimens) {
    if ((s.lane || 0) === lane) {
      drawSpecimenSprite(s.x, beltY - 14, s.type, state.spriteFrame, s.bobPhase);
    }
  }
}

function drawSpecimenSprite(x, y, type, frame, bobPhase) {
  const sway = Math.sin(state.elapsed * 4 + bobPhase) * 0.12;
  const bounce = frame % 2 === 0 ? 0 : -1.5;

  ctx.save();
  ctx.translate(x, y + bounce);

  // Terracotta pot base
  ctx.fillStyle = "#b86a4b";
  ctx.fillRect(-11, 0, 22, 14);
  ctx.fillStyle = "#9c5539";
  ctx.fillRect(-13, -3, 26, 4);

  ctx.rotate(sway);

  if (type === "fern") {
    ctx.fillStyle = "#6ec182";
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.42);
      ctx.beginPath();
      ctx.ellipse(0, -14, 5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (type === "orchid") {
    ctx.strokeStyle = "#5aa870";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -20);
    ctx.stroke();

    // Animated blooming petals across 4 frames
    const petalScale = 0.85 + (frame === 1 || frame === 2 ? 0.2 : 0);
    ctx.fillStyle = "#e091b9";
    for (let a = 0; a < 4; a++) {
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate((a * Math.PI) / 2 + frame * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, -5 * petalScale, 4 * petalScale, 6 * petalScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#f2cf7e";
    ctx.beginPath();
    ctx.arc(0, -22, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Succulent rosette
    ctx.fillStyle = "#66a9a2";
    ctx.beginPath();
    ctx.ellipse(-6, -9, 7, 4.5, -0.45, 0, Math.PI * 2);
    ctx.ellipse(6, -9, 7, 4.5, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#88c9bd";
    ctx.beginPath();
    ctx.ellipse(0, -13, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawPollinatorSprite(width) {
  const px = 110 + ((state.elapsed * 42) % (width - 220));
  const py = 108 + Math.sin(state.elapsed * 2.6) * 24;
  const wingFlap = Math.sin(state.elapsed * 22) * 0.65;

  ctx.save();
  ctx.translate(px, py);

  // Soft wings
  ctx.fillStyle = "rgba(244, 232, 184, 0.85)";
  ctx.save();
  ctx.rotate(-0.4 + wingFlap);
  ctx.beginPath();
  ctx.ellipse(-6, -4, 7, 4, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.rotate(0.4 - wingFlap);
  ctx.beginPath();
  ctx.ellipse(6, -4, 7, 4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Body
  ctx.fillStyle = "#f7e8a4";
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawGameScreen() {
  const { width, height } = canvas;
  const { intensity, elapsed } = state;
  const level = getLevelConfig();
  const inZone = isInIdealZone(intensity);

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

  // Floating particles
  for (const p of state.particles) {
    ctx.fillStyle = inZone
      ? `rgba(202, 240, 186, ${p.alpha})`
      : `rgba(235, 198, 130, ${p.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ideal climate zone band
  const zoneWidth = width * 0.6;
  const zoneX = (width - zoneWidth) / 2;
  ctx.fillStyle = inZone ? "rgba(116, 189, 134, 0.16)" : "rgba(217, 164, 91, 0.1)";
  ctx.fillRect(zoneX, 60, zoneWidth, height - 120);
  ctx.strokeStyle = inZone ? "rgba(116, 189, 134, 0.55)" : "rgba(217, 164, 91, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(zoneX, 60, zoneWidth, height - 120);

  // Specimen glow & breathing leaf silhouette
  const centerX = width / 2;
  const centerY = height / 2;
  const breathe = 1 + Math.sin(elapsed * 2.2) * 0.04;
  const glowRadius = (58 + (intensity / 100) * 62) * breathe;
  const glow = ctx.createRadialGradient(centerX, centerY, 10, centerX, centerY, glowRadius);
  glow.addColorStop(0, inZone ? "rgba(180, 232, 168, 0.58)" : "rgba(226, 180, 108, 0.48)");
  glow.addColorStop(1, "rgba(180, 232, 168, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centerX, centerY, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(Math.sin(elapsed * 1.4) * 0.05);
  ctx.scale(breathe, breathe);
  ctx.fillStyle = intensity < level.minIdeal ? "#6ea6a0" : intensity > level.maxIdeal ? "#d9a45b" : "#7ec88b";
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.quadraticCurveTo(46, -20, 0, 58);
  ctx.quadraticCurveTo(-46, -20, 0, -58);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -48);
  ctx.lineTo(0, 68);
  ctx.stroke();
  ctx.restore();

  // Animated pollinator sprite gliding across the upper chamber
  drawPollinatorSprite(width);

  // Sound-sensitive sentry patrol
  drawSentryPatrol();

  // Animated greenhouse conveyor belt(s)
  drawConveyorBelt(width, height, height - 92, state.beltOffset, 0);
  if (state.stage === 2) {
    drawConveyorBelt(width, height, height - 186, state.upperBeltOffset, 1);
  }

  // Conveyor noise ripples when running loud
  if (state.noiseLevel > 40) {
    drawConveyorNoiseRipples(width, height);
  }

  // Climate scanner gate overlay on belt
  const gateCenter = width / 2;
  const gateW = 110;
  const gateY = height - 132;
  const hasWarning = Boolean(state.warning);
  ctx.save();
  ctx.strokeStyle = hasWarning
    ? "rgba(235, 108, 86, 0.9)"
    : inZone
      ? "rgba(126, 200, 139, 0.65)"
      : "rgba(226, 180, 108, 0.65)";
  ctx.lineWidth = hasWarning ? 3 : 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(gateCenter - gateW / 2, gateY, gateW, 66);
  ctx.setLineDash([]);
  ctx.restore();

  // Collision / climate warning banner
  if (hasWarning) {
    const pulse = 0.72 + Math.sin(elapsed * 14) * 0.22;
    ctx.save();
    ctx.fillStyle = `rgba(184, 62, 46, ${pulse})`;
    ctx.beginPath();
    ctx.roundRect(width / 2 - 210, 16, 420, 34, 17);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 214, 198, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff7f2";
    ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(state.warning, width / 2, 33);
    ctx.restore();
  }

  // Level 1 guided tutorial room card
  if (state.stage === 1 && state.running) {
    drawTutorialCard();
  }

  // Conveyor noise & alert gauge
  drawNoiseGauge(width);

  // Spore contamination haze & gauge
  if (state.sporeLevel > 25) {
    drawSporeEffects(width, height);
  }
  drawSporeGauge(width);

  // Bottom intensity meter bar with ideal zone highlight
  const barWidth = width - 160;
  const barX = 80;
  const barY = height - 34;
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.fillRect(barX, barY, barWidth, 10);

  const idealStartX = barX + (level.minIdeal / 100) * barWidth;
  const idealWidth = ((level.maxIdeal - level.minIdeal) / 100) * barWidth;
  ctx.fillStyle = "rgba(126, 200, 139, 0.6)";
  ctx.fillRect(idealStartX, barY, idealWidth, 10);

  const markerX = barX + (intensity / 100) * barWidth;
  ctx.fillStyle = inZone ? "#e8f5e6" : "#f2c179";
  ctx.beginPath();
  ctx.arc(markerX, barY + 5, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawSentryPatrol() {
  const { x, dir, alert } = state.sentry;
  const y = 78;
  const isAlert = alert > 0.35;

  ctx.save();
  ctx.translate(x, y);

  // Acoustic detection cone
  const coneColor = isAlert
    ? `rgba(235, 98, 76, ${0.18 + alert * 0.2})`
    : "rgba(226, 200, 150, 0.14)";
  ctx.fillStyle = coneColor;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(dir * 95 - 28, 120);
  ctx.lineTo(dir * 95 + 28, 120);
  ctx.closePath();
  ctx.fill();

  // Sound-wave pulse rings when alert
  if (isAlert) {
    const waveR = 16 + ((state.elapsed * 48) % 34);
    ctx.strokeStyle = `rgba(240, 120, 92, ${1 - waveR / 50})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, waveR, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Brass sentry lantern housing
  ctx.fillStyle = "#2c382f";
  ctx.strokeStyle = isAlert ? "#e66a54" : "#b78d4a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -10, 28, 20, 6);
  ctx.fill();
  ctx.stroke();

  // Glowing eye/sensor lens
  ctx.fillStyle = isAlert ? "#ff7b61" : "#e2c896";
  ctx.beginPath();
  ctx.arc(dir * 5, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawConveyorNoiseRipples(width, height) {
  const beltY = height - 79;
  const strength = Math.min(1, (state.noiseLevel - 40) / 60);
  const r = 16 + ((state.elapsed * 52) % 36);
  const alpha = (1 - r / 52) * (0.35 + strength * 0.45);
  const color = state.noiseLevel > 58 ? `235, 102, 76` : `226, 200, 150`;

  [61, width - 61].forEach((rx) => {
    ctx.save();
    ctx.strokeStyle = `rgba(${color}, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, beltY, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

function drawNoiseGauge(width) {
  const w = 156;
  const h = 44;
  const x = width - w - 18;
  const y = 16;
  const isLoud = state.noiseLevel > 58;

  ctx.save();
  ctx.fillStyle = "rgba(22, 38, 28, 0.84)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = isLoud ? "#e66a54" : "#b78d4a";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isLoud ? "#ff9f8e" : "#e2c896";
  ctx.font = "bold 10px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(isLoud ? "NOISE • ALERT" : "NOISE LEVEL", x + 10, y + 7);

  ctx.textAlign = "right";
  ctx.fillText(`${state.noiseLevel}%`, x + w - 10, y + 7);

  const barX = x + 10;
  const barY = y + 25;
  const barW = w - 20;
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 8, 4);
  ctx.fill();

  const fillW = (state.noiseLevel / 100) * barW;
  ctx.fillStyle = isLoud ? "#e66a54" : state.noiseLevel > 40 ? "#e2b262" : "#7ec88b";
  ctx.beginPath();
  ctx.roundRect(barX, barY, fillW, 8, 4);
  ctx.fill();

  ctx.restore();
}

function drawSporeEffects(width, height) {
  const intensity = Math.min(1, (state.sporeLevel - 25) / 75);
  ctx.save();

  // Translucent misty spore haze
  const haze = ctx.createRadialGradient(
    width / 2,
    height * 0.55,
    40,
    width / 2,
    height * 0.55,
    width * 0.65
  );
  haze.addColorStop(0, `rgba(148, 112, 178, ${intensity * 0.14})`);
  haze.addColorStop(1, `rgba(92, 68, 128, ${intensity * 0.34})`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);

  // Floating glowing spore motes
  const count = Math.floor(8 + intensity * 18);
  for (let i = 0; i < count; i++) {
    const sx = (i * 97 + state.elapsed * (18 + (i % 5) * 6)) % width;
    const sy = 50 + ((i * 53 + Math.sin(state.elapsed * 1.6 + i) * 32) % (height - 110));
    ctx.fillStyle = `rgba(198, 166, 224, ${0.28 + intensity * 0.45})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSporeGauge(width) {
  const w = 156;
  const h = 44;
  const x = width - w - 18;
  const y = 68;
  const level = Math.round(state.sporeLevel);
  const isHigh = level > 75;

  ctx.save();
  ctx.fillStyle = "rgba(22, 38, 28, 0.84)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = isHigh ? "#c58ee8" : "#8f7ca6";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isHigh ? "#e2c2f7" : "#c8b6db";
  ctx.font = "bold 10px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(isHigh ? "SPORES • CRITICAL" : "SPORES", x + 10, y + 7);

  ctx.textAlign = "right";
  ctx.fillText(`${level}%`, x + w - 10, y + 7);

  const barX = x + 10;
  const barY = y + 25;
  const barW = w - 20;
  ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 8, 4);
  ctx.fill();

  const fillW = (level / 100) * barW;
  ctx.fillStyle = isHigh ? "#c97be8" : level > 40 ? "#a57fc4" : "#7ec8a6";
  ctx.beginPath();
  ctx.roundRect(barX, barY, fillW, 8, 4);
  ctx.fill();

  ctx.restore();
}

function drawTutorialCard() {
  const x = 18;
  const y = 16;
  const w = 290;
  const h = 62;

  ctx.save();
  ctx.fillStyle = "rgba(22, 38, 28, 0.84)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = state.tutorialDone ? "#7ec88b" : "#b78d4a";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = state.tutorialDone ? "#a8e6b4" : "#e2c896";
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    state.tutorialDone ? "TUTORIAL COMPLETE" : `TUTORIAL • STEP ${state.tutorialStep + 1} OF 3`,
    x + 12,
    y + 10
  );

  ctx.fillStyle = "#f2f6ef";
  ctx.font = "12px system-ui, -apple-system, sans-serif";
  let text = "All set! Keep specimens thriving or try Level 2.";
  if (state.tutorialStep === 0) {
    text = "Keep the dial inside the green zone (30–70%).";
  } else if (state.tutorialStep === 1) {
    text = `Preserve 3 specimens (${Math.min(state.score, 3)}/3).`;
  } else if (state.tutorialStep === 2) {
    text = "Click a Speed button (0.5×–2×) to test pace.";
  }
  ctx.fillText(text, x + 12, y + 32);
  ctx.restore();
}

function formatTime(seconds) {
  const total = Math.floor(seconds);
  const mins = String(Math.floor(total / 60)).padStart(2, "0");
  const secs = String(total % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function updateUI() {
  const roundedIntensity = Math.round(state.intensity);
  valueLabel.textContent = roundedIntensity;
  specimenStatus.textContent = getStatusMessage(roundedIntensity);
  hudStability.textContent = `${Math.round(state.stability)}%`;
  hudScore.textContent = state.score;
  hudTimer.textContent = formatTime(state.elapsed);
  hudStage.textContent = state.stage;
  const hasAlert = Boolean(state.warning);
  hudWarning.textContent = hasAlert ? "WARN" : "OK";
  hudWarningCard.classList.toggle("is-alert", hasAlert);
  drawGameScreen();
}

function gameLoop(timestamp) {
  if (!state.running) return;
  const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0);
  state.lastTime = timestamp;

  updateEngine(dt * state.speed);
  updateUI();

  if (state.running) {
    state.rafId = requestAnimationFrame(gameLoop);
  }
}

function startLoop() {
  if (state.rafId) cancelAnimationFrame(state.rafId);
  if (state.stability <= 0) {
    state.stability = 100;
    state.score = 0;
    state.scoreTimer = 0;
    state.intensity = 50;
    dial.value = "50";
  }
  state.running = true;
  state.lastTime = performance.now();
  overlay.classList.add("is-hidden");
  state.rafId = requestAnimationFrame(gameLoop);
}

function stopLoop() {
  state.running = false;
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
}

function showMenuView(view) {
  menuMain.classList.toggle("is-hidden", view !== "main");
  menuLevels.classList.toggle("is-hidden", view !== "levels");
  menuInstructions.classList.toggle("is-hidden", view !== "instructions");
  menuWin.classList.toggle("is-hidden", view !== "win");
  menuLose.classList.toggle("is-hidden", view !== "lose");
}

function triggerEndState(outcome) {
  stopLoop();
  pauseBtn.textContent = "Pause";
  if (outcome === "win") {
    winSummary.textContent = `Preserved ${state.score} specimens in ${formatTime(state.elapsed)} across all chambers.`;
    showMenuView("win");
  } else {
    loseSummary.textContent = `Reached ${state.score} specimens in ${formatTime(state.elapsed)} before stability collapsed.`;
    showMenuView("lose");
  }
  overlay.classList.remove("is-hidden");
}

function resetGameState(openMenu = true) {
  stopLoop();
  state.intensity = 50;
  state.stability = 100;
  state.score = 0;
  state.scoreTimer = 0;
  state.penaltyTimer = 0;
  state.stage = 1;
  state.speed = 1;
  state.elapsed = 0;
  state.beltOffset = 0;
  state.upperBeltOffset = 0;
  state.specimens = [];
  state.spawnTimer = 0;
  state.spriteFrame = 0;
  state.warning = null;
  state.warningTimer = 0;
  state.tutorialStep = 0;
  state.tutorialHoldTime = 0;
  state.tutorialDone = false;
  state.speedChanged = false;
  state.noiseLevel = 0;
  state.sporeLevel = 0;
  state.sentry = { x: 140, dir: 1, alert: 0 };
  dial.value = "50";
  pauseBtn.textContent = "Pause";
  levelCards.forEach((c) => c.classList.toggle("is-selected", c.dataset.level === "1"));
  speedButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.speed === "1"));
  if (openMenu) {
    openMainMenu();
  }
  updateUI();
}

function openMainMenu() {
  stopLoop();
  showMenuView("main");
  overlay.classList.remove("is-hidden");
}

dial.addEventListener("input", () => {
  state.intensity = Number(dial.value);
  updateUI();
});

startBtn.addEventListener("click", startLoop);
levelsBtn.addEventListener("click", () => showMenuView("levels"));
instructionsBtn.addEventListener("click", () => showMenuView("instructions"));
levelsBackBtn.addEventListener("click", () => showMenuView("main"));
instructionsBackBtn.addEventListener("click", () => showMenuView("main"));
menuBtn.addEventListener("click", openMainMenu);

levelCards.forEach((card) => {
  card.addEventListener("click", () => {
    const level = Number(card.dataset.level);
    state.stage = level;
    state.specimens = [];
    state.warning = null;
    state.warningTimer = 0;
    state.sporeLevel = 0;
    levelCards.forEach((c) => c.classList.toggle("is-selected", c === card));
    updateUI();
  });
});

speedButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    state.speed = Number(btn.dataset.speed);
    state.speedChanged = true;
    speedButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
  });
});

pauseBtn.addEventListener("click", () => {
  if (!overlay.classList.contains("is-hidden")) return;
  if (state.running) {
    stopLoop();
    pauseBtn.textContent = "Resume";
  } else {
    startLoop();
    pauseBtn.textContent = "Pause";
  }
});

winRestartBtn.addEventListener("click", () => {
  resetGameState(false);
  startLoop();
});
winMenuBtn.addEventListener("click", () => resetGameState(true));
loseRestartBtn.addEventListener("click", () => {
  resetGameState(false);
  startLoop();
});
loseMenuBtn.addEventListener("click", () => resetGameState(true));

resetBtn.addEventListener("click", () => resetGameState(true));

initParticles();
updateUI();
