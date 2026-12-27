import { supabase } from '@/integrations/supabase/client';
import type { UserRole } from '@/types';

export interface OnboardingUploadedDoc {
  name: string;
  storagePath?: string;
  bucket?: string;
  dataUrl?: string;
  mimeType: string;
  size: number;
  sha256?: string;
}

export interface OnboardingFormState {
  first_name?: string;
  last_name?: string;
  phone?: string;
  address?: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  state?: string;
  lga?: string;
  date_of_birth?: string;
  gender?: string;
  business_name?: string;
  blood_group?: string;
  genotype?: string;
  height_cm?: number;
  weight_kg?: number;
  allergies?: string;
  chronic_conditions?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  insurance_provider?: string;
  insurance_policy_number?: string;
  specialization?: string;
  medical_license?: string;
  years_experience?: number;
  hospital_affiliation?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  pcn_license?: string;
  operating_hours?: string;
  lab_license?: string;
  services_offered?: string;
  site_type?: string;
  num_kiosks?: number;
  vehicle_type?: string;
  license_plate?: string;
  guarantor_name?: string;
  guarantor_phone?: string;
}

const PARTNER_ROLES = new Set<UserRole>([
  'Doctor',
  'Pharmacy Partner',
  'Laboratory Partner',
  'Health Kiosk Partner',
  'Delivery Rider',
]);

