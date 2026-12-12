// Duskline Maze tuning: three chapters, colours and scoring in one place.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const CHAPTERS = [
  { name: "Chapter 1 · Ember Garden", cols: 17, rows: 13, wisps: 2, gems: 6, traps: 3, par: 75 },
  { name: "Chapter 2 · Moonlit Vaults", cols: 21, rows: 15, wisps: 3, gems: 9, traps: 5, par: 110 },
  { name: "Chapter 3 · The Duskline Deep", cols: 25, rows: 17, wisps: 4, gems: 12, traps: 8, par: 150 },
];

export const SCORE = { gem: 150, key: 300, step: 1, hint: -120, wispHit: -250, trap: -100, winBase: 1000 };

export const PALETTE = {
  night: "#0b0e1a", panel: "#151a2e", panelEdge: "#2c3560",
  floor: "#2c3763", floorAlt: "#26305a", floorSeen: "#46579c",
  wallTop: "#8ba3e8", wallFace: "#5a6fc0", wallDark: "#39498a",
  fog: "rgba(6,8,18,0.58)", ink: "#eef1ff", dim: "#9aa6d8",
  ember: "#ffb347", emberHot: "#ff7a3c", gold: "#ffd75e",
  mint: "#5ef2b8", rose: "#ff6b9d", violet: "#a78bfa", sky: "#6fd3ff",
};

export const HELP_LINES = [
  "WASD / Arrow keys — walk the maze",
  "Click any tile — the cat pathfinds there",
  "Find the brass key, then reach the glowing EXIT door",
  "Ember gems +150 · shadow wisps and thorn traps hurt",
  "H = hint path (-120) · P = pause · R = restart · M = mute",
];
