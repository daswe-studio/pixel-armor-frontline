import { WORLD_HEIGHT, WORLD_WIDTH } from './mapData';
import { AiDifficulty, AiPersonality, TankArchetypeId } from './types';

export interface AiObstacleBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface AiWallBox {
  x: number;
  y: number;
  size: number;
  intact: boolean;
}

export interface AiDifficultyProfile {
  senseInterval: number;
  thinkInterval: number;
  leadFactor: number;
  aimErrorRad: number;
  turretSpeedMult: number;
  fireAngleTol: number;
  speedMult: number;
  useArtilleryChance: number;
  smokeHpThreshold: number;
}

export const AI_DIFFICULTY_PROFILES: Record<AiDifficulty, AiDifficultyProfile> = {
  easy: {
    senseInterval: 0.16,
    thinkInterval: 1.05,
    leadFactor: 0.28,
    aimErrorRad: 0.11,
    turretSpeedMult: 0.72,
    fireAngleTol: 0.22,
    speedMult: 0.82,
    useArtilleryChance: 0.45,
    smokeHpThreshold: 0.35,
  },
  normal: {
    senseInterval: 0.10,
    thinkInterval: 0.72,
    leadFactor: 0.58,
    aimErrorRad: 0.045,
    turretSpeedMult: 0.92,
    fireAngleTol: 0.16,
    speedMult: 0.88,
    useArtilleryChance: 0.80,
    smokeHpThreshold: 0.46,
  },
  hard: {
    senseInterval: 0.075,
    thinkInterval: 0.48,
    leadFactor: 0.86,
    aimErrorRad: 0.015,
    turretSpeedMult: 1.0,
    fireAngleTol: 0.12,
    speedMult: 0.94,
    useArtilleryChance: 1.0,
    smokeHpThreshold: 0.52,
  },
};

export interface AiPersonalityProfile {
  rangeMult: number;
  pushObjectiveBias: number;
  flankSpread: number;
  assistWeight: number;
  lowHpTargetBonus: number;
}

export const AI_PERSONALITY_PROFILES: Record<AiPersonality, AiPersonalityProfile> = {
  aggressive: {
    rangeMult: 0.76,
    pushObjectiveBias: 1.35,
    flankSpread: 1.15,
    assistWeight: 0.7,
    lowHpTargetBonus: 130,
  },
  steady: {
    rangeMult: 1.08,
    pushObjectiveBias: 1.0,
    flankSpread: 0.95,
    assistWeight: 1.0,
    lowHpTargetBonus: 95,
  },
  support: {
    rangeMult: 1.02,
    pushObjectiveBias: 0.85,
    flankSpread: 0.85,
    assistWeight: 1.45,
    lowHpTargetBonus: 145,
  },
};

/**
 * Rich pool of human-like Chinese tactical commander nicknames for AI tankers.
 */
export const AI_NICKNAME_POOL: readonly string[] = [
  '钢铁老王',
  '夜枭7号',
  '穿甲风暴',
  '孤狼车长',
  '寒霜射手',
  '雷霆重锤',
  '赤焰先锋',
  '北极狐',
  '重装麦克斯',
  '沙漠之鹰',
  '黑曜石',
  '破阵者',
  '猎隼中队',
  '暴风眼',
  '铁壁阿强',
  '幽灵炮手',
  '苍穹卫士',
  '烈阳骑士',
  '狂澜战车',
  '苍狼突击',
  '赤色流星',
  '钢骨先锋',
  '霜刃狙击',
  '暗影游侠',
  '炮火老周',
  '铁甲小陈',
  '荒原猎手',
  '战地老李',
  '重炮阿凯',
  '雪地行者',
  '疾风突穿',
  '堡垒守卫',
  '红隼突击',
  '蓝盾护卫',
  '钨芯穿甲',
  '晨星车长',
];

export function pickAiNicknames(count: number, excludeName: string): string[] {
  const pool = AI_NICKNAME_POOL.filter((n) => n !== excludeName);
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(pool[i % pool.length]);
  }
  return out;
}

export function pickPersonalityForTank(archetype: TankArchetypeId, slotIndex: number): AiPersonality {
  // Bias personality naturally to tank role while preserving squad variety
  if (slotIndex % 3 === 0) {
    return archetype === 'leopard2a6' || archetype === 'challenger2' ? 'steady' : 'aggressive';
  }
  if (slotIndex % 3 === 1) {
    return archetype === 'ztz99a' || archetype === 't90m' ? 'aggressive' : 'steady';
  }
  return 'support';
}

