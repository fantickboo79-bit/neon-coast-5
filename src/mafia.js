// mafia.js — мафиозные территории Пукичево: Пукичи, Ляпичи, Суфичи и Таксочки.
// Захват: перебить охрану чужой территории. Редкие войны: враги штурмуют твою территорию.
import * as THREE from 'three';
import { Ped } from './actors.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const MAFIA_TERRITORIES = [
  { id: 'taksochki', name: 'Таксочки', gang: 'Таксочки', bx: 0, bz: 270, color: 0x7dff9a, jacket: 0x1e7a3a, pants: 0x14161a },
  { id: 'pukichi', name: 'Пукичи', gang: 'Пукичи', bx: -270, bz: -90, color: 0xff4a4a, jacket: 0x8a1f1f, pants: 0x1a1414 },
  { id: 'lyapichi', name: 'Ляпичи', gang: 'Ляпичи', bx: 270, bz: -90, color: 0x4a8aff, jacket: 0x1f3f8a, pants: 0x14161a },
  { id: 'sufichi', name: 'Суфичи', gang: 'Суфичи', bx: 270, bz: 270, color: 0xffb02a, jacket: 0x8a6a1f, pants: 0x1a1814 },
];

const GUARDS_PER_TERRITORY = 3;
const WAR_ATTACKERS = 4;
const CAPTURE_REWARD = 1500;
const CAPTURE_RESPECT = 10;
const WAR_WIN_REWARD = 2500;
const WAR_WIN_RESPECT = 15;

const GANG_COLORS = {
  taksochki: 0x7dff9a, pukichi: 0xff4a4a, lyapichi: 0x4a8aff, sufichi: 0xffb02a,
};
const GANG_JACKETS = {
  taksochki: 0x1e7a3a, pukichi: 0x8a1f1f, lyapichi: 0x1f3f8a, sufichi: 0x8a6a1f,
};
const GANG_NAMES = {
  taksochki: 'Таксочки', pukichi: 'Пукичи', lyapichi: 'Ляпичи', sufichi: 'Суфичи',
};

export class Mafia {
  constructor(game) {
    this.game = game;
    this.rng = game.rng || Math.random;
    this.group = new THREE.Group();
    this.group.name = 'mafia';
    game.scene.add(this.group);
    this.territories = MAFIA_TERRITORIES.map((d) => ({
      id: d.id, name: d.name, gang: d.gang,
      hx: d.bx + 30, hz: d.bz + 30,
      color: d.color, jacket: d.jacket, pants: d.pants,
      owner: d.id === 'taksochki' ? 'player' : d.id,
      guards: [], flag: null, ring: null, ringMat: null, flagMat: null,
      lostNotified: false,
    }));
    this.war = null;          // { attacker, targetId, attackers: [], timer }
    this.warTimer = 55 + this.rng() * 70;
    this.warCd = 0;
    this._msgCd = 0;
    this._arrivedNotified = false;
    this._buildMarkers();
    for (const t of this.territories) this._spawnGuards(t, t.owner, GUARDS_PER_TERRITORY);
  }

