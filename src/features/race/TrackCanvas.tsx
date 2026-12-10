import { useEffect, useRef } from 'react';
import type { TrackId } from '../../engine/race/protocol';
import { createRng } from '../../engine/curriculum/rng';
import { LANE_W, LANES, pointOnLane, THEMES, trackGeometry, WORLD_H, WORLD_W, type TrackGeometry } from './tracks';

export interface CarOnTrack {
  id: string;
  name: string;
  img: string; // data URL of the car art
  lane: number;
  progress: number; // 0..1 target (eased on screen)
  you?: boolean;
  ghost?: boolean;
  gray?: boolean;
  nitroUntil?: number; // performance.now() time until which flames show
}

const CAR_W = 46;
const CAR_H = 23;

/**
 * Top‑down race view on a 2D canvas. Cars ease towards their target progress (spring), so 10 Hz
 * updates look smooth at 60 fps. Low‑end mode (FPS under 45 for 3 s): no tyre marks or flames, 30 fps.
 */
export function TrackCanvas({
  trackId,
  cars,
  reduceMotion,
  label,
}: {
  trackId: TrackId;
  cars: CarOnTrack[];
  reduceMotion: boolean;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const carsRef = useRef(cars);
  carsRef.current = cars;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const g = trackGeometry(trackId);
    const bg = drawBackground(g, trackId);
    const images = new Map<string, HTMLImageElement>();
    const shown = new Map<string, number>();
    const marks: { x: number; y: number; a: number }[] = [];
    let lowEnd = false;
    let slowSince = 0;
    let last = performance.now();
    let lastDraw = 0;
    let raf = 0;

    const img = (src: string) => {
      let im = images.get(src);
      if (!im) {
        im = new Image();
        im.src = src;
        images.set(src, im);
      }
      return im;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // Low-end detection: under 45 fps for 3 s in a row.
      if (dt > 1 / 45) {
        if (!slowSince) slowSince = now;
        else if (now - slowSince > 3000) lowEnd = true;
      } else slowSince = 0;
      if (lowEnd && now - lastDraw < 1000 / 30) return;
      lastDraw = now;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const scale = Math.min(w / WORLD_W, h / WORLD_H);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = THEMES[trackId].bg;
      ctx.fillRect(0, 0, w, h);
      ctx.setTransform(scale, 0, 0, scale, (w - WORLD_W * scale) / 2, (h - WORLD_H * scale) / 2);
      ctx.drawImage(bg, 0, 0);

      if (!lowEnd && !reduceMotion) {
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (const m of marks) {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.a);
          ctx.fillRect(-2, -CAR_H / 2 + 2, 4, 3);
          ctx.fillRect(-2, CAR_H / 2 - 5, 4, 3);
          ctx.restore();
        }
      }

      const list = [...carsRef.current].sort((a, b) => Number(!!a.you) - Number(!!b.you));
      for (const car of list) {
        const prev = shown.get(car.id) ?? car.progress;
        const target = Math.min(0.9995, car.progress); // a finished car parks on the line
        const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 8);
        const p = prev + (target - prev) * k;
        shown.set(car.id, p);
        const pos = pointOnLane(g, car.lane, p);
        // Tyre marks on tight turns.
        if (!lowEnd && !reduceMotion && Math.abs(pos.curve) > 0.035 && target - p > 0.002) {
          marks.push({ x: pos.x, y: pos.y, a: pos.angle });
          if (marks.length > 500) marks.shift();
        }
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.angle + (reduceMotion ? 0 : pos.curve * 2)); // lean on curves
        if (car.nitroUntil && now < car.nitroUntil && !lowEnd) {
          const flick = 0.7 + Math.random() * 0.6;
          ctx.fillStyle = '#ff9800';
          ctx.beginPath();
          ctx.moveTo(-CAR_W / 2, -5);
          ctx.lineTo(-CAR_W / 2 - 22 * flick, 0);
          ctx.lineTo(-CAR_W / 2, 5);
          ctx.fill();
          ctx.fillStyle = '#fff59d';
          ctx.beginPath();
          ctx.moveTo(-CAR_W / 2, -2.5);
          ctx.lineTo(-CAR_W / 2 - 12 * flick, 0);
          ctx.lineTo(-CAR_W / 2, 2.5);
          ctx.fill();
        }
        if (car.you) {
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 18;
        }
        ctx.globalAlpha = car.ghost ? 0.45 : car.gray ? 0.35 : 1;
        const im = img(car.img);
        if (im.complete && im.naturalWidth) ctx.drawImage(im, -CAR_W / 2 - 4, -CAR_H / 2 - 2, CAR_W + 8, CAR_H + 4);
        ctx.restore();
        // name tag
        ctx.save();
        ctx.font = car.you ? 'bold 15px Inter, sans-serif' : '12px Inter, sans-serif';
        const tag = car.you ? 'YOU' : car.name;
        const tw = ctx.measureText(tag).width + 10;
        ctx.globalAlpha = car.ghost ? 0.6 : 0.9;
        ctx.fillStyle = car.you ? '#22d3ee' : 'rgba(0,0,0,0.65)';
        ctx.beginPath();
        ctx.roundRect(pos.x - tw / 2, pos.y - CAR_H - 14, tw, 18, 6);
        ctx.fill();
        ctx.fillStyle = car.you ? '#0b0f1a' : '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(tag, pos.x, pos.y - CAR_H);
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [trackId, reduceMotion]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className="h-full w-full"
      data-testid="track"
      onContextMenu={(e) => e.preventDefault()}
    />
  );
}