export interface GridWaypoint {
  x: number;
  y: number;
}

/**
 * Lightweight 44x30 coarse A* navigation grid (50px cells) for obstacle-aware
 * tank routing without wall-sticking or spinning.
 */
export class AiNavGrid {
  public static readonly CELL = 50;
  public static readonly COLS = Math.ceil(WORLD_WIDTH / AiNavGrid.CELL); // 44
  public static readonly ROWS = Math.ceil(WORLD_HEIGHT / AiNavGrid.CELL); // 30

  private blocked: Uint8Array;
  private gScore: Float32Array;
  private fScore: Float32Array;
  private cameFrom: Int16Array;
  private closed: Uint8Array;
  private openFlag: Uint8Array;
  private openHeap: number[] = [];

  constructor() {
    const n = AiNavGrid.COLS * AiNavGrid.ROWS;
    this.blocked = new Uint8Array(n);
    this.gScore = new Float32Array(n);
    this.fScore = new Float32Array(n);
    this.cameFrom = new Int16Array(n);
    this.closed = new Uint8Array(n);
    this.openFlag = new Uint8Array(n);
  }

  public rebuild(obstacles: readonly AiObstacleBox[], walls: readonly AiWallBox[]): void {
    const cols = AiNavGrid.COLS;
    const rows = AiNavGrid.ROWS;
    const cell = AiNavGrid.CELL;
    const pad = 26; // tank body clearance margin

    this.blocked.fill(0);

    // Mark outer border rim cells as blocked so paths stay safely inside map
    for (let c = 0; c < cols; c++) {
      this.blocked[c] = 1;
      this.blocked[(rows - 1) * cols + c] = 1;
    }
    for (let r = 0; r < rows; r++) {
      this.blocked[r * cols] = 1;
      this.blocked[r * cols + (cols - 1)] = 1;
    }

    const markRect = (cx: number, cy: number, hw: number, hh: number) => {
      const minC = Math.max(1, Math.floor((cx - hw - pad) / cell));
      const maxC = Math.min(cols - 2, Math.floor((cx + hw + pad) / cell));
      const minR = Math.max(1, Math.floor((cy - hh - pad) / cell));
      const maxR = Math.min(rows - 2, Math.floor((cy + hh + pad) / cell));
      for (let r = minR; r <= maxR; r++) {
        const off = r * cols;
        for (let c = minC; c <= maxC; c++) {
          this.blocked[off + c] = 1;
        }
      }
    };

    for (const obs of obstacles) {
      markRect(obs.x, obs.y, obs.w / 2, obs.h / 2);
    }
    for (const w of walls) {
      if (!w.intact) continue;
      markRect(w.x, w.y, w.size / 2, w.size / 2);
    }
  }

  public isCellBlocked(col: number, row: number): boolean {
    if (col < 0 || col >= AiNavGrid.COLS || row < 0 || row >= AiNavGrid.ROWS) return true;
    return this.blocked[row * AiNavGrid.COLS + col] === 1;
  }

