// characters.js — три игровых персонажа, их модели и особенности
import * as THREE from 'three';

const TAU = Math.PI * 2;

export const CHARACTERS = {
  alexey: {
    id: 'alexey',
    name: 'АЛЕКСЕЙ',
    role: 'Хозяин Пукичево',
    tag: 'Чёрная майка · белые штаны · бриллианты на зубах · очки · золотая цепь',
    desc: 'Основной герой. Стильный, наглый, с улыбкой на миллион. Обычный человек без суперсил — всё решает оружие, тачка и понты.',
    short: 'Стильный и наглый герой без суперсил — всё решают оружие, тачка и понты.',
    abilities: ['Стандартное управление', 'Все виды оружия 1–7', 'Бриллианты на зубах'],
    color: '#6fe9ff',
  },
  chop: {
    id: 'chop',
    name: 'ШУРИК',
    role: 'Крутая такса',
    tag: 'Очки в золотой оправе · золотая цепь · длинное тело',
    desc: 'Ты — Шурик, самая крутая такса района. Низкий центр тяжести, быстрые лапы, максимальный понт. Маленький, но злой.',
    short: 'Самая крутая такса района: низкий рост, быстрые лапы, всё оружие в лапах.',
    abilities: ['Очень низкий рост', 'Быстрый бег', 'Всё оружие в лапах'],
    color: '#ffb347',
  },
  ludma: {
    id: 'ludma',
    name: 'ЛУДМА АЛБА',
    role: 'Гроза района',
    tag: 'Орёт на всех · летает · бессмертный',
    desc: 'Психически нестабильное сверхсущество. Орёт так, что с неба бьёт гроза и все разбегаются. Одним ударом сносит всё.',
    short: 'Сверхсущество: летает, жжёт лазером, орёт грозой и сносит всё ударом.',
    abilities: [
      'C — полёт (Space вверх, Shift вниз)',
      'X — лазерное зрение из глаз',
      'Q — крик: гроза, урон и паника',
      'Z — сокрушительный удар (всех вокруг)',
      'E — чёрная дыра: засасывает и швыряет',
      'Бессмертие — урона нет',
    ],
    color: '#ff6ade',
  },
  badym: {
    id: 'badym',
    name: 'БАДЫМ',
    role: 'Самый богатый человек района',
    tag: 'Золотой костюм · часы за миллион · трость · очки · 150 HP',
    desc: 'Бадым — богатей и быстрейший делец Неон-Коуста. У него всё лучшее: костюм, тачка, скорость. 150 HP, рывок бизнес-класса и дождь из денег.',
    short: 'Богатей района со 150 HP: быстрый бег, рывок и дождь из денег.',
    abilities: [
      '150 HP — живучее обычных героев',
      'Быстрый бег и рывок (Shift)',
      'Q — дождь из денег: NPC дерутся за купюры',
      'Z — золотой удар тростью',
    ],
    color: '#ffd24a',
    maxHealth: 150,
  },
  bob: {
    id: 'bob',
    name: 'ПЁСИК БОБ',
    role: 'Легендарный пёс-гигант',
    tag: '5000 HP · золотая цепь · кепка · лучший танец района',
    desc: 'Пёсик Боб — самый крутой и живучий пёс на свете. 5000 HP, фирменный танец и превращение в ГИГАНТА на 15 секунд: шаг давит всех, лай разбрасывает машины и людей, топот взрывает всё вокруг.',
    short: 'Пёс-гигант с 5000 HP: фирменный танец и превращение в гиганта на 15 секунд.',
    abilities: [
      '5000 HP — настоящий танк',
      'T — улучшенный танец (брейк-данс)',
      'Q — ГИГАНТ на 15 секунд',
      'Во время гиганта: шаг давит, Z — лай (разброс + взрыв при падении), E — топот',
    ],
    color: '#c98a4a',
    maxHealth: 5000,
  },
};

export const CHARACTER_ORDER = ['alexey', 'chop', 'ludma', 'badym', 'bob'];

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.05, ...o });
const SKIN_A = M(0xd9a67c, { roughness: 0.62 });
const SKIN_DARK = M(0xbf8c62, { roughness: 0.68 });
const GOLD = M(0xf2c23e, { roughness: 0.34, metalness: 0.72, emissive: 0x3a2604, emissiveIntensity: 0.12 });
const GOLD_DARK = M(0xb8862a, { roughness: 0.4, metalness: 0.68 });
const DIAMOND = M(0xeafcff, { roughness: 0.18, metalness: 0.15, emissive: 0x7fd8ee, emissiveIntensity: 0.35 });
const GLASS = M(0x04060a, { roughness: 0.22, metalness: 0.35, emissive: 0x0a1a2a, emissiveIntensity: 0.25 });
const WHITE = M(0xf4f4ef, { roughness: 0.68 });
const SHOE = M(0xfafaf6, { roughness: 0.38 });
const RED = M(0xd8323c, { roughness: 0.45 });

function mesh(geo, mat, x = 0, y = 0, z = 0, parent = null) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}

function makeLimb(parent, x, y, colorMat, len = 0.56, radius = 0.088, handMat = null) {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  mesh(new THREE.CapsuleGeometry(radius, len, 5, 10), colorMat, 0, -(len / 2 + radius * 0.4), 0, g);
  if (handMat) mesh(new THREE.SphereGeometry(radius * 1.15, 9, 7), handMat, 0, -(len + radius * 0.8), 0.01, g);
  parent.add(g);
  return g;
}

function goldChain(parent, x, y, z, r, tilt, links = 6) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.x = tilt;
  const neck = mesh(new THREE.TorusGeometry(r, 0.018, 8, 26), GOLD, 0, 0, 0, g);
  neck.rotation.x = Math.PI / 2;
  for (let i = 0; i < links; i++) {
    const a = -0.75 + (i / (links - 1)) * 1.5;
    const lx = Math.sin(a) * r * 0.72;
    const ly = -0.02 - Math.abs(a) * 0.02 - (1 - Math.cos(a)) * r * 0.75;
    mesh(new THREE.TorusGeometry(0.02, 0.007, 6, 12), GOLD_DARK, lx, ly, r * 0.42 + Math.abs(Math.sin(a)) * 0.02, g);
  }
  parent.add(g);
  return g;
}

