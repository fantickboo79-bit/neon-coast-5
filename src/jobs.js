// jobs.js — такси, курьерские заказы, магазин, банк, взятки, динамическая погода
import * as THREE from 'three';
import { Car, Ped, disposeCar } from './actors.js';
import { CITY } from './world.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// точки высадки такси (быстрая поездка по карте). Координаты — на дорогах/площадках, не в воде и не в коллайдерах.
export const TAXI_DESTS = [
  { id: 'city', name: 'Центр · Неон-Коуст', desc: 'Пукичево, центральный перекрёсток', x: 49.2, z: 45, heading: -Math.PI / 2 },
  { id: 'aerodrome', name: 'Аэродром Пукичево', desc: 'ВПП 09/27, ангары, самолёты', x: 668, z: -420, heading: 0 },
  { id: 'milbase', name: 'Форт-Пук', desc: 'Военная база, танки и казармы', x: -420, z: 604, heading: 0 },
  { id: 'pupkino', name: 'Пупкино', desc: 'Космодром · ракета на Марс', x: -710, z: 562.7, heading: 0 },
  { id: 'lyapikovo', name: 'Ляпиково', desc: 'Село людей-ляпиков', x: 822, z: 472.7, heading: 0 },
  { id: 'podmyshkino', name: 'Подмышкино', desc: 'Самая бедная деревня', x: 60, z: -820.7, heading: 0 },
  { id: 'khady', name: 'Хадымово', desc: 'Город-остров: автосалон Пети и банк', x: -700, z: -640, heading: Math.PI / 2 },
  { id: 'kosul', name: 'Косульск', desc: 'Город-остров: казино и колесо обозрения', x: 700, z: -720, heading: 0 },
  { id: 'megabridge', name: 'Мегамост', desc: 'Гигантский мост между городами', x: 0, z: -650, heading: Math.PI / 2 },
  { id: 'mainbank', name: 'Центральный банк', desc: 'Хранилище Neon Coast 5', x: -60, z: 22, heading: 0 },
  { id: 'fbi', name: 'ФБР', desc: 'Штаб-квартира ФБР', x: 140, z: 34, heading: Math.PI },
];

export const WEATHER_TYPES = [
  { id: 'clear', name: 'Ясно', icon: '☀', temp: 27, wind: '3 м/с', desc: 'Солнечно, лёгкий бриз с океана.' },
  { id: 'rain', name: 'Дождь', icon: '🌧', temp: 21, wind: '7 м/с', desc: 'Ливень. Дороги скользкие, видимость ниже.' },
  { id: 'fog', name: 'Туман', icon: '🌫', temp: 18, wind: '1 м/с', desc: 'Густой туман. Сбавь скорость.' },
  { id: 'storm', name: 'Гроза', icon: '⛈', temp: 19, wind: '14 м/с', desc: 'Гром и молнии. Водители нервничают.' },
];

