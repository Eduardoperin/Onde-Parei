import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, Clock, History as HistoryIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/PageHeader";
import { PhotoDialog } from "@/components/app/PhotoDialog";
import { SpotPhoto } from "@/components/app/SpotPhoto";
import { Button } from "@/components/ui/button";
import {
  deleteHistoryItem,
  spotDuration,
  useParkingState,
  type ParkingSpot,
} from "@/lib/parking-store";
import { formatDate, formatDuration, formatTime } from "@/lib/time";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { title: "Histórico — Onde Parei?" },
      {
        name: "description",
        content: "Seus estacionamentos anteriores com data, foto, setor e tempo de permanência.",
      },
      { property: "og:title", content: "Histórico — Onde Parei?" },
      {
        property: "og:description",
        content: "Seus estacionamentos anteriores com data, foto, setor e tempo de permanência.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const hydrated = useHydrated();
  const { history } = useParkingState();
  const [viewing, setViewing] = useState<ParkingSpot | null>(null);

  const totalMs = history.reduce((acc, h) => acc + spotDuration(h), 0);

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow={hydrated ? `${history.length} registros` : "Registros"}
        title="Histórico"
      />

      {hydrated && history.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-surface p-3">
            <p className="text-xs font-semibold text-muted-foreground">Estacionamentos</p>
            <p className="font-display text-3xl font-bold">{history.length}</p>
          </div>
          <div className="rounded-2xl bg-surface p-3">
            <p className="text-xs font-semibold text-muted-foreground">Tempo total</p>
            <p className="font-display text-3xl font-bold">{formatDuration(totalMs)}</p>
          </div>
        </div>
      )}

      {!hydrated ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center">
          <HistoryIcon className="mx-auto size-10 text-muted-foreground" />
          <h2 className="mt-3 font-display text-2xl font-bold">Sem registros ainda</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ao finalizar uma vaga, ela aparece aqui.
          </p>
          <Button asChild variant="hero" size="touch" className="mt-5 w-full">
            <Link to="/registrar">📍 Registrar Minha Vaga</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {history.map((h) => (
            <li
              key={h.id}
              className="flex gap-3 rounded-2xl border border-border bg-card p-2.5 shadow-card"
            >
              <button
                type="button"
                onClick={() => setViewing(h)}
                className="shrink-0 overflow-hidden rounded-xl"
                aria-label="Ver foto"
              >
                <SpotPhoto src={h.photo} alt="" className="size-20" />
              </button>
              <div className="min-w-0 flex-1 py-0.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-display text-xl font-bold leading-tight">
                    {h.level || "Andar —"}
                  </p>
                  <span className="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-success">
                    Concluído
                  </span>
                </div>
                <p className="truncate text-sm font-semibold text-primary">
                  {h.sector || "Setor não informado"}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" /> {formatDate(h.createdAt)} ·{" "}
                    {formatTime(h.createdAt)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" /> {formatDuration(spotDuration(h))}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="self-center text-muted-foreground"
                aria-label="Excluir registro"
                onClick={() => {
                  deleteHistoryItem(h.id);
                  toast("Registro excluído");
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {viewing && <PhotoDialog spot={viewing} open onOpenChange={(o) => !o && setViewing(null)} />}
    </div>
  );
}
