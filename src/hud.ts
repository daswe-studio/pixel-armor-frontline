import {
  ACHIEVEMENT_LIST,
  ACHIEVEMENT_MAP,
  AVATAR_LIST,
  AVATAR_MAP,
  AvatarId,
  CareerSaveData,
  createDefaultCareerSave,
  exportCareerJson,
  formatPlayTime,
  getAchievementProgress,
  getLevelProgress,
  getMilitaryRank,
  getMostUsedTank,
  MatchSummaryResult,
  MAX_MATCH_HISTORY,
  parseImportedCareerJson,
  renderAvatarSvg,
  renderMedalSvg,
  renderRankSvg,
  sanitizeNickname,
  SKIN_LIST,
  SKIN_MAP,
  SkinId,
  TITLE_LIST,
  TITLE_MAP,
  TitleId,
} from './careerData';
import { FogGridSnapshot } from './fogOfWar';
import {
  BLITZ_ZONES,
  CAPTURE_ZONE,
  CTF_BASES,
  SEASON_MAPS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './mapData';
import { pixelIcon, PixelIconName } from './pixelIcons';
import { getTankSkinCanvas, renderSkinSwatchSvg } from './skinRenderer';
import {
  AI_DIFFICULTY_META,
  BATTLE_TYPE_META,
  BattleType,
  DEFAULT_GAME_SETTINGS,
  DriveGear,
  DrivingMode,
  GameConfig,
  GameMode,
  GameSettings,
  isValidAiDifficulty,
  isValidBattleType,
  isValidDrivingMode,
  isValidFxQuality,
  isValidGameMode,
  isValidSeasonId,
  isValidTankId,
  isValidTouchUiMode,
  isValidWeatherMode,
  QuickCommandId,
  ScreenState,
  SEASON_META,
  SeasonId,
  TANK_LIST,
  TANK_SPECS,
  TankArchetypeId,
  TeamId,
  WEATHER_META,
  WeatherMode,
  WeatherType,
} from './types';

export interface MinimapTankInfo {
  x: number;
  y: number;
  team: TeamId;
  isPlayer: boolean;
  alive: boolean;
  inSmoke: boolean;
}

export interface MinimapWallInfo {
  x: number;
  y: number;
  size: number;
  intact: boolean;
}

export interface MinimapSmokeInfo {
  x: number;
  y: number;
  radius: number;
}

export interface MinimapArtyInfo {
  x: number;
  y: number;
  radius: number;
}

export interface MinimapFlagInfo {
  team: TeamId;
  x: number;
  y: number;
  carried: boolean;
  atBase: boolean;
}

export interface HudUpdateData {
  blueScore: number;
  redScore: number;
  targetScore: number;
  timeRemaining: number;
  battleType: BattleType;
  mode: GameMode;
  season: SeasonId;
  activeWeather: WeatherType;
  zoneOwner: TeamId | 'neutral';
  zoneProgress: number; // -100 red .. +100 blue
  activeZoneIndex: number; // used in blitz mode
  fogSnapshot?: FogGridSnapshot;
  nightMode?: boolean;
  ctfFlags?: MinimapFlagInfo[];
  player: {
    tank: TankArchetypeId;
    hp: number;
    maxHp: number;
    reloadProgress: number; // 0..1
    smokeCooldown: number;
    merit: number;
    artilleryRemaining: number;
    artilleryMax: number;
    inSmoke: boolean;
    alive: boolean;
    respawnTimer: number;
    carryingFlag: boolean;
    speedKmh: number;
    maxKmh: number;
    gear: DriveGear;
    isBraking: boolean;
    drivingMode: DrivingMode;
  };
  minimapTanks: MinimapTankInfo[];
  minimapWalls: MinimapWallInfo[];
  minimapSmokes: MinimapSmokeInfo[];
  minimapArties: MinimapArtyInfo[];
}

type LobbyTabId = 'tanks' | 'map' | 'career' | 'settings';
type CareerSubTabId = 'profile' | 'history' | 'achievements' | 'skins' | 'save';
type TitleView = 'home' | 'subpage' | 'about';

const SUBPAGE_TITLES: Record<LobbyTabId, string> = {
  tanks: '战车车库',
  map: '快速对战 · 地图配置',
  career: '生涯档案',
  settings: '游戏设置',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class HudController {
  private titleScreen = document.getElementById('title-screen')!;
  private hudScreen = document.getElementById('hud-screen')!;
  private gameoverScreen = document.getElementById('gameover-screen')!;

  // Dynamic Pixel-Art Main Menu DOM refs
  private menuContinueBtn = document.getElementById('btn-menu-continue') as HTMLButtonElement;
  private menuContinueTitleEl = document.getElementById('mm-continue-title')!;
  private menuContinueSubEl = document.getElementById('mm-continue-sub')!;
  private menuQuickBtn = document.getElementById('btn-menu-quick') as HTMLButtonElement;
  private menuQuickSubEl = document.getElementById('mm-quick-sub')!;
  private menuGarageBtn = document.getElementById('btn-menu-garage') as HTMLButtonElement;
  private menuGarageSubEl = document.getElementById('mm-garage-sub')!;
  private menuCareerBtn = document.getElementById('btn-menu-career') as HTMLButtonElement;
  private menuCareerSubEl = document.getElementById('mm-career-sub')!;
  private menuSettingsBtn = document.getElementById('btn-menu-settings') as HTMLButtonElement;
  private menuSettingsSubEl = document.getElementById('mm-settings-sub')!;
  private menuAboutBtn = document.getElementById('btn-menu-about') as HTMLButtonElement;
  private menuLiveEnvEl = document.getElementById('mm-live-env')!;
  private menuMuteBtn = document.getElementById('btn-mm-mute') as HTMLButtonElement;
  private backMainMenuBtn = document.getElementById('btn-back-main-menu') as HTMLButtonElement;
  private aboutBackBtn = document.getElementById('btn-about-back') as HTMLButtonElement;
  private subpageTitleEl = document.getElementById('subpage-title-text')!;

  private modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
  private battleTypeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-battle]'));
  private seasonButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-season]'));
  private weatherButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-weather]'));
  private aiDiffButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-ai-diff]'));
  private fogButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-fog-of-war]'));
  private nightModeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-night-mode]'));
  private bgmVolButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-bgm-vol]'));
  private sfxVolButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-sfx-vol]'));
  private engineSfxButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-engine-sfx]'));
  private drivingModeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-driving-mode]'));
  private dirAssistButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-dir-assist]'));
  private touchModeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-touch-mode]'));
  private stickSizeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stick-size]'));
  private stickOpacityButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stick-opacity]'));
  private stickSensButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-stick-sens]'));
  private shakeIntensityButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-shake-intensity]'),
  );
  private fxQualityButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-fx-quality]'));

  private lobbyTabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-lobby-tab]'));
  private careerSubButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-career-sub]'));
  private panelTanksEl = document.getElementById('panel-tanks')!;
  private panelMapEl = document.getElementById('panel-map')!;
  private panelCareerEl = document.getElementById('panel-career')!;
  private panelSettingsEl = document.getElementById('panel-settings')!;
  private lobbySummaryTextEl = document.getElementById('lobby-summary-text')!;
  private tabTankTagEl = document.getElementById('tab-tank-tag')!;
  private tabMapTagEl = document.getElementById('tab-map-tag')!;
  private tabCareerTagEl = document.getElementById('tab-career-tag')!;
  private tabSettingsTagEl = document.getElementById('tab-settings-tag')!;
  private settingBgmValEl = document.getElementById('setting-bgm-val')!;
  private settingSfxValEl = document.getElementById('setting-sfx-val')!;
  private settingEngineValEl = document.getElementById('setting-engine-val')!;
  private settingDriveValEl = document.getElementById('setting-drive-val')!;
  private settingDirAssistValEl = document.getElementById('setting-dir-assist-val')!;
  private settingTouchValEl = document.getElementById('setting-touch-val')!;
  private settingStickSizeValEl = document.getElementById('setting-stick-size-val')!;
  private settingStickOpacityValEl = document.getElementById('setting-stick-opacity-val')!;
  private settingStickSensValEl = document.getElementById('setting-stick-sens-val')!;
  private settingShakeValEl = document.getElementById('setting-shake-val')!;
  private settingFxValEl = document.getElementById('setting-fx-val')!;
  private guideDesktopTextEl = document.getElementById('guide-desktop-text');
  private guideTouchTextEl = document.getElementById('guide-touch-text');
  private tankSpotlightEl = document.getElementById('tank-spotlight')!;
  private setupHintEl = document.getElementById('setup-hint')!;
  private tankGrid = document.getElementById('tank-grid')!;
  private controlsSummaryText = document.getElementById('controls-summary-text')!;
  private startBtn = document.getElementById('btn-start') as HTMLButtonElement;
  private damageVignetteEl = document.getElementById('damage-vignette')!;
  private lowHpVignetteEl = document.getElementById('low-hp-vignette')!;
  private damageDirLayerEl = document.getElementById('damage-dir-layer')!;
  private damageDirSlots: Array<{ el: HTMLElement; timer: number | null }> = [];
  private damageDirCursor = 0;

  // Header Profile Badge & Career DOM refs
  private profileBadgeBtn = document.getElementById('lobby-profile-badge') as HTMLButtonElement;
  private badgeAvatarEl = document.getElementById('badge-avatar')!;
  private badgeNicknameEl = document.getElementById('badge-nickname')!;
  private badgeLevelEl = document.getElementById('badge-level')!;
  private badgeXpFillEl = document.getElementById('badge-xp-fill')!;

  private careerSubProfileEl = document.getElementById('career-sub-profile')!;
  private careerSubHistoryEl = document.getElementById('career-sub-history')!;
  private careerSubAchEl = document.getElementById('career-sub-achievements')!;
  private careerSubSkinsEl = document.getElementById('career-sub-skins')!;
  private careerSubSaveEl = document.getElementById('career-sub-save')!;
  private careerHistoryCountEl = document.getElementById('career-history-count')!;
  private careerHistoryListEl = document.getElementById('career-history-list')!;
  private careerAchCountEl = document.getElementById('career-ach-count')!;
  private careerSkinCountEl = document.getElementById('career-skin-count')!;
  private careerAvatarMainEl = document.getElementById('career-avatar-main')!;
  private careerNicknameInput = document.getElementById('career-nickname-input') as HTMLInputElement;
  private saveNicknameBtn = document.getElementById('btn-save-nickname') as HTMLButtonElement;
  private careerRankBadgeEl = document.getElementById('career-rank-badge')!;
  private careerTitleBadgeEl = document.getElementById('career-title-badge')!;
  private careerTitleGridEl = document.getElementById('career-title-grid')!;
  private careerLevelLabelEl = document.getElementById('career-level-label')!;
  private careerXpLabelEl = document.getElementById('career-xp-label')!;
  private careerXpFillEl = document.getElementById('career-xp-fill')!;
  private careerAvatarGridEl = document.getElementById('career-avatar-grid')!;
  private careerAvatarNoteEl = document.getElementById('career-avatar-note')!;
  private careerStatsGridEl = document.getElementById('career-stats-grid')!;
  private careerMostTankEl = document.getElementById('career-most-tank')!;
  private careerAchGridEl = document.getElementById('career-ach-grid')!;
  private careerSkinsGridEl = document.getElementById('career-skins-grid')!;
  private exportSaveBtn = document.getElementById('btn-export-save') as HTMLButtonElement;
  private importSaveTextBtn = document.getElementById('btn-import-save-text') as HTMLButtonElement;
  private importSaveFileBtn = document.getElementById('btn-import-save-file') as HTMLButtonElement;
  private saveFileInput = document.getElementById('career-save-file-input') as HTMLInputElement;
  private saveTextarea = document.getElementById('career-save-textarea') as HTMLTextAreaElement;
  private saveFeedbackEl = document.getElementById('career-save-feedback')!;

  private scoreBlueEl = document.getElementById('score-blue')!;
  private scoreRedEl = document.getElementById('score-red')!;
  private matchTimerEl = document.getElementById('match-timer')!;
  private zoneStatusEl = document.getElementById('zone-status')!;
  private minimapCaptionEl = document.getElementById('minimap-caption')!;
  private muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
  private menuBtn = document.getElementById('btn-menu') as HTMLButtonElement;
  private killFeedEl = document.getElementById('kill-feed')!;
  private bannerEl = document.getElementById('tactical-banner')!;
  private streakBannerEl = document.getElementById('streak-banner')!;
  private streakTitleEl = document.getElementById('streak-title')!;
  private streakSubEl = document.getElementById('streak-sub')!;
  private streakTimer: number | null = null;
  private radioCmdBarEl = document.getElementById('radio-cmd-bar')!;
  private radioToggleBtn = document.getElementById('radio-cmd-toggle') as HTMLButtonElement;
  private radioCaretEl = document.getElementById('radio-cmd-caret')!;
  private radioCmdButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-radio-cmd]'));
  private radioToastEl = document.getElementById('radio-toast')!;
  private radioToastSenderEl = document.getElementById('radio-toast-sender')!;
  private radioToastMsgEl = document.getElementById('radio-toast-msg')!;
  private radioToastTimer: number | null = null;
  private radioCooldownTimer: number | null = null;

  private p1NameEl = document.getElementById('p1-name')!;
  private p1HpTextEl = document.getElementById('p1-hp-text')!;
  private p1HpBarEl = document.getElementById('p1-hp-bar')!;
  private p1ReloadBarEl = document.getElementById('p1-reload-bar')!;
  private p1GearBadgeEl = document.getElementById('p1-gear-badge')!;
  private p1SpeedValEl = document.getElementById('p1-speed-val')!;
  private p1DriveModeEl = document.getElementById('p1-drive-mode')!;
  private p1SmokeBtn = document.getElementById('p1-smoke-btn') as HTMLButtonElement;
  private p1SmokeStateEl = document.getElementById('p1-smoke-state')!;
  private p1ArtyBtn = document.getElementById('p1-arty-btn') as HTMLButtonElement;
  private p1ArtyKeyEl = document.getElementById('p1-arty-key')!;
  private p1ArtyStateEl = document.getElementById('p1-arty-state')!;

  private goCardEl = document.getElementById('go-card')!;
  private goTitleEl = document.getElementById('go-title')!;
  private goSubtitleEl = document.getElementById('go-subtitle')!;
  private goGradeEl = document.getElementById('go-grade')!;
  private goCombatScoreEl = document.getElementById('go-combat-score')!;
  private goMvpCardEl = document.getElementById('go-mvp-card')!;
  private goMvpNameEl = document.getElementById('go-mvp-name')!;
  private goMvpTankEl = document.getElementById('go-mvp-tank')!;
  private goMvpStatsEl = document.getElementById('go-mvp-stats')!;
  private goScoreEl = document.getElementById('go-score')!;
  private goKillsEl = document.getElementById('go-kills')!;
  private goDamageEl = document.getElementById('go-damage')!;
  private goRankEl = document.getElementById('go-rank')!;
  private goXpLevelEl = document.getElementById('go-xp-level')!;
  private goXpGainEl = document.getElementById('go-xp-gain')!;
  private goLevelupTagEl = document.getElementById('go-levelup-tag')!;
  private goXpFillEl = document.getElementById('go-xp-fill')!;
  private goXpDetailEl = document.getElementById('go-xp-detail')!;
  private goUnlocksEl = document.getElementById('go-unlocks')!;
  private goTeamBlueScoreEl = document.getElementById('go-team-blue-score')!;
  private goTeamRedScoreEl = document.getElementById('go-team-red-score')!;
  private goTeamBlueBodyEl = document.getElementById('go-team-blue-body')!;
  private goTeamRedBodyEl = document.getElementById('go-team-red-body')!;
  private rematchBtn = document.getElementById('btn-rematch') as HTMLButtonElement;
  private backTitleBtn = document.getElementById('btn-back-title') as HTMLButtonElement;

  private minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private minimapCtx = this.minimapCanvas.getContext('2d')!;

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

  private settings: GameSettings = { ...DEFAULT_GAME_SETTINGS };
  private career: CareerSaveData = createDefaultCareerSave();
  private muted = false;
  private isReady = false;

  private bannerTimer: number | null = null;
  private damageFlashTimer: number | null = null;
  private activeTitleView: TitleView = 'home';
  private activeLobbyTab: LobbyTabId = 'tanks';
  private activeCareerSub: CareerSubTabId = 'profile';
  private hasPriorSession = false;
  private spotlightSkinReqId = 0;
  private isCoarse = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0;

  // Garage HD Interactive Turntable state
  private showcaseCanvas: HTMLCanvasElement | null = null;
  private showcaseCtx: CanvasRenderingContext2D | null = null;
  private showcaseAngleEl: HTMLElement | null = null;
  private showcaseAutoBtn: HTMLButtonElement | null = null;
  private showcaseModeBtn: HTMLButtonElement | null = null;
  private showcaseHullImg: HTMLImageElement | HTMLCanvasElement | null = null;
  private showcaseTurretImg: HTMLImageElement | HTMLCanvasElement | null = null;
  private showcaseHullAngle = -0.35;
  private showcaseTurretOffset = 0.22;
  private showcaseAngularVel = 0;
  private showcaseAutoRotate = true;
  private showcaseTurretMode = false;
  private showcaseDragging = false;
  private showcaseLastPointerX = 0;
  private showcaseRafId: number | null = null;
  private showcaseLastTs = 0;
  private showcaseTime = 0;

  private callbacks: {
    onStart: (cfg: GameConfig) => void;
    onBackToTitle: () => void;
    onToggleMute: () => boolean;
    onSmoke: () => void;
    onArtillery: () => void;
    onQuickCommand?: (cmd: QuickCommandId) => void;
    onConfigChange: (cfg: GameConfig) => void;
    onSettingsChange?: (settings: GameSettings) => void;
    onPreviewEnvChange?: (season: SeasonId, weather: WeatherMode, nightMode: boolean) => void;
    onUiClick: () => void;
    onCareerNicknameChange?: (nickname: string) => void;
    onCareerAvatarChange?: (avatarId: AvatarId) => void;
    onCareerSkinChange?: (skinId: SkinId) => void;
    onCareerTitleChange?: (titleId: TitleId) => void;
    onCareerImport?: (data: CareerSaveData) => void;
  };

  constructor(callbacks: HudController['callbacks']) {
    this.callbacks = callbacks;
    this.hydratePixelIcons();
    this.initDamageDirSlots();
    this.renderTankCards();
    this.bindEvents();
    this.updateMuteLabel(false);
    this.menuBtn.innerHTML = `${pixelIcon('retreat', 'px-icon-sm')}<span>撤退</span>`;
    this.setRadioBarCollapsed(this.isCoarse);
    this.setTitleView('home');
    this.syncConfigUI();
    this.syncSettingsUI();
    this.syncCareerUI();
  }

  private initDamageDirSlots(): void {
    this.damageDirLayerEl.innerHTML = '';
    this.damageDirSlots = [];
    for (let i = 0; i < 4; i++) {
      const slot = document.createElement('div');
      slot.className = 'damage-dir-slot';
      // Crisp pixel-art chevron arrow pointing outward toward attacker (right = 0 rad)
      slot.innerHTML = `
        <svg class="damage-dir-chevron" viewBox="0 0 10 22" shape-rendering="crispEdges">
          <rect x="0" y="2" width="2" height="18" fill="#ff3b30" opacity="0.55"/>
          <rect x="2" y="0" width="2" height="22" fill="#ff5447"/>
          <rect x="4" y="3" width="2" height="16" fill="#ff7d59"/>
          <rect x="6" y="6" width="2" height="10" fill="#ffd27d"/>
          <rect x="8" y="9" width="2" height="4" fill="#ffffff"/>
        </svg>
      `;
      this.damageDirLayerEl.appendChild(slot);
      this.damageDirSlots.push({ el: slot, timer: null });
    }
  }

  public markHasPriorSession(): void {
    if (this.hasPriorSession) return;
    this.hasPriorSession = true;
    this.syncMainMenuSubtitles();
  }

  public setTitleView(view: TitleView, tab?: LobbyTabId): void {
    this.activeTitleView = view;
    this.titleScreen.dataset.titleView = view;
    if (view === 'subpage' && tab) {
      this.setLobbyTab(tab);
    }
    this.titleScreen.scrollTop = 0;
    this.syncShowcaseLoop();
  }

  public getTitleView(): TitleView {
    return this.activeTitleView;
  }

  public setCareerData(career: CareerSaveData): void {
    this.career = career;
    if (career.stats.matchesPlayed > 0) {
      this.hasPriorSession = true;
    }
    this.syncCareerUI();
    this.renderTankSpotlight();
    this.syncMainMenuSubtitles();
  }

  private hydratePixelIcons(): void {
    const slots = document.querySelectorAll<HTMLElement>('[data-px-icon]');
    slots.forEach((slot) => {
      const name = slot.dataset.pxIcon as PixelIconName | undefined;
      if (!name) return;
      const size = slot.dataset.pxSize === 'sm' ? 'px-icon-sm' : slot.dataset.pxSize === 'lg' ? 'px-icon-lg' : 'px-icon';
      slot.innerHTML = pixelIcon(name, size);
    });
  }

  public setConfig(cfg: Partial<GameConfig>): void {
    const next: GameConfig = { ...this.config };
    if (isValidGameMode(cfg.mode)) next.mode = cfg.mode;
    if (isValidBattleType(cfg.battleType)) next.battleType = cfg.battleType;
    if (isValidSeasonId(cfg.season)) next.season = cfg.season;
    if (isValidWeatherMode(cfg.weather)) next.weather = cfg.weather;
    if (isValidTankId(cfg.p1Tank)) next.p1Tank = cfg.p1Tank;
    if (isValidAiDifficulty(cfg.aiDifficulty)) next.aiDifficulty = cfg.aiDifficulty;
    if (typeof cfg.fogOfWar === 'boolean') next.fogOfWar = cfg.fogOfWar;
    if (typeof cfg.nightMode === 'boolean') next.nightMode = cfg.nightMode;
    const envChanged =
      next.season !== this.config.season ||
      next.weather !== this.config.weather ||
      next.nightMode !== this.config.nightMode;
    this.config = next;
    this.syncConfigUI();
    if (envChanged) {
      this.callbacks.onPreviewEnvChange?.(this.config.season, this.config.weather, this.config.nightMode);
    }
  }

  public getConfig(): GameConfig {
    return { ...this.config };
  }

  public setSettings(next: Partial<GameSettings>): void {
    const updated: GameSettings = { ...this.settings };
    if (typeof next.bgmVolume === 'number' && Number.isFinite(next.bgmVolume)) {
      updated.bgmVolume = Math.max(0, Math.min(1, next.bgmVolume));
    }
    if (typeof next.sfxVolume === 'number' && Number.isFinite(next.sfxVolume)) {
      updated.sfxVolume = Math.max(0, Math.min(1, next.sfxVolume));
    }
    if (typeof next.engineSfx === 'boolean') {
      updated.engineSfx = next.engineSfx;
    }
    if (isValidDrivingMode(next.drivingMode)) {
      updated.drivingMode = next.drivingMode;
    }
    if (typeof next.showDirectionAssist === 'boolean') {
      updated.showDirectionAssist = next.showDirectionAssist;
    }
    if (isValidTouchUiMode(next.touchMode)) {
      updated.touchMode = next.touchMode;
    }
    if (typeof next.shakeIntensity === 'number' && Number.isFinite(next.shakeIntensity)) {
      updated.shakeIntensity = Math.max(0, Math.min(1.5, next.shakeIntensity));
    }
    if (isValidFxQuality(next.fxQuality)) {
      updated.fxQuality = next.fxQuality;
    }
    if (typeof next.joystickSize === 'number' && Number.isFinite(next.joystickSize)) {
      updated.joystickSize = Math.max(0.8, Math.min(1.25, next.joystickSize));
    }
    if (typeof next.joystickOpacity === 'number' && Number.isFinite(next.joystickOpacity)) {
      updated.joystickOpacity = Math.max(0.45, Math.min(1.0, next.joystickOpacity));
    }
    if (typeof next.joystickSensitivity === 'number' && Number.isFinite(next.joystickSensitivity)) {
      updated.joystickSensitivity = Math.max(0.65, Math.min(1.45, next.joystickSensitivity));
    }
    this.settings = updated;
    this.syncSettingsUI();
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public setReady(): void {
    this.isReady = true;
    this.startBtn.disabled = false;
    this.startBtn.removeAttribute('data-gate');
    this.startBtn.innerHTML = `${pixelIcon('play', 'px-icon-lg')}<span>开始战斗</span>`;

    this.menuContinueBtn.disabled = false;
    this.menuContinueBtn.removeAttribute('data-gate');
    this.menuContinueTitleEl.textContent = this.hasPriorSession ? '再次出击' : '开始游戏';
  }

  public setScreen(screen: ScreenState): void {
    this.titleScreen.classList.toggle('hidden', screen !== 'title');
    this.hudScreen.classList.toggle('hidden', screen !== 'playing');
    this.gameoverScreen.classList.toggle('hidden', screen !== 'gameover');
    this.lowHpVignetteEl.classList.remove('active');
    this.damageVignetteEl.classList.remove('flash', 'flash-heavy');
    this.streakBannerEl.classList.remove('show', 'multi');
    this.radioToastEl.classList.remove('show', 'priority-gold');
    if (this.radioToastTimer !== null) {
      window.clearTimeout(this.radioToastTimer);
      this.radioToastTimer = null;
    }
    this.radioCmdBarEl.classList.remove('on-cooldown');
    if (this.radioCooldownTimer !== null) {
      window.clearTimeout(this.radioCooldownTimer);
      this.radioCooldownTimer = null;
    }
    for (const slot of this.damageDirSlots) {
      if (slot.timer !== null) {
        window.clearTimeout(slot.timer);
        slot.timer = null;
      }
      slot.el.style.opacity = '0';
      slot.el.classList.remove('active');
    }
    if (screen === 'title') {
      this.setTitleView('home');
    } else if (screen === 'playing') {
      this.hasPriorSession = true;
      this.killFeedEl.innerHTML = '';
      this.bannerEl.classList.remove('show');
    }
    this.syncShowcaseLoop();
  }

  public updateMuteLabel(muted: boolean): void {
    this.muted = muted;
    const labelHtml = muted
      ? `${pixelIcon('sound_off', 'px-icon-sm')}<span>音效: 关</span>`
      : `${pixelIcon('sound_on', 'px-icon-sm')}<span>音效: 开</span>`;
    this.muteBtn.innerHTML = labelHtml;
    this.menuMuteBtn.innerHTML = labelHtml;
    this.syncSettingsTabTag();
  }

  public showBanner(text: string, durationMs = 2400): void {
    this.bannerEl.textContent = text;
    this.bannerEl.classList.add('show');
    if (this.bannerTimer !== null) {
      window.clearTimeout(this.bannerTimer);
    }
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
      this.bannerTimer = null;
    }, durationMs);
  }

  public flashDamage(heavy = false): void {
    this.damageVignetteEl.classList.remove('flash', 'flash-heavy');
    // Force reflow so rapid hits re-trigger cleanly
    void this.damageVignetteEl.offsetWidth;
    this.damageVignetteEl.classList.add(heavy ? 'flash-heavy' : 'flash');
    if (this.damageFlashTimer !== null) {
      window.clearTimeout(this.damageFlashTimer);
    }
    this.damageFlashTimer = window.setTimeout(() => {
      this.damageVignetteEl.classList.remove('flash', 'flash-heavy');
      this.damageFlashTimer = null;
    }, heavy ? 210 : 145);
  }

  public showDamageDirection(angleRad: number, isCrit = false): void {
    if (this.damageDirSlots.length === 0) return;
    const slot = this.damageDirSlots[this.damageDirCursor % this.damageDirSlots.length];
    this.damageDirCursor = (this.damageDirCursor + 1) % this.damageDirSlots.length;
    const deg = (angleRad * 180) / Math.PI;
    slot.el.style.transform = `translate(-50%, -50%) rotate(${deg.toFixed(1)}deg) scale(${isCrit ? 1.18 : 1.0})`;
    slot.el.style.opacity = isCrit ? '1' : '0.88';
    slot.el.classList.add('active');
    if (slot.timer !== null) {
      window.clearTimeout(slot.timer);
    }
    slot.timer = window.setTimeout(() => {
      slot.el.style.opacity = '0';
      slot.el.classList.remove('active');
      slot.timer = null;
    }, isCrit ? 950 : 750);
  }

  public showKillStreak(streak: number, victimName: string): void {
    let title = '击毁目标';
    let isMulti = false;
    if (streak === 2) {
      title = '双杀！';
      isMulti = true;
    } else if (streak === 3) {
      title = '三杀！';
      isMulti = true;
    } else if (streak === 4) {
      title = '四杀！';
      isMulti = true;
    } else if (streak === 5) {
      title = '五杀！';
      isMulti = true;
    } else if (streak > 5) {
      title = `势不可挡 · ${streak}连杀！`;
      isMulti = true;
    }

    this.streakTitleEl.textContent = title;
    this.streakSubEl.textContent = `击毁 ${victimName}`;
    this.streakBannerEl.classList.toggle('multi', isMulti);
    this.streakBannerEl.classList.remove('show');
    void this.streakBannerEl.offsetWidth;
    this.streakBannerEl.classList.add('show');

    if (this.streakTimer !== null) {
      window.clearTimeout(this.streakTimer);
    }
    this.streakTimer = window.setTimeout(() => {
      this.streakBannerEl.classList.remove('show');
      this.streakTimer = null;
    }, isMulti ? 2200 : 1650);
  }

  public addKillFeed(text: string, team: TeamId, isPlayerKill = false): void {
    const item = document.createElement('div');
    item.className = `kill-item ${team}${isPlayerKill ? ' player-kill' : ''}`;
    item.textContent = text;
    this.killFeedEl.prepend(item);
    while (this.killFeedEl.children.length > 4) {
      this.killFeedEl.lastElementChild?.remove();
    }
    window.setTimeout(() => item.remove(), 5200);
  }

  public setRadioBarCollapsed(collapsed: boolean): void {
    this.radioCmdBarEl.classList.toggle('collapsed', collapsed);
    this.radioToggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    this.radioCaretEl.textContent = collapsed ? '+' : '-';
  }

  public showRadioToast(
    sender: string,
    message: string,
    team: TeamId,
    priorityGold = false,
    durationMs = 2400,
  ): void {
    this.radioToastSenderEl.textContent = sender;
    this.radioToastMsgEl.textContent = message;
    this.radioToastEl.classList.toggle('team-blue', team === 'blue');
    this.radioToastEl.classList.toggle('team-red', team === 'red');
    this.radioToastEl.classList.toggle('priority-gold', priorityGold);
    this.radioToastEl.classList.remove('show');
    void this.radioToastEl.offsetWidth;
    this.radioToastEl.classList.add('show');

    if (this.radioToastTimer !== null) {
      window.clearTimeout(this.radioToastTimer);
    }
    this.radioToastTimer = window.setTimeout(() => {
      this.radioToastEl.classList.remove('show');
      this.radioToastTimer = null;
    }, durationMs);
  }

  public setRadioCooldown(cooldownMs: number): void {
    this.radioCmdBarEl.classList.add('on-cooldown');
    if (this.radioCooldownTimer !== null) {
      window.clearTimeout(this.radioCooldownTimer);
    }
    this.radioCooldownTimer = window.setTimeout(() => {
      this.radioCmdBarEl.classList.remove('on-cooldown');
      this.radioCooldownTimer = null;
    }, Math.max(200, cooldownMs));
  }

  public showGameOver(summary: MatchSummaryResult): void {
    this.setScreen('gameover');
    const seasonName = SEASON_META[summary.season].name;
    const modeName = BATTLE_TYPE_META[summary.battleType].name;
    const diffName = AI_DIFFICULTY_META[summary.aiDifficulty]?.name ?? '普通';
    const durStr = formatPlayTime(summary.durationSec);
    const fogTag = summary.fogOfWar ? ' · 迷雾' : '';
    const nightTag = summary.nightMode ? ' · 夜战' : '';

    // Trigger crisp victory/defeat entrance animation
    this.goCardEl.classList.remove('animate-in');
    void this.goCardEl.offsetWidth;
    this.goCardEl.classList.add('animate-in');

    this.goTitleEl.className = 'gameover-title';
    if (summary.draw) {
      this.goTitleEl.textContent = '战局僵持';
      this.goTitleEl.classList.add('draw');
    } else if (summary.victory) {
      this.goTitleEl.textContent = '战斗胜利';
      this.goTitleEl.classList.add('victory');
    } else {
      this.goTitleEl.textContent = '防线失守';
      this.goTitleEl.classList.add('defeat');
    }
    this.goSubtitleEl.textContent = `${summary.mode.toUpperCase()} · ${seasonName} · ${modeName} · ${diffName}${fogTag}${nightTag} · ${durStr}`;

    this.goGradeEl.textContent = summary.grade;
    this.goGradeEl.className = `go-grade-letter grade-${summary.grade}`;
    this.goCombatScoreEl.textContent = `${summary.playerStats.score} 分`;

    // Dedicated MVP Showcase Card
    if (summary.mvpParticipant) {
      const mvp = summary.mvpParticipant;
      const mvpTank = TANK_SPECS[mvp.archetype]?.name ?? mvp.archetype;
      this.goMvpCardEl.classList.remove('hidden');
      this.goMvpNameEl.textContent = mvp.name;
      this.goMvpTankEl.textContent = `${mvp.team === 'blue' ? '蓝军' : '红军'} · ${mvpTank}`;
      this.goMvpStatsEl.textContent = `击毁 ${mvp.kills} · 助攻 ${mvp.assists} · 伤害 ${Math.round(mvp.damage)} · ${mvp.score} 分`;
    } else {
      this.goMvpCardEl.classList.add('hidden');
    }

    this.goScoreEl.textContent = `${summary.blueScore} : ${summary.redScore}`;
    this.goKillsEl.textContent = `${summary.playerStats.kills} / ${summary.playerStats.assists}`;
    this.goDamageEl.textContent = String(Math.round(summary.playerStats.damage));
    this.goRankEl.innerHTML = summary.playerStats.isMvp
      ? `#${summary.playerRank} <span class="mvp-badge">${pixelIcon('trophy', 'px-icon-sm')}MVP</span>`
      : `#${summary.playerRank} / ${summary.participants.length}`;

    const lp = summary.levelProgress;
    this.goXpLevelEl.textContent = `Lv.${lp.level} · ${summary.newRank.name} (${lp.currentXp}/${lp.requiredXp} EXP)`;
    this.goXpGainEl.textContent = `+${summary.xpEarned} EXP`;
    this.goLevelupTagEl.classList.toggle('hidden', !summary.leveledUp);
    if (summary.leveledUp) {
      this.goLevelupTagEl.textContent = summary.rankUp
        ? `晋升 ${summary.newRank.name} · Lv.${summary.newLevel}!`
        : `等级提升 Lv.${summary.oldLevel} → Lv.${summary.newLevel}`;
    }

    // Animated XP bar sweep
    this.goXpFillEl.style.width = '0%';
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        this.goXpFillEl.style.width = `${Math.round(lp.ratio * 100)}%`;
      });
    });

    const parts = [`基础 +${summary.xpBreakdown.base}`, `战功 +${summary.xpBreakdown.combat}`];
    if (summary.xpBreakdown.victoryBonus > 0) parts.push(`胜场 +${summary.xpBreakdown.victoryBonus}`);
    if (summary.xpBreakdown.mvpBonus > 0) parts.push(`MVP +${summary.xpBreakdown.mvpBonus}`);
    this.goXpDetailEl.textContent = parts.join(' · ');

    // Newly unlocked rewards strip
    const unlockPills: string[] = [];
    if (summary.rankUp) {
      unlockPills.push(
        `<span class="go-unlock-pill">${renderRankSvg(summary.newRank)}晋升军衔：${escapeHtml(summary.newRank.name)}</span>`,
      );
    }
    for (const achId of summary.newlyUnlockedAchievements) {
      unlockPills.push(
        `<span class="go-unlock-pill">${pixelIcon('trophy', 'px-icon-sm')}新勋章：${escapeHtml(ACHIEVEMENT_MAP[achId].name)}</span>`,
      );
    }
    for (const skinId of summary.newlyUnlockedSkins) {
      unlockPills.push(
        `<span class="go-unlock-pill">${pixelIcon('skin', 'px-icon-sm')}新涂装：${escapeHtml(SKIN_MAP[skinId].name)}</span>`,
      );
    }
    for (const avId of summary.newlyUnlockedAvatars) {
      unlockPills.push(
        `<span class="go-unlock-pill">${pixelIcon('career', 'px-icon-sm')}新头像：${escapeHtml(AVATAR_MAP[avId].name)}</span>`,
      );
    }
    for (const tId of summary.newlyUnlockedTitles) {
      unlockPills.push(
        `<span class="go-unlock-pill">${pixelIcon('star', 'px-icon-sm')}新称号：${escapeHtml(TITLE_MAP[tId].name)}</span>`,
      );
    }
    if (unlockPills.length > 0) {
      this.goUnlocksEl.innerHTML = unlockPills.join('');
      this.goUnlocksEl.classList.remove('hidden');
    } else {
      this.goUnlocksEl.innerHTML = '';
      this.goUnlocksEl.classList.add('hidden');
    }

    // Split Blue vs Red team leaderboards
    this.goTeamBlueScoreEl.textContent = String(summary.blueScore);
    this.goTeamRedScoreEl.textContent = String(summary.redScore);
    const renderRows = (list: typeof summary.participants) =>
      list
        .map((p) => {
          const tankShort = TANK_SPECS[p.archetype]?.name.split(' ')[0] ?? p.archetype;
          const mvpHtml = p.isMvp
            ? ` <span class="mvp-badge">${pixelIcon('trophy', 'px-icon-sm')}MVP</span>`
            : '';
          return `
            <tr class="${p.isPlayer ? 'is-player' : ''}">
              <td>${escapeHtml(p.name)}${mvpHtml}</td>
              <td class="col-tank">${escapeHtml(tankShort)}</td>
              <td style="font-family:var(--font-num);">${p.kills}/${p.assists}</td>
              <td style="font-family:var(--font-num);">${Math.round(p.damage)}</td>
              <td style="font-family:var(--font-num);color:${p.isMvp ? '#ffd466' : 'inherit'};">${p.score}</td>
            </tr>
          `;
        })
        .join('');

    this.goTeamBlueBodyEl.innerHTML = renderRows(summary.participants.filter((p) => p.team === 'blue'));
    this.goTeamRedBodyEl.innerHTML = renderRows(summary.participants.filter((p) => p.team === 'red'));
  }

  public updateHud(data: HudUpdateData): void {
    this.scoreBlueEl.textContent = `${data.blueScore}`;
    this.scoreRedEl.textContent = `${data.redScore}`;

    const totalSec = Math.max(0, Math.ceil(data.timeRemaining));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    this.matchTimerEl.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

    const wxLabel = WEATHER_META[data.activeWeather].shortName;
    const seasonLabel = SEASON_META[data.season].shortName;
    const nightLabel = data.nightMode ? ' · 夜战' : '';
    this.minimapCaptionEl.textContent = `${seasonLabel} · ${wxLabel}${nightLabel} · ${data.mode.toUpperCase()}`;

    this.zoneStatusEl.className = 'zone-status';
    if (data.battleType === 'tdm') {
      this.zoneStatusEl.textContent = `团队歼灭 · 目标 ${data.targetScore} 击毁 · ${wxLabel}`;
    } else if (data.battleType === 'ctf') {
      const blueFlag = data.ctfFlags?.find((f) => f.team === 'blue');
      const redFlag = data.ctfFlags?.find((f) => f.team === 'red');
      if (data.player.carryingFlag) {
        this.zoneStatusEl.textContent = `已夺敌旗！速回蓝方基地 · ${wxLabel}`;
        this.zoneStatusEl.classList.add('blue');
      } else if (blueFlag && blueFlag.carried) {
        this.zoneStatusEl.textContent = `警报：我方战旗被夺！目标 ${data.targetScore} 旗`;
        this.zoneStatusEl.classList.add('red');
      } else if (redFlag && redFlag.carried) {
        this.zoneStatusEl.textContent = `友军正在护送敌旗！目标 ${data.targetScore} 旗`;
        this.zoneStatusEl.classList.add('blue');
      } else {
        this.zoneStatusEl.textContent = `夺旗大战 · 目标 ${data.targetScore} 旗 · ${wxLabel}`;
      }
    } else {
      const zoneName =
        data.battleType === 'blitz'
          ? (BLITZ_ZONES[data.activeZoneIndex]?.label ?? '热区')
          : '中央据点';
      if (data.zoneOwner === 'blue') {
        this.zoneStatusEl.textContent = `${zoneName}：我方控制 · ${wxLabel}`;
        this.zoneStatusEl.classList.add('blue');
      } else if (data.zoneOwner === 'red') {
        this.zoneStatusEl.textContent = `${zoneName}：敌方控制 · ${wxLabel}`;
        this.zoneStatusEl.classList.add('red');
      } else if (Math.abs(data.zoneProgress) > 8) {
        const side = data.zoneProgress > 0 ? '我方占领' : '敌方占领';
        this.zoneStatusEl.textContent = `${zoneName}：${side} ${Math.round(Math.abs(data.zoneProgress))}%`;
      } else {
        this.zoneStatusEl.textContent = `${zoneName}：争夺中 · ${wxLabel}`;
      }
    }

    const spec = TANK_SPECS[data.player.tank];
    if (!data.player.alive) {
      this.p1NameEl.textContent = `${spec.name} · 重生 ${Math.ceil(data.player.respawnTimer)}s`;
      this.p1HpTextEl.textContent = '0%';
      this.p1HpBarEl.style.width = '0%';
      this.p1ReloadBarEl.style.width = '0%';
      this.lowHpVignetteEl.classList.remove('active');
    } else {
      const hpPct = Math.max(0, Math.min(100, Math.round((data.player.hp / data.player.maxHp) * 100)));
      const tag = data.player.carryingFlag
        ? ' · 持旗中'
        : data.player.inSmoke
          ? ' · 烟雾隐蔽'
          : '';
      this.p1NameEl.textContent = `${spec.name}${tag}`;
      this.p1HpTextEl.textContent = `${hpPct}%`;
      this.p1HpBarEl.style.width = `${hpPct}%`;
      this.p1HpBarEl.classList.toggle('low', hpPct <= 30);
      this.lowHpVignetteEl.classList.toggle('active', hpPct > 0 && hpPct <= 30);
      this.p1ReloadBarEl.style.width = `${Math.round(data.player.reloadProgress * 100)}%`;
    }

    // Real-time vehicle speed & forward/reverse/neutral gear telemetry
    this.p1SpeedValEl.textContent = String(Math.max(0, Math.round(data.player.speedKmh)));
    this.p1DriveModeEl.textContent = data.player.drivingMode === 'classic' ? '经典' : '自由';
    this.p1GearBadgeEl.className = 'hud-gear-badge';
    if (!data.player.alive) {
      this.p1GearBadgeEl.textContent = '驻车';
    } else if (data.player.isBraking) {
      this.p1GearBadgeEl.textContent = '制动';
      this.p1GearBadgeEl.classList.add('braking');
    } else if (data.player.gear === 'forward') {
      this.p1GearBadgeEl.textContent = '前进';
      this.p1GearBadgeEl.classList.add('forward');
    } else if (data.player.gear === 'reverse') {
      this.p1GearBadgeEl.textContent = '倒车';
      this.p1GearBadgeEl.classList.add('reverse');
    } else {
      this.p1GearBadgeEl.textContent = '驻车';
    }

    if (data.player.smokeCooldown <= 0) {
      this.p1SmokeBtn.classList.add('ready');
      this.p1SmokeStateEl.textContent = data.player.inSmoke ? '隐蔽中' : '就绪';
    } else {
      this.p1SmokeBtn.classList.remove('ready');
      this.p1SmokeStateEl.textContent = `${Math.ceil(data.player.smokeCooldown)}s`;
    }

    this.p1ArtyKeyEl.textContent = `[E] ${data.player.artilleryRemaining}/${data.player.artilleryMax}`;
    if (data.player.artilleryRemaining <= 0) {
      this.p1ArtyBtn.disabled = true;
      this.p1ArtyBtn.classList.remove('ready');
      this.p1ArtyBtn.classList.add('exhausted');
      this.p1ArtyStateEl.textContent = '已用尽';
    } else if (data.player.merit >= 100) {
      this.p1ArtyBtn.disabled = false;
      this.p1ArtyBtn.classList.remove('exhausted');
      this.p1ArtyBtn.classList.add('ready');
      this.p1ArtyStateEl.textContent = '可召唤';
    } else {
      this.p1ArtyBtn.disabled = false;
      this.p1ArtyBtn.classList.remove('exhausted');
      this.p1ArtyBtn.classList.remove('ready');
      this.p1ArtyStateEl.textContent = `${Math.floor(data.player.merit)}%`;
    }

    this.drawMinimap(data);
  }

  private drawMinimap(data: HudUpdateData): void {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const sx = w / WORLD_WIDTH;
    const sy = h / WORLD_HEIGHT;
    const mapLayout = SEASON_MAPS[data.season] ?? SEASON_MAPS.spring;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = mapLayout.minimapBg;
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(180, 200, 185, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 4, 0);
      ctx.lineTo((w * i) / 4, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, (h * i) / 4);
      ctx.lineTo(w, (h * i) / 4);
      ctx.stroke();
    }

    // Mode-specific objective markers on minimap
    if (data.battleType === 'domination' || data.battleType === 'blitz') {
      const zone =
        data.battleType === 'blitz'
          ? (BLITZ_ZONES[data.activeZoneIndex] ?? CAPTURE_ZONE)
          : CAPTURE_ZONE;
      ctx.beginPath();
      ctx.arc(zone.x * sx, zone.y * sy, zone.radius * sx, 0, Math.PI * 2);
      ctx.fillStyle =
        data.zoneOwner === 'blue'
          ? 'rgba(70, 168, 255, 0.28)'
          : data.zoneOwner === 'red'
            ? 'rgba(240, 84, 79, 0.28)'
            : 'rgba(242, 169, 59, 0.2)';
      ctx.fill();
      ctx.strokeStyle =
        data.zoneOwner === 'blue'
          ? '#46a8ff'
          : data.zoneOwner === 'red'
            ? '#f0544f'
            : '#f2a93b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (data.battleType === 'ctf') {
      for (const side of ['blue', 'red'] as const) {
        const base = CTF_BASES[side];
        ctx.beginPath();
        ctx.arc(base.x * sx, base.y * sy, base.radius * sx, 0, Math.PI * 2);
        ctx.strokeStyle = side === 'blue' ? '#46a8ff' : '#f0544f';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Solid factories & containers for current season
    for (const obs of mapLayout.obstacles) {
      ctx.fillStyle = obs.kind === 'factory' ? '#525c58' : '#8a5940';
      ctx.fillRect(
        (obs.x - obs.w / 2) * sx,
        (obs.y - obs.h / 2) * sy,
        Math.max(3, obs.w * sx),
        Math.max(3, obs.h * sy),
      );
    }

    // Intact destructible walls
    ctx.fillStyle = '#9aa09a';
    for (const wall of data.minimapWalls) {
      if (!wall.intact) continue;
      ctx.fillRect(
        (wall.x - wall.size / 2) * sx,
        (wall.y - wall.size / 2) * sy,
        Math.max(2, wall.size * sx),
        Math.max(2, wall.size * sy),
      );
    }

    // Smoke clouds
    for (const s of data.minimapSmokes) {
      ctx.beginPath();
      ctx.arc(s.x * sx, s.y * sy, Math.max(4, s.radius * sx), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(215, 224, 218, 0.48)';
      ctx.fill();
    }

    // Incoming artillery zones
    for (const a of data.minimapArties) {
      ctx.beginPath();
      ctx.arc(a.x * sx, a.y * sy, Math.max(4, a.radius * sx), 0, Math.PI * 2);
      ctx.strokeStyle = '#ff5247';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Sync Fog of War onto minimap (unexplored = deep fog, explored = dimmed)
    if (data.fogSnapshot && data.fogSnapshot.enabled) {
      const { cols, rows, data: fogData } = data.fogSnapshot;
      const cw = w / cols;
      const ch = h / rows;
      for (let r = 0; r < rows; r++) {
        const off = r * cols;
        for (let c = 0; c < cols; c++) {
          const st = fogData[off + c];
          if (st === 2) continue;
          ctx.fillStyle = st === 0 ? 'rgba(8, 12, 10, 0.86)' : 'rgba(12, 18, 15, 0.45)';
          ctx.fillRect(c * cw, r * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
    }

    // Tanks (enemy tanks inside smoke or Fog of War are concealed on radar)
    for (const t of data.minimapTanks) {
      if (!t.alive) continue;
      if (t.team === 'red' && t.inSmoke) continue;
      const mx = t.x * sx;
      const my = t.y * sy;
      ctx.fillStyle = t.isPlayer ? '#fff480' : t.team === 'blue' ? '#46a8ff' : '#f0544f';
      const r = t.isPlayer ? 3.5 : 2.5;
      ctx.fillRect(mx - r, my - r, r * 2, r * 2);
      if (t.isPlayer) {
        ctx.strokeStyle = '#141816';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx - r, my - r, r * 2, r * 2);
      }
    }

    // CTF flags on minimap
    if (data.battleType === 'ctf' && data.ctfFlags) {
      for (const fl of data.ctfFlags) {
        const fx = fl.x * sx;
        const fy = fl.y * sy;
        ctx.fillStyle = fl.team === 'blue' ? '#70c4ff' : '#ff7b75';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 4.5);
        ctx.lineTo(fx + 4.5, fy);
        ctx.lineTo(fx, fy + 4.5);
        ctx.lineTo(fx - 4.5, fy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  /**
   * Simplified 6 tank cards: ONLY thumbnail, name, and role/positioning (no duplicate stat bars).
   */
  private renderTankCards(): void {
    this.tankGrid.innerHTML = '';
    for (const spec of TANK_LIST) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'tank-card';
      card.dataset.tank = spec.id;
      card.innerHTML = `
        <div class="tank-preview">
          <img class="tank-preview-hull" src="assets/sprites/${spec.hullKey}.webp" alt="">
          <img class="tank-preview-turret" src="assets/sprites/${spec.turretKey}.webp" alt="">
        </div>
        <div class="tank-head-text">
          <span class="tank-name">${spec.name}</span>
          <span class="tank-role">${spec.role}</span>
        </div>
      `;
      card.addEventListener('click', () => {
        this.callbacks.onUiClick();
        this.config.p1Tank = spec.id;
        this.syncConfigUI();
        this.callbacks.onConfigChange(this.getConfig());
      });
      this.tankGrid.appendChild(card);
    }
  }

  /**
   * Enlarged HD pixel-art interactive turntable showcase + 4 stats + quick cosmetic skin selector.
   */
  private renderTankSpotlight(): void {
    const spec = TANK_SPECS[this.config.p1Tank] ?? TANK_SPECS.m1a2;
    if (!this.tankSpotlightEl.dataset.ready) {
      this.tankSpotlightEl.dataset.ready = '1';
      this.tankSpotlightEl.innerHTML = `
        <div class="spotlight-preview" id="sp-preview">
          <span class="spotlight-corner tl"></span>
          <span class="spotlight-corner tr"></span>
          <span class="spotlight-corner bl"></span>
          <span class="spotlight-corner br"></span>
          <span class="spotlight-bay-tag" id="sp-code">MBT-01</span>
          <span class="spotlight-angle-tag" id="sp-angle">340°</span>
          <canvas class="spotlight-canvas" id="sp-canvas" width="260" height="172"></canvas>
          <div class="spotlight-controls">
            <button type="button" class="spotlight-ctrl-btn" id="sp-rot-ccw" title="逆时针旋转 45°">↺</button>
            <button type="button" class="spotlight-ctrl-btn" id="sp-rot-cw" title="顺时针旋转 45°">↻</button>
            <button type="button" class="spotlight-ctrl-btn active" id="sp-rot-auto" title="自动转盘开关">自动</button>
            <button type="button" class="spotlight-ctrl-btn" id="sp-rot-mode" title="切换旋转车身或炮塔">整车</button>
          </div>
          <span class="spotlight-status-tag" id="sp-drag-hint">拖拽旋转</span>
        </div>
        <div class="spotlight-info">
          <div class="spotlight-head">
            <span class="spotlight-name" id="sp-name"></span>
            <span class="spotlight-role" id="sp-role"></span>
          </div>
          <div class="spotlight-desc" id="sp-desc"></div>
          <div class="spotlight-stats">
            <div class="stat-row">
              ${pixelIcon('firepower', 'px-icon-sm')}
              <span class="stat-lbl">火力</span>
              <div class="stat-track"><div class="stat-fill" id="sp-bar-fp"></div></div>
              <span class="stat-val" id="sp-val-fp"></span>
            </div>
            <div class="stat-row">
              ${pixelIcon('armor', 'px-icon-sm')}
              <span class="stat-lbl">装甲</span>
              <div class="stat-track"><div class="stat-fill" id="sp-bar-ar"></div></div>
              <span class="stat-val" id="sp-val-ar"></span>
            </div>
            <div class="stat-row">
              ${pixelIcon('mobility', 'px-icon-sm')}
              <span class="stat-lbl">机动</span>
              <div class="stat-track"><div class="stat-fill" id="sp-bar-mo"></div></div>
              <span class="stat-val" id="sp-val-mo"></span>
            </div>
            <div class="stat-row">
              ${pixelIcon('reload', 'px-icon-sm')}
              <span class="stat-lbl">装填</span>
              <div class="stat-track"><div class="stat-fill" id="sp-bar-rl"></div></div>
              <span class="stat-val" id="sp-val-rl"></span>
            </div>
          </div>
          <div class="spotlight-skin-row">
            <span class="spotlight-skin-label">${pixelIcon('skin', 'px-icon-sm')}涂装</span>
            <div class="spotlight-skin-chips" id="sp-skin-chips"></div>
            <span class="spotlight-skin-name" id="sp-skin-name">标准军绿</span>
          </div>
        </div>
      `;
      this.bindShowcaseTurntable();
    }

    const equippedSkin = this.career.equippedSkin;
    const reqId = ++this.spotlightSkinReqId;
    const hullPath = `assets/sprites/${spec.hullKey}.webp`;
    const turretPath = `assets/sprites/${spec.turretKey}.webp`;

    void Promise.all([
      getTankSkinCanvas(hullPath, equippedSkin),
      getTankSkinCanvas(turretPath, equippedSkin),
    ])
      .then(([hullSrc, turretSrc]) => {
        if (reqId !== this.spotlightSkinReqId) return;
        this.showcaseHullImg = hullSrc;
        this.showcaseTurretImg = turretSrc;
        this.drawShowcaseFrame();
      })
      .catch(() => {
        // Keep previous sprites if load fails
      });

    this.tankSpotlightEl.querySelector('#sp-code')!.textContent = spec.id.toUpperCase();
    this.tankSpotlightEl.querySelector('#sp-name')!.textContent = spec.name;
    this.tankSpotlightEl.querySelector('#sp-role')!.textContent = spec.role;
    this.tankSpotlightEl.querySelector('#sp-desc')!.textContent = spec.desc;
    (this.tankSpotlightEl.querySelector('#sp-bar-fp') as HTMLElement).style.width = `${spec.stats.firepower}%`;
    (this.tankSpotlightEl.querySelector('#sp-bar-ar') as HTMLElement).style.width = `${spec.stats.armor}%`;
    (this.tankSpotlightEl.querySelector('#sp-bar-mo') as HTMLElement).style.width = `${spec.stats.mobility}%`;
    (this.tankSpotlightEl.querySelector('#sp-bar-rl') as HTMLElement).style.width = `${spec.stats.reload}%`;
    this.tankSpotlightEl.querySelector('#sp-val-fp')!.textContent = String(spec.stats.firepower);
    this.tankSpotlightEl.querySelector('#sp-val-ar')!.textContent = String(spec.stats.armor);
    this.tankSpotlightEl.querySelector('#sp-val-mo')!.textContent = String(spec.stats.mobility);
    this.tankSpotlightEl.querySelector('#sp-val-rl')!.textContent = String(spec.stats.reload);

    // Quick cosmetic skin strip
    const chipsWrap = this.tankSpotlightEl.querySelector('#sp-skin-chips');
    const skinNameEl = this.tankSpotlightEl.querySelector('#sp-skin-name');
    if (skinNameEl) {
      skinNameEl.textContent = SKIN_MAP[equippedSkin]?.name ?? '标准军绿';
    }
    if (chipsWrap) {
      const unlockedSet = new Set(this.career.unlockedSkins);
      chipsWrap.innerHTML = '';
      for (const skin of SKIN_LIST) {
        const isUnlocked = unlockedSet.has(skin.id);
        const isActive = equippedSkin === skin.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `skin-chip-btn${isActive ? ' active' : ''}${isUnlocked ? '' : ' locked'}`;
        btn.title = isUnlocked ? `${skin.name}（纯外观）` : `${skin.name} · ${skin.unlockHint}`;
        btn.innerHTML = `${renderSkinSwatchSvg(skin.id)}${isUnlocked ? '' : `<span class="skin-chip-lock">${pixelIcon('lock', 'px-icon-sm')}</span>`}`;
        btn.addEventListener('click', () => {
          this.callbacks.onUiClick();
          if (!isUnlocked) {
            this.setLobbyTab('career');
            this.setCareerSubTab('skins');
            return;
          }
          if (this.career.equippedSkin !== skin.id) {
            this.callbacks.onCareerSkinChange?.(skin.id);
          }
        });
        chipsWrap.appendChild(btn);
      }
    }

    this.syncShowcaseLoop();
  }

  private bindShowcaseTurntable(): void {
    const canvas = this.tankSpotlightEl.querySelector<HTMLCanvasElement>('#sp-canvas');
    if (!canvas) return;
    this.showcaseCanvas = canvas;
    this.showcaseCtx = canvas.getContext('2d');
    this.showcaseAngleEl = this.tankSpotlightEl.querySelector<HTMLElement>('#sp-angle');
    this.showcaseAutoBtn = this.tankSpotlightEl.querySelector<HTMLButtonElement>('#sp-rot-auto');
    this.showcaseModeBtn = this.tankSpotlightEl.querySelector<HTMLButtonElement>('#sp-rot-mode');

    const ccwBtn = this.tankSpotlightEl.querySelector<HTMLButtonElement>('#sp-rot-ccw');
    const cwBtn = this.tankSpotlightEl.querySelector<HTMLButtonElement>('#sp-rot-cw');

    const syncButtons = (): void => {
      if (this.showcaseAutoBtn) {
        this.showcaseAutoBtn.classList.toggle('active', this.showcaseAutoRotate);
      }
      if (this.showcaseModeBtn) {
        this.showcaseModeBtn.textContent = this.showcaseTurretMode ? '炮塔' : '整车';
        this.showcaseModeBtn.classList.toggle('active', this.showcaseTurretMode);
      }
    };
    syncButtons();

    ccwBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.showcaseAutoRotate = false;
      syncButtons();
      if (this.showcaseTurretMode) {
        this.showcaseTurretOffset -= Math.PI / 4;
      } else {
        this.showcaseHullAngle -= Math.PI / 4;
      }
      this.drawShowcaseFrame();
    });

    cwBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.showcaseAutoRotate = false;
      syncButtons();
      if (this.showcaseTurretMode) {
        this.showcaseTurretOffset += Math.PI / 4;
      } else {
        this.showcaseHullAngle += Math.PI / 4;
      }
      this.drawShowcaseFrame();
    });

    this.showcaseAutoBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.showcaseAutoRotate = !this.showcaseAutoRotate;
      syncButtons();
    });

    this.showcaseModeBtn?.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.showcaseTurretMode = !this.showcaseTurretMode;
      syncButtons();
    });

    canvas.addEventListener('pointerdown', (ev) => {
      this.showcaseDragging = true;
      this.showcaseAutoRotate = false;
      this.showcaseAngularVel = 0;
      this.showcaseLastPointerX = ev.clientX;
      canvas.classList.add('dragging');
      try {
        canvas.setPointerCapture(ev.pointerId);
      } catch {
        // ignore capture errors on synthetic pointers
      }
      syncButtons();
    });

    canvas.addEventListener('pointermove', (ev) => {
      if (!this.showcaseDragging) return;
      const dx = ev.clientX - this.showcaseLastPointerX;
      this.showcaseLastPointerX = ev.clientX;
      const deltaRad = dx * 0.014;
      if (this.showcaseTurretMode) {
        this.showcaseTurretOffset += deltaRad;
      } else {
        this.showcaseHullAngle += deltaRad;
      }
      this.showcaseAngularVel = deltaRad * 28;
      this.drawShowcaseFrame();
    });

    const endDrag = (ev: PointerEvent) => {
      if (!this.showcaseDragging) return;
      this.showcaseDragging = false;
      canvas.classList.remove('dragging');
      try {
        if (canvas.hasPointerCapture(ev.pointerId)) {
          canvas.releasePointerCapture(ev.pointerId);
        }
      } catch {
        // ignore
      }
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
  }

  private shouldAnimateShowcase(): boolean {
    return (
      !this.titleScreen.classList.contains('hidden') &&
      this.activeTitleView === 'subpage' &&
      this.activeLobbyTab === 'tanks' &&
      this.showcaseCanvas !== null
    );
  }

  private syncShowcaseLoop(): void {
    if (this.shouldAnimateShowcase()) {
      if (this.showcaseRafId === null) {
        this.showcaseLastTs = performance.now();
        const tick = (now: number) => {
          if (!this.shouldAnimateShowcase()) {
            this.showcaseRafId = null;
            return;
          }
          const dt = Math.min(0.05, Math.max(0.001, (now - this.showcaseLastTs) / 1000));
          this.showcaseLastTs = now;
          this.showcaseTime += dt;

          if (!this.showcaseDragging) {
            if (Math.abs(this.showcaseAngularVel) > 0.01) {
              if (this.showcaseTurretMode) {
                this.showcaseTurretOffset += this.showcaseAngularVel * dt;
              } else {
                this.showcaseHullAngle += this.showcaseAngularVel * dt;
              }
              this.showcaseAngularVel *= Math.exp(-5.5 * dt);
            } else if (this.showcaseAutoRotate) {
              this.showcaseHullAngle += 0.36 * dt;
              this.showcaseTurretOffset = Math.sin(this.showcaseTime * 0.85) * 0.34;
            }
          }

          this.drawShowcaseFrame();
          this.showcaseRafId = window.requestAnimationFrame(tick);
        };
        this.showcaseRafId = window.requestAnimationFrame(tick);
      }
    } else if (this.showcaseRafId !== null) {
      window.cancelAnimationFrame(this.showcaseRafId);
      this.showcaseRafId = null;
    }
  }

  private drawShowcaseFrame(): void {
    const canvas = this.showcaseCanvas;
    const ctx = this.showcaseCtx;
    if (!canvas || !ctx) return;

    const spec = TANK_SPECS[this.config.p1Tank] ?? TANK_SPECS.m1a2;
    const w = canvas.width;
    const h = canvas.height;
    const cx = Math.floor(w * 0.5);
    const cy = Math.floor(h * 0.5);

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    // Subtle pixel-art turntable platform ring & degree ticks
    const ringR = Math.min(w, h) * 0.37;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(155, 179, 140, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // 12 crisp degree ticks rotating with the turntable platform
    for (let i = 0; i < 12; i++) {
      const a = this.showcaseHullAngle + (i * Math.PI) / 6;
      const inner = i % 3 === 0 ? ringR - 7 : ringR - 4;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(242, 169, 59, 0.65)' : 'rgba(155, 179, 140, 0.32)';
      ctx.lineWidth = i % 3 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * (ringR + 2), Math.sin(a) * (ringR + 2));
      ctx.stroke();
    }

    // Grounded tank contact shadow
    ctx.save();
    ctx.translate(4, 7);
    ctx.rotate(this.showcaseHullAngle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crisp HD Hull (512x512 -> rendered cleanly at ~142px with imageSmoothingEnabled=false)
    const hullSize = 144;
    if (this.showcaseHullImg) {
      ctx.save();
      ctx.rotate(this.showcaseHullAngle);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.showcaseHullImg, -hullSize / 2, -hullSize / 2, hullSize, hullSize);
      ctx.restore();
    }

    // Crisp HD Turret (512x256 -> pivoted cleanly around spec.turretOriginX/Y)
    if (this.showcaseTurretImg) {
      const turretW = 160;
      const turretH = 80;
      const pivotX = turretW * spec.turretOriginX;
      const pivotY = turretH * spec.turretOriginY;
      ctx.save();
      ctx.rotate(this.showcaseHullAngle + this.showcaseTurretOffset);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.showcaseTurretImg, -pivotX, -pivotY, turretW, turretH);
      ctx.restore();
    }

    ctx.restore();

    // Update live degree badge
    if (this.showcaseAngleEl) {
      const activeAngle = this.showcaseTurretMode
        ? this.showcaseHullAngle + this.showcaseTurretOffset
        : this.showcaseHullAngle;
      const deg = ((Math.round((activeAngle * 180) / Math.PI) % 360) + 360) % 360;
      this.showcaseAngleEl.textContent = `${String(deg).padStart(3, '0')}°`;
    }
  }

  public setLobbyTab(tab: LobbyTabId): void {
    this.activeLobbyTab = tab;
    this.subpageTitleEl.textContent = SUBPAGE_TITLES[tab];
    this.panelTanksEl.classList.toggle('tab-active', tab === 'tanks');
    this.panelMapEl.classList.toggle('tab-active', tab === 'map');
    this.panelCareerEl.classList.toggle('tab-active', tab === 'career');
    this.panelSettingsEl.classList.toggle('tab-active', tab === 'settings');
    for (const btn of this.lobbyTabButtons) {
      const isActive = btn.dataset.lobbyTab === tab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
    this.syncShowcaseLoop();
  }

  public setCareerSubTab(sub: CareerSubTabId): void {
    this.activeCareerSub = sub;
    this.careerSubProfileEl.classList.toggle('sub-active', sub === 'profile');
    this.careerSubHistoryEl.classList.toggle('sub-active', sub === 'history');
    this.careerSubAchEl.classList.toggle('sub-active', sub === 'achievements');
    this.careerSubSkinsEl.classList.toggle('sub-active', sub === 'skins');
    this.careerSubSaveEl.classList.toggle('sub-active', sub === 'save');
    for (const btn of this.careerSubButtons) {
      btn.classList.toggle('active', btn.dataset.careerSub === sub);
    }
  }

  private setSaveFeedback(msg: string, isError = false): void {
    this.saveFeedbackEl.textContent = msg;
    this.saveFeedbackEl.classList.toggle('error', isError);
  }

  private syncCareerUI(): void {
    const c = this.career;
    const lp = getLevelProgress(c.profile.totalXp);
    const pct = Math.round(lp.ratio * 100);
    const rank = getMilitaryRank(lp.level);
    const equippedTitleMeta = TITLE_MAP[c.equippedTitle] ?? TITLE_LIST[0];

    // Header profile badge & tab tag
    this.badgeAvatarEl.innerHTML = renderAvatarSvg(c.profile.avatarId);
    this.badgeNicknameEl.textContent = c.profile.nickname;
    this.badgeLevelEl.textContent = `${rank.name} · Lv.${lp.level}`;
    this.badgeXpFillEl.style.width = `${pct}%`;
    this.tabCareerTagEl.textContent = `Lv.${lp.level}`;

    this.careerHistoryCountEl.textContent = `${c.matchHistory.length}/${MAX_MATCH_HISTORY}`;
    this.careerAchCountEl.textContent = `${c.unlockedAchievements.length}/${ACHIEVEMENT_LIST.length}`;
    this.careerSkinCountEl.textContent = `${c.unlockedSkins.length}/${SKIN_LIST.length}`;

    // Profile card
    this.careerAvatarMainEl.innerHTML = renderAvatarSvg(c.profile.avatarId);
    if (document.activeElement !== this.careerNicknameInput) {
      this.careerNicknameInput.value = c.profile.nickname;
    }
    this.careerRankBadgeEl.innerHTML = `${renderRankSvg(rank)}<span>${escapeHtml(rank.name)}</span>`;
    this.careerTitleBadgeEl.textContent = `「${equippedTitleMeta.name}」`;
    this.careerLevelLabelEl.textContent = `Lv.${lp.level}`;
    this.careerXpLabelEl.textContent = `${lp.currentXp} / ${lp.requiredXp} EXP`;
    this.careerXpFillEl.style.width = `${pct}%`;

    const unlockedAvatars = new Set(c.unlockedAvatars);
    const curAvMeta = AVATAR_MAP[c.profile.avatarId] ?? AVATAR_LIST[0];
    this.careerAvatarNoteEl.textContent = `当前头像：${curAvMeta.name}（${curAvMeta.unlockHint}）`;
    this.careerAvatarGridEl.innerHTML = '';
    for (const av of AVATAR_LIST) {
      const unlocked = unlockedAvatars.has(av.id);
      const active = c.profile.avatarId === av.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `avatar-opt-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      btn.title = unlocked ? av.name : `${av.name} · ${av.unlockHint}`;
      btn.innerHTML = `${renderAvatarSvg(av.id)}${unlocked ? '' : `<span class="skin-chip-lock">${pixelIcon('lock', 'px-icon-sm')}</span>`}`;
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        if (!unlocked) {
          this.careerAvatarNoteEl.textContent = `未解锁：${av.name}（${av.unlockHint}）`;
          return;
        }
        this.callbacks.onCareerAvatarChange?.(av.id);
      });
      this.careerAvatarGridEl.appendChild(btn);
    }

    // Cosmetic Title picker
    const unlockedTitles = new Set(c.unlockedTitles);
    this.careerTitleGridEl.innerHTML = '';
    for (const ti of TITLE_LIST) {
      const unlocked = unlockedTitles.has(ti.id);
      const active = c.equippedTitle === ti.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `title-chip${active ? ' active' : ''}${unlocked ? '' : ' locked'}`;
      btn.title = unlocked ? `${ti.name}（纯展示）` : `${ti.name} · ${ti.unlockHint}`;
      btn.textContent = ti.name;
      btn.addEventListener('click', () => {
        this.callbacks.onUiClick();
        if (!unlocked) {
          this.careerAvatarNoteEl.textContent = `称号未解锁：${ti.name}（${ti.unlockHint}）`;
          return;
        }
        this.callbacks.onCareerTitleChange?.(ti.id);
      });
      this.careerTitleGridEl.appendChild(btn);
    }

    // Recent 20 match history list
    if (c.matchHistory.length === 0) {
      this.careerHistoryListEl.innerHTML =
        '<div class="history-empty">暂无最近对局记录，完成战斗后自动记录最近 20 场战绩。</div>';
    } else {
      this.careerHistoryListEl.innerHTML = c.matchHistory
        .map((m) => {
          const resCls = m.draw ? 'draw' : m.victory ? 'win' : 'loss';
          const resText = m.draw ? '平局' : m.victory ? '胜利' : '失利';
          const tankShort = TANK_SPECS[m.tank]?.name.split(' ')[0] ?? m.tank;
          const modeName = BATTLE_TYPE_META[m.battleType]?.name ?? m.battleType;
          const seasonShort = SEASON_META[m.season]?.shortName ?? m.season;
          const diffName = AI_DIFFICULTY_META[m.aiDifficulty]?.name ?? '普通';
          const mvpTag = m.isMvp ? ' · MVP' : '';
          const fogTag = m.fogOfWar ? ' · 迷雾' : '';
          const nightTag = m.nightMode ? ' · 夜战' : '';
          return `
            <div class="history-row ${resCls}">
              <div class="history-res">${resText}<br><span style="font-size:10px;opacity:0.85;">${m.grade}级</span></div>
              <div class="history-meta">
                <div class="history-top">${m.mode.toUpperCase()} ${escapeHtml(modeName)} · ${escapeHtml(seasonShort)} · ${escapeHtml(tankShort)}${mvpTag}</div>
                <div class="history-sub">比分 ${m.blueScore}:${m.redScore} · ${diffName}${fogTag}${nightTag} · 时长 ${formatPlayTime(m.durationSec)}</div>
              </div>
              <div class="history-nums">K/A ${m.kills}/${m.assists}<br>伤 ${m.damage}</div>
            </div>
          `;
        })
        .join('');
    }

    // Career stats card
    const s = c.stats;
    const winRate = s.matchesPlayed > 0 ? Math.round((s.wins / s.matchesPlayed) * 100) : 0;
    this.careerStatsGridEl.innerHTML = `
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('squad', 'px-icon-sm')}游戏场次</span>
        <span class="stat-tile-val">${s.matchesPlayed}</span>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('trophy', 'px-icon-sm')}胜率</span>
        <span class="stat-tile-val green">${winRate}%</span>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('clock', 'px-icon-sm')}累计时长</span>
        <span class="stat-tile-val amber">${formatPlayTime(s.totalPlayTimeSec)}</span>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('tdm', 'px-icon-sm')}击毁 / MVP</span>
        <span class="stat-tile-val">${s.totalKills} / ${s.mvpCount}</span>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('firepower', 'px-icon-sm')}累计伤害</span>
        <span class="stat-tile-val">${s.totalDamage}</span>
      </div>
      <div class="stat-tile">
        <span class="stat-tile-lbl">${pixelIcon('domination', 'px-icon-sm')}占点 / 连胜</span>
        <span class="stat-tile-val">${s.totalCaptures} / ${s.bestWinStreak}</span>
      </div>
    `;

    const fav = getMostUsedTank(s);
    if (fav) {
      const spec = TANK_SPECS[fav.tank];
      this.careerMostTankEl.innerHTML = `
        <div class="tank-preview">
          <img class="tank-preview-hull" src="assets/sprites/${spec.hullKey}.webp" alt="">
          <img class="tank-preview-turret" src="assets/sprites/${spec.turretKey}.webp" alt="">
        </div>
        <div class="most-used-meta">
          <span class="most-used-kicker">最常使用战车</span>
          <span class="most-used-name">${escapeHtml(spec.name)}（${escapeHtml(spec.role)}）</span>
          <span class="most-used-sub">出战 ${fav.count} 场 · 胜 ${s.wins} / 负 ${s.losses}</span>
        </div>
      `;
    } else {
      const curSpec = TANK_SPECS[this.config.p1Tank] ?? TANK_SPECS.m1a2;
      this.careerMostTankEl.innerHTML = `
        <div class="tank-preview">
          <img class="tank-preview-hull" src="assets/sprites/${curSpec.hullKey}.webp" alt="">
          <img class="tank-preview-turret" src="assets/sprites/${curSpec.turretKey}.webp" alt="">
        </div>
        <div class="most-used-meta">
          <span class="most-used-kicker">最常使用战车</span>
          <span class="most-used-name">暂无出战记录</span>
          <span class="most-used-sub">完成首场战斗后统计主力战车</span>
        </div>
      `;
    }

    // Achievements sub-panel
    const unlockedAchSet = new Set(c.unlockedAchievements);
    this.careerAchGridEl.innerHTML = ACHIEVEMENT_LIST.map((ach) => {
      const unlocked = unlockedAchSet.has(ach.id);
      const prog = getAchievementProgress(ach.id, s);
      const pctAch = Math.min(100, Math.round((prog / ach.target) * 100));
      let seasonExtras = '';
      if (ach.id === 'four_seasons') {
        const sList: Array<{ id: SeasonId; lbl: string }> = [
          { id: 'spring', lbl: '春' },
          { id: 'summer', lbl: '夏' },
          { id: 'autumn', lbl: '秋' },
          { id: 'winter', lbl: '冬' },
        ];
        seasonExtras = `<div class="season-badges-mini">${sList
          .map(
            (st) =>
              `<span class="season-mini-tag ${(s.seasonsPlayed[st.id] ?? 0) > 0 ? 'done' : ''}">${st.lbl}</span>`,
          )
          .join('')}</div>`;
      }
      return `
        <div class="ach-card ${unlocked ? 'unlocked' : ''}">
          <div class="ach-medal-box">${renderMedalSvg(ach.id, unlocked)}</div>
          <div class="ach-body">
            <div class="ach-top">
              <span class="ach-name">${escapeHtml(ach.name)}</span>
              <span class="ach-status">${unlocked ? '已达成' : '进行中'}</span>
            </div>
            <div class="ach-desc">${escapeHtml(ach.desc)}</div>
            <div class="ach-reward">${escapeHtml(ach.rewardText)}</div>
            ${seasonExtras}
            <div class="ach-prog-row">
              <div class="ach-prog-track"><div class="ach-prog-fill" style="width:${unlocked ? 100 : pctAch}%"></div></div>
              <span class="ach-prog-num">${unlocked ? ach.target : prog}/${ach.target}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Cosmetic Skins sub-panel
    const unlockedSkinSet = new Set(c.unlockedSkins);
    this.careerSkinsGridEl.innerHTML = '';
    for (const skin of SKIN_LIST) {
      const unlocked = unlockedSkinSet.has(skin.id);
      const equipped = c.equippedSkin === skin.id;
      const card = document.createElement('div');
      card.className = `skin-card${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
      card.innerHTML = `
        <div class="skin-swatch-box">${renderSkinSwatchSvg(skin.id)}</div>
        <div class="skin-card-body">
          <span class="skin-card-name">${escapeHtml(skin.name)}</span>
          <span class="skin-card-desc">${escapeHtml(skin.desc)}</span>
          <span class="skin-card-hint">${unlocked ? '已解锁 · 纯外观涂装' : escapeHtml(skin.unlockHint)}</span>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `skin-equip-btn${equipped ? ' equipped' : ''}`;
      btn.disabled = !unlocked || equipped;
      btn.textContent = equipped ? '已装备' : unlocked ? '装备涂装' : '未解锁';
      if (unlocked && !equipped) {
        btn.addEventListener('click', () => {
          this.callbacks.onUiClick();
          this.callbacks.onCareerSkinChange?.(skin.id);
        });
      }
      card.appendChild(btn);
      this.careerSkinsGridEl.appendChild(card);
    }
  }

  private bindEvents(): void {
    // Dynamic Main Menu 5 Entries
    this.menuContinueBtn.addEventListener('click', () => {
      if (this.menuContinueBtn.disabled) return;
      this.callbacks.onUiClick();
      this.hasPriorSession = true;
      this.callbacks.onStart(this.getConfig());
    });

    this.menuQuickBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('subpage', 'map');
    });

    this.menuGarageBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('subpage', 'tanks');
    });

    this.menuCareerBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('subpage', 'career');
      this.setCareerSubTab('profile');
    });

    this.menuSettingsBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('subpage', 'settings');
    });

    this.menuAboutBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('about');
    });

    this.backMainMenuBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('home');
    });

    this.aboutBackBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('home');
    });

    this.menuMuteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.updateMuteLabel(muted);
    });

    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (this.titleScreen.classList.contains('hidden')) return;
      if (this.activeTitleView !== 'subpage' && this.activeTitleView !== 'about') return;
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      this.callbacks.onUiClick();
      this.setTitleView('home');
    });

    this.profileBadgeBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.setTitleView('subpage', 'career');
      this.setCareerSubTab('profile');
    });

    for (const btn of this.lobbyTabButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.lobbyTab;
        if (val !== 'tanks' && val !== 'map' && val !== 'career' && val !== 'settings') return;
        this.callbacks.onUiClick();
        this.setLobbyTab(val);
      });
    }

    for (const btn of this.careerSubButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.careerSub;
        if (val !== 'profile' && val !== 'history' && val !== 'achievements' && val !== 'skins' && val !== 'save') return;
        this.callbacks.onUiClick();
        this.setCareerSubTab(val);
      });
    }

    const commitNickname = () => {
      const nextNick = sanitizeNickname(this.careerNicknameInput.value);
      this.careerNicknameInput.value = nextNick;
      this.callbacks.onUiClick();
      this.callbacks.onCareerNicknameChange?.(nextNick);
    };
    this.saveNicknameBtn.addEventListener('click', commitNickname);
    this.careerNicknameInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        commitNickname();
        this.careerNicknameInput.blur();
      }
    });

    // Save Export / Import
    this.exportSaveBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      const json = exportCareerJson(this.career);
      this.saveTextarea.value = json;
      this.setSaveFeedback('存档 JSON 已生成至下方文本框，可随时复制保存。');
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard
            .writeText(json)
            .then(() => {
              this.setSaveFeedback('存档 JSON 已生成、复制到剪贴板并尝试下载。');
            })
            .catch(() => {
              // Clipboard permission denied in sandboxed iframe; textarea still has JSON
            });
        }
      } catch {
        // ignore clipboard denial
      }
      try {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pixel_armor_career.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        // ignore download restriction in sandbox
      }
    });

    this.importSaveTextBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      const res = parseImportedCareerJson(this.saveTextarea.value);
      if (!res.ok) {
        this.setSaveFeedback(res.error, true);
        return;
      }
      this.callbacks.onCareerImport?.(res.data);
      this.setSaveFeedback(`存档导入成功！欢迎回来，${res.data.profile.nickname}（Lv.${getLevelProgress(res.data.profile.totalXp).level}）。`);
    });

    this.importSaveFileBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.saveFileInput.value = '';
      this.saveFileInput.click();
    });

    this.saveFileInput.addEventListener('change', () => {
      const file = this.saveFileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === 'string' ? reader.result : '';
        this.saveTextarea.value = content;
        const res = parseImportedCareerJson(content);
        if (!res.ok) {
          this.setSaveFeedback(res.error, true);
          return;
        }
        this.callbacks.onCareerImport?.(res.data);
        this.setSaveFeedback(`已从文件导入存档：${res.data.profile.nickname}（Lv.${getLevelProgress(res.data.profile.totalXp).level}）。`);
      };
      reader.onerror = () => {
        this.setSaveFeedback('读取文件失败，请重试或直接粘贴 JSON。', true);
      };
      reader.readAsText(file);
    });

    for (const btn of this.modeButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.mode;
        if (!isValidGameMode(val)) return;
        this.callbacks.onUiClick();
        this.config.mode = val;
        this.syncConfigUI();
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.battleTypeButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.battle;
        if (!isValidBattleType(val)) return;
        this.callbacks.onUiClick();
        this.config.battleType = val;
        this.syncConfigUI();
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.seasonButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.season;
        if (!isValidSeasonId(val)) return;
        this.callbacks.onUiClick();
        this.config.season = val;
        this.syncConfigUI();
        this.callbacks.onPreviewEnvChange?.(this.config.season, this.config.weather, this.config.nightMode);
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.weatherButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.weather;
        if (!isValidWeatherMode(val)) return;
        this.callbacks.onUiClick();
        this.config.weather = val;
        this.syncConfigUI();
        this.callbacks.onPreviewEnvChange?.(this.config.season, this.config.weather, this.config.nightMode);
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.aiDiffButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.aiDiff;
        if (!isValidAiDifficulty(val)) return;
        this.callbacks.onUiClick();
        this.config.aiDifficulty = val;
        this.syncConfigUI();
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.fogButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.fogOfWar;
        if (val !== 'on' && val !== 'off') return;
        this.callbacks.onUiClick();
        this.config.fogOfWar = val === 'on';
        this.syncConfigUI();
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    for (const btn of this.nightModeButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.nightMode;
        if (val !== 'on' && val !== 'off') return;
        this.callbacks.onUiClick();
        this.config.nightMode = val === 'on';
        this.syncConfigUI();
        this.callbacks.onPreviewEnvChange?.(this.config.season, this.config.weather, this.config.nightMode);
        this.callbacks.onConfigChange(this.getConfig());
      });
    }

    // Settings tab bindings
    for (const btn of this.bgmVolButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.bgmVol);
        if (!Number.isFinite(val)) return;
        this.callbacks.onUiClick();
        this.settings.bgmVolume = val;
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.sfxVolButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.sfxVol);
        if (!Number.isFinite(val)) return;
        this.settings.sfxVolume = val;
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
        if (val > 0) this.callbacks.onUiClick();
      });
    }

    for (const btn of this.engineSfxButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.engineSfx;
        if (val !== 'on' && val !== 'off') return;
        this.callbacks.onUiClick();
        this.settings.engineSfx = val === 'on';
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.drivingModeButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.drivingMode;
        if (!isValidDrivingMode(val)) return;
        this.callbacks.onUiClick();
        this.settings.drivingMode = val;
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.dirAssistButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.dirAssist;
        if (val !== 'on' && val !== 'off') return;
        this.callbacks.onUiClick();
        this.settings.showDirectionAssist = val === 'on';
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.touchModeButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.touchMode;
        if (!isValidTouchUiMode(val)) return;
        this.callbacks.onUiClick();
        this.settings.touchMode = val;
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.stickSizeButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.stickSize);
        if (!Number.isFinite(val)) return;
        this.callbacks.onUiClick();
        this.settings.joystickSize = Math.max(0.8, Math.min(1.25, val));
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.stickOpacityButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.stickOpacity);
        if (!Number.isFinite(val)) return;
        this.callbacks.onUiClick();
        this.settings.joystickOpacity = Math.max(0.45, Math.min(1.0, val));
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.stickSensButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.stickSens);
        if (!Number.isFinite(val)) return;
        this.callbacks.onUiClick();
        this.settings.joystickSensitivity = Math.max(0.65, Math.min(1.45, val));
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.shakeIntensityButtons) {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.shakeIntensity);
        if (!Number.isFinite(val)) return;
        this.callbacks.onUiClick();
        this.settings.shakeIntensity = Math.max(0, Math.min(1.5, val));
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    for (const btn of this.fxQualityButtons) {
      btn.addEventListener('click', () => {
        const val = btn.dataset.fxQuality;
        if (!isValidFxQuality(val)) return;
        this.callbacks.onUiClick();
        this.settings.fxQuality = val;
        this.syncSettingsUI();
        this.callbacks.onSettingsChange?.(this.getSettings());
      });
    }

    this.startBtn.addEventListener('click', () => {
      if (this.startBtn.disabled) return;
      this.callbacks.onUiClick();
      this.callbacks.onStart(this.getConfig());
    });

    this.rematchBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onStart(this.getConfig());
    });

    this.backTitleBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onBackToTitle();
    });

    this.menuBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      this.callbacks.onBackToTitle();
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = this.callbacks.onToggleMute();
      this.updateMuteLabel(muted);
    });

    this.p1SmokeBtn.addEventListener('click', () => {
      this.callbacks.onSmoke();
    });

    this.p1ArtyBtn.addEventListener('click', () => {
      this.callbacks.onArtillery();
    });

    this.radioToggleBtn.addEventListener('click', () => {
      this.callbacks.onUiClick();
      const collapsed = !this.radioCmdBarEl.classList.contains('collapsed');
      this.setRadioBarCollapsed(collapsed);
    });

    this.radioCmdButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.radioCmd as QuickCommandId | undefined;
        if (!cmd) return;
        this.callbacks.onQuickCommand?.(cmd);
        if (this.isCoarse) {
          this.setRadioBarCollapsed(true);
        }
      });
    });
  }

  private syncSettingsTabTag(): void {
    const driveLabel = this.settings.drivingMode === 'classic' ? '经典' : '自由';
    const audioOff = this.muted || (this.settings.bgmVolume <= 0.01 && this.settings.sfxVolume <= 0.01);
    this.tabSettingsTagEl.textContent = audioOff ? `${driveLabel}·静音` : driveLabel;
    this.syncMainMenuSubtitles();
  }

  private syncControlsCopy(): void {
    const isClassic = this.settings.drivingMode === 'classic';
    const desktopText = isClassic
      ? '键鼠(经典)：W/S 前进倒车 · A/D 车身转向 · 鼠标瞄准 · 左键/空格开火 · Q 烟雾 · E 炮击'
      : '键鼠(自由)：WASD 全向移动 · 鼠标瞄准 · 左键/空格开火 · Q 烟雾 · E 炮击';
    const touchText = isClassic
      ? '触控(经典)：左摇杆上下前进倒车/左右转向 · 右摇杆瞄准松手开火 · 右侧技能'
      : '触控(自由)：左摇杆全向移动 · 右摇杆瞄准松手开火 · 右侧技能';
    if (this.guideDesktopTextEl) this.guideDesktopTextEl.textContent = desktopText;
    if (this.guideTouchTextEl) this.guideTouchTextEl.textContent = touchText;
    this.controlsSummaryText.textContent = this.isCoarse ? touchText : desktopText;
  }

  private syncMainMenuSubtitles(): void {
    const bMeta = BATTLE_TYPE_META[this.config.battleType];
    const sMeta = SEASON_META[this.config.season];
    const wMeta = WEATHER_META[this.config.weather];
    const diffMeta = AI_DIFFICULTY_META[this.config.aiDifficulty] ?? AI_DIFFICULTY_META.normal;
    const tankSpec = TANK_SPECS[this.config.p1Tank] ?? TANK_SPECS.m1a2;
    const shortTank = tankSpec.name.split(' ')[0];

    if (this.isReady) {
      this.menuContinueTitleEl.textContent = this.hasPriorSession ? '再次出击' : '开始游戏';
    }
    const prefix = this.hasPriorSession ? '上次配置' : '默认出击';
    const fogStr = this.config.fogOfWar ? ' · 迷雾' : '';
    const nightStr = this.config.nightMode ? ' · 夜战' : '';
    this.menuContinueSubEl.textContent = `${prefix} · ${shortTank} · ${this.config.mode.toUpperCase()} · ${bMeta.name}${fogStr}${nightStr}`;
    this.menuQuickSubEl.textContent = `${this.config.mode.toUpperCase()} · ${bMeta.name} · ${diffMeta.name}${fogStr}${nightStr}`;
    this.menuGarageSubEl.textContent = `当前：${tankSpec.name}`;

    const lp = getLevelProgress(this.career.profile.totalXp);
    const rank = getMilitaryRank(lp.level);
    this.menuCareerSubEl.textContent = `${rank.name} · Lv.${lp.level} · 成就${this.career.unlockedAchievements.length}/${ACHIEVEMENT_LIST.length}`;

    const driveText = this.settings.drivingMode === 'classic' ? '经典驾驶' : '自由驾驶';
    const audioOff = this.muted || (this.settings.bgmVolume <= 0.01 && this.settings.sfxVolume <= 0.01);
    const fxText =
      this.settings.fxQuality === 'low' ? '低特效' : this.settings.fxQuality === 'medium' ? '中特效' : '高特效';
    this.menuSettingsSubEl.textContent = `${driveText} · ${audioOff ? '静音' : '音效开'} · ${fxText}`;

    this.menuLiveEnvEl.textContent = `战区实时演习 · ${sMeta.shortName} · ${wMeta.shortName}${nightStr}`;
  }

  private syncSettingsUI(): void {
    for (const btn of this.bgmVolButtons) {
      const v = Number(btn.dataset.bgmVol);
      btn.classList.toggle('active', Math.abs(v - this.settings.bgmVolume) < 0.05);
    }
    for (const btn of this.sfxVolButtons) {
      const v = Number(btn.dataset.sfxVol);
      btn.classList.toggle('active', Math.abs(v - this.settings.sfxVolume) < 0.05);
    }
    for (const btn of this.engineSfxButtons) {
      btn.classList.toggle('active', (btn.dataset.engineSfx === 'on') === this.settings.engineSfx);
    }
    for (const btn of this.drivingModeButtons) {
      btn.classList.toggle('active', btn.dataset.drivingMode === this.settings.drivingMode);
    }
    for (const btn of this.dirAssistButtons) {
      btn.classList.toggle('active', (btn.dataset.dirAssist === 'on') === this.settings.showDirectionAssist);
    }
    for (const btn of this.touchModeButtons) {
      btn.classList.toggle('active', btn.dataset.touchMode === this.settings.touchMode);
    }
    for (const btn of this.stickSizeButtons) {
      const v = Number(btn.dataset.stickSize);
      btn.classList.toggle('active', Math.abs(v - this.settings.joystickSize) < 0.06);
    }
    for (const btn of this.stickOpacityButtons) {
      const v = Number(btn.dataset.stickOpacity);
      btn.classList.toggle('active', Math.abs(v - this.settings.joystickOpacity) < 0.08);
    }
    for (const btn of this.stickSensButtons) {
      const v = Number(btn.dataset.stickSens);
      btn.classList.toggle('active', Math.abs(v - this.settings.joystickSensitivity) < 0.08);
    }
    for (const btn of this.shakeIntensityButtons) {
      const v = Number(btn.dataset.shakeIntensity);
      btn.classList.toggle('active', Math.abs(v - this.settings.shakeIntensity) < 0.08);
    }
    for (const btn of this.fxQualityButtons) {
      btn.classList.toggle('active', btn.dataset.fxQuality === this.settings.fxQuality);
    }

    this.settingBgmValEl.textContent =
      this.settings.bgmVolume <= 0.01 ? '关' : `${Math.round(this.settings.bgmVolume * 100)}%`;
    this.settingSfxValEl.textContent =
      this.settings.sfxVolume <= 0.01 ? '关' : `${Math.round(this.settings.sfxVolume * 100)}%`;
    this.settingEngineValEl.textContent = this.settings.engineSfx ? '开启' : '关闭';
    this.settingDriveValEl.textContent = this.settings.drivingMode === 'classic' ? '经典驾驶' : '自由驾驶';
    this.settingDirAssistValEl.textContent = this.settings.showDirectionAssist ? '开启' : '关闭';
    this.settingTouchValEl.textContent =
      this.settings.touchMode === 'always' ? '开启' : this.settings.touchMode === 'off' ? '关闭' : '自动';
    this.settingStickSizeValEl.textContent =
      this.settings.joystickSize <= 0.9 ? '小' : this.settings.joystickSize >= 1.1 ? '大' : '标准';
    this.settingStickOpacityValEl.textContent = `${Math.round(this.settings.joystickOpacity * 100)}%`;
    this.settingStickSensValEl.textContent =
      this.settings.joystickSensitivity <= 0.85 ? '低' : this.settings.joystickSensitivity >= 1.15 ? '高' : '标准';
    this.settingShakeValEl.textContent =
      this.settings.shakeIntensity <= 0.05
        ? '关'
        : this.settings.shakeIntensity <= 0.7
          ? '轻'
          : this.settings.shakeIntensity <= 1.15
            ? '中'
            : '强';
    this.settingFxValEl.textContent =
      this.settings.fxQuality === 'low' ? '低' : this.settings.fxQuality === 'medium' ? '中' : '高';

    this.syncControlsCopy();
    this.syncSettingsTabTag();
  }

  private syncConfigUI(): void {
    for (const btn of this.modeButtons) {
      btn.classList.toggle('active', btn.dataset.mode === this.config.mode);
    }
    for (const btn of this.battleTypeButtons) {
      btn.classList.toggle('active', btn.dataset.battle === this.config.battleType);
    }
    for (const btn of this.seasonButtons) {
      btn.classList.toggle('active', btn.dataset.season === this.config.season);
    }
    for (const btn of this.weatherButtons) {
      btn.classList.toggle('active', btn.dataset.weather === this.config.weather);
    }
    for (const btn of this.aiDiffButtons) {
      btn.classList.toggle('active', btn.dataset.aiDiff === this.config.aiDifficulty);
    }
    for (const btn of this.fogButtons) {
      btn.classList.toggle('active', (btn.dataset.fogOfWar === 'on') === this.config.fogOfWar);
    }
    for (const btn of this.nightModeButtons) {
      btn.classList.toggle('active', (btn.dataset.nightMode === 'on') === this.config.nightMode);
    }

    const bMeta = BATTLE_TYPE_META[this.config.battleType];
    const sMeta = SEASON_META[this.config.season];
    const wMeta = WEATHER_META[this.config.weather];
    const diffMeta = AI_DIFFICULTY_META[this.config.aiDifficulty] ?? AI_DIFFICULTY_META.normal;
    const tankSpec = TANK_SPECS[this.config.p1Tank] ?? TANK_SPECS.m1a2;
    const fogStr = this.config.fogOfWar ? ' · 战争迷雾开' : '';
    const nightStr = this.config.nightMode ? ' · 夜战开' : '';

    this.setupHintEl.textContent = `${bMeta.desc} · ${sMeta.name}（${wMeta.name}）· AI：${diffMeta.name}${fogStr}${nightStr}`;
    this.lobbySummaryTextEl.textContent = `${this.config.mode.toUpperCase()} · ${bMeta.name} · ${sMeta.shortName} · ${diffMeta.name}${fogStr}${nightStr}`;

    const shortTankName = tankSpec.name.split(' ')[0];
    this.tabTankTagEl.textContent = shortTankName;
    this.tabMapTagEl.textContent = `${this.config.mode.toUpperCase()} · ${sMeta.shortName.slice(0, 1)}${this.config.nightMode ? '·夜' : ''}`;

    this.renderTankSpotlight();

    const cards = this.tankGrid.querySelectorAll<HTMLButtonElement>('.tank-card');
    cards.forEach((card) => {
      card.classList.toggle('selected', card.dataset.tank === this.config.p1Tank);
    });

    this.syncControlsCopy();
    this.syncMainMenuSubtitles();
  }
}
