import { useSyncExternalStore } from "react";
import {
  completeSpot,
  createSpot,
  deleteSpot,
  fetchSpots,
  type ApiSpot,
} from "./api";
import { getToken, onSessionCleared } from "./auth";
import type { Coords } from "./geo";

/**
 * Hybrid store: keeps immediate UI responsiveness and offline fallback in localStorage,
 * while syncing spots with the REST API + SQLite backend.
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
let initialSyncStarted = false;

function mapApiSpot(s: ApiSpot): ParkingSpot {
  const parsedDate = Date.parse(s.created_at.includes("T") ? s.created_at : `${s.created_at}Z`);
  return {
    id: String(s.id),
    status: s.status === "active" ? "ativa" : "concluida",
    createdAt: Number.isNaN(parsedDate) ? Date.now() : parsedDate,
    coords: {
      lat: s.lat,
      lng: s.lng,
      ...(s.accuracy !== null ? { accuracy: s.accuracy } : {}),
    },
    level: s.level,
    sector: s.sector,
    notes: s.notes,
    ...(s.photo ? { photo: s.photo } : {}),
  };
}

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

/** Pulls the latest active spot and history from the backend database. */
export async function syncFromApi(): Promise<void> {
  if (typeof window === "undefined") return;
  if (!getToken()) return; // sem login não há o que buscar
  try {
    const data = await fetchSpots();
    const active = data.active ? mapApiSpot(data.active) : null;
    const history = data.history.map(mapApiSpot);
    setState((prev) => ({
      ...prev,
      active,
      history,
    }));
  } catch {
    // Backend unavailable: keep localStorage data intact.
  }
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!initialSyncStarted && typeof window !== "undefined") {
    initialSyncStarted = true;
    void syncFromApi();
  }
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

/** Saves a new active spot locally and persists it to the REST API. */
export function registerSpot(input: NewSpotInput, now = Date.now()): ParkingSpot {
  const tempId = newId();
  const spot: ParkingSpot = {
    id: tempId,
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

  void createSpot({
    lat: spot.coords.lat,
    lng: spot.coords.lng,
    ...(spot.coords.accuracy !== undefined ? { accuracy: spot.coords.accuracy } : {}),
    level: spot.level,
    sector: spot.sector,
    notes: spot.notes,
    photo: spot.photo ?? null,
  })
    .then((created) => {
      const synced = mapApiSpot(created);
      setState((prev) => ({
        ...prev,
        active: prev.active?.id === tempId ? synced : prev.active,
      }));
    })
    .catch(() => {
      // Keeps local spot if API call fails.
    });

  return spot;
}

/** Marks the active spot as "concluída", moves it to the top of history and updates the API. */
export function finishActiveSpot(now = Date.now()): ParkingSpot | null {
  const { active } = getState();
  if (!active) return null;
  const done: ParkingSpot = { ...active, status: "concluida", endedAt: now };
  setState((prev) => ({ ...prev, active: null, history: [done, ...prev.history] }));

  const numericId = Number(active.id);
  if (Number.isInteger(numericId) && numericId > 0) {
    void completeSpot(numericId).catch(() => {});
  }

  return done;
}

export function deleteHistoryItem(id: string) {
  setState((prev) => ({ ...prev, history: prev.history.filter((h) => h.id !== id) }));

  const numericId = Number(id);
  if (Number.isInteger(numericId) && numericId > 0) {
    void deleteSpot(numericId).catch(() => {});
  }
}

export function clearHistory() {
  const currentHistory = getState().history;
  setState((prev) => ({ ...prev, history: [] }));

  for (const item of currentHistory) {
    const numericId = Number(item.id);
    if (Number.isInteger(numericId) && numericId > 0) {
      void deleteSpot(numericId).catch(() => {});
    }
  }
}

/** Wipes every record (active + history) but keeps the user's settings. */
export function clearAllData() {
  const { active, history } = getState();
  setState((prev) => ({ ...DEFAULT_STATE, settings: prev.settings }));

  const allItems = [...(active ? [active] : []), ...history];
  for (const item of allItems) {
    const numericId = Number(item.id);
    if (Number.isInteger(numericId) && numericId > 0) {
      void deleteSpot(numericId).catch(() => {});
    }
  }
}

/**
 * Ao sair da conta, apaga só os dados locais (vagas e histórico) e mantém as preferências.
 * Não chama a API: os dados continuam na conta do usuário.
 */
export function resetLocalData() {
  setState((prev) => ({ ...DEFAULT_STATE, settings: prev.settings }));
}

onSessionCleared(() => {
  if (typeof window !== "undefined") resetLocalData();
});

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