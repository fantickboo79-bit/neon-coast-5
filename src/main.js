// main.js — GTA VI Web Edition
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CITY, createWorld } from './world.js';
import {
  Player, Ped, Cop, TrafficCar, PoliceCar, Car, resolveCircle, clampToCity, clampToWorld,
  wreckCar, updateDetachedHeads, disposeCar, disposeGroup,
} from './actors.js';
import { PARKING } from './cityextra.js';
import { HUD } from './hud.js';
import { initHudConfig, renderHudEditor } from './hud_config.js';
import { AudioSys } from './audio.js';
import { Intro } from './intro.js';
import { TitleMenu, readSave, writeSave } from './title.js';
import { Dog } from './dog.js';
import { Tank, Plane } from './military.js';
import { CHARACTERS, CHARACTER_ORDER, applyCharacter } from './characters.js';
import { Heli, Boat, Jetski, PoliceBoat } from './extra.js';
import { ViewModel, attachThirdPersonWeapon } from './weapons.js';
import { Phone } from './phone.js';
import { Jobs } from './jobs.js';
import { Gore } from './gore.js';
import { SpecialPlaces, MARS_Y } from './special_places.js';
import { Neon4 } from './neon4.js';
import { WeaponWheel } from './wheel.js';
import { TouchControls } from './touch.js';
import { WEAPONS, WEAPON_ORDER } from './weaponmeta.js';
import { PVASystem } from './pva.js';
import { DealerSystem } from './dealer.js';
import { DesertQuest } from './desert.js';
import { ExtraContent } from './extracontent.js';
import { Story } from './story.js';
import { Prison } from './prison.js';
import { SkySystem } from './sky.js';
import { CityLife } from './city_life.js';
import { Pavlovy } from './pavlovy.js';
import { Port } from './port.js';
import { Mafia } from './mafia.js';
import { MarsQuests } from './marsquests.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// непрерывная проверка монтажа: не даёт проскочить сквозь тонкую стену на высокой скорости
function sweepResolve(pos, px, pz, radius, colliders, y = null) {
  const dx = pos.x - px, dz = pos.z - pz;
  const dist = Math.hypot(dx, dz);
  const steps = Math.min(16, Math.max(1, Math.ceil(dist / 0.55)));
  const inside = (x, z) => {
    for (const c of colliders) {
      if (c.minX === undefined || c.maxX === undefined) continue;
      if (y !== null && c.top !== undefined && c.top <= y) continue;
      if (y !== null && c.minY !== undefined && y + 1.6 < c.minY) continue;
      const qx = Math.min(c.maxX, Math.max(c.minX, x));
      const qz = Math.min(c.maxZ, Math.max(c.minZ, z));
      const ex = x - qx, ez = z - qz;
      if (ex * ex + ez * ez < radius * radius) return true;
    }
    return false;
  };
  for (let i = steps; i >= 1; i--) {
    const t = i / steps;
    if (inside(px + dx * t, pz + dz * t)) {
      const safe = (i - 1) / steps;
      pos.x = px + dx * safe;
      pos.z = pz + dz * safe;
      resolveCircle(pos, radius, colliders, y);
      return true;
    }
  }
  return resolveCircle(pos, radius, colliders, y);
}
// круглые коллайдеры декора (фонари, столбы, скамейки, урны, деревья): выталкивает актора из круга
function resolveDecor(pos, radius, y, colliders, out = null) {
  let hit = false;
  if (!colliders || !colliders.length) return false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (y > c.top - 0.04) continue;
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const minD = radius + c.r;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD * minD) {
      const d = Math.sqrt(d2);
      if (d < 1e-5) { pos.x += minD; }
      else {
        const push = (minD - d) / d;
        pos.x += dx * push;
        pos.z += dz * push;
      }
      if (out) { out.hit = true; out.kind = c.kind; out.x = c.x; out.z = c.z; }
      hit = true;
    }
  }
  return hit;
}
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));



