import React, { useEffect, useMemo, useState } from "react";
import { Building2, MapPin, Phone, Search } from "lucide-react";
import { PageLoader } from "@/components/ui/AppSpinner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { EmptyState } from "@/components/clinical/EmptyState";

interface Kiosk {
  id: string;
  name: string;
  location: string;
  verified: boolean;
  phone: string | null;
}

const FindKiosk: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [kiosks, setKiosks] = useState<Kiosk[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchKiosks = async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("kiosk_partners")
          .select("id, business_name, location, phone, verified")
          .order("verified", { ascending: false })
          .order("business_name", { ascending: true })
          .limit(100);

        if (error) throw error;

        setKiosks(
          (data || []).map((kiosk) => ({
            id: kiosk.id,
            name: kiosk.business_name,
            location: kiosk.location,
            phone: kiosk.phone,
            verified: Boolean(kiosk.verified),
          }))
        );
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Could not load stations";
        toast({ title: "Failed to fetch kiosks", description: message, variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };

    void fetchKiosks();
  }, [toast]);

  const filteredKiosks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return kiosks;
    return kiosks.filter(
      (k) =>
        k.name.toLowerCase().includes(q) || k.location.toLowerCase().includes(q)
    );
  }, [kiosks, searchQuery]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="Health kiosk directory"
        description="Locate neighbourhood stations for biometric vitals capture and guided doctor consults."
      />

      {(!loading && kiosks.length > 0) && (
        <div className="relative max-w-md">
          <Search size={16} strokeWidth={1.6} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search city, LGA, or station name"
            className="h-10 rounded-lg pl-9 text-sm"
          />
        </div>
      )}

      {loading ? (
        <PageLoader />
      ) : kiosks.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="Kiosk locations coming soon"
          description="Neighbourhood stations are being onboarded across Nigeria. Start a virtual doctor consultation anytime."
          actionLabel="Start virtual consult"
          onAction={() => navigate("/consultation")}
        />
      ) : filteredKiosks.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No matching kiosk stations"
          description="Try another city name or start a remote consultation directly."
          actionLabel="Start virtual consult"
          onAction={() => navigate("/consultation")}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredKiosks.map((kiosk) => (
            <Card key={kiosk.id} className="rounded-xl border border-border bg-card shadow-xs">
              <CardContent className="flex flex-col justify-between gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40 text-secondary-foreground">
                      <Building2 size={18} strokeWidth={1.6} />
                    </div>
                    <div>
                      <h2 className="text-base font-medium text-foreground">{kiosk.name}</h2>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <MapPin size={13} strokeWidth={1.5} />
                        <span>{kiosk.location || "Location pending"}</span>
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    tone={kiosk.verified ? "active" : "pending"}
                    label={kiosk.verified ? "Verified" : "Listed"}
                  />
                </div>

                <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                  <Button size="sm" onClick={() => navigate("/consultation")}>
                    Start consultation
                  </Button>
                  {kiosk.phone && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open(`tel:${kiosk.phone}`)}
                    >
                      <Phone size={14} strokeWidth={1.6} className="mr-1.5" />
                      Call station
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default FindKiosk;
