// pva.js — ПВО «Оса»: подбор в пустыне, установка, пульт, захват цели и самонаводящаяся ракета
import * as THREE from 'three';

const PICKUP_POS = { x: 896, z: 868 };

function mat(color, rough = 0.65, metal = 0.35) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function box(g, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  g.add(mesh);
  return mesh;
}

function cyl(g, rt, rb, h, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  g.add(mesh);
  return mesh;
}

// Модель комплекса «Оса» (перед — +Z). Возвращает { group, turret, launcher, radar, tubes }
function buildOsaModel() {
  const group = new THREE.Group();
  const olive = mat(0x3d4a2c, 0.72, 0.22);
  const oliveD = mat(0x2b3420, 0.78, 0.2);
  const dark = mat(0x15181c, 0.85, 0.15);
  const steel = mat(0x555c63, 0.4, 0.75);
  const rubber = mat(0x0d0e10, 0.95, 0.02);
  const cyan = new THREE.MeshBasicMaterial({ color: 0x63f1ff });
  const red = mat(0xb5302a, 0.5, 0.3);

  // шасси и колёса
  box(group, 2.5, 0.62, 5.3, olive, 0, 1.0, 0);
  box(group, 2.1, 0.42, 4.9, oliveD, 0, 0.62, 0);
  for (const sx of [-1, 1]) for (const sz of [-1.75, 0, 1.75]) {
    cyl(group, 0.54, 0.54, 0.44, rubber, sx * 1.28, 0.54, sz, 0, 0, Math.PI / 2, 14);
    cyl(group, 0.24, 0.24, 0.48, steel, sx * 1.28, 0.54, sz, 0, 0, Math.PI / 2, 10);
  }
  // неоновые полосы
  box(group, 0.05, 0.08, 4.4, cyan, -1.27, 1.12, 0);
  box(group, 0.05, 0.08, 4.4, cyan, 1.27, 1.12, 0);
  // фары
  box(group, 0.3, 0.16, 0.08, new THREE.MeshBasicMaterial({ color: 0xffe6a0 }), -0.75, 1.05, 2.67);
  box(group, 0.3, 0.16, 0.08, new THREE.MeshBasicMaterial({ color: 0xffe6a0 }), 0.75, 1.05, 2.67);

  // башня
  const turret = new THREE.Group();
  turret.position.set(0, 1.32, -0.15);
  group.add(turret);
  cyl(turret, 0.95, 1.15, 0.42, oliveD, 0, 0.2, 0, 0, 0, 0, 12);
  box(turret, 1.9, 0.82, 1.9, olive, 0, 0.8, -0.1);
  box(turret, 1.3, 0.3, 0.5, steel, 0, 1.32, 0.3);

  // пусковая установка (4 направляющие)
  const launcher = new THREE.Group();
  launcher.position.set(0, 1.25, 0.55);
  launcher.rotation.x = -0.42;
  turret.add(launcher);
  box(launcher, 1.2, 0.92, 1.5, oliveD, 0, 0.2, 0.2);
  const tubes = [];
  for (const sx of [-0.3, 0.3]) for (const sy of [0.02, 0.4]) {
    cyl(launcher, 0.17, 0.17, 2.5, steel, sx, sy, 1.35, Math.PI / 2, 0, 0, 10);
    cyl(launcher, 0.17, 0.17, 0.06, dark, sx, sy, 2.61, Math.PI / 2, 0, 0, 10);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 8), red);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(sx, sy, 2.82);
    launcher.add(tip);
    tubes.push(new THREE.Vector3(sx, sy, 2.8));
  }

  // РЛС
  const radar = new THREE.Group();
  radar.position.set(0, 1.5, -0.85);
  turret.add(radar);
  box(radar, 0.14, 0.6, 0.14, steel, 0, 0.3, 0);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 16), steel);
  dish.rotation.x = Math.PI / 2 - 0.35;
  dish.position.set(0, 0.82, -0.08);
  radar.add(dish);
  box(radar, 0.5, 0.08, 0.08, cyan, 0, 0.82, 0.02);

  // антенна
  cyl(group, 0.025, 0.025, 2.2, steel, -0.9, 2.2, -2.1, 0, 0, 0, 6);
  return { group, turret, launcher, radar, tubes };
}

