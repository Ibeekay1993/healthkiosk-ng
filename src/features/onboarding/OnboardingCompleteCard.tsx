import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VerificationNotice } from "@/components/clinical/VerificationNotice";

export function OnboardingCompleteCard({
  userRole,
  needsVerification,
  onOpenWorkspace,
}: {
  userRole: string;
  needsVerification: boolean;
  onOpenWorkspace: () => void;
}) {
  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-16 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
        <CheckCircle2 size={18} strokeWidth={1.5} />
      </div>
      <div className="space-y-1.5">
        <h1 className="text-2xl font-medium text-[#0C1A21]">Setup complete</h1>
        <p className="text-sm text-[#263840]">Your {userRole} workspace profile has been saved.</p>
      </div>
      {needsVerification && (
        <div className="text-left">
          <VerificationNotice verified={false} role={userRole} />
        </div>
      )}
      <Button onClick={onOpenWorkspace} className="h-10 w-full">
        Open workspace <ArrowRight className="ml-1.5 h-4 w-4" strokeWidth={1.5} />
      </Button>
    </div>
  );
}
