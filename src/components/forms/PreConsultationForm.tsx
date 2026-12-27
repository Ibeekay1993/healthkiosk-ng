import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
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
  submitButtonText = 'Submit Information',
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
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="primary-complaint">Primary complaint</Label>
        <Textarea
          id="primary-complaint"
          placeholder="e.g., Persistent headache and low-grade fever"
          value={primaryComplaint}
          onChange={(e) => setPrimaryComplaint(e.target.value)}
          required
          className="min-h-[96px]"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="symptoms">Symptom timeline & notes</Label>
        <Textarea
          id="symptoms"
          placeholder="Describe onset, severity, and any medications taken"
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          className="min-h-[112px]"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="temperature">Temperature (°C)</Label>
          <Input
            id="temperature"
            type="text"
            placeholder="e.g., 37.5"
            value={temperature}
            onChange={(e) => setTemperature(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="blood-pressure">Blood pressure (mmHg)</Label>
          <Input
            id="blood-pressure"
            type="text"
            placeholder="e.g., 120/80"
            value={bloodPressure}
            onChange={(e) => setBloodPressure(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Preferred payment rail</Label>
        <PaymentRailSelector
          value={paymentMethod}
          onChange={setPaymentMethod}
          showDescription={false}
        />
      </div>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {submitButtonText}
      </Button>
    </form>
  );
};

export default PreConsultationForm;
