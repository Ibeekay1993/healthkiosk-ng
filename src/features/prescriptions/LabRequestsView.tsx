import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUpRight, CheckCircle2, FileText, FlaskConical } from "lucide-react";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";
import { VerificationNotice } from "@/components/clinical/VerificationNotice";
import {
  formatRxStatusLabel,
  getRxStatusTone,
  type LabRequestRecord,
} from "@/services/api/prescriptions.service";

interface LabRequestsViewProps {
  requests: LabRequestRecord[];
  partnerVerified: boolean;
  busyId: string | null;
  onAdvanceStatus: (requestId: string, nextStatus: "sample_collected" | "processing") => void;
  onOpenLabRecord: (patientId: string) => void;
}

export function LabRequestsView({
  requests,
  partnerVerified,
  busyId,
  onAdvanceStatus,
  onOpenLabRecord,
}: LabRequestsViewProps) {
  const activeLabs = requests.filter((r) => r.status !== "completed" && r.status !== "cancelled");
  const completedLabs = requests.filter((r) => r.status === "completed");

  const renderCard = (req: LabRequestRecord) => (
    <Card key={req.id} className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b border-[#B7CCD3] px-5 py-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-medium text-[#0C1A21]">
              #LAB-{req.id.slice(0, 6).toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => onOpenLabRecord(req.patient_id)}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0B5F73] underline-offset-4 hover:underline"
            >
              {req.patients?.full_name || "Patient"}
              <ArrowUpRight size={16} strokeWidth={1.5} />
            </button>
          </div>
          <p className="text-sm text-[#465A63]">
            Ordered by{" "}
            {req.doctors?.full_name ? `Dr. ${req.doctors.full_name}` : "Attending clinician"} ·{" "}
            {req.fulfillment_mode.replace(/_/g, " ")}
          </p>
        </div>
        <StatusBadge tone={getRxStatusTone(req.status)} label={formatRxStatusLabel(req.status)} />
      </CardHeader>

      <CardContent className="space-y-4 p-5">
        {req.test_items.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#465A63]">Requested diagnostic tests</p>
            <div className="divide-y divide-[#B7CCD3] rounded-lg border border-[#B7CCD3] bg-[#F4F8F9]">
              {req.test_items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-3 py-2.5 text-sm">
                  <div className="flex items-center gap-2 font-medium text-[#0C1A21]">
                    <FlaskConical size={16} strokeWidth={1.5} className="text-[#465A63]" />
                    <span>{item.name || "Diagnostic panel"}</span>
                  </div>
                  {item.category && <span className="text-sm text-[#465A63]">{item.category}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        {req.notes && (
          <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-sm text-[#263840]">
            <p className="font-medium text-[#0C1A21]">Clinical notes & results</p>
            <p className="mt-1 whitespace-pre-wrap">{req.notes}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3 text-sm">
          <span className="text-[#465A63]">
            {[
              new Date(req.created_at).toLocaleDateString(),
              req.patients?.gender,
              req.patients?.blood_group,
              req.patients?.phone,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {req.status !== "sample_collected" && req.status !== "processing" && req.status !== "completed" && (
              <Button
                size="sm"
                variant="outline"
                disabled={!partnerVerified || busyId === req.id}
                onClick={() => onAdvanceStatus(req.id, "sample_collected")}
                className="border-[#B7CCD3] text-[#0C1A21]"
              >
                Mark sample collected
              </Button>
            )}
            {req.status === "sample_collected" && (
              <Button
                size="sm"
                variant="outline"
                disabled={!partnerVerified || busyId === req.id}
                onClick={() => onAdvanceStatus(req.id, "processing")}
                className="border-[#B7CCD3] text-[#0C1A21]"
              >
                Mark processing
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => onOpenLabRecord(req.patient_id)}
              className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
            >
              <FileText size={16} strokeWidth={1.5} className="mr-1.5" />
              {req.status === "completed" ? "View record" : "Enter results"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Diagnostic test requests"
        description="Collect specimens, update assay status, and publish verified diagnostic findings directly into patient records."
      />
      <VerificationNotice verified={partnerVerified} role="Laboratory Partner" />
      <Tabs defaultValue="active" className="w-full space-y-4">
        <TabsList className="h-10 rounded-lg border border-[#B7CCD3] bg-white p-1">
          <TabsTrigger value="active" className="rounded-md text-sm">
            Active queue ({activeLabs.length})
          </TabsTrigger>
          <TabsTrigger value="completed" className="rounded-md text-sm">
            Completed ({completedLabs.length})
          </TabsTrigger>
          <TabsTrigger value="all" className="rounded-md text-sm">
            All ({requests.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="active" className="space-y-4">
          {activeLabs.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="No active lab requests"
              description="Doctor-ordered or patient-routed diagnostic panels appear here."
            />
          ) : (
            activeLabs.map(renderCard)
          )}
        </TabsContent>
        <TabsContent value="completed" className="space-y-4">
          {completedLabs.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="No completed lab requests" />
          ) : (
            completedLabs.map(renderCard)
          )}
        </TabsContent>
        <TabsContent value="all" className="space-y-4">
          {requests.length === 0 ? (
            <EmptyState icon={FlaskConical} title="No diagnostic requests found" />
          ) : (
            requests.map(renderCard)
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
