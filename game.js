const STORAGE_KEY = "xep_nhim_save_v3";
const LEVELS_PER_PAGE = 12;

const tileMap = Object.fromEntries(ALL_TILE_TYPES.map((t) => [t.id, t]));
const iconImage = (icon) => tileMap[icon]?.src || `assets/tiles/${icon}.png`;
const iconLabel = (icon) => tileMap[icon]?.label || icon;

const lobbyScreen = document.querySelector("#lobby-screen");
const stagesScreen = document.querySelector("#stages-screen");
const playScreen = document.querySelector("#play-screen");

const lobbyHighScoreEl = document.querySelector("#lobby-high-score");
const lobbyCompletedCountEl = document.querySelector("#lobby-completed-count");
const lobbyUnlockedLevelEl = document.querySelector("#lobby-unlocked-level");
const lobbyStartBtn = document.querySelector("#lobby-start-btn");
const lobbySoundToggleBtn = document.querySelector("#lobby-sound-toggle");

const stagesHighScoreEl = document.querySelector("#stages-high-score");
const stagesCurrentTierEl = document.querySelector("#stages-current-tier");
const stagesCurrentShapeEl = document.querySelector("#stages-current-shape");
const stagesBannerTitleEl = document.querySelector("#stages-banner-title");
const startCurrentBtn = document.querySelector("#start-current-btn");
const stagesSoundToggleBtn = document.querySelector("#stages-sound-toggle");
const tierTabsEl = document.querySelector("#tier-tabs");
const ladderGridEl = document.querySelector("#ladder-grid");
const pagerPrevBtn = document.querySelector("#pager-prev");
const pagerNextBtn = document.querySelector("#pager-next");
const pagerInfoEl = document.querySelector("#pager-info");
const lobbyToastEl = document.querySelector("#lobby-toast");

const boardElement = document.querySelector("#board");
const fxLayer = document.querySelector("#fx-layer");
const trayElement = document.querySelector("#tray");
const scoreElement = document.querySelector("#score");
const levelElement = document.querySelector("#level");
const difficultyBadge = document.querySelector("#difficulty-badge");
const shapeLabel = document.querySelector("#shape-label");
const remainingElement = document.querySelector("#remaining");
const progressElement = document.querySelector("#progress");
const trayHint = document.querySelector("#tray-hint");
const comboBadge = document.querySelector("#combo-badge");
const footerNote = document.querySelector("#footer-note");
const resultModal = document.querySelector("#result-modal");
const soundToggleBtn = document.querySelector("#sound-toggle");

const TIER_FILTERS = [
  { id: "all", label: "Tất cả", start: 1, end: Infinity },
  { id: "easy", label: "Dễ", start: 1, end: 3 },
  { id: "medium", label: "Trung bình", start: 4, end: 7 },
  { id: "hard", label: "Khó", start: 8, end: 13 },
  { id: "super-hard", label: "Siêu khó", start: 14, end: 24 },
  { id: "nightmare", label: "Ác mộng", start: 25, end: Infinity },
];

let board = [];
let tray = [];
let score = 0;
let levelStartScore = 0;
let level = 1;
let highestUnlocked = 1;
let bestLevel = 1;
let highScore = 0;
let completedLevels = new Set();
let attemptedLevels = new Set();
let activeTierId = "all";
let ladderPage = 0;
let lobbyToastTimer = null;

let trayLimit = 7;
let undoCount = 8;
let hintCount = 3;
let shuffleCount = 1;
let extraCount = 1;
let combo = 0;
let totalTilesInRound = 18;
let currentConfig = null;
let boardBounds = null;
let hintedTileId = null;
let history = [];
let soundEnabled = true;
let audioCtx = null;
let gameEnded = false;
let currentScreen = "lobby";

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Number.isInteger(saved.level) && saved.level >= 1) level = saved.level;
      if (Number.isInteger(saved.highestUnlocked) && saved.highestUnlocked >= 1) {
        highestUnlocked = saved.highestUnlocked;
      }
      if (Number.isInteger(saved.bestLevel) && saved.bestLevel >= 1) bestLevel = saved.bestLevel;
      if (Number.isInteger(saved.score) && saved.score >= 0) score = saved.score;
      if (Number.isInteger(saved.highScore) && saved.highScore >= 0) highScore = saved.highScore;
      if (Array.isArray(saved.completedLevels)) {
        completedLevels = new Set(saved.completedLevels.filter((n) => Number.isInteger(n) && n >= 1));
      }
      if (Array.isArray(saved.attemptedLevels)) {
        attemptedLevels = new Set(saved.attemptedLevels.filter((n) => Number.isInteger(n) && n >= 1));
      }
      if (typeof saved.soundEnabled === "boolean") soundEnabled = saved.soundEnabled;
    }
  } catch {
    // Ignore malformed localStorage
  }
}

