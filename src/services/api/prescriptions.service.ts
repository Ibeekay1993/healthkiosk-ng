import { supabase } from "@/integrations/supabase/client";
import type { StatusTone } from "@/components/clinical/StatusBadge";

export interface MedicationEntry {
  name?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
}

export interface PatientSummary {
  id?: string;
  full_name?: string | null;
  phone?: string | null;
  address?: string | null;
  gender?: string | null;
  blood_group?: string | null;
}

export interface LinkedOrderSummary {
  id: string;
  prescription_id: string | null;
  status: string | null;
  delivery_type: string | null;
  delivery_fee: number | null;
  total_amount: number | null;
  vendors?: {
    pharmacy_name?: string | null;
    location?: string | null;
    phone?: string | null;
  } | null;
}

export interface PatientPrescription {
  id: string;
  patient_id: string | null;
  medication_list: MedicationEntry[];
  notes: string | null;
  status: string;
  created_at: string;
  routing_mode: string | null;
  fulfillment_mode: string | null;
  selected_vendor_id: string | null;
  doctor_name: string;
  patient_name: string | null;
  linked_order: LinkedOrderSummary | null;
}

export interface PharmacyOrderRecord {
  id: string;
  status: string;
  delivery_type: string | null;
  delivery_address: string | null;
  total_amount: number | null;
  patient_id: string | null;
  prescription_id: string | null;
  created_at: string;
  patients: PatientSummary | null;
  prescriptions: {
    id: string;
    medication_list: MedicationEntry[] | null;
    notes: string | null;
    doctors?: { full_name?: string | null } | null;
  } | null;
}

export interface LabRequestRecord {
  id: string;
  patient_id: string;
  status: string;
  fulfillment_mode: string;
  notes: string | null;
  created_at: string;
  test_items: Array<{ name?: string; category?: string }>;
  patients: PatientSummary | null;
  doctors: { full_name?: string | null } | null;
}

export interface RiderOrderRecord {
  id: string;
  status: string;
  delivery_address: string | null;
  delivery_fee: number | null;
  total_amount: number | null;
  patient_id: string | null;
  created_at: string;
  vendors: {
    pharmacy_name?: string | null;
    location?: string | null;
    phone?: string | null;
  } | null;
  patients: PatientSummary | null;
}

export function getRxStatusTone(status: string): StatusTone {
  switch (status.toLowerCase()) {
    case "ready":
    case "ready_for_delivery":
    case "ready_for_pickup":
    case "dispensed":
    case "in_transit":
    case "processing":
      return "pending";
    case "delivered":
    case "picked_up":
    case "completed":
      return "active";
    case "sample_collected":
      return "warning";
    case "cancelled":
      return "danger";
    default:
      return "neutral";
  }
}

export function formatRxStatusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function mapRiderOrders(rows: Array<Record<string, unknown>>): RiderOrderRecord[] {
  return rows.map((row) => ({
    id: String(row.id),
    status: String(row.status || "ready_for_delivery"),
    delivery_address: (row.delivery_address as string | null) ?? null,
    delivery_fee: typeof row.delivery_fee === "number" ? row.delivery_fee : null,
    total_amount: typeof row.total_amount === "number" ? row.total_amount : null,
    patient_id: (row.patient_id as string | null) ?? null,
    created_at: String(row.created_at || new Date().toISOString()),
    vendors: (row.vendors as RiderOrderRecord["vendors"]) ?? null,
    patients: (row.patients as PatientSummary | null) ?? null,
  }));
}