export class PVASystem {
  constructor(game) {
    this.game = game;
    this.units = [];
    this.missiles = [];
    this.puffPool = [];
    this.puffs = [];
    this.built = false;
    this.hasPVA = false;
    this.pickup = null;
    this.occupied = null;
    this.lockTarget = null;
    this.lockT = 0;
    this.locked = false;
    this.fireCd = 0;
    this.ammo = 6;
    this.reloadT = 0;
    this._v = new THREE.Vector3();
    this._hud = null;
    game.pvaUnits = this.units;
    game.pvaMissiles = this.missiles;
  }

  build() {
    if (this.built) return;
    this.built = true;
    const g = this.game;
    g._fxInit?.();
    this._buildStyles();
    // комплекс в пустыне (у лагеря)
    const y = g.world.groundHeight(PICKUP_POS.x, PICKUP_POS.z);
    const m = buildOsaModel();
    m.group.position.set(PICKUP_POS.x, y, PICKUP_POS.z);
    m.group.rotation.y = 0.6;
    g.scene.add(m.group);
    this.pickup = m.group;
    // маркер-маяк
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 26, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x63f1ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.position.set(0, 15, 0);
    this.pickup.add(beacon);
    this.pickupBeacon = beacon;
  }

  _buildStyles() {
    if (document.getElementById('pva-style')) return;
    const st = document.createElement('style');
    st.id = 'pva-style';
    st.textContent = `
      #pva-hud { position: fixed; inset: 0; z-index: 24; pointer-events: none; display: none; font-family: "Bahnschrift","Segoe UI",sans-serif; color: #eaf7ff; }
      #pva-hud.on { display: block; }
      #pva-hud .pva-cross { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; transform: translate(-50%,-50%); }
      #pva-hud .pva-cross::before, #pva-hud .pva-cross::after { content: ""; position: absolute; background: #7df0ff; box-shadow: 0 0 8px #2bd8ff; }
      #pva-hud .pva-cross::before { left: 50%; top: 0; width: 2px; height: 100%; transform: translateX(-50%); }
      #pva-hud .pva-cross::after { top: 50%; left: 0; height: 2px; width: 100%; transform: translateY(-50%); }
      #pva-hud .pva-box { position: absolute; left: 0; top: 0; border: 2px solid #ffd15c; border-radius: 4px; box-shadow: 0 0 12px rgba(255,209,92,.7), inset 0 0 12px rgba(255,209,92,.25); display: none; transition: border-color .15s; }
      #pva-hud .pva-box.locked { border-color: #ff5a4a; box-shadow: 0 0 16px rgba(255,90,74,.85), inset 0 0 14px rgba(255,90,74,.3); }
      #pva-hud .pva-box .pva-tag { position: absolute; left: -2px; top: -24px; white-space: nowrap; font-size: 11px; letter-spacing: 2px; font-weight: 800; padding: 3px 8px; background: rgba(8,12,22,.82); border: 1px solid rgba(125,240,255,.4); border-radius: 4px; color: #9ff3ff; }
      #pva-hud .pva-box.locked .pva-tag { color: #ffb0a4; border-color: rgba(255,90,74,.7); }
      #pva-hud .pva-bar { position: absolute; left: 0; right: 0; bottom: -10px; height: 4px; background: rgba(8,12,22,.8); border-radius: 2px; overflow: hidden; }
      #pva-hud .pva-bar i { display: block; height: 100%; width: 0%; background: linear-gradient(90deg,#7df0ff,#ffd15c); }
      #pva-hud .pva-panel { position: absolute; left: 50%; bottom: 152px; transform: translateX(-50%); text-align: center; padding: 8px 18px; border-radius: 10px; background: linear-gradient(180deg,rgba(10,16,28,.86),rgba(6,10,18,.92)); border: 1px solid rgba(125,240,255,.35); box-shadow: 0 10px 30px rgba(0,0,0,.5); min-width: 280px; }
      #pva-hud .pva-title { font-size: 10px; letter-spacing: 3px; color: #7df0ff; }
      #pva-hud .pva-status { font-size: 15px; font-weight: 800; letter-spacing: 2px; margin-top: 3px; }
      #pva-hud .pva-status.lock { color: #ffd15c; }
      #pva-hud .pva-status.ready { color: #ff7a6a; }
      #pva-hud .pva-status.none { color: #8ea8bd; }
      #pva-hud .pva-help { font-size: 10px; letter-spacing: 1.6px; color: #8ea8bd; margin-top: 4px; }
      #pva-hud .pva-ammo { position: absolute; right: 32px; bottom: 190px; text-align: right; font-size: 12px; letter-spacing: 2px; color: #9ff3ff; }
      #pva-hud .pva-ammo b { font-size: 26px; color: #ffd15c; display: block; }
    `;
    document.head.appendChild(st);
    const el = document.createElement('div');
    el.id = 'pva-hud';
    el.innerHTML = `<div class="pva-cross"></div>
      <div class="pva-box"><div class="pva-tag"></div><div class="pva-bar"><i></i></div></div>
      <div class="pva-panel"><div class="pva-title">ПВО «ОСА» · ПУЛЬТ ОПЕРАТОРА</div><div class="pva-status none">ПОИСК ЦЕЛИ</div><div class="pva-help">НАВЕДИСЬ НА ЦЕЛЬ · ЛКМ — ПУСК · F — ВЫЙТИ</div></div>
      <div class="pva-ammo">РАКЕТЫ<b>6</b></div>`;
    document.body.appendChild(el);
    this._hud = {
      root: el,
      box: el.querySelector('.pva-box'),
      tag: el.querySelector('.pva-tag'),
      bar: el.querySelector('.pva-bar i'),
      status: el.querySelector('.pva-status'),
      ammo: el.querySelector('.pva-ammo b'),
    };
  }

