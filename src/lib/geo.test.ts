import { describe, expect, it } from "vitest";
import {
  bearingDegrees,
  cardinal,
  distanceMeters,
  formatDistance,
  offsetCoords,
  walkingMinutes,
} from "./geo";

const car = { lat: -23.58745, lng: -46.65762 };

describe("geo", () => {
  it("measures ~45 m for a point moved 45 m away", () => {
    const user = offsetCoords(car, 45, 120);
    expect(distanceMeters(user, car)).toBeCloseTo(45, 0);
  });

  it("points north when the car is due north", () => {
    const user = offsetCoords(car, 50, 180); // user is south of the car
    expect(bearingDegrees(user, car)).toBeCloseTo(0, 0);
    expect(cardinal(bearingDegrees(user, car))).toBe("N");
  });

  it("formats meters and kilometers in pt-BR", () => {
    expect(formatDistance(45.4)).toBe("45 m");
    expect(formatDistance(1520)).toBe("1,5 km");
  });

  it("estimates walking time rounded up, at least 1 minute", () => {
    expect(walkingMinutes(10)).toBe(1);
    expect(walkingMinutes(200)).toBe(3);
  });
});
