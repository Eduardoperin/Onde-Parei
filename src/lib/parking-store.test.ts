import { beforeEach, describe, expect, it } from "vitest";
import {
  __resetCacheForTests,
  clearAllData,
  clearHistory,
  finishActiveSpot,
  getState,
  registerSpot,
  spotDuration,
  STORAGE_KEY,
  updateSettings,
} from "./parking-store";
import { formatDuration } from "./time";

const coords = { lat: -23.58745, lng: -46.65762, accuracy: 8 };

describe("parking store", () => {
  beforeEach(() => {
    localStorage.clear();
    __resetCacheForTests();
  });

  it("saves a spot as active and persists it to localStorage", () => {
    registerSpot({ coords, level: "3º Subsolo", sector: "Pilar G-12" }, 1000);
    expect(getState().active?.status).toBe("ativa");
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    expect(stored.active.level).toBe("3º Subsolo");
  });

  it("finishing moves the spot to history as concluída and frees the dashboard", () => {
    registerSpot({ coords }, 0);
    const done = finishActiveSpot(90 * 60_000);
    const s = getState();
    expect(s.active).toBeNull();
    expect(s.history[0]?.status).toBe("concluida");
    expect(done && formatDuration(spotDuration(done))).toBe("1h 30min");
  });

  it("registering while a spot is active closes the old one into history", () => {
    registerSpot({ coords, level: "G1" }, 0);
    registerSpot({ coords, level: "G2" }, 5000);
    const s = getState();
    expect(s.active?.level).toBe("G2");
    expect(s.history).toHaveLength(1);
    expect(s.history[0]?.endedAt).toBe(5000);
  });

  it("clearing data keeps settings but removes records", () => {
    updateSettings({ theme: "dark" });
    registerSpot({ coords }, 0);
    finishActiveSpot(10);
    registerSpot({ coords }, 20);
    clearHistory();
    expect(getState().history).toHaveLength(0);
    expect(getState().active).not.toBeNull();
    clearAllData();
    expect(getState().active).toBeNull();
    expect(getState().settings.theme).toBe("dark");
  });
});
