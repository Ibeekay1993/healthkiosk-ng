import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock, LogIn, Shield, UserCheck, UserX } from 'lucide-react';
import { PageLoader } from '@/components/ui/AppSpinner';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

interface AuditEntry {
  id: string;
  action: string;
  role: string;
  name: string;
  timestamp: string;
  type: 'approval' | 'rejection' | 'registration';
}

const AdminSecurity: React.FC = () => {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      setLoading(true);
      const entries: AuditEntry[] = [];

      const sources = [
        { table: 'doctors' as const, role: 'Doctor', nameCol: 'full_name', cols: 'id, full_name, verified, status, created_at, updated_at' },
        { table: 'vendors' as const, role: 'Vendor', nameCol: 'pharmacy_name', cols: 'id, pharmacy_name, verified, status, created_at, updated_at' },
        { table: 'delivery_riders' as const, role: 'Rider', nameCol: 'full_name', cols: 'id, full_name, verified, status, created_at, updated_at' },
        { table: 'kiosk_partners' as const, role: 'Kiosk', nameCol: 'business_name', cols: 'id, business_name, verified, created_at, updated_at' },
      ];

      const results = await Promise.all(
        sources.map((src) =>
          supabase.from(src.table).select(src.cols).order('updated_at', { ascending: false }).limit(15),
        ),
      );

      results.forEach((res, idx) => {
        const src = sources[idx];
        if (res.data) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          res.data.forEach((item: any) => {
            entries.push({
              id: `${src.table}-${item.id}`,
              action: item.verified ? 'Approved' : item.status === 'rejected' ? 'Rejected' : 'Registered',
              role: src.role,
              name: item[src.nameCol] || 'Unknown',
              timestamp: item.updated_at || item.created_at || new Date().toISOString(),
              type: item.verified ? 'approval' : item.status === 'rejected' ? 'rejection' : 'registration',
            });
          });
        }
      });

      entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setLogs(entries.slice(0, 30));
      setLoading(false);
    };
    void fetchLogs();
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case 'approval':
        return <UserCheck size={16} strokeWidth={1.5} className="text-[#465A63]" />;
      case 'rejection':
        return <UserX size={16} strokeWidth={1.5} className="text-[#465A63]" />;
      default:
        return <LogIn size={16} strokeWidth={1.5} className="text-[#465A63]" />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & audit trail"
        description="Monitor credential approvals, rejections, and account onboarding events."
      />

      {loading ? (
        <PageLoader />
      ) : logs.length === 0 ? (
        <EmptyState icon={Shield} title="No security events recorded" />
      ) : (
        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="flex-row items-center justify-between border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">Recent events</CardTitle>
            <StatusBadge tone="neutral" mono label={`${logs.length} entries`} />
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40">
                    {getIcon(log.type)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {log.name}{' '}
                      <span className="font-normal text-muted-foreground">was {log.action.toLowerCase()}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <Clock size={12} strokeWidth={1.5} />
                      {new Date(log.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>
                <StatusBadge
                  tone={log.type === 'approval' ? 'active' : log.type === 'rejection' ? 'danger' : 'neutral'}
                  label={log.role}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AdminSecurity;
