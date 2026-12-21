// extra.js — вертолёты (полиция / армия), катера и гидроциклы
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

let sharedMats = null;
function mats() {
  if (sharedMats) return sharedMats;
  sharedMats = {
    white: new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.35, metalness: 0.35 }),
    navy: new THREE.MeshStandardMaterial({ color: 0x16243c, roughness: 0.4, metalness: 0.45 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x4d5a34, roughness: 0.7, metalness: 0.3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.6, metalness: 0.4 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b1420, roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.85 }),
    blue: new THREE.MeshBasicMaterial({ color: 0x2f7bff, toneMapped: false }),
    red: new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }),
    cyan: new THREE.MeshStandardMaterial({ color: 0x22c8e8, roughness: 0.3, metalness: 0.4 }),
    magenta: new THREE.MeshStandardMaterial({ color: 0xff3f9a, roughness: 0.3, metalness: 0.4 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xffcf4a, roughness: 0.35, metalness: 0.3 }),
    wood: new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.8, metalness: 0.02 }),
  };
  return sharedMats;
}

function add(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

// видимая фигура водителя на водном транспорте (сидит на сиденье, смотрит вперёд +Z)
function makeRider(parent, hipY, seatZ) {
  const M = mats();
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9a67c, roughness: 0.7, metalness: 0.02 });
  const jacket = new THREE.MeshStandardMaterial({ color: 0x1f6f8b, roughness: 0.65, metalness: 0.08 });
  const vest = new THREE.MeshStandardMaterial({ color: 0xff7a2a, roughness: 0.6, metalness: 0.05, emissive: 0x3a1600, emissiveIntensity: 0.4 });
  const pants = new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.8, metalness: 0.05 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.85, metalness: 0.02 });
  const r = new THREE.Group();
  r.name = 'rider';
  // бёдра и торс с наклоном вперёд
  add(r, new THREE.BoxGeometry(0.42, 0.22, 0.34), pants, 0, hipY + 0.05, seatZ);
  add(r, new THREE.BoxGeometry(0.48, 0.56, 0.28), jacket, 0, hipY + 0.4, seatZ, 0.12, 0, 0);
  add(r, new THREE.BoxGeometry(0.4, 0.36, 0.06), vest, 0, hipY + 0.42, seatZ + 0.16, 0.12, 0, 0);
  // голова, волосы, глаза
  add(r, new THREE.SphereGeometry(0.155, 14, 10), skin, 0, hipY + 0.82, seatZ + 0.05);
  add(r, new THREE.SphereGeometry(0.16, 14, 10), hair, 0, hipY + 0.865, seatZ + 0.01).scale.set(1, 0.7, 1);
  add(r, new THREE.BoxGeometry(0.05, 0.03, 0.03), hair, -0.055, hipY + 0.83, seatZ + 0.195);
  add(r, new THREE.BoxGeometry(0.05, 0.03, 0.03), hair, 0.055, hipY + 0.83, seatZ + 0.195);
  // руки вытянуты к рулю
  for (const s of [-1, 1]) {
    add(r, new THREE.BoxGeometry(0.13, 0.13, 0.46), jacket, s * 0.29, hipY + 0.44, seatZ + 0.2, -0.45, 0, 0);
    add(r, new THREE.SphereGeometry(0.065, 8, 6), skin, s * 0.29, hipY + 0.32, seatZ + 0.42);
    // ноги вперёд
    add(r, new THREE.BoxGeometry(0.17, 0.17, 0.5), pants, s * 0.13, hipY + 0.03, seatZ + 0.28);
    add(r, new THREE.BoxGeometry(0.15, 0.36, 0.15), pants, s * 0.13, hipY - 0.17, seatZ + 0.5, 0.25, 0, 0);
    add(r, new THREE.BoxGeometry(0.16, 0.1, 0.26), M.dark, s * 0.13, hipY - 0.35, seatZ + 0.56);
  }
  r.visible = false;
  parent.add(r);
  return r;
}

// ---------------------------------------------------------------- helicopter