function clearLook(p) {
  if (!p._base) {
    p._base = {
      children: [...p.group.children],
      armL: p.armL, armR: p.armR, legL: p.legL, legR: p.legR,
      updateAnimation: p.updateAnimation.bind(p),
    };
  }
  if (p.look) {
    p.group.remove(p.look);
    p.look = null;
  }
  p._base.children.forEach((c) => { c.visible = true; });
  p.armL = p._base.armL; p.armR = p._base.armR;
  p.legL = p._base.legL; p.legR = p._base.legR;
  p.updateAnimation = p._base.updateAnimation;
  p.rig = 'human';
}

function hideBase(p) {
  p._base.children.forEach((c) => { c.visible = false; });
}

// ---------------------------------------------------------------- Алексей

function buildAlexey(p) {
  const root = new THREE.Group();
  root.name = 'look-alexey';
  const tank = M(0x0a0a0d, { roughness: 0.88, metalness: 0.02 });
  const tankShade = M(0x15151a, { roughness: 0.9 });
  const hair = M(0x16130f, { roughness: 0.55 });
  const mouthDark = M(0x240c10, { roughness: 0.8 });

  // торс в чёрной майке — рельефный
  mesh(new THREE.BoxGeometry(0.44, 0.5, 0.25), tank, 0, 1.2, 0, root);
  mesh(new THREE.BoxGeometry(0.34, 0.16, 0.265), tank, 0, 1.44, 0, root);
  // вырез майки: кожаная шея и ключицы
  mesh(new THREE.BoxGeometry(0.15, 0.12, 0.03), SKIN_A, 0, 1.44, 0.135, root);
  mesh(new THREE.SphereGeometry(0.07, 12, 8), SKIN_DARK, -0.05, 1.42, 0.12, root).scale.set(1.5, 0.35, 0.6);
  mesh(new THREE.SphereGeometry(0.07, 12, 8), SKIN_DARK, 0.05, 1.42, 0.12, root).scale.set(1.5, 0.35, 0.6);
  // пресс сквозь майку — тёмные линии
  mesh(new THREE.BoxGeometry(0.015, 0.3, 0.012), tankShade, 0, 1.13, 0.13, root);
  mesh(new THREE.BoxGeometry(0.28, 0.014, 0.012), tankShade, 0, 1.2, 0.13, root);
  mesh(new THREE.BoxGeometry(0.28, 0.014, 0.012), tankShade, 0, 1.1, 0.13, root);
  // плечи и шея
  mesh(new THREE.SphereGeometry(0.13, 14, 10), SKIN_A, 0, 1.45, 0, root).scale.set(2.15, 0.58, 1.15);
  mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.12, 10), SKIN_A, 0, 1.53, 0, root);

  // голова
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  mesh(new THREE.SphereGeometry(0.138, 18, 14), SKIN_A, 0, 0, 0, head).scale.set(0.94, 1.1, 0.98);
  mesh(new THREE.BoxGeometry(0.17, 0.09, 0.14), SKIN_A, 0, -0.075, 0.035, head);
  // уши
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.032, 8, 6), SKIN_DARK, sx * 0.132, 0.0, 0, head).scale.set(0.5, 1, 0.8);
  }
  // нос и брови
  mesh(new THREE.ConeGeometry(0.026, 0.07, 6), SKIN_DARK, 0, -0.005, 0.145, head).rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) {
    const brow = mesh(new THREE.BoxGeometry(0.07, 0.016, 0.022), hair, sx * 0.055, 0.062, 0.128, head);
    brow.rotation.z = -sx * 0.14;
  }
  // волосы: фейд с выбритыми висками и верхним хохолком
  mesh(new THREE.SphereGeometry(0.148, 18, 12), hair, 0, 0.04, -0.025, head).scale.set(0.98, 0.8, 1.0);
  mesh(new THREE.BoxGeometry(0.2, 0.05, 0.13), hair, 0, 0.13, 0.03, head).rotation.x = -0.12;
  mesh(new THREE.BoxGeometry(0.09, 0.055, 0.04), hair, 0, 0.145, 0.11, head).rotation.x = 0.25;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.02, 0.09, 0.12), M(0x2a231b, { roughness: 0.7 }), sx * 0.128, 0.03, -0.02, head);

  // очки в толстой золотой оправе
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.108, 0.082, 0.024), GOLD, sx * 0.062, 0.012, 0.136, head);
    mesh(new THREE.BoxGeometry(0.088, 0.062, 0.028), GLASS, sx * 0.062, 0.012, 0.138, head);
    mesh(new THREE.BoxGeometry(0.018, 0.026, 0.16), GOLD, sx * 0.138, 0.02, 0.06, head);
    // блик на стекле
    mesh(new THREE.BoxGeometry(0.024, 0.008, 0.03), M(0x9fe8ff, { emissive: 0x6fd6ff, emissiveIntensity: 0.8 }), sx * 0.062 - 0.018, 0.03, 0.141, head).rotation.z = 0.6;
  }
  mesh(new THREE.BoxGeometry(0.03, 0.018, 0.024), GOLD, 0, 0.026, 0.14, head);

  // ухмылка с бриллиантами
  const smile = mesh(new THREE.BoxGeometry(0.118, 0.034, 0.028), mouthDark, 0, -0.068, 0.126, head);
  smile.rotation.z = 0.04;
  mesh(new THREE.BoxGeometry(0.104, 0.012, 0.03), M(0xf6fbff, { roughness: 0.25 }), 0, -0.058, 0.132, head);
  for (let i = 0; i < 7; i++) {
    const d = mesh(new THREE.OctahedronGeometry(0.017, 0), DIAMOND, -0.042 + i * 0.014, -0.064, 0.146, head);
    d.scale.set(0.9, 1.35, 0.65);
    d.rotation.z = 0.2;
  }
  // серьга-бриллиант
  const earring = mesh(new THREE.OctahedronGeometry(0.02, 0), DIAMOND, 0.14, -0.055, 0.01, head);
  earring.scale.set(0.8, 1.3, 0.8);
  root.add(head);

  // золотая цепь в два ряда + крест с камнем
  goldChain(root, 0, 1.45, 0.02, 0.165, Math.PI / 2 - 0.5, 7);
  goldChain(root, 0, 1.41, 0.03, 0.125, Math.PI / 2 - 0.62, 5);
  const cross = new THREE.Group();
  cross.position.set(0, 1.27, 0.165);
  mesh(new THREE.BoxGeometry(0.045, 0.12, 0.026), GOLD, 0, 0, 0, cross);
  mesh(new THREE.BoxGeometry(0.105, 0.034, 0.026), GOLD, 0, 0.022, 0, cross);
  const gem = mesh(new THREE.OctahedronGeometry(0.022, 0), DIAMOND, 0, 0.022, 0.018, cross);
  gem.scale.set(1, 1, 0.5);
  root.add(cross);

  // руки — рельефные, голые, с золотыми часами
  const armL = makeLimb(root, -0.275, 1.4, SKIN_A, 0.42, 0.07, SKIN_A);
  const armR = makeLimb(root, 0.275, 1.4, SKIN_A, 0.42, 0.07, SKIN_A);
  // дельты сидят в локальных координатах руки (плечо = начало группы), а не в мировых
  mesh(new THREE.SphereGeometry(0.095, 12, 10), SKIN_A, 0, 0.02, 0, armL).scale.set(1, 1.05, 1.1);
  mesh(new THREE.SphereGeometry(0.095, 12, 10), SKIN_A, 0, 0.02, 0, armR).scale.set(1, 1.05, 1.1);
  // татуировка на левом плече
  const ink = mesh(new THREE.BoxGeometry(0.07, 0.11, 0.03), M(0x1c1b22, { roughness: 0.8 }), 0.0, -0.12, 0.065, armL);
  ink.rotation.z = 0.3;
  const ink2 = mesh(new THREE.BoxGeometry(0.045, 0.045, 0.03), M(0x1c1b22, { roughness: 0.8 }), 0.01, -0.2, 0.06, armL);
  ink2.rotation.z = Math.PI / 4;
  // часы
  const watch = new THREE.Group();
  watch.position.set(0, -0.43, 0);
  mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.045, 14), GOLD, 0, 0, 0, watch);
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14), GLASS, 0, 0, 0, watch);
  armR.add(watch);

  // белые штаны с золотым ремнём
  mesh(new THREE.BoxGeometry(0.4, 0.14, 0.26), WHITE, 0, 0.92, 0, root);
  mesh(new THREE.BoxGeometry(0.42, 0.055, 0.275), M(0x121216, { roughness: 0.5 }), 0, 0.985, 0, root);
  mesh(new THREE.BoxGeometry(0.075, 0.06, 0.03), GOLD, 0, 0.985, 0.145, root);
  const legL = makeLimb(root, -0.115, 0.9, WHITE, 0.69, 0.105);
  const legR = makeLimb(root, 0.115, 0.9, WHITE, 0.69, 0.105);
  // кроссовки — часть ноги (двигаются вместе с шагом), локальные координаты от бедра
  for (const [leg, sx] of [[legL, -1], [legR, 1]]) {
    mesh(new THREE.BoxGeometry(0.165, 0.095, 0.31), SHOE, 0, -0.845, 0.055, leg);
    mesh(new THREE.BoxGeometry(0.17, 0.025, 0.32), RED, 0, -0.888, 0.055, leg);
    mesh(new THREE.BoxGeometry(0.14, 0.07, 0.1), GOLD, 0, -0.79, -0.06, leg);
    mesh(new THREE.BoxGeometry(0.15, 0.03, 0.06), RED, 0, -0.82, 0.17, leg);
  }
  // цепочка-подвеска на поясе
  mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12), GOLD, -0.19, 0.93, 0.07, root).rotation.y = 0.4;

  p.group.add(root);
  p.look = root;
  p.armL = armL; p.armR = armR; p.legL = legL; p.legR = legR;
  p.head = head;
  p.rig = 'human';
}

