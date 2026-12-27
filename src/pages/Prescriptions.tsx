import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  PrescriptionsService,
  type LabRequestRecord,
  type PatientPrescription,
  type PharmacyOrderRecord,
  type RiderOrderRecord,
} from "@/services/api/prescriptions.service";
import { PharmacyOrdersView } from "@/features/prescriptions/PharmacyOrdersView";
import { LabRequestsView } from "@/features/prescriptions/LabRequestsView";
import { RiderDeliveriesView } from "@/features/prescriptions/RiderDeliveriesView";
import { PatientDoctorRxView } from "@/features/prescriptions/PatientDoctorRxView";

const Prescriptions = () => {
  const navigate = useNavigate();
  const { user, userRole, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [partnerVerified, setPartnerVerified] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [prescriptions, setPrescriptions] = useState<PatientPrescription[]>([]);
  const [pharmacyOrders, setPharmacyOrders] = useState<PharmacyOrderRecord[]>([]);
  const [labRequests, setLabRequests] = useState<LabRequestRecord[]>([]);
  const [openDeliveries, setOpenDeliveries] = useState<RiderOrderRecord[]>([]);
  const [myDeliveries, setMyDeliveries] = useState<RiderOrderRecord[]>([]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      if (userRole === "Pharmacy Partner") {
        const res = await PrescriptionsService.fetchPharmacyOrders(user.id);
        setPartnerVerified(res.verified);
        setPharmacyOrders(res.orders);
        return;
      }

      if (userRole === "Laboratory Partner") {
        const res = await PrescriptionsService.fetchLabRequests(user.id);
        setPartnerVerified(res.verified);
        setLabRequests(res.requests);
        return;
      }

      if (userRole === "Delivery Rider") {
        const res = await PrescriptionsService.fetchRiderDeliveries(user.id);
        setPartnerVerified(res.verified);
        setOpenDeliveries(res.openDeliveries);
        setMyDeliveries(res.myDeliveries);
        return;
      }

      if (userRole === "Doctor" || userRole === "Admin") {
        const list = await PrescriptionsService.fetchDoctorAdminPrescriptions(user.id, userRole);
        setPrescriptions(list);
        return;
      }

      const list = await PrescriptionsService.fetchPatientPrescriptions(user.id);
      setPrescriptions(list);
    } catch (error) {
      console.error("Error loading role prescriptions view:", error);
      toast({
        title: "Unable to load queue",
        description: "Please refresh or verify your network connection.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [user, userRole, toast]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/login");
      return;
    }
    void fetchData();
  }, [authLoading, user, navigate, fetchData]);

  const handleSelectVendor = (prescription: PatientPrescription) => {
    navigate("/vendor-selection", {
      state: {
        prescriptionId: prescription.id,
        routingMode: prescription.routing_mode,
        fulfillmentMode: prescription.fulfillment_mode,
        selectedVendorId: prescription.selected_vendor_id,
      },
    });
  };

  const handlePharmacyDispense = async (order: PharmacyOrderRecord) => {
    if (!partnerVerified) return;
    setBusyId(order.id);
    try {
      await PrescriptionsService.dispenseOrder(order.id);
      toast({
        title: "Prescription dispensed",
        description:
          order.delivery_type === "pickup"
            ? "Ready for patient counter pickup."
            : "Dispatched to delivery rider queue.",
      });
      await fetchData();
    } catch (err: unknown) {
      toast({
        title: "Dispense failed",
        description: err instanceof Error ? err.message : "Could not confirm dispense.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleLabAdvance = async (requestId: string, nextStatus: "sample_collected" | "processing") => {
    if (!partnerVerified) return;
    setBusyId(requestId);
    try {
      await PrescriptionsService.advanceLabRequestStatus(requestId, nextStatus);
      toast({
        title: "Diagnostic request updated",
        description: `Moved to ${nextStatus.replace(/_/g, " ")}.`,
      });
      await fetchData();
    } catch (err: unknown) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not update lab request.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAcceptDelivery = async (orderId: string) => {
    if (!partnerVerified) return;
    setBusyId(orderId);
    try {
      await PrescriptionsService.acceptDeliveryOrder(orderId);
      toast({ title: "Delivery accepted", description: "Order added to your active transit route." });
      await fetchData();
    } catch (err: unknown) {
      toast({
        title: "Unable to accept order",
        description: err instanceof Error ? err.message : "Try again in a moment.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteDelivery = async (orderId: string) => {
    setBusyId(orderId);
    try {
      await PrescriptionsService.completeDeliveryOrder(orderId);
      toast({ title: "Delivery completed", description: "Escrow delivery payout credited to your wallet." });
      await fetchData();
    } catch (err: unknown) {
      toast({
        title: "Unable to complete delivery",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#0B5F73]" />
      </div>
    );
  }

  if (userRole === "Pharmacy Partner") {
    return (
      <PharmacyOrdersView
        orders={pharmacyOrders}
        partnerVerified={partnerVerified}
        busyId={busyId}
        onDispense={(order) => void handlePharmacyDispense(order)}
        onOpenPatientRecord={(patientId) => navigate(`/reports?patientId=${patientId}`)}
      />
    );
  }

  if (userRole === "Laboratory Partner") {
    return (
      <LabRequestsView
        requests={labRequests}
        partnerVerified={partnerVerified}
        busyId={busyId}
        onAdvanceStatus={(id, next) => void handleLabAdvance(id, next)}
        onOpenLabRecord={(patientId) => navigate(`/reports?patientId=${patientId}&initialTab=labs`)}
      />
    );
  }

  if (userRole === "Delivery Rider") {
    return (
      <RiderDeliveriesView
        openDeliveries={openDeliveries}
        myDeliveries={myDeliveries}
        partnerVerified={partnerVerified}
        busyId={busyId}
        onAcceptDelivery={(id) => void handleAcceptDelivery(id)}
        onCompleteDelivery={(id) => void handleCompleteDelivery(id)}
      />
    );
  }

  return (
    <PatientDoctorRxView
      prescriptions={prescriptions}
      userRole={userRole}
      onNewPrescription={() => navigate("/dashboards/doctor/prescribe")}
      onSelectVendor={handleSelectVendor}
      onOpenPatient={(patientId) => navigate(`/reports?patientId=${patientId}&initialTab=prescriptions`)}
    />
  );
};

export default Prescriptions;
