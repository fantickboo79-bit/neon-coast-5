// phone_apps.js — приложения iPhone: все кнопки рабочие, завязаны на игру
import { WEATHER_TYPES } from './jobs.js';
import { RADIO_STATIONS, RADIO_TRACKS_PER_STATION } from './audio.js';
import { aiNeed, aiHireCost, aiClusterCost, aiResearchRate, aiIncomeRate } from './special_places.js';
import { ESCAPE_PLANS } from './prison.js';
import { renderHudEditor } from './hud_config.js';

export const APPS = [
  { id: 'phone', name: 'Телефон', icon: 'Phone', dock: true },
  { id: 'messages', name: 'Сообщения', icon: 'iOsMessage', dock: true },
  { id: 'safari', name: 'Safari', icon: 'Safari', dock: true },
  { id: 'music', name: 'Музыка', icon: 'AppleMusic', dock: true },
  { id: 'telegram', name: 'ХадымГрам', icon: 'Xadimgram' },
  { id: 'buber', name: 'БУБЁРОЧКА', icon: 'AppStore' },
  { id: 'races', name: 'ГОНКИ', icon: 'Safari' },
  { id: 'story', name: 'СЮЖЕТ', icon: 'Notes' },
  { id: 'prison', name: 'Тюрьма', icon: 'Contacts' },
  { id: 'mail', name: 'Почта', icon: 'Mail' },
  { id: 'ai', name: 'ИИ-ЛАБ', icon: 'AppStore' },
  { id: 'cheats', name: 'Читы', icon: 'Settings' },
  { id: 'hud', name: 'HUD', icon: 'Settings' },
  { id: 'taxi', name: 'Такси', icon: 'Phone' },
  { id: 'cardelivery', name: 'Доставка авто', icon: 'Phone' },
  { id: 'gang', name: 'Банда', icon: 'Contacts' },
  { id: 'biz', name: 'Бизнесы', icon: 'Wallet' },
  { id: 'maps', name: 'Карты', icon: 'GoogleMaps' },
  { id: 'camera', name: 'Камера', icon: 'Camera' },
  { id: 'photos', name: 'Фото', icon: 'Photos' },
  { id: 'calendar', name: 'Календарь', icon: 'Calendar' },
  { id: 'clock', name: 'Часы', icon: 'Clock' },
  { id: 'weather', name: 'Погода', icon: 'Weather' },
  { id: 'notes', name: 'Заметки', icon: 'Notes' },
  { id: 'calculator', name: 'Калькулятор', icon: 'Calculator' },
  { id: 'settings', name: 'Настройки', icon: 'Settings' },
  { id: 'wallet', name: 'Кошелёк', icon: 'Wallet' },
  { id: 'shop', name: 'Магазин', icon: 'AppStore' },
  { id: 'reminders', name: 'Напоминания', icon: 'Reminders' },
  { id: 'health', name: 'Здоровье', icon: 'Health' },
  { id: 'contacts', name: 'Контакты', icon: 'Contacts' },
  { id: 'files', name: 'Файлы', icon: 'Files' },
  { id: 'findmy', name: 'Локатор', icon: 'FindMy' },
  { id: 'podcasts', name: 'Подкасты', icon: 'Podcasts' },
  { id: 'voicememos', name: 'Диктофон', icon: 'VoiceMemos' },
  { id: 'facetime', name: 'FaceTime', icon: 'FaceTime' },
];

const fmt = (n) => Math.round(n).toLocaleString('ru-RU');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function head(title, right = '') {
  return `<div class="ph-head"><button class="ph-back" type="button" data-back>‹</button><b>${title}</b>${right ? `<span>${right}</span>` : ''}</div>`;
}

const IMPL = {};

// ---------------------------------------------------------------- Телефон
IMPL.phone = ({ phone, game, el, toast, rerender, setUpdate }) => {
  el.innerHTML = `
    ${head('Телефон')}
    <div class="ph-pane">
      <div class="ph-tiles">
        <button class="ph-tile" data-act="taxi"><i>🚕</i><b>Такси «Жёлтая молния»</b><small>Вызвать машину и подработать</small></button>
        <button class="ph-tile" data-act="courier"><i>📦</i><b>Курьерская служба</b><small>Заказ: посылка от точки до точки</small></button>
        <button class="ph-tile" data-act="bribe"><i>🚔</i><b>Полиция · решить вопрос</b><small class="js-bribe"></small></button>
        <button class="ph-tile" data-act="dog"><i>🐕</i><b>Шурик</b><small>Позвать таксу</small></button>
        <button class="ph-tile" data-act="med"><i>🚑</i><b>Скорая · аптечка TC 80</b><small>Восстановить здоровье</small></button>
      </div>
      <div class="ph-note js-job"></div>
    </div>`;
  const sync = () => {
    const b = el.querySelector('.js-bribe');
    if (b) b.textContent = game.wanted > 0 ? `Взятка: ${fmt(game.jobs.bribeCost())} · сбросить ${game.wanted}★` : 'Розыск чист';
    const j = el.querySelector('.js-job');
    if (j) {
      const job = game.jobs && game.jobs.job;
      j.textContent = job ? `Активный заказ: ${job.title} — ${job.text}` : 'Активных заказов нет. Позвони в такси или курьеру.';
    }
  };
  sync();
  setUpdate(() => sync());
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    const act = b.dataset.act;
    if (act === 'taxi') { if (game.jobs.startTaxi()) phone.close(); else toast('Сначала заверши текущий заказ'); }
    else if (act === 'courier') { if (game.jobs.startCourier()) phone.close(); else toast('Сначала заверши текущий заказ'); }
    else if (act === 'bribe') { game.jobs.bribe(); sync(); }
    else if (act === 'dog') { game.jobs.callDog(); phone.close(); }
    else if (act === 'med') { game.jobs.buyMedkit(); sync(); }
  }));
};

// ---------------------------------------------------------------- Сообщения
IMPL.messages = ({ phone, game, el, toast }) => {
  el.innerHTML = `
    ${head('Сообщения')}
    <div class="ph-list">
      <div class="ph-msg">
        <div class="ph-msg-head"><i class="av" style="background:#f2c12a">Т</i><b>Таксопарк №1</b><span>сейчас</span></div>
        <p>Свободная смена! Нажми «Принять» — пришлём жёлтое такси к твоей улице.</p>
        <button class="ph-btn" data-act="taxi">Принять заказ</button>
      </div>
      <div class="ph-msg">
        <div class="ph-msg-head"><i class="av" style="background:#4aa3ff">К</i><b>Курьер Ляпиково</b><span>5 мин</span></div>
        <p>Есть посылка. Оплата сразу наличными, маршрут покажем на миникарте.</p>
        <button class="ph-btn" data-act="courier">Взять посылку</button>
      </div>
      <div class="ph-msg">
        <div class="ph-msg-head"><i class="av" style="background:#b8322a">П</i><b>Полиция Пукичево</b><span>вчера</span></div>
        <p class="js-wanted"></p>
        <button class="ph-btn ghost" data-act="bribe">Решить вопрос</button>
      </div>
    </div>`;
  const sync = () => {
    const w = el.querySelector('.js-wanted');
    if (w) {
      w.textContent = game.wanted > 0
        ? `Внимание: ты в розыске (${game.wanted}★). Штраф можно уладить на месте за ${fmt(game.jobs.bribeCost())}.`
        : 'Жалоб на тебя нет. Соблюдай ПДД, и мы не встретимся.';
    }
  };
  sync();
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.act === 'taxi') { if (game.jobs.startTaxi()) phone.close(); else toast('Сначала заверши текущий заказ'); }
    else if (b.dataset.act === 'courier') { if (game.jobs.startCourier()) phone.close(); else toast('Сначала заверши текущий заказ'); }
    else if (b.dataset.act === 'bribe') { game.jobs.bribe(); sync(); }
  }));
};

// ---------------------------------------------------------------- Safari
IMPL.safari = ({ game, el }) => {
  const pages = {
    home: `
      <div class="saf-hero"><b>ПУКИЧЕВО · ONLINE</b><span>Главные новости Неон-Коуста</span></div>
      <div class="ph-cards">
        <button class="ph-card" data-page="pup"><b>🚀 Пупкино</b><span>Космодром и ракета на Марс</span></button>
        <button class="ph-card" data-page="lyap"><b>🫧 Ляпиково</b><span>Село, где вместо голов у людей ляпики</span></button>
        <button class="ph-card" data-page="pod"><b>🥣 Подмышкино</b><span>Самая бедная деревня · 10 голодных детей</span></button>
        <button class="ph-card" data-page="city"><b>🌴 Пукичево</b><span>9 районов, аэродром, военная база и неон</span></button>
        <button class="ph-card" data-page="tips"><b>💡 Сводка советов</b><span>Как жить в Пукичево</span></button>
      </div>`,
    pup: `<div class="ph-pane"><h3>ПУПКИНО · КОСМОДРОМ</h3><p>Северо-запад карты. Стартовая площадка с ракетой «Пупкин-1»: нажми E у ракеты, чтобы улететь на Марс. Там Илон Маск, жилой модуль и ИИ-компания в приложении «ИИ-ЛАБ».</p><button class="ph-btn" data-page="home">← На главную</button></div>`,
    lyap: `<div class="ph-pane"><h3>ЛЯПИКОВО</h3><p>Восточное село у причала. Местные жители — люди-ляпики: вместо голов у них мягкие ляпики. Добродушные, но стреляют метко.</p><button class="ph-btn" data-page="home">← На главную</button></div>`,
    pod: `<div class="ph-pane"><h3>ПОДМЫШКИНО</h3><p>Самая бедная деревня карты, на севере. Десять голодных детей просят еду: подойди и нажми E, чтобы накормить (TC 20). Если бить детей — приходит их огромный голодный босс.</p><button class="ph-btn" data-page="home">← На главную</button></div>`,
    city: `<div class="ph-pane"><h3>ГОРОД ПУКИЧЕВО</h3><p>Сетка 9×9 кварталов: Тихие Пруды, Северный Пук, Пальмовый Холм, Западный Берег, Центр · Неон-Коуст, Восточная Гавань, Старый Порт, Южные Пуки и Кокосовая Бухта. Пять островов, аэродром с ВПП, военная база «Форт-Пук», причалы и неон.</p><button class="ph-btn" data-page="home">← На главную</button></div>`,
    tips: `<div class="ph-pane"><h3>СОВЕТЫ</h3><p>• H — телефон, B — сигнал, M — карта мира.<br>• «Такси» — быстрая поездка в любую точку карты и смена таксиста.<br>• «ИИ-ЛАБ» — своя ИИ-компания после встречи с Илоном Маском на Марсе.<br>• Космодром Пупкино: E у ракеты — полёт на Марс.<br>• Подмышкино: E — накормить голодного ребёнка.<br>• Взятка сбрасывает звёзды розыска, магазин — патроны, броня, аптечка.</p><button class="ph-btn" data-page="home">← На главную</button></div>`,
  };
  const show = (p) => {
    el.innerHTML = `
      <div class="saf-bar"><span class="saf-dot"></span><span class="saf-url">pukichevo.ru/${p === 'home' ? '' : p}</span><button class="ph-back" type="button" data-page="home">⟳</button></div>
      <div class="saf-body">${pages[p] || pages.home}</div>`;
    el.querySelectorAll('[data-page]').forEach((b) => b.addEventListener('click', () => show(b.dataset.page)));
  };
  show('home');
};

