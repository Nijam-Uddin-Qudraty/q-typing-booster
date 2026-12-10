// Web Audio engine. Every sound here is synthesised by the app itself,
// so there are no licensing questions (see CREDITS.md).

import { createRng } from '../curriculum/rng';
import type { KeySoundPack } from '../../db/db';
import { findPack, type SoundPack } from '../../content/rewards';

export type KeyKind = 'letter' | 'space';
export type Effect =
  | 'error'
  | 'step'
  | 'star'
  | 'complete'
  | 'combo'
  | 'fail'
  | 'click'
  | 'beepLow'
  | 'beepHigh'
  | 'whoosh'
  | 'horn'
  | 'fanfare'
  | 'sparkle'
  | 'buzz';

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

  /** Plays a short sample of a pack (Settings and the gift box). */
  preview(pack: KeySoundPack): void {
    const old = this.pack;
    this.configure({ pack, volumes: this.volumes, muted: false });
    [0, 110, 220, 330].forEach((ms, i) => window.setTimeout(() => this.key(i === 3 ? 'space' : 'letter'), ms));
    window.setTimeout(() => this.configure({ pack: old, volumes: this.volumes, muted: this.muted }), 500);
  }

  /** Call from a user gesture (key press or click); browsers block audio before that. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  configure(opts: { pack: KeySoundPack; volumes: Volumes; muted: boolean }): void {
    if (opts.pack !== this.pack && this.ctx) {
      const p = findPack(opts.pack);
      this.buffers = { letter: makeClicks(this.ctx, 'letter', p), space: makeClicks(this.ctx, 'space', p) };
    }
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
      case 'beepLow':
        tone(440, 0, 0.25, 'square', 0.12);
        break;
      case 'beepHigh':
        tone(880, 0, 0.5, 'square', 0.14);
        break;
      case 'whoosh':
        tone(200, 0, 0.5, 'sawtooth', 0.08, 1400);
        tone(320, 0.05, 0.4, 'triangle', 0.08, 1800);
        break;
      case 'horn':
        tone(392, 0, 0.45, 'sawtooth', 0.12);
        tone(494, 0, 0.45, 'sawtooth', 0.1);
        break;
      case 'fanfare':
        [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, i === 6 ? 0.6 : 0.16, 'triangle', 0.22));
        break;
      case 'sparkle':
        [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.06, 0.2, 'sine', 0.1));
        break;
      case 'buzz':
        tone(120, 0, 0.12, 'square', 0.1);
        break;
    }
  }

  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  /** A soft engine hum whose pitch follows the typing speed (SPEC §12). */
  engine(wpm: number | null): void {
    const ctx = this.ensure();
    if (!ctx || !this.effectsGain) return;
    if (wpm === null || this.muted) {
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      const osc = this.engineOsc;
      this.engineOsc = null;
      this.engineGain = null;
      if (osc) window.setTimeout(() => osc.stop(), 400);
      return;
    }
    if (!this.engineOsc) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      g.gain.value = 0;
      osc.connect(lp).connect(g).connect(this.effectsGain);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = g;
    }
    this.engineOsc.frequency.setTargetAtTime(45 + Math.min(wpm, 200) * 1.1, ctx.currentTime, 0.2);
    this.engineGain!.gain.setTargetAtTime(0.05, ctx.currentTime, 0.2);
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
      const p = findPack(this.pack);
      this.buffers = { letter: makeClicks(ctx, 'letter', p), space: makeClicks(ctx, 'space', p) };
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

/** Key clicks made from a pack's numbers: a filtered noise click, a low body and an optional bell ring. */
function makeClicks(ctx: AudioContext, kind: KeyKind, pack: SoundPack): AudioBuffer[] {
  const rate = ctx.sampleRate;
  const space = kind === 'space';
  return Array.from({ length: 4 }, (_, v) => {
    const rng = createRng(1000 + v * 17 + (space ? 500 : 0));
    const dur = Math.max(0.01, (pack.durMs / 1000) * (space ? 1.5 : 1));
    const len = Math.floor(rate * dur);
    const buf = ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    const thumpF = (pack.thump || 200) * (space ? 0.6 : 1) + v * 12;
    const clickTau = Math.max(0.0005, (pack.clickMs / 1000) * (space ? 2 : 1) * (1 + v * 0.08));
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const noise = (rng.next() * 2 - 1) * Math.exp(-t / clickTau);
      const hp = noise - pack.bright * prev;
      prev = noise;
      const thump = Math.sin(2 * Math.PI * thumpF * t) * Math.exp(-t / 0.012) * pack.body;
      const ring = pack.ring ? Math.sin(2 * Math.PI * (pack.ring + v * 40) * t) * Math.exp(-t / 0.03) * 0.18 : 0;
      data[i] = (hp * 0.55 + thump + ring) * (space ? 0.7 : 0.6);
    }
    return buf;
  });
}

export const audio = new AudioEngine();