import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Landmark,
  Loader2,
  Wallet,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

interface LedgerEntry {
  id: string;
  source: string | null;
  type: string;
  amount: number;
  status: string;
  created_at: string;
}

interface PendingRelease {
  id: string;
  payment_method: string | null;
  consultation_fee: number | null;
  patients?: { full_name?: string | null } | null;
}

const DoctorWallet: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [pendingConsultations, setPendingConsultations] = useState<PendingRelease[]>([]);
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [walletRes, txRes, doctorRes] = await Promise.all([
      supabase.from('wallets').select('balance').eq('user_id', user.id).maybeSingle(),
      supabase
        .from('transactions')
        .select('id, source, type, amount, status, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase.from('doctors').select('id').eq('user_id', user.id).maybeSingle(),
    ]);

    setBalance(Number(walletRes.data?.balance || 0));
    setTransactions((txRes.data as LedgerEntry[]) || []);

    if (doctorRes.data?.id) {
      const { data: pendingData } = await supabase
        .from('consultations')
        .select('id, payment_method, consultation_fee, patients(full_name)')
        .eq('doctor_id', doctorRes.data.id)
        .eq('status', 'awaiting_patient_confirmation')
        .order('created_at', { ascending: false })
        .limit(10);
      setPendingConsultations((pendingData as PendingRelease[]) || []);
    } else {
      setPendingConsultations([]);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    void loadData();
  }, [user, authLoading, loadData]);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(transferAmount);
    if (!amount || amount <= 0 || amount > balance || !user) return;

    setIsTransferring(true);
    try {
      const { error: rpcErr } = await supabase.rpc('request_wallet_withdrawal', {
        amount_arg: amount,
        destination_arg: 'Bank Transfer',
      });

      if (rpcErr) {
        throw rpcErr;
      }

      await loadData();
      setShowSuccess(true);
    } catch (err) {
      console.error('Withdrawal error:', err);
    } finally {
      setIsTransferring(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <Card className="w-full max-w-sm rounded-xl border border-[#B7CCD3] bg-card p-6 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
              <CheckCircle2 size={18} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-medium text-foreground">Withdrawal requested</h3>
            <p className="mt-1 text-sm text-secondary-foreground">
              NGN {parseFloat(transferAmount || '0').toLocaleString()} has been queued for bank transfer.
            </p>
            <Button
              onClick={() => {
                setShowSuccess(false);
                setTransferAmount('');
              }}
              className="mt-5 h-10 w-full"
            >
              Done
            </Button>
          </Card>
        </div>
      )}

      <PageHeader
        title="Doctor payouts"
        description="Payouts release to your available balance once the patient confirms consultation completion."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate('/dashboards/doctor')}>
            Back to queue
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile
          label="Available balance"
          value={`NGN ${balance.toLocaleString()}`}
          hint="Cleared consultation earnings"
          icon={Wallet}
          highlight
        />
        <MetricTile
          label="Awaiting patient confirmation"
          value={pendingConsultations.length}
          hint="Escrowed sessions completed by physician"
          icon={Clock}
        />
        <MetricTile
          label="Settlement rail"
          value="Bank transfer"
          hint={`${transactions.length} recorded transactions`}
          icon={Landmark}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-xl border border-border bg-card shadow-xs lg:col-span-1">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">
              Request withdrawal
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleTransfer} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="withdraw-amount" className="block text-sm font-medium text-foreground">
                  Amount (NGN)
                </label>
                <Input
                  id="withdraw-amount"
                  type="number"
                  min="1"
                  max={balance || undefined}
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(e.target.value)}
                  placeholder="0"
                  className="h-10 font-mono text-sm tabular-nums"
                />
                <p className="text-xs text-muted-foreground">
                  Max available: NGN {balance.toLocaleString()}
                </p>
              </div>
              <Button
                type="submit"
                disabled={
                  isTransferring ||
                  !transferAmount ||
                  parseFloat(transferAmount) <= 0 ||
                  parseFloat(transferAmount) > balance
                }
                className="h-10 w-full"
              >
                {isTransferring ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  'Initiate bank transfer'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="flex-row items-center justify-between border-b border-border px-5 py-4">
              <div>
                <CardTitle className="text-base font-medium text-foreground">
                  Pending consultation releases
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Waiting for patient confirmation to move funds into available balance
                </p>
              </div>
              <StatusBadge tone={pendingConsultations.length > 0 ? 'pending' : 'neutral'} label={`${pendingConsultations.length} waiting`} />
            </CardHeader>
            <CardContent className="p-0">
              {pendingConsultations.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Clock}
                    title="No sessions awaiting release"
                    description="Completed consultations awaiting patient approval appear here."
                  />
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {pendingConsultations.map((consultation) => (
                    <div
                      key={consultation.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {consultation.patients?.full_name || 'Patient'}
                        </p>
                        <p className="mt-0.5 font-mono text-sm text-[#465A63]">
                          #{consultation.id.slice(0, 6).toUpperCase()} · {consultation.payment_method || 'Transfer'} ·{' '}
                          {consultation.consultation_fee
                            ? `NGN ${Number(consultation.consultation_fee).toLocaleString()}`
                            : 'Escrow settlement'}
                        </p>
                      </div>
                      <StatusBadge tone="pending" label="Awaiting confirmation" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl border border-border bg-card shadow-xs">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="text-base font-medium text-foreground">Clinical ledger</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {transactions.length === 0 ? (
                <div className="p-5">
                  <EmptyState
                    icon={Landmark}
                    title="No transaction history"
                    description="Released payouts and bank withdrawals will be listed here."
                  />
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
                          {tx.type === 'payout' ? (
                            <ArrowDownLeft size={16} strokeWidth={1.6} />
                          ) : (
                            <ArrowUpRight size={16} strokeWidth={1.6} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {tx.source || 'Transaction'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(tx.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <StatusBadge
                          tone={tx.status === 'processed' || tx.status === 'available' ? 'active' : 'pending'}
                          label={tx.status}
                        />
                        <span
                          className={`font-mono text-sm font-medium tabular-nums ${
                            tx.type === 'payout' ? 'text-emerald-700' : 'text-foreground'
                          }`}
                        >
                          {tx.type === 'payout' ? '+' : '-'}NGN {Number(tx.amount).toLocaleString()}
                        </span>
                      </div>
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

export default DoctorWallet;
