import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/clinical/PageHeader';
import { StatusBadge } from '@/components/clinical/StatusBadge';

const Subscription: React.FC = () => {
  const navigate = useNavigate();

  const coreFeatures = [
    'Unlimited vitals logging across kiosk stations and self-entry',
    'AI symptom triage intake with clinician summary handoff',
    'Encrypted patient archive for consultations, prescriptions, and labs',
    'Per-encounter NGN settlement through verified pharmacies and riders',
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Care access & billing"
        description="HealthKiosk NG operates on a pay-per-encounter basis without recurring hidden platform fees."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
            <ArrowLeft size={15} className="mr-1.5" />
            Back
          </Button>
        }
      />

      <Card className="max-w-3xl rounded-xl border border-[#0B5F73] bg-white p-6 shadow-none">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#0C1A21]">Standard patient access</h2>
            <StatusBadge tone="active" label="Included" />
          </div>

          <div className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#0C1A21]">Free account access</span>
            <span className="text-sm text-[#465A63]">· Pay only for consultations, lab tests, and medication orders</span>
          </div>

          <p className="text-sm leading-relaxed text-[#263840]">
            Consultation fees, pharmacy prescriptions, diagnostic panels, and delivery fees are quoted live at checkout or on confirmation of each order.
          </p>

          <ul className="space-y-2.5 border-t border-[#B7CCD3] pt-4">
            {coreFeatures.map((feature) => (
              <li key={feature} className="flex items-center gap-2.5 text-sm text-[#0C1A21]">
                <Check size={16} strokeWidth={1.5} className="shrink-0 text-[#465A63]" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            onClick={() => navigate('/consultation')}
            className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
          >
            Start consultation
          </Button>
          <Button variant="outline" onClick={() => navigate('/find-kiosk')} className="border-[#B7CCD3] text-[#0C1A21]">
            Find kiosk station
          </Button>
        </div>
      </Card>

      <Card className="flex max-w-3xl flex-col justify-between gap-4 rounded-xl border border-[#B7CCD3] bg-white p-6 shadow-none sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <ShieldCheck size={18} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
          <div>
            <h3 className="text-base font-medium text-[#0C1A21]">Clinic &amp; kiosk network stations</h3>
            <p className="mt-0.5 text-sm text-[#263840]">
              Locate verified partner pharmacies, diagnostic laboratories, and walk-in health kiosks near you.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/find-kiosk')} className="shrink-0 border-[#B7CCD3] text-[#0C1A21]">
          View station network
        </Button>
      </Card>
    </div>
  );
};

export default Subscription;
