// actors.js — characters, vehicles, traffic and pedestrians
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

// тротуарное кольцо квартала: пешеходы ходят по периметру, а не срезают через дороги и дома
const RING_INSET = 3.2; // от края квартала внутрь, до оси тротуара
function ringLen(h) { return h * 8; }
function ringPoint(cx, cz, h, s) {
  const total = ringLen(h);
  s = ((s % total) + total) % total;
  if (s < 2 * h) return { x: cx - h + s, z: cz - h };
  if (s < 4 * h) return { x: cx + h, z: cz - h + (s - 2 * h) };
  if (s < 6 * h) return { x: cx + h - (s - 4 * h), z: cz + h };
  return { x: cx - h, z: cz + h - (s - 6 * h) };
}
function ringParam(cx, cz, h, x, z) {
  const rx = x - cx, rz = z - cz;
  const t = [
    { d: Math.abs(rz + h) + Math.max(0, Math.abs(rx) - h), s: clamp(rx, -h, h) + h },
    { d: Math.abs(rx - h) + Math.max(0, Math.abs(rz) - h), s: 2 * h + clamp(rz, -h, h) + h },
    { d: Math.abs(rz - h) + Math.max(0, Math.abs(rx) - h), s: 4 * h + (h - clamp(rx, -h, h)) },
    { d: Math.abs(rx + h) + Math.max(0, Math.abs(rz) - h), s: 6 * h + (h - clamp(rz, -h, h)) },
  ];
  t.sort((a, b) => a.d - b.d);
  return t[0].s;
}

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.03 });
const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.62 });
const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x0b1018, roughness: 0.24, metalness: 0.3, transparent: true, opacity: 0.48,
});
const partMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
let WHEEL_GEO = null;

// водитель-болванка в салоне (виден сквозь стекло, пока машиной управляет ИИ)
function addDriverFigure(car, jacket = 0x2a3442) {
  const spec = car.spec;
  const skin = SKIN[Math.floor(Math.random() * SKIN.length)];
  const torso = box(0.36, 0.36, 0.22, 0, 0, 0, jacket);
  const head = new THREE.SphereGeometry(0.13, 8, 6).translate(0, 0.3, 0);
  const g = mergeGeometries([torso, tint(head, skin)], false);
  const mesh = new THREE.Mesh(g, bodyMat);
  if (spec.bike) {
    mesh.position.set(0, 1.0, -spec.l * 0.12);
  } else {
    const cabinY = 0.52 + spec.h * 0.55;
    mesh.position.set(0.34, cabinY + 0.22, -spec.l * 0.04 - 0.05);
  }
  car.group.add(mesh);
  car.driverFigure = mesh;
  return mesh;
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

function capsule(radius, length, x, y, z, color) {
  const g = new THREE.CapsuleGeometry(radius, length, 3, 8);
  g.translate(x, y, z);
  return tint(g, color);
}

// ---------------------------------------------------------------- character

const SKIN = [0xd9a67c, 0xb87c54, 0x8a5a3a, 0xe6bb92, 0x6d4326, 0xc98f6a, 0xf0c8a4];
const HAIR = [0x1a1410, 0x2b1d12, 0x4a3520, 0x8c6a3a, 0x111114, 0x5a5a5a, 0xc8a24a, 0x7a2a1a, 0xe8e2d8];
const JACKET = [0x27303c, 0x3a2a26, 0x2c3a2c, 0x3d3d44, 0x5a2b2b, 0x243a4a, 0x6b5a3a, 0x1e2228, 0x8a2a4a, 0x2a6a7a];
const PANTS = [0x1c2028, 0x2a2a30, 0x33302a, 0x22262e, 0x3a4a6a, 0x1a1c20, 0x4a4238];
const SHIRTS = [0xe8eef5, 0x1a1c22, 0xd83a3a, 0x2a8ad8, 0xf2c23e, 0x4ac87a, 0xff6ade, 0xf4f4f4];
const SHOES = [0x15161a, 0xe8eef5, 0x7a1f1f, 0x2a4a8a, 0x1f1f24, 0x3a3a40];

function shade(hex, k = 0.72) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(k);
  return c.getHex();
}

function humanLook(rng, opts) {
  return {
    skin: opts.skin ?? SKIN[Math.floor(rng() * SKIN.length)],
    hair: opts.hair ?? HAIR[Math.floor(rng() * HAIR.length)],
    jacket: opts.jacket ?? JACKET[Math.floor(rng() * JACKET.length)],
    pants: opts.pants ?? PANTS[Math.floor(rng() * PANTS.length)],
    shirt: opts.shirt ?? SHIRTS[Math.floor(rng() * SHIRTS.length)],
    shoe: opts.shoe ?? SHOES[Math.floor(rng() * SHOES.length)],
    female: opts.female ?? (opts.gender === 'f' || (opts.gender !== 'm' && rng() < 0.45)),
  };
}

// Торс: бёдра, ремень с пряжкой, талия, грудь, плечи, воротник, футболка, молния, капюшон
function torsoGeos(c) {
  const sx = c.female ? 0.225 : 0.265;
  const g = [
    box(0.33, 0.2, 0.21, 0, 0.93, 0, c.pants),
    box(0.35, 0.05, 0.225, 0, 1.04, 0, 0x101216),
    box(0.07, 0.05, 0.02, 0, 1.04, 0.115, 0xd8b24a),
    box(c.female ? 0.28 : 0.32, 0.18, 0.2, 0, 1.12, 0, c.jacket),
    box(c.female ? 0.38 : 0.43, 0.34, 0.25, 0, 1.31, 0, c.jacket),
    box(sx * 2 - 0.02, 0.1, 0.26, 0, 1.465, 0, c.jacket),
    tint(new THREE.SphereGeometry(0.085, 10, 8).scale(1.05, 0.9, 1).translate(-sx, 1.42, 0), c.jacket),
    tint(new THREE.SphereGeometry(0.085, 10, 8).scale(1.05, 0.9, 1).translate(sx, 1.42, 0), c.jacket),
    box(0.2, 0.06, 0.22, 0, 1.52, -0.005, shade(c.jacket, 0.85)),
    box(0.1, 0.22, 0.02, 0, 1.36, 0.128, c.shirt),
    box(0.016, 0.36, 0.012, 0, 1.28, 0.134, 0x1a1b20),
    box(0.3, 0.2, 0.1, 0, 1.42, -0.15, shade(c.jacket, 0.8)),
  ];
  if (c.female) {
    g.push(tint(new THREE.SphereGeometry(0.085, 10, 8).scale(1.05, 0.95, 0.9).translate(-0.085, 1.31, 0.075), c.jacket));
    g.push(tint(new THREE.SphereGeometry(0.085, 10, 8).scale(1.05, 0.95, 0.9).translate(0.085, 1.31, 0.075), c.jacket));
  }
  return g;
}

// Голова: череп, челюсть, уши, нос, глаза с зрачками, брови, рот, причёска, очки
function headGeos(c, rng, opts) {
  const g = [
    tint(new THREE.CylinderGeometry(0.052, 0.06, 0.11, 8).translate(0, 1.52, 0), c.skin),
    tint(new THREE.SphereGeometry(0.132, 14, 12).scale(0.9, 1.08, 0.98).translate(0, 1.64, 0), c.skin),
    tint(new THREE.SphereGeometry(0.098, 12, 10).scale(0.9, 0.82, 0.95).translate(0, 1.575, 0.022), c.skin),
    tint(new THREE.SphereGeometry(0.028, 6, 5).scale(0.45, 1, 0.8).translate(-0.12, 1.635, -0.005), c.skin),
    tint(new THREE.SphereGeometry(0.028, 6, 5).scale(0.45, 1, 0.8).translate(0.12, 1.635, -0.005), c.skin),
    tint(new THREE.ConeGeometry(0.024, 0.06, 6).rotateX(Math.PI / 2).translate(0, 1.622, 0.132), shade(c.skin, 0.93)),
  ];
  for (const sx of [-1, 1]) {
    g.push(tint(new THREE.SphereGeometry(0.027, 8, 6).scale(1, 0.85, 0.6).translate(sx * 0.05, 1.655, 0.108), 0xf2f2f2));
    g.push(tint(new THREE.SphereGeometry(0.013, 6, 5).translate(sx * 0.05, 1.655, 0.124), 0x2a1c12));
    g.push(box(0.055, 0.012, 0.016, sx * 0.05, 1.692, 0.112, shade(c.hair, 0.8)));
  }
  g.push(box(0.06, 0.012, 0.016, 0, 1.578, 0.112, 0x7a3a3a));
  const style = opts.hairStyle || (c.female ? 'long' : (rng() < 0.1 ? 'bald' : rng() < 0.22 ? 'buzz' : 'short'));
  if (style !== 'bald') {
    g.push(tint(new THREE.SphereGeometry(0.14, 14, 10).scale(0.94, 0.8, 1.02).translate(0, 1.688, -0.012), c.hair));
    g.push(box(0.2, 0.045, 0.05, 0, 1.735, 0.1, c.hair));
  }
  if (style === 'long') {
    g.push(tint(new THREE.SphereGeometry(0.13, 12, 10).scale(1.02, 1.5, 0.55).translate(0, 1.58, -0.09), c.hair));
    g.push(box(0.05, 0.34, 0.09, -0.128, 1.56, -0.01, c.hair));
    g.push(box(0.05, 0.34, 0.09, 0.128, 1.56, -0.01, c.hair));
  } else if (style === 'bun') {
    g.push(tint(new THREE.SphereGeometry(0.06, 8, 6).translate(0, 1.79, -0.1), c.hair));
  }
  if (opts.glasses || rng() < 0.18) {
    g.push(box(0.2, 0.035, 0.02, 0, 1.655, 0.125, 0x0c0d10));
  }
  return g;
}

// Рука: плечо, локоть, предплечье, манжета, кисть, большой палец
function armGeos(side, c) {
  return [
    tint(new THREE.CapsuleGeometry(0.06, 0.2, 4, 8).translate(0, -0.1, 0), c.jacket),
    tint(new THREE.SphereGeometry(0.064, 8, 6).translate(0, -0.2, 0), c.jacket),
    tint(new THREE.CapsuleGeometry(0.05, 0.2, 4, 8).translate(0, -0.32, 0), c.jacket),
    tint(new THREE.CylinderGeometry(0.055, 0.052, 0.05, 8).translate(0, -0.435, 0), shade(c.jacket, 0.8)),
    tint(new THREE.SphereGeometry(0.056, 8, 6).scale(0.82, 1.05, 0.72).translate(0, -0.5, 0), c.skin),
    tint(new THREE.SphereGeometry(0.024, 6, 5).scale(0.9, 1.2, 0.9).translate(-side * 0.045, -0.48, 0.02), c.skin),
  ];
}

// Нога: бедро, колено, голень, низ брюк, кроссовок с носком и подошвой
function legGeos(side, c) {
  return [
    tint(new THREE.CapsuleGeometry(0.085, 0.26, 4, 8).translate(0, -0.17, 0), c.pants),
    tint(new THREE.SphereGeometry(0.084, 8, 6).translate(0, -0.33, 0), shade(c.pants, 0.85)),
    tint(new THREE.CapsuleGeometry(0.068, 0.34, 4, 8).translate(0, -0.56, 0), c.pants),
    tint(new THREE.CylinderGeometry(0.074, 0.08, 0.08, 8).translate(0, -0.77, 0), shade(c.pants, 0.8)),
    tint(new THREE.BoxGeometry(0.125, 0.085, 0.26).translate(0, -0.875, 0.055), c.shoe),
    tint(new THREE.SphereGeometry(0.062, 8, 6).scale(1, 0.7, 1.25).translate(0, -0.875, 0.165), c.shoe),
    tint(new THREE.BoxGeometry(0.132, 0.03, 0.28).translate(0, -0.915, 0.06), 0xe8e8ee),
  ];
}

