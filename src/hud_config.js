// hud_config.js — настройка элементов HUD: что показывать на экране, сохраняется в localStorage
const STORAGE_KEY = 'gta6_hud_v1';

export const HUD_ELEMENTS = [
  { id: 'plate', sel: '#plate', name: 'Профиль героя', desc: 'Имя, роль и аватар слева сверху' },
  { id: 'topright', sel: '#topright', name: 'Звёзды и деньги', desc: 'Розыск, наличные, часы, район' },
  { id: 'mission', sel: '#mission', name: 'Карточка задания', desc: 'Текущая миссия и таймер' },
  { id: 'minimap', sel: '#bottomleft', name: 'Миникарта и здоровье', desc: 'Карта, HP и броня' },
  { id: 'weapon', sel: '#weapon', name: 'Оружие и патроны', desc: 'Текущее оружие и боезапас' },
  { id: 'speedo', sel: '#speedo', name: 'Спидометр', desc: 'Скорость, передача, тахометр' },
  { id: 'compass', sel: '#compass', name: 'Компас', desc: 'Направление и дистанция к цели' },
  { id: 'hint', sel: '#hint', name: 'Подсказки', desc: 'Всплывающие подсказки управления' },
  { id: 'notify', sel: '#notify', name: 'Уведомления', desc: 'Лента событий справа' },
  { id: 'crosshair', sel: '#crosshair', name: 'Прицел', desc: 'Перекрестие в центре экрана' },
  { id: 'pausebtn', sel: '#btn-pause', name: 'Кнопка паузы', desc: 'Кнопка «II» на экране' },
  { id: 'hotbar', sel: '#hotbar', name: 'Слоты оружия', desc: 'Список оружия 1–8 (ПК)' },
];

const state = { hidden: new Set() };

function load() {
  state.hidden.clear();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (Array.isArray(data.hidden)) {
      const valid = new Set(HUD_ELEMENTS.map((e) => e.id));
      for (const id of data.hidden) if (valid.has(id)) state.hidden.add(id);
    }
  } catch (err) { /* damaged save -> defaults */ }
}

export function applyHudConfig() {
  for (const e of HUD_ELEMENTS) {
    document.body.classList.toggle(`hud-off-${e.id}`, state.hidden.has(e.id));
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ hidden: [...state.hidden] }));
  } catch (err) { /* storage full / disabled -> still applied for session */ }
}

export function isHudVisible(id) {
  return !state.hidden.has(id);
}

export function setHudVisible(id, visible) {
  if (!HUD_ELEMENTS.some((e) => e.id === id)) return;
  if (visible) state.hidden.delete(id); else state.hidden.add(id);
  save();
  applyHudConfig();
}

export function resetHudConfig() {
  state.hidden.clear();
  save();
  applyHudConfig();
}

export function initHudConfig() {
  load();
  applyHudConfig();
}

// Рисует редактор HUD в любой контейнер (панель паузы или приложение телефона).
export function renderHudEditor(container) {
  if (!container) return;
  const rows = HUD_ELEMENTS.map((e) => {
    const on = isHudVisible(e.id);
    return `
      <button type="button" class="hud-row${on ? ' on' : ''}" data-hud="${e.id}" aria-pressed="${on ? 'true' : 'false'}">
        <span class="hud-row-txt"><b>${e.name}</b><em>${e.desc}</em></span>
        <span class="hud-sw"><i></i></span>
      </button>`;
  }).join('');
  container.innerHTML = `
    <div class="hud-editor">
      <div class="hud-editor-head">
        <b>Элементы HUD</b>
        <span>Нажми, чтобы скрыть или вернуть элемент на экран</span>
      </div>
      <div class="hud-rows">${rows}</div>
      <button type="button" class="hud-reset" data-hud-reset>ВЕРНУТЬ ВСЁ</button>
    </div>`;
  container.querySelectorAll('.hud-row').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.hud;
      const next = !isHudVisible(id);
      setHudVisible(id, next);
      btn.classList.toggle('on', next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
    });
  });
  const reset = container.querySelector('[data-hud-reset]');
  if (reset) reset.addEventListener('click', () => {
    resetHudConfig();
    renderHudEditor(container);
  });
}