function saveProgress() {
  bestLevel = Math.max(bestLevel, highestUnlocked, level);
  highScore = Math.max(highScore, score);
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        level,
        highestUnlocked,
        bestLevel,
        score,
        highScore,
        completedLevels: [...completedLevels],
        attemptedLevels: [...attemptedLevels],
        soundEnabled,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

function ensureAudio() {
  if (!soundEnabled) return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.08, type = "sine", volume = 0.09, delay = 0) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function haptic(pattern) {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

const sfx = {
  pick: () => {
    playTone(520, 0.06, "triangle", 0.08);
    haptic(8);
  },
  match: (comboNum) => {
    const base = 523.25 + Math.min(comboNum, 6) * 45;
    playTone(base, 0.09, "sine", 0.1, 0);
    playTone(base * 1.25, 0.11, "sine", 0.1, 0.055);
    playTone(base * 1.5, 0.16, "triangle", 0.1, 0.11);
    haptic([14, 24, 18]);
  },
  tool: () => {
    playTone(620, 0.07, "sine", 0.07, 0);
    playTone(840, 0.09, "sine", 0.07, 0.05);
    haptic(10);
  },
  win: () => {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) =>
      playTone(f, 0.18, "triangle", 0.1, idx * 0.08)
    );
    haptic([25, 40, 25, 40, 45]);
  },
  lose: () => {
    [340, 280, 220].forEach((f, idx) =>
      playTone(f, 0.16, "sawtooth", 0.05, idx * 0.1)
    );
    haptic(40);
  },
};

function syncSoundButtons() {
  const icon = soundEnabled ? "🔊" : "🔇";
  [soundToggleBtn, lobbySoundToggleBtn, stagesSoundToggleBtn].forEach((btn) => {
    if (!btn) return;
    btn.textContent = icon;
    btn.classList.toggle("muted", !soundEnabled);
  });
}

function showLobbyToast(message) {
  lobbyToastEl.textContent = message;
  lobbyToastEl.classList.remove("hidden");
  clearTimeout(lobbyToastTimer);
  lobbyToastTimer = setTimeout(() => {
    lobbyToastEl.classList.add("hidden");
  }, 2400);
}

function getLevelState(lvl) {
  if (completedLevels.has(lvl)) return "done";
  if (lvl === highestUnlocked) return "current";
  if (attemptedLevels.has(lvl) || lvl < highestUnlocked) return "attempted";
  return "locked";
}

function renderLobby() {
  syncSoundButtons();
  lobbyHighScoreEl.textContent = highScore;
  lobbyCompletedCountEl.textContent = `${completedLevels.size} màn`;
  lobbyUnlockedLevelEl.textContent = `Màn ${highestUnlocked}`;
  lobbyStartBtn.textContent =
    completedLevels.size === 0 && attemptedLevels.size === 0
      ? "▶ Bắt đầu"
      : `▶ Bắt đầu (Màn ${highestUnlocked})`;
}