export const PrescriptionsService = {
  async fetchPharmacyOrders(userId: string): Promise<{ verified: boolean; orders: PharmacyOrderRecord[] }> {
    const { data: vendor } = await supabase
      .from("vendors")
      .select("id, verified")
      .eq("user_id", userId)
      .maybeSingle();

    const verified = Boolean(vendor?.verified);
    if (!vendor) return { verified, orders: [] };

    const { data, error } = await supabase
      .from("orders")
      .select(
        "id, status, delivery_type, delivery_address, total_amount, patient_id, prescription_id, created_at, patients(id, full_name, phone, address), prescriptions(id, medication_list, notes, doctors(full_name))",
      )
      .eq("vendor_id", vendor.id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const orders = ((data || []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      status: String(row.status || "pending"),
      delivery_type: (row.delivery_type as string | null) ?? null,
      delivery_address: (row.delivery_address as string | null) ?? null,
      total_amount: typeof row.total_amount === "number" ? row.total_amount : null,
      patient_id: (row.patient_id as string | null) ?? null,
      prescription_id: (row.prescription_id as string | null) ?? null,
      created_at: String(row.created_at || new Date().toISOString()),
      patients: (row.patients as PatientSummary | null) ?? null,
      prescriptions: (row.prescriptions as PharmacyOrderRecord["prescriptions"]) ?? null,
    }));

    return { verified, orders };
  },

  async fetchLabRequests(userId: string): Promise<{ verified: boolean; requests: LabRequestRecord[] }> {
    const { data: vendor } = await supabase
      .from("vendors")
      .select("id, verified")
      .eq("user_id", userId)
      .maybeSingle();

    const verified = Boolean(vendor?.verified);
    if (!vendor) return { verified, requests: [] };

    const { data, error } = await supabase
      .from("lab_requests")
      .select(
        "id, patient_id, status, test_items, fulfillment_mode, notes, created_at, patients(id, full_name, phone, gender, blood_group), doctors(full_name)",
      )
      .eq("vendor_id", vendor.id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const requests: LabRequestRecord[] = ((data || []) as Array<Record<string, unknown>>).map((row) => ({
      id: String(row.id),
      patient_id: String(row.patient_id),
      status: String(row.status || "pending"),
      fulfillment_mode: String(row.fulfillment_mode || "walk_in"),
      notes: (row.notes as string | null) ?? null,
      created_at: String(row.created_at || new Date().toISOString()),
      test_items: Array.isArray(row.test_items) ? (row.test_items as LabRequestRecord["test_items"]) : [],
      patients: (row.patients as PatientSummary | null) ?? null,
      doctors: (row.doctors as { full_name?: string | null } | null) ?? null,
    }));

    return { verified, requests };
  },

  async fetchRiderDeliveries(
    userId: string,
  ): Promise<{ verified: boolean; openDeliveries: RiderOrderRecord[]; myDeliveries: RiderOrderRecord[] }> {
    const { data: rider } = await supabase
      .from("delivery_riders")
      .select("id, verified")
      .eq("user_id", userId)
      .maybeSingle();

    const verified = Boolean(rider?.verified);

    const [openRes, mineRes] = await Promise.all([
      supabase
        .from("orders")
        .select(
          "id, status, delivery_address, delivery_fee, total_amount, patient_id, created_at, vendors(pharmacy_name, location, phone), patients(id, full_name, address, phone)",
        )
        .eq("status", "ready_for_delivery")
        .is("delivery_rider_id", null)
        .order("created_at", { ascending: false }),
      rider
        ? supabase
            .from("orders")
            .select(
              "id, status, delivery_address, delivery_fee, total_amount, patient_id, created_at, vendors(pharmacy_name, location, phone), patients(id, full_name, address, phone)",
            )
            .eq("delivery_rider_id", rider.id)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (openRes.error) throw openRes.error;
    if (mineRes.error) throw mineRes.error;

    return {
      verified,
      openDeliveries: mapRiderOrders((openRes.data || []) as Array<Record<string, unknown>>),
      myDeliveries: mapRiderOrders((mineRes.data || []) as Array<Record<string, unknown>>),
    };
  },

  async fetchDoctorAdminPrescriptions(userId: string, role: string): Promise<PatientPrescription[]> {
    let doctorId: string | null = null;
    if (role === "Doctor") {
      const { data: docRow } = await supabase
        .from("doctors")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();
      doctorId = docRow?.id ?? null;
      if (!doctorId) return [];
    }

    let query = supabase
      .from("prescriptions")
      .select("*, doctors(full_name), patients(id, full_name)")
      .order("created_at", { ascending: false });

    if (doctorId) {
      query = query.eq("doctor_id", doctorId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || []).map((row): PatientPrescription => {
      const doc = row.doctors as { full_name?: string | null } | null;
      const pat = row.patients as { id?: string; full_name?: string | null } | null;
      return {
        id: row.id,
        patient_id: pat?.id || row.patient_id || null,
        medication_list: Array.isArray(row.medication_list)
          ? (row.medication_list as MedicationEntry[])
          : [],
        notes: row.notes,
        status: row.status || "pending",
        created_at: row.created_at || new Date().toISOString(),
        routing_mode: row.routing_mode,
        fulfillment_mode: row.fulfillment_mode,
        selected_vendor_id: row.selected_vendor_id,
        doctor_name: doc?.full_name || "Attending physician",
        patient_name: pat?.full_name || null,
        linked_order: null,
      };
    });
  },

  async fetchPatientPrescriptions(userId: string): Promise<PatientPrescription[]> {
    const { data: patientData, error: patientErr } = await supabase
      .from("patients")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (patientErr || !patientData) return [];

    const [rxRes, ordersRes] = await Promise.all([
      supabase
        .from("prescriptions")
        .select("*, doctors(full_name)")
        .eq("patient_id", patientData.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("orders")
        .select("id, prescription_id, status, delivery_type, delivery_fee, total_amount, vendors(pharmacy_name, location, phone)")
        .eq("patient_id", patientData.id)
        .order("created_at", { ascending: false }),
    ]);

    if (rxRes.error) throw rxRes.error;

    const orderByRx = new Map<string, LinkedOrderSummary>();
    for (const ord of (ordersRes.data || []) as LinkedOrderSummary[]) {
      if (ord.prescription_id && !orderByRx.has(ord.prescription_id)) {
        orderByRx.set(ord.prescription_id, ord);
      }
    }

    return (rxRes.data || []).map((row): PatientPrescription => {
      const doc = row.doctors as { full_name?: string | null } | null;
      return {
        id: row.id,
        patient_id: row.patient_id,
        medication_list: Array.isArray(row.medication_list)
          ? (row.medication_list as MedicationEntry[])
          : [],
        notes: row.notes,
        status: row.status || "pending",
        created_at: row.created_at || new Date().toISOString(),
        routing_mode: row.routing_mode,
        fulfillment_mode: row.fulfillment_mode,
        selected_vendor_id: row.selected_vendor_id,
        doctor_name: doc?.full_name || "Assigned physician",
        patient_name: null,
        linked_order: orderByRx.get(row.id) ?? null,
      };
    });
  },

  async dispenseOrder(orderId: string): Promise<void> {
    const { error } = await supabase.rpc("dispense_prescription_order", { order_id_arg: orderId });
    if (error) throw error;
  },

  async advanceLabRequestStatus(requestId: string, nextStatus: "sample_collected" | "processing"): Promise<void> {
    const { error } = await supabase.from("lab_requests").update({ status: nextStatus }).eq("id", requestId);
    if (error) throw error;
  },

  async acceptDeliveryOrder(orderId: string): Promise<void> {
    const { error } = await supabase.rpc("accept_delivery_order", { order_id_arg: orderId });
    if (error) throw error;
  },

  async completeDeliveryOrder(orderId: string): Promise<void> {
    const { error } = await supabase.rpc("complete_delivery_order", { order_id_arg: orderId });
    if (error) throw error;
  },
};
