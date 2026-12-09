// Web Audio engine. Every sound here is synthesised by the app itself,
// so there are no licensing questions (see CREDITS.md).

import { createRng } from '../curriculum/rng';
import type { KeySoundPack } from '../../db/db';

export type KeyKind = 'letter' | 'space';
export type Effect = 'error' | 'step' | 'star' | 'complete' | 'combo' | 'fail' | 'click';

interface Volumes {
  keys: number;
  effects: number;
  music: number;
  voice: number;
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private keysGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private buffers: Record<KeyKind, AudioBuffer[]> | null = null;
  private pack: KeySoundPack = 'normal';
  private volumes: Volumes = { keys: 70, effects: 70, music: 30, voice: 90 };
  private muted = false;
  private variation = 0;

  /** Call from a user gesture (key press or click); browsers block audio before that. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  configure(opts: { pack: KeySoundPack; volumes: Volumes; muted: boolean }): void {
    this.pack = opts.pack;
    this.volumes = opts.volumes;
    this.muted = opts.muted;
    this.applyVolumes();
  }

  key(kind: KeyKind = 'letter'): void {
    if (this.pack === 'silent' || this.muted || this.volumes.keys === 0) return;
    const ctx = this.ensure();
    if (!ctx || !this.buffers || !this.keysGain) return;
    const list = this.buffers[kind];
    this.variation = (this.variation + 1 + Math.floor(Math.random() * 2)) % list.length;
    const src = ctx.createBufferSource();
    src.buffer = list[this.variation] ?? null;
    src.playbackRate.value = 0.97 + Math.random() * 0.06;
    src.connect(this.keysGain);
    src.start();
  }

  effect(e: Effect): void {
    if (this.muted || this.volumes.effects === 0) return;
    const ctx = this.ensure();
    if (!ctx || !this.effectsGain) return;
    const t = ctx.currentTime + 0.005;
    const tone = (
      freq: number,
      at: number,
      dur: number,
      type: OscillatorType,
      gain: number,
      endFreq?: number,
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t + at);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + at + dur);
      g.gain.setValueAtTime(0, t + at);
      g.gain.linearRampToValueAtTime(gain, t + at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      osc.connect(g).connect(this.effectsGain!);
      osc.start(t + at);
      osc.stop(t + at + dur + 0.02);
    };
    switch (e) {
      case 'error':
        tone(170, 0, 0.09, 'sine', 0.35, 110);
        break;
      case 'step':
        tone(660, 0, 0.09, 'triangle', 0.22);
        tone(990, 0.08, 0.14, 'triangle', 0.22);
        break;
      case 'star':
        tone(880, 0, 0.12, 'sine', 0.3, 1320);
        tone(1760, 0.1, 0.18, 'sine', 0.14);
        break;
      case 'complete':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, 'triangle', 0.24));
        tone(1568, 0.42, 0.4, 'sine', 0.12);
        break;
      case 'combo':
        tone(1047, 0, 0.28, 'sine', 0.18);
        tone(1568, 0.05, 0.32, 'sine', 0.1);
        break;
      case 'fail':
        tone(392, 0, 0.16, 'triangle', 0.22);
        tone(311, 0.15, 0.28, 'triangle', 0.22);
        break;
      case 'click':
        tone(1200, 0, 0.03, 'square', 0.04);
        break;
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.keysGain = ctx.createGain();
      this.effectsGain = ctx.createGain();
      this.keysGain.connect(ctx.destination);
      this.effectsGain.connect(ctx.destination);
      this.buffers = { letter: makeClicks(ctx, 'letter'), space: makeClicks(ctx, 'space') };
      this.applyVolumes();
      return ctx;
    } catch {
      return null;
    }
  }

  private applyVolumes(): void {
    if (!this.keysGain || !this.effectsGain) return;
    const v = (n: number) => (this.muted ? 0 : (n / 100) ** 1.5);
    this.keysGain.gain.value = v(this.volumes.keys);
    this.effectsGain.gain.value = v(this.volumes.effects);
  }
}

/** Soft laptop-style key clicks: a short filtered noise burst plus a small low "thump". */
function makeClicks(ctx: AudioContext, kind: KeyKind): AudioBuffer[] {
  const rate = ctx.sampleRate;
  return Array.from({ length: 4 }, (_, v) => {
    const rng = createRng(1000 + v * 17 + (kind === 'space' ? 500 : 0));
    const dur = kind === 'space' ? 0.08 : 0.045;
    const len = Math.floor(rate * dur);
    const buf = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    const thumpF = (kind === 'space' ? 120 : 210) + v * 14;
    const clickTau = (kind === 'space' ? 0.008 : 0.0035) * (1 + v * 0.08);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const noise = (rng.next() * 2 - 1) * Math.exp(-t / clickTau);
      const hp = noise - 0.85 * prev;
      prev = noise;
      const thump = Math.sin(2 * Math.PI * thumpF * t) * Math.exp(-t / 0.012) * 0.45;
      data[i] = (hp * 0.55 + thump) * (kind === 'space' ? 0.7 : 0.6);
    }
    return buf;
  });
}

export const audio = new AudioEngine();
