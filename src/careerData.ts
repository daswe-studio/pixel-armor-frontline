import {
  AiDifficulty,
  BattleType,
  GameMode,
  isValidAiDifficulty,
  isValidBattleType,
  isValidGameMode,
  isValidSeasonId,
  isValidTankId,
  SeasonId,
  TankArchetypeId,
  TeamId,
} from './types';

export type AvatarId =
  | 'helmet_olive'
  | 'goggles_desert'
  | 'visor_arctic'
  | 'beret_elite'
  | 'skull_night'
  | 'crown_ace'
  | 'pilot_visor'
  | 'medic_field'
  | 'veteran_scar'
  | 'commander_gold';

export type SkinId =
  | 'default'
  | 'forest_camo'
  | 'desert_storm'
  | 'arctic_snow'
  | 'industrial_rust'
  | 'urban_digital'
  | 'night_ghost'
  | 'gold_glory'
  | 'crimson_guard'
  | 'cobalt_navy'
  | 'emerald_viper'
  | 'obsidian_forge';

export type AchievementId =
  | 'first_win'
  | 'veteran_100'
  | 'four_seasons'
  | 'iron_tide'
  | 'win_streak_3'
  | 'sharpshooter'
  | 'capture_vanguard'
  | 'mvp_ace'
  | 'damage_10k'
  | 'assist_master'
  | 'blitz_winner'
  | 'ctf_hero'
  | 'fog_hunter'
  | 'hard_victor';

export type TitleId =
  | 'recruit_tanker'
  | 'steel_vanguard'
  | 'season_walker'
  | 'unstoppable'
  | 'ace_gunner'
  | 'battlefield_mvp'
  | 'fog_stalker'
  | 'tactical_master'
  | 'iron_marshal';

export type CombatGrade = 'S' | 'A' | 'B' | 'C';

export interface MilitaryRankMeta {
  index: number;
  name: string;
  minLevel: number;
  accent: string;
  bars: number;
  stars: number;
}

export const MILITARY_RANKS: readonly MilitaryRankMeta[] = [
  { index: 0, name: '列兵', minLevel: 1, accent: '#98b288', bars: 1, stars: 0 },
  { index: 1, name: '下士', minLevel: 2, accent: '#98b288', bars: 2, stars: 0 },
  { index: 2, name: '中士', minLevel: 4, accent: '#b8d4a4', bars: 3, stars: 0 },
  { index: 3, name: '上士', minLevel: 6, accent: '#69d96b', bars: 4, stars: 0 },
  { index: 4, name: '少尉', minLevel: 8, accent: '#46a8ff', bars: 1, stars: 1 },
  { index: 5, name: '中尉', minLevel: 11, accent: '#46a8ff', bars: 1, stars: 2 },
  { index: 6, name: '上尉', minLevel: 14, accent: '#70c4ff', bars: 1, stars: 3 },
  { index: 7, name: '少校', minLevel: 18, accent: '#f2a93b', bars: 2, stars: 1 },
  { index: 8, name: '中校', minLevel: 22, accent: '#f2a93b', bars: 2, stars: 2 },
  { index: 9, name: '上校', minLevel: 27, accent: '#ffd466', bars: 2, stars: 3 },
  { index: 10, name: '准将', minLevel: 33, accent: '#ff944d', bars: 3, stars: 2 },
  { index: 11, name: '装甲元帅', minLevel: 40, accent: '#ffe17d', bars: 3, stars: 3 },
];

export function getMilitaryRank(level: number): MilitaryRankMeta {
  let rank = MILITARY_RANKS[0];
  for (const r of MILITARY_RANKS) {
    if (level >= r.minLevel) rank = r;
  }
  return rank;
}

export interface TitleMeta {
  id: TitleId;
  name: string;
  unlockHint: string;
  unlockLevel?: number;
  unlockAchievement?: AchievementId;
  defaultUnlocked?: boolean;
  accent: string;
}

export const TITLE_LIST: TitleMeta[] = [
  {
    id: 'recruit_tanker',
    name: '装甲新兵',
    unlockHint: '初始解锁',
    defaultUnlocked: true,
    accent: '#98b288',
  },
  {
    id: 'steel_vanguard',
    name: '钢铁先锋',
    unlockHint: '达成【首次胜利】解锁',
    unlockAchievement: 'first_win',
    accent: '#69d96b',
  },
  {
    id: 'season_walker',
    name: '四季旅人',
    unlockHint: '达成【四季旅行者】解锁',
    unlockAchievement: 'four_seasons',
    accent: '#8fd0ff',
  },
  {
    id: 'unstoppable',
    name: '连胜战神',
    unlockHint: '达成【势不可挡】解锁',
    unlockAchievement: 'win_streak_3',
    accent: '#f2a93b',
  },
  {
    id: 'ace_gunner',
    name: '王牌炮手',
    unlockHint: '达成【战场神射手】解锁',
    unlockAchievement: 'sharpshooter',
    accent: '#4fe3c1',
  },
  {
    id: 'battlefield_mvp',
    name: '战区核心',
    unlockHint: '达成【王牌车长】解锁',
    unlockAchievement: 'mvp_ace',
    accent: '#ffd466',
  },
  {
    id: 'fog_stalker',
    name: '迷雾猎手',
    unlockHint: '达成【迷雾猎手】解锁',
    unlockAchievement: 'fog_hunter',
    accent: '#9cb5cc',
  },
  {
    id: 'tactical_master',
    name: '硬核统帅',
    unlockHint: '达成【硬核指挥官】解锁',
    unlockAchievement: 'hard_victor',
    accent: '#ff7059',
  },
  {
    id: 'iron_marshal',
    name: '铁甲元勋',
    unlockHint: '达到 Lv.15 或达成【百场老兵】解锁',
    unlockLevel: 15,
    unlockAchievement: 'veteran_100',
    accent: '#ffe17d',
  },
];

export interface AvatarMeta {
  id: AvatarId;
  name: string;
  unlockHint: string;
  unlockLevel?: number;
  unlockAchievement?: AchievementId;
  defaultUnlocked?: boolean;
}

export interface SkinMeta {
  id: SkinId;
  name: string;
  desc: string;
  unlockHint: string;
  unlockLevel?: number;
  unlockAchievement?: AchievementId;
  defaultUnlocked?: boolean;
  // 3-color tactical camo palette (dark, mid, light) + optional accent
  palette: [string, string, string];
  accent: string;
  pattern: 'none' | 'woodland' | 'stripes' | 'splinter' | 'rust' | 'digital' | 'stealth' | 'gold';
}

export interface AchievementMeta {
  id: AchievementId;
  name: string;
  desc: string;
  target: number;
  rewardText: string;
  rewardSkin?: SkinId;
  rewardAvatar?: AvatarId;
  rewardTitle?: TitleId;
  accentColor: string;
}

export interface CareerProfile {
  nickname: string;
  avatarId: AvatarId;
  totalXp: number;
}

export interface CareerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  totalPlayTimeSec: number;
  totalKills: number;
  totalAssists: number;
  totalDeaths: number;
  totalDamage: number;
  totalCaptures: number;
  mvpCount: number;
  currentWinStreak: number;
  bestWinStreak: number;
  maxKillsInMatch: number;
  blitzWins: number;
  ctfWins: number;
  fogWins: number;
  hardWins: number;
  tankUsage: Partial<Record<TankArchetypeId, number>>;
  seasonsPlayed: Partial<Record<SeasonId, number>>;
}

