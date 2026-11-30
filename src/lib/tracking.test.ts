import { describe, expect, it } from "vitest";
import { offsetCoords } from "./geo";
import { appendTrailPoint, isBetterFix, trailLength, type Fix } from "./tracking";

const start: Fix = { lat: -23.58745, lng: -46.65762, accuracy: 8, t: 0 };
const moved = (m: number, accuracy = 8): Fix => ({ ...offsetCoords(start, m, 90), accuracy, t: m });

describe("tracking trail", () => {
  it("ignores readings with accuracy worse than 50 m", () => {
    expect(appendTrailPoint([start], moved(20, 80))).toHaveLength(1);
  });

  it("ignores GPS jitter under 3 m", () => {
    expect(appendTrailPoint([start], moved(2))).toHaveLength(1);
    expect(appendTrailPoint([start], moved(5))).toHaveLength(2);
  });

  it("sums the walked distance along the trail", () => {
    const trail = [start, moved(10), moved(25)];
    expect(trailLength(trail)).toBeCloseTo(25, 0);
  });

  it("prefers the reading with the smaller accuracy radius", () => {
    expect(isBetterFix({ ...start, accuracy: 30 }, { ...start, accuracy: 9 })).toBe(true);
    expect(isBetterFix({ ...start, accuracy: 9 }, { ...start, accuracy: 30 })).toBe(false);
  });
});
