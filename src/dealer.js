// dealer.js — чёрные фургоны «НЕ DRUGS», закладки, эффекты и доставка по телеграму
import * as THREE from 'three';

const TAU = Math.PI * 2;

function label(text, w = 3.4, h = 0.62) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 88;
  const x = c.getContext('2d');
  x.fillStyle = '#12130f'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#f2d24a'; x.font = 'bold 48px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, toneMapped: false }));
  return m;
}

function makeVan(scene, x, z) {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x101114, roughness: 0.86, metalness: 0.12 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.2, metalness: 0.5 });
  const tire = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.95 });
  const box = (w, h, d, xx, yy, zz, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(xx, yy, zz); m.castShadow = true; g.add(m); return m;
  };
  box(2.3, 1.9, 5.4, 0, 1.25, 0, dark);
  box(2.36, 0.5, 2.0, 0, 2.25, 1.55, dark);
  box(2.1, 0.7, 0.06, 0, 1.75, 2.72, glass);
  for (const sx of [-1, 1]) {
    const s = label('НЕ DRUGS · 228', 4.2, 0.72);
    s.position.set(sx * 1.18, 1.45, 0);
    s.rotation.y = sx * Math.PI / 2;
    g.add(s);
    for (const sz of [-1.7, 1.7]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12), tire);
      w.rotation.z = Math.PI / 2;
      w.position.set(sx * 1.15, 0.44, sz);
      g.add(w);
    }
  }
  // курьер
  const man = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc08a60, roughness: 0.75 });
  const clot = new THREE.MeshStandardMaterial({ color: 0x24262c, roughness: 0.85 });
  const mb = (w, h, d, xx, yy, zz, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(xx, yy, zz); man.add(m);
  };
  mb(0.46, 0.68, 0.28, 0, 1.2, 0, clot);
  mb(0.28, 0.28, 0.28, 0, 1.7, 0, skin);
  for (const s of [-1, 1]) mb(0.14, 0.6, 0.16, s * 0.14, 0.32, 0, clot);
  man.position.set(0, 0, 0);
  man.visible = false;
  g.add(man);
  g.position.set(x, 0, z);
  scene.add(g);
  return { group: g, man };
}

export class DealerSystem {
  constructor(game) {
    this.game = game;
    this.vans = [];
    this.packages = [];
    this.dropCd = 0;
    this.npcTimer = 25;
  }

  npcOrder() {
    const g = this.game;
    const peds = (g.peds || []).filter(p => !p.dead && !p._noGore && !p.inVehicle);
    if (!peds.length || this.vans.length > 2) return;
    const ped = peds[Math.floor(Math.random() * peds.length)];
    const a = Math.random() * TAU;
    const drop = { x: ped.position.x + Math.cos(a) * (14 + Math.random() * 16), z: ped.position.z + Math.sin(a) * (14 + Math.random() * 16) };
    drop.x = Math.max(-1230, Math.min(1230, drop.x));
    drop.z = Math.max(-1230, Math.min(1230, drop.z));
    drop.y = g.world.groundHeight(drop.x, drop.z);
    const startA = a + Math.PI * (0.7 + Math.random() * 0.5);
    const van = makeVan(g.scene, drop.x + Math.cos(startA) * 55, drop.z + Math.sin(startA) * 55);
    van.phase = 'drive'; van.target = drop; van.t = 0; van.speed = 12; van.forNpc = ped;
    this.vans.push(van);
  }

  orderStash(kind = 'MET', price = 450) {
    const g = this.game;
    if (this.dropCd > 0) return { ok: false, msg: 'Курьер уже в пути — жди' };
    const p = g.player.position;
    const a = Math.random() * TAU;
    const drop = { x: p.x + Math.cos(a) * (18 + Math.random() * 18), z: p.z + Math.sin(a) * (18 + Math.random() * 18) };
    drop.x = Math.max(-1230, Math.min(1230, drop.x));
    drop.z = Math.max(-1230, Math.min(1230, drop.z));
    drop.y = g.world.groundHeight(drop.x, drop.z);
    const startA = a + Math.PI * (0.7 + Math.random() * 0.5);
    const start = { x: drop.x + Math.cos(startA) * 60, z: drop.z + Math.sin(startA) * 60 };
    const van = makeVan(g.scene, start.x, start.z);
    van.phase = 'drive';
    van.target = drop;
    van.t = 0;
    van.speed = 12 + Math.random() * 3;
    this.vans.push(van);
    this.dropCd = 12;
    g.waypoint = { x: drop.x, z: drop.z };
    return { ok: true, drop, msg: `Курьер выехал.метка на карте · ${price} TC` };
  }