  public findNearestOpenCell(worldX: number, worldY: number): { col: number; row: number } {
    const cols = AiNavGrid.COLS;
    const rows = AiNavGrid.ROWS;
    const c0 = Math.max(1, Math.min(cols - 2, Math.floor(worldX / AiNavGrid.CELL)));
    const r0 = Math.max(1, Math.min(rows - 2, Math.floor(worldY / AiNavGrid.CELL)));
    if (!this.isCellBlocked(c0, r0)) return { col: c0, row: r0 };

    for (let rad = 1; rad <= 5; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (!this.isCellBlocked(nc, nr)) {
            return { col: nc, row: nr };
          }
        }
      }
    }
    return { col: c0, row: r0 };
  }

  /**
   * Runs bounded 8-directional A* and returns a simplified waypoint list (max ~8 waypoints).
   * Returns empty array if already near goal or unreachable within iteration budget.
   */
  public findPath(startX: number, startY: number, goalX: number, goalY: number): GridWaypoint[] {
    const cols = AiNavGrid.COLS;
    const cell = AiNavGrid.CELL;
    const start = this.findNearestOpenCell(startX, startY);
    const goal = this.findNearestOpenCell(goalX, goalY);

    if (start.col === goal.col && start.row === goal.row) {
      return [{ x: goalX, y: goalY }];
    }

    const startIdx = start.row * cols + start.col;
    const goalIdx = goal.row * cols + goal.col;

    this.gScore.fill(1e9);
    this.fScore.fill(1e9);
    this.cameFrom.fill(-1);
    this.closed.fill(0);
    this.openFlag.fill(0);
    this.openHeap.length = 0;

    this.gScore[startIdx] = 0;
    this.fScore[startIdx] = Math.hypot(goal.col - start.col, goal.row - start.row);
    this.openHeap.push(startIdx);
    this.openFlag[startIdx] = 1;

    const dirs: ReadonlyArray<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];

    let iterations = 0;
    const maxIterations = 240;
    let bestClosestIdx = startIdx;
    let bestClosestH = this.fScore[startIdx];

    while (this.openHeap.length > 0 && iterations < maxIterations) {
      iterations++;
      // Pop lowest fScore from open list (small list, linear scan is super fast & zero-alloc)
      let bestPos = 0;
      let cur = this.openHeap[0];
      let bestF = this.fScore[cur];
      for (let i = 1; i < this.openHeap.length; i++) {
        const candidate = this.openHeap[i];
        const cf = this.fScore[candidate];
        if (cf < bestF) {
          bestF = cf;
          cur = candidate;
          bestPos = i;
        }
      }
      const last = this.openHeap.pop()!;
      if (bestPos < this.openHeap.length) {
        this.openHeap[bestPos] = last;
      }
      this.openFlag[cur] = 0;

      if (cur === goalIdx) {
        return this.reconstructPath(cur, goalX, goalY);
      }

      this.closed[cur] = 1;
      const curCol = cur % cols;
      const curRow = (cur - curCol) / cols;
      const hCur = Math.hypot(goal.col - curCol, goal.row - curRow);
      if (hCur < bestClosestH) {
        bestClosestH = hCur;
        bestClosestIdx = cur;
      }

      const curG = this.gScore[cur];

      for (let d = 0; d < dirs.length; d++) {
        const [dc, dr, stepCost] = dirs[d];
        const nc = curCol + dc;
        const nr = curRow + dr;
        if (this.isCellBlocked(nc, nr)) continue;

        // Prevent diagonal corner cutting through solid blocks
        if (dc !== 0 && dr !== 0) {
          if (this.isCellBlocked(curCol + dc, curRow) || this.isCellBlocked(curCol, curRow + dr)) {
            continue;
          }
        }

        const nIdx = nr * cols + nc;
        if (this.closed[nIdx]) continue;

        const tentativeG = curG + stepCost;
        if (tentativeG < this.gScore[nIdx]) {
          this.cameFrom[nIdx] = cur;
          this.gScore[nIdx] = tentativeG;
          this.fScore[nIdx] = tentativeG + Math.hypot(goal.col - nc, goal.row - nr);
          if (!this.openFlag[nIdx]) {
            this.openFlag[nIdx] = 1;
            this.openHeap.push(nIdx);
          }
        }
      }
    }

    if (bestClosestIdx !== startIdx) {
      return this.reconstructPath(bestClosestIdx, goalX, goalY);
    }
    return [{ x: goalX, y: goalY }];
  }

  private reconstructPath(endIdx: number, finalGoalX: number, finalGoalY: number): GridWaypoint[] {
    const cols = AiNavGrid.COLS;
    const cell = AiNavGrid.CELL;
    const raw: GridWaypoint[] = [];
    let cur = endIdx;
    let guard = 0;
    while (cur !== -1 && guard < 120) {
      guard++;
      const c = cur % cols;
      const r = (cur - c) / cols;
      raw.push({ x: (c + 0.5) * cell, y: (r + 0.5) * cell });
      cur = this.cameFrom[cur];
    }
    raw.reverse();
    if (raw.length <= 1) {
      return [{ x: finalGoalX, y: finalGoalY }];
    }
    // Skip start cell and subsample/simplify collinear steps
    const out: GridWaypoint[] = [];
    for (let i = 1; i < raw.length; i++) {
      const prev = raw[i - 1];
      const curr = raw[i];
      const next = raw[i + 1];
      if (next) {
        const dx1 = curr.x - prev.x;
        const dy1 = curr.y - prev.y;
        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        if (dx1 === dx2 && dy1 === dy2) continue; // collinear
      }
      out.push(curr);
    }
    if (out.length === 0) {
      out.push({ x: finalGoalX, y: finalGoalY });
    }
    return out;
  }
}
