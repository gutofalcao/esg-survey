import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Props {
  /** Nome do registro, usado no rótulo do botão e no título da confirmação. */
  name: string;
  description?: string;
  confirmLabel?: string;
  title?: string;
  className?: string;
  children?: React.ReactNode;
  onConfirm: () => Promise<unknown> | unknown;
}

export default function ConfirmDelete({ name, description, confirmLabel = "Cancelar registro", title, className, children, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={title ?? `Cancelar ${name}`} title={title ?? "Cancelar"}
          className={cn("h-8 w-8 text-destructive", className)}>
          {children ?? <Trash2 className="h-4 w-4" />}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title ?? "Cancelar este registro?"}</AlertDialogTitle>
          <AlertDialogDescription>
            <strong className="text-foreground">{name}</strong>
            {" — "}{description ?? "deixa de contar nos totais e relatórios. O registro continua guardado na trilha de auditoria."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Voltar</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
