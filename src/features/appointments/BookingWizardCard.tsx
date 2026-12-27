import React from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  Search,
  Stethoscope,
  User,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import {
  APPOINTMENT_TIME_SLOTS,
  type DoctorOption,
} from "@/services/api/appointments.service";
import { SPECIALIZATIONS } from "@/features/appointments/appointmentSpecialties";

interface BookingWizardCardProps {
  step: number;
  selectedSpecialty: string | null;
  selectedDoctor: string | null;
  selectedDate: string;
  selectedTime: string | null;
  hasExactSpecialtyMatch: boolean;
  availableDoctors: DoctorOption[];
  selectedDoctorDetails: DoctorOption | null;
  useAiHelp: boolean;
  aiSymptomInput: string;
  isAiLoading: boolean;
  aiRecommendation: string | null;
  aiError: string | null;
  isBooking: boolean;
  onSetStep: (step: number) => void;
  onSelectSpecialty: (spec: string) => void;
  onSelectDoctor: (doctorId: string) => void;
  onSelectDate: (date: string) => void;
  onSelectTime: (slot: string) => void;
  onToggleAiHelp: () => void;
  onChangeAiSymptoms: (text: string) => void;
  onRunAiRecommend: () => void;
  onStartTriage: () => void;
  onConfirmBook: () => void;
}

