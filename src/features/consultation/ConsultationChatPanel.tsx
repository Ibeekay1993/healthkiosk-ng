import { useState, type RefObject } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Bot, ChevronDown, ChevronUp, Phone, Send, Stethoscope, User } from "lucide-react";
import type {
  AiTranscriptEntry,
  ConsultationMessage,
  ConsultationStage,
} from "@/services/api/consultation.service";

interface ConsultationChatPanelProps {
  isDoctorUser: boolean;
  stage: ConsultationStage;
  doctorInfo: { name: string; specialty?: string } | null;
  patientName: string;
  messages: ConsultationMessage[];
  aiSummary?: string | null;
  aiRecommendedSpecialty?: string | null;
  aiSeverity?: string | null;
  aiTranscript?: AiTranscriptEntry[];
  isSummarizingAi?: boolean;
  onGenerateAiSummary?: () => void;
  input: string;
  isLoading: boolean;
  messagesEndRef: RefObject<HTMLDivElement>;
  onInputChange: (val: string) => void;
  onSend: () => void;
  onDoctorHandoff: () => void;
}

export function ConsultationChatPanel({
  isDoctorUser,
  stage,
  doctorInfo,
  patientName,
  messages,
  aiSummary,
  aiRecommendedSpecialty,
  aiSeverity,
  aiTranscript = [],
  isSummarizingAi = false,
  onGenerateAiSummary,
  input,
  isLoading,
  messagesEndRef,
  onInputChange,
  onSend,
  onDoctorHandoff,
}: ConsultationChatPanelProps) {
  const [showSummaryMobile, setShowSummaryMobile] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const hasHandoffContext = Boolean(aiSummary || aiTranscript.length > 0);

  return (
    <div
      className={
        hasHandoffContext
          ? "grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-start"
          : "block"
      }
    >
      {/* Separate AI triage summary & transcript card (collapsed on mobile, side rail on desktop) */}
      {hasHandoffContext && (
        <Card className="overflow-hidden rounded-xl border border-[#B7CCD3] bg-white shadow-xs">
          <div className="flex items-center justify-between gap-2 border-b border-[#B7CCD3] bg-[#F4F8F9] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <Bot size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
              <h2 className="truncate text-sm font-medium text-[#0C1A21]">
                AI triage summary
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowSummaryMobile((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#B7CCD3] bg-white px-2.5 py-1 text-xs font-medium text-[#0C1A21] hover:border-[#0B5F73] lg:hidden"
            >
              {showSummaryMobile ? "Hide" : "Show"}
              {showSummaryMobile ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          </div>

          <div
            className={`${showSummaryMobile ? "block" : "hidden"} space-y-3 p-4 lg:block`}
          >
            {(aiRecommendedSpecialty || aiSeverity) && (
              <div className="flex flex-wrap gap-1.5">
                {aiRecommendedSpecialty && (
                  <span className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2 py-0.5 text-xs font-medium text-[#263840]">
                    {aiRecommendedSpecialty}
                  </span>
                )}
                {aiSeverity && (
                  <span className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2 py-0.5 text-xs font-medium capitalize text-[#263840]">
                    {aiSeverity}
                  </span>
                )}
              </div>
            )}

            {aiSummary && (
              <p className="w-full break-words text-sm leading-relaxed text-[#263840]">
                {aiSummary}
              </p>
            )}

            {(aiTranscript.length > 0 || (isDoctorUser && onGenerateAiSummary)) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {isDoctorUser && aiTranscript.length > 0 && onGenerateAiSummary && (
                  <button
                    type="button"
                    onClick={onGenerateAiSummary}
                    disabled={isSummarizingAi}
                    className="inline-flex items-center rounded-md border border-[#B7CCD3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#0B5F73] hover:border-[#0B5F73] disabled:opacity-60"
                  >
                    {isSummarizingAi ? "Summarizing..." : "Summarize chat"}
                  </button>
                )}
                {aiTranscript.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-1.5 text-xs font-medium text-[#0C1A21] hover:border-[#0B5F73]"
                  >
                    {showTranscript ? "Hide AI chat" : `View AI chat (${aiTranscript.length})`}
                    {showTranscript ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                )}
              </div>
            )}

            {showTranscript && aiTranscript.length > 0 && (
              <div className="max-h-60 space-y-2.5 overflow-y-auto rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                {aiTranscript.map((entry, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-[#B7CCD3]/70 bg-white px-2.5 py-2 text-xs leading-relaxed"
                  >
                    <p className="mb-0.5 font-medium text-[#0B5F73]">
                      {entry.role === "user" ? "Patient" : "AI assistant"}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-[#263840]">
                      {entry.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Dedicated Doctor–Patient Consultation Room */}
      <Card className="flex h-[calc(100dvh-12rem)] min-h-[420px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs sm:h-[calc(100dvh-9.75rem)]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-white px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#DDECEF]/60 text-[#0B5F73]">
              <Stethoscope size={17} strokeWidth={1.6} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-medium text-[#0C1A21] sm:text-base">
                {isDoctorUser
                  ? patientName
                  : stage === "live-chat" && doctorInfo
                    ? `Dr. ${doctorInfo.name}`
                    : "Doctor consultation room"}
              </h1>
              <p className="truncate text-xs text-[#465A63]">
                {isDoctorUser
                  ? "Direct doctor–patient messaging"
                  : stage === "live-chat" && doctorInfo
                    ? doctorInfo.specialty || "General practitioner"
                    : "Direct chat with your verified doctor"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!isDoctorUser && (
              <Button asChild size="sm" variant="ghost" className="h-8 px-2.5 text-xs text-[#465A63]">
                <Link to="/chat">
                  <Bot size={14} strokeWidth={1.6} className="mr-1" />
                  AI triage
                </Link>
              </Button>
            )}
            {!isDoctorUser && stage === "ai-triage" && (
              <Button size="sm" onClick={onDoctorHandoff} disabled={isLoading} className="h-8 shrink-0">
                <Phone size={14} strokeWidth={1.6} className="mr-1.5" /> Move to doctor
              </Button>
            )}
          </div>
        </div>

        <CardContent className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-background/60 p-4 sm:p-5">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 text-center text-sm text-[#465A63]">
              <Stethoscope size={22} strokeWidth={1.5} className="text-[#0B5F73]" />
              <p className="font-medium text-[#0C1A21]">
                {stage === "doctor-assigned"
                  ? "Waiting for a doctor to join"
                  : "Start your doctor conversation"}
              </p>
              <p className="max-w-sm text-xs">
                {hasHandoffContext
                  ? "Your AI triage summary is attached alongside this room. Add any follow-up notes below."
                  : "Messages here go directly between you and your assigned doctor."}
              </p>
            </div>
          ) : (
            messages.map((message) => {
              const isSelf = message.sender === (isDoctorUser ? "doctor" : "patient");
              return (
                <div key={message.id} className={`flex ${isSelf ? "justify-end" : "justify-start"}`}>
                  <div className={`flex max-w-[88%] gap-2.5 sm:max-w-[78%] ${isSelf ? "flex-row-reverse" : "flex-row"}`}>
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        message.sender === "doctor"
                          ? "border-[#B7CCD3] bg-[#DDECEF] text-[#0C1A21]"
                          : isSelf
                            ? "border-primary/25 bg-accent text-accent-foreground"
                            : "border-border bg-white text-muted-foreground"
                      }`}
                    >
                      {message.sender === "patient" ? (
                        <User size={15} strokeWidth={1.5} />
                      ) : message.sender === "doctor" ? (
                        <Stethoscope size={15} strokeWidth={1.5} />
                      ) : (
                        <Bot size={15} strokeWidth={1.5} />
                      )}
                    </div>
                    <div
                      className={`min-w-0 rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        isSelf
                          ? "bg-primary text-primary-foreground"
                          : "border border-border bg-card text-foreground"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.text}</p>
                      <p
                        className={`mt-1 font-mono text-[11px] ${
                          isSelf ? "text-primary-foreground/75" : "text-muted-foreground"
                        }`}
                      >
                        {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {isLoading && (
            <div className="flex justify-start">
              <div className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs text-muted-foreground">
                Processing message...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </CardContent>

        <div className="shrink-0 border-t border-border bg-white p-3 sm:p-4">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSend();
                }
              }}
              placeholder={
                isDoctorUser
                  ? `Message ${patientName}`
                  : stage === "doctor-assigned"
                    ? "Add notes while waiting for your doctor"
                    : `Message Dr. ${doctorInfo?.name || "your doctor"}`
              }
              disabled={isLoading || stage === "consultation-ended"}
              className="h-10 rounded-lg text-base sm:text-sm"
            />
            <Button
              onClick={onSend}
              disabled={isLoading || !input.trim() || stage === "consultation-ended"}
              size="icon"
              aria-label="Send message"
              className="h-10 w-10 shrink-0 rounded-lg"
            >
              <Send size={16} strokeWidth={1.5} />
            </Button>
          </div>
          <p className="mt-1.5 text-center text-[11px] text-muted-foreground sm:text-xs">
            {stage === "doctor-assigned"
              ? "Queued for doctor review."
              : "Encrypted doctor–patient messaging synchronized in real time."}
          </p>
        </div>
      </Card>
    </div>
  );
}