export class Character {
  constructor(scene, opts = {}) {
    const rng = opts.rng || Math.random;
    const c = humanLook(rng, opts);

    this.group = new THREE.Group();
    this.group.position.set(opts.x || 0, 0, opts.z || 0);

    this.scene = scene;
    this.skinColor = c.skin;
    this.lookInfo = c;

    const body = new THREE.Mesh(mergeGeometries(torsoGeos(c), false), bodyMat);
    body.castShadow = true;
    this.group.add(body);
    this.bodyMesh = body;

    // голова отдельным мешем — при смерти может оторваться
    this.head = new THREE.Mesh(mergeGeometries(headGeos(c, rng, opts), false), bodyMat);
    this.head.castShadow = true;
    this.group.add(this.head);
    this.headDetached = false;

    const makeLimb = (geos, x, y) => {
      const g = new THREE.Group();
      g.position.set(x, y, 0);
      const mesh = new THREE.Mesh(mergeGeometries(geos, false), bodyMat);
      mesh.castShadow = true;
      g.add(mesh);
      this.group.add(g);
      return g;
    };

    const sx = c.female ? 0.225 : 0.265;
    this.armL = makeLimb(armGeos(-1, c), -sx, 1.42);
    this.armR = makeLimb(armGeos(1, c), sx, 1.42);
    this.legL = makeLimb(legGeos(-1, c), -0.1, 0.92);
    this.legR = makeLimb(legGeos(1, c), 0.1, 0.92);

    this.phase = rng() * TAU;
    this.speed = 0;
    this.grounded = true;
    this.dead = false;

    scene.add(this.group);
  }

  get position() { return this.group.position; }

  setPosition(x, y, z) { this.group.position.set(x, y, z); }

  updateAnimation(dt, moveSpeed, aiming = false) {
    this.speed = moveSpeed;
    const sp = Math.min(moveSpeed / 5.2, 1.6);
    this.phase += dt * (2.6 + moveSpeed * 1.5);
    const swing = Math.sin(this.phase) * 0.62 * Math.min(sp, 1.25);
    if (this.grounded) {
      this.legL.rotation.x = swing;
      this.legR.rotation.x = -swing;
      if (aiming) {
        this.armL.rotation.x = -1.35 + Math.sin(this.phase * 0.4) * 0.03;
        this.armR.rotation.x = -1.35 - Math.sin(this.phase * 0.4) * 0.03;
      } else {
        this.armL.rotation.x = -swing * 0.85;
        this.armR.rotation.x = swing * 0.85;
      }
      // шаг-покачивание добавляем к высоте опоры, а не затираем её (иначе на Марсе/островах актёр падает на y=0)
      const bob = Math.abs(Math.sin(this.phase)) * 0.035 * Math.min(sp, 1);
      this.group.position.y += bob - (this._bobY || 0);
      this._bobY = bob;
    } else {
      this.legL.rotation.x = 0.5;
      this.legR.rotation.x = -0.2;
      this.armL.rotation.x = -0.9;
      this.armR.rotation.x = -0.9;
    }
  }

  // физический толчок от ударной волны взрыва: отлетает по инерции, падает на землю
  applyKnock(vx, vy, vz) {
    const k = this._knock || (this._knock = { vx: 0, vy: 0, vz: 0, t: 0 });
    k.vx += vx; k.vy += vy; k.vz += vz; k.t = 0.6;
  }

  resetKnock() {
    this._knock = null;
    this.group.rotation.x = 0;
  }

  _updateKnock(dt, world) {
    const k = this._knock;
    if (!k) return false;
    k.t -= dt;
    this.position.x += k.vx * dt;
    this.position.z += k.vz * dt;
    this.position.y += k.vy * dt;
    k.vy -= 20 * dt;
    const gy = world && world.groundHeight ? world.groundHeight(this.position.x, this.position.z) : 0;
    if (this.position.y <= gy) {
      this.position.y = gy;
      if (k.vy < -1.5) { k.vy = -k.vy * 0.28; k.vx *= 0.55; k.vz *= 0.55; }
      else { k.vy = 0; k.vx *= Math.max(0, 1 - dt * 6); k.vz *= Math.max(0, 1 - dt * 6); }
    }
    if (world && world.isWater && world.isWater(this.position.x, this.position.z)) {
      this.position.x -= k.vx * dt; this.position.z -= k.vz * dt;
    }
    const air = Math.max(0, this.position.y - gy);
    this.group.rotation.x = Math.min(1.2, air * 0.55);
    if (k.t <= 0 && air < 0.05) {
      this._knock = null;
      this.group.rotation.x = 0;
      return false;
    }
    return true;
  }

  // отрыв головы: голова вылетает с физикой; noGore — детям и особым NPC
  detachHead(dir = null, power = 1) {
    if (this.headDetached || this.dead || !this.head) return false;
    this.headDetached = true;
    if (this._noGore) return false;
    this.group.updateMatrixWorld(true);
    // геометрия головы хранится в координатах группы (центр ~y 1.64) — центрируем, чтобы оторванная голова крутилась и падала вокруг своего центра
    if (!this._headCentered) {
      this._headCentered = true;
      this.head.geometry.translate(0, -1.64, 0);
      for (const ch of this.head.children) ch.position.y -= 1.64;
    }
    const wp = this.group.localToWorld(new THREE.Vector3(0, 1.64, 0));
    const wq = new THREE.Quaternion();
    this.group.getWorldQuaternion(wq);
    this.group.remove(this.head);
    this.scene.add(this.head);
    this.head.position.copy(wp);
    this.head.quaternion.copy(wq);
    const v = dir ? new THREE.Vector3(dir.x || 0, 0, dir.z || 0) : new THREE.Vector3(0, 0, 1);
    if (v.lengthSq() < 0.001) v.set(1, 0, 0);
    v.normalize();
    detachedHeads.push({
      mesh: this.head,
      vel: new THREE.Vector3(
        v.x * 4.5 * power + (Math.random() - 0.5) * 2,
        (5.2 + Math.random() * 2.2) * Math.min(power, 1.4),
        v.z * 4.5 * power + (Math.random() - 0.5) * 2
      ),
      spin: new THREE.Vector3((Math.random() - 0.5) * 11, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 11),
      t: 0,
      life: 9,
    });
    return true;
  }

  dispose(scene) {
    if (scene) scene.remove(this.group);
    // геометрии персонажа уникальны для каждого инстанса; материалы общие (bodyMat)
    this.group.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
    this.dead = true;
  }
}

// освобождение GPU-ресурсов группы: геометрии (кроме общих), материалы не трогаем (обычно общие)
export function disposeGroup(root, scene) {
  if (!root) return;
  if (scene) scene.remove(root); else if (root.parent) root.parent.remove(root);
  root.traverse((o) => {
    if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
  });
}

// освобождение GPU-ресурсов машины: уникальные геометрии и per-instance материалы
export function disposeCar(car, scene) {
  if (!car) return;
  for (const d of car.debris || []) {
    if (d.mesh) {
      if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
      if (d.mesh.geometry && !d.mesh.geometry.userData.shared) d.mesh.geometry.dispose();
    }
  }
  if (car.debris) car.debris.length = 0;
  if (car.group) {
    if (scene) scene.remove(car.group);
    else if (car.group.parent) car.group.parent.remove(car.group);
    car.group.traverse((o) => {
      if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    });
  }
  for (const m of [car.paintMat, car.brakeMat, car._beaconMat, car._underglowMesh && car._underglowMesh.material]) {
    if (m && m.dispose) m.dispose();
  }
}

// оторванные головы: баллистика, отскок от земли, исчезновение
export const detachedHeads = [];
export function updateDetachedHeads(dt, world) {
  for (let i = detachedHeads.length - 1; i >= 0; i--) {
    const h = detachedHeads[i];
    h.t += dt;
    h.vel.y -= 16 * dt;
    const m = h.mesh;
    m.position.addScaledVector(h.vel, dt);
    m.rotation.x += h.spin.x * dt;
    m.rotation.y += h.spin.y * dt;
    m.rotation.z += h.spin.z * dt;
    const gy = world && world.groundHeight ? world.groundHeight(m.position.x, m.position.z) : 0;
    if (m.position.y < gy + 0.16) {
      m.position.y = gy + 0.16;
      if (h.vel.y < -1.2) {
        h.vel.y = -h.vel.y * 0.36;
        h.vel.x *= 0.7; h.vel.z *= 0.7;
        h.spin.multiplyScalar(0.6);
      } else {
        h.vel.set(0, 0, 0); h.spin.set(0, 0, 0);
      }
    }
    if (h.t > h.life - 1.4) {
      const k = Math.max(0, (h.life - h.t) / 1.4);
      m.scale.setScalar(k);
    }
    if (h.t >= h.life) {
      if (m.parent) m.parent.remove(m);
      if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
      detachedHeads.splice(i, 1);
    }
  }
}

export class Player extends Character {
  constructor(scene, opts = {}) {
    super(scene, { jacket: 0x2a3a52, pants: 0x22262e, hair: 0x1a1410, skin: 0xd9a67c, ...opts });
    this.health = 100;
    this.armor = 0;
    this.maxHealth = 100;
    this.maxArmor = 100;
    this.weapon = 'pistol';
    this.ammo = 12;
    this.reserve = 60;
    this.reloading = 0;
    this.aiming = false;
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.onGround = true;
    this.inVehicle = null;
  }
}

export class Ped extends Character {
  constructor(scene, world, rng, opts = {}) {
    super(scene, { rng, ...opts });
    this.rng = rng;
    this.state = 'walk';
    this.timer = 0;
    this.fleeFrom = new THREE.Vector3();
    this.block = null;
    this.target = new THREE.Vector3();
    this.heading = rng() * TAU;
    this.pickTarget(world);
    this.speed = 1.1 + rng() * 0.6;
    this.hp = 110;
    this.kind = opts.kind || 'civilian';
    if (opts.look === 'blob') this.addBlobHead(opts.blobColor || 0xffb8d0);
  }

  // голова-ляпик: большой пузырь с глазами и губами поверх обычной головы
  addBlobHead(color) {
    const geos = [
      tint(new THREE.SphereGeometry(0.235, 12, 10).scale(1.05, 1.0, 0.95).translate(0, 1.67, 0), color),
      tint(new THREE.SphereGeometry(0.085, 8, 6).translate(-0.085, 1.71, 0.19), 0xffffff),
      tint(new THREE.SphereGeometry(0.085, 8, 6).translate(0.085, 1.71, 0.19), 0xffffff),
      tint(new THREE.SphereGeometry(0.04, 6, 5).translate(-0.075, 1.71, 0.265), 0x16121a),
      tint(new THREE.SphereGeometry(0.04, 6, 5).translate(0.095, 1.71, 0.265), 0x16121a),
      tint(new THREE.SphereGeometry(0.075, 8, 6).scale(1.5, 0.55, 0.7).translate(0, 1.565, 0.2), 0xe04a86),
      tint(new THREE.SphereGeometry(0.045, 8, 6).scale(1.2, 0.6, 0.6).translate(0, 1.53, 0.24), 0xff7aa8),
    ];
    const m = new THREE.Mesh(mergeGeometries(geos, false), bodyMat);
    m.castShadow = true;
    this.head.add(m);
    this.blobHead = m;
  }

