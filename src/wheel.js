// wheel.js — радиальное колесо оружия в стиле GTA V (удержание Tab)
// 8 фиксированных секторов: пистолеты, ПП, автоматы, тяжёлое, дробовики, снайперки, метательное, ближний бой.
import { WEAPONS as WEAPON_META } from './weaponmeta.js';

const rad = (d) => (d * Math.PI) / 180;

export const WHEEL_SECTORS = [
  { id: 'pistol',  label: 'ПИСТОЛЕТЫ',   icon: 'pistol' },
  { id: 'smg',     label: 'ПП',          icon: 'smg' },
  { id: 'rifle',   label: 'АВТОМАТЫ',    icon: 'rifle' },
  { id: 'heavy',   label: 'ТЯЖЁЛОЕ',     icon: 'heavy' },
  { id: 'shotgun', label: 'ДРОБОВИКИ',   icon: 'shotgun' },
  { id: 'sniper',  label: 'СНАЙПЕРКИ',   icon: 'sniper' },
  { id: 'throw',   label: 'МЕТАТЕЛЬНОЕ', icon: 'throw' },
  { id: 'melee',   label: 'БЛИЖНИЙ БОЙ', icon: 'melee' },
];

const CAT_OF = {
  pistol: 'pistol', smg: 'smg', rifle: 'rifle', shotgun: 'shotgun', sniper: 'sniper',
  rpg: 'heavy', minigun: 'heavy', pva: 'heavy', hammer: 'melee',
};

export const CAT_WEAPONS = {
  pistol: ['pistol'], smg: ['smg'], rifle: ['rifle'], heavy: ['rpg', 'minigun'],
  shotgun: ['shotgun'], sniper: ['sniper'], throw: [], melee: ['hammer'],
};

function iconSvg(name, cls = 'wh-ico') {
  const P = {
    pistol: '<path d="M6 9h22v7h-4l-2 4h-5l1-4H6z"/><path d="M11 16h5v4h-4z"/>',
    smg: '<path d="M4 10h26v6h-7l-1 4h-5l1-4h-3v5h-4v-5H4z"/><path d="M16 16h4v7h-3z"/>',
    rifle: '<path d="M2 11h34v5h-8l-2 4h-5l1-4H13v4H8v-4H2z"/><path d="M18 16h4l1 6h-4z"/>',
    heavy: '<path d="M2 10h36v7h-9v4h-7v-4H12v3H7v-3H2z"/><circle cx="33" cy="13.5" r="2.2"/>',
    shotgun: '<path d="M2 11h34v4h-6v3h-8v-3H14v4h-5v-4H2z"/>',
    sniper: '<path d="M2 12h38v4h-8v4h-5v-4H17v3h-4v-3H9v4H5v-4H2z"/><rect x="18" y="7" width="12" height="4" rx="1"/>',
    throw: '<path d="M16 4a12 12 0 1 1-8.5 20.5l3.2-3.2A7.6 7.6 0 1 0 16 8.4V12l-7-5 7-5z"/><circle cx="16" cy="17" r="4"/>',
    melee: '<path d="M8 27l14-14 4-6 2 2-6 4-14 14z"/><path d="M6 22l8 8-3 3-8-8z"/>',
  };
  return `<svg class="${cls}" viewBox="0 0 40 36" aria-hidden="true">${P[name] || P.pistol}</svg>`;
}

function statBars(w) {
  const rate = 1 - Math.min(1, w.rate / 1.4);
  const acc = 1 - Math.min(1, w.spread / 0.1);
  const dmg = Math.min(1, w.dmg / 260);
  const rng = Math.min(1, w.range / 520);
  const tempo = Math.min(1, (w.mag / 150) * 0.5 + rate * 0.5);
  return [
    ['УРОН', dmg], ['СКОРОСТР.', rate], ['ТОЧНОСТЬ', acc], ['ДАЛЬНОСТЬ', rng], ['ТЕМП', tempo],
  ];
}

