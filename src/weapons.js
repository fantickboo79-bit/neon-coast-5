// weapons.js — 3D-модели 7 стволов: вид от первого лица (viewmodel) и оружие в руке у персонажа
import * as THREE from 'three';

const cache = new Map();
function M(color, roughness = 0.5, metalness = 0.55) {
  const k = `${color}|${roughness}|${metalness}`;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return cache.get(k);
}

const STEEL = () => M(0x2b3038, 0.34, 0.86);
const DARK = () => M(0x14171c, 0.62, 0.35);
const POLY = () => M(0x22262c, 0.82, 0.08);
const WOOD = () => M(0x7a4a24, 0.74, 0.05);
const WOOD_D = () => M(0x5a3418, 0.78, 0.05);
const BRASS = () => M(0xc9a24a, 0.35, 0.85);
const OLIVE = () => M(0x4a5230, 0.7, 0.25);
const RED = () => M(0xb8322a, 0.55, 0.3);

function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
const box = (p, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => part(p, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
const cyl = (p, rt, rb, h, mat, x, y, z, rx = Math.PI / 2, seg = 10) => part(p, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, 0, 0);

// ствол смотрит в +Z, рукоять у начала координат
function buildGun(key) {
  const g = new THREE.Group();
  g.name = 'gun-' + key;
  const muzzle = new THREE.Object3D();
  const steel = STEEL(), dark = DARK(), poly = POLY();

  if (key === 'pistol') {
    box(g, 0.052, 0.07, 0.34, steel, 0, 0.075, 0.12);        // затвор
    box(g, 0.044, 0.045, 0.3, dark, 0, 0.02, 0.09);          // рамка
    box(g, 0.046, 0.17, 0.085, poly, 0, -0.085, -0.035, -0.3); // рукоять
    box(g, 0.05, 0.1, 0.05, poly, 0, -0.06, 0.07);           // магазин
    part(g, new THREE.TorusGeometry(0.032, 0.008, 6, 10, Math.PI), dark, 0, -0.012, 0.075, 0, Math.PI / 2, Math.PI);
    cyl(g, 0.016, 0.016, 0.07, dark, 0, 0.078, 0.31);
    box(g, 0.012, 0.02, 0.03, steel, 0, 0.118, 0.25);        // целик
    box(g, 0.012, 0.018, 0.022, steel, 0, 0.118, 0.02);      // мушка
    part(g, new THREE.SphereGeometry(0.008, 6, 5), M(0x5ff2ff, 0.3, 0.1), 0, 0.132, 0.02);
    muzzle.position.set(0, 0.078, 0.36);
  } else if (key === 'smg') {
    box(g, 0.07, 0.11, 0.46, poly, 0, 0.05, 0.14);          // корпус
    box(g, 0.06, 0.05, 0.4, steel, 0, 0.115, 0.13);         // затворная крышка
    cyl(g, 0.026, 0.022, 0.24, dark, 0, 0.06, 0.48);        // ствол в кожухе
    cyl(g, 0.034, 0.034, 0.1, steel, 0, 0.06, 0.4);
    box(g, 0.03, 0.03, 0.22, steel, 0, 0.15, 0.42);         // планка
    box(g, 0.05, 0.26, 0.075, steel, 0, -0.12, 0.12, 0.18); // магазин
    box(g, 0.048, 0.16, 0.075, poly, 0, -0.075, -0.03, -0.32);
    part(g, new THREE.TorusGeometry(0.036, 0.009, 6, 10, Math.PI), dark, 0, -0.01, 0.06, 0, Math.PI / 2, Math.PI);
    box(g, 0.012, 0.085, 0.2, steel, 0, 0.035, -0.18);      // складной приклад
    box(g, 0.056, 0.11, 0.03, poly, 0, 0.03, -0.29);
    box(g, 0.056, 0.075, 0.11, poly, 0, -0.03, 0.32);       // передняя рукоять
    box(g, 0.016, 0.05, 0.03, steel, 0, 0.152, 0.58);       // мушка
    muzzle.position.set(0, 0.06, 0.62);
  } else if (key === 'shotgun') {
    cyl(g, 0.026, 0.03, 0.86, steel, 0, 0.07, 0.36);        // ствол
    cyl(g, 0.024, 0.024, 0.62, dark, 0, 0.018, 0.3);        // магазин
    box(g, 0.075, 0.08, 0.22, WOOD(), 0, 0.012, 0.34);      // цевьё-помпа
    for (let i = 0; i < 5; i++) box(g, 0.08, 0.012, 0.02, WOOD_D(), 0, 0.012, 0.25 + i * 0.045);
    box(g, 0.066, 0.11, 0.28, steel, 0, 0.055, 0.05);       // коробка
    box(g, 0.06, 0.16, 0.08, WOOD(), 0, -0.06, -0.06, -0.38);
    box(g, 0.058, 0.13, 0.4, WOOD(), 0, -0.035, -0.3, 0.14); // приклад
    box(g, 0.062, 0.15, 0.03, WOOD_D(), 0, -0.06, -0.49, 0.14);
    box(g, 0.02, 0.03, 0.03, BRASS(), 0, 0.125, 0.75);
    part(g, new THREE.SphereGeometry(0.02, 8, 6), M(0xff3a2a, 0.3, 0.1), 0, 0.125, 0.74);
    muzzle.position.set(0, 0.07, 0.8);
  } else if (key === 'rifle') {
    box(g, 0.062, 0.1, 0.42, steel, 0, 0.055, 0.12);        // ствольная коробка
    box(g, 0.058, 0.035, 0.28, dark, 0, 0.115, 0.14);
    box(g, 0.062, 0.062, 0.22, WOOD(), 0, 0.05, 0.44);      // цевьё
    box(g, 0.04, 0.045, 0.1, WOOD_D(), 0, 0.095, 0.42);     // газовая трубка
    cyl(g, 0.018, 0.018, 0.5, dark, 0, 0.06, 0.58);         // ствол
    cyl(g, 0.026, 0.022, 0.07, steel, 0, 0.06, 0.84);       // дульный тормоз
    box(g, 0.014, 0.07, 0.025, steel, 0, 0.125, 0.72);      // мушка
    box(g, 0.058, 0.26, 0.085, steel, 0, -0.115, 0.14, 0.36); // магазин изогнутый
    box(g, 0.055, 0.1, 0.09, dark, 0, -0.16, 0.2, 0.95);
    box(g, 0.05, 0.16, 0.075, WOOD_D(), 0, -0.07, -0.05, -0.3);
    part(g, new THREE.TorusGeometry(0.034, 0.008, 6, 10, Math.PI), dark, 0, -0.004, 0.06, 0, Math.PI / 2, Math.PI);
    box(g, 0.056, 0.12, 0.38, WOOD(), 0, -0.035, -0.28, 0.12); // приклад
    box(g, 0.06, 0.135, 0.03, WOOD_D(), 0, -0.06, -0.46, 0.12);
    muzzle.position.set(0, 0.06, 0.9);
  } else if (key === 'sniper') {
    box(g, 0.066, 0.085, 0.5, OLIVE(), 0, 0.05, 0.1);       // ложа-коробка
    cyl(g, 0.02, 0.024, 1.02, dark, 0, 0.075, 0.52);        // длинный ствол
    cyl(g, 0.034, 0.03, 0.1, steel, 0, 0.075, 1.03);        // дульник
    cyl(g, 0.024, 0.024, 0.12, steel, 0, 0.075, 0.02);
    // оптика
    cyl(g, 0.048, 0.048, 0.34, dark, 0, 0.19, 0.16);
    cyl(g, 0.058, 0.048, 0.07, steel, 0, 0.19, 0.35);
    cyl(g, 0.054, 0.04, 0.06, steel, 0, 0.19, -0.02);
    part(g, new THREE.SphereGeometry(0.04, 8, 6), M(0x2a8cff, 0.2, 0.6), 0, 0.19, 0.385);
    box(g, 0.03, 0.08, 0.03, steel, 0, 0.125, 0.1);
    box(g, 0.03, 0.08, 0.03, steel, 0, 0.125, 0.24);
    box(g, 0.02, 0.05, 0.03, steel, 0, 0.22, 0.16);
    // приклад с упором для щеки
    box(g, 0.06, 0.11, 0.42, OLIVE(), 0, 0.015, -0.34, 0.06);
    box(g, 0.062, 0.055, 0.24, WOOD_D(), 0, 0.085, -0.36);
    box(g, 0.064, 0.15, 0.035, dark, 0, -0.01, -0.56, 0.06);
    box(g, 0.05, 0.14, 0.08, OLIVE(), 0, -0.065, -0.04, -0.3);
    part(g, new THREE.TorusGeometry(0.034, 0.008, 6, 10, Math.PI), steel, 0, 0.006, 0.05, 0, Math.PI / 2, Math.PI);
    box(g, 0.02, 0.02, 0.28, steel, 0, -0.03, 0.66);        // сошки
    box(g, 0.02, 0.16, 0.02, steel, 0, -0.1, 0.56, 0.35);
    box(g, 0.02, 0.16, 0.02, steel, 0, -0.1, 0.76, -0.35);
    muzzle.position.set(0, 0.075, 1.1);
  } else if (key === 'rpg') {
    cyl(g, 0.058, 0.058, 1.0, OLIVE(), 0, 0.06, 0.16, Math.PI / 2, 12);  // труба
    cyl(g, 0.075, 0.058, 0.12, dark, 0, 0.06, -0.36, Math.PI / 2, 12);   // раструб
    cyl(g, 0.066, 0.066, 0.08, steel, 0, 0.06, 0.68, Math.PI / 2, 12);
    part(g, new THREE.ConeGeometry(0.11, 0.34, 12), M(0x5a6a3a, 0.6, 0.2), 0, 0.06, 0.9, Math.PI / 2); // боеголовка
    cyl(g, 0.045, 0.045, 0.12, RED(), 0, 0.06, 0.7, Math.PI / 2, 12);
    box(g, 0.05, 0.15, 0.07, WOOD_D(), 0, -0.06, 0.02, -0.2);            // рукоять
    box(g, 0.045, 0.13, 0.065, WOOD_D(), 0, -0.05, 0.28, -0.1);           // передняя рукоять
    box(g, 0.03, 0.11, 0.05, dark, 0.075, 0.12, 0.12);                    // прицел
    box(g, 0.055, 0.04, 0.05, steel, 0, 0.135, 0.42);
    muzzle.position.set(0, 0.06, 1.1);
  } else if (key === 'minigun') {
    box(g, 0.2, 0.2, 0.36, steel, 0, 0.05, 0.06);                         // корпус
    box(g, 0.22, 0.06, 0.26, dark, 0, 0.16, 0.04);
    const spin = new THREE.Group();
    spin.position.set(0, 0.05, 0.24);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.82, 8), dark);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.062, Math.sin(a) * 0.062, 0.41);
      spin.add(b);
    }
    for (const z of [0.06, 0.42, 0.78]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 14), steel);
      ring.position.z = z; spin.add(ring);
    }
    g.add(spin);
    g.userData.spin = spin;
    box(g, 0.17, 0.2, 0.24, OLIVE(), -0.17, -0.02, 0.0);                  // ящик с патронами
    box(g, 0.1, 0.06, 0.3, BRASS(), -0.1, 0.1, 0.12);
    box(g, 0.05, 0.16, 0.08, dark, 0, -0.09, -0.12, -0.25);
    box(g, 0.05, 0.14, 0.07, dark, 0, -0.07, 0.3, -0.1);
    box(g, 0.03, 0.08, 0.3, dark, 0.13, 0.1, 0.02);
    muzzle.position.set(0, 0.05, 0.88);
  } else if (key === 'hammer') {
    // молот-кувалда в духе Teardown: деревянная рукоять, стальная башка, синяя изолента
    const handle = WOOD();
    box(g, 0.055, 0.055, 0.86, handle, 0, -0.02, 0.3, 0.06);
    box(g, 0.062, 0.062, 0.16, M(0x2b4a8c, 0.7, 0.05), 0, -0.02, 0.0, 0.06);
    box(g, 0.062, 0.062, 0.1, M(0x1c1c20, 0.85, 0.05), 0, -0.03, -0.08, 0.06);
    // головка молота
    box(g, 0.16, 0.16, 0.3, steel, 0, 0.0, 0.68, 0.06);
    box(g, 0.18, 0.12, 0.08, dark, 0, 0.0, 0.84, 0.06);
    box(g, 0.18, 0.12, 0.08, dark, 0, 0.0, 0.52, 0.06);
    box(g, 0.14, 0.03, 0.22, M(0x8f98a4, 0.3, 0.85), 0, 0.08, 0.68, 0.06);
    // блик-полоска
    box(g, 0.02, 0.05, 0.2, M(0xc9d2dc, 0.2, 0.9), 0.082, 0.02, 0.68, 0.06);
    muzzle.position.set(0, 0, 0.86);
  }
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  g.userData.key = key;
  return g;
}

