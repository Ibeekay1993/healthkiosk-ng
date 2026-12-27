import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Pill } from "lucide-react";
import { PageHeader } from "@/components/clinical/PageHeader";
import { EmptyState } from "@/components/clinical/EmptyState";
import { PrescriptionCard } from "@/features/prescriptions/PrescriptionCard";
import type { PatientPrescription } from "@/services/api/prescriptions.service";

interface PatientDoctorRxViewProps {
  prescriptions: PatientPrescription[];
  userRole: string | null;
  onNewPrescription: () => void;
  onSelectVendor: (prescription: PatientPrescription) => void;
  onOpenPatient: (patientId: string) => void;
}

export function PatientDoctorRxView({
  prescriptions,
  userRole,
  onNewPrescription,
  onSelectVendor,
  onOpenPatient,
}: PatientDoctorRxViewProps) {
  const activeList = prescriptions.filter((p) => ["pending", "ready"].includes(p.status));
  const completedList = prescriptions.filter((p) => ["delivered", "picked_up", "dispensed"].includes(p.status));
  const isClinicianOrAdmin = userRole === "Doctor" || userRole === "Admin";

  const renderList = (items: PatientPrescription[], emptyTitle: string, emptyDescription?: string) =>
    items.length === 0 ? (
      <EmptyState icon={emptyDescription ? Pill : FileText} title={emptyTitle} description={emptyDescription} />
    ) : (
      items.map((prescription) => (
        <PrescriptionCard
          key={prescription.id}
          prescription={prescription}
          isClinicianOrAdmin={isClinicianOrAdmin}
          onSelectVendor={onSelectVendor}
          onOpenPatient={onOpenPatient}
        />
      ))
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prescriptions"
        description={
          isClinicianOrAdmin
            ? "Issued prescriptions linked directly to each patient chart and routing status."
            : "Review doctor orders, track fulfillment status, and route medications to verified partner pharmacies."
        }
        actions={
          userRole === "Doctor" ? (
            <Button
              size="sm"
              onClick={onNewPrescription}
              className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
            >
              <Pill size={16} strokeWidth={1.5} className="mr-1.5" />
              New prescription
            </Button>
          ) : undefined
        }
      />

      <Tabs defaultValue="active" className="w-full space-y-4">
        <TabsList className="h-10 rounded-lg border border-[#B7CCD3] bg-white p-1">
          <TabsTrigger value="active" className="rounded-md text-sm">
            Active ({activeList.length})
          </TabsTrigger>
          <TabsTrigger value="completed" className="rounded-md text-sm">
            Completed ({completedList.length})
          </TabsTrigger>
          <TabsTrigger value="all" className="rounded-md text-sm">
            All ({prescriptions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="space-y-4">
          {renderList(
            activeList,
            "No active prescriptions",
            "Issued medication orders appear here as soon as a physician signs them.",
          )}
        </TabsContent>
        <TabsContent value="completed" className="space-y-4">
          {renderList(completedList, "No completed prescriptions")}
        </TabsContent>
        <TabsContent value="all" className="space-y-4">
          {renderList(prescriptions, "No prescriptions recorded")}
        </TabsContent>
      </Tabs>
    </div>
  );
}