function renderStages() {
  syncSoundButtons();
  const focusLevel = highestUnlocked;
  const focusConfig = getLevelConfig(focusLevel);
  const heroRevealed = completedLevels.has(focusLevel) || attemptedLevels.has(focusLevel);

  stagesHighScoreEl.textContent = highScore;
  stagesCurrentTierEl.textContent = focusConfig.label;
  stagesCurrentTierEl.className = `hero-chip ${focusConfig.key}`;
  stagesCurrentShapeEl.textContent = heroRevealed
    ? `${focusConfig.shape.emoji} ${focusConfig.shape.name}`
    : "❓ Hình bí ẩn";
  stagesBannerTitleEl.textContent = `Màn ${focusLevel} đang sẵn sàng`;
  startCurrentBtn.textContent = `▶ Chơi Màn ${focusLevel}`;

  // Render tier filter tabs
  tierTabsEl.replaceChildren();
  for (const tab of TIER_FILTERS) {
    const tierLocked = tab.start > highestUnlocked;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tier-tab${tab.id === activeTierId ? " active" : ""}`;
    btn.textContent = tierLocked ? `🔒 ${tab.label}` : tab.label;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(tab.id === activeTierId));
    btn.addEventListener("click", () => {
      activeTierId = tab.id;
      ladderPage = 0;
      renderStages();
    });
    tierTabsEl.append(btn);
  }

  // Compute level numbers for active tier & page
  const activeFilter = TIER_FILTERS.find((t) => t.id === activeTierId) || TIER_FILTERS[0];
  const startLvl = activeFilter.start + ladderPage * LEVELS_PER_PAGE;
  const maxLvlInPage =
    activeFilter.end === Infinity
      ? startLvl + LEVELS_PER_PAGE - 1
      : Math.min(activeFilter.end, startLvl + LEVELS_PER_PAGE - 1);

  ladderGridEl.replaceChildren();
  for (let lvl = startLvl; lvl <= maxLvlInPage; lvl++) {
    const cfg = getLevelConfig(lvl);
    const state = getLevelState(lvl);
    const isPlayable = state !== "locked";
    const isDiscovered = completedLevels.has(lvl) || attemptedLevels.has(lvl);

    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-node ${state}`;

    let statusIcon = "🔒";
    let statusText = "Chưa chơi";
    if (state === "done") {
      statusIcon = "✅";
      statusText = "Đã qua";
    } else if (state === "current") {
      statusIcon = "▶";
      statusText = "Đang mở";
    } else if (state === "attempted") {
      statusIcon = "🕒";
      statusText = "Đã thử";
    }

    card.setAttribute(
      "aria-label",
      isDiscovered
        ? `Màn ${lvl}, ${cfg.shape.name}, ${cfg.label}, ${statusText}`
        : `Màn ${lvl}, ${statusText}`
    );

    const centerContent = isDiscovered
      ? `
        <div class="node-shape">${cfg.shape.emoji}</div>
        <div class="node-shape-name">${cfg.shape.name}</div>
        <span class="node-tier ${cfg.key}">${cfg.label}</span>
      `
      : `
        <div class="node-mystery">?</div>
        <div class="node-shape-name">${state === "current" ? "Hình bí ẩn" : "Chưa mở"}</div>
        <span class="node-tier ${state === "current" ? cfg.key : "mystery"}">${
          state === "current" ? cfg.label : "Bí ẩn"
        }</span>
      `;

    card.innerHTML = `
      <div class="node-top">
        <span class="node-num">Màn ${lvl}</span>
        <span class="node-status">${statusIcon}</span>
      </div>
      ${centerContent}
      <span class="node-state-label">${statusText}</span>
    `;

    card.addEventListener("click", () => {
      if (!isPlayable) {
        sfx.lose();
        showLobbyToast(`Vượt qua Màn ${highestUnlocked} để mở khóa màn tiếp theo!`);
        return;
      }
      sfx.tool();
      enterLevel(lvl);
    });

    ladderGridEl.append(card);
  }

  const maxPreviewPage =
    activeFilter.end === Infinity
      ? Math.max(0, Math.floor((highestUnlocked - activeFilter.start) / LEVELS_PER_PAGE) + 1)
      : Math.floor((activeFilter.end - activeFilter.start) / LEVELS_PER_PAGE);

  pagerPrevBtn.disabled = ladderPage === 0;
  pagerNextBtn.disabled =
    ladderPage >= maxPreviewPage ||
    (activeFilter.end !== Infinity && maxLvlInPage >= activeFilter.end);
  pagerInfoEl.textContent = `Màn ${startLvl} – ${maxLvlInPage}`;
}

function showLobby() {
  currentScreen = "lobby";
  resultModal.classList.add("hidden");
  playScreen.classList.add("hidden");
  stagesScreen.classList.add("hidden");
  lobbyScreen.classList.remove("hidden");
  renderLobby();
}

