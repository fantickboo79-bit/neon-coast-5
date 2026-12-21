// intro.js — двойное интро:
// press → видео Olivia (intro_user.mp4) → интро из мода Team Roar (intro.mp4),
// оба ролика со звуком → экран загрузки с логотипом и музыкой мода → главное меню «NEON COAST 5».

const LOAD_SCREEN_TIME = 5.2;
const SRC_USER = './assets/intro_user.mp4';
const SRC_MOD = './assets/intro.mp4';

export class Intro {
  constructor(game) {
    this.game = game;
    this.el = {
      root: document.getElementById('intro'),
      video: document.getElementById('intro-video'),
      press: document.getElementById('intro-press'),
      skip: document.getElementById('intro-skip'),
      loading: document.getElementById('loading'),
      bar: document.getElementById('bar'),
      loadmsg: document.getElementById('loadmsg'),
      tip: document.getElementById('tip'),
    };
    this.active = false;
    this.started = false;
    this.phase = 'press'; // press | video | load | done
    this.videoIndex = 0; // 0 — ролик Olivia, 1 — ролик мода
    this.loadT = 0;

    const v = this.el.video;
    v.addEventListener('ended', () => this.onVideoEnd());
    v.addEventListener('error', () => { if (this.phase === 'video') this.onVideoEnd(); });

    this.el.skip.addEventListener('click', () => this.skipVideo());
    this.el.press.addEventListener('click', () => {
      if (this.active && !this.started) this.begin();
    });
  }

  showStart() {
    this.el.root.classList.remove('hidden');
    this.el.press.classList.remove('off');
    this.el.skip.classList.remove('on');
    this.el.video.classList.remove('on');
    this.el.video.src = SRC_USER;
    this.active = true;
    this.started = false;
    this.videoIndex = 0;
    this.phase = 'press';
    // возврат в главное меню из паузы: пропускаем интро и сразу показываем меню
    try {
      if (sessionStorage.getItem('nc_skip_intro') === '1') {
        sessionStorage.removeItem('nc_skip_intro');
        this.el.root.classList.add('hidden');
        this.active = false;
        this.phase = 'done';
        this.game.paused = true;
        this.game.started = true;
        if (this.game.title) this.game.title.show();
      }
    } catch (e) { /* storage blocked */ }
  }

  playCurrent() {
    const v = this.el.video;
    v.volume = Math.min(1, Math.max(0, this.game.audio.volume));
    v.classList.add('on');
    const p = v.play();
    if (p && p.catch) {
      p.catch(() => { if (this.phase === 'video') this.onVideoEnd(); });
    }
  }

  begin() {
    if (!this.active || this.started) return;
    this.started = true;
    this.phase = 'video';
    this.videoIndex = 0;
    this.el.press.classList.add('off');
    this.el.skip.classList.add('on');
    this.game.audio.init();
    this.game.audio.resume();
    this.game.audio.stopLoadingMusic();
    this.game.hud.show(false);
    this.game.hud.el.menu.classList.add('hidden');
    if (this.game.title) this.game.title.hide();

    const v = this.el.video;
    v.src = SRC_USER;
    try { v.currentTime = 0; } catch (e) { /* ещё не загружено */ }
    this.playCurrent();
  }

  skipVideo() {
    if (this.phase !== 'video') return;
    this.el.video.pause();
    this.onVideoEnd();
  }

  onVideoEnd() {
    if (this.phase !== 'video') return;
    const v = this.el.video;
    if (this.videoIndex === 0) {
      // ролик Olivia закончился → запускаем интро из мода
      this.videoIndex = 1;
      v.src = SRC_MOD;
      try { v.currentTime = 0; } catch (e) { /* ignore */ }
      this.playCurrent();
      return;
    }
    // оба ролика отыграли → экран загрузки с логотипом и музыкой мода
    this.phase = 'load';
    this.loadT = 0;
    v.pause();
    v.classList.remove('on');
    this.el.skip.classList.remove('on');
    this.el.root.classList.add('hidden');

    const loading = this.el.loading;
    loading.classList.remove('hidden', 'final');
    this.el.bar.style.width = '0%';
    this.el.loadmsg.textContent = 'ЗАГРУЗКА…';
    this.game.audio.startLoadingMusic();
  }

  finishLoading() {
    if (this.phase !== 'load') return;
    this.end(false);
  }

  end(skipped = false) {
    if (!this.active) return;
    this.active = false;
    this.phase = 'done';
    this.game.audio.stopLoadingMusic();
    const loading = this.el.loading;
    loading.classList.add('hidden');
    loading.classList.remove('final');
    this.el.root.classList.add('hidden');
    this.el.video.pause();
    this.el.video.classList.remove('on');
    this.game.paused = true;
    this.game.started = true;
    if (this.game.title) this.game.title.show();
  }

  update(dt) {
    if (!this.active) return;
    if (this.phase === 'load') {
      this.loadT += dt;
      const k = Math.min(1, this.loadT / LOAD_SCREEN_TIME);
      const pct = Math.min(100, Math.round((1 - Math.pow(1 - k, 2.2)) * 100));
      this.el.bar.style.width = pct + '%';
      if (pct > 55) this.el.loadmsg.textContent = 'ЗАГРУЗКА ИСТОРИИ…';
      if (pct > 88) this.el.loadmsg.textContent = 'ПОЧТИ ГОТОВО…';
      if (k >= 1) {
        this.el.loading.classList.add('final');
        this.loadT += 1;
      }
      if (this.loadT >= LOAD_SCREEN_TIME + 1.1) this.end(false);
    }
  }
}