// ---------------------------------------------------------------- Музыка
IMPL.music = ({ phone, game, el, toast, setUpdate }) => {
  const stations = RADIO_STATIONS;
  const totalTracks = stations.length * RADIO_TRACKS_PER_STATION;
  const keyOf = () => {
    const now = game.audio.radioNow ? game.audio.radioNow() : null;
    const autoMix = game.audio.radioAutoMix !== false;
    return now
      ? `${now.idx}:${now.trackIdx}:${now.queuePos}:${phone.musicTrack}:${phone.musicOn}:${autoMix}`
      : `off:${phone.musicTrack}:${phone.musicOn}:${autoMix}`;
  };
  let lastKey = '';
  const draw = () => {
    const now = game.audio.radioNow ? game.audio.radioNow() : null;
    // автмикс мог переключить станцию — телефон следует за живым эфиром
    if (now && phone.musicOn && now.idx !== phone.musicTrack) phone.musicTrack = now.idx;
    const cur = stations[phone.musicTrack] || stations[0];
    const live = now && now.idx === phone.musicTrack && phone.musicOn;
    const autoMix = game.audio.radioAutoMix !== false;
    const trName = live ? now.trackName : (phone.musicOn ? 'ИГРАЕТ В ИГРЕ' : 'ПАУЗА');
    const pct = live ? Math.round((now.progress || 0) * 100) : 0;
    el.innerHTML = `
      ${head('Музыка', `${stations.length} станций · ${totalTracks} треков`)}
      <div class="ph-pane">
        <div class="mus-now">
          <div class="mus-art" style="background:${cur.color}">♪</div>
          <b>${cur.name}</b>
          <span class="mus-line">${live ? `Трек ${now.queuePos + 1}/${now.queueCount} · ${trName}` : (phone.musicOn ? 'ИГРАЕТ В ИГРЕ' : 'ПАУЗА')}</span>
          <div class="mus-prog" style="height:5px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden;margin:2px 0 4px"><i style="display:block;height:100%;width:${pct}%;background:linear-gradient(90deg,#7fe9ff,#ff3fa4);transition:width .25s linear"></i></div>
          <button class="ph-btn" data-act="toggle">${phone.musicOn ? '⏸ Пауза' : '▶ Слушать'}</button>
          <button class="ph-btn" data-act="track">⏭ Следующий трек</button>
          <div style="display:flex;gap:6px">
            <button class="ph-btn ghost sm" data-act="next" style="flex:1">📻 Станция +</button>
            <button class="ph-btn ghost sm" data-act="random" style="flex:1">🎲 Случайный</button>
          </div>
          <button class="ph-btn ghost sm" data-act="mix" style="width:100%;margin-top:6px">${autoMix ? '🔀 Автмикс станций: ВКЛ' : '🔀 Автмикс станций: ВЫКЛ'}</button>
        </div>
        <div class="ph-list">
          ${stations.map((s, i) => `<button class="ph-card ${i === phone.musicTrack ? 'on' : ''}" data-st="${i}"><b>${i === phone.musicTrack && live ? '▶ ' : ''}${s.name}</b><span>${s.genre}</span></button>`).join('')}
        </div>
      </div>`;
    el.querySelector('[data-act="toggle"]').addEventListener('click', () => {
      phone.musicOn = !phone.musicOn;
      if (phone.musicOn) { game.audio.startRadio(phone.musicTrack); toast('Радио включено'); }
      else { game.audio.stopRadio(); toast('Радио выключено'); }
      draw();
    });
    el.querySelector('[data-act="track"]').addEventListener('click', () => {
      if (!phone.musicOn || !game.audio.radio || game.audio.radio.idx !== phone.musicTrack) {
        phone.musicOn = true;
        game.audio.startRadio(phone.musicTrack);
        const curNow = game.audio.radioNow();
        toast(curNow ? `Трек: ${curNow.trackName}` : 'Радио выключено');
      } else {
        const n = game.audio.nextRadioTrack();
        toast(n ? `Трек ${n.queuePos + 1}/${n.queueCount}: ${n.trackName}` : 'Радио выключено');
      }
      draw();
    });
    el.querySelector('[data-act="next"]').addEventListener('click', () => {
      phone.musicTrack = (phone.musicTrack + 1) % stations.length;
      phone.musicOn = true;
      game.audio.startRadio(phone.musicTrack);
      toast('Станция: ' + stations[phone.musicTrack].name);
      draw();
    });
    el.querySelector('[data-act="random"]').addEventListener('click', () => {
      let n = null;
      if (!phone.musicOn || !game.audio.radio || game.audio.radio.idx !== phone.musicTrack) {
        phone.musicOn = true;
        game.audio.startRadio(phone.musicTrack);
        n = game.audio.radioNow();
      } else {
        n = game.audio.randomRadioTrack();
      }
      toast(n ? `Случайный трек: ${n.trackName}` : 'Радио выключено');
      draw();
    });
    el.querySelector('[data-act="mix"]').addEventListener('click', () => {
      game.audio.radioAutoMix = game.audio.radioAutoMix === false;
      toast(game.audio.radioAutoMix ? 'Автмикс включён: после круга треков сменится станция' : 'Автмикс выключен: станция играет по кругу');
      draw();
    });
    el.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
      const idx = Number(b.dataset.st);
      const wasLive = game.audio.radio && game.audio.radio.idx === idx && phone.musicOn;
      phone.musicTrack = idx;
      phone.musicOn = true;
      game.audio.startRadio(idx);
      if (!wasLive) toast('Станция: ' + stations[idx].name);
      draw();
    }));
    lastKey = keyOf();
  };
  draw();
  setUpdate(() => {
    if (keyOf() !== lastKey) { draw(); return; }
    const bar = el.querySelector('.mus-prog i');
    const now = game.audio.radioNow ? game.audio.radioNow() : null;
    if (bar && now && now.idx === phone.musicTrack && phone.musicOn) bar.style.width = Math.round((now.progress || 0) * 100) + '%';
  });
};

// ---------------------------------------------------------------- Читы
IMPL.cheats = ({ phone, game, el, toast, setUpdate }) => {
  const list = game.cheatList ? game.cheatList() : [];
  el.innerHTML = `${head('Читы', 'GTA-коды')}
    <div class="ph-pane">
      <div class="ph-note">Введи код и нажми «Ввести» — или тапни по коду в списке. Читы работают в любой момент игры. Включённые читы подсвечиваются зелёным.</div>
      <form class="js-cheat-form" style="display:flex;gap:6px">
        <input class="js-cheat-input" placeholder="НАПРИМЕР HESOYAM" autocomplete="off" spellcheck="false" style="flex:1;min-width:0;background:rgba(255,255,255,.08);border:1px solid rgba(120,210,255,.3);color:#fff;padding:8px;border-radius:8px;font-family:inherit;text-transform:uppercase">
        <button class="ph-btn sm" type="submit" style="margin:0;flex:0 0 auto">Ввести</button>
      </form>
      <div class="ph-note js-cheat-status">Активные читы подсвечиваются зелёным.</div>
      <div class="ph-list js-cheat-list">${list.map(([code, desc]) => `<button class="ph-card" data-code="${code}" type="button"><b>${code}</b><span>${desc}</span></button>`).join('')}</div>
    </div>`;
  const input = el.querySelector('.js-cheat-input');
  const form = el.querySelector('.js-cheat-form');
  const sync = (res) => {
    if (res) {
      const st = el.querySelector('.js-cheat-status');
      if (st) st.textContent = `${res.ok ? '✓' : '✗'} ${res.msg}`;
    }
    const g = game;
    el.querySelectorAll('[data-code]').forEach((b) => {
      const c = b.dataset.code;
      const on = (c === 'GODMODE' && g.cheatGod) || (c === 'FASTFLIGHT' && g.cheatFly > 1)
        || (c === 'SPEEDY' && g.cheatSpeed > 1) || (c === 'INFAMMO' && g.cheatInfAmmo);
      b.style.border = on ? '1px solid #6bff9a' : '';
      b.style.boxShadow = on ? '0 0 12px rgba(107,255,154,.35)' : '';
      const badge = b.querySelector('b');
      if (badge) badge.textContent = on ? `${c} · ВКЛ` : c;
    });
  };
  const apply = (code) => {
    const res = game.applyCheat ? game.applyCheat(code) : { ok: false, msg: 'Читы недоступны' };
    toast(res.msg);
    sync(res);
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!v) { toast('Введи код'); return; }
    apply(v);
    input.value = '';
    input.focus();
  });
  el.querySelectorAll('[data-code]').forEach((b) => b.addEventListener('click', () => apply(b.dataset.code)));
  setUpdate(() => sync());
  sync();
};

// ---------------------------------------------------------------- Почта
IMPL.mail = ({ game, el, toast, rerender }) => {
  const key = 'gta6_mail_claimed';
  const claimed = (() => { try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { return {}; } })();
  const save = () => { try { localStorage.setItem(key, JSON.stringify(claimed)); } catch (e) { /* blocked */ } };
  const letters = [
    { id: 'bank', from: 'Банк «Пукичево Кредит»', subj: 'Бонус новому клиенту', body: 'Откройте счёт в приложении «Кошелёк» и получите TC 300 на счёт при первом пополнении.', reward: 300 },
    { id: 'taxi', from: 'Таксопарк №1', subj: 'Смены открыты', body: 'Водители нужны каждый вечер. Звоните через «Телефон» → «Такси».', reward: 0 },
    { id: 'lyap', from: 'Совет Ляпиково', subj: 'Праздник ляпика', body: 'Приезжайте в гости: ляпики уже пекут пироги и ждут туристов. Причал свободен.', reward: 150 },
    { id: 'pod', from: 'Совет Подмышкино', subj: 'Детям нужна помощь', body: 'В деревне десять голодных детей. Накормите любого — E и TC 20. Доброе дело не останется незамеченным.', reward: 0 },
  ];
  el.innerHTML = `${head('Почта', '4 письма')}<div class="ph-list">${letters.map((l) => `
    <div class="ph-msg">
      <div class="ph-msg-head"><i class="av" style="background:#3a7bd5">✉</i><b>${l.from}</b></div>
      <p><b style="color:#fff">${l.subj}</b><br>${l.body}</p>
      ${l.reward ? `<button class="ph-btn" data-mail="${l.id}" ${claimed[l.id] ? 'disabled' : ''}>${claimed[l.id] ? 'Получено' : `Забрать ${fmt(l.reward)}`}</button>` : '<button class="ph-btn ghost" disabled>Без вложений</button>'}
    </div>`).join('')}</div>`;
  el.querySelectorAll('[data-mail]').forEach((b) => b.addEventListener('click', () => {
    const l = letters.find((x) => x.id === b.dataset.mail);
    if (!l || claimed[l.id]) return;
    claimed[l.id] = true; save();
    if (l.id === 'bank') game.jobs.bank += l.reward; else game.cash += l.reward;
    game.audio.cash?.();
    game.hud.notify(`Письмо «${l.subj}»: +${fmt(l.reward)}`);
    toast(`+${fmt(l.reward)}`);
    rerender();
  }));
};

// ---------------------------------------------------------------- Карты
IMPL.maps = ({ phone, game, el, setUpdate }) => {
  el.innerHTML = `
    ${head('Карты')}
    <div class="ph-pane">
      <div class="map-card"><span>ТЫ СЕЙЧАС ЗДЕСЬ</span><b class="js-district"></b><small class="js-coords"></small></div>
      <button class="ph-btn" data-act="bigmap">🗺 Открыть большую карту мира</button>
      <div class="ph-note js-route"></div>
      <div class="ph-note">Большая карта (M) показывает Пукичево, аэродром, военную базу «Форт-Пук», Пупкино, Ляпиково, Подмышкино, острова, причалы и метки заданий.</div>
    </div>`;
  const sync = () => {
    const p = game.player.position;
    const d = game.world.districtAt(p.x, p.z);
    const a = el.querySelector('.js-district'); if (a) a.textContent = d;
    const b = el.querySelector('.js-coords'); if (b) b.textContent = `X ${Math.round(p.x)} · Z ${Math.round(p.z)} · ${game.world.state.clock >= 0.25 ? '' : ''}${Math.round(game.world.state.clock * 24)}:00`;
    const r = el.querySelector('.js-route');
    if (r) {
      const job = game.jobs && game.jobs.job;
      if (job && job.marker) r.textContent = `Маршрут: ${job.title} → X ${Math.round(job.marker.x)}, Z ${Math.round(job.marker.z)} (${Math.round(Math.hypot(job.marker.x - p.x, job.marker.z - p.z))} м)`;
      else if (game.mission && game.mission.marker) r.textContent = `Задание → X ${Math.round(game.mission.marker.x)}, Z ${Math.round(game.mission.marker.z)} (${Math.round(Math.hypot(game.mission.marker.x - p.x, game.mission.marker.z - p.z))} м)`;
      else r.textContent = 'Активных маршрутов нет.';
    }
  };
  sync();
  setUpdate(sync);
  el.querySelector('[data-act="bigmap"]').addEventListener('click', () => {
    phone.close();
    if (!game.hud.bigMapOpen) game.hud.toggleBigMap(game);
  });
};

// ---------------------------------------------------------------- Камера
IMPL.camera = ({ phone, game, el, toast }) => {
  el.innerHTML = `
    <div class="cam-wrap">
      <div class="cam-view">
        <div class="cam-grid"></div>
        <img class="cam-thumb" alt="">
        <span class="cam-badge">● REC 4K · ${esc(game.world.districtAt(game.player.position.x, game.player.position.z))}</span>
      </div>
      <div class="cam-bar">
        <button class="cam-mode" type="button" data-act="photos">Фото</button>
        <button class="cam-shutter" type="button" data-act="shoot" aria-label="Снять"></button>
        <button class="cam-mode" type="button" data-act="home">Закрыть</button>
      </div>
    </div>`;
  el.querySelector('[data-act="shoot"]').addEventListener('click', () => {
    phone.pendingCapture = true;
    toast('Щёлк! Кадр сохраняется…');
  });
  el.querySelector('[data-act="home"]').addEventListener('click', () => phone.showHome());
  el.querySelector('[data-act="photos"]').addEventListener('click', () => phone.openApp('photos'));
};

