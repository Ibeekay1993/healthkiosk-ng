import React from "react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { DateOfBirthField } from "@/components/ui/DateOfBirthField";
import { HospitalAffiliationField } from "@/components/hospital/HospitalAffiliationField";
import { StreetAddressField, type GeocodeResult } from "@/components/location/StreetAddressField";
import { DOCTOR_SPECIALTIES } from "@/constants";
import { NIGERIAN_BANKS } from "@/lib/nigerianBanks";
import type {
  OnboardingFormState,
  OnboardingUploadedDoc,
} from "@/services/api/onboarding.service";
import {
  Building2,
  FileText,
  FlaskConical,
  HeartPulse,
  Shield,
  Stethoscope,
  Truck,
  User,
} from "lucide-react";
import {
  BLOOD_GROUPS,
  GENDER_OPTIONS,
  GENOTYPES,
  KIOSK_SITE_TYPES,
  NIGERIAN_STATES,
  VEHICLE_TYPES,
  fieldClass,
} from "@/features/onboarding/onboardingConstants";
import {
  FormField,
  NavButtons,
  VerificationDocumentUploads,
  type OnboardingNavProps,
} from "@/features/onboarding/OnboardingShared";

interface OnboardingRoleStepsProps {
  userRole: string;
  userId?: string;
  step: number;
  formData: OnboardingFormState;
  currentLgas: string[];
  errors: Record<string, string>;
  verificationDocuments: Record<string, OnboardingUploadedDoc>;
  uploadingFields?: Record<string, boolean>;
  navProps: OnboardingNavProps;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  onSelectChange: (name: string, value: string) => void;
  onPatchFields: (patch: Partial<OnboardingFormState>) => void;
  onUpload: (field: string, file: File | null) => void;
}

