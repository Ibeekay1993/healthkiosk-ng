-- HealthKiosk NG: Close older duplicate open consultation tickets per patient (keeps the most recent open one)
-- Run once in Supabase SQL Editor to clean up existing duplicate tickets safely.
with ranked as (
  select
    id,
    patient_id,
    status,
    row_number() over (
      partition by patient_id
      order by
        case status
          when 'in_progress' then 1
          when 'awaiting_patient_confirmation' then 2
          when 'awaiting_doctor' then 3
          when 'pending' then 4
          else 5
        end asc,
        created_at desc
    ) as rn
  from public.consultations
  where status in ('pending', 'awaiting_doctor', 'in_progress', 'awaiting_patient_confirmation')
    and patient_id is not null
)
update public.consultations c
set status = 'cancelled',
    updated_at = now()
from ranked r
where c.id = r.id
  and r.rn > 1;
