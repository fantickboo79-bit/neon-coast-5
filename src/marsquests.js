// marsquests.js — задания колонии на Марсе и пасхалка: ракета на Юпитер.
// Задания: 1) починить антенну связи; 2) собрать 5 марсианских кристаллов; 3) починить 3 кислородных клапана.
// Пасхалка: после всех заданий открывается ракета «Юпитер-1» → станция «Такса-1» у Юпитера с золотой Таксой и сундуком.
import * as THREE from 'three';
import { MARS_Y, MARS_Z } from './special_places.js';

const SAVE_KEY = 'gta6_marsquests_v1';
const JUPITER_X = 0, JUPITER_Z = -900;
const ANTENNA = { x: -52, z: MARS_Z - 14 };
const VALVES = [
  { x: -14, z: MARS_Z + 20 },
  { x: 18, z: MARS_Z - 6 },
  { x: -18, z: MARS_Z - 12 },
];
const CRYSTALS = [
  { x: 78, z: MARS_Z + 44 },
  { x: -74, z: MARS_Z + 62 },
  { x: 108, z: MARS_Z - 62 },
  { x: -96, z: MARS_Z - 84 },
  { x: 22, z: MARS_Z + 122 },
];
const JUPITER_ROCKET = { x: 70, z: MARS_Z + 22 };
const JUPITER_RETURN = { x: 16, z: JUPITER_Z + 10 };
const JUPITER_CHEST = { x: -10, z: JUPITER_Z - 8 };

function tint(geo, color) {
  if (geo.index) geo = geo.toNonIndexed();
  const c = new THREE.Color(color);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
const box = (w, h, d, x, y, z, c, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return tint(g, c);
};
const cyl = (rt, rb, h, seg, x, y, z, c, rx = 0, rz = 0) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return tint(g, c);
};
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1, seg = 12) => {
  const g = new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4));
  g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, c);
};

function mergeList(geos) {
  const nonIdx = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of nonIdx) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of nonIdx) {
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

function makeLabel(text, bg, fg, w = 512, h = 128) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = Math.floor(h * 0.46);
  while (size > 16) {
    g.font = `bold ${size}px Segoe UI, Arial, sans-serif`;
    if (g.measureText(text).width < w - 30) break;
    size -= 2;
  }
  g.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 });
}

function makeRocket(x, y, z, accent = 0xd83a2e, scale = 1) {
  const grp = new THREE.Group();
  const parts = [];
  parts.push(cyl(1.6, 1.75, 12, 16, 0, 6, 0, 0xf2f4f8));
  parts.push(cyl(1.64, 1.64, 0.8, 16, 0, 3.4, 0, accent));
  parts.push(cyl(1.62, 1.62, 0.4, 16, 0, 8.2, 0, accent));
  const nose = new THREE.ConeGeometry(1.6, 3.6, 16); nose.translate(0, 13.8, 0); parts.push(tint(nose, 0xf2f4f8));
  parts.push(cyl(0.7, 1.0, 1.3, 12, 0, 0.2, 0, 0x2a2f38));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    parts.push(box(0.26, 2.6, 1.8, Math.cos(a) * 2.0, 2.2, Math.sin(a) * 2.0, accent, -a + Math.PI / 2));
  }
  const mesh = new THREE.Mesh(mergeList(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45 }));
  mesh.castShadow = true;
  grp.add(mesh);
  grp.position.set(x, y, z);
  grp.scale.setScalar(scale);
  return grp;
}

