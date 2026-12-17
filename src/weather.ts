import Phaser from 'phaser';
import { SeasonId, WEATHER_META, WeatherMode, WeatherType } from './types';

export interface WeatherModifiers {
  speedMult: number;
  turnTraction: number;
  aiVisionMult: number;
  dispersionAdd: number;
  smokeDurationMult: number;
}

interface WeatherDrop {
  sprite: Phaser.GameObjects.Image;
  nx: number; // normalized viewport 0..1
  ny: number; // normalized viewport 0..1
  vx: number; // normalized units/sec
  vy: number;
  phase: number;
  baseScale: number;
  baseAlpha: number;
  fadeAlpha: number; // 0..1 smooth fade-in / fade-out
  fadingOut: boolean;
  kind: WeatherType;
}

interface FogBand {
  sprite: Phaser.GameObjects.Image;
  nx: number;
  ny: number;
  vx: number;
  baseAlpha: number;
  fadeAlpha: number;
  fadingOut: boolean;
}

interface TintSpec {
  r: number;
  g: number;
  b: number;
  a: number;
}

const WEATHER_TINTS: Record<WeatherType, TintSpec> = {
  clear: { r: 0, g: 0, b: 0, a: 0 },
  rain: { r: 18, g: 38, b: 58, a: 0.14 },
  snow: { r: 207, g: 232, b: 255, a: 0.085 },
  fog: { r: 203, g: 217, b: 212, a: 0.15 },
  sandstorm: { r: 200, g: 141, b: 58, a: 0.15 },
};

const SEASON_DYNAMIC_POOLS: Record<SeasonId, WeatherType[]> = {
  spring: ['clear', 'rain', 'fog', 'clear'],
  summer: ['clear', 'sandstorm', 'rain', 'clear'],
  autumn: ['clear', 'rain', 'fog', 'sandstorm'],
  winter: ['snow', 'clear', 'fog', 'snow'],
};

const WEATHER_MODS_BY_TYPE: Record<WeatherType, WeatherModifiers> = {
  clear: {
    speedMult: 1.0,
    turnTraction: 1.0,
    aiVisionMult: 1.0,
    dispersionAdd: 0.0,
    smokeDurationMult: 1.0,
  },
  rain: {
    speedMult: 1.0,
    turnTraction: 0.78,
    aiVisionMult: 0.92,
    dispersionAdd: 0.003,
    smokeDurationMult: 0.88,
  },
  snow: {
    speedMult: 0.94,
    turnTraction: 0.88,
    aiVisionMult: 0.90,
    dispersionAdd: 0.002,
    smokeDurationMult: 0.95,
  },
  fog: {
    speedMult: 1.0,
    turnTraction: 1.0,
    aiVisionMult: 0.76,
    dispersionAdd: 0.0,
    smokeDurationMult: 1.08,
  },
  sandstorm: {
    speedMult: 0.97,
    turnTraction: 0.95,
    aiVisionMult: 0.85,
    dispersionAdd: 0.008,
    smokeDurationMult: 0.82,
  },
};

export class WeatherSystem {
  private scene: Phaser.Scene;
  private mode: WeatherMode = 'clear';
  private activeWeather: WeatherType = 'clear';
  private season: SeasonId = 'spring';

  private tintOverlay!: Phaser.GameObjects.Rectangle;
  private flashOverlay!: Phaser.GameObjects.Rectangle;
  private curTint: TintSpec = { r: 0, g: 0, b: 0, a: 0 };
  private targetTint: TintSpec = { r: 0, g: 0, b: 0, a: 0 };

  private drops: WeatherDrop[] = [];
  private fogBands: FogBand[] = [];
  private splashes: Array<{ sprite: Phaser.GameObjects.Image; life: number; maxLife: number }> = [];
  private splashPool: Phaser.GameObjects.Image[] = [];

  private dynamicTimer = 30;
  private dynamicIndex = 0;
  private lightningTimer = 14;
  private lightningAlpha = 0;
  private splashAccum = 0;
  private elapsed = 0;
  private onWeatherShift?: (weather: WeatherType) => void;

  constructor(scene: Phaser.Scene, onWeatherShift?: (weather: WeatherType) => void) {
    this.scene = scene;
    this.onWeatherShift = onWeatherShift;
    this.createTextures();
    this.initOverlays();
  }

  private createTextures(): void {
    const makeTex = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
      if (this.scene.textures.exists(key)) return;
      const tex = this.scene.textures.createCanvas(key, w, h);
      if (!tex) return;
      draw(tex.getContext());
      tex.refresh();
    };

