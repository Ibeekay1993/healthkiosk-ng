import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MapPin, Navigation, Phone, Store, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import {
  fulfillmentModeOptions,
  routingModeOptions,
  type FulfillmentMode,
  type RoutingMode,
} from '@/lib/fulfillment';
import { formatDistanceLabel, type Coordinates } from '@/lib/geo';
import { FulfillmentService, type ActiveVendor } from '@/services/api/fulfillment.service';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';
import { EmptyState } from '@/components/clinical/EmptyState';

type VendorSelectionState = {
  prescriptionId?: string;
  routingMode?: RoutingMode;
  fulfillmentMode?: FulfillmentMode;
  selectedVendorId?: string | null;
};

const VendorSelection = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const state = (location.state as VendorSelectionState | null) ?? null;
  const prescriptionId = state?.prescriptionId;

  const [vendors, setVendors] = useState<ActiveVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchLocation, setSearchLocation] = useState('');
  const [selectedVendor, setSelectedVendor] = useState<string | null>(state?.selectedVendorId || null);
  const [routingMode, setRoutingMode] = useState<RoutingMode>(state?.routingMode || 'patient_selected');
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>(state?.fulfillmentMode || 'either');
  const [patientId, setPatientId] = useState<string | null>(null);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestGps = useCallback(() => {
    navigator.geolocation?.getCurrentPosition(
      (position) => setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude }),
      () => undefined,
    );
  }, []);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const list = await FulfillmentService.listActiveVendors();
        if (active) setVendors(list);

        if (prescriptionId) {
          const { data } = await supabase
            .from('prescriptions')
            .select('id, patient_id, routing_mode, fulfillment_mode, selected_vendor_id')
            .eq('id', prescriptionId)
            .maybeSingle();

          if (active && data) {
            setPatientId(data.patient_id);
            if (data.routing_mode) setRoutingMode(data.routing_mode as RoutingMode);
            if (data.fulfillment_mode) setFulfillmentMode(data.fulfillment_mode as FulfillmentMode);
            if (data.selected_vendor_id) setSelectedVendor(data.selected_vendor_id);
          }
        }
      } catch {
        toast({ title: 'Error', description: 'Failed to load partner pharmacies.', variant: 'destructive' });
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadData();
    requestGps();
    return () => {
      active = false;
    };
  }, [prescriptionId, requestGps, toast]);

  const canChangeVendor = routingMode !== 'doctor_selected';

  const rankedVendors = useMemo(
    () =>
      FulfillmentService.rankVendors(vendors, {
        search: searchLocation,
        selectedVendorId: selectedVendor,
        userLocation,
        routingMode,
      }),
    [vendors, searchLocation, selectedVendor, userLocation, routingMode],
  );

  const handleConfirmOrder = async () => {
    if (!prescriptionId || !selectedVendor) {
      toast({ title: 'Select a pharmacy', description: 'Choose a pharmacy to proceed.', variant: 'destructive' });
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user: authUser },
        error: authErr,
      } = await supabase.auth.getUser();
      if (authErr || !authUser) {
        navigate('/login');
        return;
      }

      const { data: patientRecord } = await supabase
        .from('patients')
        .select('id, address')
        .eq('user_id', authUser.id)
        .maybeSingle();

      const targetPatientId = patientId || patientRecord?.id || null;
      if (!targetPatientId) {
        toast({ title: 'Patient record missing', description: 'Complete patient setup first.', variant: 'destructive' });
        return;
      }

      await FulfillmentService.submitPrescriptionOrder({
        prescriptionId,
        patientId: targetPatientId,
        vendorId: selectedVendor,
        routingMode,
        fulfillmentMode,
        deliveryAddress: patientRecord?.address || null,
      });

      toast({
        title: 'Prescription order submitted',
        description: `Queued for ${fulfillmentMode === 'pickup' ? 'pharmacy pickup' : 'delivery dispatch'}.`,
      });
      navigate('/reports', { state: { initialTab: 'prescriptions' } });
    } catch {
      toast({ title: 'Order failed', description: 'Unable to submit pharmacy order.', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={canChangeVendor ? 'Select pharmacy' : 'Assigned pharmacy'}
        description="Choose how and where your prescription should be fulfilled."
        meta={prescriptionId ? `#RX-${prescriptionId.slice(0, 6).toUpperCase()}` : undefined}
      />

      <div className="grid gap-3 md:grid-cols-3">
        {routingModeOptions.map((option) => (
          <Card
            key={option.value}
            className={`rounded-xl border p-4 ${
              routingMode === option.value ? 'border-[#0B5F73] bg-[#DDECEF]/60' : 'border-[#B7CCD3] bg-white'
            }`}
          >
            <p className="text-sm font-medium text-[#0C1A21]">{option.label}</p>
            <p className="mt-1 text-sm text-[#465A63]">{option.description}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <p className="text-sm font-medium text-[#0C1A21]">Fulfillment method</p>
          <div className="grid gap-2.5 md:grid-cols-3">
            {fulfillmentModeOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFulfillmentMode(option.value)}
                className={`rounded-lg border p-3.5 text-left transition-clinical ${
                  fulfillmentMode === option.value
                    ? 'border-[#0B5F73] bg-[#DDECEF]/60 text-[#0C1A21]'
                    : 'border-[#6F8A94] bg-white hover:border-[#0B5F73]'
                }`}
              >
                <p className="text-sm font-medium text-[#0C1A21]">{option.label}</p>
                <p className="mt-1 text-sm text-[#465A63]">{option.description}</p>
              </button>
            ))}
          </div>

          <div className="flex gap-2 border-t border-[#B7CCD3] pt-4">
            <Input
              placeholder="Filter by pharmacy name or location"
              value={searchLocation}
              onChange={(e) => setSearchLocation(e.target.value)}
              className="h-10 flex-1 text-sm"
            />
            <Button onClick={requestGps} variant="outline" className="h-10 gap-2">
              <Navigation size={15} strokeWidth={1.6} />
              Sort by distance
            </Button>
          </div>
        </CardContent>
      </Card>

      {rankedVendors.length === 0 ? (
        <EmptyState icon={Store} title="No active pharmacies found" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rankedVendors.map((vendor) => {
            const isSelected = selectedVendor === vendor.id;
            return (
              <Card
                key={vendor.id}
                onClick={() => (canChangeVendor || isSelected ? setSelectedVendor(vendor.id) : undefined)}
                className={`cursor-pointer rounded-xl border p-5 transition-clinical ${
                  isSelected ? 'border-[#0B5F73] bg-[#DDECEF]/55' : 'border-[#B7CCD3] bg-white hover:border-[#0B5F73]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-medium text-[#0C1A21]">{vendor.pharmacy_name}</h2>
                    <p className="flex items-center gap-1.5 text-sm font-medium text-[#465A63]">
                      <MapPin size={14} strokeWidth={1.6} />
                      <span>{vendor.location}</span>
                    </p>
                  </div>
                  <StatusBadge tone={isSelected ? 'active' : 'neutral'} label={isSelected ? 'Selected' : 'Available'} />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3 text-sm font-medium text-[#465A63]">
                  <span className="inline-flex items-center gap-1.5 font-mono">
                    <Phone size={14} strokeWidth={1.6} />
                    {vendor.phone || 'Contact via platform'}
                  </span>
                  <span className="font-mono">{formatDistanceLabel(userLocation, vendor.latitude, vendor.longitude)}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {selectedVendor && (
        <div className="sticky bottom-20 z-20 rounded-xl border border-border bg-white p-4 shadow-md lg:bottom-4">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-secondary-foreground">
              Ready to route prescription as{' '}
              <span className="font-medium text-foreground">{fulfillmentMode}</span>.
            </p>
            <Button onClick={() => void handleConfirmOrder()} disabled={submitting} className="h-10 w-full sm:w-auto">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm pharmacy order'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VendorSelection;