  nearestLand(world, x, z) {
    if (!world || !world.isWater || !world.isWater(x, z)) return { x, z };
    for (let r = 4; r <= 96; r += 4) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU;
        const lx = x + Math.cos(a) * r, lz = z + Math.sin(a) * r;
        if (!world.isWater(lx, lz)) return { x: lx, z: lz };
      }
    }
    return { x: 0, z: 0 };
  }

  pickTarget(world) {
    const { n, pitch, block, half } = CITY;
    // квартал, в котором (или рядом с которым) стоит пешеход
    const i = clamp(Math.floor((this.position.x + half) / pitch), 0, n - 1);
    const j = clamp(Math.floor((this.position.z + half) / pitch), 0, n - 1);
    const cx = -half + pitch * (i + 0.5);
    const cz = -half + pitch * (j + 0.5);
    const h = block / 2 - RING_INSET;
    this._ring = { cx, cz, h };
    // точка на тротуарном кольце того же квартала (не в воде)
    for (let k = 0; k < 8; k++) {
      const s = this.rng() * ringLen(h);
      const pt = ringPoint(cx, cz, h, s);
      if (!(world && world.isWater && world.isWater(pt.x, pt.z))) {
        this.target.set(pt.x, 0, pt.z);
        return;
      }
    }
    this.target.set(cx, 0, cz + h);
  }

  update(dt, world, danger) {
    if (this.dead) return;
    if (this._updateKnock && this._updateKnock(dt, world)) return;
    this.timer -= dt;
    if (danger && this.state !== 'flee' && this.state !== 'surrender' && this.state !== 'dance') {
      // сдаются редко и только безоружные гражданские; копы/деревенские/дети дерутся или бегут
      const canSurrender = this.kind !== 'villager' && this.kind !== 'walker' && this.kind !== 'hungry'
        && this.kind !== 'chubzik' && this.kind !== 'boss' && this.kind !== 'cop' && !this.isCop;
      const cdReady = (this._n4surrCd || 0) <= 0;
      const distOk = this.position.distanceTo(danger) < 14;
      if (canSurrender && cdReady && distOk && this.rng && this.rng() < 0.08) {
        this.state = 'surrender';
        this.timer = 4.2;
        this._n4paid = false;
        this._n4surrT = 0;
        this._n4surrCd = 28;
        this.fleeFrom.copy(danger);
      } else {
        this.state = 'flee';
        this.timer = 4.5;
        this.fleeFrom.copy(danger);
      }
    }
    if (this._n4surrCd > 0) this._n4surrCd -= dt;
    if (this.state === 'surrender') {
      // руки вверх, стоим на месте, трясёмся
      this.armL.rotation.x = -2.75 + Math.sin(this.timer * 22) * 0.08;
      this.armR.rotation.x = -2.75 - Math.sin(this.timer * 22) * 0.08;
      this.legL.rotation.x = 0; this.legR.rotation.x = 0;
      if (this.timer <= 0) {
        this.state = 'walk';
        this.pickTarget(world);
      }
      return;
    }
    if (this.state === 'dance') {
      // танцуем: руки вверх, бёдра виляют
      const t = this.timer * 9;
      this.armL.rotation.x = -2.4 + Math.sin(t) * 0.5;
      this.armR.rotation.x = -2.4 - Math.sin(t) * 0.5;
      this.armL.rotation.z = 0.4 + Math.sin(t * 0.5) * 0.2;
      this.armR.rotation.z = -0.4 - Math.sin(t * 0.5) * 0.2;
      this.legL.rotation.x = Math.sin(t) * 0.3;
      this.legR.rotation.x = -Math.sin(t) * 0.3;
      this.group.rotation.y += Math.sin(t * 0.5) * dt * 1.6;
      this.group.position.y = (world ? world.groundHeight(this.position.x, this.position.z) : this.position.y) + Math.abs(Math.sin(t)) * 0.08;
      if (this.timer <= 0) {
        this.state = 'walk';
        this.armL.rotation.z = 0; this.armR.rotation.z = 0;
        this.pickTarget(world);
      }
      return;
    }
    if (this.state === 'flee') {
      if (this.timer <= 0) { this.state = 'walk'; this.pickTarget(world); }
      const dir = this.position.clone().sub(this.fleeFrom);
      dir.y = 0;
      if (dir.lengthSq() < 0.001) dir.set(1, 0, 0);
      dir.normalize();
      const sp = 4.6;
      this.position.x += dir.x * sp * dt;
      this.position.z += dir.z * sp * dt;
      this.heading = Math.atan2(dir.z, dir.x);
      this.group.rotation.y = Math.PI / 2 - this.heading;
      if (world && world.colliders) resolveCircle(this.position, 0.4, world.colliders, this.position.y + 0.4);
      if (world && world.isWater && world.isWater(this.position.x, this.position.z)) {
        this.position.x -= dir.x * sp * dt;
        this.position.z -= dir.z * sp * dt;
        this.pickTarget(world);
      }
      if (world && world.isWater && world.isWater(this.position.x, this.position.z)) {
        // выходим из воды к ближайшей суше
        const land = this.nearestLand(world, this.position.x, this.position.z);
        const lx = land.x - this.position.x, lz = land.z - this.position.z;
        const ll = Math.hypot(lx, lz) || 1;
        this.position.x += (lx / ll) * sp * dt;
        this.position.z += (lz / ll) * sp * dt;
      }
      this.updateAnimation(dt, sp);
      this.position.y = world.groundHeight(this.position.x, this.position.z);
      return;
    }

    // пешеход оказался в воде (смыло/занесло) — выбираемся на сушу
    if (world && world.isWater && world.isWater(this.position.x, this.position.z)) {
      const land = this.nearestLand(world, this.position.x, this.position.z);
      const lx = land.x - this.position.x, lz = land.z - this.position.z;
      const ll = Math.hypot(lx, lz) || 1;
      this.position.x += (lx / ll) * this.speed * dt;
      this.position.z += (lz / ll) * this.speed * dt;
      this.heading = Math.atan2(lz, lx);
      this.group.rotation.y = Math.PI / 2 - this.heading;
      this.updateAnimation(dt, this.speed);
      this.position.y = world.groundHeight(this.position.x, this.position.z);
      return;
    }

    if (this._home || !this._ring) {
      // пешеходы при локациях (аэродром, база) гуляют вокруг своей точки
      const dx = this.target.x - this.position.x;
      const dz = this.target.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.6) {
        this.pickTarget(world);
      } else {
        const dir = new THREE.Vector3(dx, 0, dz).normalize();
        const nx = this.position.x + dir.x * this.speed * dt;
        const nz = this.position.z + dir.z * this.speed * dt;
        if (world && world.isWater && world.isWater(nx, nz)) {
          this.pickTarget(world);
        } else {
          this.position.x = nx;
          this.position.z = nz;
          this.heading = Math.atan2(dir.z, dir.x);
          this.group.rotation.y = Math.PI / 2 - this.heading;
          this.updateAnimation(dt, this.speed);
          if (world && world.colliders) resolveCircle(this.position, 0.4, world.colliders, this.position.y + 0.4);
        }
      }
      this.position.y = world.groundHeight(this.position.x, this.position.z);
      return;
    }

    // ходьба строго по тротуарному кольцу квартала
    const { cx, cz, h } = this._ring;
    const total = ringLen(h);
    let s = ringParam(cx, cz, h, this.position.x, this.position.z);
    let st = ringParam(cx, cz, h, this.target.x, this.target.z);
    let d = st - s;
    if (d > total / 2) d -= total;
    if (d < -total / 2) d += total;
    if (Math.abs(d) < 1.4) {
      this.pickTarget(world);
      this.position.y = world.groundHeight(this.position.x, this.position.z);
      return;
    }
    const step = Math.sign(d) * Math.min(Math.abs(d), this.speed * dt);
    const ns = s + step;
    const np = ringPoint(cx, cz, h, ns);
    if (world && world.isWater && world.isWater(np.x, np.z)) {
      this.pickTarget(world);
      this.position.y = world.groundHeight(this.position.x, this.position.z);
      return;
    }
    const pp = ringPoint(cx, cz, h, s);
    this.position.x = np.x;
    this.position.z = np.z;
    this.heading = Math.atan2(np.z - pp.z, np.x - pp.x);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    this.updateAnimation(dt, this.speed);
    this.position.y = world.groundHeight(this.position.x, this.position.z);
  }
}

function hasLOS(a, b, colliders) {
  if (!colliders || !colliders.length) return true;
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.5) return true;
  const steps = Math.min(36, Math.ceil(d / 2));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a.x + dx * t, z = a.z + dz * t, y = a.y + ((b.y || 0) - a.y) * t;
    for (const c of colliders) {
      if (c.minX === undefined || c.maxX === undefined) continue;
      if (y > (c.top ?? 60) || y < (c.minY || 0) - 0.4) continue;
      if (x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ) return false;
    }
  }
  return true;
}

export class Cop extends Character {
  constructor(scene, x, z, tier = 'cop') {
    const TIER_LOOK = {
      swat: { jacket: 0x141c2a, pants: 0x0d1219, hair: 0x0b0d10, skin: 0xc79a72 },
      fbi: { jacket: 0x1a2238, pants: 0x10141f, hair: 0x111114, skin: 0xd2a47e },
      spetsnaz: { jacket: 0x2b3326, pants: 0x1a1f16, hair: 0x0e0f10, skin: 0xc79a72 },
      sheriff: { jacket: 0x6a4a22, pants: 0x2e2214, hair: 0x1a1410, skin: 0xd9a67c },
      soldier: { jacket: 0x4d5a34, pants: 0x3d472a, hair: 0x111114, skin: 0xc79a72 },
    };
    const look = { ...(TIER_LOOK[tier] || { jacket: 0x1b2430, pants: 0x161c24, hair: 0x111114, skin: 0xc79a72 }), x, z };
    super(scene, look);
    this.tier = tier;
    const STATS = {
      cop: { hp: 160, dmg: 7, fMin: 0.7, fMax: 1.3, range: 38, speed: 3.4 },
      sheriff: { hp: 200, dmg: 9, fMin: 0.55, fMax: 1.05, range: 42, speed: 3.6 },
      swat: { hp: 300, dmg: 11, fMin: 0.34, fMax: 0.58, range: 42, speed: 3.9 },
      fbi: { hp: 340, dmg: 13, fMin: 0.3, fMax: 0.52, range: 46, speed: 4.1 },
      spetsnaz: { hp: 440, dmg: 16, fMin: 0.24, fMax: 0.42, range: 54, speed: 4.3 },
      soldier: { hp: 380, dmg: 14, fMin: 0.26, fMax: 0.48, range: 50, speed: 3.6 },
    };
    const st = STATS[tier] || STATS.cop;
    this.hp = st.hp;
    this.maxHp = st.hp;
    this.dmg = st.dmg;
    this.fireMin = st.fMin;
    this.fireMax = st.fMax;
    this.range = st.range;
    this.speedWalk = st.speed;
    this.cooldown = 0.8;
    this.heading = 0;
    this.fireTimer = 1.4;
    this.deployCd = 0;
    // магазин и перезарядка: коп не стреляет бесконечно
    this.magSize = { cop: 12, sheriff: 12, swat: 30, fbi: 15, spetsnaz: 30, soldier: 30 }[tier] || 12;
    this.ammo = this.magSize;
    this.reloadTime = 0;
    this.reloading = false;

    if (tier !== 'cop') {
      // шлем, бронежилет и опознавательные знаки по типу службы
      const GEAR = {
        swat: { gear: 0x1a2233, band: 0xe8eef5, accent: 0xe8eef5 },
        fbi: { gear: 0x18223c, band: 0xf2c23e, accent: 0xf2c23e },
        spetsnaz: { gear: 0x2f3a2a, band: 0x9b1c1c, accent: 0x9b1c1c },
        sheriff: { gear: 0x6a4a22, band: 0xf2e6b0, accent: 0xf2e6b0 },
        soldier: { gear: 0x5d6b3e, band: 0xd8c24a, accent: 0xd8c24a },
      }[tier] || { gear: 0x1a2233, band: 0xe8eef5, accent: 0xe8eef5 };
      const gearColor = GEAR.gear;
      const bandColor = GEAR.band;
      const gearGeos = [
        tint(new THREE.SphereGeometry(0.165, 12, 8).scale(1, 0.66, 1.08).translate(0, 1.7, 0), gearColor),
        box(0.47, 0.44, 0.32, 0, 1.25, 0, gearColor),
        box(0.49, 0.07, 0.34, 0, 1.34, 0, bandColor),
        box(0.16, 0.1, 0.04, 0.12, 1.32, 0.18, GEAR.accent),
      ];
      if (tier === 'spetsnaz' || tier === 'soldier') gearGeos.push(box(0.34, 0.2, 0.34, 0, 1.24, 0.02, 0x22281c));
      const gm = new THREE.Mesh(mergeGeometries(gearGeos, false), bodyMat);
      gm.castShadow = true;
      this.group.add(gm);
    } else {
      // обычный полицейский: фуражка с козырьком, кокарда и жетон
      const capGeos = [
        tint(new THREE.CylinderGeometry(0.128, 0.142, 0.085, 12).translate(0, 1.758, -0.005), 0x16243c),
        tint(new THREE.BoxGeometry(0.21, 0.024, 0.13).translate(0, 1.728, 0.155), 0x0c1420),
        box(0.05, 0.05, 0.02, 0, 1.768, 0.13, 0xf2c23e),
        box(0.07, 0.055, 0.02, 0.125, 1.33, 0.138, 0xf2c23e),
      ];
      const cm = new THREE.Mesh(mergeGeometries(capGeos, false), bodyMat);
      cm.castShadow = true;
      this.group.add(cm);
    }
  }