export class WeaponWheel {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('wheel');
    this.open = false;
    this.sel = 0;
    this.catIdx = {};
    this.vx = 0; this.vy = 0;
    this.moved = false;
    this.openedAt = 0;
    this._build();
  }

  _build() {
    const el = this.root;
    if (!el) return;
    el.innerHTML = '';
    const wrap = document.createElement('div');
    wrap.className = 'wh-wrap';
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('class', 'wh-svg');
    this.secEls = [];
    this.itemEls = [];
    const r0 = 26.5, r1 = 48.5, gap = 1.4;
    for (let i = 0; i < 8; i++) {
      const a0 = rad(-90 + i * 45 - 22.5 + gap);
      const a1 = rad(-90 + i * 45 + 22.5 - gap);
      const x0 = 50 + Math.cos(a0) * r1, y0 = 50 + Math.sin(a0) * r1;
      const x1 = 50 + Math.cos(a1) * r1, y1 = 50 + Math.sin(a1) * r1;
      const x2 = 50 + Math.cos(a1) * r0, y2 = 50 + Math.sin(a1) * r0;
      const x3 = 50 + Math.cos(a0) * r0, y3 = 50 + Math.sin(a0) * r0;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r1} ${r1} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} L${x2.toFixed(2)} ${y2.toFixed(2)} A${r0} ${r0} 0 0 0 ${x3.toFixed(2)} ${y3.toFixed(2)} Z`);
      p.setAttribute('class', 'wh-sec');
      svg.appendChild(p);
      this.secEls.push(p);

      const item = document.createElement('div');
      item.className = 'wh-item';
      const mid = rad(-90 + i * 45);
      item.style.left = (50 + Math.cos(mid) * 37.5) + '%';
      item.style.top = (50 + Math.sin(mid) * 37.5) + '%';
      item.innerHTML = `<span class="ico">${iconSvg(WHEEL_SECTORS[i].icon)}</span><span class="lbl">${WHEEL_SECTORS[i].label}</span><span class="cnt"></span>`;
      wrap.appendChild(item);
      this.itemEls.push(item);
    }
    wrap.appendChild(svg);

    const center = document.createElement('div');
    center.className = 'wh-center';
    center.innerHTML = `
      <div id="wh-name">—</div>
      <div id="wh-cat"></div>
      <div id="wh-ammo"></div>
      <div id="wh-stats"></div>`;
    wrap.appendChild(center);

    const bottom = document.createElement('div');
    bottom.className = 'wh-bottom';
    bottom.innerHTML = `
      <div class="wh-vitals">
        <div class="wh-armor"><span class="ic">◈</span><span id="wh-armor-v">0</span></div>
        <div class="wh-hp"><i id="wh-hp-fill"></i><span id="wh-hp-v">100</span></div>
      </div>
      <div class="wh-hint">TAB — ВЫБРАТЬ · КОЛЕСО МЫШИ — ОРУЖИЕ В КАТЕГОРИИ · ESC — ЗАКРЫТЬ</div>`;
    wrap.appendChild(bottom);

    el.appendChild(wrap);
    this.el = {
      name: center.querySelector('#wh-name'),
      cat: center.querySelector('#wh-cat'),
      ammo: center.querySelector('#wh-ammo'),
      stats: center.querySelector('#wh-stats'),
      armor: bottom.querySelector('#wh-armor-v'),
      hpFill: bottom.querySelector('#wh-hp-fill'),
      hpV: bottom.querySelector('#wh-hp-v'),
    };
  }

  catOf(key) { return CAT_OF[key] || 'pistol'; }

  _arr(id) {
    const base = CAT_WEAPONS[id] || [];
    if (id === 'heavy' && this.game && this.game.pva && this.game.pva.hasPVA) return [...base, 'pva'];
    return base;
  }

  show(now) {
    const g = this.game;
    const p = g.player;
    this.open = true;
    this.moved = false;
    this.openedAt = now;
    this.vx = 0; this.vy = 0;
    const curCat = this.catOf(p.weapon);
    const si = Math.max(0, WHEEL_SECTORS.findIndex((s) => s.id === curCat));
    this.sel = si;
    for (const k in CAT_WEAPONS) {
      const arr = this._arr(k);
      if (arr.includes(p.weapon)) this.catIdx[k] = arr.indexOf(p.weapon);
      else if (this.catIdx[k] === undefined) this.catIdx[k] = 0;
    }
    if (this.catIdx[curCat] === undefined) this.catIdx[curCat] = 0;
    this.root.classList.add('on');
    this._refresh();
  }

  hide() {
    this.open = false;
    this.root.classList.remove('on');
  }

  move(dx, dy) {
    if (!this.open) return;
    this.vx += dx; this.vy += dy;
    const len = Math.hypot(this.vx, this.vy);
    if (len > 140) { this.vx *= 140 / len; this.vy *= 140 / len; }
    if (len > 14) {
      this.moved = true;
      const ang = Math.atan2(this.vy, this.vx);
      const idx = ((Math.round((ang + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8;
      if (idx !== this.sel) {
        this.sel = idx;
        this._refresh();
      }
    }
  }

  cycle(dir) {
    if (!this.open) return;
    const sec = WHEEL_SECTORS[this.sel];
    const arr = this._arr(sec.id);
    if (!arr || !arr.length) return;
    this.catIdx[sec.id] = ((this.catIdx[sec.id] || 0) + dir + arr.length) % arr.length;
    this.moved = true;
    this._refresh();
  }

  _refresh() {
    const g = this.game;
    const p = g.player;
    const sec = WHEEL_SECTORS[this.sel];
    const arr = this._arr(sec.id);
    const curKey = g.player.weapon;
    const wIdx = Math.min(this.catIdx[sec.id] || 0, Math.max(0, arr.length - 1));
    const key = arr.length ? arr[wIdx] : null;
    const w = key ? WEAPON_META[key] : null;

    for (let i = 0; i < 8; i++) {
      const s = WHEEL_SECTORS[i];
      const sArr = this._arr(s.id);
      const empty = !sArr.length;
      this.secEls[i].classList.toggle('sel', i === this.sel);
      this.secEls[i].classList.toggle('empty', empty);
      this.secEls[i].classList.toggle('cur', sArr.includes(curKey));
      const it = this.itemEls[i];
      it.classList.toggle('sel', i === this.sel);
      it.classList.toggle('empty', empty);
      const cnt = it.querySelector('.cnt');
      if (empty) cnt.textContent = '—';
      else if (sArr.length > 1) {
        const ci = Math.min(this.catIdx[s.id] || 0, sArr.length - 1);
        cnt.textContent = `${ci + 1}/${sArr.length} · ${WEAPON_META[sArr[ci]].short || ''}`;
      } else {
        const k = sArr[0];
        const ammo = this._ammoOf(k);
        cnt.textContent = k === 'hammer' ? '∞' : k === 'pva' ? '1 УСТ.' : `${ammo.a}/${ammo.r}`;
      }
    }

    if (!w) {
      this.el.name.textContent = 'ПУСТО';
      this.el.cat.textContent = sec.label;
      this.el.ammo.textContent = '—';
      this.el.stats.innerHTML = '';
    } else {
      const ammo = this._ammoOf(key);
      this.el.name.textContent = w.name;
      this.el.cat.textContent = sec.label + (arr.length > 1 ? ` · ${wIdx + 1}/${arr.length}` : '');
      this.el.ammo.textContent = key === 'hammer' ? '∞' : key === 'pva' ? 'F — ПОСТАВИТЬ' : `${ammo.a} / ${ammo.r}`;
      this.el.stats.innerHTML = statBars(w).map(([lbl, v]) =>
        `<div class="st"><span>${lbl}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    }

    const maxHp = p.maxHealth || 100;
    this.el.armor.textContent = String(Math.round(p.armor || 0));
    this.el.hpFill.style.transform = `scaleX(${Math.max(0, Math.min(1, p.health / maxHp))})`;
    this.el.hpV.textContent = `${Math.max(0, Math.round(p.health))} / ${maxHp}`;
  }

  _ammoOf(key) {
    const p = this.game.player;
    if (p.weapon === key) return { a: p.ammo, r: p.reserve };
    const st = p._ammoStore && p._ammoStore[key];
    if (st) return { a: st.ammo, r: st.reserve };
    const w = WEAPON_META[key];
    return { a: w ? w.mag : 0, r: w ? w.reserve : 0 };
  }

  pick() {
    const sec = WHEEL_SECTORS[this.sel];
    const arr = this._arr(sec.id);
    if (!arr.length) return null;
    return arr[Math.min(this.catIdx[sec.id] || 0, arr.length - 1)];
  }
}
