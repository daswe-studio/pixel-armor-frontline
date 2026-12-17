import Phaser from 'phaser';
import { TeamId, WeatherType } from './types';

export const NIGHT_VISION = {
  PROXIMITY_RANGE: 150,
  PROXIMITY_SMOKE_RANGE: 115,
  HEADLIGHT_RANGE: 235,
  HEADLIGHT_SMOKE_RANGE: 130,
  HEADLIGHT_HALF_ANGLE: 0.62, // ~35.5 deg
  SEARCHLIGHT_RANGE: 470,
  SEARCHLIGHT_SMOKE_RANGE: 155,
  SEARCHLIGHT_HALF_ANGLE: 0.29, // ~16.6 deg
  MUZZLE_REVEAL_DURATION: 2.0,
  MUZZLE_REVEAL_RANGE: 760,
  SPOT_MEMORY_DURATION: 0.45,
} as const;

export interface NightTankLightSource {
  id: string;
  x: number;
  y: number;
  hullAngle: number;
  turretAngle: number;
  team: TeamId;
  alive: boolean;
  isPlayer: boolean;
  inSmoke: boolean;
  isBraking: boolean;
  isReversing: boolean;
  frontOffset: number;
  rearOffset: number;
  trackLat: number;
  muzzleLength: number;
  spottedByBlue: boolean;
  spottedByRed: boolean;
}

export interface NightShellLight {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface NightWreckLight {
  x: number;
  y: number;
  life: number;
}

export interface NightBeaconLight {
  x: number;
  y: number;
  radius: number;
  rgb: string;
}

interface TransientLight {
  x: number;
  y: number;
  radius: number;
  rgb: string;
  alpha: number;
  life: number;
  maxLife: number;
  cutoutScale: number;
}

export type LightRayCastFn = (
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  maxDist: number,
) => number;

/**
 * Lightweight, mobile-friendly Night Combat lighting renderer.
 * Uses two low-res screen-space CanvasTextures (~360px max dim):
 *  - Depth 34: Darkness overlay with `destination-out` light cutouts
 *  - Depth 35: Additive (`Phaser.BlendModes.ADD`) colored beam & glow layer
 * All beams perform fast analytical ray-vs-AABB clipping so factory ruins and
 * intact concrete walls cast dramatic real-time shadows.
 */
export class NightCombatSystem {
  private scene: Phaser.Scene;
  private enabled = false;
  private darkTexKey = 'night_combat_dark_tex';
  private glowTexKey = 'night_combat_glow_tex';
  private darkTex: Phaser.Textures.CanvasTexture | null = null;
  private glowTex: Phaser.Textures.CanvasTexture | null = null;
  private darkImg: Phaser.GameObjects.Image | null = null;
  private glowImg: Phaser.GameObjects.Image | null = null;
  private cw = 320;
  private ch = 180;
  private elapsed = 0;
  private flashes: TransientLight[] = [];
  // Reusable ray buffer to avoid per-frame allocations
  private rayPtsX = new Float32Array(12);
  private rayPtsY = new Float32Array(12);

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.initLayers();
  }

  private computeTargetSize(): { cw: number; ch: number } {
    const cam = this.scene.cameras?.main;
    const viewW = Math.max(320, cam?.width || this.scene.scale.width || 1280);
    const viewH = Math.max(200, cam?.height || this.scene.scale.height || 720);
    const maxDim = 360;
    const scale = Math.min(0.34, maxDim / Math.max(viewW, viewH));
    const cw = Math.max(128, Math.round(viewW * scale));
    const ch = Math.max(96, Math.round(viewH * scale));
    return { cw, ch };
  }

  private createOrRecreateTexture(
    key: string,
    cw: number,
    ch: number,
  ): Phaser.Textures.CanvasTexture {
    if (this.scene.textures.exists(key)) {
      this.scene.textures.remove(key);
    }
    return this.scene.textures.createCanvas(key, cw, ch)!;
  }

