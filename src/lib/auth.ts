import { useSyncExternalStore } from "react";

/**
 * Sessão do usuário: guarda o token JWT e os dados básicos no localStorage.
 * Não depende da API (a API é que depende daqui), para evitar import circular.
 */

export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export interface Session {
  token: string | null;
  user: AuthUser | null;
}

const TOKEN_KEY = "onde-parei:token";
const USER_KEY = "onde-parei:user";

const EMPTY: Session = { token: null, user: null };

const listeners = new Set<() => void>();
const logoutHandlers = new Set<() => void>();
let cache: Session | null = null;

function read(): Session {
  if (typeof window === "undefined") return EMPTY;
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const rawUser = window.localStorage.getItem(USER_KEY);
    if (!token || !rawUser) return EMPTY;
    return { token, user: JSON.parse(rawUser) as AuthUser };
  } catch {
    return EMPTY;
  }
}

export function getSession(): Session {
  if (cache === null) cache = read();
  return cache;
}

export function getToken(): string | null {
  return getSession().token;
}

export function setSession(token: string, user: AuthUser) {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  cache = { token, user };
  listeners.forEach((l) => l());
}

/** Encerra a sessão (logout manual ou token expirado) e avisa quem guarda dados do usuário. */
export function clearSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  } catch {
    // storage indisponível: o cache em memória já basta para deslogar
  }
  cache = EMPTY;
  logoutHandlers.forEach((h) => h());
  listeners.forEach((l) => l());
}

/** Registra uma função que roda quando a sessão termina (ex.: limpar dados locais). */
export function onSessionCleared(handler: () => void) {
  logoutHandlers.add(handler);
  return () => logoutHandlers.delete(handler);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === TOKEN_KEY || e.key === USER_KEY || e.key === null) {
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

export function useAuth(): Session {
  return useSyncExternalStore(subscribe, getSession, () => EMPTY);
}

/** Test-only. */
export function __resetAuthCacheForTests() {
  cache = null;
}
