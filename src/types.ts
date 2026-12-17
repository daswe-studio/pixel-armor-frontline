export type TankArchetypeId =
  | 'leopard2a4'
  | 'leopard2a6'
  | 'm1a2'
  | 't90m'
  | 'ztz99a'
  | 'challenger2';

export type GameMode = '3v3' | '5v5' | '8v8';
export type BattleType = 'domination' | 'tdm' | 'ctf' | 'blitz';
export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type WeatherType = 'clear' | 'rain' | 'snow' | 'fog' | 'sandstorm';
export type WeatherMode = WeatherType | 'dynamic';
export type AiDifficulty = 'easy' | 'normal' | 'hard';
export type AiPersonality = 'aggressive' | 'steady' | 'support';
export type TeamId = 'blue' | 'red';
export type ScreenState = 'title' | 'playing' | 'gameover';
export type DrivingMode = 'classic' | 'free';
export type DriveGear = 'forward' | 'neutral' | 'reverse';

export interface SeasonMeta {
  id: SeasonId;
  name: string;
  shortName: string;
  desc: string;
}

export interface WeatherMeta {
  id: WeatherMode;
  name: string;
  shortName: string;
  desc: string;
}

export interface BattleTypeMeta {
  id: BattleType;
  name: string;
  desc: string;
}

export interface AiDifficultyMeta {
  id: AiDifficulty;
  name: string;
  desc: string;
}

export const AI_DIFFICULTY_META: Record<AiDifficulty, AiDifficultyMeta> = {
  easy: {
    id: 'easy',
    name: '简单',
    desc: 'AI 反应温和、瞄准略缓，适合轻松体验与练手',
  },
  normal: {
    id: 'normal',
    name: '普通',
    desc: '标准战术协作与预判射击，攻防均衡',
  },
  hard: {
    id: 'hard',
    name: '困难',
    desc: '高精度预判、积极侧翼包抄与协同集火（无作弊视野）',
  },
};

export const AI_PERSONALITY_LABEL: Record<AiPersonality, string> = {
  aggressive: '进取型',
  steady: '稳健型',
  support: '支援型',
};

export const SEASON_META: Record<SeasonId, SeasonMeta> = {
  spring: {
    id: 'spring',
    name: '春季绿野',
    shortName: '春·绿野',
    desc: '繁花草地与旧式前哨，视野开阔均衡',
  },
  summer: {
    id: 'summer',
    name: '夏季烈日',
    shortName: '夏·烈日',
    desc: '炙热沙海工业据点，适合起伏掩体对射',
  },
  autumn: {
    id: 'autumn',
    name: '秋季落叶',
    shortName: '秋·落叶',
    desc: '红叶泥泞古堡废墟，巷战穿插紧凑',
  },
  winter: {
    id: 'winter',
    name: '冬季雪原',
    shortName: '冬·雪原',
    desc: '极地冰原双翼要塞，南北远程狙击走廊',
  },
};

export const WEATHER_META: Record<WeatherMode, WeatherMeta> = {
  clear: {
    id: 'clear',
    name: '晴朗',
    shortName: '晴朗',
    desc: '标准视野与路面',
  },
  rain: {
    id: 'rain',
    name: '暴雨',
    shortName: '暴雨',
    desc: '雨幕倾盆·路面微滑',
  },
  snow: {
    id: 'snow',
    name: '暴雪',
    shortName: '暴雪',
    desc: '风雪严寒·车速微降',
  },
  fog: {
    id: 'fog',
    name: '迷雾',
    shortName: '迷雾',
    desc: '低能见度·索敌缩窄',
  },
  sandstorm: {
    id: 'sandstorm',
    name: '沙尘暴',
    shortName: '沙尘',
    desc: '狂沙漫天·散布微增',
  },
  dynamic: {
    id: 'dynamic',
    name: '动态天气',
    shortName: '动态',
    desc: '气象随战局平滑演变',
  },
};

