import Phaser from 'phaser';
import { WORLD_HEIGHT, WORLD_WIDTH } from './mapData';
import { TeamId } from './types';

export interface FogUnitSource {
  x: number;
  y: number;
  team: TeamId;
  alive: boolean;
  inSmoke: boolean;
}

export interface FogSmokeSource {
  x: number;
  y: number;
  radius: number;
}

export interface FogGridSnapshot {
  enabled: boolean;
  cols: number;
  rows: number;
  data: Uint8Array;
}

/**
 * Ultra-low-overhead Grid Fog of War system (44x30 cells = 50px per cell).
 * - State 0: Unexplored (deep dark fog)
 * - State 1: Explored (dimmed terrain, enemies hidden)
 * - State 2: Currently visible (clear)
 * Maintains symmetric grids for both Blue and Red teams so AI follows the exact
 * same visibility rules as the human player.
 */
export class FogOfWarSystem {
  public static readonly CELL_SIZE = 50;
  public static readonly COLS = Math.ceil(WORLD_WIDTH / FogOfWarSystem.CELL_SIZE); // 44
  public static readonly ROWS = Math.ceil(WORLD_HEIGHT / FogOfWarSystem.CELL_SIZE); // 30

  private scene: Phaser.Scene;
  private enabled = false;
  private blueGrid: Uint8Array;
  private redGrid: Uint8Array;
  private texKey = 'fog_of_war_grid_tex';
  private canvasTex: Phaser.Textures.CanvasTexture | null = null;
  private overlayImg: Phaser.GameObjects.Image | null = null;
  private updateAccum = 0;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const total = FogOfWarSystem.COLS * FogOfWarSystem.ROWS;
    this.blueGrid = new Uint8Array(total);
    this.redGrid = new Uint8Array(total);
    this.initTextureAndOverlay();
  }

  private initTextureAndOverlay(): void {
    const cols = FogOfWarSystem.COLS;
    const rows = FogOfWarSystem.ROWS;
    if (this.scene.textures.exists(this.texKey)) {
      this.canvasTex = this.scene.textures.get(this.texKey) as Phaser.Textures.CanvasTexture;
    } else {
      this.canvasTex = this.scene.textures.createCanvas(this.texKey, cols, rows);
    }
    this.overlayImg = this.scene.add
      .image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, this.texKey)
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT)
      .setDepth(36)
      .setVisible(false);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.overlayImg) {
      this.overlayImg.setVisible(enabled);
    }
    if (enabled) {
      this.renderBlueFogTexture();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public reset(): void {
    this.blueGrid.fill(0);
    this.redGrid.fill(0);
    this.updateAccum = 1; // force immediate refresh on next tick
    if (this.enabled) {
      this.renderBlueFogTexture();
    }
  }

  public isVisibleToTeam(team: TeamId, worldX: number, worldY: number): boolean {
    if (!this.enabled) return true;
    const col = Math.max(0, Math.min(FogOfWarSystem.COLS - 1, Math.floor(worldX / FogOfWarSystem.CELL_SIZE)));
    const row = Math.max(0, Math.min(FogOfWarSystem.ROWS - 1, Math.floor(worldY / FogOfWarSystem.CELL_SIZE)));
    const grid = team === 'blue' ? this.blueGrid : this.redGrid;
    return grid[row * FogOfWarSystem.COLS + col] === 2;
  }

  public isExploredByTeam(team: TeamId, worldX: number, worldY: number): boolean {
    if (!this.enabled) return true;
    const col = Math.max(0, Math.min(FogOfWarSystem.COLS - 1, Math.floor(worldX / FogOfWarSystem.CELL_SIZE)));
    const row = Math.max(0, Math.min(FogOfWarSystem.ROWS - 1, Math.floor(worldY / FogOfWarSystem.CELL_SIZE)));
    const grid = team === 'blue' ? this.blueGrid : this.redGrid;
    return grid[row * FogOfWarSystem.COLS + col] >= 1;
  }

  public getBlueSnapshot(): FogGridSnapshot {
    return {
      enabled: this.enabled,
      cols: FogOfWarSystem.COLS,
      rows: FogOfWarSystem.ROWS,
      data: this.blueGrid,
    };
  }

  public update(
    dt: number,
    units: readonly FogUnitSource[],
    smokes: readonly FogSmokeSource[],
    baseVisionRadius: number,
    isBlockedBySolid: (x1: number, y1: number, x2: number, y2: number) => boolean,
  ): void {
    if (!this.enabled) {
      if (this.overlayImg?.visible) this.overlayImg.setVisible(false);
      return;
    }
    if (this.overlayImg && !this.overlayImg.visible) {
      this.overlayImg.setVisible(true);
    }

    this.updateAccum += dt;
    if (this.updateAccum < 0.1) return; // ~10 Hz update keeps mobile CPU cost < 0.15ms
    this.updateAccum = 0;

    this.recomputeTeamGrid('blue', this.blueGrid, units, smokes, baseVisionRadius, isBlockedBySolid);
    this.recomputeTeamGrid('red', this.redGrid, units, smokes, baseVisionRadius, isBlockedBySolid);
    this.renderBlueFogTexture();
  }

  private recomputeTeamGrid(
    team: TeamId,
    grid: Uint8Array,
    units: readonly FogUnitSource[],
    smokes: readonly FogSmokeSource[],
    baseVisionRadius: number,
    isBlockedBySolid: (x1: number, y1: number, x2: number, y2: number) => boolean,
  ): void {
    const cols = FogOfWarSystem.COLS;
    const rows = FogOfWarSystem.ROWS;
    const cell = FogOfWarSystem.CELL_SIZE;

    // Demote previously visible (2) -> explored (1)
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] === 2) grid[i] = 1;
    }

    const rCells = Math.ceil(baseVisionRadius / cell);
    const maxDistSq = baseVisionRadius * baseVisionRadius;

    for (const u of units) {
      if (!u.alive || u.team !== team) continue;
      const effectiveRadius = u.inSmoke ? Math.min(baseVisionRadius * 0.58, 290) : baseVisionRadius;
      const effDistSq = effectiveRadius * effectiveRadius;
      const uCol = Math.floor(u.x / cell);
      const uRow = Math.floor(u.y / cell);

      const minC = Math.max(0, uCol - rCells);
      const maxC = Math.min(cols - 1, uCol + rCells);
      const minR = Math.max(0, uRow - rCells);
      const maxR = Math.min(rows - 1, uRow + rCells);

      for (let r = minR; r <= maxR; r++) {
        const cy = (r + 0.5) * cell;
        const dy = cy - u.y;
        const dySq = dy * dy;
        if (dySq > effDistSq) continue;
        const rowOff = r * cols;

        for (let c = minC; c <= maxC; c++) {
          const idx = rowOff + c;
          if (grid[idx] === 2) continue;
          const cx = (c + 0.5) * cell;
          const dx = cx - u.x;
          const dSq = dx * dx + dySq;
          if (dSq > effDistSq || dSq > maxDistSq) continue;

          // Close proximity always visible; beyond 150px check solid obstacle LOS
          if (dSq > 150 * 150 && isBlockedBySolid(u.x, u.y, cx, cy)) {
            continue;
          }

          // Smoke clouds obscure cells inside them unless tank is right next to them
          if (dSq > 145 * 145 && smokes.length > 0) {
            let hiddenBySmoke = false;
            for (const sm of smokes) {
              const sdx = cx - sm.x;
              const sdy = cy - sm.y;
              if (sdx * sdx + sdy * sdy < sm.radius * sm.radius * 0.88) {
                hiddenBySmoke = true;
                break;
              }
            }
            if (hiddenBySmoke) continue;
          }

          grid[idx] = 2;
        }
      }
    }
  }

  private renderBlueFogTexture(): void {
    if (!this.canvasTex) return;
    const ctx = this.canvasTex.getContext();
    const cols = FogOfWarSystem.COLS;
    const rows = FogOfWarSystem.ROWS;
    const imgData = ctx.createImageData(cols, rows);
    const d = imgData.data;

    for (let i = 0; i < this.blueGrid.length; i++) {
      const state = this.blueGrid[i];
      const p = i * 4;
      if (state === 0) {
        // Unexplored: deep tactical dark olive-black fog
        d[p] = 8;
        d[p + 1] = 12;
        d[p + 2] = 10;
        d[p + 3] = 228;
      } else if (state === 1) {
        // Explored: dimmed terrain so geography stays readable
        d[p] = 12;
        d[p + 1] = 18;
        d[p + 2] = 15;
        d[p + 3] = 132;
      } else {
        // Currently visible: fully clear
        d[p] = 0;
        d[p + 1] = 0;
        d[p + 2] = 0;
        d[p + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    this.canvasTex.refresh();
  }

  public destroy(): void {
    this.overlayImg?.destroy();
    this.overlayImg = null;
  }
}
