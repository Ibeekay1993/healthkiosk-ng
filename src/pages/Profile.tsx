import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { nigeriaStates } from "@/lib/nigeria-states";
import { DOCTOR_SPECIALTIES } from "@/constants";
import { NIGERIAN_BANKS } from "@/lib/nigerianBanks";
import {
  Building2,
  Calendar,
  FileText,
  FlaskConical,
  Heart,
  Landmark,
  MapPin,
  Phone,
  Shield,
  Stethoscope,
  Truck,
  User,
} from "lucide-react";
import { PageLoader } from "@/components/ui/AppSpinner";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { PageHeader } from "@/components/clinical/PageHeader";
import { StatusBadge } from "@/components/clinical/StatusBadge";
import { ProfileService } from "@/services/api/profile.service";
import { EditableProfileCard, InfoRow } from "@/features/profile/EditableProfileCard";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENOTYPES = ["AA", "AS", "SS", "AC"];
const GENDERS = ["Male", "Female", "Other"];
const VEHICLE_TYPES = ["Motorcycle", "Bicycle", "Car", "Van"];

const ProfilePage: React.FC = () => {
  const { user, profile, userRole, loading: authLoading, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [roleData, setRoleData] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!user || !userRole) return;
    let active = true;

    const loadRoleData = async () => {
      const data = await ProfileService.fetchRoleProfile(user.id, userRole);
      if (active) setRoleData(data);
    };
    void loadRoleData();

    return () => {
      active = false;
    };
  }, [user, userRole, refreshProfile]);

  const handleUpdate = useCallback(
    async (tableName: string, dataToUpdate: Record<string, unknown>): Promise<boolean> => {
      if (!user || Object.keys(dataToUpdate).length === 0) return false;
      const { error } = await ProfileService.updateSection(user.id, tableName, dataToUpdate);

      if (error) {
        toast({
          title: "Update failed",
          description: error.message,
          variant: "destructive",
        });
        return false;
      }

      toast({ title: "Profile updated", description: "Your changes have been saved." });
      await refreshProfile();
      return true;
    },
    [user, refreshProfile, toast],
  );

  if (authLoading || !profile || !user) {
    return <PageLoader />;
  }

  const initials = (profile.full_name || user.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const verificationTone =
    profile.status === "approved" || userRole === "Patient"
      ? "active"
      : profile.status === "rejected"
        ? "danger"
        : "pending";

  return (
    <div className="space-y-4">
      <PageHeader
        title="Account & clinical profile"
        description="Identity details, location, and role credentials."
        meta={`Record #${user.id.slice(0, 8).toUpperCase()}`}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-1">
          <Card className="space-y-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#B7CCD3] bg-[#DDECEF] text-base font-medium text-[#0C1A21]">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-medium text-[#0C1A21]">
                  {profile.full_name || "Member"}
                </p>
                <p className="truncate text-sm text-[#465A63]">{user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <StatusBadge tone="neutral" label={userRole || "Member"} />
              <StatusBadge
                tone={verificationTone}
                label={
                  profile.status === "approved" || userRole === "Patient"
                    ? "Active"
                    : profile.status === "rejected"
                      ? "Restricted"
                      : "Pending approval"
                }
              />
            </div>

            <div className="space-y-2 border-t border-[#B7CCD3] pt-3 text-sm text-[#263840]">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#465A63]">State</span>
                <span className="font-medium text-[#0C1A21]">{profile.state || "Nigeria"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#465A63]">Session timeout</span>
                <span className="font-mono font-medium text-[#0C1A21]">Protected</span>
              </div>
            </div>

            <div className="border-t border-[#B7CCD3] pt-3 text-sm">
              <Link to="/download" className="font-medium text-[#0B5F73] hover:underline">
                Install mobile app (Android &amp; iOS)
              </Link>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <EditableProfileCard
            title="Identity and contact"
            icon={User}
            onSave={handleUpdate}
            initialData={profile as unknown as Record<string, unknown>}
            tableName="profiles"
          >
            <InfoRow icon={User} label="Full name" name="full_name" />
            <InfoRow icon={Phone} label="Phone number" name="phone" type="tel" />
            <InfoRow icon={MapPin} label="Street address" name="address" />
            <InfoRow icon={Calendar} label="Date of birth" name="date_of_birth" type="date" />
            <InfoRow icon={User} label="Gender" name="gender" type="select" options={GENDERS} />
            <InfoRow
              icon={MapPin}
              label="State"
              name="state"
              type="select"
              options={nigeriaStates.map((s) => s.state)}
            />
            <InfoRow icon={MapPin} label="LGA" name="lga" type="select" />
          </EditableProfileCard>

          {userRole === "Patient" && roleData && (
            <EditableProfileCard
              title="Clinical health summary"
              icon={Heart}
              onSave={handleUpdate}
              initialData={roleData}
              tableName="patients"
            >
              <InfoRow icon={Heart} label="Blood group" name="blood_group" type="select" options={BLOOD_GROUPS} />
              <InfoRow icon={Heart} label="Genotype" name="genotype" type="select" options={GENOTYPES} />
              <InfoRow icon={Heart} label="Height (cm)" name="height_cm" type="number" />
              <InfoRow icon={Heart} label="Weight (kg)" name="weight_kg" type="number" />
              <InfoRow icon={Heart} label="Allergies" name="allergies" />
              <InfoRow icon={Heart} label="Chronic conditions" name="chronic_conditions" />
              <InfoRow icon={Shield} label="Emergency contact" name="emergency_contact_name" />
              <InfoRow icon={Phone} label="Emergency phone" name="emergency_contact_phone" />
              <InfoRow icon={FileText} label="Insurance provider" name="insurance_provider" />
              <InfoRow icon={FileText} label="Policy number" name="insurance_policy_number" />
            </EditableProfileCard>
          )}

          {userRole === "Doctor" && roleData && (
            <>
              <EditableProfileCard
                title="Practitioner credentials"
                icon={Stethoscope}
                onSave={handleUpdate}
                initialData={roleData}
                tableName="doctors"
              >
                <InfoRow
                  icon={Stethoscope}
                  label="Specialization"
                  name="specialization"
                  type="select"
                  options={DOCTOR_SPECIALTIES}
                  disabled={Boolean(roleData.verified)}
                />
                <InfoRow
                  icon={FileText}
                  label="MDCN license number"
                  name="license_number"
                  disabled={Boolean(roleData.verified)}
                />
                <InfoRow icon={Calendar} label="Years of experience" name="years_of_experience" type="number" />
                <InfoRow icon={Shield} label="Review status" name="status" disabled={true} />
              </EditableProfileCard>

              <EditableProfileCard
                title="Payout bank details"
                icon={Landmark}
                onSave={handleUpdate}
                initialData={roleData}
                tableName="doctors"
              >
                <InfoRow
                  icon={Landmark}
                  label="Bank name"
                  name="bank_name"
                  type="select"
                  options={[...NIGERIAN_BANKS]}
                />
                <InfoRow
                  icon={FileText}
                  label="Account number (10 digits)"
                  name="bank_account_number"
                />
                <InfoRow
                  icon={User}
                  label="Account name"
                  name="bank_account_name"
                />
              </EditableProfileCard>
            </>
          )}

          {(userRole === "Pharmacy Partner" || userRole === "Laboratory Partner") && roleData && (
            <EditableProfileCard
              title={userRole === "Laboratory Partner" ? "Laboratory details" : "Pharmacy details"}
              icon={userRole === "Laboratory Partner" ? FlaskConical : Building2}
              onSave={handleUpdate}
              initialData={roleData}
              tableName="vendors"
            >
              <InfoRow icon={Building2} label="Facility name" name="pharmacy_name" disabled={Boolean(roleData.verified)} />
              <InfoRow icon={MapPin} label="Location" name="location" />
              <InfoRow icon={Shield} label="Review status" name="status" disabled={true} />
            </EditableProfileCard>
          )}

          {userRole === "Health Kiosk Partner" && roleData && (
            <EditableProfileCard
              title="Kiosk station details"
              icon={Building2}
              onSave={handleUpdate}
              initialData={roleData}
              tableName="kiosk_partners"
            >
              <InfoRow icon={Building2} label="Business name" name="business_name" />
              <InfoRow icon={MapPin} label="Location" name="location" />
              <InfoRow icon={Phone} label="Contact phone" name="phone" />
            </EditableProfileCard>
          )}

          {userRole === "Delivery Rider" && roleData && (
            <EditableProfileCard
              title="Dispatch profile"
              icon={Truck}
              onSave={handleUpdate}
              initialData={roleData}
              tableName="delivery_riders"
            >
              <InfoRow icon={Truck} label="Vehicle type" name="vehicle_type" type="select" options={VEHICLE_TYPES} />
              <InfoRow icon={Phone} label="Contact phone" name="phone" />
              <InfoRow icon={Shield} label="Status" name="status" disabled={true} />
            </EditableProfileCard>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
