// dog.js — «Шурик»: такса-компаньон в очках и золотой цепочке
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
};

const coatMat = new THREE.MeshStandardMaterial({ color: 0x6e3f1d, roughness: 0.82, metalness: 0.02 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x3c2414, roughness: 0.85, metalness: 0.02 });
const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x9a6030, roughness: 0.8, metalness: 0.02 });
const noseMat = new THREE.MeshStandardMaterial({ color: 0x14100d, roughness: 0.35, metalness: 0.1 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a92a, roughness: 0.25, metalness: 0.95 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.08, metalness: 0.9 });
const lensMat = new THREE.MeshStandardMaterial({ color: 0x1b1408, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.78 });
const tongueMat = new THREE.MeshStandardMaterial({ color: 0xe56a7a, roughness: 0.6 });

function part(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export class Dog {
  constructor(scene, x, z) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(x, 0, z);
    this.group.rotation.order = 'YXZ';

    // body — длинное таксячье туловище вдоль +Z
    const body = part(new THREE.CapsuleGeometry(0.17, 0.62, 6, 14), coatMat, 0, 0.44, 0);
    body.rotation.x = Math.PI / 2;
    body.scale.set(1, 1, 0.92);
    this.group.add(body);

    const chest = part(new THREE.SphereGeometry(0.2, 14, 12), coatMat, 0, 0.46, 0.3);
    this.group.add(chest);

    // neck + head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.6, 0.42);
    const skull = part(new THREE.SphereGeometry(0.16, 16, 14), coatMat, 0, 0.06, 0.08);
    skull.scale.set(1, 0.95, 1.12);
    this.head.add(skull);
    const muzzle = part(new THREE.BoxGeometry(0.13, 0.11, 0.2), muzzleMat, 0, 0.0, 0.26);
    this.head.add(muzzle);
    this.head.add(part(new THREE.SphereGeometry(0.037, 10, 8), noseMat, 0, 0.025, 0.37));
    // рот + язык
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.045, 0.16);
    this.jaw.add(part(new THREE.BoxGeometry(0.1, 0.035, 0.15), darkMat, 0, -0.02, 0.07));
    const tongue = part(new THREE.BoxGeometry(0.06, 0.022, 0.13), tongueMat, 0, -0.03, 0.14);
    tongue.rotation.x = 0.25;
    this.jaw.add(tongue);
    this.head.add(this.jaw);

    // уши — длинные висячие
    const earGeo = new THREE.BoxGeometry(0.055, 0.2, 0.13);
    this.earL = part(earGeo, darkMat, -0.165, 0.09, 0.05);
    this.earR = part(earGeo, darkMat, 0.165, 0.09, 0.05);
    this.earL.rotation.z = 0.22; this.earR.rotation.z = -0.22;
    this.head.add(this.earL, this.earR);

    // очки в золотой оправе (как на постере)
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.12, 0.2);
    for (const sx of [-1, 1]) {
      const rim = part(new THREE.BoxGeometry(0.095, 0.07, 0.02), goldMat, sx * 0.07, 0, 0);
      const lens = part(new THREE.BoxGeometry(0.075, 0.05, 0.022), lensMat, sx * 0.07, 0, 0.002);
      glasses.add(rim, lens);
    }
    glasses.add(part(new THREE.BoxGeometry(0.05, 0.018, 0.02), goldMat, 0, 0.012, 0));
    for (const sx of [-1, 1]) {
      const arm = part(new THREE.BoxGeometry(0.015, 0.015, 0.16), goldMat, sx * 0.155, 0.012, -0.09);
      glasses.add(arm);
    }
    this.head.add(glasses);
    this.glasses = glasses;

    // золотая цепочка на шее
    const chain = part(new THREE.TorusGeometry(0.185, 0.022, 8, 20), goldMat, 0, 0.51, 0.34);
    chain.rotation.x = Math.PI / 2 - 0.35;
    this.group.add(chain);
    const medallion = part(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 12), goldMat, 0, 0.4, 0.52);
    medallion.rotation.x = Math.PI / 2;
    this.group.add(medallion);

    this.group.add(this.head);

    // лапы — 4 группы с поворотом для анимации бега
    const legGeo = new THREE.CapsuleGeometry(0.055, 0.16, 4, 10);
    const pawGeo = new THREE.SphereGeometry(0.065, 10, 8);
    const mkLeg = (x, z) => {
      const g = new THREE.Group();
      g.position.set(x, 0.33, z);
      const leg = part(legGeo, coatMat, 0, -0.11, 0);
      const paw = part(pawGeo, darkMat, 0, -0.24, 0.02);
      paw.scale.set(1, 0.7, 1.25);
      g.add(leg, paw);
      this.group.add(g);
      return g;
    };
    this.legFL = mkLeg(-0.13, 0.32);
    this.legFR = mkLeg(0.13, 0.32);
    this.legBL = mkLeg(-0.13, -0.3);
    this.legBR = mkLeg(0.13, -0.3);

    // хвост
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.52, -0.42);
    const tailMesh = part(new THREE.CapsuleGeometry(0.035, 0.24, 4, 8), coatMat, 0, 0.1, -0.04);
    tailMesh.rotation.x = -0.5;
    this.tail.add(tailMesh);
    this.group.add(this.tail);

    scene.add(this.group);

    this.heading = 0;
    this.phase = 0;
    this.mode = 'follow'; // follow | attack | dance | stay
    this.danceT = 0;
    this.biteCooldown = 0;
    this.speed = 0;
    this.target = null;
    this.standTimer = 0;
  }

  get position() { return this.group.position; }

  teleportNear(pos) {
    this.group.position.set(pos.x + 2.4, 0, pos.z + 1.6);
  }

  startDance(seconds = 8) {
    this.mode = 'dance';
    this.danceT = seconds;
    this.standTimer = 0;
  }

  stopDance() {
    if (this.mode === 'dance') this.mode = 'follow';
    this.group.rotation.x = 0;
    this.group.rotation.z = 0;
    this.group.position.y = 0;
  }

  /**
   * ctl: { playerPos, moveTarget, attackTarget, playerSpeed }
   * returns { bite: target } when the dog lands a bite this frame
   */
  update(dt, world, ctl) {
    const g = this.group;
    this.biteCooldown = Math.max(0, this.biteCooldown - dt);
    let moveDir = null;
    let moveSpeed = 0;
    let result = null;

    if (this.mode === 'dance') {
      this.danceT -= dt;
      this.standTimer = Math.min(1, this.standTimer + dt * 4);
      // встаёт на задние лапы, прыгает и крутится
      const t = this.time = (this.time || 0) + dt;
      const ground = world ? world.groundHeight(g.position.x, g.position.z) : 0;
      // наклон назад вокруг точки на земле; поднимаем таз на высоту задних лап,
      // иначе они уходят под асфальт. Плюс подскок — но никогда ниже земли.
      const hop = Math.abs(Math.sin(t * 9)) * 0.2 * this.standTimer;
      g.rotation.x = -1.02 * this.standTimer;
      g.position.y = ground + 0.31 * this.standTimer + hop;
      g.rotation.z = Math.sin(t * 9) * 0.16;
      this.heading += dt * 2.2;
      g.rotation.y = this.heading;
      // лапки «танцуют»
      const w = Math.sin(t * 9);
      this.legFL.rotation.x = -0.9 + w * 0.7;
      this.legFR.rotation.x = -0.9 - w * 0.7;
      this.legBL.rotation.x = w * 0.25;
      this.legBR.rotation.x = -w * 0.25;
      this.head.rotation.z = Math.sin(t * 9) * 0.22;
      this.tail.rotation.z = Math.sin(t * 14) * 0.7;
      this.head.rotation.x = 0.15;
      if (this.danceT <= 0) this.stopDance();
      return result;
    }

    if (this.mode === 'attack' && ctl.attackTarget) {
      const tp = ctl.attackTarget;
      if (tp.dead) {
        this.mode = 'follow';
      } else {
        const dx = tp.x - g.position.x;
        const dz = tp.z - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.15) {
          moveDir = { x: dx / d, z: dz / d };
          moveSpeed = 8.8;
        } else if (this.biteCooldown <= 0) {
          this.biteCooldown = 0.75;
          this.jaw.rotation.x = 0.5;
          result = { bite: tp };
        }
        this.heading = Math.atan2(dx, dz);
      }
    }

    if (this.mode === 'follow' || (this.mode === 'attack' && !ctl.attackTarget)) {
      const p = ctl.playerPos;
      const dx = p.x - g.position.x;
      const dz = p.z - g.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 2.9) {
        const sp = d > 14 ? 9.4 : d > 6 ? 6.4 : 3.6;
        // цель — чуть позади/сбоку игрока, чтобы такса не толкалась под ногами
        const ang = Math.atan2(dx, dz) + 0.35;
        const tx = p.x - Math.sin(ang) * 2.1;
        const tz = p.z - Math.cos(ang) * 2.1;
        const ddx = tx - g.position.x;
        const ddz = tz - g.position.z;
        const dd = Math.hypot(ddx, ddz) || 1;
        moveDir = { x: ddx / dd, z: ddz / dd };
        moveSpeed = sp;
        this.heading = Math.atan2(moveDir.x, moveDir.z);
      } else {
        // сидит рядом и смотрит на игрока
        const look = Math.atan2(dx, dz);
        this.heading = lerpAngle(this.heading, look, Math.min(dt * 4, 1));
      }
    }

    if (moveDir) {
      g.position.x += moveDir.x * moveSpeed * dt;
      g.position.z += moveDir.z * moveSpeed * dt;
      const half = ctl.half || 405;
      g.position.x = clamp(g.position.x, -half + 6, half - 6);
      g.position.z = clamp(g.position.z, -half + 6, half - 6);
      this.speed = moveSpeed;
      this.phase += dt * (4 + moveSpeed * 1.7);
      const sw = Math.sin(this.phase) * 0.85;
      this.legFL.rotation.x = sw;
      this.legBR.rotation.x = sw;
      this.legFR.rotation.x = -sw;
      this.legBL.rotation.x = -sw;
      this.baseY = Math.abs(Math.sin(this.phase)) * 0.06;
      g.position.y = this.baseY;
      g.rotation.x = 0; g.rotation.z = 0;
      this.tail.rotation.z = Math.sin(this.phase * 1.6) * 0.55;
      this.head.rotation.x = 0.05 + Math.sin(this.phase * 2) * 0.05;
      this.jaw.rotation.x = 0.18 + Math.sin(this.phase * 2) * 0.12;
    } else {
      this.speed = 0;
      this.legFL.rotation.x *= 0.8; this.legFR.rotation.x *= 0.8;
      this.legBL.rotation.x *= 0.8; this.legBR.rotation.x *= 0.8;
      // сидит: зад опущен — наклоняем всё тело, хвост метёт
      this.baseY = lerp(this.baseY || 0, 0, Math.min(dt * 8, 1));
      g.position.y = this.baseY;
      g.rotation.x = lerp(g.rotation.x, 0, Math.min(dt * 8, 1));
      g.rotation.z = 0;
      this.phase += dt * 2;
      this.tail.rotation.z = Math.sin(this.phase * 4) * 0.75;
      this.head.rotation.x = Math.sin(this.phase * 0.7) * 0.04;
      this.jaw.rotation.x = 0.12 + Math.sin(this.phase * 1.4) * 0.06;
      // лёгкое дыхание
      this.head.position.y = 0.6 + Math.sin(this.phase * 1.2) * 0.008;
    }

    g.rotation.y = this.heading;
    const ground = world ? world.groundHeight(g.position.x, g.position.z) : 0;
    if (this.mode !== 'dance') g.position.y = (this.baseY || 0) + ground;
    if (this.jaw.rotation.x > 0.25) this.jaw.rotation.x *= 0.9;
    return result;
  }
}