function showStages() {
  currentScreen = "stages";
  resultModal.classList.add("hidden");
  playScreen.classList.add("hidden");
  lobbyScreen.classList.add("hidden");
  stagesScreen.classList.remove("hidden");
  if (activeTierId === "all") {
    ladderPage = Math.floor((highestUnlocked - 1) / LEVELS_PER_PAGE);
  }
  renderStages();
}

function enterLevel(targetLevel) {
  level = Math.max(1, Math.floor(targetLevel));
  currentScreen = "play";
  lobbyScreen.classList.add("hidden");
  stagesScreen.classList.add("hidden");
  playScreen.classList.remove("hidden");
  startRound(true);
  requestAnimationFrame(() => {
    if (currentScreen === "play" && board.length > 0) render();
  });
}

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function isBlocked(tile) {
  return board.some((other) => other.layer > tile.layer && overlapXY(other, tile));
}

function computeBoardBounds(tiles) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxLayer = 0;
  for (const t of tiles) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
    if (t.layer > maxLayer) maxLayer = t.layer;
  }
  return { minX, maxX, minY, maxY, maxLayer };
}

function getLayoutMetrics() {
  const w = boardElement.clientWidth || 360;
  const h = boardElement.clientHeight || 300;
  const bounds = boardBounds || { minX: 0, maxX: 5, minY: 0, maxY: 5, maxLayer: 2 };
  const spanX = bounds.maxX - bounds.minX + 1;
  const spanY = bounds.maxY - bounds.minY + 1;
  const layerLift = Math.max(1.8, Math.min(3.5, 16 / Math.max(2, bounds.maxLayer)));
  const topPad = bounds.maxLayer * layerLift + 6;
  const bottomPad = 8;
  const sidePad = 8;

  const availW = Math.max(120, w - sidePad * 2);
  const availH = Math.max(120, h - topPad - bottomPad);
  const cardRatio = 1.08;
  const tileW = Math.min(availW / spanX, availH / (spanY * cardRatio), 64);
  const tileH = tileW * cardRatio;

  const totalW = spanX * tileW;
  const totalH = spanY * tileH;
  const originX = (w - totalW) / 2 - bounds.minX * tileW;
  const originY = topPad + (availH - totalH) / 2 - bounds.minY * tileH;

  return { tileW, tileH, originX, originY, layerLift };
}

function showToast(text) {
  const el = document.createElement("div");
  el.className = "float-toast";
  el.textContent = text;
  fxLayer.append(el);
  setTimeout(() => el.remove(), 900);
}

function spawnConfetti() {
  const colors = ["#ff5252", "#ffd740", "#40c4ff", "#69f0ae", "#ff80ab", "#ffffff"];
  for (let i = 0; i < 36; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    fxLayer.append(piece);
    setTimeout(() => piece.remove(), 1800);
  }
}

function saveHistory() {
  history.push({
    board: board.map((tile) => ({ ...tile })),
    tray: [...tray],
    score,
    combo,
  });
  if (history.length > 10) history.shift();
}

function updateTools() {
  document.querySelector("#undo-count").textContent = undoCount;
  document.querySelector("#hint-count").textContent = hintCount;
  document.querySelector("#shuffle-count").textContent = shuffleCount;
  document.querySelector("#extra-count").textContent = extraCount;
  document.querySelector("#undo").disabled = gameEnded || undoCount <= 0 || history.length === 0;
  document.querySelector("#hint").disabled = gameEnded || hintCount <= 0 || board.length === 0;
  document.querySelector("#shuffle").disabled = gameEnded || shuffleCount <= 0 || board.length === 0;
  document.querySelector("#extra-slot").disabled = gameEnded || extraCount <= 0;
}

function updateHeaderStats() {
  levelElement.textContent = level;
  scoreElement.textContent = score;
  if (currentConfig) {
    difficultyBadge.textContent = currentConfig.label;
    difficultyBadge.className = `difficulty-badge ${currentConfig.key}`;
    shapeLabel.textContent = `${currentConfig.shape.emoji} ${currentConfig.shape.name}`;
  }
  syncSoundButtons();
  footerNote.textContent = `Đã qua ${completedLevels.size} màn • Kỷ lục: ${highScore} điểm 🌿`;
}

