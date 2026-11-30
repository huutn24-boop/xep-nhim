const ALL_TILE_TYPES = [
  { id: "tile-1", label: "Nhím khóc nhè", src: "assets/tiles/tile-1.png" },
  { id: "tile-2", label: "Nhím giận dỗi", src: "assets/tiles/tile-2.png" },
  { id: "tile-3", label: "Nhím ăn kem", src: "assets/tiles/tile-3.png" },
  { id: "tile-4", label: "Nhím mếu máo", src: "assets/tiles/tile-4.png" },
  { id: "tile-5", label: "Nhím nháy mắt", src: "assets/tiles/tile-5.png" },
  { id: "tile-6", label: "Nhím thả tim", src: "assets/tiles/tile-6.png" },
  { id: "tile-7", label: "Bé Nhím", src: "assets/tiles/tile-7.svg" },
  { id: "tile-8", label: "Dâu tây", src: "assets/tiles/tile-8.svg" },
  { id: "tile-9", label: "Nấm đỏ", src: "assets/tiles/tile-9.svg" },
  { id: "tile-10", label: "Hoa anh đào", src: "assets/tiles/tile-10.svg" },
  { id: "tile-11", label: "Hạt dẻ", src: "assets/tiles/tile-11.svg" },
  { id: "tile-12", label: "Cỏ bốn lá", src: "assets/tiles/tile-12.svg" },
  { id: "tile-13", label: "Ngôi sao", src: "assets/tiles/tile-13.svg" },
  { id: "tile-14", label: "Mật ong", src: "assets/tiles/tile-14.svg" },
  { id: "tile-15", label: "Nhím tạo dáng chữ V", src: "assets/tiles/tile-15.png" },
  { id: "tile-16", label: "Nhím bối rối", src: "assets/tiles/tile-16.png" },
  { id: "tile-17", label: "Nhím hào hứng", src: "assets/tiles/tile-17.png" },
  { id: "tile-18", label: "Nhím thích thú", src: "assets/tiles/tile-18.png" },
  { id: "tile-19", label: "Nhím gửi tim", src: "assets/tiles/tile-19.png" },
  { id: "tile-20", label: "Nhím chu môi", src: "assets/tiles/tile-20.png" },
  { id: "tile-21", label: "Nhím bất ngờ", src: "assets/tiles/tile-21.png" },
  { id: "tile-22", label: "Nhím giận dữ", src: "assets/tiles/tile-22.png" },
  { id: "tile-23", label: "Nhím hạnh phúc", src: "assets/tiles/tile-23.png" },
];

function overlapXY(a, b) {
  return Math.abs(a.x - b.x) < 0.94 && Math.abs(a.y - b.y) < 0.94;
}

function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildMaskLayer(pattern, layer, offsetX = 0, offsetY = 0) {
  const coords = [];
  for (let y = 0; y < pattern.length; y++) {
    const row = pattern[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === "#") {
        coords.push({ x: x + offsetX, y: y + offsetY, layer });
      }
    }
  }
  return coords;
}

function sampleGrid(cols, rows, layer, predicate, offsetX = 0, offsetY = 0) {
  const coords = [];
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nx = cx === 0 ? 0 : (x - cx) / cx;
      const ny = cy === 0 ? 0 : (y - cy) / cy;
      if (predicate(nx, ny, x, y)) {
        coords.push({ x: x + offsetX, y: y + offsetY, layer });
      }
    }
  }
  return coords;
}

