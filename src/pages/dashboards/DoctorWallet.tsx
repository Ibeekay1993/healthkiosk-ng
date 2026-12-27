import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { NIGERIAN_BANKS } from '@/lib/nigerianBanks';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Landmark,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { AppSpinner, PageLoader } from '@/components/ui/AppSpinner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CustomSelect } from '@/components/ui/CustomSelect';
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

type WalletTab = 'withdraw' | 'pending' | 'ledger' | 'bank';

const DoctorWallet: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<WalletTab>('withdraw');
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<LedgerEntry[]>([]);
  const [pendingConsultations, setPendingConsultations] = useState<PendingRelease[]>([]);
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading, setLoading] = useState(true);

  const [bankName, setBankName] = useState('');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [savingBank, setSavingBank] = useState(false);

  const hasBankAccount = Boolean(
    bankName.trim() && bankAccountNumber.trim().length >= 10 && bankAccountName.trim(),
  );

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
      supabase.from('doctors').select('*').eq('user_id', user.id).maybeSingle(),
    ]);

    setBalance(Number(walletRes.data?.balance || 0));
    setTransactions((txRes.data as LedgerEntry[]) || []);

    const doc = doctorRes.data as Record<string, unknown> | null;
    if (doc) {
      setBankName(typeof doc.bank_name === 'string' ? doc.bank_name : '');
      setBankAccountNumber(typeof doc.bank_account_number === 'string' ? doc.bank_account_number : '');
      setBankAccountName(typeof doc.bank_account_name === 'string' ? doc.bank_account_name : '');
    }

    if (doc?.id) {
      const { data: pendingData } = await supabase
        .from('consultations')
        .select('id, payment_method, consultation_fee, patients(full_name)')
        .eq('doctor_id', String(doc.id))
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

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const digits = bankAccountNumber.replace(/\D/g, '').slice(0, 10);
    if (!bankName.trim() || digits.length !== 10 || !bankAccountName.trim()) {
      toast({
        title: 'Complete your bank details',
        description: 'Select a bank, enter a 10-digit account number, and provide the account name.',
        variant: 'destructive',
      });
      return;
    }

    setSavingBank(true);
    try {
      const { error } = await supabase
        .from('doctors')
        .update({
          bank_name: bankName.trim(),
          bank_account_number: digits,
          bank_account_name: bankAccountName.trim(),
        } as never)
        .eq('user_id', user.id);

      if (error) throw error;
      setBankAccountNumber(digits);
      toast({
        title: 'Bank account saved',
        description: 'Future payout withdrawals will use these details.',
      });
    } catch (err: unknown) {
      toast({
        title: 'Could not save bank details',
        description: err instanceof Error ? err.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingBank(false);
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(transferAmount);
    if (!amount || amount <= 0 || amount > balance || !user) return;

    if (!hasBankAccount) {
      setActiveTab('bank');
      toast({
        title: 'Add payout bank account first',
        description: 'Save your Nigerian bank details before requesting a withdrawal.',
        variant: 'destructive',
      });
      return;
    }

    setIsTransferring(true);
    try {
      const destination = `${bankName.trim()} - ${bankAccountNumber.trim()} (${bankAccountName.trim()})`;
      const { error: rpcErr } = await supabase.rpc('request_wallet_withdrawal', {
        amount_arg: amount,
        destination_arg: destination,
      });

      if (rpcErr) {
        throw rpcErr;
      }

      await loadData();
      setShowSuccess(true);
    } catch (err) {
      console.error('Withdrawal error:', err);
      toast({
        title: 'Withdrawal failed',
        description: err instanceof Error ? err.message : 'Could not request withdrawal.',
        variant: 'destructive',
      });
    } finally {
      setIsTransferring(false);
    }
  };

  if (authLoading || loading) {
    return <PageLoader />;
  }

  return (
    <div className="space-y-6">
      {showSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4">
          <Card className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-[#B7CCD3] bg-card p-6 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
              <CheckCircle2 size={18} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-medium text-foreground">Withdrawal requested</h3>
            <p className="mt-1 text-sm text-secondary-foreground">
              NGN {parseFloat(transferAmount || '0').toLocaleString()} has been queued for transfer to {bankName}.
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
          onClick={() => setActiveTab('withdraw')}
        />
        <MetricTile
          label="Awaiting patient confirmation"
          value={pendingConsultations.length}
          hint="Escrowed sessions completed"
          icon={Clock}
          onClick={() => setActiveTab('pending')}
        />
        <MetricTile
          label="Payout account"
          value={hasBankAccount ? bankName : 'Not set'}
          hint={hasBankAccount ? `••••${bankAccountNumber.slice(-4)}` : 'Tap to add bank account'}
          icon={Landmark}
          onClick={() => setActiveTab('bank')}
        />
      </div>

      {/* Organized Tab Flow */}
      <div className="flex w-full flex-wrap gap-1 rounded-lg border border-[#B7CCD3] bg-white p-1 sm:w-fit">
        {[
          { id: 'withdraw' as const, label: 'Withdraw', icon: Wallet },
          { id: 'pending' as const, label: `Pending releases (${pendingConsultations.length})`, icon: Clock },
          { id: 'ledger' as const, label: `Ledger (${transactions.length})`, icon: ReceiptText },
          { id: 'bank' as const, label: 'Bank account', icon: Landmark },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-[#0B5F73] text-white'
                : 'text-[#263840] hover:bg-[#F4F8F9] hover:text-[#0C1A21]'
            }`}
          >
            <tab.icon size={15} strokeWidth={1.6} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'withdraw' && (
        <Card className="max-w-xl rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">
              Request withdrawal
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            {hasBankAccount ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3.5 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#0C1A21]">{bankName}</p>
                  <p className="truncate font-mono text-xs text-[#465A63]">
                    {bankAccountNumber} · {bankAccountName}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setActiveTab('bank')}
                  className="shrink-0 text-xs text-[#0B5F73]"
                >
                  Change
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] px-3.5 py-3 text-sm">
                <p className="text-[#263840]">
                  Add your bank account details before requesting a payout.
                </p>
                <Button size="sm" variant="outline" onClick={() => setActiveTab('bank')}>
                  Add bank account
                </Button>
              </div>
            )}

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
                  <AppSpinner className="mr-2" />
                ) : (
                  'Initiate bank transfer'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === 'pending' && (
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
            <StatusBadge
              tone={pendingConsultations.length > 0 ? 'pending' : 'neutral'}
              label={`${pendingConsultations.length} waiting`}
            />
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
      )}

      {activeTab === 'ledger' && (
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
                    <div className="flex min-w-0 items-center gap-3">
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
                    <div className="flex shrink-0 items-center gap-3">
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
      )}

      {activeTab === 'bank' && (
        <Card className="max-w-xl rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">
              Payout bank account
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Save your account details once so future withdrawals process without delays. You can also update this in Profile.
            </p>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleSaveBank} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-foreground">Bank name</label>
                <CustomSelect
                  options={NIGERIAN_BANKS.map((bank) => ({ value: bank, label: bank }))}
                  value={bankName}
                  onChange={setBankName}
                  placeholder="Select your bank"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="bank-acct-num" className="block text-sm font-medium text-foreground">
                  Account number (10 digits)
                </label>
                <Input
                  id="bank-acct-num"
                  inputMode="numeric"
                  maxLength={10}
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="0123456789"
                  className="h-10 font-mono text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="bank-acct-name" className="block text-sm font-medium text-foreground">
                  Account name
                </label>
                <Input
                  id="bank-acct-name"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="Name as shown on your bank account"
                  className="h-10 text-sm"
                />
              </div>
              <Button type="submit" disabled={savingBank} className="h-10 w-full">
                {savingBank ? <AppSpinner className="mr-2" /> : 'Save bank account'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DoctorWallet;