// ---------------------------------------------------------------- Фото
IMPL.photos = ({ phone, game, el, rerender }) => {
  const list = phone.photos;
  el.innerHTML = `
    ${head('Фото', list.length ? `${list.length} шт.` : '')}
    <div class="ph-pane">
      ${list.length ? `<div class="ph-photos">${list.slice().reverse().map((p, i) => `<button class="ph-photo" data-i="${list.length - 1 - i}"><img src="${p.data}" alt=""><span>${esc(p.district || 'Кадр')}</span></button>`).join('')}</div>` : '<div class="ph-empty"><b>Нет снимков</b><span>Открой «Камеру» и нажми на кнопку затвора — кадр из игры появится здесь.</span></div>'}
    </div>
    <div class="ph-viewer hidden"><img alt=""><button class="ph-back" type="button" data-close>‹</button></div>`;
  el.querySelectorAll('.ph-photo').forEach((b) => b.addEventListener('click', () => {
    const v = el.querySelector('.ph-viewer');
    v.querySelector('img').src = list[Number(b.dataset.i)].data;
    v.classList.remove('hidden');
  }));
  const v = el.querySelector('.ph-viewer');
  if (v) v.querySelector('[data-close]').addEventListener('click', () => v.classList.add('hidden'));
  const btn = el.querySelector('[data-back]');
  if (btn) btn.addEventListener('click', () => { phone.showHome(); });
};

// ---------------------------------------------------------------- Календарь
IMPL.calendar = ({ game, el, setUpdate }) => {
  el.innerHTML = `
    ${head('Календарь')}
    <div class="ph-pane">
      <div class="cal-hero"><span>СЕГОДНЯ</span><b class="js-time">00:00</b><small>Пукичево · игровой день</small></div>
      <div class="ph-list">
        <div class="ph-row"><b>Заданий выполнено</b><span class="js-missions">0</span></div>
        <div class="ph-row"><b>Заказов такси</b><span class="js-taxi">0</span></div>
        <div class="ph-row"><b>Доставок курьером</b><span class="js-courier">0</span></div>
        <div class="ph-row"><b>Взяток передано</b><span class="js-bribes">0</span></div>
        <div class="ph-row"><b>Убийств</b><span class="js-kills">0</span></div>
      </div>
      <div class="ph-note">Событие дня: ночная смена такси оплачивается повышенно. Свободные заказы — в «Телефоне».</div>
    </div>`;
  const sync = () => {
    const st = game.jobs ? game.jobs.stats : { taxiDone: 0, courierDone: 0, bribes: 0 };
    const t = el.querySelector('.js-time'); if (t) t.textContent = `${String(Math.floor(game.world.state.clock * 24)).padStart(2, '0')}:${String(Math.floor((game.world.state.clock * 24 % 1) * 60)).padStart(2, '0')}`;
    const m = el.querySelector('.js-missions'); if (m) m.textContent = String(game.missionsDone);
    const a = el.querySelector('.js-taxi'); if (a) a.textContent = String(st.taxiDone);
    const b = el.querySelector('.js-courier'); if (b) b.textContent = String(st.courierDone);
    const c = el.querySelector('.js-bribes'); if (c) c.textContent = String(st.bribes);
    const k = el.querySelector('.js-kills'); if (k) k.textContent = String(game.kills);
  };
  sync();
  setUpdate(sync);
};

