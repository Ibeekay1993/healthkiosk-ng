import { supabase } from "@/integrations/supabase/client";

export const APPOINTMENT_TIME_SLOTS = [
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "02:00 PM",
  "03:00 PM",
  "04:00 PM",
];

export interface AppointmentRecord {
  id: string;
  doctor_name: string | null;
  appointment_date: string;
  appointment_time: string;
  status: string | null;
}

export interface DoctorOption {
  id: string;
  name: string;
  specialization: string;
  experienceLabel: string;
}

export const AppointmentsService = {
  async fetchBookingContext(userId: string): Promise<{
    upcomingAppointments: AppointmentRecord[];
    doctors: DoctorOption[];
  }> {
    const [{ data: patientData }, { data: verifiedDocs }] = await Promise.all([
      supabase.from("patients").select("id").eq("user_id", userId).maybeSingle(),
      supabase
        .from("doctors")
        .select("id, full_name, specialization, years_of_experience")
        .eq("verified", true)
        .limit(30),
    ]);

    let upcomingAppointments: AppointmentRecord[] = [];
    if (patientData) {
      const { data } = await supabase
        .from("appointments")
        .select("id, doctor_name, appointment_date, appointment_time, status")
        .eq("patient_id", patientData.id)
        .order("appointment_date", { ascending: true })
        .limit(6);
      upcomingAppointments = (data as AppointmentRecord[]) || [];
    }

    const doctors: DoctorOption[] = (verifiedDocs || []).map((d) => ({
      id: d.id,
      name: d.full_name,
      specialization: d.specialization === "General Physician" ? "General Doctor" : d.specialization || "General Doctor",
      experienceLabel: d.years_of_experience
        ? `${d.years_of_experience} yrs exp`
        : "Verified doctor",
    }));

    return { upcomingAppointments, doctors };
  },

  async createAppointment(params: {
    userId: string;
    fallbackFullName: string;
    doctorId: string;
    doctorName: string;
    appointmentDate: string;
    appointmentTime: string;
  }): Promise<void> {
    let { data: patientData } = await supabase
      .from("patients")
      .select("id")
      .eq("user_id", params.userId)
      .maybeSingle();

    if (!patientData) {
      const { data: newPatient } = await supabase
        .from("patients")
        .insert({
          user_id: params.userId,
          full_name: params.fallbackFullName,
        })
        .select("id")
        .maybeSingle();
      patientData = newPatient;
    }

    if (patientData) {
      const { error } = await supabase.from("appointments").insert({
        patient_id: patientData.id,
        doctor_id: params.doctorId,
        doctor_name: params.doctorName,
        appointment_date: params.appointmentDate,
        appointment_time: params.appointmentTime,
        status: "scheduled",
      });
      if (error) throw error;
    }
  },
};