export interface MatchHistoryEntry {
  timestamp: number;
  victory: boolean;
  draw: boolean;
  mode: GameMode;
  battleType: BattleType;
  season: SeasonId;
  aiDifficulty: AiDifficulty;
  fogOfWar: boolean;
  nightMode?: boolean;
  tank: TankArchetypeId;
  blueScore: number;
  redScore: number;
  kills: number;
  assists: number;
  deaths: number;
  damage: number;
  score: number;
  grade: CombatGrade;
  isMvp: boolean;
  durationSec: number;
}

export const MAX_MATCH_HISTORY = 20;

export interface CareerSaveData {
  schemaVersion: number;
  profile: CareerProfile;
  stats: CareerStats;
  unlockedAchievements: AchievementId[];
  unlockedSkins: SkinId[];
  unlockedAvatars: AvatarId[];
  unlockedTitles: TitleId[];
  equippedSkin: SkinId;
  equippedTitle: TitleId;
  matchHistory: MatchHistoryEntry[];
  updatedAt: number;
}

export interface MatchParticipantStats {
  id: string;
  name: string;
  team: TeamId;
  isPlayer: boolean;
  archetype: TankArchetypeId;
  kills: number;
  assists: number;
  deaths: number;
  damage: number;
  captures: number;
  score: number;
  isMvp: boolean;
}

export interface MatchEndInput {
  victory: boolean;
  draw: boolean;
  blueScore: number;
  redScore: number;
  season: SeasonId;
  battleType: BattleType;
  mode: GameMode;
  aiDifficulty?: AiDifficulty;
  fogOfWar?: boolean;
  nightMode?: boolean;
  durationSec: number;
  playerTank: TankArchetypeId;
  participants: MatchParticipantStats[];
}

export interface MatchSummaryResult {
  victory: boolean;
  draw: boolean;
  blueScore: number;
  redScore: number;
  season: SeasonId;
  battleType: BattleType;
  mode: GameMode;
  aiDifficulty: AiDifficulty;
  fogOfWar: boolean;
  nightMode: boolean;
  durationSec: number;
  playerStats: MatchParticipantStats;
  mvpParticipant: MatchParticipantStats | null;
  playerRank: number;
  grade: CombatGrade;
  participants: MatchParticipantStats[];
  xpEarned: number;
  xpBreakdown: {
    base: number;
    combat: number;
    victoryBonus: number;
    mvpBonus: number;
  };
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  oldRank: MilitaryRankMeta;
  newRank: MilitaryRankMeta;
  rankUp: boolean;
  levelProgress: LevelProgress;
  newlyUnlockedAchievements: AchievementId[];
  newlyUnlockedSkins: SkinId[];
  newlyUnlockedAvatars: AvatarId[];
  newlyUnlockedTitles: TitleId[];
}

export interface LevelProgress {
  level: number;
  currentXp: number;
  requiredXp: number;
  ratio: number;
  totalXp: number;
}

export const AVATAR_LIST: AvatarMeta[] = [
  {
    id: 'helmet_olive',
    name: '钢铁车长',
    unlockHint: '初始解锁',
    defaultUnlocked: true,
  },
  {
    id: 'goggles_desert',
    name: '沙海突击',
    unlockHint: '初始解锁',
    defaultUnlocked: true,
  },
  {
    id: 'visor_arctic',
    name: '极地猎手',
    unlockHint: '达到 Lv.3 解锁',
    unlockLevel: 3,
  },
  {
    id: 'beret_elite',
    name: '精英教官',
    unlockHint: '达到 Lv.5 解锁',
    unlockLevel: 5,
  },
  {
    id: 'pilot_visor',
    name: '战术侦察',
    unlockHint: '达成【迷雾猎手】或 Lv.4 解锁',
    unlockLevel: 4,
    unlockAchievement: 'fog_hunter',
  },
  {
    id: 'medic_field',
    name: '战地支援',
    unlockHint: '达成【协同大师】或 Lv.6 解锁',
    unlockLevel: 6,
    unlockAchievement: 'assist_master',
  },
  {
    id: 'skull_night',
    name: '暗夜幽灵',
    unlockHint: '达成【战场神射手】解锁',
    unlockAchievement: 'sharpshooter',
  },
  {
    id: 'veteran_scar',
    name: '历战老兵',
    unlockHint: '达成【硬核指挥官】或 Lv.9 解锁',
    unlockLevel: 9,
    unlockAchievement: 'hard_victor',
  },
  {
    id: 'crown_ace',
    name: '荣耀王牌',
    unlockHint: '达成【王牌车长】解锁',
    unlockAchievement: 'mvp_ace',
  },
  {
    id: 'commander_gold',
    name: '黄金统帅',
    unlockHint: '达到 Lv.12 解锁',
    unlockLevel: 12,
  },
];

export const SKIN_LIST: SkinMeta[] = [
  {
    id: 'default',
    name: '标准军绿',
    desc: '经典现役装甲出厂涂装，稳重可靠。',
    unlockHint: '初始解锁',
    defaultUnlocked: true,
    palette: ['#4e6346', '#6b825e', '#8ba37c'],
    accent: '#d8e3cf',
    pattern: 'none',
  },
  {
    id: 'forest_camo',
    name: '森林迷彩',
    desc: '经典三色丛林斑块迷彩，适合绿野伏击。',
    unlockHint: '达成【首次胜利】或 Lv.2 解锁',
    unlockLevel: 2,
    unlockAchievement: 'first_win',
    palette: ['#2e472c', '#537341', '#8a7248'],
    accent: '#98c776',
    pattern: 'woodland',
  },
  {
    id: 'desert_storm',
    name: '沙漠风暴',
    desc: '炙热戈壁条纹涂装，沙海行动专属外观。',
    unlockHint: '达成【势不可挡】或 Lv.3 解锁',
    unlockLevel: 3,
    unlockAchievement: 'win_streak_3',
    palette: ['#9c7b4f', '#c7a46b', '#e6cd99'],
    accent: '#ffe29a',
    pattern: 'stripes',
  },
  {
    id: 'arctic_snow',
    name: '极地雪原',
    desc: '雪白与冰蓝折线迷彩，凛冬战场隐蔽涂装。',
    unlockHint: '达成【四季旅行者】或 Lv.4 解锁',
    unlockLevel: 4,
    unlockAchievement: 'four_seasons',
    palette: ['#7294ad', '#b8d1e0', '#edf5fa'],
    accent: '#8fd0ff',
    pattern: 'splinter',
  },
  {
    id: 'industrial_rust',
    name: '工业锈迹',
    desc: '废土厂区历战斑驳涂装，配以警示条纹。',
    unlockHint: '达成【钢铁洪流】或 Lv.5 解锁',
    unlockLevel: 5,
    unlockAchievement: 'iron_tide',
    palette: ['#57463e', '#8c5339', '#b87649'],
    accent: '#f2a93b',
    pattern: 'rust',
  },
  {
    id: 'urban_digital',
    name: '都市数码',
    desc: '现代巷战像素数码格纹，干练利落。',
    unlockHint: '达成【占点先锋】或 Lv.6 解锁',
    unlockLevel: 6,
    unlockAchievement: 'capture_vanguard',
    palette: ['#3d4752', '#647585', '#99aab8'],
    accent: '#78c5ff',
    pattern: 'digital',
  },
  {
    id: 'cobalt_navy',
    name: '深蓝舰队',
    desc: '冷冽深海蓝灰几何迷彩，海防装甲风范。',
    unlockHint: '达成【夺旗英雄】或 Lv.7 解锁',
    unlockLevel: 7,
    unlockAchievement: 'ctf_hero',
    palette: ['#22384f', '#385d82', '#6a96bd'],
    accent: '#78d2ff',
    pattern: 'splinter',
  },
  {
    id: 'emerald_viper',
    name: '翡翠毒蛇',
    desc: '高对比丛林翠绿数码纹，机动突击辨识度极佳。',
    unlockHint: '达成【闪电突击手】或 Lv.7 解锁',
    unlockLevel: 7,
    unlockAchievement: 'blitz_winner',
    palette: ['#1b4534', '#2f7a56', '#5cb87f'],
    accent: '#a3ffbe',
    pattern: 'digital',
  },
  {
    id: 'night_ghost',
    name: '暗夜幽灵',
    desc: '哑光炭黑隐形涂层配以冷光战术标识。',
    unlockHint: '达成【战场神射手】或 Lv.8 解锁',
    unlockLevel: 8,
    unlockAchievement: 'sharpshooter',
    palette: ['#222830', '#36414f', '#4e5d70'],
    accent: '#4fe3c1',
    pattern: 'stealth',
  },
  {
    id: 'crimson_guard',
    name: '赤焰近卫',
    desc: '深红铁灰警示条纹涂装，精锐近卫装甲徽记。',
    unlockHint: '达成【火力压制】或 Lv.9 解锁',
    unlockLevel: 9,
    unlockAchievement: 'damage_10k',
    palette: ['#4d2224', '#853533', '#bf5245'],
    accent: '#ffb36b',
    pattern: 'stripes',
  },
  {
    id: 'obsidian_forge',
    name: '黑曜熔炉',
    desc: '暗曜石黑底配炙热琥珀纹路，硬核指挥官专属。',
    unlockHint: '达成【硬核指挥官】或 Lv.11 解锁',
    unlockLevel: 11,
    unlockAchievement: 'hard_victor',
    palette: ['#1a1c20', '#33302e', '#6e492a'],
    accent: '#ff9e3d',
    pattern: 'stealth',
  },
  {
    id: 'gold_glory',
    name: '黄金荣耀',
    desc: '百战功勋纪念镀金涂装，尽显王牌风范。',
    unlockHint: '达成【百场老兵】或 Lv.10 解锁',
    unlockLevel: 10,
    unlockAchievement: 'veteran_100',
    palette: ['#8c631c', '#d4a135', '#ffe17d'],
    accent: '#fff3b8',
    pattern: 'gold',
  },
];