  private initLayers(): void {
    const { cw, ch } = this.computeTargetSize();
    this.cw = cw;
    this.ch = ch;
    this.darkTex = this.createOrRecreateTexture(this.darkTexKey, cw, ch);
    this.glowTex = this.createOrRecreateTexture(this.glowTexKey, cw, ch);

    const cam = this.scene.cameras?.main;
    const viewW = cam?.width || this.scene.scale.width || 1280;
    const viewH = cam?.height || this.scene.scale.height || 720;
    const zoom = Math.max(0.1, cam?.zoom || 1);

    this.darkImg = this.scene.add
      .image(viewW * 0.5, viewH * 0.5, this.darkTexKey)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDisplaySize(viewW / zoom + 4, viewH / zoom + 4)
      .setDepth(34)
      .setVisible(false);

    this.glowImg = this.scene.add
      .image(viewW * 0.5, viewH * 0.5, this.glowTexKey)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDisplaySize(viewW / zoom + 4, viewH / zoom + 4)
      .setDepth(35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.darkImg?.setVisible(enabled);
    this.glowImg?.setVisible(enabled);
    if (!enabled) {
      this.flashes.length = 0;
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public reset(): void {
    this.flashes.length = 0;
    this.elapsed = 0;
  }

  public handleResize(): void {
    const cam = this.scene.cameras?.main;
    const viewW = Math.max(320, cam?.width || this.scene.scale.width || 1280);
    const viewH = Math.max(200, cam?.height || this.scene.scale.height || 720);
    const zoom = Math.max(0.1, cam?.zoom || 1);
    const { cw, ch } = this.computeTargetSize();

    if (Math.abs(cw - this.cw) >= 8 || Math.abs(ch - this.ch) >= 8) {
      this.cw = cw;
      this.ch = ch;
      this.darkTex = this.createOrRecreateTexture(this.darkTexKey, cw, ch);
      this.glowTex = this.createOrRecreateTexture(this.glowTexKey, cw, ch);
      this.darkImg?.setTexture(this.darkTexKey);
      this.glowImg?.setTexture(this.glowTexKey);
    }

    const dispW = viewW / zoom + 4;
    const dispH = viewH / zoom + 4;
    this.darkImg?.setPosition(viewW * 0.5, viewH * 0.5).setDisplaySize(dispW, dispH);
    this.glowImg?.setPosition(viewW * 0.5, viewH * 0.5).setDisplaySize(dispW, dispH);
  }

  public addFlash(
    x: number,
    y: number,
    radius: number,
    rgb: string,
    alpha: number,
    duration: number,
    cutoutScale = 1.0,
  ): void {
    if (!this.enabled) return;
    if (this.flashes.length >= 32) {
      this.flashes.shift();
    }
    this.flashes.push({
      x,
      y,
      radius,
      rgb,
      alpha,
      life: duration,
      maxLife: Math.max(0.02, duration),
      cutoutScale,
    });
  }

  public render(
    dt: number,
    camera: Phaser.Cameras.Scene2D.Camera,
    weather: WeatherType,
    visionMult: number,
    isTitlePreview: boolean,
    tanks: readonly NightTankLightSource[],
    shells: readonly NightShellLight[],
    wrecks: readonly NightWreckLight[],
    beacons: readonly NightBeaconLight[],
    castRay: LightRayCastFn,
  ): void {
    if (!this.enabled || !this.darkTex || !this.glowTex) return;

    this.elapsed += dt;
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) {
        this.flashes.splice(i, 1);
      }
    }

    const wv = camera.worldView;
    const vw = Math.max(1, wv.width);
    const vh = Math.max(1, wv.height);
    const vx = wv.x;
    const vy = wv.y;
    const cw = this.cw;
    const ch = this.ch;
    const sxScale = cw / vw;
    const syScale = ch / vh;
    const rScale = (sxScale + syScale) * 0.5;

    // Ensure overlay covers full viewport regardless of dynamic camera zoom
    this.darkImg?.setPosition(camera.width * 0.5, camera.height * 0.5).setDisplaySize(vw + 4, vh + 4);
    this.glowImg?.setPosition(camera.width * 0.5, camera.height * 0.5).setDisplaySize(vw + 4, vh + 4);

    const toX = (wx: number) => (wx - vx) * sxScale;
    const toY = (wy: number) => (wy - vy) * syScale;

    const dCtx = this.darkTex.getContext();
    const gCtx = this.glowTex.getContext();

    // 1. Fill moody night darkness base
    dCtx.globalCompositeOperation = 'source-over';
    dCtx.clearRect(0, 0, cw, ch);
    if (weather === 'snow') {
      dCtx.fillStyle = 'rgba(10, 16, 30, 0.84)';
    } else if (weather === 'fog' || weather === 'rain') {
      dCtx.fillStyle = 'rgba(5, 9, 18, 0.91)';
    } else if (weather === 'sandstorm') {
      dCtx.fillStyle = 'rgba(14, 11, 14, 0.89)';
    } else {
      dCtx.fillStyle = 'rgba(6, 10, 20, 0.88)';
    }
    dCtx.fillRect(0, 0, cw, ch);
    dCtx.globalCompositeOperation = 'destination-out';

    // 2. Clear additive glow layer
    gCtx.globalCompositeOperation = 'source-over';
    gCtx.clearRect(0, 0, cw, ch);
    gCtx.globalCompositeOperation = 'lighter';

    const cullMargin = NIGHT_VISION.SEARCHLIGHT_RANGE + 120;
    const searchRange = NIGHT_VISION.SEARCHLIGHT_RANGE * Math.max(0.7, visionMult);

    // 3. Tank lighting: proximity halo, headlights, turret searchlight, brake/taillights
    for (let i = 0; i < tanks.length; i++) {
      const t = tanks[i];
      if (!t.alive) continue;
      if (
        t.x < vx - cullMargin ||
        t.x > vx + vw + cullMargin ||
        t.y < vy - cullMargin ||
        t.y > vy + vh + cullMargin
      ) {
        continue;
      }

      const isFriendly = isTitlePreview || t.team === 'blue';
      const isVisibleEnemy = !isFriendly && t.spottedByBlue;
      const cosH = Math.cos(t.hullAngle);
      const sinH = Math.sin(t.hullAngle);
      const perpX = -sinH;
      const perpY = cosH;
      const cosT = Math.cos(t.turretAngle);
      const sinT = Math.sin(t.turretAngle);
      const smokeAtten = t.inSmoke ? 0.62 : 1.0;

      if (isFriendly || isVisibleEnemy) {
        // Soft ambient proximity halo around visible tanks
        const haloR = (isFriendly ? 138 : 82) * smokeAtten;
        this.drawRadialCutout(
          dCtx,
          toX(t.x),
          toY(t.y),
          haloR * rScale,
          isFriendly ? 0.88 : 0.78,
        );

        // Headlights (wider, shorter warm-white beam from hull front)
        const hlOriginX = t.x + cosH * (t.frontOffset - 2);
        const hlOriginY = t.y + sinH * (t.frontOffset - 2);
        const hlLen = NIGHT_VISION.HEADLIGHT_RANGE * (isFriendly ? 1.0 : 0.88) * smokeAtten;
        this.drawRaycastBeam(
          dCtx,
          gCtx,
          hlOriginX,
          hlOriginY,
          t.hullAngle,
          NIGHT_VISION.HEADLIGHT_HALF_ANGLE,
          hlLen,
          5,
          isFriendly ? 0.92 : 0.76,
          '255, 240, 195',
          isFriendly ? 0.24 : 0.18,
          0,
          toX,
          toY,
          rScale,
          castRay,
        );

        // Twin headlight emitter flares at hull front left/right
        const lampLat = t.trackLat * 0.62;
        for (const side of [-1, 1]) {
          const lx = hlOriginX + perpX * lampLat * side;
          const ly = hlOriginY + perpY * lampLat * side;
          this.drawRadialGlow(
            gCtx,
            toX(lx),
            toY(ly),
            16 * rScale,
            '255, 246, 214',
            isFriendly ? 0.42 : 0.30,
          );
        }

        // Turret searchlight (longer, focused beam along turret aim)
        const slOriginX = t.x + cosT * 12;
        const slOriginY = t.y + sinT * 12;
        const slLen = searchRange * (isFriendly ? 1.0 : 0.92) * smokeAtten;
        const slRgb = t.team === 'blue' ? '210, 236, 255' : '255, 220, 195';
        this.drawRaycastBeam(
          dCtx,
          gCtx,
          slOriginX,
          slOriginY,
          t.turretAngle,
          NIGHT_VISION.SEARCHLIGHT_HALF_ANGLE,
          slLen,
          7,
          isFriendly ? 0.97 : 0.84,
          slRgb,
          isFriendly ? 0.28 : 0.22,
          0,
          toX,
          toY,
          rScale,
          castRay,
        );
        // Bright searchlight lens flare on turret front
        this.drawRadialGlow(
          gCtx,
          toX(t.x + cosT * 16),
          toY(t.y + sinT * 16),
          20 * rScale,
          slRgb,
          isFriendly ? 0.48 : 0.35,
        );

        // Brake / Taillights (vivid crimson-red rear glow) + Reverse lights
        const rearX = t.x - cosH * t.rearOffset;
        const rearY = t.y - sinH * t.rearOffset;
        const brakeBoost = t.isBraking ? 1.0 : 0.55;
        this.drawRadialCutout(
          dCtx,
          toX(rearX),
          toY(rearY),
          (t.isBraking ? 52 : 34) * rScale,
          t.isBraking ? 0.65 : 0.42,
        );
        for (const side of [-1, 1]) {
          const tx = rearX + perpX * lampLat * side;
          const ty = rearY + perpY * lampLat * side;
          this.drawRadialGlow(
            gCtx,
            toX(tx),
            toY(ty),
            (t.isBraking ? 26 : 18) * rScale,
            '255, 38, 28',
            0.55 * brakeBoost,
          );
          if (t.isReversing) {
            this.drawRadialGlow(
              gCtx,
              toX(tx - cosH * 3),
              toY(ty - sinH * 3),
              20 * rScale,
              '235, 245, 255',
              0.42,
            );
          }
        }
      } else {
        // Unspotted enemy tank in darkness: keep hull/taillights completely concealed,
        // project only an atmospheric sweeping searchlight beam starting ahead of the turret
        // so the player can spot patrolling enemy searchlights in the dark ruins!
        const slOriginX = t.x + cosT * 16;
        const slOriginY = t.y + sinT * 16;
        const slLen = searchRange * 0.88 * smokeAtten;
        this.drawRaycastBeam(
          dCtx,
          gCtx,
          slOriginX,
          slOriginY,
          t.turretAngle,
          NIGHT_VISION.SEARCHLIGHT_HALF_ANGLE * 0.92,
          slLen,
          7,
          0.44,
          '255, 200, 165',
          0.16,
          44,
          toX,
          toY,
          rScale,
          castRay,
        );
      }
    }

    // 4. Tracer shells: vivid glowing streaks cutting across the night
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i];
      if (s.x < vx - 80 || s.x > vx + vw + 80 || s.y < vy - 80 || s.y > vy + vh + 80) continue;
      const sx = toX(s.x);
      const sy = toY(s.y);
      this.drawRadialCutout(dCtx, sx, sy, 58 * rScale, 0.84);
      this.drawRadialGlow(gCtx, sx, sy, 36 * rScale, '255, 224, 125', 0.62);

      // Short glowing tracer tail behind the shell
      const spd = Math.hypot(s.vx, s.vy);
      if (spd > 1) {
        const tailLen = 34 * rScale;
        const tx = sx - (s.vx / spd) * tailLen;
        const ty = sy - (s.vy / spd) * tailLen;
        const grad = gCtx.createLinearGradient(sx, sy, tx, ty);
        grad.addColorStop(0, 'rgba(255, 236, 155, 0.72)');
        grad.addColorStop(1, 'rgba(255, 165, 55, 0)');
        gCtx.strokeStyle = grad;
        gCtx.lineWidth = Math.max(1.5, 4.5 * rScale);
        gCtx.lineCap = 'round';
        gCtx.beginPath();
        gCtx.moveTo(sx, sy);
        gCtx.lineTo(tx, ty);
        gCtx.stroke();
      }
    }

