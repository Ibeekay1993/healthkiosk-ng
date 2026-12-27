import { Calendar as CalendarIcon, Clock, Video } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";
import type { AppointmentRecord } from "@/services/api/appointments.service";

interface UpcomingAppointmentsListProps {
  appointments: AppointmentRecord[];
  onJoinConsultation: () => void;
}

export function UpcomingAppointmentsList({
  appointments,
  onJoinConsultation,
}: UpcomingAppointmentsListProps) {
  return (
    <Card className="h-fit rounded-xl border border-border bg-card shadow-xs">
      <CardHeader className="border-b border-border px-5 py-4">
        <CardTitle className="text-base font-medium text-foreground">Upcoming sessions</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {appointments.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={CalendarIcon} title="No appointments booked" />
          </div>
        ) : (
          <div className="divide-y divide-border">
            {appointments.map((apt) => (
              <div key={apt.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {apt.doctor_name || "Assigned physician"}
                    </p>
                    <p className="mt-0.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                      <Clock size={14} strokeWidth={1.5} /> {apt.appointment_date} · {apt.appointment_time}
                    </p>
                  </div>
                  <StatusBadge tone="active" label={apt.status || "scheduled"} />
                </div>
                <Button variant="outline" size="sm" className="h-8 w-full text-xs" onClick={onJoinConsultation}>
                  <Video size={14} strokeWidth={1.5} className="mr-1.5" /> Join consultation
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
