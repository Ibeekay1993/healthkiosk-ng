import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Message } from '@/types';
import type { PreConsultationSubmission } from '@/types/domain';
import { getHealthConsultation } from '@/services/geminiService';
import { Button } from '@/components/ui/button';
import {
  User, Bot, Send, Phone
} from 'lucide-react';
import ConsultationModal from '@/components/ConsultationModal';
import { useToast } from '@/hooks/use-toast';

const doctorIntentPhrases = [
  "speak to a doctor", "talk to a doctor", "real doctor", "human doctor",
  "connect me to doctor", "i need a doctor", "doctor now", "see a doctor",
  "call a doctor", "i don't want ai", "connect me to a real"
];

const redFlagKeywords = [
  "worst headache", "sudden severe", "neck stiffness", "blurred vision",
  "fainting", "seizure", "chest pain", "loss of consciousness",
  "can't breathe", "coughing blood", "severe bleeding"
];

const ChatPage: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [escalatedConsultationId, setEscalatedConsultationId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [prefilledData, setPrefilledData] = useState({ primaryComplaint: '', symptoms: '' });
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isSending]);

  useEffect(() => {
    if (authLoading || !user?.id) return;
    setMessages([{
      id: '1', role: 'model',
      content: "Hello! I'm your HealthKiosk AI Assistant. I can help with symptoms, home remedies, OTC medication guidance, and connect you to a doctor when needed. How are you feeling today?",
      timestamp: new Date()
    }]);
    setLoading(false);
  }, [user?.id, authLoading]);

  const extractSymptomsFromChat = () => {
    const userMessages = messages.filter(m => m.role === 'user').map(m => m.content);
    if (userMessages.length === 0) return { primaryComplaint: '', symptoms: '' };

    const lastUserMessage = userMessages[userMessages.length - 1];
    const fullTranscript = userMessages.join('\n');
    return {
        primaryComplaint: lastUserMessage.substring(0, 100),
        symptoms: fullTranscript,
    };
  };

  const escalateToDoctor = async (type = "direct_request") => {
    if (!user?.id) return;

    if (type === "ai_suggested" || type === "direct_request") {
        const data = extractSymptomsFromChat();
        setPrefilledData(data);
    }
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (formData: PreConsultationSubmission) => {
    if (!user?.id) return;
    setIsSending(true);
    setIsModalOpen(false);

    try {
      let { data: patientData } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (!patientData) {
        const { data: newPatient } = await supabase
          .from('patients')
          .insert({
            user_id: user.id,
            full_name: profile?.full_name || user.email?.split('@')[0] || 'Patient',
          })
          .select('id')
          .maybeSingle();
        patientData = newPatient;
      }

      if (patientData) {
        const { data: existing } = await supabase
          .from('consultations')
          .select('id')
          .eq('patient_id', patientData.id)
          .in('status', ['awaiting_doctor', 'in_progress'])
          .maybeSingle();

        if (existing) {
          setEscalatedConsultationId(existing.id);
        } else {
          const { data: inserted, error: insertError } = await supabase
            .from('consultations')
            .insert({
              patient_id: patientData.id,
              status: 'awaiting_doctor',
              symptoms: formData.symptoms || formData.primaryComplaint,
              self_reported_info: formData,
              ai_handoff_reason: 'direct_request',
              chat_transcript: messages.map(m => ({ role: m.role, content: m.content })),
              payment_method: formData.paymentMethod || 'monnify_transfer',
              payment_status: 'held',
            })
            .select('id')
            .maybeSingle();

          if (insertError) throw insertError;
          if (inserted?.id) {
            setEscalatedConsultationId(inserted.id);
          }
        }
      }

      const escalationMsg: Message = {
        id: Date.now().toString(), role: 'model',
        content: "I'm connecting you to a licensed doctor now. Your chat history and symptoms have been shared with them. Open the live consultation room whenever you are ready.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, escalationMsg]);
      setEscalated(true);
      toast({ title: 'Doctor Queue Updated', description: 'You have been added to the consultation queue.' });

    } catch (error) {
      console.error("Escalation error:", error);
      toast({ title: 'Error', description: 'Could not connect you to a doctor. Please try again.', variant: 'destructive' });
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = async () => {
    const messageText = input.trim();
    if (!messageText || isSending || escalated) return;

    const userMessage: Message = {
      id: Date.now().toString(), role: 'user',
      content: messageText, timestamp: new Date(),
      senderName: profile?.full_name ?? 'You'
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');

    const wantsDoctor = doctorIntentPhrases.some(p => messageText.toLowerCase().includes(p));
    if (wantsDoctor) { await escalateToDoctor("direct_request"); return; }

    const hasRedFlag = redFlagKeywords.some(k => messageText.toLowerCase().includes(k));
    if (hasRedFlag) { await escalateToDoctor("emergency"); return; }

    setIsSending(true);
    try {
      const result = await getHealthConsultation([...messages, userMessage], []);
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(), role: 'model',
        content: result.text, timestamp: new Date()
      };
      setMessages(prev => [...prev, aiMessage]);

      if (result.isReadyForResolution) {
        await escalateToDoctor("ai_suggested");
      }
    } catch (error) {
      console.error("Error:", error);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(), role: 'model',
        content: "I'm having trouble connecting. Please try again.", timestamp: new Date()
      }]);
    }
    setIsSending(false);
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <div className="flex h-[calc(100vh-11rem)] flex-col overflow-hidden rounded-xl border border-border bg-card">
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
      <div className="flex h-[calc(100vh-11rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border bg-white px-5 py-3.5">
          <div>
            <h1 className="text-base font-medium text-foreground">AI symptom check</h1>
            <p className="text-xs text-muted-foreground">
              Describe symptoms first, then escalate to a licensed physician when ready.
            </p>
          </div>
          {!escalated && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => escalateToDoctor("direct_request")}
              className="shrink-0"
            >
              <Phone size={14} className="mr-1.5" strokeWidth={1.6} />
              Request doctor
            </Button>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto bg-background/60 p-5">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex max-w-[85%] gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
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
                  className={`rounded-xl px-4 py-3 text-left text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border bg-card text-foreground'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>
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
          <div className="space-y-3 border-t border-emerald-200 bg-emerald-50/70 p-4 text-center">
            <p className="text-sm font-medium text-emerald-950">
              Your intake is queued for an available physician.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                size="sm"
                onClick={() =>
                  navigate('/consultation', {
                    state: escalatedConsultationId ? { consultationId: escalatedConsultationId } : undefined,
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
          <div className="flex items-center gap-2.5 border-t border-border bg-white p-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Describe your symptoms or duration"
              className="h-10 w-full rounded-lg border border-input bg-background px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/20 placeholder:text-muted-foreground"
            />
            <Button
              type="button"
              onClick={handleSend}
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
