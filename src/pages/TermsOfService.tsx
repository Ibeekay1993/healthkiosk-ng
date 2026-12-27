import React from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, FileText, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";

const TermsOfService: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-20 sm:px-6">
      <PageHeader
        title="Terms of service"
        description="Clinical governance, escrow settlement, and platform rules"
        meta="Updated December 2026"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} /> Back
          </Button>
        }
      />

      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-secondary-foreground sm:p-8">
          <section className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-amber-950">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <AlertTriangle size={16} strokeWidth={1.5} className="text-[#465A63]" />
              Emergency Medical Notice
            </h2>
            <p className="text-xs leading-relaxed">
              HealthKiosk NG AI triage and virtual consultations are not a substitute for emergency hospital care. In life-threatening situations (severe chest pain, breathing failure, severe bleeding, unconsciousness), immediately visit the nearest emergency center.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <Stethoscope size={16} strokeWidth={1.5} className="text-[#465A63]" />
              1. Clinical Care &amp; Verification
            </h2>
            <p>
              Medical advice and prescriptions on HealthKiosk NG are issued exclusively by verified licensed practitioners reviewed through our onboarding credential audit. AI triage assists intake only and never prescribes medication independently.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <FileText size={16} strokeWidth={1.5} className="text-[#465A63]" />
              2. Payments &amp; Conduct
            </h2>
            <p>
              Consultation fees held during live sessions release to clinicians upon session completion and patient confirmation. Attempting to bypass access controls, impersonate credentials, or manipulate ledgers results in account termination.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
};

export default TermsOfService;
