// weaponmeta.js — общие характеристики оружия (main.js + колесо + HUD)
export const WEAPONS = {
  pistol: { name: 'ПИСТОЛЕТ', short: 'ПМ', dmg: 58, rate: 0.19, mag: 12, reserve: 60, spread: 0.012, range: 260 },
  smg: { name: 'ПИСТОЛЕТ-ПУЛЕМЁТ', short: 'ПП', dmg: 26, rate: 0.06, mag: 35, reserve: 175, spread: 0.034, range: 180 },
  shotgun: { name: 'ДРОБОВИК', short: 'ДРОБ', dmg: 22, rate: 0.78, mag: 6, reserve: 36, spread: 0.095, range: 60, pellets: 8 },
  rifle: { name: 'АВТОМАТ', short: 'АК', dmg: 38, rate: 0.09, mag: 30, reserve: 150, spread: 0.026, range: 320 },
  sniper: { name: 'СНАЙПЕРСКАЯ ВИНТОВКА', short: 'СНАЙП', dmg: 190, rate: 1.15, mag: 5, reserve: 25, spread: 0.002, range: 520 },
  rpg: { name: 'РПГ', short: 'РПГ', dmg: 260, rate: 1.35, mag: 1, reserve: 8, spread: 0.004, range: 180, explosive: true, blast: 9 },
  minigun: { name: 'МИНИГАН', short: 'МИНИГАН', dmg: 20, rate: 0.035, mag: 150, reserve: 600, spread: 0.055, range: 220 },
  hammer: { name: 'МОЛОТ ТИАРДАУНА', short: 'МОЛОТ', dmg: 999, rate: 0.55, mag: 1, reserve: 0, spread: 0, range: 6 },
  pva: { name: 'ПВО «ОСА»', short: 'ОСА', dmg: 420, rate: 1.15, mag: 6, reserve: 0, spread: 0.004, range: 1600 },
  fists: { name: 'КУЛАКИ', short: 'КУЛАКИ', dmg: 12, rate: 0.4, mag: 1, reserve: 0, spread: 0, range: 2.2 },
};
export const WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'rpg', 'minigun', 'pva', 'hammer'];
