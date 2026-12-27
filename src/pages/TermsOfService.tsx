import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/clinical/PageHeader";

const TERMS_SECTIONS = [
  {
    number: "01",
    title: "Platform scope and relationship of parties",
    paragraphs: [
      "HealthKiosk NG provides secure telemedicine, biometric kiosk coordination, prescription routing, diagnostic laboratory scheduling, and dispatch software across Nigeria. By creating an account or accessing any workspace, you agree to these Terms of Service and our NDPA 2023 Privacy Policy.",
      "Clinical consultations, diagnoses, prescriptions, laboratory analyses, and medication dispensing are performed by independent licensed practitioners and accredited healthcare facilities verified on the platform.",
    ],
  },
  {
    number: "02",
    title: "Practitioner and partner credential verification",
    paragraphs: [
      "Doctors, Pharmacy Partners, Laboratory Partners, Health Kiosk Partners, and Delivery Riders must submit valid regulatory licences and identification documents (including MDCN, PCN, MLSCN, or CAC credentials as applicable) and receive administrative approval before clinical or fulfillment privileges activate.",
      "Partners must maintain active standing with their respective Nigerian regulatory councils and notify HealthKiosk NG immediately if any licence lapses, is suspended, or is restricted. Impersonating clinical credentials results in immediate termination and referral to regulatory authorities.",
    ],
  },
  {
    number: "03",
    title: "Clinical responsibility and automated intake tools",
    paragraphs: [
      "Automated symptom triage and document vision capture assist patients in organizing symptoms and medical slips prior to clinician review. Automated tools do not constitute medical diagnosis or treatment.",
      "Attending doctors remain solely responsible for independent clinical judgment, patient history verification, informed care advice, and any electronic prescriptions or diagnostic orders issued during a session.",
    ],
  },
  {
    number: "04",
    title: "Prescriptions, laboratory testing, and rider dispatch",
    paragraphs: [
      "Electronic prescriptions may be dispensed only by verified partner pharmacies in compliance with Pharmacists Council of Nigeria (PCN) and NAFDAC regulations. Controlled or restricted substances requiring physical hospital administration are not eligible for remote dispatch.",
      "Partner pharmacies and laboratories must seal fulfilled orders in tamper-evident packaging before handover. Delivery riders must protect patient privacy, verify recipient delivery details, and never open or alter clinical packages.",
    ],
  },
  {
    number: "05",
    title: "Escrow settlement, fees, and payout governance",
    paragraphs: [
      "Account registration is free. Applicable consultation, medication, diagnostic test, and delivery fees are disclosed in Nigerian Naira (NGN) prior to confirmation.",
      "Consultation payments are held in escrow during active care and release to the practitioner's wallet ledger once the session is marked complete and confirmed by the patient (or resolved under our clinical dispute review procedure). Manipulating completion states or off-platform fee solicitation is prohibited.",
    ],
  },
  {
    number: "06",
    title: "Data protection, confidentiality, and acceptable use",
    paragraphs: [
      "All users and partners must safeguard account credentials and respect patient confidentiality in compliance with the Nigeria Data Protection Act 2023 (NDPA) and the National Health Act 2014.",
      "Clinicians, kiosk operators, pharmacists, laboratory personnel, and riders may access patient information strictly for the active care or delivery task assigned to them. Unauthorized copying, scraping, credential sharing, or attempts to bypass Row-Level Security controls result in immediate account revocation and legal liability.",
    ],
  },
  {
    number: "07",
    title: "Service availability and governing law",
    paragraphs: [
      "While HealthKiosk NG engineers for high availability across low-bandwidth networks, remote consultations depend on telecommunications and device connectivity. Where video or chat quality is insufficient for safe clinical assessment, the attending doctor will direct the patient to an in-person facility.",
      "These Terms are governed by the laws of the Federal Republic of Nigeria.",
    ],
  },
];

const TermsOfService: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-20 sm:px-6">
      <PageHeader
        title="Terms of service"
        description="Clinical governance, practitioner licensing, data protection, and escrow rules"
        meta="Effective December 2026"
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} /> Back
          </Button>
        }
      />

      <div className="rounded-xl border border-[#B7CCD3] border-l-4 border-l-[#0B5F73] bg-white p-5 text-sm leading-relaxed text-[#263840]">
        <p className="font-medium text-[#0C1A21]">Emergency medical care exclusion</p>
        <p className="mt-1">
          HealthKiosk NG virtual consultations and symptom intake are not for medical emergencies. If you or someone near you experiences severe chest pain, difficulty breathing, heavy bleeding, stroke symptoms, seizures, or loss of consciousness, go immediately to the nearest hospital emergency department or call local emergency services.
        </p>
      </div>

      <Card className="rounded-xl border border-[#B7CCD3] bg-white shadow-none">
        <CardContent className="divide-y divide-[#B7CCD3] p-6 text-sm leading-relaxed text-[#263840] sm:p-8">
          {TERMS_SECTIONS.map((section, idx) => (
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
            <h2 className="text-base font-medium text-[#0C1A21]">Related policies and contact</h2>
            <p>
              Read our{" "}
              <Link to="/privacy" className="font-medium text-[#0B5F73] underline underline-offset-2">
                Privacy Policy &amp; NDPA Notice
              </Link>{" "}
              for full details on health data encryption and data subject rights. For clinical governance or billing questions, contact{" "}
              <a
                href="mailto:support@healthkiosk.ng"
                className="font-medium text-[#0B5F73] underline underline-offset-2"
              >
                support@healthkiosk.ng
              </a>.
            </p>
          </section>
        </CardContent>
      </Card>
    </div>
  );
};

export default TermsOfService;
