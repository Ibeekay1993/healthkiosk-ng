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
      <DialogContent className="max-w-lg gap-3 p-5">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="text-lg font-medium text-[#0C1A21]">Speak to a doctor</DialogTitle>
          <DialogDescription className="text-sm text-[#465A63]">
            Confirm your symptoms and preferred payment method.
          </DialogDescription>
        </DialogHeader>
        <PreConsultationForm prefilledData={prefilledData} onSubmit={onSubmit} />
      </DialogContent>
    </Dialog>
  );
};

export default ConsultationModal;
