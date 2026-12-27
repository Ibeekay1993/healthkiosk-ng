import { nigeriaStates } from "@/lib/nigeria-states";

export const NIGERIAN_STATES = nigeriaStates.map((s) => s.state);
export const LGAS_BY_STATE = nigeriaStates.reduce((acc, state) => {
  acc[state.state] = state.lgas;
  return acc;
}, {} as Record<string, string[]>);

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const GENOTYPES = ["AA", "AS", "AC", "SS", "SC", "CC"];
export const VEHICLE_TYPES = ["Motorcycle", "Bicycle", "Car", "Van"];
export const GENDER_OPTIONS = [
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
];
export const KIOSK_SITE_TYPES = [
  { value: "Mall", label: "Shopping complex" },
  { value: "Market", label: "Market hub" },
  { value: "Hospital Entrance", label: "Clinic entrance" },
  { value: "Community Center", label: "Community centre" },
  { value: "Other", label: "Other" },
];

export const fieldClass = (hasError: boolean) =>
  `w-full h-10 px-3 bg-white border rounded-md text-sm text-[#0C1A21] placeholder:text-[#5A6E77] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#0B5F73] focus-visible:outline-offset-[1px] transition-clinical ${
    hasError ? "border-red-500" : "border-[#6F8A94]"
  }`;
