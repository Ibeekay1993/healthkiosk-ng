import { supabase } from "@/integrations/supabase/client";

const ROLE_TABLES: Record<string, string> = {
  Patient: "patients",
  Doctor: "doctors",
  "Pharmacy Partner": "vendors",
  "Laboratory Partner": "vendors",
  "Health Kiosk Partner": "kiosk_partners",
  "Delivery Rider": "delivery_riders",
};

export const ProfileService = {
  async fetchRoleProfile(userId: string, userRole: string | null): Promise<Record<string, unknown> | null> {
    if (!userRole) return null;
    const tableName = ROLE_TABLES[userRole];
    if (!tableName) return null;

    const { data } = await supabase
      .from(tableName as "patients")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    return (data as Record<string, unknown> | null) ?? null;
  },

  async updateSection(
    userId: string,
    tableName: string,
    dataToUpdate: Record<string, unknown>,
  ): Promise<{ error: { message: string } | null }> {
    switch (tableName) {
      case "profiles":
        return supabase.from("profiles").update(dataToUpdate as Record<string, never>).eq("id", userId);
      case "patients":
        return supabase.from("patients").update(dataToUpdate as Record<string, never>).eq("user_id", userId);
      case "doctors":
        return supabase.from("doctors").update(dataToUpdate as Record<string, never>).eq("user_id", userId);
      case "vendors":
        return supabase.from("vendors").update(dataToUpdate as Record<string, never>).eq("user_id", userId);
      case "kiosk_partners":
        return supabase.from("kiosk_partners").update(dataToUpdate as Record<string, never>).eq("user_id", userId);
      case "delivery_riders":
        return supabase.from("delivery_riders").update(dataToUpdate as Record<string, never>).eq("user_id", userId);
      default:
        return { error: { message: `Unsupported profile table: ${tableName}` } };
    }
  },
};