export const ACHIEVEMENT_LIST: AchievementMeta[] = [
  {
    id: 'first_win',
    name: '首次胜利',
    desc: '赢得你的第一场团队坦克对战',
    target: 1,
    rewardText: '解锁涂装：森林迷彩 · 称号：钢铁先锋',
    rewardSkin: 'forest_camo',
    rewardTitle: 'steel_vanguard',
    accentColor: '#69d96b',
  },
  {
    id: 'four_seasons',
    name: '四季旅行者',
    desc: '在春、夏、秋、冬四张地图各完成至少1场战斗',
    target: 4,
    rewardText: '解锁涂装：极地雪原 · 称号：四季旅人',
    rewardSkin: 'arctic_snow',
    rewardTitle: 'season_walker',
    accentColor: '#8fd0ff',
  },
  {
    id: 'win_streak_3',
    name: '势不可挡',
    desc: '连续赢得 3 场战斗',
    target: 3,
    rewardText: '解锁涂装：沙漠风暴 · 称号：连胜战神',
    rewardSkin: 'desert_storm',
    rewardTitle: 'unstoppable',
    accentColor: '#f2a93b',
  },
  {
    id: 'sharpshooter',
    name: '战场神射手',
    desc: '单场战斗中击毁至少 5 辆敌方战车',
    target: 5,
    rewardText: '解锁涂装：暗夜幽灵 & 头像 & 称号',
    rewardSkin: 'night_ghost',
    rewardAvatar: 'skull_night',
    rewardTitle: 'ace_gunner',
    accentColor: '#4fe3c1',
  },
  {
    id: 'capture_vanguard',
    name: '占点先锋',
    desc: '累计完成 10 次据点占领或夺旗得分',
    target: 10,
    rewardText: '解锁涂装：都市数码',
    rewardSkin: 'urban_digital',
    accentColor: '#46a8ff',
  },
  {
    id: 'damage_10k',
    name: '火力压制',
    desc: '生涯累计造成 10,000 点装甲伤害',
    target: 10000,
    rewardText: '解锁涂装：赤焰近卫',
    rewardSkin: 'crimson_guard',
    accentColor: '#ff7059',
  },
  {
    id: 'assist_master',
    name: '协同大师',
    desc: '生涯累计完成 15 次团队助攻',
    target: 15,
    rewardText: '解锁头像：战地支援',
    rewardAvatar: 'medic_field',
    accentColor: '#6ee09c',
  },
  {
    id: 'blitz_winner',
    name: '闪电突击手',
    desc: '在闪电突袭模式中赢得 3 场胜利',
    target: 3,
    rewardText: '解锁涂装：翡翠毒蛇',
    rewardSkin: 'emerald_viper',
    accentColor: '#5cb87f',
  },
  {
    id: 'ctf_hero',
    name: '夺旗英雄',
    desc: '在夺旗大战模式中赢得 3 场胜利',
    target: 3,
    rewardText: '解锁涂装：深蓝舰队',
    rewardSkin: 'cobalt_navy',
    accentColor: '#6a96bd',
  },
  {
    id: 'fog_hunter',
    name: '迷雾猎手',
    desc: '在开启战争迷雾状态下赢得 1 场胜利',
    target: 1,
    rewardText: '解锁头像：战术侦察 · 称号：迷雾猎手',
    rewardAvatar: 'pilot_visor',
    rewardTitle: 'fog_stalker',
    accentColor: '#9cb5cc',
  },
  {
    id: 'hard_victor',
    name: '硬核指挥官',
    desc: '在困难 AI 难度下赢得 1 场胜利',
    target: 1,
    rewardText: '解锁涂装：黑曜熔炉 · 头像 & 称号',
    rewardSkin: 'obsidian_forge',
    rewardAvatar: 'veteran_scar',
    rewardTitle: 'tactical_master',
    accentColor: '#ff9e3d',
  },
  {
    id: 'iron_tide',
    name: '钢铁洪流',
    desc: '生涯累计击毁 50 辆敌方战车',
    target: 50,
    rewardText: '解锁涂装：工业锈迹',
    rewardSkin: 'industrial_rust',
    accentColor: '#e07a47',
  },
  {
    id: 'mvp_ace',
    name: '王牌车长',
    desc: '累计获得 3 次全场 MVP 称号',
    target: 3,
    rewardText: '解锁头像：荣耀王牌 · 称号：战区核心',
    rewardAvatar: 'crown_ace',
    rewardTitle: 'battlefield_mvp',
    accentColor: '#ffd466',
  },
  {
    id: 'veteran_100',
    name: '百场老兵',
    desc: '生涯累计完成 100 场团队对战',
    target: 100,
    rewardText: '解锁涂装：黄金荣耀 · 称号：铁甲元勋',
    rewardSkin: 'gold_glory',
    rewardTitle: 'iron_marshal',
    accentColor: '#ffe17d',
  },
];

export const SKIN_MAP: Record<SkinId, SkinMeta> = Object.fromEntries(
  SKIN_LIST.map((s) => [s.id, s]),
) as Record<SkinId, SkinMeta>;

export const AVATAR_MAP: Record<AvatarId, AvatarMeta> = Object.fromEntries(
  AVATAR_LIST.map((a) => [a.id, a]),
) as Record<AvatarId, AvatarMeta>;

