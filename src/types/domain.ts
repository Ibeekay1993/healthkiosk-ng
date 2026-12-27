export type UserRole =
  | 'Admin'
  | 'Doctor'
  | 'Patient'
  | 'Pharmacy Partner'
  | 'Laboratory Partner'
  | 'Health Kiosk Partner'
  | 'Delivery Rider';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone_number?: string;
  avatar_url?: string;
  onboarding_completed: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'needs_audit';
  created_at: string;
  verification_documents?: Record<string, unknown> | null;
}

export type PreConsultationSubmission = {
  primaryComplaint: string;
  symptoms: string;
  vitals: {
    temperature: string;
    bloodPressure: string;
  };
  paymentMethod?: string;
};

export interface VitalSignRecord {
  id: string;
  patient_id: string;
  blood_pressure?: string | null;
  temperature?: number | null;
  spo2?: number | null;
  recorded_by?: string | null;
  created_at: string;
}

export interface AppointmentRecord {
  id: string;
  patient_id: string;
  doctor_id?: string;
  doctor_name?: string;
  appointment_date: string;
  appointment_time?: string;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
}

export interface ConsultationRecord {
  id: string;
  patient_id: string;
  doctor_id?: string;
  consultation_type: 'virtual' | 'kiosk';
  status: 'pending' | 'awaiting_doctor' | 'in_progress' | 'awaiting_patient_confirmation' | 'completed' | 'cancelled';
  diagnosis?: string;
  symptoms?: string;
  created_at: string;
}

export interface PrescriptionRecord {
  id: string;
  patient_id: string;
  doctor_id: string;
  medication_list: Array<{ name: string; dosage: string; frequency: string }>;
  notes?: string;
  created_at: string;
}
