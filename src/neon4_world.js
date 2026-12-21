// neon4_world.js — «Neon Coast 5»: новые города Хадымово и Косульск, Мегамост, кварталы и POI
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coastTerrainGeometry, makeCoastMaterial } from './coast.js';
import { bridgeGeometries, bridgeSeg, bridgePoint, bridgeHeightAt, BRIDGE_H } from './bridge.js';

const TOP = 0.42;
const TAU = Math.PI * 2;

export const KHADYMOVO = {
  id: 'khady', name: 'ХАДЫМОВО', kind: 'город заводов и неона', x: -700, z: -700, w: 300, d: 220, top: TOP,
  seed: 4101, mapFill: '#3a3550', mapLabel: 'ХАДЫМОВО',
  sub: 'ГОРОД ЗАВОДОВ И НЕОНА',
};
export const KOSULSK = {
  id: 'kosul', name: 'КОСУЛЬСК', kind: 'город-курорт', x: 700, z: -720, w: 320, d: 220, top: TOP,
  seed: 4202, mapFill: '#263c46', mapLabel: 'КОСУЛЬСК',
  sub: 'ГОРОД-КУРОРТ НА СВАЯХ',
};

// коллайдеры и POI заполняются при сборке мира
export const N4_POIS = {
  petya: { x: -700, z: -640, name: 'АВТОСАЛОН ПЕТИ' },
  workshop: { x: -620, z: -760, name: 'АВТОМАСТЕРСКАЯ' },
  shopKhady: { x: -780, z: -760, name: 'МАГАЗИН «ХАДЫМ»' },
  bankKhady: { x: -700, z: -770, name: 'БАНК ХАДЫМОВО' },
  shopKosul: { x: 780, z: -790, name: 'МАГАЗИН «КОСУЛЯ»' },
  bankKosul: { x: 620, z: -790, name: 'БАНК КОСУЛЬСК' },
  casino: { x: 780, z: -650, name: 'КАЗИНО «ЗОЛОТАЯ КОСУЛЯ»' },
  ferris: { x: 640, z: -650, name: 'КОЛЕСО ОБОЗРЕНИЯ' },
  workshopKosul: { x: 620, z: -660, name: 'ТЮНИНГ-АВТОСАЛОН' },
  fbi: { x: 90, z: 70, name: 'ФБР · ФЕДЕРАЛЬНОЕ БЮРО' },
  mainBank: { x: -90, z: 76.4, name: 'ЦЕНТРАЛЬНЫЙ БАНК NEON COAST' },
  atmCity: { x: 14, z: -33.2, name: 'БАНКОМАТ' },
  parking: { x: 180, z: 150, name: 'ПАРКОВКА · 3 ЭТАЖА' },
};

export const NEON4_LANDMASSES = [
  {
    id: KHADYMOVO.id, name: KHADYMOVO.name, kind: KHADYMOVO.kind, x: KHADYMOVO.x, z: KHADYMOVO.z,
    w: KHADYMOVO.w + 28, d: KHADYMOVO.d + 28, top: TOP, grassW: KHADYMOVO.w, grassD: KHADYMOVO.d,
    mapFill: KHADYMOVO.mapFill, mapLabel: KHADYMOVO.mapLabel, seed: 4101, seed: 4101,
    roads: [
      [KHADYMOVO.x - KHADYMOVO.w / 2 + 8, KHADYMOVO.x + KHADYMOVO.w / 2 - 8, KHADYMOVO.z - 7, KHADYMOVO.z + 7],
      [KHADYMOVO.x - 7, KHADYMOVO.x + 7, KHADYMOVO.z - KHADYMOVO.d / 2 + 8, KHADYMOVO.z + KHADYMOVO.d / 2 - 8],
    ],
  },
  {
    id: KOSULSK.id, name: KOSULSK.name, kind: KOSULSK.kind, x: KOSULSK.x, z: KOSULSK.z,
    w: KOSULSK.w + 28, d: KOSULSK.d + 28, top: TOP, grassW: KOSULSK.w, grassD: KOSULSK.d,
    mapFill: KOSULSK.mapFill, mapLabel: KOSULSK.mapLabel, seed: 4202, seed: 4202,
    roads: [
      [KOSULSK.x - KOSULSK.w / 2 + 8, KOSULSK.x + KOSULSK.w / 2 - 8, KOSULSK.z - 7, KOSULSK.z + 7],
      [KOSULSK.x - 7, KOSULSK.x + 7, KOSULSK.z - KOSULSK.d / 2 + 8, KOSULSK.z + KOSULSK.d / 2 - 8],
    ],
  },
];

// Мегамост «Хадымово — Косульск» + два диагональных северных моста к Пукичево
export const NEON4_BRIDGES = [
  { x: 0, z: -650, hw: 565, hd: 12, name: 'МЕГАМОСТ ХАДЫМОВО — КОСУЛЬСК' },
  { a: [-620, -650], b: [-420, -420], width: 24, name: 'Северный мост (Хадымово)' },
  { a: [610, -690], b: [420, -420], width: 24, name: 'Северный мост (Косульск)' },
];

// кварталы Пукичево, зарезервированные под Центральный банк, ФБР и парковку (без случайных застроек)
export const RESERVED_BLOCKS = [
  { x: -90, z: 90, kind: 'bank' },
  { x: 90, z: 90, kind: 'fbi' },
  { x: 180, z: 180, kind: 'parking' },
  { x: -90, z: 270, kind: 'shop' },
  { x: 90, z: 270, kind: 'workshop' },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
const box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return tint(g, c); };
const cyl = (rt, rb, h, seg, x, y, z, c, rx = 0, rz = 0) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, c);
};
const cone = (r, h, seg, x, y, z, c) => { const g = new THREE.ConeGeometry(r, h, seg); g.translate(x, y, z); return tint(g, c); };
const ball = (r, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 10, 8); g.translate(x, y, z); return tint(g, c); };

function makeSign(text, bg, fg, w = 8, h = 2, sub = '') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 8; g.strokeRect(5, 5, 502, 118);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 58;
  while (size > 20) {
    g.font = `900 ${size}px Segoe UI, Arial, sans-serif`;
    if (g.measureText(text).width < 476) break;
    size -= 3;
  }
  g.fillText(text, 256, sub ? 50 : 68);
  if (sub) { g.font = 'bold 24px Segoe UI, Arial, sans-serif'; g.fillText(sub, 256, 96); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.55 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.25), mat);
  mesh.userData.signMat = mat;
  return mesh;
}