  _drop(van) {
    const g = this.game;
    const d = van.target;
    const grp = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0xe8dfc0, roughness: 0.7, emissive: 0x3a3418, emissiveIntensity: 0.4 });
    const pkg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.32), mat);
    pkg.position.y = 0.16;
    grp.add(pkg);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.5, 24), new THREE.MeshBasicMaterial({ color: 0xffd15c, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.05;
    grp.add(glow);
    grp.position.set(d.x, d.y, d.z);
    g.scene.add(grp);
    this.packages.push({ group: grp, x: d.x, z: d.z, t: 0, glow, npc: van.forNpc || null });
    van.phase = 'leave';
    van.leaveT = 0;
    van.man.visible = true;
    van.man.position.set(0, 0, 0);
    if (!van.forNpc) g.hud.notify('Закладка доставлена! Метка на карте — иди забирать');
  }

  _pickup(pkg) {
    const g = this.game;
    g.scene.remove(pkg.group);
    g.player.health = Math.min(g.player.maxHealth || 100, g.player.health + 30);
    g.player.armor = Math.min(100, (g.player.armor || 0) + 25);
    g.drugBoost = Math.max(g.drugBoost || 0, 32);
    g.audio.cash?.();
    g.hud.notify('Закладка взята: +30 HP, +25 брони, эффект 32 сек (скорость и точность)');
    if (g.waypoint && Math.hypot(g.waypoint.x - pkg.x, g.waypoint.z - pkg.z) < 3) g.waypoint = null;
  }

  update(dt) {
    this.dropCd = Math.max(0, this.dropCd - dt);
    this.npcTimer -= dt;
    if (this.npcTimer <= 0) { this.npcTimer = 45 + Math.random() * 50; this.npcOrder(); }
    const g = this.game;
    const p = g.player.position;
    for (let i = this.vans.length - 1; i >= 0; i--) {
      const v = this.vans[i];
      v.t += dt;
      if (v.phase === 'drive') {
        const dx = v.target.x - v.group.position.x, dz = v.target.z - v.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.5) { v.group.position.set(v.target.x, g.world.groundHeight(v.target.x, v.target.z), v.target.z); this._drop(v); }
        else {
          v.group.position.x += dx / d * v.speed * dt;
          v.group.position.z += dz / d * v.speed * dt;
          v.group.position.y = g.world.groundHeight(v.group.position.x, v.group.position.z);
          v.group.rotation.y = Math.PI / 2 - Math.atan2(dz, dx);
        }
      } else if (v.phase === 'leave') {
        v.leaveT += dt;
        if (v.leaveT > 1.1 && v.man.visible) {
          // курьер садится обратно и уезжает
          v.man.visible = false;
          v.phase = 'away';
        }
        v.group.position.x += Math.cos(v.group.rotation.y - Math.PI / 2) * 15 * dt;
        v.group.position.z += Math.sin(v.group.rotation.y - Math.PI / 2) * 15 * dt;
        v.group.position.y = g.world.groundHeight(v.group.position.x, v.group.position.z);
      } else {
        const dx = v.group.position.x - p.x, dz = v.group.position.z - p.z;
        if (Math.hypot(dx, dz) > 240 || v.t > 40) { g.scene.remove(v.group); this.vans.splice(i, 1); }
      }
    }
    for (let i = this.packages.length - 1; i >= 0; i--) {
      const pkg = this.packages[i];
      pkg.t += dt;
      pkg.glow.material.opacity = 0.3 + Math.sin(pkg.t * 3) * 0.13;
      pkg.group.rotation.y += dt * 0.4;
      if (pkg.npc) {
        const ped = pkg.npc;
        if (ped.dead || !ped.group || ped.group.parent !== g.scene) { g.scene.remove(pkg.group); this.packages.splice(i, 1); continue; }
        const dx = pkg.x - ped.position.x, dz = pkg.z - ped.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.4) {
          g.scene.remove(pkg.group);
          this.packages.splice(i, 1);
          continue;
        }
        ped.heading = Math.atan2(dz, dx);
        const sp = 2.2 * dt;
        ped.group.position.x += dx / d * sp;
        ped.group.position.z += dz / d * sp;
        ped.group.position.y = g.world.groundHeight(ped.position.x, ped.position.z);
        continue;
      }
      if (Math.hypot(p.x - pkg.x, p.z - pkg.z) < 2.4 && Math.abs(p.y - pkg.group.position.y) < 4) {
        this._pickup(pkg);
        this.packages.splice(i, 1);
      }
    }
  }
}
