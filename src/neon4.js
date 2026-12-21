// neon4.js — «Neon Coast 5»: автосалон Пети, банки и TC, магазины, мастерские, казино,
// молот Тиардауна, способности Бадыма и Пёсика Боба, бригады дорожников, светофоры,
// скамейки, люди с питомцами, чубзики-ключи и Силово Медведово на Марсе, приколы в деревнях.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ped, Character, Car, resolveCircle } from './actors.js';
import { WEAPONS } from './weaponmeta.js';
import { MARS_Y, MARS_Z } from './special_places.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const fmt = (n) => Math.floor(n).toLocaleString('ru-RU');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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

function boxG(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return tint(g, color);
}

function cylG(rt, rb, h, seg, x, y, z, color) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y, z);
  return tint(g, color);
}

function sphG(r, ws, hs, x, y, z, color, sy = 1) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  if (sy !== 1) g.scale(1, sy, 1);
  g.translate(x, y, z);
  return tint(g, color);
}

function makeLabel(text, color = '#ffe08a', bg = 'rgba(8,10,18,.82)') {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 22, 640, 84);
  g.strokeStyle = 'rgba(255,224,138,.65)';
  g.lineWidth = 4;
  g.strokeRect(4, 26, 632, 76);
  g.font = 'bold 46px Segoe UI, Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, 320, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
  spr.scale.set(6.4, 1.28, 1);
  return spr;
}

function makeShopSign(text, accent = '#6fe9ff') {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 192;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(6,9,20,.94)';
  g.beginPath();
  g.roundRect(8, 28, 1008, 136, 22);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = accent;
  g.shadowColor = accent;
  g.shadowBlur = 26;
  g.stroke();
  g.shadowBlur = 12;
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(22, 42, 980, 108, 14);
  g.stroke();
  // бегущая неоновая точка по углам
  g.fillStyle = accent;
  for (const px of [40, 984]) { g.beginPath(); g.arc(px, 56, 6, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(px, 136, 6, 0, Math.PI * 2); g.fill(); }
  let fs = 78;
  g.font = `900 ${fs}px "Bahnschrift", "Arial Black", Arial`;
  while (g.measureText(text).width > 900 && fs > 26) {
    fs -= 3;
    g.font = `900 ${fs}px "Bahnschrift", "Arial Black", Arial`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = accent;
  g.shadowBlur = 34;
  g.fillStyle = '#ffffff';
  g.fillText(text, 512, 98);
  g.shadowBlur = 10;
  g.fillStyle = accent;
  g.fillText(text, 512, 98);
  g.shadowBlur = 0;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true }));
  spr.scale.set(8.2, 1.54, 1);
  return spr;
}

const CAR_CATALOG = [
  { type: 'sedan', name: 'Седан «Пук»', price: 3500, desc: 'Надёжная классика для города.' },
  { type: 'sport', name: 'Спорткар «Неон GT»', price: 9000, desc: 'Быстрый, дерзкий, с неоном.' },
  { type: 'suv', name: 'Внедорожник «Медведь»', price: 6500, desc: 'Высокая посадка, много металла.' },
  { type: 'muscle', name: 'Маскл «Гром»', price: 12000, desc: 'Рёв V8 и дым из-под колёс.' },
  { type: 'super', name: 'Суперкар «Косуля S»', price: 25000, desc: 'Максимальная скорость 58.' },
  { type: 'pickup', name: 'Пикап «Фермер»', price: 5500, desc: 'Для деревни и бездорожья.' },
  { type: 'taxi', name: 'Такси «Жёлтая»', price: 4000, desc: 'Шашечки и корона.' },
  { type: 'van', name: 'Фургон «Банк»', price: 7000, desc: 'Вместительный, тяжёлый.' },
];

const PAINTS = [
  { hex: 0xe03a2a, name: 'Красный' }, { hex: 0x2a6cff, name: 'Синий' }, { hex: 0xffd24a, name: 'Золотой' },
  { hex: 0x2ad0c8, name: 'Бирюза' }, { hex: 0xff3f8a, name: 'Розовый' }, { hex: 0x9be02a, name: 'Лайм' },
  { hex: 0x22262b, name: 'Матовый чёрный' }, { hex: 0xf2f2f2, name: 'Белый' }, { hex: 0x8a2be2, name: 'Фиолет' },
  { hex: 0xff7a1e, name: 'Оранж' }, { hex: 0x7a8f9a, name: 'Серый металлик' }, { hex: 0x5a2b6b, name: 'Слива' },
];

const N4_CSS = `
#n4-modal{position:fixed;inset:0;z-index:90;background:rgba(4,6,14,.72);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,Arial,sans-serif;color:#eaf2ff;backdrop-filter:blur(4px);}
#n4-modal .n4-mbox{width:min(740px,94vw);max-height:88vh;display:flex;flex-direction:column;background:linear-gradient(160deg,#0d1424,#101a30 55%,#0a1020);border:1px solid rgba(120,200,255,.35);border-radius:16px;box-shadow:0 24px 80px rgba(0,0,0,.6),0 0 40px rgba(60,160,255,.12);overflow:hidden;}
#n4-modal .n4-mhead{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:linear-gradient(90deg,rgba(255,210,74,.14),rgba(60,160,255,.08));border-bottom:1px solid rgba(120,200,255,.18);font-weight:800;letter-spacing:.06em;font-size:15px;}
#n4-modal .n4-mx{background:none;border:1px solid rgba(255,255,255,.25);color:#fff;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:14px;}
#n4-modal .n4-mx:hover{background:rgba(255,80,80,.3);}
#n4-modal .n4-mbody{padding:16px 18px 20px;overflow:auto;}
.n4-wallet{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px;font-size:13px;color:#9fc6ef;}
.n4-wallet b{color:#ffe08a;}
.n4-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:10px;}
.n4-card{background:rgba(255,255,255,.05);border:1px solid rgba(120,200,255,.18);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;}
.n4-card h4{margin:0;font-size:14px;color:#fff;}
.n4-card p{margin:0;font-size:12px;color:#9fb4cc;line-height:1.35;flex:1;}
.n4-price{font-weight:800;color:#ffe08a;font-size:14px;}
.n4-btn{background:linear-gradient(180deg,#2f7bff,#1d4fd8);border:none;color:#fff;font-weight:700;padding:8px 12px;border-radius:9px;cursor:pointer;font-size:13px;}
.n4-btn:hover{filter:brightness(1.15);}
.n4-btn.gold{background:linear-gradient(180deg,#ffcf4a,#d99a12);color:#1a1205;}
.n4-btn.red{background:linear-gradient(180deg,#ff5a4a,#c22a1e);}
.n4-btn.ghost{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);}
.n4-btn:disabled{opacity:.45;cursor:default;}
.n4-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}
.n4-note{font-size:12px;color:#8fa8c4;margin-top:10px;line-height:1.45;}
.n4-paints{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;}
.n4-paint{width:34px;height:34px;border-radius:9px;border:2px solid rgba(255,255,255,.25);cursor:pointer;}
.n4-paint:hover{border-color:#fff;transform:scale(1.08);}
.n4-big{font-size:22px;font-weight:900;color:#ffe08a;}
#n4-halluc{position:fixed;inset:0;pointer-events:none;z-index:65;opacity:0;transition:opacity .15s;mix-blend-mode:screen;background:repeating-linear-gradient(90deg,rgba(255,0,180,.35) 0 18px,rgba(0,255,255,.28) 18px 36px,rgba(255,240,0,.25) 36px 54px);}
#n4-halluc.on{opacity:.78;animation:n4club .32s steps(2) infinite;}
#n4-halluc::after{content:'ЧУБЗИК-КЛЮЧ! ГАЛЛЮЦИНАЦИЯ';position:absolute;left:0;right:0;top:42%;text-align:center;font:900 34px Segoe UI,Arial;color:#fff;text-shadow:0 0 18px #f0f,0 0 30px #0ff;letter-spacing:.08em;animation:n4jitter .12s infinite alternate;}
#game.n4-club{filter:hue-rotate(70deg) saturate(2.6) contrast(1.25);transform:scale(1.035);}
@keyframes n4club{0%{filter:hue-rotate(0deg) saturate(2);transform:scale(1.04) skewX(-2deg);}100%{filter:hue-rotate(180deg) saturate(3);transform:scale(1.08) skewX(2deg);}}
@keyframes n4jitter{0%{transform:translate(-6px,2px) skewX(6deg);}100%{transform:translate(6px,-2px) skewX(-6deg);}}
#n4-past-fade{position:fixed;inset:0;z-index:66;pointer-events:none;opacity:0;background:#000;transition:opacity .55s ease;}
#n4-past-fade.on{opacity:1;}
#n4-past-fade.matrix{opacity:1;transition:opacity .15s;background:repeating-linear-gradient(90deg,rgba(0,255,90,.55) 0 6px,#000 6px 18px,rgba(0,180,70,.35) 18px 22px,#000 22px 44px);animation:n4matrix .5s linear infinite;mix-blend-mode:screen;}
#n4-past-fade.matrix::after{content:'СИСТЕМА: ВОЗВРАТ В НАСТОЯЩЕЕ';position:absolute;left:0;right:0;top:46%;text-align:center;font:900 30px Consolas,monospace;color:#9dffb0;letter-spacing:.12em;text-shadow:0 0 14px #0f8;}
@keyframes n4matrix{0%{background-position:0 0;}100%{background-position:0 120px;}}
`;

export class Neon4 {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.world = game.world;
    this.rng = mulberry32(9001);
    this.t = 0;
    this.hintCd = 0;
    this.debris = [];
    this.debrisMats = new Map();
    this.moneyPickups = [];
    this.shards = [];
    this.ragdolls = [];
    this.delayedBooms = [];
    this.gags = [];
    this.gagT = 4;
    this.banks = [];
    this.robbedBanks = new Set();
    this.trafficLights = [];
    this.tlT = 0;
    this.benches = [];
    this.petWalkers = [];
    this.roadCrews = [];
    this.chubziks = [];
    this.chubzikRespawn = [];
    this.chubzikKilled = 0;
    this.capsuleBroken = false;
    this.past = { phase: 'idle', t: 0, walkT: 0, lastX: 0, lastZ: 0 };
    this.cds = { badymDash: 0, badymStrike: 0, atmHack: 0, rest: 0 };
    this.badym = { dashTrail: 0 };
    this.bob = { giant: 0, giantCd: 0, barkCd: 0, stompCd: 0, dance: 0, crushT: 0 };
    this.energyT = 0;
    this.ferrisRide = null;
    this.hallucT = 0;
    this.lastShopMsg = '';
    this.modalEl = null;
    this.petya = null;
    this.pastGroup = null;
    this.capsuleMesh = null;
    this.marsG = null;
    this.boughtCount = 0;

