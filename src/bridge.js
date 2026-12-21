// bridge.js — единая математика мостов (осевые и диагональные), высота настила и геометрия без ступенек.
// Любой мост описывается либо { x, z, hw, hd } (осевой), либо { a: [x1,z1], b: [x2,z2], width } (диагональный).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BRIDGE_H = 5.4;
export const BRIDGE_RAMP = 26;
export const BRIDGE_THICK = 1.1;
export const BRIDGE_BASE = 0.42;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);

// геометрия отрезка моста в плане: концы, единичный вектор оси, длина, ширина
export function bridgeSeg(b) {
  if (Array.isArray(b.a) && Array.isArray(b.b)) {
    const x1 = b.a[0], z1 = b.a[1], x2 = b.b[0], z2 = b.b[1];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz) || 1;
    return { x1, z1, x2, z2, ux: dx / len, uz: dz / len, len, width: b.width || 22 };
  }
  const alongX = b.hw >= b.hd;
  const half = alongX ? b.hw : b.hd;
  const ux = alongX ? 1 : 0, uz = alongX ? 0 : 1;
  const x1 = b.x - ux * half, z1 = b.z - uz * half;
  return {
    x1, z1, x2: b.x + ux * half, z2: b.z + uz * half, ux, uz,
    len: half * 2, width: (alongX ? b.hd : b.hw) * 2,
  };
}

export function bridgeRamp(b, seg) {
  const s = seg || bridgeSeg(b);
  return Math.min(b.ramp ?? BRIDGE_RAMP, s.len * 0.35);
}

// локальные координаты точки: t вдоль оси от конца A, off — поперёк
export function bridgeLocal(b, x, z) {
  const s = bridgeSeg(b);
  const dx = x - s.x1, dz = z - s.z1;
  return { t: dx * s.ux + dz * s.uz, off: -dx * s.uz + dz * s.ux, seg: s };
}

export function bridgeContains(b, x, z, margin = 0) {
  const { t, off, seg } = bridgeLocal(b, x, z);
  return t >= -margin && t <= seg.len + margin && Math.abs(off) <= seg.width / 2 + margin;
}

export function bridgePoint(b, t) {
  const s = bridgeSeg(b);
  const tc = clamp(t, 0, s.len);
  return { x: s.x1 + s.ux * tc, z: s.z1 + s.uz * tc };
}

// высота настила: плавные въезды-рампы с высотой дороги на концах (baseA/baseB) и плоский пролёт h
export function bridgeHeightAt(b, x, z) {
  const { t, seg } = bridgeLocal(b, x, z);
  return bridgeHeightT(b, t, seg);
}

export function bridgeHeightT(b, t, segOpt) {
  const seg = segOpt || bridgeSeg(b);
  const h = b.h ?? BRIDGE_H;
  const ramp = bridgeRamp(b, seg);
  const baseA = b.baseA ?? BRIDGE_BASE;
  const baseB = b.baseB ?? BRIDGE_BASE;
  const tc = clamp(t, 0, seg.len);
  if (tc < ramp) return baseA + (h - baseA) * smooth(tc / ramp);
  if (tc > seg.len - ramp) return baseB + (h - baseB) * smooth((seg.len - tc) / ramp);
  return h;
}

