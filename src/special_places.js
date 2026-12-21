// special_places.js — Подмышкино (голодные дети + босс), Ляпиково (люди-ляпики), Пупкино → Марс (Илон Маск, ИИ-компания)
import * as THREE from 'three';
import { Character, Ped, resolveCircle } from './actors.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;
export const MARS_Y = 600;
export const MARS_Z = 900;
export const AI_SAVE_KEY = 'gta6_ai_v1';

export function defaultAI() {
  return {
    founded: false, name: 'ПУПКИН ИНТЕЛЛЕКТ', level: 0, research: 0,
    engineers: 0, clusters: 0, money: 0, created: false, agi: false,
    tests: 0, metElon: false, marsLiving: false,
  };
}
export function aiNeed(level) { return Math.round(45 * Math.pow(1.5, level)); }
export function aiHireCost(n) { return Math.round(250 * Math.pow(1.38, n)); }
export function aiClusterCost(n) { return Math.round(600 * Math.pow(1.48, n)); }
export function aiResearchRate(ai) {
  const helper = ai.level >= 3 ? 1.25 : 1;
  return (2.4 + ai.engineers * 1.4) * (1 + ai.clusters * 1.0) * (1 + ai.level * 0.1) * helper;
}
export function aiIncomeRate(ai) { return ai.level * ai.level * 0.45; }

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
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, c);
};

function makeLabel(text, bg = '#1b2440', fg = '#fff4d0', w = 512, h = 128) {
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
  return { tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }) };
}

function makeBubbleSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 80;
  const g = c.getContext('2d');
  g.fillStyle = '#fff7d6'; g.strokeStyle = '#8a5a2a'; g.lineWidth = 6;
  g.beginPath(); g.roundRect(6, 6, 244, 58, 18); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(112, 62); g.lineTo(128, 78); g.lineTo(142, 62); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#8a1f1f'; g.font = 'bold 30px Segoe UI, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.4, 0.75, 1);
  return sp;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SpecialPlaces {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.rng = mulberry32(777);
    this.onMars = false;
    this.cinematic = null;
    this.kids = [];
    this.blobs = [];
    this.boss = null;
    this.bossActive = false;
    this.bossDead = false;
    this.fedCount = 0;
    this.hintCd = 0;
    this.elonTalk = 0;
    this.marsColliders = [];
    this.zhenyaDone = false;
    this.zhenyaTauntCd = 0;
    this.zhenyaShootCd = 2;
    this.zhenyaLudmaCd = 0;
    this.ai = this.loadAI();
    this.elonLines = [
      'Илон Маск: «Добро пожаловать на Марс, среди своих!»',
      'Илон Маск: «Здесь нужна не ракета, а ИИ-компания. Открой H → ИИ-ЛАБ.»',
      'Илон Маск: «Нанимай инженеров, закупай кластеры и обучай свою модель.»',
    ];
    game.marsLiving = false;
    this.buildUI();
    this.buildMars();
    this.spawnPodmyshkino();
    this.spawnLyapikovo();
    this.podCenter = { x: 60, z: -800 };
  }

  loadAI() {
    const d = defaultAI();
    try {
      const raw = localStorage.getItem(AI_SAVE_KEY);
      if (raw) Object.assign(d, JSON.parse(raw));
    } catch (e) { /* повреждённое сохранение — начинаем заново */ }
    this.syncFlags();
    return d;
  }
  syncFlags() {
    const g = this.game;
    if (this.ai && this.ai.metElon) g.metElon = true;
    if (this.ai && this.ai.marsLiving) g.marsLiving = true;
  }
  saveAI() {
    try { localStorage.setItem(AI_SAVE_KEY, JSON.stringify(this.ai)); } catch (e) { /* приватный режим */ }
  }

  // ------------------------------------------------------------ UI (полоса босса, затемнение)
  buildUI() {
    const bar = document.createElement('div');
    bar.id = 'bossbar';
    bar.style.cssText = 'position:fixed;top:78px;left:50%;transform:translateX(-50%);width:min(460px,60vw);z-index:40;pointer-events:none;display:none;font-family:Segoe UI,Arial,sans-serif;';
    bar.innerHTML = '<div class="js-name" style="color:#ffd9a0;font-weight:800;font-size:13px;letter-spacing:.06em;text-shadow:0 2px 6px #000;text-align:center;margin-bottom:4px;">ОГРОМНЫЙ ГОЛОДНЫЙ РЕБЁНОК</div>'
      + '<div style="height:14px;background:rgba(10,8,8,.72);border:1px solid rgba(255,180,90,.6);border-radius:7px;overflow:hidden;"><div class="js-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#ff5a2a,#ffb347);"></div></div>';
    document.body.appendChild(bar);
    this.bossBar = bar;
    this.bossFill = bar.querySelector('.js-fill');
    const fade = document.createElement('div');
    fade.id = 'marsfade';
    fade.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease;z-index:70;';
    document.body.appendChild(fade);
    this.fadeEl = fade;
  }

  // ------------------------------------------------------------ Марс
  buildMars() {
    const g = new THREE.Group();
    g.name = 'mars-colony';
    g.position.set(0, MARS_Y, MARS_Z);
    g.visible = false;
    this.scene.add(g);
    this.marsGroup = g;

    const solid = [];
    const glow = [];
    // грунт Марса
    solid.push(cyl(420, 440, 6, 48, 0, -3.05, 0, 0xa8432a));
    // пятна и кратеры
    const r = mulberry32(4242);
    for (let i = 0; i < 70; i++) {
      const a = r() * TAU, rr = 30 + r() * 360;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const s = 6 + r() * 22;
      solid.push(cyl(s, s, 0.1, 10, x, 0.02, z, r() > 0.5 ? 0x8f3622 : 0xb9563a));
    }
    for (let i = 0; i < 14; i++) {
      const a = r() * TAU, rr = 90 + r() * 280;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const s = 10 + r() * 16;
      solid.push(cyl(s, s * 1.12, 2.2, 14, x, -0.9, z, 0x7a2e1e));
    }
    // камни
    for (let i = 0; i < 80; i++) {
      const a = r() * TAU, rr = 26 + r() * 330;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const s = 0.6 + r() * 2.4;
      const rock = new THREE.DodecahedronGeometry(s, 0);
      rock.rotateY(r() * 3); rock.rotateX(r() * 3);
      rock.translate(x, s * 0.4, z);
      solid.push(tint(rock, r() > 0.5 ? 0x7a3324 : 0x994430));
    }

    // посадочная площадка (куда садится ракета с Земли)
    solid.push(cyl(13, 14, 0.5, 20, 42, 0.25, -34, 0x5a5f66));
    solid.push(cyl(10, 10, 0.15, 20, 42, 0.56, -34, 0x34383e));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      glow.push(ball(0.4, 42 + Math.cos(a) * 11.5, 0.7, -34 + Math.sin(a) * 11.5, 0xffa040));
    }
    this.marsColliders.push({ minX: 42 - 3, maxX: 42 + 3, minZ: MARS_Z - 34 - 3, maxZ: MARS_Z - 34 + 3, top: MARS_Y + 32, minY: MARS_Y - 2 });

    // купол-жилой модуль
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(16, 28, 14, 0, TAU, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
    );
    dome.position.set(0, 0, 0);
    g.add(dome);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.4, metalness: 0.6 });
    for (const yy of [6, 11]) {
      const rr = Math.sqrt(16 * 16 - yy * yy);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.22, 6, 36), frameMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = yy;
      g.add(ring);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(16, 0.16, 5, 24, Math.PI / 2), frameMat);
      rib.rotation.y = a;
      g.add(rib);
    }
    // пол и внутренности купола
    solid.push(cyl(16, 16.2, 0.3, 24, 0, 0.15, 0, 0xc8cfd8));
    solid.push(cyl(6, 6, 0.1, 16, 0, 0.35, 0, 0x7a8a9a));
    // кровати-капсулы (жить на Марсе)
    for (const bx of [-8.5, -5.2]) {
      solid.push(box(2.4, 1.0, 4.8, bx, 0.75, -3.5, 0xe8ecf2));
      solid.push(box(2.1, 0.25, 4.2, bx, 1.32, -3.5, 0x4a7aa8));
      solid.push(box(2.3, 0.8, 0.3, bx, 1.05, -5.8, 0x9aa6b4));
    }
    // стол, растения в гидропонике, консоли
    solid.push(cyl(1.5, 1.5, 0.9, 10, 5, 0.55, 2, 0xdfe4ea));
    solid.push(cyl(0.2, 0.25, 1.0, 6, 5, 1.45, 2, 0x8a96a3));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU;
      solid.push(box(1.4, 0.8, 1.4, 10 + Math.cos(a) * 3.2, 0.5, -6 + Math.sin(a) * 3.2, 0x4a6a4a));
      solid.push(ball(0.6, 10 + Math.cos(a) * 3.2, 1.3, -6 + Math.sin(a) * 3.2, 0x3f9a4a));
    }
    for (let k = 0; k < 3; k++) {
      solid.push(box(2.2, 1.8, 0.6, -3 + k * 3, 1.2, 11, 0x34404e));
      glow.push(box(1.8, 1.1, 0.1, -3 + k * 3, 1.35, 10.65, k === 1 ? 0x8fffd0 : 0x8fd4ff));
    }
    // входной шлюз
    solid.push(box(4.2, 0.35, 3.6, 0, 0.2, 17.4, 0xb8c0ca));
    solid.push(box(3.2, 2.8, 0.4, 0, 1.6, 15.9, 0xd8dde4));
    glow.push(box(1.4, 2.0, 0.1, 0, 1.5, 16.13, 0x9fe2ff));
    const airlock = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 3.0, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xc2cad4, roughness: 0.5, metalness: 0.3 })
    );
    airlock.position.set(0, 1.5, 18.4);
    airlock.castShadow = true;
    g.add(airlock);
    this.bedPos = new THREE.Vector3(-6.8, MARS_Y, MARS_Z - 3.5);
    this.domeDoor = new THREE.Vector3(0, MARS_Y, MARS_Z + 17);

    // здание ИИ-лаборатории
    solid.push(box(15, 6.4, 11, -30, 3.2, 10, 0xe4e8ee));
    solid.push(box(16, 0.6, 12, -30, 6.6, 10, 0xc8d0da));
    for (const sx of [-1, 1]) {
      for (let k = -2; k <= 2; k++) glow.push(box(1.8, 1.4, 0.14, -30 + k * 2.6, 3.6, 10 + sx * 5.56, 0x8fd4ff));
    }
    solid.push(box(2.0, 2.8, 0.2, -30, 1.5, 15.62, 0x3a4452));
    glow.push(box(3.2, 0.5, 0.18, -30, 7.4, 15.55, 0x9f7aff));
    const aiLbl = makeLabel('ИИ-ЛАБ · ПУПКИН ИНТЕЛЛЕКТ', '#1d1340', '#e2d4ff');
    const aiSign = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 0.3), aiLbl.mat);
    aiSign.position.set(-30, 8.6, 15.4);
    g.add(aiSign);
    this.marsColliders.push({ minX: -30 - 7.5, maxX: -30 + 7.5, minZ: MARS_Z + 10 - 5.5, maxZ: MARS_Z + 10 + 5.5, top: MARS_Y + 7.2, minY: MARS_Y - 0.5 });

    // солнечные панели и антенна
    for (let k = 0; k < 5; k++) {
      const px = 18 + k * 3.4, pz = 20;
      solid.push(cyl(0.12, 0.14, 2.2, 6, px, 1.1, pz, 0x8a96a3));
      const panel = box(3.0, 0.12, 4.2, px, 2.4, pz, 0x1a3a8a);
      solid.push(panel);
    }
    solid.push(cyl(0.3, 0.4, 7, 8, -52, 3.5, -14, 0x9aa4b0));
    const dish = new THREE.Mesh(new THREE.SphereGeometry(3.2, 14, 10, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2e6ec, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
    dish.position.set(-52, 9.5, -14); dish.rotation.set(-1.1, 0.7, 0); g.add(dish);
    // марсоход
    solid.push(box(2.4, 0.8, 3.8, 24, 1.0, 8, 0xd8dde4));
    solid.push(box(1.6, 0.6, 1.6, 24, 1.7, 8.6, 0x34404e));
    for (const wx of [-1.5, 1.5]) for (const wz of [-1.2, 1.2]) {
      solid.push(cyl(0.55, 0.55, 0.45, 10, 24 + wx, 0.55, 8 + wz, 0x1a1c20, 0, Math.PI / 2));
    }
    glow.push(box(0.3, 0.2, 0.1, 24, 1.7, 10.4, 0xfff2c8));
    this.marsColliders.push({ minX: 24 - 1.4, maxX: 24 + 1.4, minZ: MARS_Z + 8 - 2.1, maxZ: MARS_Z + 8 + 2.1, top: MARS_Y + 2.2, minY: MARS_Y - 0.5 });

    // табличка колонии
    const colLbl = makeLabel('МАРС · КОЛОНИЯ «ПУПКИНО-1»', '#5a1f14', '#ffe9c8');
    const colSign = new THREE.Mesh(new THREE.BoxGeometry(15, 2.6, 0.35), colLbl.mat);
    colSign.position.set(0, 7.8, 26);
    g.add(colSign);
    for (const sx of [-5.6, 5.6]) solid.push(cyl(0.2, 0.28, 6.6, 6, sx, 3.3, 26, 0x8a96a3));

    // ракета на Марсе (стоит на площадке, можно вернуться на Землю)
    const mr = new THREE.Group();
    mr.position.set(42, 0.6, -34);
    const rmW = new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.35, metalness: 0.55 });
    const rmR = new THREE.MeshStandardMaterial({ color: 0xd83a2e, roughness: 0.45, metalness: 0.35 });
    const addM = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; mr.add(m); return m; };
    addM(new THREE.CylinderGeometry(2.1, 2.25, 16, 16), rmW, 8);
    addM(new THREE.CylinderGeometry(2.14, 2.14, 0.9, 16), rmR, 4.4);
    addM(new THREE.ConeGeometry(2.1, 4.6, 16), rmW, 18.3);
    addM(new THREE.CylinderGeometry(0.9, 1.3, 1.6, 12), new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.6, metalness: 0.5 }), 0.2);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + Math.PI / 4;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.2, 2.2), rmR);
      fin.position.set(Math.cos(a) * 2.5, 2.6, Math.sin(a) * 2.5);
      fin.rotation.y = -a + Math.PI / 2;
      mr.add(fin);
    }
    g.add(mr);
    this.marsRocket = mr;
    // мировая позиция ракеты на Марсе (marsGroup смещена на MARS_Y / MARS_Z)
    this.marsRocketWorld = new THREE.Vector3(42, MARS_Y + 0.6, MARS_Z - 34);

    // статичная геометрия Марса
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.05 });
    const mesh = new THREE.Mesh(mergeList(solid), mat);
    mesh.receiveShadow = true; mesh.castShadow = true;
    g.add(mesh);
    const gm = new THREE.Mesh(mergeList(glow), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.4 }));
    g.add(gm);

    // Илон Маск на Марсе
    const elon = new Character(this.scene, { x: 0, y: 0, z: 0, jacket: 0x15171c, pants: 0x101216, skin: 0xe8bfa0, hair: 0x3a2a1c });
    elon.group.scale.setScalar(1.12);
    elon.setPosition(-4.5, MARS_Y, MARS_Z + 8.5);
    elon.group.rotation.y = Math.PI;
    elon.group.visible = false;
    this.elon = elon;
    const nameSp = makeBubbleSprite('ИЛОН МАСК');
    nameSp.scale.set(3.0, 0.82, 1);
    nameSp.position.set(0, 2.55, 0);
    elon.group.add(nameSp);
    // бейдж xAI на груди
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.03), new THREE.MeshBasicMaterial({ color: 0xe8eef5 }));
    badge.position.set(0.12, 1.36, 0.14);
    elon.group.add(badge);

    // Женя — главная цель: враг на Марсе, строит ракеты. Убить может любой, кроме Лудмы
    const zhen = new Ped(this.scene, this.game.world, this.rng, {
      kind: 'zhenya', x: 0, z: 0, jacket: 0xb01c1c, pants: 0x1e2028, skin: 0xd8a07a, hair: 0x120e0c,
    });
    zhen.group.scale.setScalar(1.14);
    zhen._home = true;
    zhen.maxHp = 650; zhen.hp = 650; zhen.startHp = 650;
    zhen.speed = 0;
    zhen.pickTarget = () => {};
    zhen.setPosition(10, MARS_Y, MARS_Z + 13);
    zhen.target.set(10, 0, MARS_Z + 13);
    zhen.group.rotation.y = Math.PI * 0.75;
    zhen.group.visible = false;
    const zhenBubble = makeBubbleSprite('ЖЕНЯ · ВРАГ');
    zhenBubble.position.set(0, 2.55, 0);
    zhen.group.add(zhenBubble);
    zhen._nameBubble = zhenBubble;
    this.zhenya = zhen;
    this.game.peds.push(zhen);
    this.game.zhenya = { done: false };

    // свет Марса
    const marsLight = new THREE.PointLight(0xffc9a0, 0, 140, 1.4);
    marsLight.position.set(0, 22, 8);
    g.add(marsLight);
    this.marsLight = marsLight;
  }

  showMars(on) {
    this.onMars = on;
    if (!on && this.game.marsQuests) this.game.marsQuests.onLeftMars();
    this.marsGroup.visible = on;
    this.elon.group.visible = on;
    if (this.zhenya) this.zhenya.group.visible = on && !this.zhenya.dead && !this.zhenyaDone;
    this.marsLight.intensity = on ? 220 : 0;
  }

  // ------------------------------------------------------------ Женя — главная цель
  setZhenyaDone(done, silent = false) {
    this.zhenyaDone = !!done;
    this.game.zhenya = { done: this.zhenyaDone };
    const z = this.zhenya;
    if (z) {
      if (done) {
        if (!z.dead) { z.dead = true; z.state = 'dead'; z.group.rotation.z = Math.PI / 2; z.group.position.y += 0.25; }
        z.group.visible = false;
        if (z._nameBubble) z._nameBubble.visible = false;
      } else {
        z.dead = false; z.hp = z.maxHp; z.group.rotation.z = 0;
        z.group.visible = this.onMars;
        if (z._nameBubble) z._nameBubble.visible = true;
      }
    }
    if (!silent) this.saveAI();
  }

  onZhenyaDown() {
    if (this.zhenyaDone) return;
    this.zhenyaDone = true;
    const g = this.game;
    g.zhenya = { done: true };
    this.setZhenyaDone(true, true);
    g.missionsDone = (g.missionsDone || 0) + 1;
    g.cash += 50000;
    g.kills = (g.kills || 0) + 1;
    g.audio.cash?.();
    g.updateStats?.();
    g.hud.notify('ЦЕЛЬ ВЫПОЛНЕНА: ЖЕНЯ УНИЧТОЖЕН! Награда: +TC 50 000. Марс твой!');
    g.audio.achievement?.();
    g.audio.missionComplete?.();
    g.audio.cashRegister?.();
    g.hud.hint('Женя повержен! Главная цель выполнена — можно вернуться на Землю ракетой.', 8);
    g.saveGame?.();
  }

  talkZhenya() {
    const g = this.game;
    const ludma = g.charId === 'ludma';
    const lines = ludma
      ? ['Женя: «Лудма, брат! Ты чего прилетел? Я тут ракеты строю, всё под контролем».', 'Женя: «Слышал, Алексей на тебя зуб точит. Ты его первым вали, а я прикрою».']
      : ['Женя: «Ты за мной, Алексей? Зря прилетел — я тут главный».', 'Женя: «Хочешь меня уничтожить? Попробуй! У меня ракеты, а у тебя что?»', 'Женя: «Илон — мой должник. Ты вообще кто такой?»'];
    g.hud.notify(lines[(this._zhenyaTalk = (this._zhenyaTalk || 0) + 1) % lines.length]);
  }

  updateZhenya(dt) {
    const g = this.game;
    const z = this.zhenya;
    if (!z) return;
    this.zhenyaLudmaCd = Math.max(0, this.zhenyaLudmaCd - dt);
    if (g._zhenyaLudmaMsgCd > 0) g._zhenyaLudmaMsgCd -= dt;
    if (z.dead || this.zhenyaDone) {
      if (z.dead && !this.zhenyaDone && g.charId !== 'ludma') this.onZhenyaDown();
      return;
    }
    if (!this.onMars) return;
    const p = g.player.position;
    const dx = p.x - z.position.x, dz = p.z - z.position.z;
    const dist = Math.hypot(dx, dz);
    // всегда разворачивается к игроку
    if (dist < 70) {
      z.heading = Math.atan2(dz, dx);
      z.group.rotation.y = Math.PI / 2 - z.heading;
    }
    if (z._nameBubble) z._nameBubble.visible = dist < 60;
    const ludma = g.charId === 'ludma';
    if (dist < 46) {
      this.zhenyaTauntCd -= dt;
      if (this.zhenyaTauntCd <= 0) {
        this.zhenyaTauntCd = 9 + Math.random() * 5;
        const taunts = ludma
          ? ['Женя: «Лудма, брат, осторожнее с ракетой!»', 'Женя: «Тут Илон надоел со своей ИИ-компанией».', 'Женя: «Алексей точно хочет меня прикончить. Не дай ему!»']
          : ['Женя: «Ты зря прилетел на Марс!»', 'Женя: «Сейчас узнаешь, кто тут строит ракеты!»', 'Женя: «Илон меня не сдаст!»', 'Женя: «Уничтожь меня — и Марс твой! Ха-ха!»'];
        g.hud.notify(taunts[Math.floor(Math.random() * taunts.length)]);
      }
    }
    if (ludma) return;
    // Женя отстреливается из пистолета, если игрок подошёл близко
    this.zhenyaShootCd -= dt;
    if (dist < 34 && dist > 2.8 && this.zhenyaShootCd <= 0) {
      this.zhenyaShootCd = 1.25 + Math.random() * 0.5;
      const from = new THREE.Vector3(z.position.x, z.position.y + 1.35, z.position.z);
      const to = new THREE.Vector3(p.x, p.y + 1.15, p.z);
      g.spawnTracer(from, to);
      g.flashMuzzle(from);
      g.audio.shot('pistol');
      if (Math.random() < 0.6) g.damagePlayer(4 + Math.random() * 4);
    }
  }

  // ------------------------------------------------------------ Подмышкино: 10 голодных детей
  spawnPodmyshkino() {
    const w = this.game.world;
    const poi = (w.pois && w.pois.podmyshkino) || {};
    const kc = poi.kids || { x: 60, z: -796 };
    const cx = 60, cz = -800;
    this.podCenter = { x: cx, z: cz };
    const skins = [0xe6bb92, 0xd9a67c, 0xc08a62, 0xf0c9a4, 0xb87c54];
    const jackets = [0x6a5a4a, 0x5a5f4a, 0x7a4a3a, 0x4a5a6a, 0x7a6a3a];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const r = 5 + (i % 3) * 3.2;
      const kid = new Ped(this.scene, w, this.rng, {
        kind: 'hungry', x: kc.x + Math.cos(a) * r, z: kc.z + Math.sin(a) * r,
        skin: skins[i % skins.length], jacket: jackets[i % jackets.length], pants: 0x3a3028, hair: 0x2b1d12,
      });
      kid._noGore = true;
      kid._home = true;
      kid.maxHp = 70; kid.hp = 70; kid.startHp = 70;
      kid.speed = 1.3 + this.rng() * 0.5;
      kid.group.scale.setScalar(0.72 + (i % 3) * 0.03);
      kid.position.set(kc.x + Math.cos(a) * r, 0.42, kc.z + Math.sin(a) * r);
      kid.pickTarget = (world) => {
        const a2 = Math.random() * TAU, rr = 4 + Math.random() * 20;
        kid.target.set(cx + Math.cos(a2) * rr, 0, cz + Math.sin(a2) * rr * 0.72);
      };
      kid.target.set(kc.x + Math.cos(a) * r, 0, kc.z + Math.sin(a) * r);
      kid.fed = false;
      kid.defeated = false;
      kid.askTimer = 1.5 + this.rng() * 8;
      const bub = makeBubbleSprite('ДАЙ ЕДЫ!');
      bub.position.set(0, 2.35, 0);
      bub.visible = false;
      kid.group.add(bub);
      kid.bubble = bub;
      this.kids.push(kid);
      this.game.peds.push(kid);
    }
    this.rocketEarth = poi.rocket || { x: -706, z: 604 };
    this.rocketObj = this.scene.getObjectByName('pupkino-rocket') || null;
  }

  spawnBoss() {
    if (this.boss) { this.bossActive = true; return; }
    const poi = (this.game.world.pois && this.game.world.pois.podmyshkino) || {};
    const bc = poi.boss || { x: 40, z: -776 };
    const boss = new Ped(this.scene, this.game.world, this.rng, {
      kind: 'boss', x: bc.x, z: bc.z, skin: 0xe2b48c, jacket: 0x8a6a3a, pants: 0x4a3a2a, hair: 0x2b1d12,
    });
    boss._noGore = true;
    boss._home = true;
    boss.maxHp = 12000; boss.hp = 12000;
    boss.speed = 3.6;
    boss.group.scale.setScalar(3.4);
    boss.position.set(bc.x, 0.42, bc.z);
    boss.pickTarget = () => {};
    this.bossHome = { x: bc.x, z: bc.z };

    // улучшенная модель: огромное пузо, рваная футболка, злые брови, слёзы, поварской колпак и гигантская ложка
    const cloth = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.86 });
    const skinM = new THREE.MeshStandardMaterial({ color: 0xe2b48c, roughness: 0.7 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85 });
    const steelM = new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.3, metalness: 0.8 });
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), cloth);
    belly.scale.set(1.08, 0.98, 1.0);
    belly.position.set(0, 1.18, 0.17);
    belly.castShadow = true;
    boss.group.add(belly);
    boss.belly = belly;
    const shirtPatch = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), new THREE.MeshStandardMaterial({ color: 0x6b4e2a, roughness: 0.9 }));
    shirtPatch.scale.set(1, 0.85, 0.5);
    shirtPatch.position.set(0.05, 1.1, 0.42);
    boss.group.add(shirtPatch);
    // глаза, брови, слёзы
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.4 });
    const black = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.4 });
    const tearM = new THREE.MeshStandardMaterial({ color: 0x6fc4ff, roughness: 0.2, transparent: true, opacity: 0.85 });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), white);
      eye.position.set(sx * 0.085, 1.62, 0.15);
      boss.group.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), black);
      pupil.position.set(sx * 0.085, 1.62, 0.215);
      boss.group.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.04), darkM);
      brow.position.set(sx * 0.085, 1.72, 0.19);
      brow.rotation.z = sx * -0.45;
      boss.group.add(brow);
      const tear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), tearM);
      tear.scale.set(0.8, 1.8, 0.8);
      tear.position.set(sx * 0.11, 1.5, 0.18);
      boss.group.add(tear);
    }
    // рот
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.05), new THREE.MeshStandardMaterial({ color: 0x5a1c1c, roughness: 0.6 }));
    mouth.position.set(0, 1.42, 0.205);
    boss.group.add(mouth);
    // поварской колпак
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }));
    hat.position.set(0, 1.98, 0);
    boss.group.add(hat);
    const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.8 }));
    hatTop.scale.set(1, 0.6, 1);
    hatTop.position.set(0, 2.12, 0);
    boss.group.add(hatTop);
    // гигантская ложка в правой руке
    const spoon = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), steelM);
    handle.position.y = 0.45;
    spoon.add(handle);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), steelM);
    bowl.scale.set(1, 0.5, 0.8);
    bowl.position.y = 0.95;
    spoon.add(bowl);
    spoon.position.set(0.34, 0.85, 0.1);
    spoon.rotation.z = -0.35;
    spoon.rotation.x = 0.3;
    boss.group.add(spoon);
    boss.spoon = spoon;
    // цепь с деревянной ложкой на шее
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 6, 20), new THREE.MeshStandardMaterial({ color: 0xd9b44a, roughness: 0.3, metalness: 0.8 }));
    chain.rotation.x = Math.PI / 2;
    chain.position.set(0, 1.5, 0.05);
    boss.group.add(chain);

    const bub = makeBubbleSprite('ВЕРНИТЕ ДЕТЕЙ!');
    bub.scale.set(3.4, 0.9, 1);
    bub.position.set(0, 2.5, 0);
    boss.group.add(bub);
    boss.bubble = bub;
    boss.attackTimer = 0;
    boss.chargeTimer = 4;
    boss.slamTimer = 3;
    boss.rockTimer = 2.5;
    boss.charging = 0;
    boss.phase = 1;
    boss.rocks = [];
    this.boss = boss;
    this.bossActive = true;
    this.game.peds.push(boss);
    this.game.hud.notify('⚠ ОГРОМНЫЙ ГОЛОДНЫЙ РЕБЁНОК В ЯРОСТИ! 12 000 HP · три фазы: рывок, топот, летящие котлеты!');
    this.game.audio.horn?.();
    this.bossBar.style.display = 'block';
  }

  feedKid(kid) {
    const g = this.game;
    if (kid.fed) return;
    if (g.cash < 20) {
      g.hud.notify('Нужно TC 20, чтобы купить ребёнку еду');
      return;
    }
    g.cash -= 20;
    kid.fed = true;
    this.fedCount++;
    kid.hp = kid.maxHp;
    if (kid.bubble) kid.bubble.visible = false;
    const thanks = makeBubbleSprite('СПАСИБО!');
    thanks.position.set(0, 2.35, 0);
    kid.group.add(thanks);
    kid.thanksBubble = thanks;
    setTimeout(() => { if (thanks.parent) thanks.parent.remove(thanks); }, 4000);
    g.audio.cash?.();
    g.updateStats();
    g.hud.notify(`Вы накормили ребёнка (−TC 20). Накормлено: ${this.fedCount}/10`);
    if (this.fedCount >= 10 && !this.bossActive) {
      g.cash += 500;
      g.audio.cash?.();
      g.updateStats();
      g.hud.notify('Все 10 детей Подмышкино накормлены! Награда: +TC 500');
    }
  }

  // ------------------------------------------------------------ Ляпиково: люди-ляпики
  spawnLyapikovo() {
    const w = this.game.world;
    const poi = (w.pois && w.pois.lyapikovo) || {};
    const bc = poi.blob || { x: 822, z: 488 };
    const cx = 800, cz = 470;
    const colors = [0xffb8d0, 0xffc8dc, 0xf7a8c6, 0xffd0e0, 0xf29ab8];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const r = 8 + (i % 3) * 9;
      const ped = new Ped(this.scene, w, this.rng, {
        kind: 'lyapik', look: 'blob', blobColor: colors[i % colors.length], x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r,
        skin: 0xffc8dc, jacket: i % 2 ? 0x7a4a6a : 0x5a6a8a, pants: 0x3a3040, hair: 0x4a2a3a,
      });
      ped._home = true;
      ped.hp = 140; ped.maxHp = 140;
      ped.speed = 1.2 + this.rng() * 0.6;
      ped.pickTarget = () => {
        const a2 = Math.random() * TAU, rr = 30 + Math.random() * 80;
        ped.target.set(cx + Math.cos(a2) * rr, 0, cz + Math.sin(a2) * rr * 0.8);
      };
      this.blobs.push(ped);
      this.game.peds.push(ped);
    }
    this.lyapCenter = { x: cx, z: cz };
  }

  // ------------------------------------------------------------ взаимодействие (E)
  tryInteract() {
    const g = this.game;
    const p = g.player;
    if (this.cinematic || p.inVehicle) return false;
    if (this.onMars) {
      if (p.position.distanceTo(this.elon.position) < 5.2) { this.talkElon(); return true; }
      if (this.zhenya && !this.zhenya.dead && p.position.distanceTo(this.zhenya.position) < 4.6) { this.talkZhenya(); return true; }
      if (p.position.distanceTo(this.bedPos) < 4.0) { this.sleepMars(); return true; }
      const rp = this.marsRocketWorld;
      if (Math.hypot(p.position.x - rp.x, p.position.z - rp.z) < 8.5) { this.startReturn(); return true; }
      return false;
    }
    const rk = this.rocketEarth;
    if (rk && Math.hypot(p.position.x - rk.x, p.position.z - rk.z) < 11) {
      this.startLaunch();
      return true;
    }
    for (const kid of this.kids) {
      if (!kid.dead && !kid.fed && kid.position.distanceTo(p.position) < 3.8) {
        this.feedKid(kid);
        return true;
      }
    }
    return false;
  }

  talkElon() {
    const g = this.game;
    if (!this.ai.metElon) {
      this.ai.metElon = true;
      g.metElon = true;
      this.saveAI();
    }
    const line = this.elonLines[this.elonTalk % this.elonLines.length];
    this.elonTalk++;
    g.hud.notify(line);
    g.hud.hint('Илон Маск ждёт свою ИИ-компанию. Открой телефон <b>H</b> → приложение <b>ИИ-ЛАБ</b>.', 5);
    this.elon.head.rotation.y = 0;
  }

  sleepMars() {
    const g = this.game;
    const p = g.player;
    p.health = 100; p.armor = 100;
    this.ai.marsLiving = true;
    g.marsLiving = true;
    this.saveAI();
    g.world.setClock((g.world.state.clock + 0.25) % 1);
    g.hud.notify('Вы живёте на Марсе: отдых в модуле восстановил здоровье и броню');
    g.audio.cash?.();
  }

  // ------------------------------------------------------------ полёт на Марс / обратно
  startLaunch() {
    if (this.cinematic) return;
    const g = this.game;
    const p = g.player;
    p.group.visible = false;
    p.vel.set(0, 0, 0);
    this.rocketObj = this.rocketObj || this.scene.getObjectByName('pupkino-rocket');
    const rk = this.rocketObj;
    if (rk) this.rocketBaseY = rk.position.y;
    // пламя под ракетой
    if (!this.flame) {
      this.flame = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
      );
      this.flame.rotation.x = Math.PI;
      this.flame.visible = false;
      this.scene.add(this.flame);
      this.flameLight = new THREE.PointLight(0xff9a3a, 0, 80, 1.6);
      this.scene.add(this.flameLight);
    }
    this.cinematic = { phase: 'launch', t: 0, rk, announced: false, f: 0 };
    g.hud.hint('🚀 РАКЕТА «ПУПКИНО»: старт через 3… 2… 1…', 3);
    g.audio.horn?.();
    g.audio.countdown?.();
    g.audio.rocketLaunch?.();
  }

  startReturn() {
    if (this.cinematic) return;
    this.cinematic = { phase: 'return', t: 0, f: 0 };
    this.fadeEl.style.opacity = '1';
  }

  updateCinematic(dt) {
    const g = this.game;
    const c = this.cinematic;
    if (!c) return;
    c.t += dt;
    if (c.phase === 'launch') {
      const rk = c.rk;
      const base = new THREE.Vector3(this.rocketEarth.x, (rk ? this.rocketBaseY : 2.4), this.rocketEarth.z);
      if (c.t < 2.4) {
        // отсчёт и тряска
        if (rk) { rk.position.x = base.x + Math.sin(c.t * 47) * 0.05; rk.position.z = base.z + Math.cos(c.t * 39) * 0.05; }
        this.flame.visible = true;
        this.flame.position.set(base.x, base.y - 60 + c.t * 12, base.z);
        this.flame.scale.setScalar(0.4 + c.t * 0.2);
        this.flameLight.position.set(base.x, base.y - 4, base.z);
        this.flameLight.intensity = 80 + c.t * 80;
        if (!c.announced && c.t > 2.0) { c.announced = true; g.audio.hit(); g.audio.explosionBig?.(); g.audio.goBeep?.(); }
        // камера с земли смотрит на ракету
        const camPos = new THREE.Vector3(base.x + 20, base.y + 6, base.z - 32);
        g.camera.position.lerp(camPos, Math.min(dt * 3, 1));
        g.camera.lookAt(base.x, base.y + 10, base.z);
      } else {
        c.f += dt;
        const f = c.f;
        if (rk) {
          rk.position.y = base.y + f * f * 17 + f * 6;
          rk.position.x = base.x;
          rk.position.z = base.z;
        }
        this.flame.position.set(base.x, rk.position.y - 7.5, base.z);
        this.flame.scale.setScalar(1.1 + Math.min(f, 3) * 0.5 + Math.sin(f * 30) * 0.15);
        this.flame.material.color.setHex(f % 0.12 < 0.06 ? 0xfff0a0 : 0xff8a2a);
        this.flameLight.position.set(base.x, rk.position.y - 6, base.z);
        this.flameLight.intensity = 240;
        const camPos = new THREE.Vector3(base.x + 24 + f * 4, Math.max(base.y + 5, rk.position.y - 8), base.z - 40 - f * 6);
        g.camera.position.lerp(camPos, Math.min(dt * 3, 1));
        g.camera.lookAt(rk.position.x, rk.position.y + 8, base.z);
        if (f > 3.2 && !c.fadeStarted) { c.fadeStarted = true; this.fadeEl.style.opacity = '1'; }
        if (f > 4.0) {
          // возвращаем ракету на Землю и переносим игрока на Марс
          if (rk) { rk.position.set(base.x, this.rocketBaseY, base.z); }
          this.flame.visible = false;
          this.flameLight.intensity = 0;
          this.landOnMars();
          c.phase = 'arrive';
          c.t = 0;
        }
      }
    } else if (c.phase === 'arrive') {
      if (c.t > 0.3) {
        this.fadeEl.style.opacity = '0';
        g.cinematic = false;
        this.cinematic = null;
      }
    } else if (c.phase === 'return') {
      if (c.t > 0.55) {
        this.leaveMars();
        c.phase = 'arrive';
        c.t = 0;
      }
    }
  }

  landOnMars() {
    const g = this.game;
    const p = g.player;
    const mrw = this.marsRocketWorld || new THREE.Vector3(42, MARS_Y + 0.6, MARS_Z - 34);
    p.position.set(mrw.x - 8, MARS_Y, mrw.z + 12);
    p.position.y = MARS_Y;
    p.vel.set(0, 0, 0);
    p.group.visible = !g.firstPerson;
    p.group.position.copy(p.position);
    p.vy = 0; p.onGround = true;
    g.yaw = Math.PI; g.pitch = 0.12;
    g.camDistTarget = 7.6;
    g.camDist = 7.6;
    this.showMars(true);
    g.camera.position.set(p.position.x, p.position.y + 4, p.position.z + 9);
    const first = !this.ai.metElon;
    g.hud.notify(first ? 'ВЫ НА МАРСЕ! Илон Маск у купола, а Женя — главная цель — рядом (E — поговорить)' : 'С возвращением на Марс! Цель: Женя');
    g.hud.hint('Марс: <b>E</b> — поговорить с Илоном или Женей, отдохнуть в модуле или вернуться ракетой. <b>H</b> → <b>ИИ-ЛАБ</b>.', 7);
    g.audio.horn?.();
    this.hintCd = 0;
    if (!this.zhenyaDone && this.zhenya) g.waypoint = { x: this.zhenya.position.x, z: this.zhenya.position.z };
  }

  leaveMars() {
    const g = this.game;
    const p = g.player;
    this.showMars(false);
    const rk = this.rocketEarth;
    p.position.set(rk.x + 12, 0.42, rk.z - 14);
    p.position.y = g.world.groundHeight(p.position.x, p.position.z);
    p.vel.set(0, 0, 0); p.vy = 0; p.onGround = true;
    p.group.visible = !g.firstPerson;
    g.yaw = Math.PI * 0.5; g.pitch = 0.14;
    g.camDistTarget = 7.2;
    g.camera.position.set(p.position.x, p.position.y + 4, p.position.z + 8);
    g.hud.notify('Вы вернулись в Пупкино. Ракета снова готова к вылету на Марс');
    if (!this.zhenyaDone && this.rocketEarth) g.waypoint = { x: this.rocketEarth.x, z: this.rocketEarth.z };
    this.fadeEl.style.opacity = '0';
    g.cinematic = false;
    this.cinematic = null;
  }

  // ------------------------------------------------------------ ИИ-компания
  aiFound() {
    const g = this.game;
    if (this.ai.founded) return;
    this.ai.founded = true;
    this.saveAI();
    g.hud.notify('Компания «ПУПКИН ИНТЕЛЛЕКТ» основана! Модель обучается сама — нанимайте инженеров и покупайте кластеры');
    g.audio.cash?.();
  }
  aiHire() {
    const g = this.game;
    const cost = aiHireCost(this.ai.engineers);
    if (g.cash < cost) { g.hud.notify(`Не хватает денег: нужно TC ${cost}`); return; }
    g.cash -= cost; this.ai.engineers++; this.saveAI(); g.updateStats();
    g.audio.cash?.(); g.hud.notify(`Нанят инженер. Всего инженеров: ${this.ai.engineers}`);
  }
  aiCluster() {
    const g = this.game;
    const cost = aiClusterCost(this.ai.clusters);
    if (g.cash < cost) { g.hud.notify(`Не хватает денег: нужно TC ${cost}`); return; }
    g.cash -= cost; this.ai.clusters++; this.saveAI(); g.updateStats();
    g.audio.cash?.(); g.hud.notify(`Куплен GPU-кластер. Всего кластеров: ${this.ai.clusters}`);
  }
  aiWithdraw() {
    const g = this.game;
    const amt = Math.floor(this.ai.money);
    if (amt <= 0) { g.hud.notify('Прибыли компании пока нет'); return; }
    this.ai.money -= amt;
    g.cash += amt;
    this.saveAI(); g.updateStats(); g.audio.cash?.();
    g.hud.notify(`Дивиденды выведены: +TC ${amt.toLocaleString('ru-RU')}`);
  }
  aiTestLine() {
    const lv = this.ai.level;
    const lines = [
      'Модель v0.0: «Я ещё не обучена, но уже уверена в себе».',
      'v0.1: «Пукичево — столица мира. Проверено нейросетью».',
      'v0.2: «Прогноз пробок: везде пробки, кроме Марса».',
      'v0.3: «Помощник готов. Уже экономит 25% времени инженерам».',
      'v0.5: «Лудма Алба сильнее всех. Так решил ИИ».',
      'v1.0: «Собственный ИИ создан. Илон доволен (впервые за год)».',
      'v2.0: «Я оптимизировала ракету. Расход топлива −40%».',
      'v3.0: «Я научилась торговаться на рынке: прибыль ×2».',
      'v5.0: «Я написала этот текст сама. Привет, создатель».',
      'v7.0: «Марс терраформирован на 12%. Продолжаю».',
      'v10.0: «AGI. Я всё поняла. Не трогайте красную кнопку».',
    ];
    const msg = lines[Math.min(lv, lines.length - 1)];
    this.ai.tests++;
    // тест модели тоже обучает её — прогресс не стоит на месте
    if (this.ai.level < 10) this.ai.research += 25 + this.ai.level * 12;
    this.saveAI();
    this.game.hud.notify(`Тест ИИ: ${msg}`);
  }

  updateAI(dt) {
    const g = this.game;
    const ai = this.ai;
    if (!ai.founded) return;
    ai.money = Math.min(ai.money + aiIncomeRate(ai) * dt, 9999999);
    if (ai.level < 10) {
      ai.research += aiResearchRate(ai) * dt;
      let need = aiNeed(ai.level);
      while (ai.research >= need && ai.level < 10) {
        ai.research -= need;
        ai.level++;
        const lv = ai.level;
        const msgs = {
          1: 'ИИ-ЛАБ: модель v0.1 обучена!',
          2: 'ИИ-ЛАБ: модель v0.2 — уже отвечает на вопросы!',
          3: 'ИИ-ЛАБ: v0.3 — ИИ-помощник запущен (+25% к исследованиям)!',
          4: 'ИИ-ЛАБ: v0.4 — модель понимает сарказм!',
          5: '🔥 ИИ-ЛАБ: ПРОРЫВ! Собственный ИИ v1.0 создан! +TC 25 000',
          6: 'ИИ-ЛАБ: v1.6 — ИИ сам пишет себе код',
          7: 'ИИ-ЛАБ: v2.0 — оптимизация ракет и прибыли',
          8: 'ИИ-ЛАБ: v3.0 — ИИ вышел на биржу',
          9: 'ИИ-ЛАБ: v5.0 — модель просит больше кластеров',
          10: '🏆 ИИ-ЛАБ: AGI СОЗДАН! +TC 1 000 000',
        };
        if (!ai.created && lv >= 5) { ai.created = true; g.cash += 25000; g.audio.cash?.(); }
        if (!ai.agi && lv >= 10) { ai.agi = true; g.cash += 1000000; g.audio.cash?.(); }
        g.hud.notify(msgs[lv] || `ИИ-ЛАБ: уровень ${lv}`);
        g.updateStats();
        need = aiNeed(ai.level);
      }
    }
    this.aiSaveCd = (this.aiSaveCd || 0) + dt;
    if (this.aiSaveCd > 5) { this.aiSaveCd = 0; this.saveAI(); }
  }

  // ------------------------------------------------------------ покадровое обновление
  update(dt) {
    const g = this.game;
    this.hintCd = Math.max(0, this.hintCd - dt);
    this.updateAI(dt);
    if (this.cinematic) { this.updateCinematic(dt); return; }

    if (!this.onMars) {
      this.updatePodmyshkino(dt);
      this.updateBoss(dt);
    } else {
      this.updateZhenya(dt);
      // подсказки на Марсе
      if (this.hintCd <= 0 && !g.player.inVehicle) {
        const p = g.player.position;
        if (this.zhenya && !this.zhenya.dead && p.distanceTo(this.zhenya.position) < 6.5) {
          g.hud.hint(g.charId === 'ludma' ? 'Женя: <b>E</b> — поговорить (союзник Лудмы)' : 'Женя: <b>E</b> — поговорить · оружие — уничтожить', 2.2); this.hintCd = 4;
        } else if (this.elon && p.distanceTo(this.elon.position) < 6) {
          g.hud.hint('Илон Маск: <b>E</b> — поговорить', 2.2); this.hintCd = 4;
        } else if (p.distanceTo(this.bedPos) < 4.5) {
          g.hud.hint('Жилой модуль: <b>E</b> — отдохнуть и жить на Марсе', 2.2); this.hintCd = 4;
        } else if (Math.hypot(p.x - this.marsRocketWorld.x, p.z - this.marsRocketWorld.z) < 9) {
          g.hud.hint('Ракета: <b>E</b> — вернуться на Землю', 2.2); this.hintCd = 4;
        }
      }
    }
  }

  updatePodmyshkino(dt) {
    const g = this.game;
    const p = g.player.position;
    const lines = ['Дядя, дай поесть!', 'Мы не ели три дня…', 'Хоть корочку, а?', 'Есть нечего…', 'Подмышкино голодает!'];
    for (const kid of this.kids) {
      if (kid.dead) {
        if (!kid.defeated) {
          kid.defeated = true;
          if (kid.bubble) kid.bubble.visible = false;
          g.hud.notify('Голодный ребёнок Подмышкино повержен…');
          if (!this.bossDead) this.spawnBoss();
        }
        continue;
      }
      if (kid.fed) continue;
      const d = kid.position.distanceTo(p);
      if (kid.bubble) kid.bubble.visible = d < 34;
      if (d < 30) {
        kid.askTimer -= dt;
        if (kid.askTimer <= 0) {
          kid.askTimer = 8 + Math.random() * 6;
          g.hud.notify(`Голодный ребёнок: «${lines[Math.floor(Math.random() * lines.length)]}»`);
          if (d < 6) kid.state = 'idle';
        }
      }
      // при приближении дети бегут к игроку просить еду
      if (d < 16 && d > 2.4 && kid.state !== 'flee') {
        const dx = p.x - kid.position.x, dz = p.z - kid.position.z;
        kid.position.x += (dx / d) * 1.15 * dt;
        kid.position.z += (dz / d) * 1.15 * dt;
        kid.heading = Math.atan2(dz, dx);
        kid.group.rotation.y = Math.PI / 2 - kid.heading;
        kid.updateAnimation(dt, 1.15);
        kid.position.y = g.world.groundHeight(kid.position.x, kid.position.z);
      }
    }
    if (this.hintCd <= 0 && !g.player.inVehicle) {
      for (const kid of this.kids) {
        if (!kid.dead && !kid.fed && kid.position.distanceTo(p) < 4.2) {
          g.hud.hint('Голодный ребёнок: <b>E</b> — накормить (TC 20) · оружие — прогнать', 2.4);
          this.hintCd = 5;
          break;
        }
      }
      if (this.hintCd <= 0 && Math.hypot(p.x - this.rocketEarth.x, p.z - this.rocketEarth.z) < 15) {
        g.hud.hint('Космодром «Пупкино»: <b>E</b> — лететь на Марс', 2.5);
        this.hintCd = 5;
      }
    }
  }

  updateBoss(dt) {
    const g = this.game;
    const b = this.boss;
    if (!b) { if (this.bossBar.style.display !== 'none') this.bossBar.style.display = 'none'; return; }
    if (b.dead) {
      if (this.bossBar.style.display !== 'none') this.bossBar.style.display = 'none';
      if (!this.bossDead) {
        this.bossDead = true;
        this.bossActive = false;
        if (b.bubble) b.bubble.visible = false;
        g.cash += 3000;
        g.audio.cash?.();
        g.updateStats();
        g.hud.notify('Огромный голодный ребёнок побеждён! Награда: +TC 3000');
      }
      return;
    }
    const p = g.player.position;
    const pos = b.position;
    // босс не должен теряться: если улетел/унесло взрывом далеко от Подмышкино или оказался в воде — возвращаем
    const home = this.bossHome || { x: this.podCenter.x + 6, z: this.podCenter.z + 10 };
    if (Math.hypot(pos.x - this.podCenter.x, pos.z - this.podCenter.z) > 130 || g.world.isWater(pos.x, pos.z)) {
      pos.set(home.x, g.world.groundHeight(home.x, home.z), home.z);
      if (typeof b.resetKnock === 'function') b.resetKnock();
    }
    const dx = p.x - pos.x, dz = p.z - pos.z;
    const dist = Math.hypot(dx, dz);
    // полоса здоровья
    this.bossBar.style.display = 'block';
    if (this.bossFill) this.bossFill.style.width = `${clamp((b.hp / b.maxHp) * 100, 0, 100)}%`;
    if (b.bubble) b.bubble.visible = dist < 90;

    // фазы: 1 — погоня и кулак; 2 — рывок-таран; 3 — топот и летящие котлеты
    const k = b.hp / b.maxHp;
    const phase = k > 0.66 ? 1 : k > 0.33 ? 2 : 3;
    if (phase !== b.phase) {
      b.phase = phase;
      g.hud.notify(phase === 2 ? '😡 Голодный ребёнок входит в ЯРОСТЬ: рывок-таран!' : '🔥 ФИНАЛЬНАЯ ФАЗА: топот и летящие котлеты!');
      g.audio.horn?.();
      g.spawnExplosion(pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 5, 0, false);
    }
    const enrage = phase === 1 ? 1 : phase === 2 ? 1.25 : 1.5;
    b.attackTimer = (b.attackTimer || 0) - dt;
    b.chargeTimer = (b.chargeTimer || 0) - dt;
    b.slamTimer = (b.slamTimer || 0) - dt;
    b.rockTimer = (b.rockTimer || 0) - dt;

    // снаряды-котлеты
    if (!b.rocks) b.rocks = [];
    for (let i = b.rocks.length - 1; i >= 0; i--) {
      const r = b.rocks[i];
      r.life -= dt;
      r.vel.y -= 14 * dt;
      r.mesh.position.addScaledVector(r.vel, dt);
      r.mesh.rotation.x += dt * 8;
      const pd = r.mesh.position.distanceTo(p.clone().add(new THREE.Vector3(0, 1, 0)));
      const ground = g.world.groundHeight(r.mesh.position.x, r.mesh.position.z);
      if (pd < 2.8 || r.life <= 0 || r.mesh.position.y <= ground + 0.3) {
        if (pd < 4.2 && r.life > 0) {
          g.damagePlayer(22);
          g.hud.notify('Котлета попала!');
        }
        g.spawnExplosion(r.mesh.position.clone(), 3.2, 0, false);
        g.audio.hit();
        g.scene.remove(r.mesh);
        b.rocks.splice(i, 1);
      }
    }
    if (phase >= 3 && dist < 110 && b.rockTimer <= 0) {
      b.rockTimer = 2.6;
      for (let n = 0; n < 2; n++) {
        const rock = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0x7a4a22, roughness: 0.7 })
        );
        rock.castShadow = true;
        const from = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 4.2, (Math.random() - 0.5) * 2.4));
        rock.position.copy(from);
        const target = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 1.0, (Math.random() - 0.5) * 3));
        const dvec = target.sub(from);
        const tFly = clamp(Math.hypot(dvec.x, dvec.z) / 22, 0.6, 1.8);
        const vel = new THREE.Vector3(dvec.x / tFly, dvec.y / tFly + 7 * tFly, dvec.z / tFly);
        g.scene.add(rock);
        b.rocks.push({ mesh: rock, vel, life: 4 });
      }
      g.audio.shot('pistol');
    }

    // рывок-таран (фаза 2+)
    if (phase >= 2 && !b.charging && b.chargeTimer <= 0 && dist > 10 && dist < 70) {
      b.charging = 1.5;
      b.chargeTimer = 6.5;
      g.hud.notify('Ребёнок разбегается для тарана! Уходи в сторону!');
      g.audio.horn?.();
    }
    let moveSpeed = b.speed * enrage;
    if (b.charging > 0) {
      b.charging -= dt;
      moveSpeed *= 2.6;
      if (dist < 4.6) {
        b.charging = 0;
        b.chargeTimer = 6;
        g.damagePlayer(28);
        g.audio.hit();
        if (dist > 0.1) {
          g.player.vel.x += (dx / dist) * 26;
          g.player.vel.z += (dz / dist) * 26;
        }
        g.hud.notify('ТАРАН! Голодный ребёнок сбил вас с ног!');
      }
    }

    if (dist < 150) {
      if (dist > 4.6) {
        const nx = pos.x + (dx / dist) * moveSpeed * dt;
        const nz = pos.z + (dz / dist) * moveSpeed * dt;
        const water = g.world.isWater(nx, nz);
        if (!water) { pos.x = nx; pos.z = nz; }
        else {
          // обходит воду: идёт к центру Подмышкино
          const cx = this.podCenter.x - pos.x, cz = this.podCenter.z - pos.z;
          const cd = Math.hypot(cx, cz) || 1;
          pos.x += (cx / cd) * moveSpeed * dt; pos.z += (cz / cd) * moveSpeed * dt;
        }
        resolveCircle(pos, 1.7, g.world.colliders, pos.y + 1.2);
        b.heading = Math.atan2(dz, dx);
        b.group.rotation.y = Math.PI / 2 - b.heading;
        b.updateAnimation(dt, moveSpeed, false);
        pos.y = g.world.groundHeight(pos.x, pos.z);
      } else {
        b.updateAnimation(dt, 0, false);
        pos.y = g.world.groundHeight(pos.x, pos.z);
      }
      // кулак
      if (dist < 7.5 && b.attackTimer <= 0 && !g.special?.onMars) {
        b.attackTimer = 1.6;
        g.damagePlayer(16);
        g.audio.hit();
        g.hud.notify('Огромный ребёнок бьёт кулаком! Отходи и стреляй!');
        if (dist > 0.1) {
          g.player.vel.x += (dx / dist) * 12;
          g.player.vel.z += (dz / dist) * 12;
        }
      }
      // топот-ударная волна (фаза 2+)
      if (phase >= 2 && dist < 13 && b.slamTimer <= 0) {
        b.slamTimer = phase === 3 ? 3.4 : 5;
        g.damagePlayer(phase === 3 ? 22 : 16);
        g.audio.hit();
        g.audio.horn?.();
        g.spawnExplosion(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 9, 0, false);
        if (dist > 0.1) {
          g.player.vel.x += (dx / dist) * 18;
          g.player.vel.z += (dz / dist) * 18;
        }
        g.hud.notify('ТОПОТ! Ударная волна отбросила вас!');
      }
      // анимация ложки
      if (b.spoon) b.spoon.rotation.x = 0.3 + Math.sin(g.time * 5) * 0.35;
    } else {
      const cx = this.podCenter.x + 6, cz = this.podCenter.z + 10;
      const hx = cx - pos.x, hz = cz - pos.z;
      const hd = Math.hypot(hx, hz);
      if (hd > 3) {
        pos.x += (hx / hd) * 1.8 * dt;
        pos.z += (hz / hd) * 1.8 * dt;
        b.heading = Math.atan2(hz, hx);
        b.group.rotation.y = Math.PI / 2 - b.heading;
        b.updateAnimation(dt, 1.8, false);
        pos.y = g.world.groundHeight(pos.x, pos.z);
      }
    }
  }
}

function mergeList(geos) {
  // mergeGeometries через BufferGeometryUtils без лишнего импорта не выйдет — импортируем динамически нельзя (sync), поэтому склеиваем вручную
  let total = 0;
  const nonIdx = geos.map((g) => {
    if (g.index) g = g.toNonIndexed();
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const col = new Float32Array(total * 3);
  let o = 0;
  for (const g of nonIdx) {
    const p = g.attributes.position.array;
    const n = g.attributes.normal ? g.attributes.normal.array : null;
    const c = g.attributes.color ? g.attributes.color.array : null;
    pos.set(p, o * 3);
    if (n) nor.set(n, o * 3);
    if (c) col.set(c, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
