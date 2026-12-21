// hud.js — HUD «NEON COAST 5»: плашка игрока, квадратная миникарта, большая карта с фильтрами, хотбар оружия
import { CITY, CITY_LAND } from './world.js';
import { coastPolygon } from './coast.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TAU = Math.PI * 2;

const WEAPON_SLOTS = [
  ['1', 'ПИСТОЛЕТ'],
  ['2', 'ПП'],
  ['3', 'ДРОБОВИК'],
  ['4', 'АВТОМАТ'],
  ['5', 'СНАЙПЕР'],
  ['6', 'РПГ'],
  ['7', 'МИНИГАН'],
  ['8', 'ОСА'],
];

export class HUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      wanted: document.getElementById('wanted'),
      cash: document.getElementById('cash'),
      clock: document.getElementById('clock'),
      district: document.getElementById('district'),
      mission: document.getElementById('mission'),
      missionTitle: document.getElementById('mission-title'),
      missionText: document.getElementById('mission-text'),
      missionTime: document.getElementById('mission-time'),
      hp: document.querySelector('.bar.hp i'),
      ar: document.querySelector('.bar.ar i'),
      spd: document.getElementById('spd'),
      speedo: document.getElementById('speedo'),
      gear: document.getElementById('gear'),
      tach: document.getElementById('tach'),
      tachFill: document.getElementById('tach-fill'),
      weapon: document.getElementById('weapon'),
      wname: document.getElementById('wname'),
      ammo: document.getElementById('ammo'),
      wres: document.getElementById('wres'),
      crosshair: document.getElementById('crosshair'),
      notify: document.getElementById('notify'),
      hint: document.getElementById('hint'),
      minimap: document.getElementById('minimap'),
      hotbar: document.getElementById('hotbar'),
      plate: document.getElementById('plate'),
      plateAva: document.getElementById('plate-ava'),
      plateLetter: document.getElementById('plate-letter'),
      plateName: document.getElementById('plate-name'),
      plateRole: document.getElementById('plate-role'),
      plateId: document.getElementById('plate-id'),
      menu: document.getElementById('menu'),
      loading: document.getElementById('loading'),
      bar: document.getElementById('bar'),
      loadmsg: document.getElementById('loadmsg'),
      bigmap: document.getElementById('bigmap'),
      bmCanvas: document.getElementById('bm-canvas'),
      bmCoords: document.getElementById('bm-coords'),
      compass: document.getElementById('compass'),
      compassNeedle: document.getElementById('compass-needle'),
      compassDist: document.getElementById('compass-dist'),
      lowhp: document.getElementById('lowhp'),
      dmgDir: document.getElementById('dmg-dir'),
    };
    this.ctx = this.el.minimap.getContext('2d');
    this.bmCtx = this.el.bmCanvas.getContext('2d');
    this.mapFilters = { poi: true, traffic: true, police: true, mission: true, labels: true, water: true };
    this.bmFilters = document.getElementById('bm-filters');
    if (this.bmFilters) {
      this.bmFilters.querySelectorAll('button[data-f]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const f = btn.dataset.f;
          if (!(f in this.mapFilters)) return;
          this.mapFilters[f] = !this.mapFilters[f];
          btn.classList.toggle('on', this.mapFilters[f]);
          if (this._game) this.drawBigMap(this._game);
        });
      });
    }
    this.bmView = { zoom: 1, cx: 0, cz: 0, mars: false };
    this.bmDrag = null;
    this._bmBind();
    this.el.bmCanvas.addEventListener('wheel', (e) => {
      if (!this._game || !this.bigMapOpen) return;
      e.preventDefault();
      const r = this.el.bmCanvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * this.el.bmCanvas.width;
      const my = (e.clientY - r.top) / r.height * this.el.bmCanvas.height;
      const v = this.bmView;
      const t = this._bmTransform();
      const wx = (mx - t.ox) / t.s, wz = (my - t.oy) / t.s;
      const k = e.deltaY < 0 ? 1.22 : 1 / 1.22;
      v.zoom = Math.max(0.75, Math.min(7, v.zoom * k));
      if (!v.mars) {
        const t2 = this._bmTransform();
        v.cx += wx - (mx - t2.ox) / t2.s;
        v.cz += wz - (my - t2.oy) / t2.s;
        this._bmClamp();
      }
      this.drawBigMap(this._game);
    }, { passive: false });
    this.el.bmCanvas.addEventListener('mousedown', (e) => {
      if (!this._game || !this.bigMapOpen) return;
      const r = this.el.bmCanvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * this.el.bmCanvas.width;
      const my = (e.clientY - r.top) / r.height * this.el.bmCanvas.height;
      this.bmDrag = { mx, my, cx: this.bmView.cx, cz: this.bmView.cz, moved: false };
    });
    window.addEventListener('mousemove', (e) => {
      if (!this.bmDrag || !this.bigMapOpen) return;
      const r = this.el.bmCanvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * this.el.bmCanvas.width;
      const my = (e.clientY - r.top) / r.height * this.el.bmCanvas.height;
      const dx = mx - this.bmDrag.mx, dy = my - this.bmDrag.my;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.bmDrag.moved = true;
      if (!this.bmDrag.moved) return;
      const t = this._bmTransform();
      this.bmView.cx = this.bmDrag.cx - dx / t.s;
      this.bmView.cz = this.bmDrag.cz - dy / t.s;
      this._bmClamp();
      this.drawBigMap(this._game);
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.bmDrag || !this.bigMapOpen) { this.bmDrag = null; return; }
      const drag = this.bmDrag;
      this.bmDrag = null;
      if (drag.moved || !this._game) return;
      const r = this.el.bmCanvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width * this.el.bmCanvas.width;
      const my = (e.clientY - r.top) / r.height * this.el.bmCanvas.height;
      const t = this._bmTransform();
      const wx = (mx - t.ox) / t.s, wz = (my - t.oy) / t.s;
      if (this.bmView.mars) {
        this._game.hud.notify('Марс: метка GPS недоступна на другой планете');
        return;
      }
      this._game.waypoint = { x: wx, z: wz };
      this._game.hud.notify('Точка на карте поставлена — компас ведёт к ней');
      this.drawBigMap(this._game);
    });
    this.stars = [];
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.className = 'star';
      s.textContent = '★';
      this.el.wanted.appendChild(s);
      this.stars.push(s);
    }
    this.slots = [];
    for (const [num, label] of WEAPON_SLOTS) {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<b>${num}</b><span>${label}</span>`;
      this.el.hotbar.appendChild(d);
      this.slots.push(d);
    }
    this.setPVAOwned(false);
    this._wanted = -1;
    this._cash = -1;
    this._hp = -1;
    this._ar = -1;
    this._charId = null;
    this._weaponKey = null;
    this.bigMapOpen = false;
    this._game = null;
    this.mapScale = 0.26;
    this._starsEl = this.el.wanted;
  }

  show(on) { this.el.hud.classList.toggle('on', on); }

  setCharacter(def) {
    if (!def || this._charId === def.id) return;
    this._charId = def.id;
    this.el.plateName.textContent = def.name;
    this.el.plateRole.textContent = def.role;
    this.el.plateLetter.textContent = def.name.replace(/[^А-ЯЁA-Z]/g, '').charAt(0) || '?';
    this.el.plateId.textContent = def.id === 'ludma' ? 'ID 6667' : def.id === 'chop' ? 'ID 0001' : 'ID 228';
    const c = def.color || '#6fe9ff';
    this.el.plateAva.style.background = `linear-gradient(135deg, ${c}, #ff6ade)`;
    this.el.plateAva.style.boxShadow = `0 0 20px -2px ${c}`;
    this.el.plate.style.borderColor = c;
    this.el.plate.style.boxShadow = `0 8px 28px rgba(0,0,0,.45), 0 0 26px -12px ${c}`;
  }

  setWanted(n) {
    n = clamp(Math.round(n), 0, 6);
    if (n === this._wanted) return;
    this._wanted = n;
    this.stars.forEach((s, i) => s.classList.toggle('on', i < n));
    this.el.wanted.style.filter = n >= 5 ? 'drop-shadow(0 0 10px rgba(255,60,40,.9))' : 'none';
    if (n === 0) this.el.wanted.classList.remove('searching');
  }

  setSearching(on) {
    this.el.wanted.classList.toggle('searching', !!on);
  }

  setCash(v) {
    v = Math.floor(v);
    if (v === this._cash) return;
    this._cash = v;
    this.el.cash.textContent = v.toLocaleString('ru-RU') + ' TC';
  }

  setHealth(hp, armor, max = 100) {
    const h = clamp(hp / (max || 100), 0, 1);
    const a = clamp(armor / 100, 0, 1);
    const low = h > 0 && h < 0.32;
    if (low !== this._lowhp) {
      this._lowhp = low;
      if (this.el.lowhp) this.el.lowhp.classList.toggle('on', low);
    }
    if (Math.abs(h - this._hp) > 0.002) {
      this._hp = h;
      this.el.hp.style.transform = `scaleX(${h})`;
      this.el.hp.style.background = h > 0.35
        ? 'linear-gradient(90deg,#2fd67c,#9dffc4)'
        : 'linear-gradient(90deg,#e04a4a,#ff9a9a)';
    }
    if (Math.abs(a - this._ar) > 0.002) {
      this._ar = a;
      this.el.ar.style.transform = `scaleX(${a})`;
    }
  }

  setSpeed(active, kmh, gear = '1', rpm = 0) {
    if (this._spdActive !== active) { this._spdActive = active; this.el.speedo.classList.toggle('on', active); }
    if (active) {
      const v = String(Math.round(kmh));
      if (this._spdVal !== v) { this._spdVal = v; this.el.spd.textContent = v; }
      if (this.el.gear && this._gearVal !== gear) { this._gearVal = gear; this.el.gear.textContent = gear; }
      const r = Math.max(0.04, Math.min(1, rpm));
      const rq = Math.round(r * 40) / 40;
      if (this.el.tachFill && this._rpmVal !== rq) {
        this._rpmVal = rq;
        this.el.tachFill.style.transform = `scaleX(${rq})`;
        this.el.tachFill.style.background = rq > 0.86
          ? 'linear-gradient(90deg,#ff5a3c,#ffd15c)'
          : 'linear-gradient(90deg,#31d6ff,#9dffc4)';
      }
    }
  }

  setWeapon(active, ammo, reserve, name = 'ПИСТОЛЕТ') {
    if (this._wpnActive !== active) { this._wpnActive = active; this.el.weapon.classList.toggle('on', active); }
    if (!active) return;
    if (this.el.wname.textContent !== name) this.el.wname.textContent = name;
    if (this.el.ammo.textContent !== String(ammo)) this.el.ammo.textContent = String(ammo);
    if (this.el.wres.textContent !== String(reserve)) this.el.wres.textContent = String(reserve);
    const low = ammo <= 3;
    if (this._wpnLow !== low) { this._wpnLow = low; this.el.weapon.classList.toggle('low', low); }
  }

  setWeaponSlot(key) {
    if (this._weaponKey === key) return;
    this._weaponKey = key;
    const keys = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'rpg', 'minigun', 'pva'];
    const idx = keys.indexOf(key);
    this.slots.forEach((s, i) => s.classList.toggle('on', i === idx));
  }

  setPVAOwned(on) {
    const slot = this.slots[7];
    if (slot) slot.classList.toggle('locked', !on);
  }

  setCrosshair(on) {
    if (this._cross === on) return;
    this._cross = on;
    this.el.crosshair.classList.toggle('on', on);
  }

  setClock(hours) {
    const h = Math.floor(hours) % 24;
    const m = Math.floor((hours - Math.floor(hours)) * 60);
    const s = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    if (s === this._clockStr) return;
    this._clockStr = s;
    this.el.clock.textContent = s;
  }

  setDistrict(name) {
    if (!this.el.district || !name || name === this._district) return;
    this._district = name;
    this.el.district.textContent = name;
  }

  setMission(title, text, time = '') {
    if (!title) { this.el.mission.classList.remove('on'); return; }
    this.el.mission.classList.add('on');
    this.el.missionTitle.textContent = title;
    this.el.missionText.textContent = text;
    this.el.missionTime.textContent = time;
  }

  notify(text) {
    const d = document.createElement('div');
    d.textContent = text;
    this.el.notify.appendChild(d);
    setTimeout(() => {
      d.style.transition = 'opacity .4s, transform .4s';
      d.style.opacity = '0';
      d.style.transform = 'translateX(10px)';
      setTimeout(() => d.remove(), 420);
    }, 3000);
    while (this.el.notify.children.length > 4) this.el.notify.firstChild.remove();
  }

  hint(text, seconds = 3.5) {
    this.el.hint.innerHTML = text;
    this.el.hint.classList.add('on');
    this._hintTimer = seconds;
  }

  update(dt) {
    if (this._hintTimer > 0) {
      this._hintTimer -= dt;
      if (this._hintTimer <= 0) this.el.hint.classList.remove('on');
    }
  }

  toggleBigMap(game) {
    this._game = game;
    this.bigMapOpen = !this.bigMapOpen;
    this.el.bigmap.classList.toggle('hidden', !this.bigMapOpen);
    if (this.bigMapOpen) this.drawBigMap(game);
  }

  // вспышка на экране: белая — хедшот/крит, красная — урон игроку
  hitFlash(color = 'rgba(255,255,255,.32)') {
    let el = this._flashEl;
    if (!el) {
      el = document.createElement('div');
      el.id = 'hit-flash';
      document.getElementById('hud')?.appendChild(el);
      this._flashEl = el;
    }
    el.style.background = color;
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
  }

  // Красная дуга в сторону источника урона: angle = 0 спереди, +π/2 справа, π сзади.
  hitFrom(angle) {
    const dir = this.el.dmgDir;
    if (!dir) return;
    const d = document.createElement('div');
    d.className = 'dmg-arc';
    d.style.transform = `rotate(${(angle * 180 / Math.PI).toFixed(1)}deg)`;
    dir.appendChild(d);
    setTimeout(() => d.remove(), 1050);
    while (dir.children.length > 6) dir.firstChild.remove();
  }

  mapHeading(game) {
    const v = game.player.inVehicle;
    if (v) return v.heading;
    // камера смотрит вдоль (sin yaw, cos yaw) → в конвенции карты (cos H, sin H): H = π/2 − yaw
    return Math.PI / 2 - game.yaw;
  }

  drawMinimap(game) {
    this._game = game;
    const ctx = this.ctx;
    const W = this.el.minimap.width;
    const H = this.el.minimap.height;
    const cx = W / 2, cy = H / 2;
    const p = game.player.position;
    const Hd = this.mapHeading(game);
    const veh = game.player.inVehicle;
    const scale = veh
      ? clamp(0.34 - Math.abs(veh.speed || 0) * 0.004, 0.18, 0.34)
      : 0.34;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.rect(1, 1, W - 2, H - 2);
    ctx.clip();

    // море
    const sea = ctx.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#0b2a52');
    sea.addColorStop(1, '#071a36');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);

    ctx.translate(cx, cy);
    ctx.rotate(-Hd - Math.PI / 2);
    const toX = (x) => (x - p.x) * scale;
    const toY = (z) => (z - p.z) * scale;
    const poly = (pts, fill) => {
      ctx.beginPath();
      ctx.moveTo(toX(pts[0][0]), toY(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(toX(pts[i][0]), toY(pts[i][1]));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const coastR = W * 0.62 / scale + 140;

    // острова — естественный берег
    if (game.world && game.world.islands) {
      for (const isl of game.world.islands) {
        if (Math.hypot(isl.x - p.x, isl.z - p.z) > coastR + isl.r * 1.2) continue;
        const m = { x: isl.x, z: isl.z, r: isl.r, seed: isl.r * 0.31 + 3 };
        poly(coastPolygon(m, 34, 1.06), '#d9c07a');
        poly(coastPolygon(m, 34, 0.97), /Дельфин/.test(isl.name) ? '#4b6060' : '#3f8a4a');
        poly(coastPolygon(m, 30, 0.62), /Дельфин/.test(isl.name) ? '#334a4a' : '#4f9a58');
      }
    }

    // посёлки и сёла — естественный берег
    if (game.world && game.world.landmasses) {
      for (const m of game.world.landmasses) {
        const reach = Math.max(m.w, m.d) * 0.62;
        if (Math.hypot(m.x - p.x, m.z - p.z) > coastR + reach) continue;
        const dark = !!m.mapFill;
        poly(coastPolygon(m, 40, 1.04), '#cdb37a');
        const inner = { x: m.x, z: m.z, w: m.grassW * 1.04, d: m.grassD * 1.04, seed: m.seed };
        poly(coastPolygon(inner, 36, 1.0), dark ? '#4a5868' : '#4f8a4a');
        ctx.fillStyle = dark ? '#8b98aa' : '#8f7a55';
        for (const r of (m.roads || [])) {
          ctx.fillRect(toX(r[0]), toY(r[2]), (r[1] - r[0]) * scale, (r[3] - r[2]) * scale);
        }
        ctx.fillStyle = '#e8d8b0';
        for (let k = 0; k < 10; k++) {
          const hx = m.x + (((k * 37) % 23) / 23 - 0.5) * m.grassW * 0.78;
          const hz = m.z + (((k * 53) % 19) / 19 - 0.5) * m.grassD * 0.78;
          ctx.fillRect(toX(hx) - 1.2, toY(hz) - 1.2, 2.4, 2.4);
        }
      }
    }

    // городская плита Пукичево — волнистый берег
    const cityR = Math.hypot(p.x, p.z);
    if (cityR < coastR + 480) {
      const cityPoly = coastPolygon(CITY_LAND, 96, 1.0);
      poly(cityPoly, '#c9b27a');
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toX(cityPoly[0][0]), toY(cityPoly[0][1]));
      for (let i = 1; i < cityPoly.length; i++) ctx.lineTo(toX(cityPoly[i][0]), toY(cityPoly[i][1]));
      ctx.closePath();
      ctx.clip();
      const half = CITY.half;
      ctx.fillStyle = '#1d2430';
      ctx.fillRect(toX(-half), toY(-half), half * 2 * scale, half * 2 * scale);

      // кварталы
      const { n, pitch, block } = CITY;
      const s = block * scale;
      if (game.world && game.world.blocks) {
        for (const b of game.world.blocks) {
          const x = toX(b.x), y = toY(b.z);
          if (Math.abs(x) > W * 0.75 || Math.abs(y) > H * 0.75) continue;
          if (b.park) {
            ctx.fillStyle = '#2f7a48';
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          } else {
            ctx.fillStyle = '#4a586e';
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
            ctx.fillStyle = '#38455a';
            const k = s * 0.55;
            ctx.fillRect(x - k / 2, y - k / 2, k, k);
          }
        }
      }

      // дороги
      ctx.strokeStyle = '#8794a6';
      ctx.lineWidth = Math.max(2.2, CITY.road * scale * 0.72);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const x = toX(-half + i * pitch);
        ctx.moveTo(x, toY(-half));
        ctx.lineTo(x, toY(half));
        const y = toY(-half + i * pitch);
        ctx.moveTo(toX(-half), y);
        ctx.lineTo(toX(half), y);
      }
      ctx.stroke();
      // разметка
      ctx.strokeStyle = 'rgba(255,230,150,.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const x = toX(-half + i * pitch);
        ctx.moveTo(x, toY(-half));
        ctx.lineTo(x, toY(half));
        const y = toY(-half + i * pitch);
        ctx.moveTo(toX(-half), y);
        ctx.lineTo(toX(half), y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // причалы
    if (game.world && game.world.docks) {
      ctx.fillStyle = '#c9a06a';
      for (const d of game.world.docks) {
        const w = (d.w || 8) * scale, l = (d.l || 30) * scale;
        const x = toX(d.x), y = toY(d.z);
        if (d.axis === 'z') ctx.fillRect(x - w / 2, y - l / 2, w, l);
        else ctx.fillRect(x - l / 2, y - w / 2, l, w);
      }
    }

    // мосты (осевые и диагональные)
    if (game.world && game.world.bridges) {
      for (const b of game.world.bridges) {
        if (b.a && b.b) {
          const mx = (b.a[0] + b.b[0]) / 2, mz = (b.a[1] + b.b[1]) / 2;
          if (Math.hypot(mx - p.x, mz - p.z) > coastR + Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) * 0.5 + 40) continue;
          ctx.strokeStyle = '#7c8899';
          ctx.lineWidth = Math.max(2.4, (b.width || 20) * scale);
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(toX(b.a[0]), toY(b.a[1]));
          ctx.lineTo(toX(b.b[0]), toY(b.b[1]));
          ctx.stroke();
          ctx.strokeStyle = 'rgba(127,232,255,.85)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          if (Math.hypot(b.x - p.x, b.z - p.z) > coastR + Math.max(b.hw, b.hd) + 40) continue;
          ctx.fillStyle = '#707b8c';
          ctx.fillRect(toX(b.x - b.hw), toY(b.z - b.hd), b.hw * 2 * scale, b.hd * 2 * scale);
          ctx.strokeStyle = 'rgba(127,232,255,.85)';
          ctx.lineWidth = 1;
          ctx.strokeRect(toX(b.x - b.hw), toY(b.z - b.hd), b.hw * 2 * scale, b.hd * 2 * scale);
        }
      }
    }

    // маркер задания
    const drawMiniMarker = (m, color) => {
      let mx = toX(m.x), my = toY(m.z);
      const r = Math.hypot(mx, my);
      const maxR = W / 2 - 18;
      if (r > maxR) { mx = (mx / r) * maxR; my = (my / r) * maxR; }
      const pulse = 4 + Math.sin(game.time * 5) * 1.2;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(mx, my, pulse, 0, TAU); ctx.fill();
      ctx.strokeStyle = color; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(mx, my, pulse + 3.5, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    };
    if (game.mission && game.mission.marker) drawMiniMarker(game.mission.marker, '#ffcf4a');
    if (game.jobs && game.jobs.job && game.jobs.job.marker) drawMiniMarker(game.jobs.job.marker, '#7dff9a');

    // аптечки
    if (game.medkits) {
      for (const k of game.medkits) {
        if (!k.active) continue;
        const x = toX(k.x), y = toY(k.z);
        if (Math.hypot(x, y) > W * 0.7) continue;
        ctx.fillStyle = k.type === 'armor' ? '#6fb6ff' : '#58f2a0';
        ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
        ctx.fillStyle = '#0b3a22';
        ctx.fillRect(x - 1.6, y - 0.4, 3.2, 0.8);
        ctx.fillRect(x - 0.4, y - 1.6, 0.8, 3.2);
      }
    }
    // лодки / гидроциклы
    if (game.waterCraft) {
      for (const b of game.waterCraft) {
        if (b.driver === 'player') continue;
        const x = toX(b.group.position.x), y = toY(b.group.position.z);
        if (Math.hypot(x, y) > W * 0.75) continue;
        ctx.fillStyle = '#ff6ade';
        ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fill();
      }
    }
    // полиция
    for (const c of game.policeCars) {
      const x = toX(c.group.position.x), y = toY(c.group.position.z);
      if (Math.hypot(x, y) > W * 0.72) continue;
      ctx.fillStyle = c.kind === 'swat' ? '#2f6bff' : c.kind === 'army' ? '#ff6a2a' : '#4aa3ff';
      ctx.fillRect(x - 2.4, y - 2.4, 4.8, 4.8);
    }
    for (const c of game.cops) {
      if (c.dead) continue;
      const x = toX(c.position.x), y = toY(c.position.z);
      if (Math.hypot(x, y) > W * 0.7) continue;
      ctx.fillStyle = c.tier === 'soldier' ? '#ff8a3a' : c.tier === 'swat' ? '#6aa8ff' : '#4aa3ff';
      ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
    }
    // вертолёты
    if (game.helis) {
      for (const h of game.helis) {
        const x = toX(h.group.position.x), y = toY(h.group.position.z);
        ctx.fillStyle = '#ff4a4a';
        ctx.beginPath(); ctx.arc(x, y, 2.8, 0, TAU); ctx.fill();
      }
    }
    // танк
    if (game.tank) {
      const x = toX(game.tank.group.position.x), y = toY(game.tank.group.position.z);
      ctx.fillStyle = game.tank.driver === 'player' ? '#58f2a0' : '#ff6a2a';
      ctx.fillRect(x - 4, y - 4, 8, 8);
    }
    // самолёт
    if (game.plane) {
      const x = toX(game.plane.group.position.x), y = toY(game.plane.group.position.z);
      ctx.fillStyle = '#ffcf4a';
      ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 3.5, y + 3); ctx.lineTo(x - 3.5, y + 3); ctx.closePath(); ctx.fill();
    }
    // Шурик
    if (game.dog) {
      const x = toX(game.dog.group.position.x), y = toY(game.dog.group.position.z);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
    }
    // транспорт-поток
    for (const c of game.traffic) {
      const x = toX(c.group.position.x), y = toY(c.group.position.z);
      if (Math.hypot(x, y) > W * 0.7) continue;
      ctx.fillStyle = 'rgba(220,235,250,.55)';
      ctx.fillRect(x - 1.3, y - 1.3, 2.6, 2.6);
    }

    // маркер цели (ставится на карте M или из приложений)
    if (game.waypoint) {
      let x = toX(game.waypoint.x), y = toY(game.waypoint.z);
      const dxm = x - cx, dym = y - cy;
      const r = Math.min(cx, cy) - 14;
      const dm = Math.hypot(dxm, dym);
      if (dm > r) { x = cx + dxm / dm * r; y = cy + dym / dm * r; }
      ctx.save();
      ctx.shadowColor = '#ffcf4a'; ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffcf4a'; ctx.fillStyle = 'rgba(255,207,74,.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x + 7, y); ctx.lineTo(x, y + 9); ctx.lineTo(x - 7, y); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // стрелка игрока — всегда вверх (карта вращается по направлению камеры)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowColor = '#5ff2ff';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.4);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // север — по часовой стрелке от направления игрока
    {
      const na = -Hd - Math.PI;
      const nr = W / 2 - 15;
      const nx = cx + Math.cos(na) * nr, ny = cy + Math.sin(na) * nr;
      ctx.fillStyle = 'rgba(6,12,26,.85)';
      ctx.beginPath(); ctx.arc(nx, ny, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(111,233,255,.55)'; ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#eaf8ff';
      ctx.font = 'bold 11px Segoe UI';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('С', nx, ny + 0.5);
      ctx.textBaseline = 'alphabetic';
    }

    if (this.bigMapOpen) this.drawBigMap(game);

    if (this.el.compass) {
      const wp = game.waypoint;
      this.el.compass.classList.toggle('on', !!wp);
      if (wp) {
        const dx = wp.x - p.x, dz = wp.z - p.z;
        const target = Math.atan2(dx, dz);
        let rel = target - game.yaw;
        rel = ((rel + Math.PI * 3) % TAU) - Math.PI;
        this.el.compassNeedle.style.transform = `translate(-50%,-50%) rotate(${(rel * 180 / Math.PI).toFixed(1)}deg)`;
        this.el.compassDist.textContent = Math.round(Math.hypot(dx, dz)) + ' м';
      }
    }
  }

  _bmClamp() {
    const v = this.bmView;
    const lim = 1120;
    v.cx = Math.max(-lim, Math.min(lim, v.cx));
    v.cz = Math.max(-lim, Math.min(lim, v.cz));
  }

  // текущая проекция мира на канвас большой карты
  _bmTransform() {
    const W = this.el.bmCanvas.width, H = this.el.bmCanvas.height;
    const v = this.bmView;
    const R = v.mars ? 70 : 1130;
    const zoom = v.mars ? 1.6 : v.zoom;
    const s = Math.min(W, H) / (R * 2) * zoom;
    const cx = v.mars ? 0 : v.cx;
    const cz = v.mars ? 900 : v.cz;
    return { W, H, s, ox: W / 2 - cx * s, oy: H / 2 - cz * s };
  }

  _bmBind() {
    const root = this.el.bigmap;
    if (!root) return;
    const btn = (id, fn) => { const b = document.getElementById(id); if (b) b.addEventListener('click', fn); };
    const redraw = () => { if (this._game) this.drawBigMap(this._game); };
    const zoomAt = (k) => {
      const v = this.bmView;
      if (v.mars) return;
      v.zoom = Math.max(0.75, Math.min(7, v.zoom * k));
      this._bmClamp(); redraw();
    };
    btn('bm-zoom-in', () => zoomAt(1.3));
    const closeBtn = document.getElementById('bm-close-btn');
    if (closeBtn) {
      closeBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (this.bigMapOpen) this.toggleBigMap(this._game);
      });
    }
    root.addEventListener('pointerdown', (e) => {
      if (e.target === root && this.bigMapOpen) this.toggleBigMap(this._game);
    });
    btn('bm-zoom-out', () => zoomAt(1 / 1.3));
    btn('bm-center', () => { const v = this.bmView; v.zoom = 1; v.cx = 0; v.cz = 0; redraw(); });
    btn('bm-player', () => {
      const g = this._game; if (!g) return;
      const v = this.bmView;
      if (v.mars) return;
      v.cx = g.player.position.x; v.cz = g.player.position.z;
      if (v.zoom < 1.8) v.zoom = 2.4;
      this._bmClamp(); redraw();
    });
    btn('bm-mars', () => {
      const v = this.bmView;
      v.mars = !v.mars;
      const b = document.getElementById('bm-mars');
      if (b) b.classList.toggle('on', v.mars);
      redraw();
    });
    btn('bm-gps', () => {
      const g = this._game; if (!g) return;
      g.waypoint = null;
      g.hud.notify('Метка GPS снята');
      redraw();
    });
  }

  // карта Марса: локальная область вокруг колонии (мир: z ≈ 900)
  _drawMarsMap(game, ctx, W, H) {
    const t = this._bmTransform();
    const { s, ox, oy } = t;
    const X = (x) => ox + x * s, Z = (z) => oy + z * s;
    const R = 70, cz = 900;
    const p = game.player.position;
    const tm = game.time || 0;
    const roundRect = (x, y, w, h, r) => {
      const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y); ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };
    const pill = (text, x, y, bg, fg, font = 'bold 9px Segoe UI') => {
      ctx.font = font;
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = bg;
      roundRect(x - tw / 2 - 6, y - 8, tw + 12, 15, 4.5); ctx.fill();
      ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5); ctx.textBaseline = 'alphabetic';
    };
    // фон — красная пустыня
    const bg = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, Math.max(W, H) * 0.7);
    bg.addColorStop(0, '#6a2c1c'); bg.addColorStop(0.5, '#3d1810'); bg.addColorStop(1, '#180806');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // кратеры
    ctx.strokeStyle = 'rgba(255,170,120,.14)'; ctx.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const cx = ((i * 173.3) % (W + 80)) - 40, cy = ((i * 97.7) % (H + 80)) - 40;
      const r = 8 + (i % 5) * 6;
      ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.6, 0, 0, TAU); ctx.stroke();
    }
    // сетка
    ctx.strokeStyle = 'rgba(255,200,150,.08)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -R; x <= R; x += 10) { ctx.moveTo(X(x), 0); ctx.lineTo(X(x), H); }
    for (let z = cz - R; z <= cz + R; z += 10) { ctx.moveTo(0, Z(z)); ctx.lineTo(W, Z(z)); }
    ctx.stroke();
    // границы зоны
    ctx.strokeStyle = 'rgba(255,160,90,.4)'; ctx.setLineDash([8, 8]); ctx.lineWidth = 1.5;
    ctx.strokeRect(X(-R), Z(cz - R), R * 2 * s, R * 2 * s);
    ctx.setLineDash([]);
    // купол колонии
    const dome = { x: 0, z: cz + 6, r: 20 };
    const dg = ctx.createRadialGradient(X(dome.x), Z(dome.z), 6, X(dome.x), Z(dome.z), dome.r * s);
    dg.addColorStop(0, 'rgba(255,190,130,.5)'); dg.addColorStop(1, 'rgba(160,70,40,.25)');
    ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(X(dome.x), Z(dome.z), dome.r * s, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,180,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(dome.x), Z(dome.z), dome.r * s, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,180,.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(X(dome.x), Z(dome.z), dome.r * s * 0.66, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.arc(X(dome.x), Z(dome.z), dome.r * s * 0.33, 0, TAU); ctx.stroke();
    // коллайдеры построек
    if (game.special && game.special.marsColliders) {
      for (const c of game.special.marsColliders) {
        const w = (c.maxX - c.minX) * s, h = (c.maxZ - c.minZ) * s;
        ctx.fillStyle = 'rgba(255,200,160,.28)';
        roundRect(X(c.minX), Z(c.minZ), w, h, 3); ctx.fill();
        ctx.strokeStyle = 'rgba(255,220,190,.6)'; ctx.lineWidth = 1;
        roundRect(X(c.minX), Z(c.minZ), w, h, 3); ctx.stroke();
      }
    }
    // объекты и подписи
    const pois = [
      { x: 0, z: cz + 17, label: 'ВЫХОД · КУПОЛ', short: 'КУП', color: '#9ff3ff' },
      { x: 42, z: cz - 34, label: 'РАКЕТА НА ЮПИТЕР', short: 'РАК', color: '#ff8a4a' },
      { x: -4.5, z: cz + 8.5, label: 'ИЛОН МАСК', short: 'ИЛОН', color: '#ffd24a' },
      { x: 10, z: cz + 13, label: 'ЖЕНЯ', short: 'ЖЕНЯ', color: '#ff6ade' },
      { x: -6.8, z: cz - 3.5, label: 'КОЙКА', short: 'СОН', color: '#7be0c4' },
      { x: 0, z: cz + 6, label: 'КУПОЛ КОЛОНИИ', short: 'БАЗА', color: '#ffb347' },
    ];
    for (const o of pois) {
      const bx = X(o.x), bz = Z(o.z);
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(bx + 1, bz + 2, 9, 0, TAU); ctx.fill();
      ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(bx, bz, 9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,22,.9)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#08101c'; ctx.font = 'bold 6px Segoe UI'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(o.short, bx, bz + 0.4); ctx.textBaseline = 'alphabetic';
      ctx.font = 'bold 9px Segoe UI';
      const tw = ctx.measureText(o.label).width;
      ctx.fillStyle = 'rgba(4,9,20,.82)';
      roundRect(bx - tw / 2 - 5, bz + 13, tw + 10, 14, 4); ctx.fill();
      ctx.fillStyle = '#eaf6ff'; ctx.textAlign = 'center'; ctx.fillText(o.label, bx, bz + 23.5);
    }
    // игрок (только если реально на Марсе)
    if (game.special && game.special.onMars) {
      const px = X(p.x), pz = Z(p.z);
      ctx.save(); ctx.shadowColor = '#5ff2ff'; ctx.shadowBlur = 14; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(px, pz, 8, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#08101c'; ctx.font = 'bold 7px Segoe UI'; ctx.textAlign = 'center';
      ctx.fillText('ТЫ', px, pz + 2.5);
    } else {
      ctx.font = 'bold 11px Segoe UI'; ctx.fillStyle = 'rgba(255,220,190,.8)'; ctx.textAlign = 'center';
      ctx.fillText('ВЫ НЕ НА МАРСЕ · КАРТА ПЛАНЕТЫ-КОЛОНИИ', W / 2, H - 26);
    }
    // роза ветров
    ctx.save(); ctx.translate(W - 46, 48);
    ctx.strokeStyle = 'rgba(255,200,150,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,200,150,.55)';
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe6cf'; ctx.font = 'bold 9px Segoe UI'; ctx.textAlign = 'center'; ctx.fillText('С', 0, -28);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,160,90,.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    if (this.el.bmCoords) {
      const lx = Math.round(p.x), lz = Math.round(p.z - cz);
      this.el.bmCoords.textContent = game.special && game.special.onMars ? `МАРС · X ${lx} · Z ${lz}` : 'МАРС · ПЛАН КОЛОНИИ';
    }
  }

  drawBigMap(game) {
    this._game = game;
    const ctx = this.bmCtx;
    const W = this.el.bmCanvas.width, H = this.el.bmCanvas.height;
    if (this.bmView.mars) { this._drawMarsMap(game, ctx, W, H); return; }
    const t = this._bmTransform();
    const s = t.s;
    const ox = t.ox, oy = t.oy;
    const X = (x) => ox + x * s;
    const Z = (z) => oy + z * s;
    const p = game.player.position;
    const tm = game.time || 0;

    const roundRect = (x, y, w, h, r) => {
      const rr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };
    const pill = (text, x, y, bg, fg, font = 'bold 9px Segoe UI', padX = 6, align = 'center') => {
      ctx.font = font;
      const tw = ctx.measureText(text).width;
      const w = tw + padX * 2, h = 14;
      const bx = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
      ctx.fillStyle = bg;
      roundRect(bx, y - h / 2, w, h, 4.5);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + padX, y + 0.5);
      ctx.textBaseline = 'alphabetic';
      return { x: bx, y: y - h / 2, w, h };
    };

    const F = this.mapFilters;
    // ============ МОРЕ ============
    const sea = ctx.createRadialGradient(ox, oy, 60, ox, oy, Math.max(W, H) * 0.7);
    sea.addColorStop(0, '#154574');
    sea.addColorStop(0.45, '#0d2d58');
    sea.addColorStop(1, '#06162e');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, W, H);
    if (F.water) {
      // блики-волны (статические — без анимации, чтобы карта не мерцала при движении)
      ctx.lineWidth = 1;
      for (let i = 0; i < 170; i++) {
        const wx = (i * 173.3) % (W + 40) - 20;
        const wy = (i * 97.7) % H;
        const len = 12 + (i % 5) * 6;
        ctx.strokeStyle = `rgba(130,210,255,${(0.04 + (i % 4) * 0.014).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + len / 2, wy - 2.5, wx + len, wy);
        ctx.stroke();
      }
      // сетка координат
      ctx.strokeStyle = 'rgba(120,200,255,.055)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = -1200; i <= 1500; i += 100) {
        ctx.moveTo(X(i), 0); ctx.lineTo(X(i), H);
        ctx.moveTo(0, Z(i)); ctx.lineTo(W, Z(i));
      }
      ctx.stroke();
    }
    const poly = (pts, fill, stroke) => {
      ctx.beginPath();
      ctx.moveTo(X(pts[0][0]), Z(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i][0]), Z(pts[i][1]));
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    };

    // ============ ОСТРОВА (естественный волнистый берег) ============
    if (game.world && game.world.islands) {
      for (const isl of game.world.islands) {
        const ix = X(isl.x), iz = Z(isl.z), r = isl.r * s;
        const prisonIsland = /Дельфин/.test(isl.name);
        const cm = { x: isl.x, z: isl.z, r: isl.r, seed: isl.r * 0.31 + 3 };
        if (F.water) {
          poly(coastPolygon({ ...cm, r: isl.r * 1.5 }, 48, 1.0), 'rgba(70,200,210,.10)');
          poly(coastPolygon({ ...cm, r: isl.r * 1.22 }, 48, 1.0), 'rgba(70,200,210,.14)');
        }
        ctx.save();
        ctx.translate(2, 3);
        poly(coastPolygon({ ...cm, r: isl.r * 1.02 }, 56, 1.0), 'rgba(2,8,20,.45)');
        ctx.restore();
        const sg = ctx.createRadialGradient(ix - r * 0.35, iz - r * 0.35, r * 0.1, ix, iz, r);
        sg.addColorStop(0, '#f6e4ac');
        sg.addColorStop(0.7, '#dcc07c');
        sg.addColorStop(1, '#b3925a');
        poly(coastPolygon({ ...cm, r: isl.r * 1.02 }, 56, 1.0), sg, 'rgba(255,240,200,.5)');
        poly(coastPolygon(cm, 48, 0.64), prisonIsland ? '#2f4448' : '#3e8f52');
        poly(coastPolygon(cm, 40, 0.36), prisonIsland ? '#3f585c' : '#55a964');
        if (!prisonIsland) {
          ctx.fillStyle = '#2f7a44';
          for (let k = 0; k < 5; k++) {
            const a = k * 1.3 + isl.x * 0.01;
            ctx.beginPath();
            ctx.arc(ix + Math.cos(a) * r * 0.42, iz + Math.sin(a) * r * 0.42, Math.max(1.4, r * 0.06), 0, TAU);
            ctx.fill();
          }
        }
        if (F.labels) {
          const nm = isl.name.toUpperCase();
          ctx.font = 'bold 9px Segoe UI';
          const tw = ctx.measureText(nm).width;
          ctx.fillStyle = 'rgba(4,10,22,.78)';
          roundRect(ix - tw / 2 - 5, iz - r - 16, tw + 10, 13, 4); ctx.fill();
          ctx.fillStyle = prisonIsland ? '#cfe2f2' : 'rgba(225,245,255,.94)';
          ctx.textAlign = 'center';
          ctx.fillText(nm, ix, iz - r - 6.5);
        }
      }
    }

    // ============ ПОСЁЛКИ, ГОРОДА-ОСТРОВА, БАЗЫ ============
    if (game.world && game.world.landmasses) {
      for (const m of game.world.landmasses) {
        const dark = !!m.mapFill;
        const outer = { x: m.x, z: m.z, w: m.w, d: m.d, seed: m.seed };
        const inner = { x: m.x, z: m.z, w: m.grassW, d: m.grassD, seed: m.seed };
        const gx = X(m.x - m.grassW / 2), gz = Z(m.z - m.grassD / 2), gw = m.grassW * s, gd = m.grassD * s;
        const z0 = Z(m.z - m.d / 2);
        if (F.water) poly(coastPolygon({ ...outer, w: m.w + 22, d: m.d + 22 }, 44, 1.0), 'rgba(70,200,210,.12)');
        ctx.save();
        ctx.translate(2, 3);
        poly(coastPolygon(outer, 48, 1.0), 'rgba(2,8,20,.42)');
        ctx.restore();
        poly(coastPolygon(outer, 48, 1.0), dark ? (m.mapFill || '#3a3550') : '#cdb37a',
          dark ? 'rgba(160,220,255,.5)' : 'rgba(255,240,200,.55)');
        if (dark) {
          poly(coastPolygon(inner, 40, 1.0), 'rgba(255,255,255,.06)');
          // кварталы
          const cw = gw / 6, ch = gd / 5;
          for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
            const ccx = gx + (i + 0.5) * cw, ccz = gz + (j + 0.5) * ch;
            if (Math.abs(ccx - (gx + gw / 2)) < gw * 0.13 || Math.abs(ccz - (gz + gd / 2)) < gd * 0.15) continue;
            ctx.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.08)';
            roundRect(ccx - cw * 0.3, ccz - ch * 0.28, cw * 0.6, ch * 0.56, 2); ctx.fill();
          }
        } else {
          poly(coastPolygon(inner, 40, 1.0), '#4f8a4a');
        }
        // дороги
        for (const r of (m.roads || [])) {
          ctx.fillStyle = dark ? '#8b98aa' : '#a7b3c2';
          const rw = Math.max(2.2, (r[1] - r[0]) * s), rh = Math.max(2.2, (r[3] - r[2]) * s);
          roundRect(X(r[0]), Z(r[2]), rw, rh, 1.5); ctx.fill();
        }
        if (!dark) {
          for (let k = 0; k < 24; k++) {
            const hx = m.x + (((k * 37 + 11) % 23) / 23 - 0.5) * m.grassW * 0.82;
            const hz = m.z + (((k * 53 + 7) % 19) / 19 - 0.5) * m.grassD * 0.82;
            if (Math.abs(hx - m.x) < 10 || Math.abs(hz - m.z) < 10) continue;
            ctx.fillStyle = 'rgba(0,0,0,.28)';
            ctx.fillRect(X(hx) - 2.2, Z(hz) - 1.9, 4.8, 4.8);
            ctx.fillStyle = k % 3 === 0 ? '#f2e6cf' : '#e6d3ad';
            ctx.fillRect(X(hx) - 2.4, Z(hz) - 2.4, 4.8, 4.8);
            ctx.fillStyle = k % 3 === 0 ? '#b04a3a' : '#8a5a3a';
            ctx.fillRect(X(hx) - 2.4, Z(hz) - 2.4, 4.8, 1.8);
          }
        } else {
          for (let k = 0; k < 20; k++) {
            const hx = m.x + (((k * 41 + 5) % 29) / 29 - 0.5) * m.grassW * 0.8;
            const hz = m.z + (((k * 57 + 3) % 23) / 23 - 0.5) * m.grassD * 0.8;
            ctx.fillStyle = k % 2 ? 'rgba(160,235,255,.7)' : 'rgba(255,190,120,.7)';
            ctx.fillRect(X(hx) - 1.2, Z(hz) - 1.2, 2.4, 2.4);
          }
        }
        // подпись города/посёлка
        if (F.labels) {
          const label = (m.mapLabel || m.name || '').toUpperCase();
          const sub = (m.kind || '').toUpperCase();
          ctx.font = 'bold 10px Segoe UI';
          const tw = ctx.measureText(label).width;
          const lx = X(m.x), ly = z0 - 9;
          const bh = sub ? 24 : 15;
          ctx.fillStyle = 'rgba(4,10,22,.82)';
          roundRect(lx - tw / 2 - 6, ly - 9, tw + 12, bh, 5); ctx.fill();
          ctx.strokeStyle = dark ? 'rgba(160,220,255,.4)' : 'rgba(160,235,200,.4)';
          ctx.lineWidth = 1;
          roundRect(lx - tw / 2 - 6, ly - 9, tw + 12, bh, 5); ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.fillText(label, lx, ly + 2.5);
          if (sub) {
            ctx.font = '7.5px Segoe UI';
            ctx.fillStyle = 'rgba(160,235,200,.92)';
            ctx.fillText(sub, lx, ly + 12);
          }
        }
      }
    }

    // ============ ПУСТЫНЯ ============
    {
      const dx = X(900), dz = Z(900);
      ctx.fillStyle = 'rgba(230,200,130,.16)';
      ctx.beginPath(); ctx.ellipse(dx, dz, 42, 24, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c9b27a';
      ctx.beginPath(); ctx.ellipse(dx, dz, 30, 17, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d8c48e';
      ctx.beginPath(); ctx.ellipse(dx - 6, dz - 3, 16, 8, -0.2, 0, TAU); ctx.fill();
    }

    // ============ ГОРОД ПУКИЧЕВО (волнистый берег) ============
    const half = CITY.half;
    const cz0 = Z(-half);
    const cityPoly = coastPolygon(CITY_LAND, 128, 1.0);
    if (F.water) {
      poly(coastPolygon({ ...CITY_LAND, w: CITY_LAND.w + 26, d: CITY_LAND.d + 26 }, 96, 1.0), 'rgba(70,200,210,.10)');
    }
    ctx.save();
    ctx.translate(3, 4);
    poly(cityPoly, 'rgba(2,8,20,.5)');
    ctx.restore();
    const cg = ctx.createLinearGradient(X(-half), Z(-half), X(half), Z(half));
    cg.addColorStop(0, '#e2cd94');
    cg.addColorStop(1, '#c9b27a');
    poly(cityPoly, cg, 'rgba(111,233,255,.6)');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(X(cityPoly[0][0]), Z(cityPoly[0][1]));
    for (let i = 1; i < cityPoly.length; i++) ctx.lineTo(X(cityPoly[i][0]), Z(cityPoly[i][1]));
    ctx.closePath();
    ctx.clip();
    const cx0 = X(-half), csz = half * 2 * s;
    ctx.fillStyle = 'rgba(2,8,20,.5)';
    roundRect(cx0 + 3, cz0 + 4, csz, csz, 8); ctx.fill();
    const cg2 = ctx.createLinearGradient(cx0, cz0, cx0 + csz, cz0 + csz);
    cg2.addColorStop(0, '#1e2839');
    cg2.addColorStop(1, '#131a28');
    ctx.fillStyle = cg2;
    roundRect(cx0, cz0, csz, csz, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(111,233,255,.6)';
    ctx.lineWidth = 1.8;
    roundRect(cx0, cz0, csz, csz, 8); ctx.stroke();

    const { n, pitch, block } = CITY;
    if (game.world && game.world.blocks) {
      for (const b of game.world.blocks) {
        const x = X(b.x - block / 2), z = Z(b.z - block / 2), w = block * s;
        if (b.park) {
          ctx.fillStyle = '#2d7748';
          roundRect(x + 2, z + 2, w - 4, w - 4, 3); ctx.fill();
          ctx.fillStyle = '#3f9860';
          roundRect(x + w * 0.14, z + w * 0.14, w * 0.72, w * 0.72, 2); ctx.fill();
          ctx.fillStyle = 'rgba(160,240,175,.55)';
          for (let k = 0; k < 5; k++) {
            const tx = x + w * (0.26 + (k % 3) * 0.24), tz = z + w * (0.28 + Math.floor(k / 3) * 0.36);
            ctx.beginPath(); ctx.arc(tx, tz, 1.6, 0, TAU); ctx.fill();
          }
        } else {
          const zone = b.zone || '';
          ctx.fillStyle = zone === 'downtown' ? '#3a4c78' : zone === 'port' ? '#4a5560' : zone === 'residential' ? '#4c5a52' : (b.reserved ? '#3d4a68' : '#3e4c62');
          roundRect(x + 2, z + 2, w - 4, w - 4, 2.5); ctx.fill();
          if (zone === 'downtown') {
            ctx.fillStyle = 'rgba(111,233,255,.42)';
            ctx.fillRect(x + w * 0.16, z + w * 0.16, w * 0.3, w * 0.3);
            ctx.fillRect(x + w * 0.54, z + w * 0.5, w * 0.28, w * 0.3);
            ctx.fillStyle = 'rgba(255,111,218,.3)';
            ctx.fillRect(x + w * 0.56, z + w * 0.18, w * 0.2, w * 0.22);
          } else if (zone === 'port') {
            ctx.fillStyle = 'rgba(255,180,90,.45)';
            for (let k = 0; k < 4; k++) ctx.fillRect(x + w * (0.14 + (k % 2) * 0.42), z + w * (0.2 + Math.floor(k / 2) * 0.44), w * 0.3, w * 0.2);
          } else if (zone === 'residential') {
            ctx.fillStyle = 'rgba(255,225,170,.3)';
            for (let k = 0; k < 3; k++) ctx.fillRect(x + w * (0.14 + k * 0.27), z + w * 0.2, w * 0.2, w * 0.5);
          } else {
            ctx.fillStyle = b.reserved ? '#5d6f9a' : '#586c88';
            ctx.fillRect(x + w * 0.17, z + w * 0.17, w * 0.29, w * 0.29);
            ctx.fillRect(x + w * 0.54, z + w * 0.52, w * 0.25, w * 0.25);
            ctx.fillStyle = 'rgba(255,255,255,.11)';
            ctx.fillRect(x + w * 0.54, z + w * 0.2, w * 0.2, w * 0.19);
          }
        }
      }
    }
    // дорожная сетка: тёмная обочина + асфальт + разметка
    const drawGridLines = (color, lw, dash) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash || []);
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const xx = X(-half + i * pitch), zz = Z(-half + i * pitch);
        ctx.moveTo(xx, Z(-half)); ctx.lineTo(xx, Z(half));
        ctx.moveTo(X(-half), zz); ctx.lineTo(X(half), zz);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    drawGridLines('#0d1422', Math.max(4, CITY.road * s * 0.92));
    drawGridLines('#7d8ea5', Math.max(2.4, CITY.road * s * 0.6));
    drawGridLines('rgba(255,226,150,.65)', 1, [6, 6]);

    // названия районов (деликатно, под маркерами)
    if (game.world && game.world.districtAt && F.labels) {
      ctx.save();
      ctx.font = 'italic bold 8px Segoe UI';
      ctx.textAlign = 'center';
      const third = (half * 2) / 3;
      for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
        const wx = -half + third * (col + 0.5), wz = -half + third * (row + 0.5);
        const nm = game.world.districtAt(wx, wz);
        ctx.fillStyle = 'rgba(6,10,20,.45)';
        const tw = ctx.measureText(nm).width;
        ctx.fillRect(X(wx) - tw / 2 - 3, Z(wz) - 7, tw + 6, 10);
        ctx.fillStyle = 'rgba(185,225,255,.5)';
        ctx.fillText(nm, X(wx), Z(wz) + 1);
      }
      ctx.restore();
    }
    ctx.restore();
    if (F.labels) pill('ПУКИЧЕВО · NEON COAST 5', X(0), cz0 - 10, 'rgba(4,10,22,.85)', '#9fe8ff', 'bold 10px Segoe UI', 8);

    // причалы
    if (game.world && game.world.docks) {
      for (const d of game.world.docks) {
        const w = (d.w || 8) * s, l = (d.l || 30) * s;
        const dx = X(d.x), dz = Z(d.z);
        ctx.fillStyle = 'rgba(255,220,160,.16)';
        if (d.axis === 'z') { roundRect(dx - w / 2 - 2, dz - l / 2 - 2, w + 4, l + 4, 3); ctx.fill(); }
        else { roundRect(dx - l / 2 - 2, dz - w / 2 - 2, l + 4, w + 4, 3); ctx.fill(); }
        ctx.fillStyle = '#c9a06a';
        if (d.axis === 'z') ctx.fillRect(dx - w / 2, dz - l / 2, w, l);
        else ctx.fillRect(dx - l / 2, dz - w / 2, l, w);
        ctx.strokeStyle = 'rgba(255,240,210,.6)';
        ctx.lineWidth = 1;
        if (d.axis === 'z') ctx.strokeRect(dx - w / 2, dz - l / 2, w, l);
        else ctx.strokeRect(dx - l / 2, dz - w / 2, l, w);
      }
    }

    // ============ МОСТЫ (осевые и диагональные) ============
    if (game.world && game.world.bridges) {
      for (const b of game.world.bridges) {
        if (b.a && b.b) {
          const ax = X(b.a[0]), az = Z(b.a[1]), bx2 = X(b.b[0]), bz2 = Z(b.b[1]);
          const mx = (ax + bx2) / 2, mz = (az + bz2) / 2;
          const len = Math.hypot(bx2 - ax, bz2 - az), ang = Math.atan2(bz2 - az, bx2 - ax);
          const bw = Math.max(4, (b.width || 20) * s);
          ctx.save();
          ctx.translate(mx + 2, mz + 4);
          ctx.rotate(ang);
          ctx.fillStyle = 'rgba(0,0,0,.5)';
          roundRect(-len / 2, -bw / 2, len, bw, 3); ctx.fill();
          ctx.restore();
          ctx.save();
          ctx.translate(mx, mz);
          ctx.rotate(ang);
          ctx.fillStyle = '#707b8c';
          roundRect(-len / 2, -bw / 2, len, bw, 3); ctx.fill();
          ctx.strokeStyle = 'rgba(127,232,255,.9)';
          ctx.lineWidth = 1.4;
          roundRect(-len / 2, -bw / 2, len, bw, 3); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,.55)';
          ctx.lineWidth = 0.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath(); ctx.moveTo(-len / 2 + 4, 0); ctx.lineTo(len / 2 - 4, 0); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          if (F.labels) {
            ctx.save();
            ctx.translate(mx, mz);
            ctx.rotate(ang);
            pill((b.name || 'МОСТ').toUpperCase(), 0, -bw / 2 - 8, 'rgba(4,10,22,.85)', '#9ff3ff', 'bold 7.5px Segoe UI', 5);
            ctx.restore();
          }
          continue;
        }
        const alongX = b.hw > b.hd;
        const bx = X(b.x - b.hw), bz = Z(b.z - b.hd), bw = b.hw * 2 * s, bh = b.hd * 2 * s;
        ctx.fillStyle = 'rgba(0,0,0,.5)';
        roundRect(bx + 2, bz + 4, bw, bh, 3.5); ctx.fill();
        ctx.fillStyle = '#707b8c';
        roundRect(bx, bz, bw, bh, 3.5); ctx.fill();
        ctx.strokeStyle = 'rgba(127,232,255,.9)';
        ctx.lineWidth = 1.4;
        roundRect(bx, bz, bw, bh, 3.5); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.55)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        if (alongX) { ctx.moveTo(bx + 4, Z(b.z)); ctx.lineTo(bx + bw - 4, Z(b.z)); }
        else { ctx.moveTo(X(b.x), bz + 4); ctx.lineTo(X(b.x), bz + bh - 4); }
        ctx.stroke();
        if (F.labels) {
          if (alongX) {
            pill(`${(b.name || 'МОСТ').toUpperCase()} · ${Math.round(b.hw * 2)} М`, X(b.x), bz - 9, 'rgba(4,10,22,.85)', '#9ff3ff', 'bold 8px Segoe UI', 6);
          } else {
            ctx.save();
            ctx.translate(bx + bw + 13, Z(b.z));
            ctx.rotate(-Math.PI / 2);
            pill(b.name.includes('Хадымово') ? 'МОСТ · ХАДЫМОВО' : 'МОСТ · КОСУЛЬСК', 0, 0, 'rgba(4,10,22,.85)', '#9ff3ff', 'bold 7px Segoe UI', 5);
            ctx.restore();
          }
        }
      }
    }

    // ============ POI / МАГАЗИНЫ / ДОСТОПРИМЕЧАТЕЛЬНОСТИ ============
    const poiList = [
      // Пукичево
      { x: -180, z: 180, label: 'БУБЁРОЧКА · ВАЛЕРА', short: 'ВАЛ', color: '#ff9a6a', ax: 'b' },
      { x: -90, z: 76.4, label: 'ЦЕНТР. БАНК', short: 'БАНК', color: '#ffd24a', ax: 'l' },
      { x: 90, z: 72, label: 'ФБР', short: 'ФБР', color: '#4aa3ff', ax: 'r' },
      { x: -45, z: 8, label: 'СТО', short: 'СТО', color: '#b56bff', ax: 'l' },
      { x: 45, z: 8, label: 'МАГАЗИН', short: 'МАГ', color: '#58f2a0', ax: 'r' },
      { x: 14, z: -33.2, label: 'БАНКОМАТ', short: 'ATM', color: '#ffe9a8', ax: 't' },
      { x: 90, z: 180, label: 'ДОМ', short: 'ДОМ', color: '#ffd36a', ax: 'r' },
      { x: 0, z: 720, label: 'ЧЁРНЫЙ РЫНОК', short: 'РЫН', color: '#a06bff', ax: 'r' },
      { x: -210, z: 505, label: 'ГРУЗОВОЙ ПОРТ', short: 'ПОРТ', color: '#6fd3e8', ax: 't' },
      { x: -239, z: -59, label: 'ТЕРРИТОРИЯ ПУКИЧЕЙ', short: 'ПУК', color: '#ff5a5a', ax: 'l' },
      { x: 301, z: -59, label: 'ТЕРРИТОРИЯ ЛЯПИЧЕЙ', short: 'ЛЯП', color: '#5a9aff', ax: 'r' },
      { x: 301, z: 301, label: 'ТЕРРИТОРИЯ СУФИЧЕЙ', short: 'СУФ', color: '#ffb02a', ax: 'r' },
      { x: 31, z: 301, label: 'ТЕРРИТОРИЯ ТАКСОЧЕК', short: 'ТАКС', color: '#7dff9a', ax: 'b' },
      { x: 270, z: 180, label: 'АЗС', short: 'АЗС', color: '#ffb347', ax: 'r' },
      { x: 45, z: -315, label: 'ИППОДРОМ · ГОНКИ', short: 'ГОН', color: '#f2c12a', ax: 'b' },
      // Хадымово
      { x: -810, z: -746, label: 'МАГАЗИН «ХАДЫМ»', short: 'МАГ', color: '#ff8ec7', ax: 'r' },
      { x: -796, z: -628, label: 'СТО', short: 'СТО', color: '#ffa030', ax: 'l' },
      { x: -784, z: -630, label: 'КОЛЕСО', short: 'КОЛ', color: '#7be0c4', ax: 'l', dx: 14, dy: 14 },
      { x: -700, z: -644, label: 'АВТОСАЛОН ПЕТИ', short: 'ПЕТЯ', color: '#8fd0ff', ax: 'b' },
      { x: -640, z: -623, label: 'БАНК', short: 'БАНК', color: '#ffd24a', ax: 'r' },
      { x: -618, z: -658, label: 'КАЗИНО', short: 'КАЗ', color: '#ff6ade', ax: 'r' },
      // Косульск
      { x: 616, z: -650, label: 'КОЛЕСО ОБОЗРЕНИЯ', short: 'КОЛ', color: '#ff8ec7', ax: 'l' },
      { x: 640, z: -798, label: 'БАНК', short: 'БАНК', color: '#ffd24a', ax: 'r' },
      { x: 812, z: -763, label: 'МАГАЗИН «КОСУЛЯ»', short: 'МАГ', color: '#58f2a0', ax: 'l' },
      { x: 782, z: -678, label: 'КАЗИНО «ЗОЛОТАЯ КОСУЛЯ»', short: 'КАЗ', color: '#ff6ade', ax: 't' },
      { x: 812, z: -658, label: 'ТЮНИНГ', short: 'ТЮН', color: '#d0a0ff', ax: 'r', dx: 12, dy: 14 },
      // Окраины и дальние точки
      { x: 725, z: -420, label: 'АЭРОДРОМ', short: 'АЭРО', color: '#9fd8ff', ax: 'r' },
      { x: -420, z: 640, label: 'ФОРТ-ПУК · ТАНКИ', short: 'В/Ч', color: '#ff8a4a', ax: 'r' },
      { x: -700, z: 820, label: 'ТЮРЬМА «ЧЁРНЫЙ ДЕЛЬФИН»', short: 'ТЮР', color: '#c2d4e6', ax: 'b' },
      { x: 60, z: -790, label: 'ГОЛОДНЫЕ ДЕТИ', short: 'ДЕТИ', color: '#ffd0a0', ax: 'r' },
      { x: 822, z: 488, label: 'ЛЯПИКИ', short: 'ЛЯП', color: '#7be0c4', ax: 'r' },
      { x: 900, z: 880, label: 'ПУСТЫНЯ · ДИЛЕР', short: 'ДИЛ', color: '#ff9a9a', ax: 't' },
    ];
    const nearPoi = (x, z, d = 22) => poiList.some((o) => Math.hypot(o.x - x, o.z - z) < d);
    // остальные POI из мира (ракета в Пупкино и прочие)
    if (game.world && game.world.pois) {
      for (const key of Object.keys(game.world.pois)) {
        const o = game.world.pois[key];
        if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue;
        const name = (o.name || key).toUpperCase();
        if (nearPoi(o.x, o.z)) continue;
        let short = 'POI', color = '#8fd0ff', label = name;
        if (/РАКЕТ|КОСМОДРОМ/.test(name)) { short = 'МАРС'; color = '#ff8a4a'; label = 'КОСМОДРОМ · РАКЕТА НА МАРС'; }
        else if (/АЗС/.test(name)) { short = 'АЗС'; color = '#ffb347'; }
        else if (/КЛУБ/.test(name)) { short = 'КЛУБ'; color = '#ff6ade'; }
        else if (/ОРУЖЕЙН/.test(name)) { short = 'ОРУЖ'; color = '#ff8a6a'; }
        else if (/ПАРКОВКА/.test(name)) { short = 'ПАРК'; color = '#8fd0ff'; }
        else if (/КАТЕР/.test(name)) { short = 'КАТЕР'; color = '#6fe9ff'; label = 'КАТЕР · ОСТРОВ ТЮРЬМЫ'; }
        else if (/АВТОСАЛОН/.test(name)) { short = 'АВТО'; color = '#8fd0ff'; }
        else if (/ГАРАЖ/.test(name)) { short = 'ГАР'; color = '#8fd0ff'; }
        else if (/МАСТЕР|ТЮНИНГ/.test(name)) { short = 'СТО'; color = '#b56bff'; }
        else if (/МАГАЗИН/.test(name)) { short = 'МАГ'; color = '#58f2a0'; }
        else if (/БАНКОМАТ/.test(name)) { short = 'ATM'; color = '#ffe9a8'; }
        else if (/БАНК/.test(name)) { short = 'БАНК'; color = '#ffd24a'; }
        else if (/КАЗИНО/.test(name)) { short = 'КАЗ'; color = '#ff6ade'; }
        else if (/КОЛЕСО/.test(name)) { short = 'КОЛ'; color = '#ff8ec7'; }
        else if (/ФБР/.test(name)) { short = 'ФБР'; color = '#4aa3ff'; }
        poiList.push({ x: o.x, z: o.z, label, short, color, ax: 'r' });
      }
    }

    // подписи POI не наезжают друг на друга
    const placedLabels = [];
    const overlaps = (x, y, w, h) => placedLabels.some((r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + h > r.y);
    const drawPoi = (o) => {
      const bx = X(o.x) + (o.dx || 0), bz = Z(o.z) + (o.dy || 0);
      const rad = o.short.length > 3 ? 8 : 7;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.beginPath(); ctx.arc(bx + 1, bz + 2, rad, 0, TAU); ctx.fill();
      ctx.fillStyle = o.color;
      ctx.beginPath(); ctx.arc(bx, bz, rad, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(8,12,22,.9)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#08101c';
      ctx.font = `bold ${o.short.length > 3 ? 5.3 : 6.3}px Segoe UI`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(o.short, bx, bz + 0.4);
      ctx.textBaseline = 'alphabetic';
      if (!F.labels) return;
      ctx.font = 'bold 8px Segoe UI';
      const tw = ctx.measureText(o.label).width;
      let lx = bx, ly = bz;
      if (o.ax === 'r') { lx = bx + 11; ly = bz + 3; }
      else if (o.ax === 'l') { lx = bx - 11 - tw; ly = bz + 3; }
      else if (o.ax === 't') { lx = bx - tw / 2; ly = bz - 12; }
      else { lx = bx - tw / 2; ly = bz + 19; }
      const rx = lx - 3, ry = ly - 9, rw = tw + 6, rh = 12;
      if (overlaps(rx, ry, rw, rh)) return;
      placedLabels.push({ x: rx, y: ry, w: rw, h: rh });
      ctx.fillStyle = 'rgba(4,9,20,.8)';
      roundRect(rx, ry, rw, rh, 3); ctx.fill();
      ctx.fillStyle = '#eaf6ff';
      ctx.textAlign = 'left';
      ctx.fillText(o.label, lx, ly);
    };
    if (F.poi) for (const o of poiList) drawPoi(o);

    // ============ МАРКЕРЫ ЗАДАНИЙ / ЗАКАЗОВ / ТОЧКИ ============
    const drawPulse = (x, z, color, label, sub = '') => {
      const px = X(x), pz = Z(z);
      const pulse = 6 + Math.sin(tm * 5) * 1.6;
      ctx.save();
      ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(px, pz, pulse, 0, TAU); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(px, pz, pulse + 5, 0, TAU); ctx.stroke();
      ctx.restore();
      if (label) {
        ctx.font = 'bold 9px Segoe UI';
        const tw = ctx.measureText(label).width;
        const subTw = sub ? ctx.measureText(sub).width : 0;
        const bw = Math.max(tw, subTw) + 12;
        const bh = sub ? 26 : 15;
        const by = pz - pulse - bh - 8;
        ctx.fillStyle = 'rgba(4,9,20,.88)';
        roundRect(px - bw / 2, by, bw, bh, 4.5); ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 1;
        roundRect(px - bw / 2, by, bw, bh, 4.5); ctx.stroke();
        ctx.fillStyle = color; ctx.textAlign = 'center';
        ctx.fillText(label, px, by + 11);
        if (sub) {
          ctx.font = '7.5px Segoe UI'; ctx.fillStyle = '#e6f2ff';
          ctx.fillText(sub, px, by + 21);
        }
      }
    };
    if (F.mission && game.mission && game.mission.marker) {
      const m = game.mission.marker;
      drawPulse(m.x, m.z, '#ffcf4a', 'ЗАДАНИЕ', game.mission.title || '');
    }
    if (F.mission && game.jobs && game.jobs.job && game.jobs.job.marker) {
      const m = game.jobs.job.marker;
      drawPulse(m.x, m.z, '#7dff9a', 'ЗАКАЗ', m.title || '');
    }
    if (F.mission && game.waypoint) {
      const wx = X(game.waypoint.x), wz = Z(game.waypoint.z);
      // GPS-маршрут по дорожной сетке: игрок → ближайший перекрёсток → перекрёсток у цели → цель
      const halfG = 405, pitchG = 90;
      const snapG = (x, z) => ({
        x: -halfG + Math.max(0, Math.min(9, Math.round((x + halfG) / pitchG))) * pitchG,
        z: -halfG + Math.max(0, Math.min(9, Math.round((z + halfG) / pitchG))) * pitchG,
      });
      const A = snapG(p.x, p.z), B = snapG(game.waypoint.x, game.waypoint.z);
      const route = [ { x: p.x, z: p.z }, A ];
      if (Math.abs(A.x - B.x) > 1 && Math.abs(A.z - B.z) > 1) {
        // выбираем более короткий поворот: сначала по X или сначала по Z
        if (Math.abs(A.x - game.waypoint.x) + Math.abs(A.z - game.waypoint.z) < Math.abs(A.x - game.waypoint.x) + Math.abs(B.z - game.waypoint.z)) route.push({ x: B.x, z: A.z });
        else route.push({ x: A.x, z: B.z });
      }
      route.push(B, { x: game.waypoint.x, z: game.waypoint.z });
      ctx.save();
      ctx.strokeStyle = 'rgba(111,233,255,.5)';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(X(route[0].x), Z(route[0].z));
      for (let i = 1; i < route.length; i++) ctx.lineTo(X(route[i].x), Z(route[i].z));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,207,74,.75)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(X(route[0].x), Z(route[0].z));
      for (let i = 1; i < route.length; i++) ctx.lineTo(X(route[i].x), Z(route[i].z));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.save();
      ctx.shadowColor = '#ffcf4a'; ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffcf4a'; ctx.fillStyle = 'rgba(255,207,74,.3)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wz - 10); ctx.lineTo(wx + 8, wz); ctx.lineTo(wx, wz + 10); ctx.lineTo(wx - 8, wz); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      ctx.font = 'bold 8px Segoe UI';
      const dist = Math.round(Math.hypot(game.waypoint.x - p.x, game.waypoint.z - p.z));
      pill(`ТОЧКА · ${dist} М`, wx, wz + 20, 'rgba(4,9,20,.82)', '#ffcf4a', 'bold 8px Segoe UI', 5);
    }

    // ============ ДИНАМИКА ============
    // аптечки
    if (F.poi && game.medkits) {
      for (const k of game.medkits) {
        if (!k.active) continue;
        const x = X(k.x), z = Z(k.z);
        ctx.fillStyle = k.type === 'armor' ? '#6fb6ff' : '#58f2a0';
        ctx.fillRect(x - 4, z - 4, 8, 8);
        ctx.fillStyle = '#083a20';
        ctx.fillRect(x - 2.8, z - 0.8, 5.6, 1.6);
        ctx.fillRect(x - 0.8, z - 2.8, 1.6, 5.6);
      }
    }
    if (F.traffic) {
      // лодки и гидроциклы
      if (game.waterCraft) {
        for (const b of game.waterCraft) {
          ctx.fillStyle = b.driver === 'player' ? '#ffffff' : '#ff6ade';
          ctx.beginPath(); ctx.arc(X(b.group.position.x), Z(b.group.position.z), 3.5, 0, TAU); ctx.fill();
        }
      }
      // пассажирские боинги
      if (game.airliners) {
        for (const a of game.airliners) {
          if (a.wrecked) continue;
          const x = X(a.group.position.x), z = Z(a.group.position.z);
          ctx.fillStyle = '#9fe8ff';
          ctx.beginPath(); ctx.moveTo(x, z - 7); ctx.lineTo(x + 6, z + 4); ctx.lineTo(x - 6, z + 4); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(8,20,36,.85)'; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      // ПВО «Оса»
      if (game.pvaUnits) {
        for (const u of game.pvaUnits) {
          const x = X(u.group.position.x), z = Z(u.group.position.z);
          ctx.fillStyle = u.occupied ? '#6dffb0' : '#ffd15c';
          ctx.fillRect(x - 5, z - 5, 10, 10);
          ctx.fillStyle = 'rgba(8,12,22,.85)';
          ctx.fillRect(x - 2.2, z - 2.2, 4.4, 4.4);
        }
      }
      const drawTankMark = (tk, color) => {
        if (!tk || tk.wrecked) return;
        const x = X(tk.group.position.x), z = Z(tk.group.position.z);
        ctx.fillStyle = color;
        ctx.fillRect(x - 5, z - 5, 10, 10);
        ctx.fillStyle = 'rgba(8,12,22,.85)';
        ctx.fillRect(x - 2.5, z - 2.5, 5, 5);
      };
      drawTankMark(game.tank, game.tank && game.tank.driver === 'player' ? '#58f2a0' : '#ff6a2a');
      drawTankMark(game.personalTank, '#ffd27a');
      if (game.baseTanks) for (const tk of game.baseTanks) drawTankMark(tk, '#ff8a4a');
      const drawPlaneMark = (pl, color) => {
        if (!pl || pl.wrecked) return;
        const x = X(pl.group.position.x), z = Z(pl.group.position.z);
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(x, z - 6); ctx.lineTo(x + 5, z + 4); ctx.lineTo(x - 5, z + 4); ctx.closePath(); ctx.fill();
      };
      if (game.plane) drawPlaneMark(game.plane, '#ffcf4a');
      if (game.planes) for (const pl of game.planes) if (pl !== game.plane) drawPlaneMark(pl, '#ffe08a');
      // поток
      for (const c of game.traffic || []) {
        ctx.fillStyle = c.driver === 'ai-parked' ? 'rgba(180,220,255,.42)' : 'rgba(225,238,250,.55)';
        ctx.fillRect(X(c.group.position.x) - 1.7, Z(c.group.position.z) - 1.7, 3.4, 3.4);
      }
    }
    if (F.police) {
      // полиция / swat / армия
      for (const c of game.policeCars || []) {
        if (c.driver === 'player') continue;
        ctx.fillStyle = c.kind === 'swat' ? '#2f6bff' : c.kind === 'army' ? '#ff6a2a' : '#4aa3ff';
        ctx.fillRect(X(c.group.position.x) - 3, Z(c.group.position.z) - 3, 6, 6);
      }
      for (const c of game.cops || []) {
        if (c.dead) continue;
        ctx.fillStyle = c.tier === 'soldier' ? '#ff8a3a' : c.tier === 'swat' ? '#6aa8ff' : '#4aa3ff';
        ctx.fillRect(X(c.position.x) - 2, Z(c.position.z) - 2, 4, 4);
      }
      for (const h of game.helis || []) {
        ctx.fillStyle = '#ff4a4a';
        ctx.beginPath(); ctx.arc(X(h.group.position.x), Z(h.group.position.z), 4, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(X(h.group.position.x), Z(h.group.position.z), 7, 0, TAU); ctx.stroke();
      }
    }
    // Шурик
    if (F.poi && game.dog) {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(X(game.dog.group.position.x), Z(game.dog.group.position.z), 4, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1; ctx.stroke();
    }

    // ============ ИГРОК ============
    const Hd = this.mapHeading(game);
    const px = X(p.x), pz = Z(p.z);
    const pg = ctx.createRadialGradient(px, pz, 2, px, pz, 22);
    pg.addColorStop(0, 'rgba(111,233,255,.35)');
    pg.addColorStop(1, 'rgba(111,233,255,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(px, pz, 22, 0, TAU); ctx.fill();
    ctx.save();
    ctx.translate(px, pz);
    ctx.rotate(-Hd + Math.PI / 2);
    ctx.shadowColor = '#5ff2ff'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -9.5); ctx.lineTo(6.8, 7.5); ctx.lineTo(0, 3.8); ctx.lineTo(-6.8, 7.5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = 'bold 9px Segoe UI';
    const tyw = ctx.measureText('ТЫ').width;
    ctx.fillStyle = 'rgba(4,10,22,.85)';
    roundRect(px - tyw / 2 - 5, pz - 25, tyw + 10, 13, 4.5); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('ТЫ', px, pz - 15.5);

    // ============ КОМПАС ============
    {
      // роза ветров
      const rx = W - 46, ry = 48;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = 'rgba(140,220,255,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(140,220,255,.55)';
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(140,220,255,.25)';
      ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(0, 4); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(0, 4); ctx.lineTo(0, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cfefff'; ctx.font = 'bold 9px Segoe UI'; ctx.textAlign = 'center';
      ctx.fillText('С', 0, -28);
      ctx.fillStyle = 'rgba(200,235,255,.7)'; ctx.font = '8px Segoe UI';
      ctx.fillText('В', -31, 3); ctx.fillText('Ю', 31, 3);
      ctx.restore();
    }

    // рамка
    ctx.strokeStyle = 'rgba(111,233,255,.35)'; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    if (this.el.bmCoords) {
      const z = Math.round(this.bmView.zoom * 100);
      this.el.bmCoords.textContent = `X ${Math.round(p.x)} · Z ${Math.round(p.z)} · ${z}%`;
    }
  }
}
