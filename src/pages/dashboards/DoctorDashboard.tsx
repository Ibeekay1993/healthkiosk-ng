import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useDoctorDashboardData } from '@/hooks/use-healthkiosk-data';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  FlaskConical,
  Lock,
  MessageSquare,
  Stethoscope,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { PageLoader } from '@/components/ui/AppSpinner';

interface AiTranscriptItem {
  role?: string;
  content?: string;
}

interface DoctorConsultationItem {
  id: string;
  patient_id?: string | null;
  created_at: string;
  status?: string | null;
  severity?: string | null;
  symptoms?: string | null;
  diagnosis?: string | null;
  notes?: string | null;
  ai_triage_result?: {
    summary?: string | null;
    recommendedSpecialty?: string | null;
    severity?: string | null;
  } | null;
  chat_transcript?: AiTranscriptItem[] | unknown;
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
  const transcript = Array.isArray(c.chat_transcript)
    ? (c.chat_transcript as AiTranscriptItem[]).filter(
        (m) => m && typeof m.content === 'string' && m.content.trim().length > 0,
      )
    : [];
  return { aiSummary, specialty, transcript, transcriptCount: transcript.length };
}

const DoctorDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notifications, setNotifications] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'active'>('pending');
  const [filter, setFilter] = useState<'all' | 'critical' | 'long_wait'>('all');
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const [previewCase, setPreviewCase] = useState<DoctorConsultationItem | null>(null);
  const [showPreviewTranscript, setShowPreviewTranscript] = useState(false);
  const [excludePreviewAi, setExcludePreviewAi] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const { data: dashboardData, isLoading: queryLoading } = useDoctorDashboardData(user?.id);

  const doctorId = dashboardData?.doctorId || null;
  const verified = dashboardData?.verified || false;
  const activeConsultations = useMemo(
    () => (dashboardData?.activeConsultations || []) as DoctorConsultationItem[],
    [dashboardData?.activeConsultations],
  );
  const pendingConsultations = (dashboardData?.pendingConsultations || []) as DoctorConsultationItem[];
  const balance = dashboardData?.balance || 0;

  // Never auto-select a patient; only clear selection if the case is no longer active.
  useEffect(() => {
    if (selectedActiveId && !activeConsultations.some((c) => c.id === selectedActiveId)) {
      setSelectedActiveId(null);
    }
  }, [activeConsultations, selectedActiveId]);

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

  const handleOpenPreview = (c: DoctorConsultationItem) => {
    setPreviewCase(c);
    setShowPreviewTranscript(false);
    setExcludePreviewAi(false);
  };

  const handleClaimConsultation = async (consultation: DoctorConsultationItem) => {
    if (!user || !verified) {
      showNotification('Account verification pending');
      return;
    }

    setClaimingId(consultation.id);
    const { error: rpcErr } = await supabase.rpc('claim_consultation', {
      consultation_id_arg: consultation.id,
    });

    if (rpcErr) {
      setClaimingId(null);
      showNotification(rpcErr.message || 'Unable to claim consultation');
      return;
    }

    // Best-effort in-app notification so the patient receives an immediate bell + chime alert.
    const patientId = consultation.patients?.id || consultation.patient_id;
    if (patientId) {
      try {
        const { data: patient } = await supabase
          .from('patients')
          .select('user_id')
          .eq('id', patientId)
          .maybeSingle();
        if (patient?.user_id) {
          await supabase.from('notifications').insert({
            user_id: patient.user_id,
            type: 'consultation',
            title: 'Doctor joined your consultation',
            message: 'A verified doctor has claimed your case. Open HealthKiosk NG to continue.',
            read: false,
            data: { consultation_id: consultation.id },
          });
        }
      } catch {
        // Non-blocking notification failure
      }
    }

    setClaimingId(null);
    setPreviewCase(null);
    setSelectedActiveId(consultation.id);
    setActiveTab('active');
    showNotification('Case claimed and locked to you. Opening consultation room.');
    queryClient.invalidateQueries({ queryKey: ['doctorDashboard', user.id] });
    navigate('/consultation', { state: { consultationId: consultation.id } });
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
    const noteContent = (notes[consultationId] ?? '').trim();
    if (!noteContent) return;

    setSavingNoteId(consultationId);
    const { error } = await supabase
      .from('consultations')
      .update({ diagnosis: noteContent })
      .eq('id', consultationId);
    setSavingNoteId(null);

    if (error) {
      showNotification('Error saving note');
    } else {
      showNotification('Clinical note saved');
      if (user?.id) {
        queryClient.invalidateQueries({ queryKey: ['doctorDashboard', user.id] });
      }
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

  const selectedActive =
    activeConsultations.find((c) => c.id === selectedActiveId) || null;

  const previewBrief = previewCase ? getAiBrief(previewCase) : null;
  const previewVisibleTranscript = previewBrief
    ? excludePreviewAi
      ? previewBrief.transcript.filter((m) => m.role === 'user')
      : previewBrief.transcript
    : [];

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
          label="Pending queue"
          value={pendingConsultations.length}
          hint="Review & claim"
          icon={Users}
          onClick={() => setActiveTab('pending')}
        />
        <MetricTile
          label="Active sessions"
          value={activeConsultations.length}
          hint={activeConsultations.length > 0 ? 'Locked to you' : 'None claimed'}
          icon={Activity}
          onClick={() => setActiveTab('active')}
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
          onClick={() => setActiveTab('pending')}
        />
      </div>

      {/* Separated Pending Queue vs. Active Consultations Tabs */}
      <div className="flex w-full flex-wrap gap-1 rounded-lg border border-[#B7CCD3] bg-white p-1 sm:w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'pending'
              ? 'bg-[#0B5F73] text-white'
              : 'text-[#263840] hover:bg-[#F4F8F9] hover:text-[#0C1A21]'
          }`}
        >
          <Users size={15} strokeWidth={1.6} />
          Pending consultations ({pendingConsultations.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'active'
              ? 'bg-[#0B5F73] text-white'
              : 'text-[#263840] hover:bg-[#F4F8F9] hover:text-[#0C1A21]'
          }`}
        >
          <MessageSquare size={15} strokeWidth={1.6} />
          Active conversations ({activeConsultations.length})
        </button>
      </div>

      {activeTab === 'pending' ? (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="flex-col gap-3 border-b border-[#B7CCD3] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base font-medium text-[#0C1A21]">Waiting patients</CardTitle>
              <p className="mt-0.5 text-sm text-[#465A63]">
                Preview symptoms and AI intake first, then claim to lock the patient exclusively to you.
              </p>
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
                {filteredQueue.map((c) => {
                  const { aiSummary, specialty, transcriptCount } = getAiBrief(c);
                  const displaySummary = aiSummary || c.symptoms;
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-start"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-medium text-[#465A63]">
                            #CS-{c.id.slice(0, 6).toUpperCase()}
                          </span>
                          <span className="truncate text-sm font-medium text-[#0C1A21]">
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
                        {displaySummary && (
                          <div className="mt-2 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3 py-2 text-xs text-[#263840]">
                            <div className="mb-0.5 flex flex-wrap items-center gap-2 font-medium text-[#0B5F73]">
                              <span className="inline-flex items-center gap-1">
                                <Bot size={13} strokeWidth={1.6} />
                                {aiSummary ? 'AI triage summary' : 'Reported symptoms'}
                              </span>
                              {specialty && <span className="text-[#465A63]">· {specialty}</span>}
                              {transcriptCount > 0 && (
                                <span className="font-mono text-[11px] text-[#465A63]">
                                  · {transcriptCount} AI messages
                                </span>
                              )}
                            </div>
                            <p className="line-clamp-2 leading-relaxed">{displaySummary}</p>
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleOpenPreview(c)}
                          disabled={!verified}
                        >
                          Review &amp; claim
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div
          className={
            selectedActive
              ? 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'
              : 'block'
          }
        >
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">
                Active conversations
              </CardTitle>
              <p className="mt-0.5 text-sm text-[#465A63]">
                {selectedActive
                  ? 'Click another patient card to switch, or close notes below.'
                  : 'Click a patient to open their private clinical notes and tools.'}
              </p>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {activeConsultations.length === 0 ? (
                <EmptyState
                  icon={Stethoscope}
                  title="No active conversations"
                  description="Review and claim a patient from Pending consultations to start."
                  actionLabel="View pending queue"
                  onAction={() => setActiveTab('pending')}
                />
              ) : (
                activeConsultations.map((app) => {
                  const isSelected = app.id === selectedActiveId;
                  const { aiSummary, specialty } = getAiBrief(app);
                  const brief = aiSummary || app.self_reported_info?.primaryComplaint || app.symptoms;
                  return (
                    <div
                      key={app.id}
                      onClick={() => setSelectedActiveId(app.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedActiveId(app.id);
                        }
                      }}
                      className={`cursor-pointer space-y-3 rounded-lg border p-4 transition-colors ${
                        isSelected
                          ? 'border-[#0B5F73] bg-[#DDECEF]/35'
                          : 'border-[#B7CCD3] bg-[#F4F8F9] hover:border-[#0B5F73]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#0C1A21]">
                            {app.patients?.full_name || 'Patient'}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-medium text-[#465A63]">
                            <Lock size={11} strokeWidth={1.6} />
                            #CS-{app.id.slice(0, 6).toUpperCase()}
                          </p>
                        </div>
                        <StatusBadge
                          tone={app.status === 'awaiting_patient_confirmation' ? 'pending' : 'active'}
                          label={app.status === 'awaiting_patient_confirmation' ? 'Awaiting patient' : 'In progress'}
                        />
                      </div>

                      {brief && (
                        <div className="rounded-md border border-[#B7CCD3] bg-white px-3 py-2 text-xs text-[#263840]">
                          {specialty && (
                            <p className="mb-0.5 font-medium text-[#0B5F73]">{specialty}</p>
                          )}
                          <p className="line-clamp-2 leading-relaxed">{brief}</p>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          onClick={() => navigate('/consultation', { state: { consultationId: app.id } })}
                        >
                          Open chat
                        </Button>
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
                            Patient record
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
                        {app.status !== 'awaiting_patient_confirmation' && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleCompleteConsultation(app.id)}
                          >
                            Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {selectedActive && (
            <Card className="h-fit rounded-xl border border-border bg-card shadow-xs">
              <CardHeader className="flex-row items-start justify-between gap-2 border-b border-[#B7CCD3] px-5 py-4">
                <div className="min-w-0">
                  <CardTitle className="text-base font-medium text-[#0C1A21]">
                    Clinical notes
                  </CardTitle>
                  <p className="mt-0.5 text-sm text-[#465A63]">
                    Private note for {selectedActive.patients?.full_name || 'selected patient'} (#CS-{selectedActive.id.slice(0, 6).toUpperCase()})
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedActiveId(null)}
                  className="h-8 px-2 text-xs text-[#465A63]"
                >
                  Close
                </Button>
              </CardHeader>
              <CardContent className="p-5">
                <div className="space-y-3">
                  <Textarea
                    placeholder="Enter assessment, differential diagnosis, and follow-up plan"
                    className="min-h-[160px] rounded-lg text-sm"
                    value={notes[selectedActive.id] ?? selectedActive.diagnosis ?? selectedActive.notes ?? ''}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [selectedActive.id]: e.target.value }))
                    }
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-[#465A63]">
                      Saved strictly to this consultation record.
                    </span>
                    <Button
                      size="sm"
                      disabled={savingNoteId === selectedActive.id}
                      onClick={() => void handleSaveNote(selectedActive.id)}
                    >
                      <Stethoscope size={14} strokeWidth={1.6} className="mr-1.5" />
                      {savingNoteId === selectedActive.id ? 'Saving...' : 'Save note'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Compact Practice Tools */}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/doctor/schedule')}>
          <Calendar size={15} strokeWidth={1.6} className="mr-2 text-muted-foreground" />
          View schedule
        </Button>
        <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/doctor/wallet')}>
          <Wallet size={15} strokeWidth={1.6} className="mr-2 text-muted-foreground" />
          Payouts &amp; escrow
        </Button>
      </div>

      {/* Pre-Claim Review Dialog — read intake before locking case to doctor */}
      <Dialog open={Boolean(previewCase)} onOpenChange={(open) => !open && setPreviewCase(null)}>
        <DialogContent className="max-w-2xl gap-4 border-[#B7CCD3] bg-white">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2 text-[#0C1A21]">
              <span>Review patient request</span>
              {previewCase && (
                <span className="font-mono text-xs font-medium text-[#465A63]">
                  #CS-{previewCase.id.slice(0, 6).toUpperCase()}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              Review the complaint and AI intake before claiming. Once claimed, this patient is locked exclusively to you until closed.
            </DialogDescription>
          </DialogHeader>

          {previewCase && previewBrief && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-[#465A63]">Patient</p>
                  <p className="truncate font-medium text-[#0C1A21]">
                    {previewCase.patients?.full_name || 'Patient'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#465A63]">Wait time</p>
                  <p className="font-medium text-[#0C1A21]">{getWaitTime(previewCase.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs text-[#465A63]">Gender</p>
                  <p className="font-medium text-[#0C1A21]">{previewCase.patients?.gender || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs text-[#465A63]">Blood group</p>
                  <p className="font-medium text-[#0C1A21]">{previewCase.patients?.blood_group || 'N/A'}</p>
                </div>
              </div>

              {(previewBrief.specialty || previewCase.severity) && (
                <div className="flex flex-wrap gap-1.5">
                  {previewBrief.specialty && (
                    <span className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-0.5 text-xs font-medium text-[#263840]">
                      {previewBrief.specialty}
                    </span>
                  )}
                  {previewCase.severity && (
                    <StatusBadge
                      tone={previewCase.severity === 'high' || previewCase.severity === 'critical' ? 'danger' : 'neutral'}
                      label={previewCase.severity}
                    />
                  )}
                </div>
              )}

              <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3.5 text-sm leading-relaxed text-[#0C1A21]">
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#0B5F73]">
                  <Bot size={13} strokeWidth={1.6} />
                  {previewBrief.aiSummary ? 'AI triage summary' : 'Reported symptoms'}
                </p>
                <p className="whitespace-pre-wrap break-words">
                  {previewBrief.aiSummary || previewCase.symptoms || 'No summary provided.'}
                </p>
              </div>

              {previewBrief.transcriptCount > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowPreviewTranscript((v) => !v)}
                    className="h-9 gap-1.5 border-[#B7CCD3] text-[#0C1A21]"
                  >
                    {showPreviewTranscript
                      ? 'Hide AI chat'
                      : `Show AI chat (${previewBrief.transcriptCount})`}
                    {showPreviewTranscript ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </Button>
                  {showPreviewTranscript && (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={excludePreviewAi}
                      onClick={() => setExcludePreviewAi((v) => !v)}
                      className={`inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${
                        excludePreviewAi
                          ? 'border-[#0B5F73] bg-[#0B5F73] text-white'
                          : 'border-[#B7CCD3] bg-white text-[#263840] hover:border-[#0B5F73]'
                      }`}
                    >
                      <span
                        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                          excludePreviewAi ? 'bg-white/30' : 'bg-[#B7CCD3]'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
                            excludePreviewAi ? 'translate-x-3.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                      <span>Exclude AI messages</span>
                    </button>
                  )}
                </div>
              )}

              {showPreviewTranscript && previewBrief.transcriptCount > 0 && (
                <div className="max-h-[36vh] space-y-2 overflow-y-auto rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
                  {previewVisibleTranscript.length === 0 ? (
                    <p className="py-3 text-center text-sm text-[#465A63]">
                      No patient messages recorded in this AI chat.
                    </p>
                  ) : (
                    previewVisibleTranscript.map((entry, idx) => (
                      <div
                        key={idx}
                        className="rounded-md border border-[#B7CCD3]/70 bg-white px-3 py-2 text-sm leading-relaxed"
                      >
                        <p className="mb-0.5 text-xs font-medium text-[#0B5F73]">
                          {entry.role === 'user'
                            ? previewCase.patients?.full_name || 'Patient'
                            : 'AI assistant'}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-[#263840]">
                          {entry.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewCase(null)}
            >
              Close
            </Button>
            {previewCase && (
              <Button
                type="button"
                disabled={claimingId === previewCase.id}
                onClick={() => void handleClaimConsultation(previewCase)}
              >
                <Lock size={14} strokeWidth={1.6} className="mr-1.5" />
                {claimingId === previewCase.id ? 'Claiming...' : 'Claim & lock to me'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DoctorDashboard;
