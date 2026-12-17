import { DrivingMode, TouchUiMode } from './types';

export interface TouchInputState {
  active: boolean;
  moveX: number;
  moveY: number;
  aimActive: boolean;
  aimAngle: number;
  aimMag: number;
  firePulse: boolean;
}

export interface TouchTuningOptions {
  size: number;        // 0.85..1.2
  opacity: number;     // 0.45..1.0
  sensitivity: number; // 0.7..1.4
}

export class TouchControls {
  private rootEl: HTMLElement;
  private moveZone: HTMLElement;
  private moveKnob: HTMLElement;
  private moveLabel: HTMLElement | null;
  private aimZone: HTMLElement;
  private aimKnob: HTMLElement;
  private fireBtn: HTMLButtonElement;
  private fireSub: HTMLElement;
  private smokeBtn: HTMLButtonElement;
  private artyBtn: HTMLButtonElement;
  private smokeSub: HTMLElement;
  private artySub: HTMLElement;
  private artyCount: HTMLElement;

  private movePointerId: number | null = null;
  private moveOriginX = 0;
  private moveOriginY = 0;

  private aimPointerId: number | null = null;
  private aimOriginX = 0;
  private aimOriginY = 0;

  private firePointerId: number | null = null;
  private lastAbilityTapMs = 0;

  private maxRadius = 46;
  private stickSize = 1.0;
  private stickOpacity = 0.85;
  private stickSensitivity = 1.0;
  private visible = false;
  private isTouchDevice = false;
  private touchMode: TouchUiMode = 'auto';
  private drivingMode: DrivingMode = 'free';

  public readonly state: TouchInputState = {
    active: false,
    moveX: 0,
    moveY: 0,
    aimActive: false,
    aimAngle: 0,
    aimMag: 0,
    firePulse: false,
  };

  private onSmokeCb: () => void;
  private onArtyCb: () => void;
  private onGestureCb: () => void;

  constructor(callbacks: {
    onSmoke: () => void;
    onArty: () => void;
    onGesture: () => void;
  }) {
    this.onSmokeCb = callbacks.onSmoke;
    this.onArtyCb = callbacks.onArty;
    this.onGestureCb = callbacks.onGesture;

    this.rootEl = document.getElementById('touch-controls')!;
    this.moveZone = document.getElementById('stick-move-zone')!;
    this.moveKnob = document.getElementById('stick-move-knob')!;
    this.moveLabel = document.getElementById('stick-move-label');
    this.aimZone = document.getElementById('stick-aim-zone')!;
    this.aimKnob = document.getElementById('stick-aim-knob')!;
    this.fireBtn = document.getElementById('touch-fire-btn') as HTMLButtonElement;
    this.fireSub = document.getElementById('touch-fire-sub')!;
    this.smokeBtn = document.getElementById('touch-smoke-btn') as HTMLButtonElement;
    this.artyBtn = document.getElementById('touch-arty-btn') as HTMLButtonElement;
    this.smokeSub = document.getElementById('touch-smoke-sub')!;
    this.artySub = document.getElementById('touch-arty-sub')!;
    this.artyCount = document.getElementById('touch-arty-count')!;

    this.isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints ?? 0) > 0;

