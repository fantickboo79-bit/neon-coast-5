// audio.js — procedural WebAudio: engine, guns, city ambience, sirens, radio
export const RADIO_STATIONS = [
  { name: 'Neon Coast FM', genre: 'Синти-вейв · 24/7', color: '#ff3fa4', bpm: 100, style: 'synthwave', root: 45, prog: [0, -4, 3, -2], scale: [0, 3, 5, 7, 10] },
  { name: 'Пукичево Радио', genre: 'Хип-хоп и шансон', color: '#ffb347', bpm: 88, style: 'hiphop', root: 43, prog: [0, 0, 5, 3], scale: [0, 2, 3, 5, 7, 10] },
  { name: 'Ляпиково Ретро', genre: 'Народные и марши', color: '#58f2a0', bpm: 118, style: 'march', root: 48, prog: [0, 5, 0, 7], scale: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Косульск Волна', genre: 'Электро · Техно', color: '#5ab8ff', bpm: 124, style: 'techno', root: 41, prog: [0, 0, 3, 2], scale: [0, 3, 5, 7, 10] },
  { name: 'Хадымово Индастриал', genre: 'Тёмный индастриал', color: '#b08cff', bpm: 96, style: 'industrial', root: 38, prog: [0, -2, 0, 3], scale: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'Марс FM', genre: 'Космический эмбиент', color: '#ff8a5c', bpm: 72, style: 'ambient', root: 50, prog: [0, 5, -2, 3], scale: [0, 2, 4, 7, 9] },
  { name: 'Диско 228', genre: 'Диско · Фанк', color: '#ffd24a', bpm: 118, style: 'disco', root: 46, prog: [0, 5, 7, 3], scale: [0, 2, 4, 5, 7, 9, 10] },
  { name: '8-БИТ Пиксель', genre: 'Чиптюн · Ретро-игры', color: '#6bff9a', bpm: 132, style: 'chiptune', root: 48, prog: [0, 3, 5, 7], scale: [0, 2, 4, 7, 9] },
  { name: 'Подмышкино SKA', genre: 'Регги · Ска', color: '#ff6a5c', bpm: 92, style: 'reggae', root: 44, prog: [0, 3, 5, 3], scale: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Pukichevo Breaks', genre: 'Брейкбит · Биг-бит', color: '#4ae0ff', bpm: 136, style: 'breaks', root: 40, prog: [0, 0, 2, 3], scale: [0, 2, 3, 5, 7, 10] },
  { name: 'Транс-Экспресс', genre: 'Транс · Аптайм', color: '#c86bff', bpm: 138, style: 'trance', root: 45, prog: [0, 5, 3, 7], scale: [0, 3, 5, 7, 10] },
  { name: 'Форт-Пук Рок', genre: 'Рок · Хард-рок', color: '#ff7a3a', bpm: 112, style: 'rock', root: 40, prog: [0, 7, 5, 3], scale: [0, 2, 3, 5, 7, 10] },
  { name: 'Ночной Lo-Fi', genre: 'Lo-Fi · Чилл', color: '#9fd8ff', bpm: 78, style: 'lofi', root: 42, prog: [0, 3, 5, 2], scale: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Пукичево Phonk', genre: 'Фонк · Мемфис', color: '#ff4a7a', bpm: 128, style: 'phonk', root: 38, prog: [0, -2, 3, 0], scale: [0, 1, 3, 5, 7, 8, 10] },
];

const TRACK_NAMES = {
  synthwave: ['Неоновый закат', 'Шоссе 228', 'Погоня в Майами', 'Ретро-волна', 'Ночь в Пукичево', 'Хром и лёд'],
  hiphop: ['Блок 90-х', 'Пыль дорог', 'На районе', 'Старый бумбокс', 'Дела семейные', 'Кэш на районе'],
  march: ['Марш Пупкино', 'Ляпиково навсегда', 'Трубы родины', 'Кремлёвский шаг', 'Рассвет над Волгой', 'Парад победы'],
  techno: ['Бетон и сталь', 'Кислотный луп', 'Подземка', 'Косульск 4 утра', 'Рейв на складе', 'Пульс машины'],
  industrial: ['Заводская смена', 'Шум и ржавчина', 'Хадымово-2', 'Молот и наковальня', 'Тёмный цех', 'Металлолом'],
  ambient: ['Красные пески', 'Орбита Марса', 'Тишина купола', 'Солнечный ветер', 'Далёкая Земля', 'Пыль Олимпа'],
  disco: ['Зеркальный шар', 'Танцпол 80-х', 'Фанки Пукичево', 'Горячий вечер', 'Блёстки и неон', 'Диско-клуб'],
  chiptune: ['Уровень 1-1', 'Пиксельный герой', 'Game Over?', 'Аркада', '8 бит любви', 'Финальный босс'],
  reggae: ['Солнце и дым', 'Остров Ляпиково', 'Ритм и свобода', 'Пляжный боб', 'Ямайка в Подмышкино', 'Ска-парад'],
  breaks: ['Биг-бит', 'Сломанный бит', 'Рейв 99', 'Прыжок через лужу', 'Карго-вечеринка', 'Брейк в подъезде'],
  trance: ['Полёт над городом', 'Аптайм', 'Гипноз', 'Свет в конце туннеля', 'Транс-экспресс', 'Орбита 228'],
  rock: ['Форт-Пук', 'Гаражный гром', 'Ржавые струны', 'Огненный рифф', 'Штурм базы', 'Громче!'],
  lofi: ['Дождь за окном', 'Кот у камина', 'Тихий вечер', 'Тёплый чай', 'Ночной эфир', 'Пыльные пластинки'],
  phonk: ['Мемфис-дрифт', 'Дым из выхлопной', 'Тёмный вайб', 'Ковбелл 228', 'Ночной дрифт', 'Грязный бас'],
};

// формализуем стили в таблицу параметров
export const RADIO_STYLES = {
  synthwave: { kick: [0, 4, 8, 12], snare: [4, 12], hat: 2, hatOff: false, bass: 'sawtooth', lead: 'sawtooth' },
  hiphop: { kick: [0, 6, 10], snare: [4, 12], hat: 2, hatOff: true, bass: 'sine', lead: 'triangle' },
  march: { kick: [0, 8], snare: [4, 6, 12, 14], hat: 2, hatOff: false, bass: 'square', lead: 'sawtooth' },
  techno: { kick: [0, 4, 8, 12], snare: [12], hat: 1, hatOff: false, bass: 'sawtooth', lead: 'sawtooth' },
  industrial: { kick: [0, 3, 8, 11], snare: [4, 12], hat: 2, hatOff: false, bass: 'sawtooth', lead: 'square' },
  ambient: { kick: [0, 10], snare: [], hat: 4, hatOff: false, bass: 'sine', lead: 'triangle' },
  disco: { kick: [0, 4, 8, 12], snare: [4, 12], hat: 1, hatOff: true, bass: 'sawtooth', lead: 'sawtooth' },
  chiptune: { kick: [0, 8], snare: [4, 12], hat: 1, hatOff: false, bass: 'triangle', lead: 'square' },
  reggae: { kick: [0, 10], snare: [8], hat: 2, hatOff: true, bass: 'sine', lead: 'triangle' },
  breaks: { kick: [0, 3, 6, 10, 11], snare: [4, 12, 14], hat: 1, hatOff: false, bass: 'sawtooth', lead: 'sawtooth' },
  trance: { kick: [0, 4, 8, 12], snare: [4, 12], hat: 1, hatOff: true, bass: 'sawtooth', lead: 'sawtooth' },
  rock: { kick: [0, 4, 8, 12, 14], snare: [4, 12], hat: 2, hatOff: false, bass: 'sawtooth', lead: 'sawtooth' },
  lofi: { kick: [0, 7, 10], snare: [4, 12], hat: 2, hatOff: true, bass: 'sine', lead: 'triangle' },
  phonk: { kick: [0, 4, 8, 12], snare: [4, 12], hat: 1, hatOff: false, bass: 'sine', lead: 'square' },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const RADIO_TRACKS_PER_STATION = 6;

function shuffleInPlace(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const PROG_VARIANTS = [
  [0, 0, 5, 3], [0, 3, 5, 7], [0, 5, 3, -2], [0, -2, 3, 5], [0, 7, 5, 3], [0, 4, 5, 3],
  [0, 0, -2, 3], [0, 5, 7, 5], [0, 3, 0, 7], [0, 2, 5, 3], [0, 7, 0, 5], [0, -4, 3, -2],
];

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.volume = 0.65;
    this.engineNodes = null;
    this.sirenNodes = null;
    this.ambience = null;
    this.radio = null;
    this.radioAutoMix = true; // после полного круга треков станции включать следующую станцию
  }

  init() {
    if (this.enabled) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    // фильтр-заглушка для оглушения после взрывов (lowpass; в норме полностью открыт)
    this.muffleFilter = this.ctx.createBiquadFilter();
    this.muffleFilter.type = 'lowpass';
    this.muffleFilter.frequency.value = 18000;
    this.master.connect(this.muffleFilter).connect(this.ctx.destination);
    this._muffleT = 0;

    // city ambience: filtered noise + low rumble
    const noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 4, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.35;
    this.noiseBuf = noiseBuf;

    const amb = this.ctx.createBufferSource();
    amb.buffer = noiseBuf;
    amb.loop = true;
    const ambFilter = this.ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 420;
    const ambGain = this.ctx.createGain();
    ambGain.gain.value = 0.05;
    amb.connect(ambFilter).connect(ambGain).connect(this.master);
    amb.start();

    const rumble = this.ctx.createOscillator();
    rumble.type = 'sine';
    rumble.frequency.value = 55;
    const rumbleGain = this.ctx.createGain();
    rumbleGain.gain.value = 0.025;
    rumble.connect(rumbleGain).connect(this.master);
    rumble.start();

    this.ambience = { ambGain, rumbleGain };
    this.enabled = true;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  // оглушение после мощного взрыва: кратко глушим и «закладываем» слух, потом отпускает
  muffle(strength = 1) {
    if (!this.enabled || !this.muffleFilter || !this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this.muffleFilter.frequency;
    const s = Math.max(0.2, Math.min(1.5, strength));
    const low = Math.max(160, 1400 - 1100 * s);
    f.cancelScheduledValues(t);
    f.setValueAtTime(Math.min(f.value, low), t);
    f.exponentialRampToValueAtTime(low, t + 0.05);
    f.exponentialRampToValueAtTime(18000, t + 1.1 + s * 1.3);
    this._muffleT = 1.1 + s * 1.3;
  }

  _var(lo = 0.93, hi = 1.07) { return lo + Math.random() * (hi - lo); }

  setEngine(on, speed = 0, throttle = 0, rpmNorm = 0) {
    if (!this.enabled) return;
    if (on && !this.engineNodes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 60;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 30;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      filter.Q.value = 6;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      osc2.connect(filter);
      filter.connect(gain).connect(this.master);
      osc.start();
      osc2.start();
      this.engineNodes = { osc, osc2, filter, gain };
    }
    if (this.engineNodes) {
      const g = this.engineNodes;
      if (!on) {
        g.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        return;
      }
      // тон ведёт тахометр: обороты растут до отсечки, при переключении вверх частота падает
      const r = Math.max(0, Math.min(1, rpmNorm));
      const freq = 46 + r * 150 + throttle * 14;
      g.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.045);
      g.osc2.frequency.setTargetAtTime(freq * 0.5, this.ctx.currentTime, 0.045);
      g.filter.frequency.setTargetAtTime(360 + r * 900, this.ctx.currentTime, 0.06);
      g.gain.gain.setTargetAtTime(0.05 + r * 0.05 + Math.abs(speed) * 0.0006, this.ctx.currentTime, 0.06);
    }
  }

  shot(kind = 'pistol') {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const pv = this._var(0.9, 1.12);
    src.playbackRate.value = (kind === 'pistol' ? 1.6 : 1.1) * pv;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (kind === 'pistol' ? 1600 : 900) * this._var(0.88, 1.14);
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5 * this._var(0.9, 1.08), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16 * this._var(0.9, 1.15));
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 0.22);

    const thump = this.ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(180 * pv, t);
    thump.frequency.exponentialRampToValueAtTime(60 * pv, t + 0.12);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.35, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    thump.connect(tg).connect(this.master);
    thump.start(t);
    thump.stop(t + 0.16);
    if (kind === 'pistol' || Math.random() < 0.3) this.shellDrop?.();
  }

  hit() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const pv = this._var(0.82, 1.22);
    src.playbackRate.value = 0.7 * pv;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700 * this._var(0.85, 1.18);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35 * this._var(0.85, 1.1), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22 * this._var(0.85, 1.15));
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 0.28);
  }

  explosion() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const pv = this._var(0.85, 1.15);
    src.playbackRate.value = 0.45 * pv;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900 * this._var(0.85, 1.2), t);
    filter.frequency.exponentialRampToValueAtTime(120, t + 0.8);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 1.05);
    this.muffle(0.85);
  }

  step() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 2.2 * this._var(0.88, 1.14);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 700 * this._var(0.9, 1.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08 * this._var(0.85, 1.15), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
    src.stop(t + 0.1);
  }

  // сирена: тихая, двухтональная, играет только когда копы реально рядом
  setSiren(on) {
    if (!this.enabled) return;
    if (on && !this.sirenNodes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 540;
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.42;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain).connect(osc.frequency);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start();
      lfo.start();
      gain.gain.setTargetAtTime(0.012, this.ctx.currentTime, 0.45);
      this.sirenNodes = { osc, lfo, gain };
    } else if (!on && this.sirenNodes) {
      const g = this.sirenNodes;
      g.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      const nodes = g;
      setTimeout(() => {
        try { nodes.osc.stop(); nodes.lfo.stop(); } catch (e) { /* already stopped */ }
      }, 1100);
      this.sirenNodes = null;
    }
  }

  squish() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.55;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(180, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 0.28);
    const thump = this.ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(120, t);
    thump.frequency.exponentialRampToValueAtTime(38, t + 0.18);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(0.4, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    thump.connect(tg).connect(this.master);
    thump.start(t);
    thump.stop(t + 0.22);
  }

  // ---------------- loading music from the mod (td_loading_music.awc) ----------------

  startLoadingMusic() {
    if (!this.loadAudio) {
      this.loadAudio = new Audio('./assets/loading_music.mp3');
      this.loadAudio.loop = true;
      this.loadAudio.preload = 'auto';
    }
    this.loadAudio.volume = Math.min(1, Math.max(0, this.volume));
    this.loadAudio.currentTime = 0;
    const p = this.loadAudio.play();
    if (p && p.catch) p.catch(() => { /* needs a user gesture on some browsers */ });
  }

  stopLoadingMusic() {
    if (!this.loadAudio) return;
    this.loadAudio.pause();
    try { this.loadAudio.currentTime = 0; } catch (e) { /* ignore */ }
  }

  // ---------------- радио: 14 процедурных станций, по 6 треков, автмикс ----------------

  _makeTracks(st, stIdx) {
    const rng = mulberry32(0x9e3779b9 ^ (stIdx * 7919 + 17));
    const names = TRACK_NAMES[st.style] || ['Трек'];
    const tracks = [];
    for (let i = 0; i < RADIO_TRACKS_PER_STATION; i++) {
      const prog = PROG_VARIANTS[(stIdx * 3 + i * 4) % PROG_VARIANTS.length];
      const progB = PROG_VARIANTS[(stIdx * 5 + i * 3 + 2) % PROG_VARIANTS.length];
      const shift = Math.floor(rng() * 5) - 2;
      const bpm = Math.round(st.bpm * (0.88 + rng() * 0.24));
      const root = st.root + shift;
      const sl = st.scale.length;
      const melody = Array.from({ length: 32 }, () => Math.floor(rng() * sl));
      const lead = Array.from({ length: 16 }, () => Math.floor(rng() * sl));
      tracks.push({
        name: names[(i + stIdx) % names.length],
        bpm, root, prog, progB, scale: st.scale, bars: 16, melody, lead,
        arpShift: Math.floor(rng() * 3),
        swing: 0.42 + rng() * 0.16,
      });
    }
    return tracks;
  }

  startRadio(idx = 0, trackIdx = null) {
    if (!this.enabled) return;
    const len = RADIO_STATIONS.length;
    const n = ((Math.floor(idx) % len) + len) % len;
    const wantIdx = (trackIdx !== null && trackIdx !== undefined && Number.isFinite(Number(trackIdx)))
      ? Math.floor(Number(trackIdx)) : null;
    if (this.radio && this.radio.idx === n) {
      // уже на этой станции: явный номер трека переключает, без номера — не дёргаем эфир
      if (wantIdx !== null) {
        const r = this.radio;
        const ti = ((wantIdx % r.tracks.length) + r.tracks.length) % r.tracks.length;
        if (ti !== r.trackIdx) {
          r.queue = [ti, ...r.queue.filter((x) => x !== ti)];
          r.qPos = 0;
          this._setRadioTrack(r, ti);
          this.radioTune?.();
        }
      }
      return;
    }
    this.stopRadio();
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0;
    bus.connect(this.master);
    bus.gain.setTargetAtTime(0.5, ctx.currentTime, 0.4);
    const st = RADIO_STATIONS[n];
    const tracks = this._makeTracks(st, n);
    const ti = wantIdx === null ? Math.floor(Math.random() * tracks.length) : ((wantIdx % tracks.length) + tracks.length) % tracks.length;
    const rest = tracks.map((_, i) => i).filter((i) => i !== ti);
    shuffleInPlace(rest);
    const r = {
      idx: n, st, tracks, queue: [ti, ...rest], qPos: 0,
      trackIdx: ti, track: tracks[ti], bus, step: 0, nextTime: ctx.currentTime + 0.1, timer: 0,
    };
    this.radio = r;
    r.timer = setInterval(() => this._radioTick(), 80);
    this.radioTune?.();
    this._radioTick();
  }

  stopRadio() {
    const r = this.radio;
    if (!r) return;
    this.radio = null;
    clearInterval(r.timer);
    const t = this.ctx.currentTime;
    try {
      r.bus.gain.cancelScheduledValues(t);
      r.bus.gain.setTargetAtTime(0, t, 0.06);
    } catch (e) { /* ignore */ }
    setTimeout(() => { try { r.bus.disconnect(); } catch (e) { /* ignore */ } }, 700);
  }

  startMusic() { this.startRadio(this.radio ? this.radio.idx : 0); }
  stopMusic() { this.stopRadio(); }

  radioNow() {
    const r = this.radio;
    if (!r) return null;
    return {
      idx: r.idx, station: r.st.name, trackIdx: r.trackIdx,
      trackCount: r.tracks.length, trackName: r.track.name,
      progress: Math.min(1, r.step / (r.track.bars * 16)),
      queuePos: r.qPos, queueCount: r.queue.length,
      autoMix: this.radioAutoMix !== false, stationCount: RADIO_STATIONS.length,
    };
  }

  _setRadioTrack(r, ti) {
    r.trackIdx = ti;
    r.track = r.tracks[ti];
    r.step = 0;
    r.nextTime = this.ctx.currentTime + 0.08;
  }

  // ручное переключение трека: остаёмся на станции, в конце круга перемешиваем заново
  nextRadioTrack() {
    const r = this.radio;
    if (!r) return null;
    r.qPos++;
    if (r.qPos >= r.queue.length) {
      const cur = r.trackIdx;
      const rest = r.tracks.map((_, i) => i).filter((i) => i !== cur);
      shuffleInPlace(rest);
      r.queue = [...rest, cur];
      r.qPos = 0;
    }
    this._setRadioTrack(r, r.queue[r.qPos]);
    this.radioStatic?.();
    return this.radioNow();
  }

  randomRadioTrack() {
    const r = this.radio;
    if (!r) return null;
    const others = r.tracks.map((_, i) => i).filter((i) => i !== r.trackIdx);
    if (!others.length) return this.radioNow();
    const ti = others[Math.floor(Math.random() * others.length)];
    r.queue = [ti, ...r.queue.filter((x) => x !== ti)];
    r.qPos = 0;
    this._setRadioTrack(r, ti);
    this.radioStatic?.();
    return this.radioNow();
  }

  nextRadioStation() {
    if (!this.radio) return null;
    const next = (this.radio.idx + 1) % RADIO_STATIONS.length;
    this.startRadio(next, null);
    return this.radioNow();
  }

  _radioTick() {
    const r = this.radio;
    if (!r || !this.ctx) return;
    const ctx = this.ctx;
    let guard = 0;
    while (r.nextTime < ctx.currentTime + 0.3 && guard++ < 24) {
      if (r.step >= r.track.bars * 16) {
        // естественный конец трека: если круг станции закончен и автмикс включён — следующая станция
        if (r.qPos + 1 >= r.queue.length && this.radioAutoMix !== false) {
          const next = (r.idx + 1) % RADIO_STATIONS.length;
          this.startRadio(next, null);
          return;
        }
        this.nextRadioTrack();
        if (!this.radio) return;
        // после смены трека nextTime уже в будущем — выходим из догоняющего цикла
        if (this.radio !== r) return;
      }
      const rr = this.radio;
      if (!rr) return;
      const sd = 60 / rr.track.bpm / 4;
      try { this._radioStep(rr, rr.step, rr.nextTime, sd, rr.track); } catch (e) { /* ignore */ }
      rr.step++;
      rr.nextTime += sd;
    }
  }

  _tone(t, freq, dur, type, gain, dest, attack = 0.006, endFreq = 0) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq > 0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  _noise(t, dur, ftype, freq, q, gain, dest, rate = 1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter();
    f.type = ftype;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.03);
  }

  _radioStep(r, step, t, sd, tr) {
    const bus = r.bus, style = r.st.style;
    const cfg = RADIO_STYLES[style] || RADIO_STYLES.synthwave;
    const bar = Math.floor(step / 16), s = step % 16;
    const bars = tr.bars || 16;
    const section = Math.min(3, Math.floor(bar / (bars / 4)));
    const prog = section === 2 ? tr.progB : tr.prog;
    const root = tr.root + prog[bar % prog.length];
    const sc = tr.scale || tr.st?.scale || [0, 2, 4, 7, 9];
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const deg = (d, oct = 0) => mtof(root + 12 * oct + sc[((d % sc.length) + sc.length) % sc.length]);
    const mel = tr.melody[(bar * 3 + s) % tr.melody.length];
    const lead = tr.lead[s % tr.lead.length];
    const intro = bar < 2;

    // барабаны — общие паттерны стиля из таблицы
    if (cfg.kick.includes(s) && !(intro && s % 8 !== 0)) {
      const hard = style === 'techno' || style === 'industrial' || style === 'breaks' || style === 'rock' || style === 'phonk';
      this._tone(t, hard ? 150 : 130, 0.2, 'sine', hard ? 0.62 : 0.5, bus, 0.002, 42);
    }
    if (cfg.snare.includes(s) && !intro) {
      this._noise(t, 0.14, 'bandpass', style === 'lofi' ? 1200 : 1900, 0.8, style === 'march' ? 0.16 : 0.24, bus, 1.1);
      this._tone(t, 185, 0.09, 'triangle', 0.11, bus, 0.002, 120);
    }
    // снейр-филл в конце каждого 8-го такта
    if (bar % 8 === 7 && s >= 12 && s % 2 === 0 && !intro) {
      this._noise(t, 0.08, 'bandpass', 2100, 0.8, 0.14, bus, 1.2);
    }
    if (s % cfg.hat === (cfg.hatOff ? 1 : 0)) {
      const accent = (style === 'techno' || style === 'trance' || style === 'disco') && s % 4 === 2;
      this._noise(t, accent ? 0.1 : 0.04, 'highpass', 7500, 0.7, accent ? 0.085 : 0.05, bus, 1.4);
    }
    if (style === 'industrial' && s % 2 === 1) this._noise(t, 0.06, 'bandpass', 3200, 6, 0.06, bus, 1.7);
    if (style === 'lofi' && s === 0 && bar % 2 === 0) this._noise(t, 0.3, 'highpass', 3000, 0.5, 0.025, bus, 0.8);

    const bass = (m, dur, type = cfg.bass, gain = 0.16, endFreq = 0) => this._tone(t, mtof(m), dur, type, gain, bus, 0.008, endFreq);
    const pad = (oct, dur, type = 'sawtooth', gain = 0.035, degs = [0, 2, 4], attack = 0.02) => {
      for (const d of degs) this._tone(t, deg(d + tr.arpShift, oct), dur, type, gain, bus, attack);
    };

    if (style === 'synthwave') {
      if (s % 2 === 0) bass(root - 12 + (s % 8 === 6 ? 12 : 0), sd * 1.7, 'sawtooth', 0.14);
      this._tone(t, deg(lead, 2), sd * 0.9, 'triangle', 0.045, bus, 0.004);
      if (s === 0) pad(1, sd * 14, 'sawtooth', 0.028, [0, 2, 4]);
      if (section >= 1 && s % 2 === 0) this._tone(t, deg(mel, 2), sd * 1.8, 'sawtooth', 0.048, bus, 0.012);
    } else if (style === 'hiphop') {
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 14) bass(root - 12, sd * 2.4, 'sine', 0.26);
      if (s === 0 || s === 8) pad(0, sd * 4, 'triangle', 0.04, [0, 2, 4], 0.02);
      if (s === 0 || s === 5 || s === 10) this._tone(t, deg(lead, 1), sd * 2.6, 'triangle', 0.06, bus, 0.02);
      if (section >= 2 && s === 2) this._tone(t, deg(mel, 2), sd * 2.0, 'triangle', 0.04, bus, 0.02);
    } else if (style === 'march') {
      if (s % 2 === 0) bass(root - 12 + ((s / 2) % 2 ? 7 : 0), sd * 1.2, 'square', 0.1);
      if (s % 2 === 0) this._tone(t, deg(mel, 1), sd * 1.7, 'sawtooth', 0.05, bus, 0.01);
      if (s === 0) pad(0, sd * 6, 'sawtooth', 0.035, [0, 2, 4], 0.03);
    } else if (style === 'techno') {
      bass(root - 12 + (s % 4 === 3 ? 12 : 0), sd * 0.9, 'sawtooth', 0.15, mtof(root - 24));
      if (s === 0 && bar % 2 === 1) pad(1, sd * 3, 'sawtooth', 0.04, [0, 2, 4], 0.01);
      if (section >= 2 && s % 4 === 2) this._tone(t, deg(lead, 2), sd * 1.2, 'square', 0.035, bus, 0.006);
    } else if (style === 'industrial') {
      if (s === 0 || s === 2 || s === 6 || s === 8 || s === 10 || s === 14) bass(root - 12, sd * 1.6, 'sawtooth', 0.16);
      if (s === 0) pad(0, sd * 14, 'sawtooth', 0.03, [0, 2, 4, 6], 0.5);
      if (s === 12) this._tone(t, deg(lead, 1), sd * 2.5, 'square', 0.04, bus, 0.02);
    } else if (style === 'ambient') {
      if (s === 0) {
        pad(1, sd * 30, 'triangle', 0.05, [0, 2, 4, 6], 2.2);
        bass(root - 12, sd * 14, 'sine', 0.14);
      }
      if (s === 0 || s === 4 || s === 7 || s === 10 || s === 14) {
        this._tone(t, deg(mel, 2), sd * 3.2, 'sine', 0.05, bus, 0.03);
      }
      if (s === 8) this._tone(t, deg(lead, 3), sd * 6, 'sine', 0.025, bus, 0.08);
    } else if (style === 'disco') {
      if (s % 2 === 0) bass(root - 12 + (s % 4 === 2 ? 12 : 0), sd * 0.95, 'sawtooth', 0.16);
      if (s === 3 || s === 7 || s === 11 || s === 15) bass(root - 5, sd * 0.5, 'sawtooth', 0.09);
      if (s === 0 || s === 8) pad(1, sd * 1.6, 'sawtooth', 0.045, [0, 2, 4, 6], 0.01);
      if (section >= 1 && s % 2 === 0) this._tone(t, deg(mel, 1), sd * 1.2, 'sawtooth', 0.05, bus, 0.01);
    } else if (style === 'chiptune') {
      if (s % 4 === 0 || s % 4 === 2) bass(root - 12, sd * 1.6, 'square', 0.11);
      this._tone(t, deg(lead, 2), sd * 0.8, 'square', 0.04, bus, 0.003);
      if (s % 2 === 1) this._tone(t, deg((lead + 2) % sc.length, 2), sd * 0.5, 'square', 0.022, bus, 0.003);
      if (section >= 2 && s % 4 === 0) this._tone(t, deg(mel, 3), sd * 1.5, 'square', 0.03, bus, 0.004);
    } else if (style === 'reggae') {
      if (s === 0 || s === 3 || s === 6 || s === 10 || s === 14) bass(root - 12, sd * 2.0, 'sine', 0.24);
      if (s === 2 || s === 6 || s === 10 || s === 14) pad(1, sd * 0.7, 'square', 0.045, [0, 2, 4], 0.006);
      if (s === 0 || s === 8) this._tone(t, deg(lead, 2), sd * 3.0, 'triangle', 0.045, bus, 0.03);
      if (section >= 2 && s === 4) this._tone(t, deg(mel, 1), sd * 2.2, 'triangle', 0.04, bus, 0.02);
    } else if (style === 'breaks') {
      if (s % 2 === 0) bass(root - 12 + (s === 10 ? 12 : 0), sd * 1.2, 'sawtooth', 0.15);
      if (s === 0) pad(1, sd * 4, 'sawtooth', 0.03, [0, 2, 4], 0.01);
      if (section >= 2 && s % 4 === 0) this._tone(t, deg(mel, 2), sd * 1.4, 'square', 0.04, bus, 0.008);
    } else if (style === 'trance') {
      bass(root - 12, sd * 0.75, 'sawtooth', 0.14, mtof(root - 24));
      if (s % 2 === 0) this._tone(t, deg(lead, 2), sd * 1.1, 'sawtooth', 0.04, bus, 0.008);
      if (s === 0) pad(1, sd * 18, 'sawtooth', 0.028, [0, 2, 4, 6], 0.9);
      if (section >= 2 && s % 2 === 0) this._tone(t, deg(mel, 2), sd * 1.6, 'sawtooth', 0.045, bus, 0.012);
    } else if (style === 'rock') {
      if (s % 2 === 0) bass(root - 12, sd * 1.0, 'sawtooth', 0.14);
      if (s === 0 || s === 6 || s === 8) pad(0, sd * 2.2, 'sawtooth', 0.055, [0, 2, 4], 0.01);
      if (section >= 1 && s % 2 === 0) this._tone(t, deg(mel, 2), sd * 1.7, 'sawtooth', 0.05, bus, 0.012);
    } else if (style === 'lofi') {
      if (s === 0 || s === 6 || s === 10) bass(root - 12, sd * 2.6, 'sine', 0.2);
      if (s === 0 || s === 8) pad(0, sd * 6, 'triangle', 0.04, [0, 2, 4, 6], 0.15);
      if (s === 4 || s === 12) this._tone(t, deg(lead, 1), sd * 3.6, 'triangle', 0.045, bus, 0.05);
      if (section >= 2 && s === 2) this._tone(t, deg(mel, 2), sd * 2.8, 'sine', 0.035, bus, 0.06);
    } else if (style === 'phonk') {
      if (s === 0 || s === 6 || s === 10) bass(root - 12, sd * 4.0, 'sine', 0.28, mtof(root - 17));
      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) this._tone(t, deg(mel, 1), sd * 0.9, 'square', 0.045, bus, 0.004);
      if (section >= 1 && s === 12) this._tone(t, deg(lead, 2), sd * 2.0, 'triangle', 0.04, bus, 0.02);
    } else {
      if (s % 2 === 0) bass(root - 12, sd * 1.5, 'sawtooth', 0.14);
    }
  }

  sting() {
    if (!this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.6;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2200, t);
    f.frequency.exponentialRampToValueAtTime(140, t + 1.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + 1.7);

    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(90, t);
    boom.frequency.exponentialRampToValueAtTime(28, t + 1.2);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.5, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    boom.connect(bg).connect(this.master);
    boom.start(t);
    boom.stop(t + 1.55);
  }

  horn() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    for (const f of [392, 466]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.setValueAtTime(0.09, t + 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.45);
    }
  }

  cash() {
    if (!this.enabled) return;
    const t = this.ctx.currentTime;
    [880, 1320, 1760].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const gain = this.ctx.createGain();
      const st = t + i * 0.07;
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.10, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(gain).connect(this.master);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  // ======================= БИБЛИОТЕКА ЗВУКОВ (50+ процедурных SFX) =======================
  _sfxTone(t, freq, dur, type, gain, attack = 0.006, endFreq = 0) { this._tone(t, freq, dur, type, gain, this.master, attack, endFreq); }
  _sfxNoise(t, dur, ftype, freq, q, gain, rate = 1) { this._noise(t, dur, ftype, freq, q, gain, this.master, rate); }

  reloadStart() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.05, 'bandpass', 1800, 3, 0.22, 1.3); this._sfxTone(t, 320, 0.05, 'square', 0.08, 0.002, 220); setTimeout(() => this._sfxClickReload(), 240); }
  _sfxClickReload() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.06, 'bandpass', 1200, 4, 0.25, 1.1); this._sfxTone(t, 190, 0.07, 'square', 0.09, 0.002, 120); }
  reloadEnd() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.07, 'bandpass', 2400, 5, 0.28, 1.5); this._sfxTone(t, 520, 0.05, 'square', 0.08, 0.002, 300); this._sfxTone(t + 0.06, 780, 0.06, 'triangle', 0.07, 0.002, 900); }
  dryFire() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.03, 'highpass', 3000, 1, 0.2, 1.6); this._sfxTone(t, 900, 0.035, 'square', 0.07, 0.002, 500); }
  shellDrop() { if (!this.enabled) return; const t = this.ctx.currentTime; [0, 0.09, 0.17].forEach((d, i) => this._sfxTone(t + d, 2600 - i * 380, 0.09, 'sine', 0.08, 0.002, 1800 - i * 300)); }
  weaponSwitch() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.08, 'highpass', 2000, 0.8, 0.14, 1.2); this._sfxTone(t + 0.05, 420, 0.05, 'square', 0.07, 0.003, 260); }
  jump() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 180, 0.18, 'triangle', 0.14, 0.01, 460); this._sfxNoise(t, 0.12, 'highpass', 1200, 0.7, 0.05, 1.1); }
  land() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 95, 0.16, 'sine', 0.32, 0.003, 38); this._sfxNoise(t, 0.1, 'lowpass', 420, 0.8, 0.16, 0.8); }
  stepGrass() { if (!this.enabled) return; this._sfxNoise(this.ctx.currentTime, 0.07, 'bandpass', 520, 0.7, 0.1, 0.9); }
  stepMetal() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.06, 'bandpass', 2600, 4, 0.11, 1.6); this._sfxTone(t, 1400, 0.07, 'triangle', 0.04, 0.002, 900); }
  stepSand() { if (!this.enabled) return; this._sfxNoise(this.ctx.currentTime, 0.11, 'lowpass', 700, 0.5, 0.13, 0.7); }
  stepWater() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.14, 'bandpass', 950, 1.2, 0.14, 1.1); this._sfxTone(t, 260, 0.1, 'sine', 0.07, 0.01, 520); }
  punch() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.13, 'bandpass', 650, 0.9, 0.22, 1.4); this._sfxTone(t, 150, 0.1, 'sine', 0.12, 0.005, 70); }
  punchHit() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 130, 0.14, 'sine', 0.42, 0.002, 46); this._sfxNoise(t, 0.11, 'lowpass', 600, 0.8, 0.3, 0.8); }
  carHit() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.2, 'lowpass', 520, 0.9, 0.4, 0.6); this._sfxTone(t, 180, 0.15, 'square', 0.14, 0.002, 60); }
  crashMetal() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.26, 'bandpass', 1900, 1.4, 0.32, 1.3); this._sfxTone(t, 160, 0.28, 'sawtooth', 0.16, 0.004, 55); }
  brakeSqueal() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 2100, 0.45, 'sine', 0.08, 0.04, 1750); this._sfxNoise(t, 0.4, 'bandpass', 2400, 5, 0.07, 1.3); }
  tireSkid() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.55, 'bandpass', 1250, 1.8, 0.17, 1.2); }
  nitro() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 220, 0.6, 'sawtooth', 0.13, 0.03, 980); this._sfxNoise(t, 0.55, 'highpass', 1800, 0.8, 0.16, 1.5); }
  radioStatic() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.28, 'bandpass', 1600, 0.9, 0.14, 1.7); }
  radioTune() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 380, 0.3, 'triangle', 0.07, 0.02, 1250); this._sfxNoise(t, 0.3, 'bandpass', 1800, 1.2, 0.09, 1.5); }
  uiClick() { if (!this.enabled) return; this._sfxTone(this.ctx.currentTime, 920, 0.05, 'triangle', 0.07, 0.003, 700); }
  uiBack() { if (!this.enabled) return; this._sfxTone(this.ctx.currentTime, 520, 0.07, 'triangle', 0.07, 0.003, 360); }
  uiOpen() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 460, 0.14, 'triangle', 0.07, 0.01, 900); this._sfxNoise(t, 0.1, 'highpass', 1800, 0.8, 0.04, 1.2); }
  uiClose() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 760, 0.13, 'triangle', 0.06, 0.01, 360); }
  phoneVibe() { if (!this.enabled) return; const t = this.ctx.currentTime; [0, 0.18].forEach((d) => { this._sfxTone(t + d, 145, 0.11, 'sine', 0.22, 0.01, 120); this._sfxNoise(t + d, 0.1, 'lowpass', 320, 1, 0.12, 0.8); }); }
  notifyPing() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 1320, 0.1, 'sine', 0.11, 0.004); this._sfxTone(t + 0.09, 1760, 0.2, 'sine', 0.1, 0.004); }
  messageSent() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 620, 0.16, 'sine', 0.09, 0.02, 1420); this._sfxNoise(t, 0.12, 'bandpass', 1800, 1, 0.05, 1.3); }
  messageReceive() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 780, 0.1, 'sine', 0.1, 0.005, 1180); this._sfxTone(t + 0.1, 1180, 0.14, 'sine', 0.08, 0.005, 1500); }
  missionComplete() { if (!this.enabled) return; const t = this.ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => this._sfxTone(t + i * 0.12, f, 0.34, 'triangle', 0.13, 0.01)); this._sfxTone(t + 0.48, 1319, 0.5, 'triangle', 0.11, 0.01); }
  missionFailed() { if (!this.enabled) return; const t = this.ctx.currentTime; [392, 311, 262, 196].forEach((f, i) => this._sfxTone(t + i * 0.15, f, 0.32, 'sawtooth', 0.09, 0.01)); }
  pickup() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 700, 0.12, 'square', 0.07, 0.004, 1250); this._sfxTone(t + 0.08, 1600, 0.14, 'sine', 0.08, 0.004); }
  heal() { if (!this.enabled) return; const t = this.ctx.currentTime; [660, 880, 1320].forEach((f, i) => this._sfxTone(t + i * 0.09, f, 0.3, 'sine', 0.09, 0.03)); }
  armorEquip() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.1, 'bandpass', 340, 1, 0.25, 0.9); this._sfxTone(t + 0.04, 210, 0.1, 'square', 0.09, 0.003, 140); }
  rankUp() { if (!this.enabled) return; const t = this.ctx.currentTime; [440, 554, 659, 880, 1108].forEach((f, i) => this._sfxTone(t + i * 0.08, f, 0.28, 'triangle', 0.1, 0.008)); }
  dogBark() { if (!this.enabled) return; const t = this.ctx.currentTime; [0, 0.17].forEach((d) => { this._sfxTone(t + d, 270, 0.13, 'sawtooth', 0.16, 0.01, 145); this._sfxNoise(t + d, 0.1, 'bandpass', 700, 2, 0.11, 1.2); }); }
  explosionBig() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 1.3, 'lowpass', 1300, 0.7, 0.7, 0.45); this._sfxTone(t, 78, 1.1, 'sine', 0.5, 0.005, 24); this._sfxNoise(t + 0.05, 0.5, 'bandpass', 500, 1, 0.25, 0.4); }
  rocketLaunch() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 48, 1.8, 'sawtooth', 0.28, 0.1, 230); this._sfxNoise(t, 1.7, 'lowpass', 280, 0.8, 0.42, 0.6); this._sfxNoise(t + 0.2, 1.2, 'highpass', 1400, 0.8, 0.12, 1.2); }
  tankFire() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 115, 0.5, 'sine', 0.6, 0.003, 28); this._sfxNoise(t, 0.4, 'lowpass', 650, 0.8, 0.45, 0.5); this._sfxNoise(t, 0.14, 'bandpass', 1900, 1.2, 0.22, 1.4); }
  laser() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 1900, 0.16, 'sawtooth', 0.12, 0.004, 230); this._sfxTone(t, 950, 0.16, 'square', 0.06, 0.004, 140); }
  blackHole() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 62, 1.8, 'sine', 0.32, 0.08, 18); this._sfxNoise(t, 1.6, 'bandpass', 220, 2.5, 0.2, 0.5); }
  scream() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 720, 0.8, 'sawtooth', 0.18, 0.03, 220); this._sfxTone(t + 0.02, 1080, 0.6, 'triangle', 0.09, 0.03, 300); this._sfxNoise(t, 0.7, 'bandpass', 1100, 2, 0.1, 1.1); }
  alarm() { if (!this.enabled) return; const t = this.ctx.currentTime; for (let i = 0; i < 4; i++) this._sfxTone(t + i * 0.26, i % 2 ? 660 : 880, 0.22, 'triangle', 0.12, 0.01); }
  jackpot() { if (!this.enabled) return; const t = this.ctx.currentTime; [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this._sfxTone(t + i * 0.07, f, 0.26, 'square', 0.07, 0.006)); }
  bet() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.05, 'bandpass', 2500, 4, 0.15, 1.5); this._sfxTone(t + 0.02, 520, 0.06, 'square', 0.06, 0.003, 420); }
  wrong() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 165, 0.16, 'square', 0.11, 0.004, 140); this._sfxTone(t + 0.16, 130, 0.2, 'square', 0.11, 0.004, 105); }
  cheatActivate() { if (!this.enabled) return; const t = this.ctx.currentTime; [440, 660, 880, 1320, 1760].forEach((f, i) => this._sfxTone(t + i * 0.06, f, 0.24, 'triangle', 0.11, 0.006)); this._sfxNoise(t, 0.35, 'highpass', 4000, 0.8, 0.05, 1.6); }
  cheatDenied() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 120, 0.28, 'sawtooth', 0.14, 0.004, 85); this._sfxNoise(t, 0.1, 'lowpass', 400, 1, 0.12, 0.8); }
  cashRegister() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.06, 'bandpass', 2200, 3, 0.18, 1.4); this._sfxTone(t + 0.04, 1568, 0.32, 'triangle', 0.09, 0.004); this._sfxTone(t + 0.04, 2093, 0.42, 'sine', 0.08, 0.004); }
  countdown() { if (!this.enabled) return; this._sfxTone(this.ctx.currentTime, 880, 0.13, 'sine', 0.14, 0.004); }
  goBeep() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 1320, 0.3, 'sine', 0.18, 0.004); this._sfxTone(t, 1760, 0.3, 'triangle', 0.08, 0.004); }
  engineStart() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.25, 'lowpass', 300, 1, 0.25, 0.7); this._sfxTone(t + 0.05, 42, 0.55, 'sawtooth', 0.22, 0.03, 128); }
  engineStop() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 128, 0.55, 'sawtooth', 0.18, 0.02, 32); this._sfxNoise(t, 0.3, 'lowpass', 260, 1, 0.14, 0.6); }
  doorOpen() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.12, 'lowpass', 500, 1, 0.12, 0.8); this._sfxTone(t, 280, 0.22, 'sawtooth', 0.05, 0.02, 460); }
  doorClose() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 110, 0.14, 'sine', 0.24, 0.003, 48); this._sfxNoise(t, 0.08, 'lowpass', 380, 1, 0.14, 0.8); }
  achievement() { if (!this.enabled) return; const t = this.ctx.currentTime; [523, 659, 784, 1047].forEach((f) => this._sfxTone(t, f, 0.9, 'triangle', 0.07, 0.03)); this._sfxTone(t + 0.18, 1319, 0.8, 'sine', 0.07, 0.02); }
  hornTruck() { if (!this.enabled) return; const t = this.ctx.currentTime; [196, 247].forEach((f) => this._sfxTone(t, f, 0.55, 'sawtooth', 0.1, 0.03)); }
  hornSport() { if (!this.enabled) return; const t = this.ctx.currentTime; [660, 880].forEach((f) => this._sfxTone(t, f, 0.22, 'square', 0.06, 0.01)); }
  splash() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.32, 'bandpass', 1000, 1, 0.22, 1.1); this._sfxTone(t, 180, 0.16, 'sine', 0.12, 0.01, 70); }
  clothRustle() { if (!this.enabled) return; this._sfxNoise(this.ctx.currentTime, 0.12, 'highpass', 2000, 0.7, 0.1, 1.2); }
  bubble() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 300, 0.1, 'sine', 0.08, 0.008, 620); }
  heartbeat() { if (!this.enabled) return; const t = this.ctx.currentTime; [0, 0.2].forEach((d) => this._sfxTone(t + d, 70, 0.14, 'sine', 0.32, 0.01, 42)); }

  // ======================= РАСШИРЕННАЯ БИБЛИОТЕКА (ещё 44 SFX) =======================
  shotPistol() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.09, 'highpass', 1400, 0.9, 0.3, 1.6); this._sfxTone(t, 260, 0.11, 'square', 0.2, 0.002, 70); }
  shotSmg() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.055, 'bandpass', 1900, 1.1, 0.24, 1.7); this._sfxTone(t, 300, 0.06, 'sawtooth', 0.14, 0.002, 110); }
  shotShotgun() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.28, 'lowpass', 950, 0.8, 0.48, 0.6); this._sfxTone(t, 115, 0.22, 'sine', 0.4, 0.002, 32); }
  shotRifle() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.11, 'bandpass', 1600, 1.0, 0.32, 1.4); this._sfxTone(t, 190, 0.13, 'sawtooth', 0.2, 0.002, 55); }
  shotSniper() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.16, 'highpass', 2500, 0.9, 0.38, 1.7); this._sfxTone(t, 150, 0.3, 'sine', 0.36, 0.002, 38); this._sfxNoise(t + 0.12, 0.3, 'bandpass', 900, 0.8, 0.12, 0.7); }
  shotRpg() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.45, 'lowpass', 600, 0.8, 0.3, 0.8); this._sfxTone(t, 90, 0.5, 'sawtooth', 0.18, 0.02, 360); }
  shotMinigun() { if (!this.enabled) return; const t = this.ctx.currentTime; for (let i = 0; i < 5; i++) { this._sfxNoise(t + i * 0.035, 0.05, 'bandpass', 1800, 1.1, 0.2, 1.8); this._sfxTone(t + i * 0.035, 240 - i * 12, 0.05, 'square', 0.11, 0.002, 90); } }
  hammerSwing() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.16, 'bandpass', 750, 0.8, 0.16, 1.3); this._sfxTone(t, 210, 0.14, 'triangle', 0.08, 0.02, 85); }
  ricochet() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 2800, 0.34, 'sine', 0.1, 0.004, 850); this._sfxTone(t + 0.02, 4200, 0.24, 'triangle', 0.05, 0.004, 1200); }
  bulletWhiz() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.12, 'highpass', 1900, 0.8, 0.13, 1.8); this._sfxTone(t, 1600, 0.1, 'sine', 0.04, 0.01, 600); }
  hitFlesh() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.1, 'lowpass', 450, 0.9, 0.24, 0.8); this._sfxTone(t, 95, 0.11, 'sine', 0.16, 0.003, 48); }
  headshot() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.06, 'bandpass', 1200, 2, 0.22, 1.4); this._sfxTone(t, 900, 0.09, 'square', 0.09, 0.002, 320); this._sfxTone(t + 0.03, 1500, 0.16, 'triangle', 0.07, 0.002); }
  bodyFall() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 72, 0.2, 'sine', 0.32, 0.003, 34); this._sfxNoise(t, 0.14, 'lowpass', 300, 0.8, 0.18, 0.7); }
  policeSiren() { if (!this.enabled) return; const t = this.ctx.currentTime; for (let i = 0; i < 4; i++) this._sfxTone(t + i * 0.22, i % 2 ? 660 : 880, 0.2, 'triangle', 0.11, 0.02, i % 2 ? 600 : 960); }
  swatRadio() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.16, 'bandpass', 1900, 1.5, 0.12, 1.5); this._sfxTone(t + 0.04, 1200, 0.06, 'square', 0.06, 0.003); this._sfxTone(t + 0.13, 1600, 0.08, 'square', 0.06, 0.003); }
  arrest() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.08, 'bandpass', 1400, 1.5, 0.14, 1.3); this._sfxTone(t + 0.03, 900, 0.06, 'square', 0.07, 0.002, 600); this._sfxTone(t + 0.12, 520, 0.14, 'triangle', 0.08, 0.004, 360); }
  jailDoor() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 70, 0.35, 'sine', 0.4, 0.003, 32); this._sfxNoise(t, 0.28, 'lowpass', 320, 0.9, 0.3, 0.6); this._sfxTone(t + 0.08, 185, 0.28, 'triangle', 0.1, 0.004, 130); }
  purchase() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 880, 0.08, 'square', 0.06, 0.003, 1046); this._sfxTone(t + 0.07, 1318, 0.16, 'triangle', 0.09, 0.003); }
  deny() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 185, 0.1, 'square', 0.1, 0.003, 165); this._sfxTone(t + 0.12, 145, 0.14, 'square', 0.1, 0.003, 120); }
  uiTab() { if (!this.enabled) return; this._sfxTone(this.ctx.currentTime, 760, 0.045, 'triangle', 0.06, 0.002, 900); }
  phoneUnlock() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 420, 0.13, 'triangle', 0.07, 0.01, 880); this._sfxTone(t + 0.08, 900, 0.16, 'sine', 0.06, 0.01, 1320); }
  cameraShutter() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.035, 'highpass', 3000, 0.8, 0.22, 1.7); this._sfxTone(t, 1300, 0.03, 'square', 0.07, 0.002, 700); this._sfxNoise(t + 0.08, 0.04, 'bandpass', 2200, 2, 0.16, 1.4); }
  typing() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.025, 'bandpass', 2400, 2.5, 0.1, 1.6); this._sfxTone(t, 1100, 0.025, 'square', 0.035, 0.002, 900); }
  messagePop() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 600, 0.08, 'sine', 0.1, 0.004, 1000); this._sfxTone(t + 0.06, 1250, 0.12, 'sine', 0.07, 0.004); }
  taxiArrive() { if (!this.enabled) return; const t = this.ctx.currentTime; [523, 659].forEach((f) => this._sfxTone(t, f, 0.28, 'triangle', 0.1, 0.01)); this._sfxTone(t + 0.32, 659, 0.24, 'triangle', 0.09, 0.01); }
  checkpoint() { if (!this.enabled) return; const t = this.ctx.currentTime; [880, 1320, 1760].forEach((f, i) => this._sfxTone(t + i * 0.07, f, 0.22, 'triangle', 0.1, 0.005)); }
  lapComplete() { if (!this.enabled) return; const t = this.ctx.currentTime; [660, 880, 1108, 1320].forEach((f, i) => this._sfxTone(t + i * 0.08, f, 0.26, 'square', 0.065, 0.005)); }
  engineBackfire() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.14, 'bandpass', 320, 1.2, 0.34, 0.9); this._sfxTone(t, 82, 0.16, 'square', 0.18, 0.002, 30); }
  gearShift() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.06, 'bandpass', 700, 1.6, 0.14, 1.1); this._sfxTone(t, 165, 0.07, 'square', 0.06, 0.003, 95); }
  boatWake() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.55, 'lowpass', 700, 0.8, 0.16, 0.9); this._sfxTone(t, 95, 0.4, 'sine', 0.1, 0.03, 60); }
  heliBlades() { if (!this.enabled) return; const t = this.ctx.currentTime; for (let i = 0; i < 4; i++) { this._sfxTone(t + i * 0.16, 68, 0.13, 'sine', 0.28, 0.005, 38); this._sfxNoise(t + i * 0.16, 0.12, 'lowpass', 380, 0.8, 0.16, 0.8); } }
  jetFlyby() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.75, 'bandpass', 900, 0.7, 0.24, 0.8); this._sfxTone(t, 180, 0.7, 'sawtooth', 0.12, 0.05, 620); this._sfxNoise(t + 0.2, 0.5, 'highpass', 1600, 0.7, 0.1, 1.2); }
  windGust() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.9, 'bandpass', 480, 0.7, 0.14, 0.8); this._sfxNoise(t + 0.15, 0.6, 'highpass', 1300, 0.6, 0.06, 1.1); }
  marsAmbient() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 55, 2.2, 'sine', 0.2, 0.4); this._sfxTone(t + 0.1, 82.5, 2.0, 'triangle', 0.08, 0.4); this._sfxNoise(t, 1.8, 'bandpass', 180, 2, 0.08, 0.5); }
  teleport() { if (!this.enabled) return; const t = this.ctx.currentTime; [300, 600, 1200, 2400].forEach((f, i) => this._sfxTone(t + i * 0.05, f, 0.2, 'sine', 0.09, 0.004)); this._sfxNoise(t, 0.3, 'highpass', 3200, 0.7, 0.08, 1.5); }
  shieldBreak() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.32, 'highpass', 3000, 0.8, 0.24, 1.5); [1400, 950, 620, 320].forEach((f, i) => this._sfxTone(t + i * 0.04, f, 0.2, 'triangle', 0.08, 0.003, f * 0.5)); }
  powerUp() { if (!this.enabled) return; const t = this.ctx.currentTime; [330, 440, 554, 660, 880].forEach((f, i) => this._sfxTone(t + i * 0.06, f, 0.24, 'square', 0.075, 0.004)); }
  lowHealth() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 880, 0.1, 'sine', 0.13, 0.004); this._sfxTone(t + 0.16, 660, 0.14, 'sine', 0.12, 0.004); }
  missionStart() { if (!this.enabled) return; const t = this.ctx.currentTime; [262, 330, 392, 523].forEach((f, i) => this._sfxTone(t + i * 0.1, f, 0.38, 'sawtooth', 0.085, 0.02)); }
  waypointSet() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 1046, 0.08, 'sine', 0.1, 0.004); this._sfxTone(t + 0.07, 1568, 0.14, 'triangle', 0.08, 0.004); }
  mapOpen() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxNoise(t, 0.2, 'highpass', 1100, 0.7, 0.08, 1.2); this._sfxTone(t, 440, 0.2, 'triangle', 0.08, 0.02, 880); }
  mapClose() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 880, 0.16, 'triangle', 0.08, 0.01, 440); this._sfxNoise(t + 0.06, 0.16, 'highpass', 1200, 0.7, 0.06, 1.0); }
  statUp() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 988, 0.08, 'triangle', 0.09, 0.004); this._sfxTone(t + 0.08, 1318, 0.18, 'sine', 0.08, 0.004); }
  combo() { if (!this.enabled) return; const t = this.ctx.currentTime; this._sfxTone(t, 660, 0.08, 'square', 0.08, 0.003, 880); this._sfxTone(t + 0.06, 990, 0.14, 'square', 0.08, 0.003, 1320); }
}