export function createWeaponMesh(key) {
  return buildGun(key);
}

// ---------------------------------------------------------------- viewmodel (от первого лица)

export class ViewModel {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'viewmodel';
    this.root.renderOrder = 10;
    camera.add(this.root);

    // мягкая подсветка, чтобы оружие читалось даже ночью
    const fill = new THREE.PointLight(0xfff1dc, 2.4, 3.2, 1.4);
    fill.position.set(0.35, 0.2, 0.05);
    camera.add(fill);
    this.fill = fill;

    this.holder = new THREE.Group();
    this.root.add(this.holder);

    // рука: предплечье + кисть (держится за рукоять)
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055, 0.3, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0x2a3a52, roughness: 0.85, metalness: 0.02 })
    );
    sleeve.position.set(0.02, -0.09, 0.24);
    sleeve.rotation.x = 1.02;
    sleeve.rotation.z = -0.22;
    arm.add(sleeve);
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a67c, roughness: 0.72, metalness: 0.02 });
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), skinMat);
    hand.position.set(0, -0.075, 0.03);
    hand.scale.set(0.9, 1.15, 1.0);
    arm.add(hand);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.05, 4, 8), skinMat);
    thumb.position.set(-0.035, -0.045, -0.01);
    thumb.rotation.z = 0.6;
    arm.add(thumb);
    this.arm = arm;
    this.holder.add(arm);

    this.guns = {};
    this.holder.scale.setScalar(0.78);
    this.key = null;
    this.kickT = 0;
    this.aimK = 0;
    this.time = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.spin = 0;
    this.visible = true;
  }

  setWeapon(key) {
    if (this.key === key) return;
    this.key = key;
    for (const k of Object.keys(this.guns)) this.guns[k].visible = false;
    if (!this.guns[key]) {
      const g = buildGun(key);
      g.traverse((o) => {
        if (o.isMesh) { o.frustumCulled = false; o.receiveShadow = false; o.castShadow = false; }
      });
      const holder = new THREE.Group();
      holder.add(g);
      // для вида от первого лица ствол развёрнут в -Z (вперёд по камере)
      holder.rotation.y = Math.PI;
      this.holder.add(holder);
      this.guns[key] = holder;
    }
    this.guns[key].visible = true;
    // длина ствола смещает оружие чуть назад, чтобы дуло было в кадре
    const len = { pistol: 0, smg: 0.03, shotgun: 0.1, rifle: 0.08, sniper: 0.12, rpg: 0.12, minigun: 0.04, hammer: 0.1 }[key] || 0;
    this.holder.userData.zOff = -len;
  }

  kick(amount = 1) {
    this.kickT = Math.min(1.6, this.kickT + amount);
  }

  update(dt, s) {
    const vis = !!s.visible;
    this.root.visible = vis;
    this.fill.intensity = vis ? 2.4 : 0;
    if (!vis) return;
    if (s.key && s.key !== this.key) this.setWeapon(s.key);

    const speedK = Math.min((s.speed || 0) / 8.6, 1) * (s.onGround ? 1 : 0.25);
    this.time += dt * (3.2 + (s.speed || 0) * 0.9);
    const bx = Math.sin(this.time) * 0.011 * speedK;
    const by = Math.abs(Math.cos(this.time)) * 0.013 * speedK;

    // инерция от поворота камеры
    const tx = Math.max(-0.04, Math.min(0.04, -(s.lookDx || 0) * 0.00035));
    const ty = Math.max(-0.03, Math.min(0.03, (s.lookDy || 0) * 0.0003));
    this.swayX += (tx - this.swayX) * Math.min(dt * 9, 1);
    this.swayY += (ty - this.swayY) * Math.min(dt * 9, 1);

    const targetAim = s.aiming ? 1 : 0;
    this.aimK += (targetAim - this.aimK) * Math.min(dt * 12, 1);

    this.kickT = Math.max(0, this.kickT - dt * 8.5);
    const k = this.kickT;

    // перезарядка: ствол уходит вниз и возвращается
    let reloadDip = 0, reloadRot = 0;
    if (s.reloading > 0) {
      const pr = Math.min(1, Math.max(0, s.reloading / 1.1));
      reloadDip = Math.sin(Math.min(1, (1 - pr) * 1.6) * Math.PI) * 0.2;
      reloadRot = Math.sin((1 - pr) * Math.PI * 2) * 0.35;
    }

    const zOff = this.holder.userData.zOff || 0;
    const px = 0.24 - this.aimK * 0.222 + bx + this.swayX;
    const py = -0.2 + this.aimK * 0.07 - by + this.swayY * 0.6 - reloadDip - this.aimK * 0.01;
    const pz = -0.44 + zOff * 0.7 + k * 0.075 + this.aimK * 0.045;
    this.holder.position.set(px, py, pz);
    this.holder.rotation.set(k * 0.2 - reloadRot - this.aimK * 0.015, -0.06 + this.aimK * 0.055 + this.swayX * 1.2, reloadRot * 0.5 - this.aimK * 0.02);

    // вращение стволов минигана
    if (this.key === 'minigun' && this.guns.minigun) {
      const spin = this.guns.minigun.children[0]?.userData.spin;
      if (spin) { this.spin += dt * (s.firing ? 34 : 4); spin.rotation.z = this.spin; }
    }
  }

  muzzleWorld(out = new THREE.Vector3()) {
    const holder = this.guns[this.key];
    if (!holder) return null;
    const gun = holder.children[0];
    const m = gun.userData.muzzle;
    if (!m) return null;
    this.root.updateWorldMatrix(true, true);
    return m.getWorldPosition(out);
  }
}