/** Draws the static parts once: ground, decoration, asphalt, lane lines and the start line. */
function drawBackground(g: TrackGeometry, id: TrackId): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d')!;
  const th = THEMES[id];
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  grad.addColorStop(0, th.bg);
  grad.addColorStop(1, th.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  const rng = createRng(id.length * 77);
  for (let k = 0; k < 70; k++) {
    const x = rng.next() * WORLD_W;
    const y = rng.next() * WORLD_H;
    if (th.deco === 'city') {
      ctx.fillStyle = ['#ff2bd6', '#22d3ee', '#a855f7', '#facc15'][k % 4]!;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x, y, 3 + rng.next() * 18, 3 + rng.next() * 18);
    } else if (th.deco === 'desert') {
      ctx.fillStyle = k % 3 ? '#a8743a' : '#4d7c3a';
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(x, y, 3 + rng.next() * 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#2f6b4f';
      ctx.globalAlpha = 0.85;
      const s = 6 + rng.next() * 10;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x - s * 0.7, y + s);
      ctx.lineTo(x + s * 0.7, y + s);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const path = (pts: { x: number; y: number }[]) => {
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  };
  // asphalt band
  path(g.centre.pts);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = th.edge;
  ctx.lineWidth = LANES * LANE_W + 14;
  ctx.stroke();
  ctx.strokeStyle = th.asphalt;
  ctx.lineWidth = LANES * LANE_W + 6;
  ctx.stroke();
  // lane lines between lanes
  ctx.setLineDash([12, 12]);
  ctx.strokeStyle = th.line;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 1.5;
  for (let k = 0; k < LANES - 1; k++) {
    const a = g.lanes[k]!.pts;
    const b = g.lanes[k + 1]!.pts;
    path(a.map((p, i) => ({ x: (p.x + b[i]!.x) / 2, y: (p.y + b[i]!.y) / 2 })));
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // checkered start/finish line across all lanes
  const inner = g.lanes[0]!.pts[0]!;
  const outer = g.lanes[LANES - 1]!.pts[0]!;
  const steps = 16;
  for (let k = 0; k < steps; k++) {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (k + r) % 2 ? '#111' : '#fff';
      const x = inner.x + ((outer.x - inner.x) * k) / steps;
      const y = inner.y + ((outer.y - inner.y) * k) / steps;
      ctx.fillRect(x - 6 + r * 6, y - 4, 6, ((outer.y - inner.y) / steps) * 1.05 + 1);
    }
  }
  return c;
}
