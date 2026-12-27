import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Lock, Globe, FileCheck2 } from 'lucide-react';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';

const AdminSettings: React.FC = () => {
  const navigate = useNavigate();

  const securityControls = [
    {
      key: 'manualVerification',
      label: 'Manual partner credentialing',
      desc: 'Database triggers block self-approval and role elevation; clinician and partner verification requires admin review in Approvals.',
      icon: FileCheck2,
      status: 'Enforced',
    },
    {
      key: 'escrowRpcs',
      label: 'Server-side escrow settlement',
      desc: 'Direct wallet writes from browser clients are revoked. Consultations, pharmacy dispensing, deliveries, and withdrawals execute inside Postgres RPCs.',
      icon: Lock,
      status: 'Enforced',
    },
    {
      key: 'auditLogs',
      label: 'Role & approval audit trail',
      desc: 'Verification decisions, role transitions, and financial ledger entries are logged for administrative oversight.',
      icon: Shield,
      status: 'Active',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System settings & security posture"
        description="Read-only view of database-enforced controls and active runtime environment."
      />

      <div className="grid max-w-4xl grid-cols-1 gap-4">
        {securityControls.map((item) => (
          <Card
            key={item.key}
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#B7CCD3] bg-white p-5 shadow-none"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#465A63]">
                <item.icon size={16} strokeWidth={1.5} />
              </div>
              <div>
                <p className="text-sm font-medium text-[#0C1A21]">{item.label}</p>
                <p className="mt-0.5 text-sm text-[#465A63]">{item.desc}</p>
              </div>
            </div>
            <StatusBadge tone="active" label={item.status} />
          </Card>
        ))}

        <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium text-[#0C1A21]">
              <Globe size={16} strokeWidth={1.5} className="text-[#465A63]" />
              Platform runtime
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 p-5 text-sm sm:grid-cols-2">
            <div className="flex items-center justify-between border-b border-[#B7CCD3] pb-2 sm:border-0 sm:pb-0">
              <span className="text-[#465A63]">Release version</span>
              <span className="font-mono font-medium text-[#0C1A21]">1.1.0</span>
            </div>
            <div className="flex items-center justify-between border-b border-[#B7CCD3] pb-2 sm:border-0 sm:pb-0">
              <span className="text-[#465A63]">Environment</span>
              <StatusBadge tone="neutral" label={import.meta.env.MODE || 'production'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#465A63]">Infrastructure</span>
              <span className="font-medium text-[#0C1A21]">Supabase Postgres &amp; Cloudflare Workers</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#465A63]">Service status</span>
              <StatusBadge tone="active" label="Operational" />
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/dashboards/admin/approvals')}
            className="border-[#B7CCD3] text-[#0C1A21]"
          >
            Open partner approvals
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate('/dashboards/admin/security')}
            className="border-[#B7CCD3] text-[#0C1A21]"
          >
            View security logs
          </Button>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;
