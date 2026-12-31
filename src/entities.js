import * as THREE from 'three';
import {
  TAU, PLAY_RADIUS, clamp, clamp01, lerp, damp, angleDelta, smoothstep, randRange, makeSparkTexture,
} from './utils.js';
import { groundHeight } from './world.js';

/* ==========================================================================
   Configurations des serpents
   ========================================================================== */

export const PLAYER_CONFIG = {
  id: 'player',
  name: 'Naga',
  color: '#49f1df',
  accent: '#ffe08a',
  hp: 100,
  speed: 8.7,
  turnRate: 2.45,
  segments: 14,
  radius: 0.73,
  tier: 0,
  reward: 0,
  damage: 0,
};

export const RIVAL_ROSTER = [
  {
    id: 'vipere', name: 'Vipère Émeraude', color: '#55dc7b', accent: '#f2e386',
    hp: 58, speed: 6.15, turnRate: 2.18, segments: 12, tier: 1,
    aggression: 0.6, courage: 0.76, reward: 140, damage: 9,
  },
  {
    id: 'cobra', name: "Cobra d'Ambre", color: '#ffb03c', accent: '#fff1b5',
    hp: 76, speed: 7.0, turnRate: 2.3, segments: 14, tier: 2,
    aggression: 0.93, courage: 0.86, reward: 190, damage: 11,
  },
  {
    id: 'boa', name: 'Boa Azur', color: '#3fa9ff', accent: '#b9f2ff',
    hp: 98, speed: 5.8, turnRate: 1.98, segments: 17, tier: 2,
    aggression: 0.38, courage: 0.42, reward: 240, damage: 12,
  },
  {
    id: 'vouivre', name: 'Vouivre Pourpre', color: '#c064ff', accent: '#ffc9f2',
    hp: 122, speed: 6.6, turnRate: 2.2, segments: 19, tier: 3,
    aggression: 0.78, courage: 0.78, reward: 300, damage: 14,
  },
  {
    id: 'basilic', name: "Basilic d'Obsidienne", color: '#ff5266', accent: '#ffd27a',
    hp: 156, speed: 6.9, turnRate: 2.08, segments: 23, tier: 4,
    aggression: 0.86, courage: 0.95, reward: 400, damage: 16,
  },
  {
    id: 'mamba', name: 'Mamba Solaire', color: '#ffd93f', accent: '#fffbe0',
    hp: 70, speed: 7.5, turnRate: 2.46, segments: 13, tier: 2,
    aggression: 0.96, courage: 0.82, reward: 210, damage: 11,
  },
  {
    id: 'anaconda', name: 'Anaconda des Brumes', color: '#48d8c5', accent: '#dcfff8',
    hp: 132, speed: 5.6, turnRate: 1.92, segments: 21, tier: 3,
    aggression: 0.36, courage: 0.5, reward: 320, damage: 13,
  },
  {
    id: 'naga', name: 'Naga Crépusculaire', color: '#ff64ae', accent: '#ffd4e9',
    hp: 104, speed: 6.7, turnRate: 2.26, segments: 18, tier: 3,
    aggression: 0.72, courage: 0.7, reward: 280, damage: 13,
  },
];

/* ==========================================================================
   Ressources partagées des serpents
   ========================================================================== */

let snakeAssets = null;

function getSnakeAssets() {
  if (!snakeAssets) {
    snakeAssets = {
      bodyGeo: new THREE.SphereGeometry(1, 14, 10),
      spineGeo: new THREE.OctahedronGeometry(1, 0),
      headGeo: new THREE.SphereGeometry(1, 18, 14),
      eyeGeo: new THREE.SphereGeometry(1, 12, 8),
      fangGeo: new THREE.ConeGeometry(0.1, 0.38, 6),
      hornGeo: new THREE.OctahedronGeometry(1, 0),
      scleraMat: new THREE.MeshStandardMaterial({ color: '#fff5d8', emissive: '#ffd07a', emissiveIntensity: 0.9, roughness: 0.25 }),
      pupilMat: new THREE.MeshBasicMaterial({ color: '#06100f' }),
      fangMat: new THREE.MeshStandardMaterial({ color: '#fff8e6', roughness: 0.3, emissive: '#ffe6b0', emissiveIntensity: 0.25 }),
    };
  }
  return snakeAssets;
}

const _dummy = new THREE.Object3D();
const _spineDummy = new THREE.Object3D();
const _color = new THREE.Color();

/* ==========================================================================
   Snake — corps segmenté, tête sculptée, rendu instancié
   ========================================================================== */

export class Snake {
  constructor({ scene, config, isPlayer = false, glowTexture }) {
    this.scene = scene;
    this.isPlayer = isPlayer;
    this.glowTexture = glowTexture;
    this.maxSegments = isPlayer ? 78 : 32;

    this.segX = new Float32Array(this.maxSegments);
    this.segZ = new Float32Array(this.maxSegments);

    const assets = getSnakeAssets();
    this.assets = assets;

    this.color = new THREE.Color();
    this.accent = new THREE.Color();
    this.baseRadius = 0.72;
    this.radius = 0.72;
    this.spacing = 0.52;
    this.initialSegments = 14;

    this.x = 0;
    this.z = 0;
    this.heading = 0;
    this.speed = 0;
    this.turnVisual = 0;
    this.phase = 0;
    this.alive = false;
    this.segmentCount = 14;
    this.maxHealth = 100;
    this.health = 100;
    this.tier = 0;
    this.aggression = 0;
    this.courage = 0;
    this.reward = 0;
    this.damage = 0;
    this.name = '';
    this.id = '';
    this.isDashing = false;
    this.hitFlash = 0;
    this.biteAnim = 0;
    this.spawnGrace = 0;
    this.deadTimer = 0;
    this.ai = {
      mode: 'wander', thinkTimer: 0, targetX: 0, targetZ: 0, lungeTimer: 0, lungeCooldown: 0,
      biteCooldown: 0, wanderTurn: 0, fleeTimer: 0, alertTimer: 0, stuckTimer: 0,
    };

    // --- Matériaux ---
    this.bodyMat = new THREE.MeshStandardMaterial({
      color: config.color, emissive: config.color, emissiveIntensity: 0.26,
      roughness: 0.3, metalness: 0.22,
    });
    this.darkMat = new THREE.MeshStandardMaterial({
      color: config.color, emissive: config.color, emissiveIntensity: 0.1,
      roughness: 0.48, metalness: 0.12,
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: config.accent, emissive: config.accent, emissiveIntensity: 1.5,
      roughness: 0.24, metalness: 0.3,
    });

    // --- Groupe racine ---
    this.group = new THREE.Group();
    this.group.name = `snake-${config.id || 'rival'}`;
    this.scene.add(this.group);

    // Corps instancié.
    this.bodyMesh = new THREE.InstancedMesh(assets.bodyGeo, this.bodyMat, this.maxSegments);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.receiveShadow = true;
    this.bodyMesh.frustumCulled = false;
    this.bodyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.bodyMesh);

