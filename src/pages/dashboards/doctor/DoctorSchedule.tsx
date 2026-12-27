import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Calendar, ClipboardList, FileText, Loader2, User, Video } from 'lucide-react';
import { format, isFuture, isPast, parseISO } from 'date-fns';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

interface DoctorAppointmentRow {
  id: string;
  patient_id: string;
  appointment_date: string | null;
  status: string | null;
  patients?: { id?: string; full_name?: string | null } | null;
}

const DoctorSchedule: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [allAppointments, setAllAppointments] = useState<DoctorAppointmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');

  useEffect(() => {
    if (authLoading || !user) return;

    const fetchAppointments = async () => {
      setLoading(true);
      try {
        const { data: doctorData } = await supabase
          .from('doctors')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (doctorData) {
          setDoctorId(doctorData.id);
          const { data: appointmentData, error } = await supabase
            .from('appointments')
            .select('id, patient_id, appointment_date, status, patients(id, full_name)')
            .eq('doctor_id', doctorData.id)
            .order('appointment_date', { ascending: true });

          if (error) throw error;
          setAllAppointments((appointmentData as DoctorAppointmentRow[]) || []);
        }
      } catch (error) {
        console.error('Error fetching appointments:', error);
      } finally {
        setLoading(false);
      }
    };

    void fetchAppointments();
  }, [user, authLoading]);

  const upcomingRows = allAppointments.filter(
    (app) => Boolean(app.appointment_date) && isFuture(parseISO(app.appointment_date!)),
  );
  const pastRows = allAppointments
    .filter((app) => Boolean(app.appointment_date) && isPast(parseISO(app.appointment_date!)))
    .reverse();

  const appointments = view === 'upcoming' ? upcomingRows : pastRows;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Schedule"
        description="Patient consultation bookings linked to records and prescribing."
        actions={
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/doctor')}>
              Practice queue
            </Button>
            <Button size="sm" onClick={() => navigate('/consultation')}>
              Open room
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B7CCD3] bg-white px-3 py-2.5">
        <div className="inline-flex gap-1 rounded-lg bg-[#F4F8F9] p-1">
          {([
            { id: 'upcoming' as const, label: `Upcoming (${upcomingRows.length})` },
            { id: 'past' as const, label: `Past (${pastRows.length})` },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-clinical ${
                view === tab.id
                  ? 'bg-[#0B5F73] text-white'
                  : 'text-[#263840] hover:text-[#0C1A21]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-sm font-medium text-[#465A63]">
          {allAppointments.length} total bookings
        </span>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="animate-spin text-[#0B5F73]" size={26} />
        </div>
      ) : appointments.length > 0 ? (
        <div className="space-y-2.5">
          {appointments.map((app) => {
            const linkedPatientId = app.patients?.id || app.patient_id;
            const linkedPatientName = app.patients?.full_name || 'Patient';
            return (
              <Card key={app.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                    <p className="flex items-center gap-2 text-sm font-medium text-[#0C1A21]">
                      <User size={15} strokeWidth={1.6} className="shrink-0 text-[#465A63]" />
                      <span className="truncate">{linkedPatientName}</span>
                    </p>
                    <StatusBadge
                      tone={app.status === 'confirmed' || app.status === 'scheduled' ? 'active' : 'neutral'}
                      label={app.status || 'scheduled'}
                    />
                  </div>
                  {app.appointment_date && (
                    <p className="flex items-center gap-2 font-mono text-sm text-[#465A63]">
                      <Calendar size={14} strokeWidth={1.6} className="shrink-0" />
                      <span>{format(parseISO(app.appointment_date), 'EEE, MMM d · p')}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 sm:flex sm:shrink-0 sm:items-center">
                  {linkedPatientId && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          navigate(`/reports?patientId=${encodeURIComponent(linkedPatientId)}`, {
                            state: { patientId: linkedPatientId, patientName: linkedPatientName },
                          })
                        }
                      >
                        <FileText size={14} strokeWidth={1.6} className="mr-1.5 hidden sm:inline" />
                        Record
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          navigate(`/dashboards/doctor/prescribe?patientId=${encodeURIComponent(linkedPatientId)}`, {
                            state: {
                              patientId: linkedPatientId,
                              patientName: linkedPatientName,
                              doctorId: doctorId || undefined,
                              type: 'prescription',
                            },
                          })
                        }
                      >
                        <ClipboardList size={14} strokeWidth={1.6} className="mr-1.5 hidden sm:inline" />
                        Prescribe
                      </Button>
                    </>
                  )}
                  <Button size="sm" onClick={() => navigate('/consultation')}>
                    <Video size={14} strokeWidth={1.6} className="mr-1.5 hidden sm:inline" />
                    Join
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={Calendar}
          title={view === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'}
          description="Booked patient visits will appear here once scheduled."
        />
      )}
    </div>
  );
};

export default DoctorSchedule;
