import { Link } from "@tanstack/react-router";
import { Compass, History, Home, Settings } from "lucide-react";

const items = [
  { to: "/", label: "Início", icon: Home },
  { to: "/localizar", label: "Localizar", icon: Compass },
  { to: "/historico", label: "Histórico", icon: History },
  { to: "/configuracoes", label: "Ajustes", icon: Settings },
] as const;

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/90 backdrop-blur-xl safe-bottom"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4 px-2 pt-1.5">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="group flex flex-col items-center gap-1 rounded-xl py-2 text-xs font-semibold text-muted-foreground transition-colors data-[status=active]:text-primary"
            >
              <span className="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-data-[status=active]:bg-accent">
                <Icon className="size-5" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