export const OnboardingService = {
  async submitProfile(params: {
    userId: string;
    userRole: UserRole;
    formData: OnboardingFormState;
    verificationDocuments: Record<string, OnboardingUploadedDoc>;
  }): Promise<void> {
    const { userId, userRole, formData, verificationDocuments } = params;
    const fullName = `${formData.first_name || ''} ${formData.last_name || ''}`.trim();
    const isPartner = PARTNER_ROLES.has(userRole);

    const fullAddress = formData.landmark?.trim()
      ? `${(formData.address || '').trim()} — Landmark: ${formData.landmark.trim()}`
      : (formData.address || '').trim();

    const profileUpdate: Record<string, unknown> = {
      full_name: fullName,
      phone: formData.phone,
      date_of_birth: formData.date_of_birth,
      gender: formData.gender,
      address: fullAddress,
      state: formData.state,
      lga: formData.lga,
      onboarding_completed: true,
      status: isPartner ? 'pending' : 'approved',
    };

    if (formData.business_name) {
      profileUpdate.business_name = formData.business_name;
    }
    if (userRole === 'Patient' && (formData.allergies || formData.chronic_conditions)) {
      profileUpdate.medical_history = `Allergies: ${formData.allergies || 'None'}. Chronic: ${formData.chronic_conditions || 'None'}.`;
    }
    if (Object.keys(verificationDocuments).length > 0) {
      profileUpdate.verification_documents = verificationDocuments;
    }

    Object.keys(profileUpdate).forEach((key) => {
      if (profileUpdate[key] === undefined) delete profileUpdate[key];
    });

    const { error: profileError } = await supabase
      .from('profiles')
      .update(profileUpdate)
      .eq('id', userId);
    if (profileError) throw profileError;

    const locationLabel = `${formData.lga || ''}, ${formData.state || ''}`.replace(/^,\s*|,\s*$/g, '');

    // Best-effort save of optional precise dispatch fields (requires 20261227170000 migration).
    if (
      formData.landmark?.trim() ||
      (typeof formData.latitude === 'number' && typeof formData.longitude === 'number')
    ) {
      const geoPayload: Record<string, unknown> = {};
      if (formData.landmark?.trim()) geoPayload.landmark = formData.landmark.trim();
      if (typeof formData.latitude === 'number') geoPayload.latitude = formData.latitude;
      if (typeof formData.longitude === 'number') geoPayload.longitude = formData.longitude;
      await supabase.from('profiles').update(geoPayload as never).eq('id', userId);
    }

    if (userRole === 'Patient') {
      await supabase.from('patients').upsert(
        {
          user_id: userId,
          full_name: fullName,
          phone: formData.phone,
          date_of_birth: formData.date_of_birth,
          gender: formData.gender,
          address: fullAddress,
          blood_group: formData.blood_group,
          genotype: formData.genotype,
          height_cm: formData.height_cm,
          weight_kg: formData.weight_kg,
          allergies: formData.allergies,
          chronic_conditions: formData.chronic_conditions,
          emergency_contact_name: formData.emergency_contact_name,
          emergency_contact_phone: formData.emergency_contact_phone,
          insurance_provider: formData.insurance_provider,
          insurance_policy_number: formData.insurance_policy_number,
          location: locationLabel,
          status: 'active',
        },
        { onConflict: 'user_id' },
      );

      if (
        formData.landmark?.trim() ||
        (typeof formData.latitude === 'number' && typeof formData.longitude === 'number')
      ) {
        const geoPayload: Record<string, unknown> = {};
        if (formData.landmark?.trim()) geoPayload.landmark = formData.landmark.trim();
        if (typeof formData.latitude === 'number') geoPayload.latitude = formData.latitude;
        if (typeof formData.longitude === 'number') geoPayload.longitude = formData.longitude;
        await supabase.from('patients').update(geoPayload as never).eq('user_id', userId);
      }
    } else if (userRole === 'Doctor') {
      await supabase.from('doctors').upsert(
        {
          user_id: userId,
          full_name: fullName,
          phone: formData.phone,
          specialization: formData.specialization,
          license_number: formData.medical_license,
          years_of_experience: formData.years_experience,
          status: 'available',
          verified: false,
        },
        { onConflict: 'user_id' },
      );

      // Best-effort save of hospital affiliation and optional bank payout details.
      const doctorExtras: Record<string, string> = {};
      if (formData.hospital_affiliation?.trim()) {
        doctorExtras.hospital_affiliation = formData.hospital_affiliation.trim();
      }
      if (formData.bank_name?.trim()) {
        doctorExtras.bank_name = formData.bank_name.trim();
      }
      if (formData.bank_account_number?.trim()) {
        doctorExtras.bank_account_number = formData.bank_account_number.trim();
      }
      if (formData.bank_account_name?.trim()) {
        doctorExtras.bank_account_name = formData.bank_account_name.trim();
      }
      if (Object.keys(doctorExtras).length > 0) {
        await supabase
          .from('doctors')
          .update(doctorExtras as never)
          .eq('user_id', userId);
      }
    } else if (userRole === 'Pharmacy Partner' || userRole === 'Laboratory Partner') {
      await supabase.from('vendors').upsert(
        {
          user_id: userId,
          owner_name: fullName,
          pharmacy_name: formData.business_name || '',
          phone: formData.phone,
          location: locationLabel,
          status: 'active',
          verified: false,
        },
        { onConflict: 'user_id' },
      );
    } else if (userRole === 'Health Kiosk Partner') {
      await supabase.from('kiosk_partners').upsert(
        {
          user_id: userId,
          owner_name: fullName,
          business_name: formData.business_name || '',
          phone: formData.phone,
          location: locationLabel,
        },
        { onConflict: 'user_id' },
      );
    } else if (userRole === 'Delivery Rider') {
      await supabase.from('delivery_riders').upsert(
        {
          user_id: userId,
          full_name: fullName,
          phone: formData.phone,
          vehicle_type: formData.vehicle_type || null,
          status: 'available',
          verified: false,
        },
        { onConflict: 'user_id' },
      );
    }

    if (isPartner) {
      await supabase.from('wallets').upsert(
        { user_id: userId, balance: 0 },
        { onConflict: 'user_id', ignoreDuplicates: true },
      );

      await supabase.from('notifications').insert({
        user_id: userId,
        type: 'verification',
        title: 'Verification pending approval',
        message: `Your ${userRole} credentials have been submitted and are awaiting administrator review. Access unlocks once approved.`,
        read: false,
      });
    }
  },

  async markAdminOnboarded(userId: string): Promise<void> {
    await supabase.from('profiles').update({ onboarding_completed: true }).eq('id', userId);
  },
};