  // ------------------------------------------------------------ размещение / пульт

  onKeyF() {
    const g = this.game, p = g.player;
    if (this.occupied) { this.exit(); return true; }
    if (!this.built) return false;
    if (p.inVehicle || g.flight) return false;
    // сесть за ближайший свободный комплекс
    const near = this.nearestUnit(p.position, 6.5);
    if (near) { this.enter(near); return true; }
    // поставить из инвентаря, если выбран слот ПВО
    if (p.weapon === 'pva' && this.hasPVA) { this.place(); return true; }
    return false;
  }

  onKeyE() {
    const g = this.game, p = g.player;
    if (this.occupied) return false;
    const near = this.nearestUnit(p.position, 6.0);
    if (!near) return false;
    // свернуть комплекс обратно в инвентарь
    this._removeUnit(near);
    this.hasPVA = true;
    g.hud.setPVAOwned?.(true);
    g.hud.notify('ПВО «Оса» свёрнута в инвентарь — Tab → ТЯЖЁЛОЕ → ОСА');
    g.audio.pickup?.() || g.audio.cash?.();
    return true;
  }

  nearestUnit(pos, maxD) {
    let best = null, bd = maxD;
    for (const u of this.units) {
      const d = Math.hypot(pos.x - u.group.position.x, pos.z - u.group.position.z);
      if (d < bd && !u.occupied) { bd = d; best = u; }
    }
    return best;
  }

  place() {
    const g = this.game, p = g.player;
    const fx = Math.sin(g.yaw), fz = Math.cos(g.yaw);
    const x = p.position.x + fx * 3.2, z = p.position.z + fz * 3.2;
    if (g.world.isWater(x, z)) { g.hud.notify('Здесь вода — ПВО не поставить'); return; }
    const y = g.world.groundHeight(x, z);
    const model = buildOsaModel();
    model.group.position.set(x, y, z);
    model.group.rotation.y = g.yaw + Math.PI;
    g.scene.add(model.group);
    const col = { minX: x - 1.6, maxX: x + 1.6, minZ: z - 2.9, maxZ: z + 2.9, top: y + 4.2, minY: y };
    g.world.colliders.push(col);
    const unit = {
      group: model.group, turret: model.turret, launcher: model.launcher, radar: model.radar, tubes: model.tubes,
      occupied: false, collider: col, baseYaw: g.yaw + Math.PI, ammo: 6, reloadT: 0,
    };
    this.units.push(unit);
    this.hasPVA = false;
    g.hud.setPVAOwned?.(false);
    if (p.weapon === 'pva') g.switchWeapon('pistol');
    g.hud.notify('ПВО «Оса» установлена! F — сесть за пульт, E — свернуть');
    g.audio.horn?.();
  }

  _removeUnit(unit) {
    const g = this.game;
    g.scene.remove(unit.group);
    const ci = g.world.colliders.indexOf(unit.collider);
    if (ci >= 0) g.world.colliders.splice(ci, 1);
    const ui = this.units.indexOf(unit);
    if (ui >= 0) this.units.splice(ui, 1);
    if (this.occupied === unit) this.exit();
  }

