import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLabDashboardData } from '@/hooks/use-healthkiosk-data';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { VerificationNotice } from '@/components/clinical/VerificationNotice';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  FlaskConical,
  Loader2,
  Upload,
  Wallet,
} from 'lucide-react';

interface LabDashboardRequestItem {
  id: string;
  patient_id: string;
  status: string;
  test_items: Array<{ name?: string }> | null;
  fulfillment_mode: string;
  notes: string | null;
  created_at: string;
  patients?: {
    id?: string;
    full_name?: string | null;
    phone?: string | null;
    gender?: string | null;
    blood_group?: string | null;
  } | null;
  doctors?: {
    full_name?: string | null;
  } | null;
}

const LabDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { data: dashboardData, isLoading: queryLoading } = useLabDashboardData(user?.id);

  const verified = dashboardData?.verified || false;
  const requests = (dashboardData?.requests || []) as LabDashboardRequestItem[];
  const completedCount = dashboardData?.completedCount || 0;
  const balance = dashboardData?.balance || 0;
  const transactions = dashboardData?.transactions || [];

  const handleAdvanceStatus = async (requestId: string, currentStatus: string) => {
    if (!user?.id || !verified) return;
    const nextStatus = currentStatus === 'sample_collected' ? 'processing' : 'sample_collected';
    setUpdatingId(requestId);
    try {
      const { error } = await supabase
        .from('lab_requests')
        .update({ status: nextStatus })
        .eq('id', requestId);
      if (error) throw error;
      toast({
        title: 'Lab request updated',
        description: `Status changed to ${nextStatus.replace('_', ' ')}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['labDashboard', user.id] });
    } catch {
      toast({
        title: 'Update failed',
        description: 'Could not update diagnostic status.',
        variant: 'destructive',
      });
    } finally {
      setUpdatingId(null);
    }
  };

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
        title="Laboratory console"
        description={dashboardData?.labName || profile.business_name || profile.full_name || 'Diagnostic testing workspace'}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/reports')}>
              <Upload size={15} strokeWidth={1.6} className="mr-1.5" />
              Patient lab records
            </Button>
            <Button size="sm" onClick={() => navigate('/dashboards/lab/wallet')}>
              <Wallet size={15} strokeWidth={1.6} className="mr-1.5" />
              Ledger
            </Button>
          </div>
        }
      />

      <VerificationNotice verified={verified} role="Laboratory" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricTile label="Active requests" value={requests.length} hint="Pending diagnostics" icon={FlaskConical} />
        <MetricTile label="Completed panels" value={completedCount} hint="Reported results" icon={CheckCircle2} />
        <MetricTile label="Ledger entries" value={transactions.length} hint="Recent settlements" icon={Upload} />
        <MetricTile
          label="Available balance"
          value={`NGN ${balance.toLocaleString()}`}
          hint="Diagnostic earnings"
          icon={Wallet}
          highlight
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Diagnostic test requests</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => navigate('/reports')}>
              Open all records <ArrowRight className="ml-1 h-4 w-4" strokeWidth={1.6} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {requests.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={FlaskConical}
                  title="No active lab requests"
                  description="Diagnostic requests assigned by physicians appear here."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#B7CCD3]">
                {requests.map((req) => {
                  const patientId = req.patients?.id || req.patient_id;
                  const patientName = req.patients?.full_name || 'Patient';
                  const tests = Array.isArray(req.test_items)
                    ? req.test_items.map((item) => item.name).filter(Boolean)
                    : [];
                  const isBusy = updatingId === req.id;

                  return (
                    <div key={req.id} className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-medium text-[#465A63]">
                            #LB-{req.id.slice(0, 6).toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/reports?patientId=${encodeURIComponent(patientId)}&initialTab=labs`, {
                                state: { patientId, patientName, initialTab: 'labs' },
                              })
                            }
                            className="truncate text-sm font-medium text-[#0B5F73] hover:underline"
                          >
                            {patientName}
                          </button>
                          <StatusBadge
                            tone={req.status === 'processing' ? 'active' : 'pending'}
                            label={req.status.replace('_', ' ')}
                          />
                        </div>

                        {req.doctors?.full_name && (
                          <p className="text-sm text-[#465A63]">
                            Ordered by Dr. {req.doctors.full_name} · {req.fulfillment_mode}
                          </p>
                        )}

                        {tests.length > 0 && (
                          <p className="text-sm font-medium text-[#263840]">
                            Tests: {tests.join(', ')}
                          </p>
                        )}

                        {req.notes && (
                          <p className="text-sm text-[#465A63]">Note: {req.notes}</p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!verified || isBusy}
                          onClick={() => void handleAdvanceStatus(req.id, req.status)}
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : req.status === 'sample_collected' ? (
                            'Start processing'
                          ) : (
                            'Mark collected'
                          )}
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            navigate(`/reports?patientId=${encodeURIComponent(patientId)}&initialTab=labs`, {
                              state: { patientId, patientName, initialTab: 'labs' },
                            })
                          }
                        >
                          <FileText size={14} strokeWidth={1.6} className="mr-1.5" />
                          Enter results
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Lab actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 p-5">
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/reports')}>
              <Upload size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              Manage patient lab reports
            </Button>
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/prescriptions')}>
              <FlaskConical size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              View all lab requests
            </Button>
            <Button variant="outline" className="h-10 w-full justify-start" onClick={() => navigate('/dashboards/lab/wallet')}>
              <Wallet size={16} strokeWidth={1.6} className="mr-2 text-[#465A63]" />
              View settlement ledger
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default LabDashboard;
