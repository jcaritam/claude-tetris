'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#7986cb', // J - indigo
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

// localStorage keys
const LS_KEY_SCORES    = 'tetris.highscores';
const LS_KEY_LAST_NAME = 'tetris.lastName';
const TOP_N = 5;

// DOM refs — game board & HUD
const canvas          = document.getElementById('board');
const ctx             = canvas.getContext('2d');
const nextCanvas      = document.getElementById('next-canvas');
const nextCtx         = nextCanvas.getContext('2d');
const scoreEl         = document.getElementById('score');
const linesEl         = document.getElementById('lines');
const levelEl         = document.getElementById('level');
const comboEl         = document.getElementById('combo');
const bestComboEl     = document.getElementById('best-combo');

// DOM refs — overlay
const overlay           = document.getElementById('overlay');
const overlayTitle      = document.getElementById('overlay-title');
const overlayScore      = document.getElementById('overlay-score');
const overlayBox        = overlay.querySelector('.overlay-box');
const restartBtn        = document.getElementById('restart-btn');
const gameoverActions   = document.getElementById('gameover-actions');
const pauseActions      = document.getElementById('pause-actions');
const resumeBtn         = document.getElementById('resume-btn');
const pauseRestartBtn   = document.getElementById('pause-restart-btn');
const controlsBtn       = document.getElementById('controls-btn');
const pauseControlsDiv  = document.getElementById('pause-controls');
const startLevelSelect  = document.getElementById('start-level-select');

// DOM refs — name entry (inside overlay)
const nameEntry       = document.getElementById('name-entry');
const playerNameInput = document.getElementById('player-name');
const saveScoreBtn    = document.getElementById('save-score-btn');

// DOM refs — game-over scores (inside overlay)
const gameoverScoresWrap = document.getElementById('gameover-scores-wrap');
const gameoverScoresBody = document.getElementById('gameover-scores-body');

// DOM refs — start screen
const startScreen      = document.getElementById('start-screen');
const startBtn         = document.getElementById('start-btn');
const clearRecordsBtn  = document.getElementById('clear-records-btn');
const startScoresBody  = document.getElementById('start-scores-body');
const startGlobalStats = document.getElementById('start-global-stats');

// Game state
let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let startLevel = 1;
let combo, bestCombo, maxLinesAtOnce;

// ---- localStorage helpers ----

