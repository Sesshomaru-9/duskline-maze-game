// All canvas drawing for Duskline Maze: maze, fog, lantern cat, wisps,
// HUD, the filling minimap, menu and run-summary panels.
import { VIEW_W, VIEW_H, CHAPTERS, PALETTE as P, HELP_LINES } from "./config.js";
import { cellKey } from "./maze.js";

export function mazeRect(state) {
  const area = { x: 24, y: 88, w: 876, h: 556 };
  const tile = Math.floor(Math.min(area.w / state.maze.cols, area.h / state.maze.rows));
  const w = tile * state.maze.cols, h = tile * state.maze.rows;
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h, tile };
}

export function buttonsFor(state) {
  if (state.screen === "menu") {
    return CHAPTERS.map((c, i) => ({
      id: "chapter" + i, label: "▶  " + c.name, x: 392, y: 330 + i * 62, w: 496, h: 50,
    }));
  }
  if (state.screen === "win") {
    const last = state.chapter >= CHAPTERS.length - 1;
    return [
      { id: last ? "menu" : "next", label: last ? "Back to menu" : "Next chapter ▶", x: 470, y: 540, w: 340, h: 52 },
      { id: "replay", label: "Replay chapter", x: 470, y: 604, w: 340, h: 44 },
    ];
  }
  if (state.screen === "lose") {
    return [
      { id: "replay", label: "Try again", x: 470, y: 520, w: 340, h: 52 },
      { id: "menu", label: "Back to menu", x: 470, y: 584, w: 340, h: 44 },
    ];
  }
  return [
    { id: "hint", label: "✦ Hint path  (H)  −120", x: 944, y: 470, w: 312, h: 42 },
    { id: "pause", label: state.screen === "pause" ? "▶ Resume  (P)" : "❚❚ Pause  (P)", x: 944, y: 522, w: 150, h: 42 },
    { id: "restart", label: "↻ Restart  (R)", x: 1106, y: 522, w: 150, h: 42 },
    { id: "menu", label: "Menu", x: 944, y: 574, w: 150, h: 42 },
    { id: "mute", label: state.muted ? "🔇 Sound off" : "🔊 Sound on", x: 1106, y: 574, w: 150, h: 42 },
  ];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill || P.panel;
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + " " + size + "px 'Segoe UI', system-ui, sans-serif";
  ctx.fillStyle = color;
  ctx.textAlign = align || "left";
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ":" + String(s).padStart(2, "0");
}

function drawBackground(ctx, now) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, "#111736");
  g.addColorStop(0.6, P.night);
  g.addColorStop(1, "#070a16");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Deterministic starfield + moon.
  for (let i = 0; i < 90; i++) {
    const x = (i * 173) % VIEW_W, y = (i * 97) % 300;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + i));
    ctx.fillStyle = "rgba(200,214,255," + (0.5 * tw).toFixed(3) + ")";
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = "#f4ead0";
  ctx.beginPath(); ctx.arc(1218, 44, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111736";
  ctx.beginPath(); ctx.arc(1206, 36, 21, 0, Math.PI * 2); ctx.fill();
}

