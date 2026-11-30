import { createFileRoute, Link, useHydrated, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  CheckCircle2,
  Compass as CompassIcon,
  Gauge,
  MapPinOff,
  QrCode,
  RefreshCw,
  Route as RouteIcon,
  Satellite,
} from "lucide-react";
import { CarMap } from "@/components/app/CarMap";
import { Compass } from "@/components/app/Compass";
import { FinishSpotDialog } from "@/components/app/FinishSpotDialog";
import { PageHeader } from "@/components/app/PageHeader";
import { PhotoDialog } from "@/components/app/PhotoDialog";
import { ShareDialog } from "@/components/app/ShareDialog";
import { SpotPhoto } from "@/components/app/SpotPhoto";
import { Button } from "@/components/ui/button";
import { useDeviceHeading } from "@/hooks/use-heading";
import { useLiveTracking } from "@/hooks/use-live-tracking";
import { useNow } from "@/hooks/use-now";
import { useWakeLock } from "@/hooks/use-wake-lock";
import {
  bearingDegrees,
  cardinal,
  distanceMeters,
  formatDistance,
  walkingMinutes,
} from "@/lib/geo";
import { useParkingState, type ParkingSpot } from "@/lib/parking-store";
import { ARRIVED_METERS, GEO_ERROR_TEXT, trailLength } from "@/lib/tracking";
import { cn } from "@/lib/utils";

/** GPS course is only trustworthy while actually walking. */
const MIN_COURSE_SPEED = 0.7;

