import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const AdminSetup: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-6 text-center shadow-xs sm:p-8">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
          <ShieldAlert size={18} strokeWidth={1.5} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-medium text-foreground">Restricted admin provisioning</h1>
          <p className="text-sm leading-relaxed text-secondary-foreground">
            Self-service administrator registration is disabled. Operator accounts must be provisioned by an existing administrator.
          </p>
        </div>
        <div className="space-y-2 pt-1">
          <Button onClick={() => navigate("/login")} className="h-10 w-full">
            Sign in
          </Button>
          <Button variant="ghost" onClick={() => navigate("/")} className="h-10 w-full">
            <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.6} /> Return home
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default AdminSetup;