  enter(unit) {
    const g = this.game, p = g.player;
    if (unit.occupied) return;
    unit.occupied = true;
    this.occupied = unit;
    this.lockTarget = null; this.lockT = 0; this.locked = false; this.fireCd = 0;
    this.ammo = unit.ammo;
    g.danceTimer = 0;
    p.vel.set(0, 0, 0);
    p.group.visible = false;
    g.camDistTarget = 9.5;
    g.audio.doorClose?.();
    g.hud.notify('Пульт ПВО «Оса»: наведись на цель до захвата, ЛКМ — пуск, F — выйти');
    if (this._hud) this._hud.root.classList.add('on');
  }

  exit() {
    const g = this.game, p = g.player;
    const unit = this.occupied;
    if (!unit) return;
    unit.occupied = false;
    unit.ammo = this.ammo;
    this.occupied = null;
    this.lockTarget = null; this.locked = false; this.lockT = 0;
    const side = new THREE.Vector3(Math.cos(unit.group.rotation.y), 0, -Math.sin(unit.group.rotation.y));
    const ex = unit.group.position.x + side.x * 3.2, ez = unit.group.position.z + side.z * 3.2;
    p.position.set(ex, g.world.groundHeight(ex, ez), ez);
    p.group.visible = !g.firstPerson;
    g.camDistTarget = 7.2;
    g.audio.doorOpen?.();
    if (this._hud) this._hud.root.classList.remove('on');
  }

  // ------------------------------------------------------------ цели

  _targets() {
    const g = this.game;
    const out = [];
    for (const tk of [g.personalTank, g.tank, ...(g.baseTanks || [])]) {
      if (!tk || tk.wrecked) continue;
      out.push({ kind: 'tank', label: 'ТАНК', obj: tk, radius: 4.2, pos: () => this._v.copy(tk.group.position).setY(tk.group.position.y + 1.5).clone() });
    }
    for (const pl of g.planes || []) {
      if (!pl || pl.wrecked) continue;
      out.push({ kind: 'plane', label: 'САМОЛЁТ', obj: pl, radius: 5.0, pos: () => this._v.copy(pl.group.position).setY(pl.group.position.y + 1.2).clone() });
    }
    for (const a of g.airliners || []) {
      if (!a || a.wrecked || a.dead) continue;
      out.push({ kind: 'airliner', label: 'БОИНГ', obj: a, radius: 12, pos: () => a.group.position.clone() });
    }
    for (const h of g.helis || []) {
      if (!h || h.dead) continue;
      out.push({ kind: 'heli', label: 'ВЕРТОЛЁТ', obj: h, radius: 4.2, pos: () => h.group.position.clone() });
    }
    return out;
  }

  _alive(t) {
    const o = t.obj;
    if (!o) return false;
    if (t.kind === 'tank' || t.kind === 'plane') return !o.wrecked;
    if (t.kind === 'airliner') return !o.wrecked && !o.dead;
    if (t.kind === 'heli') return !o.dead;
    return true;
  }

  _camDir() {
    const g = this.game;
    return new THREE.Vector3(
      Math.sin(g.yaw) * Math.cos(g.pitch),
      Math.sin(g.pitch),
      Math.cos(g.yaw) * Math.cos(g.pitch)
    ).normalize();
  }

  updateOccupied(dt) {
    const g = this.game, p = g.player, unit = this.occupied;
    if (!unit) return;
    p.position.copy(unit.group.position);
    p.vel.set(0, 0, 0);
    p.aiming = false;
    if (g.danceTimer > 0) g.stopDance?.();
    // башня и пусковая установка следуют за взглядом
    unit.turret.rotation.y = g.yaw - unit.baseYaw;
    unit.launcher.rotation.x = -Math.max(-0.15, Math.min(1.05, g.pitch + 0.38));
    unit.radar.rotation.y += dt * 2.4;
    g.updateCamera(dt, unit.group.position.clone().add(new THREE.Vector3(0, 3.3, 0)), true);

    const camPos = g.camera.position;
    const dir = this._camDir();
    const targets = this._targets();
    let best = null, bestDot = Math.cos(0.24);
    let keep = null;
    for (const t of targets) {
      const tp = t.pos();
      const to = tp.sub(camPos);
      const dist = to.length();
      if (dist < 8 || dist > 1600) continue;
      const dot = to.multiplyScalar(1 / dist).dot(dir);
      if (this.lockTarget && this.lockTarget.kind === t.kind && this.lockTarget.obj === t.obj && dot > Math.cos(0.36)) keep = { t, dot, dist, tp: t.pos() };
      if (dot > bestDot) { bestDot = dot; best = { t, dot, dist, tp: t.pos() }; }
    }
    const pick = keep || best;
    if (pick) {
      if (this.lockTarget && this.lockTarget.kind === pick.t.kind && this.lockTarget.obj === pick.t.obj) {
        this.lockT = Math.min(1, this.lockT + dt / 0.85);
      } else {
        this.lockTarget = pick.t;
        this.lockT = 0;
      }
      this.locked = this.lockT >= 1;
    } else {
      this.lockTarget = null; this.lockT = 0; this.locked = false;
    }

    // перезарядка
    if (this.fireCd > 0) this.fireCd = Math.max(0, this.fireCd - dt);
    if (this.ammo <= 0) {
      this.reloadT += dt;
      if (this.reloadT >= 3.2) { this.ammo = 6; this.reloadT = 0; unit.ammo = 6; g.hud.notify('ПВО «Оса»: боекомплект пополнен'); }
    }
    // пуск
    if (this.locked && g.mouse.left && this.fireCd <= 0 && this.ammo > 0) {
      this._launch(unit, this.lockTarget);
      this.ammo--;
      this.fireCd = 1.15;
      g.mouse.left = false;
    }
    this._updateHud(pick, dt);
  }