export const ACHIEVEMENT_MAP: Record<AchievementId, AchievementMeta> = Object.fromEntries(
  ACHIEVEMENT_LIST.map((a) => [a.id, a]),
) as Record<AchievementId, AchievementMeta>;

export const TITLE_MAP: Record<TitleId, TitleMeta> = Object.fromEntries(
  TITLE_LIST.map((t) => [t.id, t]),
) as Record<TitleId, TitleMeta>;

export function isValidAvatarId(v: unknown): v is AvatarId {
  return typeof v === 'string' && v in AVATAR_MAP;
}

export function isValidSkinId(v: unknown): v is SkinId {
  return typeof v === 'string' && v in SKIN_MAP;
}

export function isValidAchievementId(v: unknown): v is AchievementId {
  return typeof v === 'string' && v in ACHIEVEMENT_MAP;
}

export function isValidTitleId(v: unknown): v is TitleId {
  return typeof v === 'string' && v in TITLE_MAP;
}

export const DEFAULT_CAREER_SAVE: CareerSaveData = {
  schemaVersion: 2,
  profile: {
    nickname: '无畏车长',
    avatarId: 'helmet_olive',
    totalXp: 0,
  },
  stats: {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    totalPlayTimeSec: 0,
    totalKills: 0,
    totalAssists: 0,
    totalDeaths: 0,
    totalDamage: 0,
    totalCaptures: 0,
    mvpCount: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    maxKillsInMatch: 0,
    blitzWins: 0,
    ctfWins: 0,
    fogWins: 0,
    hardWins: 0,
    tankUsage: {},
    seasonsPlayed: {},
  },
  unlockedAchievements: [],
  unlockedSkins: ['default'],
  unlockedAvatars: ['helmet_olive', 'goggles_desert'],
  unlockedTitles: ['recruit_tanker'],
  equippedSkin: 'default',
  equippedTitle: 'recruit_tanker',
  matchHistory: [],
  updatedAt: 0,
};

export function createDefaultCareerSave(): CareerSaveData {
  return {
    schemaVersion: 2,
    profile: { ...DEFAULT_CAREER_SAVE.profile },
    stats: {
      ...DEFAULT_CAREER_SAVE.stats,
      tankUsage: {},
      seasonsPlayed: {},
    },
    unlockedAchievements: [],
    unlockedSkins: ['default'],
    unlockedAvatars: ['helmet_olive', 'goggles_desert'],
    unlockedTitles: ['recruit_tanker'],
    equippedSkin: 'default',
    equippedTitle: 'recruit_tanker',
    matchHistory: [],
    updatedAt: Date.now(),
  };
}

/** XP required to advance from `level` to `level + 1`. */
export function xpRequiredForLevel(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return 200 + (lv - 1) * 120;
}

export function getLevelProgress(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 1;
  let remaining = safeXp;
  const MAX_LEVEL = 50;
  while (level < MAX_LEVEL) {
    const req = xpRequiredForLevel(level);
    if (remaining < req) {
      return {
        level,
        currentXp: remaining,
        requiredXp: req,
        ratio: Math.min(1, remaining / req),
        totalXp: safeXp,
      };
    }
    remaining -= req;
    level += 1;
  }
  const maxReq = xpRequiredForLevel(MAX_LEVEL);
  return {
    level: MAX_LEVEL,
    currentXp: maxReq,
    requiredXp: maxReq,
    ratio: 1,
    totalXp: safeXp,
  };
}

export function getAchievementProgress(id: AchievementId, stats: CareerStats): number {
  switch (id) {
    case 'first_win':
      return Math.min(1, stats.wins);
    case 'veteran_100':
      return Math.min(100, stats.matchesPlayed);
    case 'four_seasons': {
      const seasons: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
      return seasons.filter((s) => (stats.seasonsPlayed[s] ?? 0) > 0).length;
    }
    case 'iron_tide':
      return Math.min(50, stats.totalKills);
    case 'win_streak_3':
      return Math.min(3, stats.bestWinStreak);
    case 'sharpshooter':
      return Math.min(5, stats.maxKillsInMatch);
    case 'capture_vanguard':
      return Math.min(10, stats.totalCaptures);
    case 'mvp_ace':
      return Math.min(3, stats.mvpCount);
    case 'damage_10k':
      return Math.min(10000, stats.totalDamage);
    case 'assist_master':
      return Math.min(15, stats.totalAssists);
    case 'blitz_winner':
      return Math.min(3, stats.blitzWins);
    case 'ctf_hero':
      return Math.min(3, stats.ctfWins);
    case 'fog_hunter':
      return Math.min(1, stats.fogWins);
    case 'hard_victor':
      return Math.min(1, stats.hardWins);
    default:
      return 0;
  }
}

export function getMostUsedTank(stats: CareerStats): { tank: TankArchetypeId; count: number } | null {
  let bestTank: TankArchetypeId | null = null;
  let bestCount = 0;
  for (const [k, v] of Object.entries(stats.tankUsage)) {
    if (isValidTankId(k) && typeof v === 'number' && v > bestCount) {
      bestTank = k;
      bestCount = v;
    }
  }
  return bestTank ? { tank: bestTank, count: bestCount } : null;
}