function buildCityBase(cx, cz, w, d, solid, terrain, roadCol, plateCol, rimCol, seed = 4101) {
  // естественный берег города: плато → песчаный пляж → отмель → дно (coast.js)
  terrain.push(coastTerrainGeometry(
    { x: cx, z: cz, w: w + 28, d: d + 28, seed },
    { top: TOP, waterY: -0.55, inner: plateCol, sand: rimCol, seg: 112 }
  ));
  // крестовые дороги
  solid.push(box(w - 12, 0.08, 14, cx, TOP + 0.04, cz, roadCol));
  solid.push(box(14, 0.09, d - 12, cx, TOP + 0.05, cz, roadCol));
  // разметка
  for (let x = -w / 2 + 16; x < w / 2 - 12; x += 12) solid.push(box(4, 0.02, 0.35, cx + x, TOP + 0.14, cz, 0xe8e2c8));
  for (let z = -d / 2 + 16; z < d / 2 - 12; z += 12) solid.push(box(0.35, 0.02, 4, cx, TOP + 0.14, cz + z, 0xe8e2c8));
  // тротуары вдоль дорог
  for (const s of [-1, 1]) {
    solid.push(box(w - 16, 0.16, 2.4, cx, TOP + 0.08, cz + s * 8.4, 0x8e96a0));
    solid.push(box(2.4, 0.16, d - 16, cx + s * 8.4, TOP + 0.08, cz, 0x8e96a0));
  }
}

function addBuilding(solid, glow, colliders, cx, cz, w, h, d, color, opts = {}) {
  const y0 = TOP;
  solid.push(box(w, h, d, cx, y0 + h / 2, cz, color));
  solid.push(box(w + 0.8, 0.7, d + 0.8, cx, y0 + h + 0.35, cz, opts.roof || 0x4a4e56));
  if (h > 14) solid.push(box(w * 0.4, 1.2, d * 0.35, cx, y0 + h + 1.3, cz, 0x6a7078));
  // окна-светяшки
  const winCol = opts.win || 0xffe2a0;
  const floors = Math.max(1, Math.floor(h / 4));
  for (let f = 1; f <= Math.min(floors, 8); f++) {
    const wy = y0 + f * 3.6 - 0.6;
    if (wy > y0 + h - 1.2) break;
    glow.push(box(w * 0.72, 0.85, 0.12, cx, wy, cz + d / 2 + 0.06, winCol));
    glow.push(box(w * 0.72, 0.85, 0.12, cx, wy, cz - d / 2 - 0.06, winCol));
    glow.push(box(0.12, 0.85, d * 0.66, cx + w / 2 + 0.06, wy, cz, winCol));
    glow.push(box(0.12, 0.85, d * 0.66, cx - w / 2 - 0.06, wy, cz, winCol));
  }
  if (opts.neon) {
    glow.push(box(w + 0.3, 0.28, 0.3, cx, y0 + h - 0.6, cz + d / 2 + 0.12, opts.neon));
    glow.push(box(0.3, 0.28, d + 0.3, cx + w / 2 + 0.12, y0 + h - 0.6, cz, opts.neon));
  }
  colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top: y0 + h + 0.7, minY: 0 });
}

// Отдельно стоящее здание магазина с настоящим интерьером: стены с проёмом двери (вход с юга),
// пол, прилавок, кассир, стеллажи, светильники и витрины. Возвращает геометрии и коллайдеры стен.
// opts: { y0, doorW, floor, counter, counterTop, shelf, trim, roof, accent, win, shelfGlow, noCashier, sign }
export function shopBuildingGeos(cx, cz, w, h, d, color, opts = {}) {
  const y0 = opts.y0 ?? TOP;
  const geos = [], glowGeos = [], colliders = [];
  const wallT = 0.5, doorW = opts.doorW ?? 3.8, doorH = opts.doorH ?? 3.1;
  const floorCol = opts.floor ?? 0x6e6258;
  const trim = opts.trim ?? 0x33363e;
  const counterCol = opts.counter ?? 0x5a4632;
  const counterTop = opts.counterTop ?? 0xd8c8a8;
  const shelfCol = opts.shelf ?? 0x6a4a32;
  const accent = opts.accent ?? 0xffd24a;
  const winCol = opts.win ?? 0xffe9b0;
  const shelfGlow = opts.shelfGlow ?? 0xffe0a0;
  const roofCol = opts.roof ?? 0x4a4e56;

  // пол (вровень, тонкий, чтобы ноги не проваливались) и крыльцо у входа
  geos.push(box(w - 0.8, 0.05, d - 0.8, cx, y0 + 0.025, cz, floorCol));
  geos.push(box(doorW + 2.6, 0.07, 2.6, cx, y0 + 0.035, cz - d / 2 - 1.3, trim));

  // стены: задняя, боковые и передняя с дверным проёмом
  geos.push(box(w, h, wallT, cx, y0 + h / 2, cz + d / 2 - wallT / 2, color));
  geos.push(box(wallT, h, d, cx - w / 2 + wallT / 2, y0 + h / 2, cz, color));
  geos.push(box(wallT, h, d, cx + w / 2 - wallT / 2, y0 + h / 2, cz, color));
  const frontZ = cz - d / 2 + wallT / 2;
  const sideW = (w - doorW) / 2;
  geos.push(box(sideW, h, wallT, cx - w / 2 + sideW / 2, y0 + h / 2, frontZ, color));
  geos.push(box(sideW, h, wallT, cx + w / 2 - sideW / 2, y0 + h / 2, frontZ, color));
  geos.push(box(doorW, h - doorH, wallT, cx, y0 + doorH + (h - doorH) / 2, frontZ, color));
  // косяки и навес над входом
  for (const s of [-1, 1]) geos.push(box(0.24, doorH + 0.15, 0.34, cx + s * (doorW / 2), y0 + (doorH + 0.15) / 2, cz - d / 2 + 0.05, trim));
  geos.push(box(doorW + 0.9, 0.16, 1.5, cx, y0 + doorH + 0.3, cz - d / 2 - 0.55, trim));
  glowGeos.push(box(doorW + 0.7, 0.1, 0.14, cx, y0 + doorH + 0.16, cz - d / 2 - 1.28, accent));
  // крыша с свесом
  geos.push(box(w + 1.4, 0.7, d + 1.4, cx, y0 + h + 0.35, cz, roofCol));
  glowGeos.push(box(w + 1.2, 0.14, 0.16, cx, y0 + h - 0.35, cz - d / 2 - 0.78, accent));

  // витрины по сторонам от двери и на боковых стенах
  for (const s of [-1, 1]) {
    const wx = cx + s * (doorW / 2 + sideW / 2);
    if (sideW > 2.2) glowGeos.push(box(sideW - 1.4, 2.1, 0.12, wx, y0 + 2.0, cz - d / 2 - 0.05, winCol));
    const zs = [cz - d * 0.22, cz + d * 0.22];
    for (const wz of zs) glowGeos.push(box(0.12, 1.9, Math.min(4.2, d * 0.24), cx + s * (w / 2 + 0.05), y0 + 2.1, wz, winCol));
  }

  // прилавок у задней стены
  const counterZ = cz + d / 2 - 3.6;
  const cw = Math.min(w - 4, 13);
  geos.push(box(cw, 1.05, 0.9, cx, y0 + 0.525, counterZ, counterCol));
  geos.push(box(cw + 0.3, 0.12, 1.1, cx, y0 + 1.11, counterZ, counterTop));
  geos.push(box(0.7, 0.5, 0.5, cx + cw / 2 - 1.2, y0 + 1.42, counterZ, 0x2a2e36));
  glowGeos.push(box(0.5, 0.24, 0.06, cx + cw / 2 - 1.2, y0 + 1.6, counterZ - 0.26, 0x7fe6ff));

  // кассир за прилавком (если не задан свой персонаж)
  if (!opts.noCashier) {
    const px = cx - Math.min(cw * 0.25, 2.2), pz = counterZ + 1.05;
    const skin = opts.skin ?? 0xe0b088, cloth = opts.cloth ?? 0x30384a;
    geos.push(box(0.46, 0.8, 0.3, px, y0 + 0.4, pz, 0x1e222a));
    geos.push(box(0.58, 0.78, 0.36, px, y0 + 1.18, pz, cloth));
    geos.push(ball(0.2, px, y0 + 1.74, pz, skin));
    geos.push(box(0.44, 0.14, 0.44, px, y0 + 1.9, pz, 0x2a2018));
  }

  // стеллажи вдоль боковых стен + светящиеся товары
  const shelfZ0 = cz - d / 2 + 1.6, shelfZ1 = counterZ - 1.1;
  const shelfLen = Math.max(1.5, shelfZ1 - shelfZ0), shelfMid = (shelfZ0 + shelfZ1) / 2;
  for (const s of [-1, 1]) {
    const rx = cx + s * (w / 2 - 1.0);
    geos.push(box(0.8, 2.2, shelfLen, rx, y0 + 1.1, shelfMid, shelfCol));
    for (let l = 0; l < 3; l++) {
      glowGeos.push(box(0.06, 0.16, Math.max(1, shelfLen - 0.7), rx - s * 0.43, y0 + 0.72 + l * 0.62, shelfMid, shelfGlow));
    }
  }

  // потолочные светильники
  for (const zz of [cz - d * 0.18, cz + d * 0.12]) {
    glowGeos.push(box(Math.min(w * 0.42, 7.5), 0.1, 1.0, cx, y0 + h - 0.22, zz, 0xfff2d0));
  }

  // коллайдеры: только стены и прилавок — в дверь можно войти
  const top = y0 + h + 0.7;
  colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz + d / 2 - wallT, maxZ: cz + d / 2, top, minY: 0 });
  colliders.push({ minX: cx - w / 2, maxX: cx - w / 2 + wallT, minZ: cz - d / 2, maxZ: cz + d / 2, top, minY: 0 });
  colliders.push({ minX: cx + w / 2 - wallT, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, top, minY: 0 });
  colliders.push({ minX: cx - w / 2, maxX: cx - doorW / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + wallT, top, minY: 0 });
  colliders.push({ minX: cx + doorW / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz - d / 2 + wallT, top, minY: 0 });
  colliders.push({ minX: cx - cw / 2 - 0.15, maxX: cx + cw / 2 + 0.15, minZ: counterZ - 0.55, maxZ: counterZ + 0.55, top: y0 + 1.3, minY: 0 });

  return {
    geos, glowGeos, colliders,
    counterZ, cx, cz, w, h, d, y0,
    signY: y0 + doorH + 1.5,
    signZ: cz - d / 2 - 0.28,
    poi: { x: cx, z: counterZ - 1.9, counterZ, cx, cz, w, h, d, y0, real: true },
  };
}

