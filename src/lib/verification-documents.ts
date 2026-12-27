export type VerificationDocumentRequirement = {
  key: string;
  label: string;
  description: string;
  required: boolean;
};

export const VERIFICATION_DOCUMENT_REQUIREMENTS: Record<string, VerificationDocumentRequirement[]> = {
  Doctor: [
    {
      key: 'medical_license_document',
      label: 'Medical License',
      description: 'Upload a clear copy of your professional medical license or certificate.',
      required: true,
    },
    {
      key: 'government_id_document',
      label: 'Government ID',
      description: 'Upload a valid government-issued ID.',
      required: true,
    },
  ],
  'Pharmacy Partner': [
    {
      key: 'pcn_license_document',
      label: 'PCN License',
      description: 'Upload the pharmacy license issued by the PCN or equivalent body.',
      required: true,
    },
    {
      key: 'business_registration_document',
      label: 'Business Registration',
      description: 'Upload CAC or business registration proof for the pharmacy.',
      required: true,
    },
  ],
  'Laboratory Partner': [
    {
      key: 'lab_license_document',
      label: 'Lab License',
      description: 'Upload your laboratory registration or operating license.',
      required: true,
    },
    {
      key: 'business_registration_document',
      label: 'Business Registration',
      description: 'Upload CAC or business registration proof for the lab.',
      required: true,
    },
  ],
  'Health Kiosk Partner': [
    {
      key: 'site_permit_document',
      label: 'Site Permit',
      description: 'Upload the kiosk site permit or tenancy approval document.',
      required: true,
    },
    {
      key: 'owner_id_document',
      label: 'Owner ID',
      description: 'Upload a valid ID for the kiosk owner or operator.',
      required: true,
    },
  ],
  'Delivery Rider': [
    {
      key: 'drivers_license_document',
      label: 'Driver License',
      description: 'Upload a valid driver license or rider permit.',
      required: true,
    },
    {
      key: 'vehicle_document',
      label: 'Vehicle Document',
      description: 'Upload vehicle registration or proof of ownership.',
      required: true,
    },
    {
      key: 'guarantor_id_document',
      label: 'Guarantor ID',
      description: 'Upload your guarantor identification document.',
      required: true,
    },
  ],
};

export const getVerificationRequirements = (role: string | null | undefined) =>
  VERIFICATION_DOCUMENT_REQUIREMENTS[role || ''] || [];

export const hasRequiredVerificationDocuments = (
  role: string | null | undefined,
  documents: Record<string, unknown> | null | undefined,
) => {
  const requirements = getVerificationRequirements(role);
  if (requirements.length === 0) return true;

  return requirements.every((requirement) => {
    if (!requirement.required) return true;
    const value = documents?.[requirement.key];
    return Boolean(value);
  });
};
