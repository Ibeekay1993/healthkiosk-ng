import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';

interface RejectApplicationDialogProps {
  open: boolean;
  applicantName: string;
  reason: string;
  loading: boolean;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
}

export const RejectApplicationDialog: React.FC<RejectApplicationDialogProps> = ({
  open,
  applicantName,
  reason,
  loading,
  onReasonChange,
  onCancel,
  onConfirm,
}) => (
  <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
    <DialogContent className="max-w-md rounded-xl border border-border">
      <DialogHeader>
        <DialogTitle className="text-lg font-medium">Reject application</DialogTitle>
        <DialogDescription>
          Optionally document why {applicantName}&apos;s application is being rejected.
        </DialogDescription>
      </DialogHeader>
      <Textarea
        placeholder="Reason for rejection (optional)"
        value={reason}
        onChange={(e) => onReasonChange(e.target.value)}
        className="min-h-[96px] text-sm"
      />
      <DialogFooter className="gap-2">
        <Button size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" variant="destructive" onClick={onConfirm} disabled={loading}>
          {loading && <Loader2 size={14} className="mr-1.5 animate-spin" />}
          Confirm rejection
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
