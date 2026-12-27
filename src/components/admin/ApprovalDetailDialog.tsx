import React, { useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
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
  const [previewDoc, setPreviewDoc] = useState<{ key: string; url: string; mimeType?: string } | null>(null);
  const [docError, setDocError] = useState<string | null>(null);

  if (!item) return null;

  const docsComplete = hasRequiredVerificationDocuments(item.role, item.verification_documents);
  const requirements = getVerificationRequirements(item.role);

  const handleInspectDocument = async (
    key: string,
    uploaded: { storagePath?: string; bucket?: string; dataUrl?: string; mimeType?: string },
  ) => {
    setDocError(null);
    if (previewDoc?.key === key) {
      setPreviewDoc(null);
      return;
    }

    if (uploaded.storagePath) {
      setOpeningKey(key);
      try {
        const { data, error } = await supabase.storage
          .from(uploaded.bucket || 'verification-documents')
          .createSignedUrl(uploaded.storagePath, 60);
        if (error || !data?.signedUrl) {
          setDocError('Could not generate a secure preview link for this document.');
          return;
        }
        setPreviewDoc({ key, url: data.signedUrl, mimeType: uploaded.mimeType });
      } finally {
        setOpeningKey(null);
      }
      return;
    }

    if (uploaded.dataUrl) {
      setPreviewDoc({ key, url: uploaded.dataUrl, mimeType: uploaded.mimeType });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-4xl overflow-y-auto overflow-x-hidden rounded-xl border border-border p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">Application record</DialogTitle>
          <DialogDescription className="break-words">
            {item.full_name} · {item.role}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-5 text-sm md:grid-cols-[0.95fr_1.15fr]">
          <div className="min-w-0 space-y-4">
            <div className="divide-y divide-border rounded-lg border border-border bg-white">
              <div className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
                <span className="text-muted-foreground">Email</span>
                <span className="col-span-2 min-w-0 break-all font-medium text-foreground">{item.email}</span>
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

            {item.partner_data ? (
              <div className="divide-y divide-border rounded-lg border border-border bg-white">
                {Object.entries(item.partner_data)
                  .filter(([k]) => !HIDDEN_PARTNER_KEYS.has(k))
                  .map(([key, val]) => (
                    <div key={key} className="grid grid-cols-3 gap-2 px-3.5 py-2.5">
                      <span className="capitalize text-muted-foreground">{key.replace(/_/g, ' ')}</span>
                      <span className="col-span-2 min-w-0 break-words font-medium text-foreground">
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

          <div className="min-w-0 space-y-2.5 rounded-lg border border-border bg-muted/20 p-4">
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
                const isPreviewOpen = previewDoc?.key === doc.key;
                return (
                  <div
                    key={doc.key}
                    className="space-y-2 rounded-lg border border-border bg-white px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-3">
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
                          {openingKey === doc.key ? 'Loading...' : isPreviewOpen ? 'Hide preview' : 'Preview'}
                        </button>
                      ) : (
                        <StatusBadge tone="danger" label="Missing" />
                      )}
                    </div>
                    {isPreviewOpen && previewDoc && (
                      <div className="space-y-1.5 border-t border-border pt-2">
                        {previewDoc.mimeType?.startsWith('image/') ? (
                          <img
                            src={previewDoc.url}
                            alt={doc.label}
                            className="max-h-96 w-full rounded-md border border-border bg-[#F4F8F9] object-contain"
                          />
                        ) : null}
                        <a
                          href={previewDoc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          Open full file in new tab
                          <ExternalLink size={12} strokeWidth={1.6} />
                        </a>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {item.role === 'Doctor' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#B7CCD3] bg-white px-3 py-2 text-xs text-[#263840]">
                <span className="break-words">
                  Cross-check folio number{' '}
                  <strong className="font-mono text-[#0C1A21]">
                    {String(item.partner_data?.license_number || 'not entered')}
                  </strong>{' '}
                  free on the MDCN portal:
                </span>
                <a
                  href="https://portal.mdcn.gov.ng"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#0B5F73] hover:underline"
                >
                  portal.mdcn.gov.ng
                  <ExternalLink size={12} strokeWidth={1.6} />
                </a>
              </div>
            )}
            {docError && (
              <p className="text-xs text-red-700">{docError}</p>
            )}
          </div>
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