  update(dt, world, targetPos) {
    if (this.dead) return null;
    if (this._updateKnock && this._updateKnock(dt, world)) return null;
    const dx = targetPos.x - this.position.x;
    const dz = targetPos.z - this.position.z;
    const dist = Math.hypot(dx, dz);
    const dy = (targetPos.y || 0) - this.position.y;
    const dist3 = Math.hypot(dist, dy);
    this.heading = Math.atan2(dz, dx);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    this.deployCd = Math.max(0, this.deployCd - dt);

    let moved = 0;
    const keep = this.tier === 'soldier' ? 20 : 16;
    const prevX = this.position.x, prevZ = this.position.z;
    if (dist > keep) {
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      const sp = this.speedWalk;
      this.position.x += dir.x * sp * dt;
      this.position.z += dir.z * sp * dt;
      moved = sp;
    } else if (dist < 9) {
      const dir = new THREE.Vector3(dx, 0, dz).normalize();
      this.position.x -= dir.x * 1.6 * dt;
      this.position.z -= dir.z * 1.6 * dt;
      moved = 1.6;
    }
    if (world && world.isWater && world.isWater(this.position.x, this.position.z)) {
      this.position.x = prevX;
      this.position.z = prevZ;
    }
    if (world && world.colliders) resolveCircle(this.position, 0.45, world.colliders, this.position.y + 0.4);
    this.position.y = world.groundHeight(this.position.x, this.position.z);
    this.updateAnimation(dt, moved, true);

    // перезарядка магазина: пауза в стрельбе, затем полный магазин
    if (this.reloadTime > 0) {
      this.reloadTime = Math.max(0, this.reloadTime - dt);
      this.reloading = this.reloadTime > 0;
      if (!this.reloading) this.ammo = this.magSize;
      return null;
    }
    this.reloading = false;

    // стреляют на любой высоте: цель на крыше, в полёте или на вертолёте — 3D-дистанция
    this.fireTimer -= dt;
    if (dist3 < this.range && this.deployCd <= 0 && this.fireTimer <= 0 &&
        (!world || hasLOS(this.position, targetPos, world.colliders))) {
      this.fireTimer = this.fireMin + Math.random() * (this.fireMax - this.fireMin);
      this.ammo--;
      if (this.ammo <= 0) {
        this.ammo = 0;
        this.reloadTime = 2.1 + Math.random() * 0.9;
        this.reloading = true;
      }
      return { shoot: true, dist: dist3, tier: this.tier, reloading: this.reloading };
    }
    return null;
  }
}

// ---------------------------------------------------------------- vehicles

export const CAR_TYPES = {
  sedan: { w: 1.9, l: 4.5, h: 0.62, maxSpeed: 34, accel: 12, turn: 1.7, mass: 1.0 },
  sport: { w: 1.96, l: 4.4, h: 0.5, maxSpeed: 46, accel: 18, turn: 1.9, mass: 0.9 },
  suv: { w: 2.1, l: 4.9, h: 0.82, maxSpeed: 31, accel: 10, turn: 1.5, mass: 1.3 },
  van: { w: 2.15, l: 5.6, h: 0.95, maxSpeed: 26, accel: 8, turn: 1.35, mass: 1.6 },
  police: { w: 1.98, l: 4.7, h: 0.66, maxSpeed: 42, accel: 17, turn: 1.85, mass: 1.1 },
  super: { w: 2.02, l: 4.6, h: 0.44, maxSpeed: 58, accel: 24, turn: 2.05, mass: 0.82 },
  muscle: { w: 2.0, l: 4.8, h: 0.6, maxSpeed: 49, accel: 21, turn: 1.65, mass: 1.15 },
  pickup: { w: 2.12, l: 5.3, h: 0.88, maxSpeed: 33, accel: 11, turn: 1.45, mass: 1.45 },
  taxi: { w: 1.94, l: 4.6, h: 0.64, maxSpeed: 36, accel: 13, turn: 1.75, mass: 1.0 },
  moto: { w: 0.8, l: 2.15, h: 0.42, maxSpeed: 44, accel: 20, turn: 2.15, mass: 0.45, bike: true, wheelCount: 2 },
  quad: { w: 1.28, l: 2.3, h: 0.5, maxSpeed: 36, accel: 16, turn: 2.0, mass: 0.7, bike: true, wheelCount: 4 },
};

function getWheelGeo() {
  if (!WHEEL_GEO) {
    const wg = [tint(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12).rotateZ(Math.PI / 2), 0x15171b)];
    const hub = new THREE.CylinderGeometry(0.19, 0.19, 0.28, 8).rotateZ(Math.PI / 2);
    wg.push(tint(hub, 0x8a929c));
    // литой диск: 5 спиц и ступица
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spoke = new THREE.BoxGeometry(0.3, 0.055, 0.3).rotateX(a);
      wg.push(tint(spoke, 0xc8d0da));
    }
    const cap = new THREE.CylinderGeometry(0.075, 0.075, 0.31, 8).rotateZ(Math.PI / 2);
    wg.push(tint(cap, 0xe4e9ef));
    WHEEL_GEO = mergeGeometries(wg, false);
    WHEEL_GEO.userData.shared = true;
  }
  return WHEEL_GEO;
}

const CAR_COLORS = [0x8c1f1f, 0x1f3a8c, 0x22262b, 0xdedede, 0x2f6b3a, 0xc79a2a, 0x5a2b6b, 0x1b6b78, 0x8a8f96,
  0xe03a2a, 0x2ad0c8, 0xff7a1e, 0xf2d23a, 0x2a6cff, 0xff3f8a, 0x9be02a];

