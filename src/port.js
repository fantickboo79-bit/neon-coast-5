// port.js — грузовой порт «Старый порт»: четыре контейнеровоза в море у южного берега.
// Тонуть могут только от РПГ или лазера Лудмы — пули и взрывы машин им нипочём.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PORT_SHIPS = [
  { id: 'toys', name: 'ИГРУШКИ ТАКСАМ', x: -345, z: 505, hull: 0xb03a2e, trim: 0x2c3e50 },
  { id: 'nintendo', name: 'NINTENDO SWITCH ОРИГИНАЛЬНЫЙ', x: -255, z: 509, hull: 0x1f4e8c, trim: 0xe8e2d2 },
  { id: 'sausages', name: 'СОСИСКИ', x: -165, z: 505, hull: 0xc9752a, trim: 0x7a2a1a },
  { id: 'koyny', name: 'ТАСКА КОЙНЫ', x: -75, z: 509, hull: 0x2e6b4a, trim: 0xd8b02a },
];

const SHIP_HALF_X = 28.5;
const SHIP_HALF_Z = 6.8;
const SHIP_HP = 100;
const RPG_DMG = 55;
const LASER_DPS = 75;
const REWARD = 3000;
const CONT_COLORS = [0xd8582a, 0x2a6cd8, 0x2f9a5a, 0xd8b02a, 0x8a3ab0, 0xc83a4a, 0x3a8a9a, 0xe8e2d2];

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

