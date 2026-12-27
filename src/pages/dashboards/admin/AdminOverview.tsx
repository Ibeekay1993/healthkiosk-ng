import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminOverviewData } from '@/hooks/use-healthkiosk-data';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle, Clock, DollarSign, Loader2, MapPin, Users } from 'lucide-react';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

const AdminOverview: React.FC = () => {
  const { profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const { data: adminData, isLoading: queryLoading } = useAdminOverviewData();

  const stats = adminData?.stats || { revenue: 0, users: 0, sites: 0, pendingApprovals: 0 };
  const growth = adminData?.growth || { patients: 0, doctors: 0, pharmacies: 0, riders: 0 };
  const recentPending = adminData?.recentPending || [];
  const loading = queryLoading && !adminData;

  const fmt = (n: number) =>
    n >= 1000000
      ? `NGN ${(n / 1000000).toFixed(1)}M`
      : n >= 1000
        ? `NGN ${(n / 1000).toFixed(1)}k`
        : `NGN ${n.toLocaleString()}`;

  const growthItems = [
    { label: 'Patients', count: growth.patients },
    { label: 'Doctors', count: growth.doctors },
    { label: 'Pharmacies & labs', count: growth.pharmacies },
    { label: 'Delivery riders', count: growth.riders },
  ];
  const totalGrowth = growthItems.reduce((a, c) => a + c.count, 0);

  if (authLoading || !profile) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        description="Operational volume, user registrations, and credentialing queue across all seven roles."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/admin/approvals')}>
              Review approvals
            </Button>
            <Button size="sm" onClick={() => navigate('/dashboards/admin/users')}>
              Manage users
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricTile label="Transaction volume" value={loading ? '...' : fmt(stats.revenue)} hint="Settled & recorded ledger" icon={DollarSign} highlight />
        <MetricTile label="Registered accounts" value={loading ? '...' : stats.users.toLocaleString()} hint="All platform roles" icon={Users} />
        <MetricTile label="Kiosk stations" value={loading ? '...' : stats.sites.toLocaleString()} hint="Partner sites" icon={MapPin} />
        <MetricTile label="Pending approvals" value={loading ? '...' : stats.pendingApprovals} hint="Awaiting credential audit" icon={Clock} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-xl border border-border bg-card shadow-xs lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
            <div>
              <CardTitle className="text-base font-medium text-[#0C1A21]">Credentialing queue</CardTitle>
              <p className="mt-0.5 text-sm text-[#465A63]">Partners who finished onboarding and await verification</p>
            </div>
            <StatusBadge
              tone={stats.pendingApprovals > 0 ? 'pending' : 'active'}
              label={`${stats.pendingApprovals} waiting`}
            />
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="animate-spin text-muted-foreground" size={22} />
              </div>
            ) : recentPending.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={CheckCircle}
                  title="Approval queue clear"
                  description="All onboarded practitioners and facilities have been reviewed."
                />
              </div>
            ) : (
              <div>
                <div className="divide-y divide-[#B7CCD3]">
                  {recentPending.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#DDECEF] text-sm font-medium text-[#0C1A21]">
                          {(item.full_name || '?').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#0C1A21]">{item.full_name}</p>
                          <p className="truncate text-sm text-[#465A63]">
                            {item.email} · {new Date(item.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <StatusBadge tone="neutral" label={item.role} />
                    </div>
                  ))}
                </div>
                <div className="border-t border-[#B7CCD3] px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboards/admin/approvals')}
                    className="inline-flex items-center gap-1 text-sm font-medium text-[#0B5F73] hover:underline"
                  >
                    Open full approval queue <ArrowRight size={14} strokeWidth={1.6} />
                  </button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Account distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {growthItems.map((item) => {
              const pct = totalGrowth > 0 ? Math.round((item.count / totalGrowth) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#263840]">{item.label}</span>
                    <span className="font-mono font-medium tabular-nums text-[#0C1A21]">
                      {item.count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded bg-[#DDECEF]">
                    <div
                      className="h-full rounded bg-[#0B5F73]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminOverview;
