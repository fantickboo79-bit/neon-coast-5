// settlements.js — три деревни за городом: Пупкино (космодром), Ляпиково (село ляпиков), Подмышкино (самая бедная деревня)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coastTerrainGeometry, makeCoastMaterial } from './coast.js';

export const SETTLEMENTS = [
  {
    id: 'pupkino', name: 'ПУПКИНО', kind: 'космодром', x: -760, z: 560, w: 214, d: 184, top: 0.42,
    seed: 101, houses: 8, specials: ['tower', 'shop', 'rocket'], grass: 0x5c8a3e, roof: 0x7a3a2a,
    sub: 'КОСМОДРОМ · ДОРОГА НА МАРС',
    poi: { rocket: { lx: 54, lz: 44 } },
    docks: [{ x: -760, z: 669, axis: 'z', len: 34, w: 9 }],
  },
  {
    id: 'lyapikovo', name: 'ЛЯПИКОВО', kind: 'село', x: 800, z: 470, w: 224, d: 192, top: 0.42,
    seed: 202, houses: 10, specials: ['blob', 'mill'], grass: 0x6a8f3c, roof: 0x5a3a2e,
    sub: 'СЕЛО ЛЯПИКОВ · ЛЮДИ-ЛЯПИКИ',
    poi: { blob: { lx: 22, lz: 18 } },
    docks: [{ x: 929, z: 470, axis: 'x', len: 34, w: 9 }],
  },
  {
    id: 'podmyshkino', name: 'ПОДМЫШКИНО', kind: 'деревня', x: 60, z: -800, w: 232, d: 184, top: 0.42,
    seed: 303, houses: 9, specials: ['shacks', 'well'], grass: 0x77883c, roof: 0x6d3a28,
    style: 'poor', sub: 'САМАЯ БЕДНАЯ ДЕРЕВНЯ',
    poi: { kids: { lx: 0, lz: 4 }, boss: { lx: -20, lz: 24 } },
    docks: [{ x: 60, z: -909, axis: 'z', len: 34, w: 9 }],
  },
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

function box(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return tint(g, color);
}

function cone(r, h, seg, x, y, z, color, rotY = 0) {
  const g = new THREE.ConeGeometry(r, h, seg);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return tint(g, color);
}

function cyl(rt, rb, h, seg, x, y, z, color, rx = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, color);
}

function ball(r, x, y, z, color, sx = 1, sy = 1, sz = 1) {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return tint(g, color);
}

const WOODS = [0x8a5a34, 0x9a6a3e, 0x7a4e2c, 0xa87848, 0x8f6238, 0xb08656];
const POOR_WOODS = [0x5d4a38, 0x54483c, 0x6a5540, 0x4c443c, 0x605548];
const ROOFS = [0x8c3b2a, 0x6d3a2a, 0x3f6b7a, 0x7a5a2e, 0x9a4632, 0x4a5a4a];
const POOR_ROOFS = [0x4a4440, 0x5a4038, 0x3f4640, 0x51483f];

