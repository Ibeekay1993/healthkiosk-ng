-- HealthKiosk NG: Verified Public, Teaching, State, General, Mission & Private Hospitals
-- Coverage: Osun State & Kogi State (public web directory compilation; no private/HMO claim data).
-- NOTE: `nhia_code` uses deterministic internal reference keys (`REF-OS-*` / `REF-KG-*`) strictly for idempotent upsert.
-- Replace with official NHIA numeric codes when importing an official NHIA bulk export.

insert into public.hospitals
  (nhia_code, name, state, lga, address, facility_level, source, is_verified)
values
  -- Osun State — Federal & State Teaching Hospitals
  ('REF-OS-001', 'Obafemi Awolowo University Teaching Hospitals Complex (OAUTHC)', 'Osun', 'Ife Central', 'Ilesa Road, Ile-Ife', 'tertiary', 'public_directory', true),
  ('REF-OS-002', 'OAUTHC Wesley Guild Hospital Unit', 'Osun', 'Ilesa West', 'Ilesa', 'tertiary', 'public_directory', true),
  ('REF-OS-003', 'Federal University of Health Sciences Teaching Hospital', 'Osun', 'Ila', 'Ila-Orangun', 'tertiary', 'public_directory', true),
  ('REF-OS-004', 'UNIOSUN Teaching Hospital (formerly LAUTECH Teaching Hospital)', 'Osun', 'Osogbo', 'Idi-Seke, Osogbo', 'tertiary', 'public_directory', true),

  -- Osun State — State & General Hospitals
  ('REF-OS-005', 'State Hospital, Asubiaro', 'Osun', 'Osogbo', 'Asubiaro, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-006', 'State Hospital, Ilesa', 'Osun', 'Ilesa East', 'Ilesa', 'secondary', 'public_directory', true),
  ('REF-OS-007', 'State Hospital, Ede', 'Osun', 'Ede North', 'Ede', 'secondary', 'public_directory', true),
  ('REF-OS-008', 'State Hospital, Iwo', 'Osun', 'Iwo', 'Iwo', 'secondary', 'public_directory', true),
  ('REF-OS-009', 'State Hospital, Ikirun', 'Osun', 'Ifelodun', 'Ikirun', 'secondary', 'public_directory', true),
  ('REF-OS-010', 'State Hospital, Ikire', 'Osun', 'Irewole', 'Ikire', 'secondary', 'public_directory', true),
  ('REF-OS-011', 'State Hospital, Ila-Orangun', 'Osun', 'Ila', 'Ila-Orangun', 'secondary', 'public_directory', true),
  ('REF-OS-012', 'State Hospital, Oke-Ogbo', 'Osun', 'Ife East', 'Oke-Ogbo, Ile-Ife', 'secondary', 'public_directory', true),
  ('REF-OS-013', 'State Hospital, Ipetu-Jesa', 'Osun', 'Oriade', 'Ipetu-Jesa', 'secondary', 'public_directory', true),
  ('REF-OS-014', 'General Hospital, Ejigbo', 'Osun', 'Ejigbo', 'Ejigbo', 'secondary', 'public_directory', true),
  ('REF-OS-015', 'General Hospital, Okuku', 'Osun', 'Odo Otin', 'Okuku', 'secondary', 'public_directory', true),
  ('REF-OS-016', 'General Hospital, Ijebu-Jesa', 'Osun', 'Oriade', 'Ijebu-Jesa', 'secondary', 'public_directory', true),
  ('REF-OS-017', 'General Hospital, Ipetumodu', 'Osun', 'Ife North', 'Ipetumodu', 'secondary', 'public_directory', true),
  ('REF-OS-018', 'General Hospital, Ifetedo', 'Osun', 'Ife South', 'Ifetedo', 'secondary', 'public_directory', true),

  -- Osun State — Prominent Private, Specialist & Mission Hospitals
  ('REF-OS-019', 'Osogbo Central Hospital', 'Osun', 'Osogbo', 'Oke-Baale, along Ibokun Road, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-020', 'Homocare Gracious Hospital', 'Osun', 'Olorunda', 'Akande Street, Ayekale, Ota-Efun, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-021', 'Emmanuel Medical Center', 'Osun', 'Osogbo', 'Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-022', 'Onward Specialist Hospital', 'Osun', 'Olorunda', 'Oke Agunbelewo, Ilobu Road, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-023', 'Peacelife Medical Centre and Specialist Clinics', 'Osun', 'Osogbo', 'Akindeko Street, Alekuwodo, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-024', 'Promise Land Specialist Hospital', 'Osun', 'Olorunda', 'Ajibulu Road, Dada Estate, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-025', 'Rehoboth Ear, Nose & Throat Specialist Hospital', 'Osun', 'Olorunda', 'Dada Estate, Osogbo', 'secondary', 'public_directory', true),
  ('REF-OS-026', 'Seventh-Day Adventist Hospital', 'Osun', 'Ife Central', 'Lagere Area, Ile-Ife', 'secondary', 'public_directory', true),
  ('REF-OS-027', 'Living Hope Specialist Hospital', 'Osun', 'Ife Central', 'Parakin Obalufe Layout, Ile-Ife', 'secondary', 'public_directory', true),
  ('REF-OS-028', 'Ultimate Specialist Hospital', 'Osun', 'Ife Central', 'Fajuyi Road, Ile-Ife', 'secondary', 'public_directory', true),
  ('REF-OS-029', 'Emmanuel Specialist Hospital', 'Osun', 'Ife East', 'Opp. OAUTHC Phase 2 Gate, Oranfe, Ile-Ife', 'secondary', 'public_directory', true),
  ('REF-OS-030', 'Vinamed Safeway Specialist Hospital', 'Osun', 'Ife East', 'Ile-Ife / Modakeke', 'secondary', 'public_directory', true),
  ('REF-OS-031', 'Olunife Hospital', 'Osun', 'Ife Central', 'Sabo Area, Ile-Ife', 'primary', 'public_directory', true),
  ('REF-OS-032', 'Oluwakoseunti Medical Center', 'Osun', 'Ife Central', 'Fabunmi Crescent, Eleyele, Ile-Ife', 'primary', 'public_directory', true),
  ('REF-OS-033', 'Ede Central Hospital', 'Osun', 'Ede South', 'Off Ashiru Daodu Olagunju Road, Agip Area, Ede', 'secondary', 'public_directory', true),
  ('REF-OS-034', 'The Muslim Hospital', 'Osun', 'Ede South', 'Ededimeji Area, along Akoda Road, Ede', 'secondary', 'public_directory', true),
  ('REF-OS-035', 'Alpha Hospital & Maternity Home', 'Osun', 'Ede South', 'Adetooto Street, Alpha Close, Ede', 'primary', 'public_directory', true),
  ('REF-OS-036', 'Divine Health Hospital', 'Osun', 'Ede South', 'Oke Obada, Ajumobiya Golf Street, Ede', 'primary', 'public_directory', true),
  ('REF-OS-037', 'Idera Life Line Medical Centre', 'Osun', 'Ede South', 'Agbale Area, Ede', 'primary', 'public_directory', true),

  -- Kogi State — Federal, Reference, Specialist & General Hospitals
  ('REF-KG-001', 'Federal Teaching Hospital, Lokoja', 'Kogi', 'Lokoja', 'Off Saliu Ibrahim Way, Lokoja', 'tertiary', 'public_directory', true),
  ('REF-KG-002', 'Kogi State Specialist Hospital', 'Kogi', 'Lokoja', 'Okene-Kabba Road / Murtala Mohammed Way, Lokoja', 'tertiary', 'public_directory', true),
  ('REF-KG-003', 'Kogi State Reference Hospital, Okene', 'Kogi', 'Okene', 'Okene', 'tertiary', 'public_directory', true),
  ('REF-KG-004', 'General Hospital, Okene', 'Kogi', 'Okene', 'Okene', 'secondary', 'public_directory', true),
  ('REF-KG-005', 'General Hospital, Kabba (Kabba Zonal Hospital)', 'Kogi', 'Kabba/Bunu', 'Asuta, Kabba', 'secondary', 'public_directory', true),
  ('REF-KG-006', 'General Hospital, Ankpa (Ankpa Zonal Hospital)', 'Kogi', 'Ankpa', 'Ojogobi Road, Kpata-Kpale, Ankpa', 'secondary', 'public_directory', true),
  ('REF-KG-007', 'General Hospital, Idah (Idah Zonal Hospital)', 'Kogi', 'Idah', 'Idah', 'secondary', 'public_directory', true),

  -- Kogi State — Prominent Private, Industrial & Mission Hospitals
  ('REF-KG-008', 'Rehoboth Specialist Hospital', 'Kogi', 'Lokoja', 'Behind 2nd Gate, Phase 2 Estate, Lokoja', 'secondary', 'public_directory', true),
  ('REF-KG-009', 'Poly Hospital and Maternity Home', 'Kogi', 'Lokoja', 'Janet Ekundayo Road, Lokoja', 'secondary', 'public_directory', true),
  ('REF-KG-010', 'Carecrest Specialist Hospital & Fertility Centre', 'Kogi', 'Lokoja', 'No. 1 Agbaja Close, off IBB Way, Lokongoma, Lokoja', 'secondary', 'public_directory', true),
  ('REF-KG-011', 'Ali Omeiza Hospital', 'Kogi', 'Lokoja', 'Paparanda Square, Lokoja', 'secondary', 'public_directory', true),
  ('REF-KG-012', 'Josalu Specialist Hospital', 'Kogi', 'Lokoja', 'Mount Patti Road, GRA, Lokoja', 'secondary', 'public_directory', true),
  ('REF-KG-013', 'Unfathomable Divine Mercy Clinic and Maternity', 'Kogi', 'Lokoja', 'Adankolo, Lokoja', 'primary', 'public_directory', true),
  ('REF-KG-014', 'Township Clinic and Maternity, Lokoja', 'Kogi', 'Lokoja', 'Lokoja', 'primary', 'public_directory', true),
  ('REF-KG-015', 'Welfare Hospital & Maternity', 'Kogi', 'Okene', '17 Ikuehi Close, GRA, Okene', 'secondary', 'public_directory', true),
  ('REF-KG-016', 'Nagazi Medical Clinic and Maternity', 'Kogi', 'Okene', 'Behind Nagazi New Market, Okene', 'primary', 'public_directory', true),
  ('REF-KG-017', 'Zenith Specialist Hospital', 'Kogi', 'Okene', 'Okene', 'secondary', 'public_directory', true),
  ('REF-KG-018', 'Oyiza Hospital', 'Kogi', 'Okene', 'Okene', 'secondary', 'public_directory', true),
  ('REF-KG-019', 'ASCL Medical Centre', 'Kogi', 'Ajaokuta', 'Ajaokuta Steel Company Ltd., Ajaokuta', 'secondary', 'public_directory', true),
  ('REF-KG-020', 'Duro Soleye Hospital', 'Kogi', 'Ajaokuta', 'B & B Road, New German Camp, Ajaokuta', 'secondary', 'public_directory', true),
  ('REF-KG-021', 'Township Clinic and Maternity, Ajaokuta', 'Kogi', 'Ajaokuta', 'Ajaokuta', 'primary', 'public_directory', true),
  ('REF-KG-022', 'St. Margaret''s Clinic', 'Kogi', 'Ajaokuta', 'Flat 91G, Ondo Estate, Ajaokuta', 'primary', 'public_directory', true),
  ('REF-KG-023', 'Medubi Hospital', 'Kogi', 'Kabba/Bunu', 'Ipele Junction, Kabba', 'secondary', 'public_directory', true),
  ('REF-KG-024', 'Cornerstone Hospital', 'Kogi', 'Kabba/Bunu', 'Kabba', 'secondary', 'public_directory', true),
  ('REF-KG-025', 'St. John''s Catholic Hospital', 'Kogi', 'Kabba/Bunu', 'Kabba', 'secondary', 'public_directory', true),
  ('REF-KG-026', 'Prince Abubakar Audu University Teaching Hospital (PAAUTH)', 'Kogi', 'Dekina', 'Anyigba', 'tertiary', 'public_directory', true),
  ('REF-KG-027', 'Grimard Catholic Hospital', 'Kogi', 'Dekina', 'Anyigba', 'secondary', 'public_directory', true),
  ('REF-KG-028', 'ECWA Hospital, Egbe', 'Kogi', 'Yagba West', 'Egbe', 'secondary', 'public_directory', true),
  ('REF-KG-029', 'General Hospital, Isanlu', 'Kogi', 'Yagba East', 'Isanlu', 'secondary', 'public_directory', true),
  ('REF-KG-030', 'General Hospital, Koton-Karfe', 'Kogi', 'Kogi', 'Koton-Karfe', 'secondary', 'public_directory', true)
on conflict (nhia_code) do update set
  name = excluded.name,
  state = excluded.state,
  lga = excluded.lga,
  address = excluded.address,
  facility_level = excluded.facility_level,
  source = excluded.source,
  is_verified = excluded.is_verified,
  updated_at = now();
