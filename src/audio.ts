import { HitType, TacticalVoiceId, WeatherType } from './types';

export type SfxName =
  | 'cannon_heavy'
  | 'cannon_medium'
  | 'hit_armor'
  | 'hit_crit'
  | 'hit_ricochet'
  | 'hit_confirm'
  | 'kill_confirm'
  | 'wall_crumble'
  | 'explosion'
  | 'smoke_pop'
  | 'artillery_whistle'
  | 'ui_click';

const SFX_PATHS: Record<SfxName, string> = {
  cannon_heavy: 'assets/audio/cannon_heavy.wav',
  cannon_medium: 'assets/audio/cannon_medium.wav',
  hit_armor: 'assets/audio/hit_armor.wav',
  hit_crit: 'assets/audio/hit_crit.wav',
  hit_ricochet: 'assets/audio/hit_ricochet.wav',
  hit_confirm: 'assets/audio/hit_confirm.wav',
  kill_confirm: 'assets/audio/kill_confirm.wav',
  wall_crumble: 'assets/audio/wall_crumble.wav',
  explosion: 'assets/audio/explosion.wav',
  smoke_pop: 'assets/audio/smoke_pop.wav',
  artillery_whistle: 'assets/audio/artillery_whistle.wav',
  ui_click: 'assets/audio/ui_click.wav',
};

const VOICE_PATHS: Record<TacticalVoiceId, string> = {
  focus: 'assets/audio/vo_focus.mp3',
  backup: 'assets/audio/vo_backup.mp3',
  flank: 'assets/audio/vo_flank.mp3',
  nice: 'assets/audio/vo_nice.mp3',
  kill: 'assets/audio/vo_kill.mp3',
  multikill: 'assets/audio/vo_multikill.mp3',
  ally_kill: 'assets/audio/vo_ally_kill.mp3',
};

const MAX_CONCURRENT_VOICES = 14;
const MAX_SYNTH_IMPACT_VOICES = 6;

