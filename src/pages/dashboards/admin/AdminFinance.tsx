import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowDownRight, ArrowUpRight, DollarSign, Loader2, TrendingUp } from 'lucide-react';
import { PageHeader } from '@/components/clinical/PageHeader';
import { MetricTile } from '@/components/clinical/MetricTile';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

interface FinanceTransaction {
  id: string;
  type: string;
  source: string | null;
  amount: number;
  status: string;
  created_at: string;
}

const AdminFinance: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [stats, setStats] = useState({ total: 0, succeeded: 0, pending: 0 });

  useEffect(() => {
    const fetchFinance = async () => {
      setLoading(true);
      const { data } = await supabase
        .from('transactions')
        .select('id, type, source, amount, status, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (data) {
        const rows = data as FinanceTransaction[];
        setTransactions(rows);
        const total = rows.reduce((a, t) => a + Number(t.amount || 0), 0);
        const succeeded = rows
          .filter((t) => t.status === 'succeeded' || t.status === 'processed')
          .reduce((a, t) => a + Number(t.amount || 0), 0);
        const pending = rows
          .filter((t) => t.status === 'available' || t.status === 'pending')
          .reduce((a, t) => a + Number(t.amount || 0), 0);
        setStats({ total, succeeded, pending });
      }
      setLoading(false);
    };
    void fetchFinance();
  }, []);

  const fmt = (n: number) => `NGN ${n.toLocaleString()}`;

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform financials"
        description="Track total transaction volume, settled payouts, and pending ledger balances."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label="Total volume" value={fmt(stats.total)} hint="Recent 50 entries" icon={DollarSign} highlight />
        <MetricTile label="Settled" value={fmt(stats.succeeded)} hint="Processed payouts" icon={TrendingUp} />
        <MetricTile label="Available & pending" value={fmt(stats.pending)} hint="In partner wallets" icon={DollarSign} />
      </div>

      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="text-base font-medium text-foreground">Recent ledger activity</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {transactions.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={DollarSign} title="No transactions recorded yet" />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
                      {tx.type === 'payout' ? (
                        <ArrowUpRight size={16} strokeWidth={1.6} />
                      ) : (
                        <ArrowDownRight size={16} strokeWidth={1.6} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium capitalize text-foreground">{tx.type}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {tx.source || 'Platform'} · {new Date(tx.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <StatusBadge
                      tone={tx.status === 'succeeded' || tx.status === 'processed' ? 'active' : 'pending'}
                      label={tx.status}
                    />
                    <span className="font-mono text-sm font-medium tabular-nums text-foreground">
                      {fmt(Number(tx.amount || 0))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminFinance;
