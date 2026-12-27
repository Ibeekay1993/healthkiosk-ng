import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SessionTimeoutDialogProps {
  remainingSeconds: number | null;
  onContinue: () => void;
  onSignOut: () => void;
}

export function SessionTimeoutDialog({
  remainingSeconds,
  onContinue,
  onSignOut,
}: SessionTimeoutDialogProps) {
  const open = remainingSeconds !== null && remainingSeconds > 0;
  const safeSeconds = Math.max(0, remainingSeconds ?? 0);
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  const formatted = `${mins}:${String(secs).padStart(2, "0")}`;

  return (
    <Dialog open={open}>
      <DialogContent
        className="sm:max-w-[400px]"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-medium text-[#0C1A21]">
            <Clock className="h-4 w-4 text-[#465A63]" strokeWidth={1.5} />
            Session expiring soon
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-slate-600">
            For patient data protection, you will be signed out automatically in{" "}
            <span className="font-mono font-semibold text-slate-900">{formatted}</span> due to inactivity.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 sm:justify-end">
          <Button type="button" variant="outline" onClick={onSignOut}>
            Sign Out Now
          </Button>
          <Button
            type="button"
            onClick={onContinue}
            className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
          >
            Continue session
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
