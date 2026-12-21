// sky.js — объёмные облака и периодические пассажирские боинги, которые можно сбить
import * as THREE from 'three';

function makeCloudTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const puffs = [
    [128, 150, 86], [82, 156, 58], [176, 156, 62], [108, 124, 56],
    [152, 120, 54], [128, 172, 74], [58, 172, 38], [200, 172, 38],
  ];
  for (const [x, y, r] of puffs) {
    const gr = g.createRadialGradient(x, y - r * 0.15, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.96)');
    gr.addColorStop(0.5, 'rgba(244,249,255,0.62)');
    gr.addColorStop(0.82, 'rgba(228,240,255,0.2)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeWindowTexture() {
  const W = 512, H = 32;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#18233a';
  g.fillRect(0, 0, W, H);
  // ряд светящихся иллюминаторов + тёмные силуэты пассажиров
  for (let x = 8; x < W - 10; x += 13) {
    g.fillStyle = '#ffe9a8';
    g.beginPath();
    g.roundRect(x, 8, 8, 15, 3);
    g.fill();
    if (Math.random() < 0.55) {
      g.fillStyle = 'rgba(40,30,24,0.72)';
      g.beginPath();
      g.arc(x + 4, 17 + Math.random() * 2, 3, 0, Math.PI * 2);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(1, 1);
  return t;
}

function buildBoeing(windowTex) {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f5f9, roughness: 0.42, metalness: 0.22 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x1f5fb8, roughness: 0.4, metalness: 0.35 });
  const cyan = new THREE.MeshStandardMaterial({ color: 0x35c7e8, roughness: 0.35, metalness: 0.35, emissive: 0x0a4a5e, emissiveIntensity: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1f28, roughness: 0.55, metalness: 0.5 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    return m;
  };
  // фюзеляж (ось вдоль X, нос в +X)
  add(new THREE.CylinderGeometry(2.15, 2.15, 34, 16, 1, false), white, 0, 0, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(2.19, 2.19, 3.2, 16, 1, false), blue, 0.5, 0, 0, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(2.19, 2.19, 0.9, 16, 1, false), cyan, -1.4, 0, 0, 0, 0, Math.PI / 2);
  // нос и хвост
  add(new THREE.ConeGeometry(2.15, 6.4, 16), white, 20.1, 0, 0, 0, 0, -Math.PI / 2);
  add(new THREE.ConeGeometry(2.15, 8.2, 16), white, -21.0, 0.7, 0, 0, 0, Math.PI / 2);
  // кабина пилотов
  add(new THREE.BoxGeometry(0.5, 0.95, 2.7), dark, 19.0, 1.05, 0, 0, 0, -0.28);
  // крылья (стреловидные) + корневые обтекатели, чтобы крыло не отрывалось от фюзеляжа
  add(new THREE.BoxGeometry(7.4, 0.34, 37), white, -2.4, -0.32, 0, 0, -0.34, 0);
  add(new THREE.BoxGeometry(1.6, 0.42, 37.4), cyan, -4.6, -0.36, 0, 0, -0.34, 0);
  for (const sz of [-1, 1]) {
    add(new THREE.BoxGeometry(5.6, 1.25, 2.6), white, 0.2, -0.35, sz * 2.0, 0, -0.34, 0);
    add(new THREE.BoxGeometry(1.2, 1.0, 2.0), cyan, 0.6, -0.35, sz * 2.0, 0, -0.34, 0);
    // пилон двигателя
    add(new THREE.BoxGeometry(3.2, 0.9, 0.6), white, 1.0, -1.0, sz * 7.4, 0, 0, 0);
  }
  // законцовки крыльев
  for (const sz of [-1, 1]) {
    add(new THREE.BoxGeometry(1.3, 2.3, 0.26), blue, -8.6, 0.55, sz * 17.9, 0, 0, 0.2);
  }
  // стабилизаторы и киль
  add(new THREE.BoxGeometry(4.2, 0.24, 12.6), white, -19.4, 1.0, 0, 0, -0.32, 0);
  add(new THREE.BoxGeometry(4.6, 10.2, 0.36), blue, -19.6, 5.8, 0, 0, 0, 0.42);
  add(new THREE.BoxGeometry(4.4, 2.2, 0.4), white, -17.4, 3.4, 0, 0, 0, 0.42);
  // двигатели под крыльями
  for (const sz of [-1, 1]) {
    add(new THREE.CylinderGeometry(1.18, 1.02, 4.6, 12), white, 1.2, -1.85, sz * 7.4, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(1.22, 1.22, 0.5, 12), dark, 3.3, -1.85, sz * 7.4, 0, 0, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.92, 0.7, 0.6, 12), dark, -1.0, -1.85, sz * 7.4, 0, 0, Math.PI / 2);
  }
  // светящиеся окна по бортам
  const winMat = new THREE.MeshBasicMaterial({ map: windowTex, toneMapped: false });
  const wGeo = new THREE.PlaneGeometry(28, 0.86);
  const wL = new THREE.Mesh(wGeo, winMat);
  wL.position.set(0.6, 0.62, 2.17);
  g.add(wL);
  const wR = new THREE.Mesh(wGeo, winMat);
  wR.position.set(0.6, 0.62, -2.17);
  wR.rotation.y = Math.PI;
  g.add(wR);
  // проблесковые огни
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false }));
  beacon.position.set(-2.5, 1.45, 0);
  g.add(beacon);
  const beacon2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0x6dffb0, toneMapped: false }));
  beacon2.position.set(-8.6, 1.5, 17.9);
  g.add(beacon2);
  g.userData.beacon = beacon;
  g.userData.beacon2 = beacon2;
  return g;
}