export class Heli {
  constructor(scene, x, z, tier = 'police', altitude = 26) {
    const M = mats();
    this.kind = 'heli';
    this.scene = scene;
    this.tier = tier; // 'police' | 'army'
    this.hp = tier === 'army' ? 420 : 260;
    this.heading = 0;
    this.alt = altitude;
    this.angle = Math.random() * TAU;
    this.orbitDir = Math.random() > 0.5 ? 1 : -1;
    this.fireTimer = 2.2;
    this.rotor = 0;
    this.dead = false;
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';

    const bodyMat = tier === 'army' ? M.olive : M.navy;
    const stripeMat = tier === 'army' ? M.olive : M.white;
    // фюзеляж (вперёд +Z)
    add(this.group, new THREE.SphereGeometry(1.35, 16, 12), bodyMat, 0, 0, 0).scale.set(1, 0.92, 1.65);
    add(this.group, new THREE.ConeGeometry(1.1, 2.2, 14), bodyMat, 0, -0.05, 1.9, Math.PI / 2, 0, 0);
    // кабина
    add(this.group, new THREE.SphereGeometry(0.95, 12, 10), M.glass, 0, 0.28, 1.0).scale.set(0.95, 0.8, 1.15);
    // хвостовая балка
    add(this.group, new THREE.CylinderGeometry(0.28, 0.5, 5.2, 10), bodyMat, 0, 0.25, -4.2, Math.PI / 2, 0, 0);
    add(this.group, new THREE.BoxGeometry(0.14, 1.5, 1.0), stripeMat, 0, 0.9, -6.6);
    this.tailRotor = add(this.group, new THREE.BoxGeometry(0.08, 1.9, 0.16), M.dark, 0.28, 0.75, -6.75);
    // полозья
    for (const sx of [-1.15, 1.15]) {
      add(this.group, new THREE.CylinderGeometry(0.08, 0.08, 3.8, 8), M.dark, sx, -1.55, 0, Math.PI / 2, 0, 0);
      add(this.group, new THREE.BoxGeometry(0.09, 1.0, 0.09), M.dark, sx, -1.1, 1.1);
      add(this.group, new THREE.BoxGeometry(0.09, 1.0, 0.09), M.dark, sx, -1.1, -1.1);
    }
    // огни
    add(this.group, new THREE.SphereGeometry(0.16, 8, 6), tier === 'army' ? M.red : M.blue, 0, 0.2, 3.05);
    add(this.group, new THREE.BoxGeometry(1.7, 0.16, 0.3), tier === 'army' ? M.red : (Math.random() > 0.5 ? M.blue : M.red), 0, 1.25, 0.2);
    // вооружение
    if (tier === 'army') {
      add(this.group, new THREE.BoxGeometry(0.42, 0.42, 1.9), M.dark, -1.15, -0.55, 0.9);
      add(this.group, new THREE.BoxGeometry(0.42, 0.42, 1.9), M.dark, 1.15, -0.55, 0.9);
      add(this.group, new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), M.dark, 0, -0.95, 2.1, Math.PI / 2, 0, 0);
    } else {
      // прожектор: фейковый аддитивный конус (без реального SpotLight — он менял число источников и вызывал перекомпиляцию шейдеров)
      const coneGeo = new THREE.ConeGeometry(4.6, 28, 14, 1, true);
      coneGeo.translate(0, -14, 0);
      const coneMat = new THREE.MeshBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
      this.searchCone = new THREE.Mesh(coneGeo, coneMat);
      this.searchCone.position.set(0, -1.0, 2.4);
      this.searchCone.rotation.x = -0.3;
      this.group.add(this.searchCone);
    }
    // винт
    this.rotorGroup = new THREE.Group();
    this.rotorGroup.position.set(0, 1.55, 0);
    add(this.rotorGroup, new THREE.CylinderGeometry(0.12, 0.12, 0.4, 8), M.dark, 0, -0.1, 0);
    add(this.rotorGroup, new THREE.BoxGeometry(12.5, 0.08, 0.34), M.dark, 0, 0, 0);
    add(this.rotorGroup, new THREE.BoxGeometry(0.34, 0.08, 12.5), M.dark, 0, 0, 0);
    this.group.add(this.rotorGroup);

