import { supabase } from '@/integrations/supabase/client';

export const DoctorService = {
  async getDoctorProfile(userId: string) {
    const { data } = await supabase
      .from('doctors')
      .select('id, verified')
      .eq('user_id', userId)
      .maybeSingle();

    return data;
  },

  async getDashboardData(userId: string, doctorId: string | null, verified = false) {
    if (!verified) {
      const walletRes = await supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', userId)
        .maybeSingle();

      return {
        activeConsultations: [],
        pendingConsultations: [],
        balance: Number(walletRes.data?.balance || 0),
      };
    }

    const [activeRes, pendingRes, walletRes] = await Promise.all([
      doctorId
        ? supabase
            .from('consultations')
            .select(
              'id, patient_id, created_at, status, severity, symptoms, consultation_fee, ai_triage_result, chat_transcript, self_reported_info, patients(id, full_name)',
            )
            .eq('doctor_id', doctorId)
            .eq('status', 'in_progress')
            .order('created_at', { ascending: false })
            .limit(25)
        : Promise.resolve({ data: [] }),

      supabase
        .from('consultations')
        .select(
          'id, patient_id, created_at, status, severity, symptoms, consultation_fee, ai_triage_result, chat_transcript, self_reported_info, patients(id, full_name, blood_group, gender)',
        )
        .in('status', ['awaiting_doctor', 'pending'])
        .order('created_at', { ascending: true })
        .limit(20),

      supabase
        .from('wallets')
        .select('balance')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    return {
      activeConsultations: activeRes.data || [],
      pendingConsultations: pendingRes.data || [],
      balance: Number(walletRes.data?.balance || 0),
    };
  },

  async claimConsultation(doctorId: string, consultationId: string) {
    const { error } = await supabase
      .from('consultations')
      .update({ doctor_id: doctorId, status: 'in_progress' })
      .eq('id', consultationId);

    if (error) throw error;
  },
};
