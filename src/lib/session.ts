import { loginRequest, registerRequest } from "./api";
import { clearSession, setSession } from "./auth";
import { syncFromApi } from "./parking-store";

/** Entra na conta e traz as vagas do usuário do servidor. */
export async function login(email: string, password: string) {
  const { token, user } = await loginRequest({ email, password });
  setSession(token, user);
  await syncFromApi();
  return user;
}

/** Cria a conta, já entra nela e traz as vagas (nova conta começa vazia). */
export async function register(name: string, email: string, password: string) {
  const { token, user } = await registerRequest({ name, email, password });
  setSession(token, user);
  await syncFromApi();
  return user;
}

/** Sai da conta; os dados locais são limpos por parking-store (onSessionCleared). */
export function logout() {
  clearSession();
}