    this._initMaterials();
    this._injectCss();
    this._createOverlays();
    this._buildPetya();
    this._buildBanks();
    this._buildShopSigns();
    this._buildBenches();
    this._buildTrafficLights();
    this._buildPetWalkers();
    this._buildRoadCrews();
    this._buildVillageProps();
    this._buildVillageGags();
    this._buildMarsExtras();
    this._buildPastWorld();
    this._buildBranchesMesh();
    this._refreshHints();
  }

  // ------------------------------------------------------------ materials / overlays

  _initMaterials() {
    this.propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.12 });
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    this.debrisGeo = new THREE.BoxGeometry(1, 1, 1);
    this.moneyGeo = new THREE.BoxGeometry(0.52, 0.07, 0.3);
    this.moneyMat = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffa600, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.6 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2e34, roughness: 0.6, metalness: 0.5 });
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a34, roughness: 0.85, metalness: 0.05 });
  }

  debrisMat(color) {
    let m = this.debrisMats.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.1 });
      this.debrisMats.set(color, m);
    }
    return m;
  }

  _injectCss() {
    if (document.getElementById('n4-css')) return;
    const st = document.createElement('style');
    st.id = 'n4-css';
    st.textContent = N4_CSS;
    document.head.appendChild(st);
  }

  _createOverlays() {
    if (!document.getElementById('n4-halluc')) {
      const h = document.createElement('div');
      h.id = 'n4-halluc';
      document.body.appendChild(h);
      this.hallucEl = h;
    } else this.hallucEl = document.getElementById('n4-halluc');
    if (!document.getElementById('n4-past-fade')) {
      const f = document.createElement('div');
      f.id = 'n4-past-fade';
      document.body.appendChild(f);
      this.pastFade = f;
    } else this.pastFade = document.getElementById('n4-past-fade');
  }

  // ------------------------------------------------------------ modal UI

  get modalOpen() { return !!this.modalEl; }

  openModal(title, html, onBind) {
    this.closeModal();
    const root = document.createElement('div');
    root.id = 'n4-modal';
    root.innerHTML = `<div class="n4-mbox"><div class="n4-mhead"><span>${title}</span><button class="n4-mx" data-close>✕</button></div><div class="n4-mbody">${html}</div></div>`;
    document.body.appendChild(root);
    this.modalEl = root;
    root.querySelector('[data-close]').addEventListener('click', () => this.closeModal());
    root.addEventListener('mousedown', (e) => { if (e.target === root) this.closeModal(); });
    const body = root.querySelector('.n4-mbody');
    if (onBind) onBind(body, root);
    document.exitPointerLock?.();
  }

  closeModal() {
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }
  }

  walletLine(extra = '') {
    const g = this.game;
    return `<div class="n4-wallet"><span>Наличные: <b>${fmt(g.cash)} TC</b></span><span>Счёт в банке: <b>${fmt(g.jobs ? g.jobs.bank : 0)} TC</b></span>${extra}</div>`;
  }

  // ------------------------------------------------------------ Petya auto center

  _buildPetya() {
    const g = this.game;
    const poi = this.world.pois && this.world.pois.petya;
    if (!poi) return;
    // Пётр стоит за прилавком внутри автосалона
    const hasCounter = typeof poi.counterZ === 'number';
    const bx = hasCounter ? poi.cx - 2.4 : poi.x;
    const bz = hasCounter ? poi.counterZ + 1.15 : poi.z + 2.2;
    const y = this.world.groundHeight(bx, bz);
    const p = new Character(this.scene, {
      x: bx, z: bz, jacket: 0xf0f0f0, pants: 0x1a1c22, skin: 0xe6bb92, hair: 0x14100c,
    });
    p.position.set(bx, y, bz);
    p.group.rotation.y = Math.PI;
    // очки в золотой оправе и бордовый галстук
    const glassGeo = mergeGeometries([
      boxG(0.12, 0.075, 0.03, -0.065, 1.655, 0.125, 0x14161c),
      boxG(0.12, 0.075, 0.03, 0.065, 1.655, 0.125, 0x14161c),
      boxG(0.04, 0.02, 0.03, 0, 1.66, 0.13, 0xffd24a),
      boxG(0.03, 0.02, 0.2, -0.125, 1.66, 0.03, 0xffd24a),
      boxG(0.03, 0.02, 0.2, 0.125, 1.66, 0.03, 0xffd24a),
      boxG(0.07, 0.3, 0.03, 0, 1.22, 0.14, 0x7a1a2a),
    ], false);
    const gm = new THREE.Mesh(glassGeo, this.propMat);
    p.group.add(gm);
    const label = makeLabel('ПЕТЯ · АВТОСАЛОН', '#ffe08a');
    label.position.set(bx, y + 2.45, bz);
    this.scene.add(label);
    this.petya = { char: p, label, baseX: bx, baseZ: bz, y };
  }

  openPetya() {
    const g = this.game;
    const cards = CAR_CATALOG.map((c) => `
      <div class="n4-card">
        <h4>${c.name}</h4>
        <p>${c.desc}</p>
        <div class="n4-price">${fmt(c.price)} TC</div>
        <button class="n4-btn gold" data-buy="${c.type}">Купить</button>
      </div>`).join('');
    const paints = PAINTS.map((p) => `<button class="n4-paint" title="${p.name}" data-paint="${p.hex}" style="background:#${p.hex.toString(16).padStart(6, '0')}"></button>`).join('');
    const html = `
      ${this.walletLine('<span>Покраска: <b>500 TC</b></span>')}
      <div class="n4-grid">${cards}</div>
      <div class="n4-note">Пётр Ильич в очках продаёт тачки с доставкой к салону. Покраска — для машины, в которой сидишь или которая стоит рядом (500 TC).</div>
      <div class="n4-paints">${paints}</div>`;
    this.openModal('АВТОСАЛОН ПЕТИ · ХАДЫМОВО', html, (body) => {
      body.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const c = CAR_CATALOG.find((x) => x.type === b.dataset.buy);
        if (!c) return;
        if (g.cash < c.price) { g.hud.notify(`Не хватает TC: нужно ${fmt(c.price)}`); return; }
        g.cash -= c.price;
        const idx = this.boughtCount++;
        // выдача машин перед входом в автосалон (южная сторона, у крыльца)
        const poi = this.world.pois && this.world.pois.petya;
        const baseX = poi && poi.cx !== undefined ? poi.cx : -742;
        const baseZ = poi && poi.cz !== undefined ? poi.cz - poi.d / 2 : -651;
        const sx = baseX - 6 + (idx % 3) * 6;
        const sz = baseZ - 5 - Math.floor(idx / 3) * 7;
        const car = g.jobs && g.jobs.spawnCar ? g.jobs.spawnCar(c.type, null, sx, sz, 0) : null;
        if (car) car.group.position.y = this.world.groundHeight(sx, sz);
        g.audio.cash?.();
        g.hud.notify(`Куплено: ${c.name} за ${fmt(c.price)} TC! Машина у салона.`);
        this.openPetya();
      }));
      body.querySelectorAll('[data-paint]').forEach((b) => b.addEventListener('click', () => {
        this.repaintCar(parseInt(b.dataset.paint, 16));
      }));
    });
  }

  repaintCar(hex) {
    const g = this.game;
    let car = g.player.inVehicle && g.player.inVehicle.spec ? g.player.inVehicle : null;
    if (!car) {
      let bestD = 22;
      for (const c of g.allCars()) {
        const d = c.group.position.distanceTo(g.player.position);
        if (d < bestD) { bestD = d; car = c; }
      }
    }
    if (!car || typeof car.setColor !== 'function') { g.hud.notify('Рядом нет машины для покраски'); return; }
    if (g.cash < 500) { g.hud.notify('Покраска стоит 500 TC'); return; }
    g.cash -= 500;
    car.setColor(hex);
    g.audio.cash?.();
    g.hud.notify('Машина перекрашена! −500 TC');
    this.openPetya();
  }

  // ------------------------------------------------------------ банки (3 реальных) + оружейные, клубы, АЗС, автосалоны

  _buildBanks() {
    const pois = this.world.pois || {};
    const list = [];
    if (pois.mainBank) list.push({ id: 'main', name: 'ЦЕНТРАЛЬНЫЙ БАНК NEON COAST', x: pois.mainBank.x, z: pois.mainBank.z, vault: 28000, main: true });
    if (pois.bankKhady) list.push({ id: 'khady', name: 'БАНК ХАДЫМОВО', x: pois.bankKhady.x, z: pois.bankKhady.z, vault: 12000 });
    if (pois.bankKosul) list.push({ id: 'kosul', name: 'БАНК КОСУЛЬСК', x: pois.bankKosul.x, z: pois.bankKosul.z, vault: 12000 });
    this.banks = list;

    // Оружейные, клубы, АЗС и автосалоны теперь отдельно стоящие здания с интерьером
    // (см. neon4_world.js: gun_0, gas_0, club_0, auto_0), POI у прилавков внутри.
  }

  _buildBranchesMesh() {}

  // Вывески магазинов теперь встроены в фасады зданий (neon4_world.js) — спрайты-дубли не нужны.
  _buildShopSigns() {}

  openBank(bank) {
    const g = this.game;
    const robbed = this.robbedBanks.has(bank.id);
    const html = `
      ${this.walletLine()}
      <div class="n4-card" style="max-width:100%">
        <h4>${bank.name}</h4>
        <p>${bank.main ? 'Главное хранилище Neon Coast. Охрана — ФБР и армия.' : 'Городской филиал. Хранилище пополняется со временем.'} ${robbed ? '<b style="color:#ff7a6a">Хранилище уже пустое — банк обчищен!</b>' : ''}</p>
        <div class="n4-row">
          <button class="n4-btn" data-act="dep500">Внести 500</button>
          <button class="n4-btn" data-act="depAll">Внести всё</button>
          <button class="n4-btn ghost" data-act="wd500">Снять 500</button>
          <button class="n4-btn ghost" data-act="wdAll">Снять всё</button>
          <button class="n4-btn red" data-act="rob" ${robbed ? 'disabled' : ''}>Ограбить банк</button>
        </div>
      </div>
      <div class="n4-note">Деньги на счёте не отбирают при аресте. Ограбление даёт TC наличными, но поднимает розыск${bank.main ? ' до 5 звёзд (ФБР и армия)' : ' до 3 звёзд (SWAT)'}.</div>`;
    this.openModal(bank.name, html, (body) => {
      body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.act;
        if (a === 'dep500') g.jobs.deposit(Math.min(500, g.cash));
        else if (a === 'depAll') g.jobs.deposit(g.cash);
        else if (a === 'wd500') g.jobs.withdraw(Math.min(500, g.jobs.bank));
        else if (a === 'wdAll') g.jobs.withdraw(g.jobs.bank);
        else if (a === 'rob') this.robBank(bank);
        this.openBank(bank);
      }));
    });
  }

  robBank(bank) {
    const g = this.game;
    if (this.robbedBanks.has(bank.id)) { g.hud.notify('Этот банк уже обчищен'); return; }
    const haul = Math.floor(bank.vault * rnd(0.7, 1.0));
    this.robbedBanks.add(bank.id);
    g.cash += haul;
    g.audio.cash?.();
    g.addWanted(bank.main ? 5 : 3);
    const pos = new THREE.Vector3(bank.x, this.world.groundHeight(bank.x, bank.z) + 2, bank.z + 2);
    g.spawnExplosion(pos, 9, 90, false);
    g.camShake = 1.1;
    for (let i = 0; i < 48; i++) this.addDebris(pos, i % 3 === 0 ? 0xffd24a : i % 3 === 1 ? 0x3a4658 : 0xe8e2c8, 0.4 + rnd(0, 0.4), new THREE.Vector3(rnd(-11, 11), rnd(4, 14), rnd(-11, 11)), 5);
    for (let k = 1; k <= 3; k++) setTimeout(() => {
      if (!this.game || !this.game.started) return;
      const p = pos.clone().add(new THREE.Vector3(rnd(-6, 6), rnd(0, 2), rnd(-6, 6)));
      g.spawnExplosion(p, 5 + k * 1.5, 0, false);
      for (let i = 0; i < 10; i++) this.addDebris(p, 0xffd24a, 0.3, new THREE.Vector3(rnd(-8, 8), rnd(5, 12), rnd(-8, 8)), 4);
    }, k * 420);
    g.hud.notify(`ОГРАБЛЕНИЕ! ${fmt(haul)} TC · тревожная кнопка нажата · SWAT в пути!`);
  }

  openAtm() {
    const g = this.game;
    const html = `
      ${this.walletLine()}
      <div class="n4-row">
        <button class="n4-btn" data-act="wd500">Снять 500</button>
        <button class="n4-btn" data-act="wdAll">Снять всё</button>
        <button class="n4-btn ghost" data-act="dep500">Внести 500</button>
        <button class="n4-btn ghost" data-act="depAll">Внести всё</button>
        <button class="n4-btn red" data-act="hack">Взломать банкомат</button>
      </div>
      <div class="n4-note">Банкомат TC. Взлом даёт 400–900 TC наличными и 1 звезду розыска (перезарядка 45 с).</div>`;
    this.openModal('БАНКОМАТ · TC', html, (body) => {
      body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.act;
        if (a === 'wd500') g.jobs.withdraw(Math.min(500, g.jobs.bank));
        else if (a === 'wdAll') g.jobs.withdraw(g.jobs.bank);
        else if (a === 'dep500') g.jobs.deposit(Math.min(500, g.cash));
        else if (a === 'depAll') g.jobs.deposit(g.cash);
        else if (a === 'hack') {
          if (this.cds.atmHack > 0) { g.hud.notify(`Банкомат на перезарядке: ${Math.ceil(this.cds.atmHack)} с`); return; }
          const take = Math.floor(rnd(400, 900));
          g.cash += take; this.cds.atmHack = 45; g.addWanted(1); g.audio.cash?.();
          g.hud.notify(`Банкомат взломан: +${fmt(take)} TC`);
        }
        this.openAtm();
      }));
    });
  }

  // ------------------------------------------------------------ shops / workshop / casino

  openShop(name) {
    const g = this.game;
    const p = g.player;
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Патроны для всего арсенала</h4><p>Полный боезапас для всех стволов, включая молот.</p><div class="n4-price">600 TC</div><button class="n4-btn" data-buy="ammo">Купить</button></div>
        <div class="n4-card"><h4>Бронежилет</h4><p>Полная броня 100 единиц.</p><div class="n4-price">1200 TC</div><button class="n4-btn" data-buy="armor">Купить</button></div>
        <div class="n4-card"><h4>Аптечка</h4><p>+100 HP (до максимума героя).</p><div class="n4-price">400 TC</div><button class="n4-btn" data-buy="heal">Купить</button></div>
        <div class="n4-card"><h4>Энергетик «Неон»</h4><p>+35% к скорости бега на 30 секунд.</p><div class="n4-price">300 TC</div><button class="n4-btn" data-buy="energy">Купить</button></div>
      </div>
      <div class="n4-note">${name} — всё для выживания в Неон-Коусте.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.buy;
        const cost = k === 'ammo' ? 600 : k === 'armor' ? 1200 : k === 'heal' ? 400 : 300;
        if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= cost;
        if (k === 'ammo') { g.refillAmmo?.(); g.hud.notify('Патроны закуплены!'); }
        else if (k === 'armor') { p.armor = 100; g.hud.notify('Броня 100!'); }
        else if (k === 'heal') { const mx = p.maxHealth || 100; p.health = Math.min(mx, p.health + 100); g.hud.notify('Аптечка: +100 HP'); }
        else { this.energyT = 30; g.hud.notify('Энергетик: скорость +35% на 30 с'); }
        g.audio.cash?.();
        this.openShop(name);
      }));
    });
  }

  openWorkshop(name) {
    const g = this.game;
    const car = this._nearestCar(22);
    const has = !!car;
    const st = car ? {
      armor: Math.round(car.armor || 0), eng: !!car.engineLvl, bp: !!car.tiresBP,
      nitro: car.nitroMax ? Math.round(car.nitro) + '/' + car.nitroMax : '—',
      glow: car.underglowColor != null ? 'вкл' : '—',
    } : null;
    const html = `
      ${this.walletLine()}
      <div class="n4-card" style="max-width:100%">
        <h4>Автомобиль в боксе</h4>
        <p>${has ? `Состояние: кузов ${Math.round(car.health)}/${car.maxHealth}${car.wrecked ? ' (уничтожена)' : ''} · броня СТО: ${st.armor} · двигатель: ${st.eng ? '+30%' : 'сток'} · шины: ${st.bp ? 'пуленепробиваемые' : 'обычные'} · нитро: ${st.nitro} · неон: ${st.glow}` : 'Рядом нет машины — подгони авто к мастерской (в радиусе 22 м).'}</p>
      </div>
      <div class="n4-grid">
        <div class="n4-card"><h4>Ремонт машины</h4><p>Починить кузов, вернуть все детали на место.</p><div class="n4-price">500 TC</div><button class="n4-btn" data-w="repair">Ремонт</button></div>
        <div class="n4-card"><h4>Восстановление после взрыва</h4><p>Поднять машину из мёртвых, как новая.</p><div class="n4-price">1 500 TC</div><button class="n4-btn gold" data-w="revive">Восстановить</button></div>
        <div class="n4-card"><h4>Тюнинг скорости</h4><p>+15% к максимальной скорости и ускорению.</p><div class="n4-price">2 500 TC</div><button class="n4-btn red" data-w="tune">${has && car._n4tuned ? 'Уже стоит' : 'Тюнинг'}</button></div>
        <div class="n4-card"><h4>Форсировка двигателя +30%</h4><p>Чип-тюнинг: +30% к скорости и разгону навсегда для этой машины.</p><div class="n4-price">4 000 TC</div><button class="n4-btn red" data-w="engine">${st && st.eng ? 'Установлено' : 'Форсировать'}</button></div>
        <div class="n4-card"><h4>Броня СТО</h4><p>+150 ед. брони: поглощает половину урона по кузову, пока не пробьют.</p><div class="n4-price">3 500 TC</div><button class="n4-btn gold" data-w="armor">${st && st.armor > 0 ? 'Пополнить (150)' : 'Бронировать'}</button></div>
        <div class="n4-card"><h4>Пуленепробиваемые шины</h4><p>Колёса не отрываются и не пробиваются пулями.</p><div class="n4-price">2 000 TC</div><button class="n4-btn" data-w="tires">${st && st.bp ? 'Установлены' : 'Поставить'}</button></div>
        <div class="n4-card"><h4>Нитро-система</h4><p>Баллон нитро на 100 ед. (Shift — ускорение). Заправка на АЗС.</p><div class="n4-price">2 500 TC</div><button class="n4-btn red" data-w="nitro">${has && car.nitroMax ? 'Заправить нитро' : 'Установить'}</button></div>
        <div class="n4-card"><h4>Неоновая подсветка</h4><p>Свечение днища и фонарь под кузовом. Цвет меняется по кругу.</p><div class="n4-price">1 500 TC</div><button class="n4-btn" data-w="glow">${st && st.glow === 'вкл' ? 'Сменить цвет' : 'Поставить неон'}</button></div>
        <div class="n4-card"><h4>Перекраска</h4><p>Новый цвет кузова + смывает розыск (полиция теряет след).</p><div class="n4-price">800 TC</div><button class="n4-btn gold" data-w="repaint">Перекрасить</button></div>
        <div class="n4-card"><h4>Решить вопрос с полицией</h4><p>${g.wanted > 0 ? `Взятка: сбросить ${g.wanted}★ за ${fmt(300 + g.wanted * 250)} TC.` : 'Розыск чист.'}</p><button class="n4-btn" data-w="bribe" ${g.wanted > 0 ? '' : 'disabled'}>Договориться</button></div>
      </div>
      <div class="n4-note">${name}. Машина — та, в которой сидишь, или ближайшая в радиусе 22 м.</div>`;
    const COLORS = [0xd8342a, 0x2a6ad8, 0xf2c12a, 0x28b86a, 0x9a3ce0, 0xf07a1e, 0xe8ecf2, 0x16181e];
    const GLOWS = [0x3fe0ff, 0xff4fd8, 0x9bff3a, 0xffb347, 0xb56bff, 0xff3a3a];
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => {
        const w = b.dataset.w;
        if (w === 'bribe') {
          if (g.jobs && g.jobs.bribe()) this.openWorkshop(name);
          return;
        }
        const car = this._nearestCar(22);
        if (!car) { g.hud.notify('Рядом нет машины'); return; }
        const pay = (cost) => {
          if (g.cash < cost) { g.hud.notify(`Нужно ${fmt(cost)} TC`); return false; }
          g.cash -= cost; return true;
        };
        if (w === 'repair') {
          if (!pay(500)) return;
          car.health = car.maxHealth; car.wrecked = false; car.burning = 0;
          if (car.restoreParts) car.restoreParts();
          g.hud.notify('Машина отремонтирована!');
        } else if (w === 'revive') {
          if (!pay(1500)) return;
          car.wrecked = false; car.burning = 0; car.health = car.maxHealth;
          car.group.rotation.set(0, car.heading || 0, 0);
          car.group.position.y = this.world.groundHeight(car.group.position.x, car.group.position.z);
          if (car.restoreParts) car.restoreParts();
          if (car.bodyMesh && car.paintMat) car.bodyMesh.material = car.paintMat;
          g.hud.notify('Машина восстановлена после взрыва!');
        } else if (w === 'tune') {
          if (car._n4tuned) { g.hud.notify('Эта машина уже тюнингована'); return; }
          if (!pay(2500)) return;
          car._n4tuned = true;
          car.spec = { ...car.spec, maxSpeed: car.spec.maxSpeed * 1.15, accel: car.spec.accel * 1.15 };
          g.hud.notify('Тюнинг: +15% скорости и ускорения!');
        } else if (w === 'engine') {
          if (car.engineLvl) { g.hud.notify('Двигатель уже форсирован'); return; }
          if (!pay(4000)) return;
          car.engineLvl = 1;
          g.hud.notify('Форсировка: двигатель +30% к скорости и ускорению!');
        } else if (w === 'armor') {
          if (!pay(3500)) return;
          car.armor = (car.armor || 0) + 150;
          g.hud.notify(`Броня СТО установлена: ${Math.round(car.armor)} ед.`);
        } else if (w === 'tires') {
          if (car.tiresBP) { g.hud.notify('Шины уже пуленепробиваемые'); return; }
          if (!pay(2000)) return;
          car.tiresBP = true;
          g.hud.notify('Пуленепробиваемые шины установлены!');
        } else if (w === 'nitro') {
          if (car.nitroMax) {
            if (!pay(400)) return;
            car.nitro = 100;
            g.hud.notify('Нитро заправлено!');
          } else {
            if (!pay(2500)) return;
            car.nitroMax = 100; car.nitro = 100;
            g.hud.notify('Нитро-система установлена! Shift — ускорение');
          }
        } else if (w === 'glow') {
          if (!pay(1500)) return;
          const cur = car.underglowColor != null ? GLOWS.indexOf(car.underglowColor) : -1;
          const next = GLOWS[(cur + 1) % GLOWS.length];
          car.setUnderglow(next);
          g.hud.notify('Неоновая подсветка установлена!');
        } else if (w === 'repaint') {
          if (!pay(800)) return;
          const idx = (car._repaintIdx ?? -1) + 1;
          car._repaintIdx = idx;
          const col = COLORS[idx % COLORS.length];
          if (car.setColor) car.setColor(col); else if (car.paintMat) car.paintMat.color.setHex(col);
          if (g.wanted > 0) {
            g.clearWanted();
            g.hud.notify('Машина перекрашена — розыск смыт, полиция потеряла след!');
          } else {
            g.hud.notify('Машина перекрашена!');
          }
        }
        g.audio.cash?.();
        this.openWorkshop(name);
      }));
    });
  }

  _nearestCar(maxD = 22) {
    const g = this.game;
    if (g.player.inVehicle && g.player.inVehicle.spec) return g.player.inVehicle;
    let best = null, bestD = maxD;
    for (const c of g.allCars()) {
      const d = c.group.position.distanceTo(g.player.position);
      if (d < bestD) { bestD = d; best = c; }
    }
    return best;
  }

  openCasino() {
    const g = this.game;
    const bets = [100, 500, 1000, 5000];
    const html = `
      ${this.walletLine()}
      <div class="n4-card" style="max-width:100%">
        <h4>КАЗИНО «ЗОЛОТАЯ КОСУЛЯ»</h4>
        <p>Крути барабан: ×10 (2%), ×3 (8%), ×2 (30%), мимо (60%). Ставка списывается сразу, выигрыш — наличными.</p>
        <div class="n4-row">
          ${bets.map((b) => `<button class="n4-btn gold" data-bet="${b}">Ставка ${fmt(b)}</button>`).join('')}
        </div>
        <div class="n4-note" id="n4-casino-res">${this.casinoLast || 'Барабан ждёт ставку...'}</div>
      </div>`;
    this.openModal('КАЗИНО «ЗОЛОТАЯ КОСУЛЯ» · КОСУЛЬСК', html, (body) => {
      body.querySelectorAll('[data-bet]').forEach((b) => b.addEventListener('click', () => {
        const bet = Number(b.dataset.bet);
        if (g.cash < bet) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= bet;
        const r = Math.random();
        let mult = 0, label = 'МИМО';
        if (r < 0.02) { mult = 10; label = 'ДЖЕКПОТ ×10'; }
        else if (r < 0.10) { mult = 3; label = '×3'; }
        else if (r < 0.40) { mult = 2; label = '×2'; }
        const win = bet * mult;
        if (win > 0) { g.cash += win; g.audio.cash?.(); }
        this.casinoLast = `${label}: ставка ${fmt(bet)} → выигрыш ${fmt(win)}`;
        g.hud.notify(`Казино: ${this.casinoLast}`);
        this.openCasino();
      }));
    });
  }

  openFerris() {
    const g = this.game;
    if (g.cash < 100) { g.hud.notify('Прокатиться: 100 TC'); return; }
    g.cash -= 100;
    const poi = this.world.pois.ferris || { x: 640, z: -650 };
    this.ferrisRide = { t: 0, dur: 10, cx: poi.x, cz: poi.z, r: 20 };
    g.player.vel.set(0, 0, 0);
    g.audio.horn?.();
    g.hud.notify('Колесо обозрения поехало! Вид на Косульск сверху.');
  }

  // ------------------------------------------------------------ оружейный / клуб / АЗС / автосалон

  openGunShop(name) {
    const g = this.game;
    const p = g.player;
    const guns = [
      { key: 'sniper', price: 2400, desc: 'Точный выстрел на 520 м, оптика, 5 патронов в магазине.' },
      { key: 'rpg', price: 4800, desc: 'Реактивная граната: взрыв 9 м, 260 урона по площади.' },
      { key: 'minigun', price: 6500, desc: 'Шквал огня: 150 патронов в ленте, бешеный темп.' },
    ];
    const cards = guns.map((it) => {
      const w = WEAPONS[it.key];
      const owned = g.ownedWeapons && g.ownedWeapons.has(it.key);
      return `<div class="n4-card"><h4>${w.name}</h4><p>${it.desc}</p><div class="n4-price">${fmt(it.price)} TC</div>
        <button class="n4-btn ${owned ? 'ghost' : 'gold'}" data-w="${it.key}" ${owned ? 'disabled' : ''}>${owned ? 'Куплено' : 'Купить'}</button></div>`;
    }).join('');
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Патроны для всего арсенала</h4><p>Полный боезапас для всех стволов, включая купленные.</p><div class="n4-price">500 TC</div><button class="n4-btn" data-buy="ammo">Купить</button></div>
        <div class="n4-card"><h4>Бронежилет</h4><p>Полная броня 100 единиц.</p><div class="n4-price">1000 TC</div><button class="n4-btn" data-buy="armor">Купить</button></div>
        ${cards}
      </div>
      <div class="n4-note">${name} — лицензия не нужна. Купленный ствол появляется в колесе оружия (TAB).</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.buy;
        const cost = k === 'ammo' ? 500 : 1000;
        if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= cost;
        if (k === 'ammo') { g.refillAmmo?.(); g.hud.notify('Патроны закуплены!'); }
        else { p.armor = 100; g.hud.notify('Броня 100!'); }
        g.audio.cash?.();
        this.openGunShop(name);
      }));
      body.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.w;
        const item = guns.find((x) => x.key === key);
        if (!item || !WEAPONS[key]) return;
        if (g.ownedWeapons.has(key)) { g.hud.notify('Это оружие уже куплено'); return; }
        if (g.cash < item.price) { g.hud.notify(`Не хватает TC: нужно ${fmt(item.price)}`); return; }
        g.cash -= item.price;
        g.ownedWeapons.add(key);
        g.updateStats?.();
        g.saveGame?.();
        g.audio.cash?.();
        g.hud.notify(`Куплено: ${WEAPONS[key].name}! Доступно в колесе оружия (TAB)`);
        this.openGunShop(name);
      }));
    });
  }

  openClub(name) {
    const g = this.game;
    const p = g.player;
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Вход на танцпол</h4><p>+35% к скорости бега на 60 секунд.</p><div class="n4-price">300 TC</div><button class="n4-btn gold" data-c="dance">Войти</button></div>
        <div class="n4-card"><h4>Коктейль «Неон»</h4><p>+50 HP и +20 брони.</p><div class="n4-price">450 TC</div><button class="n4-btn" data-c="drink">Заказать</button></div>
        <div class="n4-card"><h4>VIP-столик</h4><p>Энергия на 120 секунд, броня 100 и сброс розыска.</p><div class="n4-price">2000 TC</div><button class="n4-btn red" data-c="vip">Занять</button></div>
      </div>
      <div class="n4-note">${name} — музыка гремит до утра, охрана смотрит в другую сторону.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.c;
        const cost = k === 'dance' ? 300 : k === 'drink' ? 450 : 2000;
        if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= cost;
        if (k === 'dance') { this.energyT = Math.max(this.energyT, 60); g.hud.notify('Танцпол зажёг! Скорость +35% на 60 с'); }
        else if (k === 'drink') { const mx = p.maxHealth || 100; p.health = Math.min(mx, p.health + 50); p.armor = Math.min(100, (p.armor || 0) + 20); g.hud.notify('Коктейль «Неон»: +50 HP, +20 брони'); }
        else { this.energyT = Math.max(this.energyT, 120); p.armor = 100; if (g.wanted > 0) g.clearWanted?.(); g.hud.notify('VIP-столик: энергия 120 с, броня 100, розыск сброшен'); }
        g.audio.cash?.();
        this.openClub(name);
      }));
    });
  }

  openGas(name) {
    const g = this.game;
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Заправка и ремонт</h4><p>Починить ближайшую машину или ту, в которой сидишь: кузов, детали, здоровье.</p><div class="n4-price">300 TC</div><button class="n4-btn" data-g="repair">Заправить</button></div>
        <div class="n4-card"><h4>Заправка нитро</h4><p>Полный баллон нитро (Shift — ускорение).</p><div class="n4-price">200 TC</div><button class="n4-btn gold" data-g="nitro">Залить</button></div>
        <div class="n4-card"><h4>Энергетик «Турбо»</h4><p>+35% к скорости бега на 45 секунд.</p><div class="n4-price">250 TC</div><button class="n4-btn" data-g="energy">Купить</button></div>
      </div>
      <div class="n4-note">${name} — топливо, нитро и кофе для тех, кто не спит.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.g;
        if (k === 'energy') {
          if (g.cash < 250) { g.hud.notify('Недостаточно TC'); return; }
          g.cash -= 250; this.energyT = Math.max(this.energyT, 45);
          g.audio.cash?.(); g.hud.notify('Энергетик «Турбо»: скорость +35% на 45 с');
        } else {
          const car = this._nearestCar(22);
          if (!car) { g.hud.notify('Рядом нет машины'); return; }
          const cost = k === 'repair' ? 300 : 200;
          if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
          g.cash -= cost;
          if (k === 'repair') {
            car.health = car.maxHealth; car.wrecked = false; car.burning = 0;
            if (car.restoreParts) car.restoreParts();
            g.hud.notify('Машина заправлена и отремонтирована!');
          } else {
            car.nitro = 100;
            g.hud.notify('Нитро залито! Shift — ускорение');
          }
          g.audio.cash?.();
        }
        this.openGas(name);
      }));
    });
  }

  openAutoSalon(name, poi) {
    const g = this.game;
    const stock = [
      { type: 'sedan', color: 0xd94a3a, price: 9000, title: 'СЕДАН «ПУК»', desc: 'Городской седан: ровный ход, 4 места.' },
      { type: 'sport', color: 0xffc21a, price: 18000, title: 'СПОРТКАР «НЕОН GT»', desc: 'Спорткар: быстрый разгон, цепкое рулевое.' },
      { type: 'suv', color: 0x2b3340, price: 14000, title: 'ВНЕДОРОЖНИК «МЕДВЕДЬ»', desc: 'Внедорожник: тяжёлый, уверенно давит препятствия.' },
      { type: 'moto', color: 0xff2d6b, price: 6500, title: 'МОТОЦИКЛ «ОСА»', desc: 'Мотоцикл: юркий, 44 м/с, проезжает между машинами.' },
    ];
    const cards = stock.map((c) => `<div class="n4-card"><h4>${c.title}</h4><p>${c.desc}</p><div class="n4-price">${fmt(c.price)} TC</div>
        <button class="n4-btn gold" data-car="${c.type}">Купить</button></div>`).join('');
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">${cards}</div>
      <div class="n4-note">${name} — машина выезжает прямо к салону, ключи в замке.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-car]').forEach((b) => b.addEventListener('click', () => {
        const item = stock.find((x) => x.type === b.dataset.car);
        if (!item) return;
        if (g.cash < item.price) { g.hud.notify(`Не хватает TC: нужно ${fmt(item.price)}`); return; }
        const base = poi || g.player.position;
        const n = (this._autoCount = (this._autoCount || 0) + 1);
        let sx = base.x + ((n % 3) - 1) * 3.4;
        let sz = base.z + 7.5;
        if (g.world.isWater(sx, sz)) { sx = base.x - 5; sz = base.z + 4.5; }
        if (g.world.isWater(sx, sz)) { g.hud.notify('Здесь негде припарковать машину'); return; }
        let car = null;
        try { car = new Car(g.scene, item.type, item.color, { x: sx, z: sz, heading: 0 }); } catch (e) { car = null; }
        if (!car) { g.hud.notify('Не удалось выкатить машину'); return; }
        g.cash -= item.price;
        car.driver = 'ai-parked';
        car.speed = 0;
        car.group.position.set(sx, g.world.groundHeight(sx, sz), sz);
        car.group.rotation.y = Math.PI / 2;
        g.traffic.push(car);
        g.audio.cash?.();
        g.hud.notify(`Куплено: ${item.title} за ${fmt(item.price)} TC! Машина у салона.`);
        this.openAutoSalon(name, poi);
      }));
    });
  }

  // ------------------------------------------------------------ оружейный / клуб / АЗС / автосалон

  openGunShop(name) {
    const g = this.game;
    const p = g.player;
    const weapons = [
      { key: 'sniper', price: 2400, desc: 'Точный выстрел на 520 м, оптика, 5 патронов в магазине.' },
      { key: 'rpg', price: 4800, desc: 'Реактивная граната: взрыв 9 м, 260 урона по площади.' },
      { key: 'minigun', price: 6500, desc: 'Шквал 20 мм: 150 патронов, бешеный темп огня.' },
    ];
    const cards = weapons.map((it) => {
      const w = WEAPONS[it.key];
      const owned = g.ownedWeapons && g.ownedWeapons.has(it.key);
      return `<div class="n4-card"><h4>${w.name}</h4><p>${it.desc}</p><div class="n4-price">${fmt(it.price)} TC</div>
        <button class="n4-btn ${owned ? 'ghost' : 'gold'}" data-w="${it.key}" ${owned ? 'disabled' : ''}>${owned ? 'Куплено' : 'Купить'}</button></div>`;
    }).join('');
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Патроны для всего арсенала</h4><p>Полный боезапас для всех стволов, включая купленные.</p><div class="n4-price">500 TC</div><button class="n4-btn" data-buy="ammo">Купить</button></div>
        <div class="n4-card"><h4>Бронежилет</h4><p>Полная броня 100 единиц.</p><div class="n4-price">1000 TC</div><button class="n4-btn" data-buy="armor">Купить</button></div>
        ${cards}
      </div>
      <div class="n4-note">${name} — лицензия не требуется. Купленный ствол появляется в колесе оружия (TAB).</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.buy;
        const cost = k === 'ammo' ? 500 : 1000;
        if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= cost;
        if (k === 'ammo') { g.refillAmmo?.(); g.hud.notify('Патроны закуплены!'); }
        else { p.armor = 100; g.hud.notify('Броня 100!'); }
        g.audio.cash?.();
        this.openGunShop(name);
      }));
      body.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.w;
        const item = weapons.find((x) => x.key === key);
        if (!item || !WEAPONS[key]) return;
        if (g.ownedWeapons.has(key)) { g.hud.notify('Это оружие уже куплено'); return; }
        if (g.cash < item.price) { g.hud.notify(`Не хватает TC: нужно ${fmt(item.price)}`); return; }
        g.cash -= item.price;
        g.ownedWeapons.add(key);
        g.updateStats?.();
        g.saveGame?.();
        g.audio.cash?.();
        g.hud.notify(`Куплено: ${WEAPONS[key].name}! Доступно в колесе оружия (TAB)`);
        this.openGunShop(name);
      }));
    });
  }

  openClub(name) {
    const g = this.game;
    const p = g.player;
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Вход на танцпол</h4><p>+35% к скорости бега на 60 секунд и заряд бодрости.</p><div class="n4-price">300 TC</div><button class="n4-btn gold" data-c="dance">Войти</button></div>
        <div class="n4-card"><h4>Коктейль «Неон»</h4><p>+50 HP и +20 брони.</p><div class="n4-price">450 TC</div><button class="n4-btn" data-c="drink">Заказать</button></div>
        <div class="n4-card"><h4>VIP-столик</h4><p>Энергия на 120 секунд, полная броня и сброс одной звезды розыска.</p><div class="n4-price">2000 TC</div><button class="n4-btn red" data-c="vip">Занять</button></div>
      </div>
      <div class="n4-note">${name} — музыка гремит до утра, охрана смотрит в другую сторону.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-c]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.c;
        const cost = k === 'dance' ? 300 : k === 'drink' ? 450 : 2000;
        if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
        g.cash -= cost;
        if (k === 'dance') { this.energyT = Math.max(this.energyT, 60); g.hud.notify('Танцпол зажёг! Скорость +35% на 60 с'); }
        else if (k === 'drink') { const mx = p.maxHealth || 100; p.health = Math.min(mx, p.health + 50); p.armor = Math.min(100, (p.armor || 0) + 20); g.hud.notify('Коктейль «Неон»: +50 HP, +20 брони'); }
        else { this.energyT = Math.max(this.energyT, 120); p.armor = 100; if (g.wanted > 0) g.clearWanted?.(); g.hud.notify('VIP-столик: энергия 120 с, броня 100, розыск сброшен'); }
        g.audio.cash?.();
        this.openClub(name);
      }));
    });
  }

  openGas(name) {
    const g = this.game;
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">
        <div class="n4-card"><h4>Заправка и ремонт</h4><p>Починить ближайшую машину или ту, в которой сидишь: кузов, детали, здоровье.</p><div class="n4-price">300 TC</div><button class="n4-btn" data-g="repair">Заправить</button></div>
        <div class="n4-card"><h4>Заправка нитро</h4><p>Полный баллон нитро (Shift — ускорение).</p><div class="n4-price">200 TC</div><button class="n4-btn gold" data-g="nitro">Залить</button></div>
        <div class="n4-card"><h4>Энергетик «Турбо»</h4><p>+35% к скорости бега на 45 секунд.</p><div class="n4-price">250 TC</div><button class="n4-btn" data-g="energy">Купить</button></div>
      </div>
      <div class="n4-note">${name} — топливо, нитро и кофе для тех, кто не спит.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.g;
        if (k === 'energy') {
          if (g.cash < 250) { g.hud.notify('Недостаточно TC'); return; }
          g.cash -= 250; this.energyT = Math.max(this.energyT, 45);
          g.audio.cash?.(); g.hud.notify('Энергетик «Турбо»: скорость +35% на 45 с');
        } else {
          const car = this._nearestCar(22);
          if (!car) { g.hud.notify('Рядом нет машины'); return; }
          const cost = k === 'repair' ? 300 : 200;
          if (g.cash < cost) { g.hud.notify('Недостаточно TC'); return; }
          g.cash -= cost;
          if (k === 'repair') {
            car.health = car.maxHealth; car.wrecked = false; car.burning = 0;
            if (car.restoreParts) car.restoreParts();
            g.hud.notify('Машина заправлена и отремонтирована!');
          } else {
            car.nitro = 100;
            g.hud.notify('Нитро залито! Shift — ускорение');
          }
          g.audio.cash?.();
        }
        this.openGas(name);
      }));
    });
  }

  openAutoSalon(name, poi) {
    const g = this.game;
    const stock = [
      { type: 'sedan', color: 0xd94a3a, price: 9000, title: 'СЕДАН «ПУК»', desc: 'Городской седан: ровный ход, 4 места.' },
      { type: 'sport', color: 0xffc21a, price: 18000, title: 'СПОРТКАР «НЕОН GT»', desc: 'Спорткар: быстрый разгон, цепкое рулевое.' },
      { type: 'suv', color: 0x2b3340, price: 14000, title: 'ВНЕДОРОЖНИК «МЕДВЕДЬ»', desc: 'Внедорожник: тяжёлый, уверенно давит препятствия.' },
      { type: 'moto', color: 0xff2d6b, price: 6500, title: 'МОТОЦИКЛ «ОСА»', desc: 'Мотоцикл: юркий, 44 м/с, проезжает между машинами.' },
    ];
    const cards = stock.map((c) => `<div class="n4-card"><h4>${c.title}</h4><p>${c.desc}</p><div class="n4-price">${fmt(c.price)} TC</div>
        <button class="n4-btn gold" data-car="${c.type}">Купить</button></div>`).join('');
    const html = `
      ${this.walletLine()}
      <div class="n4-grid">${cards}</div>
      <div class="n4-note">${name} — машина выезжает прямо к салону, ключи в замке.</div>`;
    this.openModal(name, html, (body) => {
      body.querySelectorAll('[data-car]').forEach((b) => b.addEventListener('click', () => {
        const item = stock.find((x) => x.type === b.dataset.car);
        if (!item) return;
        if (g.cash < item.price) { g.hud.notify(`Не хватает TC: нужно ${fmt(item.price)}`); return; }
        const base = poi || g.player.position;
        const n = (this._autoCount = (this._autoCount || 0) + 1);
        let sx = base.x + ((n % 3) - 1) * 3.2;
        let sz = base.z + 6.5 + Math.floor(n / 3) * 0.0;
        if (g.world.isWater(sx, sz)) { sx = base.x - 5; sz = base.z + 4; }
        if (g.world.isWater(sx, sz)) { g.hud.notify('Здесь негде припарковать машину'); return; }
        let car = null;
        try { car = new Car(g.scene, item.type, item.color, { x: sx, z: sz, heading: 0 }); } catch (e) { car = null; }
        if (!car) { g.hud.notify('Не удалось выкатить машину'); return; }
        g.cash -= item.price;
        car.driver = 'ai-parked';
        car.speed = 0;
        car.group.position.set(sx, g.world.groundHeight(sx, sz), sz);
        car.group.rotation.y = Math.PI / 2;
        g.traffic.push(car);
        g.audio.cash?.();
        g.hud.notify(`Куплено: ${item.title} за ${fmt(item.price)} TC! Машина у салона.`);
        this.openAutoSalon(name, poi);
      }));
    });
  }

  // ------------------------------------------------------------ benches & pet walkers

  _benchGeo() {
    if (this._bgeo) return this._bgeo;
    this._bgeo = mergeGeometries([
      boxG(2.3, 0.12, 0.62, 0, 0.56, 0, 0x9a6a3c),
      boxG(2.3, 0.14, 0.12, 0, 0.72, -0.34, 0x7a4e28),
      boxG(2.3, 0.52, 0.1, 0, 1.0, -0.36, 0x9a6a3c),
      boxG(2.3, 0.1, 0.1, 0, 1.28, -0.36, 0x7a4e28),
      boxG(0.14, 0.56, 0.6, -0.95, 0.28, 0, 0x2a2e34),
      boxG(0.14, 0.56, 0.6, 0.95, 0.28, 0, 0x2a2e34),
      boxG(0.12, 0.5, 0.5, -1.05, 0.92, -0.06, 0x2a2e34),
      boxG(0.12, 0.5, 0.5, 1.05, 0.92, -0.06, 0x2a2e34),
    ], false);
    return this._bgeo;
  }

  _addBench(x, z, rotY = 0, sitting = false) {
    const y = this.world.groundHeight(x, z);
    const mesh = new THREE.Mesh(this._benchGeo(), this.propMat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    this.scene.add(mesh);
    const bench = { mesh, x, z, y, rotY, destroyed: false, respawn: 0 };
    this.benches.push(bench);
    if (sitting) {
      // сидит лицом вперёд (спинка лавочки на -Z), ноги и руки вперёд по +Z
      const npc = new Character(this.scene, {
        x, z, jacket: 0x5a4a6a, pants: 0x2a2a30, skin: 0xd9a67c, hair: 0x3a2a1c,
      });
      const fx = Math.sin(rotY), fz = Math.cos(rotY);
      npc.position.set(x + fx * 0.08, y + 0.02, z + fz * 0.08);
      npc.group.rotation.y = rotY;
      npc.legL.rotation.x = 1.45; npc.legR.rotation.x = 1.45;
      npc.armL.rotation.x = 0.5; npc.armR.rotation.x = 0.5;
      npc.hp = 110; npc.maxHp = 110; npc.kind = 'bench'; npc.dead = false; npc.state = 'sit';
      npc._home = { x, z }; // не телепортировать при респавне толпы
      npc.update = function (dt) {
        if (this.dead) return;
        this.timer = (this.timer || 0) - dt;
        this.group.position.y = y + 0.02 + Math.sin((this.timer || 0) * 1.5) * 0.01;
        this.legL.rotation.x = 1.45; this.legR.rotation.x = 1.45;
        this.armL.rotation.x = 0.5; this.armR.rotation.x = 0.5;
      };
      bench.sitter = npc;
      if (this.game && this.game.peds) this.game.peds.push(npc);
    }
    return bench;
  }

  _buildBenches() {
    const half = 405, pitch = 90, block = 70;
    const rng = mulberry32(3131);
    let sitters = 3;
    const spots = [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6], [4, 1], [1, 4], [7, 4], [4, 7], [3, 3], [5, 5], [1, 7]];
    for (const [i, j] of spots) {
      const bx = -half + pitch * (i + 0.5);
      const bz = -half + pitch * (j + 0.5);
      const side = rng() > 0.5 ? 1 : -1;
      const x = bx + side * (block / 2 - 2.6);
      const z = bz + (rng() - 0.5) * 36;
      this._addBench(x, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, sitters-- > 0);
    }
    // Хадымово и Косульск
    const extra = [
      [-688.5, -660, Math.PI / 2], [-688.5, -735, Math.PI / 2], [-711.5, -665, -Math.PI / 2], [-711.5, -740, -Math.PI / 2],
      [688.5, -675, Math.PI / 2], [688.5, -760, Math.PI / 2], [711.5, -680, -Math.PI / 2], [711.5, -765, -Math.PI / 2],
    ];
    for (const [x, z, r] of extra) this._addBench(x, z, r, false);
  }

  _buildPetWalkers() {
    const half = 405, pitch = 90;
    const blocks = [[1, 1], [4, 3], [7, 5], [3, 6], [6, 7]];
    const looks = [
      [0x6a2a3a, 0x1c2028, 0x8a5a34], [0x2a4a6a, 0x22262e, 0xe8e0d0],
      [0x3a5a34, 0x2a2a30, 0x5a5a5a], [0x5a4a2a, 0x33302a, 0xc79a5a], [0x4a2a6a, 0x1c2028, 0x2a2e34],
    ];
    for (let k = 0; k < blocks.length; k++) {
      const [i, j] = blocks[k];
      const cx = -half + pitch * (i + 0.5), cz = -half + pitch * (j + 0.5);
      const look = looks[k];
      this._makeWalker(cx, cz, 30.5, look[0], look[1], look[2], k * 1.3);
    }
    this._makeWalker(-700, -700, 52, 0x7a3a2a, 0x22262e, 0xb07a4a, 0.5);
    this._makeWalker(-735, -685, 34, 0x2a4a5a, 0x1c2028, 0xe8e0d0, 2.2);
    this._makeWalker(700, -720, 56, 0x5a3a6a, 0x2a2a30, 0x8a5a34, 1.1);
    this._makeWalker(745, -700, 36, 0x3a5a34, 0x22262e, 0x5a5a5a, 3.0);
  }

  _dogGeo(color) {
    return mergeGeometries([
      boxG(0.52, 0.26, 0.24, 0, 0.36, 0, color),
      boxG(0.2, 0.2, 0.2, 0, 0.5, 0.22, color),
      boxG(0.12, 0.1, 0.14, 0, 0.45, 0.34, 0x2a221c),
      boxG(0.07, 0.13, 0.05, -0.09, 0.62, 0.2, 0x2a221c),
      boxG(0.07, 0.13, 0.05, 0.09, 0.62, 0.2, 0x2a221c),
      boxG(0.06, 0.06, 0.28, 0, 0.5, -0.24, color),
      boxG(0.1, 0.22, 0.1, -0.17, 0.14, 0.18, color),
      boxG(0.1, 0.22, 0.1, 0.17, 0.14, 0.18, color),
      boxG(0.1, 0.22, 0.1, -0.17, 0.14, -0.18, color),
      boxG(0.1, 0.22, 0.1, 0.17, 0.14, -0.18, color),
      boxG(0.07, 0.07, 0.07, 0, 0.4, 0.42, 0x16121a),
    ], false);
  }

  _makeWalker(cx, cz, r, jacket, pants, dogColor, startT = 0) {
    const g = this.game;
    const corners = [[cx + r, cz + r], [cx - r, cz + r], [cx - r, cz - r], [cx + r, cz - r]];
    const ci = Math.floor(startT) % 4;
    const sx = corners[ci][0], sz = corners[ci][1];
    const ped = new Ped(this.scene, this.world, this.rng, { kind: 'walker', x: sx, z: sz, jacket, pants });
    ped._home = true;
    ped.position.set(sx, this.world.groundHeight(sx, sz), sz);
    const dog = new THREE.Mesh(this._dogGeo(dogColor), this.propMat);
    dog.castShadow = true;
    dog.position.set(sx + 1.2, this.world.groundHeight(sx, sz), sz + 0.4);
    this.scene.add(dog);
    const w = { ped, dog, corners, ci: (ci + 1) % 4, speed: 1.45, dogX: sx + 1.2, dogZ: sz + 0.4, dogT: 0, dead: false, t: startT };
    ped.update = (dt, world, danger) => this._updateWalker(w, dt, world, danger);
    g.peds.push(ped);
    this.petWalkers.push(w);
    return w;
  }

  _updateWalker(w, dt, world, danger) {
    const ped = w.ped;
    w.t += dt;
    const dog = w.dog;
    if (ped.dead) {
      if (!w.dead) { w.dead = true; w.dogT = 3.5; }
      w.dogT -= dt;
      const away = new THREE.Vector3(dog.position.x - ped.position.x, 0, dog.position.z - ped.position.z);
      if (away.lengthSq() < 0.01) away.set(1, 0, 0);
      away.normalize();
      dog.position.x += away.x * 5 * dt; dog.position.z += away.z * 5 * dt;
      dog.position.y = world.groundHeight(dog.position.x, dog.position.z) + Math.abs(Math.sin(w.t * 16)) * 0.08;
      dog.rotation.y = Math.atan2(away.x, away.z);
      if (w.dogT <= 0) dog.visible = false;
      return;
    }
    let tx, tz, spd;
    if (danger) {
      const dx = ped.position.x - danger.x, dz = ped.position.z - danger.z;
      const d = Math.hypot(dx, dz) || 1;
      tx = ped.position.x + (dx / d) * 10; tz = ped.position.z + (dz / d) * 10; spd = 4.6;
    } else {
      const c = w.corners[w.ci];
      tx = c[0]; tz = c[1]; spd = w.speed;
      if (Math.hypot(tx - ped.position.x, tz - ped.position.z) < 1.3) w.ci = (w.ci + 1) % 4;
    }
    const dx = tx - ped.position.x, dz = tz - ped.position.z;
    const d = Math.hypot(dx, dz) || 1;
    const nx = ped.position.x + (dx / d) * spd * dt, nz = ped.position.z + (dz / d) * spd * dt;
    const px = ped.position.x, pz = ped.position.z;
    ped.position.x = nx; ped.position.z = nz;
    if (world.isWater(ped.position.x, ped.position.z)) { ped.position.x = px; ped.position.z = pz; }
    if (world.colliders) resolveCircle(ped.position, 0.4, world.colliders, ped.position.y + 0.4);
    ped.heading = Math.atan2(dx, dz);
    ped.group.rotation.y = ped.heading;
    ped.updateAnimation(dt, spd);
    ped.position.y = world.groundHeight(ped.position.x, ped.position.z);
    // собачка бежит следом
    const bx = ped.position.x - Math.sin(ped.heading) * 1.35 + Math.cos(ped.heading) * 0.55;
    const bz = ped.position.z - Math.cos(ped.heading) * 1.35 - Math.sin(ped.heading) * 0.55;
    const k = Math.min(dt * 8, 1);
    dog.position.x += (bx - dog.position.x) * k;
    dog.position.z += (bz - dog.position.z) * k;
    dog.position.y = world.groundHeight(dog.position.x, dog.position.z) + Math.abs(Math.sin(w.t * 12)) * 0.05;
    dog.rotation.y = Math.atan2(ped.position.x - dog.position.x, ped.position.z - dog.position.z) || ped.heading;
  }

  // ------------------------------------------------------------ traffic lights

  _buildTrafficLights() {
    const half = 405, pitch = 90;
    const pos = [];
    const grid = [[2, 4], [4, 2], [4, 6], [6, 4], [2, 7], [7, 2], [6, 7], [7, 6]];
    for (let k = 0; k < grid.length; k++) {
      const [i, j] = grid[k];
      pos.push({ x: -half + pitch * i + 10.5, z: -half + pitch * j + 10.5, axis: k % 2 ? 'EW' : 'NS' });
    }
    const corners = [[10.5, 10.5], [-10.5, 10.5], [-10.5, -10.5], [10.5, -10.5]];
    for (let k = 0; k < 4; k++) pos.push({ x: -700 + corners[k][0], z: -700 + corners[k][1], axis: k % 2 ? 'EW' : 'NS' });
    for (let k = 0; k < 4; k++) pos.push({ x: 700 + corners[k][0], z: -720 + corners[k][1], axis: k % 2 ? 'EW' : 'NS' });

    const poleGeo = mergeGeometries([
      cylG(0.1, 0.14, 5.5, 8, 0, 2.75, 0, 0x2a2e34),
      cylG(0.3, 0.34, 0.35, 8, 0, 0.18, 0, 0x3a3f46),
      boxG(0.12, 0.12, 0.9, 0, 5.45, 0.35, 0x2a2e34),
      boxG(0.62, 1.75, 0.5, 0, 5.3, 0.85, 0x1c1f24),
      boxG(0.7, 0.12, 0.62, 0, 6.25, 0.85, 0x2a2e34),
    ], false);
    const bulbGeo = new THREE.SphereGeometry(0.17, 8, 6);
    this.tlMats = {
      redOn: new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }),
      redOff: new THREE.MeshBasicMaterial({ color: 0x3a0d0d }),
      yelOn: new THREE.MeshBasicMaterial({ color: 0xffd23a, toneMapped: false }),
      yelOff: new THREE.MeshBasicMaterial({ color: 0x3a2f0d }),
      grnOn: new THREE.MeshBasicMaterial({ color: 0x2aff6a, toneMapped: false }),
      grnOff: new THREE.MeshBasicMaterial({ color: 0x0d3a1c }),
    };
    for (const p of pos) {
      const y = this.world.groundHeight(p.x, p.z);
      const grp = new THREE.Group();
      grp.position.set(p.x, y, p.z);
      const pole = new THREE.Mesh(poleGeo, this.propMat);
      pole.castShadow = true;
      grp.add(pole);
      const bulbs = [];
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(bulbGeo, this.tlMats.redOff);
        b.position.set(0, 5.95 - k * 0.5, 1.13);
        grp.add(b);
        bulbs.push(b);
      }
      this.scene.add(grp);
      this.trafficLights.push({ group: grp, bulbs, x: p.x, y, z: p.z, axis: p.axis, destroyed: false, respawn: 0, burn: 0 });
    }
  }

  _updateTrafficLights(dt) {
    const t = this.tlT % 16;
    let ns, ew;
    if (t < 6.5) { ns = 2; ew = 0; }
    else if (t < 8) { ns = 1; ew = 0; }
    else if (t < 14.5) { ns = 0; ew = 2; }
    else { ns = 0; ew = 1; }
    const M = this.tlMats;
    this.world._tlState = { ns, ew, t };
    this.world._tls = this.trafficLights;
    for (const l of this.trafficLights) {
      if (l.destroyed) {
        l.respawn -= dt;
        if (l.respawn <= 0) { l.destroyed = false; l.group.visible = true; l.burn = 0; l.group.rotation.z = 0; }
        continue;
      }
      const st = l.axis === 'NS' ? ns : ew;
      l.bulbs[0].material = st === 0 ? M.redOn : M.redOff;
      l.bulbs[1].material = st === 1 ? M.yelOn : M.yelOff;
      l.bulbs[2].material = st === 2 ? M.grnOn : M.grnOff;
    }
  }

  _destroyTrafficLight(l, silent = false) {
    if (!l || l.destroyed) return;
    l.destroyed = true;
    l.respawn = 45;
    l.group.visible = false;
    for (let i = 0; i < 6; i++) {
      this.addDebris(new THREE.Vector3(l.x, l.y + 4.5, l.z), i % 3 === 0 ? 0x2a2e34 : i % 3 === 1 ? 0xffd23a : 0x3a3f46, 0.28, new THREE.Vector3(rnd(-4, 4), rnd(2, 7), rnd(-4, 4)), 3.5);
    }
    const g = this.game;
    g.spawnExplosion(new THREE.Vector3(l.x, l.y + 5, l.z), 2.2, 0, false);
    if (!silent) g.audio.hit?.();
  }

  // ------------------------------------------------------------ road construction crews

  _buildRoadCrews() {
    const spots = [
      { x: 45, z: -95 }, { x: -45, z: 140 }, { x: 135, z: -180 },
      { x: -700, z: -598 }, { x: -700, z: -790 },
      { x: 700, z: -682 }, { x: 700, z: -800 },
    ];
    const coneGeo = mergeGeometries([
      cylG(0.03, 0.22, 0.6, 8, 0, 0.3, 0, 0xff7a1e),
      boxG(0.5, 0.05, 0.5, 0, 0.03, 0, 0xff7a1e),
      cylG(0.13, 0.16, 0.12, 8, 0, 0.36, 0, 0xf2f2f2),
    ], false);
    const signGeo = mergeGeometries([
      boxG(0.1, 1.5, 0.1, -0.7, 0.75, 0, 0x8a9098),
      boxG(0.1, 1.5, 0.1, 0.7, 0.75, 0, 0x8a9098),
      boxG(1.9, 1.0, 0.09, 0, 1.75, 0, 0xffc42a),
      boxG(1.6, 0.22, 0.11, 0, 1.9, 0, 0x1a1c22),
      boxG(0.35, 0.35, 0.11, 0, 1.6, 0, 0x1a1c22),
    ], false);
    const crackGeo = new THREE.BoxGeometry(2.4, 0.05, 0.18);
    this.crackMat = new THREE.MeshBasicMaterial({ color: 0x0a0b0d });
    for (let ci = 0; ci < 3; ci++) {
      const crew = {
        spotIdx: ci, spots, state: 'work', t: 0, workTime: 24, respawn: 0,
        workers: [], cracks: [], props: [], patch: null, crackMat: null,
      };
      // заплатка-асфальт
      const pm = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.95 });
      const patch = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.07, 12), pm);
      patch.receiveShadow = true;
      this.scene.add(patch);
      crew.patch = patch;
      for (let k = 0; k < 7; k++) {
        const cr = new THREE.Mesh(crackGeo, this.crackMat);
        cr.rotation.y = rnd(-0.9, 0.9);
        this.scene.add(cr);
        crew.cracks.push(cr);
      }
      const props = new THREE.Group();
      for (const [ox, oz] of [[-4.4, -6.2], [0, -6.4], [4.4, -6.2], [-4.4, 6.2], [0, 6.4], [4.4, 6.2]]) {
        const cone = new THREE.Mesh(coneGeo, this.propMat);
        cone.position.set(ox, 0, oz);
        props.add(cone);
      }
      const sign = new THREE.Mesh(signGeo, this.propMat);
      sign.position.set(0, 0, 8.2);
      props.add(sign);
      this.scene.add(props);
      crew.props = [props];
      for (let k = 0; k < 3; k++) {
        const w = new Character(this.scene, {
          x: 0, z: 0, jacket: 0xff7a1e, pants: 0x2a3442, skin: [0xd9a67c, 0xb87c54, 0xe6bb92][k], hair: 0x1a1410,
        });
        const hat = new THREE.Mesh(mergeGeometries([
          boxG(0.32, 0.14, 0.32, 0, 1.79, 0, 0xffd23a),
          boxG(0.44, 0.045, 0.44, 0, 1.73, 0.04, 0xffd23a),
        ], false), this.propMat);
        w.group.add(hat);
        w._n4hat = hat;
        crew.workers.push(w);
      }
      this.roadCrews.push(crew);
      this._placeRoadCrew(crew, ci);
    }
  }

  _placeRoadCrew(crew, spotIdx) {
    const s = crew.spots[spotIdx];
    crew.spotIdx = spotIdx;
    const y = this.world.groundHeight(s.x, s.z);
    crew.x = s.x; crew.z = s.z; crew.y = y;
    crew.patch.position.set(s.x, y + 0.045, s.z);
    crew.patch.material.color.setHex(0x2b2f36);
    crew.props[0].position.set(s.x, y, s.z);
    const rng = mulberry32(700 + spotIdx * 13);
    crew.cracks.forEach((cr, k) => {
      cr.position.set(s.x + (rng() - 0.5) * 6, y + 0.09, s.z - 5 + rng() * 10);
      cr.scale.set(0.6 + rng() * 0.6, 1, 0.6 + rng() * 0.7);
      cr.visible = true;
    });
    const offs = [[-3.4, -2.2, 0.9], [0.2, 3.4, -0.6], [3.6, -1.6, -1.9]];
    crew.workers.forEach((w, k) => {
      w.group.visible = true;
      w.position.set(s.x + offs[k][0], y, s.z + offs[k][1]);
      w.group.rotation.y = offs[k][2];
      w._walkDir = k % 2 ? 1 : -1;
    });
    crew.state = 'work'; crew.t = 0;
  }

  _updateRoadCrews(dt) {
    const g = this.game;
    for (const crew of this.roadCrews) {
      if (crew.state === 'work') {
        crew.t += dt;
        const k = Math.min(crew.t / crew.workTime, 1);
        crew.workers.forEach((w, wi) => {
          const t = this.t * 6 + wi * 2.1;
          w.armR.rotation.x = -1.15 + Math.sin(t) * 0.85;
          w.armL.rotation.x = -0.55 + Math.sin(t + 1.4) * 0.25;
          w.legL.rotation.x = Math.sin(t * 0.5) * 0.12;
          w.legR.rotation.x = -Math.sin(t * 0.5) * 0.12;
          w.position.y = crew.y + Math.abs(Math.sin(t * 0.7)) * 0.03;
        });
        crew.cracks.forEach((cr, i) => {
          const lim = 0.12 + (i / crew.cracks.length) * 0.82;
          cr.visible = k < lim;
          if (cr.visible) cr.scale.x = Math.max(0.08, 1 - k * 0.55);
        });
        if (k >= 1) {
          crew.state = 'leave'; crew.t = 0;
          crew.patch.material.color.setHex(0x404652);
          crew.cracks.forEach((cr) => { cr.visible = false; });
          if (g.player.position.distanceTo(new THREE.Vector3(crew.x, 0, crew.z)) < 90) {
            g.hud.notify('Дорожная бригада: ремонт дороги завершён!');
          }
        }
      } else if (crew.state === 'leave') {
        crew.t += dt;
        crew.workers.forEach((w) => {
          w.position.x += w._walkDir * 2.6 * dt;
          w.position.y = this.world.groundHeight(w.position.x, w.position.z);
          w.group.rotation.y = w._walkDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          w.updateAnimation(dt, 2.6);
        });
        crew.props[0].visible = false;
        crew.patch.visible = false;
        if (crew.t > 9) {
          crew.state = 'wait'; crew.respawn = 48;
          crew.workers.forEach((w) => { w.group.visible = false; });
        }
      } else if (crew.state === 'wait') {
        crew.respawn -= dt;
        if (crew.respawn <= 0) {
          const next = (crew.spotIdx + 3) % crew.spots.length;
          crew.patch.visible = true;
          crew.props[0].visible = true;
          this._placeRoadCrew(crew, next);
        }
      }
    }
  }

  // ------------------------------------------------------------ village props (приколы)

  _villagePropGeos(type, x, y, z) {
    const out = [];
    if (type === 'samovar') {
      out.push(cylG(0.7, 0.9, 1.6, 12, x, y + 1.1, z, 0xd9b23a));
      out.push(cylG(0.5, 0.7, 0.5, 12, x, y + 2.1, z, 0xe8c84a));
      out.push(sphG(0.32, 8, 6, x, y + 2.55, z, 0xffd24a));
      out.push(boxG(0.16, 0.7, 0.16, x + 0.95, y + 1.5, z, 0xd9b23a));
      out.push(cylG(0.08, 0.08, 0.8, 6, x - 0.9, y + 1.3, z, 0x8a6a20));
      out.push(cylG(0.6, 0.6, 0.15, 10, x, y + 0.3, z, 0x5a4632));
    } else if (type === 'balalaika') {
      out.push(boxG(0.9, 0.06, 1.2, x, y + 1.2, z, 0xc28a3a));
      out.push(cylG(0.14, 0.22, 2.2, 6, x + 0.1, y + 1.2, z + 0.9, 0x8a5a2a));
      out.push(boxG(0.5, 0.08, 0.5, x + 1.4, y + 0.25, z, 0x6a4a2a));
    } else if (type === 'accordion') {
      out.push(boxG(1.1, 0.7, 0.5, x, y + 1.3, z, 0xc8322a));
      out.push(boxG(0.18, 0.76, 0.54, x - 0.62, y + 1.3, z, 0xf2e6c8));
      out.push(boxG(0.18, 0.76, 0.54, x + 0.62, y + 1.3, z, 0xf2e6c8));
      out.push(boxG(0.3, 0.3, 0.3, x - 0.15, y + 1.3, z + 0.32, 0x22262b));
      out.push(boxG(0.3, 0.3, 0.3, x + 0.15, y + 1.3, z + 0.32, 0x22262b));
    } else if (type === 'scarecrow') {
      out.push(cylG(0.09, 0.11, 2.6, 6, x, y + 1.3, z, 0x6a4a2a));
      out.push(boxG(1.9, 0.12, 0.12, x, y + 1.95, z, 0x6a4a2a));
      out.push(boxG(0.9, 1.0, 0.3, x, y + 1.75, z, 0x8a3a2a));
      out.push(sphG(0.3, 8, 6, x, y + 2.5, z, 0xd9b27a));
      out.push(cylG(0.5, 0.05, 0.55, 8, x, y + 2.85, z, 0x4a3a26));
      out.push(boxG(0.5, 0.12, 0.1, x, y + 1.2, z, 0xd9b27a));
    } else if (type === 'banya') {
      out.push(boxG(5.5, 3.0, 4.2, x, y + 1.5, z, 0x8a5a3a));
      out.push(boxG(5.9, 0.35, 4.6, x, y + 3.15, z, 0x5a3a26));
      out.push(cylG(0.35, 0.35, 2.2, 8, x + 1.6, y + 4.2, z - 0.8, 0x5a4632));
      out.push(boxG(1.1, 2.0, 0.14, x - 1.2, y + 1.0, z + 2.12, 0x4a3020));
      out.push(boxG(0.9, 0.7, 0.14, x + 1.2, y + 1.8, z + 2.12, 0x9fd8ff));
    } else if (type === 'coop') {
      out.push(boxG(3.2, 1.8, 2.4, x, y + 0.9, z, 0xa06a3a));
      out.push(boxG(3.6, 0.3, 2.8, x, y + 1.95, z, 0x7a3a2a));
      out.push(boxG(0.9, 1.1, 0.12, x, y + 0.7, z + 1.24, 0x3a2618));
      out.push(boxG(0.5, 0.5, 0.5, x + 2.0, y + 0.25, z, 0xe8d8a0));
    } else if (type === 'ufo') {
      out.push(cylG(2.2, 2.8, 0.55, 16, x, y + 0.75, z, 0x8a9098));
      out.push(sphG(1.2, 10, 8, x, y + 1.05, z, 0x9fd8ff, 0.55));
      out.push(cylG(0.4, 0.5, 0.3, 8, x, y + 0.35, z, 0x3a3f46));
    } else if (type === 'turnip') {
      out.push(sphG(1.15, 10, 8, x, y + 1.0, z, 0xe8d8f0, 0.9));
      out.push(cylG(0.08, 0.14, 0.9, 6, x, y + 2.1, z, 0x5a9a3a));
      out.push(sphG(0.4, 6, 5, x - 0.5, y + 2.2, z, 0x4a8a2a, 0.5));
      out.push(sphG(0.4, 6, 5, x + 0.5, y + 2.25, z, 0x4a8a2a, 0.5));
    } else if (type === 'bear') {
      out.push(sphG(1.2, 12, 10, x, y + 1.7, z, 0x6a4a2a, 1.15));
      out.push(sphG(0.72, 10, 8, x, y + 3.15, z + 0.2, 0x6a4a2a));
      out.push(sphG(0.26, 8, 6, x - 0.45, y + 3.7, z + 0.1, 0x6a4a2a));
      out.push(sphG(0.26, 8, 6, x + 0.45, y + 3.7, z + 0.1, 0x6a4a2a));
      out.push(sphG(0.3, 8, 6, x, y + 3.05, z + 0.78, 0xb08a5a));
      out.push(cylG(0.34, 0.4, 1.1, 8, x - 0.75, y + 0.55, z, 0x6a4a2a));
      out.push(cylG(0.34, 0.4, 1.1, 8, x + 0.75, y + 0.55, z, 0x6a4a2a));
      out.push(boxG(1.2, 0.5, 1.2, x, y + 0.25, z, 0x8a9098));
    } else if (type === 'potato') {
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05;
        out.push(sphG(0.42, 8, 6, x + Math.cos(a) * 0.9, y + 0.35 + (k % 2) * 0.42, z + Math.sin(a) * 0.9, 0xc2a26a, 0.8));
      }
    } else if (type === 'well') {
      out.push(cylG(1.2, 1.3, 1.1, 12, x, y + 0.55, z, 0x8a8f96));
      out.push(cylG(1.0, 1.0, 0.2, 12, x, y + 1.05, z, 0x2a4a6a));
      out.push(cylG(0.1, 0.1, 2.4, 6, x - 1.0, y + 1.8, z, 0x6a4a2a));
      out.push(cylG(0.1, 0.1, 2.4, 6, x + 1.0, y + 1.8, z, 0x6a4a2a));
      out.push(boxG(2.8, 0.16, 1.9, x, y + 3.1, z, 0x7a3a2a));
    } else if (type === 'matryoshka') {
      for (let k = 0; k < 3; k++) {
        const s = 1.1 - k * 0.3;
        out.push(sphG(0.55 * s, 10, 8, x + k * 1.2 - 1.2, y + 0.6 * s, z, [0xe8453c, 0x2a6cd8, 0xf2b23a][k], 1.35));
        out.push(sphG(0.32 * s, 8, 6, x + k * 1.2 - 1.2, y + 1.15 * s, z, 0xf2d8b8));
      }
    }
    return out;
  }

  _buildVillageProps() {
    const villages = [];
    const seen = new Set();
    for (const s of (this.world.settlements || [])) {
      if (s && s.id && !seen.has(s.id)) { seen.add(s.id); villages.push(s); }
    }
    for (const id of ['pupkino', 'lyapikovo', 'podmyshkino']) {
      if (!seen.has(id)) {
        const p = this.world.pois && this.world.pois[id];
        if (p) { seen.add(id); villages.push({ id, x: p.x, z: p.z, w: 70, d: 70 }); }
      }
    }
    const types = ['samovar', 'balalaika', 'accordion', 'scarecrow', 'banya', 'coop', 'ufo', 'turnip', 'bear', 'potato', 'well', 'matryoshka'];
    const geos = [];
    for (const v of villages) {
      const rng = mulberry32(1000 + (v.id || 'v').length * 77 + Math.floor(v.x));
      const R = Math.min(52, Math.max(28, Math.min(v.w || 60, v.d || 60) * 0.36));
      for (let k = 0; k < types.length; k++) {
        const a = (k / types.length) * TAU + rng() * 0.25;
        const rr = R + (rng() - 0.5) * 16;
        let x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr;
        if (this.world.isWater(x, z)) { x = v.x + Math.cos(a) * rr * 0.5; z = v.z + Math.sin(a) * rr * 0.5; }
        const y = this.world.groundHeight(x, z);
        geos.push(...this._villagePropGeos(types[k], x, y, z));
      }
    }
    if (geos.length) {
      const m = new THREE.Mesh(mergeGeometries(geos, false), this.propMat);
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  // ------------------------------------------------------------ Mars: Силово Медведово, чубзики, капсула времени

  capsulePos() {
    return new THREE.Vector3(0, MARS_Y + 1.2, MARS_Z - 250 + 18);
  }

  _buildMarsExtras() {
    const sp = this.game.special;
    if (!sp || !sp.marsGroup) return;
    this.marsG = sp.marsGroup;

    // ---- СИЛОВО МЕДВЕДОВО: дальний форпост на Марсе (локальные координаты группы Марса)
    const SG = new THREE.Group();
    SG.position.set(0, 0, -250);
    this.marsG.add(SG);
    this.silovoGroup = SG;
    const geos = [];
    const glow = [];
    const boxR = (w, h, d, x, y, z, rotY, color) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.rotateY(rotY); g.translate(x, y, z);
      return tint(g, color);
    };
    geos.push(cylG(34, 36, 0.9, 28, 0, 0.45, 0, 0x4a4038));
    geos.push(cylG(27, 27, 0.14, 28, 0, 0.95, 0, 0x6a5a4a));
    // стены с воротами (проём в сторону +Z)
    for (let k = 0; k < 12; k++) {
      if (k === 3) continue;
      const a = (k / 12) * TAU;
      const wx = Math.cos(a) * 30, wz = Math.sin(a) * 30;
      geos.push(boxR(15.6, 3.6, 1.8, wx, 2.6, wz, -a + Math.PI / 2, 0x5a4a3c));
      geos.push(boxR(15.8, 0.5, 2.2, wx, 4.55, wz, -a + Math.PI / 2, 0x7a2a22));
      // зубцы
      for (let m = -2; m <= 2; m++) {
        const ox = Math.cos(a) * 30 - Math.sin(a) * m * 3, oz = Math.sin(a) * 30 + Math.cos(a) * m * 3;
        geos.push(boxR(1.5, 0.9, 1.8, ox, 5.2, oz, -a + Math.PI / 2, 0x6a3a2e));
      }
    }
    // башни по углам
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      const tx = Math.cos(a) * 30, tz = Math.sin(a) * 30;
      geos.push(cylG(2.6, 3.0, 9.5, 10, tx, 5.2, tz, 0x5a4a3c));
      geos.push(cylG(3.3, 3.3, 0.7, 10, tx, 10.2, tz, 0x7a2a22));
      geos.push(cylG(0.15, 3.4, 2.6, 10, tx, 11.8, tz, 0x8a2a22));
      glow.push(sphG(0.4, 6, 5, tx, 8.8, tz, 0xffd24a));
    }
    // главная цитадель
    geos.push(boxG(17, 11.5, 12, 0, 6.7, -8, 0x5a4a3a));
    geos.push(boxG(19, 1.1, 14, 0, 12.9, -8, 0x3a2e26));
    for (let m = -3; m <= 3; m++) geos.push(boxG(1.6, 1.2, 1.2, m * 2.6, 13.9, -1.6, 0x4a3a2e));
    geos.push(boxG(3.4, 5.2, 0.4, 0, 3.6, -1.85, 0x2a1c12));
    geos.push(boxG(4.2, 0.5, 0.5, 0, 6.4, -1.8, 0xffd24a));
    for (const wx of [-5.2, 5.2]) for (const wy of [8.6, 5.6]) glow.push(boxG(1.4, 1.7, 0.2, wx, wy, -1.92, 0xffc44a));
    // медведь-исполин на постаменте
    geos.push(boxG(5.4, 1.8, 4.4, 0, 1.9, 10, 0x8a9098));
    geos.push(boxG(6.0, 0.4, 5.0, 0, 2.9, 10, 0xffd24a));
    geos.push(sphG(2.2, 14, 10, 0, 5.6, 9.8, 0xc8962a, 1.2));
    geos.push(sphG(1.35, 12, 9, 0, 8.7, 10.5, 0xc8962a));
    geos.push(sphG(0.5, 8, 6, -0.85, 9.75, 10.3, 0xc8962a));
    geos.push(sphG(0.5, 8, 6, 0.85, 9.75, 10.3, 0xc8962a));
    geos.push(sphG(0.58, 8, 6, 0, 8.55, 11.6, 0xe8b84a));
    geos.push(sphG(0.2, 6, 5, 0, 8.65, 12.1, 0x1a1410));
    geos.push(cylG(0.72, 0.82, 2.8, 10, -1.5, 3.9, 10.6, 0xc8962a));
    geos.push(cylG(0.72, 0.82, 2.8, 10, 1.5, 3.9, 10.6, 0xc8962a));
    geos.push(sphG(0.8, 8, 6, -1.5, 3.0, 11.2, 0xc8962a));
    geos.push(sphG(0.8, 8, 6, 1.5, 3.0, 11.2, 0xc8962a));
    // пьедестал капсулы времени
    geos.push(cylG(2.6, 3.0, 0.9, 14, 0, 0.9, 18, 0x5a6068));
    geos.push(cylG(2.0, 2.2, 0.3, 14, 0, 1.45, 18, 0xffd24a));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      glow.push(sphG(0.22, 6, 5, Math.cos(a) * 2.3, 1.7, 18 + Math.sin(a) * 2.3, 0x8fe8ff));
    }
    const sgMesh = new THREE.Mesh(mergeGeometries(geos, false), this.propMat);
    sgMesh.castShadow = true; sgMesh.receiveShadow = true;
    SG.add(sgMesh);
    SG.add(new THREE.Mesh(mergeGeometries(glow, false), this.glowMat));

    // капсула времени
    const cap = new THREE.Group();
    cap.position.set(0, 2.6, 18);
    const capBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.05, 2.4, 16),
      new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffa600, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.8 })
    );
    cap.add(capBody);
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 16, 10, 0, TAU, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x9fe8ff, emissive: 0x4ab8ff, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.72 })
    );
    capDome.position.y = 1.2;
    cap.add(capDome);
    const capRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.09, 6, 20), new THREE.MeshBasicMaterial({ color: 0x8fe8ff, toneMapped: false }));
    capRing.rotation.x = Math.PI / 2;
    cap.add(capRing);
    SG.add(cap);
    this.capsuleMesh = cap;
    const sign = makeLabel('СИЛОВО МЕДВЕДОВО', '#ffe08a', 'rgba(20,10,6,.86)');
    sign.position.set(0, 17.5, -8);
    sign.scale.set(20, 4, 1);
    SG.add(sign);

    // коллайдеры форпоста (локальные → мировые)
    const wx0 = 0, wz0 = MARS_Z - 250;
    const mc = this.game.special.marsColliders;
    if (mc) {
      mc.push({ minX: wx0 - 8.5, maxX: wx0 + 8.5, minZ: wz0 - 14, maxZ: wz0 - 2, top: MARS_Y + 12.9, minY: MARS_Y });
      mc.push({ minX: wx0 - 2.7, maxX: wx0 + 2.7, minZ: wz0 + 7.8, maxZ: wz0 + 12.2, top: MARS_Y + 10, minY: MARS_Y });
      mc.push({ minX: wx0 - 2.6, maxX: wx0 + 2.6, minZ: wz0 + 16, maxZ: wz0 + 20, top: MARS_Y + 1.5, minY: MARS_Y });
      // коллайдеры уже скопированы в world.colliders до создания Neon4 — пушим напрямую
      for (let i = mc.length - 3; i < mc.length; i++) this.world.colliders.push(mc[i]);
    }

    // ---- чубзики-ключи: злые летающие ключи с крыльями
    this._buildChubziks();
  }

  _buildChubziks() {
    const g = this.game;
    // один золотой ключ с лицом (как на фото): круглая головка, глазки, нос, губы, стержень и три зубца
    const face = [
      sphG(0.36, 16, 12, 0, 1.12, 0, 0xd9a441),
      sphG(0.075, 8, 6, -0.13, 1.19, 0.29, 0x2a1a10),
      sphG(0.075, 8, 6, 0.13, 1.19, 0.29, 0x2a1a10),
      sphG(0.028, 6, 5, -0.13, 1.2, 0.35, 0xffffff),
      sphG(0.028, 6, 5, 0.13, 1.2, 0.35, 0xffffff),
      boxG(0.06, 0.2, 0.1, 0, 1.06, 0.36, 0xb98a32),
      boxG(0.26, 0.055, 0.08, 0, 0.92, 0.34, 0x5a2a24),
      boxG(0.2, 0.03, 0.08, 0, 0.965, 0.37, 0xe8d8c0),
      cylG(0.075, 0.075, 0.16, 10, 0, 1.5, 0, 0xd9a441),
      boxG(0.13, 1.0, 0.13, 0, 0.44, 0, 0xc99936),
      boxG(0.17, 0.14, 0.13, 0.08, 0.06, 0, 0xd9a441),
      boxG(0.17, 0.14, 0.13, 0.08, -0.16, 0, 0xd9a441),
      boxG(0.17, 0.14, 0.13, 0.08, -0.38, 0, 0xd9a441),
    ];
    const keyGeo = mergeGeometries(face, false);
    this.shardGeo = new THREE.TorusGeometry(0.3, 0.11, 6, 10);
    this.shardMat = new THREE.MeshStandardMaterial({ color: 0xc8d0da, emissive: 0x4a8aff, emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.8 });
    const rng = mulberry32(8080);
    for (let i = 0; i < 20; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(keyGeo, this.propMat);
      grp.add(body);
      const a = rng() * TAU, rr = 30 + rng() * 150;
      const hx = Math.cos(a) * rr, hz = MARS_Z + Math.sin(a) * rr;
      grp.position.set(hx, MARS_Y + 0.8, hz);
      grp.visible = false;
      this.scene.add(grp);
      const c = {
        group: grp, hp: 70, maxHp: 70, dead: false, kind: 'chubzik', _home: true,
        t: rng() * 10, phase: rng() * TAU, hitCd: 0, retreat: 0, fast: rng() * 2.5,
        vy: 0, wingL: null, wingR: null, home: new THREE.Vector3(hx, MARS_Y, hz), _gone: false,
        detachHead: () => false,
      };
      Object.defineProperty(c, 'position', { get() { return grp.position; } });
      c.update = (dt) => this._updateChubzik(c, dt);
      this.chubziks.push(c);
      g.peds.push(c);
    }
  }

  _updateChubzik(c, dt) {
    const g = this.game, sp = g.special;
    if (!sp || !sp.onMars || this.past.phase !== 'idle' || c.dead) { c.group.visible = false; return; }
    c.group.visible = true;
    c.t += dt;
    c.hitCd = Math.max(0, c.hitCd - dt);
    const p = g.player.position;
    const dx = p.x - c.group.position.x, dz = p.z - c.group.position.z;
    const dist = Math.hypot(dx, dz);
    const canChase = !sp.cinematic && !this.modalOpen;
    let tx = c.home.x + Math.cos(c.t * 0.55 + c.phase) * 12;
    let tz = c.home.z + Math.sin(c.t * 0.45 + c.phase) * 12;
    let spd = 4.5;
    if (canChase && dist < 170) {
      if (c.retreat > 0) {
        c.retreat -= dt;
        tx = c.group.position.x - dx * 1.5; tz = c.group.position.z - dz * 1.5; spd = 11;
      } else { tx = p.x; tz = p.z; spd = 9.5 + c.fast; }
    }
    const ddx = tx - c.group.position.x, ddz = tz - c.group.position.z;
    const dl = Math.hypot(ddx, ddz) || 1;
    const step = Math.min(spd * dt, dl);
    c.group.position.x += (ddx / dl) * step;
    c.group.position.z += (ddz / dl) * step;
    // не улетаем с диска Марса
    const lx = c.group.position.x, lz = c.group.position.z - MARS_Z;
    const rr = Math.hypot(lx, lz);
    if (rr > 405) { c.group.position.x = (lx / rr) * 405; c.group.position.z = MARS_Z + (lz / rr) * 405; }
    c.group.position.y = MARS_Y + 0.8 + Math.sin(c.t * 5 + c.phase) * 0.3;
    c.group.rotation.y = Math.atan2(ddx, ddz);
    c.group.rotation.z = Math.sin(c.t * 3 + c.phase) * 0.18;
    if (canChase && c.retreat <= 0 && dist < 2.6 && c.hitCd <= 0) {
      c.hitCd = 1.5; c.retreat = 1.8;
      this.hallucinate();
      g.damagePlayer(7);
      const nx = dx / (dist || 1), nz = dz / (dist || 1);
      g.player.vel.x += nx * 7; g.player.vel.z += nz * 7;
      g.audio.hit?.();
    }
  }

  _updateChubzikCorpses(dt) {
    const sp = this.game.special;
    for (const c of this.chubziks) {
      if (!c.dead || c._gone) continue;
      c.vy -= 24 * dt;
      c.group.position.y += c.vy * dt;
      c.group.rotation.z += dt * 5; c.group.rotation.x += dt * 3.5;
      if (c.group.position.y <= MARS_Y + 0.45) {
        c.group.position.y = MARS_Y + 0.45;
        const pos = c.group.position.clone();
        this.game.spawnExplosion(pos, 3.6, 0, false);
        this.dropShard(pos);
        c.group.visible = false;
        c._gone = true;
        this.chubzikKilled++;
        if (sp && sp.onMars && this.game.player.position.distanceTo(pos) < 40) {
          this.game.hud.notify('Чубзик-ключ разлетелся! Выпал осколок машины.');
        }
      }
    }
    // ключи вечные: убитые не респавнятся, максимум 20 штук за раз
  }

  dropShard(pos) {
    const mesh = new THREE.Mesh(this.shardGeo, this.shardMat);
    mesh.position.set(pos.x + rnd(-1, 1), pos.y + 0.8, pos.z + rnd(-1, 1));
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.shards.push({ mesh, value: Math.floor(rnd(120, 400)), t: 0, vy: 4 });
  }

  _updateShards(dt) {
    const g = this.game;
    const p = g.player.position;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.t += dt;
      s.vy -= 18 * dt;
      s.mesh.position.y += s.vy * dt;
      if (s.mesh.position.y < MARS_Y + 0.6) { s.mesh.position.y = MARS_Y + 0.6; s.vy = 0; }
      s.mesh.rotation.y += dt * 3;
      s.mesh.rotation.x += dt * 1.3;
      const d = Math.hypot(s.mesh.position.x - p.x, s.mesh.position.z - p.z);
      if ((d < 2.4 && Math.abs(p.y - s.mesh.position.y) < 4) || s.t > 45) {
        if (s.t <= 45) {
          g.cash += s.value;
          g.audio.cash?.();
          g.hud.notify(`Осколок машины продан: +${fmt(s.value)} TC`);
        }
        this.scene.remove(s.mesh);
        this.shards.splice(i, 1);
      }
    }
  }

  hallucinate() {
    this.hallucT = 2.8;
    this.hallucEl.classList.add('on');
    const cv = document.getElementById('game');
    if (cv) cv.classList.add('n4-club');
  }

  _updateHalluc(dt) {
    if (this.hallucT > 0) {
      this.hallucT -= dt;
      if (this.hallucT <= 0) {
        this.hallucEl.classList.remove('on');
        const cv = document.getElementById('game');
        if (cv) cv.classList.remove('n4-club');
      }
    }
  }

  // ------------------------------------------------------------ прошлое Neon Coast (капсула времени)

  _buildPastWorld() {
    const grp = new THREE.Group();
    grp.name = 'past-neon-coast';
    grp.position.set(0, MARS_Y, MARS_Z);
    grp.visible = false;
    this.scene.add(grp);
    this.pastGroup = grp;
    const solid = [], glow = [];
    const rng = mulberry32(6666);
    solid.push(cylG(440, 450, 6, 48, 0, -3.05, 0, 0x2f2a22));
    for (let i = 0; i < 46; i++) {
      const a = rng() * TAU, rr = 14 + rng() * 360;
      const s = 4 + rng() * 16;
      solid.push(cylG(s, s * 1.05, 0.08, 10, Math.cos(a) * rr, 0.04, Math.sin(a) * rr, rng() > 0.5 ? 0x3a5a2a : 0x2a4a24));
    }
    // руины небоскрёбов
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + rng() * 0.4;
      const rr = 46 + rng() * 120;
      const x = Math.cos(a) * rr, z = -250 + Math.sin(a) * rr;
      const w = 11 + rng() * 8, d = 11 + rng() * 8, h = 24 + rng() * 26;
      solid.push(boxG(w, h * 0.6, d, x, h * 0.3, z, 0x3f4540));
      solid.push(boxG(w * 0.72, h * 0.26, d * 0.72, x + (rng() - 0.5) * 2, h * 0.73, z + (rng() - 0.5) * 2, 0x353b36));
      const slab = new THREE.BoxGeometry(w * 0.5, h * 0.06, d * 0.9);
      slab.rotateZ(0.35 + rng() * 0.3);
      slab.translate(x + (rng() - 0.5) * 4, h * 0.9, z + (rng() - 0.5) * 4);
      solid.push(tint(slab, 0x2e342f));
      // мох и потёки
      for (let m = 0; m < 4; m++) {
        solid.push(boxG(w * (0.3 + rng() * 0.5), 1.2 + rng() * 3.5, 0.25, x + (rng() - 0.5) * w * 0.6, 3 + rng() * h * 0.5, z + d / 2 + 0.12, m % 2 ? 0x3a6a2e : 0x2e5a26));
      }
      for (let m = 0; m < 4; m++) {
        solid.push(cylG(0.07, 0.09, 2.2 + rng() * 2.6, 5, x + (rng() - 0.5) * w * 0.7, h * 0.86 + 1.5, z + (rng() - 0.5) * d * 0.7, 0x3a2c22));
      }
      glow.push(sphG(0.28, 5, 4, x + (rng() - 0.5) * w * 0.5, 6 + rng() * h * 0.3, z + d / 2 + 0.2, 0x9adf6a));
    }
    // разбитые машины
    const carCols = [0x6a3a28, 0x4a4038, 0x5a4a3a, 0x3a4a4a, 0x6a5a2a];
    for (let k = 0; k < 6; k++) {
      const x = -50 + k * 20 + rng() * 6, z = 8 + rng() * 34 - 14;
      const col = carCols[k % carCols.length];
      const rot = rng() * TAU;
      const body = new THREE.BoxGeometry(1.9, 0.62, 4.4); body.rotateY(rot); body.translate(x, 0.62, z);
      solid.push(tint(body, col));
      const cab = new THREE.BoxGeometry(1.6, 0.52, 2.0); cab.rotateY(rot); cab.translate(x, 1.15, z - Math.cos(rot) * 0.3);
      solid.push(tint(cab, 0x2a2e2a));
      for (const [ox, oz] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) {
        const wx = x + ox * Math.cos(rot) + oz * Math.sin(rot), wz = z - ox * Math.sin(rot) + oz * Math.cos(rot);
        solid.push(cylG(0.38, 0.38, 0.24, 8, wx, 0.38, wz, 0x1a1a1a));
      }
    }
    // мёртвые деревья
    for (let k = 0; k < 16; k++) {
      const a = rng() * TAU, rr = 20 + rng() * 170;
      const x = Math.cos(a) * rr, z = -250 + Math.sin(a) * rr;
      const h = 4 + rng() * 4;
      solid.push(cylG(0.16, 0.34, h, 6, x, h / 2, z, 0x33261c));
      for (let m = 0; m < 3; m++) {
        const br = new THREE.CylinderGeometry(0.06, 0.12, 1.8 + rng() * 1.4, 5);
        br.rotateZ(0.6 + rng() * 0.7); br.rotateY(rng() * TAU);
        br.translate(x + (rng() - 0.5) * 0.8, h * (0.55 + rng() * 0.35), z + (rng() - 0.5) * 0.8);
        solid.push(tint(br, 0x3a2c22));
      }
    }
    // покосившиеся вывески
    for (let k = 0; k < 3; k++) {
      const x = -30 + k * 30, z = -230 + k * 8;
      solid.push(cylG(0.12, 0.16, 6.5, 6, x, 3.2, z, 0x3a3f46));
      const b = new THREE.BoxGeometry(5.5, 1.6, 0.2); b.rotateZ(0.16 - k * 0.12); b.translate(x + 2.2, 5.6, z);
      solid.push(tint(b, 0x4a3a2a));
    }
    const m1 = new THREE.Mesh(mergeGeometries(solid, false), this.propMat);
    m1.receiveShadow = true;
    grp.add(m1);
    grp.add(new THREE.Mesh(mergeGeometries(glow, false), this.glowMat));
    const pl = new THREE.PointLight(0x9adf8a, 90, 300, 2);
    pl.position.set(0, 46, -250);
    grp.add(pl);
  }

  startTimeTravel() {
    if (this.past.phase !== 'idle' || this.capsuleBroken) return;
    this.past.phase = 'darken';
    this.past.t = 0;
    this.pastFade.classList.add('on');
    this.game.hud.notify('Капсула времени активирована...');
    this.game.audio.horn?.();
  }

  _updatePast(dt) {
    const g = this.game, sp = g.special, p = g.player;
    const ph = this.past.phase;
    if (ph === 'idle') return;
    if (!sp || !sp.onMars) {
      if (this.pastGroup) this.pastGroup.visible = false;
      this.pastFade.classList.remove('on', 'matrix');
      this.past.phase = 'idle'; this.past.t = 0;
      return;
    }
    if (ph === 'darken') {
      this.past.t += dt;
      if (this.past.t >= 1.15) {
        if (this.marsG) this.marsG.visible = false;
        if (sp.elon) sp.elon.group.visible = false;
        for (const c of this.chubziks) c.group.visible = false;
        this.pastGroup.visible = true;
        const cap = this.capsulePos();
        p.position.set(cap.x + 6, MARS_Y, cap.z + 6);
        p.vel.set(0, 0, 0); p.vy = 0;
        g.yaw = Math.PI; g.pitch = 0.08; g.yawTarget = g.yaw; g.pitchTarget = g.pitch;
        this.past.phase = 'past'; this.past.t = 0; this.past.walkT = 0;
        this.past.lastX = p.position.x; this.past.lastZ = p.position.z;
        this.pastFade.classList.remove('on');
        g.hud.notify('ПРОШЛОЕ NEON COAST: руины, плесень, ни души. Пройди 5 секунд...');
        g.hud.hint('Ты в прошлом. <b>Иди пешком 5 секунд</b> — система вернёт обратно.', 6);
      }
    } else if (ph === 'past') {
      this.past.t += dt;
      const moved = Math.hypot(p.position.x - this.past.lastX, p.position.z - this.past.lastZ);
      this.past.lastX = p.position.x; this.past.lastZ = p.position.z;
      if (moved > 0.02 && moved < 3) this.past.walkT += dt;
      if (this.past.walkT >= 5 || this.past.t > 40) {
        this.past.phase = 'return'; this.past.t = 0;
        this.pastFade.classList.add('matrix');
        g.audio.hit?.();
      }
    } else if (ph === 'return') {
      this.past.t += dt;
      if (this.past.t >= 1.35) {
        this.pastGroup.visible = false;
        if (this.marsG) this.marsG.visible = true;
        if (sp.elon) sp.elon.group.visible = true;
        for (const c of this.chubziks) if (!c.dead) c.group.visible = true;
        const cap = this.capsulePos();
        p.position.set(cap.x + 6, MARS_Y, cap.z + 6);
        p.vel.set(0, 0, 0); p.vy = 0;
        this.pastFade.classList.remove('matrix', 'on');
        this.past.phase = 'idle'; this.past.t = 0;
        this.capsuleBroken = true;
        if (this.capsuleMesh) this.capsuleMesh.visible = false;
        for (let i = 0; i < 24; i++) {
          this.addDebris(cap, i % 3 === 0 ? 0xffe08a : i % 3 === 1 ? 0xffd24a : 0x9fd8ff, 0.3, new THREE.Vector3(rnd(-6, 6), rnd(3, 10), rnd(-6, 6)), 4.5);
        }
        g.spawnExplosion(cap.clone(), 6, 0, false);
        g.camShake = 0.8; g.audio.hit?.();
        g.cash += 3000;
        g.hud.notify('КАПСУЛА ВРЕМЕНИ РАЗБИТА! Прошлое исчезло. Награда: +TC 3 000 TC');
      }
    }
  }

  // ------------------------------------------------------------ debris & destruction

  groundAt(x, z) {
    const sp = this.game.special;
    if (sp && sp.onMars && Math.hypot(x, z - MARS_Z) <= 440) return MARS_Y + 0.05;
    return this.world.groundHeight(x, z);
  }

  addDebris(pos, color = 0x8a9098, size = 0.5, vel = null, life = 5) {
    if (this.debris.length >= 150) {
      const old = this.debris.shift();
      this.scene.remove(old.mesh);
    }
    const mesh = new THREE.Mesh(this.debrisGeo, this.debrisMat(color));
    mesh.position.copy(pos);
    const sx = size * rnd(0.7, 1.3), sy = size * rnd(0.5, 1.1), sz = size * rnd(0.7, 1.3);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU));
    this.scene.add(mesh);
    const v = vel || new THREE.Vector3(rnd(-6, 6), rnd(3, 9), rnd(-6, 6));
    this.debris.push({
      mesh, vel: v, spin: new THREE.Vector3(rnd(-7, 7), rnd(-7, 7), rnd(-7, 7)),
      t: 0, life, sx, sy, sz,
    });
  }

  _updateDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.t += dt;
      d.vel.y -= 22 * dt;
      const m = d.mesh;
      m.position.addScaledVector(d.vel, dt);
      m.rotation.x += d.spin.x * dt;
      m.rotation.y += d.spin.y * dt;
      m.rotation.z += d.spin.z * dt;
      const gy = this.groundAt(m.position.x, m.position.z) + d.sy * 0.3;
      if (m.position.y < gy) {
        m.position.y = gy;
        if (d.vel.y < -2) {
          d.vel.y = -d.vel.y * 0.32;
          d.vel.x *= 0.65; d.vel.z *= 0.65;
          d.spin.multiplyScalar(0.6);
        } else {
          d.vel.set(0, 0, 0); d.spin.set(0, 0, 0);
        }
      }
      const fade = d.life - d.t;
      if (fade < 0.9) {
        const k = Math.max(0.02, fade / 0.9);
        m.scale.set(d.sx * k, d.sy * k, d.sz * k);
      }
      if (d.t >= d.life) {
        this.scene.remove(m);
        this.debris.splice(i, 1);
      }
    }
  }

  destroyBuildingCol(c, hitPos = null, silent = false) {
    if (!c || c._destroyed) return false;
    const b = c.bld;
    if (!this.world.destroyBuilding(c)) return false;
    this.destroyedBuildings = (this.destroyedBuildings || 0) + 1;
    const cx = b ? b.cx : (c.minX + c.maxX) / 2;
    const cz = b ? b.cz : (c.minZ + c.maxZ) / 2;
    const w = b ? b.w : c.maxX - c.minX;
    const d = b ? b.d : c.maxZ - c.minZ;
    const h = b ? b.h : Math.max(4, c.top - (c.minY || 0));
    const col = b ? b.color : 0x8a8f96;
    const baseY = c.minY || 0;
    const n = Math.min(26, 9 + Math.round(Math.sqrt(Math.max(1, w * d * h)) / 6));
    for (let i = 0; i < n; i++) {
      const px = cx + (Math.random() - 0.5) * w;
      const pz = cz + (Math.random() - 0.5) * d;
      const py = baseY + 0.8 + Math.random() * Math.min(h, 26);
      const s = 0.7 + Math.random() * Math.min(2.4, Math.max(0.8, Math.min(w, d) * 0.12));
      this.addDebris(
        new THREE.Vector3(px, py, pz), i % 3 === 0 ? 0x9aa0a8 : col, s,
        new THREE.Vector3((px - cx) * 0.16 + rnd(-5, 5), rnd(2, 7), (pz - cz) * 0.16 + rnd(-5, 5)),
        4.5 + Math.random() * 3
      );
    }
    const dp = hitPos ? hitPos.clone() : new THREE.Vector3(cx, baseY + Math.min(h, 12) * 0.5, cz);
    const g = this.game;
    g.spawnExplosion(dp, Math.max(4, Math.min(11, Math.sqrt(Math.max(1, w * d)) * 0.55)), 0, false);
    g.camShake = Math.max(g.camShake || 0, 0.45);
    if (!silent) g.audio.hit?.();
    return true;
  }

  destroyBench(b) {
    if (!b || b.destroyed) return;
    b.destroyed = true;
    b.respawn = 60;
    b.mesh.visible = false;
    if (b.sitter) b.sitter.group.visible = false;
    for (let i = 0; i < 5; i++) {
      this.addDebris(new THREE.Vector3(b.x, b.y + 0.7, b.z), i % 2 ? 0x9a6a3c : 0x2a2e34, 0.32, new THREE.Vector3(rnd(-4, 4), rnd(2, 6), rnd(-4, 4)), 3);
    }
  }

  _updateBenches(dt) {
    for (const b of this.benches) {
      if (!b.destroyed) continue;
      b.respawn -= dt;
      if (b.respawn <= 0) {
        b.destroyed = false;
        b.mesh.visible = true;
        if (b.sitter) b.sitter.group.visible = true;
      }
    }
  }

  _rayHitCollider(origin, dir, range) {
    const g = this.game;
    let best = null, bestC = null;
    for (const c of this.world.colliders) {
      if (c._destroyed) continue;
      const t = g.rayBox(origin, dir, c);
      if (t !== null && t < range && (best === null || t < best)) { best = t; bestC = c; }
    }
    return { t: best, c: bestC };
  }

  hammerSwing() {
    const g = this.game;
    if (this.modalOpen || g.paused || g.player.inVehicle) return;
    const cam = g.camera;
    const camPos = new THREE.Vector3();
    cam.getWorldPosition(camPos);
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const head = g.player.position.clone().add(new THREE.Vector3(0, (g.headHeight || 1.5) * (g.player.group.scale.y || 1), 0));
    const origin = camPos.distanceTo(head) > 1.4 ? head.clone().addScaledVector(dir, 0.25) : camPos.clone();
    const RANGE = 7.6;
    const hit = this._rayHitCollider(origin, dir, RANGE);
    let hitDist = hit.t !== null ? hit.t : RANGE;
    const hitPoint = origin.clone().addScaledVector(dir, hitDist);
    let did = false;
    let broke = false;

    if (hit.c) {
      if (hit.c.bld) {
        if (hit.c._n4hp === undefined) hit.c._n4hp = 120 + hit.c.bld.h * 5 + hit.c.bld.w * hit.c.bld.d * 0.35;
        hit.c._n4hp -= 320;
        if (hit.c._n4hp <= 0) {
          broke = this.destroyBuildingCol(hit.c, hitPoint);
        } else {
          for (let i = 0; i < 5; i++) {
            this.addDebris(hitPoint, hit.c.bld.color, 0.34, new THREE.Vector3(rnd(-5, 5), rnd(2, 6), rnd(-5, 5)), 3);
          }
          g.spawnExplosion(hitPoint, 2.0, 0, false);
        }
        did = true;
      } else if (!hit.c.n4bank) {
        g.spawnExplosion(hitPoint, 1.2, 0, false);
        for (let i = 0; i < 3; i++) this.addDebris(hitPoint, 0x8a9098, 0.26, null, 2.5);
        did = true;
      }
    }

    // пешеходы, копы, чубзики
    const nearRay = (px, py, pz, lim) => {
      const rel = new THREE.Vector3(px - origin.x, py - origin.y, pz - origin.z);
      const along = rel.dot(dir);
      if (along < -1.2 || along > hitDist + 2.4) return false;
      const perp = Math.sqrt(Math.max(0, rel.lengthSq() - along * along));
      return perp < lim;
    };
    for (const a of [...g.peds, ...g.cops]) {
      if (a.dead) continue;
      if (a.kind === 'hungry' || a.kind === 'boss') continue;
      const dxz = Math.hypot(a.position.x - hitPoint.x, a.position.z - hitPoint.z);
      const hitByPoint = dxz < 2.9 && Math.abs(a.position.y - hitPoint.y) < 6;
      const hitByRay = nearRay(a.position.x, a.position.y + 1.0, a.position.z, 2.3);
      if (!hitByPoint && !hitByRay) continue;
      const dirA = new THREE.Vector3(a.position.x - origin.x, 0, a.position.z - origin.z).normalize();
      if (a.tier) { a.hp = 0; g.killCop(a, dirA); }
      else g.hurtPed(a, 9999, dirA);
      did = true;
    }

    // машины
    for (const c of g.allCars()) {
      if (c.wrecked || c === g.player.inVehicle) continue;
      const cp = c.group.position;
      const dxz = Math.hypot(cp.x - hitPoint.x, cp.z - hitPoint.z);
      if (dxz < 3.4 || nearRay(cp.x, cp.y + 0.8, cp.z, 3.0)) {
        g.damageCar(c, 9999, origin, true);
        did = true;
      }
    }

    // танки: молот Тиардауна пробивает броню
    for (const tk of [g.personalTank, g.tank, ...(g.baseTanks || [])]) {
      if (!tk || tk.wrecked || tk === g.player.inVehicle) continue;
      const tp = tk.group.position;
      const dxz = Math.hypot(tp.x - hitPoint.x, tp.z - hitPoint.z);
      if (dxz < 4.6 || nearRay(tp.x, tp.y + 1.2, tp.z, 3.6)) {
        g.damageTank(tk, 900, true, true);
        did = true;
      }
    }

    // светофоры и скамейки
    for (const l of this.trafficLights) {
      if (l.destroyed) continue;
      if (Math.hypot(l.x - hitPoint.x, l.z - hitPoint.z) < 3.2 || nearRay(l.x, l.y + 4, l.z, 2.8)) {
        this._destroyTrafficLight(l);
        did = true;
      }
    }
    for (const b of this.benches) {
      if (b.destroyed) continue;
      if (Math.hypot(b.x - hitPoint.x, b.z - hitPoint.z) < 3.0) { this.destroyBench(b); did = true; }
    }

    if (!did) {
      // удар по земле/воздуху — пыль и крошка
      for (let i = 0; i < 3; i++) this.addDebris(hitPoint, 0x8a8a8a, 0.22, new THREE.Vector3(rnd(-3, 3), rnd(1, 4), rnd(-3, 3)), 2);
    }
    g.camShake = Math.max(g.camShake || 0, 0.55);
    g.audio.hit?.();
    if (broke) g.hud.notify('МОЛОТ ТИАРДАУНА: здание разрушено в щепки!');
  }

  laserBeam(origin, dir, dist, dt) {
    const g = this.game;
    // здание под лучом
    let bestT = null, bestC = null;
    for (const c of this.world.colliders) {
      if (c._destroyed || !c.bld) continue;
      const t = g.rayBox(origin, dir, c);
      if (t !== null && t <= dist + 0.8 && (bestT === null || t < bestT)) { bestT = t; bestC = c; }
    }
    this.laserSparkT = (this.laserSparkT || 0) - dt;
    if (bestC) {
      if (bestC._n4hp === undefined) bestC._n4hp = 120 + bestC.bld.h * 5 + bestC.bld.w * bestC.bld.d * 0.35;
      bestC._n4hp -= 950 * dt;
      const hp = origin.clone().addScaledVector(dir, Math.max(0.5, bestT));
      if (this.laserSparkT <= 0) {
        this.laserSparkT = 0.09;
        this.addDebris(hp, bestC.bld.color, 0.3, new THREE.Vector3(rnd(-4, 4), rnd(1, 6), rnd(-4, 4)), 2.2);
        g.spawnExplosion(hp, 1.4, 0, false);
      }
      if (bestC._n4hp <= 0) {
        this.destroyBuildingCol(bestC, hp);
        g.hud.notify('Лудма разрезал здание лазером!');
      }
    }
    // светофоры и скамейки вдоль луча
    for (const l of this.trafficLights) {
      if (l.destroyed) continue;
      const rel = new THREE.Vector3(l.x - origin.x, l.y + 4 - origin.y, l.z - origin.z);
      const along = rel.dot(dir);
      if (along <= 0 || along >= dist + 1) continue;
      const perp = Math.sqrt(Math.max(0, rel.lengthSq() - along * along));
      if (perp < 2.6) {
        l.burn = (l.burn || 0) + dt;
        if (l.burn > 0.4) this._destroyTrafficLight(l);
      }
    }
    for (const b of this.benches) {
      if (b.destroyed) continue;
      const rel = new THREE.Vector3(b.x - origin.x, b.y + 0.6 - origin.y, b.z - origin.z);
      const along = rel.dot(dir);
      if (along <= 0 || along >= dist + 1) continue;
      const perp = Math.sqrt(Math.max(0, rel.lengthSq() - along * along));
      if (perp < 2.2) this.destroyBench(b);
    }
  }

  onExplosion(pos, radius, dmg, byPlayer) {
    if (dmg <= 0) return;
    let broke = 0;
    for (const c of [...this.world.colliders]) {
      if (c._destroyed || !c.bld) continue;
      const dx = Math.max(c.minX - pos.x, 0, pos.x - c.maxX);
      const dz = Math.max(c.minZ - pos.z, 0, pos.z - c.maxZ);
      const dy = Math.max((c.minY || 0) - pos.y, 0, pos.y - c.top);
      const d = Math.hypot(dx, dy, dz);
      if (d > radius + 0.8) continue;
      if (c._n4hp === undefined) c._n4hp = 120 + c.bld.h * 5 + c.bld.w * c.bld.d * 0.35;
      c._n4hp -= dmg * 0.85;
      if (c._n4hp <= 0) {
        if (this.destroyBuildingCol(c, pos, true)) broke++;
      }
    }
    for (const l of this.trafficLights) {
      if (!l.destroyed && Math.hypot(l.x - pos.x, l.z - pos.z) < radius + 1) this._destroyTrafficLight(l, true);
    }
    for (const b of this.benches) {
      if (!b.destroyed && Math.hypot(b.x - pos.x, b.z - pos.z) < radius + 1) this.destroyBench(b);
    }
    if (broke > 0 && byPlayer) {
      this.game.hud.notify(broke > 1 ? `Взрыв обрушил ${broke} зданий!` : 'Взрыв обрушил здание!');
    }
  }

  onBoatCrewHit() {}

  // ------------------------------------------------------------ ragdolls / отложенные взрывы / деньги

  launchRagdoll(a, vel) {
    if (!a || a._ragdolled) return;
    a._ragdolled = true;
    a.dead = true;
    a.state = 'dead';
    const gore = this.game && this.game.gore;
    if (gore && gore.startRagdoll && !a._noGore) {
      const rec = gore.startRagdoll(a, { vel: vel.clone(), explode: true, spin: 1.7 });
      if (rec) return;
    }
    a.group.rotation.z = rnd(-0.5, 0.5);
    this.ragdolls.push({
      group: a.group, vel, spin: new THREE.Vector3(rnd(-8, 8), rnd(-4, 4), rnd(-8, 8)), t: 0, actor: a,
    });
  }

  _updateRagdolls(dt) {
    const g = this.game;
    for (let i = this.ragdolls.length - 1; i >= 0; i--) {
      const r = this.ragdolls[i];
      r.t += dt;
      r.vel.y -= 24 * dt;
      const grp = r.group;
      grp.position.addScaledVector(r.vel, dt);
      grp.rotation.x += r.spin.x * dt;
      grp.rotation.y += r.spin.y * dt;
      grp.rotation.z += r.spin.z * dt;
      const gy = this.groundAt(grp.position.x, grp.position.z);
      if ((grp.position.y <= gy + 0.45 && r.vel.y < 0) || r.t > 6) {
        const pos = grp.position.clone(); pos.y += 0.6;
        g.spawnExplosion(pos, 5.5, 110, true);
        grp.visible = false;
        this.scene.remove(grp);
        this.ragdolls.splice(i, 1);
      }
    }
  }

  _updateDelayedBooms(dt) {
    const g = this.game;
    for (let i = this.delayedBooms.length - 1; i >= 0; i--) {
      const b = this.delayedBooms[i];
      b.t -= dt;
      if (b.t > 0) continue;
      if (b.car) {
        if (!b.car.wrecked) g.damageCar(b.car, 9999, b.pos, true);
      } else if (b.radius > 0 && b.dmg > 0) {
        g.spawnExplosion(b.pos, b.radius, b.dmg, true);
      }
      this.delayedBooms.splice(i, 1);
    }
  }

  spawnMoneyRain(n) {
    const g = this.game;
    const p = g.player.position;
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(this.moneyGeo, this.moneyMat);
      const a = rnd(0, TAU), r = rnd(1.8, 6.5);
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
      mesh.position.set(x, this.groundAt(x, z) + rnd(1.2, 2.6), z);
      mesh.rotation.set(rnd(0, 1), rnd(0, TAU), rnd(0, 1));
      this.scene.add(mesh);
      this.moneyPickups.push({
        mesh, value: Math.floor(rnd(60, 220)), t: 0,
        vy: rnd(2, 5), vx: Math.cos(a) * r * 0.45, vz: Math.sin(a) * r * 0.45,
      });
    }
  }

  _updateMoney(dt) {
    const g = this.game;
    const p = g.player.position;
    for (let i = this.moneyPickups.length - 1; i >= 0; i--) {
      const m = this.moneyPickups[i];
      m.t += dt;
      m.vy -= 16 * dt;
      m.vx *= Math.max(0, 1 - dt * 2.2);
      m.vz *= Math.max(0, 1 - dt * 2.2);
      m.mesh.position.x += m.vx * dt;
      m.mesh.position.z += m.vz * dt;
      m.mesh.position.y += m.vy * dt;
      const gy = this.groundAt(m.mesh.position.x, m.mesh.position.z) + 0.35;
      if (m.mesh.position.y < gy) { m.mesh.position.y = gy; m.vy = 0; }
      m.mesh.rotation.y += dt * 5;
      m.mesh.rotation.x += dt * 2.4;
      const d = Math.hypot(m.mesh.position.x - p.x, m.mesh.position.z - p.z);
      if ((d < 2.0 && Math.abs(p.y - m.mesh.position.y) < 4) || m.t > 30) {
        if (m.t <= 30) {
          g.cash += m.value;
          g.audio.cash?.();
          g.hud.notify(`+${fmt(m.value)} TC`);
        }
        this.scene.remove(m.mesh);
        this.moneyPickups.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ Бадым и Пёсик Боб

  badymDash() {
    const g = this.game, p = g.player;
    if (p.inVehicle) return;
    if (this.cds.badymDash > 0) { g.hud.notify(`Дэш перезаряжается: ${Math.ceil(this.cds.badymDash)} с`); return; }
    this.cds.badymDash = 7;
    const dir = new THREE.Vector3(Math.sin(g.yaw), 0, Math.cos(g.yaw));
    for (let i = 0; i < 8; i++) {
      const nx = p.position.x + dir.x * 2.1, nz = p.position.z + dir.z * 2.1;
      if (g.world.isWater(nx, nz)) break;
      const ox = p.position.x, oz = p.position.z;
      p.position.x = nx; p.position.z = nz;
      resolveCircle(p.position, 0.42, g.world.colliders, p.position.y + 0.2);
      if (Math.hypot(p.position.x - ox, p.position.z - oz) < 0.6) { p.position.x = ox; p.position.z = oz; break; }
      p.position.y = g.world.groundHeight(p.position.x, p.position.z);
      for (let k = 0; k < 2; k++) {
        this.addDebris(
          new THREE.Vector3(p.position.x + rnd(-0.3, 0.3), p.position.y + rnd(0.4, 1.7), p.position.z + rnd(-0.3, 0.3)),
          0xffd24a, 0.22, new THREE.Vector3(rnd(-1, 1), rnd(0.5, 2), rnd(-1, 1)), 1.2
        );
      }
    }
    this.spawnMoneyRain(9);
    g.camShake = Math.max(g.camShake || 0, 0.35);
    g.audio.cash?.();
    g.hud.notify('Бадым: ЗОЛОТОЙ ДЭШ! Деньги сыплются — собирай TC!');
  }

  badymStrike() {
    const g = this.game, p = g.player;
    if (p.inVehicle) return;
    if (this.cds.badymStrike > 0) { g.hud.notify(`Удар тростью перезаряжается: ${Math.ceil(this.cds.badymStrike)} с`); return; }
    this.cds.badymStrike = 4.5;
    const dir = new THREE.Vector3(Math.sin(g.yaw), 0, Math.cos(g.yaw));
    const pos = p.position.clone().addScaledVector(dir, 2.4);
    pos.y = p.position.y + 1.0;
    g.spawnExplosion(pos, 6.8, 300, true);
    for (let i = 0; i < 12; i++) {
      this.addDebris(pos, i % 2 ? 0xffd24a : 0xffe8a0, 0.3, new THREE.Vector3(rnd(-7, 7), rnd(3, 8), rnd(-7, 7)), 2.5);
    }
    g.camShake = Math.max(g.camShake || 0, 0.55);
    g.audio.hit?.();
    g.hud.notify('Бадым: УДАР ЗОЛОТОЙ ТРОСТЬЮ!');
  }

  bobToggleGiant() {
    const g = this.game, p = g.player;
    if (this.bob.giant > 0) { this.endGiant(); return; }
    if (this.bob.giantCd > 0) { g.hud.notify(`Гигант перезаряжается: ${Math.ceil(this.bob.giantCd)} с`); return; }
    this.bob.giant = 15;
    this.bob.crushT = 0;
    p.group.scale.setScalar(4.2);
    g.focusHeight = 3.8;
    g.camDistTarget = 24;
    g.camDist = Math.max(g.camDist || 7.2, 20);
    g.camShake = Math.max(g.camShake || 0, 0.7);
    g.audio.horn?.();
    g.hud.notify('ПЁСИК БОБ — ГИГАНТ! 15 с: ходи и дави всё, Z — лай, E — топот!');
  }

  endGiant(silent = false) {
    const g = this.game, p = g.player;
    const was = this.bob.giant > 0;
    this.bob.giant = 0;
    this.bob.giantCd = 22;
    p.group.scale.setScalar(1);
    if (g.charId === 'bob') { g.focusHeight = 0.95; g.headHeight = 0.95; }
    if ((g.camDistTarget || 7.2) > 12) g.camDistTarget = 7.6;
    if (was && !silent) {
      g.hud.notify('Пёсик Боб уменьшился. Гигант перезаряжается 22 с.');
      g.audio.horn?.();
    }
  }

  bobBark() {
    const g = this.game, p = g.player;
    if (this.bob.giant <= 0) { g.hud.notify('Лай доступен в форме гиганта — нажми Q'); return; }
    if (this.bob.barkCd > 0) return;
    this.bob.barkCd = 2.2;
    const pos = p.position.clone();
    g.spawnExplosion(pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 9, 0, false);
    g.camShake = Math.max(g.camShake || 0, 0.9);
    g.audio.horn?.();
    let hitAny = 0;
    for (const a of [...g.peds, ...g.cops]) {
      if (a.dead || a._ragdolled) continue;
      if (a.kind === 'hungry' || a.kind === 'boss') continue;
      const dx = a.position.x - pos.x, dz = a.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 26) continue;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      if (a.kind === 'chubzik') {
        const dir = new THREE.Vector3(nx, 0, nz);
        g.hurtPed(a, 9999, dir);
        a.vy = 8;
        hitAny++;
        continue;
      }
      this.launchRagdoll(a, new THREE.Vector3(nx * rnd(11, 17), rnd(9, 14), nz * rnd(11, 17)));
      hitAny++;
    }
    for (const c of g.allCars()) {
      if (c.wrecked || c === g.player.inVehicle) continue;
      const dx = c.group.position.x - pos.x, dz = c.group.position.z - pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 26) continue;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      c.group.position.x += nx * 5;
      c.group.position.z += nz * 5;
      c.group.rotation.z = rnd(-0.3, 0.3);
      this.delayedBooms.push({ t: 0.65, car: c, pos: c.group.position.clone() });
      hitAny++;
    }
    g.addWanted(1);
    g.hud.notify(hitAny > 0 ? 'ГАВ! Всё сдуло — приземлятся и рванут!' : 'ГАВ! Гулкое эхо над городом...');
  }

  bobStomp() {
    const g = this.game, p = g.player;
    if (this.bob.giant <= 0) return;
    if (this.bob.stompCd > 0) return;
    this.bob.stompCd = 1.1;
    const pos = p.position.clone();
    g.spawnExplosion(pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 13, 420, true);
    g.camShake = Math.max(g.camShake || 0, 1.0);
    g.audio.hit?.();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      this.addDebris(new THREE.Vector3(pos.x + Math.cos(a) * 2.2, pos.y + 0.6, pos.z + Math.sin(a) * 2.2), 0x6a5a4a, 0.45,
        new THREE.Vector3(Math.cos(a) * rnd(5, 10), rnd(3, 8), Math.sin(a) * rnd(5, 10)), 3);
    }
    g.hud.notify('ТОПОТ БОБА! Земля треснула!');
  }

  onDanceKey() {
    const g = this.game;
    if (g.charId !== 'bob' || g.player.inVehicle) return false;
    if (g.danceTimer > 0) {
      g.stopDance();
      g.hud.notify('Танцы остановлены');
      return true;
    }
    this.bob.dance = 6.5;
    g.danceTimer = 6.5;
    if (g.dog && g.dog.startDance) g.dog.startDance(6.5);
    g.audio.playMusicBox?.();
    g.audio.horn?.();
    for (const p of g.peds) {
      if (p.dead || p.kind === 'hungry' || p.kind === 'boss' || p.kind === 'chubzik') continue;
      if (p.position.distanceTo(g.player.position) < 16) {
        p.state = 'dance'; p.timer = 6.5;
        if (p.fleeFrom) p.fleeFrom.copy(g.player.position);
      }
    }
    g.hud.notify('ПЁСИК БОБ ЗАЖЁГ ТАНЦПОЛ! Все в пляс!');
    return true;
  }

  _updateBob(dt) {
    const g = this.game, id = g.charId;
    this.bob.giantCd = Math.max(0, this.bob.giantCd - dt);
    this.bob.barkCd = Math.max(0, this.bob.barkCd - dt);
    this.bob.stompCd = Math.max(0, this.bob.stompCd - dt);
    if (this.bob.dance > 0) this.bob.dance = Math.max(0, this.bob.dance - dt);
    if (this.bob.giant > 0 && id === 'bob') {
      this.bob.giant -= dt;
      if (this.bob.giant <= 0) { this.endGiant(); return; }
      this.bob.crushT -= dt;
      if (this.bob.crushT <= 0) { this.bob.crushT = 0.22; this._giantCrush(); }
    }
  }

  _giantCrush() {
    const g = this.game, p = g.player.position;
    const gy = p.y;
    let broke = 0;
    for (const c of [...g.world.colliders]) {
      if (c._destroyed || !c.bld) continue;
      if (c.top <= gy + 1 || (c.minY || 0) > gy + 6) continue;
      const dx = Math.max(c.minX - p.x, 0, p.x - c.maxX);
      const dz = Math.max(c.minZ - p.z, 0, p.z - c.maxZ);
      if (Math.hypot(dx, dz) < 3.0) {
        if (this.destroyBuildingCol(c, new THREE.Vector3(p.x, gy + 1.2, p.z))) broke++;
      }
    }
    if (broke > 0) {
      g.hud.notify('Боб снёс здание с разбегу!');
      g.camShake = Math.max(g.camShake || 0, 0.6);
    }
    for (const a of [...g.peds, ...g.cops]) {
      if (a.dead) continue;
      if (a.kind === 'hungry' || a.kind === 'boss') continue;
      const dx = a.position.x - p.x, dz = a.position.z - p.z;
      if (Math.hypot(dx, dz) < 3.6 && Math.abs(a.position.y - gy) < 6) {
        const dir = new THREE.Vector3(dx, 0, dz);
        if (a.tier) { a.hp = 0; g.killCop(a, dir); } else g.hurtPed(a, 9999, dir);
      }
    }
    for (const c of g.allCars()) {
      if (c.wrecked || c === g.player.inVehicle) continue;
      if (c.group.position.distanceTo(p) < 4.4) g.damageCar(c, 9999, p, true);
    }
    for (const tk of [g.personalTank, g.tank, ...(g.baseTanks || [])]) {
      if (!tk || tk.wrecked || tk === g.player.inVehicle) continue;
      const tp = tk.group.position;
      if (Math.hypot(tp.x - p.x, tp.z - p.z) < 5.6 && Math.abs(tp.y - gy) < 8) g.damageTank(tk, 9999, true, true);
    }
    for (const l of this.trafficLights) {
      if (!l.destroyed && Math.hypot(l.x - p.x, l.z - p.z) < 3.6 && Math.abs(l.y - gy) < 6) this._destroyTrafficLight(l);
    }
    for (const b of this.benches) {
      if (!b.destroyed && Math.hypot(b.x - p.x, b.z - p.z) < 3.6) this.destroyBench(b);
    }
  }

  // ------------------------------------------------------------ village gags (живые приколы)

  _buildVillageGags() {
    const villages = [];
    const seen = new Set();
    for (const s of (this.world.settlements || [])) {
      if (s && s.id && !seen.has(s.id)) { seen.add(s.id); villages.push(s); }
    }
    for (const id of ['pupkino', 'lyapikovo', 'podmyshkino']) {
      if (!seen.has(id)) {
        const p = this.world.pois && this.world.pois[id];
        if (p) { seen.add(id); villages.push({ id, x: p.x, z: p.z, w: 70, d: 70 }); }
      }
    }
    this.villages = villages;
    const g = this.game;
    for (const v of villages) {
      const rng = mulberry32(2000 + (v.id || 'v').length * 131 + Math.floor(v.x * 3));
      for (let k = 0; k < 3; k++) {
        const a = rng() * TAU, rr = 12 + rng() * 34;
        let x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr;
        if (this.world.isWater(x, z)) { x = v.x + Math.cos(a) * rr * 0.4; z = v.z + Math.sin(a) * rr * 0.4; }
        const ped = new Ped(this.scene, this.world, this.rng, { kind: 'villager', x, z, jacket: 0x7a5a3a, pants: 0x2a3442 });
        ped._home = true;
        ped.position.set(x, this.world.groundHeight(x, z), z);
        g.peds.push(ped);
      }
    }
    this.gagT = 3;
  }

  _updateGags(dt) {
    const g = this.game;
    this.gagT -= dt;
    if (this.gagT > 0) return;
    this.gagT = rnd(7, 12);
    const vs = this.villages || [];
    if (!vs.length) return;
    const p = g.player.position;
    let near = null, bestD = 150;
    for (const v of vs) {
      const d = Math.hypot(v.x - p.x, v.z - p.z);
      if (d < bestD) { bestD = d; near = v; }
    }
    if (!near) return;
    const kinds = ['leapfrog', 'chickens', 'fireworks', 'turnip', 'balalaika', 'pigRace', 'pancake', 'petrushka', 'rainDance', 'bearHug', 'ufoAbduct', 'samovar'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const gx = near.x + rnd(-28, 28), gz = near.z + rnd(-28, 28);
    if (this.world.isWater(gx, gz)) return;
    const gy = this.world.groundHeight(gx, gz);
    this.gags.push({ kind, x: gx, y: gy, z: gz, t: 0, dur: 6, items: [] });
    if (kind === 'fireworks') {
      for (let i = 0; i < 5; i++) {
        const col = [0xff3a6a, 0xffd24a, 0x4ab8ff, 0x9be02a, 0xff7a1e][i];
        this.gags[this.gags.length - 1].items.push({ t: i * 0.55, x: gx + rnd(-6, 6), z: gz + rnd(-6, 6), col });
      }
    } else if (kind === 'chickens' || kind === 'pigRace') {
      for (let i = 0; i < 6; i++) {
        this.gags[this.gags.length - 1].items.push({
          x: gx + rnd(-8, 8), z: gz + rnd(-8, 8), vx: rnd(-4, 4), vz: rnd(-4, 4), y: gy + 0.3,
          mesh: new THREE.Mesh(this.debrisGeo, this.debrisMat(kind === 'chickens' ? 0xffe04a : 0xff9aa8)),
        });
      }
      const gag = this.gags[this.gags.length - 1];
      for (const it of gag.items) { it.mesh.scale.set(kind === 'chickens' ? 0.3 : 0.55, kind === 'chickens' ? 0.3 : 0.42, kind === 'chickens' ? 0.34 : 0.85); this.scene.add(it.mesh); }
    } else if (kind === 'balalaika' || kind === 'accordion') {
      const m = new THREE.Mesh(mergeGeometries(this._villagePropGeos('balalaika', 0, 0, 0), false), this.propMat);
      m.position.set(gx, gy, gz);
      this.scene.add(m);
      this.gags[this.gags.length - 1].items.push({ mesh: m });
    }
    if (bestD < 60) {
      const lines = {
        leapfrog: 'Деревенские прыгают через друг друга!', chickens: 'Куриный переполох!',
        fireworks: 'Самопал-фейерверк в честь приезда!', turnip: 'Репка-рекордсмен выросла!',
        balalaika: 'Балалаечник наяривает!', pigRace: 'Свинозабег по деревне!',
        pancake: 'Блинный фестиваль!', petrushka: 'Петрушка даёт представление!',
        rainDance: 'Танец дождя пошёл!', bearHug: 'Медведь-обнимашка вышел из леса!',
        ufoAbduct: 'НЛО завис над деревней!', samovar: 'Самовар-гигант закипел!',
      };
      g.hud.notify(lines[kind] || 'В деревне прикол!');
    }
  }

  _updateGagItems(dt) {
    for (let i = this.gags.length - 1; i >= 0; i--) {
      const gag = this.gags[i];
      gag.t += dt;
      for (const it of gag.items) {
        if (it.mesh && it.vx !== undefined) {
          it.x += it.vx * dt; it.z += it.vz * dt;
          if (Math.random() < 0.06) { it.vx += rnd(-3, 3); it.vz += rnd(-3, 3); }
          it.mesh.position.set(it.x, this.world.groundHeight(it.x, it.z) + 0.35 + Math.abs(Math.sin(gag.t * 12 + it.x)) * 0.25, it.z);
        }
      }
      if (gag.kind === 'fireworks') {
        for (const it of gag.items) {
          it.t -= dt;
          if (it.t <= 0 && it.t > -0.6) {
            it.t = -0.62;
            const pos = new THREE.Vector3(it.x, gag.y + rnd(8, 16), it.z);
            this.game.spawnExplosion(pos, 3.4, 0, false);
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * TAU;
              this.addDebris(pos, it.col, 0.16, new THREE.Vector3(Math.cos(a) * rnd(3, 7), rnd(-1, 5), Math.sin(a) * rnd(3, 7)), 1.6);
            }
          }
        }
      }
      if (gag.t >= gag.dur) {
        for (const it of gag.items) if (it.mesh) this.scene.remove(it.mesh);
        this.gags.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------ interactions (E)

  findPoi() {
    const g = this.game;
    const p = g.player.position;
    let best = null, bestD = 3.6, key = null;
    const pois = this.world.pois || {};
    for (const k in pois) {
      const q = pois[k];
      if (!q || typeof q.x !== 'number') continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bestD) { bestD = d; best = q; key = k; }
    }
    return best ? { key, poi: best, d: bestD } : null;
  }

  tryInteract() {
    const g = this.game;
    if (this.modalOpen || this.past.phase !== 'idle') return true;
    if (this.ferrisRide) return true;
    const p = g.player;
    if (p.inVehicle) return false;

    // Пётр Ильич (салон)
    if (this.petya && Math.hypot(this.petya.baseX - p.position.x, this.petya.baseZ - p.position.z) < 5.5) {
      this.openPetya();
      return true;
    }

    // гигант Боб: топот по E
    if (g.charId === 'bob' && this.bob.giant > 0) {
      const hit = this.findPoi();
      if (!hit) { this.bobStomp(); return true; }
    }

    // капсула времени в Силово Медведово
    const sp = g.special;
    if (sp && sp.onMars && !this.capsuleBroken && this.past.phase === 'idle') {
      const cp = this.capsulePos();
      if (Math.hypot(cp.x - p.position.x, cp.z - p.position.z) < 4.2 && Math.abs(p.position.y - cp.y) < 6) {
        this.startTimeTravel();
        return true;
      }
    }

    // банки и банкомат
    for (const b of this.banks) {
      if (Math.hypot(b.x - p.position.x, b.z - p.position.z) < 4.2) { this.openBank(b); return true; }
    }
    const atm = (this.world.pois && (this.world.pois.atm || this.world.pois.atmCity)) || null;
    if (atm && Math.hypot(atm.x - p.position.x, atm.z - p.position.z) < 4.0) { this.openAtm(); return true; }

    const hit = this.findPoi();
    if (hit) {
      const k = hit.key;
      if (k === 'petya') { this.openPetya(); return true; }
      if (k === 'mainBank' || k === 'bankKhady' || k === 'bankKosul') {
        const b = this.banks.find((x) => (k === 'mainBank' && x.id === 'main') || (k === 'bankKhady' && x.id === 'khady') || (k === 'bankKosul' && x.id === 'kosul'));
        if (b) { this.openBank(b); return true; }
      }
      if (k === 'atm' || k === 'atmCity') { this.openAtm(); return true; }
      if (k === 'casino') { this.openCasino(); return true; }
      if (k === 'ferris') { this.openFerris(); return true; }
      if (/^gun_/.test(k) || /ОРУЖЕЙН/i.test(hit.poi.name || '')) { this.openGunShop(hit.poi.name || 'ОРУЖЕЙНЫЙ МАГАЗИН'); return true; }
      if (/^club_/.test(k) || /КЛУБ/i.test(hit.poi.name || '')) { this.openClub(hit.poi.name || 'КЛУБ'); return true; }
      if (/^gas_/.test(k) || /АЗС/i.test(hit.poi.name || '')) { this.openGas(hit.poi.name || 'АЗС'); return true; }
      if (/^auto_/.test(k) || /АВТОСАЛОН/i.test(hit.poi.name || '')) { this.openAutoSalon(hit.poi.name || 'АВТОСАЛОН', hit.poi); return true; }
      if (/shop|store|market|24/.test(k) || /магазин/i.test(hit.poi.name || '')) { this.openShop(hit.poi.name || 'МАГАЗИН 24/7'); return true; }
      if (/workshop|garage|service|tuning/.test(k) || /мастерск|автосервис/i.test(hit.poi.name || '')) { this.openWorkshop(hit.poi.name || 'МАСТЕРСКАЯ'); return true; }
    }
    return false;
  }

  // ------------------------------------------------------------ per-frame update & hooks

  moveSpeedMult() {
    const g = this.game;
    let m = 1;
    if (this.energyT > 0) m *= 1.35;
    if (g.charId === 'badym') m *= 1.18;
    if (g.charId === 'bob') m *= 1.12;
    if (g.charId === 'bob' && this.bob.giant > 0) m *= 1.25;
    return m;
  }

  charAbility(key) {
    const g = this.game;
    if (this.modalOpen || this.past.phase !== 'idle') return;
    if (g.charId === 'badym') {
      if (key === 'Q') this.badymDash();
      else if (key === 'Z') this.badymStrike();
    } else if (g.charId === 'bob') {
      if (key === 'Q') this.bobToggleGiant();
      else if (key === 'Z') this.bobBark();
    } else if (g.charId === 'alexey') {
      if (key === 'Q' && this.cds.alexDash === undefined) this.cds.alexDash = 0;
      if (key === 'Q' && this.cds.alexDash <= 0 && !g.player.inVehicle) {
        this.cds.alexDash = 5;
        const dir = new THREE.Vector3(Math.sin(g.yaw), 0, Math.cos(g.yaw));
        for (let i = 0; i < 4; i++) {
          const nx = g.player.position.x + dir.x * 1.6, nz = g.player.position.z + dir.z * 1.6;
          if (g.world.isWater(nx, nz)) break;
          g.player.position.x = nx; g.player.position.z = nz;
        }
        g.hud.notify('Алексей: рывок!');
      }
    }
  }

  onCharacterChange(cid) {
    const g = this.game;
    if (this.bob.giant > 0 && cid !== 'bob') this.endGiant(true);
    if (this.bob.giant > 0 && cid === 'bob') {
      g.player.group.scale.setScalar(4.2);
      g.focusHeight = 3.8;
      g.camDistTarget = 24;
    }
  }

  _updatePetya(dt) {
    if (!this.petya) return;
    const g = this.game;
    const c = this.petya.char;
    const dx = g.player.position.x - this.petya.baseX;
    const dz = g.player.position.z - this.petya.baseZ;
    const d = Math.hypot(dx, dz);
    if (d < 14) {
      this.petya.char.group.rotation.y = Math.atan2(dx, dz);
      this.petya.label.visible = true;
    }
    c.updateAnimation(dt, 0);
  }

  _updateFerris(dt) {
    if (!this.ferrisRide) return;
    const g = this.game, f = this.ferrisRide;
    f.t += dt;
    const ang = (f.t / f.dur) * TAU;
    const px = f.cx + Math.cos(ang) * f.r;
    const pz = f.cz + Math.sin(ang) * f.r;
    g.player.position.set(px, this.world.groundHeight(px, pz) + 9 + Math.sin(ang * 2) * 2, pz);
    g.player.vel.set(0, 0, 0);
    g.player.group.position.copy(g.player.position);
    g.yawTarget = ang + Math.PI / 2;
    g.pitchTarget = 0.32;
    if (f.t >= f.dur) {
      this.ferrisRide = null;
      g.player.position.set(f.cx + f.r, this.world.groundHeight(f.cx + f.r, f.cz), f.cz);
      g.hud.notify('Прокат на колесе обозрения завершён!');
    }
  }

  _refreshHints() {}

  update(dt) {
    const g = this.game;
    this.t += dt;
    this.cds.badymDash = Math.max(0, this.cds.badymDash - dt);
    this.cds.badymStrike = Math.max(0, this.cds.badymStrike - dt);
    this.cds.atmHack = Math.max(0, this.cds.atmHack - dt);
    if (this.energyT > 0) this.energyT = Math.max(0, this.energyT - dt);
    if (this.cds.alexDash > 0) this.cds.alexDash = Math.max(0, this.cds.alexDash - dt);
    this.tlT += dt;

    if (this.modalOpen && (g.keys && g.keys.Escape || g.paused)) { /* Esc handled in main */ }

    this._updatePetya(dt);
    this._updateTrafficLights(dt);
    this._updateRoadCrews(dt);
    this._updateBenches(dt);
    this._updateFerris(dt);
    this._updateDebris(dt);
    this._updateMoney(dt);
    this._updateShards(dt);
    this._updateRagdolls(dt);
    this._updateDelayedBooms(dt);
    this._updateHalluc(dt);
    this._updatePast(dt);
    this._updateBob(dt);
    this._updateChubzikCorpses(dt);
    this._updateGags(dt);
    this._updateGagItems(dt);

    // выдача денег сдающимся пешеходам
    for (const ped of g.peds) {
      if (ped.state === 'surrender' && !ped._n4paid && ped._n4surrT !== undefined) {
        ped._n4surrT += dt;
        if (ped._n4surrT > 0.7) {
          ped._n4paid = true;
          const pay = Math.floor(rnd(40, 180));
          g.cash += pay;
          g.audio.cash?.();
          g.hud.notify(`Пешеход сдался и отдал ${fmt(pay)} TC`);
          this.spawnMoneyRain(2);
        }
      }
    }
    // патруль Пети и петухов-питомцев
    for (const w of this.petWalkers) {
      if (w.ped._n4wasDead === undefined) w.ped._n4wasDead = w.ped.dead;
      if (w.ped.dead && w.ped._n4wasDead) { /* handled in walker */ }
    }
    // лучи лазера Лудмы бьют по зданиям (main вызывает laserBeam)
    // взрывы рядом с чубзиками
    if (g.special && g.special.onMars) {
      for (const c of this.chubziks) {
        if (c.dead || !c.group.visible) continue;
        if (g.player.position.distanceTo(c.group.position) > 320) {
          c.group.position.set(c.home.x, MARS_Y + 0.8, c.home.z);
        }
      }
    }
  }
}
