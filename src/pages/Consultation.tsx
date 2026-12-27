import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Bot,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  FlaskConical,
  Pill,
  Video,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { AppSpinner, PageLoader } from "@/components/ui/AppSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { isUuid } from "@/services/api/consultation.service";
import { defaultPaymentRail, type PaymentRailId } from "@/lib/paymentRails";
import { StatusBadge, type StatusTone } from "@/components/clinical/StatusBadge";
import { useConsultationSession } from "@/features/consultation/useConsultationSession";
import { ConsultationChatPanel } from "@/features/consultation/ConsultationChatPanel";
import { ConsultationEscrowCard } from "@/features/consultation/ConsultationEscrowCard";

type ConsultationLocationState = {
  consultationId?: string;
  consultation?: { id?: string; status?: string };
  preConsultation?: {
    consultationId?: string;
    symptoms?: string;
    notes?: string;
    urgency?: string;
    paymentMethod?: PaymentRailId;
  };
} | null;

const Consultation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, profile, userRole } = useAuth();
  const [aiDialogOpen, setAiDialogOpen] = useState(false);
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [showAiTranscript, setShowAiTranscript] = useState(false);
  const [excludeAiMessages, setExcludeAiMessages] = useState(false);

  const routeState = (location.state as ConsultationLocationState) ?? null;
  const requestedConsultationId =
    routeState?.consultationId ||
    routeState?.consultation?.id ||
    routeState?.preConsultation?.consultationId ||
    null;

  const prefillSummary =
    routeState?.preConsultation?.symptoms || routeState?.preConsultation?.notes || "";
  const preferredPaymentMethod =
    routeState?.preConsultation?.paymentMethod ?? defaultPaymentRail;
  const isDoctorUser = userRole === "Doctor";

  const session = useConsultationSession({
    requestedConsultationId,
    prefillSummary,
    urgency: routeState?.preConsultation?.urgency,
    preferredPaymentMethod,
    isDoctorUser,
    initialUserId: user?.id ?? null,
    profileFullName: profile?.full_name,
  });

  const hasAiTriage = Boolean(session.aiSummary || session.aiTranscript.length > 0);
  const patientOnlyCount = session.aiTranscript.filter((entry) => entry.role === "user").length;
  const visibleAiTranscript = excludeAiMessages
    ? session.aiTranscript.filter((entry) => entry.role === "user")
    : session.aiTranscript;

  const handleVideoCall = () => {
    navigate("/video", {
      state: {
        consultationId: session.consultationId,
        doctorName: session.doctorInfo?.name || "Attending Clinician",
        specialty: session.doctorInfo?.specialty || "General Practitioner",
      },
    });
  };

  const stageTone: { tone: StatusTone; label: string } =
    session.stage === "live-chat"
      ? {
          tone: "active",
          label: isDoctorUser
            ? `Consulting ${session.patientName}`
            : session.doctorInfo
              ? `Dr. ${session.doctorInfo.name}`
              : "Live room",
        }
      : session.stage === "doctor-assigned"
        ? { tone: "pending", label: "In doctor queue" }
        : session.stage === "ai-triage"
          ? { tone: "neutral", label: "Intake triage" }
          : { tone: "neutral", label: "Completed" };

  if (session.initializing) {
    return <PageLoader label="Preparing consultation room" />;
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate(-1)}
            className="h-8 px-2 text-secondary-foreground"
          >
            <ArrowLeft size={16} strokeWidth={1.5} className="mr-1" /> Back
          </Button>
          <StatusBadge tone={stageTone.tone} label={stageTone.label} />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hasAiTriage && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setAiDialogOpen(true)}
              className="h-8 gap-1.5 border-[#0B5F73]/40 bg-white px-2.5 text-xs font-medium text-[#0B5F73] hover:bg-[#DDECEF]/50 sm:text-sm"
            >
              <Bot size={15} strokeWidth={1.6} />
              AI triage
              {session.aiTranscript.length > 0 && (
                <span className="rounded bg-[#DDECEF] px-1.5 py-0.5 text-[11px] leading-none text-[#0C1A21]">
                  {session.aiTranscript.length}
                </span>
              )}
            </Button>
          )}
          {isDoctorUser && isUuid(session.consultationId) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setNotesDialogOpen(true)}
              className="h-8 gap-1.5 border-border bg-white px-2.5 text-xs text-foreground sm:text-sm"
            >
              <ClipboardList size={15} strokeWidth={1.5} className="text-[#0B5F73]" />
              Clinical notes
            </Button>
          )}
          {isDoctorUser && session.patientIdState && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/reports?patientId=${session.patientIdState}`)}
                className="h-8 gap-1.5 border-border px-2.5 text-xs text-foreground sm:text-sm"
              >
                <FileText size={15} strokeWidth={1.5} className="text-[#465A63]" />
                Patient record
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  navigate(
                    `/dashboards/doctor/prescribe?patientId=${session.patientIdState}${
                      session.consultationId ? `&consultationId=${session.consultationId}` : ""
                    }`,
                  )
                }
                className="h-8 gap-1.5 border-border px-2.5 text-xs text-foreground sm:text-sm"
              >
                <Pill size={15} strokeWidth={1.5} className="text-[#465A63]" />
                Prescribe
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  navigate(
                    `/dashboards/doctor/prescribe?patientId=${session.patientIdState}&mode=lab${
                      session.consultationId ? `&consultationId=${session.consultationId}` : ""
                    }`,
                  )
                }
                className="h-8 gap-1.5 border-border px-2.5 text-xs text-foreground sm:text-sm"
              >
                <FlaskConical size={15} strokeWidth={1.5} className="text-[#465A63]" />
                Order lab
              </Button>
            </>
          )}
          {(session.stage === "live-chat" || isDoctorUser) && (
            <Button size="sm" variant="outline" onClick={handleVideoCall} className="h-8 gap-1.5 px-2.5 text-xs sm:text-sm">
              <Video size={15} strokeWidth={1.5} className="text-[#465A63]" />
              Video call
            </Button>
          )}
          {isDoctorUser &&
            isUuid(session.consultationId) &&
            session.consultationStatus === "in_progress" && (
              <Button
                size="sm"
                onClick={() => void session.handleDoctorComplete()}
                disabled={session.isCompletingDoctor}
                className="h-8 px-3 text-xs sm:text-sm"
              >
                {session.isCompletingDoctor ? <AppSpinner /> : "Mark complete"}
              </Button>
            )}
        </div>
      </div>

      <ConsultationChatPanel
        isDoctorUser={isDoctorUser}
        stage={session.stage}
        doctorInfo={session.doctorInfo}
        patientName={session.patientName}
        messages={session.messages}
        hasAiTriage={hasAiTriage}
        input={session.input}
        isLoading={session.isLoading}
        messagesEndRef={session.messagesEndRef}
        onInputChange={session.setInput}
        onSend={() => void session.handleSend()}
        onDoctorHandoff={() => void session.handleDoctorHandoff()}
      />

      {!isDoctorUser && session.consultationStatus === "awaiting_patient_confirmation" && (
        <ConsultationEscrowCard
          consultationFee={session.consultationFee}
          selectedPaymentRail={session.selectedPaymentRail}
          isConfirmingDone={session.isConfirmingDone}
          onSelectPaymentRail={session.setSelectedPaymentRail}
          onConfirmDone={() => void session.handleConfirmDone()}
        />
      )}

      <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
        <DialogContent className="max-w-2xl gap-4 border-[#B7CCD3] bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#0C1A21]">
              <Bot size={18} strokeWidth={1.6} className="text-[#0B5F73]" />
              AI triage summary
            </DialogTitle>
            <DialogDescription>
              Intake summary and optional full AI conversation attached to this consultation.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {(session.aiRecommendedSpecialty || session.aiSeverity) && (
              <div className="flex flex-wrap gap-1.5">
                {session.aiRecommendedSpecialty && (
                  <span className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-0.5 text-xs font-medium text-[#263840]">
                    {session.aiRecommendedSpecialty}
                  </span>
                )}
                {session.aiSeverity && (
                  <span className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-0.5 text-xs font-medium capitalize text-[#263840]">
                    {session.aiSeverity}
                  </span>
                )}
              </div>
            )}

            <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3.5 text-sm leading-relaxed text-[#0C1A21]">
              {session.aiSummary ? (
                <p className="whitespace-pre-wrap break-words">{session.aiSummary}</p>
              ) : (
                <p className="text-[#465A63]">
                  No summary saved yet. Click Summarize below to generate one from the AI chat.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDoctorUser && session.aiTranscript.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void session.handleGenerateAiSummary()}
                  disabled={session.isSummarizingAi}
                  className="h-9 border-[#B7CCD3] text-[#0B5F73] hover:bg-[#DDECEF]/50"
                >
                  {session.isSummarizingAi ? "Summarizing..." : "Summarize"}
                </Button>
              )}
              {session.aiTranscript.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAiTranscript((v) => !v)}
                  className="h-9 gap-1.5 border-[#B7CCD3] text-[#0C1A21]"
                >
                  {showAiTranscript
                    ? "Hide AI chat"
                    : `Show AI chat (${session.aiTranscript.length})`}
                  {showAiTranscript ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </Button>
              )}
              {showAiTranscript && session.aiTranscript.length > 0 && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={excludeAiMessages}
                  onClick={() => setExcludeAiMessages((v) => !v)}
                  className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${
                    excludeAiMessages
                      ? "border-[#0B5F73] bg-[#0B5F73] text-white"
                      : "border-[#B7CCD3] bg-white text-[#263840] hover:border-[#0B5F73]"
                  }`}
                >
                  <span
                    className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                      excludeAiMessages ? "bg-white/30" : "bg-[#B7CCD3]"
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                        excludeAiMessages ? "translate-x-3.5" : "translate-x-0.5"
                      }`}
                    />
                  </span>
                  <span>Exclude AI messages</span>
                </button>
              )}
            </div>

            {showAiTranscript && session.aiTranscript.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs text-[#465A63]">
                  {excludeAiMessages
                    ? `Showing ${patientOnlyCount} patient ${patientOnlyCount === 1 ? "response" : "responses"} only`
                    : `Showing all ${session.aiTranscript.length} messages (patient and AI)`}
                </p>
                <div className="max-h-[42vh] space-y-2.5 overflow-y-auto rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                  {visibleAiTranscript.length === 0 ? (
                    <p className="py-4 text-center text-sm text-[#465A63]">
                      No patient messages recorded in this AI chat.
                    </p>
                  ) : (
                    visibleAiTranscript.map((entry, idx) => (
                      <div
                        key={idx}
                        className="rounded-md border border-[#B7CCD3]/70 bg-white px-3 py-2 text-sm leading-relaxed"
                      >
                        <p className="mb-0.5 text-xs font-medium text-[#0B5F73]">
                          {entry.role === "user" ? session.patientName : "AI assistant"}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-[#263840]">
                          {entry.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={() => setAiDialogOpen(false)}
              className="h-9"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={notesDialogOpen} onOpenChange={setNotesDialogOpen}>
        <DialogContent className="max-w-xl gap-4 border-[#B7CCD3] bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#0C1A21]">
              <ClipboardList size={18} strokeWidth={1.6} className="text-[#0B5F73]" />
              Clinical notes
            </DialogTitle>
            <DialogDescription>
              Private note for {session.patientName}
              {isUuid(session.consultationId)
                ? ` · #CS-${session.consultationId.slice(0, 6).toUpperCase()}`
                : ""}
              . Saved strictly to this consultation and shown in patient records.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Textarea
              value={session.clinicalNotes}
              onChange={(e) => session.setClinicalNotes(e.target.value)}
              placeholder="Enter assessment, differential diagnosis, examination findings, and follow-up plan..."
              className="min-h-[180px] rounded-lg border-[#B7CCD3] text-sm"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setNotesDialogOpen(false)}
              className="h-9"
            >
              Close
            </Button>
            <Button
              type="button"
              disabled={session.isSavingNotes}
              onClick={async () => {
                const ok = await session.handleSaveClinicalNotes();
                if (ok) setNotesDialogOpen(false);
              }}
              className="h-9"
            >
              {session.isSavingNotes ? "Saving..." : "Save notes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Consultation;