    // Épines dorsales.
    this.spineMesh = new THREE.InstancedMesh(assets.spineGeo, this.accentMat, Math.ceil(this.maxSegments / 2));
    this.spineMesh.castShadow = false;
    this.spineMesh.frustumCulled = false;
    this.spineMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.spineMesh);

    // --- Tête ---
    this.headGroup = new THREE.Group();
    this.headGroup.rotation.order = 'YXZ';
    this.group.add(this.headGroup);

    this.headMain = new THREE.Mesh(assets.headGeo, this.bodyMat);
    this.headMain.castShadow = true;
    this.headGroup.add(this.headMain);

    this.snout = new THREE.Mesh(assets.headGeo, this.bodyMat);
    this.snout.castShadow = true;
    this.headGroup.add(this.snout);

    this.jaw = new THREE.Mesh(assets.headGeo, this.darkMat);
    this.headGroup.add(this.jaw);

    this.eyes = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(assets.eyeGeo, assets.scleraMat);
      const pupil = new THREE.Mesh(assets.eyeGeo, assets.pupilMat);
      eye.add(pupil);
      this.headGroup.add(eye);
      this.eyes.push({ eye, pupil, side });
    }

    this.horns = [];
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(assets.hornGeo, this.accentMat);
      this.headGroup.add(horn);
      this.horns.push({ horn, side });
    }
    this.crest = new THREE.Mesh(assets.hornGeo, this.accentMat);
    this.headGroup.add(this.crest);

    this.fangs = [];
    for (const side of [-1, 1]) {
      const fang = new THREE.Mesh(assets.fangGeo, assets.fangMat);
      this.headGroup.add(fang);
      this.fangs.push({ fang, side });
    }

    // Halo lumineux autour de la tête.
    this.glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture, color: config.accent, transparent: true, opacity: 0.26,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false,
    }));
    this.headGroup.add(this.glowSprite);

    // Lumière d'appoint pour le joueur.
    this.headLight = null;
    if (isPlayer) {
      this.headLight = new THREE.PointLight(config.color, 11, 11, 2);
      this.group.add(this.headLight);
    }

    this.configure(config);
  }

  /** (Re)configure l'apparence et les statistiques du serpent. */
  configure(config) {
    this.config = config;
    this.id = config.id;
    this.name = config.name;
    this.tier = config.tier || 0;
    this.aggression = config.aggression ?? 0;
    this.courage = config.courage ?? 0;
    this.reward = config.reward ?? 0;
    this.damage = config.damage ?? 0;
    this.baseSpeed = config.speed;
    this.turnRate = config.turnRate;
    this.maxHealth = config.hp;
    this.health = config.hp;
    this.baseRadius = config.radius ?? (0.58 + Math.min(0.2, config.segments * 0.007));
    this.initialSegments = Math.min(config.segments, this.maxSegments);
    this.radius = this.baseRadius;
    this.spacing = this.radius * 0.72;
    this.color.set(config.color);
    this.accent.set(config.accent);

    this.bodyMat.color.set(config.color);
    this.bodyMat.emissive.set(config.color);
    this.bodyMat.emissiveIntensity = 0.26;
    this.darkMat.color.set(config.color).multiplyScalar(0.6);
    this.darkMat.emissive.set(config.color);
    this.accentMat.color.set(config.accent);
    this.accentMat.emissive.set(config.accent);
    this.accentMat.emissiveIntensity = 1.5;
    this.glowSprite.material.color.set(config.accent);
    this.glowSprite.material.opacity = 0.26;
    if (this.headLight) {
      this.headLight.color.set(config.color);
      this.headLight.intensity = this.isPlayer ? 11 : 0;
    }

    this.alive = true;
    this.isDashing = false;
    this.hitFlash = 0;
    this.biteAnim = 0;
    this.speed = 0;
    this.turnVisual = 0;
    this.spawnGrace = 1.0;
    this.deadTimer = 0;
    this.phase = Math.random() * TAU;
    this.ai.mode = 'wander';
    this.ai.thinkTimer = 0;
    this.ai.lungeTimer = 0;
    this.ai.lungeCooldown = 1.5;
    this.ai.biteCooldown = 0;
    this.ai.fleeTimer = 0;
    this.ai.alertTimer = 0;
    this.ai.wanderTurn = 0;
    this.ai.wanderTimer = 2 + Math.random() * 3;
    this.ai.targetX = 0;
    this.ai.targetZ = 0;

    this.setSegmentCount(this.initialSegments);
    this.group.visible = true;
  }

  setSegmentCount(count) {
    const n = clamp(Math.floor(count), 4, this.maxSegments);
    const old = this.segmentCount;
    this.segmentCount = n;
    this.bodyMesh.count = n;
    this.refreshGrowth();
    // Initialise les nouveaux anneaux sur la queue existante.
    for (let i = Math.max(old, 4); i < n; i += 1) {
      this.segX[i] = this.segX[i - 1] ?? this.x;
      this.segZ[i] = this.segZ[i - 1] ?? this.z;
    }
    this.paintBody();
  }

  refreshGrowth() {
    if (this.isPlayer) {
      const growth = clamp((this.segmentCount - 14) * 0.0038, 0, 0.17);
      this.radius = this.baseRadius * (1 + growth);
    } else {
      this.radius = this.baseRadius;
    }
    this.spacing = this.radius * 0.72;
  }

  paintBody() {
    const n = this.segmentCount;
    for (let i = 0; i < n; i += 1) {
      // Légers bandeaux plus sombres pour rythmer le corps.
      const band = i % 5 === 0 && i > 0 ? 0.82 : (i % 5 === 2 ? 1.06 : 1.0);
      const fade = i > n - 5 ? lerp(1, 0.8, (i - (n - 5)) / 5) : 1;
      const s = band * fade;
      _color.setRGB(s, s, s);
      this.bodyMesh.setColorAt(i, _color);
    }
    if (this.bodyMesh.instanceColor) this.bodyMesh.instanceColor.needsUpdate = true;
  }

  /** Ajoute des anneaux (butin). Retourne le nombre réellement ajouté. */
  addSegments(amount) {
    const before = this.segmentCount;
    const target = Math.min(this.maxSegments, before + Math.max(0, Math.floor(amount)));
    if (target <= before) return 0;
    for (let i = before; i < target; i += 1) {
      this.segX[i] = this.segX[i - 1] ?? this.x;
      this.segZ[i] = this.segZ[i - 1] ?? this.z;
    }
    this.segmentCount = target;
    this.bodyMesh.count = target;
    const oldRadius = this.radius;
    this.refreshGrowth();
    // Si le rayon change, on garde une transition douce.
    if (this.radius !== oldRadius) this.radius = lerp(oldRadius, this.radius, 0.4);
    this.paintBody();
    return target - before;
  }

  /** Place le serpent et déroule son corps derrière la tête. */
  placeAt(x, z, heading, curve = 0.9) {
    this.x = x;
    this.z = z;
    this.heading = heading;
    this.turnVisual = 0;
    const n = this.segmentCount;
    const dx = Math.sin(heading);
    const dz = Math.cos(heading);
    const rx = dz;
    const rz = -dx;
    for (let i = 0; i < n; i += 1) {
      const lateral = Math.sin(i * 0.56) * curve * Math.min(1, i / 3);
      this.segX[i] = x - dx * this.spacing * i + rx * lateral;
      this.segZ[i] = z - dz * this.spacing * i + rz * lateral;
    }
    this.updateVisuals(0.0001, performance.now() * 0.001);
  }

  setDead() {
    this.alive = false;
    this.isDashing = false;
    this.group.visible = false;
    if (this.headLight) this.headLight.intensity = 0;
  }

  /** Hydrodynamique du serpent : braquage, vitesse, chaîne de segments. */
  integrate(dt, turnInput, targetSpeed, accel = 7) {
    const turn = clamp(turnInput, -1, 1);
    const speedFactor = 0.62 + 0.38 * clamp(this.speed / Math.max(1, this.baseSpeed), 0, 1.25);
    this.heading += turn * this.turnRate * speedFactor * dt;
    if (this.heading > Math.PI) this.heading -= TAU;
    if (this.heading < -Math.PI) this.heading += TAU;
    this.turnVisual = damp(this.turnVisual, turn * clamp(this.speed / 5, 0, 1), 9, dt);
    this.speed = damp(this.speed, targetSpeed, accel, dt);
    this.x += Math.sin(this.heading) * this.speed * dt;
    this.z += Math.cos(this.heading) * this.speed * dt;
    this.followChain();
  }

  followChain() {
    const n = this.segmentCount;
    const sp = this.spacing;
    this.segX[0] = this.x;
    this.segZ[0] = this.z;
    for (let i = 1; i < n; i += 1) {
      const px = this.segX[i - 1];
      const pz = this.segZ[i - 1];
      const dx = this.segX[i] - px;
      const dz = this.segZ[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > sp * sp) {
        const inv = sp / Math.sqrt(d2);
        this.segX[i] = px + dx * inv;
        this.segZ[i] = pz + dz * inv;
      }
    }
  }

  getHeadY() {
    return groundHeight(this.x, this.z) + this.radius * 0.95;
  }

  getHeadPoint(out = {}) {
    out.x = this.x;
    out.y = this.getHeadY() + 1.0;
    out.z = this.z;
    return out;
  }

  /** Cherche le segment le plus proche d'un point (x, z). */
  nearestSegment(px, pz, from = 0) {
    let best = -1;
    let bestD2 = Infinity;
    for (let i = from; i < this.segmentCount; i += 1) {
      const dx = this.segX[i] - px;
      const dz = this.segZ[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = i; }
    }
    return { index: best, distSq: bestD2, dist: Math.sqrt(bestD2), x: this.segX[best], z: this.segZ[best] };
  }

  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 1;
    return this.health <= 0;
  }

  heal(amount) {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }

  /** Met à jour tous les rendus du serpent (corps, épines, tête, lueurs). */
  updateVisuals(dt, time) {
    const n = this.segmentCount;
    const r = this.radius;
    const sp = this.spacing;
    const baseWiggle = Math.min(1, this.speed / 5.5) * r * 0.15;
    this.phase += dt * (2.4 + this.speed * 1.08);
    if (dt > 0.05) this.phase = this.phase % TAU;

    this.hitFlash = Math.max(0, this.hitFlash - dt * 4.6);
    this.biteAnim = Math.max(0, this.biteAnim - dt * 5.2);
    if (this.spawnGrace > 0) this.spawnGrace = Math.max(0, this.spawnGrace - dt);

    const tailStart = Math.max(2, n - 4);
    const taperOf = (i) => {
      if (i < tailStart) return 1;
      const t = clamp01((i - tailStart) / Math.max(1, n - 1 - tailStart));
      return lerp(1, 0.38, Math.pow(t, 1.25));
    };

    // Chaque segment est orienté selon la tangente locale.
    for (let i = 0; i < n; i += 1) {
      const xi = this.segX[i];
      const zi = this.segZ[i];
      let dx;
      let dz;
      if (i === 0) {
        dx = Math.sin(this.heading);
        dz = Math.cos(this.heading);
      } else {
        dx = this.segX[i - 1] - xi;
        dz = this.segZ[i - 1] - zi;
        const len = Math.hypot(dx, dz);
        if (len > 1e-4) { dx /= len; dz /= len; } else { dx = Math.sin(this.heading); dz = Math.cos(this.heading); }
      }
      const yaw = Math.atan2(dx, dz);
      const taper = taperOf(i);
      const wig = i === 0 ? 0 : baseWiggle * Math.min(1, i * 0.42) * Math.sin(this.phase - i * 0.82);
      const px = xi + dz * wig;
      const pz = zi - dx * wig;
      const y = groundHeight(xi, zi) + r * taper * 0.84 + Math.sin(this.phase * 0.9 - i * 0.56) * r * 0.035;

      _dummy.position.set(px, y, pz);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(r * taper * 1.035, r * taper * 0.88, r * (0.8 + 0.2 * taper) * 1.16);
      _dummy.updateMatrix();
      this.bodyMesh.setMatrixAt(i, _dummy.matrix);

      // Épine dorsale sur un anneau sur deux.
      if (i >= 1 && (i & 1) === 1 && i < n - 1) {
        const k = (i - 1) >> 1;
        const tilt = -0.24 - (this.isDashing ? 0.28 : 0);
        _spineDummy.position.set(px, y + r * taper * 0.64, pz);
        _spineDummy.rotation.order = 'YXZ';
        _spineDummy.rotation.set(tilt, yaw, 0);
        _spineDummy.scale.set(r * taper * 0.23, r * taper * 0.68, r * taper * 0.3);
        _spineDummy.updateMatrix();
        this.spineMesh.setMatrixAt(k, _spineDummy.matrix);
      }
    }
    this.bodyMesh.instanceMatrix.needsUpdate = true;
    const spineCount = Math.floor((n - 1) / 2);
    this.spineMesh.count = spineCount;
    this.spineMesh.instanceMatrix.needsUpdate = true;

    // --- Tête ---
    const hr = r;
    const hy = groundHeight(this.x, this.z);
    const lunge = this.isDashing ? 0.1 : 0;
    this.headGroup.position.set(
      this.x,
      hy + hr * 0.93 + Math.sin(this.phase * 0.5) * hr * 0.045 + this.biteAnim * hr * 0.1,
      this.z,
    );
    this.headGroup.rotation.set(
      0.025 + Math.sin(this.phase * 0.5) * 0.02 + lunge,
      this.heading,
      clamp(-this.turnVisual * 0.23, -0.3, 0.3) + Math.sin(this.phase * 0.5) * 0.018,
    );
    const hs = 1 + this.biteAnim * 0.11 + (this.isDashing ? 0.045 : 0) + Math.sin(this.phase * 0.5) * 0.012;
    this.headGroup.scale.setScalar(hs);

    this.headMain.scale.set(hr * 1.2, hr * 0.84, hr * 1.46);
    this.snout.scale.set(hr * 0.82, hr * 0.54, hr * 0.76);
    this.snout.position.set(0, -hr * 0.1, hr * 0.92);
    this.jaw.scale.set(hr * 0.86, hr * 0.3, hr * 0.96);
    this.jaw.position.set(0, -hr * 0.34 - this.biteAnim * hr * 0.14, hr * 0.58);

    for (const { eye, pupil, side } of this.eyes) {
      eye.position.set(side * hr * 0.88, hr * 0.34, hr * 0.66);
      eye.scale.setScalar(hr * 0.23);
      pupil.position.set(side * hr * 0.045, hr * 0.02, hr * 0.2);
      pupil.scale.set(hr * 0.085, hr * 0.13, hr * 0.06);
    }
    for (const { horn, side } of this.horns) {
      horn.position.set(side * hr * 0.5, hr * 0.68, -hr * 0.46);
      horn.rotation.set(-0.92, 0, side * 0.3);
      horn.scale.set(hr * 0.25, hr * 0.74, hr * 0.25);
    }
    this.crest.position.set(0, hr * 0.74, -hr * 0.06);
    this.crest.rotation.set(-0.42, 0, 0);
    this.crest.scale.set(hr * 0.18, hr * 0.46, hr * 0.32);

    for (const { fang, side } of this.fangs) {
      fang.position.set(side * hr * 0.32, -hr * 0.25 - this.biteAnim * hr * 0.14, hr * 1.08);
      fang.rotation.set(Math.PI, 0, 0);
      fang.scale.set(hr * 1.05, hr * 1.0, hr * 1.05);
    }

    const energy = 0.25 + (this.isDashing ? 0.55 : 0) + this.hitFlash * 2.3;
    this.bodyMat.emissiveIntensity = energy;
    this.darkMat.emissiveIntensity = 0.1 + (this.isDashing ? 0.25 : 0) + this.hitFlash * 1.2;
    this.accentMat.emissiveIntensity = 1.45 + Math.sin(time * 2.6 + this.phase) * 0.18 + (this.isDashing ? 1.15 : 0) + this.hitFlash * 1.4;

    const glowScale = hr * (4.0 + (this.isDashing ? 1.2 : 0) + Math.sin(time * 2.2 + this.phase) * 0.12);
    this.glowSprite.scale.set(glowScale, glowScale, 1);
    this.glowSprite.position.set(0, hr * 0.2, hr * 0.2);
    this.glowSprite.material.opacity = 0.2 + (this.isDashing ? 0.34 : 0) + this.hitFlash * 0.28 + (this.isPlayer ? 0.05 : 0);

    if (this.headLight) {
      this.headLight.position.set(this.x, hy + 2.3, this.z);
      this.headLight.intensity = 10 + (this.isDashing ? 12 : 0) + this.hitFlash * 8;
    }
  }
}

