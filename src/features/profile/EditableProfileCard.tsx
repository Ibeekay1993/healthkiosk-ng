import React, { useEffect, useState } from "react";
import { nigeriaStates } from "@/lib/nigeria-states";
import { Edit, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { Input } from "@/components/ui/input";
import { DateOfBirthField } from "@/components/ui/DateOfBirthField";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export interface InfoRowProps {
  icon: React.ElementType;
  label: string;
  name: string;
  isEditing?: boolean;
  value?: string | number | null;
  onChange?: (e: { target: { name: string; value: string } }) => void;
  type?: string;
  options?: string[];
  disabled?: boolean;
  formData?: Record<string, unknown>;
}

export const InfoRow: React.FC<InfoRowProps> = ({
  icon: Icon,
  label,
  value,
  name,
  isEditing = false,
  onChange = () => {},
  type = "text",
  options = [],
  disabled = false,
  formData = {},
}) => {
  const stringVal = value === null || value === undefined ? "" : String(value);

  const renderInput = () => {
    if (name === "date_of_birth") {
      return (
        <DateOfBirthField
          value={stringVal}
          onChange={(val) => onChange({ target: { name, value: val } })}
        />
      );
    }

    if (name === "lga") {
      const selectedState = typeof formData?.state === "string" ? formData.state : "";
      const lgaOptions = selectedState
        ? nigeriaStates.find((s) => s.state === selectedState)?.lgas || []
        : [];
      return (
        <Select
          name={name}
          value={stringVal}
          onValueChange={(val) => onChange({ target: { name, value: val } })}
          disabled={disabled || !selectedState}
        >
          <SelectTrigger className="h-9 border-[#6F8A94] bg-white text-sm text-[#0C1A21]">
            <SelectValue placeholder={selectedState ? `Select ${label}` : "Select a state first"} />
          </SelectTrigger>
          <SelectContent>
            {lgaOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    if (type === "select") {
      return (
        <Select
          name={name}
          value={stringVal}
          onValueChange={(val) => onChange({ target: { name, value: val } })}
          disabled={disabled}
        >
          <SelectTrigger className="h-9 border-[#6F8A94] bg-white text-sm text-[#0C1A21]">
            <SelectValue placeholder={`Select ${label}`} />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    return (
      <Input
        type={type}
        name={name}
        value={stringVal}
        onChange={(e) => onChange({ target: { name, value: e.target.value } })}
        placeholder={`Enter ${label.toLowerCase()}`}
        className="h-9 text-sm"
        disabled={disabled}
      />
    );
  };

  return (
    <div className="space-y-1 py-2.5">
      <div className="flex items-center gap-2 text-sm font-medium text-[#465A63]">
        <Icon size={16} strokeWidth={1.5} className="shrink-0 text-[#465A63]" />
        <span>{label}</span>
      </div>
      <div>
        {isEditing ? (
          renderInput()
        ) : (
          <p className={`text-sm font-medium ${disabled ? "text-[#465A63]" : "text-[#0C1A21]"}`}>
            {stringVal || <span className="font-normal text-[#5A6E77]">Not set</span>}
          </p>
        )}
      </div>
    </div>
  );
};

interface EditableProfileCardProps {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  onSave: (tableName: string, data: Record<string, unknown>) => Promise<boolean>;
  initialData: Record<string, unknown>;
  tableName: string;
}

export const EditableProfileCard: React.FC<EditableProfileCardProps> = ({
  title,
  icon: TitleIcon,
  children,
  onSave,
  initialData,
  tableName,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFormData(initialData || {});
  }, [initialData]);

  const handleInputChange = (e: { target: { name: string; value: string } }) => {
    const { name, value } = e.target;
    const next = { ...formData, [name]: value };
    if (name === "state") next.lga = "";
    setFormData(next);
  };

  const handleSaveClick = async () => {
    setIsSaving(true);
    const filteredData = Object.keys(initialData).reduce((acc: Record<string, unknown>, key) => {
      if (key in formData && formData[key] !== initialData[key]) {
        acc[key] = formData[key];
      }
      return acc;
    }, {});

    if (Object.keys(filteredData).length === 0) {
      setIsEditing(false);
      setIsSaving(false);
      return;
    }

    const success = await onSave(tableName, filteredData);
    if (success) setIsEditing(false);
    setIsSaving(false);
  };

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between border-b border-[#B7CCD3] px-4 py-3">
        <CardTitle className="flex items-center gap-2 text-base font-medium text-[#0C1A21]">
          <TitleIcon size={16} strokeWidth={1.5} className="text-[#465A63]" />
          <span>{title}</span>
        </CardTitle>
        {isEditing ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFormData(initialData || {});
              setIsEditing(false);
            }}
          >
            <X size={16} strokeWidth={1.5} className="mr-1" />
            Cancel
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
            <Edit size={16} strokeWidth={1.5} className="mr-1.5" />
            Edit
          </Button>
        )}
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-x-6 gap-y-1 p-4 sm:grid-cols-2">
        {React.Children.map(children, (child) => {
          if (!React.isValidElement(child)) return child;
          const rowProps = child.props as InfoRowProps;
          const fieldVal = formData[rowProps.name];
          return React.cloneElement(child as React.ReactElement<InfoRowProps>, {
            isEditing,
            value:
              typeof fieldVal === "string" || typeof fieldVal === "number"
                ? fieldVal
                : null,
            onChange: handleInputChange,
            formData,
          });
        })}
      </CardContent>
      {isEditing && (
        <CardFooter className="border-t border-[#B7CCD3] px-4 py-2.5">
          <Button onClick={() => void handleSaveClick()} disabled={isSaving} size="sm" className="ml-auto">
            {isSaving ? <AppSpinner className="mr-2" /> : <Save size={16} strokeWidth={1.5} className="mr-2" />}
            Save changes
          </Button>
        </CardFooter>
      )}
    </Card>
  );
};
