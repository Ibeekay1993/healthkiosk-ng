import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useKioskDashboardData } from '@/hooks/use-healthkiosk-data';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { VerificationNotice } from '@/components/clinical/VerificationNotice';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';
import {
  Activity,
  Building2,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Wallet,
} from 'lucide-react';

interface KioskRecentVital {
  id: string;
  patient_id: string;
  blood_pressure: string | null;
  temperature: number | null;
  spo2: number | null;
  created_at: string | null;
  patients?: {
    id?: string;
    full_name?: string | null;
  } | null;
}

const KioskPartnerDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const { data: dashboardData, isLoading: queryLoading } = useKioskDashboardData(user?.id);

  const verified = dashboardData?.verified || false;
  const kiosk = dashboardData?.kiosk;
  const balance = dashboardData?.balance || 0;
  const vitalsCount = dashboardData?.vitalsRecordedCount || 0;
  const recentVitals = (dashboardData?.recentVitals || []) as KioskRecentVital[];
  const stations = dashboardData?.stations || [];

  if (authLoading || (queryLoading && !dashboardData) || !profile) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-[#0B5F73]" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kiosk operations"
        description={kiosk?.business_name || profile.business_name || profile.full_name || 'Neighborhood care station'}
        meta={kiosk?.location || profile.state || undefined}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/find-kiosk')}>
              <MapPin size={15} strokeWidth={1.6} className="mr-1.5" />
              Directory
            </Button>
            <Button size="sm" onClick={() => navigate('/vitals')}>
              <Activity size={15} strokeWidth={1.6} className="mr-1.5" />
              Record vitals
            </Button>
          </div>
        }
      />

      <VerificationNotice verified={verified} role="Kiosk Partner" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile
          label="Host payouts"
          value={`NGN ${balance.toLocaleString()}`}
          hint="Available settlement balance"
          icon={Wallet}
          highlight
        />
        <MetricTile
          label="Biometrics logged"
          value={vitalsCount}
          hint="Readings captured at station"
          icon={Activity}
        />
        <MetricTile
          label="Station status"
          value={verified ? 'Verified' : 'Pending'}
          hint={kiosk?.location || 'Location on file'}
          icon={Building2}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">Recent patient intakes</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate('/vitals')}>
                New check
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {recentVitals.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Activity}
                    title="No walk-in vitals recorded yet"
                    description="Capture blood pressure, temperature, and SpO2 for a patient to link it to their record."
                    actionLabel="Record vitals"
                    onAction={() => navigate('/vitals')}
                  />
                </div>
              ) : (
                <div className="divide-y divide-[#B7CCD3]">
                  {recentVitals.map((v) => {
                    const pid = v.patients?.id || v.patient_id;
                    const pName = v.patients?.full_name || 'Patient';
                    return (
                      <div key={v.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-medium text-[#0C1A21]">{pName}</p>
                          <p className="font-mono text-sm text-[#465A63]">
                            BP {v.blood_pressure || '—'} · Temp {v.temperature ? `${v.temperature}°C` : '—'} · SpO2 {v.spo2 ? `${v.spo2}%` : '—'}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate(`/reports?patientId=${encodeURIComponent(pid)}`, {
                                state: { patientId: pid, patientName: pName, initialTab: 'vitals' },
                              })
                            }
                          >
                            <FileText size={14} strokeWidth={1.6} className="mr-1.5" />
                            Patient record
                          </Button>
                          <Button size="sm" onClick={() => navigate(`/vitals?patientId=${encodeURIComponent(pid)}`)}>
                            Log vitals
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
              <CardTitle className="text-base font-medium text-[#0C1A21]">Registered kiosk network</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => navigate('/find-kiosk')}>
                View all
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {stations.length === 0 ? (
                <div className="p-5">
                  <EmptyState icon={Building2} title="No registered stations yet" />
                </div>
              ) : (
                <div className="divide-y divide-[#B7CCD3]">
                  {stations.map((station) => (
                    <div key={station.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#0C1A21]">{station.business_name}</p>
                        <p className="mt-0.5 text-sm font-medium text-[#465A63]">{station.location || 'Nigeria'}</p>
                      </div>
                      <StatusBadge
                        tone={station.verified ? 'active' : 'pending'}
                        label={station.verified ? 'Active' : 'Pending'}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Station tools</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 p-5">
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/vitals')}>
              <Activity size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              Capture walk-in vitals
            </Button>
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/chat')}>
              <MessageSquare size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              Assisted walk-in triage
            </Button>
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/dashboards/kiosk/wallet')}>
              <Wallet size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              Open host wallet
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default KioskPartnerDashboard;