export function formatPlayTime(totalSec: number): string {
  const sec = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}时${String(mins).padStart(2, '0')}分`;
  }
  if (mins > 0) {
    return `${mins}分${String(remSec).padStart(2, '0')}秒`;
  }
  return `${remSec}秒`;
}

export function computeParticipantScore(p: {
  kills: number;
  assists: number;
  damage: number;
  captures: number;
  deaths: number;
}): number {
  const raw =
    p.kills * 120 +
    p.assists * 55 +
    Math.round(p.damage * 0.22) +
    p.captures * 150 -
    p.deaths * 15;
  return Math.max(0, Math.round(raw));
}

export function computeCombatGrade(score: number, victory: boolean, isMvp: boolean): CombatGrade {
  if (isMvp && score >= 450) return 'S';
  if (score >= 950 || (victory && score >= 750)) return 'S';
  if (score >= 520 || (victory && score >= 420)) return 'A';
  if (score >= 220) return 'B';
  return 'C';
}

export function evaluateMatchAndApplyCareer(
  current: CareerSaveData,
  input: MatchEndInput,
): { nextSave: CareerSaveData; summary: MatchSummaryResult } {
  const next: CareerSaveData = sanitizeCareerSave(current);
  const oldLevel = getLevelProgress(next.profile.totalXp).level;
  const oldRank = getMilitaryRank(oldLevel);
  const aiDiff: AiDifficulty = input.aiDifficulty ?? 'normal';
  const fogOn = Boolean(input.fogOfWar);
  const nightOn = Boolean(input.nightMode);

  // Sort participants by score descending (tie-break: kills, damage, isPlayer)
  const sorted = input.participants
    .map((p) => ({
      ...p,
      score: computeParticipantScore(p),
      isMvp: false,
    }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.kills !== a.kills) return b.kills - a.kills;
      if (b.damage !== a.damage) return b.damage - a.damage;
      return a.isPlayer ? -1 : b.isPlayer ? 1 : 0;
    });

  let mvpParticipant: MatchParticipantStats | null = null;
  if (sorted.length > 0 && sorted[0].score > 0) {
    sorted[0].isMvp = true;
    mvpParticipant = sorted[0];
  } else if (sorted.length > 0) {
    mvpParticipant = sorted[0];
  }

  const playerIdx = sorted.findIndex((p) => p.isPlayer);
  const playerStats: MatchParticipantStats =
    playerIdx >= 0
      ? sorted[playerIdx]
      : {
          id: 'player',
          name: next.profile.nickname,
          team: 'blue',
          isPlayer: true,
          archetype: input.playerTank,
          kills: 0,
          assists: 0,
          deaths: 0,
          damage: 0,
          captures: 0,
          score: 0,
          isMvp: false,
        };
  const playerRank = playerIdx >= 0 ? playerIdx + 1 : sorted.length;

  // Update career stats
  next.stats.matchesPlayed += 1;
  if (input.draw) {
    next.stats.draws += 1;
    next.stats.currentWinStreak = 0;
  } else if (input.victory) {
    next.stats.wins += 1;
    next.stats.currentWinStreak += 1;
    next.stats.bestWinStreak = Math.max(next.stats.bestWinStreak, next.stats.currentWinStreak);
    if (input.battleType === 'blitz') next.stats.blitzWins += 1;
    if (input.battleType === 'ctf') next.stats.ctfWins += 1;
    if (fogOn) next.stats.fogWins += 1;
    if (aiDiff === 'hard') next.stats.hardWins += 1;
  } else {
    next.stats.losses += 1;
    next.stats.currentWinStreak = 0;
  }

  next.stats.totalPlayTimeSec += Math.max(1, Math.round(input.durationSec));
  next.stats.totalKills += playerStats.kills;
  next.stats.totalAssists += playerStats.assists;
  next.stats.totalDeaths += playerStats.deaths;
  next.stats.totalDamage += Math.round(playerStats.damage);
  next.stats.totalCaptures += playerStats.captures;
  if (playerStats.isMvp) {
    next.stats.mvpCount += 1;
  }
  next.stats.maxKillsInMatch = Math.max(next.stats.maxKillsInMatch, playerStats.kills);
  next.stats.tankUsage[input.playerTank] = (next.stats.tankUsage[input.playerTank] ?? 0) + 1;
  next.stats.seasonsPlayed[input.season] = (next.stats.seasonsPlayed[input.season] ?? 0) + 1;

  // Compute XP earned
  const baseXp = 60;
  const combatXp = Math.min(260, Math.round(playerStats.score * 0.16));
  const victoryBonus = input.victory ? 75 : input.draw ? 30 : 0;
  const mvpBonus = playerStats.isMvp ? 55 : 0;
  const xpEarned = baseXp + combatXp + victoryBonus + mvpBonus;
  next.profile.totalXp += xpEarned;

  const levelProgress = getLevelProgress(next.profile.totalXp);
  const newLevel = levelProgress.level;
  const leveledUp = newLevel > oldLevel;
  const newRank = getMilitaryRank(newLevel);
  const rankUp = newRank.index > oldRank.index;

  // Check achievements
  const newlyUnlockedAchievements: AchievementId[] = [];
  const newlyUnlockedSkins: SkinId[] = [];
  const newlyUnlockedAvatars: AvatarId[] = [];
  const newlyUnlockedTitles: TitleId[] = [];

  const achSet = new Set<AchievementId>(next.unlockedAchievements);
  const skinSet = new Set<SkinId>(next.unlockedSkins);
  const avatarSet = new Set<AvatarId>(next.unlockedAvatars);
  const titleSet = new Set<TitleId>(next.unlockedTitles);

  for (const ach of ACHIEVEMENT_LIST) {
    if (achSet.has(ach.id)) continue;
    if (getAchievementProgress(ach.id, next.stats) >= ach.target) {
      achSet.add(ach.id);
      newlyUnlockedAchievements.push(ach.id);
      if (ach.rewardSkin && !skinSet.has(ach.rewardSkin)) {
        skinSet.add(ach.rewardSkin);
        newlyUnlockedSkins.push(ach.rewardSkin);
      }
      if (ach.rewardAvatar && !avatarSet.has(ach.rewardAvatar)) {
        avatarSet.add(ach.rewardAvatar);
        newlyUnlockedAvatars.push(ach.rewardAvatar);
      }
      if (ach.rewardTitle && !titleSet.has(ach.rewardTitle)) {
        titleSet.add(ach.rewardTitle);
        newlyUnlockedTitles.push(ach.rewardTitle);
      }
    }
  }

  // Check level-based skin, avatar & title unlocks
  for (const skin of SKIN_LIST) {
    if (skinSet.has(skin.id)) continue;
    if (skin.unlockLevel !== undefined && newLevel >= skin.unlockLevel) {
      skinSet.add(skin.id);
      newlyUnlockedSkins.push(skin.id);
    }
  }
  for (const av of AVATAR_LIST) {
    if (avatarSet.has(av.id)) continue;
    if (av.unlockLevel !== undefined && newLevel >= av.unlockLevel) {
      avatarSet.add(av.id);
      newlyUnlockedAvatars.push(av.id);
    }
  }
  for (const ti of TITLE_LIST) {
    if (titleSet.has(ti.id)) continue;
    if (ti.unlockLevel !== undefined && newLevel >= ti.unlockLevel) {
      titleSet.add(ti.id);
      newlyUnlockedTitles.push(ti.id);
    }
  }

  next.unlockedAchievements = Array.from(achSet);
  next.unlockedSkins = Array.from(skinSet);
  next.unlockedAvatars = Array.from(avatarSet);
  next.unlockedTitles = Array.from(titleSet);

  const grade = computeCombatGrade(playerStats.score, input.victory, playerStats.isMvp);

  // Append to recent 20 match history
  const histEntry: MatchHistoryEntry = {
    timestamp: Date.now(),
    victory: input.victory,
    draw: input.draw,
    mode: input.mode,
    battleType: input.battleType,
    season: input.season,
    aiDifficulty: aiDiff,
    fogOfWar: fogOn,
    nightMode: nightOn,
    tank: input.playerTank,
    blueScore: input.blueScore,
    redScore: input.redScore,
    kills: playerStats.kills,
    assists: playerStats.assists,
    deaths: playerStats.deaths,
    damage: Math.round(playerStats.damage),
    score: playerStats.score,
    grade,
    isMvp: playerStats.isMvp,
    durationSec: Math.max(1, Math.round(input.durationSec)),
  };
  next.matchHistory = [histEntry, ...next.matchHistory].slice(0, MAX_MATCH_HISTORY);
  next.updatedAt = Date.now();

  return {
    nextSave: next,
    summary: {
      victory: input.victory,
      draw: input.draw,
      blueScore: input.blueScore,
      redScore: input.redScore,
      season: input.season,
      battleType: input.battleType,
      mode: input.mode,
      aiDifficulty: aiDiff,
      fogOfWar: fogOn,
      nightMode: nightOn,
      durationSec: input.durationSec,
      playerStats,
      mvpParticipant,
      playerRank,
      grade,
      participants: sorted,
      xpEarned,
      xpBreakdown: {
        base: baseXp,
        combat: combatXp,
        victoryBonus,
        mvpBonus,
      },
      oldLevel,
      newLevel,
      leveledUp,
      oldRank,
      newRank,
      rankUp,
      levelProgress,
      newlyUnlockedAchievements,
      newlyUnlockedSkins,
      newlyUnlockedAvatars,
      newlyUnlockedTitles,
    },
  };
}

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_CAREER_SAVE.profile.nickname;
  const cleaned = raw.replace(/[\r\n\t<>]/g, '').trim().slice(0, 12);
  return cleaned.length > 0 ? cleaned : DEFAULT_CAREER_SAVE.profile.nickname;
}

export function sanitizeCareerSave(raw: unknown): CareerSaveData {
  const base = createDefaultCareerSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const rawProfile = (obj.profile && typeof obj.profile === 'object' ? obj.profile : {}) as Record<string, unknown>;
  const rawStats = (obj.stats && typeof obj.stats === 'object' ? obj.stats : {}) as Record<string, unknown>;

  const num = (v: unknown, fallback = 0): number =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;

  base.profile.nickname = sanitizeNickname(rawProfile.nickname);
  base.profile.totalXp = num(rawProfile.totalXp, 0);

  base.stats.matchesPlayed = num(rawStats.matchesPlayed);
  base.stats.wins = num(rawStats.wins);
  base.stats.losses = num(rawStats.losses);
  base.stats.draws = num(rawStats.draws);
  base.stats.totalPlayTimeSec = num(rawStats.totalPlayTimeSec);
  base.stats.totalKills = num(rawStats.totalKills);
  base.stats.totalAssists = num(rawStats.totalAssists);
  base.stats.totalDeaths = num(rawStats.totalDeaths);
  base.stats.totalDamage = num(rawStats.totalDamage);
  base.stats.totalCaptures = num(rawStats.totalCaptures);
  base.stats.mvpCount = num(rawStats.mvpCount);
  base.stats.currentWinStreak = num(rawStats.currentWinStreak);
  base.stats.bestWinStreak = num(rawStats.bestWinStreak);
  base.stats.maxKillsInMatch = num(rawStats.maxKillsInMatch);
  base.stats.blitzWins = num(rawStats.blitzWins);
  base.stats.ctfWins = num(rawStats.ctfWins);
  base.stats.fogWins = num(rawStats.fogWins);
  base.stats.hardWins = num(rawStats.hardWins);

  if (rawStats.tankUsage && typeof rawStats.tankUsage === 'object') {
    for (const [k, v] of Object.entries(rawStats.tankUsage as Record<string, unknown>)) {
      if (isValidTankId(k) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
        base.stats.tankUsage[k] = Math.floor(v);
      }
    }
  }

  const validSeasons: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
  if (rawStats.seasonsPlayed && typeof rawStats.seasonsPlayed === 'object') {
    const sp = rawStats.seasonsPlayed as Record<string, unknown>;
    for (const s of validSeasons) {
      if (typeof sp[s] === 'number' && Number.isFinite(sp[s]) && (sp[s] as number) > 0) {
        base.stats.seasonsPlayed[s] = Math.floor(sp[s] as number);
      }
    }
  }

  const achSet = new Set<AchievementId>();
  if (Array.isArray(obj.unlockedAchievements)) {
    for (const a of obj.unlockedAchievements) {
      if (isValidAchievementId(a)) achSet.add(a);
    }
  }

  const skinSet = new Set<SkinId>(['default']);
  if (Array.isArray(obj.unlockedSkins)) {
    for (const s of obj.unlockedSkins) {
      if (isValidSkinId(s)) skinSet.add(s);
    }
  }

  const avatarSet = new Set<AvatarId>(['helmet_olive', 'goggles_desert']);
  if (Array.isArray(obj.unlockedAvatars)) {
    for (const av of obj.unlockedAvatars) {
      if (isValidAvatarId(av)) avatarSet.add(av);
    }
  }

  const titleSet = new Set<TitleId>(['recruit_tanker']);
  if (Array.isArray(obj.unlockedTitles)) {
    for (const ti of obj.unlockedTitles) {
      if (isValidTitleId(ti)) titleSet.add(ti);
    }
  }

  // Ensure any level/achievement-earned cosmetics stay unlocked (backward-compatible migration)
  const lv = getLevelProgress(base.profile.totalXp).level;
  for (const skin of SKIN_LIST) {
    if (
      (skin.unlockLevel !== undefined && lv >= skin.unlockLevel) ||
      (skin.unlockAchievement && achSet.has(skin.unlockAchievement))
    ) {
      skinSet.add(skin.id);
    }
  }
  for (const av of AVATAR_LIST) {
    if (
      (av.unlockLevel !== undefined && lv >= av.unlockLevel) ||
      (av.unlockAchievement && achSet.has(av.unlockAchievement))
    ) {
      avatarSet.add(av.id);
    }
  }
  for (const ti of TITLE_LIST) {
    if (
      (ti.unlockLevel !== undefined && lv >= ti.unlockLevel) ||
      (ti.unlockAchievement && achSet.has(ti.unlockAchievement))
    ) {
      titleSet.add(ti.id);
    }
  }

  base.unlockedAchievements = Array.from(achSet);
  base.unlockedSkins = Array.from(skinSet);
  base.unlockedAvatars = Array.from(avatarSet);
  base.unlockedTitles = Array.from(titleSet);

  base.profile.avatarId =
    isValidAvatarId(rawProfile.avatarId) && avatarSet.has(rawProfile.avatarId)
      ? rawProfile.avatarId
      : 'helmet_olive';

  base.equippedSkin =
    isValidSkinId(obj.equippedSkin) && skinSet.has(obj.equippedSkin)
      ? obj.equippedSkin
      : 'default';

  base.equippedTitle =
    isValidTitleId(obj.equippedTitle) && titleSet.has(obj.equippedTitle)
      ? obj.equippedTitle
      : 'recruit_tanker';

  // Sanitize matchHistory (capped at 20, gracefully empty for v1 saves)
  if (Array.isArray(obj.matchHistory)) {
    const validGrades = new Set<CombatGrade>(['S', 'A', 'B', 'C']);
    for (const item of obj.matchHistory.slice(0, MAX_MATCH_HISTORY)) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const grade = validGrades.has(m.grade as CombatGrade) ? (m.grade as CombatGrade) : 'B';
      base.matchHistory.push({
        timestamp: num(m.timestamp, Date.now()),
        victory: Boolean(m.victory),
        draw: Boolean(m.draw),
        mode: isValidGameMode(m.mode) ? m.mode : '3v3',
        battleType: isValidBattleType(m.battleType) ? m.battleType : 'domination',
        season: isValidSeasonId(m.season) ? m.season : 'spring',
        aiDifficulty: isValidAiDifficulty(m.aiDifficulty) ? m.aiDifficulty : 'normal',
        fogOfWar: Boolean(m.fogOfWar),
        nightMode: Boolean(m.nightMode),
        tank: isValidTankId(m.tank) ? m.tank : 'm1a2',
        blueScore: num(m.blueScore),
        redScore: num(m.redScore),
        kills: num(m.kills),
        assists: num(m.assists),
        deaths: num(m.deaths),
        damage: num(m.damage),
        score: num(m.score),
        grade,
        isMvp: Boolean(m.isMvp),
        durationSec: Math.max(1, num(m.durationSec, 60)),
      });
    }
  }

  base.updatedAt = num(obj.updatedAt, Date.now());
  return base;
}

export function exportCareerJson(save: CareerSaveData): string {
  return JSON.stringify(
    {
      game: 'pixel_armor_frontline',
      ...save,
    },
    null,
    2,
  );
}

export function parseImportedCareerJson(text: string): { ok: true; data: CareerSaveData } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, error: '请输入或选择有效的存档 JSON 内容' };
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || (!parsed.profile && !parsed.stats)) {
      return { ok: false, error: '存档结构缺少档案或战绩字段' };
    }
    return { ok: true, data: sanitizeCareerSave(parsed) };
  } catch {
    return { ok: false, error: 'JSON 解析失败，请检查存档格式是否完整' };
  }
}

/** Crisp 16x16 pixel-art military rank insignia SVG. */
export function renderRankSvg(rank: MilitaryRankMeta, className = 'rank-svg'): string {
  const col = rank.accent;
  const parts: string[] = [
    `<rect x="1" y="1" width="14" height="14" fill="#182019"/>`,
    `<rect x="2" y="2" width="12" height="12" fill="none" stroke="${col}" stroke-width="1"/>`,
  ];
  for (let i = 0; i < rank.bars; i++) {
    const y = 11 - i * 2;
    parts.push(`<rect x="4" y="${y}" width="8" height="1" fill="${col}"/>`);
  }
  if (rank.stars === 1) {
    parts.push(`<rect x="7" y="4" width="2" height="2" fill="#ffe17d"/>`);
  } else if (rank.stars === 2) {
    parts.push(`<rect x="5" y="4" width="2" height="2" fill="#ffe17d"/>`);
    parts.push(`<rect x="9" y="4" width="2" height="2" fill="#ffe17d"/>`);
  } else if (rank.stars >= 3) {
    parts.push(`<rect x="4" y="4" width="2" height="2" fill="#ffe17d"/>`);
    parts.push(`<rect x="7" y="3" width="2" height="2" fill="#fff5c0"/>`);
    parts.push(`<rect x="10" y="4" width="2" height="2" fill="#ffe17d"/>`);
  }
  return `<svg class="${className}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${parts.join('')}</svg>`;
}

