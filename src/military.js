// military.js — танк и самолёт: модели и аркадное управление
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

const oliveMat = new THREE.MeshStandardMaterial({ color: 0x4d5a3a, roughness: 0.78, metalness: 0.28 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x23261f, roughness: 0.85, metalness: 0.25 });
const trackMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.95, metalness: 0.1 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1018, roughness: 0.12, metalness: 0.9, transparent: true, opacity: 0.82 });
const jetMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.32, metalness: 0.72 });
const jetDark = new THREE.MeshStandardMaterial({ color: 0x2b3038, roughness: 0.45, metalness: 0.6 });
const redMat = new THREE.MeshStandardMaterial({ color: 0xc8232b, roughness: 0.4, metalness: 0.3 });
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, toneMapped: false });
// варианты окраски самолётов (истребитель / грузовой / биплан)
const planeSkins = {
  jet: new THREE.MeshStandardMaterial({ color: 0x3c444e, roughness: 0.3, metalness: 0.82 }),
  jetAccent: new THREE.MeshStandardMaterial({ color: 0xd93a2a, roughness: 0.4, metalness: 0.4 }),
  cargo: new THREE.MeshStandardMaterial({ color: 0x7d858c, roughness: 0.5, metalness: 0.45 }),
  cargoStripe: new THREE.MeshStandardMaterial({ color: 0xf2b32a, roughness: 0.5, metalness: 0.3 }),
  biplane: new THREE.MeshStandardMaterial({ color: 0xf2c23a, roughness: 0.5, metalness: 0.3 }),
  biplaneAccent: new THREE.MeshStandardMaterial({ color: 0xc8322a, roughness: 0.5, metalness: 0.3 }),
};

