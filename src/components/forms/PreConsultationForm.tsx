import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AppSpinner } from '@/components/ui/AppSpinner';
import { PaymentRailSelector } from '@/components/clinical/PaymentRailSelector';
import { defaultPaymentRail, type PaymentRailId } from '@/lib/paymentRails';
import type { PreConsultationSubmission } from '@/types/domain';

interface PreConsultationFormProps {
  prefilledData?: {
    primaryComplaint?: string;
    symptoms?: string;
  };
  onSubmit: (formData: PreConsultationSubmission) => Promise<void>;
  submitButtonText?: string;
}

const PreConsultationForm: React.FC<PreConsultationFormProps> = ({
  prefilledData,
  onSubmit,
  submitButtonText = 'Connect to doctor',
}) => {
  const [primaryComplaint, setPrimaryComplaint] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [temperature, setTemperature] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentRailId>(defaultPaymentRail);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (prefilledData) {
      setPrimaryComplaint(prefilledData.primaryComplaint || '');
      setSymptoms(prefilledData.symptoms || '');
    }
  }, [prefilledData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      await onSubmit({
        primaryComplaint,
        symptoms,
        vitals: {
          temperature,
          bloodPressure,
        },
        paymentMethod,
      });
    } catch (err) {
      console.error('Error during form submission:', err);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="primary-complaint" className="text-sm font-medium text-[#0C1A21]">
          Primary complaint
        </Label>
        <Input
          id="primary-complaint"
          placeholder="e.g., Sore throat and mild fever"
          value={primaryComplaint}
          onChange={(e) => setPrimaryComplaint(e.target.value)}
          required
          className="h-9 text-sm"
        />
      </div>

      <div className="space-y-1">
        <Label htmlFor="symptoms" className="text-sm font-medium text-[#0C1A21]">
          Symptom timeline &amp; notes
        </Label>
        <Textarea
          id="symptoms"
          rows={2}
          placeholder="Onset, severity, and any medications taken"
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          className="min-h-[60px] resize-none text-sm"
        />
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <Label htmlFor="temperature" className="text-sm font-medium text-[#0C1A21]">
            Temperature (°C)
          </Label>
          <Input
            id="temperature"
            type="text"
            placeholder="37.5"
            value={temperature}
            onChange={(e) => setTemperature(e.target.value)}
            className="h-9 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="blood-pressure" className="text-sm font-medium text-[#0C1A21]">
            Blood pressure
          </Label>
          <Input
            id="blood-pressure"
            type="text"
            placeholder="120/80"
            value={bloodPressure}
            onChange={(e) => setBloodPressure(e.target.value)}
            className="h-9 text-sm"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-[#0C1A21]">Preferred payment rail</Label>
        <PaymentRailSelector
          value={paymentMethod}
          onChange={setPaymentMethod}
          showDescription={false}
        />
      </div>

      <Button type="submit" className="h-10 w-full bg-[#0B5F73] text-white hover:bg-[#094e5e]" disabled={loading}>
        {loading && <AppSpinner className="mr-2" />}
        {submitButtonText}
      </Button>
    </form>
  );
};

export default PreConsultationForm;
