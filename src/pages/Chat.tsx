import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Message } from '@/types';
import type { PreConsultationSubmission } from '@/types/domain';
import { getHealthConsultation, summarizeAiTriageForDoctor } from '@/services/geminiService';
import { ConsultationService, isUuid } from '@/services/api/consultation.service';
import { defaultPaymentRail } from '@/lib/paymentRails';
import { Button } from '@/components/ui/button';
import { User, Bot, Send, Phone, RotateCcw, History, Stethoscope } from 'lucide-react';
import ConsultationModal from '@/components/ConsultationModal';
import { useToast } from '@/hooks/use-toast';

interface ChatSessionItem {
  id: string;
  symptoms: string | null;
  status: string | null;
  created_at: string;
}

const SESSION_STATUS_LABELS: Record<string, string> = {
  pending: 'AI triage',
  awaiting_doctor: 'In doctor queue',
  in_progress: 'With doctor',
  awaiting_patient_confirmation: 'Confirming visit',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'model',
  content:
    "Hello! I'm your HealthKiosk AI Assistant. I can help with symptoms, home remedies, OTC medication guidance, and connect you to a doctor when needed. How are you feeling today?",
  timestamp: new Date(),
};

const doctorIntentPhrases = [
  "speak to a doctor", "talk to a doctor", "real doctor", "human doctor",
  "connect me to doctor", "i need a doctor", "doctor now", "see a doctor",
  "call a doctor", "i don't want ai", "connect me to a real",
];

const redFlagKeywords = [
  "worst headache", "sudden severe", "neck stiffness", "blurred vision",
  "fainting", "seizure", "chest pain", "loss of consciousness",
  "can't breathe", "coughing blood", "severe bleeding",
];