// ---------------------------------------------------------------- Лудма Алба

function buildLudma(p) {
  const root = new THREE.Group();
  root.name = 'look-ludma';
  root.scale.set(1.1, 1.14, 1.1);
  const coat = M(0x1a1230, { roughness: 0.62, metalness: 0.3 });
  const coatDark = M(0x0e0a1c, { roughness: 0.7, metalness: 0.2 });
  const coatTrim = M(0x7a2bff, { roughness: 0.35, metalness: 0.55, emissive: 0x5a18cc, emissiveIntensity: 0.85 });
  const skin = M(0x9aa8c8, { roughness: 0.58 });
  const vein = M(0x6a5a8c, { roughness: 0.7 });
  const dark = M(0x0c0c12, { roughness: 0.5 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
  const runeMat = new THREE.MeshBasicMaterial({ color: 0xff3aa8, toneMapped: false });
  const auraMat = new THREE.MeshBasicMaterial({ color: 0xb44cff, transparent: true, opacity: 0.55, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const auraMat2 = new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.45, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });

  // многослойный плащ
  mesh(new THREE.CylinderGeometry(0.33, 0.56, 1.32, 14), coat, 0, 0.93, 0, root);
  mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.5, 14), coatDark, 0, 1.31, 0, root);
  mesh(new THREE.BoxGeometry(0.54, 0.4, 0.3), coat, 0, 1.34, 0, root);
  // рваный подол
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const tatter = mesh(new THREE.ConeGeometry(0.085, 0.32, 5), coatDark, Math.cos(a) * 0.46, 0.2, Math.sin(a) * 0.46, root);
    tatter.rotation.x = Math.PI;
    tatter.rotation.z = Math.cos(a) * 0.12;
  }
  // высокий воротник и наплечники-шипы
  mesh(new THREE.TorusGeometry(0.27, 0.055, 8, 20), coatDark, 0, 1.55, -0.02, root).rotation.x = Math.PI / 2.2;
  mesh(new THREE.TorusGeometry(0.3, 0.032, 8, 22), coatTrim, 0, 1.5, 0, root).rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.13, 10, 8), coat, sx * 0.31, 1.45, 0, root).scale.set(1.1, 0.8, 1.05);
    const spike = mesh(new THREE.ConeGeometry(0.06, 0.28, 6), coatTrim, sx * 0.38, 1.6, 0, root);
    spike.rotation.z = -sx * 0.55;
  }
  // светящиеся руны на груди
  mesh(new THREE.BoxGeometry(0.11, 0.11, 0.025), runeMat, 0, 1.3, 0.165, root).rotation.z = Math.PI / 4;
  mesh(new THREE.BoxGeometry(0.17, 0.03, 0.025), runeMat, 0, 1.12, 0.215, root);
  mesh(new THREE.BoxGeometry(0.03, 0.17, 0.025), runeMat, 0, 1.12, 0.215, root);
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), runeMat, sx * 0.13, 1.2, 0.155, root).rotation.z = Math.PI / 4;
  // пояс-цепь
  mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 20), GOLD_DARK, 0, 0.92, 0, root).rotation.x = Math.PI / 2;

  // голова
  const head = new THREE.Group();
  head.position.set(0, 1.8, 0);
  mesh(new THREE.SphereGeometry(0.165, 20, 16), skin, 0, 0, 0, head).scale.set(0.9, 1.18, 0.98);
  mesh(new THREE.BoxGeometry(0.25, 0.07, 0.085), skin, 0, 0.05, 0.115, head);
  // вены на лбу
  mesh(new THREE.BoxGeometry(0.018, 0.11, 0.02), vein, -0.045, 0.13, 0.12, head).rotation.z = 0.35;
  mesh(new THREE.BoxGeometry(0.014, 0.09, 0.02), vein, 0.04, 0.135, 0.115, head).rotation.z = -0.3;
  // корона из тёмных шипов
  for (const sx of [-1, 0, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.035, 0.17 + (sx === 0 ? 0.07 : 0), 6), dark, sx * 0.08, 0.24, 0.01, head);
    horn.rotation.z = -sx * 0.35;
  }
  // пылающие глаза с ободками
  const eyes = [];
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.04, 10, 8), eyeMat, sx * 0.058, 0.02, 0.144, head);
    const rim = mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 14), eyeMat, sx * 0.058, 0.02, 0.146, head);
    rim.rotation.y = 0;
    eyes.push(rim);
    // шрам под глазом
    mesh(new THREE.BoxGeometry(0.012, 0.075, 0.015), vein, sx * 0.07, -0.04, 0.14, head).rotation.z = sx * 0.2;
  }
  // вопящий рот с зубами
  mesh(new THREE.BoxGeometry(0.115, 0.075, 0.04), M(0x160810, { roughness: 0.8 }), 0, -0.09, 0.142, head);
  for (let i = -2; i <= 2; i++) {
    mesh(new THREE.BoxGeometry(0.015, 0.02, 0.025), M(0xf2e8d8, { roughness: 0.4 }), i * 0.021, -0.062, 0.158, head);
    mesh(new THREE.BoxGeometry(0.014, 0.018, 0.025), M(0xd8c8b4, { roughness: 0.45 }), i * 0.021, -0.116, 0.154, head);
  }
  mesh(new THREE.BoxGeometry(0.13, 0.012, 0.025), eyeMat, 0, -0.055, 0.16, head);
  root.add(head);

  // длинные руки с когтями
  const mkArm = (sx) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.34, 1.44, 0);
    mesh(new THREE.CapsuleGeometry(0.075, 0.58, 5, 10), coat, 0, -0.32, 0, g);
    mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 14), coatTrim, 0, -0.2, 0, g).rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.09, 12, 9), skin, 0, -0.69, 0, g).scale.set(1, 1.05, 0.8);
    for (let i = -1; i <= 1; i++) {
      const claw = mesh(new THREE.ConeGeometry(0.028, 0.23, 6), dark, i * 0.048, -0.88, 0.03, g);
      claw.rotation.x = Math.PI - 0.12;
    }
    root.add(g);
    return g;
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);
  const legL = makeLimb(root, -0.13, 0.5, dark, 0.42, 0.085);
  const legR = makeLimb(root, 0.13, 0.5, dark, 0.42, 0.085);
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.17, 0.08, 0.34), dark, sx * 0.13, 0.04, 0.07, root);
    mesh(new THREE.BoxGeometry(0.17, 0.02, 0.35), coatTrim, sx * 0.13, 0.005, 0.07, root);
  }

  // аура: вращающиеся кольца и парящие сферы
  const aura = new THREE.Group();
  aura.position.set(0, 1.05, 0);
  const ring1 = mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 40), auraMat, 0, 0, 0, aura);
  ring1.rotation.x = Math.PI / 2;
  const ring2 = mesh(new THREE.TorusGeometry(0.82, 0.02, 8, 44), auraMat2, 0, 0.1, 0, aura);
  ring2.rotation.set(0.6, 0.2, 0.4);
  const orbs = [];
  for (let i = 0; i < 4; i++) {
    const orb = mesh(new THREE.OctahedronGeometry(0.07, 0), i % 2 ? runeMat : auraMat2, Math.cos(i * Math.PI / 2) * 0.72, 0.15 + (i % 2) * 0.35, Math.sin(i * Math.PI / 2) * 0.72, aura);
    orbs.push(orb);
  }
  root.add(aura);

  p.group.add(root);
  p.look = root;
  p.armL = armL; p.armR = armR; p.legL = legL; p.legR = legR;
  p.head = head;
  p.eyes = { l: eyes[0], r: eyes[1] };
  p.rig = 'human';
  root.userData.aura = { ring1, ring2, orbs, speed: 1.1 };
}

