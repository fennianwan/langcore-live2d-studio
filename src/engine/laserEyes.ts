/**
 * Canvas-2D overlay for the pack-declared "laser eyes" effect: two beams from the live eye
 * positions to the point under the pointer, sparks and drifting embers along the beams, a
 * white-hot impact and scorch marks that cool from orange to soot and slowly fade.
 *
 * Knows nothing about characters or rigs: the caller passes the eye positions (CSS pixels
 * relative to the stage canvas) every frame, and the overlay draws on its own canvas that sits
 * above the stage with pointer-events disabled.
 */

export interface LaserEyesStyle {
  readonly color: string;
  readonly glow: string;
  readonly core: string;
}

export interface LaserEyeOrigins {
  readonly L: readonly [number, number];
  readonly R: readonly [number, number];
  /** CSS pixels per rig pixel at the current zoom, so the effect scales with the character. */
  readonly scale: number;
}

type Rgb = readonly [number, number, number];

const enum Kind {
  SPARK = 0,
  EMBER = 1,
  SMOKE = 2,
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  kind: Kind;
}

interface HotSpot {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
}

const MAX_PARTICLES = 900;
const MAX_HOTSPOTS = 140;
const SCORCH_LIFE_SEC = 5;
const SCORCH_FADE_SEC = 3;
const SCORCH_SPRITE_SIZE = 64;

interface ScorchMark {
  x: number;
  y: number;
  radius: number;
  intensity: number;
  at: number;
}

