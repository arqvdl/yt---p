/**
 * SIM STUDIO UNLIMITED — Section 9: Synthesized Web Audio Engine
 * Zero external audio files. Fully procedural collision blips, action SFX,
 * sample-accurate Music Sync scale sequencer, and optional user MP3 loop
 * routed through MediaStreamDestination for WebM recording capture.
 */

import type { AudioConfig } from '../types/studio';
import { getMusicSyncNote } from './pureLogic';

export type ActionSoundKind = 'blip' | 'pop' | 'thunk' | 'drop' | 'chime' | 'resolve';

interface QueuedBlip {
  intensity: number;
  objectCount: number;
  sizeRatio: number;
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private bgBuffer: AudioBuffer | null = null;
  private bgSource: AudioBufferSourceNode | null = null;
  private bgGain: GainNode | null = null;
  private bgFileName = '';
  private frameBlips: QueuedBlip[] = [];
  private musicStep = 0;
  private lastNoteInfo: { note: string; freq: number; step: number } | undefined;
  private lastNoteTime = 0;
  public config: AudioConfig;

  constructor(initialConfig: AudioConfig) {
    this.config = structuredClone(initialConfig);
  }

  public updateConfig(next: AudioConfig): void {
    this.config = structuredClone(next);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.config.enabled ? this.config.masterVolume : 0,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.bgGain && this.ctx) {
      this.bgGain.gain.setTargetAtTime(
        this.config.bgMusicVolume,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.config.enabled ? this.config.masterVolume : 0;
      this.masterGain.connect(this.ctx.destination);
      if (typeof this.ctx.createMediaStreamDestination === 'function') {
        try {
          this.streamDest = this.ctx.createMediaStreamDestination();
          this.masterGain.connect(this.streamDest);
        } catch {
          this.streamDest = null;
        }
      }
      this.bgGain = this.ctx.createGain();
      this.bgGain.gain.value = this.config.bgMusicVolume;
      this.bgGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isAudioCaptureSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return false;
    return typeof AudioCtx.prototype.createMediaStreamDestination === 'function';
  }

  public getRecordingAudioTracks(): MediaStreamTrack[] {
    this.ensureContext();
    if (!this.streamDest || !this.streamDest.stream) return [];
    return this.streamDest.stream.getAudioTracks();
  }

  public resetSequence(): void {
    this.musicStep = 0;
    this.lastNoteInfo = undefined;
    this.lastNoteTime = 0;
  }

  public getLastMusicNote(): { note: string; freq: number; step: number } | undefined {
    return this.lastNoteInfo;
  }

  public queueCollisionBlip(intensity: number, objectCount: number, sizeRatio: number): void {
    if (!this.config.enabled || (!this.config.blipEnabled && !this.config.musicSync.enabled)) {
      return;
    }
    this.frameBlips.push({
      intensity: Math.min(1, Math.max(0.08, intensity)),
      objectCount,
      sizeRatio,
    });
  }

  /** Called once per physics/render frame to enforce density limits cleanly */
  public flushFrameBlips(): void {
    if (this.frameBlips.length === 0) return;
    const blips = this.frameBlips;
    this.frameBlips = [];

    if (!this.config.enabled) return;

    // Sort strongest impacts first, enforce maxBlipsPerFrame
    blips.sort((a, b) => b.intensity - a.intensity);
    const maxCount = Math.max(1, Math.min(24, this.config.maxBlipsPerFrame));
    const selected = blips.slice(0, maxCount);
    const densityAttenuation = 1 / Math.sqrt(selected.length);

    // Always advance Music Sync state deterministically even if audio context is muted/headless
    if (this.config.musicSync.enabled) {
      const nowMs = performance.now();
      const minGapMs = Math.max(40, (60000 / Math.max(40, this.config.musicSync.tempo)) * 0.25);
      if (nowMs - this.lastNoteTime >= minGapMs) {
        const note = getMusicSyncNote(
          this.config.musicSync.rootNote,
          this.config.musicSync.scale,
          this.musicStep,
          this.config.musicSync.mode,
          this.config.musicSync.sequence
        );
        this.lastNoteInfo = { note: note.note, freq: note.freq, step: this.musicStep };
        this.musicStep++;
        this.lastNoteTime = nowMs;

        const ctx = this.ctx;
        if (ctx && ctx.state === 'running' && this.masterGain) {
          this.triggerTone(
            ctx,
            note.freq,
            this.config.blipWave,
            0.16,
            Math.min(0.45, this.config.blipVolume * 0.65 * selected[0].intensity),
            0.004
          );
        }
      }
      return;
    }

    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;

    const now = ctx.currentTime;
    selected.forEach((b, idx) => {
      let freq = this.config.basePitch;
      if (this.config.pitchMapping === 'count') {
        const t = Math.min(1, Math.max(0, (b.objectCount - 1) / 2999));
        freq = this.config.basePitch + t * this.config.pitchRange;
      } else if (this.config.pitchMapping === 'size') {
        const t = 1 - Math.min(1, Math.max(0, b.sizeRatio));
        freq = this.config.basePitch + t * this.config.pitchRange;
      }
      const vol = this.config.blipVolume * b.intensity * densityAttenuation * 0.32;
      this.triggerTone(ctx, freq, this.config.blipWave, 0.055, vol, idx * 0.002, now);
    });
  }

  public playAction(kind: ActionSoundKind, intensity = 0.8, customFreq?: number): void {
    if (!this.config.enabled) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.masterGain) return;
    const now = ctx.currentTime;

    switch (kind) {
      case 'blip':
        if (this.config.blipEnabled) {
          this.triggerTone(
            ctx,
            customFreq ?? this.config.basePitch,
            this.config.blipWave,
            0.06,
            this.config.blipVolume * 0.3 * intensity,
            0,
            now
          );
        }
        break;
      case 'pop': {
        const s = this.config.actionSounds.split;
        if (!s.enabled) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const f0 = customFreq ?? 340;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.055);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(s.volume * 0.25 * intensity, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
        break;
      }
      case 'thunk': {
        const s = this.config.actionSounds.merge;
        if (!s.enabled) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const f0 = customFreq ?? 210;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(s.volume * 0.35 * intensity, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.14);
        break;
      }
      case 'drop': {
        const s = this.config.actionSounds.spawn;
        if (!s.enabled) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(customFreq ?? 520, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.08);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(s.volume * 0.2 * intensity, now + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.095);
        break;
      }
      case 'chime': {
        const s = this.config.actionSounds.escape;
        if (!s.enabled) return;
        this.triggerTone(ctx, customFreq ?? 880, 'sine', 0.22, s.volume * 0.22 * intensity, 0, now);
        this.triggerTone(ctx, (customFreq ?? 880) * 1.5, 'sine', 0.26, s.volume * 0.14 * intensity, 0.03, now);
        break;
      }
      case 'resolve': {
        const s = this.config.actionSounds.resolve;
        if (!s.enabled) return;
        // Soft C major 9 resolve chord
        [261.63, 329.63, 392.0, 493.88].forEach((freq, i) => {
          this.triggerTone(ctx, freq, 'sine', 0.75, s.volume * 0.12, i * 0.035, now);
        });
        break;
      }
    }
  }

