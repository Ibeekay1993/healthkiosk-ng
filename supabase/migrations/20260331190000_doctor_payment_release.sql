-- Add consultation payment metadata so payouts only happen after patient confirmation
alter table public.consultations
  add column if not exists payment_method text default 'monnify_transfer',
  add column if not exists payment_status text not null default 'held',
  add column if not exists consultation_fee numeric not null default 2500,
  add column if not exists doctor_completed_at timestamptz,
  add column if not exists patient_confirmed_at timestamptz;

-- Doctor marks the consultation complete and waits for the patient's confirmation
create or replace function public.complete_consultation(consultation_id_arg uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.consultations c
  set
    status = 'awaiting_patient_confirmation',
    payment_status = 'held',
    doctor_completed_at = now()
  where c.id = consultation_id_arg
    and exists (
      select 1
      from public.doctors d
      where d.id = c.doctor_id
        and d.user_id = auth.uid()
    );

  if not found then
    raise exception 'Consultation not found or unauthorized';
  end if;
end;
$$;

-- Patient confirms the session is done and the doctor payout is released
create or replace function public.release_consultation_payment(
  consultation_id_arg uuid,
  payment_method_arg text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_fee numeric := 2500;
  v_doctor_user_id uuid;
  v_payment_status text;
  v_current_method text;
begin
  select
    c.payment_status,
    coalesce(c.consultation_fee, 2500),
    coalesce(c.payment_method, 'monnify_transfer'),
    d.user_id
  into
    v_payment_status,
    v_fee,
    v_current_method,
    v_doctor_user_id
  from public.consultations c
  left join public.doctors d on d.id = c.doctor_id
  where c.id = consultation_id_arg
    and exists (
      select 1
      from public.patients p
      where p.id = c.patient_id
        and p.user_id = auth.uid()
    )
  for update;

  if not found then
    raise exception 'Consultation not found or unauthorized';
  end if;

  if v_payment_status = 'released' then
    return;
  end if;

  if v_payment_status not in ('held', 'awaiting_patient_confirmation') then
    raise exception 'Consultation is not ready for release';
  end if;

  update public.consultations
  set
    status = 'completed',
    payment_status = 'released',
    payment_method = coalesce(payment_method_arg, v_current_method),
    patient_confirmed_at = now()
  where id = consultation_id_arg;

  if v_doctor_user_id is not null then
    perform public.update_wallet(v_doctor_user_id, v_fee);

    insert into public.transactions (user_id, amount, type, source, status)
    values (
      v_doctor_user_id,
      v_fee,
      'payout',
      'Telehealth consultation release',
      'available'
    );
  end if;
end;
$$;