/* ==========================================================================
   Nourriture : éclats de sève & morceaux de chair
   ========================================================================== */

export class FoodSystem {
  constructor({ scene, rng, quality = 'high', sparkTexture, glowTexture, onOrb, onMeat }) {
    this.scene = scene;
    this.rng = rng;
    this.sparkTexture = sparkTexture;
    this.glowTexture = glowTexture;
    this.onOrb = onOrb || (() => {});
    this.onMeat = onMeat || (() => {});
    this.low = quality !== 'high';

    /* ---------- Orbes de sève ---------- */
    this.orbCount = quality === 'lite' ? 48 : this.low ? 64 : 86;
    this.orbs = [];
    this.orbGeo = new THREE.OctahedronGeometry(1, 1);
    this.orbMat = new THREE.MeshStandardMaterial({
      color: '#ffffff', emissive: '#ffb43e', emissiveIntensity: 1.55, roughness: 0.22, metalness: 0.25, flatShading: true,
    });
    this.orbMesh = new THREE.InstancedMesh(this.orbGeo, this.orbMat, this.orbCount);
    this.orbMesh.castShadow = false;
    this.orbMesh.frustumCulled = false;
    this.orbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.orbMesh);

    const orbHaloGeo = new THREE.BufferGeometry();
    this.orbHaloPos = new Float32Array(this.orbCount * 3);
    this.orbHaloCol = new Float32Array(this.orbCount * 3);
    orbHaloGeo.setAttribute('position', new THREE.BufferAttribute(this.orbHaloPos, 3));
    orbHaloGeo.setAttribute('color', new THREE.BufferAttribute(this.orbHaloCol, 3));
    this.orbHalo = new THREE.Points(orbHaloGeo, new THREE.PointsMaterial({
      map: sparkTexture, size: 2.15, transparent: true, opacity: 0.82, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    }));
    this.orbHalo.frustumCulled = false;
    this.scene.add(this.orbHalo);