function render(matchedIcon = null) {
  const metrics = getLayoutMetrics();
  boardElement.replaceChildren();

  for (const tile of board) {
    const button = document.createElement("button");
    const blocked = isBlocked(tile);
    const isHinted = tile.id === hintedTileId && !blocked;
    button.className = `tile${blocked ? " blocked" : ""}${isHinted ? " hinted" : ""}`;
    button.type = "button";

    const left = metrics.originX + tile.x * metrics.tileW;
    const top = metrics.originY + tile.y * metrics.tileH - tile.layer * metrics.layerLift;
    button.style.left = `${left.toFixed(1)}px`;
    button.style.top = `${top.toFixed(1)}px`;
    button.style.width = `${(metrics.tileW * 0.94).toFixed(1)}px`;
    button.style.height = `${(metrics.tileH * 0.94).toFixed(1)}px`;
    button.style.zIndex = String(10 + tile.layer * 100 + Math.round(tile.y * 10));

    button.setAttribute(
      "aria-label",
      blocked ? `${iconLabel(tile.icon)} (bị che)` : `Chọn ${iconLabel(tile.icon)}`
    );
    button.disabled = blocked;
    button.innerHTML = `<img class="tile-image" src="${iconImage(tile.icon)}" alt="" draggable="false">`;
    button.addEventListener("click", () => selectTile(tile.id));
    boardElement.append(button);
  }

  trayElement.style.setProperty("--tray-cols", String(trayLimit));
  trayElement.classList.toggle("tray-danger", tray.length >= trayLimit - 1 && !gameEnded);
  trayElement.replaceChildren();

  const trayDisplay = [...tray];
  while (trayDisplay.length < trayLimit) trayDisplay.push(null);

  trayDisplay.forEach((icon, index) => {
    const slot = document.createElement("div");
    slot.className = `tray-slot${icon ? " filled" : ""}${icon && icon === matchedIcon ? " matched" : ""}`;
    slot.setAttribute("aria-label", icon ? `Ô ${index + 1}: ${iconLabel(icon)}` : `Ô ${index + 1}: trống`);
    if (icon) {
      slot.innerHTML = `<img class="tile-image" src="${iconImage(icon)}" alt="" draggable="false">`;
    }
    trayElement.append(slot);
  });

  remainingElement.textContent = `${board.length} quân`;
  const cleared = totalTilesInRound - board.length;
  progressElement.style.width = `${Math.round((cleared / Math.max(1, totalTilesInRound)) * 100)}%`;

  if (tray.length >= trayLimit - 1 && board.length > 0) {
    trayHint.textContent = `${tray.length}/${trayLimit} ô — Sắp đầy khay!`;
    trayHint.classList.add("danger");
  } else {
    trayHint.textContent = `${tray.length}/${trayLimit} ô đang dùng`;
    trayHint.classList.remove("danger");
  }

  if (combo >= 2) {
    comboBadge.textContent = `Combo x${combo}`;
    comboBadge.classList.remove("hidden");
  } else {
    comboBadge.classList.add("hidden");
  }

  updateHeaderStats();
  updateTools();
}

function insertIntoTray(icon) {
  const lastSameIdx = tray.lastIndexOf(icon);
  if (lastSameIdx !== -1) {
    tray.splice(lastSameIdx + 1, 0, icon);
  } else {
    tray.push(icon);
  }
}

function selectTile(id) {
  if (gameEnded) return;
  const tile = board.find((item) => item.id === id);
  if (!tile || isBlocked(tile)) return;

  hintedTileId = null;
  saveHistory();
  board = board.filter((item) => item.id !== id);
  insertIntoTray(tile.icon);

  const matchingIndices = [];
  tray.forEach((icon, index) => {
    if (icon === tile.icon) matchingIndices.push(index);
  });

  let matchedIcon = null;
  if (matchingIndices.length >= 3) {
    for (const index of matchingIndices.slice(0, 3).reverse()) {
      tray.splice(index, 1);
    }
    combo++;
    const bonus = 30 + (combo > 1 ? (combo - 1) * 15 : 0);
    score += bonus;
    matchedIcon = tile.icon;
    sfx.match(combo);
    showToast(combo > 1 ? `Combo x${combo}! +${bonus}` : `+${bonus} điểm`);
  } else {
    combo = 0;
    sfx.pick();
  }

  if (board.length === 0) {
    const levelBonus = 50 + level * 15;
    score += levelBonus;
    gameEnded = true;
    completedLevels.add(level);
    attemptedLevels.add(level);
    highestUnlocked = Math.max(highestUnlocked, level + 1);
    saveProgress();
    render(matchedIcon);
    sfx.win();
    spawnConfetti();
    showResult(true, levelBonus);
    return;
  }

  if (tray.length >= trayLimit) {
    gameEnded = true;
    saveProgress();
    render(matchedIcon);
    sfx.lose();
    showResult(false, 0);
    return;
  }

  saveProgress();
  render(matchedIcon);
}