class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.isTouch = (typeof window !== 'undefined') && (('ontouchstart' in window) || (navigator.maxTouchPoints > 0))
      && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    this.isMobile = this.isTouch || /Android|iPhone|iPad|Mobile/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: !this.isMobile, powerPreference: 'high-performance', preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 2400);
    this.camera.position.set(0, 3, -8);
    this.scene.add(this.camera);

    this.clock = new THREE.Clock();
    this.time = 0;
    this.paused = true;
    this.sensScale = 1;
    this.vibEnabled = true;
    this.autoFps = true;
    this._lowFpsT = 0;
    this._autoDegraded = 0;
    this._hitstop = 0;
    this._camTilt = 0;
    this._fpsAcc = 0;
    this._fpsN = 0;
    this._fpsCheckT = 0;
    this.started = false;
    this.quality = 'medium';
    if (this.isMobile) this.quality = 'ultra';
    // Пользовательские настройки графики (пауза → Настройки), переживают перезапуск.
    this.drawDist = this.isMobile ? 2000 : null;
    this.renderScale = 100;
    this.shadowsPref = true;
    this.dlss = this.isMobile;
    this.textScale = 1;
    try {
      const raw = localStorage.getItem('gta6_gfx_v2');
      if (raw) {
        const s = JSON.parse(raw);
        if (s.autoFps === false) this.autoFps = false;
        if (Number.isFinite(s.drawDist)) this.drawDist = Math.max(400, Math.min(2600, s.drawDist));
        if (Number.isFinite(s.renderScale)) this.renderScale = Math.max(60, Math.min(200, s.renderScale));
        if (typeof s.shadowsPref === 'boolean') this.shadowsPref = s.shadowsPref;
        if (typeof s.dlss === 'boolean') this.dlss = s.dlss;
        if (Number.isFinite(s.textScale)) this.textScale = Math.max(0.8, Math.min(1.6, s.textScale));
        if (['low', 'medium', 'high', 'ultra'].includes(s.quality)) this.quality = s.quality;
      }
    } catch (err) { /* damaged settings -> defaults */ }
    this.applyTextScale();

    this.keys = Object.create(null);
    this.mouse = { dx: 0, dy: 0, left: false, right: false };
    this.yaw = Math.PI * 0.5;
    this.pitch = 0.1;
    this.camDist = 7.2;
    this.camDistTarget = 7.2;
    this.lookTimer = 0;

    this.playerHeading = this.yaw;
    this.traffic = [];
    this.peds = [];
    this.cops = [];
    this.policeCars = [];
    this.tracers = [];
    this.cash = 0;
    this.cheatGod = false;
    this.cheatFly = 1;
    this.cheatSpeed = 1;
    this.cheatInfAmmo = false;
    this.wanted = 0;
    this.wantedTimer = 0;
    this.lastKnown = null;
    this.seenTimer = 0;
    this.searching = false;
    this.seenRecently = 0;
    this.policeTimer = 0;
    this.kills = 0;
    this.missionsDone = 0;
    this.damageCooldown = 0;
    this.stepTimer = 0;
    this.fireCooldown = 0;
    this.reloadTimer = 0;
    this.vehicleFireCooldown = 0;
    this.mission = null;
    this.missionCooldown = 4;
    this.firstPerson = false;
    this.danceTimer = 0;
    this.knockTimer = 0;
    this.carKnockCd = 0;
    this.rockets = [];
    this.pvaUnits = [];
    this.pvaMissiles = [];
    this.airliners = [];
    this.sky = null;
    this.dog = null;
    this.dogTarget = null;
    this.tank = null;
    this.personalTank = null;
    this.plane = null;
    this.planes = [];
    this.helis = [];
    this.waterCraft = [];
    this.policeBoats = [];
    this.policeBoatTimer = 0;
    this.specials = null;
    this.special = null;
    this.metElon = false;
    this.marsLiving = false;
    this.cinematic = false;
    this.destroyedVehicles = 0;
    this.flames = [];
    this.smokes = [];
    this._areaBoom = false;
    this.medkits = [];
    this.pickupTimer = 0;
    this.tierNotified = 0;
    this.tankFireCd = 0;
    this.tankFP = false;
    this.tankAiCd = 0;
    this.explosions = [];
    this.camShake = 0;
    this.puffs = [];
    this.charList = CHARACTER_ORDER.map((id) => CHARACTERS[id]);
    this.charId = 'alexey';
    this.charDef = CHARACTERS.alexey;
    this.focusHeight = 1.5;
    this.headHeight = 1.62;
    this.flight = false;
    this.stormTimer = 0;
    this.storm = 0;
    this.lightningTimer = 0;
    this.blackHole = null;
    this.rain = null;
    this.laser = null;
    this.crushCd = 0;
    this.carCrashCd = 0;
    this.policeCrashCd = 0;
    this.flyingTurrets = [];
    this.baseTanks = [];
    this.baseTanksSpawned = false;
    this.screamCd = 0;
    this.bhCd = 0;
    this.todValue = 0.32;
    this.raycaster = new THREE.Raycaster();
    this.tmpV = new THREE.Vector3();
    this.tmpV2 = new THREE.Vector3();
    this.bank = 0;
    this.photos = [];
    this.vm = null;
    this.phone = null;
    this.jobs = null;
    this.lookDx = 0;
    this.lookDy = 0;

    initHudConfig();
    this.hud = new HUD();
    this.audio = new AudioSys();
    this.rng = Math.random;
    this.holstered = false;
    this.wheel = new WeaponWheel(this);
    this.touch = new TouchControls(this);

    this.bindUI();
    this.bindInput();
  }

  // ------------------------------------------------------------ bootstrap

  async init() {
    const bar = this.hud.el.bar;
    const msg = this.hud.el.loadmsg;
    const step = async (pct, text) => {
      bar.style.width = pct + '%';
      msg.textContent = text;
      await frame();
      await frame();
    };

    const tips = [
      'Совет: ПРОБЕЛ в машине — ручник. Занос спасает от копов.',
      'Совет: маркер задания светится жёлтым даже сквозь здания.',
      'Совет: у полиции есть рация — уходите из зоны видимости.',
      'Совет: угнанный транспорт можно перекрасить в меню… шутка. Пока нет.',
      'Совет: стрельба на улице поднимает розыск на одну звезду.',
      'Совет: деньги за доставку зависят от дистанции маршрута.',
      'Совет: H — iPhone 7: такси, курьер, карты, камера, ИИ-ЛАБ и магазин.',
      'Совет: Пупкино — ракета на Марс, Ляпиково — люди-ляпики, Подмышкино — голодные дети.',
      'Совет: E — поговорить, накормить, запустить ракету. На Марсе найди Илона Маска.',
    ];
    let tipIdx = 0;
    const tipEl = document.getElementById('tip');
    if (tipEl) tipEl.textContent = tips[0];
    this._tipTimer = setInterval(() => {
      if (!tipEl) return;
      tipIdx = (tipIdx + 1) % tips.length;
      tipEl.textContent = tips[tipIdx];
    }, 2600);

    await step(8, 'ГЕНЕРАЦИЯ ГОРОДА…');
    this.world = createWorld(this.scene, this.renderer, this.quality);
    this.world.setClock(0.25 + this.todValue * 0.75);
    await step(42, 'ЗАСТРОЙКА КВАРТАЛОВ…');
    await frame();

    // MSAA в composer: без него при включённом bloom сцена рендерится без сглаживания
    // и тонкие линии/края вдали рябят. samples: 4 — обычное 4x сглаживание.
    const _rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { samples: 4, type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, _rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.75, 0.94);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    // DLSS-подобный апскейл: сцена рендерится в пониженном внутреннем разрешении,
    // затем кадр растягивается на нативный буфер с адаптивным контрастным шарпингом (CAS).
    this.sharpen = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        sharpness: { value: 0.62 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        uniform float sharpness;
        varying vec2 vUv;
        void main() {
          vec2 px = 1.0 / resolution;
          vec4 c = texture2D(tDiffuse, vUv);
          vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
          vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
          vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
          vec3 w = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
          vec3 blur = (n + s + e + w) * 0.25;
          vec3 detail = c.rgb - blur;
          float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
          float edge = smoothstep(0.02, 0.35, abs(lum - dot(blur, vec3(0.299, 0.587, 0.114))));
          vec3 outRgb = c.rgb + detail * sharpness * (0.55 + edge * 0.9);
          outRgb = clamp(outRgb, 0.0, 1.0);
          gl_FragColor = vec4(outRgb, c.a);
        }
      `,
    });
    this.composer.addPass(this.sharpen);

    await step(58, 'НАСЕЛЕНИЕ…');
    this.spawnPlayer();
    const lowQ = this.quality === 'low';
    this.spawnTraffic(this.isMobile ? 12 : lowQ ? 32 : 55);
    this.spawnPeds(this.isMobile ? 12 : lowQ ? 30 : 46);
    this.dog = new Dog(this.scene, this.player.position.x + 2.4, this.player.position.z + 1.6);
    // самолёты на аэродроме «Пукичево-Аэро» (ВПП вдоль X, z = -454)
    this.spawnPlanes();
    this.spawnWaterCraft();
    this.spawnCityVehicles();
    this.spawnPickups();
    await step(78, 'ПОЛИЦИЯ…');
    this.buildMarker();
    this.jobs = new Jobs(this);
    this.vm = new ViewModel(this.camera);
    this.vm.setWeapon(this.player.weapon);
    this.phone = new Phone(this);
    await step(84, 'ПОДМЫШКИНО, ЛЯПИКОВО, ПУПКИНО…');
    this.special = new SpecialPlaces(this);
    this.specials = this.special;
    // коллайдеры колонии на Марсе (y ~ 600) — resolveCircle/raycast учитывают высоту
    for (const c of this.special.marsColliders) this.world.colliders.push(c);
    this.marsQuests = new MarsQuests(this);
    this.spawnPlaceNpcs();
    await step(88, 'NEON COAST 5: ГОРОДА, БАНКИ, МАРС…');
    this.neon4 = new Neon4(this);
    this.cityLife = new CityLife(this);
    this.pavlovy = new Pavlovy(this);
    this.port = new Port(this);
    this.mafia = new Mafia(this);
    this.gore = new Gore(this);
    this.dealer = new DealerSystem(this);
    this.desert = new DesertQuest(this);
    this.pva = new PVASystem(this);
    this.extra = new ExtraContent(this);
    this.story = new Story(this);
    this.prison = new Prison(this);
    this.prison.build();
    this.drugBoost = 0;
    this.waypoint = null;
    this.ownedWeapons = new Set(['pistol', 'smg', 'shotgun', 'rifle', 'hammer']);
    this.dogMood = 50;
    this.sky = new SkySystem(this);
    this.airliners = this.sky.airliners;
    this.sky.build();
    this.prewarmEffects();
    await step(92, 'ЗАПУСК ДВИЖКА…');
    // применяем качество сразу: на medium/low bloom не нужен, pixel ratio и размер карты теней — по профилю
    this.applyQuality();
    this.hud.setCash(0);
    this.hud.setHealth(100, 0);
    this.hud.setClock(this.world.state.clock * 24);
    this.startMission();
    // Прогрев первого кадра под экраном загрузки: компиляция шейдеров, теней и пост-эффектов,
    // чтобы после появления игрока не было фриза на первом кадре.
    try {
      this.camera.position.set(this.player.position.x, this.player.position.y + 3.2, this.player.position.z + 8);
      this.camera.lookAt(this.player.position.x, this.player.position.y + 1.4, this.player.position.z);
      this.camera.updateMatrixWorld();
      this.world.update(0.016, this.player.position);
      if (this.world.syncSky) this.world.syncSky(this.camera);
      for (let i = 0; i < 2; i++) {
        if (this.bloom && this.bloom.enabled) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
      }
    } catch (e) { /* прогрев не критичен */ }

    await step(100, 'ГОТОВО');
    if (this._tipTimer) clearInterval(this._tipTimer);
    this.hud.el.loading.classList.add('hidden');
    this.title = new TitleMenu(this);
    this.intro = new Intro(this);
    this.intro.showStart();
    this.loop();
  }

  spawnPlayer() {
    this.player = new Player(this.scene, { x: 0, z: -34 });
    this.player.position.y = this.world.groundHeight(0, -34);
    this.player.maxHealth = 100;
    this.player.health = 100;
    this.player.group.rotation.y = this.yaw;
    this.playerHeading = this.yaw;
  }

  spawnTraffic(count) {
    for (let i = 0; i < count; i++) {
      const car = new TrafficCar(this.scene, this.world, this.rng);
      this.traffic.push(car);
    }
  }

  spawnPlanes() {
    // полоса ВПП: центр (735, -454), длина 250 вдоль X; самолёт ставим на z=-446 (вдали от ангара)
    const home = { x: 636, z: -446, heading: 0 };
    this.planeHome = home;
    const p1 = new Plane(this.scene, home.x, home.z, home.heading);
    p1.home = home;
    p1.group.position.y = this.world.groundHeight(home.x, home.z);
    this.plane = p1;
    this.planes = [p1];
    // ещё самолёты на перроне аэродрома: истребитель, грузовой и биплан
    const extra = [
      { x: 690, z: -386, heading: Math.PI / 2, variant: 'jet' },
      { x: 744, z: -380, heading: Math.PI / 2, variant: 'cargo' },
      { x: 794, z: -386, heading: Math.PI / 2, variant: 'biplane' },
    ];
    for (const h of extra) {
      const pl = new Plane(this.scene, h.x, h.z, h.heading, { variant: h.variant });
      pl.home = h;
      pl.parked = true;
      pl.group.position.y = this.world.groundHeight(h.x, h.z);
      this.planes.push(pl);
    }
  }

  ensurePersonalTank() {
    if (this.personalTank) return this.personalTank;
    const home = { x: -12, z: -46, heading: 0 };
    const tank = new Tank(this.scene, home.x, home.z, home.heading, { personal: true });
    tank.home = home;
    tank.owner = 'alexey';
    tank.group.position.y = this.world.groundHeight(home.x, home.z);
    resolveCircle(tank.group.position, 2.6, this.world.colliders, tank.group.position.y + 0.3);
    this.personalTank = tank;
    return tank;
  }

  spawnWaterCraft() {
    const w = this.world;
    if (!w || !w.docks) return;
    const addBoat = (x, z, heading, style) => {
      const b = new Boat(this.scene, x, z, heading, style);
      b.group.position.y = (w.waterY ?? -0.55) + 0.12;
      this.waterCraft.push(b);
      return b;
    };
    const addSki = (x, z, heading, color) => {
      const s = new Jetski(this.scene, x, z, heading, color);
      s.group.position.y = (w.waterY ?? -0.55) + 0.1;
      this.waterCraft.push(s);
      return s;
    };
    const colors = [0xffcf4a, 0xff3f9a, 0x22c8e8, 0x9be02a, 0xff7a1e];
    const islands = w.islands || [];
    const prisonIsl = islands.find((i) => i.name === 'Чёрный Дельфин');
    w.docks.forEach((dock) => {
      const alongX = dock.axis === 'x';
      // причал острова? ищем ближайший остров в радиусе причала
      let owner = null, ownerIdx = -1, best = Infinity;
      if (!dock.city) {
        islands.forEach((isl, i) => {
          const d = Math.hypot(dock.x - isl.x, dock.z - isl.z);
          if (d < isl.r + 80 && d < best) { best = d; owner = isl; ownerIdx = i; }
        });
      }
      // направление «в море» вдоль причала
      const along = alongX
        ? (Math.sign(dock.x - (owner ? owner.x : 0)) || 1)
        : (Math.sign(dock.z - (owner ? owner.z : 0)) || 1);
      const heading = alongX ? (along > 0 ? 0 : Math.PI) : (along > 0 ? Math.PI / 2 : -Math.PI / 2);
      const dx = alongX ? along : 0, dz = alongX ? 0 : along;
      const sx = alongX ? 0 : 1, sz = alongX ? 1 : 0; // перпендикуляр к причалу
      const halfW = dock.w / 2;
      // катер у борта со стороны -s, гидроцикл с противоположной
      const boatSide = -(halfW + 1.9), skiSide = halfW + 1.35;
      const outBoat = dock.len * 0.16, outSki = -dock.len * 0.1;
      const bx = dock.x + dx * outBoat + sx * boatSide;
      const bz = dock.z + dz * outBoat + sz * boatSide;
      const isPrison = !!(prisonIsl && owner === prisonIsl);
      const isSettlement = !dock.city && !owner;
      if (isPrison) {
        // выделенный катер у пирса тюрьмы: жёлтый, с лучом и кольцом-маркером
        const b = addBoat(bx, bz, heading, 3);
        b.prisonFerry = true;
        const grp = new THREE.Group();
        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xffd24a, transparent: true, opacity: 0.2,
          side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 30, 20, 1, true), beamMat);
        beam.position.y = 15;
        grp.add(beam);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xffd24a, transparent: true, opacity: 0.85,
          side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 4.2, 36), ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.3;
        grp.add(ring);
        grp.position.set(bx, w.waterY ?? -0.55, bz);
        this.scene.add(grp);
        this.prisonBoatMarker = { group: grp, beam, ring, x: bx, z: bz };
        if (w.pois) w.pois.prisonBoat = { x: bx, z: bz, name: 'КАТЕР · ОСТРОВ ТЮРЬМЫ' };
        const jx = dock.x + dx * outSki - sx * skiSide, jz = dock.z + dz * outSki - sz * skiSide;
        addSki(jx, jz, heading, colors[1]);
        return;
      }
      const style = dock.city ? (alongX ? 1 : 0) : (ownerIdx >= 0 ? (ownerIdx + 1) % 4 : 2);
      addBoat(bx, bz, heading, style);
      if (!isSettlement) {
        const jx = dock.x + dx * outSki - sx * skiSide;
        const jz = dock.z + dz * outSki - sz * skiSide;
        addSki(jx, jz, heading, colors[Math.max(0, ownerIdx) % colors.length]);
      }
    });
  }

  // парк техники: 3-этажная парковка + уличные мото/квадро/авто у бордюров
  spawnCityVehicles() {
    const w = this.world;
    if (!w) return;
    const park = (type, color, x, y, z, heading) => {
      const car = new Car(this.scene, type, color, { x, z, heading });
      car.driver = 'ai-parked';
      car.speed = 0;
      car.group.position.set(x, y, z);
      car.group.rotation.y = Math.PI / 2 - heading;
      this.traffic.push(car);
      return car;
    };
    let seed = 4242;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const palette = [0xe03a2a, 0x2ad0c8, 0xff7a1e, 0x2a6cff, 0xff3f8a, 0xf2d23a, 0xdedede, 0x22262b, 0x9be02a, 0x8c1f1f, 0x5a2b6b, 0x1b6b78];
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

    // ── парковка на 180,180: три этажа, плиты на 0.50 / 3.92 / 7.42
    const px = PARKING.x, pz = PARKING.z, lvl = 3.5, base = 0.42;
    const floorY = [base + 0.08, base + lvl, base + lvl * 2];
    const bayX = [-22, -11, 0, 11, 22].map((m) => px + m);
    const carTypes = ['sedan', 'sport', 'suv', 'muscle', 'van', 'pickup', 'super', 'taxi'];
    const bikeTypes = ['moto', 'moto', 'quad'];
    const plan = [
      // 1 этаж: обычные, спорт, мото, квадро, пикап
      [['sedan', 0, 0], ['sport', 2, 0], ['suv', 4, 0], ['moto', 1, 0], ['quad', 3, 0],
       ['taxi', 0, 1], ['muscle', 2, 1], ['van', 3, 1], ['moto', 4, 1], ['super', 1, 1]],
      // 2 этаж: фургоны, масл, супер, квадро, мото, седаны
      [['van', 1, 0], ['muscle', 3, 0], ['super', 0, 0], ['quad', 2, 0], ['moto', 4, 0],
       ['sedan', 1, 1], ['sport', 3, 1], ['suv', 4, 1], ['quad', 0, 1], ['moto', 2, 1]],
      // 3 этаж: пикапы, такси, мото, квадро, спорт, седан
      [['pickup', 2, 0], ['taxi', 4, 0], ['moto', 0, 0], ['quad', 1, 0], ['sport', 3, 0],
       ['super', 2, 1], ['suv', 0, 1], ['sedan', 4, 1], ['moto', 1, 1], ['muscle', 3, 1]],
    ];
    plan.forEach((floor, fi) => {
      floor.forEach(([type, bi, row]) => {
        const x = bayX[bi];
        const z = pz + (row === 0 ? -17.6 : 17.6);
        const heading = row === 0 ? -Math.PI / 2 : Math.PI / 2;
        park(type, pick(palette), x, floorY[fi], z, heading);
      });
    });

    // ── уличная парковка: вдоль бордюров городских улиц
    const roadLine = (i) => -405 + 90 * i;
    const streetSpots = [
      // [тип, ось дороги ('x' — дорога вдоль X, 'z' — вдоль Z), индекс дороги, координата вдоль дороги, сторона ±1]
      ['moto', 'z', 3, -350, 1], ['moto', 'z', 4, -280, -1], ['quad', 'z', 6, -100, 1],
      ['moto', 'x', 5, 30, -1], ['sport', 'x', 4, 130, 1], ['quad', 'z', 7, 330, -1],
      ['moto', 'z', 2, 150, 1], ['moto', 'x', 6, -300, 1], ['quad', 'x', 2, -120, -1],
      ['van', 'z', 5, 60, -1], ['suv', 'x', 7, 270, -1], ['pickup', 'z', 8, -230, 1],
      ['moto', 'x', 3, 300, -1], ['quad', 'z', 1, 110, -1], ['muscle', 'x', 8, 10, 1],
    ];
    for (const [type, axis, line, along, side] of streetSpots) {
      const road = roadLine(line);
      let x, z, heading;
      if (axis === 'z') {
        x = road + side * 7.7; z = along;
        heading = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        z = road + side * 7.7; x = along;
        heading = side > 0 ? Math.PI : 0;
      }
      if (w.isWater(x, z)) continue;
      const gy = w.groundHeight(x, z);
      // не ставим вплотную к зданиям/колоннам
      let blocked = false;
      for (const c of w.colliders) {
        if (c.minX === undefined) continue;
        if (x > c.minX - 1.4 && x < c.maxX + 1.4 && z > c.minZ - 1.4 && z < c.maxZ + 1.4) { blocked = true; break; }
      }
      if (blocked) continue;
      park(type, pick(palette), x, gy, z, heading);
    }
  }

  spawnPickups() {
    const w = this.world;
    if (!w || !w.blocks) return;
    const make = (x, z, type) => {
      const gy = w.groundHeight(x, z);
      const y = gy + 1.15;
      const group = new THREE.Group();
      const heal = type === 'medkit';
      const boxMat = new THREE.MeshStandardMaterial({
        color: heal ? 0xf4f6f8 : 0x1d4ed8, roughness: 0.45, metalness: 0.3,
        emissive: heal ? 0xff4466 : 0x2f7bff, emissiveIntensity: 0.42,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.62), boxMat);
      body.castShadow = true;
      group.add(body);
      const crossMat = new THREE.MeshBasicMaterial({ color: heal ? 0xff2a4a : 0xbfe6ff, toneMapped: false });
      const cross = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.65), crossMat);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.65), crossMat);
      cross.add(c1, c2);
      if (!heal) cross.rotation.z = Math.PI / 4;
      group.add(cross);
      group.position.set(x, y, z);
      this.scene.add(group);
      const beamMat = new THREE.MeshBasicMaterial({
        color: heal ? 0x58f2a0 : 0x6fb6ff, transparent: true, opacity: 0.16,
        side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
      });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 6.5, 16, 1, true), beamMat);
      beam.position.set(x, gy + 3.4, z);
      beam.visible = false;
      this.scene.add(beam);
      this.medkits.push({ x, z, y, type, active: false, respawn: 0, group, beam, baseY: y });
    };
    const spots = [];
    for (const b of w.blocks) {
      spots.push({ x: b.x, z: b.z, park: b.park });
    }
    // перемешиваем детерминированно
    let seed = 1337;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const freeSpot = (x, z) => {
      if (Math.abs(x) > CITY.half - 12 || Math.abs(z) > CITY.half - 12) return false;
      if (w.isRoad && w.isRoad(x, z)) return false;
      for (const c of w.colliders) {
        if (x > c.minX - 1.5 && x < c.maxX + 1.5 && z > c.minZ - 1.5 && z < c.maxZ + 1.5) return false;
      }
      return true;
    };
    const pickSpot = (s, minGap) => {
      for (let a = 0; a < 16; a++) {
        const angle = rnd() * Math.PI * 2;
        const rad = 30.6 + rnd() * 3.0;
        const x = s.x + Math.cos(angle) * rad;
        const z = s.z + Math.sin(angle) * rad;
        if (!freeSpot(x, z)) continue;
        if (this.medkits.some((k) => Math.abs(k.x - x) < minGap && Math.abs(k.z - z) < minGap)) continue;
        return { x, z };
      }
      return null;
    };
    // аптечки: парки в приоритете, потом любые кварталы (на тротуаре у края)
    const sorted = [...spots].sort((a, b) => Number(b.park) - Number(a.park));
    let placed = 0;
    for (const s of sorted) {
      if (placed >= 14) break;
      const pt = pickSpot(s, 26);
      if (!pt) continue;
      make(pt.x, pt.z, 'medkit');
      placed++;
    }
    let armorPlaced = 0;
    for (const s of sorted) {
      if (armorPlaced >= 6) break;
      const pt = pickSpot(s, 26);
      if (!pt) continue;
      make(pt.x, pt.z, 'armor');
      armorPlaced++;
    }
    for (const k of this.medkits) { k.active = true; k.group.visible = true; k.beam.visible = true; }
  }

  spawnPeds(count) {
    for (let i = 0; i < count; i++) {
      const ped = new Ped(this.scene, this.world, this.rng);
      // place near player so the street feels alive
      const a = this.rng() * Math.PI * 2;
      const r = 20 + this.rng() * 90;
      ped.position.x = clamp(this.player.position.x + Math.cos(a) * r, -CITY.half + 20, CITY.half - 20);
      ped.position.z = clamp(this.player.position.z + Math.sin(a) * r, -CITY.half + 20, CITY.half - 20);
      ped.position.y = this.world.groundHeight(ped.position.x, ped.position.z);
      this.peds.push(ped);
    }
  }

  spawnPlaceNpcs() {
    // люди на аэродроме и военной базе — живут при своих местах (_home: без телепорта-респавна)
    const spots = [
      { x: 676, z: -430, kind: 'mechanic', n: 3, r: 22 },
      { x: 712, z: -392, kind: 'pilot', n: 2, r: 16 },
      { x: -420, z: 640, kind: 'soldier', n: 32, r: 58 },
      { x: -460, z: 600, kind: 'soldier', n: 14, r: 30 },
      { x: 45, z: 45, kind: 'homeless', n: 4, r: 18 },
      { x: -135, z: 45, kind: 'homeless', n: 3, r: 16 },
      { x: 135, z: -135, kind: 'homeless', n: 3, r: 17 },
    ];
    for (const s of spots) {
      for (let i = 0; i < s.n; i++) {
        const a = (i / s.n) * Math.PI * 2;
        const px = s.x + Math.cos(a) * s.r;
        const pz = s.z + Math.sin(a) * s.r;
        const ped = new Ped(this.scene, this.world, this.rng, {
          kind: s.kind, x: px, z: pz,
          jacket: s.kind === 'soldier' ? 0x4d5a34 : s.kind === 'pilot' ? 0x24344e : s.kind === 'homeless' ? 0x5a5245 : 0x3a3f46,
          pants: s.kind === 'soldier' ? 0x3d472a : s.kind === 'homeless' ? 0x3b382f : 0x22262e,
        });
        ped._home = true;
        ped.position.set(px, this.world.groundHeight(px, pz), pz);
        const hx = s.x, hz = s.z, hr = s.r + 4;
        ped.pickTarget = () => {
          const a2 = Math.random() * Math.PI * 2, rr = 3 + Math.random() * hr;
          ped.target.set(hx + Math.cos(a2) * rr, 0, hz + Math.sin(a2) * rr * 0.7);
        };
        this.peds.push(ped);
      }
    }
  }

  buildMarker() {
    const geo = new THREE.CylinderGeometry(2.6, 2.6, 34, 24, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffcf4a, transparent: true, opacity: 0.14,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    });
    this.markerBeam = new THREE.Mesh(geo, mat);
    this.markerBeam.position.y = 17;
    this.markerBeam.visible = false;
    this.scene.add(this.markerBeam);

    const ringGeo = new THREE.RingGeometry(2.0, 2.9, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffcf4a, transparent: true, opacity: 0.7,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    });
    this.markerRing = new THREE.Mesh(ringGeo, ringMat);
    this.markerRing.rotation.x = -Math.PI / 2;
    this.markerRing.position.y = 0.3;
    this.markerRing.visible = false;
    this.scene.add(this.markerRing);
  }

  // ------------------------------------------------------------ UI

  bindUI() {
    const el = this.hud.el;
    const $ = (id) => document.getElementById(id);
    $('btn-play').onclick = () => this.pause(false);
    $('btn-restart').onclick = () => {
      try { localStorage.removeItem('gta6_save_v1'); } catch (e) { /* ignore */ }
      window.location.reload();
    };
    const toTitle = $('btn-to-title');
    if (toTitle) toTitle.onclick = () => this.returnToTitle();
    const cancel = $('btn-exit-cancel');
    if (cancel) cancel.onclick = () => this.pause(false);
    const pauseBtn = $('btn-pause');
    if (pauseBtn) pauseBtn.onclick = () => { if (this.started && !this.paused) this.pause(true); };
    const pauseClose = $('pause-close');
    if (pauseClose) {
      const closePause = (e) => { e.preventDefault(); e.stopPropagation(); this.pause(false); };
      pauseClose.addEventListener('pointerdown', closePause);
      pauseClose.addEventListener('click', (e) => { e.preventDefault(); });
    }
    const openMapFromPause = () => {
      this.pause(false);
      if (!this.hud.bigMapOpen) this.hud.toggleBigMap(this);
    };
    if ($('btn-pause-map')) $('btn-pause-map').onclick = openMapFromPause;
    if ($('btn-settings-map')) $('btn-settings-map').onclick = openMapFromPause;
    const saveFromPause = () => {
      this.saveGame();
      this.hud.notify('Игра сохранена');
      this.audio.uiOpen?.();
      const b = $('btn-pause-save');
      if (b) { b.classList.add('saved'); setTimeout(() => b.classList.remove('saved'), 900); }
    };
    if ($('btn-pause-save')) $('btn-pause-save').onclick = saveFromPause;
    if ($('btn-settings-save')) $('btn-settings-save').onclick = saveFromPause;
    if ($('btn-pause-help')) $('btn-pause-help').onclick = () => {
      const box = $('controls-box');
      if (box) { box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash'); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    };
    document.querySelectorAll('#pause-tabs button').forEach((b) => {
      b.onclick = () => this.pauseTab(b.dataset.ptab);
    });
    $('quality').onchange = (e) => this.setQuality(e.target.value);
    const dd = $('drawdist'), ddV = $('drawdist-v');
    if (dd) dd.oninput = (e) => {
      const v = Number(e.target.value);
      this.drawDist = v;
      if (ddV) ddV.textContent = v + ' м';
      this.applyQuality();
      this.saveGfxSettings();
    };
    const rr = $('renderres'), rrV = $('renderres-v');
    if (rr) rr.oninput = (e) => {
      const v = Number(e.target.value);
      this.renderScale = v;
      if (rrV) rrV.textContent = v + '%';
      this.applyQuality();
      this.saveGfxSettings();
    };
    const sh = $('shadows');
    if (sh) sh.onchange = (e) => {
      this.shadowsPref = e.target.checked;
      this.applyQuality();
      this.saveGfxSettings();
    };
    const dl = $('dlss');
    if (dl) dl.onchange = (e) => {
      this.dlss = e.target.checked;
      this.applyQuality();
      this.saveGfxSettings();
    };
    const ts = $('textscale'), tsV = $('textscale-v');
    if (ts) ts.oninput = (e) => {
      const v = Number(e.target.value);
      this.textScale = v / 100;
      if (tsV) tsV.textContent = v + '%';
      this.applyTextScale();
      this.saveGfxSettings();
    };
    const vol = $('volume'), volV = $('volume-v');
    if (vol) vol.oninput = (e) => {
      this.audio.setVolume(Number(e.target.value) / 100);
      if (volV) volV.textContent = e.target.value;
    };
    const sens = $('sens'), sensV = $('sens-v');
    if (sens) sens.oninput = (e) => {
      this.sensScale = Number(e.target.value) / 100;
      if (sensV) sensV.textContent = e.target.value + '%';
    };
    const af = $('autofps');
    if (af) af.onchange = (e) => { this.autoFps = e.target.checked; this.saveGfxSettings(); };
    const vib = $('vibro');
    if (vib) vib.onchange = (e) => { this.vibEnabled = e.target.checked; };
    const tc = $('touchctl');
    if (tc) tc.onchange = (e) => {
      if (this.touch) this.touch.setEnabled(e.target.checked);
      else this.touchForce = e.target.checked;
    };
    this._bindTouchScroll(document.querySelector('.pause-main'));
    this.renderPauseChars();
    this.updateStats();
    this.syncCharButtons();
  }

  // Ручной скролл для touch: body { touch-action:none } глушит нативный скролл в WKWebView.
  _bindTouchScroll(el) {
    if (!el) return;
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      drag = { id: e.pointerId, y: e.clientY, top: el.scrollTop, moved: 0 };
    }, { passive: true });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > drag.moved) drag.moved = Math.abs(dy);
      if (drag.moved > 6) {
        el.scrollTop = drag.top - dy;
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      if (moved > 8) {
        const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        el.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => el.removeEventListener('click', swallow, true), 350);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', end);
  }

  pauseTab(name) {
    const tabs = document.querySelectorAll('#pause-tabs button');
    tabs.forEach((b) => b.classList.toggle('on', b.dataset.ptab === name));
    document.querySelectorAll('.ppanel').forEach((p) => p.classList.toggle('on', p.dataset.ppanel === name));
    if (name === 'character') this.renderPauseChars();
    if (name === 'hud') this.renderHudPanel();
    this.audio.uiOpen?.();
  }

  renderHudPanel() {
    const box = document.getElementById('pause-hud-editor');
    if (box) renderHudEditor(box);
  }

  renderPauseChars() {
    const grid = document.getElementById('pause-chars');
    if (!grid) return;
    const chars = this.charList || [];
    grid.innerHTML = chars.map((c) => `
      <button class="pchar${c.id === this.charId ? ' on' : ''}" data-char="${c.id}" style="--c:${c.color || '#ffb347'}">
        <span class="pk">ВЫБРАН</span>
        <div class="sw"></div>
        <div class="bd">${c.id === 'alexey' ? 'ОСНОВНОЙ ГЕРОЙ' : c.id === 'chop' ? 'ЛЕГЕНДА РАЙОНА' : c.id === 'ludma' ? 'СУПЕРСИЛА' : c.id === 'badym' ? 'БОГАТЕЙ' : 'ПЁС-ГИГАНТ'}</div>
        <h4>${c.name}</h4>
        <div class="rl">${c.role}</div>
        <ul>${(c.abilities || []).slice(0, 3).map((a) => `<li>${a}</li>`).join('')}</ul>
      </button>`).join('');
    grid.querySelectorAll('.pchar').forEach((b) => {
      b.onclick = () => {
        this.switchCharacter(b.dataset.char);
        this.renderPauseChars();
        this.syncCharButtons();
        this.syncPauseUI();
      };
    });
    this.syncCharButtons();
  }

  returnToTitle() {
    this.saveGame();
    try { sessionStorage.setItem('nc_skip_intro', '1'); } catch (e) { /* ignore */ }
    window.location.reload();
  }

  syncPauseUI() {
    const $ = (id) => document.getElementById(id);
    const cash = $('pause-cash');
    if (cash) cash.textContent = `TC ${Math.round(this.cash || 0).toLocaleString('ru-RU')}`;
    const t = $('pause-time');
    if (t) {
      const s = Math.floor(this.time || 0);
      t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }
    const w = $('pause-wanted');
    if (w) w.textContent = this.wanted > 0 ? '★'.repeat(this.wanted) + '☆'.repeat(6 - this.wanted) : 'ЧИСТ';
    const sub = $('pause-sub');
    if (sub && this.mission) {
      sub.textContent = `Задание: ${this.mission.kind === 'delivery' ? 'доставка груза' : this.mission.kind || 'в пути'} · до цели ${Math.round(Math.hypot((this.mission.marker?.x || 0) - this.player.position.x, (this.mission.marker?.z || 0) - this.player.position.z))} м`;
    }
    const s2 = $('pause-stats2');
    if (s2) s2.textContent = `Здоровье: ${Math.round(this.player.health)} / ${this.player.maxHealth} · Броня: ${Math.round(this.player.armor || 0)} · Розыск: ${this.wanted}/6 · Заданий: ${this.missionsDone} · Убийств: ${this.kills}`;
    const q = $('quality');
    if (q) q.value = this.quality;
    const dd = $('drawdist'), ddV = $('drawdist-v');
    if (dd) {
      const far = Math.round(this.drawDist || (this.camera && this.camera.far) || 900);
      dd.value = String(Math.max(400, Math.min(2600, far)));
      if (ddV) ddV.textContent = dd.value + ' м';
    }
    const rr = $('renderres'), rrV = $('renderres-v');
    if (rr) {
      rr.value = String(this.renderScale || 100);
      if (rrV) rrV.textContent = rr.value + '%';
    }
    const sh = $('shadows');
    if (sh) sh.checked = this.shadowsPref === null || this.shadowsPref === undefined ? this.quality !== 'low' : !!this.shadowsPref;
    const dl = $('dlss');
    if (dl) dl.checked = !!this.dlss;
    const ts = $('textscale'), tsV = $('textscale-v');
    if (ts) {
      const v = Math.round((this.textScale || 1) * 100);
      ts.value = String(v);
      if (tsV) tsV.textContent = v + '%';
    }
    const vol = $('volume'), volV = $('volume-v');
    if (vol) { vol.value = Math.round((this.audio?.volume ?? 0.65) * 100); if (volV) volV.textContent = vol.value; }
    const sens = $('sens'), sensV = $('sens-v');
    if (sens) { const v = Math.round((this.sensScale || 1) * 100); sens.value = String(v); if (sensV) sensV.textContent = v + '%'; }
    const af = $('autofps');
    if (af) af.checked = this.autoFps !== false;
    const vib = $('vibro');
    if (vib) vib.checked = this.vibEnabled !== false;
    const tc = $('touchctl');
    if (tc) tc.checked = !!(this.touch && this.touch.enabled);
    this.syncCharButtons();
  }

  syncCharButtons() {
    document.querySelectorAll('#pause-chars button[data-char]').forEach((b) => {
      b.classList.toggle('on', b.dataset.char === this.charId);
    });
  }

  switchCharacter(id) {
    if (!CHARACTERS[id] || id === this.charId) return;
    const p = this.player;
    if (p && p.inVehicle) this.exitSpecialVehicle(p.inVehicle);
    applyCharacter(this, id);
    this.refreshWeaponRig();
    this.syncCharButtons();
    this.hud.setCharacter(this.charDef);
    this.hud.notify(`Персонаж: ${this.charDef.name} — ${this.charDef.role}`);
    if (id === 'alexey') {
      const t = this.ensurePersonalTank();
      if (t) this.hud.notify('Алексей: личный танк с золотой отделкой ждёт у старта');
    }
  }

    // колесо оружия: короткое нажатие Tab — убрать/достать оружие, удержание — выбор
    closeWeaponWheel() {
      const w = this.wheel;
      if (!w || !w.open) return;
      const held = performance.now() - w.openedAt;
      const picked = w.pick();
      const moved = w.moved;
      w.hide();
      if (!moved && held < 240) {
        this.holstered = !this.holstered;
        this.hud.notify(this.holstered ? 'Оружие убрано' : `${WEAPONS[this.player.weapon].name} в руках`);
        this.audio.uiOpen?.();
        return;
      }
      if (picked) {
        this.holstered = false;
        if (this.player.weapon !== picked) this.switchWeapon(picked);
      }
    }

  switchWeapon(key) {
    const p = this.player;
    if (!WEAPONS[key] || p.weapon === key) return;
    if (key === 'pva') {
      if (!this.pva || !this.pva.hasPVA) {
        this.hud.notify('ПВО «Оса» нет в инвентаре — забери комплекс в пустыне');
        return;
      }
    } else if (this.ownedWeapons && !this.ownedWeapons.has(key)) {
      this.hud.notify(`${WEAPONS[key].name} не куплен — сходи в Магазин`);
      return;
    }
    this.holstered = false;
    const old = p.weapon;
    p.weapon = key;
    const w = WEAPONS[key];
    if (!p._ammoStore) p._ammoStore = {};
    p._ammoStore[old] = { ammo: p.ammo, reserve: p.reserve };
    const st = p._ammoStore[key];
    if (st) { p.ammo = st.ammo; p.reserve = st.reserve; }
    else { p.ammo = w.mag; p.reserve = w.reserve; }
    p.reloading = 0;
    this.hud.setWeapon(true, p.ammo, p.reserve, w.name);
    this.hud.setWeaponSlot(key);
    this.refreshWeaponRig();
    this.audio.weaponSwitch?.();
    if (key === 'pva') this.hud.notify('ПВО «Оса»: F — поставить комплекс снаружи, затем F — сесть за пульт');
    else this.hud.notify(`${w.name} · ${p.ammo}/${p.reserve}`);
  }

  refillAmmo() {
    const p = this.player;
    if (!p._ammoStore) p._ammoStore = {};
    for (const k of WEAPON_ORDER) {
      const w = WEAPONS[k];
      p._ammoStore[k] = { ammo: w.mag, reserve: w.reserve };
    }
    const cur = WEAPONS[p.weapon];
    p.ammo = cur.mag;
    p.reserve = cur.reserve;
    p.reloading = 0;
    this.hud.setWeapon(true, p.ammo, p.reserve, cur.name);
  }

  clearWanted() {
    this.wanted = 0;
    this.wantedTimer = 0;
    this.tierNotified = 0;
    this.searching = false;
    this.seenTimer = 0;
    this.lastKnown = null;
    this.clearPolice();
    this.hud.setWanted(0);
    this.hud.setSearching(false);
  }

  setQuality(q) {
    this.quality = q;
    this.applyQuality();
    this.syncMenuControls();
    this.syncPauseUI();
    this.saveGfxSettings();
  }

  setTod(v) {
    this.todValue = clamp(v, 0, 1);
    if (this.world) this.world.setClock(0.25 + this.todValue * 0.75);
    this.syncMenuControls();
  }

  syncMenuControls() {
    const q = document.getElementById('quality');
    if (q && q.value !== this.quality) q.value = this.quality;
    const vol = document.getElementById('volume');
    if (vol) vol.value = String(Math.round(this.audio.volume * 100));
    const tod = document.getElementById('tod');
    if (tod) tod.value = String(Math.round(this.todValue * 100));
  }

  // старт из главного меню (СЮЖЕТНЫЙ РЕЖИМ / ЗАГРУЗИТЬ ИГРУ)
  startFromTitle(characterId = null) {
    if (this.title) this.title.hide();
    const id = characterId || this.pendingChar || this.charId || 'alexey';
    applyCharacter(this, id);
    this.startGame();
    if (this.story && !this.story.done) this.story.start();
    const nm = this.charDef.name;
    this.hud.notify(`Добро пожаловать в Пукичево — ${nm}`);
    if (id === 'alexey') {
      const t = this.ensurePersonalTank();
      if (t && !t.wrecked) this.hud.notify('Личный танк Алексея ждёт рядом (слева на дороге). F — сесть');
    }
    this.refreshWeaponRig();
    // компиляция материалов выбранного персонажа/оружия в момент старта, а не на первом кадре
    try { this.renderer.compile(this.scene, this.camera); } catch (e) { /* прогрев не критичен */ }
  }

  refreshWeaponRig() {
    const p = this.player;
    if (!p) return;
    if (this.vm) this.vm.setWeapon(p.weapon);
    if (p.armR && p.rig !== 'dog' && this.charId !== 'chop') attachThirdPersonWeapon(p, p.weapon);
  }

  saveGame() {
    writeSave({
      cash: this.cash, bank: this.jobs ? this.jobs.bank : this.bank || 0,
      missionsDone: this.missionsDone, kills: this.kills,
      tod: this.todValue, quality: this.quality, character: this.charId,
      weather: this.jobs ? this.jobs.weather : 'clear',
      phone: this.phone ? this.phone.saveState() : null, v: 3,
      ownedWeapons: this.ownedWeapons ? [...this.ownedWeapons] : null,
      story: this.story ? { chapter: this.story.chapter, done: this.story.done } : null,
      zhenya: this.special ? { done: !!this.special.zhenyaDone } : null,
      biz: this.jobs ? this.jobs.bizSave() : null,
      pavlovy: this.pavlovy ? { done: !!this.pavlovy.done } : null,
      port: this.port ? this.port.save() : null,
      mafia: this.mafia ? this.mafia.save() : null,
      marsQuests: this.marsQuests ? this.marsQuests.saveData() : null,
    });
  }

  loadSave() {
    const s = readSave();
    if (!s) return false;
    this.cash = s.cash || 0;
    this.missionsDone = s.missionsDone || 0;
    this.kills = s.kills || 0;
    if (typeof s.tod === 'number') this.setTod(s.tod);
    if (s.quality) this.setQuality(s.quality);
    if (s.character && CHARACTERS[s.character]) this.pendingChar = s.character;
    if (this.jobs) {
      this.jobs.bank = s.bank || 0;
      if (s.weather) this.jobs.setWeather(s.weather, 120, true);
    }
    if (this.phone && s.phone) this.phone.loadState(s.phone);
    if (s.ownedWeapons && this.ownedWeapons) this.ownedWeapons = new Set(s.ownedWeapons);
    if (s.story && this.story) { this.story.chapter = s.story.chapter || 0; this.story.done = !!s.story.done; }
    if (this.special && s.zhenya && s.zhenya.done) this.special.setZhenyaDone(true, true);
    if (this.jobs && s.biz) this.jobs.bizLoad(s.biz);
    if (this.pavlovy && s.pavlovy) this.pavlovy.loadDone(!!s.pavlovy.done);
    if (this.port && s.port) this.port.load(s.port);
    if (this.mafia && s.mafia) this.mafia.load(s.mafia);
    if (this.marsQuests && s.marsQuests) this.marsQuests.loadData(s.marsQuests);
    this.updateStats();
    return true;
  }

  updateStats() {
    const s = document.getElementById('stats');
    if (s) {
      s.textContent = `Деньги: TC ${this.cash.toLocaleString('ru-RU')} · Заданий: ${this.missionsDone} · Убийств: ${this.kills}`;
    }
  }

  // ------------------------------------------------------------ читы (приложение «Читы» в телефоне)
  repairPlayerVehicle() {
    const v = this.player && this.player.inVehicle;
    if (!v) return false;
    if (v.kind === 'tank') { v.health = v.maxHealth || 420; v.wrecked = false; v.burning = 0; return true; }
    if (typeof v.maxHealth !== 'number' || !v.maxHealth) v.maxHealth = 150;
    v.health = v.maxHealth;
    v.engineDead = false;
    v.wrecked = false;
    v.burning = 0;
    if (v.glassMesh) v.glassMesh.visible = true;
    if (typeof v.updatePartsState === 'function') v.updatePartsState();
    return true;
  }

  applyCheat(raw) {
    const code = String(raw || '').trim().toUpperCase();
    const p = this.player;
    const ok = (msg) => {
      this.audio.cheatActivate?.();
      this.hud.notify(msg);
      this.updateStats();
      return { ok: true, msg };
    };
    const bad = (msg = 'Неизвестный код. Смотри список кодов в приложении') => {
      this.audio.cheatDenied?.();
      return { ok: false, msg };
    };
    switch (code) {
      case 'HESOYAM': {
        this.cash += 250000;
        p.health = p.maxHealth || 100;
        p.armor = 100;
        this.repairPlayerVehicle();
        return ok('ЧИТ HESOYAM: +TC 250 000, здоровье, броня, ремонт машины');
      }
      case 'CASHFLOW': {
        this.cash += 1000000;
        return ok('ЧИТ CASHFLOW: +TC 1 000 000');
      }
      case 'HEALME': {
        p.health = p.maxHealth || 100;
        p.armor = 100;
        this.audio.heal?.();
        return ok('ЧИТ HEALME: здоровье и броня восстановлены');
      }
      case 'GODMODE': {
        this.cheatGod = !this.cheatGod;
        return ok(`ЧИТ GODMODE: бессмертие ${this.cheatGod ? 'ВКЛЮЧЕНО' : 'ВЫКЛЮЧЕНО'}`);
      }
      case 'FASTFLIGHT': {
        this.cheatFly = this.cheatFly > 1 ? 1 : 3;
        return ok(`ЧИТ FASTFLIGHT: скорость полёта Лудмы x${this.cheatFly}`);
      }
      case 'SPEEDY': {
        this.cheatSpeed = this.cheatSpeed > 1 ? 1 : 2;
        return ok(`ЧИТ SPEEDY: скорость бега x${this.cheatSpeed}`);
      }
      case 'INFAMMO': {
        this.cheatInfAmmo = !this.cheatInfAmmo;
        if (this.cheatInfAmmo) {
          const w = WEAPONS[p.weapon];
          p.ammo = w.mag; p.reserve = w.reserve;
        }
        this.hud.setWeapon(true, p.ammo, p.reserve, WEAPONS[p.weapon].name);
        return ok(`ЧИТ INFAMMO: бесконечные патроны ${this.cheatInfAmmo ? 'ВКЛЮЧЕНЫ' : 'ВЫКЛЮЧЕНЫ'}`);
      }
      case 'FULLARSENAL': {
        this.ownedWeapons = new Set(WEAPON_ORDER);
        p._ammoStore = {};
        for (const k of WEAPON_ORDER) {
          const w = WEAPONS[k];
          p._ammoStore[k] = { ammo: w.mag, reserve: w.reserve };
        }
        const w = WEAPONS[p.weapon];
        p.ammo = w.mag; p.reserve = w.reserve; p.reloading = 0;
        this.hud.setWeapon(true, p.ammo, p.reserve, w.name);
        this.hud.setWeaponSlot(p.weapon);
        this.refreshWeaponRig();
        return ok('ЧИТ FULLARSENAL: всё оружие и полный боезапас (1–9, Tab)');
      }
      case 'FIXCAR': {
        if (!this.repairPlayerVehicle()) return bad('Садись в машину или танк, потом вводи FIXCAR');
        return ok('ЧИТ FIXCAR: транспорт отремонтирован');
      }
      case 'CLEANCOPS': {
        this.wanted = 0;
        this.wantedTimer = 0;
        this.clearPolice?.();
        this.hud.setWanted(0);
        return ok('ЧИТ CLEANCOPS: розыск сброшен');
      }
      case 'TANK': {
        if (this.player.inVehicle) return bad('Сначала выйди из транспорта');
        const t = this.personalTank || (this.baseTanks && this.baseTanks[0]);
        if (!t) return bad('Танк недоступен');
        t.wrecked = false; t.health = t.maxHealth || 420; t.burning = 0;
        t.group.visible = true;
        this.player.position.set(t.group.position.x + 3.2, t.group.position.y + 0.4, t.group.position.z);
        this.player.vy = 0; this.player.onGround = false;
        return ok('ЧИТ TANK: личный танк отремонтирован и ждёт рядом');
      }
      default:
        return bad();
    }
  }

  cheatList() {
    return [
      ['HESOYAM', '+TC 250 000, здоровье, броня, ремонт машины'],
      ['CASHFLOW', '+TC 1 000 000'],
      ['HEALME', 'Восстановить здоровье и броню'],
      ['GODMODE', 'Бессмертие (вкл/выкл)'],
      ['FASTFLIGHT', 'Скорость полёта Лудмы x3 (вкл/выкл)'],
      ['SPEEDY', 'Скорость бега x2 (вкл/выкл)'],
      ['INFAMMO', 'Бесконечные патроны (вкл/выкл)'],
      ['FULLARSENAL', 'Всё оружие и полный боезапас'],
      ['FIXCAR', 'Отремонтировать транспорт, в котором сидишь'],
      ['CLEANCOPS', 'Сбросить розыск'],
      ['TANK', 'Вытащить личный танк к себе'],
    ];
  }

  _applyPixelRatios(outPr) {
    const q = this.quality;
    // DLSS-фактор: внутренний рендер ниже нативного, апскейл + шарпинг в композере.
    const f = this.dlss ? (q === 'ultra' ? 0.78 : q === 'high' ? 0.72 : 0.66) : 1;
    this._curOutPr = outPr;
    this._curRenderPr = outPr * f;
    this.renderer.setPixelRatio(outPr);
    if (this.composer) this.composer.setPixelRatio(this._curRenderPr);
    if (this.sharpen) {
      this.sharpen.enabled = !!this.dlss;
      this.sharpen.uniforms.resolution.value.set(
        Math.max(1, Math.round(window.innerWidth * this._curRenderPr)),
        Math.max(1, Math.round(window.innerHeight * this._curRenderPr)));
    }
  }

  applyTextScale() {
    const v = Math.max(0.8, Math.min(1.6, this.textScale || 1));
    document.documentElement.style.setProperty('--ts', String(v));
  }

  applyQuality() {
    const q = this.quality;
    const dpr = window.devicePixelRatio || 1;
    const scale = Math.max(0.5, Math.min(2.5, (this.renderScale || 100) / 100));
    let pr;
    if (this.isMobile) pr = Math.min(dpr, q === 'low' ? 1.5 : q === 'medium' ? 1.75 : 2.0) * scale;
    else pr = (q === 'ultra' ? Math.min(dpr, 1.25) : q === 'high' ? Math.min(dpr, 1.0) : q === 'low' ? 0.7 : 0.9) * scale;
    pr = Math.max(0.5, Math.min(3, pr));
    this._basePr = pr;
    this._dynPr = 0;
    this._perfAcc = 0; this._perfN = 0;
    this._applyPixelRatios(pr);
    // shadowMap.enabled не трогаем в рантайме: смена флага меняет ключ всех шейдеров
    // и вызывает многомиллисекундную (до секунд) пересборку программ на кадре.
    // Тени регулируются в world.setQuality через частоту обновления карты теней.
    // bloom — дорогой проход: high/ultra, на мобиле с меньшей силой
    if (this.bloom) {
      this.bloom.enabled = (q === 'high' || q === 'ultra');
      this.bloom.strength = this.isMobile ? (q === 'ultra' ? 0.3 : 0.22) : (q === 'ultra' ? 0.38 : 0.26);
      this.bloom.radius = 0.35;
    }
    if (this.world) this.world.setQuality(q);
    const shOn = this.shadowsPref === null || this.shadowsPref === undefined ? q !== 'low' : !!this.shadowsPref;
    if (this.world && this.world.setShadows) this.world.setShadows(shOn);
    const farMobile = q === 'low' ? 700 : q === 'medium' ? 900 : q === 'high' ? 1400 : 2000;
    const farDesktop = q === 'low' ? 1400 : q === 'medium' ? 2000 : q === 'high' ? 2600 : 3200;
    const far = this.drawDist || (this.isMobile ? farMobile : farDesktop);
    if (this.camera.far !== far) {
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
      if (this.world && this.world.syncSky) this.world.syncSky(this.camera);
    }
    this.resize();
  }

  saveGfxSettings() {
    try {
      localStorage.setItem('gta6_gfx_v2', JSON.stringify({
        quality: this.quality, autoFps: this.autoFps !== false,
        drawDist: this.drawDist, renderScale: this.renderScale, shadowsPref: this.shadowsPref,
        dlss: !!this.dlss, textScale: this.textScale || 1,
      }));
    } catch (err) { /* storage disabled -> settings live for the session */ }
  }

  startGame() {
    this.audio.init();
    this.audio.resume();
    // радио играет сразу, как только началась игра (переключается в приложении «Музыка»)
    if (this.phone && this.phone.musicOn) this.audio.startRadio(this.phone.musicTrack || 0);
    if (this.title) this.title.hide();
    this.hud.el.menu.classList.add('hidden');
    this.hud.show(true);
    this.paused = false;
    this.started = true;
    this.clock.getDelta();
    if (!this.touch || !this.touch.enabled) this.canvas.requestPointerLock?.();
    this.hud.setCharacter(this.charDef);
    this.hud.setWeaponSlot(this.player.weapon);
    if (this.touch) this.touch.update();
    this.syncCharButtons();
    this.refreshWeaponRig();
  }

  pause(on) {
    if (!this.started) return;
    if (this.intro && this.intro.active) return;
    this.paused = on;
    if (on && this.phone && this.phone.isOpen) this.phone.close();
    this.hud.el.menu.classList.toggle('hidden', !on);
    if (this.hud.el.menu.parentElement === this.hud.el.hud) this.hud.el.hud.classList.toggle('menu-open', on);
    if (on) {
      document.exitPointerLock?.();
      try { this.audio?.ctx?.suspend?.(); } catch (e) { /* audio not ready */ }
      this.renderPauseChars();
      this.syncPauseUI();
      this.pauseTab('resume');
      this.updateStats();
      this.syncCharButtons();
      this.saveGame();
    } else {
      try { this.audio?.resume?.(); } catch (e) { /* ignore */ }
      if (this.hud.bigMapOpen) this.hud.toggleBigMap(this);
      if (!this.touch || !this.touch.enabled) this.canvas.requestPointerLock?.();
      this.clock.getDelta();
      this.yawTarget = this.yaw; this.pitchTarget = this.pitch;
      this.mouse.dx = 0; this.mouse.dy = 0;
    }
    if (this.touch) this.touch.update();
  }

  // ------------------------------------------------------------ input

  bindInput() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
    const unlockAudio = () => { try { this.audio.init(); this.audio.resume(); } catch (e) { /* audio locked */ } };
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('touchstart', unlockAudio, { passive: true });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this._ctxLost = true; }, false);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this._ctxLost = false;
      try { if (this.world && this.world.syncSky) this.world.syncSky(this.camera); } catch (e) { /* ignore */ }
    }, false);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.started && !this.paused && !(this.intro && this.intro.active)) this.pause(true);
    });
    window.__androidPause = () => {
      if (this.started && !this.paused && !(this.intro && this.intro.active)) this.pause(true);
    };

    window.addEventListener('keydown', (e) => {
      if (this.intro && this.intro.active) {
        if (e.code === 'Escape' && this.intro.phase === 'video') { this.intro.skipVideo(); return; }
        if (!this.intro.started) this.intro.begin();
        else if (this.intro.phase === 'video') this.intro.skipVideo();
        else if (this.intro.phase === 'load') this.intro.finishLoading();
        return;
      }
      if (this.title && this.title.visible) return;
      if (this.neon4 && this.neon4.modalOpen) {
        if (e.code === 'Escape') { this.neon4.closeModal(); e.preventDefault(); }
        return;
      }
      if (this.phone && this.phone.isOpen) {
        const handled = this.phone.handleKey(e);
        if (handled) e.preventDefault();
        if (e.code === 'Escape' || e.code === 'KeyH') e.preventDefault();
        return;
      }
      if (e.code === 'Escape' && this.hud.bigMapOpen) {
        this.hud.toggleBigMap(this);
        e.preventDefault();
        return;
      }
      if (e.code === 'KeyX' && this.prison && !this.prison.inside && this.wanted >= 1 && !this.player.inVehicle) {
        if (this.prison.arrest()) { e.preventDefault(); return; }
      }
      if (e.code === 'KeyX' && this.prison && this.prison.inside) {
        if (this.prison.interact()) { e.preventDefault(); return; }
      }
      this.keys[e.code] = true;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (!e.repeat && this.started && !this.paused && !(this.phone && this.phone.isOpen) && !(this.neon4 && this.neon4.modalOpen) && !this.hud.bigMapOpen) {
          if (!this.wheel.open) { this.wheel.show(performance.now()); this.mouse.left = false; }
        }
        return;
      }
      if (this.wheel.open) {
        if (e.code === 'Escape') { this.closeWeaponWheel(); e.preventDefault(); return; }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { this.wheel.cycle(-1); e.preventDefault(); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { this.wheel.cycle(1); e.preventDefault(); }
        return;
      }
      if (e.code === 'Escape') {
        if (this.paused) this.pause(false); else this.pause(true);
      }
      if (e.code === 'KeyV') this.toggleFirstPerson();
      if (e.code === 'KeyT') {
        if (!(this.neon4 && this.neon4.onDanceKey())) this.danceWithDog();
      }
      if (e.code === 'KeyG') this.commandDogAttack();
      if (e.code === 'KeyF') { if (!(this.pva && this.pva.onKeyF())) this.toggleVehicle(); }
      if (e.code === 'KeyR') this.startReload();
      if (e.code === 'KeyH') { this.phone?.toggle(); e.preventDefault(); return; }
      if (e.code === 'KeyB') {
        const tv = this.player.inVehicle;
        if (tv && tv.kind === 'tank' && tv.driver === 'player') this.toggleTankFP();
        else if (tv) {
          if (tv.kind === 'truck' || tv.kind === 'van' || tv.kind === 'tank') this.audio.hornTruck?.();
          else if (tv.kind === 'sport' || tv.kind === 'super') this.audio.hornSport?.();
          else this.audio.horn();
        }
      }
      if (e.code === 'KeyM') this.hud.toggleBigMap(this);
      if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.slice(5)) - 1;
        if (idx >= 0 && idx < WEAPON_ORDER.length) this.switchWeapon(WEAPON_ORDER[idx]);
      }
      if (e.code === 'KeyE') {
        if (this.cityLife && this.cityLife.tryInteract()) { /* скамейка: присели/встали */ }
        else if (!(this.pva && this.pva.onKeyE())) {
        const nearHomeless = this.peds.find(p => p.kind === 'homeless' && !p.dead && p.position.distanceTo(this.player.position) < 3.2);
        if (nearHomeless && this.cash >= 20) {
          this.cash -= 20;
          this.hud.notify('Подал бездомному 20 TC на выпивку. Спасибо, брат');
          this.updateStats();
        } else if (nearHomeless) {
          this.hud.notify('У тебя нет 20 TC на выпивку');
        }
        const n4 = this.neon4 && this.neon4.tryInteract();
        if (!n4) {
          if (this.desert && this.desert.stage > 0 && this.desert.interact()) { /* квест дилера */ }
          else if (this.marsQuests && this.marsQuests.tryInteract()) { /* задания Марса и Юпитер */ }
          else if (this.extra && this.extra.interact()) { /* гонки, рынок, дом */ }
          else if (this.charId === 'ludma') { if (!this.special?.tryInteract()) this.castBlackHole(); }
          else this.special?.tryInteract();
        }
        }
      }
      if (this.charId === 'ludma') {
        if (e.code === 'KeyC') this.toggleFlight();
        if (e.code === 'KeyQ') this.scream();
        if (e.code === 'KeyZ') this.crushStrike();
      }
      if (this.charId === 'badym' || this.charId === 'bob') {
        if (e.code === 'KeyQ') this.neon4?.charAbility('Q');
        if (e.code === 'KeyZ') this.neon4?.charAbility('Z');
      }
      if (e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'Tab' && this.wheel && this.wheel.open) {
        e.preventDefault();
        this.closeWeaponWheel();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) return;
      if (this.touch && this.touch.enabled) return;
      if (this.phone && this.phone.isOpen) return;
      if (this.neon4 && this.neon4.modalOpen) return;
      if (this.hud.bigMapOpen) return;
      if (this.started && !this.paused) this.pause(true);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.neon4 && this.neon4.modalOpen) return;
      if (this.intro && this.intro.active) {
        if (!this.intro.started) this.intro.begin();
        else if (this.intro.phase === 'video') this.intro.skipVideo();
        else if (this.intro.phase === 'load') this.intro.finishLoading();
        return;
      }
      if (this.paused) return;
      if (this.wheelOpen) return;
      if (this.phone && this.phone.isOpen) return;
      if (this.hud.bigMapOpen) return;
      if (this.touch && this.touch.enabled) return;
      if (!document.pointerLockElement) { if (!(this.touch && this.touch.enabled)) this.canvas.requestPointerLock?.(); return; }
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (this.wheel && this.wheel.open) {
        this.wheel.move(e.movementX || 0, e.movementY || 0);
        return;
      }
      if (!document.pointerLockElement) return;
      this.mouse.dx += e.movementX;
      this.mouse.dy += e.movementY;
    });
    window.addEventListener('wheel', (e) => {
      if (this.wheel && this.wheel.open) {
        this.wheel.cycle(e.deltaY > 0 ? 1 : -1);
        return;
      }
      this.camDistTarget = clamp(this.camDistTarget + Math.sign(e.deltaY) * 0.6, 3.0, 11);
    }, { passive: true });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) this.composer.setSize(w, h);
  }

  // тактильная отдача на телефоне (если включена в настройках)
  vibrate(ms) {
    if (this.vibEnabled === false) return;
    try { navigator.vibrate?.(ms); } catch (e) { /* нет поддержки */ }
  }

  // авто-оптимизация: при стабильно низком FPS режем дальность, тени и детализацию
  autoDegrade() {
    if (this._autoDegraded >= 4) return;
    const step = ++this._autoDegraded;
    if (step === 1) {
      // не выключаем renderer.shadowMap.enabled: смена ключа программ пересобирает
      // все материалы разом и вешает игру на несколько секунд. Просто перестаём
      // обновлять карту теней — она остаётся замороженной, без перекомпиляции.
      if (this.world && this.world.setShadows) this.world.setShadows(false);
    } else if (step === 2) {
      // Never drop far below the sky dome radius or hide clouds: that turned the
      // whole sky black on iPhone. Only trim slightly and keep the dome synced.
      const minFar = this.isMobile ? 420 : 1000;
      this.camera.far = Math.max(minFar, this.camera.far * 0.85);
      this.camera.updateProjectionMatrix();
      if (this.world && this.world.syncSky) this.world.syncSky(this.camera);
    } else if (step === 3) {
      const minPr = this.isMobile ? 1.0 : 0.55;
      const pr = Math.max(minPr, this.renderer.getPixelRatio() * 0.88);
      this.renderer.setPixelRatio(pr);
      this.composer?.setPixelRatio?.(pr);
      this.resize();
    } else if (step === 4) {
      const minFar = this.isMobile ? 420 : 1000;
      this.camera.far = Math.max(minFar, this.camera.far * 0.9);
      this.camera.updateProjectionMatrix();
      if (this.world && this.world.syncSky) this.world.syncSky(this.camera);
      if (this.bloom) this.bloom.enabled = false;
    }
    this.hud.notify('Авто-оптимизация: детализация снижена для плавности');
  }

  // ------------------------------------------------------------ loop

  loop() {
    requestAnimationFrame(() => this.loop());
    if (this._ctxLost) return;
    const rawDt = this.clock.getDelta();
    let dt = Math.min(rawDt, 0.05);
    // хитстоп: короткая заморозка мира на попадании/ударе для сочности
    if (this._hitstop > 0 && this.started && !this.paused) {
      this._hitstop = Math.max(0, this._hitstop - rawDt);
      dt *= 0.08;
    }
    if (this.intro && this.intro.active) {
      this.intro.update(dt);
    } else if (!this.paused) {
      this.update(dt);
    }
    // Auto-FPS: если 3 секунды подряд меньше 45 кадров — снижаем нагрузку
    if (this.autoFps !== false && this.started && !this.paused && rawDt > 0 && rawDt < 0.5) {
      this._fpsAcc += rawDt; this._fpsN++; this._fpsCheckT += rawDt;
      if (this._fpsCheckT >= 3) {
        const fps = this._fpsN / Math.max(0.001, this._fpsAcc);
        this._fpsAcc = 0; this._fpsN = 0; this._fpsCheckT = 0;
        this.lastFps = Math.round(fps);
        if (fps < 45) this._lowFpsT++; else this._lowFpsT = 0;
        const need = this.isMobile ? 2 : 1;
        const fpsLimit = this.isMobile ? 38 : 45;
        if (this._lowFpsT >= need && fps < fpsLimit && this._autoDegraded < 4 && this.time > 6) this.autoDegrade();
      }
    }
    // на паузе мир, таймеры и анимации полностью заморожены (рендерится только застывший кадр)
    // адаптивное разрешение: если кадр стабильно тяжёлый — снижаем pixelRatio
    if (rawDt > 0 && rawDt < 0.5 && this.started && !this.paused) {
      this._perfAcc = (this._perfAcc || 0) + rawDt;
      this._perfN = (this._perfN || 0) + 1;
      if (this._perfN >= 90) {
        const avg = this._perfAcc / this._perfN;
        this._perfAcc = 0; this._perfN = 0;
        const cur = this.renderer.getPixelRatio();
        const hi = this.quality === 'high' || this.quality === 'ultra';
        const minPr = hi ? Math.max(0.85, (this._basePr || 1) * 0.9) : (this.isMobile ? 1.0 : 0.6);
        if (avg > 0.034 && cur > minPr) {
          this._dynPr = Math.max(minPr, cur - 0.1);
          this._applyPixelRatios(this._dynPr);
          this.resize();
        } else if (avg < 0.02 && this._dynPr && cur < (this._basePr || cur)) {
          this._dynPr = Math.min(this._basePr || cur, cur + 0.05);
          this._applyPixelRatios(this._dynPr);
          this.resize();
        }
      }
    }
    if ((this.title && this.title.visible) || (this.intro && this.intro.active)) return;
    if (this.paused) {
      this._pausedSkip = (this._pausedSkip || 0) + 1;
      if (this._pausedSkip & 1) return;
    }
    if (this.world && this.world.syncSky) this.world.syncSky(this.camera);
    if (this.composer && ((this.bloom && this.bloom.enabled) || this.dlss)) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    if (this.phone) this.phone.grabFrame();
  }

  update(dt) {
    this.time += dt;
    // замедление времени, пока открыто колесо оружия
    const wheelOpen = !!(this.wheel && this.wheel.open);
    const realDt = dt;
    if (wheelOpen) dt *= 0.22;

    if (this.touch) this.touch.update(dt);
    // look — плавное сглаженное вращение камеры
    if ((document.pointerLockElement || (this.touch && this.touch.enabled)) && !wheelOpen) {
      const sens = (this.player.inVehicle ? 0.0016 : 0.002) * (this.sensScale || 1);
      const mdx = clamp(this.mouse.dx, -110, 110);
      const mdy = clamp(this.mouse.dy, -110, 110);
      if (this.yawTarget === undefined) { this.yawTarget = this.yaw; this.pitchTarget = this.pitch; }
      this.yawTarget -= mdx * sens;
      this.pitchTarget = clamp(this.pitchTarget - mdy * sens, -1.2, 1.3);
      if (Math.abs(mdx) + Math.abs(mdy) > 1) this.lookTimer = 1.6;
      this.lookDx = mdx;
      this.lookDy = mdy;
      this.mouse.dx = 0;
      this.mouse.dy = 0;
    } else if (this.yawTarget === undefined) { this.yawTarget = this.yaw; this.pitchTarget = this.pitch; }
    {
      const k = 1 - Math.exp(-dt * 26);
      this.yaw = lerp(this.yaw, this.yawTarget, k);
      this.pitch = clamp(lerp(this.pitch, this.pitchTarget, k), -1.2, 1.3);
    }
    this.lookTimer = Math.max(0, this.lookTimer - dt);

    this.world.update(dt, this.player.inVehicle ? this.player.inVehicle.group.position : this.player.position);
    if (this.jobs) this.jobs.update(dt, this.storm);
    if (this.phone) this.phone.update(dt);
    if (this.special) this.special.update(dt);
    if (this.marsQuests) this.marsQuests.update(dt);
    if (this.neon4) this.neon4.update(dt);
    if (this.gore) this.gore.update(dt);
    if (this.dealer) this.dealer.update(dt);
    if (this.desert) {
      if (!this.desert.built) this.desert.build();
      this.desert.update(dt);
    }
    if (this.pva) this.pva.update(dt);
    if (this.extra) {
      if (!this.extra.built) this.extra.build();
      this.extra.update(dt);
    }
    if (this.drugBoost > 0) this.drugBoost = Math.max(0, this.drugBoost - dt);
    updateDetachedHeads(dt, this.world);

    const inCinematic = !!(this.special && this.special.cinematic);
    if (!inCinematic) {
      const vehNow = this.player.inVehicle;
      if (vehNow && vehNow.kind === 'tank') this.updateTank(dt, vehNow);
      else if (vehNow && vehNow.kind === 'plane') this.updatePlane(dt, vehNow);
      else if (vehNow && (vehNow.kind === 'boat' || vehNow.kind === 'jetski' || vehNow.kind === 'policeboat')) this.updateWater(dt, vehNow);
      else if (vehNow) this.updateDriving(dt);
      else if (this.pva && this.pva.occupied) { /* за пультом ПВО: камеру и прицел ведёт pva.update */ }
      else this.updateOnFoot(dt);
    }
    this.updateMilitaryAI(dt);
    this.updateDestroyed(dt);
    this.updateHelis(dt);
    if (this.sky) this.sky.update(dt);
    this.updateRockets(dt);
    this.updatePickups(dt);
    this.updateExplosions(dt);
    this.updatePowers(dt);
    this.hud.setCharacter && this.hud.setCharacter(this.charDef);

    this.updateTraffic(dt);
    this.updateBlastCars(dt);
    this.updateCarDebris(dt);
    this.updatePeds(dt);
    if (this.cityLife) this.cityLife.update(dt);
    if (this.pavlovy) this.pavlovy.update(dt);
    if (this.port) this.port.update(dt);
    if (this.mafia) this.mafia.update(dt);
    this.updatePolice(dt);
    this.updatePoliceBoats(dt);
    this.updateTracers(dt);
    this.updateMission(dt);
    if (this.story) this.story.update(dt);
    this.updateGoalHud();
    if (this.prison) this.prison.update(dt);
    this.updateWanted(dt);
    this.updateDog(dt);
    this.danceTimer = Math.max(0, this.danceTimer - dt);
    if (this.carKnockCd > 0) this.carKnockCd = Math.max(0, this.carKnockCd - dt);

    // health regen
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    const maxHp = this.player.maxHealth || 100;
    if (this.damageCooldown <= 0 && this.player.health < maxHp) {
      this.player.health = Math.min(maxHp, this.player.health + Math.max(3.5, maxHp * 0.03) * dt);
    }
    this.player.reloading = Math.max(0, this.player.reloading - dt);
    if (this.player.reloading <= 0 && this.player._reloadPending) this.finishReload();
    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0 && this.muzzleLight) this.muzzleLight.intensity = 0;
    }
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.vehicleFireCooldown = Math.max(0, this.vehicleFireCooldown - dt);

    if (this.mouse.left && !wheelOpen && !this.holstered && !(this.phone && this.phone.isOpen) && !(this.neon4 && this.neon4.modalOpen)) this.tryFire();
    this.updateViewModel(realDt);

    this.hud.update(dt);
    this.hud.setHealth(this.player.health, this.player.armor, maxHp);
    this.hud.setCash(this.cash);
    this.hud.setWanted(this.wanted);
    this.hud.setClock(this.world.state.clock * 24);
    this.hud.setDistrict(this.special && this.special.onMars
      ? 'МАРС · КОЛОНИЯ «ПУПКИНО-1»'
      : this.world.districtAt(this.player.position.x, this.player.position.z));
    // миникарта — не каждый кадр, ~18 Гц: 2D-canvas перерисовка дорогая
    this._mapAcc = (this._mapAcc || 0) + dt;
    if (this._mapAcc >= 0.055) {
      this._mapAcc = 0;
      this.hud.drawMinimap(this);
    }

    const veh = this.player.inVehicle;
    this.hud.setSpeed(!!veh, veh ? Math.abs(veh.speed) * 3.6 : 0, veh ? veh.gear : '1', veh ? (veh.rpmNorm ?? 0.15) : 0);
    this.hud.setWeapon(!veh && !this.holstered && !(this.wheel && this.wheel.open), this.player.ammo, this.player.reserve, WEAPONS[this.player.weapon].name);
    this.hud.setWeaponSlot(this.player.weapon);
    this.hud.setCrosshair((this.player.aiming || this.tankFP) && !veh);
    {
      const scoped = this.player.aiming && this.player.weapon === 'sniper' && !veh;
      const so = this._scopeEl !== undefined ? this._scopeEl : (this._scopeEl = document.getElementById('scope-overlay'));
      if (so && this._scopeOn !== scoped) {
        this._scopeOn = scoped;
        so.classList.toggle('on', scoped);
      }
      if (this.vm && this.vm.root) this.vm.root.visible = this.started && this.firstPerson && !veh && this.charId !== 'chop' && !scoped && !this.holstered && !(this.wheel && this.wheel.open);
    }

    this.audio.setEngine(!!veh, veh ? veh.speed : 0, veh ? (this.keys.KeyW ? 1 : 0) : 0, veh ? (veh.rpmNorm ?? 0.15) : 0);
    // сирена слышна только если копы/вертолёты реально рядом
    let sirenNear = false;
    if (this.wanted > 0) {
      const pp = this.player.position;
      for (const c of this.policeCars) {
        if (c.group.position.distanceToSquared(pp) < 5200) { sirenNear = true; break; }
      }
      if (!sirenNear) {
        for (const h of this.helis) {
          if (h.group.position.distanceToSquared(pp) < 6400) { sirenNear = true; break; }
        }
      }
    }
    this.audio.setSiren(sirenNear);

    // marker pulse
    if (this.markerBeam.visible) {
      const k = 0.12 + Math.sin(this.time * 4) * 0.05;
      this.markerBeam.material.opacity = k;
      this.markerRing.rotation.z = this.time * 0.8;
      this.markerRing.scale.setScalar(1 + Math.sin(this.time * 4) * 0.06);
    }
    // пульс маркера катера у пирса тюрьмы
    if (this.prisonBoatMarker) {
      const m = this.prisonBoatMarker;
      m.beam.material.opacity = 0.16 + Math.sin(this.time * 3.2) * 0.06;
      m.ring.rotation.z = this.time * 0.9;
      m.ring.scale.setScalar(1 + Math.sin(this.time * 3.2) * 0.09);
    }
  }

  // ------------------------------------------------------------ viewmodel (оружие в руках)

  updateViewModel(dt) {
    if (!this.vm) return;
    const p = this.player;
    const veh = p.inVehicle;
    const scoped = p.aiming && p.weapon === 'sniper' && !veh;
    const armed = !this.holstered && !(this.wheel && this.wheel.open);
    const active = this.started && this.firstPerson && !veh && this.charId !== 'chop' && !scoped && armed && !(this.pva && this.pva.occupied);
    this.vm.update(dt, {
      visible: active, key: p.weapon, speed: Math.hypot(p.vel.x, p.vel.z),
      onGround: p.onGround, aiming: p.aiming, firing: this.fireCooldown > 0.02,
      reloading: p.reloading, lookDx: this.lookDx, lookDy: this.lookDy,
    });
    if (p.armR && p.rig !== 'dog' && this.charId !== 'chop') {
      const arm = p.armR;
      if (arm._tpKey !== p.weapon || !arm._tpHolder) attachThirdPersonWeapon(p, p.weapon);
      if (arm._tpHolder) arm._tpHolder.visible = !this.firstPerson && !veh && this.danceTimer <= 0 && armed;
    }
    this.lookDx *= Math.max(0, 1 - dt * 14);
    this.lookDy *= Math.max(0, 1 - dt * 14);
  }

  // ------------------------------------------------------------ first person / dog

  toggleFirstPerson() {
    this.firstPerson = !this.firstPerson;
    if (this.firstPerson && this.player.inVehicle) this.firstPerson = false;
    this.player.group.visible = !this.firstPerson;
    this.hud.notify(this.firstPerson ? 'Вид от первого лица' : 'Вид от третьего лица');
  }

  danceWithDog() {
    if (!this.dog) return;
    if (this.player.inVehicle) { this.hud.notify('Сначала выйди из машины'); return; }
    this.dog.startDance(9);
    this.danceTimer = 9;
    this.audio.playMusicBox?.();
    this.audio.horn();
    this.hud.notify('Шурик встал на задние лапы — танцуем!');
  }

  // остановить танец (свой или Боба): возвращает управление, сбрасывает позы и ИИ
  stopDance() {
    this.danceTimer = 0;
    if (this.dog && this.dog.stopDance) this.dog.stopDance();
    if (this.neon4 && this.neon4.bob) this.neon4.bob.dance = 0;
    for (const p of this.peds) {
      if (p.state === 'dance') {
        p.state = 'walk';
        p.timer = 0;
        p.armL.rotation.z = 0; p.armR.rotation.z = 0;
        if (p.pickTarget) p.pickTarget(this.world);
      }
    }
    const pl = this.player;
    pl.armL.rotation.z = 0; pl.armR.rotation.z = 0;
    pl.group.rotation.z = 0;
    if (this.neon4 && this.neon4.bob) this.neon4.bob.dance = 0;
  }

  // наезд машины на игрока пешком: сбивает с ног, отбрасывает и наносит урон
  carHitPlayerOnFoot(car) {
    const p = this.player;
    if (p.inVehicle || this.flight || this.knockTimer > 0 || this.carKnockCd > 0) return false;
    if (this.special && this.special.onMars) return false;
    const cp = car.group.position;
    const sp = Math.abs(car.speed || 0);
    if (sp < 4) return false;
    const dx = p.position.x - cp.x, dz = p.position.z - cp.z;
    if (dx * dx + dz * dz > 2.5 * 2.5) return false;
    if (p.position.y > cp.y + 2.2) return false;
    const len = Math.hypot(dx, dz) || 1;
    const sgn = car.speed >= 0 ? 1 : -1;
    const fx = Math.cos(car.heading) * sgn, fz = Math.sin(car.heading) * sgn;
    const k = Math.min(26, sp * 0.9);
    p.vel.x = fx * k + (dx / len) * 2.4;
    p.vel.z = fz * k + (dz / len) * 2.4;
    p.vy = Math.max(p.vy, 3.2 + Math.min(4, sp * 0.16));
    p.onGround = false;
    this.knockTimer = 0.95;
    this.carKnockCd = 1.0;
    car.speed *= 0.7;
    this.audio.hit?.();
    this.damagePlayer(clamp(sp * 0.9, 6, 26), cp);
    this.hud.notify('Тебя сбили с ног!');
    return true;
  }

  commandDogAttack() {
    if (!this.dog || this.player.inVehicle) return;
    const p = this.player.position;
    let best = null, bestD = 28;
    for (const a of [...this.peds, ...this.cops]) {
      if (a.dead) continue;
      const d = a.position.distanceTo(p);
      if (d < bestD) { bestD = d; best = a; }
    }
    if (!best) { this.hud.notify('Шурик принюхался — цель слишком далеко'); return; }
    this.dogTarget = { actor: best, proxy: { x: best.position.x, z: best.position.z, dead: false } };
    this.dog.mode = 'attack';
    this.audio.dogBark?.();
    this.hud.notify('Шурик, фас!');
  }

  updateDog(dt) {
    if (!this.dog) return;
    let proxy = null;
    if (this.dogTarget) {
      const a = this.dogTarget.actor;
      if (a.dead) { this.dogTarget = null; this.dog.mode = 'follow'; }
      else {
        proxy = this.dogTarget.proxy;
        proxy.x = a.position.x; proxy.z = a.position.z; proxy.dead = false;
      }
    }
    const res = this.dog.update(dt, this.world, {
      playerPos: this.player.position,
      attackTarget: proxy,
      half: CITY.half,
    });
    if (res && res.bite && this.dogTarget) {
      const a = this.dogTarget.actor;
      this.audio.punchHit?.();
      this.audio.hit();
      if (a instanceof Cop) {
        a.hp -= 45;
        a._lastHitDmg = 45;
        if (a.hp <= 0) this.killCop(a);
      } else {
        this.hurtPed(a, 45);
      }
      if (a.dead) this.hud.notify('Шурик загрыз цель');
    }
  }

  // ------------------------------------------------------------ Ludma Alba powers

  toggleFlight() {
    if (this.player.inVehicle) { this.hud.notify('Сначала выйди из машины'); return; }
    this.flight = !this.flight;
    if (this.flight) { this.player.onGround = false; this.player.vy = 4; }
  }

  scream() {
    if (this.screamCd > 0) return;
    this.screamCd = 1.5;
    const p = this.player.position.clone();
    this.audio.scream?.();
    this.audio.hit(); this.audio.hit(); this.audio.hit();
    for (const ped of this.peds) {
      if (ped.dead) continue;
      const d = ped.position.distanceTo(p);
      if (d < 34) {
        ped.state = 'flee'; ped.timer = 14; ped.fleeFrom.copy(p);
        if (d < 18) this.hurtPed(ped, 500, new THREE.Vector3(ped.position.x - p.x, 0, ped.position.z - p.z));
      }
    }
    for (const cop of this.cops) {
      if (cop.dead) continue;
      const d = cop.position.distanceTo(p);
      if (d < 34) {
        cop.deployCd = 8;
        if (d < 18) { cop.hp -= 500; cop._lastHitDmg = 500; if (cop.hp <= 0) this.killCop(cop, new THREE.Vector3(cop.position.x - p.x, 0, cop.position.z - p.z)); }
      }
    }
    for (const c of this.allCars()) {
      const d = c.group.position.distanceTo(p);
      if (d < 26 && !c.wrecked) {
        c.speed += 10;
        if (d < 16) this.damageCar(c, 95, p, false);
      }
    }
  }

  crushStrike() {
    if (this.crushCd > 0 || this.player.inVehicle) return;
    this.crushCd = 0.45;
    const p = this.player.position.clone();
    this.spawnExplosion(p.clone().add(new THREE.Vector3(0, 1.0, 0)), 12, 550, true);
    // раскидываем машины
    for (const c of this.allCars()) {
      if (c === this.player.inVehicle || c.wrecked) continue;
      const dx = c.group.position.x - p.x, dz = c.group.position.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 13 && d > 0.01) {
        c.group.position.x += (dx / d) * 5;
        c.group.position.z += (dz / d) * 5;
        c.speed += 8;
        this.damageCar(c, 110, p, false);
      }
    }
    this.audio.hit();
  }

  castBlackHole() {
    if (this.player.inVehicle) return;
    if (this.blackHole) { this.endBlackHole(true); return; }
    if (this.bhCd > 0) return;
    this.bhCd = 0.7;
    const p = this.player;
    const dir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const pos = p.position.clone().addScaledVector(dir, 15);
    pos.y = Math.max(1.8, p.position.y + 2.2);
    const group = new THREE.Group();
    group.position.copy(pos);
    const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), new THREE.MeshBasicMaterial({ color: 0x04010a, toneMapped: false }));
    group.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.16, 10, 40), new THREE.MeshBasicMaterial({ color: 0xb44cff, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    const ring2 = ring.clone();
    ring2.scale.setScalar(1.45);
    ring2.rotation.set(0.7, 0.3, 0);
    ring2.material = ring.material.clone();
    ring2.material.color.setHex(0xff4fd8);
    group.add(ring2);
    const light = new THREE.PointLight(0x9a4cff, 70, 40, 1.8);
    group.add(light);
    this.scene.add(group);
    this.blackHole = { group, core, ring, ring2, light, pos, life: 7.5, age: 0, radius: 36 };
    this.audio.horn();
    this.audio.blackHole?.();
  }

  endBlackHole(explode) {
    const bh = this.blackHole;
    if (!bh) return;
    this.scene.remove(bh.group);
    bh.core.geometry.dispose();
    bh.group.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry && o !== bh.core) o.geometry.dispose(); });
    this.blackHole = null;
    if (explode) {
      this.spawnExplosion(bh.pos.clone(), 20, 620, true);
    }
  }

  updatePowers(dt) {
    // аура Лудмы
    const aura = this.charId === 'ludma' && this.player.look && this.player.look.userData && this.player.look.userData.aura;
    if (aura) {
      aura.ring1.rotation.z += dt * 1.4;
      aura.ring2.rotation.y += dt * 1.1;
      aura.ring2.rotation.x += dt * 0.5;
      aura.orbs.forEach((o, i) => {
        const a = this.time * 2.2 + i * (Math.PI / 2);
        const r = 0.72 + Math.sin(this.time * 3 + i) * 0.08;
        o.position.set(Math.cos(a) * r, 0.15 + Math.sin(this.time * 2.4 + i * 1.3) * 0.35, Math.sin(a) * r);
        o.rotation.y += dt * 3;
      });
    }
    this.screamCd = Math.max(0, this.screamCd - dt);
    this.crushCd = Math.max(0, this.crushCd - dt);
    this.bhCd = Math.max(0, this.bhCd - dt);
    // осадков и грозы нет: всегда ясно (погода в jobs.js принудительно clear)
    // лазер
    this.updateLaser(dt);
    // чёрная дыра
    if (this.blackHole) {
      const bh = this.blackHole;
      bh.life -= dt; bh.age += dt;
      const k = clamp(bh.age / 0.5, 0, 1);
      bh.core.scale.setScalar(1.4 + Math.sin(bh.age * 9) * 0.15);
      bh.ring.rotation.z += dt * 5;
      bh.ring2.rotation.y += dt * 4;
      bh.light.intensity = 60 + Math.sin(bh.age * 12) * 20;
      const R = bh.radius, cx = bh.pos.x, cz = bh.pos.z;
      const pull = (x, z) => {
        const dx = cx - x, dz = cz - z;
        const d = Math.hypot(dx, dz) || 0.001;
        return { dx: dx / d, dz: dz / d, d };
      };
      for (const ped of this.peds) {
        if (ped.dead || ped.kind === 'boss' || ped.kind === 'zhenya') continue;
        const q = pull(ped.position.x, ped.position.z);
        if (q.d < R) {
          const force = (1 - q.d / R) * 24 * dt;
          ped.position.x += q.dx * force; ped.position.z += q.dz * force;
          if (ped.kind !== 'hungry') { ped.state = 'flee'; ped.timer = 4; ped.fleeFrom.copy(bh.pos); }
          // урон порциями (не каждый кадр), чтобы не было шквала звуков и мгновенной смерти
          if (q.d < 2.4 && this.time - (ped._bhHitT ?? -9) > 0.4) {
            ped._bhHitT = this.time;
            this.hurtPed(ped, 260);
          }
        }
      }
      for (const cop of this.cops) {
        if (cop.dead) continue;
        const q = pull(cop.position.x, cop.position.z);
        if (q.d < R) {
          const force = (1 - q.d / R) * 22 * dt;
          cop.position.x += q.dx * force; cop.position.z += q.dz * force;
          if (q.d < 2.4 && this.time - (cop._bhHitT ?? -9) > 0.4) {
            cop._bhHitT = this.time;
            cop.hp -= 320; cop._lastHitDmg = 320; if (cop.hp <= 0) this.killCop(cop);
          }
        }
      }
      for (const c of this.allCars()) {
        if (c === this.player.inVehicle || c.driver === 'player' || c.wrecked) continue;
        const q = pull(c.group.position.x, c.group.position.z);
        if (q.d < R) {
          const force = (1 - q.d / R) * 14 * dt;
          c.group.position.x += q.dx * force; c.group.position.z += q.dz * force;
          if (q.d < 14) this.damageCar(c, 70 * dt, bh.pos, false);
        }
      }
      if (bh.life <= 0) this.endBlackHole(true);
    }
  }

  updateLaser(dt) {
    const on = this.charId === 'ludma' && this.keys.KeyX && !this.player.inVehicle;
    if (!on) {
      if (this.laser) this.laser.visible = false;
      return;
    }
    if (!this.laser || !this.laser.visible) this.audio.laser?.();
    const p = this.player;
    const origin = p.position.clone().add(new THREE.Vector3(0, this.headHeight - 0.18, 0));
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();
    const RANGE = 340;
    let dist = RANGE;
    const lcb = this.raycastColliders(origin, dir, RANGE);
    if (lcb !== null && lcb < dist) dist = lcb;
    const end = origin.clone().addScaledVector(dir, dist);
    // лазер режет здания, небоскрёбы и светофоры
    if (this.neon4) this.neon4.laserBeam(origin, dir, dist, dt);
    const beamHit = (rel, perpLimit) => {
      const along = rel.dot(dir);
      if (along <= 0 || along >= dist) return false;
      const perp = Math.sqrt(Math.max(0, rel.lengthSq() - along * along));
      return perp < perpLimit;
    };
    for (const a of [...this.peds, ...this.cops]) {
      if (a.dead) continue;
      const rel = a.position.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(origin);
      if (beamHit(rel, 2.6)) {
        if (a instanceof Cop) { a.hp -= 1200 * dt; a._lastHitDmg = 900; if (a.hp <= 0) this.killCop(a); }
        else this.hurtPed(a, 900 * dt);
      }
    }
    for (const h of this.helis) {
      if (h.dead) continue;
      const rel = h.group.position.clone().sub(origin);
      if (beamHit(rel, 3.6) || (rel.dot(dir) > 0 && rel.dot(dir) < dist + 40 && rel.clone().addScaledVector(dir, -rel.dot(dir)).length() < 3.2)) {
        this.damageHeli(h, 420 * dt);
      }
    }
    // лазер плавит транспорт, танки и самолёты
    for (const c of this.allCars()) {
      if (c.wrecked || c === this.player.inVehicle) continue;
      const rel = c.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)).sub(origin);
      if (beamHit(rel, 3.2)) { this.damageCar(c, 720 * dt, origin, false); if (Math.random() < dt * 2) this.audio.hit(); }
    }
    for (const t of [this.personalTank, this.tank, ...this.baseTanks]) {
      if (!t || t.wrecked || t === this.player.inVehicle) continue;
      const rel = t.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin);
      if (beamHit(rel, 3.0)) this.damageTank(t, 360 * dt, false, true);
    }
    for (const pl of this.planes) {
      if (pl.wrecked || pl.driver === 'player') continue;
      const t = pl.rayHit(origin, dir, dist);
      if (t !== null) this.damagePlane(pl, 320 * dt, false);
    }
    for (const pb of this.policeBoats) {
      if (pb.wrecked) continue;
      const rel = pb.group.position.clone().add(new THREE.Vector3(0, 0.8, 0)).sub(origin);
      if (beamHit(rel, 2.8)) this.damageBoat(pb, 360 * dt, false);
    }
    // лазер Лудмы режет контейнеровозы в грузовом порту
    if (this.port) this.port.onLaser(origin, dir, dist, dt);
    if (!this.laser) {
      const geo = new THREE.BufferGeometry().setFromPoints([origin, end]);
      const mat = new THREE.LineBasicMaterial({ color: 0xff2a6a, transparent: true, opacity: 0.95, toneMapped: false });
      this.laser = new THREE.Line(geo, mat);
      this.laser.frustumCulled = false;
      this.scene.add(this.laser);
    }
    this.laser.visible = true;
    this.laser.geometry.setFromPoints([origin, end]);
    this.laser.geometry.attributes.position.needsUpdate = true;
    if (this.laserLight) { this.laserLight.position.copy(origin); this.laserLight.intensity = 20; }
  }

  updateRain(dt) {
    // дождь/снег полностью удалены: метод оставлен пустым для совместимости вызовов
    if (this.rain) { this.rain.visible = false; }
  }

  // ------------------------------------------------------------ on foot

  firstPersonCamera(dt, p) {
    const head = p.position.clone().add(new THREE.Vector3(0, this.headHeight, 0));
    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();
    this.camera.position.copy(head).addScaledVector(dir, 0.12);
    this.camera.lookAt(head.clone().addScaledVector(dir, 24));
    const scoped = this.player.aiming && this.player.weapon === 'sniper';
    const fov = scoped ? 14 : this.player.aiming ? 58 : 72;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov = lerp(this.camera.fov, fov, Math.min(dt * (scoped ? 14 : 8), 1));
      this.camera.updateProjectionMatrix();
    }
  }

  updateOnFoot(dt) {
    const p = this.player;
    let ix = 0, iz = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) iz += 1;
    if (this.keys.KeyS || this.keys.ArrowDown) iz -= 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) ix -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) ix += 1;

    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    // камера смотрит вдоль +fwd, поэтому экранное «вправо» = -X при yaw=0 (up × fwd)
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw));
    const wish = new THREE.Vector3().addScaledVector(fwd, iz).addScaledVector(right, ix);
    if (wish.lengthSq() > 0) wish.normalize();
    // любое движение отменяет танец с таксой
    if (this.danceTimer > 0 && (ix !== 0 || iz !== 0 || this.keys.Space)) this.stopDance();
    if (this.knockTimer > 0) wish.set(0, 0, 0);

    const sprint = this.keys.ShiftLeft || this.keys.ShiftRight;
    const onMars = !!(this.special && this.special.onMars);
    const chSpeed = this.neon4 ? this.neon4.moveSpeedMult() : 1;
    const maxSpeed = (this.flight ? 27 * (this.cheatFly || 1) : sprint ? 8.6 : 4.8) * (this.cheatSpeed || 1) * chSpeed * (this.drugBoost > 0 ? 1.35 : 1);
    const accel = 42;

    if (this.knockTimer > 0) {
      // сбит машиной: летит по инерции, управление не слушается
      this.knockTimer = Math.max(0, this.knockTimer - dt);
      p.vel.x *= Math.max(0, 1 - dt * 1.5);
      p.vel.z *= Math.max(0, 1 - dt * 1.5);
    } else {
      p.vel.x += (wish.x * maxSpeed - p.vel.x) * Math.min(dt * accel * 0.35, 1);
      p.vel.z += (wish.z * maxSpeed - p.vel.z) * Math.min(dt * accel * 0.35, 1);
      if (wish.lengthSq() === 0) {
        p.vel.x *= Math.max(0, 1 - dt * 12);
        p.vel.z *= Math.max(0, 1 - dt * 12);
      }
    }

    const prevX = p.position.x, prevZ = p.position.z;
    p.position.x += p.vel.x * dt;
    p.position.z += p.vel.z * dt;
    // нельзя уходить в море пешком (только на лодке/гидроцикле или в полёте); на Марсе моря нет
    if (!onMars && !this.flight && this.world.isWater(p.position.x, p.position.z)) {
      const okX = !this.world.isWater(p.position.x, prevZ);
      const okZ = !this.world.isWater(prevX, p.position.z);
      if (okX) { p.position.z = prevZ; p.vel.z = 0; }
      else if (okZ) { p.position.x = prevX; p.vel.x = 0; }
      else { p.position.x = prevX; p.position.z = prevZ; p.vel.x = 0; p.vel.z = 0; }
    }
    if (!onMars) {
      p.position.x = clamp(p.position.x, -1250, 1250);
      p.position.z = clamp(p.position.z, -1250, 1250);
    }

    sweepResolve(p.position, prevX, prevZ, 0.42, this.world.colliders, p.position.y + 0.2);
    if (!onMars) resolveDecor(p.position, 0.42, p.position.y + 0.2, this.world.cityDecor && this.world.cityDecor.colliders);

    let ground = onMars ? MARS_Y : this.world.groundHeight(p.position.x, p.position.z, p.position.y);
    // крыши зданий: если игрок над коллайдером и падает — приземляется на крышу
    if (!onMars && !this.flight) {
      let roof = -Infinity;
      const px = p.position.x, pz = p.position.z;
      for (const c of this.world.colliders) {
        if (c.top === undefined) continue;
        if (px < c.minX - 0.3 || px > c.maxX + 0.3 || pz < c.minZ - 0.3 || pz > c.maxZ + 0.3) continue;
        if (c.top > roof && c.top <= p.position.y + 0.35) roof = c.top;
      }
      if (roof > ground) ground = roof;
    }
    if (this.flight) {
      // полёт Лудмы: Space вверх, Shift вниз (быстрый и манёвренный)
      const up = (this.keys.Space ? 1 : 0) - ((this.keys.ShiftLeft || this.keys.ShiftRight) ? 1 : 0);
      p.vy += (up * 34 * (this.cheatFly || 1) - p.vy) * Math.min(dt * 7, 1);
      p.position.y = clamp(p.position.y + p.vy * dt, ground, ground + 300);
      p.onGround = p.position.y <= ground + 0.05;
      if (p.position.y <= ground) { p.position.y = ground; p.vy = 0; }
    } else {
      if (this.keys.Space && p.onGround) {
        p.vy = 5.4;
        p.onGround = false;
        this.audio.jump?.();
      }
      p.vy -= 22 * dt;
      p.position.y += p.vy * dt;
      if (p.position.y <= ground) {
        if (!p.onGround && p.vy < -5) this.audio.land?.();
        p.position.y = ground;
        p.vy = 0;
        p.onGround = true;
      }
    }

    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (speed > 0.15) {
      const targetHeading = Math.atan2(p.vel.x, p.vel.z);
      let diff = ((targetHeading - this.playerHeading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.playerHeading += diff * Math.min(dt * 14, 1);
    }
    p.group.rotation.y = this.playerHeading;
    p.updateAnimation(dt, speed, p.aiming);
    p.grounded = p.onGround;

    // танец с таксой: игрок отбивает ритм руками и приседает
    if (this.danceTimer > 0 && speed < 1.2 && this.dog && this.dog.mode === 'dance') {
      const t = this.time * 9;
      const w = Math.sin(t);
      p.armL.rotation.x = -2.4 + w * 0.9;
      p.armR.rotation.x = -2.4 - w * 0.9;
      p.armL.rotation.z = 0.5 + w * 0.3;
      p.armR.rotation.z = -0.5 + w * 0.3;
      p.legL.rotation.x = w * 0.35;
      p.legR.rotation.x = -w * 0.35;
      p.group.position.y += Math.abs(Math.sin(t)) * 0.14;
      p.group.rotation.z = w * 0.06;
    } else {
      p.armL.rotation.z = 0;
      p.armR.rotation.z = 0;
      p.group.rotation.z = 0;
    }
    // сбитый машиной игрок валится на бок, пока не встанет
    if (this.knockTimer > 0) {
      const k = Math.min(1, this.knockTimer * 2.2);
      p.group.rotation.x = -1.35 * k;
      p.group.rotation.z = 0.25 * k;
    } else if (p.group.rotation.x !== 0) {
      p.group.rotation.x = 0;
      p.group.rotation.z = 0;
    }

    // footsteps
    if (speed > 1.2 && p.onGround) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprint ? 0.3 : 0.44;
        this._stepAlt = !this._stepAlt;
        if (onMars) this.audio.stepSand?.();
        else if (this._stepAlt) this.audio.stepGrass?.();
        else this.audio.step();
      }
    }

    p.aiming = this.mouse.right && !p.inVehicle;
    const scoped = p.aiming && p.weapon === 'sniper';
    p.group.visible = !(this.firstPerson || scoped);
    if (this.firstPerson || scoped) this.firstPersonCamera(dt, p);
    else this.updateCamera(dt, p.position.clone().add(new THREE.Vector3(0, this.focusHeight, 0)));
  }

  // ------------------------------------------------------------ driving

  exitSpecialVehicle(v) {
    const p = this.player;
    if (v.kind === 'boat' || v.kind === 'jetski' || v.kind === 'policeboat') {
      const side = new THREE.Vector3(Math.sin(v.heading), 0, -Math.cos(v.heading)).multiplyScalar(3.0);
      const ex = v.group.position.x + side.x, ez = v.group.position.z + side.z;
      const ex2 = v.group.position.x - side.x, ez2 = v.group.position.z - side.z;
      let tx = ex, tz = ez;
      if (this.world.isWater(tx, tz)) { tx = ex2; tz = ez2; }
      if (this.world.isWater(tx, tz)) {
        this.hud.notify('Причаль к берегу или пирсу, чтобы выйти');
        return false;
      }
      p.inVehicle = null;
      v.driver = null;
      v.speed = 0;
      if (v.rider) v.rider.visible = false;
      this.audio.doorOpen?.();
      this.audio.engineStop?.();
      p.group.visible = !this.firstPerson;
      p.position.set(tx, this.world.groundHeight(tx, tz), tz);
      p.vel.set(0, 0, 0);
      this.camDistTarget = 7.2;
      this.hud.setSpeed(false, 0);
      return true;
    }
    p.inVehicle = null;
    this.audio.doorOpen?.();
    this.audio.engineStop?.();
    if (v.kind === 'tank') this.tankFP = false;
    if (v.kind === 'tank' || v.kind === 'plane') {
      v.driver = null;
    } else {
      // покинутая машина остаётся припаркованной: ИИ за руль не садится
      v.driver = 'ai-parked';
      v.speed = 0;
      if (v.driverFigure) v.driverFigure.visible = false;
    }
    p.group.visible = !this.firstPerson;
    const side = new THREE.Vector3(Math.cos(v.heading), 0, -Math.sin(v.heading)).multiplyScalar(v.kind === 'tank' ? 4.4 : 3.6);
    p.position.set(v.group.position.x + side.x, 0, v.group.position.z + side.z);
    p.position.y = this.world.groundHeight(p.position.x, p.position.z, v.group.position.y);
    p.vel.set(0, 0, 0);
    this.camDistTarget = 7.2;
    this.hud.setSpeed(false, 0);
    if (v.kind === 'plane') {
      v.onGround = true;
      v.speed = 0;
      v.pitch = 0; v.roll = 0;
      v.group.rotation.set(0, Math.PI / 2 - v.heading, 0, 'YXZ');
      v.group.position.y = this.world.groundHeight(v.group.position.x, v.group.position.z);
    }
    return true;
  }

  toggleVehicle() {
    const p = this.player;
    if (!p.inVehicle && this.flight) this.flight = false;
    if (!p.inVehicle && this.extra && this.extra.stealRaceCar()) return;
    if (p.inVehicle) {
      const car = p.inVehicle;
      if (car.kind === 'plane' && (!car.onGround || car.speed > 6)) {
        this.hud.notify('Сначала посади самолёт и сбрось скорость');
        return;
      }
      if (car.kind === 'tank' || car.kind === 'plane' || car.kind === 'boat' || car.kind === 'jetski' || car.kind === 'policeboat') {
        this.exitSpecialVehicle(car);
        return;
      }
      p.inVehicle = null;
      car.driver = 'ai-parked';
      car.speed = 0;
      this.audio.doorOpen?.();
      this.audio.engineStop?.();
      if (car.driverFigure) car.driverFigure.visible = false;
      p.group.visible = !this.firstPerson;
      const side = new THREE.Vector3(-Math.cos(car.heading), 0, Math.sin(car.heading)).multiplyScalar(2.6);
      p.position.set(car.group.position.x + side.x, 0, car.group.position.z + side.z);
      p.position.y = this.world.groundHeight(p.position.x, p.position.z, car.group.position.y);
      p.vel.set(0, 0, 0);
      this.camDistTarget = 7.2;
      this.hud.setSpeed(false, 0);
      return;
    }
    // военная техника — приоритетнее: ближайший самолёт на аэродроме
    let bestPlane = null, bestPD = 6.8;
    for (const pl of this.planes) {
      if (pl.wrecked || pl.driver === 'player') continue;
      const d = pl.group.position.distanceTo(p.position);
      if (d < bestPD) { bestPD = d; bestPlane = pl; }
    }
    if (bestPlane) {
      const pl = bestPlane;
      p.inVehicle = pl;
      pl.driver = 'player';
      pl.parked = false;
      this.plane = pl;
      const gpy = this.world.groundHeight(pl.group.position.x, pl.group.position.z);
      if (pl.onGround) pl.group.position.y = gpy;
      p.group.visible = false;
      this.danceTimer = 0;
      this.yaw = Math.PI / 2 - pl.heading;
      this.pitch = -0.14;
      this.yawTarget = this.yaw; this.pitchTarget = this.pitch;
      this.camDistTarget = 16;
      this.audio.doorClose?.();
      this.audio.engineStart?.();
      this.audio.horn();
      this.hud.notify('Самолёт: W — газ на разбеге, Space — вверх / взлёт, Shift — вниз, A/D — руль/крен, F — выйти на земле');
      return;
    }
    // танки: армейский (угон) и личный танк Алексея
    let bestTank = null, bestTD = 7.8;
    for (const t of [this.personalTank, this.tank, ...this.baseTanks]) {
      if (!t || t.wrecked || t.driver === 'player') continue;
      const d = t.group.position.distanceTo(p.position);
      if (d < bestTD) { bestTD = d; bestTank = t; }
    }
    if (bestTank) {
      const tk = bestTank;
      const wasAi = tk.driver === 'ai';
      p.inVehicle = tk;
      tk.driver = 'player';
      this.tankFP = false;
      p.group.visible = false;
      this.danceTimer = 0;
      this.yaw = Math.PI / 2 - tk.heading;
      this.pitch = 0.16;
      this.yawTarget = this.yaw; this.pitchTarget = this.pitch;
      this.camDistTarget = 13.5;
      this.audio.horn();
      if (tk.personal) {
        this.hud.notify('Личный танк Алексея: W/S — ход, A/D — разворот, ЛКМ — выстрел из пушки');
      } else {
        this.hud.notify(wasAi ? 'Танк угнан! ЛКМ — выстрел из пушки' : 'Танк: W/S — ход, A/D — разворот, ЛКМ — выстрел из пушки');
        if (wasAi) this.addWanted(1);
      }
      return;
    }
    // водный транспорт: лодки, гидроциклы и полицейские катера
    let bestWater = null, bestWD = 5.4;
    for (const b of [...this.waterCraft, ...this.policeBoats]) {
      if (b.driver === 'player' || b.wrecked) continue;
      const d = b.group.position.distanceTo(p.position);
      if (d < bestWD) { bestWD = d; bestWater = b; }
    }
    if (bestWater) {
      const b = bestWater;
      const wasPoliceBoat = b.kind === 'policeboat';
      if (wasPoliceBoat) {
        const i = this.policeBoats.indexOf(b);
        if (i >= 0) this.policeBoats.splice(i, 1);
        this.waterCraft.push(b);
      }
      p.inVehicle = b;
      b.driver = 'player';
      b.speed = 0;
      p.group.visible = false;
      this.danceTimer = 0;
      this.yaw = Math.PI / 2 - b.heading;
      this.pitch = 0.18;
      this.yawTarget = this.yaw; this.pitchTarget = this.pitch;
      this.camDistTarget = b.kind === 'boat' || wasPoliceBoat ? 12 : 9;
      this.audio.horn();
      if (wasPoliceBoat) {
        this.addWanted(1);
        this.hud.notify('Угнан полицейский катер! W/S — газ, A/D — руль, Space — тормоз, F — причалить');
      } else if (b.kind === 'boat') {
        this.hud.notify('Катер: W/S — газ, A/D — руль, Space — тормоз, F — причалить и выйти');
      } else {
        this.hud.notify('Гидроцикл: W/S — газ, A/D — руль, Space — тормоз, F — причалить и выйти');
      }
      return;
    }
    let best = null, bestD = 4.6;
    const all = [...this.traffic, ...this.policeCars, ...(this.jobs ? this.jobs.cars : [])];
    for (const c of all) {
      if (c.driver === 'player' || c.wrecked) continue;
      const d = c.group.position.distanceTo(p.position);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (!best) return;
    p.inVehicle = best;
    best.driver = 'player';
    if (best.driverFigure) best.driverFigure.visible = false;
    p.group.visible = false;
    this.danceTimer = 0;
    this.camDistTarget = best.isPolice ? 9.2 : 8.6;
    if (best.isPolice) {
      this.addWanted(1);
      this.hud.notify(best.kind === 'swat' ? 'Угнан полицейский фургон SWAT!' : best.kind === 'army' ? 'Угнан армейский внедорожник!' : 'Угнан полицейский перехватчик!');
    } else {
      const vName = best.type === 'moto' ? 'мотоцикл' : best.type === 'quad' ? 'квадроцикл' : 'автомобиль';
      this.hud.notify(`Угнан ${vName}${best.type === 'moto' || best.type === 'quad' ? ' · W/S — газ, A/D — руль' : ''}`);
    }
    this.audio.horn();
  }

  updateWater(dt, craft) {
    if (craft.rider) craft.rider.visible = false;
    if (craft.wrecked) {
      // плавсредство уничтожено: тормозим, тушим и выбрасываем игрока на берег
      if (craft.update && craft.kind !== 'jetski') craft.update(dt, { throttle: 0, steer: 0, brake: true }, this.world);
      else craft.speed *= Math.max(0, 1 - dt * 3);
      this.player.position.copy(craft.group.position);
      this.wreckFx(craft.group.position, dt, 0.9);
      this._ejectCd = (this._ejectCd ?? 0) - dt;
      if (this._ejectCd <= 0) {
        this._ejectCd = 1.2;
        const shore = this.findShorePoint(craft.group.position.x, craft.group.position.z, 5, 460);
        if (shore) {
          this.ejectPlayerFromWreck(craft);
          this.hud.notify('Вы выбрались на берег');
        } else {
          this.hud.notify('Плавсредство тонет…');
        }
      }
      this.updateCamera(dt, craft.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)), true);
      return;
    }
    let throttle = 0, steer = 0, brake = false;
    if (this.keys.KeyW || this.keys.ArrowUp) throttle = 1;
    if (this.keys.KeyS || this.keys.ArrowDown) throttle = -1;
    if (this.keys.KeyA || this.keys.ArrowLeft) steer -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) steer += 1;
    if (this.keys.Space) brake = true;
    craft.update(dt, { throttle, steer, brake }, this.world);
    this.player.position.copy(craft.group.position);
    this.playerHeading = craft.heading;
    const targetYaw = Math.PI / 2 - craft.heading;
    let d = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += d * Math.min(dt * 2.6, 1);
    this.yawTarget = this.yaw;
    this.camDistTarget = craft.kind === 'boat' || craft.kind === 'policeboat' ? 12 : 9;
    this.updateCamera(dt, craft.group.position.clone().add(new THREE.Vector3(0, 1.6, 0)), true);
    this.audio.setEngine(true, Math.abs(craft.speed) * 0.6 + 2, throttle);
  }

  // ------------------------------------------------------------ helicopters & pickups

  updateHelis(dt) {
    const want = this.wanted >= 6 ? 2 : this.wanted === 5 ? 1 : this.wanted === 4 ? 1 : 0;
    const wantTier = this.wanted >= 5 ? 'army' : 'police';
    if (this.helis.length < want) {
      const alive = this.helis.filter((h) => !h.dead);
      const needArmy = wantTier === 'army' ? alive.filter((h) => h.tier === 'army').length : 0;
      const needPolice = wantTier === 'police' ? alive.filter((h) => h.tier === 'police').length : 0;
      const mk = (tier) => {
        const a = Math.random() * Math.PI * 2;
        const r = 150 + Math.random() * 40;
        const x = clamp(this.player.position.x + Math.cos(a) * r, -1200, 1200);
        const z = clamp(this.player.position.z + Math.sin(a) * r, -1200, 1200);
        const h = new Heli(this.scene, x, z, tier, tier === 'army' ? 30 : 24);
        this.helis.push(h);
      };
      if (wantTier === 'army' && needArmy < Math.min(want, 2)) mk('army');
      else if (wantTier === 'police' && needPolice < 1) mk('police');
      if (this.tierNotified < this.wanted && this.wanted >= 4) {
        this.tierNotified = this.wanted;
        this.hud.notify(wantTier === 'army' ? '⚠ АРМИЯ: боевые вертолёты в воздухе!' : '⚠ ПОЛИЦИЯ: вертолёт-перехватчик в воздухе!');
      }
    }
    const p = this.player.position;
    for (let i = this.helis.length - 1; i >= 0; i--) {
      const h = this.helis[i];
      if (!h) { this.helis.splice(i, 1); continue; }
      if (h.dead) {
        disposeGroup(h.group, this.scene);
        this.helis.splice(i, 1);
        continue;
      }
      const res = h.update(dt, p, this.world);
      if (res && res.crashed) {
        const pos = res.pos;
        this.spawnExplosion(pos.clone(), 11, 120, true);
        for (let k = 0; k < 26; k++) {
          const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 11;
          this.neon4?.addDebris(pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0.8, (Math.random() - 0.5) * 3)),
            k % 4 === 0 ? 0xff7a2e : k % 4 === 1 ? 0x2a2e34 : 0x15171c,
            0.22 + Math.random() * 0.38,
            new THREE.Vector3(Math.cos(a) * s, 3 + Math.random() * 8, Math.sin(a) * s), 3.4);
        }
        this.kills++;
        this.cash += h.tier === 'army' ? 1500 : 750;
        this.updateStats();
        this.hud.notify('Вертолёт врезался в землю и взорвался! +TC ' + (h.tier === 'army' ? '1500' : '750'));
        this.scene.remove(h.group);
        this.helis.splice(i, 1);
        continue;
      }
      if (res && res.shoot) {
        this.audio.shot('rifle');
        const from = h.group.position.clone().add(new THREE.Vector3(0, -0.6, 0));
        const tier = res.tier;
        const shots = tier === 'army' ? 3 : 1;
        for (let s = 0; s < shots; s++) {
          const end = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 1.0 + Math.random() * 1.4, (Math.random() - 0.5) * 4));
          if (tier === 'army') this.spawnTracer(from, end);
          else this.spawnTracer(from, end);
          if (Math.random() < (tier === 'army' ? 0.3 : 0.34)) {
            this.damagePlayer(tier === 'army' ? 9 + Math.random() * 5 : 6 + Math.random() * 4, h.group.position);
          }
        }
        this.flashMuzzle(from);
      }
    }
    // если розыск упал ниже 4 звёзд — вертолёты уходят
    if (this.wanted < 4 && this.helis.length) {
      for (const h of this.helis) this.scene.remove(h.group);
      this.helis.length = 0;
    }
  }

  updatePickups(dt) {
    if (!this.medkits.length) return;
    const p = this.player;
    for (const k of this.medkits) {
      if (!k.active) {
        k.respawn -= dt;
        if (k.respawn <= 0) {
          k.active = true;
          k.group.visible = true;
          k.beam.visible = true;
        }
        continue;
      }
      k.group.rotation.y += dt * 1.7;
      k.group.position.y = k.y + Math.sin(this.time * 2.6 + k.x * 0.1) * 0.14;
      const dx = p.position.x - k.x, dz = p.position.z - k.z;
      const dy = p.position.y + 0.8 - k.group.position.y;
      if (dx * dx + dz * dz < 2.6 && Math.abs(dy) < 3.2) {
        if (k.type === 'medkit') {
          if (p.health >= 99.5) continue;
          p.health = Math.min(100, p.health + 50);
          this.hud.notify('Аптечка: +50 HP');
        } else {
          if (p.armor >= 99.5) continue;
          p.armor = Math.min(100, p.armor + 50);
          this.hud.notify('Бронежилет: +50 AR');
        }
        this.audio.cash?.();
        this.audio.pickup?.();
        k.active = false;
        k.respawn = 26;
        k.group.visible = false;
        k.beam.visible = false;
      }
    }
  }

  damageHeli(h, dmg) {
    if (h.dead || h.crashing) return;
    if (dmg < 120) dmg *= 0.55;   // пули пробивают вертолёт, но хуже РПГ/взрывов
    h.hp -= dmg;
    if (h.hp <= 0 && !h.crashing) {
      h.crashing = true;
      h.fallV = -2 - Math.random() * 3;
      h.driftX = (Math.random() - 0.5) * 9;
      h.driftZ = (Math.random() - 0.5) * 9;
      h.spinZ = (Math.random() < 0.5 ? -1 : 1) * (1.6 + Math.random() * 2.4);
      h.spinX = (Math.random() - 0.5) * 2.4;
      this.spawnExplosion(h.group.position.clone(), 2.6, 0, false);
      this.audio.hit();
      this.hud.notify(h.tier === 'army' ? 'Боевой вертолёт сбит! Падает!' : 'Вертолёт полиции сбит! Падает!');
    }
  }

  // ------------------------------------------------------------ destruction helpers

  // все машины мира: трафик, полиция, машины заданий и тачка игрока за рулём
  allCars() {
    const seen = new Set();
    const out = [];
    const push = (c) => { if (c && !seen.has(c)) { seen.add(c); out.push(c); } };
    for (const c of this.traffic) push(c);
    for (const c of this.policeCars) push(c);
    if (this.jobs && this.jobs.cars) for (const c of this.jobs.cars) push(c);
    const veh = this.player && this.player.inVehicle;
    if (veh && veh.spec) push(veh);
    return out;
  }

  // выброс игрока из уничтоженной техники на ближайшую сушу
  ejectPlayerFromWreck(v) {
    const p = this.player;
    if (p.inVehicle !== v) return;
    p.inVehicle = null;
    v.driver = null;
    if (v.driverFigure) v.driverFigure.visible = false;
    if (v.rider) v.rider.visible = false;
    p.group.visible = !this.firstPerson;
    let tx = v.group.position.x, tz = v.group.position.z;
    if (this.world.isWater(tx, tz)) {
      const land = this.nearestLandPoint(tx, tz);
      tx = land.x; tz = land.z;
    }
    p.position.set(tx, this.world.groundHeight(tx, tz), tz);
    p.vel.set(0, 0, 0);
    p.vy = 0; p.onGround = true;
    this.camDistTarget = 7.2;
    this.hud.setSpeed(false, 0);
  }

  // ближайшая гарантированно сухая точка (город, поселения, острова)
  nearestLandPoint(x, z) {
    let best = null, bestD = Infinity;
    const consider = (px, pz) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < bestD && !this.world.isWater(px, pz)) { bestD = d; best = { x: px, z: pz }; }
    };
    const edge = this.world.seaEdge - 10;
    consider(clamp(x, -edge, edge), clamp(z, -edge, edge));
    for (const m of this.world.landmasses || []) {
      consider(clamp(x, m.x - m.w / 2 + 10, m.x + m.w / 2 - 10), clamp(z, m.z - m.d / 2 + 10, m.z + m.d / 2 - 10));
    }
    for (const isl of this.world.islands || []) {
      const dx = x - isl.x, dz = z - isl.z;
      const d = Math.hypot(dx, dz) || 1;
      const r = Math.max(0, isl.r - 8);
      const k = Math.min(d, r);
      consider(isl.x + (dx / d) * k, isl.z + (dz / d) * k);
    }
    return best || { x: 0, z: -34 };
  }

  findShorePoint(x, z, rMin = 6, rMax = 30) {
    const w = this.world;
    for (let r = rMin; r <= rMax; r += 3) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2;
        const cx = x + Math.cos(ang) * r, cz = z + Math.sin(ang) * r;
        if (Math.abs(cx) > 1230 || Math.abs(cz) > 1230) continue;
        if (!w.isWater(cx, cz)) return { x: cx, z: cz };
      }
    }
    return null;
  }

  damageCar(car, dmg, srcPos = null, byPlayer = true) {
    if (!car || car.wrecked || dmg <= 0) return;
    if (typeof car.health !== 'number') { car.maxHealth = car.maxHealth || 150; car.health = car.maxHealth; }
    //度量: пули не разрушают машину за один магазин — только вмятины и выбитое стекло
    if (dmg < 120) dmg *= 0.13;
    // броня СТО: поглощает половину входящего урона, пока не кончится
    if (car.armor > 0) {
      const abs = Math.min(car.armor, dmg * 0.5);
      car.armor -= abs;
      dmg -= abs;
      if (car.armor <= 0) { car.armor = 0; this.hud?.notify?.('Броня машины пробита!'); }
    }
    car.health -= dmg;
    if (this.cityLife) this.cityLife.onCarDamaged(car, dmg, byPlayer);
    // тяжёлое повреждение: двигатель глохнет — машина дымит и останавливается
    if (car.health > 0 && car.health / car.maxHealth < 0.28 && !car.engineDead) { car.engineDead = true; this.audio.carHit?.(); }
    // стёкла вылетают при серьёзном повреждении, кузов мнётся (детали отлетают ниже)
    if (car.glassMesh && car.glassMesh.visible && dmg >= 8 && car.health / car.maxHealth < 0.72) {
      car.glassMesh.visible = false;
      if (!car._glassBrokeSfx) { car._glassBrokeSfx = true; this.audio.crashMetal?.(); }
      if (srcPos && this.addDebris) {
        const p = car.group.position.clone().add(new THREE.Vector3(0, 1.1, 0));
        for (let i = 0; i < 5; i++) this.neon4?.addDebris(p, 0xbfe8ff, 0.06, new THREE.Vector3((Math.random() - 0.5) * 6, 1 + Math.random() * 3, (Math.random() - 0.5) * 6), 2.5);
      }
    }
    if (typeof car.updatePartsState === 'function') car.updatePartsState();
    if (car.health > 0) return;
    car.health = 0;
    const pos = car.group.position.clone();
    pos.y += 0.8;
    const wasPlayer = this.player && this.player.inVehicle === car;
    wreckCar(car);
    this.destroyedVehicles++;
    if (wasPlayer) this.hud.notify('Машина взорвалась!');
    this.spawnExplosion(pos, 8.5, 70, byPlayer);
  }

  damageTank(tank, dmg, byPlayer = true, heavy = false) {
    if (!tank || tank.wrecked || dmg <= 0) return;
    // пули почти не пробивают броню — только РПГ, взрывы, лазер и суперудары
    if (heavy) dmg *= 2.2;
    else if (dmg < 120) dmg *= 0.08;
    tank.health -= dmg;
    if (tank.health > 0) return;
    tank.health = 0;
    tank.wrecked = true;
    tank.speed = 0;
    tank.burning = 6;
    tank.respawnTimer = tank.personal ? 14 : 10;
    if (tank.driver === 'player') tank.driver = null;
    tank.group.rotation.z = 0.16;
    // башня срывает с шасси, летит по параболе и приземляется рядом
    if (tank.turret && tank.turret.parent) {
      const wp = new THREE.Vector3(), wq = new THREE.Quaternion();
      tank.turret.getWorldPosition(wp); tank.turret.getWorldQuaternion(wq);
      tank.group.remove(tank.turret);
      this.scene.add(tank.turret);
      tank.turret.position.copy(wp); tank.turret.quaternion.copy(wq);
      this.flyingTurrets.push({
        mesh: tank.turret, tank,
        vel: new THREE.Vector3((Math.random() - 0.5) * 8, 9 + Math.random() * 6, (Math.random() - 0.5) * 8),
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9),
        t: 0, landed: false,
      });
    }
    const pos = tank.group.position.clone();
    pos.y += 1.4;
    this.destroyedVehicles++;
    this.spawnExplosion(pos, 11, 100, byPlayer);
    if (tank.personal) {
      this.hud.notify('Личный танк Алексея подбит! Мастерская вернёт его через 14 с');
    } else {
      this.cash += 2000;
      this.kills++;
      this.hud.notify('Танк армии уничтожен! +TC 2000');
      this.updateStats();
    }
    this.ejectPlayerFromWreck(tank);
  }

  respawnTankHome(tank) {
    const h = tank.home || { x: -12, z: -46, heading: 0 };
    tank.group.position.set(h.x, this.world.groundHeight(h.x, h.z), h.z);
    tank.heading = h.heading;
    tank.speed = 0;
    tank.group.rotation.set(0, Math.PI / 2 - h.heading, 0, 'YXZ');
    tank.health = tank.maxHealth;
    tank.wrecked = false;
    tank.burning = 0;
    tank.respawnTimer = 0;
    tank.group.visible = true;
    tank.driver = null;
  }

  damagePlane(plane, dmg, byPlayer = true) {
    if (!plane || plane.wrecked || dmg <= 0) return;
    plane.health -= dmg;
    if (plane.health > 0) return;
    plane.health = 0;
    plane.wrecked = true;
    plane.speed = 0;
    plane.burnTimer = 4;
    plane.respawnTimer = 12;
    plane.driver = null;
    const pos = plane.group.position.clone();
    pos.y += 1.4;
    plane.group.visible = false;
    const wasPlayer = this.player && this.player.inVehicle === plane;
    this.destroyedVehicles++;
    this.spawnExplosion(pos, 10, 70, byPlayer);
    this.hud.notify('Самолёт уничтожен! Новый борт прибудет на аэродром через 12 с');
    if (wasPlayer) this.ejectPlayerFromWreck(plane);
  }

  damageBoat(boat, dmg, byPlayer = true) {
    if (!boat || boat.wrecked || dmg <= 0) return;
    if (typeof boat.health !== 'number') { boat.maxHealth = boat.maxHealth || 150; boat.health = boat.maxHealth; }
    boat.health -= dmg;
    if (boat.health > 0) return;
    boat.health = 0;
    boat.wrecked = true;
    boat.burning = 5;
    boat.sinkTimer = 6;
    boat._home = boat._home || { x: boat.group.position.x, z: boat.group.position.z, heading: boat.heading };
    boat.respawnTimer = boat.isPolice ? 0 : 24;
    const pos = boat.group.position.clone();
    pos.y += 0.6;
    this.destroyedVehicles++;
    this.spawnExplosion(pos, 7.5, 60, byPlayer);
    if (boat.isPolice) {
      this.hud.notify('Полицейский катер уничтожен!');
    } else {
      this.hud.notify(this.player.inVehicle === boat ? 'Плавсредство уничтожено!' : 'Лодка уничтожена!');
      if (byPlayer) { this.cash += 80; this.updateStats(); }
    }
  }

  // частицы огня и дыма для горящей техники
  wreckFx(pos, dt, scale = 1) {
    this._fxTimer = (this._fxTimer ?? 0) - dt;
    if (this._fxTimer > 0) return;
    this._fxTimer = 0.07;
    if (this.flames.length < 60) {
      if (!this._flameGeo) this._flameGeo = new THREE.ConeGeometry(0.42, 1.5, 6);
      if (!this._flamePool) this._flamePool = [];
      let flame = this._flamePool.pop();
      if (!flame) {
        flame = new THREE.Mesh(this._flameGeo, new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
        this.scene.add(flame);
      }
      flame.visible = true;
      flame.material.color.setHex(Math.random() < 0.5 ? 0xffb040 : 0xff6a1e);
      flame.material.opacity = 0.85;
      flame.position.set(
        pos.x + (Math.random() - 0.5) * 1.2 * scale,
        pos.y + 1.0 + Math.random() * 0.4,
        pos.z + (Math.random() - 0.5) * 1.2 * scale
      );
      flame.scale.setScalar(scale * (0.8 + Math.random() * 0.7));
      flame.rotation.y = Math.random() * 3;
      this.flames.push({ mesh: flame, t: 0, life: 0.3 + Math.random() * 0.2, vy: 2.4 + Math.random() * 1.6 });
    }
    if (this.smokes.length < 48 && Math.random() < 0.6) {
      if (!this._smokeGeo) this._smokeGeo = new THREE.SphereGeometry(0.5, 8, 6);
      if (!this._wreckSmokePool) this._wreckSmokePool = [];
      let smoke = this._wreckSmokePool.pop();
      if (!smoke) {
        smoke = new THREE.Mesh(this._smokeGeo, new THREE.MeshBasicMaterial({ color: 0x2a2a2e, transparent: true, opacity: 0.5, depthWrite: false }));
        this.scene.add(smoke);
      }
      smoke.visible = true;
      smoke.material.opacity = 0.5;
      smoke.position.set(
        pos.x + (Math.random() - 0.5) * 1.0 * scale,
        pos.y + 1.6 * scale,
        pos.z + (Math.random() - 0.5) * 1.0 * scale
      );
      this.smokes.push({ mesh: smoke, t: 0, life: 1.1 + Math.random() * 0.6, vy: 2.0 + Math.random() * 1.2, s0: scale * (0.9 + Math.random() * 0.5) });
    }
  }

  updateWreckFx(dt) {
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i];
      f.t += dt;
      const k = f.t / f.life;
      f.mesh.position.y += f.vy * dt;
      f.mesh.scale.setScalar(Math.max(0.05, f.mesh.scale.x * (1 - dt * 1.4)));
      f.mesh.material.opacity = Math.max(0, 0.85 * (1 - k));
      if (f.t >= f.life) {
        f.mesh.visible = false;
        this._flamePool.push(f.mesh);
        this.flames.splice(i, 1);
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const s = this.smokes[i];
      s.t += dt;
      const k = s.t / s.life;
      s.mesh.position.y += s.vy * dt;
      s.mesh.scale.setScalar(s.s0 * (1 + k * 2.2));
      s.mesh.material.opacity = Math.max(0, 0.5 * (1 - k));
      if (s.t >= s.life) {
        s.mesh.visible = false;
        this._wreckSmokePool.push(s.mesh);
        this.smokes.splice(i, 1);
      }
    }
  }

  // горение обломков, респавн уничтоженной техники
  updateDestroyed(dt) {
    for (let i = this.flyingTurrets.length - 1; i >= 0; i--) {
      const f = this.flyingTurrets[i];
      f.t += dt;
      if (!f.landed) {
        f.vel.y -= 22 * dt;
        f.mesh.position.addScaledVector(f.vel, dt);
        f.mesh.rotation.x += f.spin.x * dt;
        f.mesh.rotation.y += f.spin.y * dt;
        f.mesh.rotation.z += f.spin.z * dt;
        const gy = this.world.groundHeight(f.mesh.position.x, f.mesh.position.z) + 0.6;
        if (f.mesh.position.y <= gy) {
          f.mesh.position.y = gy;
          if (f.vel.y < -3) {
            f.vel.y = -f.vel.y * 0.28; f.vel.x *= 0.6; f.vel.z *= 0.6; f.spin.multiplyScalar(0.55);
            this.spawnExplosion(f.mesh.position.clone(), 2.2, 0, false);
          } else { f.vel.set(0, 0, 0); f.spin.set(0, 0, 0); f.landed = true; }
        }
      }
      if (f.t > 22 || (f.tank && !f.tank.wrecked)) {
        if (f.tank && f.tank.turret && f.tank.turret.parent !== f.tank.group) {
          this.scene.remove(f.mesh);
          f.tank.group.add(f.tank.turret);
          f.tank.turret.position.set(0, 1.72, -0.2);
          f.tank.turret.rotation.set(0, 0, 0);
        }
        this.flyingTurrets.splice(i, 1);
      }
    }
    for (const car of this.allCars()) {
      if (!car.wrecked) continue;
      if (car.burning > 0) {
        car.burning -= dt;
        this.wreckFx(car.group.position, dt, 0.8);
        if (Math.random() < dt * 1.8) {
          const off = new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.9, (Math.random() - 0.5) * 1.6);
          this.spawnExplosion(car.group.position.clone().add(off), 3.2, 0, false);
        }
        if (car.burning < 0) car.burning = 0;
      }
    }
    for (const plane of this.planes) {
      if (!plane.wrecked) continue;
      if (plane.burnTimer > 0) {
        plane.burnTimer -= dt;
        this.wreckFx(plane.group.position, dt, 1.3);
      }
      plane.respawnTimer -= dt;
      if (plane.respawnTimer <= 0) this.respawnPlaneHome(plane);
    }
    for (const tank of [this.personalTank, this.tank, ...this.baseTanks]) {
      if (!tank || !tank.wrecked) continue;
      if (tank.burning > 0) {
        tank.burning -= dt;
        this.wreckFx(tank.group.position, dt, 1.5);
        if (tank.burning < 0) tank.burning = 0;
      }
      tank.respawnTimer -= dt;
      if (tank.respawnTimer <= 0) {
        if (tank.personal) {
          this.respawnTankHome(tank);
          this.hud.notify('Личный танк Алексея отремонтирован и ждёт у старта');
        } else if (this.tank === tank) {
          if (this.player.inVehicle === tank) this.ejectPlayerFromWreck(tank);
          this.scene.remove(tank.group);
          this.tank = null;
        } else if (this.baseTanks.includes(tank)) {
          this.respawnTankHome(tank);
          tank.driver = 'ai';
          tank.aiCd = 2 + Math.random() * 3;
        } else {
          this.respawnTankHome(tank);
          if (tank.driver === null || tank.driver === undefined) tank.driver = 'ai';
        }
      }
    }
    for (const b of this.waterCraft) {
      if (!b.wrecked) continue;
      if (b.burning > 0) {
        b.burning -= dt;
        this.wreckFx(b.group.position, dt, 0.9);
        if (b.burning < 0) b.burning = 0;
      }
      if (b.sinkTimer > 0) {
        b.sinkTimer -= dt;
        b.group.position.y -= dt * 0.28;
        if (b.sinkTimer <= 0) b.group.visible = false;
      } else if (b.respawnTimer > 0) {
        b.respawnTimer -= dt;
        if (b.respawnTimer <= 0) {
          const h = b._home || { x: b.group.position.x, z: b.group.position.z, heading: b.heading };
          b.group.position.set(h.x, this.world.waterY + 0.12, h.z);
          b.heading = h.heading;
          b.speed = 0; b.steer = 0;
          b.health = b.maxHealth || 180;
          b.wrecked = false; b.burning = 0; b.sinkTimer = 0;
          b.group.visible = true;
          b.group.rotation.set(0, Math.PI / 2 - b.heading, 0, 'YXZ');
        }
      }
    }
    this.updateWreckFx(dt);
  }

  // полицейские катера: выходят в море по розыску, догоняют и высаживают десант на берег
  updatePoliceBoats(dt) {
    const onMars = !!(this.special && this.special.onMars);
    const p = this.player.position;
    // очистка/потопление подбитых катеров
    for (let i = this.policeBoats.length - 1; i >= 0; i--) {
      const b = this.policeBoats[i];
      if (!b.wrecked) continue;
      if (b.burning > 0) { b.burning -= dt; this.wreckFx(b.group.position, dt, 1.0); }
      b.sinkTimer = (b.sinkTimer ?? 5) - dt;
      b.group.position.y -= dt * 0.3;
      b.group.rotation.z += dt * 0.25;
      if (b.sinkTimer <= 0) {
        this.scene.remove(b.group);
        this.policeBoats.splice(i, 1);
      }
    }
    if (onMars) return;
    if (this.wanted > 0) {
      const maxBoats = this.wanted >= 5 ? 3 : this.wanted >= 3 ? 2 : 1;
      this.policeBoatTimer -= dt;
      if (this.policeBoats.length < maxBoats && this.policeBoatTimer <= 0 && this.wantedTimer > 6) {
        this.policeBoatTimer = 6;
        let sp = null;
        for (let r = 120; r <= 560 && !sp; r += 40) {
          for (let k = 0; k < 8; k++) {
            const a = Math.random() * Math.PI * 2;
            const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
            if (Math.abs(x) > 1150 || Math.abs(z) > 1150) continue;
            if (this.world.isWater(x, z)) { sp = { x, z }; break; }
          }
        }
        if (sp) {
          const pb = new PoliceBoat(this.scene, sp.x, sp.z, Math.atan2(p.z - sp.z, p.x - sp.x));
          pb.crew = this.wanted >= 3 ? 3 : 2;
          this.policeBoats.push(pb);
          this.hud.notify('Полицейский катер вышел в море!');
        }
      }
    }
    for (let i = this.policeBoats.length - 1; i >= 0; i--) {
      const b = this.policeBoats[i];
      if (b.wrecked) continue;
      const tx = b.landing ? b.landing.x : p.x;
      const tz = b.landing ? b.landing.z : p.z;
      const dx = tx - b.group.position.x, dz = tz - b.group.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 640) {
        disposeGroup(b.group, this.scene);
        this.policeBoats.splice(i, 1);
        continue;
      }
      const desired = Math.atan2(dz, dx);
      const diff = ((desired - b.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const steer = clamp(diff * 2.0, -1, 1);
      const throttle = dist > 14 ? 1 : 0.15;
      b.update(dt, { throttle, steer, brake: false }, this.world);
      if (!b.landing && dist < 52) {
        const shore = this.findShorePoint(b.group.position.x, b.group.position.z, 7, 28);
        if (shore) b.landing = shore;
      }
      let landed = false;
      if (b.landing) {
        if (Math.abs(b.speed) < 1.5) b._stuckT = (b._stuckT || 0) + dt;
        else b._stuckT = 0;
        landed = dist < 11 || (b._stuckT || 0) > 3.5;
      }
      if (landed) {
        const shore = this.findShorePoint(b.group.position.x, b.group.position.z, 4, 24) || b.landing;
        const tier = b.crewTier || (this.wanted >= 4 ? 'fbi' : this.wanted >= 3 ? 'swat' : this.wanted >= 2 ? 'sheriff' : 'cop');
        const crew = Math.max(0, b.crew || 0);
        for (let k = 0; k < crew; k++) {
          const sx = shore.x + (Math.random() - 0.5) * 2.6, sz = shore.z + (Math.random() - 0.5) * 2.6;
          if (this.world.isWater(sx, sz)) continue;
          const cop = new Cop(this.scene, sx, sz, tier);
          cop.position.set(sx, this.world.groundHeight(sx, sz), sz);
          cop.group.position.copy(cop.position);
          cop.deployCd = 0.8;
          this.cops.push(cop);
        }
        if (crew > 0) this.hud.notify(tier === 'fbi' ? 'ФБР высадилось с катера!' : tier === 'swat' ? 'SWAT высадился с катера на берег!' : 'Копы высадились с катера на берег!');
        // катер всегда исчезает после высадки
        this.scene.remove(b.group);
        this.policeBoats.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ tank / plane

  updateTank(dt, tank) {
    if (tank.wrecked) {
      this.tankFP = false;
      this.ejectPlayerFromWreck(tank);
      this.hud.notify('Танк подбит — вы выброшены!');
      return;
    }
    let throttle = 0, steer = 0;
    if (this.keys.KeyW || this.keys.ArrowUp) throttle = 1;
    if (this.keys.KeyS || this.keys.ArrowDown) throttle = -1;
    if (this.keys.KeyA || this.keys.ArrowLeft) steer -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) steer += 1;
    tank.place(dt, throttle, steer);
    resolveCircle(tank.group.position, 2.8, this.world.colliders, 0.3);
    clampToWorld(tank.group.position, 8);
    tank.group.position.y = this.world.groundHeight(tank.group.position.x, tank.group.position.z);
    this.lookDy = 0;
    if (this.tankFP) {
      // вид наводчика: мышь крутит башню и поднимает/опускает ствол
      this.pitch = clamp(this.pitch, -0.2, 0.58);
      this.pitchTarget = clamp(this.pitchTarget, -0.2, 0.58);
      tank.aimTurret(Math.PI / 2 - this.yaw, this.pitch);
    } else {
      // камера едет за корпусом, мышь вращает башню
      if (this.lookTimer <= 0.05) {
        const want = Math.PI / 2 - tank.heading;
        let d = ((want - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.yaw += d * Math.min(dt * 2.6, 1);
        this.yawTarget = this.yaw;
      }
      tank.aimTurret(Math.PI / 2 - this.yaw, 0);
    }
    this.tankFireCd = Math.max(0, this.tankFireCd - dt);
    if (this.mouse.left && this.tankFireCd <= 0) {
      this.tankFireCd = 1.1;
      this.tankCannonShot(tank, this.yaw, true, tank.turretPitch);
    }
    // давим пешеходов и копов
    if (Math.abs(tank.speed) > 1.2) {
      const fwd = new THREE.Vector3(Math.cos(tank.heading), 0, Math.sin(tank.heading)).multiplyScalar(Math.sign(tank.speed));
      for (const ped of this.peds) {
        if (ped.dead) continue;
        if (ped.position.distanceTo(tank.group.position) < 3.4) this.hurtPed(ped, 500, fwd);
      }
      for (const cop of this.cops) {
        if (cop.dead) continue;
        if (cop.position.distanceTo(tank.group.position) < 3.4) {
          cop.hp -= 500; cop._lastHitDmg = 500;
          if (cop.hp <= 0) this.killCop(cop, fwd);
        }
      }
    }
    this.player.position.copy(tank.group.position);
    this.playerHeading = tank.heading;
    if (this.tankFP) {
      // камера в башенке наводчика, смотрит ровно туда же, куда ствол
      tank.group.updateMatrixWorld(true);
      const camPos = tank.turret.getWorldPosition(new THREE.Vector3());
      camPos.y += 0.7;
      const fwd = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
      camPos.addScaledVector(fwd, 0.95);
      this.camera.position.copy(camPos);
      this.camera.lookAt(camPos.clone().addScaledVector(fwd, 80));
      const fov = 58;
      if (Math.abs(this.camera.fov - fov) > 0.1) {
        this.camera.fov = lerp(this.camera.fov, fov, Math.min(dt * 8, 1));
        this.camera.updateProjectionMatrix();
      }
    } else {
      this.updateCamera(dt, tank.group.position.clone().add(new THREE.Vector3(0, 3.0, 0)), true);
    }
    if (Math.abs(tank.speed) > 0.2) this.audio.setEngine(true, tank.speed * 1.4, throttle);
  }

  toggleTankFP() {
    this.tankFP = !this.tankFP;
    if (this.tankFP) {
      this.pitch = 0;
      this.pitchTarget = 0;
      this.yawTarget = this.yaw;
      this.hud.notify('Вид наводчика: мышь — башня и ствол вверх/вниз, ЛКМ — выстрел, B — обычный вид');
    } else {
      this.pitch = 0.16;
      this.pitchTarget = this.pitch;
      this.hud.notify('Вид танка от третьего лица');
    }
  }

  tankCannonShot(tank, yawDir, byPlayer, pitch = 0) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const dir = new THREE.Vector3(Math.sin(yawDir) * cp, sp, Math.cos(yawDir) * cp).normalize();
    const origin = tank.muzzleWorld();
    // снаряд летит до первой преграды: здания, техника, люди, земля
    let bestT = 240, hitKind = 'sky';
    const cb = this.raycastColliders(origin, dir, bestT);
    if (cb !== null && cb < bestT) { bestT = cb; hitKind = 'world'; }
    const hc = this._tankHitSphere || (this._tankHitSphere = { x: 0, y: 0, z: 0 });
    for (const a of [...this.peds, ...this.cops]) {
      if (a.dead || a === this.player) continue;
      hc.x = a.position.x; hc.y = a.position.y + 0.9; hc.z = a.position.z;
      const t = this.raySphere(origin, dir, hc, 1.05);
      if (t !== null && t < bestT) { bestT = t; hitKind = 'actor'; }
    }
    for (const c of this.allCars()) {
      if (c.wrecked) continue;
      const ctr = c.group.position.clone().add(new THREE.Vector3(0, 0.8, 0));
      const t = this.raySphere(origin, dir, ctr, c.kind === 'van' || c.kind === 'swat' || c.kind === 'army' ? 2.0 : 1.6);
      if (t !== null && t < bestT) { bestT = t; hitKind = 'car'; }
    }
    for (const pl of this.planes) {
      if (pl.wrecked) continue;
      const t = pl.rayHit(origin, dir, bestT);
      if (t !== null && t < bestT) { bestT = t; hitKind = 'plane'; }
    }
    for (let d = 2; d < bestT; d += 2) {
      const gx = origin.x + dir.x * d, gz = origin.z + dir.z * d, gy = origin.y + dir.y * d;
      if (gy <= this.world.groundHeight(gx, gz) + 0.05) { bestT = d; hitKind = 'ground'; break; }
    }
    const end = origin.clone().addScaledVector(dir, bestT);
    this.spawnTracer(origin, end);
    this.flashMuzzle(origin);
    this.audio.shot('rifle');
    this.audio.tankFire?.();
    if (hitKind !== 'sky') {
      this.audio.hit();
      if (hitKind === 'ground' || hitKind === 'world') end.y = Math.max(end.y, this.world.groundHeight(end.x, end.z) + 0.15);
      this.spawnExplosion(end, 11.5, byPlayer ? 420 : 60, byPlayer);
    }
    if (byPlayer) { this.addWanted(2); this.updateStats(); }
  }

  updatePlane(dt, plane) {
    if (plane.wrecked) {
      this.ejectPlayerFromWreck(plane);
      return;
    }
    let throttle = 0, steer = 0, climb = 0, brake = false;
    if (this.keys.KeyW || this.keys.ArrowUp) throttle = 1;
    if (this.keys.KeyS || this.keys.ArrowDown) { throttle = -1; if (plane.onGround) brake = true; }
    if (this.keys.KeyA || this.keys.ArrowLeft) steer -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) steer += 1;
    if (this.keys.Space) climb = 1;
    if (this.keys.ShiftLeft || this.keys.ShiftRight) climb = -1;
    const ev = plane.update(dt, { throttle, steer, climb, brake }, this.world);
    if (ev === 'takeoff') {
      this.hud.notify('Отрыв! Space — вверх, Shift — вниз');
      this.audio.horn();
    } else if (ev === 'bump') {
      this.hud.notify('Препятствие! Развернись или взлети');
    } else if (ev === 'landed') {
      this.hud.notify('Успешная посадка. F — выйти из самолёта');
      this.audio.hit();
    } else if (ev && ev.startsWith('crash')) {
      this.crashPlane(plane, ev);
    }
    if (this.player.inVehicle !== plane) return;
    this.player.position.copy(plane.group.position);
    this.playerHeading = plane.heading;
    // камера-погоня: позади и чуть выше
    const targetYaw = Math.PI / 2 - plane.heading;
    let d = ((targetYaw - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    this.yaw += d * Math.min(dt * 2.4, 1);
    this.yawTarget = this.yaw;
    const targetPitch = -0.14 + plane.pitch * 0.7;
    this.pitch += (targetPitch - this.pitch) * Math.min(dt * 2.5, 1);
    this.pitchTarget = this.pitch;
    this.camDistTarget = 15 + Math.abs(plane.speed) * 0.14;
    this.updateCamera(dt, plane.group.position.clone().add(new THREE.Vector3(0, 1.8, 0)), true);
    if (!plane.onGround || Math.abs(plane.speed) > 1) {
      this.audio.setEngine(true, plane.speed * 0.35, throttle);
    }
  }

  crashPlane(plane, reason) {
    const pos = plane.group.position.clone();
    if (reason === 'crash-water') pos.y = this.world.waterY + 0.5;
    const msg = reason === 'crash-water' ? 'Самолёт рухнул в воду!'
      : reason === 'crash-landing' ? 'Жёсткая посадка — самолёт разбился!'
        : 'Самолёт врезался в здание!';
    this.hud.notify(msg);
    this.audio.hit();
    // самолёт уничтожается: взрыв, респавн на аэродроме через 12 с.
    // Если пилот — игрок, damagePlane сам выбрасывает его на ближайшую сушу и наносит урон.
    this.damagePlane(plane, plane.maxHealth * 2, false);
  }

  respawnPlaneHome(plane = this.plane) {
    if (!plane) return;
    const h = plane.home || this.planeHome || { x: 636, z: -446, heading: 0 };
    plane.heading = h.heading;
    plane.speed = 0; plane.pitch = 0; plane.roll = 0;
    plane.onGround = true;
    plane.wrecked = false;
    plane.health = plane.maxHealth;
    plane.burnTimer = 0;
    plane.respawnTimer = 0;
    plane.driver = null;
    plane.parked = true;
    plane.group.visible = true;
    plane.group.position.set(h.x, this.world.groundHeight(h.x, h.z), h.z);
    plane.group.rotation.set(0, Math.PI / 2 - plane.heading, 0, 'YXZ');
  }

  _fxInit() {
    if (this._expInit) return;
    this._expInit = true;
    this._expGeo = new THREE.SphereGeometry(1, 14, 10);
    this._expPool = [];
    if (!this._expLights) this._expLights = [];
    this._expSheetPool = [];
    // анимированный спрайтшит взрыва: exp2_0.png — сетка 4×4 (16 кадров по 64px, альфа-канал)
    const sheet = new THREE.TextureLoader().load('./assets/exp2_0.png', (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    });
    sheet.wrapS = sheet.wrapT = THREE.ClampToEdgeWrapping;
    this._expSheet = sheet;
    // текстура мягкого светящегося кольца наземной ударной волны
    const rc = document.createElement('canvas');
    rc.width = rc.height = 256;
    const rg = rc.getContext('2d');
    const grd = rg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0)');
    grd.addColorStop(0.74, 'rgba(255,244,214,0.9)');
    grd.addColorStop(0.86, 'rgba(255,190,110,0.45)');
    grd.addColorStop(1, 'rgba(255,120,40,0)');
    rg.fillStyle = grd; rg.fillRect(0, 0, 256, 256);
    this._ringTex = new THREE.CanvasTexture(rc);
    this._ringGeo = new THREE.PlaneGeometry(2, 2);
    this._ringPool = [];
    this._domeGeo = new THREE.SphereGeometry(1, 20, 12);
    this._domePool = [];
    this._smokePool = [];
    this._scorchGeo = new THREE.CircleGeometry(1, 24);
    this._scorchPool = [];
    this._fx = [];
    // мягкая текстура дыма/искр (одна на всё)
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    for (const [x, y, r, a] of [[64, 64, 60, 0.55], [48, 52, 34, 0.4], [82, 74, 38, 0.35], [70, 42, 26, 0.3], [44, 82, 28, 0.3]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(255,255,255,${a})`);
      gr.addColorStop(0.6, `rgba(255,255,255,${a * 0.45})`);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    this._fxSmokeTex = tex;
    this._sparkPool = [];
    this._fx = [];
  }

  // Прогрев пулов эффектов: заранее создаём спрайты/меши, чтобы первый взрыв не компилировал материалы.
  _prewarmFxPools() {
    this._fxInit();
    // листы взрыва (2 шт. на взрыв, запас 6)
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
      const map = this._expSheet.clone();
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false;
      map.repeat.set(0.25, 0.25); map.offset.set(0, 0.75);
      mat.map = map;
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this._expSheetPool.push({ sprite, mat, map });
    }
    // кольца и купола ударной волны
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this._ringTex, color: 0xffd9a0, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const mesh = new THREE.Mesh(this._ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2; mesh.visible = false;
      this.scene.add(mesh);
      this._ringPool.push({ mesh, mat });
    }
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd2a0, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const mesh = new THREE.Mesh(this._domeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this._domePool.push({ mesh, mat });
    }
    // искры, дым, подпалины
    for (let i = 0; i < 40; i++) {
      const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0xffd27a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this._sparkPool.push({ sprite, mat });
    }
    for (let i = 0; i < 32; i++) {
      const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0x8a8d92, transparent: true, opacity: 0.4, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.scene.add(sprite);
      this._smokePool.push({ sprite, mat });
    }
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x0a0908, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = new THREE.Mesh(this._scorchGeo, mat);
      mesh.rotation.x = -Math.PI / 2; mesh.visible = false;
      this.scene.add(mesh);
      this._scorchPool.push({ mesh, mat });
    }
    // огонь и дым горящей техники (wreckFx): пулы создаются здесь, а не на первом взрыве
    if (!this._flameGeo) this._flameGeo = new THREE.ConeGeometry(0.42, 1.5, 6);
    if (!this._smokeGeo) this._smokeGeo = new THREE.SphereGeometry(0.5, 8, 6);
    if (!this._flamePool) this._flamePool = [];
    if (!this._wreckSmokePool) this._wreckSmokePool = [];
    while (this._flamePool.length < 10) {
      const mesh = new THREE.Mesh(this._flameGeo, new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false }));
      mesh.visible = false;
      this.scene.add(mesh);
      this._flamePool.push(mesh);
    }
    while (this._wreckSmokePool.length < 10) {
      const mesh = new THREE.Mesh(this._smokeGeo, new THREE.MeshBasicMaterial({ color: 0x2a2a2e, transparent: true, opacity: 0.5, depthWrite: false }));
      mesh.visible = false;
      this.scene.add(mesh);
      this._wreckSmokePool.push(mesh);
    }
  }

  // физический импульс ударной волны: NPC, копы, машины, оторванные детали и игрок
  _blastImpulse(pos, R) {
    const reach = R * 1.9;
    for (const ped of this.peds) {
      if (!ped || ped.dead) continue;
      if (ped.kind === 'boss' || ped.kind === 'zhenya' || ped.kind === 'hungry') continue;
      const dx = ped.position.x - pos.x, dz = ped.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > reach || d < 0.001) continue;
      const fall = Math.pow(1 - d / reach, 1.4);
      if (typeof ped.applyKnock === 'function') ped.applyKnock((dx / d) * fall * 16, 3 + fall * 8, (dz / d) * fall * 16);
    }
    for (const cop of this.cops) {
      if (!cop || cop.dead) continue;
      const dx = cop.position.x - pos.x, dz = cop.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > reach || d < 0.001) continue;
      const fall = Math.pow(1 - d / reach, 1.4);
      if (typeof cop.applyKnock === 'function') cop.applyKnock((dx / d) * fall * 14, 3 + fall * 7, (dz / d) * fall * 14);
    }
    for (const c of this.allCars()) {
      if (!c || c.wrecked) continue;
      const p = c.group.position;
      const ddx = p.x - pos.x, ddz = p.z - pos.z;
      const d = Math.hypot(ddx, ddz);
      const lim = reach + 2;
      if (d > lim || d < 0.001) continue;
      const fall = Math.pow(1 - Math.min(1, d / lim), 1.3);
      const mass = Math.max(0.5, (c.spec && c.spec.mass) || 1);
      const power = (fall * (c.driver === 'ai-parked' ? 10 : 14)) / mass;
      c._blastVx = (c._blastVx || 0) + (ddx / d) * power;
      c._blastVz = (c._blastVz || 0) + (ddz / d) * power;
      c._blastVy = (c._blastVy || 0) + fall * 5.5;
      c._blastT = 0.7;
      if (c.debris) {
        for (const dbr of c.debris) {
          const m = dbr.mesh.position;
          const bx = m.x - pos.x, by = m.y - pos.y, bz = m.z - pos.z;
          const bd = Math.hypot(bx, by, bz);
          if (bd > lim) continue;
          const f2 = Math.pow(1 - Math.min(1, bd / lim), 1.2) / Math.max(0.4, bd);
          dbr.vel.x += bx * f2 * 20; dbr.vel.y += (by * f2 * 0.7 + 0.9) * 15; dbr.vel.z += bz * f2 * 20;
          dbr.rest = 0;
        }
      }
    }
    const pl = this.player;
    if (pl && !pl.inVehicle && pl.vel) {
      const px = pl.position.x - pos.x, pz = pl.position.z - pos.z;
      const d = Math.hypot(px, pz);
      if (d < reach && d > 0.001) {
        const fall = Math.pow(1 - d / reach, 1.3);
        pl.vel.x += (px / d) * fall * 15;
        pl.vel.z += (pz / d) * fall * 15;
        this.knockTimer = Math.max(this.knockTimer, 0.35 + fall * 0.4);
      }
    }
  }

  updateBlastCars(dt) {
    for (const c of this.allCars()) {
      if (!c || !(c._blastT > 0)) continue;
      c._blastT -= dt;
      const p = c.group.position;
      p.x += (c._blastVx || 0) * dt;
      p.z += (c._blastVz || 0) * dt;
      c._blastVx *= Math.max(0, 1 - dt * 2.2);
      c._blastVz *= Math.max(0, 1 - dt * 2.2);
      if (c.driver === 'player' && this.world.isWater(p.x, p.z)) { p.x -= (c._blastVx || 0) * dt; p.z -= (c._blastVz || 0) * dt; }
      if (c._blastT <= 0) { c._blastT = 0; c._blastVx = 0; c._blastVz = 0; c._blastVy = 0; }
    }
  }

  // дымок из выхлопной трубы
  spawnExhaustPuff(car) {
    this._fxInit();
    const fx = Math.cos(car.heading), fz = Math.sin(car.heading);
    const rx = Math.sin(car.heading), rz = -Math.cos(car.heading);
    const w = (car.spec && car.spec.w) || 1.9, l = (car.spec && car.spec.l) || 4.5;
    const sporty = car.type === 'sport' || car.type === 'super' || car.type === 'muscle';
    const side = (sporty && Math.random() < 0.5 ? -1 : 1) * w * 0.27;
    let sm = this._smokePool.pop();
    if (!sm) {
      const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0x8a8d92, transparent: true, opacity: 0.4, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(mat);
      this.scene.add(sprite);
      sm = { sprite, mat };
    }
    sm.sprite.visible = true;
    sm.sprite.position.set(
      car.group.position.x - fx * (l / 2 + 0.12) + rx * side,
      car.group.position.y + 0.34,
      car.group.position.z - fz * (l / 2 + 0.12) + rz * side
    );
    sm.mat.color.setHex(0x9a9da2);
    sm.mat.opacity = 0.38;
    sm.mat.rotation = Math.random() * Math.PI * 2;
    const size = 0.32 + Math.random() * 0.22;
    sm.sprite.scale.setScalar(size);
    this._fx.push({
      type: 'smoke', sprite: sm.sprite, mat: sm.mat, size,
      vx: -fx * 1.3 + (Math.random() - 0.5) * 0.6, vy: 0.9 + Math.random() * 0.5, vz: -fz * 1.3 + (Math.random() - 0.5) * 0.6,
      t: 0, life: 0.5 + Math.random() * 0.25, pool: this._smokePool,
    });
  }

  spawnExplosion(pos, radius, dmg, byPlayer) {
    if (this.cityLife) this.cityLife.onExplosion(pos, radius);
    this._fxInit();
    this.vibrate(Math.min(120, 40 + radius * 4));
    const R = Math.max(1.2, radius);
    const groundY = this.world.groundHeight(pos.x, pos.z);
    // 1) покадровая анимация взрыва на 3D-биллбордах (спрайтшит 4x4, AdditiveBlending)
    if (this._expSheet) {
      for (let k = 0; k < 2; k++) {
        let e = this._expSheetPool.pop();
        if (!e) {
          const mat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
          // своя текстура-клон на каждый спрайт пула, создаётся один раз:
          // раньше map.clone()+needsUpdate делали на каждый взрыв — загрузка текстуры на GPU и фриз
          const map = this._expSheet.clone();
          map.colorSpace = THREE.SRGBColorSpace;
          map.magFilter = THREE.LinearFilter;
          map.minFilter = THREE.LinearFilter;
          map.generateMipmaps = false;
          map.repeat.set(0.25, 0.25);
          map.offset.set(0, 0.75);
          mat.map = map;
          const sprite = new THREE.Sprite(mat);
          sprite.visible = false;
          this.scene.add(sprite);
          e = { sprite, mat, map };
        }
        const map = e.map;
        map.offset.set(0, 0.75);
        e.mat.rotation = Math.random() * Math.PI * 2;
        e.mat.color.setHex(0xffffff);
        e.mat.opacity = 1;
        e.sprite.visible = true;
        e.sprite.position.copy(pos);
        if (k === 1) {
          e.sprite.position.x += (Math.random() - 0.5) * R * 0.4;
          e.sprite.position.y += R * 0.18;
          e.sprite.position.z += (Math.random() - 0.5) * R * 0.4;
        }
        e.sprite.scale.setScalar(0.4);
        this._fx.push({
          type: 'sheet', sprite: e.sprite, mat: e.mat, map,
          t: -k * 0.045, life: 0.72 - k * 0.08, R: R * (k === 0 ? 1 : 0.68), pool: this._expSheetPool,
        });
      }
    }
    // 2) вспышка света
    let light = null;
    for (const l of this._expLights) { if (l.intensity <= 0.01) { light = l; break; } }
    if (light) {
      light.position.copy(pos); light.position.y += 2;
      light.distance = Math.max(30, R * 5);
      light.intensity = 70 + R * 6;
      this._fx.push({ type: 'light', light, t: 0, life: 0.55, I: 70 + R * 6 });
    }
    // 3) двухслойная ударная волна: (a) наземное кольцо 0.35с + (b) воздушный купол сжатия 0.2с
    let ring = this._ringPool.pop();
    if (!ring) {
      const mat = new THREE.MeshBasicMaterial({ map: this._ringTex, color: 0xffd9a0, transparent: true, opacity: 0.9, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const mesh = new THREE.Mesh(this._ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
      ring = { mesh, mat };
    }
    ring.mesh.visible = true;
    ring.mesh.position.set(pos.x, groundY + 0.12, pos.z);
    ring.mesh.scale.setScalar(0.6);
    ring.mat.opacity = 0.95;
    this._fx.push({ type: 'ring', mesh: ring.mesh, mat: ring.mat, t: 0, life: 0.35, R: R * 3.2, pool: this._ringPool });
    let dome = this._domePool.pop();
    if (!dome) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd2a0, transparent: true, opacity: 0.3, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
      const mesh = new THREE.Mesh(this._domeGeo, mat);
      this.scene.add(mesh);
      dome = { mesh, mat };
    }
    dome.mesh.visible = true;
    dome.mesh.position.copy(pos);
    dome.mesh.position.y += R * 0.12;
    dome.mesh.scale.setScalar(0.4);
    dome.mat.opacity = 0.3;
    this._fx.push({ type: 'dome', mesh: dome.mesh, mat: dome.mat, t: 0, life: 0.2, R: R * 1.55, pool: this._domePool });
    // физический импульс: NPC, копы, машины, оторванные детали и игрок
    this._blastImpulse(pos, R);
    // 4) искры-осколки
    const nSp = Math.min(22, 8 + Math.round(R * 1.4));
    for (let i = 0; i < nSp; i++) {
      let sp = this._sparkPool.pop();
      if (!sp) {
        const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0xffd27a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
        const sprite = new THREE.Sprite(mat);
        this.scene.add(sprite);
        sp = { sprite, mat };
      }
      sp.sprite.visible = true;
      sp.sprite.position.copy(pos);
      const a = Math.random() * Math.PI * 2, el = 0.1 + Math.random() * Math.PI * 0.48;
      const spd = R * (1.8 + Math.random() * 3.2);
      const size = 0.3 + Math.random() * 0.5;
      sp.sprite.scale.setScalar(size);
      sp.mat.opacity = 1;
      this._fx.push({
        type: 'spark', sprite: sp.sprite, mat: sp.mat, size,
        vx: Math.cos(a) * Math.cos(el) * spd, vy: Math.sin(el) * spd + 2.5, vz: Math.sin(a) * Math.cos(el) * spd,
        t: 0, life: 0.32 + Math.random() * 0.45, pool: this._sparkPool,
      });
    }
    // 5) клубы дыма
    const nSm = Math.min(12, 4 + Math.round(R * 0.7));
    for (let i = 0; i < nSm; i++) {
      let sm = this._smokePool.pop();
      if (!sm) {
        const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0x3c3a3a, transparent: true, opacity: 0.7, depthWrite: false, fog: false });
        const sprite = new THREE.Sprite(mat);
        this.scene.add(sprite);
        sm = { sprite, mat };
      }
      sm.sprite.visible = true;
      sm.sprite.position.copy(pos);
      sm.sprite.position.x += (Math.random() - 0.5) * R * 0.6;
      sm.sprite.position.z += (Math.random() - 0.5) * R * 0.6;
      sm.sprite.position.y += Math.random() * R * 0.3;
      sm.mat.color.setHex(0x3c3a3a);
      sm.mat.opacity = 0.72;
      sm.mat.rotation = Math.random() * Math.PI * 2;
      const size = R * (0.55 + Math.random() * 0.55);
      sm.sprite.scale.setScalar(size * 0.4);
      this._fx.push({
        type: 'smoke', sprite: sm.sprite, mat: sm.mat, size,
        vx: (Math.random() - 0.5) * R * 0.8, vy: R * (0.5 + Math.random() * 0.65), vz: (Math.random() - 0.5) * R * 0.8,
        t: 0, life: 1.1 + Math.random() * 0.85, pool: this._smokePool,
      });
    }
    // 6) подпалина на земле (держится ~20 секунд и тает)
    let sc = this._scorchPool.pop();
    if (!sc) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x0a0908, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = new THREE.Mesh(this._scorchGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      this.scene.add(mesh);
      sc = { mesh, mat };
    }
    sc.mesh.visible = true;
    sc.mesh.position.set(pos.x, groundY + 0.035, pos.z);
    sc.mesh.scale.setScalar(R * 0.85);
    sc.mat.opacity = 0.78;
    this._fx.push({ type: 'scorch', mesh: sc.mesh, mat: sc.mat, t: 0, life: 20, pool: this._scorchPool });
    // 7) тряска камеры
    const pp = this.player.position;
    const pd = Math.hypot(pp.x - pos.x, pp.y - pos.y, pp.z - pos.z);
    const shake = clamp((1 - pd / (R * 7 + 14)) * (0.25 + R * 0.05), 0, 0.9);
    if (shake > (this.camShake || 0)) this.camShake = shake;
    if (!this._areaBoom) { if (radius >= 9) this.audio.explosionBig?.(); else this.audio.explosion?.(); }
    // косметические вспышки (dmg<=0) и цепные взрывы — только визуал, урон по площади один раз
    if (dmg <= 0 || this._areaBoom) return;
    this._areaBoom = true;
    try {
      if (this.neon4) this.neon4.onExplosion(pos, radius, dmg, byPlayer);
      const dir = new THREE.Vector3();
      for (const ped of this.peds) {
        if (ped.dead) continue;
        if (ped.position.distanceTo(pos) < radius) {
          dir.copy(ped.position).sub(pos); dir.y = 0; dir.normalize();
          this.hurtPed(ped, dmg, dir, new THREE.Vector3(ped.position.x, ped.position.y + 1.0, ped.position.z));
        }
      }
      for (const cop of this.cops) {
        if (cop.dead) continue;
        if (cop.position.distanceTo(pos) < radius) {
          dir.copy(cop.position).sub(pos); dir.y = 0; dir.normalize();
          cop.hp -= dmg; cop._lastHitDmg = dmg;
          if (cop.hp <= 0) this.killCop(cop, dir);
        }
      }
      for (const h of this.helis) {
        if (!h.dead && h.group.position.distanceTo(pos) < radius + 3) this.damageHeli(h, dmg);
      }
      // машины: урон + разрушение (цепной взрыв уже без урона по площади)
      for (const c of this.allCars()) {
        if (c.wrecked) continue;
        if (c.group.position.distanceTo(pos) < radius) this.damageCar(c, dmg * 0.9, pos, byPlayer);
      }
      for (const t of [this.personalTank, this.tank, ...this.baseTanks]) {
        if (!t || t.wrecked) continue;
        if (t.group.position.distanceTo(pos) < radius + 1.5) this.damageTank(t, dmg * 0.85, byPlayer, true);
      }
      for (const pl of this.planes) {
        if (pl.wrecked) continue;
        if (pl.group.position.distanceTo(pos) < radius + 1.5) this.damagePlane(pl, dmg * 0.85, byPlayer);
      }
      for (const a of this.airliners) {
        if (a.wrecked || a.dead) continue;
        if (a.group.position.distanceTo(pos) < radius + 10) this.sky?.damageAirliner(a, dmg, byPlayer);
      }
      for (const b of [...this.waterCraft, ...this.policeBoats]) {
        if (b.wrecked) continue;
        if (b.group.position.distanceTo(pos) < radius + 1) {
          if (b.kind === 'policeboat' && b.crew > 0) {
            b.crew = 0;
            this.hud.notify('Экипаж катера накрыло взрывом!');
          }
          this.damageBoat(b, dmg * 0.85, byPlayer);
        }
      }
      if (byPlayer) {
        for (const ped of this.peds) {
          if (!ped.dead && ped.position.distanceTo(pos) < radius * 2.4) {
            ped.state = 'flee'; ped.timer = 6; ped.fleeFrom.copy(pos);
          }
        }
      }
    } finally {
      this._areaBoom = false;
    }
  }

  updateExplosions(dt) {
    const fx = this._fx;
    if (fx) {
      for (let i = fx.length - 1; i >= 0; i--) {
        const e = fx[i];
        e.t += dt;
        if (e.t < 0) continue;
        const k = Math.min(1, e.t / e.life);
        if (e.type === 'sheet') {
          // покадровая анимация спрайтшита 4x4: 16 кадров, рост и затухание к концу
          const fr = Math.min(15, Math.floor(k * 16));
          const col = fr % 4, row = Math.floor(fr / 4);
          e.map.offset.set(col * 0.25, 1 - (row + 1) * 0.25);
          const grow = 1 - Math.pow(1 - k, 2.6);
          e.sprite.scale.setScalar(0.4 + grow * e.R * 2.3);
          e.mat.opacity = k < 0.72 ? 1 : Math.max(0, 1 - (k - 0.72) / 0.28);
          e.mat.rotation += dt * 0.35;
          if (k >= 1) {
            e.sprite.visible = false;
            e.pool.push({ sprite: e.sprite, mat: e.mat, map: e.map });
            fx.splice(i, 1);
          }
        } else if (e.type === 'dome') {
          // воздушный купол сжатия: вспыхивает и растворяется за 0.2с
          const grow = 1 - Math.pow(1 - k, 3);
          e.mesh.scale.setScalar(0.4 + grow * e.R);
          e.mat.opacity = Math.pow(1 - k, 1.2) * 0.3;
          if (k >= 1) { e.mesh.visible = false; e.pool.push({ mesh: e.mesh, mat: e.mat }); fx.splice(i, 1); }
        } else if (e.type === 'ring') {
          // наземное светящееся кольцо: расходится от эпицентра за 0.35с и тает
          const grow = 1 - Math.pow(1 - k, 2.2);
          e.mesh.scale.setScalar(0.6 + grow * e.R);
          e.mat.opacity = Math.pow(1 - k, 1.6) * 0.95;
          if (k >= 1) { e.mesh.visible = false; e.pool.push({ mesh: e.mesh, mat: e.mat }); fx.splice(i, 1); }
        } else if (e.type === 'core') {
          const grow = 1 - Math.pow(1 - k, 2.2);
          e.mesh.scale.setScalar(0.4 + grow * e.R * 0.62);
          e.mat.opacity = Math.pow(1 - k, 1.4) * 0.95;
          e.mat.color.setHex(k < 0.35 ? 0xfff0b0 : (k < 0.7 ? 0xff9a2e : 0xb03a12));
          if (k >= 1) { e.mesh.visible = false; e.pool.push({ mesh: e.mesh, mat: e.mat }); fx.splice(i, 1); }
        } else if (e.type === 'light') {
          e.light.intensity = (1 - k) * (1 - k) * e.I;
          if (k >= 1) { e.light.intensity = 0; fx.splice(i, 1); }
        } else if (e.type === 'spark') {
          e.vy -= 14 * dt;
          e.sprite.position.x += e.vx * dt;
          e.sprite.position.y += e.vy * dt;
          e.sprite.position.z += e.vz * dt;
          e.mat.opacity = 1 - k;
          e.sprite.scale.setScalar(e.size * (1 - k * 0.6));
          if (k >= 1) { e.sprite.visible = false; e.pool.push({ sprite: e.sprite, mat: e.mat }); fx.splice(i, 1); }
        } else if (e.type === 'smoke') {
          e.sprite.position.x += e.vx * dt;
          e.sprite.position.y += e.vy * dt;
          e.sprite.position.z += e.vz * dt;
          e.vy *= Math.max(0, 1 - dt * 0.8);
          e.sprite.scale.setScalar(e.size * (1 + k * 1.5));
          e.mat.opacity = (1 - k) * 0.62 * Math.min(1, k * 8 + 0.4);
          e.mat.rotation += dt * 0.4;
          if (k >= 1) { e.sprite.visible = false; e.pool.push({ sprite: e.sprite, mat: e.mat }); fx.splice(i, 1); }
        } else if (e.type === 'scorch') {
          if (k > 0.75) e.mat.opacity = 0.78 * (1 - (k - 0.75) / 0.25);
          if (k >= 1) { e.mesh.visible = false; e.pool.push({ mesh: e.mesh, mat: e.mat }); fx.splice(i, 1); }
        }
      }
      if (fx.length > 320) {
        const e = fx.shift();
        if (e.mesh) { e.mesh.visible = false; e.pool && e.pool.push({ mesh: e.mesh, mat: e.mat }); }
        if (e.sprite) {
          e.sprite.visible = false;
          e.pool && e.pool.push({ sprite: e.sprite, mat: e.mat, map: e.map });
        }
        if (e.light) e.light.intensity = 0;
      }
    }
    if (this.camShake > 0) this.camShake = Math.max(0, this.camShake - dt * 2.2);
  }

  updateMilitaryAI(dt) {
    // техника на военной базе «Форт-Пук» — стоит на позициях, охраняет периметр, её можно угнать
    if (!this.baseTanksSpawned) {
      this.baseTanksSpawned = true;
      for (const [ox, oz, h] of [[-52,-38,0.2],[46,30,-2.2],[-70,50,1.1],[72,-55,-0.6],[10,60,2.4],[-30,-62,-1.5]]) {
        const x = -420 + ox, z = 640 + oz;
        const t = new Tank(this.scene, x, z, h);
        t.home = { x, z, heading: h };
        t.driver = 'ai';
        t.baseGuard = true;
        t.aiCd = 2 + Math.random() * 3;
        this.baseTanks.push(t);
      }
      // автопарк базы: военный джипы и грузовики, можно угнать
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2;
        const x = -420 + Math.cos(a) * (38 + (k % 3) * 14), z = 640 + Math.sin(a) * (34 + (k % 3) * 14);
        const kind = k % 3 === 0 ? 'army' : 'spetsnaz';
        const c = new PoliceCar(this.scene, x, z, a, kind);
        c.driver = 'ai-parked';
        c.speed = 0;
        this.policeCars.push(c);
      }
    }
    const bp = this.player.position;
    const onBase = Math.hypot(bp.x + 420, bp.z - 640) < 108;
    for (const t of this.baseTanks) {
      if (!t || t.wrecked || t.driver !== 'ai') continue;
      const dx = bp.x - t.group.position.x, dz = bp.z - t.group.position.z;
      const dist = Math.hypot(dx, dz);
      const desired = Math.atan2(dz, dx);
      if (onBase && dist < 95) {
        let diff = ((desired - t.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        t.place(dt, dist > 26 ? 0.7 : 0, clamp(diff * 1.4, -1, 1));
        t.aimTurret(desired);
        t.aiCd -= dt;
        if (t.aiCd <= 0 && dist < 70) {
          t.aiCd = 3.1 + Math.random() * 1.7;
          const impact = bp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 0.6, (Math.random() - 0.5) * 4));
          this.spawnExplosion(impact, 7.2, 22, false);
          if (impact.distanceTo(bp) < 7) this.damagePlayer(12 + (7 - impact.distanceTo(bp)) * 2, t.group.position);
          this.audio.hit();
          this.hud.notify('Охрана базы ведёт огонь!');
        }
      } else {
        t.place(dt, 0, 0);
      }
      resolveCircle(t.group.position, 2.8, this.world.colliders, 0.3);
      t.group.position.y = this.world.groundHeight(t.group.position.x, t.group.position.z);
    }
    // 6 звёзд: армия присылает танк (если предыдущий уничтожен — ждём, пока его увезут)
    if (this.wanted >= 6 && (!this.tank || this.tank.wrecked)) {
      if (!this.tank) {
        const pt = this.world.randomRoadPoint(this.rng);
        const ang = Math.atan2(this.player.position.z - pt.z, this.player.position.x - pt.x);
        this.tank = new Tank(this.scene, pt.x, pt.z, ang);
        this.tank.home = { x: pt.x, z: pt.z, heading: ang };
        this.tank.driver = 'ai';
        this.tankAiCd = 3;
        this.hud.notify('⚠ 6 ЗВЁЗД: АРМИЯ ВЫСЛАЛА ТАНК! Его можно угнать (F)');
      }
    }
    if (this.tank && !this.tank.wrecked && this.tank.driver === 'ai' && this.wanted > 0) {
      const tank = this.tank;
      const tp = this.player.position;
      const dx = tp.x - tank.group.position.x, dz = tp.z - tank.group.position.z;
      const dist = Math.hypot(dx, dz);
      const desired = Math.atan2(dz, dx);
      let diff = ((desired - tank.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const steer = clamp(diff * 1.6, -1, 1);
      const throttle = dist > 22 ? 1 : (dist < 12 ? -0.5 : 0);
      tank.place(dt, throttle, steer);
      resolveCircle(tank.group.position, 2.8, this.world.colliders, 0.3);
      clampToWorld(tank.group.position, 8);
      tank.group.position.y = this.world.groundHeight(tank.group.position.x, tank.group.position.z);
      tank.aimTurret(desired);
      this.tankAiCd -= dt;
      if (this.tankAiCd <= 0 && dist < 110) {
        this.tankAiCd = 4.2 + Math.random() * 1.6;
        const off = new THREE.Vector3((Math.random() - 0.5) * 12, 0.6, (Math.random() - 0.5) * 12);
        const impact = tp.clone().add(off);
        impact.y = 0.6;
        this.spawnExplosion(impact, 8.5, 34, false);
        this.audio.hit();
        const dp = impact.distanceTo(tp);
        if (dp < 8) this.damagePlayer(18 + (8 - dp) * 2.2, tank.group.position);
        this.hud.notify('Танк стреляет! Прячься или угоняй его');
      }
    }
    // брошенные/неуправляемые самолёты сами плавно снижаются, садятся и останавливаются
    for (const pl of this.planes) {
      if (pl.wrecked || pl.driver === 'player') continue;
      if (pl.onGround && Math.abs(pl.speed) < 0.02) continue;
      const pos = pl.group.position;
      const overWater = this.world.isWater(pos.x, pos.z);
      const surface = overWater ? this.world.waterY : this.world.groundHeight(pos.x, pos.z);
      const alt = pos.y - surface;
      let steer = 0;
      if (pl.onGround) {
        steer = 0;
      } else if (overWater && alt < 14) {
        // над водой не садимся: держим высоту и доворачиваем к ближайшей суше
        steer = this._planeLandSteer(pl, dt);
      }
      const climb = pl.onGround ? 0 : (overWater && alt < 14 ? (alt < 9 ? 0.35 : 0) : (alt > 8 ? -1 : (alt > 1.2 ? -0.6 : -0.25)));
      const ev = pl.update(dt, { throttle: 0.12, steer, climb, brake: pl.onGround }, this.world);
      if (ev && ev.startsWith('crash')) {
        this.crashPlane(pl, ev);
      } else if (ev === 'landed') {
        pl.speed = Math.min(pl.speed, 24);
      }
      if (pl.onGround && pl.speed > 0) {
        pl.speed = Math.max(0, pl.speed - 12 * dt);
      }
    }
  }

  // направление на ближайшую сушу для неуправляемого самолёта над водой (кэш 0.5 с)
  _planeLandSteer(pl, dt) {
    const pos = pl.group.position;
    pl._landCache = (pl._landCache || 0) - dt;
    if (pl._landCache <= 0 || !pl._landDir) {
      pl._landCache = 0.5;
      let best = null;
      for (const r of [50, 110, 190, 290]) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const tx = pos.x + Math.cos(a) * r, tz = pos.z + Math.sin(a) * r;
          if (!this.world.isWater(tx, tz)) { best = Math.atan2(tz - pos.z, tx - pos.x); break; }
        }
        if (best !== null) break;
      }
      pl._landDir = best === null ? Math.atan2(-pos.z, -pos.x) : best;
    }
    let diff = ((pl._landDir - pl.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return clamp(diff * 1.4, -1, 1);
  }

  updateDriving(dt) {
    const car = this.player.inVehicle;
    if (!car) return;
    if (car.wrecked) {
      // машина игрока уничтожена — выбрасывает взрывом и уносит на безопасную точку
      this.ejectPlayerFromWreck(car);
      this.hud.notify('Машина взорвалась! Вы ранены');
      this.damagePlayer(30, car.group.position);
      return;
    }
    let throttle = 0, steer = 0, brake = 0, drift = false;
    if (this.keys.KeyW || this.keys.ArrowUp) throttle = 1;
    if (this.keys.KeyS || this.keys.ArrowDown) throttle = -1;
    if (this.keys.KeyA || this.keys.ArrowLeft) steer -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) steer += 1;
    // Space на скорости — ручник-дрифт (задняя ось уходит в занос), на месте/медленно — тормоз
    if (this.keys.Space) {
      if (Math.abs(car.speed) > 6.5) drift = true;
      else brake = 1;
    }
    if ((this.keys.ShiftLeft || this.keys.ShiftRight) && throttle > 0 && car.nitro > 0) {
      throttle = 1.8;
      car.nitro = Math.max(0, car.nitro - dt * 16);
      if (Math.random() < dt * 4) {
        const back = car.group.position.clone().add(new THREE.Vector3(-Math.cos(car.heading) * 2.4, 0.5, -Math.sin(car.heading) * 2.4));
        this.spawnExplosion(back, 1.1, 0, false);
      }
    }

    const bx = car.group.position.x, bz = car.group.position.z;
    car.update(dt, { throttle, steer, brake, drift });

    // сухопутная машина не умеет плавать: в воду не заезжает
    const np = car.group.position;
    if (this.world.isWater(np.x, np.z)) {
      const okX = !this.world.isWater(np.x, bz);
      const okZ = !this.world.isWater(bx, np.z);
      if (okX) { np.z = bz; car.speed *= 0.4; }
      else if (okZ) { np.x = bx; car.speed *= 0.4; }
      else { np.x = bx; np.z = bz; car.speed = 0; }
    }

    const preX = car.group.position.x, preZ = car.group.position.z;
    const wallHit = sweepResolve(car.group.position, preX, preZ, 1.75, this.world.colliders, car.group.position.y + 0.3);
    // столкновение с уличным декором (фонари, столбы, скамейки, урны, киоски)
    const decorHits = resolveDecor(car.group.position, 1.45, car.group.position.y + 0.3, this.world.cityDecor && this.world.cityDecor.colliders);
    clampToWorld(car.group.position, 8);
    // вертикальная физика: падение с высоты (верх парковки, обрывы) и наклон по уклону (рампы мостов, парковка)
    car.applyVertical(dt, this.world);
    if (car._landImpact > 0) {
      const imp = car._landImpact;
      car._landImpact = 0;
      if (imp > 5) {
        this.audio.land?.();
        this.camShake = Math.max(this.camShake || 0, Math.min(1.15, imp * 0.045));
        if (imp > 9) {
          this.damageCar(car, (imp - 8) * 2.2, null, false);
          if (imp > 15 && this.carCrashCd <= 0) {
            this.carCrashCd = 0.8;
            const ip = car.group.position.clone();
            ip.y += 0.5;
            this.spawnExplosion(ip, 1.3, 0, false);
            this.audio.hit();
            this.hud.notify('Жёсткое приземление!');
          }
        }
      }
    }
    // удар об стену/столб/декор: скорость гасится, кузов мнётся, детали отлетают
    const hitWall = wallHit || decorHits > 0 || Math.hypot(car.group.position.x - preX, car.group.position.z - preZ) > 0.02;
    const preSpeed = Math.abs(car.speed);
    if (hitWall > 0.02 && preSpeed > 5) {
      const impact = preSpeed - 4;
      this.damageCar(car, impact * 2.1 * (decorHits > 0 && !wallHit ? 0.35 : 1), null, false);
      car.speed *= decorHits > 0 && !wallHit ? -0.05 : -0.18;
      this.audio.hit();
      if (preSpeed > 13 && this.carCrashCd <= 0) {
        this.carCrashCd = 0.7;
        const ip = car.group.position.clone();
        ip.y += 0.7;
        this.spawnExplosion(ip, 1.4, 0, false);
        this.hud.notify('Авария! Кузов смят, детали разлетелись');
      }
    }

    // столкновение машин: расталкивание + урон обеим (BeamNG-стиль)
    const mySpeed = Math.abs(car.speed);
    for (const o of this.allCars()) {
      if (o === car || o.wrecked) continue;
      const dx = car.group.position.x - o.group.position.x;
      const dz = car.group.position.z - o.group.position.z;
      const d = Math.hypot(dx, dz);
      const minD = 2.5 + ((o.spec && o.spec.l) || 4.5) * 0.18;
      if (d < minD && d > 0.001) {
        const nx = dx / d, nz = dz / d;
        const overlap = minD - d;
        car.group.position.x += nx * overlap * 0.6;
        car.group.position.z += nz * overlap * 0.6;
        o.group.position.x -= nx * overlap * 0.6;
        o.group.position.z -= nz * overlap * 0.6;
        const rel = mySpeed + Math.abs(o.speed || 0);
        if (rel > 5) {
          const massK = ((o.spec && o.spec.mass) || 1) / (car.spec.mass || 1);
          const dmg = (rel - 3.5) * 1.5;
          this.damageCar(car, dmg * 0.6 * Math.min(1.5, massK), null, false);
          this.damageCar(o, dmg * Math.max(0.6, 1 / Math.min(1.5, massK)), car.group.position, true);
          this.audio.hit();
          car.speed *= 0.5;
          if (o.speed !== undefined) o.speed = o.speed * 0.45 - car.speed * 0.25;
          // при сильном ударе детали летят с обеих машин
          if (rel > 11) {
            if (o.updatePartsState) o.updatePartsState();
            if (car.updatePartsState) car.updatePartsState();
          }
          if (rel > 15 && this.carCrashCd <= 0) {
            this.carCrashCd = 0.8;
            this.hud.notify('Авария! Машины мнутся — берегись');
            this.spawnExplosion(car.group.position.clone().add(new THREE.Vector3(nx * 2, 1, nz * 2)), 1.8, 0, false);
          }
        } else {
          car.speed *= 0.86;
        }
      }
    }

    // сбивать пешеходов и копов на машине
    const speedAbs = Math.abs(car.speed);
    if (speedAbs > 3.2) {
      const cx = car.group.position.x, cz = car.group.position.z;
      const hitRadius = 2.15;
      const vx = Math.cos(car.heading) * Math.sign(car.speed) * speedAbs;
      const vz = Math.sin(car.heading) * Math.sign(car.speed) * speedAbs;
      const dir = new THREE.Vector3(vx, 0, vz).normalize();
      for (const ped of this.peds) {
        if (ped.dead) continue;
        const dx = ped.position.x - cx, dz = ped.position.z - cz;
        if (dx * dx + dz * dz < hitRadius * hitRadius) {
          ped.group.position.x += vx * 0.12;
          ped.group.position.z += vz * 0.12;
          this.hurtPed(ped, 500, dir, new THREE.Vector3(ped.position.x, ped.position.y + 1.0, ped.position.z));
          car.speed *= 0.965;
          this.hud.notify('Сбит пешеход! +TC 25');
          this.cash += 25;
          this.updateStats();
        }
      }
      for (const cop of this.cops) {
        if (cop.dead) continue;
        const dx = cop.position.x - cx, dz = cop.position.z - cz;
        if (dx * dx + dz * dz < hitRadius * hitRadius) {
          cop.hp -= 500; cop._lastHitDmg = 500;
          if (cop.hp <= 0) this.killCop(cop, dir);
          car.speed *= 0.95;
          this.hud.notify('Сбит коп!');
        }
      }
    }

    if (this.lookTimer <= 0.05) {
      // yaw камеры и heading машины — разные конвенции: dir=(sin yaw, cos yaw), car=(cos h, sin h)
      const desired = Math.PI / 2 - car.heading;
      let diff = ((desired - this.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      this.yaw += diff * Math.min(dt * 3.2, 1);
      this.yawTarget = this.yaw;
    }
    this.playerHeading = car.heading;

    // дымок из выхлопной трубы при газе
    this._exhaustT = (this._exhaustT || 0) - dt;
    if (throttle > 0 && Math.abs(car.speed) > 0.6 && this._exhaustT <= 0) {
      this._exhaustT = car.type === 'super' || car.type === 'sport' ? 0.055 : 0.09;
      this.spawnExhaustPuff(car);
    }

    this.updateCamera(dt, car.group.position.clone().add(new THREE.Vector3(0, 1.55, 0)), true);
    this.player.position.copy(car.group.position);

    if (this.mouse.left && this.vehicleFireCooldown <= 0) this.vehicleFire(car);
  }

  vehicleFire(car) {
    this.vehicleFireCooldown = 0.24;
    this.audio.shot('rifle');
    const origin = car.group.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const dir = new THREE.Vector3(Math.cos(car.heading), 0, Math.sin(car.heading));
    const end = origin.clone().addScaledVector(dir, 70);
    this.spawnTracer(origin, end);
    for (const ped of this.peds) {
      if (ped.dead) continue;
      const rel = ped.position.clone().sub(origin);
      const along = rel.dot(dir);
      if (along > 0 && along < 70) {
        const side = Math.abs(rel.x * dir.z - rel.z * dir.x);
        if (side < 1.6) {
          this.hurtPed(ped, 70, dir);
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------ camera

  updateCamera(dt, target, driving = false) {
    const aiming = this.player.aiming;
    // в тюремных камерах и коридорах камера подтягивается ближе, чтобы не висеть в стене
    const inPrison = !!(this.prison && this.prison.inside);
    const wantDist = driving ? this.camDistTarget : (aiming ? 2.9 : (inPrison ? Math.min(this.camDistTarget, 3.6) : this.camDistTarget));
    this.camDist = lerp(this.camDist, wantDist, Math.min(dt * 6, 1));

    const dir = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();

    const shoulder = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw))
      .multiplyScalar(aiming ? 0.62 : 0.0);

    const focus = target.clone().add(shoulder);
    let dist = this.camDist;
    dist = this.clampCameraDistance(focus, dir, dist);
    const pos = focus.clone().addScaledVector(dir, -dist);
    // если камера всё равно оказалась внутри здания — подтягиваем её к игроку, пока не выйдет наружу
    for (let k = 0; k < 8 && this.pointInCollider(pos); k++) {
      dist = Math.max(0.15, dist - 0.6);
      pos.copy(focus).addScaledVector(dir, -dist);
    }
    pos.y = Math.max(pos.y, this.world.groundHeight(pos.x, pos.z) + 0.35);
    // если камера всё равно оказалась внутри объёма здания — подтягиваем её к игроку, пока не выйдет наружу
    for (let k = 0; k < 8 && this.pointInCollider(pos); k++) {
      dist = Math.max(0.15, dist - 0.55);
      pos.copy(focus).addScaledVector(dir, -dist);
    }

    this.camera.position.lerp(pos, Math.min(dt * 18, 1));
    if (this.camShake > 0.001) {
      const s = this.camShake;
      this.camera.position.x += (Math.random() - 0.5) * s * 0.7;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.55;
      this.camera.position.z += (Math.random() - 0.5) * s * 0.7;
      this.camShake = Math.max(0, s - dt * 2.8);
    }
    const look = focus.clone().addScaledVector(dir, 24);
    this.camera.lookAt(look);
    // крен камеры в быстрых поворотах за рулём
    const veh = this.player.inVehicle;
    let wantTilt = 0;
    if (driving && veh) {
      const steer = (this.keys.KeyD || this.keys.ArrowRight ? 1 : 0) - (this.keys.KeyA || this.keys.ArrowLeft ? 1 : 0);
      wantTilt = -steer * Math.min(1, Math.abs(veh.speed || 0) / 28) * 0.075;
    }
    this._camTilt = lerp(this._camTilt || 0, wantTilt, Math.min(dt * 5, 1));
    if (Math.abs(this._camTilt) > 0.0005) this.camera.rotateZ(this._camTilt);

    const fov = aiming ? 54 : driving ? 70 : 64;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov = lerp(this.camera.fov, fov, Math.min(dt * 6, 1));
      this.camera.updateProjectionMatrix();
    }
  }

  clampCameraDistance(from, dir, dist) {
    let best = dist;
    for (const c of this.world.colliders) {
      const t = this.rayBox(from, dir, c);
      if (t !== null && t < best) best = Math.max(t - 0.5, 0.2);
    }
    return best;
  }

  pointInCollider(p, pad = 0.25) {
    for (const c of this.world.colliders) {
      if (c.minX === undefined) continue;
      if (p.x > c.minX - pad && p.x < c.maxX + pad && p.z > c.minZ - pad && p.z < c.maxZ + pad &&
          p.y > (c.minY ?? 0) - pad && p.y < (c.top ?? 60) + pad) return true;
    }
    return false;
  }

  // ближайшее пересечение луча с 3D-коллайдерами (здания, домики поселений и т.д.)
  raycastColliders(o, d, maxDist = 500) {
    let best = null;
    for (const c of this.world.colliders) {
      const t = this.rayBox(o, d, c);
      if (t !== null && t < maxDist && (best === null || t < best)) best = t;
    }
    return best;
  }

  rayBox(o, d, b) {
    let tmin = 0, tmax = 1000;
    for (const [oc, dc, min, max] of [[o.x, d.x, b.minX, b.maxX], [o.y, d.y, b.minY ?? 0, b.top || 60], [o.z, d.z, b.minZ, b.maxZ]]) {
      if (Math.abs(dc) < 1e-6) {
        if (oc < min || oc > max) return null;
      } else {
        let t1 = (min - oc) / dc;
        let t2 = (max - oc) / dc;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) return null;
      }
    }
    return tmin > 0 ? tmin : null;
  }

  // ------------------------------------------------------------ combat

  startReload() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    if (p.reloading > 0 || p.ammo >= w.mag || p.reserve <= 0) return;
    p.reloading = p.weapon === 'rpg' ? 1.7 : 1.1;
    p._reloadWeapon = p.weapon;
    p._reloadPending = true;
    this.audio.reloadStart?.();
  }

  finishReload() {
    const p = this.player;
    p._reloadPending = false;
    const key = p._reloadWeapon || p.weapon;
    const w = WEAPONS[key];
    if (!w) return;
    const need = w.mag - p.ammo;
    const take = Math.min(need, p.reserve);
    p.ammo += take;
    p.reserve -= take;
    p.reloading = 0;
    p._reloadWeapon = null;
    this.audio.reloadEnd?.();
    this.hud.setWeapon(true, p.ammo, p.reserve, WEAPONS[p.weapon].name);
  }

  tryFire() {
    if (this.paused) return;
    const p = this.player;
    if (p.inVehicle || p.weapon === 'pva') return;
    if (this.fireCooldown > 0 || p.reloading > 0) return;
    if (this.wanted > 0) this.seenRecently = 2.0;
    const w = WEAPONS[p.weapon];
    if (!w || p.weapon === 'pva') return;
    if (p.weapon === 'hammer') {
      this.fireCooldown = w.rate;
      if (this.neon4) this.neon4.hammerSwing();
      if (this.vm) this.vm.kick(1.4);
      return;
    }
    if (p.ammo <= 0) {
      this.audio.dryFire?.();
      this.fireCooldown = 0.3;
      this.startReload();
      return;
    }
    if (this.cheatInfAmmo) { p.ammo = w.mag; p.reserve = w.reserve; }
    else p.ammo--;
    this.fireCooldown = w.rate;
    this.audio.shot(w.explosive ? 'rifle' : (w.pellets ? 'rifle' : (w.rate < 0.08 ? 'rifle' : 'pistol')));
    if (this.cityLife) this.cityLife.panic(this.player.position.x, this.player.position.z, 32, 5);

    const origin = this.camera.position.clone();
    const baseDir = this.camera.getWorldDirection(new THREE.Vector3());
    const pellets = w.pellets || 1;
    const muzzle = this.player.position.clone().add(new THREE.Vector3(0, this.headHeight - 0.1, 0));
    if (this.firstPerson && this.vm) this.vm.muzzleWorld(muzzle);
    let mainHit = null;
    let hitSomething = false;

    for (let pi = 0; pi < pellets; pi++) {
      const dir = baseDir.clone();
      dir.x += (Math.random() - 0.5) * w.spread;
      dir.y += (Math.random() - 0.5) * w.spread;
      dir.z += (Math.random() - 0.5) * w.spread;
      dir.normalize();

      let hitPoint = origin.clone().addScaledVector(dir, w.range);
      let bestT = w.range;

      // buildings (3D colliders — работают и для стен, и для крыш)
      const cb = this.raycastColliders(origin, dir, w.range);
      if (cb !== null && cb < bestT) {
        bestT = cb;
        hitPoint = origin.clone().addScaledVector(dir, cb);
      }
      this.raycaster.set(origin, dir);
      this.raycaster.far = w.range;
      // здания проверяются через raycastColliders (AABB); world.buildings — Group без геометрии, raycast по нему пустой

      // actors: вертикальная капсула из трёх сфер (ноги / корпус / голова) — урон проходит в любую часть тела,
      // а не только в маленькую сферу на уровне груди
      const targets = [...this.peds, ...this.cops];
      const hc = this._hitSphere || (this._hitSphere = { x: 0, y: 0, z: 0 });
      for (const a of targets) {
        if (a.dead) continue;
        const ax = a.position.x, ay = a.position.y, az = a.position.z;
        let tHit = null;
        if (a.rig === 'dog') {
          hc.x = ax; hc.y = ay + 0.45; hc.z = az;
          tHit = this.raySphere(origin, dir, hc, 0.62);
        } else {
          const parts = this._actorSpheres || (this._actorSpheres = [[0.26, 0.4], [0.72, 0.46], [1.16, 0.46], [1.56, 0.38]]);
          for (let si = 0; si < parts.length; si++) {
            hc.x = ax; hc.y = ay + parts[si][0]; hc.z = az;
            const t = this.raySphere(origin, dir, hc, parts[si][1]);
            if (t !== null && (tHit === null || t < tHit)) tHit = t;
          }
        }
        if (tHit !== null && tHit < bestT) {
          bestT = tHit;
          hitPoint = origin.clone().addScaledVector(dir, tHit);
          if (w.explosive) break;
          if (a instanceof Cop) {
            a.hp -= w.dmg;
            a._lastHitDmg = w.dmg;
            if (a.hp <= 0) this.killCop(a, dir, hitPoint);
            else if (this.gore) this.gore.onHit(a, w.dmg, dir, hitPoint, false);
          } else {
            this.hurtPed(a, w.dmg, dir, hitPoint);
          }
        }
      }

      // вертолёты
      for (const h of this.helis) {
        if (h.dead) continue;
        const center = h.group.position.clone();
        let t = this.raySphere(origin, dir, center, 3.6);
        if (t === null) {
          const low = center.clone(); low.y -= 1.2;
          t = this.raySphere(origin, dir, low, 2.8);
        }
        if (t !== null && t < bestT) {
          bestT = t;
          hitPoint = origin.clone().addScaledVector(dir, t);
          if (w.explosive) break;
          this.damageHeli(h, w.dmg);
          this.audio.hit();
        }
      }

      // vehicles: машины (урон + разрушение), танки, самолёты, лодки/катера
      if (!w.explosive) {
        for (const c of this.allCars()) {
          const center = c.group.position.clone().add(new THREE.Vector3(0, 0.7, 0));
          const t = this.raySphere(origin, dir, center, c.kind === 'van' || c.kind === 'swat' || c.kind === 'army' ? 1.9 : 1.5);
          if (t !== null && t < bestT) {
            bestT = t;
            hitPoint = origin.clone().addScaledVector(dir, t);
            this.audio.hit();
            this.damageCar(c, w.dmg, origin, true);
          }
        }
        for (const tk of [this.personalTank, this.tank, ...this.baseTanks]) {
          if (!tk || tk.wrecked) continue;
          const center = tk.group.position.clone().add(new THREE.Vector3(0, 1.4, 0));
          const t = this.raySphere(origin, dir, center, 3.0);
          if (t !== null && t < bestT) {
            bestT = t;
            hitPoint = origin.clone().addScaledVector(dir, t);
            this.audio.hit();
            this.damageTank(tk, w.dmg, true);
          }
        }
        for (const pl of this.planes) {
          if (pl.wrecked) continue;
          const t = pl.rayHit(origin, dir, bestT);
          if (t !== null && t < bestT) {
            bestT = t;
            hitPoint = origin.clone().addScaledVector(dir, t);
            this.audio.hit();
            this.damagePlane(pl, w.dmg, true);
          }
        }
        for (const a of this.airliners) {
          if (a.dead || a.wrecked) continue;
          const t = this.raySphere(origin, dir, a.group.position, 6.4);
          if (t !== null && t < bestT) {
            bestT = t;
            hitPoint = origin.clone().addScaledVector(dir, t);
            this.audio.hit();
            this.sky?.damageAirliner(a, w.dmg, true);
          }
        }
        for (const b of [...this.waterCraft, ...this.policeBoats]) {
          if (b.wrecked) continue;
          const center = b.group.position.clone().add(new THREE.Vector3(0, 0.9, 0));
          const t = this.raySphere(origin, dir, center, 2.4);
          if (t !== null && t < bestT) {
            bestT = t;
            hitPoint = origin.clone().addScaledVector(dir, t);
            this.audio.hit();
            if (b.kind === 'policeboat' && b.crew > 0) {
              // экипаж на катере — живая цель: пули выбивают по одному, последний топит катер
              b.crew--;
              b.crewHitT = 0.4;
              this.hud.notify(b.crew > 0 ? `Ранен полицейский на катере (осталось ${b.crew})` : 'Экипаж катера уничтожен! Катер тонет');
              if (b.crew <= 0) this.damageBoat(b, 9999, true);
              this.neon4?.onBoatCrewHit(b);
            } else {
              this.damageBoat(b, w.dmg, true);
            }
          }
        }
      }

      if (bestT < w.range - 0.01) hitSomething = true;

      if (w.explosive) {
        const rdir = baseDir.clone();
        rdir.x += (Math.random() - 0.5) * w.spread;
        rdir.y += (Math.random() - 0.5) * w.spread;
        rdir.z += (Math.random() - 0.5) * w.spread;
        rdir.normalize();
        this.launchRocket(muzzle, rdir, w);
        this.flashMuzzle(muzzle);
        if (this.charId !== 'ludma') this.addWanted(2);
        mainHit = null;
        break;
      }
      if (pi === 0 || pellets === 1) {
        this.spawnTracer(muzzle, hitPoint);
        mainHit = hitPoint;
      }
    }
    this.flashMuzzle(muzzle);
    if (this.vm) this.vm.kick(w.explosive ? 1.5 : 0.9);
    // динамическая отдача: ствол подбрасывает вверх и чуть уводит в сторону
    const kick = w.explosive ? 0.055 : (w.pellets ? 0.05 : (w.rate < 0.08 ? 0.012 : 0.024));
    this.pitchTarget = clamp((this.pitchTarget ?? this.pitch) + kick, -1.2, 1.3);
    this.yawTarget = (this.yawTarget ?? this.yaw) + (Math.random() - 0.5) * kick * 0.9;
    this.camShake = Math.max(this.camShake || 0, w.explosive ? 0.18 : 0.035);
    this.vibrate(w.explosive ? 45 : 12);
    this.hud.setWeapon(true, p.ammo, p.reserve, w.name);
    if (mainHit && p.weapon === 'sniper' && Math.random() < 0.5) this.hud.notify('Снайперский выстрел!');

    if (this.wanted === 0 && hitSomething && this.charId !== 'ludma') this.addWanted(1);
    for (const ped of this.peds) {
      if (!ped.dead && ped.position.distanceTo(this.player.position) < 32) {
        ped.state = 'flee';
        ped.timer = 5;
        ped.fleeFrom.copy(this.player.position);
      }
    }
  }

  raySphere(o, d, c, r) {
    const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const cc = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - cc;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    return t > 0 ? t : null;
  }

  _ensureRocketProto() {
    if (this._rocketProto) return;
    this._fxInit();
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x4a5238, roughness: 0.55, metalness: 0.45 });
    const tipMat = new THREE.MeshStandardMaterial({ color: 0x9a2a1a, roughness: 0.45, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.8, 8), bodyMat);
    body.rotation.x = Math.PI / 2;
    grp.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.3, 8), tipMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.55;
    grp.add(tip);
    const finGeo = new THREE.BoxGeometry(0.02, 0.22, 0.24);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(finGeo, bodyMat);
      const a = i * Math.PI / 2 + Math.PI / 4;
      f.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, -0.32);
      f.rotation.z = a - Math.PI / 2;
      grp.add(f);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0xffb347, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(1.1, 1.1, 1);
    glow.position.z = -0.62;
    grp.add(glow);
    this._rocketProto = grp;
    this._rocketPool = [];
  }

  // ------------------------------------------------------------ РПГ: летящая боеголовка

  launchRocket(origin, dir, w) {
    this._fxInit();
    // ракета «Юпитер-1»: заготовка создаётся один раз (в т.ч. при прогреве), чтобы первый выстрел не компилировал материалы
    this._ensureRocketProto();
    let grp = this._rocketPool.pop();
    if (!grp) grp = this._rocketProto.clone(true);
    grp.visible = true;
    grp.position.copy(origin).addScaledVector(dir, 0.7);
    grp.lookAt(grp.position.clone().add(dir));
    this.scene.add(grp);
    this.rockets.push({
      group: grp,
      vel: dir.clone().multiplyScalar(64),
      life: 4.5,
      trailT: 0,
      dmg: w.dmg,
      blast: w.blast,
    });
    this.audio.shot?.('rifle');
    if (this.camShake < 0.12) this.camShake = 0.12;
  }

  updateRockets(dt) {
    if (!this.rockets || !this.rockets.length) return;
    const step = Math.min(dt, 0.05);
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      const grp = r.group;
      r.life -= step;
      r.vel.y -= 2.4 * step;
      const prev = grp.position.clone();
      const speed = r.vel.length();
      const dir = r.vel.clone().multiplyScalar(1 / (speed || 1));
      const move = speed * step;
      const next = prev.clone().addScaledVector(dir, move);
      grp.position.copy(next);
      grp.lookAt(next.clone().add(dir));
      // дымный след
      r.trailT -= step;
      if (r.trailT <= 0) {
        r.trailT = 0.028;
        let sm = this._smokePool.pop();
        if (!sm) {
          const mat = new THREE.SpriteMaterial({ map: this._fxSmokeTex, color: 0xcfd3d8, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
          const sprite = new THREE.Sprite(mat);
          this.scene.add(sprite);
          sm = { sprite, mat };
        }
        sm.sprite.visible = true;
        sm.sprite.position.copy(prev).addScaledVector(dir, -0.5);
        sm.mat.color.setHex(0xcfd3d8);
        sm.mat.opacity = 0.5;
        const size = 0.7 + Math.random() * 0.4;
        sm.sprite.scale.setScalar(size * 0.5);
        this._fx.push({
          type: 'smoke', sprite: sm.sprite, mat: sm.mat, size,
          vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.6,
          t: 0, life: 0.55 + Math.random() * 0.35, pool: this._smokePool,
        });
      }
      // столкновения
      let hitPos = null;
      let hitAirliner = null;
      const cb = this.raycastColliders(prev, dir, move + 0.3);
      if (cb !== null) hitPos = prev.clone().addScaledVector(dir, cb);
      if (!hitPos && this.port) {
        const ph = this.port.rocketHit(prev, next);
        if (ph) hitPos = ph;
      }
      if (!hitPos && next.y <= this.world.groundHeight(next.x, next.z) + 0.12) hitPos = next.clone();
      if (!hitPos) {
        const segHit = (cx, cy, cz, rad) => {
          const px = cx - prev.x, py = cy - prev.y, pz = cz - prev.z;
          const t = clamp(px * dir.x + py * dir.y + pz * dir.z, 0, move);
          const qx = prev.x + dir.x * t, qy = prev.y + dir.y * t, qz = prev.z + dir.z * t;
          const dx = cx - qx, dy = cy - qy, dz = cz - qz;
          return dx * dx + dy * dy + dz * dz <= rad * rad ? prev.clone().addScaledVector(dir, t) : null;
        };
        for (const tk of [this.personalTank, this.tank, ...this.baseTanks]) {
          if (!tk || tk.wrecked) continue;
          const p = tk.group.position;
          const h = segHit(p.x, p.y + 1.4, p.z, 3.2);
          if (h) { hitPos = h; break; }
        }
        if (!hitPos) {
          for (const a of this.airliners) {
            if (a.wrecked || a.dead) continue;
            const p = a.group.position;
            const h = segHit(p.x, p.y, p.z, 8.5);
            if (h) { hitPos = h; hitAirliner = a; break; }
          }
        }
        if (!hitPos) {
          for (const h of this.helis) {
            if (h.dead) continue;
            const p = h.group.position;
            const q = segHit(p.x, p.y, p.z, 3.2);
            if (q) { hitPos = q; break; }
          }
        }
        if (!hitPos) {
          for (const pl of this.planes) {
            if (pl.wrecked) continue;
            const tq = pl.rayHit(prev, dir, move);
            if (tq !== null) { hitPos = prev.clone().addScaledVector(dir, tq); break; }
          }
        }
        if (!hitPos) {
          for (const c of this.allCars()) {
            if (c.wrecked) continue;
            const p = c.group.position;
            const q = segHit(p.x, p.y + 0.8, p.z, c.kind === 'van' || c.kind === 'swat' || c.kind === 'army' ? 2.1 : 1.7);
            if (q) { hitPos = q; break; }
          }
        }
        if (!hitPos) {
          for (const b of [...this.waterCraft, ...this.policeBoats]) {
            if (b.wrecked) continue;
            const p = b.group.position;
            const q = segHit(p.x, p.y + 0.9, p.z, 2.6);
            if (q) { hitPos = q; break; }
          }
        }
        if (!hitPos) {
          for (const a of [...this.peds, ...this.cops]) {
            if (a.dead) continue;
            const q = segHit(a.position.x, a.position.y + 1.0, a.position.z, 0.9);
            if (q) { hitPos = q; break; }
          }
        }
      }
      if (hitPos || r.life <= 0) {
        const pos = hitPos || next;
        if (hitAirliner) this.sky?.damageAirliner(hitAirliner, 420, true);
        this.spawnExplosion(pos, r.blast, r.dmg * 1.6, true);
        grp.visible = false;
        this.scene.remove(grp);
        this._rocketPool.push(grp);
        this.rockets.splice(i, 1);
      }
    }
  }

  // Все динамические источники света создаются один раз при загрузке с intensity=0.
  // Если добавить PointLight в сцену позже, three.js меняет число источников в шейдерах
  // и перекомпилирует ВСЕ материалы разом — на реальном GPU это фриз браузера на первом выстреле/взрыве.
  prewarmEffects() {
    if (!this.muzzleLight) {
      this.muzzleLight = new THREE.PointLight(0xffcc88, 0, 14, 2);
      this.scene.add(this.muzzleLight);
    }
    if (!this._expLights) {
      this._expLights = [];
      for (let i = 0; i < 4; i++) {
        const l = new THREE.PointLight(0xffa040, 0, 60, 2);
        this.scene.add(l);
        this._expLights.push(l);
      }
    }
    if (!this._tracerPool) this._tracerPool = [];
    while (this._tracerPool.length < 8) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.85, toneMapped: false });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.scene.add(line);
      this._tracerPool.push({ line, life: 0 });
    }
    if (!this.laserLight) {
      this.laserLight = new THREE.PointLight(0xff2a6a, 0, 18, 2);
      this.scene.add(this.laserLight);
    }
    // прогрев пулов эффектов и ракеты + компиляция шейдеров под финальный набор источников света
    try {
      this._prewarmFxPools();
      this._ensureRocketProto();
      const proto = this._rocketProto;
      this.scene.add(proto);
      this.renderer.compile(this.scene, this.camera);
      this.scene.remove(proto);
    } catch (e) { /* компиляция не критична для запуска */ }
  }

  flashMuzzle(pos) {
    if (!this.muzzleLight) this.prewarmEffects();
    this.muzzleLight.position.copy(pos);
    this.muzzleLight.intensity = 22;
    this.muzzleLightTimer = 0.055;
  }

  spawnTracer(from, to) {
    if (!this._tracerPool) this._tracerPool = [];
    let t = this._tracerPool.pop();
    if (!t) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.85, toneMapped: false });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      this.scene.add(line);
      t = { line, life: 0 };
    }
    const a = t.line.geometry.attributes.position;
    a.setXYZ(0, from.x, from.y, from.z);
    a.setXYZ(1, to.x, to.y, to.z);
    a.needsUpdate = true;
    t.line.visible = true;
    t.line.material.opacity = 0.85;
    t.life = 0.07;
    this.tracers.push(t);
    if (this.tracers.length > 64) {
      const old = this.tracers.shift();
      old.line.visible = false;
      this._tracerPool.push(old);
    }
  }

  updateTracers(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.line.material.opacity = Math.max(0, t.life / 0.07) * 0.85;
      if (t.life <= 0) {
        t.line.visible = false;
        this._tracerPool.push(t);
        this.tracers.splice(i, 1);
      }
    }
  }

  hurtPed(ped, dmg, dir = null, point = null) {
    if (ped.dead) return;
    if (ped.kind === 'zhenya' && this.charId === 'ludma') {
      if (!((this._zhenyaLudmaMsgCd || 0) > 0)) {
        this._zhenyaLudmaMsgCd = 4;
        this.hud.notify('Женя — союзник Лудмы. Лудма его не тронет');
      }
      return;
    }
    ped.hp -= dmg;
    // звук удара не чаще 1 раза в 50 мс: лазер/чёрная дыра бьют каждый кадр, иначе звук сливается в вечный гул
    if (this.time - (this._pedHitSfxT ?? -9) > 0.05) {
      this._pedHitSfxT = this.time;
      this.audio.hit();
    }
    // хедшот: попадание в голову — больше урона и белая вспышка
    if (point && point.y - ped.position.y > 1.48) {
      ped.hp -= dmg * 0.6;
      this.hud.hitFlash('rgba(255,255,255,.3)');
    }
    // брызги крови — не чаще 1 раза в 0.1 с на педа (лазер бьёт непрерывно)
    if (this.gore && this.time - (ped._goreHitT ?? -9) > 0.1) {
      ped._goreHitT = this.time;
      this.gore.onHit(ped, dmg, dir, point, false);
    }
    if (ped.hp <= 0) {
      // сильный урон (взрыв/танк/сбитие на скорости) отрывает голову; обычные пули — рэгдолл целиком
      const heavy = dmg >= 480;
      let detached = false;
      if (heavy && typeof ped.detachHead === 'function') detached = ped.detachHead(dir, 1.2);
      ped.dead = true;
      ped.state = 'dead';
      if (this.gore && !ped._noGore) {
        this.gore.onDeath(ped, dmg, dir, point, detached);
      } else if (!detached) {
        ped.group.rotation.z = Math.PI / 2;
        ped.group.position.y += 0.25;
      }
      this.kills++;
      // дети Подмышкино не поднимают розыск: их можно бить и кормить без звёзд; Женю на Марсе копы не ищут
      if (ped.kind === 'zhenya') {
        if (this.special && this.special.onZhenyaDown) this.special.onZhenyaDown();
      } else if (!ped._noWanted && ped.kind !== 'hungry' && ped.kind !== 'chubzik' && ped.kind !== 'walker' && ped.kind !== 'thief' && ped.kind !== 'medic' && ped.kind !== 'driver' && ped.kind !== 'musician') this.addWanted(2);
      if (this.cityLife) this.cityLife.onPedDown(ped);
      this.updateStats();
    }
  }

  killCop(cop, dir = null, point = null) {
    if (cop.dead) return;
    cop.dead = true;
    cop.state = 'dead';
    this.vibrate(20);
    const heavy = cop._lastHitDmg >= 480;
    let detached = false;
    if (heavy && typeof cop.detachHead === 'function') detached = cop.detachHead(dir, 1.2);
    if (this.gore && !cop._noGore) {
      this.gore.onDeath(cop, cop._lastHitDmg || 120, dir, point, detached);
    } else if (!detached) {
      cop.group.rotation.z = Math.PI / 2;
      cop.group.position.y += 0.25;
    }
    this.kills++;
    this.addWanted(3);
    this.updateStats();
  }

  damagePlayer(amount, src = null) {
    if (this.charId === 'ludma' || this.cheatGod) return; // бессмертие (Лудма или чит GODMODE)
    if (src) {
      const pp = this.player.position;
      const dx = src.x - pp.x, dz = src.z - pp.z;
      if (dx * dx + dz * dz > 0.04) {
        const fwdX = Math.sin(this.yaw), fwdZ = Math.cos(this.yaw);
        const rX = -Math.cos(this.yaw), rZ = Math.sin(this.yaw);
        const ang = Math.atan2(dx * rX + dz * rZ, dx * fwdX + dz * fwdZ);
        this.hud.hitFrom?.(ang);
      }
    }
    const p = this.player;
    this.vibrate(Math.min(70, 18 + amount * 2));
    this.hud.hitFlash('rgba(255,30,30,.3)');
    this.camShake = Math.max(this.camShake || 0, Math.min(0.45, 0.12 + amount * 0.012));
    if (p.armor > 0) {
      const absorbed = Math.min(p.armor, amount * 0.65);
      p.armor -= absorbed;
      amount -= absorbed;
    }
    p.health -= amount;
    this.damageCooldown = 6;
    if (p.health <= 0) this.respawn();
  }

  respawn() {
    const p = this.player;
    if (p.inVehicle) {
      if (p.inVehicle.driver === 'player') p.inVehicle.driver = null;
      p.inVehicle = null;
      p.group.visible = !this.firstPerson;
    }
    // если игрок погиб на Марсе — возвращаем на Землю (в Пупкино, к ракете)
    if (this.special && this.special.onMars) {
      this.special.leaveMars(true);
    }
    p.health = p.maxHealth || 100;
    p.armor = 0;
    p.ammo = WEAPONS[p.weapon].mag;
    p.reserve = WEAPONS[p.weapon].reserve;
    const sx = 0, sz = -34;
    p.position.set(sx, this.world.groundHeight(sx, sz), sz);
    p.vel.set(0, 0, 0);
    p.vy = 0;
    p.onGround = true;
    this.cash = Math.max(0, this.cash - 500);
    this.wanted = 0;
    this.wantedTimer = 0;
    this.clearPolice();
    this.hud.notify('Вы ранены. Счёт за лечение: TC 500');
    this.updateStats();
  }

  // ------------------------------------------------------------ wanted

  addWanted(n) {
    const before = this.wanted;
    this.wanted = clamp(this.wanted + n, 0, 6);
    this.wantedTimer = 42;
    this.seenRecently = 2.0;
    this.hud.setWanted(this.wanted);
    if (this.wanted > before) {
      if (before < 3 && this.wanted >= 3) {
        this.tierNotified = Math.max(this.tierNotified, 3);
        this.hud.notify('★★★ РОЗЫСК: СПЕЦНАЗ SWAT выехал на перехват!');
      }
      if (before < 5 && this.wanted >= 5) {
        this.tierNotified = Math.max(this.tierNotified, 5);
        this.hud.notify('★★★★★ РОЗЫСК: АРМИЯ введена в город! Военные и боевые вертолёты!');
      }
    }
  }

  updateWanted(dt) {
    if (this.prison && this.prison.inside) return;
    if (this.wanted <= 0) {
      if (this.searching) { this.searching = false; this.hud.setSearching(false); }
      return;
    }
    const p = this.player.position;
    if (this.seenRecently > 0) this.seenRecently = Math.max(0, this.seenRecently - dt);
    // «видит ли полиция игрока»: машины/пешие/вертолёты/катера в радиусе прямой видимости,
    // плюс шум выстрелов игрока выдаёт его на чуть большей дистанции
    let seen = false;
    const noise = this.seenRecently > 0;
    for (const c of this.policeCars) {
      if (c.driver === 'player' || c.wrecked) continue;
      if (c.group.position.distanceTo(p) < (noise ? 85 : 62)) { seen = true; break; }
    }
    if (!seen) for (const c of this.cops) {
      if (c.dead) continue;
      if (c.position.distanceTo(p) < (noise ? 60 : 42)) { seen = true; break; }
    }
    if (!seen) for (const h of this.helis) {
      if (h.group.position.distanceTo(p) < 105) { seen = true; break; }
    }
    if (!seen) for (const b of this.policeBoats) {
      if (b.group.position.distanceTo(p) < 130) { seen = true; break; }
    }
    if (seen) {
      this.lastKnown = { x: p.x, z: p.z };
      this.seenTimer = 0;
      if (this.searching) {
        this.searching = false;
        this.hud.setSearching(false);
        this.hud.notify('Полиция снова видит вас!');
      }
    } else {
      this.seenTimer += dt;
      if (!this.searching && this.seenTimer > 4.5) {
        this.searching = true;
        this.hud.setSearching(true);
        this.hud.notify('Полиция потеряла вас из виду — идёт поиск по району');
      }
    }
    // розыск истекает всегда: под наблюдением — медленно, в поиске — быстро.
    // Чем меньше звёзд, тем быстрее полиция теряет след.
    const rate = seen ? 0.38 : (this.searching ? 1.1 + (6 - this.wanted) * 0.3 : 0.75 + (6 - this.wanted) * 0.15);
    this.wantedTimer -= dt * rate;
    if (this.wantedTimer <= 0) {
      this.wanted--;
      this.wantedTimer = 10 + this.wanted * 4;
      this.hud.setWanted(this.wanted);
      if (this.wanted === 0) {
        this.hud.notify('Розыск прекращён — полиция потеряла след');
        this.clearPolice();
      } else {
        this.hud.notify(`Розыск снижен: ${'★'.repeat(this.wanted)}${'☆'.repeat(6 - this.wanted)}`);
      }
    }
  }

  // цель для копов: при поиске — точка последнего контакта и круговые обходы вокруг неё
  copTarget(idx, y = 0.4) {
    if (!this.searching || !this.lastKnown) return this.player.position;
    const ang = this.time * 0.55 + idx * 1.9;
    const r = 10 + (idx % 3) * 11;
    const x = this.lastKnown.x + Math.cos(ang) * r;
    const z = this.lastKnown.z + Math.sin(ang) * r;
    return new THREE.Vector3(x, this.world.groundHeight(x, z) + y, z);
  }

  clearPolice() {
    for (const c of this.policeCars) disposeCar(c, this.scene);
    for (const c of this.cops) { if (c.dispose) c.dispose(this.scene); else this.scene.remove(c.group); }
    for (const h of this.helis) disposeGroup(h.group, this.scene);
    for (let i = this.policeBoats.length - 1; i >= 0; i--) {
      const b = this.policeBoats[i];
      if (b.driver === 'player') continue;
      disposeGroup(b.group, this.scene);
      this.policeBoats.splice(i, 1);
    }
    this.policeCars.length = 0;
    this.cops.length = 0;
    this.helis.length = 0;
    this.tierNotified = 0;
    this.policeTimer = 0;
    this.searching = false;
    this.seenTimer = 0;
    this.lastKnown = null;
    this.hud.setSearching(false);
  }

  policeTierFor(wanted) {
    if (wanted >= 5) return 'army';
    if (wanted >= 4) return 'fbi';
    if (wanted >= 3) return 'swat';
    if (wanted >= 2) return 'sheriff';
    return 'cop';
  }

  // вид перехватчика по звёздам: шерифы → SWAT → ФБР/спецназ → армия
  policeCarKindFor(wanted, idx) {
    if (wanted >= 6) return ['army', 'spetsnaz', 'swat'][idx % 3];
    if (wanted >= 5) return ['army', 'fbi', 'swat', 'spetsnaz'][idx % 4];
    if (wanted >= 4) return ['fbi', 'spetsnaz', 'swat'][idx % 3];
    if (wanted >= 3) return ['swat', 'fbi', 'swat'][idx % 3];
    if (wanted >= 2) return idx % 2 === 0 ? 'swat' : 'sheriff';
    return idx % 3 === 2 ? 'sheriff' : 'police';
  }

  policeKindTier(kind) {
    if (kind === 'army') return 'soldier';
    if (kind === 'police') return 'cop';
    return kind; // swat / fbi / spetsnaz / sheriff
  }

  updatePolice(dt) {
    if (this.prison && this.prison.inside) return;
    const targetCount = this.wanted * 2;
    const maxCops = this.wanted >= 5 ? 18 : this.wanted >= 3 ? 14 : 10;
    this.policeTimer -= dt;
    if (this.wanted <= 0) this.policeTimer = Math.min(this.policeTimer, 0);
    // когда таймер розыска на исходе — подкрепление не присылают, старые копы уходят
    const givingUp = this.wantedTimer < 7;
    if (this.wanted > 0 && !givingUp && this.policeCars.length < targetCount && this.policeTimer <= 0) {
      this.policeTimer = 2.4;
      const pt = this.world.randomRoadPoint(this.rng);
      const p = this.player.position;
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d > 80) {
        const kind = this.policeCarKindFor(this.wanted, this.policeCars.length);
        const car = new PoliceCar(this.scene, pt.x, pt.z, Math.atan2(p.z - pt.z, p.x - pt.x), kind);
        this.policeCars.push(car);
        const copTier = this.policeKindTier(kind);
        if (this.wanted >= 2) {
          const n = kind === 'army' ? 2 : 2;
          for (let k = 0; k < n; k++) {
            if (this.cops.length >= maxCops) break;
            const cop = new Cop(this.scene, pt.x + (Math.random() - 0.5) * 3, pt.z + (Math.random() - 0.5) * 3, copTier);
            this.cops.push(cop);
          }
        }
      }
    }

    const p = this.player.position;
    for (let ci = 0; ci < this.policeCars.length; ci++) {
      const car = this.policeCars[ci];
      if (car.driver === 'player' || car.driver === 'ai-parked' || car.wrecked) continue;
      const bx = car.group.position.x, bz = car.group.position.z;
      car.updateAI(dt, car.crewOut ? null : this.copTarget(ci), [...this.policeCars, ...this.traffic]);
      const cp = car.group.position;
      if (this.world.isWater(cp.x, cp.z)) {
        const okX = !this.world.isWater(cp.x, bz);
        const okZ = !this.world.isWater(bx, cp.z);
        if (okX) { cp.z = bz; car.speed *= 0.5; }
        else if (okZ) { cp.x = bx; car.speed *= 0.5; }
        else { cp.x = bx; cp.z = bz; car.speed = 0; }
      }
      sweepResolve(cp, bx, bz, 1.7, this.world.colliders, cp.y + 0.4);
      resolveDecor(cp, 1.35, cp.y + 0.4, this.world.cityDecor && this.world.cityDecor.colliders);
      clampToWorld(cp, 8);
      car.applyVertical(dt, this.world);
      this.carHitPlayerOnFoot(car);

      // реальные ДТП между полицейскими машинами: расталкивание, урон, детали
      for (const o of [...this.policeCars, ...this.traffic]) {
        if (o === car || o.wrecked || o.driver === 'player') continue;
        const dx = cp.x - o.group.position.x, dz = cp.z - o.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d >= 3.4 || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, overlap = 3.4 - d;
        cp.x += nx * overlap * 0.5; cp.z += nz * overlap * 0.5;
        o.group.position.x -= nx * overlap * 0.5; o.group.position.z -= nz * overlap * 0.5;
        const rel = Math.abs(car.speed || 0) + Math.abs(o.speed || 0);
        if (rel > 7 && this.policeCrashCd <= 0) {
          this.policeCrashCd = 0.4;
          this.damageCar(car, (rel - 6) * 0.8, o.group.position, false);
          this.damageCar(o, (rel - 6) * 0.8, cp, false);
          car.speed *= 0.55; o.speed *= 0.55;
          this.spawnExplosion(cp.clone().add(new THREE.Vector3(nx * 1.5, 0.8, nz * 1.5)), 1.2, 0, false);
          this.audio.hit();
        }
      }

      // стрельба на ходу из машины: полиция не ждёт высадки, если цель рядом
      if (car.driver !== 'player' && !car.wrecked) {
        car.driveByCd = (car.driveByCd ?? 1.5) - dt;
        const dp = car.group.position.distanceTo(p);
        if (car.driveByCd <= 0 && dp < 26 && !this.searching) {
          car.driveByCd = 1.4 + Math.random() * 1.6;
          const from = car.group.position.clone().add(new THREE.Vector3(0, 1.3, 0));
          // полиция больше не снайпер: часть пуль уходит в «молоко» мимо игрока
          const miss = Math.random() > 0.42;
          const off = miss ? 2.2 + Math.random() * 2.4 : 0.9;
          const ang = Math.random() * Math.PI * 2;
          const end = p.clone().add(new THREE.Vector3(Math.cos(ang) * off, 0.7 + Math.random() * 0.8, Math.sin(ang) * off));
          this.spawnTracer(from, end);
          this.audio.shot('pistol');
          if (!miss) {
            if (this.player.inVehicle) { this.damageCar(this.player.inVehicle, 6, car.group.position, false); this.damagePlayer(4 + Math.random() * 3, car.group.position); }
            else this.damagePlayer(5 + Math.random() * 4, car.group.position);
          }
        }
      }

      // бойцы выходят из машины, когда перехватчик подъехал к игроку (один раз — потом машина стоит)
      if (car.driver !== 'player' && !car.crewOut && !this.searching && car.group.position.distanceTo(p) < 34 && this.cops.length < maxCops) {
        car.deployCd = (car.deployCd ?? 0) - dt;
        if (car.deployCd <= 0 && Math.abs(car.speed) < 14) {
          car.deployCd = 5;
          car.crewOut = true;
          const side = { x: Math.cos(car.heading), z: -Math.sin(car.heading) };
          const copTier = this.policeKindTier(car.kind || 'police');
          for (const s of [-1, 1]) {
            if (this.cops.length >= maxCops) break;
            const cop = new Cop(
              this.scene,
              car.group.position.x + side.x * 2.1 * s,
              car.group.position.z + side.z * 2.1 * s,
              copTier
            );
            cop.deployCd = 0.6;
            this.cops.push(cop);
          }
          car.speed *= 0.3;
          if (!car.hadCops) {
            car.hadCops = true;
            const TIER_MSG = {
              soldier: 'Солдаты высадились из машины!',
              spetsnaz: 'СПЕЦНАЗ «АЛЬФА» вышел из машины!',
              fbi: 'Агенты ФБР вышли из машины!',
              swat: 'SWAT вышел из фургона!',
              sheriff: 'Шериф вышел из машины!',
            };
            this.hud.notify(TIER_MSG[copTier] || 'Копы вышли из машины!');
          }
        }
      }
    }

    for (let k = 0; k < this.cops.length; k++) {
      const cop = this.cops[k];
      if (cop.dead) continue;
      const res = cop.update(dt, this.world, this.searching ? this.copTarget(100 + k, 0) : p);
      if (res && res.shoot && !this.searching) {
        const tier = res.tier || 'cop';
        this.audio.shot(tier === 'cop' || tier === 'sheriff' ? 'pistol' : 'rifle');
        const ACC = { cop: [42, 0.06, 0.26], sheriff: [44, 0.08, 0.3], swat: [46, 0.1, 0.34], fbi: [48, 0.12, 0.36], spetsnaz: [52, 0.14, 0.4], soldier: [50, 0.12, 0.38] }[tier] || [42, 0.06, 0.26];
        const evasion = this.player.inVehicle ? 0.75 : Math.hypot(this.player.vel.x, this.player.vel.z) > 5 ? 0.45 : 1;
        const accuracy = clamp(1 - res.dist / ACC[0], ACC[1], ACC[2]) * evasion;
        const hit = Math.random() < accuracy;
        // стреляют по фактической позиции игрока — на любой высоте (крыша, полёт, вертолёт)
        const end = hit
          ? p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.6 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2))
          : p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 7, -0.4 + Math.random() * 3.2, (Math.random() - 0.5) * 7));
        const muzzle = cop.position.clone().add(new THREE.Vector3(0, 1.4, 0));
        this.spawnTracer(muzzle, end);
        this.flashMuzzle(muzzle);
        if (hit) {
          const DMG = { cop: [6, 12], sheriff: [8, 13], swat: [9, 15], fbi: [10, 17], spetsnaz: [13, 21], soldier: [11, 18] }[tier] || [6, 12];
          const base = DMG[0] + Math.random() * (DMG[1] - DMG[0]);
          if (this.player.inVehicle) {
            // пули пробивают кузов и ранят сидящего — машина получает вмятины и разбитые стёкла
            this.damageCar(this.player.inVehicle, base * 0.55, cop.position, false);
            this.damagePlayer(base * 0.45, cop.position);
          } else this.damagePlayer(base, cop.position);
        }
      }
      resolveCircle(cop.position, 0.42, this.world.colliders, cop.position.y + 0.4);
      resolveDecor(cop.position, 0.42, cop.position.y + 0.4, this.world.cityDecor && this.world.cityDecor.colliders);
    }
  }

  // ------------------------------------------------------------ world actors

  // отлетевшие детали машин + их затухание
  updateCarDebris(dt) {
    const ground = (x, z) => this.world.groundHeight(x, z);
    for (const car of this.allCars()) {
      if (car.debris && car.debris.length) car.updateDebris(dt, ground);
    }
    if (this.carCrashCd > 0) this.carCrashCd -= dt;
    if (this.policeCrashCd > 0) this.policeCrashCd -= dt;
  }

  updateTraffic(dt) {
    const active = this.traffic;
    for (const car of active) {
      if (car.driver === 'player') continue;
      if (car.driver === 'ai-parked') continue;
      if (car.wrecked) {
        // догорающий остов: только инерция, без ИИ-маршрута и без респавна
        car.updateAI(dt, this.world, active);
        car.applyVertical(dt, this.world);
        continue;
      }
      const bx = car.group.position.x, bz = car.group.position.z;
      car.updateAI(dt, this.world, active);
      const cp = car.group.position;
      // в воду не заезжаем (если маршрут вывел к морю — откат по осям)
      if (this.world.isWater(cp.x, cp.z)) {
        const okX = !this.world.isWater(cp.x, bz);
        const okZ = !this.world.isWater(bx, cp.z);
        if (okX) cp.z = bz;
        else if (okZ) cp.x = bx;
        else { cp.x = bx; cp.z = bz; }
        car.speed *= 0.3;
      }
      sweepResolve(cp, bx, bz, 1.7, this.world.colliders, cp.y + 0.3);
      resolveDecor(cp, 1.35, cp.y + 0.3, this.world.cityDecor && this.world.cityDecor.colliders);
      clampToWorld(cp, 8);
      car.applyVertical(dt, this.world);
      this.carHitPlayerOnFoot(car);
      // выхлопные дымки у ближайших машин в движении
      if (Math.abs(car.speed) > 2 && cp.distanceToSquared(this.player.position) < 6400) {
        car._exhT = (car._exhT || 0) - dt;
        if (car._exhT <= 0) { car._exhT = 0.11 + Math.random() * 0.06; this.spawnExhaustPuff(car); }
      }
      if (!car._bridge && cp.distanceTo(this.player.position) > 260) {
        // respawn только далеко от игрока — машины не должны появляться рядом на глазах
        let pt = this.world.randomRoadPoint(this.rng);
        for (let k = 0; k < 12 && Math.hypot(pt.x - this.player.position.x, pt.z - this.player.position.z) < 110; k++) {
          pt = this.world.randomRoadPoint(this.rng);
        }
        cp.set(pt.x, this.world.groundHeight(pt.x, pt.z), pt.z);
        car.airborne = false; car.vy = 0; car.terrainPitch = 0; car.terrainRoll = 0;
        car.from = { i: Math.floor(this.rng() * 10), j: Math.floor(this.rng() * 10) };
        car.to = car.pickNext(car.from, null);
        car.snapToLane();
      }
    }
  }

  updatePeds(dt) {
    const danger = this.wanted > 0 || (this.mouse.left && !this.player.inVehicle)
      ? this.player.position.clone() : null;
    const onMars = !!(this.special && this.special.onMars);
    for (const ped of this.peds) {
      if (ped.dead) continue;
      // голодные дети и их босс в Подмышкино управляются из special_places.js; Женя на Марсе — тоже
      if (ped.kind === 'hungry' || ped.kind === 'boss' || ped.kind === 'zhenya' || ped.kind === 'ally' || ped.kind === 'angryDriver' || ped.kind === 'brawler' || ped.kind === 'medic' || ped._pavlovy || ped._mafia) continue;
      ped.update(dt, this.world, danger && ped.position.distanceTo(danger) < 30 ? danger : null);
      if (onMars || ped._home) continue;
      if (ped.position.distanceTo(this.player.position) > 220) {
        const a = Math.random() * Math.PI * 2;
        const r = 60 + Math.random() * 100;
        const px = clamp(this.player.position.x + Math.cos(a) * r, -CITY.half + 20, CITY.half - 20);
        const pz = clamp(this.player.position.z + Math.sin(a) * r, -CITY.half + 20, CITY.half - 20);
        if (this.world.isWater(px, pz)) continue;
        ped.position.set(px, this.world.groundHeight(px, pz), pz);
      }
    }
  }

  updateGoalHud() {
    if (!this.special || !this.special.zhenya) return;
    if ((this.story && this.story.active) || this.mission) { this._goalShown = false; return; }
    if (this._zhenyaLudmaMsgCd > 0) this._zhenyaLudmaMsgCd -= 1 / 60;
    if (this.special.zhenyaDone) {
      if (this._goalShown) { this.hud.setMission('', ''); this._goalShown = false; }
      return;
    }
    this._goalShown = true;
    const z = this.special.zhenya;
    const p = this.player.position;
    const ludma = this.charId === 'ludma';
    if (this.special.onMars) {
      const d = Math.round(Math.hypot(z.position.x - p.x, z.position.z - p.z));
      if (ludma) this.hud.setMission('ЦЕЛЬ · СОЮЗНИК ЖЕНЯ', 'Женя на Марсе — союзник Лудмы. Убить его может кто угодно, кроме тебя', `${d} м`);
      else this.hud.setMission('ГЛАВНАЯ ЦЕЛЬ · УНИЧТОЖИТЬ ЖЕНЮ', 'Женя строит ракеты на Марсе. Найди и уничтожь его', `${d} м`);
    } else {
      const rk = this.special.rocketEarth || { x: -706, z: 604 };
      const d = Math.round(Math.hypot(rk.x - p.x, rk.z - p.z));
      if (ludma) this.hud.setMission('ЦЕЛЬ · СОЮЗНИК ЖЕНЯ', 'Женя ждёт на Марсе. Лети в Пупкино к ракете «Пупкино-1»', `${d} м`);
      else this.hud.setMission('ГЛАВНАЯ ЦЕЛЬ · УНИЧТОЖИТЬ ЖЕНЮ', 'Женя улетел на Марс. Лети в Пупкино к ракете «Пупкино-1»', `${d} м`);
    }
  }

  // ------------------------------------------------------------ missions

  startMission() {
    const p = this.player.position;
    const pt = this.world.randomRoadPoint(this.rng);
    const d = Math.hypot(pt.x - p.x, pt.z - p.z);
    if (d < 90) return;
    this.mission = {
      kind: 'delivery',
      stage: 'pickup',
      marker: { x: pt.x, z: pt.z },
      time: 0,
      reward: 900 + Math.floor(this.rng() * 800),
    };
    this.markerBeam.visible = true;
    this.markerRing.visible = true;
    this.markerBeam.position.set(pt.x, 17, pt.z);
    this.markerRing.position.set(pt.x, 0.3, pt.z);
    this.hud.setMission('Задание', 'Заберите груз у жёлтого маркера', '');
  }

  updateMission(dt) {
    if (this.story && this.story.active) return;
    if (!this.mission) {
      this.missionCooldown -= dt;
      if (this.missionCooldown <= 0) { this.missionCooldown = 8; this.startMission(); }
      return;
    }
    const m = this.mission;
    const p = this.player.position;
    const dist = Math.hypot(m.marker.x - p.x, m.marker.z - p.z);

    if (m.stage === 'pickup') {
      if (dist < 3.4) {
        m.stage = 'drop';
        m.time = 105;
        const pt = this.world.randomRoadPoint(this.rng);
        m.marker = { x: pt.x, z: pt.z };
        this.markerBeam.position.set(pt.x, 17, pt.z);
        this.markerRing.position.set(pt.x, 0.3, pt.z);
        this.audio.cash();
        this.hud.notify('Груз в машине — доставьте его до точки');
        this.hud.setMission('Доставка', 'Довезите груз до маркера', '105 с');
      }
    } else {
      m.time -= dt;
      if (m.time <= 0) {
        this.hud.notify('Задание провалено: время вышло');
        this.mission = null;
        this.markerBeam.visible = false;
        this.markerRing.visible = false;
        this.hud.setMission('', '');
        this.missionCooldown = 10;
        return;
      }
      this.hud.setMission('Доставка', 'Довезите груз до маркера', Math.ceil(m.time) + ' с');
      if (dist < 3.6 && this.player.inVehicle) {
        this.cash += m.reward;
        this.missionsDone++;
        this.audio.cash();
        this.hud.notify(`Задание выполнено: +TC ${m.reward}`);
        this.mission = null;
        this.markerBeam.visible = false;
        this.markerRing.visible = false;
        this.hud.setMission('', '');
        this.missionCooldown = 6;
        this.updateStats();
      }
    }
  }
}

// ---------------------------------------------------------------- boot

const game = new Game();
window.game = game;
game.init().catch((err) => {
  console.error(err);
  const msg = document.getElementById('loadmsg');
  if (msg) msg.textContent = 'ОШИБКА: ' + err.message;
});

// debug helper for the bench
window.__setTime = (c) => game.world && game.world.setClock(c);