    for (let i = 0; i < this.orbCount; i += 1) {
      this.orbs.push({
        x: 0, z: 0, active: false, respawn: 0, phase: this.rng() * TAU, kind: 'gold',
        scale: 0.3, value: 1, score: 10, heal: 3, growIn: 1,
      });
    }

    /* ---------- Éclats de chair (butin) ---------- */
    this.meatCount = 190;
    this.meat = [];
    this.meatGeo = new THREE.IcosahedronGeometry(1, 0);
    this.meatMat = new THREE.MeshStandardMaterial({
      color: '#ffffff', emissive: '#ff5b4a', emissiveIntensity: 0.95, roughness: 0.3, metalness: 0.12, flatShading: true,
    });
    this.meatMesh = new THREE.InstancedMesh(this.meatGeo, this.meatMat, this.meatCount);
    this.meatMesh.castShadow = false;
    this.meatMesh.frustumCulled = false;
    this.meatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.meatMesh);

    const meatHaloGeo = new THREE.BufferGeometry();
    this.meatHaloPos = new Float32Array(this.meatCount * 3);
    this.meatHaloCol = new Float32Array(this.meatCount * 3);
    meatHaloGeo.setAttribute('position', new THREE.BufferAttribute(this.meatHaloPos, 3));
    meatHaloGeo.setAttribute('color', new THREE.BufferAttribute(this.meatHaloCol, 3));
    this.meatHalo = new THREE.Points(meatHaloGeo, new THREE.PointsMaterial({
      map: sparkTexture, size: 1.8, transparent: true, opacity: 0.8, vertexColors: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
    }));
    this.meatHalo.frustumCulled = false;
    this.scene.add(this.meatHalo);

    for (let i = 0; i < this.meatCount; i += 1) {
      this.meat.push({
        active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0, phase: 0,
        settled: false, radius: 0.34, color: new THREE.Color('#ff7b66'), score: 20, growth: 1, big: false,
      });
    }

    this.orbDummy = new THREE.Object3D();
    this.meatDummy = new THREE.Object3D();
    this._c = new THREE.Color();
    this.time = 0;
  }

  reset(player, rivals) {
    this.time = 0;
    this._rivalsRef = rivals || [];
    for (const piece of this.meat) piece.active = false;
    for (let i = 0; i < this.orbCount; i += 1) {
      const orb = this.orbs[i];
      this.placeOrb(orb, player, rivals, this.orbCount - 1);
      orb.active = true;
      orb.respawn = 0;
      orb.growIn = 0.001;
      const rare = this.rng() < 0.16;
      orb.kind = rare ? 'rare' : 'gold';
      orb.value = rare ? 2 : 1;
      orb.score = rare ? 24 : 10;
      orb.heal = rare ? 5 : 3;
      orb.scale = rare ? 0.37 : 0.3;
      orb.phase = this.rng() * TAU;
      this.paintOrbColor(orb, i);
    }
    this.orbMesh.instanceColor.needsUpdate = true;
    this.orbMesh.instanceMatrix.needsUpdate = true;
    this.orbHalo.geometry.attributes.color.needsUpdate = true;
  }

  /** Masque toute la nourriture (utilisé sur l'écran titre). */
  hideAll() {
    for (let i = 0; i < this.orbCount; i += 1) {
      const orb = this.orbs[i];
      orb.active = false;
      orb.respawn = 9999;
      this.orbDummy.position.set(0, -999, 0);
      this.orbDummy.scale.setScalar(0.0001);
      this.orbDummy.rotation.set(0, 0, 0);
      this.orbDummy.updateMatrix();
      this.orbMesh.setMatrixAt(i, this.orbDummy.matrix);
      this.orbHaloPos[i * 3 + 1] = -999;
    }
    this.orbMesh.instanceMatrix.needsUpdate = true;
    this.orbHalo.geometry.attributes.position.needsUpdate = true;
    for (let i = 0; i < this.meatCount; i += 1) {
      const piece = this.meat[i];
      piece.active = false;
      this.meatDummy.position.set(0, -999, 0);
      this.meatDummy.scale.setScalar(0.0001);
      this.meatDummy.updateMatrix();
      this.meatMesh.setMatrixAt(i, this.meatDummy.matrix);
      this.meatHaloPos[i * 3 + 1] = -999;
    }
    this.meatMesh.instanceMatrix.needsUpdate = true;
    this.meatHalo.geometry.attributes.position.needsUpdate = true;
  }

  paintOrbColor(orb, index) {
    if (orb.kind === 'rare') {
      this._c.set('#63f5dc');
      this.orbHaloCol[index * 3] = 0.25;
      this.orbHaloCol[index * 3 + 1] = 0.95;
      this.orbHaloCol[index * 3 + 2] = 0.82;
    } else {
      const warm = this.rng();
      this._c.set('#ffe08a').lerp(new THREE.Color('#ffbd52'), warm * 0.5);
      this.orbHaloCol[index * 3] = 1.0;
      this.orbHaloCol[index * 3 + 1] = 0.76;
      this.orbHaloCol[index * 3 + 2] = 0.34;
    }
    this.orbMesh.setColorAt(index, this._c);
    this.orbHalo.geometry.attributes.color.needsUpdate = true;
  }

  /** Choisit un point de réapparition éloigné du joueur et des rivaux. */
  placeOrb(orb, player, rivals, selfIndex = -1) {
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const a = this.rng() * TAU;
      const r = 11.5 + Math.sqrt(this.rng()) * 66.5;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x - player.x, z - player.z) < 10) continue;
      let ok = true;
      for (let i = 0; i < rivals.length; i += 1) {
        const rv = rivals[i];
        if (rv && rv.alive && Math.hypot(x - rv.x, z - rv.z) < 8) { ok = false; break; }
      }
      if (!ok) continue;
      for (let i = 0; i < this.orbs.length; i += 1) {
        if (i === selfIndex) continue;
        const other = this.orbs[i];
        if (other.active && Math.hypot(x - other.x, z - other.z) < 4.2) { ok = false; break; }
      }
      if (!ok) continue;
      orb.x = x;
      orb.z = z;
      return;
    }
    const a = this.rng() * TAU;
    const r = 20 + this.rng() * 50;
    orb.x = Math.cos(a) * r;
    orb.z = Math.sin(a) * r;
  }

  /** Fait pleuvoir la chair d'un rival terrassé. */
  spawnMeatBurst(points, tier, accentColor = '#ffd27a') {
    const rng = this.rng;
    const count = Math.min(17, 9 + tier * 2);
    const baseScore = 18 + tier * 5;
    const colors = ['#ff7566', '#ff9668', '#ff5d86', '#ffc06a', accentColor];
    let spawned = 0;
    for (let n = 0; n < count; n += 1) {
      const slot = this.meat.find((m) => !m.active);
      if (!slot) break;
      const p = points[Math.floor((n / count) * (points.length - 1))];
      const a = rng() * TAU;
      const sp = 1.8 + rng() * 3.3;
      let x = p.x + Math.cos(a) * (0.2 + rng() * 0.6);
      let z = p.z + Math.sin(a) * (0.2 + rng() * 0.6);
      const dist = Math.hypot(x, z);
      if (dist > PLAY_RADIUS - 1) { x *= (PLAY_RADIUS - 1) / dist; z *= (PLAY_RADIUS - 1) / dist; }
      const big = n % 5 === 0;
      slot.active = true;
      slot.x = x;
      slot.z = z;
      slot.y = groundHeight(p.x, p.z) + 1.0 + rng() * 0.5;
      slot.vx = Math.cos(a) * sp;
      slot.vz = Math.sin(a) * sp;
      slot.vy = 3.2 + rng() * 4.4;
      slot.age = 0;
      slot.life = 34 + rng() * 8;
      slot.phase = rng() * TAU;
      slot.settled = false;
      slot.big = big;
      slot.radius = big ? 0.46 : 0.3 + rng() * 0.08;
      slot.score = Math.round(baseScore * (big ? 2.2 : 1));
      slot.growth = big ? 2 : 1;
      slot.color.set(big ? '#ffd684' : colors[n % colors.length]);
      const idx = this.meat.indexOf(slot);
      this._c.copy(slot.color);
      this.meatMesh.setColorAt(idx, this._c);
      this.meatHaloCol[idx * 3] = this._c.r;
      this.meatHaloCol[idx * 3 + 1] = this._c.g;
      this.meatHaloCol[idx * 3 + 2] = this._c.b;
      spawned += 1;
    }
    this.meatMesh.instanceColor.needsUpdate = true;
    this.meatHalo.geometry.attributes.color.needsUpdate = true;
    return spawned;
  }

  update(dt, player, playerActive) {
    this.time += dt;
    const time = this.time;
    const rng = this.rng;

    /* ---------- Sève ---------- */
    for (let i = 0; i < this.orbCount; i += 1) {
      const orb = this.orbs[i];
      if (!orb.active) {
        orb.respawn -= dt;
        if (orb.respawn <= 0) {
          this.placeOrb(orb, player, this._rivalsRef || [], i);
          orb.active = true;
          orb.growIn = 0.001;
          const rare = rng() < 0.16;
          orb.kind = rare ? 'rare' : 'gold';
          orb.value = rare ? 2 : 1;
          orb.score = rare ? 24 : 10;
          orb.heal = rare ? 5 : 3;
          orb.scale = rare ? 0.37 : 0.3;
          orb.phase = rng() * TAU;
          this.paintOrbColor(orb, i);
        }
        this.orbDummy.position.set(0, -999, 0);
        this.orbDummy.scale.setScalar(0.0001);
        this.orbDummy.updateMatrix();
        this.orbMesh.setMatrixAt(i, this.orbDummy.matrix);
        this.orbHaloPos[i * 3 + 1] = -999;
        continue;
      }

      if (orb.growIn < 1) orb.growIn = Math.min(1, orb.growIn + dt * 2.4);
      const bob = Math.sin(time * 1.8 + orb.phase) * 0.17;
      const floor = groundHeight(orb.x, orb.z);
      const y = floor + 0.92 + bob;
      const pulse = 1 + Math.sin(time * 2.8 + orb.phase) * 0.1;
      const s = orb.scale * orb.growIn * pulse;

      this.orbDummy.position.set(orb.x, y, orb.z);
      this.orbDummy.rotation.set(0.35, time * 1.15 + orb.phase, 0.2);
      this.orbDummy.scale.set(s, s * 1.35, s);
      this.orbDummy.updateMatrix();
      this.orbMesh.setMatrixAt(i, this.orbDummy.matrix);

      this.orbHaloPos[i * 3] = orb.x;
      this.orbHaloPos[i * 3 + 1] = y + 0.05;
      this.orbHaloPos[i * 3 + 2] = orb.z;

      if (playerActive && player.alive) {
        const dx = player.x - orb.x;
        const dz = player.z - orb.z;
        const d2 = dx * dx + dz * dz;
        const reach = 1.5 + player.radius * 0.25;
        if (d2 < reach * reach) {
          orb.active = false;
          orb.respawn = 7.5 + rng() * 6.5;
          this.onOrb({
            x: orb.x, y: y + 0.4, z: orb.z, kind: orb.kind, value: orb.value, score: orb.score, heal: orb.heal,
          });
        }
      }
    }
    this.orbMesh.instanceMatrix.needsUpdate = true;
    this.orbHalo.geometry.attributes.position.needsUpdate = true;

    /* ---------- Chair ---------- */
    const headY = player ? player.getHeadY() + 0.6 : 0;
    for (let i = 0; i < this.meatCount; i += 1) {
      const piece = this.meat[i];
      if (!piece.active) {
        this.meatDummy.position.set(0, -999, 0);
        this.meatDummy.scale.setScalar(0.0001);
        this.meatDummy.rotation.set(0, 0, 0);
        this.meatDummy.updateMatrix();
        this.meatMesh.setMatrixAt(i, this.meatDummy.matrix);
        this.meatHaloPos[i * 3 + 1] = -999;
        continue;
      }

      piece.age += dt;
      if (piece.age > piece.life) {
        piece.active = false;
        this.meatDummy.position.set(0, -999, 0);
        this.meatDummy.scale.setScalar(0.0001);
        this.meatDummy.updateMatrix();
        this.meatMesh.setMatrixAt(i, this.meatDummy.matrix);
        this.meatHaloPos[i * 3 + 1] = -999;
        continue;
      }

      const dx = player.x - piece.x;
      const dz = player.z - piece.z;
      const dist = Math.hypot(dx, dz);
      const floor = groundHeight(piece.x, piece.z) + piece.radius * 0.9;
      let magnet = false;

      if (playerActive && player.alive && piece.age > 0.3 && dist < 7.6) {
        magnet = true;
        const pull = 12 + (7.6 - dist) * 4.2;
        const inv = dist > 0.001 ? 1 / dist : 0;
        piece.vx = damp(piece.vx, dx * inv * pull, 10, dt);
        piece.vz = damp(piece.vz, dz * inv * pull, 10, dt);
        piece.vy = damp(piece.vy, (headY - piece.y) * 3.2, 8, dt);
        piece.settled = false;
      }

      if (!piece.settled) {
        piece.x += piece.vx * dt;
        piece.z += piece.vz * dt;
        piece.y += piece.vy * dt;
        if (!magnet) piece.vy -= 15 * dt;
        const rXZ = Math.hypot(piece.x, piece.z);
        if (rXZ > PLAY_RADIUS - 0.6) {
          const nx = piece.x / rXZ;
          const nz = piece.z / rXZ;
          piece.x = nx * (PLAY_RADIUS - 0.6);
          piece.z = nz * (PLAY_RADIUS - 0.6);
          const vn = piece.vx * nx + piece.vz * nz;
          if (vn > 0) { piece.vx -= 2 * vn * nx; piece.vz -= 2 * vn * nz; }
        }
        const ground = groundHeight(piece.x, piece.z) + piece.radius * 0.9;
        if (piece.y <= ground && piece.vy <= 0 && !magnet) {
          piece.y = ground;
          if (Math.abs(piece.vy) < 1.5) {
            piece.settled = true;
            piece.vx = 0; piece.vy = 0; piece.vz = 0;
          } else {
            piece.vy = -piece.vy * 0.42;
            piece.vx *= 0.58;
            piece.vz *= 0.58;
          }
        }
      }

      if (piece.settled) {
        piece.y = floor + 0.28 + Math.sin(time * 2.4 + piece.phase) * 0.09;
      }

      if (playerActive && player.alive) {
        const reach = 1.55 + player.radius * 0.3;
        if (dist < reach && Math.abs(piece.y - headY) < 3.2) {
          piece.active = false;
          this.meatDummy.position.set(0, -999, 0);
          this.meatDummy.scale.setScalar(0.0001);
          this.meatDummy.updateMatrix();
          this.meatMesh.setMatrixAt(i, this.meatDummy.matrix);
          this.meatHaloPos[i * 3 + 1] = -999;
          this.onMeat({
            x: piece.x, y: piece.y + 0.2, z: piece.z, big: piece.big, score: piece.score,
            growth: piece.growth, color: piece.color.getHex(),
          });
          continue;
        }
      }

      // Les morceaux clignotent avant de disparaître.
      const remaining = piece.life - piece.age;
      const blink = remaining < 4 ? (Math.sin(time * 13 + piece.phase) > -0.2 ? 1 : 0.35) : 1;
      const appear = Math.min(1, piece.age * 6 + 0.2);
      const scale = piece.radius * appear * blink;
      const spin = piece.settled ? 0.35 : 2.1;
      this.meatDummy.position.set(piece.x, piece.y, piece.z);
      this.meatDummy.rotation.set(time * spin + piece.phase, time * spin * 0.7 + piece.phase, piece.phase);
      this.meatDummy.scale.set(scale, scale * 0.82, scale * 1.05);
      this.meatDummy.updateMatrix();
      this.meatMesh.setMatrixAt(i, this.meatDummy.matrix);

      this.meatHaloPos[i * 3] = piece.x;
      this.meatHaloPos[i * 3 + 1] = piece.y;
      this.meatHaloPos[i * 3 + 2] = piece.z;
    }
    this.meatMesh.instanceMatrix.needsUpdate = true;
    this.meatHalo.geometry.attributes.position.needsUpdate = true;
  }
}

