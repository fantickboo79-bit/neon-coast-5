// prison.js — «ЧЁРНЫЙ ДЕЛЬФИНЧИК» (ИК-5): капитально перестроенный комплекс.
// Корпус «Блок А» (24 камеры, коридор), столовая с кухней, охрана, медпункт,
// штрафизолятор, КПП, прогулочный двор, периметр с вышками. Вся статика склеена
// в батчи по материалам (mergeGeometries) — один комплекс, всегда стоит на острове.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PRISON = { x: -700, z: 820, name: 'ЧЁРНЫЙ ДЕЛЬФИНЧИК' };

const PLANS = [
  { id: 0, name: 'Подкоп под камерой', need: 'лопата', action: 'копай' },
  { id: 1, name: 'Пилка решётки', need: 'напильник', action: 'пили' },
  { id: 2, name: 'Подкуп охранника', need: '500 TC', action: 'дай взятку' },
  { id: 3, name: 'Выламывание замка', need: 'сила', action: 'ломи' },
  { id: 4, name: 'Крыша через вентиляцию', need: 'ключ', action: 'лезь' },
  { id: 5, name: 'Фальшивый вызов врача', need: 'телефон', action: 'звони' },
  { id: 6, name: 'Засада на конвоира', need: 'напиток', action: 'бей' },
  { id: 7, name: 'Побег через кухню', need: 'ключ кухни', action: 'иди' },
  { id: 8, name: 'Скрыться в грузовике', need: 'доступ к двору', action: 'прячься' },
  { id: 9, name: 'Взлом ворот', need: 'электрика', action: 'взломай' },
];

// геометрия комплекса (относительно центра острова)
const P = 60;                 // половина периметра
const CB_W = 72, CB_D = 18;   // корпус камер
const CB_CZ = -22;            // центр корпуса по Z
const CELLS = 12;             // камер в ряду
const CELL_W = (CB_W - 1.2) / CELLS;
const CORR_H = 4.0;
const CELL_H = 3.3;

// ------------------------------------------------------------------ текстуры
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function grain(ctx, s, base, alpha = 0.08, n = 2600) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    const w = Math.random() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${w},${w},${w},${(Math.random() * alpha).toFixed(3)})`;
    const r = 1 + Math.random() * 3;
    ctx.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

function makeTextures() {
  const concrete = canvasTex(256, (c, s) => {
    grain(c, s, '#989ea4', 0.07);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = `rgba(46,50,54,${(0.03 + Math.random() * 0.05).toFixed(3)})`;
      c.fillRect(Math.random() * s, 0, 2 + Math.random() * 7, s);
    }
    c.strokeStyle = 'rgba(40,44,48,0.22)';
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      let x = Math.random() * s, y = 0;
      c.moveTo(x, y);
      while (y < s) { x += (Math.random() - 0.5) * 26; y += 18 + Math.random() * 24; c.lineTo(x, y); }
      c.stroke();
    }
  });
  const concreteDark = canvasTex(256, (c, s) => grain(c, s, '#6d7278', 0.08));
  const asphalt = canvasTex(256, (c, s) => {
    grain(c, s, '#484c50', 0.12, 4200);
    c.strokeStyle = 'rgba(24,26,28,0.35)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 2; i++) {
      c.beginPath();
      let x = Math.random() * s, y = 0;
      c.moveTo(x, y);
      while (y < s) { x += (Math.random() - 0.5) * 30; y += 22 + Math.random() * 26; c.lineTo(x, y); }
      c.stroke();
    }
  });
  const tileFloor = (base, lo, hi) => canvasTex(256, (c, s) => {
    c.fillStyle = base;
    c.fillRect(0, 0, s, s);
    const n = 4, t = s / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = Math.floor(lo + Math.random() * (hi - lo));
        c.fillStyle = `rgb(${v},${v + 1},${v - 3})`;
        c.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
        if (Math.random() < 0.4) {
          c.fillStyle = `rgba(30,32,30,${(0.04 + Math.random() * 0.07).toFixed(3)})`;
          c.fillRect(x * t + 2, y * t + 2, t - 4, 4);
        }
      }
    }
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(0,0,0,${(Math.random() * 0.08).toFixed(3)})`;
      c.fillRect(Math.random() * s, Math.random() * s, 2, 2);
    }
  });
  const floor = tileFloor('#666963', 112, 134);
  const cellFloor = tileFloor('#484b47', 78, 98);
  const wallPaint = canvasTex(256, (c, s) => {
    grain(c, s, '#d4d2c4', 0.05, 1600);
    for (let i = 0; i < 6; i++) {
      c.fillStyle = `rgba(90,86,70,${(0.04 + Math.random() * 0.05).toFixed(3)})`;
      c.fillRect(Math.random() * s, 0, 3 + Math.random() * 8, s * 0.6);
    }
    const band = Math.floor(s * 0.62);
    c.fillStyle = '#47627b';
    c.fillRect(0, band, s, s - band);
    c.fillStyle = '#2e4457';
    c.fillRect(0, band, s, 5);
    c.fillStyle = 'rgba(20,26,30,0.22)';
    c.fillRect(0, s - 12, s, 12);
    for (let i = 0; i < 500; i++) {
      c.fillStyle = `rgba(255,255,255,${(Math.random() * 0.05).toFixed(3)})`;
      c.fillRect(Math.random() * s, band + 5 + Math.random() * (s - band - 5), 2, 2);
    }
  });
  const cellWall = canvasTex(256, (c, s) => {
    grain(c, s, '#d8d6c8', 0.05, 1400);
    const band = Math.floor(s * 0.66);
    c.fillStyle = '#506b82';
    c.fillRect(0, band, s, s - band);
    c.fillStyle = '#33495c';
    c.fillRect(0, band, s, 4);
    c.fillStyle = 'rgba(20,26,30,0.28)';
    c.fillRect(0, s - 14, s, 14);
    // царапины на стене
    c.strokeStyle = 'rgba(60,60,55,0.25)';
    c.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * s, y = Math.random() * band * 0.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (Math.random() - 0.5) * 30, y + Math.random() * 22);
      c.stroke();
    }
  });
  const tileWhite = canvasTex(256, (c, s) => {
    c.fillStyle = '#b9bdb8';
    c.fillRect(0, 0, s, s);
    const n = 8, t = s / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = Math.floor(224 + Math.random() * 18);
        c.fillStyle = `rgb(${v - 4},${v},${v - 3})`;
        c.fillRect(x * t + 1.5, y * t + 1.5, t - 3, t - 3);
      }
    }
  });
  const roof = canvasTex(256, (c, s) => {
    grain(c, s, '#44484c', 0.09);
    c.strokeStyle = 'rgba(22,24,26,0.5)';
    c.lineWidth = 3;
    for (let y = 0; y <= s; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); }
  });
  return { concrete, concreteDark, asphalt, floor, cellFloor, wallPaint, cellWall, tileWhite, roof };
}

export class Prison {
  constructor(game) {
    this.game = game;
    this.built = false;
    this.inside = false;
    this.timeLeft = 0;
    this.escapeAttempts = 0;
    this.knownPlans = new Set();
    this.plan = null;
    this.guards = [];
    this.cellmates = [];
    this.towerHeads = [];
    this.watchTimer = 0;
    this.beatTimer = 0;
    this.guardRoutes = [];
    this.openCells = new Set(['n1', 'n2', 'n6', 's8', 's10']);
    this._mats = new Map();
  }

