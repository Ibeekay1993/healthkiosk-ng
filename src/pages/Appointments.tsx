import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { recommendSpecialty } from "@/services/geminiService";
import { PageHeader } from "@/components/clinical/PageHeader";
import {
  AppointmentsService,
  type AppointmentRecord,
  type DoctorOption,
} from "@/services/api/appointments.service";
import { BookingWizardCard } from "@/features/appointments/BookingWizardCard";
import { SPECIALIZATIONS } from "@/features/appointments/appointmentSpecialties";
import { UpcomingAppointmentsList } from "@/features/appointments/UpcomingAppointmentsList";

const Appointments: React.FC = () => {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const [upcomingAppointments, setUpcomingAppointments] = useState<AppointmentRecord[]>([]);
  const [doctors, setDoctors] = useState<DoctorOption[]>([]);

  const [step, setStep] = useState(1);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [isBooking, setIsBooking] = useState(false);
  const [isConfirmationOpen, setIsConfirmationOpen] = useState(false);

  const [useAiHelp, setUseAiHelp] = useState(false);
  const [aiSymptomInput, setAiSymptomInput] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiRecommendation, setAiRecommendation] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAppointments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await AppointmentsService.fetchBookingContext(user.id);
      setUpcomingAppointments(res.upcomingAppointments);
      setDoctors(res.doctors);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    void fetchAppointments();
  }, [user, authLoading, fetchAppointments]);

  const resetBooking = () => {
    setStep(1);
    setSelectedSpecialty(null);
    setSelectedDoctor(null);
    setSelectedTime(null);
    setAiRecommendation(null);
    setAiError(null);
    setUseAiHelp(false);
  };

  const handleAiRecommend = async () => {
    if (!aiSymptomInput.trim()) return;
    setIsAiLoading(true);
    setAiError(null);
    setAiRecommendation(null);
    try {
      const rec = await recommendSpecialty(aiSymptomInput);
      if (SPECIALIZATIONS.find((s) => s.id === rec)) {
        setAiRecommendation(rec);
        setSelectedSpecialty(rec);
        setSelectedDoctor(null);
      } else {
        setAiError("Could not determine specialty automatically. Choose one below.");
      }
    } catch {
      setAiError("Specialty assistant unavailable.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const specialtyMatches = useMemo(() => {
    const spec = (selectedSpecialty || "General Physician").trim().toLowerCase();
    return doctors.filter((d) => {
      const docSpec = d.specialization.trim().toLowerCase();
      if (spec === "general physician" && (docSpec === "general physician" || docSpec === "general doctor")) {
        return true;
      }
      return docSpec === spec;
    });
  }, [doctors, selectedSpecialty]);

  const hasExactSpecialtyMatch = specialtyMatches.length > 0;
  const availableDoctors = hasExactSpecialtyMatch ? specialtyMatches : doctors;

  const selectedDoctorDetails = useMemo(
    () => availableDoctors.find((d) => d.id === selectedDoctor) || null,
    [availableDoctors, selectedDoctor],
  );

  const handleBook = async () => {
    if (!selectedDoctor || !selectedDate || !selectedTime || !user) return;
    setIsBooking(true);
    try {
      await AppointmentsService.createAppointment({
        userId: user.id,
        fallbackFullName: profile?.full_name || user.email?.split("@")[0] || "Patient",
        doctorId: selectedDoctor,
        doctorName: selectedDoctorDetails?.name || "Assigned doctor",
        appointmentDate: selectedDate,
        appointmentTime: selectedTime,
      });
      setIsConfirmationOpen(true);
      void fetchAppointments();
    } finally {
      setIsBooking(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Book a consultation"
        description="Schedule a session with a verified specialist or request the next available on-call doctor."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BookingWizardCard
            step={step}
            selectedSpecialty={selectedSpecialty}
            selectedDoctor={selectedDoctor}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            hasExactSpecialtyMatch={hasExactSpecialtyMatch}
            availableDoctors={availableDoctors}
            selectedDoctorDetails={selectedDoctorDetails}
            useAiHelp={useAiHelp}
            aiSymptomInput={aiSymptomInput}
            isAiLoading={isAiLoading}
            aiRecommendation={aiRecommendation}
            aiError={aiError}
            isBooking={isBooking}
            onSetStep={setStep}
            onSelectSpecialty={(value) => {
              setSelectedSpecialty(value);
              setSelectedDoctor(null);
            }}
            onSelectDoctor={setSelectedDoctor}
            onSelectDate={setSelectedDate}
            onSelectTime={setSelectedTime}
            onToggleAiHelp={() => setUseAiHelp((prev) => !prev)}
            onChangeAiSymptoms={setAiSymptomInput}
            onRunAiRecommend={() => void handleAiRecommend()}
            onStartTriage={() => navigate("/consultation")}
            onConfirmBook={() => void handleBook()}
          />
        </div>

        <UpcomingAppointmentsList
          appointments={upcomingAppointments}
          onJoinConsultation={() => navigate("/consultation")}
        />
      </div>

      <Dialog open={isConfirmationOpen} onOpenChange={setIsConfirmationOpen}>
        <DialogContent className="rounded-xl border border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg font-medium">Appointment scheduled</DialogTitle>
            <DialogDescription>Your consultation slot is confirmed.</DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border rounded-lg border border-border text-sm">
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-muted-foreground">Specialty</span>
              <span className="font-medium">{selectedSpecialty}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-muted-foreground">Doctor</span>
              <span className="font-medium">{selectedDoctorDetails?.name}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span className="text-muted-foreground">Date &amp; time</span>
              <span className="font-mono">
                {selectedDate} · {selectedTime}
              </span>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsConfirmationOpen(false);
                navigate("/dashboards/patient");
                resetBooking();
              }}
              className="flex-1"
            >
              Open dashboard
            </Button>
            <Button
              onClick={() => {
                setIsConfirmationOpen(false);
                resetBooking();
              }}
              className="flex-1"
            >
              Book another
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Appointments;
