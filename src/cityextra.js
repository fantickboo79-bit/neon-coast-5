// cityextra.js — аэродром «Пукичево-Аэро», военная база «Форт-Пук», мосты к ним и 3-этажная парковка
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coastTerrainGeometry, makeCoastMaterial } from './coast.js';
import { bridgeGeometries, bridgeSeg, bridgePoint, bridgeHeightAt } from './bridge.js';

const TOP = 0.42;
export const PARKING = { x: 180, z: 180, name: 'ПАРКОВКА · 3 ЭТАЖА' };

export const AERODROME = { id: 'aerodrome', name: 'АЭРОДРОМ ПУКИЧЕВО', kind: 'аэродром', x: 725, z: -420, w: 270, d: 160, top: TOP };
export const MILBASE = { id: 'milbase', name: 'ВОЕННАЯ БАЗА «ФОРТ-ПУК»', kind: 'военная база', x: -420, z: 640, w: 200, d: 160, top: TOP };

export const EXTRA_LANDMASSES = [
  {
    id: AERODROME.id, name: AERODROME.name, kind: AERODROME.kind, x: AERODROME.x, z: AERODROME.z,
    w: AERODROME.w + 24, d: AERODROME.d + 24, top: TOP, grassW: AERODROME.w, grassD: AERODROME.d,
    mapFill: '#3a4048', mapLabel: 'АЭРОДРОМ', seed: 511,
    roads: [[590, 850, -415, -395], [566, 590, -426, -414]],
  },
  {
    id: MILBASE.id, name: MILBASE.name, kind: MILBASE.kind, x: MILBASE.x, z: MILBASE.z,
    w: MILBASE.w + 24, d: MILBASE.d + 24, top: TOP, grassW: MILBASE.w, grassD: MILBASE.d,
    mapFill: '#4d5a3a', mapLabel: 'ВОЕННАЯ БАЗА', seed: 733,
    roads: [[-415, -395, 428, 640]],
  },
];

// мосты: ось, толщина, координаты центра и половинные размеры.
// baseA/baseB — высота дороги на отрицательном/положительном конце (стык вровень, без ступеньки).
export const BRIDGES = [
  { x: 511, z: -405, hw: 82, hd: 11, name: 'Мост на аэродром', baseA: 0, baseB: TOP },
  { x: -405, z: 496, hw: 11, hd: 68, name: 'Мост на военную базу', baseA: 0, baseB: TOP },
];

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
const cone = (r, h, seg, x, y, z, c, ry = 0) => {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return tint(g, c);
};
const ball = (r, x, y, z, c) => { const g = new THREE.SphereGeometry(r, 10, 8); g.translate(x, y, z); return tint(g, c); };

