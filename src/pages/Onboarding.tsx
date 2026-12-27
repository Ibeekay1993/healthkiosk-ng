import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageLoader } from "@/components/ui/AppSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { validateAndSanitizeDocument } from "@/lib/secureUpload";
import { getVerificationRequirements } from "@/lib/verification-documents";
import { getDashboardPathForRole, normalizeRole } from "@/lib/roles";
import {
  OnboardingService,
  type OnboardingFormState,
  type OnboardingUploadedDoc,
} from "@/services/api/onboarding.service";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { LGAS_BY_STATE } from "@/features/onboarding/onboardingConstants";
import { OnboardingRoleSteps } from "@/features/onboarding/OnboardingRoleSteps";
import { OnboardingCompleteCard } from "@/features/onboarding/OnboardingCompleteCard";

function getTotalSteps(role: string): number {
  switch (role) {
    case "Patient":
      return 4;
    case "Doctor":
    case "Pharmacy Partner":
    case "Laboratory Partner":
    case "Health Kiosk Partner":
      return 3;
    case "Delivery Rider":
      return 2;
    default:
      return 1;
  }
}

const Onboarding: React.FC = () => {
  const { user, profile, userRole, loading, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [formData, setFormData] = useState<OnboardingFormState>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [verificationDocuments, setVerificationDocuments] = useState<
    Record<string, OnboardingUploadedDoc>
  >({});
  const [uploadingFields, setUploadingFields] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (userRole === "Admin" && user) {
      const fixAdminOnboarding = async () => {
        await OnboardingService.markAdminOnboarded(user.id);
        await refreshProfile();
        navigate("/dashboards/admin", { replace: true });
      };
      void fixAdminOnboarding();
      return;
    }

    if (!loading && profile?.onboarding_completed && !isComplete) {
      navigate(getDashboardPathForRole(userRole), { replace: true });
    }
  }, [userRole, user, loading, profile?.onboarding_completed, isComplete, navigate, refreshProfile]);

  useEffect(() => {
    const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
    const metaFirst = typeof meta.first_name === "string" ? meta.first_name.trim() : "";
    const metaLast = typeof meta.last_name === "string" ? meta.last_name.trim() : "";
    const metaPhone = typeof meta.phone === "string" ? meta.phone.trim() : "";

    if (profile || user) {
      setFormData((prev) => ({
        ...prev,
        first_name: prev.first_name || profile?.full_name?.split(" ")[0] || metaFirst || "",
        last_name:
          prev.last_name ||
          profile?.full_name?.split(" ").slice(1).join(" ") ||
          metaLast ||
          "",
        phone: prev.phone || profile?.phone || metaPhone || "",
        address: prev.address || profile?.address || "",
        state: prev.state || profile?.state || "",
        lga: prev.lga || profile?.lga || "",
        date_of_birth: prev.date_of_birth || profile?.date_of_birth || "",
        gender: prev.gender || profile?.gender || "",
      }));
    }
  }, [profile, user]);

  const currentLgas = useMemo(
    () => (formData.state ? LGAS_BY_STATE[formData.state] || [] : []),
    [formData.state],
  );

  const getRequiredFieldsForStep = (currentStep: number): (keyof OnboardingFormState)[] => {
    if (currentStep === 1) {
      return ["first_name", "last_name", "phone", "state", "lga", "date_of_birth", "gender", "address"];
    }
    if (!userRole || currentStep !== 2) return [];
    switch (userRole) {
      case "Patient":
        return ["blood_group", "genotype"];
      case "Doctor":
        return ["specialization", "medical_license"];
      case "Pharmacy Partner":
      case "Laboratory Partner":
      case "Health Kiosk Partner":
        return ["business_name"];
      case "Delivery Rider":
        return ["vehicle_type"];
      default:
        return [];
    }
  };

  const getRequiredDocumentFieldsForStep = (currentStep: number): string[] => {
    const requirements = getVerificationRequirements(userRole);
    if (!requirements.length) return [];
    if (userRole === "Delivery Rider" && currentStep === 2) {
      return requirements.map((doc) => doc.key);
    }
    if (currentStep === 3) {
      return requirements.map((doc) => doc.key);
    }
    return [];
  };

  const validateStep = (currentStep: number) => {
    const newErrors: Record<string, string> = {};
    getRequiredFieldsForStep(currentStep).forEach((field) => {
      if (!formData[field]) newErrors[field] = "This field is required";
    });
    getRequiredDocumentFieldsForStep(currentStep).forEach((field) => {
      if (!verificationDocuments[field]) newErrors[field] = "Please upload this document";
    });
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "number" ? (value === "" ? undefined : Number(value)) : value,
    }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value, ...(name === "state" ? { lga: "" } : {}) }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handlePatchFields = (patch: Partial<OnboardingFormState>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((k) => errors[k])) {
      setErrors((prev) => {
        const next = { ...prev };
        for (const k of keys) delete next[k];
        return next;
      });
    }
  };

  const handleDocumentUpload = async (field: string, file: File | null) => {
    if (!file) {
      const existing = verificationDocuments[field];
      if (existing?.storagePath && existing?.bucket) {
        await supabase.storage.from(existing.bucket).remove([existing.storagePath]);
      }
      setVerificationDocuments((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "Sign in required",
        description: "Please sign in again before uploading verification documents.",
        variant: "destructive",
      });
      return;
    }

    setUploadingFields((prev) => ({ ...prev, [field]: true }));
    try {
      // 1. Validate extension, magic bytes, embedded active content, size, and re-encode images
      const validated = await validateAndSanitizeDocument(file);

      // 2. Upload strictly to private Object Storage bucket (never store base64 binaries in Postgres)
      const bucket = "verification-documents";
      const storagePath = `${user.id}/${field}-${Date.now()}.${validated.extension}`;
      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(storagePath, validated.sanitizedFile, {
          contentType: validated.mimeType,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(
          uploadError.message?.toLowerCase().includes("bucket")
            ? "Private document storage is not ready yet. Please contact support."
            : uploadError.message || "Could not upload document.",
        );
      }

      // Remove any previously uploaded object for this field so orphan files do not accumulate
      const previous = verificationDocuments[field];
      if (previous?.storagePath && previous?.bucket) {
        await supabase.storage.from(previous.bucket).remove([previous.storagePath]);
      }

      setVerificationDocuments((prev) => ({
        ...prev,
        [field]: {
          name: validated.safeName,
          storagePath,
          bucket,
          mimeType: validated.mimeType,
          size: validated.size,
          sha256: validated.sha256,
        },
      }));
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
    } catch (err: unknown) {
      toast({
        title: "Upload blocked",
        description: err instanceof Error ? err.message : "Could not validate or upload document.",
        variant: "destructive",
      });
    } finally {
      setUploadingFields((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleFinish = async () => {
    if (!validateStep(step) || !user || !userRole) return;
    setIsSaving(true);
    try {
      await OnboardingService.submitProfile({
        userId: user.id,
        userRole: normalizeRole(userRole),
        formData,
        verificationDocuments,
      });
      await refreshProfile();
      setIsComplete(true);
    } catch (error: unknown) {
      toast({
        title: "Onboarding error",
        description: error instanceof Error ? error.message : "Could not save your profile.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading || !userRole || userRole === "Admin" || (profile?.onboarding_completed && !isComplete)) {
    return <PageLoader />;
  }

  const totalSteps = getTotalSteps(userRole);
  const needsVerification = [
    "Doctor",
    "Pharmacy Partner",
    "Laboratory Partner",
    "Health Kiosk Partner",
    "Delivery Rider",
  ].includes(userRole);

  if (isComplete) {
    return (
      <OnboardingCompleteCard
        userRole={userRole}
        needsVerification={needsVerification}
        onOpenWorkspace={() => navigate(getDashboardPathForRole(userRole))}
      />
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-10">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge tone="neutral" label={userRole} />
          <span className="font-mono text-sm font-medium text-[#465A63]">
            Step {step} of {totalSteps}
          </span>
        </div>
        <h1 className="text-2xl font-medium tracking-tight text-[#0C1A21]">Complete account setup</h1>
        <div className="flex gap-1.5 pt-1">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-2 flex-1 rounded-full ${i < step ? "bg-[#0B5F73]" : "bg-[#B7CCD3]"}`}
            />
          ))}
        </div>
      </div>

      <Card className="rounded-xl border border-border bg-card p-6 shadow-xs sm:p-8">
        <OnboardingRoleSteps
          userRole={userRole}
          userId={user?.id}
          step={step}
          formData={formData}
          currentLgas={currentLgas}
          errors={errors}
          verificationDocuments={verificationDocuments}
          uploadingFields={uploadingFields}
          navProps={{
            step,
            isLastStep: step === totalSteps,
            isSaving: isSaving || Object.values(uploadingFields).some(Boolean),
            onPrev: () => setStep((s) => s - 1),
            onNext: () => validateStep(step) && setStep((s) => s + 1),
            onFinish: () => void handleFinish(),
          }}
          onChange={handleChange}
          onSelectChange={handleSelectChange}
          onPatchFields={handlePatchFields}
          onUpload={(field, file) => void handleDocumentUpload(field, file)}
        />
      </Card>
    </div>
  );
};

export default Onboarding;
