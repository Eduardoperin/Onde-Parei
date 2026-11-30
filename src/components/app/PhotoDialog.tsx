import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ParkingSpot } from "@/lib/parking-store";
import { SpotPhoto } from "./SpotPhoto";

export function PhotoDialog({
  spot,
  open,
  onOpenChange,
}: {
  spot: ParkingSpot;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-3 overflow-hidden rounded-3xl p-0">
        <SpotPhoto src={spot.photo} alt="Foto do local da vaga" className="aspect-[3/4] w-full" />
        <DialogHeader className="px-5 pb-5 text-left">
          <DialogTitle className="font-display text-2xl">
            {[spot.level, spot.sector].filter(Boolean).join(" · ") || "Foto da vaga"}
          </DialogTitle>
          <DialogDescription>
            {spot.notes || "Use a foto para confirmar o andar e o pilar."}
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
