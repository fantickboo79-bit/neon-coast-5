// city_life.js — городская жизнь: скорая, пожарные, патрули, паника, водители, мини-события, скамейки
import * as THREE from 'three';
import { Car, Ped, disposeCar } from './actors.js';
import { CITY } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class CityLife {
  constructor(game) {
    this.game = game;
    this.units = [];        // сервисные машины: скорая, пожарная, патрули
    this.brawlers = [];     // участники уличных драк
    this.eventTimer = 18;
    this.ambCd = 0;
    this.fireCd = 0;
    this.patrolCd = 0;
    this.seated = null;
    this.eventsCount = 0;
    this.ambulanceCalls = 0;
    this.fireCalls = 0;
    this.spawnPatrols();
  }

  // ------------------------------------------------------------ патрули (мирное время)
  spawnPatrols() {
    const g = this.game;
    if (!g.world || !g.world.randomRoadPoint) return;
    const n = g.quality === 'low' ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const pt = this._roadNearPlayer(120, 260);
      if (!pt) continue;
      const car = new Car(g.scene, 'police', 0x1a2a44, { x: pt.x, z: pt.z, heading: pt.heading });
      car.group.position.y = g.world.groundHeight(pt.x, pt.z);
      this._addBeacon(car, 0x3a6bff);
      g.scene.add(car.group);
      this.units.push({ role: 'patrol', car, target: this._roadNearPlayer(80, 220) || pt, state: 'drive', timer: 0, cruise: 13 });
    }
  }

  _addBeacon(car, color) {
    const mat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.22), mat);
    light.position.set(0, (car.spec.h || 0.6) + 0.82, 0);
    car.group.add(light);
    car._beacon = light;
    car._beaconMat = mat;
  }

  _roadNearPlayer(minD, maxD) {
    const g = this.game;
    const p = g.player.position;
    return this._nearestRoad(p.x, p.z, minD, maxD);
  }

  // ближайшая точка на дорожной сетке города в кольце [minD, maxD] от (x, z)
  _nearestRoad(x, z, minD, maxD) {
    const half = 405, pitch = 90, n = 9;
    const iv = clamp(Math.round((x + half) / pitch), 0, n);
    const jh = clamp(Math.round((z + half) / pitch), 0, n);
    const rx = -half + iv * pitch;
    const rz = -half + jh * pitch;
    let best = null, bd = 1e9;
    const consider = (px, pz) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < minD || d > maxD) return;
      const dt = Math.hypot(px - x, pz - z);
      if (dt < bd) { bd = dt; best = { x: px, z: pz, heading: 0 }; }
    };
    for (let zz = -half; zz <= half; zz += 6) consider(rx, zz);
    for (let xx = -half; xx <= half; xx += 6) consider(xx, rz);
    if (best) {
      // направление вдоль дороги: к центру города / по линии
      if (Math.abs(best.x - rx) < 0.01) best.heading = best.z > 0 ? -Math.PI / 2 : Math.PI / 2;
      else best.heading = best.x > 0 ? Math.PI : 0;
    }
    return best;
  }

  // ------------------------------------------------------------ паника
  panic(x, z, r = 36, dur = 5) {
    const g = this.game;
    if (!g.peds) return;
    for (const ped of g.peds) {
      if (ped.dead) continue;
      const k = ped.kind;
      if (k === 'hungry' || k === 'boss' || k === 'zhenya' || k === 'ally' || k === 'medic' || k === 'brawler' || k === 'thief') continue;
      if (ped.state === 'surrender' || ped.state === 'dance') continue;
      const d = Math.hypot(ped.position.x - x, ped.position.z - z);
      if (d > r) continue;
      ped.state = 'flee';
      ped.timer = dur * (0.7 + Math.random() * 0.6);
      if (!ped.fleeFrom) ped.fleeFrom = new THREE.Vector3();
      ped.fleeFrom.set(x, 0, z);
    }
  }

  // ------------------------------------------------------------ вызовы служб
  callAmbulance(x, z) {
    const g = this.game;
    if (this.ambCd > 0) return false;
    if (this.units.some((u) => u.role === 'ambulance')) return false;
    if (g.special && g.special.onMars) return false;
    const rp = this._nearestRoad(x, z, 45, 110);
    if (!rp) return false;
    this.ambCd = 16;
    this.ambulanceCalls++;
    const car = new Car(g.scene, 'van', 0xf2f4f6, { x: rp.x, z: rp.z, heading: rp.heading });
    car.group.position.y = g.world.groundHeight(rp.x, rp.z);
    this._addBeacon(car, 0x3a8bff);
    // красный крест на крыше
    const crossMat = new THREE.MeshBasicMaterial({ color: 0xd8342a });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.26), crossMat);
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.9), crossMat);
    c1.position.set(0, (car.spec.h || 0.9) + 0.84, 0);
    c2.position.copy(c1.position);
    car.group.add(c1, c2);
    g.scene.add(car.group);
    this.units.push({ role: 'ambulance', car, target: { x, z }, state: 'drive', timer: 0, cruise: 19, medic: null, healed: false });
    g.hud.notify('Скорая помощь выехала на вызов');
    return true;
  }

  callFireTruck(x, z) {
    const g = this.game;
    if (this.fireCd > 0) return false;
    if (this.units.some((u) => u.role === 'fire')) return false;
    if (g.special && g.special.onMars) return false;
    const rp = this._nearestRoad(x, z, 45, 110);
    if (!rp) return false;
    this.fireCd = 18;
    this.fireCalls++;
    const car = new Car(g.scene, 'pickup', 0xc8281e, { x: rp.x, z: rp.z, heading: rp.heading });
    car.group.position.y = g.world.groundHeight(rp.x, rp.z);
    this._addBeacon(car, 0xff7a1e);
    const ladderMat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.6, roughness: 0.4 });
    const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 3.4), ladderMat);
    ladder.position.set(0, (car.spec.h || 0.88) + 0.9, -0.4);
    car.group.add(ladder);
    g.scene.add(car.group);
    this.units.push({ role: 'fire', car, target: { x, z }, state: 'drive', timer: 0, cruise: 18 });
    g.hud.notify('Пожарная машина выехала на вызов');
    return true;
  }

  onPedDown(ped) {
    const g = this.game;
    if (!ped) return;
    this.panic(ped.position.x, ped.position.z, 30, 5.5);
    if (ped.kind === 'thief' && !ped._rewarded) {
      ped._rewarded = true;
      g.cash += 200;
      g.hud.notify('Карманник обезврежен — пострадавший отблагодарил: +200 TC');
      g.audio.cash?.();
      g.updateStats?.();
    }
    if (ped.kind === 'brawler') {
      const other = this.brawlers.find((b) => b !== ped && !b.dead);
      if (other) {
        g.jobs.gang.respect += 2;
        g.hud.notify('Уличная драка утихла. Уважение банды +2');
      }
    }
    if (!ped._noAmbulance && (g.time - (this._lastAmbCall || -99)) > 20) {
      this._lastAmbCall = g.time;
      this.callAmbulance(ped.position.x, ped.position.z);
    }
  }

  onExplosion(pos, radius = 10) {
    this.panic(pos.x, pos.z, 55, 7);
    if (this.fireCd <= 0 && !(this.units.some((u) => u.role === 'fire'))) {
      this.callFireTruck(pos.x, pos.z);
    }
  }

  onCarDamaged(car, dmg, byPlayer) {
    const g = this.game;
    if (!car || car._driverOut || car.driver !== 'ai' || car.wrecked) return;
    if (car.isPolice || car.kind) return;
    const p = g.player.position;
    const d = Math.hypot(car.group.position.x - p.x, car.group.position.z - p.z);
    if (d > 90) return;
    if (dmg < 12 && Math.random() > 0.25) return;
    // водитель выходит из машины: злится, если его таранил игрок, иначе паникует
    car._driverOut = true;
    if (car.driverFigure) car.driverFigure.visible = false;
    car.driver = 'ai-parked';
    const hostile = !!byPlayer && Math.random() < 0.65;
    const sx = car.group.position.x + Math.cos(car.heading + Math.PI / 2) * 2.4;
    const sz = car.group.position.z + Math.sin(car.heading + Math.PI / 2) * 2.4;
    const x = g.world.isWater(sx, sz) ? car.group.position.x : sx;
    const z = g.world.isWater(sx, sz) ? car.group.position.z : sz;
    const ped = new Ped(g.scene, g.world, g.rng || Math.random, {
      x, z, kind: hostile ? 'angryDriver' : 'driver',
      jacket: 0x4a3a2a + Math.floor(Math.random() * 3) * 0x101010, pants: 0x20242c, hair: 0x1a1410, skin: 0xc98f6a,
    });
    ped.position.set(x, g.world.groundHeight(x, z), z);
    ped.hp = 130;
    ped._driver = true;
    ped._noWanted = hostile;
    ped._angryCd = 0.5;
    if (!hostile) { ped.state = 'flee'; ped.timer = 6; ped.fleeFrom.copy(car.group.position); }
    g.peds.push(ped);
    if (hostile && d < 40) g.hud.notify('Водитель вышел из машины и идёт разбираться!');
  }

  // ------------------------------------------------------------ скамейки
  tryInteract() {
    const g = this.game;
    if (g.player.inVehicle || g.special && g.special.onMars) return false;
    if (this.seated) { this.standUp(); return true; }
    const benches = (g.neon4 && g.neon4.benches) || [];
    let best = null, bd = 2.8;
    for (const b of benches) {
      if (b.destroyed) continue;
      const d = Math.hypot(b.x - g.player.position.x, b.z - g.player.position.z);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return false;
    this.seated = { bench: best, t: 0, healed: 0 };
    const y = (best.y !== undefined ? best.y : g.world.groundHeight(best.x, best.z));
    g.player.position.set(best.x, y + 0.1, best.z);
    g.player.vel.set(0, 0, 0);
    if (best.rotY !== undefined) g.player.group.rotation.y = best.rotY;
    g.hud.notify('Отдых на скамейке: здоровье восстанавливается. WASD — встать');
    return true;
  }

  standUp() {
    if (!this.seated) return;
    const s = this.seated;
    this.seated = null;
    const g = this.game;
    const b = s.bench;
    g.hud.notify(s.healed >= 5 ? `Отдых: здоровье +${Math.round(s.healed)}` : 'Встали со скамейки');
  }

  // ------------------------------------------------------------ мини-события
  _spawnPed(kind, x, z, look = {}) {
    const g = this.game;
    const ped = new Ped(g.scene, g.world, g.rng || Math.random, { x, z, kind, ...look });
    ped.position.set(x, g.world.groundHeight(x, z), z);
    g.peds.push(ped);
    return ped;
  }

  _landPointNearPlayer(minD, maxD) {
    const g = this.game;
    const p = g.player.position;
    for (let k = 0; k < 30; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = minD + Math.random() * (maxD - minD);
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      if (Math.abs(x) > 420 || Math.abs(z) > 420) continue;
      if (g.world.isWater(x, z)) continue;
      if (g.world.groundHeight(x, z) > 1.2) continue;
      return { x, z };
    }
    return null;
  }

  spawnEvent() {
    const g = this.game;
    if (g.special && g.special.onMars) return;
    if (g.prison && g.prison.inside) return;
    const pt = this._landPointNearPlayer(32, 80);
    if (!pt) return;
    const types = ['fight', 'fight', 'crash', 'pickpocket', 'music'];
    const type = types[Math.floor(Math.random() * types.length)];
    this.eventsCount++;
    if (type === 'fight') {
      const a = this._spawnPed('brawler', pt.x, pt.z, { jacket: 0x3a2a2a, pants: 0x1c2028, hair: 0x14100c, skin: 0xc98f6a });
      const b = this._spawnPed('brawler', pt.x + 1.6, pt.z + 0.4, { jacket: 0x243a4a, pants: 0x2a2a30, hair: 0x2b1d12, skin: 0xd9a67c });
      a.hp = 65; b.hp = 65; a._noWanted = true; b._noWanted = true; a._foe = b; b._foe = a;
      a._fightCd = 0; b._fightCd = 0.5;
      this.brawlers.push(a, b);
      g.hud.notify('На улице драка! Можно посмотреть или растащить');
    } else if (type === 'crash') {
      const road = this._nearestRoad(pt.x, pt.z, 10, 60);
      if (!road) return;
      const c1 = new Car(g.scene, 'sedan', 0x8a2a2a, { x: road.x, z: road.z, heading: road.heading });
      const c2 = new Car(g.scene, 'suv', 0x2a3a6a, { x: road.x + 3.6, z: road.z + 0.5, heading: road.heading + 0.4 });
      for (const c of [c1, c2]) {
        c.group.position.y = g.world.groundHeight(c.group.position.x, c.group.position.z);
        c.driver = 'ai-parked'; c._driverOut = true; c.health = c.maxHealth * 0.55;
        if (c.driverFigure) c.driverFigure.visible = false;
        g.scene.add(c.group);
        this.units.push({ role: 'wreck', car: c, state: 'idle', timer: 55 });
      }
      const a = this._spawnPed('brawler', road.x - 2.2, road.z + 1.5, { jacket: 0x5a2b2b, pants: 0x1c2028, hair: 0x14100c, skin: 0xc98f6a });
      const b = this._spawnPed('brawler', road.x + 5.8, road.z + 2.0, { jacket: 0x2c3a2c, pants: 0x2a2a30, hair: 0x2b1d12, skin: 0xd9a67c });
      a.hp = 65; b.hp = 65; a._noWanted = true; b._noWanted = true; a._foe = b; b._foe = a;
      a._fightCd = 0; b._fightCd = 0.5;
      this.brawlers.push(a, b);
      g.hud.notify('ДТП на дороге — водители вышли ругаться');
    } else if (type === 'pickpocket') {
      const thief = this._spawnPed('thief', pt.x, pt.z, { jacket: 0x14161c, pants: 0x101216, hair: 0x0c0d10, skin: 0xb87c54 });
      const victim = this._spawnPed('civilian', pt.x + 2.2, pt.z + 0.8, { jacket: 0x6b5a3a, pants: 0x33302a, hair: 0x4a3520, skin: 0xe6bb92 });
      thief.hp = 90; thief._noWanted = true;
      thief.state = 'flee'; thief.timer = 14; thief.fleeFrom.copy(victim.position);
      victim.state = 'flee'; victim.timer = 6; victim.fleeFrom.copy(thief.position);
      g.hud.notify('Карманник! Догони и проучи — пострадавший отблагодарит');
    } else if (type === 'music') {
      const m = this._spawnPed('musician', pt.x, pt.z, { jacket: 0x8a2a4a, pants: 0x22262e, hair: 0x2b1d12, skin: 0xc98f6a, glasses: true });
      m._noWanted = true; m._tipCd = 0; m._tipped = false;
      m.state = 'dance'; m.timer = 9999;
      this.units.push({ role: 'musician', ped: m, state: 'idle', timer: 90 });
      g.hud.notify('Уличный музыкант играет на площади');
    }
  }

  // ------------------------------------------------------------ update
  update(dt) {
    const g = this.game;
    if (!g.world || !g.player) return;
    if (this.ambCd > 0) this.ambCd -= dt;
    if (this.fireCd > 0) this.fireCd -= dt;

    // скамейка
    if (this.seated) {
      const k = g.keys;
      if (g.player.inVehicle || k.KeyW || k.KeyA || k.KeyS || k.KeyD || k.Space || k.ArrowUp || k.ArrowDown || k.ArrowLeft || k.ArrowRight) {
        this.standUp();
      } else {
        const s = this.seated, b = s.bench;
        const y = (b.y !== undefined ? b.y : g.world.groundHeight(b.x, b.z));
        g.player.position.set(b.x, y + 0.1, b.z);
        g.player.vel.set(0, 0, 0);
        s.t += dt;
        const maxHp = g.player.maxHealth || 100;
        if (g.player.health < maxHp) {
          const heal = Math.min(maxHp - g.player.health, 16 * dt);
          g.player.health += heal;
          s.healed += heal;
        }
        if (s.t > 30) this.standUp();
      }
    }

    // сервисные машины и патрули
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      if (u.role === 'musician') {
        u.timer -= dt;
        const m = u.ped;
        if (!m || m.dead || u.timer <= 0) {
          if (m && !m.dead) { m.state = 'walk'; m.timer = 0; m.pickTarget?.(g.world); }
          this.units.splice(i, 1);
          continue;
        }
        m._tipCd = Math.max(0, (m._tipCd || 0) - dt);
        if (!m._tipped && m._tipCd <= 0 && g.player.position.distanceTo(m.position) < 4.5) {
          m._tipped = true;
          g.cash += 100;
          g.hud.notify('Уличный музыкант: спасибо за чаевые! +100 TC');
          g.audio.cash?.();
          g.updateStats?.();
        }
        continue;
      }
      const car = u.car;
      if (u.role === 'wreck') {
        u.timer -= dt;
        if (u.timer <= 0) {
          disposeCar(car, g.scene);
          this.units.splice(i, 1);
        }
        continue;
      }
      if (car.wrecked) {
        disposeCar(car, g.scene);
        this.units.splice(i, 1);
        continue;
      }
      // мигалка
      if (car._beaconMat) car._beaconMat.color.setHex(Math.sin(g.time * 9 + i) > 0 ? 0x3a6bff : 0xff3a3a);

      const cp = car.group.position;
      if (u.state === 'drive') {
        const dx = u.target.x - cp.x, dz = u.target.z - cp.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 7) {
          car.speed = 0;
          u.state = 'arrived';
          u.timer = 0;
          if (u.role === 'patrol') {
            u.state = 'drive';
            u.target = this._roadNearPlayer(70, 220) || u.target;
          } else if (u.role === 'ambulance') {
            // медик выходит
            const mx = cp.x + Math.cos(car.heading + Math.PI / 2) * 2.4;
            const mz = cp.z + Math.sin(car.heading + Math.PI / 2) * 2.4;
            if (!g.world.isWater(mx, mz)) {
              u.medic = this._spawnPed('medic', mx, mz, { jacket: 0xf4f4f4, pants: 0x2a3a5a, hair: 0x1a1410, skin: 0xd9a67c });
              u.medic._noWanted = true;
            }
          }
        } else {
          const want = Math.atan2(dz, dx);
          let diff = ((want - car.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
          car.heading += clamp(diff, -2.4 * dt, 2.4 * dt);
          const slow = Math.abs(diff) > 0.7 ? 0.55 : 1;
          car.speed += clamp(u.cruise * slow - car.speed, -20 * dt, 10 * dt);
          cp.x += Math.cos(car.heading) * car.speed * dt;
          cp.z += Math.sin(car.heading) * car.speed * dt;
          if (g.world.isWater(cp.x, cp.z)) { cp.x -= Math.cos(car.heading) * car.speed * dt; cp.z -= Math.sin(car.heading) * car.speed * dt; car.speed *= 0.4; }
          cp.y = g.world.groundHeight(cp.x, cp.z);
          car.group.rotation.y = Math.PI / 2 - car.heading;
        }
      } else if (u.state === 'arrived') {
        u.timer += dt;
        if (u.role === 'ambulance') {
          // лечим игрока рядом
          if (!u.healed && g.player.position.distanceTo(cp) < 14) {
            const maxHp = g.player.maxHealth || 100;
            if (g.player.health < maxHp) {
              g.player.health = Math.min(maxHp, g.player.health + 45);
              u.healed = true;
              g.hud.notify('Скорая помощь: +45 HP');
            }
          }
          if (u.medic && !u.medic.dead) {
            const dx = g.player.position.x - u.medic.position.x, dz = g.player.position.z - u.medic.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 2.4 && d < 22 && g.player.health < (g.player.maxHealth || 100) - 1) {
              u.medic.position.x += (dx / d) * 3.2 * dt;
              u.medic.position.z += (dz / d) * 3.2 * dt;
              u.medic.heading = Math.atan2(dz, dx);
              u.medic.group.rotation.y = Math.PI / 2 - u.medic.heading;
              u.medic.position.y = g.world.groundHeight(u.medic.position.x, u.medic.position.z);
              u.medic.updateAnimation?.(dt, 3.2);
            } else {
              u.medic.updateAnimation?.(dt, 0);
            }
          }
          if (u.timer > 9) {
            if (u.medic && !u.medic.dead) { u.medic.state = 'walk'; u.medic.timer = 0; u.medic.pickTarget?.(g.world); }
            u.state = 'leave'; u.timer = 0;
            u.target = this._roadNearPlayer(80, 180) || u.target;
          }
        } else if (u.role === 'fire') {
          // тушим горящие машины
          for (const c of g.allCars()) {
            if (c.burning && c.group.position.distanceTo(cp) < 18) c.burning = 0;
          }
          if (u.timer > 7) { u.state = 'leave'; u.timer = 0; u.target = this._roadNearPlayer(80, 180) || u.target; }
        }
      } else if (u.state === 'leave') {
        u.timer += dt;
        const dx = u.target.x - cp.x, dz = u.target.z - cp.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 8 || u.timer > 25) {
          disposeCar(car, g.scene);
          this.units.splice(i, 1);
          continue;
        }
        const want = Math.atan2(dz, dx);
        let diff = ((want - car.heading + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        car.heading += clamp(diff, -2.2 * dt, 2.2 * dt);
        car.speed += clamp(u.cruise - car.speed, -20 * dt, 8 * dt);
        cp.x += Math.cos(car.heading) * car.speed * dt;
        cp.z += Math.sin(car.heading) * car.speed * dt;
        cp.y = g.world.groundHeight(cp.x, cp.z);
        car.group.rotation.y = Math.PI / 2 - car.heading;
      }
    }

    // уличные драки
    for (let i = this.brawlers.length - 1; i >= 0; i--) {
      const a = this.brawlers[i];
      if (a.dead) { this.brawlers.splice(i, 1); continue; }
      const b = a._foe;
      if (!b || b.dead) { a._foe = null; a.state = 'walk'; a.timer = 0; this.brawlers.splice(i, 1); continue; }
      const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
      const d = Math.hypot(dx, dz);
      a._fightCd = Math.max(0, (a._fightCd || 0) - dt);
      if (d > 1.5) {
        const sp = 2.8;
        const nx = a.position.x + (dx / d) * sp * dt, nz = a.position.z + (dz / d) * sp * dt;
        if (!g.world.isWater(nx, nz)) {
          a.position.x = nx; a.position.z = nz;
          a.heading = Math.atan2(dz, dx);
          a.group.rotation.y = Math.PI / 2 - a.heading;
          a.position.y = g.world.groundHeight(a.position.x, a.position.z);
          a.updateAnimation?.(dt, sp);
        }
      } else if (a._fightCd <= 0) {
        a._fightCd = 0.95;
        a.updateAnimation?.(dt, 0);
        // замах рукой
        a.armR.rotation.x = -2.2;
        g.hurtPed(b, 9 + Math.random() * 5, new THREE.Vector3(a.position.x - b.position.x, 0, a.position.z - b.position.z));
      } else {
        a.updateAnimation?.(dt, 0);
      }
    }

    // злые водители: идут разбираться с игроком
    for (const ped of g.peds) {
      if (ped.dead || !ped._driver || ped.kind !== 'angryDriver') continue;
      const p = g.player.position;
      const dx = p.x - ped.position.x, dz = p.z - ped.position.z;
      const d = Math.hypot(dx, dz);
      ped._angryCd = Math.max(0, (ped._angryCd || 0) - dt);
      if (d < 26 && d > 1.9) {
        const sp = 4.0;
        const nx = ped.position.x + (dx / d) * sp * dt, nz = ped.position.z + (dz / d) * sp * dt;
        if (!g.world.isWater(nx, nz)) {
          ped.position.x = nx; ped.position.z = nz;
          ped.heading = Math.atan2(dz, dx);
          ped.group.rotation.y = Math.PI / 2 - ped.heading;
          ped.position.y = g.world.groundHeight(ped.position.x, ped.position.z);
          ped.updateAnimation?.(dt, sp);
        }
      } else if (d <= 1.9 && ped._angryCd <= 0) {
        ped._angryCd = 1.2;
        g.damagePlayer(8, ped.position);
        g.audio.punchHit?.();
        ped.armR.rotation.x = -2.2;
      } else if (d >= 26) {
        ped.kind = 'driver';
        ped._noWanted = false;
      }
    }

    // чистка временных NPC (медики, водители, драчуны, воры, музыканты)
    for (let i = g.peds.length - 1; i >= 0; i--) {
      const ped = g.peds[i];
      const k = ped.kind;
      if (k !== 'medic' && k !== 'driver' && k !== 'angryDriver' && k !== 'brawler' && k !== 'thief' && k !== 'musician') continue;
      if (ped.dead) continue;
      ped._life = (ped._life || 0) + dt;
      if ((ped._life > 90 && ped.position.distanceTo(g.player.position) > 70) || ped._life > 240) {
        if (ped.dispose) ped.dispose(g.scene); else g.scene.remove(ped.group);
        g.peds.splice(i, 1);
        const bi = this.brawlers.indexOf(ped); if (bi >= 0) this.brawlers.splice(bi, 1);
      }
    }

    // таймер мини-событий
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      this.eventTimer = 55 + Math.random() * 45;
      const tempPeds = g.peds.reduce((n, p) => n + ((p.kind === 'medic' || p.kind === 'driver' || p.kind === 'angryDriver' || p.kind === 'brawler' || p.kind === 'thief' || p.kind === 'musician') ? 1 : 0), 0);
      if (this.eventsCount < 40 && tempPeds < 24) this.spawnEvent();
    }
  }
}
