// desert.js — пустыня, работа у дилера: варка мета и доставка в город (5000 TC)
import * as THREE from 'three';

const D = { x: 900, z: 900 };
const AIR = { x: 668, z: -420 };

export class DesertQuest {
  constructor(game) {
    this.game = game;
    this.stage = 0;
    this.timer = 0;
    this.driveDist = 0;
    this.cookPct = 0;
    this.built = false;
    this.rv = null;
    this.van = null;
    this.helpers = [];
  }

  build() {
    if (this.built) return;
    this.built = true;
    const g = this.game, scene = g.scene;
    const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
    const sand = mat(0xc9a365);
    const rock = mat(0x8a6a45);
    const add = (geo, m, x, y, z) => {
      const s = new THREE.Mesh(geo, m);
      s.position.set(x, y, z);
      s.receiveShadow = true;
      scene.add(s);
      return s;
    };
    add(new THREE.BoxGeometry(500, 1.2, 500), sand, D.x, -0.6, D.z);
    // горы и кактусы
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2, r = 150 + (i % 3) * 35;
      const x = D.x + Math.cos(a) * r, z = D.z + Math.sin(a) * r;
      const h = 26 + (i % 5) * 11;
      add(new THREE.ConeGeometry(26 + (i % 4) * 7, h, 6), rock, x, h / 2 - 0.4, z);
    }
    const green = mat(0x3f7a48);
    for (let i = 0; i < 30; i++) {
      const x = D.x + (Math.random() - 0.5) * 420, z = D.z + (Math.random() - 0.5) * 420;
      const h = 2.6 + Math.random() * 3.4;
      add(new THREE.CylinderGeometry(0.35, 0.44, h, 7), green, x, h / 2, z);
      const arm = add(new THREE.CylinderGeometry(0.2, 0.22, 1.5, 6), green, x + 0.6, h * 0.6, z);
      arm.rotation.z = Math.PI / 2;
    }
    // трасса от аэродрома до пустыни
    add(new THREE.BoxGeometry(8, 0.14, 520), mat(0x3a3a38), D.x, -0.02, D.z - 260);
    const mark = mat(0xe8ddba);
    for (let i = 0; i < 26; i++) add(new THREE.BoxGeometry(0.5, 0.02, 5), mark, D.x, 0.08, D.z - 510 + i * 20);

