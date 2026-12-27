import { supabase } from '@/integrations/supabase/client';
import { haversineDistanceKm, type Coordinates } from '@/lib/geo';
import type { FulfillmentMode, RoutingMode } from '@/lib/fulfillment';

export interface ActiveVendor {
  id: string;
  pharmacy_name: string;
  location: string;
  phone: string;
  status: string;
  latitude: number | null;
  longitude: number | null;
}

export interface ComposerPatientChoice {
  id: string;
  fullName: string;
  consultationId?: string;
}

function buildOrderPayload(params: {
  prescriptionId: string;
  patientId: string | null;
  vendorId: string;
  routingMode: RoutingMode;
  fulfillmentMode: FulfillmentMode;
  deliveryAddress: string | null;
}) {
  const dispatchMode =
    params.fulfillmentMode === 'pickup' ? 'patient_pickup' : 'nearest_available';
  const deliveryType = params.fulfillmentMode === 'pickup' ? 'pickup' : 'delivery';

  return {
    prescription_id: params.prescriptionId,
    patient_id: params.patientId,
    vendor_id: params.vendorId,
    delivery_type: deliveryType,
    pickup_type: deliveryType,
    delivery_address: params.deliveryAddress,
    routing_mode: params.routingMode,
    fulfillment_mode: params.fulfillmentMode,
    dispatch_mode: dispatchMode,
    status: 'pending',
    patient_paid: false,
  };
}

