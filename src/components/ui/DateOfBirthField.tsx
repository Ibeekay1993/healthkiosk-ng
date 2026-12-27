import { useEffect, useState } from "react";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { fieldClass } from "@/features/onboarding/onboardingConstants";

const MONTH_OPTIONS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

interface DateOfBirthFieldProps {
  value: string;
  onChange: (isoDate: string) => void;
  error?: boolean;
}

function getDaysInMonth(year: number, month: number): number {
  if (!year || !month) return 31;
  return new Date(year, month, 0).getDate();
}

export function DateOfBirthField({
  value,
  onChange,
  error = false,
}: DateOfBirthFieldProps) {
  const [day, setDay] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");

  useEffect(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value || "").trim());
    if (match) {
      setYear(match[1]);
      setMonth(match[2]);
      setDay(String(Number(match[3])));
    } else if (!value) {
      setDay("");
      setMonth("");
      setYear("");
    }
  }, [value]);

  const currentYear = new Date().getFullYear();

  const emitIfValid = (nextDay: string, nextMonth: string, nextYear: string) => {
    const d = Number(nextDay);
    const m = Number(nextMonth);
    const y = Number(nextYear);
    if (
      nextYear.length === 4 &&
      y >= 1900 &&
      y <= currentYear &&
      m >= 1 &&
      m <= 12 &&
      d >= 1 &&
      d <= getDaysInMonth(y, m)
    ) {
      onChange(
        `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      );
      return;
    }
    if (value) onChange("");
  };

  return (
    <div className="grid grid-cols-[64px_1fr_80px] gap-2">
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        placeholder="DD"
        aria-label="Day of birth"
        value={day}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
          setDay(digits);
          emitIfValid(digits, month, year);
        }}
        className={`${fieldClass(error)} text-center tabular-nums`}
      />
      <CustomSelect
        options={MONTH_OPTIONS}
        value={month}
        onChange={(val) => {
          setMonth(val);
          emitIfValid(day, val, year);
        }}
        placeholder="Month"
        error={error}
      />
      <input
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="YYYY"
        aria-label="Year of birth"
        value={year}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
          setYear(digits);
          emitIfValid(day, month, digits);
        }}
        className={`${fieldClass(error)} text-center tabular-nums`}
      />
    </div>
  );
}
