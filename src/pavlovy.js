// pavlovy.js — Павловы острова: руины, гигантские комары, люди в чёрных костюмах.
// Убей всех существ острова → с неба падает новогодний мешок с 5000 TC.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ped } from './actors.js';

const TAU = Math.PI * 2;
const ISLAND_NAME = 'Павловы острова';
const REWARD = 5000;
const MOSQUITO_COUNT = 7;
const SUITMAN_COUNT = 5;
const TOURIST_COUNT = 4;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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
const box = (w, h, d, x, y, z, c, ry = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return tint(g, c);
};
const cyl = (rt, rb, h, seg, x, y, z, c) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  return tint(g, c);
};
const ball = (r, x, y, z, c, sx = 1, sy = 1, sz = 1) => {
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(sx, sy, sz); g.translate(x, y, z); return tint(g, c);
};

function makeSignSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2018'; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 118);
  g.fillStyle = '#f0e2c0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 58px Segoe UI, Arial, sans-serif';
  g.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(7.2, 1.8, 1);
  return sp;
}

// Большая голова в очках и с усами — в тех же координатах, что и стандартная голова Character (центр ~y 1.64, лицо +z)
function bigHeadGeo(skin = 0xd9b89c) {
  const g = [
    tint(new THREE.CylinderGeometry(0.068, 0.075, 0.14, 8).translate(0, 1.5, 0), skin),
    tint(new THREE.SphereGeometry(0.215, 16, 14).scale(0.95, 1.12, 1.0).translate(0, 1.7, 0.01), skin),
    tint(new THREE.SphereGeometry(0.15, 14, 10).scale(1.0, 0.78, 0.95).translate(0, 1.585, 0.04), skin),
    // огромные уши
    tint(new THREE.SphereGeometry(0.075, 8, 6).scale(0.36, 1.35, 0.95).translate(-0.215, 1.7, 0), skin),
    tint(new THREE.SphereGeometry(0.075, 8, 6).scale(0.36, 1.35, 0.95).translate(0.215, 1.7, 0), skin),
    // нос
    tint(new THREE.ConeGeometry(0.032, 0.085, 6).rotateX(Math.PI / 2).translate(0, 1.665, 0.225), 0xcaa58a),
    // глаза
    tint(new THREE.SphereGeometry(0.042, 8, 6).scale(1, 0.85, 0.6).translate(-0.078, 1.71, 0.188), 0xf4f4f4),
    tint(new THREE.SphereGeometry(0.042, 8, 6).scale(1, 0.85, 0.6).translate(0.078, 1.71, 0.188), 0xf4f4f4),
    tint(new THREE.SphereGeometry(0.019, 6, 5).translate(-0.078, 1.71, 0.213), 0x16120e),
    tint(new THREE.SphereGeometry(0.019, 6, 5).translate(0.078, 1.71, 0.213), 0x16120e),
    // брови
    box(0.09, 0.02, 0.02, -0.08, 1.762, 0.19, 0x16120e),
    box(0.09, 0.02, 0.02, 0.08, 1.762, 0.19, 0x16120e),
    // очки: линзы, верхняя оправа, мост, дужки
    box(0.1, 0.062, 0.02, -0.078, 1.71, 0.207, 0x0b0c10),
    box(0.1, 0.062, 0.02, 0.078, 1.71, 0.207, 0x0b0c10),
    box(0.26, 0.024, 0.028, 0, 1.748, 0.203, 0x0b0c10),
    box(0.06, 0.018, 0.024, 0, 1.722, 0.207, 0x0b0c10),
    box(0.02, 0.022, 0.17, -0.17, 1.72, 0.115, 0x0b0c10),
    box(0.02, 0.022, 0.17, 0.17, 1.72, 0.115, 0x0b0c10),
    // усы
    box(0.115, 0.038, 0.032, -0.062, 1.603, 0.212, 0x15110e, 0),
    box(0.115, 0.038, 0.032, 0.062, 1.603, 0.212, 0x15110e, 0),
    box(0.05, 0.036, 0.032, 0, 1.608, 0.216, 0x15110e, 0),
    // рот
    box(0.085, 0.015, 0.016, 0, 1.565, 0.198, 0x7a3a3a),
  ];
  return mergeGeometries(g, false);
}

export class Pavlovy {
  constructor(game) {
    this.game = game;
    const world = game.world;
    this.isl = (world.islands || []).find((i) => i.name === ISLAND_NAME) || { x: 1000, z: 0, r: 96, top: 0.55 };
    this.cx = this.isl.x;
    this.cz = this.isl.z;
    this.r = this.isl.r;
    this.top = this.isl.top;
    this.done = false;
    this.arrived = false;
    this.enemies = [];
    this.mosquitoes = [];
    this.suitmen = [];
    this.tourists = [];
    this.total = 0;
    this.killed = 0;
    this.beam = null;
    this.bag = null;
    this.bagState = 'none'; // none | falling | landed | collected
    this.bagT = 0;
    this.beamFade = 0;
    this.beamOn = false;
    this._lastCount = 0;
    this.rng = mulberry32(770231);
    this.group = new THREE.Group();
    this.group.name = 'pavlovy';
    game.scene.add(this.group);
    this._buildRuins();
    this._buildMosquitoAssets();
    if (!this.done) this._spawnAll();
  }