    this.group.position.set(x, altitude, z);
    this.group.rotation.y = Math.PI / 2 - this.heading;
    scene.add(this.group);
  }

  get position() { return this.group.position; }

  update(dt, targetPos, world) {
    if (this.dead) return null;
    if (this.crashing) {
      this.fallV = (this.fallV || -2) - 22 * dt;
      const pos = this.group.position;
      pos.x += this.driftX * dt;
      pos.z += this.driftZ * dt;
      pos.y += this.fallV * dt;
      this.group.rotation.z += (this.spinZ || 2) * dt;
      this.group.rotation.x += (this.spinX || 1.1) * dt;
      this.rotor += dt * 9;
      this.rotorGroup.rotation.y = this.rotor;
      const gy = world && world.groundHeight ? world.groundHeight(pos.x, pos.z) : 0;
      if (pos.y <= gy + 1.2) {
        pos.y = gy + 1.2;
        this.dead = true;
        return { crashed: true, pos: pos.clone() };
      }
      return null;
    }
    this.rotor += dt * 34;
    this.rotorGroup.rotation.y = this.rotor;
    this.tailRotor.rotation.x = this.rotor * 1.4;
    const pos = this.group.position;
    const dx = targetPos.x - pos.x, dz = targetPos.z - pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;

    // держим дистанцию и кружим вокруг игрока
    const wantR = this.tier === 'army' ? 22 : 26;
    const a = Math.atan2(dz, dx);
    const tangent = a + this.orbitDir * Math.PI / 2;
    const radial = (dist - wantR) / Math.max(wantR, 1);
    const vx = Math.cos(tangent) * 12 + Math.cos(a) * radial * 14;
    const vz = Math.sin(tangent) * 12 + Math.sin(a) * radial * 14;
    pos.x += vx * dt;
    pos.z += vz * dt;
    const wantY = this.alt + Math.sin(this.rotor * 0.02) * 1.2;
    pos.y += (wantY - pos.y) * Math.min(dt * 1.5, 1);
    // не врезаемся в высотки: поднимаемся выше крыши, если она под нами
    if (world && world.colliders) {
      for (const c of world.colliders) {
        const top = c.top ?? 60;
        if (pos.x > c.minX - 5 && pos.x < c.maxX + 5 && pos.z > c.minZ - 5 && pos.z < c.maxZ + 5) {
          if (pos.y < top + 3.4) pos.y += (top + 3.4 - pos.y) * Math.min(dt * 5, 1);
        }
      }
      pos.x = clamp(pos.x, -1200, 1200);
      pos.z = clamp(pos.z, -1200, 1200);
    }

    const look = Math.atan2(dz, dx);
    this.heading = look;
    this.group.rotation.set(-0.14, Math.PI / 2 - this.heading, Math.sin(this.rotor * 0.05) * 0.04, 'YXZ');

    this.fireTimer -= dt;
    if (dist < 46 && this.fireTimer <= 0) {
      this.fireTimer = this.tier === 'army' ? 0.9 + Math.random() * 0.5 : 1.6 + Math.random() * 0.9;
      return { shoot: true, dist, tier: this.tier };
    }
    return null;
  }

  hit(dmg) {
    this.hp -= dmg;
    return this.hp <= 0;
  }
}

// ---------------------------------------------------------------- boats

function waterBounce(world) {
  return world && typeof world.waterY === 'number' ? world.waterY : -0.55;
}

export class Boat {
  constructor(scene, x, z, heading = 0, style = 0) {
    const M = mats();
    this.kind = 'boat';
    this.type = 'boat';
    this.scene = scene;
    this.heading = heading;
    this.speed = 0;
    this.steer = 0;
    this.driver = null;
    this.isPolice = false;
    this.maxHealth = 180;
    this.health = this.maxHealth;
    this.wrecked = false;
    this.burning = 0;
    this.t = Math.random() * 10;
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';

    const hullMat = style === 0 ? M.white : style === 1 ? M.cyan : style === 2 ? M.magenta : M.yellow;
    // корпус (вперёд +Z)
    add(this.group, new THREE.BoxGeometry(2.5, 0.8, 6.2), hullMat, 0, 0.42, 0);
    add(this.group, new THREE.ConeGeometry(1.25, 2.2, 4), hullMat, 0, 0.42, 4.1, 0, Math.PI / 4, 0).scale.set(1, 0.5, 1);
    add(this.group, new THREE.BoxGeometry(2.56, 0.22, 6.26), M.navy, 0, 0.08, 0);
    add(this.group, new THREE.BoxGeometry(2.2, 0.1, 5.4), M.wood, 0, 0.86, -0.2);
    // консоль и стекло
    add(this.group, new THREE.BoxGeometry(1.8, 0.9, 1.1), M.white, 0, 1.35, 1.35);
    add(this.group, new THREE.BoxGeometry(1.7, 0.55, 0.1), M.glass, 0, 1.95, 1.85, -0.35, 0, 0);
    add(this.group, new THREE.TorusGeometry(0.22, 0.045, 6, 12), M.dark, 0, 1.92, 1.05, Math.PI / 2, 0, 0);
    // сиденья
    add(this.group, new THREE.BoxGeometry(1.7, 0.42, 0.5), M.dark, 0, 1.12, -0.5);
    add(this.group, new THREE.BoxGeometry(1.8, 0.6, 0.3), M.dark, 0, 1.35, -0.95);
    add(this.group, new THREE.BoxGeometry(1.7, 0.42, 0.5), M.dark, 0, 1.12, -2.0);
    // мотор
    add(this.group, new THREE.BoxGeometry(0.7, 0.9, 0.6), M.dark, 0, 0.55, -3.35);
    add(this.group, new THREE.CylinderGeometry(0.12, 0.12, 1.0, 8), M.dark, 0, -0.05, -3.5);
    // огни
    add(this.group, new THREE.SphereGeometry(0.11, 6, 5), M.cyan, 0, 1.0, 4.7);
    this.rider = makeRider(this.group, 1.18, -0.5);

    this.group.position.set(x, waterBounce(null), z);
    this.group.rotation.y = Math.PI / 2 - heading;
    scene.add(this.group);
  }