// ---------------------------------------------------------------- оружие в руке (третье лицо)

export function attachThirdPersonWeapon(player, key) {
  if (!player || !player.armR) return;
  if (player.rig === 'dog' || player.charId === 'chop') return;
  const arm = player.armR;
  if (arm._tpHolder) {
    arm.remove(arm._tpHolder);
    arm._tpHolder = null;
  }
  const gun = buildGun(key);
  gun.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  const holder = new THREE.Group();
  holder.add(gun);
  // рука висит вниз (-Y) и при прицеливании поворачивается вперёд (rotation.x ≈ -1.35).
  // Ствол разворачиваем вдоль оси руки: в покое оружие смотрит вниз, в прицеле — точно вперёд.
  gun.rotation.set(Math.PI / 2 - 0.18, 0, 0);
  gun.position.set(0, 0, 0.02);
  holder.position.set(0.01, -0.47, 0.03);
  holder.scale.setScalar(1.22);
  arm.add(holder);
  arm._tpHolder = holder;
  arm._tpKey = key;
}

export function setThirdPersonWeaponVisible(player, visible, key) {
  if (!player || !player.armR) return;
  const arm = player.armR;
  if (key && arm._tpKey !== key) attachThirdPersonWeapon(player, key);
  if (arm._tpHolder) arm._tpHolder.visible = !!visible;
}
