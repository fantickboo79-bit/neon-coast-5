// title.js — главное меню «NEON COAST 5»: неоновая сцена, 5 кнопок, панели, ТАФФ-эффект
const SAVE_KEY = 'gta6_save_v1';

const TAFF_WORDS = ['ТАФФ!', 'ТАФФ', '228', 'ЖАРА', 'ВОТ ЭТО ТАФФ', 'БАЗА', 'СИГМА', 'ЛЕГЕНДА', 'ТАФФ!!!', 'КРАШ', 'ФЛЕКС', 'ТОП'];
const TAFF_EMOJI = ['🔥', '💪', '😎', '⚡', '🥇', '💎', '🕶️', '🐕', '💯', '🚗'];
const TAFF_COLORS = ['#ffd15c', '#ff5fd2', '#6fe9ff', '#ff7a2e', '#9dff6f', '#ffffff', '#c48bff'];

export class TitleMenu {
  constructor(game) {
    this.game = game;
    this.selChar = 'alexey';
    this.el = {
      root: document.getElementById('title'),
      stage: document.getElementById('t-stage'),
      nav: document.getElementById('t-nav'),
      note: document.getElementById('t-note'),
      panel: document.getElementById('t-panel'),
      card: document.getElementById('t-card'),
      exit: document.getElementById('t-exit-screen'),
      fx: document.getElementById('t-taff-fx'),
    };
    this.items = [...this.el.nav.querySelectorAll('.t-hit')];
    this.sel = 0;
    this.visible = false;
    this.openPanel = null;
    this.noteTimer = 0;
    this.taffTimer = 0;
    this.taffCd = 0;

    this.items.forEach((it, i) => {
      it.addEventListener('mouseenter', () => this.select(i));
      it.addEventListener('click', (e) => {
        e.preventDefault();
        this.select(i);
        this.activate();
      });
    });

    document.getElementById('t-exit-back').addEventListener('click', () => {
      this.el.exit.classList.add('hidden');
    });

    this._onKey = (e) => this.onKey(e);
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('resize', () => this.fit());
    this._bindPanelScroll();
    this.fit();
  }

  // iOS WKWebView + body touch-action:none блокирует нативный скролл карточки —
  // тянем scrollTop вручную по pointermove, клик после протяжки гасим.
  _bindPanelScroll() {
    const card = this.el.card;
    let drag = null;
    card.addEventListener('pointerdown', (e) => {
      drag = { id: e.pointerId, y: e.clientY, top: card.scrollTop, moved: 0 };
    }, { passive: true });
    card.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y;
      if (Math.abs(dy) > drag.moved) drag.moved = Math.abs(dy);
      if (drag.moved > 5) {
        card.scrollTop = drag.top - dy;
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = drag.moved;
      drag = null;
      if (moved > 8) {
        const swallow = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
        card.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => card.removeEventListener('click', swallow, true), 350);
      }
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    card.addEventListener('pointerleave', end);
  }

  _setPanelMode(on) {
    document.body.classList.toggle('tpanel', !!on);
  }

  // арт 16:9 вписан в экран через contain: .t-stage уже центрирован CSS, тут только --k для эффектов
  fit() {
    const w = window.innerWidth, h = window.innerHeight;
    const k = Math.min(w / 1600, h / 900);
    this.el.stage.style.setProperty('--k', String(k));
    const hints = document.querySelector('#title .tm-hints');
    const ver = document.querySelector('#title .t-ver');
    if (hints) hints.style.display = h < 560 ? 'none' : '';
    if (ver) ver.style.display = h < 520 ? 'none' : '';
  }

  show() {
    this.visible = true;
    this.el.root.classList.remove('hidden');
    this.el.panel.classList.add('hidden');
    this.el.exit.classList.add('hidden');
    this.openPanel = null;
    this._setPanelMode(false);
    this.clearTaff();
    this.fit();
    this.select(0);
    this.game.paused = true;
  }

  hide() {
    this.visible = false;
    this.el.root.classList.add('hidden');
    this.el.panel.classList.add('hidden');
    this.el.exit.classList.add('hidden');
    this.openPanel = null;
    this._setPanelMode(false);
    this.clearTaff();
  }