  _updateHud(pick, dt) {
    const g = this.game;
    const h = this._hud;
    if (!h) return;
    h.ammo.textContent = this.ammo > 0 ? String(this.ammo) : 'ПЕРЕЗАРЯДКА';
    if (!pick) {
      h.box.style.display = 'none';
      h.status.textContent = 'ПОИСК ЦЕЛИ';
      h.status.className = 'pva-status none';
      return;
    }
    const tp = pick.tp.clone();
    tp.project(g.camera);
    if (tp.z > 1 || tp.z < -1) { h.box.style.display = 'none'; return; }
    const w = window.innerWidth, hh = window.innerHeight;
    const sx = (tp.x * 0.5 + 0.5) * w, sy = (-tp.y * 0.5 + 0.5) * hh;
    const fovK = Math.max(0.55, Math.min(2.6, 420 / pick.dist));
    const size = Math.max(42, Math.min(280, pick.t.radius * fovK * 2.4));
    h.box.style.display = 'block';
    h.box.style.left = `${(sx - size / 2).toFixed(1)}px`;
    h.box.style.top = `${(sy - size / 2).toFixed(1)}px`;
    h.box.style.width = `${size.toFixed(1)}px`;
    h.box.style.height = `${size.toFixed(1)}px`;
    h.box.classList.toggle('locked', this.locked);
    h.tag.textContent = `${pick.t.label} · ${Math.round(pick.dist)} М`;
    h.bar.style.width = `${Math.round(this.lockT * 100)}%`;
    if (this.locked) {
      h.status.textContent = this.ammo > 0 ? `ЦЕЛЬ ЗАХВАЧЕНА · ЛКМ — ПУСК` : 'ПЕРЕЗАРЯДКА...';
      h.status.className = 'pva-status ready';
    } else {
      h.status.textContent = `ЗАХВАТ ЦЕЛИ ${Math.round(this.lockT * 100)}%`;
      h.status.className = 'pva-status lock';
    }
  }

  // ------------------------------------------------------------ ракета

