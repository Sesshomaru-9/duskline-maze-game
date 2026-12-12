// Duskline Maze game loop: input (keyboard + mouse), movement, wisps,
// pickups, timer/move counting, chapters and deterministic shot modes.
import { VIEW_W, VIEW_H, CHAPTERS, SCORE } from "./config.js";
import { generateMaze, placeContents, findPath, isFloor, cellKey, DIRS } from "./maze.js";
import { draw, mazeRect, buttonsFor, formatTime } from "./render.js";
import { sfx, setMuted, isMuted, startPad } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get("seed")) || 20261212;

const state = {
  screen: "menu", chapter: 0, maze: null, contents: null,
  player: { x: 1, y: 1, px: 1, py: 1, tx: 1, ty: 1, t: 1, dir: 1 },
  explored: new Set(), gotGems: new Set(), sprungTraps: new Set(),
  hasKey: false, hearts: 3, elapsed: 0, moves: 0, score: 0,
  hintPath: null, hintUntil: 0, message: "", messageUntil: 0,
  invulnUntil: 0, stunUntil: 0, hoverId: null, muted: false,
  queue: [], wispClock: 0, seed: baseSeed,
};

function say(message, now) {
  state.message = message;
  state.messageUntil = now + 3400;
  statusEl.textContent = message;
}

function reveal(cx, cy) {
  for (let y = cy - 3; y <= cy + 3; y++)
    for (let x = cx - 3; x <= cx + 3; x++)
      if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows &&
          Math.hypot(x - cx, y - cy) <= 2.6)
        state.explored.add(cellKey(x, y));
}

function startChapter(index, seed) {
  state.chapter = index;
  state.seed = seed ?? (baseSeed + index * 7919);
  const chapter = CHAPTERS[index];
  state.maze = generateMaze(chapter.cols, chapter.rows, state.seed);
  state.contents = placeContents(state.maze, chapter);
  const s = state.contents.start;
  state.player = { x: s.x, y: s.y, px: s.x, py: s.y, tx: s.x, ty: s.y, t: 1, dir: 1 };
  state.explored = new Set();
  state.gotGems = new Set();
  state.sprungTraps = new Set();
  state.hasKey = false;
  state.hearts = 3;
  state.elapsed = 0;
  state.moves = 0;
  state.score = 0;
  state.hintPath = null;
  state.queue = [];
  state.wispClock = 0;
  state.invulnUntil = 0;
  reveal(s.x, s.y);
}

function beginRun(index, now) {
  startChapter(index);
  state.screen = "play";
  say("Find the brass key, then escape through the EXIT!", now);
  sfx.click();
  startPad();
}

function tryStep(dx, dy, now) {
  const p = state.player;
  if (p.t < 1 || now < state.stunUntil) return false;
  const nx = p.x + dx, ny = p.y + dy;
  if (dx !== 0) p.dir = dx;
  if (!isFloor(state.maze, nx, ny)) { sfx.bump(); return false; }
  p.tx = nx; p.ty = ny; p.t = 0;
  p.fromX = p.x; p.fromY = p.y;
  return true;
}

function arrive(now) {
  const p = state.player;
  p.x = p.tx; p.y = p.ty; p.px = p.x; p.py = p.y;
  state.moves++;
  state.score = Math.max(0, state.score - SCORE.step);
  reveal(p.x, p.y);
  sfx.step();
  const here = cellKey(p.x, p.y);
  const { contents } = state;
  if (!state.hasKey && p.x === contents.key.x && p.y === contents.key.y) {
    state.hasKey = true;
    state.score += SCORE.key;
    say("🗝 Brass key found! The EXIT door is open — run!", now);
    sfx.key();
  }
  for (const g of contents.gems) {
    if (g.x === p.x && g.y === p.y && !state.gotGems.has(here)) {
      state.gotGems.add(here);
      state.score += SCORE.gem;
      say("◆ Ember gem +" + SCORE.gem + "  (" + state.gotGems.size + "/" + contents.gems.length + ")", now);
      sfx.gem();
    }
  }
  for (const t of contents.traps) {
    if (t.x === p.x && t.y === p.y && !state.sprungTraps.has(here)) {
      state.sprungTraps.add(here);
      state.score = Math.max(0, state.score + SCORE.trap);
      state.stunUntil = now + 650;
      say("🌵 Thorn trap! " + SCORE.trap + " points, briefly tangled.", now);
      sfx.trap();
    }
  }
  if (p.x === contents.exit.x && p.y === contents.exit.y) {
    if (state.hasKey) winRun(now);
    else say("🔒 Locked! You need the brass key first.", now);
  }
  checkWispTouch(now);
}