    // КАССА аэродрома: продавец билетов в пустыню
    const seller = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.8, 5, 10), mat(0x2a5a8a));
    body.position.y = 0.9; seller.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xc79068));
    head.position.y = 1.6; seller.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), mat(0x16243c));
    cap.position.y = 1.8; seller.add(cap);
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 2), mat(0xe0d8c0));
    kiosk.position.set(2.6, 1.3, 0); seller.add(kiosk);
    const signC = document.createElement('canvas'); signC.width = 512; signC.height = 96;
    const sx = signC.getContext('2d'); sx.fillStyle = '#12314f'; sx.fillRect(0,0,512,96);
    sx.fillStyle = '#ffe08a'; sx.font = 'bold 34px Arial'; sx.textAlign = 'center'; sx.fillText('КАССА · БИЛЕТ В ПУСТЫНЮ 300 TC', 256, 60);
    const signTex = new THREE.CanvasTexture(signC);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
    sign.position.set(2.6, 2.3, 1.05); seller.add(sign);
    seller.position.set(AIR.x + 2, g.world.groundHeight(AIR.x + 2, AIR.z + 3), AIR.z + 3);
    scene.add(seller);
    this.seller = seller;

    // дилеры машин в пустыне: три тачки на продажу и NPC
    const dealer = new THREE.Group();
    const db = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.85, 5, 10), mat(0x6a3a2a));
    db.position.y = 0.95; dealer.add(db);
    const dh = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), mat(0xb3835c));
    dh.position.y = 1.67; dealer.add(dh);
    dealer.position.set(D.x + 18, this.ground(D.x + 18, D.z - 40), D.z - 40);
    scene.add(dealer);
    this.desertDealer = dealer;
    this.desertCars = [];
    const carCols = [0xff3b3b, 0x2f6bd8, 0xf2c12a];
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.6), mat(carCols[k], 0.4));
      b.position.y = 0.8; c.add(b);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 2.1), mat(0x0a1420, 0.25));
      cab.position.set(0, 1.45, -0.2); c.add(cab);
      for (const sx of [-1, 1]) for (const sz of [-1.5, 1.5]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 10), mat(0x111));
        w.rotation.z = Math.PI / 2; w.position.set(sx * 1.05, 0.45, sz); c.add(w);
      }
      c.position.set(D.x + 18 + (k - 1) * 5, this.ground(D.x + 18, D.z - 48), D.z - 48);
      scene.add(c);
      this.desertCars.push(c);
    }
  }

  start() {
    const g = this.game;
    if (this.stage > 0 && this.stage < 6) { g.hud.notify('Работа уже взята — сначала заверши её'); return false; }
    this.build();
    this.stage = 1;
    this.timer = 1200;
    this.driveDist = 0;
    g.waypoint = { x: AIR.x, z: AIR.z };
    g.hud.notify('Работа дилера взята: 20 минут. Купи билет в пустыню на аэродроме');
    g.audio.cash?.();
    return true;
  }

  interact() {
    const g = this.game, p = g.player.position;
    // билет можно купить сразу, даже если работа ещё не взята — продавец сам оформит
    if (this.stage === 0 && Math.hypot(p.x - AIR.x, p.z - AIR.z) < 18) {
      this.start();
      g.hud.notify('Продавец: «Билет оформлен. 300 TC — и ты в пустыне»');
    }
    // дилер машин в пустыне
    if (this.desertDealer && Math.hypot(p.x - this.desertDealer.position.x, p.z - this.desertDealer.position.z) < 9) {
      if (g.cash < 2500) { g.hud.notify('Дилер: машина 2500 TC. Деньги закончились'); return true; }
      g.cash -= 2500; g.updateStats?.(); g.audio.cash?.();
      const c = this.desertCars.find(x => x.visible) || this.desertCars[0];
      if (c) { c.visible = false; }
      g.hud.notify('Дилер: «Забирай тачку. Ключи вечные, 20 штук максимум»');
      return true;
    }
    if (this.stage === 1) {
      if (Math.hypot(p.x - AIR.x, p.z - AIR.z) > 16) return false;
      if (g.cash < 300) { g.hud.notify('Билет в пустыню стоит 300 TC'); return true; }
      g.cash -= 300; g.updateStats?.();
      this.stage = 2;
      p.set(D.x + 12, this.ground(D.x + 12, D.z - 40), D.z - 40);
      g.yaw = 0; g.yawTarget = 0;
      g.waypoint = { x: D.x, z: D.z - 20 };
      g.hud.notify('Самолёт приземлился в пустыне. Арендуй дом на колёсах (200 TC)');
      return true;
    }
    if (this.stage === 2) {
      if (Math.hypot(p.x - D.x, p.z - (D.z - 20)) > 14) return false;
      if (g.cash < 200) { g.hud.notify('Аренда дома на колёсах — 200 TC'); return true; }
      g.cash -= 200; g.updateStats?.();
      this.spawnRV();
      this.spawnHelpers();
      this.stage = 3;
      g.waypoint = { x: D.x + 120, z: D.z + 120 };
      g.hud.notify('Дом на колёсах готов. Ехать по трассе 2 км до фургона дилера');
      return true;
    }
    if (this.stage === 3) {
      if (!this.van) return false;
      if (Math.hypot(p.x - this.van.position.x, p.z - this.van.position.z) > 8) return false;
      this.stage = 4;
      g.waypoint = { x: D.x + 210, z: D.z + 210 };
      g.hud.notify('Люди дилера открыли багажник — перетащил всё в свой дом на колёсах');
      return true;
    }
    if (this.stage === 4) {
      if (Math.hypot(p.x - (D.x + 210), p.z - (D.z + 210)) > 14) return false;
      this.showCookUI();
      return true;
    }
    if (this.stage === 5) {
      if (Math.hypot(p.x - 45, p.z - 45) > 16) return false;
      if (this.cookPct < 50) { this.stage = 4; g.waypoint = { x: D.x + 210, z: D.z + 210 }; g.hud.notify('Дилер вернул товар: доля мета меньше 50%. Надо переварить'); return true; }
      g.cash += 5000; g.updateStats?.(); g.audio.cash?.();
      g.hud.notify('Сделка состоялась! +5000 TC. Ляпик доволен');
      this.stage = 0;
      g.waypoint = null;
      this.cleanup();
      return true;
    }
    return false;
  }

  showCookUI() {
    const g = this.game;
    if (document.getElementById('cook-ui')) return;
    const el = document.createElement('div');
    el.id = 'cook-ui';
    el.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(4,6,14,.82);font-family:Bahnschrift,Segoe UI,sans-serif;color:#eaf4ff';
    el.innerHTML = `<div style="width:min(520px,92vw);padding:26px 30px;border:1px solid rgba(120,220,255,.4);border-radius:14px;background:linear-gradient(180deg,rgba(18,20,38,.98),rgba(8,8,20,.99));box-shadow:0 24px 80px #000">
      <h2 style="margin:0 0 6px;font-style:italic;letter-spacing:4px;color:#ffd15c">РУКОВОДСТВО ПО ВАРКЕ МЕТА</h2>
      <p style="font-size:13px;line-height:1.6;color:#a9c6e0">Держи температуру стабильной и не спеши. Оптимально: средний жар и нормальное время.</p>
      <h3 style="font-size:11px;letter-spacing:3px;color:#6fe9ff;margin:16px 0 8px">ТЕМПЕРАТУРА</h3>
      <div style="display:flex;gap:8px"><button class="ck-t" data-t="low" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">СЛАБЫЙ</button><button class="ck-t" data-t="mid" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">СРЕДНИЙ</button><button class="ck-t" data-t="high" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">СИЛЬНЫЙ</button></div>
      <h3 style="font-size:11px;letter-spacing:3px;color:#6fe9ff;margin:16px 0 8px">ВРЕМЯ</h3>
      <div style="display:flex;gap:8px"><button class="ck-m" data-m="short" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">КОРОТКОЕ</button><button class="ck-m" data-m="norm" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">НОРМА</button><button class="ck-m" data-m="long" style="flex:1;padding:10px;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(120,220,255,.3);color:#fff">ДОЛГОЕ</button></div>
      <button id="ck-go" style="width:100%;margin-top:20px;padding:12px;cursor:pointer;background:rgba(255,209,92,.16);border:1px solid #ffd15c;color:#ffd15c;font-weight:800;letter-spacing:4px">ВАРИТЬ</button>
      <div id="ck-out" style="margin-top:12px;font-size:13px;color:#9ff3ff;min-height:20px"></div>
    </div>`;
    document.body.appendChild(el);
    let temp = 'mid', time = 'norm';
    const mark = (sel, cls) => el.querySelectorAll('.' + cls).forEach(b => {
      b.style.borderColor = b === sel ? '#ffd15c' : 'rgba(120,220,255,.3)';
      b.style.background = b === sel ? 'rgba(255,209,92,.18)' : 'rgba(255,255,255,.06)';
    });
    el.querySelectorAll('.ck-t').forEach(b => b.onclick = () => { temp = b.dataset.t; mark(b, 'ck-t'); });
    el.querySelectorAll('.ck-m').forEach(b => b.onclick = () => { time = b.dataset.m; mark(b, 'ck-m'); });
    el.querySelector('#ck-go').onclick = () => {
      const bonusT = { low: -12, mid: 18, high: -4 }[temp];
      const bonusM = { short: -10, norm: 16, long: -2 }[time];
      this.cookPct = Math.max(20, Math.min(96, Math.round(46 + bonusT + bonusM + (Math.random() * 12 - 6))));
      el.remove();
      this.stage = 5;
      g.waypoint = { x: 45, z: 45 };
      g.hud.notify(`Мет сварен: ${this.cookPct}% — ${this.cookPct >= 50 ? 'качество отличное, вези в город' : 'мало, дилер не примет — повтори варку'}`);
      if (this.cookPct < 50) { this.stage = 4; g.waypoint = { x: D.x + 210, z: D.z + 210 }; }
    };
  }

  ground(x, z) { return this.game.world.groundHeight(x, z); }

  spawnRV() {
    const g = this.game;
    const grp = new THREE.Group();
    const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 6.2), m(0xe4dfc8));
    body.position.y = 1.7; grp.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.8), m(0xb9c7d4));
    cab.position.set(0, 1.3, 3.2); grp.add(cab);
    for (const sx of [-1, 1]) for (const sz of [-2, 2]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10), m(0x151515));
      w.rotation.z = Math.PI / 2; w.position.set(sx * 1.4, 0.5, sz); grp.add(w);
    }
    grp.position.set(D.x, this.ground(D.x, D.z - 20), D.z - 20);
    g.scene.add(grp);
    this.rv = grp;
  }

  spawnHelpers() {
    const g = this.game;
    const van = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.9 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 5.4), dark);
    b.position.y = 1.3; van.add(b);
    van.position.set(D.x + 120, this.ground(D.x + 120, D.z + 120), D.z + 120);
    g.scene.add(van);
    this.van = van;
    for (let i = 0; i < 2; i++) {
      const h = new THREE.Group();
      const cloth = new THREE.MeshStandardMaterial({ color: 0x2d3036 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), cloth);
      torso.position.y = 1.2; h.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: 0xc18c62 }));
      head.position.y = 1.75; h.add(head);
      h.position.set(van.position.x + (i ? 1.6 : -1.6), van.position.y, van.position.z + 2.8);
      g.scene.add(h);
      this.helpers.push(h);
    }
  }

  cleanup() {
    const g = this.game;
    for (const o of [this.rv, this.van, ...this.helpers]) if (o) g.scene.remove(o);
    this.rv = null; this.van = null; this.helpers.length = 0;
  }

  update(dt) {
    if (this.timer > 0) {
      this.timer -= dt;
      if (this.timer <= 0 && this.stage > 0 && this.stage < 6) {
        this.game.hud.notify('Время работы вышло — дилер отменил заказ');
        this.stage = 0; this.game.waypoint = null; this.cleanup();
      }
    }
    if (this.stage === 3 && this.rv) {
      const p = this.game.player.position;
      const before = this._rvPrev || p;
      this.driveDist += Math.min(4, Math.hypot(p.x - before.x, p.z - before.z));
      this._rvPrev = p.clone();
      if (this.driveDist > 2000) this.game.hud.notify('Прогнал 2 км по трассе — ищи фургон дилера на обочине');
    }
  }
}
