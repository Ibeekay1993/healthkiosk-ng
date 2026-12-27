import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  fulfillmentModeOptions,
  routingModeOptions,
  type FulfillmentMode,
  type RoutingMode,
} from "@/lib/fulfillment";
import { formatDistanceLabel, type Coordinates } from "@/lib/geo";
import {
  FulfillmentService,
  type ActiveVendor,
  type ComposerPatientChoice,
} from "@/services/api/fulfillment.service";
import { PageHeader } from "@/components/clinical/PageHeader";
import { EmptyState } from "@/components/clinical/EmptyState";
import {
  ChevronRight,
  FlaskConical,
  Loader2,
  Navigation,
  Phone,
  ShoppingBag,
  UserCheck,
  Users,
} from "lucide-react";

type ComposerState = {
  consultationId?: string;
  patientId?: string;
  patientName?: string;
  doctorId?: string;
  type?: "prescription" | "lab";
  routingMode?: RoutingMode;
  fulfillmentMode?: FulfillmentMode;
  selectedVendorId?: string | null;
};

const PrescriptionComposer = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  const state = (location.state as ComposerState | null) ?? null;
  const queryMode = searchParams.get("mode") || searchParams.get("type");
  const requestType = state?.type === "lab" || queryMode === "lab" ? "lab" : "prescription";

  const initialPatientId = searchParams.get("patientId") || state?.patientId || null;

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(initialPatientId);
  const [selectedPatientName, setSelectedPatientName] = useState<string | null>(
    state?.patientName || null,
  );
  const [selectedConsultationId, setSelectedConsultationId] = useState<string | undefined>(
    searchParams.get("consultationId") || state?.consultationId || undefined,
  );
  const [resolvedDoctorId, setResolvedDoctorId] = useState<string | undefined>(state?.doctorId);
  const [doctorPatients, setDoctorPatients] = useState<ComposerPatientChoice[]>([]);
  const [choosingPatient, setChoosingPatient] = useState(!initialPatientId);

  const [vendors, setVendors] = useState<ActiveVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [itemsText, setItemsText] = useState("");
  const [notes, setNotes] = useState("");
  const [routingMode, setRoutingMode] = useState<RoutingMode>(
    state?.routingMode || "patient_selected",
  );
  const [fulfillmentMode, setFulfillmentMode] = useState<FulfillmentMode>(
    state?.fulfillmentMode || "either",
  );
  const [selectedVendor, setSelectedVendor] = useState<string | null>(
    state?.selectedVendorId || null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [userLocation, setUserLocation] = useState<Coordinates | null>(null);

  const loadComposerContext = useCallback(async () => {
    try {
      if (!user?.id) {
        const list = await FulfillmentService.listActiveVendors();
        setVendors(list);
        return;
      }

      const ctx = await FulfillmentService.loadDoctorComposerContext(user.id, selectedPatientId);
      setVendors(ctx.vendors);
      if (ctx.doctorId) setResolvedDoctorId(ctx.doctorId);
      setDoctorPatients(ctx.patients);
      if (!selectedPatientName && ctx.resolvedPatientName) {
        setSelectedPatientName(ctx.resolvedPatientName);
      }
      if (!selectedConsultationId && ctx.resolvedConsultationId) {
        setSelectedConsultationId(ctx.resolvedConsultationId);
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to load partner facilities.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [selectedConsultationId, selectedPatientId, selectedPatientName, toast, user?.id]);

  const requestGps = useCallback(() => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => undefined,
    );
  }, []);

  useEffect(() => {
    void loadComposerContext();
    requestGps();
  }, [loadComposerContext, requestGps]);

  const rankedVendors = useMemo(
    () =>
      FulfillmentService.rankVendors(vendors, {
        search,
        selectedVendorId: selectedVendor,
        userLocation,
        routingMode,
      }),
    [vendors, search, selectedVendor, userLocation, routingMode],
  );

  const handleSubmit = async () => {
    if (!selectedPatientId || !user?.id) {
      toast({
        title: "Select a patient first",
        description: "Link this order to a patient from your caseload before submitting.",
        variant: "destructive",
      });
      setChoosingPatient(true);
      return;
    }

    setSubmitting(true);
    try {
      const doctorId = resolvedDoctorId || user.id;

      if (requestType === "lab") {
        const labRequest = await FulfillmentService.createDoctorLabRequest({
          patientId: selectedPatientId,
          doctorId,
          consultationId: selectedConsultationId,
          itemsText,
          notes,
          routingMode,
          fulfillmentMode,
          selectedVendor,
        });
        toast({
          title: "Lab request created",
          description: selectedVendor
            ? "Assigned laboratory notified."
            : "Patient can choose from nearby laboratories.",
        });
        navigate("/lab-selection", {
          state: {
            labRequestId: labRequest.id,
            routingMode,
            fulfillmentMode,
            selectedVendorId: selectedVendor,
          },
        });
        return;
      }

      const prescription = await FulfillmentService.createDoctorPrescription({
        patientId: selectedPatientId,
        doctorId,
        consultationId: selectedConsultationId,
        itemsText,
        notes,
        routingMode,
        fulfillmentMode,
        selectedVendor,
      });
      toast({
        title: "Prescription created",
        description: selectedVendor
          ? "Prescription routed to selected pharmacy."
          : "Prescription linked to patient record.",
      });

      if (selectedVendor && routingMode === "doctor_selected") {
        navigate(`/reports?patientId=${encodeURIComponent(selectedPatientId)}`, {
          state: {
            initialTab: "prescriptions",
            patientId: selectedPatientId,
            patientName: selectedPatientName,
          },
        });
      } else {
        navigate("/vendor-selection", {
          state: {
            prescriptionId: prescription.id,
            routingMode,
            fulfillmentMode,
            selectedVendorId: selectedVendor,
          },
        });
      }
    } catch (error: unknown) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : `Failed to create ${requestType}`,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#0B5F73]" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={requestType === "lab" ? "Order diagnostic tests" : "Issue prescription"}
        description={
          selectedPatientId
            ? `Linked directly to patient record for ${selectedPatientName || "selected patient"}.`
            : "Select a patient from your consultations before writing orders."
        }
        meta={selectedPatientId ? `#PT-${selectedPatientId.slice(0, 6).toUpperCase()}` : undefined}
        actions={
          <div className="flex items-center gap-2">
            {selectedPatientId && doctorPatients.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => setChoosingPatient((v) => !v)}>
                Change patient
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
              Back
            </Button>
          </div>
        }
      />

      {choosingPatient && (
        <Card className="bg-[#DDECEF]/50 p-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-[#0C1A21]">
              <Users size={16} strokeWidth={1.5} className="text-[#465A63]" />
              <span>Select linked patient</span>
            </div>
            {doctorPatients.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No active patients found"
                description="Claim a consultation from the doctor practice queue first so prescriptions attach to that patient."
                actionLabel="Open doctor practice"
                onAction={() => navigate("/dashboards/doctor")}
              />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {doctorPatients.map((p) => {
                  const active = selectedPatientId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatientId(p.id);
                        setSelectedPatientName(p.fullName);
                        if (p.consultationId) setSelectedConsultationId(p.consultationId);
                        setSearchParams({ patientId: p.id });
                        setChoosingPatient(false);
                      }}
                      className={`rounded-lg border p-3 text-left transition-clinical ${
                        active
                          ? "border-[#0B5F73] bg-[#0B5F73] text-white"
                          : "border-[#6F8A94] bg-white text-[#0C1A21] hover:border-[#0B5F73]"
                      }`}
                    >
                      <p className="text-sm font-medium">{p.fullName}</p>
                      <p className={`font-mono text-sm ${active ? "text-white/90" : "text-[#465A63]"}`}>
                        #PT-{p.id.slice(0, 6).toUpperCase()}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      )}

      {selectedPatientId && !choosingPatient && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B7CCD3] bg-[#DDECEF]/60 px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-[#0C1A21]">
            <UserCheck size={16} strokeWidth={1.5} className="text-[#465A63]" />
            <span>Patient: {selectedPatientName || "Selected patient"}</span>
          </div>
          <span className="font-mono text-sm font-medium text-[#465A63]">
            #PT-{selectedPatientId.slice(0, 6).toUpperCase()}
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardContent className="space-y-4 p-5">
            <div className="space-y-1.5">
              <label htmlFor="composer-items" className="block text-sm font-medium text-[#0C1A21]">
                {requestType === "lab"
                  ? "Diagnostic test items (one per line)"
                  : "Medication orders (one per line)"}
              </label>
              <Textarea
                id="composer-items"
                value={itemsText}
                onChange={(e) => setItemsText(e.target.value)}
                placeholder={
                  requestType === "lab"
                    ? "Full blood count\nMalaria rapid antigen\nHbA1c"
                    : "Amoxicillin 500mg — 1 capsule every 8 hours for 7 days"
                }
                className="min-h-[140px] text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="composer-notes" className="block text-sm font-medium text-[#0C1A21]">
                {requestType === "lab" ? "Clinical lab instructions" : "Prescriber instructions"}
              </label>
              <Textarea
                id="composer-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Dosing cautions, fasting instructions, or clinician context."
                className="min-h-[88px] text-sm"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#0C1A21]">Partner selection mode</span>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {routingModeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setRoutingMode(option.value)}
                    className={`rounded-lg border p-3 text-left transition-clinical ${
                      routingMode === option.value
                        ? "border-[#0B5F73] bg-[#DDECEF]/60 text-[#0C1A21]"
                        : "border-[#6F8A94] bg-white hover:border-[#0B5F73]"
                    }`}
                  >
                    <p className="text-sm font-medium text-[#0C1A21]">{option.label}</p>
                    <p className="mt-1 text-sm text-[#465A63]">{option.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#0C1A21]">Fulfillment method</span>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {fulfillmentModeOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setFulfillmentMode(option.value)}
                    className={`rounded-lg border p-3 text-left transition-clinical ${
                      fulfillmentMode === option.value
                        ? "border-[#0B5F73] bg-[#DDECEF]/60 text-[#0C1A21]"
                        : "border-[#6F8A94] bg-white hover:border-[#0B5F73]"
                    }`}
                  >
                    <p className="text-sm font-medium text-[#0C1A21]">{option.label}</p>
                    <p className="mt-1 text-sm text-[#465A63]">{option.description}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-[#B7CCD3] pt-4">
              <Button onClick={() => void handleSubmit()} disabled={submitting || !selectedPatientId}>
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    Submit {requestType === "lab" ? "lab request" : "prescription"}
                    <ChevronRight size={16} strokeWidth={1.5} className="ml-1.5" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="h-fit lg:col-span-5">
          <CardHeader className="border-b border-[#B7CCD3] px-5 py-4">
            <CardTitle className="text-base font-medium text-[#0C1A21]">Destination partner</CardTitle>
            <p className="text-sm text-[#465A63]">
              Optional: assign a verified partner facility or allow the patient to pick.
            </p>
          </CardHeader>
          <CardContent className="space-y-4 p-5">
            <div className="flex gap-2">
              <Input
                placeholder="Search pharmacy or lab"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={requestGps}
                aria-label="Use GPS"
                className="h-10 w-10 shrink-0"
              >
                <Navigation size={16} strokeWidth={1.5} />
              </Button>
            </div>

            <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
              {rankedVendors.length === 0 ? (
                <EmptyState icon={ShoppingBag} title="No matching facilities" />
              ) : (
                rankedVendors.map((vendor) => (
                  <button
                    key={vendor.id}
                    type="button"
                    onClick={() => setSelectedVendor(selectedVendor === vendor.id ? null : vendor.id)}
                    className={`w-full rounded-lg border p-3.5 text-left transition-clinical ${
                      selectedVendor === vendor.id
                        ? "border-[#0B5F73] bg-[#DDECEF]/60"
                        : "border-[#B7CCD3] bg-[#F4F8F9] hover:border-[#0B5F73]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#0C1A21]">
                          {vendor.pharmacy_name}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-[#465A63]">
                          {requestType === "lab" ? (
                            <FlaskConical size={14} strokeWidth={1.5} />
                          ) : (
                            <ShoppingBag size={14} strokeWidth={1.5} />
                          )}
                          <span className="truncate">{vendor.location}</span>
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 font-mono text-sm text-[#465A63]">
                          <Phone size={14} strokeWidth={1.5} />
                          <span>{vendor.phone || "N/A"}</span>
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-sm font-medium text-[#465A63]">
                        {formatDistanceLabel(userLocation, vendor.latitude, vendor.longitude)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PrescriptionComposer;
