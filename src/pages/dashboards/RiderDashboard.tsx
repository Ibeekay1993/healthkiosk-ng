import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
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
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Phone,
  Truck,
  Wallet,
} from 'lucide-react';

interface RiderOrderItem {
  id: string;
  delivery_address?: string | null;
  delivery_fee?: number | null;
  vendors?: {
    pharmacy_name?: string | null;
    location?: string | null;
    phone?: string | null;
  } | null;
  patients?: {
    id?: string;
    full_name?: string | null;
    address?: string | null;
    phone?: string | null;
  } | null;
}

const RiderDashboard: React.FC = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [availableDeliveries, setAvailableDeliveries] = useState<RiderOrderItem[]>([]);
  const [activeDeliveries, setActiveDeliveries] = useState<RiderOrderItem[]>([]);
  const [balance, setBalance] = useState(0);
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data: riderData } = await supabase
      .from('delivery_riders')
      .select('id, verified')
      .eq('user_id', user.id)
      .maybeSingle();

    if (riderData) {
      setVerified(riderData.verified);
      const { data: active } = await supabase
        .from('orders')
        .select('id, delivery_address, delivery_fee, vendors(pharmacy_name, location, phone), patients(id, full_name, address, phone)')
        .eq('delivery_rider_id', riderData.id)
        .in('status', ['in_transit'])
        .order('created_at', { ascending: false });
      setActiveDeliveries((active as RiderOrderItem[]) || []);
    }

    const [availableRes, walletRes] = await Promise.all([
      supabase
        .from('orders')
        .select('id, delivery_address, delivery_fee, vendors(pharmacy_name, location, phone), patients(id, full_name, address, phone)')
        .eq('status', 'ready_for_delivery')
        .is('delivery_rider_id', null)
        .order('created_at', { ascending: false }),
      supabase.from('wallets').select('balance').eq('user_id', user.id).maybeSingle(),
    ]);

    setAvailableDeliveries((availableRes.data as RiderOrderItem[]) || []);
    if (walletRes.data) setBalance(Number(walletRes.data.balance || 0));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (authLoading || !user) return;
    void fetchData();

    const channel = supabase
      .channel('rider-orders')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: 'status=eq.ready_for_delivery' }, () => {
        void fetchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, authLoading, fetchData]);

  const handleAccept = async (orderId: string) => {
    if (!user || !verified) return;
    setBusyOrderId(orderId);
    try {
      const { error: rpcErr } = await supabase.rpc('accept_delivery_order', { order_id_arg: orderId });
      if (rpcErr) throw rpcErr;
      toast({ title: 'Delivery accepted', description: 'Order moved to active transit.' });
      await fetchData();
    } catch (error: unknown) {
      toast({
        title: 'Unable to accept delivery',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleComplete = async (orderId: string) => {
    if (!user) return;
    setBusyOrderId(orderId);
    try {
      const { error: rpcErr } = await supabase.rpc('complete_delivery_order', { order_id_arg: orderId });
      if (rpcErr) throw rpcErr;
      toast({ title: 'Delivery completed', description: 'Trip payout settled to your ledger.' });
      await fetchData();
    } catch (error: unknown) {
      toast({
        title: 'Unable to complete delivery',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyOrderId(null);
    }
  };

  if (authLoading || loading || !profile) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="animate-spin text-[#0B5F73]" size={28} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dispatch console"
        description={`Pickup and delivery assignments for ${profile.full_name || 'Rider'}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/prescriptions')}>
              <Package size={15} strokeWidth={1.6} className="mr-1.5" />
              Order queue
            </Button>
            <Button size="sm" onClick={() => navigate('/dashboards/rider/wallet')}>
              <Wallet size={15} strokeWidth={1.6} className="mr-1.5" />
              Payouts
            </Button>
          </div>
        }
      />

      <VerificationNotice verified={verified} role="Delivery Rider" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricTile
          label="Available balance"
          value={`NGN ${balance.toLocaleString()}`}
          hint="Delivery settlements"
          icon={Wallet}
          highlight
        />
        <MetricTile label="Available pickups" value={availableDeliveries.length} hint="Ready at pharmacies" icon={Package} />
        <MetricTile label="In transit" value={activeDeliveries.length} hint="Assigned to you" icon={Truck} />
      </div>

      {activeDeliveries.length > 0 && (
        <Card>
          <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Active transit</CardTitle>
            <StatusBadge tone="active" label={`${activeDeliveries.length} in transit`} />
          </CardHeader>
          <CardContent className="divide-y divide-[#B7CCD3] p-0">
            {activeDeliveries.map((order) => (
              <div key={order.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-medium text-[#465A63]">#OR-{order.id.slice(0, 6).toUpperCase()}</span>
                    <p className="text-sm font-medium text-[#0C1A21]">{order.patients?.full_name || 'Patient'}</p>
                    {order.delivery_fee ? (
                      <StatusBadge tone="neutral" mono label={`NGN ${Number(order.delivery_fee).toLocaleString()}`} />
                    ) : null}
                  </div>
                  <p className="flex items-center gap-1.5 text-sm text-[#465A63]">
                    <MapPin size={14} strokeWidth={1.6} />
                    From: {order.vendors?.pharmacy_name || 'Pharmacy'} — {order.vendors?.location || 'Location pending'}
                  </p>
                  <p className="flex items-center gap-1.5 text-sm text-[#263840]">
                    <Navigation size={14} strokeWidth={1.6} />
                    To: {order.patients?.address || order.delivery_address || 'Address pending'}
                  </p>
                  {(order.patients?.phone || order.vendors?.phone) && (
                    <p className="flex items-center gap-1.5 font-mono text-sm text-[#465A63]">
                      <Phone size={14} strokeWidth={1.6} />
                      <span>
                        {order.patients?.phone ? `Patient: ${order.patients.phone}` : ''}
                        {order.patients?.phone && order.vendors?.phone ? ' · ' : ''}
                        {order.vendors?.phone ? `Pharmacy: ${order.vendors.phone}` : ''}
                      </span>
                    </p>
                  )}
                </div>
                <Button size="sm" disabled={busyOrderId === order.id} onClick={() => void handleComplete(order.id)}>
                  {busyOrderId === order.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <CheckCircle2 size={14} strokeWidth={1.6} className="mr-1.5" />
                      Mark delivered
                    </>
                  )}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-5 py-4">
          <CardTitle className="text-base font-medium text-[#0C1A21]">Available pickups</CardTitle>
          <StatusBadge tone={availableDeliveries.length > 0 ? 'pending' : 'neutral'} label={`${availableDeliveries.length} open`} />
        </CardHeader>
        <CardContent className="p-0">
          {availableDeliveries.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={Package}
                title="No dispatches available"
                description="When partner pharmacies mark prescriptions ready for delivery, jobs appear here."
              />
            </div>
          ) : (
            <div className="divide-y divide-[#B7CCD3]">
              {availableDeliveries.map((order) => (
                <div key={order.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-medium text-[#465A63]">#OR-{order.id.slice(0, 6).toUpperCase()}</span>
                      <p className="text-sm font-medium text-[#0C1A21]">{order.patients?.full_name || 'Patient'}</p>
                      {order.delivery_fee ? (
                        <StatusBadge tone="neutral" mono label={`NGN ${Number(order.delivery_fee).toLocaleString()}`} />
                      ) : null}
                    </div>
                    <p className="flex items-center gap-1.5 text-sm text-[#465A63]">
                      <MapPin size={14} strokeWidth={1.6} /> {order.vendors?.pharmacy_name} — {order.vendors?.location}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm text-[#263840]">
                      <Navigation size={14} strokeWidth={1.6} /> {order.patients?.address || order.delivery_address || 'Delivery address'}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => void handleAccept(order.id)} disabled={!verified || busyOrderId === order.id}>
                    {busyOrderId === order.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Truck size={14} strokeWidth={1.6} className="mr-1.5" />
                        Accept pickup
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default RiderDashboard;