function winRun(now) {
  const chapter = CHAPTERS[state.chapter];
  const timeBonus = Math.max(0, Math.round(chapter.par - state.elapsed)) * 10;
  state.score += SCORE.winBase + timeBonus + state.hearts * 200;
  state.screen = "win";
  state.queue = [];
  say("Escaped in " + formatTime(state.elapsed) + " with " + state.moves + " moves!", now);
  sfx.win();
}

function loseRun(now) {
  state.screen = "lose";
  state.queue = [];
  say("The shadow wisps snuffed the lantern…", now);
  sfx.lose();
}

function checkWispTouch(now) {
  if (state.screen !== "play" || now < state.invulnUntil) return;
  const p = state.player;
  const touched = state.contents.wisps.some((w) => w.x === p.x && w.y === p.y);
  if (!touched) return;
  state.hearts--;
  state.score = Math.max(0, state.score + SCORE.wispHit);
  sfx.hurt();
  if (state.hearts <= 0) { loseRun(now); return; }
  const s = state.contents.start;
  state.player = { x: s.x, y: s.y, px: s.x, py: s.y, tx: s.x, ty: s.y, t: 1, dir: 1 };
  state.queue = [];
  state.invulnUntil = now + 2000;
  say("👻 Shadow wisp! Lantern knocked back to START — " + state.hearts + " hearts left.", now);
}

function moveWisps(now) {
  const p = state.player;
  for (const w of state.contents.wisps) {
    const path = findPath(state.maze, w, p);
    let next = null;
    if (path.length && path.length <= 7) {
      next = path[0];
    } else {
      const options = DIRS
        .map((d) => ({ x: w.x + d.x, y: w.y + d.y }))
        .filter((c) => isFloor(state.maze, c.x, c.y));
      if (options.length) next = options[Math.floor(Math.random() * options.length)];
    }
    if (next) {
      w.fromX = w.x; w.fromY = w.y;
      w.tx = next.x; w.ty = next.y; w.t = 0;
      w.x = next.x; w.y = next.y;
    }
  }
  checkWispTouch(now);
}

function showHint(now) {
  if (state.screen !== "play") return;
  const target = state.hasKey ? state.contents.exit : state.contents.key;
  state.hintPath = findPath(state.maze, state.player, target);
  state.hintUntil = now + 4200;
  state.score = Math.max(0, state.score + SCORE.hint);
  say((state.hasKey ? "✦ Golden trail to the EXIT" : "✦ Golden trail to the brass key") +
    " (" + SCORE.hint + ")", now);
  sfx.hint();
}

function pressButton(id, now) {
  sfx.click();
  if (id.startsWith("chapter")) beginRun(Number(id.slice(7)), now);
  else if (id === "next") beginRun(Math.min(state.chapter + 1, CHAPTERS.length - 1), now);
  else if (id === "replay") beginRun(state.chapter, now);
  else if (id === "restart") beginRun(state.chapter, now);
  else if (id === "menu") { startChapter(state.chapter); state.screen = "menu"; }
  else if (id === "hint") showHint(now);
  else if (id === "pause") {
    if (state.screen === "play") state.screen = "pause";
    else if (state.screen === "pause") state.screen = "play";
  } else if (id === "mute") {
    state.muted = !state.muted;
    setMuted(state.muted);
  }
}

// ---- keyboard ----
const held = [];
const KEY_DIRS = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const now = performance.now();
  if (KEY_DIRS[key]) {
    event.preventDefault();
    if (!held.includes(key)) held.push(key);
    state.queue = [];
    if (state.screen === "play") tryStep(KEY_DIRS[key][0], KEY_DIRS[key][1], now);
  } else if (key === "h") showHint(now);
  else if (key === "p" || key === "escape") pressButton("pause", now);
  else if (key === "r" && state.screen !== "menu") beginRun(state.chapter, now);
  else if (key === "m") pressButton("mute", now);
  else if (key === "enter" || key === " ") {
    if (state.screen === "menu") beginRun(0, now);
    else if (state.screen === "win") pressButton(state.chapter >= CHAPTERS.length - 1 ? "menu" : "next", now);
    else if (state.screen === "lose") beginRun(state.chapter, now);
  }
});
window.addEventListener("keyup", (event) => {
  const i = held.indexOf(event.key.toLowerCase());
  if (i >= 0) held.splice(i, 1);
});