/** Crisp 16x16 pixel-art commander avatars (SVG, no emojis). */
export function renderAvatarSvg(id: AvatarId, className = 'avatar-svg'): string {
  const sprites: Record<AvatarId, string> = {
    helmet_olive: `
      <rect x="0" y="0" width="16" height="16" fill="#1d261e"/>
      <rect x="3" y="2" width="10" height="5" fill="#5e7850"/>
      <rect x="2" y="4" width="12" height="3" fill="#49603e"/>
      <rect x="5" y="3" width="6" height="2" fill="#82a072"/>
      <rect x="4" y="7" width="8" height="5" fill="#e2be98"/>
      <rect x="5" y="8" width="2" height="2" fill="#1a201b"/>
      <rect x="9" y="8" width="2" height="2" fill="#1a201b"/>
      <rect x="6" y="11" width="4" height="1" fill="#a87d5a"/>
      <rect x="3" y="12" width="10" height="4" fill="#475c3e"/>
      <rect x="6" y="13" width="4" height="2" fill="#f2a93b"/>
    `,
    goggles_desert: `
      <rect x="0" y="0" width="16" height="16" fill="#2b2318"/>
      <rect x="3" y="2" width="10" height="4" fill="#c7a267"/>
      <rect x="2" y="4" width="12" height="2" fill="#a37f48"/>
      <rect x="3" y="6" width="10" height="3" fill="#2b2f33"/>
      <rect x="4" y="7" width="3" height="2" fill="#f2a93b"/>
      <rect x="9" y="7" width="3" height="2" fill="#f2a93b"/>
      <rect x="4" y="9" width="8" height="3" fill="#cfa47a"/>
      <rect x="3" y="11" width="10" height="5" fill="#8c6d42"/>
      <rect x="5" y="11" width="6" height="2" fill="#d9c29c"/>
    `,
    visor_arctic: `
      <rect x="0" y="0" width="16" height="16" fill="#17242e"/>
      <rect x="3" y="2" width="10" height="5" fill="#d6e7f2"/>
      <rect x="2" y="4" width="12" height="3" fill="#9bb8cc"/>
      <rect x="3" y="7" width="10" height="3" fill="#1b3a4f"/>
      <rect x="4" y="8" width="8" height="1" fill="#70d6ff"/>
      <rect x="4" y="10" width="8" height="2" fill="#b4cad9"/>
      <rect x="2" y="12" width="12" height="4" fill="#6f8fa6"/>
      <rect x="6" y="13" width="4" height="2" fill="#edf5fa"/>
    `,
    beret_elite: `
      <rect x="0" y="0" width="16" height="16" fill="#21181a"/>
      <rect x="2" y="2" width="11" height="4" fill="#9e2a2b"/>
      <rect x="4" y="3" width="7" height="2" fill="#c93b3b"/>
      <rect x="10" y="3" width="2" height="2" fill="#ffd466"/>
      <rect x="4" y="6" width="8" height="6" fill="#e8c39e"/>
      <rect x="5" y="8" width="2" height="2" fill="#1d2226"/>
      <rect x="9" y="8" width="2" height="2" fill="#1d2226"/>
      <rect x="6" y="10" width="4" height="1" fill="#8f5d44"/>
      <rect x="3" y="12" width="10" height="4" fill="#2e3830"/>
      <rect x="7" y="12" width="2" height="4" fill="#f2a93b"/>
    `,
    pilot_visor: `
      <rect x="0" y="0" width="16" height="16" fill="#161f24"/>
      <rect x="3" y="2" width="10" height="5" fill="#3a4c59"/>
      <rect x="5" y="2" width="6" height="2" fill="#5e788a"/>
      <rect x="3" y="6" width="10" height="4" fill="#182b24"/>
      <rect x="4" y="7" width="8" height="2" fill="#4fe3c1"/>
      <rect x="5" y="10" width="6" height="2" fill="#2b3740"/>
      <rect x="3" y="12" width="10" height="4" fill="#344652"/>
      <rect x="6" y="13" width="4" height="2" fill="#4fe3c1"/>
    `,
    medic_field: `
      <rect x="0" y="0" width="16" height="16" fill="#19241d"/>
      <rect x="3" y="2" width="10" height="5" fill="#d9e3da"/>
      <rect x="7" y="3" width="2" height="3" fill="#48b868"/>
      <rect x="6" y="4" width="4" height="1" fill="#48b868"/>
      <rect x="4" y="7" width="8" height="5" fill="#e6c39c"/>
      <rect x="5" y="8" width="2" height="2" fill="#1d241f"/>
      <rect x="9" y="8" width="2" height="2" fill="#1d241f"/>
      <rect x="3" y="12" width="10" height="4" fill="#3b5240"/>
      <rect x="6" y="13" width="4" height="2" fill="#69d96b"/>
    `,
    skull_night: `
      <rect x="0" y="0" width="16" height="16" fill="#12171d"/>
      <rect x="3" y="2" width="10" height="4" fill="#2c3745"/>
      <rect x="4" y="5" width="8" height="7" fill="#c8d4de"/>
      <rect x="5" y="7" width="2" height="2" fill="#4fe3c1"/>
      <rect x="9" y="7" width="2" height="2" fill="#4fe3c1"/>
      <rect x="7" y="9" width="2" height="1" fill="#1a222b"/>
      <rect x="5" y="11" width="1" height="1" fill="#1a222b"/>
      <rect x="7" y="11" width="2" height="1" fill="#1a222b"/>
      <rect x="10" y="11" width="1" height="1" fill="#1a222b"/>
      <rect x="2" y="12" width="12" height="4" fill="#222a33"/>
      <rect x="5" y="13" width="6" height="1" fill="#4fe3c1"/>
    `,
    veteran_scar: `
      <rect x="0" y="0" width="16" height="16" fill="#241c17"/>
      <rect x="3" y="2" width="10" height="4" fill="#4f544c"/>
      <rect x="2" y="4" width="12" height="2" fill="#3a3f38"/>
      <rect x="4" y="6" width="8" height="6" fill="#d9b089"/>
      <rect x="5" y="8" width="2" height="2" fill="#1c1f1d"/>
      <rect x="9" y="8" width="2" height="2" fill="#1c1f1d"/>
      <rect x="10" y="6" width="1" height="5" fill="#a84339"/>
      <rect x="3" y="12" width="10" height="4" fill="#453b31"/>
      <rect x="5" y="13" width="6" height="2" fill="#ff9e3d"/>
    `,
    crown_ace: `
      <rect x="0" y="0" width="16" height="16" fill="#241c0f"/>
      <rect x="3" y="2" width="2" height="3" fill="#ffd466"/>
      <rect x="7" y="1" width="2" height="4" fill="#fff0a6"/>
      <rect x="11" y="2" width="2" height="3" fill="#ffd466"/>
      <rect x="3" y="4" width="10" height="2" fill="#e8a125"/>
      <rect x="4" y="6" width="8" height="6" fill="#e8c39e"/>
      <rect x="4" y="7" width="8" height="2" fill="#22282e"/>
      <rect x="5" y="7" width="2" height="2" fill="#ffd466"/>
      <rect x="9" y="7" width="2" height="2" fill="#ffd466"/>
      <rect x="2" y="12" width="12" height="4" fill="#4f3b16"/>
      <rect x="5" y="12" width="6" height="4" fill="#d49c2f"/>
      <rect x="7" y="13" width="2" height="2" fill="#fff5c0"/>
    `,
    commander_gold: `
      <rect x="0" y="0" width="16" height="16" fill="#1f1b10"/>
      <rect x="2" y="2" width="12" height="3" fill="#3a4a36"/>
      <rect x="3" y="4" width="10" height="2" fill="#d4a135"/>
      <rect x="7" y="2" width="2" height="2" fill="#fff0a6"/>
      <rect x="4" y="6" width="8" height="6" fill="#e8c39e"/>
      <rect x="5" y="8" width="2" height="2" fill="#1a1f1c"/>
      <rect x="9" y="8" width="2" height="2" fill="#1a1f1c"/>
      <rect x="2" y="12" width="12" height="4" fill="#2e3b2b"/>
      <rect x="3" y="12" width="2" height="2" fill="#ffd466"/>
      <rect x="11" y="12" width="2" height="2" fill="#ffd466"/>
      <rect x="7" y="13" width="2" height="3" fill="#f2a93b"/>
    `,
  };
  const body = sprites[id] ?? sprites.helmet_olive;
  return `<svg class="${className}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${body}</svg>`;
}