export class Car {
  constructor(scene, type = 'sedan', color = null, opts = {}) {
    const spec = CAR_TYPES[type] || CAR_TYPES.sedan;
    this.type = type;
    this.spec = spec;
    this.color = color ?? CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    this.group = new THREE.Group();
    // yaw → pitch (наклон по уклону) → roll (крен в поворотах) в локальных осях кузова
    this.group.rotation.order = 'YXZ';
    this.heading = opts.heading || 0;
    this.speed = 0;
    this.steer = 0;
    // вертикальная физика: свободное падение, приземление, наклон по уклону опоры
    this.vy = 0;
    this.airborne = false;
    this.terrainPitch = 0;
    this.terrainRoll = 0;
    this.lean = 0;
    this._landImpact = 0;
    this._landBounce = 0;
    this._landBounceV = 0;
    this.maxHealth = opts.maxHealth || (type === 'van' ? 190 : type === 'super' ? 110 : type === 'moto' ? 70 : type === 'quad' ? 95 : 150);
    this.health = this.maxHealth;
    this.wrecked = false;
    this.driver = null;
    this.driverFigure = null;
    this.isPolice = type === 'police';
    this.ai = opts.ai || null;
    this.nitro = 0;
    // тюнинг СТО (мастерская): броня, форсировка +30%, пуленепробиваемые шины, неон
    this.armor = 0;
    this.engineLvl = 0;
    this.tiresBP = false;
    this.nitroMax = 0;
    this.underglowColor = null;
    this._underglowMesh = null;
    this._underglowLight = null;
    this.gear = '1';       // текущая передача: R / 1..6
    this.rpmNorm = 0.15;   // обороты 0..1 (для звука и тахометра)
    this.braking = false;
    this.brakeMat = null;
    this.parts = [];       // отрываемые детали: колёса, бамперы, стёкла, двери
    this.debris = [];      // отлетевшие куски (обновляются в updateCarDebris)

    const w = spec.w, l = spec.l, h = spec.h;
    const bodyCol = this.isPolice ? 0x10151c : this.color;
    this.bodyCol = bodyCol;
    this.paintMat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.38, metalness: 0.32 });
    if (spec.bike) {
      this._buildBike(scene, opts);
      return;
    }
    // классы кузова: спорт/супер/масл — ниже, шире, с обвесами; внедорожники/фургоны/пикапы — массивные и высокие
    const sporty = type === 'sport' || type === 'super' || type === 'muscle';
    const tall = type === 'suv' || type === 'van' || type === 'pickup';
    const bw = sporty ? w * 1.05 : w;
    const bh = tall ? h * 1.1 : sporty ? h * 0.86 : h;
    const roofH = sporty ? 0.36 : tall ? 0.6 : 0.5;
    const cabinY = 0.52 + bh * 0.55;

    // кузов (без колёс/бамперов/стёкол — они отдельные меши и отрываются)
    const geos = [
      box(bw, bh, l, 0, 0.52, 0, 0xffffff),
      box(bw * 0.99, 0.22, l * 0.96, 0, 0.52 + bh * 0.45, 0, 0xffffff),
      box(bw * (sporty ? 0.78 : 0.86), roofH, l * (sporty ? 0.38 : tall ? 0.52 : 0.44), 0, cabinY + roofH * 0.46, -l * (tall ? 0.05 : 0.04), 0xffffff),
      box(bw * (sporty ? 0.72 : 0.8), 0.07, l * (sporty ? 0.32 : tall ? 0.46 : 0.4), 0, cabinY + roofH + 0.02, -l * (tall ? 0.05 : 0.04), 0xffffff),
    ];
    // детали кузова (фары/решётка/зеркала/обвесы/выхлоп/номера) — отдельный меш с вершинными цветами
    const accent = [];
    if (sporty) {
      // антикрыло на стойках, боковые юбки, воздухозаборник на капоте, диффузор
      accent.push(box(bw * 0.94, 0.055, 0.32, 0, cabinY + roofH + 0.24, -l * 0.43, 0x17191e));
      accent.push(box(0.07, 0.24, 0.1, -bw * 0.36, cabinY + roofH + 0.12, -l * 0.43, 0x17191e));
      accent.push(box(0.07, 0.24, 0.1, bw * 0.36, cabinY + roofH + 0.12, -l * 0.43, 0x17191e));
      accent.push(box(0.07, 0.13, l * 0.5, -bw / 2 - 0.02, 0.33, 0.05, 0x17191e));
      accent.push(box(0.07, 0.13, l * 0.5, bw / 2 + 0.02, 0.33, 0.05, 0x17191e));
      accent.push(box(bw * 0.4, 0.055, 0.62, 0, 0.52 + bh + 0.02, l * 0.22, 0x17191e));
      accent.push(box(bw * 0.66, 0.1, 0.14, 0, 0.3, -l / 2 + 0.02, 0x101216));
    } else if (tall) {
      // багажник на крыше, кенгурятник, расширители арок, подножки
      accent.push(box(bw * 0.72, 0.09, l * 0.44, 0, cabinY + roofH + 0.15, -l * 0.05, 0x23262c));
      accent.push(box(bw * 0.92, 0.13, 0.14, 0, 0.62, l / 2 + 0.12, 0x2a2d33));
      for (const sx of [-1, 1]) {
        accent.push(box(0.12, 0.28, l * 0.56, sx * (bw / 2 + 0.02), 0.5, 0, 0x23262c));
        accent.push(box(0.14, 0.07, l * 0.46, sx * (bw / 2 + 0.06), 0.3, 0.02, 0x1c1f24));
      }
    }
    // боковые зеркала
    for (const sx of [-1, 1]) accent.push(box(0.16, 0.1, 0.09, sx * (bw / 2 + 0.1), cabinY + 0.3, l * 0.13, 0x181b20));
    // радиаторная решётка с ламелями
    accent.push(box(bw * 0.54, 0.19, 0.06, 0, 0.55, l / 2 + 0.03, 0x0f1114));
    for (let gi = -2; gi <= 2; gi++) accent.push(box(0.035, 0.17, 0.075, gi * bw * 0.095, 0.55, l / 2 + 0.035, 0x9aa2ac));
    // выхлопные трубы: спорт/супер — двойной выхлоп, остальные — одна/две
    const exX = sporty ? [-bw * 0.27, bw * 0.27] : (tall ? [-bw * 0.3, bw * 0.3] : [bw * 0.27]);
    for (const ex of exX) {
      const eg = new THREE.CylinderGeometry(0.065, 0.075, 0.36, 8).rotateX(Math.PI / 2).translate(ex, 0.33, -l / 2 - 0.08);
      accent.push(tint(eg, 0x9aa2ac));
    }
    // номера (белые с синей полосой)
    for (const sz of [1, -1]) {
      accent.push(box(0.5, 0.12, 0.03, 0, 0.42, sz * (l / 2 + 0.13), 0xf2f4f6));
      accent.push(box(0.08, 0.12, 0.035, -0.21, 0.42, sz * (l / 2 + 0.132), 0x2f6bff));
    }
    if (accent.length) {
      const detail = new THREE.Mesh(mergeGeometries(accent, false), partMat);
      detail.castShadow = true;
      this.group.add(detail);
    }
    const body = new THREE.Mesh(mergeGeometries(geos, false), this.paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);
    this.bodyMesh = body;

    // бамперы — отдельные детали
    const bumperGeoS = new THREE.BoxGeometry(w * 1.02, 0.24, 0.24);
    const bumperTint = tint(bumperGeoS.clone(), 0x22262c);
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(bumperTint, partMat);
      m.position.set(0, 0.44, sz * (l / 2 + 0.02));
      m.castShadow = true;
      this.group.add(m);
      this.parts.push({ mesh: m, type: 'bumper', attached: true, threshold: sz > 0 ? 0.72 : 0.45, size: [w * 0.9, 0.24, 0.24], homePos: m.position.toArray() });
    }

    // стёкла — отдельные панели
    const panes = [
      [bw * 0.8, 0.36, 0.05, 0, cabinY + 0.26, l * 0.18],
      [bw * 0.8, 0.34, 0.05, 0, cabinY + 0.26, -l * 0.26],
      [0.05, 0.32, l * 0.36, bw * 0.435, cabinY + 0.26, -l * 0.04],
      [0.05, 0.32, l * 0.36, -bw * 0.435, cabinY + 0.26, -l * 0.04],
    ];
    this.glassParts = [];
    panes.forEach(([pw, ph, pd, px, py, pz], idx) => {
      const gm = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), glassMat);
      gm.position.set(px, py, pz);
      this.group.add(gm);
      const part = { mesh: gm, type: 'glass', attached: true, threshold: idx === 0 ? 0.6 : idx === 1 ? 0.5 : 0.38, size: [pw, ph, pd], homePos: gm.position.toArray() };
      this.parts.push(part);
      this.glassParts.push(gm);
    });
    this.glassMesh = this.glassParts[0];

    // двери
    for (const sx of [-1, 1]) {
      const dm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, l * 0.42), this.paintMat);
      dm.position.set(sx * (w / 2 + 0.005), 0.56, -l * 0.04);
      dm.castShadow = true;
      this.group.add(dm);
      this.parts.push({ mesh: dm, type: 'door', attached: true, threshold: 0.3, size: [0.07, 0.46, l * 0.42], homePos: dm.position.toArray() });
    }

    // колёса — отдельные меши (крутятся, отрываются)
    getWheelGeo();
    this.wheels = [];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wm = new THREE.Mesh(WHEEL_GEO, partMat);
        wm.position.set(sx * (bw / 2 - 0.04), 0.35, sz * (l * 0.31));
        wm.castShadow = true;
        this.group.add(wm);
        const part = { mesh: wm, type: 'wheel', attached: true, threshold: 0.66, size: [0.26, 0.7, 0.7], side: sx, front: sz > 0, homePos: wm.position.toArray() };
        this.parts.push(part);
        this.wheels.push(wm);
      }
    }

    // фары (объёмные, светятся) и отдельные стоп-сигналы с подсветкой при торможении
    const lightGeos = [
      box(0.48, 0.2, 0.14, -bw * 0.31, 0.6, l / 2 + 0.04, 0xfff4d6),
      box(0.48, 0.2, 0.14, bw * 0.31, 0.6, l / 2 + 0.04, 0xfff4d6),
      box(bw * 0.62, 0.05, 0.06, 0, 0.4, l / 2 + 0.1, 0xffe6a8),
    ];
    if (this.isPolice) {
      lightGeos.push(box(bw * 0.62, 0.14, 0.24, 0, cabinY + roofH + 0.14, -l * 0.04, 0x2233ff));
    }
    const lights = new THREE.Mesh(mergeGeometries(lightGeos, false), lightMat);
    this.group.add(lights);
    this.brakeMat = new THREE.MeshBasicMaterial({ color: 0x6e1010, toneMapped: false });
    const tailGeos = [
      box(0.52, 0.16, 0.1, -bw * 0.31, 0.62, -l / 2 - 0.03, 0xffffff),
      box(0.52, 0.16, 0.1, bw * 0.31, 0.62, -l / 2 - 0.03, 0xffffff),
      box(bw * 0.36, 0.05, 0.08, 0, 0.73, -l / 2 - 0.02, 0xffffff),
    ];
    this.group.add(new THREE.Mesh(mergeGeometries(tailGeos, false), this.brakeMat));

    if (this.isPolice) {
      // white doors
      const stripe = new THREE.Mesh(
        mergeGeometries([
          box(w * 0.06, 0.42, l * 0.5, w / 2 + 0.04, 0.6, 0, 0xe8eef5),
          box(w * 0.06, 0.42, l * 0.5, -w / 2 - 0.04, 0.6, 0, 0xe8eef5),
        ], false),
        bodyMat
      );
      this.group.add(stripe);
    }

    this.group.position.set(opts.x || 0, 0, opts.z || 0);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    scene.add(this.group);
    this.scene = scene;
  }

  // мотоцикл и квадроцикл: узкий кузов, руль, сиденье, 2 или 4 колеса
  _buildBike(scene, opts) {
    const spec = this.spec;
    const w = spec.w, l = spec.l, h = spec.h;
    const moto = this.type === 'moto';
    const geos = moto
      ? [
        box(w * 0.62, 0.3, l * 0.58, 0, 0.68, 0.02, 0xffffff),
        box(w * 0.86, 0.24, l * 0.34, 0, 0.88, 0.16, 0xffffff),
        box(w * 0.68, 0.12, l * 0.36, 0, 0.88, -0.42, 0x17191d),
        box(0.09, 0.74, 0.09, 0, 0.68, 0.76, 0x9aa2ac),
        box(w * 1.5, 0.07, 0.07, 0, 1.06, 0.62, 0x23262c),
        box(0.1, 0.09, l * 0.52, w * 0.4, 0.42, -0.34, 0x9aa2ac),
      ]
      : [
        box(w * 0.86, 0.36, l * 0.74, 0, 0.62, 0, 0xffffff),
        box(w * 0.7, 0.2, l * 0.3, 0, 0.84, 0.34, 0xffffff),
        box(w * 0.62, 0.14, l * 0.36, 0, 0.92, -0.28, 0x17191d),
        box(w * 0.9, 0.06, 0.42, 0, 0.94, l * 0.42, 0x30343c),
        box(w * 0.9, 0.06, 0.42, 0, 0.94, -l * 0.42, 0x30343c),
        box(w * 0.84, 0.06, 0.06, 0, 1.12, 0.5, 0x23262c),
        box(0.07, 0.3, 0.07, 0, 0.98, 0.5, 0x23262c),
        ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => box(w * 0.28, 0.1, l * 0.34, sx * w * 0.56, 0.78, sz * l * 0.34, 0x22262c))),
      ];
    const body = new THREE.Mesh(mergeGeometries(geos, false), this.paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.group.add(body);
    this.bodyMesh = body;
    this.glassParts = [];
    this.glassMesh = null;

    // фары и стоп-сигнал
    const lightGeos = moto
      ? [
        box(0.24, 0.2, 0.12, 0, 0.92, l * 0.52, 0xfff4d6),
      ]
      : [
        box(0.28, 0.16, 0.12, -w * 0.28, 0.84, l * 0.5, 0xfff4d6),
        box(0.28, 0.16, 0.12, w * 0.28, 0.84, l * 0.5, 0xfff4d6),
      ];
    this.group.add(new THREE.Mesh(mergeGeometries(lightGeos, false), lightMat));
    // стоп-сигнал
    this.brakeMat = new THREE.MeshBasicMaterial({ color: 0x6e1010, toneMapped: false });
    const tailGeos = moto
      ? [box(0.18, 0.1, 0.08, 0, 0.86, -l * 0.52, 0xffffff)]
      : [
        box(0.24, 0.1, 0.08, -w * 0.26, 0.82, -l * 0.5, 0xffffff),
        box(0.24, 0.1, 0.08, w * 0.26, 0.82, -l * 0.5, 0xffffff),
      ];
    this.group.add(new THREE.Mesh(mergeGeometries(tailGeos, false), this.brakeMat));
    // зеркала и номер
    const acc = [
      box(0.12, 0.07, 0.06, -(w * 0.5 + 0.06), 1.04, 0.58, 0x181b20),
      box(0.12, 0.07, 0.06, w * 0.5 + 0.06, 1.04, 0.58, 0x181b20),
      box(0.26, 0.1, 0.03, 0, 0.56, -l * 0.5 - 0.04, 0xf2f4f6),
    ];
    this.group.add(new THREE.Mesh(mergeGeometries(acc, false), partMat));

    // колёса
    if (!WHEEL_GEO) {
      const wg = [tint(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12).rotateZ(Math.PI / 2), 0x15171b)];
      const hub = new THREE.CylinderGeometry(0.19, 0.19, 0.28, 8).rotateZ(Math.PI / 2);
      wg.push(tint(hub, 0x9aa2ac));
      WHEEL_GEO = mergeGeometries(wg, false);
    }
    this.wheels = [];
    const wheelXs = moto ? [0] : [-1, 1];
    for (const sx of wheelXs) {
      for (const sz of [-1, 1]) {
        const wm = new THREE.Mesh(WHEEL_GEO, partMat);
        wm.position.set(sx * (w / 2 - (moto ? 0 : 0.02)), 0.35, sz * (l * 0.37));
        wm.scale.set(moto ? 0.72 : 0.88, moto ? 1.12 : 0.95, moto ? 1.12 : 0.95);
        wm.castShadow = true;
        this.group.add(wm);
        const part = { mesh: wm, type: 'wheel', attached: true, threshold: 0.66, size: [0.26, 0.7, 0.7], side: sx || (Math.random() > 0.5 ? 1 : -1), front: sz > 0, homePos: wm.position.toArray() };
        this.parts.push(part);
        this.wheels.push(wm);
      }
    }

    this.group.position.set(opts.x || 0, 0, opts.z || 0);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    scene.add(this.group);
    this.scene = scene;
  }

  // перекраска (автосалон Пети / мастерская)
  setColor(hex) {
    this.color = hex;
    this.bodyCol = hex;
    if (this.paintMat) this.paintMat.color.setHex(hex);
  }

  // неоновая подсветка днища (СТО): плоскость-свечение + точечный свет под кузовом
  setUnderglow(hex) {
    this.underglowColor = hex;
    if (!this._underglowMesh) {
      const w = (this.spec && this.spec.w ? this.spec.w : 2.0) * 1.35;
      const l = (this.spec && this.spec.l ? this.spec.l : 4.2) * 1.12;
      const mat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.55, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.07;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      this._underglowMesh = mesh;
    }
    if (this._underglowMesh) this._underglowMesh.material.color.setHex(hex);
    if (!this._underglowLight) {
      const light = new THREE.PointLight(hex, 2.2, 7, 2);
      light.position.set(0, 0.35, 0);
      this.group.add(light);
      this._underglowLight = light;
    }
    if (this._underglowLight) { this._underglowLight.color.setHex(hex); this._underglowLight.visible = true; }
  }

  // BeamNG-подобная деградация: при падении здоровья отрываются детали
  updatePartsState() {
    if (!this.parts) return;
    const k = Math.max(0, this.health) / this.maxHealth;
    for (const part of this.parts) {
      if (part.attached && k <= part.threshold) {
        if (this.tiresBP && part.type === 'wheel') continue; // пуленепробиваемые шины не отрываются
        this.detachPart(part);
      }
    }
  }

  detachPart(part, force = 1) {
    if (!part.attached) return;
    part.attached = false;
    const mesh = part.mesh;
    mesh.updateWorldMatrix(true, false);
    const wp = new THREE.Vector3();
    mesh.getWorldPosition(wp);
    this.group.remove(mesh);
    mesh.position.copy(wp);
    mesh.rotation.setFromRotationMatrix(mesh.matrixWorld);
    this.scene.add(mesh);
    const fwd = this.forward();
    const dir = part.type === 'wheel' ? (part.side || 1) : part.type === 'bumper' ? ((part.homePos && part.homePos[2] > 0) ? 1 : -1) : (Math.random() - 0.5) * 2;
    const spd = Math.abs(this.speed);
    // потеря детали на ходу: машину ведёт в сторону и она теряет скорость
    if (part.type === 'wheel' && spd > 3) {
      this.heading += (part.side || 1) * 0.07 * Math.sign(this.speed || 1);
      this.speed *= 0.84;
    } else if (part.type === 'door' || part.type === 'bumper') {
      this.speed *= 0.94;
    }
    const vel = new THREE.Vector3(
      fwd.x * this.speed * 0.7 + (part.type === 'wheel' ? part.side * (3.2 + spd * 0.16) : (Math.random() - 0.5) * 4.5),
      3.4 + Math.random() * 3.2 + spd * 0.1,
      fwd.z * this.speed * 0.7 + (part.type === 'wheel' ? (part.front ? 1.5 : -1.5) : (Math.random() - 0.5) * 4.5)
    ).multiplyScalar(force);
    this.debris.push({
      mesh, vel, spin: new THREE.Vector3((Math.random() - 0.5) * 17, (Math.random() - 0.5) * 17, (Math.random() - 0.5) * 17),
      rest: 0, size: part.size || [0.4, 0.4, 0.4], part, glass: part.type === 'glass',
    });
    if (part.type === 'glass') {
      // стёкла бьются: уменьшаем осколок и делаем его прозрачнее
      mesh.scale.setScalar(0.72);
      mesh.material = glassMat;
    }
  }

  // сброс после респавна/ремонта
  restoreParts() {
    if (!this.parts) return;
    this.engineDead = false;
    for (const d of this.debris) this.scene.remove(d.mesh);
    this.debris.length = 0;
    for (const part of this.parts) {
      if (part.attached) continue;
      part.attached = true;
      if (part.mesh.parent !== this.group) this.group.add(part.mesh);
      part.mesh.position.set(...part.homePos);
      part.mesh.rotation.set(0, 0, 0);
      part.mesh.scale.setScalar(1);
    }
  }

  updateDebris(dt, groundFn) {
    for (const d of this.debris) {
      if (d.rest > 2.5) continue;
      d.vel.y -= 20 * dt;
      const m = d.mesh;
      m.position.addScaledVector(d.vel, dt);
      m.rotation.x += d.spin.x * dt;
      m.rotation.y += d.spin.y * dt;
      m.rotation.z += d.spin.z * dt;
      const gy = (groundFn ? groundFn(m.position.x, m.position.z) : 0) + (d.size[1] || 0.3) * 0.35;
      if (m.position.y <= gy) {
        m.position.y = gy;
        if (Math.abs(d.vel.y) > 2.2) {
          d.vel.y = -d.vel.y * 0.46;
          d.vel.x *= 0.74; d.vel.z *= 0.74;
          d.spin.multiplyScalar(0.62);
        } else {
          d.vel.set(0, 0, 0);
          d.spin.set(0, 0, 0);
          d.rest += dt;
        }
      }
    }
  }

  get position() { return this.group.position; }

  forward() {
    return new THREE.Vector3(Math.cos(this.heading), 0, Math.sin(this.heading));
  }

  // число уцелевших колёс и сторон, где колесо потеряно
  wheelDamage() {
    let lost = 0, frontLost = 0, rearLost = 0, leftLost = 0, rightLost = 0;
    if (this.parts) {
      for (const p of this.parts) {
        if (p.type !== 'wheel' || p.attached) continue;
        lost++;
        if (p.front) frontLost++; else rearLost++;
        if (p.side < 0) leftLost++; else rightLost++;
      }
    }
    return { lost, frontLost, rearLost, leftLost, rightLost };
  }

  update(dt, ctrl) {
    const spec = this.spec;
    const throttle = ctrl.throttle || 0;
    const steerInput = ctrl.steer || 0;
    const brake = ctrl.brake || 0;
    const boost = ctrl.nitro ? 1.38 : 1;
    const engMul = this.engineLvl ? 1.30 : 1;

    // реалистичная деградация: без колёс/двигателя машина глохнет и останавливается
    const wd = this.wheelDamage();
    let doorsLost = 0;
    if (this.parts) for (const p of this.parts) if (p.type === 'door' && !p.attached) doorsLost++;
    const dead = this.engineDead || wd.lost >= (spec.wheelCount || 4);
    let maxSpeed = spec.maxSpeed * boost * engMul;
    if (wd.lost === 1) maxSpeed *= 0.62;
    else if (wd.lost === 2) maxSpeed *= 0.34;
    else if (wd.lost === 3) maxSpeed *= 0.12;
    if (this.engineDead) maxSpeed *= 0.2;
    maxSpeed *= 1 - Math.min(0.24, doorsLost * 0.08);
    if (dead) maxSpeed = 0;
    const accelK = dead ? 0 : (wd.lost >= 2 ? 0.55 : 1);

    if (throttle > 0 && !dead) {
      this.speed += spec.accel * engMul * (ctrl.nitro ? 1.6 : 1) * accelK * throttle * dt * (1 - Math.abs(this.speed) / (maxSpeed * 1.15 + 0.001));
    } else if (throttle < 0 && !dead) {
      this.speed += spec.accel * 0.75 * accelK * throttle * dt;
    }
    // сопротивление: заглохшая машина тормозит двигателем, потеря колёс — трением
    const drag = dead ? 3.2 : (wd.lost >= 2 ? 1.15 : 0.55);
    this.speed -= this.speed * drag * dt;
    if (brake > 0) {
      const b = Math.sign(this.speed) * Math.min(Math.abs(this.speed), 26 * dt);
      this.speed -= b;
    }
    if (maxSpeed > 0 && Math.abs(this.speed) > maxSpeed) {
      this.speed += clamp(maxSpeed * Math.sign(this.speed) - this.speed, -24 * dt, 24 * dt);
    }
    if (maxSpeed > 0) this.speed = clamp(this.speed, -maxSpeed * 0.35, maxSpeed);
    else this.speed = clamp(this.speed, -spec.maxSpeed * 0.35, spec.maxSpeed * 0.6);

    const speedFactor = clamp(Math.abs(this.speed) / 8, 0, 1);
    // перекос руля: потеря переднего колеса тянет в его сторону, заднего — рыскает
    let pull = 0;
    if (wd.lost > 0 && Math.abs(this.speed) > 0.6) {
      const dirS = Math.sign(this.speed || 1);
      pull = ((wd.leftLost - wd.rightLost) * 0.42 + (wd.frontLost ? 0.25 : 0) + (wd.rearLost ? 0.3 : 0)) * dirS;
      if (wd.frontLost > 0) pull *= 1.15;
    }
    const steerMul = wd.frontLost > 0 ? 0.45 : wd.rearLost > 0 ? 0.7 : 1;
    // ручник/дрифт: задняя ось срывается, машина доворачивает сильнее, а вектор скорости отстаёт от корпуса
    const wantDrift = !!ctrl.drift && !dead && Math.abs(this.speed) > 6;
    this.driftK = (this.driftK || 0) + ((wantDrift ? 1 : 0) - (this.driftK || 0)) * Math.min(dt * 7, 1);
    if (wantDrift) this.speed -= this.speed * 0.5 * dt;
    const driftSteer = 1 + this.driftK * 0.95;
    const targetSteer = steerInput * spec.turn * speedFactor * Math.sign(this.speed || 1) * steerMul * driftSteer;
    this.steer += (targetSteer - this.steer) * Math.min(dt * 8, 1);
    this.heading += (this.steer + pull) * dt;
    const slipTarget = wantDrift ? -Math.sign(steerInput || 0) * 0.55 * this.driftK * clamp(Math.abs(this.speed) / 18, 0.35, 1) : 0;
    this.driftSlip = (this.driftSlip || 0) + (slipTarget - (this.driftSlip || 0)) * Math.min(dt * 5, 1);
    const moveAng = this.heading + (this.driftSlip || 0);
    this.group.position.x += Math.cos(moveAng) * this.speed * dt;
    this.group.position.z += Math.sin(moveAng) * this.speed * dt;
    this.group.rotation.y = Math.PI / 2 - this.heading;

    // lean into turns + крен кузова в заносе; наклон по уклону опоры добавляет applyVertical
    this.lean = -this.steer * 0.06 * speedFactor - (this.driftSlip || 0) * 0.14;
    this.group.rotation.x = this.terrainPitch || 0;
    this.group.rotation.z = this.lean + (this.terrainRoll || 0);
    // вращение колёс
    const spin = this.speed * dt / 0.35;
    for (const wm of this.wheels) if (wm.parent === this.group) wm.rotation.x += spin;

    // коробка передач 1–6 / R: обороты растут до отсечки и падают при переключении вверх
    const maxS = spec.maxSpeed || 34;
    let targetGear = '1', targetRpm = 0.14;
    if (this.speed < -0.4) {
      targetGear = 'R';
      targetRpm = clamp(0.22 + (Math.abs(this.speed) / (maxS * 0.35 + 0.01)) * 0.6, 0.2, 0.92);
    } else {
      const f = clamp(this.speed / maxS, 0, 1);
      const thr = [0.13, 0.27, 0.43, 0.61, 0.81, 1.02];
      let gi = 0;
      while (gi < 5 && f > thr[gi]) gi++;
      targetGear = String(gi + 1);
      const lo = gi === 0 ? 0 : thr[gi - 1];
      const hi = thr[gi];
      const inGear = clamp((f - lo) / Math.max(0.001, hi - lo), 0, 1);
      targetRpm = 0.16 + inGear * 0.72 + (throttle > 0 ? 0.08 : 0);
      if (dead) targetRpm = 0.08;
    }
    if (targetGear !== this.gear) {
      if (this.gear !== 'R' && targetGear !== 'R' && parseInt(targetGear, 10) > parseInt(this.gear, 10)) this.rpmNorm *= 0.55;
      this.gear = targetGear;
    }
    this.rpmNorm = clamp((this.rpmNorm ?? 0.15) + (targetRpm - (this.rpmNorm ?? 0.15)) * Math.min(dt * 12, 1), 0.06, 1);
    this.braking = brake > 0 || (throttle < 0 && this.speed > 1.5);
    if (this.brakeMat) this.brakeMat.color.setHex(this.braking ? 0xff2a1a : 0x6e1010);
  }

  // вертикальная физика: гравитация при падении с высоты, приземление, наклон кузова по уклону опоры (мосты, рампы, парковка)
  applyVertical(dt, world) {
    if (!world || !world.groundHeight) return;
    const p = this.group.position;
    const prevY = p.y;
    const gy = world.groundHeight(p.x, p.z, prevY + 0.45);
    const sp = Math.abs(this.speed || 0);
    if (!this.airborne) {
      const drop = prevY - gy;
      const rise = gy - prevY;
      // плавный съезд по рампе/мосту — прилипаем к опоре; обрыв выше порога — срываемся в свободное падение
      if (drop <= Math.max(0.45, sp * dt * 1.15) && rise <= 1.2) {
        p.y = gy;
        this.vy = 0;
      } else {
        this.airborne = true;
        this.vy = 0;
      }
    }
    if (this.airborne) {
      this.vy -= 26 * dt;
      let ny = prevY + this.vy * dt;
      if (ny <= gy) {
        const impact = -this.vy;
        ny = gy;
        this.vy = 0;
        this.airborne = false;
        if (impact > 3) {
          this._landImpact = impact;
          this._landBounceV = Math.min(impact * 0.16, 3.2);
        }
      }
      p.y = ny;
    }
    // подвеска после жёсткого приземления
    if (this._landBounceV || this._landBounce) {
      this._landBounceV = (this._landBounceV || 0) + (-(this._landBounce || 0) * 120 - (this._landBounceV || 0) * 11) * dt;
      this._landBounce = (this._landBounce || 0) + this._landBounceV * dt;
      if (Math.abs(this._landBounce) < 0.004 && Math.abs(this._landBounceV) < 0.03) { this._landBounce = 0; this._landBounceV = 0; }
    }
    // наклон кузова: пробы высоты под передом/задом и бортами
    let tPitch = 0, tRoll = 0;
    if (!this.airborne) {
      const half = (this.spec.l || 4.5) * 0.5;
      const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
      const fl = half * 0.8;
      const hF = world.groundHeight(p.x + ch * fl, p.z + sh * fl, p.y + 0.6);
      const hB = world.groundHeight(p.x - ch * fl, p.z - sh * fl, p.y + 0.6);
      const rl = half * 0.55;
      // локальная +X кузова в мире: (sin h, -cos h)
      const hR = world.groundHeight(p.x + sh * rl, p.z - ch * rl, p.y + 0.6);
      const hL = world.groundHeight(p.x - sh * rl, p.z + ch * rl, p.y + 0.6);
      const dPitch = Math.max(-1.6, Math.min(1.6, hF - hB));
      const dRoll = Math.max(-1.1, Math.min(1.1, hR - hL));
      tPitch = Math.max(-0.45, Math.min(0.45, -Math.atan2(dPitch, fl * 2)));
      tRoll = Math.max(-0.3, Math.min(0.3, Math.atan2(dRoll, rl * 2)));
    } else {
      const dirS = (this.speed || 0) < -0.5 ? -1 : 1;
      tPitch = Math.max(-0.6, Math.min(0.6, Math.atan2(-this.vy, Math.max(8, Math.abs(this.speed || 0))))) * dirS;
    }
    const k = Math.min(dt * (this.airborne ? 4 : 10), 1);
    this.terrainPitch = (this.terrainPitch || 0) + (tPitch - (this.terrainPitch || 0)) * k;
    this.terrainRoll = (this.terrainRoll || 0) + (tRoll - (this.terrainRoll || 0)) * k;
    this.group.rotation.x = this.terrainPitch + (this._landBounce || 0) * 0.18;
    this.group.rotation.z = (this.lean || 0) + this.terrainRoll;
  }

  placeOnRoad() {
    this.group.position.y = 0;
    this.vy = 0;
    this.airborne = false;
    this.terrainPitch = 0;
    this.terrainRoll = 0;
    this._landImpact = 0;
    this._landBounce = 0;
    this._landBounceV = 0;
    this.group.rotation.x = 0;
    this.group.rotation.z = this.lean || 0;
  }
}

