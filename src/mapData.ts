import { SeasonId } from './types';

export interface SolidObstacleDef {
  kind: 'factory' | 'container';
  x: number;
  y: number;
  w: number;
  h: number;
  angleDeg?: number;
}

export interface DestructibleWallDef {
  x: number;
  y: number;
  size: number;
}

export interface FoliagePropDef {
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

export interface SeasonMapLayout {
  id: SeasonId;
  groundKey: string;
  foliageFrame: number;
  bgHex: string;
  minimapBg: string;
  borderOuter: number;
  borderInner: number;
  factoryTint: number;
  containerTint: number;
  wallTint: number;
  treadTint: number;
  dustTint: number;
  obstacles: SolidObstacleDef[];
  walls: DestructibleWallDef[];
  foliage: FoliagePropDef[];
}

export const WORLD_WIDTH = 2200;
export const WORLD_HEIGHT = 1500;

export const CAPTURE_ZONE = {
  x: WORLD_WIDTH / 2,
  y: WORLD_HEIGHT / 2,
  radius: 175,
};

export interface BlitzZoneDef {
  x: number;
  y: number;
  radius: number;
  label: string;
}

export const BLITZ_ZONES: BlitzZoneDef[] = [
  { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 168, label: '中央热区' },
  { x: WORLD_WIDTH / 2, y: 390, radius: 152, label: '北区热区' },
  { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 390, radius: 152, label: '南区热区' },
];

export const CTF_BASES = {
  blue: { x: 255, y: WORLD_HEIGHT / 2, radius: 66 },
  red: { x: WORLD_WIDTH - 255, y: WORLD_HEIGHT / 2, radius: 66 },
};

// 8 well-spaced deployment positions per team (supports 3V3, 5V5, and 8V8 with zero overlap)
export const BLUE_SPAWNS: Array<{ x: number; y: number }> = [
  { x: 175, y: 750 },
  { x: 225, y: 515 },
  { x: 225, y: 985 },
  { x: 185, y: 295 },
  { x: 185, y: 1205 },
  { x: 330, y: 380 },
  { x: 330, y: 1120 },
  { x: 125, y: 615 },
];

export const RED_SPAWNS: Array<{ x: number; y: number }> = [
  { x: WORLD_WIDTH - 175, y: 750 },
  { x: WORLD_WIDTH - 225, y: 515 },
  { x: WORLD_WIDTH - 225, y: 985 },
  { x: WORLD_WIDTH - 185, y: 295 },
  { x: WORLD_WIDTH - 185, y: 1205 },
  { x: WORLD_WIDTH - 330, y: 380 },
  { x: WORLD_WIDTH - 330, y: 1120 },
  { x: WORLD_WIDTH - 125, y: 615 },
];

export const SEASON_MAPS: Record<SeasonId, SeasonMapLayout> = {
  spring: {
    id: 'spring',
    groundKey: 'ground_spring',
    foliageFrame: 0,
    bgHex: '#1f2b1e',
    minimapBg: '#1c291c',
    borderOuter: 0x3b4d38,
    borderInner: 0x9cd67e,
    factoryTint: 0xdae4d6,
    containerTint: 0xdfead8,
    wallTint: 0xe8efe4,
    treadTint: 0x262d22,
    dustTint: 0x9ea88e,
    obstacles: [
      { kind: 'factory', x: 560, y: 310, w: 250, h: 175 },
      { kind: 'factory', x: 1640, y: 310, w: 250, h: 175 },
      { kind: 'factory', x: 560, y: 1190, w: 250, h: 175 },
      { kind: 'factory', x: 1640, y: 1190, w: 250, h: 175 },
      { kind: 'container', x: 1100, y: 215, w: 170, h: 84 },
      { kind: 'container', x: 1100, y: 1285, w: 170, h: 84 },
      { kind: 'container', x: 430, y: 750, w: 84, h: 165, angleDeg: 90 },
      { kind: 'container', x: 1770, y: 750, w: 84, h: 165, angleDeg: 90 },
    ],
    walls: [
      { x: 830, y: 615, size: 72 },
      { x: 830, y: 687, size: 72 },
      { x: 830, y: 813, size: 72 },
      { x: 830, y: 885, size: 72 },
      { x: 1370, y: 615, size: 72 },
      { x: 1370, y: 687, size: 72 },
      { x: 1370, y: 813, size: 72 },
      { x: 1370, y: 885, size: 72 },
      { x: 1028, y: 500, size: 72 },
      { x: 1172, y: 500, size: 72 },
      { x: 1028, y: 1000, size: 72 },
      { x: 1172, y: 1000, size: 72 },
      { x: 640, y: 560, size: 72 },
      { x: 640, y: 940, size: 72 },
      { x: 1560, y: 560, size: 72 },
      { x: 1560, y: 940, size: 72 },
      { x: 870, y: 310, size: 72 },
      { x: 1330, y: 310, size: 72 },
      { x: 870, y: 1190, size: 72 },
      { x: 1330, y: 1190, size: 72 },
    ],
    foliage: [
      { x: 350, y: 145, scale: 0.36, rotation: 0.3 },
      { x: 750, y: 145, scale: 0.32, rotation: 1.1 },
      { x: 1450, y: 145, scale: 0.34, rotation: 2.2 },
      { x: 1850, y: 145, scale: 0.36, rotation: 0.8 },
      { x: 350, y: 1355, scale: 0.35, rotation: 1.7 },
      { x: 750, y: 1355, scale: 0.32, rotation: 2.8 },
      { x: 1450, y: 1355, scale: 0.33, rotation: 0.5 },
      { x: 1850, y: 1355, scale: 0.36, rotation: 2.1 },
      { x: 710, y: 445, scale: 0.28, rotation: 0.9 },
      { x: 1490, y: 445, scale: 0.28, rotation: 2.4 },
      { x: 710, y: 1055, scale: 0.28, rotation: 1.4 },
      { x: 1490, y: 1055, scale: 0.28, rotation: 0.2 },
    ],
  },

  summer: {
    id: 'summer',
    groundKey: 'ground_summer',
    foliageFrame: 1,
    bgHex: '#352b1d',
    minimapBg: '#2e2519',
    borderOuter: 0x6b5638,
    borderInner: 0xf4b942,
    factoryTint: 0xf2dfc2,
    containerTint: 0xf5d6a8,
    wallTint: 0xf0e1c6,
    treadTint: 0x4d3a22,
    dustTint: 0xd9b982,
    obstacles: [
      // Staggered arid outpost bunkers for dune-flank combat
      { kind: 'factory', x: 640, y: 400, w: 240, h: 168 },
      { kind: 'factory', x: 1560, y: 1100, w: 240, h: 168 },
      { kind: 'factory', x: 640, y: 1100, w: 240, h: 168 },
      { kind: 'factory', x: 1560, y: 400, w: 240, h: 168 },
      // Forward sand depot containers
      { kind: 'container', x: 960, y: 210, w: 165, h: 80 },
      { kind: 'container', x: 1240, y: 1290, w: 165, h: 80 },
      { kind: 'container', x: 455, y: 750, w: 82, h: 160, angleDeg: 90 },
      { kind: 'container', x: 1745, y: 750, w: 82, h: 160, angleDeg: 90 },
    ],
    walls: [
      // Diamond barricade ring around central desert oasis/zone
      { x: 865, y: 645, size: 72 },
      { x: 865, y: 855, size: 72 },
      { x: 1335, y: 645, size: 72 },
      { x: 1335, y: 855, size: 72 },
      { x: 965, y: 520, size: 72 },
      { x: 1235, y: 520, size: 72 },
      { x: 965, y: 980, size: 72 },
      { x: 1235, y: 980, size: 72 },
      // Mid-lane hull-down cover
      { x: 670, y: 685, size: 72 },
      { x: 670, y: 815, size: 72 },
      { x: 1530, y: 685, size: 72 },
      { x: 1530, y: 815, size: 72 },
      // Outer flank desert checkpoints
      { x: 1100, y: 225, size: 72 },
      { x: 1100, y: 1275, size: 72 },
      { x: 450, y: 495, size: 72 },
      { x: 450, y: 1005, size: 72 },
      { x: 1750, y: 495, size: 72 },
      { x: 1750, y: 1005, size: 72 },
    ],
    foliage: [
      { x: 310, y: 170, scale: 0.34, rotation: 0.5 },
      { x: 820, y: 150, scale: 0.31, rotation: 1.9 },
      { x: 1380, y: 150, scale: 0.32, rotation: 0.2 },
      { x: 1890, y: 170, scale: 0.34, rotation: 2.6 },
      { x: 310, y: 1330, scale: 0.34, rotation: 1.4 },
      { x: 820, y: 1350, scale: 0.30, rotation: 2.9 },
      { x: 1380, y: 1350, scale: 0.32, rotation: 0.8 },
      { x: 1890, y: 1330, scale: 0.34, rotation: 2.1 },
      { x: 525, y: 605, scale: 0.27, rotation: 1.1 },
      { x: 1675, y: 895, scale: 0.27, rotation: 2.3 },
    ],
  },

  autumn: {
    id: 'autumn',
    groundKey: 'ground_autumn',
    foliageFrame: 2,
    bgHex: '#2a1f18',
    minimapBg: '#261c16',
    borderOuter: 0x5c3d28,
    borderInner: 0xe6843c,
    factoryTint: 0xdcc3ad,
    containerTint: 0xd9b396,
    wallTint: 0xd8cab8,
    treadTint: 0x261a11,
    dustTint: 0xa68362,
    obstacles: [
      // Ruined courtyard layout with tight inner lanes and sweeping outer woods
      { kind: 'factory', x: 540, y: 470, w: 235, h: 165 },
      { kind: 'factory', x: 540, y: 1030, w: 235, h: 165 },
      { kind: 'factory', x: 1660, y: 470, w: 235, h: 165 },
      { kind: 'factory', x: 1660, y: 1030, w: 235, h: 165 },
      { kind: 'container', x: 1100, y: 205, w: 176, h: 82 },
      { kind: 'container', x: 1100, y: 1295, w: 176, h: 82 },
      { kind: 'container', x: 815, y: 750, w: 80, h: 155, angleDeg: 90 },
      { kind: 'container', x: 1385, y: 750, w: 80, h: 155, angleDeg: 90 },
    ],
    walls: [
      // Courtyard gates around center
      { x: 960, y: 550, size: 72 },
      { x: 1032, y: 550, size: 72 },
      { x: 1168, y: 550, size: 72 },
      { x: 1240, y: 550, size: 72 },
      { x: 960, y: 950, size: 72 },
      { x: 1032, y: 950, size: 72 },
      { x: 1168, y: 950, size: 72 },
      { x: 1240, y: 950, size: 72 },
      // West & East base cover
      { x: 430, y: 710, size: 72 },
      { x: 430, y: 790, size: 72 },
      { x: 1770, y: 710, size: 72 },
      { x: 1770, y: 790, size: 72 },
      // Forest lane barricades
      { x: 800, y: 310, size: 72 },
      { x: 1400, y: 310, size: 72 },
      { x: 800, y: 1190, size: 72 },
      { x: 1400, y: 1190, size: 72 },
    ],
    foliage: [
      { x: 375, y: 200, scale: 0.36, rotation: 0.4 },
      { x: 650, y: 180, scale: 0.33, rotation: 1.5 },
      { x: 1550, y: 180, scale: 0.34, rotation: 2.3 },
      { x: 1825, y: 200, scale: 0.36, rotation: 0.9 },
      { x: 375, y: 1300, scale: 0.36, rotation: 2.0 },
      { x: 650, y: 1320, scale: 0.33, rotation: 0.7 },
      { x: 1550, y: 1320, scale: 0.33, rotation: 1.8 },
      { x: 1825, y: 1300, scale: 0.35, rotation: 2.7 },
      { x: 700, y: 580, scale: 0.28, rotation: 1.2 },
      { x: 1500, y: 580, scale: 0.28, rotation: 2.5 },
      { x: 700, y: 920, scale: 0.28, rotation: 0.3 },
      { x: 1500, y: 920, scale: 0.28, rotation: 1.9 },
    ],
  },

  winter: {
    id: 'winter',
    groundKey: 'ground_winter',
    foliageFrame: 3,
    bgHex: '#1c242b',
    minimapBg: '#1b242c',
    borderOuter: 0x4b5f70,
    borderInner: 0x9cd6ff,
    factoryTint: 0xd0e2f0,
    containerTint: 0xc2d7e8,
    wallTint: 0xdbeaf5,
    treadTint: 0x26313b,
    dustTint: 0xdbe8f2,
    obstacles: [
      // Polar twin fortress depots with long icy sniper corridors
      { kind: 'factory', x: 600, y: 290, w: 260, h: 170 },
      { kind: 'factory', x: 1600, y: 290, w: 260, h: 170 },
      { kind: 'factory', x: 600, y: 1210, w: 260, h: 170 },
      { kind: 'factory', x: 1600, y: 1210, w: 260, h: 170 },
      // Mid-field snow-dusted steel barriers
      { kind: 'container', x: 430, y: 750, w: 84, h: 170, angleDeg: 90 },
      { kind: 'container', x: 1770, y: 750, w: 84, h: 170, angleDeg: 90 },
      { kind: 'container', x: 1100, y: 525, w: 156, h: 76 },
      { kind: 'container', x: 1100, y: 975, w: 156, h: 76 },
    ],
    walls: [
      // Central polar bunker flanks
      { x: 845, y: 635, size: 72 },
      { x: 845, y: 750, size: 72 },
      { x: 845, y: 865, size: 72 },
      { x: 1355, y: 635, size: 72 },
      { x: 1355, y: 750, size: 72 },
      { x: 1355, y: 865, size: 72 },
      // North & South frozen corridor chokes
      { x: 935, y: 270, size: 72 },
      { x: 1265, y: 270, size: 72 },
      { x: 935, y: 1230, size: 72 },
      { x: 1265, y: 1230, size: 72 },
      // Diagonal snowbank cover
      { x: 645, y: 540, size: 72 },
      { x: 645, y: 960, size: 72 },
      { x: 1555, y: 540, size: 72 },
      { x: 1555, y: 960, size: 72 },
    ],
    foliage: [
      { x: 340, y: 145, scale: 0.35, rotation: 0.2 },
      { x: 820, y: 140, scale: 0.32, rotation: 1.3 },
      { x: 1380, y: 140, scale: 0.32, rotation: 2.1 },
      { x: 1860, y: 145, scale: 0.35, rotation: 0.6 },
      { x: 340, y: 1355, scale: 0.35, rotation: 1.7 },
      { x: 820, y: 1360, scale: 0.32, rotation: 2.8 },
      { x: 1380, y: 1360, scale: 0.32, rotation: 0.9 },
      { x: 1860, y: 1355, scale: 0.35, rotation: 2.4 },
      { x: 425, y: 455, scale: 0.29, rotation: 0.5 },
      { x: 1775, y: 455, scale: 0.29, rotation: 1.8 },
      { x: 425, y: 1045, scale: 0.29, rotation: 2.2 },
      { x: 1775, y: 1045, scale: 0.29, rotation: 1.1 },
    ],
  },
};

// Backwards-compatible default exports (Spring map)
export const SOLID_OBSTACLES = SEASON_MAPS.spring.obstacles;
export const DESTRUCTIBLE_WALLS = SEASON_MAPS.spring.walls;
