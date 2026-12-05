import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  Camera,
  Compass,
  Database,
  HardDrive,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/PageHeader";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth";
import { logout } from "@/lib/session";
import {
  clearAllData,
  clearHistory,
  STORAGE_KEY,
  updateSettings,
  useParkingState,
  type ThemePref,
} from "@/lib/parking-store";
import {
  formatBytes,
  LOCAL_STORAGE_QUOTA_BYTES,
  measureLocalStorage,
  type StorageUsage,
} from "@/lib/storage-usage";
import { cn } from "@/lib/utils";

type OrientationCtor = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<"granted" | "denied">;
};

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Ajustes — Onde Parei?" },
      {
        name: "description",
        content: "Tema, armazenamento local e permissões de GPS, câmera e bússola.",
      },
      { property: "og:title", content: "Ajustes — Onde Parei?" },
      {
        property: "og:description",
        content: "Tema, armazenamento local e permissões de GPS, câmera e bússola.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

type PermState = "granted" | "denied" | "prompt" | "indisponível" | "…";

async function queryPermission(name: "geolocation" | "camera"): Promise<PermState> {
  try {
    if (!navigator.permissions) return "indisponível";
    const res = await navigator.permissions.query({ name: name as PermissionName });
    return res.state;
  } catch {
    return "indisponível";
  }
}

const PERM_LABEL: Record<PermState, string> = {
  granted: "Permitido",
  denied: "Bloqueado",
  prompt: "Não testado",
  indisponível: "Indisponível",
  "…": "…",
};

function SettingsPage() {
  const hydrated = useHydrated();
  const state = useParkingState();
  const { user } = useAuth();
  const { settings, history, active } = state;
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [geoPerm, setGeoPerm] = useState<PermState>("…");
  const [camPerm, setCamPerm] = useState<PermState>("…");
  const [compass, setCompass] = useState<PermState>("prompt");

  useEffect(() => {
    setUsage(measureLocalStorage(STORAGE_KEY));
    void navigator.storage
      ?.estimate?.()
      .then((e) => setEstimate({ usage: e.usage ?? 0, quota: e.quota ?? 0 }));
  }, [state]);

  const refreshPerms = () => {
    void queryPermission("geolocation").then(setGeoPerm);
    void queryPermission("camera").then(setCamPerm);
  };
  useEffect(refreshPerms, []);

  const requestGeo = () => {
    if (!("geolocation" in navigator)) {
      toast.error("GPS indisponível neste aparelho");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => {
        toast.success("Localização funcionando", {
          description: `Precisão atual: ±${Math.round(p.coords.accuracy)} m`,
        });
        refreshPerms();
      },
      () => {
        toast.error("Localização bloqueada ou indisponível");
        refreshPerms();
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const testCompass = async () => {
    if (!("DeviceOrientationEvent" in window)) {
      setCompass("indisponível");
      return;
    }
    const Ctor = window.DeviceOrientationEvent as OrientationCtor;
    if (typeof Ctor.requestPermission === "function") {
      try {
        if ((await Ctor.requestPermission()) !== "granted") {
          setCompass("denied");
          return;
        }
      } catch {
        setCompass("denied");
        return;
      }
    }
    setCompass("…");
    let seen = false;
    const onEvt = (e: Event) => {
      const ev = e as DeviceOrientationEvent & { webkitCompassHeading?: number };
      if (typeof ev.webkitCompassHeading === "number" || ev.alpha !== null) seen = true;
    };
    window.addEventListener("deviceorientationabsolute", onEvt);
    window.addEventListener("deviceorientation", onEvt);
    window.setTimeout(() => {
      window.removeEventListener("deviceorientationabsolute", onEvt);
      window.removeEventListener("deviceorientation", onEvt);
      setCompass(seen ? "granted" : "indisponível");
      if (seen) toast.success("Bússola detectada");
      else toast.error("Bússola não detectada neste aparelho");
    }, 1500);
  };

  const requestCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      stream.getTracks().forEach((t) => t.stop());
      toast.success("Câmera permitida");
    } catch {
      toast.error("Câmera bloqueada ou indisponível");
    }
    refreshPerms();
  };

  const photos =
    history.filter((h) => h.photo && !h.photoIsSample).length +
    (active?.photo && !active.photoIsSample ? 1 : 0);
  const pct = usage ? Math.min(100, (usage.appBytes / LOCAL_STORAGE_QUOTA_BYTES) * 100) : 0;

  return (
    <div className="animate-rise space-y-4">
      <PageHeader eyebrow="Painel" title="Ajustes" />

      <Card icon={<User />} title="Conta">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold">{hydrated && user ? user.name : "—"}</p>
            <p className="truncate text-xs text-muted-foreground">
              {hydrated && user ? user.email : ""}
            </p>
          </div>
          <Button
            variant="outline"
            size="touch"
            onClick={() => {
              logout();
              toast.success("Você saiu da conta");
            }}
          >
            <LogOut /> Sair
          </Button>
        </div>
      </Card>

      <Card icon={<Sun />} title="Aparência">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1">
          {(
            [
              { v: "system", label: "Sistema", icon: Monitor },
              { v: "light", label: "Claro", icon: Sun },
              { v: "dark", label: "Escuro", icon: Moon },
            ] as { v: ThemePref; label: string; icon: typeof Sun }[]
          ).map(({ v, label, icon: Icon }) => (
            <button
              key={v}
              type="button"
              onClick={() => updateSettings({ theme: v })}
              aria-pressed={hydrated && settings.theme === v}
              className={cn(
                "flex h-12 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-all",
                hydrated && settings.theme === v
                  ? "bg-card text-foreground shadow-card"
                  : "text-muted-foreground",
              )}
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </Card>

      <Card icon={<HardDrive />} title="Armazenamento local">
        <div className="flex items-end justify-between">
          <div>
            <p className="font-display text-3xl font-bold">
              {usage ? formatBytes(usage.appBytes) : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              de ~{formatBytes(LOCAL_STORAGE_QUOTA_BYTES)} (LocalStorage)
            </p>
          </div>
          <p className="font-mono text-sm text-muted-foreground">
            {pct.toFixed(1).replace(".", ",")}%
          </p>
        </div>
        <Progress value={pct} className="mt-3 h-2.5" />
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Stat label="Vaga ativa" value={hydrated ? (active ? "1" : "0") : "—"} />
          <Stat label="Histórico" value={hydrated ? String(history.length) : "—"} />
          <Stat label="Fotos próprias" value={hydrated ? String(photos) : "—"} />
        </dl>
        {estimate && estimate.quota > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Total do site no navegador: {formatBytes(estimate.usage)} de{" "}
            {formatBytes(estimate.quota)}.
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <ConfirmButton
            label="Limpar histórico"
            title="Limpar histórico?"
            description="Todos os registros concluídos e suas fotos serão apagados deste aparelho."
            disabled={history.length === 0}
            onConfirm={() => {
              clearHistory();
              toast.success("Histórico limpo");
            }}
          />
          <ConfirmButton
            label="Limpar cache"
            title="Apagar todos os dados?"
            description="A vaga ativa e todo o histórico serão removidos. Suas preferências são mantidas."
            disabled={!active && history.length === 0}
            onConfirm={() => {
              clearAllData();
              toast.success("Dados locais apagados");
            }}
          />
        </div>
      </Card>

      <Card icon={<Database />} title="Permissões e sensores">
        <div className="divide-y divide-border">
          <PermRow
            icon={<MapPin />}
            title="Localização (GPS)"
            description="Usada para salvar a vaga e rastrear você até o carro."
            perm={geoPerm}
            action="Testar GPS"
            onRequest={requestGeo}
          />
          <PermRow
            icon={<Camera />}
            title="Câmera"
            description="Para fotografar o pilar ou a placa do andar."
            perm={camPerm}
            action="Testar câmera"
            onRequest={() => void requestCam()}
          />
          <PermRow
            icon={<Compass />}
            title="Bússola"
            description="Sensor de direção do celular, usado pela seta."
            perm={compass}
            action="Testar bússola"
            onRequest={() => void testCompass()}
          />
        </div>
      </Card>

      <p className="pb-2 text-center text-xs text-muted-foreground">
        Onde Parei? · v1.0 · suas vagas ficam salvas na sua conta
      </p>
    </div>
  );
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-card">
      <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-semibold [&_svg]:size-5 [&_svg]:text-primary">
        {icon} {title}
      </h2>
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface px-2 py-2">
      <dd className="font-display text-xl font-bold">{value}</dd>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
    </div>
  );
}

function PermRow({
  icon,
  title,
  description,
  perm,
  action,
  onRequest,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  perm: PermState;
  action: string;
  onRequest: () => void;
}) {
  return (
    <div className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface text-primary [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between pl-[3.25rem] text-xs">
        <span
          className={cn(
            "rounded-full px-2 py-0.5 font-semibold",
            perm === "granted" && "bg-success/15 text-success",
            perm === "denied" && "bg-destructive/15 text-destructive",
            perm !== "granted" && perm !== "denied" && "bg-muted text-muted-foreground",
          )}
        >
          {PERM_LABEL[perm]}
        </span>
        <Button variant="link" size="sm" className="h-auto px-0" onClick={onRequest}>
          {action}
        </Button>
      </div>
    </div>
  );
}

function ConfirmButton({
  label,
  title,
  description,
  onConfirm,
  disabled,
}: {
  label: string;
  title: string;
  description: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="touch" className="text-destructive" disabled={disabled}>
          <Trash2 /> {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-3xl">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="font-display text-2xl">{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel
            className={cn(buttonVariants({ variant: "outline", size: "touch" }), "mt-0")}
          >
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            className={buttonVariants({ variant: "destructive", size: "touch" })}
          >
            Apagar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