  select(i) {
    this.sel = (i + this.items.length) % this.items.length;
    this.items.forEach((it, k) => it.classList.toggle('sel', k === this.sel));
  }

  note(text) {
    this.el.note.textContent = text;
    this.el.note.classList.add('on');
    clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => this.el.note.classList.remove('on'), 2600);
  }

  activate() {
    const act = this.items[this.sel].dataset.act;
    if (act === 'story') {
      this.openCharacters();
    } else if (act === 'settings') {
      this.openSettings();
    } else if (act === 'credits') {
      this.openCredits();
    } else if (act === 'taff') {
      this.doTaff();
    } else if (act === 'exit') {
      this.el.exit.classList.remove('hidden');
    }
  }

  // «СДЕЛАТЬ ТАФФ» — тряска сцены, танец героев и псов, штамп и дождь из надписей
  doTaff() {
    const now = performance.now();
    if (now < this.taffCd) return;
    this.taffCd = now + 600;
    const stage = this.el.stage;
    const fx = this.el.fx;
    if (!stage || !fx) return;
    const words = ['ТАФФ!', 'БАЗА!', '228', 'ТАФФ-ТАФФ!', 'ОГОНЬ!', 'МУСКУЛ!', 'АБСОЛЮТНЫЙ ТАФФ!', 'ШУРИК!', 'ТАФФ-БРАТАН!', 'ТАЧКА!', 'ВАУ!', 'ТАФФ-СТАЙЛ!'];
    const colors = ['#ffd15c', '#ff5fd2', '#6fe9ff', '#fff6c9', '#ff9a3c', '#b48cff'];
    clearTimeout(this.taffTimer);
    stage.classList.remove('taff');
    // перезапуск CSS-анимации
    void stage.offsetWidth;
    stage.classList.add('taff');
    fx.innerHTML = '';
    for (let i = 0; i < 36; i++) {
      const s = document.createElement('span');
      s.textContent = words[Math.floor(Math.random() * words.length)];
      s.style.left = `${Math.round(Math.random() * 92)}%`;
      s.style.fontSize = `${18 + Math.round(Math.random() * 36)}px`;
      s.style.color = colors[Math.floor(Math.random() * colors.length)];
      s.style.textShadow = `0 0 18px ${s.style.color}, 0 4px 0 rgba(30,8,40,.9)`;
      s.style.animationDuration = `${(1.5 + Math.random() * 1.5).toFixed(2)}s`;
      s.style.animationDelay = `${(Math.random() * 1.1).toFixed(2)}s`;
      s.style.animationIterationCount = '1';
      fx.appendChild(s);
    }
    this.note('ТАФФ СДЕЛАН! АБСОЛЮТНЫЙ ТАФФ-РЕЖИМ АКТИВИРОВАН');
    try {
      this.game.audio?.hit?.();
      this.game.audio?.cash?.();
    } catch (e) { /* audio may be locked until first gesture */ }
    this.taffTimer = setTimeout(() => {
      stage.classList.remove('taff');
      fx.innerHTML = '';
    }, 3400);
  }

  clearTaff() {
    clearTimeout(this.taffTimer);
    if (this.el.stage) this.el.stage.classList.remove('taff');
    if (this.el.fx) this.el.fx.innerHTML = '';
  }

  openCharacters() {
    const g = this.game;
    this.openPanel = 'characters';
    const chars = g.charList || [];
    const sel = this.selChar || 'alexey';
    const cards = chars.map((c) => `
      <button class="t-char${c.id === sel ? ' sel' : ''}" data-char="${c.id}" style="--c:${c.color}">
        <span class="pick">ВЫБРАН</span>
        <div class="swatch"></div>
        <div class="badge">${c.id === 'alexey' ? 'ОСНОВНОЙ ГЕРОЙ' : c.id === 'chop' ? 'ЛЕГЕНДА РАЙОНА' : c.id === 'ludma' ? 'СУПЕРСИЛА' : c.id === 'badym' ? 'БОГАТЕЙ' : 'ПЁС-ГИГАНТ'}</div>
        <h4>${c.name}</h4>
        <div class="role">${c.role}</div>
        <div class="tag">${c.tag}</div>
        <ul>${c.abilities.map((a) => `<li>${a}</li>`).join('')}</ul>
      </button>`).join('');
    this.el.card.classList.add('wide');
    this.el.card.innerHTML = `
      <h2>ВЫБОР ПЕРСОНАЖА</h2>
      <div class="lead">ПЯТЬ ГЕРОЕВ NEON COAST 5 · КЛИКНИ КАРТОЧКУ И НАЧНИ ИГРУ</div>
      <div class="t-chars" id="t-chars">${cards}</div>
      <button class="back" id="t-start">▶ НАЧАТЬ ИГРУ</button>
      <button class="back" id="ts-back" style="margin-left:10px">← НАЗАД (ESC)</button>`;
    const choose = (id) => {
      this.selChar = id;
      g.pendingChar = id;
      this.el.card.querySelectorAll('.t-char').forEach((c) => c.classList.toggle('sel', c.dataset.char === id));
    };
    this.el.card.querySelectorAll('.t-char').forEach((c) => {
      c.addEventListener('click', () => { choose(c.dataset.char); g.audio.hit?.(); });
      c.addEventListener('dblclick', () => g.startFromTitle(c.dataset.char));
    });
    this.el.card.querySelector('#t-start').onclick = () => g.startFromTitle(this.selChar);
    this.el.card.querySelector('#ts-back').onclick = () => this.closePanel();
    this.el.panel.classList.remove('hidden');
    this.el.card.scrollTop = 0;
    this._setPanelMode(true);
  }

  openSettings() {
    const g = this.game;
    this.openPanel = 'settings';
    this.el.card.classList.remove('wide');
    this.el.card.innerHTML = `
      <h2>НАСТРОЙКИ</h2>
      <div class="lead">ГРАФИКА · ЗВУК · ВРЕМЯ СУТОК</div>
      <h3>Качество графики</h3>
      <div class="t-row">
        <select id="ts-quality">
          <option value="low">Низкое</option>
          <option value="medium">Среднее</option>
          <option value="high">Высокое</option>
          <option value="ultra">Ультра</option>
        </select>
      </div>
      <h3>Громкость</h3>
      <div class="t-row"><input id="ts-volume" type="range" min="0" max="100" value="65"><span id="ts-volume-v">65</span></div>
      <h3>Время суток</h3>
      <div class="t-row"><input id="ts-tod" type="range" min="0" max="100" value="55"><span id="ts-tod-v">18:00</span></div>
      <button class="back" id="ts-back">← НАЗАД (ESC)</button>`;
    const q = this.el.card.querySelector('#ts-quality');
    q.value = g.quality;
    q.onchange = () => { g.setQuality(q.value); };
    const vol = this.el.card.querySelector('#ts-volume');
    const volv = this.el.card.querySelector('#ts-volume-v');
    vol.value = Math.round((g.audio?.volume ?? 0.65) * 100);
    volv.textContent = vol.value;
    vol.oninput = () => {
      g.audio?.setVolume?.(Number(vol.value) / 100);
      volv.textContent = vol.value;
      g.syncMenuControls?.();
    };
    const tod = this.el.card.querySelector('#ts-tod');
    const todv = this.el.card.querySelector('#ts-tod-v');
    tod.value = String(Math.round((g.todValue ?? 0.55) * 100));
    tod.oninput = () => {
      g.setTod?.(Number(tod.value) / 100);
      todv.textContent = g.hud?.el?.clock?.textContent || '';
      g.syncMenuControls?.();
    };
    this.el.card.querySelector('#ts-back').onclick = () => this.closePanel();
    this.el.panel.classList.remove('hidden');
    this.el.card.scrollTop = 0;
    this._setPanelMode(true);
  }

  openCredits() {
    this.openPanel = 'credits';
    this.el.card.classList.remove('wide');
    this.el.card.innerHTML = `
      <h2>АВТОРЫ</h2>
      <div class="lead">NEON COAST 5 · ПУКИЧЕВО · ХАДЫМОВО · КОСУЛЬСК · WEB EDITION</div>
      <div class="credits-roll">
        <p class="role">Идея и продакшн</p><p class="who">Olivia</p>
        <p class="role">Движок и мир</p><p class="who">Three.js r160 · процедурный Неон-Коуст: 3 города, 3 села, море, острова, военная база и Марс</p>
        <p class="role">Интро</p><p class="who">Team Roar · GTA 6 Intro Mod</p>
        <p class="role">Такса-компаньон</p><p class="who">Шурик · золотая цепочка · очки по цене машины</p>
        <p class="role">Герои</p><p class="who">Алексей · Шурик · Лудма Алба · Бадым · Пёсик Боб</p>
        <p class="role">Особая благодарность</p><p class="who">всем, кто садится за руль в 3 часа ночи</p>
      </div>
      <h3>Управление</h3>
      <p><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> — движение · <kbd>Shift</kbd> — бег · <kbd>Space</kbd> — прыжок / ручник<br>
      <kbd>F</kbd> — сесть/выйти: машина, полицейская, танк, самолёт, лодка, гидроцикл · <kbd>V</kbd> — вид от первого лица<br>
      <kbd>Tab</kbd> — колесо оружия и ПВО «Оса» (удерживай, мышь — сектор, отпусти — взять) · <kbd>1</kbd>–<kbd>7</kbd> — быстрое оружие<br>
      <kbd>ЛКМ</kbd> — огонь · <kbd>ПКМ</kbd> — прицел · <kbd>R</kbd> — перезарядка · <kbd>M</kbd> — большая карта<br>
      <kbd>T</kbd> — танцевать с Шуриком (повторное нажатие — стоп) · <kbd>G</kbd> — Шурик, фас! · <kbd>Esc</kbd> — пауза</p>
      <h3>ПВО «Оса»</h3>
      <p>Возьми комплекс в пустыне (ТАВ — сектор «ПВО»), поставь снаружи, <kbd>F</kbd> — сесть за пульт,
      наведись на цель до захвата, <kbd>ЛКМ</kbd> — пуск ракеты. <kbd>F</kbd> — покинуть комплекс.</p>
      <h3>Лудма Алба</h3>
      <p><kbd>C</kbd> — полёт · <kbd>Space</kbd>/<kbd>Shift</kbd> — вверх/вниз · <kbd>X</kbd> — лазерное зрение ·
      <kbd>Q</kbd> — крик и гроза · <kbd>Z</kbd> — сокрушительный удар · <kbd>E</kbd> — чёрная дыра</p>
      <button class="back" id="ts-back">← НАЗАД (ESC)</button>`;
    this.el.card.querySelector('#ts-back').onclick = () => this.closePanel();
    this.el.panel.classList.remove('hidden');
    this.el.card.scrollTop = 0;
    this._setPanelMode(true);
  }

  closePanel() {
    this.openPanel = null;
    this.el.panel.classList.add('hidden');
    this.el.card.classList.remove('wide');
    this._setPanelMode(false);
  }

  onKey(e) {
    if (!this.visible) return;
    if (!this.el.exit.classList.contains('hidden')) {
      if (e.code === 'Escape') this.el.exit.classList.add('hidden');
      return;
    }
    if (this.openPanel) {
      if (e.code === 'Escape') { this.closePanel(); e.preventDefault(); }
      else if (this.openPanel === 'characters') {
        const cards = [...this.el.card.querySelectorAll('.t-char')];
        const ids = cards.map((c) => c.dataset.char);
        const cur = Math.max(0, ids.indexOf(this.selChar));
        const choose = (id) => {
          this.selChar = id;
          this.game.pendingChar = id;
          cards.forEach((c) => c.classList.toggle('sel', c.dataset.char === id));
        };
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { choose(ids[(cur - 1 + ids.length) % ids.length]); e.preventDefault(); }
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') { choose(ids[(cur + 1) % ids.length]); e.preventDefault(); }
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') { this.game.startFromTitle(this.selChar); e.preventDefault(); }
      }
      return;
    }
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { this.select(this.sel - 1); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { this.select(this.sel + 1); e.preventDefault(); }
    else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') { this.activate(); e.preventDefault(); }
  }
}

export function readSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

export function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* storage blocked */ }
}
