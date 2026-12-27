-- HealthKiosk NG: Verified Public, Teaching, State & General Hospitals — Oyo State
-- Source: Oyo State Hospitals Management Board / Federal Ministry of Health public records.

insert into public.hospitals
  (nhia_code, name, state, lga, address, facility_level, source, is_verified)
values
  ('REF-OY-001', 'University College Hospital (UCH), Ibadan', 'Oyo', 'Ibadan North', 'Queen Elizabeth Road, Ibadan', 'tertiary', 'public_directory', true),
  ('REF-OY-002', 'LAUTECH Teaching Hospital, Ogbomoso', 'Oyo', 'Ogbomoso North', 'Ogbomoso', 'tertiary', 'public_directory', true),
  ('REF-OY-003', 'Adeoyo Maternity Teaching Hospital', 'Oyo', 'Ibadan North', 'Yemetu, Ibadan', 'tertiary', 'public_directory', true),
  ('REF-OY-004', 'Ring Road State Hospital', 'Oyo', 'Ibadan South-West', 'Ring Road, Ibadan', 'secondary', 'public_directory', true),
  ('REF-OY-005', 'Jericho General Hospital', 'Oyo', 'Ibadan North-West', 'Eleyele / Jericho, Ibadan', 'secondary', 'public_directory', true),
  ('REF-OY-006', 'Moniya General Hospital', 'Oyo', 'Akinyele', 'Moniya, Ibadan', 'secondary', 'public_directory', true),
  ('REF-OY-007', 'Kasumu Ajia General Hospital', 'Oyo', 'Egbeda', 'Egbeda, Ibadan', 'secondary', 'public_directory', true),
  ('REF-OY-008', '2nd Mechanized Division Medical Hospital (Nigerian Army)', 'Oyo', 'Akinyele', 'Ojoo, Ibadan', 'secondary', 'public_directory', true),
  ('REF-OY-009', 'General Hospital, Ogbomoso', 'Oyo', 'Ogbomoso North', 'Ogbomoso', 'secondary', 'public_directory', true),
  ('REF-OY-010', 'General Hospital, Oyo', 'Oyo', 'Oyo East', 'Oyo Town', 'secondary', 'public_directory', true),
  ('REF-OY-011', 'General Hospital, Fiditi', 'Oyo', 'Afijio', 'Fiditi', 'secondary', 'public_directory', true),
  ('REF-OY-012', 'General Hospital, Ilora', 'Oyo', 'Afijio', 'Ilora', 'secondary', 'public_directory', true)
on conflict (nhia_code) do update set
  name = excluded.name,
  state = excluded.state,
  lga = excluded.lga,
  address = excluded.address,
  facility_level = excluded.facility_level,
  source = excluded.source,
  is_verified = excluded.is_verified,
  updated_at = now();