export const BATTLE_TYPE_META: Record<BattleType, BattleTypeMeta> = {
  domination: {
    id: 'domination',
    name: '据点争夺',
    desc: '占领中央据点并击毁敌军赢取积分',
  },
  tdm: {
    id: 'tdm',
    name: '团队歼灭',
    desc: '纯装甲歼灭战，率先达成击毁数获胜',
  },
  ctf: {
    id: 'ctf',
    name: '夺旗大战',
    desc: '深入敌阵夺取战旗并护送回己方基地',
  },
  blitz: {
    id: 'blitz',
    name: '闪电突袭',
    desc: '90秒高速激战，装填提速·热区双倍积分',
  },
};

export interface TankDrivingProfile {
  reverseRatio: number;  // Reverse speed ratio relative to forward (0.55)
  accelRate: number;     // Launch & throttle acceleration blend
  brakeRate: number;     // Active braking deceleration blend
  coastDrag: number;     // Rolling resistance / inertia glide when throttle released
  turnAccel: number;     // Hull angular acceleration blend (weighty feel)
  turnDamping: number;   // Hull rotational inertia damping
  pivotTurnMult: number; // Neutral-turn (in-place pivot) angular rate multiplier
  maxKmh: number;        // Display top speed (km/h) for HUD speedometer
}

export interface TankSpec {
  id: TankArchetypeId;
  name: string;
  role: string;
  desc: string;
  hullKey: string;
  turretKey: string;
  hullScale: number;
  turretScale: number;
  turretOriginX: number;
  turretOriginY: number;
  muzzleLength: number; // px from tank center along turret angle
  bodyRadius: number;   // collision radius in world px
  trackOffsetY: number; // lateral offset from hull center to left/right track band (world px)
  trackLength: number;  // visible track belt length (world px)
  cannonSfx: 'cannon_heavy' | 'cannon_medium';
  maxHp: number;
  damage: number;
  reloadTime: number;
  moveSpeed: number;      // world px/sec
  turnSpeed: number;      // rad/sec
  turretTraverse: number; // rad/sec
  shellSpeed: number;     // world px/sec
  driving: TankDrivingProfile;
  stats: {
    firepower: number;
    armor: number;
    mobility: number;
    reload: number;
  };
}

