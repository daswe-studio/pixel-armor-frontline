import Phaser from 'phaser';
import { SKIN_MAP, SkinId } from './careerData';
import { TANK_SPECS, TankArchetypeId } from './types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Deterministic blocky pixel-art camouflage pattern index (0, 1, or 2)
 * scaled cleanly to the sprite's HD pixel grid so camo patches stay crisp.
 */
function sampleCamoIndex(
  x: number,
  y: number,
  pattern: (typeof SKIN_MAP)[SkinId]['pattern'],
  resScale = 1,
): number {
  if (pattern === 'none') return 1;
  const sx = Math.floor(x / resScale);
  const sy = Math.floor(y / resScale);
  const bx = Math.floor(sx / 6);
  const by = Math.floor(sy / 6);

  if (pattern === 'stripes') {
    const band = Math.floor((sx + sy * 0.65) / 10);
    const wave = Math.floor(Math.sin(by * 0.8) * 1.2);
    return (((band + wave) % 3) + 3) % 3;
  }

  if (pattern === 'splinter') {
    const diag1 = Math.floor((sx * 1.1 - sy * 0.8) / 14);
    const diag2 = Math.floor((sx * 0.4 + sy * 1.2) / 16);
    const h = Math.abs((diag1 * 73856093) ^ (diag2 * 19349663)) % 10;
    return h < 3 ? 0 : h < 6 ? 1 : 2;
  }

  if (pattern === 'digital') {
    const dx = Math.floor(sx / 4);
    const dy = Math.floor(sy / 4);
    const h = Math.abs((dx * 374761393 + dy * 668265263) ^ (dx * dy)) % 11;
    return h < 4 ? 0 : h < 8 ? 1 : 2;
  }

  if (pattern === 'rust') {
    const h = Math.abs((bx * 1597334677) ^ (by * 3812015801)) % 12;
    return h < 5 ? 0 : h < 9 ? 1 : 2;
  }

  if (pattern === 'stealth') {
    const band = (((bx + by) % 5) + 5) % 5;
    if (band === 0) return 2;
    return ((bx * 3 + by) & 1) === 0 ? 0 : 1;
  }

  if (pattern === 'gold') {
    const sheen = Math.floor((sx + sy * 0.5) / 12) % 4;
    if (sheen === 0) return 2;
    if (sheen === 2) return 0;
    return 1;
  }

  // Default: woodland organic pixel blotches
  const nx = Math.floor(sx / 7);
  const ny = Math.floor(sy / 7);
  const v =
    Math.sin(nx * 0.72 + ny * 0.35) +
    Math.cos(ny * 0.88 - nx * 0.41) +
    Math.sin((nx + ny) * 0.45);
  if (v < -0.45) return 0;
  if (v > 0.65) return 2;
  return 1;
}

/**
 * Renders a tank sprite onto an offscreen HTMLCanvasElement with the specified
 * pixel-art camouflage skin while strictly preserving underlying HD metallic
 * bevels, edge highlights, rivets, ERA seams, optic glints, and weathering scratches.
 */
function renderSkinnedCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  skinId: SkinId,
): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, w, h);

  if (skinId === 'default') return canvas;

  const skin = SKIN_MAP[skinId];
  if (!skin) return canvas;

  const palRgb = skin.palette.map(hexToRgb) as [
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  const accentRgb = hexToRgb(skin.accent);
  const resScale = Math.max(1, Math.round(w / 256));

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Precompute luminance buffer so we can extract crisp 1px high-frequency surface detail
  // (metallic bevel edges, rivets, panel seams, weathering scratches) and preserve it intact.
  const lumBuf = new Float32Array(w * h);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i + 3] >= 24) {
      lumBuf[p] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    } else {
      lumBuf[p] = -1;
    }
  }

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const p = rowOff + x;
      const lum = lumBuf[p];
      if (lum < 0) continue;

      const idx = p * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];

      // 1. Preserve deep outlines, dark panel seams, engine louvers, and rubber tracks
      if (lum < 0.19) continue;

      // 2. Preserve cyan/blue optic periscope & thermal sight lenses
      if (b > r + 18 && b > g + 8) continue;

      // 3. Preserve warm headlight glints
      if (r > 215 && g > 205 && b > 145 && b < r - 35) continue;

      // Compute local high-frequency detail (rivets, bevel rims, scratches, dithering)
      let nSum = 0;
      let nCnt = 0;
      if (x > 0 && lumBuf[p - 1] >= 0) {
        nSum += lumBuf[p - 1];
        nCnt++;
      }
      if (x + 1 < w && lumBuf[p + 1] >= 0) {
        nSum += lumBuf[p + 1];
        nCnt++;
      }
      if (y > 0 && lumBuf[p - w] >= 0) {
        nSum += lumBuf[p - w];
        nCnt++;
      }
      if (y + 1 < h && lumBuf[p + w] >= 0) {
        nSum += lumBuf[p + w];
        nCnt++;
      }
      const localAvg = nCnt > 0 ? nSum / nCnt : lum;
      const highFreqDetail = lum - localAvg; // positive on bright bevels/rivets/scratches, negative on grooves

      // Detect bare-steel weathering scratches / bright metallic speculars
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const isMetallicScratch = lum > 0.62 && sat < 0.14 && highFreqDetail > 0.035;

      if (isMetallicScratch && skin.pattern !== 'gold') {
        // Keep bare-steel wear scratches gleaming on top of painted camo!
        const lift = 18;
        d[idx] = Math.min(255, Math.round(r * 0.72 + accentRgb[0] * 0.28 + lift));
        d[idx + 1] = Math.min(255, Math.round(g * 0.72 + accentRgb[1] * 0.28 + lift));
        d[idx + 2] = Math.min(255, Math.round(b * 0.72 + accentRgb[2] * 0.28 + lift));
        continue;
      }

      // 4. Special gleaming specular highlights on stealth/gold skins
      if (lum > 0.80 && (skin.pattern === 'stealth' || skin.pattern === 'gold')) {
        const specBoost = highFreqDetail * 240;
        d[idx] = Math.max(0, Math.min(255, Math.round(accentRgb[0] * 0.84 + r * 0.16 + specBoost)));
        d[idx + 1] = Math.max(0, Math.min(255, Math.round(accentRgb[1] * 0.84 + g * 0.16 + specBoost)));
        d[idx + 2] = Math.max(0, Math.min(255, Math.round(accentRgb[2] * 0.84 + b * 0.16 + specBoost)));
        continue;
      }

      const camoIdx = sampleCamoIndex(x, y, skin.pattern, resScale);
      const [pr, pg, pb] = palRgb[camoIdx];

      // Modulate camo palette by underlying metallic luminance curve + re-inject crisp 1px detail
      const shade = 0.44 + lum * 0.88;
      const detailShift = highFreqDetail * 215;
      const blend = 0.82;

      const nr = Math.max(0, Math.min(255, Math.round(pr * shade * blend + r * (1 - blend) + detailShift)));
      const ng = Math.max(0, Math.min(255, Math.round(pg * shade * blend + g * (1 - blend) + detailShift)));
      const nb = Math.max(0, Math.min(255, Math.round(pb * shade * blend + b * (1 - blend) + detailShift)));

      d[idx] = nr;
      d[idx + 1] = ng;
      d[idx + 2] = nb;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

const dataUrlCache = new Map<string, string>();
const canvasCache = new Map<string, HTMLCanvasElement>();
const imgLoadCache = new Map<string, Promise<HTMLImageElement>>();

export function loadTankImageCached(src: string): Promise<HTMLImageElement> {
  const existing = imgLoadCache.get(src);
  if (existing) return existing;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
  imgLoadCache.set(src, p);
  return p;
}

/**
 * Returns a cached offscreen HTMLCanvasElement (or base HTMLImageElement for default skin)
 * for crisp HD rendering in the Garage Showcase and Turntable preview.
 */
export async function getTankSkinCanvas(
  spritePath: string,
  skinId: SkinId,
): Promise<HTMLImageElement | HTMLCanvasElement> {
  const img = await loadTankImageCached(spritePath);
  if (skinId === 'default') return img;

  const cacheKey = `${spritePath}::${skinId}`;
  const cached = canvasCache.get(cacheKey);
  if (cached) return cached;

  const canvas = renderSkinnedCanvas(img, skinId);
  canvasCache.set(cacheKey, canvas);
  return canvas;
}

