import { useEffect, useRef } from 'react';
import type { TrackId } from '../../engine/race/protocol';
import { createRng } from '../../engine/curriculum/rng';
import { CAR_VIEW, type CarArt } from '../../content/cars';
import { FINISH_X, laneRows, noseX, ROAD_BOTTOM, ROAD_TOP, START_X, THEMES, WORLD_H, WORLD_W, type TrackTheme } from './tracks';

export interface CarOnTrack {
  id: string;
  name: string;
  art: CarArt;
  lane: number;
  progress: number; // 0..1 target (eased on screen)
  you?: boolean;
  ghost?: boolean;
  gray?: boolean;
  nitroUntil?: number; // performance.now() time until which flames show
}

/** How far the far scenery slides while the leader drives from start to finish. */
const PARALLAX = 260;

/**
 * Side-view race on a 2D canvas: lanes stacked back to front, cars drive left to right with spinning
 * wheels. Cars ease towards their target progress (spring), so 10 Hz updates look smooth at 60 fps.
 * Low-end mode (FPS under 45 for 3 s): no speed lines or flames, 30 fps.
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
    const th = THEMES[trackId];
    const far = drawScenery(th, trackId);
    const road = drawRoad(th);
    const images = new Map<string, HTMLImageElement>();
    const shown = new Map<string, number>();
    const spin = new Map<string, number>();
    let lowEnd = false;
    let slowSince = 0;
    let last = performance.now();
    let lastDraw = 0;
    let raf = 0;
    let lead = 0;

    const img = (src: string) => {
      let im = images.get(src);
      if (!im) {
        im = new Image();
        im.src = src;
        images.set(src, im);
      }
      return im;
    };
    const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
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
      // Outside the world box: sky above the road line, asphalt below, so no empty bands show.
      const roadY = (h - WORLD_H * scale) / 2 + ROAD_TOP * scale;
      ctx.fillStyle = th.sky;
      ctx.fillRect(0, 0, w, roadY);
      ctx.fillStyle = th.asphalt2;
      ctx.fillRect(0, roadY, w, h - roadY);
      ctx.setTransform(scale, 0, 0, scale, (w - WORLD_W * scale) / 2, (h - WORLD_H * scale) / 2);

      // Scenery slides a little as the leader moves: a sense of speed without moving the finish line.
      const offset = reduceMotion ? 0 : -lead * PARALLAX;
      ctx.drawImage(far, offset, 0);
      ctx.drawImage(road, 0, 0);

      const list = carsRef.current;
      const rows = laneRows(list.map((c) => c.lane));
      // lane lines between the rows in use
      ctx.save();
      ctx.setLineDash([22, 18]);
      ctx.strokeStyle = th.line;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 2;
      const tops = [...rows.values()].map((r) => r.top).slice(1);
      for (const y of tops) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WORLD_W, y);
        ctx.stroke();
      }
      ctx.restore();

      // Back rows first, so front cars overlap the ones behind. Your car is drawn last in its row.
      const sorted = [...list].sort((a, b) => (rows.get(a.lane)!.top - rows.get(b.lane)!.top) || Number(!!a.you) - Number(!!b.you));
      let maxP = 0;
      for (const car of sorted) {
        const row = rows.get(car.lane)!;
        const prev = shown.get(car.id) ?? car.progress;
        const target = Math.min(0.9995, car.progress); // a finished car parks on the line
        const k = reduceMotion ? 1 : 1 - Math.exp(-dt * 8);
        const p = prev + (target - prev) * k;
        shown.set(car.id, p);
        maxP = Math.max(maxP, p);

        const ch = Math.min(row.h * 0.8, 60);
        const s = ch / CAR_VIEW.h; // CAR_VIEW units → world units
        const ground = row.top + row.h * 0.9;
        const left = noseX(p) - car.art.nose * s;
        const top = ground - CAR_VIEW.ground * s;
        const moved = (p - prev) * (FINISH_X - START_X);

        ctx.save();
        ctx.globalAlpha = car.ghost ? 0.45 : car.gray ? 0.35 : 1;
        // speed lines behind a moving car
        if (!lowEnd && !reduceMotion && moved > 0.4) {
          ctx.strokeStyle = th.line;
          ctx.lineWidth = 1.5;
          const tailX = left + car.art.tail * s;
          for (let j = 0; j < 3; j++) {
            const y = top + ch * (0.35 + j * 0.18);
            const len = Math.min(60, moved * 9) * (1 - j * 0.2);
            ctx.globalAlpha = (car.ghost ? 0.2 : 0.45) * (1 - j * 0.25);
            ctx.beginPath();
            ctx.moveTo(tailX - 4, y);
            ctx.lineTo(tailX - 4 - len, y);
            ctx.stroke();
          }
          ctx.globalAlpha = car.ghost ? 0.45 : car.gray ? 0.35 : 1;
        }
        if (car.nitroUntil && now < car.nitroUntil && !lowEnd) {
          const flick = 0.7 + Math.random() * 0.6;
          const tx = left + car.art.tail * s;
          const ty = ground - ch * 0.28;
          ctx.fillStyle = '#ff9800';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 6);
          ctx.lineTo(tx - 30 * flick, ty);
          ctx.lineTo(tx, ty + 6);
          ctx.fill();
          ctx.fillStyle = '#fff59d';
          ctx.beginPath();
          ctx.moveTo(tx, ty - 3);
          ctx.lineTo(tx - 16 * flick, ty);
          ctx.lineTo(tx, ty + 3);
          ctx.fill();
        }
        if (car.you) {
          ctx.shadowColor = '#22d3ee';
          ctx.shadowBlur = 16;
        }
        const body = img(car.art.img);
        if (ready(body)) ctx.drawImage(body, left, top, CAR_VIEW.w * s, CAR_VIEW.h * s);
        ctx.shadowBlur = 0;
        // wheels turn with the distance driven
        const wheel = img(car.art.wheelImg);
        const r0 = car.art.wheels[0]?.r ?? 8;
        const a = (spin.get(car.id) ?? 0) + (reduceMotion ? 0 : moved / (r0 * s));
        spin.set(car.id, a);
        if (ready(wheel)) {
          for (const wh of car.art.wheels) {
            ctx.save();
            ctx.translate(left + wh.x * s, top + wh.y * s);
            ctx.rotate(a);
            ctx.drawImage(wheel, -wh.r * s, -wh.r * s, wh.r * 2 * s, wh.r * 2 * s);
            ctx.restore();
          }
        }
        ctx.restore();

        // name tag over the car
        ctx.save();
        ctx.font = car.you ? 'bold 14px Inter, sans-serif' : '12px Inter, sans-serif';
        const tag = car.you ? 'YOU' : car.name;
        const tw = ctx.measureText(tag).width + 10;
        const cx = left + ((car.art.nose + car.art.tail) / 2) * s;
        const ty = Math.max(row.top + 1, top + ch * 0.12 - 18);
        ctx.globalAlpha = car.ghost ? 0.6 : 0.9;
        ctx.fillStyle = car.you ? '#22d3ee' : 'rgba(0,0,0,0.65)';
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2, ty, tw, 17, 6);
        ctx.fill();
        ctx.fillStyle = car.you ? '#0b0f1a' : '#fff';
        ctx.textAlign = 'center';
        ctx.fillText(tag, cx, ty + 13);
        ctx.restore();
      }
      lead = maxP;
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

/** Sky and far scenery, wider than the screen so it can slide (parallax). */
function drawScenery(th: TrackTheme, id: TrackId): HTMLCanvasElement {
  const W = WORLD_W + PARALLAX + 20;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = ROAD_TOP + 4;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, ROAD_TOP);
  sky.addColorStop(0, th.sky);
  sky.addColorStop(1, th.sky2);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, ROAD_TOP + 4);
  const rng = createRng(id.length * 77);
  const horizon = ROAD_TOP - 24;

  if (th.deco === 'city') {
    // stars, then a skyline with lit windows
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 90; k++) {
      ctx.globalAlpha = 0.3 + rng.next() * 0.6;
      ctx.fillRect(rng.next() * W, rng.next() * horizon * 0.7, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
    let x = 0;
    while (x < W) {
      const bw = 30 + rng.next() * 55;
      const bh = 40 + rng.next() * 110;
      ctx.fillStyle = rng.next() > 0.5 ? th.far : th.near;
      ctx.fillRect(x, horizon - bh, bw - 4, bh + 30);
      for (let wy = horizon - bh + 8; wy < horizon - 6; wy += 12) {
        for (let wx = x + 5; wx < x + bw - 12; wx += 10) {
          if (rng.next() > 0.55) continue;
          ctx.fillStyle = ['#ff2bd6', '#22d3ee', '#facc15', '#a855f7'][Math.floor(rng.next() * 4)]!;
          ctx.globalAlpha = 0.75;
          ctx.fillRect(wx, wy, 4, 5);
        }
      }
      ctx.globalAlpha = 1;
      x += bw;
    }
  } else if (th.deco === 'desert') {
    ctx.fillStyle = '#fff3c4';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(W * 0.7, 70, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    const dunes = (color: string, base: number, amp: number, waves: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, ROAD_TOP + 4);
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin((x / W) * Math.PI * waves + base)));
      ctx.lineTo(W, ROAD_TOP + 4);
      ctx.fill();
    };
    dunes(th.far, horizon - 30, 50, 5);
    dunes(th.near, horizon + 6, 30, 7);
    // cacti
    ctx.fillStyle = '#4d7c3a';
    for (let k = 0; k < 9; k++) {
      const cx = rng.next() * W;
      const hgt = 18 + rng.next() * 18;
      ctx.fillRect(cx, horizon + 10 - hgt, 5, hgt);
      ctx.fillRect(cx - 6, horizon + 10 - hgt * 0.7, 6, 3);
      ctx.fillRect(cx - 6, horizon + 10 - hgt * 0.95, 3, hgt * 0.28);
    }
  } else {
    // mountains with snow caps, then pine trees
    for (let k = 0; k < 8; k++) {
      const mx = (k / 8) * W + rng.next() * 60;
      const mh = 80 + rng.next() * 70;
      const mw = 130 + rng.next() * 90;
      ctx.fillStyle = '#7f9bb8';
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2, horizon + 10);
      ctx.lineTo(mx, horizon - mh);
      ctx.lineTo(mx + mw / 2, horizon + 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(mx - mw * 0.14, horizon - mh * 0.72);
      ctx.lineTo(mx, horizon - mh);
      ctx.lineTo(mx + mw * 0.14, horizon - mh * 0.72);
      ctx.lineTo(mx + mw * 0.05, horizon - mh * 0.66);
      ctx.lineTo(mx - mw * 0.04, horizon - mh * 0.74);
      ctx.fill();
    }
    ctx.fillStyle = th.near;
    ctx.fillRect(0, horizon, W, ROAD_TOP - horizon + 4);
    ctx.fillStyle = '#2f6b4f';
    for (let k = 0; k < 40; k++) {
      const tx = rng.next() * W;
      const s = 8 + rng.next() * 10;
      ctx.beginPath();
      ctx.moveTo(tx, horizon + 6 - s * 2.4);
      ctx.lineTo(tx - s * 0.8, horizon + 8);
      ctx.lineTo(tx + s * 0.8, horizon + 8);
      ctx.fill();
    }
  }
  return c;
}