export class TrafficCar extends Car {
  constructor(scene, world, rng, opts = {}) {
    const types = ['sedan', 'sedan', 'suv', 'sport', 'van', 'sedan', 'super', 'muscle', 'pickup', 'taxi', 'sport', 'moto', 'moto', 'quad'];
    const type = types[Math.floor(rng() * types.length)];
    super(scene, type, null, { ai: 'traffic' });
    this.rng = rng;
    addDriverFigure(this);
    this.from = { i: Math.floor(rng() * (CITY.n + 1)), j: Math.floor(rng() * (CITY.n + 1)) };
    this.to = this.pickNext(this.from, null);
    this.cruise = 7 + rng() * 9 + ((this.spec && this.spec.maxSpeed ? this.spec.maxSpeed : 34) - 34) * 0.22;
    this.stuck = 0;
    this.group.position.set(-CITY.half + this.from.i * CITY.pitch, 0, -CITY.half + this.from.j * CITY.pitch);
    this.snapToLane();
    this.heading = this.targetHeading();
    this.group.rotation.y = Math.PI / 2 - this.heading;
  }

  pickNext(from, prev) {
    const opts = [
      { i: from.i + 1, j: from.j }, { i: from.i - 1, j: from.j },
      { i: from.i, j: from.j + 1 }, { i: from.i, j: from.j - 1 },
    ].filter((o) => o.i >= 0 && o.i <= CITY.n && o.j >= 0 && o.j <= CITY.n);
    const fresh = opts.filter((o) => !prev || o.i !== prev.i || o.j !== prev.j);
    const list = fresh.length ? fresh : opts;
    return list[Math.floor(this.rng() * list.length)];
  }

