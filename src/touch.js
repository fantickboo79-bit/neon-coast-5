// touch.js — сенсорное управление для телефонов/планшетов:
// левый джойстик (ходьба/руль), свайп справа (камера), кнопки действий.
export class TouchControls {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this._moveId = null;
    this._lookId = null;
    this._joy = { x: 0, y: 0 };
    this._lookLast = { x: 0, y: 0 };
    this._buildDom();
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    const touchCapable = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const auto = touchCapable && (coarse || /iPhone|iPad|iPod|Android|Mobile/i.test(ua));
    if (auto) this.setEnabled(true);
  }

  _injectCss() {
    if (document.getElementById('touch-css')) return;
    const st = document.createElement('style');
    st.id = 'touch-css';
    st.textContent = `
#touch-ui { position:fixed; inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px); z-index:60; pointer-events:none; display:none; touch-action:none; user-select:none; -webkit-user-select:none; font-family:inherit; }
#touch-ui.on { display:block; }
#touch-ui .t-zone { position:absolute; pointer-events:auto; touch-action:none; }
#touch-look { right:0; top:0; width:56%; height:100%; }
#touch-move { left:0; top:0; width:46%; height:100%; }
#touch-joy { position:absolute; left:26px; bottom:26px; width:136px; height:136px; border-radius:50%; background:rgba(12,16,28,0.42); border:2px solid rgba(255,255,255,0.28); box-shadow:0 0 18px rgba(0,0,0,0.35); }
#touch-joy .knob { position:absolute; left:50%; top:50%; width:58px; height:58px; margin:-29px 0 0 -29px; border-radius:50%; background:radial-gradient(circle at 35% 30%, rgba(255,255,255,0.75), rgba(160,210,255,0.35)); border:2px solid rgba(255,255,255,0.55); }
#touch-ui .t-btn { position:absolute; pointer-events:auto; touch-action:none; display:flex; align-items:center; justify-content:center; border-radius:50%; background:rgba(12,16,28,0.5); border:2px solid rgba(255,255,255,0.3); color:#eaf2ff; font-weight:800; font-size:13px; letter-spacing:0.5px; text-shadow:0 1px 2px rgba(0,0,0,0.7); box-shadow:0 0 14px rgba(0,0,0,0.3); }
#touch-ui .t-btn.small { width:52px; height:52px; font-size:12px; }
#touch-ui .t-btn.big { width:86px; height:86px; font-size:15px; }
#touch-ui .t-btn.mid { width:64px; height:64px; font-size:13px; }
#touch-ui .t-btn.down { background:rgba(90,160,255,0.55); border-color:#bfe0ff; transform:scale(0.95); }
#t-fire { right:22px; bottom:26px; background:rgba(120,24,30,0.55); border-color:rgba(255,140,140,0.55); }
#t-aim { right:118px; bottom:44px; }
#t-jump { right:34px; bottom:126px; }
#t-act { right:22px; bottom:206px; background:rgba(30,80,60,0.55); }
#t-enter { right:84px; bottom:198px; background:rgba(80,60,20,0.55); }
#t-reload { right:142px; bottom:126px; }
#t-phone { right:22px; bottom:272px; }
#t-map { right:84px; bottom:262px; }
#t-wpn { right:146px; bottom:212px; }
#touch-ui .t-btn.t-ability { display:none; }
#touch-ui .t-btn.t-ability.show { display:flex; }
#t-fly { left:24px; bottom:178px; background:rgba(30,80,140,0.55); }
#t-down { left:88px; bottom:178px; background:rgba(30,80,140,0.55); }
#t-laser { left:24px; bottom:240px; background:rgba(130,30,120,0.55); }
#t-roar { left:88px; bottom:240px; background:rgba(130,85,20,0.55); }
#t-crush { left:152px; bottom:240px; background:rgba(130,30,30,0.55); }
@media (max-width:760px) { #touch-joy { width:118px; height:118px; left:18px; bottom:18px; } #touch-joy .knob { width:50px; height:50px; margin:-25px 0 0 -25px; } }
`;
    document.head.appendChild(st);
  }

  _buildDom() {
    this._injectCss();
    const root = document.createElement('div');
    root.id = 'touch-ui';
    root.innerHTML = `
      <div id="touch-look" class="t-zone"></div>
      <div id="touch-move" class="t-zone"><div id="touch-joy"><div class="knob"></div></div></div>
      <div id="t-fire" class="t-btn big">ОГОНЬ</div>
      <div id="t-aim" class="t-btn mid">ПРИЦЕЛ</div>
      <div id="t-jump" class="t-btn mid">ПРЫЖОК</div>
      <div id="t-act" class="t-btn small">E</div>
      <div id="t-enter" class="t-btn small">F</div>
      <div id="t-reload" class="t-btn small">R</div>
      <div id="t-phone" class="t-btn small">ТЕЛ</div>
      <div id="t-map" class="t-btn small">КАРТА</div>
      <div id="t-wpn" class="t-btn small">ОРУЖ</div>
      <div id="t-fly" class="t-btn small t-ability">ЛЁТ</div>
      <div id="t-down" class="t-btn small t-ability">ВНИЗ</div>
      <div id="t-laser" class="t-btn small t-ability">ЛАЗЕР</div>
      <div id="t-roar" class="t-btn small t-ability">КРИК</div>
      <div id="t-crush" class="t-btn small t-ability">УДАР</div>`;
    document.body.appendChild(root);
    this.root = root;
    this.joy = root.querySelector('#touch-joy');
    this.knob = root.querySelector('#touch-joy .knob');
    const moveZone = root.querySelector('#touch-move');
    const lookZone = root.querySelector('#touch-look');

    const joySet = (cx, cy, x, y) => {
      const dx = x - cx, dy = y - cy;
      const len = Math.hypot(dx, dy);
      const max = 56;
      const cl = Math.min(1, len / max);
      const nx = len > 0.001 ? (dx / len) * cl : 0;
      const ny = len > 0.001 ? (dy / len) * cl : 0;
      this._joy.x = nx; this._joy.y = ny;
      this.knob.style.transform = `translate(${nx * max}px, ${ny * max}px)`;
      this._applyJoy();
    };
    moveZone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      if (this._moveId !== null) return;
      this._moveId = e.pointerId;
      try { moveZone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const r = this.joy.getBoundingClientRect();
      this._joyCx = r.left + r.width / 2; this._joyCy = r.top + r.height / 2;
      joySet(this._joyCx, this._joyCy, e.clientX, e.clientY);
    });
    moveZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._moveId) return;
      e.preventDefault();
      joySet(this._joyCx, this._joyCy, e.clientX, e.clientY);
    });
    const moveEnd = (e) => {
      if (e.pointerId !== this._moveId) return;
      this._moveId = null;
      this._joy.x = 0; this._joy.y = 0;
      this.knob.style.transform = 'translate(0px, 0px)';
      this._applyJoy();
    };
    moveZone.addEventListener('pointerup', moveEnd);
    moveZone.addEventListener('pointercancel', moveEnd);
    moveZone.addEventListener('lostpointercapture', moveEnd);

    lookZone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      if (this._lookId !== null) return;
      this._lookId = e.pointerId;
      this._lookLast.x = e.clientX; this._lookLast.y = e.clientY;
      try { lookZone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    lookZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this._lookId) return;
      e.preventDefault();
      const dx = e.clientX - this._lookLast.x, dy = e.clientY - this._lookLast.y;
      this._lookLast.x = e.clientX; this._lookLast.y = e.clientY;
      if (this._lookAllowed()) {
        this.game.mouse.dx += dx * 2.1;
        this.game.mouse.dy += dy * 2.1;
      }
    });
    const lookEnd = (e) => { if (e.pointerId === this._lookId) this._lookId = null; };
    lookZone.addEventListener('pointerup', lookEnd);
    lookZone.addEventListener('pointercancel', lookEnd);
    lookZone.addEventListener('lostpointercapture', lookEnd);

    const hold = (el, down, up) => {
      el.addEventListener('pointerdown', (e) => {
        if (!this.enabled) return;
        e.preventDefault(); e.stopPropagation();
        el.classList.add('down');
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        down && down();
      });
      const end = (e) => {
        if (!el.classList.contains('down')) return;
        el.classList.remove('down');
        up && up();
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);
    };
    const tapKey = (code, ms = 90) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })), ms);
    };

    const aimBtn = root.querySelector('#t-aim');
    hold(root.querySelector('#t-fire'), () => { this.game.mouse.left = true; }, () => { this.game.mouse.left = false; });
    // aim is a toggle: one tap aims, next tap lowers
    this._aimOn = false;
    aimBtn.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault(); e.stopPropagation();
      this._aimOn = !this._aimOn;
      this.game.mouse.right = this._aimOn;
      aimBtn.classList.toggle('down', this._aimOn);
    });
    hold(root.querySelector('#t-jump'), () => { this.game.keys.Space = true; }, () => { this.game.keys.Space = false; });
    hold(root.querySelector('#t-act'), () => tapKey('KeyE'));
    hold(root.querySelector('#t-enter'), () => tapKey('KeyF'));
    // Ludma / ability buttons: toggle flight, vertical down (Shift), hold laser (X), Q, Z
    this._downHeld = false;
    hold(root.querySelector('#t-fly'), () => tapKey('KeyC'));
    hold(root.querySelector('#t-down'), () => { this._downHeld = true; }, () => { this._downHeld = false; });
    hold(root.querySelector('#t-laser'), () => { this.game.keys.KeyX = true; }, () => { this.game.keys.KeyX = false; });
    hold(root.querySelector('#t-roar'), () => tapKey('KeyQ'));
    hold(root.querySelector('#t-crush'), () => tapKey('KeyZ'));
    hold(root.querySelector('#t-reload'), () => tapKey('KeyR'));
    hold(root.querySelector('#t-phone'), () => tapKey('KeyH'));
    hold(root.querySelector('#t-map'), () => tapKey('KeyM'));
    hold(root.querySelector('#t-wpn'), () => {
      const g = this.game;
      const order = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'rpg', 'minigun', 'pva', 'hammer'];
      const cur = g.player && g.player.weapon;
      const i = Math.max(0, order.indexOf(cur));
      for (let k = 1; k <= order.length; k++) {
        const w = order[(i + k) % order.length];
        if (w === 'pva' && !(g.pva && g.pva.hasPVA)) continue;
        if (g.ownedWeapons && !g.ownedWeapons.has(w)) continue;
        g.switchWeapon(w);
        break;
      }
    });
    // глушим контекстное меню на оверлее
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _lookAllowed() {
    const g = this.game;
    return this.enabled && g.started && !g.paused && !(g.phone && g.phone.isOpen) && !(g.neon4 && g.neon4.modalOpen) && !g.hud.bigMapOpen && !(g.title && g.title.visible) && !(g.intro && g.intro.active);
  }

  _applyJoy() {
    const g = this.game;
    const k = g.keys;
    if (!this.enabled) return;
    const x = this._joy.x, y = this._joy.y;
    const dz = 0.28;
    k.KeyW = y < -dz; k.KeyS = y > dz;
    k.KeyA = x < -dz; k.KeyD = x > dz;
    k.ShiftLeft = (Math.hypot(x, y) > 0.88) || this._downHeld;
  }

  _clearKeys() {
    const k = this.game.keys;
    k.KeyW = k.KeyS = k.KeyA = k.KeyD = k.ShiftLeft = false;
    k.KeyX = false;
    this._downHeld = false;
    this.game.mouse.left = false;
    this.game.mouse.right = false;
    this._aimOn = false;
    const ab = this.root.querySelector('#t-aim');
    if (ab) ab.classList.remove('down');
  }

  setEnabled(on) {
    this.enabled = !!on;
    this.root.classList.remove('on');
    if (!this.enabled) {
      this._clearKeys();
      this._joy.x = 0; this._joy.y = 0;
      this.knob.style.transform = 'translate(0px, 0px)';
    }
    const tc = document.getElementById('touchctl');
    if (tc) tc.checked = this.enabled;
    if (this.enabled) this.update();
  }

  update() {
    const g = this.game;
    if (!this.enabled) return;
    const show = g.started && !g.paused && !(g.title && g.title.visible) && !(g.intro && g.intro.active)
      && !(g.phone && g.phone.isOpen) && !(g.neon4 && g.neon4.modalOpen) && !g.hud.bigMapOpen;
    this.root.classList.toggle('on', show);
    const isLudma = g.charId === 'ludma';
    const isAbility = isLudma || g.charId === 'badym' || g.charId === 'bob';
    const abil = [['#t-fly', isLudma], ['#t-down', isLudma && !!g.flight], ['#t-laser', isLudma], ['#t-roar', isAbility], ['#t-crush', isAbility]];
    for (const [sel, on] of abil) {
      const b = this.root.querySelector(sel);
      if (b) b.classList.toggle('show', show && on);
    }
    if (!show) {
      if (this._aimOn || this._joy.x || this._joy.y || g.keys.KeyW || g.keys.KeyA || g.keys.KeyS || g.keys.KeyD) {
        this._joy.x = 0; this._joy.y = 0;
        this.knob.style.transform = 'translate(0px, 0px)';
        this._clearKeys();
      }
      return;
    }
    // применяем джойстик каждый кадр (клавиатура/другие системы могли сбросить)
    if (this._moveId !== null) this._applyJoy();
  }
}
