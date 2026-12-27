import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Activity, FileText, Heart, Search, Thermometer, UserCheck, Users } from "lucide-react";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { PageHeader } from "@/components/clinical/PageHeader";
import { EmptyState } from "@/components/clinical/EmptyState";

interface PatientSummary {
  id: string;
  full_name: string | null;
  phone: string | null;
  gender: string | null;
  blood_group: string | null;
}

const Vitals = () => {
  const { user, profile, userRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const isPatientUser = userRole === "Patient";
  const initialPatientId = searchParams.get("patientId") || "";

  const [patientsList, setPatientsList] = useState<PatientSummary[]>([]);
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState<PatientSummary | null>(null);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [saving, setSaving] = useState(false);

  const [vitals, setVitals] = useState({
    patientId: initialPatientId,
    bloodPressure: "",
    temperature: "",
    spo2: "",
  });

  useEffect(() => {
    if (!user?.id) {
      setLoadingPatients(false);
      return;
    }
    let active = true;

    const loadContext = async () => {
      setLoadingPatients(true);
      try {
        if (isPatientUser) {
          let { data: selfPatient } = await supabase
            .from("patients")
            .select("id, full_name, phone, gender, blood_group")
            .eq("user_id", user.id)
            .maybeSingle();

          if (!selfPatient) {
            const { data: created } = await supabase
              .from("patients")
              .insert({
                user_id: user.id,
                full_name: profile?.full_name || user.email?.split("@")[0] || "Patient",
              })
              .select("id, full_name, phone, gender, blood_group")
              .maybeSingle();
            selfPatient = created;
          }

          if (active && selfPatient) {
            const p = selfPatient as PatientSummary;
            setSelectedPatient(p);
            setVitals((prev) => ({ ...prev, patientId: p.id }));
          }
          return;
        }

        const { data: rows } = await supabase
          .from("patients")
          .select("id, full_name, phone, gender, blood_group")
          .order("created_at", { ascending: false })
          .limit(60);

        if (!active) return;
        const list = (rows as PatientSummary[]) || [];
        setPatientsList(list);

        if (initialPatientId) {
          const match = list.find((p) => p.id === initialPatientId);
          if (match) {
            setSelectedPatient(match);
            setVitals((prev) => ({ ...prev, patientId: match.id }));
          }
        }
      } finally {
        if (active) setLoadingPatients(false);
      }
    };

    void loadContext();
    return () => {
      active = false;
    };
  }, [user?.id, user?.email, profile?.full_name, isPatientUser, initialPatientId]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patientsList;
    return patientsList.filter(
      (p) =>
        (p.full_name || "").toLowerCase().includes(q) ||
        (p.phone || "").toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q),
    );
  }, [patientsList, patientSearch]);

  const handleSelectPatient = (p: PatientSummary) => {
    setSelectedPatient(p);
    setVitals((prev) => ({ ...prev, patientId: p.id }));
    setSearchParams({ patientId: p.id });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vitals.patientId) {
      toast({
        title: "Select a patient",
        description: "Choose a patient from the directory before recording vitals.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        throw new Error("You must be signed in to record vitals.");
      }

      const { error } = await supabase.from("vitals").insert({
        patient_id: vitals.patientId,
        blood_pressure: vitals.bloodPressure.trim() || null,
        temperature: vitals.temperature ? parseFloat(vitals.temperature) : null,
        spo2: vitals.spo2 ? parseInt(vitals.spo2, 10) : null,
        recorded_by: authUser.id,
      });

      if (error) throw error;

      toast({
        title: "Vitals recorded",
        description: `Biometrics attached to ${selectedPatient?.full_name || "patient record"}.`,
      });

      setVitals((prev) => ({
        ...prev,
        bloodPressure: "",
        temperature: "",
        spo2: "",
      }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save vitals";
      toast({
        title: "Unable to record vitals",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Record patient vitals"
        description="Log blood pressure, temperature, and oxygen saturation directly to a patient record."
        actions={
          selectedPatient ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                navigate(`/reports?patientId=${encodeURIComponent(selectedPatient.id)}&initialTab=vitals`, {
                  state: { patientId: selectedPatient.id, patientName: selectedPatient.full_name, initialTab: "vitals" },
                })
              }
            >
              <FileText size={15} strokeWidth={1.6} className="mr-1.5" />
              Open patient record
            </Button>
          ) : undefined
        }
      />

      {!isPatientUser && (
        <Card>
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base font-medium text-[#0C1A21]">
                <Users size={16} strokeWidth={1.6} className="text-[#0B5F73]" />
                <span>Select patient</span>
              </CardTitle>
              <div className="relative w-full sm:w-72">
                <Search
                  size={15}
                  strokeWidth={1.6}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#465A63]"
                />
                <Input
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search patient name or phone"
                  className="h-9 pl-9 text-sm"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4">
            {loadingPatients ? (
              <div className="flex justify-center py-6 text-[#0B5F73]">
                <AppSpinner size="md" />
              </div>
            ) : filteredPatients.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No matching patients found"
                description="Registered patients appear here for station biometric capture."
              />
            ) : (
              <div className="grid max-h-56 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPatients.map((p) => {
                  const active = selectedPatient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPatient(p)}
                      className={`rounded-lg border p-3 text-left transition-clinical ${
                        active
                          ? "border-[#0B5F73] bg-[#0B5F73] text-white"
                          : "border-[#6F8A94] bg-white text-[#0C1A21] hover:border-[#0B5F73]"
                      }`}
                    >
                      <p className="truncate text-sm font-medium">{p.full_name || "Patient"}</p>
                      <p className={`mt-0.5 font-mono text-sm ${active ? "text-white/90" : "text-[#465A63]"}`}>
                        #PT-{p.id.slice(0, 6).toUpperCase()} {p.phone ? `· ${p.phone}` : ""}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base font-medium text-[#0C1A21]">
              <span>Vital signs entry</span>
              {selectedPatient && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0B5F73]">
                  <UserCheck size={15} strokeWidth={1.6} />
                  {selectedPatient.full_name || "Patient"} (#PT-{selectedPatient.id.slice(0, 6).toUpperCase()})
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bloodPressure" className="flex items-center gap-1.5">
                    <Heart size={14} strokeWidth={1.6} className="text-[#465A63]" />
                    Blood pressure (mmHg)
                  </Label>
                  <Input
                    id="bloodPressure"
                    placeholder="120/80"
                    required
                    value={vitals.bloodPressure}
                    onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="temperature" className="flex items-center gap-1.5">
                    <Thermometer size={14} strokeWidth={1.6} className="text-[#465A63]" />
                    Temperature (&deg;C)
                  </Label>
                  <Input
                    id="temperature"
                    type="number"
                    step="0.1"
                    placeholder="36.8"
                    required
                    value={vitals.temperature}
                    onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="spo2" className="flex items-center gap-1.5">
                    <Activity size={14} strokeWidth={1.6} className="text-[#465A63]" />
                    SpO2 (%)
                  </Label>
                  <Input
                    id="spo2"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="98"
                    required
                    value={vitals.spo2}
                    onChange={(e) => setVitals({ ...vitals, spo2: e.target.value })}
                    className="h-10 font-mono text-sm tabular-nums"
                  />
                </div>
              </div>

              <Button type="submit" disabled={saving || !vitals.patientId} className="h-10">
                {saving ? "Saving..." : "Record vitals"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">
              Adult reference ranges
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5 text-sm">
            <div className="flex justify-between">
              <span className="font-medium text-[#465A63]">Blood pressure</span>
              <span className="font-mono font-medium tabular-nums text-[#0C1A21]">90/60 - 120/80</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium text-[#465A63]">Temperature</span>
              <span className="font-mono font-medium tabular-nums text-[#0C1A21]">36.1 - 37.2 &deg;C</span>
            </div>
            <div className="flex justify-between">
              <span className="font-medium text-[#465A63]">Oxygen (SpO2)</span>
              <span className="font-mono font-medium tabular-nums text-[#0C1A21]">95 - 100%</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Vitals;
