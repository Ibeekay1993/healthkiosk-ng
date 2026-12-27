"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface CustomSelectProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
}

export function CustomSelect({ options, value, onChange, placeholder = "Select an option", error }: CustomSelectProps) {
  return (
    <Select onValueChange={onChange} value={value}>
      <SelectTrigger className={`w-full h-10 bg-white border rounded-md text-sm text-[#0C1A21] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[#0B5F73] focus-visible:outline-offset-[1px] focus-visible:ring-0 transition-clinical ${error ? 'border-red-500' : 'border-[#6F8A94]'}`}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map(option => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