/**
 * Returns a cached data URL for a tank sprite with the given cosmetic skin.
 */
export async function getTankSkinDataUrl(spritePath: string, skinId: SkinId): Promise<string> {
  if (skinId === 'default') return spritePath;
  const cacheKey = `${spritePath}::${skinId}`;
  const cached = dataUrlCache.get(cacheKey);
  if (cached) return cached;

  try {
    const canvas = await getTankSkinCanvas(spritePath, skinId);
    const url =
      canvas instanceof HTMLCanvasElement ? canvas.toDataURL('image/png') : spritePath;
    dataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return spritePath;
  }
}

/**
 * Enhances in-game tank readability on busy pixel-art battlefields without losing
 * the pixel-art craft:
 *  - Adds a crisp dark pixel silhouette outline sized to survive 0.16-0.19x downscaling
 *  - Adds a subtle inner rim highlight so hulls separate cleanly from dark ground/rain
 *  - Boosts turret & gun-barrel contrast so aiming direction reads instantaneously
 */
function enhanceCombatClarity(
  source: HTMLImageElement | HTMLCanvasElement,
  kind: 'hull' | 'turret',
): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;

  // Binary opacity mask (1 = solid tank pixel, 0 = transparent)
  const mask = new Uint8Array(total);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    if (d[i + 3] >= 90) mask[p] = 1;
  }

  // Compute crisp pixel outline radius scaled to source sprite resolution
  // At 512px source -> 0.16..0.19 display scale, 6-7px outline ~= 1.0..1.3 crisp screen px;
  // barrel gets a slightly thicker 8px outline so thin barrels survive portrait/mobile downscaling.
  const baseOutlineR = Math.max(2, Math.round((w / 512) * (kind === 'turret' ? 6 : 7)));
  const barrelOutlineR = Math.min(8, Math.max(baseOutlineR + 1, Math.round((w / 512) * 8)));
  const rimR = Math.max(2, Math.round((w / 512) * 4));

  // Fast 2-pass Manhattan/Chebyshev distance approximation for outer outline & inner rim
  // 1) Distance to nearest opaque pixel (for outer dark outline)
  const distToSolid = new Uint8Array(total);
  distToSolid.fill(255);
  for (let p = 0; p < total; p++) {
    if (mask[p]) distToSolid[p] = 0;
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const p = row + x;
      let v = distToSolid[p];
      if (v === 0) continue;
      if (x > 0 && distToSolid[p - 1] + 1 < v) v = distToSolid[p - 1] + 1;
      if (y > 0 && distToSolid[p - w] + 1 < v) v = distToSolid[p - w] + 1;
      distToSolid[p] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const p = row + x;
      let v = distToSolid[p];
      if (v === 0) continue;
      if (x + 1 < w && distToSolid[p + 1] + 1 < v) v = distToSolid[p + 1] + 1;
      if (y + 1 < h && distToSolid[p + w] + 1 < v) v = distToSolid[p + w] + 1;
      distToSolid[p] = v;
    }
  }

  // 2) Distance to nearest transparent pixel (for subtle inner rim contrast)
  const distToEmpty = new Uint8Array(total);
  distToEmpty.fill(255);
  for (let p = 0; p < total; p++) {
    if (!mask[p]) distToEmpty[p] = 0;
  }
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const p = row + x;
      let v = distToEmpty[p];
      if (v === 0) continue;
      if (x > 0 && distToEmpty[p - 1] + 1 < v) v = distToEmpty[p - 1] + 1;
      if (y > 0 && distToEmpty[p - w] + 1 < v) v = distToEmpty[p - w] + 1;
      distToEmpty[p] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    const row = y * w;
    for (let x = w - 1; x >= 0; x--) {
      const p = row + x;
      let v = distToEmpty[p];
      if (v === 0) continue;
      if (x + 1 < w && distToEmpty[p + 1] + 1 < v) v = distToEmpty[p + 1] + 1;
      if (y + 1 < h && distToEmpty[p + w] + 1 < v) v = distToEmpty[p + w] + 1;
      distToEmpty[p] = v;
    }
  }

  // Detect exact gun barrel column bounds on turret sprites (turrets face right +X)
  const centerX = w * 0.5;
  const centerY = h * 0.5;
  const colMinY = new Int16Array(w);
  const colMaxY = new Int16Array(w);
  colMinY.fill(h);
  colMaxY.fill(-1);
  let barrelStartX = Math.floor(w * 0.56);
  let barrelMaxX = Math.floor(w * 0.96);

  if (kind === 'turret') {
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        if (mask[y * w + x]) {
          if (y < colMinY[x]) colMinY[x] = y;
          if (y > colMaxY[x]) colMaxY[x] = y;
        }
      }
    }
    let foundStart = false;
    let foundMax = 0;
    const minSearchX = Math.floor(w * 0.5);
    const maxBarrelColH = h * 0.22;
    for (let x = minSearchX; x < w; x++) {
      if (colMaxY[x] >= colMinY[x]) {
        const colH = colMaxY[x] - colMinY[x];
        if (!foundStart && colH > 0 && colH <= maxBarrelColH) {
          barrelStartX = x;
          foundStart = true;
        }
        if (foundStart) {
          foundMax = x;
        }
      }
    }
    if (foundMax > barrelStartX) {
      barrelMaxX = foundMax;
    }
  }

  const barrelOutlineStartX = barrelStartX - Math.round(w * 0.015);
  const muzzleStartX = barrelMaxX - Math.round(w * 0.085);
  const hullAoRadius = h * 0.35;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const p = row + x;
      const idx = p * 4;

      if (!mask[p]) {
        const dOut = distToSolid[p];
        const inBarrelOutlineZone =
          kind === 'turret' && x >= barrelOutlineStartX && Math.abs(y - centerY) < h * 0.22;
        const localOutlineR = inBarrelOutlineZone ? barrelOutlineR : baseOutlineR;
        if (dOut > 0 && dOut <= localOutlineR) {
          // Crisp dark pixel silhouette outline (slightly heavier & denser around barrel)
          d[idx] = inBarrelOutlineZone ? 8 : 11;
          d[idx + 1] = inBarrelOutlineZone ? 11 : 15;
          d[idx + 2] = inBarrelOutlineZone ? 10 : 13;
          if (inBarrelOutlineZone) {
            d[idx + 3] = dOut <= localOutlineR - 1 ? 252 : 220;
          } else {
            d[idx + 3] = dOut <= localOutlineR - 1 ? 245 : 195;
          }
        }
        continue;
      }

      let r = d[idx];
      let g = d[idx + 1];
      let b = d[idx + 2];

      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const dIn = distToEmpty[p];

      if (kind === 'turret') {
        // Lift turret top armor brightness & micro-contrast for crisp 3D-like separation over hull
        const contrast = 1.20;
        const lift = 26;
        r = (r - 120) * contrast + 120 + lift;
        g = (g - 120) * contrast + 120 + lift;
        b = (b - 120) * contrast + 120 + lift;

        // Extra crisp specular ridge on the gun barrel & bright muzzle brake highlight
        if (x >= barrelStartX && Math.abs(y - centerY) < h * 0.14) {
          const span = Math.max(1, colMaxY[x] - colMinY[x]);
          const relY = (y - colMinY[x]) / span;
          const isMuzzle = x >= muzzleStartX;
          // Lift dark camos slightly on barrel so dark steel still separates over shadows/foliage/smoke
          const darkCamoFloor = lum < 0.34 ? (0.34 - lum) * 58 : 0;

          if (isMuzzle) {
            const muzzleBoost = relY < 0.52 ? 54 : 24;
            r += muzzleBoost + darkCamoFloor;
            g += muzzleBoost + darkCamoFloor;
            b += (muzzleBoost + darkCamoFloor) * 0.96;
          } else if (relY < 0.46) {
            const topBoost = relY < 0.28 ? 46 : 34;
            r += topBoost + darkCamoFloor;
            g += topBoost + darkCamoFloor;
            b += (topBoost + darkCamoFloor) * 0.94;
          } else if (relY > 0.78) {
            // Underside shade along lower barrel edge for cylindrical pixel depth
            r -= 8;
            g -= 8;
            b -= 6;
          } else {
            r += 14 + darkCamoFloor * 0.5;
            g += 14 + darkCamoFloor * 0.5;
            b += (14 + darkCamoFloor * 0.5) * 0.94;
          }
        }
      } else {
        // Hull: slightly deeper armor value so turret roof pops above it cleanly
        const contrast = 1.14;
        const lift = -10;
        r = (r - 118) * contrast + 118 + lift;
        g = (g - 118) * contrast + 118 + lift;
        b = (b - 118) * contrast + 118 + lift;

        // Subtle recessed ambient occlusion around turret ring so hull sits visibly beneath turret
        const distCenter = Math.hypot(x - centerX, y - centerY);
        if (distCenter < hullAoRadius) {
          const aoFactor = 1 - distCenter / hullAoRadius;
          const aoDarken = aoFactor * aoFactor * 20;
          r -= aoDarken;
          g -= aoDarken;
          b -= aoDarken * 0.92;
        }
      }

      // Directional top-left inner rim highlight on outer silhouette edge
      if (dIn >= 1 && dIn <= rimR && lum > 0.15) {
        if (kind === 'turret') {
          const topLeftBias = y < centerY || x < centerX ? 28 : 14;
          r += topLeftBias;
          g += topLeftBias;
          b += topLeftBias * 0.95;
        } else {
          const rimBoost = 12;
          r += rimBoost;
          g += rimBoost;
          b += rimBoost * 0.95;
        }
      }

      d[idx] = Math.max(0, Math.min(255, Math.round(r)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Ensures Phaser has cached offscreen canvas textures for `(archetype, skinId)` with
 * combat clarity outline + hull/turret contrast enhancement, and returns the texture
 * keys to apply on hull & turret sprites.
 */
export function ensurePhaserTankSkinTextures(
  scene: Phaser.Scene,
  archetype: TankArchetypeId,
  skinId: SkinId,
): { hullKey: string; turretKey: string } {
  const spec = TANK_SPECS[archetype];
  const suffix = skinId === 'default' ? 'combat' : `${skinId}__combat`;
  const hullKey = `${spec.hullKey}__${suffix}`;
  const turretKey = `${spec.turretKey}__${suffix}`;

  const ensureOne = (baseKey: string, targetKey: string, kind: 'hull' | 'turret'): string => {
    if (scene.textures.exists(targetKey)) return targetKey;
    if (!scene.textures.exists(baseKey)) return baseKey;
    const tex = scene.textures.get(baseKey);
    const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!src) return baseKey;
    try {
      const skinned = skinId === 'default' ? src : renderSkinnedCanvas(src, skinId);
      const enhanced = enhanceCombatClarity(skinned, kind);
      scene.textures.addCanvas(targetKey, enhanced);
      return targetKey;
    } catch {
      return baseKey;
    }
  };

  return {
    hullKey: ensureOne(spec.hullKey, hullKey, 'hull'),
    turretKey: ensureOne(spec.turretKey, turretKey, 'turret'),
  };
}

/** Generates a crisp 24x24 pixel-art camo swatch SVG for UI cards. */
export function renderSkinSwatchSvg(skinId: SkinId, className = 'skin-swatch-svg'): string {
  const skin = SKIN_MAP[skinId] ?? SKIN_MAP.default;
  const rects: string[] = [];
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) {
      const idx =
        skin.pattern === 'none'
          ? (x + y) % 3 === 0
            ? 0
            : (x + y) % 3 === 1
              ? 1
              : 2
          : sampleCamoIndex(x * 7, y * 7, skin.pattern, 1);
      rects.push(`<rect x="${x * 4}" y="${y * 4}" width="4" height="4" fill="${skin.palette[idx]}"/>`);
    }
  }
  rects.push(`<rect x="18" y="18" width="4" height="4" fill="${skin.accent}"/>`);
  return `<svg class="${className}" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}
