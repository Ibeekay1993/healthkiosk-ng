import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { AppSpinner } from '@/components/ui/AppSpinner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import {
  getVerificationRequirements,
  hasRequiredVerificationDocuments,
} from '@/lib/verification-documents';
import type { PartnerApplication } from '@/services/api/admin.service';

interface ApprovalDetailDialogProps {
  item: PartnerApplication | null;
  open: boolean;
  documentsAvailable: boolean;
  actionLoadingId: string | null;
  onClose: () => void;
  onApprove: (item: PartnerApplication) => void;
  onOpenReject: () => void;
}

const HIDDEN_PARTNER_KEYS = new Set(['id', 'user_id', 'created_at', 'updated_at', 'verification_documents']);

export const ApprovalDetailDialog: React.FC<ApprovalDetailDialogProps> = ({
  item,
  open,
  documentsAvailable,
  actionLoadingId,
  onClose,
  onApprove,
  onOpenReject,
}) => {
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  if (!item) return null;

  const docsComplete = hasRequiredVerificationDocuments(item.role, item.verification_documents);
  const requirements = getVerificationRequirements(item.role);

  const handleInspectDocument = async (
    key: string,
    uploaded: { storagePath?: string; bucket?: string; dataUrl?: string },
  ) => {
    setDocError(null);
    if (uploaded.storagePath) {
      setOpeningKey(key);
      try {
        const { data, error } = await supabase.storage
          .from(uploaded.bucket || 'verification-documents')
          .createSignedUrl(uploaded.storagePath, 60);
        if (error || !data?.signedUrl) {
          setDocError('Could not generate a secure download link for this document.');
          return;
        }
        window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
      } finally {
        setOpeningKey(null);
      }
      return;
    }

    if (uploaded.dataUrl) {
      window.open(uploaded.dataUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[82vh] max-w-lg overflow-y-auto rounded-xl border border-border">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Application record</DialogTitle>
          <DialogDescription>
            {item.full_name} · {item.role}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="divide-y divide-border rounded-lg border border-border">
            <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
              <span className="text-muted-foreground">Email</span>
              <span className="col-span-2 truncate font-medium text-foreground">{item.email}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
              <span className="text-muted-foreground">Role</span>
              <span className="col-span-2 font-medium text-foreground">{item.role}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
              <span className="text-muted-foreground">Status</span>
              <span className="col-span-2 font-medium capitalize text-foreground">{item.status}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
              <span className="text-muted-foreground">Submitted</span>
              <span className="col-span-2 font-mono text-xs text-foreground">
                {new Date(item.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-foreground">Verification documents</span>
              <StatusBadge
                tone={!documentsAvailable ? 'neutral' : docsComplete ? 'active' : 'danger'}
                label={!documentsAvailable ? 'Sync pending' : docsComplete ? 'Complete' : 'Incomplete'}
              />
            </div>

            <div className="space-y-2">
              {requirements.map((doc) => {
                const uploaded = item.verification_documents?.[doc.key];
                return (
                  <div
                    key={doc.key}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-white px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-foreground">{doc.label}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{doc.description}</p>
                    </div>
                    {!documentsAvailable ? (
                      <StatusBadge tone="neutral" label="Pending" />
                    ) : uploaded?.storagePath || uploaded?.dataUrl ? (
                      <button
                        type="button"
                        onClick={() => void handleInspectDocument(doc.key, uploaded)}
                        disabled={openingKey === doc.key}
                        className="text-xs font-medium text-primary hover:underline whitespace-nowrap disabled:opacity-60"
                      >
                        {openingKey === doc.key ? 'Opening...' : 'Inspect file'}
                      </button>
                    ) : (
                      <StatusBadge tone="danger" label="Missing" />
                    )}
                  </div>
                );
              })}
            </div>
            {docError && (
              <p className="text-xs text-red-700">{docError}</p>
            )}
          </div>

          {item.partner_data ? (
            <div className="divide-y divide-border rounded-lg border border-border">
              {Object.entries(item.partner_data)
                .filter(([k]) => !HIDDEN_PARTNER_KEYS.has(k))
                .map(([key, val]) => (
                  <div key={key} className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
                    <span className="capitalize text-muted-foreground">{key.replace(/_/g, ' ')}</span>
                    <span className="col-span-2 font-medium text-foreground">
                      {typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val ?? 'N/A')}
                    </span>
                  </div>
                ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-xs text-[#263840]">
              No partner-specific metadata found for this account yet.
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button
            size="sm"
            onClick={() => onApprove(item)}
            disabled={actionLoadingId === item.id || (documentsAvailable && !docsComplete)}
          >
            {actionLoadingId === item.id ? (
              <AppSpinner className="mr-1.5" />
            ) : (
              <Check size={14} className="mr-1.5" />
            )}
            Approve partner
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={onOpenReject}
            disabled={actionLoadingId === item.id}
          >
            <X size={14} className="mr-1.5" />
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
