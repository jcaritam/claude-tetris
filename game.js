'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// ---------------------------------------------------------------------------
// Theme definitions
// ---------------------------------------------------------------------------

function drawBlockRetro(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawBlockNeon(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.shadowBlur = 10;
  context.shadowColor = color;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.shadowBlur = 0;
  context.shadowColor = 'transparent';
  context.fillStyle = 'rgba(255,255,255,0.15)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  context.globalAlpha = 1;
}

function drawBlockPastel(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  const inset = 3;
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(
    x * size + 1 + inset,
    y * size + 1 + inset,
    size - 2 - inset * 2,
    size - 2 - inset * 2
  );
  context.fillStyle = 'rgba(255,255,255,0.18)';
  context.fillRect(
    x * size + 1 + inset,
    y * size + 1 + inset,
    size - 2 - inset * 2,
    4
  );
  context.globalAlpha = 1;
}

function drawBlockPixel(context, x, y, colorIndex, size, alpha, colors) {
  if (!colorIndex) return;
  const color = colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  context.fillStyle = color;
  context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
  context.fillStyle = 'rgba(255,255,255,0.12)';
  context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  // Pixel dot pattern: 2x2 dots in a grid
  const dotSize = 3;
  const gap = 6;
  context.fillStyle = 'rgba(255,255,255,0.18)';
  for (let dy = gap; dy < size - 4; dy += gap) {
    for (let dx = gap; dx < size - 4; dx += gap) {
      context.fillRect(x * size + dx, y * size + dy, dotSize, dotSize);
    }
  }
  context.globalAlpha = 1;
}

const THEMES = {
  retro: {
    name: 'Retro',
    colors: [
      null,
      '#4dd0e1',
      '#ffd54f',
      '#ba68c8',
      '#81c784',
      '#e57373',
      '#7986cb',
      '#ffb74d',
    ],
    boardBg: '#1a1a25',
    gridColor: '#22222e',
    bodyClass: 'theme-retro',
    drawBlock: drawBlockRetro,
  },
  neon: {
    name: 'Neon',
    colors: [
      null,
      '#00f7ff',
      '#ffe600',
      '#df00ff',
      '#00ff88',
      '#ff2244',
      '#4455ff',
      '#ff9900',
    ],
    boardBg: '#000000',
    gridColor: '#111111',
    bodyClass: 'theme-neon',
    drawBlock: drawBlockNeon,
  },
  pastel: {
    name: 'Pastel',
    colors: [
      null,
      '#a8d8ea',
      '#fce4a8',
      '#d5a8d4',
      '#b5d5b5',
      '#f0b8b8',
      '#b8c0e8',
      '#f5cba7',
    ],
    boardBg: '#1a1a25',
    gridColor: '#2a2a2a',
    bodyClass: 'theme-pastel',
    drawBlock: drawBlockPastel,
  },
  pixel: {
    name: 'Pixel art',
    colors: [
      null,
      '#4dd0e1',
      '#ffd54f',
      '#ba68c8',
      '#81c784',
      '#e57373',
      '#7986cb',
      '#ffb74d',
    ],
    boardBg: '#1a1a25',
    gridColor: '#22222e',
    bodyClass: 'theme-pixel',
    drawBlock: drawBlockPixel,
  },
};

let activeTheme = THEMES.retro;

// ---------------------------------------------------------------------------
// Theme switcher
// ---------------------------------------------------------------------------

function setTheme(key) {
  const theme = THEMES[key];
  if (!theme) return;
  activeTheme = theme;
  // Apply body class for page-level background
  document.body.className = theme.bodyClass;
  // Persist preference
  localStorage.setItem('tetris.theme', key);
  // Update active state on buttons
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === key);
  });
}

// ---------------------------------------------------------------------------
// Game constants & state
// ---------------------------------------------------------------------------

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

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

// ---------------------------------------------------------------------------
// Board logic
// ---------------------------------------------------------------------------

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
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

function drawGrid() {
  ctx.strokeStyle = activeTheme.gridColor;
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
  ctx.fillStyle = activeTheme.boardBg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      activeTheme.drawBlock(ctx, c, r, board[r][c], BLOCK, 1, activeTheme.colors);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        activeTheme.drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2, activeTheme.colors);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      activeTheme.drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK, 1, activeTheme.colors);
}

function drawNext() {
  const NB = 30;
  nextCtx.fillStyle = activeTheme.boardBg;
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      activeTheme.drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB, 1, activeTheme.colors);
}

// ---------------------------------------------------------------------------
// Game lifecycle
// ---------------------------------------------------------------------------

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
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
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

// ---------------------------------------------------------------------------
// Input handling
// ---------------------------------------------------------------------------

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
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

// Wire up theme buttons
document.querySelectorAll('.theme-btn').forEach(btn => {
  btn.addEventListener('click', () => setTheme(btn.dataset.theme));
});

// ---------------------------------------------------------------------------
// Startup: restore persisted theme, then init game
// ---------------------------------------------------------------------------

const savedTheme = localStorage.getItem('tetris.theme');
if (savedTheme && THEMES[savedTheme]) {
  setTheme(savedTheme);
} else {
  setTheme('retro');
}

init();
