import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  LocateFixed,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useBestFixCapture } from "@/hooks/use-live-tracking";
import { formatCoords } from "@/lib/geo";
import { compressImage } from "@/lib/photo";
import { registerSpot, StorageFullError, useParkingState } from "@/lib/parking-store";
import { GEO_ERROR_TEXT, TARGET_CAPTURE_ACCURACY_M } from "@/lib/tracking";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/registrar")({
  head: () => ({
    meta: [
      { title: "Registrar vaga — Onde Parei?" },
      {
        name: "description",
        content: "Salve o GPS, a foto do pilar e o andar onde você estacionou.",
      },
      { property: "og:title", content: "Registrar vaga — Onde Parei?" },
      {
        property: "og:description",
        content: "Salve o GPS, a foto do pilar e o andar onde você estacionou.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RegisterSpot,
});

const LEVEL_CHIPS = ["3º Subsolo", "2º Subsolo", "1º Subsolo", "Térreo", "G1", "G2", "Cobertura"];
const CAPTURE_WINDOW_MS = 30000;

function accuracyLevel(m?: number) {
  if (m === undefined) return { label: "Desconhecida", tone: "muted" as const };
  if (m <= 15) return { label: "Alta", tone: "success" as const };
  if (m <= 50) return { label: "Média", tone: "signal" as const };
  return { label: "Baixa", tone: "destructive" as const };
}

function RegisterSpot() {
  const navigate = useNavigate();
  const { active } = useParkingState();
  const gps = useBestFixCapture(CAPTURE_WINDOW_MS);
  const [photo, setPhoto] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [level, setLevel] = useState("");
  const [sector, setSector] = useState("");
  const [notes, setNotes] = useState("");
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const closeCamera = () => {
    stopCameraStream();
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  useEffect(() => {
    if (!cameraOpen || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    void videoRef.current.play().catch(() => {});
  }, [cameraOpen]);

  const openLiveCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      cameraRef.current?.click();
      return;
    }

    setStartingCamera(true);
    stopCameraStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      toast.error("Não foi possível abrir a câmera direta. Abrindo seletor...");
      cameraRef.current?.click();
    } finally {
      setStartingCamera(false);
    }
  };

  const onFile = async (file?: File) => {
    if (!file) return;
    setProcessing(true);
    try {
      setPhoto(await compressImage(file));
    } catch {
      toast.error("Não foi possível usar essa imagem");
    } finally {
      setProcessing(false);
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      toast.error("A câmera ainda está carregando");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      toast.error("Não foi possível capturar a foto");
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    closeCamera();

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
    });

    if (!blob) {
      toast.error("Não foi possível gerar a imagem");
      return;
    }

    const file = new File([blob], `vaga-${Date.now()}.jpg`, { type: "image/jpeg" });
    await onFile(file);
  };

  const canSave = gps.best !== null;

  const save = () => {
    if (!gps.best) return;
    const { lat, lng, accuracy } = gps.best;
    try {
      registerSpot({
        coords: { lat, lng, ...(accuracy !== undefined ? { accuracy } : {}) },
        level,
        sector,
        notes,
        ...(photo ? { photo } : {}),
      });
      toast.success("Vaga salva!", {
        description: "Tudo guardado neste aparelho, mesmo sem internet.",
      });
      void navigate({ to: "/" });
    } catch (e) {
      toast.error(e instanceof StorageFullError ? e.message : "Não foi possível salvar a vaga");
    }
  };

  const acc = gps.best ? accuracyLevel(gps.best.accuracy) : null;
  const errorText = gps.error ? GEO_ERROR_TEXT[gps.error] : null;

  return (
    <div className="animate-rise space-y-4">
      <PageHeader eyebrow="Nova vaga" title="Registrar vaga" />

      {active && (
        <p className="flex items-start gap-2 rounded-2xl border border-signal/40 bg-signal/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-signal" />
          Você já tem uma vaga ativa. Ao salvar esta, a anterior vai para o histórico como
          concluída.
        </p>
      )}

      {/* 1. GPS */}
      <Section step={1} title="Localização GPS">
        {gps.status === "error" && errorText ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4">
            <p className="font-semibold text-destructive">{errorText.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">{errorText.hint}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-surface p-4">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl",
                  gps.status === "done" ? "bg-success/15 text-success" : "bg-accent text-primary",
                )}
              >
                {gps.status === "done" ? (
                  <Check className="size-6" />
                ) : gps.best ? (
                  <LocateFixed className="size-6 animate-pulse" />
                ) : (
                  <Loader2 className="size-6 animate-spin" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                {gps.best ? (
                  <>
                    <p className="font-mono text-sm">{formatCoords(gps.best)}</p>
                    {acc && (
                      <span
                        className={cn(
                          "mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
                          acc.tone === "success" && "bg-success/15 text-success",
                          acc.tone === "signal" &&
                            "bg-signal/20 text-signal-foreground dark:text-signal",
                          acc.tone === "destructive" && "bg-destructive/15 text-destructive",
                          acc.tone === "muted" && "bg-muted text-muted-foreground",
                        )}
                      >
                        Precisão {acc.label}
                        {gps.best.accuracy !== undefined &&
                          ` · ±${Math.round(gps.best.accuracy)} m`}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <p className="font-semibold">Buscando sinal de GPS…</p>
                    <p className="text-xs text-muted-foreground">
                      Permita o acesso à localização quando o aparelho pedir.
                    </p>
                  </>
                )}
              </div>
            </div>

            {gps.status === "searching" && (
              <div className="space-y-2">
                <Progress value={(gps.elapsed / CAPTURE_WINDOW_MS) * 100} className="h-1.5" />
                <p className="text-xs text-muted-foreground">
                  Refinando a posição até ±{TARGET_CAPTURE_ACCURACY_M} m. Fique parado — em subsolos
                  o sinal costuma ser fraco.
                </p>
                {gps.best && (
                  <Button variant="secondary" size="sm" className="w-full" onClick={gps.acceptNow}>
                    Usar esta posição agora
                  </Button>
                )}
              </div>
            )}
            {gps.status === "done" && (gps.best?.accuracy ?? 0) > 50 && (
              <p className="text-xs text-muted-foreground">
                Sinal fraco aqui. A foto e o andar vão te ajudar a confirmar o local exato.
              </p>
            )}
          </div>
        )}
        <Button
          variant="outline"
          size="touch"
          className="mt-3 w-full"
          onClick={gps.restart}
          disabled={gps.status === "searching"}
        >
          <RefreshCw /> Capturar localização novamente
        </Button>
      </Section>

      {/* 2. Photo */}
      <Section step={2} title="Foto do local" hint="Pilar ou placa do andar">
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <input
          ref={galleryRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        {photo ? (
          <div className="relative overflow-hidden rounded-2xl">
            <img src={photo} alt="Foto da vaga" className="aspect-[4/3] w-full object-cover" />
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-3 top-3 rounded-full"
              onClick={() => setPhoto(null)}
              aria-label="Remover foto"
            >
              <X />
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="tile"
              size="tile"
              onClick={() => void openLiveCamera()}
              disabled={processing || startingCamera}
            >
              {processing || startingCamera ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Camera className="text-primary" />
              )}
              Câmera
            </Button>
            <Button
              variant="tile"
              size="tile"
              onClick={() => galleryRef.current?.click()}
              disabled={processing || startingCamera}
            >
              <ImagePlus className="text-primary" />
              Galeria
            </Button>
          </div>
        )}
      </Section>

      {/* 3. Details */}
      <Section step={3} title="Detalhes" hint="Opcional">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="level">Andar / Nível</Label>
            <Input
              id="level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              placeholder="Ex.: 3º Subsolo, G2, Cobertura"
              className="h-12 rounded-xl text-base"
            />
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {LEVEL_CHIPS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setLevel(c)}
                  className={cn(
                    "shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors",
                    level === c
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="sector">Setor / Pilar</Label>
            <Input
              id="sector"
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              placeholder="Ex.: Pilar B-08, Setor Verde"
              className="h-12 rounded-xl text-base"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Perto do elevador 3"
              className="min-h-20 rounded-xl text-base"
            />
          </div>
        </div>
      </Section>

      <div className="sticky bottom-24 z-10 pt-2">
        <Button variant="signal" size="xl" className="w-full" onClick={save} disabled={!canSave}>
          {canSave ? <Save /> : <Loader2 className="animate-spin" />}
          Salvar Vaga
        </Button>
      </div>

      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
          <div className="flex items-center justify-between p-4">
            <span className="font-display text-lg font-semibold">Tirar foto da vaga</span>
            <Button
              variant="secondary"
              size="icon"
              className="rounded-full"
              onClick={closeCamera}
              aria-label="Fechar câmera"
            >
              <X />
            </Button>
          </div>
          <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex items-center justify-center gap-4 p-6">
            <Button variant="secondary" size="lg" onClick={closeCamera}>
              Cancelar
            </Button>
            <Button variant="signal" size="lg" onClick={() => void capturePhoto()}>
              <Camera /> Capturar foto
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  step,
  title,
  hint,
  children,
}: {
  step: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">
          {step}
        </span>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        {hint && <span className="ml-auto text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </section>
  );
}