// ---------------------------------------------------------------- Шурик (такса)

function buildChopPlayer(p) {
  const root = new THREE.Group();
  root.name = 'look-chop';
  const coat = M(0x7a4520, { roughness: 0.84 });
  const coatLight = M(0x99602e, { roughness: 0.82 });
  const dark = M(0x3c2414, { roughness: 0.86 });
  const muzzle = M(0xb07840, { roughness: 0.8 });
  const nose = M(0x14100d, { roughness: 0.3 });
  const lens = M(0x120e08, { roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.82 });

  // длинное тело таксы с тёмной спиной
  const body = mesh(new THREE.CapsuleGeometry(0.2, 0.74, 7, 16), coat, 0, 0.5, 0, root);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1, 1, 0.94);
  const saddle = mesh(new THREE.CapsuleGeometry(0.19, 0.56, 6, 14), dark, 0, 0.58, -0.08, root);
  saddle.rotation.x = Math.PI / 2;
  saddle.scale.set(0.98, 1, 0.5);
  mesh(new THREE.SphereGeometry(0.23, 16, 12), coatLight, 0, 0.52, 0.33, root).scale.set(1, 0.96, 0.92);

  // голова
  const head = new THREE.Group();
  head.position.set(0, 0.68, 0.47);
  mesh(new THREE.SphereGeometry(0.185, 18, 14), coat, 0, 0.06, 0.08, head).scale.set(1, 0.95, 1.14);
  mesh(new THREE.BoxGeometry(0.155, 0.13, 0.24), muzzle, 0, 0, 0.285, head);
  mesh(new THREE.SphereGeometry(0.044, 10, 8), nose, 0, 0.035, 0.41, head).scale.set(1.15, 0.9, 1);
  mesh(new THREE.BoxGeometry(0.1, 0.014, 0.015), dark, 0, -0.035, 0.405, head);
  // очки в золотой оправе
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.11, 0.085, 0.024), GOLD, sx * 0.08, 0.135, 0.215, head);
    mesh(new THREE.BoxGeometry(0.086, 0.062, 0.028), lens, sx * 0.08, 0.135, 0.219, head);
    mesh(new THREE.BoxGeometry(0.02, 0.022, 0.2), GOLD, sx * 0.18, 0.14, 0.11, head);
    mesh(new THREE.BoxGeometry(0.026, 0.008, 0.03), M(0x9fe8ff, { emissive: 0x6fd6ff, emissiveIntensity: 0.7 }), sx * 0.08 - 0.02, 0.152, 0.221, head).rotation.z = 0.6;
    // брови
    mesh(new THREE.BoxGeometry(0.075, 0.02, 0.03), coatLight, sx * 0.08, 0.205, 0.2, head).rotation.z = -sx * 0.2;
  }
  mesh(new THREE.BoxGeometry(0.055, 0.02, 0.024), GOLD, 0, 0.15, 0.222, head);
  // уши-лопухи
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.BoxGeometry(0.075, 0.24, 0.15), dark, sx * 0.19, 0.07, 0.04, head);
    ear.rotation.z = -sx * 0.24;
    ear.rotation.x = 0.12;
  }
  // язык и брыли
  const tongue = mesh(new THREE.BoxGeometry(0.07, 0.026, 0.16), M(0xe56a7a, { roughness: 0.5 }), 0.02, -0.065, 0.35, head);
  tongue.rotation.x = 0.3;
  mesh(new THREE.SphereGeometry(0.05, 8, 6), muzzle, -0.06, -0.02, 0.33, head).scale.set(0.8, 0.7, 1.1);
  mesh(new THREE.SphereGeometry(0.05, 8, 6), muzzle, 0.06, -0.02, 0.33, head).scale.set(0.8, 0.7, 1.1);
  root.add(head);

  // золотая цепь в два ряда с медальоном
  goldChain(root, 0, 0.62, 0.34, 0.22, Math.PI / 2 - 0.42, 7);
  goldChain(root, 0, 0.58, 0.36, 0.17, Math.PI / 2 - 0.5, 5);
  const medal = new THREE.Group();
  medal.position.set(0, 0.43, 0.545);
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), GOLD, 0, 0, 0, medal).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.034, 16), GOLD_DARK, 0, 0, 0.004, medal).rotation.x = Math.PI / 2;
  const dm = mesh(new THREE.OctahedronGeometry(0.042, 0), DIAMOND, 0, 0, 0.025, medal);
  dm.scale.set(1, 1.2, 0.5);
  root.add(medal);

  // лапы с когтями
  const mkLeg = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0.36, z);
    mesh(new THREE.CapsuleGeometry(0.064, 0.2, 5, 10), coat, 0, -0.12, 0, g);
    const paw = mesh(new THREE.SphereGeometry(0.075, 10, 8), dark, 0, -0.27, 0.03, g);
    paw.scale.set(1, 0.7, 1.3);
    for (let i = -1; i <= 1; i++) {
      mesh(new THREE.ConeGeometry(0.014, 0.045, 5), M(0x1a1410), i * 0.035, -0.3, 0.115, g).rotation.x = Math.PI / 2;
    }
    root.add(g);
    return g;
  };
  const legFL = mkLeg(-0.14, 0.34);
  const legFR = mkLeg(0.14, 0.34);
  const legBL = mkLeg(-0.14, -0.32);
  const legBR = mkLeg(0.14, -0.32);
  // хвост с тёмным кончиком
  const tail = new THREE.Group();
  tail.position.set(0, 0.58, -0.48);
  const tm = mesh(new THREE.CapsuleGeometry(0.04, 0.28, 4, 8), coat, 0, 0.12, -0.05, tail);
  tm.rotation.x = -0.5;
  mesh(new THREE.SphereGeometry(0.05, 8, 6), dark, 0, 0.25, -0.17, tail);
  root.add(tail);

  p.group.add(root);
  p.look = root;
  p.rig = 'dog';
  p.dogRig = { legFL, legFR, legBL, legBR, tail, head };
  // заглушки, чтобы общий код (танец, прицел) не ломался
  p.armL = new THREE.Group(); p.armR = new THREE.Group();
  p.legL = new THREE.Group(); p.legR = new THREE.Group();
  p.head = head;
  p.updateAnimation = function (dt, speed, aiming = false) {
    this.speed = speed;
    const sp = Math.min(speed / 5.2, 1.8);
    this.phase += dt * (4 + speed * 2.2);
    const sw = Math.sin(this.phase) * 0.9 * Math.min(sp, 1.3);
    legFL.rotation.x = sw; legBR.rotation.x = sw;
    legFR.rotation.x = -sw; legBL.rotation.x = -sw;
    tail.rotation.z = Math.sin(this.phase * 1.8) * 0.6;
    head.rotation.x = Math.sin(this.phase * 2) * 0.05 * Math.min(sp, 1) + (aiming ? -0.12 : 0);
    const bob = Math.abs(Math.sin(this.phase)) * 0.07 * Math.min(sp, 1);
    this.group.position.y += bob - (this._bobY || 0);
    this._bobY = bob;
  };
}

