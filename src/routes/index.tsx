import { createFileRoute, Link, useHydrated } from "@tanstack/react-router";
import { useState } from "react";
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Footprints,
  Layers,
  MapPin,
  Navigation,
  StickyNote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FinishSpotDialog } from "@/components/app/FinishSpotDialog";
import { PhotoDialog } from "@/components/app/PhotoDialog";
import { SpotPhoto } from "@/components/app/SpotPhoto";
import { useLiveTracking } from "@/hooks/use-live-tracking";
import { useNow } from "@/hooks/use-now";
import { distanceMeters, formatDistance, walkingMinutes } from "@/lib/geo";
import { spotDuration, useParkingState, type ParkingSpot } from "@/lib/parking-store";
import { GEO_ERROR_TEXT } from "@/lib/tracking";
import { formatClock, formatDate, formatDuration, formatTime } from "@/lib/time";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Onde Parei? — Sua vaga" },
      {
        name: "description",
        content: "Veja onde seu carro está estacionado, há quanto tempo e a que distância.",
      },
      { property: "og:title", content: "Onde Parei? — Sua vaga" },
      {
        property: "og:description",
        content: "Registre sua vaga e encontre seu carro em shoppings, pátios e subsolos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const hydrated = useHydrated();
  const { active, history } = useParkingState();

  return (
    <div className="animate-rise">
      <header className="flex items-center justify-between pb-5 pt-6">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-signal text-signal-foreground shadow-signal">
            <MapPin className="size-5" strokeWidth={2.5} />
          </span>
          <div className="leading-none">
            <p className="font-display text-2xl font-bold tracking-tight">Onde Parei?</p>
            <p className="text-xs text-muted-foreground">Seu carro, sempre à vista</p>
          </div>
        </div>
      </header>

      {!hydrated ? (
        <div className="h-[28rem] animate-pulse rounded-3xl bg-surface" />
      ) : active ? (
        <ActiveSpot spot={active} />
      ) : (
        <EmptyState />
      )}

      {hydrated && history.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold">Últimos registros</h2>
            <Link to="/historico" className="flex items-center text-sm font-semibold text-primary">
              Ver tudo <ChevronRight className="size-4" />
            </Link>
          </div>
          <ul className="space-y-2">
            {history.slice(0, 2).map((h) => (
              <li
                key={h.id}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-2.5 pr-4"
              >
                <SpotPhoto src={h.photo} alt="" className="size-12 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {[h.level, h.sector].filter(Boolean).join(" · ") || "Vaga sem detalhes"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(h.createdAt)} · {formatTime(h.createdAt)}
                  </p>
                </div>
                <span className="font-mono text-xs text-muted-foreground">
                  {formatDuration(spotDuration(h))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <section className="overflow-hidden rounded-3xl bg-hero p-6 text-hero-foreground shadow-card">
      <div className="hazard-stripe -mx-6 -mt-6 mb-6 h-2.5" />
      <p className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">
        Nenhuma vaga ativa
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold leading-[0.95]">Acabou de estacionar?</h1>
      <p className="mt-3 max-w-xs text-sm opacity-80">
        Salve o local em segundos: GPS, foto do pilar e o andar. Na volta, a bússola te leva até o
        carro.
      </p>

      <div className="relative my-8 flex justify-center">
        <span className="absolute inset-0 m-auto size-40 rounded-full bg-signal/40 animate-pulse-ring" />
        <Link
          to="/registrar"
          className="relative flex size-40 flex-col items-center justify-center gap-1 rounded-full bg-signal text-signal-foreground shadow-signal transition-transform active:scale-95"
        >
          <MapPin className="size-10" strokeWidth={2.5} />
          <span className="font-display text-lg font-bold leading-tight">Registrar</span>
        </Link>
      </div>

      <Button asChild variant="signal" size="xl" className="w-full">
        <Link to="/registrar">📍 Registrar Minha Vaga</Link>
      </Button>

      <ol className="mt-6 grid grid-cols-3 gap-2 text-center text-xs">
        {[
          { icon: Navigation, label: "Capture o GPS" },
          { icon: Camera, label: "Fotografe o pilar" },
          { icon: Layers, label: "Anote o andar" },
        ].map(({ icon: Icon, label }) => (
          <li key={label} className="rounded-2xl bg-hero-foreground/10 px-2 py-3">
            <Icon className="mx-auto mb-1.5 size-5 opacity-90" />
            <span className="opacity-85">{label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ActiveSpot({ spot }: { spot: ParkingSpot }) {
  const now = useNow();
  const { fix, error } = useLiveTracking();
  const [photoOpen, setPhotoOpen] = useState(false);
  const distance = fix ? distanceMeters(fix, spot.coords) : null;

  return (
    <section className="space-y-3">
      <article className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
        <div className="hazard-stripe h-2.5" />
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-success/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-success">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 rounded-full bg-success animate-pulse-ring" />
                  <span className="relative size-2 rounded-full bg-success" />
                </span>
                Carro Estacionado
              </span>
              <h1 className="mt-3 font-display text-5xl font-bold leading-[0.9] tracking-tight">
                {spot.level || "Andar não informado"}
              </h1>
              <p className="mt-1.5 text-lg font-semibold text-primary">
                {spot.sector || "Setor não informado"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              className="shrink-0 overflow-hidden rounded-2xl border-2 border-signal"
              aria-label="Ampliar foto"
            >
              <SpotPhoto src={spot.photo} alt="Foto do pilar" className="h-24 w-20" />
            </button>
          </div>

          {spot.notes && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-surface px-3 py-2.5 text-sm">
              <StickyNote className="mt-0.5 size-4 shrink-0 text-signal" />
              {spot.notes}
            </p>
          )}

          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-surface p-3">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Clock className="size-3.5" /> Tempo
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums">
                {formatClock(now - spot.createdAt)}
              </dd>
              <dd className="text-xs text-muted-foreground">desde {formatTime(spot.createdAt)}</dd>
            </div>
            <div className="rounded-2xl bg-surface p-3">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Footprints className="size-3.5" /> Distância
              </dt>
              <dd className="mt-1 font-mono text-2xl font-medium tabular-nums">
                {distance === null ? "—" : formatDistance(distance)}
              </dd>
              <dd className="text-xs text-muted-foreground">
                {distance !== null
                  ? `~${walkingMinutes(distance)} min a pé · ±${Math.round(fix?.accuracy ?? 0)} m`
                  : error
                    ? GEO_ERROR_TEXT[error].title
                    : "buscando GPS…"}
              </dd>
            </div>
          </dl>
        </div>
      </article>

      <Button asChild variant="hero" size="xl" className="w-full">
        <Link to="/localizar">🧭 Ir Até o Carro</Link>
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="tile" size="tile" onClick={() => setPhotoOpen(true)}>
          <Camera className="text-primary" />
          📸 Ver Foto
        </Button>
        <FinishSpotDialog
          trigger={
            <Button variant="tile" size="tile">
              <CheckCircle2 className="text-success" />✅ Encerrar Vaga
            </Button>
          }
        />
      </div>

      <PhotoDialog spot={spot} open={photoOpen} onOpenChange={setPhotoOpen} />
    </section>
  );
}