export class SkySystem {
  constructor(game) {
    this.game = game;
    this.built = false;
    this.clouds = [];
    this.airliners = [];
    this.spawnTimer = 4;
    this.cloudTex = null;
    this.windowTex = null;
    this.cloudMatA = null;
    this.cloudMatB = null;
    this.wind = 3.2;
  }

  build() {
    if (this.built) return;
    this.built = true;
    const scene = this.game.scene;
    this.cloudTex = makeCloudTexture();
    this.windowTex = makeWindowTexture();
    this.cloudMatA = new THREE.SpriteMaterial({
      map: this.cloudTex, transparent: true, opacity: 0.88, depthWrite: false, fog: false, toneMapped: false,
    });
    this.cloudMatB = new THREE.SpriteMaterial({
      map: this.cloudTex, transparent: true, opacity: 0.62, depthWrite: false, fog: false, toneMapped: false, color: 0xeaf2ff,
    });
    // Clouds stay enabled on mobile too. Their texture is a plain alpha canvas;
    // the old "black sky" came from autoDegrade hiding the cloud group and
    // shrinking camera.far below the sky dome — not from the sprites.
    const mobile = !!this.game.isMobile;
    this.cloudTex.needsUpdate = true;
    const group = new THREE.Group();
    group.name = 'clouds';
    const count = mobile ? 26 : 42;
    const spread = mobile ? 300 : 1100;
    for (let i = 0; i < count; i++) {
      const mat = i % 3 === 0 ? this.cloudMatB : this.cloudMatA;
      const sp = new THREE.Sprite(mat);
      const cluster = i % 2 === 0;
      const x = (Math.random() - 0.5) * 2 * spread;
      const z = (Math.random() - 0.5) * 2 * spread;
      const y = mobile ? 118 + Math.random() * 62 : 135 + Math.random() * 140;
      const s = mobile
        ? (cluster ? 80 + Math.random() * 55 : 45 + Math.random() * 40)
        : (cluster ? 130 + Math.random() * 130 : 70 + Math.random() * 80);
      sp.position.set(x, y, z);
      sp.scale.set(s * 1.9, s * (cluster ? 0.72 : 0.55), 1);
      group.add(sp);
      this.clouds.push({ sprite: sp, speed: 0.6 + Math.random() * 0.9, drift: 0 });
    }
    scene.add(group);
    this.group = group;
  }

  spawnAirliner() {
    const g = this.game;
    const ang = Math.random() * Math.PI * 2;
    const r = 1150;
    const cx = 0, cz = 0;
    const sx = cx + Math.cos(ang) * r, sz = cz + Math.sin(ang) * r;
    // пролёт мимо центра города с небольшим смещением
    const off = (Math.random() - 0.5) * 420;
    const tx = -Math.cos(ang) * 1150 - Math.sin(ang) * off;
    const tz = -Math.sin(ang) * 1150 + Math.cos(ang) * off;
    const dx = tx - sx, dz = tz - sz;
    const len = Math.hypot(dx, dz) || 1;
    const nx = dx / len, nz = dz / len;
    const alt = 128 + Math.random() * 95;
    const speed = 36 + Math.random() * 14;
    const group = buildBoeing(this.windowTex);
    group.position.set(sx, alt, sz);
    group.rotation.y = Math.atan2(-nz, nx);
    group.scale.setScalar(1.15);
    g.scene.add(group);
    const a = {
      group,
      dir: new THREE.Vector3(nx, 0, nz),
      speed,
      baseAlt: alt,
      health: 280,
      maxHealth: 280,
      wrecked: false,
      dead: false,
      fallV: 0,
      spinT: 0,
      smokeT: 0,
      life: 0,
      bobbing: Math.random() * 10,
    };
    this.airliners.push(a);
    return a;
  }