  _launch(unit, target) {
    const g = this.game;
    const dir = this._camDir();
    const origin = unit.group.position.clone().add(new THREE.Vector3(0, 3.2, 0)).addScaledVector(dir, 1.6);
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.2, 10), mat(0x5a5f66, 0.45, 0.6));
    body.rotation.x = Math.PI / 2;
    grp.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.55, 10), mat(0xb5302a, 0.45, 0.3));
    nose.rotation.x = Math.PI / 2;
    nose.position.z = 1.36;
    grp.add(nose);
    const finMat = mat(0x2b2f35, 0.7, 0.3);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.5), finMat);
      f.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, -0.86);
      f.rotation.z = a - Math.PI / 2;
      grp.add(f);
    }
    if (g._fxSmokeTex) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: g._fxSmokeTex, color: 0xffb347, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(2.0, 2.0, 1);
      glow.position.z = -1.25;
      grp.add(glow);
    }
    grp.position.copy(origin);
    grp.lookAt(origin.clone().add(dir));
    g.scene.add(grp);
    const m = {
      group: grp,
      pos: origin.clone(),
      dir: dir.clone(),
      speed: 18,
      life: 15,
      target,
      trailT: 0,
    };
    this.missiles.push(m);
    g.audio.shot?.('rifle');
    g.camShake = Math.max(g.camShake || 0, 0.22);
    g.hud.notify(`ПВО «Оса»: пуск по цели ${target.label}!`);
  }

  _puff(pos) {
    const g = this.game;
    let sp = this.puffPool.pop();
    if (!sp) {
      const m = new THREE.SpriteMaterial({ map: g._fxSmokeTex, color: 0xd8dde2, transparent: true, opacity: 0.55, depthWrite: false, fog: false });
      const sprite = new THREE.Sprite(m);
      g.scene.add(sprite);
      sp = { sprite, mat: m };
    }
    sp.sprite.visible = true;
    sp.sprite.position.copy(pos);
    sp.mat.opacity = 0.55;
    sp.sprite.scale.setScalar(1.6 + Math.random() * 0.8);
    this.puffs.push({ sp, t: 0, life: 0.8 });
  }

  update(dt) {
    const g = this.game;
    if (!this.built && g.world) this.build();
    if (!this.built) return;
    const step = Math.min(dt, 0.05);

    // подбор комплекса в пустыне
    if (this.pickup && this.pickup.visible) {
      this.pickupBeacon.rotation.y += step * 0.8;
      if (!this.hasPVA && !this.occupied && !g.player.inVehicle) {
        const pp = g.player.position, gp = this.pickup.position;
        if (Math.hypot(pp.x - gp.x, pp.z - gp.z) < 5.2) {
          this.hasPVA = true;
          this.pickup.visible = false;
          g.hud.setPVAOwned?.(true);
          g.hud.notify('ПВО «Оса» в инвентаре! Tab → ТЯЖЁЛОЕ → ОСА, F — поставить');
          g.audio.pickup?.() || g.audio.cash?.();
        }
      }
    }
    // анимация РЛС у свободных комплексов
    for (const u of this.units) {
      if (!u.occupied) u.radar.rotation.y += step * 1.1;
    }
    this.updateMissiles(step);
    // дымный след
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.t += step;
      const k = p.t / p.life;
      p.sp.mat.opacity = Math.max(0, 0.55 * (1 - k));
      p.sp.sprite.scale.setScalar((1.6 + k * 3.4));
      p.sp.sprite.position.y += step * 1.4;
      if (k >= 1) {
        p.sp.sprite.visible = false;
        this.puffPool.push(p.sp);
        this.puffs.splice(i, 1);
      }
    }
  }

  updateMissiles(dt) {
    const g = this.game;
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.life -= dt;
      let tp = null;
      if (m.target && this._alive(m.target)) tp = m.target.pos();
      if (tp) {
        const to = tp.clone().sub(m.pos);
        const dist = to.length();
        const desired = to.multiplyScalar(1 / (dist || 1));
        m.speed = Math.min(135, m.speed + 95 * dt);
        const turn = Math.min(1, dt * (dist < 40 ? 8.5 : 4.8));
        m.dir.lerp(desired, turn).normalize();
        if (dist < 4.6) {
          g.spawnExplosion(m.pos.clone(), 13, 420, true);
          this._disposeMissile(i);
          continue;
        }
      } else {
        m.speed = Math.min(135, m.speed + 95 * dt);
      }
      m.pos.addScaledVector(m.dir, m.speed * dt);
      m.group.position.copy(m.pos);
      m.group.lookAt(m.pos.clone().add(m.dir));
      m.trailT -= dt;
      if (m.trailT <= 0) { m.trailT = 0.035; this._puff(m.pos.clone().addScaledVector(m.dir, -1.2)); }
      const gy = g.world.groundHeight(m.pos.x, m.pos.z);
      const hitGround = m.pos.y <= gy + 0.25;
      const hitBox = g.raycastColliders ? (() => {
        const prev = m.pos.clone().addScaledVector(m.dir, -m.speed * dt);
        const cb = g.raycastColliders(prev, m.dir, m.speed * dt + 0.4);
        return cb !== null;
      })() : false;
      if (hitGround || hitBox || m.life <= 0) {
        const pos = m.pos.clone();
        if (hitGround) pos.y = gy + 0.3;
        g.spawnExplosion(pos, 13, 420, true);
        this._disposeMissile(i);
      }
    }
  }

  _disposeMissile(i) {
    const m = this.missiles[i];
    this.game.scene.remove(m.group);
    this.missiles.splice(i, 1);
  }
}