export function OnboardingRoleSteps({
  userRole,
  userId,
  step,
  formData,
  currentLgas,
  errors,
  verificationDocuments,
  uploadingFields = {},
  navProps,
  onChange,
  onSelectChange,
  onPatchFields,
  onUpload,
}: OnboardingRoleStepsProps) {
  const [editingIdentity, setEditingIdentity] = React.useState(false);

  if (step === 1) {
    const hasPrefilledName = Boolean(formData.first_name?.trim() && formData.last_name?.trim());
    const hasPrefilledPhone = Boolean(formData.phone?.trim());
    const showNameInputs = editingIdentity || !hasPrefilledName || Boolean(errors.first_name || errors.last_name);
    const showPhoneInput = editingIdentity || !hasPrefilledPhone || Boolean(errors.phone);

    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <User size={16} strokeWidth={1.5} className="text-[#465A63]" /> Identity &amp; location
        </h2>
        {!editingIdentity && (hasPrefilledName || hasPrefilledPhone) && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3.5 py-2.5 text-sm">
            <div className="min-w-0 truncate text-[#0C1A21]">
              <span className="font-medium">
                {[formData.first_name, formData.last_name].filter(Boolean).join(" ")}
              </span>
              {hasPrefilledPhone && (
                <span className="text-[#465A63]"> · {formData.phone}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditingIdentity(true)}
              className="shrink-0 font-medium text-[#0B5F73] hover:underline"
            >
              Edit
            </button>
          </div>
        )}
        {showNameInputs && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="First name" error={errors.first_name}>
              <input name="first_name" value={formData.first_name || ""} onChange={onChange} className={fieldClass(!!errors.first_name)} />
            </FormField>
            <FormField label="Last name" error={errors.last_name}>
              <input name="last_name" value={formData.last_name || ""} onChange={onChange} className={fieldClass(!!errors.last_name)} />
            </FormField>
          </div>
        )}
        {showPhoneInput && (
          <FormField label="Phone number" error={errors.phone}>
            <input name="phone" placeholder="08012345678" value={formData.phone || ""} onChange={onChange} className={fieldClass(!!errors.phone)} />
          </FormField>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="State" error={errors.state}>
            <CustomSelect options={NIGERIAN_STATES.map((s) => ({ value: s, label: s }))} value={formData.state || ""} onChange={(val) => onSelectChange("state", val)} error={!!errors.state} />
          </FormField>
          <FormField label="Local Government Area (LGA)" error={errors.lga}>
            <CustomSelect options={currentLgas.map((l) => ({ value: l, label: l }))} value={formData.lga || ""} onChange={(val) => onSelectChange("lga", val)} error={!!errors.lga} />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.5fr_1fr]">
          <FormField label="Date of birth" error={errors.date_of_birth}>
            <DateOfBirthField
              value={formData.date_of_birth || ""}
              onChange={(val) => onSelectChange("date_of_birth", val)}
              error={!!errors.date_of_birth}
            />
          </FormField>
          <FormField label="Gender" error={errors.gender}>
            <CustomSelect
              options={GENDER_OPTIONS}
              value={formData.gender || ""}
              onChange={(val) => onSelectChange("gender", val)}
              placeholder="Select gender"
              error={!!errors.gender}
            />
          </FormField>
        </div>
        <StreetAddressField
          address={formData.address || ""}
          landmark={formData.landmark || ""}
          latitude={formData.latitude}
          longitude={formData.longitude}
          stateHint={formData.state}
          lgaHint={formData.lga}
          hasError={!!errors.address}
          onAddressChange={(val) => onPatchFields({ address: val })}
          onLandmarkChange={(val) => onPatchFields({ landmark: val })}
          onCoordinatesChange={(coords) => onPatchFields(coords)}
          onLocationResolved={(res: GeocodeResult) => {
            if (!formData.state && res.state) {
              const matched = NIGERIAN_STATES.find(
                (s) => s.toLowerCase() === res.state.toLowerCase(),
              );
              if (matched) onPatchFields({ state: matched });
            }
          }}
        />
        {errors.address && (
          <p className="text-xs text-red-600">{errors.address}</p>
        )}
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Patient" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <HeartPulse size={16} strokeWidth={1.5} className="text-[#465A63]" /> Health baseline
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Blood group" error={errors.blood_group}>
            <CustomSelect options={BLOOD_GROUPS.map((b) => ({ value: b, label: b }))} value={formData.blood_group || ""} onChange={(val) => onSelectChange("blood_group", val)} error={!!errors.blood_group} />
          </FormField>
          <FormField label="Genotype" error={errors.genotype}>
            <CustomSelect options={GENOTYPES.map((g) => ({ value: g, label: g }))} value={formData.genotype || ""} onChange={(val) => onSelectChange("genotype", val)} error={!!errors.genotype} />
          </FormField>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Height (cm)">
            <input type="number" name="height_cm" placeholder="170" value={formData.height_cm || ""} onChange={onChange} className={fieldClass(false)} />
          </FormField>
          <FormField label="Weight (kg)">
            <input type="number" name="weight_kg" placeholder="70" value={formData.weight_kg || ""} onChange={onChange} className={fieldClass(false)} />
          </FormField>
        </div>
        <FormField label="Known allergies">
          <textarea name="allergies" placeholder="e.g. Penicillin (or None)" value={formData.allergies || ""} onChange={onChange} className={`${fieldClass(false)} min-h-[80px] py-2`} />
        </FormField>
        <FormField label="Chronic conditions">
          <textarea name="chronic_conditions" placeholder="e.g. Hypertension (or None)" value={formData.chronic_conditions || ""} onChange={onChange} className={`${fieldClass(false)} min-h-[80px] py-2`} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Patient" && step === 3) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Shield size={16} strokeWidth={1.5} className="text-[#465A63]" /> Emergency contact
        </h2>
        <FormField label="Contact name">
          <input name="emergency_contact_name" placeholder="Full name" value={formData.emergency_contact_name || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <FormField label="Contact phone">
          <input name="emergency_contact_phone" placeholder="08012345678" value={formData.emergency_contact_phone || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Patient" && step === 4) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <FileText size={16} strokeWidth={1.5} className="text-[#465A63]" /> Insurance coverage
        </h2>
        <p className="text-xs text-muted-foreground">Optional — leave blank if paying out-of-pocket.</p>
        <FormField label="Insurance / HMO provider">
          <input name="insurance_provider" placeholder="NHIS or HMO name" value={formData.insurance_provider || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <FormField label="Policy number">
          <input name="insurance_policy_number" placeholder="Policy ID" value={formData.insurance_policy_number || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Doctor" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Stethoscope size={16} strokeWidth={1.5} className="text-[#465A63]" /> Practitioner credentials
        </h2>
        <FormField label="Specialization" error={errors.specialization}>
          <CustomSelect options={DOCTOR_SPECIALTIES.map((s) => ({ value: s, label: s === "General Physician" ? "General Doctor" : s }))} value={formData.specialization || ""} onChange={(val) => onSelectChange("specialization", val)} error={!!errors.specialization} />
        </FormField>
        <FormField label="MDCN license number" error={errors.medical_license}>
          <input name="medical_license" placeholder="MDCN/XXXX/XXXX" value={formData.medical_license || ""} onChange={onChange} className={fieldClass(!!errors.medical_license)} />
        </FormField>
        <FormField label="Years of experience">
          <input type="number" name="years_experience" placeholder="5" value={formData.years_experience || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <FormField label="Hospital affiliation (optional)">
          <HospitalAffiliationField
            value={formData.hospital_affiliation || ""}
            stateHint={formData.state}
            lgaHint={formData.lga}
            addressHint={formData.address}
            userId={userId}
            onChange={(val) => onPatchFields({ hospital_affiliation: val })}
          />
        </FormField>
        <div className="space-y-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3.5">
          <div>
            <p className="text-sm font-medium text-[#0C1A21]">Payout bank details (optional)</p>
            <p className="text-xs text-[#465A63]">
              Add now for faster payouts, or fill this in later under Profile or Wallet.
            </p>
          </div>
          <FormField label="Bank name">
            <CustomSelect
              options={NIGERIAN_BANKS.map((bank) => ({ value: bank, label: bank }))}
              value={formData.bank_name || ""}
              onChange={(val) => onSelectChange("bank_name", val)}
              placeholder="Select bank"
            />
          </FormField>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField label="Account number (10 digits)">
              <input
                name="bank_account_number"
                inputMode="numeric"
                maxLength={10}
                placeholder="0123456789"
                value={formData.bank_account_number || ""}
                onChange={(e) =>
                  onPatchFields({
                    bank_account_number: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className={fieldClass(false)}
              />
            </FormField>
            <FormField label="Account name">
              <input
                name="bank_account_name"
                placeholder="Name on bank account"
                value={formData.bank_account_name || ""}
                onChange={onChange}
                className={fieldClass(false)}
              />
            </FormField>
          </div>
        </div>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Pharmacy Partner" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Building2 size={16} strokeWidth={1.5} className="text-[#465A63]" /> Pharmacy facility
        </h2>
        <FormField label="Pharmacy name" error={errors.business_name}>
          <input name="business_name" placeholder="Pharmacy name" value={formData.business_name || ""} onChange={onChange} className={fieldClass(!!errors.business_name)} />
        </FormField>
        <FormField label="PCN license number">
          <input name="pcn_license" placeholder="PCN/XXXX/XXXX" value={formData.pcn_license || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <FormField label="Operating hours">
          <input name="operating_hours" placeholder="e.g. 8:00 AM - 9:00 PM" value={formData.operating_hours || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Laboratory Partner" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <FlaskConical size={16} strokeWidth={1.5} className="text-[#465A63]" /> Laboratory facility
        </h2>
        <FormField label="Laboratory name" error={errors.business_name}>
          <input name="business_name" placeholder="Laboratory name" value={formData.business_name || ""} onChange={onChange} className={fieldClass(!!errors.business_name)} />
        </FormField>
        <FormField label="Lab registration number">
          <input name="lab_license" placeholder="MLSCN registration number" value={formData.lab_license || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <FormField label="Diagnostic services">
          <textarea name="services_offered" placeholder="Hematology, microbiology, imaging..." value={formData.services_offered || ""} onChange={onChange} className={`${fieldClass(false)} min-h-[80px] py-2`} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Health Kiosk Partner" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Building2 size={16} strokeWidth={1.5} className="text-[#465A63]" /> Kiosk station
        </h2>
        <FormField label="Station / business name" error={errors.business_name}>
          <input name="business_name" placeholder="Station name" value={formData.business_name || ""} onChange={onChange} className={fieldClass(!!errors.business_name)} />
        </FormField>
        <FormField label="Site category">
          <CustomSelect
            options={KIOSK_SITE_TYPES}
            value={formData.site_type || ""}
            onChange={(val) => onSelectChange("site_type", val)}
            placeholder="Select type"
          />
        </FormField>
        <FormField label="Number of terminals">
          <input type="number" name="num_kiosks" placeholder="1" value={formData.num_kiosks || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (
    (userRole === "Doctor" ||
      userRole === "Pharmacy Partner" ||
      userRole === "Laboratory Partner" ||
      userRole === "Health Kiosk Partner") &&
    step === 3
  ) {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-medium text-foreground">Credential verification</h2>
        <VerificationDocumentUploads
          userRole={userRole}
          verificationDocuments={verificationDocuments}
          uploadingFields={uploadingFields}
          errors={errors}
          onUpload={onUpload}
        />
        <NavButtons {...navProps} />
      </div>
    );
  }

  if (userRole === "Delivery Rider" && step === 2) {
    return (
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
          <Truck size={16} strokeWidth={1.5} className="text-[#465A63]" /> Rider credentials
        </h2>
        <FormField label="Vehicle type" error={errors.vehicle_type}>
          <CustomSelect options={VEHICLE_TYPES.map((v) => ({ value: v, label: v }))} value={formData.vehicle_type || ""} onChange={(val) => onSelectChange("vehicle_type", val)} error={!!errors.vehicle_type} />
        </FormField>
        <FormField label="Registration plate">
          <input name="license_plate" placeholder="e.g. LAG-123-XY" value={formData.license_plate || ""} onChange={onChange} className={fieldClass(false)} />
        </FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Guarantor name">
            <input name="guarantor_name" placeholder="Full name" value={formData.guarantor_name || ""} onChange={onChange} className={fieldClass(false)} />
          </FormField>
          <FormField label="Guarantor phone">
            <input name="guarantor_phone" placeholder="08012345678" value={formData.guarantor_phone || ""} onChange={onChange} className={fieldClass(false)} />
          </FormField>
        </div>
        <VerificationDocumentUploads
          userRole={userRole}
          verificationDocuments={verificationDocuments}
          uploadingFields={uploadingFields}
          errors={errors}
          onUpload={onUpload}
        />
        <NavButtons {...navProps} />
      </div>
    );
  }

  return null;
}
