import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Check, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { useToast } from '@/hooks/use-toast';

interface PendingHospital {
  id: string;
  name: string;
  state: string | null;
  lga: string | null;
  address: string | null;
  created_at: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export const PendingHospitalsCard: React.FC = () => {
  const [items, setItems] = useState<PendingHospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await db
        .from('hospitals')
        .select('id, name, state, lga, address, created_at')
        .eq('is_verified', false)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) {
        setItems([]);
        return;
      }
      setItems((data || []) as PendingHospital[]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  const handleVerify = async (h: PendingHospital) => {
    setBusyId(h.id);
    try {
      const { error } = await db
        .from('hospitals')
        .update({ is_verified: true, updated_at: new Date().toISOString() })
        .eq('id', h.id);
      if (error) throw error;
      toast({ title: 'Hospital verified', description: `${h.name} is now listed for all users.` });
      setItems((prev) => prev.filter((item) => item.id !== h.id));
    } catch {
      toast({ title: 'Could not verify hospital', variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (h: PendingHospital) => {
    setBusyId(h.id);
    try {
      const { error } = await db.from('hospitals').delete().eq('id', h.id);
      if (error) throw error;
      toast({ title: 'Request removed', description: `${h.name} was deleted from the queue.` });
      setItems((prev) => prev.filter((item) => item.id !== h.id));
    } catch {
      toast({ title: 'Could not remove request', variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  if (loading || items.length === 0) return null;

  return (
    <Card className="overflow-hidden rounded-xl border border-[#B7CCD3] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B7CCD3] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Building2 size={16} strokeWidth={1.6} className="text-[#0B5F73]" />
          <h2 className="text-base font-medium text-[#0C1A21]">Hospital addition requests</h2>
        </div>
        <StatusBadge tone="pending" label={`${items.length} pending`} />
      </div>
      <div className="divide-y divide-[#B7CCD3]">
        {items.map((h) => (
          <div key={h.id} className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#0C1A21]">{h.name}</p>
              <p className="text-xs text-[#465A63]">
                {[h.lga, h.state].filter(Boolean).join(', ') || h.address || 'Location not provided'} ·{' '}
                {new Date(h.created_at).toLocaleDateString('en-NG')}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                onClick={() => void handleVerify(h)}
                disabled={busyId === h.id}
                className="h-8"
              >
                <Check size={14} strokeWidth={1.6} className="mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleRemove(h)}
                disabled={busyId === h.id}
                className="h-8 border-[#B7CCD3] text-[#465A63]"
              >
                <Trash2 size={14} strokeWidth={1.6} />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
};
