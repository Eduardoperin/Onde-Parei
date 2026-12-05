import { beforeEach, describe, expect, it } from "vitest";
import { __resetAuthCacheForTests, clearSession, getSession, getToken, setSession } from "./auth";
import {
  __resetCacheForTests,
  getState,
  registerSpot,
  STORAGE_KEY,
  updateSettings,
} from "./parking-store";

const user = { id: 1, name: "Ana", email: "ana@x.com" };

beforeEach(() => {
  window.localStorage.clear();
  __resetAuthCacheForTests();
  __resetCacheForTests();
});

describe("sessão", () => {
  it("começa sem token", () => {
    expect(getToken()).toBeNull();
    expect(getSession().user).toBeNull();
  });

  it("guarda e recupera o token e o usuário, inclusive após recarregar", () => {
    setSession("abc", user);
    expect(getToken()).toBe("abc");

    __resetAuthCacheForTests(); // simula recarregar a página
    expect(getSession()).toEqual({ token: "abc", user });
  });

  it("clearSession remove o token do navegador", () => {
    setSession("abc", user);
    clearSession();
    __resetAuthCacheForTests();
    expect(getToken()).toBeNull();
  });

  it("ao sair, apaga as vagas locais mas mantém o tema", () => {
    setSession("abc", user);
    updateSettings({ theme: "dark" });
    registerSpot({ coords: { lat: 1, lng: 2 } });
    expect(getState().active).not.toBeNull();

    clearSession();

    expect(getState().active).toBeNull();
    expect(getState().history).toEqual([]);
    expect(getState().settings.theme).toBe("dark");
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"dark"');
  });
});