export class Jobs {
  constructor(game) {
    this.game = game;
    this.bank = 0;
    this.job = null;
    this.cars = [];
    this.weather = 'clear';
    this.weatherTimer = 140 + Math.random() * 60;
    this.weatherK = 0;
    this.fogK = 0;
    this.stormPower = 0;
    this.rainK = 0;
    this.weatherChangedAt = 0;
    this.stats = { taxiDone: 0, courierDone: 0, bribes: 0, shopSpent: 0, carDeliveries: 0 };

    // бизнесы (пассивный доход раз в минуту)
    this.businesses = [
      { id: 'shop24', name: 'Ларёк «НЕОН 24»', price: 4000, income: 90, desc: 'Круглосуточный ларёк в Пукичево' },
      { id: 'wash', name: 'Автомойка «Блеск»', price: 12000, income: 260, desc: 'Мойка у городской трассы' },
      { id: 'pizza', name: 'Пиццерия «Такса»', price: 28000, income: 620, desc: 'Пицца с доставкой по району' },
      { id: 'club', name: 'Клуб «Неон»', price: 65000, income: 1500, desc: 'Танцпол и коктейли в Косульске' },
      { id: 'salon', name: 'Автосалон «Косуля Моторс»', price: 140000, income: 3400, desc: 'Продажа тачек в Косульске' },
    ];
    this.bizOwned = {};
    this.bizTimer = 0;
    this.bizTotal = 0;

    // банда «Таксочки»: уважение, подмога, территория
    this.gang = {
      name: 'Таксочки', respect: 12, territory: 'Пукичево', warsWon: 0,
      backupCd: 0, allies: [],
    };

    // маркер задания (своя колонна и кольцо, чтобы не конфликтовать с доставкой)
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x7dff9a, transparent: true, opacity: 0.14, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 36, 12, 1, true), beamMat);
    beam.position.y = 18;
    beam.visible = false;
    beam.renderOrder = 4;
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.35;
    ring.visible = false;
    this.markerGroup = new THREE.Group();
    this.markerGroup.add(beam);
    this.markerGroup.add(ring);
    game.scene.add(this.markerGroup);
    this.beam = beam;
    this.ring = ring;
  }

  // ---------------------------------------------------------------- helpers

  nearestRoadPoint(x, z) {
    const half = CITY.half, pitch = CITY.pitch;
    const i = clamp(Math.round((x + half) / pitch), 0, CITY.n);
    const j = clamp(Math.round((z + half) / pitch), 0, CITY.n);
    const vx = -half + i * pitch;
    const hz = -half + j * pitch;
    const dv = Math.abs(x - vx), dh = Math.abs(z - hz);
    if (dv <= dh) {
      return { x: vx + 4.2, z: clamp(z + (Math.random() - 0.5) * 20, -half + 14, half - 14), heading: z >= 0 ? -Math.PI / 2 : Math.PI / 2 };
    }
    return { x: clamp(x + (Math.random() - 0.5) * 20, -half + 14, half - 14), z: hz - 4.2, heading: x >= 0 ? Math.PI : 0 };
  }

  farPoint(minD, maxD, rng = Math.random) {
    const p = this.game.player.position;
    for (let k = 0; k < 40; k++) {
      const pt = this.game.world.randomRoadPoint(rng);
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d >= minD && d <= maxD) return pt;
    }
    return this.game.world.randomRoadPoint(rng);
  }

  spawnCar(type, color, x, z, heading) {
    const car = new Car(this.game.scene, type, color, { x, z, heading });
    car.group.position.y = this.game.world.groundHeight(x, z);
    this.cars.push(car);
    return car;
  }

  // ---------------------------------------------------------------- job lifecycle

  startJob(cfg) {
    if (this.job) return false;
    this.job = cfg;
    if (this.game.mission) {
      this.game.markerBeam.visible = false;
      this.game.markerRing.visible = false;
    }
    if (cfg.marker) this.setMarker(cfg.marker);
    return true;
  }

  setMarker(m) {
    if (!m) { this.beam.visible = false; this.ring.visible = false; return; }
    const gy = this.game.world.groundHeight(m.x, m.z);
    this.beam.visible = true;
    this.ring.visible = true;
    this.beam.position.set(m.x, gy + 18, m.z);
    this.ring.position.set(m.x, gy + 0.12, m.z);
  }

  endJob(silent = false) {
    if (!this.job) return;
    this.job = null;
    this.setMarker(null);
    this.game.hud.setMission('', '');
    if (this.game.mission) {
      const m = this.game.mission.marker;
      this.game.markerBeam.visible = true;
      this.game.markerRing.visible = true;
      if (m) {
        const gy = this.game.world.groundHeight(m.x, m.z);
        this.game.markerBeam.position.set(m.x, gy + 17, m.z);
        this.game.markerRing.position.set(m.x, gy + 0.3, m.z);
      }
    }
    if (!silent) this.game.hud.notify('Заказ закрыт');
  }

  startTaxi() {
    const g = this.game;
    if (this.job) { g.hud.notify('Сначала заверши текущий заказ'); return false; }
    const p = g.player.position;
    const rp = this.nearestRoadPoint(p.x, p.z);
    const car = this.spawnCar('taxi', 0xf2c12a, rp.x, rp.z, rp.heading);
    const pickup = this.farPoint(70, 190);
    const drop = this.farPoint(140, 340);
    const dist = Math.hypot(drop.x - pickup.x, drop.z - pickup.z);
    const reward = 380 + Math.round(dist * 1.7);
    this.startJob({
      type: 'taxi', stage: 'car', car, pickup, drop, marker: null,
      time: 0, reward, title: 'ТАКСИ',
      text: 'Сядь в жёлтое такси (F)', timeText: `TC ${reward}`,
    });
    g.hud.notify('Такси вызвано! Садись в жёлтую машину');
    g.hud.hint('Такси: найди жёлтую машину рядом, <b>F</b> — сесть и ехать к клиенту', 6);
    g.audio.horn?.();
    return true;
  }

  startCourier() {
    const g = this.game;
    if (this.job) { g.hud.notify('Сначала заверши текущий заказ'); return false; }
    const p = g.player.position;
    let pt = this.farPoint(45, 130);
    let tries = 0;
    while (Math.hypot(pt.x - p.x, pt.z - p.z) < 40 && tries++ < 30) pt = this.farPoint(45, 130);
    const d0 = Math.hypot(pt.x - p.x, pt.z - p.z);
    const reward = 260 + Math.round(d0 * 2.2);
    this.startJob({
      type: 'courier', stage: 'pickup', marker: pt, time: 0, reward,
      title: 'КУРЬЕР', text: 'Заберите посылку в зелёном маркере', timeText: `TC ${reward}`,
    });
    g.hud.notify('Курьерский заказ: заберите посылку');
    return true;
  }

  // ---------------------------------------------------------------- доставка авто (приложение «Доставка авто»)

  startCarDelivery() {
    const g = this.game;
    if (this.job) { g.hud.notify('Сначала заверши текущий заказ'); return false; }
    const p = g.player.position;
    const rp = this.nearestRoadPoint(p.x, p.z);
    // точка выдачи: дорога в 50–150 м от игрока
    let pt = null;
    for (let k = 0; k < 60; k++) {
      const cand = this.farPoint(50, 150);
      const d = Math.hypot(cand.x - p.x, cand.z - p.z);
      if (d > 45) { pt = cand; break; }
    }
    if (!pt) pt = rp;
    const types = ['sedan', 'sport', 'suv', 'muscle', 'van', 'pickup', 'super'];
    const type = types[Math.floor(Math.random() * types.length)];
    const colors = [0xd8342a, 0x2a6ad8, 0xf2c12a, 0x28b86a, 0x9a3ce0, 0xf07a1e, 0xe8ecf2, 0x16181e];
    const car = this.spawnCar(type, colors[Math.floor(Math.random() * colors.length)], pt.x, pt.z, pt.heading);
    const d0 = Math.hypot(pt.x - p.x, pt.z - p.z);
    const reward = 420 + Math.round(d0 * 2.4);
    this.startJob({
      type: 'cardelivery', stage: 'find', car, marker: pt, time: 0, reward, title: 'ДОСТАВКА АВТО',
      text: `Найди автомобиль у маркера и сядь за руль (${Math.round(d0)} м)`, timeText: `TC ${reward}`,
    });
    g.hud.notify('Доставка авто: заказ принят — заберите машину у маркера');
    return true;
  }

  // ---------------------------------------------------------------- бизнесы и недвижимость

  bizIncomePerMin() {
    let sum = 0;
    for (const b of this.businesses) if (this.bizOwned[b.id]) sum += b.income;
    return sum;
  }

  buyBusiness(id) {
    const g = this.game;
    const b = this.businesses.find((x) => x.id === id);
    if (!b) return false;
    if (this.bizOwned[id]) { g.hud.notify('Бизнес уже твой'); return false; }
    if (g.cash < b.price) { g.hud.notify(`Нужно TC ${b.price.toLocaleString('ru-RU')}`); return false; }
    g.cash -= b.price;
    this.bizOwned[id] = true;
    g.audio.cash?.();
    g.hud.notify(`Куплен бизнес: ${b.name} · +${b.income} TC/мин`);
    g.updateStats?.();
    return true;
  }

  bizSave() {
    return { owned: { ...this.bizOwned }, respect: this.gang.respect, warsWon: this.gang.warsWon, territory: this.gang.territory };
  }

  bizLoad(s) {
    if (!s) return;
    if (s.owned) this.bizOwned = { ...s.owned };
    if (this.gang) {
      if (typeof s.respect === 'number') this.gang.respect = s.respect;
      if (typeof s.warsWon === 'number') this.gang.warsWon = s.warsWon;
      if (s.territory) this.gang.territory = s.territory;
    }
  }

  // ---------------------------------------------------------------- банда «Таксочки»

  callBackup() {
    const g = this.game;
    const gang = this.gang;
    if (gang.backupCd > 0) { g.hud.notify(`Подмога будет через ${Math.ceil(gang.backupCd)} с`); return false; }
    const cost = 300;
    if (g.cash < cost) { g.hud.notify('Нужно TC 300 на подмогу'); return false; }
    g.cash -= cost;
    gang.backupCd = 25;
    const p = g.player.position;
    const rng = g.rng || Math.random;
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * Math.PI * 2;
      const x = p.x + Math.cos(a) * 2.6, z = p.z + Math.sin(a) * 2.6;
      if (g.world.isWater(x, z)) continue;
      const ped = new Ped(g.scene, g.world, rng, {
        x, z, kind: 'ally', jacket: 0x1a1c22, pants: 0x14161a, skin: 0xd8a878, hair: 0x14100c,
      });
      ped.position.set(x, g.world.groundHeight(x, z), z);
      ped.hp = 140;
      ped._allyLife = 90;
      ped._allyShotCd = 0.4 + k * 0.3;
      g.peds.push(ped);
      gang.allies.push(ped);
    }
    g.audio.cash?.();
    g.hud.notify('Таксочки на связи: двое пацанов прикрывают!');
    return true;
  }

  updateAllies(dt) {
    const g = this.game;
    const gang = this.gang;
    if (gang.backupCd > 0) gang.backupCd -= dt;
    const p = g.player.position;
    for (let i = gang.allies.length - 1; i >= 0; i--) {
      const a = gang.allies[i];
      a._allyLife -= dt;
      if (a.dead || a._allyLife <= 0) {
        gang.allies.splice(i, 1);
        if (!a.dead) { g.scene.remove(a.group); const idx = g.peds.indexOf(a); if (idx >= 0) g.peds.splice(idx, 1); }
        continue;
      }
      // цель: ближайший коп или враждебный пед в радиусе 28 м
      let target = null, best = 28;
      for (const c of g.cops) {
        if (c.dead) continue;
        const d = c.position.distanceTo(a.position);
        if (d < best) { best = d; target = c; }
      }
      if (!target) for (const ped of g.peds) {
        if (ped.dead || ped === a || ped.kind === 'ally' || ped.kind === 'cop') continue;
        if (ped.kind !== 'mafia' && ped.kind !== 'bandit') continue;
        const d = ped.position.distanceTo(a.position);
        if (d < best) { best = d; target = ped; }
      }
      a._allyShotCd -= dt;
      if (target && best < 26) {
        const dx = target.position.x - a.position.x, dz = target.position.z - a.position.z;
        a.heading = Math.atan2(dz, dx);
        a.group.rotation.y = Math.PI / 2 - a.heading;
        a.updateAnimation(dt, 0);
        if (a._allyShotCd <= 0) {
          a._allyShotCd = 0.75 + Math.random() * 0.35;
          const from = a.position.clone().add(new THREE.Vector3(0, 1.4, 0));
          const to = target.position.clone().add(new THREE.Vector3(0, 1.2, 0));
          const hit = Math.random() < 0.5;
          const end = hit ? to : to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3));
          g.spawnTracer?.(from, end);
          g.audio.shot?.('pistol');
          if (hit) {
            if (g.cops.includes(target)) {
              target.hp -= 22; target._lastHitDmg = 22;
              if (target.hp <= 0) g.killCop?.(target, from.clone().sub(to));
            } else g.hurtPed?.(target, 22, from.clone().sub(to));
          }
        }
        continue;
      }
      // следуем за игроком
      const d = Math.hypot(p.x - a.position.x, p.z - a.position.z);
      if (d > 5.5) {
        const dx = (p.x - a.position.x) / d, dz = (p.z - a.position.z) / d;
        const sp = d > 16 ? 6.4 : 4.6;
        const nx = a.position.x + dx * sp * dt, nz = a.position.z + dz * sp * dt;
        if (!g.world.isWater(nx, nz)) { a.position.x = nx; a.position.z = nz; }
        a.heading = Math.atan2(dz, dx);
        a.group.rotation.y = Math.PI / 2 - a.heading;
        a.position.y = g.world.groundHeight(a.position.x, a.position.z);
        a.updateAnimation(dt, sp);
      } else {
        a.updateAnimation(dt, 0);
      }
    }
  }

  // ---------------------------------------------------------------- такси: быстрая поездка по карте

  taxiDestList() {
    const g = this.game;
    if (g.special && g.special.onMars) return [];
    return TAXI_DESTS;
  }

  taxiFare(dest) {
    const p = this.game.player.position;
    const dist = Math.hypot(dest.x - p.x, dest.z - p.z);
    return Math.max(50, Math.round(dist * 0.6));
  }

  callTaxiTo(destId) { return this.fastTravel(destId); }

  fastTravel(destId) {
    const g = this.game;
    if (g.special && g.special.cinematic) return false;
    if (g.special && g.special.onMars) {
      g.hud.notify('Такси не летает на Марс — возвращайтесь ракетой');
      return false;
    }
    const dest = TAXI_DESTS.find((d) => d.id === destId || d.name === destId);
    if (!dest) return false;
    const fare = this.taxiFare(dest);
    if (g.cash < fare) {
      g.hud.notify(`Такси: не хватает TC ${fare - g.cash} (поездка TC ${fare})`);
      return false;
    }
    const p = g.player;
    if (p.inVehicle && p.inVehicle.kind === 'plane' && (!p.inVehicle.onGround || p.inVehicle.speed > 6)) {
      g.hud.notify('Сначала посади самолёт и сбрось скорость');
      return false;
    }
    g.cash -= fare;
    if (p.inVehicle) {
      if (p.inVehicle.kind === 'tank' || p.inVehicle.kind === 'plane' || p.inVehicle.kind === 'boat' || p.inVehicle.kind === 'jetski' || p.inVehicle.kind === 'policeboat') {
        g.exitSpecialVehicle(p.inVehicle);
      } else {
        const v = p.inVehicle;
        p.inVehicle = null;
        v.driver = 'ai-parked';
        v.speed = 0;
        if (v.driverFigure) v.driverFigure.visible = false;
      }
    }
    this.flashFade();
    const gy = g.world.groundHeight(dest.x, dest.z);
    p.position.set(dest.x, gy, dest.z);
    p.vel.set(0, 0, 0);
    p.vy = 0; p.onGround = true;
    p.group.visible = !g.firstPerson;
    g.yaw = Math.PI / 2 - dest.heading;
    g.pitch = 0.14;
    g.camDistTarget = 7.2;
    g.camDist = 7.2;
    g.camera.position.set(dest.x, gy + 4.5, dest.z + 9);
    g.hud.setSpeed(false, 0);
    g.hud.notify(`Такси «Жёлтая молния»: ${dest.name} · TC ${fare}`);
    g.audio.cash?.();
    g.updateStats?.();
    return true;
  }

  flashFade() {
    if (!this.fadeEl) {
      const el = document.createElement('div');
      el.id = 'taxifade';
      el.style.cssText = 'position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease;z-index:69;';
      document.body.appendChild(el);
      this.fadeEl = el;
    }
    const el = this.fadeEl;
    el.style.transition = 'none';
    el.style.opacity = '1';
    requestAnimationFrame(() => {
      el.style.transition = 'opacity .45s ease';
      el.style.opacity = '0';
    });
  }

  // ---------------------------------------------------------------- taxi / courier update

  updateJob(dt) {
    const j = this.job;
    if (!j) return;
    const g = this.game;
    const p = g.player;
    const pos = p.position;
    const hud = g.hud;

    if (j.type === 'taxi') {
      if (j.stage === 'car') {
        if (p.inVehicle === j.car) {
          j.stage = 'pickup';
          j.marker = j.pickup;
          this.setMarker(j.marker);
          g.audio.cash?.();
          hud.notify('Такси приняло заказ — езжайте к клиенту');
        }
        hud.setMission(j.title, j.text, j.timeText);
        return;
      }
      // если игрок вышел из такси — ждём обратно
      const inTaxi = p.inVehicle === j.car;
      const d = Math.hypot(j.marker.x - pos.x, j.marker.z - pos.z);
      if (j.stage === 'pickup') {
        hud.setMission(j.title, inTaxi ? 'Езжайте к клиенту (зелёный маркер)' : 'Сядьте обратно в такси', `TC ${j.reward}`);
        if (d < 5.2 && inTaxi) {
          j.stage = 'drop';
          j.marker = j.drop;
          this.setMarker(j.marker);
          j.time = 45 + Math.hypot(j.drop.x - pos.x, j.drop.z - pos.z) / 9;
          j.timeText = `TC ${j.reward}`;
          g.audio.cash?.();
          hud.notify('Клиент в салоне — везите до точки!');
        }
      } else if (j.stage === 'drop') {
        j.time -= dt;
        if (j.time <= 0) {
          hud.notify('Такси: клиент ушёл, время вышло');
          this.endJob(true);
          return;
        }
        hud.setMission(j.title, inTaxi ? 'Довезите клиента до маркера' : 'Сядьте обратно в такси', `${Math.ceil(j.time)} с · TC ${j.reward}`);
        if (d < 5.2 && inTaxi) {
          g.cash += j.reward;
          g.missionsDone++;
          this.stats.taxiDone++;
          g.audio.cash?.();
          hud.notify(`Такси: заказ выполнен! +TC ${j.reward}`);
          this.endJob(true);
          g.updateStats?.();
        }
      }
      return;
    }

    if (j.type === 'cardelivery') {
      const inCar = p.inVehicle === j.car;
      const d = Math.hypot(j.marker.x - pos.x, j.marker.z - pos.z);
      if (j.stage === 'find') {
        hud.setMission(j.title, inCar ? 'Авто у тебя — езжай к точке выдачи' : 'Найди автомобиль у маркера и сядь за руль', `TC ${j.reward}`);
        if (inCar) {
          const drop = this.farPoint(140, 320);
          j.stage = 'deliver';
          j.marker = drop;
          this.setMarker(drop);
          const dd = Math.hypot(drop.x - pos.x, drop.z - pos.z);
          j.time = 70 + dd / 9;
          g.audio.cash?.();
          hud.notify('Авто принято! Доставь его к оранжевому маркеру');
        }
      } else {
        j.time -= dt;
        if (j.time <= 0) {
          hud.notify('Доставка авто: время вышло, заказ отменён');
          this.endJob(true);
          return;
        }
        hud.setMission(j.title, inCar ? 'Доставь автомобиль к маркеру' : 'Сядь обратно в доставляемое авто', `${Math.ceil(j.time)} с · TC ${j.reward}`);
        if (d < 6.0 && inCar) {
          g.cash += j.reward;
          g.missionsDone++;
          this.stats.carDeliveries++;
          g.audio.cash?.();
          hud.notify(`Доставка авто: выполнено! +TC ${j.reward}`);
          this.endJob(true);
          g.updateStats?.();
        }
      }
      return;
    }

    if (j.type === 'courier') {
      const d = Math.hypot(j.marker.x - pos.x, j.marker.z - pos.z);
      if (j.stage === 'pickup') {
        hud.setMission(j.title, 'Заберите посылку в зелёном маркере', `TC ${j.reward}`);
        if (d < 3.8) {
          j.stage = 'drop';
          const pt = this.farPoint(90, 220);
          j.marker = pt;
          this.setMarker(pt);
          j.time = 70 + Math.hypot(pt.x - pos.x, pt.z - pos.z) / 7;
          g.audio.cash?.();
          hud.notify('Посылка у вас — доставьте её получателю');
        }
      } else {
        j.time -= dt;
        if (j.time <= 0) {
          hud.notify('Курьер: заказ просрочен');
          this.endJob(true);
          return;
        }
        hud.setMission(j.title, 'Доставьте посылку в зелёный маркер', `${Math.ceil(j.time)} с · TC ${j.reward}`);
        if (d < 3.8) {
          g.cash += j.reward;
          g.missionsDone++;
          this.stats.courierDone++;
          g.audio.cash?.();
          hud.notify(`Курьер: доставлено! +TC ${j.reward}`);
          this.endJob(true);
          g.updateStats?.();
        }
      }
    }
  }

  // ---------------------------------------------------------------- shop / bank / services

  buyAmmo() {
    const g = this.game;
    const cost = 150;
    if (g.cash < cost) { g.hud.notify('Недостаточно наличных'); return false; }
    g.cash -= cost;
    this.stats.shopSpent += cost;
    g.refillAmmo?.();
    g.audio.cash?.();
    g.hud.notify('Боеприпасы пополнены (-TC 150)');
    return true;
  }

  buyArmor() {
    const g = this.game;
    const p = g.player;
    if (p.armor >= 99.5) { g.hud.notify('Бронежилет уже цел'); return false; }
    const cost = 250;
    if (g.cash < cost) { g.hud.notify('Недостаточно наличных'); return false; }
    g.cash -= cost;
    this.stats.shopSpent += cost;
    p.armor = 100;
    g.audio.cash?.();
    g.hud.notify('Бронежилет +100 AR (-TC 250)');
    return true;
  }

  buyMedkit() {
    const g = this.game;
    const p = g.player;
    if (p.health >= 99.5) { g.hud.notify('Здоровье и так в норме'); return false; }
    const cost = 80;
    if (g.cash < cost) { g.hud.notify('Недостаточно наличных'); return false; }
    g.cash -= cost;
    this.stats.shopSpent += cost;
    p.health = 100;
    g.audio.cash?.();
    g.hud.notify('Аптечка: здоровье восстановлено (-TC 80)');
    return true;
  }

  bribeCost() {
    const w = this.game.wanted;
    return w > 0 ? 300 + w * 250 : 0;
  }

  bribe() {
    const g = this.game;
    if (g.wanted <= 0) { g.hud.notify('Розыск чист — взятка не нужна'); return false; }
    const cost = this.bribeCost();
    if (g.cash < cost) { g.hud.notify(`Нужно TC ${cost} на взятку`); return false; }
    g.cash -= cost;
    this.stats.bribes++;
    g.clearWanted?.();
    g.audio.cash?.();
    g.hud.notify(`Взятка принята: розыск сброшен (-TC ${cost})`);
    return true;
  }

  callDog() {
    const g = this.game;
    if (!g.dog) return;
    const p = g.player.position;
    g.dog.group.position.set(p.x + 2.2, g.world.groundHeight(p.x + 2.2, p.z + 1.4), p.z + 1.4);
    g.dog.mode = 'follow';
    g.dogTarget = null;
    g.hud.notify('Шурик прибежал на зов!');
  }

  deposit(n) {
    const g = this.game;
    if (n <= 0 || g.cash < n) { g.hud.notify('Недостаточно наличных'); return false; }
    g.cash -= n; this.bank += n;
    g.audio.cash?.();
    g.hud.notify(`Внесено на счёт: TC ${n}`);
    return true;
  }

  withdraw(n) {
    const g = this.game;
    if (n <= 0 || this.bank < n) { g.hud.notify('Недостаточно средств на счёте'); return false; }
    this.bank -= n; g.cash += n;
    g.audio.cash?.();
    g.hud.notify(`Снято со счёта: TC ${n}`);
    return true;
  }

  // ---------------------------------------------------------------- weather

  setWeather(id, duration = 110, silent = false) {
    // осадков и смены погоды нет: всегда ясно
    this.weather = 'clear';
    this.weatherTimer = 99999;
    if (!silent) this.game.hud.notify('Погода: Ясно');
    return id === 'clear';
  }

  cycleWeather() {
    this.setWeather('clear', 110, true);
    return 'clear';
  }

  weatherDef() { return WEATHER_TYPES[0]; }

  update(dt, ludmaStorm = 0) {
    const g = this.game;
    const w = g.world;

    // погода всегда ясная; storm/fog/rain обнуляются принудительно
    this.weather = 'clear';
    this.weatherK = 0;
    this.fogK = 0;
    this.stormPower = 0;
    this.rainK = 0;
    w.state.weatherK = 0;
    w.state.fogK = 0;
    w.state.stormK = 0;
    w.state.noPrecip = true;

    // пульс маркера задания
    if (this.job && this.job.marker) {
      const t = g.time;
      this.beam.material.opacity = 0.11 + Math.sin(t * 4) * 0.045;
      this.ring.rotation.z = t * 0.8;
      this.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
    }

    this.updateJob(dt);
    this.updateAllies(dt);

    // чистка машин заданий: освобождаем GPU-ресурсы и убираем брошенные далеко от игрока
    const p = g.player.position;
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const isJobCar = this.job && (this.job.car === c);
      const driven = g.player.inVehicle === c || c.driver === 'player';
      if (isJobCar || driven) continue;
      const far = c.group.position.distanceTo(p) > 280;
      c._life = (c._life || 0) + dt;
      if (far || c._life > 420 || c.wrecked && c._life > 30) {
        if (g.player.inVehicle === c) continue;
        disposeCar(c, g.scene);
        this.cars.splice(i, 1);
      }
    }

    // пассивный доход с бизнесов: раз в 60 секунд наличными
    const inc = this.bizIncomePerMin();
    if (inc > 0) {
      this.bizTimer += dt;
      if (this.bizTimer >= 60) {
        this.bizTimer -= 60;
        g.cash += inc;
        this.bizTotal += inc;
        g.audio.cash?.();
        g.hud.notify(`Бизнесы принесли доход: +TC ${inc.toLocaleString('ru-RU')}`);
        g.updateStats?.();
      }
    } else {
      this.bizTimer = 0;
    }
  }
}
