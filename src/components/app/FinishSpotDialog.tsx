import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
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
import { buttonVariants } from "@/components/ui/button";
import { finishActiveSpot, spotDuration } from "@/lib/parking-store";
import { formatDuration } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function FinishSpotDialog({
  trigger,
  onFinished,
}: {
  trigger: ReactNode;
  onFinished?: () => void;
}) {
  const confirm = () => {
    const done = finishActiveSpot();
    if (done) {
      toast.success("Vaga concluída", {
        description: `Tempo de permanência: ${formatDuration(spotDuration(done))}. Registro salvo no histórico.`,
      });
      onFinished?.();
    }
  };

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md rounded-3xl">
        <AlertDialogHeader className="text-left">
          <span className="mb-2 flex size-12 items-center justify-center rounded-2xl bg-success/15 text-success">
            <CheckCircle2 className="size-6" />
          </span>
          <AlertDialogTitle className="font-display text-2xl">Chegou ao carro?</AlertDialogTitle>
          <AlertDialogDescription>
            A vaga será marcada como concluída e enviada para o histórico. A tela principal fica
            livre para o próximo registro.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel
            className={cn(buttonVariants({ variant: "outline", size: "touch" }), "mt-0")}
          >
            Ainda não
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={confirm}
            className={buttonVariants({ variant: "success", size: "touch" })}
          >
            Sim, finalizar vaga
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