export const TANK_SPECS: Record<TankArchetypeId, TankSpec> = {
  m1a2: {
    id: 'm1a2',
    name: 'M1A2 艾布拉姆斯',
    role: '突击先锋',
    desc: '燃气轮机强劲动力配合贫铀复合装甲，冲锋稳健、火力凶猛。',
    hullKey: 'hull_m1a2',
    turretKey: 'turret_m1a2',
    hullScale: 0.165,
    turretScale: 0.19,
    turretOriginX: 0.34,
    turretOriginY: 0.50,
    muzzleLength: 54,
    bodyRadius: 28,
    trackOffsetY: 20.5,
    trackLength: 74,
    cannonSfx: 'cannon_heavy',
    maxHp: 450,
    damage: 80,
    reloadTime: 2.55,
    moveSpeed: 132,
    turnSpeed: 3.4,
    turretTraverse: 5.5,
    shellSpeed: 830,
    driving: {
      reverseRatio: 0.55,
      accelRate: 6.4,
      brakeRate: 10.6,
      coastDrag: 3.4,
      turnAccel: 9.2,
      turnDamping: 11.5,
      pivotTurnMult: 1.05,
      maxKmh: 67,
    },
    stats: { firepower: 90, armor: 88, mobility: 86, reload: 74 },
  },
  leopard2a4: {
    id: 'leopard2a4',
    name: '豹2A4',
    role: '均衡主战',
    desc: '方正复合装甲炮塔，火力、防护与机动全面均衡。',
    hullKey: 'hull_leopard2a4',
    turretKey: 'turret_leopard2a4',
    hullScale: 0.15,
    turretScale: 0.175,
    turretOriginX: 0.38,
    turretOriginY: 0.50,
    muzzleLength: 48,
    bodyRadius: 27,
    trackOffsetY: 21.5,
    trackLength: 68,
    cannonSfx: 'cannon_heavy',
    maxHp: 410,
    damage: 70,
    reloadTime: 2.38,
    moveSpeed: 128,
    turnSpeed: 3.3,
    turretTraverse: 5.2,
    shellSpeed: 780,
    driving: {
      reverseRatio: 0.55,
      accelRate: 6.2,
      brakeRate: 11.0,
      coastDrag: 3.8,
      turnAccel: 9.6,
      turnDamping: 12.2,
      pivotTurnMult: 1.06,
      maxKmh: 68,
    },
    stats: { firepower: 80, armor: 82, mobility: 82, reload: 78 },
  },
  leopard2a6: {
    id: 'leopard2a6',
    name: '豹2A6',
    role: '重装狙击',
    desc: '楔形间隙装甲与L/55长身管主炮，单发穿深极高。',
    hullKey: 'hull_leopard2a6',
    turretKey: 'turret_leopard2a6',
    hullScale: 0.165,
    turretScale: 0.185,
    turretOriginX: 0.38,
    turretOriginY: 0.50,
    muzzleLength: 56,
    bodyRadius: 29,
    trackOffsetY: 21.5,
    trackLength: 74,
    cannonSfx: 'cannon_heavy',
    maxHp: 470,
    damage: 94,
    reloadTime: 3.10,
    moveSpeed: 114,
    turnSpeed: 2.9,
    turretTraverse: 4.5,
    shellSpeed: 920,
    driving: {
      reverseRatio: 0.55,
      accelRate: 5.1,
      brakeRate: 10.2,
      coastDrag: 3.1,
      turnAccel: 7.8,
      turnDamping: 10.0,
      pivotTurnMult: 0.96,
      maxKmh: 62,
    },
    stats: { firepower: 98, armor: 90, mobility: 68, reload: 60 },
  },
  t90m: {
    id: 't90m',
    name: 'T-90M 突破',
    role: '反应装甲',
    desc: '紧凑低矮车体披挂反应装甲，自动装弹机射速出众。',
    hullKey: 'hull_t90m',
    turretKey: 'turret_t90m',
    hullScale: 0.155,
    turretScale: 0.19,
    turretOriginX: 0.31,
    turretOriginY: 0.50,
    muzzleLength: 52,
    bodyRadius: 26,
    trackOffsetY: 19.5,
    trackLength: 68,
    cannonSfx: 'cannon_medium',
    maxHp: 390,
    damage: 72,
    reloadTime: 2.08,
    moveSpeed: 126,
    turnSpeed: 3.6,
    turretTraverse: 5.6,
    shellSpeed: 810,
    driving: {
      reverseRatio: 0.55,
      accelRate: 6.8,
      brakeRate: 11.6,
      coastDrag: 4.1,
      turnAccel: 10.8,
      turnDamping: 13.0,
      pivotTurnMult: 1.12,
      maxKmh: 65,
    },
    stats: { firepower: 84, armor: 80, mobility: 80, reload: 94 },
  },
  ztz99a: {
    id: 'ztz99a',
    name: '99A式 主战坦克',
    role: '高速突穿',
    desc: '1500马力高机动底盘与125毫米滑膛炮，擅长侧翼穿插。',
    hullKey: 'hull_ztz99a',
    turretKey: 'turret_ztz99a',
    hullScale: 0.16,
    turretScale: 0.19,
    turretOriginX: 0.31,
    turretOriginY: 0.50,
    muzzleLength: 54,
    bodyRadius: 27,
    trackOffsetY: 20.5,
    trackLength: 71,
    cannonSfx: 'cannon_heavy',
    maxHp: 400,
    damage: 84,
    reloadTime: 2.45,
    moveSpeed: 140,
    turnSpeed: 3.7,
    turretTraverse: 5.8,
    shellSpeed: 880,
    driving: {
      reverseRatio: 0.55,
      accelRate: 7.4,
      brakeRate: 11.8,
      coastDrag: 3.9,
      turnAccel: 11.2,
      turnDamping: 13.4,
      pivotTurnMult: 1.14,
      maxKmh: 76,
    },
    stats: { firepower: 92, armor: 82, mobility: 96, reload: 77 },
  },
  challenger2: {
    id: 'challenger2',
    name: '挑战者2',
    role: '重甲堡垒',
    desc: '乔巴姆厚重复合装甲构筑钢铁壁垒，正面抗线能力极强。',
    hullKey: 'hull_challenger2',
    turretKey: 'turret_challenger2',
    hullScale: 0.17,
    turretScale: 0.19,
    turretOriginX: 0.35,
    turretOriginY: 0.50,
    muzzleLength: 55,
    bodyRadius: 29,
    trackOffsetY: 21.0,
    trackLength: 76,
    cannonSfx: 'cannon_heavy',
    maxHp: 530,
    damage: 82,
    reloadTime: 2.95,
    moveSpeed: 106,
    turnSpeed: 2.7,
    turretTraverse: 4.4,
    shellSpeed: 840,
    driving: {
      reverseRatio: 0.55,
      accelRate: 4.5,
      brakeRate: 9.6,
      coastDrag: 2.8,
      turnAccel: 7.0,
      turnDamping: 9.2,
      pivotTurnMult: 0.92,
      maxKmh: 59,
    },
    stats: { firepower: 88, armor: 99, mobility: 58, reload: 64 },
  },
};