/* ==========================================================================
   Effets : particules additives & ondes de choc
   ========================================================================== */

export class EffectSystem {
  constructor({ scene, camera, renderer, glowTexture }) {
    this.scene = scene;
    this.camera = camera;
    this.renderer = renderer;
    this.maxParticles = 700;
    this.particles = [];
    this.cursor = 0;
    this.time = 0;

    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);
    this.alphas = new Float32Array(this.maxParticles);
    for (let i = 0; i < this.maxParticles; i += 1) {
      this.positions[i * 3 + 1] = -999;
      this.particles.push({
        active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1,
        size: 0.24, gravity: 0, drag: 0.99, color: new THREE.Color('#ffffff'), alpha: 1, grow: 0,
      });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geometry = geo;

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uMap: { value: glowTexture },
        uScale: { value: 800 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / max(0.2, -mv.z), 1.0, 180.0);
          gl_Position = projectionMatrix * mv;
          vColor = aColor;
          vAlpha = aAlpha;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vAlpha;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
          #include <colorspace_fragment>
        }
      `,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.scene.add(this.points);

    /* ---------- Ondes de choc ---------- */
    this.rings = [];
    this.ringGeo = new THREE.RingGeometry(0.84, 1, 56);
    for (let i = 0; i < 10; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffffff', transparent: true, opacity: 0, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
      this.rings.push({ mesh, active: false, age: 0, life: 1, from: 1, to: 4, alpha: 0.8 });
    }
    this.ringCursor = 0;
    this._col = new THREE.Color();
  }

  spawnParticle(x, y, z, vx, vy, vz, options) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.maxLife = options.life ?? 0.7;
    p.life = p.maxLife;
    p.size = options.size ?? 0.24;
    p.gravity = options.gravity ?? 0;
    p.drag = options.drag ?? 2.2;
    p.color.set(options.color ?? '#ffffff');
    p.alpha = options.alpha ?? 1;
    p.grow = options.grow ?? 0;
    return p;
  }

  /** Gerbe de particules sphérique. */
  burst(x, y, z, options = {}) {
    const count = options.count ?? 14;
    const colors = Array.isArray(options.colors) ? options.colors : [options.color ?? '#ffe08a'];
    const speedMin = options.speedMin ?? 1.5;
    const speedMax = options.speedMax ?? 5.5;
    const up = options.up ?? 2.2;
    const spread = options.spread ?? 1;
    const size = options.size ?? 0.25;
    const life = options.life ?? 0.65;
    const gravity = options.gravity ?? 5.5;
    const drag = options.drag ?? 2.4;
    const radius = options.radius ?? 0.2;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * TAU;
      const el = (Math.random() - 0.25) * Math.PI * 0.7;
      const sp = lerp(speedMin, speedMax, Math.random()) * (options.burstScale ?? 1);
      const ch = Math.cos(el) * sp;
      this.spawnParticle(
        x + (Math.random() - 0.5) * radius * 2,
        y + (Math.random() - 0.5) * radius,
        z + (Math.random() - 0.5) * radius * 2,
        Math.cos(a) * ch * spread,
        Math.sin(el) * sp + up,
        Math.sin(a) * ch * spread,
        {
          life: life * (0.65 + Math.random() * 0.65),
          size: size * (0.6 + Math.random() * 0.8),
          gravity, drag, color: colors[Math.floor(Math.random() * colors.length)],
          alpha: options.alpha ?? 1, grow: options.grow ?? 0,
        },
      );
    }
  }

  /** Traînée d'élan derrière la tête du joueur. */
  dashTrail(x, y, z, heading, color) {
    const back = 0.6 + Math.random() * 0.8;
    this.spawnParticle(
      x - Math.sin(heading) * back + (Math.random() - 0.5) * 0.6,
      y + (Math.random() - 0.5) * 0.4,
      z - Math.cos(heading) * back + (Math.random() - 0.5) * 0.6,
      (Math.random() - 0.5) * 0.8,
      0.4 + Math.random() * 0.8,
      (Math.random() - 0.5) * 0.8,
      { life: 0.35 + Math.random() * 0.2, size: 0.18 + Math.random() * 0.16, gravity: -0.3, drag: 1.5, color, alpha: 0.75, grow: 0.4 },
    );
  }

  spawnRing(x, y, z, color, options = {}) {
    const ring = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    ring.active = true;
    ring.age = 0;
    ring.life = options.life ?? 0.6;
    ring.from = options.from ?? 0.6;
    ring.to = options.to ?? 5.5;
    ring.alpha = options.alpha ?? 0.75;
    ring.mesh.position.set(x, y, z);
    ring.mesh.material.color.set(color);
    ring.mesh.visible = true;
    ring.mesh.scale.setScalar(ring.from);
  }

  update(dt, camera, renderer) {
    this.time += dt;
    const cam = camera || this.camera;
    const activeCamera = cam;
    const drawHeight = renderer ? renderer.domElement.height : 900;
    const fov = THREE.MathUtils.degToRad(activeCamera.fov);
    this.material.uniforms.uScale.value = drawHeight / (2 * Math.tan(fov * 0.5));

    let any = false;
    for (let i = 0; i < this.maxParticles; i += 1) {
      const p = this.particles[i];
      if (!p.active) {
        if (this.alphas[i] !== 0) {
          this.alphas[i] = 0;
          this.positions[i * 3 + 1] = -999;
          any = true;
        }
        continue;
      }
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.alphas[i] = 0;
        this.positions[i * 3 + 1] = -999;
        any = true;
        continue;
      }
      const dragFactor = Math.exp(-p.drag * dt);
      p.vx *= dragFactor;
      p.vz *= dragFactor;
      p.vy = p.vy * dragFactor - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const t = p.life / p.maxLife;
      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
      this.colors[i * 3] = p.color.r;
      this.colors[i * 3 + 1] = p.color.g;
      this.colors[i * 3 + 2] = p.color.b;
      this.sizes[i] = p.size * (1 + (1 - t) * p.grow);
      this.alphas[i] = Math.pow(clamp01(t), 1.1) * p.alpha;
      any = true;
    }
    if (any) {
      this.geometry.attributes.position.needsUpdate = true;
      this.geometry.attributes.aColor.needsUpdate = true;
      this.geometry.attributes.aSize.needsUpdate = true;
      this.geometry.attributes.aAlpha.needsUpdate = true;
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.age += dt;
      const t = ring.age / ring.life;
      if (t >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const eased = 1 - Math.pow(1 - t, 2.2);
      ring.mesh.scale.setScalar(lerp(ring.from, ring.to, eased));
      ring.mesh.material.opacity = (1 - t) * (1 - t) * ring.alpha;
    }
  }

  clearRings() {
    for (const ring of this.rings) {
      ring.active = false;
      ring.mesh.visible = false;
    }
  }

  /** Efface particules et ondes (retour à l'accueil, redémarrage). */
  clear() {
    this.clearRings();
    for (let i = 0; i < this.maxParticles; i += 1) {
      this.particles[i].active = false;
      this.alphas[i] = 0;
      this.positions[i * 3 + 1] = -999;
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
  }
}