export function BookingWizardCard({
  step,
  selectedSpecialty,
  selectedDoctor,
  selectedDate,
  selectedTime,
  hasExactSpecialtyMatch,
  availableDoctors,
  selectedDoctorDetails,
  useAiHelp,
  aiSymptomInput,
  isAiLoading,
  aiRecommendation,
  aiError,
  isBooking,
  onSetStep,
  onSelectSpecialty,
  onSelectDoctor,
  onSelectDate,
  onSelectTime,
  onToggleAiHelp,
  onChangeAiSymptoms,
  onRunAiRecommend,
  onStartTriage,
  onConfirmBook,
}: BookingWizardCardProps) {
  return (
    <Card className="rounded-xl border border-border bg-card shadow-xs">
      <CardContent className="p-6">
        <div className="mb-6 flex items-center gap-1.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full ${idx <= step ? "bg-primary" : "bg-border"}`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
                <Search size={16} strokeWidth={1.5} className="text-[#465A63]" />
                Step 1: Choose specialty
              </h2>
              <button
                type="button"
                onClick={onToggleAiHelp}
                className="text-xs font-medium text-[#0B5F73] hover:underline"
              >
                {useAiHelp ? "Hide intake helper" : "Need specialty help?"}
              </button>
            </div>

            {useAiHelp && (
              <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
                <textarea
                  value={aiSymptomInput}
                  onChange={(e) => onChangeAiSymptoms(e.target.value)}
                  placeholder="Describe symptoms (e.g. persistent fever and headache)"
                  className="h-20 w-full rounded-lg border border-input bg-white p-3 text-sm outline-none focus:border-primary"
                />
                <Button size="sm" onClick={onRunAiRecommend} disabled={isAiLoading}>
                  {isAiLoading ? <Loader2 size={14} className="animate-spin" /> : "Suggest specialty"}
                </Button>
                {aiRecommendation && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#0C1A21]">
                    <CheckCircle2 size={14} strokeWidth={1.5} className="text-[#465A63]" />
                    Recommended: {aiRecommendation}
                  </p>
                )}
                {aiError && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                    <AlertCircle size={14} strokeWidth={1.5} className="text-current" />
                    {aiError}
                  </p>
                )}
              </div>
            )}

            <Select onValueChange={onSelectSpecialty} value={selectedSpecialty || undefined}>
              <SelectTrigger className="h-11 w-full text-sm">
                {selectedSpecialty ? (
                  <div className="flex items-center gap-2">
                    {React.createElement(
                      SPECIALIZATIONS.find((s) => s.id === selectedSpecialty || s.name === selectedSpecialty)?.icon || Stethoscope,
                      { size: 16, strokeWidth: 1.5, className: "text-[#465A63]" },
                    )}
                    <span>{SPECIALIZATIONS.find((s) => s.id === selectedSpecialty)?.name || selectedSpecialty}</span>
                  </div>
                ) : (
                  <span className="text-muted-foreground">Select clinical specialty</span>
                )}
              </SelectTrigger>
              <SelectContent>
                {SPECIALIZATIONS.map((spec) => (
                  <SelectItem key={spec.id} value={spec.id}>
                    <div className="flex items-center gap-2">
                      <spec.icon size={16} strokeWidth={1.5} className="text-[#465A63]" />
                      <span>{spec.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={() => onSetStep(2)} disabled={!selectedSpecialty} className="h-10 w-full">
              Continue <ArrowRight size={16} strokeWidth={1.5} className="ml-1.5" />
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="flex items-center gap-2 text-base font-medium text-[#0C1A21]">
              <User size={16} strokeWidth={1.5} className="text-[#465A63]" />
              Step 2: Doctor &amp; slot
            </h2>

            {!hasExactSpecialtyMatch && availableDoctors.length > 0 && (
              <p className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-2 text-sm text-[#263840]">
                No verified {selectedSpecialty === "General Physician" ? "General Doctor" : selectedSpecialty || "specialty"} specialist is listed right now — showing all available verified doctors.
              </p>
            )}

            {availableDoctors.length === 0 ? (
              <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-4 text-sm text-[#263840]">
                <p className="font-medium text-[#0C1A21]">No verified doctors are currently listed</p>
                <p className="mt-1">
                  Start live triage intake so our medical queue can review your case and assign a verified doctor.
                </p>
                <Button
                  size="sm"
                  type="button"
                  onClick={onStartTriage}
                  className="mt-3 bg-[#0B5F73] text-white hover:bg-[#094D5E]"
                >
                  Start triage consultation
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {availableDoctors.map((doc) => {
                  const active = selectedDoctor === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => onSelectDoctor(doc.id)}
                      className={`rounded-lg border p-3.5 text-left transition-colors ${
                        active
                          ? "border-[#0B5F73] bg-[#DDECEF]"
                          : "border-[#B7CCD3] bg-white hover:border-[#0B5F73]"
                      }`}
                    >
                      <p className="text-sm font-medium text-[#0C1A21]">{doc.name}</p>
                      <p className="mt-0.5 text-sm text-[#465A63]">
                        {doc.specialization} · {doc.experienceLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            <div className={`space-y-3 ${!selectedDoctor ? "pointer-events-none opacity-45" : ""}`}>
              <div className="space-y-1.5">
                <label htmlFor="apt-date" className="block text-sm font-medium text-foreground">
                  Date
                </label>
                <input
                  id="apt-date"
                  type="date"
                  min={new Date().toISOString().split("T")[0]}
                  value={selectedDate}
                  onChange={(e) => onSelectDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {APPOINTMENT_TIME_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => onSelectTime(slot)}
                    className={`h-9 rounded-lg border font-mono text-xs transition-clinical ${
                      selectedTime === slot
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-white text-secondary-foreground hover:bg-muted/40"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 border-t border-border pt-4">
              <Button variant="outline" onClick={() => onSetStep(1)} className="h-10 flex-1">
                <ChevronLeft size={16} strokeWidth={1.5} className="mr-1.5" /> Back
              </Button>
              <Button onClick={() => onSetStep(3)} disabled={!selectedTime} className="h-10 flex-[2]">
                Review booking <ArrowRight size={16} strokeWidth={1.5} className="ml-1.5" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <CheckCircle2 size={16} strokeWidth={1.5} className="text-[#465A63]" />
              Step 3: Review &amp; confirm
            </h2>

            <div className="divide-y divide-border rounded-lg border border-border bg-background/60 text-sm">
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Specialty</span>
                <span className="font-medium text-foreground">
                  {selectedSpecialty === "General Physician" ? "General Doctor" : selectedSpecialty}
                </span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Doctor</span>
                <span className="font-medium text-foreground">{selectedDoctorDetails?.name}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Date</span>
                <span className="font-mono text-foreground">{selectedDate}</span>
              </div>
              <div className="flex justify-between px-4 py-3">
                <span className="text-muted-foreground">Time</span>
                <span className="font-mono text-foreground">{selectedTime}</span>
              </div>
            </div>

            <div className="flex gap-3 border-t border-border pt-4">
              <Button variant="outline" onClick={() => onSetStep(2)} className="h-10 flex-1">
                <ChevronLeft size={16} strokeWidth={1.5} className="mr-1.5" /> Back
              </Button>
              <Button onClick={onConfirmBook} disabled={isBooking} className="h-10 flex-[2]">
                {isBooking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm booking"}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