export const TANK_LIST: TankSpec[] = [
  TANK_SPECS.m1a2,
  TANK_SPECS.leopard2a4,
  TANK_SPECS.leopard2a6,
  TANK_SPECS.t90m,
  TANK_SPECS.ztz99a,
  TANK_SPECS.challenger2,
];

export function isValidTankId(id: unknown): id is TankArchetypeId {
  return typeof id === 'string' && id in TANK_SPECS;
}

export function isValidGameMode(id: unknown): id is GameMode {
  return id === '3v3' || id === '5v5' || id === '8v8';
}

export function isValidBattleType(id: unknown): id is BattleType {
  return id === 'domination' || id === 'tdm' || id === 'ctf' || id === 'blitz';
}

export function isValidSeasonId(id: unknown): id is SeasonId {
  return id === 'spring' || id === 'summer' || id === 'autumn' || id === 'winter';
}

export function isValidWeatherMode(id: unknown): id is WeatherMode {
  return (
    id === 'clear' ||
    id === 'rain' ||
    id === 'snow' ||
    id === 'fog' ||
    id === 'sandstorm' ||
    id === 'dynamic'
  );
}

export function isValidAiDifficulty(id: unknown): id is AiDifficulty {
  return id === 'easy' || id === 'normal' || id === 'hard';
}

export interface GameConfig {
  mode: GameMode;
  battleType: BattleType;
  season: SeasonId;
  weather: WeatherMode;
  p1Tank: TankArchetypeId;
  aiDifficulty: AiDifficulty;
  fogOfWar: boolean;
  nightMode: boolean;
}

export type TouchUiMode = 'auto' | 'always' | 'off';
export type FxQuality = 'low' | 'medium' | 'high';
export type HitType = 'normal' | 'crit' | 'ricochet';

