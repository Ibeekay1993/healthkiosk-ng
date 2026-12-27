import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { AppSpinner } from "@/components/ui/AppSpinner";
import {
  PricingService,
  type ActiveSubscriptionSummary,
  type PatientHmoSummary,
  type SubscriptionPlan,
} from "@/services/api/pricing.service";

type BillingCycle = "weekly" | "monthly" | "yearly";

const Subscription: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [activeSub, setActiveSub] = useState<ActiveSubscriptionSummary | null>(null);
  const [hmo, setHmo] = useState<PatientHmoSummary>({ provider: null, policyNumber: null });
  const [loading, setLoading] = useState(true);
  const [plansUnavailable, setPlansUnavailable] = useState(false);
  const [requestingPlanId, setRequestingPlanId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      PricingService.listSubscriptionPlans(),
      user ? PricingService.getActiveSubscription(user.id) : Promise.resolve(null),
      user ? PricingService.getPatientHmo(user.id) : Promise.resolve({ provider: null, policyNumber: null }),
    ]).then(([planRes, subRes, hmoRes]) => {
      if (!active) return;
      setPlans(planRes.plans);
      setPlansUnavailable(planRes.unavailable);
      setActiveSub(subRes);
      setHmo(hmoRes);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const visiblePlans = plans.filter((p) => p.billing_cycle === cycle);

  const handleRequestPlan = async (plan: SubscriptionPlan) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setRequestingPlanId(plan.id);
    try {
      await PricingService.requestSubscription({
        userId: user.id,
        planId: plan.id,
        paymentMethod: "monnify_transfer",
      });
      toast({
        title: "Plan request saved",
        description: `${plan.name} is queued for payment confirmation.`,
      });
    } catch (err) {
      toast({
        title: "Unable to start plan",
        description: err instanceof Error ? err.message : "Unable to update your plan right now. Please try again shortly.",
        variant: "destructive",
      });
    } finally {
      setRequestingPlanId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plans, HMO & billing"
        description="Use pay-per-visit escrow, link your HMO / NHIA policy, or choose a weekly, monthly, or yearly care plan."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/pricing")}>
              Drug &amp; procedure prices
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={15} className="mr-1.5" />
              Back
            </Button>
          </div>
        }
      />

      {/* Current coverage summary */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="rounded-xl border border-[#B7CCD3] bg-white p-5 shadow-none">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[#465A63]">Pay-per-visit &amp; active plan</p>
              <h2 className="mt-1 text-base font-medium text-[#0C1A21]">
                {activeSub?.plan_name || "Standard pay-per-visit"}
              </h2>
            </div>
            <StatusBadge
              tone={activeSub ? "active" : "neutral"}
              label={activeSub ? `${activeSub.consultations_remaining} consults left` : "Pay once"}
            />
          </div>
          <p className="mt-2 text-sm text-[#263840]">
            {activeSub
              ? "Consultation credits apply automatically when you connect to a doctor."
              : "Pay per consultation via Monnify bank transfer, card, USSD, or OPay held in escrow until completion."}
          </p>
        </Card>

        <Card className="rounded-xl border border-[#B7CCD3] bg-white p-5 shadow-none">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-[#465A63]">HMO / NHIA coverage</p>
              <h2 className="mt-1 text-base font-medium text-[#0C1A21]">
                {hmo.provider || "No HMO linked yet"}
              </h2>
            </div>
            <StatusBadge
              tone={hmo.provider && hmo.policyNumber ? "active" : "neutral"}
              label={hmo.policyNumber || "Optional"}
            />
          </div>
          <p className="mt-2 text-sm text-[#263840]">
            Add your HMO provider and enrollee ID in your profile to use 10% co-pay pricing on covered NHIA medicines and pre-authorized visits.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/profile")}
            className="mt-3 border-[#B7CCD3] text-[#0C1A21]"
          >
            Update HMO details
          </Button>
        </Card>
      </div>

      {/* Subscription plans switcher */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-medium text-[#0C1A21]">Care subscription plans</h2>
            <p className="text-sm text-[#465A63]">
              Plans are loaded live from the database and editable by administrators.
            </p>
          </div>
          <div className="inline-grid grid-cols-3 gap-1 rounded-xl border border-[#B7CCD3] bg-white p-1">
            {(["weekly", "monthly", "yearly"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setCycle(item)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium capitalize transition-clinical ${
                  cycle === item ? "bg-[#0B5F73] text-white" : "text-[#263840] hover:text-[#0C1A21]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Card className="flex h-40 items-center justify-center rounded-xl border border-[#B7CCD3] bg-white shadow-none">
            <AppSpinner size="md" className="text-[#0B5F73]" />
          </Card>
        ) : plansUnavailable || visiblePlans.length === 0 ? (
          <Card className="rounded-xl border border-[#B7CCD3] bg-white p-5 text-sm text-[#263840] shadow-none">
            <p className="font-medium text-[#0C1A21]">
              {plansUnavailable
                ? "Subscription plans are currently being updated. Please check back shortly."
                : `No active ${cycle} plans published yet.`}
            </p>
            <p className="mt-1 text-[#465A63]">
              You can continue booking consultations anytime on pay-per-visit escrow or HMO coverage.
            </p>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visiblePlans.map((plan) => (
              <Card
                key={plan.id}
                className="flex flex-col justify-between rounded-xl border border-[#B7CCD3] bg-white p-5 shadow-none"
              >
                <div className="space-y-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#0C1A21]">{plan.name}</h3>
                    {plan.description && (
                      <p className="mt-1 text-sm text-[#465A63]">{plan.description}</p>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-semibold tabular-nums text-[#0C1A21]">
                    ₦{plan.price_ngn.toLocaleString()}
                    <span className="ml-1 font-sans text-sm font-normal text-[#465A63]">
                      / {plan.billing_cycle}
                    </span>
                  </p>
                  <ul className="space-y-2 border-t border-[#B7CCD3] pt-3 text-sm text-[#263840]">
                    <li className="flex items-center gap-2">
                      <Check size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                      <span>{plan.included_consultations} doctor consultation{plan.included_consultations === 1 ? "" : "s"} included</span>
                    </li>
                    {plan.includes_ai_triage && (
                      <li className="flex items-center gap-2">
                        <Check size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                        <span>Unlimited AI symptom triage</span>
                      </li>
                    )}
                    {plan.pharmacy_discount_percent > 0 && (
                      <li className="flex items-center gap-2">
                        <Check size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                        <span>{plan.pharmacy_discount_percent}% off partner pharmacy orders</span>
                      </li>
                    )}
                    {plan.lab_discount_percent > 0 && (
                      <li className="flex items-center gap-2">
                        <Check size={15} strokeWidth={1.6} className="shrink-0 text-[#0B5F73]" />
                        <span>{plan.lab_discount_percent}% off diagnostic lab orders</span>
                      </li>
                    )}
                  </ul>
                </div>

                <Button
                  className="mt-5 h-10 w-full bg-[#0B5F73] text-white hover:bg-[#094e5e]"
                  disabled={requestingPlanId === plan.id}
                  onClick={() => void handleRequestPlan(plan)}
                >
                  {requestingPlanId === plan.id ? (
                    <AppSpinner className="mr-2" />
                  ) : null}
                  Choose {plan.name}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Card className="flex flex-col justify-between gap-4 rounded-xl border border-[#B7CCD3] bg-white p-5 shadow-none sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
          <div>
            <h3 className="text-base font-medium text-[#0C1A21]">NHIA 2025 medicine &amp; procedure prices</h3>
            <p className="mt-0.5 text-sm text-[#465A63]">
              Browse official reference unit prices and estimated 10% HMO co-pay amounts before ordering.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate("/pricing")} className="shrink-0 border-[#B7CCD3] text-[#0C1A21]">
          Browse price list
        </Button>
      </Card>
    </div>
  );
};

export default Subscription;