    this.applyTouchTuning({ size: 1.0, opacity: 0.85, sensitivity: 1.0 });
    this.setDrivingMode('free');
    this.bindEvents();
  }

  public isCoarsePointer(): boolean {
    if (this.touchMode === 'always') return true;
    if (this.touchMode === 'off') return false;
    return this.isTouchDevice;
  }

  public setTouchMode(mode: TouchUiMode): void {
    this.touchMode = mode;
    this.syncVisibility();
  }

  public setDrivingMode(mode: DrivingMode): void {
    this.drivingMode = mode;
    this.moveZone.classList.toggle('mode-classic', mode === 'classic');
    this.moveZone.classList.toggle('mode-free', mode === 'free');
    if (this.moveLabel) {
      this.moveLabel.textContent = mode === 'classic' ? '进退 · 转向' : '全向移动';
    }
  }

  public getDrivingMode(): DrivingMode {
    return this.drivingMode;
  }

  public applyTouchTuning(opts: Partial<TouchTuningOptions>): void {
    if (typeof opts.size === 'number' && Number.isFinite(opts.size)) {
      this.stickSize = Math.max(0.8, Math.min(1.25, opts.size));
      this.maxRadius = Math.round(46 * this.stickSize);
      this.rootEl.style.setProperty('--stick-scale', String(this.stickSize));
    }
    if (typeof opts.opacity === 'number' && Number.isFinite(opts.opacity)) {
      this.stickOpacity = Math.max(0.45, Math.min(1.0, opts.opacity));
      this.rootEl.style.setProperty('--stick-opacity', String(this.stickOpacity));
    }
    if (typeof opts.sensitivity === 'number' && Number.isFinite(opts.sensitivity)) {
      this.stickSensitivity = Math.max(0.65, Math.min(1.45, opts.sensitivity));
    }
  }

  private syncVisibility(): void {
    const show = this.visible && this.isCoarsePointer();
    this.rootEl.classList.toggle('hidden', !show);
    const hudScreen = document.getElementById('hud-screen');
    if (hudScreen) {
      hudScreen.classList.toggle('touch-ui-active', show);
    }
    if (!show) {
      this.resetAll();
    }
  }

  public setPlayingVisible(playing: boolean): void {
    this.visible = playing;
    this.syncVisibility();
  }

  public enableTouchMode(): void {
    if (!this.isTouchDevice) {
      this.isTouchDevice = true;
      this.syncVisibility();
    }
  }

  public consumeFirePulse(): boolean {
    if (this.state.firePulse) {
      this.state.firePulse = false;
      return true;
    }
    return false;
  }

  public updateAbilityVisuals(
    smokeCooldown: number,
    merit: number,
    inSmoke: boolean,
    artilleryRemaining: number,
    artilleryMax: number,
    reloadProgress = 1,
    reloadTimer = 0,
    alive = true,
  ): void {
    if (!alive) {
      this.fireBtn.classList.remove('ready');
      this.fireBtn.classList.add('reloading');
      this.fireBtn.style.setProperty('--reload-deg', '0deg');
      this.fireSub.textContent = '重生';
    } else if (reloadTimer <= 0.02 || reloadProgress >= 0.995) {
      this.fireBtn.classList.add('ready');
      this.fireBtn.classList.remove('reloading');
      this.fireBtn.style.setProperty('--reload-deg', '360deg');
      this.fireSub.textContent = '就绪';
    } else {
      const clamped = Math.max(0, Math.min(1, reloadProgress));
      this.fireBtn.classList.remove('ready');
      this.fireBtn.classList.add('reloading');
      this.fireBtn.style.setProperty('--reload-deg', `${Math.round(clamped * 360)}deg`);
      this.fireSub.textContent = `${reloadTimer.toFixed(1)}s`;
    }

    if (smokeCooldown <= 0) {
      this.smokeBtn.classList.add('ready');
      this.smokeSub.textContent = inSmoke ? '隐蔽中' : '就绪';
    } else {
      this.smokeBtn.classList.remove('ready');
      this.smokeSub.textContent = `${Math.ceil(smokeCooldown)}s`;
    }

    this.artyCount.textContent = `${artilleryRemaining}/${artilleryMax}`;
    if (artilleryRemaining <= 0) {
      this.artyBtn.disabled = true;
      this.artyBtn.classList.remove('ready');
      this.artyBtn.classList.add('exhausted');
      this.artySub.textContent = '已用尽';
    } else if (merit >= 100) {
      this.artyBtn.disabled = false;
      this.artyBtn.classList.remove('exhausted');
      this.artyBtn.classList.add('ready');
      this.artySub.textContent = '可召唤';
    } else {
      this.artyBtn.disabled = false;
      this.artyBtn.classList.remove('exhausted');
      this.artyBtn.classList.remove('ready');
      this.artySub.textContent = `${Math.floor(merit)}%`;
    }
  }

  public resetAll(): void {
    this.movePointerId = null;
    this.aimPointerId = null;
    this.firePointerId = null;
    this.state.active = false;
    this.state.moveX = 0;
    this.state.moveY = 0;
    this.state.aimActive = false;
    this.state.aimMag = 0;
    this.state.firePulse = false;
    this.moveKnob.style.transform = 'translate(-50%, -50%)';
    this.aimKnob.style.transform = 'translate(-50%, -50%)';
    this.aimZone.classList.remove('aiming');
    this.fireBtn.classList.remove('pressed');
  }

  private syncActiveFlag(): void {
    this.state.active =
      this.movePointerId !== null ||
      this.aimPointerId !== null ||
      this.firePointerId !== null;
  }

  private tryCapturePointer(el: HTMLElement, pointerId: number): void {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic/non-active pointer IDs
    }
  }

  /** Guard against accidental palm/bezel edge touches on mobile screens. */
  private isAccidentalEdgeTouch(e: PointerEvent): boolean {
    if (e.pointerType !== 'touch') return false;
    const edgeGuard = 5;
    return (
      e.clientX <= edgeGuard ||
      e.clientX >= window.innerWidth - edgeGuard ||
      e.clientY <= edgeGuard
    );
  }

  private bindEvents(): void {
    // Auto-enable touch controls if user touches anywhere on a hybrid device
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') {
          this.enableTouchMode();
        }
      },
      { passive: true },
    );

    // Clear stuck touches if app loses focus / switches tabs
    window.addEventListener('blur', () => this.resetAll());

    // Move joystick
    this.moveZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onGestureCb();
      if (this.movePointerId !== null || this.isAccidentalEdgeTouch(e)) return;
      this.movePointerId = e.pointerId;
      this.tryCapturePointer(this.moveZone, e.pointerId);
      const rect = this.moveZone.getBoundingClientRect();
      this.moveOriginX = rect.left + rect.width / 2;
      this.moveOriginY = rect.top + rect.height / 2;
      this.updateMoveStick(e.clientX, e.clientY);
    });

    this.moveZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.movePointerId) return;
      e.preventDefault();
      this.updateMoveStick(e.clientX, e.clientY);
    });

    const endMove = (e: PointerEvent) => {
      if (e.pointerId !== this.movePointerId) return;
      this.movePointerId = null;
      this.state.moveX = 0;
      this.state.moveY = 0;
      this.syncActiveFlag();
      this.moveKnob.style.transform = 'translate(-50%, -50%)';
    };
    this.moveZone.addEventListener('pointerup', endMove);
    this.moveZone.addEventListener('pointercancel', endMove);
    this.moveZone.addEventListener('lostpointercapture', endMove);

    // Aim turret dial (hold & drag to rotate turret, release immediately fires when ready)
    this.aimZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onGestureCb();
      if (this.aimPointerId !== null || this.isAccidentalEdgeTouch(e)) return;
      this.aimPointerId = e.pointerId;
      this.tryCapturePointer(this.aimZone, e.pointerId);
      const rect = this.aimZone.getBoundingClientRect();
      this.aimOriginX = rect.left + rect.width / 2;
      this.aimOriginY = rect.top + rect.height / 2;
      this.aimZone.classList.add('aiming');
      this.updateAimStick(e.clientX, e.clientY);
    });

    this.aimZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.aimPointerId) return;
      e.preventDefault();
      this.updateAimStick(e.clientX, e.clientY);
    });

    const endAim = (e: PointerEvent, shouldFire: boolean) => {
      if (e.pointerId !== this.aimPointerId) return;
      if (shouldFire) {
        e.preventDefault();
        e.stopPropagation();
      }
      const hadAimDrag = this.state.aimMag >= 0.14;
      this.aimPointerId = null;
      this.state.aimActive = false;
      this.state.aimMag = 0;
      if (shouldFire && hadAimDrag) {
        this.state.firePulse = true;
      }
      this.syncActiveFlag();
      this.aimKnob.style.transform = 'translate(-50%, -50%)';
      this.aimZone.classList.remove('aiming');
    };
    this.aimZone.addEventListener('pointerup', (e) => endAim(e, true));
    this.aimZone.addEventListener('pointercancel', (e) => endAim(e, false));
    this.aimZone.addEventListener('lostpointercapture', (e) => endAim(e, false));

    // Dedicated Fire button (press & release to fire: 松手开火)
    this.fireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onGestureCb();
      if (this.firePointerId !== null) return;
      this.firePointerId = e.pointerId;
      this.tryCapturePointer(this.fireBtn, e.pointerId);
      this.fireBtn.classList.add('pressed');
      this.syncActiveFlag();
    });

    this.fireBtn.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.firePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this.firePointerId = null;
      this.fireBtn.classList.remove('pressed');
      this.state.firePulse = true;
      this.syncActiveFlag();
    });

    const cancelFire = (e: PointerEvent) => {
      if (e.pointerId !== this.firePointerId) return;
      this.firePointerId = null;
      this.fireBtn.classList.remove('pressed');
      this.syncActiveFlag();
    };
    this.fireBtn.addEventListener('pointercancel', cancelFire);
    this.fireBtn.addEventListener('lostpointercapture', cancelFire);

    // Tactical ability buttons (with accidental double-tap debounce)
    this.smokeBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onGestureCb();
      const now = performance.now();
      if (now - this.lastAbilityTapMs < 140) return;
      this.lastAbilityTapMs = now;
      this.onSmokeCb();
    });

    this.artyBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.onGestureCb();
      const now = performance.now();
      if (now - this.lastAbilityTapMs < 140) return;
      this.lastAbilityTapMs = now;
      this.onArtyCb();
    });
  }

  private updateMoveStick(clientX: number, clientY: number): void {
    const dx = clientX - this.moveOriginX;
    const dy = clientY - this.moveOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0.001 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0.001 ? Math.sin(angle) * clamped : 0;

    this.moveKnob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;

    const rawMag = clamped / this.maxRadius;
    const deadzone = 0.1;
    if (rawMag < deadzone) {
      this.state.moveX = 0;
      this.state.moveY = 0;
    } else {
      // Smoothly remap [deadzone..1] -> [0..1] scaled by sensitivity
      const norm = Math.min(1, ((rawMag - deadzone) / (1 - deadzone)) * this.stickSensitivity);
      const curved = Math.pow(norm, 1.12);
      this.state.moveX = Math.cos(angle) * curved;
      this.state.moveY = Math.sin(angle) * curved;
    }
    this.syncActiveFlag();
  }

  private updateAimStick(clientX: number, clientY: number): void {
    const dx = clientX - this.aimOriginX;
    const dy = clientY - this.aimOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.maxRadius);
    const angle = Math.atan2(dy, dx);
    const nx = dist > 0.001 ? Math.cos(angle) * clamped : 0;
    const ny = dist > 0.001 ? Math.sin(angle) * clamped : 0;

    this.aimKnob.style.transform = `translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;

    const mag = clamped / this.maxRadius;
    this.state.aimMag = mag;
    if (mag >= 0.11) {
      if (this.state.aimActive) {
        let diff = angle - this.state.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const baseSmooth = mag < 0.35 ? 0.52 : 0.84;
        const smooth = Math.min(1, baseSmooth * (0.7 + 0.3 * this.stickSensitivity));
        this.state.aimAngle += diff * smooth;
      } else {
        this.state.aimAngle = angle;
      }
      this.state.aimActive = true;
    }
    this.syncActiveFlag();
  }
}
