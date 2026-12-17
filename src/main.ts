import Phaser from 'phaser';
import { AudioManager } from './audio';
import { BattleScene } from './BattleScene';
import {
  CareerSaveData,
  createDefaultCareerSave,
  evaluateMatchAndApplyCareer,
  getLevelProgress,
  getMilitaryRank,
  sanitizeCareerSave,
  TITLE_MAP,
} from './careerData';
import { HudController } from './hud';
import { loadSetting, registerAutoSave, saveSetting } from './platform';
import { TouchControls } from './touchControls';
import {
  DEFAULT_GAME_SETTINGS,
  GameConfig,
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
} from './types';

function bootstrap(): void {
  const audio = new AudioManager();
  const battleScene = new BattleScene();
  let careerSave: CareerSaveData = createDefaultCareerSave();

  const touch = new TouchControls({
    onSmoke: () => battleScene.triggerPlayerSmoke(),
    onArty: () => battleScene.triggerPlayerArtillery(),
    onGesture: () => audio.unlock(),
  });

  const applyGameSettings = (settings: GameSettings): void => {
    audio.applySettings({
      bgmVolume: settings.bgmVolume,
      sfxVolume: settings.sfxVolume,
      engineSfx: settings.engineSfx,
    });
    touch.setTouchMode(settings.touchMode);
    touch.setDrivingMode(settings.drivingMode);
    touch.applyTouchTuning({
      size: settings.joystickSize,
      opacity: settings.joystickOpacity,
      sensitivity: settings.joystickSensitivity,
    });
    battleScene.applyCombatSettings({
      shakeIntensity: settings.shakeIntensity,
      fxQuality: settings.fxQuality,
      drivingMode: settings.drivingMode,
      showDirectionAssist: settings.showDirectionAssist,
    });
  };

  let hud!: HudController;

  const commitCareer = (next: CareerSaveData, persist = true): void => {
    careerSave = sanitizeCareerSave(next);
    battleScene.setPlayerCareerAppearance(careerSave.profile.nickname, careerSave.equippedSkin);
    hud?.setCareerData(careerSave);
    if (persist) {
      void saveSetting('career', careerSave);
    }
  };

  hud = new HudController({
    onStart: (cfg) => {
      audio.unlock();
      battleScene.setPlayerCareerAppearance(careerSave.profile.nickname, careerSave.equippedSkin);
      battleScene.startMatch(cfg);
    },
    onBackToTitle: () => {
      battleScene.enterTitleMode();
    },
    onToggleMute: () => {
      audio.unlock();
      return audio.toggleMute();
    },
    onSmoke: () => {
      audio.unlock();
      battleScene.triggerPlayerSmoke();
    },
    onArtillery: () => {
      audio.unlock();
      battleScene.triggerPlayerArtillery();
    },
    onQuickCommand: (cmd) => {
      audio.unlock();
      battleScene.triggerQuickCommand(cmd);
    },
    onConfigChange: (cfg) => {
      void saveSetting('config', cfg);
    },
    onSettingsChange: (settings) => {
      audio.unlock();
      applyGameSettings(settings);
      void saveSetting('settings', settings);
    },
    onPreviewEnvChange: (season, weather, nightMode) => {
      battleScene.previewTitleEnvironment(season, weather, nightMode);
    },
    onUiClick: () => {
      audio.unlock();
      audio.play('ui_click', 0.65, 0);
    },
    onCareerNicknameChange: (nickname) => {
      commitCareer({
        ...careerSave,
        profile: { ...careerSave.profile, nickname },
        updatedAt: Date.now(),
      });
    },
    onCareerAvatarChange: (avatarId) => {
      commitCareer({
        ...careerSave,
        profile: { ...careerSave.profile, avatarId },
        updatedAt: Date.now(),
      });
    },
    onCareerSkinChange: (skinId) => {
      commitCareer({
        ...careerSave,
        equippedSkin: skinId,
        updatedAt: Date.now(),
      });
    },
    onCareerTitleChange: (titleId) => {
      commitCareer({
        ...careerSave,
        equippedTitle: titleId,
        updatedAt: Date.now(),
      });
    },
    onCareerImport: (imported) => {
      commitCareer(imported, true);
    },
  });

  battleScene.bindExternal({
    audio,
    hud,
    touch,
    onReady: () => {
      hud.setReady();
    },
    onMatchFinished: (matchInput) => {
      const { nextSave, summary } = evaluateMatchAndApplyCareer(careerSave, matchInput);
      commitCareer(nextSave, true);
      return summary;
    },
  });

  // Apply initial default career state synchronously, then hydrate saved data asynchronously
  commitCareer(careerSave, false);

  void loadSetting<unknown>('career', null).then((saved) => {
    if (saved && typeof saved === 'object') {
      commitCareer(sanitizeCareerSave(saved), false);
    }
  });

  // Register seamless periodic & tab-close auto-save
  registerAutoSave(
    () => ({
      career: careerSave,
      config: hud.getConfig(),
      settings: hud.getSettings(),
    }),
    15000,
  );

  // Hydrate saved config & settings asynchronously without blocking boot
  void loadSetting<Partial<GameConfig>>('config', {}).then((saved) => {
    if (saved) {
      const sanitized: Partial<GameConfig> = {};
      if (isValidGameMode(saved.mode)) sanitized.mode = saved.mode;
      if (isValidBattleType(saved.battleType)) sanitized.battleType = saved.battleType;
      if (isValidSeasonId(saved.season)) sanitized.season = saved.season;
      if (isValidWeatherMode(saved.weather)) sanitized.weather = saved.weather;
      if (isValidTankId(saved.p1Tank)) sanitized.p1Tank = saved.p1Tank;
      if (isValidAiDifficulty(saved.aiDifficulty)) sanitized.aiDifficulty = saved.aiDifficulty;
      if (typeof saved.fogOfWar === 'boolean') sanitized.fogOfWar = saved.fogOfWar;
      if (typeof saved.nightMode === 'boolean') sanitized.nightMode = saved.nightMode;
      if (Object.keys(sanitized).length > 0) {
        hud.setConfig(sanitized);
        hud.markHasPriorSession();
      }
    }
  });

  applyGameSettings(hud.getSettings());

  void loadSetting<Partial<GameSettings>>('settings', DEFAULT_GAME_SETTINGS).then((saved) => {
    if (saved) {
      const sanitized: Partial<GameSettings> = {};
      if (typeof saved.bgmVolume === 'number' && Number.isFinite(saved.bgmVolume)) {
        sanitized.bgmVolume = saved.bgmVolume;
      }
      if (typeof saved.sfxVolume === 'number' && Number.isFinite(saved.sfxVolume)) {
        sanitized.sfxVolume = saved.sfxVolume;
      }
      if (typeof saved.engineSfx === 'boolean') {
        sanitized.engineSfx = saved.engineSfx;
      }
      if (isValidDrivingMode(saved.drivingMode)) {
        sanitized.drivingMode = saved.drivingMode;
      }
      if (typeof saved.showDirectionAssist === 'boolean') {
        sanitized.showDirectionAssist = saved.showDirectionAssist;
      }
      if (isValidTouchUiMode(saved.touchMode)) {
        sanitized.touchMode = saved.touchMode;
      }
      if (typeof saved.shakeIntensity === 'number' && Number.isFinite(saved.shakeIntensity)) {
        sanitized.shakeIntensity = Math.max(0, Math.min(1.5, saved.shakeIntensity));
      }
      if (isValidFxQuality(saved.fxQuality)) {
        sanitized.fxQuality = saved.fxQuality;
      }
      if (typeof saved.joystickSize === 'number' && Number.isFinite(saved.joystickSize)) {
        sanitized.joystickSize = Math.max(0.8, Math.min(1.25, saved.joystickSize));
      }
      if (typeof saved.joystickOpacity === 'number' && Number.isFinite(saved.joystickOpacity)) {
        sanitized.joystickOpacity = Math.max(0.45, Math.min(1.0, saved.joystickOpacity));
      }
      if (typeof saved.joystickSensitivity === 'number' && Number.isFinite(saved.joystickSensitivity)) {
        sanitized.joystickSensitivity = Math.max(0.65, Math.min(1.45, saved.joystickSensitivity));
      }
      hud.setSettings(sanitized);
      applyGameSettings(hud.getSettings());
    }
  });

  const phaserConfig: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    backgroundColor: '#141816',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: window.innerWidth || 1280,
      height: window.innerHeight || 720,
    },
    scene: [battleScene],
  };

  const game = new Phaser.Game(phaserConfig);

  // Handle WebGL context loss gracefully
  game.events.once('ready', () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener('webglcontextlost', (ev) => {
        ev.preventDefault();
        battleScene.setPaused(true);
      });
      canvas.addEventListener('webglcontextrestored', () => {
        battleScene.setPaused(false);
      });
    }
  });

  // Expose typed window.game handle for playtesting & debugging
  window.game = {
    get state() {
      const lp = getLevelProgress(careerSave.profile.totalXp);
      const rank = getMilitaryRank(lp.level);
      const titleMeta = TITLE_MAP[careerSave.equippedTitle];
      return {
        ...battleScene.getDebugState(),
        career: {
          nickname: careerSave.profile.nickname,
          level: lp.level,
          rank: rank.name,
          title: titleMeta?.name ?? '装甲新兵',
          totalXp: careerSave.profile.totalXp,
          matchesPlayed: careerSave.stats.matchesPlayed,
          historyCount: careerSave.matchHistory.length,
          equippedSkin: careerSave.equippedSkin,
          unlockedAchievements: careerSave.unlockedAchievements.length,
          unlockedSkins: careerSave.unlockedSkins.length,
        },
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        battleScene.stepSimulation(dt);
      }
    },
    pause() {
      battleScene.setPaused(true);
    },
    resume() {
      battleScene.setPaused(false);
    },
    startMatch(overrides?: Partial<GameConfig>) {
      const merged: GameConfig = { ...hud.getConfig(), ...overrides };
      hud.setConfig(merged);
      battleScene.setPlayerCareerAppearance(careerSave.profile.nickname, careerSave.equippedSkin);
      battleScene.startMatch(merged);
    },
    finishMatch() {
      battleScene.forceFinishMatch();
    },
    setSettings(partial: Partial<GameSettings>) {
      hud.setSettings(partial);
      const next = hud.getSettings();
      applyGameSettings(next);
      void saveSetting('settings', next);
    },
    triggerSmoke() {
      battleScene.triggerPlayerSmoke();
    },
    triggerArtillery() {
      battleScene.triggerPlayerArtillery();
    },
    triggerQuickCommand(cmd) {
      battleScene.triggerQuickCommand(cmd);
    },
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
