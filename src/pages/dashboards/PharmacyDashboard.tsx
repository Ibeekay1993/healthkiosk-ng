import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePharmacyDashboardData } from '@/hooks/use-healthkiosk-data';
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
  ArrowDownLeft,
  ArrowRight,
  ClipboardList,
  FileText,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  Pill,
  ShoppingCart,
  Wallet,
} from 'lucide-react';

interface PharmacyOrderItem {
  id: string;
  total_amount?: number | null;
  delivery_type?: string | null;
  delivery_address?: string | null;
  patients?: {
    id?: string;
    full_name?: string | null;
    phone?: string | null;
    address?: string | null;
  } | null;
  prescriptions?: {
    id?: string;
    notes?: string | null;
    medication_list?: Array<{ name?: string; dosage?: string; frequency?: string }> | null;
    doctors?: { full_name?: string | null } | null;
  } | null;
}

const PharmacyDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [dispensingId, setDispensingId] = useState<string | null>(null);

  const { data: dashboardData, isLoading: queryLoading } = usePharmacyDashboardData(user?.id);

  const verified = dashboardData?.verified || false;
  const pendingOrders = (dashboardData?.pendingOrders || []) as PharmacyOrderItem[];
  const dispensedCount = dashboardData?.dispensedCount || 0;
  const balance = dashboardData?.balance || 0;
  const transactions = dashboardData?.transactions || [];

  const handleDispense = async (order: PharmacyOrderItem) => {
    if (!user || !verified) return;
    setDispensingId(order.id);
    try {
      const { error: rpcErr } = await supabase.rpc('dispense_prescription_order', {
        order_id_arg: order.id,
      });
      if (rpcErr) throw rpcErr;
      toast({
        title: 'Prescription dispensed',
        description:
          order.delivery_type === 'pickup'
            ? 'Marked ready for patient counter pickup.'
            : 'Marked ready for rider dispatch pickup.',
      });
      queryClient.invalidateQueries({ queryKey: ['pharmacyDashboard', user.id] });
    } catch (error: unknown) {
      toast({
        title: 'Dispense failed',
        description: error instanceof Error ? error.message : 'Unable to confirm dispense.',
        variant: 'destructive',
      });
    } finally {
      setDispensingId(null);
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
        title="Pharmacy desk"
        description={dashboardData?.pharmacyName || profile.business_name || profile.full_name || 'Prescription fulfillment center'}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/prescriptions')}>
              <ClipboardList size={15} strokeWidth={1.6} className="mr-1.5" />
              All orders
            </Button>
            <Button size="sm" onClick={() => navigate('/dashboards/pharmacy/wallet')}>
              <Wallet size={15} strokeWidth={1.6} className="mr-1.5" />
              Ledger
            </Button>
          </div>
        }
      />

      <VerificationNotice verified={verified} role="Pharmacy" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile label="Pending Rx queue" value={pendingOrders.length} hint="Awaiting verification & packing" icon={ShoppingCart} />
        <MetricTile label="Dispensed orders" value={dispensedCount} hint="Ready or completed" icon={PackageCheck} />
        <MetricTile label="Available balance" value={`NGN ${balance.toLocaleString()}`} hint="Dispensing earnings" icon={Wallet} highlight />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Incoming prescriptions</CardTitle>
            <StatusBadge tone={pendingOrders.length > 0 ? 'pending' : 'neutral'} label={`${pendingOrders.length} waiting`} />
          </CardHeader>
          <CardContent className="p-0">
            {pendingOrders.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Pill}
                  title="No pending prescriptions"
                  description="Patient prescription orders routed to this pharmacy will appear here."
                />
              </div>
            ) : (
              <div className="divide-y divide-[#B7CCD3]">
                {pendingOrders.map((order) => {
                  const medications = Array.isArray(order.prescriptions?.medication_list)
                    ? order.prescriptions.medication_list
                    : [];
                  const destination = order.delivery_address || order.patients?.address;
                  const patientId = order.patients?.id;
                  const isBusy = dispensingId === order.id;

                  return (
                    <div key={order.id} className="flex flex-col justify-between gap-4 px-5 py-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-medium text-[#465A63]">
                            #OR-{order.id.slice(0, 6).toUpperCase()}
                          </span>
                          {patientId ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate(`/reports?patientId=${encodeURIComponent(patientId)}`, {
                                  state: { patientId, patientName: order.patients?.full_name },
                                })
                              }
                              className="truncate text-sm font-medium text-[#0B5F73] hover:underline"
                            >
                              {order.patients?.full_name || 'Patient'}
                            </button>
                          ) : (
                            <p className="truncate text-sm font-medium text-[#0C1A21]">
                              {order.patients?.full_name || 'Patient'}
                            </p>
                          )}
                          <StatusBadge tone="neutral" label={order.delivery_type || 'delivery'} />
                        </div>

                        {order.prescriptions?.doctors?.full_name && (
                          <p className="text-sm text-[#465A63]">
                            Prescribed by Dr. {order.prescriptions.doctors.full_name}
                          </p>
                        )}

                        {medications.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {medications.map((med, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-[#B7CCD3] bg-[#F4F8F9] px-2.5 py-1 text-sm font-medium text-[#263840]"
                              >
                                {med.name || 'Medication'} {med.dosage ? `· ${med.dosage}` : ''}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-[#465A63]">Standard prescription pack</p>
                        )}

                        {order.prescriptions?.notes && (
                          <p className="text-sm text-[#263840]">Note: {order.prescriptions.notes}</p>
                        )}

                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#465A63]">
                          {destination && (
                            <span className="flex items-center gap-1.5">
                              <MapPin size={14} strokeWidth={1.6} className="shrink-0" />
                              <span className="truncate">{destination}</span>
                            </span>
                          )}
                          {order.patients?.phone && (
                            <span className="flex items-center gap-1.5 font-mono">
                              <Phone size={14} strokeWidth={1.6} className="shrink-0" />
                              <span>{order.patients.phone}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        {patientId && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              navigate(`/reports?patientId=${encodeURIComponent(patientId)}`, {
                                state: { patientId, patientName: order.patients?.full_name },
                              })
                            }
                          >
                            <FileText size={14} strokeWidth={1.6} className="mr-1.5" />
                            Patient record
                          </Button>
                        )}
                        <Button size="sm" onClick={() => void handleDispense(order)} disabled={!verified || isBusy}>
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              Confirm dispense
                              <ArrowRight className="ml-1.5 h-4 w-4" strokeWidth={1.6} />
                            </>
                          )}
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
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Recent payouts</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {transactions.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={Wallet} title="No ledger activity" />
              </div>
            ) : (
              <div className="divide-y divide-[#B7CCD3]">
                {transactions.map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <ArrowDownLeft size={16} strokeWidth={1.5} className="shrink-0 text-[#465A63]" />
                      <span className="truncate text-sm font-medium text-[#0C1A21]">{tx.source || 'Settlement'}</span>
                    </div>
                    <span className="font-mono text-sm font-medium tabular-nums text-[#0C1A21]">
                      +NGN {Number(tx.amount || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PharmacyDashboard;
