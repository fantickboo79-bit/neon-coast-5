// gore.js — кровь, ранения, рэгдолл трупов, лужи на асфальте, раздавливание головы машиной
import * as THREE from 'three';

const MAX_CORPSES = 60;
const MAX_POOLS = 90;
const MAX_DROPS = 140;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerpAng = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
};

// скретчи для суставного рэгдолла
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _c = new THREE.Vector3();
const _n = new THREE.Vector3(), _ax = new THREE.Vector3(), _bx = new THREE.Vector3();
const _vA = new THREE.Vector3(), _vB = new THREE.Vector3(), _vRel = new THREE.Vector3();
const _rv = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _vt = new THREE.Vector3();
const _dP = new THREE.Vector3(), _dC = new THREE.Vector3();
const _rq = new THREE.Quaternion(), _rqAxis = new THREE.Vector3();

function makeSplatTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(112,5,9,0.98)');
  grad.addColorStop(0.55, 'rgba(98,4,8,0.93)');
  grad.addColorStop(0.8, 'rgba(80,3,6,0.55)');
  grad.addColorStop(1, 'rgba(64,2,5,0)');
  x.fillStyle = grad;
  x.beginPath();
  x.arc(64, 64, 62, 0, Math.PI * 2);
  x.fill();
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, r = 34 + rnd() * 20, rad = 8 + rnd() * 18;
    const px = 64 + Math.cos(a) * r, py = 64 + Math.sin(a) * r;
    const g2 = x.createRadialGradient(px, py, 1, px, py, rad);
    g2.addColorStop(0, 'rgba(104,5,9,0.9)');
    g2.addColorStop(1, 'rgba(74,2,5,0)');
    x.fillStyle = g2;
    x.beginPath();
    x.arc(px, py, rad, 0, Math.PI * 2);
    x.fill();
  }
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2, r = 44 + rnd() * 16, rad = 1.5 + rnd() * 4;
    x.fillStyle = 'rgba(96,4,8,0.85)';
    x.beginPath();
    x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, rad, 0, Math.PI * 2);
    x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Gore {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.splatTex = makeSplatTexture();
    this.poolMat = new THREE.MeshBasicMaterial({
      map: this.splatTex, transparent: true, opacity: 0.95, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.poolGeo = new THREE.PlaneGeometry(1, 1);
    this.dropGeo = new THREE.SphereGeometry(0.045, 6, 4);
    this.dropMat = new THREE.MeshBasicMaterial({ color: 0xa80c14 });
    this.woundGeo = new THREE.SphereGeometry(0.09, 6, 5);
    this.woundMat = new THREE.MeshBasicMaterial({ color: 0x7a090f });

    this.pools = [];
    this.poolFree = [];
    this.drops = [];
    this.dropPool = [];
    this.corpses = [];
    this.bleeders = [];
    this.tmp = new THREE.Vector3();

    // Прогрев пулов крови: меши и материалы уже в сцене к моменту первого выстрела,
    // иначе шейдеры компилируются на первом попадании и дают фриз.
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(this.poolGeo, this.poolMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.poolFree.push({ mesh });
    }
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this.dropGeo, this.dropMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dropPool.push({ mesh, vel: new THREE.Vector3() });
    }
    const woundWarm = new THREE.Mesh(this.woundGeo, this.woundMat);
    woundWarm.visible = false;
    this.scene.add(woundWarm);
  }

  groundY(x, z) {
    const g = this.game;
    if (g.special && g.special.onMars && z > 450) return 600;
    return g.world.groundHeight(x, z);
  }

  // ------------------------------------------------------------ пул луж

  _spawnPool(x, z, r0, maxR, growTime = 3.5) {
    const gy = this.groundY(x, z);
    let p = this.poolFree.pop();
    if (!p) {
      const mesh = new THREE.Mesh(this.poolGeo, this.poolMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      this.scene.add(mesh);
      p = { mesh };
    }
    p.mesh.visible = true;
    p.mesh.position.set(x, gy + 0.035 + Math.random() * 0.012, z);
    p.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    p.mesh.scale.setScalar(r0);
    p.t = 0; p.r0 = r0; p.maxR = maxR; p.growTime = growTime; p.dead = false;
    this.pools.push(p);
    if (this.pools.length > MAX_POOLS) {
      const old = this.pools.shift();
      old.dead = true;
      old.mesh.visible = false;
      this.poolFree.push(old);
    }
    return p;
  }

  _updatePools(dt) {
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i];
      p.t += dt;
      const k = Math.min(1, p.t / p.growTime);
      const e = 1 - (1 - k) * (1 - k);
      const r = p.r0 + (p.maxR - p.r0) * e;
      p.mesh.scale.setScalar(r);
      if (k >= 1 && p.t > p.growTime + 0.5 && p.done) {
        // лужа остаётся на асфальте, пока её не вытеснят новые
      }
    }
  }

  // ------------------------------------------------------------ капли/брызги

  _spawnDrop(x, y, z, vx, vy, vz, size = 1, life = 2.2) {
    let d = this.dropPool.pop();
    if (!d) {
      const mesh = new THREE.Mesh(this.dropGeo, this.dropMat);
      mesh.frustumCulled = true;
      this.scene.add(mesh);
      d = { mesh, vel: new THREE.Vector3() };
    }
    d.mesh.visible = true;
    d.mesh.position.set(x, y, z);
    d.mesh.scale.setScalar(size);
    d.vel.set(vx, vy, vz);
    d.t = 0;
    d.life = life;
    this.drops.push(d);
    if (this.drops.length > MAX_DROPS) {
      const old = this.drops.shift();
      old.mesh.visible = false;
      this.dropPool.push(old);
    }
  }

  _updateDrops(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.t += dt;
      d.vel.y -= 16 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      const gy = this.groundY(d.mesh.position.x, d.mesh.position.z);
      if (d.t >= d.life || d.mesh.position.y <= gy + 0.03) {
        d.mesh.visible = false;
        this.drops.splice(i, 1);
        this.dropPool.push(d);
      }
    }
  }

  _splash(x, y, z, dir, count, power = 1) {
    const dx = dir ? dir.x : 0, dz = dir ? dir.z : 0;
    for (let i = 0; i < count; i++) {
      const sx = (Math.random() - 0.5) * 2.6 + dx * (1.2 + Math.random() * 2.2);
      const sz = (Math.random() - 0.5) * 2.6 + dz * (1.2 + Math.random() * 2.2);
      const sy = 0.8 + Math.random() * 2.8;
      this._spawnDrop(
        x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.2,
        sx * power, sy * power, sz * power,
        0.8 + Math.random() * 1.1, 1.4 + Math.random() * 0.8
      );
    }
  }

  // ------------------------------------------------------------ ранения и кровь на теле

  _addWound(actor, point) {
    if (!actor.group || !actor.head) return;
    if (!actor._wounds) actor._wounds = [];
    if (actor._wounds.length >= 5) return;
    const pos = actor.group.position;
    const dx = point.x - pos.x, dz = point.z - pos.z;
    const ry = actor.group.rotation.y;
    const c = Math.cos(ry), s = Math.sin(ry);
    const lx = clamp(dx * c - dz * s, -0.24, 0.24);
    const lz = clamp(dx * s + dz * c, -0.2, 0.2);
    const ly = clamp(point.y - pos.y, 0.45, 1.72);
    const m = new THREE.Mesh(this.woundGeo, this.woundMat);
    m.position.set(lx, ly, lz);
    const sc = 0.75 + Math.random() * 0.7;
    m.scale.set(sc, sc * 1.35, sc * 0.6);
    m.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    actor.group.add(m);
    actor._wounds.push(m);
  }

  _registerBleeder(actor, lethal) {
    let b = this.bleeders.find((x) => x.actor === actor);
    if (!b) {
      const gy = this.groundY(actor.position.x, actor.position.z);
      const pool = this._spawnPool(actor.position.x, actor.position.z, 0.1, lethal ? 1.7 : 0.5, lethal ? 4.2 : 2.6);
      b = { actor, t: 0, left: lethal ? 7.5 : 4.5, dropAcc: 0, pool, maxPool: lethal ? 1.9 : 0.65 };
      this.bleeders.push(b);
    } else {
      b.left = Math.max(b.left, lethal ? 7.5 : 4.5);
      if (lethal) b.maxPool = Math.max(b.maxPool, 1.9);
    }
    return b;
  }

  onHit(actor, dmg, dir, point, lethal) {
    if (!actor || actor._noGore) return;
    const pos = actor.position;
    const pt = point || new THREE.Vector3(pos.x, pos.y + 1.15, pos.z);
    const d = dir ? new THREE.Vector3(dir.x, 0, dir.z) : null;
    if (d && d.lengthSq() > 0.0001) d.normalize(); else if (d) d.set(0, 0, 1);
    this._addWound(actor, pt);
    this._splash(pt.x, pt.y, pt.z, d, lethal ? 14 : 7, lethal ? 1.15 : 0.85);
    this._registerBleeder(actor, lethal);
    if (lethal) {
      this._addWound(actor, new THREE.Vector3(pos.x + (Math.random() - 0.5) * 0.3, pos.y + 1.1 + Math.random() * 0.3, pos.z + (Math.random() - 0.5) * 0.3));
    }
  }

  // ------------------------------------------------------------ смерть: суставной рэгдолл (PBD)

  _ragQuatAdd(q, rv) {
    const ang = rv.length();
    if (ang < 1e-9) return;
    _rqAxis.copy(rv).multiplyScalar(1 / ang);
    _rq.setFromAxisAngle(_rqAxis, ang);
    q.premultiply(_rq).normalize();
  }

  _ragImpulse(b, r, imp) {
    b.vel.addScaledVector(imp, b.invMass);
    _rv2.crossVectors(r, imp).multiplyScalar(b.invI);
    b.ang.add(_rv2);
  }

  // сборка суставного рэгдолла из текущей позы актёра: 6 частей (торс, голова, 2 руки, 2 ноги)
  _makeRagdoll(a, vel, opts = {}) {
    const grp = a.group;
    if (!grp) return null;
    if (!a.bodyMesh || !a.armL || !a.armR || !a.legL || !a.legR) return null;
    grp.updateMatrixWorld(true);
    const sc = grp.scale.x || 1;
    const gPos = new THREE.Vector3(), gQuat = new THREE.Quaternion();
    grp.getWorldPosition(gPos);
    grp.getWorldQuaternion(gQuat);

    // снаряжение (фуражки/шлемы/броня), ранения и прочие дети группы переезжают на меш торса
    {
      const keep = new Set([a.bodyMesh, a.head, a.armL, a.armR, a.legL, a.legR]);
      for (const ch of [...grp.children]) {
        if (!keep.has(ch)) a.bodyMesh.add(ch);
      }
    }
    const detached = !!(opts.detached || a.headDetached || !a.head || a.head.parent !== grp);
    // пивот геометрии головы — в центр головы (корректные повороты и сплющивание)
    if (!detached && a.head && !a._headCentered) {
      a._headCentered = true;
      a.head.geometry.translate(0, -1.64, 0);
      for (const ch of a.head.children) ch.position.y -= 1.64;
    }

    const female = !!(a.lookInfo && a.lookInfo.female);
    const sx0 = female ? 0.225 : 0.265;
    const torsoPos = new THREE.Vector3(0, 1.18 * sc, 0).applyQuaternion(gQuat).add(gPos);
    const v0 = vel ? vel.clone() : new THREE.Vector3(0, 5, 0);
    const spinMag = (opts.spin ?? 1) * (4.5 + Math.min(9, Math.abs(v0.y) * 0.8 + v0.length() * 0.4));
    const spinAxis = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.6, Math.random() - 0.5);
    if (spinAxis.lengthSq() < 1e-4) spinAxis.set(1, 0, 0);
    spinAxis.normalize();
    const omega = spinAxis.multiplyScalar(spinMag);

    const bodies = [];
    const mk = (name, pos, quat, mass, invI, samples, r, flail) => {
      const d = pos.clone().sub(torsoPos);
      const b = {
        name, pos: pos.clone(), quat: quat.clone(),
        vel: v0.clone().add(new THREE.Vector3().crossVectors(omega, d)),
        ang: omega.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * flail, (Math.random() - 0.5) * flail, (Math.random() - 0.5) * flail)),
        invMass: 1 / mass, invI, samples, r, contact: false,
      };
      bodies.push(b);
      return b;
    };

    const torso = mk('torso', torsoPos, gQuat, 3.2, 5.5,
      [new THREE.Vector3(0, -0.28 * sc, 0), new THREE.Vector3(0, 0.30 * sc, 0)], 0.2 * sc, 2);
    let head = null;
    if (!detached) {
      const hp = new THREE.Vector3(0, 1.64 * sc, 0).applyQuaternion(gQuat).add(gPos);
      head = mk('head', hp, gQuat, 1.0, 22, [new THREE.Vector3(0, 0, 0)], 0.16 * sc, 3);
    }
    const limb = (name, obj, yOff, mass, invI, r, flail) => {
      const p = new THREE.Vector3(), q = new THREE.Quaternion();
      obj.getWorldPosition(p);
      obj.getWorldQuaternion(q);
      const c = new THREE.Vector3(0, yOff * sc, 0).applyQuaternion(q).add(p);
      return mk(name, c, q, mass, invI,
        [new THREE.Vector3(0, -yOff * sc, 0), new THREE.Vector3(0, yOff * sc, 0)], r * sc, flail);
    };
    const armL = limb('armL', a.armL, -0.25, 0.75, 16, 0.085, 9);
    const armR = limb('armR', a.armR, -0.25, 0.75, 16, 0.085, 9);
    const legL = limb('legL', a.legL, -0.46, 1.35, 7, 0.11, 7);
    const legR = limb('legR', a.legR, -0.46, 1.35, 7, 0.11, 7);

    const joints = [];
    const J = (A, ax, ay, az, B, bx, by, bz, lim) => joints.push({
      A, B,
      a: new THREE.Vector3(ax * sc, ay * sc, az * sc),
      b: new THREE.Vector3(bx * sc, by * sc, bz * sc),
      lim,
    });
    if (head) J(torso, 0, 0.32, 0, head, 0, -0.14, 0, 0.8);
    J(torso, -sx0, 0.24, 0, armL, 0, 0.25, 0, 2.9);
    J(torso, sx0, 0.24, 0, armR, 0, 0.25, 0, 2.9);
    J(torso, -0.1, -0.26, 0, legL, 0, 0.46, 0, 1.75);
    J(torso, 0.1, -0.26, 0, legR, 0, 0.46, 0, 1.75);

    // ближайшие коллайдеры зданий (для отскока от стен)
    const cols = [];
    const wcols = this.game.world && this.game.world.colliders;
    if (wcols) {
      for (const c of wcols) {
        if (c.maxX < torsoPos.x - 7 || c.minX > torsoPos.x + 7 || c.maxZ < torsoPos.z - 7 || c.minZ > torsoPos.z + 7) continue;
        cols.push(c);
        if (cols.length >= 16) break;
      }
    }

    return {
      actor: a, t: 0, rest: false, restT: 0, detached, headCrushed: false, legacy: false,
      bodies, joints, cols, torso, head, armL, armR, legL, legR, sc,
      landed: false, explodeOnLand: !!opts.explode, sleepT: 0, _splashed: false, _exploded: false,
    };
  }

  _ragCollide(rec, b, h) {
    b.contact = false;
    for (const sp of b.samples) {
      _rb.copy(sp).applyQuaternion(b.quat);
      _pA.copy(b.pos).add(_rb);
      const gy = this.groundY(_pA.x, _pA.z);
      const pen = gy + b.r - _pA.y;
      if (pen > 0) {
        b.pos.y += pen;
        _pA.y = gy + b.r;
        b.contact = true;
        _vA.crossVectors(b.ang, _rb).add(b.vel);
        const preVy = _vA.y;
        if (preVy < 0) {
          const e = preVy < -3 ? 0.26 : 0;
          const kn = b.invMass + b.invI * (_rb.x * _rb.x + _rb.z * _rb.z);
          const jn = -(1 + e) * preVy / kn;
          _rv.set(0, jn, 0);
          this._ragImpulse(b, _rb, _rv);
          _vA.crossVectors(b.ang, _rb).add(b.vel);
          _vt.set(_vA.x, 0, _vA.z);
          const vt = _vt.length();
          if (vt > 1e-4) {
            _vt.multiplyScalar(-1 / vt);
            _ax.crossVectors(_rb, _vt);
            const kt = b.invMass + b.invI * _ax.lengthSq();
            const jt = Math.min(vt / kt, 0.55 * jn);
            _rv.copy(_vt).multiplyScalar(jt);
            this._ragImpulse(b, _rb, _rv);
          }
        }
        if (!rec.landed && preVy < -2.2) rec.landed = true;
      }
      for (const c of rec.cols) {
        const minY = c.minY || 0;
        if (_pA.y + b.r < minY || _pA.y - b.r > c.top) continue;
        const minX = c.minX - b.r, maxX = c.maxX + b.r, minZ = c.minZ - b.r, maxZ = c.maxZ + b.r;
        if (_pA.x <= minX || _pA.x >= maxX || _pA.z <= minZ || _pA.z >= maxZ) continue;
        const px1 = _pA.x - minX, px2 = maxX - _pA.x, pz1 = _pA.z - minZ, pz2 = maxZ - _pA.z;
        const py = (c.top + b.r) - _pA.y;
        let best = px1, nx = -1, nz = 0, ny = 0;
        if (px2 < best) { best = px2; nx = 1; nz = 0; ny = 0; }
        if (pz1 < best) { best = pz1; nx = 0; nz = -1; ny = 0; }
        if (pz2 < best) { best = pz2; nx = 0; nz = 1; ny = 0; }
        if (py < best && py > 0) { best = py; nx = 0; nz = 0; ny = 1; }
        b.pos.x += nx * best; b.pos.y += ny * best; b.pos.z += nz * best;
        const vn = b.vel.x * nx + b.vel.y * ny + b.vel.z * nz;
        if (vn < 0) {
          b.vel.x -= nx * vn * 1.15; b.vel.y -= ny * vn * 1.15; b.vel.z -= nz * vn * 1.15;
        }
      }
    }
  }

  _ragStep(rec, dt) {
    const steps = Math.max(1, Math.min(4, Math.ceil(dt / 0.0083)));
    const h = dt / steps;
    const g = 24;
    for (let s = 0; s < steps; s++) {
      for (const b of rec.bodies) {
        b.vel.y -= g * h;
        b.vel.multiplyScalar(1 - 0.06 * h);
        b.ang.multiplyScalar(1 - 0.5 * h);
        if (rec.landed) {
          // после первого касания земли гасим остаточное болтание, чтобы корпус быстро улёгся
          b.vel.multiplyScalar(Math.max(0, 1 - 1.6 * h));
          b.ang.multiplyScalar(Math.max(0, 1 - 4.0 * h));
        }
        b.pos.addScaledVector(b.vel, h);
        _rq.set(b.ang.x, b.ang.y, b.ang.z, 0).multiply(b.quat);
        b.quat.x += 0.5 * h * _rq.x;
        b.quat.y += 0.5 * h * _rq.y;
        b.quat.z += 0.5 * h * _rq.z;
        b.quat.w += 0.5 * h * _rq.w;
        b.quat.normalize();
      }
      for (let it = 0; it < 6; it++) {
        for (const j of rec.joints) {
          const A = j.A, B = j.B;
          _ra.copy(j.a).applyQuaternion(A.quat);
          _rb.copy(j.b).applyQuaternion(B.quat);
          _pA.copy(A.pos).add(_ra);
          _pB.copy(B.pos).add(_rb);
          _c.subVectors(_pB, _pA);
          const dist = _c.length();
          if (dist > 1e-7) {
            _n.copy(_c).multiplyScalar(1 / dist);
            _ax.crossVectors(_ra, _n);
            _bx.crossVectors(_rb, _n);
            const wA = A.invMass + A.invI * _ax.lengthSq();
            const wB = B.invMass + B.invI * _bx.lengthSq();
            const lam = dist / (wA + wB);
            A.pos.addScaledVector(_n, lam * A.invMass);
            B.pos.addScaledVector(_n, -lam * B.invMass);
            _rv.copy(_ax).multiplyScalar(lam * A.invI);
            this._ragQuatAdd(A.quat, _rv);
            _rv.copy(_bx).multiplyScalar(-lam * B.invI);
            this._ragQuatAdd(B.quat, _rv);
          }
          // гасим относительную скорость по оси сустава
          _ra.copy(j.a).applyQuaternion(A.quat);
          _rb.copy(j.b).applyQuaternion(B.quat);
          _pA.copy(A.pos).add(_ra);
          _pB.copy(B.pos).add(_rb);
          _c.subVectors(_pB, _pA);
          const d2 = _c.length();
          if (d2 > 1e-7) {
            _n.copy(_c).multiplyScalar(1 / d2);
            _vA.crossVectors(A.ang, _ra).add(A.vel);
            _vB.crossVectors(B.ang, _rb).add(B.vel);
            _vRel.subVectors(_vB, _vA);
            const vn = _vRel.dot(_n);
            _ax.crossVectors(_ra, _n);
            _bx.crossVectors(_rb, _n);
            const K = A.invMass + B.invMass + A.invI * _ax.lengthSq() + B.invI * _bx.lengthSq();
            if (K > 1e-9) {
              const lv = -vn / K;
              _rv.copy(_n).multiplyScalar(lv);
              A.vel.addScaledVector(_rv, -A.invMass);
              B.vel.addScaledVector(_rv, B.invMass);
              _vA.crossVectors(_ra, _rv).multiplyScalar(-A.invI);
              A.ang.add(_vA);
              _vB.crossVectors(_rb, _rv).multiplyScalar(B.invI);
              B.ang.add(_vB);
            }
          }
        }
      }
      // конусные ограничения суставов
      for (const j of rec.joints) {
        if (!j.lim) continue;
        const A = j.A, B = j.B;
        _dP.set(0, 1, 0).applyQuaternion(A.quat);
        _dC.set(0, 1, 0).applyQuaternion(B.quat);
        const cos = Math.max(-1, Math.min(1, _dP.dot(_dC)));
        const ang = Math.acos(cos);
        if (ang > j.lim) {
          _ax.crossVectors(_dC, _dP);
          if (_ax.lengthSq() > 1e-6) {
            _ax.normalize();
            _rv.copy(_ax).multiplyScalar((ang - j.lim) * 0.5);
            this._ragQuatAdd(B.quat, _rv);
            const wv = B.ang.dot(_ax);
            if (wv < 0) B.ang.addScaledVector(_ax, -wv * 0.5);
          }
        }
      }
      for (const b of rec.bodies) this._ragCollide(rec, b, h);
    }
  }

  _syncRagdoll(a, c) {
    const grp = a.group;
    const T = c.torso, sc = c.sc || 1;
    grp.position.copy(T.pos);
    grp.quaternion.identity();
    const inv = 1 / sc;
    if (a.bodyMesh) {
      _rv.set(0, -1.18 * sc, 0).applyQuaternion(T.quat).multiplyScalar(inv);
      a.bodyMesh.position.copy(_rv);
      a.bodyMesh.quaternion.copy(T.quat);
    }
    if (c.head && a.head && a.head.parent === grp) {
      a.head.position.copy(c.head.pos).sub(T.pos).multiplyScalar(inv);
      a.head.quaternion.copy(c.head.quat);
    }
    const setLimb = (obj, b, yOff) => {
      if (!obj || !b) return;
      _rv.set(0, yOff * sc, 0).applyQuaternion(b.quat).add(b.pos).sub(T.pos).multiplyScalar(inv);
      obj.position.copy(_rv);
      obj.quaternion.copy(b.quat);
    };
    setLimb(a.armL, c.armL, 0.25);
    setLimb(a.armR, c.armR, 0.25);
    setLimb(a.legL, c.legL, 0.46);
    setLimb(a.legR, c.legR, 0.46);
  }

  startRagdoll(actor, opts = {}) {
    if (!actor || actor._noGore) return null;
    const rec = this._makeRagdoll(actor, opts.vel || null, {
      detached: !!opts.detached, explode: !!opts.explode, spin: opts.spin ?? 1,
    });
    if (!rec) return null;
    actor._corpse = rec;
    this.corpses.push(rec);
    while (this.corpses.length > MAX_CORPSES) this._retireCorpse(this.corpses.shift());
    this._syncRagdoll(actor, rec);
    return rec;
  }

  onDeath(actor, dmg, dir, point, detached = false) {
    if (!actor || actor._noGore) return;
    this.onHit(actor, dmg, dir, point, true);
    let dx = 0, dz = 0;
    if (dir && (dir.x || dir.z)) {
      const l = Math.hypot(dir.x, dir.z) || 1;
      dx = dir.x / l; dz = dir.z / l;
    } else {
      const a = Math.random() * Math.PI * 2;
      dx = Math.cos(a); dz = Math.sin(a);
    }
    const power = clamp(4.2 + dmg * 0.018, 4.4, 11);
    const up = clamp(3.0 + dmg * 0.011, 3.2, 6.8);
    const vel = new THREE.Vector3(
      dx * power + (Math.random() - 0.5) * 1.6,
      up,
      dz * power + (Math.random() - 0.5) * 1.6
    );
    const rec = this._makeRagdoll(actor, vel, { detached, spin: 1 });
    if (!rec) {
      // запасной вариант для нестандартных моделей без конечностей
      const legacy = {
        actor, vel, t: 0, rest: false, restT: 0, detached, legacy: true,
        spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 9),
        settleZ: (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2), headCrushed: false,
      };
      actor._corpse = legacy;
      this.corpses.push(legacy);
      while (this.corpses.length > MAX_CORPSES) this._retireCorpse(this.corpses.shift());
      return;
    }
    actor._corpse = rec;
    this.corpses.push(rec);
    while (this.corpses.length > MAX_CORPSES) this._retireCorpse(this.corpses.shift());
    this._syncRagdoll(actor, rec);
  }

  _retireCorpse(c) {
    const a = c.actor;
    if (!a) return;
    if (a.dispose) a.dispose(this.game.scene);
    else if (a.group && a.group.parent) a.group.parent.remove(a.group);
    const g = this.game;
    const gi = g.peds.indexOf(a);
    if (gi >= 0) g.peds.splice(gi, 1);
    const ci = g.cops.indexOf(a);
    if (ci >= 0) g.cops.splice(ci, 1);
    const bi = this.bleeders.findIndex((b) => b.actor === a);
    if (bi >= 0) this.bleeders.splice(bi, 1);
    a._corpse = null;
  }

  _updateLegacyCorpse(c, dt, idx) {
    const a = c.actor, grp = a.group;
    c.t += dt;
    if (!c.rest) {
      c.vel.y -= 22 * dt;
      grp.position.addScaledVector(c.vel, dt);
      grp.rotation.x += c.spin.x * dt;
      grp.rotation.y += c.spin.y * dt;
      grp.rotation.z += c.spin.z * dt;
      const gy = this.groundY(grp.position.x, grp.position.z);
      if (grp.position.y <= gy + 0.12 && c.vel.y < 0) {
        grp.position.y = gy + 0.12;
        if (c.vel.y < -3.4) {
          c.vel.y = -c.vel.y * 0.27;
          c.vel.x *= 0.52; c.vel.z *= 0.52;
          c.spin.multiplyScalar(0.5);
          this._splash(grp.position.x, gy + 0.08, grp.position.z, null, 4, 0.6);
        } else {
          c.rest = true; c.restT = 0; c.spin.set(0, 0, 0);
        }
      }
    } else {
      c.restT += dt;
      const k = Math.min(1, dt * 9);
      grp.rotation.x = lerpAng(grp.rotation.x, 0, k);
      grp.rotation.z = lerpAng(grp.rotation.z, c.settleZ, k);
      const gy = this.groundY(grp.position.x, grp.position.z);
      grp.position.y += (gy + 0.27 - grp.position.y) * Math.min(1, dt * 12);
    }
  }

  _updateCorpses(dt) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      const a = c.actor;
      if (!a || !a.group) { this.corpses.splice(i, 1); continue; }
      if (!a.group.parent) { this.corpses.splice(i, 1); continue; }
      if (c.legacy) { this._updateLegacyCorpse(c, dt, i); continue; }
      c.t += dt;
      if (c.rest) continue;
      const h = Math.min(dt, 0.05);
      this._ragStep(c, h);
      if (c.landed && !c._splashed) {
        c._splashed = true;
        this._splash(c.torso.pos.x, this.groundY(c.torso.pos.x, c.torso.pos.z) + 0.08, c.torso.pos.z, null, 5, 0.7);
      }
      if (c.landed && c.explodeOnLand && !c._exploded) {
        c._exploded = true;
        const pos = c.torso.pos.clone(); pos.y += 0.5;
        this._retireCorpse(c);
        this.corpses.splice(i, 1);
        if (this.game.spawnExplosion) this.game.spawnExplosion(pos, 5.5, 110, true);
        continue;
      }
      this._syncRagdoll(a, c);
      // засыпание, когда корпус улёгся
      let ke = 0;
      for (const b of c.bodies) ke = Math.max(ke, b.vel.length() + b.ang.length() * 0.25);
      if (c.landed && (ke < 0.7 || c.t > 6.5)) c.sleepT += h; else c.sleepT = 0;
      if (c.sleepT > 0.45 || c.t > 9) {
        c.rest = true;
        for (const b of c.bodies) { b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); }
        this._syncRagdoll(a, c);
        const b = this.bleeders.find((x) => x.actor === a);
        if (b && b.pool) {
          const gy = this.groundY(c.torso.pos.x, c.torso.pos.z);
          b.pool.mesh.position.x = c.torso.pos.x;
          b.pool.mesh.position.z = c.torso.pos.z;
          b.pool.mesh.position.y = gy + 0.036;
          b.pool.maxR = Math.max(b.pool.maxR, 1.9);
        }
      }
    }
  }

  // ------------------------------------------------------------ капли из раны и рост лужи

  _drip(a, b) {
    const pos = a.group.position;
    const x = pos.x + (Math.random() - 0.5) * 0.3;
    const z = pos.z + (Math.random() - 0.5) * 0.3;
    const y = pos.y + (a.dead ? 0.35 + Math.random() * 0.25 : 0.75 + Math.random() * 0.7);
    this._spawnDrop(x, y, z, (Math.random() - 0.5) * 0.25, -0.6, (Math.random() - 0.5) * 0.25, 0.8 + Math.random() * 0.5, 1.2);
    if (b.pool && !b.pool.dead) {
      const gy = this.groundY(pos.x, pos.z);
      b.pool.mesh.position.x = pos.x;
      b.pool.mesh.position.z = pos.z;
      b.pool.mesh.position.y = gy + 0.036;
      b.pool.maxR = Math.min(b.maxPool, b.pool.maxR + 0.045);
      b.pool.growTime = Math.max(0.4, b.pool.growTime * 0.75);
    }
  }

  _updateBleeders(dt) {
    for (let i = this.bleeders.length - 1; i >= 0; i--) {
      const b = this.bleeders[i];
      const a = b.actor;
      if (!a || !a.group || !a.group.parent) { this.bleeders.splice(i, 1); continue; }
      b.t += dt;
      b.dropAcc += dt;
      if (b.left > 0) {
        b.left -= dt;
        const interval = a.dead ? 0.24 : 0.42;
        if (b.dropAcc >= interval) {
          b.dropAcc = 0;
          this._drip(a, b);
        }
      } else if (b.t < 16 && b.dropAcc > 1.7) {
        b.dropAcc = 0;
        this._drip(a, b);
      }
    }
  }

  // ------------------------------------------------------------ раздавливание головы машиной

  crushHead(c, hp) {
    if (c.headCrushed) return;
    c.headCrushed = true;
    const a = c.actor;
    if (a.head && a.head.parent === a.group) {
      a.head.scale.set(1.4, 0.1, 1.4);
      if (!a._headCentered) a.head.position.y -= 0.02;
    }
    for (let i = 0; i < 16; i++) {
      const ang = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 3.2;
      this._spawnDrop(hp.x, hp.y + 0.1, hp.z, Math.cos(ang) * sp, 1.2 + Math.random() * 2.6, Math.sin(ang) * sp, 1.1 + Math.random() * 1.3, 0.9 + Math.random() * 0.7);
    }
    this._spawnPool(hp.x, hp.z, 0.35, 1.5 + Math.random() * 0.5, 1.4);
    this.game.audio.squish?.();
    this.game.audio.hit?.();
  }

  _updateHeadCrush() {
    const g = this.game;
    if (!this.corpses.length) return;
    const vehicles = g.allCars ? g.allCars() : [];
    for (const tk of [g.personalTank, g.tank]) if (tk && !tk.wrecked && Math.abs(tk.speed || 0) > 2) vehicles.push(tk);
    if (!vehicles.length) return;
    for (const car of vehicles) {
      const sp = Math.abs(car.speed || 0);
      if (sp < 2.2) continue;
      const cp = car.group.position;
      const heading = car.heading || 0;
      const ch = Math.cos(heading), sh = Math.sin(heading);
      const halfL = ((car.spec && car.spec.l) || 4.5) * 0.5 + 0.35;
      const halfW = ((car.spec && car.spec.w) || 2.0) * 0.5 + 0.2;
      for (const c of this.corpses) {
        if (c.headCrushed || c.detached) continue;
        const a = c.actor;
        const gp = a.group.position;
        const dx = gp.x - cp.x, dz = gp.z - cp.z;
        if (dx * dx + dz * dz > 8.5) continue;
        let hx = gp.x, hy = gp.y + 0.3, hz = gp.z;
        if (c.head && c.head.pos) {
          hx = c.head.pos.x; hy = c.head.pos.y; hz = c.head.pos.z;
        } else if (a.head && a.head.parent === a.group) {
          a.group.updateMatrixWorld();
          a.head.getWorldPosition(this.tmp);
          hx = this.tmp.x; hy = this.tmp.y; hz = this.tmp.z;
        }
        const rx = hx - cp.x, rz = hz - cp.z;
        const lx = rx * ch + rz * sh;
        const lz = -rx * sh + rz * ch;
        if (Math.abs(lx) < halfL && Math.abs(lz) < halfW && Math.abs(hy - cp.y) < 2.4) {
          this.crushHead(c, this.tmp.set(hx, hy, hz));
        }
      }
    }
  }

  update(dt) {
    this._updateCorpses(dt);
    this._updateBleeders(dt);
    this._updateHeadCrush();
    this._updateDrops(dt);
    this._updatePools(dt);
  }
}
