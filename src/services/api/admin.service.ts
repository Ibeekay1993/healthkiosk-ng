import { supabase } from '@/integrations/supabase/client';
import { hasRequiredVerificationDocuments } from '@/lib/verification-documents';

export interface UploadedDocumentMeta {
  name?: string;
  storagePath?: string;
  bucket?: string;
  dataUrl?: string;
  mimeType?: string;
  size?: number;
  sha256?: string;
}

export interface PartnerApplication {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at: string;
  status: string;
  verification_documents: Record<string, UploadedDocumentMeta> | null;
  partner_data: Record<string, unknown> | null;
}

export interface ManagedUserProfile {
  id: string;
  full_name: string;
  email: string;
  role: string;
  status: string;
  onboarding_completed: boolean;
  created_at: string;
}

export const PARTNER_ROLE_TABLE_MAP: Record<
  string,
  { table: 'doctors' | 'vendors' | 'kiosk_partners' | 'delivery_riders'; idCol: string }
> = {
  Doctor: { table: 'doctors', idCol: 'user_id' },
  'Pharmacy Partner': { table: 'vendors', idCol: 'user_id' },
  'Laboratory Partner': { table: 'vendors', idCol: 'user_id' },
  'Health Kiosk Partner': { table: 'kiosk_partners', idCol: 'user_id' },
  'Delivery Rider': { table: 'delivery_riders', idCol: 'user_id' },
};

export function normalizeApplicationStatus(status: string | null | undefined): string {
  return (status || '').trim().toLowerCase();
}

export function getApplicationReviewState(item: PartnerApplication) {
  const status = normalizeApplicationStatus(item.status);
  const docsComplete = hasRequiredVerificationDocuments(item.role, item.verification_documents);
  const verified = item.partner_data?.verified;
  const needsAudit = status === 'approved' && (!docsComplete || verified !== true);

  if (status === 'rejected') return { state: 'rejected' as const, label: 'Rejected', needsAudit };
  if (status === 'approved') return { state: 'approved' as const, label: 'Approved', needsAudit };
  return { state: 'pending' as const, label: 'Pending', needsAudit };
}

export const AdminService = {
  async fetchPartnerApplications(): Promise<{
    applications: PartnerApplication[];
    documentsAvailable: boolean;
  }> {
    const baseColumns = 'id, full_name, email, role, created_at, status';
    let docsSupported = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let profileRows: any[] | null = null;

    const withDocs = await supabase
      .from('profiles')
      .select(`${baseColumns}, verification_documents`)
      .eq('onboarding_completed', true)
      .not('role', 'eq', 'Patient')
      .order('created_at', { ascending: false })
      .limit(200);

    if (withDocs.error) {
      docsSupported = false;
      const fallback = await supabase
        .from('profiles')
        .select(baseColumns)
        .eq('onboarding_completed', true)
        .not('role', 'eq', 'Patient')
        .order('created_at', { ascending: false })
        .limit(200);
      if (fallback.error) throw fallback.error;
      profileRows = fallback.data;
    } else {
      profileRows = withDocs.data;
    }

    if (!profileRows || profileRows.length === 0) {
      return { applications: [], documentsAvailable: docsSupported };
    }

    const userIds = profileRows.map((p) => p.id as string);

    // Batch-load partner tables in parallel instead of N+1 sequential queries
    const [doctorsRes, vendorsRes, kiosksRes, ridersRes] = await Promise.all([
      supabase.from('doctors').select('*').in('user_id', userIds),
      supabase.from('vendors').select('*').in('user_id', userIds),
      supabase.from('kiosk_partners').select('*').in('user_id', userIds),
      supabase.from('delivery_riders').select('*').in('user_id', userIds),
    ]);

    const byTable: Record<string, Map<string, Record<string, unknown>>> = {
      doctors: new Map((doctorsRes.data || []).map((r) => [String(r.user_id), r as unknown as Record<string, unknown>])),
      vendors: new Map((vendorsRes.data || []).map((r) => [String(r.user_id), r as unknown as Record<string, unknown>])),
      kiosk_partners: new Map((kiosksRes.data || []).map((r) => [String(r.user_id), r as unknown as Record<string, unknown>])),
      delivery_riders: new Map((ridersRes.data || []).map((r) => [String(r.user_id), r as unknown as Record<string, unknown>])),
    };

    const applications: PartnerApplication[] = profileRows.map((profile) => {
      const mapping = PARTNER_ROLE_TABLE_MAP[String(profile.role || '')];
      const partnerData = mapping ? byTable[mapping.table]?.get(String(profile.id)) ?? null : null;

      return {
        id: String(profile.id),
        full_name: String(profile.full_name || 'Unknown'),
        email: String(profile.email || 'No email'),
        role: String(profile.role || 'Unknown'),
        created_at: String(profile.created_at || ''),
        status: String(profile.status || 'pending'),
        verification_documents: docsSupported
          ? ((profile.verification_documents as Record<string, UploadedDocumentMeta> | null) ?? null)
          : null,
        partner_data: partnerData,
      };
    });

    return { applications, documentsAvailable: docsSupported };
  },

  async approvePartnerApplication(
    item: PartnerApplication,
    documentsAvailable: boolean,
  ): Promise<void> {
    if (
      documentsAvailable &&
      !hasRequiredVerificationDocuments(item.role, item.verification_documents)
    ) {
      throw new Error(`Required verification documents are missing for ${item.full_name}.`);
    }

    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ status: 'approved' })
      .eq('id', item.id);

    if (profileErr) throw profileErr;

    const mapping = PARTNER_ROLE_TABLE_MAP[item.role];
    if (mapping) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any)
        .from(mapping.table)
        .update({ verified: true })
        .eq(mapping.idCol, item.id);
    }

    await supabase.from('notifications').insert({
      user_id: item.id,
      type: 'verification',
      title: 'Account approved',
      message: `Your ${item.role} credentials have been verified. Full workspace access is now active.`,
      read: false,
    });
  },

  async rejectPartnerApplication(item: PartnerApplication, reason?: string): Promise<void> {
    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ status: 'rejected' })
      .eq('id', item.id);

    if (profileErr) throw profileErr;

    const mapping = PARTNER_ROLE_TABLE_MAP[item.role];
    if (mapping) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any)
        .from(mapping.table)
        .update({ verified: false })
        .eq(mapping.idCol, item.id);
    }

    const detail = reason?.trim() ? ` Reason: ${reason.trim()}` : ' Please contact support for assistance.';
    await supabase.from('notifications').insert({
      user_id: item.id,
      type: 'verification',
      title: 'Application not approved',
      message: `Your ${item.role} verification request was not approved.${detail}`,
      read: false,
    });
  },

  async fetchDirectoryUsers(excludeUserId?: string): Promise<ManagedUserProfile[]> {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, role, status, onboarding_completed, created_at')
      .order('created_at', { ascending: false })
      .limit(250);

    if (error) throw error;
    return ((data || []) as ManagedUserProfile[]).filter((u) => u.id !== excludeUserId);
  },

  async updateProfileStatus(userId: string, newStatus: string): Promise<void> {
    const { error } = await supabase
      .from('profiles')
      .update({ status: newStatus })
      .eq('id', userId);
    if (error) throw error;
  },
};