    // Crisp angled pixel raindrop streak
    makeTex('wx_rain', 6, 18, (ctx) => {
      ctx.fillStyle = 'rgba(175, 220, 255, 0.35)';
      ctx.fillRect(4, 0, 2, 6);
      ctx.fillStyle = 'rgba(205, 236, 255, 0.72)';
      ctx.fillRect(2, 5, 2, 7);
      ctx.fillStyle = 'rgba(235, 248, 255, 0.92)';
      ctx.fillRect(0, 11, 2, 7);
    });

    // Expanding pixel rain puddle ripple
    makeTex('wx_splash', 16, 16, (ctx) => {
      ctx.fillStyle = 'rgba(215, 240, 255, 0.78)';
      ctx.fillRect(5, 2, 6, 2);
      ctx.fillRect(5, 12, 6, 2);
      ctx.fillRect(2, 5, 2, 6);
      ctx.fillRect(12, 5, 2, 6);
      ctx.fillRect(3, 3, 2, 2);
      ctx.fillRect(11, 3, 2, 2);
      ctx.fillRect(3, 11, 2, 2);
      ctx.fillRect(11, 11, 2, 2);
    });

    // Crisp pixel snowflake
    makeTex('wx_snow', 8, 8, (ctx) => {
      ctx.fillStyle = 'rgba(220, 240, 255, 0.6)';
      ctx.fillRect(3, 0, 2, 8);
      ctx.fillRect(0, 3, 8, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, 2, 4, 4);
    });

    // Wind-blown desert sand streak
    makeTex('wx_sand', 18, 4, (ctx) => {
      ctx.fillStyle = 'rgba(235, 195, 125, 0.35)';
      ctx.fillRect(0, 1, 6, 2);
      ctx.fillStyle = 'rgba(242, 206, 138, 0.75)';
      ctx.fillRect(5, 1, 8, 2);
      ctx.fillStyle = 'rgba(255, 228, 175, 0.9)';
      ctx.fillRect(12, 1, 6, 2);
    });

