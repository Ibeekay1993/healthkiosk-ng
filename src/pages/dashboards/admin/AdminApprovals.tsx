import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import {
  getVerificationRequirements,
  hasRequiredVerificationDocuments,
} from '@/lib/verification-documents';
import {
  AdminService,
  getApplicationReviewState,
  normalizeApplicationStatus,
  PARTNER_ROLE_TABLE_MAP,
  type PartnerApplication,
} from '@/services/api/admin.service';
import { ApprovalDetailDialog } from '@/components/admin/ApprovalDetailDialog';
import { PendingHospitalsCard } from '@/components/admin/PendingHospitalsCard';
import { RejectApplicationDialog } from '@/components/admin/RejectApplicationDialog';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';
import { AlertCircle, Check, CheckCircle, Eye, Mail, Search, X } from 'lucide-react';
import { PageLoader } from '@/components/ui/AppSpinner';

const ROLE_FILTERS = ['all', ...Object.keys(PARTNER_ROLE_TABLE_MAP)] as const;
const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'needs_audit', label: 'Needs audit' },
] as const;

const AdminApprovals: React.FC = () => {
  const [approvals, setApprovals] = useState<PartnerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [documentsAvailable, setDocumentsAvailable] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [selectedItem, setSelectedItem] = useState<PartnerApplication | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const { toast } = useToast();

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await AdminService.fetchPartnerApplications();
      setApprovals(result.applications);
      setDocumentsAvailable(result.documentsAvailable);
    } catch {
      setError('Failed to fetch pending approvals. Check RLS policies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const handleApprove = async (item: PartnerApplication) => {
    setActionLoading(item.id);
    try {
      await AdminService.approvePartnerApplication(item, documentsAvailable);
      toast({ title: 'Approved', description: `${item.full_name} has been activated.` });
      setSelectedItem(null);
      await loadApplications();
    } catch (err: unknown) {
      toast({
        title: 'Approval blocked',
        description: err instanceof Error ? err.message : 'Unable to approve partner.',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!selectedItem) return;
    setActionLoading(selectedItem.id);
    try {
      await AdminService.rejectPartnerApplication(selectedItem, rejectionReason);
      toast({ title: 'Application rejected', description: `${selectedItem.full_name} marked as rejected.` });
      setShowRejectDialog(false);
      setRejectionReason('');
      setSelectedItem(null);
      await loadApplications();
    } catch (err: unknown) {
      toast({
        title: 'Rejection failed',
        description: err instanceof Error ? err.message : 'Unable to reject partner.',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return approvals
      .filter((item) => {
        const normalized = normalizeApplicationStatus(item.status);
        const review = getApplicationReviewState(item);
        if (statusFilter === 'pending') {
          return ['pending', 'approval', 'pending approval', 'awaiting review'].includes(normalized);
        }
        if (statusFilter === 'approved') return normalized === 'approved';
        if (statusFilter === 'rejected') return normalized === 'rejected';
        if (statusFilter === 'needs_audit') return review.needsAudit;
        return true;
      })
      .filter((item) => {
        const matchesQuery =
          item.full_name.toLowerCase().includes(q) || item.email.toLowerCase().includes(q);
        const matchesRole = roleFilter === 'all' || item.role === roleFilter;
        return matchesQuery && matchesRole;
      });
  }, [approvals, roleFilter, search, statusFilter]);

  const counts = useMemo(() => {
    const pending = approvals.filter((item) =>
      ['pending', 'approval', 'pending approval', 'awaiting review'].includes(
        normalizeApplicationStatus(item.status),
      ),
    ).length;
    const approved = approvals.filter((item) => normalizeApplicationStatus(item.status) === 'approved').length;
    const rejected = approvals.filter((item) => normalizeApplicationStatus(item.status) === 'rejected').length;
    const needsAudit = approvals.filter((item) => getApplicationReviewState(item).needsAudit).length;
    return { total: approvals.length, pending, approved, rejected, needsAudit };
  }, [approvals]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Partner approvals"
        description="Inspect practitioner and facility credentials before activating workspace routing."
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <MetricTile label="Total filings" value={counts.total} />
        <MetricTile label="Pending review" value={counts.pending} highlight />
        <MetricTile label="Approved" value={counts.approved} />
        <MetricTile label="Rejected" value={counts.rejected} />
        <MetricTile label="Needs audit" value={counts.needsAudit} />
      </div>

      <PendingHospitalsCard />

      <Card className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search size={16} strokeWidth={1.6} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search applicant name or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-9 text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((status) => (
              <Button
                key={status.value}
                variant={statusFilter === status.value ? 'default' : 'outline'}
                size="sm"
                onClick={() => setStatusFilter(status.value)}
                className="h-8 text-xs"
              >
                {status.label}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-border pt-3">
          {ROLE_FILTERS.map((role) => (
            <Button
              key={role}
              variant={roleFilter === role ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setRoleFilter(role)}
              className="h-8 text-xs"
            >
              {role === 'all' ? 'All roles' : role}
            </Button>
          ))}
        </div>
      </Card>

      {loading ? (
        <PageLoader />
      ) : error ? (
        <div className="flex items-center gap-3 rounded-xl border border-[#B7CCD3] border-l-2 border-l-[#B42318] bg-[#F4F8F9] p-4 text-sm text-[#0C1A21]">
          <AlertCircle size={16} strokeWidth={1.5} className="shrink-0 text-[#465A63]" />
          <span>{error}</span>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={CheckCircle}
          title="No matching applications"
          description="Try switching status or role filters to inspect other partner filings."
        />
      ) : (
        <Card className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between border-b border-border px-5 py-3 text-xs text-muted-foreground">
            <span>Showing {filtered.length} of {counts.total} records</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-border bg-muted/30 text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Applicant</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Documents</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filtered.map((item) => {
                  const review = getApplicationReviewState(item);
                  const docsComplete = hasRequiredVerificationDocuments(item.role, item.verification_documents);
                  const reqs = getVerificationRequirements(item.role);
                  const uploadedCount = reqs.filter((doc) => item.verification_documents?.[doc.key]).length;
                  const docsLabel = documentsAvailable ? `${uploadedCount}/${reqs.length || 0} docs` : 'Sync pending';

                  return (
                    <tr key={item.id} className="hover:bg-muted/20 transition-clinical">
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-foreground">{item.full_name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Mail size={12} strokeWidth={1.5} />
                          <span>{item.email}</span>
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge tone="neutral" label={item.role} />
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge
                          tone={!documentsAvailable ? 'neutral' : docsComplete ? 'active' : 'danger'}
                          mono
                          label={docsLabel}
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge
                            tone={review.state === 'approved' ? 'active' : review.state === 'rejected' ? 'danger' : 'pending'}
                            label={review.label}
                          />
                          {review.needsAudit && <StatusBadge tone="danger" label="Audit" />}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setSelectedItem(item)}>
                            <Eye size={14} className="mr-1" strokeWidth={1.6} />
                            Inspect
                          </Button>
                          {review.state !== 'approved' && review.state !== 'rejected' && (
                            <Button
                              size="sm"
                              disabled={actionLoading === item.id || (documentsAvailable && !docsComplete)}
                              onClick={() => void handleApprove(item)}
                            >
                              <Check size={14} strokeWidth={1.6} />
                            </Button>
                          )}
                          {review.state !== 'rejected' && (
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={actionLoading === item.id}
                              onClick={() => {
                                setSelectedItem(item);
                                setShowRejectDialog(true);
                              }}
                            >
                              <X size={14} strokeWidth={1.6} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ApprovalDetailDialog
        item={selectedItem}
        open={Boolean(selectedItem) && !showRejectDialog}
        documentsAvailable={documentsAvailable}
        actionLoadingId={actionLoading}
        onClose={() => setSelectedItem(null)}
        onApprove={(item) => void handleApprove(item)}
        onOpenReject={() => setShowRejectDialog(true)}
      />

      <RejectApplicationDialog
        open={showRejectDialog}
        applicantName={selectedItem?.full_name || 'Applicant'}
        reason={rejectionReason}
        loading={actionLoading === selectedItem?.id}
        onReasonChange={setRejectionReason}
        onCancel={() => {
          setShowRejectDialog(false);
          setRejectionReason('');
          setSelectedItem(null);
        }}
        onConfirm={() => void handleReject()}
      />
    </div>
  );
};

export default AdminApprovals;