// ---------------------------------------------------------------- Бадым (богатей)

function buildBadym(p) {
  const root = new THREE.Group();
  root.name = 'look-badym';
  root.scale.set(1.03, 1.04, 1.03);
  const suit = M(0xf2c23e, { roughness: 0.34, metalness: 0.62, emissive: 0x3a2604, emissiveIntensity: 0.1 });
  const suitDark = M(0xb8862a, { roughness: 0.42, metalness: 0.55 });
  const shirt = M(0xfafaf4, { roughness: 0.6 });
  const tie = M(0x9b1c2e, { roughness: 0.45 });
  const skin = M(0xd9a67c, { roughness: 0.6 });
  const skinD = M(0xbf8c62, { roughness: 0.66 });
  const hairM = M(0x16120e, { roughness: 0.4, metalness: 0.15 });
  const lens = M(0x08080a, { roughness: 0.08, metalness: 0.6 });
  const watch = M(0xe8f4ff, { roughness: 0.12, metalness: 0.5, emissive: 0x6fd6ff, emissiveIntensity: 0.35 });

  // пиджак
  mesh(new THREE.BoxGeometry(0.46, 0.56, 0.27), suit, 0, 1.2, 0, root);
  mesh(new THREE.BoxGeometry(0.36, 0.2, 0.285), suit, 0, 1.43, 0, root);
  // лацканы и рубашка с галстуком
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.085, 0.42, 0.02), suitDark, sx * 0.1, 1.26, 0.14, root).rotation.z = sx * 0.16;
  }
  mesh(new THREE.BoxGeometry(0.15, 0.5, 0.022), shirt, 0, 1.26, 0.142, root);
  mesh(new THREE.BoxGeometry(0.065, 0.42, 0.03), tie, 0, 1.22, 0.156, root);
  mesh(new THREE.BoxGeometry(0.09, 0.07, 0.035), tie, 0, 1.43, 0.157, root);
  // золотые пуговицы
  for (const y of [1.08, 1.18]) mesh(new THREE.SphereGeometry(0.026, 8, 6), suitDark, 0.05, y, 0.152, root);
  // платок в нагрудном кармане
  mesh(new THREE.BoxGeometry(0.08, 0.055, 0.02), tie, -0.13, 1.37, 0.146, root);
  // плечи и шея
  mesh(new THREE.SphereGeometry(0.13, 14, 10), suit, 0, 1.46, 0, root).scale.set(2.2, 0.56, 1.15);
  mesh(new THREE.CylinderGeometry(0.06, 0.072, 0.12, 10), skin, 0, 1.54, 0, root);

  // голова
  const head = new THREE.Group();
  head.position.set(0, 1.72, 0);
  mesh(new THREE.SphereGeometry(0.17, 20, 16), skin, 0, 0, 0, head).scale.set(0.9, 1.12, 0.98);
  mesh(new THREE.BoxGeometry(0.25, 0.07, 0.085), skinD, 0, -0.055, 0.115, head);
  // зачёсанные назад волосы
  mesh(new THREE.SphereGeometry(0.178, 16, 12), hairM, 0, 0.07, -0.02, head).scale.set(0.94, 0.72, 1.05);
  mesh(new THREE.BoxGeometry(0.2, 0.07, 0.1), hairM, 0, 0.15, 0.07, head);
  // ухоженные брови и глаза за тёмными очками
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.13, 0.075, 0.035), lens, sx * 0.078, 0.025, 0.152, head);
    mesh(new THREE.BoxGeometry(0.14, 0.02, 0.04), GOLD, sx * 0.078, 0.068, 0.154, head);
    mesh(new THREE.BoxGeometry(0.02, 0.02, 0.18), GOLD, sx * 0.155, 0.04, 0.07, head);
    mesh(new THREE.BoxGeometry(0.1, 0.016, 0.03), hairM, sx * 0.078, 0.095, 0.155, head).rotation.z = -sx * 0.15;
  }
  mesh(new THREE.BoxGeometry(0.045, 0.018, 0.03), GOLD, 0, 0.035, 0.16, head);
  // самодовольная улыбка с золотыми зубами
  mesh(new THREE.BoxGeometry(0.11, 0.03, 0.035), M(0x2a0d10, { roughness: 0.6 }), 0.01, -0.085, 0.15, head);
  mesh(new THREE.BoxGeometry(0.03, 0.022, 0.04), GOLD, 0.025, -0.085, 0.158, head);
  // борода-эспаньолка
  mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), hairM, 0, -0.16, 0.11, head);
  root.add(head);

  // руки в золотых рукавах с запонками и часами
  const mkArm = (sx) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.3, 1.43, 0);
    mesh(new THREE.CapsuleGeometry(0.072, 0.46, 5, 10), suit, 0, -0.27, 0, g);
    mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 14), shirt, 0, -0.48, 0, g).rotation.x = Math.PI / 2;
    mesh(new THREE.SphereGeometry(0.075, 10, 8), skin, 0, -0.55, 0, g);
    if (sx > 0) {
      // часы за миллион
      const w = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.03, 12), GOLD, 0, -0.5, 0, g);
      w.rotation.z = Math.PI / 2;
      mesh(new THREE.BoxGeometry(0.035, 0.035, 0.04), watch, 0.03, -0.5, 0, g);
      // перстень с бриллиантом
      mesh(new THREE.OctahedronGeometry(0.026, 0), DIAMOND, 0.0, -0.6, 0.04, g);
    }
    root.add(g);
    return g;
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);
  // трость с золотым набалдашником в левой руке
  const cane = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.92, 8), M(0x20160f, { roughness: 0.4, metalness: 0.3 }), 0, -0.46, 0, cane);
  mesh(new THREE.SphereGeometry(0.055, 12, 10), GOLD, 0, 0.02, 0, cane);
  mesh(new THREE.TorusGeometry(0.045, 0.016, 6, 14), GOLD, 0.04, -0.04, 0, cane).rotation.y = Math.PI / 2;
  cane.position.set(-0.02, -0.55, 0.06);
  armL.add(cane);

  const legL = makeLimb(root, -0.12, 0.92, suitDark, 0.7, 0.095);
  const legR = makeLimb(root, 0.12, 0.92, suitDark, 0.7, 0.095);
  // туфли — часть ноги (двигаются вместе с шагом), локальные координаты от бедра
  const shoeM = M(0x120f0c, { roughness: 0.25, metalness: 0.3 });
  for (const [leg, sx] of [[legL, -1], [legR, 1]]) {
    mesh(new THREE.BoxGeometry(0.17, 0.095, 0.34), shoeM, 0, -0.865, 0.07, leg);
    mesh(new THREE.BoxGeometry(0.172, 0.024, 0.1), GOLD, 0, -0.84, 0.18, leg);
    mesh(new THREE.CylinderGeometry(0.1, 0.095, 0.09, 10), suitDark, 0, -0.79, 0, leg);
  }
  // золотая цепь
  goldChain(root, 0, 1.44, 0.12, 0.2, Math.PI / 2 - 0.5, 6);

  p.group.add(root);
  p.look = root;
  p.armL = armL; p.armR = armR; p.legL = legL; p.legR = legR;
  p.head = head;
  p.rig = 'human';
}