  // ------------------------------------------------------------------ materials
  mat(color, rough = 0.9, opts = null) {
    const key = color + ':' + rough + ':' + (opts ? JSON.stringify(opts) : '');
    let m = this._mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: rough, ...(opts || {}) });
      this._mats.set(key, m);
    }
    return m;
  }

  // ------------------------------------------------------------------ build
  build() {
    if (this.built) return;
    this.built = true;
    const g = this.game;
    const X = PRISON.x, Z = PRISON.z;
    const G = g.world.groundHeight(X, Z);
    this.G = G;
    const root = new THREE.Group();
    root.name = 'prison_complex';
    g.scene.add(root);
    this.root = root;
    const colliders = g.world.colliders || (g.world.colliders = []);

    // ---- материалы
    const TX = makeTextures();
    const std = (map, rough = 0.95, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: rough, ...extra });
    const M = {
      concrete: std(TX.concrete, 0.96),
      concreteDark: std(TX.concreteDark, 0.97),
      asphalt: std(TX.asphalt, 0.98),
      floor: std(TX.floor, 0.9),
      cellFloor: std(TX.cellFloor, 0.95),
      wallInt: std(TX.wallPaint, 0.94),
      cellWall: std(TX.cellWall, 0.95),
      tileWhite: std(TX.tileWhite, 0.7),
      roof: std(TX.roof, 0.97),
      steel: this.mat(0x596068, 0.55, { metalness: 0.35 }),
      steelLight: this.mat(0x8b939b, 0.5, { metalness: 0.3 }),
      bar: this.mat(0x24282d, 0.5, { metalness: 0.55 }),
      wood: this.mat(0x8a5c34, 0.86),
      woodDark: this.mat(0x684326, 0.88),
      sheet: this.mat(0xd9d5c6, 0.95),
      blanket: this.mat(0x55636f, 0.98),
      blanket2: this.mat(0x6a5a4a, 0.98),
      black: this.mat(0x1b1f24, 0.85),
      orange: this.mat(0xc26a2a, 0.92),
      skin: this.mat(0xc79068, 0.85),
      guardBlue: this.mat(0x27324a, 0.88),
      porcelain: this.mat(0xe6e8e2, 0.55),
      blue: this.mat(0x3e5a70, 0.9),
      green: this.mat(0x3f5a4a, 0.96),
      red: this.mat(0xb8322a, 0.9),
      yellow: this.mat(0xc9a227, 0.7),
      sand: this.mat(0xcfc9b8, 0.95),
      poster: this.mat(0x7a3a34, 0.9),
      poster2: this.mat(0x2f4f6a, 0.9),
      glass: this.mat(0x9fc6e8, 0.35),
      monitor: this.mat(0x2a6a8a, 0.4),
      rubber: this.mat(0x2a2c2e, 0.95),
      lamp: new THREE.MeshBasicMaterial({ color: 0xfff2c9 }),
      glow: new THREE.MeshBasicMaterial({ color: 0xffe8a8 }),
      sky: new THREE.MeshBasicMaterial({ color: 0xa9cbe6 }),
      screen: new THREE.MeshBasicMaterial({ color: 0x7fd4f0 }),
    };

    // ---- батчи геометрии по материалам
    const batches = new Map();
    const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
    const push = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => {
      _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _m4.compose(_p, _q, _s);
      geo.applyMatrix4(_m4);
      let arr = batches.get(m);
      if (!arr) { arr = []; batches.set(m, arr); }
      arr.push(geo);
    };
    const uvScale = (geo, w, h, d, su, sv) => {
      const uv = geo.attributes.uv;
      const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let f = 0; f < 6; f++) {
        const du = dims[f][0], dv = dims[f][1];
        for (let i = 0; i < 4; i++) {
          const k = f * 4 + i;
          uv.setXY(k, uv.getX(k) * du * su, uv.getY(k) * dv * sv);
        }
      }
      uv.needsUpdate = true;
    };
    // обычный бокс; текстурированные тайлятся с шагом tile метров
    const box = (w, h, d, m, x, y, z, ry = 0, tile = 2) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (m.map) uvScale(geo, w, h, d, 1 / tile, 1 / tile);
      push(geo, m, x, y, z, 0, ry, 0);
    };
    // крашеный бокс: U по длине, V на всю высоту (двухцветная стена с бордюром)
    const pbox = (w, h, d, m, x, y, z, ry = 0) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      if (m.map) uvScale(geo, w, h, d, 1 / 2.4, 1 / Math.max(0.5, h));
      push(geo, m, x, y, z, 0, ry, 0);
    };
    const cyl = (rt, rb, h, seg, m, x, y, z, rot = null) => {
      const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
      push(geo, m, x, y, z, (rot && rot.x) || 0, (rot && rot.y) || 0, (rot && rot.z) || 0);
    };
    const solid = (x1, x2, z1, z2, top, minY = G - 0.25) => {
      colliders.push({
        minX: Math.min(x1, x2), maxX: Math.max(x1, x2),
        minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2),
        top, minY,
      });
    };
    // стена вдоль Z (тонкая по X)
    const wallX = (x, z1, z2, h = 4, t = 0.3, m = M.concrete) => {
      box(t, h, Math.abs(z2 - z1), m, x, G + h / 2, (z1 + z2) / 2);
      solid(x - t / 2, x + t / 2, z1, z2, G + h);
    };
    // стена вдоль X (тонкая по Z)
    const wallZ = (z, x1, x2, h = 4, t = 0.3, m = M.concrete) => {
      box(Math.abs(x2 - x1), h, t, m, (x1 + x2) / 2, G + h / 2, z);
      solid(x1, x2, z - t / 2, z + t / 2, G + h);
    };
    // интерьерные стены (двухцветная покраска)
    const pwallX = (x, z1, z2, h = 4, t = 0.3, m = M.wallInt) => {
      pbox(t, h, Math.abs(z2 - z1), m, x, G + h / 2, (z1 + z2) / 2);
      solid(x - t / 2, x + t / 2, z1, z2, G + h);
    };
    const pwallZ = (z, x1, x2, h = 4, t = 0.3, m = M.wallInt) => {
      pbox(Math.abs(x2 - x1), h, t, m, (x1 + x2) / 2, G + h / 2, z);
      solid(x1, x2, z - t / 2, z + t / 2, G + h);
    };
    const sign = (text, w, h, x, y, z, ry = 0, opts = {}) => {
      const cw = 512;
      const lines = String(text).split('\n');
      const ch = Math.max(64, Math.round(cw * (h / w)));
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const ctx = c.getContext('2d');
      ctx.fillStyle = opts.bg || '#171c21';
      ctx.fillRect(0, 0, cw, ch);
      if (opts.border) {
        ctx.strokeStyle = opts.border;
        ctx.lineWidth = 10;
        ctx.strokeRect(6, 6, cw - 12, ch - 12);
      }
      ctx.fillStyle = opts.fg || '#e8e4d8';
      let fs = Math.round(ch / (lines.length + 0.4));
      ctx.font = `700 ${fs}px Arial, sans-serif`;
      const maxW = cw * 0.9;
      let widest = 1;
      for (const ln of lines) widest = Math.max(widest, ctx.measureText(ln).width);
      if (widest > maxW) {
        fs = Math.max(12, Math.floor(fs * maxW / widest));
        ctx.font = `700 ${fs}px Arial, sans-serif`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      lines.forEach((ln, i) => ctx.fillText(ln, cw / 2, ch / 2 + (i - (lines.length - 1) / 2) * fs * 1.08));
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.set(x, y, z);
      mesh.rotation.y = ry;
      root.add(mesh);
      return mesh;
    };

    // ================================================================ земля, плац, подъезд
    // бетонная плита комплекса (верх на G+0.03)
    box(132, 0.26, 132, M.concreteDark, X, G - 0.1, Z, 0, 3);
    // асфальт прогулочного двора
    box(118, 0.06, 70, M.asphalt, X, G + 0.005, Z + 23, 0, 3);
    // дорожка от корпуса к воротам
    box(6, 0.05, 72, M.concrete, X + 30, G + 0.03, Z + 24, 0, 2);
    // подъездная дорога снаружи (юг) — сюда выходит освобождённый
    box(14, 0.06, 34, M.asphalt, X, G + 0.005, Z + 76, 0, 3);
    box(44, 0.06, 12, M.asphalt, X + 4, G + 0.005, Z + 72, 0, 3);
    // разметка на дороге
    for (let i = 0; i < 5; i++) box(0.25, 0.02, 2.4, M.sand, X, G + 0.045, Z + 66 + i * 5);
    // бордюрные столбики у въезда
    for (const sx of [-8, 8]) for (let i = 0; i < 3; i++) {
      cyl(0.18, 0.2, 0.9, 8, M.yellow, X + sx, G + 0.45, Z + 63 + i * 5);
    }
    // наружные фонари вдоль дороги
    for (const [lx, lz] of [[X - 10, Z + 66], [X + 10, Z + 74], [X - 10, Z + 80]]) {
      cyl(0.1, 0.14, 6.2, 8, M.steel, lx, G + 3.1, lz);
      box(1.6, 0.1, 0.1, M.steel, lx + (lx < X ? 0.75 : -0.75), G + 6.2, lz);
      box(0.7, 0.14, 0.3, M.black, lx + (lx < X ? 1.4 : -1.4), G + 6.1, lz);
      box(0.55, 0.04, 0.22, M.glow, lx + (lx < X ? 1.4 : -1.4), G + 6.02, lz);
      solid(lx - 0.18, lx + 0.18, lz - 0.18, lz + 0.18, G + 6.2);
    }
    // информационный щит у въезда
    for (const sx of [-3.2, 3.2]) cyl(0.1, 0.1, 3.4, 8, M.steel, X - 12 + sx, G + 1.7, Z + 69);
    sign('ИК-5 «ЧЁРНЫЙ ДЕЛЬФИНЧИК»\nрежим общего содержания · вход по пропускам', 7.2, 1.9, X - 12, G + 3.0, Z + 69.12, 0, { bg: '#1f2c38', fg: '#f0e6c8', border: '#c9a227' });

    // ================================================================ периметр
    const PH = 7.4, PT = 1.1;
    // север
    wallZ(Z - P, X - P, X + P, PH, PT, M.concrete);
    // юг с воротами: проём 10 м по центру
    wallZ(Z + P, X - P, X - 5, PH, PT, M.concrete);
    wallZ(Z + P, X + 5, X + P, PH, PT, M.concrete);
    // запад / восток
    wallX(X - P, Z - P, Z + P, PH, PT, M.concrete);
    wallX(X + P, Z - P, Z + P, PH, PT, M.concrete);
    // пилонады и козырёк периметра
    for (let i = -5; i <= 5; i++) {
      const px = X + i * 10.5;
      if (Math.abs(px - X) > 5.5) {
        box(1.6, PH + 0.5, 1.5, M.concreteDark, px, G + (PH + 0.5) / 2, Z + P);
        box(1.6, PH + 0.5, 1.5, M.concreteDark, px, G + (PH + 0.5) / 2, Z - P);
      }
      const pz = Z + i * 10.5;
      if (Math.abs(pz - Z) > 5.5) {
        box(1.5, PH + 0.5, 1.6, M.concreteDark, X - P, G + (PH + 0.5) / 2, pz);
        box(1.5, PH + 0.5, 1.6, M.concreteDark, X + P, G + (PH + 0.5) / 2, pz);
      }
    }
    // бетонный пояс поверху стен
    box(P * 2 + 1.4, 0.35, 1.5, M.concreteDark, X, G + PH + 0.05, Z - P);
    box(P * 2 + 1.4, 0.35, 1.5, M.concreteDark, X, G + PH + 0.05, Z + P);
    box(1.5, 0.35, P * 2 + 1.4, M.concreteDark, X - P, G + PH + 0.05, Z);
    box(1.5, 0.35, P * 2 + 1.4, M.concreteDark, X + P, G + PH + 0.05, Z);
    // ворота: арка и створки из прутьев
    const gateZ = Z + P;
    solid(X - 5, X + 5, gateZ - 0.7, gateZ + 0.7, G + PH);
    box(12.4, 1.1, 1.8, M.concreteDark, X, G + PH + 0.25, gateZ);
    box(2.6, PH + 1.4, 2.6, M.concrete, X - 6.4, G + (PH + 1.4) / 2, gateZ);
    box(2.6, PH + 1.4, 2.6, M.concrete, X + 6.4, G + (PH + 1.4) / 2, gateZ);
    box(2.9, 0.4, 2.9, M.concreteDark, X - 6.4, G + PH + 1.5, gateZ);
    box(2.9, 0.4, 2.9, M.concreteDark, X + 6.4, G + PH + 1.5, gateZ);
    sign('ЧЁРНЫЙ ДЕЛЬФИНЧИК\nисправительная колония №5', 9.8, 2.1, X, G + PH - 1.7, gateZ + 0.95, 0, { border: '#c9a227', fg: '#f0e6c8' });
    for (const s of [-1, 1]) {
      const gx = X + s * 2.55;
      for (let k = 0; k < 12; k++) box(0.09, 5.8, 0.09, M.bar, gx - 2.2 + k * 0.4, G + 3.1, gateZ);
      box(4.8, 0.16, 0.18, M.bar, gx, G + 0.35, gateZ);
      box(4.8, 0.16, 0.18, M.bar, gx, G + 5.9, gateZ);
      box(4.8, 0.16, 0.18, M.bar, gx, G + 3.1, gateZ);
      box(0.18, 5.7, 0.2, M.steel, gx - 2.4, G + 3.1, gateZ);
      box(0.18, 5.7, 0.2, M.steel, gx + 2.4, G + 3.1, gateZ);
      // фонарь на столбе у ворот
      cyl(0.08, 0.1, 3.2, 8, M.steel, X + s * 7.8, G + PH + 0.6, gateZ);
      box(0.7, 0.18, 0.35, M.glow, X + s * 7.8, G + PH + 2.2, gateZ);
    }
    // колючая проволока поверху
    for (const [x1, z1, x2, z2] of [
      [X - P, Z - P, X + P, Z - P], [X - P, Z + P, X - 5.2, Z + P], [X + 5.2, Z + P, X + P, Z + P],
      [X - P, Z - P, X - P, Z + P], [X + P, Z - P, X + P, Z + P],
    ]) {
      const alongX = Math.abs(z2 - z1) < 0.01;
      const len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      for (let i = 0; i < 3; i++) {
        const mesh = new THREE.CylinderGeometry(0.035, 0.035, len, 5);
        push(mesh, M.steel, (x1 + x2) / 2, G + PH + 0.42 + i * 0.24, (z1 + z2) / 2, alongX ? 0 : Math.PI / 2, 0, alongX ? Math.PI / 2 : 0);
      }
      const n = Math.max(2, Math.round(len / 6));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        box(0.12, 1.1, 0.12, M.steel, x1 + (x2 - x1) * t, G + PH + 0.55, z1 + (z2 - z1) * t);
      }
    }
    // трафаретная надпись на внешней стороне южной стены
    sign('ИК-5 · ИСПРАВИТЕЛЬНАЯ КОЛОНИЯ', 22, 1.5, X - 24, G + 5.0, Z + P + 0.58, 0, { bg: '#8f959b', fg: '#2c3339' });
    sign('ПРОХОД ЗАПРЕЩЁН', 8, 1.2, X + 24, G + 5.0, Z + P + 0.58, 0, { bg: '#8f959b', fg: '#8e2f28' });

    // ================================================================ сторожевые вышки
    const towerSpots = [[X - 54, Z - 54], [X + 54, Z - 54], [X - 54, Z + 54], [X + 54, Z + 54]];
    for (const [tx, tz] of towerSpots) {
      for (const [ox, oz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
        cyl(0.16, 0.2, 9, 6, M.steel, tx + ox, G + 4.5, tz + oz);
        solid(tx + ox - 0.28, tx + ox + 0.28, tz + oz - 0.28, tz + oz + 0.28, G + 9);
        // крестовые связи
        box(0.07, 5.2, 0.07, M.steel, tx + ox, G + 4.6, tz + oz, 0, 1);
      }
      for (let lvl = 2.4; lvl < 8.5; lvl += 2.6) {
        box(3.4, 0.1, 0.1, M.steel, tx, G + lvl, tz - 1.6);
        box(3.4, 0.1, 0.1, M.steel, tx, G + lvl, tz + 1.6);
        box(0.1, 0.1, 3.4, M.steel, tx - 1.6, G + lvl, tz);
        box(0.1, 0.1, 3.4, M.steel, tx + 1.6, G + lvl, tz);
      }
      box(5.4, 0.28, 5.4, M.concreteDark, tx, G + 9.05, tz);
      box(4.4, 2.4, 4.4, M.concrete, tx, G + 10.4, tz);
      box(5.2, 0.28, 5.2, M.concreteDark, tx, G + 11.75, tz);
      box(4.8, 0.2, 4.8, M.steel, tx, G + 11.95, tz);
      box(0.8, 0.5, 0.8, M.steel, tx, G + 12.2, tz);
      for (const [wx, wz, ry] of [[0, 2.21, 0], [0, -2.21, Math.PI], [2.21, 0, Math.PI / 2], [-2.21, 0, -Math.PI / 2]]) {
        box(2.4, 0.9, 0.08, M.sky, tx + wx, G + 10.8, tz + wz, ry);
        box(2.6, 0.12, 0.12, M.bar, tx + wx, G + 10.3, tz + wz, ry);
      }
      // прожектор на поворотной голове
      const head = new THREE.Group();
      head.position.set(tx, G + 12.55, tz);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.5, 12), M.steel);
      lamp.rotation.x = Math.PI / 2.6;
      head.add(lamp);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.32, 12), M.glow);
      lens.position.set(0, -0.18, 0.34);
      lens.rotation.x = -Math.PI / 2.6;
      head.add(lens);
      root.add(head);
      this.towerHeads.push(head);
      // лестница
      for (let k = 0; k < 9; k++) box(0.7, 0.06, 0.06, M.steel, tx - 2.1, G + 0.6 + k * 0.95, tz + 2.0);
      box(0.06, 8.6, 0.06, M.steel, tx - 2.45, G + 4.3, tz + 2.0);
      box(0.06, 8.6, 0.06, M.steel, tx - 1.75, G + 4.3, tz + 2.0);
    }
    // ================================================================ корпус камер «БЛОК А»
    const CB_X0 = X - CB_W / 2, CB_X1 = X + CB_W / 2;
    const CB_Z0 = Z + CB_CZ - CB_D / 2, CB_Z1 = Z + CB_CZ + CB_D / 2;
    const IN_Z0 = CB_Z0 + 0.6, IN_Z1 = CB_Z1 - 0.6;
    const BAR_N = IN_Z0 + 6.2, BAR_S = BAR_N + 4.0;
    const corrZ = (BAR_N + BAR_S) / 2;
    this.cb = { CB_X0, CB_X1, CB_Z0, CB_Z1, BAR_N, BAR_S };
    // фундамент и пол
    box(CB_W + 1.6, 0.5, CB_D + 1.6, M.concreteDark, X, G - 0.1, Z + CB_CZ, 0, 3);
    box(CB_W - 1.2, 0.08, CB_D - 1.2, M.floor, X, G + 0.0, Z + CB_CZ, 0, 2);
    // наружные стены (вход с востока в коридор)
    wallZ(CB_Z0, CB_X0, CB_X1, 6.8, 0.6, M.concrete);
    wallZ(CB_Z1, CB_X0, CB_X1, 6.8, 0.6, M.concrete);
    wallX(CB_X0, CB_Z0, CB_Z1, 6.8, 0.6, M.concrete);
    wallX(CB_X1, CB_Z0, BAR_N, 6.8, 0.6, M.concrete);
    wallX(CB_X1, BAR_S, CB_Z1, 6.8, 0.6, M.concrete);
    // перемычка над входом
    box(0.6, 3.0, BAR_S - BAR_N, M.concrete, CB_X1, G + 5.3, corrZ);
    solid(CB_X1 - 0.3, CB_X1 + 0.3, BAR_N, BAR_S, G + 6.8, G + 3.9);
    // крыша, парапет и кровельное хозяйство
    box(CB_W + 1.8, 0.4, CB_D + 1.8, M.roof, X, G + 6.95, Z + CB_CZ, 0, 3);
    for (const [w, d, px, pz] of [
      [CB_W + 1.8, 0.4, X, CB_Z0 - 0.7], [CB_W + 1.8, 0.4, X, CB_Z1 + 0.7],
      [0.4, CB_D + 1.8, CB_X0 - 0.7, Z + CB_CZ], [0.4, CB_D + 1.8, CB_X1 + 0.7, Z + CB_CZ],
    ]) box(w, 1.0, d, M.concrete, px, G + 7.65, pz, 0, 2);
    // вентиляционные короба на крыше
    for (const [ux, uz] of [[X - 22, Z - 27], [X - 4, Z - 26], [X + 18, Z - 27]]) {
      box(4.2, 1.3, 2.4, M.steelLight, ux, G + 7.8, uz);
      box(4.4, 0.16, 2.6, M.steel, ux, G + 8.5, uz);
      for (let k = 0; k < 4; k++) box(0.08, 0.9, 2.5, M.steel, ux - 1.6 + k * 1.05, G + 8.5, uz);
      box(0.9, 0.9, 0.9, M.steel, ux + 2.4, G + 7.6, uz);
    }
    // водонапорный бак на опорах
    for (const [ox, oz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) cyl(0.1, 0.1, 1.4, 6, M.steel, X + 28 + ox, G + 7.8, Z - 28 + oz);
    cyl(1.8, 1.8, 2.6, 14, M.steelLight, X + 28, G + 9.6, Z - 28);
    cyl(0.2, 1.9, 0.6, 14, M.steel, X + 28, G + 11.2, Z - 28);
    // антенна и трубы
    cyl(0.06, 0.08, 5.5, 6, M.steel, X - 30, G + 10.2, Z - 28);
    box(1.8, 0.06, 0.06, M.steel, X - 30, G + 12.4, Z - 28);
    box(1.2, 0.06, 0.06, M.steel, X - 30, G + 11.8, Z - 28);
    box(0.06, 0.06, 1.4, M.steel, X - 30, G + 11.1, Z - 28);
    // вытяжные трубы
    for (const px of [X - 12, X + 8, X + 20]) {
      cyl(0.22, 0.22, 1.8, 8, M.steel, px, G + 7.95, Z - 17.5);
      cyl(0.4, 0.4, 0.18, 8, M.steel, px, G + 8.9, Z - 17.5);
    }
    // фасад (юг): пилястры, карниз, водосточные трубы, окна с решётками, вывеска
    for (let i = 0; i <= 8; i++) {
      const fx = CB_X0 + (CB_W * i) / 8;
      box(1.1, 6.8, 0.28, M.concreteDark, fx, G + 3.4, CB_Z1 + 0.38, 0, 2);
    }
    box(CB_W + 0.8, 0.42, 0.5, M.concreteDark, X, G + 6.55, CB_Z1 + 0.42, 0, 2);
    box(CB_W + 0.4, 0.3, 0.3, M.concrete, X, G + 0.15, CB_Z1 + 0.34, 0, 2);
    for (const px of [X - 34, X + 34]) {
      cyl(0.11, 0.11, 6.6, 8, M.steel, px, G + 3.3, CB_Z1 + 0.55);
      cyl(0.16, 0.11, 0.5, 8, M.steel, px, G + 0.2, CB_Z1 + 0.55);
    }
    sign('БЛОК «А» · КАМЕРЫ', 12, 1.7, X, G + 5.55, CB_Z1 + 0.63, 0, { bg: '#26333f', border: '#c9a227', fg: '#f0e6c8' });
    for (let i = 0; i < CELLS; i++) {
      const cx = X - CB_W / 2 + 0.6 + CELL_W * (i + 0.5);
      // наружная рамка окна южного ряда
      box(1.45, 1.02, 0.12, M.concreteDark, cx, G + 2.55, CB_Z1 + 0.34);
      box(1.2, 0.78, 0.14, M.sky, cx, G + 2.55, CB_Z1 + 0.37);
      for (let k = 0; k < 4; k++) box(0.05, 0.8, 0.16, M.bar, cx - 0.42 + k * 0.28, G + 2.55, CB_Z1 + 0.4);
      box(1.55, 0.1, 0.24, M.concrete, cx, G + 3.06, CB_Z1 + 0.38);
    }
    // наружные стены северного фасада: окна с решётками северного ряда
    for (let i = 0; i < CELLS; i++) {
      const cx = X - CB_W / 2 + 0.6 + CELL_W * (i + 0.5);
      box(1.45, 1.02, 0.12, M.concreteDark, cx, G + 2.55, CB_Z0 - 0.34);
      box(1.2, 0.78, 0.14, M.sky, cx, G + 2.55, CB_Z0 - 0.37);
      for (let k = 0; k < 4; k++) box(0.05, 0.8, 0.16, M.bar, cx - 0.42 + k * 0.28, G + 2.55, CB_Z0 - 0.4);
      box(1.55, 0.1, 0.24, M.concrete, cx, G + 3.06, CB_Z0 - 0.38);
    }
    // козырёк и крыльцо входа (восток)
    box(7.2, 0.3, 5.4, M.concreteDark, CB_X1 + 2.8, G + 3.85, corrZ, 0, 2);
    for (const oz of [-2.3, 2.3]) {
      cyl(0.15, 0.17, 3.8, 8, M.steel, CB_X1 + 5.6, G + 1.9, corrZ + oz);
      solid(CB_X1 + 5.4, CB_X1 + 5.8, corrZ + oz - 0.2, corrZ + oz + 0.2, G + 3.8);
    }
    box(7.2, 0.16, 5.6, M.concrete, CB_X1 + 2.8, G + 0.06, corrZ, 0, 2);
    // ступени крыльца
    box(7.6, 0.14, 1.2, M.concreteDark, CB_X1 + 6.4, G + 0.02, corrZ, 0, 2);
    sign('БЛОК «А»\nкамеры', 3.8, 1.5, CB_X1 + 0.34, G + 5.0, corrZ, Math.PI / 2, { bg: '#26333f', border: '#c9a227', fg: '#f0e6c8' });
    sign('ВХОД', 1.6, 0.55, CB_X1 + 0.34, G + 3.45, corrZ, Math.PI / 2, { bg: '#e8e2cf', fg: '#22282e' });

    // потолок коридора и камер (раздельные плиты)
    box(CB_W - 1.2, 0.12, CB_D - 1.2, M.concrete, X, G + CORR_H + 0.06, Z + CB_CZ, 0, 3);
    box(CB_W - 1.2, 0.1, 6.2, M.concrete, X, G + CELL_H + 0.05, IN_Z0 + 3.1, 0, 3);
    box(CB_W - 1.2, 0.1, 6.6, M.concrete, X, G + CELL_H + 0.05, IN_Z1 - 3.3, 0, 3);
    solid(CB_X0, CB_X1, CB_Z0, CB_Z1, G + CORR_H + 0.2, G + CORR_H);

    // внутренние облицовки наружных стен камер (двухцветная покраска)
    pbox(CB_W - 1.2, CELL_H, 0.06, M.cellWall, X, G + CELL_H / 2, IN_Z0 + 0.02);
    pbox(CB_W - 1.2, CELL_H, 0.06, M.cellWall, X, G + CELL_H / 2, IN_Z1 - 0.02);
    // торцевые стены камер (запад/восток) изнутри
    pbox(0.06, CELL_H, 6.2, M.cellWall, CB_X0 + 0.62, G + CELL_H / 2, IN_Z0 + 3.1);
    pbox(0.06, CELL_H, 6.2, M.cellWall, CB_X1 - 0.62, G + CELL_H / 2, IN_Z0 + 3.1);
    pbox(0.06, CELL_H, 6.6, M.cellWall, CB_X0 + 0.62, G + CELL_H / 2, IN_Z1 - 3.3);
    pbox(0.06, CELL_H, 6.6, M.cellWall, CB_X1 - 0.62, G + CELL_H / 2, IN_Z1 - 3.3);

    // перегородки камер, решётки, мебель
    const cellSign = (n, x, z, ry) => sign(String(n), 0.56, 0.56, x, G + 3.05, z, ry, { bg: '#20262c', fg: '#d9c98a', border: '#5b4c22' });
    for (const side of [-1, 1]) {
      const isNorth = side < 0;
      const backZ = isNorth ? IN_Z0 : IN_Z1;
      const frontZ = isNorth ? BAR_N : BAR_S;
      const into = isNorth ? -1 : 1;
      const rowTag = isNorth ? 'n' : 's';
      const cellDepth = Math.abs(frontZ - backZ);
      for (let i = 0; i <= CELLS; i++) {
        const px = X - CB_W / 2 + 0.6 + CELL_W * i;
        pbox(0.16, CELL_H, cellDepth, M.cellWall, px, G + CELL_H / 2, (frontZ + backZ) / 2);
        solid(px - 0.08, px + 0.08, backZ, frontZ, G + CELL_H);
      }
      for (let i = 0; i < CELLS; i++) {
        const cx = X - CB_W / 2 + 0.6 + CELL_W * (i + 0.5);
        const open = this.openCells.has(rowTag + (i + 1));
        // пол камеры
        box(CELL_W - 0.2, 0.05, cellDepth - 0.1, M.cellFloor, cx, G + 0.02, (frontZ + backZ) / 2, 0, 1.5);
        // решётка
        if (!open) {
          for (let k = 1; k < 16; k++) {
            const bx = cx - CELL_W / 2 + 0.18 + (CELL_W - 0.36) * (k / 16);
            box(0.055, 3.15, 0.055, M.bar, bx, G + 0.05 + 3.15 / 2, frontZ);
          }
          solid(cx - CELL_W / 2 + 0.1, cx + CELL_W / 2 - 0.1, frontZ - 0.06, frontZ + 0.06, G + 3.2);
        } else {
          // открытая дверь-решётка, откинутая внутрь камеры
          const hingeX = cx - CELL_W / 2 + 0.2;
          const ang = -into * 1.35;
          const cs = Math.cos(ang), sn = Math.sin(ang);
          const toW = (lx, lz) => ({ x: hingeX + lx * cs + lz * sn, z: frontZ - lx * sn + lz * cs });
          for (let k = 0; k < 10; k++) {
            const p = toW(0.22 + k * 0.55, 0);
            const geo = new THREE.BoxGeometry(0.055, 3.0, 0.055);
            push(geo, M.bar, p.x, G + 1.55, p.z, 0, ang, 0);
          }
          for (const yy of [0.35, 2.95]) {
            const p = toW((CELL_W - 0.35) / 2, 0);
            const geo = new THREE.BoxGeometry(CELL_W - 0.35, 0.07, 0.07);
            push(geo, M.bar, p.x, G + yy, p.z, 0, ang, 0);
          }
        }
        // стойки и балки решётки
        box(0.12, 3.25, 0.12, M.steel, cx - CELL_W / 2 + 0.08, G + 1.62, frontZ);
        box(0.12, 3.25, 0.12, M.steel, cx + CELL_W / 2 - 0.08, G + 1.62, frontZ);
        box(CELL_W - 0.3, 0.1, 0.1, M.bar, cx, G + 0.32, frontZ);
        box(CELL_W - 0.3, 0.1, 0.1, M.bar, cx, G + 2.98, frontZ);
        // синяя полоса на решётке (только у закрытых камер)
        if (!open) box(CELL_W - 0.2, 0.28, 0.04, M.blue, cx, G + 1.25, frontZ + (isNorth ? 0.08 : -0.08));
        // номер камеры над входом
        cellSign(i + 1 + (isNorth ? 0 : CELLS), cx, frontZ + (isNorth ? 0.09 : -0.09), isNorth ? 0 : Math.PI);

        // ---- мебель камеры
        // двухъярусная койка у задней стены
        const bunkX = cx - 0.4;
        const bunkZ = backZ - into * 1.15;
        for (const yy of [0.62, 1.42]) {
          box(3.3, 0.1, 0.95, M.steel, bunkX, G + yy, bunkZ);
          box(3.1, 0.14, 0.84, M.sheet, bunkX, G + yy + 0.11, bunkZ);
          box(0.62, 0.13, 0.5, M.sand, bunkX - 1.1, G + yy + 0.2, bunkZ);
          box(1.9, 0.05, 0.86, (i % 2) ? M.blanket : M.blanket2, bunkX + 0.55, G + yy + 0.19, bunkZ);
        }
        for (const [lx, lz] of [[-1.55, -0.4], [1.55, -0.4], [-1.55, 0.4], [1.55, 0.4]]) {
          cyl(0.05, 0.05, 1.5, 6, M.steel, bunkX + lx, G + 0.75, bunkZ + lz);
        }
        solid(bunkX - 1.7, bunkX + 1.7, bunkZ - 0.55, bunkZ + 0.55, G + 1.55);
        // лестница койки
        for (let k = 0; k < 3; k++) box(0.45, 0.05, 0.05, M.steel, bunkX + 1.62, G + 0.75 + k * 0.28, bunkZ);
        // унитаз
        const tX = cx + 2.25, tZ = frontZ + into * 0.55;
        cyl(0.28, 0.32, 0.5, 10, M.porcelain, tX, G + 0.55, tZ);
        box(0.5, 0.22, 0.62, M.porcelain, tX, G + 0.86, tZ);
        box(0.42, 0.06, 0.5, M.steel, tX, G + 0.98, tZ);
        solid(tX - 0.35, tX + 0.35, tZ - 0.4, tZ + 0.4, G + 1.0);
        // раковина
        box(0.55, 0.16, 0.42, M.porcelain, tX - 0.95, G + 1.0, tZ - into * 0.1);
        cyl(0.03, 0.03, 0.25, 6, M.steel, tX - 0.95, G + 1.2, tZ - into * 0.1);
        // стол и табурет
        const dX = cx - 2.0, dZ = frontZ + into * 1.5;
        box(0.9, 0.08, 0.9, M.wood, dX, G + 0.82, dZ);
        for (const [ox, oz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
          box(0.07, 0.8, 0.07, M.steel, dX + ox, G + 0.4, dZ + oz);
        }
        solid(dX - 0.5, dX + 0.5, dZ - 0.5, dZ + 0.5, G + 0.85);
        cyl(0.2, 0.2, 0.08, 8, M.wood, dX, G + 0.48, dZ + into * 0.85);
        cyl(0.04, 0.04, 0.45, 6, M.steel, dX, G + 0.24, dZ + into * 0.85);
        // полка, кружка, постер
        box(1.5, 0.06, 0.3, M.wood, cx + 0.2, G + 1.95, backZ - into * 0.35);
        cyl(0.07, 0.06, 0.16, 8, M.steel, cx - 0.1, G + 2.06, backZ - into * 0.35);
        box(0.4, 0.06, 0.25, M.blue, cx + 0.6, G + 2.02, backZ - into * 0.35);
        box(0.75, 0.95, 0.02, (i % 3 === 0) ? M.poster : M.poster2, cx + 1.1, G + 1.85, backZ - into * 0.14);
        // окно с решёткой
        const winZ = (isNorth ? CB_Z0 + 0.3 : CB_Z1 - 0.3) + into * -0.04;
        box(1.15, 0.72, 0.05, M.sky, cx, G + 2.55, winZ);
        for (let k = 0; k < 4; k++) box(0.045, 0.72, 0.06, M.bar, cx - 0.42 + k * 0.28, G + 2.55, winZ - into * 0.04);
        box(1.3, 0.08, 0.18, M.concrete, cx, G + 2.95, winZ - into * 0.02);
        box(1.3, 0.08, 0.22, M.concreteDark, cx, G + 2.15, winZ - into * 0.02);
        // лампа в камере
        box(0.42, 0.05, 0.42, M.lamp, cx, G + CELL_H - 0.06, (frontZ + backZ) / 2);
      }
    }

    // ---- коридор
    // пол коридора плиткой и ковровая дорожка
    box(CB_W - 1.4, 0.03, 3.6, M.floor, X, G + 0.05, corrZ, 0, 1.6);
    box(CB_W - 8, 0.025, 0.9, M.blue, X, G + 0.07, corrZ, 0, 1.6);
    // потолочные лампы
    for (let i = 0; i < 12; i++) {
      const lx = X - 33 + i * 6;
      box(1.7, 0.06, 0.3, M.lamp, lx, G + CORR_H - 0.12, corrZ);
      box(1.9, 0.1, 0.42, M.steel, lx, G + CORR_H - 0.05, corrZ);
    }
    // трубы под потолком
    for (const pz of [BAR_N + 0.45, BAR_S - 0.45]) {
      const pipe = new THREE.CylinderGeometry(0.07, 0.07, CB_W - 1.6, 8);
      push(pipe, M.steel, X, G + CORR_H - 0.35, pz, 0, 0, Math.PI / 2);
    }
    for (let i = 0; i < 7; i++) box(0.12, 0.3, 0.12, M.steel, X - 32 + i * 11, G + CORR_H - 0.2, BAR_N + 0.45);
    // скамейки в коридоре
    for (const bx of [X - 20, X + 2]) {
      box(2.4, 0.1, 0.55, M.wood, bx, G + 0.55, corrZ + 1.1);
      for (const ox of [-1.0, 1.0]) box(0.1, 0.5, 0.5, M.steel, bx + ox, G + 0.28, corrZ + 1.1);
      solid(bx - 1.2, bx + 1.2, corrZ + 0.82, corrZ + 1.38, G + 0.6);
    }
    // доски на стене коридора
    sign('РЕЖИМ ДНЯ\n06:00 подъём · 07:00 завтрак\n12:00 обед · 18:00 ужин\n22:00 отбой', 4.4, 2.0, X - 8, G + 2.35, BAR_S - 0.11, Math.PI, { bg: '#e8e2cf', fg: '#22282e', border: '#7a6a3a' });
    sign('ПРАВИЛА\n1. Соблюдай тишину\n2. Не покидай камеру\n3. Охрана всегда права', 3.4, 1.7, X - 26, G + 2.35, BAR_S - 0.11, Math.PI, { bg: '#e8e2cf', fg: '#22282e', border: '#7a6a3a' });
    sign('КАМЕРЫ 1–12', 2.2, 0.6, X - 34.86, G + 3.45, corrZ - 1.0, Math.PI / 2, { bg: '#26333f', border: '#c9a227' });
    sign('КАМЕРЫ 13–24', 2.2, 0.6, X - 34.86, G + 3.45, corrZ + 1.0, Math.PI / 2, { bg: '#26333f', border: '#c9a227' });
    // стол охраны у входа
    box(2.6, 0.1, 1.0, M.wood, X + 31.5, G + 0.95, corrZ + 0.9);
    for (const [ox, oz] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) box(0.08, 0.9, 0.08, M.steel, X + 31.5 + ox, G + 0.47, corrZ + 0.9 + oz);
    box(0.75, 0.5, 0.06, M.black, X + 31.0, G + 1.35, corrZ + 0.95, -0.4);
    box(0.6, 0.36, 0.02, M.screen, X + 31.0, G + 1.35, corrZ + 0.98, -0.4);
    box(0.7, 0.45, 0.6, M.steel, X + 31.5, G + 0.45, corrZ + 0.9);
    solid(X + 30.1, X + 32.9, corrZ + 0.35, corrZ + 1.45, G + 1.0);
    cyl(0.3, 0.28, 0.75, 10, M.black, X + 34.2, G + 0.62, BAR_N + 0.8);
    // урна и огнетушитель
    cyl(0.24, 0.26, 0.7, 10, M.steel, X - 30, G + 0.62, corrZ - 1.2);
    cyl(0.09, 0.09, 0.55, 8, M.red, X + 28, G + 1.2, BAR_N + 0.25);
    // радиаторы отопления
    for (let i = 0; i < 6; i++) {
      const rx = X - 28 + i * 11;
      box(1.6, 0.6, 0.12, M.steelLight, rx, G + 0.75, BAR_N + 0.16);
    }
    // тёплый свет коридора
    for (const lx of [X - 18, X + 14]) {
      const pl = new THREE.PointLight(0xffe2b8, 16, 22, 1.6);
      pl.position.set(lx, G + 3.4, corrZ);
      root.add(pl);
    }
    // ================================================================ столовая с кухней
    const MH = { x: X + 34, z: Z + 28, w: 30, d: 20, h: 4.6 };
    const MH_X0 = MH.x - MH.w / 2, MH_X1 = MH.x + MH.w / 2;
    const MH_Z0 = MH.z - MH.d / 2, MH_Z1 = MH.z + MH.d / 2;
    box(MH.w + 1.0, 0.45, MH.d + 1.0, M.concreteDark, MH.x, G - 0.1, MH.z, 0, 3);
    box(MH.w - 1.0, 0.08, MH.d - 1.0, M.floor, MH.x, G + 0.0, MH.z, 0, 1.6);
    // стены с дверью на запад (в двор)
    pwallZ(MH_Z0, MH_X0, MH_X1, MH.h, 0.5, M.wallInt);
    pwallZ(MH_Z1, MH_X0, MH_X1, MH.h, 0.5, M.wallInt);
    pwallX(MH_X1, MH_Z0, MH_Z1, MH.h, 0.5, M.wallInt);
    pwallX(MH_X0, MH_Z0, Z + 26, MH.h, 0.5, M.wallInt);
    pwallX(MH_X0, Z + 30, MH_Z1, MH.h, 0.5, M.wallInt);
    pbox(0.5, 1.0, 4, M.wallInt, MH_X0, G + 4.1, Z + 28);
    solid(MH_X0 - 0.25, MH_X0 + 0.25, Z + 26, Z + 30, G + 4.6, G + 3.6);
    box(MH.w + 0.8, 0.3, MH.d + 0.8, M.concreteDark, MH.x, G + MH.h + 0.15, MH.z, 0, 3);
    // крышные вентиляторы столовой
    for (const [vx, vz] of [[X + 26, Z + 22], [X + 38, Z + 22], [X + 44, Z + 32]]) {
      box(1.6, 0.7, 1.6, M.steel, vx, G + MH.h + 0.65, vz);
      box(1.9, 0.12, 1.9, M.steelLight, vx, G + MH.h + 1.05, vz);
    }
    sign('СТОЛОВАЯ', 4.2, 1.2, MH_X0 - 0.28, G + 3.45, Z + 28, -Math.PI / 2, { bg: '#26333f', border: '#c9a227' });
    // окна столовой (восток и юг)
    for (const wz of [Z + 23, Z + 33]) {
      box(0.14, 1.3, 2.0, M.concreteDark, MH_X1 + 0.24, G + 2.6, wz);
      box(0.16, 1.05, 1.75, M.sky, MH_X1 + 0.26, G + 2.6, wz);
      for (let k = 0; k < 4; k++) box(0.18, 1.05, 0.05, M.bar, MH_X1 + 0.27, G + 2.6, wz - 0.65 + k * 0.43);
    }
    for (const wx of [X + 25, X + 34, X + 43]) {
      box(2.0, 1.3, 0.14, M.concreteDark, wx, G + 2.6, MH_Z1 + 0.24);
      box(1.75, 1.05, 0.16, M.sky, wx, G + 2.6, MH_Z1 + 0.26);
      for (let k = 0; k < 4; k++) box(0.05, 1.05, 0.18, M.bar, wx - 0.65 + k * 0.43, G + 2.6, MH_Z1 + 0.27);
    }
    // плитка на стенах кухни
    box(MH.w - 1.4, 2.4, 0.06, M.tileWhite, MH.x, G + 1.2, MH_Z0 + 0.28, 0, 1.2);
    box(0.06, 2.4, 7.4, M.tileWhite, MH_X0 + 0.28, G + 1.2, MH_Z0 + 4.2, 0, 1.2);
    box(0.06, 2.4, 7.4, M.tileWhite, MH_X1 - 0.28, G + 1.2, MH_Z0 + 4.2, 0, 1.2);
    // перегородка кухни с проёмом для раздачи
    pwallZ(MH_Z0 + 8, MH_X0 + 0.5, X + 26, 3.0, 0.3, M.wallInt);
    pwallZ(MH_Z0 + 8, X + 34, MH_X1 - 0.5, 3.0, 0.3, M.wallInt);
    box(8, 1.0, 0.35, M.steel, X + 30, G + 2.5, MH_Z0 + 8);
    sign('РАЗДАЧА', 3.2, 0.7, X + 30, G + 3.2, MH_Z0 + 8.22, 0, { bg: '#22303a', fg: '#ffe9b0' });
    // раздаточная стойка с подносами
    box(8.2, 0.9, 0.9, M.steel, X + 30, G + 0.75, MH_Z0 + 8.7);
    box(8.2, 0.08, 1.0, M.steelLight, X + 30, G + 1.25, MH_Z0 + 8.7);
    for (let k = 0; k < 4; k++) box(1.2, 0.05, 0.6, M.steelLight, X + 27 + k * 2, G + 1.32, MH_Z0 + 8.7);
    solid(X + 25.8, X + 34.2, MH_Z0 + 8.2, MH_Z0 + 9.2, G + 1.3);
    // кухня: плиты, вытяжки, котлы, холодильник, остров, мойка
    for (let i = 0; i < 3; i++) {
      const sx = X + 24 + i * 3.4;
      box(2.4, 0.9, 1.2, M.steel, sx, G + 0.75, MH_Z0 + 1.4);
      for (let b = 0; b < 4; b++) cyl(0.16, 0.16, 0.06, 10, M.black, sx - 0.75 + (b % 2) * 1.5, G + 1.23, MH_Z0 + 1.1 + Math.floor(b / 2) * 0.6);
      box(2.5, 1.1, 1.4, M.steelLight, sx, G + 2.3, MH_Z0 + 1.4);
      box(2.2, 0.7, 0.08, M.steel, sx, G + 2.2, MH_Z0 + 2.12);
      solid(sx - 1.25, sx + 1.25, MH_Z0 + 0.8, MH_Z0 + 2.0, G + 1.25);
    }
    for (let i = 0; i < 2; i++) {
      const px = X + 36 + i * 2.2;
      cyl(0.55, 0.6, 1.1, 14, M.steel, px, G + 1.15, MH_Z0 + 1.5);
      cyl(0.5, 0.5, 0.08, 14, M.black, px, G + 1.72, MH_Z0 + 1.5);
      solid(px - 0.6, px + 0.6, MH_Z0 + 0.9, MH_Z0 + 2.1, G + 1.7);
    }
    box(3.2, 2.4, 1.2, M.porcelain, X + 42, G + 1.2, MH_Z0 + 1.6);
    box(0.06, 1.2, 0.9, M.steel, X + 40.38, G + 1.4, MH_Z0 + 1.6);
    box(0.08, 0.5, 0.12, M.steel, X + 40.36, G + 1.3, MH_Z0 + 1.2);
    box(0.08, 0.5, 0.12, M.steel, X + 40.36, G + 1.3, MH_Z0 + 2.0);
    solid(X + 40.3, X + 43.7, MH_Z0 + 0.9, MH_Z0 + 2.3, G + 2.4);
    // кухонный остров
    box(6.5, 0.9, 1.5, M.steel, X + 30, G + 0.75, MH_Z0 + 4.0);
    box(6.5, 0.08, 1.6, M.steelLight, X + 30, G + 1.22, MH_Z0 + 4.0);
    for (let i = 0; i < 3; i++) box(0.5, 0.18, 0.4, M.woodDark, X + 28 + i * 2, G + 1.36, MH_Z0 + 4.0);
    solid(X + 26.7, X + 33.3, MH_Z0 + 3.2, MH_Z0 + 4.8, G + 1.3);
    // мойка
    box(1.6, 0.85, 1.0, M.steel, X + 21.4, G + 0.72, MH_Z0 + 1.4);
    box(1.4, 0.08, 0.8, M.steelLight, X + 21.4, G + 1.18, MH_Z0 + 1.4);
    cyl(0.03, 0.03, 0.5, 6, M.steel, X + 21.4, G + 1.45, MH_Z0 + 1.05);
    solid(X + 20.6, X + 22.2, MH_Z0 + 0.9, MH_Z0 + 1.9, G + 1.2);
    // столы в зале с табуретками
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 2; col++) {
        const tx = X + 25 + col * 8.4, tz = MH_Z0 + 11.5 + row * 2.8;
        box(3.2, 0.1, 1.0, M.wood, tx, G + 0.82, tz);
        for (const [ox, oz] of [[-1.4, -0.35], [1.4, -0.35], [-1.4, 0.35], [1.4, 0.35]]) box(0.08, 0.78, 0.08, M.steel, tx + ox, G + 0.4, tz + oz);
        for (const s of [-1, 1]) {
          box(3.4, 0.08, 0.4, M.wood, tx, G + 0.48, tz + s * 0.85);
          box(3.4, 0.35, 0.06, M.wood, tx, G + 0.7, tz + s * 1.02);
        }
        solid(tx - 1.7, tx + 1.7, tz - 0.5, tz + 0.5, G + 0.9);
        solid(tx - 1.7, tx + 1.7, tz - 1.1, tz - 0.7, G + 0.55);
        solid(tx - 1.7, tx + 1.7, tz + 0.7, tz + 1.1, G + 0.55);
        // солонка и поднос
        cyl(0.06, 0.07, 0.16, 8, M.steel, tx, G + 0.95, tz);
        box(0.9, 0.03, 0.55, M.steelLight, tx + 0.9, G + 0.89, tz);
      }
    }
    sign('МЕНЮ\nсуп · каша · чай', 2.6, 1.4, MH_X1 - 0.28, G + 2.6, MH_Z1 - 4, -Math.PI / 2, { bg: '#e8e2cf', fg: '#22282e' });
    for (let i = 0; i < 4; i++) box(1.4, 0.06, 0.26, M.lamp, X + 23 + i * 7, G + MH.h - 0.15, MH.z + 3);
    for (let i = 0; i < 2; i++) box(1.2, 0.06, 0.24, M.lamp, X + 24 + i * 10, G + MH.h - 0.15, MH_Z0 + 4.4);
    const mhLight = new THREE.PointLight(0xffe6c2, 16, 26, 1.6);
    mhLight.position.set(X + 30, G + 3.8, Z + 31);
    root.add(mhLight);

    // ================================================================ офис охраны
    const AD = { x: X - 38, z: Z + 26, w: 18, d: 14, h: 4.2 };
    const AD_X0 = AD.x - AD.w / 2, AD_X1 = AD.x + AD.w / 2;
    const AD_Z0 = AD.z - AD.d / 2, AD_Z1 = AD.z + AD.d / 2;
    box(AD.w + 0.9, 0.45, AD.d + 0.9, M.concreteDark, AD.x, G - 0.1, AD.z, 0, 3);
    box(AD.w - 0.8, 0.08, AD.d - 0.8, M.floor, AD.x, G + 0.0, AD.z, 0, 1.6);
    pwallZ(AD_Z0, AD_X0, AD_X1, AD.h, 0.45, M.wallInt);
    pwallZ(AD_Z1, AD_X0, AD_X1, AD.h, 0.45, M.wallInt);
    pwallX(AD_X0, AD_Z0, AD_Z1, AD.h, 0.45, M.wallInt);
    pwallX(AD_X1, AD_Z0, Z + 25, AD.h, 0.45, M.wallInt);
    pwallX(AD_X1, Z + 27, AD_Z1, AD.h, 0.45, M.wallInt);
    pbox(0.45, 0.9, 2, M.wallInt, AD_X1, G + 3.75, Z + 26);
    solid(AD_X1 - 0.22, AD_X1 + 0.22, Z + 25, Z + 27, G + AD.h, G + 3.3);
    box(AD.w + 0.7, 0.3, AD.d + 0.7, M.concreteDark, AD.x, G + AD.h + 0.15, AD.z, 0, 3);
    box(1.8, 0.6, 1.4, M.steel, AD.x - 4, G + AD.h + 0.6, AD.z);
    sign('ОХРАНА', 3.0, 0.9, AD_X1 + 0.26, G + 3.3, Z + 26, Math.PI / 2, { bg: '#26333f', border: '#c9a227' });
    // окна офиса
    for (const [wx, wz, ry] of [[AD_X1 + 0.24, Z + 30.5, 0], [AD.x - 4, AD_Z1 + 0.24, 1], [AD.x + 4, AD_Z1 + 0.24, 1]]) {
      if (ry === 0) {
        box(0.14, 1.2, 1.7, M.concreteDark, wx, G + 2.4, wz);
        box(0.16, 0.95, 1.45, M.sky, wx + 0.02, G + 2.4, wz);
        for (let k = 0; k < 3; k++) box(0.18, 0.95, 0.05, M.bar, wx + 0.03, G + 2.4, wz - 0.5 + k * 0.5);
      } else {
        box(1.7, 1.2, 0.14, M.concreteDark, wx, G + 2.4, wz);
        box(1.45, 0.95, 0.16, M.sky, wx, G + 2.4, wz + 0.02);
        for (let k = 0; k < 3; k++) box(0.05, 0.95, 0.18, M.bar, wx - 0.5 + k * 0.5, G + 2.4, wz + 0.03);
      }
    }
    // столы с мониторами и стулья
    for (let i = 0; i < 2; i++) {
      const dx = AD.x - 3.5 + i * 6.5, dz = AD.z + 1.5;
      box(2.6, 0.1, 1.0, M.wood, dx, G + 0.95, dz);
      for (const [ox, oz] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) box(0.07, 0.9, 0.07, M.steel, dx + ox, G + 0.47, dz + oz);
      for (let m = 0; m < 2; m++) {
        box(0.7, 0.45, 0.06, M.black, dx - 0.6 + m * 1.2, G + 1.35, dz - 0.1, -0.3);
        box(0.56, 0.32, 0.02, M.screen, dx - 0.6 + m * 1.2, G + 1.35, dz - 0.05, -0.3);
        box(0.16, 0.04, 0.12, M.black, dx - 0.6 + m * 1.2, G + 1.05, dz - 0.1);
      }
      box(0.5, 0.06, 0.2, M.black, dx + 0.2, G + 1.03, dz + 0.25);
      // стул
      cyl(0.3, 0.3, 0.08, 8, M.black, dx + 0.2, G + 0.5, dz + 0.95);
      box(0.5, 0.5, 0.08, M.black, dx + 0.2, G + 0.85, dz + 1.2);
      cyl(0.05, 0.05, 0.45, 6, M.steel, dx + 0.2, G + 0.25, dz + 0.95);
      solid(dx - 1.3, dx + 1.3, dz - 0.5, dz + 0.5, G + 1.0);
    }
    // шкафчики, сейф, кофе, доска
    for (let i = 0; i < 4; i++) {
      const lx = AD_X0 + 1.0;
      box(0.6, 2.0, 1.0, this.mat(0x4f6272, 0.8), lx, G + 1.05, AD_Z0 + 2.2 + i * 1.15);
      box(0.04, 0.12, 0.12, M.steelLight, lx + 0.32, G + 1.55, AD_Z0 + 2.2 + i * 1.15);
      box(0.03, 0.3, 0.7, this.mat(0x435464, 0.85), lx + 0.31, G + 1.85, AD_Z0 + 2.2 + i * 1.15);
      solid(lx - 0.35, lx + 0.35, AD_Z0 + 1.65 + i * 1.15, AD_Z0 + 2.75 + i * 1.15, G + 2.1);
    }
    box(2.2, 1.8, 0.8, M.black, AD.x + 5.4, G + 0.95, AD_Z0 + 1.0);
    box(0.06, 0.7, 0.5, M.steelLight, AD.x + 4.27, G + 1.2, AD_Z0 + 1.0);
    cyl(0.14, 0.14, 0.08, 8, M.steel, AD.x + 4.24, G + 1.3, AD_Z0 + 1.0, { z: Math.PI / 2 });
    solid(AD.x + 4.3, AD.x + 6.5, AD_Z0 + 0.6, AD_Z0 + 1.4, G + 1.9);
    // кофемашина и тумба
    box(0.9, 0.9, 0.6, M.woodDark, AD_X1 - 1.2, G + 0.5, AD_Z1 - 1.0);
    box(0.45, 0.5, 0.4, M.black, AD_X1 - 1.2, G + 1.2, AD_Z1 - 1.0);
    box(0.35, 0.2, 0.32, M.steelLight, AD_X1 - 1.2, G + 1.0, AD_Z1 - 0.82);
    // сейсмический сейф с оружием + стойка с рациями
    box(0.8, 1.5, 0.5, M.steel, AD_X0 + 1.0, G + 0.8, AD_Z1 - 1.0);
    sign('СВОДКА\nсмена 3 · побегов: 0', 2.6, 1.2, AD_X0 + 0.27, G + 2.5, AD.z, Math.PI / 2, { bg: '#1e2a33', fg: '#cfe8f2' });
    box(1.0, 0.06, 0.3, M.lamp, AD.x, G + AD.h - 0.12, AD.z);
    const adLight = new THREE.PointLight(0xffe6c2, 14, 20, 1.6);
    adLight.position.set(AD.x, G + 3.4, AD.z);
    root.add(adLight);

    // ================================================================ медпункт
    const MD = { x: X - 30, z: Z + 46, w: 18, d: 12, h: 4.2 };
    const MD_X0 = MD.x - MD.w / 2, MD_X1 = MD.x + MD.w / 2;
    const MD_Z0 = MD.z - MD.d / 2, MD_Z1 = MD.z + MD.d / 2;
    box(MD.w + 0.9, 0.45, MD.d + 0.9, M.concreteDark, MD.x, G - 0.1, MD.z, 0, 3);
    box(MD.w - 0.8, 0.08, MD.d - 0.8, M.floor, MD.x, G + 0.0, MD.z, 0, 1.6);
    pwallZ(MD_Z0, MD_X0, MD_X1, MD.h, 0.45, M.wallInt);
    pwallZ(MD_Z1, MD_X0, MD_X1, MD.h, 0.45, M.wallInt);
    pwallX(MD_X0, MD_Z0, MD_Z1, MD.h, 0.45, M.wallInt);
    pwallX(MD_X1, MD_Z0, Z + 44, MD.h, 0.45, M.wallInt);
    pwallX(MD_X1, Z + 47, MD_Z1, MD.h, 0.45, M.wallInt);
    pbox(0.45, 0.8, 3, M.wallInt, MD_X1, G + 3.8, Z + 45.5);
    solid(MD_X1 - 0.22, MD_X1 + 0.22, Z + 44, Z + 47, G + MD.h, G + 3.4);
    box(MD.w + 0.7, 0.3, MD.d + 0.7, M.concreteDark, MD.x, G + MD.h + 0.15, MD.z, 0, 3);
    box(1.4, 0.5, 1.2, M.steel, MD.x - 3, G + MD.h + 0.55, MD.z);
    // плитка по стенам медпункта (панели)
    box(MD.w - 1.1, 2.2, 0.06, M.tileWhite, MD.x, G + 1.1, MD_Z0 + 0.27, 0, 1.2);
    box(MD.w - 1.1, 2.2, 0.06, M.tileWhite, MD.x, G + 1.1, MD_Z1 - 0.27, 0, 1.2);
    box(0.06, 2.2, MD.d - 1.1, M.tileWhite, MD_X0 + 0.27, G + 1.1, MD.z, 0, 1.2);
    sign('МЕДПУНКТ', 3.2, 0.9, MD_X1 + 0.26, G + 3.2, Z + 45.5, Math.PI / 2, { bg: '#26333f', border: '#c9a227' });
    sign('+', 1.0, 1.0, MD_X1 + 0.26, G + 2.95, Z + 47.6, Math.PI / 2, { bg: '#b8322a', fg: '#ffffff' });
    // окно медпункта
    box(1.8, 1.1, 0.14, M.concreteDark, MD.x + 4, G + 2.5, MD_Z1 + 0.24);
    box(1.55, 0.85, 0.16, M.sky, MD.x + 4, G + 2.5, MD_Z1 + 0.26);
    for (let k = 0; k < 3; k++) box(0.05, 0.85, 0.18, M.bar, MD.x + 3.5 + k * 0.5, G + 2.5, MD_Z1 + 0.27);
    // койки с капельницами
    for (let i = 0; i < 4; i++) {
      const bx = MD_X0 + 2.6 + (i % 2) * 3.2;
      const bz = MD_Z0 + 2.4 + Math.floor(i / 2) * 4.2;
      box(2.0, 0.12, 0.9, M.steel, bx, G + 0.62, bz);
      box(1.9, 0.16, 0.82, M.sheet, bx, G + 0.76, bz);
      box(0.6, 0.12, 0.5, M.sand, bx - 0.6, G + 0.9, bz);
      box(1.2, 0.05, 0.84, this.mat(0x7f9aa8, 0.95), bx + 0.35, G + 0.88, bz);
      for (const [ox, oz] of [[-0.9, -0.35], [0.9, -0.35], [-0.9, 0.35], [0.9, 0.35]]) box(0.06, 0.55, 0.06, M.steel, bx + ox, G + 0.3, bz + oz);
      solid(bx - 1.0, bx + 1.0, bz - 0.5, bz + 0.5, G + 0.7);
      cyl(0.03, 0.03, 1.9, 6, M.steel, bx + 1.2, G + 1.15, bz);
      box(0.2, 0.35, 0.08, this.mat(0xd8e8ee, 0.4), bx + 1.2, G + 2.0, bz);
      // ширма
      if (i % 2 === 0) box(0.06, 1.8, 2.2, this.mat(0xbfd6d2, 0.9), bx - 1.35, G + 1.0, bz);
    }
    // шкафы, стол, раковина
    for (let i = 0; i < 2; i++) {
      box(1.2, 1.9, 0.5, M.porcelain, MD_X0 + 1.0, G + 0.98, MD_Z0 + 4.4 + i * 1.4);
      box(0.04, 0.2, 0.06, M.steelLight, MD_X0 + 1.62, G + 1.3, MD_Z0 + 4.4 + i * 1.4);
    }
    box(2.2, 0.1, 1.0, M.porcelain, MD.x + 4.6, G + 0.9, MD_Z1 - 1.6);
    for (const [ox, oz] of [[-1.0, -0.4], [1.0, -0.4], [-1.0, 0.4], [1.0, 0.4]]) box(0.07, 0.88, 0.07, M.steel, MD.x + 4.6 + ox, G + 0.45, MD_Z1 - 1.6 + oz);
    box(0.7, 0.45, 0.06, M.black, MD.x + 4.6, G + 1.3, MD_Z1 - 1.9, -0.3);
    box(0.56, 0.32, 0.02, M.screen, MD.x + 4.6, G + 1.3, MD_Z1 - 1.86, -0.3);
    solid(MD.x + 3.5, MD.x + 5.7, MD_Z1 - 2.1, MD_Z1 - 1.1, G + 0.95);
    box(0.9, 0.5, 0.6, M.porcelain, MD_X1 - 1.2, G + 0.7, MD_Z0 + 1.2);
    cyl(0.03, 0.03, 0.4, 6, M.steel, MD_X1 - 1.2, G + 1.1, MD_Z0 + 1.2);
    // шкафчик с лекарствами на стене
    box(1.4, 0.9, 0.3, M.porcelain, MD.x - 1.5, G + 2.0, MD_Z0 + 0.42);
    box(1.3, 0.7, 0.05, M.glass, MD.x - 1.5, G + 2.0, MD_Z0 + 0.6);
    for (let k = 0; k < 3; k++) box(0.12, 0.2, 0.12, (k % 2) ? M.red : M.blue, MD.x - 2.0 + k * 0.5, G + 1.82, MD_Z0 + 0.55);
    box(1.0, 0.06, 0.26, M.lamp, MD.x, G + MD.h - 0.12, MD.z);
    const mdLight = new THREE.PointLight(0xeaf4ff, 14, 20, 1.6);
    mdLight.position.set(MD.x, G + 3.4, MD.z);
    root.add(mdLight);

    // ================================================================ штрафизолятор
    const ISO = { x: X - 49, z: Z + 46, w: 12, d: 14, h: 3.8 };
    const ISO_X0 = ISO.x - ISO.w / 2, ISO_X1 = ISO.x + ISO.w / 2;
    const ISO_Z0 = ISO.z - ISO.d / 2, ISO_Z1 = ISO.z + ISO.d / 2;
    box(ISO.w + 0.8, 0.4, ISO.d + 0.8, M.concreteDark, ISO.x, G - 0.1, ISO.z, 0, 3);
    box(ISO.w - 0.8, 0.07, ISO.d - 0.8, M.cellFloor, ISO.x, G + 0.0, ISO.z, 0, 1.5);
    pwallZ(ISO_Z0, ISO_X0, ISO_X1, ISO.h, 0.45, M.concrete);
    pwallZ(ISO_Z1, ISO_X0, ISO_X1, ISO.h, 0.45, M.concrete);
    pwallX(ISO_X0, ISO_Z0, ISO_Z1, ISO.h, 0.45, M.concrete);
    pwallX(ISO_X1, ISO_Z0, Z + 44, ISO.h, 0.45, M.concrete);
    pwallX(ISO_X1, Z + 46, ISO_Z1, ISO.h, 0.45, M.concrete);
    pbox(0.45, 0.8, 2, M.concrete, ISO_X1, G + 3.4, Z + 45);
    solid(ISO_X1 - 0.22, ISO_X1 + 0.22, Z + 44, Z + 46, G + ISO.h, G + 3.0);
    box(ISO.w + 0.6, 0.28, ISO.d + 0.6, M.concreteDark, ISO.x, G + ISO.h + 0.14, ISO.z, 0, 3);
    sign('ШТРАФИЗОЛЯТОР', 3.6, 0.8, ISO_X1 + 0.26, G + 3.05, Z + 45, Math.PI / 2, { bg: '#2a1f1f', border: '#b8322a', fg: '#f0d6d0' });
    // 4 карцера вдоль западной стены
    const cellX0 = ISO_X0 + 0.25, cellX1 = ISO_X0 + 4.2;
    const barX = cellX1;
    for (let i = 0; i < 4; i++) {
      const z0 = Z + 40.0 + i * 3.0, z1 = z0 + 3.0, cz = (z0 + z1) / 2;
      // перегородки
      pbox(cellX1 - cellX0, 2.9, 0.14, M.concreteDark, (cellX0 + cellX1) / 2, G + 1.45, z0);
      solid(cellX0, cellX1, z0 - 0.07, z0 + 0.07, G + 2.9);
      // решётка с востока
      for (let k = 1; k < 8; k++) box(0.05, 2.85, 0.05, M.bar, barX, G + 1.47, z0 + (3.0 * k) / 8);
      box(0.07, 0.08, 2.9, M.bar, barX, G + 0.35, cz);
      box(0.07, 0.08, 2.9, M.bar, barX, G + 2.75, cz);
      box(0.12, 2.95, 0.12, M.steel, barX, G + 1.48, z0 + 0.06);
      solid(barX - 0.06, barX + 0.06, z0, z1, G + 2.9);
      // нары и параша
      box(1.9, 0.12, 0.8, M.steel, cellX0 + 1.1, G + 0.5, z1 - 0.7);
      box(1.8, 0.1, 0.72, M.sheet, cellX0 + 1.1, G + 0.6, z1 - 0.7);
      cyl(0.24, 0.26, 0.45, 8, M.steel, cellX0 + 0.5, G + 0.25, z0 + 0.6);
      // окошко-бойница
      box(0.05, 0.4, 0.7, M.sky, ISO_X0 + 0.52, G + 2.2, cz);
      for (let k = 0; k < 3; k++) box(0.06, 0.4, 0.05, M.bar, ISO_X0 + 0.56, G + 2.2, cz - 0.2 + k * 0.2);
    }
    pbox(cellX1 - cellX0, 2.9, 0.14, M.concreteDark, (cellX0 + cellX1) / 2, G + 1.45, Z + 52.0);
    solid(cellX0, cellX1, Z + 51.93, Z + 52.07, G + 2.9);
    // коридор изолятора: скамья, лампа, стол конвоира
    box(2.2, 0.1, 0.5, M.wood, ISO_X1 - 2.0, G + 0.55, ISO_Z1 - 1.2);
    for (const ox of [-0.9, 0.9]) box(0.08, 0.5, 0.45, M.steel, ISO_X1 - 2.0 + ox, G + 0.28, ISO_Z1 - 1.2);
    box(0.9, 0.08, 0.9, M.woodDark, ISO_X1 - 2.2, G + 0.82, ISO_Z0 + 1.4);
    for (const [ox, oz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) box(0.07, 0.8, 0.07, M.steel, ISO_X1 - 2.2 + ox, G + 0.4, ISO_Z0 + 1.4 + oz);
    box(0.9, 0.06, 0.24, M.lamp, ISO.x + 1, G + ISO.h - 0.1, ISO.z);
    sign('ИЗОЛЯТОР', 2.4, 0.7, ISO_X1 - 0.25, G + 2.6, Z + 49.5, Math.PI / 2, { bg: '#2a1f1f', fg: '#e8d4cf' });

    // ================================================================ КПП у ворот
    const kppX = X + 11, kppZ = Z + 54;
    pwallZ(kppZ - 2, kppX - 3, kppX + 3, 3.4, 0.25, M.wallInt);
    pwallZ(kppZ + 2, kppX - 3, kppX + 3, 3.4, 0.25, M.wallInt);
    pwallX(kppX - 3, kppZ - 2, kppZ + 2, 3.4, 0.25, M.wallInt);
    pwallX(kppX + 3, kppZ - 2, kppZ + 2, 3.4, 0.25, M.wallInt);
    box(6.8, 0.32, 4.8, M.concreteDark, kppX, G + 3.55, kppZ, 0, 2);
    box(6.2, 0.2, 4.2, M.concrete, kppX, G + 3.78, kppZ, 0, 2);
    // окна КПП (юг к воротам, запад во двор, север)
    box(3.6, 1.0, 0.08, M.concreteDark, kppX, G + 2.1, kppZ + 2.03);
    box(3.3, 0.8, 0.1, M.sky, kppX, G + 2.1, kppZ + 2.05);
    box(0.08, 1.0, 2.2, M.concreteDark, kppX - 3.03, G + 2.1, kppZ);
    box(0.1, 0.8, 1.9, M.sky, kppX - 3.05, G + 2.1, kppZ);
    box(2.4, 0.9, 0.08, M.sky, kppX, G + 2.1, kppZ - 2.03);
    // стол, монитор, стул, рация
    box(1.6, 0.08, 0.7, M.wood, kppX, G + 0.9, kppZ + 0.6);
    for (const [ox, oz] of [[-0.7, -0.28], [0.7, -0.28], [-0.7, 0.28], [0.7, 0.28]]) box(0.06, 0.88, 0.06, M.steel, kppX + ox, G + 0.44, kppZ + 0.6 + oz);
    box(0.6, 0.4, 0.05, M.black, kppX - 0.3, G + 1.28, kppZ + 0.6, 0.25);
    box(0.48, 0.28, 0.02, M.screen, kppX - 0.3, G + 1.28, kppZ + 0.64, 0.25);
    box(0.14, 0.28, 0.1, M.black, kppX + 0.45, G + 1.06, kppZ + 0.6);
    cyl(0.28, 0.28, 0.07, 8, M.black, kppX, G + 0.48, kppZ - 0.6);
    cyl(0.05, 0.05, 0.45, 6, M.steel, kppX, G + 0.24, kppZ - 0.6);
    box(0.5, 0.45, 0.08, M.black, kppX, G + 0.82, kppZ - 0.85);
    // шлагбаум
    cyl(0.12, 0.14, 1.2, 8, M.steel, X + 5.8, G + 0.6, Z + 60.8);
    box(6.4, 0.14, 0.14, M.red, X + 8.9, G + 1.15, Z + 60.8, 0, 2);
    for (let k = 0; k < 3; k++) box(0.7, 0.16, 0.16, M.porcelain, X + 6.9 + k * 1.9, G + 1.15, Z + 60.8);
    solid(X + 5.65, X + 5.95, Z + 60.65, Z + 60.95, G + 1.2);
    sign('КПП', 2.6, 0.9, kppX + 3.03, G + 2.8, kppZ, Math.PI / 2, { bg: '#23303c', border: '#c9a227' });
    // ================================================================ прогулочный двор
    // баскетбольная площадка
    const bx = X + 24, bz = Z + 46;
    box(22, 0.06, 13, M.green, bx, G + 0.03, bz, 0, 2);
    for (const [w, d, ox, oz] of [[22, 0.12, 0, -6.5], [22, 0.12, 0, 6.5], [0.12, 13, -11, 0], [0.12, 13, 11, 0], [0.12, 13, 0, 0]]) {
      box(w, 0.02, d, M.sand, bx + ox, G + 0.08, bz + oz);
    }
    for (const s of [-1, 1]) {
      const hoopX = bx + s * 11.8;
      cyl(0.09, 0.1, 3.2, 8, M.steel, hoopX, G + 1.6, bz);
      box(1.5, 0.9, 0.08, M.porcelain, hoopX - s * 0.4, G + 3.0, bz);
      box(0.6, 0.42, 0.02, M.red, hoopX - s * 0.43, G + 2.85, bz - 0.05);
      const rim = new THREE.TorusGeometry(0.34, 0.04, 8, 16);
      push(rim, this.mat(0xd06a2a, 0.7), hoopX - s * 1.0, G + 2.6, bz, Math.PI / 2, 0, 0);
      solid(hoopX - 0.2, hoopX + 0.2, bz - 0.2, bz + 0.2, G + 3.2);
    }
    // мяч на площадке
    const ball = new THREE.SphereGeometry(0.16, 10, 8);
    push(ball, this.mat(0xc8642a, 0.85), bx + 3.2, G + 0.2, bz + 1.6);
    // турники
    for (const px of [X - 8, X - 3]) {
      cyl(0.07, 0.07, 2.8, 8, M.steel, px, G + 1.4, Z + 38);
      cyl(0.07, 0.07, 2.8, 8, M.steel, px, G + 1.4, Z + 41);
    }
    for (const pz of [Z + 38, Z + 41]) {
      const bar = new THREE.CylinderGeometry(0.05, 0.05, 5, 8);
      push(bar, M.steel, X - 5.5, G + 2.75, pz, 0, 0, Math.PI / 2);
    }
    // скамейки у корпуса
    for (const bxx of [X - 24, X - 8, X + 8]) {
      box(3.0, 0.1, 0.55, M.wood, bxx, G + 0.58, Z - 10.5);
      for (const ox of [-1.3, 1.3]) box(0.1, 0.55, 0.5, M.steel, bxx + ox, G + 0.3, Z - 10.5);
      solid(bxx - 1.5, bxx + 1.5, Z - 10.8, Z - 10.2, G + 0.65);
    }
    // стол для домино
    box(1.4, 0.1, 1.4, M.wood, X + 2, G + 0.78, Z + 34);
    for (const [ox, oz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) box(0.07, 0.75, 0.07, M.steel, X + 2 + ox, G + 0.38, Z + 34 + oz);
    for (const [ox, oz] of [[-1.0, 0], [1.0, 0], [0, -1.0], [0, 1.0]]) {
      box(0.5, 0.45, 0.5, M.steel, X + 2 + ox, G + 0.22, Z + 34 + oz);
      solid(X + 2 + ox - 0.28, X + 2 + ox + 0.28, Z + 34 + oz - 0.28, Z + 34 + oz + 0.28, G + 0.45);
    }
    // костяшки на столе
    for (let k = 0; k < 5; k++) box(0.1, 0.03, 0.2, M.porcelain, X + 1.6 + (k % 3) * 0.3, G + 0.85, Z + 33.7 + (k % 2) * 0.35);
    solid(X + 1.2, X + 2.8, Z + 33.2, Z + 34.8, G + 0.85);
    // штанга
    const gymX = X - 28, gymZ = Z + 54;
    box(2.6, 0.14, 1.1, M.steel, gymX, G + 0.5, gymZ);
    for (const [ox, oz] of [[-1.1, -0.4], [1.1, -0.4], [-1.1, 0.4], [1.1, 0.4]]) box(0.08, 0.5, 0.08, M.steel, gymX + ox, G + 0.25, gymZ + oz);
    for (const s of [-1, 1]) {
      cyl(0.25, 0.25, 0.35, 12, M.black, gymX + s * 1.35, G + 0.9, gymZ);
      cyl(0.05, 0.05, 0.35, 8, M.steel, gymX + s * 1.55, G + 0.9, gymZ, { z: Math.PI / 2 });
    }
    const bar = new THREE.CylinderGeometry(0.04, 0.04, 3.4, 8);
    push(bar, M.steel, gymX, G + 0.9, gymZ, 0, 0, Math.PI / 2);
    solid(gymX - 1.4, gymX + 1.4, gymZ - 0.6, gymZ + 0.6, G + 0.7);
    // верёвка с бельём (тюремные робы)
    for (const px of [X - 15, X - 9]) {
      cyl(0.06, 0.07, 2.6, 6, M.steel, px, G + 1.3, Z + 28);
      solid(px - 0.15, px + 0.15, Z + 27.85, Z + 28.15, G + 2.6);
    }
    const line = new THREE.CylinderGeometry(0.015, 0.015, 6, 4);
    push(line, M.steel, X - 12, G + 2.5, Z + 28, 0, 0, Math.PI / 2);
    for (let k = 0; k < 4; k++) {
      box(0.55, 0.75, 0.05, M.orange, X - 14.1 + k * 1.4, G + 2.05, Z + 28);
      box(0.5, 0.55, 0.05, M.blanket, X - 14.1 + k * 1.4 + 0.65, G + 1.95, Z + 28.03);
    }
    // флагшток с флагом колонии
    cyl(0.07, 0.1, 7.2, 8, M.steel, X + 4, G + 3.6, Z + 8);
    solid(X + 3.8, X + 4.2, Z + 7.8, Z + 8.2, G + 7.2);
    box(0.06, 1.1, 1.8, M.green, X + 4, G + 6.4, Z + 8.92);
    box(0.07, 0.16, 1.8, M.yellow, X + 4, G + 6.95, Z + 8.92);
    // прожекторы двора
    for (const [px, pz] of [[X - 28, Z + 6], [X + 28, Z + 6], [X - 28, Z + 56], [X + 28, Z + 56]]) {
      cyl(0.12, 0.16, 7.5, 8, M.steel, px, G + 3.75, pz);
      box(0.9, 0.35, 0.5, M.black, px, G + 7.5, pz, 0.3);
      box(0.75, 0.22, 0.04, M.glow, px, G + 7.42, pz + 0.26, 0.3);
      solid(px - 0.2, px + 0.2, pz - 0.2, pz + 0.2, G + 7.6);
    }
    // урны
    for (const [ux, uz] of [[X - 12, Z + 12], [X + 12, Z + 12], [X + 18, Z + 34]]) {
      cyl(0.24, 0.28, 0.7, 10, M.steel, ux, G + 0.62, uz);
    }
    // табличка «ПРОГУЛОЧНЫЙ ДВОР»
    sign('ПРОГУЛОЧНЫЙ ДВОР', 4.4, 0.8, X - 6, G + 2.6, Z - 12.62, 0, { bg: '#26333f', border: '#c9a227' });

    // ================================================================ охрана и сокамерники
    const makeGuard = () => {
      const grp = new THREE.Group();
      const legs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.34), M.guardBlue);
      legs.position.y = 0.45;
      grp.add(legs);
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.55, 5, 10), M.guardBlue);
      torso.position.y = 1.15;
      grp.add(torso);
      const vest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.36), M.black);
      vest.position.y = 1.2;
      grp.add(vest);
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.03), M.yellow);
      badge.position.set(0.14, 1.32, 0.2);
      grp.add(badge);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), M.skin);
      head.position.y = 1.7;
      grp.add(head);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 10), M.black);
      cap.position.y = 1.86;
      grp.add(cap);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.16), M.black);
      visor.position.set(0, 1.82, 0.17);
      grp.add(visor);
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 4, 8), M.guardBlue);
        arm.position.set(s * 0.36, 1.15, 0);
        arm.rotation.z = s * 0.08;
        grp.add(arm);
      }
      const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.65, 6), M.black);
      baton.position.set(0.42, 0.95, 0.08);
      baton.rotation.z = 0.2;
      grp.add(baton);
      grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return grp;
    };
    const makeInmate = (color) => {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.62, 5, 10), this.mat(color, 0.94));
      body.position.y = 1.02;
      grp.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.34), M.sheet);
      stripe.position.y = 1.05;
      grp.add(stripe);
      const pants = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.55, 0.32), this.mat(0x4b5560, 0.95));
      pants.position.y = 0.35;
      grp.add(pants);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), M.skin);
      head.position.y = 1.56;
      grp.add(head);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), this.mat(0x2a2118, 0.95));
      hair.position.y = 1.6;
      grp.add(hair);
      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.4, 4, 8), this.mat(color, 0.94));
        arm.position.set(s * 0.33, 1.02, 0);
        arm.rotation.z = s * 0.06;
        grp.add(arm);
      }
      grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return grp;
    };

    // маршруты патрулей: пары точек (пинг-понг), обходят здания и тренажёры
    this.guardRoutes = [
      { a: [X - 33, corrZ], b: [X + 33, corrZ] },          // коридор блока А
      { a: [X - 4, Z - 8], b: [X - 4, Z + 56] },           // центр двора
      { a: [X - 18, Z - 8], b: [X - 18, Z + 56] },         // запад двора
      { a: [X + 10, Z - 8], b: [X + 10, Z + 50] },         // восток двора
      { a: [X - 48, Z + 57.6], b: [X + 48, Z + 57.6] },    // вдоль южной стены
    ];
    for (let i = 0; i < 16; i++) {
      const guard = makeGuard();
      const routeIdx = i % this.guardRoutes.length;
      guard.userData = {
        route: routeIdx, u: (i / 16) % 1, dir: i % 2 ? 1 : -1,
        speed: 0.035 + (i % 4) * 0.008, phase: i,
      };
      const r = this.guardRoutes[routeIdx];
      guard.position.set(r.a[0], G, r.a[1]);
      root.add(guard);
      this.guards.push(guard);
    }
    // сокамерники
    const names = ['ГРИЦКА', 'КОСТЫЛЬ', 'ПАХАН', 'ШНЫРЬ', 'БАРБОС', 'ФАРТОВЫЙ', 'КЛЫК', 'ШПИНГАЛЕТ', 'ДУБ', 'ЧИЖ'];
    const colors = [0xc26a2a, 0xb8642a, 0xd0763a, 0xa85a24, 0xc26a2a, 0xbf6a30, 0xb25e26, 0xcf7434, 0xad5c28, 0xc26a2a];
    const spots = [
      [X - 30, corrZ + 1.2], [X - 18, corrZ - 1.0], [X - 6, corrZ + 0.8],
      [X + 6, corrZ - 1.2], [X + 18, corrZ + 0.9],
      [X - 28.2, Z - 27.3], [X + 8.85, Z - 16.9],
      [X + 10, Z + 6], [X - 16, Z + 20], [X + 2, Z + 50],
    ];
    for (let i = 0; i < names.length; i++) {
      const m = makeInmate(colors[i]);
      m.position.set(spots[i][0], G, spots[i][1]);
      m.rotation.y = i * 1.7;
      m.userData = { name: names[i], hp: 60, awake: true, knocked: 0, phase: i, home: [...spots[i]] };
      root.add(m);
      this.cellmates.push(m);
    }

    // прожекторы на вышках смотрят во двор
    this.towerHeads.forEach((h, i) => {
      h.rotation.y = Math.atan2(X - h.position.x, Z - h.position.z) + (i % 2 ? 0.4 : -0.4);
    });

    // ---- склейка статики в батчи по материалам
    for (const [m, geos] of batches) {
      if (!geos.length) continue;
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, m);
      const unlit = !!m.isMeshBasicMaterial;
      mesh.castShadow = !unlit;
      mesh.receiveShadow = !unlit;
      mesh.frustumCulled = false;
      root.add(mesh);
      for (const geo of geos) geo.dispose();
    }
    batches.clear();
  }

  // ------------------------------------------------------------------ арест
  arrest() {
    const g = this.game;
    if (g.wanted <= 0 || this.inside) return false;
    this.build();
    this.inside = true;
    this.timeLeft = 60 + this.escapeAttempts * 30;
    this.plan = null;
    g.waypoint = { x: PRISON.x, z: PRISON.z };
    const G = this.G ?? g.world.groundHeight(PRISON.x, PRISON.z);
    // камера №2 (первая открытая): игрок внутри, решётка откинута
    const cellX = PRISON.x - 36 + 0.6 + ((72 - 1.2) / 12) * 1.5;
    const cellZ = PRISON.z - 31 + 0.6 + 3.4;
    g.player.position.set(cellX, G + 0.05, cellZ);
    g.player.inVehicle = null;
    g.wanted = 0;
    g.wantedTimer = 0;
    g.clearPolice?.();
    g.holstered = true;
    const oldWeapon = g.player.weapon;
    g.player.weapon = 'fists';
    g.hud.notify(`АРЕСТ: «${PRISON.name}». Срок 1 минута. Оружие изъято — только кулаки`);
    g.hud.setWeapon(true, 0, 0, 'КУЛАКИ');
    this._oldWeapon = oldWeapon;
    return true;
  }

  release(escaped = false) {
    const g = this.game;
    this.inside = false;
    this.plan = null;
    g.player.weapon = this._oldWeapon || 'pistol';
    g.holstered = false;
    g.player.position.set(PRISON.x, g.world.groundHeight(PRISON.x, PRISON.z + 70), PRISON.z + 70);
    g.wanted = escaped ? 2 : 0;
    g.waypoint = null;
    g.refreshWeaponRig?.();
    const wname = (g.player.weapon || 'pistol').toUpperCase();
    g.hud.setWeapon(true, g.player.ammo, g.player.reserve, wname);
    g.hud.notify(escaped ? 'ПОБЕГ УДАЛСЯ! Розыск 2 звезды' : 'Срок отбыт. Ты свободен');
  }

  startPlan(id) {
    if (!this.inside || this.plan) return false;
    const p = PLANS[id];
    if (!p) return false;
    if (this.knownPlans.has(id)) {
      this.game.hud.notify(`Охрана уже знает план «${p.name}» — не сработает`);
      this.escapeAttempts++;
      this.timeLeft += 30;
      this.punish();
      return false;
    }
    this.plan = { id, t: 12 + Math.random() * 10, progress: 0 };
    this.game.hud.notify(`План «${p.name}» начат — ${p.action}. Охрана может заметить!`);
    return true;
  }

  punish() {
    const g = this.game;
    g.player.health = Math.max(12, g.player.health - 22);
    g.camShake = 0.6;
    g.audio?.arrest?.();
    g.hud.notify('Охрана заметила! +30 сек к сроку, избиение');
  }

  interact() {
    if (!this.inside) return false;
    const g = this.game;
    if (this.plan) {
      this.plan.progress += 0.42;
      if (this.plan.progress >= 1) {
        const id = this.plan.id;
        this.plan = null;
        this.knownPlans.add(id);
        this.escapeAttempts++;
        this.release(true);
      } else g.hud.notify(`План идёт: ${Math.round(this.plan.progress * 100)}% — жми E ещё`);
      return true;
    }
    let best = null, bd = 3.2;
    for (const m of this.cellmates) {
      const d = m.position.distanceTo(g.player.position);
      if (d < bd && m.userData.awake) { bd = d; best = m; }
    }
    if (best) {
      best.userData.hp -= 25;
      g.audio?.punchHit?.();
      if (best.userData.hp <= 0) {
        best.userData.awake = false;
        best.userData.knocked = 20;
        best.rotation.z = Math.PI / 2;
        g.hud.notify(`${best.userData.name} отключён — но жив. Ты «опущенный», но дал отпор`);
      } else {
        g.player.health = Math.max(10, g.player.health - 6);
        g.hud.notify(`${best.userData.name} отвечает — ты получил 6 урона`);
      }
      return true;
    }
    g.hud.notify('E — драться с сокамерником или продолжить план побега через телефон → Сюжет → Тюрьма');
    return true;
  }

  update(dt) {
    if (!this.built) return;
    const g = this.game;
    const G = this.G;
    // патрули охраны
    for (const guard of this.guards) {
      const route = this.guardRoutes[guard.userData.route];
      if (!route) continue;
      guard.userData.u += dt * guard.userData.speed * guard.userData.dir;
      if (guard.userData.u > 1) { guard.userData.u = 1; guard.userData.dir = -1; }
      else if (guard.userData.u < 0) { guard.userData.u = 0; guard.userData.dir = 1; }
      const u = guard.userData.u;
      const px = route.a[0] + (route.b[0] - route.a[0]) * u;
      const pz = route.a[1] + (route.b[1] - route.a[1]) * u;
      guard.position.x = px;
      guard.position.z = pz;
      guard.position.y = G + (this.game.charId === 'ludma' ? 0.4 : 0);
      const dx = (route.b[0] - route.a[0]) * guard.userData.dir;
      const dz = (route.b[1] - route.a[1]) * guard.userData.dir;
      if (Math.abs(dx) + Math.abs(dz) > 1e-4) guard.rotation.y = Math.atan2(dx, dz);
    }
    // прожекторы на вышках медленно ходят
    for (let i = 0; i < this.towerHeads.length; i++) {
      const h = this.towerHeads[i];
      h.rotation.y += dt * (0.18 + i * 0.03) * (i % 2 ? -1 : 1);
    }
    for (const m of this.cellmates) {
      if (!m.userData.awake) {
        m.userData.knocked -= dt;
        if (m.userData.knocked <= 0) {
          m.userData.awake = true;
          m.userData.hp = 60;
          m.rotation.z = 0;
          if (!/злится/.test(m.userData.name)) m.userData.name += ' (злится)';
        }
      } else {
        // лёгкое покачивание, чтобы двор не выглядел мёртвым
        m.rotation.z = Math.sin(g.time * 1.4 + m.userData.phase) * 0.015;
      }
    }
    if (!this.inside) return;
    this.timeLeft -= dt;
    this.watchTimer -= dt;
    this.beatTimer -= dt;
    if (this.timeLeft <= 0) { this.release(false); return; }
    if (this.plan) {
      this.plan.t -= dt;
      if (this.watchTimer <= 0) {
        this.watchTimer = 4 + Math.random() * 5;
        if (Math.random() < 0.42 + this.escapeAttempts * 0.08) {
          this.knownPlans.add(this.plan.id);
          this.plan = null;
          this.escapeAttempts++;
          this.timeLeft += 30;
          this.punish();
        }
      }
    }
    const ludma = this.game.charId === 'ludma';
    if (ludma) {
      for (const m of this.cellmates) if (m.userData.awake) { m.position.x -= 0.6 * dt; m.rotation.y = -Math.PI / 2; }
    }
    if (this.beatTimer <= 0) {
      this.beatTimer = 7 + Math.random() * 8;
      const awake = this.cellmates.filter(m => m.userData.awake);
      if (!ludma && awake.length && Math.random() < 0.6) {
        g.player.health = Math.max(10, g.player.health - 8);
        g.audio?.punchHit?.();
        g.hud.notify('Сокамерник («ты здесь опущенный») ударил тебя — дай отпор по E');
      }
    }
    g.hud.setMission('ЧЁРНЫЙ ДЕЛЬФИНЧИК', `Срок ${Math.ceil(this.timeLeft)} с · попыток побега ${this.escapeAttempts}`, '');
  }
}

export { PLANS as ESCAPE_PLANS };
