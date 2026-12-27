import React, { useState } from "react";
import { AlertCircle, ArrowRight, ChevronLeft, Eye, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { ALLOWED_DOC_ACCEPT } from "@/lib/secureUpload";
import { getVerificationRequirements } from "@/lib/verification-documents";
import type { OnboardingUploadedDoc } from "@/services/api/onboarding.service";

export const FormField = ({
  label,
  children,
  error,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) => (
  <div className="space-y-1.5">
    <label className="block text-sm font-medium text-[#0C1A21]">{label}</label>
    {children}
    {error && (
      <p className="flex items-center gap-1 text-xs text-red-600">
        <AlertCircle size={14} strokeWidth={1.5} className="text-current" />
        {error}
      </p>
    )}
  </div>
);

export interface OnboardingNavProps {
  step: number;
  isLastStep: boolean;
  isSaving: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
}

export const NavButtons = ({
  step,
  isLastStep,
  isSaving,
  onPrev,
  onNext,
  onFinish,
}: OnboardingNavProps) => (
  <div className="flex gap-3 border-t border-border pt-4">
    {step > 1 && (
      <Button type="button" variant="outline" onClick={onPrev} className="h-10 flex-1">
        <ChevronLeft className="mr-1.5" size={16} strokeWidth={1.5} /> Back
      </Button>
    )}
    {isLastStep ? (
      <Button type="button" onClick={onFinish} disabled={isSaving} className="h-10 flex-[2]">
        {isSaving ? <AppSpinner /> : "Complete setup"}
      </Button>
    ) : (
      <Button type="button" onClick={onNext} className={`h-10 ${step > 1 ? "flex-[2]" : "w-full"}`}>
        Continue <ArrowRight className="ml-1.5" size={16} strokeWidth={1.5} />
      </Button>
    )}
  </div>
);

export const VerificationDocumentUploads = ({
  userRole,
  verificationDocuments,
  uploadingFields = {},
  errors,
  onUpload,
}: {
  userRole: string;
  verificationDocuments: Record<string, OnboardingUploadedDoc>;
  uploadingFields?: Record<string, boolean>;
  errors: Record<string, string>;
  onUpload: (field: string, file: File | null) => void;
}) => {
  const documentRequirements = getVerificationRequirements(userRole);
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  if (!documentRequirements.length) return null;

  const handleTogglePreview = async (key: string, doc: OnboardingUploadedDoc) => {
    setPreviewError(null);
    if (previewKey === key) {
      setPreviewKey(null);
      setPreviewUrl(null);
      setPreviewMime(null);
      return;
    }

    if (doc.storagePath) {
      const { data, error } = await supabase.storage
        .from(doc.bucket || "verification-documents")
        .createSignedUrl(doc.storagePath, 60);
      if (error || !data?.signedUrl) {
        setPreviewError("Could not load preview. Please try again.");
        return;
      }
      setPreviewKey(key);
      setPreviewUrl(data.signedUrl);
      setPreviewMime(doc.mimeType);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-[#B7CCD3] bg-[#DDECEF]/45 p-4">
      <div>
        <h4 className="text-sm font-medium text-[#0C1A21]">Verification documents</h4>
        <p className="mt-0.5 text-sm text-[#465A63]">
          Upload PDF, JPG, PNG, or WebP files (max 5 MB). Files are signature-checked and stored in private encrypted object storage.
        </p>
      </div>
      <div className="space-y-3">
        {documentRequirements.map((doc) => {
          const uploaded = verificationDocuments[doc.key];
          const isUploading = Boolean(uploadingFields[doc.key]);
          const isPreviewing = previewKey === doc.key && Boolean(previewUrl);
          return (
            <div key={doc.key} className="space-y-1.5">
              <label className="block text-sm font-medium text-[#0C1A21]">
                {doc.label}
                {doc.required ? " *" : ""}
              </label>
              <input
                type="file"
                accept={ALLOWED_DOC_ACCEPT}
                disabled={isUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (previewKey === doc.key) {
                    setPreviewKey(null);
                    setPreviewUrl(null);
                  }
                  onUpload(doc.key, file);
                  e.target.value = "";
                }}
                className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-[#0C1A21] disabled:opacity-60 file:mr-3 file:rounded-md file:border file:border-[#B7CCD3] file:bg-[#DDECEF] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#0C1A21] ${
                  errors[doc.key] ? "border-red-500" : "border-[#6F8A94]"
                }`}
              />
              <p className="text-sm text-[#465A63]">{doc.description}</p>
              {isUploading && (
                <p className="flex items-center gap-2 text-sm font-medium text-[#0B5F73]">
                  <AppSpinner /> Checking &amp; uploading securely...
                </p>
              )}
              {!isUploading && uploaded?.name && (
                <div className="space-y-2 rounded-lg border border-[#B7CCD3] bg-white px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="min-w-0 truncate font-medium text-[#0B5F73]">
                      Saved: {uploaded.name}
                    </span>
                    <div className="flex shrink-0 items-center gap-2.5">
                      {uploaded.storagePath && (
                        <button
                          type="button"
                          onClick={() => void handleTogglePreview(doc.key, uploaded)}
                          className="inline-flex items-center gap-1 font-medium text-[#0C1A21] hover:text-[#0B5F73]"
                        >
                          <Eye size={13} strokeWidth={1.6} />
                          {isPreviewing ? "Hide preview" : "Preview"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (previewKey === doc.key) {
                            setPreviewKey(null);
                            setPreviewUrl(null);
                          }
                          onUpload(doc.key, null);
                        }}
                        className="inline-flex items-center gap-1 text-[#465A63] hover:text-red-700"
                      >
                        <Trash2 size={13} strokeWidth={1.6} />
                        Remove
                      </button>
                    </div>
                  </div>
                  {isPreviewing && previewUrl && (
                    previewMime?.startsWith("image/") ? (
                      <img
                        src={previewUrl}
                        alt={doc.label}
                        className="max-h-56 w-auto rounded-md border border-[#B7CCD3] object-contain"
                      />
                    ) : (
                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex text-xs font-medium text-[#0B5F73] hover:underline"
                      >
                        Open PDF preview in new tab
                      </a>
                    )
                  )}
                </div>
              )}
              {previewError && (
                <p className="text-xs text-red-700">{previewError}</p>
              )}
              {errors[doc.key] && (
                <p className="flex items-center gap-1 text-sm text-red-700">
                  <AlertCircle size={14} strokeWidth={1.5} className="text-current" />
                  {errors[doc.key]}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
