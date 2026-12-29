// game.js — Main loop, AI opponent, HUD, minimap, and offline Scoreboard

(function () {
  "use strict";

  const SCOREBOARD_KEY = "sahil_rallisi_scores_v1";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const minimapCanvas = document.getElementById("minimap-canvas");
  const minimapCtx = minimapCanvas.getContext("2d");

  // UI Elements
  const menuScreen = document.getElementById("menu-screen");
  const hud = document.getElementById("hud");
  const pauseScreen = document.getElementById("pause-screen");
  const finishScreen = document.getElementById("finish-screen");
  const scoreboardScreen = document.getElementById("scoreboard-screen");
  const countdownOverlay = document.getElementById("countdown-overlay");
  const countdownText = document.getElementById("countdown-text");

  const cardRed = document.getElementById("card-red");
  const cardBlue = document.getElementById("card-blue");
  const playerNameInput = document.getElementById("player-name-input");

  const hudPosition = document.getElementById("hud-position");
  const hudTimer = document.getElementById("hud-timer");
  const hudSpeed = document.getElementById("hud-speed");
  const hudRpmFill = document.getElementById("hud-rpm-fill");
  const hudProgressPct = document.getElementById("hud-progress-pct");
  const progressFill = document.getElementById("progress-fill");
  const progressPlayerDot = document.getElementById("progress-player-dot");
  const progressAiDot = document.getElementById("progress-ai-dot");
  const surfaceBadge = document.getElementById("surface-badge");
  const surfaceName = document.getElementById("surface-name");

  const sound = new SoundManager();
  const track = new RallyTrack();

  let selectedCarType = "red";
  let gameState = "menu"; // "menu" | "countdown" | "racing" | "paused" | "finished"
  let playerCar = null;
  let aiCar = null;
  let particles = [];
  let raceTime = 0;
  let countdownTimer = 0;
  let lastCountdownNum = 4;
  let lastTime = performance.now();

  let camX = 0;
  let camY = 0;

  // Input state
  const keys = {};
  const touchState = { left: false, right: false, gas: false, brake: false };

  function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  // Keyboard Listeners
  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyP" || e.code === "Escape") {
      if (gameState === "racing") pauseGame();
      else if (gameState === "paused") resumeGame();
    } else if (e.code === "KeyR") {
      if (gameState === "racing" || gameState === "paused") startRace();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Touch support detection
  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
    document.getElementById("touch-controls").classList.remove("hidden");
  }

  function bindTouch(id, prop) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => { e.preventDefault(); touchState[prop] = true; };
    const off = (e) => { e.preventDefault(); touchState[prop] = false; };
    el.addEventListener("touchstart", on, { passive: false });
    el.addEventListener("touchend", off, { passive: false });
    el.addEventListener("touchcancel", off, { passive: false });
  }
  bindTouch("touch-left-btn", "left");
  bindTouch("touch-right-btn", "right");
  bindTouch("touch-gas-btn", "gas");
  bindTouch("touch-brake-btn", "brake");

  // Car Selection UI
  function selectCar(type) {
    selectedCarType = type;
    cardRed.classList.toggle("selected", type === "red");
    cardBlue.classList.toggle("selected", type === "blue");
    cardRed.querySelector(".select-indicator").textContent = type === "red" ? "SEÇİLDİ ✓" : "SEÇ";
    cardBlue.querySelector(".select-indicator").textContent = type === "blue" ? "SEÇİLDİ ✓" : "SEÇ";
  }
  cardRed.addEventListener("click", () => selectCar("red"));
  cardBlue.addEventListener("click", () => selectCar("blue"));

  // Animated Car Previews in Menu
  const previewRedCtx = document.getElementById("preview-red").getContext("2d");
  const previewBlueCtx = document.getElementById("preview-blue").getContext("2d");

  function renderCarPreviews(tSec) {
    if (gameState !== "menu") return;
    for (const [pCtx, type] of [[previewRedCtx, "red"], [previewBlueCtx, "blue"]]) {
      const w = pCtx.canvas.width;
      const h = pCtx.canvas.height;
      pCtx.clearRect(0, 0, w, h);
      pCtx.save();
      pCtx.translate(w / 2, h / 2);
      pCtx.scale(2.55, 2.55);
      pCtx.rotate(Math.sin(tSec * 1.4) * 0.08);
      drawCarSprite(pCtx, type, false, Math.sin(tSec * 2) * 0.2);
      pCtx.restore();
    }
  }

  // Scoreboard Persistence (Offline localStorage)
  function loadScores() {
    try {
      const raw = localStorage.getItem(SCOREBOARD_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveScore(entry) {
    const scores = loadScores();
    scores.push(entry);
    scores.sort((a, b) => a.time - b.time);
    const trimmed = scores.slice(0, 20);
    try {
      localStorage.setItem(SCOREBOARD_KEY, JSON.stringify(trimmed));
    } catch (_) {}
    return trimmed;
  }

  function clearScores() {
    try {
      localStorage.removeItem(SCOREBOARD_KEY);
    } catch (_) {}
    renderScoreboard(document.getElementById("finish-scoreboard-list"));
    renderScoreboard(document.getElementById("menu-scoreboard-list"));
  }

  function formatTime(sec) {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const cs = Math.floor((sec - Math.floor(sec)) * 100);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  }

  function renderScoreboard(container) {
    const scores = loadScores();
    if (!scores.length) {
      container.innerHTML = `<div class="empty-scores">Henüz kaydedilmiş yarış skoru yok. İlk yarışı tamamla!</div>`;
      return;
    }

    let html = `
      <div class="score-row score-head">
        <div>#</div>
        <div>Yarışçı</div>
        <div>Araba</div>
        <div>Süre</div>
        <div>Sonuç</div>
      </div>
    `;

    scores.forEach((s, idx) => {
      const carLabel = s.car === "red" ? "Kırmızı Şimşek" : "Mavi Efsane";
      const pillCls = s.car === "red" ? "pill-red" : "pill-blue";
      const resCls = s.won ? "score-win" : "score-lose";
      const resTxt = s.won ? "1. Kazandı" : "2. Oldu";
      html += `
        <div class="score-row">
          <div class="score-rank">${idx + 1}</div>
          <div>${escapeHtml(s.name)}</div>
          <div><span class="score-car-pill ${pillCls}">${carLabel}</span></div>
          <div>${formatTime(s.time)}</div>
          <div class="${resCls}">${resTxt}</div>
        </div>
      `;
    });
    container.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Race Lifecycle
  function startRace() {
    sound.ensureResume();
    sound.stopEngine();

    const startPt = track.points[2];
    const startAngle = Math.atan2(startPt.ty, startPt.tx);

    const playerCarType = selectedCarType;
    const aiCarType = selectedCarType === "red" ? "blue" : "red";

    // Side-by-side grid start
    playerCar = new Car({
      id: "player",
      type: playerCarType,
      isAI: false,
      x: startPt.x - startPt.nx * 44,
      y: startPt.y - startPt.ny * 44,
      angle: startAngle
    });

    aiCar = new Car({
      id: "ai",
      type: aiCarType,
      isAI: true,
      x: startPt.x + startPt.nx * 44,
      y: startPt.y + startPt.ny * 44,
      angle: startAngle
    });

    // Update progress dot colors to match chosen cars
    progressPlayerDot.style.background = playerCarType === "red" ? "#ff3b30" : "#3b82f6";
    progressAiDot.style.background = aiCarType === "red" ? "#ff3b30" : "#3b82f6";

    particles = [];
    raceTime = 0;
    countdownTimer = 3.2;
    lastCountdownNum = 4;

    camX = playerCar.x;
    camY = playerCar.y;

    menuScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    finishScreen.classList.add("hidden");
    scoreboardScreen.classList.add("hidden");
    hud.classList.remove("hidden");
    countdownOverlay.classList.remove("hidden");

    gameState = "countdown";
  }

  function pauseGame() {
    if (gameState !== "racing") return;
    gameState = "paused";
    sound.stopEngine();
    pauseScreen.classList.remove("hidden");
  }

  function resumeGame() {
    if (gameState !== "paused") return;
    pauseScreen.classList.add("hidden");
    gameState = "racing";
  }

  function backToMenu() {
    sound.stopEngine();
    hud.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    finishScreen.classList.add("hidden");
    countdownOverlay.classList.add("hidden");
    menuScreen.classList.remove("hidden");
    gameState = "menu";
  }

  // Player Input Reader
  function getPlayerInput() {
    const throttle = (keys["KeyW"] || keys["ArrowUp"] || touchState.gas) ? 1 : 0;
    const brake = (keys["KeyS"] || keys["ArrowDown"] || touchState.brake) ? 1 : 0;
    let steer = 0;
    if (keys["KeyA"] || keys["ArrowLeft"] || touchState.left) steer -= 1;
    if (keys["KeyD"] || keys["ArrowRight"] || touchState.right) steer += 1;
    const handbrake = !!keys["Space"];
    return { throttle, brake, steer, handbrake };
  }

  // AI Driver Logic (uses identical car physics & specs)
  function getAIInput(car, opponent, dt) {
    const lookIdx = Math.min(track.points.length - 1, car.nearestIndex + 9);
    const farIdx = Math.min(track.points.length - 1, car.nearestIndex + 17);
    const targetPt = track.points[lookIdx];
    const farPt = track.points[farIdx];

    // Slight racing line offset + overtake avoidance if close behind opponent
    let laneOffset = 18;
    const dxOpp = opponent.x - car.x;
    const dyOpp = opponent.y - car.y;
    const distOpp = Math.hypot(dxOpp, dyOpp);
    if (distOpp < 95) {
      const oppLocalLat = dxOpp * (-targetPt.ty) + dyOpp * targetPt.tx;
      laneOffset = oppLocalLat > 0 ? -42 : 42;
    }

    const tx = targetPt.x + targetPt.nx * laneOffset;
    const ty = targetPt.y + targetPt.ny * laneOffset;

    const desiredAngle = Math.atan2(ty - car.y, tx - car.x);
    let angleDiff = desiredAngle - car.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.2));

    // Check upcoming corner sharpness
    const curPt = track.points[car.nearestIndex];
    const cornerDot = curPt.tx * farPt.tx + curPt.ty * farPt.ty;
    let throttle = 1.0;
    let brake = 0;

    if (cornerDot < 0.82 && car.speed > 430) {
      throttle = 0.55;
      if (cornerDot < 0.65 && car.speed > 510) {
        throttle = 0;
        brake = 0.45;
      }
    }

    // Gentle competitive pacing so races stay exciting
    const distDiff = opponent.progressDist - car.progressDist;
    if (distDiff < -450) {
      throttle *= 0.93;
    }

    return { throttle, brake, steer, handbrake: false };
  }

  function resolveCarCollision(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = CAR_SPECS.radius * 2;
    const d2 = dx * dx + dy * dy;
    if (d2 < minDist * minDist && d2 > 0.001) {
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const overlap = (minDist - d) * 0.5;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const relNormal = rvx * nx + rvy * ny;
      if (relNormal < 0) {
        const impulse = -relNormal * 0.75;
        a.vx -= nx * impulse;
        a.vy -= ny * impulse;
        b.vx += nx * impulse;
        b.vy += ny * impulse;
      }
    }
  }

  function checkFinish() {
    if (!playerCar.finished && playerCar.progressDist >= track.finishDist) {
      playerCar.finished = true;
      playerCar.finishTime = raceTime;
      finishRace();
    }
    if (!aiCar.finished && aiCar.progressDist >= track.finishDist) {
      aiCar.finished = true;
      aiCar.finishTime = raceTime;
    }
  }

  function finishRace() {
    gameState = "finished";
    const playerWon = !aiCar.finished || playerCar.finishTime <= aiCar.finishTime;
    sound.playFinish(playerWon);

    // Estimate AI finish time if AI hasn't crossed yet
    let aiTime = aiCar.finishTime;
    if (aiTime === null) {
      const remDist = Math.max(20, track.finishDist - aiCar.progressDist);
      const estSpeed = Math.max(320, aiCar.speed);
      aiTime = raceTime + remDist / estSpeed;
    }

    const name = (playerNameInput.value || "Sürücü").trim() || "Sürücü";
    saveScore({
      name,
      car: playerCar.type,
      time: playerCar.finishTime,
      won: playerWon,
      date: new Date().toLocaleDateString("tr-TR")
    });

    const banner = document.getElementById("finish-banner");
    if (playerWon) {
      banner.textContent = "🏆 SAHİLE İLK SEN ULAŞTIN!";
      banner.style.background = "rgba(74, 222, 128, 0.16)";
      banner.style.color = "#4ade80";
    } else {
      banner.textContent = "🌊 YAPAY ZEKÂ SAHİLE ÖNCE ULAŞTI!";
      banner.style.background = "rgba(248, 113, 113, 0.16)";
      banner.style.color = "#f87171";
    }

    document.getElementById("res-player-time").textContent = formatTime(playerCar.finishTime);
    document.getElementById("res-ai-time").textContent = formatTime(aiTime);
    const gap = playerCar.finishTime - aiTime;
    document.getElementById("res-gap").textContent = `${gap <= 0 ? "" : "+"}${gap.toFixed(2)} sn`;
    document.getElementById("res-top-speed").textContent = `${playerCar.topSpeedKmh} km/s`;

    renderScoreboard(document.getElementById("finish-scoreboard-list"));
    finishScreen.classList.remove("hidden");
  }

  function updateHUD() {
    const pos = playerCar.progressDist >= aiCar.progressDist ? 1 : 2;
    hudPosition.innerHTML = `${pos}. <span class="hud-sub">/ 2</span>`;
    hudTimer.textContent = formatTime(raceTime);

    const kmh = Math.round((playerCar.speed / CAR_SPECS.maxSpeed) * 240);
    hudSpeed.textContent = kmh;
    hudRpmFill.style.width = `${Math.min(100, (kmh / 240) * 100)}%`;

    const pPct = Math.min(100, Math.max(0, (playerCar.progressDist / track.finishDist) * 100));
    const aPct = Math.min(100, Math.max(0, (aiCar.progressDist / track.finishDist) * 100));
    hudProgressPct.textContent = `${Math.floor(pPct)}%`;
    progressFill.style.width = `${pPct}%`;
    progressPlayerDot.style.left = `${pPct}%`;
    progressAiDot.style.left = `${aPct}%`;

    // Surface badge
    surfaceBadge.className = `surface-badge ${playerCar.surfaceProps.badgeClass}`;
    surfaceName.textContent = playerCar.surfaceProps.label;
  }

  function drawMinimap() {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    minimapCtx.clearRect(0, 0, w, h);

    const pts = track.points;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < pts.length; i += 6) {
      if (pts[i].x < minX) minX = pts[i].x;
      if (pts[i].x > maxX) maxX = pts[i].x;
      if (pts[i].y < minY) minY = pts[i].y;
      if (pts[i].y > maxY) maxY = pts[i].y;
    }
    const pad = 14;
    const scale = Math.min((w - pad * 2) / (maxX - minX || 1), (h - pad * 2) / (maxY - minY || 1));
    const offX = (w - (maxX - minX) * scale) / 2 - minX * scale;
    const offY = (h - (maxY - minY) * scale) / 2 - minY * scale;

    minimapCtx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    minimapCtx.lineWidth = 4;
    minimapCtx.lineCap = "round";
    minimapCtx.beginPath();
    for (let i = 0; i < pts.length; i += 4) {
      const mx = pts[i].x * scale + offX;
      const my = pts[i].y * scale + offY;
      if (i === 0) minimapCtx.moveTo(mx, my);
      else minimapCtx.lineTo(mx, my);
    }
    minimapCtx.stroke();

    // Beach finish marker
    const fin = pts[track.finishIndex];
    minimapCtx.fillStyle = "#fbbf24";
    minimapCtx.beginPath();
    minimapCtx.arc(fin.x * scale + offX, fin.y * scale + offY, 4.5, 0, Math.PI * 2);
    minimapCtx.fill();

    // AI dot
    minimapCtx.fillStyle = aiCar.type === "red" ? "#ff3b30" : "#3b82f6";
    minimapCtx.beginPath();
    minimapCtx.arc(aiCar.x * scale + offX, aiCar.y * scale + offY, 4, 0, Math.PI * 2);
    minimapCtx.fill();

    // Player dot
    minimapCtx.fillStyle = playerCar.type === "red" ? "#ff3b30" : "#3b82f6";
    minimapCtx.strokeStyle = "#ffffff";
    minimapCtx.lineWidth = 1.5;
    minimapCtx.beginPath();
    minimapCtx.arc(playerCar.x * scale + offX, playerCar.y * scale + offY, 5, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.stroke();
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 8 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function drawParticles() {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Main Game Loop
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const tSec = now / 1000;

    if (gameState === "menu") {
      renderCarPreviews(tSec);
    } else if (gameState === "countdown") {
      countdownTimer -= dt;
      const num = Math.ceil(countdownTimer);
      if (num !== lastCountdownNum && num >= 1 && num <= 3) {
        lastCountdownNum = num;
        countdownText.textContent = String(num);
        countdownText.style.color = "#ffd166";
        sound.playCountdown(false);
      }
      if (countdownTimer <= 0.35 && lastCountdownNum !== 0) {
        lastCountdownNum = 0;
        countdownText.textContent = "BAŞLA!";
        countdownText.style.color = "#4ade80";
        sound.playCountdown(true);
      }
      if (countdownTimer <= 0) {
        countdownOverlay.classList.add("hidden");
        gameState = "racing";
      }
    } else if (gameState === "racing") {
      raceTime += dt;

      const pInput = getPlayerInput();
      const aInput = getAIInput(aiCar, playerCar, dt);

      playerCar.updatePhysics(dt, pInput, track, particles);
      aiCar.updatePhysics(dt, aInput, track, particles);

      resolveCarCollision(playerCar, aiCar);
      updateParticles(dt);
      checkFinish();

      sound.updateEngine(playerCar.speed / CAR_SPECS.maxSpeed);

      // Smooth camera with look-ahead
      const targetCamX = playerCar.x + Math.cos(playerCar.angle) * Math.min(130, playerCar.speed * 0.22);
      const targetCamY = playerCar.y + Math.sin(playerCar.angle) * Math.min(130, playerCar.speed * 0.22);
      camX += (targetCamX - camX) * Math.min(1, dt * 7.5);
      camY += (targetCamY - camY) * Math.min(1, dt * 7.5);

      updateHUD();
      drawMinimap();
    }

    // Render world whenever active
    if (gameState !== "menu" && playerCar && aiCar) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.translate(canvas.width / 2 - camX, canvas.height / 2 - camY);

      track.draw(ctx, camX, camY, canvas.width, canvas.height, tSec);
      drawParticles();
      aiCar.draw(ctx);
      playerCar.draw(ctx);
      track.drawTrees(ctx, camX, camY, canvas.width, canvas.height);

      ctx.restore();
    }

    requestAnimationFrame(loop);
  }

  // Button Events
  document.getElementById("btn-start").addEventListener("click", startRace);
  document.getElementById("btn-play-again").addEventListener("click", startRace);
  document.getElementById("btn-pause-restart").addEventListener("click", startRace);
  document.getElementById("btn-restart-hud").addEventListener("click", startRace);
  document.getElementById("btn-pause").addEventListener("click", pauseGame);
  document.getElementById("btn-resume").addEventListener("click", resumeGame);
  document.getElementById("btn-pause-menu").addEventListener("click", backToMenu);
  document.getElementById("btn-finish-menu").addEventListener("click", backToMenu);

  document.getElementById("btn-mute").addEventListener("click", (e) => {
    const muted = sound.toggleMute();
    e.currentTarget.textContent = muted ? "🔇" : "🔊";
  });

  document.getElementById("btn-open-scoreboard").addEventListener("click", () => {
    renderScoreboard(document.getElementById("menu-scoreboard-list"));
    scoreboardScreen.classList.remove("hidden");
  });
  document.getElementById("btn-close-scoreboard").addEventListener("click", () => {
    scoreboardScreen.classList.add("hidden");
  });

  document.getElementById("btn-clear-scores-finish").addEventListener("click", clearScores);
  document.getElementById("btn-clear-scores-menu").addEventListener("click", clearScores);

  requestAnimationFrame(loop);
})();