function dedupeLayer(coords) {
  const seen = new Set();
  return coords.filter((p) => {
    const key = `${p.layer}:${p.x.toFixed(2)}:${p.y.toFixed(2)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function adjustToMultipleOfThree(positions, cols, rows, rand) {
  const list = [...positions];
  const remainder = list.length % 3;
  if (remainder === 0) return list;

  // Prefer trimming from the highest layer (or outer edges) to keep lower base intact,
  // preserving symmetry where possible.
  const cx = (cols - 1) / 2;
  const cy = (rows - 1) / 2;

  for (let k = 0; k < remainder; k++) {
    if (list.length <= 3) break;
    // Try removing a tile whose removal keeps balance clean (highest layer, furthest from center or exact center)
    const maxLayer = Math.max(...list.map((p) => p.layer));
    let candidates = list
      .map((p, idx) => ({ p, idx, dist: Math.hypot(p.x - cx, p.y - cy) }))
      .filter((item) => item.p.layer === maxLayer);
    if (candidates.length === 0) {
      candidates = list.map((p, idx) => ({ p, idx, dist: Math.hypot(p.x - cx, p.y - cy) }));
    }
    // If removing 1 tile, prefer exact center; if 2, prefer outermost symmetric pair
    if (remainder === 1) {
      candidates.sort((a, b) => a.dist - b.dist);
    } else {
      candidates.sort((a, b) => b.dist - a.dist || (rand() - 0.5));
    }
    list.splice(candidates[0].idx, 1);
  }
  return list;
}

const SHAPE_DEFINITIONS = [
  {
    id: "square",
    name: "Hình Vuông",
    emoji: "🟦",
    generate({ layers, staggered }) {
      const coords = [];
      const size = layers <= 2 ? 4 : layers <= 4 ? 5 : 6;
      const layerList = [];
      for (let l = 0; l < layers; l++) {
        const inset = layers <= 2 ? (l === 0 ? 0 : 1) : Math.floor(l / 2);
        const w = Math.max(2, size - inset * 2);
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const maxW = half ? Math.max(2, w - 1) : w;
        const shift = (size - maxW) / 2;
        const oneLayer = [];
        for (let y = 0; y < maxW; y++) {
          for (let x = 0; x < maxW; x++) {
            oneLayer.push({ x: shift + x, y: shift + y, layer: l });
          }
        }
        layerList.push(oneLayer);
      }
      layerList.forEach((l) => coords.push(...l));
      return { coords, layerList, cols: size, rows: size };
    },
  },
  {
    id: "circle",
    name: "Hình Tròn",
    emoji: "🟢",
    generate({ layers, staggered }) {
      const coords = [];
      const layerList = [];
      const size = layers <= 3 ? 5 : 7;
      for (let l = 0; l < layers; l++) {
        const radius = Math.max(0.36, 1.04 - l * 0.11);
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const s = half ? size - 1 : size;
        const oneLayer = sampleGrid(
          s,
          s,
          l,
          (nx, ny) => nx * nx + ny * ny <= radius * radius,
          half,
          half
        );
        layerList.push(oneLayer);
        coords.push(...oneLayer);
      }
      return { coords, layerList, cols: size, rows: size };
    },
  },
  {
    id: "heart",
    name: "Trái Tim",
    emoji: "❤️",
    generate({ layers, staggered }) {
      const smallBase = [
        ".#.#.",
        "#####",
        "#####",
        ".###.",
        "..#..",
      ];
      const basePattern = [
        ".##.##.",
        "#######",
        "#######",
        ".#####.",
        "..###..",
        "...#...",
      ];
      const midPattern = [
        ".##.##.",
        "#######",
        ".#####.",
        "..###..",
        "...#...",
      ];
      const corePattern = [
        ".#.#.",
        "#####",
        ".###.",
        "..#..",
      ];
      const coords = [];
      const layerList = [];
      const useSmall = layers <= 3;
      for (let l = 0; l < layers; l++) {
        let oneLayer;
        const ratio = l / Math.max(1, layers - 1);
        if (useSmall) {
          oneLayer = buildMaskLayer(l === 0 ? smallBase : corePattern, l, 0, l === 0 ? 0 : 0.5);
        } else if (ratio < 0.4) {
          oneLayer = buildMaskLayer(basePattern, l, 0, 0);
        } else if (ratio < 0.78) {
          const half = staggered && l % 2 === 1 ? 0.5 : 0;
          oneLayer = buildMaskLayer(midPattern, l, half, half * 0.5);
        } else {
          const half = staggered && l % 2 === 1 ? 0.5 : 0;
          oneLayer = buildMaskLayer(corePattern, l, 1 + half * 0.5, 1);
        }
        layerList.push(oneLayer);
        coords.push(...oneLayer);
      }
      return { coords, layerList, cols: useSmall ? 5 : 7, rows: useSmall ? 5 : 6 };
    },
  },
  {
    id: "x-mark",
    name: "Dấu X",
    emoji: "❌",
    generate({ layers, staggered }) {
      const coords = [];
      const layerList = [];
      const size = layers <= 4 ? 6 : 7;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const s = half ? size - 1 : size;
        const thickness = l < layers - 1 ? 0.36 : 0.25;
        const oneLayer = sampleGrid(
          s,
          s,
          l,
          (nx, ny) => Math.abs(nx - ny) <= thickness || Math.abs(nx + ny) <= thickness,
          half,
          half
        );
        layerList.push(oneLayer);
        coords.push(...oneLayer);
      }
      return { coords, layerList, cols: size, rows: size };
    },
  },
  {
    id: "v-shape",
    name: "Chữ V",
    emoji: "✌️",
    generate({ layers, staggered }) {
      const wide = [
        "##...##",
        "##...##",
        ".##.##.",
        ".#####.",
        "..###..",
        "...#...",
      ];
      const slim = [
        "#.....#",
        "##...##",
        ".##.##.",
        "..###..",
        "...#...",
      ];
      const coords = [];
      const layerList = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const pat = l < Math.ceil(layers * 0.65) ? wide : slim;
        const oneLayer = buildMaskLayer(pat, l, half * 0.5, l < Math.ceil(layers * 0.65) ? 0 : 0.5);
        layerList.push(oneLayer);
        coords.push(...oneLayer);
      }
      return { coords, layerList, cols: 7.5, rows: 6 };
    },
  },
  {
    id: "diamond",
    name: "Kim Cương",
    emoji: "💎",
    generate({ layers, staggered }) {
      const coords = [];
      const cols = 7;
      const rows = 7;
      for (let l = 0; l < layers; l++) {
        const threshold = Math.max(0.35, 1.08 - l * 0.12);
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const c = half ? cols - 1 : cols;
        coords.push(
          ...sampleGrid(
            c,
            c,
            l,
            (nx, ny) => Math.abs(nx) + Math.abs(ny) <= threshold,
            half,
            half
          )
        );
      }
      return { coords, cols, rows };
    },
  },
  {
    id: "star",
    name: "Ngôi Sao",
    emoji: "⭐",
    generate({ layers, staggered }) {
      const base = [
        "...#...",
        "..###..",
        "#######",
        ".#####.",
        ".##.##.",
        "#.....#",
      ];
      const mid = [
        "...#...",
        "..###..",
        ".#####.",
        "..###..",
        ".#...#.",
      ];
      const top = [
        "..#..",
        ".###.",
        "..#..",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const r = l / Math.max(1, layers - 1);
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        if (r < 0.45) coords.push(...buildMaskLayer(base, l, 0, 0));
        else if (r < 0.8) coords.push(...buildMaskLayer(mid, l, half * 0.5, 0.5));
        else coords.push(...buildMaskLayer(top, l, 1 + half * 0.5, 1.5));
      }
      return { coords, cols: 7.5, rows: 6.5 };
    },
  },
  {
    id: "flower",
    name: "Bông Hoa",
    emoji: "🌸",
    generate({ layers, staggered }) {
      const coords = [];
      const size = 7;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const s = half ? size - 1 : size;
        const maxR = Math.max(0.38, 1.02 - l * 0.09);
        coords.push(
          ...sampleGrid(
            s,
            s,
            l,
            (nx, ny) => {
              const r = Math.hypot(nx, ny);
              const ang = Math.atan2(ny, nx);
              const petal = 0.68 + 0.34 * Math.cos(5 * ang - Math.PI / 2);
              return r <= Math.min(maxR, petal);
            },
            half,
            half
          )
        );
      }
      return { coords, cols: size, rows: size };
    },
  },
  {
    id: "butterfly",
    name: "Cánh Bướm",
    emoji: "🦋",
    generate({ layers, staggered }) {
      const wings = [
        "##...##",
        "###.###",
        ".#####.",
        "###.###",
        "##...##",
      ];
      const inner = [
        ".#...#.",
        "###.###",
        ".#####.",
        ".#...#.",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        if (l < Math.ceil(layers * 0.6)) {
          coords.push(...buildMaskLayer(wings, l, 0, 0));
        } else {
          coords.push(...buildMaskLayer(inner, l, half * 0.5, 0.5));
        }
      }
      return { coords, cols: 7.5, rows: 5.5 };
    },
  },
  {
    id: "plus",
    name: "Chữ Thập",
    emoji: "➕",
    generate({ layers, staggered }) {
      const coords = [];
      const size = 7;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const s = half ? size - 1 : size;
        const arm = l < layers - 2 ? 0.38 : 0.25;
        const len = Math.max(0.45, 1.05 - l * 0.08);
        coords.push(
          ...sampleGrid(
            s,
            s,
            l,
            (nx, ny) =>
              (Math.abs(nx) <= arm && Math.abs(ny) <= len) ||
              (Math.abs(ny) <= arm && Math.abs(nx) <= len),
            half,
            half
          )
        );
      }
      return { coords, cols: size, rows: size };
    },
  },
  {
    id: "hourglass",
    name: "Đồng Hồ Cát",
    emoji: "⏳",
    generate({ layers, staggered }) {
      const coords = [];
      const cols = 7;
      const rows = 7;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const c = half ? cols - 1 : cols;
        const shrink = l * 0.07;
        coords.push(
          ...sampleGrid(
            c,
            c,
            l,
            (nx, ny) => Math.abs(nx) <= Math.max(0.22, Math.abs(ny) + 0.22 - shrink),
            half,
            half
          )
        );
      }
      return { coords, cols, rows };
    },
  },
  {
    id: "crown",
    name: "Vương Miện",
    emoji: "👑",
    generate({ layers, staggered }) {
      const base = [
        "#..#..#",
        "##.#.##",
        "#######",
        "#######",
        ".#####.",
      ];
      const top = [
        "#..#..#",
        "#######",
        ".#####.",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        if (l < Math.ceil(layers * 0.6)) coords.push(...buildMaskLayer(base, l, 0, 0));
        else coords.push(...buildMaskLayer(top, l, half * 0.5, 1));
      }
      return { coords, cols: 7.5, rows: 5.5 };
    },
  },
  {
    id: "arrow",
    name: "Mũi Tên",
    emoji: "🏹",
    generate({ layers, staggered }) {
      const base = [
        "...#...",
        "..###..",
        ".#####.",
        "#######",
        "..###..",
        "..###..",
        "..###..",
      ];
      const inner = [
        "...#...",
        "..###..",
        ".#####.",
        "..###..",
        "..###..",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        if (l < Math.ceil(layers * 0.6)) coords.push(...buildMaskLayer(base, l, 0, 0));
        else coords.push(...buildMaskLayer(inner, l, half * 0.5, 0.5));
      }
      return { coords, cols: 7.5, rows: 7 };
    },
  },
  {
    id: "infinity",
    name: "Vô Cực ∞",
    emoji: "♾️",
    generate({ layers, staggered }) {
      const base = [
        ".##.##.",
        "#######",
        "###.###",
        "#######",
        ".##.##.",
      ];
      const ring = [
        ".##.##.",
        "#.#.#.#",
        "###.###",
        "#.#.#.#",
        ".##.##.",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const pat = l % 2 === 0 ? base : ring;
        coords.push(...buildMaskLayer(pat, l, half * 0.5, half * 0.25));
      }
      return { coords, cols: 7.5, rows: 5.5 };
    },
  },
  {
    id: "crescent",
    name: "Mặt Trăng",
    emoji: "🌙",
    generate({ layers, staggered }) {
      const coords = [];
      const size = 7;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const s = half ? size - 1 : size;
        coords.push(
          ...sampleGrid(
            s,
            s,
            l,
            (nx, ny) => {
              const inOuter = nx * nx + ny * ny <= 1.02;
              const inCutout = (nx - 0.42) * (nx - 0.42) + ny * ny <= 0.58;
              return inOuter && !inCutout;
            },
            half,
            half
          )
        );
      }
      return { coords, cols: size, rows: size };
    },
  },
  {
    id: "spiral",
    name: "Xoắn Ốc",
    emoji: "🌀",
    generate({ layers, staggered }) {
      const ringA = [
        "#######",
        "#.....#",
        "#.###.#",
        "#.#.#.#",
        "#.#...#",
        "#.#####",
        ".......",
      ];
      const ringB = [
        "#######",
        "......#",
        ".####.#",
        ".#..#.#",
        ".####.#",
        "......#",
        "#######",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const pat = l % 2 === 0 ? ringA : ringB;
        coords.push(...buildMaskLayer(pat, l, half * 0.5, half * 0.5));
      }
      return { coords, cols: 7.5, rows: 7.5 };
    },
  },
  {
    id: "triangle",
    name: "Kim Tự Tháp",
    emoji: "🔺",
    generate({ layers, staggered }) {
      const coords = [];
      const cols = 7;
      const rows = 6;
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        const c = half ? cols - 1 : cols;
        const r = half ? rows - 1 : rows;
        const shrink = l * 0.08;
        coords.push(
          ...sampleGrid(
            c,
            r,
            l,
            (nx, ny) => {
              const t = (ny + 1) / 2; // 0 top .. 1 bottom
              return Math.abs(nx) <= Math.max(0.14, t * 0.98 - shrink);
            },
            half,
            half
          )
        );
      }
      return { coords, cols, rows };
    },
  },
  {
    id: "hedgehog",
    name: "Mặt Nhím",
    emoji: "🦔",
    generate({ layers, staggered }) {
      const base = [
        ".#...#.",
        "#######",
        "#######",
        "#######",
        ".#####.",
        "..###..",
      ];
      const snout = [
        ".##.##.",
        ".#####.",
        ".#####.",
        "..###..",
      ];
      const coords = [];
      for (let l = 0; l < layers; l++) {
        const half = staggered && l % 2 === 1 ? 0.5 : 0;
        if (l < Math.ceil(layers * 0.55)) {
          coords.push(...buildMaskLayer(base, l, 0, 0));
        } else {
          coords.push(...buildMaskLayer(snout, l, half * 0.5, 1.5));
        }
      }
      return { coords, cols: 7.5, rows: 6.5 };
    },
  },
];

// Early levels deliberately highlight the shapes requested: Square, Circle, Heart, X, V, then expand through all 18+ shapes to infinity
const EARLY_SHAPE_ORDER = [
  "square",
  "circle",
  "heart",
  "x-mark",
  "v-shape",
  "diamond",
  "star",
  "flower",
  "butterfly",
  "plus",
  "hourglass",
  "crown",
  "arrow",
  "infinity",
  "crescent",
  "spiral",
  "triangle",
  "hedgehog",
];

function getDifficultyProfile(level) {
  if (level <= 3) {
    return {
      key: "easy",
      label: "Dễ",
      layers: level === 1 ? 2 : 3,
      numTypes: ALL_TILE_TYPES.length,
      staggered: false,
      maxOpenIcons: 2,
      hardBias: 0.1,
      extraSideTiles: 0,
    };
  }
  if (level <= 7) {
    return {
      key: "medium",
      label: "Trung bình",
      layers: level <= 5 ? 3 : 4,
      numTypes: ALL_TILE_TYPES.length,
      staggered: level >= 5,
      maxOpenIcons: 3,
      hardBias: 0.42,
      extraSideTiles: level >= 6 ? 6 : 0,
    };
  }
  if (level <= 13) {
    return {
      key: "hard",
      label: "Khó",
      layers: 4 + Math.floor((level - 8) / 3), // 4..5
      numTypes: ALL_TILE_TYPES.length,
      staggered: true,
      maxOpenIcons: 4,
      hardBias: 0.72,
      extraSideTiles: 9 + (level % 2) * 3,
    };
  }
  if (level <= 24) {
    return {
      key: "super-hard",
      label: "Siêu khó",
      layers: Math.min(7, 5 + Math.floor((level - 14) / 4)), // 5..7
      numTypes: ALL_TILE_TYPES.length,
      staggered: true,
      maxOpenIcons: 5,
      hardBias: 0.9,
      extraSideTiles: 12,
    };
  }
  // Endless (25 -> infinity)
  const tierCycle = Math.floor((level - 25) / 10);
  return {
    key: "nightmare",
    label: level >= 40 ? "Vô tận" : "Ác mộng",
    layers: Math.min(9, 6 + (level % 3) + Math.min(2, tierCycle)),
    numTypes: ALL_TILE_TYPES.length,
    staggered: true,
    maxOpenIcons: 5,
    hardBias: 0.95,
    extraSideTiles: 12 + (level % 3) * 3,
  };
}

function getLevelConfig(level) {
  const safeLevel = Math.max(1, Math.floor(level));
  const profile = getDifficultyProfile(safeLevel);
  const shapeIndex =
    safeLevel <= EARLY_SHAPE_ORDER.length
      ? SHAPE_DEFINITIONS.findIndex((s) => s.id === EARLY_SHAPE_ORDER[safeLevel - 1])
      : (safeLevel * 5 + 3) % SHAPE_DEFINITIONS.length;
  const shape = SHAPE_DEFINITIONS[shapeIndex >= 0 ? shapeIndex : 0];
  return {
    level: safeLevel,
    shape,
    ...profile,
  };
}

function buildSideStacks(count, baseCols, baseRows, rand) {
  // Adds Sheep-a-Sheep style hidden side stacks at bottom/left/right margins on Hard+
  const coords = [];
  if (count <= 0) return coords;
  const perSide = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    const isLeft = i < perSide;
    const idx = isLeft ? i : i - perSide;
    const x = isLeft ? 0.25 + idx * 0.14 : baseCols - 1.25 - idx * 0.14;
    const y = baseRows + 0.15;
    coords.push({ x, y, layer: idx });
  }
  return coords;
}

function ensureMinimumTilesForImagePool(positions) {
  const minimumTiles = ALL_TILE_TYPES.length * 3;
  if (positions.length >= minimumTiles) return positions;

  const minLayer = Math.min(...positions.map((position) => position.layer));
  const supportPositions = positions
    .filter((position) => position.layer === minLayer)
    .filter(
      (position, index, list) =>
        list.findIndex((other) => other.x === position.x && other.y === position.y) === index,
    )
    .sort((a, b) => a.y - b.y || a.x - b.x);
  if (supportPositions.length === 0) {
    throw new Error("Cannot expand the board to include every tile image.");
  }

  const expanded = [...positions];
  let layer = Math.max(...positions.map((position) => position.layer)) + 1;
  while (expanded.length < minimumTiles) {
    const remaining = minimumTiles - expanded.length;
    expanded.push(
      ...supportPositions.slice(0, remaining).map((position) => ({
        ...position,
        layer,
      })),
    );
    layer++;
  }
  return expanded;
}

function generateSolvableTiles(config) {
  const rand = makeSeededRandom(config.level * 7919 + 104729);
  const generated = config.shape.generate({
    layers: config.layers,
    staggered: config.staggered,
  });

  let positions = dedupeLayer(generated.coords);

  // Add side reserve stacks on Hard+ (with vertical spacing added cleanly)
  if (config.extraSideTiles > 0) {
    const side = buildSideStacks(config.extraSideTiles, generated.cols, generated.rows, rand);
    positions = [...positions, ...side];
  }

  // Cap max tiles cleanly by trimming topmost excess layers rather than chopping half a layer
  const MAX_TILES = 165;
  if (positions.length > MAX_TILES) {
    const maxL = Math.max(...positions.map((p) => p.layer));
    for (let l = maxL; l >= 2 && positions.length > MAX_TILES; l--) {
      positions = positions.filter((p) => p.layer !== l);
    }
    if (positions.length > MAX_TILES) {
      positions = positions.slice(0, MAX_TILES);
    }
  }

  positions = ensureMinimumTilesForImagePool(positions);
  positions = adjustToMultipleOfThree(positions, generated.cols, generated.rows, rand);

  // Select icon types for this level
  const poolTypes = ALL_TILE_TYPES.slice(0, config.numTypes);
  const totalTriples = positions.length / 3;
  const tripleIcons = [];
  for (let i = 0; i < totalTriples; i++) {
    tripleIcons.push(poolTypes[i % poolTypes.length].id);
  }
  // Shuffle tripleIcons deterministically/randomly
  for (let i = tripleIcons.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tripleIcons[i], tripleIcons[j]] = [tripleIcons[j], tripleIcons[i]];
  }

  // Constructive guaranteed-solvable assignment using Pigeonhole invariant:
  // openIcons.length <= maxOpenIcons (<= 5), pendingTiles <= 6.
  const remaining = positions.map((pos, idx) => ({ ...pos, _idx: idx }));
  const assigned = new Array(positions.length);
  const openIcons = []; // { icon, count }
  let nextTripleIdx = 0;

  while (remaining.length > 0) {
    const unblockedIndices = [];
    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      let covered = false;
      for (let j = 0; j < remaining.length; j++) {
        if (i === j) continue;
        const other = remaining[j];
        if (other.layer > candidate.layer && overlapXY(other, candidate)) {
          covered = true;
          break;
        }
      }
      if (!covered) unblockedIndices.push(i);
    }

    // Pick an unblocked position
    const pickPosIdx = unblockedIndices[Math.floor(Math.random() * unblockedIndices.length)];
    const [chosenPos] = remaining.splice(pickPosIdx, 1);

    const pendingTiles = openIcons.reduce((sum, item) => sum + item.count, 0);
    let chosenIcon;

    if (pendingTiles >= 6) {
      // Guaranteed by Pigeonhole Principle (openIcons.length <= 5): at least one has count === 2
      const pairs = openIcons.filter((item) => item.count === 2);
      const target = pairs[Math.floor(Math.random() * pairs.length)];
      target.count++;
      chosenIcon = target.icon;
      const rmIdx = openIcons.indexOf(target);
      openIcons.splice(rmIdx, 1);
    } else {
      const canStartNew =
        nextTripleIdx < totalTriples &&
        openIcons.length < config.maxOpenIcons &&
        pendingTiles <= 5;

      const shouldStartNew =
        openIcons.length === 0 ||
        (canStartNew && Math.random() < (0.35 + config.hardBias * 0.45));

      if (shouldStartNew) {
        const icon = tripleIcons[nextTripleIdx++];
        openIcons.push({ icon, count: 1 });
        chosenIcon = icon;
      } else {
        // Choose from openIcons: on easy prefer count === 2, on hard prefer count === 1 to keep tray tense
        const singles = openIcons.filter((item) => item.count === 1);
        const pairs = openIcons.filter((item) => item.count === 2);
        let target;
        if (singles.length > 0 && Math.random() < config.hardBias) {
          target = singles[Math.floor(Math.random() * singles.length)];
        } else if (pairs.length > 0 && Math.random() >= config.hardBias * 0.65) {
          target = pairs[Math.floor(Math.random() * pairs.length)];
        } else {
          target = openIcons[Math.floor(Math.random() * openIcons.length)];
        }
        target.count++;
        chosenIcon = target.icon;
        if (target.count >= 3) {
          openIcons.splice(openIcons.indexOf(target), 1);
        }
      }
    }

    assigned[chosenPos._idx] = {
      x: chosenPos.x,
      y: chosenPos.y,
      layer: chosenPos.layer,
      id: `${config.level}-${chosenPos._idx}`,
      icon: chosenIcon,
    };
  }

  // Sort by layer ascending so DOM order aligns naturally with z-order
  return assigned.sort((a, b) => a.layer - b.layer || a.y - b.y || a.x - b.x);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    ALL_TILE_TYPES,
    SHAPE_DEFINITIONS,
    getLevelConfig,
    generateSolvableTiles,
    overlapXY,
  };
}
