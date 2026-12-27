-- Extend RLS so verified partner roles can inspect and update clinically linked records
-- (Laboratory Partner -> assigned lab_requests & linked patient records;
--  Doctor -> creating & updating lab_requests;
--  Health Kiosk Partner -> vitals recorded by their kiosk account).

-- 1. Lab requests: patient identity compatibility (patients.id vs user_id), doctor CRUD, and assigned lab vendor read/update
drop policy if exists lab_requests_select_patient on public.lab_requests;
create policy lab_requests_select_patient on public.lab_requests
  for select
  using (
    auth.uid() = patient_id
    or exists (
      select 1 from public.patients p
      where p.id = patient_id and p.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_select_doctor on public.lab_requests;
create policy lab_requests_select_doctor on public.lab_requests
  for select
  using (
    exists (
      select 1 from public.doctors d
      where d.id = doctor_id and d.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_insert_doctor on public.lab_requests;
create policy lab_requests_insert_doctor on public.lab_requests
  for insert
  with check (
    exists (
      select 1 from public.doctors d
      where d.id = doctor_id and d.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_update_doctor on public.lab_requests;
create policy lab_requests_update_doctor on public.lab_requests
  for update
  using (
    exists (
      select 1 from public.doctors d
      where d.id = doctor_id and d.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.doctors d
      where d.id = doctor_id and d.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_select_vendor on public.lab_requests;
create policy lab_requests_select_vendor on public.lab_requests
  for select
  using (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_update_vendor on public.lab_requests;
create policy lab_requests_update_vendor on public.lab_requests
  for update
  using (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_insert_patient on public.lab_requests;
create policy lab_requests_insert_patient on public.lab_requests
  for insert
  with check (
    auth.uid() = patient_id
    or exists (
      select 1 from public.patients p
      where p.id = patient_id and p.user_id = auth.uid()
    )
  );

drop policy if exists lab_requests_update_patient on public.lab_requests;
create policy lab_requests_update_patient on public.lab_requests
  for update
  using (
    auth.uid() = patient_id
    or exists (
      select 1 from public.patients p
      where p.id = patient_id and p.user_id = auth.uid()
    )
  )
  with check (
    auth.uid() = patient_id
    or exists (
      select 1 from public.patients p
      where p.id = patient_id and p.user_id = auth.uid()
    )
  );