// ---------------------------------------------------------------- Часы
IMPL.clock = ({ phone, el, setUpdate }) => {
  el.innerHTML = `
    ${head('Часы')}
    <div class="ph-pane">
      <div class="clk-hero"><b class="js-clock">00:00</b><span class="js-date">ПУКИЧЕВО</span></div>
      <div class="clk-sw"><b class="js-sw">00:00.0</b>
        <div class="clk-btns">
          <button class="ph-btn" data-act="sw">Старт</button>
          <button class="ph-btn ghost" data-act="reset">Сброс</button>
        </div>
      </div>
    </div>`;
  const fmtSw = (t) => { const m = Math.floor(t / 60), s = t % 60; return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`; };
  const drawSw = () => { const b = el.querySelector('.js-sw'); if (b) b.textContent = fmtSw(phone.stopwatch.t); };
  el.querySelector('[data-act="sw"]').addEventListener('click', (e) => {
    phone.stopwatch.running = !phone.stopwatch.running;
    e.target.textContent = phone.stopwatch.running ? 'Пауза' : 'Старт';
  });
  el.querySelector('[data-act="reset"]').addEventListener('click', () => { phone.stopwatch.running = false; phone.stopwatch.t = 0; drawSw(); const b = el.querySelector('[data-act="sw"]'); if (b) b.textContent = 'Старт'; });
  setUpdate((dt) => {
    const c = el.querySelector('.js-clock');
    if (c) c.textContent = el.closest('.ph-app') ? document.querySelector('.ph-time')?.textContent || '00:00' : '';
    if (phone.stopwatch.running) { phone.stopwatch.t += dt; drawSw(); }
  });
};

// ---------------------------------------------------------------- Погода
IMPL.weather = ({ phone, game, el, toast, rerender, setUpdate }) => {
  const draw = () => {
    const jobs = game.jobs;
    const w = jobs.weatherDef();
    el.innerHTML = `
      ${head('Погода')}
      <div class="ph-pane">
        <div class="wth-hero">
          <div><b>${w.temp}°</b><span>${w.name} · Пукичево</span></div>
          <div class="wth-ico">${w.icon}</div>
        </div>
        <div class="ph-note">${w.desc} Ветер ${w.wind}. Осадки: нет.</div>
        <div class="ph-note">Погода в NEON COAST 5 всегда ясная: дождь, туман, гроза и снег полностью отключены.</div>
      </div>`;
  };
  draw();
};

// ---------------------------------------------------------------- Заметки
IMPL.notes = ({ el, toast }) => {
  const key = 'gta6_notes_v1';
  let val = '';
  try { val = localStorage.getItem(key) || ''; } catch (e) { /* blocked */ }
  el.innerHTML = `
    ${head('Заметки')}
    <div class="ph-pane">
      <textarea class="ph-notes" placeholder="Пиши здесь: планы, адреса причалов, долги…">${esc(val)}</textarea>
      <div class="ph-note js-save">Сохраняется автоматически в браузере.</div>
    </div>`;
  const ta = el.querySelector('.ph-notes');
  let timer = 0;
  ta.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try { localStorage.setItem(key, ta.value); } catch (e) { /* blocked */ }
      const s = el.querySelector('.js-save'); if (s) s.textContent = 'Сохранено · ' + new Date().toLocaleTimeString('ru-RU');
    }, 250);
  });
};

// ---------------------------------------------------------------- Калькулятор
IMPL.calculator = ({ el }) => {
  let cur = '0', prev = null, op = null, fresh = true;
  const keys = ['C', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
  el.innerHTML = `
    ${head('Калькулятор')}
    <div class="ph-pane calc">
      <div class="calc-disp js-disp">0</div>
      <div class="calc-grid">${keys.map((k) => `<button class="calc-k ${'÷×−+='.includes(k) ? 'op' : ''} ${'C±%'.includes(k) ? 'fn' : ''}" data-k="${k}">${k}</button>`).join('')}</div>
    </div>`;
  const disp = el.querySelector('.js-disp');
  const show = () => { disp.textContent = cur.length > 12 ? Number(cur).toPrecision(8) : cur; };
  const calc = (a, b, o) => o === '+' ? a + b : o === '−' ? a - b : o === '×' ? a * b : o === '÷' ? (b === 0 ? NaN : a / b) : b;
  el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    if (k === 'C') { cur = '0'; prev = null; op = null; fresh = true; }
    else if (k === '±') { if (cur !== '0') cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur; }
    else if (k === '%') { cur = String(Number(cur) / 100); }
    else if (k === '⌫') { cur = cur.length > 1 ? cur.slice(0, -1) : '0'; }
    else if ('÷×−+'.includes(k)) { if (op && !fresh) { cur = String(+calc(Number(prev), Number(cur), op).toPrecision(12)); } prev = cur; op = k; fresh = true; }
    else if (k === '=') { if (op) { const r = calc(Number(prev), Number(cur), op); cur = Number.isFinite(r) ? String(+r.toPrecision(12)) : 'Ошибка'; op = null; prev = null; fresh = true; } }
    else if (k === '.') { if (fresh) { cur = '0.'; fresh = false; } else if (!cur.includes('.')) cur += '.'; }
    else { if (fresh) { cur = k; fresh = false; } else cur = cur === '0' ? k : cur + k; }
    show();
  }));
};

// ---------------------------------------------------------------- Настройки
IMPL.settings = ({ game, el, toast }) => {
  el.innerHTML = `
    ${head('Настройки')}
    <div class="ph-pane">
      <div class="set-row"><span>Качество графики</span>
        <select class="js-q">
          <option value="low">Низкое</option><option value="medium">Среднее</option><option value="high">Высокое</option><option value="ultra">Ультра</option>
        </select>
      </div>
      <div class="set-row"><span>Время суток</span><input class="js-tod" type="range" min="0" max="100" value="${Math.round(game.todValue * 100)}"></div>
      <div class="set-row"><span>Громкость</span><input class="js-vol" type="range" min="0" max="100" value="${Math.round(game.audio.volume * 100)}"></div>
      <div class="set-row"><span>Вид</span><button class="ph-btn sm js-v" type="button">${game.firstPerson ? 'От первого' : 'От третьего'}</button></div>
      <div class="ph-note">Настройки применяются сразу и сохраняются в сохранении игры.</div>
    </div>`;
  const q = el.querySelector('.js-q'); q.value = game.quality;
  q.addEventListener('change', () => { game.setQuality(q.value); toast('Качество: ' + q.options[q.selectedIndex].text); });
  el.querySelector('.js-tod').addEventListener('input', (e) => game.setTod(Number(e.target.value) / 100));
  el.querySelector('.js-vol').addEventListener('input', (e) => game.audio.setVolume(Number(e.target.value) / 100));
  el.querySelector('.js-v').addEventListener('click', (e) => {
    game.toggleFirstPerson();
    e.target.textContent = game.player.group.visible ? 'От третьего' : 'От первого';
  });
};

// ---------------------------------------------------------------- Кошелёк
IMPL.wallet = ({ game, el, toast, setUpdate }) => {
  el.innerHTML = `
    ${head('Кошелёк')}
    <div class="ph-pane">
      <div class="wal-cards">
        <div class="wal-card cash"><span>НАЛИЧНЫЕ</span><b class="js-cash">TC 0</b></div>
        <div class="wal-card bank"><span>СЧЁТ В БАНКЕ</span><b class="js-bank">TC 0</b></div>
      </div>
      <div class="wal-grid">
        <button class="ph-btn" data-act="dep500">Внести TC 500</button>
        <button class="ph-btn" data-act="depAll">Внести всё</button>
        <button class="ph-btn ghost" data-act="wd500">Снять TC 500</button>
        <button class="ph-btn ghost" data-act="wdAll">Снять всё</button>
      </div>
      <div class="ph-note">Деньги в банке в безопасности: их не отберут при аресте. Пополняй счёт с наличных.</div>
    </div>`;
  const sync = () => {
    const c = el.querySelector('.js-cash'); if (c) c.textContent = fmt(game.cash);
    const b = el.querySelector('.js-bank'); if (b) b.textContent = fmt(game.jobs.bank);
  };
  sync();
  setUpdate(sync);
  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'dep500') game.jobs.deposit(Math.min(500, game.cash));
    else if (a === 'depAll') game.jobs.deposit(game.cash);
    else if (a === 'wd500') game.jobs.withdraw(Math.min(500, game.jobs.bank));
    else if (a === 'wdAll') game.jobs.withdraw(game.jobs.bank);
    sync();
  }));
};

// ---------------------------------------------------------------- Тюрьма
IMPL.prison = ({ game, el, toast, rerender }) => {
  const p = game.prison;
  el.innerHTML = `${head('ЧЁРНЫЙ ДЕЛЬФИНЧИК', p.inside ? `срок ${Math.ceil(p.timeLeft)} с` : 'на свободе')}
    <div class="ph-pane">
      <p style="font-size:12px;color:#ff8f8f">${p.inside ? 'Ты здесь «опущенный». Сокамерники не дружелюбны — давай отпор в драке (E), но не убивай.' : 'При 1 звезде нажми X, чтобы сдаться полиции и попасть сюда.'}</p>
      <div class="ph-list">${ESCAPE_PLANS.map(plan => `<button class="ph-tile" data-plan="${plan.id}" style="width:100%;text-align:left;margin-bottom:6px;opacity:${p.knownPlans.has(plan.id) ? 0.35 : 1}"><b>${plan.id + 1}. ${plan.name}</b><small>${p.knownPlans.has(plan.id) ? 'ОХРАНА ЗНАЕТ — НЕ РАБОТАЕТ' : 'Нужно: ' + plan.need + ' · ' + plan.action}</small></button>`).join('')}</div>
      <div class="ph-note">Проваленный план охрана запоминает — повторить его нельзя. За каждую попытку +30 сек к сроку и избиение.</div>
    </div>`;
  el.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => {
    if (!p.inside) { toast('Ты не в тюрьме'); return; }
    if (p.startPlan(Number(b.dataset.plan))) { toast('План запущен — жми E, чтобы продолжать'); rerender(); }
    else toast('Охрана знает этот план');
  });
};

// ---------------------------------------------------------------- Сюжет
IMPL.story = ({ game, el, toast, rerender }) => {
  const s = game.story;
  const chapters = [
    'ГЛАВА 1 · ПРИЕЗД — подойди к Центральному банку',
    'ГЛАВА 2 · ПЕРВЫЙ ЗАКАЗ — съезди в точку',
    'ГЛАВА 3 · БАНК — ограбь ЦЕНТРАЛЬНЫЙ БАНК',
    'ГЛАВА 4 · ПОГОНЯ — продержись 75 секунд',
    'ГЛАВА 5 · СТАВКА НА СЕБЯ — выиграй гонку',
    'ГЛАВА 6 · ФОРТ-ПУК — съезди на базу и вернись домой',
  ];
  el.innerHTML = `${head('СЮЖЕТ · ТАФФ-БРАТАН', s.done ? 'ПРОЙДЕН' : `Глава ${s.chapter + 1}/6`)}
    <div class="ph-pane">
      <div class="ph-list">${chapters.map((c, i) => `<div class="ph-msg" style="opacity:${i <= s.chapter ? 1 : 0.4}"><div class="ph-msg-head"><i class="av" style="background:${i < s.chapter ? '#58f2a0' : i === s.chapter ? '#ffd15c' : '#555'}">${i + 1}</i><b>${c.split(' — ')[0]}</b></div><p>${c.split(' — ')[1] || ''}</p></div>`).join('')}</div>
      ${s.done ? '<div class="ph-note">Легенда Neon Coast. Все главы пройдены.</div>' : `<button class="ph-btn" id="story-start">▶ ${s.active ? 'Продолжить сюжет' : 'Начать сюжет с главы ' + (s.chapter + 1)}</button>`}
      <button class="ph-btn ghost" id="story-wp">📍 Показать цель на карте</button>
    </div>`;
  const btn = el.querySelector('#story-start');
  if (btn) btn.onclick = () => { if (!s.active) s.start(); toast('Сюжет активен — цель на карте и в HUD'); rerender(); };
  el.querySelector('#story-wp').onclick = () => {
    if (game.waypoint) toast('Цель уже на карте и в компасе');
    else toast('Открой сюжет заново или дождись следующей главы');
  };
};

// ---------------------------------------------------------------- Гонки
IMPL.races = ({ game, el, toast, rerender }) => {
  const x = game.extra;
  el.innerHTML = `${head('ГОНКИ · ТОТАЛИЗАТОР')}
    <div class="ph-pane">
      <div class="shop-top"><span>Баланс: <b>${fmt(game.cash)} TC</b></span><span>Ставка: <b>${x.bet ? '№' + x.bet + ' · ' + fmt(x.betAmount) + ' TC' : 'нет'}</b></span></div>
      <div class="ph-list">
        ${[1, 2, 3].map(n => `<button class="ph-tile" data-bet="${n}" style="width:100%;text-align:left;margin-bottom:8px"><i style="font-style:normal;color:${['#ff4a4a','#4a8aff','#f2c12a'][n-1]}">🏎</i><b>ГОНЩИК №${n}</b><small>Поставить 500 TC · выигрыш x2</small></button>`).join('')}
      </div>
      <button class="ph-btn" id="race-go">🏁 Начать гонку (E у трассы)</button>
      <button class="ph-btn ghost" id="race-wp">📍 Показать трассу на карте</button>
      <button class="ph-btn ghost" id="market-wp">💱 Чёрный рынок · продать машину за 3000 TC</button>
      <button class="ph-btn ghost" id="house-wp">🏠 Личный дом · сохраниться</button>
      <div class="ph-note">Трасса на севере от центра. Гонщики едут по овалу, у машин есть нитро. Ставка возвращается вдвое, если финишируешь первым.</div>
    </div>`;
  el.querySelectorAll('[data-bet]').forEach(b => b.addEventListener('click', () => {
    if (x.placeBet(b.dataset.bet, 500)) rerender(); else toast('Не хватает TC');
  }));
  el.querySelector('#race-go').onclick = () => { if (x.startRace()) rerender(); else toast('Подойди к трассе'); };
  const wp = (p, name) => { game.waypoint = p; toast(name + ': метка на карте'); };
  el.querySelector('#race-wp').onclick = () => wp({ x: 45, z: -315 }, 'Гоночная трасса');
  el.querySelector('#market-wp').onclick = () => wp({ x: 0, z: 720 }, 'Чёрный рынок');
  el.querySelector('#house-wp').onclick = () => wp({ x: 90, z: 180 }, 'Личный дом');
};

// ---------------------------------------------------------------- БУБЁРОЧКА
IMPL.buber = ({ game, el, toast, rerender }) => {
  const items = [
    { id: 'vodka', name: 'Водка «Пукинская»', price: 140, desc: 'Согревает. +10 HP, храбрость на 20 сек' },
    { id: 'samogon', name: 'Самогонка Валеры', price: 260, desc: 'Крепкая. +20 HP, +скорость на 25 сек' },
    { id: 'treat', name: 'Вкусняшка для Шурика', price: 80, desc: 'Настроение таксы ↑, она бежит быстрее' },
    { id: 'ball', name: 'Мячик для таксы', price: 60, desc: 'Шурик играет и радуется' },
    { id: 'prank', name: 'Прикол: «Жираф в машине»', price: 120, desc: 'Смех и лёгкий флекс' },
  ];
  el.innerHTML = `${head('БУБЁРОЧКА', 'Валера · подсобка')}
    <div class="ph-pane">
      <div class="shop-top"><span>Наличные: <b>${fmt(game.cash)} TC</b></span><span>Настроение Шурика: <b>${game.dogMood || 50}</b></span></div>
      <div class="ph-list">${items.map(i => `<div class="shop-item"><div><b>${i.name}</b><span>${i.desc}</span></div><button class="ph-btn sm" data-buber="${i.id}">TC ${i.price}</button></div>`).join('')}</div>
      <div class="ph-note">«Заходи в подсобку, тут у меня и водка, и самогонка, и вкусняшки для пёсика» — Валера</div>
    </div>`;
  el.querySelectorAll('[data-buber]').forEach(b => b.addEventListener('click', () => {
    const it = items.find(x => x.id === b.dataset.buber);
    if (game.cash < it.price) { toast('Не хватает TC'); return; }
    game.cash -= it.price; game.updateStats?.();
    if (it.id === 'vodka') { game.player.health = Math.min(game.player.maxHealth || 100, game.player.health + 10); game.drugBoost = Math.max(game.drugBoost || 0, 20); }
    if (it.id === 'samogon') { game.player.health = Math.min(game.player.maxHealth || 100, game.player.health + 20); game.drugBoost = Math.max(game.drugBoost || 0, 25); }
    if (it.id === 'treat') { game.dogMood = Math.min(100, (game.dogMood || 50) + 35); toast('Шурик доволен!'); }
    if (it.id === 'ball') { game.dogMood = Math.min(100, (game.dogMood || 50) + 20); game.danceTimer = 8; toast('Шурик играет с мячиком!'); }
    if (it.id === 'prank') { game.hud.notify('ПРИКОЛ: жираф в машине! Все ржут'); }
    rerender();
  }));
};

// ---------------------------------------------------------------- Магазин (App Store)
IMPL.shop = ({ game, el, toast, rerender, setUpdate }) => {
  el.innerHTML = `
    ${head('Магазин', 'доставка 0 с')}
    <div class="ph-pane">
      <div class="shop-top"><span>Наличные: <b class="js-cash"></b></span><span>Банк: <b class="js-bank"></b></span></div>
      <div class="ph-list">
        <div class="shop-item"><div><b>🔫 Боеприпасы</b><span>Полный запас патронов для всех стволов</span></div><button class="ph-btn sm" data-buy="ammo">TC 150</button></div>
        <div class="shop-item"><div><b>🛡 Бронежилет</b><span>+100 к броне</span></div><button class="ph-btn sm" data-buy="armor">TC 250</button></div>
        <div class="shop-item"><div><b>💊 Аптечка</b><span>Здоровье до 100</span></div><button class="ph-btn sm" data-buy="med">TC 80</button></div>
        <div class="shop-item"><div><b>🚔 Взятка полиции</b><span class="js-bribe"></span></div><button class="ph-btn sm" data-buy="bribe">Взятка</button></div>
        <div class="shop-item"><div><b>🎯 Снайперская винтовка</b><span>Дальний бой · 190 урона</span></div><button class="ph-btn sm" data-buy="sniper">TC 2400</button></div>
        <div class="shop-item"><div><b>💣 РПГ</b><span>Граната · броня · танки</span></div><button class="ph-btn sm" data-buy="rpg">TC 4800</button></div>
        <div class="shop-item"><div><b>🔥 Миниган</b><span>150 патронов · очень высокий темп</span></div><button class="ph-btn sm" data-buy="minigun">TC 6500</button></div>
      </div>
      <div class="ph-note">Оплата наличными при получении. Товар не возвращается.</div>
    </div>`;
  const sync = () => {
    const c = el.querySelector('.js-cash'); if (c) c.textContent = fmt(game.cash);
    const b = el.querySelector('.js-bank'); if (b) b.textContent = fmt(game.jobs.bank);
    const s = el.querySelector('.js-bribe'); if (s) s.textContent = game.wanted > 0 ? `Сбросить ${game.wanted}★ за ${fmt(game.jobs.bribeCost())}` : 'Розыск чист';
  };
  sync();
  setUpdate(sync);
  el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.buy;
    if (k === 'ammo') game.jobs.buyAmmo();
    else if (k === 'armor') game.jobs.buyArmor();
    else if (k === 'med') game.jobs.buyMedkit();
    else if (k === 'bribe') game.jobs.bribe();
    else if (['sniper', 'rpg', 'minigun'].includes(k)) {
      const prices = { sniper: 2400, rpg: 4800, minigun: 6500 };
      if (game.ownedWeapons.has(k)) { toast('Оружие уже куплено'); return; }
      if (game.cash < prices[k]) { toast('Не хватает TC'); return; }
      game.cash -= prices[k];
      game.ownedWeapons.add(k);
      game.updateStats?.();
      game.saveGame?.();
      toast('Оружие куплено — доступно в колесе и хотбаре');
    }
    sync();
  }));
};

// ---------------------------------------------------------------- Напоминания
IMPL.reminders = ({ el }) => {
  const key = 'gta6_todos_v1';
  let todos = [
    { t: 'Забрать посылку в Ляпиково', done: false },
    { t: 'Проверить причалы Пупкино', done: false },
    { t: 'Купить броню в магазине', done: false },
  ];
  try { const s = JSON.parse(localStorage.getItem(key) || 'null'); if (Array.isArray(s)) todos = s; } catch (e) { /* blocked */ }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(todos)); } catch (e) { /* blocked */ } };
  const draw = () => {
    el.innerHTML = `
      ${head('Напоминания', `${todos.filter((x) => !x.done).length} активных`)}
      <div class="ph-pane">
        <div class="rem-add"><input class="js-new" type="text" placeholder="Новое напоминание…" maxlength="80"><button class="ph-btn sm" data-act="add">+</button></div>
        <div class="ph-list">${todos.map((t, i) => `<button class="rem-item ${t.done ? 'done' : ''}" data-i="${i}"><i class="rem-check">${t.done ? '✓' : ''}</i><span>${esc(t.t)}</span><button class="rem-del" data-del="${i}" type="button">✕</button></button>`).join('')}</div>
      </div>`;
    el.querySelector('[data-act="add"]').addEventListener('click', () => {
      const inp = el.querySelector('.js-new');
      const v = inp.value.trim();
      if (!v) return;
      todos.push({ t: v, done: false }); save(); draw();
    });
    el.querySelector('.js-new').addEventListener('keydown', (e) => { if (e.key === 'Enter') el.querySelector('[data-act="add"]').click(); });
    el.querySelectorAll('.rem-item').forEach((b) => b.addEventListener('click', (e) => {
      if (e.target.closest('[data-del]')) return;
      const i = Number(b.dataset.i); todos[i].done = !todos[i].done; save(); draw();
    }));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); todos.splice(Number(b.dataset.del), 1); save(); draw();
    }));
  };
  draw();
};

// ---------------------------------------------------------------- Здоровье
IMPL.health = ({ game, el, setUpdate }) => {
  el.innerHTML = `
    ${head('Здоровье')}
    <div class="ph-pane">
      <div class="hlth-top">
        <div class="hlth-ring"><b class="js-hp">100</b><span>HP</span></div>
        <div class="hlth-info"><b class="js-name"></b><span class="js-status"></span><small class="js-wanted"></small></div>
      </div>
      <div class="ph-list">
        <div class="ph-row"><b>Броня</b><span class="js-ar">0</span></div>
        <div class="ph-row"><b>Оружие</b><span class="js-w">пистолет</span></div>
        <div class="ph-row"><b>Патроны</b><span class="js-ammo">0</span></div>
        <div class="ph-row"><b>Убийства</b><span class="js-kills">0</span></div>
      </div>
      <button class="ph-btn" data-act="heal">💊 Аптечка за TC 80</button>
    </div>`;
  const sync = () => {
    const p = game.player;
    const hp = el.querySelector('.js-hp'); if (hp) hp.textContent = String(Math.round(p.health));
    const ar = el.querySelector('.js-ar'); if (ar) ar.textContent = String(Math.round(p.armor)) + ' / 100';
    const n = el.querySelector('.js-name'); if (n) n.textContent = game.charDef ? game.charDef.name : '';
    const s = el.querySelector('.js-status'); if (s) s.textContent = p.health > 70 ? 'Отличное состояние' : p.health > 35 ? 'Есть ранения' : 'Критическое состояние — нужна аптечка';
    const w = el.querySelector('.js-wanted'); if (w) w.textContent = game.wanted > 0 ? `Розыск: ${game.wanted}★` : 'Розыск: чист';
    const wp = el.querySelector('.js-w'); if (wp) wp.textContent = p.weapon;
    const am = el.querySelector('.js-ammo'); if (am) am.textContent = `${p.ammo} / ${p.reserve}`;
    const k = el.querySelector('.js-kills'); if (k) k.textContent = String(game.kills);
  };
  sync();
  setUpdate(sync);
  el.querySelector('[data-act="heal"]').addEventListener('click', () => { game.jobs.buyMedkit(); sync(); });
};

// ---------------------------------------------------------------- Контакты
IMPL.contacts = ({ phone, game, el, toast }) => {
  const list = [
    { name: 'Шурик', role: 'Такса · верный напарник', c: '#ffb347', act: () => { game.jobs.callDog(); phone.close(); }, btn: 'Позвать' },
    { name: 'Диспетчер такси', role: 'Таксопарк №1', c: '#f2c12a', act: () => { if (game.jobs.startTaxi()) phone.close(); }, btn: 'Вызвать такси' },
    { name: 'Курьер Ляпиково', role: 'Доставка посылок', c: '#4aa3ff', act: () => { if (game.jobs.startCourier()) phone.close(); }, btn: 'Взять заказ' },
    { name: 'Доктор Валера', role: 'Аптечка · TC 80', c: '#58f2a0', act: () => { game.jobs.buyMedkit(); }, btn: 'Аптечка' },
    { name: 'Банкир Аркадий', role: 'Пукичево Кредит', c: '#b06ade', act: () => { phone.openApp('wallet'); }, btn: 'Кошелёк' },
    { name: 'Полиция', role: 'Решить вопрос · взятка', c: '#b8322a', act: () => { game.jobs.bribe(); }, btn: 'Взятка' },
  ];
  el.innerHTML = `${head('Контакты')}<div class="ph-list">${list.map((c, i) => `
    <div class="ph-contact"><i class="av" style="background:${c.c}">${c.name[0]}</i><div><b>${c.name}</b><span>${c.role}</span></div><button class="ph-btn sm" data-i="${i}">${c.btn}</button></div>`).join('')}</div>`;
  el.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => list[Number(b.dataset.i)].act()));
};

// ---------------------------------------------------------------- Файлы
IMPL.files = ({ game, el, toast, rerender }) => {
  const raw = (() => { try { return localStorage.getItem('gta6_save_v1'); } catch (e) { return null; } })();
  const kb = raw ? (raw.length / 1024).toFixed(1) : '0';
  el.innerHTML = `
    ${head('Файлы')}
    <div class="ph-pane">
      <div class="ph-list">
        <div class="ph-row"><b>📄 сохранение.json</b><span>${kb} КБ</span></div>
        <div class="ph-row"><b>🖼 photos/</b><span>${game.photos ? game.photos.length : 0} кадров</span></div>
        <div class="ph-row"><b>💾 Наличные</b><span>${fmt(game.cash)}</span></div>
        <div class="ph-row"><b>🏦 Банк</b><span>${fmt(game.jobs.bank)}</span></div>
      </div>
      <button class="ph-btn" data-act="save">💾 Сохранить игру</button>
      <button class="ph-btn ghost" data-act="del">🗑 Стереть сохранение</button>
      <div class="ph-note">Сохранение хранится в localStorage: деньги, банк, персонаж, время суток, качество, статистика.</div>
    </div>`;
  el.querySelector('[data-act="save"]').addEventListener('click', () => { game.saveGame(); toast('Игра сохранена'); rerender(); });
  el.querySelector('[data-act="del"]').addEventListener('click', () => {
    try { localStorage.removeItem('gta6_save_v1'); } catch (e) { /* blocked */ }
    toast('Сохранение стёрто'); rerender();
  });
};

// ---------------------------------------------------------------- Локатор
IMPL.findmy = ({ game, el, toast, setUpdate, back }) => {
  el.innerHTML = `
    ${head('Локатор')}
    <div class="ph-pane">
      <div class="fm-map"><div class="fm-radar"></div><div class="fm-dot you">ТЫ</div><div class="fm-dot dog">Ш</div><div class="fm-dot plane">✈</div></div>
      <div class="ph-list">
        <div class="ph-row"><b>🐕 Шурик</b><span class="js-dog">—</span></div>
        <div class="ph-row"><b>✈ Самолёт</b><span class="js-plane">—</span></div>
        <div class="ph-row"><b>🛡 Танк</b><span class="js-tank">—</span></div>
        <div class="ph-row"><b>🚕 Такси-заказ</b><span class="js-taxi">—</span></div>
      </div>
      <button class="ph-btn" data-act="dog">Позвать Шурика</button>
    </div>`;
  const dist = (o) => o ? Math.round(Math.hypot(o.x - game.player.position.x, o.z - game.player.position.z)) + ' м' : 'нет';
  const sync = () => {
    const d = el.querySelector('.js-dog'); if (d) d.textContent = game.dog ? dist(game.dog.group.position) : 'нет';
    const pl = el.querySelector('.js-plane'); if (pl) pl.textContent = game.plane ? dist(game.plane.group.position) : 'нет';
    const t = el.querySelector('.js-tank'); if (t) t.textContent = game.tank ? dist(game.tank.group.position) : 'вызывается при 6★';
    const tx = el.querySelector('.js-taxi'); if (tx) tx.textContent = game.jobs.job && game.jobs.job.type === 'taxi' && game.jobs.job.car ? dist(game.jobs.job.car.group.position) : 'нет';
  };
  sync();
  setUpdate(sync);
  el.querySelector('[data-act="dog"]').addEventListener('click', () => { game.jobs.callDog(); toast('Шурик бежит к тебе'); });
};

// ---------------------------------------------------------------- Подкасты
IMPL.podcasts = ({ phone, game, el, toast }) => {
  const eps = [
    { t: 'Как открыть такси в Пукичево', d: '12 мин', n: 'Выпуск про подработку: вызови такси из «Телефона».' },
    { t: 'Космодром Пупкино', d: '18 мин', n: 'Как ракета «Пупкин-1» летает на Марс и обратно.' },
    { t: 'Ляпики Ляпиково', d: '9 мин', n: 'Кто такие люди-ляпики и почему у них вместо голов ляпики.' },
    { t: 'Ночная смена на Неон-Коусте', d: '24 мин', n: 'Как не попасться копам и когда платят больше.' },
  ];
  el.innerHTML = `${head('Подкасты')}<div class="ph-list">${eps.map((e, i) => `
    <div class="ph-msg"><div class="ph-msg-head"><i class="av" style="background:#8a4cff">▶</i><b>${e.t}</b><span>${e.d}</span></div><p>${e.n}</p>
    <button class="ph-btn sm" data-ep="${i}">${phone.musicOn ? 'Играет…' : 'Слушать'}</button></div>`).join('')}</div>`;
  el.querySelectorAll('[data-ep]').forEach((b) => b.addEventListener('click', () => {
    phone.musicOn = true;
    game.audio.startRadio?.(phone.musicTrack || 0);
    toast('Подкаст запущен: ' + eps[Number(b.dataset.ep)].t);
    el.querySelectorAll('[data-ep]').forEach((x) => { x.textContent = 'Слушать'; });
    b.textContent = 'Играет…';
  }));
};

// ---------------------------------------------------------------- Диктофон
IMPL.voicememos = ({ phone, game, el, toast, setUpdate }) => {
  const memos = [];
  el.innerHTML = `
    ${head('Диктофон')}
    <div class="ph-pane">
      <div class="vm-hero"><span class="vm-dot"></span><b class="js-t">00:00</b><small class="js-st">Нажми, чтобы записать</small></div>
      <button class="ph-btn" data-act="rec">⏺ Начать запись</button>
      <div class="ph-list js-list"></div>
    </div>`;
  const fmtT = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const sync = () => {
    const t = el.querySelector('.js-t'); if (t) t.textContent = fmtT(phone.voiceTimer);
  };
  const list = el.querySelector('.js-list');
  const drawList = () => {
    list.innerHTML = memos.map((m, i) => `<div class="ph-row"><b>🎙 Запись ${i + 1}</b><span>${m.dur} · ${m.district}</span></div>`).join('') || '<div class="ph-note">Записей пока нет.</div>';
  };
  drawList();
  const btn = el.querySelector('[data-act="rec"]');
  btn.addEventListener('click', () => {
    if (phone.voiceRec) {
      phone.voiceRec = false;
      const dur = fmtT(phone.voiceTimer);
      if (phone.voiceTimer > 0.3) memos.unshift({ dur, district: game.world.districtAt(game.player.position.x, game.player.position.z) });
      phone.voiceTimer = 0;
      btn.textContent = '⏺ Начать запись';
      el.querySelector('.js-st').textContent = 'Запись остановлена';
      drawList(); sync();
    } else {
      phone.voiceRec = true; phone.voiceTimer = 0;
      btn.textContent = '⏹ Остановить';
      el.querySelector('.js-st').textContent = 'Идёт запись…';
    }
  });
  setUpdate((dt) => {
    if (phone.voiceRec) { phone.voiceTimer += dt; sync(); }
  });
};

// ---------------------------------------------------------------- FaceTime
IMPL.facetime = ({ phone, game, el, toast, setUpdate }) => {
  const people = [['Шурик', '#ffb347', '🐕'], ['Диспетчер такси', '#f2c12a', '🚕'], ['Лудма Алба', '#b06ade', '⚡']];
  el.innerHTML = `
    ${head('FaceTime')}
    <div class="ph-pane js-pane">
      <div class="ph-note">Видеозвонки жителям Пукичево. Выбери абонента:</div>
      <div class="ph-list">${people.map((p, i) => `<button class="ph-contact as-btn" data-i="${i}"><i class="av" style="background:${p[1]}">${p[2]}</i><div><b>${p[0]}</b><span>FaceTime</span></div><span class="ph-btn sm">Вызов</span></button>`).join('')}</div>
      <div class="ft-call hidden"></div>
    </div>`;
  const callEl = el.querySelector('.ft-call');
  el.querySelectorAll('.as-btn').forEach((b) => b.addEventListener('click', () => {
    phone.callTarget = people[Number(b.dataset.i)][0];
    phone.callTimer = 2.6;
    el.querySelector('.js-pane').classList.add('hidden');
    callEl.classList.remove('hidden');
    callEl.innerHTML = `<div class="ft-av">${people[Number(b.dataset.i)][2]}</div><b>${phone.callTarget}</b><span class="js-cs">Вызов…</span><button class="ph-btn ghost" data-act="end">Завершить</button>`;
    callEl.querySelector('[data-act="end"]').addEventListener('click', () => {
      phone.callTimer = 0; phone.callTarget = null;
      callEl.classList.add('hidden');
      el.querySelector('.js-pane').classList.remove('hidden');
    });
  }));
  setUpdate((dt) => {
    if (!phone.callTarget) return;
    phone.callTimer -= dt;
    const s = callEl.querySelector('.js-cs');
    if (!s) return;
    if (phone.callTimer > 0) s.textContent = 'Вызов…';
    else if (phone.callTimer > -4) s.textContent = phone.callTarget === 'Шурик' ? 'Шурик радостно гавкает в трубку!' : 'Абонент недоступен. Попробуйте позже.';
    else { phone.callTarget = null; callEl.classList.add('hidden'); el.querySelector('.js-pane').classList.remove('hidden'); }
  });
};

// ---------------------------------------------------------------- ИИ-ЛАБ
IMPL.ai = ({ game, el, toast, setUpdate }) => {
  const sp = game.special;
  const ai = sp && sp.ai;
  if (!sp || !ai) {
    el.innerHTML = `${head('ИИ-ЛАБ')}<div class="ph-pane"><div class="ph-note">Лаборатория недоступна.</div></div>`;
    return;
  }
  const LV = ['v0.0 · идея', 'v0.1', 'v0.2', 'v0.3 · ИИ-помощник', 'v0.4', 'v1.0 · первый ИИ', 'v1.6', 'v2.0', 'v3.0', 'v5.0', 'v10.0 · AGI'];
  let cached = null;
  const draw = () => {
    cached = null;
    if (!ai.founded) {
      el.innerHTML = `
        ${head('ИИ-ЛАБ', 'стартап')}
        <div class="ph-pane">
          <div class="map-card"><span>МАРС · КОЛОНИЯ «ПУПКИНО-1»</span><b>ИИ-КОМПАНИЯ</b><small>Стартап можно основать сразу — Илон Маск только помогает</small></div>
          <div class="ph-list">
            <div class="ph-row"><b>Илон Маск</b><span>${ai.metElon ? 'знакомы ✓' : 'не знакомы (необязательно)'}</span></div>
            <div class="ph-row"><b>Наличные</b><span class="js-cash">${fmt(game.cash)}</span></div>
          </div>
          <div class="ph-note">Основывайте «ПУПКИН ИНТЕЛЛЕКТ» прямо сейчас: модель обучается сама с первой секунды, а инженеры и GPU-кластеры ускоряют рост от v0.1 до AGI v10.0.</div>
          <button class="ph-btn" data-act="found">🚀 Основать «ПУПКИН ИНТЕЛЛЕКТ»</button>
        </div>`;
      const fb = el.querySelector('[data-act="found"]');
      if (fb) fb.addEventListener('click', () => {
        sp.aiFound();
        if (ai.founded) { toast('Компания основана!'); draw(); }
      });
      setUpdate(() => {
        const c = el.querySelector('.js-cash');
        if (c) c.textContent = fmt(game.cash);
      });
      return;
    }
    el.innerHTML = `
      ${head('ИИ-ЛАБ', esc(ai.name))}
      <div class="ph-pane">
        <div class="map-card"><span class="js-lvtop">МОДЕЛЬ · УРОВЕНЬ 0 / 10</span><b class="js-model"></b><small class="js-prog"></small></div>
        <div class="ph-list">
          <div class="ph-row"><b>🧠 Исследования</b><span class="js-res">—</span></div>
          <div class="ph-row"><b>⚡ Скорость НИОКР</b><span class="js-rate">—</span></div>
          <div class="ph-row"><b>👷 Инженеры</b><span class="js-eng">0</span></div>
          <div class="ph-row"><b>🖥 GPU-кластеры</b><span class="js-cl">0</span></div>
          <div class="ph-row"><b>💰 Прибыль компании</b><span class="js-money">TC 0</span></div>
          <div class="ph-row"><b>🏦 Наличные</b><span class="js-cash">TC 0</span></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr;gap:.4em;">
          <button class="ph-btn" data-act="hire">👷 Нанять инженера · <span class="js-hire"></span></button>
          <button class="ph-btn" data-act="cluster">🖥 Купить GPU-кластер · <span class="js-cluster"></span></button>
          <button class="ph-btn ghost" data-act="withdraw">💸 Вывести прибыль · <span class="js-wd"></span></button>
          <button class="ph-btn ghost" data-act="test">🧪 Протестировать модель</button>
        </div>
        <div class="ph-note js-status"></div>
      </div>`;
    cached = {};
    const keys = ['lvtop', 'model', 'prog', 'res', 'rate', 'eng', 'cl', 'money', 'cash', 'hire', 'cluster', 'wd', 'status'];
    for (const k of keys) cached[k] = el.querySelector('.js-' + k);
    const sync = () => {
      if (!cached || !el.contains(cached.model)) return;
      const lv = ai.level;
      const need = aiNeed(lv);
      const rate = aiResearchRate(ai);
      const rateInc = aiIncomeRate(ai);
      const pct = lv >= 10 ? 100 : Math.min(100, Math.floor((ai.research / need) * 100));
      cached.lvtop.textContent = `МОДЕЛЬ · УРОВЕНЬ ${lv} / 10 · ${ai.agi ? 'AGI' : ai.created ? 'СВОЙ ИИ' : 'ОБУЧЕНИЕ'}`;
      cached.model.textContent = LV[lv] || 'v10.0';
      cached.prog.textContent = lv >= 10 ? 'AGI создан — модель обучает сама себя' : `Прогресс: ${Math.floor(ai.research)} / ${need} (${pct}%)`;
      cached.res.textContent = lv >= 10 ? 'максимум' : `${Math.floor(ai.research)} / ${need}`;
      cached.rate.textContent = `+${rate.toFixed(2)} / с`;
      cached.eng.textContent = String(ai.engineers);
      cached.cl.textContent = String(ai.clusters);
      cached.money.textContent = fmt(ai.money);
      cached.cash.textContent = fmt(game.cash);
      cached.hire.textContent = fmt(aiHireCost(ai.engineers));
      cached.cluster.textContent = fmt(aiClusterCost(ai.clusters));
      cached.wd.textContent = fmt(Math.floor(ai.money));
      cached.wd.parentElement.disabled = ai.money < 1;
      let st;
      if (lv >= 10) st = '🏆 AGI СОЗДАН! Модель v10.0 работает сама на себя: выводите дивиденды и тратьте на что угодно.';
      else if (lv >= 5) st = `🔥 Собственный ИИ создан! До AGI осталось ${10 - lv} ур. Прибыль растёт: TC ${rateInc.toFixed(2)}/с.`;
      else if (lv >= 3) st = 'ИИ-помощник v0.3 ускоряет исследования на 25%. Нанимайте инженеров и покупайте кластеры.';
      else st = `Компания работает. Модель обучается сама: +${rate.toFixed(2)} исследовательских единиц в секунду. Инженеры ускоряют НИОКР, кластеры множат скорость.`;
      cached.status.textContent = st;
    };
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'hire') sp.aiHire();
      else if (a === 'cluster') sp.aiCluster();
      else if (a === 'withdraw') sp.aiWithdraw();
      else if (a === 'test') sp.aiTestLine();
      sync();
    }));
    sync();
    setUpdate(sync);
  };
  draw();
};

// ---------------------------------------------------------------- Такси
IMPL.taxi = ({ phone, game, el, toast, setUpdate }) => {
  const dests = game.jobs.taxiDestList ? game.jobs.taxiDestList() : [];
  const onMars = !!(game.special && game.special.onMars);
  el.innerHTML = `
    ${head('Такси', 'Жёлтая молния')}
    <div class="ph-pane">
      <div class="map-card"><span>БЫСТРАЯ ПОЕЗДКА</span><b>Такси «Жёлтая молния»</b><small>Минимум TC 50, дальше TC 0.60 за метр. Оплата наличными при заказе.</small></div>
      ${onMars ? '<div class="ph-note">На Марсе такси не работает — колония маленькая, а ракета бесплатная. Возвращайтесь на Землю ракетой.</div>' : `
      <div class="ph-list">
        ${dests.map((d) => `<div class="shop-item"><div><b>${esc(d.name)}</b><span>${esc(d.desc)} · <span class="js-dist" data-d="${d.id}"></span></span></div><button class="ph-btn sm" data-go="${d.id}">Ехать · <span class="js-fare" data-f="${d.id}"></span></button></div>`).join('')}
      </div>
      <div class="ph-note">Машина домчит мгновенно: деньги списываются, вы выходите в точке назначения. Если вы в транспорте — он останется припаркованным.</div>`}
      <button class="ph-btn ghost" data-act="shift">🚕 Взять смену таксиста (подработка)</button>
    </div>`;
  const sync = () => {
    const p = game.player.position;
    for (const d of dests) {
      const f = el.querySelector(`[data-f="${d.id}"]`);
      const di = el.querySelector(`[data-d="${d.id}"]`);
      if (f) f.textContent = fmt(game.jobs.taxiFare(d));
      if (di) di.textContent = `${Math.round(Math.hypot(d.x - p.x, d.z - p.z))} м`;
    }
  };
  sync();
  setUpdate(sync);
  el.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
    if (game.jobs.fastTravel(b.dataset.go)) phone.close();
    else sync();
  }));
  const sh = el.querySelector('[data-act="shift"]');
  if (sh) sh.addEventListener('click', () => { if (game.jobs.startTaxi()) phone.close(); else toast('Сначала заверши текущий заказ'); });
};

// ---------------------------------------------------------------- Xadimgram (ХадымГрам)
const TG_CONTACTS = {
  zhenya: { name: 'ЖЕНЯ', av: 'Ж', color: '#c0392b', status: 'враг · МАРС', badge: 1, verified: true, hello: 'Ты опять здесь? На Марсе тебя никто не звал. Я тут ракеты строю, а ты пешком по Пукичево.',
    replies: ['Слышал, ты банк грабил? Я уже в курсе, gng.', 'Прилетай на Марс — разберёмся, кто здесь главный.', 'Ладно, пока. Спутник видит тебя.', 'Опять за своё? Жду тебя у Илона.'] },
  leonid: { name: 'ЛЕОНИД', av: 'Л', color: '#d8a22a', status: 'ишак · у Илона Маска', badge: 2, verified: false, hello: 'Олё… ты здесь. Ты мне 100 рублей должен с того дня, как мы колёса меняли. Отдай, а?',
    replies: ['Да ты что забыл? Сто рублей, не сто долларов!', 'Я у Илона на базе, работаю. Не подводи.', 'Ну чего ты тянем? 100 TC — и мы квиты.', 'Ладно-ладно, я подожду ещё чуток.'] },
  lyapik: { name: 'ЛЯПИК', av: 'Л', color: '#8a4fd0', status: 'наркоимперия · онлайн', badge: 3, verified: true, hello: 'Здаров, брат. Тебе чего надо? Пиши, что надо — я цену скажу. Оплата криптой, доставка фургоном, всё как у людей.',
    replies: ['У меня есть мет, кока, дурь и таблетки. Сколько грамм?', 'Цену назвал — переводи крипту, фургон уже в пути.', 'Работа для тебя есть: варить мет в пустыне. 20 минут — и билет в пустыню твой.', 'Курьер на связи. Как заложат — кину скрин карты с меткой.'] },
  valera: { name: 'ВАЛЕРА', av: 'В', color: '#4a9f6a', status: 'БУБЁРОЧКА · подсобка', badge: 0, verified: false, hello: 'Заходи в БУБЁРОЧКУ! В подсобке у меня водка, самогонка, вкусняшки для таксы. Мячики есть.',
    replies: ['Самогонка сегодня крепкая — не гони.', 'Шурику мячик положил, забирай.', 'Давай так: сначала вкусняшка, потом водка.', 'БУБЁРОЧКА работает до ночи.'] },
};

const TG_STORIES = [
  { name: 'Женя', av: 'Ж', color: '#c0392b', text: 'Марс близко. Ракета ждёт.' },
  { name: 'Ляпик', av: 'Л', color: '#8a4fd0', text: 'Новая партия уже в фургоне.' },
  { name: 'Валера', av: 'В', color: '#4a9f6a', text: 'Самогонка + вкусняшка = кайф.' },
  { name: 'Леонид', av: 'Л', color: '#d8a22a', text: '100 TC. Напомнил.' },
];

const TG_CHANNELS = [
  { id: 'news', name: 'ПУКИЧЕВО · LIVE', subs: '128K', text: 'В городе снова видели танк у банка. Полиция просит не парковаться рядом.', replies: ['Сводка: пробки на Мегамосту, оцепление у Центрального банка.', 'Очевидцы: над городом снова летает боинг. Говорят, его можно сбить.', 'Курс TC стабилен. Крипта — вверх.'] },
  { id: 'mars', name: 'МАРС-ЭКСПРЕСС', subs: '54K', text: 'Колонизация Пупкино-1 идёт по плану. Илон просит не шуметь.', replies: ['Ракета на Земле ждёт в Пупкино. Билет — в аэропорту.', 'Женя объявлен угрозой колонии. Награда — уважение.', 'Спутник видит всё. Даже твой дрифт на такси.'] },
];

IMPL.telegram = ({ phone, game, el, toast, rerender }) => {
  if (!game.tg) game.tg = { active: null, msgs: {}, quote: null, tab: 'chats', chan: null, story: null, seen: {} };
  const tg = game.tg;
  const ensure = (id) => { if (!tg.msgs[id]) tg.msgs[id] = [{ from: 'them', text: TG_CONTACTS[id].hello }]; return tg.msgs[id]; };
  const send = (id, text) => {
    const m = ensure(id);
    m.push({ from: 'me', text });
    const c = TG_CONTACTS[id];
    let reply = c.replies[Math.floor(Math.random() * c.replies.length)];
    if (id === 'lyapik' && /(мет|Meta|метамфетамин|нарк|дурь|кок|таблет|1|2|3|грамм)/i.test(text)) {
      tg.quote = { text, price: /2|дв|два/i.test(text) ? 900 : 450 };
      reply = `За ${text} надо ${fmt(tg.quote.price)} TC. Жду перевод на крипту — тогда фургон выедет.`;
    }
    setTimeout(() => {
      m.push({ from: 'them', text: reply });
      if (rerender) rerender();
    }, 500);
    if (rerender) rerender();
  };

  // ---- Сторис
  if (tg.story) {
    const s = TG_STORIES.find((x) => x.name === tg.story);
    el.innerHTML = `${head('Xadimgram', 'сторис')}
      <div class="xg-story-view" style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:radial-gradient(circle at 50% 30%, #2a1758, #090b18 75%);border-radius:14px;padding:16px;text-align:center">
        <div class="xg-ring" style="width:72px;height:72px;border-radius:50%;padding:3px;background:conic-gradient(#ff4fd8,#6fe9ff,#ffd15c,#ff4fd8)">
          <div style="width:100%;height:100%;border-radius:50%;background:${s ? s.color : '#333'};display:flex;align-items:center;justify-content:center;font-weight:900;font-size:28px;color:#fff">${s ? s.av : '?'}</div>
        </div>
        <b style="letter-spacing:2px;font-size:13px">${s ? esc(s.name) : ''}</b>
        <div style="font-size:13px;line-height:1.5;color:#dfeeff;max-width:230px">${s ? esc(s.text) : ''}</div>
        <button class="ph-btn ghost" id="xg-story-close" style="margin-top:6px">Закрыть</button>
      </div>`;
    el.querySelector('#xg-story-close').onclick = () => { tg.story = null; rerender(); };
    return;
  }

  // ---- Чат / канал
  if (tg.active) {
    const id = tg.active, c = TG_CONTACTS[id], msgs = ensure(id);
    tg.seen[id] = (tg.seen[id] || 0) + msgs.length;
    const bubble = (m) => `<div style="max-width:86%;margin:5px 0;padding:8px 11px;border-radius:14px;font-size:12px;line-height:1.45;${m.from === 'me'
      ? 'align-self:flex-end;background:linear-gradient(135deg,#2b7bd6,#5b3fd6);color:#fff;border-bottom-right-radius:4px'
      : 'align-self:flex-start;background:rgba(28,36,56,.95);color:#eaf4ff;border-bottom-left-radius:4px;border:1px solid rgba(120,200,255,.12)'}">${esc(m.text)}</div>`;
    el.innerHTML = `${head(`<span style="display:inline-flex;align-items:center;gap:7px"><i style="width:24px;height:24px;border-radius:50%;background:${c.color};display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-weight:800;font-size:12px;color:#fff">${c.av}</i>${esc(c.name)}${c.verified ? '<span style="color:#6fe9ff;font-size:11px">✓</span>' : ''}</span>`, esc(c.status))}
      <div class="ph-pane" style="display:flex;flex-direction:column;gap:6px;background:linear-gradient(180deg,rgba(12,16,34,.9),rgba(8,10,24,.95));border-radius:14px;padding:10px">
        <div id="tg-thread" style="flex:1;min-height:180px;max-height:270px;overflow:auto;display:flex;flex-direction:column">${msgs.map(bubble).join('')}</div>
        ${tg.quote && id === 'lyapik' ? `<button class="ph-btn" id="tg-pay">Перевести ${fmt(tg.quote.price)} TC криптой дилеру</button>` : ''}
        ${id === 'leonid' ? `<button class="ph-btn" id="tg-pay-debt">Вернуть долг 100 TC</button>` : ''}
        ${id === 'lyapik' ? `<button class="ph-btn" id="tg-work">Взять работу: варка мета (20 мин)</button>` : ''}
        ${id === 'zhenya' ? `<button class="ph-btn ghost" id="tg-mars">Отправиться на Марс</button>` : ''}
        <form id="tg-form" style="display:flex;gap:6px;margin-top:auto">
          <input id="tg-input" placeholder="Сообщение…" style="flex:1;background:rgba(255,255,255,.08);border:1px solid rgba(120,210,255,.3);color:#fff;padding:8px 10px;border-radius:10px;font-family:inherit;font-size:12px">
          <button class="ph-btn" type="submit" style="padding:8px 13px">➤</button>
        </form>
        <button class="ph-btn ghost" id="tg-back">← Чаты</button>
      </div>`;
    el.querySelector('#tg-back').onclick = () => { tg.active = null; rerender(); };
    el.querySelector('#tg-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = el.querySelector('#tg-input');
      const t = inp.value.trim();
      if (t) send(id, t);
      inp.value = '';
    };
    const thread = el.querySelector('#tg-thread');
    if (thread) thread.scrollTop = thread.scrollHeight;
    const pay = el.querySelector('#tg-pay');
    if (pay) pay.onclick = () => {
      const price = tg.quote.price;
      if (game.cash < price) { toast('Не хватает TC на крипту'); return; }
      game.cash -= price; game.updateStats?.();
      const res = game.dealer.orderStash(tg.quote.text, price);
      tg.quote = null;
      msgs.push({ from: 'them', text: `Крипта пришла. Фургон «НЕ DRUGS» выехал, закладка будет здесь. Скрин карты с меткой: ${res.ok ? 'смотри точку на карте и компас' : res.msg}` });
      if (res.ok) { phone.close(); game.hud.notify('Закладка в пути — метка на карте и компасе'); }
      rerender();
    };
    const debt = el.querySelector('#tg-pay-debt');
    if (debt) debt.onclick = () => {
      if (game.cash < 100) { toast('Нет 100 TC'); return; }
      game.cash -= 100; game.updateStats?.();
      msgs.push({ from: 'them', text: 'Принял! Ты не ишак, ты нормальный человек. Я у Илона теперь спокоен.' });
      rerender();
    };
    const work = el.querySelector('#tg-work');
    if (work) work.onclick = () => {
      if (game.desert.start()) { msgs.push({ from: 'them', text: 'Работа твоя. Лети на аэродром, билет 300 TC. Дальше по инструкции — перезванивай, когда приедешь.' }); rerender(); }
    };
    const mars = el.querySelector('#tg-mars');
    if (mars) mars.onclick = () => {
      phone.close();
      if (game.special && game.special.onMars) {
        const z = game.special.zhenya;
        if (z && !z.dead) {
          game.waypoint = { x: z.position.x, z: z.position.z };
          game.hud.notify(game.charId === 'ludma' ? 'Марс: Женя — твой союзник, он ждёт у купола «Пупкино-1»' : 'Марс: Женя у купола «Пупкино-1» — метка на карте и компасе');
        } else {
          game.hud.notify('Марс: Женя уже уничтожен — цель выполнена');
        }
      } else {
        const rk = (game.special && game.special.rocketEarth) || { x: -706, z: 604 };
        game.waypoint = { x: rk.x, z: rk.z };
        game.hud.notify('Марс: лети в Пупкино к ракете «Пупкино-1» — метка на карте и компасе');
      }
    };
    return;
  }

  // ---- Канал
  if (tg.chan) {
    const ch = TG_CHANNELS.find((x) => x.id === tg.chan) || TG_CHANNELS[0];
    if (!tg.msgs['ch_' + ch.id]) tg.msgs['ch_' + ch.id] = [{ from: 'them', text: ch.text }];
    const msgs = tg.msgs['ch_' + ch.id];
    el.innerHTML = `${head(`<span style="display:inline-flex;align-items:center;gap:7px"><i style="width:24px;height:24px;border-radius:7px;background:linear-gradient(135deg,#ff4fd8,#6fe9ff);display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:12px;color:#080a16">X</i>${esc(ch.name)}</span>`, esc(ch.subs + ' подписчиков'))}
      <div class="ph-pane" style="display:flex;flex-direction:column;gap:8px">
        <div id="xg-chan-feed" style="flex:1;min-height:170px;max-height:250px;overflow:auto;display:flex;flex-direction:column;gap:8px">
          ${msgs.map((m) => `<div style="padding:10px 12px;border-radius:14px;background:linear-gradient(180deg,rgba(26,32,58,.96),rgba(14,18,38,.96));border:1px solid rgba(125,240,255,.14);font-size:12px;line-height:1.5;color:#eaf4ff">${esc(m.text)}<div style="margin-top:6px;font-size:9px;letter-spacing:1.4px;color:#7df0ff">XADIMGRAM · ${ch.subs}</div></div>`).join('')}
        </div>
        <button class="ph-btn" id="xg-chan-next">Запросить сводку</button>
        <button class="ph-btn ghost" id="tg-back">← Назад</button>
      </div>`;
    el.querySelector('#tg-back').onclick = () => { tg.chan = null; rerender(); };
    el.querySelector('#xg-chan-next').onclick = () => {
      msgs.push({ from: 'them', text: ch.replies[Math.floor(Math.random() * ch.replies.length)] });
      rerender();
    };
    const feed = el.querySelector('#xg-chan-feed');
    if (feed) feed.scrollTop = feed.scrollHeight;
    return;
  }

  // ---- Настройки
  if (tg.tab === 'settings') {
    el.innerHTML = `${head('Xadimgram', 'настройки')}
      <div class="ph-pane">
        <div class="ph-tile" style="margin-bottom:8px"><b>ХадымГрам v5.0</b><small>Мессенджер нового поколения. Сквозное шифрование, сторис, каналы, крипто-переводы.</small></div>
        <div class="ph-tile" style="margin-bottom:8px"><b>Аккаунт</b><small>@${esc(game.charId || 'player')} · Пукичево, Neon Coast 5</small></div>
        <button class="ph-btn ghost" id="xg-clear" style="margin-bottom:8px">Очистить историю чатов</button>
        <button class="ph-btn ghost" id="xg-tab-back">← Назад к чатам</button>
      </div>`;
    el.querySelector('#xg-clear').onclick = () => {
      game.tg.msgs = {};
      game.tg.quote = null;
      toast('История Xadimgram очищена');
      rerender();
    };
    el.querySelector('#xg-tab-back').onclick = () => { tg.tab = 'chats'; rerender(); };
    return;
  }

  // ---- Каналы
  if (tg.tab === 'channels') {
    el.innerHTML = `${head('Xadimgram', 'каналы')}
      <div class="ph-list">
        ${TG_CHANNELS.map((ch) => `
          <button class="ph-tile" data-chan="${ch.id}" style="width:100%;text-align:left;margin-bottom:8px;border:1px solid rgba(125,240,255,.16)">
            <i style="width:40px;height:40px;border-radius:10px;background:linear-gradient(135deg,#ff4fd8,#6fe9ff);display:inline-flex;align-items:center;justify-content:center;color:#080a16;font-style:normal;font-weight:900;font-size:17px;margin-right:10px;vertical-align:middle">X</i>
            <b style="letter-spacing:1px">${esc(ch.name)}</b>
            <small style="display:block;margin-left:50px;color:#7fa9c9">${esc(ch.subs)} подписчиков · ${esc(ch.text.slice(0, 42))}…</small>
          </button>`).join('')}
        <div class="ph-note">Каналы обновляются в реальном времени. Сводка — по кнопке внутри канала.</div>
      </div>`;
    el.querySelectorAll('[data-chan]').forEach((b) => b.addEventListener('click', () => { tg.chan = b.dataset.chan; rerender(); }));
    return;
  }

  // ---- Главный экран: сторис + чаты + вкладки
  const totalUnread = Object.values(TG_CONTACTS).reduce((s, c) => s + (c.badge || 0), 0);
  el.innerHTML = `${head(`<span style="display:inline-flex;align-items:center;gap:8px"><i style="width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#6fe9ff,#ff4fd8);display:inline-flex;align-items:center;justify-content:center;font-style:normal;font-weight:900;font-size:14px;color:#080a16">X</i>Xadimgram</span>`, `${totalUnread} новых`)}
    <div class="ph-pane" style="gap:8px">
      <div style="display:flex;gap:10px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none">
        ${TG_STORIES.map((s) => `
          <button data-story="${esc(s.name)}" style="flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:3px;background:none;border:0;padding:0;cursor:pointer;font-family:inherit;color:#dfeeff;width:54px">
            <span style="width:48px;height:48px;border-radius:50%;padding:2.5px;background:conic-gradient(#ff4fd8,#6fe9ff,#ffd15c,#ff4fd8);display:block">
              <span style="width:100%;height:100%;border-radius:50%;background:${s.color};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;color:#fff;box-sizing:border-box">${s.av}</span>
            </span>
            <small style="font-size:9px;letter-spacing:.4px;color:#b9d2e6">${esc(s.name)}</small>
          </button>`).join('')}
      </div>
      <div style="display:flex;gap:6px">
        <button class="ph-btn sm" data-xgtab="chats" style="flex:1;${tg.tab === 'chats' ? '' : 'opacity:.55'}">Чаты</button>
        <button class="ph-btn sm" data-xgtab="channels" style="flex:1;${tg.tab === 'channels' ? '' : 'opacity:.55'}">Каналы</button>
        <button class="ph-btn sm" data-xgtab="settings" style="flex:1;${tg.tab === 'settings' ? '' : 'opacity:.55'}">Ещё</button>
      </div>
      <div class="ph-list" style="flex:1;overflow:auto">
        ${Object.entries(TG_CONTACTS).map(([id, c]) => `
          <button class="ph-tile" data-chat="${id}" style="width:100%;text-align:left;margin-bottom:7px;display:flex;align-items:center;gap:10px;border:1px solid ${(c.badge && !tg.seen[id]) ? 'rgba(111,233,255,.4)' : 'rgba(255,255,255,.06)'}">
            <i style="flex:0 0 40px;width:40px;height:40px;border-radius:50%;background:${c.color};display:inline-flex;align-items:center;justify-content:center;color:#fff;font-style:normal;font-weight:800;font-size:16px;box-shadow:0 0 12px -2px ${c.color}">${c.av}</i>
            <span style="flex:1;min-width:0">
              <b style="display:flex;align-items:center;gap:4px;font-size:12.5px;letter-spacing:.6px">${esc(c.name)}${c.verified ? '<span style="color:#6fe9ff;font-size:10px">✓</span>' : ''}</b>
              <small style="display:block;color:#7fa9c9;font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.status)}</small>
            </span>
            ${c.badge && !tg.seen[id] ? `<span style="min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:linear-gradient(135deg,#6fe9ff,#ff4fd8);color:#060814;font-weight:900;font-size:10px;display:inline-flex;align-items:center;justify-content:center">${c.badge}</span>` : ''}
          </button>`).join('')}
      </div>
      <div class="ph-note" style="font-size:10px;color:#7fa9c9">Чат с дилером: напиши, что надо — получишь цену, переведи крипту, фургон привезёт закладку и кинет скрин карты с меткой.</div>
    </div>`;
  el.querySelectorAll('[data-chat]').forEach((b) => b.addEventListener('click', () => { tg.active = b.dataset.chat; tg.tab = 'chats'; ensure(tg.active); rerender(); }));
  el.querySelectorAll('[data-story]').forEach((b) => b.addEventListener('click', () => { tg.story = b.dataset.story; rerender(); }));
  el.querySelectorAll('[data-xgtab]').forEach((b) => b.addEventListener('click', () => { tg.tab = b.dataset.xgtab; rerender(); }));
};

