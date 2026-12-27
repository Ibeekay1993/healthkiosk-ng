import { supabase } from '@/integrations/supabase/client';

export const PatientService = {
  async getPatientProfile(userId: string) {
    const { data, error } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;
    return data;
  },

  async getDashboardData(patientId: string) {
    const [appointmentsRes, vitalsRes, consultsCountRes, rxCountRes] = await Promise.all([
      supabase
        .from('appointments')
        .select('*')
        .eq('patient_id', patientId)
        .order('appointment_date', { ascending: true })
        .limit(5),

      supabase
        .from('vitals')
        .select('*')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(1),

      supabase
        .from('consultations')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId),

      supabase
        .from('prescriptions')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId),
    ]);

    return {
      appointments: appointmentsRes.data || [],
      vitals: vitalsRes.data || [],
      consultationCount: consultsCountRes.count || 0,
      prescriptionCount: rxCountRes.count || 0,
    };
  },

  async recordVitals(patientId: string, userId: string, bp: string | null, temp: number | null, spo2: number | null) {
    const { error } = await supabase.from('vitals').insert({
      patient_id: patientId,
      blood_pressure: bp,
      temperature: temp,
      spo2: spo2,
      recorded_by: userId,
    });
    if (error) throw error;
  },
};
