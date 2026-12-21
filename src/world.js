// world.js — город Пукичево, посёлки/сёла, острова, небо, день/ночь, погода
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SETTLEMENTS, buildSettlements } from './settlements.js';
import { buildCityExtras, EXTRA_LANDMASSES, BRIDGES, PARKING } from './cityextra.js';
import { buildNeon4World, NEON4_LANDMASSES, NEON4_BRIDGES, RESERVED_BLOCKS } from './neon4_world.js';
import { coastPoint, coastContains, coastPolygon, coastSurfaceY, coastRho, coastMult, coastTerrainGeometry, makeCoastMaterial } from './coast.js';
import { buildCityDecor } from './city_decor.js';
import { buildOceanLife } from './ocean.js';
import { bridgeHeightAt, bridgeContains, bridgeSeg } from './bridge.js';

export const CITY = { n: 9, pitch: 90, block: 70, road: 20 };
CITY.half = (CITY.n * CITY.pitch) / 2;
CITY.sidewalk = 0.22;
CITY.seaEdge = 432;
CITY.waterY = -0.55;
CITY.name = 'Пукичево';

// 9 районов Пукичево (3×3 по квадрантам)
export const CITY_DISTRICTS = [
  ['ТИХИЕ ПРУДЫ', 'СЕВЕРНЫЙ ПУК', 'ПАЛЬМОВЫЙ ХОЛМ'],
  ['ЗАПАДНЫЙ БЕРЕГ', 'ЦЕНТР · НЕОН-КОУСТ', 'ВОСТОЧНАЯ ГАВАНЬ'],
  ['СТАРЫЙ ПОРТ', 'ЮЖНЫЕ ПУКИ', 'КОКОСОВАЯ БУХТА'],
];

export const ISLANDS = [
  { name: 'Пальмовый', x: 640, z: -120, r: 88, top: 0.55 },
  { name: 'Форт-Рок', x: -610, z: 210, r: 78, top: 0.55 },
  { name: 'Райский', x: 470, z: 610, r: 72, top: 0.55 },
  { name: 'Тихий', x: -380, z: -790, r: 64, top: 0.55 },
  { name: 'Остров Кобры', x: -760, z: -260, r: 92, top: 0.55 },
  { name: 'Чёрный Дельфин', x: -700, z: 820, r: 150, top: 0.55 },
  { name: 'Павловы острова', x: 1000, z: 0, r: 96, top: 0.55 },
  { name: 'Чёрный рынок', x: 0, z: 720, r: 66, top: 0.55 },
];

// суша Пукичево: квадратная основа с естественным волнистым берегом (мысы и бухты).
// 452 м полуразмер: даже в самой глубокой бухте (×0.935) берег не заходит на внешнюю кольцевую дорогу (415 м).
export const CITY_LAND = { x: 0, z: 0, w: 904, d: 904, box: true, seed: 77 };

function edgeDock(m, theta, len, w, scale = 0.97) {
  const [ex, ez] = coastPoint(m, theta, scale);
  const c = Math.cos(theta), s = Math.sin(theta);
  return {
    x: ex + c * (len / 2 - 6), z: ez + s * (len / 2 - 6),
    axis: Math.abs(c) > Math.abs(s) ? 'x' : 'z', len, w,
  };
}

function settlementLand(s) {
  return { x: s.x, z: s.z, w: s.w + 34, d: s.d + 34, seed: s.seed * 0.37 };
}

export const DOCKS = [
  // городские причалы (юг и восток)
  { ...edgeDock(CITY_LAND, Math.PI / 2, 30, 9, 0.995), city: true },
  { ...edgeDock(CITY_LAND, 0, 30, 9, 0.995), city: true },
  // причалы островов
  edgeDock(ISLANDS[0], Math.PI, 36, 8),
  edgeDock(ISLANDS[1], 0, 36, 8),
  edgeDock(ISLANDS[2], Math.PI / 2, 34, 8),
  edgeDock(ISLANDS[3], Math.PI / 2, 34, 8),
  edgeDock(ISLANDS[4], 0, 34, 8),
  edgeDock(ISLANDS[5], Math.PI / 2, 40, 9),
  edgeDock(ISLANDS[6], Math.PI, 36, 8),
  edgeDock(ISLANDS[7], -Math.PI / 2, 36, 8),
  // причалы посёлков и сёл
  ...SETTLEMENTS.map((s) => edgeDock(
    settlementLand(s),
    s.id === 'pupkino' ? Math.PI / 2 : s.id === 'lyapikovo' ? 0 : -Math.PI / 2,
    34, 9, 0.985
  )),
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- textures

// 6 стилей фасадов: стекло, кирпич, бетон, штукатурка (ар-деко), модерн, неон
export const FACADE_STYLES = {
  glass: { cols: 4, rows: 6, tileU: 11, tileV: 16, roughness: 0.26, metalness: 0.58, litP: 0.5 },
  brick: { cols: 4, rows: 4, tileU: 8, tileV: 11, roughness: 0.88, metalness: 0.05, litP: 0.42 },
  concrete: { cols: 3, rows: 4, tileU: 9, tileV: 12, roughness: 0.84, metalness: 0.08, litP: 0.4 },
  stucco: { cols: 3, rows: 3, tileU: 8, tileV: 9.5, roughness: 0.8, metalness: 0.04, litP: 0.46 },
  modern: { cols: 2, rows: 4, tileU: 8, tileV: 12, roughness: 0.4, metalness: 0.38, litP: 0.54 },
  neon: { cols: 3, rows: 4, tileU: 9, tileV: 12, roughness: 0.5, metalness: 0.3, litP: 0.56 },
};

function makeFacadeTextures(styleName) {
  const st = FACADE_STYLES[styleName];
  const S = 512;
  const cols = st.cols, rows = st.rows;
  const cw = S / cols, ch = S / rows;

  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const e = document.createElement('canvas');
  e.width = e.height = S;
  const ge = e.getContext('2d');
  ge.fillStyle = '#000';
  ge.fillRect(0, 0, S, S);

  // базовый тон стены (светлый нейтральный — красится vertex color здания)
  const wallBase = styleName === 'neon' ? '#38364e' : styleName === 'glass' ? '#8a94a0' : '#d8d4cd';
  g.fillStyle = wallBase;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    const v = 150 + Math.floor(Math.random() * 90);
    g.fillStyle = `rgba(${v},${v},${v},${0.08 + Math.random() * 0.13})`;
    g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
  }

  if (styleName === 'brick') {
    const bh = 14, bw = 34;
    for (let r = 0; r < S / bh; r++) {
      const y = r * bh;
      g.fillStyle = 'rgba(95,66,56,0.28)';
      g.fillRect(0, y, S, 2);
      const off = (r % 2) * (bw / 2);
      for (let x = -off; x < S; x += bw) {
        g.fillStyle = `rgba(${150 + Math.floor(Math.random() * 60)},${92 + Math.floor(Math.random() * 36)},${70 + Math.floor(Math.random() * 28)},0.20)`;
        g.fillRect(x + 1, y + 2, bw - 2, bh - 3);
        g.fillStyle = 'rgba(80,56,46,0.22)';
        g.fillRect(x, y, 1.5, bh);
      }
    }
  } else if (styleName === 'stucco') {
    for (let i = 0; i < 70; i++) {
      g.fillStyle = `rgba(255,255,255,${0.03 + Math.random() * 0.06})`;
      g.fillRect(Math.random() * S, 0, 2 + Math.random() * 8, S);
    }
    for (let r = 0; r <= rows; r++) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.fillRect(0, r * ch - 5, S, 6);
      g.fillStyle = 'rgba(80,68,60,0.25)';
      g.fillRect(0, r * ch + 1, S, 2);
      g.fillStyle = 'rgba(255,240,220,0.4)';
      g.fillRect(0, r * ch + 6, S, 2);
    }
  } else if (styleName === 'concrete') {
    for (let r = 0; r <= rows; r++) {
      g.fillStyle = 'rgba(46,50,58,0.32)';
      g.fillRect(0, r * ch - 2, S, 3);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(0, r * ch + 1, S, 1.5);
    }
    for (let col = 0; col <= cols; col++) {
      g.fillStyle = 'rgba(46,50,58,0.24)';
      g.fillRect(col * cw - 2, 0, 3, S);
    }
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * S, y = Math.random() * S, len = 30 + Math.random() * 110;
      const grd = g.createLinearGradient(0, y, 0, y + len);
      grd.addColorStop(0, 'rgba(50,52,58,0.22)');
      grd.addColorStop(1, 'rgba(50,52,58,0)');
      g.fillStyle = grd;
      g.fillRect(x, y, 3 + Math.random() * 7, len);
    }
  } else if (styleName === 'glass') {
    g.fillStyle = '#6f7a86';
    g.fillRect(0, 0, S, S);
    for (let r = 0; r <= rows; r++) {
      g.fillStyle = '#aab4c0';
      g.fillRect(0, r * ch - 3, S, 5);
    }
  } else if (styleName === 'modern') {
    g.fillStyle = '#b4b9be';
    for (let r = 0; r < rows; r++) g.fillRect(0, r * ch, S, ch * 0.36);
    g.fillStyle = 'rgba(40,46,54,0.35)';
    for (let r = 0; r < rows; r++) g.fillRect(0, r * ch + ch * 0.36 - 2, S, 2.5);
    // балконные ограждения
    for (let r = 0; r < rows; r++) {
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (let col = 0; col < cols; col++) {
        for (let k = 0; k < 6; k++) g.fillRect(col * cw + 6 + k * (cw - 12) / 5, r * ch + ch * 0.82, 2, ch * 0.16);
      }
    }
  } else if (styleName === 'neon') {
    for (let i = 0; i < 1600; i++) {
      const v = 30 + Math.floor(Math.random() * 44);
      g.fillStyle = `rgba(${v},${v},${v + 18},0.35)`;
      g.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }
    for (let r = 0; r <= rows; r++) {
      g.fillStyle = 'rgba(10,8,20,0.5)';
      g.fillRect(0, r * ch - 2, S, 3);
    }
  }

  const neonCols = ['#ff3fa4', '#22d8ff', '#ffcf4a', '#b44cff', '#4dffb8'];
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      let x, y, w, h;
      if (styleName === 'glass') {
        x = col * cw + 3; y = r * ch + 3; w = cw - 6; h = ch - 8;
      } else if (styleName === 'modern') {
        x = col * cw + 5; y = r * ch + ch * 0.4; w = cw - 10; h = ch * 0.56;
      } else if (styleName === 'neon') {
        x = col * cw + cw * 0.22; y = r * ch + ch * 0.2; w = cw * 0.54; h = ch * 0.52;
      } else {
        x = col * cw + cw * 0.15; y = r * ch + ch * 0.18; w = cw * 0.7; h = ch * 0.58;
      }

      // стекло: градиент неба + диагональный блик
      const gg = g.createLinearGradient(x, y, x + w * 0.45, y + h);
      if (styleName === 'glass') {
        gg.addColorStop(0, '#8fc0ea');
        gg.addColorStop(0.45, '#33628f');
        gg.addColorStop(1, '#152e4c');
      } else {
        gg.addColorStop(0, '#456c90');
        gg.addColorStop(0.5, '#193048');
        gg.addColorStop(1, '#0c1725');
      }
      g.fillStyle = gg;
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(255,255,255,0.15)';
      g.beginPath();
      g.moveTo(x + w * 0.12, y); g.lineTo(x + w * 0.36, y);
      g.lineTo(x + w * 0.12, y + h * 0.62); g.lineTo(x, y + h * 0.62);
      g.closePath(); g.fill();

      // рама / переплёт
      g.strokeStyle = styleName === 'brick' ? 'rgba(165,155,140,0.5)'
        : styleName === 'stucco' ? 'rgba(170,175,180,0.55)'
          : 'rgba(16,20,26,0.85)';
      g.lineWidth = styleName === 'glass' ? 2.5 : 3.5;
      g.strokeRect(x, y, w, h);
      if (styleName === 'glass' || styleName === 'modern') {
        g.fillStyle = 'rgba(14,20,28,0.75)';
        g.fillRect(x + w * 0.49, y, 2.5, h);
      } else {
        g.fillStyle = 'rgba(14,18,24,0.7)';
        g.fillRect(x + w * 0.48, y, 2, h);
        g.fillRect(x, y + h * 0.48, w, 2);
        g.fillStyle = 'rgba(255,255,255,0.55)';
        g.fillRect(x - 3, y + h, w + 6, 4);
        if (styleName === 'brick') {
          g.fillStyle = 'rgba(60,40,32,0.35)';
          g.fillRect(x - 4, y - 5, w + 8, 5);
        }
        // кондиционер под окном
        if (Math.random() > 0.72) {
          g.fillStyle = '#c8ccd2';
          g.fillRect(x + w * 0.55, y + h + 6, w * 0.34, h * 0.2);
          g.fillStyle = 'rgba(40,46,54,0.55)';
          g.fillRect(x + w * 0.58, y + h + 8, w * 0.28, 2);
        }
      }

      // ночная подсветка окон
      if (Math.random() < st.litP) {
        const warm = Math.random() > 0.32;
        const a = 0.32 + Math.random() * 0.62;
        ge.fillStyle = warm ? `rgba(255,205,130,${a})` : `rgba(170,220,255,${a * 0.85})`;
        ge.fillRect(x, y, w, h);
        ge.fillStyle = 'rgba(0,0,0,0.5)';
        if (Math.random() > 0.45) ge.fillRect(x + w * 0.48, y, Math.max(2, w * 0.045), h);
        if (Math.random() > 0.6) ge.fillRect(x, y + h * 0.55, w, Math.max(2, h * 0.06));
      }

      // неоновая трубка на фасаде
      if (styleName === 'neon') {
        const nc = neonCols[(col + r) % neonCols.length];
        g.globalAlpha = 0.6;
        g.fillStyle = nc;
        g.fillRect(col * cw + 4, r * ch + 5, 4, ch - 10);
        g.globalAlpha = 1;
        ge.fillStyle = nc;
        ge.fillRect(col * cw + 4, r * ch + 5, 4, ch - 10);
      }
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const emissive = new THREE.CanvasTexture(e);
  emissive.wrapS = emissive.wrapT = THREE.RepeatWrapping;
  emissive.colorSpace = THREE.SRGBColorSpace;

  return { map, emissive };
}

function makeAsphaltTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // база: тёмный асфальт с лёгким градиентом
  const base = g.createLinearGradient(0, 0, S, S);
  base.addColorStop(0, '#33373d');
  base.addColorStop(0.5, '#3a3e45');
  base.addColorStop(1, '#31353b');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  // крупные пятна износа и ремонта (битумные заплатки)
  for (let i = 0; i < 46; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 40 + Math.random() * 150;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.5;
    grd.addColorStop(0, dark ? `rgba(18,20,24,${0.1 + Math.random() * 0.16})` : `rgba(110,116,126,${0.05 + Math.random() * 0.08})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // мелкий щебень: тысячи крупинок разных оттенков (близко видно фактуру камня)
  for (let i = 0; i < 52000; i++) {
    const v = 36 + Math.floor(Math.random() * 96);
    const warm = Math.random() * 8 - 4;
    g.fillStyle = `rgba(${v + warm},${v + 2},${v + 6 - warm},${0.3 + Math.random() * 0.5})`;
    const s = Math.random() * 2.8 + 0.5;
    g.beginPath();
    g.ellipse(Math.random() * S, Math.random() * S, s, s * (0.6 + Math.random() * 0.6), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  // светлые вкрапления гравия
  for (let i = 0; i < 5200; i++) {
    const v = 150 + Math.floor(Math.random() * 70);
    g.fillStyle = `rgba(${v},${v + 3},${v + 8},${0.16 + Math.random() * 0.34})`;
    const s = Math.random() * 2.2 + 0.6;
    g.fillRect(Math.random() * S, Math.random() * S, s, s);
  }
  // трещины: ветвящиеся тёмные линии с рваным краем
  for (let i = 0; i < 34; i++) {
    let x = Math.random() * S, y = Math.random() * S;
    g.strokeStyle = `rgba(10,11,14,${0.35 + Math.random() * 0.35})`;
    g.lineWidth = 0.8 + Math.random() * 1.8;
    g.beginPath();
    g.moveTo(x, y);
    let ang = Math.random() * Math.PI * 2;
    for (let k = 0; k < 9; k++) {
      ang += (Math.random() - 0.5) * 0.9;
      x += Math.cos(ang) * (10 + Math.random() * 26);
      y += Math.sin(ang) * (10 + Math.random() * 26);
      g.lineTo(x, y);
    }
    g.stroke();
    if (Math.random() < 0.6) {
      g.strokeStyle = 'rgba(120,126,136,0.12)';
      g.lineWidth = 0.6;
      g.stroke();
    }
  }
  // следы шин: мягкие продольные полосы
  for (let i = 0; i < 10; i++) {
    const y = Math.random() * S;
    g.strokeStyle = `rgba(14,15,18,${0.08 + Math.random() * 0.1})`;
    g.lineWidth = 8 + Math.random() * 22;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(S * 0.33, y + (Math.random() - 0.5) * 40, S * 0.66, y + (Math.random() - 0.5) * 40, S, y + (Math.random() - 0.5) * 20);
    g.stroke();
  }
  // масляные разводы
  for (let i = 0; i < 12; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 14 + Math.random() * 40;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(8,10,16,0.3)');
    grd.addColorStop(0.6, 'rgba(20,24,36,0.16)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(40, 40);
  t.anisotropy = 16;
  return t;
}

function makeMudTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 30; i++) {
    const x = S / 2 + (Math.random() - 0.5) * S * 0.55;
    const y = S / 2 + (Math.random() - 0.5) * S * 0.55;
    const r = 18 + Math.random() * 55;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.12 + Math.random() * 0.3;
    const col = Math.random() > 0.5 ? '84,62,38' : '58,44,30';
    grd.addColorStop(0, `rgba(${col},${a})`);
    grd.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, r * (0.7 + Math.random() * 0.7), r * (0.5 + Math.random() * 0.6), Math.random() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 900; i++) {
    const v = 40 + Math.random() * 80;
    g.fillStyle = `rgba(${v + 24},${v + 8},${v - 12},${0.12 + Math.random() * 0.4})`;
    g.fillRect(S / 2 + (Math.random() - 0.5) * S * 0.8, S / 2 + (Math.random() - 0.5) * S * 0.8, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSidewalkTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#8f97a2';
  g.fillRect(0, 0, S, S);
  // плитка 4×4: каждая плита чуть своего оттенка, с фаской и швами
  const n = 4, cell = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = 132 + Math.floor(Math.random() * 34);
      g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      g.fillRect(i * cell + 2, j * cell + 2, cell - 4, cell - 4);
      // лёгкий блик сверху-слева
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(i * cell + 2, j * cell + 2, cell - 4, 3);
      g.fillStyle = 'rgba(20,24,30,0.12)';
      g.fillRect(i * cell + 2, (j + 1) * cell - 5, cell - 4, 3);
    }
  }
  // швы
  g.strokeStyle = 'rgba(38,42,50,0.72)';
  g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * cell, 0); g.lineTo(i * cell, S); g.stroke();
    g.beginPath(); g.moveTo(0, i * cell); g.lineTo(S, i * cell); g.stroke();
  }
  // мелкая крошка и потёртости
  for (let i = 0; i < 16000; i++) {
    const v = 90 + Math.floor(Math.random() * 110);
    g.fillStyle = `rgba(${v},${v + 2},${v + 6},${0.12 + Math.random() * 0.22})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 10 + Math.random() * 34;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, `rgba(40,44,52,${0.06 + Math.random() * 0.1})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // тонкие трещинки
  for (let i = 0; i < 8; i++) {
    let x = Math.random() * S, y = Math.random() * S;
    g.strokeStyle = 'rgba(30,34,40,0.35)';
    g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 44; y += (Math.random() - 0.5) * 44; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1, 1);
  t.anisotropy = 16;
  return t;
}

// Бордюрный камень: секции с фаской, тёмными швами и сколами
function makeCurbTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#aeb6c0';
  g.fillRect(0, 0, S, S);
  const n = 8, w = S / n;
  for (let i = 0; i < n; i++) {
    const v = 158 + Math.floor(Math.random() * 34);
    g.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    g.fillRect(i * w + 2, 0, w - 4, S);
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(i * w + 2, 0, 4, S);
    g.fillStyle = 'rgba(20,24,30,0.22)';
    g.fillRect((i + 1) * w - 7, 0, 5, S);
  }
  for (let i = 0; i < 4000; i++) {
    const v = 110 + Math.floor(Math.random() * 100);
    g.fillStyle = `rgba(${v},${v},${v + 6},${0.1 + Math.random() * 0.2})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  // жёлто-чёрная сигнальная полоса не нужна — только бетон; тёмные потёки
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * S;
    g.fillStyle = `rgba(40,44,52,${0.05 + Math.random() * 0.1})`;
    g.fillRect(x, 0, 3 + Math.random() * 10, S);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1, 1);
  t.anisotropy = 16;
  return t;
}

function makeSeaTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, S, S);
  grd.addColorStop(0, '#1e86c8');
  grd.addColorStop(0.5, '#146fb4');
  grd.addColorStop(1, '#1b7ec2');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * S;
    const x = Math.random() * S;
    const w = 20 + Math.random() * 90;
    g.strokeStyle = `rgba(${180 + Math.floor(Math.random() * 60)},${225 + Math.floor(Math.random() * 30)},255,${0.06 + Math.random() * 0.16})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + w * 0.3, y - 5, x + w * 0.6, y + 5, x + w, y);
    g.stroke();
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(6,36,80,${0.08 + Math.random() * 0.14})`;
    g.beginPath();
    g.ellipse(Math.random() * S, Math.random() * S, 30 + Math.random() * 70, 8 + Math.random() * 16, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(18, 18);
  t.anisotropy = 8;
  return t;
}

function makeSandTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#e2cd8f';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(255,244,200,${Math.random() * 0.35})` : `rgba(150,120,70,${Math.random() * 0.3})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(170,140,90,${0.15 + Math.random() * 0.15})`;
    g.lineWidth = 1.5;
    g.beginPath();
    const y = Math.random() * S;
    g.moveTo(0, y);
    g.bezierCurveTo(S * 0.3, y - 10, S * 0.6, y + 12, S, y - 4);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(4, 4);
  t.anisotropy = 8;
  return t;
}

function makeGrassTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#4d8a3c';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(Math.random() * 70);
    g.fillStyle = `rgba(${40 + v},${110 + v},${40 + v * 0.4},${0.25 + Math.random() * 0.35})`;
    g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 2 + Math.random() * 3);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(40,70,28,${0.12 + Math.random() * 0.12})`;
    g.beginPath();
    g.ellipse(Math.random() * S, Math.random() * S, 10 + Math.random() * 30, 6 + Math.random() * 18, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(6, 6);
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- geometry helpers

function scaleBoxUVs(geo, w, h, d, tileU, tileV) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const du = dims[f][0], dv = dims[f][1];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      if (f === 2 || f === 3) uv.setXY(idx, 0.004, 0.004);
      else uv.setXY(idx, uv.getX(idx) * (du / tileU), uv.getY(idx) * (dv / tileV));
    }
  }
  uv.needsUpdate = true;
}

function tint(geo, color) {
  if (geo.index) geo = geo.toNonIndexed();
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function boxGeo(w, h, d, x, y, z, color, uv = false) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uv) scaleBoxUVs(g, w, h, d, 7, 10);
  g.translate(x, y, z);
  return tint(g, color);
}

// Текстурированная плита тротуара: неиндексированный quad с UV, масштабированными под метры
function walkPlaneGeo(w, d, x, y, z, tile) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
  g.translate(x, y, z);
  return g;
}

// Текстурированный бордюр: бокс с UV вдоль длинной стороны
function curbBoxGeo(w, h, d, x, y, z, uPerM) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const uv = g.attributes.uv;
  const su = Math.max(w, d) * uPerM;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * (h * 1.6));
  g.translate(x, y, z);
  return g;
}

// ---------------------------------------------------------------- sky

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */`
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uHor, uTop, pow(h, 1.15));

  // horizon warm band
  float band = exp(-pow(max(d.y, 0.0) * 7.0, 1.6));
  col += uSunColor * band * 0.16 * (1.0 - uNight);

  // sun glow + disk
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * pow(sd, 24.0) * 0.30;
  col += uSunColor * pow(sd, 2400.0) * 6.0;

  // moon
  float md = max(dot(d, -uSunDir), 0.0);
  col += vec3(0.85, 0.90, 1.0) * pow(md, 3000.0) * 5.0 * uNight;
  col += vec3(0.55, 0.65, 0.9) * pow(md, 90.0) * 0.10 * uNight;

  // stars
  if (uNight > 0.01 && d.y > -0.02) {
    vec3 sp = d * 340.0;
    vec3 cell = floor(sp);
    float rnd = hash(cell);
    float star = smoothstep(0.9972, 1.0, rnd);
    float tw = 0.65 + 0.35 * sin(rnd * 90.0 + rnd * 40.0);
    col += vec3(0.86, 0.92, 1.0) * star * tw * uNight * 1.5 * smoothstep(0.0, 0.18, d.y);
    vec3 sp2 = d * 720.0;
    float star2 = smoothstep(0.9988, 1.0, hash(floor(sp2)));
    col += vec3(1.0, 0.95, 0.86) * star2 * uNight * 1.1 * smoothstep(0.0, 0.25, d.y);
  }

  gl_FragColor = vec4(col, 1.0);
}`;

// ---------------------------------------------------------------- embankment

// набережная: бетонная стена до воды, парапет, перила и лестницы к воде вдоль всего берега
function buildEmbankment(scene, land, waterY) {
  const geos = [];
  const seg = 176;
  const stairs = [
    { a: -Math.PI / 2, hw: 0.012 },
    { a: Math.PI, hw: 0.012 },
    { a: Math.PI / 2 + 0.17, hw: 0.011 },
    { a: 0.19, hw: 0.011 },
  ];
  const gaps = [
    { a: Math.PI / 2, hw: 0.016 },
    { a: 0, hw: 0.016 },
    ...stairs,
  ];
  const norm = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
  const inGap = (a) => gaps.some((g) => Math.abs(norm(a - g.a)) < g.hw);
  const segBox = (x1, z1, x2, z2, y0, y1, thick, color) => {
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 1e-4) return;
    const ang = Math.atan2(dz, dx);
    const g = new THREE.BoxGeometry(len + 0.3, y1 - y0, thick);
    g.rotateY(-ang);
    g.translate((x1 + x2) / 2, (y0 + y1) / 2, (z1 + z2) / 2);
    geos.push(tint(g, color));
  };
  const ring = (scale) => {
    const out = [];
    for (let i = 0; i < seg; i++) out.push(coastPoint(land, (i / seg) * Math.PI * 2, scale));
    return out;
  };
  const outer = ring(1.008);
  const inner = ring(0.994);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    const o1 = outer[i], o2 = outer[j], n1 = inner[i], n2 = inner[j];
    segBox(o1[0], o1[1], o2[0], o2[1], -2.6, 0.5, 1.6, 0x8a919b);
    const mx = (o1[0] + o2[0]) / 2, mz = (o1[1] + o2[1]) / 2;
    const a = Math.atan2(mz - land.z, mx - land.x);
    if (inGap(a)) continue;
    segBox(n1[0], n1[1], n2[0], n2[1], 0.5, 1.14, 0.52, 0xa4abb5);
    segBox(n1[0], n1[1], n2[0], n2[1], 1.72, 1.82, 0.12, 0x3c424a);
    const post = new THREE.BoxGeometry(0.1, 0.62, 0.1);
    post.translate(n1[0], 1.45, n1[1]);
    geos.push(tint(post, 0x3c424a));
  }
  // лестницы к воде в разрывах парапета
  for (const st of stairs) {
    const [ex, ez] = coastPoint(land, st.a, 0.992);
    const ux = ex - land.x, uz = ez - land.z;
    const ul = Math.hypot(ux, uz) || 1;
    const ox = ux / ul, oz = uz / ul;
    const tx = -oz, tz = ox;
    const tang = Math.atan2(tz, tx);
    for (let k = 0; k < 8; k++) {
      const d = 0.45 + k * 0.62;
      const top = 0.3 - k * 0.12;
      const g = new THREE.BoxGeometry(5.0, 0.55, 0.72);
      g.rotateY(-tang);
      g.translate(ex + ox * d, top - 0.275, ez + oz * d);
      geos.push(tint(g, 0x9aa1ab));
    }
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(0.34, 1.5, 5.6);
      g.rotateY(-tang);
      g.translate(ex + ox * 2.6 + tx * s * 2.65, 0.0, ez + oz * 2.6 + tz * s * 2.65);
      geos.push(tint(g, 0x8a919b));
    }
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.06 }));
  mesh.name = 'embankment';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  void waterY;
  return mesh;
}

// ---------------------------------------------------------------- world

// Атлас неоновых вывесок города: 16 ячеек 512×128 в одном полотне 1024×1024.
const NEON_ATLAS_WORDS = [
  ['БАНК', '#ff3fa4', '#fff'], ['КАЗИНО', '#ffcf4a', '#2a1206'],
  ['ОТЕЛЬ', '#22d8ff', '#04202c'], ['24/7', '#4dffb8', '#04241a'],
  ['КЛУБ', '#b44cff', '#fff'], ['МАГАЗИН', '#ff6a3a', '#fff'],
  ['БАР', '#ff3a5a', '#fff'], ['ТЮНИНГ', '#4d9bff', '#fff'],
  ['АПТЕКА', '#3fe07a', '#04240f'], ['ПИЦЦА', '#ff7a2a', '#fff'],
  ['СУШИ', '#ff5aa8', '#fff'], ['КОФЕ', '#e8c07a', '#2a1a0a'],
  ['ТАКСИ', '#ffd23a', '#1a1404'], ['АВТО', '#3fe0ff', '#04202c'],
  ['КИНО', '#ff4a4a', '#fff'], ['НЕОН', '#ff3fd0', '#fff'],
];

function makeNeonAtlas() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const cw = 512, ch = 128;
  for (let i = 0; i < NEON_ATLAS_WORDS.length; i++) {
    const [word, col, ink] = NEON_ATLAS_WORDS[i];
    const col_i = i % 2, row = Math.floor(i / 2);
    const x = col_i * cw, y = row * ch;
    // тёмная подложка
    g.fillStyle = 'rgba(8,10,22,0.92)';
    g.fillRect(x + 4, y + 4, cw - 8, ch - 8);
    // неоновая рамка
    g.strokeStyle = col;
    g.lineWidth = 7;
    g.shadowColor = col;
    g.shadowBlur = 18;
    g.strokeRect(x + 10, y + 10, cw - 20, ch - 20);
    // текст
    g.fillStyle = col;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let size = 78;
    while (size > 28) {
      g.font = `900 ${size}px Segoe UI, Arial, sans-serif`;
      if (g.measureText(word).width < cw - 80) break;
      size -= 4;
    }
    g.shadowBlur = 22;
    g.fillText(word, x + cw / 2, y + ch / 2 + 4);
    g.shadowBlur = 0;
    g.fillStyle = ink;
    g.globalAlpha = 0.85;
    g.fillText(word, x + cw / 2, y + ch / 2 + 4);
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// квад вывески с UV, вырезанными под ячейку атласа
function neonSignQuad(cell, sw, sh) {
  const geo = new THREE.PlaneGeometry(sw, sh);
  const col = cell % 2, row = Math.floor(cell / 2);
  const u0 = col * 0.5, u1 = u0 + 0.5;
  const vTop = 1 - row / 8, vBot = 1 - (row + 1) / 8;
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) {
    uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), vBot + uv.getY(k) * (vTop - vBot));
  }
  uv.needsUpdate = true;
  return geo;
}

export function createWorld(scene, renderer, quality = 'medium') {
  const rng = mulberry32(20260619);
  const colliders = [];
  const blocks = [];
  const roadNodes = [];
  const { n, pitch, block, half } = CITY;

  scene.fog = new THREE.FogExp2(0x8fa9c4, 0.0016);

  // ---- городская суша: естественный берег (мысы/бухты) вместо квадратной плиты
  const asphalt = makeAsphaltTexture();
  asphalt.repeat.set(1 / 18, 1 / 18);
  const edge = CITY.seaEdge; // 432 (номинал для карт и границ)
  const cityPts = coastPolygon(CITY_LAND, 224, 1.0);
  const cityShape = new THREE.Shape(cityPts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const groundGeo = new THREE.ShapeGeometry(cityShape);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: asphalt, color: 0xb2b8c2, roughness: 0.9, metalness: 0.04, side: THREE.DoubleSide })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // променад вдоль берега: бетонная полоса от внешней кольцевой дороги до парапета
  {
    const promShape = new THREE.Shape(cityPts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const hole = [];
    const hIn = 417;
    for (let k = 0; k < 120; k++) {
      const a = (k / 120) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const rr = hIn / Math.max(Math.abs(c), Math.abs(s));
      hole.push(new THREE.Vector2(c * rr, -(s * rr)));
    }
    promShape.holes.push(new THREE.Path(hole));
    const promGeo = new THREE.ShapeGeometry(promShape);
    promGeo.rotateX(-Math.PI / 2);
    const promTex = makeSidewalkTexture();
    promTex.repeat.set(1 / 3.2, 1 / 3.2);
    const promMat = new THREE.MeshStandardMaterial({
      map: promTex, color: 0xc0c6d0, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const prom = new THREE.Mesh(promGeo, promMat);
    prom.position.y = 0.05;
    prom.receiveShadow = true;
    scene.add(prom);
  }

  // набережная: бетонная стена до воды, парапет, перила, лестницы к воде
  buildEmbankment(scene, CITY_LAND, CITY.waterY);

  // море: гладкая вода без тайловой текстуры и пиксельных бликов — рябь в шейдере
  const seaUniforms = { uSeaT: { value: 0 } };
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x1f7fb6, roughness: 0.34, metalness: 0.22, envMapIntensity: 0.85,
    emissive: 0x04213c, emissiveIntensity: 0.16,
  });
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSeaT = seaUniforms.uSeaT;
    shader.vertexShader = 'varying vec3 vSeaW;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vSeaW = (modelMatrix * vec4(position, 1.0)).xyz;'
    );
    shader.fragmentShader = 'varying vec3 vSeaW;\nuniform float uSeaT;\n' + shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `#include <normal_fragment_begin>
      {
        vec2 p = vSeaW.xz;
        float nx = cos(p.x * 0.045 + uSeaT * 0.9) * 0.03 + cos(p.x * 0.13 - p.y * 0.07 + uSeaT * 1.6) * 0.016;
        float nz = cos(p.y * 0.05 + uSeaT * 0.8) * 0.03 + cos(p.y * 0.14 + p.x * 0.06 - uSeaT * 1.4) * 0.016;
        normal = normalize(normal + vec3(-nx, 0.0, -nz));
      }`
    );
  };
  seaMat.customProgramCacheKey = () => 'neon4-sea-smooth';
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5600, 5600, 1, 1), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = CITY.waterY;
  sea.receiveShadow = true;
  scene.add(sea);
  const seaTex = null;
  void makeSeaTexture;

  // локальные волны рядом с игроком: сетка следует за камерой, волны считает вершинный шейдер (GPU) — без CPU-перебора 2401 вершины каждый кадр
  const waveGeo = new THREE.PlaneGeometry(420, 420, 48, 48);
  waveGeo.rotateX(-Math.PI / 2);
  const waveMat = new THREE.MeshStandardMaterial({
    color: 0x8fc6e0, roughness: 0.28, metalness: 0.16, transparent: true, opacity: 0.38,
    depthWrite: false, emissive: 0x06233f, emissiveIntensity: 0.25,
  });
  const waveUniforms = { uWaveT: { value: 0 } };
  waveMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaveT = waveUniforms.uWaveT;
    shader.vertexShader = 'uniform float uWaveT;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  transformed.y += sin(position.x * 0.085 + uWaveT * 1.6) * 0.24 + cos(position.z * 0.11 + uWaveT * 1.2) * 0.19;'
    );
  };
  waveMat.customProgramCacheKey = () => 'neon4-waves-gpu';
  const waves = new THREE.Mesh(waveGeo, waveMat);
  waves.position.y = CITY.waterY + 0.06;
  waves.renderOrder = 1;
  waves.frustumCulled = false;
  waves.visible = false; // отключено: прозрачная волновая сетка давала мерцающие блики на воде
  scene.add(waves);

  // острова: естественные очертания (мысы/бухты), песчаный пляж и плавный спуск к воде
  const islCoastMat = makeCoastMaterial();
  const islandPalms = [];
  for (const isl of ISLANDS) {
    const g = new THREE.Group();
    g.position.set(isl.x, 0, isl.z);
    const isPrisonIsland = isl.name === 'Чёрный Дельфин';
    const isPavlovy = isl.name === 'Павловы острова';
    const isBlackMarket = isl.name === 'Чёрный рынок';
    const terrain = new THREE.Mesh(
      coastTerrainGeometry(
        { x: isl.x, z: isl.z, r: isl.r, seed: isl.r * 0.31 + 3 },
        { top: isl.top, waterY: CITY.waterY, inner: isPrisonIsland ? 0x6f7a52 : isPavlovy ? 0x5a7a4a : isBlackMarket ? 0x4a4a56 : 0x5c8a3e, sand: 0xe2cd8f, seg: 76 }
      ),
      islCoastMat
    );
    terrain.name = 'island-coast-' + isl.name;
    terrain.receiveShadow = true;
    scene.add(terrain);
    // на острове тюрьмы пальмы и хижины не нужны — там плац, корпус и вышки; на Павловых островах — руины (pavlovy.js)
    if (!isPrisonIsland && !isPavlovy && !isBlackMarket) {
    // пальмы
    const palms = 12 + Math.floor(rng() * 8);
    for (let k = 0; k < palms; k++) {
      const a = rng() * Math.PI * 2;
      const rr = isl.r * (0.22 + rng() * 0.5);
      const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
      const th = 4.2 + rng() * 3.8;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, th, 6), new THREE.MeshStandardMaterial({ color: 0x7a5a36, roughness: 0.9 }));
      trunk.position.set(px, isl.top + th / 2, pz);
      trunk.rotation.z = (rng() - 0.5) * 0.25;
      trunk.castShadow = true;
      g.add(trunk);
      const crownMat = new THREE.MeshStandardMaterial({ color: rng() > 0.5 ? 0x3f9a3a : 0x57b246, roughness: 0.85 });
      for (let l = 0; l < 6; l++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 3.4, 5), crownMat);
        const la = (l / 6) * Math.PI * 2 + rng() * 0.4;
        leaf.position.set(px + Math.cos(la) * 1.25, isl.top + th + 0.1, pz + Math.sin(la) * 1.25);
        leaf.rotation.z = Math.cos(la) * 1.15;
        leaf.rotation.x = -Math.sin(la) * 1.15;
        leaf.castShadow = true;
        g.add(leaf);
      }
    }
    // домики-хижины
    const huts = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < huts; k++) {
      const a = rng() * Math.PI * 2;
      const rr = isl.r * (0.16 + rng() * 0.28);
      const hx = Math.cos(a) * rr, hz = Math.sin(a) * rr;
      const w = 4.5 + rng() * 3, d = 4.5 + rng() * 3, h = 3 + rng() * 1.8;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: [0xf2e2c4, 0xffd9a8, 0xbfe6ff, 0xffc2d6][k % 4], roughness: 0.8 }));
      wall.position.set(hx, isl.top + h / 2 + 0.1, hz);
      wall.castShadow = true; wall.receiveShadow = true;
      g.add(wall);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.8, 4),
        new THREE.MeshStandardMaterial({ color: 0xc4553a, roughness: 0.7 }));
      roof.position.set(hx, isl.top + h + 0.95, hz);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);
      colliders.push({
        minX: hx + isl.x - w / 2, maxX: hx + isl.x + w / 2,
        minZ: hz + isl.z - d / 2, maxZ: hz + isl.z + d / 2,
        h, top: isl.top + h + 1.9, minY: isl.top - 0.3,
      });
    }
    }
    scene.add(g);
    isl.group = g;
  }

  // причалы (дощатые пирсы)
  const woodMats = [0xb98a55, 0xa97a48, 0xc79a64].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6a4a2c, roughness: 0.9 });
  for (const d of DOCKS) {
    const g = new THREE.Group();
    const planks = 8;
    for (let k = 0; k < planks; k++) {
      const pl = d.len / planks;
      const off = -d.len / 2 + pl * (k + 0.5);
      const geo = d.axis === 'z' ? new THREE.BoxGeometry(d.w, 0.22, pl - 0.12) : new THREE.BoxGeometry(pl - 0.12, 0.22, d.w);
      const plank = new THREE.Mesh(geo, woodMats[k % 3]);
      plank.position.set(d.x + (d.axis === 'x' ? off : 0), 0.24, d.z + (d.axis === 'z' ? off : 0));
      plank.castShadow = true; plank.receiveShadow = true;
      g.add(plank);
    }
    for (const s of [-1, 1]) {
      const endOff = s * (d.len / 2 - 0.6);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2.4, 8), postMat);
        const px = d.x + (d.axis === 'x' ? endOff : side * (d.w / 2 - 0.35));
        const pz = d.z + (d.axis === 'z' ? endOff : side * (d.w / 2 - 0.35));
        post.position.set(px, -0.8, pz);
        post.castShadow = true;
        g.add(post);
      }
    }
    scene.add(g);
  }

  // ---- три поселения: Пупкино (космодром → Марс), Ляпиково (люди-ляпики), Подмышкино (10 голодных детей и босс)
  const settlements = buildSettlements(scene);
  for (const c of settlements.colliders) colliders.push(c);
  // ---- аэродром, военная база и мосты к ним
  const cityExtras = buildCityExtras(scene);
  for (const c of cityExtras.colliders) colliders.push(c);
  // ---- Neon Coast 5: Хадымово, Косульск, Мегамост, ФБР, Центральный банк
  const neon4 = buildNeon4World(scene, colliders);
  const allBridges = [...BRIDGES, ...NEON4_BRIDGES];

  // ---- city assembly: зонирование (даунтаун / жилые / порт / парки)
  const facadeGeos = {};
  for (const k of Object.keys(FACADE_STYLES)) facadeGeos[k] = [];
  const styleCounts = {};
  const detailGeos = [];
  const walkGeos = [];
  const curbGeos = [];
  const lampGeos = [];
  const signQuads = [];
  const markGeos = [];
  const treeGeos = [];
  const neonAtlas = makeNeonAtlas();
  const y0 = CITY.sidewalk;

  // яркая майамская палитра: коралл, бирюза, персик, лаванда, крем
  const palette = [0xff8a7a, 0xffb36b, 0xffd66b, 0x7be0c4, 0x63c7ff, 0x9d8cff, 0xff8ec7,
    0xf4e6c8, 0x9be3a8, 0xffa07a, 0x6fd3e8, 0xe8d8ff, 0xf2b5a0, 0xbfe8ff, 0xffe2a8, 0x86d9b8];
  const awningCols = [0xe8453c, 0x1f9e8a, 0xf2b23a, 0x2a6cd8, 0xffffff, 0xff6aa8, 0x2fb86a];
  const signCols = [0xff4fa0, 0x3fe0ff, 0xffd24a, 0xff7a3a, 0x7aff9a, 0xb56bff, 0xff4a4a];
  const roofCols = [0x5a6068, 0x7a4a3a, 0x3f5a6a, 0x8a6a4a, 0x4a4a5a, 0x6a3a3a, 0x3a5a4a, 0x8a8f96];
  const glassCols = [0x7fa8c8, 0x8fb0d0, 0x6f98b8, 0x9ab8d8, 0x6a8fb0, 0xa8c4dc];
  const SHOP_CELLS = [5, 3, 6, 11, 9, 10, 8, 4, 12, 13, 14];
  const TOWER_CELLS = [1, 2, 4, 14, 15, 5, 13, 11, 0];
  const RES_CELLS = [5, 3, 6, 11, 9, 10, 8];
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];

  // неоновая вывеска на стене: сторона 0=+z, 1=-z, 2=+x, 3=-x
  const addSign = (cell, sw, sh, cx, cz, w, d, side, along, y, out = 0.2) => {
    const g = neonSignQuad(cell, sw, sh).toNonIndexed();
    let px = cx, pz = cz, ry = 0;
    if (side === 0) { px = cx + along; pz = cz + d / 2 + out; ry = 0; }
    else if (side === 1) { px = cx - along; pz = cz - d / 2 - out; ry = Math.PI; }
    else if (side === 2) { px = cx + w / 2 + out; pz = cz - along; ry = Math.PI / 2; }
    else { px = cx - w / 2 - out; pz = cz + along; ry = -Math.PI / 2; }
    g.rotateY(ry);
    g.translate(px, y, pz);
    signQuads.push(g);
  };

  const addBld = (cx, cz, w, d, h, style, col, o = {}) => {
    const st = FACADE_STYLES[style];
    const wall = boxGeo(w, h, d, cx, y0 + h / 2, cz, col, false);
    scaleBoxUVs(wall, w, h, d, st.tileU, st.tileV);
    facadeGeos[style].push(wall);
    const vStart = styleCounts[style] || 0;
    const vCount = wall.attributes.position.count;
    styleCounts[style] = vStart + vCount;
    const dIdx0 = detailGeos.length, lIdx0 = lampGeos.length, sIdx0 = signQuads.length;

    // крыша, парапет, технадстройки
    detailGeos.push(boxGeo(w + 0.6, 0.7, d + 0.6, cx, y0 + h + 0.35, cz, o.roofCol ?? roofCols[Math.floor(rng() * roofCols.length)]));
    detailGeos.push(boxGeo(w + 0.9, 0.28, d + 0.9, cx, y0 + h + 0.82, cz, 0x8a9098));
    if (!o.noClutter) {
      const clutter = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < clutter; k++) {
        const cw = 1.2 + rng() * Math.min(3, w * 0.22);
        const ch = 0.8 + rng() * 2.4;
        const cd = 1.2 + rng() * Math.min(3, d * 0.22);
        detailGeos.push(boxGeo(cw, ch, cd,
          cx + (rng() - 0.5) * Math.max(0, w - cw - 1),
          y0 + h + 0.7 + ch / 2,
          cz + (rng() - 0.5) * Math.max(0, d - cd - 1), 0x8a9098));
      }
    }
    if (o.tank && h < 42 && rng() > 0.4) {
      const tx = cx + (rng() - 0.5) * Math.max(0, w - 4), tz = cz + (rng() - 0.5) * Math.max(0, d - 4);
      detailGeos.push(boxGeo(2.2, 2.6, 2.2, tx, y0 + h + 2.0, tz, 0x6a5a4a));
      detailGeos.push(boxGeo(2.5, 0.3, 2.5, tx, y0 + h + 3.4, tz, 0x4a3f36));
    }
    if (o.ledges) {
      const bs = o.ledges;
      const floors = Math.min(Math.floor(h / 3.2), 8);
      for (let f = 1; f < floors; f += 2) {
        detailGeos.push(boxGeo(w * 0.58, 0.16, 1.2, cx, y0 + f * 3.1 + 1.2, cz + bs * (d / 2 + 0.55), 0xe8e2d8));
        detailGeos.push(boxGeo(w * 0.58, 0.68, 0.08, cx, y0 + f * 3.1 + 1.6, cz + bs * (d / 2 + 1.06), 0x9aa4b0));
      }
    }
    if (o.antenna) {
      const ah = o.antenna;
      const ant = new THREE.CylinderGeometry(0.16, 0.24, ah, 4);
      ant.translate(cx, y0 + h + ah / 2, cz);
      detailGeos.push(tint(ant, 0x4a4f56));
      const light = new THREE.SphereGeometry(0.36, 6, 4);
      light.translate(cx, y0 + h + ah, cz);
      lampGeos.push(tint(light, 0xff4444));
    }
    if (o.awning) {
      const ac = awningCols[Math.floor(rng() * awningCols.length)];
      const sideZ = rng() > 0.5 ? 1 : -1;
      detailGeos.push(boxGeo(w * 0.82, 0.32, 1.5, cx, y0 + 3.2, cz + sideZ * (d / 2 + 0.75), ac));
      detailGeos.push(boxGeo(w * 0.82, 0.5, 0.12, cx, y0 + 2.85, cz + sideZ * (d / 2 + 1.42), 0xf4f4f4));
    }
    if (o.strips) {
      // неоновая контурная подсветка фасада
      const nc = o.strips;
      lampGeos.push(boxGeo(w + 0.16, 0.3, 0.24, cx, y0 + 4.25, cz + d / 2 + 0.12, nc));
      lampGeos.push(boxGeo(w + 0.16, 0.3, 0.24, cx, y0 + 4.25, cz - d / 2 - 0.12, nc));
      lampGeos.push(boxGeo(0.24, 0.3, d + 0.16, cx + w / 2 + 0.12, y0 + 4.25, cz, nc));
      lampGeos.push(boxGeo(0.24, 0.3, d + 0.16, cx - w / 2 - 0.12, y0 + 4.25, cz, nc));
      if (h > 30) {
        for (const sx of [-1, 1]) {
          lampGeos.push(boxGeo(0.34, h * 0.72, 0.34, cx + sx * (w / 2 - 0.05), y0 + h * 0.56, cz + d / 2 + 0.12, nc));
        }
      }
    }
    if (o.signs) {
      for (const sg of o.signs) {
        const maxW = (sg.side < 2 ? w : d) - 1.4;
        const sw = Math.max(2.2, Math.min(sg.sw, maxW));
        addSign(sg.cell, sw, sg.sh, cx, cz, w, d, sg.side, sg.along || 0, sg.y, sg.out ?? 0.2);
      }
    }
    colliders.push({
      minX: cx - w / 2, maxX: cx + w / 2,
      minZ: cz - d / 2, maxZ: cz + d / 2,
      top: y0 + h + 0.7, minY: 0,
      bld: {
        style, vStart, vCount, cx, cz, w, d, h, y0, color: col,
        dIdx0, dIdx1: detailGeos.length, lIdx0, lIdx1: lampGeos.length,
        sIdx0, sIdx1: signQuads.length,
      },
    });
  };

  const PARK_BLOCKS = new Set(['2,2', '6,2', '1,4', '4,6']);
  const reservedSet = new Set(RESERVED_BLOCKS.map((r) => `${Math.round(r.x)}:${Math.round(r.z)}`));

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const bx = -half + pitch * (i + 0.5);
      const bz = -half + pitch * (j + 0.5);
      const isPark = PARK_BLOCKS.has(`${i},${j}`);
      const isDowntown = i >= 3 && i <= 5 && j >= 3 && j <= 5;
      const isPort = (i >= 6 && j >= 3 && j <= 5) || (i <= 2 && j >= 6);
      const zone = isPark ? 'park' : isDowntown ? 'downtown' : isPort ? 'port' : 'residential';
      const reserved = reservedSet.has(`${Math.round(bx)}:${Math.round(bz)}`);
      blocks.push({ x: bx, z: bz, park: isPark, reserved, zone });

      // sidewalk plate: текстурная плитка поверх базовой плиты
      const plate = boxGeo(block, CITY.sidewalk, block, bx, CITY.sidewalk / 2, bz, 0x9aa2ac);
      detailGeos.push(plate);
      walkGeos.push(walkPlaneGeo(block - 0.3, block - 0.3, bx, CITY.sidewalk + 0.014, bz, 3.2));
      // бордюр по периметру квартала: текстурный бетон с фаской
      {
        const cw = 0.42, ch = CITY.sidewalk + 0.1, cy = ch / 2 - 0.02;
        const o = block / 2 + cw / 2;
        curbGeos.push(curbBoxGeo(block + cw * 2, ch, cw, bx, cy, bz + o, 0.55));
        curbGeos.push(curbBoxGeo(block + cw * 2, ch, cw, bx, cy, bz - o, 0.55));
        curbGeos.push(curbBoxGeo(cw, ch, block, bx + o, cy, bz, 0.55));
        curbGeos.push(curbBoxGeo(cw, ch, block, bx - o, cy, bz, 0.55));
      }

      // зарезервированные кварталы (центральный банк, ФБР) — без случайных застроек
      if (reserved) continue;

      if (isPark) {
        detailGeos.push(boxGeo(block - 8, 0.06, block - 8, bx, y0 + 0.03, bz, 0x4f7a3c));
        // дорожки крест-накрест
        detailGeos.push(boxGeo(block - 12, 0.04, 2.6, bx, y0 + 0.07, bz, 0xc8bfa8));
        detailGeos.push(boxGeo(2.6, 0.04, block - 12, bx, y0 + 0.07, bz, 0xc8bfa8));
        // фонтан и скульптура
        detailGeos.push(tint(new THREE.CylinderGeometry(4.2, 4.8, 0.7, 16).translate(bx, y0 + 0.35, bz), 0xb8c6cf));
        detailGeos.push(tint(new THREE.CylinderGeometry(3.5, 3.5, 0.08, 16).translate(bx, y0 + 0.69, bz), 0x4fb8e8));
        detailGeos.push(tint(new THREE.CylinderGeometry(0.5, 0.7, 2.4, 10).translate(bx, y0 + 1.6, bz), 0xd8e2e8));
        detailGeos.push(tint(new THREE.SphereGeometry(0.8, 10, 8).translate(bx, y0 + 3.1, bz), 0x6fd3e8));
        continue;
      }

      if (zone === 'downtown') {
        // небоскрёбы 60–190 м: 1–2 башни на квартал, стекло/модерн/неон, вывески и билборды
        const two = rng() < 0.35;
        const lots = two
          ? [[-(block - 12) * 0.23, 0, (block - 12) * 0.48, block - 12], [(block - 12) * 0.25, 0, (block - 12) * 0.42, block - 12]]
          : [[0, 0, block - 12, block - 12]];
        for (const [ox, oz, lw, ld] of lots) {
          const w = lw * (0.84 + rng() * 0.12);
          const d = ld * (0.84 + rng() * 0.12);
          const cx = bx + ox, cz = bz + oz;
          const h = 60 + rng() * 130;
          const sr = rng();
          const style = sr < 0.5 ? 'glass' : sr < 0.8 ? 'modern' : 'neon';
          const col = style === 'glass' ? pick(glassCols) : pick(palette);
          const signs = [];
          const nSigns = rng() < 0.55 ? 2 : 1;
          for (let k = 0; k < nSigns; k++) {
            const side = Math.floor(rng() * 4);
            const maxW = (side < 2 ? w : d) * 0.62;
            const sw = Math.min(11, maxW);
            signs.push({
              cell: pick(TOWER_CELLS), sw, sh: 2.6, side, along: 0,
              y: y0 + (k === 0 ? h - 6 - rng() * 5 : 7 + rng() * 7),
            });
          }
          if (rng() < 0.6) {
            const bw = Math.min(14, w * 0.72);
            const bzz = d * 0.14;
            signs.push({ cell: pick(TOWER_CELLS), sw: bw, sh: 3.4, side: 0, along: 0, y: y0 + h + 4.2, out: bzz });
            detailGeos.push(boxGeo(bw + 0.5, 0.26, 0.5, cx, y0 + h + 1.9, cz + bzz - 0.1, 0x30343a));
            for (const sx of [-1, 1]) {
              detailGeos.push(boxGeo(0.3, 2.2, 0.3, cx + sx * bw * 0.36, y0 + h + 1.8, cz + bzz - 0.1, 0x30343a));
            }
          }
          addBld(cx, cz, w, d, h, style, col, {
            antenna: rng() < 0.7 ? 6 + rng() * 14 : 0,
            strips: rng() < 0.6 ? pick(signCols) : 0,
            signs,
          });
        }
        continue;
      }

      if (zone === 'port') {
        // склад + контейнерная площадка + портальный кран
        const wh = 8 + rng() * 6;
        const ww = block * (0.62 + rng() * 0.14);
        const wd = 22 + rng() * 8;
        const wcx = bx + (rng() - 0.5) * 5;
        const wcz = bz - block * 0.22;
        const style = rng() < 0.6 ? 'concrete' : 'brick';
        const col = pick([0x8a9aa8, 0x9aa4ae, 0x7a8894, 0xa8a29a]);
        for (let k = -1; k <= 1; k++) {
          detailGeos.push(boxGeo(5.2, wh * 0.62, 0.25, wcx + k * (ww * 0.28), y0 + wh * 0.31, wcz + wd / 2 + 0.1, 0x3a4450));
        }
        addBld(wcx, wcz, ww, wd, wh, style, col, {
          roofCol: 0x4a525c,
          signs: [{ cell: rng() < 0.5 ? 5 : 13, sw: Math.min(10, ww * 0.4), sh: 2.2, side: 0, along: 0, y: y0 + wh + 2.0, out: wd / 2 + 0.3 }],
        });
        // контейнеры: ряды, 1–3 яруса
        const contCols = [0xd8582a, 0x2a6cd8, 0x2f9a5a, 0xd8b02a, 0x8a3ab0, 0xc83a4a, 0x3a8a9a, 0xe8e2d2];
        for (let rr = 0; rr < 3; rr++) {
          const cz = bz + block * 0.07 + rr * 7.6;
          const colsN = 2 + Math.floor(rng() * 2);
          for (let cc = 0; cc < colsN; cc++) {
            const cx = bx - 21 + cc * 12.8 + (rng() - 0.5) * 1.4;
            const stack = 1 + Math.floor(rng() * 3);
            for (let s = 0; s < stack; s++) {
              detailGeos.push(boxGeo(11.8, 2.7, 5.2, cx, y0 + 1.35 + s * 2.75, cz, pick(contCols)));
            }
            colliders.push({ minX: cx - 6, maxX: cx + 6, minZ: cz - 2.7, maxZ: cz + 2.7, top: y0 + stack * 2.75, minY: 0 });
          }
        }
        // портальный кран
        const kx = bx + block * 0.34, kz = bz + block * 0.12;
        const kc = 0xd8a02a;
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            detailGeos.push(boxGeo(0.8, 26, 0.8, kx + sx * 4.2, y0 + 13, kz + sz * 3.4, kc));
          }
          detailGeos.push(boxGeo(0.6, 0.6, 7.6, kx + sx * 4.2, y0 + 8, kz, kc));
        }
        detailGeos.push(boxGeo(12, 1.6, 1.6, kx, y0 + 26.5, kz, kc));
        detailGeos.push(boxGeo(1.4, 1.2, 30, kx - 2, y0 + 27.6, kz + 4, kc));
        detailGeos.push(boxGeo(3.2, 2.6, 3.2, kx, y0 + 29.2, kz - 2, 0x3a4048));
        detailGeos.push(boxGeo(1.0, 4.2, 1.0, kx - 2, y0 + 24.4, kz + 14, 0x2a3038));
        colliders.push({ minX: kx - 5, maxX: kx + 5, minZ: kz - 4, maxZ: kz + 4, top: y0 + 28, minY: 0 });
        continue;
      }

      // residential: пятиэтажки 15–17.5 м, 2–3 корпуса с двором
      const q = block - 12;
      const r = rng();
      let lots;
      if (r < 0.45) lots = [[-q * 0.24, 0, q * 0.30, q * 0.46], [q * 0.24, 0, q * 0.30, q * 0.46]];
      else if (r < 0.8) lots = [[0, -q * 0.25, q * 0.62, q * 0.36], [0, q * 0.25, q * 0.62, q * 0.36]];
      else lots = [[-q * 0.25, -q * 0.25, q * 0.42, q * 0.42], [q * 0.25, -q * 0.25, q * 0.42, q * 0.42], [0, q * 0.27, q * 0.6, q * 0.36]];
      for (const [ox, oz, lw, ld] of lots) {
        const w = lw * (0.86 + rng() * 0.1);
        const d = ld * (0.86 + rng() * 0.1);
        const cx = bx + ox, cz = bz + oz;
        const h = 15 + rng() * 2.5;
        const sr = rng();
        const style = sr < 0.42 ? 'brick' : sr < 0.65 ? 'stucco' : sr < 0.84 ? 'modern' : 'concrete';
        const col = pick(palette);
        const signs = [];
        if (rng() < 0.72) {
          signs.push({
            cell: pick(RES_CELLS), sw: Math.min(7, w * 0.5), sh: 1.8,
            side: rng() > 0.5 ? 0 : 1, along: 0, y: y0 + 4.6,
          });
        }
        addBld(cx, cz, w, d, h, style, col, {
          tank: true,
          awning: rng() < 0.5,
          signs,
        });
      }
    }
  }

  // ---- road markings
  const roadLineY = 0.02;
  for (let i = 0; i <= n; i++) {
    const x = -half + i * pitch;
    for (let j = 0; j < n; j++) {
      const z0 = -half + j * pitch + CITY.road / 2 + 6;
      const z1 = -half + (j + 1) * pitch - CITY.road / 2 - 6;
      for (let z = z0; z < z1; z += 9) {
        markGeos.push(boxGeo(0.35, 0.02, 4.0, x, roadLineY, z + 2, 0xb9bec4));
      }
      // edge lines
      markGeos.push(boxGeo(0.16, 0.02, z1 - z0, x - CITY.road / 2 + 1.2, roadLineY, (z0 + z1) / 2, 0x8f959b));
      markGeos.push(boxGeo(0.16, 0.02, z1 - z0, x + CITY.road / 2 - 1.2, roadLineY, (z0 + z1) / 2, 0x8f959b));
    }
  }
  for (let j = 0; j <= n; j++) {
    const z = -half + j * pitch;
    for (let i = 0; i < n; i++) {
      const x0 = -half + i * pitch + CITY.road / 2 + 6;
      const x1 = -half + (i + 1) * pitch - CITY.road / 2 - 6;
      for (let x = x0; x < x1; x += 9) {
        markGeos.push(boxGeo(4.0, 0.02, 0.35, x + 2, roadLineY, z, 0xb9bec4));
      }
      markGeos.push(boxGeo(x1 - x0, 0.02, 0.16, (x0 + x1) / 2, roadLineY, z - CITY.road / 2 + 1.2, 0x8f959b));
      markGeos.push(boxGeo(x1 - x0, 0.02, 0.16, (x0 + x1) / 2, roadLineY, z + CITY.road / 2 - 1.2, 0x8f959b));
    }
  }
  // crosswalks at intersections
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= n; j++) {
      const x = -half + i * pitch;
      const z = -half + j * pitch;
      for (let k = -3; k <= 3; k++) {
        markGeos.push(boxGeo(0.55, 0.02, 3.4, x + k * 1.5, roadLineY, z + CITY.road / 2 + 2.4, 0xc7ccd2));
        markGeos.push(boxGeo(0.55, 0.02, 3.4, x + k * 1.5, roadLineY, z - CITY.road / 2 - 2.4, 0xc7ccd2));
        markGeos.push(boxGeo(3.4, 0.02, 0.55, x + CITY.road / 2 + 2.4, roadLineY, z + k * 1.5, 0xc7ccd2));
        markGeos.push(boxGeo(3.4, 0.02, 0.55, x - CITY.road / 2 - 2.4, roadLineY, z + k * 1.5, 0xc7ccd2));
      }
      roadNodes.push({ x, z, i, j });
    }
  }

  // уличные фонари и светофоры — инстансами в city_decor.js (дёшево для телефона)

  // ---- фасады: отдельный меш на каждый стиль (общие текстуры, у каждого свой материал)
  const buildings = new THREE.Group();
  buildings.name = 'buildings';
  const facadeMats = [];
  for (const [styleName, geos] of Object.entries(facadeGeos)) {
    if (!geos.length) continue;
    const st = FACADE_STYLES[styleName];
    const tex = makeFacadeTextures(styleName);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: tex.map,
      emissiveMap: tex.emissive,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: st.roughness,
      metalness: st.metalness,
      envMapIntensity: styleName === 'glass' ? 0.4 : 0.3,
    });
    facadeMats.push(mat);
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
    mesh.name = 'facade-' + styleName;
    mesh.userData.style = styleName;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    buildings.add(mesh);
  }
  scene.add(buildings);

  // mergeGeometries(..., false) склеивает неиндексированные геометрии строго по порядку —
  // считаем префиксные суммы вершин, чтобы знать диапазон деталей/ламп каждого здания
  const detailOffsets = [0];
  for (const g of detailGeos) detailOffsets.push(detailOffsets[detailOffsets.length - 1] + g.attributes.position.count);
  const lampOffsets = [0];
  for (const g of lampGeos) lampOffsets.push(lampOffsets[lampOffsets.length - 1] + g.attributes.position.count);
  const signOffsets = [0];
  for (const g of signQuads) signOffsets.push(signOffsets[signOffsets.length - 1] + g.attributes.position.count);
  for (const c of colliders) {
    const b = c.bld;
    if (!b) continue;
    b.dStart = detailOffsets[b.dIdx0];
    b.dCount = detailOffsets[b.dIdx1] - detailOffsets[b.dIdx0];
    b.lStart = lampOffsets[b.lIdx0];
    b.lCount = lampOffsets[b.lIdx1] - lampOffsets[b.lIdx0];
    b.sStart = signOffsets[b.sIdx0] || 0;
    b.sCount = (signOffsets[b.sIdx1] || 0) - (signOffsets[b.sIdx0] || 0);
    delete b.dIdx0; delete b.dIdx1; delete b.lIdx0; delete b.lIdx1; delete b.sIdx0; delete b.sIdx1;
  }

  const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 });
  const details = new THREE.Mesh(mergeGeometries(detailGeos, false), detailMat);
  details.castShadow = true;
  details.receiveShadow = true;
  scene.add(details);

  // тротуары и бордюры: отдельные текстурные меши (плитка + бетонные секции)
  if (walkGeos.length) {
    const walkTex = makeSidewalkTexture();
    const walkMesh = new THREE.Mesh(
      mergeGeometries(walkGeos, false),
      new THREE.MeshStandardMaterial({ map: walkTex, color: 0xc8ced8, roughness: 0.88, metalness: 0.03 })
    );
    walkMesh.receiveShadow = true;
    walkMesh.name = 'sidewalks';
    scene.add(walkMesh);
  }
  if (curbGeos.length) {
    const curbTex = makeCurbTexture();
    const curbMesh = new THREE.Mesh(
      mergeGeometries(curbGeos, false),
      new THREE.MeshStandardMaterial({ map: curbTex, color: 0xd4dae2, roughness: 0.8, metalness: 0.04 })
    );
    curbMesh.receiveShadow = true;
    curbMesh.castShadow = false;
    curbMesh.name = 'curbs';
    scene.add(curbMesh);
  }

  const markMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.72, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const marks = new THREE.Mesh(mergeGeometries(markGeos, false), markMat);
  marks.receiveShadow = true;
  scene.add(marks);

  // грязевые/коричневые кляксы-декали с асфальта полностью убраны (внешний вид дорог чистый)
  void makeMudTexture;

  const lampMat = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4,
  });
  const lamps = new THREE.Mesh(mergeGeometries(lampGeos, false), lampMat);
  scene.add(lamps);

  // ---- неоновые вывески: один меш с атласом, всегда яркие (даже днём)
  const neonMat = new THREE.MeshBasicMaterial({
    map: neonAtlas, alphaTest: 0.08, side: THREE.DoubleSide, toneMapped: false,
  });
  let neonSigns = null;
  if (signQuads.length) {
    neonSigns = new THREE.Mesh(mergeGeometries(signQuads, false), neonMat);
    neonSigns.name = 'neon-signs';
    neonSigns.frustumCulled = false;
    scene.add(neonSigns);
  }

  let trees = null;
  if (treeGeos.length) {
    trees = new THREE.Mesh(mergeGeometries(treeGeos, false),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }));
    trees.castShadow = true;
    trees.receiveShadow = true;
    scene.add(trees);
  }

  // ---- уличное наполнение (InstancedMesh) и морская жизнь
  const cityDecor = buildCityDecor(scene, {
    blocks, half, pitch, block, road: CITY.road, land: CITY_LAND,
  });
  const ocean = buildOceanLife(scene, {
    islands: ISLANDS, docks: DOCKS, waterY: CITY.waterY, cityLand: CITY_LAND,
  });

  // ---- sky
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x1d2c4a) },
    uHor: { value: new THREE.Color(0xb07a4e) },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(0xffd9a0) },
    uNight: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 20), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  // ---- lights
  const sun = new THREE.DirectionalLight(0xffe4b8, 2.2);
  sun.castShadow = true;
  const shadowSize = quality === 'ultra' ? 2048 : quality === 'high' ? 2048 : quality === 'low' ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  // тени пересчитываем не каждый кадр, а по движению/таймеру — экономит больше всего GPU
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 700;
  const shadowExtent = 150;
  sun.shadow.camera.left = -shadowExtent;
  sun.shadow.camera.right = shadowExtent;
  sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const hemi = new THREE.HemisphereLight(0x9fc0ee, 0x55503f, 0.7);
  scene.add(hemi);

  const ambient = new THREE.AmbientLight(0x6f8cb8, 0.22);
  scene.add(ambient);

  // ---- реальные уличные фонари: фиксированный пул точечных источников,
  // которые переставляются на ближайшие фонари города/мостов и зажигаются ночью
  const STREET_LIGHT_COUNT = quality === 'low' ? 6 : 12;
  const streetLightPool = [];
  const streetLightGroup = new THREE.Group();
  streetLightGroup.name = 'street-lights';
  for (let i = 0; i < STREET_LIGHT_COUNT; i++) {
    const pl = new THREE.PointLight(0xffd9a0, 0, 66, 1.25);
    pl.position.set(0, -60, 0);
    streetLightGroup.add(pl);
    streetLightPool.push(pl);
  }
  scene.add(streetLightGroup);
  const lampCandidates = [];
  if (cityDecor && cityDecor.lampHeads) {
    for (const h of cityDecor.lampHeads) {
      lampCandidates.push({ x: h.x, y: h.y - 0.55, z: h.z, bridge: 0 });
    }
  }
  if (neon4 && neon4.bridgeLamps) {
    for (const l of neon4.bridgeLamps) {
      lampCandidates.push({ x: l.x, y: l.y - 0.6, z: l.z, bridge: 1 });
    }
  }
  const streetPick = { x: 1e9, z: 1e9, t: 0 };
  const streetDist = new Float32Array(lampCandidates.length);
  function updateStreetLights(focus, night) {
    const k = smoothstep(0.18, 0.72, night);
    if (k <= 0.01 || !focus) {
      for (const pl of streetLightPool) pl.intensity = 0;
      return;
    }
    streetPick.t -= 1; // вызывается раз в кадр; пересчёт позиций — раз в ~0.2 c
    const moved = (focus.x - streetPick.x) ** 2 + (focus.z - streetPick.z) ** 2;
    const targetIntensity = k * 46;
    for (const pl of streetLightPool) pl.intensity = targetIntensity;
    if (streetPick.t > 0 && moved < 36) return;
    streetPick.x = focus.x; streetPick.z = focus.z; streetPick.t = 12;
    const n = lampCandidates.length;
    const picked = [];
    for (let i = 0; i < n; i++) {
      const c = lampCandidates[i];
      const dx = c.x - focus.x, dz = c.z - focus.z;
      streetDist[i] = dx * dx + dz * dz;
    }
    const used = new Uint8Array(n);
    for (let s = 0; s < streetLightPool.length; s++) {
      let best = -1, bestD = Infinity;
      for (let i = 0; i < n; i++) {
        if (!used[i] && streetDist[i] < bestD) { bestD = streetDist[i]; best = i; }
      }
      if (best < 0) break;
      used[best] = 1;
      const c = lampCandidates[best];
      picked.push(c);
      const pl = streetLightPool[s];
      pl.position.set(c.x, c.y, c.z);
    }
  }

  // ---- environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), skyMat);
  envSky.frustumCulled = false;
  envScene.add(envSky);
  let envRT = null;
  let lastEnvClock = -1;

  // ---- state
  const state = {
    clock: 0.72,
    dayLength: 720,
    night: 0,
    noPrecip: true,
    fixedDay: false,
    sunDir: new THREE.Vector3(0, 1, 0),
    quality,
    weatherK: 0,   // 0 — ясно, 1 — дождь/гроза (затемнение и туман)
    stormK: 0,     // 0..1 — сила грозы (Людма или погода)
    fogK: 0,       // 0..1 — густой туман (погода)
    shadowsOn: true,
  };

  const tmpColor = new THREE.Color();
  let shadowTimer = 1, shadowFocusX = 1e9, shadowFocusZ = 1e9, shadowDirY = 9;
  let waveT = 0;

  // цикл дня и ночи: ночь наступает примерно через 3 минуты после старта (старт в полдень),
  // ночь — яркая неоновая, не тёмная
  function updateSky() {
    if (!Number.isFinite(state.clock)) state.clock = 0.72;
    const ck = state.fixedDay ? 0.45 : state.clock;
    const a = (ck - 0.25) * Math.PI * 2;
    const sunDir = new THREE.Vector3(Math.cos(a) * 0.92, Math.sin(a), Math.cos(a) * 0.4).normalize();
    state.sunDir.copy(sunDir);
    const el = sunDir.y;
    const night = smoothstep(0.06, -0.10, el);
    state.night = night;

    const dayK = smoothstep(-0.02, 0.32, el);
    const topNight = new THREE.Color(0x14264c);
    const topDay = new THREE.Color(0x1d58a2);
    const horNight = new THREE.Color(0x2c4670);
    const horDay = new THREE.Color(0x94b8dc);
    const sunset = new THREE.Color(0xe07a3c);

    const top = topNight.clone().lerp(topDay, dayK);
    const hor = horNight.clone().lerp(horDay, dayK);
    const sunsetK = Math.exp(-Math.pow(el * 3.4, 2)) * 0.85;
    hor.lerp(sunset, sunsetK);
    top.lerp(new THREE.Color(0x35305c), sunsetK * 0.35);

    // пасмурная погода / гроза: приглушаем небо и воду
    // погода зафиксирована: ясный день без осадков
    if (state.noPrecip) { state.weatherK = 0; state.stormK = 0; state.fogK = 0; }
    const gloom = clamp(state.weatherK * 0.62 + state.stormK * 0.5, 0, 0.86);
    if (gloom > 0.001) {
      const dayGl = 0.25 + dayK * 0.75;
      top.lerp(new THREE.Color(0x3a4452), gloom * dayGl);
      hor.lerp(new THREE.Color(0x7c8794), gloom * dayGl);
      if (night > 0.3) { top.lerp(new THREE.Color(0x0a0e16), gloom); hor.lerp(new THREE.Color(0x141a22), gloom); }
    }

    skyUniforms.uTop.value.copy(top);
    skyUniforms.uHor.value.copy(hor);
    skyUniforms.uSunDir.value.copy(sunDir);
    const sunCol = new THREE.Color(0xf0621c).lerp(new THREE.Color(0xffe2b4), smoothstep(0.0, 0.34, el));
    skyUniforms.uSunColor.value.copy(sunCol);
    skyUniforms.uNight.value = clamp(night + state.weatherK * 0.35 + state.stormK * 0.4, 0, 1);

    scene.fog.color.copy(hor).lerp(new THREE.Color(0x16233c), night * 0.6);
    scene.fog.color.lerp(new THREE.Color(0x5c6874), state.weatherK * 0.45 + state.stormK * 0.3);
    let fogBase = lerp(0.00055, 0.00092, night);
    fogBase *= 1 + state.weatherK * 2.4 + state.stormK * 2.0;
    if (state.fogK > 0) fogBase = lerp(fogBase, 0.0062, state.fogK);
    scene.fog.density = fogBase;

    sun.color.copy(sunCol).lerp(new THREE.Color(0x9fb8ff), night * 0.8);
    sun.intensity = lerp(0.52, 2.0, smoothstep(-0.08, 0.25, el)) * (1 - gloom * 0.62);
    // castShadow не переключаем в рантайме: смена числа теней в сцене меняет ключ
    // программы и пересобирает все материалы (фриз). Тень просто не обновляется ночью.
    sun.castShadow = true;

    hemi.intensity = lerp(0.68, 0.74, smoothstep(-0.1, 0.25, el)) * (1 - gloom * 0.22);
    hemi.color.copy(new THREE.Color(0x5a7cb8).lerp(new THREE.Color(0x9fc0ee), dayK));
    hemi.groundColor.copy(new THREE.Color(0x3a4658).lerp(new THREE.Color(0x55503f), dayK));
    ambient.intensity = lerp(0.34, 0.24, dayK) + gloom * 0.06;

    // неон и окна светятся даже днём (fixedDay), ночью — ярче
    for (const m of facadeMats) m.emissiveIntensity = 0.28 + night * 0.92;
    lampMat.emissiveIntensity = 0.55 + night * 1.65;
    if (settlements) settlements.setNight(night + state.stormK * 0.35);
    if (cityExtras) cityExtras.setNight(night + state.stormK * 0.35);
    if (neon4) neon4.setNight(night + state.stormK * 0.35);
    if (cityDecor) cityDecor.setNight(night + state.stormK * 0.35);

    if (Math.abs(state.clock - lastEnvClock) > 0.06) {
      lastEnvClock = state.clock;
      const rt = pmrem.fromScene(envScene, 0.03, 0.1, 400);
      if (envRT) envRT.dispose();
      envRT = rt;
      scene.environment = rt.texture;
    }
  }

  updateSky();

  const world = {
    scene,
    state,
    sun,
    hemi,
    sky,
    colliders,
    blocks,
    roadNodes,
    buildings,
    details,
    lamps,
    facadeMats,
    islands: ISLANDS,
    settlements: SETTLEMENTS,
    landmasses: [
      ...SETTLEMENTS.map((s) => ({
        id: s.id, name: s.name, kind: s.kind, x: s.x, z: s.z,
        w: s.w + 34, d: s.d + 34, seed: s.seed * 0.37, top: s.top, grassW: s.w, grassD: s.d,
        roads: [[s.x - (s.w - 12) / 2, s.x + (s.w - 12) / 2, s.z - 5.5, s.z + 5.5], [s.x - 5.5, s.x + 5.5, s.z - (s.d - 12) / 2, s.z + (s.d - 12) / 2]],
      })),
      ...EXTRA_LANDMASSES,
      ...NEON4_LANDMASSES,
    ],
    bridges: allBridges,
    pois: { ...settlements.pois, ...neon4.pois },
    neon4,
    cityExtras,
    cityDecor,
    ocean,
    neonSigns,
    cityLand: CITY_LAND,
    docks: DOCKS,
    sea,
    seaTex,
    waterY: CITY.waterY,
    get night() { return state.night; },
    get fixedDay() { return state.fixedDay; },
    seaEdge: edge,
    settlementAt(x, z) {
      for (const m of this.landmasses) {
        if (coastContains(m, x, z)) return m;
      }
      return null;
    },
    districtAt(x, z) {
      const m = this.settlementAt(x, z);
      if (m) return m.name;
      if (coastContains(CITY_LAND, x, z)) {
        const third = (half * 2) / 3;
        const col = clamp(Math.floor((x + half) / third), 0, 2);
        const row = clamp(Math.floor((z + half) / third), 0, 2);
        return CITY_DISTRICTS[row][col];
      }
      const isl = this.islandAt(x, z);
      if (isl) return isl.name;
      return this.isWater(x, z) ? 'ОТКРЫТОЕ МОРЕ' : 'ОКРЕСТНОСТИ ПУКИЧЕВО';
    },
    onDock(x, z) {
      for (const d of DOCKS) {
        if (d.axis === 'z') {
          if (Math.abs(x - d.x) <= d.w / 2 && Math.abs(z - d.z) <= d.len / 2) return d;
        } else if (Math.abs(z - d.z) <= d.w / 2 && Math.abs(x - d.x) <= d.len / 2) return d;
      }
      return null;
    },
    islandAt(x, z) {
      for (const isl of ISLANDS) {
        const dx = x - isl.x, dz = z - isl.z;
        if (dx * dx + dz * dz <= (isl.r * 0.98) ** 2) return isl;
      }
      return null;
    },
    onBridge(x, z) {
      for (const b of this.bridges) {
        if (bridgeContains(b, x, z)) return b;
      }
      return null;
    },
    // высота настила моста в точке: плоский пролёт + плавные рампы по краям (bridge.js)
    bridgeHeight(b, x, z) {
      return bridgeHeightAt(b, x, z);
    },
    isWater(x, z, yAt) {
      if (coastContains(CITY_LAND, x, z)) return false;
      if (this.onDock(x, z)) return false;
      if (this.islandAt(x, z)) return false;
      if (this.settlementAt(x, z)) return false;
      const br = this.onBridge(x, z);
      if (br) {
        // на уровне воды под приподнятым мостом — вода (катера проплывают), для наземных без yAt — не вода
        if (yAt !== undefined && yAt < this.bridgeHeight(br, x, z) - 1.2) return true;
        return false;
      }
      return true;
    },
    groundHeight(x, z, yRef = null) {
      // 3-этажная парковка: плиты этажей и внешние рампы с восточной стороны
      {
        const px = PARKING.x, pz = PARKING.z;
        const rx0 = px + 29.6, rx1 = px + 36.8;
        if (x >= rx0 && x <= rx1) {
          let bestY = null, bestD = Infinity;
          for (let k = 0; k < 3; k++) {
            const zc = pz + (k === 1 ? -8 : 8);
            if (z >= zc - 11 && z <= zc + 11) {
              const y0 = 0.475 + k * 3.5, y1 = 3.925 + k * 3.5;
              const t = (z - (zc - 11)) / 22;
              const ry = y1 - t * (y1 - y0);
              if (yRef == null) { bestY = ry; break; }
              const dd = Math.abs(ry - yRef);
              if (dd < bestD) { bestD = dd; bestY = ry; }
            }
          }
          if (bestY != null) return bestY;
        }
        if (Math.abs(x - px) <= 30.8 && Math.abs(z - pz) <= 21.8) {
          const fl = [0.5, 3.92, 7.42, 10.92];
          if (yRef != null) {
            let best = fl[0];
            for (const f of fl) if (yRef >= f - 0.7) best = f;
            return best;
          }
          return fl[0];
        }
      }
      const isl = this.islandAt(x, z);
      if (isl) {
        return coastSurfaceY({ x: isl.x, z: isl.z, r: isl.r, seed: isl.r * 0.31 + 3 }, x, z, isl.top, CITY.waterY);
      }
      const br = this.onBridge(x, z);
      if (br) return this.bridgeHeight(br, x, z);
      const land = this.settlementAt(x, z);
      if (land) {
        // плавный спуск: плато → пляж → кромка воды (та же функция, что и у геометрии берега)
        return coastSurfaceY(land, x, z, land.top, CITY.waterY);
      }
      if (this.onDock(x, z)) return 0.35;
      const bi = Math.floor((x + half) / pitch);
      const bj = Math.floor((z + half) / pitch);
      if (bi >= 0 && bi < n && bj >= 0 && bj < n) {
        const cx = -half + pitch * (bi + 0.5);
        const cz = -half + pitch * (bj + 0.5);
        if (Math.abs(x - cx) < block / 2 && Math.abs(z - cz) < block / 2) return CITY.sidewalk;
      }
      return 0;
    },
    // снос здания: вершины его стен, деталей и вывесок схлопываются под землю, коллайдер убирается
    destroyBuilding(c) {
      if (!c || c._destroyed) return false;
      const b = c.bld;
      if (!b) return false;
      c._destroyed = true;
      const idx = this.colliders.indexOf(c);
      if (idx >= 0) this.colliders.splice(idx, 1);
      const collapse = (mesh, start, count) => {
        const pos = mesh && mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.position;
        if (!pos || !count) return;
        const arr = pos.array;
        const end = Math.min(start + count, pos.count);
        for (let i = start; i < end; i++) {
          arr[i * 3] = b.cx;
          arr[i * 3 + 1] = -80;
          arr[i * 3 + 2] = b.cz;
        }
        pos.needsUpdate = true;
      };
      const mesh = this.buildings.children.find((m) => m.userData.style === b.style);
      collapse(mesh, b.vStart, b.vCount);
      collapse(this.details, b.dStart, b.dCount);
      collapse(this.lamps, b.lStart, b.lCount);
      collapse(this.neonSigns, b.sStart, b.sCount);
      return true;
    },
    isRoad(x, z) {
      if (this.onBridge(x, z)) return true;
      const rx = ((x + half) % pitch + pitch) % pitch;
      const rz = ((z + half) % pitch + pitch) % pitch;
      const edge = CITY.road / 2;
      if (rx < edge || rx > pitch - edge || rz < edge || rz > pitch - edge) return true;
      const land = this.settlementAt(x, z);
      if (land) {
        const dx = Math.abs(x - land.x), dz = Math.abs(z - land.z);
        const onX = dz <= 5.5 && dx <= (land.grassW - 12) / 2;
        const onZ = dx <= 5.5 && dz <= (land.grassD - 12) / 2;
        if (onX || onZ) return true;
      }
      return false;
    },
    randomRoadPoint(r = Math.random) {
      // иногда точка на дорогах посёлков и сёл
      if (r() < 0.16) {
        const s = SETTLEMENTS[Math.floor(r() * SETTLEMENTS.length)];
        if (r() > 0.5) {
          return {
            x: s.x + (r() - 0.5) * (s.w - 20),
            z: s.z + (r() > 0.5 ? 2.7 : -2.7),
          };
        }
        return {
          x: s.x + (r() > 0.5 ? 2.7 : -2.7),
          z: s.z + (r() - 0.5) * (s.d - 20),
        };
      }
      if (r() > 0.5) {
        const i = Math.floor(r() * (n + 1));
        const j = Math.floor(r() * n);
        return {
          x: -half + i * pitch + (r() > 0.5 ? 4.5 : -4.5),
          z: -half + (j + r()) * pitch,
        };
      }
      const i = Math.floor(r() * n);
      const j = Math.floor(r() * (n + 1));
      return {
        x: -half + (i + r()) * pitch,
        z: -half + j * pitch + (r() > 0.5 ? 4.5 : -4.5),
      };
    },
    update(dt, focus) {
      state.clock = (state.clock + dt / state.dayLength) % 1;
      updateSky();
      settlements.update(dt);
      if (neon4.update) neon4.update(dt);
      if (cityExtras.update) cityExtras.update(dt);
      if (neon4.setNight) neon4.setNight(Math.max(0, Math.min(1, (state.sunDir.y < 0.25 ? 1 - state.sunDir.y / 0.25 : 0))));
      seaUniforms.uSeaT.value += dt;
      waveT += dt;
      waveUniforms.uWaveT.value = waveT;
      if (cityDecor.update) cityDecor.update(dt, focus);
      if (ocean.update) ocean.update(dt);
      updateStreetLights(focus, state.night + state.stormK * 0.35);

      if (focus) {
        waves.position.x = focus.x;
        waves.position.z = focus.z;
        sun.target.position.copy(focus);
        sun.target.updateMatrixWorld();
        sun.position.copy(focus).addScaledVector(state.sunDir, 220);
        sun.shadow.camera.updateProjectionMatrix();
        sky.position.set(focus.x, 0, focus.z);
        shadowTimer += dt;
        const movedSq = (focus.x - shadowFocusX) * (focus.x - shadowFocusX) + (focus.z - shadowFocusZ) * (focus.z - shadowFocusZ);
        if (state.shadowsOn && state.sunDir.y > 0.02 && (movedSq > 9 || Math.abs(state.sunDir.y - shadowDirY) > 0.012 || shadowTimer > 0.45)) {
          shadowFocusX = focus.x; shadowFocusZ = focus.z; shadowDirY = state.sunDir.y; shadowTimer = 0;
          renderer.shadowMap.needsUpdate = true;
        }
      }
    },
    // небо всегда внутри дальности камеры и центрировано на камере:
    // иначе при camera.far <= 1500 сфера неба отсекается и пропадает
    syncSky(camera) {
      if (!camera) return;
      const far = Number.isFinite(camera.far) ? camera.far : 2400;
      const k = Math.max(0.15, Math.min(1, (far * 0.86) / 1500));
      sky.scale.setScalar(k);
      sky.position.copy(camera.position);
    },
    setShadows(on) {
      state.shadowsOn = !!on;
      if (!on) renderer.shadowMap.needsUpdate = false;
    },
    setQuality(q) {
      state.quality = q;
      const size = q === 'ultra' ? 2048 : q === 'high' ? 2048 : q === 'low' ? 512 : 1024;
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      state.shadowsOn = q !== 'low';
      if (state.shadowsOn) renderer.shadowMap.needsUpdate = true;
    },
    setClock(c) { state.clock = clamp(c, 0, 1); updateSky(); },
    setDayLength(s) { state.dayLength = s; },
  };

  return world;
}
