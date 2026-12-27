import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Banknote, ClipboardList, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/clinical/PageHeader";
import { PaymentRailSelector } from "@/components/clinical/PaymentRailSelector";
import { defaultPaymentRail, type PaymentRailId } from "@/lib/paymentRails";

type PreConsultationState = {
  consultation?: { id?: string; status?: string };
};

const PreConsultationForm = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as PreConsultationState | null) ?? null;

  const [symptoms, setSymptoms] = useState("");
  const [notes, setNotes] = useState("");
  const [urgency, setUrgency] = useState("moderate");
  const [paymentMethod, setPaymentMethod] = useState<PaymentRailId>(defaultPaymentRail);

  const consultationId = state?.consultation?.id;

  const summary = useMemo(() => {
    const parts = [symptoms, notes].filter(Boolean);
    return parts.join("\n\n");
  }, [symptoms, notes]);

  const handleContinue = () => {
    navigate("/consultation", {
      state: {
        consultation: state?.consultation,
        preConsultation: {
          consultationId,
          symptoms: summary || "No symptoms provided yet.",
          urgency,
          paymentMethod,
        },
      },
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8">
      <PageHeader
        meta="Pre-visit Intake"
        title="Clinical Intake Details"
        description="Share symptoms, medications, and allergies before entering the consultation room so the clinician starts prepared."
      />

      <div className="grid gap-6 lg:grid-cols-[1.45fr_0.85fr]">
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <ClipboardList className="h-4 w-4 text-primary" strokeWidth={1.6} />
              Consultation summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="pre-symptoms">Main symptoms</Label>
              <Textarea
                id="pre-symptoms"
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Describe what you are feeling, when it started, and what makes it better or worse."
                className="min-h-[120px] resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pre-notes">Medications & clinical history</Label>
              <Textarea
                id="pre-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Current medications, drug allergies, or chronic conditions to flag."
                className="min-h-[100px] resize-none"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="pre-urgency">Urgency level</Label>
              <select
                id="pre-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="low">Low — routine follow-up</option>
                <option value="moderate">Moderate — review within the hour</option>
                <option value="high">High — urgent clinician attention needed</option>
              </select>
            </div>

            <div className="space-y-2.5">
              <Label className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-primary" strokeWidth={1.6} />
                Preferred payment rail
              </Label>
              <PaymentRailSelector
                value={paymentMethod}
                onChange={setPaymentMethod}
                showDescription
              />
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Button variant="outline" onClick={() => navigate(-1)} className="w-full">
                Back
              </Button>
              <Button onClick={handleContinue} className="w-full">
                Continue to consultation
                <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.6} />
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <ClipboardList className="h-4 w-4 text-[#465A63]" strokeWidth={1.5} />
                Consultation flow
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-secondary-foreground">
              Your summary attaches directly to your queue ticket so the on-duty doctor reviews your context before video or chat starts.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <ShieldCheck className="h-4 w-4 text-[#465A63]" strokeWidth={1.5} />
                Clinical safety notice
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm leading-relaxed text-secondary-foreground">
              <p>Information entered here stays encrypted inside your care record.</p>
              <p>If you experience chest pain, severe bleeding, or trouble breathing, seek emergency hospital care immediately.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default PreConsultationForm;