/** Crisp 16x16 pixel-art achievement medals (SVG, no emojis). */
export function renderMedalSvg(id: AchievementId, unlocked: boolean, className = 'medal-svg'): string {
  const accent = unlocked ? ACHIEVEMENT_MAP[id].accentColor : '#5e695e';
  const rim = unlocked ? '#ffe17d' : '#434d44';
  const ribbon = unlocked ? '#c93b3b' : '#353d36';
  const center = unlocked ? '#1b241c' : '#181d19';

  const emblem: Record<AchievementId, string> = {
    first_win: `
      <rect x="7" y="6" width="2" height="6" fill="${accent}"/>
      <rect x="5" y="8" width="6" height="2" fill="${accent}"/>
      <rect x="6" y="7" width="4" height="4" fill="${accent}"/>
    `,
    veteran_100: `
      <rect x="5" y="7" width="6" height="4" fill="${accent}"/>
      <rect x="7" y="5" width="2" height="8" fill="${accent}"/>
      <rect x="4" y="8" width="8" height="2" fill="${accent}"/>
    `,
    four_seasons: `
      <rect x="5" y="6" width="3" height="3" fill="${unlocked ? '#69d96b' : accent}"/>
      <rect x="8" y="6" width="3" height="3" fill="${unlocked ? '#f2b84b' : accent}"/>
      <rect x="5" y="9" width="3" height="3" fill="${unlocked ? '#d96b38' : accent}"/>
      <rect x="8" y="9" width="3" height="3" fill="${unlocked ? '#8fd0ff' : accent}"/>
    `,
    iron_tide: `
      <rect x="4" y="8" width="8" height="3" fill="${accent}"/>
      <rect x="6" y="6" width="4" height="2" fill="${accent}"/>
      <rect x="10" y="6" width="2" height="1" fill="${accent}"/>
      <rect x="5" y="11" width="6" height="1" fill="${rim}"/>
    `,
    win_streak_3: `
      <rect x="8" y="5" width="3" height="2" fill="${accent}"/>
      <rect x="6" y="7" width="4" height="2" fill="${accent}"/>
      <rect x="7" y="9" width="3" height="2" fill="${accent}"/>
      <rect x="5" y="11" width="3" height="2" fill="${accent}"/>
    `,
    sharpshooter: `
      <rect x="7" y="5" width="2" height="8" fill="${accent}"/>
      <rect x="4" y="8" width="8" height="2" fill="${accent}"/>
      <rect x="6" y="7" width="4" height="4" fill="${center}"/>
      <rect x="7" y="8" width="2" height="2" fill="${accent}"/>
    `,
    capture_vanguard: `
      <rect x="5" y="5" width="2" height="8" fill="${accent}"/>
      <rect x="7" y="5" width="5" height="4" fill="${accent}"/>
    `,
    mvp_ace: `
      <rect x="4" y="7" width="2" height="4" fill="${accent}"/>
      <rect x="7" y="5" width="2" height="6" fill="${accent}"/>
      <rect x="10" y="7" width="2" height="4" fill="${accent}"/>
      <rect x="4" y="10" width="8" height="2" fill="${accent}"/>
    `,
    damage_10k: `
      <rect x="6" y="5" width="4" height="2" fill="${accent}"/>
      <rect x="5" y="7" width="6" height="4" fill="${accent}"/>
      <rect x="7" y="11" width="2" height="2" fill="${accent}"/>
    `,
    assist_master: `
      <rect x="4" y="7" width="3" height="4" fill="${accent}"/>
      <rect x="9" y="7" width="3" height="4" fill="${accent}"/>
      <rect x="6" y="8" width="4" height="2" fill="${rim}"/>
    `,
    blitz_winner: `
      <rect x="8" y="5" width="3" height="2" fill="${accent}"/>
      <rect x="6" y="7" width="4" height="2" fill="${accent}"/>
      <rect x="5" y="9" width="5" height="2" fill="${accent}"/>
      <rect x="7" y="11" width="3" height="2" fill="${accent}"/>
    `,
    ctf_hero: `
      <rect x="5" y="5" width="2" height="8" fill="${rim}"/>
      <rect x="7" y="6" width="5" height="3" fill="${accent}"/>
      <rect x="7" y="9" width="3" height="2" fill="${accent}"/>
    `,
    fog_hunter: `
      <rect x="4" y="7" width="8" height="4" fill="${accent}"/>
      <rect x="6" y="8" width="4" height="2" fill="${center}"/>
      <rect x="7" y="8" width="2" height="2" fill="${rim}"/>
    `,
    hard_victor: `
      <rect x="5" y="6" width="6" height="6" fill="${accent}"/>
      <rect x="6" y="7" width="4" height="4" fill="${center}"/>
      <rect x="7" y="8" width="2" height="2" fill="${rim}"/>
    `,
  };

  return `
    <svg class="${className}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="4" y="1" width="3" height="4" fill="${ribbon}"/>
      <rect x="9" y="1" width="3" height="4" fill="${ribbon}"/>
      <rect x="6" y="1" width="4" height="3" fill="${unlocked ? '#f2a93b' : '#4a544b'}"/>
      <rect x="4" y="4" width="8" height="1" fill="${rim}"/>
      <rect x="3" y="5" width="10" height="8" fill="${rim}"/>
      <rect x="4" y="13" width="8" height="2" fill="${rim}"/>
      <rect x="6" y="15" width="4" height="1" fill="${rim}"/>
      <rect x="4" y="5" width="8" height="8" fill="${center}"/>
      ${emblem[id]}
    </svg>
  `;
}