const ChatPage: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [patientId, setPatientId] = useState<string | null>(null);
  const [consultationId, setConsultationId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [prefilledData, setPrefilledData] = useState({ primaryComplaint: '', symptoms: '' });
  const [lastTriageSummary, setLastTriageSummary] = useState<string | null>(null);
  const [lastSpecialty, setLastSpecialty] = useState<string>('General Physician');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isSending]);

  const loadSessionMessages = useCallback(async (session: ChatSessionItem) => {
    setConsultationId(session.id);
    setEscalated(
      session.status === 'awaiting_doctor' ||
        session.status === 'in_progress' ||
        session.status === 'awaiting_patient_confirmation' ||
        session.status === 'completed',
    );
    const { data: savedRows } = await supabase
      .from('chat_messages')
      .select('id, sender_type, message, created_at')
      .eq('consultation_id', session.id)
      .order('created_at', { ascending: true })
      .limit(100);

    if (savedRows && savedRows.length > 0) {
      const hydrated: Message[] = savedRows
        .filter((row) => row.sender_type !== 'doctor')
        .map((row) => ({
          id: row.id,
          role: row.sender_type === 'patient' ? 'user' : 'model',
          content: row.message,
          timestamp: row.created_at ? new Date(row.created_at) : new Date(),
        }));
      setMessages(hydrated.length > 0 ? [WELCOME_MESSAGE, ...hydrated] : [WELCOME_MESSAGE]);
    } else {
      setMessages([WELCOME_MESSAGE]);
    }
    setShowHistory(false);
  }, []);

  const refreshSessions = useCallback(async (resolvedPatientId: string) => {
    const { data } = await supabase
      .from('consultations')
      .select('id, symptoms, status, created_at')
      .eq('patient_id', resolvedPatientId)
      .order('created_at', { ascending: false })
      .limit(12);
    const list = (data || []) as ChatSessionItem[];
    setSessions(list);
    return list;
  }, []);

  useEffect(() => {
    if (authLoading || !user?.id) return;
    let active = true;

    const loadActiveThread = async () => {
      setLoading(true);
      try {
        const resolvedPatientId = await ConsultationService.resolveOrCreatePatientId(
          user.id,
          profile?.full_name || user.email?.split('@')[0] || 'Patient',
        );
        if (!active) return;
        setPatientId(resolvedPatientId);

        if (resolvedPatientId) {
          const list = await refreshSessions(resolvedPatientId);
          if (!active) return;

          const latestConsult = list.find((s) =>
            ['pending', 'awaiting_doctor', 'in_progress'].includes(s.status || ''),
          );

          if (latestConsult?.id) {
            setConsultationId(latestConsult.id);
            if (latestConsult.status === 'awaiting_doctor' || latestConsult.status === 'in_progress') {
              setEscalated(true);
            }

            const { data: savedRows } = await supabase
              .from('chat_messages')
              .select('id, sender_type, message, created_at')
              .eq('consultation_id', latestConsult.id)
              .order('created_at', { ascending: true })
              .limit(100);

            if (!active) return;

            if (savedRows && savedRows.length > 0) {
              const hydrated: Message[] = savedRows
                .filter((row) => row.sender_type !== 'doctor')
                .map((row) => ({
                  id: row.id,
                  role: row.sender_type === 'patient' ? 'user' : 'model',
                  content: row.message,
                  timestamp: row.created_at ? new Date(row.created_at) : new Date(),
                }));
              setMessages(hydrated.length > 0 ? [WELCOME_MESSAGE, ...hydrated] : [WELCOME_MESSAGE]);
              return;
            }
          }
        }
        setMessages([WELCOME_MESSAGE]);
      } catch (err) {
        console.warn('Could not restore triage chat:', err);
        setMessages([WELCOME_MESSAGE]);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadActiveThread();
    return () => {
      active = false;
    };
  }, [user?.id, user?.email, profile?.full_name, authLoading, refreshSessions]);

  const ensureConsultationId = useCallback(async (): Promise<string | null> => {
    if (isUuid(consultationId)) return consultationId;
    if (!user?.id) return null;

    let resolvedPatientId = patientId;
    if (!resolvedPatientId) {
      resolvedPatientId = await ConsultationService.resolveOrCreatePatientId(
        user.id,
        profile?.full_name || user.email?.split('@')[0] || 'Patient',
      );
      setPatientId(resolvedPatientId);
    }
    if (!resolvedPatientId) return null;

    const created = await ConsultationService.createPendingConsultation({
      patientId: resolvedPatientId,
      symptoms: null,
      paymentMethod: defaultPaymentRail,
    });

    if (created?.id) {
      setConsultationId(created.id);
      return created.id;
    }
    return null;
  }, [consultationId, patientId, user?.id, user?.email, profile?.full_name]);

  const handleStartNewChat = async () => {
    if (!user?.id || !patientId) {
      setMessages([WELCOME_MESSAGE]);
      setConsultationId(null);
      setEscalated(false);
      return;
    }

    // Never spawn a second ticket while an active consultation is still open with a doctor.
    const openSession = sessions.find((s) =>
      ['awaiting_doctor', 'in_progress', 'awaiting_patient_confirmation'].includes(s.status || ''),
    );
    if (openSession) {
      toast({
        title: 'Active consultation open',
        description:
          'You already have an open consultation with a doctor. Continue that conversation until it is closed.',
      });
      await loadSessionMessages(openSession);
      return;
    }

    setIsSending(true);
    try {
      const reused = await ConsultationService.createPendingConsultation({
        patientId,
        symptoms: null,
        paymentMethod: defaultPaymentRail,
      });
      if (reused?.id) {
        setConsultationId(reused.id);
        setEscalated(reused.status !== 'pending');
        setShowHistory(false);
        setLastTriageSummary(null);
        setLastSpecialty('General Physician');
        if (reused.status === 'pending') {
          setMessages([WELCOME_MESSAGE]);
        }
        void refreshSessions(patientId);
        toast({
          title: 'Active thread resumed',
          description: 'All messages stay in one ticket until your consultation is closed.',
        });
      }
    } catch {
      toast({ title: 'Could not open chat', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  };

  const extractSymptomsFromChat = () => {
    const userMessages = messages.filter((m) => m.role === 'user').map((m) => m.content);
    if (userMessages.length === 0) return { primaryComplaint: '', symptoms: '' };
    return {
      primaryComplaint: userMessages[userMessages.length - 1].substring(0, 100),
      symptoms: userMessages.join('\n'),
    };
  };

  const escalateToDoctor = async () => {
    if (!user?.id) return;
    setPrefilledData(extractSymptomsFromChat());
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (formData: PreConsultationSubmission) => {
    if (!user?.id) return;
    setIsSending(true);
    setIsModalOpen(false);

    try {
      const activeCid = await ensureConsultationId();
      const transcript = messages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const vitalsForSummary = [
        ...(formData.vitals?.temperature
          ? [{ label: 'Temperature', value: formData.vitals.temperature, unit: '°C' }]
          : []),
        ...(formData.vitals?.bloodPressure
          ? [{ label: 'Blood pressure', value: formData.vitals.bloodPressure, unit: 'mmHg' }]
          : []),
      ];

      const aiHandoff = lastTriageSummary
        ? { summary: lastTriageSummary, recommendedSpecialty: lastSpecialty }
        : await summarizeAiTriageForDoctor(transcript, vitalsForSummary);

      if (activeCid) {
        const { error: updateError } = await supabase
          .from('consultations')
          .update({
            status: 'awaiting_doctor',
            symptoms: formData.symptoms || formData.primaryComplaint,
            self_reported_info: formData,
            ai_handoff_reason: 'direct_request',
            ai_triage_result: {
              summary: aiHandoff.summary,
              recommendedSpecialty: aiHandoff.recommendedSpecialty,
            },
            chat_transcript: transcript,
            payment_method: formData.paymentMethod || 'monnify_transfer',
            payment_status: 'held',
          })
          .eq('id', activeCid);
        if (updateError) throw updateError;

        // Invoke handoff edge function so an available verified doctor can be notified/matched
        try {
          await supabase.functions.invoke('ai-doctor-handoff', {
            body: {
              consultationId: activeCid,
              symptoms: aiHandoff.summary,
              recommendedSpecialty: aiHandoff.recommendedSpecialty,
            },
          });
        } catch {
          // Non-fatal: consultation is already queued in awaiting_doctor status
        }
      }

      const confirmationText =
        "I'm connecting you to a licensed doctor now. Your AI summary and chat history have been attached for their review. Open the live consultation room whenever you are ready.";
      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), role: 'model', content: confirmationText, timestamp: new Date() },
      ]);
      if (activeCid) {
        await ConsultationService.saveMessage(activeCid, user.id, 'ai', confirmationText);
      }

      setEscalated(true);
      if (patientId) void refreshSessions(patientId);
      toast({ title: 'Doctor queue updated', description: 'You have been added to the consultation queue.' });
    } catch (error) {
      console.error('Escalation error:', error);
      toast({
        title: 'Error',
        description: 'Could not connect you to a doctor. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = async () => {
    const messageText = input.trim();
    if (!messageText || isSending || escalated) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: messageText,
      timestamp: new Date(),
      senderName: profile?.full_name ?? 'You',
    };

    const nextHistory = [...messages, userMessage];
    setMessages(nextHistory);
    setInput('');

    const activeCidPromise = ensureConsultationId();

    const wantsDoctor = doctorIntentPhrases.some((p) => messageText.toLowerCase().includes(p));
    if (wantsDoctor) {
      const cid = await activeCidPromise;
      if (cid && user?.id) {
        await ConsultationService.saveMessage(cid, user.id, 'patient', messageText);
      }
      await escalateToDoctor();
      return;
    }

    const hasRedFlag = redFlagKeywords.some((k) => messageText.toLowerCase().includes(k));
    if (hasRedFlag) {
      const cid = await activeCidPromise;
      if (cid && user?.id) {
        await ConsultationService.saveMessage(cid, user.id, 'patient', messageText);
      }
      await escalateToDoctor();
      return;
    }

    setIsSending(true);
    try {
      const [cid, result] = await Promise.all([
        activeCidPromise,
        getHealthConsultation(
          nextHistory.filter((m) => m.id !== 'welcome'),
          [],
        ),
      ]);

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: result.text,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMessage]);

      if (result.triageSummary && result.triageSummary.trim().length > 10) {
        setLastTriageSummary(result.triageSummary.trim());
      }
      if (result.recommendedSpecialty) {
        setLastSpecialty(result.recommendedSpecialty);
      }

      if (cid && user?.id) {
        await ConsultationService.saveMessage(cid, user.id, 'patient', messageText);
        if (!result.error) {
          await ConsultationService.saveMessage(cid, user.id, 'ai', result.text);
        }
      }

      if (result.isReadyForResolution) {
        await escalateToDoctor();
      }
    } catch (error) {
      console.error('Error:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'model',
          content: "I'm having trouble connecting. Please try again.",
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="flex h-[calc(100dvh-10rem)] flex-col overflow-hidden rounded-xl border border-border bg-card">
          <div className="h-14 border-b border-border bg-muted/40" />
          <div className="flex-1 space-y-4 p-6">
            <div className="h-14 w-2/3 rounded-xl bg-muted/60" />
            <div className="ml-auto h-12 w-1/2 rounded-xl bg-muted/40" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <ConsultationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleFormSubmit}
        prefilledData={prefilledData}
      />
      <div className="flex h-[calc(100dvh-10rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-white px-4 py-3 sm:px-5">
          <div>
            <h1 className="text-base font-medium text-foreground">AI symptom check</h1>
            <p className="text-xs text-muted-foreground">
              Saved separately from your live doctor consultation room.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sessions.length > 0 && (
              <Button
                size="sm"
                variant={showHistory ? 'secondary' : 'ghost'}
                onClick={() => setShowHistory((v) => !v)}
                className="shrink-0 text-[#263840]"
              >
                <History size={14} className="mr-1.5" strokeWidth={1.6} />
                History ({sessions.length})
              </Button>
            )}
            {messages.length > 1 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void handleStartNewChat()}
                disabled={isSending}
                className="shrink-0 text-[#465A63]"
              >
                <RotateCcw size={14} className="mr-1.5" strokeWidth={1.6} />
                New chat
              </Button>
            )}
            {!escalated && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void escalateToDoctor()}
                className="shrink-0"
              >
                <Phone size={14} className="mr-1.5" strokeWidth={1.6} />
                Request doctor
              </Button>
            )}
          </div>
        </div>

        {showHistory && (
          <div className="max-h-52 overflow-y-auto border-b border-[#B7CCD3] bg-[#F4F8F9] p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-xs font-medium text-[#0C1A21]">Saved AI triage sessions</p>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="text-xs text-[#465A63] hover:text-[#0C1A21]"
              >
                Close
              </button>
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {sessions.map((s) => {
                const isActive = s.id === consultationId;
                const statusLabel = SESSION_STATUS_LABELS[s.status || 'pending'] || 'Saved';
                const isDoctorRoom =
                  s.status === 'awaiting_doctor' ||
                  s.status === 'in_progress' ||
                  s.status === 'awaiting_patient_confirmation' ||
                  s.status === 'completed';
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => void loadSessionMessages(s)}
                    className={`flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      isActive
                        ? 'border-[#0B5F73] bg-white'
                        : 'border-[#B7CCD3] bg-white/80 hover:border-[#0B5F73] hover:bg-white'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-[#0C1A21]">
                        {s.symptoms?.trim() || 'Symptom check'}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11px] text-[#465A63]">
                        {new Date(s.created_at).toLocaleDateString('en-NG', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#0B5F73]">
                      {isDoctorRoom && <Stethoscope size={12} strokeWidth={1.6} />}
                      {statusLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-background/60 p-4 sm:p-5">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[88%] gap-2.5 sm:max-w-[78%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs ${
                    msg.role === 'user'
                      ? 'border-border bg-white text-secondary-foreground'
                      : 'border-primary/25 bg-accent text-accent-foreground'
                  }`}
                >
                  {msg.role === 'user' ? <User size={15} strokeWidth={1.6} /> : <Bot size={15} strokeWidth={1.6} />}
                </div>
                <div
                  className={`min-w-0 rounded-xl px-3.5 py-2.5 text-left text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-card text-foreground'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                </div>
              </div>
            </div>
          ))}

          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                Reviewing symptoms...
              </div>
            </div>
          )}
        </div>

        {escalated ? (
          <div className="space-y-3 border-t border-[#B7CCD3] bg-[#F4F8F9] p-4 text-center">
            <p className="text-sm font-medium text-[#0C1A21]">
              Your intake is queued for an available doctor.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                onClick={() =>
                  navigate('/consultation', {
                    state: consultationId ? { consultationId } : undefined,
                  })
                }
              >
                Open consultation room
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigate('/appointments')}>
                View care requests
              </Button>
            </div>
          </div>
        ) : (
          <div className="shrink-0 flex items-center gap-2 border-t border-border bg-white p-3 sm:p-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleSend()}
              placeholder="Describe your symptoms or duration"
              className="h-10 w-full rounded-lg border border-input bg-background px-3.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/20 placeholder:text-muted-foreground sm:text-sm"
            />
            <Button
              type="button"
              onClick={() => void handleSend()}
              disabled={isSending || !input.trim()}
              size="icon"
              aria-label="Send symptom description"
              className="h-10 w-10 shrink-0 rounded-lg"
            >
              <Send size={16} strokeWidth={1.6} />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatPage;
