import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getHealthConsultation, summarizeAiTriageForDoctor } from "@/services/geminiService";
import {
  ConsultationService,
  isUuid,
  type AiTranscriptEntry,
  type ConsultationMessage,
  type ConsultationStage,
  type ConsultationStatus,
} from "@/services/api/consultation.service";
import { defaultPaymentRail, type PaymentRailId } from "@/lib/paymentRails";
import { playNotificationChime, showBrowserNotification } from "@/lib/notificationSound";

export interface UseConsultationSessionOptions {
  requestedConsultationId: string | null;
  prefillSummary: string;
  urgency?: string;
  preferredPaymentMethod?: PaymentRailId;
  isDoctorUser: boolean;
  initialUserId: string | null;
  profileFullName?: string | null;
}

export function useConsultationSession({
  requestedConsultationId,
  prefillSummary,
  urgency,
  preferredPaymentMethod = defaultPaymentRail,
  isDoctorUser,
  initialUserId,
  profileFullName,
}: UseConsultationSessionOptions) {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [messages, setMessages] = useState<ConsultationMessage[]>(() => {
    const initial: ConsultationMessage[] = [
      {
        id: "welcome",
        text: isDoctorUser
          ? "Consultation room ready. Reviewing patient intake and chat history."
          : "Describe your symptoms to start intake triage, or tap Move to doctor anytime.",
        sender: "ai",
        timestamp: new Date(),
      },
    ];
    if (prefillSummary && !isDoctorUser) {
      initial.push({
        id: "prefill",
        text: `Pre-consultation notes:\n${prefillSummary}`,
        sender: "ai",
        timestamp: new Date(),
      });
    }
    return initial;
  });

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [stage, setStage] = useState<ConsultationStage>(isDoctorUser ? "live-chat" : "ai-triage");
  const [doctorInfo, setDoctorInfo] = useState<{ name: string; specialty?: string } | null>(null);
  const [patientName, setPatientName] = useState<string>("Patient");
  const [patientIdState, setPatientIdState] = useState<string | null>(null);
  const [consultationFee, setConsultationFee] = useState<number | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(requestedConsultationId);
  const [userId, setUserId] = useState<string | null>(initialUserId);
  const [consultationStatus, setConsultationStatus] = useState<ConsultationStatus>("pending");
  const [selectedPaymentRail, setSelectedPaymentRail] = useState<PaymentRailId>(preferredPaymentMethod);
  const [isConfirmingDone, setIsConfirmingDone] = useState(false);
  const [isCompletingDoctor, setIsCompletingDoctor] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiRecommendedSpecialty, setAiRecommendedSpecialty] = useState<string | null>(null);
  const [aiSeverity, setAiSeverity] = useState<string | null>(null);
  const [isSummarizingAi, setIsSummarizingAi] = useState(false);
  const [aiTranscript, setAiTranscript] = useState<AiTranscriptEntry[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    let active = true;

    const applyLoaded = (loaded: NonNullable<Awaited<ReturnType<typeof ConsultationService.loadById>>>) => {
      if (!active) return;
      setConsultationId(loaded.id);
      setConsultationStatus(loaded.status);
      setStage(loaded.stage);
      setAiSummary(loaded.aiSummary);
      setAiRecommendedSpecialty(loaded.aiRecommendedSpecialty);
      setAiSeverity(loaded.aiSeverity);
      setAiTranscript(loaded.aiTranscript);
      setClinicalNotes(loaded.clinicalNotes || "");
      if (loaded.paymentMethod) setSelectedPaymentRail(loaded.paymentMethod);
      if (loaded.patientName) setPatientName(loaded.patientName);
      if (loaded.patientId) setPatientIdState(loaded.patientId);
      if (loaded.consultationFee !== undefined) setConsultationFee(loaded.consultationFee ?? null);
      if (loaded.doctorInfo) setDoctorInfo(loaded.doctorInfo);
      seenMessageIdsRef.current = new Set(loaded.messages.map((m) => m.id));
      setMessages(loaded.messages);
    };

    const initialize = async () => {
      setInitializing(true);
      try {
        const {
          data: { user: authUser },
          error: authErr,
        } = await supabase.auth.getUser();

        if (authErr || !authUser) {
          toast({
            title: "Sign in required",
            description: "Please sign in to access consultations.",
            variant: "destructive",
          });
          navigate("/login");
          return;
        }
        if (!active) return;
        setUserId(authUser.id);

        if (isUuid(requestedConsultationId)) {
          const loaded = await ConsultationService.loadById(requestedConsultationId, isDoctorUser);
          if (loaded) {
            applyLoaded(loaded);
            return;
          }
        }

        if (isDoctorUser) {
          const activeId = await ConsultationService.findDoctorActiveConsultationId(authUser.id);
          if (activeId) {
            const loaded = await ConsultationService.loadById(activeId, true);
            if (loaded) {
              applyLoaded(loaded);
              return;
            }
          }
          setStage("live-chat");
          setMessages([
            {
              id: "doc-queue-notice",
              text: "No active session selected. Claim a waiting patient from Doctor practice to open messaging.",
              sender: "ai",
              timestamp: new Date(),
            },
          ]);
          return;
        }

        const fallbackName = profileFullName || authUser.email?.split("@")[0] || "Patient";
        const patientId = await ConsultationService.resolveOrCreatePatientId(authUser.id, fallbackName);

        if (!patientId) {
          setConsultationId(`local-${Date.now()}`);
          setConsultationStatus("pending");
          return;
        }

        const openId = await ConsultationService.findOpenPatientConsultationId(patientId, true);
        if (openId) {
          const loaded = await ConsultationService.loadById(openId, false);
          if (loaded) {
            applyLoaded(loaded);
            return;
          }
        }

        const created = await ConsultationService.createPendingConsultation({
          patientId,
          symptoms: prefillSummary || null,
          paymentMethod: preferredPaymentMethod,
        });

        setConsultationId(created?.id || `local-${Date.now()}`);
        setConsultationStatus(created?.status || "pending");
      } catch (err) {
        console.warn("Consultation setup fallback:", err);
        setConsultationId((prev) => prev || `local-${Date.now()}`);
        setConsultationStatus("pending");
      } finally {
        if (active) setInitializing(false);
      }
    };

    void initialize();
    return () => {
      active = false;
    };
  }, [requestedConsultationId, isDoctorUser, navigate, toast, prefillSummary, preferredPaymentMethod, profileFullName]);

  useEffect(() => {
    if (!isUuid(consultationId)) return;

    const channel = supabase
      .channel(`consultation-${consultationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "consultations",
          filter: `id=eq.${consultationId}`,
        },
        (payload) => {
          const updated = payload.new as Record<string, unknown>;
          const nextStatus = (updated.status as ConsultationStatus) || "pending";
          setConsultationStatus(nextStatus);
          if (typeof updated.payment_method === "string") {
            setSelectedPaymentRail(updated.payment_method as PaymentRailId);
          }
          if (nextStatus === "in_progress") {
            setStage("live-chat");
            if (!isDoctorUser) {
              playNotificationChime("alert");
              if (document.visibilityState !== "visible") {
                void showBrowserNotification({
                  title: "Doctor joined your consultation",
                  body: "Open HealthKiosk NG to chat with your doctor now.",
                  url: "/consultation",
                  tag: `consult-joined-${consultationId}`,
                });
              }
            }
            setMessages((prev) => [
              ...prev,
              {
                id: `joined-${Date.now()}`,
                text: "A verified doctor joined the consultation room.",
                sender: "ai",
                timestamp: new Date(),
              },
            ]);
          } else if (nextStatus === "awaiting_patient_confirmation") {
            setStage("consultation-ended");
            setMessages((prev) => [
              ...prev,
              {
                id: `complete-${Date.now()}`,
                text: "Doctor marked this consultation complete. Confirm below to release payment.",
                sender: "ai",
                timestamp: new Date(),
              },
            ]);
          } else if (nextStatus === "completed" || updated.payment_status === "released") {
            setStage("consultation-ended");
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `consultation_id=eq.${consultationId}`,
        },
        (payload) => {
          const msg = payload.new as {
            id: string;
            sender_id?: string | null;
            sender_type?: string | null;
            message: string;
            created_at?: string | null;
          };
          if (msg.sender_id && msg.sender_id === userId) return;
          const isNewForSound = !seenMessageIdsRef.current.has(msg.id);
          seenMessageIdsRef.current.add(msg.id);
          const senderRole =
            msg.sender_type === "doctor" || msg.sender_type === "patient" ? msg.sender_type : "ai";
          if (isNewForSound) {
            playNotificationChime("message");
            if (document.visibilityState !== "visible") {
              void showBrowserNotification({
                title: isDoctorUser ? "New patient message" : "New doctor message",
                body: "Open HealthKiosk NG to view your consultation message.",
                url: "/consultation",
                tag: `consult-msg-${consultationId}`,
              });
            }
          }
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id)
              ? prev
              : [
                  ...prev,
                  {
                    id: msg.id,
                    text: msg.message,
                    sender: senderRole,
                    timestamp: msg.created_at ? new Date(msg.created_at) : new Date(),
                  },
                ],
          );
        },
      )
      .subscribe();

    // Lightweight fallback sync every 3.5s while visible so messages always arrive
    // automatically even on mobile networks that drop WebSockets.
    const pollMessages = async () => {
      if (document.visibilityState !== "visible") return;
      const { data: rows } = await supabase
        .from("chat_messages")
        .select("id, sender_id, sender_type, message, created_at")
        .eq("consultation_id", consultationId)
        .in("sender_type", ["doctor", "patient"])
        .order("created_at", { ascending: true })
        .limit(100);
      if (!rows || rows.length === 0) return;

      setMessages((prev) => {
        const knownIds = new Set(prev.map((m) => m.id));
        const additions: ConsultationMessage[] = [];
        for (const row of rows) {
          if (knownIds.has(row.id)) continue;
          const rowTime = row.created_at ? new Date(row.created_at) : new Date();
          const senderRole: "doctor" | "patient" =
            row.sender_type === "doctor" ? "doctor" : "patient";
          // Avoid duplicating an optimistic local message sent seconds earlier
          const matchesOptimistic = prev.some(
            (m) =>
              m.id.startsWith("msg-") &&
              m.sender === senderRole &&
              m.text === row.message &&
              Math.abs(m.timestamp.getTime() - rowTime.getTime()) < 60_000,
          );
          if (matchesOptimistic) continue;
          const isNewIncoming =
            !seenMessageIdsRef.current.has(row.id) && row.sender_id !== userId;
          seenMessageIdsRef.current.add(row.id);
          if (isNewIncoming) {
            playNotificationChime("message");
          }
          additions.push({
            id: row.id,
            text: row.message,
            sender: senderRole,
            timestamp: rowTime,
          });
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    };

    const intervalId = window.setInterval(() => {
      void pollMessages();
    }, 3500);

    return () => {
      window.clearInterval(intervalId);
      void supabase.removeChannel(channel);
    };
  }, [consultationId, userId]);

  const handleDoctorHandoff = async (summary?: string, specialty = "General Physician") => {
    setStage("doctor-assigned");
    setConsultationStatus("awaiting_doctor");

    const handoffText =
      summary ||
      prefillSummary ||
      messages
        .filter((m) => m.sender === "patient")
        .map((m) => m.text)
        .join("\n") ||
      "Patient requested live doctor consultation.";

    setMessages((prev) => [
      ...prev,
      {
        id: `handoff-${Date.now()}`,
        text: `Routing your intake to an available ${specialty}.`,
        sender: "ai",
        timestamp: new Date(),
      },
    ]);
    setIsLoading(true);

    try {
      if (isUuid(consultationId)) {
        const res = await ConsultationService.handoffToDoctor({
          consultationId,
          symptoms: handoffText,
          specialty,
          severity: urgency || "moderate",
          paymentMethod: selectedPaymentRail,
        });

        if (res.doctorAssigned) {
          setDoctorInfo({
            name: res.doctorName || "Available Doctor",
            specialty: res.specialty || specialty,
          });
          setConsultationStatus("in_progress");
          setStage("live-chat");
          toast({
            title: "Doctor connected",
            description: `Dr. ${res.doctorName || "Available"} joined your room.`,
          });
          setMessages((prev) => [
            ...prev,
            {
              id: `connected-${Date.now()}`,
              text: `Connected with Dr. ${res.doctorName || "Available Clinician"}. You can message here or start video.`,
              sender: "ai",
              timestamp: new Date(),
            },
          ]);
          return;
        }
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `queued-${Date.now()}`,
          text: "Your session is in the live doctor priority queue. A clinician will join shortly.",
          sender: "ai",
          timestamp: new Date(),
        },
      ]);
      toast({ title: "Queued for doctor", description: "A verified clinician will join shortly." });
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `queued-fallback-${Date.now()}`,
          text: "Added to queue for an available clinician.",
          sender: "ai",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;

    const localSender: "patient" | "doctor" = isDoctorUser ? "doctor" : "patient";
    const tempId = `msg-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, text: trimmed, sender: localSender, timestamp: new Date() },
    ]);

    const history = [
      ...messages.map((m) => ({
        role: m.sender === "patient" ? "user" : "assistant",
        content: m.text,
      })),
      { role: "user", content: trimmed },
    ];

    setInput("");
    setIsLoading(true);

    if (isUuid(consultationId) && userId) {
      const savedId = await ConsultationService.saveMessage(consultationId, userId, localSender, trimmed);
      if (savedId) {
        seenMessageIdsRef.current.add(savedId);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, id: savedId } : m)),
        );
      }
    }

    if (!isDoctorUser && stage === "ai-triage") {
      try {
        const res = await getHealthConsultation(history, []);
        setMessages((prev) => [
          ...prev,
          { id: `ai-${Date.now() + 1}`, text: res.text, sender: "ai", timestamp: new Date() },
        ]);
        if (isUuid(consultationId) && userId && !res.error) {
          await ConsultationService.saveMessage(consultationId, userId, "ai", res.text);
        }
        if (res.isReadyForResolution) {
          await handleDoctorHandoff(res.triageSummary || trimmed, res.recommendedSpecialty);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now() + 1}`,
            text: "Triage assistant temporarily unreachable. Tap Move to doctor above to enter the queue.",
            sender: "ai",
            timestamp: new Date(),
          },
        ]);
      }
    }

    setIsLoading(false);
  };

  const handleDoctorComplete = async () => {
    if (!isUuid(consultationId)) return;
    setIsCompletingDoctor(true);
    try {
      await ConsultationService.markCompleteByDoctor(consultationId);
      setConsultationStatus("awaiting_patient_confirmation");
      setStage("consultation-ended");
      toast({
        title: "Marked complete",
        description: "Waiting for patient confirmation to release payout.",
      });
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Could not complete session.",
        variant: "destructive",
      });
    } finally {
      setIsCompletingDoctor(false);
    }
  };

  const handleConfirmDone = async () => {
    if (!isUuid(consultationId)) return;
    setIsConfirmingDone(true);
    try {
      await ConsultationService.releasePaymentEscrow(consultationId, selectedPaymentRail);
      setConsultationStatus("completed");
      setStage("consultation-ended");
      toast({ title: "Payment released", description: "Doctor payout released." });
      setMessages((prev) => [
        ...prev,
        {
          id: `payment-${Date.now()}`,
          text: "Confirmed. Consultation closed and payment released.",
          sender: "ai",
          timestamp: new Date(),
        },
      ]);
    } catch (err: unknown) {
      toast({
        title: "Could not release payment",
        description: err instanceof Error ? err.message : "Please retry.",
        variant: "destructive",
      });
    } finally {
      setIsConfirmingDone(false);
    }
  };

  const handleGenerateAiSummary = async () => {
    if (!aiTranscript.length || isSummarizingAi) return;
    setIsSummarizingAi(true);
    try {
      const result = await summarizeAiTriageForDoctor(aiTranscript, []);
      setAiSummary(result.summary);
      setAiRecommendedSpecialty(result.recommendedSpecialty);
      if (isUuid(consultationId)) {
        await ConsultationService.saveAiTriageSummary({
          consultationId,
          summary: result.summary,
          recommendedSpecialty: result.recommendedSpecialty,
          severity: aiSeverity,
        });
      }
      toast({ title: "AI summary updated" });
    } catch {
      toast({ title: "Could not summarize AI chat", variant: "destructive" });
    } finally {
      setIsSummarizingAi(false);
    }
  };

  const handleSaveClinicalNotes = async (): Promise<boolean> => {
    if (!isUuid(consultationId) || isSavingNotes) return false;
    setIsSavingNotes(true);
    try {
      await ConsultationService.saveClinicalNotes(consultationId, clinicalNotes.trim());
      toast({
        title: "Clinical notes saved",
        description: "Attached strictly to this consultation and patient record.",
      });
      return true;
    } catch (err: unknown) {
      toast({
        title: "Could not save clinical notes",
        description: err instanceof Error ? err.message : "Please retry.",
        variant: "destructive",
      });
      return false;
    } finally {
      setIsSavingNotes(false);
    }
  };

  return {
    messages,
    input,
    setInput,
    isLoading,
    initializing,
    stage,
    doctorInfo,
    patientName,
    patientIdState,
    consultationFee,
    consultationId,
    consultationStatus,
    aiSummary,
    aiRecommendedSpecialty,
    aiSeverity,
    aiTranscript,
    isSummarizingAi,
    clinicalNotes,
    setClinicalNotes,
    isSavingNotes,
    selectedPaymentRail,
    setSelectedPaymentRail,
    isConfirmingDone,
    isCompletingDoctor,
    messagesEndRef,
    handleDoctorHandoff,
    handleGenerateAiSummary,
    handleSaveClinicalNotes,
    handleSend,
    handleDoctorComplete,
    handleConfirmDone,
  };
}