// высота настила по параметру t (без привязки к точке)
export function bridgeDeckY(b, t) {
  const seg = bridgeSeg(b);
  const sign = t < 0 ? -1 : 1;
  const at = sign < 0 ? seg.len + t : t;
  return bridgeHeightT(b, at, seg);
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

// наклонный бокс вдоль хорды между двумя точками настила (центр по Y = y - halfH)
function chordBox(ax, ay, az, bx, by, bz, width, thick, lift, color) {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const horiz = Math.hypot(dx, dz);
  const len = Math.hypot(horiz, dy) + 0.06;
  const yaw = Math.atan2(dz, dx);
  const pitch = Math.atan2(dy, horiz);
  const g = new THREE.BoxGeometry(len, thick, width);
  g.rotateZ(pitch);
  g.rotateY(-yaw);
  g.translate((ax + bx) / 2, (ay + by) / 2 + lift, (az + bz) / 2);
  return tint(g, color);
}

// станции вдоль моста: рампы разбиты чаще, плоский пролёт — шагом до 16 м
function bridgeStations(b, seg) {
  const ramp = bridgeRamp(b, seg);
  const ts = [0];
  if (ramp > 0.5) {
    for (let k = 1; k <= 4; k++) ts.push((ramp * k) / 4);
  }
  const a = ramp, z = seg.len - ramp;
  const midN = Math.max(1, Math.ceil((z - a) / 16));
  for (let k = 1; k < midN; k++) ts.push(a + ((z - a) * k) / midN);
  if (ramp > 0.5) {
    for (let k = 1; k <= 4; k++) ts.push(z + (ramp * k) / 4);
  }
  ts.push(seg.len);
  ts.sort((p, q) => p - q);
  return ts.filter((v, i) => i === 0 || v - ts[i - 1] > 0.05);
}

// геометрии моста: настил вровень с дорогой, бортики и перила на настиле, опоры строго под настилом
export function bridgeGeometries(b, opts = {}) {
  const seg = bridgeSeg(b);
  const thick = b.thick ?? BRIDGE_THICK;
  const h = b.h ?? BRIDGE_H;
  const deckCol = opts.deck ?? 0x7a828c;
  const railCol = opts.rail ?? 0xb8bec6;
  const postCol = opts.post ?? 0x9aa2ac;
  const pierCol = opts.pier ?? 0x5a626c;
  const out = [];
  const px = -seg.uz, pz = seg.ux;
  const hw = seg.width / 2;
  const ts = bridgeStations(b, seg);

  const pt = (t, side = 0) => ({
    x: seg.x1 + seg.ux * t + px * side,
    z: seg.z1 + seg.uz * t + pz * side,
    y: bridgeHeightT(b, t, seg),
  });

  // настил
  for (let i = 0; i < ts.length - 1; i++) {
    const a = pt(ts[i]), c = pt(ts[i + 1]);
    out.push(chordBox(a.x, a.y, a.z, c.x, c.y, c.z, seg.width, thick, -thick / 2, deckCol));
  }

  // перила вдоль обоих краёв — верх на высоте 1.0 над настилом, стойки строго на настиле
  for (const side of [-1, 1]) {
    const off = side * (hw - 0.28);
    for (let i = 0; i < ts.length - 1; i++) {
      const a = pt(ts[i], off), c = pt(ts[i + 1], off);
      out.push(chordBox(a.x, a.y, a.z, c.x, c.y, c.z, 0.26, 0.2, 0.92, railCol));
      out.push(chordBox(a.x, a.y, a.z, c.x, c.y, c.z, 0.12, 0.12, 0.55, postCol));
    }
    // стойки каждые ~6 м
    const postN = Math.max(2, Math.round(seg.len / 6));
    for (let k = 0; k <= postN; k++) {
      const t = (seg.len * k) / postN;
      const p = pt(t, off);
      const g = new THREE.BoxGeometry(0.16, 1.02, 0.16);
      g.translate(p.x, p.y + 0.51, p.z);
      out.push(tint(g, postCol));
    }
  }

  // опоры: от дна до низа настила, не выступают над дорогой
  const pierN = Math.max(1, Math.round(seg.len / 26));
  for (let k = 1; k < pierN; k++) {
    const t = (seg.len * k) / pierN;
    const p = pt(t);
    const yTop = bridgeHeightT(b, t, seg) - thick - 0.02;
    const yBot = -5;
    if (yTop - yBot < 0.4) continue;
    const g = new THREE.BoxGeometry(2.4, yTop - yBot, seg.width * 0.74);
    g.rotateY(-Math.atan2(seg.uz, seg.ux));
    g.translate(p.x, (yTop + yBot) / 2, p.z);
    out.push(tint(g, pierCol));
  }

  // устои на концах (только ниже настила, чтобы не торчали над дорогой)
  for (const tEnd of [0, seg.len]) {
    const p = pt(tEnd);
    const yTop = bridgeHeightT(b, tEnd, seg) - thick - 0.02;
    const yBot = -5;
    if (yTop - yBot < 0.4) continue;
    const g = new THREE.BoxGeometry(1.6, yTop - yBot, seg.width * 0.9);
    g.rotateY(-Math.atan2(seg.uz, seg.ux));
    g.translate(p.x, (yTop + yBot) / 2, p.z);
    out.push(tint(g, pierCol));
  }

  void h;
  return out;
}

export { mergeGeometries };
