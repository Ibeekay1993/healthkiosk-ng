import React, { useEffect, useState, useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Activity,
  ArrowLeft,
  FlaskConical,
  type LucideIcon,
  Pill,
  ShieldAlert,
  Stethoscope,
  Store,
  Users,
} from "lucide-react";
import { PageLoader } from "@/components/ui/AppSpinner";
import { PageHeader } from "@/components/clinical/PageHeader";
import { EmptyState } from "@/components/clinical/EmptyState";
import {
  ReportsService,
  type AssignedPatientOption,
  type ConsultRecordItem,
  type LabRequestRecordItem,
  type PrescriptionRecordItem,
  type VitalsRecordItem,
} from "@/services/api/reports.service";
import { ReportsPatientSelector } from "@/features/reports/ReportsPatientSelector";
import { ReportsRecordTabs } from "@/features/reports/ReportsRecordTabs";

type ReportTabId = "consults" | "vitals" | "prescriptions" | "labs";

const TABS: Array<{ id: ReportTabId; label: string; icon: LucideIcon }> = [
  { id: "consults", label: "Consultations", icon: Stethoscope },
  { id: "vitals", label: "Vitals history", icon: Activity },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
  { id: "labs", label: "Lab requests", icon: FlaskConical },
];

const Reports: React.FC = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useToast();

  const initialState = location.state as {
    initialTab?: ReportTabId;
    patientId?: string;
    patientName?: string;
    consultationId?: string;
  } | null;

  const isDoctor = userRole === "Doctor";
  const isLabPartner = userRole === "Laboratory Partner";
  const isPharmacyPartner = userRole === "Pharmacy Partner";
  const isKioskPartner = userRole === "Health Kiosk Partner";
  const isAdmin = userRole === "Admin";
  const isClinicianOrPartner =
    isDoctor || isLabPartner || isPharmacyPartner || isKioskPartner || isAdmin;

  const paramPatientId = searchParams.get("patientId") || initialState?.patientId || null;
  const paramInitialTab =
    (searchParams.get("initialTab") as ReportTabId | null) ||
    initialState?.initialTab ||
    (isLabPartner ? "labs" : isKioskPartner ? "vitals" : "consults");

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(paramPatientId);
  const [selectedPatientName, setSelectedPatientName] = useState<string | null>(
    initialState?.patientName || null,
  );
  const [selectedConsultationId, setSelectedConsultationId] = useState<string | undefined>(
    initialState?.consultationId,
  );
  const [assignedPatients, setAssignedPatients] = useState<AssignedPatientOption[]>([]);
  const [patientsLoading, setPatientsLoading] = useState<boolean>(isClinicianOrPartner);
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendorVerified, setVendorVerified] = useState(false);

  const [activeTab, setActiveTab] = useState<ReportTabId>(paramInitialTab);
  const [consults, setConsults] = useState<ConsultRecordItem[]>([]);
  const [vitalsHistory, setVitalsHistory] = useState<VitalsRecordItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecordItem[]>([]);
  const [labRequests, setLabRequests] = useState<LabRequestRecordItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [labResultDrafts, setLabResultDrafts] = useState<Record<string, string>>({});
  const [savingLabId, setSavingLabId] = useState<string | null>(null);

  useEffect(() => {
    const nextTab = (searchParams.get("initialTab") as ReportTabId | null) || initialState?.initialTab;
    if (nextTab && ["consults", "vitals", "prescriptions", "labs"].includes(nextTab)) {
      setActiveTab(nextTab);
    }
  }, [searchParams, initialState?.initialTab]);

  useEffect(() => {
    const nextPid = searchParams.get("patientId") || initialState?.patientId || null;
    if (nextPid && nextPid !== selectedPatientId) {
      setSelectedPatientId(nextPid);
    }
  }, [searchParams, initialState?.patientId, selectedPatientId]);

  useEffect(() => {
    if (!user?.id || !isClinicianOrPartner) {
      setPatientsLoading(false);
      return;
    }
    let active = true;
    setPatientsLoading(true);

    const loadPatients = async () => {
      try {
        const res = await ReportsService.loadAssignedPatients({
          userId: user.id,
          userRole,
        });
        if (!active) return;

        setAssignedPatients(res.patients);
        setVendorId(res.vendorId);
        setVendorVerified(res.vendorVerified);
      } catch (err) {
        console.error("Error loading assigned patients:", err);
      } finally {
        if (active) {
          setPatientsLoading(false);
        }
      }
    };

    void loadPatients();
    return () => {
      active = false;
    };
  }, [user?.id, userRole, isClinicianOrPartner]);

  useEffect(() => {
    if (!selectedPatientId || assignedPatients.length === 0) return;
    const found = assignedPatients.find((item) => item.id === selectedPatientId);
    if (found) {
      setSelectedPatientName(found.name);
      if (found.consultationId) setSelectedConsultationId(found.consultationId);
    }
  }, [selectedPatientId, assignedPatients]);

  const isDoctorAuthorized =
    !isDoctor ||
    !selectedPatientId ||
    assignedPatients.some((item) => item.id === selectedPatientId);

  const fetchRecords = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    if (isClinicianOrPartner && patientsLoading) {
      return;
    }
    if (isClinicianOrPartner && !selectedPatientId) {
      setConsults([]);
      setVitalsHistory([]);
      setPrescriptions([]);
      setLabRequests([]);
      setLoading(false);
      return;
    }
    if (isDoctor && selectedPatientId && !isDoctorAuthorized) {
      setConsults([]);
      setVitalsHistory([]);
      setPrescriptions([]);
      setLabRequests([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const archive = await ReportsService.loadPatientArchive({
        userId: user.id,
        isClinicianOrPartner,
        selectedPatientId,
        knownPatientName: selectedPatientName,
      });

      if (archive.patientName) setSelectedPatientName(archive.patientName);
      setConsults(archive.consults);
      setVitalsHistory(archive.vitalsHistory);
      setPrescriptions(archive.prescriptions);
      setLabRequests(archive.labRequests);

      const draftSeed: Record<string, string> = {};
      for (const req of archive.labRequests) {
        draftSeed[req.id] = req.notes || "";
      }
      setLabResultDrafts(draftSeed);
    } catch (err) {
      console.error("Error loading clinical records:", err);
    } finally {
      setLoading(false);
    }
  }, [
    user?.id,
    isClinicianOrPartner,
    isDoctor,
    isDoctorAuthorized,
    patientsLoading,
    selectedPatientId,
    selectedPatientName,
  ]);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);

  const handleSelectPatient = (item: AssignedPatientOption) => {
    setSelectedPatientId(item.id);
    setSelectedPatientName(item.name);
    setSelectedConsultationId(item.consultationId);
    setSearchParams({ patientId: item.id, initialTab: activeTab });
  };

  const handleSaveLabReport = async (request: LabRequestRecordItem) => {
    if (!isLabPartner || !vendorVerified || request.vendor_id !== vendorId) return;
    const resultText = (labResultDrafts[request.id] || "").trim();
    if (!resultText) {
      toast({
        title: "Enter diagnostic findings",
        description: "Add your test summary or lab report findings before completing.",
        variant: "destructive",
      });
      return;
    }

    setSavingLabId(request.id);
    try {
      await ReportsService.saveLabReport(request.id, resultText);
      toast({
        title: "Lab report saved",
        description: "Diagnostic findings have been attached to the patient health record.",
      });
      await fetchRecords();
    } catch (err: unknown) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Unable to save diagnostic report.",
        variant: "destructive",
      });
    } finally {
      setSavingLabId(null);
    }
  };

  const headerTitle = isClinicianOrPartner
    ? selectedPatientName
      ? `${selectedPatientName} · Health record`
      : "Patient health records"
    : "Health records";

  const headerDescription = isLabPartner
    ? "Inspect assigned patients, review prior clinical context, and publish completed laboratory reports."
    : isPharmacyPartner
      ? "Review linked patient records alongside incoming medication orders before dispensing."
      : isKioskPartner
        ? "Track walk-in kiosk patients and vitals recorded at your health station."
        : "Unified clinical archive across consultations, vitals, prescriptions, and laboratory requests.";

  return (
    <div className="space-y-6">
      <PageHeader
        title={headerTitle}
        description={headerDescription}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isDoctor && selectedPatientId && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    navigate(`/dashboards/doctor/prescribe?patientId=${selectedPatientId}&mode=lab`, {
                      state: {
                        patientId: selectedPatientId,
                        patientName: selectedPatientName || undefined,
                        consultationId: selectedConsultationId,
                        type: "lab",
                      },
                    })
                  }
                >
                  <FlaskConical size={16} strokeWidth={1.5} className="mr-1.5 text-[#465A63]" />
                  Order lab
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    navigate(`/dashboards/doctor/prescribe?patientId=${selectedPatientId}`, {
                      state: {
                        patientId: selectedPatientId,
                        patientName: selectedPatientName || undefined,
                        consultationId: selectedConsultationId,
                        type: "prescription",
                      },
                    })
                  }
                >
                  <Pill size={16} strokeWidth={1.5} className="mr-1.5" />
                  Prescribe
                </Button>
              </>
            )}
            {isKioskPartner && selectedPatientId && (
              <Button
                size="sm"
                onClick={() => navigate(`/vitals?patientId=${selectedPatientId}`)}
                className="bg-[#0B5F73] text-white hover:bg-[#094D5E]"
              >
                <Activity size={16} strokeWidth={1.5} className="mr-1.5" />
                Record intake vitals
              </Button>
            )}
            {isPharmacyPartner && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigate("/prescriptions")}
                className="border-[#B7CCD3] text-[#0C1A21]"
              >
                <Store size={16} strokeWidth={1.5} className="mr-1.5 text-[#465A63]" />
                Pharmacy orders
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
              <ArrowLeft size={16} strokeWidth={1.5} className="mr-1.5 text-[#465A63]" />
              Back
            </Button>
          </div>
        }
      />

      {isClinicianOrPartner && !patientsLoading && (
        <ReportsPatientSelector
          patients={assignedPatients}
          selectedPatientId={isDoctorAuthorized ? selectedPatientId : null}
          onSelect={handleSelectPatient}
        />
      )}

      {isClinicianOrPartner && patientsLoading ? (
        <PageLoader label="Loading active patients" />
      ) : isDoctor && selectedPatientId && !isDoctorAuthorized ? (
        <EmptyState
          icon={ShieldAlert}
          title="Access restricted"
          description="Patient records are only accessible while you have an active consultation assigned with this patient."
          actionLabel="Open doctor practice"
          onAction={() => navigate("/dashboards/doctor")}
        />
      ) : isClinicianOrPartner && !selectedPatientId ? (
        <EmptyState
          icon={Users}
          title={
            isDoctor
              ? assignedPatients.length > 0
                ? "Select an active patient"
                : "No active patient records"
              : "No linked patient selected"
          }
          description={
            isLabPartner
              ? "Open a diagnostic request from your lab queue or dashboard to view that patient record."
              : isPharmacyPartner
                ? "Select a customer order from your pharmacy queue to inspect their linked record."
                : isKioskPartner
                  ? "Record walk-in vitals from your station to link patients here."
                  : assignedPatients.length > 0
                    ? "Choose one of your active patients above to open their health record."
                    : "Claim a consultation from your queue to access a patient's chart."
          }
          actionLabel={isKioskPartner ? "Open kiosk station" : isDoctor ? "Open doctor practice" : "Open queue"}
          onAction={() =>
            navigate(
              isDoctor
                ? "/dashboards/doctor"
                : isLabPartner
                  ? "/dashboards/lab"
                  : isPharmacyPartner
                    ? "/dashboards/pharmacy"
                    : isKioskPartner
                      ? "/dashboards/kiosk"
                      : "/dashboards/admin/overview",
            )
          }
        />
      ) : (
        <>
          <div className="flex w-full max-w-full flex-wrap gap-1 rounded-lg border border-[#B7CCD3] bg-white p-1 sm:w-fit">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-[#DDECEF] text-[#0B5F73]"
                    : "text-[#263840] hover:bg-[#F4F8F9] hover:text-[#0C1A21]"
                }`}
              >
                <tab.icon size={16} strokeWidth={1.5} />
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <PageLoader />
          ) : (
            <ReportsRecordTabs
              activeTab={activeTab}
              isDoctor={isDoctor}
              isLabPartner={isLabPartner}
              isClinicianOrPartner={isClinicianOrPartner}
              vendorId={vendorId}
              vendorVerified={vendorVerified}
              consults={consults}
              vitalsHistory={vitalsHistory}
              prescriptions={prescriptions}
              labRequests={labRequests}
              labResultDrafts={labResultDrafts}
              savingLabId={savingLabId}
              onChangeLabDraft={(id, val) => setLabResultDrafts((prev) => ({ ...prev, [id]: val }))}
              onSaveLabReport={(req) => void handleSaveLabReport(req)}
            />
          )}
        </>
      )}
    </div>
  );
};

export default Reports;