function drawMaze(ctx, state, now) {
  const r = mazeRect(state);
  const { maze, explored } = state;
  panel(ctx, r.x - 10, r.y - 10, r.w + 20, r.h + 20, "#10152a");
  const px = state.player.px, py = state.player.py;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const sx = r.x + x * r.tile, sy = r.y + y * r.tile;
      const seen = explored.has(cellKey(x, y));
      const distP = Math.hypot(x - px, y - py);
      if (maze.grid[y][x] === 1) {
        ctx.fillStyle = P.wallFace;
        ctx.fillRect(sx, sy, r.tile, r.tile);
        ctx.fillStyle = P.wallTop;
        ctx.fillRect(sx + 1, sy + 1, r.tile - 2, Math.max(3, r.tile * 0.32));
        ctx.fillStyle = P.wallDark;
        ctx.fillRect(sx + 1, sy + r.tile - 3, r.tile - 2, 2);
        // Hedge-like speckles, deterministic per cell.
        ctx.fillStyle = "rgba(140,170,255,0.35)";
        const h1 = (x * 31 + y * 17) % 7;
        ctx.fillRect(sx + 3 + h1, sy + 3 + ((x + y) % 4), 3, 3);
        ctx.fillRect(sx + r.tile - 7 - h1, sy + 5 + ((x * 2 + y) % 4), 2, 2);
      } else {
        ctx.fillStyle = (x + y) % 2 ? P.floor : P.floorAlt;
        if (seen) ctx.fillStyle = (x + y) % 2 ? P.floorSeen : "#3c4c8c";
        ctx.fillRect(sx, sy, r.tile, r.tile);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(sx + r.tile / 2 - 1, sy + r.tile / 2 - 1, 2, 2);
      }
      if (!seen) {
        ctx.fillStyle = P.fog;
        ctx.fillRect(sx, sy, r.tile, r.tile);
      } else if (distP > 3.2) {
        ctx.fillStyle = "rgba(6,8,18,0.16)";
        ctx.fillRect(sx, sy, r.tile, r.tile);
      }
    }
  }
  // Hint path sparkles.
  if (state.hintPath && now < state.hintUntil) {
    ctx.fillStyle = P.gold;
    state.hintPath.forEach((c, i) => {
      const bob = Math.sin(now / 160 + i) * 2;
      ctx.beginPath();
      ctx.arc(r.x + (c.x + 0.5) * r.tile, r.y + (c.y + 0.5) * r.tile + bob, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  drawContents(ctx, state, r, now);
  drawWisps(ctx, state, r, now);
  drawCat(ctx, state, r, now);
  // Lantern glow over everything nearby.
  const gx = r.x + (px + 0.5) * r.tile, gy = r.y + (py + 0.5) * r.tile;
  const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, r.tile * 3.4);
  glow.addColorStop(0, "rgba(255,190,90,0.34)");
  glow.addColorStop(0.55, "rgba(255,150,60,0.13)");
  glow.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  return r;
}

function cellCenter(r, c) {
  return { x: r.x + (c.x + 0.5) * r.tile, y: r.y + (c.y + 0.5) * r.tile };
}

function drawContents(ctx, state, r, now) {
  const { contents, explored } = state;
  const seen = (c) => explored.has(cellKey(c.x, c.y));
  // Thorn traps.
  for (const t of contents.traps) {
    if (!seen(t) || state.sprungTraps.has(cellKey(t.x, t.y))) continue;
    const c = cellCenter(r, t);
    ctx.strokeStyle = "#c94f6d";
    ctx.lineWidth = 2.5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * r.tile * 0.22, c.y + r.tile * 0.3);
      ctx.lineTo(c.x + i * r.tile * 0.22 + 3, c.y - r.tile * 0.28);
      ctx.lineTo(c.x + i * r.tile * 0.22 + 6, c.y + r.tile * 0.3);
      ctx.stroke();
    }
  }
  // Ember gems.
  for (const g of contents.gems) {
    if (!seen(g) || state.gotGems.has(cellKey(g.x, g.y))) continue;
    const c = cellCenter(r, g);
    const s = r.tile * 0.3 * (1 + 0.12 * Math.sin(now / 220 + g.x));
    ctx.fillStyle = P.emberHot;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - s); ctx.lineTo(c.x + s * 0.7, c.y);
    ctx.lineTo(c.x, c.y + s); ctx.lineTo(c.x - s * 0.7, c.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.gold;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - s * 0.55); ctx.lineTo(c.x + s * 0.38, c.y);
    ctx.lineTo(c.x, c.y + s * 0.55); ctx.lineTo(c.x - s * 0.38, c.y);
    ctx.closePath(); ctx.fill();
  }
  // Brass key.
  if (!state.hasKey && seen(contents.key)) {
    const c = cellCenter(r, contents.key);
    const bob = Math.sin(now / 260) * 3;
    ctx.strokeStyle = P.gold;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(c.x - 6, c.y + bob, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x, c.y + bob); ctx.lineTo(c.x + 15, c.y + bob);
    ctx.moveTo(c.x + 10, c.y + bob); ctx.lineTo(c.x + 10, c.y + bob + 7);
    ctx.moveTo(c.x + 15, c.y + bob); ctx.lineTo(c.x + 15, c.y + bob + 8);
    ctx.stroke();
    text(ctx, "KEY", c.x, c.y - r.tile * 0.62 + bob, 11, P.gold, "center", 800);
  }
  // Exit door: always beaconed so the way out is worth finding.
  const e = contents.exit;
  const ec = cellCenter(r, e);
  const pulse = 0.6 + 0.4 * Math.sin(now / 300);
  ctx.fillStyle = "rgba(94,242,184," + (0.22 * pulse).toFixed(3) + ")";
  ctx.beginPath(); ctx.arc(ec.x, ec.y, r.tile * 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = state.hasKey ? "#1d6f52" : "#3a466e";
  roundRect(ctx, ec.x - r.tile * 0.36, ec.y - r.tile * 0.46, r.tile * 0.72, r.tile * 0.92, 8);
  ctx.fill();
  ctx.strokeStyle = state.hasKey ? P.mint : P.dim;
  ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = state.hasKey ? P.mint : P.dim;
  ctx.beginPath(); ctx.arc(ec.x + r.tile * 0.18, ec.y, 3.5, 0, Math.PI * 2); ctx.fill();
  text(ctx, state.hasKey ? "EXIT ▸" : "🔒 EXIT", ec.x, ec.y - r.tile * 0.72, 13,
    state.hasKey ? P.mint : "#c7d2ff", "center", 800);
  // Start marker.
  const sc = cellCenter(r, contents.start);
  text(ctx, "START", sc.x, sc.y + r.tile * 0.62, 10, P.dim, "center", 700);
}

