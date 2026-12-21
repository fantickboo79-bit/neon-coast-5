// coast.js — естественная форма берегов (мысы, бухты) + рельефная отмель/пляж/трава.
// Одна и та же функция формы используется для геометрии, коллизий (isWater/groundHeight) и карты.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Детерминированная поправка радиуса берега: сумма гармоник, диапазон примерно [-1, 1].
function rawNoise(seed, theta) {
  return Math.sin(2 * theta + seed * 3.1) * 0.5
    + Math.sin(3 * theta - seed * 1.7 + 1.1) * 0.3
    + Math.sin(5 * theta + seed * 2.3 + 0.4) * 0.2;
}

export function coastSeed(m) {
  if (typeof m.seed === 'number') return m.seed % 97;
  const base = Math.abs((m.x || 0) * 0.013 + (m.z || 0) * 0.017);
  return (base % 31) + 1.37;
}

// множитель радиуса: от 0.935 (бухта) до 1.09 (мыс); плоское плато гарантированно внутри 0.92
export function coastMult(m, theta) {
  const s = coastSeed(m);
  const n = clamp(rawNoise(s, theta), -1, 1);
  return 1.0125 + 0.0775 * n;
}

export function coastHalf(m) {
  if (typeof m.w === 'number' && typeof m.d === 'number') return { hw: m.w / 2, hd: m.d / 2 };
  return { hw: m.r, hd: m.r };
}

function coastPow(m) {
  if (typeof m.coastP === 'number') return m.coastP;
  return (typeof m.r === 'number' && typeof m.w !== 'number') ? 2.25 : 3.6;
}

// базовая форма контура в направлении theta (1.0 — середина стороны, 1.414 — угол квадрата)
function coastBase(m, theta) {
  const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  if (m.box) return 1 / Math.max(c, s);
  const p = coastPow(m);
  return 1 / Math.pow(Math.pow(c, p) + Math.pow(s, p), 1 / p);
}

// нормированный радиус точки (1.0 = номинальная граница до шума)
export function coastRho(m, x, z) {
  const { hw, hd } = coastHalf(m);
  const dx = Math.abs(x - m.x) / hw;
  const dz = Math.abs(z - m.z) / hd;
  if (m.box) return Math.max(dx, dz);
  const p = coastPow(m);
  return Math.pow(Math.pow(dx, p) + Math.pow(dz, p), 1 / p);
}

// фактическая граница в направлении theta (в долях полуразмера)
export function coastRadius(m, theta) {
  return coastBase(m, theta) * coastMult(m, theta);
}

// точка на фактической границе (scale = 1) или на параллельной линии (scale > 1 — море, < 1 — суша)
export function coastPoint(m, theta, scale = 1) {
  const { hw, hd } = coastHalf(m);
  const rr = coastBase(m, theta) * coastMult(m, theta) * scale;
  return [m.x + Math.cos(theta) * rr * hw, m.z + Math.sin(theta) * rr * hd];
}

export function coastContains(m, x, z) {
  const rho = coastRho(m, x, z);
  if (rho > 1.12) return false;
  if (rho < 0.93) return true;
  const theta = Math.atan2((z - m.z) * coastHalf(m).hw, (x - m.x) * coastHalf(m).hd);
  return rho <= coastMult(m, theta);
}

// полигон берега для карты: [x, z] по кругу
export function coastPolygon(m, seg = 96, scale = 1) {
  const pts = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push(coastPoint(m, a, scale));
  }
  return pts;
}

// высота поверхности суши в точке (плавный спуск: плато → пляж → кромка воды)
export function coastSurfaceY(m, x, z, top, waterY) {
  const rho = coastRho(m, x, z);
  if (rho <= 0.90) return top;
  if (rho >= 1.0) return waterY + 0.08;
  // 0.90..0.935 — лёгкий спуск, 0.935..1.0 — пляж к воде
  if (rho <= 0.935) return top - 0.03 * ((rho - 0.90) / 0.035);
  const t = (rho - 0.935) / 0.065;
  return (top - 0.03) + ((waterY + 0.08) - (top - 0.03)) * t;
}

const _c = new THREE.Color();
const _c2 = new THREE.Color();

// Геометрия рельефного берега: центр (трава/грунт) → плато → песок → отмель → дно.
// opts: { top, waterY, inner, sand, shallow, deep, seg }
export function coastTerrainGeometry(m, opts) {
  const top = opts.top ?? 0.42;
  const waterY = opts.waterY ?? -0.55;
  const inner = new THREE.Color(opts.inner ?? 0x5c8a3e);
  const sand = new THREE.Color(opts.sand ?? 0xdcc68a);
  const sandWet = new THREE.Color(opts.sandWet ?? 0xc8b078);
  const shallow = new THREE.Color(opts.shallow ?? 0x3fb8c8);
  const deep = new THREE.Color(opts.deep ?? 0x1a6f9a);
  const seg = opts.seg ?? 88;

  // профиль: [доля радиуса, высота, цвет]
  const mid = inner.clone().lerp(sand, 0.45);
  const beach = sand.clone().lerp(sandWet, 0.35);
  const surf = sand.clone().lerp(shallow, 0.55);
  const rings = [
    { r: 0.00, y: top, col: inner },
    { r: 0.40, y: top, col: inner },
    { r: 0.72, y: top, col: inner },
    { r: 0.88, y: top, col: inner },
    { r: 0.915, y: top - 0.015, col: mid },
    { r: 0.945, y: top - 0.10, col: sand },
    { r: 0.975, y: top - 0.30, col: beach },
    { r: 1.00, y: waterY + 0.08, col: surf },
    { r: 1.035, y: waterY - 0.06, col: shallow },
    { r: 1.12, y: waterY - 0.45, col: shallow.clone().lerp(deep, 0.55) },
    { r: 1.28, y: waterY - 1.5, col: deep },
  ];

  const pos = [];
  const col = [];
  const idx = [];
  const { hw, hd } = coastHalf(m);

  // центр
  pos.push(m.x, top, m.z);
  _c.copy(inner); col.push(_c.r, _c.g, _c.b);

  const ringStart = [];
  for (let ri = 1; ri < rings.length; ri++) {
    ringStart.push(pos.length / 3);
    const ring = rings[ri];
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const rr = coastMult(m, a) * ring.r;
      pos.push(m.x + Math.cos(a) * rr * hw, ring.y, m.z + Math.sin(a) * rr * hd);
      col.push(ring.col.r, ring.col.g, ring.col.b);
    }
  }

  // веер от центра к первому кольцу
  const r1 = ringStart[0];
  for (let s = 0; s < seg; s++) {
    const a = r1 + s;
    const b = r1 + ((s + 1) % seg);
    idx.push(0, b, a);
  }
  // пояса между кольцами
  for (let ri = 0; ri < ringStart.length - 1; ri++) {
    const inS = ringStart[ri];
    const outS = ringStart[ri + 1];
    for (let s = 0; s < seg; s++) {
      const s2 = (s + 1) % seg;
      const A = inS + s, D = inS + s2, B = outS + s, C = outS + s2;
      idx.push(A, C, B);
      idx.push(A, D, C);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Материал рельефа (общий для всех берегов, один draw call после merge)
export function makeCoastMaterial() {
  return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0.0 });
}

void _c2;