  get position() { return this.group.position; }

  update(dt, ctl, world) {
    const throttle = ctl.throttle || 0;
    const steerIn = ctl.steer || 0;
    const brake = ctl.brake || false;
    const maxSpeed = 30;
    this.t += dt;
    if (this.wrecked) { this.speed *= Math.max(0, 1 - dt * 2.5); }
    this.speed += throttle * 13 * dt;
    this.speed -= this.speed * 0.42 * dt;
    if (brake) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 18 * dt);
    this.speed = clamp(this.speed, -9, maxSpeed);

    const sf = clamp(Math.abs(this.speed) / 7, 0, 1);
    const targetSteer = steerIn * 1.15 * sf * Math.sign(this.speed || 1);
    this.steer += (targetSteer - this.steer) * Math.min(dt * 5, 1);
    this.heading += this.steer * dt;

    const fwd = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const pos = this.group.position;
    const nx = pos.x + fwd.x * this.speed * dt;
    const nz = pos.z + fwd.z * this.speed * dt;
    if (!world || world.isWater(nx, nz, pos.y)) {
      pos.x = nx; pos.z = nz;
    } else if (world.isWater(nx, pos.z, pos.y)) {
      pos.x = nx; this.speed *= 1 - dt * 2.2;
    } else if (world.isWater(pos.x, nz, pos.y)) {
      pos.z = nz; this.speed *= 1 - dt * 2.2;
    } else {
      this.speed *= 1 - dt * 6;
    }
    pos.x = clamp(pos.x, -1150, 1150);
    pos.z = clamp(pos.z, -1150, 1150);
    const wy = waterBounce(world);
    pos.y = wy + Math.sin(this.t * 2.2) * 0.07 + 0.12;
    this.group.rotation.set(Math.sin(this.t * 1.9) * 0.025, Math.PI / 2 - this.heading, -this.steer * 0.16 * sf, 'YXZ');
    if (this.rider) this.rider.visible = this.driver === 'player' && !this.wrecked;
  }
}

// ---------------------------------------------------------------- police boat
// Полицейский катер: мигалки, экипаж, причаливает к берегу и высаживает копов.
export class PoliceBoat extends Boat {
  constructor(scene, x, z, heading = 0) {
    super(scene, x, z, heading, 1);
    const M = mats();
    this.kind = 'policeboat';
    this.isPolice = true;
    this.maxHealth = 260;
    this.health = 260;
    this.crew = 2;
    this.landing = null;
    this.t = Math.random() * 10;
    // полицейская ливрея
    add(this.group, new THREE.BoxGeometry(2.58, 0.34, 5.2), M.navy, 0, 0.62, -0.2);
    add(this.group, new THREE.BoxGeometry(2.6, 0.16, 6.24), M.blue, 0, 0.28, 0);
    // мигалки на рубке
    this.beaconB = add(this.group, new THREE.BoxGeometry(0.34, 0.26, 0.34), M.blue, -0.45, 2.34, 1.35);
    this.beaconR = add(this.group, new THREE.BoxGeometry(0.34, 0.26, 0.34), M.red, 0.45, 2.34, 1.35);
    // маячок без реального PointLight (чтобы не менять число источников света в сцене на ходу)
    this.beaconLight = null;
    // проблесковый маячок на носу
    add(this.group, new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), M.dark, 0, 1.25, 3.2);
    this.noseBeacon = add(this.group, new THREE.SphereGeometry(0.14, 8, 6), M.blue, 0, 2.42, 3.2);
    scene.add(this.group);
  }

  update(dt, ctl, world) {
    super.update(dt, ctl, world);
    const blink = Math.sin(this.t * 9) > 0;
    this.beaconB.visible = blink;
    this.beaconR.visible = !blink;
    this.noseBeacon.visible = blink;
    this.noseBeacon.scale.setScalar(blink ? 1.25 + Math.abs(Math.sin(this.t * 9)) * 0.35 : 1);
  }
}

