import Phaser from 'phaser';
import {
  AI_DIFFICULTY_PROFILES,
  AI_PERSONALITY_PROFILES,
  AiNavGrid,
  GridWaypoint,
  pickAiNicknames,
  pickPersonalityForTank,
} from './aiSystem';
import { AudioManager } from './audio';
import {
  computeParticipantScore,
  MatchEndInput,
  MatchParticipantStats,
  MatchSummaryResult,
  SkinId,
} from './careerData';
import { FogOfWarSystem } from './fogOfWar';
import { HudController, HudUpdateData } from './hud';
import {
  BLITZ_ZONES,
  BLUE_SPAWNS,
  CAPTURE_ZONE,
  CTF_BASES,
  RED_SPAWNS,
  SEASON_MAPS,
  SeasonMapLayout,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './mapData';
import {
  NIGHT_VISION,
  NightBeaconLight,
  NightCombatSystem,
  NightTankLightSource,
} from './nightCombat';
import { ensurePhaserTankSkinTextures } from './skinRenderer';
import { TouchControls } from './touchControls';
import {
  AiDifficulty,
  AiPersonality,
  BATTLE_TYPE_META,
  DriveGear,
  DrivingMode,
  FxQuality,
  GameConfig,
  GameDebugState,
  HitType,
  isValidAiDifficulty,
  isValidBattleType,
  isValidGameMode,
  isValidSeasonId,
  isValidTankId,
  isValidWeatherMode,
  QUICK_COMMAND_MAP,
  QuickCommandId,
  ScreenState,
  SEASON_META,
  SeasonId,
  TANK_SPECS,
  TankArchetypeId,
  TeamId,
  WEATHER_META,
  WeatherMode,
} from './types';
import { WeatherSystem } from './weather';

interface ObstacleRect {
  x: number;
  y: number;
  w: number;
  h: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Rectangle;
}

interface DestructibleWall {
  x: number;
  y: number;
  size: number;
  hp: number;
  maxHp: number;
  state: 0 | 1 | 2; // 0=intact, 1=cracked, 2=rubble
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Rectangle;
}

interface TankEntity {
  id: string;
  label: string;
  team: TeamId;
  isPlayer: boolean;
  archetype: TankArchetypeId;
  skin: SkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hullAngle: number;
  hullAngularVel: number;
  turretAngle: number;
  turretAngularVel: number;
  aimAngle: number;
  dispersion: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  reloadTimer: number;
  recoil: number;
  hullRecoil: number;
  recoilDirX: number;
  recoilDirY: number;
  inputThrottle: number;
  inputTurnRate: number;
  forwardSpeed: number;
  driveGear: DriveGear;
  isBraking: boolean;
  isReversing: boolean;
  speedKmh: number;
  flashTimer: number;
  smokeCooldown: number;
  merit: number;
  meritNotified: boolean;
  artilleryUsed: number;
  inSmoke: boolean;
  kills: number;
  assists: number;
  deaths: number;
  captures: number;
  damageDealt: number;
  recentDamagers: Map<string, number>;
  trackDist: number;
  rubbleFxDist: number;
  dustDist: number;
  // Dynamic track scrolling & suspension physics
  leftTrackPhase: number;
  rightTrackPhase: number;
  leftTrackFrame: number;
  rightTrackFrame: number;
  prevForwardSpeed: number;
  suspPitch: number;
  suspPitchVel: number;
  bobPhase: number;
  onRubble: boolean;
  // AI fields
  aiPersonality: AiPersonality;
  aiWaypointX: number;
  aiWaypointY: number;
  aiPath: GridWaypoint[];
  aiPathTimer: number;
  aiThinkTimer: number;
  aiSenseTimer: number;
  aiStrafeDir: number;
  aiLaneBias: number; // -1 top flank, 0 center anchor, +1 bottom flank
  aiTargetId: string | null;
  aiHasLos: boolean;
  aiLastKnownX: number;
  aiLastKnownY: number;
  aiLastKnownTimer: number;
  aiSteerX: number;
  aiSteerY: number;
  aiAvoidSide: number;
  aiAvoidLockTimer: number;
  aiStuckTimer: number;
  aiStuckStage: number;
  aiUnstuckTimer: number;
  aiLastCheckX: number;
  aiLastCheckY: number;
  aiSearchSweepPhase: number;
  // Night combat per-team spot persistence timers (symmetric for Blue & Red)
  spottedByBlueTimer: number;
  spottedByRedTimer: number;
  // Display objects
  shadow: Phaser.GameObjects.Ellipse;
  ring: Phaser.GameObjects.Arc;
  leftTrack: Phaser.GameObjects.Image;
  rightTrack: Phaser.GameObjects.Image;
  hull: Phaser.GameObjects.Image;
  headlights: Phaser.GameObjects.Image;
  taillights: Phaser.GameObjects.Image;
  reverselights: Phaser.GameObjects.Image;
  turretShadow: Phaser.GameObjects.Image;
  turret: Phaser.GameObjects.Image;
  playerChevron?: Phaser.GameObjects.Image;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  nameText: Phaser.GameObjects.Text;
}

interface ActiveWreck {
  x: number;
  y: number;
  radius: number;
  life: number;
}

interface ShellEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  team: TeamId;
  ownerId: string;
  life: number;
  sprite: Phaser.GameObjects.Image;
}

interface SmokePuff {
  sprite: Phaser.GameObjects.Image;
  layer: 'core' | 'mid' | 'edge';
  angle: number;
  targetRadius: number;
  angularVel: number;
  driftX: number;
  driftY: number;
  baseScale: number;
  baseAlpha: number;
  rotSpeed: number;
  expandDelay: number;
  pulsePhase: number;
}

interface SmokeCloud {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  wispTimer: number;
  puffs: SmokePuff[];
}

interface ArtilleryStrike {
  x: number;
  y: number;
  radius: number;
  delay: number;
  maxDelay: number;
  team: TeamId;
  ownerId: string;
  ring: Phaser.GameObjects.Graphics;
}

interface ParticleItem {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  rotSpeed: number;
  orientToVel?: boolean;
  alphaStart?: number;
  fadeCurve?: 'linear' | 'late';
}

interface DecalItem {
  sprite: Phaser.GameObjects.Image;
  life: number;
  maxLife: number;
  baseAlpha: number;
  fadeStartRatio: number;
}

interface StagedExplosion {
  x: number;
  y: number;
  scale: number;
  tint: number;
  elapsed: number;
  stage: number; // 0=flash, 1=fireball, 2=debris, 3=smoke, 4=done
  isTankKill: boolean;
}

interface FloatingTextItem {
  text: Phaser.GameObjects.Text;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseScale: number;
  popScale: number;
}

const FX_BUDGETS: Record<
  FxQuality,
  { maxParticles: number; maxDecals: number; maxTracks: number; maxTexts: number; countMult: number }
> = {
  low: { maxParticles: 110, maxDecals: 38, maxTracks: 75, maxTexts: 10, countMult: 0.45 },
  medium: { maxParticles: 220, maxDecals: 68, maxTracks: 135, maxTexts: 16, countMult: 0.72 },
  high: { maxParticles: 340, maxDecals: 100, maxTracks: 195, maxTexts: 22, countMult: 1.0 },
};

// Module-level constant FX palettes/textures to avoid per-frame GC allocations
const SMOKE_PUFF_TEXTURES = ['fx_smoke', 'fx_smoke_puff_2', 'fx_smoke_puff_3'] as const;
const SMOKE_CORE_TINTS = [0x9da99b, 0xb5c0b6, 0x8e9a8d, 0xc3cdc6] as const;
const SMOKE_MID_TINTS = [0xd4ded8, 0xe4ece7, 0xb6c2ad, 0xc4cec8, 0x9fa99b] as const;
const SMOKE_EDGE_TINTS = [0xe8f0eb, 0xc9d4cd, 0xbcc7b4, 0xd8e0da] as const;
const SMOKE_WISP_TINTS = [0xdce5df, 0xc3cec6, 0xb2bda8, 0xe7efe9] as const;
const EXPLOSION_SMOKE_KEYS = ['fx_smoke', 'fx_smoke_puff_2', 'fx_smoke_wisp'] as const;
const EXPLOSION_SMOKE_TINTS = [0x383c39, 0x4b504c, 0x2c302d, 0x5c625d] as const;
const ARMOR_SPARK_PALETTE_CRIT = [0xffffff, 0xffe46b, 0xff9429, 0xff4d24] as const;
const ARMOR_SPARK_PALETTE_NORM = [0xffffff, 0xfff08a, 0xffb336, 0xff771a] as const;
const ARMOR_WISP_COLORS = [0x6e736e, 0x9aa09a, 0x525752, 0xbec4be] as const;
const GRAVEL_COLORS = [0x9ea39d, 0x7d827b, 0x8d7b66, 0xb8bbb4, 0x6b6459] as const;
const RUBBLE_DUST_COLORS = [0xaba796, 0x949182, 0xc2beb0, 0x848276] as const;
const SEASON_DUST_PALETTES: Record<SeasonId, { dust: readonly number[]; speck: number }> = {
  spring: { dust: [0xa9a38c, 0x918d78, 0xbab49d], speck: 0x7b7562 },
  summer: { dust: [0xd4b67c, 0xc3a063, 0xe2c794], speck: 0xb59155 },
  autumn: { dust: [0xa88b68, 0x8d7253, 0xb99d7a], speck: 0x7a5f44 },
  winter: { dust: [0xdde9f2, 0xc8dae8, 0xf0f6fa], speck: 0xb5cce0 },
};

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function approachAngle(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}

const MAX_PLAYER_ARTILLERY_PER_MATCH = 2;
const MAX_AI_ARTILLERY_PER_TEAM = 2;
const AI_ARTILLERY_TEAM_COOLDOWN = 24;
const AI_SMOKE_TEAM_COOLDOWN = 5.5;
const ARTILLERY_BASE_DAMAGE = 52; // Reduced from 82.5 so 6-shell barrages soften without deleting full-HP tanks
const ARTILLERY_WALL_DAMAGE = 75; // Scales with 140 HP destructible concrete walls

const TANK_HP_BAR_WIDTH = 48;
const TANK_HP_BAR_HEIGHT = 8;
const TANK_HP_BAR_BORDER = 2;
const TANK_HP_BAR_BG_WIDTH = TANK_HP_BAR_WIDTH + TANK_HP_BAR_BORDER * 2;
const TANK_HP_BAR_BG_HEIGHT = TANK_HP_BAR_HEIGHT + TANK_HP_BAR_BORDER * 2;
const TANK_HP_BAR_OFFSET_Y = 42;
const TANK_NAME_OFFSET_Y = 57;

const MODERN_MBT_POOL: TankArchetypeId[] = [
  'm1a2',
  'leopard2a4',
  'leopard2a6',
  't90m',
  'ztz99a',
  'challenger2',
];

interface CtfFlagState {
  team: TeamId;
  x: number;
  y: number;
  carrierId: string | null;
  atBase: boolean;
  dropTimer: number;
}

export class BattleScene extends Phaser.Scene {
  private audio!: AudioManager;
  private hud!: HudController;
  private touch!: TouchControls;
  private onSceneReadyCb?: () => void;
  private onMatchFinishedCb?: (input: MatchEndInput) => MatchSummaryResult;
  private playerNickname = '无畏车长';
  private playerSkin: SkinId = 'default';
  private matchElapsed = 0;

  public screenState: ScreenState = 'title';
  private config: GameConfig = {
    mode: '3v3',
    battleType: 'domination',
    season: 'spring',
    weather: 'clear',
    p1Tank: 'm1a2',
    aiDifficulty: 'normal',
    fogOfWar: false,
    nightMode: false,
  };
  private paused = false;
  private matchSettled = false;

  private currentSeason: SeasonId = 'spring';
  private groundTile!: Phaser.GameObjects.TileSprite;
  private foliageProps: Phaser.GameObjects.Image[] = [];
  private foliageBaseRot: number[] = [];
  private weatherSystem!: WeatherSystem;
  private fogOfWar!: FogOfWarSystem;
  private nightCombat!: NightCombatSystem;
  private nightLightSources: NightTankLightSource[] = [];
  private nightBeacons: NightBeaconLight[] = [];
  private navGrid = new AiNavGrid();
  private titleCamX = CAPTURE_ZONE.x;
  private titleCamY = CAPTURE_ZONE.y;

  private blueScore = 0;
  private redScore = 0;
  private targetScore = 150;
  private timeRemaining = 180;
  private zoneOwner: TeamId | 'neutral' = 'neutral';
  private zoneProgress = 0; // -100 red .. +100 blue
  private zoneScoreAccum = 0;
  private activeZoneIndex = 0;
  private blitzRotateTimer = 25;
  private ctfFlags: Record<TeamId, CtfFlagState> = {
    blue: { team: 'blue', x: CTF_BASES.blue.x, y: CTF_BASES.blue.y, carrierId: null, atBase: true, dropTimer: 0 },
    red: { team: 'red', x: CTF_BASES.red.x, y: CTF_BASES.red.y, carrierId: null, atBase: true, dropTimer: 0 },
  };
  private teamAiArtilleryUsed: Record<TeamId, number> = { blue: 0, red: 0 };
  private teamAiArtilleryCooldown: Record<TeamId, number> = { blue: 0, red: 0 };
  private teamAiSmokeCooldown: Record<TeamId, number> = { blue: 0, red: 0 };

  private obstacles: ObstacleRect[] = [];
  private walls: DestructibleWall[] = [];
  private tanks: TankEntity[] = [];
  private playerTank: TankEntity | null = null;
  private tankById = new Map<string, TankEntity>();
  private activeWrecks: ActiveWreck[] = [];
  private shells: ShellEntity[] = [];
  private smokes: SmokeCloud[] = [];
  private arties: ArtilleryStrike[] = [];
  private particles: ParticleItem[] = [];
  private tracks: Phaser.GameObjects.Image[] = [];
  private decals: DecalItem[] = [];
  private stagedExplosions: StagedExplosion[] = [];
  private spawnCounter = 0;

  // Reusable object pools for mobile & 8V8 performance
  private particlePool: Phaser.GameObjects.Image[] = [];
  private decalPool: Phaser.GameObjects.Image[] = [];
  private trackPool: Phaser.GameObjects.Image[] = [];
  private floatingTextPool: Phaser.GameObjects.Text[] = [];
  private shellPool: Phaser.GameObjects.Image[] = [];
  private smokePuffPool: Phaser.GameObjects.Image[] = [];
  private artyRingPool: Phaser.GameObjects.Graphics[] = [];