function add(group, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

const personalHull = new THREE.MeshStandardMaterial({ color: 0x17191f, roughness: 0.32, metalness: 0.82 });
const personalGold = new THREE.MeshStandardMaterial({ color: 0xd9a83a, roughness: 0.25, metalness: 0.9, emissive: 0x4a3208, emissiveIntensity: 0.45 });

export class Tank {
  constructor(scene, x, z, heading = 0, opts = {}) {
    this.kind = 'tank';
    this.scene = scene;
    this.heading = heading;
    this.speed = 0;
    this.driver = null;
    this.isPolice = false;
    this.type = 'tank';
    this.cannonCd = 0;
    this.personal = !!opts.personal;
    this.maxHealth = opts.personal ? 1800 : 1500;
    this.health = this.maxHealth;
    this.wrecked = false;
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    const hullMat = this.personal ? personalHull : oliveMat;
    const trimMat = this.personal ? personalGold : redMat;

    // корпус
    add(this.group, new THREE.BoxGeometry(3.1, 1.0, 5.6), hullMat, 0, 1.0, 0);
    add(this.group, new THREE.BoxGeometry(3.3, 0.32, 1.6), hullMat, 0, 1.15, 2.9);
    add(this.group, new THREE.BoxGeometry(3.3, 0.32, 1.4), hullMat, 0, 1.15, -2.9);
    if (this.personal) {
      // золотые молдинги личного танка Алексея
      add(this.group, new THREE.BoxGeometry(3.16, 0.1, 5.66), personalGold, 0, 1.52, 0);
      add(this.group, new THREE.BoxGeometry(0.12, 0.5, 5.2), personalGold, 1.57, 1.0, 0);
      add(this.group, new THREE.BoxGeometry(0.12, 0.5, 5.2), personalGold, -1.57, 1.0, 0);
    }
    // гусеницы
    for (const sx of [-1.62, 1.62]) {
      add(this.group, new THREE.BoxGeometry(0.72, 1.0, 5.9), trackMat, sx, 0.55, 0);
      for (let i = -2; i <= 2; i++) {
        add(this.group, new THREE.CylinderGeometry(0.42, 0.42, 0.76, 12), darkMat, sx, 0.5, i * 1.15, 0, 0, Math.PI / 2);
      }
    }
    // башня
    this.turret = new THREE.Group();
    this.turret.position.set(0, 1.72, -0.2);
    add(this.turret, new THREE.BoxGeometry(2.1, 0.72, 2.5), hullMat, 0, 0, 0);
    add(this.turret, new THREE.CylinderGeometry(0.5, 0.6, 0.34, 12), hullMat, 0.3, 0.48, -0.5);
    // ствол на шарнире: поворот по X поднимает/опускает дуло вокруг маски
    this.barrel = new THREE.Group();
    this.barrel.position.set(0, 0.02, 0.85);
    add(this.barrel, new THREE.CylinderGeometry(0.16, 0.19, 3.6, 10), this.personal ? personalGold : darkMat, 0, 0, 1.95, Math.PI / 2, 0, 0);
    add(this.barrel, new THREE.CylinderGeometry(0.22, 0.22, 0.7, 10), darkMat, 0, 0, 3.55, Math.PI / 2, 0, 0);
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.set(0, 0, 4.05);
    this.barrel.add(this.muzzle);
    this.turret.add(this.barrel);
    add(this.turret, new THREE.BoxGeometry(2.5, 0.05, 0.06), trimMat, 0, 0.12, 1.27);
    this.turretPitch = 0;
    this.group.add(this.turret);

    this.group.position.set(x, 0, z);
    this.group.rotation.y = Math.PI / 2 - heading;
    scene.add(this.group);
  }

  get position() { return this.group.position; }
  get forwardVec() { return new THREE.Vector3(Math.cos(this.heading), 0, Math.sin(this.heading)); }

  place(dt, throttle, steer) {
    if (this.wrecked) { this.speed *= Math.max(0, 1 - dt * 4); return; }
    const accel = this.personal ? 8.5 : 6.5, max = this.personal ? 14 : 11, turn = this.personal ? 1.05 : 0.85;
    this.speed += throttle * accel * dt;
    this.speed -= this.speed * 1.2 * dt;
    this.speed = clamp(this.speed, -max * 0.4, max);
    this.heading += steer * turn * dt * Math.sign(this.speed || 1) * clamp(Math.abs(this.speed) / 2, 0, 1);
    const p = this.group.position;
    p.x += Math.cos(this.heading) * this.speed * dt;
    p.z += Math.sin(this.heading) * this.speed * dt;
    this.group.rotation.y = Math.PI / 2 - this.heading;
  }

  aimTurret(yawWorld, pitch = 0) {
    // yawWorld — мировой угол направления (atan2(dz, dx)): (cos, sin)
    // корпус уже повёрнут на (PI/2 - heading), локальный +Z ствола смотрит в (cos, sin) при повороте (PI/2 - yawWorld)
    this.turret.rotation.y = this.heading - yawWorld;
    // pitch > 0 — дуло вверх; rotation.x = -pitch переводит +Z в (0, sin pitch, cos pitch)
    this.turretPitch = clamp(pitch, -0.22, 0.62);
    if (this.barrel) this.barrel.rotation.x = -this.turretPitch;
  }

  muzzleWorld() {
    const v = new THREE.Vector3();
    this.muzzle.getWorldPosition(v);
    return v;
  }
}

export class Plane {
  constructor(scene, x, z, heading = 0, opts = {}) {
    this.kind = 'plane';
    this.scene = scene;
    this.variant = opts.variant || 'prop';
    this.heading = heading; // направление носа: forward = (cos h, 0, sin h)
    this.speed = 0;
    this.pitch = 0;
    this.roll = 0;
    this.onGround = true;
    this.driver = null;
    this.isPolice = false;
    this.type = 'plane';
    this.prop = 0;
    this.ceiling = this.variant === 'jet' ? 360 : this.variant === 'biplane' ? 190 : 300;
    this.maxHealth = this.variant === 'jet' ? 300 : this.variant === 'cargo' ? 340 : this.variant === 'biplane' ? 140 : 220;
    this.health = this.maxHealth;
    this.wrecked = false;
    this.parked = false;

    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';

    // фюзеляж вдоль +Z (вперёд)
    const fus = add(this.group, new THREE.CapsuleGeometry(0.62, 6.4, 6, 14), jetMat, 0, 1.35, 0, Math.PI / 2, 0, 0);
    fus.scale.set(1, 1, 1.05);
    add(this.group, new THREE.ConeGeometry(0.62, 1.7, 14), jetMat, 0, 1.35, 4.5, Math.PI / 2, 0, 0);
    // кабина
    add(this.group, new THREE.SphereGeometry(0.52, 12, 10), glassMat, 0, 1.86, 0.9).scale.set(0.8, 0.7, 1.9);
    // крылья
    add(this.group, new THREE.BoxGeometry(11.5, 0.16, 1.7), jetMat, 0, 1.3, 0.2);
    add(this.group, new THREE.BoxGeometry(0.9, 0.12, 1.3), jetMat, -5.4, 1.38, 0.2, 0, 0, 0.12);
    add(this.group, new THREE.BoxGeometry(0.9, 0.12, 1.3), jetMat, 5.4, 1.38, 0.2, 0, 0, -0.12);
    // хвост
    add(this.group, new THREE.BoxGeometry(4.2, 0.12, 0.9), jetMat, 0, 1.35, -3.4);
    add(this.group, new THREE.BoxGeometry(0.14, 1.7, 1.3), jetMat, 0, 2.1, -3.5);
    add(this.group, new THREE.BoxGeometry(0.12, 1.0, 0.9), redMat, 0, 2.86, -3.55);
    // двигатель + винт
    add(this.group, new THREE.CylinderGeometry(0.42, 0.5, 1.0, 12), jetDark, 0, 1.35, -3.9, Math.PI / 2, 0, 0);
    this.propDisc = add(this.group, new THREE.BoxGeometry(2.7, 0.16, 0.08), darkMat, 0, 1.35, 4.42);
    this.flame = add(this.group, new THREE.ConeGeometry(0.38, 2.2, 10), flameMat, 0, 1.35, -5.3, -Math.PI / 2, 0, 0);
    this.flame.visible = false;

    // шасси-колёса
    this.gear = new THREE.Group();
    for (const [gx, gz] of [[-1.5, 0.6], [1.5, 0.6], [0, -3.0]]) {
      add(this.gear, new THREE.CylinderGeometry(0.34, 0.34, 0.2, 10), darkMat, gx, 0.34, gz, 0, 0, Math.PI / 2);
    }
    this.group.add(this.gear);

    // --- вариантность: истребитель / грузовой / биплан / классический пропеллерный
    const v = this.variant;
    if (v === 'jet') {
      this.group.traverse((m) => {
        if (m.isMesh && m.material === jetMat) m.material = planeSkins.jet;
        if (m.isMesh && m.material === redMat) m.material = planeSkins.jetAccent;
      });
      // стреловидные крылья и два сопла
      add(this.group, new THREE.BoxGeometry(6.6, 0.14, 2.6), planeSkins.jet, -3.4, 1.3, -1.0, 0, 0.42, 0);
      add(this.group, new THREE.BoxGeometry(6.6, 0.14, 2.6), planeSkins.jet, 3.4, 1.3, -1.0, 0, -0.42, 0);
      add(this.group, new THREE.CylinderGeometry(0.34, 0.42, 1.1, 10), jetDark, -0.42, 1.35, -4.0, Math.PI / 2, 0, 0);
      add(this.group, new THREE.CylinderGeometry(0.34, 0.42, 1.1, 10), jetDark, 0.42, 1.35, -4.0, Math.PI / 2, 0, 0);
      add(this.group, new THREE.BoxGeometry(0.16, 2.0, 1.2), planeSkins.jetAccent, 0, 2.25, -3.5);
      this.flame.position.set(0, 1.35, -5.2);
      this.flame.scale.set(1.1, 1.5, 1.1);
      this.group.scale.setScalar(0.94);
    } else if (v === 'cargo') {
      this.group.traverse((m) => {
        if (m.isMesh && m.material === jetMat) m.material = planeSkins.cargo;
        if (m.isMesh && m.material === redMat) m.material = planeSkins.cargoStripe;
      });
      // толстое высокое крыло и 4 двигателя
      add(this.group, new THREE.BoxGeometry(14.5, 0.3, 2.5), planeSkins.cargo, 0, 2.15, 0.3);
      for (const ex of [-5.0, -2.2, 2.2, 5.0]) {
        add(this.group, new THREE.CylinderGeometry(0.42, 0.46, 1.5, 10), jetDark, ex, 1.92, 0.9, Math.PI / 2, 0, 0);
        add(this.group, new THREE.BoxGeometry(2.1, 0.14, 0.28), darkMat, ex, 1.92, 1.75);
      }
      add(this.group, new THREE.BoxGeometry(0.3, 2.6, 1.6), planeSkins.cargoStripe, 0, 2.6, -3.5);
      // грузовой контейнер под фюзеляжем
      add(this.group, new THREE.BoxGeometry(1.5, 0.8, 4.2), planeSkins.cargo, 0, 0.62, -0.4);
      this.group.scale.set(1.08, 1.08, 1.08);
    } else if (v === 'biplane') {
      this.group.traverse((m) => {
        if (m.isMesh && m.material === jetMat) m.material = planeSkins.biplane;
        if (m.isMesh && m.material === redMat) m.material = planeSkins.biplaneAccent;
      });
      // второе (верхнее) крыло на стойках
      add(this.group, new THREE.BoxGeometry(9.6, 0.16, 1.5), planeSkins.biplane, 0, 2.35, 0.35);
      for (const sx of [-3.8, 3.8]) {
        add(this.group, new THREE.BoxGeometry(0.12, 1.05, 0.12), jetDark, sx, 1.83, 0.35);
      }
      for (const sx of [-1.6, 1.6]) {
        add(this.group, new THREE.BoxGeometry(0.1, 1.05, 0.1), jetDark, sx, 1.83, 0.6);
      }
      add(this.group, new THREE.BoxGeometry(0.18, 0.5, 1.6), planeSkins.biplaneAccent, 0, 1.35, -3.0);
      this.group.scale.setScalar(0.9);
    }

    this.group.position.set(x, 0, z);
    this.group.rotation.y = Math.PI / 2 - heading;
    scene.add(this.group);
  }

  get position() { return this.group.position; }

  // Ориентированный параллелепипед корпуса+крыльев в мировых координатах (для попаданий)
  _obb() {
    const s = this.group.scale.x || 1;
    const hw = this.variant === 'cargo' ? 7.7 : this.variant === 'jet' ? 6.7 : this.variant === 'biplane' ? 5.0 : 6.15;
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    const p = this.group.position;
    return { cx: p.x, cy: p.y + 1.4 * s, cz: p.z, hx: hw * s, hy: 1.9 * s, hz: 5.6 * s, ch, sh };
  }

  // Луч (origin, dir) → t попадания в OBB или null
  rayHit(origin, dir, maxT = Infinity) {
    const b = this._obb();
    const ox = origin.x - b.cx, oy = origin.y - b.cy, oz = origin.z - b.cz;
    const o = [ox * b.sh - oz * b.ch, oy, ox * b.ch + oz * b.sh];
    const d = [dir.x * b.sh - dir.z * b.ch, dir.y, dir.x * b.ch + dir.z * b.sh];
    const h = [b.hx, b.hy, b.hz];
    let tmin = 0, tmax = maxT;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) { if (Math.abs(o[i]) > h[i]) return null; continue; }
      let t1 = (-h[i] - o[i]) / d[i], t2 = (h[i] - o[i]) / d[i];
      if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    return tmin;
  }

  // Точка p внутри OBB с запасом pad (для луча-лазера / взрывов)
  containsPoint(p, pad = 0) {
    const b = this._obb();
    const dx = p.x - b.cx, dy = p.y - b.cy, dz = p.z - b.cz;
    const lx = dx * b.sh - dz * b.ch, lz = dx * b.ch + dz * b.sh;
    return Math.abs(lx) <= b.hx + pad && Math.abs(dy) <= b.hy + pad && Math.abs(lz) <= b.hz + pad;
  }

  // Точки корпуса и крыльев для проверки столкновений со зданиями (x — вбок, z — вдоль носа)
  _hitBuilding(pos, colliders) {
    if (!colliders) return null;
    const y0 = pos.y + 0.35;
    const y1 = pos.y + 2.7;
    const probes = [
      [0, 0, 1.15], [0, 3.6, 1.05], [0, -3.6, 1.05],
      [-2.8, 0, 1.0], [2.8, 0, 1.0],
      [-4.2, 0, 1.0], [4.2, 0, 1.0],
      [-5.5, 0, 0.95], [5.5, 0, 0.95],
    ];
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    for (const c of colliders) {
      if (c.top !== undefined && c.top <= y0) continue;
      if (c.minY !== undefined && y1 < c.minY) continue;
      if (c.maxX < pos.x - 8 || c.minX > pos.x + 8 || c.maxZ < pos.z - 8 || c.minZ > pos.z + 8) continue;
      for (const [lx, lz, r] of probes) {
        // локальные x — вбок (right = (sin h, -cos h)), z — вперёд (cos h, sin h)
        const px = pos.x + ch * lz + sh * lx;
        const pz = pos.z + sh * lz - ch * lx;
        const cx = clamp(px, c.minX, c.maxX);
        const cz = clamp(pz, c.minZ, c.maxZ);
        const dx = px - cx, dz = pz - cz;
        if (dx * dx + dz * dz < r * r) return { collider: c, px, pz };
      }
    }
    return null;
  }

  // ctl: { throttle (-1..1), steer (-1..1), climb (-1..1), brake }
  // Возвращает событие: 'takeoff' | 'landed' | 'bump' | 'crash-hit' | 'crash-water' | 'crash-landing' | null
  update(dt, ctl, world) {
    const thr = ctl.throttle || 0;
    const steer = ctl.steer || 0;
    const climbIn = clamp(ctl.climb || 0, -1, 1);
    const pos = this.group.position;
    const maxSpeed = 68;
    this.waterHit = false;
    let event = null;
    const prevX = pos.x, prevZ = pos.z, prevSpeed = this.speed;

    // --- скорость
    if (this.onGround) {
      this.speed += thr * 13 * dt;
      this.speed -= this.speed * 0.28 * dt;
      if (ctl.brake || thr < 0) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 14 * dt);
    } else {
      this.speed += thr * 16 * dt;
      this.speed -= this.speed * 0.12 * dt;
      // набор высоты съедает скорость, пикирование — разгоняет
      this.speed -= Math.sin(this.pitch) * 7 * dt;
    }
    this.speed = clamp(this.speed, 0, maxSpeed);

    // --- разворот
    if (this.onGround) {
      const turnRate = clamp(this.speed / 18, 0, 1) * 0.85;
      this.heading += steer * turnRate * dt;
    } else {
      const turnRate = clamp(this.speed / 26, 0.35, 1.15) * 1.15;
      this.heading += steer * turnRate * dt;
    }

    if (this.onGround) {
      // рулёж + отрыв при разбеге с ручкой на себя
      this.pitch += (0 - this.pitch) * Math.min(dt * 6, 1);
      this.roll += (0 - this.roll) * Math.min(dt * 6, 1);
      pos.x += Math.cos(this.heading) * this.speed * dt;
      pos.z += Math.sin(this.heading) * this.speed * dt;
      if (world && world.isWater(pos.x, pos.z)) {
        pos.x = prevX; pos.z = prevZ;
        this.speed *= 0.4;
      }
      if (climbIn > 0.15 && this.speed > 10) {
        this.onGround = false;
        this.pitch = 0.24;
        pos.y = Math.max(pos.y, world ? world.groundHeight(pos.x, pos.z) : 0) + 0.15;
        event = 'takeoff';
      } else {
        pos.y = world ? world.groundHeight(pos.x, pos.z) : 0;
        const hb = world ? this._hitBuilding(pos, world.colliders) : null;
        if (hb) {
          pos.x = prevX; pos.z = prevZ;
          if (prevSpeed > 34) event = 'crash-hit';
          else { if (prevSpeed > 4) event = 'bump'; this.speed = 0; }
        }
      }
    }

    if (!this.onGround) {
      const stall = this.speed < 7;
      // Space — вверх (до +0.55), Shift — плавное снижение (до -0.2), без ручки — горизонт
      const targetPitch = stall && climbIn >= 0 ? -0.22 : climbIn > 0 ? climbIn * 0.55 : climbIn < 0 ? climbIn * 0.2 : 0;
      this.pitch += (targetPitch - this.pitch) * Math.min(dt * (stall ? 1.2 : 3.0), 1);
      this.pitch = clamp(this.pitch, -0.6, 0.75);
      const targetRoll = -steer * 0.62;
      this.roll += (targetRoll - this.roll) * Math.min(dt * 3.6, 1);

      // тяга: без газа в воздухе скорость медленно падает, но не ниже посадочной
      if (thr <= 0.05) this.speed = Math.max(this.speed - 2.2 * dt, Math.min(this.speed, 16));
      const horiz = Math.cos(this.pitch) * this.speed * dt;
      const vy = Math.sin(this.pitch) * this.speed * 1.6 + (stall ? -4 : 0);
      pos.x += Math.cos(this.heading) * horiz;
      pos.z += Math.sin(this.heading) * horiz;
      pos.y += vy * dt;
      if (pos.y > this.ceiling) { pos.y = this.ceiling; if (this.pitch > 0) this.pitch = 0; }

      // столкновение со зданиями в воздухе
      const hb = world ? this._hitBuilding(pos, world.colliders) : null;
      if (hb && !event) {
        pos.x = prevX; pos.z = prevZ;
        event = 'crash-hit';
        this.speed = 0;
      }

      // земля / вода
      if (!event) {
        const water = world && world.isWater(pos.x, pos.z);
        const surface = water ? world.waterY : (world ? world.groundHeight(pos.x, pos.z) : 0);
        if (pos.y <= surface + 0.02) {
          if (water) {
            // над водой можно лететь сколько угодно; касание воды — гибель
            if (surface >= -0.6 && pos.y <= surface + 0.02) {
              pos.y = surface;
              event = 'crash-water';
              this.speed = 0;
            }
          } else if (this.pitch < -0.42 && prevSpeed > 42) {
            pos.y = surface;
            event = 'crash-landing';
            this.speed = 0;
          } else {
            pos.y = surface;
            this.onGround = true;
            this.pitch = 0;
            this.roll = 0;
            this.speed = Math.min(this.speed, 30);
            event = 'landed';
          }
        }
      }
    }

    // границы мира
    pos.x = clamp(pos.x, -1240, 1240);
    pos.z = clamp(pos.z, -1240, 1240);

    this.group.rotation.set(-this.pitch, Math.PI / 2 - this.heading, -this.roll, 'YXZ');

    // винт и пламя
    this.prop += dt * (6 + this.speed * 0.8);
    this.propDisc.rotation.z = this.prop * 2.5;
    this.propDisc.visible = Math.sin(this.prop * 6) > -0.6;
    this.flame.visible = Math.abs(thr) > 0.1 && !this.onGround;
    if (this.flame.visible) this.flame.scale.set(1, 0.7 + Math.random() * 0.6, 1);
    this.gear.visible = this.onGround || pos.y < 8;
    return event;
  }
}
