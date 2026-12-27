import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Clock, FileText, Pill, Store } from "lucide-react";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import {
  formatRxStatusLabel,
  getRxStatusTone,
  type PatientPrescription,
} from "@/services/api/prescriptions.service";

interface PrescriptionCardProps {
  prescription: PatientPrescription;
  isClinicianOrAdmin: boolean;
  onSelectVendor: (prescription: PatientPrescription) => void;
  onOpenPatient: (patientId: string) => void;
}

export function PrescriptionCard({
  prescription,
  isClinicianOrAdmin,
  onSelectVendor,
  onOpenPatient,
}: PrescriptionCardProps) {
  const medications = prescription.medication_list || [];
  const linkedOrder = prescription.linked_order;

  return (
    <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 border-b border-[#B7CCD3] px-5 py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium text-[#0C1A21]">
              #RX-{prescription.id.slice(0, 6).toUpperCase()}
            </span>
            {isClinicianOrAdmin && prescription.patient_id && (
              <button
                type="button"
                onClick={() => onOpenPatient(prescription.patient_id!)}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B5F73] underline-offset-4 hover:underline"
              >
                {prescription.patient_name || "Open patient record"}
                <ArrowUpRight size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>
          <CardTitle className="text-base font-medium text-[#0C1A21]">
            Dr. {prescription.doctor_name}
          </CardTitle>
        </div>
        <StatusBadge
          tone={getRxStatusTone(linkedOrder?.status || prescription.status)}
          label={formatRxStatusLabel(linkedOrder?.status || prescription.status)}
        />
      </CardHeader>

      <CardContent className="space-y-4 p-5">
        {medications.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#465A63]">Medications</p>
            <div className="divide-y divide-[#B7CCD3] rounded-lg border border-[#B7CCD3] bg-[#F4F8F9]">
              {medications.map((med, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                  <div className="flex items-center gap-2">
                    <Pill size={16} strokeWidth={1.5} className="text-[#465A63]" />
                    <span className="font-medium text-[#0C1A21]">{med.name || "Medication"}</span>
                  </div>
                  <span className="font-mono text-sm text-[#263840]">
                    {[med.dosage, med.frequency].filter(Boolean).join(" · ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {prescription.notes && (
          <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-sm text-[#263840]">
            <p className="font-medium text-[#0C1A21]">Doctor instructions</p>
            <p className="mt-1">{prescription.notes}</p>
          </div>
        )}

        {linkedOrder?.vendors?.pharmacy_name && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#B7CCD3] bg-[#DDECEF]/45 px-3.5 py-2.5 text-sm text-[#0C1A21]">
            <span className="flex items-center gap-2 font-medium">
              <Store size={16} strokeWidth={1.5} className="text-[#465A63]" />
              Fulfilled by {linkedOrder.vendors.pharmacy_name}
              {linkedOrder.vendors.location ? ` · ${linkedOrder.vendors.location}` : ""}
            </span>
            {linkedOrder.vendors.phone && <span className="text-[#465A63]">{linkedOrder.vendors.phone}</span>}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3 text-sm">
          <span className="flex items-center gap-1.5 text-[#465A63]">
            <Clock size={16} strokeWidth={1.5} />
            {new Date(prescription.created_at).toLocaleDateString()}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {isClinicianOrAdmin && prescription.patient_id && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenPatient(prescription.patient_id!)}
                className="border-[#B7CCD3] text-[#0C1A21]"
              >
                <FileText size={16} strokeWidth={1.5} className="mr-1.5 text-[#465A63]" />
                Patient record
              </Button>
            )}
            {!isClinicianOrAdmin && prescription.status === "pending" && !linkedOrder && (
              <Button
                size="sm"
                onClick={() => onSelectVendor(prescription)}
                className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
              >
                <Store size={16} strokeWidth={1.5} className="mr-1.5" />
                {prescription.routing_mode === "doctor_selected" && prescription.selected_vendor_id
                  ? "Confirm routed pharmacy"
                  : "Choose pharmacy"}
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