function makeNameTexture(text) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 128);
  g.fillStyle = 'rgba(8,10,16,0.82)';
  g.fillRect(0, 14, 1024, 100);
  g.strokeStyle = '#e8e2d2'; g.lineWidth = 5;
  g.strokeRect(4, 18, 1016, 92);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 64;
  g.font = `bold ${size}px Segoe UI, Arial, sans-serif`;
  while (g.measureText(text).width > 980 && size > 22) {
    size -= 2;
    g.font = `bold ${size}px Segoe UI, Arial, sans-serif`;
  }
  g.fillText(text, 512, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class Port {
  constructor(game) {
    this.game = game;
    this.group = new THREE.Group();
    this.group.name = 'cargo-port';
    game.scene.add(this.group);
    this.ships = [];
    this.waterY = (game.world && game.world.waterY) ?? -0.55;
    this._mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25 });
    for (const def of PORT_SHIPS) this._buildShip(def);
  }

  _buildShip(def) {
    const waterY = this.waterY;
    const grp = new THREE.Group();
    grp.position.set(def.x, waterY, def.z);
    grp.name = 'ship-' + def.id;
    const geos = [];
    // корпус: подводная часть, борт, нос-клин, палуба
    geos.push(box(50, 4.4, 10.5, 0, -0.9, 0, 0x6e2620));
    geos.push(box(53, 3.0, 13, 0, 2.6, 0, def.hull));
    geos.push(box(8.6, 3.0, 8.6, 28.6, 2.6, 0, def.hull, Math.PI / 4));
    geos.push(box(51, 0.35, 12, 0, 4.25, 0, 0x6a7078));
    geos.push(box(53.2, 0.45, 0.5, 0, 4.0, -6.5, def.trim));
    geos.push(box(53.2, 0.45, 0.5, 0, 4.0, 6.5, def.trim));
    // надстройка на корме
    geos.push(box(9, 8.6, 10.5, -19, 8.7, 0, 0xe8e6e0));
    geos.push(box(9.3, 1.7, 10.8, -19, 11.5, 0, 0x243444));
    geos.push(box(10, 0.45, 11.2, -19, 13.1, 0, 0x8a9098));
    geos.push(cyl(1.25, 1.5, 3.8, 12, -21.6, 15.0, 0, def.trim));
    geos.push(box(0.3, 5.2, 0.3, -19, 15.8, 0, 0x30343a));
    // контейнеры на палубе
    for (let cx = 0; cx < 5; cx++) {
      for (let cz = 0; cz < 2; cz++) {
        const stack = 1 + ((cx * 3 + cz * 5 + def.id.length) % 3);
        for (let s = 0; s < stack; s++) {
          const col = CONT_COLORS[(cx * 2 + cz * 3 + s * 5 + def.id.length) % CONT_COLORS.length];
          geos.push(box(5.9, 2.55, 5.1, -12 + cx * 6.6, 4.42 + 1.3 + s * 2.6, cz === 0 ? -3.0 : 2.9, col));
        }
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(geos, false), this._mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grp.add(mesh);
    // название на борту с обеих сторон
    const tex = makeNameTexture(def.name);
    const nameMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide });
    const nameGeo = new THREE.PlaneGeometry(34, 4.2);
    const north = new THREE.Mesh(nameGeo, nameMat);
    north.position.set(1.5, 2.7, -6.62);
    north.rotation.y = Math.PI;
    const south = new THREE.Mesh(nameGeo, nameMat);
    south.position.set(1.5, 2.7, 6.62);
    grp.add(north, south);
    this.group.add(grp);
    this.ships.push({
      id: def.id, name: def.name, x: def.x, z: def.z,
      group: grp, hp: SHIP_HP, maxHp: SHIP_HP,
      state: 'afloat', sinkT: 0,
    });
  }

  _segAabb(prev, next, ship) {
    const waterY = this.waterY;
    const minX = ship.x - SHIP_HALF_X, maxX = ship.x + SHIP_HALF_X;
    const minY = waterY - 2.2, maxY = waterY + 19;
    const minZ = ship.z - SHIP_HALF_Z, maxZ = ship.z + SHIP_HALF_Z;
    const o = [prev.x, prev.y, prev.z];
    const d = [next.x - prev.x, next.y - prev.y, next.z - prev.z];
    const mn = [minX, minY, minZ], mx = [maxX, maxY, maxZ];
    let t0 = 0, t1 = 1;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < mn[a] || o[a] > mx[a]) return null;
        continue;
      }
      let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a];
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return null;
    }
    return t0;
  }

  _rayAabb(origin, dir, maxDist, ship) {
    const waterY = this.waterY;
    const mn = [ship.x - SHIP_HALF_X, waterY - 2.2, ship.z - SHIP_HALF_Z];
    const mx = [ship.x + SHIP_HALF_X, waterY + 19, ship.z + SHIP_HALF_Z];
    const o = [origin.x, origin.y, origin.z];
    const d = [dir.x, dir.y, dir.z];
    let t0 = 0, t1 = maxDist;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < mn[a] || o[a] > mx[a]) return null;
        continue;
      }
      let ta = (mn[a] - o[a]) / d[a], tb = (mx[a] - o[a]) / d[a];
      if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      if (t0 > t1) return null;
    }
    return t0;
  }

  // РПГ: отрезок полёта ракеты за кадр. Возвращает точку попадания или null.
  rocketHit(prev, next) {
    for (const s of this.ships) {
      if (s.state !== 'afloat') continue;
      const t = this._segAabb(prev, next, s);
      if (t === null) continue;
      this._damage(s, RPG_DMG);
      return prev.clone().lerp(next, t);
    }
    return null;
  }

  // Лазер Лудмы: луч режет корпус каждый кадр
  onLaser(origin, dir, dist, dt) {
    for (const s of this.ships) {
      if (s.state !== 'afloat') continue;
      const t = this._rayAabb(origin, dir, dist, s);
      if (t !== null) this._damage(s, LASER_DPS * dt);
    }
  }

  _damage(ship, dmg) {
    if (ship.state !== 'afloat') return;
    ship.hp = Math.max(0, ship.hp - dmg);
    if (ship.hp <= 0) this._sink(ship);
  }

  _sink(ship) {
    const g = this.game;
    ship.state = 'sinking';
    ship.sinkT = 0;
    g.hud.notify(`Контейнеровоз «${ship.name}» тонет! +${REWARD} TC`);
    g.cash += REWARD;
    g.updateStats?.();
    g.audio?.cash?.();
    g.audio?.missionComplete?.();
    g.saveGame?.();
    // взрыв на палубе для наглядности
    g.spawnExplosion?.(new THREE.Vector3(ship.x, this.waterY + 7, ship.z), 9, 0, false);
  }

  update(dt) {
    for (const s of this.ships) {
      if (s.state !== 'sinking') continue;
      s.sinkT += dt;
      s.group.position.y = this.waterY - s.sinkT * s.sinkT * 0.26;
      s.group.rotation.x = Math.min(1.1, s.sinkT * 0.14);
      s.group.rotation.z = -Math.min(0.5, s.sinkT * 0.045);
      if (s.sinkT > 9) {
        s.state = 'sunk';
        s.group.visible = false;
      }
    }
  }

  save() {
    const sunk = [];
    const hp = {};
    for (const s of this.ships) {
      if (s.state === 'sunk' || s.state === 'sinking') sunk.push(s.id);
      else if (s.hp < s.maxHp) hp[s.id] = s.hp;
    }
    return { sunk, hp };
  }

  load(data) {
    if (!data) return;
    const sunk = new Set(data.sunk || []);
    const hp = data.hp || {};
    for (const s of this.ships) {
      if (sunk.has(s.id)) {
        s.state = 'sunk';
        s.group.visible = false;
      } else if (typeof hp[s.id] === 'number') {
        s.hp = hp[s.id];
      }
    }
  }
}