    // Ambient seasonal petal / autumn leaf / frost mote
    makeTex('wx_ambient', 8, 8, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, 0, 4, 2);
      ctx.fillRect(1, 2, 6, 3);
      ctx.fillRect(2, 5, 4, 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(0, 3, 1, 2);
      ctx.fillRect(7, 2, 1, 2);
    });

    // Soft dithered mist cloud for fog/sandstorm atmosphere
    makeTex('wx_fog', 64, 32, (ctx) => {
      const blobs: Array<[number, number, number, string]> = [
        [32, 16, 15, 'rgba(220, 232, 228, 0.24)'],
        [18, 17, 11, 'rgba(210, 224, 220, 0.22)'],
        [46, 16, 12, 'rgba(210, 224, 220, 0.22)'],
        [30, 14, 10, 'rgba(236, 244, 240, 0.26)'],
      ];
      for (const [cx, cy, r, col] of blobs) {
        ctx.fillStyle = col;
        for (let y = -r; y <= r; y += 2) {
          for (let x = -r; x <= r; x += 2) {
            if (x * x + y * y <= r * r) {
              ctx.fillRect(cx + x, cy + y, 2, 2);
            }
          }
        }
      }
    });
  }

  private initOverlays(): void {
    const w = this.scene.scale.width || 1280;
    const h = this.scene.scale.height || 720;
    this.tintOverlay = this.scene.add
      .rectangle(w / 2, h / 2, w + 40, h + 40, 0x000000, 0)
      .setScrollFactor(0)
      .setDepth(42);
    this.flashOverlay = this.scene.add
      .rectangle(w / 2, h / 2, w + 40, h + 40, 0xe8f4ff, 0)
      .setScrollFactor(0)
      .setDepth(46);
  }

  public configure(mode: WeatherMode, season: SeasonId, smooth = false): void {
    this.mode = mode;
    this.season = season;
    this.dynamicTimer = 30;
    this.dynamicIndex = 0;

    if (mode === 'dynamic') {
      const pool = SEASON_DYNAMIC_POOLS[season];
      this.applyActiveWeather(pool[0], false, smooth);
    } else {
      this.applyActiveWeather(mode, false, smooth);
    }
  }

  public getActiveWeather(): WeatherType {
    return this.activeWeather;
  }

  public getMode(): WeatherMode {
    return this.mode;
  }

  public getWindStrength(): number {
    if (this.activeWeather === 'sandstorm') return 2.4;
    if (this.activeWeather === 'rain') return 1.8;
    if (this.activeWeather === 'snow') return 1.4;
    if (this.activeWeather === 'fog') return 0.7;
    return 0.9;
  }

  public getModifiers(): WeatherModifiers {
    return WEATHER_MODS_BY_TYPE[this.activeWeather] ?? WEATHER_MODS_BY_TYPE.clear;
  }

  private clearParticlesImmediate(): void {
    for (const d of this.drops) d.sprite.destroy();
    this.drops = [];
    for (const f of this.fogBands) f.sprite.destroy();
    this.fogBands = [];
    for (const s of this.splashes) this.releaseSplash(s.sprite);
    this.splashes = [];
  }

  private markParticlesFadeOut(): void {
    for (const d of this.drops) d.fadingOut = true;
    for (const f of this.fogBands) f.fadingOut = true;
  }

  private acquireSplash(x: number, y: number): Phaser.GameObjects.Image {
    while (this.splashPool.length > 0) {
      const sp = this.splashPool.pop()!;
      if (sp.scene) {
        sp.setPosition(x, y).setScale(0.45).setAlpha(0.55).setVisible(true).setActive(true);
        return sp;
      }
    }
    return this.scene.add
      .image(x, y, 'wx_splash')
      .setScrollFactor(0)
      .setDepth(43)
      .setScale(0.45)
      .setAlpha(0.55);
  }

  private releaseSplash(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.splashPool.length < 24) {
      this.splashPool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private applyTintImmediate(t: TintSpec): void {
    this.curTint = { ...t };
    const hex = ((Math.round(t.r) & 0xff) << 16) | ((Math.round(t.g) & 0xff) << 8) | (Math.round(t.b) & 0xff);
    this.tintOverlay.setFillStyle(hex, t.a);
  }

  private applyActiveWeather(weather: WeatherType, notify: boolean, smooth: boolean): void {
    this.activeWeather = weather;
    this.lightningAlpha = 0;
    this.lightningTimer = 11 + Math.random() * 10;

    this.targetTint = { ...(WEATHER_TINTS[weather] ?? WEATHER_TINTS.clear) };
    if (smooth) {
      this.markParticlesFadeOut();
    } else {
      this.clearParticlesImmediate();
      this.applyTintImmediate(this.targetTint);
    }

    const startFade = smooth ? 0.0 : 1.0;
    const w = this.scene.scale.width || 1280;
    const h = this.scene.scale.height || 720;

    if (weather === 'rain') {
      const count = 64;
      for (let i = 0; i < count; i++) {
        const nx = Math.random();
        const ny = Math.random();
        const baseAlpha = 0.44 + Math.random() * 0.34;
        const sp = this.scene.add
          .image(nx * w, ny * h, 'wx_rain')
          .setScrollFactor(0)
          .setDepth(44)
          .setScale(0.9 + Math.random() * 0.55)
          .setAlpha(baseAlpha * startFade);
        this.drops.push({
          sprite: sp,
          nx,
          ny,
          vx: -0.22 - Math.random() * 0.08,
          vy: 1.15 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
          baseScale: sp.scaleX,
          baseAlpha,
          fadeAlpha: startFade,
          fadingOut: false,
          kind: 'rain',
        });
      }
    } else if (weather === 'snow') {
      const count = 64;
      for (let i = 0; i < count; i++) {
        const nx = Math.random();
        const ny = Math.random();
        const depthScale = 0.65 + Math.random() * 0.95;
        const baseAlpha = 0.48 + Math.random() * 0.38;
        const sp = this.scene.add
          .image(nx * w, ny * h, 'wx_snow')
          .setScrollFactor(0)
          .setDepth(44)
          .setScale(depthScale)
          .setAlpha(baseAlpha * startFade);
        this.drops.push({
          sprite: sp,
          nx,
          ny,
          vx: -0.05 - Math.random() * 0.07,
          vy: 0.16 + Math.random() * 0.16,
          phase: Math.random() * Math.PI * 2,
          baseScale: depthScale,
          baseAlpha,
          fadeAlpha: startFade,
          fadingOut: false,
          kind: 'snow',
        });
      }
    } else if (weather === 'sandstorm') {
      const count = 54;
      for (let i = 0; i < count; i++) {
        const nx = Math.random();
        const ny = Math.random();
        const baseAlpha = 0.32 + Math.random() * 0.32;
        const sp = this.scene.add
          .image(nx * w, ny * h, 'wx_sand')
          .setScrollFactor(0)
          .setDepth(44)
          .setScale(1.0 + Math.random() * 1.1)
          .setAlpha(baseAlpha * startFade);
        this.drops.push({
          sprite: sp,
          nx,
          ny,
          vx: 0.75 + Math.random() * 0.55,
          vy: 0.08 + Math.random() * 0.08,
          phase: Math.random() * Math.PI * 2,
          baseScale: sp.scaleX,
          baseAlpha,
          fadeAlpha: startFade,
          fadingOut: false,
          kind: 'sandstorm',
        });
      }
      this.spawnMistBands(0xd6a663, 7, 0.22, 0.11, startFade);
    } else if (weather === 'fog') {
      this.spawnMistBands(0xdde8e4, 11, 0.28, 0.035, startFade);
    } else {
      // Clear weather: distinct seasonal ambient particles (spring petals, summer heat motes, autumn leaves, winter frost)
      const count = this.season === 'autumn' ? 28 : this.season === 'spring' ? 24 : 20;
      const seasonTints: Record<SeasonId, number[]> = {
        spring: [0xffb7d5, 0xffe4f0, 0xc9f2a7, 0xfff2a6],
        summer: [0xffe7a8, 0xf2c97d, 0xfff5d6, 0xe8b566],
        autumn: [0xe86b2c, 0xf2a93b, 0xc93b2b, 0xd48535],
        winter: [0xdcf0ff, 0xffffff, 0xb2d8f5, 0xc7e5ff],
      };
      const palette = seasonTints[this.season];
      for (let i = 0; i < count; i++) {
        const nx = Math.random();
        const ny = Math.random();
        const baseAlpha = 0.48 + Math.random() * 0.3;
        const sp = this.scene.add
          .image(nx * w, ny * h, 'wx_ambient')
          .setScrollFactor(0)
          .setDepth(43)
          .setScale((this.season === 'autumn' ? 0.95 : 0.75) + Math.random() * 0.55)
          .setAlpha(baseAlpha * startFade)
          .setTint(palette[i % palette.length]);
        this.drops.push({
          sprite: sp,
          nx,
          ny,
          vx: (this.season === 'summer' ? 0.025 : 0.05) + Math.random() * 0.055,
          vy: (this.season === 'autumn' ? 0.085 : 0.055) + Math.random() * 0.06,
          phase: Math.random() * Math.PI * 2,
          baseScale: sp.scaleX,
          baseAlpha,
          fadeAlpha: startFade,
          fadingOut: false,
          kind: 'clear',
        });
      }
    }

    if (notify) {
      this.onWeatherShift?.(weather);
    }
  }

  private spawnMistBands(tint: number, count: number, maxAlpha: number, speed: number, startFade: number): void {
    const w = this.scene.scale.width || 1280;
    const h = this.scene.scale.height || 720;
    for (let i = 0; i < count; i++) {
      const nx = Math.random();
      const ny =
        i % 3 === 0 ? 0.1 + Math.random() * 0.25 : i % 3 === 1 ? 0.65 + Math.random() * 0.28 : 0.35 + Math.random() * 0.3;
      const alpha = maxAlpha * (0.65 + Math.random() * 0.35);
      const sp = this.scene.add
        .image(nx * w, ny * h, 'wx_fog')
        .setScrollFactor(0)
        .setDepth(43)
        .setScale(4.5 + Math.random() * 3.5)
        .setAlpha(alpha * startFade)
        .setTint(tint);
      this.fogBands.push({
        sprite: sp,
        nx,
        ny,
        vx: speed * (0.7 + Math.random() * 0.6),
        baseAlpha: alpha,
        fadeAlpha: startFade,
        fadingOut: false,
      });
    }
  }

  public handleResize(): void {
    const w = this.scene.scale.width || 1280;
    const h = this.scene.scale.height || 720;
    if (this.tintOverlay) {
      this.tintOverlay.setPosition(w / 2, h / 2).setSize(w + 40, h + 40);
    }
    if (this.flashOverlay) {
      this.flashOverlay.setPosition(w / 2, h / 2).setSize(w + 40, h + 40);
    }
  }

  public update(dt: number, isPlaying: boolean): void {
    this.elapsed += dt;
    const w = this.scene.scale.width || 1280;
    const h = this.scene.scale.height || 720;

    // Dynamic weather cycling during active match with smooth crossfade
    if (this.mode === 'dynamic' && isPlaying) {
      this.dynamicTimer -= dt;
      if (this.dynamicTimer <= 0) {
        this.dynamicTimer = 30;
        const pool = SEASON_DYNAMIC_POOLS[this.season];
        this.dynamicIndex = (this.dynamicIndex + 1) % pool.length;
        const next = pool[this.dynamicIndex];
        if (next !== this.activeWeather) {
          this.applyActiveWeather(next, true, true);
        }
      }
    }

    // Smooth atmospheric tint crossfade (~2.8s convergence)
    const tintLerp = 1 - Math.exp(-1.15 * dt);
    this.curTint.r += (this.targetTint.r - this.curTint.r) * tintLerp;
    this.curTint.g += (this.targetTint.g - this.curTint.g) * tintLerp;
    this.curTint.b += (this.targetTint.b - this.curTint.b) * tintLerp;
    this.curTint.a += (this.targetTint.a - this.curTint.a) * tintLerp;
    const hex =
      ((Math.round(this.curTint.r) & 0xff) << 16) |
      ((Math.round(this.curTint.g) & 0xff) << 8) |
      (Math.round(this.curTint.b) & 0xff);
    this.tintOverlay.setFillStyle(hex, this.curTint.a);

    // Update screen-space weather drops with smooth fade-in / fade-out
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.fadingOut) {
        d.fadeAlpha -= dt * 0.45;
        if (d.fadeAlpha <= 0.01) {
          d.sprite.destroy();
          this.drops.splice(i, 1);
          continue;
        }
      } else if (d.fadeAlpha < 1) {
        d.fadeAlpha = Math.min(1, d.fadeAlpha + dt * 0.42);
      }

      let sway = 0;
      if (d.kind === 'snow' || d.kind === 'clear') {
        sway = Math.sin(this.elapsed * 2.1 + d.phase) * 0.038;
        d.sprite.rotation += (d.kind === 'clear' ? 1.5 : 0.65) * dt;
      }
      d.nx += (d.vx + sway) * dt;
      d.ny += d.vy * dt;

      if (d.nx < -0.04) d.nx += 1.08;
      if (d.nx > 1.04) d.nx -= 1.08;
      if (d.ny < -0.04) d.ny += 1.08;
      if (d.ny > 1.04) d.ny -= 1.08;

      d.sprite.setPosition(d.nx * w, d.ny * h);
      d.sprite.setAlpha(d.baseAlpha * d.fadeAlpha);
    }

    // Update drifting fog/sand bands with smooth fade
    for (let i = this.fogBands.length - 1; i >= 0; i--) {
      const f = this.fogBands[i];
      if (f.fadingOut) {
        f.fadeAlpha -= dt * 0.35;
        if (f.fadeAlpha <= 0.01) {
          f.sprite.destroy();
          this.fogBands.splice(i, 1);
          continue;
        }
      } else if (f.fadeAlpha < 1) {
        f.fadeAlpha = Math.min(1, f.fadeAlpha + dt * 0.35);
      }

      f.nx += f.vx * dt;
      if (f.nx > 1.25) f.nx = -0.25;
      f.sprite.setPosition(f.nx * w, f.ny * h);
      f.sprite.setAlpha(f.baseAlpha * f.fadeAlpha);
    }

    // Rain ground splashes & subtle distant lightning
    if (this.activeWeather === 'rain') {
      this.splashAccum += dt;
      if (this.splashAccum >= 0.06 && this.splashes.length < 18) {
        this.splashAccum = 0;
        const sp = this.acquireSplash(Math.random() * w, Math.random() * h);
        this.splashes.push({ sprite: sp, life: 0.24, maxLife: 0.24 });
      }

      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 14 + Math.random() * 12;
        this.lightningAlpha = 0.22;
      }
    }

    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 1.1);
      this.flashOverlay.setAlpha(this.lightningAlpha);
    } else if (this.flashOverlay.alpha > 0) {
      this.flashOverlay.setAlpha(0);
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.releaseSplash(s.sprite);
        this.splashes.splice(i, 1);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      s.sprite.setScale(0.45 + t * 0.95);
      s.sprite.setAlpha((1 - t) * 0.55);
    }
  }

  public getWeatherLabel(): string {
    return WEATHER_META[this.activeWeather].shortName;
  }

  public destroy(): void {
    this.clearParticlesImmediate();
    for (const sp of this.splashPool) sp.destroy();
    this.splashPool = [];
    this.tintOverlay?.destroy();
    this.flashOverlay?.destroy();
  }
}