  // ------------------------------------------------------------ руины
  _buildRuins() {
    const cx = this.cx, cz = this.cz, top = this.top;
    const stone = [];
    const glow = [];
    const colliders = this.game.world.colliders;
    const addCol = (lx, lz, hw, hd, h) => {
      colliders.push({
        minX: cx + lx - hw, maxX: cx + lx + hw,
        minZ: cz + lz - hd, maxZ: cz + lz + hd,
        h, top: top + h, minY: top - 0.6,
      });
    };
    const STONE = 0x9a927e, STONE_D = 0x7a7466, STONE_L = 0xb2a992, MOSS = 0x5d7a48;

    // площадь в центре
    stone.push(cyl(10.5, 10.8, 0.16, 28, 0, 0.05, 0, STONE_D));
    stone.push(cyl(9.2, 9.4, 0.18, 28, 0, 0.07, 0, STONE));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      stone.push(box(3.2, 0.05, 0.22, Math.cos(a) * 6.6, 0.17, Math.sin(a) * 6.6, 0x4e4a40, -a));
    }

    // колонны по кругу r=13.5
    const colAngles = [0.15, 0.95, 1.75, 2.5, 3.35, 4.15, 4.95, 5.75];
    const heights = [5.4, 2.2, 4.8, 3.1, 5.4, 1.7, 4.6, 3.6];
    for (let k = 0; k < colAngles.length; k++) {
      const a = colAngles[k], rr = 13.5;
      const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr;
      const h = heights[k];
      stone.push(box(1.5, 0.5, 1.5, lx, 0.3, lz, STONE_D, -a));
      stone.push(cyl(0.52, 0.6, h, 12, lx, 0.55 + h / 2, lz, k % 2 ? STONE : STONE_L));
      if (h >= 4.5) {
        stone.push(box(1.35, 0.35, 1.35, lx, 0.55 + h + 0.17, lz, STONE_D, -a));
      } else {
        // обломок сверху
        stone.push(cyl(0.42, 0.5, 0.3, 8, lx + 0.1, 0.55 + h + 0.15, lz - 0.08, STONE, 0.3));
      }
      if (k % 2 === 0) stone.push(box(0.9, 0.06, 0.5, lx, 0.58, lz, MOSS));
      addCol(lx, lz, 0.8, 0.8, h + 0.9);
    }
    // арка у западного входа (к причалу): колонны 3.35 и 4.15 (индексы 4 и 6 — высокие)
    {
      const a1 = colAngles[4], a2 = colAngles[6];
      const x1 = Math.cos(a1) * 13.5, z1 = Math.sin(a1) * 13.5;
      const x2 = Math.cos(a2) * 13.5, z2 = Math.sin(a2) * 13.5;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dz, dx);
      stone.push(box(len + 1.2, 0.55, 1.15, mx, 0.55 + 5.4 + 0.62, mz, STONE_D, -ang));
      stone.push(box(len * 0.45, 0.42, 1.05, mx - dx * 0.12, 0.55 + 5.4 + 1.08, mz - dz * 0.12, STONE, -ang));
    }

    // внешние стены с воротами
    const wall = (lx, lz, w, d, h, c = STONE) => {
      stone.push(box(w, h, d, lx, 0.15 + h / 2, lz, c));
      if (h > 2.2) stone.push(box(w * 0.7, 0.08, d * 0.6, lx, 0.15 + h + 0.03, lz, MOSS));
      addCol(lx, lz, w / 2, d / 2, h + 0.4);
    };
    // север (z=-27)
    wall(-8.5, -27, 13, 1.3, 3.6);
    wall(8.5, -27, 13, 1.3, 2.4, STONE_D);
    // юг (z=+27)
    wall(-9, 27, 12, 1.3, 2.2, STONE_D);
    wall(9, 27, 12, 1.3, 3.9);
    // запад (x=-27) — ворота по центру
    wall(-27, -10.5, 1.3, 9, 3.3);
    wall(-27, 10.5, 1.3, 9, 2.6, STONE_D);
    // восток (x=+27) — сплошная, за ней храм
    wall(27, -9, 1.3, 14, 3.8);
    wall(27, 9, 1.3, 14, 3.0, STONE_D);

    // храм на востоке (x≈43)
    stone.push(box(16, 0.35, 13, 43, 0.22, 0, STONE_D));
    stone.push(box(13, 0.35, 10, 43, 0.5, 0, STONE));
    for (const [hx, hz, hh] of [[37.5, -4, 4.8], [37.5, 4, 4.8], [48.5, -4, 2.1], [48.5, 4, 4.4]]) {
      stone.push(box(1.4, 0.45, 1.4, hx, 0.85, hz, STONE_D));
      stone.push(cyl(0.48, 0.55, hh, 10, hx, 1.0 + hh / 2, hz, STONE_L));
      addCol(hx, hz, 0.75, 0.75, hh + 0.8);
    }
    // задняя стена и обрушенный фронтон
    stone.push(box(1.4, 4.6, 9.5, 51, 2.5, 0, STONE));
    addCol(51, 0, 0.8, 5, 5.0);
    stone.push(box(12.5, 0.6, 10.5, 44, 5.55, 0, STONE_D, 0.08));
    stone.push(box(6.5, 0.55, 9.5, 41.5, 6.35, 0, STONE, -0.22));
    // алтарь-постамент в центре площади (мешок падает сюда)
    stone.push(cyl(2.6, 3.0, 0.4, 18, 0, 0.3, 0, STONE_D));
    stone.push(cyl(2.0, 2.3, 0.35, 18, 0, 0.62, 0, STONE_L));
    glow.push(cyl(1.5, 1.5, 0.04, 20, 0, 0.81, 0, 0x6fd8ff));
    addCol(0, 0, 2.6, 2.6, 0.85);

    // жаровни у площади
    for (let k = 0; k < 4; k++) {
      const a = k * (TAU / 4) + Math.PI / 4;
      const bx = Math.cos(a) * 10.6, bz = Math.sin(a) * 10.6;
      stone.push(cyl(0.32, 0.5, 1.3, 8, bx, 0.75, bz, STONE_D));
      stone.push(cyl(0.72, 0.45, 0.4, 10, bx, 1.55, bz, 0x4a4038));
      glow.push(cyl(0.5, 0.42, 0.2, 10, bx, 1.78, bz, 0xff9a3a));
      addCol(bx, bz, 0.6, 0.6, 1.8);
    }

    // разбросанные обломки
    for (let k = 0; k < 16; k++) {
      const a = this.rng() * TAU;
      const rr = 16 + this.rng() * 52;
      const lx = Math.cos(a) * rr, lz = Math.sin(a) * rr;
      if (Math.abs(lx) < 6 && lz < -18) continue; // не заваливаем вход с причала
      const w = 1.2 + this.rng() * 2.2, h = 0.5 + this.rng() * 0.9, d = 1.0 + this.rng() * 1.8;
      stone.push(box(w, h, d, lx, 0.2 + h / 2, lz, k % 3 ? STONE_D : STONE, this.rng() * TAU));
    }

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 });
    const ruinMesh = new THREE.Mesh(mergeGeometries(stone, false), mat);
    ruinMesh.position.set(cx, top, cz);
    ruinMesh.castShadow = true;
    ruinMesh.receiveShadow = true;
    this.group.add(ruinMesh);

    const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const glowMesh = new THREE.Mesh(mergeGeometries(glow, false), glowMat);
    glowMesh.position.set(cx, top, cz);
    this.group.add(glowMesh);
    this.glowMesh = glowMesh;

    // пара тёплых источников у площади
    const l1 = new THREE.PointLight(0xff9a4a, 1.4, 26, 2);
    l1.position.set(cx - 7.5, top + 2.4, cz - 7.5);
    const l2 = new THREE.PointLight(0xff9a4a, 1.4, 26, 2);
    l2.position.set(cx + 7.5, top + 2.4, cz + 7.5);
    this.group.add(l1, l2);

    // табличка у причала
    const sign = makeSignSprite('О. ПАВЛОВЫ');
    sign.position.set(cx - this.r - 16, top + 3.2, cz + 6.5);
    this.group.add(sign);
  }

  // ------------------------------------------------------------ комары (общие геометрии/материалы)
  _buildMosquitoAssets() {
    const body = [
      ball(0.28, 0, 0, 0, 0x2b322e, 0.72, 0.72, 1.9),
      ball(0.16, 0, 0.02, 0.55, 0x1c211e, 1.0, 0.95, 1.0),
      ball(0.07, -0.1, 0.08, 0.62, 0xd83a2a),
      ball(0.07, 0.1, 0.08, 0.62, 0xd83a2a),
      // хоботок
      tint(new THREE.ConeGeometry(0.035, 0.62, 6).rotateX(Math.PI / 2).translate(0, -0.06, 0.95), 0x15181a),
      // полоски на брюшке
      ball(0.235, 0, 0, -0.18, 0x8a9a7a, 0.78, 0.78, 0.22),
      ball(0.215, 0, 0, -0.38, 0x8a9a7a, 0.78, 0.78, 0.22),
      // лапки
      ...[0, 1, 2].flatMap((i) => [-1, 1].map((sx) => {
        const z = 0.22 - i * 0.28;
        const g = new THREE.CylinderGeometry(0.016, 0.012, 0.62, 5);
        g.rotateZ(sx * 0.95);
        g.translate(sx * 0.42, -0.28, z);
        return tint(g, 0x15181a);
      })),
    ];
    this._mosGeo = mergeGeometries(body, false);
    this._mosMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    this._wingGeo = new THREE.PlaneGeometry(1.0, 0.36);
    this._wingMat = new THREE.MeshBasicMaterial({
      color: 0xd8f0f5, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false,
    });
  }

  _createMosquito(x, z) {
    const g = this.game;
    const grp = new THREE.Group();
    const body = new THREE.Mesh(this._mosGeo, this._mosMat);
    body.castShadow = true;
    grp.add(body);
    const wingL = new THREE.Group();
    const wl = new THREE.Mesh(this._wingGeo, this._wingMat);
    wl.position.x = -0.5;
    wingL.add(wl);
    wingL.position.set(-0.14, 0.16, 0.02);
    const wingR = new THREE.Group();
    const wr = new THREE.Mesh(this._wingGeo, this._wingMat);
    wr.position.x = 0.5;
    wingR.add(wr);
    wingR.position.set(0.14, 0.16, 0.02);
    grp.add(wingL, wingR);
    const gy = g.world.groundHeight(x, z);
    const homeY = gy + 2.1 + this.rng() * 1.3;
    grp.position.set(x, homeY, z);
    grp.scale.setScalar(1.25);
    g.scene.add(grp);
    const mos = {
      kind: 'mosquito', group: grp, position: grp.position,
      hp: 45, dead: false, state: 'hover', _noGore: true, _noWanted: true, _pavlovy: true,
      _noAmbulance: true, rig: 'mosquito', fleeFrom: new THREE.Vector3(),
      home: new THREE.Vector3(x, homeY, z),
      orbitA: this.rng() * TAU, orbitR: 4 + this.rng() * 6, orbitW: 0.5 + this.rng() * 0.5,
      wingL, wingR, body,
      biteCd: 0.6 + this.rng() * 0.8, deadT: 0, vy: 0,
      heading: 0, buzzT: 0,
    };
    g.peds.push(mos);
    this.mosquitoes.push(mos);
    this.enemies.push(mos);
    return mos;
  }

  _createSuitman(x, z) {
    const g = this.game;
    const rng = g.rng || Math.random;
    const ped = new Ped(g.scene, g.world, rng, {
      x, z, kind: 'suitman',
      jacket: 0x14151a, pants: 0x101116, shirt: 0x1c1d24, shoe: 0x0a0a0c,
      skin: 0xd9b89c, hair: 0x14100c, hairStyle: 'bald', glasses: false,
    });
    // большая лысая голова в очках и с усами
    const oldGeo = ped.head.geometry;
    const big = bigHeadGeo(0xd9b89c);
    ped.head.geometry = big;
    if (oldGeo && oldGeo.dispose) oldGeo.dispose();
    ped.head.castShadow = true;
    ped.position.set(x, g.world.groundHeight(x, z), z);
    ped.hp = 90;
    ped.speed = 2.7;
    ped.kind = 'suitman';
    ped.state = 'pavlovy';
    ped._home = true;
    ped._pavlovy = true;
    ped._noWanted = true;
    ped._noAmbulance = true;
    ped.biteCd = 0.8;
    ped._anchor = { x, z };
    ped._wanderT = 1 + this.rng() * 3;
    ped._wt = { x, z };
    ped.heading = this.rng() * TAU;
    ped.group.rotation.y = Math.PI / 2 - ped.heading;
    g.peds.push(ped);
    this.suitmen.push(ped);
    this.enemies.push(ped);
    return ped;
  }

  _createTourist(x, z) {
    const g = this.game;
    const rng = g.rng || Math.random;
    const looks = [
      { jacket: 0xd85a3a, pants: 0x2a3a5a, shirt: 0xf4f4f4, hair: 0x8c6a3a, skin: 0xe6bb92 },
      { jacket: 0x3a8ad8, pants: 0x33302a, shirt: 0xf2c23e, hair: 0x2b1d12, skin: 0xd9a67c },
      { jacket: 0x4ac87a, pants: 0x22262e, shirt: 0xf4f4f4, hair: 0xe8e2d8, skin: 0xf0c8a4, female: true },
      { jacket: 0xf2c23e, pants: 0x3a4a6a, shirt: 0xff6ade, hair: 0x5a2a1a, skin: 0xc98f6a, female: true },
    ];
    const look = looks[this.tourists.length % looks.length];
    const ped = new Ped(g.scene, g.world, rng, { x, z, kind: 'tourist', ...look });
    ped.position.set(x, g.world.groundHeight(x, z), z);
    ped.hp = 80;
    ped.speed = 1.4;
    ped.state = 'walk';
    ped._home = true;
    ped._pavlovy = true;
    ped._noWanted = true;
    ped._noAmbulance = true;
    ped._pavlovyTourist = true;
    ped._wp = { x, z };
    ped._wanderT = 0;
    g.peds.push(ped);
    this.tourists.push(ped);
    return ped;
  }

  _spawnAll() {
    const cx = this.cx, cz = this.cz;
    // комары — кругом над островом
    for (let k = 0; k < MOSQUITO_COUNT; k++) {
      const a = (k / MOSQUITO_COUNT) * TAU + 0.4;
      const rr = 24 + (k % 3) * 14;
      this._createMosquito(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr);
    }
    // люди в чёрных костюмах — у руин и колонн
    for (let k = 0; k < SUITMAN_COUNT; k++) {
      const a = (k / SUITMAN_COUNT) * TAU + 1.1;
      const rr = 8 + (k % 2) * 9;
      this._createSuitman(cx + Math.cos(a) * rr, cz + Math.sin(a) * rr);
    }
    // туристы — жертвы, бродят по острову
    const tSpots = [[-34, -8], [-30, 14], [-22, -18], [-16, 6]];
    for (let k = 0; k < TOURIST_COUNT; k++) {
      const [ox, oz] = tSpots[k % tSpots.length];
      this._createTourist(cx + ox, cz + oz);
    }
    this.total = this.enemies.length;
  }

  // ------------------------------------------------------------ сохранение
  loadDone(done) {
    if (!done) return;
    this.done = true;
    this._removeEnemies();
    this._hideBeamAndBag();
  }

  _removeEnemies() {
    const g = this.game;
    for (const e of this.enemies) {
      const idx = g.peds.indexOf(e);
      if (idx >= 0) g.peds.splice(idx, 1);
      if (e.kind === 'mosquito') {
        if (e.group.parent) e.group.parent.remove(e.group);
      } else if (e.dispose) {
        e.dispose(g.scene);
      } else if (e.group && e.group.parent) {
        e.group.parent.remove(e.group);
      }
      e.dead = true;
    }
    this.enemies.length = 0;
    this.mosquitoes.length = 0;
    this.suitmen.length = 0;
  }

  _hideBeamAndBag() {
    if (this.beam) this.beam.visible = false;
    if (this.bag) this.bag.visible = false;
    this.beamOn = false;
    this.bagState = 'none';
  }

  // ------------------------------------------------------------ небо: луч и мешок
  _spawnBeamAndBag() {
    const g = this.game;
    const cx = this.cx, cz = this.cz, top = this.top;
    if (!this.beam) {
      const grp = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0x8fdcff, transparent: true, opacity: 0.28, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.5, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 140, 20, 1, true), outerMat);
      outer.position.y = 70;
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.3, 140, 14, 1, true), innerMat);
      inner.position.y = 70;
      grp.add(outer, inner);
      grp.position.set(cx, top, cz);
      this.beam = grp;
      this._beamOuterMat = outerMat;
      this._beamInnerMat = innerMat;
      // световое кольцо на земле
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x9fe4ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.6, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(cx, top + 0.87, cz);
      this.ring = ring;
      this._ringMat = ringMat;
      g.scene.add(grp, ring);
    }
    this.beam.visible = true;
    this.ring.visible = true;
    this.beamOn = true;
    this.beamFade = 0;

    if (!this.bag) {
      const bag = new THREE.Group();
      const sackMat = new THREE.MeshStandardMaterial({
        color: 0xb8862e, roughness: 0.65, metalness: 0.25,
        emissive: 0xff9a20, emissiveIntensity: 0.35,
      });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), sackMat);
      body.scale.set(1.0, 1.12, 1.0);
      body.position.y = 0.78;
      body.castShadow = true;
      bag.add(body);
      const neck = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 10), sackMat);
      neck.position.y = 1.66;
      bag.add(neck);
      const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd42a2a, roughness: 0.5, emissive: 0x7a0f0f, emissiveIntensity: 0.5 });
      const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 16), ribbonMat);
      ribbon.rotation.x = Math.PI / 2;
      ribbon.position.y = 1.48;
      bag.add(ribbon);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), ribbonMat);
      knot.position.set(0.28, 1.56, 0.12);
      bag.add(knot);
      // золотая звезда на боку
      const starMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, toneMapped: false });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), starMat);
      star.scale.set(1, 1, 0.4);
      star.position.set(0, 0.86, 0.72);
      bag.add(star);
      const light = new THREE.PointLight(0xffc04a, 2.2, 20, 2);
      light.position.y = 1.1;
      bag.add(light);
      bag.position.set(cx, top + 70, cz);
      g.scene.add(bag);
      this.bag = bag;
    }
    this.bag.visible = true;
    this.bag.position.set(cx, top + 70, cz);
    this.bagState = 'falling';
    this.bagT = 0;
  }

  _onCleared() {
    const g = this.game;
    g.hud.notify('Павловы острова очищены! С неба спускается новогодний мешок…');
    g.audio?.missionComplete?.();
    this._spawnBeamAndBag();
  }

  _collectBag() {
    const g = this.game;
    this.done = true;
    this.bagState = 'collected';
    if (this.bag) this.bag.visible = false;
    g.cash += REWARD;
    g.hud.notify(`Новогодний мешок с неба! +${REWARD} TC`);
    g.audio?.cash?.();
    g.audio?.jackpot?.();
    g.updateStats?.();
    g.saveGame?.();
  }

  // ------------------------------------------------------------ обновление
  update(dt) {
    const g = this.game;
    if (!g || !g.player) return;
    const pp = g.player.position;
    const dC = Math.hypot(pp.x - this.cx, pp.z - this.cz);
    const playerOnIsland = dC < this.r + 26 && !(g.special && g.special.onMars);
    if (!this.arrived && dC < this.r + 40 && !this.done) {
      this.arrived = true;
      g.hud.notify(`Павловы острова: гигантские комары и люди в чёрных костюмах. Убей всех — осталось ${this.total - this.killed}`);
    }
    const t = g.time || 0;

    // ---- комары
    for (let i = this.mosquitoes.length - 1; i >= 0; i--) {
      const m = this.mosquitoes[i];
      if (m.dead) {
        if (m._removed) continue;
        m.deadT += dt;
        m.vy -= 18 * dt;
        m.position.y += m.vy * dt;
        m.group.rotation.z += dt * 6;
        const gy = g.world.groundHeight(m.position.x, m.position.z);
        if (m.position.y <= gy + 0.15) {
          m.position.y = gy + 0.15;
          m.vy = 0;
        }
        if (m.deadT > 1.1) {
          m._removed = true;
          if (m.group.parent) m.group.parent.remove(m.group);
          const pi = g.peds.indexOf(m);
          if (pi >= 0) g.peds.splice(pi, 1);
        }
        continue;
      }
      // цель: игрок или турист
      let tx = null, ty = 0, tz = 0, targetIsPlayer = false, best = 26;
      if (playerOnIsland) {
        const d = Math.hypot(pp.x - m.position.x, pp.z - m.position.z);
        if (d < best) { best = d; tx = pp.x; ty = pp.y; tz = pp.z; targetIsPlayer = true; }
      }
      for (const tu of this.tourists) {
        if (tu.dead) continue;
        const d = Math.hypot(tu.position.x - m.position.x, tu.position.z - m.position.z);
        if (d < best) { best = d; tx = tu.position.x; ty = tu.position.y; tz = tu.position.z; targetIsPlayer = false; }
      }
      m.biteCd = Math.max(0, m.biteCd - dt);
      let moving = false;
      let heading = m.heading;
      if (tx !== null) {
        m.state = 'dive';
        // кружит и пикирует: цель чуть выше и со смещением по фазе
        const wob = Math.sin(t * 3.2 + m.orbitA) * 0.7;
        const dx = tx - m.position.x, dz = tz - m.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        const goalY = ty + 1.25 + Math.sin(t * 4.1 + m.orbitA) * 0.25;
        if (dist > 1.05) {
          const sp = 6.2;
          const nx = dx / dist, nz = dz / dist;
          m.position.x += (nx - nz * wob * 0.35) * sp * dt;
          m.position.z += (nz + nx * wob * 0.35) * sp * dt;
          heading = Math.atan2(nz, nx);
          moving = true;
        }
        m.position.y += clamp(goalY - m.position.y, -3.2 * dt, 3.6 * dt);
        if (dist < 1.55 && Math.abs(m.position.y - (ty + 1.3)) < 1.4 && m.biteCd <= 0) {
          m.biteCd = 1.35;
          if (targetIsPlayer) {
            if (dC < this.r + 60) g.damagePlayer(6, m.position);
          } else {
            const tu = this.tourists.find((x) => !x.dead && Math.hypot(x.position.x - m.position.x, x.position.z - m.position.z) < 2.2);
            if (tu) {
              tu.hp -= 12;
              tu._fleeT = 3.5;
              tu._fleeFrom = { x: m.position.x, z: m.position.z };
              if (tu.hp <= 0) {
                const dir = new THREE.Vector3(tu.position.x - m.position.x, 0, tu.position.z - m.position.z);
                if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
                dir.normalize();
                g.hurtPed(tu, 200, dir, new THREE.Vector3(tu.position.x, tu.position.y + 1.0, tu.position.z));
              }
            }
          }
          g.audio?.hit?.();
        }
      } else {
        // патруль вокруг дома
        m.state = 'hover';
        m.orbitA += dt * m.orbitW;
        const gx = m.home.x + Math.cos(m.orbitA) * m.orbitR;
        const gz = m.home.z + Math.sin(m.orbitA) * m.orbitR;
        const gy = g.world.groundHeight(gx, gz) + 2.1 + Math.sin(t * 2.1 + m.orbitA) * 0.5;
        const dx = gx - m.position.x, dz = gz - m.position.z, dy = gy - m.position.y;
        const step = 3.4 * dt;
        const dl = Math.hypot(dx, dz);
        if (dl > 0.05) {
          m.position.x += (dx / dl) * Math.min(dl, step);
          m.position.z += (dz / dl) * Math.min(dl, step);
          heading = Math.atan2(dz, dx);
          moving = true;
        }
        m.position.y += clamp(dy, -step, step);
      }
      // не улетаем с острова
      const ox = m.position.x - this.cx, oz = m.position.z - this.cz;
      const or = Math.hypot(ox, oz);
      if (or > this.r - 6) {
        const k = (this.r - 6) / or;
        m.position.x = this.cx + ox * k;
        m.position.z = this.cz + oz * k;
      }
      // анимация крыльев и разворот
      m.heading = heading;
      m.group.rotation.y = Math.PI / 2 - heading;
      const flap = Math.sin(t * 58 + m.orbitA) * 0.75;
      m.wingL.rotation.z = -flap;
      m.wingR.rotation.z = flap;
      m.body.rotation.x = moving ? -0.12 : Math.sin(t * 5 + m.orbitA) * 0.06;
    }

    // ---- люди в чёрных костюмах
    for (const ped of this.suitmen) {
      if (ped.dead) continue;
      ped.biteCd = Math.max(0, ped.biteCd - dt);
      // цель: игрок (если на острове) или ближайший живой турист
      let target = null, isPlayer = false, best = playerOnIsland ? 34 : 0;
      if (playerOnIsland) {
        const d = Math.hypot(pp.x - ped.position.x, pp.z - ped.position.z);
        if (d < best) { best = d; target = pp; isPlayer = true; }
      }
      for (const tu of this.tourists) {
        if (tu.dead) continue;
        const d = Math.hypot(tu.position.x - ped.position.x, tu.position.z - ped.position.z);
        if (d < 26 && (target === null || d < best)) { best = d; target = tu.position; isPlayer = false; }
      }
      let sp = 0;
      if (target) {
        const dx = target.x - ped.position.x, dz = target.z - ped.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        if (dist > 1.15) {
          sp = 2.9;
          const nx = ped.position.x + (dx / dist) * sp * dt;
          const nz = ped.position.z + (dz / dist) * sp * dt;
          const or = Math.hypot(nx - this.cx, nz - this.cz);
          if (or < this.r - 4 && !g.world.isWater(nx, nz)) {
            ped.position.x = nx;
            ped.position.z = nz;
          }
          ped.heading = Math.atan2(dz, dx);
          ped.group.rotation.y = Math.PI / 2 - ped.heading;
        } else {
          ped.heading = Math.atan2(dz, dx);
          ped.group.rotation.y = Math.PI / 2 - ped.heading;
          if (ped.biteCd <= 0) {
            ped.biteCd = 1.25;
            if (isPlayer) {
              if (dC < this.r + 60) g.damagePlayer(9, ped.position);
            } else {
              const tu = this.tourists.find((x) => !x.dead && x.position.distanceTo(ped.position) < 2.2);
              if (tu) {
                tu.hp -= 16;
                tu._fleeT = 3.5;
                tu._fleeFrom = { x: ped.position.x, z: ped.position.z };
                if (tu.hp <= 0) {
                  const dir = new THREE.Vector3(tu.position.x - ped.position.x, 0, tu.position.z - ped.position.z);
                  if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
                  dir.normalize();
                  g.hurtPed(tu, 200, dir, new THREE.Vector3(tu.position.x, tu.position.y + 1.0, tu.position.z));
                }
              }
            }
            // выпад рукой
            ped.armR.rotation.x = -1.5;
          }
        }
        // не даём уйти в воду
        if (g.world.isWater(ped.position.x, ped.position.z)) {
          const lx = this.cx - ped.position.x, lz = this.cz - ped.position.z;
          const ll = Math.hypot(lx, lz) || 1;
          ped.position.x += (lx / ll) * 2 * dt;
          ped.position.z += (lz / ll) * 2 * dt;
        }
      } else {
        // блуждает у своей точки
        ped._wanderT -= dt;
        if (ped._wanderT <= 0) {
          ped._wanderT = 2.5 + this.rng() * 4;
          const a = this.rng() * TAU, rr = 3 + this.rng() * 8;
          const wx = ped._anchor.x + Math.cos(a) * rr, wz = ped._anchor.z + Math.sin(a) * rr;
          const or = Math.hypot(wx - this.cx, wz - this.cz);
          ped._wt = or < this.r - 8 ? { x: wx, z: wz } : { x: this.cx, z: this.cz };
        }
        const dx = ped._wt.x - ped.position.x, dz = ped._wt.z - ped.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.6) {
          sp = 1.15;
          ped.position.x += (dx / dist) * sp * dt;
          ped.position.z += (dz / dist) * sp * dt;
          ped.heading = Math.atan2(dz, dx);
          ped.group.rotation.y = Math.PI / 2 - ped.heading;
        }
      }
      ped.updateAnimation(dt, sp);
      ped.position.y = g.world.groundHeight(ped.position.x, ped.position.z);
    }

    // ---- туристы (жертвы)
    for (const tu of this.tourists) {
      if (tu.dead) continue;
      tu._wanderT = (tu._wanderT || 0) - dt;
      if (tu._fleeT > 0) tu._fleeT -= dt;
      // угроза рядом?
      let threat = null, td = 9;
      for (const s of this.suitmen) {
        if (s.dead) continue;
        const d = Math.hypot(s.position.x - tu.position.x, s.position.z - tu.position.z);
        if (d < td) { td = d; threat = s.position; }
      }
      for (const m of this.mosquitoes) {
        if (m.dead) continue;
        const d = Math.hypot(m.position.x - tu.position.x, m.position.z - tu.position.z);
        if (d < td) { td = d; threat = m.position; }
      }
      let sp = 0;
      if (tu._fleeT > 0 && tu._fleeFrom) {
        const dx = tu.position.x - tu._fleeFrom.x, dz = tu.position.z - tu._fleeFrom.z;
        const l = Math.hypot(dx, dz) || 1;
        sp = 4.4;
        const nx = tu.position.x + (dx / l) * sp * dt;
        const nz = tu.position.z + (dz / l) * sp * dt;
        const or = Math.hypot(nx - this.cx, nz - this.cz);
        if (or < this.r - 5 && !g.world.isWater(nx, nz)) {
          tu.position.x = nx; tu.position.z = nz;
          tu.heading = Math.atan2(dz, dx);
          tu.group.rotation.y = Math.PI / 2 - tu.heading;
        } else {
          tu._fleeT = 0;
        }
        if (threat && Math.hypot(tu.position.x - threat.x, tu.position.z - threat.z) < 4) {
          tu._fleeFrom = { x: threat.x, z: threat.z };
          tu._fleeT = Math.max(tu._fleeT, 1.6);
        }
      } else {
        if (tu._wanderT <= 0 || Math.hypot(tu._wp.x - tu.position.x, tu._wp.z - tu.position.z) < 1.2) {
          tu._wanderT = 4 + this.rng() * 5;
          const a = this.rng() * TAU, rr = 8 + this.rng() * 54;
          const wx = this.cx + Math.cos(a) * rr, wz = this.cz + Math.sin(a) * rr;
          if (!g.world.isWater(wx, wz)) tu._wp = { x: wx, z: wz };
        }
        const dx = tu._wp.x - tu.position.x, dz = tu._wp.z - tu.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.5) {
          sp = tu.speed;
          tu.position.x += (dx / dist) * sp * dt;
          tu.position.z += (dz / dist) * sp * dt;
          tu.heading = Math.atan2(dz, dx);
          tu.group.rotation.y = Math.PI / 2 - tu.heading;
        }
        if (g.world.isWater(tu.position.x, tu.position.z)) {
          tu._wp = { x: this.cx, z: this.cz };
        }
      }
      tu.updateAnimation(dt, sp);
      tu.position.y = g.world.groundHeight(tu.position.x, tu.position.z);
    }

    // ---- счётчик убитых и зачистка
    let alive = 0;
    for (const e of this.enemies) if (!e.dead) alive++;
    const killed = this.total - alive;
    if (killed !== this._lastCount) {
      this._lastCount = killed;
      this.killed = killed;
      if (!this.done && alive > 0 && (killed % 4 === 0 || alive <= 3)) {
        g.hud.notify(`Павловы острова: осталось существ — ${alive}`);
      }
    }
    if (!this.done && this.total > 0 && alive === 0 && this.bagState === 'none') {
      this._onCleared();
    }

    // ---- луч и мешок
    if (this.beamOn) {
      const pulse = 0.75 + Math.sin(t * 5.2) * 0.25;
      if (this._beamOuterMat) this._beamOuterMat.opacity = 0.26 * pulse;
      if (this._beamInnerMat) this._beamInnerMat.opacity = 0.5 * pulse;
      if (this.beam) this.beam.rotation.y += dt * 0.6;
      if (this.ring) {
        this.ring.rotation.z += dt * 0.9;
        const rs = 1 + Math.sin(t * 3.4) * 0.06;
        this.ring.scale.set(rs, rs, 1);
      }
      if (this.bagState === 'falling' && this.bag) {
        this.bagT += dt;
        const dur = 2.4;
        const k = clamp(this.bagT / dur, 0, 1);
        const eased = 1 - Math.pow(1 - k, 2.2);
        const y0 = this.top + 70, y1 = this.top + 0.8;
        this.bag.position.y = y0 + (y1 - y0) * eased;
        this.bag.rotation.y += dt * 3.2;
        if (k >= 1) {
          this.bagState = 'landed';
          this.bagT = 0;
          g.audio?.thud?.();
          g.hud.notify('Новогодний мешок приземлился в центре руин!');
        }
      } else if (this.bagState === 'landed' && this.bag) {
        this.bagT += dt;
        this.bag.rotation.y += dt * 1.1;
        this.bag.position.y = this.top + 0.8 + Math.sin(t * 2.4) * 0.12;
        if (Math.hypot(pp.x - this.bag.position.x, pp.z - this.bag.position.z) < 4.2 && Math.abs(pp.y - this.top) < 6) {
          this._collectBag();
        }
      } else if (this.bagState === 'collected') {
        this.beamFade += dt;
        const k = clamp(1 - this.beamFade / 1.6, 0, 1);
        if (this._beamOuterMat) this._beamOuterMat.opacity = 0.26 * k;
        if (this._beamInnerMat) this._beamInnerMat.opacity = 0.5 * k;
        if (this._ringMat) this._ringMat.opacity = 0.6 * k;
        if (k <= 0) {
          this._hideBeamAndBag();
        }
      }
    }
  }
}