    // 5. Burning wrecks: flickering ember light in the ruins
    for (let i = 0; i < wrecks.length; i++) {
      const w = wrecks[i];
      if (w.x < vx - 180 || w.x > vx + vw + 180 || w.y < vy - 180 || w.y > vy + vh + 180) continue;
      const lifeFade = Math.min(1, w.life / 3.0);
      const flicker = 0.86 + 0.14 * Math.sin(this.elapsed * 11.5 + i * 2.3);
      const wx = toX(w.x);
      const wy = toY(w.y);
      this.drawRadialCutout(dCtx, wx, wy, 138 * flicker * rScale, 0.85 * lifeFade);
      this.drawRadialGlow(gCtx, wx, wy, 108 * flicker * rScale, '255, 105, 28', 0.46 * lifeFade);
      this.drawRadialGlow(gCtx, wx, wy, 42 * flicker * rScale, '255, 200, 90', 0.38 * lifeFade);
    }

    // 6. Dynamic transient flashes (muzzle flashes, explosions, artillery blasts)
    for (let i = 0; i < this.flashes.length; i++) {
      const f = this.flashes[i];
      if (
        f.x < vx - f.radius - 40 ||
        f.x > vx + vw + f.radius + 40 ||
        f.y < vy - f.radius - 40 ||
        f.y > vy + vh + f.radius + 40
      ) {
        continue;
      }
      const ratio = Math.max(0, Math.min(1, f.life / f.maxLife));
      const eased = ratio * ratio; // snappy flash falloff
      const fx = toX(f.x);
      const fy = toY(f.y);
      this.drawRadialCutout(
        dCtx,
        fx,
        fy,
        f.radius * f.cutoutScale * (0.7 + 0.3 * ratio) * rScale,
        Math.min(0.98, 0.95 * ratio),
      );
      this.drawRadialGlow(gCtx, fx, fy, f.radius * rScale, f.rgb, f.alpha * eased);
    }