  nodePos(node) {
    return new THREE.Vector3(-CITY.half + node.i * CITY.pitch, 0, -CITY.half + node.j * CITY.pitch);
  }

  laneTarget() {
    const a = this.nodePos(this.from);
    const b = this.nodePos(this.to);
    const dir = b.clone().sub(a).normalize();
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    return b.clone().addScaledVector(right, 4.4);
  }

  targetHeading() {
    const t = this.laneTarget();
    const d = t.clone().sub(this.group.position);
    return Math.atan2(d.z, d.x);
  }

  snapToLane() {
    const t = this.laneTarget();
    const a = this.nodePos(this.from);
    const b = this.nodePos(this.to);
    const dir = b.clone().sub(a).normalize();
    const right = new THREE.Vector3(dir.z, 0, -dir.x);
    const p = this.group.position;
    const along = p.clone().sub(a).dot(dir);
    const start = a.clone().addScaledVector(dir, clamp(along, 0, CITY.pitch));
    start.addScaledVector(right, 4.4);
    p.copy(start);
  }

  updateAI(dt, world, others) {
    if (this.wrecked) {
      this.speed += clamp(0 - this.speed, -20 * dt, 20 * dt);
      this.group.position.x += Math.cos(this.heading) * this.speed * dt;
      this.group.position.z += Math.sin(this.heading) * this.speed * dt;
      return;
    }
    const target = this.laneTarget();
    const d = target.clone().sub(this.group.position);
    const dist = Math.hypot(d.x, d.z);
    if (dist < 7) {
      const prev = this.from;
      this.from = this.to;
      this.to = this.pickNext(this.from, prev);
      // без телепорта: машина плавно доворачивает на новую полосу сама
    }

    const desired = this.targetHeading();
    let diff = ((desired - this.heading + Math.PI) % TAU + TAU) % TAU - Math.PI;
    // на повороте руль резче, чтобы не срезать угол и не кружить вокруг узла
    const turnRate = Math.abs(diff) > 0.8 ? 3.4 : 2.4;
    this.heading += clamp(diff, -turnRate * dt, turnRate * dt);

    // simple obstacle avoidance (без аллокаций: 40 машин × 40 = 1600 проверок за кадр)
    let blocked = false;
    const fwdX = Math.cos(this.heading), fwdZ = Math.sin(this.heading);
    const px = this.group.position.x, pz = this.group.position.z;
    for (const o of others) {
      if (o === this) continue;
      const rx = o.group.position.x - px, rz = o.group.position.z - pz;
      const along = rx * fwdX + rz * fwdZ;
      if (along > 0.5 && along < 13) {
        const side = Math.abs(rx * fwdZ - rz * fwdX);
        if (side < 2.6) { blocked = true; break; }
      }
    }

    // светофоры: обычные машины тормозят на красный/жёлтый, полиция игнорирует
    let lightStop = 0;
    if (!this.isPolice && world && world._tlState && world._tls) {
      const st = world._tlState;
      const alongDir = Math.abs(fwdZ) > Math.abs(fwdX) ? 'NS' : 'EW';
      const state = alongDir === 'NS' ? st.ns : st.ew;
      if (state !== 2) {
        for (const l of world._tls) {
          if (l.destroyed || l.axis !== alongDir) continue;
          const lx = l.x - px, lz = l.z - pz;
          const ahead = lx * fwdX + lz * fwdZ;
          if (ahead > -2 && ahead < 16) {
            const side = Math.abs(lx * fwdZ - lz * fwdX);
            if (side < 7) { lightStop = state === 0 ? 1 : 0.5; break; }
          }
        }
      }
    }

    // без колёс/двигателя ИИ-машина тоже глохнет и останавливается
    const wd = this.wheelDamage();
    const dead = this.engineDead || wd.lost >= (this.spec.wheelCount || 4);
    const rawSpeed = dead || blocked ? 0 : this.cruise * (wd.lost === 0 ? 1 : wd.lost === 1 ? 0.55 : wd.lost === 2 ? 0.26 : 0.08);
    const damagedSpeed = lightStop ? rawSpeed * (lightStop === 1 ? 0 : 0.35) : rawSpeed;
    const targetSpeed = damagedSpeed;
    const prevSpeed = this.speed;
    this.speed += clamp(targetSpeed - this.speed, -(dead ? 26 : 18) * dt, 9 * dt);
    this.braking = this.speed < prevSpeed - 0.4 || (blocked && this.speed > 1);
    if (this.brakeMat) this.brakeMat.color.setHex(this.braking ? 0xff2a1a : 0x6e1010);
    {
      const maxS = this.spec.maxSpeed || 34;
      const f = clamp(this.speed / maxS, 0, 1);
      const thr = [0.13, 0.27, 0.43, 0.61, 0.81, 1.02];
      let gi = 0;
      while (gi < 5 && f > thr[gi]) gi++;
      this.gear = String(gi + 1);
      this.rpmNorm = clamp(0.16 + ((f - (gi === 0 ? 0 : thr[gi - 1])) / Math.max(0.001, thr[gi] - (gi === 0 ? 0 : thr[gi - 1]))) * 0.72, 0.08, 1);
    }
    let pull = 0;
    if (wd.lost > 0 && Math.abs(this.speed) > 0.6) pull = (wd.leftLost - wd.rightLost) * 0.3 + (wd.frontLost ? 0.18 : 0) + (wd.rearLost ? 0.2 : 0);
    this.heading += pull * dt;
    this.group.position.x += Math.cos(this.heading) * this.speed * dt;
    this.group.position.z += Math.sin(this.heading) * this.speed * dt;
    this.group.rotation.y = Math.PI / 2 - this.heading;
  }
}


