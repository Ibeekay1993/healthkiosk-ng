import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { getCorsHeaders } from "../_shared/cors.ts";
import {
  getErrorStatus,
  isValidUuid,
  sanitizeString,
  validateAuthenticatedUser,
} from "../_shared/auth.ts";

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { user, service } = await validateAuthenticatedUser(req);
    const body = await req.json();

    const consultationId = body?.consultationId;
    if (!isValidUuid(consultationId)) {
      throw new Error("Invalid consultationId");
    }

    const symptoms = sanitizeString(body?.symptoms, 2000);
    const requestedSpecialty = sanitizeString(
      body?.recommendedSpecialty,
      120,
    );

    // Verify consultation exists and belongs to the signed-in patient
    const { data: consultation, error: consultErr } = await service
      .from("consultations")
      .select("id, patient_id, doctor_id, status, symptoms")
      .eq("id", consultationId)
      .maybeSingle();

    if (consultErr) throw consultErr;
    if (!consultation) throw new Error("Not found");

    const { data: patient } = await service
      .from("patients")
      .select("id, user_id")
      .eq("id", consultation.patient_id)
      .maybeSingle();

    if (!patient || patient.user_id !== user.id) {
      throw new Error("Forbidden");
    }

    // Resolve clinical specialty
    const symptomText = `${symptoms} ${consultation.symptoms || ""}`.toLowerCase();
    const specialtyMap: Record<string, string> = {
      "heart|chest pain|cardiac|hypertension": "Cardiology",
      "mental|depression|anxiety|panic": "Psychiatry",
      "skin|rash|itch|eczema": "Dermatology",
      "bone|joint|fracture|sprain": "Orthopedics",
      "pregnancy|prenatal|obstetric": "Obstetrics & Gynecology",
      "child|baby|infant|pediatric": "Pediatrics",
    };

    let requiredSpecialty = requestedSpecialty || "General Practice";
    if (!requestedSpecialty) {
      for (const [keywords, specialty] of Object.entries(specialtyMap)) {
        if (new RegExp(keywords, "i").test(symptomText)) {
          requiredSpecialty = specialty;
          break;
        }
      }
    }

    // Try assigning a verified, available doctor via DB RPC first
    let assignedDoctorUserId: string | null = null;
    try {
      const { data: rpcDoctorId, error: rpcErr } = await service.rpc(
        "assign_doctor_by_specialty",
        {
          consultation_id: consultationId,
          required_specialty: requiredSpecialty,
        },
      );
      if (!rpcErr && rpcDoctorId) {
        assignedDoctorUserId = rpcDoctorId;
      }
    } catch {
      // Fall through cleanly if specialty RPC does not match or fails
    }

    if (assignedDoctorUserId) {
      const { data: doctor } = await service
        .from("doctors")
        .select("id, full_name, specialization")
        .eq("user_id", assignedDoctorUserId)
        .maybeSingle();

      return new Response(
        JSON.stringify({
          needsDoctor: true,
          doctorAssigned: true,
          doctorId: doctor?.id || assignedDoctorUserId,
          doctorName: doctor?.full_name || "Available Clinician",
          specialty: doctor?.specialization || requiredSpecialty,
          message: `You have been matched with Dr. ${doctor?.full_name || "Available Clinician"}.`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Fallback: locate any verified available doctor directly
    const { data: fallbackDoctor } = await service
      .from("doctors")
      .select("id, user_id, full_name, specialization")
      .eq("verified", true)
      .eq("status", "available")
      .limit(1)
      .maybeSingle();

    if (fallbackDoctor) {
      await service
        .from("consultations")
        .update({
          doctor_id: fallbackDoctor.id,
          status: "in_progress",
        })
        .eq("id", consultationId)
        .is("doctor_id", null);

      return new Response(
        JSON.stringify({
          needsDoctor: true,
          doctorAssigned: true,
          doctorId: fallbackDoctor.id,
          doctorName: fallbackDoctor.full_name,
          specialty: fallbackDoctor.specialization || requiredSpecialty,
          message: `Connected with Dr. ${fallbackDoctor.full_name} (${fallbackDoctor.specialization || requiredSpecialty}).`,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Queue reliably for clinician dashboard pickup
    await service
      .from("consultations")
      .update({
        status: "awaiting_doctor",
        symptoms: symptoms || consultation.symptoms || "Patient requested doctor",
      })
      .eq("id", consultationId);

    return new Response(
      JSON.stringify({
        needsDoctor: true,
        doctorAssigned: false,
        specialty: requiredSpecialty,
        message:
          "You have been placed in the priority clinician queue. An approved doctor will accept your session shortly.",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const status = getErrorStatus(error);
    console.error("ai-doctor-handoff error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Handoff error",
      }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
