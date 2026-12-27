import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";

const PRIVACY_SECTIONS = [
  {
    number: "01",
    title: "Data controller and regulatory framework",
    paragraphs: [
      "HealthKiosk NG operates as a Data Controller (and, where acting on instructions of verified healthcare facilities, a Data Processor) under the Nigeria Data Protection Act 2023 (NDPA), guidance issued by the Nigeria Data Protection Commission (NDPC), and clinical confidentiality obligations recognized under the National Health Act 2014.",
      "This policy governs how personal data and sensitive health data are collected, encrypted, accessed, retained, and protected across our web application, Android application, iOS web app, and partner health kiosk stations.",
    ],
  },
  {
    number: "02",
    title: "Categories of personal and health data processed",
    paragraphs: [
      "Account and identity records: full name, email address, phone number, date of birth, gender, state, Local Government Area (LGA), residential or delivery address, and emergency contact details.",
      "Sensitive health records (NDPA Section 30): biometric vital signs (blood pressure, body temperature, oxygen saturation, height, weight), blood group, genotype, allergies, chronic conditions, symptom intake notes, consultation transcripts, clinical diagnoses, electronic prescriptions, and diagnostic laboratory requests and results.",
      "Practitioner and partner verification records: Medical and Dental Council of Nigeria (MDCN) practising licences, Pharmacists Council of Nigeria (PCN) premises and superintendent credentials, Medical Laboratory Science Council of Nigeria (MLSCN) accreditations, Corporate Affairs Commission (CAC) filings, and rider identification documents.",
      "Financial and operational metadata: escrow payment status, payout wallet ledgers, transaction timestamps, session activity clocks, and security audit logs. Full payment card numbers or bank login credentials are never stored on HealthKiosk NG servers.",
    ],
  },
  {
    number: "03",
    title: "Lawful basis and purpose limitation",
    paragraphs: [
      "Sensitive health data is processed strictly upon your explicit consent for medical triage, consultation, prescription dispensing, and diagnostic testing, or where necessary for preventative or clinical care delivered by a verified healthcare professional bound by statutory confidentiality.",
      "Identity, credentialing, and ledger data are processed to perform our service contract with you, verify practitioner licences before clinical activation, settle escrowed service payments, and comply with Nigerian healthcare and financial anti-fraud obligations.",
      "HealthKiosk NG never sells personal or medical data, never shares clinical records with advertisers, and never uses patient health records for behavioral marketing.",
    ],
  },
  {
    number: "04",
    title: "Technical and organizational security architecture",
    paragraphs: [
      "Transport and edge isolation: all traffic is encrypted over HTTPS/TLS 1.3 with HTTP Strict Transport Security (HSTS). Requests pass through a hardened same-origin edge gateway that strips internal infrastructure headers and enforces Cache-Control: private, no-store on every authenticated and clinical API response so shared caches and proxies never store patient records.",
      "Database Row-Level Security (RLS): clinical tables enforce PostgreSQL Row-Level Security isolating records by authenticated user identity and active care relationship. Doctors, pharmacies, laboratories, and riders can view only the specific patient records assigned to their active consultation or fulfillment order.",
      "Shared terminal and session protection: automated inactivity locks and maximum session lifetimes protect accounts on shared clinic desks and neighbourhood health kiosks, clearing local query caches immediately upon sign-out or identity change.",
    ],
  },
  {
    number: "05",
    title: "Automated symptom intake and human doctor oversight",
    paragraphs: [
      "When you use symptom intake chat or document vision capture, your inputs are transmitted over encrypted channels to authenticated backend inference functions solely to organize structured intake notes for clinician review.",
      "In accordance with NDPA Section 37, no diagnosis, prescription, or clinical eligibility decision is made solely by automated processing. Only verified human doctors issue medical advice, diagnoses, prescriptions, and laboratory orders.",
    ],
  },
  {
    number: "06",
    title: "Infrastructure processors and cross-border safeguards",
    paragraphs: [
      "Core database, authentication, edge routing, and clinical intake services operate on vetted cloud infrastructure bound by confidentiality and data processing terms aligned with NDPA Part V cross-border data transfer safeguards.",
      "Patient identifiable records are excluded from third-party AI model training datasets.",
    ],
  },
  {
    number: "07",
    title: "Data retention and statutory medical records",
    paragraphs: [
      "Account profile data is retained while your account remains active. Clinical encounter notes, prescriptions, and diagnostic laboratory records are retained in accordance with applicable Nigerian medical record retention standards to preserve continuity of care and clinical auditability.",
      "When you request account closure, non-statutory profile data is deleted or irreversibly anonymized within 30 days, while records subject to mandatory clinical or financial audit retention are restricted from active processing until their statutory period expires.",
    ],
  },
  {
    number: "08",
    title: "Your NDPA data subject rights and breach notification",
    paragraphs: [
      "Under NDPA 2023 Part VI, you have the right to request access to your personal and health data, rectify inaccurate entries, export portable copies of your records, restrict or object to eligible processing, and withdraw consent at any time without affecting prior lawful care.",
      "In the event of a personal data breach presenting a high risk to user rights and freedoms, HealthKiosk NG notifies the Nigeria Data Protection Commission within 72 hours of confirmation and communicates protective guidance directly to affected users.",
    ],
  },
];

const PrivacyPolicy: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-20 sm:px-6">
      <PageHeader
        title="Privacy policy and data protection"
        description="Nigeria Data Protection Act (NDPA 2023) and clinical record governance"
        meta="Effective December 2026"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} /> Back
          </Button>
        }
      />

      <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
        <CardContent className="divide-y divide-[#B7CCD3] p-6 text-sm leading-relaxed text-[#263840] sm:p-8">
          {PRIVACY_SECTIONS.map((section, idx) => (
            <section
              key={section.number}
              className={idx === 0 ? "space-y-2.5 pb-6" : "space-y-2.5 py-6 last:pb-0"}
            >
              <div className="flex items-baseline gap-2.5">
                <span className="text-xs font-semibold text-[#0B5F73]">{section.number}</span>
                <h2 className="text-base font-medium text-[#0C1A21]">{section.title}</h2>
              </div>
              <div className="space-y-2.5 pl-6">
                {section.paragraphs.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          <section className="space-y-2 pt-6">
            <h2 className="text-base font-medium text-[#0C1A21]">
              Data Protection Officer and privacy requests
            </h2>
            <p>
              To exercise your NDPA rights, request a medical record export, or report a security concern, contact our Data Protection Office at{" "}
              <a
                href="mailto:privacy@healthkiosk.ng"
                className="font-medium text-[#0B5F73] underline underline-offset-2"
              >
                privacy@healthkiosk.ng
              </a>{" "}
              or call the clinical helpline on{" "}
              <a
                href="tel:08081438128"
                className="font-medium text-[#0B5F73] underline underline-offset-2"
              >
                0808 143 8128
              </a>. You may also lodge a complaint with the Nigeria Data Protection Commission (NDPC).
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
};

export default PrivacyPolicy;
