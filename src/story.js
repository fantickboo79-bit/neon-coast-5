// story.js — сюжетная цепочка «NEON COAST 5: ТАФФ-БРАТАН» (6 глав)
const M = [
  { id: 0, title: 'ГЛАВА 1 · ПРИЕЗД', text: 'Подойди к CENTRAL BANK на перекрёстке', reward: 800, target: { x: -90, z: 76.4 }, radius: 8 },
  { id: 1, title: 'ГЛАВА 2 · ПЕРВЫЙ ЗАКАЗ', text: 'Съезди в точку и вернись в центр', reward: 1200, target: { x: 135, z: 45 }, radius: 9 },
  { id: 2, title: 'ГЛАВА 3 · БАНК', text: 'Зайди в ЦЕНТРАЛЬНЫЙ БАНК и ограбь его (E)', reward: 2000, target: { x: -90, z: 76.4 }, radius: 8, rob: true },
  { id: 3, title: 'ГЛАВА 4 · ПОГОНЯ', text: 'Продержись 75 секунд, уходя от полиции', reward: 2500, survive: 75 },
  { id: 4, title: 'ГЛАВА 5 · СТАВКА НА СЕБЯ', text: 'Выиграй гонку на северной трассе', reward: 3000, race: true },
  { id: 5, title: 'ГЛАВА 6 · ФОРТ-ПУК', text: 'Доберись до военной базы и вернись домой', reward: 10000, base: true },
];

export class Story {
  constructor(game) {
    this.game = game;
    this.chapter = 0;
    this.active = false;
    this.done = false;
    this.t = 0;
    this.flag = false;
  }

  start() {
    if (this.active || this.done) return;
    this.active = true;
    this.enter();
  }

  enter() {
    const m = M[this.chapter];
    if (!m) return;
    const g = this.game;
    g.hud.setMission(m.title, m.text, '');
    g.waypoint = m.target || { x: 90, z: 180 };
    if (m.survive || m.race) this.t = m.survive || 120;
    this.flag = false;
    g.hud.notify(`СЮЖЕТ: ${m.title} — ${m.text}`);
  }

  complete() {
    const g = this.game, m = M[this.chapter];
    g.cash += m.reward; g.updateStats?.(); g.audio.cash?.();
    g.audio.cashRegister?.(); g.audio.missionComplete?.();
    g.missionsDone++;
    g.hud.notify(`${m.title}: +${m.reward} TC`);
    this.chapter++;
    if (this.chapter >= M.length) {
      this.active = false; this.done = true; g.waypoint = null;
      g.hud.setMission('', '');
      g.hud.notify('СЮЖЕТ ПРОЙДЕН: ТЫ — ЛЕГЕНДА NEON COAST 5! +10000 TC');
    } else this.enter();
  }

  fail(msg) {
    const g = this.game;
    g.hud.notify(msg);
    g.audio.missionFailed?.();
    g.audio.wrong?.();
    this.active = false;
    g.waypoint = null;
    g.hud.setMission('', '');
  }

  update(dt) {
    if (!this.active) return;
    const g = this.game, m = M[this.chapter], p = g.player.position;
    if (m.rob) {
      if (g.neon4 && g.neon4.robbedBanks.size > 0) this.complete();
      return;
    }
    if (m.survive) {
      this.t -= dt;
      g.hud.setMission(m.title, m.text, Math.ceil(Math.max(0, this.t)) + ' с');
      if (g.wanted > 0) this.flag = true;
      if (this.flag && g.wanted === 0 && this.t < m.survive - 12) this.complete();
      else if (this.t <= 0) this.fail('Погоня: ты продержался, но розыск не сбросил — задача не засчитана');
      return;
    }
    if (m.race) {
      if (g.extra && !g.extra.racing && this.t < 120 && g.cash > 0) {
        // гонка завершилась — проверяем награду по faktу финиша
        if (g.extra.checkpoint >= 4) this.complete();
      }
      this.t -= dt;
      g.hud.setMission(m.title, m.text, g.extra && g.extra.racing ? 'ГОНКА ИДЁТ' : '');
      if (this.t <= 0) this.fail('Ставка не сыграла — время вышло');
      return;
    }
    if (m.base) {
      const t = this.flag ? { x: 90, z: 180 } : { x: -420, z: 640 };
      g.waypoint = t;
      if (!this.flag && Math.hypot(p.x + 420, p.z - 640) < 45) {
        this.flag = true;
        g.hud.notify('Форт-Пук взят на карандаш — возвращайся домой');
      } else if (this.flag && Math.hypot(p.x - 90, p.z - 180) < 14) this.complete();
      return;
    }
    const d = Math.hypot(p.x - m.target.x, p.z - m.target.z);
    g.hud.setMission(m.title, m.text, Math.round(d) + ' м');
    if (d < (m.radius || 8)) this.complete();
  }
}

export const STORY_CHAPTERS = M;