/** The road: asphalt, kerbs, the start line and the chequered finish with its flag. */
function drawRoad(th: TrackTheme): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const ctx = c.getContext('2d')!;
  const asphalt = ctx.createLinearGradient(0, ROAD_TOP, 0, WORLD_H);
  asphalt.addColorStop(0, th.asphalt2);
  asphalt.addColorStop(1, th.asphalt);
  ctx.fillStyle = asphalt;
  ctx.fillRect(0, ROAD_TOP, WORLD_W, WORLD_H - ROAD_TOP);
  // kerbs: stripes along the top and bottom edges of the road
  for (const y of [ROAD_TOP - 4, ROAD_BOTTOM + 2]) {
    for (let x = 0, k = 0; x < WORLD_W; x += 24, k++) {
      ctx.fillStyle = k % 2 ? th.edge : '#e11d48';
      ctx.fillRect(x, y, 24, 8);
    }
  }
  // start line: a solid white bar
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.fillRect(START_X - 3, ROAD_TOP + 4, 6, ROAD_BOTTOM - ROAD_TOP - 2);
  ctx.globalAlpha = 1;
  // finish: a chequered band and a flag on a pole
  const sq = 10;
  for (let y = ROAD_TOP + 4, r = 0; y < ROAD_BOTTOM + 2; y += sq, r++) {
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = (r + k) % 2 ? '#111111' : '#ffffff';
      ctx.fillRect(FINISH_X + 2 + k * sq, y, sq, Math.min(sq, ROAD_BOTTOM + 2 - y));
    }
  }
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(FINISH_X + 11, ROAD_TOP - 70, 3, 70);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#111111' : '#ffffff';
      ctx.fillRect(FINISH_X + 14 + x * 7, ROAD_TOP - 70 + y * 7, 7, 7);
    }
  }
  return c;
}