function loadScores() {
  try {
    const raw = localStorage.getItem(LS_KEY_SCORES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveScores(scores) {
  try {
    localStorage.setItem(LS_KEY_SCORES, JSON.stringify(scores));
  } catch (_) { /* quota exceeded — ignore */ }
}

function loadLastName() {
  return localStorage.getItem(LS_KEY_LAST_NAME) || 'AAA';
}

function saveLastName(name) {
  try {
    localStorage.setItem(LS_KEY_LAST_NAME, name);
  } catch (_) { /* ignore */ }
}

/**
 * Returns true if the given score qualifies for the top-5 table.
 * A score of 0 never qualifies.
 */
function qualifiesForTopN(newScore) {
  if (newScore <= 0) return false;
  const scores = loadScores();
  if (scores.length < TOP_N) return true;
  return newScore >= scores[scores.length - 1].score;
}

/**
 * Insert a new entry into the scoreboard, keep only top-5, sorted desc.
 * Returns the 0-based index of the newly inserted entry, or -1 if not found.
 */
function insertScore(entry) {
  const scores = loadScores();
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  const trimmed = scores.slice(0, TOP_N);
  saveScores(trimmed);
  const idx = trimmed.findIndex(e =>
    e.name === entry.name &&
    e.score === entry.score &&
    e.date === entry.date
  );
  return idx;
}

// ---- Scores table rendering ----

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render the top-5 scores table into the given tbody element.
 * highlightIdx: if >= 0, that row gets the highlighted-row class.
 */
function renderScoresTable(tbody, scores, highlightIdx) {
  tbody.innerHTML = '';
  if (scores.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 5;
    td.className = 'scores-empty';
    td.textContent = 'Sin records aun';
    tr.appendChild(td);
    tbody.appendChild(tr);
    return;
  }
  scores.forEach((entry, i) => {
    const tr = document.createElement('tr');
    if (i === highlightIdx) tr.classList.add('highlighted-row');
    tr.innerHTML =
      '<td>' + (i + 1) + '</td>' +
      '<td class="name-col">' + escapeHtml(entry.name) + '</td>' +
      '<td>' + entry.score.toLocaleString() + '</td>' +
      '<td>' + entry.lines + '</td>' +
      '<td>' + entry.level + '</td>';
    tbody.appendChild(tr);
  });
}

function deriveGlobalStats(scores) {
  if (scores.length === 0) return null;
  const bc = Math.max(...scores.map(e => e.bestCombo || 0));
  const ml = Math.max(...scores.map(e => e.maxLinesAtOnce || 0));
  return { bestCombo: bc, maxLinesAtOnce: ml };
}

// ---- Start screen ----

function showStartScreen() {
  const scores = loadScores();
  renderScoresTable(startScoresBody, scores, -1);
  const stats = deriveGlobalStats(scores);
  if (stats) {
    startGlobalStats.textContent =
      'Mejor combo: ' + stats.bestCombo + '   |   Max lineas de una vez: ' + stats.maxLinesAtOnce;
  } else {
    startGlobalStats.textContent = '';
  }
  startScreen.classList.remove('hidden');
}

function hideStartScreen() {
  startScreen.classList.add('hidden');
}

// ---- Core game helpers ----

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);

    // Combo tracking
    combo++;
    if (combo > bestCombo) bestCombo = combo;

    // Max lines at once tracking
    if (cleared > maxLinesAtOnce) maxLinesAtOnce = cleared;

    updateHUD();
  } else {
    // No lines cleared — reset combo streak
    combo = 0;
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent     = score.toLocaleString();
  linesEl.textContent     = lines;
  levelEl.textContent     = level;
  comboEl.textContent     = combo;
  bestComboEl.textContent = bestCombo;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  // highlight
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = '#22222e';
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

// ---- End game / high scores flow ----

function showGameoverScores(highlightIdx) {
  const scores = loadScores();
  renderScoresTable(gameoverScoresBody, scores, highlightIdx);
  gameoverScoresWrap.classList.remove('hidden');
  gameoverActions.classList.remove('hidden');
}

function handleSaveScore() {
  // Guard against double-submit (Enter key fires after nameEntry is already hidden)
  if (nameEntry.classList.contains('hidden')) return;

  const rawName = playerNameInput.value.trim();
  const name = rawName.length > 0 ? rawName : 'AAA';
  saveLastName(name);

  const entry = {
    name,
    score,
    level,
    lines,
    bestCombo,
    maxLinesAtOnce,
    date: new Date().toISOString(),
  };

  const idx = insertScore(entry);

  nameEntry.classList.add('hidden');
  showGameoverScores(idx);
}

function showOverlayGameOver() {
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = 'Puntuacion: ' + score.toLocaleString();
  overlayBox.classList.remove('is-paused');

  // Hide all sub-sections first, then selectively show
  nameEntry.classList.add('hidden');
  gameoverScoresWrap.classList.add('hidden');
  gameoverActions.classList.add('hidden');
  pauseActions.classList.add('hidden');

  if (qualifiesForTopN(score)) {
    playerNameInput.value = loadLastName();
    nameEntry.classList.remove('hidden');
    // Focus input after overlay is rendered
    setTimeout(() => playerNameInput.focus(), 50);
  } else {
    showGameoverScores(-1);
  }

  overlay.classList.remove('hidden');
}

function showOverlayPause() {
  overlayTitle.textContent = 'PAUSA';
  overlayScore.textContent = '';
  overlayBox.classList.add('is-paused');
  nameEntry.classList.add('hidden');
  gameoverScoresWrap.classList.add('hidden');
  gameoverActions.classList.add('hidden');
  pauseActions.classList.remove('hidden');
  overlay.classList.remove('hidden');
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  showOverlayGameOver();
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlayPause();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  if (!gameOver) {
    draw();
    animId = requestAnimationFrame(loop);
  }
}

function init() {
  hideStartScreen();
  board = createBoard();
  score = 0;
  lines = 0;
  level = startLevel;
  combo = 0;
  bestCombo = 0;
  maxLinesAtOnce = 0;
  paused = false;
  gameOver = false;
  dropInterval = Math.max(100, 1000 - (startLevel - 1) * 90);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  pauseControlsDiv.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

// ---- Event listeners ----

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!gameOver) { togglePause(); }
    return;
  }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

saveScoreBtn.addEventListener('click', handleSaveScore);

playerNameInput.addEventListener('keydown', e => {
  if (e.code === 'Enter') handleSaveScore();
});

resumeBtn.addEventListener('click', () => {
  if (paused) togglePause();
});

pauseRestartBtn.addEventListener('click', init);

controlsBtn.addEventListener('click', () => {
  pauseControlsDiv.classList.toggle('hidden');
});

startLevelSelect.addEventListener('change', () => {
  startLevel = parseInt(startLevelSelect.value, 10);
});

startBtn.addEventListener('click', init);

clearRecordsBtn.addEventListener('click', () => {
  if (window.confirm('Borrar todos los records? Esta accion no se puede deshacer.')) {
    localStorage.removeItem(LS_KEY_SCORES);
    showStartScreen();
  }
});

// ---- Boot: show start screen instead of auto-starting ----
showStartScreen();
