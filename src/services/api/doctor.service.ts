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
              'id, patient_id, created_at, status, severity, symptoms, diagnosis, consultation_fee, ai_triage_result, chat_transcript, self_reported_info, patients(id, full_name, gender, blood_group)',
            )
            .eq('doctor_id', doctorId)
            .in('status', ['in_progress', 'awaiting_patient_confirmation'])
            .order('created_at', { ascending: false })
            .limit(25)
        : Promise.resolve({ data: [] }),

      supabase
        .from('consultations')
        .select(
          'id, patient_id, created_at, status, severity, symptoms, consultation_fee, ai_triage_result, chat_transcript, self_reported_info, patients(id, full_name, blood_group, gender)',
        )
        .eq('status', 'awaiting_doctor')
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
    const { data, error } = await supabase
      .from('consultations')
      .update({ doctor_id: doctorId, status: 'in_progress' })
      .eq('id', consultationId)
      .select('patient_id')
      .maybeSingle();

    if (error) throw error;

    // Best-effort in-app notification so the patient receives a bell alert + sound immediately
    if (data?.patient_id) {
      try {
        const { data: patient } = await supabase
          .from('patients')
          .select('user_id')
          .eq('id', data.patient_id)
          .maybeSingle();
        if (patient?.user_id) {
          await supabase.from('notifications').insert({
            user_id: patient.user_id,
            type: 'consultation',
            title: 'Doctor joined your consultation',
            message: 'A verified doctor is now in your consultation room. Open HealthKiosk NG to continue.',
            read: false,
            data: { consultation_id: consultationId },
          });
        }
      } catch {
        // Non-blocking: claiming the consultation still succeeded
      }
    }
  },
};
