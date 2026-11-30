import { useSyncExternalStore } from "react";
import type { Coords } from "./geo";

/**
 * Offline-first local store for the app. Everything lives in localStorage under one key,
 * exposed to React through useSyncExternalStore (server snapshot = empty defaults).
 */

export type SpotStatus = "ativa" | "concluida";
export type ThemePref = "system" | "light" | "dark";

export interface ParkingSpot {
  id: string;
  status: SpotStatus;
  createdAt: number;
  endedAt?: number;
  coords: Coords;
  /** Data URL (own photo) or app asset URL (sample photo). */
  photo?: string;
  photoIsSample?: boolean;
  level: string;
  sector: string;
  notes: string;
}

export interface Settings {
  theme: ThemePref;
}

export interface AppState {
  active: ParkingSpot | null;
  history: ParkingSpot[];
  settings: Settings;
}

export const STORAGE_KEY = "onde-parei:v1";

export const DEFAULT_SETTINGS: Settings = { theme: "system" };

export const DEFAULT_STATE: AppState = { active: null, history: [], settings: DEFAULT_SETTINGS };

export class StorageFullError extends Error {
  constructor() {
    super("O armazenamento local está cheio. Limpe o histórico em Ajustes.");
  }
}

const listeners = new Set<() => void>();
let cache: AppState | null = null;

function read(): AppState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      active: parsed.active ?? null,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      settings: { theme: parsed.settings?.theme ?? DEFAULT_SETTINGS.theme },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function write(state: AppState) {
  const serialize = (s: AppState) => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  try {
    serialize(state);
    return state;
  } catch {
    // Quota hit: drop photos from past records (keep the active one) and retry once.
    const slim: AppState = {
      ...state,
      history: state.history.map((h): ParkingSpot => {
        if (h.photoIsSample) return h;
        const { photo: _photo, ...rest } = h;
        return rest;
      }),
    };
    try {
      serialize(slim);
      return slim;
    } catch {
      throw new StorageFullError();
    }
  }
}

export function getState(): AppState {
  if (cache === null) cache = read();
  return cache;
}

function setState(updater: (prev: AppState) => AppState) {
  const next = updater(getState());
  cache = write(next);
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      cache = read();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerSnapshot = () => DEFAULT_STATE;

export function useParkingState(): AppState {
  return useSyncExternalStore(subscribe, getState, getServerSnapshot);
}

/* ---------- actions ---------- */

export interface NewSpotInput {
  coords: Coords;
  photo?: string;
  photoIsSample?: boolean;
  level?: string;
  sector?: string;
  notes?: string;
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

/** Saves a new active spot. An existing active spot is closed and moved to history first. */
export function registerSpot(input: NewSpotInput, now = Date.now()): ParkingSpot {
  const spot: ParkingSpot = {
    id: newId(),
    status: "ativa",
    createdAt: now,
    coords: input.coords,
    level: input.level?.trim() ?? "",
    sector: input.sector?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    ...(input.photo ? { photo: input.photo } : {}),
    ...(input.photoIsSample ? { photoIsSample: true } : {}),
  };
  setState((prev) => ({
    ...prev,
    active: spot,
    history: prev.active
      ? [{ ...prev.active, status: "concluida", endedAt: now }, ...prev.history]
      : prev.history,
  }));
  return spot;
}

/** Marks the active spot as "concluída", moves it to the top of history and frees the dashboard. */
export function finishActiveSpot(now = Date.now()): ParkingSpot | null {
  const { active } = getState();
  if (!active) return null;
  const done: ParkingSpot = { ...active, status: "concluida", endedAt: now };
  setState((prev) => ({ ...prev, active: null, history: [done, ...prev.history] }));
  return done;
}

export function deleteHistoryItem(id: string) {
  setState((prev) => ({ ...prev, history: prev.history.filter((h) => h.id !== id) }));
}

export function clearHistory() {
  setState((prev) => ({ ...prev, history: [] }));
}

/** Wipes every record (active + history) but keeps the user's settings. */
export function clearAllData() {
  setState((prev) => ({ ...DEFAULT_STATE, settings: prev.settings }));
}

export function updateSettings(patch: Partial<Settings>) {
  setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
}

/** Total time a spot was (or has been) occupied. */
export function spotDuration(spot: ParkingSpot, now = Date.now()): number {
  return (spot.endedAt ?? now) - spot.createdAt;
}

/** Test-only: forget the in-memory cache so the next read comes from localStorage. */
export function __resetCacheForTests() {
  cache = null;
}
