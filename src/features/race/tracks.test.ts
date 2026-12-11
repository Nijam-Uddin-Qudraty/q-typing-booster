import { describe, expect, it } from 'vitest';
import { FINISH_X, laneFor, laneRows, noseX, ROAD_BOTTOM, ROAD_TOP, START_X } from './tracks';

describe('side-view track', () => {
  it('fills the middle lanes first', () => {
    expect([0, 1, 2, 3].map(laneFor)).toEqual([3, 4, 2, 5]);
  });

  it('stacks the lanes in use on the road, back to front, without overlap', () => {
    const rows = laneRows([5, 3, 4, 2, 3]);
    const list = [...rows.entries()];
    expect(list.map(([lane]) => lane)).toEqual([2, 3, 4, 5]);
    for (const [, r] of list) {
      expect(r.top).toBeGreaterThanOrEqual(ROAD_TOP);
      expect(r.top + r.h).toBeLessThanOrEqual(ROAD_BOTTOM + 0.001);
    }
    for (let k = 1; k < list.length; k++) expect(list[k]![1].top).toBeCloseTo(list[k - 1]![1].top + list[k - 1]![1].h);
  });

  it('puts the nose on the start line at 0 and the finish line at 1', () => {
    expect(noseX(0)).toBe(START_X);
    expect(noseX(1)).toBe(FINISH_X);
    expect(noseX(2)).toBe(FINISH_X);
  });
});
