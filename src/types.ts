export type UserRole = 'Patient' | 'Doctor' | 'Pharmacy Partner' | 'Laboratory Partner' | 'Health Kiosk Partner' | 'Delivery Rider' | 'Admin';

export interface VitalSign {
  id: string;
  label: string;
  value: number;
  unit: string;
  status: 'normal' | 'warning' | 'critical';
  trend: 'up' | 'down' | 'stable';
  icon: string;
  color: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: Date;
  senderName?: string;
}

export interface HealthReport {
  overallScore: number;
  summary: string;
  recommendations: string[];
}

export interface Transaction {
  id: string;
  amount: number;
  type: 'payout' | 'withdrawal';
  source: string;
  status: 'pending' | 'available' | 'processed';
  date: string;
}

export interface Appointment {
  id: string;
  doctorName: string;
  specialization?: string;
  date: string;
  time: string;
  status: 'confirmed' | 'pending' | 'completed' | 'scheduled';
}

export interface Prescription {
  id: string;
  medication: string;
  dosage: string;
  date: string;
  status: 'active' | 'completed';
}

export interface LiveSession {
  id: string;
  patientId: string;
  patientName: string;
  specialty: string;
  status: 'waiting' | 'active' | 'completed';
  doctorId?: string;
  doctorName?: string;
  triageSummary: string;
  history: Message[];
  vitals: VitalSign[];
  createdAt: string;
}

export interface UserMetadata {
  id: string;
  email: string;
  role: UserRole;
  onboardingCompleted: boolean;
}

export interface PatientProfile {
  first_name: string;
  last_name: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  address: string;
  state?: string;
  lga?: string;
  profile_picture_url?: string;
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
  medical_license?: string;
  specialization?: string;
  business_name?: string;
  years_experience?: number;
  onboarding_completed: boolean;
}

export enum KioskView {
  HOME = 'HOME',
  DASHBOARD = 'DASHBOARD',
  CONSULTATION = 'CONSULTATION',
  REPORTS = 'REPORTS',
  LOGIN = 'LOGIN',
  REGISTER = 'REGISTER',
  PROFILE = 'PROFILE',
  APPOINTMENTS = 'APPOINTMENTS',
  ONBOARDING = 'ONBOARDING',
  FIND_KIOSK = 'FIND_KIOSK',
  FORGOT_PASSWORD = 'FORGOT_PASSWORD',
  VOICE_TRIAGE = 'VOICE_TRIAGE',
  AI_VISION = 'AI_VISION',
  SUBSCRIPTION = 'SUBSCRIPTION'
}

export interface GlobalNotification {
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}
