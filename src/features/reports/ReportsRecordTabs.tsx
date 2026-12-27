import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FlaskConical,
  MessageSquare,
  Pill,
} from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";
import type {
  ConsultRecordItem,
  LabRequestRecordItem,
  PrescriptionRecordItem,
  VitalsRecordItem,
} from "@/services/api/reports.service";

interface ReportsRecordTabsProps {
  activeTab: "consults" | "vitals" | "prescriptions" | "labs";
  isDoctor: boolean;
  isLabPartner: boolean;
  isClinicianOrPartner: boolean;
  vendorId: string | null;
  vendorVerified: boolean;
  consults: ConsultRecordItem[];
  vitalsHistory: VitalsRecordItem[];
  prescriptions: PrescriptionRecordItem[];
  labRequests: LabRequestRecordItem[];
  labResultDrafts: Record<string, string>;
  savingLabId: string | null;
  onChangeLabDraft: (requestId: string, value: string) => void;
  onSaveLabReport: (request: LabRequestRecordItem) => void;
}

export function ReportsRecordTabs({
  activeTab,
  isDoctor,
  isLabPartner,
  isClinicianOrPartner,
  vendorId,
  vendorVerified,
  consults,
  vitalsHistory,
  prescriptions,
  labRequests,
  labResultDrafts,
  savingLabId,
  onChangeLabDraft,
  onSaveLabReport,
}: ReportsRecordTabsProps) {
  const navigate = useNavigate();
  const [expandedConsultId, setExpandedConsultId] = useState<string | null>(null);

  if (activeTab === "consults") {
    return (
      <div className="space-y-3">
        {consults.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No consultations recorded"
            description={
              isClinicianOrPartner
                ? "No triage or doctor sessions logged for this patient yet."
                : "Start a triage session or consult a doctor to record medical notes."
            }
            actionLabel={!isClinicianOrPartner ? "Start consultation" : undefined}
            onAction={!isClinicianOrPartner ? () => navigate("/chat") : undefined}
          />
        ) : (
          consults.map((c) => {
            const expanded = expandedConsultId === c.id;
            const hasNote = Boolean(c.diagnosis && c.diagnosis.trim());
            return (
              <Card
                key={c.id}
                className="overflow-hidden border border-[#B7CCD3] bg-white shadow-none transition-colors hover:border-[#0B5F73]"
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setExpandedConsultId(expanded ? null : c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedConsultId(expanded ? null : c.id);
                    }
                  }}
                  className="flex cursor-pointer items-start justify-between gap-4 p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm font-medium text-[#465A63]">
                        #CS-{c.id.slice(0, 6).toUpperCase()} · {new Date(c.created_at).toLocaleDateString()}
                      </p>
                      {hasNote && (
                        <span className="inline-flex items-center gap-1 rounded border border-[#B7CCD3] bg-[#F4F8F9] px-1.5 py-0.5 text-[11px] font-medium text-[#0B5F73]">
                          <ClipboardList size={11} />
                          Notes
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-medium text-[#0C1A21]">
                      {c.symptoms || "General clinical consultation"}
                    </h3>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge
                      tone={c.status === "completed" ? "active" : "pending"}
                      label={c.status}
                    />
                    {expanded ? (
                      <ChevronUp size={16} className="text-[#465A63]" />
                    ) : (
                      <ChevronDown size={16} className="text-[#465A63]" />
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-3 border-t border-[#B7CCD3] bg-[#F4F8F9] p-4">
                    <div>
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#0B5F73]">
                        <ClipboardList size={13} strokeWidth={1.6} />
                        Clinical notes
                      </p>
                      {hasNote ? (
                        <p className="whitespace-pre-wrap break-words rounded-md border border-[#B7CCD3] bg-white p-3 text-sm leading-relaxed text-[#0C1A21]">
                          {c.diagnosis}
                        </p>
                      ) : (
                        <p className="text-sm text-[#465A63]">
                          No clinical notes saved for this consultation yet.
                        </p>
                      )}
                    </div>
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate("/consultation", { state: { consultationId: c.id } })}
                        className="h-8 border-[#B7CCD3] bg-white text-xs text-[#0B5F73] hover:border-[#0B5F73]"
                      >
                        <MessageSquare size={13} className="mr-1.5" />
                        Open consultation room
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
    );
  }

  if (activeTab === "vitals") {
    return (
      <div className="space-y-3">
        {vitalsHistory.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No vital signs logged"
            description="Kiosk and self-logged vital readings appear here."
          />
        ) : (
          vitalsHistory.map((v) => (
            <Card key={v.id} className="border border-[#B7CCD3] bg-white p-4 shadow-none">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-sm font-medium text-[#465A63]">
                  {new Date(v.created_at).toLocaleString()}
                </span>
                <StatusBadge tone="active" label="Recorded" />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-4 border-t border-[#B7CCD3] pt-3">
                {v.blood_pressure && (
                  <div>
                    <p className="text-sm font-medium text-[#465A63]">Blood pressure</p>
                    <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                      {v.blood_pressure}
                    </p>
                  </div>
                )}
                {v.temperature != null && (
                  <div>
                    <p className="text-sm font-medium text-[#465A63]">Temp</p>
                    <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                      {v.temperature} °C
                    </p>
                  </div>
                )}
                {v.spo2 != null && (
                  <div>
                    <p className="text-sm font-medium text-[#465A63]">SpO2</p>
                    <p className="mt-0.5 font-mono text-base font-medium tabular-nums text-[#0C1A21]">
                      {v.spo2}%
                    </p>
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    );
  }

  if (activeTab === "prescriptions") {
    return (
      <div className="space-y-3">
        {prescriptions.length === 0 ? (
          <EmptyState icon={Pill} title="No prescriptions issued" />
        ) : (
          prescriptions.map((p) => (
            <Card
              key={p.id}
              onClick={() => (!isDoctor ? navigate("/prescriptions") : undefined)}
              className={`border border-[#B7CCD3] bg-white p-4 shadow-none ${
                !isDoctor ? "cursor-pointer transition-colors hover:border-[#0B5F73]" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-sm font-medium text-[#465A63]">
                    #RX-{p.id.slice(0, 6).toUpperCase()} · {new Date(p.created_at).toLocaleDateString()}
                  </p>
                  <h3 className="mt-1 text-base font-medium text-[#0C1A21]">
                    {p.medication_list.length > 0
                      ? p.medication_list
                          .map((m) => [m.name, m.dosage].filter(Boolean).join(" "))
                          .filter(Boolean)
                          .join(", ")
                      : "Prescription record"}
                  </h3>
                  {p.notes && <p className="mt-1 text-sm text-[#263840]">{p.notes}</p>}
                </div>
                <StatusBadge
                  tone={p.status === "fulfilled" || p.status === "delivered" ? "active" : "pending"}
                  label={p.status || "pending"}
                />
              </div>
            </Card>
          ))
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {labRequests.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="No laboratory requests"
          description="Diagnostic lab orders issued for this patient appear here."
        />
      ) : (
        labRequests.map((request) => {
          const canUploadResult =
            isLabPartner && vendorVerified && Boolean(vendorId) && request.vendor_id === vendorId;

          return (
            <Card key={request.id} className="border border-[#B7CCD3] bg-white p-4 shadow-none">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-sm font-medium text-[#465A63]">
                    #LB-{request.id.slice(0, 6).toUpperCase()} ·{" "}
                    {new Date(request.created_at).toLocaleDateString()}
                  </p>
                  <h3 className="mt-1 text-base font-medium text-[#0C1A21]">Laboratory request</h3>
                  {Array.isArray(request.test_items) && request.test_items.length > 0 && (
                    <p className="mt-1.5 text-sm text-[#263840]">
                      {request.test_items.map((item) => item.name).filter(Boolean).join(", ")}
                    </p>
                  )}
                </div>
                <StatusBadge
                  tone={request.status === "completed" ? "active" : "pending"}
                  label={request.status.replace(/_/g, " ")}
                />
              </div>

              {request.notes && !canUploadResult && (
                <div className="mt-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-sm text-[#263840]">
                  <p className="font-medium text-[#0C1A21]">Diagnostic notes & results</p>
                  <p className="mt-1 whitespace-pre-wrap">{request.notes}</p>
                </div>
              )}

              {canUploadResult && (
                <div className="mt-4 space-y-2 border-t border-[#B7CCD3] pt-3">
                  <label
                    htmlFor={`lab-report-${request.id}`}
                    className="block text-sm font-medium text-[#0C1A21]"
                  >
                    Diagnostic findings & reference ranges
                  </label>
                  <Textarea
                    id={`lab-report-${request.id}`}
                    rows={3}
                    value={labResultDrafts[request.id] ?? ""}
                    onChange={(e) => onChangeLabDraft(request.id, e.target.value)}
                    placeholder="Enter observed assay values, interpretation, and clinician follow-up note"
                    className="border-[#6F8A94] bg-white text-sm text-[#0C1A21]"
                  />
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={savingLabId === request.id}
                      onClick={() => onSaveLabReport(request)}
                      className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
                    >
                      {savingLabId === request.id ? (
                        <AppSpinner className="mr-1.5" />
                      ) : (
                        <CheckCircle2 size={16} strokeWidth={1.5} className="mr-1.5" />
                      )}
                      Save & mark completed
                    </Button>
                  </div>
                </div>
              )}

              {!isClinicianOrPartner && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3 text-sm text-[#465A63]">
                  <span>
                    Fulfillment: {request.fulfillment_mode || "either"} ·{" "}
                    {request.vendor_id ? "Lab selected" : "Awaiting lab choice"}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      navigate("/lab-selection", {
                        state: {
                          labRequestId: request.id,
                          routingMode: request.routing_mode,
                          fulfillmentMode: request.fulfillment_mode,
                          selectedVendorId: request.vendor_id,
                        },
                      })
                    }
                  >
                    Choose lab
                  </Button>
                </div>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}
