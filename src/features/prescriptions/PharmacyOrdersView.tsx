import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowUpRight,
  Clock,
  FileText,
  MapPin,
  PackageCheck,
  Phone,
  Pill,
  Store,
} from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";
import { VerificationNotice } from "@/components/clinical/VerificationNotice";
import {
  formatRxStatusLabel,
  getRxStatusTone,
  type PharmacyOrderRecord,
} from "@/services/api/prescriptions.service";

interface PharmacyOrdersViewProps {
  orders: PharmacyOrderRecord[];
  partnerVerified: boolean;
  busyId: string | null;
  onDispense: (order: PharmacyOrderRecord) => void;
  onOpenPatientRecord: (patientId: string) => void;
}

export function PharmacyOrdersView({
  orders,
  partnerVerified,
  busyId,
  onDispense,
  onOpenPatientRecord,
}: PharmacyOrdersViewProps) {
  const pendingList = orders.filter((o) => ["pending", "paid"].includes(o.status));
  const completedList = orders.filter((o) => !["pending", "paid"].includes(o.status));

  const renderCard = (order: PharmacyOrderRecord) => {
    const meds = Array.isArray(order.prescriptions?.medication_list)
      ? order.prescriptions?.medication_list || []
      : [];
    const patientId = order.patients?.id || order.patient_id;
    const rxTag = order.prescription_id
      ? `#RX-${order.prescription_id.slice(0, 6).toUpperCase()}`
      : `#ORD-${order.id.slice(0, 6).toUpperCase()}`;

    return (
      <Card key={order.id} className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b border-[#B7CCD3] px-5 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-medium text-[#0C1A21]">{rxTag}</span>
              {patientId ? (
                <button
                  type="button"
                  onClick={() => onOpenPatientRecord(patientId)}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B5F73] underline-offset-4 hover:underline"
                >
                  {order.patients?.full_name || "Patient"}
                  <ArrowUpRight size={16} strokeWidth={1.5} />
                </button>
              ) : (
                <CardTitle className="text-base font-medium text-[#0C1A21]">
                  {order.patients?.full_name || "Patient"}
                </CardTitle>
              )}
            </div>
            <p className="text-sm text-[#465A63]">
              Prescribed by{" "}
              {order.prescriptions?.doctors?.full_name
                ? `Dr. ${order.prescriptions.doctors.full_name}`
                : "Attending doctor"}{" "}
              · {order.delivery_type === "pickup" ? "Patient pickup" : "Rider dispatch"}
            </p>
          </div>
          <StatusBadge tone={getRxStatusTone(order.status)} label={formatRxStatusLabel(order.status)} />
        </CardHeader>

        <CardContent className="space-y-4 p-5">
          {meds.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-[#465A63]">Medications</p>
              <div className="divide-y divide-[#B7CCD3] rounded-lg border border-[#B7CCD3] bg-[#F4F8F9]">
                {meds.map((med, idx) => (
                  <div key={idx} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                    <div className="flex items-center gap-2 font-medium text-[#0C1A21]">
                      <Pill size={16} strokeWidth={1.5} className="text-[#465A63]" />
                      <span>{med.name || "Medication"}</span>
                    </div>
                    <span className="font-mono text-sm text-[#263840]">
                      {[med.dosage, med.frequency].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {order.prescriptions?.notes && (
            <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-sm text-[#263840]">
              <p className="font-medium text-[#0C1A21]">Clinical notes</p>
              <p className="mt-1">{order.prescriptions.notes}</p>
            </div>
          )}

          <div className="grid gap-2 text-sm text-[#263840] sm:grid-cols-2">
            {order.patients?.phone && (
              <div className="flex items-center gap-2">
                <Phone size={16} strokeWidth={1.5} className="text-[#465A63]" />
                <span>{order.patients.phone}</span>
              </div>
            )}
            {(order.delivery_address || order.patients?.address) && (
              <div className="flex items-center gap-2">
                <MapPin size={16} strokeWidth={1.5} className="text-[#465A63]" />
                <span>{order.delivery_address || order.patients?.address}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3 text-sm">
            <span className="flex items-center gap-1.5 text-[#465A63]">
              <Clock size={16} strokeWidth={1.5} />
              {new Date(order.created_at).toLocaleDateString()}
              {order.total_amount != null && ` · NGN ${Number(order.total_amount).toLocaleString()}`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {patientId && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenPatientRecord(patientId)}
                  className="border-[#B7CCD3] text-[#0C1A21]"
                >
                  <FileText size={16} strokeWidth={1.5} className="mr-1.5 text-[#465A63]" />
                  Patient record
                </Button>
              )}
              {["pending", "paid"].includes(order.status) && (
                <Button
                  size="sm"
                  disabled={!partnerVerified || busyId === order.id}
                  onClick={() => onDispense(order)}
                  className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
                >
                  {busyId === order.id ? (
                    <AppSpinner className="mr-1.5" />
                  ) : (
                    <PackageCheck size={16} strokeWidth={1.5} className="mr-1.5" />
                  )}
                  Confirm dispense
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pharmacy orders"
        description="Verify incoming prescriptions, inspect patient history, and release ready orders for pickup or dispatch."
      />
      <VerificationNotice verified={partnerVerified} role="Pharmacy Partner" />
      <Tabs defaultValue="pending" className="w-full space-y-4">
        <TabsList className="h-10 rounded-lg border border-[#B7CCD3] bg-white p-1">
          <TabsTrigger value="pending" className="rounded-md text-sm">
            Pending dispense ({pendingList.length})
          </TabsTrigger>
          <TabsTrigger value="completed" className="rounded-md text-sm">
            Processed ({completedList.length})
          </TabsTrigger>
          <TabsTrigger value="all" className="rounded-md text-sm">
            All ({orders.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="space-y-4">
          {pendingList.length === 0 ? (
            <EmptyState
              icon={Store}
              title="No pending pharmacy orders"
              description="Incoming prescriptions routed to your pharmacy appear here immediately."
            />
          ) : (
            pendingList.map(renderCard)
          )}
        </TabsContent>
        <TabsContent value="completed" className="space-y-4">
          {completedList.length === 0 ? (
            <EmptyState icon={PackageCheck} title="No processed orders yet" />
          ) : (
            completedList.map(renderCard)
          )}
        </TabsContent>
        <TabsContent value="all" className="space-y-4">
          {orders.length === 0 ? (
            <EmptyState icon={FileText} title="No pharmacy orders recorded" />
          ) : (
            orders.map(renderCard)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