// ---------------------------------------------------------------- Доставка авто
IMPL.cardelivery = ({ phone, game, el, toast, setUpdate }) => {
  el.innerHTML = `${head('ДОСТАВКА АВТО', 'перегон · наличные')}
    <div class="ph-pane">
      <div class="shop-top"><span>Наличные: <b class="js-cash"></b></span><span>Перегонов: <b class="js-done"></b></span></div>
      <div class="ph-list">
        <div class="ph-msg">
          <div class="ph-msg-head"><i class="av" style="background:#2a6ad8">А</i><b>Автопарк «Косуля Моторс»</b><span>сейчас</span></div>
          <p>Нужно перегнать тачку с точки выдачи к заказчику. Машину ищи у маркера, садись за руль и вези. Оплата сразу наличными, таймер на перегон — 70–110 секунд.</p>
          <button class="ph-btn" data-act="start">🚗 Взять заказ на перегон</button>
        </div>
      </div>
      <div class="ph-note js-status"></div>
    </div>`;
  const sync = () => {
    const c = el.querySelector('.js-cash'); if (c) c.textContent = fmt(game.cash);
    const d = el.querySelector('.js-done'); if (d) d.textContent = game.jobs.stats.carDeliveries || 0;
    const s = el.querySelector('.js-status');
    if (s) {
      const j = game.jobs.job;
      s.textContent = j && j.type === 'cardelivery'
        ? (j.stage === 'find' ? `Заказ активен: найдите авто у маркера (${Math.round(Math.hypot(j.marker.x - game.player.position.x, j.marker.z - game.player.position.z))} м)` : `Авто у вас — доставьте к маркеру! Осталось ${Math.ceil(j.time)} с`)
        : 'Активного заказа нет. Нажмите «Взять заказ».';
    }
  };
  sync();
  setUpdate(sync);
  el.querySelector('[data-act="start"]').addEventListener('click', () => {
    if (game.jobs.startCarDelivery()) phone.close();
    else { toast('Сначала заверши текущий заказ'); sync(); }
  });
};

