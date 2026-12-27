import { Card } from "@/components/ui/card";
import { UserCheck, Users } from "lucide-react";
import type { AssignedPatientOption } from "@/services/api/reports.service";

interface ReportsPatientSelectorProps {
  patients: AssignedPatientOption[];
  selectedPatientId: string | null;
  onSelect: (patient: AssignedPatientOption) => void;
}

export function ReportsPatientSelector({
  patients,
  selectedPatientId,
  onSelect,
}: ReportsPatientSelectorProps) {
  if (patients.length === 0) return null;

  return (
    <Card className="border border-[#B7CCD3] bg-white p-4 shadow-none">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-[#0C1A21]">
          <Users size={16} strokeWidth={1.5} className="text-[#465A63]" />
          Select linked patient ({patients.length})
        </p>
        {selectedPatientId && (
          <span className="font-mono text-sm font-medium text-[#465A63]">
            #PT-{selectedPatientId.slice(0, 6).toUpperCase()}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {patients.map((item) => {
          const active = item.id === selectedPatientId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                active
                  ? "border-[#0B5F73] bg-[#0B5F73] text-white"
                  : "border-[#B7CCD3] bg-[#F4F8F9] text-[#0C1A21] hover:border-[#0B5F73]"
              }`}
            >
              <UserCheck size={14} strokeWidth={1.5} className={active ? "text-white" : "text-[#465A63]"} />
              <span className="font-medium">{item.name}</span>
              <span className={`text-sm ${active ? "text-white/85" : "text-[#465A63]"}`}>
                {item.meta}
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
