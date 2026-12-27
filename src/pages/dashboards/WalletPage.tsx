import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, CreditCard, DollarSign, Loader2, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/clinical/PageHeader";
import { MetricTile } from "@/components/clinical/MetricTile";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";

export interface WalletSummaryItem {
  label: string;
  value: string;
}

export interface WalletPageProps {
  title: string;
  subtitle: string;
  balanceLabel: string;
  balanceValue?: string;
  dashboardPath: string;
  primaryActionLabel: string;
  primaryActionPath: string;
  summary: WalletSummaryItem[];
}

interface TransactionItem {
  id: string;
  source: string | null;
  type: string;
  amount: number;
  status: string;
  created_at: string | null;
}

const WalletPage = ({
  title,
  subtitle,
  balanceLabel,
  balanceValue,
  dashboardPath,
  primaryActionLabel,
  primaryActionPath,
  summary,
}: WalletPageProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [liveBalance, setLiveBalance] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    let active = true;
    const loadWallet = async () => {
      setLoading(true);
      const [walletRes, txRes] = await Promise.all([
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase
          .from("transactions")
          .select("id, source, type, amount, status, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      if (!active) return;
      setLiveBalance(Number(walletRes.data?.balance ?? 0));
      setTransactions((txRes.data as TransactionItem[]) || []);
      setLoading(false);
    };

    void loadWallet();
    return () => {
      active = false;
    };
  }, [user?.id]);

  const paidOutTotal = transactions
    .filter((t) => t.type === "withdrawal")
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const pendingTotal = transactions
    .filter((t) => t.status === "pending")
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);

  const displayBalance =
    liveBalance !== null ? `NGN ${liveBalance.toLocaleString()}` : balanceValue || "NGN 0";

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={subtitle}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate(dashboardPath)}>
              Back to workspace
            </Button>
            <Button size="sm" onClick={() => navigate(primaryActionPath)}>
              {primaryActionLabel}
              <ArrowRight className="ml-1.5 h-4 w-4" strokeWidth={1.6} />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile
          label={balanceLabel}
          value={loading ? "Loading..." : displayBalance}
          hint="Settled account balance"
          icon={Wallet}
          highlight
        />
        <MetricTile
          label="Paid out"
          value={liveBalance !== null ? `NGN ${paidOutTotal.toLocaleString()}` : summary[0]?.value || "NGN 0"}
          hint="Completed bank withdrawals"
          icon={DollarSign}
        />
        <MetricTile
          label="Pending settlement"
          value={liveBalance !== null ? `NGN ${pendingTotal.toLocaleString()}` : summary[1]?.value || "NGN 0"}
          hint={`${transactions.length} ledger entries`}
          icon={CreditCard}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="rounded-xl border border-border bg-card shadow-xs lg:col-span-2">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">
              Transaction ledger
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : transactions.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Wallet}
                  title="No ledger entries yet"
                  description="Completed consultations, dispensed prescriptions, and deliveries appear here automatically."
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {transactions.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-medium text-[#465A63]">
                          #{entry.id.slice(0, 6).toUpperCase()}
                        </span>
                        <p className="truncate text-sm font-medium text-[#0C1A21]">
                          {entry.source || (entry.type === "withdrawal" ? "Withdrawal" : "Payout")}
                        </p>
                      </div>
                      <p className="mt-0.5 text-sm text-[#465A63]">
                        {entry.created_at ? new Date(entry.created_at).toLocaleDateString() : "Recent"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge
                        tone={entry.status === "available" || entry.status === "processed" || entry.status === "succeeded" ? "active" : "pending"}
                        label={entry.status}
                      />
                      <span
                        className={`font-mono text-sm font-medium tabular-nums ${
                          entry.type === "payout" ? "text-emerald-700" : "text-foreground"
                        }`}
                      >
                        {entry.type === "payout" ? "+" : "-"}NGN {Number(entry.amount || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-border bg-card shadow-xs">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="text-base font-medium text-foreground">Navigation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 p-5">
            <Button
              variant="outline"
              className="h-10 w-full justify-between"
              onClick={() => navigate(dashboardPath)}
            >
              <span>Return to workspace</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="outline"
              className="h-10 w-full justify-between"
              onClick={() => navigate(primaryActionPath)}
            >
              <span>{primaryActionLabel}</span>
              <CreditCard className="h-4 w-4 text-muted-foreground" />
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default WalletPage;
