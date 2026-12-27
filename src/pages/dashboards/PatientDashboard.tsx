import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePatientDashboardData } from '@/hooks/use-healthkiosk-data';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  Activity,
  ArrowRight,
  Calendar,
  Droplets,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Pill,
  Send,
  Thermometer,
  Video,
} from 'lucide-react';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

interface VitalDisplay {
  label: string;
  value: string;
  unit: string;
  icon: React.ElementType;
  warning: boolean;
}

const PatientDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [consultationInProgress, setConsultationInProgress] = useState(false);

  const { data: dashboardData, isLoading: queryLoading } = usePatientDashboardData(user?.id);

  const patientId = dashboardData?.patientId || null;
  const appointments = dashboardData?.appointments || [];
  const consultationCount = dashboardData?.consultationCount || 0;
  const prescriptionCount = dashboardData?.prescriptionCount || 0;

  const rawVitals = dashboardData?.vitals || [];
  const vitals: VitalDisplay[] = [];
  if (rawVitals.length > 0) {
    const latest = rawVitals[0];
    if (latest.blood_pressure) {
      vitals.push({ label: 'Blood pressure', value: latest.blood_pressure, unit: 'mmHg', icon: Droplets, warning: false });
    }
    if (latest.temperature) {
      vitals.push({
        label: 'Temperature',
        value: `${latest.temperature}`,
        unit: '°C',
        icon: Thermometer,
        warning: latest.temperature > 37.5,
      });
    }
    if (latest.spo2) {
      vitals.push({
        label: 'Oxygen (SpO2)',
        value: `${latest.spo2}`,
        unit: '%',
        icon: Activity,
        warning: latest.spo2 < 95,
      });
    }
  }

  const [vitalsInput, setVitalsInput] = useState({ bp: '', temp: '', spo2: '' });
  const [submittingVitals, setSubmittingVitals] = useState(false);

  const handleStartConsultation = async () => {
    if (!user?.id) {
      navigate('/login');
      return;
    }
    setConsultationInProgress(true);
    try {
      let resolvedPatientId = patientId;
      if (!resolvedPatientId) {
        const { data: existingPatient } = await supabase
          .from('patients')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (existingPatient?.id) {
          resolvedPatientId = existingPatient.id;
        } else {
          const { data: newPatient, error: patientErr } = await supabase
            .from('patients')
            .insert({
              user_id: user.id,
              full_name: profile?.full_name || user.email?.split('@')[0] || 'Patient',
            })
            .select('id')
            .maybeSingle();

          if (patientErr) throw patientErr;
          resolvedPatientId = newPatient?.id || null;
        }
      }

      if (!resolvedPatientId) {
        navigate('/pre-consultation');
        return;
      }

      const { data, error } = await supabase
        .from('consultations')
        .insert({ patient_id: resolvedPatientId, status: 'pending' })
        .select()
        .maybeSingle();

      if (error || !data) {
        navigate('/pre-consultation');
        return;
      }

      queryClient.invalidateQueries({ queryKey: ['patientDashboard', user.id] });
      navigate('/pre-consultation', { state: { consultation: data } });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Opening pre-consultation intake.';
      toast({ title: 'Consultation intake', description: message });
      navigate('/pre-consultation');
    } finally {
      setConsultationInProgress(false);
    }
  };

  const handleSubmitVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !user) {
      toast({ title: 'Missing patient record', description: 'Complete onboarding profile first.', variant: 'destructive' });
      return;
    }
    if (!vitalsInput.bp && !vitalsInput.temp && !vitalsInput.spo2) {
      toast({ title: 'No values entered', description: 'Enter at least one vital sign.', variant: 'destructive' });
      return;
    }
    setSubmittingVitals(true);
    try {
      const { error } = await supabase.from('vitals').insert({
        patient_id: patientId,
        blood_pressure: vitalsInput.bp || null,
        temperature: vitalsInput.temp ? parseFloat(vitalsInput.temp) : null,
        spo2: vitalsInput.spo2 ? parseInt(vitalsInput.spo2, 10) : null,
        recorded_by: user.id,
      });
      if (error) throw error;
      toast({ title: 'Vitals saved', description: 'Latest measurements added to your chart.' });
      setVitalsInput({ bp: '', temp: '', spo2: '' });
      queryClient.invalidateQueries({ queryKey: ['patientDashboard', user.id] });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to save vitals.';
      toast({ title: 'Error', description: message, variant: 'destructive' });
    } finally {
      setSubmittingVitals(false);
    }
  };

  const pathways = [
    { title: 'AI triage', desc: 'Screen symptoms before joining the physician queue', icon: MessageSquare, path: '/chat' },
    { title: 'Prescriptions', desc: 'Choose neighborhood pharmacies and track pickups', icon: Pill, path: '/prescriptions' },
    { title: 'Care kiosks', desc: 'Locate physical kiosk stations across states', icon: MapPin, path: '/find-kiosk' },
  ];

  if (authLoading || (queryLoading && !dashboardData) || !profile) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient care"
        description={`Health summary and clinical routing for ${profile.full_name || 'your account'}`}
        meta={patientId ? `Patient #${patientId.slice(0, 6).toUpperCase()}` : undefined}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/reports')}>
              <FileText size={15} strokeWidth={1.6} className="mr-1.5" />
              Records
            </Button>
            <Button size="sm" disabled={consultationInProgress} onClick={() => void handleStartConsultation()}>
              {consultationInProgress ? (
                <Loader2 size={15} className="mr-1.5 animate-spin" />
              ) : (
                <Video size={15} strokeWidth={1.6} className="mr-1.5" />
              )}
              Start consultation
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label="Upcoming appointments" value={appointments.length} hint="Scheduled visits" icon={Calendar} />
        <MetricTile label="Consultations" value={consultationCount} hint="Clinical encounters" icon={Video} />
        <MetricTile label="Prescriptions" value={prescriptionCount} hint="Active & past orders" icon={Pill} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="flex-row items-center justify-between border-b border-border px-5 py-4">
              <div>
                <CardTitle className="text-base font-medium text-[#0C1A21]">Latest vitals</CardTitle>
                <p className="mt-0.5 text-sm text-[#465A63]">Log biometrics directly or at a partner kiosk</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/reports', { state: { initialTab: 'vitals' } })}>
                History
              </Button>
            </CardHeader>
            <CardContent className="space-y-5 p-5">
              {vitals.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {vitals.map((v) => (
                    <div key={v.label} className="space-y-2 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-[#465A63]">{v.label}</span>
                        <StatusBadge tone={v.warning ? 'warning' : 'active'} label={v.warning ? 'Check' : 'Normal'} />
                      </div>
                      <p className="font-mono text-2xl font-medium tabular-nums text-[#0C1A21]">
                        {v.value} <span className="text-sm font-medium text-[#465A63]">{v.unit}</span>
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Activity}
                  title="No vitals recorded yet"
                  description="Enter blood pressure, temperature, or oxygen level below."
                />
              )}

              <form onSubmit={handleSubmitVitals} className="grid grid-cols-1 gap-3 border-t border-[#B7CCD3] pt-4 sm:grid-cols-4 sm:items-end">
                <div className="space-y-1.5">
                  <label htmlFor="vital-bp" className="block text-sm font-medium text-[#465A63]">BP (mmHg)</label>
                  <Input
                    id="vital-bp"
                    placeholder="120/80"
                    value={vitalsInput.bp}
                    onChange={(e) => setVitalsInput((p) => ({ ...p, bp: e.target.value }))}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="vital-temp" className="block text-sm font-medium text-[#465A63]">Temp (&deg;C)</label>
                  <Input
                    id="vital-temp"
                    placeholder="36.8"
                    value={vitalsInput.temp}
                    onChange={(e) => setVitalsInput((p) => ({ ...p, temp: e.target.value }))}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="vital-spo2" className="block text-sm font-medium text-[#465A63]">SpO2 (%)</label>
                  <Input
                    id="vital-spo2"
                    placeholder="98"
                    value={vitalsInput.spo2}
                    onChange={(e) => setVitalsInput((p) => ({ ...p, spo2: e.target.value }))}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>
                <Button type="submit" disabled={submittingVitals} className="h-10">
                  {submittingVitals ? <Loader2 size={14} className="animate-spin" /> : (
                    <>Save readings <Send size={14} className="ml-1.5" strokeWidth={1.6} /></>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {pathways.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => navigate(item.path)}
                className="flex flex-col justify-between rounded-xl border border-[#B7CCD3] bg-white p-5 text-left shadow-[0_2px_8px_rgba(12,26,33,0.05)] hover:border-[#0B5F73] transition-clinical"
              >
                <div className="space-y-2">
                  <item.icon size={17} strokeWidth={1.6} className="text-[#0B5F73]" />
                  <h3 className="text-base font-medium text-[#0C1A21]">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-[#263840]">{item.desc}</p>
                </div>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#0B5F73]">
                  Open <ArrowRight size={14} strokeWidth={1.6} />
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-1">
          <Card className="rounded-xl border border-[#B7CCD3] bg-white">
            <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">Upcoming visits</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate('/appointments')}>
                View all
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {appointments.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Calendar}
                    title="No booked sessions"
                    description="Book an upcoming time slot or enter the consultation queue directly."
                    actionLabel="Book appointment"
                    onAction={() => navigate('/appointments')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#B7CCD3]">
                  {appointments.map((app) => (
                    <div key={app.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-[#0C1A21]">
                            {app.doctor_name || 'Assigned physician'}
                          </p>
                          <p className="mt-0.5 font-mono text-sm font-medium text-[#465A63]">
                            {app.appointment_date} · {app.appointment_time || 'Scheduled'}
                          </p>
                        </div>
                        <StatusBadge tone="active" label="Confirmed" />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 w-full"
                        onClick={() => navigate('/consultation')}
                      >
                        <Video size={14} strokeWidth={1.6} className="mr-1.5" />
                        Join consultation
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PatientDashboard;