export function buildSettlements(scene) {
  const group = new THREE.Group();
  group.name = 'settlements';
  const colliders = [];
  const updaters = [];
  const signMats = [];
  const solid = [];
  const terrain = [];
  const glow = [];
  const signs = [];
  const pois = {};

  const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.04 });
  const glowMat = new THREE.MeshStandardMaterial({
    vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.45, metalness: 0.05,
  });
  // Для ракеты — отдельные материалы с эмиссией, чтобы её было видно и ночью
  const rocketBodyMat = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.35, metalness: 0.55 });
  const rocketRedMat = new THREE.MeshStandardMaterial({ color: 0xd83a2e, roughness: 0.45, metalness: 0.35 });
  const rocketDarkMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.55, metalness: 0.6 });
  const rocketGlowMat = new THREE.MeshBasicMaterial({ color: 0x7fe6ff, toneMapped: false });

  function addSign(x, y, z, w, h, text, bg, fg, rotY = 0, sub = '') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = 'rgba(30,20,10,.45)'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 54;
    while (size > 22) {
      g.font = `bold ${size}px Segoe UI, Arial, sans-serif`;
      if (g.measureText(text).width < 470) break;
      size -= 3;
    }
    g.fillText(text, 256, sub ? 52 : 68);
    if (sub) { g.font = 'bold 26px Segoe UI, Arial, sans-serif'; g.fillText(sub, 256, 98); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    signMats.push(mat);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.28), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = false;
    group.add(m);
    signs.push(m);
    return m;
  }

  function addTree(x, y, z, rng, kind = 'birch') {
    if (kind === 'dead') {
      // сухое кривое дерево для самой бедной деревни
      solid.push(cyl(0.1, 0.22, 3.4, 5, x, y + 1.7, z, 0x4a3c30));
      solid.push(cyl(0.05, 0.1, 1.8, 5, x + 0.5, y + 3.0, z, 0x4a3c30, 0, 0.6));
      solid.push(cyl(0.04, 0.08, 1.4, 5, x - 0.45, y + 3.3, z + 0.2, 0x4a3c30, 0, -0.7));
      return;
    }
    if (kind === 'spruce') {
      solid.push(cyl(0.18, 0.26, 2.2, 6, x, y + 1.1, z, 0x5a4028));
      solid.push(cone(1.9, 3.0, 7, x, y + 3.2, z, 0x2f6a3a));
      solid.push(cone(1.45, 2.6, 7, x, y + 4.8, z, 0x357a42));
      solid.push(cone(0.95, 2.2, 7, x, y + 6.2, z, 0x3d8848));
    } else {
      const th = 3.0 + rng() * 1.8;
      solid.push(cyl(0.15, 0.24, th, 6, x, y + th / 2, z, 0xe8e2d6));
      for (let k = 0; k < 3; k++) {
        solid.push(box(0.06, 0.06, 0.06, x + (rng() - 0.5) * 0.3, y + th * (0.35 + k * 0.2), z + 0.17, 0x2a2420));
      }
      const crown = new THREE.IcosahedronGeometry(1.5 + rng() * 0.9, 0);
      crown.scale(1, 0.9, 1);
      crown.translate(x, y + th + 0.7, z);
      solid.push(tint(crown, rng() > 0.5 ? 0x5a9a3c : 0x6fa844));
    }
  }

  function lampPost(lx, lz, s, rng) {
    const y = s.top;
    const poor = s.style === 'poor';
    const h = (poor ? 3.6 : 4.6) + rng() * 0.6;
    solid.push(cyl(0.11, 0.16, h, 6, lx, y + h / 2, lz, poor ? 0x3a2e22 : 0x4a3826));
    if (poor) {
      // лампочка на проводе, почти без света
      solid.push(cyl(0.03, 0.03, 0.7, 5, lx + 0.35, y + h - 0.1, lz, 0x2a2420, 0, 1.1));
      glow.push(ball(0.16, lx + 0.7, y + h - 0.28, lz, 0xffd890));
    } else {
      solid.push(box(0.9, 0.1, 0.1, lx + 0.35, y + h - 0.15, lz, 0x4a3826));
      glow.push(box(0.5, 0.32, 0.5, lx + 0.7, y + h - 0.38, lz, 0xffe2a6));
    }
  }

  function house(s, rng, x, z, idx) {
    const top = s.top;
    const poor = s.style === 'poor';
    const w = (poor ? 6.4 : 9.4) + rng() * (poor ? 2.0 : 3.2);
    const d = (poor ? 5.8 : 8.2) + rng() * (poor ? 1.8 : 2.6);
    const wallH = (poor ? 2.3 : 3.2) + rng() * (poor ? 0.7 : 1.2);
    const roofH = (poor ? 1.5 : 2.2) + rng() * 0.9;
    const wood = poor ? POOR_WOODS[Math.floor(rng() * POOR_WOODS.length)] : WOODS[Math.floor(rng() * WOODS.length)];
    const roofC = poor ? POOR_ROOFS[Math.floor(rng() * POOR_ROOFS.length)] : ROOFS[Math.floor(rng() * ROOFS.length)];
    const tilt = poor ? (rng() - 0.5) * 0.08 : 0;
    solid.push(box(w + 0.5, 0.5, d + 0.5, x, top + 0.25, z, poor ? 0x4a453f : 0x6b6560));
    solid.push(box(w, wallH, d, x, top + 0.5 + wallH / 2, z, wood));
    // наклонные брёвна у бедных хат
    if (poor) {
      solid.push(box(w + 0.1, 0.1, d + 0.1, x, top + 0.5 + wallH + 0.02, z, 0x2e261e));
      solid.push(box(0.5, 1.2, 0.05, x + (rng() > 0.5 ? 1 : -1) * w * 0.2, top + 0.9, z + d / 2 + 0.03, 0x3a2e24));
    } else {
      for (let k = 1; k <= 3; k++) {
        const y = top + 0.5 + (wallH * k) / 4;
        solid.push(box(w + 0.08, 0.1, d + 0.08, x, y, z, 0x3a2514));
      }
    }
    // крыша-шатёр с свесом
    solid.push(cone(Math.max(w, d) * 0.78 + 0.5, roofH, 4, x, top + 0.5 + wallH + roofH / 2 - 0.05, z, roofC, Math.PI / 4 + tilt));
    solid.push(box(0.6, 1.7, 0.6, x + w * 0.23, top + 0.5 + wallH + roofH * 0.62, z - d * 0.14, poor ? 0x3e3832 : 0x8a4a3a));
    solid.push(box(0.78, 0.18, 0.78, x + w * 0.23, top + 0.5 + wallH + roofH * 0.62 + 0.85, z - d * 0.14, poor ? 0x2a2622 : 0x4a3a34));
    // окна: в бедной деревне почти не горят
    const wy = top + 0.5 + wallH * 0.56;
    const lit = poor ? rng() > 0.72 : rng() > 0.35;
    const warm = poor ? 0xd9a860 : (lit && rng() > 0.5 ? 0xffd27a : 0xbfe4ff);
    for (const sx of [-1, 1]) {
      if (poor && sx > 0 && rng() > 0.5) {
        // заколоченное окно
        solid.push(box(0.85, 0.95, 0.14, x + sx * w * 0.27, wy, z + d / 2 + 0.01, 0x35291e));
        solid.push(box(1.0, 0.14, 0.06, x + sx * w * 0.27, wy + 0.15, z + d / 2 + 0.09, 0x4a3826));
        continue;
      }
      if (lit) glow.push(box(0.78, 0.92, 0.14, x + sx * w * 0.27, wy, z + d / 2 + 0.01, warm));
      else solid.push(box(0.78, 0.92, 0.14, x + sx * w * 0.27, wy, z + d / 2 + 0.01, 0x20303e));
      if (!poor) {
        solid.push(box(0.78, 0.92, 0.14, x + sx * w * 0.27, wy, z - d / 2 - 0.01, 0x20303e));
        solid.push(box(1.02, 0.12, 0.16, x + sx * w * 0.27, wy + 0.56, z + d / 2 + 0.02, 0xf2ead8));
        solid.push(box(1.02, 0.12, 0.16, x + sx * w * 0.27, wy - 0.56, z + d / 2 + 0.02, 0xf2ead8));
      } else {
        solid.push(box(1.0, 0.12, 0.16, x + sx * w * 0.27, wy + 0.56, z + d / 2 + 0.02, 0x5d4a38));
      }
    }
    // дверь + крыльцо
    const doorX = x + (rng() > 0.5 ? -1 : 1) * w * 0.02;
    solid.push(box(0.95, 1.95, 0.16, doorX, top + 0.5 + 0.98, z + d / 2 + 0.02, poor ? 0x3a2c20 : 0x4a2c16));
    if (poor) {
      // дырявый навес вместо крыльца
      solid.push(box(1.6, 0.08, 1.2, doorX, top + 2.6, z + d / 2 + 0.55, 0x4a4036));
      solid.push(cyl(0.05, 0.05, 2.4, 5, doorX + 0.75, top + 1.4, z + d / 2 + 1.1, 0x3a3028));
    } else {
      solid.push(box(1.3, 0.22, 0.9, doorX, top + 0.3, z + d / 2 + 0.45, 0x7a5a38));
    }
    // двор: покосившийся забор
    if (rng() > 0.35) {
      const fw = w + 7, fd = d + 7, fy = top + 0.55;
      const fc = poor ? 0x5a4a38 : 0x8a6a44;
      solid.push(box(fw, 0.1, 0.12, x, fy, z + fd / 2, fc));
      solid.push(box(0.12, 0.1, fd, x - fw / 2, fy, z, fc));
      solid.push(box(0.12, 0.1, fd, x + fw / 2, fy, z, fc));
      for (let k = -3; k <= 3; k++) {
        if (k === 0) continue;
        const lean = poor ? (rng() - 0.5) * 0.25 : 0;
        solid.push(box(0.12, 1.1, 0.12, x + (fw / 7) * k + lean, top + 0.75, z + fd / 2, poor ? 0x4a3c2e : 0x6d5236));
        solid.push(box(0.12, 1.1, 0.12, x - fw / 2, top + 0.75, z + (fd / 7) * k, poor ? 0x4a3c2e : 0x6d5236));
      }
    }
    addTree(x - w * 0.5 - 2.2, top, z + d * 0.3, rng, poor ? 'dead' : (rng() > 0.6 ? 'spruce' : 'birch'));
    colliders.push({
      minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2,
      top: top + 0.5 + wallH + roofH * 0.85, minY: top - 0.3,
    });
  }

  function special(s, rng, kind) {
    const top = s.top, cx = s.x, cz = s.z;
    if (kind === 'tower') {
      const x = cx - 28, z = cz + 22;
      for (const [ox, oz] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
        solid.push(cyl(0.24, 0.34, 11, 6, x + ox, top + 5.5, z + oz, 0x5a4632));
      }
      solid.push(box(5.2, 0.35, 5.2, x, top + 11, z, 0x6a543c));
      solid.push(cyl(0.2, 0.2, 5.4, 6, x - 2.1, top + 1.8, z - 2.1, 0x5a4632, 0, 0.5));
      solid.push(cyl(0.2, 0.2, 5.4, 6, x + 2.1, top + 1.8, z + 2.1, 0x5a4632, 0, 0.5));
      solid.push(cyl(3.3, 3.3, 4.4, 14, x, top + 13.4, z, 0x8a5a34));
      for (const y of [12.3, 13.4, 14.5]) solid.push(cyl(3.4, 3.4, 0.16, 14, x, top + y, z, 0x3d3a36));
      solid.push(cone(3.9, 2.6, 14, x, top + 16.9, z, 0x7a3a2a));
      solid.push(cyl(0.06, 0.06, 1.6, 5, x, top + 19, z, 0x2a2a2a));
      colliders.push({ minX: x - 2.8, maxX: x + 2.8, minZ: z - 2.8, maxZ: z + 2.8, top: top + 17.5, minY: top - 0.3 });
      // табличка «ПУПКИНО · КОСМОДРОМ»
      addSign(cx, top + 7.2, cz - s.d / 2 - 1.5, 30, 5.4, s.name, '#1f3a6a', '#fff4d0', 0, s.sub);
      solid.push(cyl(0.22, 0.28, 5.0, 6, cx - 12.5, top + 2.5, cz - s.d / 2 - 1.5, 0x5a4632));
      solid.push(cyl(0.22, 0.28, 5.0, 6, cx + 12.5, top + 2.5, cz - s.d / 2 - 1.5, 0x5a4632));
    }
    if (kind === 'shop') {
      const x = cx + 26, z = cz - 18;
      solid.push(box(10.4, 4.3, 7.4, x, top + 2.15, z, 0xffe2b0));
      solid.push(box(11.2, 0.6, 8.2, x, top + 4.6, z, 0x7a4a34));
      solid.push(box(10.6, 0.3, 7.6, x, top + 5.0, z, 0x9a6a4a));
      for (let k = 0; k < 8; k++) {
        solid.push(box(1.3, 0.16, 2.2, x - 4.55 + k * 1.3, top + 3.55, z + 4.5, k % 2 ? 0xf2f2f2 : 0xd83a3a));
      }
      glow.push(box(6.6, 1.7, 0.16, x, top + 2.5, z + 3.72, 0x9fd8ff));
      glow.push(box(1.3, 2.2, 0.16, x + 3.9, top + 1.7, z + 3.72, 0xffd27a));
      solid.push(box(1.1, 2.1, 0.18, x - 3.6, top + 1.6, z + 3.74, 0x5a3a22));
      addSign(x, top + 5.65, z + 3.2, 8.6, 1.7, 'ПРОДУКТЫ', '#8a1f1f', '#ffe9a8', 0);
      colliders.push({ minX: x - 5.2, maxX: x + 5.2, minZ: z - 3.7, maxZ: z + 3.7, top: top + 5.1, minY: top - 0.3 });
    }
    // --- КОСМОДРОМ В ПУПКИНО: ракета на стартовом столе
    if (kind === 'rocket') {
      const px = cx + s.poi.rocket.lx, pz = cz + s.poi.rocket.lz;
      // бетянка-площадка и стартовый стол
      solid.push(box(22, 0.5, 22, px, top + 0.1, pz, 0x8f969e));
      solid.push(box(16, 0.6, 16, px, top + 0.55, pz, 0x6f767e));
      solid.push(cyl(3.4, 4.2, 1.2, 16, px, top + 1.4, pz, 0x3a3f46));
      // пламяотвод
      solid.push(box(2.2, 0.3, 10, px, top + 0.85, pz - 7.5, 0x2a2e34));
      // корпус ракеты
      const R = 2.1;
      const rk = new THREE.Group();
      rk.position.set(px, top + 2.0, pz);
      rk.name = 'pupkino-rocket';
      const addR = (geo, mat, y) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.y = y;
        m.castShadow = true; m.receiveShadow = true;
        rk.add(m);
        return m;
      };
      addR(new THREE.CylinderGeometry(R, R * 1.06, 19, 18), rocketBodyMat, 9.5);
      addR(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.9, 18), rocketRedMat, 5.2);
      addR(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.5, 18), rocketGlowMat, 12.6);
      addR(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.5, 18), rocketRedMat, 16.6);
      addR(new THREE.ConeGeometry(R, 5.2, 18), rocketBodyMat, 21.6);
      addR(new THREE.SphereGeometry(0.5, 10, 8), rocketRedMat, 24.1).scale.set(1, 0.6, 1);
      // дюзы
      for (const [ox, oz] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) {
        const n = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.4, 10), rocketDarkMat);
        n.position.set(ox, -0.4, oz);
        rk.add(n);
      }
      // боковые ускорители
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const bx = Math.cos(a) * (R + 0.62), bz = Math.sin(a) * (R + 0.62);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 12, 10), rocketBodyMat);
        b.position.set(bx, 6.6, bz); b.castShadow = true; rk.add(b);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.8, 10), rocketRedMat);
        nose.position.set(bx, 13.5, bz); rk.add(nose);
        const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.46, 0.8, 8), rocketDarkMat);
        noz.position.set(bx, 0.2, bz); rk.add(noz);
      }
      // надпись «ПУПКИНО» на боку ракеты (canvas-плоскость)
      const nc = document.createElement('canvas');
      nc.width = 512; nc.height = 128;
      const ng = nc.getContext('2d');
      ng.fillStyle = '#f2f4f8'; ng.fillRect(0, 0, 512, 128);
      ng.fillStyle = '#d83a2e'; ng.font = 'bold 84px Segoe UI, Arial, sans-serif';
      ng.textAlign = 'center'; ng.textBaseline = 'middle'; ng.fillText('ПУПКИНО', 256, 68);
      const ntex = new THREE.CanvasTexture(nc); ntex.colorSpace = THREE.SRGBColorSpace;
      const nmat = new THREE.MeshStandardMaterial({ map: ntex, roughness: 0.5 });
      for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.5), nmat);
        pl.position.set(Math.sin(ry) * (R + 0.03), 9.6, Math.cos(ry) * (R + 0.03));
        pl.rotation.y = ry;
        rk.add(pl);
      }
      group.add(rk);
      // башня обслуживания
      const gx = px - 4.6, gz = pz + 0.5;
      for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
        solid.push(box(0.3, 22, 0.3, gx + ox, top + 11.3, gz + oz, 0x8a3a2a));
      }
      for (let k = 0; k < 5; k++) {
        solid.push(box(3.3, 0.22, 0.22, gx, top + 3.2 + k * 4.4, gz - 1.5, 0x8a3a2a));
        solid.push(box(3.3, 0.22, 0.22, gx, top + 3.2 + k * 4.4, gz + 1.5, 0x8a3a2a));
        solid.push(box(0.22, 0.22, 3.3, gx - 1.5, top + 3.2 + k * 4.4, gz, 0x8a3a2a));
        solid.push(box(0.22, 0.22, 3.3, gx + 1.5, top + 3.2 + k * 4.4, gz, 0x8a3a2a));
      }
      for (let k = 0; k < 3; k++) {
        solid.push(box(2.8, 0.12, 2.8, gx, top + 6 + k * 6.0, gz, 0x6a6f76));
        solid.push(box(0.2, 5.2, 0.2, gx + 1.2, top + 8.6 + k * 6.0, gz + 1.2, 0x8a3a2a));
      }
      // кабели-заправки к ракете
      solid.push(cyl(0.14, 0.14, 4.2, 6, gx + 1.6, top + 12.4, gz + 1.2, 0x2a2e34, 0, -1.0));
      colliders.push({ minX: px - 3.2, maxX: px + 3.2, minZ: pz - 3.2, maxZ: pz + 3.2, top: top + 25, minY: top - 0.3 });
      colliders.push({ minX: gx - 1.8, maxX: gx + 1.8, minZ: gz - 1.8, maxZ: gz + 1.8, top: top + 23, minY: top - 0.3 });
      // прожекторы
      glow.push(box(0.7, 0.4, 0.7, px - 11, top + 5.8, pz - 11, 0xfff2c8));
      glow.push(box(0.7, 0.4, 0.7, px + 11, top + 5.8, pz - 11, 0xfff2c8));
      solid.push(cyl(0.2, 0.26, 5.6, 6, px - 11, top + 2.8, pz - 11, 0x4a4f56));
      solid.push(cyl(0.2, 0.26, 5.6, 6, px + 11, top + 2.8, pz - 11, 0x4a4f56));
      addSign(px, top + 9.8, pz - 12.5, 20, 3.2, 'КОСМОДРОМ «ПУПКИНО»', '#1f3a6a', '#ffffff', 0, 'РЕЙСЫ НА МАРС · КАЖДЫЙ ДЕНЬ');
      solid.push(cyl(0.2, 0.26, 8.2, 6, px - 9, top + 4.1, pz - 12.5, 0x3a3f46));
      solid.push(cyl(0.2, 0.26, 8.2, 6, px + 9, top + 4.1, pz - 12.5, 0x3a3f46));
      // заправочные баки рядом
      for (const [ox, oz] of [[-14, 10], [-14, 15]]) {
        solid.push(cyl(1.7, 1.7, 7, 14, px + ox, top + 3.7, pz + oz, 0xe8e2d2));
        solid.push(cone(1.8, 1.4, 14, px + ox, top + 7.9, pz + oz, 0xd83a2e));
        colliders.push({ minX: px + ox - 1.7, maxX: px + ox + 1.7, minZ: pz + oz - 1.7, maxZ: pz + oz + 1.7, top: top + 8.5, minY: top - 0.3 });
      }
      // вертолётная площадка-круг (вровень с грунтом, без висящего диска)
      solid.push(cyl(5.5, 5.5, 0.08, 24, px - 14, top + 0.035, pz - 16, 0x3b4048));
      solid.push(box(0.7, 0.02, 3.4, px - 14, top + 0.085, pz - 16, 0xf2d24a));
      solid.push(box(2.6, 0.02, 0.7, px - 14, top + 0.085, pz - 16, 0xf2d24a));
      pois.rocket = { x: px, z: pz, top };
    }
    // --- ЛЯПИКОВО: гигантский памятник Ляпику и дом-ляпик
    if (kind === 'blob') {
      const x = cx + s.poi.blob.lx, z = cz + s.poi.blob.lz;
      solid.push(cyl(3.2, 3.8, 1.2, 14, x, top + 0.6, z, 0x8f959c));
      solid.push(cyl(2.6, 2.9, 0.5, 14, x, top + 1.45, z, 0xb8bec6));
      const b = top + 3.6;
      // огромная голова-ляпик: розовый пузырь, большие глаза, губы
      solid.push(ball(2.5, x, b, z, 0xffb8d0, 1.0, 1.05, 0.95));
      solid.push(ball(0.9, x - 0.95, b + 0.45, z + 2.05, 0xffffff));
      solid.push(ball(0.9, x + 0.95, b + 0.45, z + 2.05, 0xffffff));
      solid.push(ball(0.42, x - 0.85, b + 0.45, z + 2.78, 0x1a1418));
      solid.push(ball(0.42, x + 1.05, b + 0.45, z + 2.78, 0x1a1418));
      solid.push(ball(0.18, x - 0.75, b + 0.62, z + 3.05, 0xffffff));
      solid.push(ball(0.18, x + 1.15, b + 0.62, z + 3.05, 0xffffff));
      // губы бантиком и язык
      solid.push(ball(1.15, x, b - 1.0, z + 2.1, 0xd8427a, 1.25, 0.42, 0.6));
      solid.push(ball(0.62, x, b - 1.42, z + 2.35, 0xff5a8a, 1.1, 0.5, 0.5));
      // румянец
      solid.push(ball(0.42, x - 1.85, b - 0.35, z + 1.6, 0xff7aa8, 1, 0.6, 0.35));
      solid.push(ball(0.42, x + 1.85, b - 0.35, z + 1.6, 0xff7aa8, 1, 0.6, 0.35));
      // уши-ляпики
      solid.push(ball(0.55, x - 2.3, b + 0.9, z, 0xffc8dc, 0.6, 1.2, 0.8));
      solid.push(ball(0.55, x + 2.3, b + 0.9, z, 0xffc8dc, 0.6, 1.2, 0.8));
      colliders.push({ minX: x - 3.2, maxX: x + 3.2, minZ: z - 3.2, maxZ: z + 3.2, top: top + 7, minY: top - 0.3 });
      addSign(x, top + 9.0, z - 3.6, 22, 3.4, 'ЛЯПИКОВО', '#c83a7a', '#fff4d0', 0, s.sub);
      solid.push(cyl(0.2, 0.26, 7.4, 6, x - 8.5, top + 3.7, z - 3.6, 0x5a4632));
      solid.push(cyl(0.2, 0.26, 7.4, 6, x + 8.5, top + 3.7, z - 3.6, 0x5a4632));
      // «дом ляпиков» — круглый розовый домик с глазами
      const hx = cx - 26, hz = cz - 22;
      solid.push(cyl(5.0, 5.2, 5.4, 16, hx, top + 2.7, hz, 0xffc2d6));
      solid.push(ball(3.4, hx, top + 6.2, hz, 0xf27aa8, 1.2, 0.65, 1.2));
      solid.push(ball(1.1, hx - 1.9, top + 6.4, hz + 3.0, 0xffffff));
      solid.push(ball(1.1, hx + 1.9, top + 6.4, hz + 3.0, 0xffffff));
      solid.push(ball(0.5, hx - 1.9, top + 6.4, hz + 3.95, 0x1a1418));
      solid.push(ball(0.5, hx + 1.9, top + 6.4, hz + 3.95, 0x1a1418));
      solid.push(box(2.0, 2.6, 0.2, hx, top + 1.4, hz + 4.9, 0x8a3a5a));
      glow.push(box(1.2, 1.2, 0.18, hx - 3.2, top + 3.2, hz + 3.7, 0xffe2a6));
      glow.push(box(1.2, 1.2, 0.18, hx + 3.2, top + 3.2, hz + 3.7, 0xffe2a6));
      addSign(hx, top + 8.6, hz + 4.4, 13, 2.2, 'ДОМ ЛЯПИКОВ', '#7a2a5a', '#ffe9f2', 0);
      colliders.push({ minX: hx - 5.1, maxX: hx + 5.1, minZ: hz - 5.1, maxZ: hz + 5.1, top: top + 7.5, minY: top - 0.3 });
    }
    // --- ПОДМЫШКИНО: лачуги, колодец, нищета
    if (kind === 'shacks') {
      // три лачуги из фанеры и ржавых листов
      for (const [ox, oz, ry] of [[-32, 24, 0.2], [-24, 30, -0.15], [-38, 14, 0.5]]) {
        const x = cx + ox + 30, z = cz + oz - 20;
        solid.push(box(4.6, 2.2, 3.8, x, top + 1.1, z, 0x5a5046));
        solid.push(box(4.9, 0.16, 4.2, x, top + 2.35, z, 0x7a4a32));
        solid.push(box(4.7, 0.14, 2.4, x, top + 2.75, z - 0.7, 0x6a5a48));
        solid.push(box(0.8, 1.7, 0.12, x, top + 0.95, z + 1.95, 0x2e261e));
        glow.push(box(0.5, 0.5, 0.12, x + 1.3, top + 1.4, z + 1.93, 0xd9a860));
        colliders.push({ minX: x - 2.3, maxX: x + 2.3, minZ: z - 1.9, maxZ: z + 1.9, top: top + 2.9, minY: top - 0.3 });
      }
      // костёр и ржавое ведро
      solid.push(cyl(0.7, 0.55, 0.6, 10, cx - 2, top + 0.3, cz + 16, 0x3a3f46));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        solid.push(cyl(0.09, 0.1, 1.1, 5, cx - 2 + Math.cos(a) * 0.55, top + 0.35, cz + 16 + Math.sin(a) * 0.55, 0x3a2a1c, 0.9, 0));
      }
      glow.push(ball(0.35, cx - 2, top + 0.75, cz + 16, 0xff9a3a));
      // гора мусора
      for (let k = 0; k < 7; k++) {
        const ox = (rng() - 0.5) * 4, oz = (rng() - 0.5) * 3;
        solid.push(box(0.5 + rng() * 0.6, 0.3 + rng() * 0.4, 0.4 + rng() * 0.5, cx + 14 + ox, top + 0.25, cz + 22 + oz, rng() > 0.5 ? 0x5a6a4a : 0x6a5a48));
      }
      addSign(cx, top + 7.0, cz - s.d / 2 - 1.5, 34, 5.6, s.name, '#5a4a2a', '#ffe9c0', 0, s.sub);
      solid.push(cyl(0.22, 0.28, 5.0, 6, cx - 14.5, top + 2.5, cz - s.d / 2 - 1.5, 0x4a3a2a));
      solid.push(cyl(0.22, 0.28, 5.0, 6, cx + 14.5, top + 2.5, cz - s.d / 2 - 1.5, 0x4a3a2a));
    }
    if (kind === 'well') {
      const x = cx + 30, z = cz + 18;
      solid.push(cyl(0.85, 0.95, 1.3, 12, x, top + 0.65, z, 0x6a6058));
      solid.push(cyl(0.65, 0.65, 0.1, 12, x, top + 1.28, z, 0x1a2630));
      for (const sx of [-0.85, 0.85]) solid.push(cyl(0.09, 0.09, 2.6, 6, x + sx, top + 1.3, z, 0x5a4632));
      solid.push(box(2.2, 0.12, 1.6, x, top + 2.7, z, 0x4a3a2a));
      colliders.push({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1, top: top + 2.7, minY: top - 0.3 });
    }
    if (kind === 'mill') {
      const x = cx - 30, z = cz + 22;
      solid.push(cyl(2.0, 3.2, 11, 12, x, top + 5.5, z, 0x9a7a52));
      solid.push(cyl(2.1, 2.1, 0.3, 12, x, top + 11.1, z, 0x5a4632));
      solid.push(cone(2.9, 2.8, 12, x, top + 12.6, z, 0x6d3a2a));
      glow.push(box(0.8, 1.1, 0.18, x, top + 5.5, z - 3.02, 0xffd27a));
      solid.push(box(1.1, 2.1, 0.2, x, top + 1.35, z - 3.0, 0x4a2c16));
      const sails = new THREE.Group();
      sails.position.set(x, top + 11.4, z - 2.6);
      const sm = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.85 });
      const sm2 = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 0.85 });
      for (let k = 0; k < 4; k++) {
        const arm = new THREE.Group();
        arm.rotation.z = (k * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 8.2, 0.16), sm2);
        spar.position.y = 4.1; arm.add(spar);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.6, 0.08), sm);
        sail.position.set(0.85, 5.0, 0); arm.add(sail);
        for (let b = 0; b < 5; b++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.1), sm2);
          bar.position.set(0.8, 2.6 + b * 1.2, 0.03); arm.add(bar);
        }
        sails.add(arm);
      }
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), sm2);
      sails.add(hub);
      group.add(sails);
      updaters.push((dt) => { sails.rotation.z += dt * 0.55; });
      colliders.push({ minX: x - 3.0, maxX: x + 3.0, minZ: z - 3.0, maxZ: z + 3.2, top: top + 13.5, minY: top - 0.3 });
    }
  }

  for (const s of SETTLEMENTS) {
    const rng = mulberry32(s.seed);
    const top = s.top, cx = s.x, cz = s.z;
    const poor = s.style === 'poor';
    // естественный берег: мысы, бухты, песчаный пляж и плавный спуск к воде (вместо прямоугольной плиты)
    terrain.push(coastTerrainGeometry(
      { x: cx, z: cz, w: s.w + 34, d: s.d + 34, seed: s.seed * 0.37 },
      { top, waterY: -0.55, inner: poor ? 0x6f7a44 : s.grass, sand: poor ? 0xb8a878 : 0xd8c48c, seg: 92 }
    ));
    // грунтовые дороги крестом
    solid.push(box(s.w - 12, 0.09, 11, cx, top + 0.05, cz, poor ? 0x8a7850 : 0xb59a6a));
    solid.push(box(11, 0.09, s.d - 12, cx, top + 0.055, cz, poor ? 0x8a7850 : 0xb59a6a));
    solid.push(box(s.w - 12, 0.07, 0.5, cx, top + 0.13, cz - 3.6, 0x8f7448));
    solid.push(box(s.w - 12, 0.07, 0.5, cx, top + 0.13, cz + 3.6, 0x8f7448));
    solid.push(box(0.5, 0.07, s.d - 12, cx - 3.6, top + 0.13, cz, 0x8f7448));
    solid.push(box(0.5, 0.07, s.d - 12, cx + 3.6, top + 0.13, cz, 0x8f7448));
    if (poor) {
      // грязные лужи и выбоины убраны — дороги чистые
    }

    // слоты под дома
    const slots = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      for (let col = 0; col < 4; col++) for (let row = 0; row < 3; row++) {
        const lx = sx * (21 + col * 23 + (rng() - 0.5) * 5);
        const lz = sz * (19 + row * 25 + (rng() - 0.5) * 5);
        if (Math.abs(lx) < s.w / 2 - 13 && Math.abs(lz) < s.d / 2 - 13) slots.push([lx, lz]);
      }
    }
    for (let i = slots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [slots[i], slots[j]] = [slots[j], slots[i]];
    }
    // специальные объекты
    for (const sp of s.specials) special(s, rng, sp);
    // дома (не ближе к особым объектам)
    const specialZones = {
      tower: [-28, 22, 8], shop: [26, -18, 8], rocket: [54, 44, 16], blob: [22, 18, 8],
      shacks: [2, 6, 10], well: [30, 18, 5], mill: [-30, 22, 7],
    };
    let built = 0;
    for (const [lx, lz] of slots) {
      if (built >= s.houses) break;
      let blocked = false;
      for (const sp of s.specials) {
        const zn = specialZones[sp];
        if (zn && Math.hypot(lx - zn[0], lz - zn[1]) < zn[2] + 9) { blocked = true; break; }
      }
      if (Math.abs(lx) < 11 || Math.abs(lz) < 10) blocked = true;
      if (blocked) continue;
      house(s, rng, cx + lx, cz + lz, built);
      built++;
    }
    // фонари вдоль дорог
    for (let k = -2; k <= 2; k++) {
      if (poor && (k === 0 || k === 2)) {
        if (k === 0) { lampPost(cx - 7.2, cz + 8, s, rng); }
        continue;
      }
      lampPost(cx - 7.2, cz + k * 34 + 8, s, rng);
      lampPost(cx + 7.2, cz + k * 34 - 8, s, rng);
      lampPost(cx + k * 38 + 10, cz - 7.2, s, rng);
      lampPost(cx + k * 38 - 10, cz + 7.2, s, rng);
    }
    // лесополоса по краям
    for (let k = 0; k < (poor ? 10 : 26); k++) {
      const edge = Math.floor(rng() * 4);
      let lx, lz;
      if (edge === 0) { lx = (rng() - 0.5) * (s.w - 14); lz = -(s.d / 2 - 6 - rng() * 5); }
      else if (edge === 1) { lx = (rng() - 0.5) * (s.w - 14); lz = s.d / 2 - 6 - rng() * 5; }
      else if (edge === 2) { lx = -(s.w / 2 - 6 - rng() * 5); lz = (rng() - 0.5) * (s.d - 14); }
      else { lx = s.w / 2 - 6 - rng() * 5; lz = (rng() - 0.5) * (s.d - 14); }
      if (Math.abs(lx) < 12 || Math.abs(lz) < 12) continue;
      addTree(cx + lx, top, cz + lz, rng, poor ? 'dead' : (rng() > 0.45 ? 'spruce' : 'birch'));
    }
    // мировые координаты POI
    const wp = {};
    for (const k of Object.keys(s.poi || {})) {
      wp[k] = { x: cx + s.poi[k].lx, z: cz + s.poi[k].lz };
    }
    pois[s.id] = wp;
  }

  const solidMesh = new THREE.Mesh(mergeGeometries(solid, false), solidMat);
  solidMesh.castShadow = true;
  solidMesh.receiveShadow = true;
  group.add(solidMesh);

  if (terrain.length) {
    const terrainMesh = new THREE.Mesh(mergeGeometries(terrain, false), makeCoastMaterial());
    terrainMesh.name = 'settlement-coast';
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);
  }

  if (glow.length) {
    const glowMesh = new THREE.Mesh(mergeGeometries(glow, false), glowMat);
    group.add(glowMesh);
  }
  const rk = group.getObjectByName('pupkino-rocket');
  if (rk) pois.rocketObject = rk;
  scene.add(group);

  return {
    group,
    colliders,
    signs,
    pois,
    update(dt) { for (const fn of updaters) fn(dt); },
    setNight(night) {
      glowMat.emissiveIntensity = 0.45 + night * 1.9;
      for (const m of signMats) m.emissiveIntensity = 0.42 + night * 0.55;
    },
  };
}
