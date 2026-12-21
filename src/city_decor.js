// city_decor.js — уличное наполнение города через InstancedMesh (дёшево для будущего телефона):
// фонари с мягкими пятнами света на асфальте, светофоры, деревья, кусты, лавочки, урны,
// остановки, дорожные знаки, гидранты. Всё детерминировано (фиксированный seed).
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

function buildInstanced(geo, mat, items, cast = true, receive = true) {
  if (!items.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const d = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    d.position.set(it.x, it.y ?? 0, it.z);
    d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    const s = it.s ?? 1;
    d.scale.set(it.sx ?? s, it.sy ?? s, it.sz ?? s);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    if (it.color !== undefined) mesh.setColorAt(i, col.set(it.color));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.frustumCulled = false;
  return mesh;
}

// Неоновые светофоры, которые анимирует neon4.js — не дублируем их в инстансах
const N4_GRID = new Set(['2,4', '4,2', '4,6', '6,4', '2,7', '7,2', '6,7', '7,6']);

export function buildCityDecor(scene, ctx) {
  const { blocks = [], half, pitch, block, road, land } = ctx;
  const group = new THREE.Group();
  group.name = 'city-decor';
  const rng = mulberry32(9091);
  const sidewalk = 0.22;

  // ---------------- геометрии (один раз)
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.08 });
  const lampPoleGeo = (() => {
    const g = [
      cylG(0.11, 0.17, 8.2, 6, 0, 4.1, 0, 0x3a3f46),
      boxG(2.0, 0.13, 0.13, -1.0, 8.08, 0, 0x3a3f46),
      boxG(0.5, 0.2, 0.36, -2.0, 8.02, 0, 0x2c3138),
    ];
    return mergeGeometries(g, false);
  })();
  const lampHeadGeo = new THREE.BoxGeometry(0.62, 0.12, 0.4);
  // (убрано: круглые «лужи»-пятна света под фонарями — в фиксированный день выглядят как лужи)

  const tlGeo = (() => {
    const g = [
      cylG(0.09, 0.13, 5.6, 6, 0, 2.8, 0, 0x2f333a),
      boxG(0.52, 1.3, 0.36, 0, 5.2, 0, 0x22262c),
      boxG(0.72, 0.08, 0.5, 0, 5.9, 0, 0x2f333a),
    ];
    return mergeGeometries(g, false);
  })();
  const tlLampGeo = new THREE.SphereGeometry(0.17, 8, 6);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 3.2, 6).translate(0, 1.6, 0);
  const crownGeo = new THREE.IcosahedronGeometry(2.2, 1).scale(1, 0.86, 1).translate(0, 4.5, 0);
  const bushGeo = new THREE.IcosahedronGeometry(0.95, 0).scale(1, 0.72, 1).translate(0, 0.55, 0);

  const benchGeo = mergeGeometries([
    boxG(1.9, 0.1, 0.52, 0, 0.46, 0, 0x9a6a3c),
    boxG(1.9, 0.46, 0.09, 0, 0.76, -0.24, 0x9a6a3c),
    boxG(0.1, 0.46, 0.5, -0.78, 0.23, 0, 0x353b42),
    boxG(0.1, 0.46, 0.5, 0.78, 0.23, 0, 0x353b42),
    boxG(0.1, 0.5, 0.09, -0.78, 0.72, -0.24, 0x353b42),
    boxG(0.1, 0.5, 0.09, 0.78, 0.72, -0.24, 0x353b42),
  ], false);

  const trashGeo = mergeGeometries([
    cylG(0.3, 0.26, 0.86, 10, 0, 0.43, 0, 0x2f5a44),
    cylG(0.33, 0.33, 0.08, 10, 0, 0.88, 0, 0x1f3a2e),
  ], false);

  const busStopGeo = mergeGeometries([
    boxG(4.8, 0.14, 1.7, 0, 2.62, 0, 0x2b6fd8),
    boxG(4.6, 1.9, 0.08, 0, 1.5, -0.78, 0x9fc4e8),
    boxG(0.12, 2.6, 0.12, -2.25, 1.3, 0.7, 0x2c3138),
    boxG(0.12, 2.6, 0.12, 2.25, 1.3, 0.7, 0x2c3138),
    boxG(0.12, 2.6, 0.12, -2.25, 1.3, -0.7, 0x2c3138),
    boxG(0.12, 2.6, 0.12, 2.25, 1.3, -0.7, 0x2c3138),
    boxG(3.6, 0.1, 0.42, 0, 0.48, -0.3, 0x9a6a3c),
    boxG(1.6, 0.9, 0.12, 0, 1.35, -0.86, 0xffd24a),
  ], false);
  const busStopGlowGeo = new THREE.BoxGeometry(2.6, 0.16, 1.2).translate(0, 2.5, 0);

  const signGeo = mergeGeometries([
    cylG(0.05, 0.06, 2.6, 5, 0, 1.3, 0, 0x9aa2ac),
    boxG(0.72, 0.72, 0.06, 0, 2.35, 0.04, 0x2a5aa8),
    boxG(0.5, 0.5, 0.07, 0, 2.35, 0.05, 0xe8eef5),
  ], false);

  const hydrantGeo = mergeGeometries([
    cylG(0.16, 0.2, 0.72, 8, 0, 0.36, 0, 0xc83a2e),
    cylG(0.2, 0.2, 0.1, 8, 0, 0.76, 0, 0xa02a22),
    boxG(0.56, 0.12, 0.14, 0, 0.46, 0, 0xb03028),
  ], false);

  // ---------------- сбор позиций
  const lamps = [];
  const lampHeads = [];
  const pools = [];
  const addLamp = (x, z, ry, y = 0) => {
    lamps.push({ x, y, z, ry });
    const hx = -2.0 * Math.cos(ry), hz = 2.0 * Math.sin(ry);
    lampHeads.push({ x: x + hx, y: y + 7.94, z: z + hz, ry });
    pools.push({ x: x + hx, y: y + 0.035, z: z + hz, ry: 0 });
  };

  // фонари вдоль всех городских дорог (по 2 на квартал с каждой стороны)
  for (let i = 0; i <= 9; i++) {
    const rx = -half + i * pitch;
    for (let j = 0; j < 9; j++) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const z = -half + (j + 0.28 + k * 0.44) * pitch;
          addLamp(rx + side * (road / 2 - 1.0), z, side > 0 ? 0 : Math.PI);
        }
      }
    }
  }
  for (let j = 0; j <= 9; j++) {
    const rz = -half + j * pitch;
    for (let i = 0; i < 9; i++) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 2; k++) {
          const x = -half + (i + 0.28 + k * 0.44) * pitch;
          addLamp(x, rz + side * (road / 2 - 1.0), side > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
      }
    }
  }

  // светофоры на перекрёстках, которых нет в анимированном списке neon4
  const tlPoles = [];
  const tlLamps = [];
  for (let i = 0; i <= 9; i++) {
    for (let j = 0; j <= 9; j++) {
      if (N4_GRID.has(`${i},${j}`)) continue;
      const x = -half + i * pitch, z = -half + j * pitch;
      const c = (i + j) % 2 === 0 ? 1 : -1;
      const px = x + c * (road / 2 - 0.8);
      const pz = z + c * (road / 2 - 0.8);
      tlPoles.push({ x: px, y: sidewalk, z: pz, ry: (i + j) % 4 < 2 ? 0 : Math.PI / 2 });
      tlLamps.push({ x: px, y: sidewalk + 4.75, z: pz });
    }
  }

  // деревья, кусты, лавочки, урны
  const trunks = [];
  const crowns = [];
  const bushes = [];
  const benches = [];
  const trashes = [];
  const addTree = (x, z, y, s = 1) => {
    trunks.push({ x, y, z, s, ry: rng() * 6.28 });
    crowns.push({ x, y, z, s, ry: rng() * 6.28, color: [0x3f8a34, 0x4e9a3a, 0x5aa63e, 0x367c30, 0x6ab04a][Math.floor(rng() * 5)] });
  };
  const addBush = (x, z, y, s = 1) => {
    bushes.push({ x, y, z, s, ry: rng() * 6.28, color: [0x3f7e32, 0x4f8f3a, 0x2f6e2c][Math.floor(rng() * 3)] });
  };

  for (const b of blocks) {
    if (b.park) {
      // парк: деревья по периметру и вокруг фонтана, кусты, лавочки лицом к фонтану
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2 + rng() * 0.25;
        const rr = 13 + rng() * 16;
        addTree(b.x + Math.cos(a) * rr, b.z + Math.sin(a) * rr, sidewalk, 0.85 + rng() * 0.5);
      }
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.4;
        addBush(b.x + Math.cos(a) * 7.2, b.z + Math.sin(a) * 7.2, sidewalk, 0.8 + rng() * 0.4);
      }
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const rr = 12.5;
        const bx = b.x + Math.cos(a) * rr, bz = b.z + Math.sin(a) * rr;
        benches.push({ x: bx, y: sidewalk, z: bz, ry: Math.PI / 2 - Math.atan2(-Math.sin(a), -Math.cos(a)) });
        trashes.push({ x: b.x + Math.cos(a + 0.28) * rr, y: sidewalk, z: b.z + Math.sin(a + 0.28) * rr });
      }
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const px = b.x + sx * 24, pz = b.z + sz * 24;
        lamps.push({ x: px, y: sidewalk, z: pz, small: true });
        lampHeads.push({ x: px, y: sidewalk + 5.6, z: pz, small: true });
        pools.push({ x: px, y: sidewalk + 0.04, z: pz });
      }
    } else if (!b.reserved && b.zone === 'residential') {
      // дворы пятиэтажек: деревья по углам и кусты
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        addTree(b.x + sx * (block / 2 - 8.5) + (rng() - 0.5) * 3, b.z + sz * (block / 2 - 8.5) + (rng() - 0.5) * 3, sidewalk, 0.8 + rng() * 0.45);
        if (rng() > 0.4) addBush(b.x + sx * 10 + (rng() - 0.5) * 6, b.z + sz * 10 + (rng() - 0.5) * 6, sidewalk, 0.8 + rng() * 0.4);
      }
      addTree(b.x + (rng() - 0.5) * 10, b.z + (rng() - 0.5) * 10, sidewalk, 0.9 + rng() * 0.4);
    } else if (!b.reserved && (b.zone === 'downtown' || b.zone === 'port')) {
      // немного зелени по углам квартала
      if (b.zone === 'downtown') {
        for (const [sx, sz] of [[-1, -1], [1, 1]]) {
          addTree(b.x + sx * (block / 2 - 6.5), b.z + sz * (block / 2 - 6.5), sidewalk, 0.7 + rng() * 0.3);
        }
      }
    }
  }

  // променад вдоль набережной: деревья, кусты, лавочки лицом к воде, урны
  if (land) {
    for (let k = 0; k < 88; k++) {
      const a = (k / 88) * Math.PI * 2 + 0.03;
      const [px, pz] = coastPoint(land, a, 0.973);
      if (k % 3 === 0) {
        benches.push({ x: px, y: 0.02, z: pz, ry: Math.PI / 2 - a });
        const [tx, tz] = coastPoint(land, a + 0.022, 0.973);
        trashes.push({ x: tx, y: 0.02, z: tz });
      } else if (k % 3 === 1) {
        addBush(px, pz, 0.02, 0.8 + rng() * 0.4);
      } else {
        addTree(px, pz, 0.02, 0.75 + rng() * 0.45);
      }
      if (k % 5 === 0) {
        const [lx, lz] = coastPoint(land, a + 0.012, 0.982);
        lamps.push({ x: lx, y: 0.02, z: lz, small: true });
        lampHeads.push({ x: lx, y: 5.42, z: lz, small: true });
        pools.push({ x: lx, y: 0.045, z: lz });
      }
    }
  }

  // остановки общественного транспорта на тротуарах у крупных улиц
  // (координата вдоль дороги — центр квартала, поперёк — край тротуара: ось дороги ± (road/2 + 1.5))
  const busStops = [];
  const busStopGlow = [];
  const curbside = ctx.road / 2 + 1.5;
  const stopSpots = [
    [-225 + curbside, -half + 1.5 * pitch, Math.PI / 2], [-45 + curbside, -half + 4.5 * pitch, Math.PI / 2], [135 + curbside, -half + 7.5 * pitch, Math.PI / 2],
    [225 - curbside, -half + 2.5 * pitch, -Math.PI / 2], [45 - curbside, -half + 5.5 * pitch, -Math.PI / 2], [-135 - curbside, -half + 6.5 * pitch, -Math.PI / 2],
  ];
  for (const [x, z, ry] of stopSpots) {
    busStops.push({ x, y: sidewalk, z, ry });
    busStopGlow.push({ x, y: sidewalk, z, ry });
    // урна рядом с остановкой
    trashes.push({ x: x + 3.2 * Math.cos(ry), y: sidewalk, z: z - 3.2 * Math.sin(ry) });
  }
  // ещё пара остановок на поперечных улицах
  for (const [i, j] of [[4, 2], [6, 5], [2, 6]]) {
    const x = -half + (i + 0.5) * pitch;
    const z = -half + j * pitch + road / 2 + 1.8;
    busStops.push({ x, y: sidewalk, z, ry: Math.PI });
    busStopGlow.push({ x, y: sidewalk, z, ry: Math.PI });
  }

  // дорожные знаки у перекрёстков и гидранты на тротуарах
  const signs = [];
  const hydrants = [];
  for (const key of ['2,4', '4,2', '4,6', '6,4', '2,7', '7,2', '6,7', '7,6', '3,3', '5,5', '1,5', '8,4']) {
    const [i, j] = key.split(',').map(Number);
    const x = -half + i * pitch, z = -half + j * pitch;
    signs.push({ x: x + road / 2 + 1.4, y: sidewalk, z: z - road / 2 - 1.4, ry: Math.PI * 0.25 });
    signs.push({ x: x - road / 2 - 1.4, y: sidewalk, z: z + road / 2 + 1.4, ry: -Math.PI * 0.75 });
  }
  for (let k = 0; k < 26; k++) {
    const i = Math.floor(rng() * 9), j = Math.floor(rng() * 9);
    const bx = -half + pitch * (i + 0.5), bz = -half + pitch * (j + 0.5);
    const side = rng() > 0.5 ? 1 : -1;
    hydrants.push({
      x: bx + side * (block / 2 - 1.6) + (rng() - 0.5) * 6,
      y: sidewalk,
      z: bz + (rng() > 0.5 ? 1 : -1) * (block / 2 - 1.6),
    });
  }

  // ---------------- меши
  const add = (mesh) => { if (mesh) group.add(mesh); return mesh; };

  const smallLamps = lamps.filter((l) => l.small);
  const tallLamps = lamps.filter((l) => !l.small);
  add(buildInstanced(lampPoleGeo, vcMat, tallLamps, true, true));
  add(buildInstanced(lampPoleGeo, vcMat, smallLamps.map((l) => ({ ...l, sy: 0.66, sx: 0.8, sz: 0.8 })), true, true));
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff2cc, emissive: 0xffe2a0, emissiveIntensity: 0.85, roughness: 0.4, toneMapped: false,
  });
  add(buildInstanced(lampHeadGeo, headMat, lampHeads, false, false));
  const poolMat = null;

  add(buildInstanced(tlGeo, vcMat, tlPoles, true, true));
  const tlLampMat = new THREE.MeshBasicMaterial({ color: 0x3fe07a, toneMapped: false });
  add(buildInstanced(tlLampGeo, tlLampMat, tlLamps, false, false));

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6a4c32, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, flatShading: true });
  add(buildInstanced(trunkGeo, trunkMat, trunks, true, true));
  add(buildInstanced(crownGeo, leafMat, crowns, true, true));
  const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  add(buildInstanced(bushGeo, bushMat, bushes, true, true));

  add(buildInstanced(benchGeo, vcMat, benches, true, true));
  add(buildInstanced(trashGeo, vcMat, trashes, true, true));
  add(buildInstanced(busStopGeo, vcMat, busStops, true, true));
  const stopGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c0, emissive: 0xffe2a0, emissiveIntensity: 0.8, roughness: 0.5,
  });
  add(buildInstanced(busStopGlowGeo, stopGlowMat, busStopGlow, false, false));
  add(buildInstanced(signGeo, vcMat, signs, true, true));
  add(buildInstanced(hydrantGeo, vcMat, hydrants, true, true));

  scene.add(group);

  // коллайдеры уличного декора: фонари, светофоры, деревья, лавочки, урны, остановки, знаки, гидранты
  const colliders = [];
  const pushC = (x, z, r, top, kind) => colliders.push({ x, z, r, top, kind });
  for (const l of lamps) pushC(l.x, l.z, l.small ? 0.24 : 0.32, (l.y || 0) + (l.small ? 5.4 : 8.2), 'lamp');
  for (const t of tlPoles) pushC(t.x, t.z, 0.24, (t.y || 0) + 5.8, 'trafficLight');
  for (const t of trunks) pushC(t.x, t.z, 0.42, (t.y || 0) + 3.2, 'tree');
  for (const b of benches) {
    const ox = Math.cos(b.ry) * 0.5, oz = -Math.sin(b.ry) * 0.5;
    pushC(b.x + ox, b.z + oz, 0.48, (b.y || 0) + 1.0, 'bench');
    pushC(b.x - ox, b.z - oz, 0.48, (b.y || 0) + 1.0, 'bench');
  }
  for (const t of trashes) pushC(t.x, t.z, 0.36, (t.y || 0) + 0.95, 'trash');
  for (const s of busStops) {
    const ox = Math.cos(s.ry) * 1.25, oz = -Math.sin(s.ry) * 1.25;
    pushC(s.x + ox, s.z + oz, 1.05, (s.y || 0) + 2.7, 'busStop');
    pushC(s.x - ox, s.z - oz, 1.05, (s.y || 0) + 2.7, 'busStop');
  }
  for (const s of signs) pushC(s.x, s.z, 0.18, (s.y || 0) + 2.6, 'sign');
  for (const h of hydrants) pushC(h.x, h.z, 0.26, (h.y || 0) + 0.8, 'hydrant');

  return {
    group,
    colliders,
    lampHeads,
    lamps,
    stats: {
      lamps: lamps.length, trafficLights: tlPoles.length, trees: trunks.length,
      bushes: bushes.length, benches: benches.length, busStops: busStops.length,
    },
    setNight(night) {
      headMat.emissiveIntensity = 0.85 + night * 1.8;
      stopGlowMat.emissiveIntensity = 0.8 + night * 1.4;
    },
    update(dt) { void dt; },
  };
}
