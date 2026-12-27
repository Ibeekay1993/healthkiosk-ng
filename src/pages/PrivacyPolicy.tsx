import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Bot, Eye, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";

const PrivacyPolicy: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-20 sm:px-6">
      <PageHeader
        title="Privacy policy"
        description="Nigeria Data Protection Act (NDPA 2023) health data governance"
        meta="Updated December 2026"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} /> Back
          </Button>
        }
      />

      <Card className="rounded-xl border border-border bg-card shadow-xs">
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-secondary-foreground sm:p-8">
          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <ShieldCheck size={16} strokeWidth={1.5} className="text-[#465A63]" />
              1. Scope
            </h2>
            <p>
              HealthKiosk NG operates a Nigerian telemedicine and distributed healthcare platform serving Patients, licensed Doctors, Pharmacies, Laboratories, Health Kiosk Partners, and Delivery Riders across web, Android, and iOS.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <Lock size={16} strokeWidth={1.5} className="text-[#465A63]" />
              2. Health &amp; Personal Data Processed
            </h2>
            <p>
              We process identity details (name, email, phone, state/LGA), clinical consultation history, vital signs (blood pressure, temperature, SpO2), prescriptions, laboratory orders, delivery addresses, and partner verification documents (MDCN/PCN/CAC licenses) solely to deliver medical care and fulfillment services under Nigeria Data Protection Act (NDPA 2023) safeguards.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <Bot size={16} strokeWidth={1.5} className="text-[#465A63]" />
              3. AI Intake &amp; Processors
            </h2>
            <p>
              When you use AI symptom triage or Vision Scan, symptom descriptions and uploaded document/symptom photos are transmitted over TLS to our authenticated backend edge functions and processed solely to organize clinical intake summaries for your doctor. Names, emails, and passwords are never used for marketing. Database storage runs on encrypted Supabase PostgreSQL with Row-Level Security and a Cloudflare Workers TLS edge gateway.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <Eye size={16} strokeWidth={1.5} className="text-[#465A63]" />
              4. Device Permissions
            </h2>
            <p>
              Camera and microphone permissions are requested only during active Video Consultations and Vision Scans. Location permission is requested only when matching nearby Health Kiosks, Pharmacies, or Laboratories.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="flex items-center gap-2 text-base font-medium text-foreground">
              <Trash2 size={16} strokeWidth={1.5} className="text-[#465A63]" />
              5. Retention &amp; Rights
            </h2>
            <p>
              Sessions lock automatically after inactivity (15–30 minutes depending on clinical role) to protect shared clinic and kiosk devices. Under NDPA 2023, contact{" "}
              <a href="mailto:privacy@healthkiosk.ng" className="font-medium text-primary underline underline-offset-2">
                privacy@healthkiosk.ng
              </a>{" "}
              to access, correct, export, or request deletion of eligible records.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
};

export default PrivacyPolicy;