export interface GameSettings {
  bgmVolume: number;
  sfxVolume: number;
  engineSfx: boolean;
  drivingMode: DrivingMode;
  showDirectionAssist: boolean;
  touchMode: TouchUiMode;
  shakeIntensity: number; // 0, 0.5, 1.0, 1.4
  fxQuality: FxQuality;
  joystickSize: number; // 0.85, 1.0, 1.18
  joystickOpacity: number; // 0.55, 0.8, 1.0
  joystickSensitivity: number; // 0.75, 1.0, 1.3
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  bgmVolume: 0.7,
  sfxVolume: 1.0,
  engineSfx: true,
  drivingMode: 'free',
  showDirectionAssist: true,
  touchMode: 'auto',
  shakeIntensity: 1.0,
  fxQuality:
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0)
      ? 'medium'
      : 'high',
  joystickSize: 1.0,
  joystickOpacity: 0.85,
  joystickSensitivity: 1.0,
};

export function isValidDrivingMode(id: unknown): id is DrivingMode {
  return id === 'classic' || id === 'free';
}

export function isValidTouchUiMode(id: unknown): id is TouchUiMode {
  return id === 'auto' || id === 'always' || id === 'off';
}

export function isValidFxQuality(id: unknown): id is FxQuality {
  return id === 'low' || id === 'medium' || id === 'high';
}

export interface GameDebugState {
  screen: ScreenState;
  score: number;
  blueScore: number;
  redScore: number;
  targetScore: number;
  timeRemaining: number;
  mode: GameMode;
  battleType: BattleType;
  season: SeasonId;
  weather: WeatherMode;
  activeWeather: WeatherType;
  aiDifficulty: AiDifficulty;
  fogOfWar: boolean;
  nightMode: boolean;
  nightSpottedEnemies: number;
  tankCount: number;
  lives: number;
  zoneOwner: TeamId | 'neutral';
  destructiblesRemaining: number;
  drivingMode: DrivingMode;
  showDirectionAssist: boolean;
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    tank: TankArchetypeId;
    merit: number;
    artilleryUsed: number;
    artilleryRemaining: number;
    artilleryMax: number;
    dispersion: number;
    turretAngle: number;
    hullAngle: number;
    hullAngularVel: number;
    forwardSpeed: number;
    speedKmh: number;
    gear: DriveGear;
    isReversing: boolean;
    isBraking: boolean;
    smokeReady: boolean;
    kills: number;
    inSmoke: boolean;
    skin?: string;
  };
  career?: {
    nickname: string;
    level: number;
    rank: string;
    title: string;
    totalXp: number;
    matchesPlayed: number;
    historyCount: number;
    equippedSkin: string;
    unlockedAchievements: number;
    unlockedSkins: number;
  };
}

export type QuickCommandId = 'focus' | 'backup' | 'flank' | 'nice';
export type TacticalVoiceId = QuickCommandId | 'kill' | 'multikill' | 'ally_kill';

export interface QuickCommandMeta {
  id: QuickCommandId;
  key: '1' | '2' | '3' | '4';
  label: string;
  callout: string;
  accent: string;
}

export const QUICK_COMMANDS: readonly QuickCommandMeta[] = [
  { id: 'focus', key: '1', label: '集火目标', callout: '集火目标！', accent: '#ff6b4a' },
  { id: 'backup', key: '2', label: '请求支援', callout: '请求支援！', accent: '#46a8ff' },
  { id: 'flank', key: '3', label: '注意侧翼', callout: '注意侧翼！', accent: '#f2a93b' },
  { id: 'nice', key: '4', label: '干得漂亮', callout: '干得漂亮！', accent: '#69d96b' },
] as const;

export const QUICK_COMMAND_MAP: Record<QuickCommandId, QuickCommandMeta> = {
  focus: QUICK_COMMANDS[0],
  backup: QUICK_COMMANDS[1],
  flank: QUICK_COMMANDS[2],
  nice: QUICK_COMMANDS[3],
};

export interface GameHandle {
  state: GameDebugState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMatch(overrides?: Partial<GameConfig>): void;
  finishMatch?(): void;
  setSettings?(partial: Partial<GameSettings>): void;
  triggerSmoke(): void;
  triggerArtillery(): void;
  triggerQuickCommand?(cmd: QuickCommandId): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
