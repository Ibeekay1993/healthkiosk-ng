import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import PreConsultationForm from '@/components/forms/PreConsultationForm';
import type { PaymentRailId } from '@/lib/paymentRails';

interface ConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (formData: {
    primaryComplaint: string;
    symptoms: string;
    vitals: { temperature: string; bloodPressure: string; };
    paymentMethod?: PaymentRailId;
  }) => Promise<void>;
  prefilledData: { 
    primaryComplaint: string;
    symptoms: string;
  };
}

const ConsultationModal: React.FC<ConsultationModalProps> = ({ isOpen, onClose, onSubmit, prefilledData }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Speak to a Doctor</DialogTitle>
          <DialogDescription>
            Please fill out this form before we connect you with a doctor.
          </DialogDescription>
        </DialogHeader>
        <PreConsultationForm prefilledData={prefilledData} onSubmit={onSubmit} />
      </DialogContent>
    </Dialog>
  );
};

export default ConsultationModal;