export function buildNeon4World(scene, colliders) {
  const group = new THREE.Group();
  group.name = 'neon4-world';
  const solid = [];
  const terrain = [];
  const glow = [];
  const signMats = [];
  const signs = new THREE.Group();
  const rng = mulberry32(20260404);
  const pois = {};
  const extra = { trafficLights: [], ferris: null, update: null };
  const bridgeLamps = [];

  const addSign = (x, y, z, w, h, text, bg, fg, rotY = 0, sub = '') => {
    const m = makeSign(text, bg, fg, w, h, sub);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    signMats.push(m.userData.signMat);
    signs.add(m);
    return m;
  };

  // отдельно стоящий магазин с интерьером: геометрия в solid/glow, коллайдеры стен, вывеска на фасаде и POI у прилавка
  const addShop = (cx, cz, w, h, d, color, opts = {}) => {
    const r = shopBuildingGeos(cx, cz, w, h, d, color, opts);
    for (const g of r.geos) solid.push(g);
    for (const g of r.glowGeos) glow.push(g);
    for (const c of r.colliders) colliders.push(c);
    if (opts.sign) {
      const s = opts.sign;
      addSign(cx, r.signY, r.signZ, s.w ?? Math.min(w - 6, 24), s.h ?? 2.4, s.text, s.bg, s.fg, 0, s.sub || '');
    }
    if (opts.poiKey) pois[opts.poiKey] = { ...r.poi, name: opts.name || opts.sign?.text || '' };
    return r;
  };

  // ============================================================ ХАДЫМОВО — город заводов и неона
  {
    const { x: cx, z: cz, w, d } = KHADYMOVO;
    buildCityBase(cx, cz, w, d, solid, terrain, 0x2c2f3a, 0x4a4258, 0xcbb98a, 4101);
    // высотки в неоновых цветах
    const palette = [0x5a4a7a, 0x3a4a6a, 0x6a3a5a, 0x4a3a4e, 0x2f3a52, 0x6a5a4a];
    const spots = [
      [-110, -72, 34, 46, 30], [-58, -76, 30, 28, 30], [-108, 74, 34, 22, 30],
      [112, -72, 34, 38, 30], [58, -74, 28, 52, 28], [112, 22, 34, 26, 30], [54, 74, 30, 18, 28],
    ];
    for (const [ox, oz, bw, bh, bd] of spots) {
      addBuilding(solid, glow, colliders, cx + ox, cz + oz, bw, bh, bd, palette[Math.floor(rng() * palette.length)], {
        win: rng() > 0.5 ? 0xffd27a : 0x9fe6ff, neon: rng() > 0.5 ? 0xff4fa0 : 0x3fe0ff,
      });
    }
    // заводские трубы (дымные) — по сторонам от центральной дороги
    const stacks = [[-24, -76], [24, -76], [-24, -92], [24, -92]];
    for (const [ox, oz] of stacks) {
      solid.push(cyl(2.2, 3.2, 34, 12, cx + ox, TOP + 17, cz + oz, 0x7a4a3a));
      solid.push(cyl(2.6, 2.6, 2.2, 12, cx + ox, TOP + 33.5, cz + oz, 0x3a2a26));
      glow.push(cyl(2.4, 2.4, 0.5, 12, cx + ox, TOP + 34.2, cz + oz, 0xff5a2a));
      colliders.push({ minX: cx + ox - 3.2, maxX: cx + ox + 3.2, minZ: cz + oz - 3.2, maxZ: cz + oz + 3.2, top: TOP + 35, minY: 0 });
    }
    // АВТОСАЛОН ПЕТИ — отдельно стоящее здание с интерьером (юго-западнее центра, в стороне от дорог)
    {
      const px = cx - 42, pz = cz + 62;
      addShop(px, pz, 44, 9, 26, 0x3a4a66, {
        name: 'АВТОСАЛОН ПЕТИ', poiKey: 'petya', noCashier: true,
        win: 0xa8e8ff, accent: 0x3fe0ff, floor: 0x4a4e58, counterTop: 0xb8c8d8,
        sign: { w: 28, h: 3.2, text: 'АВТОСАЛОН ПЕТИ', bg: '#102a44', fg: '#8ff4ff', sub: 'КУПИТЬ · ПЕРЕКРАСИТЬ · ТЮНИНГ' },
      });
      for (let k = 0; k < 4; k++) {
        solid.push(cyl(0.14, 0.14, 5.2, 6, px - 15 + k * 10, TOP + 2.7, pz - 19, 0x3a3f46));
        glow.push(ball(0.3, px - 15 + k * 10, TOP + 5.4, pz - 19, 0xfff0c0));
      }
    }
    // АВТОМАСТЕРСКАЯ — с интерьером
    addShop(cx - 30, cz + 90, 34, 8, 24, 0x4a4640, {
      name: 'АВТОМАСТЕРСКАЯ', poiKey: 'workshop',
      win: 0xffd27a, accent: 0xffa030, floor: 0x55504a, shelf: 0x4a3a2a, shelfGlow: 0xffc060,
      sign: { w: 24, h: 2.6, text: 'АВТОМАСТЕРСКАЯ', bg: '#3a2410', fg: '#ffcf6a', sub: 'РЕМОНТ · ПОКРАСКА · ТЮНИНГ' },
    });
    // МАГАЗИН «ХАДЫМ» — с интерьером
    addShop(cx - 24, cz - 60, 28, 7, 22, 0x5a3a4a, {
      name: 'МАГАЗИН «ХАДЫМ»', poiKey: 'shopKhady',
      win: 0xffc0e0, accent: 0xff4fa0, shelfGlow: 0xffc0e0,
      sign: { w: 20, h: 2.4, text: 'МАГАЗИН «ХАДЫМ»', bg: '#3a0a2a', fg: '#ffd0ec' },
    });
    // БАНК ХАДЫМОВО — с интерьером
    addShop(cx + 90, cz + 82, 30, 16, 24, 0x3a3f5a, {
      name: 'БАНК ХАДЫМОВО', poiKey: 'bankKhady',
      win: 0xffe08a, accent: 0xffd24a, floor: 0x6a6258, counter: 0x3a3f5a, counterTop: 0xe8d8a8, shelf: 0x4a4a5a, shelfGlow: 0xffe08a,
      sign: { w: 22, h: 2.6, text: 'БАНК ХАДЫМОВО', bg: '#1a1a2e', fg: '#ffe08a', sub: 'TC · ВКЛАДЫ · КРЕДИТЫ' },
    });
    // ОРУЖЕЙНЫЙ «СТВОЛ» — отдельно стоящий магазин с интерьером (СВ квартал, севернее дороги)
    addShop(cx + 60, cz - 26, 28, 8, 18, 0x3a2a2e, {
      name: 'ОРУЖЕЙНЫЙ «СТВОЛ»', poiKey: 'gun_0',
      win: 0xffb0a0, accent: 0xff5a5a, floor: 0x3a3a40, shelf: 0x2e2a2a, shelfGlow: 0xff8a6a,
      sign: { w: 20, h: 2.4, text: 'ОРУЖЕЙНЫЙ «СТВОЛ»', bg: '#2a0a0a', fg: '#ffd0c0', sub: 'ОРУЖИЕ · ПАТРОНЫ · БРОНЯ' },
    });
    // АЗС «ЛУНА» — здание-магазин с интерьером и навесом над колонками
    addShop(cx + 112, cz - 26, 24, 7, 18, 0x2e3440, {
      name: 'АЗС «ЛУНА»', poiKey: 'gas_0',
      win: 0xffe9b0, accent: 0xffb347, floor: 0x50545c, shelfGlow: 0xffd27a,
      sign: { w: 18, h: 2.4, text: 'АЗС «ЛУНА»', bg: '#2a1a0a', fg: '#ffd89a', sub: 'ТОПЛИВО · НИТРО · 24 Ч' },
    });
    {
      const gx = cx + 112, gz = cz - 44;
      solid.push(box(18, 0.4, 8, gx, TOP + 4.4, gz, 0xf2f4f8));
      glow.push(box(17, 0.18, 0.14, gx, TOP + 4.1, gz - 4.04, 0xffb347));
      for (const s of [-1, 1]) {
        solid.push(box(0.34, 4.2, 0.34, gx + s * 7, TOP + 2.1, gz, 0xd8dce2));
        solid.push(box(1.1, 1.7, 0.8, gx + s * 3.5, TOP + 0.85, gz, 0xe8ecf0));
        glow.push(box(0.7, 0.4, 0.08, gx + s * 3.5, TOP + 1.4, gz - 0.44, 0xffd24a));
        colliders.push({ minX: gx + s * 3.5 - 0.6, maxX: gx + s * 3.5 + 0.6, minZ: gz - 0.45, maxZ: gz + 0.45, top: TOP + 1.8, minY: 0 });
      }
    }
    // неоновая стела на въезде (в стороне от дороги)
    solid.push(cyl(1.6, 2.2, 16, 8, cx - 20, TOP + 8, cz - d / 2 + 10, 0x2a2e3a));
    addSign(cx - 20, TOP + 17.2, cz - d / 2 + 10, 20, 3, 'ХАДЫМОВО', '#160c2e', '#ff6ade', 0, 'ГОРОД ЗАВОДОВ И НЕОНА');
    // фонари
    for (let k = -3; k <= 3; k++) {
      for (const s of [-1, 1]) {
        solid.push(cyl(0.12, 0.16, 6.4, 6, cx + k * 36, TOP + 3.2, cz + s * 11, 0x30343c));
        glow.push(ball(0.32, cx + k * 36, TOP + 6.6, cz + s * 11, 0xffd9a0));
      }
    }
  }

  // ============================================================ КОСУЛЬСК — город-курорт на сваях
  {
    const { x: cx, z: cz, w, d } = KOSULSK;
    buildCityBase(cx, cz, w, d, solid, terrain, 0x3a3f4a, 0x6a7a6a, 0xe2cd8f, 4202);
    // соединительная дорога от северного моста к перекрёстку Косульска
    solid.push(box(170, 0.08, 14, cx - 85, TOP + 0.045, cz + 20, 0x3a3f4a));
    for (let x = cx - 165; x < cx - 10; x += 12) solid.push(box(4, 0.02, 0.35, x, TOP + 0.14, cz + 20, 0xe8e2c8));
    const palette = [0xffb36b, 0x7be0c4, 0xff8ec7, 0x63c7ff, 0xffd66b, 0x9d8cff, 0xf4e6c8];
    const spots = [
      [-118, -74, 34, 26, 30], [-62, -76, 30, 44, 28], [62, -76, 30, 32, 28], [118, -74, 34, 20, 30],
      [-135, -14, 24, 18, 24], [-62, 76, 28, 24, 26], [62, 76, 30, 16, 28],
    ];
    for (const [ox, oz, bw, bh, bd] of spots) {
      addBuilding(solid, glow, colliders, cx + ox, cz + oz, bw, bh, bd, palette[Math.floor(rng() * palette.length)], {
        win: rng() > 0.5 ? 0xfff0b0 : 0xb0f4ff, neon: rng() > 0.5 ? 0xffd24a : 0x3fe0ff, roof: 0xc4553a,
      });
    }
    // КАЗИНО «ЗОЛОТАЯ КОСУЛЯ» — отдельно стоящее здание с интерьером
    addShop(cx + 98, cz + 78, 40, 18, 30, 0x6a2a5a, {
      name: 'КАЗИНО «ЗОЛОТАЯ КОСУЛЯ»', poiKey: 'casino',
      win: 0xffd24a, accent: 0xffd24a, roof: 0x2a1a3a, floor: 0x5a2a4a, counter: 0x4a1a3a, counterTop: 0xffd24a,
      shelf: 0x5a2a4a, shelfGlow: 0xffd24a, cloth: 0x7a1a3a,
      sign: { w: 30, h: 3.6, text: 'КАЗИНО «ЗОЛОТАЯ КОСУЛЯ»', bg: '#3a0a2a', fg: '#ffe08a', sub: 'РУЛЕТКА · ДЖЕКПОТ · TC' },
    });
    solid.push(cone(8, 8, 4, cx + 98, TOP + 22.7, cz + 78, 0xffd24a));
    // КОЛЕСО ОБОЗРЕНИЯ (у юго-западного угла) — динамическое, вращается в extra.update
    const fx = cx - 84, fz = cz + 62, fy = TOP + 26.5;
    for (const s of [-1, 1]) {
      solid.push(cyl(0.7, 1.0, 30, 8, fx + s * 7, TOP + 13, fz, 0xe8e8f0, 0, s * 0.42));
    }
    {
      const wheel = new THREE.Group();
      wheel.name = 'ferris-wheel';
      wheel.position.set(fx, fy, fz);
      const metal = new THREE.MeshStandardMaterial({ color: 0xd8dee8, roughness: 0.4, metalness: 0.7 });
      const glowPink = new THREE.MeshStandardMaterial({ color: 0xff8ec7, emissive: 0xff4fa0, emissiveIntensity: 0.9, roughness: 0.4 });
      const glowMint = new THREE.MeshStandardMaterial({ color: 0x7be0c4, emissive: 0x2fd6a8, emissiveIntensity: 0.9, roughness: 0.4 });
      const spinner = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.3, 8, 48), metal);
      const rim2 = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.22, 8, 36), metal);
      spinner.add(rim, rim2);
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * TAU;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.16, 13.5, 0.16), metal);
        spoke.position.set(Math.cos(a) * 6.75, Math.sin(a) * 6.75, 0);
        spoke.rotation.z = a - Math.PI / 2;
        spinner.add(spoke);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), k % 2 ? glowPink : glowMint);
        bulb.position.set(Math.cos(a) * 13.5, Math.sin(a) * 13.5, 0.32);
        spinner.add(bulb);
      }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.2, 16), metal);
      hub.rotation.x = Math.PI / 2;
      wheel.add(spinner, hub);
      const cabins = [];
      const cabGeo = new THREE.BoxGeometry(3.2, 2.6, 2.6);
      for (let k = 0; k < 12; k++) {
        const cab = new THREE.Mesh(cabGeo, k % 2 ? glowPink : glowMint);
        cab.userData.a0 = (k / 12) * TAU;
        wheel.add(cab);
        cabins.push(cab);
      }
      scene.add(wheel);
      extra.ferris = { x: fx, y: fy, z: fz, angle: 0, spinner, cabins, radius: 13.5 };
    }
    colliders.push({ minX: fx - 3, maxX: fx + 3, minZ: fz - 3, maxZ: fz + 3, top: TOP + 14, minY: 0 });
    pois.ferris = { x: fx, z: fz + 8, name: 'КОЛЕСО ОБОЗРЕНИЯ' };
    // МАГАЗИН «КОСУЛЯ» — с интерьером
    addShop(cx + 100, cz + 22, 30, 8, 24, 0x2f6a6a, {
      name: 'МАГАЗИН «КОСУЛЯ»', poiKey: 'shopKosul',
      win: 0xfff0b0, accent: 0x7be0c4, shelfGlow: 0xa8ffe8,
      sign: { w: 20, h: 2.6, text: 'МАГАЗИН «КОСУЛЯ»', bg: '#0a2a2a', fg: '#a8ffe8' },
    });
    // БАНК КОСУЛЬСК — с интерьером (юго-восточный квартал, в стороне от северного моста)
    addShop(cx + 78, cz + 48, 28, 15, 20, 0x2a3a5a, {
      name: 'БАНК КОСУЛЬСК', poiKey: 'bankKosul',
      win: 0xffe08a, accent: 0xffd24a, floor: 0x6a6258, counter: 0x3a3f5a, counterTop: 0xe8d8a8, shelf: 0x4a4a5a, shelfGlow: 0xffe08a,
      sign: { w: 20, h: 2.6, text: 'БАНК КОСУЛЬСК', bg: '#101a2e', fg: '#ffe08a' },
    });
    // ТЮНИНГ-АВТОСАЛОН — с интерьером
    addShop(cx + 30, cz + 44, 30, 8, 22, 0x4a3a6a, {
      name: 'ТЮНИНГ-АВТОСАЛОН', poiKey: 'workshopKosul',
      win: 0xd0c0ff, accent: 0xb56bff, floor: 0x4e4a58, shelfGlow: 0xc0b0ff,
      sign: { w: 22, h: 2.6, text: 'ТЮНИНГ-АВТОСАЛОН', bg: '#1a0a2e', fg: '#e0c8ff', sub: 'КУПИТЬ · ПЕРЕКРАСИТЬ' },
    });
    // КЛУБ «НЕОН» — с интерьером
    addShop(cx + 30, cz + 75, 28, 9, 22, 0x2a1e44, {
      name: 'КЛУБ «НЕОН»', poiKey: 'club_0',
      win: 0xff8ee0, accent: 0xff4fd8, floor: 0x241a36, shelf: 0x1e1630, shelfGlow: 0xff4fd8, cloth: 0x4a1a5a,
      sign: { w: 18, h: 2.6, text: 'КЛУБ «НЕОН»', bg: '#1a0a2a', fg: '#ff9ae8', sub: 'ТАНЦПОЛ · КОКТЕЙЛИ · VIP' },
    });
    // АВТОСАЛОН «КОСУЛЯ МОТОРС» — с интерьером
    addShop(cx + 126, cz + 44, 28, 8, 20, 0x1e3a4e, {
      name: 'АВТОСАЛОН «КОСУЛЯ МОТОРС»', poiKey: 'auto_0',
      win: 0xa8e8ff, accent: 0x4fe0ff, floor: 0x4a4e58, shelfGlow: 0x8fd0ff,
      sign: { w: 24, h: 2.6, text: 'АВТОСАЛОН «КОСУЛЯ МОТОРС»', bg: '#0a2234', fg: '#a8ecff', sub: 'ТАЧКИ В НАЛИЧИИ' },
    });
    // набережная-пирс с пальмами
    for (let k = -3; k <= 3; k++) {
      solid.push(cyl(0.14, 0.18, 6.2, 6, cx + k * 38, TOP + 3.1, cz - 12, 0x3a3f46));
      glow.push(ball(0.34, cx + k * 38, TOP + 6.4, cz - 12, 0xffe0b0));
      solid.push(cyl(0.28, 0.4, 6.5, 6, cx + k * 38 + 14, TOP + 3.25, cz + 12, 0x8a6a44));
      solid.push(ball(1.6, cx + k * 38 + 14, TOP + 6.9, cz + 12, 0x3f9a3a));
    }
  }

  // ============================================================ МОСТЫ (bridge.js: настил вровень с дорогой, диагональные северные мосты)
  {
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xb8c2d0, roughness: 0.5, metalness: 0.6 });
    const addCable = (x1, y1, z1, x2, y2, z2) => {
      const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), cableMat);
      m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
      m.lookAt(x2, y2, z2);
      group.add(m);
    };
    for (const br of NEON4_BRIDGES) {
      for (const g of bridgeGeometries(br, { deck: 0x4a4f58, rail: 0x8a9098, post: 0x6a7280, pier: 0x5a626c })) {
        solid.push(g);
      }
    }
    // --- Мегамост (ось X): пилоны, ванты, неоновая кромка, фонари, стела
    const b = NEON4_BRIDGES[0];
    {
      const seg = bridgeSeg(b);
      const half = seg.len / 2;
      // неоновая кромка вдоль перил
      for (let t = 8; t <= seg.len - 8; t += 10) {
        const p = bridgePoint(b, t);
        const y = bridgeHeightAt(b, p.x, p.z);
        for (const side of [-1, 1]) {
          const off = side * (seg.width / 2 - 0.45);
          glow.push(box(1.2, 0.16, 0.3, p.x, y + 1.06, p.z + off, 0x7fe8ff));
        }
      }
      // пилоны и ванты
      for (let k = -2; k <= 2; k++) {
        const px = b.x + k * 230;
        const towerTop = BRIDGE_H + 60;
        for (const s of [-1, 1]) {
          const lz = b.z + s * (b.hd - 2);
          solid.push(box(4, towerTop + 6, 4, px, (towerTop - 6) / 2, lz, 0x6a7280));
          for (let c = 1; c <= 4; c++) {
            for (const dir of [-1, 1]) {
              const ax = Math.max(b.x - half + 4, Math.min(b.x + half - 4, px + dir * c * 46));
              if (Math.abs(ax - px) < 6) continue;
              addCable(px, towerTop, lz, ax, BRIDGE_H + 1.1, b.z + s * (b.hd - 1));
            }
          }
        }
        solid.push(box(4.4, 4, b.hd * 2, px, towerTop - 1, b.z, 0x7a828e));
        glow.push(box(5, 0.7, b.hd * 2 + 1, px, towerTop + 2.4, b.z, 0x3fe0ff));
      }
      // фонари на мосту
      for (let t = 14; t <= seg.len - 14; t += 46) {
        const p = bridgePoint(b, t);
        const y = bridgeHeightAt(b, p.x, p.z);
        for (const s of [-1, 1]) {
          const lz = b.z + s * (b.hd - 0.7);
          solid.push(cyl(0.12, 0.16, 6.2, 6, p.x, y + 3.1, lz, 0x30343c));
          glow.push(ball(0.34, p.x, y + 6.6, lz, 0xffd9a0));
          bridgeLamps.push({ x: p.x, y: y + 6.6, z: lz });
        }
      }
      // стела на мосту
      addSign(b.x, BRIDGE_H + 12, b.z + b.hd + 0.6, 34, 3.4, 'МЕГАМОСТ «NEON COAST 5»', '#0a1a34', '#8ff4ff', 0, 'ХАДЫМОВО — КОСУЛЬСК · 1130 М');
    }
    // --- северные диагональные мосты к Пукичево
    for (const br of NEON4_BRIDGES.slice(1)) {
      const seg = bridgeSeg(br);
      for (let t = 12; t <= seg.len - 12; t += 24) {
        const p = bridgePoint(br, t);
        const y = bridgeHeightAt(br, p.x, p.z);
        const px = -seg.uz, pz = seg.ux;
        for (const e of [-1, 1]) {
          const off = e * (seg.width / 2 - 1.2);
          const lx = p.x + px * off, lz = p.z + pz * off;
          solid.push(cyl(0.14, 0.18, 6.2, 6, lx, y + 3.1, lz, 0x3a3f46));
          glow.push(ball(0.32, lx, y + 6.4, lz, 0xffd9a0));
          bridgeLamps.push({ x: lx, y: y + 6.4, z: lz });
        }
      }
    }
  }

  // ============================================================ ГОРОДСКОЙ МАГАЗИН И МАСТЕРСКАЯ в Пукичево (отдельные здания с интерьером)
  {
    const gy = 0.22; // уровень тротуара квартала
    addShop(-90, 270, 38, 9, 24, 0x3a4a3a, {
      y0: gy, name: 'МАГАЗИН «НЕОН 24»', poiKey: 'shopCity',
      win: 0xfff0b0, accent: 0x9be02a, floor: 0x6a6658, shelfGlow: 0xd8f090,
      sign: { w: 26, h: 3.0, text: 'МАГАЗИН «НЕОН 24»', bg: '#0c2a12', fg: '#c8ff9a', sub: 'ПАТРОНЫ · БРОНЯ · АПТЕЧКИ · 24 Ч' },
    });
    addShop(90, 270, 36, 9, 24, 0x4a4038, {
      y0: gy, name: 'МАСТЕРСКАЯ «ГАЕЧНЫЙ КЛЮЧ»', poiKey: 'workshopCity',
      win: 0xffd27a, accent: 0xff8a3a, floor: 0x55504a, shelf: 0x4a3a2a, shelfGlow: 0xffc060,
      sign: { w: 26, h: 3.0, text: 'МАСТЕРСКАЯ «ГАЕЧНЫЙ КЛЮЧ»', bg: '#2e1a0a', fg: '#ffd08a', sub: 'РЕМОНТ · ТЮНИНГ · ВОССТАНОВЛЕНИЕ' },
    });
  }

  // ============================================================ ФБР и ЦЕНТРАЛЬНЫЙ БАНК в Пукичево
  {
    // ФБР: тёмное здание с синей подсветкой (квартал к северо-востоку от центра, не на дороге)
    const fx = 90, fz = 88;
    addBuilding(solid, glow, colliders, fx, fz, 40, 26, 28, 0x1e2a3e, { win: 0x9fd8ff, neon: 0x2f7bff, roof: 0x141a24 });
    solid.push(box(6.2, 3.9, 0.3, fx, TOP + 1.95, fz - 14.12, 0x0a1626));
    glow.push(box(7.2, 0.3, 0.36, fx, TOP + 4.1, fz - 14.1, 0x2f7bff));
    glow.push(box(0.3, 3.9, 0.36, fx - 3.4, TOP + 1.95, fz - 14.1, 0x2f7bff));
    glow.push(box(0.3, 3.9, 0.36, fx + 3.4, TOP + 1.95, fz - 14.1, 0x2f7bff));
    addSign(fx, TOP + 12.6, fz - 14.66, 22, 2.8, 'ФБР · FBI', '#0a1428', '#a8d4ff', Math.PI, 'ФЕДЕРАЛЬНОЕ БЮРО РАССЛЕДОВАНИЙ');
    pois.fbi = { x: fx, z: fz - 16.5, name: 'ФБР' };

    // Центральный банк NEON COAST — в квартале (-90, 90), вход с южной стороны (со стороны дороги z=45)
    const bx = -90, bz = 90, bw = 38, bh = 18, bd = 26;
    const by = 0.24; // уровень пола = уровень тротуара квартала (0.22) + 2 см
    const wallCol = 0xd8c8a8, trimCol = 0xe8dcc0, goldCol = 0xffd24a;
    // подиум с крыльцом и ступенями
    solid.push(box(bw + 4, 0.3, bd + 10, bx, by - 0.15, bz - 2, 0x8a8478));
    solid.push(box(22, 0.12, 1.2, bx, 0.18, bz - bd / 2 - 7.5, 0xb8b0a0));
    solid.push(box(26, 0.12, 1.2, bx, 0.12, bz - bd / 2 - 8.7, 0xc8c0b0));
    // стены-оболочка (внутри — проходной вестибюль)
    solid.push(box(16, bh, 1.2, bx - 11, by + bh / 2, bz - bd / 2 + 0.6, wallCol)); // фронт слева от двери
    solid.push(box(16, bh, 1.2, bx + 11, by + bh / 2, bz - bd / 2 + 0.6, wallCol)); // фронт справа
    solid.push(box(6, bh - 4.2, 1.2, bx, by + 4.2 + (bh - 4.2) / 2, bz - bd / 2 + 0.6, wallCol)); // перемычка над входом
    solid.push(box(bw, bh, 1.2, bx, by + bh / 2, bz + bd / 2 - 0.6, wallCol)); // задняя стена
    solid.push(box(1.2, bh, bd - 2.4, bx - bw / 2 + 0.6, by + bh / 2, bz, wallCol)); // левая стена
    solid.push(box(1.2, bh, bd - 2.4, bx + bw / 2 - 0.6, by + bh / 2, bz, wallCol)); // правая стена
    // угловые пилястры и обрамление входа
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) solid.push(box(1.8, bh, 1.8, bx + sx * (bw / 2 - 0.6), by + bh / 2, bz + sz * (bd / 2 - 0.6), trimCol));
      solid.push(box(1.0, bh, 1.7, bx + sx * 3.6, by + bh / 2, bz - bd / 2 + 0.6, trimCol));
    }
    // крыша, парапет, эмблема
    solid.push(box(bw + 0.8, 0.8, bd + 0.8, bx, by + bh + 0.4, bz, 0x6a6458));
    solid.push(box(bw + 1.4, 0.35, bd + 1.4, bx, by + bh + 0.95, bz, 0x8a8478));
    solid.push(box(12, 2.2, 7, bx, by + bh + 1.9, bz, trimCol));
    glow.push(box(8, 1.0, 0.25, bx, by + bh + 1.9, bz - 3.56, goldCol));
    // портик: 4 колонны, антаблемент, вывеска
    for (const cx of [bx - 11, bx - 3.7, bx + 3.7, bx + 11]) {
      solid.push(cyl(0.55, 0.62, 8.2, 12, cx, by + 4.1, bz - 14.8, 0xf2ead8));
      solid.push(box(1.7, 0.35, 1.7, cx, by + 0.175, bz - 14.8, trimCol));
      solid.push(box(1.7, 0.35, 1.7, cx, by + 8.02, bz - 14.8, trimCol));
    }
    solid.push(box(40, 2.0, 5, bx, by + 9.2, bz - 13.8, trimCol));
    for (const sx of [-1, 1]) solid.push(box(0.35, 3.0, 0.35, bx + sx * 12, by + 11.6, bz - 15.8, 0x6a5a3a));
    addSign(bx, by + 11.8, bz - 16.05, 32, 3.0, 'ЦЕНТРАЛЬНЫЙ БАНК', '#1a1408', '#ffe08a', Math.PI, 'NEON COAST · TC');
    // рама и стеклянные двери (распахнуты внутрь)
    solid.push(box(6.6, 0.28, 0.4, bx, by + 4.25, bz - bd / 2 + 0.6, goldCol));
    solid.push(box(0.28, 4.2, 0.4, bx - 3.14, by + 2.1, bz - bd / 2 + 0.6, goldCol));
    solid.push(box(0.28, 4.2, 0.4, bx + 3.14, by + 2.1, bz - bd / 2 + 0.6, goldCol));
    solid.push(box(0.12, 3.8, 3.0, bx - 2.86, by + 1.9, bz - bd / 2 + 2.7, 0x1e4468));
    solid.push(box(0.12, 3.8, 3.0, bx + 2.86, by + 1.9, bz - bd / 2 + 2.7, 0x1e4468));
    solid.push(box(0.14, 3.9, 0.12, bx - 2.86, by + 1.95, bz - bd / 2 + 1.22, goldCol));
    solid.push(box(0.14, 3.9, 0.12, bx + 2.86, by + 1.95, bz - bd / 2 + 1.22, goldCol));
    addSign(bx, by + 4.9, bz - bd / 2 - 0.1, 4.8, 1.0, 'ВХОД', '#0c2a12', '#8fff9a', Math.PI, 'ОТКРЫТО');
    // окна: фронт (крылья), бока, задняя стена
    for (const wy of [by + 5.8, by + 11.2, by + 14.2]) {
      glow.push(box(11, 1.1, 0.12, bx - 11, wy, bz - bd / 2 - 0.06, 0xffe08a));
      glow.push(box(11, 1.1, 0.12, bx + 11, wy, bz - bd / 2 - 0.06, 0xffe08a));
    }
    for (const wy of [by + 4.6, by + 7.6, by + 10.6, by + 13.6, by + 16.0]) {
      glow.push(box(0.12, 1.0, 14, bx - bw / 2 - 0.06, wy, bz + 0.4, 0xffe08a));
      glow.push(box(0.12, 1.0, 14, bx + bw / 2 + 0.06, wy, bz + 0.4, 0xffe08a));
      glow.push(box(26, 1.0, 0.12, bx, wy, bz + bd / 2 + 0.06, 0xffe08a));
    }
    // золотой неон по карнизу
    glow.push(box(bw + 1.0, 0.3, 0.3, bx, by + bh - 0.55, bz - bd / 2 - 0.05, goldCol));
    glow.push(box(bw + 1.0, 0.3, 0.3, bx, by + bh - 0.55, bz + bd / 2 + 0.05, goldCol));
    glow.push(box(0.3, 0.3, bd + 1.0, bx - bw / 2 - 0.05, by + bh - 0.55, bz, goldCol));
    glow.push(box(0.3, 0.3, bd + 1.0, bx + bw / 2 + 0.05, by + bh - 0.55, bz, goldCol));
    // интерьер: ковровая дорожка, потолок со светильниками, колонны, стойка, хранилище
    solid.push(box(9, 0.03, 22.6, bx, by + 0.02, bz + 0.2, 0x7a1a2a));
    solid.push(box(9.8, 0.02, 22.8, bx, by + 0.015, bz + 0.2, 0xc8a04a));
    solid.push(box(bw - 2.4, 0.2, bd - 2.4, bx, by + 5.4, bz, 0x2e2a34));
    for (const lx of [bx - 10, bx, bx + 10]) for (const lz of [bz - 6, bz + 5]) glow.push(box(4.5, 0.08, 1.4, lx, by + 5.28, lz, 0xffe8b0));
    for (const sx of [-11, 11]) for (const cz of [bz - 3, bz + 4.5]) solid.push(cyl(0.42, 0.46, 5.2, 10, bx + sx, by + 2.6, cz, 0xf2ead8));
    solid.push(box(24, 1.15, 1.1, bx, by + 0.575, bz + 7.6, 0x3a2a1e));
    solid.push(box(24.6, 0.14, 1.3, bx, by + 1.22, bz + 7.6, goldCol));
    solid.push(box(24, 0.9, 0.05, bx, by + 1.85, bz + 7.6, 0x4a7a9a));
    solid.push(cyl(3.3, 3.3, 0.5, 24, bx, by + 3.0, bz + bd / 2 - 1.45, 0xb8c0cc, Math.PI / 2, 0));
    solid.push(cyl(2.4, 2.4, 0.2, 24, bx, by + 3.0, bz + bd / 2 - 1.8, goldCol, Math.PI / 2, 0));
    solid.push(cyl(0.8, 0.8, 0.24, 12, bx, by + 3.0, bz + bd / 2 - 1.85, 0x3a3f4a, Math.PI / 2, 0));
    solid.push(box(3.6, 0.22, 0.16, bx, by + 3.0, bz + bd / 2 - 1.96, 0x2a2e36));
    solid.push(box(0.22, 3.6, 0.16, bx, by + 3.0, bz + bd / 2 - 1.96, 0x2a2e36));
    solid.push(box(5.4, 0.03, 2.6, bx, by + 0.03, bz - bd / 2 - 1.6, 0x5a1a22));
    for (const sx of [-13, 13]) {
      solid.push(box(1.6, 0.8, 1.6, bx + sx, by + 0.4, bz - bd / 2 - 5.5, goldCol));
      solid.push(ball(0.9, bx + sx, by + 1.5, bz - bd / 2 - 5.5, 0x3f8a4a));
    }
    // коллайдеры: стены с проёмом 6 м под вход (перемычка над дверью не мешает идти)
    const bcol = (minX, maxX, minZ, maxZ, top, minY = 0) => colliders.push({ minX, maxX, minZ, maxZ, top, minY, n4bank: true });
    const topY = by + bh + 0.95;
    bcol(bx - bw / 2, bx - 3, bz - bd / 2, bz - bd / 2 + 1.2, topY);
    bcol(bx + 3, bx + bw / 2, bz - bd / 2, bz - bd / 2 + 1.2, topY);
    bcol(bx - 3, bx + 3, bz - bd / 2, bz - bd / 2 + 1.2, topY, by + 4.2);
    bcol(bx - bw / 2, bx + bw / 2, bz + bd / 2 - 1.2, bz + bd / 2, topY);
    bcol(bx - bw / 2, bx - bw / 2 + 1.2, bz - bd / 2, bz + bd / 2, topY);
    bcol(bx + bw / 2 - 1.2, bx + bw / 2, bz - bd / 2, bz + bd / 2, topY);
    bcol(bx - 12.3, bx + 12.3, bz + 7.0, bz + 8.2, by + 1.3);
    for (const sx of [-11, 11]) for (const cz of [bz - 3, bz + 4.5]) bcol(bx + sx - 0.48, bx + sx + 0.48, cz - 0.48, cz + 0.48, by + 5.2);
    for (const cx of [bx - 11, bx - 3.7, bx + 3.7, bx + 11]) bcol(cx - 0.62, cx + 0.62, bz - 15.42, bz - 14.18, by + 8.2);
    pois.mainBank = { x: bx, z: bz - bd / 2 - 0.6, name: 'ЦЕНТРАЛЬНЫЙ БАНК NEON COAST' };

    // банкомат на тротуаре у стартовой точки (не внутри процедурного дома)
    solid.push(box(2.2, 2.8, 1.2, 14, 1.64, -31.4, 0x2a3a5a));
    glow.push(box(1.5, 0.8, 0.06, 14, 2.2, -32.03, 0x8fe8ff));
    addSign(14, 2.98, -32.15, 1.45, 0.42, 'ATM · TC', '#0a2a5a', '#8fe8ff', Math.PI);
    colliders.push({ minX: 12.9, maxX: 15.1, minZ: -32.0, maxZ: -30.8, top: 3.04, minY: 0, n4bank: true });
    pois.atmCity = { x: 14, z: -33.2, name: 'БАНКОМАТ' };
  }

  // ---- сборка мешей
  if (terrain.length) {
    const terrainMesh = new THREE.Mesh(mergeGeometries(terrain, false), makeCoastMaterial());
    terrainMesh.name = 'n4-coast';
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.1 });
  const solidMesh = new THREE.Mesh(mergeGeometries(solid, false), mat);
  solidMesh.castShadow = true;
  solidMesh.receiveShadow = true;
  solidMesh.name = 'n4-solid';
  group.add(solidMesh);

  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.05,
  });
  const glowMesh = new THREE.Mesh(mergeGeometries(glow, false), glowMat);
  glowMesh.name = 'n4-glow';
  group.add(glowMesh);
  group.add(signs);
  scene.add(group);

  // колесо обозрения крутится, кабинки остаются вертикальными
  extra.update = (dt) => {
    const f = extra.ferris;
    if (!f || !f.spinner) return;
    f.angle = (f.angle || 0) + dt * 0.25;
    f.spinner.rotation.z = f.angle;
    for (const cab of f.cabins) {
      const a = cab.userData.a0 - f.angle * 0.5;
      cab.position.set(Math.cos(a) * f.radius, Math.sin(a) * f.radius, 0);
    }
  };

  return {
    group, pois, colliders, landmasses: NEON4_LANDMASSES, bridges: NEON4_BRIDGES,
    signMats, glowMat, bridgeLamps, extra,
    setNight(k) { glowMat.emissiveIntensity = 0.35 + k * 0.9; for (const m of signMats) m.emissiveIntensity = 0.35 + k * 0.6; },
    update: extra.update,
  };
}