  // ------------------------------------------------------------ маркеры территорий
  _buildMarkers() {
    for (const t of this.territories) {
      const gy = this.game.world.groundHeight(t.hx, t.hz);
      const col = this._ownerColor(t.owner, t);
      const flagMat = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x8a9098, roughness: 0.5, metalness: 0.5 }));
      pole.position.set(t.hx, gy + 3.1, t.hz);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), flagMat);
      flag.position.set(t.hx + 1.35, gy + 5.3, t.hz);
      const ringMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.3, 36), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(t.hx, gy + 0.16, t.hz);
      // небольшой ящик-штаб у флага
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 1.0), new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85 }));
      crate.position.set(t.hx - 2.4, gy + 0.5, t.hz - 1.6);
      crate.castShadow = true;
      this.group.add(pole, flag, ring, crate);
      t.flag = flag; t.flagMat = flagMat; t.ring = ring; t.ringMat = ringMat;
    }
  }

  _ownerColor(owner, t) {
    if (owner === 'player') return GANG_COLORS.taksochki;
    return GANG_COLORS[owner] ?? t.color;
  }

  _refreshMarker(t) {
    const col = this._ownerColor(t.owner, t);
    t.flagMat?.color.setHex(col);
    t.ringMat?.color.setHex(col);
  }

  // ------------------------------------------------------------ охрана
  _spawnGuards(t, owner, count) {
    const g = this.game;
    const rng = g.rng || Math.random;
    const spots = [[-2.6, 1.4], [2.2, -1.8], [1.4, 3.0], [-3.4, -2.6], [3.6, 2.2]];
    for (let k = 0; k < count; k++) {
      const [ox, oz] = spots[(t.guards.length + k) % spots.length];
      const x = t.hx + ox, z = t.hz + oz;
      const jacket = owner === 'player' ? GANG_JACKETS.taksochki : (GANG_JACKETS[owner] ?? t.jacket);
      const ped = new Ped(g.scene, g.world, rng, {
        x, z, kind: 'mafia',
        jacket, pants: owner === 'player' ? 0x14161a : t.pants, shirt: 0x1c1d24, shoe: 0x0a0a0c,
        skin: 0xc89a72, hair: 0x14100c, hairStyle: 'short',
      });
      ped.position.set(x, g.world.groundHeight(x, z), z);
      ped.hp = 70;
      ped.maxHp = 70;
      ped.speed = 3.0;
      ped.kind = 'mafia';
      ped.state = 'mafia';
      ped._home = true;
      ped._mafia = true;
      ped._noWanted = true;
      ped._noAmbulance = true;
      ped._terr = t.id;
      ped._mafiaOwner = owner;
      ped._anchor = { x, z };
      ped._wanderT = 1 + this.rng() * 3;
      ped._wt = { x, z };
      ped._punchCd = 0.6 + this.rng() * 0.6;
      ped._deadT = 0;
      ped.heading = this.rng() * TAU;
      ped.group.rotation.y = Math.PI / 2 - ped.heading;
      g.peds.push(ped);
      t.guards.push(ped);
    }
  }

  _aliveGuards(t) {
    let n = 0;
    for (const p of t.guards) if (!p.dead) n++;
    return n;
  }

  _cleanupDead() {
    const g = this.game;
    for (const t of this.territories) {
      for (let i = t.guards.length - 1; i >= 0; i--) {
        const p = t.guards[i];
        if (!p.dead) continue;
        p._deadT = (p._deadT || 0) + 1 / 60;
        if (p._deadT > 30) {
          t.guards.splice(i, 1);
          const idx = g.peds.indexOf(p);
          if (idx >= 0) g.peds.splice(idx, 1);
          try { p.dispose ? p.dispose(g.scene) : (p.group?.parent && p.group.parent.remove(p.group)); } catch (e) { /* уже удалён */ }
        }
      }
    }
  }

  _removeGuards(t) {
    const g = this.game;
    for (const p of t.guards) {
      const idx = g.peds.indexOf(p);
      if (idx >= 0) g.peds.splice(idx, 1);
      try { if (p.dispose) p.dispose(g.scene); else if (p.group?.parent) p.group.parent.remove(p.group); } catch (e) { /* ok */ }
    }
    t.guards.length = 0;
  }

  // ------------------------------------------------------------ события
  _addRespect(n) {
    const gang = this.game.jobs && this.game.jobs.gang;
    if (gang) gang.respect = Math.max(0, (gang.respect || 0) + n);
  }

  _captureByPlayer(t) {
    const g = this.game;
    t.owner = 'player';
    this._refreshMarker(t);
    this._removeGuards(t);
    this._spawnGuards(t, 'player', GUARDS_PER_TERRITORY);
    g.cash += CAPTURE_REWARD;
    this._addRespect(CAPTURE_RESPECT);
    g.hud.notify(`Территория «${t.name}» захвачена бандой «Таксочки»! +${CAPTURE_REWARD} TC, +${CAPTURE_RESPECT} уважения`);
    g.audio?.missionComplete?.();
    g.audio?.cash?.();
    g.updateStats?.();
    g.saveGame?.();
  }

  _startWar() {
    const g = this.game;
    const p = g.player.position;
    const owned = this.territories.filter((t) => t.owner === 'player');
    if (!owned.length) return;
    const target = owned[Math.floor(this.rng() * owned.length)];
    // враг выбирается из соперничающих банд (не Таксочки)
    const rivals = ['pukichi', 'lyapichi', 'sufichi'];
    const attacker = rivals[Math.floor(this.rng() * rivals.length)];
    const attackers = [];
    // точка сбора — на ближней дороге в ~65 м от штаба
    const roadX = -405 + 90 * clamp(Math.round((target.hx + 405) / 90), 0, 9);
    const side = target.hz > 0 ? -1 : 1;
    const spawnZ = clamp(target.hz + side * 62, -395, 395);
    for (let k = 0; k < WAR_ATTACKERS; k++) {
      const x = clamp(roadX + (k - 1.5) * 2.2, -398, 398);
      const z = clamp(spawnZ + (k % 2 ? 3 : -3), -398, 398);
      const ped = new Ped(g.scene, g.world, this.rng, {
        x, z, kind: 'mafia',
        jacket: GANG_JACKETS[attacker], pants: 0x14161a, shirt: 0x1c1d24, shoe: 0x0a0a0c,
        skin: 0xc89a72, hair: 0x14100c, hairStyle: 'short',
      });
      ped.position.set(x, g.world.groundHeight(x, z), z);
      ped.hp = 70; ped.maxHp = 70; ped.speed = 3.2;
      ped.kind = 'mafia'; ped.state = 'war';
      ped._home = true; ped._mafia = true; ped._noWanted = true; ped._noAmbulance = true;
      ped._warAttacker = true;
      ped._warTarget = target.id;
      ped._warGang = attacker;
      ped._punchCd = 0.8;
      ped._deadT = 0;
      ped.heading = 0;
      g.peds.push(ped);
      attackers.push(ped);
    }
    this.war = { attacker, targetId: target.id, attackers, timer: 120 };
    g.hud.notify(`ВОЙНА! Банда «${GANG_NAMES[attacker]}» штурмует территорию «${target.name}». Защити штаб!`);
    g.audio?.siren?.();
    g.hud.hint(`Враги идут к штабу «${target.name}» (${Math.round(target.hx)}, ${Math.round(target.hz)}). Убей всех четверых — или потеряешь территорию.`, 6);
  }

  _finishWar(win) {
    const g = this.game;
    const w = this.war;
    if (!w) return;
    if (win) {
      const gang = g.jobs && g.jobs.gang;
      if (gang) gang.warsWon = (gang.warsWon || 0) + 1;
      this._addRespect(WAR_WIN_RESPECT);
      g.cash += WAR_WIN_REWARD;
      g.hud.notify(`Война выиграна! «${GANG_NAMES[w.attacker]}» отступили. +${WAR_WIN_REWARD} TC, +${WAR_WIN_RESPECT} уважения`);
      g.audio?.missionComplete?.();
      g.audio?.cash?.();
      g.updateStats?.();
    } else {
      const t = this.territories.find((x) => x.id === w.targetId);
      if (t && t.owner === 'player') {
        t.owner = w.attacker;
        this._refreshMarker(t);
        this._removeGuards(t);
        this._spawnGuards(t, t.owner, GUARDS_PER_TERRITORY);
        this._addRespect(-8);
        g.hud.notify(`Территория «${t.name}» потеряна — её заняла банда «${GANG_NAMES[w.attacker]}»`);
        g.audio?.siren?.();
      }
    }
    for (const a of w.attackers) {
      if (!a.dead) a._warDone = true;
    }
    this.war = null;
    this.warTimer = 130 + this.rng() * 110;
    g.saveGame?.();
  }

  // ------------------------------------------------------------ обновление
  update(dt) {
    const g = this.game;
    if (!g || !g.player) return;
    const pp = g.player.position;
    const onMars = !!(g.special && g.special.onMars);
    const t = g.time || 0;
    const inVeh = !!g.player.inVehicle;
    this._msgCd = Math.max(0, this._msgCd - dt);
    this._cleanupDead();

    // ---- территории и охрана
    for (const terr of this.territories) {
      if (onMars) continue;
      const hostile = terr.owner !== 'player';
      // захват: игрок перебил всю охрану чужой территории
      if (hostile && terr.guards.length > 0 && this._aliveGuards(terr) === 0) {
        this._captureByPlayer(terr);
      }
      // подсказка при входе на чужую территорию
      const dp = Math.hypot(pp.x - terr.hx, pp.z - terr.hz);
      if (hostile && dp < 16 && !terr.lostNotified && this._msgCd <= 0) {
        terr.lostNotified = true;
        this._msgCd = 4;
        g.hud.notify(`Территория «${terr.name}» (банда «${GANG_NAMES[terr.owner]}»). Перебей охрану — заберёшь район себе`);
      }
      if (dp > 40) terr.lostNotified = false;

      for (const ped of terr.guards) {
        if (ped.dead) continue;
        ped._punchCd = Math.max(0, ped._punchCd - dt);
        let sp = 0;
        let target = null;
        let isPlayer = false;
        if (hostile && !onMars) {
          const d = Math.hypot(pp.x - ped.position.x, pp.z - ped.position.z);
          if (!inVeh && d < 18) { target = pp; isPlayer = true; }
        }
        // в войну союзные охранники бьют нападающих
        if (!target && this.war && this.war.targetId === terr.id && terr.owner === 'player') {
          let best = 34;
          for (const a of this.war.attackers) {
            if (a.dead) continue;
            const d = Math.hypot(a.position.x - ped.position.x, a.position.z - ped.position.z);
            if (d < best) { best = d; target = a.position; isPlayer = false; ped._warFoe = a; }
          }
        }
        if (target) {
          const dx = target.x - ped.position.x, dz = target.z - ped.position.z;
          const dist = Math.hypot(dx, dz) || 1;
          ped.heading = Math.atan2(dz, dx);
          ped.group.rotation.y = Math.PI / 2 - ped.heading;
          if (dist > 1.35) {
            sp = 3.0;
            ped.position.x += (dx / dist) * sp * dt;
            ped.position.z += (dz / dist) * sp * dt;
          } else if (ped._punchCd <= 0) {
            ped._punchCd = 1.15;
            ped.armR.rotation.x = -1.5;
            if (isPlayer) g.damagePlayer(6, ped.position);
            else if (ped._warFoe && !ped._warFoe.dead) {
              ped._warFoe.hp -= 12;
              if (ped._warFoe.hp <= 0) {
                ped._warFoe.dead = true;
                ped._warFoe.state = 'dead';
                ped._warFoe.group.rotation.z = Math.PI / 2;
                ped._warFoe.group.position.y += 0.25;
              }
            }
          }
        } else {
          ped._wanderT -= dt;
          if (ped._wanderT <= 0) {
            ped._wanderT = 2.5 + this.rng() * 4;
            const a = this.rng() * TAU, rr = 1.5 + this.rng() * 4.5;
            ped._wt = { x: ped._anchor.x + Math.cos(a) * rr, z: ped._anchor.z + Math.sin(a) * rr };
          }
          const dx = ped._wt.x - ped.position.x, dz = ped._wt.z - ped.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.5) {
            sp = 1.1;
            ped.position.x += (dx / dist) * sp * dt;
            ped.position.z += (dz / dist) * sp * dt;
            ped.heading = Math.atan2(dz, dx);
            ped.group.rotation.y = Math.PI / 2 - ped.heading;
          }
        }
        ped.updateAnimation(dt, sp);
        ped.position.y = g.world.groundHeight(ped.position.x, ped.position.z);
      }
    }

    // ---- войны
    if (this.war) {
      const w = this.war;
      const target = this.territories.find((x) => x.id === w.targetId);
      w.timer -= dt;
      let alive = 0;
      for (const a of w.attackers) {
        if (a.dead || a._warDone) continue;
        alive++;
        a._punchCd = Math.max(0, a._punchCd - dt);
        const dx = target.hx - a.position.x, dz = target.hz - a.position.z;
        const dist = Math.hypot(dx, dz) || 1;
        let sp = 0;
        if (dist > 2.6) {
          sp = 3.1;
          a.position.x += (dx / dist) * sp * dt;
          a.position.z += (dz / dist) * sp * dt;
          a.heading = Math.atan2(dz, dx);
          a.group.rotation.y = Math.PI / 2 - a.heading;
        } else if (a._punchCd <= 0) {
          a._punchCd = 1.2;
          a.armR.rotation.x = -1.5;
          if (dist < 5 && this._msgCd <= 0) {
            this._msgCd = 6;
            g.hud.notify(`«${GANG_NAMES[w.attacker]}» штурмуют штаб «${target.name}»! Осталось врагов: ${alive}`);
          }
        }
        // если игрок далеко — атака всё равно идёт по таймеру
        a.updateAnimation(dt, sp);
        a.position.y = g.world.groundHeight(a.position.x, a.position.z);
      }
      if (alive === 0) this._finishWar(true);
      else if (w.timer <= 0) this._finishWar(false);
      return;
    }

    // ---- таймер следующей войны (редко)
    if (onMars) return;
    this.warTimer -= dt;
    if (this.warTimer <= 0) {
      const owned = this.territories.some((x) => x.owner === 'player');
      if (owned) this._startWar();
      else this.warTimer = 60;
    }
  }

  save() {
    const owners = {};
    for (const t of this.territories) owners[t.id] = t.owner;
    return { owners };
  }

  load(data) {
    if (!data || !data.owners) return;
    for (const t of this.territories) {
      const owner = data.owners[t.id];
      if (!owner || owner === t.owner) continue;
      t.owner = owner;
      this._refreshMarker(t);
      this._removeGuards(t);
      this._spawnGuards(t, owner, GUARDS_PER_TERRITORY);
    }
  }

  // данные для приложения «Банда» в телефоне
  gangStatus() {
    return this.territories.map((t) => ({
      id: t.id, name: t.name, gang: t.gang, owner: t.owner,
      owned: t.owner === 'player',
      ownerName: t.owner === 'player' ? 'Таксочки' : (GANG_NAMES[t.owner] || t.owner),
      guards: this._aliveGuards(t),
      x: t.hx, z: t.hz,
    }));
  }

  playerTerritory() {
    return this.territories.find((t) => t.owner === 'player') || this.territories[0];
  }
}
