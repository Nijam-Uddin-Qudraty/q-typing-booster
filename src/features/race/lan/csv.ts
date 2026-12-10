// Teacher results export (SPEC §8.8): one row per student per round.

export interface CsvRow {
  date: string;
  round: number;
  name: string;
  place: number | null;
  wpm: number;
  acc: number;
  timeMs: number | null;
  mistakes: number;
}

export interface CsvLabels {
  date: string;
  round: string;
  name: string;
  place: string;
  wpm: string;
  acc: string;
  time: string;
  mistakes: string;
  dnf: string;
}

function cell(v: string | number): string {
  const s = String(v);
  // Quote cells with commas, quotes or line breaks. A leading = + - @ could run as a formula in Excel.
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function formatTime(ms: number | null): string {
  if (ms === null) return '';
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}

/** UTF-8 with a BOM, so Excel shows Bangla names correctly. */
export function resultsCsv(rows: CsvRow[], l: CsvLabels): string {
  const head = [l.date, l.round, l.name, l.place, l.wpm, l.acc, l.time, l.mistakes];
  const lines = rows.map((r) =>
    [r.date, r.round, r.name, r.place ?? l.dnf, r.wpm, r.acc, r.place === null ? l.dnf : formatTime(r.timeMs), r.mistakes]
      .map(cell)
      .join(','),
  );
  return '﻿' + [head.map(cell).join(','), ...lines].join('\r\n') + '\r\n';
}
