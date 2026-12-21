// phone.js — iPhone 7: корпус, экран, домашний экран, запуск приложений
import { APPS, renderApp } from './phone_apps.js';

export class Phone {
  constructor(game) {
    this.game = game;
    this.isOpen = false;
    this.activeApp = null;
    this.appUpdate = null;
    this.pendingCapture = false;
    this.toastT = 0;
    this.clockAcc = 0;
    this.musicOn = true;
    this.musicTrack = 0;
    this.voiceTimer = 0;
    this.callTimer = 0;
    this.callTarget = null;
    this.stopwatch = { running: false, t: 0 };
    this.photos = [];
    this.root = document.getElementById('phone');
    if (!this.root) return;
    this.root.innerHTML = `
      <div class="ph-dim"></div>
      <div class="ph-device">
        <div class="ph-antennas"></div>
        <div class="ph-top">
          <span class="ph-cam"></span>
          <span class="ph-speaker"></span>
        </div>
        <div class="ph-screen">
          <div class="ph-status">
            <span class="ph-time">9:41</span>
            <span class="ph-right">
              <span class="ph-sig"><i></i><i></i><i></i><i></i><i></i></span>
              <span class="ph-wifi"></span>
              <span class="ph-batt"><i></i></span>
            </span>
          </div>
          <div class="ph-pages">
            <div class="ph-home">
              <div class="ph-grid"></div>
              <div class="ph-dots"><i class="on"></i><i></i></div>
              <div class="ph-dock"></div>
            </div>
            <div class="ph-app hidden"></div>
          </div>
          <div class="ph-toast"></div>
        </div>
        <button class="ph-homebtn" type="button" aria-label="Домой"></button>
      </div>
      <div class="ph-legend"><b>H</b> или <b>Esc</b> — закрыть телефон · клики мышью</div>
    `;
    this.elTime = this.root.querySelector('.ph-time');
    this.elHome = this.root.querySelector('.ph-home');
    this.elGrid = this.root.querySelector('.ph-grid');
    this.elDock = this.root.querySelector('.ph-dock');
    this.elApp = this.root.querySelector('.ph-app');
    this.elToast = this.root.querySelector('.ph-toast');
    this.elBatt = this.root.querySelector('.ph-batt i');

    this.renderHome();
    // iOS WKWebView + body touch-action:none блокирует нативный скролл — тянем scrollTop вручную.
    this._bindScroll(this.elApp);
    this._bindScroll(this.elGrid);

    this.root.addEventListener('click', (e) => {
      const appBtn = e.target.closest('.ph-icon[data-app]');
      if (appBtn) {
        this.openApp(appBtn.dataset.app);
        return;
      }
      if (e.target.closest('.ph-homebtn') || e.target.closest('[data-back]')) {
        this.showHome();
      }
    });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    const dim = this.root.querySelector('.ph-dim');
    if (dim) dim.addEventListener('pointerdown', (e) => { e.preventDefault(); this.close(); });
    this.syncClock(true);
  }