function hexToRgb(hex: string): Rgb {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function rgba(c: Rgb, a: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${a < 0 ? 0 : a > 1 ? 1 : a})`;
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** Hot metal ramp: white -> yellow -> orange -> deep red, t in [0, 1]. */
function heatColor(t: number): Rgb {
  if (t < 0.18) return mix([255, 252, 236], [255, 214, 92], t / 0.18);
  if (t < 0.5) return mix([255, 214, 92], [255, 112, 26], (t - 0.18) / 0.32);
  return mix([255, 112, 26], [140, 18, 8], Math.min(1, (t - 0.5) / 0.5));
}

export class LaserEyesOverlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly scorchSprite: HTMLCanvasElement;
  private readonly scorchMarks = new Map<string, ScorchMark>();
  private style: { color: Rgb; glow: Rgb; core: Rgb } | null = null;
  private firing = false;
  private power = 0;
  private targetClient: [number, number] | null = null;
  private particles: Particle[] = [];
  private hotSpots: HotSpot[] = [];
  private time = 0;
  private hotAcc = 0;
  private age = 0;
  private drewLastFrame = false;
  private spawnCarry = { spark: 0, ember: 0, smoke: 0 };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable for laser overlay');
    this.ctx = ctx;
    this.scorchSprite = canvas.ownerDocument.createElement('canvas');
    this.scorchSprite.width = this.scorchSprite.height = SCORCH_SPRITE_SIZE;
    const sprite = this.scorchSprite.getContext('2d');
    if (!sprite) throw new Error('2D canvas unavailable for scorch layer');
    const center = SCORCH_SPRITE_SIZE / 2;
    const radius = center * 0.82;
    const gradient = sprite.createRadialGradient(center, center, 0, center, center, radius);
    gradient.addColorStop(0, 'rgba(20,10,7,0.88)');
    gradient.addColorStop(0.45, 'rgba(47,24,15,0.72)');
    gradient.addColorStop(0.71, 'rgba(126,55,23,0.48)');
    gradient.addColorStop(1, 'rgba(110,45,24,0)');
    sprite.fillStyle = gradient;
    sprite.fillRect(0, 0, SCORCH_SPRITE_SIZE, SCORCH_SPRITE_SIZE);
    for (let i = 0; i < 15; i++) {
      const angle = i * 2.4;
      const distance = radius * (0.18 + 0.85 * ((i * 7) % 15) / 15);
      sprite.fillStyle = i % 3 ? 'rgba(12,8,6,0.25)' : 'rgba(140,64,27,0.30)';
      sprite.beginPath();
      sprite.arc(center + Math.cos(angle) * distance, center + Math.sin(angle) * distance, 0.9 + i % 3 * 0.55, 0, Math.PI * 2);
      sprite.fill();
    }
  }

  get enabled(): boolean {
    return this.style !== null;
  }

  get isFiring(): boolean {
    return this.firing;
  }

  get firingTarget(): readonly [number, number] | null {
    return this.firing ? this.targetClient : null;
  }

  setStyle(style: LaserEyesStyle | null): void {
    if (!style) {
      this.style = null;
      this.firing = false;
      this.clear();
      return;
    }
    this.style = {
      color: hexToRgb(style.color),
      glow: hexToRgb(style.glow),
      core: hexToRgb(style.core),
    };
  }

  setFiring(on: boolean): void {
    this.firing = on && this.style !== null;
  }

  /** Pointer position in client (viewport) coordinates. */
  setTarget(clientX: number, clientY: number): void {
    this.targetClient = [clientX, clientY];
  }

  clear(): void {
    this.particles = [];
    this.hotSpots = [];
    this.power = 0;
    this.scorchMarks.clear();
    this.hotAcc = 0;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drewLastFrame = false;
  }

  /**
   * Advances and draws one frame. `origins` are CSS pixels relative to `originRect` (the stage
   * canvas' bounding box) or null when the eyes are not available this frame.
   */
  step(dt: number, origins: LaserEyeOrigins | null, originRect: DOMRect | null): void {
    const canvas = this.canvas;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (cssW <= 0 || cssH <= 0) return;
    const view = canvas.ownerDocument.defaultView;
    const dpr = Math.min(view?.devicePixelRatio || 1, 2);
    const pxW = Math.max(1, Math.round(cssW * dpr));
    const pxH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
      this.scorchMarks.clear();
    }
    this.age += Math.max(0, dt);
    dt = Math.max(0, Math.min(dt, 0.05));
    this.time += dt;

    const live = this.style !== null && origins !== null && originRect !== null && this.targetClient !== null;
    const want = this.firing && live ? 1 : 0;
    this.power += (want - this.power) * Math.min(1, dt * (want > this.power ? 16 : 10));
    if (this.power < 0.004) this.power = 0;

    const idle =
      this.power === 0 && this.particles.length === 0 && this.hotSpots.length === 0 && this.scorchMarks.size === 0;
    if (idle) {
      if (this.drewLastFrame) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, pxW, pxH);
        this.drewLastFrame = false;
      }
      return;
    }

    const own = canvas.getBoundingClientRect();
    let eyes: Array<[number, number]> = [];
    let target: [number, number] | null = null;
    let s = 1;
    if (live && origins && originRect && this.targetClient) {
      const ox = originRect.left - own.left;
      const oy = originRect.top - own.top;
      eyes = [
        [origins.L[0] + ox, origins.L[1] + oy],
        [origins.R[0] + ox, origins.R[1] + oy],
      ];
      target = [this.targetClient[0] - own.left, this.targetClient[1] - own.top];
      // full-body rigs at fit zoom are small on screen; keep the beams readable there
      s = Math.max(0.55, Math.min(origins.scale, 6));
    }

    if (want && target && eyes.length === 2) {
      this.emit(dt, eyes, target, s);
      this.burn(dt, target, s);
    }
    this.updateParticles(dt, s);

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pxW, pxH);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawScorch(ctx);
    this.drawSmoke(ctx);
    ctx.globalCompositeOperation = 'lighter';
    this.drawHotSpots(ctx);
    if (this.power > 0 && target && eyes.length === 2 && this.style) {
      for (const eye of eyes) this.drawBeam(ctx, eye, target, s);
      this.drawImpact(ctx, target, s);
      for (const eye of eyes) this.drawEyeFlare(ctx, eye, s);
    }
    this.drawSparks(ctx);
    ctx.globalCompositeOperation = 'source-over';
    this.drewLastFrame = true;
  }

  dispose(): void {
    this.clear();
    this.style = null;
  }

  // ---------------------------------------------------------------- simulation

  private emit(dt: number, eyes: Array<[number, number]>, target: [number, number], s: number): void {
    const p = this.power;
    const carry = this.spawnCarry;
    carry.spark += dt * 300 * p;
    carry.ember += dt * 120 * p;
    carry.smoke += dt * 16 * p;
    while (carry.spark >= 1) {
      carry.spark -= 1;
      // mostly upward fan with a few sparks bouncing in every direction
      const up = Math.random() < 0.78;
      const a = up ? -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15 : Math.random() * Math.PI * 2;
      const sp = (140 + Math.random() * 380) * s;
      this.push({
        x: target[0] + (Math.random() - 0.5) * 4 * s,
        y: target[1] + (Math.random() - 0.5) * 4 * s,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.5,
        size: (1.0 + Math.random() * 1.6) * Math.max(0.8, s),
        kind: Kind.SPARK,
      });
    }
    while (carry.ember >= 1) {
      carry.ember -= 1;
      const eye = eyes[Math.random() < 0.5 ? 0 : 1];
      const t = Math.random();
      const dx = target[0] - eye[0];
      const dy = target[1] - eye[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const side = (Math.random() - 0.5) * 2;
      this.push({
        x: eye[0] + dx * t + nx * side * 3 * s,
        y: eye[1] + dy * t + ny * side * 3 * s,
        vx: nx * side * (18 + Math.random() * 40) * s + (dx / len) * 30 * s,
        vy: ny * side * (18 + Math.random() * 40) * s - (10 + Math.random() * 30) * s,
        life: 0,
        maxLife: 0.3 + Math.random() * 0.6,
        size: (0.9 + Math.random() * 1.6) * Math.max(0.7, s),
        kind: Kind.EMBER,
      });
    }
    while (carry.smoke >= 1) {
      carry.smoke -= 1;
      this.push({
        x: target[0] + (Math.random() - 0.5) * 8 * s,
        y: target[1] - Math.random() * 4 * s,
        vx: (Math.random() - 0.5) * 24 * s,
        vy: -(26 + Math.random() * 40) * s,
        life: 0,
        maxLife: 1.1 + Math.random() * 1.0,
        size: (5 + Math.random() * 6) * s,
        kind: Kind.SMOKE,
      });
    }
  }

  private push(pt: Particle): void {
    if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
    this.particles.push(pt);
  }

  private updateParticles(dt: number, s: number): void {
    const out: Particle[] = [];
    const g = 620 * s;
    for (const pt of this.particles) {
      pt.life += dt;
      if (pt.life >= pt.maxLife) continue;
      if (pt.kind === Kind.SPARK) {
        pt.vy += g * dt;
        pt.vx *= 1 - 1.6 * dt;
        pt.vy *= 1 - 0.6 * dt;
      } else if (pt.kind === Kind.EMBER) {
        pt.vy -= 40 * s * dt;
        pt.vx *= 1 - 2.2 * dt;
        pt.vy *= 1 - 1.2 * dt;
      } else {
        pt.vx *= 1 - 0.8 * dt;
        pt.vy *= 1 - 0.5 * dt;
        pt.size += 14 * s * dt;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      out.push(pt);
    }
    this.particles = out;
    const spots: HotSpot[] = [];
    for (const h of this.hotSpots) {
      h.age += dt;
      if (h.age < h.life) spots.push(h);
    }
    this.hotSpots = spots;
  }

  private burn(dt: number, target: [number, number], s: number): void {
    this.hotAcc += dt;
    while (this.hotAcc >= 1 / 30) {
      this.hotAcc -= 1 / 30;
      const [x, y] = target;
      const cell = Math.max(5, s * 6);
      const key = `${Math.round(x / cell)},${Math.round(y / cell)}`;
      const mark = this.scorchMarks.get(key);
      if (mark) {
        const remaining = Math.max(0, Math.min(1, (SCORCH_LIFE_SEC - (this.age - mark.at)) / SCORCH_FADE_SEC));
        mark.intensity = Math.min(0.88, mark.intensity * remaining * remaining + 0.22);
        mark.at = this.age;
      } else {
        this.scorchMarks.set(key, { x, y, radius: (10 + Math.random() * 3) * s, intensity: 0.35, at: this.age });
      }

      if (this.hotSpots.length >= MAX_HOTSPOTS) this.hotSpots.shift();
      this.hotSpots.push({
        x: x + (Math.random() - 0.5) * 2 * s,
        y: y + (Math.random() - 0.5) * 2 * s,
        r: (5 + Math.random() * 3) * s,
        age: 0,
        life: 1.3 + Math.random() * 0.6,
      });
    }
  }

  private drawScorch(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = 'source-over';
    for (const [key, mark] of this.scorchMarks) {
      const remaining = SCORCH_LIFE_SEC - (this.age - mark.at);
      if (remaining <= 0) {
        this.scorchMarks.delete(key);
        continue;
      }
      ctx.globalAlpha = mark.intensity * Math.min(1, remaining / SCORCH_FADE_SEC) ** 2;
      const r = mark.radius;
      ctx.drawImage(this.scorchSprite, mark.x - r, mark.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- drawing

  private drawBeam(ctx: CanvasRenderingContext2D, eye: [number, number], target: [number, number], s: number): void {
    const st = this.style!;
    const p = this.power;
    const t = this.time;
    const flick = 0.88 + 0.08 * Math.sin(t * 83) + 0.06 * Math.sin(t * 37 + eye[0]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye[0], eye[1]);
    ctx.lineTo(target[0], target[1]);
    ctx.strokeStyle = rgba(st.glow, 0.13 * p);
    ctx.lineWidth = 26 * s * p * flick;
    ctx.stroke();
    ctx.strokeStyle = rgba(st.color, 0.5 * p);
    ctx.lineWidth = 10 * s * p * flick;
    ctx.stroke();
    ctx.strokeStyle = rgba(st.color, 0.85 * p);
    ctx.lineWidth = 4.6 * s * p;
    ctx.stroke();
    ctx.strokeStyle = rgba(st.core, 0.95 * p);
    ctx.lineWidth = 2 * s * p;
    ctx.stroke();
    // energy pulses travelling from the eye to the impact
    const dx = target[0] - eye[0];
    const dy = target[1] - eye[1];
    for (let i = 0; i < 3; i++) {
      const k = (t * 2.6 + i / 3 + eye[0] * 0.001) % 1;
      const x = eye[0] + dx * k;
      const y = eye[1] + dy * k;
      const r = 4.5 * s * p;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, rgba(st.core, 0.8 * p));
      grad.addColorStop(1, rgba(st.color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawEyeFlare(ctx: CanvasRenderingContext2D, eye: [number, number], s: number): void {
    const st = this.style!;
    const p = this.power;
    const pulse = 1 + 0.12 * Math.sin(this.time * 41 + eye[0]);
    const r = 16 * s * p * pulse;
    const grad = ctx.createRadialGradient(eye[0], eye[1], 0, eye[0], eye[1], r);
    grad.addColorStop(0, rgba(st.core, 1 * p));
    grad.addColorStop(0.28, rgba(st.color, 0.85 * p));
    grad.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(eye[0], eye[1], r, 0, Math.PI * 2);
    ctx.fill();
    // anamorphic streak across the eye
    ctx.save();
    ctx.translate(eye[0], eye[1]);
    ctx.scale(1, 0.12);
    const sr = 36 * s * p * pulse;
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, sr);
    sg.addColorStop(0, rgba(st.core, 0.75 * p));
    sg.addColorStop(0.4, rgba(st.color, 0.35 * p));
    sg.addColorStop(1, rgba(st.color, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawImpact(ctx: CanvasRenderingContext2D, target: [number, number], s: number): void {
    const st = this.style!;
    const p = this.power;
    const r = (30 + Math.sin(this.time * 57) * 4) * s * p;
    const grad = ctx.createRadialGradient(target[0], target[1], 0, target[0], target[1], r);
    grad.addColorStop(0, rgba(st.core, 1 * p));
    grad.addColorStop(0.18, rgba([255, 220, 120], 0.9 * p));
    grad.addColorStop(0.45, rgba(st.color, 0.45 * p));
    grad.addColorStop(1, rgba(st.glow, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(target[0], target[1], r, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawHotSpots(ctx: CanvasRenderingContext2D): void {
    for (const h of this.hotSpots) {
      const t = h.age / h.life;
      const c = heatColor(Math.min(1, t * 1.1));
      const a = Math.pow(1 - t, 1.6) * 0.55;
      const r = h.r * (1 + t * 0.35);
      const grad = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, r);
      grad.addColorStop(0, rgba(c, a));
      grad.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSmoke(ctx: CanvasRenderingContext2D): void {
    ctx.globalCompositeOperation = 'source-over';
    for (const pt of this.particles) {
      if (pt.kind !== Kind.SMOKE) continue;
      const t = pt.life / pt.maxLife;
      const a = Math.sin(Math.PI * Math.min(1, t * 1.4)) * 0.16 * (1 - t);
      if (a <= 0.002) continue;
      const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.size);
      grad.addColorStop(0, `rgba(70,64,60,${a})`);
      grad.addColorStop(1, 'rgba(70,64,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSparks(ctx: CanvasRenderingContext2D): void {
    const st = this.style;
    ctx.lineCap = 'round';
    for (const pt of this.particles) {
      if (pt.kind === Kind.SMOKE) continue;
      const t = pt.life / pt.maxLife;
      if (pt.kind === Kind.SPARK) {
        const c = heatColor(t);
        ctx.strokeStyle = rgba(c, 1 - t * t);
        ctx.lineWidth = pt.size * (1 - t * 0.5);
        ctx.beginPath();
        ctx.moveTo(pt.x - pt.vx * 0.016, pt.y - pt.vy * 0.016);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      } else {
        const c = st ? mix(st.core, st.color, Math.min(1, t * 1.6)) : heatColor(t);
        const a = (1 - t) * 0.9;
        const r = pt.size * (1.6 - t * 0.6);
        const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r);
        grad.addColorStop(0, rgba(c, a));
        grad.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}