function drawWisps(ctx, state, r, now) {
  for (const w of state.contents.wisps) {
    if (!state.explored.has(cellKey(w.x, w.y))) continue;
    const x = r.x + (w.px + 0.5) * r.tile;
    const y = r.y + (w.py + 0.5) * r.tile + Math.sin(now / 240 + w.home.x) * 3;
    const s = r.tile * 0.36;
    ctx.fillStyle = "rgba(167,139,250,0.28)";
    ctx.beginPath(); ctx.arc(x, y, s * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#7c5cd6";
    ctx.beginPath();
    ctx.arc(x, y - s * 0.2, s, Math.PI, 0);
    ctx.lineTo(x + s, y + s * 0.9);
    for (let i = 0; i < 4; i++) {
      const fx = x + s - (i + 0.5) * (2 * s / 4);
      ctx.lineTo(fx, y + s * (i % 2 ? 0.55 : 0.95));
    }
    ctx.lineTo(x - s, y + s * 0.9);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(x - s * 0.35, y - s * 0.25, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.35, y - s * 0.25, s * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b1035";
    ctx.beginPath(); ctx.arc(x - s * 0.35, y - s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.35, y - s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.fill();
  }
}

function drawCat(ctx, state, r, now) {
  const p = state.player;
  const x = r.x + (p.px + 0.5) * r.tile;
  const y = r.y + (p.py + 0.5) * r.tile;
  const s = r.tile * 0.4;
  const hurt = now < state.invulnUntil && Math.floor(now / 110) % 2 === 0;
  ctx.save();
  if (hurt) ctx.globalAlpha = 0.45;
  // Tail.
  ctx.strokeStyle = "#e07b2a";
  ctx.lineWidth = Math.max(4, s * 0.28);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - s * 0.7, y + s * 0.5);
  ctx.quadraticCurveTo(x - s * 1.5, y + s * 0.2 + Math.sin(now / 200) * 3, x - s * 1.35, y - s * 0.55);
  ctx.stroke();
  // Body + head.
  ctx.fillStyle = "#f59b3c";
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.35, s * 0.85, s * 0.68, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + p.dir * s * 0.18, y - s * 0.35, s * 0.72, 0, Math.PI * 2); ctx.fill();
  // Ears.
  ctx.fillStyle = "#f59b3c";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const ex = x + p.dir * s * 0.18 + side * s * 0.5;
    ctx.moveTo(ex - s * 0.28, y - s * 0.85);
    ctx.lineTo(ex, y - s * 1.45);
    ctx.lineTo(ex + s * 0.3, y - s * 0.8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffb3c2";
    ctx.beginPath();
    ctx.moveTo(ex - s * 0.13, y - s * 0.88);
    ctx.lineTo(ex, y - s * 1.22);
    ctx.lineTo(ex + s * 0.15, y - s * 0.84);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f59b3c";
  }
  // Stripes + face.
  ctx.strokeStyle = "#c96a1e";
  ctx.lineWidth = 2.5;
  for (const off of [-0.3, 0, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x + p.dir * s * 0.18 + off * s, y - s * 1.0);
    ctx.lineTo(x + p.dir * s * 0.18 + off * s, y - s * 0.78);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff6ea";
  ctx.beginPath(); ctx.ellipse(x + p.dir * s * 0.3, y - s * 0.12, s * 0.42, s * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#221709";
  ctx.beginPath(); ctx.arc(x + p.dir * s * 0.18 - s * 0.26, y - s * 0.45, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + p.dir * s * 0.18 + s * 0.26, y - s * 0.45, s * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff8fab";
  ctx.beginPath(); ctx.arc(x + p.dir * s * 0.3, y - s * 0.2, s * 0.1, 0, Math.PI * 2); ctx.fill();
  // Lantern in front paw.
  const lx = x + p.dir * s * 1.05, ly = y + s * 0.45 + Math.sin(now / 280) * 2;
  ctx.strokeStyle = "#8a5a2b";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x + p.dir * s * 0.6, y + s * 0.3); ctx.lineTo(lx, ly - s * 0.35); ctx.stroke();
  ctx.fillStyle = "#5b3a1a";
  roundRect(ctx, lx - s * 0.3, ly - s * 0.38, s * 0.6, s * 0.78, 4); ctx.fill();
  ctx.fillStyle = P.gold;
  roundRect(ctx, lx - s * 0.2, ly - s * 0.26, s * 0.4, s * 0.54, 3); ctx.fill();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.arc(lx, ly, s * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state) {
  panel(ctx, 24, 16, 876, 58, "rgba(21,26,46,0.92)");
  text(ctx, "🏮 DUSKLINE MAZE", 44, 45, 24, P.ink, "left", 800);
  const stats = [
    ["⏱ TIME", formatTime(state.elapsed)],
    ["👣 MOVES", String(state.moves)],
    ["⭐ SCORE", String(state.score)],
    ["◆ GEMS", state.gotGems.size + "/" + state.contents.gems.length],
  ];
  stats.forEach(([label, value], i) => {
    const x = 330 + i * 128;
    text(ctx, label, x, 34, 12, P.dim, "left", 700);
    text(ctx, value, x, 57, 22, i === 0 ? P.gold : P.ink, "left", 800);
  });
  let hearts = "";
  for (let i = 0; i < 3; i++) hearts += i < state.hearts ? "❤️" : "🖤";
  text(ctx, hearts, 884, 45, 20, P.ink, "right", 700);
  panel(ctx, 928, 16, 328, 58, "rgba(21,26,46,0.92)");
  text(ctx, CHAPTERS[state.chapter].name, 1092, 36, 16, P.ink, "center", 800);
  text(ctx, state.hasKey ? "🗝 Brass key held — reach the EXIT!" : "🗝 Find the brass key",
    1092, 59, 15, state.hasKey ? P.mint : P.gold, "center", 700);
}

function drawMinimap(ctx, state) {
  panel(ctx, 928, 88, 328, 372);
  text(ctx, "🗺  MAP — fills as you explore", 1092, 112, 16, P.ink, "center", 800);
  const { maze, explored } = state;
  const mw = 292, mh = 268;
  const tile = Math.min(mw / maze.cols, mh / maze.rows);
  const ox = 1092 - (tile * maze.cols) / 2, oy = 132;
  ctx.fillStyle = "#0a0e20";
  ctx.fillRect(ox - 4, oy - 4, tile * maze.cols + 8, tile * maze.rows + 8);
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!explored.has(cellKey(x, y))) continue;
      ctx.fillStyle = maze.grid[y][x] === 1 ? "#3d4a85" : "#aebcf5";
      ctx.fillRect(ox + x * tile, oy + y * tile, tile - 0.5, tile - 0.5);
    }
  }
  const dot = (c, color, rad) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (c.x + 0.5) * tile, oy + (c.y + 0.5) * tile, rad, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const g of state.contents.gems)
    if (explored.has(cellKey(g.x, g.y)) && !state.gotGems.has(cellKey(g.x, g.y))) dot(g, P.emberHot, 3);
  if (!state.hasKey && explored.has(cellKey(state.contents.key.x, state.contents.key.y)))
    dot(state.contents.key, P.gold, 5);
  dot(state.contents.exit, P.mint, 5.5);
  dot(state.player, "#ff8c2e", 5);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * tile, oy + (state.player.y + 0.5) * tile, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  const pct = Math.round(100 * explored.size / (maze.cols * maze.rows));
  text(ctx, "Explored " + pct + "%   ·   ● you   ● exit   ● key   ● gem",
    1092, oy + tile * maze.rows + 22, 13, P.dim, "center", 600);
  // Objective checklist.
  const rows = [
    [state.hasKey, "Take the brass key"],
    [state.gotGems.size >= Math.ceil(state.contents.gems.length / 2),
      "Collect ember gems (" + state.gotGems.size + "/" + state.contents.gems.length + ")"],
    [false, "Escape through the EXIT door"],
  ];
  rows.forEach(([done, label], i) => {
    text(ctx, (done ? "☑ " : "☐ ") + label, 952, 408 + i * 17, 14.5,
      done ? P.mint : P.dim, "left", 600);
  });
}