// ---- mouse ----
function toView(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H);
  return {
    x: (event.clientX - rect.left - (rect.width - VIEW_W * scale) / 2) / scale,
    y: (event.clientY - rect.top - (rect.height - VIEW_H * scale) / 2) / scale,
  };
}
canvas.addEventListener("mousemove", (event) => {
  const m = toView(event);
  const hit = buttonsFor(state).find((b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h);
  state.hoverId = hit ? hit.id : null;
});
canvas.addEventListener("click", (event) => {
  const m = toView(event);
  const now = performance.now();
  const hit = buttonsFor(state).find((b) => m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h);
  if (hit) { pressButton(hit.id, now); return; }
  if (state.screen !== "play") return;
  const r = mazeRect(state);
  const cx = Math.floor((m.x - r.x) / r.tile);
  const cy = Math.floor((m.y - r.y) / r.tile);
  if (isFloor(state.maze, cx, cy)) {
    state.queue = findPath(state.maze, state.player, { x: cx, y: cy });
    if (state.queue.length) say("🐾 Walking to the clicked tile…", now);
  }
});

// ---- deterministic screenshot scenes (?shot=menu|play|key|win) ----
function exploreAlong(path) {
  for (const c of path) reveal(c.x, c.y);
}
function setupShot(kind) {
  const now = performance.now();
  if (kind === "menu") {
    startChapter(0);
    exploreAlong(findPath(state.maze, state.contents.start, state.contents.key).slice(0, 14));
    state.screen = "menu";
    return;
  }
  startChapter(kind === "play" ? 1 : 0);
  state.screen = "play";
  const toKey = findPath(state.maze, state.contents.start, state.contents.key);
  if (kind === "play") {
    const stop = toKey[Math.floor(toKey.length * 0.55)];
    exploreAlong(toKey.slice(0, Math.floor(toKey.length * 0.62)));
    state.player = { x: stop.x, y: stop.y, px: stop.x, py: stop.y, tx: stop.x, ty: stop.y, t: 1, dir: 1 };
    state.elapsed = 47; state.moves = 63; state.score = 740; state.hearts = 3;
    state.contents.gems.slice(0, 3).forEach((g) => { state.gotGems.add(cellKey(g.x, g.y)); reveal(g.x, g.y); });
    reveal(state.contents.key.x, state.contents.key.y);
    say("🗝 The brass key glints ahead — map filling as you go!", now);
  } else if (kind === "key") {
    exploreAlong(toKey);
    const toExit = findPath(state.maze, state.contents.key, state.contents.exit);
    const stop = toExit[Math.floor(toExit.length * 0.45)];
    exploreAlong(toExit.slice(0, Math.floor(toExit.length * 0.55)));
    state.player = { x: stop.x, y: stop.y, px: stop.x, py: stop.y, tx: stop.x, ty: stop.y, t: 1, dir: 1 };
    state.hasKey = true;
    state.elapsed = 83; state.moves = 118; state.score = 1390; state.hearts = 2;
    state.contents.gems.slice(0, 4).forEach((g) => { state.gotGems.add(cellKey(g.x, g.y)); reveal(g.x, g.y); });
    state.hintPath = toExit.slice(Math.floor(toExit.length * 0.45));
    state.hintUntil = now + 60000;
    say("🗝 Key held! Golden trail to the EXIT!", now);
  } else if (kind === "win") {
    exploreAlong(toKey);
    exploreAlong(findPath(state.maze, state.contents.key, state.contents.exit));
    const e = state.contents.exit;
    state.player = { x: e.x, y: e.y, px: e.x, py: e.y, tx: e.x, ty: e.y, t: 1, dir: -1 };
    state.hasKey = true;
    state.elapsed = 68; state.moves = 104; state.score = 3120; state.hearts = 3;
    state.contents.gems.slice(0, 5).forEach((g) => state.gotGems.add(cellKey(g.x, g.y)));
    state.screen = "win";
  }
  reveal(state.player.x, state.player.y);
}

// ---- main loop ----
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener("resize", resize);
resize();

const shot = params.get("shot");
if (shot) setupShot(shot);
else { startChapter(0); state.screen = "menu"; }

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === "play" && !shot) {
    state.elapsed += dt;
    const p = state.player;
    if (p.t < 1) {
      p.t = Math.min(1, p.t + dt / 0.13);
      p.px = p.fromX + (p.tx - p.fromX) * p.t;
      p.py = p.fromY + (p.ty - p.fromY) * p.t;
      if (p.t >= 1) arrive(now);
    } else if (state.queue.length) {
      const next = state.queue.shift();
      if (!tryStep(next.x - p.x, next.y - p.y, now)) state.queue = [];
    } else if (held.length) {
      const dir = KEY_DIRS[held[held.length - 1]];
      tryStep(dir[0], dir[1], now);
    }
    state.wispClock += dt;
    if (state.wispClock > 0.55) { state.wispClock = 0; moveWisps(now); }
    for (const w of state.contents.wisps) {
      if (w.t < 1) {
        w.t = Math.min(1, w.t + dt / 0.5);
        w.px = w.fromX + (w.tx - w.fromX) * w.t;
        w.py = w.fromY + (w.ty - w.fromY) * w.t;
      }
    }
  }
  const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#070a16";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW_W * scale) / 2, (canvas.height - VIEW_H * scale) / 2);
  draw(ctx, state, shot ? 1200 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
