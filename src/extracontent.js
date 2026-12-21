// extracontent.js — ипподром/гонки с пари, чёрный рынок и личный дом
import * as THREE from 'three';
import { Car, BridgeCar } from './actors.js';

const RACE = { x: 45, z: -315 };
const MARKET = { x: 0, z: 720 }; // отдельный остров «Чёрный рынок»
const HOUSE = { x: 90, z: 180 };
const GAS = { x: 270, z: 180 };
const BUBER = { x: -180, z: 180 };

export class ExtraContent {
  constructor(game) {
    this.game = game;
    this.built = false;
    this.bet = 0;
    this.betAmount = 0;
    this.racing = false;
    this.raceT = 0;
    this.checkpoint = 0;
    this.fans = [];
    this.raceCars = [];
  }

  build() {
    if (this.built) return;
    this.built = true;
    const g = this.game, scene = g.scene;
    const mat = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, m, x, y, z) => {
      const s = new THREE.Mesh(geo, m);
      s.position.set(x, y, z); s.receiveShadow = true; scene.add(s); return s;
    };
    // гоночная трасса: трибуны и болельщики (никаких тёмных кругов/колец на земле)
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      add(new THREE.BoxGeometry(1.4, 0.6, 0.3), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xff3b3b, toneMapped: false }),
        RACE.x + Math.cos(a) * 74, 0.4, RACE.z + Math.sin(a) * 74);
    }
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(34, 9, 7), mat(0x5a6070), RACE.x + sx * 42, 4.5, RACE.z - 96);
      for (let i = 0; i < 14; i++) {
        const fan = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 8), mat([0xd83434, 0x2f6bd8, 0xf2c12a, 0x2aad6a][i % 4]));
        body.position.y = 0.7; fan.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(0xc79068));
        head.position.y = 1.25; fan.add(head);
        fan.position.set(RACE.x + sx * 42 + (i % 7 - 3) * 3.8, 9.2, RACE.z - 96);
        scene.add(fan);
        this.fans.push(fan);
      }
    }
    // гоночные машины с нитро
    for (let k = 0; k < 3; k++) {
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 4.6), mat([0xff3b3b, 0x2f6bd8, 0xf2c12a][k], 0.4));
      body.position.y = 0.7; car.add(body);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 4.5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      stripe.position.y = 1.06; car.add(stripe);
      for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.25, 10), mat(0x101012));
        w.rotation.z = Math.PI / 2; w.position.set(sx * 1.05, 0.44, sz); car.add(w);
      }
      car.position.set(RACE.x + (k - 1) * 5, g.world.groundHeight(RACE.x, RACE.z + 60), RACE.z + 60);
      car.rotation.y = Math.PI;
      car.userData.nitro = true;
      car.userData.racer = k + 1;
      scene.add(car);
      this.raceCars.push(car);
    }
    // мост ожил: настоящие машины (физика/урон/угон) и пешеходы по тротуарам
    this.bridgeCars = [];
    this.bridgePeds = [];
    for (let k = 0; k < 10; k++) {
      const dir = k % 2 ? 1 : -1;
      const car = new BridgeCar(g.scene, -500 + k * 105, dir);
      g.traffic.push(car);
      this.bridgeCars.push(car);
    }
    for (let k = 0; k < 8; k++) {
      const ped = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 4, 8), new THREE.MeshStandardMaterial({ color: [0xd83434, 0x2f6bd8, 0xf2c12a, 0x2aad6a][k % 4] }));
      b.position.y = 0.8; ped.add(b);
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc79068 }));
      h.position.y = 1.36; ped.add(h);
      ped.position.set(-440 + k * 120, g.world.groundHeight(-440 + k * 120, -650 + (k % 2 ? 11 : -11)), -650 + (k % 2 ? 11 : -11));
      ped.userData = { speed: 1.2 + (k % 3) * 0.5, dir: k % 2 ? 1 : -1 };
      scene.add(ped);
      this.bridgePeds.push(ped);
    }
    // чёрный рынок на своём острове: дилер, прилавок, вывеска и три тачки
    const mgy = g.world.groundHeight(MARKET.x, MARKET.z);
    const stall = add(new THREE.BoxGeometry(8, 3.2, 6), mat(0x1d2028), MARKET.x, mgy + 1.6, MARKET.z);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ color: 0x8a2be2, side: THREE.DoubleSide }));
    sign.position.set(MARKET.x, mgy + 3.8, MARKET.z + 3.1); scene.add(sign);
    const sign2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.2), new THREE.MeshBasicMaterial({ color: 0x8a2be2, side: THREE.DoubleSide }));
    sign2.position.set(MARKET.x, mgy + 3.8, MARKET.z - 3.1); scene.add(sign2);
    const dealer = new THREE.Group();
    const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.8, 5, 10), mat(0x1a1a24));
    coat.position.y = 1; dealer.add(coat);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xb3835c));
    hd.position.y = 1.72; dealer.add(hd);
    dealer.position.set(MARKET.x + 5, g.world.groundHeight(MARKET.x + 5, MARKET.z), MARKET.z);
    scene.add(dealer);
    this.dealer = dealer;
    // три тачки для продажи у причала
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.6), mat([0x8a2be2, 0x2a2a34, 0x3a8ad8][k], 0.4));
      b.position.y = 0.8; c.add(b);
      for (const sx of [-1, 1]) for (const sz of [-1.4, 1.4]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.25, 10), mat(0x111));
        w.rotation.z = Math.PI / 2; w.position.set(sx * 1.05, 0.42, sz); c.add(w);
      }
      c.position.set(MARKET.x - 12 + k * 4.4, g.world.groundHeight(MARKET.x - 12 + k * 4.4, MARKET.z + 6), MARKET.z + 6);
      c.rotation.y = Math.PI / 2;
      scene.add(c);
    }
    // личный дом с гаражом и машиной
    add(new THREE.BoxGeometry(18, 8, 14), mat(0xd8cfb8), HOUSE.x, 4, HOUSE.z);
    add(new THREE.ConeGeometry(13, 5, 4), mat(0x8a2f34), HOUSE.x, 10.5, HOUSE.z).rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(3.2, 4.4, 0.4), mat(0x3a2a1e), HOUSE.x, 2.2, HOUSE.z + 7.1);
    add(new THREE.BoxGeometry(9, 5, 8), mat(0x555a64), HOUSE.x - 14, 2.5, HOUSE.z);
    // заправка с прилавком и грабителем-клерком
    add(new THREE.BoxGeometry(24, 0.4, 12), mat(0x50545c), GAS.x, 0.2, GAS.z);
    add(new THREE.BoxGeometry(14, 5, 7), mat(0xe0d8c0), GAS.x + 6, 2.5, GAS.z + 9);
    for (const ox of [-4, 2]) {
      add(new THREE.BoxGeometry(1.4, 2.6, 1.4), mat(0xd83434), GAS.x + ox, 1.5, GAS.z);
      add(new THREE.BoxGeometry(0.12, 2, 0.12), mat(0x111), GAS.x + ox + 1, 1.6, GAS.z);
    }
    const clerk = new THREE.Group();
    const cb = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.7, 5, 10), mat(0x2a5a8a));
    cb.position.y = 0.9; clerk.add(cb);
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat(0xc79068));
    ch.position.y = 1.55; clerk.add(ch);
    clerk.position.set(GAS.x + 6, g.world.groundHeight(GAS.x + 6, GAS.z + 4), GAS.z + 4);
    scene.add(clerk);
    this.clerk = clerk;
    // БУБЁРОЧКА: прилавок с приколами и подсобка с Валерой
    add(new THREE.BoxGeometry(16, 5, 10), mat(0xc85a8a), BUBER.x, 2.5, BUBER.z);
    add(new THREE.BoxGeometry(17, 0.6, 11), mat(0xff8ec7), BUBER.x, 5.3, BUBER.z);
    const bsign = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.6), new THREE.MeshBasicMaterial({ color: 0xff5fd2, side: THREE.DoubleSide }));
    bsign.position.set(BUBER.x, 4, BUBER.z + 5.1); scene.add(bsign);
    const valera = new THREE.Group();
    const vb = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.8, 5, 10), mat(0x5a2b2b));
    vb.position.y = 0.9; valera.add(vb);
    const vh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xc79068));
    vh.position.y = 1.6; valera.add(vh);
    const vcap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 10), mat(0x2a2a30));
    vcap.position.y = 1.8; valera.add(vcap);
    valera.position.set(BUBER.x + 3, g.world.groundHeight(BUBER.x + 3, BUBER.z + 3), BUBER.z + 3);
    scene.add(valera);
    this.valera = valera;
    if (!this.homeCar) {
      const c = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.8), mat(0xf2c12a, 0.35));
      b.position.y = 0.8; c.add(b);
      for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.25, 10), mat(0x111));
        w.rotation.z = Math.PI / 2; w.position.set(sx * 1.05, 0.45, sz); c.add(w);
      }
      c.position.set(HOUSE.x - 14, g.world.groundHeight(HOUSE.x - 14, HOUSE.z + 6), HOUSE.z + 6);
      scene.add(c);
      this.homeCar = c;
    }
  }

  stealRaceCar() {
    const g = this.game, p = g.player.position;
    if (g.player.inVehicle) return false;
    let best = null, bd = 8;
    for (const c of this.raceCars || []) {
      if (!c.visible) continue;
      const d = Math.hypot(c.position.x - p.x, c.position.z - p.z);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) return false;
    const col = best.children[0].material.color.getHex();
    const car = new Car(g.scene, 'super', col, { x: best.position.x, z: best.position.z, heading: Math.PI / 2 });
    car.nitro = 100;
    car.driver = 'player';
    g.traffic.push(car);
    g.player.inVehicle = car;
    g.player.group.visible = false;
    best.visible = false;
    g.camDistTarget = 10;
    g.hud.notify('Гоночная машина угнана! Зажми Shift — нитро');
    return true;
  }

  placeBet(n, amount) {
    const g = this.game;
    if (this.racing) return false;
    if (g.cash < amount) { g.hud.notify('Не хватает TC на ставку'); return false; }
    g.cash -= amount; g.updateStats?.();
    this.bet = n; this.betAmount = amount;
    g.hud.notify(`Ставка TC ${amount} на гонщика №${n}. Победа — x2`);
    return true;
  }

  startRace() {
    const g = this.game, p = g.player.position;
    if (Math.hypot(p.x - RACE.x, p.z - RACE.z) > 110) { g.hud.notify('Подойди к гоночной трассе'); return false; }
    this.build();
    if (this.racing) return false;
    this.racing = true; this.raceT = 0; this.checkpoint = 0;
    g.waypoint = { x: RACE.x, z: RACE.z - 74 };
    g.hud.notify('ГОНКА! Проезжай контрольные точки за 90 секунд');
    return true;
  }

  sellCar() {
    const g = this.game, p = g.player.position;
    if (Math.hypot(p.x - MARKET.x, p.z - MARKET.z) > 12) { g.hud.notify('Подойди к чёрному рынку'); return false; }
    let best = null, bd = 9;
    for (const c of [...g.traffic, ...g.policeCars]) {
      if (c.wrecked || c.driver === 'player') continue;
      const d = c.group.position.distanceTo(p);
      if (d < bd) { bd = d; best = c; }
    }
    if (!best) { g.hud.notify('Нет машины рядом с рынком — пригони её'); return false; }
    g.scene.remove(best.group);
    g.traffic = g.traffic.filter(c => c !== best);
    g.policeCars = g.policeCars.filter(c => c !== best);
    g.cash += 3000; g.updateStats?.(); g.audio.cash?.();
    g.hud.notify('Чёрный рынок: машина продана за 3000 TC');
    return true;
  }

  robGas() {
    const g = this.game, p = g.player.position;
    if (Math.hypot(p.x - GAS.x, p.z - GAS.z) > 14) return false;
    if (this._gasRobbed) { g.hud.notify('Касса заправки уже пуста'); return true; }
    this._gasRobbed = true;
    const haul = 1200 + Math.floor(Math.random() * 900);
    g.cash += haul; g.updateStats?.(); g.audio.cash?.();
    g.addWanted(3);
    g.camShake = 0.8;
    const pos = new THREE.Vector3(GAS.x, g.world.groundHeight(GAS.x, GAS.z) + 1.5, GAS.z);
    g.spawnExplosion(pos, 6, 0, false);
    for (let i = 0; i < 24; i++) g.neon4?.addDebris(pos, i % 2 ? 0xffd24a : 0xd83434, 0.3, new THREE.Vector3((Math.random() - 0.5) * 12, 4 + Math.random() * 8, (Math.random() - 0.5) * 12), 4);
    g.hud.notify(`ОГРАБЛЕНИЕ ЗАПРАВКИ! +${haul.toLocaleString('ru-RU')} TC · тревога, SWAT в пути!`);
    return true;
  }

  home() {
    const g = this.game, p = g.player.position;
    if (Math.hypot(p.x - HOUSE.x, p.z - HOUSE.z) > 16) { g.hud.notify('Это твой личный дом'); return false; }
    g.player.health = g.player.maxHealth || 100;
    g.player.armor = 100;
    g.saveGame?.();
    g.hud.notify('Дом: восстановил HP/броню, игра сохранена');
    g.waypoint = null;
    return true;
  }

  interact() {
    const p = this.game.player.position;
    if (Math.hypot(p.x - RACE.x, p.z - RACE.z) < 110 && Math.hypot(p.x - RACE.x, p.z - (RACE.z + 60)) < 20) return this.startRace();
    if (Math.hypot(p.x - MARKET.x, p.z - MARKET.z) < 12) return this.sellCar();
    if (Math.hypot(p.x - GAS.x, p.z - GAS.z) < 14) return this.robGas();
    if (Math.hypot(p.x - BUBER.x, p.z - BUBER.z) < 12) {
      this.game.hud.notify('Валера: «Заходи в подсобку — водка, самогонка, вкусняшки для Шурика»');
      this.game.phone?.openApp('buber');
      return true;
    }
    if (Math.hypot(p.x - HOUSE.x, p.z - HOUSE.z) < 16) return this.home();
    return false;
  }

  update(dt) {
    const g = this.game;
    if (!this.built) return;
    for (const f of this.fans) f.position.y += Math.sin(g.time * 3 + f.position.x) * 0.008;
    for (const p of this.bridgePeds || []) {
      const u = p.userData;
      p.position.x += u.speed * u.dir * dt;
      if (p.position.x > 545) { u.dir = -1; }
      if (p.position.x < -545) { u.dir = 1; }
      p.rotation.y = u.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.position.y = g.world.groundHeight(p.position.x, p.position.z);
      p.children[0].position.y = 0.8 + Math.abs(Math.sin(g.time * 6 + p.position.x * 0.5)) * 0.06;
    }
    if (!this.racing) return;
    this.raceT += dt;
    const p = g.player.position;
    const pts = [
      { x: RACE.x, z: RACE.z - 74 }, { x: RACE.x + 74, z: RACE.z },
      { x: RACE.x, z: RACE.z + 74 }, { x: RACE.x - 74, z: RACE.z },
    ];
    const t = pts[this.checkpoint];
    if (t && Math.hypot(p.x - t.x, p.z - t.z) < 14) {
      this.checkpoint++;
      if (this.checkpoint < pts.length) g.waypoint = { x: pts[this.checkpoint].x, z: pts[this.checkpoint].z };
    }
    if (this.checkpoint >= pts.length || this.raceT > 90) {
      const win = this.checkpoint >= pts.length;
      if (win && this.betAmount > 0) {
        g.cash += this.betAmount * 2; g.updateStats?.(); g.audio.cash?.();
        g.hud.notify(`Победа в гонке! Ставка x2: +TC ${this.betAmount * 2}`);
      } else g.hud.notify(win ? 'Финиш! Ставки не было' : 'Гонка проиграна — время вышло');
      this.racing = false; this.bet = 0; this.betAmount = 0; g.waypoint = null;
    }
  }
}

export const EXTRA_LOCATIONS = { RACE, MARKET, HOUSE };