  private zoneGraphics!: Phaser.GameObjects.Graphics;
  private flagGraphics!: Phaser.GameObjects.Graphics;
  private aimGraphics!: Phaser.GameObjects.Graphics;
  private worldBorderGraphics!: Phaser.GameObjects.Graphics;

  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    q: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
  };
  private mouseDown = false;
  private hasMouseAim = false;
  private shakeTime = 0;
  private shakeMaxTime = 0.1;
  private shakeIntensity = 0;
  private shakeSettingMult = 1.0;
  private fxQuality: FxQuality = 'high';
  private drivingMode: DrivingMode = 'free';
  private showDirectionAssist = true;
  private hitstopTimer = 0;
  private hitstopCooldown = 0;
  private lastAmbientShakeMs = 0;
  private lastHapticMs = 0;
  private lastQuickCmdMs = 0;
  private lastAutoRadioMs = 0;
  private lastAllyRadioMs = 0;
  private playerKillStreak = 0;
  private playerKillStreakTimer = 0;
  private camKickX = 0;
  private camKickY = 0;
  private hitMarkerTimer = 0;
  private hitMarkerType: 'normal' | 'crit' | 'ricochet' | 'kill' = 'normal';
  private floatingTexts: FloatingTextItem[] = [];
  private attractTime = 0;
  private hudSyncAccum = 0;

  // Gamepad edge detection
  private prevGpSmoke = false;
  private prevGpArty = false;

  constructor() {
    super({ key: 'BattleScene' });
  }

  public bindExternal(deps: {
    audio: AudioManager;
    hud: HudController;
    touch: TouchControls;
    onReady: () => void;
    onMatchFinished?: (input: MatchEndInput) => MatchSummaryResult;
  }): void {
    this.audio = deps.audio;
    this.hud = deps.hud;
    this.touch = deps.touch;
    this.onSceneReadyCb = deps.onReady;
    this.onMatchFinishedCb = deps.onMatchFinished;
  }

  public applyCombatSettings(opts: {
    shakeIntensity: number;
    fxQuality: FxQuality;
    drivingMode?: DrivingMode;
    showDirectionAssist?: boolean;
  }): void {
    this.shakeSettingMult = Math.max(0, Math.min(1.5, opts.shakeIntensity));
    this.fxQuality = opts.fxQuality;
    if (opts.drivingMode === 'classic' || opts.drivingMode === 'free') {
      this.drivingMode = opts.drivingMode;
    }
    if (typeof opts.showDirectionAssist === 'boolean') {
      this.showDirectionAssist = opts.showDirectionAssist;
      if (this.playerTank?.playerChevron) {
        this.playerTank.playerChevron.setVisible(this.playerTank.alive && this.showDirectionAssist);
      }
    }
    if (this.shakeSettingMult <= 0.01) {
      this.shakeTime = 0;
      this.shakeIntensity = 0;
      this.camKickX = 0;
      this.camKickY = 0;
    }
    this.enforceFxCaps();
  }

  public setPlayerCareerAppearance(nickname: string, skin: SkinId): void {
    this.playerNickname = nickname || '无畏车长';
    this.playerSkin = skin || 'default';
  }

  public preload(): void {
    // Load only initial season ground upfront; other seasons lazy-load on demand
    this.load.image('ground_spring', 'assets/backgrounds/ground_spring.webp');
    this.load.image('hull_leopard2a4', 'assets/sprites/hull_leopard2a4.webp');
    this.load.image('turret_leopard2a4', 'assets/sprites/turret_leopard2a4.webp');
    this.load.image('hull_leopard2a6', 'assets/sprites/hull_leopard2a6.webp');
    this.load.image('turret_leopard2a6', 'assets/sprites/turret_leopard2a6.webp');
    this.load.image('hull_m1a2', 'assets/sprites/hull_m1a2.webp');
    this.load.image('turret_m1a2', 'assets/sprites/turret_m1a2.webp');
    this.load.image('hull_t90m', 'assets/sprites/hull_t90m.webp');
    this.load.image('turret_t90m', 'assets/sprites/turret_t90m.webp');
    this.load.image('hull_ztz99a', 'assets/sprites/hull_ztz99a.webp');
    this.load.image('turret_ztz99a', 'assets/sprites/turret_ztz99a.webp');
    this.load.image('hull_challenger2', 'assets/sprites/hull_challenger2.webp');
    this.load.image('turret_challenger2', 'assets/sprites/turret_challenger2.webp');
    this.load.image('factory_roof', 'assets/sprites/factory_roof.webp');
    this.load.image('prop_container', 'assets/sprites/prop_container.webp');
    this.load.spritesheet('wall_concrete_states', 'assets/sprites/wall_concrete_states_4x1.webp', {
      frameWidth: 1024,
      frameHeight: 1024,
    });
    this.load.spritesheet('season_foliage', 'assets/sprites/season_foliage_4x1.webp', {
      frameWidth: 1024,
      frameHeight: 1024,
    });
  }

  public create(): void {
    this.createProceduralTextures();

    // Seamless seasonal battlefield ground (optimized 1024x1024 pixel-art tiles, 0.38 scale matches prior 2048x0.19)
    this.groundTile = this.add.tileSprite(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      WORLD_WIDTH,
      WORLD_HEIGHT,
      'ground_spring',
    );
    this.groundTile.setTileScale(0.38, 0.38);
    this.groundTile.setDepth(0);

    // Arena boundary hazard border
    this.worldBorderGraphics = this.add.graphics().setDepth(1);

    // Capture zone / CTF flag / Aim graphics
    this.zoneGraphics = this.add.graphics().setDepth(3);
    this.flagGraphics = this.add.graphics().setDepth(26);
    this.aimGraphics = this.add.graphics().setDepth(15);

    // Weather system
    this.weatherSystem = new WeatherSystem(this, (nextWeather) => {
      this.audio?.updateWeatherAmbient(nextWeather, this.screenState === 'playing');
      if (this.screenState === 'playing') {
        const meta = WEATHER_META[nextWeather];
        this.hud?.showBanner(`气象变化：${meta.name}（${meta.desc}）`, 2400);
      }
    });

    // Low-overhead Grid Fog of War system
    this.fogOfWar = new FogOfWarSystem(this);
    // Mobile-friendly Night Combat lighting & stealth system
    this.nightCombat = new NightCombatSystem(this);

    // Apply initial seasonal map
    this.applySeasonMap(this.config.season);

    // Camera setup
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.handleResize();
    this.scale.on('resize', this.handleResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
      this.weatherSystem?.destroy();
      this.fogOfWar?.destroy();
      this.nightCombat?.destroy();
    });

    // Input setup
    if (this.input.keyboard) {
      this.keys = {
        w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        a: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        s: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        d: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        down: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        left: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        space: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        q: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
        e: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      };

      this.input.keyboard.on('keydown-Q', () => {
        if (this.screenState === 'playing') this.triggerPlayerSmoke();
      });
      this.input.keyboard.on('keydown-E', () => {
        if (this.screenState === 'playing') this.triggerPlayerArtillery();
      });
      this.input.keyboard.on('keydown-ONE', () => {
        if (this.screenState === 'playing') this.triggerQuickCommand('focus');
      });
      this.input.keyboard.on('keydown-TWO', () => {
        if (this.screenState === 'playing') this.triggerQuickCommand('backup');
      });
      this.input.keyboard.on('keydown-THREE', () => {
        if (this.screenState === 'playing') this.triggerQuickCommand('flank');
      });
      this.input.keyboard.on('keydown-FOUR', () => {
        if (this.screenState === 'playing') this.triggerQuickCommand('nice');
      });
    }

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch && this.screenState === 'playing') {
        this.hasMouseAim = true;
      }
    });

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.audio?.unlock();
      if (pointer.wasTouch) {
        this.touch?.enableTouchMode();
        return;
      }
      if (this.screenState === 'playing') {
        this.hasMouseAim = true;
        if (pointer.leftButtonDown()) {
          this.mouseDown = true;
        }
      }
    });

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) {
        this.mouseDown = false;
      }
    });

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
      this.weatherSystem?.destroy();
      this.obstacles = [];
      this.walls = [];
      this.foliageProps = [];
      this.tanks = [];
      this.playerTank = null;
      this.tankById.clear();
      this.activeWrecks = [];
      this.shells = [];
      this.smokes = [];
      this.arties = [];
      this.particles = [];
      this.tracks = [];
      this.decals = [];
      this.floatingTexts = [];
      this.stagedExplosions = [];
      this.particlePool = [];
      this.decalPool = [];
      this.trackPool = [];
      this.floatingTextPool = [];
      this.shellPool = [];
      this.smokePuffPool = [];
      this.artyRingPool = [];
    });

    // Boot into live AI-vs-AI attract mode on title screen
    this.enterTitleMode();
    this.onSceneReadyCb?.();
  }

  private createProceduralTextures(): void {
    const makeTex = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
      if (this.textures.exists(key)) return;
      const canvasTex = this.textures.createCanvas(key, w, h);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      draw(ctx);
      canvasTex.refresh();
    };

    // Pixel shell tracer
    makeTex('fx_shell', 16, 6, (ctx) => {
      ctx.fillStyle = '#ff6b1a';
      ctx.fillRect(0, 1, 8, 4);
      ctx.fillStyle = '#ffe97a';
      ctx.fillRect(6, 1, 8, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(11, 2, 5, 2);
    });

    // Pixel spark/debris square
    makeTex('fx_pixel', 8, 8, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, 1, 6, 6);
    });

    // Tiny crisp pixel ember/fleck
    makeTex('fx_pixel_small', 4, 4, (ctx) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 4, 4);
    });

    // Directional ricochet / armor impact spark streak (oriented along velocity)
    makeTex('fx_spark_streak', 14, 4, (ctx) => {
      ctx.fillStyle = 'rgba(255, 130, 30, 0.55)';
      ctx.fillRect(0, 1, 4, 2);
      ctx.fillStyle = '#ffaa33';
      ctx.fillRect(3, 1, 5, 2);
      ctx.fillStyle = '#fff49e';
      ctx.fillRect(7, 1, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(10, 0, 4, 4);
    });

    // Stepped pixel shockwave / armor hit flash ring
    makeTex('fx_hit_ring', 32, 32, (ctx) => {
      ctx.fillStyle = '#ffffff';
      // Crisp stepped pixel ring
      ctx.fillRect(10, 2, 12, 2);
      ctx.fillRect(10, 28, 12, 2);
      ctx.fillRect(2, 10, 2, 12);
      ctx.fillRect(28, 10, 2, 12);
      ctx.fillRect(6, 4, 4, 2);
      ctx.fillRect(22, 4, 4, 2);
      ctx.fillRect(6, 26, 4, 2);
      ctx.fillRect(22, 26, 4, 2);
      ctx.fillRect(4, 6, 2, 4);
      ctx.fillRect(26, 6, 2, 4);
      ctx.fillRect(4, 22, 2, 4);
      ctx.fillRect(26, 22, 2, 4);
      // Inner hot cross flare
      ctx.fillStyle = '#ffe97a';
      ctx.fillRect(14, 6, 4, 20);
      ctx.fillRect(6, 14, 20, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(12, 12, 8, 8);
    });

    // Blocky concrete/gravel rubble chip with pixel bevel
    makeTex('fx_gravel', 8, 8, (ctx) => {
      ctx.fillStyle = '#e2e4df';
      ctx.fillRect(2, 1, 4, 2);
      ctx.fillStyle = '#b9bdb6';
      ctx.fillRect(1, 2, 6, 4);
      ctx.fillStyle = '#7b7f78';
      ctx.fillRect(2, 5, 5, 2);
    });

    // Charred armor plate debris chunk with hot edge
    makeTex('fx_debris_metal', 10, 8, (ctx) => {
      ctx.fillStyle = '#252927';
      ctx.fillRect(1, 1, 8, 6);
      ctx.fillStyle = '#4c5450';
      ctx.fillRect(2, 1, 5, 3);
      ctx.fillStyle = '#ff8a2b';
      ctx.fillRect(7, 2, 2, 4);
      ctx.fillStyle = '#ffe58a';
      ctx.fillRect(8, 3, 1, 2);
    });

    // Organic multi-lobe pixel smoke puff 1 (billowing cloud)
    const drawPixelCircle = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      color: string,
      step = 2,
    ) => {
      ctx.fillStyle = color;
      for (let y = -r; y <= r; y += step) {
        for (let x = -r; x <= r; x += step) {
          if (x * x + y * y <= r * r) {
            ctx.fillRect(Math.floor(cx + x), Math.floor(cy + y), step, step);
          }
        }
      }
    };

    makeTex('fx_smoke', 32, 32, (ctx) => {
      // Soft outer dithered lobes
      drawPixelCircle(ctx, 16, 17, 13, 'rgba(182, 192, 184, 0.65)');
      drawPixelCircle(ctx, 10, 14, 9, '#b9c4bc');
      drawPixelCircle(ctx, 22, 15, 9, '#aeb9b0');
      drawPixelCircle(ctx, 16, 11, 9, '#cdd8d0');
      drawPixelCircle(ctx, 16, 20, 8, '#8f9b91');
      // Bright inner highlight
      drawPixelCircle(ctx, 13, 12, 6, '#e6efe9');
      drawPixelCircle(ctx, 19, 13, 4, '#dae4dd');
    });

    // Organic multi-lobe pixel smoke puff 2 (asymmetric swirl billow)
    makeTex('fx_smoke_puff_2', 32, 32, (ctx) => {
      drawPixelCircle(ctx, 12, 18, 10, 'rgba(155, 166, 156, 0.72)');
      drawPixelCircle(ctx, 21, 13, 10, 'rgba(195, 204, 196, 0.8)');
      drawPixelCircle(ctx, 15, 13, 9, '#c9d4cc');
      drawPixelCircle(ctx, 20, 20, 8, '#8d998f');
      drawPixelCircle(ctx, 14, 10, 5, '#e8f0ea');
      drawPixelCircle(ctx, 22, 12, 4, '#dce6df');
    });

    // Organic multi-lobe pixel smoke puff 3 (clustered billowing tuft)
    makeTex('fx_smoke_puff_3', 32, 32, (ctx) => {
      drawPixelCircle(ctx, 16, 16, 11, 'rgba(170, 180, 170, 0.68)');
      drawPixelCircle(ctx, 9, 17, 7, '#a7b4a8');
      drawPixelCircle(ctx, 23, 16, 7, '#b7c3b8');
      drawPixelCircle(ctx, 16, 10, 7, '#d3ded6');
      drawPixelCircle(ctx, 16, 22, 6, '#849085');
      drawPixelCircle(ctx, 15, 12, 5, '#edf4ef');
    });

    // Wispy dithered pixel smoke/dust puff for outer dissipation, armor wisps & track dust
    makeTex('fx_smoke_wisp', 24, 24, (ctx) => {
      const pts: Array<[number, number, number, string]> = [
        [12, 12, 9, 'rgba(210, 218, 212, 0.38)'],
        [9, 11, 6, 'rgba(225, 232, 226, 0.58)'],
        [15, 13, 6, 'rgba(185, 194, 186, 0.52)'],
        [11, 9, 4, 'rgba(244, 248, 244, 0.72)'],
      ];
      for (const [cx, cy, r, col] of pts) {
        drawPixelCircle(ctx, cx, cy, r, col, 2);
      }
      // Subtle pixel dither flecks around perimeter
      ctx.fillStyle = 'rgba(220, 228, 222, 0.35)';
      ctx.fillRect(2, 10, 2, 2);
      ctx.fillRect(20, 12, 2, 2);
      ctx.fillRect(10, 2, 2, 2);
      ctx.fillRect(12, 20, 2, 2);
    });

    // Multi-layered pixel fireball puff for Stage-2 explosions
    makeTex('fx_fireball', 32, 32, (ctx) => {
      drawPixelCircle(ctx, 16, 16, 13, '#d9381e');
      drawPixelCircle(ctx, 14, 15, 10, '#ff6d1f');
      drawPixelCircle(ctx, 18, 17, 9, '#ff8f24');
      drawPixelCircle(ctx, 15, 14, 7, '#ffd24d');
      drawPixelCircle(ctx, 16, 15, 4, '#fff9d1');
    });

    // Muzzle flash star
    makeTex('fx_muzzle', 24, 24, (ctx) => {
      ctx.fillStyle = '#ff8c24';
      ctx.fillRect(2, 8, 20, 8);
      ctx.fillRect(8, 2, 8, 20);
      ctx.fillStyle = '#fff5b5';
      ctx.fillRect(6, 8, 12, 8);
      ctx.fillRect(8, 6, 8, 12);
    });

    // Directional MBT muzzle blast cone + muzzle-brake side vents (pointing right = 0 rad)
    makeTex('fx_muzzle_blast', 36, 28, (ctx) => {
      // Muzzle-brake side vents
      ctx.fillStyle = '#ff7b1c';
      ctx.fillRect(4, 2, 6, 24);
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(5, 5, 4, 18);
      // Forward main blast plume
      ctx.fillStyle = '#ff6d1a';
      ctx.fillRect(8, 7, 16, 14);
      ctx.fillRect(22, 9, 10, 10);
      ctx.fillRect(30, 11, 6, 6);
      // Bright yellow-white hot core
      ctx.fillStyle = '#ffe875';
      ctx.fillRect(8, 9, 14, 10);
      ctx.fillRect(20, 11, 8, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, 11, 12, 6);
    });

    // Tank track tread stamp
    makeTex('fx_tread', 10, 34, (ctx) => {
      ctx.fillStyle = 'rgba(18, 20, 18, 0.55)';
      ctx.fillRect(1, 0, 8, 7);
      ctx.fillRect(1, 27, 8, 7);
    });

    // 8-frame HD animated pixel-art track belt (76x10 px) for visible differential tread scrolling
    for (let f = 0; f < 8; f++) {
      makeTex(`fx_tread_belt_${f}`, 76, 10, (ctx) => {
        ctx.imageSmoothingEnabled = false;
        // Dark steel track backing & rubber belt outline
        ctx.fillStyle = '#0c0e0d';
        ctx.fillRect(0, 0, 76, 10);
        ctx.fillStyle = '#1b1f1c';
        ctx.fillRect(1, 1, 74, 8);
        // Repeating scrolling metallic tread cleats & rubber pads (8px pitch)
        for (let x = -8 + f; x < 76; x += 8) {
          // Dark link joint gap
          ctx.fillStyle = '#0a0c0b';
          ctx.fillRect(x, 1, 2, 8);
          // Raised rubber-padded steel grouser bar
          ctx.fillStyle = '#313733';
          ctx.fillRect(x + 2, 1, 5, 8);
          // Crisp 1px metallic top-left cleat highlight
          ctx.fillStyle = '#626c65';
          ctx.fillRect(x + 2, 1, 4, 2);
          ctx.fillStyle = '#8b968e';
          ctx.fillRect(x + 2, 1, 2, 1);
          // Center guide-horn shadow notch
          ctx.fillStyle = '#1e2220';
          ctx.fillRect(x + 4, 4, 2, 2);
          // Bottom bevel shadow
          ctx.fillStyle = '#141715';
          ctx.fillRect(x + 2, 8, 5, 1);
        }
        // Front & rear sprocket teeth accent caps
        ctx.fillStyle = '#0a0c0b';
        ctx.fillRect(0, 0, 2, 10);
        ctx.fillRect(74, 0, 2, 10);
        ctx.fillStyle = '#4c544e';
        ctx.fillRect(1, 2, 1, 6);
        ctx.fillRect(74, 2, 1, 6);
      });
    }

    // Blast crater / scorch decal
    makeTex('fx_crater', 48, 48, (ctx) => {
      ctx.fillStyle = 'rgba(20, 18, 16, 0.68)';
      ctx.fillRect(10, 10, 28, 28);
      ctx.fillRect(6, 16, 36, 16);
      ctx.fillRect(16, 6, 16, 36);
      ctx.fillStyle = 'rgba(10, 9, 8, 0.85)';
      ctx.fillRect(14, 14, 20, 20);
      // Scorched pixel streaks
      ctx.fillStyle = 'rgba(26, 22, 18, 0.55)';
      ctx.fillRect(2, 22, 6, 4);
      ctx.fillRect(40, 22, 6, 4);
      ctx.fillRect(22, 2, 4, 6);
      ctx.fillRect(22, 40, 4, 6);
    });

    // Charred destroyed tank hull wreckage decal (subdued dark soot so active tanks pop clearly)
    makeTex('fx_wreckage_hull', 60, 42, (ctx) => {
      // Scorched treads
      ctx.fillStyle = '#0e100f';
      ctx.fillRect(4, 2, 52, 8);
      ctx.fillRect(4, 32, 52, 8);
      // Burnt armor hull body
      ctx.fillStyle = '#1a1d1b';
      ctx.fillRect(6, 8, 48, 26);
      ctx.fillStyle = '#252826';
      ctx.fillRect(10, 11, 38, 20);
      // Blown-open dark turret ring cavity
      ctx.fillStyle = '#0b0d0c';
      ctx.fillRect(20, 13, 18, 16);
      ctx.fillStyle = '#3d1e12';
      ctx.fillRect(24, 16, 10, 10);
      // Faint smoldering ember pixels
      ctx.fillStyle = '#c44d16';
      ctx.fillRect(26, 18, 4, 4);
      ctx.fillStyle = '#f28c2e';
      ctx.fillRect(27, 19, 2, 2);
      // Rear engine grille
      ctx.fillStyle = '#121513';
      ctx.fillRect(9, 14, 6, 14);
    });

    // Blown-off charred turret wreckage decal
    makeTex('fx_wreckage_turret', 38, 22, (ctx) => {
      ctx.fillStyle = '#141715';
      ctx.fillRect(2, 4, 18, 14);
      ctx.fillStyle = '#222623';
      ctx.fillRect(5, 6, 12, 10);
      // Bent/broken barrel stub
      ctx.fillStyle = '#1a1d1b';
      ctx.fillRect(19, 9, 17, 4);
      ctx.fillStyle = '#2b2f2c';
      ctx.fillRect(20, 10, 14, 2);
    });

    // Crisp pixel-art golden-yellow directional triangle marker for hull-front identification
    makeTex('fx_player_chevron', 18, 18, (ctx) => {
      ctx.imageSmoothingEnabled = false;
      // Subtle dark pixel outline for high readability on all 4 seasons (spring/summer/autumn/winter)
      ctx.fillStyle = 'rgba(14, 18, 12, 0.85)';
      ctx.fillRect(2, 2, 3, 14);
      ctx.fillRect(5, 3, 3, 12);
      ctx.fillRect(8, 5, 3, 8);
      ctx.fillRect(11, 6, 3, 6);
      ctx.fillRect(14, 7, 2, 4);
      // Golden-yellow triangle core (pointing right +X = hull front)
      ctx.fillStyle = '#ffd54a';
      ctx.fillRect(3, 3, 2, 12);
      ctx.fillRect(5, 4, 3, 10);
      ctx.fillRect(8, 6, 3, 6);
      ctx.fillRect(11, 7, 3, 4);
      ctx.fillRect(14, 8, 1, 2);
      // Bright warm-gold highlight tip
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(6, 7, 4, 4);
      ctx.fillRect(10, 8, 3, 2);
    });

    // Warm-white pixel headlights at hull front (+X) with soft stepped pixel light cones
    makeTex('fx_tank_headlights', 24, 36, (ctx) => {
      ctx.imageSmoothingEnabled = false;
      for (const lampY of [7, 25]) {
        // Soft outer warm glow beam projecting forward (+X)
        ctx.fillStyle = 'rgba(255, 240, 190, 0.16)';
        ctx.fillRect(6, lampY - 3, 16, 10);
        ctx.fillStyle = 'rgba(255, 244, 204, 0.28)';
        ctx.fillRect(5, lampY - 2, 11, 8);
        ctx.fillStyle = 'rgba(255, 248, 220, 0.48)';
        ctx.fillRect(4, lampY - 1, 6, 6);
        // Dark housing rim
        ctx.fillStyle = '#181c18';
        ctx.fillRect(0, lampY - 1, 4, 6);
        // Crisp warm-white pixel lamp bulb
        ctx.fillStyle = '#ffe9a8';
        ctx.fillRect(1, lampY, 3, 4);
        ctx.fillStyle = '#fffdf0';
        ctx.fillRect(2, lampY + 1, 2, 2);
      }
    });

    // Red pixel taillights at hull rear (-X)
    makeTex('fx_tank_taillights', 14, 34, (ctx) => {
      ctx.imageSmoothingEnabled = false;
      for (const lampY of [6, 24]) {
        // Soft red glow halo projecting rearward (-X)
        ctx.fillStyle = 'rgba(255, 58, 48, 0.22)';
        ctx.fillRect(2, lampY - 2, 9, 8);
        ctx.fillStyle = 'rgba(255, 72, 58, 0.45)';
        ctx.fillRect(5, lampY - 1, 6, 6);
        // Dark housing rim
        ctx.fillStyle = '#181414';
        ctx.fillRect(9, lampY - 1, 4, 6);
        // Crisp red pixel tail lamp
        ctx.fillStyle = '#ff3830';
        ctx.fillRect(9, lampY, 3, 4);
        ctx.fillStyle = '#ff998a';
        ctx.fillRect(9, lampY + 1, 2, 2);
      }
    });

    // Bright white pixel reverse lights at hull rear (-X) when backing up
    makeTex('fx_tank_reverselights', 20, 30, (ctx) => {
      ctx.imageSmoothingEnabled = false;
      for (const lampY of [7, 19]) {
        // Short cool-white rearward indicator cone (-X)
        ctx.fillStyle = 'rgba(224, 246, 255, 0.18)';
        ctx.fillRect(1, lampY - 3, 14, 10);
        ctx.fillStyle = 'rgba(236, 250, 255, 0.36)';
        ctx.fillRect(5, lampY - 2, 10, 8);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.fillRect(10, lampY - 1, 6, 6);
        // Crisp white reverse bulb
        ctx.fillStyle = '#d8f4ff';
        ctx.fillRect(14, lampY, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(14, lampY + 1, 3, 2);
      }
    });
  }

  private getSeasonLayout(): SeasonMapLayout {
    return SEASON_MAPS[this.currentSeason] ?? SEASON_MAPS.spring;
  }

  private applySeasonMap(season: SeasonId): void {
    this.currentSeason = season;
    const layout = this.getSeasonLayout();

    if (this.groundTile) {
      if (this.textures.exists(layout.groundKey)) {
        this.groundTile.setTexture(layout.groundKey);
      } else {
        // Lazy-load seasonal ground texture on demand to keep initial load lean
        const key = layout.groundKey;
        const url = `assets/backgrounds/${key}.webp`;
        this.load.once(`filecomplete-image-${key}`, () => {
          if (this.currentSeason === season && this.groundTile?.scene) {
            this.groundTile.setTexture(key);
          }
        });
        this.load.image(key, url);
        if (!this.load.isLoading()) {
          this.load.start();
        }
      }
    }
    if (this.cameras?.main) {
      this.cameras.main.setBackgroundColor(layout.bgHex);
    }
    if (this.worldBorderGraphics) {
      this.worldBorderGraphics.clear();
      this.worldBorderGraphics.lineStyle(8, layout.borderOuter, 1);
      this.worldBorderGraphics.strokeRect(4, 4, WORLD_WIDTH - 8, WORLD_HEIGHT - 8);
      this.worldBorderGraphics.lineStyle(2, layout.borderInner, 0.58);
      this.worldBorderGraphics.strokeRect(14, 14, WORLD_WIDTH - 28, WORLD_HEIGHT - 28);
    }

    this.buildSolidObstacles();
    this.rebuildDestructibleWalls();
    this.buildSeasonalFoliage();
    this.navGrid.rebuild(
      this.obstacles,
      this.walls.map((w) => ({ x: w.x, y: w.y, size: w.size, intact: w.state !== 2 })),
    );
  }

  public previewTitleEnvironment(season: SeasonId, weather: WeatherMode, nightMode?: boolean): void {
    this.config.season = season;
    this.config.weather = weather;
    if (typeof nightMode === 'boolean') {
      this.config.nightMode = nightMode;
    }
    if (this.screenState !== 'title') return;
    if (!this.groundTile) return;
    this.applySeasonMap(season);
    this.weatherSystem?.configure(weather, season, true);
    this.nightCombat?.setEnabled(Boolean(this.config.nightMode));
    this.drawCaptureZone();
  }

  private buildSolidObstacles(): void {
    this.obstacles.forEach((o) => {
      o.sprite.destroy();
      o.shadow.destroy();
    });
    this.obstacles = [];

    const layout = this.getSeasonLayout();
    for (const def of layout.obstacles) {
      const shadow = this.add
        .rectangle(def.x + 6, def.y + 6, def.w, def.h, 0x0a0d0b, 0.46)
        .setDepth(5);
      const isFactory = def.kind === 'factory';
      const texKey = isFactory ? 'factory_roof' : 'prop_container';
      // Opaque pixel body sizes inside 2x HD padded textures (factory: 1008x718, container: 680x394)
      const opaqueW = isFactory ? 1008 : 680;
      const opaqueH = isFactory ? 718 : 394;
      const sprite = this.add
        .image(def.x, def.y, texKey)
        .setDepth(16)
        .setTint(isFactory ? layout.factoryTint : layout.containerTint);
      if (def.angleDeg) {
        sprite.setAngle(def.angleDeg);
        sprite.setScale(def.h / opaqueW, def.w / opaqueH);
      } else {
        sprite.setScale(def.w / opaqueW, def.h / opaqueH);
      }
      this.obstacles.push({
        x: def.x,
        y: def.y,
        w: def.w,
        h: def.h,
        sprite,
        shadow,
      });
    }
  }

  private rebuildDestructibleWalls(): void {
    this.walls.forEach((w) => {
      w.sprite.destroy();
      w.shadow.destroy();
    });
    this.walls = [];

    const layout = this.getSeasonLayout();
    for (const def of layout.walls) {
      const shadow = this.add
        .rectangle(def.x + 5, def.y + 5, def.size - 4, def.size - 4, 0x0a0d0b, 0.44)
        .setDepth(5);
      const sprite = this.add
        .sprite(def.x, def.y, 'wall_concrete_states', 0)
        .setDepth(16)
        .setTint(layout.wallTint);
      // Cell is 1024x1024 with opaque block ~512x512 in center -> scale to fit ~72px block
      sprite.setScale((def.size / 512) * 1.05);
      this.walls.push({
        x: def.x,
        y: def.y,
        size: def.size,
        hp: 140,
        maxHp: 140,
        state: 0,
        sprite,
        shadow,
      });
    }
  }

  private buildSeasonalFoliage(): void {
    for (const f of this.foliageProps) f.destroy();
    this.foliageProps = [];
    this.foliageBaseRot = [];

    const layout = this.getSeasonLayout();
    for (const prop of layout.foliage) {
      const sp = this.add
        .image(prop.x, prop.y, 'season_foliage', layout.foliageFrame)
        .setScale(prop.scale * 0.5)
        .setRotation(prop.rotation)
        .setDepth(19)
        .setAlpha(0.92);
      this.foliageProps.push(sp);
      this.foliageBaseRot.push(prop.rotation);
    }
  }

  private clearDynamicEntities(): void {
    for (const t of this.tanks) {
      t.shadow.destroy();
      t.ring.destroy();
      t.leftTrack.destroy();
      t.rightTrack.destroy();
      t.hull.destroy();
      t.headlights.destroy();
      t.taillights.destroy();
      t.reverselights.destroy();
      t.turretShadow.destroy();
      t.turret.destroy();
      t.playerChevron?.destroy();
      t.hpBg.destroy();
      t.hpFill.destroy();
      t.nameText.destroy();
    }
    this.tanks = [];
    this.playerTank = null;
    this.tankById.clear();
    this.activeWrecks = [];
    this.spawnCounter = 0;
    this.lastQuickCmdMs = 0;
    this.lastAutoRadioMs = 0;
    this.lastAllyRadioMs = 0;

    for (const s of this.shells) this.releaseShellSprite(s.sprite);
    this.shells = [];

    for (const sm of this.smokes) {
      for (const p of sm.puffs) this.releaseSmokePuffSprite(p.sprite);
    }
    this.smokes = [];

    for (const a of this.arties) this.releaseArtyRing(a.ring);
    this.arties = [];

    for (const p of this.particles) this.releaseParticleSprite(p.sprite);
    this.particles = [];

    for (const tr of this.tracks) this.releaseTrackSprite(tr);
    this.tracks = [];

    for (const dc of this.decals) this.releaseDecalSprite(dc.sprite);
    this.decals = [];

    for (const ft of this.floatingTexts) this.releaseFloatingText(ft.text);
    this.floatingTexts = [];

    this.stagedExplosions = [];
    this.hitMarkerTimer = 0;
    this.hitstopTimer = 0;
    this.hitstopCooldown = 0;
    this.playerKillStreak = 0;
    this.playerKillStreakTimer = 0;
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.camKickX = 0;
    this.camKickY = 0;
  }

  private resetCtfFlags(): void {
    this.ctfFlags = {
      blue: {
        team: 'blue',
        x: CTF_BASES.blue.x,
        y: CTF_BASES.blue.y,
        carrierId: null,
        atBase: true,
        dropTimer: 0,
      },
      red: {
        team: 'red',
        x: CTF_BASES.red.x,
        y: CTF_BASES.red.y,
        carrierId: null,
        atBase: true,
        dropTimer: 0,
      },
    };
  }

  public enterTitleMode(): void {
    this.screenState = 'title';
    this.paused = false;
    this.matchSettled = false;
    this.mouseDown = false;
    this.hasMouseAim = false;
    this.teamAiArtilleryUsed = { blue: 0, red: 0 };
    this.teamAiArtilleryCooldown = { blue: 0, red: 0 };
    this.teamAiSmokeCooldown = { blue: 0, red: 0 };
    this.audio?.updateEngine(false, 0, 0);
    this.audio?.updateWeatherAmbient('clear', false);
    this.touch?.setPlayingVisible(false);
    this.hud?.setScreen('title');

    const hudCfg = this.hud?.getConfig();
    if (hudCfg) {
      this.config = { ...hudCfg };
    }

    this.clearDynamicEntities();
    this.applySeasonMap(this.config.season);
    this.weatherSystem?.configure(this.config.weather, this.config.season, false);
    this.fogOfWar?.setEnabled(false);
    this.fogOfWar?.reset();
    this.nightCombat?.reset();
    this.nightCombat?.setEnabled(Boolean(this.config.nightMode));
    this.resetCtfFlags();
    this.flagGraphics?.clear();

    this.blueScore = 0;
    this.redScore = 0;
    this.zoneOwner = 'neutral';
    this.zoneProgress = 0;
    this.activeZoneIndex = 0;
    this.attractTime = 0;
    this.titleCamX = CAPTURE_ZONE.x;
    this.titleCamY = CAPTURE_ZONE.y;

    // Spawn lively 3v3 AI skirmish in background using diverse modern MBTs & human-like nicknames
    const demoNames = pickAiNicknames(6, this.playerNickname);
    for (let i = 0; i < 3; i++) {
      const bs = BLUE_SPAWNS[i];
      const rs = RED_SPAWNS[i];
      this.spawnTank(
        `bot_b_${i}`,
        demoNames[i],
        'blue',
        false,
        MODERN_MBT_POOL[i % MODERN_MBT_POOL.length],
        bs.x + 280,
        bs.y,
      );
      this.spawnTank(
        `bot_r_${i}`,
        demoNames[i + 3],
        'red',
        false,
        MODERN_MBT_POOL[(i + 3) % MODERN_MBT_POOL.length],
        rs.x - 280,
        rs.y,
      );
    }

    this.handleResize();
    this.cameras.main.stopFollow();
    this.cameras.main.centerOn(CAPTURE_ZONE.x, CAPTURE_ZONE.y);
    this.drawCaptureZone();
  }

  public startMatch(cfg: GameConfig): void {
    const safeTank: TankArchetypeId = isValidTankId(cfg.p1Tank) ? cfg.p1Tank : 'm1a2';
    const safeMode = isValidGameMode(cfg.mode) ? cfg.mode : '3v3';
    const safeBattle = isValidBattleType(cfg.battleType) ? cfg.battleType : 'domination';
    const safeSeason = isValidSeasonId(cfg.season) ? cfg.season : 'spring';
    const safeWeather = isValidWeatherMode(cfg.weather) ? cfg.weather : 'clear';
    const safeDiff: AiDifficulty = isValidAiDifficulty(cfg.aiDifficulty) ? cfg.aiDifficulty : 'normal';
    const safeFog = Boolean(cfg.fogOfWar);
    const safeNight = Boolean(cfg.nightMode);

    this.config = {
      mode: safeMode,
      battleType: safeBattle,
      season: safeSeason,
      weather: safeWeather,
      p1Tank: safeTank,
      aiDifficulty: safeDiff,
      fogOfWar: safeFog,
      nightMode: safeNight,
    };
    this.screenState = 'playing';
    this.paused = false;
    this.matchSettled = false;
    this.mouseDown = false;
    this.hasMouseAim = false;
    this.teamAiArtilleryUsed = { blue: 0, red: 0 };
    this.teamAiArtilleryCooldown = { blue: 12, red: 12 };
    this.teamAiSmokeCooldown = { blue: 0, red: 0 };

    this.clearDynamicEntities();
    this.applySeasonMap(safeSeason);
    this.weatherSystem?.configure(safeWeather, safeSeason, false);
    this.audio?.updateWeatherAmbient(this.weatherSystem.getActiveWeather(), true);
    this.fogOfWar?.reset();
    this.fogOfWar?.setEnabled(safeFog);
    this.nightCombat?.reset();
    this.nightCombat?.setEnabled(safeNight);
    this.resetCtfFlags();
    this.flagGraphics?.clear();

    const perTeam = safeMode === '8v8' ? 8 : safeMode === '5v5' ? 5 : 3;
    this.blueScore = 0;
    this.redScore = 0;
    this.zoneOwner = 'neutral';
    this.zoneProgress = 0;
    this.zoneScoreAccum = 0;
    this.activeZoneIndex = 0;
    this.blitzRotateTimer = 25;
    this.matchElapsed = 0;

    if (safeBattle === 'tdm') {
      this.targetScore = safeMode === '8v8' ? 40 : safeMode === '5v5' ? 25 : 15;
      this.timeRemaining = 180;
    } else if (safeBattle === 'ctf') {
      this.targetScore = safeMode === '8v8' ? 4 : 3;
      this.timeRemaining = 180;
    } else if (safeBattle === 'blitz') {
      this.targetScore = safeMode === '8v8' ? 350 : safeMode === '5v5' ? 250 : 180;
      this.timeRemaining = 90;
    } else {
      this.targetScore = safeMode === '8v8' ? 320 : safeMode === '5v5' ? 220 : 150;
      this.timeRemaining = 180;
    }

    // Build teammate/enemy pools covering all 6 modern MBTs + unique human-like AI nicknames
    const allyPool = MODERN_MBT_POOL.filter((id) => id !== safeTank);
    const aiNames = pickAiNicknames(perTeam * 2, this.playerNickname || '无畏车长');
    let nameCursor = 0;

    // Spawn player + blue teammates
    for (let i = 0; i < perTeam; i++) {
      const sp = BLUE_SPAWNS[i % BLUE_SPAWNS.length];
      if (i === 0) {
        this.spawnTank('player', this.playerNickname || '无畏车长', 'blue', true, safeTank, sp.x, sp.y);
      } else {
        this.spawnTank(
          `blue_${i}`,
          aiNames[nameCursor++],
          'blue',
          false,
          allyPool[(i - 1) % allyPool.length],
          sp.x,
          sp.y,
        );
      }
    }

    // Spawn red enemies
    for (let i = 0; i < perTeam; i++) {
      const sp = RED_SPAWNS[i % RED_SPAWNS.length];
      this.spawnTank(
        `red_${i}`,
        aiNames[nameCursor++],
        'red',
        false,
        MODERN_MBT_POOL[(i + 2) % MODERN_MBT_POOL.length],
        sp.x,
        sp.y,
      );
    }

    // Prime initial Fog of War & Night Combat visibility before first frame renders
    if (safeFog) {
      const wxMods = this.weatherSystem?.getModifiers();
      const visR = 640 * (wxMods?.aiVisionMult ?? 1.0);
      this.fogOfWar.update(0.2, this.tanks, this.smokes, visR, (x1, y1, x2, y2) =>
        this.isBlockedBySolid(x1, y1, x2, y2),
      );
    }
    if (safeNight) {
      this.updateNightVisibility(0.05);
    }
    if (safeFog || safeNight) {
      for (const t of this.tanks) this.syncTankVisuals(t);
    }

    this.handleResize();
    const player = this.getPlayerTank();
    if (player) {
      this.cameras.main.centerOn(player.x, player.y);
    }
    if (safeNight) {
      this.renderNightLighting(0.016);
    }

    this.hud?.setScreen('playing');
    this.touch?.setPlayingVisible(true);
    const seasonName = SEASON_META[safeSeason].name;
    const modeName = BATTLE_TYPE_META[safeBattle].name;
    const wxName = WEATHER_META[this.weatherSystem.getActiveWeather()].name;
    const fogTag = safeFog ? ' · 战争迷雾' : '';
    const nightTag = safeNight ? ' · 夜战模式' : '';
    this.hud?.showBanner(
      `${safeMode.toUpperCase()} ${modeName} · ${seasonName}（${wxName}${fogTag}${nightTag}）开始！`,
      2600,
    );
    this.drawCaptureZone();
    this.drawCtfFlags();
    this.syncHudNow();
  }

  private getTankBaseTints(team: TeamId, skin: SkinId): { hullTint: number; turretTint: number } {
    if (skin !== 'default') {
      // Custom cosmetic camo displays its true pixel-art palette with stronger hull/turret depth separation
      return { hullTint: 0xd0d5d2, turretTint: 0xffffff };
    }
    return team === 'blue'
      ? { hullTint: 0x9ec4ea, turretTint: 0xf9fcff }
      : { hullTint: 0xdc938c, turretTint: 0xfff5f3 };
  }

  private spawnTank(
    id: string,
    label: string,
    team: TeamId,
    isPlayer: boolean,
    archetype: TankArchetypeId,
    x: number,
    y: number,
  ): TankEntity {
    const spec = TANK_SPECS[archetype];
    const startAngle = team === 'blue' ? 0 : Math.PI;
    const skin: SkinId = isPlayer ? this.playerSkin : 'default';
    const { hullKey, turretKey } = ensurePhaserTankSkinTextures(this, archetype, skin);

    const shadow = this.add
      .ellipse(x + 6, y + 7, spec.bodyRadius * 2.58, spec.bodyRadius * 2.04, 0x050706, 0.72)
      .setDepth(10);
    const ringColor = isPlayer ? 0xffe46b : team === 'blue' ? 0x46a8ff : 0xf0544f;
    const ring = this.add
      .circle(x, y, spec.bodyRadius + (isPlayer ? 8 : 7), ringColor, isPlayer ? 0.13 : 0.08)
      .setDepth(10.2);
    ring.setStrokeStyle(isPlayer ? 3 : 2.2, ringColor, isPlayer ? 0.94 : 0.72);

    const trackScaleX = spec.trackLength / 76;
    const leftTrack = this.add
      .image(x, y, 'fx_tread_belt_0')
      .setScale(trackScaleX, 0.92)
      .setDepth(11.5);
    const rightTrack = this.add
      .image(x, y, 'fx_tread_belt_0')
      .setScale(trackScaleX, 0.92)
      .setDepth(11.5);

    const hull = this.add.image(x, y, hullKey).setScale(spec.hullScale).setDepth(12);
    const lightScaleY = spec.trackOffsetY / 19.5;
    const headlights = this.add
      .image(x, y, 'fx_tank_headlights')
      .setOrigin(0.08, 0.5)
      .setScale(1.0, lightScaleY)
      .setDepth(12.6);
    const taillights = this.add
      .image(x, y, 'fx_tank_taillights')
      .setOrigin(0.86, 0.5)
      .setScale(1.0, lightScaleY)
      .setDepth(12.6);
    const reverselights = this.add
      .image(x, y, 'fx_tank_reverselights')
      .setOrigin(0.88, 0.5)
      .setScale(1.0, lightScaleY)
      .setDepth(12.7)
      .setVisible(false);
    const turretShadow = this.add
      .image(x + 4.5, y + 5.5, turretKey)
      .setScale(spec.turretScale * 1.04)
      .setOrigin(spec.turretOriginX, spec.turretOriginY)
      .setTint(0x040605)
      .setTintMode(Phaser.TintModes.FILL)
      .setAlpha(0.62)
      .setDepth(13);
    const turret = this.add
      .image(x, y, turretKey)
      .setScale(spec.turretScale)
      .setOrigin(spec.turretOriginX, spec.turretOriginY)
      .setDepth(14);
    const playerChevron = isPlayer
      ? this.add
          .image(x, y, 'fx_player_chevron')
          .setScale(1.06)
          .setAlpha(0.72)
          .setDepth(15.2)
          .setVisible(this.showDirectionAssist)
      : undefined;

    // Crisp team tint with hull/turret value separation (or true color for custom player cosmetic camo)
    const { hullTint, turretTint } = this.getTankBaseTints(team, skin);
    hull.setTint(hullTint);
    turret.setTint(turretTint);

    const hpBg = this.add
      .rectangle(x, y - TANK_HP_BAR_OFFSET_Y, TANK_HP_BAR_BG_WIDTH, TANK_HP_BAR_BG_HEIGHT, 0x0c100e, 0.94)
      .setStrokeStyle(1, 0x000000, 0.9)
      .setDepth(36);
    const hpColor = isPlayer ? 0x69d96b : team === 'blue' ? 0x46a8ff : 0xf0544f;
    const hpFill = this.add
      .rectangle(x - TANK_HP_BAR_WIDTH / 2, y - TANK_HP_BAR_OFFSET_Y, TANK_HP_BAR_WIDTH, TANK_HP_BAR_HEIGHT, hpColor, 1)
      .setOrigin(0, 0.5)
      .setDepth(37);
    const nameText = this.add
      .text(x, y - TANK_NAME_OFFSET_Y, label, {
        fontFamily: 'PixelDisplay, Noto Sans SC, sans-serif',
        fontSize: '11px',
        color: isPlayer ? '#ffe985' : team === 'blue' ? '#8fd0ff' : '#ff9c99',
        stroke: '#0c100d',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(37);

    const tank: TankEntity = {
      id,
      label,
      team,
      isPlayer,
      archetype,
      skin,
      x,
      y,
      vx: 0,
      vy: 0,
      hullAngle: startAngle,
      hullAngularVel: 0,
      turretAngle: startAngle,
      turretAngularVel: 0,
      aimAngle: startAngle,
      dispersion: 0.007,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      alive: true,
      respawnTimer: 0,
      reloadTimer: 0,
      recoil: 0,
      hullRecoil: 0,
      recoilDirX: 0,
      recoilDirY: 0,
      inputThrottle: 0,
      inputTurnRate: 0,
      forwardSpeed: 0,
      driveGear: 'neutral',
      isBraking: false,
      isReversing: false,
      speedKmh: 0,
      flashTimer: 0,
      smokeCooldown: 0,
      merit: 0,
      meritNotified: false,
      artilleryUsed: 0,
      inSmoke: false,
      kills: 0,
      assists: 0,
      deaths: 0,
      captures: 0,
      damageDealt: 0,
      recentDamagers: new Map<string, number>(),
      trackDist: 0,
      rubbleFxDist: 0,
      dustDist: 0,
      leftTrackPhase: 0,
      rightTrackPhase: 0,
      leftTrackFrame: 0,
      rightTrackFrame: 0,
      prevForwardSpeed: 0,
      suspPitch: 0,
      suspPitchVel: 0,
      bobPhase: Math.random() * Math.PI * 2,
      onRubble: false,
      aiPersonality: pickPersonalityForTank(archetype, this.spawnCounter),
      aiWaypointX: CAPTURE_ZONE.x,
      aiWaypointY: CAPTURE_ZONE.y,
      aiPath: [],
      aiPathTimer: 0,
      aiThinkTimer: 0.15 + (this.spawnCounter % 6) * 0.12 + Math.random() * 0.2,
      aiSenseTimer: (this.spawnCounter % 8) * 0.013,
      aiStrafeDir: this.spawnCounter % 2 === 0 ? -1 : 1,
      aiLaneBias:
        archetype === 'leopard2a6'
          ? this.spawnCounter % 2 === 0
            ? -1
            : 1
          : (this.spawnCounter % 3) - 1,
      aiTargetId: null,
      aiHasLos: false,
      aiLastKnownX: CAPTURE_ZONE.x,
      aiLastKnownY: CAPTURE_ZONE.y,
      aiLastKnownTimer: 0,
      aiSteerX: Math.cos(startAngle),
      aiSteerY: Math.sin(startAngle),
      aiAvoidSide: this.spawnCounter % 2 === 0 ? 1 : -1,
      aiAvoidLockTimer: 0,
      aiStuckTimer: 0,
      aiStuckStage: 0,
      aiUnstuckTimer: 0,
      aiLastCheckX: x,
      aiLastCheckY: y,
      aiSearchSweepPhase: Math.random() * Math.PI * 2,
      spottedByBlueTimer: 0,
      spottedByRedTimer: 0,
      shadow,
      ring,
      leftTrack,
      rightTrack,
      hull,
      headlights,
      taillights,
      reverselights,
      turretShadow,
      turret,
      playerChevron,
      hpBg,
      hpFill,
      nameText,
    };

    this.spawnCounter++;
    this.tanks.push(tank);
    this.tankById.set(tank.id, tank);
    if (tank.isPlayer) this.playerTank = tank;
    this.syncTankVisuals(tank);
    return tank;
  }

  public getPlayerTank(): TankEntity | undefined {
    return this.playerTank ?? undefined;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) this.audio?.updateEngine(false, 0, 0);
  }

  public triggerPlayerSmoke(): void {
    const p = this.getPlayerTank();
    if (p) this.activateSmoke(p);
  }

  public triggerPlayerArtillery(): void {
    const p = this.getPlayerTank();
    if (p) this.activateArtillery(p);
  }

  public triggerQuickCommand(cmd: QuickCommandId): void {
    if (this.screenState !== 'playing') return;
    const now = performance.now();
    const cooldownMs = 2200;
    if (now - this.lastQuickCmdMs < cooldownMs) return;
    this.lastQuickCmdMs = now;
    this.lastAutoRadioMs = now;

    const meta = QUICK_COMMAND_MAP[cmd];
    if (!meta) return;

    const sender = this.playerTank?.label || this.playerNickname || '无畏车长';
    const isPriority = cmd === 'focus' || cmd === 'flank';
    this.audio?.playTacticalRadio(cmd, { isAlly: false });
    this.hud?.showRadioToast(sender, meta.callout, 'blue', isPriority, 2400);
    this.hud?.setRadioCooldown(cooldownMs);

    // Subtle in-world tactical ping ring so squad comms feel anchored on the battlefield
    if (this.playerTank && this.playerTank.alive) {
      const pingTint =
        cmd === 'focus'
          ? 0xff6b4a
          : cmd === 'backup'
            ? 0x46a8ff
            : cmd === 'flank'
              ? 0xf2a93b
              : 0x69d96b;
      const dist = cmd === 'focus' ? 140 : 0;
      const px = this.playerTank.x + Math.cos(this.playerTank.turretAngle) * dist;
      const py = this.playerTank.y + Math.sin(this.playerTank.turretAngle) * dist;
      this.spawnParticle(px, py, 'fx_hit_ring', 0, 0, 0.52, 0.7, 3.1, pingTint, {
        depth: 24,
        alphaStart: 0.9,
      });
    }
  }

  public handleResize(): void {
    if (!this.cameras?.main) return;
    const w = this.scale.width;
    const h = this.scale.height;
    // Responsive tactical zoom: slightly wider view in 8V8 so 16-tank clashes stay readable
    const modeZoomMult = this.screenState === 'playing' && this.config.mode === '8v8' ? 0.92 : 1.0;
    const zoom = Phaser.Math.Clamp(Math.min(w / 980, h / 600) * modeZoomMult, 0.58, 1.35);
    this.cameras.main.setZoom(zoom);
    this.weatherSystem?.handleResize();
    this.nightCombat?.handleResize();
  }

  private getActiveCaptureZone(): { x: number; y: number; radius: number; label: string } {
    if (this.config.battleType === 'blitz') {
      return BLITZ_ZONES[this.activeZoneIndex] ?? BLITZ_ZONES[0];
    }
    return { ...CAPTURE_ZONE, label: '中央据点' };
  }

  public update(_time: number, delta: number): void {
    if (this.paused) return;
    const dt = Math.min(0.05, delta / 1000);
    this.stepSimulation(dt);
  }

  public stepSimulation(dt: number): void {
    // Brief micro-hitstop (顿帧) on player-involved kills without breaking 8V8 flow
    if (this.hitstopCooldown > 0) {
      this.hitstopCooldown = Math.max(0, this.hitstopCooldown - dt);
    }
    let simDt = dt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      simDt = dt * 0.08;
    }

    this.weatherSystem?.update(simDt, this.screenState === 'playing');

    if (this.screenState === 'gameover') {
      this.updateStagedExplosions(dt);
      this.updateParticles(dt);
      this.updateDecals(dt);
      return;
    }

    if (this.screenState === 'title') {
      this.attractTime += simDt;
      // Dynamic cinematic camera framing: smoothly track live skirmish centroid with gentle orbital drift
      let sumX = 0;
      let sumY = 0;
      let cnt = 0;
      for (const t of this.tanks) {
        if (!t.alive) continue;
        sumX += t.x;
        sumY += t.y;
        cnt++;
      }
      const focusX = cnt > 0 ? sumX / cnt : CAPTURE_ZONE.x;
      const focusY = cnt > 0 ? sumY / cnt : CAPTURE_ZONE.y;
      const desiredX = Phaser.Math.Clamp(
        focusX * 0.55 + CAPTURE_ZONE.x * 0.45 + Math.cos(this.attractTime * 0.22) * 165,
        360,
        WORLD_WIDTH - 360,
      );
      const desiredY = Phaser.Math.Clamp(
        focusY * 0.55 + CAPTURE_ZONE.y * 0.45 + Math.sin(this.attractTime * 0.18) * 105,
        260,
        WORLD_HEIGHT - 260,
      );
      const camLerp = 1 - Math.exp(-1.6 * simDt);
      this.titleCamX = Phaser.Math.Linear(this.titleCamX, desiredX, camLerp);
      this.titleCamY = Phaser.Math.Linear(this.titleCamY, desiredY, camLerp);
      this.cameras.main.centerOn(this.titleCamX, this.titleCamY);
    }

    // Decay AI team smoke stagger cooldowns & active wreck avoidance markers
    this.teamAiSmokeCooldown.blue = Math.max(0, this.teamAiSmokeCooldown.blue - simDt);
    this.teamAiSmokeCooldown.red = Math.max(0, this.teamAiSmokeCooldown.red - simDt);
    for (let i = this.activeWrecks.length - 1; i >= 0; i--) {
      this.activeWrecks[i].life -= simDt;
      if (this.activeWrecks[i].life <= 0) {
        this.activeWrecks.splice(i, 1);
      }
    }

    // Update match timer, kill streak window & AI artillery cooldowns in playing mode
    if (this.screenState === 'playing') {
      this.matchElapsed += simDt;
      this.timeRemaining = Math.max(0, this.timeRemaining - simDt);
      this.teamAiArtilleryCooldown.blue = Math.max(0, this.teamAiArtilleryCooldown.blue - simDt);
      this.teamAiArtilleryCooldown.red = Math.max(0, this.teamAiArtilleryCooldown.red - simDt);
      if (this.playerKillStreakTimer > 0) {
        this.playerKillStreakTimer = Math.max(0, this.playerKillStreakTimer - dt);
        if (this.playerKillStreakTimer <= 0) {
          this.playerKillStreak = 0;
        }
      }
      if (this.timeRemaining <= 0) {
        this.finishMatch();
        return;
      }

      // Blitz mode: rotate active Hot Zone every 25 seconds
      if (this.config.battleType === 'blitz') {
        this.blitzRotateTimer -= simDt;
        if (this.blitzRotateTimer <= 0) {
          this.blitzRotateTimer = 25;
          this.activeZoneIndex = (this.activeZoneIndex + 1) % BLITZ_ZONES.length;
          this.zoneOwner = 'neutral';
          this.zoneProgress = 0;
          const nextZone = BLITZ_ZONES[this.activeZoneIndex];
          this.hud?.showBanner(`热区转移：${nextZone.label} 已激活（双倍积分）！`, 2400);
        }
      }
    }

    // Update smoke clouds & check which tanks are concealed
    this.updateSmokes(simDt);

    // Update Fog of War grid (10 Hz throttled internally; zero cost when disabled)
    if (this.screenState === 'playing' && this.fogOfWar?.isEnabled()) {
      const wxMods = this.weatherSystem?.getModifiers();
      const fogVisR = 640 * (wxMods?.aiVisionMult ?? 1.0);
      this.fogOfWar.update(simDt, this.tanks, this.smokes, fogVisR, (x1, y1, x2, y2) =>
        this.isBlockedBySolid(x1, y1, x2, y2),
      );
    }

    // Update symmetric Night Combat spotting (light cones + proximity + muzzle flash memory)
    if (this.screenState === 'playing' && this.nightCombat?.isEnabled()) {
      this.updateNightVisibility(simDt);
    }

    const meritRate = this.config.battleType === 'blitz' ? 2.3 : 1.4;

    // Update tanks
    for (const tank of this.tanks) {
      if (!tank.alive) {
        tank.respawnTimer -= simDt;
        if (tank.respawnTimer <= 0) {
          this.respawnTank(tank);
        }
        continue;
      }

      if (tank.reloadTimer > 0) tank.reloadTimer = Math.max(0, tank.reloadTimer - simDt);
      if (tank.smokeCooldown > 0) tank.smokeCooldown = Math.max(0, tank.smokeCooldown - simDt);
      if (tank.recoil > 0) {
        tank.recoil = Math.max(0, tank.recoil - (24 + tank.recoil * 5.8) * simDt);
      }
      if (tank.hullRecoil > 0) {
        tank.hullRecoil = Math.max(0, tank.hullRecoil - (12 + tank.hullRecoil * 8.2) * simDt);
      }
      if (tank.flashTimer > 0) {
        tank.flashTimer = Math.max(0, tank.flashTimer - dt);
        if (tank.flashTimer <= 0) {
          const { hullTint, turretTint } = this.getTankBaseTints(tank.team, tank.skin);
          tank.hull.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setTint(hullTint);
          tank.turret.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setTint(turretTint);
        }
      }

      // Passive merit trickle
      if (this.screenState === 'playing') {
        this.addMerit(tank, simDt * meritRate);
      }

      const prevHullAngle = tank.hullAngle;
      const prevTurretAngle = tank.turretAngle;
      const wantsFire =
        tank.isPlayer && this.screenState === 'playing'
          ? this.updatePlayerTank(tank, simDt)
          : this.updateAiTank(tank, simDt);

      this.moveAndCollideTank(tank, simDt);
      this.updateTankMotionVisuals(tank, simDt);
      this.updateTankDispersion(tank, simDt, prevHullAngle, prevTurretAngle);

      if (wantsFire) {
        this.tryFireCannon(tank);
      }

      this.syncTankVisuals(tank);
    }

    // Tank-vs-tank separation
    this.resolveTankPairCollisions();

    // Update shells, artillery, mode objectives, foliage fade/sway, staged explosions, decals, particles, floating damage popups
    this.updateShells(simDt);
    this.updateArtillery(simDt);
    this.updateCaptureZone(simDt);
    if (this.config.battleType === 'ctf' && this.screenState === 'playing') {
      this.updateCtfFlags(simDt);
    }
    this.updateFoliageCanopies();
    this.updateStagedExplosions(simDt);
    this.updateParticles(simDt);
    this.updateDecals(simDt);
    this.updateFloatingTexts(dt);

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    }

    // Camera follow player + aim look-ahead + directional recoil kick + quadratic damped shake
    if (this.screenState === 'playing') {
      const player = this.getPlayerTank();
      if (player) {
        const lookDist = player.alive ? 68 : 0;
        const targetX = player.x + Math.cos(player.turretAngle) * lookDist;
        const targetY = player.y + Math.sin(player.turretAngle) * lookDist;
        const cam = this.cameras.main;
        const curX = cam.scrollX + cam.width / 2;
        const curY = cam.scrollY + cam.height / 2;
        const followLerp = 1 - Math.exp(-7.2 * dt);
        let nx = Phaser.Math.Linear(curX, targetX, followLerp);
        let ny = Phaser.Math.Linear(curY, targetY, followLerp);

        // Decay directional camera recoil kick smoothly
        const kickDecay = Math.exp(-15 * dt);
        this.camKickX *= kickDecay;
        this.camKickY *= kickDecay;
        if (Math.abs(this.camKickX) < 0.08) this.camKickX = 0;
        if (Math.abs(this.camKickY) < 0.08) this.camKickY = 0;
        nx += this.camKickX;
        ny += this.camKickY;

        if (this.shakeTime > 0 && this.shakeSettingMult > 0.01) {
          this.shakeTime = Math.max(0, this.shakeTime - dt);
          const norm = this.shakeTime / Math.max(0.01, this.shakeMaxTime);
          const amp = this.shakeIntensity * norm * norm;
          nx += (Math.random() - 0.5) * amp * 2;
          ny += (Math.random() - 0.5) * amp * 2;
        }
        cam.centerOn(nx, ny);
        this.drawPlayerAimGuide(player);

        // Update dynamic diesel/turbine engine + track clatter audio
        const spec = TANK_SPECS[player.archetype];
        const speedRatio = player.alive
          ? Math.hypot(player.vx, player.vy) / Math.max(1, spec.moveSpeed)
          : 0;
        const isTurbine = player.archetype === 'm1a2';
        this.audio?.updateEngine(
          player.alive,
          speedRatio,
          player.inputThrottle,
          player.inputTurnRate,
          isTurbine,
          player.isReversing,
          player.isBraking,
        );
      }

      // Check score victory
      if (this.blueScore >= this.targetScore || this.redScore >= this.targetScore) {
        this.finishMatch();
        return;
      }

      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.05) {
        this.hudSyncAccum = 0;
        this.syncHudNow();
      }
    } else {
      this.aimGraphics.clear();
    }

    // Render Night Combat darkness overlay, raycasted headlights/searchlights, and additive glows
    if (this.nightCombat?.isEnabled()) {
      this.renderNightLighting(dt);
    }
  }

  private updateFoliageCanopies(): void {
    const player = this.getPlayerTank();
    const alive = Boolean(player && player.alive);
    const px = player ? player.x : 0;
    const py = player ? player.y : 0;
    const t = (this.time?.now ?? 0) * 0.001;
    const wind = this.weatherSystem?.getWindStrength() ?? 1.0;

    for (let i = 0; i < this.foliageProps.length; i++) {
      const f = this.foliageProps[i];
      let under = false;
      if (alive) {
        const dx = px - f.x;
        const dy = py - f.y;
        under = dx * dx + dy * dy < 76 * 76;
      }
      const targetAlpha = under ? 0.45 : 0.92;
      if (f.alpha !== targetAlpha) f.setAlpha(targetAlpha);

      // Gentle wind-driven canopy sway synced to active weather
      const baseRot = this.foliageBaseRot[i] ?? 0;
      f.setRotation(baseRot + Math.sin(t * (1.25 + wind * 0.55) + i * 1.37) * 0.032 * wind);
    }
  }

  private updateTankDispersion(
    tank: TankEntity,
    dt: number,
    prevHullAngle: number,
    prevTurretAngle: number,
  ): void {
    const spec = TANK_SPECS[tank.archetype];
    const wxMods = this.weatherSystem?.getModifiers();
    const speed = Math.hypot(tank.vx, tank.vy);
    const speedRatio = Math.min(1, speed / Math.max(1, spec.moveSpeed));
    const hullTurnRate =
      dt > 0.0001 ? Math.abs(normalizeAngle(tank.hullAngle - prevHullAngle)) / dt : 0;
    const turretSlewRate =
      dt > 0.0001 ? Math.abs(normalizeAngle(tank.turretAngle - prevTurretAngle)) / dt : 0;

    // Tight stationary sniping dispersion; slight, predictable bloom while driving or in sandstorms
    const baseDisp = 0.007 + (wxMods?.dispersionAdd ?? 0);
    const moveBloom = speedRatio * 0.048;
    const hullBloom = Math.min(0.018, (hullTurnRate / Math.max(0.5, spec.turnSpeed)) * 0.014);
    const slewBloom = Math.min(0.016, (turretSlewRate / Math.max(0.5, spec.turretTraverse)) * 0.012);

    const targetDisp = baseDisp + moveBloom + hullBloom + slewBloom;
    const isMoving = speedRatio > 0.08 || hullTurnRate > 0.25;
    const settleRate = tank.dispersion > targetDisp ? (isMoving ? 3.4 : 5.6) : 7.5;
    tank.dispersion = Phaser.Math.Linear(tank.dispersion, targetDisp, Math.min(1, dt * settleRate));
  }

  private updatePlayerTank(tank: TankEntity, dt: number): boolean {
    const spec = TANK_SPECS[tank.archetype];
    const wxMods = this.weatherSystem?.getModifiers();
    const blitzSpeedMult = this.config.battleType === 'blitz' ? 1.16 : 1.0;
    const effectiveSpeed = spec.moveSpeed * (wxMods?.speedMult ?? 1.0) * blitzSpeedMult;
    const traction = wxMods?.turnTraction ?? 1.0;

    let mx = 0;
    let my = 0;

    // Keyboard WASD / Arrow movement
    if (this.keys) {
      if (this.keys.a.isDown || this.keys.left.isDown) mx -= 1;
      if (this.keys.d.isDown || this.keys.right.isDown) mx += 1;
      if (this.keys.w.isDown || this.keys.up.isDown) my -= 1;
      if (this.keys.s.isDown || this.keys.down.isDown) my += 1;
    }

    // Touch left joystick overrides/blends
    const tState = this.touch?.state;
    if (tState && (Math.abs(tState.moveX) > 0.05 || Math.abs(tState.moveY) > 0.05)) {
      mx = tState.moveX;
      my = tState.moveY;
    }

    // Hardware gamepad support
    let gpAimActive = false;
    let gpAimAngle = tank.aimAngle;
    let gpFire = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[0];
    if (pad) {
      const lx = Math.abs(pad.axes[0] || 0) > 0.16 ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] || 0) > 0.16 ? pad.axes[1] : 0;
      if (lx !== 0 || ly !== 0) {
        mx = lx;
        my = ly;
      }
      const rx = pad.axes[2] || 0;
      const ry = pad.axes[3] || 0;
      if (Math.hypot(rx, ry) > 0.25) {
        gpAimActive = true;
        gpAimAngle = Math.atan2(ry, rx);
      }
      gpFire = Boolean(pad.buttons[7]?.pressed || pad.buttons[0]?.pressed);
      const smokePressed = Boolean(pad.buttons[4]?.pressed || pad.buttons[2]?.pressed);
      const artyPressed = Boolean(pad.buttons[5]?.pressed || pad.buttons[3]?.pressed);
      if (smokePressed && !this.prevGpSmoke) this.activateSmoke(tank);
      if (artyPressed && !this.prevGpArty) this.activateArtillery(tank);
      this.prevGpSmoke = smokePressed;
      this.prevGpArty = artyPressed;
    }

    const driving = spec.driving;
    const mag = Math.hypot(mx, my);

    if (this.drivingMode === 'classic') {
      // Classic tank driving: vertical axis = forward/reverse throttle, horizontal axis = hull rotation
      // Supports diagonal combined input, in-place neutral-turn pivoting, and 55% reverse speed while keeping hull heading
      let rawThrottle = -my;
      let rawSteer = mx;

      // Gentle diagonal boost for circular touch/gamepad sticks so 45-deg driving feels strong & responsive
      if (Math.abs(rawThrottle) > 0.12 && Math.abs(rawSteer) > 0.12) {
        rawThrottle = Phaser.Math.Clamp(rawThrottle * 1.16, -1, 1);
        rawSteer = Phaser.Math.Clamp(rawSteer * 1.16, -1, 1);
      } else {
        rawThrottle = Phaser.Math.Clamp(rawThrottle, -1, 1);
        rawSteer = Phaser.Math.Clamp(rawSteer, -1, 1);
      }

      const throttleInput = Math.abs(rawThrottle) > 0.05 ? rawThrottle : 0;
      const steerInput = Math.abs(rawSteer) > 0.05 ? rawSteer : 0;

      const cosH = Math.cos(tank.hullAngle);
      const sinH = Math.sin(tank.hullAngle);

      // Project current world velocity into hull local frame (forward + lateral)
      let curFwd = tank.vx * cosH + tank.vy * sinH;
      let curLat = tank.vx * -sinH + tank.vy * cosH;

      const maxFwd = effectiveSpeed;
      const maxRev = effectiveSpeed * driving.reverseRatio;
      const targetFwd = throttleInput > 0 ? throttleInput * maxFwd : throttleInput * maxRev;

      // Active braking when driver opposes current travel direction
      const opposingMotion = throttleInput !== 0 && throttleInput * curFwd < -0.05 && Math.abs(curFwd) > 10;
      const isHardBraking = opposingMotion;

      if (opposingMotion) {
        const brakeBlend = 1 - Math.exp(-driving.brakeRate * traction * dt);
        curFwd = Phaser.Math.Linear(curFwd, targetFwd, brakeBlend);
      } else if (throttleInput !== 0) {
        // Smooth heavy-tank launch curve: slightly gentler initial torque from standstill, strong pull mid-range
        const speedNorm = Math.min(1, Math.abs(curFwd) / Math.max(1, maxFwd));
        const launchFactor = 0.76 + 0.24 * speedNorm;
        const accelBlend = 1 - Math.exp(-driving.accelRate * launchFactor * traction * dt);
        curFwd = Phaser.Math.Linear(curFwd, targetFwd, accelBlend);
      } else {
        // Natural rolling inertia & tread coasting drag
        curFwd *= Math.exp(-driving.coastDrag * traction * dt);
        if (Math.abs(curFwd) < 2.2) curFwd = 0;
      }

      // Strong lateral track grip (allows slight rain/snow drift & cannon recoil absorption)
      curLat *= Math.exp(-9.6 * traction * dt);
      if (Math.abs(curLat) < 1.2) curLat = 0;

      // Weighty hull turning (supports smooth diagonal arcs & in-place pivot turns)
      const isPivoting = Math.abs(throttleInput) < 0.14 && Math.abs(curFwd) < maxFwd * 0.25;
      const maxTurnRate = spec.turnSpeed * (isPivoting ? driving.pivotTurnMult : 0.94);
      if (steerInput !== 0) {
        const desiredAngVel = steerInput * maxTurnRate;
        const turnBlend = 1 - Math.exp(-driving.turnAccel * traction * dt);
        tank.hullAngularVel = Phaser.Math.Linear(tank.hullAngularVel, desiredAngVel, turnBlend);
      } else {
        tank.hullAngularVel *= Math.exp(-driving.turnDamping * dt);
        if (Math.abs(tank.hullAngularVel) < 0.018) tank.hullAngularVel = 0;
      }
      tank.hullAngle = normalizeAngle(tank.hullAngle + tank.hullAngularVel * dt);

      // Reconstruct world velocity along updated hull orientation
      const nextCos = Math.cos(tank.hullAngle);
      const nextSin = Math.sin(tank.hullAngle);
      tank.vx = nextCos * curFwd - nextSin * curLat;
      tank.vy = nextSin * curFwd + nextCos * curLat;

      tank.forwardSpeed = curFwd;
      tank.isBraking = isHardBraking;
      tank.isReversing = curFwd < -6 || (throttleInput < -0.08 && curFwd <= 6);
      tank.driveGear =
        curFwd > 6 || (throttleInput > 0.08 && curFwd >= -4)
          ? 'forward'
          : tank.isReversing
            ? 'reverse'
            : 'neutral';
      tank.speedKmh = Math.round((Math.abs(curFwd) / Math.max(1, spec.moveSpeed)) * driving.maxKmh);
      tank.inputThrottle = Math.max(Math.abs(throttleInput), Math.abs(steerInput) * 0.42);
      tank.inputTurnRate = Math.min(1, Math.abs(tank.hullAngularVel) / Math.max(0.5, maxTurnRate));
    } else {
      // Free omnidirectional driving mode (retained with per-tank inertia, braking & weighty turning)
      let isHardBraking = false;
      if (mag > 0.05) {
        const clampedMag = Math.min(1, mag);
        const nx = mx / mag;
        const ny = my / mag;
        const targetHullAngle = Math.atan2(ny, nx);
        const angleDiff = normalizeAngle(targetHullAngle - tank.hullAngle);

        // Smooth weighty hull turning tailored per tank
        const maxTurnRate = spec.turnSpeed * (1.32 + (driving.pivotTurnMult - 1.0) * 0.5);
        const desiredAngVel =
          Math.sign(angleDiff) * Math.min(maxTurnRate, Math.abs(angleDiff) * 7.2);
        const turnBlend = 1 - Math.exp(-(driving.turnAccel * 1.35) * dt);
        tank.hullAngularVel = Phaser.Math.Linear(tank.hullAngularVel, desiredAngVel, turnBlend);
        tank.hullAngle = normalizeAngle(tank.hullAngle + tank.hullAngularVel * dt);

        // Responsive acceleration with weighty alignment grip & braking on sharp direction reversal
        const velDotInput = tank.vx * nx + tank.vy * ny;
        isHardBraking = velDotInput < -24;
        const align = 0.52 + 0.48 * Math.max(0, Math.cos(angleDiff));
        const targetVx = nx * effectiveSpeed * clampedMag * align;
        const targetVy = ny * effectiveSpeed * clampedMag * align;
        const rate = isHardBraking ? driving.brakeRate : driving.accelRate * 1.25;
        const accelBlend = 1 - Math.exp(-rate * traction * dt);
        tank.vx = Phaser.Math.Linear(tank.vx, targetVx, accelBlend);
        tank.vy = Phaser.Math.Linear(tank.vy, targetVy, accelBlend);

        tank.inputThrottle = clampedMag;
        tank.inputTurnRate = Math.min(1, Math.abs(tank.hullAngularVel) / Math.max(0.5, maxTurnRate));
      } else {
        // Weighty tread coasting & rotational inertia damping
        const coast = Math.exp(-(driving.coastDrag * 1.45) * traction * dt);
        tank.vx *= coast;
        tank.vy *= coast;
        if (tank.vx * tank.vx + tank.vy * tank.vy < 5) {
          tank.vx = 0;
          tank.vy = 0;
        }
        tank.hullAngularVel *= Math.exp(-(driving.turnDamping * 1.25) * dt);
        if (Math.abs(tank.hullAngularVel) < 0.02) tank.hullAngularVel = 0;
        tank.hullAngle = normalizeAngle(tank.hullAngle + tank.hullAngularVel * dt);

        tank.inputThrottle = 0;
        tank.inputTurnRate = Math.min(1, Math.abs(tank.hullAngularVel) / Math.max(0.5, spec.turnSpeed));
      }

      const cosH = Math.cos(tank.hullAngle);
      const sinH = Math.sin(tank.hullAngle);
      const curFwd = tank.vx * cosH + tank.vy * sinH;
      const planarSpeed = Math.hypot(tank.vx, tank.vy);
      tank.forwardSpeed = curFwd;
      tank.isBraking = isHardBraking;
      tank.isReversing = curFwd < -10 && mag <= 0.05;
      tank.driveGear =
        planarSpeed > 6 ? (curFwd < -10 ? 'reverse' : 'forward') : 'neutral';
      tank.speedKmh = Math.round((planarSpeed / Math.max(1, spec.moveSpeed)) * driving.maxKmh);
    }

    // Stabilized world-space turret aiming: hull movement/rotation NEVER drags turret off target
    let wantsFire = false;
    if (tState && tState.aimActive) {
      tank.aimAngle = tState.aimAngle;
      wantsFire = Boolean(this.keys?.space.isDown) || gpFire;
    } else if (gpAimActive) {
      tank.aimAngle = gpAimAngle;
      wantsFire = gpFire;
    } else if (!this.touch?.isCoarsePointer()) {
      if (this.hasMouseAim) {
        const pointer = this.input.activePointer;
        const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const dx = wp.x - tank.x;
        const dy = wp.y - tank.y;
        // Ignore deadzone right on top of tank center so driving past cursor doesn't flip turret
        if (dx * dx + dy * dy > 16 * 16) {
          tank.aimAngle = Math.atan2(dy, dx);
        }
      }
      wantsFire = this.mouseDown || Boolean(this.keys?.space.isDown) || gpFire;
    } else {
      // Coarse pointer with aim stick released: keep turret gyro-stabilized at current aimAngle!
      wantsFire = Boolean(this.keys?.space.isDown) || gpFire;
    }

    // Smooth, responsive gyro-stabilized turret slew (fast tracking far, silky settle near target)
    const turretDiff = normalizeAngle(tank.aimAngle - tank.turretAngle);
    const maxTurretRate = spec.turretTraverse * 2.35;
    const desiredTurretVel =
      Math.sign(turretDiff) * Math.min(maxTurretRate, Math.abs(turretDiff) * 14.5);
    const turretBlend = 1 - Math.exp(-24.0 * dt);
    tank.turretAngularVel = Phaser.Math.Linear(tank.turretAngularVel, desiredTurretVel, turretBlend);
    if (Math.abs(turretDiff) < 0.008 && Math.abs(tank.turretAngularVel) < 0.15) {
      tank.turretAngle = tank.aimAngle;
      tank.turretAngularVel = 0;
    } else {
      tank.turretAngle = normalizeAngle(tank.turretAngle + tank.turretAngularVel * dt);
    }

    if (this.touch?.consumeFirePulse()) {
      wantsFire = true;
    }

    return wantsFire;
  }

  private isEnemyVisibleToTeam(team: TeamId, observer: TankEntity, enemy: TankEntity, visionRangeSq: number): boolean {
    if (!enemy.alive || enemy.team === team) return false;
    const dx = enemy.x - observer.x;
    const dy = enemy.y - observer.y;
    const distSq = dx * dx + dy * dy;
    // Smoke conceals enemies beyond close proximity
    if (enemy.inSmoke && distSq > 135 * 135) return false;
    // Night Combat: strictly enforce identical team visibility rules (no cheating in darkness!)
    if (this.screenState === 'playing' && this.nightCombat?.isEnabled()) {
      const spotted = team === 'blue' ? enemy.spottedByBlueTimer > 0 : enemy.spottedByRedTimer > 0;
      if (!spotted) return false;
    }
    // Fog of War: strictly enforce identical team visibility rules as player (zero wallhacks!)
    if (this.screenState === 'playing' && this.fogOfWar?.isEnabled()) {
      return this.fogOfWar.isVisibleToTeam(team, enemy.x, enemy.y);
    }
    return distSq <= visionRangeSq * 1.6;
  }

  private updateAiTank(tank: TankEntity, dt: number): boolean {
    const spec = TANK_SPECS[tank.archetype];
    const diffProfile = AI_DIFFICULTY_PROFILES[this.config.aiDifficulty] ?? AI_DIFFICULTY_PROFILES.normal;
    const wxMods = this.weatherSystem?.getModifiers();
    const visionRange = 640 * (wxMods?.aiVisionMult ?? 1.0);
    const visionRangeSq = visionRange * visionRange;
    const blitzSpeedMult = this.config.battleType === 'blitz' ? 1.15 : 1.0;

    tank.aiThinkTimer -= dt;
    tank.aiSenseTimer -= dt;
    tank.aiPathTimer -= dt;
    if (tank.aiAvoidLockTimer > 0) tank.aiAvoidLockTimer = Math.max(0, tank.aiAvoidLockTimer - dt);
    if (tank.aiLastKnownTimer > 0) tank.aiLastKnownTimer = Math.max(0, tank.aiLastKnownTimer - dt);
    if (tank.aiUnstuckTimer > 0) {
      tank.aiUnstuckTimer = Math.max(0, tank.aiUnstuckTimer - dt);
    }

    // Staggered difficulty-tuned AI sensing, target scoring, A* pathing, separation & obstacle steering
    if (tank.aiSenseTimer <= 0) {
      tank.aiSenseTimer = diffProfile.senseInterval + Math.random() * 0.02;
      this.runAiTacticalTick(tank, visionRange, visionRangeSq);
    }

    // Advance A* path waypoints smoothly as tank reaches each node
    let navTargetX = tank.aiWaypointX;
    let navTargetY = tank.aiWaypointY;
    while (tank.aiPath.length > 0) {
      const node = tank.aiPath[0];
      const ndx = node.x - tank.x;
      const ndy = node.y - tank.y;
      if (ndx * ndx + ndy * ndy < 46 * 46) {
        tank.aiPath.shift();
      } else {
        navTargetX = node.x;
        navTargetY = node.y;
        break;
      }
    }

    // Smooth 60 Hz hull steering & velocity interpolation using cached steering vector
    const wx = navTargetX - tank.x;
    const wy = navTargetY - tank.y;
    const wDistSq = wx * wx + wy * wy;
    const steerMagSq = tank.aiSteerX * tank.aiSteerX + tank.aiSteerY * tank.aiSteerY;
    const maxSpeed = spec.moveSpeed * diffProfile.speedMult * (wxMods?.speedMult ?? 1.0) * blitzSpeedMult;

    if (tank.aiUnstuckTimer > 0) {
      // Multi-stage unstuck: reverse & arc cleanly without spinning in place
      const pivotDir = tank.aiAvoidSide;
      const turnRate = tank.aiStuckStage >= 2 ? spec.turnSpeed * 1.25 : spec.turnSpeed * 0.9;
      tank.hullAngle = normalizeAngle(tank.hullAngle + pivotDir * turnRate * dt);
      const revSign = tank.aiStuckStage >= 2 ? -0.72 : -0.58;
      const revVx = Math.cos(tank.hullAngle) * maxSpeed * revSign;
      const revVy = Math.sin(tank.hullAngle) * maxSpeed * revSign;
      const blend = 1 - Math.exp(-8.5 * dt);
      tank.vx = Phaser.Math.Linear(tank.vx, revVx, blend);
      tank.vy = Phaser.Math.Linear(tank.vy, revVy, blend);
    } else if (wDistSq > 28 * 28 || steerMagSq > 0.14) {
      const targetAngle =
        steerMagSq > 0.002 ? Math.atan2(tank.aiSteerY, tank.aiSteerX) : Math.atan2(wy, wx);
      const prevHull = tank.hullAngle;
      tank.hullAngle = approachAngle(tank.hullAngle, targetAngle, spec.turnSpeed * dt * 1.18);
      const turnDiff = Math.abs(normalizeAngle(targetAngle - tank.hullAngle));
      tank.hullAngularVel = dt > 0.0001 ? normalizeAngle(tank.hullAngle - prevHull) / dt : 0;

      // Reduce forward speed smoothly while making sharp turns around obstacles
      const alignMult = 0.38 + 0.62 * Math.max(0, Math.cos(turnDiff));
      const desiredVx = Math.cos(tank.hullAngle) * maxSpeed * alignMult;
      const desiredVy = Math.sin(tank.hullAngle) * maxSpeed * alignMult;
      const blend = 1 - Math.exp(-7.5 * dt);
      tank.vx = Phaser.Math.Linear(tank.vx, desiredVx, blend);
      tank.vy = Phaser.Math.Linear(tank.vy, desiredVy, blend);
    } else {
      const brake = Math.exp(-7.5 * dt);
      tank.vx *= brake;
      tank.vy *= brake;
      tank.hullAngularVel *= brake;
    }

    // Smooth 60 Hz turret tracking toward spotted visible target (strictly no wallhacks)
    let wantsFire = false;
    const target = tank.aiTargetId ? this.tankById.get(tank.aiTargetId) : undefined;
    const nightOn = this.nightCombat?.isEnabled() ?? false;
    let trackingTarget = false;
    if (
      target &&
      target.alive &&
      target.team !== tank.team &&
      this.isEnemyVisibleToTeam(tank.team, tank, target, visionRangeSq)
    ) {
      const dx = target.x - tank.x;
      const dy = target.y - tank.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < visionRangeSq) {
        trackingTarget = true;
        const dist = Math.sqrt(distSq);
        const leadT = dist / spec.shellSpeed;
        const aimX = target.x + target.vx * leadT * diffProfile.leadFactor;
        const aimY = target.y + target.vy * leadT * diffProfile.leadFactor;
        const jitter = Math.sin((this.time?.now ?? 0) * 0.004 + tank.bobPhase) * diffProfile.aimErrorRad;
        const targetAim = Math.atan2(aimY - tank.y, aimX - tank.x) + jitter;
        tank.aimAngle = targetAim;
        tank.turretAngle = approachAngle(
          tank.turretAngle,
          targetAim,
          spec.turretTraverse * dt * diffProfile.turretSpeedMult,
        );

        const aimDiff = Math.abs(normalizeAngle(targetAim - tank.turretAngle));
        if (aimDiff < diffProfile.fireAngleTol && tank.aiHasLos) {
          wantsFire = true;
        }
      }
    }

    if (!trackingTarget) {
      if (nightOn) {
        // Naturally sweep turret searchlight left/right while patrolling or hunting last-known position
        const sweepSpeed = tank.aiPersonality === 'aggressive' ? 1.25 : 0.96;
        tank.aiSearchSweepPhase += dt * sweepSpeed;
        const hasLastKnown = tank.aiLastKnownTimer > 0;
        const baseAngle = hasLastKnown
          ? Math.atan2(tank.aiLastKnownY - tank.y, tank.aiLastKnownX - tank.x)
          : tank.hullAngle;
        const sweepAmp = hasLastKnown ? 0.56 : 0.88;
        const desiredSweep = normalizeAngle(baseAngle + Math.sin(tank.aiSearchSweepPhase) * sweepAmp);
        tank.aimAngle = desiredSweep;
        tank.turretAngle = approachAngle(
          tank.turretAngle,
          desiredSweep,
          spec.turretTraverse * dt * 0.62,
        );
      } else {
        tank.aimAngle = tank.hullAngle;
        tank.turretAngle = approachAngle(tank.turretAngle, tank.hullAngle, spec.turretTraverse * dt * 0.6);
      }
    }

    return wantsFire;
  }

  private runAiTacticalTick(tank: TankEntity, visionRange: number, visionRangeSq: number): void {
    const diffProfile = AI_DIFFICULTY_PROFILES[this.config.aiDifficulty] ?? AI_DIFFICULTY_PROFILES.normal;
    const pers = AI_PERSONALITY_PROFILES[tank.aiPersonality] ?? AI_PERSONALITY_PROFILES.steady;

    // 1. Score ONLY fairly visible enemies (strictly obeys Fog of War & smoke rules)
    let bestEnemy: TankEntity | null = null;
    let bestScore = Infinity;
    let bestDistSq = Infinity;
    let bestHasLos = false;

    for (const other of this.tanks) {
      if (!this.isEnemyVisibleToTeam(tank.team, tank, other, visionRangeSq)) continue;
      const dx = other.x - tank.x;
      const dy = other.y - tank.y;
      const distSq = dx * dx + dy * dy;

      const dist = Math.sqrt(distSq);
      let score = dist;

      // Prefer enemies we can actually shoot cleanly right now
      const inRange = distSq < visionRangeSq;
      const hasLos = inRange ? !this.isBlockedBySolid(tank.x, tank.y, other.x, other.y) : false;
      if (inRange && !hasLos) {
        score += 220;
      }

      // Bonus for finishing low-HP threats (scaled by personality)
      const hpRatio = other.hp / other.maxHp;
      if (hpRatio < 0.42) {
        score -= pers.lowHpTargetBonus;
      }

      // Support personality prioritizes enemies threatening nearby teammates
      if (tank.aiPersonality === 'support') {
        for (const ally of this.tanks) {
          if (ally !== tank && ally.alive && ally.team === tank.team && ally.hp / ally.maxHp < 0.65) {
            const adSq = (ally.x - other.x) ** 2 + (ally.y - other.y) ** 2;
            if (adSq < 360 * 360) {
              score -= 110;
              break;
            }
          }
        }
      }

      // Soft penalty if multiple allies are already focused on this same enemy -> spread fire
      let alliesTargeting = 0;
      for (const ally of this.tanks) {
        if (ally !== tank && ally.alive && ally.team === tank.team && ally.aiTargetId === other.id) {
          alliesTargeting++;
        }
      }
      score += alliesTargeting * (tank.aiPersonality === 'support' ? 55 : 115);

      // Stickiness to current target to prevent jittery turret snapping
      if (tank.aiTargetId === other.id) {
        score -= 55;
      }

      if (score < bestScore) {
        bestScore = score;
        bestEnemy = other;
        bestDistSq = distSq;
        bestHasLos = hasLos;
      }
    }

    tank.aiTargetId = bestEnemy ? bestEnemy.id : null;
    tank.aiHasLos = bestHasLos;
    if (bestEnemy) {
      tank.aiLastKnownX = bestEnemy.x;
      tank.aiLastKnownY = bestEnemy.y;
      tank.aiLastKnownTimer = 5.5;
    }

    // 2. High-level tactical waypoint & ability decisions
    if (tank.aiThinkTimer <= 0) {
      tank.aiThinkTimer = diffProfile.thinkInterval + Math.random() * 0.32;
      if (Math.random() < 0.24) tank.aiStrafeDir *= -1;

      const battleType = this.screenState === 'playing' ? this.config.battleType : 'domination';
      const bestDist = bestEnemy ? Math.sqrt(bestDistSq) : Infinity;

      if (battleType === 'ctf') {
        const enemyTeam: TeamId = tank.team === 'blue' ? 'red' : 'blue';
        const enemyFlag = this.ctfFlags[enemyTeam];
        const ownFlag = this.ctfFlags[tank.team];
        const ownBase = CTF_BASES[tank.team];
        const laneOffsetY = tank.aiLaneBias * 155;

        if (enemyFlag.carrierId === tank.id) {
          // Flag carrier sprints straight home via A*
          tank.aiWaypointX = ownBase.x;
          tank.aiWaypointY = Phaser.Math.Clamp(ownBase.y + laneOffsetY * 0.28, 120, WORLD_HEIGHT - 120);
        } else if (
          tank.aiPersonality === 'support' &&
          enemyFlag.carrierId &&
          enemyFlag.carrierId !== tank.id
        ) {
          // Support escorts allied flag carrier!
          const carrier = this.tankById.get(enemyFlag.carrierId);
          if (carrier && carrier.alive) {
            tank.aiWaypointX = Phaser.Math.Clamp(carrier.x + (tank.team === 'blue' ? -90 : 90), 120, WORLD_WIDTH - 120);
            tank.aiWaypointY = Phaser.Math.Clamp(carrier.y + laneOffsetY * 0.4, 120, WORLD_HEIGHT - 120);
          }
        } else if (!ownFlag.atBase && ownFlag.carrierId && (tank.aiPersonality !== 'aggressive' || Math.random() < 0.55)) {
          tank.aiWaypointX = ownFlag.x;
          tank.aiWaypointY = ownFlag.y;
        } else if (!ownFlag.atBase && !ownFlag.carrierId && Math.hypot(ownFlag.x - tank.x, ownFlag.y - tank.y) < 480) {
          tank.aiWaypointX = ownFlag.x;
          tank.aiWaypointY = ownFlag.y;
        } else if (!enemyFlag.carrierId && (tank.aiPersonality === 'aggressive' || Math.random() < 0.65)) {
          tank.aiWaypointX = Phaser.Math.Clamp(enemyFlag.x + (Math.random() - 0.5) * 90, 120, WORLD_WIDTH - 120);
          tank.aiWaypointY = Phaser.Math.Clamp(enemyFlag.y + laneOffsetY * 0.45, 120, WORLD_HEIGHT - 120);
        } else if (bestEnemy) {
          this.setCombatFlankWaypoint(tank, bestEnemy, bestDist, 175, pers.rangeMult);
        }
      } else if (battleType === 'tdm') {
        if (bestEnemy) {
          this.setCombatFlankWaypoint(tank, bestEnemy, bestDist, 200, pers.rangeMult);
        } else if (tank.aiLastKnownTimer > 0) {
          // Scout toward last-known spotted enemy position
          tank.aiWaypointX = Phaser.Math.Clamp(tank.aiLastKnownX + tank.aiLaneBias * 110, 130, WORLD_WIDTH - 130);
          tank.aiWaypointY = Phaser.Math.Clamp(tank.aiLastKnownY + (Math.random() - 0.5) * 120, 130, WORLD_HEIGHT - 130);
        } else if (tank.aiPersonality === 'support') {
          // Support regroups near nearest healthy ally
          const ally = this.findBestSupportAlly(tank);
          if (ally) {
            tank.aiWaypointX = Phaser.Math.Clamp(ally.x + (tank.team === 'blue' ? -95 : 95), 130, WORLD_WIDTH - 130);
            tank.aiWaypointY = Phaser.Math.Clamp(ally.y + tank.aiLaneBias * 95, 130, WORLD_HEIGHT - 130);
          }
        } else {
          // Patrol across mid-map lanes
          const pushX = tank.aiPersonality === 'aggressive' ? (tank.team === 'blue' ? 220 : -220) : 0;
          tank.aiWaypointX = Phaser.Math.Clamp(WORLD_WIDTH / 2 + pushX + (Math.random() - 0.5) * 420, 150, WORLD_WIDTH - 150);
          tank.aiWaypointY = Phaser.Math.Clamp(
            WORLD_HEIGHT / 2 + tank.aiLaneBias * 270 + (Math.random() - 0.5) * 140,
            130,
            WORLD_HEIGHT - 130,
          );
        }
      } else {
        // Domination & Blitz: role-coordinated zone capture + overwatch + anti-clumping
        const activeZone = this.getActiveCaptureZone();
        const zoneRadSq = (activeZone.radius + 25) * (activeZone.radius + 25);
        let alliesInZone = 0;
        for (const ally of this.tanks) {
          if (ally === tank || !ally.alive || ally.team !== tank.team) continue;
          const adx = ally.x - activeZone.x;
          const ady = ally.y - activeZone.y;
          if (adx * adx + ady * ady <= zoneRadSq) {
            alliesInZone++;
          }
        }

        const sideSign = tank.team === 'blue' ? -1 : 1;
        const maxCappers = tank.aiPersonality === 'aggressive' ? 3 : 2;
        const needsCapper = this.zoneOwner !== tank.team && (alliesInZone < maxCappers || tank.aiLaneBias === 0);

        if (needsCapper) {
          const arcAngle =
            (sideSign < 0 ? Math.PI : 0) + tank.aiLaneBias * 0.95 + (Math.random() - 0.5) * 0.4;
          const arcR = activeZone.radius * (0.45 + Math.random() * 0.35);
          tank.aiWaypointX = Phaser.Math.Clamp(activeZone.x + Math.cos(arcAngle) * arcR, 120, WORLD_WIDTH - 120);
          tank.aiWaypointY = Phaser.Math.Clamp(activeZone.y + Math.sin(arcAngle) * arcR, 120, WORLD_HEIGHT - 120);
        } else if (bestEnemy && bestDist < 540) {
          this.setCombatFlankWaypoint(tank, bestEnemy, bestDist, 185, pers.rangeMult);
        } else if (tank.aiPersonality === 'support') {
          const ally = this.findBestSupportAlly(tank);
          if (ally) {
            tank.aiWaypointX = Phaser.Math.Clamp(ally.x + sideSign * 105, 130, WORLD_WIDTH - 130);
            tank.aiWaypointY = Phaser.Math.Clamp(ally.y + tank.aiLaneBias * 85, 130, WORLD_HEIGHT - 130);
          }
        } else {
          const flankAngle =
            (sideSign < 0 ? Math.PI : 0) +
            tank.aiLaneBias * 1.15 * pers.flankSpread +
            (Math.random() - 0.5) * 0.32;
          const overwatchR = activeZone.radius + (tank.aiPersonality === 'aggressive' ? 85 : 135) + Math.random() * 75;
          tank.aiWaypointX = Phaser.Math.Clamp(
            activeZone.x + Math.cos(flankAngle) * overwatchR,
            130,
            WORLD_WIDTH - 130,
          );
          tank.aiWaypointY = Phaser.Math.Clamp(
            activeZone.y + Math.sin(flankAngle) * overwatchR + tank.aiLaneBias * 85,
            130,
            WORLD_HEIGHT - 130,
          );
        }
      }

      // Recompute A* obstacle-avoiding path when waypoint changes or path timer elapses
      if (tank.aiPathTimer <= 0 || tank.aiPath.length === 0) {
        tank.aiPathTimer = 0.85 + Math.random() * 0.35;
        const distToWp = Math.hypot(tank.aiWaypointX - tank.x, tank.aiWaypointY - tank.y);
        if (distToWp > 110 && this.isBlockedBySolid(tank.x, tank.y, tank.aiWaypointX, tank.aiWaypointY)) {
          tank.aiPath = this.navGrid.findPath(tank.x, tank.y, tank.aiWaypointX, tank.aiWaypointY);
        } else {
          tank.aiPath = [];
        }
      }

      // AI Smoke: coordinated & anti-stacking
      if (
        tank.hp / tank.maxHp < diffProfile.smokeHpThreshold &&
        tank.smokeCooldown <= 0 &&
        !tank.inSmoke &&
        this.teamAiSmokeCooldown[tank.team] <= 0 &&
        bestEnemy &&
        bestDistSq < 480 * 480
      ) {
        let smokeNearby = false;
        for (const sm of this.smokes) {
          const sdx = sm.x - tank.x;
          const sdy = sm.y - tank.y;
          if (sdx * sdx + sdy * sdy < 190 * 190) {
            smokeNearby = true;
            break;
          }
        }
        if (!smokeNearby) {
          this.teamAiSmokeCooldown[tank.team] = AI_SMOKE_TEAM_COOLDOWN;
          this.activateSmoke(tank);
        }
      }

      // AI Artillery: only targets fairly spotted enemies (no fog/smoke cheating!)
      if (
        this.screenState === 'playing' &&
        tank.merit >= 100 &&
        bestEnemy &&
        tank.artilleryUsed < 1 &&
        this.teamAiArtilleryUsed[tank.team] < MAX_AI_ARTILLERY_PER_TEAM &&
        this.teamAiArtilleryCooldown[tank.team] <= 0 &&
        !this.arties.some((a) => a.team === tank.team) &&
        Math.random() <= diffProfile.useArtilleryChance
      ) {
        const artyTarget = this.pickAiArtilleryTarget(tank.team, tank, bestEnemy, visionRangeSq);
        if (artyTarget) {
          this.activateArtillery(tank, artyTarget.x, artyTarget.y);
        }
      }
    }

    // 3. Multi-stage stuck detection (eliminates wall-sticking & spinning in place)
    tank.aiStuckTimer += diffProfile.senseInterval;
    if (tank.aiStuckTimer >= 0.8) {
      tank.aiStuckTimer = 0;
      const movedSq =
        (tank.x - tank.aiLastCheckX) * (tank.x - tank.aiLastCheckX) +
        (tank.y - tank.aiLastCheckY) * (tank.y - tank.aiLastCheckY);
      const wpDistSq =
        (tank.aiWaypointX - tank.x) * (tank.aiWaypointX - tank.x) +
        (tank.aiWaypointY - tank.y) * (tank.aiWaypointY - tank.y);
      tank.aiLastCheckX = tank.x;
      tank.aiLastCheckY = tank.y;

      if (wpDistSq > 48 * 48 && movedSq < 18 * 18) {
        tank.aiStuckStage = Math.min(3, tank.aiStuckStage + 1);
        tank.aiAvoidSide *= -1;
        tank.aiAvoidLockTimer = 1.1;
        tank.aiUnstuckTimer = tank.aiStuckStage >= 2 ? 0.56 : 0.38;

        // Re-route cleanly to nearest open nav cell + fresh A* path
        const openCell = this.navGrid.findNearestOpenCell(
          tank.x + Math.cos(tank.hullAngle + (Math.PI / 2) * tank.aiAvoidSide) * 160,
          tank.y + Math.sin(tank.hullAngle + (Math.PI / 2) * tank.aiAvoidSide) * 160,
        );
        const escapeX = (openCell.col + 0.5) * AiNavGrid.CELL;
        const escapeY = (openCell.row + 0.5) * AiNavGrid.CELL;
        tank.aiPath = [{ x: escapeX, y: escapeY }, ...this.navGrid.findPath(escapeX, escapeY, tank.aiWaypointX, tank.aiWaypointY)];
      } else if (movedSq > 36 * 36) {
        tank.aiStuckStage = 0;
      }
    }

    // 4. Compute combined steering vector: A* node + anti-clustering separation + obstacle/wreck feelers
    const activeTarget = tank.aiPath.length > 0 ? tank.aiPath[0] : { x: tank.aiWaypointX, y: tank.aiWaypointY };
    let steerX = 0;
    let steerY = 0;
    const gdx = activeTarget.x - tank.x;
    const gdy = activeTarget.y - tank.y;
    const gDist = Math.hypot(gdx, gdy);
    if (gDist > 20) {
      steerX += gdx / gDist;
      steerY += gdy / gDist;
    }

    // Smooth separation from nearby teammates & enemies (stronger ally anti-clumping)
    for (const other of this.tanks) {
      if (other === tank || !other.alive) continue;
      const dx = tank.x - other.x;
      const dy = tank.y - other.y;
      const distSq = dx * dx + dy * dy;
      const isAlly = other.team === tank.team;
      const sepRadius = isAlly ? 142 : 98;
      if (distSq < sepRadius * sepRadius && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        const norm = (sepRadius - dist) / sepRadius;
        const weight = isAlly ? norm * norm * 2.8 : norm * norm * 1.45;
        steerX += (dx / dist) * weight;
        steerY += (dy / dist) * weight;
      }
    }

    // Smooth separation from active tank wrecks
    for (const wreck of this.activeWrecks) {
      const dx = tank.x - wreck.x;
      const dy = tank.y - wreck.y;
      const distSq = dx * dx + dy * dy;
      const avoidR = wreck.radius + 54;
      if (distSq < avoidR * avoidR && distSq > 0.01) {
        const dist = Math.sqrt(distSq);
        const norm = (avoidR - dist) / avoidR;
        const weight = norm * norm * 1.9;
        steerX += (dx / dist) * weight;
        steerY += (dy / dist) * weight;
      }
    }

    // Soft map-edge repulsion
    const edgeMargin = 92;
    if (tank.x < edgeMargin) steerX += ((edgeMargin - tank.x) / edgeMargin) * 1.9;
    else if (tank.x > WORLD_WIDTH - edgeMargin) {
      steerX -= ((tank.x - (WORLD_WIDTH - edgeMargin)) / edgeMargin) * 1.9;
    }
    if (tank.y < edgeMargin) steerY += ((edgeMargin - tank.y) / edgeMargin) * 1.9;
    else if (tank.y > WORLD_HEIGHT - edgeMargin) {
      steerY -= ((tank.y - (WORLD_HEIGHT - edgeMargin)) / edgeMargin) * 1.9;
    }

    // Multi-feeler obstacle & intact-wall lookahead steering with avoid-side hysteresis
    const baseLen = Math.hypot(steerX, steerY);
    if (baseLen > 0.05) {
      const heading = Math.atan2(steerY, steerX);
      const spec = TANK_SPECS[tank.archetype];
      const pad = spec.bodyRadius + 8;

      const fwdBlockedNear = this.isPointBlockedForAi(
        tank.x + Math.cos(heading) * 52,
        tank.y + Math.sin(heading) * 52,
        pad,
      );
      const fwdBlockedFar =
        fwdBlockedNear ||
        this.isPointBlockedForAi(
          tank.x + Math.cos(heading) * 92,
          tank.y + Math.sin(heading) * 92,
          pad,
        );

      const leftA = heading - 0.62;
      const rightA = heading + 0.62;
      const leftBlocked = this.isPointBlockedForAi(
        tank.x + Math.cos(leftA) * 76,
        tank.y + Math.sin(leftA) * 76,
        pad,
      );
      const rightBlocked = this.isPointBlockedForAi(
        tank.x + Math.cos(rightA) * 76,
        tank.y + Math.sin(rightA) * 76,
        pad,
      );

      if (fwdBlockedFar) {
        let turnSide = tank.aiAvoidSide;
        // Hysteresis: only flip avoid side if lock timer expired
        if (tank.aiAvoidLockTimer <= 0) {
          if (leftBlocked && !rightBlocked) {
            turnSide = 1;
            tank.aiAvoidSide = 1;
            tank.aiAvoidLockTimer = 0.65;
          } else if (rightBlocked && !leftBlocked) {
            turnSide = -1;
            tank.aiAvoidSide = -1;
            tank.aiAvoidLockTimer = 0.65;
          }
        }
        const avoidAngle = heading + turnSide * (fwdBlockedNear ? 1.45 : 1.02);
        const avoidWeight = fwdBlockedNear ? 2.45 : 1.55;
        steerX += Math.cos(avoidAngle) * avoidWeight;
        steerY += Math.sin(avoidAngle) * avoidWeight;
      } else if (leftBlocked && !rightBlocked) {
        const nudgeA = heading + 0.85;
        steerX += Math.cos(nudgeA) * 0.85;
        steerY += Math.sin(nudgeA) * 0.85;
      } else if (rightBlocked && !leftBlocked) {
        const nudgeA = heading - 0.85;
        steerX += Math.cos(nudgeA) * 0.85;
        steerY += Math.sin(nudgeA) * 0.85;
      }
    }

    const finalLen = Math.hypot(steerX, steerY);
    if (finalLen > 0.05) {
      tank.aiSteerX = steerX / finalLen;
      tank.aiSteerY = steerY / finalLen;
    } else {
      tank.aiSteerX = 0;
      tank.aiSteerY = 0;
    }
  }

  private findBestSupportAlly(tank: TankEntity): TankEntity | null {
    let best: TankEntity | null = null;
    let bestScore = Infinity;
    for (const ally of this.tanks) {
      if (ally === tank || !ally.alive || ally.team !== tank.team) continue;
      let sc = Math.hypot(ally.x - tank.x, ally.y - tank.y);
      if (ally.isPlayer) sc -= 180; // support teammates love backing up the human commander!
      if (sc < bestScore) {
        bestScore = sc;
        best = ally;
      }
    }
    return best;
  }

  private setCombatFlankWaypoint(
    tank: TankEntity,
    enemy: TankEntity,
    dist: number,
    radialStep: number,
    rangeMult = 1.0,
  ): void {
    const angleToEnemy = Math.atan2(enemy.y - tank.y, enemy.x - tank.x);
    const baseDist =
      tank.archetype === 'leopard2a6'
        ? 395
        : tank.archetype === 'ztz99a' || tank.archetype === 't90m'
          ? 250
          : tank.archetype === 'challenger2'
            ? 315
            : 295;
    const desiredDist = baseDist * rangeMult;
    const strafeDir = tank.aiLaneBias !== 0 ? tank.aiLaneBias : tank.aiStrafeDir;
    const strafe = angleToEnemy + (Math.PI / 2) * strafeDir;
    const radial = dist > desiredDist + 45 ? 1 : dist < desiredDist - 55 ? -0.75 : 0;
    tank.aiWaypointX = Phaser.Math.Clamp(
      tank.x + Math.cos(angleToEnemy) * radial * radialStep + Math.cos(strafe) * 155,
      120,
      WORLD_WIDTH - 120,
    );
    tank.aiWaypointY = Phaser.Math.Clamp(
      tank.y + Math.sin(angleToEnemy) * radial * radialStep + Math.sin(strafe) * 155,
      120,
      WORLD_HEIGHT - 120,
    );
  }

  private pickAiArtilleryTarget(
    team: TeamId,
    observer: TankEntity,
    fallback: TankEntity,
    visionRangeSq: number,
  ): { x: number; y: number } | null {
    let bestCandidate: TankEntity | null = null;
    let bestVal = -1;

    for (const enemy of this.tanks) {
      if (!this.isEnemyVisibleToTeam(team, observer, enemy, visionRangeSq)) continue;

      // Avoid stacking artillery on a spot already under incoming fire
      let overlapped = false;
      for (const a of this.arties) {
        const dx = a.x - enemy.x;
        const dy = a.y - enemy.y;
        if (dx * dx + dy * dy < 170 * 170) {
          overlapped = true;
          break;
        }
      }
      if (overlapped) continue;

      // Score fairly visible enemy clusters higher
      let clusterVal = 1;
      for (const other of this.tanks) {
        if (other === enemy || !this.isEnemyVisibleToTeam(team, observer, other, visionRangeSq)) continue;
        const dx = other.x - enemy.x;
        const dy = other.y - enemy.y;
        if (dx * dx + dy * dy < 165 * 165) {
          clusterVal += 1.4;
        }
      }
      if (clusterVal > bestVal) {
        bestVal = clusterVal;
        bestCandidate = enemy;
      }
    }

    if (bestCandidate) {
      return { x: bestCandidate.x, y: bestCandidate.y };
    }
    for (const a of this.arties) {
      const dx = a.x - fallback.x;
      const dy = a.y - fallback.y;
      if (dx * dx + dy * dy < 165 * 165) return null;
    }
    return { x: fallback.x, y: fallback.y };
  }

  private isPointBlockedForAi(px: number, py: number, pad: number): boolean {
    if (px < pad + 16 || px > WORLD_WIDTH - pad - 16 || py < pad + 16 || py > WORLD_HEIGHT - pad - 16) {
      return true;
    }
    for (const obs of this.obstacles) {
      const hw = obs.w * 0.5 + pad;
      const hh = obs.h * 0.5 + pad;
      if (px >= obs.x - hw && px <= obs.x + hw && py >= obs.y - hh && py <= obs.y + hh) {
        return true;
      }
    }
    for (const wall of this.walls) {
      if (wall.state === 2) continue;
      const half = wall.size * 0.5 + pad - 2;
      if (px >= wall.x - half && px <= wall.x + half && py >= wall.y - half && py <= wall.y + half) {
        return true;
      }
    }
    return false;
  }

  private isBlockedBySolid(x1: number, y1: number, x2: number, y2: number): boolean {
    const steps = 7;
    const dx = x2 - x1;
    const dy = y2 - y1;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      for (const obs of this.obstacles) {
        const hw = obs.w * 0.5;
        const hh = obs.h * 0.5;
        if (px >= obs.x - hw && px <= obs.x + hw && py >= obs.y - hh && py <= obs.y + hh) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Fast analytical ray-vs-AABB slab intersection against solid obstacles and intact walls.
   * Used both for raycasted night headlight/searchlight shadows and line-of-sight checks.
   */
  private castLightRay(ox: number, oy: number, dirX: number, dirY: number, maxDist: number): number {
    let best = maxDist;
    const invX = Math.abs(dirX) > 1e-6 ? 1 / dirX : 1e9;
    const invY = Math.abs(dirY) > 1e-6 ? 1 / dirY : 1e9;

    const testBox = (cx: number, cy: number, hw: number, hh: number) => {
      const minX = cx - hw;
      const maxX = cx + hw;
      const minY = cy - hh;
      const maxY = cy + hh;
      let t1 = (minX - ox) * invX;
      let t2 = (maxX - ox) * invX;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      let t3 = (minY - oy) * invY;
      let t4 = (maxY - oy) * invY;
      if (t3 > t4) {
        const tmp = t3;
        t3 = t4;
        t4 = tmp;
      }
      const tmin = t1 > t3 ? t1 : t3;
      const tmax = t2 < t4 ? t2 : t4;
      if (tmax >= 0 && tmin <= tmax && tmin > 6 && tmin < best) {
        best = tmin;
      }
    };

    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      testBox(o.x, o.y, o.w * 0.5, o.h * 0.5);
    }
    for (let i = 0; i < this.walls.length; i++) {
      const w = this.walls[i];
      if (w.state === 2) continue;
      testBox(w.x, w.y, w.size * 0.5, w.size * 0.5);
    }
    return best;
  }

  private updateNightVisibility(dt: number): void {
    const wxMods = this.weatherSystem?.getModifiers();
    const visionMult = Math.max(0.7, wxMods?.aiVisionMult ?? 1.0);
    const searchRange = NIGHT_VISION.SEARCHLIGHT_RANGE * visionMult;
    const maxCheckDist = Math.max(searchRange, NIGHT_VISION.HEADLIGHT_RANGE, NIGHT_VISION.PROXIMITY_RANGE);
    const maxCheckDistSq = maxCheckDist * maxCheckDist;

    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      if (!t.alive) {
        t.spottedByBlueTimer = 0;
        t.spottedByRedTimer = 0;
        continue;
      }
      if (t.spottedByBlueTimer > 0) t.spottedByBlueTimer = Math.max(0, t.spottedByBlueTimer - dt);
      if (t.spottedByRedTimer > 0) t.spottedByRedTimer = Math.max(0, t.spottedByRedTimer - dt);
    }

    for (let i = 0; i < this.tanks.length; i++) {
      const obs = this.tanks[i];
      if (!obs.alive) continue;
      const obsSmokeScale = obs.inSmoke ? 0.65 : 1.0;

      for (let j = 0; j < this.tanks.length; j++) {
        const tgt = this.tanks[j];
        if (!tgt.alive || tgt.team === obs.team) continue;

        const dx = tgt.x - obs.x;
        const dy = tgt.y - obs.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > maxCheckDistSq) continue;

        const dist = Math.sqrt(distSq);
        const proxR = tgt.inSmoke ? NIGHT_VISION.PROXIMITY_SMOKE_RANGE : NIGHT_VISION.PROXIMITY_RANGE;
        let illuminated = dist <= proxR;

        if (!illuminated) {
          const angleToTgt = Math.atan2(dy, dx);
          const hlR =
            (tgt.inSmoke ? NIGHT_VISION.HEADLIGHT_SMOKE_RANGE : NIGHT_VISION.HEADLIGHT_RANGE) *
            obsSmokeScale;
          if (
            dist <= hlR &&
            Math.abs(normalizeAngle(angleToTgt - obs.hullAngle)) <= NIGHT_VISION.HEADLIGHT_HALF_ANGLE
          ) {
            illuminated = true;
          } else {
            const slR =
              (tgt.inSmoke ? NIGHT_VISION.SEARCHLIGHT_SMOKE_RANGE : searchRange) * obsSmokeScale;
            if (
              dist <= slR &&
              Math.abs(normalizeAngle(angleToTgt - obs.turretAngle)) <=
                NIGHT_VISION.SEARCHLIGHT_HALF_ANGLE
            ) {
              illuminated = true;
            }
          }
        }

        if (!illuminated) continue;

        // Verify line-of-sight is not blocked by factory ruins or intact concrete walls
        if (dist > 34) {
          const hitDist = this.castLightRay(obs.x, obs.y, dx / dist, dy / dist, dist);
          if (hitDist < dist - 20) continue;
        }

        if (obs.team === 'blue') {
          if (tgt.spottedByBlueTimer < NIGHT_VISION.SPOT_MEMORY_DURATION) {
            tgt.spottedByBlueTimer = NIGHT_VISION.SPOT_MEMORY_DURATION;
          }
        } else {
          if (tgt.spottedByRedTimer < NIGHT_VISION.SPOT_MEMORY_DURATION) {
            tgt.spottedByRedTimer = NIGHT_VISION.SPOT_MEMORY_DURATION;
          }
        }
      }
    }
  }

  private renderNightLighting(dt: number): void {
    if (!this.nightCombat?.isEnabled() || !this.cameras?.main) return;
    const wxMods = this.weatherSystem?.getModifiers();
    const visionMult = wxMods?.aiVisionMult ?? 1.0;
    const activeWx = this.weatherSystem?.getActiveWeather() ?? 'clear';
    const isTitlePreview = this.screenState !== 'playing';

    // Populate reusable tank light source array (zero per-frame GC churn)
    const src = this.nightLightSources;
    src.length = this.tanks.length;
    for (let i = 0; i < this.tanks.length; i++) {
      const t = this.tanks[i];
      const spec = TANK_SPECS[t.archetype];
      let item = src[i];
      if (!item) {
        item = {
          id: t.id,
          x: t.x,
          y: t.y,
          hullAngle: t.hullAngle,
          turretAngle: t.turretAngle,
          team: t.team,
          alive: t.alive,
          isPlayer: t.isPlayer,
          inSmoke: t.inSmoke,
          isBraking: t.isBraking,
          isReversing: t.isReversing,
          frontOffset: spec.trackLength * 0.44,
          rearOffset: spec.trackLength * 0.44,
          trackLat: spec.trackOffsetY,
          muzzleLength: spec.muzzleLength,
          spottedByBlue: t.spottedByBlueTimer > 0,
          spottedByRed: t.spottedByRedTimer > 0,
        };
        src[i] = item;
      } else {
        item.id = t.id;
        item.x = t.x;
        item.y = t.y;
        item.hullAngle = t.hullAngle;
        item.turretAngle = t.turretAngle;
        item.team = t.team;
        item.alive = t.alive;
        item.isPlayer = t.isPlayer;
        item.inSmoke = t.inSmoke;
        item.isBraking = t.isBraking;
        item.isReversing = t.isReversing;
        item.frontOffset = spec.trackLength * 0.44;
        item.rearOffset = spec.trackLength * 0.44;
        item.trackLat = spec.trackOffsetY;
        item.muzzleLength = spec.muzzleLength;
        item.spottedByBlue = t.spottedByBlueTimer > 0;
        item.spottedByRed = t.spottedByRedTimer > 0;
      }
    }

    // Subtle tactical objective beacons so capture zones / CTF flags stay readable
    const beacons = this.nightBeacons;
    beacons.length = 0;
    if (this.config.battleType === 'domination' || this.config.battleType === 'blitz') {
      const z = this.getActiveCaptureZone();
      beacons.push({
        x: z.x,
        y: z.y,
        radius: z.radius * 0.9,
        rgb:
          this.zoneOwner === 'blue'
            ? '70, 168, 255'
            : this.zoneOwner === 'red'
              ? '240, 84, 79'
              : '242, 185, 75',
      });
    } else if (this.config.battleType === 'ctf') {
      beacons.push({ x: this.ctfFlags.blue.x, y: this.ctfFlags.blue.y, radius: 75, rgb: '70, 168, 255' });
      beacons.push({ x: this.ctfFlags.red.x, y: this.ctfFlags.red.y, radius: 75, rgb: '240, 84, 79' });
    }

    this.nightCombat.render(
      dt,
      this.cameras.main,
      activeWx,
      visionMult,
      isTitlePreview,
      src,
      this.shells,
      this.activeWrecks,
      beacons,
      (ox, oy, dx, dy, maxDist) => this.castLightRay(ox, oy, dx, dy, maxDist),
    );
  }

  private moveAndCollideTank(tank: TankEntity, dt: number): void {
    const spec = TANK_SPECS[tank.archetype];
    const r = spec.bodyRadius;
    const prevX = tank.x;
    const prevY = tank.y;

    tank.x = Phaser.Math.Clamp(tank.x + tank.vx * dt, r + 18, WORLD_WIDTH - r - 18);
    tank.y = Phaser.Math.Clamp(tank.y + tank.vy * dt, r + 18, WORLD_HEIGHT - r - 18);

    // Resolve circle-vs-AABB against solid factories & cargo containers
    for (const obs of this.obstacles) {
      this.pushCircleOutOfRect(tank, r, obs.x, obs.y, obs.w, obs.h);
    }

    // Resolve circle-vs-AABB against intact/cracked destructible walls & detect rubble piles
    let onRubble = false;
    for (const wall of this.walls) {
      if (wall.state === 2) {
        const reach = wall.size * 0.56 + r * 0.45;
        if (Math.abs(tank.x - wall.x) < reach && Math.abs(tank.y - wall.y) < reach) {
          onRubble = true;
        }
        continue; // rubble is passable!
      }
      this.pushCircleOutOfRect(tank, r, wall.x, wall.y, wall.size - 4, wall.size - 4);
    }
    tank.onRubble = onRubble;

    // Stamp pooled pixel track marks + kick up track dust & rubble-crushing chips synced to forward/reverse/brake/pivot
    const moved = Math.hypot(tank.x - prevX, tank.y - prevY);
    const turnSpin = Math.abs(tank.hullAngularVel) * r * dt;
    const treadTravel = moved + turnSpin * 0.65;
    const brakingBoost = tank.isBraking ? 1.55 : 1.0;
    tank.trackDist += (moved + turnSpin * 0.42) * brakingBoost;
    if (tank.trackDist >= (this.fxQuality === 'low' ? 24 : 15)) {
      tank.trackDist = 0;
      const trackAlpha = tank.isBraking ? 0.48 : onRubble ? 0.42 : 0.3;
      const tread = this.acquireTrackSprite(tank.x, tank.y, tank.hullAngle, trackAlpha);
      if (tread) {
        this.tracks.push(tread);
        const maxTracks = FX_BUDGETS[this.fxQuality].maxTracks;
        while (this.tracks.length > maxTracks) {
          const old = this.tracks.shift();
          if (old) this.releaseTrackSprite(old);
        }
      }
    }

    if (treadTravel > 0.22 && this.isNearCamera(tank.x, tank.y, 760)) {
      if (onRubble) {
        tank.rubbleFxDist += treadTravel * brakingBoost;
        if (tank.rubbleFxDist >= (this.fxQuality === 'low' ? 16 : 9.5)) {
          tank.rubbleFxDist = 0;
          this.spawnRubbleCrushFx(tank);
        }
      } else {
        tank.dustDist += treadTravel * brakingBoost;
        const dustSpacing = this.fxQuality === 'low' ? 34 : this.fxQuality === 'medium' ? 19 : 13;
        if (tank.dustDist >= dustSpacing) {
          tank.dustDist = 0;
          this.spawnTrackDustTrail(tank);
        }
      }
    }
  }

  private updateTankMotionVisuals(tank: TankEntity, dt: number): void {
    const spec = TANK_SPECS[tank.archetype];
    const cosH = Math.cos(tank.hullAngle);
    const sinH = Math.sin(tank.hullAngle);

    // Forward speed along hull heading (positive = forward, negative = reverse)
    const forwardSpeed = tank.vx * cosH + tank.vy * sinH;
    if (!tank.isPlayer) {
      tank.forwardSpeed = forwardSpeed;
      tank.isReversing = forwardSpeed < -8;
      tank.isBraking = false;
      tank.driveGear = forwardSpeed > 8 ? 'forward' : forwardSpeed < -8 ? 'reverse' : 'neutral';
      tank.speedKmh = Math.round((Math.abs(forwardSpeed) / Math.max(1, spec.moveSpeed)) * spec.driving.maxKmh);
    }

    // Differential left/right track velocities (turning clockwise -> left track faster, right track slower/reverse;
    // reversing -> both tracks scroll backward!)
    const trackHalfW = spec.trackOffsetY;
    const leftVel = forwardSpeed + tank.hullAngularVel * trackHalfW * 1.2;
    const rightVel = forwardSpeed - tank.hullAngularVel * trackHalfW * 1.2;

    // Scroll tread links visibly based on actual track velocity (in 1px steps across 8-frame loop)
    const treadScrollScale = 0.28;
    tank.leftTrackPhase += leftVel * dt * treadScrollScale;
    tank.rightTrackPhase += rightVel * dt * treadScrollScale;

    const lFrame = ((Math.floor(tank.leftTrackPhase) % 8) + 8) % 8;
    const rFrame = ((Math.floor(tank.rightTrackPhase) % 8) + 8) % 8;
    if (lFrame !== tank.leftTrackFrame) {
      tank.leftTrackFrame = lFrame;
      tank.leftTrack.setTexture(`fx_tread_belt_${lFrame}`);
    }
    if (rFrame !== tank.rightTrackFrame) {
      tank.rightTrackFrame = rFrame;
      tank.rightTrack.setTexture(`fx_tread_belt_${rFrame}`);
    }

    // Heavy-tank suspension pitch spring-damper (nose lifts on accel, dips on braking)
    const safeDt = Math.max(0.004, dt);
    const forwardAccel = Phaser.Math.Clamp((forwardSpeed - tank.prevForwardSpeed) / safeDt, -520, 520);
    tank.prevForwardSpeed = forwardSpeed;

    const targetPitch = Phaser.Math.Clamp(-forwardAccel * 0.0022, -1.0, 1.0);
    const springK = 48.0;
    const damping = 9.5;
    const springAcc = (targetPitch - tank.suspPitch) * springK - tank.suspPitchVel * damping;
    tank.suspPitchVel += springAcc * dt;
    tank.suspPitch = Phaser.Math.Clamp(tank.suspPitch + tank.suspPitchVel * dt, -1.2, 1.2);

    // Subtle hull road-rumble bobbing proportional to speed + turn + rubble terrain
    const speedMag = Math.abs(forwardSpeed) + Math.abs(tank.hullAngularVel) * 24;
    const bobRate = 6.5 + (speedMag / Math.max(60, spec.moveSpeed)) * (tank.onRubble ? 22.0 : 14.0);
    tank.bobPhase += bobRate * dt;
  }

  private pushCircleOutOfRect(
    tank: TankEntity,
    r: number,
    rx: number,
    ry: number,
    rw: number,
    rh: number,
  ): void {
    const hw = rw / 2;
    const hh = rh / 2;
    const closestX = Phaser.Math.Clamp(tank.x, rx - hw, rx + hw);
    const closestY = Phaser.Math.Clamp(tank.y, ry - hh, ry + hh);
    const dx = tank.x - closestX;
    const dy = tank.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < r * r) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = r - dist;
        tank.x += (dx / dist) * push;
        tank.y += (dy / dist) * push;
      } else {
        // Inside rect center fallback
        const penX = hw + r - Math.abs(tank.x - rx);
        const penY = hh + r - Math.abs(tank.y - ry);
        if (penX < penY) {
          tank.x += tank.x < rx ? -penX : penX;
        } else {
          tank.y += tank.y < ry ? -penY : penY;
        }
      }
    }
  }

  private resolveTankPairCollisions(): void {
    for (let i = 0; i < this.tanks.length; i++) {
      const a = this.tanks[i];
      if (!a.alive) continue;
      const ra = TANK_SPECS[a.archetype].bodyRadius;
      for (let j = i + 1; j < this.tanks.length; j++) {
        const b = this.tanks[j];
        if (!b.alive) continue;
        const rb = TANK_SPECS[b.archetype].bodyRadius;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = ra + rb;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 0.001) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }
  }

  private tryFireCannon(tank: TankEntity): void {
    if (!tank.alive || tank.reloadTimer > 0) return;
    const spec = TANK_SPECS[tank.archetype];
    const isHeavy = spec.cannonSfx === 'cannon_heavy';

    // Predictable centered dispersion within [-dispersion, +dispersion]
    const spreadOffset = (Math.random() - Math.random()) * tank.dispersion;
    const fireAngle = normalizeAngle(tank.turretAngle + spreadOffset);

    // Spawn shell cleanly at the actual visual muzzle tip along the turret barrel
    const muzzleDist = Math.max(20, spec.muzzleLength - tank.recoil);
    const mx = tank.x + Math.cos(tank.turretAngle) * muzzleDist;
    const my = tank.y + Math.sin(tank.turretAngle) * muzzleDist;

    // Pronounced barrel & hull recoil kickback + physical momentum impulse + post-shot dispersion bloom
    const reloadMult = this.config.battleType === 'blitz' ? 0.72 : 1.0;
    tank.reloadTimer = spec.reloadTime * reloadMult;
    tank.recoil = isHeavy ? 16.0 : 13.0;
    tank.hullRecoil = isHeavy ? 6.2 : 4.6;
    tank.recoilDirX = -Math.cos(fireAngle);
    tank.recoilDirY = -Math.sin(fireAngle);
    const impulse = isHeavy ? 52 : 38;
    tank.vx += tank.recoilDirX * impulse;
    tank.vy += tank.recoilDirY * impulse;
    tank.dispersion = Math.min(0.11, tank.dispersion + 0.042);

    const shellSprite = this.acquireShellSprite(mx, my, fireAngle);

    this.shells.push({
      x: mx,
      y: my,
      vx: Math.cos(fireAngle) * spec.shellSpeed,
      vy: Math.sin(fireAngle) * spec.shellSpeed,
      damage: spec.damage,
      team: tank.team,
      ownerId: tank.id,
      life: 1.5,
      sprite: shellSprite,
    });

    // Night Combat: vivid muzzle flash light + briefly reveal shooter's position to opposing team
    if (this.nightCombat?.isEnabled()) {
      this.nightCombat.addFlash(
        mx + Math.cos(fireAngle) * 12,
        my + Math.sin(fireAngle) * 12,
        isHeavy ? 235 : 195,
        '255, 208, 98',
        0.88,
        0.19,
        1.15,
      );
      if (this.screenState === 'playing') {
        const revealDur = tank.inSmoke
          ? NIGHT_VISION.MUZZLE_REVEAL_DURATION * 0.5
          : NIGHT_VISION.MUZZLE_REVEAL_DURATION;
        const maxRangeSq = NIGHT_VISION.MUZZLE_REVEAL_RANGE * NIGHT_VISION.MUZZLE_REVEAL_RANGE;
        for (let i = 0; i < this.tanks.length; i++) {
          const other = this.tanks[i];
          if (!other.alive || other.team === tank.team) continue;
          const dx = tank.x - other.x;
          const dy = tank.y - other.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > maxRangeSq) continue;
          if (dSq > 260 * 260 && this.isBlockedBySolid(other.x, other.y, tank.x, tank.y)) continue;
          if (other.team === 'blue') {
            if (tank.spottedByBlueTimer < revealDur) tank.spottedByBlueTimer = revealDur;
          } else {
            if (tank.spottedByRedTimer < revealDur) tank.spottedByRedTimer = revealDur;
          }
          break;
        }
      }
    }

    // Crisp directional pixel muzzle flash + muzzle-brake gas vents + dust/smoke particles
    if (tank.isPlayer || this.isNearCamera(mx, my, 860)) {
      const fxMult = this.getFxCountMultiplier(tank.isPlayer);
      // Directional muzzle blast cone
      this.spawnParticle(
        mx + Math.cos(fireAngle) * 10,
        my + Math.sin(fireAngle) * 10,
        'fx_muzzle_blast',
        Math.cos(fireAngle) * 28,
        Math.sin(fireAngle) * 28,
        0.085,
        isHeavy ? 1.25 : 1.05,
        0.45,
        0xfff2b0,
        { drag: 2.0, rotation: fireAngle, rotSpeed: 0, depth: 30 },
      );
      // Hot pixel star core at muzzle tip
      this.spawnParticle(mx, my, 'fx_muzzle', 0, 0, 0.075, 1.35, 0.35, 0xffd266, {
        drag: 0,
        rotSpeed: 6,
        depth: 30,
      });

      // Muzzle-brake side vent smoke jets (left & right perpendicular to barrel)
      const sideCount = Math.max(1, Math.round(2 * fxMult));
      for (const side of [-1, 1]) {
        const ventA = fireAngle + side * (Math.PI * 0.44);
        for (let j = 0; j < sideCount; j++) {
          const spd = 65 + Math.random() * 65;
          this.spawnParticle(
            mx,
            my,
            'fx_smoke_wisp',
            Math.cos(ventA + (Math.random() - 0.5) * 0.3) * spd,
            Math.sin(ventA + (Math.random() - 0.5) * 0.3) * spd,
            0.28 + Math.random() * 0.18,
            0.52,
            1.28,
            0xdce2dc,
            { drag: 3.4, alphaStart: 0.62, fadeCurve: 'late', depth: 27 },
          );
        }
      }

      // Forward propellant smoke & ground dust kick
      const smokeCount = Math.max(2, Math.round(5 * fxMult));
      for (let i = 0; i < smokeCount; i++) {
        const spread = fireAngle + (Math.random() - 0.5) * 0.68;
        const spd = 46 + Math.random() * 88;
        this.spawnParticle(
          mx,
          my,
          i % 2 === 0 ? 'fx_smoke_wisp' : 'fx_smoke',
          Math.cos(spread) * spd,
          Math.sin(spread) * spd,
          0.32 + Math.random() * 0.22,
          0.44,
          1.12,
          i % 2 === 0 ? 0xe0e6e0 : 0xc4ccc4,
          { drag: 3.0, alphaStart: 0.58, fadeCurve: 'late', depth: 27 },
        );
      }

      // Ground shockwave dust ring kicked up under muzzle
      if (this.fxQuality !== 'low' || tank.isPlayer) {
        const dustCount = Math.max(1, Math.round(3 * fxMult));
        for (let i = 0; i < dustCount; i++) {
          const a = fireAngle + (Math.random() - 0.5) * 1.4;
          const spd = 28 + Math.random() * 44;
          this.spawnParticle(
            tank.x + Math.cos(fireAngle) * 28,
            tank.y + Math.sin(fireAngle) * 28,
            'fx_smoke_wisp',
            Math.cos(a) * spd,
            Math.sin(a) * spd,
            0.42 + Math.random() * 0.22,
            0.55,
            1.35,
            0xa8a391,
            { drag: 2.6, alphaStart: 0.42, fadeCurve: 'late', depth: 8 },
          );
        }
      }
    }

    if (tank.isPlayer) {
      this.triggerShake(0.14, isHeavy ? 5.6 : 4.4, true);
      const kick = (isHeavy ? 8.2 : 6.0) * this.shakeSettingMult;
      this.camKickX = Phaser.Math.Clamp(this.camKickX + tank.recoilDirX * kick, -15, 15);
      this.camKickY = Phaser.Math.Clamp(this.camKickY + tank.recoilDirY * kick, -15, 15);
      this.triggerHaptic(isHeavy ? 16 : 12);
    }

    const { dist, pan } = this.getSpatialAudioParams(tank.x, tank.y);
    this.audio?.playCannon(spec.cannonSfx, tank.isPlayer, dist, pan);
  }

  private evaluateHitType(
    target: TankEntity,
    hitX: number,
    hitY: number,
    shellVx: number,
    shellVy: number,
  ): HitType {
    const shellSpd = Math.hypot(shellVx, shellVy) || 1;
    const sdx = shellVx / shellSpd;
    const sdy = shellVy / shellSpd;

    const nxRaw = hitX - target.x;
    const nyRaw = hitY - target.y;
    const nLen = Math.hypot(nxRaw, nyRaw) || 1;
    const nx = nxRaw / nLen;
    const ny = nyRaw / nLen;

    const hullFwdX = Math.cos(target.hullAngle);
    const hullFwdY = Math.sin(target.hullAngle);

    // Where on the hull the shell struck (+1 = dead front, -1 = dead rear)
    const armorZoneDot = nx * hullFwdX + ny * hullFwdY;
    // Incidence angle against surface normal (1 = perpendicular, 0 = grazing tangent)
    const cosIncidence = Math.abs(sdx * nx + sdy * ny);

    // Extreme grazing hit on the sloped front glacis arc -> Ricochet / Blocked (0 damage)
    if (armorZoneDot > 0.42 && cosIncidence < 0.30) {
      return 'ricochet';
    }

    // Rear engine-deck weakspot OR clean perpendicular flank/rear penetration -> Critical Hit
    if (armorZoneDot < -0.55 || (armorZoneDot < 0.12 && cosIncidence > 0.88)) {
      return 'crit';
    }

    return 'normal';
  }

  private updateShells(dt: number): void {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.sprite.setPosition(s.x, s.y);

      let hit = false;

      // World bounds
      if (s.life <= 0 || s.x < 10 || s.x > WORLD_WIDTH - 10 || s.y < 10 || s.y > WORLD_HEIGHT - 10) {
        hit = true;
      }

      // Solid factories & containers
      if (!hit) {
        for (const obs of this.obstacles) {
          const hw = obs.w * 0.5;
          const hh = obs.h * 0.5;
          if (s.x >= obs.x - hw && s.x <= obs.x + hw && s.y >= obs.y - hh && s.y <= obs.y + hh) {
            hit = true;
            const bounceAngle = Math.atan2(-s.vy, -s.vx);
            if (this.isNearCamera(s.x, s.y, 820)) {
              this.spawnImpactSparks(s.x, s.y, 0xffc66b, 8, bounceAngle);
            }
            this.playSoundAt('hit_armor', 0.42, s.x, s.y);
            break;
          }
        }
      }

      // Destructible concrete walls
      if (!hit) {
        for (const wall of this.walls) {
          if (wall.state === 2) continue;
          const half = wall.size * 0.5;
          if (s.x >= wall.x - half && s.x <= wall.x + half && s.y >= wall.y - half && s.y <= wall.y + half) {
            hit = true;
            this.damageWall(wall, s.damage);
            break;
          }
        }
      }

      // Tanks
      if (!hit) {
        for (const tank of this.tanks) {
          if (!tank.alive || tank.team === s.team) continue;
          const r = TANK_SPECS[tank.archetype].bodyRadius + 4;
          const dx = tank.x - s.x;
          const dy = tank.y - s.y;
          if (dx * dx + dy * dy <= r * r) {
            hit = true;
            const hitType = this.evaluateHitType(tank, s.x, s.y, s.vx, s.vy);
            const attacker = this.tankById.get(s.ownerId);
            this.damageTank(tank, s.damage, s.ownerId, hitType, s.x, s.y);
            this.spawnArmorHitFx(s.x, s.y, tank, s.vx, s.vy, hitType);
            const { dist, pan } = this.getSpatialAudioParams(s.x, s.y);
            this.audio?.playImpact(hitType, {
              isPlayerTarget: tank.isPlayer,
              isPlayerAttacker: Boolean(attacker?.isPlayer),
              distancePx: dist,
              pan,
              damage: s.damage,
            });
            break;
          }
        }
      }

      if (hit) {
        this.releaseShellSprite(s.sprite);
        this.shells.splice(i, 1);
      }
    }
  }

  private damageWall(wall: DestructibleWall, dmg: number): void {
    if (wall.state === 2) return;
    wall.hp = Math.max(0, wall.hp - dmg);
    if (this.isNearCamera(wall.x, wall.y, 820)) {
      this.spawnImpactSparks(wall.x, wall.y, 0xb8bdb8, 7);
    }

    if (wall.hp <= 0) {
      wall.state = 2;
      wall.sprite.setFrame(2).setDepth(4);
      wall.shadow.setVisible(false);
      this.spawnStagedExplosion(wall.x, wall.y, 0.72, 0x9fa6a0, false);
      this.playSoundAt('wall_crumble', 0.85, wall.x, wall.y);
      this.navGrid.rebuild(
        this.obstacles,
        this.walls.map((w) => ({ x: w.x, y: w.y, size: w.size, intact: w.state !== 2 })),
      );
    } else if (wall.hp <= wall.maxHp * 0.55 && wall.state === 0) {
      wall.state = 1;
      wall.sprite.setFrame(1);
      this.playSoundAt('wall_crumble', 0.5, wall.x, wall.y);
    } else {
      this.playSoundAt('hit_armor', 0.4, wall.x, wall.y);
    }
  }

  private damageTank(
    target: TankEntity,
    rawDmg: number,
    attackerId: string,
    hitType: HitType = 'normal',
    hitX?: number,
    hitY?: number,
  ): void {
    if (!target.alive) return;

    const attacker = this.tankById.get(attackerId);
    const finalDmg =
      hitType === 'ricochet' ? 0 : hitType === 'crit' ? Math.round(rawDmg * 1.2) : Math.round(rawDmg);

    // Ricochet / No-damage blocked feedback
    if (hitType === 'ricochet' || finalDmg <= 0) {
      target.flashTimer = 0.06;
      target.hull.setTint(0xb8e6ff).setTintMode(Phaser.TintModes.FILL);
      target.turret.setTint(0xb8e6ff).setTintMode(Phaser.TintModes.FILL);

      if (attacker?.isPlayer && !target.isPlayer && this.screenState === 'playing') {
        this.hitMarkerTimer = 0.16;
        this.hitMarkerType = 'ricochet';
        this.spawnFloatingText(
          target.x + (Math.random() - 0.5) * 16,
          target.y - 34,
          '跳弹',
          '#9ed8ff',
          '12px',
          1.12,
        );
      } else if (target.isPlayer && this.screenState === 'playing') {
        this.spawnFloatingText(
          target.x + (Math.random() - 0.5) * 16,
          target.y - 34,
          '未穿透',
          '#9ed8ff',
          '12px',
          1.1,
        );
        this.triggerShake(0.08, 2.2, true);
        this.triggerHaptic(10);
      }
      return;
    }

    target.hp = Math.max(0, target.hp - finalDmg);
    target.flashTimer = hitType === 'crit' ? 0.13 : 0.095;
    const flashColor = hitType === 'crit' ? 0xfff0a0 : 0xffffff;
    target.hull.setTint(flashColor).setTintMode(Phaser.TintModes.FILL);
    target.turret.setTint(flashColor).setTintMode(Phaser.TintModes.FILL);

    if (attacker && this.screenState === 'playing') {
      attacker.damageDealt += finalDmg;
      if (attacker.id !== target.id) {
        target.recentDamagers.set(attacker.id, this.matchElapsed);
      }
      this.addMerit(attacker, finalDmg * 0.2);

      if (attacker.isPlayer && !target.isPlayer) {
        const isKill = target.hp <= 0;
        this.hitMarkerTimer = isKill ? 0.32 : hitType === 'crit' ? 0.24 : 0.18;
        this.hitMarkerType = isKill ? 'kill' : hitType;
        if (!isKill) {
          this.audio?.play(
            'hit_confirm',
            hitType === 'crit' ? 0.72 : 0.52,
            0,
            0,
            hitType === 'crit' ? 0.16 : 0,
          );
        }
        const label = isKill
          ? `-${finalDmg} 击毁!`
          : hitType === 'crit'
            ? `暴击 -${finalDmg}!`
            : `-${finalDmg}`;
        const color = isKill ? '#ff8b59' : hitType === 'crit' ? '#ffbe3b' : '#fff4d2';
        const fontSize = isKill ? '15px' : hitType === 'crit' ? '15px' : '13px';
        this.spawnFloatingText(
          target.x + (Math.random() - 0.5) * 20,
          target.y - 36,
          label,
          color,
          fontSize,
          isKill || hitType === 'crit' ? 1.38 : 1.2,
        );
        if (hitType === 'crit') {
          this.triggerShake(0.11, 3.2, true);
        }
      }
    }

    if (target.isPlayer && this.screenState === 'playing') {
      const isHeavy = hitType === 'crit' || finalDmg >= 88;
      this.triggerShake(isHeavy ? 0.24 : 0.18, isHeavy ? 10.2 : 7.8, true);
      this.hud?.flashDamage(isHeavy);

      const srcX = attacker ? attacker.x : (hitX ?? target.x);
      const srcY = attacker ? attacker.y : (hitY ?? target.y);
      const dirToAttacker = Math.atan2(srcY - target.y, srcX - target.x);
      this.hud?.showDamageDirection(dirToAttacker, hitType === 'crit');

      const kickMult = this.shakeSettingMult;
      const hitPushAng = dirToAttacker + Math.PI;
      this.camKickX = Phaser.Math.Clamp(this.camKickX + Math.cos(hitPushAng) * 8 * kickMult, -15, 15);
      this.camKickY = Phaser.Math.Clamp(this.camKickY + Math.sin(hitPushAng) * 8 * kickMult, -15, 15);
      this.triggerHaptic(isHeavy ? 38 : 24);

      this.spawnFloatingText(
        target.x + (Math.random() - 0.5) * 16,
        target.y - 38,
        hitType === 'crit' ? `弱点受击 -${finalDmg}` : `-${finalDmg}`,
        hitType === 'crit' ? '#ff6454' : '#ff988c',
        hitType === 'crit' ? '14px' : '12px',
        1.22,
      );
    }

    if (target.hp <= 0) {
      this.destroyTank(target, attacker);
    }
  }

  private destroyTank(target: TankEntity, attacker?: TankEntity): void {
    target.alive = false;
    target.respawnTimer = this.config.battleType === 'blitz' ? 2.2 : 4.2;
    this.setTankVisible(target, false);

    // Drop any CTF flag carried by the destroyed tank
    if (this.config.battleType === 'ctf') {
      for (const side of ['blue', 'red'] as const) {
        const fl = this.ctfFlags[side];
        if (fl.carrierId === target.id) {
          fl.carrierId = null;
          fl.x = target.x;
          fl.y = target.y;
          fl.atBase = false;
          fl.dropTimer = 16;
          this.hud?.showBanner(
            side === 'red' ? '敌方战旗已掉落！友军可继续护送' : '我方战旗已掉落！速去触碰归位',
            2000,
          );
        }
      }
    }

    // 4-stage explosion (flash -> fireball -> debris -> lingering thick smoke) + fading scorch & tank wreckage
    this.spawnStagedExplosion(target.x, target.y, 1.35, 0xff7b24, true);
    this.spawnCrater(target.x, target.y, 1.15, 18);
    this.spawnTankWreckage(target.x, target.y, target.hullAngle, target.turretAngle);
    this.activeWrecks.push({
      x: target.x,
      y: target.y,
      radius: TANK_SPECS[target.archetype].bodyRadius + 4,
      life: 14,
    });
    if (this.activeWrecks.length > 20) {
      this.activeWrecks.shift();
    }

    const { dist, pan } = this.getSpatialAudioParams(target.x, target.y);
    this.audio?.playExplosion(0.95, dist, pan);

    const playerInvolved = Boolean(target.isPlayer || attacker?.isPlayer);
    if (playerInvolved && this.screenState === 'playing' && this.hitstopCooldown <= 0) {
      // Crisp ~52ms micro-hitstop for visceral kill confirmation
      this.hitstopTimer = 0.052;
      this.hitstopCooldown = 0.65;
    }

    if (target.isPlayer) {
      this.playerKillStreak = 0;
      this.playerKillStreakTimer = 0;
      this.triggerShake(0.30, 12.5, true);
      this.triggerHaptic([38, 30, 48]);
      this.hud?.showBanner('战车被击毁！正在紧急抢修重生...', 2400);
    } else if (dist < 420 && this.screenState === 'playing') {
      this.triggerShake(0.16, Math.max(2.5, 6.2 * (1 - dist / 460)), false);
    }

    if (this.screenState === 'playing') {
      target.deaths += 1;

      if (this.config.battleType === 'tdm') {
        if (target.team === 'red') this.blueScore += 1;
        else this.redScore += 1;
      } else if (this.config.battleType === 'domination') {
        if (target.team === 'red') this.blueScore += 10;
        else this.redScore += 10;
      } else if (this.config.battleType === 'blitz') {
        const az = this.getActiveCaptureZone();
        const dx = target.x - az.x;
        const dy = target.y - az.y;
        const hotR = az.radius + 90;
        const inHot = dx * dx + dy * dy <= hotR * hotR;
        const pts = inHot ? 15 : 10;
        if (target.team === 'red') this.blueScore += pts;
        else this.redScore += pts;
      }
      // Note: CTF scores exclusively via flag captures!

      if (attacker) {
        attacker.kills += 1;
        this.addMerit(attacker, this.config.battleType === 'blitz' ? 32 : 24);
        this.hud?.addKillFeed(`${attacker.label} 击毁 ${target.label}`, attacker.team, attacker.isPlayer);

        if (attacker.isPlayer && !target.isPlayer) {
          this.playerKillStreak += 1;
          this.playerKillStreakTimer = 9.5;
          this.hud?.showKillStreak(this.playerKillStreak, target.label);
          const streakPitch = Math.min(0.24, (this.playerKillStreak - 1) * 0.06);
          this.audio?.play('kill_confirm', 0.82, 0, 0, streakPitch, true);
          this.triggerShake(0.18, 6.8, true);
          this.triggerHaptic([18, 26, 26]);

          const nowMs = performance.now();
          if (nowMs - this.lastAutoRadioMs > 900) {
            this.lastAutoRadioMs = nowMs;
            if (this.playerKillStreak >= 2) {
              this.audio?.playTacticalRadio('multikill', { isAlly: true });
              this.hud?.showRadioToast('战区指挥部', '连续击毁，火力全开！', 'blue', true, 2600);
            } else {
              this.audio?.playTacticalRadio('kill', { isAlly: false });
              this.hud?.showRadioToast(attacker.label, '目标已击毁！', 'blue', true, 2200);
            }
          }
        } else if (attacker.team === 'blue' && !attacker.isPlayer && !target.isPlayer) {
          const nowMs = performance.now();
          if (
            nowMs - this.lastAllyRadioMs > 10500 &&
            nowMs - this.lastAutoRadioMs > 3200 &&
            Math.random() < 0.6
          ) {
            this.lastAllyRadioMs = nowMs;
            this.lastAutoRadioMs = nowMs;
            this.audio?.playTacticalRadio('ally_kill', { isAlly: true });
            this.hud?.showRadioToast(attacker.label, '敌车已瘫痪，干得漂亮！', 'blue', false, 2300);
          }
        }
      }

      // Award assists to teammates who damaged the target within the last 8 seconds
      for (const [damagerId, hitTime] of target.recentDamagers.entries()) {
        if (attacker && damagerId === attacker.id) continue;
        if (this.matchElapsed - hitTime <= 8) {
          const assister = this.tankById.get(damagerId);
          if (assister && assister.team !== target.team) {
            assister.assists += 1;
          }
        }
      }
      target.recentDamagers.clear();
    }
  }

  private respawnTank(tank: TankEntity): void {
    const spawns = tank.team === 'blue' ? BLUE_SPAWNS : RED_SPAWNS;
    const sp = spawns[Math.floor(Math.random() * spawns.length)];
    tank.x = sp.x + (Math.random() - 0.5) * 40;
    tank.y = sp.y + (Math.random() - 0.5) * 40;
    tank.vx = 0;
    tank.vy = 0;
    tank.hullAngularVel = 0;
    tank.turretAngularVel = 0;
    tank.recoil = 0;
    tank.hullRecoil = 0;
    tank.inputThrottle = 0;
    tank.inputTurnRate = 0;
    tank.prevForwardSpeed = 0;
    tank.suspPitch = 0;
    tank.suspPitchVel = 0;
    tank.onRubble = false;
    tank.hp = tank.maxHp;
    tank.alive = true;
    tank.reloadTimer = 0.4;
    tank.hullAngle = tank.team === 'blue' ? 0 : Math.PI;
    tank.turretAngle = tank.hullAngle;
    tank.aimAngle = tank.hullAngle;
    tank.dispersion = 0.007;
    tank.aiTargetId = null;
    tank.aiHasLos = false;
    tank.aiStuckTimer = 0;
    tank.aiUnstuckTimer = 0;
    tank.aiLastCheckX = tank.x;
    tank.aiLastCheckY = tank.y;
    tank.aiSteerX = Math.cos(tank.hullAngle);
    tank.aiSteerY = Math.sin(tank.hullAngle);
    tank.spottedByBlueTimer = 0;
    tank.spottedByRedTimer = 0;
    this.setTankVisible(tank, true);
    this.syncTankVisuals(tank);
  }

  private addMerit(tank: TankEntity, amount: number): void {
    // Stop accumulating merit once artillery match limit is reached
    if (tank.isPlayer && tank.artilleryUsed >= MAX_PLAYER_ARTILLERY_PER_MATCH) {
      tank.merit = 0;
      return;
    }
    if (
      !tank.isPlayer &&
      (tank.artilleryUsed >= 1 || this.teamAiArtilleryUsed[tank.team] >= MAX_AI_ARTILLERY_PER_TEAM)
    ) {
      tank.merit = 0;
      return;
    }

    tank.merit = Math.min(100, tank.merit + amount);
    if (tank.isPlayer && tank.merit >= 100 && !tank.meritNotified) {
      tank.meritNotified = true;
      const remaining = Math.max(0, MAX_PLAYER_ARTILLERY_PER_MATCH - tank.artilleryUsed);
      this.hud?.showBanner(`战功已满！远程炮火支援已就绪（剩余 ${remaining} 次）`, 2600);
    }
  }

  private activateSmoke(tank: TankEntity): void {
    if (!tank.alive || tank.smokeCooldown > 0) return;
    tank.smokeCooldown = 16;

    // Initial canister pop sparks + fast radial ejection wisps
    const ejectCount = this.fxQuality === 'low' ? 4 : this.fxQuality === 'medium' ? 6 : 8;
    for (let i = 0; i < ejectCount; i++) {
      const a = (Math.PI * 2 * i) / ejectCount + (Math.random() - 0.5) * 0.35;
      const spd = 120 + Math.random() * 110;
      this.spawnParticle(
        tank.x + Math.cos(a) * 14,
        tank.y + Math.sin(a) * 14,
        'fx_spark_streak',
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.16 + Math.random() * 0.1,
        0.85,
        0.2,
        i % 2 === 0 ? 0xfff3b0 : 0xffaa44,
        { drag: 5.5, orientToVel: true, depth: 31 },
      );
      this.spawnParticle(
        tank.x + Math.cos(a) * 18,
        tank.y + Math.sin(a) * 18,
        'fx_smoke_wisp',
        Math.cos(a) * (75 + Math.random() * 65),
        Math.sin(a) * (75 + Math.random() * 65),
        0.55 + Math.random() * 0.35,
        0.7,
        2.1,
        0xdde6e0,
        { drag: 2.4, alphaStart: 0.65, fadeCurve: 'late', depth: 33 },
      );
    }

    const puffs: SmokePuff[] = [];
    const coreCount = this.fxQuality === 'low' ? 5 : this.fxQuality === 'medium' ? 6 : 8;
    const midCount = this.fxQuality === 'low' ? 5 : this.fxQuality === 'medium' ? 8 : 10;
    const edgeCount = this.fxQuality === 'low' ? 4 : this.fxQuality === 'medium' ? 6 : 8;

    // Layer 1: Dense inner core
    for (let i = 0; i < coreCount; i++) {
      const angle = (Math.PI * 2 * i) / coreCount + (Math.random() - 0.5) * 0.45;
      const targetRadius = 10 + Math.random() * 38;
      const tex = SMOKE_PUFF_TEXTURES[i % SMOKE_PUFF_TEXTURES.length];
      const sp = this.acquireSmokePuffSprite(
        tank.x,
        tank.y,
        tex,
        31,
        0.1,
        0.35,
        Math.random() * Math.PI * 2,
        SMOKE_CORE_TINTS[i % SMOKE_CORE_TINTS.length],
      );
      puffs.push({
        sprite: sp,
        layer: 'core',
        angle,
        targetRadius,
        angularVel: (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.14),
        driftX: (Math.random() - 0.5) * 5,
        driftY: (Math.random() - 0.5) * 5,
        baseScale: 1.85 + Math.random() * 0.75,
        baseAlpha: 0.78 + Math.random() * 0.1,
        rotSpeed: (Math.random() - 0.5) * 0.45,
        expandDelay: Math.random() * 0.06,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    // Layer 2: Expanding mid billows
    for (let i = 0; i < midCount; i++) {
      const angle = (Math.PI * 2 * i) / midCount + (Math.random() - 0.5) * 0.35;
      const targetRadius = 46 + Math.random() * 44;
      const tex = SMOKE_PUFF_TEXTURES[(i + 1) % SMOKE_PUFF_TEXTURES.length];
      const sp = this.acquireSmokePuffSprite(
        tank.x,
        tank.y,
        tex,
        32,
        0.08,
        0.3,
        Math.random() * Math.PI * 2,
        SMOKE_MID_TINTS[i % SMOKE_MID_TINTS.length],
      );
      puffs.push({
        sprite: sp,
        layer: 'mid',
        angle,
        targetRadius,
        angularVel: (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.18),
        driftX: (Math.random() - 0.5) * 9,
        driftY: (Math.random() - 0.5) * 9,
        baseScale: 1.7 + Math.random() * 0.85,
        baseAlpha: 0.66 + Math.random() * 0.14,
        rotSpeed: (Math.random() - 0.5) * 0.65,
        expandDelay: 0.04 + Math.random() * 0.09,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    // Layer 3: Soft outer wispy halo
    for (let i = 0; i < edgeCount; i++) {
      const angle = (Math.PI * 2 * i) / edgeCount + (Math.random() - 0.5) * 0.4;
      const targetRadius = 82 + Math.random() * 42;
      const tex = i % 3 === 0 ? 'fx_smoke_puff_3' : 'fx_smoke_wisp';
      const sp = this.acquireSmokePuffSprite(
        tank.x,
        tank.y,
        tex,
        33,
        0.05,
        0.35,
        Math.random() * Math.PI * 2,
        SMOKE_EDGE_TINTS[i % SMOKE_EDGE_TINTS.length],
      );
      puffs.push({
        sprite: sp,
        layer: 'edge',
        angle,
        targetRadius,
        angularVel: (Math.random() < 0.5 ? -1 : 1) * (0.24 + Math.random() * 0.22),
        driftX: (Math.random() - 0.5) * 14,
        driftY: (Math.random() - 0.5) * 14,
        baseScale: 2.0 + Math.random() * 1.1,
        baseAlpha: 0.42 + Math.random() * 0.14,
        rotSpeed: (Math.random() - 0.5) * 0.85,
        expandDelay: 0.08 + Math.random() * 0.12,
        pulsePhase: Math.random() * Math.PI * 2,
      });
    }

    this.smokes.push({
      x: tank.x,
      y: tank.y,
      radius: 142,
      life: 7.8,
      maxLife: 7.8,
      wispTimer: 0.25,
      puffs,
    });

    this.playSoundAt('smoke_pop', 0.85, tank.x, tank.y);
    if (tank.isPlayer) {
      this.hud?.showBanner('烟雾弹已释放 · 车体隐蔽中', 1800);
      this.triggerHaptic(18);
    }
  }

  private activateArtillery(tank: TankEntity, targetX?: number, targetY?: number): void {
    if (!tank.alive || tank.merit < 100) return;

    if (tank.isPlayer) {
      if (tank.artilleryUsed >= MAX_PLAYER_ARTILLERY_PER_MATCH) {
        this.hud?.showBanner('本局远程炮击次数已用尽（最多2次）', 1800);
        return;
      }
      tank.artilleryUsed += 1;
    } else {
      if (
        tank.artilleryUsed >= 1 ||
        this.teamAiArtilleryUsed[tank.team] >= MAX_AI_ARTILLERY_PER_TEAM ||
        this.teamAiArtilleryCooldown[tank.team] > 0 ||
        this.arties.some((a) => a.team === tank.team)
      ) {
        return;
      }
      tank.artilleryUsed += 1;
      this.teamAiArtilleryUsed[tank.team] += 1;
      this.teamAiArtilleryCooldown[tank.team] = AI_ARTILLERY_TEAM_COOLDOWN;
    }

    tank.merit = 0;
    tank.meritNotified = false;

    let cx = targetX ?? tank.x + Math.cos(tank.turretAngle) * 340;
    let cy = targetY ?? tank.y + Math.sin(tank.turretAngle) * 340;

    // If player calls artillery while aiming on desktop, target mouse world point; on mobile, target along turret aim or nearest enemy cluster
    if (tank.isPlayer && targetX === undefined) {
      if (!this.touch?.isCoarsePointer() && this.hasMouseAim) {
        const ptr = this.input.activePointer;
        const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
        cx = wp.x;
        cy = wp.y;
      } else {
        // Snap toward nearest enemy along general area if within range, else 320px ahead of turret
        const enemy = this.tanks.find((t) => t.alive && t.team !== tank.team);
        if (enemy && Math.hypot(enemy.x - tank.x, enemy.y - tank.y) < 580) {
          cx = enemy.x;
          cy = enemy.y;
        }
      }
    }

    cx = Phaser.Math.Clamp(cx, 120, WORLD_WIDTH - 120);
    cy = Phaser.Math.Clamp(cy, 120, WORLD_HEIGHT - 120);

    // 6-shell staggered artillery barrage
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = i === 0 ? 10 : 35 + Math.random() * 145;
      const sx = Phaser.Math.Clamp(cx + Math.cos(a) * r, 80, WORLD_WIDTH - 80);
      const sy = Phaser.Math.Clamp(cy + Math.sin(a) * r, 80, WORLD_HEIGHT - 80);
      const delay = 1.0 + i * 0.24;
      const ring = this.acquireArtyRing();
      this.arties.push({
        x: sx,
        y: sy,
        radius: 118,
        delay,
        maxDelay: delay,
        team: tank.team,
        ownerId: tank.id,
        ring,
      });
    }

    this.playSoundAt('artillery_whistle', 0.9, cx, cy);
    if (tank.isPlayer) {
      const remaining = Math.max(0, MAX_PLAYER_ARTILLERY_PER_MATCH - tank.artilleryUsed);
      this.hud?.showBanner(
        remaining > 0
          ? `远程重炮齐射已锁定目标！（剩余 ${remaining} 次）`
          : '远程重炮齐射已锁定目标！（本局次数已用尽）',
        2200,
      );
      this.triggerHaptic([22, 36, 22]);
      this.syncHudNow();
    }
  }

  private updateSmokes(dt: number): void {
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const sm = this.smokes[i];
      sm.life -= dt;
      if (sm.life <= 0) {
        for (const p of sm.puffs) this.releaseSmokePuffSprite(p.sprite);
        this.smokes.splice(i, 1);
        continue;
      }
      const elapsed = sm.maxLife - sm.life;
      const progress = elapsed / sm.maxLife;

      // Ambient drifting perimeter wisps while smoke is active
      sm.wispTimer -= dt;
      if (sm.wispTimer <= 0 && sm.life > 1.4 && this.isNearCamera(sm.x, sm.y, 760)) {
        sm.wispTimer = (this.fxQuality === 'low' ? 0.42 : 0.24) + Math.random() * 0.16;
        const a = Math.random() * Math.PI * 2;
        const r = sm.radius * (0.45 + Math.random() * 0.42);
        const tangent = a + (Math.random() < 0.5 ? 1.2 : -1.2);
        this.spawnParticle(
          sm.x + Math.cos(a) * r,
          sm.y + Math.sin(a) * r,
          'fx_smoke_wisp',
          Math.cos(tangent) * (14 + Math.random() * 16),
          Math.sin(tangent) * (14 + Math.random() * 16),
          0.95 + Math.random() * 0.65,
          1.1,
          2.25,
          SMOKE_WISP_TINTS[Math.floor(Math.random() * SMOKE_WISP_TINTS.length)],
          { drag: 0.9, alphaStart: 0.36, fadeCurve: 'late', depth: 34 },
        );
      }

      for (const p of sm.puffs) {
        p.angle += p.angularVel * dt;
        const localProg = Math.max(0, (progress - p.expandDelay) / Math.max(0.15, 1 - p.expandDelay));
        // Fast billowing expansion curve with smooth ease-out
        const expand = 1 - Math.pow(1 - Math.min(1, localProg * 4.2), 3);

        // Staggered soft dissipation: outer wisps fade earlier & drift wider, core lingers
        let fade = 1;
        if (p.layer === 'edge') {
          fade = sm.life < 2.6 ? Math.max(0, sm.life / 2.6) : 1;
        } else if (p.layer === 'mid') {
          fade = sm.life < 2.0 ? Math.max(0, sm.life / 2.0) : 1;
        } else {
          fade = sm.life < 1.5 ? Math.max(0, sm.life / 1.5) : 1;
        }
        const fadeIn = Math.min(1, localProg * 8);
        const dissipateSpread = p.layer === 'edge' ? 1 + (1 - fade) * 0.28 : 1 + (1 - fade) * 0.12;
        const pulse = 1 + Math.sin(elapsed * 2.2 + p.pulsePhase) * 0.06;

        const curR = p.targetRadius * expand * dissipateSpread;
        const px = sm.x + Math.cos(p.angle) * curR + p.driftX * elapsed * 0.25;
        const py = sm.y + Math.sin(p.angle) * curR + p.driftY * elapsed * 0.25;
        p.sprite.setPosition(px, py);
        p.sprite.rotation += p.rotSpeed * dt;
        p.sprite.setScale(p.baseScale * (0.35 + 0.65 * expand) * pulse * (1 + (1 - fade) * 0.22));
        p.sprite.setAlpha(p.baseAlpha * fadeIn * fade);
      }
    }

    for (const tank of this.tanks) {
      tank.inSmoke = false;
      if (!tank.alive || this.smokes.length === 0) continue;
      for (const sm of this.smokes) {
        const dx = tank.x - sm.x;
        const dy = tank.y - sm.y;
        if (dx * dx + dy * dy <= sm.radius * sm.radius) {
          tank.inSmoke = true;
          break;
        }
      }
    }
  }

  private updateArtillery(dt: number): void {
    for (let i = this.arties.length - 1; i >= 0; i--) {
      const a = this.arties[i];
      a.delay -= dt;

      // Draw pulsing warning reticle on ground
      a.ring.clear();
      const prog = 1 - Math.max(0, a.delay) / a.maxDelay;
      a.ring.fillStyle(0xf0544f, 0.14 + prog * 0.22);
      a.ring.fillCircle(a.x, a.y, a.radius * prog);
      a.ring.lineStyle(3, 0xff5247, 0.9);
      a.ring.strokeCircle(a.x, a.y, a.radius);
      // Crosshair tick lines
      a.ring.lineStyle(2, 0xffd266, 0.8);
      a.ring.beginPath();
      a.ring.moveTo(a.x - 16, a.y);
      a.ring.lineTo(a.x + 16, a.y);
      a.ring.moveTo(a.x, a.y - 16);
      a.ring.lineTo(a.x, a.y + 16);
      a.ring.strokePath();

      if (a.delay <= 0) {
        // Detonate with 4-stage explosion & spatial audio!
        this.spawnStagedExplosion(a.x, a.y, 1.6, 0xff621a, true);
        this.spawnCrater(a.x, a.y, 1.4, 20);
        const { dist, pan } = this.getSpatialAudioParams(a.x, a.y);
        this.audio?.playExplosion(1.0, dist, pan);

        const player = this.getPlayerTank();
        if (player && dist < 540) {
          this.triggerShake(0.22, Math.max(3.5, 10.5 * (1 - dist / 580)), false);
        }

        const owner = this.tankById.get(a.ownerId);
        const splashRad = a.radius + 20;
        const splashRadSq = splashRad * splashRad;

        // Splash damage to enemy tanks & all walls
        for (const t of this.tanks) {
          if (!t.alive || t.team === a.team) continue;
          const dx = t.x - a.x;
          const dy = t.y - a.y;
          const distSq = dx * dx + dy * dy;
          if (distSq <= splashRadSq) {
            const d = Math.sqrt(distSq);
            const falloff = 1 - (d / (a.radius + 45)) * 0.55;
            const hitType: HitType = d < 36 ? 'crit' : 'normal';
            const splashDmg = Math.round(ARTILLERY_BASE_DAMAGE * falloff);
            this.damageTank(t, splashDmg, a.ownerId, hitType, a.x, a.y);
            if (t.isPlayer || owner?.isPlayer) {
              this.audio?.playImpact(hitType, {
                isPlayerTarget: t.isPlayer,
                isPlayerAttacker: Boolean(owner?.isPlayer),
                distancePx: dist,
                pan,
                damage: splashDmg,
              });
            }
          }
        }
        const wallRad = a.radius + 25;
        const wallRadSq = wallRad * wallRad;
        for (const w of this.walls) {
          if (w.state === 2) continue;
          const dx = w.x - a.x;
          const dy = w.y - a.y;
          if (dx * dx + dy * dy <= wallRadSq) {
            this.damageWall(w, ARTILLERY_WALL_DAMAGE);
          }
        }

        this.releaseArtyRing(a.ring);
        this.arties.splice(i, 1);
      }
    }
  }

  private updateCaptureZone(dt: number): void {
    const activeBattle = this.screenState === 'playing' ? this.config.battleType : 'domination';
    if (activeBattle === 'tdm' || activeBattle === 'ctf') {
      this.zoneGraphics.clear();
      return;
    }

    const zone = this.getActiveCaptureZone();
    let blueIn = 0;
    let redIn = 0;
    for (const t of this.tanks) {
      if (!t.alive) continue;
      if (Math.hypot(t.x - zone.x, t.y - zone.y) <= zone.radius) {
        if (t.team === 'blue') {
          blueIn++;
          if (this.screenState === 'playing') this.addMerit(t, dt * 3.2);
        } else {
          redIn++;
        }
      }
    }

    if (blueIn > redIn) {
      this.zoneProgress = Math.min(100, this.zoneProgress + (blueIn - redIn) * 16 * dt);
    } else if (redIn > blueIn) {
      this.zoneProgress = Math.max(-100, this.zoneProgress - (redIn - blueIn) * 16 * dt);
    }

    const prevOwner = this.zoneOwner;
    if (this.zoneProgress >= 99) this.zoneOwner = 'blue';
    else if (this.zoneProgress <= -99) this.zoneOwner = 'red';
    else if (Math.abs(this.zoneProgress) < 10) this.zoneOwner = 'neutral';

    if (this.screenState === 'playing' && prevOwner !== this.zoneOwner && this.zoneOwner !== 'neutral') {
      for (const t of this.tanks) {
        if (!t.alive || t.team !== this.zoneOwner) continue;
        if (Math.hypot(t.x - zone.x, t.y - zone.y) <= zone.radius + 16) {
          t.captures += 1;
        }
      }
      this.hud?.showBanner(
        this.zoneOwner === 'blue'
          ? `我方已占领${zone.label}！持续获取战局积分`
          : `警报：敌方占领了${zone.label}！`,
        2400,
      );
    }

    if (this.screenState === 'playing' && this.zoneOwner !== 'neutral') {
      const rate = activeBattle === 'blitz' ? 5.0 : 2.6;
      this.zoneScoreAccum += dt * rate;
      if (this.zoneScoreAccum >= 1) {
        const pts = Math.floor(this.zoneScoreAccum);
        this.zoneScoreAccum -= pts;
        if (this.zoneOwner === 'blue') this.blueScore += pts;
        else this.redScore += pts;
      }
    }

    this.drawCaptureZone();
  }

  private drawCaptureZone(): void {
    const g = this.zoneGraphics;
    g.clear();
    const activeBattle = this.screenState === 'playing' ? this.config.battleType : 'domination';
    if (activeBattle === 'tdm' || activeBattle === 'ctf') return;

    const { x, y, radius } = this.getActiveCaptureZone();
    const color =
      this.zoneOwner === 'blue'
        ? 0x46a8ff
        : this.zoneOwner === 'red'
          ? 0xf0544f
          : 0xf2a93b;

    g.fillStyle(color, 0.09);
    g.fillCircle(x, y, radius);

    // Dashed tactical ring
    g.lineStyle(4, color, 0.72);
    const segs = 24;
    for (let i = 0; i < segs; i += 2) {
      const a0 = (Math.PI * 2 * i) / segs;
      const a1 = (Math.PI * 2 * (i + 1)) / segs;
      g.beginPath();
      g.arc(x, y, radius, a0, a1);
      g.strokePath();
    }

    // Inner capture progress arc
    if (Math.abs(this.zoneProgress) > 2) {
      const progColor = this.zoneProgress > 0 ? 0x46a8ff : 0xf0544f;
      const frac = Math.abs(this.zoneProgress) / 100;
      g.lineStyle(6, progColor, 0.9);
      g.beginPath();
      g.arc(x, y, radius - 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      g.strokePath();
    }

    // Center cross marker
    g.lineStyle(2, color, 0.55);
    g.strokeCircle(x, y, 22);
    g.beginPath();
    g.moveTo(x - 32, y);
    g.lineTo(x + 32, y);
    g.moveTo(x, y - 32);
    g.lineTo(x, y + 32);
    g.strokePath();
  }

  private updateCtfFlags(dt: number): void {
    for (const side of ['blue', 'red'] as const) {
      const fl = this.ctfFlags[side];
      const base = CTF_BASES[side];
      const enemyTeam: TeamId = side === 'blue' ? 'red' : 'blue';

      if (fl.carrierId) {
        const carrier = this.tanks.find((t) => t.id === fl.carrierId && t.alive);
        if (!carrier) {
          fl.carrierId = null;
          fl.dropTimer = 16;
        } else {
          fl.x = carrier.x;
          fl.y = carrier.y;
          fl.atBase = false;

          // Check if carrier reached their OWN base to score!
          const carrierBase = CTF_BASES[carrier.team];
          if (Math.hypot(carrier.x - carrierBase.x, carrier.y - carrierBase.y) <= carrierBase.radius + 14) {
            if (carrier.team === 'blue') this.blueScore += 1;
            else this.redScore += 1;
            carrier.captures += 1;
            this.addMerit(carrier, 35);
            fl.carrierId = null;
            fl.x = base.x;
            fl.y = base.y;
            fl.atBase = true;
            fl.dropTimer = 0;
            this.hud?.showBanner(
              carrier.team === 'blue'
                ? `${carrier.label} 成功护送敌旗得分！（${this.blueScore} : ${this.redScore}）`
                : `警报：${carrier.label} 夺取我方战旗得分！（${this.blueScore} : ${this.redScore}）`,
              2600,
            );
            this.hud?.addKillFeed(`${carrier.label} 夺旗得分！`, carrier.team);
            this.playSoundAt('ui_click', 0.9, carrier.x, carrier.y);
          }
        }
      } else {
        // Auto-return dropped flag after timeout
        if (!fl.atBase) {
          fl.dropTimer -= dt;
          if (fl.dropTimer <= 0) {
            fl.x = base.x;
            fl.y = base.y;
            fl.atBase = true;
            this.hud?.showBanner(side === 'blue' ? '我方战旗已自动归位' : '敌方战旗已自动归位', 1800);
          }
        }

        // Check pickup by enemy or return by friendly
        for (const t of this.tanks) {
          if (!t.alive) continue;
          if (Math.hypot(t.x - fl.x, t.y - fl.y) <= 46) {
            if (t.team === enemyTeam) {
              fl.carrierId = t.id;
              fl.atBase = false;
              fl.dropTimer = 0;
              this.hud?.showBanner(
                t.team === 'blue'
                  ? `${t.label} 夺取了敌方战旗！护送回蓝方基地！`
                  : `警报：${t.label} 夺走了我方战旗！拦截！`,
                2200,
              );
              break;
            } else if (!fl.atBase) {
              fl.x = base.x;
              fl.y = base.y;
              fl.atBase = true;
              fl.dropTimer = 0;
              this.hud?.showBanner(
                side === 'blue' ? `${t.label} 夺回了我方战旗！` : '敌方战旗已被敌军回收',
                1800,
              );
              break;
            }
          }
        }
      }
    }

    this.drawCtfFlags();
  }

  private drawCtfFlags(): void {
    const g = this.flagGraphics;
    g.clear();
    if (this.screenState !== 'playing' || this.config.battleType !== 'ctf') return;

    for (const side of ['blue', 'red'] as const) {
      const base = CTF_BASES[side];
      const fl = this.ctfFlags[side];
      const col = side === 'blue' ? 0x46a8ff : 0xf0544f;

      // Base capture pad
      g.fillStyle(col, 0.14);
      g.fillCircle(base.x, base.y, base.radius);
      g.lineStyle(3, col, 0.85);
      g.strokeCircle(base.x, base.y, base.radius);

      // Flag marker (either at base, dropped, or elevated over carrier)
      const fx = fl.x;
      const fy = fl.carrierId ? fl.y - 36 : fl.y;
      if (fl.carrierId) {
        g.lineStyle(2.5, 0xffe46b, 0.9);
        g.strokeCircle(fl.x, fl.y, 38);
      }
      // Flag pole
      g.lineStyle(3, 0xf0f3eb, 1);
      g.beginPath();
      g.moveTo(fx, fy + 10);
      g.lineTo(fx, fy - 24);
      g.strokePath();
      // Pennant triangle
      g.fillStyle(col, 1);
      g.beginPath();
      g.moveTo(fx + 1, fy - 24);
      g.lineTo(fx + 22, fy - 16);
      g.lineTo(fx + 1, fy - 8);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.5, 0xffffff, 0.9);
      g.strokePath();
    }
  }

  private drawPlayerAimGuide(player: TankEntity): void {
    const g = this.aimGraphics;
    g.clear();
    if (!player.alive) return;

    const spec = TANK_SPECS[player.archetype];
    const cosA = Math.cos(player.turretAngle);
    const sinA = Math.sin(player.turretAngle);
    const muzzleDist = Math.max(20, spec.muzzleLength - player.recoil);
    const startX = player.x + cosA * (muzzleDist + 4);
    const startY = player.y + sinA * (muzzleDist + 4);

    // Distance to reticle: follows desktop cursor distance cleanly (clamped), fixed comfortable range on touch/gamepad
    let aimDist = 280;
    if (!this.touch?.isCoarsePointer() && this.hasMouseAim) {
      const ptr = this.input.activePointer;
      const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
      const d = Math.hypot(wp.x - startX, wp.y - startY);
      aimDist = Phaser.Math.Clamp(d, 110, 380);
    }

    const ready = player.reloadTimer <= 0;
    const reloadFrac = 1 - Math.min(1, player.reloadTimer / spec.reloadTime);
    const spreadRadius = Phaser.Math.Clamp(Math.tan(player.dispersion) * aimDist + 4.5, 6.5, 36);
    const settled = spreadRadius <= 10.5;
    const color = ready ? (settled ? 0x9dff7a : 0xffe46b) : 0xf0544f;

    // Subtle moving dispersion cone lines when blooming
    if (player.dispersion > 0.022) {
      const coneAlpha = Phaser.Math.Clamp((player.dispersion - 0.022) * 3.8, 0.08, 0.28);
      g.lineStyle(1, color, coneAlpha);
      for (const side of [-1, 1]) {
        const edgeA = player.turretAngle + side * player.dispersion;
        const ex = startX + Math.cos(edgeA) * aimDist;
        const ey = startY + Math.sin(edgeA) * aimDist;
        g.beginPath();
        g.moveTo(startX, startY);
        g.lineTo(ex, ey);
        g.strokePath();
      }
    }

    // Dotted tactical laser sightline from actual muzzle tip
    g.lineStyle(2, color, 0.5);
    for (let d = 0; d < aimDist - spreadRadius - 4; d += 22) {
      const x1 = startX + cosA * d;
      const y1 = startY + sinA * d;
      const segEnd = Math.min(d + 10, aimDist - spreadRadius - 2);
      const x2 = startX + cosA * segEnd;
      const y2 = startY + sinA * segEnd;
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokePath();
    }

    // Dynamic dispersion reticle circle
    const rx = startX + cosA * aimDist;
    const ry = startY + sinA * aimDist;
    g.lineStyle(2, color, ready ? 0.88 : 0.45);
    g.strokeCircle(rx, ry, spreadRadius);

    // Reload progress arc around reticle when reloading
    if (!ready && reloadFrac > 0.02) {
      g.lineStyle(2.5, 0xffe46b, 0.92);
      g.beginPath();
      g.arc(rx, ry, spreadRadius + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reloadFrac);
      g.strokePath();
    }

    // Center pinpoint dot + 4 crisp crosshair ticks
    g.fillStyle(color, 0.95);
    g.fillCircle(rx, ry, 2);
    g.lineStyle(1.5, color, 0.85);
    const tickIn = Math.max(4, spreadRadius - 3);
    const tickOut = spreadRadius + 4;
    g.beginPath();
    g.moveTo(rx - tickOut, ry);
    g.lineTo(rx - tickIn, ry);
    g.moveTo(rx + tickIn, ry);
    g.lineTo(rx + tickOut, ry);
    g.moveTo(rx, ry - tickOut);
    g.lineTo(rx, ry - tickIn);
    g.moveTo(rx, ry + tickIn);
    g.lineTo(rx, ry + tickOut);
    g.strokePath();

    // Distinct hit-confirm marker around reticle (normal / crit / ricochet / kill)
    if (this.hitMarkerTimer > 0) {
      const hmAlpha = Math.min(1, this.hitMarkerTimer / 0.14);
      if (this.hitMarkerType === 'ricochet') {
        // Cool steel-blue glancing deflection chevron
        const inner = 5;
        const outer = 10;
        g.lineStyle(1.8, 0x9ed8ff, hmAlpha * 0.9);
        g.beginPath();
        g.moveTo(rx - outer, ry - inner);
        g.lineTo(rx - inner, ry - outer);
        g.moveTo(rx + inner, ry + outer);
        g.lineTo(rx + outer, ry + inner);
        g.strokePath();
      } else {
        const isKill = this.hitMarkerType === 'kill';
        const isCrit = this.hitMarkerType === 'crit';
        const hmColor = isKill ? 0xff4d42 : isCrit ? 0xffbe3b : 0xfff5c0;
        const inner = 5;
        const outer = isKill ? 15 : isCrit ? 13.5 : 11;
        g.lineStyle(isKill ? 2.8 : isCrit ? 2.4 : 2.0, hmColor, hmAlpha);
        g.beginPath();
        g.moveTo(rx - outer, ry - outer);
        g.lineTo(rx - inner, ry - inner);
        g.moveTo(rx + inner, ry - inner);
        g.lineTo(rx + outer, ry - outer);
        g.moveTo(rx - outer, ry + outer);
        g.lineTo(rx - inner, ry + inner);
        g.moveTo(rx + inner, ry + inner);
        g.lineTo(rx + outer, ry + outer);
        g.strokePath();

        // Extra outer accent ticks for critical hits and kills
        if (isCrit || isKill) {
          const accIn = outer + 2;
          const accOut = outer + 5;
          g.lineStyle(1.8, isKill ? 0xffd86b : 0xffffff, hmAlpha * 0.85);
          g.beginPath();
          g.moveTo(rx - accOut, ry - accOut);
          g.lineTo(rx - accIn, ry - accIn);
          g.moveTo(rx + accIn, ry - accIn);
          g.lineTo(rx + accOut, ry - accOut);
          g.moveTo(rx - accOut, ry + accOut);
          g.lineTo(rx - accIn, ry + accIn);
          g.moveTo(rx + accIn, ry + accIn);
          g.lineTo(rx + accOut, ry + accOut);
          g.strokePath();
        }
      }
    }
  }

  private spawnStagedExplosion(
    x: number,
    y: number,
    scale: number,
    tint: number,
    isTankKill: boolean,
  ): void {
    if (this.nightCombat?.isEnabled()) {
      const flashR = Math.round((isTankKill ? 310 : 210) * Math.max(0.7, scale));
      this.nightCombat.addFlash(
        x,
        y,
        flashR,
        isTankKill ? '255, 118, 34' : '255, 158, 56',
        isTankKill ? 0.92 : 0.78,
        isTankKill ? 0.62 : 0.34,
        1.15,
      );
      // Nearby explosions briefly illuminate tanks caught in the blast glare
      if (this.screenState === 'playing' && isTankKill) {
        for (let i = 0; i < this.tanks.length; i++) {
          const t = this.tanks[i];
          if (!t.alive) continue;
          const dx = t.x - x;
          const dy = t.y - y;
          if (dx * dx + dy * dy <= 240 * 240) {
            if (t.spottedByBlueTimer < 1.1) t.spottedByBlueTimer = 1.1;
            if (t.spottedByRedTimer < 1.1) t.spottedByRedTimer = 1.1;
          }
        }
      }
    }
    if (!this.isNearCamera(x, y, 960)) return;
    if (this.stagedExplosions.length > 18) {
      this.stagedExplosions.shift();
    }
    const exp: StagedExplosion = {
      x,
      y,
      scale,
      tint,
      elapsed: 0,
      stage: 0,
      isTankKill,
    };
    this.stagedExplosions.push(exp);
    // Execute Stage 1 (Flash) immediately on detonation frame
    this.runExplosionStage(exp, 0);
    exp.stage = 1;
  }

  private updateStagedExplosions(dt: number): void {
    for (let i = this.stagedExplosions.length - 1; i >= 0; i--) {
      const exp = this.stagedExplosions[i];
      exp.elapsed += dt;

      // Stage 2: Fireball (0.045s)
      if (exp.stage === 1 && exp.elapsed >= 0.045) {
        this.runExplosionStage(exp, 1);
        exp.stage = 2;
      }
      // Stage 3: Flying Debris & Sparks (0.095s)
      if (exp.stage === 2 && exp.elapsed >= 0.095) {
        this.runExplosionStage(exp, 2);
        exp.stage = 3;
      }
      // Stage 4: Lingering Thick Smoke (0.20s)
      if (exp.stage === 3 && exp.elapsed >= 0.20) {
        this.runExplosionStage(exp, 3);
        exp.stage = 4;
      }
      if (exp.stage >= 4) {
        this.stagedExplosions.splice(i, 1);
      }
    }
  }

  private runExplosionStage(exp: StagedExplosion, stage: number): void {
    const { x, y, scale, tint, isTankKill } = exp;
    const fxMult = this.getFxCountMultiplier(false);

    if (stage === 0) {
      // Stage 1: Crisp bright pixel flash & expanding shockwave ring
      this.spawnParticle(x, y, 'fx_hit_ring', 0, 0, 0.16, 0.55 * scale, 2.15 * scale, 0xfff8cf, {
        drag: 0,
        rotSpeed: 0,
        alphaStart: 0.95,
        depth: 31,
      });
      this.spawnParticle(x, y, 'fx_muzzle', 0, 0, 0.12, 2.05 * scale, 0.45 * scale, 0xffffff, {
        drag: 0,
        rotSpeed: 5,
        alphaStart: 0.95,
        depth: 31,
      });
    } else if (stage === 1) {
      // Stage 2: Multi-puff pixel fireball
      const fireCount = Math.max(2, Math.round((isTankKill ? 6 : 3) * fxMult));
      const firePalette = [0xffffff, 0xffe47a, tint, 0xff5a1a];
      for (let i = 0; i < fireCount; i++) {
        const a = (Math.PI * 2 * i) / fireCount + (Math.random() - 0.5) * 0.5;
        const spd = (24 + Math.random() * 68) * scale;
        this.spawnParticle(
          x + Math.cos(a) * 6 * scale,
          y + Math.sin(a) * 6 * scale,
          'fx_fireball',
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.26 + Math.random() * 0.16,
          0.65 * scale,
          1.45 * scale,
          firePalette[i % firePalette.length],
          { drag: 3.2, alphaStart: 0.92, fadeCurve: 'late', depth: 30 },
        );
      }
    } else if (stage === 2) {
      // Stage 3: Flying charred armor debris + hot spark streaks
      const debrisCount = Math.max(3, Math.round((isTankKill ? 10 : 6) * fxMult));
      for (let i = 0; i < debrisCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (85 + Math.random() * 195) * scale;
        const isMetal = isTankKill && i % 2 === 0;
        this.spawnParticle(
          x,
          y,
          isMetal ? 'fx_debris_metal' : 'fx_spark_streak',
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.32 + Math.random() * 0.34,
          (isMetal ? 0.95 : 0.85) * Math.min(1.25, scale),
          0.25,
          isMetal ? 0xffffff : i % 3 === 0 ? 0xfff0a0 : tint,
          {
            drag: isMetal ? 3.8 : 4.2,
            orientToVel: !isMetal,
            rotSpeed: isMetal ? (Math.random() - 0.5) * 16 : 0,
            depth: 29,
          },
        );
      }
    } else if (stage === 3) {
      // Stage 4: Lingering dark charcoal smoke (moderate alpha/scale so visibility stays clear)
      const smokeCount = Math.max(2, Math.round((isTankKill ? 6 : 3) * fxMult));
      for (let i = 0; i < smokeCount; i++) {
        const a = (Math.PI * 2 * i) / smokeCount + (Math.random() - 0.5) * 0.65;
        const spd = (14 + Math.random() * 40) * scale;
        this.spawnParticle(
          x + Math.cos(a) * 10 * scale,
          y + Math.sin(a) * 10 * scale,
          EXPLOSION_SMOKE_KEYS[i % EXPLOSION_SMOKE_KEYS.length],
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.85 + Math.random() * 0.65,
          0.72 * scale,
          1.62 * scale,
          EXPLOSION_SMOKE_TINTS[i % EXPLOSION_SMOKE_TINTS.length],
          { drag: 1.8, alphaStart: 0.6, fadeCurve: 'late', depth: 28 },
        );
      }
    }
  }

  private spawnArmorHitFx(
    x: number,
    y: number,
    tank: TankEntity,
    shellVx: number,
    shellVy: number,
    hitType: HitType = 'normal',
  ): void {
    if (!this.isNearCamera(x, y, 860)) return;
    const fxMult = this.getFxCountMultiplier(tank.isPlayer);
    const outAngle = Math.atan2(y - tank.y, x - tank.x);
    const inAngle = Math.atan2(shellVy, shellVx);
    const reflectAngle = normalizeAngle(2 * outAngle - (inAngle + Math.PI));

    if (hitType === 'ricochet') {
      // Ricochet: cool silver-cyan metallic spark shower strictly along reflection vector
      this.spawnParticle(x, y, 'fx_hit_ring', 0, 0, 0.11, 0.32, 0.95, 0xb8e6ff, {
        drag: 0,
        rotSpeed: 0,
        alphaStart: 0.85,
        depth: 30,
      });
      // Deflected tracer streak bouncing away
      this.spawnParticle(
        x,
        y,
        'fx_spark_streak',
        Math.cos(reflectAngle) * 420,
        Math.sin(reflectAngle) * 420,
        0.18,
        1.25,
        0.4,
        0xd6f0ff,
        { drag: 2.0, orientToVel: true, depth: 30 },
      );
      const sparkCount = Math.max(3, Math.round(7 * fxMult));
      for (let i = 0; i < sparkCount; i++) {
        const a = reflectAngle + (Math.random() - 0.5) * 0.72;
        const spd = 150 + Math.random() * 210;
        this.spawnParticle(
          x,
          y,
          'fx_spark_streak',
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          0.14 + Math.random() * 0.14,
          0.75,
          0.15,
          i % 2 === 0 ? 0xffffff : 0x9ed8ff,
          { drag: 4.5, orientToVel: true, depth: 29 },
        );
      }
      return;
    }

    const isCrit = hitType === 'crit';

    // Crisp pixel impact flash ring + hot core flash
    this.spawnParticle(
      x,
      y,
      'fx_hit_ring',
      0,
      0,
      isCrit ? 0.18 : 0.13,
      isCrit ? 0.5 : 0.38,
      isCrit ? 1.85 : 1.38,
      isCrit ? 0xffd24d : 0xfff5b5,
      { drag: 0, rotSpeed: 0, alphaStart: 0.95, depth: 30 },
    );
    this.spawnParticle(x, y, 'fx_muzzle', 0, 0, 0.095, isCrit ? 1.3 : 1.0, 0.25, isCrit ? 0xff6b24 : 0xffaa33, {
      drag: 0,
      rotSpeed: 8,
      depth: 30,
    });

    // Directional spark streaks (bright white / gold / orange)
    const sparkPalette = isCrit ? ARMOR_SPARK_PALETTE_CRIT : ARMOR_SPARK_PALETTE_NORM;
    const sparkCount = Math.max(4, Math.round((isCrit ? 14 : 10) * fxMult));
    for (let i = 0; i < sparkCount; i++) {
      const baseDir = i < sparkCount * 0.55 ? reflectAngle : outAngle;
      const spread = (Math.random() - 0.5) * (i < sparkCount * 0.55 ? 0.95 : 1.8);
      const a = baseDir + spread;
      const spd = (isCrit ? 175 : 140) + Math.random() * 225;
      this.spawnParticle(
        x,
        y,
        'fx_spark_streak',
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.16 + Math.random() * 0.2,
        (isCrit ? 1.0 : 0.85) + Math.random() * 0.4,
        0.15,
        sparkPalette[i % sparkPalette.length],
        { drag: 4.2, orientToVel: true, depth: 29 },
      );
    }

    // Armor debris chips + hot pixel embers splashing off impact point
    const debrisCount = Math.max(2, Math.round((isCrit ? 8 : 5) * fxMult));
    for (let i = 0; i < debrisCount; i++) {
      const a = outAngle + (Math.random() - 0.5) * 2.2;
      const spd = 75 + Math.random() * 145;
      const isChunk = i % 2 === 0;
      this.spawnParticle(
        x,
        y,
        isChunk ? 'fx_debris_metal' : 'fx_pixel_small',
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.24 + Math.random() * 0.24,
        isChunk ? (isCrit ? 0.95 : 0.78) : 1.2,
        0.3,
        isChunk ? 0xffffff : isCrit ? 0xffd24d : 0xff7b24,
        { drag: 3.6, rotSpeed: (Math.random() - 0.5) * 14, depth: 29 },
      );
    }

    // Small rising/drifting armor hit smoke wisps
    const wispCount = Math.max(1, Math.round((isCrit ? 4 : 3) * fxMult));
    for (let i = 0; i < wispCount; i++) {
      const a = outAngle + (Math.random() - 0.5) * 1.4;
      const spd = 18 + Math.random() * 44;
      this.spawnParticle(
        x + Math.cos(a) * 4,
        y + Math.sin(a) * 4,
        'fx_smoke_wisp',
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.46 + Math.random() * 0.28,
        0.42,
        1.1,
        ARMOR_WISP_COLORS[i % ARMOR_WISP_COLORS.length],
        { drag: 2.1, alphaStart: 0.62, fadeCurve: 'late', depth: 28 },
      );
    }
  }

  private spawnRubbleCrushFx(tank: TankEntity): void {
    const spec = TANK_SPECS[tank.archetype];
    const r = spec.bodyRadius;
    const cosH = Math.cos(tank.hullAngle);
    const sinH = Math.sin(tank.hullAngle);
    const perpX = -sinH;
    const perpY = cosH;
    const movingReverse = tank.forwardSpeed < -6;
    const dirSign = movingReverse ? -1 : 1;
    const ejectBaseAngle = movingReverse ? tank.hullAngle : tank.hullAngle + Math.PI;
    const chipCount = this.fxQuality === 'low' ? 1 : 2;

    // Kick gravel chips and pixel dust clouds from both left & right treads synced to travel direction
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const side = sIdx === 0 ? -1 : 1;
      const tx = tank.x - cosH * (r * 0.35 * dirSign) + perpX * (side * r * 0.68);
      const ty = tank.y - sinH * (r * 0.35 * dirSign) + perpY * (side * r * 0.68);

      for (let i = 0; i < chipCount; i++) {
        const kickAngle = ejectBaseAngle + side * (0.35 + Math.random() * 0.65) + (Math.random() - 0.5) * 0.35;
        const spd = (45 + Math.random() * 95) * (tank.isBraking ? 1.2 : 1.0);
        const useChip = i === 0;
        this.spawnParticle(
          tx + (Math.random() - 0.5) * 6,
          ty + (Math.random() - 0.5) * 6,
          useChip ? 'fx_gravel' : 'fx_pixel_small',
          Math.cos(kickAngle) * spd,
          Math.sin(kickAngle) * spd,
          0.26 + Math.random() * 0.24,
          useChip ? 0.72 + Math.random() * 0.38 : 1.0,
          0.3,
          GRAVEL_COLORS[Math.floor(Math.random() * GRAVEL_COLORS.length)],
          { drag: 4.5, rotSpeed: (Math.random() - 0.5) * 14, depth: 9 },
        );
      }

      const dustAngle = ejectBaseAngle + side * 0.22 + (Math.random() - 0.5) * 0.45;
      const dustSpd = 18 + Math.random() * 34;
      this.spawnParticle(
        tx,
        ty,
        Math.random() < 0.65 ? 'fx_smoke_wisp' : 'fx_smoke_puff_2',
        Math.cos(dustAngle) * dustSpd,
        Math.sin(dustAngle) * dustSpd,
        0.45 + Math.random() * 0.3,
        tank.isBraking ? 0.52 : 0.42,
        tank.isBraking ? 1.32 : 1.15,
        RUBBLE_DUST_COLORS[Math.floor(Math.random() * RUBBLE_DUST_COLORS.length)],
        { drag: 2.2, alphaStart: tank.isBraking ? 0.66 : 0.56, fadeCurve: 'late', depth: 8 },
      );
    }
  }

  private spawnTrackDustTrail(tank: TankEntity): void {
    const spec = TANK_SPECS[tank.archetype];
    const r = spec.bodyRadius;
    const cosH = Math.cos(tank.hullAngle);
    const sinH = Math.sin(tank.hullAngle);
    const perpX = -sinH;
    const perpY = cosH;
    const speedRatio = Math.min(1.25, Math.hypot(tank.vx, tank.vy) / Math.max(80, spec.moveSpeed));
    const isPivoting = Math.abs(tank.forwardSpeed) < 10 && Math.abs(tank.hullAngularVel) > 0.35;
    const movingReverse = tank.forwardSpeed < -6;
    const brakeBoost = tank.isBraking ? 1.32 : 1.0;

    const seasonPal = SEASON_DUST_PALETTES[this.currentSeason] ?? SEASON_DUST_PALETTES.spring;
    const dustPalette = seasonPal.dust;
    const speckColor = seasonPal.speck;

    const sideCount = this.fxQuality === 'low' ? 1 : 2;
    const singleSide = Math.random() < 0.5 ? -1 : 1;
    for (let sIdx = 0; sIdx < sideCount; sIdx++) {
      const side = sideCount === 1 ? singleSide : sIdx === 0 ? -1 : 1;
      // Forward kicks dust from rear sprockets; reverse kicks dust from front sprockets;
      // pivot turning kicks dust from opposing ends of left/right tracks
      const trackLongSign = isPivoting
        ? (tank.hullAngularVel >= 0 ? -side : side) * 0.45
        : movingReverse
          ? -0.72
          : 0.78;
      const tx = tank.x - cosH * (r * trackLongSign) + perpX * (side * spec.trackOffsetY * 0.92);
      const ty = tank.y - sinH * (r * trackLongSign) + perpY * (side * spec.trackOffsetY * 0.92);
      const baseEject = isPivoting
        ? tank.hullAngle + (trackLongSign >= 0 ? Math.PI : 0) + side * 0.45
        : movingReverse
          ? tank.hullAngle + side * 0.16
          : tank.hullAngle + Math.PI + side * 0.14;
      const ejectAngle = baseEject + (Math.random() - 0.5) * 0.48;
      const spd = (12 + Math.random() * 22) * (0.7 + speedRatio * 0.55) * brakeBoost;
      const tint = dustPalette[Math.floor(Math.random() * dustPalette.length)];
      this.spawnParticle(
        tx + (Math.random() - 0.5) * 3,
        ty + (Math.random() - 0.5) * 3,
        Math.random() < 0.72 ? 'fx_smoke_wisp' : 'fx_smoke_puff_2',
        Math.cos(ejectAngle) * spd,
        Math.sin(ejectAngle) * spd,
        (0.38 + Math.random() * 0.24) * (tank.isBraking ? 1.15 : 1.0),
        (0.28 + speedRatio * 0.12) * brakeBoost,
        (0.78 + speedRatio * 0.26) * brakeBoost,
        tint,
        {
          drag: 2.3,
          alphaStart: Math.min(0.65, (0.34 + speedRatio * 0.12) * brakeBoost),
          fadeCurve: 'late',
          depth: 7,
        },
      );

      // Subtle kicked-up pixel dirt/snow grit behind treads on high/medium quality
      if (this.fxQuality !== 'low' && Math.random() < (this.fxQuality === 'high' ? 0.55 : 0.3)) {
        const chipSpd = (28 + Math.random() * 48) * brakeBoost;
        this.spawnParticle(
          tx,
          ty,
          'fx_pixel_small',
          Math.cos(ejectAngle + (Math.random() - 0.5) * 0.5) * chipSpd,
          Math.sin(ejectAngle + (Math.random() - 0.5) * 0.5) * chipSpd,
          0.22 + Math.random() * 0.16,
          0.85,
          0.3,
          speckColor,
          { drag: 4.0, depth: 8 },
        );
      }
    }
  }

  private spawnImpactSparks(
    x: number,
    y: number,
    tint: number,
    count: number,
    dirAngle?: number,
  ): void {
    const scaled = Math.max(2, Math.round(count * this.getFxCountMultiplier(false)));
    for (let i = 0; i < scaled; i++) {
      const a =
        dirAngle !== undefined
          ? dirAngle + (Math.random() - 0.5) * 1.6
          : Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 165;
      const isStreak = dirAngle !== undefined && i % 2 === 0;
      this.spawnParticle(
        x,
        y,
        isStreak ? 'fx_spark_streak' : 'fx_pixel',
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.18 + Math.random() * 0.2,
        isStreak ? 0.8 : 0.9,
        0.2,
        i % 3 === 0 ? 0xfff2a6 : tint,
        { drag: 3.6, orientToVel: isStreak },
      );
    }
  }

  private spawnCrater(x: number, y: number, scale: number, lifeSec = 18): void {
    this.spawnDecal(x, y, 'fx_crater', scale, Math.random() * Math.PI * 2, 0.78, 2, lifeSec, 0.62);
  }

  private spawnTankWreckage(x: number, y: number, hullAngle: number, turretAngle: number): void {
    // Burnt hull silhouette remains on scorch mark (subdued alpha so live tanks pop above wrecks)
    this.spawnDecal(x, y, 'fx_wreckage_hull', 1.05, hullAngle, 0.72, 3, 15, 0.58);
    // Detached blown-off turret slightly offset (skipped on Low FX for extra lean 8V8 perf)
    if (this.fxQuality !== 'low') {
      const blowA = turretAngle + (Math.random() - 0.5) * 2.2;
      const dist = 16 + Math.random() * 14;
      this.spawnDecal(
        x + Math.cos(blowA) * dist,
        y + Math.sin(blowA) * dist,
        'fx_wreckage_turret',
        1.0,
        turretAngle + (Math.random() - 0.5) * 1.8,
        0.68,
        3,
        13.5,
        0.55,
      );
    }
  }

  private spawnDecal(
    x: number,
    y: number,
    key: string,
    scale: number,
    rotation: number,
    baseAlpha: number,
    depth: number,
    maxLife: number,
    fadeStartRatio: number,
  ): void {
    const maxDecals = FX_BUDGETS[this.fxQuality].maxDecals;
    while (this.decals.length >= maxDecals) {
      const old = this.decals.shift();
      if (old) this.releaseDecalSprite(old.sprite);
    }
    const sp = this.acquireDecalSprite(x, y, key, scale, rotation, baseAlpha, depth);
    this.decals.push({
      sprite: sp,
      life: maxLife,
      maxLife,
      baseAlpha,
      fadeStartRatio,
    });
  }

  private updateDecals(dt: number): void {
    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.releaseDecalSprite(d.sprite);
        this.decals.splice(i, 1);
        continue;
      }
      const prog = 1 - d.life / d.maxLife;
      if (prog > d.fadeStartRatio) {
        const fadeFrac = (prog - d.fadeStartRatio) / Math.max(0.05, 1 - d.fadeStartRatio);
        d.sprite.setAlpha(d.baseAlpha * Math.max(0, 1 - fadeFrac));
      }
    }
  }

  // ================= OBJECT POOLS & PERFORMANCE CAPS =================

  private acquireShellSprite(x: number, y: number, rotation: number): Phaser.GameObjects.Image {
    while (this.shellPool.length > 0) {
      const recycled = this.shellPool.pop()!;
      if (recycled.scene) {
        recycled
          .setPosition(x, y)
          .setRotation(rotation)
          .setScale(1.15)
          .setDepth(20)
          .setVisible(true)
          .setActive(true);
        return recycled;
      }
    }
    return this.add.image(x, y, 'fx_shell').setRotation(rotation).setScale(1.15).setDepth(20);
  }

  private releaseShellSprite(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.shellPool.length < 64) {
      this.shellPool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private acquireSmokePuffSprite(
    x: number,
    y: number,
    key: string,
    depth: number,
    alpha: number,
    scale: number,
    rotation: number,
    tint: number,
  ): Phaser.GameObjects.Image {
    while (this.smokePuffPool.length > 0) {
      const recycled = this.smokePuffPool.pop()!;
      if (recycled.scene) {
        recycled
          .setTexture(key)
          .setPosition(x, y)
          .setDepth(depth)
          .setAlpha(alpha)
          .setScale(scale)
          .setRotation(rotation)
          .setTint(tint)
          .setVisible(true)
          .setActive(true);
        return recycled;
      }
    }
    return this.add
      .image(x, y, key)
      .setDepth(depth)
      .setAlpha(alpha)
      .setScale(scale)
      .setRotation(rotation)
      .setTint(tint);
  }

  private releaseSmokePuffSprite(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.smokePuffPool.length < 130) {
      this.smokePuffPool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private acquireArtyRing(): Phaser.GameObjects.Graphics {
    while (this.artyRingPool.length > 0) {
      const recycled = this.artyRingPool.pop()!;
      if (recycled.scene) {
        recycled.clear().setDepth(24).setVisible(true).setActive(true);
        return recycled;
      }
    }
    return this.add.graphics().setDepth(24);
  }

  private releaseArtyRing(g: Phaser.GameObjects.Graphics): void {
    if (!g.scene) return;
    g.clear().setVisible(false).setActive(false);
    if (this.artyRingPool.length < 24) {
      this.artyRingPool.push(g);
    } else {
      g.destroy();
    }
  }

  private acquireTrackSprite(
    x: number,
    y: number,
    rotation: number,
    alpha: number,
  ): Phaser.GameObjects.Image {
    while (this.trackPool.length > 0) {
      const recycled = this.trackPool.pop()!;
      if (recycled.scene) {
        recycled.setPosition(x, y).setRotation(rotation).setAlpha(alpha).setDepth(2).setVisible(true).setActive(true);
        return recycled;
      }
    }
    return this.add.image(x, y, 'fx_tread').setRotation(rotation).setAlpha(alpha).setDepth(2);
  }

  private releaseTrackSprite(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.trackPool.length < 220) {
      this.trackPool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private acquireDecalSprite(
    x: number,
    y: number,
    key: string,
    scale: number,
    rotation: number,
    alpha: number,
    depth: number,
  ): Phaser.GameObjects.Image {
    while (this.decalPool.length > 0) {
      const recycled = this.decalPool.pop()!;
      if (recycled.scene) {
        recycled
          .setTexture(key)
          .setPosition(x, y)
          .setScale(scale)
          .setRotation(rotation)
          .setAlpha(alpha)
          .setDepth(depth)
          .clearTint()
          .setVisible(true)
          .setActive(true);
        return recycled;
      }
    }
    return this.add.image(x, y, key).setScale(scale).setRotation(rotation).setAlpha(alpha).setDepth(depth);
  }

  private releaseDecalSprite(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.decalPool.length < 120) {
      this.decalPool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private acquireParticleSprite(
    x: number,
    y: number,
    key: string,
    depth: number,
    scale: number,
    alpha: number,
    tint: number,
  ): Phaser.GameObjects.Image {
    while (this.particlePool.length > 0) {
      const recycled = this.particlePool.pop()!;
      if (recycled.scene) {
        recycled
          .setTexture(key)
          .setPosition(x, y)
          .setDepth(depth)
          .setScale(scale)
          .setAlpha(alpha)
          .setRotation(0)
          .setTint(tint)
          .setVisible(true)
          .setActive(true);
        return recycled;
      }
    }
    return this.add.image(x, y, key).setDepth(depth).setScale(scale).setAlpha(alpha).setTint(tint);
  }

  private releaseParticleSprite(sp: Phaser.GameObjects.Image): void {
    if (!sp.scene) return;
    sp.setVisible(false).setActive(false);
    if (this.particlePool.length < 360) {
      this.particlePool.push(sp);
    } else {
      sp.destroy();
    }
  }

  private acquireFloatingText(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize: string,
  ): Phaser.GameObjects.Text {
    while (this.floatingTextPool.length > 0) {
      const recycled = this.floatingTextPool.pop()!;
      if (recycled.scene) {
        recycled
          .setPosition(x, y)
          .setText(label)
          .setStyle({
            fontFamily: 'TacMono, PixelDisplay, Noto Sans SC, sans-serif',
            fontSize,
            fontStyle: 'bold',
            color,
            stroke: '#0c100d',
            strokeThickness: 4,
          })
          .setAlpha(1)
          .setScale(1)
          .setDepth(42)
          .setVisible(true)
          .setActive(true);
        return recycled;
      }
    }
    return this.add
      .text(x, y, label, {
        fontFamily: 'TacMono, PixelDisplay, Noto Sans SC, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
        stroke: '#0c100d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(42);
  }

  private releaseFloatingText(txt: Phaser.GameObjects.Text): void {
    if (!txt.scene) return;
    txt.setVisible(false).setActive(false);
    if (this.floatingTextPool.length < 28) {
      this.floatingTextPool.push(txt);
    } else {
      txt.destroy();
    }
  }

  private enforceFxCaps(): void {
    const budget = FX_BUDGETS[this.fxQuality];
    while (this.particles.length > budget.maxParticles) {
      const old = this.particles.shift();
      if (old) this.releaseParticleSprite(old.sprite);
    }
    while (this.decals.length > budget.maxDecals) {
      const old = this.decals.shift();
      if (old) this.releaseDecalSprite(old.sprite);
    }
    while (this.tracks.length > budget.maxTracks) {
      const old = this.tracks.shift();
      if (old) this.releaseTrackSprite(old);
    }
    while (this.floatingTexts.length > budget.maxTexts) {
      const old = this.floatingTexts.shift();
      if (old) this.releaseFloatingText(old.text);
    }
  }

  private isNearCamera(x: number, y: number, maxDist: number): boolean {
    if (!this.cameras?.main) return true;
    const cam = this.cameras.main;
    const cx = cam.scrollX + cam.width / 2;
    const cy = cam.scrollY + cam.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  private getFxCountMultiplier(isPlayer: boolean): number {
    const base = FX_BUDGETS[this.fxQuality].countMult;
    const modeScale = !isPlayer && this.config.mode === '8v8' ? 0.78 : 1.0;
    return base * modeScale;
  }

  private spawnParticle(
    x: number,
    y: number,
    key: string,
    vx: number,
    vy: number,
    life: number,
    startScale: number,
    endScale: number,
    tint: number,
    opts?: {
      drag?: number;
      rotSpeed?: number;
      rotation?: number;
      orientToVel?: boolean;
      alphaStart?: number;
      fadeCurve?: 'linear' | 'late';
      depth?: number;
    },
  ): void {
    const maxParticles = FX_BUDGETS[this.fxQuality].maxParticles;
    if (this.particles.length >= maxParticles) {
      // Recycle oldest particle so critical new flashes/sparks still appear cleanly
      const old = this.particles.shift();
      if (old) this.releaseParticleSprite(old.sprite);
    }
    const sp = this.acquireParticleSprite(
      x,
      y,
      key,
      opts?.depth ?? 28,
      startScale,
      opts?.alphaStart ?? 1,
      tint,
    );
    if (opts?.rotation !== undefined) {
      sp.setRotation(opts.rotation);
    } else if (opts?.orientToVel && (vx !== 0 || vy !== 0)) {
      sp.setRotation(Math.atan2(vy, vx));
    }
    this.particles.push({
      sprite: sp,
      vx,
      vy,
      drag: opts?.drag ?? 3.2,
      life,
      maxLife: life,
      startScale,
      endScale,
      rotSpeed: opts?.orientToVel ? 0 : opts?.rotSpeed ?? (Math.random() - 0.5) * 6,
      orientToVel: opts?.orientToVel,
      alphaStart: opts?.alphaStart ?? 1,
      fadeCurve: opts?.fadeCurve ?? 'linear',
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.releaseParticleSprite(p.sprite);
        this.particles.splice(i, 1);
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      if (p.orientToVel) {
        if (Math.abs(p.vx) + Math.abs(p.vy) > 1) {
          p.sprite.setRotation(Math.atan2(p.vy, p.vx));
        }
      } else {
        p.sprite.rotation += p.rotSpeed * dt;
      }
      p.sprite.setScale(Phaser.Math.Linear(p.startScale, p.endScale, t));
      const baseAlpha = p.alphaStart ?? 1;
      const fade = p.fadeCurve === 'late' ? Math.max(0, 1 - Math.pow(t, 1.8)) : 1 - t;
      p.sprite.setAlpha(baseAlpha * fade);
    }
  }

  private setTankVisible(tank: TankEntity, vis: boolean): void {
    tank.shadow.setVisible(vis);
    tank.ring.setVisible(vis);
    tank.leftTrack.setVisible(vis);
    tank.rightTrack.setVisible(vis);
    tank.hull.setVisible(vis);
    tank.headlights.setVisible(vis);
    tank.taillights.setVisible(vis);
    tank.reverselights.setVisible(vis && tank.isReversing);
    tank.turretShadow.setVisible(vis);
    tank.turret.setVisible(vis);
    tank.playerChevron?.setVisible(vis && this.showDirectionAssist);
    tank.hpBg.setVisible(vis);
    tank.hpFill.setVisible(vis);
    tank.nameText.setVisible(vis);
  }

  private syncTankVisuals(tank: TankEntity): void {
    if (!tank.alive) return;

    const spec = TANK_SPECS[tank.archetype];
    const cosH = Math.cos(tank.hullAngle);
    const sinH = Math.sin(tank.hullAngle);
    const perpX = -sinH;
    const perpY = cosH;

    // Subtle heavy-tank suspension pitch (accel/brake squat) & road-rumble bobbing
    const speedRatio = Math.min(1.15, Math.hypot(tank.vx, tank.vy) / Math.max(80, spec.moveSpeed));
    const bobAmp = tank.onRubble ? 1.05 : 0.22 + speedRatio * 0.62;
    const bobY = Math.sin(tank.bobPhase) * bobAmp;
    const pitchShift = tank.suspPitch * 2.1;
    const pitchScaleX = 1 + tank.suspPitch * 0.028;
    const pitchScaleY = 1 - Math.abs(tank.suspPitch) * 0.012 + Math.cos(tank.bobPhase * 0.5) * speedRatio * 0.008;

    const hullKickX = tank.recoilDirX * tank.hullRecoil + cosH * pitchShift;
    const hullKickY = tank.recoilDirY * tank.hullRecoil + sinH * pitchShift + bobY;
    const recoilX = -Math.cos(tank.turretAngle) * tank.recoil + hullKickX;
    const recoilY = -Math.sin(tank.turretAngle) * tank.recoil + hullKickY;

    // Animated left & right track belts tucked flush along hull sides
    const trackLat = spec.trackOffsetY;
    const trackBaseX = tank.x + tank.recoilDirX * tank.hullRecoil;
    const trackBaseY = tank.y + tank.recoilDirY * tank.hullRecoil;
    tank.leftTrack
      .setPosition(trackBaseX - perpX * trackLat, trackBaseY - perpY * trackLat)
      .setRotation(tank.hullAngle);
    tank.rightTrack
      .setPosition(trackBaseX + perpX * trackLat, trackBaseY + perpY * trackLat)
      .setRotation(tank.hullAngle);

    tank.shadow
      .setPosition(tank.x + tank.recoilDirX * tank.hullRecoil + 6, tank.y + tank.recoilDirY * tank.hullRecoil + 7)
      .setRotation(tank.hullAngle);
    tank.ring.setPosition(tank.x, tank.y);
    const hullPosX = tank.x + hullKickX;
    const hullPosY = tank.y + hullKickY;
    tank.hull
      .setPosition(hullPosX, hullPosY)
      .setRotation(tank.hullAngle)
      .setScale(spec.hullScale * pitchScaleX, spec.hullScale * pitchScaleY);

    // Hull-mounted warm-white front headlights, red rear taillights, and white reverse lights
    const frontOffset = spec.trackLength * 0.44;
    const rearOffset = spec.trackLength * 0.44;
    const lightScaleY = (spec.trackOffsetY / 19.5) * pitchScaleY;
    tank.headlights
      .setPosition(hullPosX + cosH * frontOffset, hullPosY + sinH * frontOffset)
      .setRotation(tank.hullAngle)
      .setScale(1.0, lightScaleY);
    tank.taillights
      .setPosition(hullPosX - cosH * rearOffset, hullPosY - sinH * rearOffset)
      .setRotation(tank.hullAngle)
      .setScale(tank.isBraking ? 1.18 : 1.0, lightScaleY);
    tank.reverselights
      .setPosition(hullPosX - cosH * (rearOffset - 1), hullPosY - sinH * (rearOffset - 1))
      .setRotation(tank.hullAngle)
      .setScale(1.0, lightScaleY);

    const turretScaleX = spec.turretScale * (1 + tank.suspPitch * 0.015);
    tank.turretShadow
      .setPosition(tank.x + recoilX + 4.5, tank.y + recoilY + 5.5)
      .setRotation(tank.turretAngle)
      .setScale(turretScaleX * 1.04, spec.turretScale * 1.04);
    tank.turret
      .setPosition(tank.x + recoilX, tank.y + recoilY)
      .setRotation(tank.turretAngle)
      .setScale(turretScaleX, spec.turretScale);

    // Semi-transparent golden-yellow hull-front directional triangle marker (rotates independently with hull!)
    if (tank.playerChevron) {
      const chevDist = spec.trackLength * 0.5 + 14;
      tank.playerChevron
        .setPosition(hullPosX + cosH * chevDist, hullPosY + sinH * chevDist)
        .setRotation(tank.hullAngle);
    }

    // Stealth alpha inside smoke + Fog of War + Night Combat visibility enforcement
    const hiddenByFog =
      tank.team === 'red' &&
      this.screenState === 'playing' &&
      this.fogOfWar?.isEnabled() &&
      !this.fogOfWar.isVisibleToTeam('blue', tank.x, tank.y);
    const hiddenByNight =
      tank.team === 'red' &&
      this.screenState === 'playing' &&
      this.nightCombat?.isEnabled() &&
      tank.spottedByBlueTimer <= 0;
    const hiddenBySmoke = tank.team === 'red' && tank.inSmoke && this.screenState === 'playing';
    const hiddenFromPlayer = hiddenByFog || hiddenByNight || hiddenBySmoke;

    if (hiddenByFog || hiddenByNight) {
      this.setTankVisible(tank, false);
      return;
    } else if (!tank.hull.visible) {
      this.setTankVisible(tank, true);
    }

    const alpha = hiddenBySmoke ? 0.14 : tank.inSmoke ? 0.52 : 1.0;
    tank.leftTrack.setAlpha(alpha);
    tank.rightTrack.setAlpha(alpha);
    tank.hull.setAlpha(alpha);
    tank.headlights.setAlpha(hiddenBySmoke ? 0.08 : tank.isPlayer ? alpha * 0.96 : alpha * 0.78);
    tank.taillights.setAlpha(
      hiddenBySmoke ? 0.08 : tank.isBraking ? alpha : alpha * (tank.isPlayer ? 0.86 : 0.7),
    );
    tank.reverselights
      .setVisible(!hiddenBySmoke && tank.isReversing)
      .setAlpha(tank.inSmoke ? 0.65 : 0.96);
    tank.turretShadow.setAlpha(hiddenBySmoke ? 0.06 : tank.inSmoke ? 0.30 : 0.62);
    tank.turret.setAlpha(alpha);
    tank.ring.setAlpha(hiddenFromPlayer ? 0 : 1);
    if (tank.playerChevron) {
      const showAssist = !hiddenFromPlayer && this.showDirectionAssist;
      tank.playerChevron
        .setVisible(showAssist)
        .setAlpha(showAssist ? (tank.inSmoke ? 0.45 : 0.68) : 0);
    }
    tank.shadow.setAlpha(hiddenBySmoke ? 0.08 : 0.72);

    const showBar = !hiddenFromPlayer;
    tank.hpBg.setVisible(showBar).setPosition(tank.x, tank.y - TANK_HP_BAR_OFFSET_Y);
    tank.hpFill
      .setVisible(showBar)
      .setPosition(tank.x - TANK_HP_BAR_WIDTH / 2, tank.y - TANK_HP_BAR_OFFSET_Y)
      .setDisplaySize(Math.max(0, TANK_HP_BAR_WIDTH * (tank.hp / tank.maxHp)), TANK_HP_BAR_HEIGHT);
    tank.nameText.setVisible(showBar).setPosition(tank.x, tank.y - TANK_NAME_OFFSET_Y);
  }

  private spawnFloatingText(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize = '13px',
    popScale = 1.22,
  ): void {
    const maxTexts = FX_BUDGETS[this.fxQuality].maxTexts;
    while (this.floatingTexts.length >= maxTexts) {
      const old = this.floatingTexts.shift();
      if (old) this.releaseFloatingText(old.text);
    }
    const text = this.acquireFloatingText(x, y, label, color, fontSize);
    text.setScale(popScale);
    this.floatingTexts.push({
      text,
      vx: (Math.random() - 0.5) * 18,
      vy: -44,
      life: 0.78,
      maxLife: 0.78,
      baseScale: 1.0,
      popScale,
    });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.releaseFloatingText(ft.text);
        this.floatingTexts.splice(i, 1);
        continue;
      }
      const prog = 1 - ft.life / ft.maxLife;
      ft.text.x += ft.vx * dt * (1 - prog);
      ft.text.y += ft.vy * dt * (1 - prog * 0.58);
      // Punchy pop-in settle during first 20% of lifetime
      const scaleProg = Math.min(1, prog / 0.2);
      ft.text.setScale(Phaser.Math.Linear(ft.popScale, ft.baseScale, scaleProg));
      ft.text.setAlpha(prog < 0.58 ? 1 : Math.max(0, 1 - (prog - 0.58) / 0.42));
    }
  }

  private triggerShake(duration: number, intensity: number, isDirectPlayerEvent = true): void {
    if (this.shakeSettingMult <= 0.01) return;
    // Prevent continuous ambient shaking from nearby 8V8 explosions
    if (!isDirectPlayerEvent) {
      const now = performance.now();
      if (now - this.lastAmbientShakeMs < 240) return;
      this.lastAmbientShakeMs = now;
    }
    const scaledDur = Math.min(0.32, duration);
    const scaledInt = Math.min(13.5, intensity * this.shakeSettingMult);
    if (scaledDur >= this.shakeTime || scaledInt > this.shakeIntensity) {
      this.shakeMaxTime = Math.max(0.05, scaledDur);
    }
    this.shakeTime = Math.min(0.32, Math.max(this.shakeTime, scaledDur));
    this.shakeIntensity = Math.min(13.5, Math.max(this.shakeIntensity, scaledInt));
  }

  private triggerHaptic(pattern: number | number[]): void {
    if (this.shakeSettingMult <= 0.01) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const now = performance.now();
    if (now - this.lastHapticMs < 55) return;
    this.lastHapticMs = now;
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported or blocked vibration
    }
  }

  private getSpatialAudioParams(x: number, y: number): { dist: number; pan: number } {
    const listener = this.getPlayerTank();
    const lx = listener
      ? listener.x
      : this.cameras?.main
        ? this.cameras.main.scrollX + this.cameras.main.width / 2
        : WORLD_WIDTH / 2;
    const ly = listener
      ? listener.y
      : this.cameras?.main
        ? this.cameras.main.scrollY + this.cameras.main.height / 2
        : WORLD_HEIGHT / 2;
    const dx = x - lx;
    const dy = y - ly;
    const dist = Math.hypot(dx, dy);
    const pan = Phaser.Math.Clamp(dx / 520, -0.88, 0.88);
    return { dist, pan };
  }

  private playSoundAt(name: Parameters<AudioManager['play']>[0], vol: number, x: number, y: number): void {
    if (!this.audio) return;
    const { dist, pan } = this.getSpatialAudioParams(x, y);
    this.audio.play(name, vol, dist, pan);
  }

  public forceFinishMatch(): void {
    if (this.screenState === 'playing') {
      this.finishMatch();
    }
  }

  private finishMatch(): void {
    if (this.matchSettled) return;
    this.matchSettled = true;
    this.screenState = 'gameover';
    this.mouseDown = false;
    this.audio?.updateEngine(false, 0, 0);
    this.audio?.updateWeatherAmbient('clear', false);
    this.touch?.setPlayingVisible(false);

    const player = this.getPlayerTank();
    const participants: MatchParticipantStats[] = this.tanks.map((t) => {
      const score = computeParticipantScore({
        kills: t.kills,
        assists: t.assists,
        damage: t.damageDealt,
        captures: t.captures,
        deaths: t.deaths,
      });
      return {
        id: t.id,
        name: t.label,
        team: t.team,
        isPlayer: t.isPlayer,
        archetype: t.archetype,
        kills: t.kills,
        assists: t.assists,
        deaths: t.deaths,
        damage: Math.round(t.damageDealt),
        captures: t.captures,
        score,
        isMvp: false,
      };
    });

    const input: MatchEndInput = {
      victory: this.blueScore > this.redScore,
      draw: this.blueScore === this.redScore,
      blueScore: this.blueScore,
      redScore: this.redScore,
      season: this.config.season,
      battleType: this.config.battleType,
      mode: this.config.mode,
      aiDifficulty: this.config.aiDifficulty,
      fogOfWar: this.config.fogOfWar,
      nightMode: this.config.nightMode,
      durationSec: Math.max(1, Math.round(this.matchElapsed)),
      playerTank: player?.archetype ?? this.config.p1Tank,
      participants,
    };

    if (this.onMatchFinishedCb) {
      const summary = this.onMatchFinishedCb(input);
      if (summary.victory) {
        this.audio?.playVictoryFanfare();
      } else if (!summary.draw) {
        this.audio?.playDefeatStinger();
      }
      if (summary.leveledUp) {
        window.setTimeout(() => this.audio?.playLevelUpChime(), 650);
      }
      if (summary.newlyUnlockedAchievements.length > 0) {
        window.setTimeout(() => this.audio?.playAchievementUnlock(), 1100);
      }
      this.hud?.showGameOver(summary);
    }
  }

  private syncHudNow(): void {
    const player = this.getPlayerTank();
    if (!player || !this.hud) return;
    const spec = TANK_SPECS[player.archetype];
    const effectiveReload = spec.reloadTime * (this.config.battleType === 'blitz' ? 0.72 : 1.0);
    const reloadProgress = 1 - Math.min(1, player.reloadTimer / effectiveReload);
    const artilleryRemaining = Math.max(0, MAX_PLAYER_ARTILLERY_PER_MATCH - player.artilleryUsed);
    const carryingFlag =
      this.config.battleType === 'ctf' && this.ctfFlags.red.carrierId === player.id;
    const fogOn = this.fogOfWar?.isEnabled() ?? false;
    const nightOn = this.nightCombat?.isEnabled() ?? false;

    const data: HudUpdateData = {
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.targetScore,
      timeRemaining: this.timeRemaining,
      battleType: this.config.battleType,
      mode: this.config.mode,
      season: this.config.season,
      activeWeather: this.weatherSystem?.getActiveWeather() ?? 'clear',
      zoneOwner: this.zoneOwner,
      zoneProgress: this.zoneProgress,
      activeZoneIndex: this.activeZoneIndex,
      fogSnapshot: fogOn ? this.fogOfWar.getBlueSnapshot() : undefined,
      nightMode: nightOn,
      ctfFlags:
        this.config.battleType === 'ctf'
          ? [
              {
                team: 'blue',
                x: this.ctfFlags.blue.x,
                y: this.ctfFlags.blue.y,
                carried: this.ctfFlags.blue.carrierId !== null,
                atBase: this.ctfFlags.blue.atBase,
              },
              {
                team: 'red',
                x: this.ctfFlags.red.x,
                y: this.ctfFlags.red.y,
                carried: this.ctfFlags.red.carrierId !== null,
                atBase: this.ctfFlags.red.atBase,
              },
            ]
          : undefined,
      player: {
        tank: player.archetype,
        hp: player.hp,
        maxHp: player.maxHp,
        reloadProgress,
        smokeCooldown: player.smokeCooldown,
        merit: player.merit,
        artilleryRemaining,
        artilleryMax: MAX_PLAYER_ARTILLERY_PER_MATCH,
        inSmoke: player.inSmoke,
        alive: player.alive,
        respawnTimer: player.respawnTimer,
        carryingFlag,
        speedKmh: player.alive ? player.speedKmh : 0,
        maxKmh: spec.driving.maxKmh,
        gear: player.alive ? player.driveGear : 'neutral',
        isBraking: player.alive ? player.isBraking : false,
        drivingMode: this.drivingMode,
      },
      minimapTanks: this.tanks.map((t) => ({
        x: t.x,
        y: t.y,
        team: t.team,
        isPlayer: t.isPlayer,
        alive: t.alive,
        inSmoke:
          t.inSmoke ||
          (fogOn && t.team === 'red' && !this.fogOfWar.isVisibleToTeam('blue', t.x, t.y)) ||
          (nightOn && t.team === 'red' && t.spottedByBlueTimer <= 0),
      })),
      minimapWalls: this.walls.map((w) => ({
        x: w.x,
        y: w.y,
        size: w.size,
        intact: w.state !== 2,
      })),
      minimapSmokes: this.smokes.map((s) => ({
        x: s.x,
        y: s.y,
        radius: s.radius,
      })),
      minimapArties: this.arties.map((a) => ({
        x: a.x,
        y: a.y,
        radius: a.radius,
      })),
    };

    this.hud.updateHud(data);
    this.touch?.updateAbilityVisuals(
      player.smokeCooldown,
      player.merit,
      player.inSmoke,
      artilleryRemaining,
      MAX_PLAYER_ARTILLERY_PER_MATCH,
      reloadProgress,
      player.reloadTimer,
      player.alive,
    );
  }

  public getDebugState(): GameDebugState {
    const player = this.getPlayerTank();
    const artilleryUsed = player?.artilleryUsed ?? 0;
    const nightSpottedEnemies = this.tanks.filter(
      (t) => t.alive && t.team === 'red' && t.spottedByBlueTimer > 0,
    ).length;
    return {
      screen: this.screenState,
      score: this.blueScore,
      blueScore: this.blueScore,
      redScore: this.redScore,
      targetScore: this.targetScore,
      timeRemaining: Math.round(this.timeRemaining * 10) / 10,
      mode: this.config.mode,
      battleType: this.config.battleType,
      season: this.config.season,
      weather: this.config.weather,
      activeWeather: this.weatherSystem?.getActiveWeather() ?? 'clear',
      aiDifficulty: this.config.aiDifficulty,
      fogOfWar: this.config.fogOfWar,
      nightMode: this.config.nightMode,
      nightSpottedEnemies,
      tankCount: this.tanks.length,
      lives: player?.alive ? 1 : 0,
      zoneOwner: this.zoneOwner,
      destructiblesRemaining: this.walls.filter((w) => w.state !== 2).length,
      drivingMode: this.drivingMode,
      showDirectionAssist: this.showDirectionAssist,
      player: {
        x: Math.round(player?.x ?? 0),
        y: Math.round(player?.y ?? 0),
        hp: Math.round(player?.hp ?? 0),
        maxHp: player?.maxHp ?? 0,
        tank: player?.archetype ?? this.config.p1Tank,
        merit: Math.round(player?.merit ?? 0),
        artilleryUsed,
        artilleryRemaining: Math.max(0, MAX_PLAYER_ARTILLERY_PER_MATCH - artilleryUsed),
        artilleryMax: MAX_PLAYER_ARTILLERY_PER_MATCH,
        dispersion: Math.round((player?.dispersion ?? 0) * 1000) / 1000,
        turretAngle: Math.round((player?.turretAngle ?? 0) * 1000) / 1000,
        hullAngle: Math.round((player?.hullAngle ?? 0) * 1000) / 1000,
        hullAngularVel: Math.round((player?.hullAngularVel ?? 0) * 1000) / 1000,
        forwardSpeed: Math.round((player?.forwardSpeed ?? 0) * 10) / 10,
        speedKmh: player?.speedKmh ?? 0,
        gear: player?.driveGear ?? 'neutral',
        isReversing: player?.isReversing ?? false,
        isBraking: player?.isBraking ?? false,
        smokeReady: (player?.smokeCooldown ?? 1) <= 0,
        kills: player?.kills ?? 0,
        inSmoke: player?.inSmoke ?? false,
        skin: player?.skin ?? this.playerSkin,
      },
    };
  }
}