function drawButtons(ctx, state) {
  for (const b of buttonsFor(state)) {
    const hover = state.hoverId === b.id;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = hover ? "#3d4a8f" : "#252e57";
    ctx.fill();
    ctx.strokeStyle = hover ? P.gold : P.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 17, P.ink, "center", 700);
  }
}

function drawMessage(ctx, state, now) {
  if (!state.message || now > state.messageUntil) return;
  const r = mazeRect(state);
  panel(ctx, r.x + r.w / 2 - 260, r.y + 12, 520, 44, "rgba(10,13,28,0.92)");
  text(ctx, state.message, r.x + r.w / 2, r.y + 35, 18, P.gold, "center", 700);
}

function drawMenu(ctx, state, now) {
  ctx.fillStyle = "rgba(5,7,16,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 300, 70, 680, 580, "rgba(17,21,42,0.96)");
  text(ctx, "🏮 DUSKLINE MAZE", 640, 138, 52, P.ink, "center", 800);
  text(ctx, "Lantern Cat Escape", 640, 182, 26, P.ember, "center", 700);
  text(ctx, "Guide the lantern cat through foggy procedural mazes.", 640, 222, 18, P.dim, "center", 600);
  text(ctx, "Find the brass key · dodge shadow wisps · escape before your hearts run out.",
    640, 248, 16, P.dim, "center", 600);
  text(ctx, "Choose a chapter — every run is timed and counted:", 640, 292, 17, P.gold, "center", 700);
  drawButtons(ctx, state);
  HELP_LINES.forEach((line, i) => {
    text(ctx, line, 640, 532 + i * 24, 15.5, P.dim, "center", 600);
  });
}