export class MarsQuests {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.state = this.load();
    this.onJupiter = false;
    this.hintCd = 0;
    this._msgCd = 0;
    this.jupT = 0;
    this._buildMarsObjects();
    this._buildJupiter();
    this._refreshVisibility();
  }

  load() {
    const def = { antenna: false, crystals: [], valves: [], jupiterDone: false, visitedJupiter: false };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) Object.assign(def, JSON.parse(raw));
    } catch (e) { /* повреждённое сохранение — начинаем заново */ }
    if (!Array.isArray(def.crystals)) def.crystals = [];
    if (!Array.isArray(def.valves)) def.valves = [];
    return def;
  }
  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.state)); } catch (e) { /* приватный режим */ }
  }
  saveData() { return { ...this.state }; }
  loadData(d) {
    if (!d) return;
    this.state = { antenna: !!d.antenna, crystals: Array.isArray(d.crystals) ? [...d.crystals] : [], valves: Array.isArray(d.valves) ? [...d.valves] : [], jupiterDone: !!d.jupiterDone, visitedJupiter: !!d.visitedJupiter };
    this.save();
    this._refreshVisibility();
  }

  allDone() {
    return this.state.antenna && this.state.crystals.length >= CRYSTALS.length && this.state.valves.length >= VALVES.length;
  }

  // ------------------------------------------------------------ объекты на Марсе
  _buildMarsObjects() {
    const grp = new THREE.Group();
    grp.name = 'mars-quests';
    this.marsGroup = grp;
    this.scene.add(grp);

    // антенна связи (ремонт)
    const antGeo = [];
    antGeo.push(cyl(0.5, 0.7, 2.6, 10, 0, 1.3, 0, 0x8a96a3));
    antGeo.push(cyl(2.4, 2.8, 0.4, 16, 0, 2.8, 0, 0xdfe4ea));
    antGeo.push(box(0.3, 3.2, 0.3, 0, 4.4, 0, 0x9aa4b0));
    antGeo.push(box(3.0, 0.25, 0.25, 0, 6.0, 0, 0xcfd6de));
    const antMesh = new THREE.Mesh(mergeList(antGeo), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }));
    antMesh.position.set(ANTENNA.x, MARS_Y, ANTENNA.z);
    antMesh.castShadow = true;
    grp.add(antMesh);
    this.antennaMesh = antMesh;
    // маячок-индикатор: красный, пока не починена; зелёный после
    const antLamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false }));
    antLamp.position.set(ANTENNA.x, MARS_Y + 6.6, ANTENNA.z);
    grp.add(antLamp);
    this.antennaLamp = antLamp;

    // кислородные клапаны
    this.valveMeshes = [];
    for (let i = 0; i < VALVES.length; i++) {
      const v = VALVES[i];
      const vg = new THREE.Group();
      const parts = [];
      parts.push(cyl(0.28, 0.32, 1.5, 8, 0, 0.75, 0, 0x8a96a3));
      parts.push(cyl(0.5, 0.5, 0.35, 12, 0, 1.55, 0, 0xcfd6de));
      parts.push(box(1.0, 0.18, 0.18, 0, 1.55, 0, 0xc83a2a));
      parts.push(box(0.18, 0.18, 1.0, 0, 1.55, 0, 0xc83a2a));
      const m = new THREE.Mesh(mergeList(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }));
      m.castShadow = true;
      vg.add(m);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false }));
      lamp.position.y = 2.15;
      vg.add(lamp);
      vg.position.set(v.x, MARS_Y, v.z);
      grp.add(vg);
      this.valveMeshes.push({ group: vg, lamp });
    }

    // кристаллы
    this.crystalMeshes = [];
    const cMat = new THREE.MeshStandardMaterial({ color: 0x6ff0ff, emissive: 0x2ab8e8, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.92 });
    for (let i = 0; i < CRYSTALS.length; i++) {
      const c = CRYSTALS[i];
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), cMat.clone());
      m.scale.set(0.8, 1.5, 0.8);
      m.position.set(c.x, MARS_Y + 1.5, c.z);
      grp.add(m);
      const glow = new THREE.PointLight(0x6ff0ff, 6, 14, 1.8);
      glow.position.set(c.x, MARS_Y + 2.2, c.z);
      grp.add(glow);
      this.crystalMeshes.push({ mesh: m, light: glow, baseY: MARS_Y + 1.5 });
    }

    // ракета «Юпитер-1» на Марсе
    const jr = makeRocket(JUPITER_ROCKET.x, MARS_Y + 0.1, JUPITER_ROCKET.z, 0xe8a02a, 0.85);
    grp.add(jr);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(5, 5.6, 0.4, 20), new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.8 }));
    pad.position.set(JUPITER_ROCKET.x, MARS_Y + 0.2, JUPITER_ROCKET.z);
    grp.add(pad);
    const jl = new THREE.Mesh(new THREE.BoxGeometry(7, 1.4, 0.25), makeLabel('ЮПИТЕР-1', '#2a1a0a', '#ffd27a'));
    jl.position.set(JUPITER_ROCKET.x, MARS_Y + 3.0, JUPITER_ROCKET.z + 4.6);
    grp.add(jl);
  }

  // ------------------------------------------------------------ Юпитер
  _buildJupiter() {
    const grp = new THREE.Group();
    grp.name = 'jupiter-station';
    grp.position.set(JUPITER_X, MARS_Y, JUPITER_Z);
    grp.visible = false;
    this.scene.add(grp);
    this.jupiterGroup = grp;

    // сама планета — гигантская полосатая сфера внизу-вдали
    const bands = [];
    const palette = [0xc9a07a, 0xe8d2b0, 0xb07a54, 0xf0e0c4, 0x9a6a4a, 0xd8b890, 0xa87858, 0xead6b8];
    for (let i = 0; i < 10; i++) {
      const y = -300 + i * 34;
      bands.push(cyl(250, 250, 33, 32, 0, y, -240, palette[i % palette.length]));
    }
    const planet = new THREE.Mesh(mergeList(bands), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, emissive: 0x2a1a10, emissiveIntensity: 0.25 }));
    grp.add(planet);
    // большое красное пятно
    const spot = new THREE.Mesh(new THREE.SphereGeometry(34, 20, 14), new THREE.MeshStandardMaterial({ color: 0xc84a2a, roughness: 0.8, emissive: 0x6a1a08, emissiveIntensity: 0.5 }));
    spot.scale.set(1.5, 0.8, 0.4);
    spot.position.set(80, -150, 14);
    grp.add(spot);
    this.redSpot = spot;

    // платформа станции «Такса-1»
    const solid = [];
    solid.push(cyl(26, 28, 2.2, 28, 0, -1.1, 0, 0x5a6068));
    solid.push(cyl(22, 22, 0.3, 28, 0, 0.12, 0, 0x8a929c));
    // перила
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      solid.push(cyl(0.16, 0.18, 1.3, 6, Math.cos(a) * 25.4, 0.65, Math.sin(a) * 25.4, 0xcfd6de));
    }
    for (const yy of [0.75, 1.3]) {
      for (let k = 0; k < 32; k++) {
        const a0 = (k / 32) * Math.PI * 2, a1 = ((k + 1) / 32) * Math.PI * 2;
        const mx = (Math.cos(a0) + Math.cos(a1)) * 12.7, mz = (Math.sin(a0) + Math.sin(a1)) * 12.7;
        const len = Math.hypot(Math.cos(a1) - Math.cos(a0), Math.sin(a1) - Math.sin(a0)) * 25.4 + 0.1;
        solid.push(box(len, 0.14, 0.14, mx, yy, mz, 0xcfd6de, -Math.atan2(Math.sin(a1) - Math.sin(a0), Math.cos(a1) - Math.cos(a0))));
      }
    }
    // станция: купол-модуль, антенна, ящики
    solid.push(cyl(5.5, 6, 3.6, 16, -4, 2.0, -14, 0xe4e8ee));
    const domeG = new THREE.SphereGeometry(5.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); domeG.translate(-4, 3.8, -14); solid.push(tint(domeG, 0x9fd8ff));
    solid.push(cyl(0.3, 0.4, 7, 8, 10, 3.5, -16, 0x9aa4b0));
    solid.push(box(2.2, 1.4, 1.6, 14, 0.9, 4, 0x4a6a8a));
    solid.push(box(1.6, 1.1, 1.4, 11.4, 0.75, 5.2, 0x8a5a2a));
    // посадочная площадка под ракету
    solid.push(cyl(6, 6.4, 0.4, 20, JUPITER_RETURN.x, 0.2, JUPITER_RETURN.z, 0x34383e));
    const platMesh = new THREE.Mesh(mergeList(solid), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25 }));
    platMesh.castShadow = true;
    platMesh.receiveShadow = true;
    grp.add(platMesh);
    this.jupiterColliders = [
      { minX: JUPITER_X - 26, maxX: JUPITER_X + 26, minZ: JUPITER_Z - 26, maxZ: JUPITER_Z + 26, top: MARS_Y + 0.25, minY: MARS_Y - 3 },
    ];

    // Золотая Такса на постаменте — пасхалка
    const dogParts = [];
    const gold = 0xe8b02a;
    // постамент
    dogParts.push(box(4.2, 1.2, 4.2, 0, 0.6, 0, 0x3a3f48));
    dogParts.push(box(3.4, 0.5, 3.4, 0, 1.45, 0, 0x5a6068));
    // туловище, голова, уши, лапы, хвост
    dogParts.push(ball(1.5, 0, 4.2, 0, gold, 1.9, 0.9, 0.85, 14));
    dogParts.push(ball(1.05, 1.9, 5.6, 0, gold, 0.95, 0.95, 0.9, 14));
    dogParts.push(box(0.7, 1.5, 0.35, 1.5, 5.5, -0.75, 0x9a6a1a));
    dogParts.push(box(0.7, 1.5, 0.35, 1.5, 5.5, 0.75, 0x9a6a1a));
    dogParts.push(ball(0.45, 2.9, 5.35, 0, 0x1a1410, 1.3, 0.85, 0.85, 10));
    dogParts.push(ball(0.28, 2.05, 5.95, 0.45, 0x111111, 1, 1, 1, 8));
    dogParts.push(ball(0.28, 2.05, 5.95, -0.45, 0x111111, 1, 1, 1, 8));
    for (const [lx, lz] of [[-1.5, 0.7], [-1.5, -0.7], [1.5, 0.7], [1.5, -0.7]]) {
      dogParts.push(cyl(0.34, 0.3, 2.0, 8, lx, 2.7, lz, gold));
      dogParts.push(ball(0.38, lx + 0.15, 1.72, lz, gold, 1.2, 0.7, 1, 8));
    }
    dogParts.push(cyl(0.18, 0.12, 1.8, 8, -2.9, 5.0, 0, gold, 0, -0.9));
    const dogMesh = new THREE.Mesh(mergeList(dogParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.9, emissive: 0x4a3000, emissiveIntensity: 0.35 }));
    dogMesh.position.set(-10, 0.2, -8);
    dogMesh.rotation.y = 0.5;
    dogMesh.castShadow = true;
    grp.add(dogMesh);
    this.taksaStatue = dogMesh;
    const lbl = new THREE.Mesh(new THREE.BoxGeometry(6, 1.3, 0.2), makeLabel('ВЕЛИКАЯ ТАКСА ЮПИТЕРА', '#1a1408', '#ffe08a'));
    lbl.position.set(-10, 9.2, -8);
    grp.add(lbl);

    // сундук с наградой
    const chest = new THREE.Group();
    const chestM = new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.6, metalness: 0.3 });
    const chestG = new THREE.MeshStandardMaterial({ color: 0xe8b02a, roughness: 0.3, metalness: 0.9 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.5), chestM); base.position.y = 0.55; chest.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 1.6), chestG); lid.position.y = 1.25; chest.add(lid);
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2), chestG); lock.position.set(0, 0.9, 0.8); chest.add(lock);
    chest.position.set(JUPITER_CHEST.x, 0.25, JUPITER_CHEST.z);
    chest.rotation.y = 0.4;
    grp.add(chest);
    this.jupiterChest = chest;
    this.chestOpen = false;

    // ракета возврата
    const retRocket = makeRocket(JUPITER_RETURN.x, 0.4, JUPITER_RETURN.z, 0xe8a02a, 0.85);
    grp.add(retRocket);

    // звёзды вокруг Юпитера (несколько крупных светящихся точек)
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 220; i++) {
      const a = (i * 2.399) % (Math.PI * 2), r = 60 + ((i * 37) % 180);
      const y = -80 + ((i * 53) % 220);
      starPos.push(Math.cos(a) * r, y, -120 + Math.sin(a) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xfff4d8, size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.9 }));
    grp.add(stars);

    // свет
    const light = new THREE.PointLight(0xffd8a8, 0, 160, 1.3);
    light.position.set(0, 26, 0);
    grp.add(light);
    this.jupiterLight = light;

    // возвратная ракета на Юпитере (визуал)
    const jrLabel = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.1, 0.22), makeLabel('НАЗАД НА МАРС', '#0a1a2a', '#9fe2ff'));
    jrLabel.position.set(JUPITER_RETURN.x, 2.6, JUPITER_RETURN.z + 3.8);
    grp.add(jrLabel);
  }

  // ------------------------------------------------------------ видимость
  _refreshVisibility() {
    const g = this.game;
    const onMars = !!(g.special && g.special.onMars);
    this.marsGroup.visible = onMars && !this.onJupiter;
    this.jupiterGroup.visible = onMars && this.onJupiter;
    if (this.jupiterLight) this.jupiterLight.intensity = (onMars && this.onJupiter) ? 240 : 0;
    // индикаторы заданий
    if (this.antennaLamp) this.antennaLamp.material.color.setHex(this.state.antenna ? 0x3aff7a : 0xff3a3a);
    for (let i = 0; i < this.valveMeshes.length; i++) {
      const done = this.state.valves.includes(i);
      this.valveMeshes[i].lamp.material.color.setHex(done ? 0x3aff7a : 0xff3a3a);
      this.valveMeshes[i].group.visible = !done;
    }
    for (let i = 0; i < this.crystalMeshes.length; i++) {
      const done = this.state.crystals.includes(i);
      this.crystalMeshes[i].mesh.visible = !done;
      this.crystalMeshes[i].light.visible = !done;
    }
    if (this.jupiterChest) this.jupiterChest.visible = !this.state.jupiterDone;
  }

  // ------------------------------------------------------------ взаимодействие (E)
  tryInteract() {
    const g = this.game;
    const p = g.player;
    if (!g.special || !g.special.onMars || p.inVehicle) return false;
    const px = p.position.x, pz = p.position.z;
    if (this.onJupiter) {
      // сундук с наградой
      if (!this.state.jupiterDone && Math.hypot(px - JUPITER_CHEST.x, pz - JUPITER_CHEST.z) < 3.4) {
        this.state.jupiterDone = true;
        this.chestOpen = true;
        this.save();
        g.cash += 25000;
        g.missionsDone = (g.missionsDone || 0) + 1;
        g.audio.cash?.();
        g.audio.achievement?.();
        g.audio.missionComplete?.();
        g.updateStats?.();
        g.hud.notify('Сундук Великой Таксы открыт! Внутри: +TC 25 000 и запас марсианских пряников');
        g.hud.hint('Пасхалка найдена: станция «Такса-1» у Юпитера. Возвращайся на ракете на Марс.', 7);
        this._refreshVisibility();
        g.saveGame?.();
        return true;
      }
      // ракета назад на Марс
      if (Math.hypot(px - JUPITER_RETURN.x, pz - JUPITER_RETURN.z) < 5.2) {
        this._leaveJupiter();
        return true;
      }
      return false;
    }
    // --- Марс ---
    // антенна
    if (!this.state.antenna && Math.hypot(px - ANTENNA.x, pz - ANTENNA.z) < 5.5) {
      this.state.antenna = true;
      this.save();
      g.cash += 800;
      g.audio.cash?.();
      g.audio.goBeep?.();
      g.updateStats?.();
      g.hud.notify('Антенна связи починена! Задание «Связь с Землёй» выполнено: +TC 800');
      this._checkAllDone();
      this._refreshVisibility();
      g.saveGame?.();
      return true;
    }
    // кислородные клапаны
    for (let i = 0; i < VALVES.length; i++) {
      if (this.state.valves.includes(i)) continue;
      if (Math.hypot(px - VALVES[i].x, pz - VALVES[i].z) < 3.4) {
        this.state.valves.push(i);
        this.save();
        g.cash += 400;
        g.audio.cash?.();
        g.audio.goBeep?.();
        g.updateStats?.();
        g.hud.notify(`Кислородный клапан починен (${this.state.valves.length}/${VALVES.length}): +TC 400`);
        this._checkAllDone();
        this._refreshVisibility();
        g.saveGame?.();
        return true;
      }
    }
    // кристаллы (можно и просто подойти — ловятся в update)
    // ракета «Юпитер-1»
    if (Math.hypot(px - JUPITER_ROCKET.x, pz - JUPITER_ROCKET.z) < 5.2) {
      if (this.allDone()) {
        this._launchJupiter();
      } else {
        const left = [];
        if (!this.state.antenna) left.push('починить антенну связи');
        if (this.state.crystals.length < CRYSTALS.length) left.push(`собрать кристаллы (${this.state.crystals.length}/${CRYSTALS.length})`);
        if (this.state.valves.length < VALVES.length) left.push(`починить клапаны (${this.state.valves.length}/${VALVES.length})`);
        g.hud.notify(`Ракета «Юпитер-1» заблокирована. Осталось: ${left.join(', ')}`);
        g.audio.hit?.();
      }
      return true;
    }
    return false;
  }

  _checkAllDone() {
    const g = this.game;
    if (!this.allDone() || this._allNotified) return;
    this._allNotified = true;
    g.cash += 2000;
    g.audio.missionComplete?.();
    g.audio.cash?.();
    g.updateStats?.();
    g.hud.notify('Все задания Марса выполнены! +TC 2000 · Ракета «Юпитер-1» открыта (восточная площадка)');
    g.hud.hint('Ракета «Юпитер-1» ждёт на востоке колонии. Пасхалка!', 6);
    g.saveGame?.();
  }

  // ------------------------------------------------------------ полёт на Юпитер
  _launchJupiter() {
    const g = this.game;
    const p = g.player;
    this.onJupiter = true;
    this.state.visitedJupiter = true;
    this.save();
    p.position.set(JUPITER_RETURN.x - 5, MARS_Y, JUPITER_RETURN.z + 4);
    p.position.y = MARS_Y;
    p.vel.set(0, 0, 0); p.vy = 0; p.onGround = true;
    p.group.position.copy(p.position);
    g.yaw = Math.PI * 0.9; g.pitch = 0.1;
    g.camDistTarget = 8.2; g.camDist = 8.2;
    g.camera.position.set(p.position.x, p.position.y + 4, p.position.z + 9);
    this._refreshVisibility();
    g.hud.notify('ВЫ НА ЮПИТЕРЕ! Станция «Такса-1» · Великая Такса и её сундук ждут');
    g.hud.hint('Юпитер: <b>E</b> у сундука — открыть награду · ракета — назад на Марс', 7);
    g.audio.horn?.();
    g.audio.rocketLaunch?.();
    this.hintCd = 0;
  }

  _leaveJupiter() {
    const g = this.game;
    const p = g.player;
    this.onJupiter = false;
    p.position.set(JUPITER_ROCKET.x - 5, MARS_Y, JUPITER_ROCKET.z + 4);
    p.position.y = MARS_Y;
    p.vel.set(0, 0, 0); p.vy = 0; p.onGround = true;
    p.group.position.copy(p.position);
    g.yaw = Math.PI * 0.9; g.pitch = 0.1;
    g.camera.position.set(p.position.x, p.position.y + 4, p.position.z + 9);
    this._refreshVisibility();
    g.hud.notify('Вы вернулись на Марс с Юпитера');
    g.audio.horn?.();
    this.hintCd = 0;
  }

  onLeftMars() {
    this.onJupiter = false;
    this._refreshVisibility();
  }

  // ------------------------------------------------------------ покадровое обновление
  update(dt) {
    const g = this.game;
    if (!g || !g.special || !g.special.onMars) return;
    this.hintCd = Math.max(0, this.hintCd - dt);
    this._msgCd = Math.max(0, this._msgCd - dt);
    const p = g.player.position;
    this._refreshVisibility();

    if (this.onJupiter) {
      this.jupT += dt;
      if (this.taksaStatue) this.taksaStatue.rotation.y = 0.5 + Math.sin(this.jupT * 0.6) * 0.25;
      if (this.redSpot) this.redSpot.rotation.z = Math.sin(this.jupT * 0.15) * 0.08;
      if (this.hintCd <= 0 && !g.player.inVehicle) {
        if (!this.state.jupiterDone && Math.hypot(p.x - JUPITER_CHEST.x, p.z - JUPITER_CHEST.z) < 4.5) {
          g.hud.hint('Сундук Великой Таксы: <b>E</b> — открыть', 2.2); this.hintCd = 4;
        } else if (Math.hypot(p.x - JUPITER_RETURN.x, p.z - JUPITER_RETURN.z) < 7) {
          g.hud.hint('Ракета: <b>E</b> — вернуться на Марс', 2.2); this.hintCd = 4;
        }
      }
      // нельзя упасть с платформы в открытый космос: возвращаем на край
      const d = Math.hypot(p.x - JUPITER_X, p.z - JUPITER_Z);
      if (d > 25.5) {
        const k = 25.5 / d;
        p.position.x = JUPITER_X + (p.x - JUPITER_X) * k;
        p.position.z = JUPITER_Z + (p.z - JUPITER_Z) * k;
        p.position.y = MARS_Y;
      }
      return;
    }

    // --- Марс: сбор кристаллов и вращение
    const t = g.time || 0;
    for (let i = 0; i < CRYSTALS.length; i++) {
      const cm = this.crystalMeshes[i];
      if (this.state.crystals.includes(i)) continue;
      cm.mesh.rotation.y = t * 1.6 + i;
      cm.mesh.position.y = cm.baseY + Math.sin(t * 2.2 + i) * 0.25;
      const d = Math.hypot(p.x - CRYSTALS[i].x, p.z - CRYSTALS[i].z);
      if (d < 2.4) {
        this.state.crystals.push(i);
        this.save();
        g.cash += 250;
        g.audio.cash?.();
        g.audio.goBeep?.();
        g.updateStats?.();
        g.hud.notify(`Марсианский кристалл собран (${this.state.crystals.length}/${CRYSTALS.length}): +TC 250`);
        this._checkAllDone();
        this._refreshVisibility();
        g.saveGame?.();
      }
    }

    if (this.hintCd <= 0 && !g.player.inVehicle) {
      if (!this.state.antenna && Math.hypot(p.x - ANTENNA.x, p.z - ANTENNA.z) < 8) {
        g.hud.hint('Антенна связи: <b>E</b> — починить', 2.2); this.hintCd = 4;
      } else if (this.valveMeshes.some((vm, i) => !this.state.valves.includes(i) && vm.group.visible && Math.hypot(p.x - VALVES[i].x, p.z - VALVES[i].z) < 6)) {
        g.hud.hint('Кислородный клапан: <b>E</b> — починить', 2.2); this.hintCd = 4;
      } else if (Math.hypot(p.x - JUPITER_ROCKET.x, p.z - JUPITER_ROCKET.z) < 8) {
        g.hud.hint(this.allDone() ? 'Ракета «Юпитер-1»: <b>E</b> — лететь на Юпитер' : 'Ракета «Юпитер-1»: заблокирована до выполнения заданий Марса', 2.4); this.hintCd = 4;
      }
    }
  }
}