// ---------------------------------------------------------------- Банда «Таксочки» и территории мафии
IMPL.gang = ({ game, el, toast, rerender, setUpdate }) => {
  el.innerHTML = `${head('БАНДА · ТАКСОЧКИ', 'территории')}
    <div class="ph-pane">
      <div class="shop-top"><span>Уважение: <b class="js-resp"></b></span><span>Побед в войнах: <b class="js-wars"></b></span></div>
      <div class="ph-list">
        <div class="shop-item"><div><b>🤝 Позвать подмогу</b><span class="js-backup">Двое пацанов «Таксочек» прикроют на 90 секунд</span></div><button class="ph-btn sm" data-act="backup">TC 300</button></div>
        <div class="shop-item"><div><b>📍 Штаб «Таксочек»</b><span>Поставить метку на карте</span></div><button class="ph-btn sm ghost" data-act="wp">Метка</button></div>
      </div>
      <div class="ph-list js-terr-list"></div>
      <div class="ph-note js-gnote"></div>
    </div>`;
  const drawTerr = () => {
    const list = el.querySelector('.js-terr-list');
    if (!list) return;
    const mafia = game.mafia;
    const listData = mafia ? mafia.territories : [
      { name: 'Пукичи', owner: 'pukichi', css: '#ff5a5a' },
      { name: 'Ляпичи', owner: 'lyapichi', css: '#5a9aff' },
      { name: 'Суфичи', owner: 'sufichi', css: '#ffb02a' },
      { name: 'Таксочки', owner: 'player', css: '#7dff9a' },
    ];
    list.innerHTML = listData.map((t) => {
      const mine = t.owner === 'player';
      const status = mine ? 'твоя территория' : `владеет банда «${t.name}»`;
      return `<div class="shop-item"><div><b>${t.name}</b><span>${status} · перебей охрану, чтобы захватить</span></div><span style="font-weight:900;color:${t.css || '#7dff9a'}">${mine ? '★' : '⚔'}</span></div>`;
    }).join('');
  };
  drawTerr();
  const sync = () => {
    const g = game.jobs.gang;
    const mafia = game.mafia;
    const r = el.querySelector('.js-resp'); if (r) r.textContent = mafia ? mafia.respect : g.respect;
    const w = el.querySelector('.js-wars'); if (w) w.textContent = mafia ? mafia.warsWon : g.warsWon;
    const b = el.querySelector('.js-backup');
    if (b) b.textContent = g.backupCd > 0 ? `Подмога через ${Math.ceil(g.backupCd)} с` : 'Двое пацанов «Таксочек» прикроют на 90 секунд';
    const n = el.querySelector('.js-gnote');
    if (n) {
      if (mafia && mafia.war) n.textContent = `⚔ ВОЙНА! «${mafia.war.attacker.name}» атакует «${mafia.war.target.name}» — осталось ${Math.ceil(mafia.war.timer)} с`;
      else {
        const mine = mafia ? mafia.territories.filter((t) => t.owner === 'player').length : 1;
        n.textContent = `Территорий под контролем: ${mine} из 4 · на связи: ${g.allies.length} · уважение растёт за заказы и войны`;
      }
    }
  };
  sync();
  setUpdate(sync);
  el.querySelector('[data-act="backup"]').addEventListener('click', () => { if (game.jobs.callBackup()) { toast('Таксочки выехали!'); } sync(); });
  el.querySelector('[data-act="wp"]').addEventListener('click', () => {
    const mafia = game.mafia;
    const t = mafia ? (mafia.territories.find((x) => x.owner === 'player') || mafia.territories[3]) : { x: 31, z: 301 };
    game.waypoint = { x: t.x, z: t.z };
    toast(`Штаб «Таксочек»: метка на карте (${t.name})`);
  });
};

