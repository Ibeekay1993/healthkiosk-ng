import React from 'react';
import { Clock } from 'lucide-react';

interface VerificationNoticeProps {
  verified: boolean;
  role: string;
}

/**
 * Calm inline notice when partner credentials await admin review.
 */
export const VerificationNotice: React.FC<VerificationNoticeProps> = ({ verified, role }) => {
  if (verified) return null;

  const target =
    role === 'Doctor'
      ? 'patient consultations'
      : role === 'Delivery Rider'
        ? 'dispatch assignments'
        : 'incoming partner orders';

  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#B7CCD3] bg-[#DDECEF]/60 px-4 py-3.5 text-sm">
      <Clock size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#465A63]" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium text-[#0C1A21]">
          <span className="h-2 w-2 rounded-full bg-amber-600" aria-hidden="true" />
          Verification in progress
        </p>
        <p className="mt-0.5 text-sm text-[#263840]">
          Your credentials are queued for administrator approval before {target} are routed to this workspace.
        </p>
      </div>
    </div>
  );
};

export default VerificationNotice;