  private triggerTone(
    ctx: AudioContext,
    freq: number,
    wave: OscillatorType,
    duration: number,
    volume: number,
    delay = 0,
    startBase?: number
  ): void {
    if (!this.masterGain || volume <= 0.0005) return;
    const t0 = (startBase ?? ctx.currentTime) + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(40, Math.min(8000, freq)), t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.min(0.6, volume), t0 + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  public async loadBackgroundMusic(file: File): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
    const ctx = this.ensureContext();
    if (!ctx) {
      return { ok: false, error: 'Web Audio API is not available in this browser.' };
    }
    try {
      const arrayBuf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      this.bgBuffer = decoded;
      this.bgFileName = file.name;
      return { ok: true, name: file.name };
    } catch (err) {
      return {
        ok: false,
        error: `Could not decode audio file: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  public getBgFileName(): string {
    return this.bgFileName;
  }

  public startBgMusic(): void {
    if (!this.bgBuffer) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.bgGain) return;
    this.stopBgMusic();
    const src = ctx.createBufferSource();
    src.buffer = this.bgBuffer;
    src.loop = true;
    src.connect(this.bgGain);
    src.start(0);
    this.bgSource = src;
  }

  public stopBgMusic(): void {
    if (this.bgSource) {
      try {
        this.bgSource.stop();
        this.bgSource.disconnect();
      } catch {
        // already stopped
      }
      this.bgSource = null;
    }
  }

  public clearBgMusic(): void {
    this.stopBgMusic();
    this.bgBuffer = null;
    this.bgFileName = '';
  }
}
