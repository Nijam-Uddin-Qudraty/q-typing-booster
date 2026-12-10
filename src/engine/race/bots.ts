// Bots and ghost for Solo races (SPEC §8.7).
import type { Rng } from '../curriculum/rng';
import type { RaceClient } from './RaceClient';

export const BOT_LEVELS = { rookie: 15, amateur: 25, pro: 40, expert: 60, legend: 85 } as const;
export type BotLevel = keyof typeof BOT_LEVELS;

export const BOT_NAMES = {
  en: ['Turbo Tia', 'Captain Keys', 'Rocket Rina', 'Speedy Sam', 'Zoomy Zed', 'Flash Fiona', 'Dash Dev', 'Nitro Nia', 'Blaze Bo', 'Swift Sia'],
  bn: ['তুফান তিয়া', 'কি-ক্যাপ্টেন', 'রকেট রিনা', 'দ্রুত সামি', 'ঝড়ো জামি', 'ঝলক ফিরোজা', 'ছুট দীপু', 'নাইট্রো নীলা', 'আগুন বাবু', 'তীর সিয়া'],
};

/**
 * When each character of the text is done (ms after GO) for a bot of a given speed.
 * Speed per word varies by ±20%. 3–6% of words get a mistake that takes 300–800 ms to fix.
 */
export function botSchedule(text: string, wpm: number, rng: Rng): { times: number[]; errors: number } {
  const times: number[] = [];
  const mistakeRate = 0.03 + rng.next() * 0.03;
  let t = 250 + rng.next() * 350; // reaction time at GO
  let errors = 0;
  const words = text.match(/\S+\s*/g) ?? [text];
  for (const w of words) {
    const speed = wpm * (0.8 + rng.next() * 0.4);
    const perChar = 60000 / (speed * 5);
    const mistakeAt = rng.next() < mistakeRate ? rng.int(0, w.length - 1) : -1;
    for (let k = 0; k < w.length; k++) {
      if (k === mistakeAt) {
        t += 300 + rng.next() * 500;
        errors++;
      }
      t += perChar;
      times.push(Math.round(t));
    }
  }
  return { times, errors };
}

/**
 * Drives a bot or ghost client: from a list of character times it sends progress as the race runs.
 * Call `start(goAtLocal)` when the countdown message arrives.
 */
export class ScheduledRacer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly client: RaceClient;
  private readonly times: number[];
  private readonly errors: number;

  constructor(client: RaceClient, times: number[], errors = 0) {
    this.client = client;
    this.times = times;
    this.errors = errors;
  }

  start(goAtLocal: number): void {
    this.stop();
    let sentDone = false;
    this.timer = setInterval(() => {
      const ms = Date.now() - goAtLocal;
      if (ms < 0) return;
      let i = 0;
      while (i < this.times.length && this.times[i]! <= ms) i++;
      const errorsSoFar = Math.round((this.errors * i) / Math.max(1, this.times.length));
      if (i >= this.times.length && !sentDone) {
        sentDone = true;
        this.client.finish(this.times[this.times.length - 1] ?? ms, this.times.length + this.errors, this.errors);
        this.stop();
        return;
      }
      this.client.progress(i, i + errorsSoFar, errorsSoFar, ms);
    }, 50);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

/** Quick race: 3 bots around your average speed (−15%, ±0%, +15%), so the race is close. */
export function quickRaceSpeeds(avgWpm: number): number[] {
  // Bots stay between 12 and 110 WPM (the host rejects anything over 250 WPM).
  const base = Math.min(110, Math.max(12, avgWpm || 20));
  return [base * 0.85, base, base * 1.15].map((w) => Math.round(w));
}