function findBestHintTile() {
  const unblocked = board.filter((t) => !isBlocked(t));
  if (unblocked.length === 0) return null;

  const trayCounts = {};
  for (const icon of tray) trayCounts[icon] = (trayCounts[icon] || 0) + 1;

  const instantFinish = unblocked.find((t) => trayCounts[t.icon] === 2);
  if (instantFinish) return instantFinish;

  const pairUp = unblocked.find((t) => trayCounts[t.icon] === 1);
  if (pairUp) return pairUp;

  const freeCounts = {};
  for (const t of unblocked) freeCounts[t.icon] = (freeCounts[t.icon] || 0) + 1;
  const multiFree = unblocked.find((t) => freeCounts[t.icon] >= 2);
  if (multiFree) return multiFree;

  let best = unblocked[0];
  let bestScore = -1;
  for (const t of unblocked) {
    const coveredBelow = board.filter(
      (other) => other.layer < t.layer && overlapXY(t, other)
    ).length;
    const rank = coveredBelow * 10 + t.layer;
    if (rank > bestScore) {
      bestScore = rank;
      best = t;
    }
  }
  return best;
}

function showResult(won, levelBonus) {
  const earned = score - levelStartScore;
  document.querySelector("#result-emoji").textContent = won ? "🎉" : "🙈";
  document.querySelector("#result-title").textContent = won
    ? `Qua màn ${level}!`
    : "Khay đã đầy!";
  document.querySelector("#result-message").textContent = won
    ? `Bạn đã chinh phục ${currentConfig.shape.emoji} ${currentConfig.shape.name} (${currentConfig.label})! (+${levelBonus} thưởng hoàn thành)`
    : "Đừng nản nhé — hãy thử lại hoặc dùng Hoàn tác / Xáo quân hợp lý hơn!";

  document.querySelector("#result-stats").innerHTML = `
    <div><span>Điểm màn này</span><strong>+${earned}</strong></div>
    <div><span>Tổng điểm</span><strong>${score}</strong></div>
  `;
  document.querySelector("#play-again").textContent = won
    ? `Tiếp tục Màn ${level + 1}`
    : "Chơi lại màn này";
  resultModal.classList.remove("hidden");
}

function startRound(preserveScore = true) {
  currentConfig = getLevelConfig(level);
  attemptedLevels.add(level);
  board = generateSolvableTiles(currentConfig);
  totalTilesInRound = board.length;
  boardBounds = computeBoardBounds(board);
  tray = [];
  trayLimit = 7;
  history = [];
  combo = 0;
  hintedTileId = null;
  gameEnded = false;

  if (!preserveScore) {
    score = levelStartScore;
  } else {
    levelStartScore = score;
  }

  undoCount = currentConfig.key === "easy" ? 8 : 6;
  hintCount = 3;
  shuffleCount = currentConfig.key === "super-hard" || currentConfig.key === "nightmare" ? 2 : 1;
  extraCount = 1;

  resultModal.classList.add("hidden");
  saveProgress();
  render();
}

function triggerUndo() {
  if (gameEnded || undoCount <= 0) return;
  const previous = history.pop();
  if (!previous) return;
  board = previous.board;
  tray = previous.tray;
  score = previous.score;
  combo = previous.combo;
  hintedTileId = null;
  undoCount--;
  sfx.tool();
  render();
}

function triggerHint() {
  if (gameEnded || hintCount <= 0 || board.length === 0) return;
  const tile = findBestHintTile();
  if (!tile) return;
  hintedTileId = tile.id;
  hintCount--;
  sfx.tool();
  showToast(`Gợi ý: ${iconLabel(tile.icon)}`);
  render();
}