export function buildCityExtras(scene) {
  const group = new THREE.Group();
  group.name = 'city-extras';
  const colliders = [];
  const solid = [];
  const terrain = [];
  const glow = [];
  const signMats = [];
  const searchBeams = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.12 });
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.05,
  });

  function addSign(x, y, z, w, h, text, bg, fg, rotY = 0, sub = '') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 54;
    while (size > 20) {
      g.font = `bold ${size}px Segoe UI, Arial, sans-serif`;
      if (g.measureText(text).width < 470) break;
      size -= 3;
    }
    g.fillText(text, 256, sub ? 52 : 68);
    if (sub) { g.font = 'bold 25px Segoe UI, Arial, sans-serif'; g.fillText(sub, 256, 98); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m2 = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    signMats.push(m2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), m2);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    group.add(m);
    return m;
  }

  // ============================================================ АЭРОДРОМ
  {
    const cx = AERODROME.x, cz = AERODROME.z, w = AERODROME.w, d = AERODROME.d;
    // естественный берег аэродрома (мыс/бухта, песчаный пляж, плавный спуск к воде)
    terrain.push(coastTerrainGeometry(
      { x: cx, z: cz, w: w + 24, d: d + 24, seed: 511 },
      { top: TOP, waterY: -0.55, inner: 0x6f7d5a, sand: 0xcbb98a, seg: 104 }
    ));
    // рулёжная дорожка и перрон (асфальт)
    solid.push(box(w - 16, 0.1, 34, cx, TOP + 0.03, cz - 6, 0x4a5058));
    solid.push(box(180, 0.1, 44, cx + 34, TOP + 0.04, cz + 42, 0x565d66));
    // ВПП: полоса вдоль X
    const rw = 250, rl = 28, rz = cz - 34;
    solid.push(box(rw, 0.12, rl, cx + 10, TOP + 0.06, rz, 0x2c3138));
    // осевая разметка
    for (let k = 0; k < 24; k++) {
      solid.push(box(5.5, 0.04, 0.95, cx + 10 - rw / 2 + 12 + k * 10, TOP + 0.14, rz, 0xf2f4f0));
    }
    // пороги и номера полосы
    for (const sx of [-1, 1]) {
      const bx = cx + 10 + sx * (rw / 2 - 6);
      for (let k = -2; k <= 2; k++) solid.push(box(7, 0.04, 1.9, bx, TOP + 0.14, rz + k * 4.4, 0xf2f4f0));
    }
    solid.push(box(rw, 0.03, 0.7, cx + 10, TOP + 0.135, rz - rl / 2 + 1.6, 0xf2f4f0));
    solid.push(box(rw, 0.03, 0.7, cx + 10, TOP + 0.135, rz + rl / 2 - 1.6, 0xf2f4f0));
    // огни ВПП
    for (let k = 0; k <= 24; k++) {
      glow.push(box(0.5, 0.14, 0.5, cx + 10 - rw / 2 + k * 10.4, TOP + 0.2, rz - rl / 2 - 0.8, 0x8fdcff));
      glow.push(box(0.5, 0.14, 0.5, cx + 10 - rw / 2 + k * 10.4, TOP + 0.2, rz + rl / 2 + 0.8, 0xffc86a));
    }

    // ангар (большой, с арочной крышей)
    const hx = cx + 88, hz = cz - 52, hw = 44, hd = 34, hh = 11;
    solid.push(box(hw, hh, hd, hx, TOP + hh / 2, hz, 0x8a96a3));
    solid.push(cyl(hw / 2, hw / 2, hd, 18, hx, TOP + hh, hz, 0xa8b4c0, Math.PI / 2, 0));
    solid.push(box(hw - 6, hh - 2.2, 0.6, hx, TOP + (hh - 2.2) / 2, hz + hd / 2 + 0.1, 0x2c323a));
    for (let k = -3; k <= 3; k++) solid.push(box(0.35, hh - 2.4, 0.2, hx + k * 5.6, TOP + (hh - 2.2) / 2, hz + hd / 2 + 0.45, 0x5a6672));
    glow.push(box(12, 1.4, 0.3, hx, TOP + hh - 1.2, hz + hd / 2 + 0.5, 0xffe2a6));
    addSign(hx, TOP + hh + 4.2, hz + hd / 2 + 0.6, 26, 4.2, 'АЭРОДРОМ ПУКИЧЕВО', '#16324f', '#fff2c8', 0, 'ВЗЛЁТ · ПОСАДКА · АНГАР №1');
    colliders.push({ minX: hx - hw / 2, maxX: hx + hw / 2, minZ: hz - hd / 2, maxZ: hz + hd / 2, top: TOP + hh + hw / 2, minY: TOP - 0.3 });

    // второй ангар поменьше
    const h2x = cx + 126, h2z = cz - 48;
    solid.push(box(26, 8, 26, h2x, TOP + 4, h2z, 0x7a8794));
    solid.push(cyl(13, 13, 26, 14, h2x, TOP + 8, h2z, 0x95a2b0, Math.PI / 2, 0));
    solid.push(box(16, 5.4, 0.4, h2x, TOP + 2.7, h2z + 13.1, 0x2c323a));
    colliders.push({ minX: h2x - 13, maxX: h2x + 13, minZ: h2z - 13, maxZ: h2z + 13, top: TOP + 21, minY: TOP - 0.3 });

    // диспетчерская вышка
    const tx = cx - 118, tz = cz - 54;
    solid.push(cyl(2.4, 3.0, 20, 10, tx, TOP + 10, tz, 0xd8dde2));
    solid.push(cyl(4.6, 3.6, 4.2, 12, tx, TOP + 22.2, tz, 0x2c3e52));
    glow.push(cyl(4.7, 4.7, 2.4, 12, tx, TOP + 22.4, tz, 0x9fe2ff));
    solid.push(cone(5.2, 2.2, 12, tx, TOP + 25.4, tz, 0xc83a2e));
    solid.push(cyl(0.14, 0.14, 5.5, 5, tx, TOP + 29, tz, 0x9aa2ac));
    glow.push(ball(0.36, tx, TOP + 32, tz, 0xff3a2a));
    colliders.push({ minX: tx - 3, maxX: tx + 3, minZ: tz - 3, maxZ: tz + 3, top: TOP + 22, minY: TOP - 0.3 });

    // топливные баки и вышка с прожекторами
    for (const [ox, oz] of [[-70, 58], [-58, 58], [-46, 58]]) {
      solid.push(cyl(3.8, 3.8, 6.4, 14, cx + ox, TOP + 3.2, cz + oz, 0xe9e6da));
      solid.push(cyl(3.85, 3.85, 0.9, 14, cx + ox, TOP + 4.8, cz + oz, 0xc83a2e));
      solid.push(cone(3.9, 1.2, 14, cx + ox, TOP + 7.0, cz + oz, 0xb8b4a8));
      colliders.push({ minX: cx + ox - 3.8, maxX: cx + ox + 3.8, minZ: cz + oz - 3.8, maxZ: cz + oz + 3.8, top: TOP + 7.6, minY: TOP - 0.3 });
    }
    // вертолётная площадка
    solid.push(cyl(8, 8, 0.08, 22, cx + 40, TOP + 0.08, cz + 52, 0x2f3a34));
    solid.push(box(8, 0.04, 1.2, cx + 40, TOP + 0.14, cz + 52, 0xf2f4f0));
    solid.push(box(1.2, 0.04, 8, cx + 32, TOP + 0.14, cz + 52, 0xf2f4f0));
    solid.push(box(1.2, 0.04, 8, cx + 48, TOP + 0.14, cz + 52, 0xf2f4f0));
    solid.push(box(1.2, 0.04, 5, cx + 40, TOP + 0.14, cz + 52, 0xf2f4f0));
    // колонка-заправка
    for (const ox of [-16, -6]) {
      solid.push(box(3, 3.4, 2.2, cx + ox, TOP + 1.7, cz + 62, 0xe8e2d2));
      glow.push(box(2.2, 0.9, 0.16, cx + ox, TOP + 2.6, cz + 63.15, 0xffd27a));
      solid.push(box(4, 0.3, 4, cx + ox, TOP + 3.55, cz + 62, 0xc83a2e));
    }
    // прожекторные мачты по краю ВПП
    for (const [ox, oz] of [[-120, 6], [0, 6], [120, 6], [-120, -74], [120, -74]]) {
      solid.push(cyl(0.22, 0.34, 16, 6, cx + ox, TOP + 8, cz + oz, 0x7a828c));
      glow.push(box(2.4, 0.7, 0.8, cx + ox, TOP + 16.2, cz + oz + 0.3, 0xfff2c8));
    }
    // указатель
    addSign(cx - 96, TOP + 5.8, cz - 78, 20, 3.4, 'ВПП 09/27', '#1f4a2a', '#ffffff', 0, 'ДЛИНА 1200 М · ПУПКИНСКИЙ АЭРОКЛУБ');
    solid.push(cyl(0.2, 0.26, 4.2, 6, cx - 104, TOP + 2.1, cz - 78, 0x4a5058));
    solid.push(cyl(0.2, 0.26, 4.2, 6, cx - 88, TOP + 2.1, cz - 78, 0x4a5058));
  }

  // ============================================================ ВОЕННАЯ БАЗА
  {
    const cx = MILBASE.x, cz = MILBASE.z, w = MILBASE.w, d = MILBASE.d;
    terrain.push(coastTerrainGeometry(
      { x: cx, z: cz, w: w + 24, d: d + 24, seed: 733 },
      { top: TOP, waterY: -0.55, inner: 0x55603a, sand: 0xb8a878, seg: 96 }
    ));
    // плац (бетон)
    solid.push(box(86, 0.1, 60, cx + 6, TOP + 0.04, cz + 30, 0x7a8088));
    solid.push(box(70, 0.08, 44, cx - 12, TOP + 0.05, cz - 14, 0x6a7078));
    // периметр: бетонный забор (проём на севере для въезда с моста)
    const wallC = 0x9a9f92;
    const wallH = 3.2;
    for (const sx of [-1, 1]) solid.push(box(3, wallH, d, cx + sx * (w / 2), TOP + wallH / 2, cz, wallC));
    solid.push(box(w, wallH, 3, cx, TOP + wallH / 2, cz + d / 2, wallC));
    solid.push(box(w / 2 - 14, wallH, 3, cx - w / 4 - 7, TOP + wallH / 2, cz - d / 2, wallC));
    solid.push(box(w / 2 - 14, wallH, 3, cx + w / 4 + 7, TOP + wallH / 2, cz - d / 2, wallC));
    // колючая проволока
    for (const sx of [-1, 1]) solid.push(box(0.2, 0.2, d, cx + sx * (w / 2), TOP + wallH + 0.5, cz, 0x4a4f44));
    solid.push(box(w, 0.2, 0.2, cx, TOP + wallH + 0.5, cz + d / 2, 0x4a4f44));
    // контрольно-пропускной пункт у въезда (север)
    for (const sx of [-7, 7]) {
      solid.push(box(3.4, 4.6, 3.4, cx + sx, TOP + 2.3, cz - d / 2, 0x7c8474));
      colliders.push({ minX: cx + sx - 1.7, maxX: cx + sx + 1.7, minZ: cz - d / 2 - 1.7, maxZ: cz - d / 2 + 1.7, top: TOP + 4.6, minY: TOP - 0.3 });
    }
    solid.push(box(18, 1.0, 2.2, cx, TOP + 5.6, cz - d / 2, 0x4d5a3a));
    addSign(cx, TOP + 5.6, cz - d / 2 - 1.3, 15, 1.5, 'КПП · ВОЕННАЯ БАЗА', '#3d472a', '#ffe9a8', 0);
    // шлагбаум
    solid.push(cyl(0.18, 0.24, 2.2, 6, cx + 6, TOP + 1.1, cz - d / 2 + 2.5, 0x4a4f44));
    solid.push(box(13, 0.22, 0.22, cx - 0.3, TOP + 2.0, cz - d / 2 + 2.5, 0xe8e2d2));
    for (let k = -2; k <= 2; k++) solid.push(box(0.9, 0.24, 0.26, cx - 0.3 + k * 2.2, TOP + 2.0, cz - d / 2 + 2.5, 0xc83a2e));

    // казармы (две длинные)
    for (const [bx, bz] of [[cx - 46, cz + 34], [cx + 52, cz + 38]]) {
      solid.push(box(44, 7.5, 16, bx, TOP + 3.75, bz, 0x6f7a5a));
      solid.push(box(46, 0.6, 18, bx, TOP + 7.7, bz, 0x4d5a3a));
      solid.push(box(48, 0.3, 20, bx, TOP + 8.1, bz, 0x5d6a44));
      for (let k = -4; k <= 4; k++) {
        glow.push(box(2.4, 1.5, 0.2, bx + k * 4.6, TOP + 4.8, bz - 8.06, 0x9fd8ff));
        glow.push(box(2.4, 1.5, 0.2, bx + k * 4.6, TOP + 4.8, bz + 8.06, 0x9fd8ff));
      }
      solid.push(box(3.2, 4.2, 0.4, bx, TOP + 2.1, bz - 8.15, 0x3a4030));
      colliders.push({ minX: bx - 22, maxX: bx + 22, minZ: bz - 8, maxZ: bz + 8, top: TOP + 8.2, minY: TOP - 0.3 });
    }
    // штаб с радиолокационной антенной
    const hx = cx - 34, hz = cz - 44;
    solid.push(box(26, 9.5, 18, hx, TOP + 4.75, hz, 0x7c8a6a));
    solid.push(box(28, 0.7, 20, hx, TOP + 9.8, hz, 0x4d5a3a));
    for (const sxp of [-1, 1]) for (let k = -2; k <= 2; k++) glow.push(box(2.0, 1.4, 0.2, hx + k * 4.4, TOP + 5.6, hz + 9.06 * sxp, 0xbfe4ff));
    solid.push(cyl(2.4, 3.2, 2.2, 10, hx + 8, TOP + 11.2, hz, 0x5a6650));
    // тарелка радара
    const dish = new THREE.Mesh(new THREE.SphereGeometry(3.0, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
    dish.position.set(hx + 8, TOP + 13.4, hz);
    dish.rotation.x = -1.0;
    dish.rotation.y = 0.6;
    dish.castShadow = true;
    group.add(dish);
    solid.push(cyl(0.3, 0.3, 12, 6, hx - 10, TOP + 15.5, hz - 6, 0x9aa2ac));
    glow.push(ball(0.42, hx - 10, TOP + 21.8, hz - 6, 0xff3a2a));
    addSign(hx, TOP + 12.2, hz + 9.3, 18, 2.4, 'ШТАБ · ФОРТ-ПУК', '#3d472a', '#ffd24a', 0);
    colliders.push({ minX: hx - 13, maxX: hx + 13, minZ: hz - 9, maxZ: hz + 9, top: TOP + 10.5, minY: TOP - 0.3 });

    // вышка наблюдения
    const wx = cx + 74, wz = cz - 42;
    for (const [ox, oz] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) {
      solid.push(box(0.45, 13, 0.45, wx + ox, TOP + 6.5, wz + oz, 0x4d5a3a));
    }
    solid.push(box(6.5, 3.2, 6.5, wx, TOP + 14.6, wz, 0x5d6a44));
    solid.push(box(7.4, 0.4, 7.4, wx, TOP + 16.4, wz, 0x3d472a));
    glow.push(box(5.2, 1.3, 0.2, wx, TOP + 14.9, wz - 3.3, 0xffe2a6));
    solid.push(cone(4.6, 2.2, 4, wx, TOP + 17.7, wz, 0x3d472a, Math.PI / 4));
    colliders.push({ minX: wx - 2.6, maxX: wx + 2.6, minZ: wz - 2.6, maxZ: wz + 2.6, top: TOP + 13, minY: TOP - 0.3 });

    // склад боеприпасов (бетонные бункеры)
    for (const ox of [-82, -72]) {
      const bx = cx + ox, bz = cz - 26;
      solid.push(box(8, 4.2, 12, bx, TOP + 2.1, bz, 0x8a9084));
      solid.push(box(9, 0.7, 13, bx, TOP + 4.4, bz, 0x6f766a));
      solid.push(box(2.6, 3.0, 0.3, bx, TOP + 1.5, bz + 6.05, 0x3d472a));
      colliders.push({ minX: bx - 4, maxX: bx + 4, minZ: bz - 6, maxZ: bz + 6, top: TOP + 5, minY: TOP - 0.3 });
    }
    // флагшток с флагом
    solid.push(cyl(0.16, 0.22, 13, 6, cx + 6, TOP + 6.5, cz + 30, 0xb0b6bc));
    solid.push(box(4.8, 3.0, 0.08, cx + 8.5, TOP + 11.4, cz + 30, 0xd8423a));
    solid.push(box(4.8, 1.0, 0.09, cx + 8.5, TOP + 10.4, cz + 30, 0x2a5aa8));
    // вертолётная площадка на базе
    solid.push(cyl(9, 9, 0.1, 22, cx + 52, TOP + 0.08, cz - 40, 0x3f4a36));
    solid.push(box(10, 0.05, 1.4, cx + 52, TOP + 0.15, cz - 40, 0xffe9a8));
    solid.push(box(1.4, 0.05, 10, cx + 43, TOP + 0.15, cz - 40, 0xffe9a8));
    solid.push(box(1.4, 0.05, 10, cx + 61, TOP + 0.15, cz - 40, 0xffe9a8));
    solid.push(box(1.4, 0.05, 6, cx + 52, TOP + 0.15, cz - 40, 0xffe9a8));
    // мешки с песком у КПП
    for (const [ox, oz] of [[-12, 8], [-12, 10], [-10, 12], [12, 8], [12, 10]]) {
      solid.push(box(3.2, 1.1, 1.6, cx + ox, TOP + 0.55, cz - d / 2 + oz, 0xb8a878));
    }
    // прожекторы: только яркие головы без аддитивных конусов
    for (const [ox, oz] of [[-92, -70], [92, -70], [-92, 68], [92, 68]]) {
      solid.push(cyl(0.24, 0.36, 15, 6, cx + ox, TOP + 7.5, cz + oz, 0x5a6650));
      glow.push(box(2.4, 0.8, 1.0, cx + ox, TOP + 15.3, cz + oz, 0xfff2c8));
    }
  }

  // ============================================================ МОСТЫ (bridge.js: настил вровень с дорогой, перила и опоры под настилом)
  {
    for (const b of BRIDGES) {
      for (const g of bridgeGeometries(b, { deck: 0x7a828c, rail: 0xb8bec6, post: 0x9aa2ac, pier: 0x5a626c })) {
        solid.push(g);
      }
    }
  }

  // фонари: только тёплые головы и мягкие пятна света на асфальте (без конусов и SpotLight)
  const poolMat = new THREE.MeshBasicMaterial({ color: 0xffd489, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const poolGeo = new THREE.CircleGeometry(3.0, 18);
  const lampPole = new THREE.CylinderGeometry(0.08, 0.11, 8.4, 6);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.7, metalness: 0.4 });
  const lampBulb = new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false });
  const bulbGeo = new THREE.BoxGeometry(0.5, 0.18, 0.5);
  const addLamp = (x, z, y = TOP) => {
    if (typeof x !== 'number' || typeof z !== 'number') return;
    const pole = new THREE.Mesh(lampPole, lampM);
    pole.position.set(x, y + 4.2, z);
    group.add(pole);
    const bulb = new THREE.Mesh(bulbGeo, lampBulb);
    bulb.position.set(x, y + 8.5, z);
    group.add(bulb);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x, y + 0.045, z);
    group.add(pool);
  };
  for (let i = 0; i <= 9; i++) for (let j = 0; j <= 9; j++) {
    const x = -405 + i * 90, z = -405 + j * 90;
    if (x === -420 || z === 640) continue;
    addLamp(x + 28, z + 28);
  }
  for (const b of BRIDGES) {
    const seg = bridgeSeg(b);
    for (let t = 10; t <= seg.len - 10; t += 26) {
      const p = bridgePoint(b, t);
      const y = bridgeHeightAt(b, p.x, p.z);
      for (const side of [-1, 1]) {
        const off = side * (seg.width / 2 - 0.7);
        const lx = p.x + (-seg.uz) * off, lz = p.z + seg.ux * off;
        const pole = new THREE.Mesh(lampPole, lampM);
        pole.position.set(lx, y + 4.2, lz);
        group.add(pole);
        const bulb = new THREE.Mesh(bulbGeo, lampBulb);
        bulb.position.set(lx, y + 8.5, lz);
        group.add(bulb);
      }
    }
  }
  // ============================================================ ПАРКОВКА · 3 ЭТАЖА (квартал 180,180)
  {
    const px = PARKING.x, pz = PARKING.z;
    const gw = 58, gd = 42, lvl = 3.5, slabT = 0.36;
    const base = TOP;
    // плиты перекрытий: 1-й этаж (пол), 2-й, 3-й и кровля
    for (let k = 0; k <= 3; k++) {
      const y = base + k * lvl;
      solid.push(box(gw + 1.6, slabT, gd + 1.6, px, y - (k === 0 ? 0.1 : slabT / 2), pz, k === 3 ? 0x565c66 : 0x8a9099));
      // разметка парковочных мест на каждом этаже
      for (let m = -3; m <= 3; m++) {
        const mx = px + m * 7.6;
        solid.push(box(0.18, 0.03, 5.4, mx, y + 0.02, pz - gd / 2 + 3.4, 0xe8e2c8));
        solid.push(box(0.18, 0.03, 5.4, mx, y + 0.02, pz + gd / 2 - 3.4, 0xe8e2c8));
      }
    }
    // колонны: сетка 6 x 4
    for (let k = 0; k < 3; k++) {
      const y0 = base + k * lvl, y1 = base + (k + 1) * lvl;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const cx = px - gw / 2 + 1.5 + (i * (gw - 3)) / 5;
        const cz = pz - gd / 2 + 1.5 + (j * (gd - 3)) / 3;
        solid.push(box(0.62, y1 - y0, 0.62, cx, (y0 + y1) / 2, cz, 0x9aa0a8));
      }
    }
    // парапеты по краям этажей (на 1-м этаже — с въездом с юга)
    for (let k = 1; k <= 3; k++) {
      const y = base + k * lvl;
      const h = 1.05;
      solid.push(box(gw + 1.6, h, 0.4, px, y + h / 2, pz - gd / 2 - 0.6, 0xc8ccd2));
      if (k > 1) solid.push(box(gw + 1.6, h, 0.4, px, y + h / 2, pz + gd / 2 + 0.6, 0xc8ccd2));
      else {
        solid.push(box((gw + 1.6) / 2 - 7, h, 0.4, px - (gw + 1.6) / 4 - 3.5, y + h / 2, pz + gd / 2 + 0.6, 0xc8ccd2));
        solid.push(box((gw + 1.6) / 2 - 7, h, 0.4, px + (gw + 1.6) / 4 + 3.5, y + h / 2, pz + gd / 2 + 0.6, 0xc8ccd2));
      }
      // восточный парапет с проёмами под рампы (чтобы съезжать с этажа на рампу и заезжать обратно)
      const ex = px + gw / 2 + 0.6;
      const seg = (z0, z1) => {
        if (z1 - z0 < 0.6) return;
        solid.push(box(0.4, h, z1 - z0, ex, y + h / 2, pz + (z0 + z1) / 2, 0xc8ccd2));
      };
      if (k === 1) {
        // проём под верх рампы 0 (z = pz-3 .. pz+4)
        seg(-gd / 2 - 0.8, -3.2);
        seg(4.2, gd / 2 + 0.8);
      } else if (k === 2) {
        // проёмы под низ рампы 0 (pz+12 .. pz+19) и верх рампы 1 (pz-19 .. pz-12)
        seg(-gd / 2 - 0.8, -19.2);
        seg(-11.8, 11.8);
        seg(19.2, gd / 2 + 0.8);
      } else {
        // проёмы под низ рампы 1 (pz-1 .. pz+6) и верх рампы 2 (pz-3 .. pz+4)
        seg(-gd / 2 - 0.8, -3.2);
        seg(6.2, gd / 2 + 0.8);
      }
    }
    // въездные рампы между этажами: примыкают к восточному краю плит (px+29.8), верх у северного края
    for (let k = 0; k < 3; k++) {
      const rx = px + gw / 2 + 4.3;
      const y0 = base - 0.17 + k * lvl, y1 = y0 + lvl;
      const drop = y1 - y0, run = 22;
      const ang = Math.atan2(drop, run);
      const rampLen = Math.hypot(run, drop);
      const zc = pz + (k === 1 ? -8 : 8);
      const g = new THREE.BoxGeometry(7, 0.4, rampLen);
      g.rotateX(ang);
      g.translate(rx, (y0 + y1) / 2, zc);
      solid.push(tint(g, 0x7c828c));
      for (const s of [-1, 1]) {
        const g2 = new THREE.BoxGeometry(0.35, 1.0, rampLen);
        g2.rotateX(ang);
        g2.translate(rx + s * 3.4, (y0 + y1) / 2 + 0.7, zc);
        solid.push(tint(g2, 0xd8dce2));
      }
    }
    // лифтовой/лестничный короб у северо-западного угла
    const cxs = px - gw / 2 + 5.5, czs = pz - gd / 2 + 5.5;
    solid.push(box(7, lvl * 3 + 1.2, 7, cxs, base + (lvl * 3 + 1.2) / 2, czs, 0xb4b0a6));
    glow.push(box(1.4, 2.2, 0.14, cxs, base + 1.3, czs + 3.56, 0x9fe8ff));
    // вывеска и ночная подсветка
    addSign(px, base + lvl * 3 + 3.4, pz + gd / 2 + 0.7, 26, 3.4, 'ПАРКОВКА · 3 ЭТАЖА', '#10202c', '#7fe8ff', 0, 'АВТО · МОТО · КВАДРО · 24/7');
    for (const s of [-1, 1]) {
      solid.push(cyl(0.16, 0.2, 6.2, 6, px + s * (gw / 2 - 1), base + lvl * 3 + 3.1, pz + gd / 2 - 1, 0x30343c));
    }
    glow.push(box(gw + 1.6, 0.16, 0.3, px, base + lvl * 3 + 0.25, pz + gd / 2 + 0.7, 0x4fe0ff));
    glow.push(box(gw + 1.6, 0.16, 0.3, px, base + lvl * 3 + 0.25, pz - gd / 2 - 0.7, 0x4fe0ff));
    // тёплые лампы на перекрытиях
    for (let k = 0; k <= 3; k++) {
      const y = base + k * lvl;
      for (let i = -2; i <= 2; i++) {
        glow.push(box(1.6, 0.12, 0.3, px + i * 11, y - (k === 0 ? 0.02 : slabT + 0.08), pz, 0xffe2a8));
      }
    }
    // коллайдеры: короб лифта + 4 угловые опоры + внешние стены рамп
    colliders.push({ minX: cxs - 3.5, maxX: cxs + 3.5, minZ: czs - 3.5, maxZ: czs + 3.5, top: base + lvl * 3 + 1.2, minY: base });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = px + sx * (gw / 2 - 0.2), cz = pz + sz * (gd / 2 - 0.2);
      colliders.push({ minX: cx - 0.9, maxX: cx + 0.9, minZ: cz - 0.9, maxZ: cz + 0.9, top: base + lvl * 3 + 1.05, minY: base });
    }
    // парковочные барьеры (шлагбаум) на въезде
    for (const s of [-1, 1]) {
      const bx = px + s * 6.6, bz = pz + gd / 2 + 1.2;
      solid.push(box(0.5, 1.1, 0.5, bx, base + 0.55, bz, 0xf2c230));
      if (s < 0) {
        const g = new THREE.BoxGeometry(0.18, 0.18, 11);
        g.rotateX(0.9);
        g.translate(bx + 5.6, base + 1.4, bz);
        solid.push(tint(g, 0xe84a4a));
      }
    }
  }

  // объединённые меши строятся после парковки, чтобы плиты, рампы и парапеты вошли в сцену
  const mesh = new THREE.Mesh(mergeGeometries(solid, false), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (terrain.length) {
    const tm = new THREE.Mesh(mergeGeometries(terrain, false), makeCoastMaterial());
    tm.name = 'extra-coast';
    tm.receiveShadow = true;
    group.add(tm);
  }
  if (glow.length) {
    const gm = new THREE.Mesh(mergeGeometries(glow, false), glowMat);
    group.add(gm);
  }
  scene.add(group);

  return {
    group,
    colliders,
    landmasses: EXTRA_LANDMASSES,
    bridges: BRIDGES,
    setNight(night) {
      glowMat.emissiveIntensity = 0.45 + night * 2.0;
      for (const m of signMats) m.emissiveIntensity = 0.42 + night * 0.55;
    },
    update(dt) {
      void dt;
    },
  };
}
