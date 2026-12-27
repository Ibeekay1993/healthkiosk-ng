import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Bot, Phone, Send, Stethoscope, User } from "lucide-react";
import type { ConsultationMessage, ConsultationStage } from "@/services/api/consultation.service";

interface ConsultationChatPanelProps {
  isDoctorUser: boolean;
  stage: ConsultationStage;
  doctorInfo: { name: string; specialty?: string } | null;
  patientName: string;
  messages: ConsultationMessage[];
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
  input,
  isLoading,
  messagesEndRef,
  onInputChange,
  onSend,
  onDoctorHandoff,
}: ConsultationChatPanelProps) {
  return (
    <Card className="flex h-[calc(100dvh-11.5rem)] min-h-[380px] max-h-[680px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs">
      <div className="flex flex-col justify-between gap-3 border-b border-border bg-white px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#465A63]">
            {stage === "live-chat" || isDoctorUser ? (
              <Stethoscope size={18} strokeWidth={1.5} />
            ) : (
              <Bot size={18} strokeWidth={1.5} />
            )}
          </div>
          <div>
            <h1 className="text-base font-medium text-foreground sm:text-lg">
              {isDoctorUser
                ? `Consulting ${patientName}`
                : stage === "live-chat" && doctorInfo
                  ? `Dr. ${doctorInfo.name}`
                  : "Clinical consultation room"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {isDoctorUser
                ? "Encrypted clinical messaging and session record"
                : stage === "live-chat" && doctorInfo
                  ? doctorInfo.specialty || "General practitioner"
                  : "Triage intake and verified Nigerian doctor queue"}
            </p>
          </div>
        </div>

        {!isDoctorUser && stage === "ai-triage" && (
          <Button size="sm" onClick={onDoctorHandoff} disabled={isLoading} className="shrink-0">
            <Phone size={16} strokeWidth={1.5} className="mr-1.5" /> Move to doctor
          </Button>
        )}
      </div>

      <CardContent className="flex-1 space-y-4 overflow-y-auto bg-background/60 p-5">
        {messages.map((message) => {
          const isSelf = message.sender === (isDoctorUser ? "doctor" : "patient");
          return (
            <div key={message.id} className={`flex ${isSelf ? "justify-end" : "justify-start"}`}>
              <div className={`flex max-w-[85%] gap-3 ${isSelf ? "flex-row-reverse" : "flex-row"}`}>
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
                    <User size={16} strokeWidth={1.5} />
                  ) : message.sender === "doctor" ? (
                    <Stethoscope size={16} strokeWidth={1.5} />
                  ) : (
                    <Bot size={16} strokeWidth={1.5} />
                  )}
                </div>
                <div
                  className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    isSelf
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.text}</p>
                  <p
                    className={`mt-1.5 font-mono text-[11px] ${
                      isSelf ? "text-primary-foreground/75" : "text-muted-foreground"
                    }`}
                  >
                    {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="flex justify-start">
            <div className="rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
              Processing message...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </CardContent>

      <div className="border-t border-border bg-white p-4">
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
                : stage === "ai-triage"
                  ? "Describe your symptoms"
                  : stage === "doctor-assigned"
                    ? "Add notes while waiting for your doctor"
                    : `Message Dr. ${doctorInfo?.name || "your doctor"}`
            }
            disabled={isLoading || stage === "consultation-ended"}
            className="h-10 rounded-lg text-sm"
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
        <p className="mt-2 text-center text-xs text-muted-foreground">
          {stage === "ai-triage"
            ? "Triage gathers intake notes before connecting you to a verified doctor."
            : stage === "doctor-assigned"
              ? "Queued for doctor review. Verified doctors see your intake immediately."
              : "Encrypted session. Messages synchronize in real time."}
        </p>
      </div>
    </Card>
  );
}