// ---------------------------------------------------------------- Пёсик Боб (крутой пёс)

function buildBob(p) {
  const root = new THREE.Group();
  root.name = 'look-bob';
  root.scale.set(1.12, 1.12, 1.12);
  const fur = M(0xb07a42, { roughness: 0.82 });
  const furLight = M(0xd9a86a, { roughness: 0.8 });
  const furDark = M(0x4a2e18, { roughness: 0.85 });
  const black = M(0x14100d, { roughness: 0.32 });
  const capM = M(0xc8242e, { roughness: 0.6 });
  const lens = M(0x08080a, { roughness: 0.08, metalness: 0.6 });
  const tongueM = M(0xe56a7a, { roughness: 0.5 });

  // мощное тело бульдога
  const body = mesh(new THREE.CapsuleGeometry(0.24, 0.62, 8, 16), fur, 0, 0.56, 0, root);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.05, 1.06, 0.96);
  // светлая грудь
  mesh(new THREE.SphereGeometry(0.23, 14, 10), furLight, 0, 0.5, 0.3, root).scale.set(1.0, 1.05, 0.8);
  // тёмная спина-«жилет»
  const back = mesh(new THREE.CapsuleGeometry(0.225, 0.44, 6, 14), furDark, 0, 0.66, -0.08, root);
  back.rotation.x = Math.PI / 2;
  back.scale.set(0.98, 1.02, 0.5);
  // мускулистые ляжки
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.15, 12, 9), fur, sx * 0.17, 0.4, -0.3, root);

  // голова
  const head = new THREE.Group();
  head.position.set(0, 0.82, 0.42);
  mesh(new THREE.SphereGeometry(0.22, 18, 14), fur, 0, 0.04, 0.06, head).scale.set(1.06, 0.96, 1.06);
  // массивная морда
  mesh(new THREE.BoxGeometry(0.22, 0.15, 0.2), furLight, 0, -0.04, 0.25, head);
  mesh(new THREE.BoxGeometry(0.2, 0.08, 0.14), furDark, 0, -0.09, 0.31, head);
  mesh(new THREE.SphereGeometry(0.055, 10, 8), black, 0, 0.01, 0.39, head).scale.set(1.25, 0.9, 1);
  // брыли
  for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.07, 10, 8), furLight, sx * 0.095, -0.075, 0.27, head).scale.set(0.9, 0.85, 1.1);
  // глаза и грозные брови
  for (const sx of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.045, 10, 8), M(0xf4f4f0, { roughness: 0.4 }), sx * 0.085, 0.09, 0.215, head);
    mesh(new THREE.SphereGeometry(0.025, 8, 6), black, sx * 0.085, 0.09, 0.252, head);
    mesh(new THREE.BoxGeometry(0.1, 0.03, 0.04), furDark, sx * 0.085, 0.14, 0.22, head).rotation.z = -sx * 0.32;
  }
  // уши-лопухи
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.BoxGeometry(0.09, 0.22, 0.16), furDark, sx * 0.2, 0.12, 0.02, head);
    ear.rotation.z = -sx * 0.32;
    ear.rotation.x = 0.15;
  }
  // красная кепка козырьком назад
  const cap = new THREE.Group();
  mesh(new THREE.SphereGeometry(0.19, 16, 10, 0, TAU, 0, Math.PI / 2), capM, 0, 0.02, 0, cap);
  mesh(new THREE.BoxGeometry(0.26, 0.035, 0.22), capM, 0, 0.03, -0.24, cap);
  mesh(new THREE.SphereGeometry(0.03, 8, 6), GOLD, 0, 0.21, 0, cap);
  cap.position.set(0, 0.14, -0.02);
  head.add(cap);
  // язык
  const tongue = mesh(new THREE.BoxGeometry(0.085, 0.03, 0.18), tongueM, 0.02, -0.13, 0.36, head);
  tongue.rotation.x = 0.35;
  // золотая цепь с медальоном «БОБ» (кость)
  goldChain(head, 0, -0.16, 0.08, 0.24, Math.PI / 2 - 0.35, 6);
  const medal = new THREE.Group();
  medal.position.set(0, -0.34, 0.27);
  mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16), GOLD, 0, 0, 0, medal).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.034, 16), GOLD_DARK, 0, 0, 0.004, medal).rotation.x = Math.PI / 2;
  mesh(new THREE.OctahedronGeometry(0.04, 0), DIAMOND, 0, 0, 0.026, medal);
  head.add(medal);
  // очки на кепке
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), lens, sx * 0.07, 0.28, 0.12, head);
  mesh(new THREE.BoxGeometry(0.04, 0.016, 0.032), GOLD, 0, 0.28, 0.122, head);
  root.add(head);

  // шипастый ошейник
  const collar = mesh(new THREE.TorusGeometry(0.21, 0.045, 8, 22), M(0x1a1612, { roughness: 0.5, metalness: 0.4 }), 0, 0.72, 0.3, root);
  collar.rotation.x = 0.35;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const sp = mesh(new THREE.ConeGeometry(0.035, 0.11, 6), M(0xcfd6de, { roughness: 0.25, metalness: 0.85 }), Math.cos(a) * 0.24, 0.72 + Math.sin(a) * 0.04, 0.3 + Math.sin(a) * 0.2, root);
    sp.rotation.z = -Math.cos(a) * Math.PI / 2;
    sp.rotation.x = Math.sin(a) * Math.PI / 2;
  }

  // четыре мощные лапы
  const mkLeg = (x, z) => {
    const g = new THREE.Group();
    g.position.set(x, 0.4, z);
    mesh(new THREE.CapsuleGeometry(0.085, 0.24, 5, 10), fur, 0, -0.14, 0, g);
    const paw = mesh(new THREE.SphereGeometry(0.095, 10, 8), furLight, 0, -0.31, 0.04, g);
    paw.scale.set(1.05, 0.72, 1.35);
    for (let i = -1; i <= 1; i++) {
      mesh(new THREE.ConeGeometry(0.016, 0.05, 5), M(0x1a1410), i * 0.04, -0.35, 0.14, g).rotation.x = Math.PI / 2;
    }
    root.add(g);
    return g;
  };
  const legFL = mkLeg(-0.17, 0.36);
  const legFR = mkLeg(0.17, 0.36);
  const legBL = mkLeg(-0.17, -0.32);
  const legBR = mkLeg(0.17, -0.32);

  // пушистый хвост с золотым кольцом
  const tail = new THREE.Group();
  tail.position.set(0, 0.66, -0.5);
  const tm = mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), fur, 0, 0.14, -0.05, tail);
  tm.rotation.x = -0.55;
  mesh(new THREE.SphereGeometry(0.065, 8, 6), furDark, 0, 0.3, -0.19, tail);
  mesh(new THREE.TorusGeometry(0.055, 0.018, 6, 12), GOLD, 0, 0.14, -0.1, tail).rotation.x = 1.1;
  root.add(tail);

  p.group.add(root);
  p.look = root;
  p.rig = 'dog';
  p.dogRig = { legFL, legFR, legBL, legBR, tail, head };
  p.armL = new THREE.Group(); p.armR = new THREE.Group();
  p.legL = new THREE.Group(); p.legR = new THREE.Group();
  p.head = head;
  // походка: уверенная, с покачиванием плеч и вилянием хвоста
  p.updateAnimation = function (dt, speed, aiming = false) {
    this.speed = speed;
    const sp = Math.min(speed / 5.2, 1.8);
    this.phase += dt * (4.4 + speed * 2.4);
    const sw = Math.sin(this.phase) * 0.95 * Math.min(sp, 1.35);
    legFL.rotation.x = sw; legBR.rotation.x = sw;
    legFR.rotation.x = -sw; legBL.rotation.x = -sw;
    tail.rotation.z = Math.sin(this.phase * 2.2) * 0.75;
    tail.rotation.x = Math.sin(this.phase * 1.1) * 0.15;
    head.rotation.x = Math.sin(this.phase * 2) * 0.06 * Math.min(sp, 1) + (aiming ? -0.14 : 0);
    head.rotation.z = Math.sin(this.phase) * 0.05 * Math.min(sp, 1);
    const bob = Math.abs(Math.sin(this.phase)) * 0.085 * Math.min(sp, 1);
    this.group.position.y += bob - (this._bobY || 0);
    this._bobY = bob;
  };
}