  _bindScroll(el) {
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

  renderHome() {
    if (!this.elGrid) return;
    const icon = (a) => `
      <button class="ph-icon" type="button" data-app="${a.id}" title="${a.name}">
        <span class="ph-ico"><img src="./assets/phone/icons/${a.icon}.png" alt="" draggable="false"></span>
        <span class="ph-label">${a.name}</span>
      </button>`;
    this.elGrid.innerHTML = APPS.filter((a) => !a.dock).map(icon).join('');
    this.elDock.innerHTML = APPS.filter((a) => a.dock).map(icon).join('');
  }

  open() {
    const g = this.game;
    if (!this.root || this.isOpen) return;
    if (!g.started || g.paused || (g.title && g.title.visible) || (g.intro && g.intro.active)) return;
    if (g.hud.bigMapOpen) g.hud.toggleBigMap(g);
    this.isOpen = true;
    this.root.classList.remove('hidden');
    g.audio.uiOpen?.();
    g.audio.phoneVibe?.();
    g.mouse.left = false;
    g.mouse.right = false;
    g.mouse.dx = 0;
    g.mouse.dy = 0;
    for (const k of Object.keys(g.keys)) g.keys[k] = false;
    document.exitPointerLock?.();
    this.showHome();
    this.syncClock(true);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.activeApp = null;
    this.appUpdate = null;
    this.root.classList.add('hidden');
    const g = this.game;
    g.audio.uiClose?.();
    if (g.started && !g.paused && !(g.intro && g.intro.active)) {
      g.clock.getDelta();
      if (!g.touch || !g.touch.enabled) g.canvas.requestPointerLock?.();
    }
  }

  toggle() {
    if (this.isOpen) this.close(); else this.open();
  }

  // Возвращает true, если клавишу поглотил телефон
  handleKey(e) {
    if (!this.isOpen) return false;
    const tag = (e.target && e.target.tagName) || '';
    if (e.code === 'Escape') {
      if (this.activeApp) { this.showHome(); return true; }
      this.close();
      return true;
    }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
    if (e.code === 'KeyH') { this.close(); return true; }
    if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') && tag === 'BUTTON') return false;
    return true; // остальные игровые клавиши не проходят в игру
  }

  showHome() {
    if (this.activeApp) this.game.audio.uiBack?.();
    this.activeApp = null;
    this.appUpdate = null;
    if (this.elApp) {
      this.elApp.classList.add('hidden');
      this.elApp.innerHTML = '';
    }
    if (this.elHome) this.elHome.classList.remove('hidden');
  }

  openApp(id) {
    if (!APPS.some((a) => a.id === id)) return;
    this.game.audio.uiClick?.();
    this.activeApp = id;
    this.appUpdate = null;
    if (this.elHome) this.elHome.classList.add('hidden');
    const el = this.elApp;
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.remove('ph-open-anim');
    void el.offsetWidth;
    el.classList.add('ph-open-anim');
    el.innerHTML = '';
    el.dataset.appid = id;
    el.style.backgroundImage = "linear-gradient(rgba(18,18,24,.72), rgba(18,18,24,.82)), url('./assets/phone/wall/WallpaperBlur.jpg')";
    const api = {
      phone: this,
      game: this.game,
      el,
      root: this.root,
      toast: (m) => this.toast(m),
      rerender: () => { if (this.activeApp === id) this.openApp(id); },
      setUpdate: (fn) => { if (this.activeApp === id) this.appUpdate = fn; },
      back: () => this.showHome(),
    };
    const upd = renderApp(id, api);
    // IMPL может вернуть функцию обновления напрямую или зарегистрировать её через setUpdate
    if (typeof upd === 'function') this.appUpdate = upd;
    else if (typeof this.appUpdate !== 'function') this.appUpdate = null;
  }

  toast(msg) {
    if (!this.elToast) return;
    this.game.audio.messageReceive?.();
    this.elToast.textContent = msg;
    this.elToast.classList.add('on');
    this.toastT = 1.9;
  }

  syncClock(force = false) {
    if (!this.elTime) return;
    const g = this.game;
    let hh = 9, mm = 41;
    if (g.world && g.world.state) {
      const hours = g.world.state.clock * 24;
      hh = Math.floor(hours) % 24;
      mm = Math.floor((hours - Math.floor(hours)) * 60);
    }
    const txt = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    if (force || this.elTime.textContent !== txt) this.elTime.textContent = txt;
    if (this.elBatt) {
      const hp = g.player ? Math.max(8, Math.round(g.player.health)) : 100;
      this.elBatt.style.width = hp + '%';
    }
  }

  update(dt) {
    if (!this.isOpen) return;
    this.clockAcc += dt;
    if (this.clockAcc > 0.2) {
      this.clockAcc = 0;
      this.syncClock();
    }
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) this.elToast && this.elToast.classList.remove('on');
    }
    if (this.appUpdate) {
      try { this.appUpdate(dt); } catch (err) { console.error('phone app update', err); }
    }
  }

  // Вызывается сразу после composer.render(), пока буфер кадра ещё жив
  grabFrame() {
    if (!this.pendingCapture) return;
    this.pendingCapture = false;
    const g = this.game;
    try {
      const c = g.renderer.domElement;
      // буфер не сохраняется между кадрами (preserveDrawingBuffer:false — быстрее),
      // поэтому кадр для снимка перерисовываем прямо перед захватом
      if (g.bloom && g.bloom.enabled) g.composer.render();
      else g.renderer.render(g.scene, g.camera);
      const data = c.toDataURL('image/jpeg', 0.82);
      this.photos.push({ data, ts: Date.now(), district: g.world ? g.world.districtAt(g.player.position.x, g.player.position.z) : '' });
      if (this.photos.length > 12) this.photos.shift();
      g.photos = this.photos;
      this.toast('Снимок сохранён в «Фото»');
      if (this.activeApp === 'camera') {
        // остаёмся в камере, но показываем миниатюру последнего кадра
        const thumb = this.elApp.querySelector('.cam-thumb');
        if (thumb) { thumb.src = data; thumb.classList.add('on'); }
      }
    } catch (err) {
      this.toast('Не удалось сделать снимок');
    }
  }

  saveState() {
    return {
      musicOn: this.musicOn, musicTrack: this.musicTrack,
    };
  }

  loadState(s) {
    if (!s) return;
    this.musicOn = s.musicOn !== false;
    this.musicTrack = s.musicTrack || 0;
  }
}

export { APPS };