    // 7. Subtle objective beacons (capture zone / CTF flags)
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      if (
        b.x < vx - b.radius - 40 ||
        b.x > vx + vw + b.radius + 40 ||
        b.y < vy - b.radius - 40 ||
        b.y > vy + vh + b.radius + 40
      ) {
        continue;
      }
      const bx = toX(b.x);
      const by = toY(b.y);
      this.drawRadialCutout(dCtx, bx, by, b.radius * rScale, 0.34);
      this.drawRadialGlow(gCtx, bx, by, b.radius * 0.85 * rScale, b.rgb, 0.16);
    }

    dCtx.globalCompositeOperation = 'source-over';
    gCtx.globalCompositeOperation = 'source-over';
    this.darkTex.refresh();
    this.glowTex.refresh();
  }

  private drawRadialCutout(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    peakAlpha: number,
  ): void {
    if (radius <= 0.5 || peakAlpha <= 0.01) return;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${peakAlpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(0,0,0,${(peakAlpha * 0.62).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRadialGlow(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    rgb: string,
    peakAlpha: number,
  ): void {
    if (radius <= 0.5 || peakAlpha <= 0.01) return;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, `rgba(${rgb},${peakAlpha.toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(${rgb},${(peakAlpha * 0.48).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRaycastBeam(
    dCtx: CanvasRenderingContext2D,
    gCtx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    centerAngle: number,
    halfAngle: number,
    maxDist: number,
    rayCount: number,
    cutoutAlpha: number,
    glowRgb: string,
    glowAlpha: number,
    startOffset: number,
    toX: (wx: number) => number,
    toY: (wy: number) => number,
    rScale: number,
    castRay: LightRayCastFn,
  ): void {
    const count = Math.min(12, Math.max(3, rayCount));
    const step = (halfAngle * 2) / (count - 1);
    const startA = centerAngle - halfAngle;

    for (let i = 0; i < count; i++) {
      const a = startA + i * step;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const hitDist = castRay(ox, oy, dx, dy, maxDist);
      const dist = Math.max(startOffset + 8, hitDist);
      this.rayPtsX[i] = toX(ox + dx * dist);
      this.rayPtsY[i] = toY(oy + dy * dist);
    }

    const sx = toX(ox + Math.cos(centerAngle) * startOffset);
    const sy = toY(oy + Math.sin(centerAngle) * startOffset);
    const rCanvas = Math.max(4, (maxDist - startOffset) * rScale);

    // Darkness cutout polygon
    if (cutoutAlpha > 0.01) {
      const dGrad = dCtx.createRadialGradient(sx, sy, 0, sx, sy, rCanvas);
      dGrad.addColorStop(0, `rgba(0,0,0,${cutoutAlpha.toFixed(3)})`);
      dGrad.addColorStop(0.62, `rgba(0,0,0,${(cutoutAlpha * 0.64).toFixed(3)})`);
      dGrad.addColorStop(1, 'rgba(0,0,0,0)');
      dCtx.fillStyle = dGrad;
      dCtx.beginPath();
      dCtx.moveTo(sx, sy);
      for (let i = 0; i < count; i++) {
        dCtx.lineTo(this.rayPtsX[i], this.rayPtsY[i]);
      }
      dCtx.closePath();
      dCtx.fill();
    }

    // Additive volumetric glow polygon
    if (glowAlpha > 0.01) {
      const gGrad = gCtx.createRadialGradient(sx, sy, 0, sx, sy, rCanvas);
      gGrad.addColorStop(0, `rgba(${glowRgb},${glowAlpha.toFixed(3)})`);
      gGrad.addColorStop(0.55, `rgba(${glowRgb},${(glowAlpha * 0.45).toFixed(3)})`);
      gGrad.addColorStop(1, `rgba(${glowRgb},0)`);
      gCtx.fillStyle = gGrad;
      gCtx.beginPath();
      gCtx.moveTo(sx, sy);
      for (let i = 0; i < count; i++) {
        gCtx.lineTo(this.rayPtsX[i], this.rayPtsY[i]);
      }
      gCtx.closePath();
      gCtx.fill();
    }
  }

  public destroy(): void {
    this.darkImg?.destroy();
    this.glowImg?.destroy();
    this.darkImg = null;
    this.glowImg = null;
    this.darkTex = null;
    this.glowTex = null;
    this.flashes.length = 0;
  }
}