export function applyCharacter(game, id) {
  const p = game.player;
  if (!p) return;
  const cid = CHARACTERS[id] ? id : 'alexey';
  clearLook(p);
  hideBase(p);
  if (cid === 'alexey') buildAlexey(p);
  else if (cid === 'ludma') buildLudma(p);
  else if (cid === 'badym') buildBadym(p);
  else if (cid === 'bob') buildBob(p);
  else buildChopPlayer(p);

  game.charId = cid;
  game.charDef = CHARACTERS[cid];
  game.focusHeight = cid === 'chop' || cid === 'bob' ? 0.95 : 1.5;
  game.headHeight = cid === 'chop' ? 0.78 : cid === 'bob' ? 0.95 : 1.62;
  // здоровье персонажа: Бадым 150, Пёсик Боб 5000
  const maxHp = game.charDef.maxHealth || 100;
  const prevMax = p.maxHealth || 100;
  p.maxHealth = maxHp;
  if (p.health > maxHp) p.health = maxHp;
  else if (p.health <= prevMax && maxHp > prevMax) p.health = maxHp;
  p.group.rotation.z = 0;
  p.group.scale.setScalar(1);
  // сброс способностей при смене героя
  game.flight = false;
  game.stormTimer = 0;
  game.storm = 0;
  if (game.blackHole) game.endBlackHole(false);
  if (game.neon4 && game.neon4.onCharacterChange) game.neon4.onCharacterChange(cid);
  if (game.hud && game.hud.setCharacter) game.hud.setCharacter(game.charDef);
  if (game.syncCharButtons) game.syncCharButtons();
}