// машина на Мегамосту: настоящий Car с физикой/уроном, едет по полосе вдоль X,
// на краю моста плавно разворачивается полукругом и едет обратно
export class BridgeCar extends Car {
  constructor(scene, x, dir, opts = {}) {
    const types = ['sedan', 'suv', 'sport', 'van', 'taxi', 'muscle', 'pickup', 'super'];
    const type = opts.type || types[Math.floor(Math.random() * types.length)];
    const heading = dir > 0 ? 0 : Math.PI;
    super(scene, type, opts.color ?? null, { heading, ai: 'bridge' });
    this._bridge = true;
    this.dir = dir;
    this.cruise = opts.cruise || (12 + Math.random() * 6);
    this.turnA = -1;
    this.turnX = 0;
    this.group.position.set(x, 0, -650 - dir * 5);
    this.group.rotation.y = Math.PI / 2 - heading;
    addDriverFigure(this);
  }

  updateAI(dt, world, others) {
    const p = this.group.position;
    const BR_Z = -650, R = 5, END = 528;
    if (this.wrecked) {
      this.speed += clamp(0 - this.speed, -20 * dt, 20 * dt);
      p.x += Math.cos(this.heading) * this.speed * dt;
      p.z += Math.sin(this.heading) * this.speed * dt;
      return;
    }
    const wd = this.wheelDamage();
    const dead = this.engineDead || wd.lost >= (this.spec.wheelCount || 4);
    if (this.turnA >= 0) {
      const sp = dead ? 0 : this.cruise * 0.72;
      this.speed = sp;
      this.turnA += dt * Math.max(sp, 4) / R;
      const a = Math.min(Math.PI, this.turnA);
      p.x = this.turnX + this.dir * R * Math.sin(a);
      p.z = BR_Z - this.dir * R * Math.cos(a);
      this.heading = this.dir > 0 ? a : Math.PI + a;
      this.group.rotation.y = Math.PI / 2 - this.heading;
      if (this.turnA >= Math.PI) {
        this.turnA = -1;
        this.dir = -this.dir;
        this.heading = this.dir > 0 ? 0 : Math.PI;
        p.z = BR_Z - this.dir * R;
        this.group.rotation.y = Math.PI / 2 - this.heading;
      }
      p.y = world.groundHeight(p.x, p.z);
      return;
    }
    const laneZ = BR_Z - this.dir * 5;
    let blocked = false;
    if (others) {
      const fwdX = this.dir;
      for (const o of others) {
        if (o === this) continue;
        const rx = o.group.position.x - p.x, rz = o.group.position.z - p.z;
        const along = rx * fwdX;
        if (along > 1 && along < 13 && Math.abs(rz) < 2.6) { blocked = true; break; }
      }
    }
    const distEnd = this.dir > 0 ? END - p.x : p.x + END;
    const target = dead || blocked ? 0 : this.cruise * clamp(distEnd / 18, 0.45, 1);
    this.speed += clamp(target - this.speed, -(dead ? 26 : 18) * dt, 8 * dt);
    p.x += this.dir * Math.max(0, this.speed) * dt;
    p.z += (laneZ - p.z) * Math.min(dt * 4, 1);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    const spin = this.speed * dt / 0.35;
    for (const wm of this.wheels) if (wm.parent === this.group) wm.rotation.x += spin;
    if (distEnd <= 1.2) {
      this.turnA = 0;
      this.turnX = this.dir > 0 ? END : -END;
    }
  }
}

export class PoliceCar extends Car {
  constructor(scene, x, z, heading = 0, kind = 'police') {
    const heavy = kind === 'swat' || kind === 'fbi' || kind === 'spetsnaz';
    const type = kind === 'army' ? 'pickup' : heavy ? 'van' : 'police';
    const color = kind === 'swat' ? 0x16243c : kind === 'fbi' ? 0x10182c : kind === 'spetsnaz' ? 0x232a20
      : kind === 'sheriff' ? 0x6a4a22 : kind === 'army' ? 0x4d5a34 : null;
    super(scene, type, color, { x, z, heading, ai: 'police', maxHealth: kind === 'army' ? 260 : heavy ? 235 : 185 });
    this.kind = kind;
    this.siren = 0;
    addDriverFigure(this, kind === 'army' ? 0x4d5a34 : kind === 'sheriff' ? 0x6a4a22 : 0x16243c);
    if (kind !== 'police') {
      this.isPolice = true;
      const barColor = { swat: 0x2f7bff, fbi: 0x2f7bff, spetsnaz: 0xff3a2a, sheriff: 0xffb347, army: 0xff3a2a }[kind] || 0x2f7bff;
      const barMat = new THREE.MeshBasicMaterial({ color: barColor, toneMapped: false });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.32), barMat);
      bar.position.set(0, 0.52 + this.spec.h * 0.55 + 0.62, -this.spec.l * 0.04);
      this.group.add(bar);
      if (kind === 'army') {
        const starMat = new THREE.MeshBasicMaterial({ color: 0xf2e6b0, toneMapped: false });
        const star = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.06), starMat);
        star.position.set(0.6, 0.9, this.spec.l / 2 + 0.01);
        this.group.add(star);
      }
    }
  }

  updateAI(dt, targetPos, others) {
    // экипаж высадился и цель не передана — машина просто останавливается и стоит (без вращения на месте)
    if (!targetPos) {
      this.speed += clamp(0 - this.speed, -30 * dt, 30 * dt);
      this.group.position.x += Math.cos(this.heading) * this.speed * dt;
      this.group.position.z += Math.sin(this.heading) * this.speed * dt;
      this.group.rotation.y = Math.PI / 2 - this.heading;
      this.siren += dt;
      return;
    }
    const dx = targetPos.x - this.group.position.x;
    const dz = targetPos.z - this.group.position.z;
    const dist = Math.hypot(dx, dz);
    const desired = Math.atan2(dz, dx);
    let diff = ((desired - this.heading + Math.PI) % TAU + TAU) % TAU - Math.PI;
    // не крутиться на месте: поворачиваемся только когда машина реально катится
    const spdK = clamp(Math.abs(this.speed) / 12, 0.25, 1);
    this.heading += clamp(diff, -2.1 * dt * spdK, 2.1 * dt * spdK);

    let blocked = false;
    const fwdX = Math.cos(this.heading), fwdZ = Math.sin(this.heading);
    const px = this.group.position.x, pz = this.group.position.z;
    for (const o of others) {
      if (o === this) continue;
      const rx = o.group.position.x - px, rz = o.group.position.z - pz;
      const along = rx * fwdX + rz * fwdZ;
      if (along > 0.5 && along < 9) {
        const side = Math.abs(rx * fwdZ - rz * fwdX);
        if (side < 2.4) { blocked = true; break; }
      }
    }
    const targetSpeed = dist < 14 ? 0 : blocked ? 0 : 30;
    this.speed += clamp(targetSpeed - this.speed, -26 * dt, 16 * dt);
    this.group.position.x += Math.cos(this.heading) * this.speed * dt;
    this.group.position.z += Math.sin(this.heading) * this.speed * dt;
    this.group.rotation.y = Math.PI / 2 - this.heading;
    this.siren += dt;
  }
}

// сгоревшая машина: чёрный корпус, без водителя, дым/огонь ведёт main.js
const burntMat = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.92, metalness: 0.25 });
export function wreckCar(car) {
  if (car.wrecked) return;
  car.wrecked = true;
  car.health = 0;
  car.driver = null;
  if (car.driverFigure) car.driverFigure.visible = false;
  if (car.parts) {
    for (const part of car.parts) if (part.attached) car.detachPart(part, 1.3);
  }
  if (car.bodyMesh) {
    car.bodyMesh.material = burntMat;
    if (car.glassMesh) car.glassMesh.visible = false;
  }
  car.burning = 7;
}

// ---------------------------------------------------------------- collisions

// y — высота «ног»/нижней точки актора: коллайдеры, верх которых ниже y, игнорируются
// (самолёт над крышей, Лудма в полёте, вертолёт). Без y — учитываются все.
export function resolveCircle(pos, radius, colliders, y = null) {
  let hit = false;
  for (const c of colliders) {
    if (y !== null && c.top !== undefined && c.top <= y) continue;
    if (y !== null && c.minY !== undefined && y + 1.6 < c.minY) continue;
    const cx = clamp(pos.x, c.minX, c.maxX);
    const cz = clamp(pos.z, c.minZ, c.maxZ);
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < radius * radius) {
      if (d2 < 1e-8) {
        // центр внутри бокса — выталкиваем к ближайшей грани
        const l = pos.x - c.minX, r = c.maxX - pos.x;
        const t = pos.z - c.minZ, b = c.maxZ - pos.z;
        const m = Math.min(l, r, t, b);
        if (m === l) pos.x = c.minX - radius;
        else if (m === r) pos.x = c.maxX + radius;
        else if (m === t) pos.z = c.minZ - radius;
        else pos.z = c.maxZ + radius;
      } else {
        const d = Math.sqrt(d2);
        const push = (radius - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
      hit = true;
    }
  }
  return hit;
}

export function clampToCity(pos, half) {
  pos.x = clamp(pos.x, -half + 6, half - 6);
  pos.z = clamp(pos.z, -half + 6, half - 6);
}

export function clampToWorld(pos, radius = 6) {
  pos.x = clamp(pos.x, -1240 + radius, 1240 - radius);
  pos.z = clamp(pos.z, -1240 + radius, 1240 - radius);
}