function triggerShuffle() {
  if (gameEnded || shuffleCount <= 0 || board.length === 0) return;
  const iconsInPlay = shuffled(board.map((tile) => tile.icon));
  board = board.map((tile, index) => ({ ...tile, icon: iconsInPlay[index] }));
  hintedTileId = null;
  shuffleCount--;
  sfx.tool();
  showToast("Đã xáo quân!");
  render();
}

function triggerExtraSlot() {
  if (gameEnded || extraCount <= 0) return;
  trayLimit++;
  extraCount--;
  sfx.tool();
  showToast("Đã mở thêm 1 ô khay!");
  render();
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  if (soundEnabled) sfx.tool();
  saveProgress();
  syncSoundButtons();
}

// Lobby & Stages events
lobbyStartBtn.addEventListener("click", () => {
  sfx.tool();
  showStages();
});

document.querySelector("#stages-back-lobby").addEventListener("click", () => {
  sfx.tool();
  showLobby();
});

startCurrentBtn.addEventListener("click", () => {
  sfx.tool();
  enterLevel(highestUnlocked);
});

pagerPrevBtn.addEventListener("click", () => {
  if (ladderPage > 0) {
    ladderPage--;
    renderStages();
  }
});

pagerNextBtn.addEventListener("click", () => {
  ladderPage++;
  renderStages();
});

document.querySelector("#reset-progress").addEventListener("click", () => {
  level = 1;
  highestUnlocked = 1;
  bestLevel = 1;
  score = 0;
  levelStartScore = 0;
  highScore = 0;
  completedLevels.clear();
  attemptedLevels.clear();
  activeTierId = "all";
  ladderPage = 0;
  localStorage.removeItem(STORAGE_KEY);
  saveProgress();
  renderStages();
  showLobbyToast("Đã đặt lại tiến độ về Màn 1!");
});

// Gameplay events
document.querySelector("#undo").addEventListener("click", triggerUndo);
document.querySelector("#hint").addEventListener("click", triggerHint);
document.querySelector("#shuffle").addEventListener("click", triggerShuffle);
document.querySelector("#extra-slot").addEventListener("click", triggerExtraSlot);

document.querySelector("#restart").addEventListener("click", () => {
  startRound(false);
});

document.querySelector("#back-stages").addEventListener("click", showStages);
document.querySelector("#level-pill").addEventListener("click", showStages);
document.querySelector("#result-stages").addEventListener("click", showStages);
document.querySelector("#result-lobby").addEventListener("click", showLobby);

document.querySelector("#play-again").addEventListener("click", () => {
  if (board.length === 0) {
    level++;
    startRound(true);
  } else {
    startRound(false);
  }
});

soundToggleBtn.addEventListener("click", toggleSound);
lobbySoundToggleBtn.addEventListener("click", toggleSound);
stagesSoundToggleBtn.addEventListener("click", toggleSound);

document.addEventListener("keydown", (event) => {
  if (event.target.tagName === "INPUT") return;
  const key = event.key.toLowerCase();
  if (key === "m") {
    toggleSound();
    return;
  }
  if (currentScreen !== "play") return;
  if (key === "z") triggerUndo();
  else if (key === "h") triggerHint();
  else if (key === "s") triggerShuffle();
  else if (key === "e") triggerExtraSlot();
  else if (key === "r") startRound(false);
});

window.addEventListener("resize", () => {
  if (currentScreen === "play" && board.length > 0) render();
});

if (typeof ResizeObserver === "function") {
  let lastW = 0;
  let lastH = 0;
  new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    if (!rect || currentScreen !== "play" || board.length === 0) return;
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
      lastW = w;
      lastH = h;
      render();
    }
  }).observe(boardElement);
}

for (const t of ALL_TILE_TYPES) {
  const img = new Image();
  img.src = t.src;
}

loadProgress();
const params = new URLSearchParams(window.location.search);
const urlLevel = parseInt(params.get("level"), 10);
const urlScreen = params.get("screen");
if (Number.isInteger(urlLevel) && urlLevel >= 1) {
  enterLevel(urlLevel);
} else if (urlScreen === "stages") {
  showStages();
} else {
  showLobby();
}