export const FulfillmentService = {
  async listActiveVendors(): Promise<ActiveVendor[]> {
    const { data, error } = await supabase
      .from('vendors')
      .select('id, pharmacy_name, location, phone, status, latitude, longitude')
      .eq('status', 'active')
      .eq('verified', true)
      .order('pharmacy_name', { ascending: true })
      .limit(100);

    if (error) throw error;
    return (data || []) as ActiveVendor[];
  },

  async loadDoctorComposerContext(userId: string, selectedPatientId: string | null): Promise<{
    vendors: ActiveVendor[];
    doctorId?: string;
    patients: ComposerPatientChoice[];
    resolvedPatientName?: string;
    resolvedConsultationId?: string;
  }> {
    const vendors = await this.listActiveVendors();

    const { data: docRow } = await supabase
      .from('doctors')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (!docRow?.id) {
      return { vendors, patients: [] };
    }

    const { data: consultRows } = await supabase
      .from('consultations')
      .select('id, patient_id, patients(id, full_name)')
      .eq('doctor_id', docRow.id)
      .order('created_at', { ascending: false })
      .limit(30);

    const patientMap = new Map<string, ComposerPatientChoice>();
    for (const row of consultRows || []) {
      const p = row.patients as { id?: string; full_name?: string | null } | null;
      const pid = p?.id || row.patient_id;
      if (!pid || patientMap.has(pid)) continue;
      patientMap.set(pid, {
        id: pid,
        fullName: p?.full_name || 'Patient',
        consultationId: row.id,
      });
    }

    const patients = Array.from(patientMap.values());
    let resolvedPatientName: string | undefined;
    let resolvedConsultationId: string | undefined;

    if (selectedPatientId) {
      const match = patients.find((p) => p.id === selectedPatientId);
      if (match) {
        resolvedPatientName = match.fullName;
        resolvedConsultationId = match.consultationId;
      } else {
        const { data: pRow } = await supabase
          .from('patients')
          .select('full_name')
          .eq('id', selectedPatientId)
          .maybeSingle();
        if (pRow?.full_name) resolvedPatientName = pRow.full_name;
      }
    }

    return {
      vendors,
      doctorId: docRow.id,
      patients,
      resolvedPatientName,
      resolvedConsultationId,
    };
  },

  rankVendors(
    vendors: ActiveVendor[],
    options: {
      search: string;
      selectedVendorId: string | null;
      userLocation: Coordinates | null;
      routingMode?: RoutingMode;
    },
  ): ActiveVendor[] {
    const q = options.search.trim().toLowerCase();
    const filtered = vendors.filter((v) =>
      `${v.pharmacy_name} ${v.location}`.toLowerCase().includes(q),
    );

    return [...filtered].sort((a, b) => {
      if (options.selectedVendorId && a.id === options.selectedVendorId) return -1;
      if (options.selectedVendorId && b.id === options.selectedVendorId) return 1;
      const distA = haversineDistanceKm(options.userLocation, a.latitude, a.longitude);
      const distB = haversineDistanceKm(options.userLocation, b.latitude, b.longitude);
      if (options.routingMode === 'nearby_only') return distA - distB;
      return distA - distB || a.pharmacy_name.localeCompare(b.pharmacy_name);
    });
  },

  async createDoctorPrescription(params: {
    patientId: string;
    doctorId: string;
    consultationId?: string;
    itemsText: string;
    notes: string;
    routingMode: RoutingMode;
    fulfillmentMode: FulfillmentMode;
    selectedVendor: string | null;
  }) {
    const medication_list = params.itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ name: line }));

    const { data: prescription, error } = await supabase
      .from('prescriptions')
      .insert({
        patient_id: params.patientId,
        doctor_id: params.doctorId,
        consultation_id: params.consultationId || null,
        medication_list,
        notes: params.notes,
        status: params.selectedVendor && params.routingMode === 'doctor_selected' ? 'ready' : 'pending',
        routing_mode: params.routingMode,
        fulfillment_mode: params.fulfillmentMode,
        selected_vendor_id: params.selectedVendor,
        fulfillment_status: params.selectedVendor ? 'queued' : 'pending_selection',
        route_notes: `Route set as ${params.routingMode}; fulfillment ${params.fulfillmentMode}.`,
      })
      .select()
      .maybeSingle();

    if (error || !prescription) throw error || new Error('Could not create prescription');

    if (params.selectedVendor && params.routingMode === 'doctor_selected') {
      const { error: orderErr } = await supabase.from('orders').insert(
        buildOrderPayload({
          prescriptionId: prescription.id,
          patientId: params.patientId,
          vendorId: params.selectedVendor,
          routingMode: params.routingMode,
          fulfillmentMode: params.fulfillmentMode,
          deliveryAddress: null,
        }),
      );
      if (orderErr) throw orderErr;
    }

    return prescription;
  },

  async createDoctorLabRequest(params: {
    patientId: string;
    doctorId: string;
    consultationId?: string;
    itemsText: string;
    notes: string;
    routingMode: RoutingMode;
    fulfillmentMode: FulfillmentMode;
    selectedVendor: string | null;
  }) {
    const test_items = params.itemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ name: line }));

    const { data: labRequest, error } = await supabase
      .from('lab_requests')
      .insert({
        patient_id: params.patientId,
        doctor_id: params.doctorId,
        consultation_id: params.consultationId || null,
        vendor_id: params.selectedVendor,
        test_items,
        notes: params.notes,
        routing_mode: params.routingMode,
        fulfillment_mode: params.fulfillmentMode,
        status: params.selectedVendor && params.routingMode === 'doctor_selected' ? 'pending' : 'draft',
      })
      .select()
      .maybeSingle();

    if (error || !labRequest) throw error || new Error('Could not create lab request');
    return labRequest;
  },

  async submitPrescriptionOrder(params: {
    prescriptionId: string;
    patientId: string | null;
    vendorId: string;
    routingMode: RoutingMode;
    fulfillmentMode: FulfillmentMode;
    deliveryAddress: string | null;
  }): Promise<void> {
    await supabase
      .from('prescriptions')
      .update({
        selected_vendor_id: params.vendorId,
        routing_mode: params.routingMode,
        fulfillment_mode: params.fulfillmentMode,
        fulfillment_status: 'queued',
        status: 'ready',
      })
      .eq('id', params.prescriptionId);

    const { error } = await supabase.from('orders').insert(buildOrderPayload(params));

    if (error) throw error;
  },

  async assignLabRequestVendor(params: {
    labRequestId: string;
    vendorId: string;
    routingMode: RoutingMode;
    fulfillmentMode: FulfillmentMode;
  }): Promise<void> {
    const { error } = await supabase
      .from('lab_requests')
      .update({
        vendor_id: params.vendorId,
        routing_mode: params.routingMode,
        fulfillment_mode: params.fulfillmentMode,
        status: 'pending',
      })
      .eq('id', params.labRequestId);

    if (error) throw error;
  },
};
