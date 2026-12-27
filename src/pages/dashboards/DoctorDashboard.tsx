import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDoctorDashboardData } from '@/hooks/use-healthkiosk-data';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { VerificationNotice } from '@/components/clinical/VerificationNotice';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';
import {
  Activity,
  Bell,
  Bot,
  Calendar,
  Clock,
  FileText,
  FlaskConical,
  Stethoscope,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { PageLoader } from '@/components/ui/AppSpinner';

interface DoctorConsultationItem {
  id: string;
  created_at: string;
  status?: string | null;
  severity?: string | null;
  symptoms?: string | null;
  notes?: string | null;
  ai_triage_result?: {
    summary?: string | null;
    recommendedSpecialty?: string | null;
    severity?: string | null;
  } | null;
  chat_transcript?: unknown;
  self_reported_info?: {
    primaryComplaint?: string;
  } | null;
  patients?: {
    id?: string;
    full_name?: string | null;
    gender?: string | null;
    blood_group?: string | null;
  } | null;
}

function getAiBrief(c: DoctorConsultationItem) {
  const aiSummary =
    typeof c.ai_triage_result?.summary === 'string' && c.ai_triage_result.summary.trim()
      ? c.ai_triage_result.summary.trim()
      : null;
  const specialty =
    typeof c.ai_triage_result?.recommendedSpecialty === 'string' &&
    c.ai_triage_result.recommendedSpecialty.trim()
      ? c.ai_triage_result.recommendedSpecialty.trim()
      : null;
  const transcriptCount = Array.isArray(c.chat_transcript) ? c.chat_transcript.length : 0;
  return { aiSummary, specialty, transcriptCount };
}

const DoctorDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState<string[]>([]);
  const [filter, setFilter] = useState<'all' | 'critical' | 'long_wait'>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const { data: dashboardData, isLoading: queryLoading } = useDoctorDashboardData(user?.id);

  const doctorId = dashboardData?.doctorId || null;
  const verified = dashboardData?.verified || false;
  const activeConsultations = dashboardData?.activeConsultations || [];
  const pendingConsultations = dashboardData?.pendingConsultations || [];
  const balance = dashboardData?.balance || 0;

  useEffect(() => {
    if (!user || !verified) return;

    const channel = supabase
      .channel('doctor-consultations')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'consultations' }, (payload) => {
        const c = payload.new as { status?: string };
        if (c.status === 'awaiting_doctor' || c.status === 'pending') {
          queryClient.invalidateQueries({ queryKey: ['doctorDashboard', user.id] });
          showNotification('New patient added to consultation queue.');
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, verified, queryClient]);

  const showNotification = (msg: string) => {
    setNotifications((prev) => [...prev, msg]);
    setTimeout(() => setNotifications((prev) => prev.filter((m) => m !== msg)), 4000);
  };

  const handleClaimConsultation = async (consultationId: string) => {
    if (!user || !verified) {
      showNotification('Account verification pending');
      return;
    }

    const { error: rpcErr } = await supabase.rpc('claim_consultation', {
      consultation_id_arg: consultationId,
    });

    if (rpcErr) {
      showNotification(rpcErr.message || 'Unable to claim consultation');
      return;
    }

    showNotification('Case claimed. Navigating to live consultation room.');
    queryClient.invalidateQueries({ queryKey: ['doctorDashboard', user.id] });
    navigate('/consultation', { state: { consultationId } });
  };

  const handleCompleteConsultation = async (consultationId: string) => {
    const { error } = await supabase.rpc('complete_consultation', {
      consultation_id_arg: consultationId,
    });

    if (error) {
      showNotification('Could not mark consultation complete');
      return;
    }

    showNotification('Marked complete. Waiting for patient confirmation.');
    if (user?.id) {
      queryClient.invalidateQueries({ queryKey: ['doctorDashboard', user.id] });
    }
  };

  const handleSaveNote = async (consultationId: string) => {
    const noteContent = notes[consultationId];
    if (!noteContent) return;

    const { error } = await supabase
      .from('consultations')
      .update({ diagnosis: noteContent })
      .eq('id', consultationId);

    if (error) {
      showNotification('Error saving note');
    } else {
      showNotification('Clinical note saved');
    }
  };

  const getWaitTime = (createdAt: string) => {
    const mins = Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000));
    return mins < 60 ? `${mins}m` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
  };

  const openCareComposer = (type: 'prescription' | 'lab', consultation: DoctorConsultationItem) => {
    if (!doctorId || !consultation?.patients?.id) {
      showNotification('Select an active patient first');
      return;
    }

    navigate('/dashboards/doctor/prescribe', {
      state: {
        consultationId: consultation.id,
        patientId: consultation.patients.id,
        patientName: consultation.patients.full_name,
        doctorId,
        type,
      },
    });
  };

  const filteredQueue = pendingConsultations.filter((c) => {
    if (filter === 'critical') return c.severity === 'high' || c.severity === 'critical';
    if (filter === 'long_wait') {
      const mins = (Date.now() - new Date(c.created_at).getTime()) / 60000;
      return mins > 15;
    }
    return true;
  });

  if (authLoading || (queryLoading && !dashboardData) || !profile) {
    return <PageLoader />;
  }

  return (
    <div className="space-y-6">
      {notifications.length > 0 && (
        <div className="fixed right-4 top-20 z-50 space-y-2">
          {notifications.map((msg, i) => (
            <div key={i} className="flex items-center gap-2.5 rounded-lg border border-border bg-white px-4 py-2.5 text-xs font-medium text-foreground shadow-md">
              <Bell size={14} strokeWidth={1.6} className="text-primary" />
              <span>{msg}</span>
            </div>
          ))}
        </div>
      )}

      <PageHeader
        title="Doctor practice"
        description={`Clinical triage queue and active sessions for Dr. ${profile.full_name || 'Practitioner'}`}
        meta={doctorId ? `Clinician #${doctorId.slice(0, 6).toUpperCase()}` : undefined}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/doctor/schedule')}>
              <Calendar size={15} strokeWidth={1.6} className="mr-1.5" />
              Schedule
            </Button>
            <Button size="sm" onClick={() => navigate('/consultation')} disabled={!verified}>
              <Video size={15} strokeWidth={1.6} className="mr-1.5" />
              Open room
            </Button>
          </>
        }
      />

      <VerificationNotice verified={verified} role="Doctor" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricTile
          label="Waiting queue"
          value={pendingConsultations.length}
          hint="Unclaimed cases"
          icon={Users}
          onClick={() => document.getElementById('waiting-queue')?.scrollIntoView({ behavior: 'smooth' })}
        />
        <MetricTile
          label="Active sessions"
          value={activeConsultations.length}
          hint={activeConsultations.length > 0 ? 'Tap to open room' : 'In progress'}
          icon={Activity}
          onClick={() => {
            if (activeConsultations.length > 0) {
              navigate('/consultation', { state: { consultationId: activeConsultations[0].id } });
            } else {
              document.getElementById('active-consultations')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
        />
        <MetricTile
          label="Wallet balance"
          value={`NGN ${balance.toLocaleString()}`}
          hint="Available earnings"
          icon={Wallet}
          highlight
          onClick={() => navigate('/dashboards/doctor/wallet')}
        />
        <MetricTile
          label="Oldest wait"
          value={pendingConsultations.length > 0 ? getWaitTime(pendingConsultations[0]?.created_at) : '0m'}
          hint="Front of queue"
          icon={Clock}
          onClick={() => document.getElementById('waiting-queue')?.scrollIntoView({ behavior: 'smooth' })}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card id="waiting-queue" className="scroll-mt-20 rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="flex-col gap-3 border-b border-[#B7CCD3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base font-medium text-[#0C1A21]">Waiting patients</CardTitle>
                <p className="mt-0.5 text-sm text-[#465A63]">Claim a case to open encrypted messaging and video</p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'critical', label: 'Urgent' },
                  { id: 'long_wait', label: 'Wait > 15m' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id as 'all' | 'critical' | 'long_wait')}
                    className={`rounded-md px-3 py-1 text-sm font-medium transition-clinical ${
                      filter === f.id
                        ? 'bg-[#0B5F73] text-white'
                        : 'text-[#263840] hover:text-[#0C1A21]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {!verified ? (
                <div className="p-5">
                  <EmptyState
                    icon={Stethoscope}
                    title="Verification required"
                    description="Patient cases and AI summaries remain hidden until an administrator approves your credentials."
                  />
                </div>
              ) : filteredQueue.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Users}
                    title="Queue is clear"
                    description="New patient requests appear here automatically when submitted."
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#B7CCD3]">
                  {filteredQueue.map((c) => (
                    <div key={c.id} className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-medium text-[#465A63]">
                            #CS-{c.id.slice(0, 6).toUpperCase()}
                          </span>
                          <span className="text-sm font-medium text-[#0C1A21] truncate">
                            {c.patients?.full_name || 'Patient'}
                          </span>
                          {c.severity && (
                            <StatusBadge
                              tone={c.severity === 'high' || c.severity === 'critical' ? 'danger' : 'neutral'}
                              label={c.severity}
                            />
                          )}
                        </div>
                        <p className="font-mono text-sm font-medium text-[#465A63]">
                          Wait {getWaitTime(c.created_at)} · {c.patients?.gender || 'N/A'} · Blood {c.patients?.blood_group || 'N/A'}
                        </p>
                        {(() => {
                          const { aiSummary, specialty, transcriptCount } = getAiBrief(c as DoctorConsultationItem);
                          const displaySummary = aiSummary || c.symptoms;
                          if (!displaySummary) return null;
                          return (
                            <div className="mt-2 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-2 text-xs text-[#263840]">
                              <div className="mb-0.5 flex flex-wrap items-center gap-2 font-medium text-[#0B5F73]">
                                <span className="inline-flex items-center gap-1">
                                  <Bot size={13} strokeWidth={1.6} />
                                  {aiSummary ? 'AI triage summary' : 'Reported symptoms'}
                                </span>
                                {specialty && (
                                  <span className="text-[#465A63]">· {specialty}</span>
                                )}
                                {transcriptCount > 0 && (
                                  <span className="font-mono text-[11px] text-[#465A63]">
                                    · {transcriptCount} AI messages
                                  </span>
                                )}
                              </div>
                              <p className="line-clamp-3 leading-relaxed">{displaySummary}</p>
                            </div>
                          );
                        })()}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!c.patients?.id}
                          onClick={() =>
                            c.patients?.id &&
                            navigate(`/reports?patientId=${encodeURIComponent(c.patients.id)}`, {
                              state: {
                                patientId: c.patients.id,
                                patientName: c.patients.full_name,
                                consultationId: c.id,
                              },
                            })
                          }
                        >
                          History
                        </Button>
                        <Button size="sm" onClick={() => void handleClaimConsultation(c.id)} disabled={!verified}>
                          Claim case
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">Clinical notes</CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              {activeConsultations.length > 0 ? (
                activeConsultations.slice(0, 1).map((app) => (
                  <div key={app.id} className="space-y-3">
                    <p className="text-sm text-[#465A63]">
                      Recording diagnosis summary for{" "}
                      <span className="font-medium text-[#0C1A21]">{app.patients?.full_name || 'active patient'}</span>
                    </p>
                    <Textarea
                      placeholder="Enter assessment, differential, and follow-up plan"
                      className="min-h-[120px] rounded-lg text-sm"
                      value={notes[app.id] || app.notes || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    />
                    <Button size="sm" onClick={() => void handleSaveNote(app.id)}>
                      <Stethoscope size={14} strokeWidth={1.6} className="mr-1.5" />
                      Save note
                    </Button>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={FileText}
                  title="No active consultation selected"
                  description="Claim a waiting case above to document clinical notes."
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card id="active-consultations" className="scroll-mt-20">
            <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">Active consultations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 p-5">
              {activeConsultations.length === 0 ? (
                <EmptyState icon={Stethoscope} title="No active sessions" />
              ) : (
                activeConsultations.map((app) => (
                  <div key={app.id} className="space-y-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#0C1A21]">
                          {app.patients?.full_name || 'Patient'}
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-medium text-[#465A63]">
                          #CS-{app.id.slice(0, 6).toUpperCase()}
                        </p>
                      </div>
                      <StatusBadge
                        tone={app.status === 'awaiting_patient_confirmation' ? 'pending' : 'active'}
                        label={app.status === 'awaiting_patient_confirmation' ? 'Awaiting patient' : 'In progress'}
                      />
                    </div>

                    {(() => {
                      const { aiSummary, specialty, transcriptCount } = getAiBrief(app as DoctorConsultationItem);
                      const text = aiSummary || app.self_reported_info?.primaryComplaint || app.symptoms;
                      if (!text) return null;
                      return (
                        <div className="rounded-md border border-[#B7CCD3] bg-white px-3 py-2 text-xs text-[#263840]">
                          <div className="mb-0.5 flex flex-wrap items-center gap-1.5 font-medium text-[#0B5F73]">
                            <Bot size={12} strokeWidth={1.6} />
                            <span>{aiSummary ? 'AI summary' : 'Intake note'}</span>
                            {specialty && <span className="text-[#465A63]">· {specialty}</span>}
                            {transcriptCount > 0 && (
                              <span className="font-mono text-[11px] text-[#465A63]">
                                ({transcriptCount})
                              </span>
                            )}
                          </div>
                          <p className="line-clamp-3 leading-relaxed">{text}</p>
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => navigate('/consultation', { state: { consultationId: app.id } })}
                      >
                        Resume
                      </Button>
                      {app.status !== 'awaiting_patient_confirmation' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleCompleteConsultation(app.id)}
                        >
                          Complete
                        </Button>
                      )}
                      {app.patients?.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            navigate(`/reports?patientId=${encodeURIComponent(app.patients!.id!)}`, {
                              state: {
                                patientId: app.patients!.id,
                                patientName: app.patients!.full_name,
                                consultationId: app.id,
                              },
                            })
                          }
                        >
                          Record
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openCareComposer('prescription', app)}
                      >
                        <FileText className="mr-1 h-3.5 w-3.5" strokeWidth={1.6} />
                        Prescribe
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openCareComposer('lab', app)}
                      >
                        <FlaskConical className="mr-1 h-3.5 w-3.5" strokeWidth={1.6} />
                        Lab
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="text-base font-medium text-foreground">Practice tools</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-4">
              <Button variant="outline" className="h-9 w-full justify-start" onClick={() => navigate('/dashboards/doctor/schedule')}>
                <Calendar size={15} strokeWidth={1.6} className="mr-2 text-muted-foreground" />
                View schedule
              </Button>
              <Button variant="outline" className="h-9 w-full justify-start" onClick={() => navigate('/dashboards/doctor/wallet')}>
                <Wallet size={15} strokeWidth={1.6} className="mr-2 text-muted-foreground" />
                Payouts &amp; escrow
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default DoctorDashboard;
