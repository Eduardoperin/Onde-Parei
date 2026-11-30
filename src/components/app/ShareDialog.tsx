import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCoords } from "@/lib/geo";
import type { ParkingSpot } from "@/lib/parking-store";

export function shareLink(spot: ParkingSpot) {
  return `https://maps.google.com/?q=${spot.coords.lat.toFixed(6)},${spot.coords.lng.toFixed(6)}`;
}

function shareText(spot: ParkingSpot) {
  const place = [spot.level, spot.sector].filter(Boolean).join(" · ");
  return `🚗 Meu carro está aqui${place ? `: ${place}` : ""}${spot.notes ? ` (${spot.notes})` : ""}.`;
}

export function ShareDialog({
  spot,
  open,
  onOpenChange,
}: {
  spot: ParkingSpot;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [qr, setQr] = useState<string | null>(null);
  const link = shareLink(spot);

  useEffect(() => {
    if (!open) return;
    void QRCode.toDataURL(link, {
      margin: 1,
      width: 480,
      color: { dark: "#1c212b", light: "#ffffff" },
    }).then(setQr);
  }, [open, link]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText(spot)} ${link}`);
      toast.success("Link copiado", {
        description: "Cole numa conversa para enviar aos acompanhantes.",
      });
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  const nativeShare = async () => {
    if (!navigator.share) return copy();
    try {
      await navigator.share({ title: "Onde Parei?", text: shareText(spot), url: link });
    } catch {
      /* cancelled */
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-3xl">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display text-2xl">Compartilhar local</DialogTitle>
          <DialogDescription>
            Quem estiver com você pode escanear o código para abrir o local no mapa.
          </DialogDescription>
        </DialogHeader>
        <div className="mx-auto w-full max-w-64 rounded-2xl border border-border bg-card p-3">
          {qr ? (
            <img
              src={qr}
              alt="QR Code com o local do carro"
              className="aspect-square w-full rounded-lg"
            />
          ) : (
            <div className="aspect-square w-full animate-pulse rounded-lg bg-surface" />
          )}
        </div>
        <p className="break-all rounded-xl bg-surface px-3 py-2 text-center font-mono text-xs text-muted-foreground">
          {formatCoords(spot.coords)}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="touch" onClick={copy}>
            <Copy /> Copiar link
          </Button>
          <Button variant="hero" size="touch" onClick={nativeShare}>
            <Share2 /> Enviar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
