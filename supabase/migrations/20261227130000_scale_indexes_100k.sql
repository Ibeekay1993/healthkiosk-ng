-- 100,000-user composite indexes for low-latency clinical & partner queries
create index if not exists idx_profiles_role_status_created
  on public.profiles (role, status, onboarding_completed, created_at desc);

create index if not exists idx_profiles_created_desc
  on public.profiles (created_at desc);

create index if not exists idx_doctors_verified_status_spec
  on public.doctors (verified, status, specialization);

create index if not exists idx_vendors_verified_status_name
  on public.vendors (verified, status, pharmacy_name);

create index if not exists idx_kiosk_partners_verified_name
  on public.kiosk_partners (verified, business_name);

create index if not exists idx_consultations_status_created
  on public.consultations (status, created_at asc);

create index if not exists idx_consultations_doctor_status_created
  on public.consultations (doctor_id, status, created_at desc);

create index if not exists idx_chat_messages_consultation_created
  on public.chat_messages (consultation_id, created_at asc);

create index if not exists idx_appointments_patient_date
  on public.appointments (patient_id, appointment_date);

create index if not exists idx_appointments_doctor_date
  on public.appointments (doctor_id, appointment_date);

create index if not exists idx_prescriptions_patient_created
  on public.prescriptions (patient_id, created_at desc);

create index if not exists idx_prescriptions_doctor_created
  on public.prescriptions (doctor_id, created_at desc);

create index if not exists idx_prescriptions_selected_vendor_created
  on public.prescriptions (selected_vendor_id, created_at desc);

create index if not exists idx_orders_vendor_status_created
  on public.orders (vendor_id, status, created_at desc);

create index if not exists idx_orders_patient_created
  on public.orders (patient_id, created_at desc);

create index if not exists idx_lab_requests_vendor_status_created
  on public.lab_requests (vendor_id, status, created_at desc);

create index if not exists idx_vitals_recorded_by_created
  on public.vitals (recorded_by, created_at desc);

create index if not exists idx_transactions_user_created
  on public.transactions (user_id, created_at desc);

create index if not exists idx_transactions_created_desc
  on public.transactions (created_at desc);