  damageAirliner(a, dmg, byPlayer = true) {
    if (!a || a.wrecked || a.dead || dmg <= 0) return;
    a.health -= dmg;
    if (a.health > 0) return;
    a.health = 0;
    a.wrecked = true;
    a.fallV = 4;
    a.spinT = 0;
    const g = this.game;
    g.hud.notify('✈ БОИНГ СБИТ! Падает!');
    g.audio.explosionBig?.();
    g.camShake = Math.max(g.camShake || 0, 0.35);
  }

  update(dt) {
    const g = this.game;
    if (!this.built) this.build();
    if (!g.started) return;
    const focus = g.player ? g.player.position : { x: 0, z: 0 };

    // облака: дрейф + заворачивание по миру (не вокруг игрока — иначе плывут при движении камеры)
    // Clouds: sprites keep working on mobile; wrap them around the player and
    // keep the cluster inside camera.far so they never clip into black quads.
    const mobileClouds = !!g.isMobile;
    const spread = mobileClouds ? 300 : 1400;
    for (const c of this.clouds) {
      const sp = c.sprite;
      sp.position.x += this.wind * c.speed * dt;
      if (sp.position.x > focus.x + spread) sp.position.x -= spread * 2;
      if (sp.position.x < focus.x - spread) sp.position.x += spread * 2;
      if (sp.position.z > focus.z + spread) sp.position.z -= spread * 2;
      if (sp.position.z < focus.z - spread) sp.position.z += spread * 2;
    }
    void focus;

    // спавн боингов
    this.spawnTimer -= dt;
    const alive = this.airliners.filter((a) => !a.dead && !a.wrecked).length;
    if (this.spawnTimer <= 0 && alive < 2) {
      this.spawnTimer = 24 + Math.random() * 16;
      this.spawnAirliner();
    }

    for (let i = this.airliners.length - 1; i >= 0; i--) {
      const a = this.airliners[i];
      a.life += dt;
      const grp = a.group;
      if (a.wrecked) {
        a.spinT += dt;
        a.fallV = Math.min(60, a.fallV + 14 * dt);
        grp.position.x += a.dir.x * a.speed * 0.45 * dt;
        grp.position.z += a.dir.z * a.speed * 0.45 * dt;
        grp.position.y -= a.fallV * dt;
        grp.rotation.z += dt * 1.8;
        grp.rotation.x += dt * 0.55;
        grp.rotation.y += dt * 0.7;
        a.smokeT -= dt;
        if (a.smokeT <= 0) {
          a.smokeT = 0.12;
          g.spawnExplosion(grp.position.clone(), 2.2, 0, false);
        }
        if (grp.position.y <= 4) {
          const pos = grp.position.clone();
          pos.y = Math.max(2, g.world.groundHeight(pos.x, pos.z) + 2);
          g.spawnExplosion(pos, 20, 130, true);
          g.camShake = Math.max(g.camShake || 0, 0.8);
          g.scene.remove(grp);
          a.dead = true;
          this.airliners.splice(i, 1);
          g.hud.notify('Обломки боинга рухнули на землю!');
          continue;
        }
      } else {
        a.bobbing += dt;
        grp.position.x += a.dir.x * a.speed * dt;
        grp.position.z += a.dir.z * a.speed * dt;
        grp.position.y = a.baseAlt + Math.sin(a.bobbing * 0.4) * 2.2;
        const bc = grp.userData.beacon, bc2 = grp.userData.beacon2;
        if (bc) bc.visible = Math.sin(a.life * 6) > 0;
        if (bc2) bc2.visible = Math.sin(a.life * 6 + Math.PI) > 0;
        // ушёл за край карты — убираем
        const dist = Math.hypot(grp.position.x, grp.position.z);
        if (dist > 1350) {
          g.scene.remove(grp);
          a.dead = true;
          this.airliners.splice(i, 1);
        }
      }
    }
  }
}