// ---------------------------------------------------------------- Бизнесы и недвижимость
IMPL.biz = ({ game, el, toast, rerender, setUpdate }) => {
  el.innerHTML = `${head('БИЗНЕСЫ И НЕДВИЖИМОСТЬ', 'пассивный доход')}
    <div class="ph-pane">
      <div class="shop-top"><span>Наличные: <b class="js-cash"></b></span><span>Доход: <b class="js-inc"></b></span></div>
      <div class="ph-list js-list"></div>
      <div class="ph-note js-note"></div>
    </div>`;
  const draw = () => {
    const jobs = game.jobs;
    const list = el.querySelector('.js-list');
    list.innerHTML = jobs.businesses.map((b) => {
      const owned = !!jobs.bizOwned[b.id];
      return `<div class="shop-item"><div><b>${owned ? '✅ ' : ''}${b.name}</b><span>${b.desc} · +${fmt(b.income)} TC/мин</span></div>
        <button class="ph-btn sm ${owned ? 'ghost' : ''}" data-buy="${b.id}" ${owned ? 'disabled' : ''}>${owned ? 'Твой' : 'TC ' + fmt(b.price)}</button></div>`;
    }).join('');
    list.querySelectorAll('[data-buy]').forEach((btn) => btn.addEventListener('click', () => {
      if (jobs.buyBusiness(btn.dataset.buy)) draw(); else toast('Не хватает TC');
    }));
    sync();
  };
  const sync = () => {
    const jobs = game.jobs;
    const c = el.querySelector('.js-cash'); if (c) c.textContent = fmt(game.cash);
    const inc = jobs.bizIncomePerMin();
    const i = el.querySelector('.js-inc'); if (i) i.textContent = `+${fmt(inc)} TC/мин`;
    const n = el.querySelector('.js-note');
    if (n) n.textContent = inc > 0
      ? `Доход капает наличными каждые 60 секунд. До следующей выплаты: ${Math.max(0, Math.ceil(60 - jobs.bizTimer))} с. Всего заработано: ${fmt(jobs.bizTotal)} TC.`
      : 'Купи первый бизнес — и он начнёт приносить TC каждую минуту, даже пока ты катаешься.';
  };
  draw();
  setUpdate(sync);
};

// ---------------------------------------------------------------- HUD
IMPL.hud = ({ el }) => {
  el.innerHTML = `${head('HUD')}<div class="ph-pane"><div id="ph-hud-editor"></div></div>`;
  renderHudEditor(el.querySelector('#ph-hud-editor'));
};

export function renderApp(id, api) {
  const fn = IMPL[id];
  if (!fn) { api.el.innerHTML = `${head('Пусто')}<div class="ph-pane"><div class="ph-note">Приложение ещё в разработке.</div></div>`; return null; }
  return fn(api) || null;
}