function starsFor(state) {
  const par = CHAPTERS[state.chapter].par;
  let stars = 1;
  if (state.elapsed <= par * 1.6) stars++;
  if (state.elapsed <= par && state.hearts === 3) stars++;
  return stars;
}

function drawSummary(ctx, state, won) {
  ctx.fillStyle = "rgba(5,7,16,0.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 340, 110, 600, 550, "rgba(17,21,42,0.97)");
  text(ctx, won ? "🎉 ESCAPED!" : "🌑 THE FOG WINS", 640, 172, 44,
    won ? P.mint : P.rose, "center", 800);
  text(ctx, CHAPTERS[state.chapter].name + (won ? " — run complete" : " — out of hearts"),
    640, 212, 18, P.dim, "center", 600);
  if (won) {
    const stars = starsFor(state);
    text(ctx, "★".repeat(stars) + "☆".repeat(3 - stars), 640, 256, 44, P.gold, "center", 800);
  }
  const rows = [
    ["⏱  Run time", formatTime(state.elapsed) + "   (par " + formatTime(CHAPTERS[state.chapter].par) + ")"],
    ["👣  Moves counted", String(state.moves)],
    ["◆  Ember gems", state.gotGems.size + " / " + state.contents.gems.length],
    ["❤️  Hearts left", String(state.hearts) + " / 3"],
    ["🗺  Map explored", Math.round(100 * state.explored.size / (state.maze.cols * state.maze.rows)) + "%"],
    ["⭐  Final score", String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = (won ? 306 : 272) + i * 38;
    text(ctx, label, 430, y, 19, P.dim, "left", 600);
    text(ctx, value, 850, y, 21, P.ink, "right", 800);
  });
  drawButtons(ctx, state);
}

export function draw(ctx, state, now) {
  drawBackground(ctx, now);
  drawMaze(ctx, state, now);
  drawHud(ctx, state);
  drawMinimap(ctx, state);
  if (state.screen === "play" || state.screen === "pause") drawButtons(ctx, state);
  drawMessage(ctx, state, now);
  if (state.screen === "pause") {
    ctx.fillStyle = "rgba(5,7,16,0.5)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(ctx, 440, 280, 400, 160, "rgba(17,21,42,0.97)");
    text(ctx, "❚❚ PAUSED", 640, 335, 38, P.ink, "center", 800);
    text(ctx, "Timer stopped at " + formatTime(state.elapsed) + " · " + state.moves + " moves",
      640, 382, 17, P.dim, "center", 600);
    drawButtons(ctx, state);
  }
  if (state.screen === "menu") drawMenu(ctx, state, now);
  if (state.screen === "win") drawSummary(ctx, state, true);
  if (state.screen === "lose") drawSummary(ctx, state, false);
  // Footer controls strip.
  text(ctx, "WASD / ←↑↓→ move · click a tile to walk there · H hint · P pause · R restart · M mute",
    462, 688, 15, P.dim, "center", 600);
}
