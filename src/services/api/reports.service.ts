import { supabase } from "@/integrations/supabase/client";

export interface AssignedPatientOption {
  id: string;
  name: string;
  meta: string;
  consultationId?: string;
}

export interface ConsultRecordItem {
  id: string;
  created_at: string;
  symptoms: string | null;
  status: string;
}

export interface VitalsRecordItem {
  id: string;
  created_at: string;
  blood_pressure: string | null;
  temperature: number | null;
  spo2: number | null;
}

export interface MedicationSummary {
  name?: string;
  dosage?: string;
}

export interface PrescriptionRecordItem {
  id: string;
  created_at: string;
  status: string | null;
  medication_list: MedicationSummary[];
  notes: string | null;
}

export interface LabRequestRecordItem {
  id: string;
  created_at: string;
  status: string;
  fulfillment_mode: string;
  routing_mode: string;
  vendor_id: string | null;
  notes: string | null;
  test_items: Array<{ name?: string; category?: string }>;
}

export interface PatientArchiveData {
  patientName: string | null;
  consults: ConsultRecordItem[];
  vitalsHistory: VitalsRecordItem[];
  prescriptions: PrescriptionRecordItem[];
  labRequests: LabRequestRecordItem[];
}

export const ReportsService = {
  async loadAssignedPatients(params: {
    userId: string;
    userRole: string | null;
  }): Promise<{
    patients: AssignedPatientOption[];
    vendorId: string | null;
    vendorVerified: boolean;
  }> {
    const { userId, userRole } = params;
    const map = new Map<string, AssignedPatientOption>();
    let vendorId: string | null = null;
    let vendorVerified = false;

    const pushPatient = (
      p: { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null,
      fallbackId: string | null | undefined,
      extra?: { consultationId?: string },
    ) => {
      const pid = p?.id || fallbackId;
      if (!pid || map.has(pid)) return;
      map.set(pid, {
        id: pid,
        name: p?.full_name || `Patient #${pid.slice(0, 6).toUpperCase()}`,
        meta: [p?.gender, p?.blood_group].filter(Boolean).join(" · ") || "Clinical record",
        consultationId: extra?.consultationId,
      });
    };

    if (userRole === "Doctor") {
      const { data: docRow } = await supabase
        .from("doctors")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (docRow) {
        const [consultRes, apptRes, rxRes] = await Promise.all([
          supabase
            .from("consultations")
            .select("id, patient_id, patients(id, full_name, gender, blood_group)")
            .eq("doctor_id", docRow.id)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("appointments")
            .select("patient_id, patients(id, full_name, gender, blood_group)")
            .eq("doctor_id", docRow.id)
            .order("appointment_date", { ascending: false })
            .limit(100),
          supabase
            .from("prescriptions")
            .select("patient_id, consultation_id, patients(id, full_name, gender, blood_group)")
            .eq("doctor_id", docRow.id)
            .order("created_at", { ascending: false })
            .limit(100),
        ]);

        for (const row of consultRes.data || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id, { consultationId: row.id });
        }
        for (const row of apptRes.data || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id);
        }
        for (const row of rxRes.data || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id, { consultationId: row.consultation_id || undefined });
        }
      }
    } else if (userRole === "Laboratory Partner") {
      const { data: vendor } = await supabase
        .from("vendors")
        .select("id, verified")
        .eq("user_id", userId)
        .maybeSingle();
      if (vendor) {
        vendorId = vendor.id;
        vendorVerified = Boolean(vendor.verified);
        const { data: labRows } = await supabase
          .from("lab_requests")
          .select("patient_id, patients(id, full_name, gender, blood_group)")
          .eq("vendor_id", vendor.id)
          .order("created_at", { ascending: false })
          .limit(100);
        for (const row of labRows || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id);
        }
      }
    } else if (userRole === "Pharmacy Partner") {
      const { data: vendor } = await supabase
        .from("vendors")
        .select("id, verified")
        .eq("user_id", userId)
        .maybeSingle();
      if (vendor) {
        vendorId = vendor.id;
        vendorVerified = Boolean(vendor.verified);
        const [orderRows, routedRxRows] = await Promise.all([
          supabase
            .from("orders")
            .select("patient_id, patients(id, full_name, gender, blood_group)")
            .eq("vendor_id", vendor.id)
            .order("created_at", { ascending: false })
            .limit(100),
          supabase
            .from("prescriptions")
            .select("patient_id, patients(id, full_name, gender, blood_group)")
            .eq("selected_vendor_id", vendor.id)
            .order("created_at", { ascending: false })
            .limit(100),
        ]);
        for (const row of orderRows.data || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id);
        }
        for (const row of routedRxRows.data || []) {
          const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
          pushPatient(p, row.patient_id);
        }
      }
    } else if (userRole === "Health Kiosk Partner") {
      const { data: vitalRows } = await supabase
        .from("vitals")
        .select("patient_id, patients(id, full_name, gender, blood_group)")
        .eq("recorded_by", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      for (const row of vitalRows || []) {
        const p = row.patients as { id?: string; full_name?: string | null; gender?: string | null; blood_group?: string | null } | null;
        pushPatient(p, row.patient_id);
      }
    } else if (userRole === "Admin") {
      const { data: patientRows } = await supabase
        .from("patients")
        .select("id, full_name, gender, blood_group")
        .order("created_at", { ascending: false })
        .limit(40);
      for (const row of patientRows || []) {
        pushPatient(row, row.id);
      }
    }

    return {
      patients: Array.from(map.values()),
      vendorId,
      vendorVerified,
    };
  },

  async loadPatientArchive(params: {
    userId: string;
    isClinicianOrPartner: boolean;
    selectedPatientId: string | null;
    knownPatientName: string | null;
  }): Promise<PatientArchiveData> {
    let targetPatientId = params.selectedPatientId;
    let patientName = params.knownPatientName;

    if (!params.isClinicianOrPartner) {
      const { data: patientData } = await supabase
        .from("patients")
        .select("id, full_name")
        .eq("user_id", params.userId)
        .maybeSingle();

      targetPatientId = patientData?.id ?? null;
      if (patientData?.full_name) {
        patientName = patientData.full_name;
      }
    }

    if (!targetPatientId) {
      return {
        patientName,
        consults: [],
        vitalsHistory: [],
        prescriptions: [],
        labRequests: [],
      };
    }

    if (params.isClinicianOrPartner && !patientName) {
      const { data: pInfo } = await supabase
        .from("patients")
        .select("full_name")
        .eq("id", targetPatientId)
        .maybeSingle();
      if (pInfo?.full_name) patientName = pInfo.full_name;
    }

    const [consultsRes, vitalsRes, prescriptionsRes, labsRes] = await Promise.all([
      supabase
        .from("consultations")
        .select("id, created_at, symptoms, status")
        .eq("patient_id", targetPatientId)
        .order("created_at", { ascending: false }),
      supabase
        .from("vitals")
        .select("id, created_at, blood_pressure, temperature, spo2")
        .eq("patient_id", targetPatientId)
        .order("created_at", { ascending: false }),
      supabase
        .from("prescriptions")
        .select("id, created_at, status, medication_list, notes")
        .eq("patient_id", targetPatientId)
        .order("created_at", { ascending: false }),
      supabase
        .from("lab_requests")
        .select("id, created_at, status, fulfillment_mode, routing_mode, vendor_id, notes, test_items")
        .eq("patient_id", targetPatientId)
        .order("created_at", { ascending: false }),
    ]);

    const prescriptions: PrescriptionRecordItem[] = ((prescriptionsRes.data || []) as Array<Record<string, unknown>>).map(
      (row) => ({
        id: String(row.id),
        created_at: String(row.created_at || new Date().toISOString()),
        status: (row.status as string | null) ?? null,
        medication_list: Array.isArray(row.medication_list)
          ? (row.medication_list as MedicationSummary[])
          : [],
        notes: (row.notes as string | null) ?? null,
      }),
    );

    return {
      patientName,
      consults: (consultsRes.data as ConsultRecordItem[]) || [],
      vitalsHistory: (vitalsRes.data as VitalsRecordItem[]) || [],
      prescriptions,
      labRequests: (labsRes.data as LabRequestRecordItem[]) || [],
    };
  },

  async saveLabReport(requestId: string, notes: string): Promise<void> {
    const { error } = await supabase
      .from("lab_requests")
      .update({
        status: "completed",
        notes,
      })
      .eq("id", requestId);
    if (error) throw error;
  },
};
