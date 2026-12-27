import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, Truck } from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";
import { VerificationNotice } from "@/components/clinical/VerificationNotice";
import {
  formatRxStatusLabel,
  getRxStatusTone,
  type RiderOrderRecord,
} from "@/services/api/prescriptions.service";

interface RiderDeliveriesViewProps {
  openDeliveries: RiderOrderRecord[];
  myDeliveries: RiderOrderRecord[];
  partnerVerified: boolean;
  busyId: string | null;
  onAcceptDelivery: (orderId: string) => void;
  onCompleteDelivery: (orderId: string) => void;
}

export function RiderDeliveriesView({
  openDeliveries,
  myDeliveries,
  partnerVerified,
  busyId,
  onAcceptDelivery,
  onCompleteDelivery,
}: RiderDeliveriesViewProps) {
  const inTransit = myDeliveries.filter((o) => o.status === "in_transit");
  const completedTrips = myDeliveries.filter((o) => o.status === "delivered");

  const renderCard = (order: RiderOrderRecord, mode: "open" | "transit" | "done") => (
    <Card key={order.id} className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 border-b border-[#B7CCD3] px-5 py-4">
        <div className="space-y-1">
          <span className="font-mono text-sm font-medium text-[#0C1A21]">
            #DLV-{order.id.slice(0, 6).toUpperCase()}
          </span>
          <CardTitle className="text-base font-semibold text-[#0C1A21]">
            {order.vendors?.pharmacy_name || "Partner pharmacy"} {"->"}{" "}
            {order.patients?.full_name || "Patient dropoff"}
          </CardTitle>
        </div>
        <StatusBadge tone={getRxStatusTone(order.status)} label={formatRxStatusLabel(order.status)} />
      </CardHeader>

      <CardContent className="space-y-4 p-5 text-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
            <p className="font-medium text-[#465A63]">Pickup pharmacy</p>
            <p className="mt-1 font-medium text-[#0C1A21]">
              {order.vendors?.pharmacy_name || "Assigned pharmacy"}
            </p>
            {order.vendors?.location && <p className="text-[#263840]">{order.vendors.location}</p>}
            {order.vendors?.phone && <p className="text-[#465A63]">{order.vendors.phone}</p>}
          </div>

          <div className="rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3">
            <p className="font-medium text-[#465A63]">Patient dropoff</p>
            <p className="mt-1 font-medium text-[#0C1A21]">
              {order.patients?.full_name || "Verified patient"}
            </p>
            <p className="text-[#263840]">
              {order.delivery_address || order.patients?.address || "Address provided on dispatch"}
            </p>
            {order.patients?.phone && <p className="text-[#465A63]">{order.patients.phone}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B7CCD3] pt-3">
          <span className="font-medium text-[#0C1A21]">
            {order.delivery_fee != null
              ? `Delivery fee: NGN ${Number(order.delivery_fee).toLocaleString()}`
              : "Escrow delivery fee"}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {mode === "open" && (
              <Button
                size="sm"
                disabled={!partnerVerified || busyId === order.id}
                onClick={() => onAcceptDelivery(order.id)}
                className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
              >
                {busyId === order.id ? (
                  <AppSpinner className="mr-1.5" />
                ) : (
                  <Truck size={16} strokeWidth={1.5} className="mr-1.5" />
                )}
                Accept delivery
              </Button>
            )}
            {mode === "transit" && (
              <Button
                size="sm"
                disabled={busyId === order.id}
                onClick={() => onCompleteDelivery(order.id)}
                className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
              >
                {busyId === order.id ? (
                  <AppSpinner className="mr-1.5" />
                ) : (
                  <CheckCircle2 size={16} strokeWidth={1.5} className="mr-1.5" />
                )}
                Confirm delivered
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dispatch order queue"
        description="Accept dispensed pharmacy packages and confirm completed deliveries for escrow settlement."
      />
      <VerificationNotice verified={partnerVerified} role="Delivery Rider" />
      <Tabs defaultValue="open" className="w-full space-y-4">
        <TabsList className="h-10 rounded-lg border border-[#B7CCD3] bg-white p-1">
          <TabsTrigger value="open" className="rounded-md text-sm">
            Open queue ({openDeliveries.length})
          </TabsTrigger>
          <TabsTrigger value="transit" className="rounded-md text-sm">
            In transit ({inTransit.length})
          </TabsTrigger>
          <TabsTrigger value="done" className="rounded-md text-sm">
            Completed ({completedTrips.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="open" className="space-y-4">
          {openDeliveries.length === 0 ? (
            <EmptyState icon={Truck} title="No open deliveries ready right now" />
          ) : (
            openDeliveries.map((order) => renderCard(order, "open"))
          )}
        </TabsContent>
        <TabsContent value="transit" className="space-y-4">
          {inTransit.length === 0 ? (
            <EmptyState icon={Truck} title="No deliveries currently in transit" />
          ) : (
            inTransit.map((order) => renderCard(order, "transit"))
          )}
        </TabsContent>
        <TabsContent value="done" className="space-y-4">
          {completedTrips.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="No completed trips recorded" />
          ) : (
            completedTrips.map((order) => renderCard(order, "done"))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
