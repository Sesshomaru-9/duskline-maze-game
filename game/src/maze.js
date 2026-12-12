// Procedural maze: recursive-backtracker carving, a few loops knocked
// through, then key / exit / gems / traps / wisps placed by distance.
import { makeRng, shuffle } from "./random.js";

export const DIRS = [
  { x: 1, y: 0, name: "east" }, { x: -1, y: 0, name: "west" },
  { x: 0, y: 1, name: "south" }, { x: 0, y: -1, name: "north" },
];

export function cellKey(x, y) { return x + "," + y; }

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  // Grid of walls (1) and floors (0); rooms live on odd coordinates.
  const grid = Array.from({ length: rows }, () => new Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, wx: cur.x + d.x, wy: cur.y + d.y }))
      .filter((n) => n.x > 0 && n.y > 0 && n.x < cols - 1 && n.y < rows - 1 && grid[n.y][n.x] === 1);
    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(rng() * options.length)];
    grid[next.wy][next.wx] = 0;
    grid[next.y][next.x] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  // Knock a few extra loops so chases have escape routes.
  let loops = Math.floor(cols * rows / 55);
  while (loops > 0) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (grid[y][x] === 1 && ((grid[y][x - 1] === 0 && grid[y][x + 1] === 0) ||
        (grid[y - 1][x] === 0 && grid[y + 1][x] === 0))) {
      grid[y][x] = 0; loops--;
    }
  }
  return { grid, cols, rows, rng };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && maze.grid[y][x] === 0;
}

// Breadth-first distances / parents from a start cell.
export function bfs(maze, start) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const parent = new Map();
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const dir of DIRS) {
      const nx = cur.x + dir.x, ny = cur.y + dir.y, k = cellKey(nx, ny);
      if (isFloor(maze, nx, ny) && !dist.has(k)) {
        dist.set(k, d + 1);
        parent.set(k, cur);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return { dist, parent };
}

export function findPath(maze, from, to) {
  if (!isFloor(maze, to.x, to.y)) return [];
  const { dist, parent } = bfs(maze, from);
  if (!dist.has(cellKey(to.x, to.y))) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (!(cur.x === from.x && cur.y === from.y)) {
    path.push(cur);
    cur = parent.get(cellKey(cur.x, cur.y));
    if (!cur) return [];
  }
  return path.reverse();
}

// Place the run's contents: exit far away, key off the direct route,
// gems spread out, traps on corridors, wisps at mid distance.
export function placeContents(maze, chapter) {
  const rng = maze.rng;
  const start = { x: 1, y: 1 };
  const { dist } = bfs(maze, start);
  const floors = [];
  for (let y = 0; y < maze.rows; y++)
    for (let x = 0; x < maze.cols; x++)
      if (maze.grid[y][x] === 0) floors.push({ x, y, d: dist.get(cellKey(x, y)) ?? 0 });
  const byDist = [...floors].sort((a, b) => b.d - a.d);
  const exit = { x: byDist[0].x, y: byDist[0].y };
  const used = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  const take = (pool) => {
    for (const c of pool) {
      const k = cellKey(c.x, c.y);
      if (!used.has(k)) { used.add(k); return { x: c.x, y: c.y }; }
    }
    return null;
  };
  // Key: far from start but not next to the exit.
  const keyPool = shuffle(rng, floors.filter((c) => c.d > byDist[0].d * 0.45 &&
    Math.abs(c.x - exit.x) + Math.abs(c.y - exit.y) > 4));
  const key = take(keyPool) || take(byDist.slice(2));
  const gems = [];
  const gemPool = shuffle(rng, floors.filter((c) => c.d > 4));
  while (gems.length < chapter.gems) {
    const g = take(gemPool);
    if (!g) break;
    gems.push(g);
  }
  const traps = [];
  const trapPool = shuffle(rng, floors.filter((c) => c.d > 6));
  while (traps.length < chapter.traps) {
    const t = take(trapPool);
    if (!t) break;
    traps.push(t);
  }
  const wisps = [];
  const wispPool = shuffle(rng, floors.filter((c) => c.d > byDist[0].d * 0.35));
  while (wisps.length < chapter.wisps) {
    const w = take(wispPool);
    if (!w) break;
    wisps.push({ x: w.x, y: w.y, px: w.x, py: w.y, tx: w.x, ty: w.y, t: 0, home: { x: w.x, y: w.y } });
  }
  return { start, exit, key, gems, traps, wisps, optimal: byDist[0].d };
}