export class Jetski {
  constructor(scene, x, z, heading = 0, color = 0xff3f9a) {
    const M = mats();
    this.kind = 'jetski';
    this.type = 'jetski';
    this.scene = scene;
    this.heading = heading;
    this.speed = 0;
    this.steer = 0;
    this.driver = null;
    this.isPolice = false;
    this.t = Math.random() * 10;
    this.group = new THREE.Group();
    this.group.rotation.order = 'YXZ';
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.35 });

    add(this.group, new THREE.BoxGeometry(1.15, 0.5, 2.9), bodyMat, 0, 0.25, 0);
    add(this.group, new THREE.ConeGeometry(0.6, 1.2, 4), bodyMat, 0, 0.25, 2.0, 0, Math.PI / 4, 0).scale.set(1, 0.5, 1);
    add(this.group, new THREE.BoxGeometry(0.7, 0.2, 1.5), M.dark, 0, 0.56, -0.5);
    add(this.group, new THREE.BoxGeometry(0.35, 0.45, 0.4), bodyMat, 0, 0.8, 0.55);
    add(this.group, new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), M.dark, 0, 1.12, 0.62, 0, 0, Math.PI / 2);
    add(this.group, new THREE.BoxGeometry(1.0, 0.08, 0.2), M.dark, 0, 0.12, -1.45);
    add(this.group, new THREE.SphereGeometry(0.09, 6, 5), M.cyan, 0, 0.55, 1.75);
    this.rider = makeRider(this.group, 0.62, -0.5);

    this.group.position.set(x, waterBounce(null), z);
    this.group.rotation.y = Math.PI / 2 - heading;
    scene.add(this.group);
  }

  get position() { return this.group.position; }

  update(dt, ctl, world) {
    const throttle = ctl.throttle || 0;
    const steerIn = ctl.steer || 0;
    const brake = ctl.brake || false;
    const maxSpeed = 34;
    this.t += dt;
    this.speed += throttle * 19 * dt;
    this.speed -= this.speed * 0.5 * dt;
    if (brake) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 22 * dt);
    this.speed = clamp(this.speed, -7, maxSpeed);

    const sf = clamp(Math.abs(this.speed) / 6, 0, 1);
    const targetSteer = steerIn * 1.9 * sf * Math.sign(this.speed || 1);
    this.steer += (targetSteer - this.steer) * Math.min(dt * 7, 1);
    this.heading += this.steer * dt;

    const fwd = { x: Math.cos(this.heading), z: Math.sin(this.heading) };
    const pos = this.group.position;
    const nx = pos.x + fwd.x * this.speed * dt;
    const nz = pos.z + fwd.z * this.speed * dt;
    if (!world || world.isWater(nx, nz, pos.y)) {
      pos.x = nx; pos.z = nz;
    } else if (world.isWater(nx, pos.z, pos.y)) {
      pos.x = nx; this.speed *= 1 - dt * 3;
    } else if (world.isWater(pos.x, nz, pos.y)) {
      pos.z = nz; this.speed *= 1 - dt * 3;
    } else {
      this.speed *= 1 - dt * 7;
    }
    pos.x = clamp(pos.x, -1150, 1150);
    pos.z = clamp(pos.z, -1150, 1150);
    const wy = waterBounce(world);
    pos.y = wy + Math.sin(this.t * 3.0) * 0.09 + 0.08;
    this.group.rotation.set(Math.sin(this.t * 2.4) * 0.035, Math.PI / 2 - this.heading, -this.steer * 0.34 * sf, 'YXZ');
    if (this.rider) this.rider.visible = this.driver === 'player' && !this.wrecked;
  }
}
