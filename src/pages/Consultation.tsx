import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, FileText, FlaskConical, Pill, Video } from "lucide-react";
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
    <div className="mx-auto max-w-6xl space-y-2.5 sm:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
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

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {isDoctorUser && session.patientIdState && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate(`/reports?patientId=${session.patientIdState}`)}
                className="h-9 gap-1.5 border-border text-foreground"
              >
                <FileText size={16} strokeWidth={1.5} className="text-[#465A63]" />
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
                className="h-9 gap-1.5 border-border text-foreground"
              >
                <Pill size={16} strokeWidth={1.5} className="text-[#465A63]" />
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
                className="h-9 gap-1.5 border-border text-foreground"
              >
                <FlaskConical size={16} strokeWidth={1.5} className="text-[#465A63]" />
                Order lab
              </Button>
            </>
          )}
          {(session.stage === "live-chat" || isDoctorUser) && (
            <Button size="sm" variant="outline" onClick={handleVideoCall} className="h-9 gap-2">
              <Video size={16} strokeWidth={1.5} className="text-[#465A63]" />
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
                className="h-9"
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
        aiSummary={session.aiSummary}
        aiRecommendedSpecialty={session.aiRecommendedSpecialty}
        aiSeverity={session.aiSeverity}
        aiTranscript={session.aiTranscript}
        isSummarizingAi={session.isSummarizingAi}
        onGenerateAiSummary={() => void session.handleGenerateAiSummary()}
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
    </div>
  );
};

export default Consultation;