export const Route = createFileRoute("/localizar")({
  head: () => ({
    meta: [
      { title: "Localizar meu carro — Onde Parei?" },
      {
        name: "description",
        content: "Mapa, bússola e distância em tempo real até o seu carro estacionado.",
      },
      { property: "og:title", content: "Localizar meu carro — Onde Parei?" },
      {
        property: "og:description",
        content: "Mapa, bússola e distância em tempo real até o seu carro estacionado.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LocatePage,
});

function LocatePage() {
  const hydrated = useHydrated();
  const { active } = useParkingState();

  return (
    <div className="animate-rise">
      <PageHeader eyebrow="Rastreio ao vivo" title="Localizar" />
      {!hydrated ? (
        <div className="aspect-square animate-pulse rounded-full bg-surface" />
      ) : active ? (
        <Guidance spot={active} />
      ) : (
        <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center">
          <MapPinOff className="mx-auto size-10 text-muted-foreground" />
          <h2 className="mt-3 font-display text-2xl font-bold">Nenhuma vaga ativa</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Registre onde parou para a bússola te guiar de volta.
          </p>
          <Button asChild variant="signal" size="touch" className="mt-5 w-full">
            <Link to="/registrar">📍 Registrar Minha Vaga</Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function Guidance({ spot }: { spot: ParkingSpot }) {
  const navigate = useNavigate();
  const now = useNow();
  const { fix, trail, error, retry } = useLiveTracking();
  const device = useDeviceHeading();
  const [photoOpen, setPhotoOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  useWakeLock(true);

  const moving = (fix?.speed ?? 0) >= MIN_COURSE_SPEED && typeof fix?.course === "number";
  const heading = device.heading ?? (moving ? (fix?.course ?? 0) : 0);
  const headingSource = device.heading !== null ? "bússola" : moving ? "movimento" : null;

  const distance = fix ? distanceMeters(fix, spot.coords) : null;
  const bearing = fix ? bearingDegrees(fix, spot.coords) : null;
  const arrived = distance !== null && distance <= ARRIVED_METERS;
  const withinMargin =
    distance !== null && !arrived && fix?.accuracy !== undefined && distance <= fix.accuracy;
  const ageSec = fix ? Math.max(0, Math.round((now - fix.t) / 1000)) : null;
  const errorText = error ? GEO_ERROR_TEXT[error] : null;

  return (
    <div className="space-y-4">
      <Compass heading={heading} bearing={bearing} arrived={arrived} />

      <div className="text-center" aria-live="polite">
        {distance === null ? (
          <p className="font-display text-3xl font-bold text-muted-foreground">
            {errorText ? errorText.title : "Buscando sinal de GPS…"}
          </p>
        ) : arrived ? (
          <>
            <p className="font-display text-5xl font-bold text-success">Você chegou!</p>
            <p className="text-sm text-muted-foreground">O carro deve estar bem à sua frente.</p>
          </>
        ) : (
          <>
            <p className="font-display text-6xl font-bold leading-none tabular-nums">
              {Math.round(distance)}
              <span className="ml-1 text-2xl font-semibold text-muted-foreground">
                metros restantes
              </span>
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">
              ~{walkingMinutes(distance)} min a pé · siga para {cardinal(bearing ?? 0)} (
              {Math.round(bearing ?? 0)}°)
            </p>
            {withinMargin && (
              <p className="mt-1 text-sm font-semibold text-signal-foreground dark:text-signal">
                Você está dentro da margem do GPS — procure pelo pilar da foto.
              </p>
            )}
          </>
        )}

        <div className="mt-3 flex flex-wrap justify-center gap-1.5 text-xs font-semibold">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1",
              fix && !error ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
            )}
          >
            <Satellite className="size-3.5" />
            {fix
              ? `GPS ±${Math.round(fix.accuracy ?? 0)} m · ${ageSec === 0 ? "agora" : `há ${ageSec}s`}`
              : "Sem sinal"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-muted-foreground">
            <CompassIcon className="size-3.5" />
            {headingSource === "bússola"
              ? `Bússola ${Math.round(heading)}°`
              : headingSource === "movimento"
                ? "Direção pelo movimento"
                : "Norte para cima"}
          </span>
        </div>
      </div>

      {errorText && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
          <p className="font-semibold text-destructive">{errorText.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorText.hint}</p>
          <Button variant="outline" size="touch" className="mt-3 w-full" onClick={retry}>
            <RefreshCw /> Tentar novamente
          </Button>
        </div>
      )}

      {fix && (fix.accuracy ?? 0) > 30 && !errorText && (
        <p className="rounded-2xl bg-signal/15 px-4 py-3 text-sm">
          Sinal de GPS fraco (±{Math.round(fix.accuracy ?? 0)} m). Em subsolos, use o andar e a foto
          do pilar como referência principal.
        </p>
      )}

      {device.needsPermission && (
        <Button
          variant="outline"
          size="touch"
          className="w-full"
          onClick={() => void device.requestPermission()}
        >
          <CompassIcon /> Ativar bússola do aparelho
        </Button>
      )}
      {!device.needsPermission && device.heading === null && (
        <p className="rounded-2xl bg-surface px-4 py-3 text-center text-sm text-muted-foreground">
          Bússola não detectada neste aparelho. A seta usa o norte como referência
          {fix ? " e passa a seguir sua direção enquanto você caminha" : ""}.
        </p>
      )}

      {/* Live map + tracking stats */}
      <section className="space-y-2">
        <CarMap car={spot.coords} fix={fix} trail={trail} />
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat
            icon={<RouteIcon />}
            label="Percorrido"
            value={formatDistance(trailLength(trail))}
          />
          <Stat
            icon={<Gauge />}
            label="Velocidade"
            value={
              fix?.speed != null ? `${(fix.speed * 3.6).toFixed(1).replace(".", ",")} km/h` : "—"
            }
          />
          <Stat icon={<Satellite />} label="Leituras" value={String(trail.length)} />
        </dl>
      </section>

      {/* Visual evidence */}
      <button
        type="button"
        onClick={() => setPhotoOpen(true)}
        className="relative block w-full overflow-hidden rounded-3xl border border-border text-left shadow-card"
      >
        <SpotPhoto src={spot.photo} alt="Foto do pilar da vaga" className="aspect-[16/10] w-full" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-scrim/90 to-transparent p-4 pt-12 text-hero-foreground">
          <p className="text-xs font-semibold uppercase tracking-widest opacity-80">
            Confira o local
          </p>
          <p className="font-display text-3xl font-bold leading-none">
            {spot.level || "Andar não informado"}
          </p>
          <p className="font-semibold">{spot.sector || "Setor não informado"}</p>
        </div>
        <div className="hazard-stripe absolute inset-x-0 top-0 h-2" />
      </button>
      {spot.notes && <p className="rounded-2xl bg-surface px-4 py-3 text-sm">📝 {spot.notes}</p>}

      <div className="grid grid-cols-1 gap-3">
        <Button variant="outline" size="touch" onClick={() => setShareOpen(true)}>
          <QrCode /> Compartilhar local (QR Code / link)
        </Button>
        <FinishSpotDialog
          onFinished={() => void navigate({ to: "/" })}
          trigger={
            <Button variant="success" size="xl" className="w-full">
              <CheckCircle2 /> Cheguei ao Carro / Finalizar Vaga
            </Button>
          }
        />
      </div>

      <PhotoDialog spot={spot} open={photoOpen} onOpenChange={setPhotoOpen} />
      <ShareDialog spot={spot} open={shareOpen} onOpenChange={setShareOpen} />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface px-2 py-2.5 [&_svg]:mx-auto [&_svg]:mb-1 [&_svg]:size-4 [&_svg]:text-primary">
      {icon}
      <dd className="font-mono text-sm font-medium tabular-nums">{value}</dd>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
    </div>
  );
}
