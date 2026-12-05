import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, register } from "@/lib/session";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Entrar — Onde Parei?" },
      {
        name: "description",
        content: "Entre na sua conta para ver e salvar as vagas onde você estacionou.",
      },
    ],
  }),
  component: LoginPage,
});

type Mode = "login" | "register";

function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isRegister = mode === "register";

  const switchMode = () => {
    setMode(isRegister ? "login" : "register");
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isRegister) await register(name, email, password);
      else await login(email, password);
      await navigate({ to: "/", replace: true });
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Não foi possível falar com o servidor. Verifique se a API está rodando."
          : err instanceof Error
            ? err.message
            : "Algo deu errado. Tente de novo.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-rise pt-10">
      <div className="flex items-center gap-2.5 pb-8">
        <span className="flex size-10 items-center justify-center rounded-xl bg-signal text-signal-foreground shadow-signal">
          <MapPin className="size-5" strokeWidth={2.5} />
        </span>
        <p className="font-display text-2xl font-bold leading-none tracking-tight">Onde Parei?</p>
      </div>

      <h1 className="font-display text-4xl font-bold leading-none tracking-tight">
        {isRegister ? "Criar conta" : "Entrar"}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {isRegister
          ? "Suas vagas ficam salvas na sua conta e acompanham você em qualquer aparelho."
          : "Entre para ver a vaga onde você deixou o carro."}
      </p>

      <form
        onSubmit={submit}
        className="mt-6 space-y-4 rounded-3xl border border-border bg-card p-4 shadow-card"
      >
        {isRegister && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Nome</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
              minLength={2}
              className="h-12"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            required
            className="h-12"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isRegister ? "new-password" : "current-password"}
            required
            minLength={isRegister ? 6 : undefined}
            aria-describedby={isRegister ? "password-hint" : undefined}
            className="h-12"
          />
          {isRegister && (
            <p id="password-hint" className="text-xs text-muted-foreground">
              Use pelo menos 6 caracteres.
            </p>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
          >
            {error}
          </p>
        )}

        <Button type="submit" size="touch" className="w-full" disabled={busy}>
          {busy && <Loader2 className="animate-spin" />}
          {isRegister ? "Criar conta" : "Entrar"}
        </Button>
      </form>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        {isRegister ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <button
          type="button"
          onClick={switchMode}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {isRegister ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </div>
  );
}
