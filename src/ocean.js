// ocean.js — морская жизнь: буи, якорные яхты, грузовые суда на горизонте, рифы и камни.
// Дёшево: буи и камни — InstancedMesh, яхты/суда — простые группы с лёгким покачиванием.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { coastPoint } from './coast.js';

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

const boxG = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return tint(g, c); };
const cylG = (rt, rb, h, seg, x, y, z, c) => { const g = new THREE.CylinderGeometry(rt, rb, h, seg); g.translate(x, y, z); return tint(g, c); };

export function buildOceanLife(scene, ctx) {
  const { islands = [], docks = [], waterY = -0.55, cityLand = null } = ctx;
  const group = new THREE.Group();
  group.name = 'ocean-life';
  const rng = mulberry32(424242);
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.1 });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  // ---------------- буи
  const buoyGeo = mergeGeometries([
    cylG(0.75, 0.9, 1.1, 10, 0, 0.2, 0, 0xd83a2e),
    cylG(0.5, 0.72, 0.7, 10, 0, 1.05, 0, 0xf2f2ee),
    cylG(0.1, 0.12, 1.5, 6, 0, 2.1, 0, 0x3a3f46),
    tint(new THREE.SphereGeometry(0.24, 8, 6).translate(0, 2.9, 0), 0xffe066),
  ], false);
  const buoySpots = [];
  if (cityLand) {
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2 + 0.17;
      const [bx, bz] = coastPoint(cityLand, a, 1.05 + (k % 3) * 0.035);
      buoySpots.push({ x: bx, z: bz, phase: rng() * 6.28, s: 0.85 + rng() * 0.35 });
    }
  }
  for (const isl of islands) {
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI * 2;
      const rr = isl.r * (1.16 + rng() * 0.12);
      buoySpots.push({ x: isl.x + Math.cos(a) * rr, z: isl.z + Math.sin(a) * rr, phase: rng() * 6.28, s: 0.8 + rng() * 0.3 });
    }
  }
  for (const d of docks) {
    const off = d.axis === 'x' ? [d.x + d.len / 2 + 9, d.z + d.w / 2 + 3] : [d.x + d.w / 2 + 3, d.z + d.len / 2 + 9];
    buoySpots.push({ x: off[0], z: off[1], phase: rng() * 6.28, s: 0.9 });
  }
  const buoys = new THREE.InstancedMesh(buoyGeo, vcMat, buoySpots.length);
  buoys.frustumCulled = false;
  buoys.castShadow = true;
  group.add(buoys);
  const dummy = new THREE.Object3D();
  const updateBuoys = (t) => {
    for (let i = 0; i < buoySpots.length; i++) {
      const b = buoySpots[i];
      dummy.position.set(b.x, waterY + Math.sin(t * 1.3 + b.phase) * 0.22 - 0.1, b.z);
      dummy.rotation.set(Math.sin(t * 0.9 + b.phase) * 0.12, b.phase, Math.cos(t * 1.1 + b.phase) * 0.12);
      dummy.scale.setScalar(b.s);
      dummy.updateMatrix();
      buoys.setMatrixAt(i, dummy.matrix);
    }
    buoys.instanceMatrix.needsUpdate = true;
  };
  updateBuoys(0);

  // ---------------- камни и рифы у берегов
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const rockSpots = [];
  const addRocks = (cx, cz, radius, n, spread) => {
    for (let k = 0; k < n; k++) {
      const a = rng() * Math.PI * 2;
      const rr = radius + (rng() - 0.35) * spread;
      const s = 0.9 + rng() * 2.6;
      rockSpots.push({
        x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr,
        y: waterY - 0.25 + rng() * 0.45, s, sy: s * (0.55 + rng() * 0.4),
        ry: rng() * 6.28, rx: (rng() - 0.5) * 0.5, rz: (rng() - 0.5) * 0.5,
        color: [0x6a6e72, 0x7a766c, 0x5c6068, 0x8a8478][Math.floor(rng() * 4)],
      });
    }
  };
  for (const isl of islands) addRocks(isl.x, isl.z, isl.r * 1.04, 7, 14);
  if (cityLand) {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.31;
      const [px, pz] = coastPoint(cityLand, a, 1.035);
      addRocks(px, pz, 0, 4, 12);
    }
  }
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true }), rockSpots.length);
  const col = new THREE.Color();
  for (let i = 0; i < rockSpots.length; i++) {
    const r = rockSpots[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.rotation.set(r.rx, r.ry, r.rz);
    dummy.scale.set(r.s, r.sy, r.s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, col.set(r.color));
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.instanceColor.needsUpdate = true;
  rocks.frustumCulled = false;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  group.add(rocks);

  // ---------------- яхты на якоре (группы с покачиванием)
  const yachtBodyGeo = mergeGeometries([
    boxG(3.4, 1.5, 12.5, 0, 0.55, 0, 0xf4f1e8),
    boxG(3.5, 0.35, 12.7, 0, 1.25, 0, 0x2a6cff),
    boxG(2.5, 1.1, 5.2, 0, 1.85, -1.6, 0xe8eef5),
    boxG(2.2, 0.5, 3.6, 0, 2.55, -1.8, 0x22304a),
    boxG(0.14, 6.4, 0.14, 0, 5.0, 1.2, 0xd8d2c4),
    boxG(0.12, 0.12, 4.4, 0, 7.9, -0.8, 0xd8d2c4),
    boxG(1.9, 0.16, 12.2, 0, 1.42, 0, 0xb88a5a),
  ], false);
  const yachts = [];
  const yachtAnchor = [];
  if (cityLand) {
    for (const a of [0.65, 1.35, 2.25, 3.65, 4.55, 5.35]) {
      const [px, pz] = coastPoint(cityLand, a, 1.085);
      yachtAnchor.push({ x: px, z: pz, ry: -a + Math.PI / 2, phase: rng() * 6.28 });
    }
  }
  for (const isl of islands.slice(0, 4)) {
    const a = rng() * Math.PI * 2;
    const rr = isl.r * 1.28;
    yachtAnchor.push({ x: isl.x + Math.cos(a) * rr, z: isl.z + Math.sin(a) * rr, ry: rng() * 6.28, phase: rng() * 6.28 });
  }
  for (const ya of yachtAnchor) {
    const y = new THREE.Mesh(yachtBodyGeo, vcMat);
    y.castShadow = true;
    y.position.set(ya.x, waterY - 0.35, ya.z);
    y.rotation.y = ya.ry;
    group.add(y);
    yachts.push({ mesh: y, ...ya });
  }

  // ---------------- грузовые суда на горизонте (медленно идут по кругу)
  const shipHullGeo = mergeGeometries([
    boxG(18, 7, 96, 0, 2.2, 0, 0x8c2a22),
    boxG(18.4, 1.2, 96.4, 0, 5.9, 0, 0x2c3138),
    boxG(14, 5, 20, 0, 7.5, -34, 0xe8e6e0),
    boxG(10, 3.4, 12, 0, 11.2, -36, 0xf2f0ea),
    boxG(2.2, 8, 2.2, 0, 15, -38, 0x2c3138),
    boxG(1.6, 1.6, 1.6, 0, 19.4, -38, 0xff4a3a),
    // контейнеры
    boxG(4.2, 3.2, 7, -5.4, 8.2, -18, 0xd8662a), boxG(4.2, 3.2, 7, -5.4, 8.2, -10, 0x2a6cd8),
    boxG(4.2, 3.2, 7, -5.4, 8.2, -2, 0x2fb86a), boxG(4.2, 3.2, 7, -5.4, 8.2, 6, 0xffd24a),
    boxG(4.2, 3.2, 7, 0, 8.2, -18, 0x9a4ad8), boxG(4.2, 3.2, 7, 0, 8.2, -10, 0xd83a5a),
    boxG(4.2, 3.2, 7, 0, 8.2, -2, 0x2a8cd8), boxG(4.2, 3.2, 7, 0, 8.2, 6, 0xe8e2d2),
    boxG(4.2, 3.2, 7, 5.4, 8.2, -18, 0x4ad8c8), boxG(4.2, 3.2, 7, 5.4, 8.2, -10, 0xff8a3a),
    boxG(4.2, 3.2, 7, 5.4, 8.2, -2, 0x6a7a8a), boxG(4.2, 3.2, 7, 5.4, 8.2, 6, 0x2a4a8c),
    boxG(4.2, 3.2, 7, -2.7, 11.4, -14, 0xd83a2a), boxG(4.2, 3.2, 7, 2.7, 11.4, -14, 0x2fb86a),
    boxG(4.2, 3.2, 7, -2.7, 11.4, -6, 0xffd24a), boxG(4.2, 3.2, 7, 2.7, 11.4, -6, 0x2a6cd8),
  ], false);
  const ships = [];
  const shipDefs = [
    { cx: 0, cz: 0, r: 1650, a: 0.4, sp: 0.008, dir: 1 },
    { cx: 0, cz: 0, r: 1950, a: 2.5, sp: 0.006, dir: -1 },
    { cx: 0, cz: 0, r: 2200, a: 4.4, sp: 0.0045, dir: 1 },
  ];
  for (const sd of shipDefs) {
    const m = new THREE.Mesh(shipHullGeo, vcMat);
    m.scale.setScalar(1.5);
    group.add(m);
    ships.push({ mesh: m, ...sd });
  }

  scene.add(group);

  let time = 0;
  const update = (dt) => {
    time += dt;
    updateBuoys(time);
    for (const y of yachts) {
      y.mesh.position.y = waterY - 0.35 + Math.sin(time * 1.05 + y.phase) * 0.14;
      y.mesh.rotation.z = Math.sin(time * 0.85 + y.phase) * 0.045;
      y.mesh.rotation.x = Math.cos(time * 0.7 + y.phase) * 0.03;
    }
    for (const s of ships) {
      s.a += s.sp * s.dir * dt;
      const x = s.cx + Math.cos(s.a) * s.r;
      const z = s.cz + Math.sin(s.a) * s.r;
      s.mesh.position.set(x, waterY - 1.2, z);
      // нос по касательной к окружности
      const tx = -Math.sin(s.a) * s.dir, tz = Math.cos(s.a) * s.dir;
      s.mesh.rotation.y = Math.atan2(tx, tz);
    }
  };
  update(0);

  return { group, update };
}
