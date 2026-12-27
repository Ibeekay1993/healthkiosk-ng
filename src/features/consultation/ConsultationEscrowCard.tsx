import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PaymentRailSelector } from "@/components/clinical/PaymentRailSelector";
import { getPaymentRailLabel, type PaymentRailId } from "@/lib/paymentRails";
import { Banknote, ShieldCheck } from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";

interface ConsultationEscrowCardProps {
  consultationFee: number | null;
  selectedPaymentRail: PaymentRailId;
  isConfirmingDone: boolean;
  onSelectPaymentRail: (rail: PaymentRailId) => void;
  onConfirmDone: () => void;
}

export function ConsultationEscrowCard({
  consultationFee,
  selectedPaymentRail,
  isConfirmingDone,
  onSelectPaymentRail,
  onConfirmDone,
}: ConsultationEscrowCardProps) {
  return (
    <Card className="rounded-xl border border-[#B7CCD3] bg-[#DDECEF]/45 shadow-none">
      <CardContent className="flex flex-col justify-between gap-5 p-5 md:flex-row md:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[#465A63]">
            <ShieldCheck size={16} strokeWidth={1.5} />
            <span className="text-xs font-medium text-[#0C1A21]">Payment held in escrow</span>
          </div>
          <h3 className="text-lg font-medium text-[#0C1A21]">Confirm consultation completion</h3>
          <p className="max-w-xl text-sm text-[#263840]">
            Doctor marked this session complete. Confirm to release{" "}
            {consultationFee != null ? (
              <span className="font-mono font-medium tabular-nums text-[#0C1A21]">
                NGN {consultationFee.toLocaleString()}
              </span>
            ) : (
              <span className="font-medium text-[#0C1A21]">agreed consultation escrow</span>
            )}{" "}
            via {getPaymentRailLabel(selectedPaymentRail)}.
          </p>
        </div>

        <div className="space-y-3 md:min-w-[340px]">
          <PaymentRailSelector
            value={selectedPaymentRail}
            onChange={onSelectPaymentRail}
            showDescription={false}
          />
          <Button onClick={onConfirmDone} disabled={isConfirmingDone} className="h-10 w-full">
            {isConfirmingDone ? (
              <AppSpinner />
            ) : (
              <>
                <Banknote size={16} strokeWidth={1.5} className="mr-2" /> Confirm done &amp; release payment
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