function makeSoftClipCurve(amount = 2.4, samples = 256): Float32Array<ArrayBuffer> {
  const buf = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export interface ImpactAudioOptions {
  isPlayerTarget: boolean;
  isPlayerAttacker: boolean;
  distancePx: number;
  pan: number;
  damage?: number;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private buffers = new Map<SfxName, AudioBuffer>();
  private voiceBuffers = new Map<TacticalVoiceId, AudioBuffer>();
  private radioClipCurve: Float32Array<ArrayBuffer> | null = null;
  private activeRadioStop: (() => void) | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private impactClipCurve: Float32Array<ArrayBuffer> | null = null;
  private bgm: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;
  private bgmVolume = 0.7;
  private sfxVolume = 1.0;
  private engineEnabled = true;
  private loadingStarted = false;

  // Active voice budgets to keep 8V8 & mobile audio crisp without clipping or CPU spikes
  private activeVoices = 0;
  private activeSynthImpacts = 0;
  private lastImpactSynthMs = new Map<string, number>();

  // Dynamic multi-layer player tank engine synthesizer
  private engineMasterGain: GainNode | null = null;
  private engineBodyGain: GainNode | null = null;
  private engineOscMain: OscillatorNode | null = null;
  private engineOscDetune: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineChugLfo: OscillatorNode | null = null;
  private engineChugDepth: GainNode | null = null;

  // Turbine / turbocharger whine layer
  private turbineOsc: OscillatorNode | null = null;
  private turbineFilter: BiquadFilterNode | null = null;
  private turbineGain: GainNode | null = null;

  // Mechanical track clatter & tread crunch layer
  private trackNoiseSrc: AudioBufferSourceNode | null = null;
  private trackFilter: BiquadFilterNode | null = null;
  private trackGain: GainNode | null = null;
  private trackClatterLfo: OscillatorNode | null = null;
  private trackClatterDepth: GainNode | null = null;

  // Weather-synced ambient audio layer (rain, snow wind, fog breeze, sandstorm)
  private weatherNoiseSrc: AudioBufferSourceNode | null = null;
  private weatherFilter: BiquadFilterNode | null = null;
  private weatherGain: GainNode | null = null;
  private weatherLfo: OscillatorNode | null = null;
  private weatherLfoDepth: GainNode | null = null;
  private bgmDuckFactor = 1.0;

  private engineActive = false;

  constructor() {
    this.bgm = new Audio('assets/audio/bgm_frontline.mp3');
    this.bgm.loop = true;
    this.bgm.volume = 0.26 * this.bgmVolume;
    this.bgm.preload = 'auto';
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 4.5;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.88 * this.sfxVolume;
        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);

        this.noiseBuffer = this.createLoopingNoiseBuffer(this.ctx, 2.0);
        this.whiteNoiseBuffer = this.createWhiteNoiseBuffer(this.ctx, 0.75);
        this.impactClipCurve = makeSoftClipCurve(3.1, 256);
        this.radioClipCurve = makeSoftClipCurve(2.2, 256);
        this.initEngineSynth();
        this.initWeatherAmbient();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loadingStarted && this.ctx) {
      this.loadingStarted = true;
      void this.preloadAll();
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (!this.muted && this.bgmVolume > 0.01 && this.bgm) {
        this.bgm.play().catch(() => {});
      }
    }
  }

  private createLoopingNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Slightly pink-tilted noise for warmer mechanical texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }
    return buf;
  }

  private createWhiteNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const sfxEntries = Object.entries(SFX_PATHS) as Array<[SfxName, string]>;
    const voiceEntries = Object.entries(VOICE_PATHS) as Array<[TacticalVoiceId, string]>;
    await Promise.all([
      ...sfxEntries.map(async ([name, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(name, decoded);
        } catch {
          // ignore offline decode failure
        }
      }),
      ...voiceEntries.map(async ([id, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.voiceBuffers.set(id, decoded);
        } catch {
          // ignore offline decode failure
        }
      }),
    ]);
  }

  private initEngineSynth(): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;

    const engineMaster = ctx.createGain();
    engineMaster.gain.value = 0.0;
    engineMaster.connect(this.masterGain);

    // 1. Heavy V12 Diesel / Combustion Core
    const shaper = ctx.createWaveShaper();
    shaper.curve = makeSoftClipCurve(2.6);
    shaper.oversample = '2x';

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 115;
    filter.Q.value = 2.6;

    const bodyGain = ctx.createGain();
    bodyGain.gain.value = 0.72;

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = 34;

    const oscDetune = ctx.createOscillator();
    oscDetune.type = 'sawtooth';
    oscDetune.frequency.value = 51.3; // Fifth/harmonic grit for heavy cylinder texture

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.value = 22;

    const mainGain = ctx.createGain();
    mainGain.gain.value = 0.55;
    const detuneGain = ctx.createGain();
    detuneGain.gain.value = 0.28;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.75;

    oscMain.connect(mainGain).connect(shaper);
    oscDetune.connect(detuneGain).connect(shaper);
    oscSub.connect(subGain).connect(shaper);
    shaper.connect(filter).connect(bodyGain).connect(engineMaster);

    // Cylinder-firing chug LFO (modulates body gain & filter cutoff)
    const chugLfo = ctx.createOscillator();
    chugLfo.type = 'sine';
    chugLfo.frequency.value = 9.5;
    const chugDepth = ctx.createGain();
    chugDepth.gain.value = 0.16;
    chugLfo.connect(chugDepth).connect(bodyGain.gain);

    // 2. Gas-Turbine / Turbocharger Spool Whine Layer
    const turbineOsc = ctx.createOscillator();
    turbineOsc.type = 'triangle';
    turbineOsc.frequency.value = 220;
    const turbineFilter = ctx.createBiquadFilter();
    turbineFilter.type = 'bandpass';
    turbineFilter.frequency.value = 360;
    turbineFilter.Q.value = 3.2;
    const turbineGain = ctx.createGain();
    turbineGain.gain.value = 0.0;
    turbineOsc.connect(turbineFilter).connect(turbineGain).connect(engineMaster);

    // 3. Mechanical Track Clatter & Tread Crunch Layer
    let trackSrc: AudioBufferSourceNode | null = null;
    let trackFilter: BiquadFilterNode | null = null;
    let trackGain: GainNode | null = null;
    let trackLfo: OscillatorNode | null = null;
    let trackDepth: GainNode | null = null;

    if (this.noiseBuffer) {
      trackSrc = ctx.createBufferSource();
      trackSrc.buffer = this.noiseBuffer;
      trackSrc.loop = true;

      trackFilter = ctx.createBiquadFilter();
      trackFilter.type = 'bandpass';
      trackFilter.frequency.value = 540;
      trackFilter.Q.value = 1.6;

      trackGain = ctx.createGain();
      trackGain.gain.value = 0.0;

      trackLfo = ctx.createOscillator();
      trackLfo.type = 'triangle';
      trackLfo.frequency.value = 6.0;
      trackDepth = ctx.createGain();
      trackDepth.gain.value = 0.0;

      trackSrc.connect(trackFilter).connect(trackGain).connect(engineMaster);
      trackLfo.connect(trackDepth).connect(trackGain.gain);
      trackSrc.start();
      trackLfo.start();
    }

    oscMain.start();
    oscDetune.start();
    oscSub.start();
    chugLfo.start();
    turbineOsc.start();

    this.engineMasterGain = engineMaster;
    this.engineBodyGain = bodyGain;
    this.engineOscMain = oscMain;
    this.engineOscDetune = oscDetune;
    this.engineOscSub = oscSub;
    this.engineFilter = filter;
    this.engineChugLfo = chugLfo;
    this.engineChugDepth = chugDepth;
    this.turbineOsc = turbineOsc;
    this.turbineFilter = turbineFilter;
    this.turbineGain = turbineGain;
    this.trackNoiseSrc = trackSrc;
    this.trackFilter = trackFilter;
    this.trackGain = trackGain;
    this.trackClatterLfo = trackLfo;
    this.trackClatterDepth = trackDepth;
  }

  public updateEngine(
    active: boolean,
    speedRatio: number,
    throttle: number,
    turnRate = 0,
    isTurbine = false,
    isReversing = false,
    isBraking = false,
  ): void {
    this.engineActive = active;
    if (
      !this.ctx ||
      !this.engineMasterGain ||
      !this.engineOscMain ||
      !this.engineOscDetune ||
      !this.engineOscSub ||
      !this.engineFilter ||
      !this.engineChugLfo ||
      !this.engineChugDepth
    ) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted || !this.unlocked || !this.engineEnabled || this.sfxVolume <= 0.01) {
      this.engineMasterGain.gain.setTargetAtTime(0.0, now, 0.07);
      if (this.trackGain) this.trackGain.gain.setTargetAtTime(0.0, now, 0.06);
      if (this.turbineGain) this.turbineGain.gain.setTargetAtTime(0.0, now, 0.06);
      return;
    }

    const spd = Math.min(1.15, Math.max(0, speedRatio));
    const load = Math.min(1, Math.max(0, Math.abs(throttle)));
    const turn = Math.min(1, Math.max(0, Math.abs(turnRate)));
    const revBoost = isReversing ? 0.14 : 0;
    const brakeBoost = isBraking ? 0.16 : 0;
    const effort = Math.min(1.15, spd * 0.72 + load * 0.36 + turn * 0.26 + revBoost);

    // Master engine level: audible, weighty idle rumble that swells smoothly with speed & gear load
    const targetMaster = 0.086 + Math.min(1, effort) * 0.088;
    const baseMain = isTurbine ? 40 : 32;
    // Reverse uses low-gear higher RPM strain; braking drops combustion pitch slightly
    const revFreqShift = isReversing ? 5.5 + spd * 12 : 0;
    const brakeFreqDrop = isBraking ? -4.5 : 0;
    const targetMainFreq = Math.max(
      26,
      baseMain + spd * 35 + load * 15 + turn * 6.5 + revFreqShift + brakeFreqDrop,
    );
    const targetDetuneFreq = targetMainFreq * (isReversing ? 1.56 : 1.505);
    const targetSubFreq = Math.max(18, (isTurbine ? 24 : 20) + spd * 18 + load * 6 + (isReversing ? 2.5 : 0));
    const targetCutoff = (isTurbine ? 145 : 105) + spd * 220 + load * 100 + turn * 42 + (isReversing ? 35 : 0);
    const targetChugHz = (isTurbine ? 13 : 8.5) + Math.min(1.1, effort) * 18.0;
    const targetChugDepth = isTurbine ? 0.08 : 0.19 - Math.min(1, effort) * 0.05;

    this.engineMasterGain.gain.setTargetAtTime(targetMaster, now, 0.065);
    this.engineOscMain.frequency.setTargetAtTime(targetMainFreq, now, 0.06);
    this.engineOscDetune.frequency.setTargetAtTime(targetDetuneFreq, now, 0.06);
    this.engineOscSub.frequency.setTargetAtTime(targetSubFreq, now, 0.06);
    this.engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.065);
    this.engineChugLfo.frequency.setTargetAtTime(targetChugHz, now, 0.075);
    this.engineChugDepth.gain.setTargetAtTime(Math.max(0.04, targetChugDepth), now, 0.075);

    // Turbine / transmission whine modulation (subtle reverse gear whine for audible reverse feedback)
    if (this.turbineOsc && this.turbineFilter && this.turbineGain) {
      const whineFreq =
        (isTurbine ? 310 : isReversing ? 260 : 210) +
        Math.min(1.1, effort) * (isTurbine ? 430 : isReversing ? 260 : 210);
      const whineGain = isTurbine
        ? 0.065 + Math.min(1, effort) * 0.125
        : isReversing
          ? 0.025 + Math.min(1, effort) * 0.068
          : Math.min(1, effort) * 0.045;
      this.turbineOsc.frequency.setTargetAtTime(whineFreq, now, 0.08);
      this.turbineFilter.frequency.setTargetAtTime(whineFreq * 1.15, now, 0.08);
      this.turbineGain.gain.setTargetAtTime(whineGain, now, 0.075);
    }

    // Track clatter & brake tread crunch when moving, pivoting, or braking
    if (this.trackGain && this.trackFilter && this.trackClatterLfo && this.trackClatterDepth) {
      const trackMotion = Math.min(1.15, spd + turn * 0.58 + brakeBoost);
      const clatterBase = trackMotion > 0.05 ? 0.038 + Math.min(1, trackMotion) * 0.165 : 0.0;
      const clatterHz = isBraking ? 22.0 : 5.5 + Math.min(1, trackMotion) * 16.5;
      const clatterCutoff = (isBraking ? 760 : 440) + Math.min(1, trackMotion) * 440;
      this.trackGain.gain.setTargetAtTime(clatterBase, now, 0.055);
      this.trackFilter.frequency.setTargetAtTime(clatterCutoff, now, 0.065);
      this.trackClatterLfo.frequency.setTargetAtTime(clatterHz, now, 0.065);
      this.trackClatterDepth.gain.setTargetAtTime(clatterBase * (isBraking ? 0.25 : 0.45), now, 0.055);
    }
  }

  private lastSfxTime = new Map<SfxName, number>();

  private connectOutput(node: AudioNode, pan: number, distancePx: number): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    let current: AudioNode = node;

    // Subtle distance air-absorption lowpass for distant 8V8 combat
    if (distancePx > 460) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const cutoff = Math.max(820, 4800 - (distancePx - 460) * 3.1);
      lp.frequency.value = cutoff;
      current.connect(lp);
      current = lp;
    }

    // Stereo panning (left/right channel based on world X relative to listener)
    const clampedPan = Math.max(-0.92, Math.min(0.92, pan));
    if (Math.abs(clampedPan) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = clampedPan;
      current.connect(panner);
      panner.connect(this.masterGain);
      return panner;
    } else {
      current.connect(this.masterGain);
      return current;
    }
  }

  private getDistanceAtten(distancePx: number): number {
    if (distancePx <= 200) return 1.0;
    return Math.max(0.0, 1.0 - Math.pow((distancePx - 200) / 1450, 0.9));
  }

  public playImpact(hitType: HitType, opts: ImpactAudioOptions): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain) return;

    const { isPlayerTarget, isPlayerAttacker, distancePx, pan } = opts;
    const isPriority = isPlayerTarget || isPlayerAttacker;
    const atten = isPlayerTarget ? 1.0 : this.getDistanceAtten(distancePx);
    if (!isPriority && atten < 0.06) return;

    const nowMs = performance.now();
    const throttleKey = isPlayerTarget
      ? `player_${hitType}`
      : isPlayerAttacker
        ? `atk_${hitType}`
        : `ai_${hitType}`;
    const minGap = isPlayerTarget ? 28 : isPlayerAttacker ? 34 : 72;
    const prevMs = this.lastImpactSynthMs.get(throttleKey) ?? 0;
    if (nowMs - prevMs < minGap) return;
    this.lastImpactSynthMs.set(throttleKey, nowMs);

    // Layer spatialized WAV bed (lighter on player-being-hit so custom inside-tank hull synth leads)
    const wavName: SfxName =
      hitType === 'ricochet' ? 'hit_ricochet' : hitType === 'crit' ? 'hit_crit' : 'hit_armor';
    const wavVol = isPlayerTarget
      ? hitType === 'ricochet'
        ? 0.45
        : 0.42
      : isPlayerAttacker
        ? hitType === 'crit'
          ? 0.62
          : 0.52
        : hitType === 'crit'
          ? 0.55
          : 0.48;
    this.play(wavName, wavVol, isPlayerTarget ? 0 : distancePx, isPlayerTarget ? 0 : pan, 0, isPriority);

    // Skip multi-node Web Audio synth for distant AI-vs-AI hits or when synth pool is saturated
    if (!isPriority && (distancePx > 820 || this.activeSynthImpacts >= MAX_SYNTH_IMPACT_VOICES)) {
      return;
    }
    if (this.activeSynthImpacts >= MAX_SYNTH_IMPACT_VOICES + 3) {
      return;
    }

    if (isPlayerTarget) {
      this.synthPlayerHullImpact(hitType, opts.damage ?? 75);
    } else if (hitType === 'ricochet') {
      this.synthRicochetImpact(atten, pan, distancePx, isPlayerAttacker);
    } else {
      this.synthArmorPenetration(hitType === 'crit', atten, pan, distancePx, isPlayerAttacker);
    }
  }

  private synthPlayerHullImpact(hitType: HitType, damage: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const isCrit = hitType === 'crit';
    const isRicochet = hitType === 'ricochet';
    const heavyScale = Math.min(1.25, Math.max(0.82, damage / 78));

    this.activeSynthImpacts++;
    const bus = ctx.createGain();
    bus.gain.value = isRicochet ? 0.85 : isCrit ? 1.05 : 0.94;

    const shaper = ctx.createWaveShaper();
    if (this.impactClipCurve) shaper.curve = this.impactClipCurve;
    shaper.oversample = 'none';
    bus.connect(shaper);
    shaper.connect(this.masterGain);

    let longestEnd = now + (isRicochet ? 0.28 : isCrit ? 0.42 : 0.34);

    if (isRicochet) {
      // Inside-tank muffled glancing clang + external ricochet zing
      const thump = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(148, now);
      thump.frequency.exponentialRampToValueAtTime(56, now + 0.085);
      thumpGain.gain.setValueAtTime(0.46, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      thump.connect(thumpGain).connect(bus);
      thump.start(now);
      thump.stop(now + 0.13);

      // Enclosed steel plate glancing ring
      for (const [freq, amp, decay] of [
        [590, 0.22, 0.17],
        [1210, 0.15, 0.14],
      ] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * (0.97 + Math.random() * 0.06), now);
        g.gain.setValueAtTime(amp, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + decay);
        osc.connect(g).connect(bus);
        osc.start(now);
        osc.stop(now + decay + 0.01);
      }

      // Deflected shell zing sweeping away
      const zing = ctx.createOscillator();
      const zingGain = ctx.createGain();
      zing.type = 'sine';
      zing.frequency.setValueAtTime(3450, now + 0.005);
      zing.frequency.exponentialRampToValueAtTime(960, now + 0.24);
      zingGain.gain.setValueAtTime(0.001, now);
      zingGain.gain.linearRampToValueAtTime(0.18, now + 0.012);
      zingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      zing.connect(zingGain).connect(bus);
      zing.start(now);
      zing.stop(now + 0.27);
    } else {
      // 1. Visceral heavy sub-bass inside-the-hull thud
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(isCrit ? 108 : 94, now);
      sub.frequency.exponentialRampToValueAtTime(isCrit ? 22 : 27, now + (isCrit ? 0.26 : 0.2));
      subGain.gain.setValueAtTime((isCrit ? 0.72 : 0.58) * heavyScale, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.34 : 0.27));
      sub.connect(subGain).connect(bus);
      sub.start(now);
      sub.stop(now + (isCrit ? 0.35 : 0.28));

      // Low-mid chest-rattling cabin pressure punch
      const body = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(isCrit ? 168 : 146, now);
      body.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      bodyGain.gain.setValueAtTime((isCrit ? 0.42 : 0.34) * heavyScale, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      body.connect(bodyGain).connect(bus);
      body.start(now);
      body.stop(now + 0.15);

      // 2. Enclosed metallic hull ringing / steel plate vibration (crew-compartment resonance)
      const jitter = 0.96 + Math.random() * 0.08;
      const ringModes: ReadonlyArray<[number, number, number]> = isCrit
        ? [
            [205, 0.26, 0.38],
            [472, 0.22, 0.31],
            [1095, 0.18, 0.24],
          ]
        : [
            [218, 0.22, 0.3],
            [510, 0.17, 0.24],
            [1140, 0.12, 0.18],
          ];
      for (const [f, amp, dur] of ringModes) {
        const ring = ctx.createOscillator();
        const rGain = ctx.createGain();
        ring.type = 'sine';
        ring.frequency.setValueAtTime(f * jitter, now);
        ring.frequency.exponentialRampToValueAtTime(f * jitter * 0.94, now + dur);
        rGain.gain.setValueAtTime(amp, now);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        ring.connect(rGain).connect(bus);
        ring.start(now);
        ring.stop(now + dur + 0.01);
        if (now + dur + 0.02 > longestEnd) longestEnd = now + dur + 0.02;
      }

      // 3. Sharp spall / shrapnel penetration transient
      if (this.whiteNoiseBuffer) {
        const spall = ctx.createBufferSource();
        spall.buffer = this.whiteNoiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(isCrit ? 2650 : 2200, now);
        bp.Q.value = 1.1;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(isCrit ? 0.52 : 0.38, now);
        sGain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.085 : 0.055));
        spall.connect(bp).connect(sGain).connect(bus);
        spall.start(now, Math.random() * 0.35, 0.1);

        // Secondary interior spall scatter crack (delayed ~15ms)
        const spall2 = ctx.createBufferSource();
        spall2.buffer = this.whiteNoiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(isCrit ? 2400 : 3000, now + 0.015);
        const s2Gain = ctx.createGain();
        s2Gain.gain.setValueAtTime(0.001, now + 0.012);
        s2Gain.gain.linearRampToValueAtTime(isCrit ? 0.42 : 0.24, now + 0.022);
        s2Gain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.13 : 0.085));
        spall2.connect(hp).connect(s2Gain).connect(bus);
        spall2.start(now + 0.012, Math.random() * 0.35, 0.14);
      }
    }

    // Release voice slot & disconnect graph cleanly once tail finishes
    const cleanupOsc = ctx.createOscillator();
    const silent = ctx.createGain();
    silent.gain.value = 0;
    cleanupOsc.connect(silent).connect(this.masterGain);
    cleanupOsc.onended = () => {
      this.activeSynthImpacts = Math.max(0, this.activeSynthImpacts - 1);
      try {
        bus.disconnect();
        shaper.disconnect();
        silent.disconnect();
      } catch {
        // already disconnected
      }
    };
    cleanupOsc.start(now);
    cleanupOsc.stop(longestEnd);
  }

  private synthArmorPenetration(
    isCrit: boolean,
    atten: number,
    pan: number,
    distancePx: number,
    isPlayerAttacker: boolean,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const gainScale = (isPlayerAttacker ? Math.max(0.68, atten) : atten * 0.72) * (isCrit ? 1.08 : 0.92);

    this.activeSynthImpacts++;
    const bus = ctx.createGain();
    bus.gain.value = gainScale;
    const outNode = this.connectOutput(bus, pan, distancePx);
    if (!outNode) {
      this.activeSynthImpacts = Math.max(0, this.activeSynthImpacts - 1);
      return;
    }

    const jitter = 0.95 + Math.random() * 0.1;

    // 1. Crisp high-transient armor-piercing crack
    if (this.whiteNoiseBuffer) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(isCrit ? 3200 : 2750, now);
      bp.Q.value = 0.95;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(isCrit ? 0.56 : 0.44, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      crack.connect(bp).connect(cGain).connect(bus);
      crack.start(now, Math.random() * 0.35, 0.045);

      // Extra punchy internal rupture crunch on rear/weak-spot crits
      if (isCrit) {
        const crunch = ctx.createBufferSource();
        crunch.buffer = this.whiteNoiseBuffer;
        const cBp = ctx.createBiquadFilter();
        cBp.type = 'bandpass';
        cBp.frequency.setValueAtTime(1150, now + 0.024);
        cBp.Q.value = 0.8;
        const crGain = ctx.createGain();
        crGain.gain.setValueAtTime(0.001, now + 0.022);
        crGain.gain.linearRampToValueAtTime(0.54, now + 0.032);
        crGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
        crunch.connect(cBp).connect(crGain).connect(bus);
        crunch.start(now + 0.022, Math.random() * 0.35, 0.14);
      }
    }

    // 2. Low-mid kinetic body thump
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime((isCrit ? 192 : 162) * jitter, now);
    body.frequency.exponentialRampToValueAtTime(isCrit ? 38 : 48, now + (isCrit ? 0.11 : 0.085));
    bGain.gain.setValueAtTime(isCrit ? 0.52 : 0.4, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + (isCrit ? 0.15 : 0.11));
    body.connect(bGain).connect(bus);
    body.start(now);
    const endAt = now + (isCrit ? 0.19 : 0.14);
    body.stop(endAt);

    // 3. Brief steel resonance (inharmonic armor plate modes)
    const steelModes: ReadonlyArray<[number, number, number]> = isCrit
      ? [
          [780, 0.22, 0.14],
          [1430, 0.19, 0.11],
          [2320, 0.15, 0.085],
        ]
      : [
          [820, 0.18, 0.105],
          [1490, 0.13, 0.08],
        ];
    for (const [f, amp, dur] of steelModes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * jitter, now);
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    body.onended = () => {
      this.activeSynthImpacts = Math.max(0, this.activeSynthImpacts - 1);
      try {
        bus.disconnect();
        if (outNode !== bus) outNode.disconnect();
      } catch {
        // ignore
      }
    };
  }

  private synthRicochetImpact(
    atten: number,
    pan: number,
    distancePx: number,
    isPlayerAttacker: boolean,
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const gainScale = isPlayerAttacker ? Math.max(0.72, atten) : atten * 0.72;

    this.activeSynthImpacts++;
    const bus = ctx.createGain();
    bus.gain.value = gainScale;
    const outNode = this.connectOutput(bus, pan, distancePx);
    if (!outNode) {
      this.activeSynthImpacts = Math.max(0, this.activeSynthImpacts - 1);
      return;
    }

    const jitter = 0.94 + Math.random() * 0.12;

    // 1. Crisp steel-on-steel contact click/scrape
    if (this.whiteNoiseBuffer) {
      const scrape = ctx.createBufferSource();
      scrape.buffer = this.whiteNoiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2900, now);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.32, now);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
      scrape.connect(hp).connect(sGain).connect(bus);
      scrape.start(now, Math.random() * 0.35, 0.03);
    }

    // 2. High-velocity ricochet ping with fast downward pitch sweep + detuned metallic shimmer
    const zing1 = ctx.createOscillator();
    const zing2 = ctx.createOscillator();
    const zGain = ctx.createGain();
    zing1.type = 'sine';
    zing2.type = 'triangle';
    const startHz = 3850 * jitter;
    const endHz = 910 * jitter;
    zing1.frequency.setValueAtTime(startHz, now);
    zing1.frequency.exponentialRampToValueAtTime(endHz, now + 0.24);
    zing2.frequency.setValueAtTime(startHz * 1.018, now);
    zing2.frequency.exponentialRampToValueAtTime(endHz * 1.028, now + 0.24);

    zGain.gain.setValueAtTime(0.001, now);
    zGain.gain.linearRampToValueAtTime(0.28, now + 0.008);
    zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    zing1.connect(zGain);
    zing2.connect(zGain);
    zGain.connect(bus);

    zing1.start(now);
    zing2.start(now);
    zing1.stop(now + 0.28);
    zing2.stop(now + 0.28);

    // 3. Brief metallic shimmer harmonic
    const ping = ctx.createOscillator();
    const pGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(2560 * jitter, now);
    pGain.gain.setValueAtTime(0.2, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    ping.connect(pGain).connect(bus);
    ping.start(now);
    ping.stop(now + 0.095);

    zing1.onended = () => {
      this.activeSynthImpacts = Math.max(0, this.activeSynthImpacts - 1);
      try {
        bus.disconnect();
        if (outNode !== bus) outNode.disconnect();
      } catch {
        // ignore
      }
    };
  }

  public playCannon(
    name: 'cannon_heavy' | 'cannon_medium',
    isPlayer: boolean,
    distancePx = 0,
    pan = 0,
  ): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain) return;

    // Play the upgraded high-detail cannon WAV with spatial attenuation & stereo pan
    const baseVol = isPlayer ? 0.98 : 0.62;
    this.play(name, baseVol, distancePx, pan, 0, isPlayer);

    // Real-time low-frequency chest-thump punch layer for player & nearby cannons
    if (isPlayer || (distancePx < 340 && this.activeSynthImpacts < MAX_SYNTH_IMPACT_VOICES)) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const atten = isPlayer ? 1.0 : Math.max(0.22, 1.0 - distancePx / 360);
      const isHeavy = name === 'cannon_heavy';

      // Sub-bass pressure wave drop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isHeavy ? 112 : 132, now);
      osc.frequency.exponentialRampToValueAtTime(isHeavy ? 28 : 36, now + 0.19);
      gain.gain.setValueAtTime((isHeavy ? 0.44 : 0.34) * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
      osc.connect(gain);
      const out1 = this.connectOutput(gain, isPlayer ? 0 : pan, distancePx);
      osc.onended = () => {
        try {
          gain.disconnect();
          if (out1 && out1 !== gain) out1.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.28);

      // Punchy low-mid triangle body (cuts through mobile speakers cleanly)
      const bodyOsc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(isHeavy ? 185 : 220, now);
      bodyOsc.frequency.exponentialRampToValueAtTime(isHeavy ? 52 : 68, now + 0.09);
      bodyGain.gain.setValueAtTime((isHeavy ? 0.22 : 0.16) * atten, now);
      bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      bodyOsc.connect(bodyGain);
      const out2 = this.connectOutput(bodyGain, isPlayer ? 0 : pan, distancePx);
      bodyOsc.onended = () => {
        try {
          bodyGain.disconnect();
          if (out2 && out2 !== bodyGain) out2.disconnect();
        } catch {
          // ignore
        }
      };
      bodyOsc.start(now);
      bodyOsc.stop(now + 0.12);
    }
  }

  public playExplosion(volume = 0.92, distancePx = 0, pan = 0): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    this.play('explosion', volume, distancePx, pan, 0, distancePx < 220);

    // Extra deep sub-bass detonation shockwave for close explosions
    if (distancePx < 520 && this.activeSynthImpacts < MAX_SYNTH_IMPACT_VOICES + 2) {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const atten = Math.max(0.2, 1.0 - distancePx / 540);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(84, now);
      osc.frequency.exponentialRampToValueAtTime(22, now + 0.34);
      gain.gain.setValueAtTime(0.38 * volume * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(gain);
      const out = this.connectOutput(gain, pan, distancePx);
      osc.onended = () => {
        try {
          gain.disconnect();
          if (out && out !== gain) out.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  public play(
    name: SfxName,
    volume = 0.8,
    distancePx = 0,
    pan = 0,
    pitchShift = 0,
    isPriority = false,
  ): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain) return;
    const buf = this.buffers.get(name);
    if (!buf) return;

    const highPriority =
      isPriority || name === 'ui_click' || name === 'hit_confirm' || name === 'kill_confirm';

    // Distance attenuation (smooth curve, silent beyond 1650px)
    const atten = this.getDistanceAtten(distancePx);
    const finalVol = volume * atten;
    if (finalVol < 0.035) return;

    // Hard polyphony cap for non-priority sounds so 8V8 firefights stay crisp on mobile
    if (!highPriority && this.activeVoices >= MAX_CONCURRENT_VOICES) return;
    if (this.activeVoices >= MAX_CONCURRENT_VOICES + 4) return;

    // Polyphony throttle for distant/AI combat SFX so 8V8 stays clean & non-clipping
    const nowMs = performance.now();
    if (!highPriority && distancePx > 140) {
      const prev = this.lastSfxTime.get(name) ?? 0;
      const minGap = name === 'explosion' ? 75 : name === 'cannon_heavy' || name === 'cannon_medium' ? 52 : 44;
      if (nowMs - prev < minGap) return;
    }
    this.lastSfxTime.set(name, nowMs);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const pitchJitter =
      name === 'ui_click' || name === 'hit_confirm' || name === 'kill_confirm' ? 0.03 : 0.09;
    src.playbackRate.value = Math.max(
      0.65,
      Math.min(1.5, 1 + pitchShift - pitchJitter * 0.5 + Math.random() * pitchJitter),
    );

    const gain = this.ctx.createGain();
    gain.gain.value = Math.min(1.0, finalVol);
    src.connect(gain);
    const out = this.connectOutput(gain, pan, distancePx);
    this.activeVoices++;
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      try {
        gain.disconnect();
        if (out && out !== gain) out.disconnect();
      } catch {
        // ignore
      }
    };
    src.start();
  }

  /**
   * Plays an authentic armored-squad tactical radio transmission:
   *  1) Crisp PTT squelch-open static click + key-up chirp
   *  2) Narrowband VHF radio-filtered Chinese tactical voiceover (or procedural radio cue fallback)
   *     layered over subtle combat radio static
   *  3) Squelch-close static tail + Roger beep
   * Strictly respects game mute & sfxVolume settings.
   */
  public playTacticalRadio(voiceId: TacticalVoiceId, opts?: { isAlly?: boolean }): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain || this.sfxVolume <= 0.01) {
      return;
    }

    // Cut any overlapping radio transmission cleanly
    if (this.activeRadioStop) {
      this.activeRadioStop();
      this.activeRadioStop = null;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const isAlly = Boolean(opts?.isAlly);
    const voiceBuf = this.voiceBuffers.get(voiceId);

    // Master radio bus (connects to masterGain so mute & sfxVolume always apply)
    const radioBus = ctx.createGain();
    radioBus.gain.value = 0.92;
    radioBus.connect(this.masterGain);

    const activeNodes: AudioNode[] = [radioBus];
    let stopped = false;

    const cleanup = (): void => {
      if (stopped) return;
      stopped = true;
      for (const n of activeNodes) {
        try {
          if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
            (n as AudioScheduledSourceNode).stop();
          }
        } catch {
          // ignore already-stopped sources
        }
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
      if (this.activeRadioStop === cleanup) {
        this.activeRadioStop = null;
      }
    };
    this.activeRadioStop = cleanup;

    // --- 1. PTT Squelch-Open Static Burst + Key-Up Chirp (0..48ms) ---
    if (this.whiteNoiseBuffer) {
      const sqSrc = ctx.createBufferSource();
      sqSrc.buffer = this.whiteNoiseBuffer;
      const sqBp = ctx.createBiquadFilter();
      sqBp.type = 'bandpass';
      sqBp.frequency.value = 2350;
      sqBp.Q.value = 1.6;
      const sqGain = ctx.createGain();
      sqGain.gain.setValueAtTime(0.001, now);
      sqGain.gain.linearRampToValueAtTime(0.28, now + 0.006);
      sqGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
      sqSrc.connect(sqBp).connect(sqGain).connect(radioBus);
      sqSrc.start(now, Math.random() * 0.3, 0.055);
      activeNodes.push(sqSrc, sqBp, sqGain);
    }

    const keyOsc = ctx.createOscillator();
    const keyGain = ctx.createGain();
    keyOsc.type = 'sine';
    keyOsc.frequency.setValueAtTime(isAlly ? 1568 : 1760, now + 0.008);
    keyOsc.frequency.setValueAtTime(isAlly ? 1975 : 2093, now + 0.026);
    keyGain.gain.setValueAtTime(0.001, now + 0.008);
    keyGain.gain.linearRampToValueAtTime(0.11, now + 0.012);
    keyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.046);
    keyOsc.connect(keyGain).connect(radioBus);
    keyOsc.start(now + 0.008);
    keyOsc.stop(now + 0.052);
    activeNodes.push(keyOsc, keyGain);

    // --- 2. Narrowband VHF Radio Filter Chain ---
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;
    hp.Q.value = 0.9;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2950;
    lp.Q.value = 1.1;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = 1580;
    presence.Q.value = 1.3;
    presence.gain.value = 4.5;

    const shaper = ctx.createWaveShaper();
    if (this.radioClipCurve) shaper.curve = this.radioClipCurve;
    shaper.oversample = 'none';

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 1.22;

    hp.connect(lp).connect(presence).connect(shaper).connect(voiceGain).connect(radioBus);
    activeNodes.push(hp, lp, presence, shaper, voiceGain);

    const voiceStart = now + 0.048;
    let voiceDur = 0.55;

    if (voiceBuf) {
      const rate = isAlly ? 1.04 : 0.98;
      voiceDur = voiceBuf.duration / rate;
      const vSrc = ctx.createBufferSource();
      vSrc.buffer = voiceBuf;
      vSrc.playbackRate.value = rate;
      vSrc.connect(hp);
      vSrc.start(voiceStart);
      activeNodes.push(vSrc);
    } else {
      // Procedural radio-filtered tactical chirp fallback if MP3 is still decoding
      const patternMap: Record<TacticalVoiceId, number[]> = {
        focus: [880, 1175, 1397],
        backup: [988, 784, 988],
        flank: [1318, 1046, 1318],
        nice: [784, 1046, 1568],
        kill: [1046, 1568],
        multikill: [1046, 1318, 1568, 2093],
        ally_kill: [880, 1318],
      };
      const freqs = patternMap[voiceId] ?? [988, 1318];
      voiceDur = freqs.length * 0.095 + 0.06;
      freqs.forEach((f, idx) => {
        const t0 = voiceStart + idx * 0.095;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.16, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.082);
        osc.connect(g).connect(hp);
        osc.start(t0);
        osc.stop(t0 + 0.09);
        activeNodes.push(osc, g);
      });
    }

    // Subtle combat radio static bed underneath transmission
    if (this.whiteNoiseBuffer) {
      const bedSrc = ctx.createBufferSource();
      bedSrc.buffer = this.whiteNoiseBuffer;
      bedSrc.loop = true;
      const bedGain = ctx.createGain();
      bedGain.gain.setValueAtTime(0.001, voiceStart);
      bedGain.gain.linearRampToValueAtTime(0.036, voiceStart + 0.025);
      bedGain.gain.setValueAtTime(0.032, voiceStart + Math.max(0.06, voiceDur - 0.03));
      bedGain.gain.exponentialRampToValueAtTime(0.001, voiceStart + voiceDur + 0.02);
      bedSrc.connect(bedGain).connect(hp);
      bedSrc.start(voiceStart);
      bedSrc.stop(voiceStart + voiceDur + 0.03);
      activeNodes.push(bedSrc, bedGain);
    }

    // --- 3. Squelch-Close Static Tail + Soft Roger Beep ---
    const tailStart = voiceStart + voiceDur + 0.012;
    if (this.whiteNoiseBuffer) {
      const closeSrc = ctx.createBufferSource();
      closeSrc.buffer = this.whiteNoiseBuffer;
      const closeBp = ctx.createBiquadFilter();
      closeBp.type = 'bandpass';
      closeBp.frequency.value = 1950;
      closeBp.Q.value = 1.4;
      const closeGain = ctx.createGain();
      closeGain.gain.setValueAtTime(0.001, tailStart);
      closeGain.gain.linearRampToValueAtTime(0.22, tailStart + 0.008);
      closeGain.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.062);
      closeSrc.connect(closeBp).connect(closeGain).connect(radioBus);
      closeSrc.start(tailStart, Math.random() * 0.25, 0.07);
      activeNodes.push(closeSrc, closeBp, closeGain);
    }

    const rogerOsc = ctx.createOscillator();
    const rogerGain = ctx.createGain();
    rogerOsc.type = 'sine';
    rogerOsc.frequency.setValueAtTime(isAlly ? 1244 : 1397, tailStart + 0.01);
    rogerGain.gain.setValueAtTime(0.001, tailStart + 0.01);
    rogerGain.gain.linearRampToValueAtTime(0.085, tailStart + 0.015);
    rogerGain.gain.exponentialRampToValueAtTime(0.001, tailStart + 0.068);
    rogerOsc.connect(rogerGain).connect(radioBus);
    rogerOsc.start(tailStart + 0.01);
    rogerOsc.stop(tailStart + 0.078);
    rogerOsc.onended = cleanup;
    activeNodes.push(rogerOsc, rogerGain);
  }

  private initWeatherAmbient(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.value = 0.0;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.28;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 120;

    lfo.connect(lfoDepth).connect(filter.frequency);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start();
    lfo.start();

    this.weatherNoiseSrc = src;
    this.weatherFilter = filter;
    this.weatherGain = gain;
    this.weatherLfo = lfo;
    this.weatherLfoDepth = lfoDepth;
  }

  public updateWeatherAmbient(weather: WeatherType, active: boolean): void {
    if (!this.ctx || !this.weatherGain || !this.weatherFilter || !this.weatherLfo || !this.weatherLfoDepth) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active || this.muted || !this.unlocked || this.sfxVolume <= 0.01 || weather === 'clear') {
      this.weatherGain.gain.setTargetAtTime(0.0, now, 0.35);
      return;
    }

    if (weather === 'rain') {
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(1650, now, 0.4);
      this.weatherFilter.Q.setTargetAtTime(0.65, now, 0.4);
      this.weatherLfo.frequency.setTargetAtTime(0.22, now, 0.4);
      this.weatherLfoDepth.gain.setTargetAtTime(220, now, 0.4);
      this.weatherGain.gain.setTargetAtTime(0.055, now, 0.45);
    } else if (weather === 'snow') {
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(520, now, 0.4);
      this.weatherFilter.Q.setTargetAtTime(1.8, now, 0.4);
      this.weatherLfo.frequency.setTargetAtTime(0.32, now, 0.4);
      this.weatherLfoDepth.gain.setTargetAtTime(180, now, 0.4);
      this.weatherGain.gain.setTargetAtTime(0.045, now, 0.45);
    } else if (weather === 'sandstorm') {
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(840, now, 0.4);
      this.weatherFilter.Q.setTargetAtTime(1.1, now, 0.4);
      this.weatherLfo.frequency.setTargetAtTime(0.42, now, 0.4);
      this.weatherLfoDepth.gain.setTargetAtTime(320, now, 0.4);
      this.weatherGain.gain.setTargetAtTime(0.062, now, 0.45);
    } else {
      // fog: subtle low breeze
      this.weatherFilter.type = 'lowpass';
      this.weatherFilter.frequency.setTargetAtTime(360, now, 0.4);
      this.weatherFilter.Q.setTargetAtTime(0.9, now, 0.4);
      this.weatherLfo.frequency.setTargetAtTime(0.16, now, 0.4);
      this.weatherLfoDepth.gain.setTargetAtTime(90, now, 0.4);
      this.weatherGain.gain.setTargetAtTime(0.032, now, 0.45);
    }
  }

  private duckBgmTemporarily(durationMs: number, factor = 0.42): void {
    if (!this.bgm || this.muted || this.bgmVolume <= 0.01) return;
    this.bgmDuckFactor = factor;
    this.bgm.volume = 0.26 * this.bgmVolume * this.bgmDuckFactor;
    window.setTimeout(() => {
      this.bgmDuckFactor = 1.0;
      if (this.bgm) {
        this.bgm.volume = 0.26 * this.bgmVolume;
      }
    }, durationMs);
  }

  private playSynthToneSeq(
    notes: ReadonlyArray<{ freq: number; delay: number; dur: number; type?: OscillatorType; vol?: number }>,
  ): void {
    if (this.muted || !this.unlocked || !this.ctx || !this.masterGain || this.sfxVolume <= 0.01) {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const n of notes) {
      const t0 = now + n.delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = n.type ?? 'triangle';
      osc.frequency.setValueAtTime(n.freq, t0);
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      const peak = n.vol ?? 0.22;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
      osc.connect(lp).connect(gain).connect(this.masterGain);
      osc.onended = () => {
        try {
          lp.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    }
  }

  public playVictoryFanfare(): void {
    this.duckBgmTemporarily(1800, 0.35);
    this.playSynthToneSeq([
      { freq: 392.0, delay: 0.0, dur: 0.18, type: 'sawtooth', vol: 0.16 },
      { freq: 523.25, delay: 0.14, dur: 0.18, type: 'sawtooth', vol: 0.18 },
      { freq: 659.25, delay: 0.28, dur: 0.22, type: 'sawtooth', vol: 0.19 },
      { freq: 783.99, delay: 0.46, dur: 0.58, type: 'sawtooth', vol: 0.21 },
      { freq: 523.25, delay: 0.46, dur: 0.58, type: 'triangle', vol: 0.16 },
      { freq: 392.0, delay: 0.46, dur: 0.58, type: 'triangle', vol: 0.14 },
    ]);
  }

  public playDefeatStinger(): void {
    this.duckBgmTemporarily(1700, 0.38);
    this.playSynthToneSeq([
      { freq: 392.0, delay: 0.0, dur: 0.26, type: 'triangle', vol: 0.2 },
      { freq: 349.23, delay: 0.22, dur: 0.26, type: 'triangle', vol: 0.19 },
      { freq: 311.13, delay: 0.44, dur: 0.32, type: 'triangle', vol: 0.18 },
      { freq: 261.63, delay: 0.72, dur: 0.65, type: 'sawtooth', vol: 0.14 },
      { freq: 196.0, delay: 0.72, dur: 0.65, type: 'triangle', vol: 0.16 },
    ]);
  }

  public playLevelUpChime(): void {
    this.playSynthToneSeq([
      { freq: 523.25, delay: 0.0, dur: 0.12, type: 'square', vol: 0.11 },
      { freq: 659.25, delay: 0.09, dur: 0.12, type: 'square', vol: 0.12 },
      { freq: 783.99, delay: 0.18, dur: 0.15, type: 'square', vol: 0.13 },
      { freq: 1046.5, delay: 0.28, dur: 0.34, type: 'triangle', vol: 0.18 },
    ]);
  }

  public playAchievementUnlock(): void {
    this.playSynthToneSeq([
      { freq: 587.33, delay: 0.0, dur: 0.14, type: 'triangle', vol: 0.16 },
      { freq: 880.0, delay: 0.1, dur: 0.22, type: 'triangle', vol: 0.18 },
      { freq: 1174.66, delay: 0.2, dur: 0.38, type: 'sine', vol: 0.16 },
    ]);
  }

  public applySettings(opts: { bgmVolume: number; sfxVolume: number; engineSfx: boolean }): void {
    this.bgmVolume = Math.max(0, Math.min(1, opts.bgmVolume));
    this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    this.engineEnabled = opts.engineSfx;

    if (this.masterGain && this.ctx) {
      const gain = this.muted ? 0 : 0.88 * this.sfxVolume;
      this.masterGain.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.04);
    }
    if (this.bgm) {
      this.bgm.volume = 0.26 * this.bgmVolume * this.bgmDuckFactor;
      if (this.muted || this.bgmVolume <= 0.01) {
        this.bgm.pause();
      } else if (this.unlocked) {
        this.bgm.play().catch(() => {});
      }
    }
    if ((!this.engineActive || this.muted || !this.engineEnabled || this.sfxVolume <= 0.01) && this.engineMasterGain && this.ctx) {
      this.engineMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if ((this.muted || this.sfxVolume <= 0.01) && this.weatherGain && this.ctx) {
      this.weatherGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.88 * this.sfxVolume, this.ctx.currentTime, 0.04);
    }
    if (this.bgm) {
      if (this.muted || this.bgmVolume <= 0.01) {
        this.bgm.pause();
      } else if (this.unlocked) {
        this.bgm.play().catch(() => {});
      }
    }
    if ((!this.engineActive || this.muted || !this.engineEnabled) && this.engineMasterGain && this.ctx) {
      this.engineMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
    }
    if (this.muted && this.weatherGain && this.ctx) {
      this.weatherGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }
}
